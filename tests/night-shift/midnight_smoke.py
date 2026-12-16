"""Play a fresh midnight watch from the visible slips and index, without reading the game journal."""

import argparse
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def check_paper(card):
    # The modal's light lettering can accidentally bleed onto the light paper.
    # Check the rendered foregrounds, including times and shortage warnings.
    def luminance(rgb):
        channels = [float(n) / 255 for n in re.findall(r"\d+", rgb)[:3]]
        linear = [
            c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
            for c in channels
        ]
        return sum(c * w for c, w in zip(linear, (0.2126, 0.7152, 0.0722), strict=True))

    sheet = card.evaluate("el => getComputedStyle(el).backgroundColor")
    inks = card.locator("p, span, time, strong").evaluate_all(
        "els => els.map(el => getComputedStyle(el).color)"
    )
    assert inks
    for ink in set(inks):
        dark, light = sorted([luminance(sheet), luminance(ink)])
        assert (light + 0.05) / (dark + 0.05) >= 4.5, f"{ink} on {sheet}"


def watch(page, root, width, pictures):
    touch = width < 600
    start = datetime(2026, 12, 16, 1, tzinfo=timezone.utc)
    page.clock.install(time=start)
    page.clock.pause_at(start + timedelta(minutes=1))
    home = root.rstrip("/") + "/"
    page.goto(home)
    start_watch = page.locator("#liveWatch")
    expect(start_watch).to_contain_text("Take the midnight watch")
    expect(page.locator("#invitation")).to_contain_text("Kennedy")
    if touch:
        start_watch.tap()
    else:
        page.keyboard.press("Enter")
    desk = page.locator("#scope-room")
    slip = page.locator("#copy")
    carbon = slip.locator(".jean-copy")
    clock = page.locator("#now")
    dialog = page.locator("#brief")
    handoff = page.locator("#handover button:visible")

    def settle():
        expect(desk).to_be_visible()
        page.evaluate("document.fonts.ready")
        page.clock.run_for(64)

    def shot(name):
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (
            f"Horizontal overflow at {name}"
        )
        if pictures:
            page.clock.run_for(300)
            page.screenshot(path=pictures / f"midnight-{width}-{name}.png")

    def reload():
        at = clock.inner_text()
        page.reload()
        settle()
        expect(clock).to_have_text(at)

    def press(action, value=None, parent=None):
        if parent is None:
            parent = dialog if dialog.is_visible() else desk
        selector = f'button[data-act="{action}"]'
        if value is not None:
            selector += f'[data-value="{value}"]'
        button = parent.locator(selector + ":visible")
        expect(button).to_be_enabled()
        if action in {"request", "file", "next", "cover", "commit", "order", "correct"}:
            # Check before Tab or a touch action can scroll the prompt into view.
            expect(button).to_be_in_viewport(ratio=0.99)
        if touch:
            button.tap()
        else:
            # Reach the button by tab order. Focusing it programmatically would
            # miss controls that a keyboard player cannot reach.
            focused = button.and_(page.locator(":focus"))
            for _ in range(40):
                if focused.count():
                    break
                page.keyboard.press("Tab")
            expect(button).to_be_focused()
            page.keyboard.press("Enter")

    def index():
        if touch:
            press("index", parent=desk.locator(".scope-keys"))
        else:
            page.keyboard.press("i")
        expect(dialog).to_be_visible()
        # Read the labels the player can see rather than the hidden button values.
        labels = dialog.locator(".track-index button").all_inner_texts()
        entries = {}
        for label in labels:
            match = re.fullmatch(r"(\d+)\s*·\s*(\w+)", label)
            assert match, label
            number, code = match.groups()
            assert number not in entries, labels
            entries[number] = code
        return entries

    def choose(number, label):
        assert index()[number] == label
        press("pen", number)

    def try_again(wrong, right, hint):
        before = slip.inner_text()
        at = clock.inner_text()
        press("file", wrong)
        expect(clock).to_have_text(at)
        assert slip.inner_text() != before, "The player got no feedback"
        expect(slip).to_contain_text(hint)
        expect(
            slip.locator(f'[data-act="file"][data-value="{wrong}"]')
        ).to_be_disabled()
        expect(handoff).to_have_count(0)
        press("file", right)

    settle()
    expect(clock).to_have_text("00:00:00")
    expect(slip).to_be_in_viewport()
    expect(page.locator("#glass")).to_be_in_viewport()
    expect(slip).to_contain_text(re.compile("Jean", re.I))
    expect(slip).to_contain_text(re.compile("eight", re.I))
    expect(slip).to_contain_text("47")
    expect(handoff).to_have_count(0)
    shot("arrival")
    press("replay")
    page.clock.run_for(1000)
    if not touch:
        press("audio")
        expect(page.locator("#audio")).to_have_attribute("aria-label", "Enable sound")
    expect(clock).to_have_text("00:00:00")

    if touch:
        # On the opening screen the bright diamond is near two o'clock.
        glass = page.locator("#glass")
        glass.scroll_into_view_if_needed()
        box = glass.bounding_box()
        page.touchscreen.tap(
            box["x"] + 0.768 * box["width"], box["y"] + 0.339 * box["height"]
        )
    else:
        choose("47", "UNK")
    press("request")
    expect(slip).to_contain_text("AF261")
    try_again("unknown", "post", "Put it on 47")
    expect(carbon).to_be_visible()
    expect(carbon).to_contain_text("47")
    expect(carbon).to_contain_text("AF261")
    shot("jean")
    page.goto(home)
    expect(start_watch).to_contain_text("Resume night watch")
    expect(page.locator("#invitation")).to_contain_text("Jean")
    start_watch.click()
    settle()
    expect(carbon).to_contain_text("AF261")
    press("next")
    expect(carbon).to_contain_text("59")
    choose("59", "AF261")
    reload()
    choose("47", "AF261")
    press("request")
    try_again("47", "59", "Clear it from 59")
    expect(carbon).to_contain_text(re.compile(r"59\W*UNK", re.I))
    shot("duplicate")
    press("next")
    choose("47", "AF261")
    press("request")
    try_again("transfer", "hold", "Keep 47 at Boston")
    expect(handoff).to_have_count(0)
    press("next")

    expect(handoff).to_have_count(0)
    shot("count")
    numbers = [number for number, label in index().items() if label == "NEW"]
    assert len(numbers) == 2 and "59" in numbers, numbers
    press("pen", numbers[0])
    # Send an incomplete count. Jean should catch the omission on her copy.
    at = clock.inner_text()
    press("file", "send")
    expect(clock).to_have_text(at)
    expect(slip.locator(".pencil")).to_contain_text(numbers[1])
    expect(slip.locator('[data-act="file"]')).to_be_disabled()
    expect(handoff).to_have_count(0)
    shot("missing")
    choose(numbers[1], "NEW")
    choose("47", "AF261")
    expect(slip.locator(".pencil")).to_contain_text("47")
    choose("47", "AF261")
    expect(slip.locator(".pencil")).to_contain_text("agree")
    expect(handoff).to_have_count(0)
    press("file", "send")
    for number in numbers:
        expect(slip).to_contain_text(number)
    shot("readback")
    press("next", parent=slip)

    expect(dialog).to_be_visible()
    for job in ("0-phones", "0-service"):
        expect(
            dialog.locator(f'[data-act="order"][data-value="{job}"]')
        ).to_be_visible()
    expect(dialog.locator('[data-act="details"]')).to_be_visible()
    shot("night")
    check_paper(dialog.locator(".night-forecast"))
    press("details")
    expect(dialog.locator(".pr-call")).to_be_visible()
    if touch:
        reload()
    else:
        press("details")
    expect(dialog.locator(".pr-call")).to_be_hidden()
    press("order", "0-phones")
    expect(dialog.locator(".night-forecast")).to_contain_text("min short")
    press("order", "0-service")
    expect(dialog.locator(".night-forecast")).to_contain_text(
        "Both jobs are on schedule"
    )
    press("cover")
    expect(slip).to_contain_text("AF261")
    if touch:
        # Send a bad handover. The first returned report should offer an
        # immediate correction without opening the whole duty board.
        other = next(num for num in index() if num != "47")
        press("pen", other)
        press("file", "send")
        expect(dialog.locator(".first-orders")).to_contain_text("AF261")
        expect(dialog.locator(".first-orders")).to_contain_text("one priority line")
        reload()
        press("correct")
    choose("47", "AF261")
    press("file", "send")
    feedback = "Division took the correction" if touch else "freed an operator"
    expect(dialog.locator(".first-orders")).to_contain_text(feedback)
    expect(dialog.locator(".pr-call")).to_have_count(0)
    shot("filed")
    reload()
    expect(dialog.locator(".first-orders")).to_contain_text(feedback)
    press("commit")
    press("next", parent=slip)
    receipt = dialog.locator(".night-record")
    for entry in [*numbers, "47", "signature", "Frank"]:
        expect(receipt).to_contain_text(entry)
    if touch:
        expect(receipt).to_contain_text("took the correction")
    shot("receipt")
    check_paper(receipt)
    print(
        width,
        "passed midnight watch with",
        "touch" if touch else "keyboard",
        flush=True,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", nargs="?", default="http://127.0.0.1:8763/")
    parser.add_argument("--pictures", type=Path)
    args = parser.parse_args()
    if args.pictures:
        args.pictures.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        for width, height in [(1440, 900), (390, 844)]:
            page = browser.new_page(
                viewport=dict(width=width, height=height),
                has_touch=width < 600,
                is_mobile=width < 600,
            )
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on(
                "console",
                lambda m: errors.append(m.text) if m.type == "error" else None,
            )
            page.set_default_timeout(5000)
            page.set_default_navigation_timeout(30000)
            try:
                watch(page, args.root, width, args.pictures)
                assert not errors, errors
            except Exception:
                print(errors, page.locator("body").inner_text()[-1200:])
                if args.pictures:
                    page.screenshot(path=args.pictures / f"midnight-{width}-error.png")
                raise
            finally:
                page.close()
        browser.close()
