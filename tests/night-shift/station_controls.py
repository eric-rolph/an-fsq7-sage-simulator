"""Drive the station with the publicly displayed reports, switches and pen."""

import re

from playwright.sync_api import expect


def set_switches(page, press, *controls):
    """Use the physical or enlarged controls in view, opening the panel if needed."""
    panel = any(
        not page.locator(
            f'#scope-room [data-act="switch"][data-value="{key}"]:visible'
        ).count()
        for key in controls
    )
    if panel:
        press("display")
    for key in controls:
        press("switch", key)
    if panel:
        press("close")


def reveal_names(page, press):
    clock = page.locator("#now")
    at = clock.inner_text()
    left_id = page.locator('.console-face [data-value="bank-0-identity"]')
    expect(left_id).to_have_attribute("aria-pressed", "false")
    # Restoring the field of view must leave the physical levers alone.
    set_switches(page, press, "normal")
    expect(left_id).to_have_attribute("aria-pressed", "false")
    press("index")
    expect(page.locator("#brief .track-index")).not_to_contain_text("AF261")
    # Knowing the answer from a previous playthrough must not bypass ID.
    # With the name off, the same pen hit only interrogates the record.
    press("pen", "59")
    expect(page.locator("#dd")).to_contain_text("59")
    expect(page.locator("#scope-room.flight-watch")).to_have_count(0)
    set_switches(page, press, "bank-0-identity")
    expect(left_id).to_have_attribute("aria-pressed", "true")
    press("index")
    labels = page.locator("#brief .track-index button").all_inner_texts()
    assert sum("AF261" in label for label in labels) == 2, labels
    press("close")
    expect(clock).to_have_text(at)


def reacquire(page, press, *, tap=None, shot=None, miss=False, scan=False):
    """Project the two visible plots one interval forward. Never read the scenario."""
    clock = page.locator("#now")
    tube = page.locator("#dd")
    copy = page.locator("#copy")
    dialog = page.locator("#brief")
    expect(tube).to_contain_text("COL")
    at = clock.inner_text()
    report = tube.inner_text()
    col = re.search(r"\bCOL\s+([1-7])", report)
    row = re.search(r"\bROW\s+([1-7])", report)
    echoes = re.search(r"\bECHO\s+(\d+)", report)
    expected = 3 if page.locator("#calendar").inner_text().startswith("27") else 2
    assert col and row, report
    assert echoes and int(echoes[1]) == expected, report
    expect(copy.locator('[data-value="plans"]:visible')).to_have_count(0)
    if shot:
        shot("coast")

    # The index is an accessible pen. It must obey the same magnification
    # and history settings as the glass.
    def merged_return():
        press("index")
        expect(dialog.locator('[data-value^="echo-"]:enabled')).to_have_count(0)
        press("close")

    def seconds(t):
        h, m, sec = map(int, t.split(":"))
        return h * 3600 + m * 60 + sec

    merged_return()
    set_switches(page, press, "x-" + col[1], "y-" + row[1], "expansion")
    if "radar history is off" in copy.inner_text().lower():
        merged_return()
        set_switches(page, press, "cat-trails")
    if scan:
        expect(copy.locator('[data-act="air"][data-value="scan"]')).to_be_enabled()
        press("index")
        previous = dialog.locator(".echo-history").inner_text()
        press("close")
        press("air", "scan", scope="#copy")
        page.clock.run_for(2400)
        assert seconds(clock.inner_text()) - seconds(at) == 24
        at = clock.inner_text()
    if shot:
        shot("expansion")
    press("index")
    history = dialog.locator(".echo-history").inner_text()
    if scan:
        assert history != previous, history
    coordinates = re.findall(r"(\d+),\s*(\d+)", history)
    assert len(coordinates) == 2, history
    (ax, ay), (bx, by) = [(int(x), int(y)) for x, y in coordinates]
    px, py = 2 * bx - ax, 2 * by - ay
    returns = []
    for label in dialog.locator(
        '[data-act="pen"][data-value^="echo-"]'
    ).all_inner_texts():
        match = re.search(r"([ABC])\s*·\s*(\d+),\s*(\d+)", label, re.I)
        assert match, label
        x, y = int(match[2]), int(match[3])
        returns.append(((px - x) ** 2 + (py - y) ** 2, x, y, match[1].lower()))
    assert sorted(r[3] for r in returns) == list("abc"[:expected]), returns
    returns.sort()
    assert returns[0][0] < returns[1][0], (history, returns)
    _, x, y, letter = returns[-1] if miss else returns[0]
    if tap:
        press("close")
        tap(x, y)
    else:
        press("pen", "echo-" + letter)
    if miss:
        page.clock.run_for(3800)
        # A wrong return costs six eight-second ticks on station.
        assert seconds(clock.inner_text()) - seconds(at) == 48
    else:
        expect(clock).to_have_text(at)
    expect(copy.locator('[data-value="plans"]')).to_be_enabled()
    return scan
