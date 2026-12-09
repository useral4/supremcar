def choose_header(page, target):
    if page.locator('.mobile-menu summary').is_visible():
        toggle = page.locator('.mobile-menu summary')
        if not page.locator('.mobile-menu').evaluate('(el) => el.open'):
            toggle.click()
        area = '.mobile-menu'
    else:
        area = '.tabs'
    page.locator(f'{area} [data-nav="{target}"]').click()
