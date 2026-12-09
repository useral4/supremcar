import json
import sys
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

base = sys.argv[1].rstrip('/')
root = Path(__file__).resolve().parent
routes = json.loads((root / 'service-routes.json').read_text(encoding='utf-8'))
screens = Path(sys.argv[2]) if len(sys.argv) > 2 else None
if screens:
    screens.mkdir(parents=True, exist_ok=True)

with sync_playwright() as runtime:
    browser = runtime.chromium.launch(channel='chrome')
    page = browser.new_page(java_script_enabled=False)
    for route in routes:
        response = page.goto(base + route, wait_until='domcontentloaded')
        assert response.status == 200 and 'noindex' in response.headers['x-robots-tag']
        assert page.locator('h1').count() == 1 and page.locator('h1').is_visible()
        assert page.title().strip() and page.locator('meta[name=description]').get_attribute('content').strip(), route
        assert page.locator('link[rel=canonical]').get_attribute('href') == 'https://supremcar.ru' + route
        assert page.locator('text=Страница на supremcar.ru').count() == 0
        assert page.locator('footer').count() == 1 and not page.locator('.header .command').count()
        assert not page.locator('script, iframe, form, [onclick], [onsubmit]').count(), route
        if page.locator('.library-detail-copy').count():
            assert page.locator('article a.command[href^="tel:"]').get_attribute('href') == 'tel:+79267929970'
        assert page.locator('.tilda-editorial').count() >= 1, route
    assert page.request.get(base + '/unknown-page').status == 404
    assert page.request.get(base + '/robots.txt').text().endswith('Disallow: /\n')
    redirect = page.request.get(base + routes[-1] + '.html?utm_source=qa', max_redirects=0)
    assert redirect.status == 301 and redirect.headers['location'] == routes[-1] + '?utm_source=qa'
    catalog = base + '/services'
    page.goto(catalog)
    assert page.locator('.static-catalog-list a').count() == 47
    page.goto(base + '/stati')
    article_source = json.loads((root / 'tilda-content.json').read_text(encoding='utf-8'))
    assert page.locator('.article-index a').count() == len(article_source['/stati']['children'])
    page.goto(base + '/tseny')
    assert page.locator('table').count() == 11 and page.locator('table td').count() > 60
    assert page.locator('.price-notes').count() == 11
    page.goto(base + '/vypolnennye-raboty/mototsikl-ducati')
    assert page.locator('.tilda-editorial img').count() == 7
    page.close()
    print(f'{len(routes)} HTML pages without JS; metadata, 301, 404, prices, articles and preview robots OK', flush=True)

    for width, height in ((1440, 900), (390, 844), (320, 568)):
        page = browser.new_page(viewport={'width': width, 'height': height}, reduced_motion='reduce')
        errors, failures, external = [], [], []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('response', lambda response: failures.append(response.url) if response.status >= 400 else None)
        page.on('request', lambda request: external.append(request.url) if not request.url.startswith(base + '/') else None)
        page.goto(base + '/#services')
        assert page.locator('.tabs [data-nav="services"]').get_attribute('href') == '/services'
        heading = page.locator('.library-heading')
        heading.wait_for()
        start = heading.bounding_box()['y']
        page.locator('#library-scroll').evaluate('el => el.scrollTop = 320')
        assert heading.bounding_box()['y'] < start - 150
        page.locator('#library-scroll').evaluate('el => el.scrollTop = 0')
        page.locator('#library-query').fill('тюнинг крыльев')
        result = page.locator('#library-results a').first
        slug = '/tyuning-atele/tyuning-krylev'
        page.wait_for_function("route => document.querySelector('#library-results a')?.getAttribute('href') === route", arg=slug)
        assert result.get_attribute('href') == slug
        result.click()
        page.wait_for_function("!busy && activeRoute === 'service/tyuning-atele/tyuning-krylev'")
        assert urlparse(page.url).path == slug
        page.locator('#library-detail-more .tilda-editorial').wait_for()
        assert len(page.locator('#library-detail-more .tilda-editorial').inner_text()) > 300
        assert page.locator('#library-detail-photo img').evaluate('img => img.complete && img.naturalWidth')
        assert page.locator('#service-detail .library-detail-copy a[href^="tel:"]').get_attribute('href') == 'tel:+79267929970'
        assert page.locator('#service-detail .library-scroll').evaluate('el => el.scrollWidth <= el.clientWidth')
        if screens:
            page.screenshot(path=screens / f'interactive-{width}.png')
        page.locator('#library-detail-more > ul a').first.click()
        page.wait_for_function("!busy && activeRoute === 'service/tyuning-atele'")
        assert urlparse(page.url).path == '/tyuning-atele'
        page.go_back()
        page.wait_for_function("!busy && activeRoute.endsWith('/tyuning-krylev')")
        page.locator('#service-detail .library-back').click()
        page.wait_for_function("!busy && activeRoute === 'services'")
        assert page.locator('#library-query').input_value() == 'тюнинг крыльев'
        page.goto(base + slug)
        assert 'тюнинг крыльев' in page.locator('h1').inner_text().lower()
        if screens:
            page.screenshot(path=screens / f'direct-{width}.png')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.goto(base + '/#contacts')
        cookie = page.locator('#light .site-footer a', has_text='Файлы cookie')
        cookie.scroll_into_view_if_needed()
        if screens:
            page.screenshot(path=screens / f'footer-{width}.png')
        cookie.click()
        assert page.url == base + '/cookie'
        assert page.locator('h1').is_visible()
        assert not page.context.cookies()
        assert page.evaluate('localStorage.length === 0 && sessionStorage.length === 0')
        page.goto(base + '/tseny')
        page.locator('.price-notes summary').first.click()
        assert page.locator('.price-notes[open]').count() == 1
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        if screens:
            page.screenshot(path=screens / f'prices-{width}.png')
        assert not errors and not failures and not external, (errors, failures, external)
        page.close()
        print(f'{width}x{height}: search, internal navigation, back, direct URL and layout OK', flush=True)
    browser.close()
