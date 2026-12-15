"""Play all nine pictures with Chrome. Run uv run python tests/night-shift/watch_smoke.py [URL]."""

import argparse
import re
from datetime import datetime, timedelta, timezone
from typing import NamedTuple

from playwright.sync_api import Locator, Page, expect, sync_playwright


class Entry(NamedTuple):
    tag: str
    local: str
    wall: str
    posting: bool


def key(page: Page, action: str, value: str | None = None) -> Locator:
    selector = f'button[data-do="{action}"]'
    if value is not None:
        selector += f'[data-value="{value}"]'
    return page.locator(selector + ":visible")


def read_index(page: Page) -> list[Entry]:
    page.locator('.select-bank [data-do="list"]').click()
    expect(page.locator("#panelTitle")).to_have_text("Symbol index")
    result = []
    for label in page.locator("#index button:visible").all_inner_texts():
        # The displayed shortcut can wrap independently of the three lines.
        text = re.sub(r"^\s*\d+\s*", "", label)
        tag, local, wall, *pending = (
            " ".join(part.split()) for part in text.split("·")
        )
        result.append(Entry(tag, local, wall, bool(pending)))
    assert result, "No visible rows in the index"
    return result


def correct(page: Page) -> str:
    rows = read_index(page)
    available = [r for r in rows if not r.posting and r.local != r.wall]
    assert available, f"Prompted to correct a clean picture: {rows}"
    first = available[0]
    partner = None
    if first.wall == "VOID":
        action = "Restore"
    elif "—" in (first.local, first.wall):
        partner = next((r for r in available[1:] if r.tag == first.tag), None)
        action = "Link" if partner else "Post" if first.wall == "—" else "Erase"
    else:
        crossed = [
            r for r in available if (r.local, r.wall) == (first.wall, first.local)
        ]
        assert len(crossed) == 1, f"Ambiguous match for {first}: {rows}"
        partner = crossed[0]
        action = "Swap"

    choices = page.locator("#index button:visible")
    choices.nth(rows.index(first)).click()
    if partner:
        choices.nth(read_index(page).index(partner)).click()
    elif action == "Restore":
        page.locator('#pen [data-do="tape"]').click()
        expect(page.locator("#liveLED")).to_contain_text("Tape")
        tape = read_index(page)
        earlier = [r for r in tape if r.tag == first.tag]
        assert len(earlier) == 1 and earlier[0].local == earlier[0].wall == first.local
        choices.nth(tape.index(earlier[0])).click()
        expect(page.locator("#liveLED")).to_contain_text("Live")

    expect(page.locator("#subject")).to_contain_text(action)
    direct = key(page, "submit", "line")
    send = direct if partner and direct.is_enabled() else key(page, "submit", "cpu")
    send.click()
    tags = [first.tag, partner.tag] if partner else [first.tag]
    expect(page.locator("#slips")).to_contain_text(re.compile("|".join(tags)))
    return action


def staff_projection(page: Page) -> int:
    rooms = page.locator('#crew [data-crew="move"]:visible')
    expect(rooms).to_have_count(4)
    moves = 0
    while match := re.search(
        r"Need \d+ at (\w+)", page.locator("#need").inner_text(), re.I
    ):
        destination = rooms.filter(has_text=re.compile(match[1], re.I))
        donors = [
            b
            for b in rooms.all()
            if b.is_enabled() and match[1].lower() not in b.inner_text().lower()
        ]
        assert moves < 3 and donors, f"No spare crew for {match[1]}"
        source = max(donors, key=lambda b: int(b.locator(".wc-number").inner_text()))
        source.click()
        expect(source).to_have_attribute("aria-pressed", "true")
        destination.click()
        expect(destination).to_contain_text("in 3s")
        moves += 1
    expect(page.locator("#need")).to_have_text(re.compile(r"Staff on the way|Hold \d"))
    return moves


def sign_ledger(page: Page) -> None:
    page.locator("#openFloor").click()
    roster = page.locator("#roster")
    roster.locator('[data-floor="desk"][data-arg="1"]').click()
    expect(page.locator("#panelTitle")).to_have_text("Sign the ledger")
    rows = key(page, "sign")
    pages = [re.findall(r"\d+", text) for text in rows.all_inner_texts()]
    wrong = [i for i, (original, carbon) in enumerate(pages) if original != carbon]
    assert len(wrong) == 1, pages
    rows.nth(wrong[0]).click()
    expect(roster.locator(".lf-aid strong")).to_have_text("2 actions left")
    roster.locator('[data-floor="close"]').click()


def align_leader(page: Page) -> None:
    back = key(page, "frame", "-1")
    forward = key(page, "frame", "1")
    lock = key(page, "lock")
    expect(lock).to_be_disabled()
    # Start at the first frame, then check every stop including each endpoint.
    for _ in range(5):
        if back.is_disabled():
            break
        back.click()
    expect(back).to_be_disabled()
    for _ in range(10):
        if lock.is_enabled():
            break
        expect(forward).to_be_enabled()
        forward.click()
    expect(lock).to_be_enabled()
    lock.click()


def career(page: Page) -> None:
    sheet = page.locator("#sheet")
    actions = set()
    moves = 0
    for watch, grant in enumerate(("clerk", "line", None), start=1):
        key(page, "start").click()
        edits = 0
        for reel in range(1, 4):
            expect(page.locator("#reel")).to_have_text(f"Photo {reel} / 3")
            if reel == 2:
                align_leader(page)
            moves += staff_projection(page)
            if watch == reel == 1:
                sign_ledger(page)
                page.clock.run_for(1000)
                expect(page.locator("#countdown")).to_have_text("79s")
            for _ in range(50):
                if sheet.is_visible():
                    break
                jump = key(page, "jump").filter(has_text=re.compile("next event", re.I))
                if jump.count():
                    jump.first.click()
                else:
                    actions.add(correct(page))
                    edits += 1
            else:
                raise AssertionError(f"Watch {watch}, photo {reel} did not end")
            if reel < 3:
                expect(page.locator("#panelTitle")).to_have_text("Pictures agree")
                key(page, "continue").click()
        expect(page.locator("#panelTitle")).to_have_text(
            "Watch complete" if grant else "Center certified"
        )
        expect(sheet.locator(".stars")).to_have_attribute(
            "aria-label", "3 out of 3 stars"
        )
        expect(sheet.locator(".scoreline").filter(has_text="Posted")).to_contain_text(
            f"{edits} / {edits}"
        )
        print(f"Watch {watch} passed with {edits} corrections", flush=True)
        if grant:
            key(page, "grant", grant).click()
    expect(sheet).to_contain_text("36 / 36 posted")
    expect(sheet).to_contain_text("9 / 9 stars")
    assert moves > 0 and actions == {"Restore", "Link", "Swap", "Post", "Erase"}, (
        moves,
        actions,
    )
    page.reload()
    expect(sheet).to_contain_text("36 / 36 posted")
    expect(sheet).to_contain_text("9 / 9 stars")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "url", nargs="?", default="http://127.0.0.1:8763/center/live.html"
    )
    parser.add_argument(
        "--channel", default="chrome", help="Use chromium for Playwright's own browser."
    )
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on(
            "console",
            lambda msg: errors.append(msg.text) if msg.type == "error" else None,
        )
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.clock.pause_at(start + timedelta(minutes=1))
        page.goto(args.url)
        career(page)
        page.close()
        browser.close()
        assert not errors, errors
        print("Center certified with 36 / 36 posted and 9 / 9 stars, including reload")


if __name__ == "__main__":
    main()
