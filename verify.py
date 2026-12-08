import sys
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright


root = Path(__file__).resolve().parent
url = (root / "catalog.html").as_uri()
screens = Path(sys.argv[1]) if len(sys.argv) > 1 else None
if screens:
    screens.mkdir(parents=True, exist_ok=True)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome")
    coverage = browser.new_page(reduced_motion="reduce")
    coverage.goto(url)
    paths = coverage.evaluate("[...catalogEntries.keys()]")
    assert len(paths) == 93
    names = coverage.evaluate("serviceClips")
    assert set(paths) == set(names) and len(set(names.values())) == 93
    expected_art = coverage.evaluate("""[...new Set([...catalogEntries].map(([path, entry]) => {
        const [image] = closeups[servicePresentation(path, entry).shot];
        return image;
    }))]""")
    for image in expected_art:
        assert (root / "assets" / "studio" / f"{image}.webp").is_file(), image
    for path in paths:
        with Image.open(root / "assets" / "clips" / f"{names[path]}.gif") as clip:
            assert clip.n_frames >= 4
            start = clip.convert("RGB")
            clip.seek(clip.n_frames - 1)
            assert ImageChops.difference(start, clip.convert("RGB")).getbbox()
        with Image.open(root / "assets" / "clips" / f"{names[path]}-motion.webp") as clip:
            assert clip.size == (1600, 900) and clip.n_frames >= 4
        coverage.evaluate("(path) => location.hash = 'service' + path", path)
        coverage.wait_for_function(
            "(path) => !document.querySelector('#detail').hidden && "
            "location.hash === '#service' + path && "
            "document.querySelector('.service-stage .service-clip')?.src.endsWith('.webp') && "
            "document.querySelector('.service-stage .service-clip')?.naturalWidth > 0",
            arg=path, timeout=3000,
        )
        assert coverage.locator("#detail-description").inner_text().strip(), path
        assert coverage.locator("#service-zone").inner_text() != "Иллюстрация недоступна", path
    print("Scene and description coverage: 93/93", flush=True)
    coverage.close()
    for width, height in ((1440, 900), (768, 1024), (390, 844), (320, 568)):
        page = browser.new_page(viewport={"width": width, "height": height})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("requestfailed", lambda req: errors.append(req.url))
        page.goto(url)
        assert page.evaluate("document.fonts.ready.then(() => [...document.fonts].some(f => f.status === 'loaded'))")
        page.wait_for_function("document.querySelector('.home-stage img')?.naturalWidth > 0")
        background = page.locator(".config-figure").bounding_box()
        assert background["x"] == 0 and background["y"] == 0
        assert background["width"] == width and background["height"] >= height
        if screens:
            page.screenshot(path=screens / f"home-{width}.png")
        home_groups = page.locator("#home-groups")
        home_groups.get_by_role("button", name="Полировка", exact=True).click()
        assert page.locator("#home-service-title").inner_text() == "Полировка автомобиля"
        page.wait_for_function("document.querySelector('.home-stage').dataset.phase === 'approach'")
        page.wait_for_function("""() => {
            const stage = document.querySelector('.home-stage');
            const [wide, closeup] = stage.children;
            return stage.dataset.phase === 'approach' && wide && closeup
                && new DOMMatrix(getComputedStyle(wide).transform).a > 1.05
                && Number(closeup.style.opacity) === 0;
        }""")
        page.wait_for_function("document.querySelector('.home-stage').dataset.scene === 'gloss'")
        assert page.locator(".home-stage img").get_attribute("src").endswith("paint.webp")
        if screens:
            page.screenshot(path=screens / f"home-polish-{width}.png")
        home_groups.get_by_role("button", name="Химчистка", exact=True).click()
        page.wait_for_function("document.querySelector('.home-stage').dataset.phase === 'arrival'")
        assert page.locator(".home-stage .camera-plate").count() == 2
        assert page.locator(".home-stage").evaluate("stage => [...stage.children].every(node => getComputedStyle(node).clipPath === 'none')")
        page.wait_for_function("document.querySelector('.home-stage').dataset.scene === 'cabin'")
        assert page.locator(".home-stage img").get_attribute("src").endswith("interior.webp")
        assert page.locator("#home-service-title").inner_text() == "Химчистка салона"
        assert page.locator("[data-page='home']").get_attribute("aria-current") == "page"
        if screens:
            page.screenshot(path=screens / f"home-cabin-{width}.png")
        page.locator("#home-options").get_by_role("button", name="Химчистка кожаного салона", exact=True).click()
        page.wait_for_function("document.querySelector('.home-stage').dataset.scene === 'leather'")
        assert page.locator(".home-stage img").get_attribute("src").endswith("leather.webp")
        home_groups.get_by_role("button", name="Покраска", exact=True).click()
        page.locator("#home-options").get_by_role("button", name="Покраска заднего бампера", exact=True).click()
        assert page.locator("#home-zone").inner_text() == "Задний бампер"
        page.wait_for_function("document.querySelector('.home-stage').dataset.scene === 'rear'")
        page.evaluate("""() => {
            const buttons = [...document.querySelectorAll('#home-groups button')];
            buttons.find(b => b.textContent === 'Полировка').click();
            buttons.find(b => b.textContent === 'Химчистка').click();
        }""")
        page.wait_for_function("document.querySelector('.home-stage').dataset.scene === 'cabin'")
        assert page.locator(".home-stage .camera-plate").count() == 1
        home_groups.get_by_role("button", name="По маркам", exact=True).click()
        page.locator("#home-brand").select_option(label="BMW")
        page.locator("#home-options").get_by_role("button", name="Покраска BMW", exact=True).click()
        assert page.locator("#home-service-title").inner_text() == "Покраска BMW"
        page.locator("[data-page='services']").click()
        assert page.locator("#results a").count() == 47
        page.locator("#query").fill("заднего бампера")
        assert page.locator("#results a").count() == 1
        page.locator("#results a").click()
        page.wait_for_function("location.hash.endsWith('pokraska-zadnego-bampera-avto') && !document.querySelector('#detail').hidden")
        assert "заднего бампера" in page.locator("#detail-title").inner_text()
        assert page.locator("#detail-source").count() == 0
        page.evaluate("location.hash = 'service/himchistka-salona-avtomobilya'")
        page.wait_for_function("document.querySelector('.service-stage .service-clip:last-child')?.src.includes(serviceClips['/himchistka-salona-avtomobilya'] + '-motion.webp?')")
        if screens:
            page.screenshot(path=screens / f"salon-{width}.png")
        page.evaluate("location.hash = 'service/polirovka-kuzova-avtomobilya'")
        page.wait_for_function("document.querySelector('.service-stage .service-clip:last-child')?.src.includes(serviceClips['/polirovka-kuzova-avtomobilya'] + '-motion.webp?')")
        assert page.locator("#service-zone").inner_text() == "Лакокрасочное покрытие"
        if screens:
            page.screenshot(path=screens / f"polish-{width}.png")
        page.go_back()
        page.go_back()
        page.go_back()
        assert page.locator("#query").input_value() == "заднего бампера"
        page.locator("#query").fill("неизвестно")
        page.get_by_role("button", name="Сбросить поиск").click()
        page.get_by_role("button", name="По маркам").click()
        assert page.locator("#results a").count() == 46
        page.locator("#query").fill("bmw покраска")
        assert page.locator("#results a").count() == 1
        if screens:
            page.screenshot(path=screens / f"catalog-{width}.png")
        page.locator("[data-page='works']").click()
        assert page.locator("#work-options button").count() == 9
        for car in ("Mercedes G63", "Jaguar XF", "Jaguar XE", "Honda HR-V", "Subaru Forester",
                    "Mazda RX-7", "Ducati Multistrada", "Cadillac", "Audi A4"):
            page.get_by_role("button", name=car).click()
            page.wait_for_function(
                "(car) => document.querySelector('.work-photo img:last-child')?.alt.startsWith(car)",
                arg=car,
            )
        page.locator("[data-page='contacts']").click()
        page.wait_for_timeout(700)
        if screens:
            page.screenshot(path=screens / f"contacts-{width}.png")
        assert page.locator(".contact-copy p").first.inner_text().endswith("31Б")
        assert page.locator(".contact-actions a[href^='tel:']").last.get_attribute("href") == "tel:+79267929970"
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
        assert not errors, errors
        print(f"{width}x{height}: OK")
        page.close()
    browser.close()
