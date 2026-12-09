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
        mobile = width <= 600
        toggle = page.locator('.mobile-menu summary')
        if mobile:
            assert nav.is_hidden() and toggle.is_visible()
            nav = page.locator('.mobile-menu nav')
            toggle.click()
            assert nav.locator('a:visible').count() == 7
            toggle.press('Escape')
            assert nav.is_hidden()
        else:
            assert nav.locator('a').evaluate_all("""links =>
              links.length === 7 && links.every(a => a.scrollWidth <= a.clientWidth)
              && new Set(links.map(a => a.offsetTop)).size === 1
            """), width

        def choose(target):
            if mobile:
                toggle.click()
            nav.locator(f'[data-nav={target}]').click()

        for target in ('home', 'details'):
            choose('services')
            page.wait_for_function("!busy && activeRoute === 'services'")
            choose(target)
            page.wait_for_function("""busy &&
              document.querySelector('#library').style.clipPath.startsWith('polygon(') &&
              !document.querySelector('#interior').style.clipPath.startsWith('circle(')""")
            page.wait_for_function("route => !busy && activeRoute === route", arg=target)
            assert page.locator('#library').is_hidden()

        if width <= 600:
            choose('home')
            page.wait_for_function("!busy && activeRoute === 'home'")
            page.locator('.tk').nth(1).click()
            page.wait_for_function("!busy && state.selected[0] === 1")
            page.wait_for_function("""document.querySelector('#ticker').getBoundingClientRect().bottom
              < document.querySelector('.selection').getBoundingClientRect().top""")
            assert page.locator('#track').evaluate('el => getComputedStyle(el).position === "absolute"')
            assert page.locator('.tk[aria-pressed=true]').evaluate('el => getComputedStyle(el).backgroundColor === "rgba(0, 0, 0, 0)"')
            assert page.locator('#selected-link').evaluate('el => el.getBoundingClientRect().bottom <= innerHeight')
            assert page.evaluate("""() => {
              const photo = document.querySelector('.paint:not([hidden]) .overview-photo img');
              const gap = document.querySelector('#ticker').getBoundingClientRect().top
                - photo.getBoundingClientRect().bottom;
              return gap >= 0 && gap <= 20;
            }""")
            choose('details')
            page.wait_for_function("!busy && activeRoute === 'details'")
            page.wait_for_function("""document.querySelector('.selection').getBoundingClientRect().bottom
              < document.querySelector('#wheelCards').getBoundingClientRect().top""")
        if mobile:
            toggle.click()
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
