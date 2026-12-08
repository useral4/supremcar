import json
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parent
SNAPSHOT = ROOT.parent / 'outputs' / 'tilda-content-source'
BASE = sys.argv[1].rstrip('/')
SCREENS = Path(sys.argv[2]) if len(sys.argv) > 2 else None
if SCREENS:
    SCREENS.mkdir(parents=True, exist_ok=True)


def normalized(text):
    return re.sub(r'\s+', ' ', text).strip()


feed = json.loads((SNAPSHOT / 'article-feed.json').read_bytes())
articles = {urlsplit(post['url']).path: post for post in feed['posts']}
assert len(articles) == int(feed['total'])
content = json.loads((ROOT / 'tilda-content.json').read_bytes())
assert list(articles) == content['/stati']['children']

with sync_playwright() as runtime:
    browser = runtime.chromium.launch(channel='chrome')
    page = browser.new_page(java_script_enabled=False)
    page.goto(BASE + '/stati')
    links = page.locator('.article-index li>a')
    assert links.locator('img').count() == len(articles)
    assert links.locator('h2').all_text_contents() == [post['title'] for post in articles.values()]
    assert links.evaluate_all('links => links.map(link => new URL(link.href).pathname.replace(/\\.html$/, ""))') == list(articles)
    for route, post in articles.items():
        response = page.goto(BASE + route)
        assert response.status == 200 and 'noindex' in response.headers['x-robots-tag']
        assert page.locator('meta[property="og:type"]').get_attribute('content') == 'article'
        assert page.locator('link[rel="canonical"]').get_attribute('href') == post['url']
        assert page.locator('.editorial-post time').get_attribute('datetime') == post['date'].split(' ')[0]
        assert page.locator('.article-cover img').evaluate('image => image.complete && image.naturalWidth > 0')
        expected_cover = content[route]['article']['cover']
        assert expected_cover['source'] == post['image']
        assert page.locator('.article-cover img').get_attribute('src').endswith(expected_cover['src'])
        article = page.locator('.tilda-editorial')
        assert len(normalized(article.inner_text())) > 1000 and article.locator('h2,h3').count() > 0, route
        original = BeautifulSoup((SNAPSHOT / (route[1:].replace('/', '__') + '.html')).read_bytes(), 'html.parser')
        rendered = normalized(BeautifulSoup(article.inner_html(), 'html.parser').get_text(' ', strip=True))
        if route.startswith('/tpost/'):
            original_text = original.select_one('.js-feed-post-text')
            assert normalized(original_text.get_text(' ', strip=True)) == rendered, route
        else:
            major = []
            for record in original.select('#allrecords > [data-record-type="396"]'):
                for node in record.select('[data-elem-type="text"] .tn-atom'):
                    text = normalized(node.get_text(' ', strip=True))
                    if len(text) >= 180:
                        major.append(text)
            for node in original.select('#allrecords > .r .t123 p,#allrecords > .r .t123 table,#allrecords > .r .t668__title,#allrecords > .r .t668__text'):
                text = normalized(node.get_text(' ', strip=True))
                if text:
                    major.append(text)
            for text in dict.fromkeys(major):
                assert text in rendered, (route, text[:90])
        for src in article.locator('img').evaluate_all('images => images.map(image => image.src)'):
            assert src.startswith(BASE + '/assets/') and (ROOT / urlsplit(src).path[1:]).is_file(), src
    print(f'{len(articles)} articles: source body, order, original cover, date and canonical URL checked.', flush=True)
    page.close()

    for width, height in ((1440, 900), (1366, 768), (768, 1024), (390, 844), (320, 568)):
        page = browser.new_page(viewport={'width': width, 'height': height})
        errors, external = [], []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('request', lambda request: external.append(request.url) if not request.url.startswith(BASE + '/') else None)
        page.goto(BASE + '/stati')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        if SCREENS:
            page.screenshot(path=SCREENS / f'index-{width}.png')
        page.locator('.article-index a').first.click()
        assert urlsplit(page.url).path == next(iter(articles))
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        if SCREENS:
            page.screenshot(path=SCREENS / f'article-{width}.png')
        copy = page.locator('.editorial-post>.tilda-editorial').bounding_box()
        cover = page.locator('.article-cover').bounding_box()
        title = page.locator('.post-heading h1').bounding_box()
        assert title['y'] < cover['y'] < copy['y'] and abs(copy['x'] - cover['x']) < 2
        assert not page.locator('.post-outline details').evaluate('(el) => el.open')
        page.locator('.post-outline summary').click()
        page.locator('.post-outline details a').first.click()
        assert urlsplit(page.url).fragment.startswith('article-section-')
        page.locator('.post-back').click()
        assert urlsplit(page.url).path == '/stati' and not errors and not external, (errors, external)
        if width == 320:
            page.goto(BASE + '/stati/chem-otlichaetsia-lokal-nyj-remont-ot-polnogo')
            assert page.locator('.article-table table').count() == 1
            page.locator('.article-faq summary').first.click()
            assert page.locator('.article-faq[open]>div').is_visible()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.close()
        print(f'{width}x{height}: list, article and return link checked.', flush=True)
    browser.close()
