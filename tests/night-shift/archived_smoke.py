"""Keep the earlier continuous-watch saves and their separate campaign playable."""

import argparse
from datetime import datetime, timedelta, timezone
from itertools import product
from pathlib import Path
import json
import subprocess
from playwright.sync_api import sync_playwright, expect


def relay_location():
    # Project the visible pen target independently of the running tab.
    program = """
import {continuous,instruct,elapse,END} from './game/center/continuous-model.js'
import {sectorView} from './game/center/sector-tube.js'
const {s}=continuous()
instruct(s,'delegate','watch')
elapse(s,END)
const m=sectorView(s).records.find(t=>t.lines[1]==='NE63')
console.log(JSON.stringify([m.x/1000,m.y/1000]))
"""
    return json.loads(
        subprocess.check_output(
            ["node", "--input-type=module", "-e", program],
            cwd=Path(__file__).resolve().parents[2],
        )
    )


def play(page, root, width, pictures, practice):
    touch = width < 600
    start = datetime(2026, 12, 15, 1, 0, tzinfo=timezone.utc)
    page.clock.install(time=start)
    page.clock.pause_at(start + timedelta(minutes=1))
    page.goto(root.rstrip("/") + "/center/live.html?archive")
    page.evaluate("document.fonts.ready")
    at = page.locator("#at")
    title = page.locator("#panelTitle")
    dialog = page.locator("#boardPanel")

    def press(k, v=None, inside=""):
        selector = (
            f'[data-do="{k}"]'
            + (f'[data-value="{v}"]' if v is not None else "")
            + ":visible"
        )
        if inside:
            selector = inside + " " + selector
        element = page.locator(selector).first
        if touch:
            element.tap()
        else:
            element.click()

    def shot(name):
        if pictures:
            # Allow the canvas to repaint before taking the shot.
            if not dialog.is_visible():
                page.clock.run_for(48)
            page.evaluate("scrollTo(0,0)")
            page.screenshot(path=pictures / f"round-{width}-{name}.png")

    expect(at).to_have_text("00:00:00")
    page.clock.run_for(80)
    if practice:
        # The player can read the evidence, get a choice wrong, reload, and
        # correct it without spending time or trust on the first three calls.
        subject = page.locator("#subject")
        words = page.locator("#words")
        correction = words.locator(".case-return")
        expect(words).to_contain_text("Two numbers")
        expect(page.locator("#watchstrip")).to_be_hidden()
        press("start")
        page.clock.run_for(64)
        expect(subject).to_contain_text("Which number")
        shot("first")
        page.keyboard.press("n")
        expect(at).to_have_text("00:00:00")
        press("ask", "idDesk")
        press("jump")
        expect(words).to_contain_text("42")
        expect(words).to_contain_text("40")
        expect(page.locator('#controls [data-do="file"]')).to_have_count(2)
        expect(page.locator('#controls')).to_be_in_viewport(ratio=0.98)
        shot("decision")
        press("file", "unknown")
        expect(correction).to_be_visible()
        before = at.inner_text()
        page.clock.run_for(1500)
        expect(at).to_have_text(before)
        shot("correction")
        page.reload()
        expect(correction).to_be_visible()
        expect(page.locator("#score")).to_have_text("0 / 26")
        expect(page.locator("#centerKey")).to_contain_text("64 trust")
        press("file", "known")
        expect(subject).to_contain_text("Atlantic 42 posted")
        press("jump")
        expect(page.locator("#meta")).to_contain_text("C54")
        expect(words).not_to_contain_text("train")
        press("ask", "liaison")
        press("jump")
        expect(words).to_contain_text("train")
        press("file", "known")
        expect(correction).to_be_visible()
        press("file", "unknown")
        expect(page.locator("#centerKey")).to_contain_text("64 trust")
        press("jump")
        expect(page.locator("#meta")).to_contain_text("Mercy 6")
        expect(words).not_to_contain_text("Ames")
        press("ask", "idDesk")
        press("jump")
        press("ask", "liaison")
        press("jump")
        expect(subject).to_have_text("What does Ames need?")
        expect(page.locator("#controls")).to_be_in_viewport(ratio=0.98)
        press("file", "help")
        expect(subject).to_have_text("Doctor on the way")
        expect(words).not_to_contain_text("glove")
        press("jump")
        expect(page.locator("#watchstrip")).to_be_visible()
        expect(page.locator("#roomToggle")).to_be_visible()
        shot("fourth")
        press("roomToggle")
        expect(page.locator(".station").first).to_be_visible()
        press("roomToggle")
        expect(page.locator(".station").first).to_be_hidden()
        # The order in force when the detail arrived stays available if the
        # player tries a different plan, even if neither job needs that desk.
        press("roster", inside="#watchstrip")
        press("assign", "chief")
        press("run", "watch")
        press("jump")
        expect(title).to_have_text("The missing glove")
        press("staff", "0-service")
        page.reload()
        press("staff", "0-chief")
        expect(dialog.locator('[data-value="0-chief"]')).to_have_attribute(
            "aria-pressed", "true"
        )
        print(width, "passed supervised reports, corrections and reload", flush=True)
        return
    shot("start")
    press("menu")
    press("delegate", inside="#boardPanel")
    expect(dialog).to_contain_text("Delegate until 08:00")
    shot("delegate")
    press("roster", inside="#boardPanel")
    press("assign", "chief")
    press("allTeams", "chief")
    press("recall", "director")
    press("team", "2")
    expect(dialog.locator('[data-do="assign"][data-value="chief"]')).to_have_class(
        "order-key lit"
    )
    press("team", "0")
    press("assign", "balanced")
    press("recall", "normal")
    press("team", "1")
    press("assign", "service")
    press("team", "2")
    press("assign", "rest")
    press("team", "0")
    shot("orders")
    press("run", "watch")
    page.clock.run_for(720)
    expect(title).to_contain_text("Mercy 6")
    expect(at).to_have_text("00:05:36")
    page.reload()
    expect(title).to_contain_text("Mercy 6")
    exchange = dialog.locator(".exchange")
    expect(exchange).to_contain_text("Which one?")
    expect(exchange.locator("b")).to_have_text(["Jean", "Al", "Jean", "Al"])
    expect(exchange).not_to_contain_text("Ames")
    press("hear", inside="#boardPanel")
    expect(at).to_have_text("00:05:36")
    shot("recall")
    press("take", inside="#boardPanel")
    expect(page.locator("#hold")).to_have_attribute("aria-label", "Resume watch")
    expect(page.locator("#meta")).to_contain_text("Mercy 6")
    page.clock.run_for(300)
    expect(at).to_have_text("00:05:36")
    canvas = page.locator("#glass")
    canvas.scroll_into_view_if_needed()
    x, y = relay_location()
    box = canvas.bounding_box()
    point = (box["x"] + box["width"] * x, box["y"] + box["height"] * y)
    if touch:
        page.touchscreen.tap(*point)
    else:
        page.mouse.click(*point)
    press("relay")
    for _ in range(7):
        if "Captain Ames" in page.locator("#words").inner_text():
            break
        press("jump")
    expect(page.locator("#words")).to_contain_text("Captain Ames")
    expect(page.locator("#words")).to_contain_text("Ames speaking")
    page.clock.run_for(48)
    expect(page.locator("#words .listen-slip")).to_have_count(2)
    press("audio")
    expect(page.locator(".listen-slip").first).to_have_text("Sound on")
    before = at.inner_text()
    press("listen", "liaison")
    expect(page.locator("#spoken")).to_have_text("Mercy Six, go ahead.")
    press("listen", "idDesk")
    expect(page.locator("#speaker")).to_have_text("Al")
    expect(at).to_have_text(before)
    shot("call")
    press("file", "help")
    expect(page.locator("#subject")).to_have_text("Doctor on the way")
    press("resumeTeam")
    press("speed")
    press("rate", "1")
    page.clock.run_for(1000)
    press("speed")
    press("rate", "3600")
    page.clock.run_for(400)
    press("pause")
    current = at.inner_text()
    page.clock.run_for(320)
    expect(at).to_have_text(current)
    press("take", inside="#watchstrip")
    press("center")
    expect(dialog).to_contain_text("Frank")
    shot("center")
    press("close")
    press("delegate")
    press("run", "watch")
    press("jump")
    expect(title).to_have_text("The missing glove")
    expect(exchange).to_contain_text("can you try baggage again?")
    expect(dialog).to_contain_text("min short")
    expect(dialog).to_contain_text("Put Night on Shop")
    shot("shortfall")
    press("staff", "0-service")
    expect(dialog).not_to_contain_text("min short")
    expect(dialog).to_contain_text("Both jobs on time")
    shot("detail")
    press("focus", "1")
    page.reload()
    expect(dialog.locator('[data-do="focus"][data-value="1"]')).to_have_attribute(
        "aria-pressed", "true"
    )
    press("focus", "0")
    dialog.locator(".extra-help summary").click()
    press("focus", "1")
    press("focus", "0")
    expect(dialog.locator('[data-do="cover"]')).to_be_visible()
    press("cover")
    expect(page.locator("#subject")).to_have_text("Eastern 69")
    expect(page.locator("#promise")).to_be_visible()
    shot("cover")
    press("ask", "idDesk")
    press("jump")
    press("file", "known")
    expect(dialog).to_contain_text("freed a clerk")
    shot("return")
    press("resumeTeam", inside="#boardPanel")
    press("board", inside="#watchstrip")
    dialog.locator(".extra-help summary").click()
    expect(exchange).to_contain_text("can you try baggage again?")
    press("hear", inside="#boardPanel")
    press("checkpoint")
    expect(dialog).to_contain_text("Jean found the glove")
    press("resumeTeam", inside="#boardPanel")
    press("jump")
    expect(title).to_have_text("Jean found the glove")
    page.reload()
    expect(title).to_have_text("Jean found the glove")
    expect(dialog.locator(".job-result:visible")).to_have_count(2)
    expect(dialog).to_contain_text("Help Frank check the backup")
    shot("result")
    press("continueWatch")
    for _ in range(12):
        if title.text_content() == "End of delegation":
            break
        press("release")
        press("jump")
    expect(title).to_have_text("End of delegation")
    expect(at).to_have_text("08:00:00")
    press("take", inside="#boardPanel")
    press("delegate")
    press("run", "continuous")
    press("speed")
    press("rate", "14400")
    page.clock.run_for(400)
    shot("day")
    if not dialog.is_visible():
        press("jump")
    pages = 0
    helped_mae = False
    heard_mae = False
    while pages < 160:
        expect(dialog).to_be_visible()
        subject = title.text_content()
        if subject == "Last relief":
            break
        if pages == 3:
            page.reload()
            expect(title).to_have_text(subject)
        if dialog.locator('[data-do="continueWatch"]').count():
            expect(dialog.locator(".job-result:visible")).to_have_count(2)
            if subject == "Mae got through":
                heard_mae = True
                expect(dialog.locator(".job-result.missed")).to_have_count(0)
                shot("home")
            press("continueWatch")
            pages += 1
            continue
        if "Kennedy addresses" in subject:
            expect(dialog).to_contain_text("Open a family line")
            expect(exchange.locator("b")).to_have_text(["Mae", "Evelyn"])
            press("staff", "2-balanced")
            shot("news")
            assert dialog.evaluate("e => e.scrollWidth <= e.clientWidth")
            press("planCover", "rest-0")
            expect(page.locator("#promise")).to_contain_text("family line")
            shot("mae")
            press("ask", "liaison")
            press("ask", "idDesk")
            for _ in range(6):
                if not page.locator('#controls [data-do="ask"]').count():
                    break
                press("jump")
            shot("family")
            last_reply = page.locator("#words .reply").last
            expect(last_reply).to_be_in_viewport(ratio=0.97)
            reply_box = last_reply.bounding_box()
            controls = page.locator("#controls")
            assert reply_box["y"] + reply_box["height"] <= controls.bounding_box()["y"]
            expect(controls).to_be_in_viewport(ratio=0.98)
            expect(page.locator("#words")).to_contain_text("Miss Bishop")
            expect(page.locator("#words")).to_contain_text("My name? It’s Bass")
            press("file", "unknown")
            expect(dialog).to_contain_text("freed a clerk")
            expect(dialog).to_contain_text("Both jobs on time")
            shot("both")
            helped_mae = True
            press("resumeTeam", inside="#boardPanel")
            press("jump")
            pages += 1
            continue
        if "Moscow accepts" in subject:
            shot("moscow")
        press("release")
        press("jump")
        pages += 1
    expect(title).to_have_text("Last relief")
    assert helped_mae and heard_mae
    expect(dialog).to_contain_text("312 hours complete")
    expect(dialog).to_contain_text("of 26 jobs on time")
    expect(at).to_have_text("00:00:00")
    shot("end")
    page.reload()
    expect(title).to_have_text("Last relief")
    press("journal", inside="#boardPanel")
    expect(page.locator(".entries").first.locator("details")).to_have_count(39)
    expect(page.locator(".entries").last.locator("details")).to_have_count(30)
    shot("journal")
    print(
        width,
        "passed 312h / 39 shifts / 30 bulletins /",
        pages,
        "further recalls",
        flush=True,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", nargs="?", default="http://127.0.0.1:8763/")
    parser.add_argument("--pictures", type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        sizes = [(1440, 900), (390, 844)]
        for practice, (w, h) in product((True, False), sizes):
            p = browser.new_page(
                viewport={"width": w, "height": h}, has_touch=w < 500, is_mobile=w < 500
            )
            errors = []
            p.set_default_timeout(5000)
            p.on("pageerror", lambda e: errors.append(str(e)))
            p.on(
                "console",
                lambda m: errors.append(m.text) if m.type == "error" else None,
            )
            try:
                play(p, args.root, w, args.pictures, practice)
                assert not errors, errors
            except Exception:
                print(str(errors).encode("ascii", "replace"))
                if args.pictures:
                    p.screenshot(path=args.pictures / f"round-{w}-error.png")
                raise
            p.close()
        browser.close()
