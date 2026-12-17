"""Work the actual CRT with a mouse or touch, then run all 39 shifts in Chrome."""

import argparse
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

from sector_radio_smoke import pilots_by_time, run_to
from station_controls import reacquire, reveal_names, set_switches


def play(page, root, width, pictures):
    touch = width < 600
    start = datetime(2026, 12, 16, 1, tzinfo=timezone.utc)
    page.clock.install(time=start)
    page.clock.pause_at(start + timedelta(minutes=1))
    page.goto(root)
    page.locator("#liveWatch").click()
    page.locator("#scope-room").wait_for(timeout=30000)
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
          const {routed,projected,visiblePlots} = await import('./station-controls.js')
          const s=restore(localStorage.getItem(slot))
          const plot=routed(frame(s,s.panel),s.panel)
          return visiblePlots(plot).map(p=>({id:p.id,...projected(p,plot),lines:p.lines}))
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
        if day != "20":
            scanned = reacquire(
                page,
                press,
                tap=tap,
                shot=lambda name: shot(name + "-" + day),
                scan=day == "25" and not touch,
            )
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
        pause = room.locator('[data-act="flightPause"]')
        # A new player can study the picture before starting the first check.
        at = clock.inner_text()
        shot("incident-" + day)
        page.clock.run_for(1800)
        expect(clock).to_have_text(at)
        assert symbols() == initial
        if day == "20":
            # One pilot has already left. The only remaining pilot has less
            # time than it takes to see the markings. Try both decisions.
            lead = next(p["id"] for p in initial if "EYES" in p["lines"])
            spare = next(p["id"] for p in initial if "HOME" in p["lines"])
            expect(strip(lead)).to_contain_text("01:36")
            expect(copy.locator('[data-value="shape"]')).to_be_enabled()
            expect(copy.locator('[data-value="closer"]')).to_be_enabled()
            press("flightRate")
            press("air", "shape" if touch else "closer", scope="#copy")
        else:
            if day == "25":
                expect(strip(tracks[0])).to_contain_text(
                    "04:56" if scanned else "05:20"
                )
            lead, spare = pilots_by_time(page)
            direct(day, initial, tracks[0], strip, lead, spare, at)
        run_to(page, "guard")
        expect(copy.locator('[data-value="routine"]')).to_be_enabled()
        expect(pause).to_contain_text("Run")
        at = clock.inner_text()
        page.clock.run_for(1600)
        expect(clock).to_have_text(at)
        shot("region-" + day)
        divert = lead if day == "20" and not touch else None
        for p in symbols():
            if p["id"] in (lead, spare):
                valid = {"DIV", "AWAY"} if p["id"] == divert else {"HOME", "DOWN"}
                assert p["lines"][-1] in valid, p
        press("air", "routine" if day == "16" else "guard", scope="#copy")
        page.clock.run_for(1200)
        assert clock.inner_text() != at
        shot("return-" + day)
        run_to(page, "finish")
        assert {p["id"] for p in symbols() if "DOWN" in p["lines"]} == {
            "TOM",
            "JACK",
        } - {divert}
        if divert:
            expect(strip(divert)).to_contain_text("Diverted")
        at = clock.inner_text()
        page.clock.run_for(1600)
        expect(clock).to_have_text(at)
        result = copy.inner_text()
        reload()
        assert copy.inner_text() == result
        shot("verdict-" + day)
        press("air", "finish", scope="#copy")
        expect(room).to_have_count(0)
        assert all(p["id"] != tracks[0] for p in symbols())

    def direct(day, initial, track, strip, lead, spare, at):
        expect(copy.locator('[data-value="plans"]')).to_be_enabled()
        expect(copy.locator('[data-value="neighbor"]')).to_be_enabled()
        press("air", "plans" if day == "16" else "neighbor", scope="#copy")
        shot("director-" + day)
        expect(copy.locator('[data-value="visual"]')).to_be_enabled()
        expect(copy.locator('[data-value="radar"]')).to_be_enabled()

        # Compare coordinates so a running clock with stationary marks fails.
        page.clock.run_for(1500)
        assert clock.inner_text() != at
        press("flightPause")
        paused = symbols()
        for old in initial:
            new = next(p for p in paused if p["id"] == old["id"])
            assert (old["x"], old["y"]) != (new["x"], new["y"]), old["id"]
        at = clock.inner_text()
        page.clock.run_for(1800)
        expect(clock).to_have_text(at)
        assert symbols() == paused

        mark(track)
        expect(strip(track)).to_have_attribute("aria-pressed", "true")
        shot("track-" + day)
        press("flightPause")
        if day == "16":
            # Give the pilot with more time the visual check. Both the
            # assignment and the recall must work from the CRT itself.
            press("air", "visual", scope="#copy")
            mark(lead)
            expect(strip(lead)).to_have_attribute("aria-pressed", "true")
            expect(page.locator("#timer")).to_contain_text("Run")
            before_assignment = clock.inner_text()
            page.clock.run_for(1800)
            expect(clock).to_have_text(before_assignment)
            expect(copy).to_contain_text("On this course")
            shot("assign-" + day)
            press("air", "assign", scope="#copy")
            mark(spare)
            expect(strip(spare)).to_have_attribute("aria-pressed", "true")
            expect(copy.locator('[data-act="air"][data-value="home"]')).to_be_enabled()
            press("air", "home", scope="#copy")
            assert "HOME" in next(p for p in symbols() if p["id"] == spare)["lines"]
        else:
            press("air", "radar", scope="#copy")
        press("flightRate")
        expect(page.locator('[data-act="flightRate"]')).to_contain_text("64")
        if day == "16":
            run_to(page, "shape")
            expect(copy.locator('[data-value="closer"]')).to_be_enabled()
            shot("pilot-" + day)
            press("air", "shape", scope="#copy")

    def reported_tracks(*, overlap=False):
        press("index")
        if overlap:
            expect(dialog).to_contain_text("Overlapping returns")
        labels = dialog.locator(
            '.track-index [data-act="pen"]:enabled'
        ).all_inner_texts()
        records = {}
        for label in labels:
            parts = re.match(r"(\d+)\s*·\s*(\w+)", label)
            if parts:
                records[parts[1]] = (parts[2], label.lower())
        press("close")
        assert (overlap or records) and len(records) <= 5, labels
        return records

    def read_reply(number, position):
        # DD fields have five characters per column. A long flight name
        # finishes on the following row, with the key column blank.
        tap(*position)
        reply = {}
        key = ""
        for line in page.locator("#dd").text_content().splitlines():
            if line[:5].strip():
                key = line[:5].strip()
                reply[key] = ""
            reply[key] += line[5:].strip()
        assert reply["TRK"] == number, reply
        expect(copy.locator('[data-act="markEntry"]')).to_be_enabled()
        return reply

    def work_report():
        # Use only information exposed on the paper, the index, and the
        # small tube. Positions from the renderer are used to aim the pen.
        day = page.locator("#calendar").inner_text()[:2]

        def show(category, enabled=True):
            key = "cat-" + category
            lever = page.locator(f'.console-face [data-value="{key}"]')
            if lever.get_attribute("aria-label").endswith("off") == enabled:
                set_switches(page, press, key)
            assert lever.get_attribute("aria-label").endswith("off") != enabled

        if day in {"18", "25"}:
            show("exercise")
        if day == "25":
            # The index must respect the same pen aperture as the CRT.
            # Isolate the drill before designating the two close returns.
            merged = reported_tracks(overlap=True)
            shot("overlap-25")
            show("traffic", False)
        if day in {"20", "26"}:
            # The text alternative cannot leak a plot that's switched off.
            show("trails", False)
            assert all(
                "fresh return" not in label and "earlier plots" not in label
                for _, label in reported_tracks().values()
            )
            show("trails")
        records = reported_tracks()
        # Nothing moves while we check a report. Plot once and aim each
        # click at the actual location on the normal-scale tube.
        positions = {m["id"]: (m["x"], m["y"]) for m in symbols()}
        inspect = day in {"19", "21", "23", "24", "27", "28"}
        if day == "16":
            rows = copy.locator("dl.carbon > div").evaluate_all(
                "(rows) => rows.map(r=>[r.firstChild.textContent, r.lastChild.textContent])"
            )
            signed = dict(rows)["Signed for"].split()
            marks = [n for n, (code, _) in records.items() if code not in signed]
            assert marks == ["47"], (records, rows)
        elif day in {"17", "22"}:
            show("report", False)
            unseen = reported_tracks()
            assert all(code == "UNK" for code, _ in unseen.values()), unseen
            marks = list(unseen)
            assert set(marks) == {
                n for n, (code, _) in records.items() if code == "UNK"
            }
            show("report")
        elif day in {"18", "25"}:
            marks = [n for n, (code, _) in records.items() if code.startswith("EX")]
            if day == "25":
                assert set(marks) - merged.keys(), (merged, records)
        elif day in {"20", "26"}:
            names = [code for code, _ in records.values()]
            marks = [
                n
                for n, (code, label) in records.items()
                if names.count(code) > 1 and "fresh return" in label
            ]
        else:
            assert inspect
            marks = []
            for number in records:
                reply = read_reply(number, positions[number])
                if "RCPT" in reply:
                    assert reply["RCPT"] in {"YES", "NONE", "WDRN"}, reply
                    keep = reply["RCPT"] != "YES"
                else:
                    name = reply["AMEND"] if "AMEND" in reply else reply["PLAN"]
                    keep = reply["FILE"] != name
                if keep:
                    press("markEntry")
                    marks.append(number)
        assert marks, (day, records)
        correcting = day == "18"
        if correcting:
            extra = next(n for n in records if n not in marks)
            mark(extra)
            press("file", "send")
            expect(dialog).to_contain_text("Confidence −8")
            shot("disputed")
            press("correct")
            reload()
            expect(copy).to_contain_text("Correction")
            assert records == reported_tracks()
        if not inspect:
            for number in marks:
                tap(*positions[number])
        if day == "25":
            show("traffic")
        for number in marks:
            expect(copy.locator(".pen-count")).to_contain_text(number)
        if day == "16":
            press("audit")
            expect(copy).to_contain_text("agrees")
            reload()
            expect(copy).to_contain_text("agrees")
        shot("report-" + day)
        expect(copy.locator('[data-act="file"]')).to_be_in_viewport(ratio=0.99)
        press("file", "send")
        if correcting:
            expect(dialog).to_contain_text("accepted the correction")
            assert not dialog.locator('[data-act="correct"]').count()
        else:
            expect(dialog).to_contain_text("freed an operator")

    def reload():
        page.reload()
        page.locator("#scope-room").wait_for(timeout=30000)
        page.clock.run_for(48)

    expect(copy).to_contain_text("47")
    expect(copy).to_contain_text("NORAD")
    expect(page.locator("#network button")).to_have_count(0)
    expect(clock).to_have_text("00:00:00")
    page.clock.run_for(1000)
    expect(clock).to_have_text("00:00:00")
    shot("start")
    press("display")
    grid = dialog.locator('[data-act="switch"][data-value="cat-grid"]')
    expect(grid).to_contain_text("Reference grid · off")
    press("switch", "cat-grid")
    expect(grid).to_contain_text("Reference grid · right bank")
    press("switch", "cat-grid")
    expect(grid).to_contain_text("Reference grid · off")
    press("close")
    mark("47")
    expect(copy).not_to_contain_text("AF261")
    expect(page.locator("#dd")).to_contain_text("47")
    expect(page.locator("#dd")).to_contain_text("AF261")
    press("readDD")
    expect(dialog.locator("pre")).to_contain_text("AF261")
    shot("digital")
    press("close")
    shot("identity")
    reload()
    expect(copy.locator('[data-act="file"][data-value="post"]')).to_be_enabled()
    press("file", "post")
    expect(copy).to_contain_text("Air Force 261")
    press("next")
    reveal_names(page, press)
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
    air_response("16")
    press("command", scope=".picture-foot")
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
    expect(dialog).to_contain_text("The next sector has 47")
    expect(dialog).to_contain_text("Frank finished the standby checks")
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
    assignments = []
    flights = ["16"]
    for _ in range(240):
        if page.locator("#scope-room.air-watch").count():
            day = page.locator("#calendar").inner_text()[:2]
            assert day not in flights, flights
            air_response(day)
            flights.append(day)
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
            options = copy.locator('[data-act="decide"]:enabled').evaluate_all(
                "(rows) => rows.map(r => r.dataset.value)"
            )
            if options != ["resume"]:
                choices = {
                    "22": ("Watch supervisor", ["phones", "stay"]),
                    "24": ("Regional command", ["send", "keep"]),
                }
                day = page.locator("#calendar").inner_text()[:2]
                seat, decisions = choices[day]
                assert options == decisions, options
                expect(copy).to_contain_text(seat)
                shot("assignment-" + day)
                assignments.append(day)
            # Cover both the overtime and rested crews over the two tours.
            press("decide", options[-1] if touch else options[0], scope="#copy")
        elif page.locator('#handover [data-act="delegate"]').count():
            press("delegate")
        else:
            press("next")
    assert flights == ["16", "20", "25", "27"], flights
    assert assignments == ["22", "24"]
    assert len(reports) == 13
    expect(dialog).to_contain_text("312 hours")
    expect(dialog).to_contain_text("13 of 13 special reports accepted")
    expect(dialog).to_contain_text("3 of 3 tracks recovered on the first try")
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
    print(
        width,
        "passed direct light-gun input, 312 hours, 39 shifts, 26 jobs and reload",
        flush=True,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", nargs="?", default="http://127.0.0.1:8763/")
    parser.add_argument("--pictures", type=Path)
    args = parser.parse_args()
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
                play(page, args.root, width, args.pictures)
                assert not errors, errors
            except Exception:
                print(errors, page.locator("body").inner_text()[-800:])
                if args.pictures:
                    page.screenshot(path=args.pictures / f"picture-{width}-error.png")
                raise
            page.close()
        browser.close()
