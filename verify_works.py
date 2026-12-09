import sys
from pathlib import Path
from verify_header_helpers import choose_header

from playwright.sync_api import sync_playwright

url = Path(__file__).with_name('index.html').resolve().as_uri()
screens = Path(sys.argv[1]) if len(sys.argv) > 1 else None
if screens:
    screens.mkdir(parents=True, exist_ok=True)

with sync_playwright() as runtime:
    browser = runtime.chromium.launch(channel='chrome')
    for width, height in ((1440, 900), (390, 844), (320, 568)):
        page = browser.new_page(viewport={'width': width, 'height': height})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('requestfailed', lambda request: errors.append(request.url))
        page.goto(url + '#works')
        page.wait_for_function("!busy && activeRoute === 'works'")
        buttons = page.locator('#portfolio-options button')
        assert buttons.count() == 9 and page.locator('#portfolio a', has_text='Работа на supremcar.ru').count() == 0
        assert buttons.first.locator('strong').inner_text() == 'Cadillac'
        assert buttons.last.locator('strong').inner_text() == 'Audi A4'
        assert page.locator('#portfolio-detail').is_hidden()
        page.wait_for_function("document.querySelector('#portfolio-options img').naturalWidth > 0")
        assert page.locator('#portfolio-overview').evaluate('el => el.scrollWidth <= el.clientWidth')
        if screens:
            page.screenshot(path=screens / f'works-index-{width}.png')
        for i in range(9):
            button = buttons.nth(i)
            car = button.locator('strong').inner_text()
            button.click()
            page.wait_for_function("car => document.querySelector('#portfolio-car').textContent === car", arg=car)
            figures = page.locator('#portfolio-photo figure')
            assert figures.count() == (1 if i == 8 else 2)
            for figure in figures.all():
                assert figure.locator('img').evaluate('img => img.complete && img.naturalWidth > 0')
                assert figure.locator('figcaption').inner_text()
            if i == 0:
                assert figures.locator('figcaption').all_text_contents() == ['До ремонта', 'После ремонта']
                first, second = [figure.bounding_box() for figure in figures.all()]
                assert (first['y'] == second['y']) if width > 600 else (first['y'] < second['y'])
                page.locator('#portfolio-photo .portfolio-pair').evaluate('el => Promise.all(el.getAnimations().map(anim => anim.finished))')
                if screens:
                    page.screenshot(path=screens / f'cadillac-{width}.png')
            if i == 8:
                assert page.get_by_role('button', name='Следующая работа').is_disabled()
            page.keyboard.press('Escape')
            assert page.locator('#portfolio-detail').is_hidden()
            assert button.evaluate('el => document.activeElement === el')
        for label, count in (('Кузовной ремонт', 4), ('Покраска', 2), ('Детейлинг', 2), ('Мото', 1)):
            page.locator('#portfolio-filters').get_by_role('button', name=label, exact=True).click()
            page.wait_for_function("n => document.querySelectorAll('#portfolio-options button').length === n", arg=count)
            assert buttons.count() == count
        buttons.first.click()
        page.wait_for_function("document.querySelector('#portfolio-car').textContent === 'Ducati Multistrada'")
        assert page.locator('#portfolio-photo figcaption').all_text_contents() == [
            'Снятый диск золотистого цвета', 'Снятый диск чёрного цвета']
        assert page.get_by_role('button', name='Следующая работа').is_disabled()
        page.get_by_role('button', name='К списку работ').click()
        assert buttons.count() == 1
        buttons.first.click()
        page.locator('#portfolio-detail').wait_for()
        choose_header(page, 'works')
        assert page.locator('#portfolio-detail').is_hidden() and buttons.count() == 1
        assert not errors, errors
        page.close()
        print(f'{width}x{height}: all nine works and Cadillac comparison OK', flush=True)
    browser.close()
