"""Run with uv run python tests/night-shift/center_smoke.py [center URL]."""

import argparse
from datetime import datetime, timedelta, timezone

from playwright.sync_api import Locator, Page, expect, sync_playwright


def control(page: Page, action: str, value=None) -> Locator:
    selector = f'[data-act="{action}"]'
    if value is not None:
        selector += f'[data-value="{value}"]'
    return page.locator(selector)


def staff(page: Page, target: str) -> None:
    # Top to bottom on the cutaway. Release people before assigning new posts.
    levels = page.locator("#floors .stepper strong")
    expect(levels).to_have_count(4)
    current = [int(text.split()[0]) for text in levels.all_inner_texts()]
    moves = [int(target[i]) - count for i, count in enumerate(current)]
    for command, direction in [("remove", -1), ("add", 1)]:
        for floor, change in enumerate(moves):
            for _ in range(change * direction):
                control(page, command, floor).click()
    expect(page.locator("#spares")).to_contain_text("0 available")


def proof(page: Page) -> None:
    control(page, "proof").click()
    # Compare the same six labels offered to a screen reader.
    card = page.locator(".proof-grid > div")
    glass = page.locator(".proof-glass button")
    expect(card).to_have_count(6)
    expect(glass).to_have_count(6)
    for i in range(6):
        if card.nth(i).get_attribute("aria-label") != glass.nth(i).get_attribute("aria-label"):
            page.keyboard.press(str(i + 1))
    expect(page.locator(".proof-count")).to_have_text("2 / 2 marked")
    page.keyboard.press("Enter")
    expect(page.locator("#sheet")).to_be_hidden()
    expect(page.locator("#message")).to_contain_text("cleared by light pen")


def patch(page: Page, touch: bool = False) -> None:
    launch = control(page, "patch")
    launch.tap() if touch else launch.click()
    slip = page.locator(".patch-routes span")
    expect(slip).to_have_count(3)
    for line in slip.all_inner_texts():
        source, output = line.split(" → ")
        first = page.locator(f'[data-jack="{source}"]')
        second = page.locator(f'[data-jack="{output}"]')
        if touch:
            first.tap()
            second.tap()
        else:
            first.drag_to(second)
        expect(first).to_have_attribute("aria-label", f"{source} connected to {output}")
    expect(page.locator(".patch-cords g")).to_have_count(3)
    submit = page.locator(".patch-check")
    submit.tap() if touch else submit.click()
    expect(page.locator("#sheet")).to_be_hidden()
    expect(page.locator("#message")).to_contain_text("Telephone work cleared")


def turn(page: Page, crew: str, *, check=None, line=None, file=None, duty=None,
         compare=None, relief=None, priority=None) -> None:
    staff(page, crew)
    if duty:
        page.locator("#bank" + duty).click()
    if compare is not None:
        mirror = page.locator("#mirror")
        if mirror.get_attribute("aria-pressed") != str(compare).lower():
            mirror.click()
        expect(mirror).to_have_attribute("aria-pressed", str(compare).lower())
    if priority:
        control(page, "select", priority).click()
        if control(page, "priority", priority).is_enabled():
            control(page, "priority", priority).click()
    order = check or line or file
    if order:
        control(page, "select", order).click()
    if check:
        proof(page)
    if line:
        patch(page)
    if file:
        control(page, "provisional", file).click()
        control(page, "file", file).click()
    if relief is not None:
        page.locator(f'#floors [data-act="floor"][data-value="{relief}"]').click()
        control(page, "relief", relief).click()
    page.locator("#run").click()
    page.clock.fast_forward(500)
    expect(page.locator("#run")).to_be_enabled()


def career(page: Page) -> None:
    expect(page.locator("#name")).to_have_text("First watch")
    turn(page, "2212", check=101)
    expect(page.locator("#score")).to_have_text("4 / 10")
    turn(page, "2122", check=103)
    turn(page, "1231")
    turn(page, "1213", check=105)
    turn(page, "1213")
    turn(page, "2212")
    expect(page.locator("#panelTitle")).to_have_text("Watch passed")
    expect(page.locator("#sheet")).to_contain_text("14 merit")
    control(page, "upgrade", "terminal").click()
    page.reload()
    expect(page.locator("#name")).to_have_text("The second machine")
    page.get_by_role("button", name="Watch log").click()
    expect(page.locator("#sheet")).to_contain_text("Second console")
    page.keyboard.press("Escape")

    turn(page, "3121", line=202)
    turn(page, "2122", duty="B", relief=2)
    turn(page, "1132", file=203)
    turn(page, "1312", check=205, priority=206)
    turn(page, "3121", line=207)
    turn(page, "4111", duty="B", check=208, priority=208)
    turn(page, "1321", line=209, priority=209)
    turn(page, "1321", duty="A", compare=True)
    expect(page.locator("#panelTitle")).to_have_text("Watch passed")
    control(page, "upgrade", "line").click()
    expect(page.locator("#name")).to_have_text("Acceptance night")

    turn(page, "2221", compare=True, line=302)
    turn(page, "2122", duty="B", compare=False, line=303)
    turn(page, "1132", file=303)
    turn(page, "1321", check=307)
    turn(page, "1141", line=307, priority=307)
    turn(page, "2212", relief=0, priority=308)
    turn(page, "1231", line=310, priority=310)
    turn(page, "1312", file=305)
    turn(page, "2311", priority=313)
    expect(page.locator("#panelTitle")).to_have_text("Center certified")
    expect(page.locator("#sheet")).to_contain_text("47 career merit")
    page.reload()
    expect(page.locator("#panelTitle")).to_have_text("Center certified")


def phone(page: Page) -> None:
    expect(page.locator("#period")).to_have_text("Turn 1 / 6")
    expect(page.locator("#quick")).to_be_in_viewport()
    page.locator("#quick").tap()
    page.locator(".proof-exit").tap()
    control(page, "select", 102).tap()
    patch(page, touch=True)
    page.reload()
    control(page, "select", 101).tap()
    expect(control(page, "proof")).to_be_disabled()
    page.locator("#run").tap()
    page.clock.fast_forward(500)
    expect(page.locator("#period")).to_have_text("Turn 2 / 6")
    page.locator("#receipt").tap()
    expect(page.locator("#panelTitle")).to_have_text("Watch log")
    page.keyboard.press("Escape")
    page.locator("#phone").tap()
    page.get_by_role("button", name="Accept offer").tap()
    page.reload()
    expect(page.locator("#phone")).to_contain_text("Agreed")
    page.locator("#phone").tap()
    page.get_by_role("button", name="Cancel agreement").tap()
    expect(page.locator("#phone")).to_contain_text("Incoming call")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", nargs="?", default="http://127.0.0.1:8763/center/")
    parser.add_argument("--channel", default="chrome", help="Use chromium for Playwright's own browser.")
    args = parser.parse_args()
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        for width, height, touch in [(1440, 900, False), (360, 740, True)]:
            page = browser.new_page(viewport={"width": width, "height": height},
                                    has_touch=touch, is_mobile=touch)
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
            start = datetime(2026, 1, 1, tzinfo=timezone.utc)
            page.clock.install(time=start)
            page.clock.pause_at(start + timedelta(minutes=1))
            page.goto(args.url)
            if touch:
                phone(page)
            else:
                career(page)
            page.close()
            assert not errors, errors
            print(f"{width}x{height} passed")
        browser.close()


if __name__ == "__main__":
    main()
