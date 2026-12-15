"""Run with uv run python tests/night-shift/computer_smoke.py [center or computer URL]."""

import argparse
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

from playwright.sync_api import Locator, Page, expect, sync_playwright


def press(button: Locator, touch: bool) -> None:
    if touch:
        button.tap()
    else:
        button.click()


def budget(page: Page, capacity: int, merit: int) -> None:
    computer = page.locator('#floors .level').filter(has=page.locator('[data-act="floor"][data-value="2"]'))
    expect(computer.locator(".load span").last).to_have_text(f"{capacity} capacity")
    expect(page.locator("#score")).to_have_text(f"{merit} / 10")


def open_desk(page: Page, touch: bool) -> None:
    if touch:
        page.locator('[data-act="program"]').tap()
    else:
        page.keyboard.press("c")
    expect(page.locator(".cpu")).to_be_visible()


def set_head(page: Page, head: str, row: str, touch: bool) -> None:
    address = page.locator(f'[data-row="{row}"] small').last.text_content()
    button = page.locator(f'[data-selector="{head}"][data-address="{address}"]')
    press(button, touch)
    expect(button).to_have_attribute("aria-pressed", "true")
    expect(page.locator(".cpu-submit")).to_be_disabled()


def payroll(page: Page, touch: bool) -> None:
    expect(page.locator("#panelTitle")).to_have_text("Balance the payroll")
    expect(page.locator(".cpu-submit")).to_be_in_viewport()
    expect(page.locator(".cpu")).to_have_attribute("data-result", "mismatch")
    slips = [int(s) for s in page.locator('[data-row="input"] b').all_text_contents()]
    assert len(slips) == 10 and sum(slips) == 275, slips
    expect(page.locator(".cpu-strip span")).to_have_text("Due $275")
    expect(page.locator(".cpu-total")).to_have_text("$270")
    expect(page.locator(".missed small")).to_have_text("100")
    set_head(page, "read", "input", touch)
    press(page.locator(".cpu-step"), touch)
    expect(page.locator(".cpu-op")).to_have_text("LDA 200")
    press(page.locator(".cpu-run"), touch)
    if not touch:
        expect(page.locator(".cpu-step")).to_be_disabled()
        page.clock.run_for(240)
        expect(page.locator(".cpu-op")).to_contain_text("ADD")
        expect(page.locator(".current small")).to_have_text("109")
        page.clock.run_for(3200)
    expect(page.locator(".cpu")).to_have_attribute("data-result", "match")
    expect(page.locator(".cpu-op")).to_have_text("HLT")
    expect(page.locator(".cpu-total")).to_have_text("$275")
    expect(page.locator('[data-register="a"]')).to_have_text("275")
    expect(page.locator('[data-row="input"] .covered')).to_have_count(10)
    submit = page.locator(".cpu-submit")
    expect(submit).to_have_text("File result")
    press(submit, touch)
    expect(submit).to_have_text("Continue")
    expect(page.locator(".cpu-status")).to_contain_text("Two extra computer units")
    if touch:
        submit.tap()
    else:
        # A file is committed even if we reload before acknowledging it.
        page.reload()
    expect(page.locator("#sheet")).to_be_hidden()
    expect(page.locator("#message")).to_contain_text("Batch verified")
    budget(page, capacity=5, merit=0)


def manifest(page: Page, touch: bool) -> None:
    open_desk(page, touch)
    expect(page.locator("#panelTitle")).to_have_text("Copy the manifest")
    expect(page.locator(".cpu")).to_have_attribute("data-result", "mismatch")
    entries = page.locator('[data-row="input"] b').all_text_contents()
    assert len(entries) == 5, entries
    set_head(page, "read", "input", touch)
    set_head(page, "write", "output", touch)
    press(page.locator(".cpu-run"), touch)
    if not touch:
        page.get_by_role("button", name="Finish run").click()
    expect(page.locator('[data-row="output"] b')).to_have_text(entries)
    expect(page.locator(".cpu-total")).to_have_text("5/5")
    press(page.locator(".cpu-submit"), touch)
    press(page.locator(".cpu-submit"), touch)
    budget(page, capacity=4, merit=2)
    page.reload()
    budget(page, capacity=4, merit=2)


def exercise(page: Page, touch: bool) -> None:
    expect(page.locator(".cpu")).to_be_visible()
    if not touch:
        page.keyboard.press("Escape")
        expect(page.locator("#sheet")).to_be_hidden()
        assert "desk=computer" not in page.url, page.url
        budget(page, capacity=3, merit=0)
        open_desk(page, touch)
    payroll(page, touch)
    # A replay in practice cannot cost a second action or alter the reward.
    open_desk(page, touch)
    expect(page.locator(".cpu-half")).to_have_text("Practice")
    if touch:
        set_head(page, "read", "input", touch)
        page.locator(".cpu-run").tap()
        expect(page.locator(".cpu-total")).to_have_text("$275")
    press(page.locator(".cpu-submit"), touch)
    expect(page.locator(".cpu-status")).to_contain_text("Practice complete")
    press(page.locator(".cpu-submit"), touch)
    assert "desk=computer" not in page.url, page.url
    page.reload()
    expect(page.locator("#sheet")).to_be_hidden()
    budget(page, capacity=5, merit=0)

    # Commit a real signature. The computer bonus expires on the next turn.
    for action, floor in [("remove", 2), ("add", 0), ("add", 0)]:
        press(page.locator(f'#floors [data-act="{action}"][data-value="{floor}"]'), touch)
    budget(page, capacity=4, merit=0)
    press(page.locator("#run"), touch)
    page.clock.fast_forward(500)
    expect(page.locator("#period")).to_have_text("Turn 2 / 6")
    budget(page, capacity=2, merit=2)
    press(page.locator("#receipt"), touch)
    expect(page.locator("#sheet")).to_contain_text("Batch verified")
    press(page.locator("#sheet .close"), touch)
    manifest(page, touch)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", nargs="?", default="http://127.0.0.1:8763/center/")
    parser.add_argument("--channel", default="chrome", help="Use chromium for Playwright's own browser.")
    args = parser.parse_args()
    url = urlsplit(args.url)._replace(query="desk=computer", fragment="").geturl()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        for width, height, touch in [(1440, 900, False), (360, 740, True)]:
            page = browser.new_page(viewport={"width": width, "height": height},
                                    has_touch=touch, is_mobile=touch,
                                    reduced_motion="reduce" if touch else "no-preference")
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda msg: errors.append((msg.text, msg.location["url"]))
                    if msg.type == "error" else None)
            start = datetime(2026, 1, 1, tzinfo=timezone.utc)
            page.clock.install(time=start)
            page.clock.pause_at(start + timedelta(minutes=1))
            page.goto(url)
            exercise(page, touch)
            page.close()
            assert not errors, errors
            print(f"{width}x{height} passed")
        browser.close()


if __name__ == "__main__":
    main()
