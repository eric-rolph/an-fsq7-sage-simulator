"""Exercise the published controls and the glass through three Cold War shifts."""

import argparse
from datetime import datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

# A director's decisions on the authored campaign. No state or answers read from JS.
DECISIONS = {
    "A17": ("i", "known"),
    "K42": ("l", "unknown"),
    "T08": ("l", "help"),
    "G51": ("l", "handoff"),
    "R36": ("i", "known"),
    "D90": ("i", "unknown"),
    "M26": ("l", "help"),
    "C73": ("i", "known"),
    "V14": ("il", "handoff"),
    "L62": ("l", "unknown"),
    "S33": ("il", "known"),
    "E85": ("l", "help"),
    "P48": ("l", "handoff"),
    "H39": ("i", "unknown"),
    "Q67": ("l", "handoff"),
    "J28": ("il", "help"),
    "N11": ("i", "known"),
    "F53": ("il", "unknown"),
    "W76": ("l", "help"),
    "Y24": ("il", "known"),
    "Z81": ("l", "unknown"),
}
# Fractions of the full aperture, rounded to the nearest percent.
MARKS = {
    "A17": (63, 36),
    "K42": (31, 45),
    "T08": (66, 56),
    "G51": (43, 11),
    "R36": (69, 78),
    "D90": (64, 34),
}
BRIEFINGS = [(38, 27), (32, 86), (66, 87)]


def watch(p, root, width, pictures):
    touch = width < 600
    start = datetime(2026, 12, 15, 1, 0, tzinfo=timezone.utc)
    p.clock.install(time=start)
    p.clock.pause_at(start + timedelta(minutes=1))
    p.goto(root)
    p.locator("#otherGames").click()
    p.locator("#shortWatch").click()
    p.evaluate("document.fonts.ready")

    def shot(name):
        if pictures:
            p.evaluate("window.scrollTo(0,0)")
            p.clock.run_for(120)
            p.screenshot(path=pictures / f"sector-{name}-{width}.png")

    def key(k, v=None):
        panel = p.locator("#boardPanel")
        parent = panel if panel.is_visible() else p
        return parent.locator(
            f'[data-do="{k}"]' + (f'[data-value="{v}"]' if v else "")
        ).first

    def push(k, v=None):
        btn = key(k, v)
        btn.tap() if touch else btn.click()
        p.clock.run_for(60)

    def mark(x, y):
        canvas = p.locator("#glass")
        canvas.scroll_into_view_if_needed()
        b = canvas.bounding_box()
        coords = [b["x"] + b["width"] * x / 100, b["y"] + b["height"] * y / 100]
        p.touchscreen.tap(*coords) if touch else p.mouse.click(*coords)
        p.clock.run_for(100)

    def items():
        return p.locator("#inbox button").evaluate_all(
            "buttons => buttons.map(el=>el.dataset.value)"
        )

    def pick(code, first=False):
        if first and code in MARKS:
            mark(*MARKS[code])
        elif code not in p.locator("#meta").inner_text():
            push("select", code)
        expect(p.locator("#meta")).to_contain_text(code)

    shot("opening")
    mark(*MARKS["A17"])
    expect(p.locator("#subject")).to_have_text("MATS 63")
    push("ask", "idDesk")
    p.clock.fast_forward(1000)
    p.clock.run_for(120)
    expect(p.locator("#at")).to_have_text("18:00:08")
    push("pause")
    p.reload()
    expect(key("pause")).to_have_attribute("aria-label", "Resume watch")
    push("select", "A17")
    expect(key("ask", "idDesk")).to_be_disabled()
    push("jump")
    expect(p.locator("#words")).to_contain_text("twenty families")
    push("file", "known")
    push("crew", "liaison")
    for w in range(3):
        if w:
            push("next")
            push("start")
            push("pause")
        requested = set()
        for _ in range(65):
            if p.locator("#boardPanel").is_visible():
                break
            if key("chief").is_visible():
                push("chief")
                push("choose", 0)
            if key("flash").is_visible():
                mark(*BRIEFINGS[w])
                expect(key("show")).to_be_visible()
                push("show")
                expect(key("flash")).not_to_be_visible()
            if p.locator(".bank.duty").inner_text().strip().endswith("%"):
                heat = int(p.locator(".bank.duty span").inner_text().strip("%"))
                if heat >= 65 and key("swap").is_enabled():
                    push("swap")
            for t in items():
                ds, order = DECISIONS[t]
                if t in requested:
                    continue
                pick(t, first=True)
                for d in ds:
                    which = "idDesk" if d == "i" else "liaison"
                    push("ask", which)
                    if (
                        t in ("T08", "J28", "F53", "Y24")
                        and key("rush", which).is_visible()
                        and key("rush", which).is_enabled()
                    ):
                        push("rush", which)
                if t == "R36":
                    mark(10, 44)
                    push("relay", "R36")
                    expect(p.locator("#words")).to_contain_text("Roy")
                requested.add(t)
            for t in items():
                ds, order = DECISIONS[t]
                pick(t)
                if p.locator("#words .reply").count() != len(ds) + (t == "R36"):
                    continue
                if any(
                    "On file"
                    not in key("ask", "idDesk" if d == "i" else "liaison").inner_text()
                    for d in ds
                ):
                    continue
                if t in ("K42", "T08", "R36", "F53"):
                    shot(t)
                push("file", order)
            if not p.locator("#boardPanel").is_visible():
                push("jump")
        expect(p.locator("#boardPanel .stats")).to_contain_text("★★★")
        n = w + 6
        expect(p.locator("#boardPanel .stats")).to_contain_text(f"{n}/{n}")
        print(width, "watch", w + 1, "accepted", n, flush=True)
        if not w:
            shot("relief")
    for _ in range(2):
        expect(p.locator("#boardPanel")).to_contain_text("21/21 reports")
        expect(p.locator("#boardPanel")).to_contain_text("9/9 stars")
        p.reload()
    push("menu")
    push("mode")
    expect(key("start")).to_be_visible()
    push("start")
    push("pause")
    push("menu")
    push("mode")
    expect(p.locator("#boardPanel")).to_contain_text("21/21 reports")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", nargs="?", default="http://127.0.0.1:8763/")
    parser.add_argument("--pictures", type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome")
        for width, height, touch in [(1440, 900, False), (390, 844, True)]:
            p = b.new_page(
                viewport={"width": width, "height": height},
                has_touch=touch,
                is_mobile=touch,
            )
            p.set_default_timeout(4000)
            errors = []
            p.on("pageerror", lambda e: errors.append(str(e)))
            p.on(
                "console",
                lambda m: errors.append(m.text) if m.type == "error" else None,
            )
            try:
                watch(p, args.url, width, args.pictures)
            except Exception:
                print(
                    errors,
                    p.locator("body").inner_text()[:1400].encode("ascii", "replace"),
                )
                raise
            assert not errors, errors
            p.close()
            print(
                width,
                "CRT, relay, leadership, 9/9, reload and daily mode passed",
                flush=True,
            )
        b.close()
