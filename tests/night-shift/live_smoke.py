"""Run with uv run python tests/night-shift/live_smoke.py [live watch URL]."""

import argparse
import re
from datetime import datetime, timedelta, timezone

from playwright.sync_api import Locator, Page, expect, sync_playwright

FLIGHT = re.compile(r"[BNE] \d{2}")
LOOKUP = re.compile(r"(Boston|East|North) · (Oldest|Latest|Middle)")


def key(page: Page, action: str, value=None) -> Locator:
    selector = f'[data-do="{action}"]'
    if value is not None:
        selector += f'[data-value="{value}"]'
    return page.locator(selector)


def press(button: Locator, touch: bool) -> None:
    if touch:
        button.tap()
    else:
        button.click()


def report(page: Page, tag: str) -> Locator:
    return key(page, "pick").and_(
        page.get_by_role("button", name=re.compile(f" · {tag} · "))
    )


def lookup_tag(page: Page, office: str, rank: str, touch: bool) -> str:
    press(key(page, "filter", office.lower()), touch)
    rows = []
    for button in key(page, "pick").all():
        _, tag, time = button.get_attribute("aria-label").split(" · ")
        assert tag.startswith(office[0] + " "), (office, tag)
        rows.append((time, tag))
    assert 2 <= len(rows) <= 3 and len({time for time, _ in rows}) == len(rows), rows
    if rank == "Middle":
        assert len(rows) == 3, rows
    rows.sort()
    return rows[{"Oldest": 0, "Middle": 1, "Latest": -1}[rank]][1]


def open_call(page: Page, touch: bool = False) -> str:
    title = page.locator("#ticket h3").text_content()
    tags = FLIGHT.findall(title)
    if prompt := LOOKUP.search(title):
        assert not tags, title
        tags = [lookup_tag(page, prompt[1], prompt[2], touch)]
    assert 1 <= len(tags) <= 2, page.locator("#ticket").inner_text()
    for tag in tags:
        press(report(page, tag), touch)
    expect(key(page, "file")).to_have_count(3)
    expect(page.locator("#ticket h3")).to_contain_text(tags[0])
    return tags[0]


def finding(page: Page, tag: str, touch: bool = False) -> str:
    """Solve the visible paperwork. Flight numbers are not passenger counts."""
    text = page.locator("#ticket p").first.text_content()
    numbers = [int(n) for n in re.findall(r"\d+", FLIGHT.sub("", text))]
    if "filing time" in text:
        # Recall the file, then review the printed time in the report list.
        expected = re.search(r"\d\d:\d\d:\d\d", text)[0]
        expect(page.locator("#screenClock")).to_have_text(expected)
        press(key(page, "live"), touch)
        press(page.locator('#controls [data-do="recall"]'), touch)
        expect(page.locator("#screenClock")).to_have_text(expected)
        press(key(page, "review"), touch)
        row = report(page, tag)
        stamp = row.get_attribute("aria-label").split(" · ")[-1]
        expect(row).to_contain_text(stamp)
        press(row, touch)
        return stamp
    if "earlier estimate" in text:
        return str(numbers[0])
    if "how many still need" in text.lower():
        return str(sum(numbers))
    if "revised count" in text:
        first, change = numbers
        return str(first + change if "boarded" in text else first - change)
    if "inspectors" in text or "bags" in text:
        return str(sum(numbers) - (2 if "inspectors" in text else 1))
    if "sent the file" in text:
        sender, receiver = re.findall(r"Boston|East|North", text)[:2]
        return sender if "original back" in text else receiver
    if "final sheet" in text:
        return "One still due" if "unsigned" in text else "All three signed"
    if "relief bus" in text:
        return "No empty seats" if "Ray takes it" in text else "One empty seat"
    if "night ledger" in text:
        return max(re.findall(r"22:\d{2}", text))
    if key(page, "ring").count():
        return "Leave open"
    raise AssertionError(text)


def reply(page: Page) -> str:
    expect(page.locator("#ticket .reply")).to_be_visible()
    text = page.locator("#ticket .reply").text_content()
    for clue, answer in [
        ("still in the terminal", "Cancelled"),
        ("signs for the departure", "Departed"),
        ("No passengers booked", "Exercise"),
        ("passenger list is genuine", "Civil flight"),
        ("carbon paper", "One flight"),
        ("Two airlines", "Two flights"),
        ("twelve sacks", "Mail only"),
        ("twelve passengers", "Passengers only"),
        ("Boston reads", "Boston"),
        ("East finds", "East"),
        ("roster stands", "One crew"),
        ("two crew lists", "Two crews"),
        ("before seven", "Six o’clock"),
        ("after six", "Seven o’clock"),
    ]:
        if clue in text:
            return answer
    raise AssertionError(text)


def choice(page: Page, answer: str) -> Locator:
    label = page.locator("span", has_text=re.compile(f"^{re.escape(answer)}$"))
    return key(page, "file").filter(has=label)


def switch_if_hot(page: Page) -> None:
    advice = page.locator("#advice").text_content()
    if target := re.search(r"Switch to ([AB])", advice):
        page.locator("#building").click()
        roster = page.locator("#roster")
        expect(roster).to_be_visible()
        desk = roster.locator(f'[data-floor="duty"][data-arg="{target[1]}"]')
        desk.click()
        expect(desk).to_have_attribute("aria-pressed", "true")
        roster.locator('[data-floor="close"]').click()
        expect(page.locator("#machine")).to_contain_text("CPU " + target[1])


def edition(page: Page) -> None:
    key(page, "edition").click()
    expect(page.locator("#panelTitle")).to_have_text("Make the edition")
    expect(page.locator("#sheet .scoreline b")).to_have_text(["On desk", "On desk"])
    expect(page.locator("#sheet")).to_contain_text("75 points")
    page.get_by_role("button", name="Return", exact=True).click()


def watch(page: Page, count: int, expected_lookups: int) -> None:
    key(page, "start").click()
    expect(page.locator("#glass")).to_be_in_viewport()
    filed = 0
    called = 0
    lookups = 0
    editions = 0
    returned = False
    for _ in range(100):
        if page.locator("#sheet").is_visible():
            break
        switch_if_hot(page)
        if key(page, "jump").is_visible():
            key(page, "jump").click()
            continue
        if key(page, "select").count() == 2:
            edition(page)
            editions += 1
        if LOOKUP.search(page.locator("#ticket h3").text_content()):
            lookups += 1
        active = page.locator('#inbox [aria-pressed="true"]').get_attribute(
            "data-value"
        )
        ticket = key(page, "select", active)
        tag = open_call(page)
        answer = finding(page, tag)
        if answer == "Leave open" and called < 2:
            key(page, "ring").click()
            if key(page, "select").count() > 1:
                # The other file takes focus. Revisit the waiting call without
                # marking its report a second time.
                expect(ticket).to_have_attribute("aria-pressed", "false")
                ticket.click()
                expect(page.locator("#controls .register")).to_contain_text("Reply in")
                expect(key(page, "pick")).to_have_count(0)
                returned = True
            page.clock.run_for(6500)
            answer = reply(page)
            called += 1
        choice(page, answer).click()
        expect(ticket).to_have_count(0)
        filed += 1
    assert called == 2 and filed == count, (
        filed,
        count,
        page.locator("#ticket").inner_text(),
    )
    assert lookups == expected_lookups, (lookups, expected_lookups)
    assert editions == (2 if count == 14 else 1)
    if count > 10:
        assert returned
    expect(page.locator("#sheet")).to_be_visible()
    expect(page.locator("#sheet .stars")).to_have_attribute(
        "aria-label", "3 out of 3 stars"
    )
    if count < 14:
        expect(page.locator("#sheet")).to_contain_text("1 / 1 · +75")


def career(page: Page) -> None:
    for count, lookups, grant in [(10, 3, "clerk"), (12, 4, "cooling"), (14, 5, None)]:
        watch(page, count, lookups)
        if grant:
            expect(page.locator("#panelTitle")).to_have_text("Watch complete")
            key(page, "upgrade", grant).click()
    expect(page.locator("#panelTitle")).to_have_text("Center certified")
    expect(page.locator("#sheet")).to_contain_text("36 / 36 on time")
    page.reload()
    expect(page.locator("#panelTitle")).to_have_text("Center certified")
    expect(page.locator("#sheet")).to_contain_text("9 / 9 stars")


def phone(page: Page) -> None:
    key(page, "start").tap()
    expect(page.locator("#glass")).to_be_in_viewport()
    key(page, "pause").tap()
    start = page.locator("#at").inner_text()
    page.clock.run_for(1400)
    expect(page.locator("#at")).to_have_text(start)
    tag = open_call(page, touch=True)
    answer = finding(page, tag, touch=True)
    wrong = next(
        b for b in key(page, "file").all() if b.locator("span").text_content() != answer
    )
    wrong.tap()
    expect(page.locator("#ticket .hint.error")).to_be_visible()
    expect(wrong).to_be_disabled()
    page.reload()
    expect(page.locator("#at")).to_have_text(start)
    expect(wrong).to_be_disabled()
    choice(page, answer).tap()
    expect(key(page, "jump")).to_be_visible()
    # Reach the second telephone line using the same event skips as desktop.
    for _ in range(12):
        if page.locator("#lineButton").get_attribute("aria-label") == "Line 2 waiting":
            break
        if key(page, "jump").is_visible():
            key(page, "jump").tap()
        else:
            tag = open_call(page, touch=True)
            choice(page, finding(page, tag, touch=True)).tap()
    line = page.locator("#lineButton")
    expect(line).to_have_attribute("aria-label", "Line 2 waiting")
    line.tap()
    key(page, "lend", "yes").tap()
    page.locator("#building").tap()
    roster = page.locator("#roster")
    expect(roster.locator(".lf-aid strong")).to_have_text("2 actions left")
    roster.locator('[data-floor="move"][data-arg="0"]').tap()
    command = roster.locator('[data-floor="move"][data-arg="1"]')
    command.tap()
    expect(command).to_contain_text("+1 in 3s")
    roster.locator('[data-floor="close"]').tap()
    expect(roster).to_be_hidden()
    page.reload()
    expect(page.locator("#actionCount")).to_have_text("2 actions left")
    expect(line).to_have_attribute("aria-label", "Line 2")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "url", nargs="?", default="http://127.0.0.1:8763/center/dispatch.html"
    )
    parser.add_argument(
        "--channel", default="chrome", help="Use chromium for Playwright's own browser."
    )
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        for width, height, touch in [(1440, 900, False), (360, 740, True)]:
            page = browser.new_page(
                viewport={"width": width, "height": height},
                has_touch=touch,
                is_mobile=touch,
            )
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on(
                "console",
                lambda msg: (
                    errors.append((msg.text, msg.location["url"]))
                    if msg.type == "error"
                    else None
                ),
            )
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
