"""Touch the actual CRT in the December 15 exercise. No index or game internals."""

import sys
from datetime import datetime, timedelta, timezone
from playwright.sync_api import expect, sync_playwright


def play(page, root, touch):
    start = datetime(2026, 12, 15, 1, 0, tzinfo=timezone.utc)
    page.clock.install(time=start)
    page.clock.pause_at(start + timedelta(minutes=1))
    page.goto(root)
    page.locator("#liveWatch").click()
    page.get_by_role("button", name="Watch menu").click()
    page.get_by_role("link", name="Film archive").click()
    page.evaluate("document.fonts.ready")

    def press(sel):
        button = page.locator(sel + ":visible").first
        if touch:
            button.tap()
        else:
            button.click()
        page.clock.run_for(75)

    def key(name):
        press(f'[data-do="{name}"]')

    def tick(n):
        for _ in range(n):
            page.clock.fast_forward(1000)
        page.clock.run_for(90)

    def pick(x, y, verb):
        canvas = page.locator("#glass")
        canvas.scroll_into_view_if_needed()
        box = canvas.bounding_box()
        point = (box["x"] + box["width"] * x, box["y"] + box["height"] * y)
        if touch:
            page.touchscreen.tap(*point)
        else:
            page.mouse.click(*point)
        page.clock.run_for(80)
        expect(page.locator("#subject")).to_contain_text(verb)

    key("menu")
    key("mode")
    expect(page.locator("#watchName")).to_contain_text("Daily")
    page.evaluate("document.fonts.ready")
    key("start")
    pick(0.421, 0.253, "Post")
    press("[data-do=submit][data-value=cpu]")
    tick(4)
    press('[data-crew=move][data-index="0"]')
    press('[data-crew=move][data-index="1"]')
    expect(page.locator("#need")).to_contain_text("on the way")
    tick(6)
    pick(0.246, 0.646, "Erase")
    press("[data-do=submit][data-value=cpu]")
    tick(18)
    expect(page.locator("#task")).to_have_text("Projection ready")
    pick(0.214, 0.489, "Post")
    pick(0.507, 0.54, "Link")
    press("[data-do=submit][data-value=line]")
    expect(page.locator("#slips")).to_contain_text("Link")
    tick(3)
    for _ in range(10):
        if page.locator("#sheet").is_visible():
            break
        key("jump")
    expect(page.locator("#panelTitle")).to_have_text("Pictures agree")
    expect(page.locator('[data-print="0"]')).to_be_visible()
    expect(page.locator("figcaption")).to_contain_text("18:20")
    key("continue")
    expect(page.locator("[data-do=lock]")).to_be_disabled()
    key("delegate")
    expect(page.locator("#openFloor")).to_contain_text("2 actions")
    key("pause")
    page.reload()
    expect(page.locator("#hold")).to_have_attribute("aria-label", "Resume watch")
    expect(page.locator("#openFloor")).to_contain_text("2 actions")
    key("menu")
    key("mode")
    expect(page.locator("[data-do=start]")).to_be_visible()
    key("start")
    key("pause")
    key("floor")
    expect(page.locator("#roster")).to_be_visible()
    press('[data-floor="run"]')
    expect(page.locator("#countdown")).to_have_text("75s")
    press('[data-floor="close"]')
    key("menu")
    key("paper")
    expect(page.locator("#ticket")).to_contain_text("evening rush")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        for w, h, touch in [(1440, 900, False), (390, 844, True)]:
            page = browser.new_page(
                viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch
            )
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on(
                "console",
                lambda m: errors.append(m.text) if m.type == "error" else None,
            )
            page.set_default_timeout(5000)
            play(
                page,
                sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8763/",
                touch,
            )
            assert not errors, errors
            page.close()
            print(
                w,
                "CRT pen, crew, photograph, daily save and dispatch passed",
                flush=True,
            )
        browser.close()
