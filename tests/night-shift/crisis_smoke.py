"""Play 13 watches through the public controls. Also check touch and overnight reload."""

import argparse
import json
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright, expect


def play(page, root, steps, width, pictures, limit):
    start = datetime(2026, 12, 15, 1, 0, tzinfo=timezone.utc)
    page.clock.install(time=start)
    page.clock.pause_at(start + timedelta(minutes=1))
    page.goto(root)
    page.goto(root + "center/live.html?evenings")
    page.locator("#live:not([inert])").wait_for()
    page.evaluate("document.fonts.ready")
    popup = page.locator("#boardPanel")
    canvas = page.locator("#glass")
    touch = width < 600
    seen = 0
    for i, (kind, value, *data) in enumerate(steps):
        try:
            if kind == "scene":
                if pictures and (
                    value
                    in [
                        "open0",
                        "open1",
                        "open6",
                        "report0",
                        "report11",
                        "journal",
                        "open11",
                        "open12",
                    ]
                ):
                    page.clock.run_for(80)
                    page.evaluate("scrollTo(0,0)")
                    page.screenshot(path=pictures / f"oct-{value}-{width}.png")
                if value == "journal":
                    expect(page.locator(".entries details")).to_have_count(13)
                continue
            if kind == "relief":
                expect(popup).to_be_visible()
                expect(popup).to_contain_text(f"{data[0]}/{data[0]} accepted")
                if value in (0, 6, 11, 12) and pictures:
                    page.screenshot(path=pictures / f"oct-relief{value}-{width}.png")
                seen += data[0]
                print(width, "Oct", 16 + value, seen, "reports", flush=True)
                continue
            if kind == "reload":
                page.reload()
                page.evaluate("document.fonts.ready")
                if value == "paused":
                    expect(page.locator("#hold")).to_have_attribute(
                        "aria-label", "Resume watch"
                    )
                if value == "ready":
                    expect(page.locator('[data-do="start"]')).to_be_visible()
                if value == "finish":
                    expect(popup).to_contain_text(f"{seen}/{seen} calls")
                page.clock.run_for(60)
                continue
            if kind == "point":
                canvas.scroll_into_view_if_needed()
                box = canvas.bounding_box()
                coords = [
                    box["x"] + data[0] * box["width"] / 1000,
                    box["y"] + data[1] * box["height"] / 1000,
                ]
                page.touchscreen.tap(*coords) if touch else page.mouse.click(*coords)
                expect(page.locator("#meta")).to_contain_text(value, timeout=1800)
            else:
                parent = popup if popup.is_visible() else page
                selector = f'[data-do="{kind}"]' + (
                    f'[data-value="{value}"]' if value != "" else ""
                )
                target = parent.locator(selector).first
                target.tap() if touch else target.click()
                if (
                    kind == "relieve"
                    and limit
                    and page.locator("#watchNo")
                    .inner_text()
                    .startswith(f"{limit + 1} /")
                ):
                    page.reload()
                    expect(page.locator("#watchNo")).to_have_text(f"{limit + 1} / 13")
                    return
            page.clock.run_for(40)
        except Exception:
            print(
                i,
                steps[max(0, i - 4) : i + 2],
                page.locator("body").inner_text()[:1050].encode("ascii", "replace"),
                flush=True,
            )
            if pictures:
                page.screenshot(path=pictures / f"oct-error-{width}.png")
            raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", nargs="?", default="http://127.0.0.1:8763/")
    parser.add_argument("--pictures", type=Path)
    parser.add_argument("--full-touch", action="store_true")
    args = parser.parse_args()
    steps = json.loads(
        subprocess.check_output(
            ["node", str(Path(__file__).with_name("crisis-play.mjs"))]
        )
    )
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome")
        for width, height, touch in [(1440, 900, False), (390, 844, True)]:
            p = b.new_page(
                viewport={"width": width, "height": height},
                has_touch=touch,
                is_mobile=touch,
            )
            p.set_default_timeout(4500)
            errors = []
            p.on("pageerror", lambda e: errors.append(str(e)))
            p.on(
                "console",
                lambda m: errors.append(m.text) if m.type == "error" else None,
            )
            play(
                p,
                args.root,
                steps,
                width,
                args.pictures,
                2 if touch and not args.full_touch else None,
            )
            assert not errors, errors
            p.close()
            print(width, "campaign & save checks passed", flush=True)
        b.close()
