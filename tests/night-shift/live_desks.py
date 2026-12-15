"""Exercise the live shift's four hands-on tasks, title and daily save isolation."""

import sys
from datetime import datetime, timedelta, timezone
from playwright.sync_api import expect, sync_playwright
from computer_smoke import set_head


def desks(page, root):
    page.goto(root)
    page.locator("#liveWatch").click()
    key = lambda name: page.locator(f'[data-do="{name}"]').first
    station = lambda i: page.locator(f'[data-floor="desk"][data-arg="{i}"]')
    key("start").click()
    page.keyboard.press("Space")
    page.keyboard.press("r")
    station(0).click()
    cards = page.locator(".proof-grid > div")
    glass = page.locator(".proof-glass button")
    for i in range(6):
        if cards.nth(i).get_attribute("aria-label") != glass.nth(i).get_attribute(
            "aria-label"
        ):
            glass.nth(i).click()
    page.locator(".proof-check").click()
    expect(station(0)).to_be_disabled()
    station(3).click()
    for row in page.locator(".patch-routes span").all_inner_texts():
        for jack in row.split(" → "):
            page.locator(f'[data-jack="{jack}"]').click()
    page.locator(".patch-check").click()
    expect(station(3)).to_be_disabled()
    station(2).click()
    set_head(page, "read", "input", False)
    if page.locator("[data-selector=write]").count():
        set_head(page, "write", "output", False)
    page.locator(".cpu-run").click()
    expect(page.locator(".cpu")).to_have_attribute("data-result", "match")
    page.locator(".cpu-submit").click()
    expect(page.locator(".cpu-status")).to_contain_text("25 seconds")
    page.reload()
    expect(page.locator("#actionCount")).to_have_text("0 actions left")
    expect(page.locator("#hold")).to_have_attribute("aria-label", "Resume watch")
    page.keyboard.press("r")
    for i in range(4):
        expect(station(i)).to_be_disabled()
    page.keyboard.press("Escape")
    key("menu").click()
    key("mode").click()
    expect(page.locator("#ticket")).to_contain_text("Daily")
    key("start").click()
    key("speed").click()
    page.clock.run_for(1300)
    expect(page.locator("#at")).to_have_text("18:00:30")
    page.keyboard.press("r")
    station(1).click()
    for b in page.locator("[data-do=sign]").all():
        a, c = b.text_content().replace("Page", "").split("/")
        if int(a) != int(c):
            b.click()
            break
    expect(station(1)).to_be_disabled()
    page.keyboard.press("Escape")
    key("menu").click()
    key("mode").click()
    expect(page.locator("#actionCount")).to_have_text("0 actions left")
    expect(page.locator("#at")).to_have_text("18:00:00")
    key("menu").click()
    key("mode").click()
    expect(page.locator("#actionCount")).to_have_text("2 actions left")
    expect(page.locator("#at")).to_have_text("18:00:30")
    page.keyboard.press("r")
    run = page.locator("[data-floor=run]")
    run.click()
    expect(page.locator("#roster time")).to_have_text("18:01:45")
    expect(station(1)).to_contain_text("20s")
    page.reload()
    expect(page.locator("#at")).to_have_text("18:01:45")
    page.keyboard.press("Space")
    for _ in range(240):
        if page.locator("#sheet").is_visible():
            break
        page.clock.fast_forward(1000)
    expect(page.locator("#panelTitle")).to_have_text("Watch incomplete")
    key("retry").click()
    expect(key("start")).to_be_visible()
    expect(page.locator("#actionCount")).to_have_text("3 actions left")
    page.reload()
    expect(key("start")).to_be_visible()
    expect(page.locator("#at")).to_have_text("18:00:00")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        page = browser.new_page(
            viewport={"width": 1280, "height": 720}, reduced_motion="reduce"
        )
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on(
            "console", lambda m: errors.append(m.text) if m.type == "error" else None
        )
        start = datetime(2026, 1, 3, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.clock.pause_at(start + timedelta(minutes=1))
        page.set_default_timeout(4300)
        desks(page, sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8763/")
        assert not errors, errors
        browser.close()
        print(
            "Four live desks, pause, save isolation, accelerated clock and failed watch retry passed"
        )
