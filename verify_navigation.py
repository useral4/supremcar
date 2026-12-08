import sys

from playwright.sync_api import sync_playwright


base = sys.argv[1].rstrip('/') + '/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome')
    for width, height in ((1440, 900), (1027, 768), (601, 800), (390, 760), (320, 568)):
        page = browser.new_page(viewport={'width': width, 'height': height})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script("addEventListener('pagereveal', e => { window.hasPageTransition = Boolean(e.viewTransition); })")
        page.goto(base + '#works')
        page.wait_for_function("!busy && activeRoute === 'works'")
        nav = page.locator('.header .tabs')
        assert nav.locator('a').evaluate_all("""(links, rows) =>
          links.length === 7 && links.every(a => a.scrollWidth <= a.clientWidth && a.scrollHeight <= a.clientHeight)
          && new Set(links.map(a => a.offsetTop)).size === rows
        """, 2 if width <= 600 else 1), width
        if width <= 600:
            page.locator('[data-nav=home]').click()
            page.wait_for_function("!busy && activeRoute === 'home'")
            page.locator('.tk').nth(1).click()
            page.wait_for_function("!busy && state.selected[0] === 1")
            page.wait_for_function("""document.querySelector('#ticker').getBoundingClientRect().bottom
              < document.querySelector('.selection').getBoundingClientRect().top""")
            page.locator('[data-nav=details]').click()
            page.wait_for_function("!busy && activeRoute === 'details'")
            page.wait_for_function("""document.querySelector('.selection').getBoundingClientRect().bottom
              < document.querySelector('#wheelCards').getBoundingClientRect().top""")
        nav.get_by_role('link', name='Статьи').click()
        assert page.url.rstrip('/').endswith('/stati')
        assert page.locator('.article-index li').count() == 12
        if '/supremcar/' in base:
            page.wait_for_function('window.hasPageTransition === true')
        page.locator('.article-index a').first.click()
        if '/supremcar/' in base:
            page.wait_for_function('window.hasPageTransition === true')
        assert not errors, errors
        page.close()
        print(width, 'navigation, scene spacing and article transitions OK', flush=True)
    browser.close()
