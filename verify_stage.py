import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
url = (root / "index.html").as_uri()
screens = Path(sys.argv[1]) if len(sys.argv) > 1 else None
if screens:
    screens.mkdir(parents=True, exist_ok=True)

with sync_playwright() as browser_api:
    browser = browser_api.chromium.launch(channel="chrome")
    for width, height in ((1920, 800), (1440, 900), (768, 1024), (390, 844), (320, 568)):
        page = browser.new_page(viewport={"width": width, "height": height})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("requestfailed", lambda request: errors.append(request.url))
        page.goto(url)
        page.wait_for_function("getComputedStyle(document.querySelector('#app')).opacity === '1'")
        assert page.locator("#app").bounding_box() == {"x": 0, "y": 0, "width": width, "height": height}
        assert page.locator("#layers img").first.evaluate("img => img.complete && img.naturalWidth > 0")
        if screens:
            page.screenshot(path=screens / f"body-{width}.png")
        page.keyboard.press("ArrowRight")
        page.wait_for_function("""() => {
            const visible = document.querySelectorAll('.paint:not([hidden])');
            return busy && visible.length === 1 && !visible[0].style.clipPath &&
                Number(visible[0].style.opacity) > .1 && Number(visible[0].style.opacity) < .7;
        }""")
        page.wait_for_function("!busy")
        assert page.locator("#selected-name").inner_text() == "Покраска авто"
        assert page.locator(".paint:not([hidden]) img").get_attribute("src").endswith("paint-intro-end.webp")
        assert page.locator("#ticker .dot").count() == 0
        assert page.locator('[data-nav="details"]').inner_text() == "Покраска деталей"
        if screens:
            page.screenshot(path=screens / f"paint-prep-{width}.png")
        page.locator("#track .tk").nth(2).click()
        page.wait_for_function("!busy && state.selected[0] === 2")
        page.locator("#track .tk").nth(3).click()
        page.wait_for_function("!busy && state.selected[0] === 3")
        assert page.locator(".paint:not([hidden]) img").get_attribute("src").endswith("detailing-wide.webp")
        page.wait_for_function("document.querySelector('.overview-wide img').naturalWidth > 0")
        assert page.locator(".overview-wide img").evaluate_all("""(images, landscape) =>
            images.length === 1 && images.every(img => img.naturalWidth === 1672 &&
                getComputedStyle(img).objectFit === (landscape ? 'cover' : 'contain'))""", width > height)
        if screens:
            page.screenshot(path=screens / f"detailing-{width}.png")
        page.evaluate("window.originalHeader = document.querySelector('.header')")
        page.locator('[data-nav="details"]').click()
        page.wait_for_function("!busy && state.step === 1 && state.zoom === 1")
        assert page.locator("#wheelCards .wc").count() == 3
        assert page.locator("#frame .shot:not([hidden]) img").get_attribute("src").endswith("prep-bumper-wide.webp")
        if screens:
            page.screenshot(path=screens / f"detail-{width}.png")
        page.locator("#wheelCards .wc").nth(1).click()
        page.wait_for_function("""() => [...document.querySelectorAll('#frame .shot:not([hidden])')]
            .some(el => el.style.clipPath.startsWith('inset') && el.style.transform.includes('translateX'))""")
        page.wait_for_function("!busy && state.selected[1] === 1")
        assert "дверей" in page.locator("#selected-name").inner_text()
        assert page.locator("#frame .shot:not([hidden]) img").get_attribute("src").endswith("prep-door-wide.webp")
        if screens:
            page.screenshot(path=screens / f"door-{width}.png")
        page.locator("#wheelCards .wc").nth(2).click()
        page.wait_for_function("!busy && state.selected[1] === 2")
        roof = page.locator("#frame .shot:not([hidden]) img")
        assert roof.get_attribute("src").endswith("prep-roof-wide.webp")
        assert roof.evaluate("img => img.complete && img.naturalWidth === 1672")
        assert roof.evaluate("img => getComputedStyle(img).objectFit") == (
            "cover" if 1.6 <= width / height <= 2 else "contain"
        )
        if screens:
            page.screenshot(path=screens / f"roof-{width}.png")
        page.locator('[data-nav="interior"]').click()
        page.wait_for_function("""() => [...document.querySelectorAll('#frame .shot:not([hidden])')]
            .some(el => el.style.clipPath.startsWith('inset') && el.style.transform.includes('translateY'))""")
        if screens:
            page.screenshot(path=screens / f"vertical-{width}.png")
        page.wait_for_function("!busy && state.step === 2")
        cards = page.locator("#matCards .mc")
        work_photos = ("extraction", "detail-brush", "leather", "sewing", "alcantara")
        assert cards.count() == len(work_photos)
        assert len(set(cards.locator("small").all_text_contents())) == len(work_photos)
        for i, name in enumerate(work_photos):
            if i:
                cards.nth(i).click()
                if i == 2:
                    page.wait_for_function("""() => [...document.querySelectorAll('#frame .shot:not([hidden])')]
                        .some(el => el.style.filter.startsWith('blur'))""")
                page.wait_for_function("i => !busy && state.selected[2] === i", arg=i)
            photo = page.locator("#frame .shot:not([hidden]) img")
            assert photo.get_attribute("src").endswith(f"cabin-{name}.webp")
            assert photo.evaluate("img => img.complete && img.naturalWidth === 1672")
            assert cards.nth(i).locator("small").inner_text() in page.locator("#selection-scene").inner_text()
            assert page.locator("#selection-scene").inner_text().endswith("Иллюстрация")
            if screens:
                page.screenshot(path=screens / f"cabin-{name}-{width}.png")
        page.locator("#selected-link").click()
        page.wait_for_function("!busy && activeRoute.endsWith('/peretyazhka-salona-alkantaroj')")
        assert page.locator("#library-detail-photo img").get_attribute("src").endswith("cabin-alcantara.webp")
        page.go_back()
        page.wait_for_function("!busy && activeRoute === 'interior'")
        page.locator('[data-nav="contacts"]').click()
        page.wait_for_function("document.querySelector('#light').style.clipPath.startsWith('polygon')")
        page.wait_for_function("!busy && state.step === 3")
        assert page.locator("#specs a[href^='tel:']").get_attribute("href") == "tel:+79267929970"
        if screens:
            page.screenshot(path=screens / f"contact-{width}.png")
        page.locator('[data-nav="home"]').click()
        page.wait_for_function("!busy && state.step === 0")
        assert page.locator("#light").is_hidden()
        assert page.locator("#light").evaluate("el => el.style.clipPath === ''")
        page.locator('[data-nav="works"]').click()
        page.wait_for_function("document.querySelector('#portfolio').style.clipPath.startsWith('inset')")
        page.wait_for_function("!busy && activeRoute === 'works'")
        assert page.locator("#portfolio-options button").count() == 9
        assert page.locator('#portfolio-options button').first.locator('strong').inner_text() == 'Cadillac'
        page.locator('#portfolio-options button').first.click()
        page.locator('#portfolio-photo img').first.wait_for()
        assert page.locator("#portfolio-photo img").first.evaluate("img => img.complete && img.naturalWidth > 0")
        page.get_by_role("button", name="Следующая работа").click()
        page.wait_for_function("document.querySelector('#portfolio-car').textContent === 'Mercedes G63'")
        assert "Mercedes" in page.locator("#portfolio-photo img").first.get_attribute("alt")
        assert page.locator('#portfolio-photo figcaption').all_text_contents() == ['До ремонта', 'После ремонта']
        assert page.locator('#portfolio a[href^="https://supremcar.ru"]').count() == 0
        assert page.locator('.header [data-next]').count() == 0
        if screens:
            page.screenshot(path=screens / f"works-{width}.png")
        page.locator('[data-nav="services"]').click()
        page.wait_for_function("document.querySelector('#library').style.clipPath.startsWith('inset')")
        page.wait_for_function("!busy && activeRoute === 'services'")
        assert page.locator("#library-results a").count() == 47
        if screens:
            page.screenshot(path=screens / f"catalog-{width}.png")
        page.locator("#library-query").fill("заднего бампера")
        page.wait_for_function("document.querySelectorAll('#library-results a').length === 1")
        assert page.locator("#library-results a").count() == 1
        page.locator("#library-results a").scroll_into_view_if_needed()
        prior_scroll = page.locator("#library .library-scroll").evaluate("el => el.scrollTop")
        page.locator("#library-results a").click()
        page.wait_for_function("""() => {
            const panel = document.querySelector('#service-detail');
            return panel.style.clipPath.startsWith('polygon')
                && document.querySelector('#library-detail-photo').style.transform.startsWith('scale');
        }""")
        if screens:
            page.screenshot(path=screens / f"service-transition-{width}.png")
        page.wait_for_function("!busy && activeRoute.startsWith('service/')")
        assert "заднего бампера" in page.locator("#library-detail-title").inner_text()
        assert page.locator("#service-detail").evaluate("el => el.style.clipPath === ''")
        page.wait_for_function("Boolean(document.querySelector('#library-detail-photo img')?.naturalWidth)")
        page.go_back()
        page.wait_for_function("!busy && activeRoute === 'services'")
        assert page.locator("#library-query").input_value() == "заднего бампера"
        assert page.locator("#library .library-scroll").evaluate("el => el.scrollTop") == prior_scroll
        assert page.locator("#library-results a[data-last-opened]").count() == 1
        page.locator("#library-query").fill("покраска крыши")
        page.locator('#library-results a[data-service-path$="pokraska-kryshi-avtomobilya"]').click()
        page.wait_for_function("!busy && activeRoute.endsWith('/pokraska-kryshi-avtomobilya')")
        assert page.locator("#library-detail-photo img").evaluate(
            "img => img.src.endsWith('prep-roof-wide.webp') && img.naturalWidth === 1672"
        )
        assert page.evaluate("location.pathname.endsWith('/index.html') && document.querySelectorAll('.header').length === 1 && document.querySelector('.header') === window.originalHeader")
        assert not errors, errors
        print(f"{width}x{height}: body, details, interior, contacts, works and catalog OK", flush=True)
        page.close()
    browser.close()
