import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
url = (root / 'index.html').as_uri()
screens = Path(sys.argv[1]) if len(sys.argv) > 1 else None
if screens:
    screens.mkdir(parents=True, exist_ok=True)

with sync_playwright() as runtime:
    browser = runtime.chromium.launch(channel='chrome')
    for width, height in ((1440, 900), (390, 844)):
        page = browser.new_page(viewport={'width': width, 'height': height}, reduced_motion='reduce')
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('requestfailed', lambda request: errors.append(request.url))
        page.goto(url + '#services')
        page.wait_for_function("!busy && activeRoute === 'services'")
        entries = page.locator('#library-results a').evaluate_all("""links => links.map(link => ({
            hash: '#service' + link.dataset.servicePath, title: link.textContent, thumb: link.querySelector('img')?.getAttribute('src')
        }))""")
        assert len(entries) == 47
        assert len({item['thumb'] for item in entries}) == 47
        assert all((root / item['thumb']).is_file() for item in entries)
        page.wait_for_function("document.querySelector('#library-results img').naturalWidth > 0")
        if screens:
            page.screenshot(path=screens / f'catalog-{width}.png')
        selected = entries if width > 700 else [entries[i] for i in (0, 13, 19, 34, 41, 46)]
        for i, item in enumerate(selected):
            page.evaluate('(hash) => { location.hash = hash }', item['hash'])
            page.wait_for_function('hash => !busy && "#" + activeRoute === hash', arg=item['hash'])
            image = page.locator('#library-detail-photo img')
            assert image.evaluate('img => img.complete && img.naturalWidth >= 1000')
            assert image.get_attribute('src').endswith(Path(item['thumb']).name)
            assert page.locator('#library-detail-title').inner_text() == item['title']
            assert page.locator('#library-detail-zone').inner_text() == 'Иллюстрация'
            assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
            if screens and (width <= 700 or i in (0, 13, 19, 34, 41, 46)):
                page.screenshot(path=screens / f'service-{i}-{width}.png')
        assert not errors, errors
        page.close()
        print(f'{width}x{height}: 47 thumbnails; {len(selected)} service photo routes OK', flush=True)
    browser.close()
