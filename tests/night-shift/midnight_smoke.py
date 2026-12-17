"""Play a fresh midnight watch from the visible slips and index, without reading the game journal."""

import argparse
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from sector_radio_smoke import pilots_by_time, run_to
from station_controls import reacquire, reveal_names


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
    expect(page.locator("#invitation")).to_contain_text("NORAD")
    expect(page.locator("#invitation")).to_contain_text("Soviet air attack")
    expect(page.locator("#invitation")).to_contain_text("radar scope")
    expect(page.locator("#invitation")).to_contain_text("fighter cockpit")
    if touch:
        start_watch.tap()
    else:
        page.keyboard.press("Enter")
    desk = page.locator("#scope-room")
    slip = page.locator("#copy")
    network = desk.locator("#network")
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
        if action in {
            "air",
            "flightPause",
            "flightRate",
            "file",
            "next",
            "cover",
            "commit",
            "order",
            "correct",
        }:
            # Check before Tab or a touch action can scroll the prompt into view.
            expect(button).to_be_in_viewport(ratio=0.99)
        if touch:
            button.tap()
        else:
            # Reach the button by tab order. Focusing it programmatically would
            # miss controls that a keyboard player cannot reach.
            focused = button.and_(page.locator(":focus"))
            # Include the two feature banks, category selectors and both
            # axes on this console. Fail if a control is out of tab order.
            for _ in range(
                page.locator("button:visible, a:visible, summary:visible").count() + 3
            ):
                if focused.count():
                    break
                page.keyboard.press("Tab")
            expect(button).to_be_focused()
            page.keyboard.press("Enter")

    def open_index():
        if touch:
            press("index", parent=desk)
        else:
            page.keyboard.press("i")
        expect(dialog).to_be_visible()

    def index():
        open_index()
        # Read the labels the player can see rather than the hidden button values.
        labels = dialog.locator(".track-index button").all_inner_texts()
        entries = {}
        for label in labels:
            # Unlettered locators are described by position in the index.
            match = re.match(r"(\d+)\s*·\s*(\w+)", label)
            if not match:
                continue
            number, code = match.groups()
            assert number not in entries, labels
            entries[number] = code
        return entries

    def choose(number, label):
        assert index()[number] == label
        press("pen", number)

    def air_response():
        def select(name):
            open_index()
            at = clock.inner_text()
            page.clock.run_for(1200)
            expect(clock).to_have_text(at)
            press("pen", name)
            expect(dialog).to_be_hidden()
            expect(network.locator(f'[data-value="{name}"]')).to_have_attribute(
                "aria-pressed", "true"
            )

        expect(page.locator("#scope-room.air-watch.flight-watch")).to_be_visible()
        expect(handoff).to_have_count(0)
        expect(network.locator('[data-act="air"]')).to_have_count(3)
        rate = desk.locator('[data-act="flightRate"]')
        seat = slip.locator(".plot-line")
        expect(rate).to_contain_text("16")
        expect(seat).to_contain_text("Identification")
        shot("incident")
        select("59")
        at = clock.inner_text()
        lead, spare = pilots_by_time(page)
        page.clock.run_for(2000)
        expect(clock).to_have_text(at)
        press("air", "neighbor", slip)
        expect(seat).to_contain_text("Senior director")
        shot("director")
        press("air", "visual", slip)
        expect(seat).to_contain_text("Weapons director")
        select(lead)
        shot("assign")
        press("air", "assign", slip)
        expect(seat).to_contain_text("Intercept director")
        page.clock.run_for(1500)
        assert clock.inner_text() != at
        press("flightPause")
        at = clock.inner_text()
        page.keyboard.press("n")
        page.clock.run_for(1200)
        expect(clock).to_have_text(at)
        select(spare)
        shot("recall")
        press("air", "home", slip)
        expect(clock).to_have_text(at)
        press("flightPause")
        page.clock.run_for(1200)
        assert clock.inner_text() != at
        select(lead)
        # A reload in mid-flight must retain the assignment, recall and
        # selection. Read only the visible strips and watch clock.
        at = clock.inner_text()
        summary = network.inner_text()
        page.reload()
        expect(clock).to_have_text(at)
        assert network.inner_text() == summary
        expect(network.locator(f'[data-value="{lead}"]')).to_have_attribute(
            "aria-pressed", "true"
        )
        shot("assigned")
        pause = desk.locator('[data-act="flightPause"]')
        if "Run" in pause.text_content():
            press("flightPause")
        press("flightRate")
        expect(rate).to_contain_text("64")
        run_to(page, "closer")
        expect(pause).to_contain_text("Run")
        expect(seat).to_contain_text(lead.title())
        expect(seat).to_contain_text("Fighter pilot")
        shot("pilot")
        press("air", "closer", slip)
        run_to(page, "guard")
        expect(pause).to_contain_text("Run")
        expect(seat).to_contain_text("NORAD region")
        shot("region")
        press("air", "guard", slip)
        expect(seat).to_contain_text("Intercept director")
        select(lead)
        press("air", "home", slip)
        page.clock.run_for(1300)
        shot("return")
        run_to(page, "finish")
        verdict = slip.inner_text()
        reload()
        assert slip.inner_text() == verdict
        shot("verdict")
        press("air", "finish", slip)

    settle()
    expect(clock).to_have_text("00:00:00")
    expect(slip).to_be_in_viewport()
    expect(page.locator("#glass")).to_be_in_viewport()
    expect(slip).to_contain_text("NORAD")
    expect(slip).to_contain_text("SAGE combines their reports")
    expect(desk.locator("#dd")).to_contain_text(re.compile(r"SITES\s+[23]"))
    expect(slip).to_contain_text("47")
    expect(handoff).to_have_count(0)
    shot("arrival")
    expect(network.locator("button")).to_have_count(0)
    picture = index()
    expect(dialog.locator(".track-index button")).to_have_count(6)
    assert picture["47"] == "UNK"
    press("close")
    expect(clock).to_have_text("00:00:00")
    press("replay")
    page.clock.run_for(1000)
    if not touch:
        press("audio")
        expect(page.locator("#audio")).to_have_attribute("aria-label", "Enable sound")
    expect(clock).to_have_text("00:00:00")

    # Read the same return from the keyboard and touch index. The direct
    # light-gun path is covered by continuous_smoke.
    choose("47", "UNK")
    expect(slip).not_to_contain_text("AF261")
    tube = desk.locator("#dd")
    expect(tube).to_contain_text("47")
    expect(tube).to_contain_text("AF261")
    press("readDD")
    expect(dialog.locator("pre")).to_contain_text("AF261")
    shot("digital")
    press("close")
    expect(tube).to_contain_text("AF261")
    press("file", "post")
    expect(slip).to_contain_text("Air Force 261")
    expect(slip).to_contain_text("47")
    shot("jean")
    page.goto(home)
    expect(start_watch).to_contain_text("Resume night watch")
    expect(page.locator("#invitation")).to_contain_text("Jean")
    page.locator("#otherGames").click()
    page.locator("#opening").click()
    settle()
    expect(clock).to_have_text("00:00:00")
    expect(page.locator("#custody")).to_contain_text("Not saved")
    choose("47", "UNK")
    expect(slip.locator('[data-act="file"]')).to_be_enabled()
    press("home")
    expect(start_watch).to_contain_text("Resume night watch")
    start_watch.click()
    settle()
    expect(slip).to_contain_text("Air Force 261")
    press("next")
    reveal_names(page, press)
    choose("47", "AF261")
    reload()
    expect(slip).to_contain_text("Touch 59")
    shot("duplicate")
    at = clock.inner_text()
    choose("59", "AF261")
    expect(clock).to_have_text(at)
    expect(slip.locator('[data-act="broadcast"], [data-act="next"]')).to_have_count(0)
    reacquire(page, press, shot=shot, miss=touch)
    air_response()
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
    if not touch:
        expect(dialog.locator(".night-forecast")).to_contain_text("min short")
    press("order", "0-service")
    expect(dialog.locator(".night-forecast")).to_contain_text(
        "Both jobs are on schedule"
    )
    press("cover")
    expect(slip).to_contain_text("AF261")
    shot("handover")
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
    feedback = "Both centers agree" if touch else "freed an operator"
    expect(dialog.locator(".first-orders")).to_contain_text(feedback)
    expect(dialog.locator(".pr-call")).to_have_count(0)
    shot("filed")
    reload()
    expect(dialog.locator(".first-orders")).to_contain_text(feedback)
    press("commit")
    press("next", parent=slip)
    expect(dialog).to_contain_text("59")
    shot("all-clear")
    summary = dialog.locator(".incident-record summary")
    if summary.is_visible():
        summary.click()
    receipt = dialog.locator(".night-record")
    for entry in ["47", "Frank"]:
        expect(receipt).to_contain_text(entry)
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
