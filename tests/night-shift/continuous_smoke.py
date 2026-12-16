"""Work the actual CRT with a mouse or touch, then run all 39 shifts in Chrome."""

import argparse
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright, expect


def play(page, root, width, pictures):
    touch = width < 600
    start = datetime(2026, 12, 16, 1, tzinfo=timezone.utc)
    page.clock.install(time=start)
    page.clock.pause_at(start + timedelta(minutes=1))
    page.goto(root)
    page.locator("#liveWatch").click()
    page.locator("#scope-room").wait_for()
    page.evaluate("document.fonts.ready")
    dialog = page.locator("#brief")
    copy = page.locator("#copy")
    clock = page.locator("#now")
    canvas = page.locator("#glass")

    def shot(name):
        page.clock.run_for(48)
        if pictures:
            page.evaluate("scrollTo(0,0)")
            page.screenshot(path=pictures / f"picture-{width}-{name}.png")

    def press(act, value=None, scope=None):
        if scope is None:
            scope = "#brief" if dialog.is_visible() else "#scope-room"
        selector = f'{scope} [data-act="{act}"]'
        if value is not None:
            selector += f'[data-value="{value}"]'
        b = page.locator(selector + ":visible").first
        if touch:
            b.tap()
        else:
            b.click()

    # Read only displayed symbols, never the answer. Render and hit testing
    # run separately so a misplaced label or an unclickable mark fails here.
    def symbols():
        return page.evaluate("""async () => {
          const {restore,slot} = await import('./picture-model.js')
          const {frame} = await import('./picture-console.js')
          const s=restore(localStorage.getItem(slot))
          return frame(s,{}).records.map(({id,x,y,lines})=>({id,x,y,lines}))
        }""")

    def tap(x, y):
        page.clock.run_for(48)
        canvas.scroll_into_view_if_needed()
        box = canvas.bounding_box()
        point = box["x"] + box["width"] * x / 1000, box["y"] + box["height"] * y / 1000
        if touch:
            page.touchscreen.tap(*point)
        else:
            page.mouse.click(*point)

    def mark(number):
        p = next(m for m in symbols() if m["id"] == number)
        tap(p["x"], p["y"])

    def air_response(day):
        room = page.locator("#scope-room.air-watch.flight-watch")
        expect(room).to_be_visible()
        expect(page.locator("#calendar")).to_contain_text(day + " OCT")
        initial = symbols()
        tracks = [p["id"] for p in initial if p["id"].isdigit()]
        assert len(tracks) == 1, tracks
        if day == "16":
            assert tracks == ["59"]
        actors = {tracks[0], "TOM", "JACK"}
        assert {p["id"] for p in initial} == actors

        def strip(name):
            return room.locator(f'#network [data-act="air"][data-value="{name}"]')

        for name in actors:
            expect(strip(name)).to_be_enabled()
            expect(strip(name)).to_be_in_viewport(ratio=0.99)
        for name in ("TOM", "JACK"):
            expect(strip(name).locator("strong")).to_be_visible()
            assert ":" in strip(name).inner_text()

        # Time passes before we touch the glass. Compare coordinates rather
        # than captions, so a running clock with stationary marks fails here.
        at = clock.inner_text()
        shot("incident-" + day)
        page.clock.run_for(2500)
        press("flightPause")
        assert clock.inner_text() != at
        paused = symbols()
        for old in initial:
            new = next(p for p in paused if p["id"] == old["id"])
            assert (old["x"], old["y"]) != (new["x"], new["y"]), old["id"]
        at = clock.inner_text()
        page.clock.run_for(1800)
        expect(clock).to_have_text(at)
        assert symbols() == paused

        # Select each pilot at the actual moving mark. Missing a tap would
        # leave the previous selection in place and its recall unavailable.
        mark(tracks[0])
        expect(strip(tracks[0])).to_have_attribute("aria-pressed", "true")
        shot("track-" + day)
        for pilot in ["TOM", "JACK"]:
            mark(pilot)
            expect(strip(pilot)).to_have_attribute("aria-pressed", "true")
            expect(copy.locator('[data-act="air"][data-value="home"]')).to_be_enabled()
            press("air", "home", scope="#copy")
            assert "HOME" in next(p for p in symbols() if p["id"] == pilot)["lines"]
        expect(clock).to_have_text(at)
        press("flightRate")
        expect(room.locator('[data-act="flightRate"]')).to_contain_text("64")
        press("flightPause")
        page.clock.run_for(1600)
        assert clock.inner_text() != at
        shot("return-" + day)
        finish = copy.locator('[data-act="air"][data-value="finish"]')
        # Exercise the browser's real animation loop, including dropped
        # frames. No intervening clicks should be needed to finish the flight.
        for _ in range(64):
            if finish.is_visible():
                break
            page.clock.fast_forward(480)
        expect(finish).to_be_enabled()
        assert {p["id"] for p in symbols() if "DOWN" in p["lines"]} == {"TOM", "JACK"}
        at = clock.inner_text()
        page.clock.run_for(1600)
        expect(clock).to_have_text(at)
        result = copy.inner_text()
        reload()
        assert copy.inner_text() == result
        shot("verdict-" + day)
        press("air", "finish", scope="#copy")
        expect(room).to_have_count(0)

    def work_report():
        # Read only the other desk's entries and the labels on the glass.
        rows = copy.locator("dl.carbon > div").evaluate_all(
            "(rows) => rows.map(r=>[r.firstChild.textContent, r.lastChild.textContent])"
        )
        assert rows, copy.inner_text()
        slip = {label: line.split() for label, line in rows}
        records = [p for p in symbols() if p["lines"]]
        assert 3 <= len(records) <= 5
        signed = dict(re.findall(r"(\d\d) ([A-Z]+\d+)", " ".join(line for _, line in rows)))

        def include(p):
            number, code = p["lines"]
            if "Offered" in slip:
                return code not in slip["Signed for"] or code in slip.get("Withdrawn", [])
            if "Last count" in slip:
                return code == "UNK" and number not in slip["Last count"]
            if "Reserve" in slip:
                return code.startswith("EX") and code not in slip["Reserve"]
            if "" in slip:
                return code != signed[number]
            return number not in signed and code in signed.values()

        marks = [p for p in records if include(p)]
        assert marks
        correcting = page.locator("#calendar").inner_text().startswith("18")
        if correcting:
            extra = next(p for p in records if not include(p))
            tap(extra["x"], extra["y"])
            press("file", "send")
            expect(dialog).to_contain_text("Confidence −8")
            shot("disputed")
            press("correct")
            reload()
            expect(copy).to_contain_text("Correction")
            assert records == [p for p in symbols() if p["lines"]]
        for p in marks:
            tap(p["x"], p["y"])
        expect(copy.locator(".pen-count")).to_contain_text(marks[0]["id"])
        if len(records) == 3:
            assert [p["id"] for p in marks] == ["47"]
            press("audit")
            expect(copy).to_contain_text("agrees")
            reload()
            expect(copy).to_contain_text("agrees")
        shot("report-" + page.locator("#calendar").inner_text()[:2])
        expect(copy.locator('[data-act="file"]')).to_be_in_viewport(ratio=0.99)
        press("file", "send")
        if correcting:
            expect(dialog).to_contain_text("accepted the correction")
            assert not dialog.locator('[data-act="correct"]').count()
        else:
            expect(dialog).to_contain_text("freed an operator")

    def reload():
        page.reload()
        page.locator("#scope-room").wait_for()
        page.clock.run_for(48)

    expect(copy).to_contain_text("47")
    expect(copy).to_contain_text("NORAD")
    expect(page.locator('#network [data-value="all"]')).to_have_attribute("aria-pressed", "true")
    expect(clock).to_have_text("00:00:00")
    page.clock.run_for(1000)
    expect(clock).to_have_text("00:00:00")
    shot("start")
    if touch:
        press("display")
        press("grid")
        expect(dialog).to_contain_text("Grid · Off")
        press("grid")
        press("close")
    tap(768, 339)
    expect(copy).to_contain_text("AF261")
    shot("identity")
    reload()
    expect(copy.locator('[data-act="file"][data-value="post"]')).to_be_enabled()
    press("file", "post")
    assert [p["id"] for p in symbols() if "AF261" in p["lines"]] == ["47"]
    press("next")
    assert {p["id"] for p in symbols() if "AF261" in p["lines"]} == {"47", "59"}
    shot("pair")
    # Deliberately choose the confirmed flight. The correction should survive
    # a reload, with both labels still present until we touch the other one.
    mark("47")
    expect(copy.locator(".pencil")).to_contain_text("59")
    reload()
    expect(copy.locator(".pencil")).to_contain_text("59")
    assert {p["id"] for p in symbols() if "AF261" in p["lines"]} == {"47", "59"}
    shot("link")
    # Correcting the duplicate opens the live flight at this same instant.
    at = clock.inner_text()
    mark("59")
    expect(clock).to_have_text(at)
    expect(copy.locator('[data-act="broadcast"], [data-act="next"]')).to_have_count(0)
    assert "UNK" in next(p for p in symbols() if p["id"] == "59")["lines"]
    air_response("16")
    press("command", scope="#handover")
    expect(dialog.locator(".pr-recap")).to_contain_text("3 priority lines")
    shot("command")
    press("mode", "shift")
    press("delegate")
    press("speed")
    press("rate", "14400")
    page.clock.run_for(500)
    expect(dialog).to_contain_text("Who gets the night crew?")
    shot("orders")
    press("order", "0-service")
    reload()
    expect(dialog).to_contain_text("Both jobs are on schedule")
    press("cover")
    shot("cover")
    work_report()
    shot("credit")
    press("commit")
    press("next")
    expect(dialog).to_contain_text("Both jobs on time")
    shot("result")
    press("close")
    for _ in range(30):
        if "Change of watch" in dialog.inner_text():
            break
        if dialog.is_visible():
            press("close")
        elif page.locator('#handover [data-act="delegate"]').count():
            press("delegate")
        else:
            press("next")
    expect(dialog).to_contain_text("Change of watch")
    expect(clock).to_have_text("08:00:00")
    press("command")
    press("mode", "command")
    press("delegate")
    news = []
    reports = {"16"}
    second_response = False
    for _ in range(240):
        if page.locator("#scope-room.air-watch").count():
            assert not second_response
            air_response("27")
            second_response = True
        elif dialog.is_visible():
            title = dialog.locator("h2").inner_text().lower()
            if "sector handover" in title:
                break
            if "kennedy addresses" in title:
                shot("address")
                expect(dialog).to_contain_text("DEFCON 3")
                news.append("Kennedy")
            if "quarantine in effect" in title:
                expect(dialog).to_contain_text("NORAD")
                news.append("NORAD")
            if "moscow accepts" in title:
                news.append("Moscow")
                shot("agreement")
            day = page.locator("#calendar").inner_text()[:2]
            if day not in reports and dialog.locator('[data-act="cover"]').count():
                if day == "22":
                    shot("oct22")
                if day == "27":
                    dialog.locator(".pr-call > summary").click()
                    press("overtime")
                    expect(dialog).to_contain_text("worked 45 min overtime")
                    shot("overtime")
                press("cover")
                work_report()
                reports.add(day)
                press("commit")
            elif dialog.locator('[data-act="commit"]').count():
                press("commit")
            elif dialog.locator('[data-act="swap"]').count():
                press("swap")
            else:
                press("close")
        elif copy.locator('[data-act="decide"]:visible').count():
            decision = copy.locator('[data-act="decide"]:enabled').first
            press("decide", decision.get_attribute("data-value"), scope="#copy")
        elif page.locator('#handover [data-act="delegate"]').count():
            press("delegate")
        else:
            press("next")
    assert second_response
    assert len(reports) == 13
    expect(dialog).to_contain_text("312 hours")
    expect(dialog).to_contain_text("13 of 13 special reports accepted")
    assert news == ["Kennedy", "NORAD", "Moscow"]
    expect(clock).to_have_text("00:00:00")
    reload()
    expect(dialog).to_contain_text("Sector handover")
    shot("end")
    press("log")
    expect(dialog).to_contain_text("Shifts · 39 of 39")
    expect(dialog).to_contain_text("Duty assignments · 26")
    expect(dialog).to_contain_text("Track 59")
    shot("book")
    press("close")
    expect(dialog).to_contain_text("Sector handover")
    current_save = page.evaluate("localStorage.getItem('sage.picture.v2')")
    page.goto(root + "center/live.html?picture=1")
    expect(copy).to_contain_text("Unidentified track 47")
    press("index")
    press("pen", "47")
    press("request")
    reload()
    expect(copy).to_contain_text("AF261")
    assert page.evaluate("localStorage.getItem('sage.picture.v2')") == current_save
    page.goto(root + "center/live.html")
    expect(dialog).to_contain_text("Sector handover")
    print(width, "passed direct light-gun input, 312 hours, 39 shifts, 26 jobs and reload", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", nargs="?", default="http://127.0.0.1:8763/")
    parser.add_argument("--pictures", type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        for width, height in [(1440, 900), (390, 844)]:
            page = browser.new_page(viewport=dict(width=width, height=height),
                                    has_touch=width < 600, is_mobile=width < 600)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.set_default_timeout(5000)
            page.set_default_navigation_timeout(30000)
            try:
                play(page, args.root, width, args.pictures)
                assert not errors, errors
            except Exception:
                print(errors, page.locator('body').inner_text()[-800:])
                if args.pictures:
                    page.screenshot(path=args.pictures / f"picture-{width}-error.png")
                raise
            page.close()
        browser.close()
