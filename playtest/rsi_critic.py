"""RSI Critic & Playability Scorer for the AN/FSQ-7 SAGE Simulator.

Runs live Playwright browser inspections across layout, ergonomics, core loop
at 1x speed, keyboard shortcuts, control integrity, and visual polish.
Outputs a structured JSON scorecard + screenshots to an external directory
(never inside the repo, to avoid triggering Reflex hot-reload).
"""
from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("SAGE_BASE_URL", "http://localhost:3000")
OUT_DIR = Path(
    os.environ.get(
        "SAGE_RSI_OUT",
        Path(os.environ.get("LOCALAPPDATA", Path.home())) / "Temp" / "opencode" / "sage-rsi" / "latest",
    )
)

BRIDGE_JS = """() => {
    const b = document.getElementById('sage-data-bridge');
    const s = window.crtRadarScope;
    const parse = (n) => {
        if (!b) return null;
        try { return JSON.parse(b.dataset[n]); } catch (e) { return null; }
    };
    return {
        hasScope: !!s,
        hasBridge: !!b,
        tracks: parse('tracks') || [],
        interceptors: parse('interceptors') || [],
        selectedTrack: b ? (b.dataset.selectedTrack || '') : '',
        lightgunArmed: b ? (b.dataset.lightgunArmed === '1') : false,
        brightness: b ? b.dataset.brightness : null,
        overlays: parse('overlays') || [],
        pendingLightGun: s ? s.pendingLightGun : null,
        keyboardInit: !!window.__SAGE_KEYBOARD_INITIALIZED__,
        soundInit: !!(window.sageSound || window.sageAudio),
    };
}"""

LAYOUT_JS = """() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const sw = document.documentElement.scrollWidth;
    const sh = document.documentElement.scrollHeight;
    const canvas = document.getElementById('radar-scope-canvas');
    const cr = canvas ? canvas.getBoundingClientRect() : null;
    const scopeFitsWidth = cr ? (cr.left >= 0 && cr.right <= vw + 2) : false;
    const scopeFitsHeight = cr ? (cr.top >= 0 && cr.bottom <= vh + 2) : false;
    // Check if any fixed overlay overlaps the canvas center when active
    let centerEl = null;
    if (cr) {
        const cx = Math.min(vw - 2, Math.max(2, cr.left + cr.width / 2));
        const cy = Math.min(vh - 2, Math.max(2, cr.top + cr.height / 2));
        const el = document.elementFromPoint(cx, cy);
        centerEl = el ? (el.id || el.tagName + '.' + (el.className || '').toString().slice(0, 40)) : null;
    }
    const armButtons = [...document.querySelectorAll('button')].filter(b => /arm light gun/i.test(b.innerText)).length;
    const hostiles = [...document.querySelectorAll('button')].filter(b => /^hostile$/i.test(b.innerText.trim())).length;
    return {
        viewport: { vw, vh },
        scroll: { sw, sh },
        horizontalOverflowPx: Math.max(0, sw - vw),
        verticalOverflowPx: Math.max(0, sh - vh),
        canvasRect: cr ? { left: Math.round(cr.left), top: Math.round(cr.top), width: Math.round(cr.width), height: Math.round(cr.height), bottom: Math.round(cr.bottom), right: Math.round(cr.right) } : null,
        scopeFitsWidth,
        scopeFitsHeight,
        centerElementIdOrTag: centerEl,
        duplicateArmButtons: armButtons,
        hostileButtonsVisible: hostiles,
    };
}"""


def _launch_chromium(pw, headless: bool = True):
    for ch in (None, "chrome", "msedge"):
        try:
            kwargs = {"headless": headless}
            if ch:
                kwargs["channel"] = ch
            return pw.chromium.launch(**kwargs)
        except Exception:
            continue
    return pw.chromium.launch(headless=headless)


def run_critic(round_label: str = "r0") -> dict:
    out_dir = OUT_DIR.parent / round_label
    out_dir.mkdir(parents=True, exist_ok=True)
    report: dict = {
        "round": round_label,
        "url": BASE_URL,
        "dimensions": {},
        "findings": [],
        "metrics": {},
        "page_errors": [],
        "console_errors": [],
    }

    def add_finding(sev: str, area: str, msg: str) -> None:
        report["findings"].append({"severity": sev, "area": area, "message": msg})

    with sync_playwright() as pw:
        browser = _launch_chromium(pw, headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()

        page.on("pageerror", lambda err: report["page_errors"].append(str(err)))
        page.on(
            "console",
            lambda msg: report["console_errors"].append(msg.text)
            if msg.type == "error"
            else None,
        )

        page.goto(BASE_URL, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_timeout(3000)
        page.screenshot(path=str(out_dir / f"{round_label}-01-briefing-1440.png"))

        # Dismiss pre-mission briefing
        begin_btn = page.locator("#begin-mission-btn")
        briefing_seen = begin_btn.count() > 0 and begin_btn.first.is_visible()
        if briefing_seen:
            begin_btn.first.click()
            page.wait_for_timeout(1500)
        report["metrics"]["briefing_seen"] = briefing_seen

        # 1. Layout check at 1440x900
        layout_1440 = page.evaluate(LAYOUT_JS)
        report["metrics"]["layout_1440"] = layout_1440
        page.screenshot(path=str(out_dir / f"{round_label}-02-active-1440.png"))

        if layout_1440["horizontalOverflowPx"] > 4:
            add_finding("major", "layout", f"Horizontal overflow at 1440x900: +{layout_1440['horizontalOverflowPx']}px")
        if not layout_1440["scopeFitsHeight"]:
            cr = layout_1440["canvasRect"] or {}
            add_finding("major", "layout", f"Radar scope clips below 900px viewport fold (bottom={cr.get('bottom')}px)")
        if layout_1440["duplicateArmButtons"] > 1:
            add_finding("minor", "layout", f"Duplicate 'ARM LIGHT GUN' buttons visible ({layout_1440['duplicateArmButtons']})")

        # Layout check at 1280x800
        page.set_viewport_size({"width": 1280, "height": 800})
        page.wait_for_timeout(400)
        layout_1280 = page.evaluate(LAYOUT_JS)
        report["metrics"]["layout_1280"] = layout_1280
        page.screenshot(path=str(out_dir / f"{round_label}-03-active-1280.png"))
        if layout_1280["horizontalOverflowPx"] > 4:
            add_finding("major", "layout", f"Horizontal overflow at 1280x800: +{layout_1280['horizontalOverflowPx']}px")
        if not layout_1280["scopeFitsHeight"]:
            cr = layout_1280["canvasRect"] or {}
            add_finding("major", "layout", f"Radar scope clips below 800px viewport fold (bottom={cr.get('bottom')}px)")

        # Restore 1440x900 for gameplay tests
        page.set_viewport_size({"width": 1440, "height": 900})
        page.wait_for_timeout(300)

        # 2. Check initial state, scope luminance, keyboard & sound init
        st0 = page.evaluate(BRIDGE_JS)
        report["metrics"]["keyboard_init"] = st0["keyboardInit"]
        report["metrics"]["sound_init"] = st0["soundInit"]
        if not st0["keyboardInit"]:
            add_finding("major", "controls", "Keyboard shortcut listener (__SAGE_KEYBOARD_INITIALIZED__) not active")
        if not st0["soundInit"]:
            add_finding("minor", "audio", "Web Audio sound engine not initialized")

        # Test direct click on track WITHOUT manually pressing D first (ergonomics check)
        tracks = st0["tracks"]
        direct_click_selected = False
        click_latency_ms = None
        if tracks:
            target = tracks[0]
            cr = page.evaluate("() => document.getElementById('radar-scope-canvas').getBoundingClientRect()")
            cx = cr["left"] + target["x"] * cr["width"]
            cy = cr["top"] + target["y"] * cr["height"]
            t_click = time.perf_counter()
            page.mouse.click(cx, cy)
            # Wait up to 3.5s for selection to land
            for _ in range(35):
                page.wait_for_timeout(100)
                st_now = page.evaluate(BRIDGE_JS)
                if st_now["selectedTrack"] == target["id"]:
                    direct_click_selected = True
                    click_latency_ms = int((time.perf_counter() - t_click) * 1000)
                    break
        report["metrics"]["direct_click_selected"] = direct_click_selected
        report["metrics"]["direct_click_latency_ms"] = click_latency_ms

        if not direct_click_selected:
            add_finding("major", "ergonomics", "Clicking a radar track directly without arming first fails silently (requires hunting for D / ARM)")
            # Fallback: press D or click ARM and try again
            page.keyboard.press("d")
            page.wait_for_timeout(600)
            st_d = page.evaluate(BRIDGE_JS)
            d_key_worked = st_d["lightgunArmed"]
            report["metrics"]["d_key_arms_lightgun"] = d_key_worked
            if not d_key_worked:
                add_finding("major", "controls", "Pressing 'D' key did not arm the light gun")
                arm_loc = page.get_by_role("button", name="ARM LIGHT GUN")
                if arm_loc.count() > 0:
                    arm_loc.first.click()
                    page.wait_for_timeout(600)
            st_t = page.evaluate(BRIDGE_JS)
            if st_t["tracks"]:
                target = st_t["tracks"][0]
                cr = page.evaluate("() => document.getElementById('radar-scope-canvas').getBoundingClientRect()")
                t_click = time.perf_counter()
                page.mouse.click(cr["left"] + target["x"] * cr["width"], cr["top"] + target["y"] * cr["height"])
                for _ in range(45):
                    page.wait_for_timeout(100)
                    st_now = page.evaluate(BRIDGE_JS)
                    if st_now["selectedTrack"] == target["id"]:
                        click_latency_ms = int((time.perf_counter() - t_click) * 1000)
                        break
        else:
            report["metrics"]["d_key_arms_lightgun"] = True

        report["metrics"]["track_select_latency_ms"] = click_latency_ms
        if click_latency_ms is None:
            add_finding("critical", "core_loop", "Failed to select track on radar scope")
        elif click_latency_ms > 1200:
            add_finding("major", "responsiveness", f"Track selection took {click_latency_ms}ms (>1.2s feels sluggish/broken)")

        page.wait_for_timeout(500)
        layout_sel = page.evaluate(LAYOUT_JS)
        report["metrics"]["layout_when_selected"] = layout_sel
        page.screenshot(path=str(out_dir / f"{round_label}-04-selected-1440.png"))

        # Check if a floating modal is occluding the radar scope!
        if layout_sel["centerElementIdOrTag"] != "radar-scope-canvas":
            add_finding("major", "layout", f"When a track is selected, the radar scope center is occluded by: {layout_sel['centerElementIdOrTag']}")

        # 3. Check evidence + classification + interceptor launch at 1x speed!
        iff_btn = page.locator("#classify-iff-btn")
        has_iff = iff_btn.count() > 0 and iff_btn.first.is_visible()
        report["metrics"]["iff_visible_on_select"] = has_iff
        if has_iff:
            iff_btn.first.click()
            page.wait_for_timeout(4500)
        else:
            add_finding("major", "core_loop", "IFF button not immediately visible when a track is selected")

        hostile_btn = page.locator("#classify-hostile-btn")
        classified = False
        if hostile_btn.count() > 0 and hostile_btn.first.is_visible():
            hostile_btn.first.click()
            page.wait_for_timeout(800)
            classified = True
        else:
            add_finding("major", "core_loop", "HOSTILE classification button not visible")
        report["metrics"]["classified_hostile"] = classified

        page.screenshot(path=str(out_dir / f"{round_label}-05-after-hostile-1440.png"))

        # Try launching interceptor
        launch_btn = page.get_by_role("button", name="LAUNCH INTERCEPT")
        intercept_launched = False
        if launch_btn.count() > 0 and launch_btn.first.is_visible():
            launch_btn.first.click()
            page.wait_for_timeout(1200)
            st_i = page.evaluate(BRIDGE_JS)
            intercept_launched = any(
                i.get("status") in ("SCRAMBLING", "AIRBORNE", "INTERCEPTING", "ENGAGING")
                for i in st_i["interceptors"]
            )
        else:
            add_finding("major", "core_loop", "LAUNCH INTERCEPT button not visible right after classifying hostile")
        report["metrics"]["intercept_launched"] = intercept_launched
        if not intercept_launched:
            add_finding("critical", "core_loop", "Clicking LAUNCH INTERCEPT did not launch an interceptor")

        page.screenshot(path=str(out_dir / f"{round_label}-06-intercept-1440.png"))

        # Check keyboard '?' help overlay and 'P' pause
        page.keyboard.press("p")
        page.wait_for_timeout(400)
        body_p = page.inner_text("body")
        p_toggled = "PAUSED" in body_p.upper() or "RESUME" in body_p.upper()
        report["metrics"]["p_key_pauses"] = p_toggled
        if not p_toggled:
            add_finding("minor", "controls", "Pressing 'P' did not pause simulation")
        else:
            page.keyboard.press("p")
            page.wait_for_timeout(300)

        page.keyboard.press("?")
        page.wait_for_timeout(400)
        help_open = "KEYBOARD SHORTCUTS" in page.inner_text("body").upper()
        report["metrics"]["question_key_opens_help"] = help_open
        if not help_open:
            add_finding("minor", "controls", "Pressing '?' did not open Keyboard Shortcuts help")
        else:
            page.keyboard.press("Escape")
            page.wait_for_timeout(300)

        # Check Vacuum Tube Maintenance drawer interactivity
        tube_summary = page.locator("summary", has_text="VACUUM TUBE MAINTENANCE")
        tubes_interactive = False
        if tube_summary.count() > 0:
            tube_summary.first.click()
            page.wait_for_timeout(400)
            tube_text = page.inner_text("body")
            has_fake_25000 = "25000" in tube_text or "25,000" in tube_text
            tube_btns = page.locator("[data-tube-id]").count()
            tubes_interactive = tube_btns > 0 and not has_fake_25000
            report["metrics"]["tube_buttons_wired"] = tube_btns
            report["metrics"]["tube_has_fake_25000"] = has_fake_25000
            if not tubes_interactive:
                add_finding("minor", "subsystems", f"Vacuum tube panel is decorative (clickable_tubes={tube_btns}, hardcoded_25000={has_fake_25000})")

        browser.close()

    # Compute dimension scores (0-100)
    layout_score = 100
    if report["metrics"]["layout_1440"]["horizontalOverflowPx"] > 4:
        layout_score -= 30
    if not report["metrics"]["layout_1440"]["scopeFitsHeight"]:
        layout_score -= 25
    if report["metrics"]["layout_1280"]["horizontalOverflowPx"] > 4:
        layout_score -= 20
    if not report["metrics"]["layout_1280"]["scopeFitsHeight"]:
        layout_score -= 15
    if report["metrics"]["layout_when_selected"]["centerElementIdOrTag"] != "radar-scope-canvas":
        layout_score -= 25
    if report["metrics"]["layout_1440"]["duplicateArmButtons"] > 1:
        layout_score -= 10
    layout_score = max(0, layout_score)

    resp_score = 100
    if not report["metrics"]["direct_click_selected"]:
        resp_score -= 35
    lat = report["metrics"]["track_select_latency_ms"]
    if lat is None:
        resp_score = 0
    elif lat > 2000:
        resp_score -= 40
    elif lat > 1000:
        resp_score -= 20
    elif lat > 500:
        resp_score -= 10
    resp_score = max(0, resp_score)

    loop_score = 0
    if report["metrics"]["briefing_seen"]:
        loop_score += 15
    if report["metrics"]["track_select_latency_ms"] is not None:
        loop_score += 20
    if report["metrics"]["iff_visible_on_select"]:
        loop_score += 20
    if report["metrics"]["classified_hostile"]:
        loop_score += 20
    if report["metrics"]["intercept_launched"]:
        loop_score += 25

    ctrl_score = 0
    if report["metrics"]["keyboard_init"]:
        ctrl_score += 25
    if report["metrics"]["d_key_arms_lightgun"]:
        ctrl_score += 20
    if report["metrics"]["p_key_pauses"]:
        ctrl_score += 20
    if report["metrics"]["question_key_opens_help"]:
        ctrl_score += 15
    if report["metrics"].get("tube_buttons_wired", 0) > 0 and not report["metrics"].get("tube_has_fake_25000", False):
        ctrl_score += 20

    health_score = 100 - min(100, 30 * len(report["page_errors"]) + 10 * len(report["console_errors"]))
    audio_score = 100 if report["metrics"]["sound_init"] else 20

    report["dimensions"] = {
        "layout_fit_and_clarity": layout_score,
        "responsiveness_and_feel": resp_score,
        "core_loop_coherence": loop_score,
        "controls_and_subsystems": ctrl_score,
        "audio_feedback": audio_score,
        "runtime_health": health_score,
    }
    report["overall_score"] = round(sum(report["dimensions"].values()) / len(report["dimensions"]), 1)

    (out_dir / f"{round_label}-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps({"round": round_label, "overall_score": report["overall_score"], "dimensions": report["dimensions"], "findings": report["findings"], "page_errors": len(report["page_errors"]), "console_errors": len(report["console_errors"])}, indent=2))
    return report


if __name__ == "__main__":
    label = sys.argv[1] if len(sys.argv) > 1 else "r0"
    run_critic(label)
