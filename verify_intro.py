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
    for width, height in ((1440, 900), (390, 844)):
        page = browser.new_page(viewport={'width': width, 'height': height})
        errors = []
        videos = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('request', lambda request: videos.append(request.url) if request.url.endswith('.mp4') else None)
        page.goto(url)
        page.wait_for_function("document.querySelector('.hero-intro video')?.currentTime > .9")
        video = page.locator('.hero-intro video')
        assert video.evaluate("v => v.currentSrc.endsWith('paint-intro.mp4') && v.muted && v.playsInline && !v.loop")
        assert not any('detailing-film' in url for url in videos)
        assert video.evaluate('v => v.videoWidth') == 1920
        if width <= 600:
            assert video.bounding_box() == {'x': 0, 'y': 0, 'width': width, 'height': height}
            assert video.evaluate('v => getComputedStyle(v).objectFit') == 'cover'
        assert page.locator('.tabs [data-nav="services"]').is_enabled()
        if screens:
            page.screenshot(path=screens / f'intro-{width}.png')
        assert page.locator('.intro-stop').count() == 0
        assert page.locator('.header .tabs').is_visible() or page.locator('.mobile-menu summary').is_visible()
        page.wait_for_function('!busy && state.selected[0] === 1')
        assert page.locator('.paint:not([hidden]) img').get_attribute('src').endswith('paint-intro-end.webp')
        assert page.locator('#selected-link').get_attribute('href').endswith('/pokraska-avto.html')
        assert page.locator('.hero-intro video').count() == 0
        if screens:
            page.screenshot(path=screens / f'intro-end-{width}.png')
        if width > 700:
            page.mouse.move(width / 2, height / 3)
            page.mouse.wheel(0, -120)
        else:
            page.locator('#track .tk').first.click()
        page.wait_for_function("""() => {
            const visible = [...document.querySelectorAll('.paint:not([hidden])')];
            return busy && visible.length === 1 && !visible[0].style.clipPath &&
                Number(visible[0].style.opacity) > .1 && Number(visible[0].style.opacity) < .7;
        }""")
        if screens:
            page.screenshot(path=screens / f'paint-to-body-{width}.png')
        page.wait_for_function('!busy && state.selected[0] === 0')
        assert page.locator('.paint:not([hidden]) img').get_attribute('src').endswith('paint-intro-start.webp')
        page.locator('#track .tk').nth(1).click()
        page.wait_for_function('!busy && state.selected[0] === 1')
        assert page.locator('.paint:not([hidden]) img').get_attribute('src').endswith('paint-intro-end.webp')
        page.locator('#track .tk').first.click()
        page.wait_for_function('!busy && state.selected[0] === 0')
        choose_header(page, 'services')
        page.wait_for_function("!busy && activeRoute === 'services'")
        choose_header(page, 'home')
        page.wait_for_function("!busy && activeRoute === 'home'")
        assert page.locator('.paint:not([hidden]) img').get_attribute('src').endswith('paint-intro-start.webp')
        assert page.locator('.hero-intro video').count() == 0
        for i in (1, 2, 3):
            page.locator('#track .tk').nth(i).click()
            page.wait_for_function("""() => {
                const visible = [...document.querySelectorAll('.paint:not([hidden])')];
                return busy && visible.length === 1 && !visible[0].style.clipPath &&
                    Number(visible[0].style.opacity) > .1 && Number(visible[0].style.opacity) < .7;
            }""")
            page.wait_for_function('i => !busy && state.selected[0] === i', arg=i)
        detailing = page.locator('.paint:nth-child(4) .hero-intro')
        page.wait_for_function("document.querySelector('.paint:nth-child(4) video')?.currentTime > .5")
        assert detailing.locator('video').get_attribute('src').endswith('detailing-film.mp4')
        assert page.locator('.paint:nth-child(4) .film-frame img').get_attribute('src').endswith('detailing-film-start.webp')
        assert page.locator('.intro-stop').count() == 0
        if width <= 600:
            assert detailing.locator('video').bounding_box() == {'x': 0, 'y': 0, 'width': width, 'height': height}
        if screens:
            page.screenshot(path=screens / f'detailing-video-{width}.png')
        detailing.locator('img').wait_for()
        assert detailing.locator('img').get_attribute('src').endswith('detailing-film-end.webp')
        if screens:
            page.screenshot(path=screens / f'detailing-end-{width}.png')
        page.locator('#track .tk').nth(2).click()
        page.wait_for_function('!busy && state.selected[0] === 2')
        page.locator('#track .tk').nth(3).click()
        page.wait_for_function('!busy && state.selected[0] === 3')
        assert detailing.locator('img').is_visible() and detailing.locator('video').count() == 0
        assert not errors, errors
        page.close()
    page = browser.new_page(reduced_motion='reduce')
    page.goto(url)
    assert page.locator('.hero-intro').count() == 0
    assert page.locator('.film-frame img').first.is_visible()
    page.close()
    page = browser.new_page()
    page.goto(url)
    page.wait_for_function("document.querySelector('.hero-intro video')?.currentTime > .9")
    choose_header(page, 'details')
    page.wait_for_function("busy && state.step === 1")
    assert page.locator('.hero-intro video').evaluate('v => v.paused')
    page.wait_for_function("!busy && activeRoute === 'details'")
    assert page.locator('.hero-intro video').count() == 0
    assert page.evaluate('state.selected[0]') == 0
    page.close()
    page = browser.new_page()
    page.goto(url + '#interior')
    page.wait_for_function("!busy && activeRoute === 'interior'")
    assert page.locator('.hero-intro').count() == 0
    deferred = []
    page.route('**/paint-intro.mp4', lambda route: deferred.append(route))
    page.goto(url)
    page.locator('.film-frame img').first.wait_for()
    page.wait_for_function("document.querySelector('.film-frame img').naturalWidth > 0")
    page.wait_for_function("Boolean(document.querySelector('.hero-intro video'))")
    assert page.locator('.film-frame img').first.get_attribute('src').endswith('paint-intro-start.webp')
    assert page.locator('.hero-intro video').is_hidden()
    assert not page.locator('img[src$="scenes/body.webp"]').count()
    if screens:
        page.screenshot(path=screens / 'intro-delayed.png')
    assert deferred
    for route in deferred:
        route.abort()
    page.wait_for_function("!document.querySelector('.hero-intro')")
    assert page.locator('.film-frame img').first.is_visible()
    browser.close()
    print('Desktop and mobile Full HD playback, detailing continuity, return, early exit, reduced motion and media failure OK')
