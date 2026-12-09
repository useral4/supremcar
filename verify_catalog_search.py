import sys
from pathlib import Path
from verify_header_helpers import choose_header

from playwright.sync_api import expect, sync_playwright

url = Path(__file__).with_name('index.html').resolve().as_uri()
screens = Path(sys.argv[1]) if len(sys.argv) > 1 else None
if screens:
    screens.mkdir(parents=True, exist_ok=True)

with sync_playwright() as runtime:
    browser = runtime.chromium.launch(channel='chrome')
    for width, height, reduce in ((1440, 900, 'no-preference'), (390, 844, 'no-preference'), (320, 568, 'reduce')):
        page = browser.new_page(viewport={'width': width, 'height': height}, reduced_motion=reduce)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('requestfailed', lambda request: errors.append(request.url))
        page.goto(url + '#services')
        page.wait_for_function("!busy && activeRoute === 'services'")
        query = page.locator('#library-query')
        options = page.get_by_role('option')
        results = page.locator('#library-results')
        query.focus()
        expect(options).to_have_count(4)
        for value, expected in (
            ('пакраска', 'Покраска авто'), ('gjrhfcrf', 'Покраска авто'),
            ('химка', 'Химчистка салона'), ('полировка лобового', 'Полировка стёкол автомобиля'),
            ('бмв покраска', 'Покраска BMW'), ('покраска задний бампер', 'Покраска заднего бампера'),
        ):
            query.fill(value)
            expect(options.first).to_contain_text(expected)
        expect(results.locator('a').first).to_contain_text('Покраска заднего бампера')
        if screens:
            page.locator('#library-suggestions').evaluate('el => el.scrollTop = 0')
            page.screenshot(path=screens / f'search-{width}.png')
        query.press('ArrowDown')
        expect(query).to_have_attribute('aria-activedescendant', 'library-suggestion-0')
        query.press('Enter')
        page.wait_for_function("!busy && activeRoute.endsWith('pokraska-zadnego-bampera-avto')")
        page.go_back()
        page.wait_for_function("!busy && activeRoute === 'services'")
        expect(query).to_have_value('покраска задний бампер')
        query.fill('абсолютнонесуществующее')
        expect(page.locator('#library-count')).to_have_text('Ничего не найдено')
        page.get_by_role('button', name='Сбросить поиск').click()
        expect(results.locator('a')).to_have_count(47)
        expect(query).to_have_value('')
        filters = page.locator('.library-filters')
        filters.get_by_role('button', name='Мойка', exact=True).click()
        expect(results.locator('a')).to_have_count(2)
        query.fill('покраска')
        expect(page.get_by_role('button', name='Искать по всем услугам')).to_be_visible()
        page.get_by_role('button', name='Искать по всем услугам').click()
        expect(results.locator('a').first).to_contain_text('Покраска авто')
        query.focus()
        query.press('ArrowDown')
        query.press('Escape')
        expect(query).to_have_attribute('aria-expanded', 'false')
        query.fill('химка')
        options.first.click()
        page.wait_for_function("!busy && activeRoute.endsWith('/himchistka-salona-avtomobilya')")
        choose_header(page, 'works')
        page.wait_for_function("!busy && activeRoute === 'works'")
        works = page.locator('#portfolio-options')
        work_filters = page.locator('#portfolio-filters')
        work_filters.get_by_role('button', name='Покраска', exact=True).click()
        if reduce == 'no-preference':
            assert works.evaluate('el => el.getAnimations().length > 0')
        expect(works.locator('button')).to_have_count(2)
        work_filters.get_by_role('button', name='Мото', exact=True).click()
        work_filters.get_by_role('button', name='Детейлинг', exact=True).click()
        expect(works.locator('button').first).to_contain_text('Jaguar XF')
        assert not errors, errors
        page.close()
        print(f'{width}x{height}: suggestions, matching, filtering and work transitions OK', flush=True)
    browser.close()
