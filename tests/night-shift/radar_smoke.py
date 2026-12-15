"""Run with uv run python tests/night-shift/radar_smoke.py [radar URL]."""

import argparse
import re
from datetime import datetime, timedelta, timezone
from typing import NamedTuple

from playwright.sync_api import Locator, Page, expect, sync_playwright


# Findings justified by the initial paperwork. Choices are shuffled on screen.
FINDINGS = (
    "Civil flight",
    "Count uncertain",
    "Added later",
    "Order unconfirmed",
    "One passenger flight",
    "Addition unsigned",
    "Accounts conflict",
    "Quote original",
    "Two confirmed",
    "Use B’s revision",
    "Caller uncertain",
    "Exercise paused",
    "One signed copy",
    "Revision still due",
    "New slip unverified",
    "Total disputed",
    "Crew name only",
    "Count disputed",
    "End unconfirmed",
    "File as copy",
    "Broadcast unverified",
    "Keep first only",
    "One item still open",
)


def key(page: Page, name: str, arg=None) -> Locator:
    selector = f'[data-key="{name}"]'
    if arg is not None:
        selector += f'[data-arg="{arg}"]'
    return page.locator(selector)


def decision(page: Page, label: str) -> Locator:
    return key(page, "decision").filter(has_text=label)


class Record(NamedTuple):
    name: str
    code: str
    value: str


def records(page: Page) -> list[Record]:
    rows = []
    for button in key(page, "pick").all():
        name, middle, value = button.get_attribute("aria-label").split(" · ")
        rows.append(Record(name, name[0] + " " + middle.split()[1], value))
    return rows


def solve(page: Page) -> list[str]:
    """Read the operator's ticket and the same record labels offered to a screen reader."""
    ticket = page.locator("#mission").inner_text()
    if match := re.search(r"On frame 0(\d)", ticket):
        key(page, "frame", int(match[1]) - 1).click()
    rows = records(page)
    if "between frames" in ticket:
        key(page, "frame", 0).click()
        before = {r.name: r.value for r in records(page)}
        key(page, "frame", 3).click()
        return [r.name for r in records(page) if before[r.name] != r.value]
    if "same middle number" in ticket:
        numbers = [r.code[-2:] for r in rows]
        return [r.name for r in rows if numbers.count(r.code[-2:]) == 2]
    if "latest" in ticket or "earliest" in ticket:
        extreme = max if "latest" in ticket else min
        east = [r for r in rows if r.name.startswith("E")]
        return [extreme(east, key=lambda r: int(r.value)).name]
    if "all three North reports" in ticket:
        return [r.name for r in rows if r.name.startswith("N")]
    if match := re.search(r"showing (\d{4})", ticket):
        return [r.name for r in rows if r.name.startswith("E") and r.value == match[1]]
    codes = re.findall(r"[BNE] \d{2}", ticket)
    assert codes, ticket
    return [next(r.name for r in rows if r.code == code) for code in codes]


def check_transport(page: Page) -> None:
    expect(key(page, "frame", 0)).to_have_attribute("aria-pressed", "true")
    page.clock.fast_forward(2700)
    expect(key(page, "frame", 1)).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("Space")
    page.clock.fast_forward(2700)
    expect(key(page, "frame", 1)).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("ArrowLeft")
    expect(key(page, "frame", 0)).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("1")
    expect(key(page, "pick").first).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("1")
    expect(key(page, "send")).to_be_disabled()
    # Pick the upper-left cross on the first reel, then undo that mark.
    page.clock.fast_forward(50)
    glass = page.locator("#glass")
    box = glass.bounding_box()
    glass.click(position={"x": box["width"] * 0.303, "y": box["height"] * 0.291})
    expect(page.locator("#selectedCopy b")).to_have_count(1)
    key(page, "clear").click()
    expect(key(page, "send")).to_be_disabled()


def career(page: Page) -> None:
    check_transport(page)
    for number, finding in enumerate(FINDINGS, 1):
        expect(page.locator(".film-count")).to_contain_text(f"Brief {number:02} / 23")
        if number == 2:
            page.locator("#watchKey").click()
            expect(page.locator("#board")).to_contain_text("Civil flight")
            key(page, "agree").click()
            expect(page.locator("#watchKey")).to_contain_text("Agreed")
            page.keyboard.press("Escape")
            expect(page.locator("#board")).to_be_hidden()
            expect(page.locator("#glass")).to_be_visible()
        key(page, "table").click()
        score = int(page.locator("#filmMerit").inner_text().split()[0])
        for name in solve(page):
            key(page, "pick", name).click()
        expect(key(page, "send")).to_be_enabled()
        key(page, "send").click()
        expect(key(page, "decision")).to_have_count(3)
        decision(page, finding).click()
        expect(page.locator("#mission")).to_contain_text("Brief accepted")
        expect(page.locator("#filmMerit")).to_have_text(re.compile(rf"^{score + 1} /"))
        if number % 2 == 0:
            key(page, "copy", "archive").click()
        if number == 2:
            page.reload()
            expect(page.locator("#watchKey")).to_contain_text("Agreed")
            page.keyboard.press("l")
            expect(page.locator("#board")).to_contain_text("Count uncertain")
            key(page, "agree").click()
            page.locator("#board [data-key=board]").click()
            expect(page.locator("#watchKey")).to_contain_text("Call")
            expect(key(page, "copy", "archive")).to_have_attribute("aria-pressed", "true")
            expect(page.locator("#filmMerit")).to_have_text(re.compile(rf"^{score + 1} /"))
        end = number in (6, 14, 23)
        expect(key(page, "go")).to_contain_text("End watch" if end else "Run 15 min")
        key(page, "go").click()
        page.clock.fast_forward(500)
        if end:
            title = "Center certified" if number == 23 else "Watch passed"
            expect(page.locator("#panelTitle")).to_have_text(title)
            count = {6: 6, 14: 8, 23: 9}[number]
            expect(page.locator("#sheet")).to_contain_text(f"{count} briefs filed · {count} first pass")
            if number != 23:
                grant = "terminal" if number == 6 else "line"
                page.locator(f'[data-act="upgrade"][data-value="{grant}"]').click()
    page.reload()
    expect(page.locator("#panelTitle")).to_have_text("Center certified")
    expect(page.locator("#sheet")).to_contain_text("23 / 23 clean briefs")


def phone(page: Page) -> None:
    expect(page.locator("#glass")).to_be_in_viewport()
    key(page, "listen").tap()
    expect(key(page, "audio")).to_have_attribute("aria-label", "Mute audio")
    key(page, "audio").tap()
    key(page, "filter", "boston").tap()
    key(page, "table").tap()
    expect(key(page, "pick")).to_have_count(2)
    (right,) = solve(page)
    wrong = next(r.name for r in records(page) if r.name != right)
    key(page, "pick", wrong).tap()
    key(page, "send").tap()
    expect(page.locator("#evidence")).to_contain_text("Try again")
    expect(key(page, "send")).to_be_disabled()
    # An incorrect mark costs nothing. A wrong finding is recorded.
    key(page, "pick", right).tap()
    key(page, "send").tap()
    expect(key(page, "ring")).to_contain_text("Call back · 2")
    key(page, "ring").tap()
    callback = page.get_by_text("The airline clerk reads all 46 names again.")
    expect(callback).to_be_visible()
    decision(page, "Exercise flight").tap()
    expect(page.locator("#evidence")).to_contain_text("Try again")
    page.reload()
    expect(key(page, "audio")).to_have_attribute("aria-label", "Enable audio")
    expect(page.locator("#legendLine")).to_contain_text("Correction")
    key(page, "pick", right).tap()
    key(page, "send").tap()
    expect(callback).to_be_visible()
    expect(key(page, "ring")).to_be_disabled()
    decision(page, FINDINGS[0]).tap()
    expect(page.locator("#mission")).to_contain_text("Correction accepted")
    expect(page.locator("#filmMerit")).to_have_text("0 / 10")
    expect(key(page, "copy")).to_have_count(0)
    key(page, "go").tap()
    page.clock.fast_forward(500)
    expect(page.locator(".film-count")).to_contain_text("Brief 02 / 23")
    key(page, "back").tap()
    expect(page.locator("#period")).to_have_text("Turn 2 / 6")
    page.locator("#receipt").tap()
    expect(page.locator("#sheet")).to_contain_text("Correction")
    page.get_by_role("button", name="Close log").tap()
    page.locator("#radarKey").tap()
    # A second call can settle this disputed account in either direction.
    score = int(page.locator("#filmMerit").inner_text().split()[0])
    for name in solve(page):
        key(page, "pick", name).tap()
    key(page, "send").tap()
    expect(key(page, "ring")).to_contain_text("Call back · 1")
    key(page, "ring").tap()
    if page.get_by_text("the same signed passenger list").is_visible():
        finding = "One aircraft"
    else:
        expect(page.get_by_text("Different airlines answer")).to_be_visible()
        finding = "Two aircraft"
    decision(page, finding).tap()
    expect(page.locator("#mission")).to_contain_text(f"Brief accepted · +2 merit — {finding}")
    expect(page.locator("#filmMerit")).to_have_text(f"{score + 2} / 10")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", nargs="?", default="http://127.0.0.1:8763/center/?desk=radar")
    parser.add_argument("--channel", default="chrome", help="Use chromium for Playwright's own browser.")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        for width, height, touch in [(1440, 900, False), (360, 740, True)]:
            page = browser.new_page(viewport={"width": width, "height": height},
                                    has_touch=touch, is_mobile=touch)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda msg: errors.append((msg.text, msg.location["url"]))
                    if msg.type == "error" else None)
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
