"""Snapshot the public editorial content; never copy scripts or form integrations."""

import argparse
import csv
import hashlib
import io
import json
import re
import subprocess
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from html import escape
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree

from bs4 import BeautifulSoup
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
SOURCE = 'https://supremcar.ru'
CACHE = ROOT.parent / 'outputs' / 'tilda-content-source'
LEGAL = ('/politika-konfidentsialnosti', '/soglasie-na-obrabotku-personalnyh-dannyh', '/cookie')
ARTICLE_FEED = ('https://feeds.tildaapi.com/api/getfeed/?feeduid=744633035571'
                '&recid=1560875101&sort%5Bdate%5D=desc&getparts=true&slice=')
WORKS = '/vypolnennye-raboty'
WORK_GALLERIES = {
    'jaguar-xf-polirovka-kuzova-stekol-i-far': 'rec1543874301', 'jaguar-xe-udalenie-tsarapin': 'rec1543879881',
    'mercedes-g63-restavratsiya-bampera': 'rec1543889391', 'audi-a4-remont-kryla-i-bampera': 'rec1543927791',
    'honda-hr-v-zamena-tsveta': 'rec1544082041', 'zamena-tsveta-na-subaru-forester': 'rec1544083191',
    'mazda-rx-7': 'rec1544084501', 'mototsikl-ducati': 'rec1544087481',
}
SLUG = re.compile(r'^/(?:[a-z0-9-]+/)*[a-z0-9-]*$')
INLINE = set('a b strong i em u s br mark sup sub span p ul ol li h1 h2 h3 h4 h5 h6 blockquote div'.split())
TABLE_TAGS = set('table caption thead tbody tfoot tr th td'.split())
MEDIA = 'img,.t-bgimg[data-original],.t-slds__bgimg[data-original],[data-img-zoom-url]'


def fetch(url, timeout=16):
    return subprocess.check_output(['curl.exe', '-fsSL', '--retry', '1', '--max-time', str(timeout), url],
                                   stderr=subprocess.DEVNULL)


def article_feed():
    first = json.loads(fetch(ARTICLE_FEED + '1'))
    posts = first['posts']
    if len(posts) < int(first['total']):
        size = int(first['size'])
        for index in range(2, (int(first['total']) + size - 1) // size + 1):
            posts.extend(json.loads(fetch(ARTICLE_FEED + str(index)))['posts'])
    if len(posts) != int(first['total']) or len({post['url'] for post in posts}) != len(posts):
        raise ValueError('Incomplete or inconsistent article feed')
    return first


def clean_text(node):
    return ' '.join(node.get_text(' ', strip=True).split())


def snapshot(route, cached):
    filename = CACHE / ((route.strip('/').replace('/', '__') or 'home') + '.html')
    try:
        if not cached or not filename.exists():
            filename.write_bytes(fetch(SOURCE + route))
        soup = BeautifulSoup(filename.read_bytes(), 'html.parser')
        main = soup.select_one('#allrecords')
        if not main:
            raise ValueError('missing Tilda page body')
        title = soup.find('title')
        description = soup.find('meta', attrs={'name': 'description'})
        canonical = soup.select_one('link[rel=canonical]')
        if canonical and urlsplit(canonical.get('href', '')).path not in ('', route):
            raise ValueError('canonical points to another route')
        if route.startswith('/stati/'):
            for button in main.select('button.t668__trigger-button'):
                button.unwrap()
        if route == '/tseny':
            for node in main.select('script'):
                data = node.get_text()
                if 'var contentByBlock =' not in data:
                    continue
                # Read only JSON string literals from the published price descriptions.
                for target, values in re.findall(r'"#(rec\d+)"\s*:\s*\{([^}]+)\}', data):
                    if record := main.find(id=target):
                        for key, literal in re.findall(r'\b(title|includes|depends|process):\s*("(?:[^"\\]|\\.)*")', values):
                            record['data-import-' + key] = json.loads(literal)
        for node in main.select('script,style,noscript,svg,iframe,form,input,button,.t-popup,.t-form,.t-store,.tn-elem[data-elem-type=form]'):
            if node.parent:
                node.decompose()
        return route, (title.get_text(strip=True) if title else '', description.get('content', '') if description else '',
                       main.select(':scope > .r')), None
    except (subprocess.SubprocessError, OSError, ValueError) as err:
        return route, None, str(err)


def safe_href(value):
    if not value or value.startswith(('#', '?')):
        return None
    target = urlsplit(urljoin(SOURCE + '/', value))
    if target.scheme in ('tel', 'mailto'):
        return target.geturl()
    if target.scheme != 'https':
        return None
    if target.hostname in ('supremcar.ru', 'www.supremcar.ru'):
        return target.path if SLUG.fullmatch(target.path) else target.geturl()
    return target.geturl()


def rich(node, heading=False):
    tree = BeautifulSoup(str(node), 'html.parser')
    if not heading:
        for item in tree.select('h1,h2,h3,h4,h5,h6'):
            item.name = 'h2' if item.name in ('h1', 'h2') else 'h3'
    for item in list(tree.descendants):
        if not getattr(item, 'name', None):
            continue
        if item.name not in INLINE | TABLE_TAGS:
            item.unwrap()
            continue
        href = safe_href(item.get('href')) if item.name == 'a' else None
        attrs = {'href': href} if href else {}
        if item.name in ('th', 'td'):
            for key in ('rowspan', 'colspan'):
                if re.fullmatch(r'[1-9][0-9]?', item.get(key, '')):
                    attrs[key] = item[key]
            if item.get('scope') in ('col', 'row', 'colgroup', 'rowgroup'):
                attrs['scope'] = item['scope']
        item.attrs = attrs
        if item.name == 'a' and not href:
            item.unwrap()
    outer = tree.find()
    if heading:
        return outer.decode_contents() if outer else clean_text(node)
    if outer and outer.name in ('div', 'span'):
        return outer.decode_contents()
    return str(tree)


def table(record):
    head = record.select_one('.t431__data-part1')
    body = record.select_one('.t431__data-part2')
    if not body:
        return None
    rows = [[cell.strip() for cell in row] for row in csv.reader(io.StringIO(body.get_text().strip()), delimiter=';')]
    rows = [[cell for index, cell in enumerate(row) if cell or index == 0] for row in rows if any(row)]
    return {'type': 'table', 'head': head.get_text(strip=True).split(';') if head else ['Услуга', 'Цена'], 'rows': rows,
            'title': record.get('data-import-title'), 'notes': {key: record['data-import-' + key]
                for key in ('includes', 'depends', 'process') if record.has_attr('data-import-' + key)}}


def media_url(node):
    value = node.get('data-img-zoom-url') or node.get('data-original') or node.get('src') or ''
    url = urlsplit(urljoin(SOURCE, value))
    host = url.hostname or ''
    if url.scheme == 'https' and (host.endswith('.tildacdn.com') or host.endswith('.tildacdn.pub')) and not re.search(
            r'\.(?:svg|gif|ico|webm|mp4)(?:$|[?#])|/empty\.', url.path, re.I):
        return url.geturl()
    return None


def extract(route, record, heading, seen):
    kind = record.get('data-record-type')
    output = []

    def add_text(node, label=None, skip_heading=True):
        value = clean_text(node)
        if not value or value in seen or (skip_heading and value.casefold() == heading.casefold()):
            return
        if route == '/calculator' and re.search(r'запись на сервис|^[0-9]{2}\s*-|введите свои данные|удобное время', value, re.I):
            return
        if value.casefold().strip('! .') in {'далее', 'назад', 'оставить заявку', 'узнать стоимость', 'подробнее', 'позвонить',
                'отправить', 'записаться', 'записаться сейчас', 'заказать звонок', 'выберите марку',
                'оставьте заявку прямо сейчас', 'остались вопросы', 'оценим ваше авто по фотографии'} and not node.select_one('a[href]'):
            return
        seen.add(value)
        output.append({'type': label or ('heading' if node.name in ('h1', 'h2', 'h3') else 'text'),
                       'html': rich(node, heading=label == 'heading' or node.name in ('h1', 'h2', 'h3'))})

    def add_image(node):
        url = media_url(node)
        if url and url not in seen:
            seen.add(url)
            output.append({'type': 'image', 'source': url, 'alt': node.get('alt', '')})

    def add_gallery(node):
        for slide in json.loads(node.get('data-field-imgs-value') or '[]'):
            add_image({'data-original': slide.get('li_img'), 'alt': slide.get('li_imgalt', '')})

    if route in LEGAL and kind != '396':
        return []
    if route == WORKS + '/mototsikl-ducati' and record.get('id') in {
            'rec1559655151', 'rec1559655161', 'rec1559655171', 'rec2469673871'}:
        return []
    if kind in {'121', '678', '702', '758', '896', '972', '978'}:
        return []
    if route.startswith('/tpost/'):
        for node in record.select('.js-feed-post-image,.js-feed-post-text'):
            if node.name == 'img':
                add_image(node)
            else:
                add_text(node)
                for image in node.select(MEDIA):
                    add_image(image)
        return output
    if kind == '431':
        price = table(record)
        return [price] if price and price['rows'] else []
    if kind == '396':
        elements = record.select('.t396__elem[data-elem-type]')
        def top(elem):
            value = elem.get('data-field-top-value', '')
            return float(value) if re.fullmatch(r'-?\d+(?:\.\d+)?', value) else float('inf')
        elements.sort(key=top)
        for elem in elements:
            elem_type = elem['data-elem-type']
            if elem_type == 'text':
                atom = elem.select_one('.tn-atom')
                if atom:
                    add_text(atom)
            if elem_type in ('image', 'shape', 'gallery') and route not in LEGAL:
                for image in elem.select(MEDIA):
                    add_image(image)
                if elem_type == 'gallery' and route != WORKS:
                    add_gallery(elem)
        return output
    if kind == '668':
        for question, answer in zip(record.select('.t668__title'), record.select('.t668__text')):
            if route.startswith('/stati/'):
                output.append({'type': 'faq', 'question': rich(question, heading=True), 'html': rich(answer)})
            else:
                add_text(question, 'heading')
                add_text(answer)
        return output
    if record.select_one('.t123'):
        block = record.select_one('.t123')
        for node in block.select('h2,h3,p,ul,ol,table'):
            if not node.find_parent(['p', 'li', 'ul', 'ol', 'table']):
                add_text(node, 'article-table' if node.name == 'table' else None)
        return output
    selector = 'h1,h2,h3,.t-title,.t-text,.t-descr,.t-name,' + MEDIA
    text_nodes = {id(node) for node in record.select('h1,h2,h3,.t-title,.t-text,.t-descr,.t-name')}
    for node in record.select(selector):
        if node.name == 'img' or node.has_attr('data-original') or node.has_attr('data-img-zoom-url'):
            add_image(node)
        elif not any(id(parent) in text_nodes for parent in node.parents):
            add_text(node, 'heading' if 't-title' in node.get('class', []) else None)
    return output


def install_media(url):
    dest = ROOT / 'assets' / 'tilda' / (hashlib.sha256(url.encode()).hexdigest()[:20] + '.webp')
    try:
        if not dest.exists():
            image = ImageOps.exif_transpose(Image.open(io.BytesIO(fetch(url, 10))))
            if max(image.size) < 280:
                return url, None, 'small decorative image'
            image.thumbnail((1440, 1440))
            image.save(dest, format='WEBP', quality=82)
        with Image.open(dest) as image:
            return url, (dest.relative_to(ROOT).as_posix(), *image.size), None
    except (subprocess.SubprocessError, OSError, ValueError) as err:
        return url, None, str(err)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--cached', action='store_true', help='reuse saved sitemap')
    parser.add_argument('--refresh-articles', action='store_true',
                        help='refresh the public article feed and article HTML, leaving other cached inputs alone')
    parser.add_argument('--text-only', action='store_true')
    args = parser.parse_args()
    CACHE.mkdir(parents=True, exist_ok=True)
    sitemap = CACHE / 'sitemap.xml'
    if not args.cached or not sitemap.exists():
        sitemap.write_bytes(fetch(SOURCE + '/sitemap.xml'))
    xml = ElementTree.fromstring(sitemap.read_bytes())
    paths = [urlsplit(item.text).path for item in xml.findall('.//{*}loc')]
    feed_file = CACHE / 'article-feed.json'
    if not args.cached or args.refresh_articles or not feed_file.exists():
        feed_file.write_text(json.dumps(article_feed(), ensure_ascii=False), encoding='utf-8')
    feed = json.loads(feed_file.read_bytes())
    articles = {urlsplit(post['url']).path: post for post in feed['posts']}
    if len(articles) != int(feed['total']) or any(
        not SLUG.fullmatch(route) or not route.startswith(('/stati/', '/tpost/')) or
        urlsplit(post['url']).hostname not in ('supremcar.ru', 'www.supremcar.ru')
        for route, post in articles.items()
    ):
        raise ValueError('Unexpected article route or incomplete feed')
    article_paths = list(articles)
    routes = list(dict.fromkeys(route for route in [*paths, *article_paths, *LEGAL] if SLUG.fullmatch(route)))
    with ThreadPoolExecutor(10) as pool:
        reports = list(pool.map(
            lambda route: snapshot(route, args.cached and not (
                args.refresh_articles and (route == '/stati' or route in articles))), routes))
    frequency = Counter(record.get('id') for _, page, _ in reports if page for record in page[2])
    overview = next((page[2] for route, page, _ in reports if route == WORKS and page), [])
    work_sources = {WORKS + '/' + slug: next((record for record in overview if record.get('id') == record_id), None)
                    for slug, record_id in WORK_GALLERIES.items()}
    pages = {}
    failures = {}
    for route, page, error in reports:
        if error:
            failures[route] = error
            continue
        title, description, records = page
        heading = next((clean_text(node) for record in records if (node := record.select_one('h1'))), '')
        heading = heading or title.split(' | ')[0]
        seen = set()
        blocks = []
        for record in records:
            if frequency[record.get('id')] > len(routes) * .55 and route != '/':
                continue
            blocks.extend(extract(route, record, heading, seen))
        if work_record := work_sources.get(route):
            story = extract(route, work_record, heading, seen)
            story = [row for row in story if row['type'] != 'heading']
            blocks = story + blocks
        pages[route] = {'title': title, 'description': description, 'heading': heading, 'blocks': blocks}
        if route in articles:
            post = articles[route]
            cover = media_url({'src': post.get('image')})
            pages[route]['article'] = {
                'title': post['title'], 'date': post['date'].split(' ')[0],
                'summary': clean_text(BeautifulSoup(post.get('descr') or '', 'html.parser')),
                'cover': {'source': cover, 'alt': post.get('imagealt') or ''} if cover else None,
            }
        if route == '/stati':
            pages[route]['children'] = article_paths
    usage = Counter((row['type'], row.get('html') or row.get('source')) for page in pages.values() for row in page['blocks'])
    for route, page in pages.items():
        if route in LEGAL or route in ('/', '/services', '/o-kompanii', '/kontakty', '/tseny'):
            continue
        page['blocks'] = [row for row in page['blocks'] if usage[(row['type'], row.get('html') or row.get('source'))] < 30]
    missing_articles = [route for route in article_paths if not any(
        row['type'] == 'text' for row in pages.get(route, {}).get('blocks', []))]
    if '/stati' not in pages or missing_articles:
        raise ValueError(f'Article snapshot incomplete; keeping previous build. Missing: {missing_articles}')
    print(f'{len(pages)}/{len(routes)} pages read; {len(failures)} failed.', flush=True)
    covers = [page['article']['cover'] for page in pages.values() if page.get('article', {}).get('cover')]
    urls = sorted({row['source'] for page in pages.values() for row in page['blocks'] if row['type'] == 'image'} |
                  {cover['source'] for cover in covers})
    assets = {}
    media_errors = {}
    if not args.text_only:
        (ROOT / 'assets' / 'tilda').mkdir(parents=True, exist_ok=True)
        print(f'{len(urls)} image URLs to check.', flush=True)
        with ThreadPoolExecutor(12) as pool:
            for url, asset, error in pool.map(install_media, urls):
                if asset:
                    assets[url] = asset
                elif error != 'small decorative image':
                    media_errors[url] = error
    for page in pages.values():
        for row in page['blocks']:
            if row['type'] == 'image' and row['source'] in assets:
                row['src'], row['width'], row['height'] = assets[row['source']]
        page['blocks'] = [row for row in page['blocks'] if row['type'] != 'image' or 'src' in row]
    for cover in covers:
        if cover['source'] not in assets and not args.text_only:
            raise ValueError(f'Article cover unavailable; keeping previous build: {cover["source"]}')
        if cover['source'] in assets:
            cover['src'], cover['width'], cover['height'] = assets[cover['source']]
    (ROOT / 'tilda-content.json').write_text(json.dumps(pages, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    (CACHE / 'report.json').write_text(json.dumps({'pages': {k: len(v['blocks']) for k, v in pages.items()},
        'failed': failures, 'images': len(assets), 'imageErrors': media_errors}, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'{len(assets)} local photos; {len(media_errors)} download errors.', flush=True)


if __name__ == '__main__':
    main()
