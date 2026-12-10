"""SagePlayer: a scriptable human-like player for the SAGE simulator.

Wraps Playwright with game-aware helpers (light gun, scenario select,
track clicks) and records everything: screenshots, console output,
page errors, sim state dumps, and a running play log that becomes a
markdown report.

Every helper is a *soft* action: failures are logged as findings, not
exceptions, because a broken button is exactly what we're here to find.
"""
from __future__ import annotations

import json
import os
import time
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

BASE_URL = "http://localhost:3000"
# IMPORTANT: reports must live OUTSIDE the repo. The Reflex dev watcher
# recompiles on any file write inside the project, which hot-swaps components
# and resets backend state mid-playthrough (selection/arming silently vanish).
REPORTS_DIR = Path(
    os.environ.get("SAGE_PLAYTEST_REPORTS", Path.home() / ".sage-playtest-reports")
)

SCOPE_STATE_JS = """
() => {
    const s = window.crtRadarScope;
    if (!s) return { error: 'no crtRadarScope on window' };
    let rect = null;
    try { const r = s.canvas.getBoundingClientRect();
          rect = { left: r.left, top: r.top, width: r.width, height: r.height };
    } catch (e) { rect = { error: String(e) }; }
    // Server truth comes from the data bridge (React-synced attributes),
    // not from the scope's local copy (which the click handler mutates).
    const bridge = document.getElementById('sage-data-bridge');
    const parse = (name) => {
        try { return JSON.parse(bridge.dataset[name]); } catch (e) { return null; }
    };
    return {
        rect,
        tracks: (s.tracks || []).map(t => ({
            id: t.id, x: t.x, y: t.y,
            track_type: t.track_type ?? null,
            correlation_state: t.correlation_state ?? null,
            selected: !!t.selected,
        })),
        interceptors: (s.interceptors || []).map(i => ({
            id: i.id, x: i.x, y: i.y,
            status: i.status ?? null,
            assigned_target_id: i.assigned_target_id ?? null,
        })),
        server: bridge ? {
            tracks: parse('tracks'),
            interceptors: parse('interceptors'),
            selected_track: bridge.dataset.selectedTrack || '',
            lightgun_armed: bridge.dataset.lightgunArmed === '1',
        } : { error: 'no data bridge' },
    };
}
"""


@dataclass
class PlayLog:
    entries: list = field(default_factory=list)
    findings: list = field(default_factory=list)

    def note(self, kind: str, text: str) -> None:
        self.entries.append({"t": time.time(), "kind": kind, "text": text})

    def finding(self, severity: str, text: str) -> None:
        self.findings.append({"severity": severity, "text": text})
        self.note("FINDING", f"[{severity}] {text}")


class SagePlayer:
    def __init__(self, session_name: str, headless: bool = True, base_url: str = BASE_URL):
        self.base_url = base_url
        self.session_name = session_name
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        self.report_dir = REPORTS_DIR / f"{stamp}-{session_name}"
        self.report_dir.mkdir(parents=True, exist_ok=True)
        self.log = PlayLog()
        self.console_lines: list[str] = []
        self.page_errors: list[str] = []
        self._shot_counter = 0
        self._headless = headless
        self._pw = None
        self._browser = None
        self.page: Page | None = None

    # -- lifecycle -----------------------------------------------------
    def __enter__(self) -> "SagePlayer":
        self._pw = sync_playwright().start()
        for ch in (None, "chrome", "msedge"):
            try:
                kwargs = {"headless": self._headless}
                if ch:
                    kwargs["channel"] = ch
                self._browser = self._pw.chromium.launch(**kwargs)
                break
            except Exception:
                continue
        if self._browser is None:
            self._browser = self._pw.chromium.launch(headless=self._headless)
        ctx = self._browser.new_context(viewport={"width": 1440, "height": 1000})
        self.page = ctx.new_page()
        self.page.on("console", lambda m: self.console_lines.append(f"[{m.type}] {m.text}"))
        self.page.on("pageerror", lambda e: self.page_errors.append(str(e)))
        self.log.note("SESSION", f"start {self.session_name} -> {self.base_url}")
        self.page.goto(self.base_url, wait_until="networkidle")
        return self

    def __exit__(self, *exc) -> None:
        self.write_report()
        if self._browser:
            self._browser.close()
        if self._pw:
            self._pw.stop()

    # -- observation ---------------------------------------------------
    def snapshot(self, name: str, note: str = "") -> Path:
        self._shot_counter += 1
        path = self.report_dir / f"{self._shot_counter:02d}-{name}.png"
        self.page.screenshot(path=str(path), full_page=True)
        self.log.note("SNAPSHOT", f"{path.name} {note}".strip())
        return path

    def scope_state(self) -> dict:
        try:
            return self.page.evaluate(SCOPE_STATE_JS)
        except Exception as e:  # noqa: BLE001
            self.log.finding("critical", f"could not read radar scope state: {e}")
            return {"error": str(e)}

    def body_text(self) -> str:
        return self.page.evaluate("() => document.body.innerText")

    def check_connection(self) -> None:
        text = self.body_text()
        if "Connection Error" in text:
            self.log.finding("critical", "Reflex 'Connection Error' banner visible - backend events dead")

    def system_messages(self) -> str:
        try:
            return self.page.evaluate(
                """() => {
                    const els = [...document.querySelectorAll('*')];
                    const hdr = els.find(e => e.childElementCount === 0 && e.textContent.trim() === 'SYSTEM MESSAGES');
                    if (!hdr) return '(SYSTEM MESSAGES panel not found)';
                    let panel = hdr; for (let i = 0; i < 6 && panel.parentElement; i++) panel = panel.parentElement;
                    return panel.innerText.slice(0, 2000);
                }"""
            )
        except Exception as e:  # noqa: BLE001
            return f"(error reading system messages: {e})"

    # -- actions (all soft-fail) ----------------------------------------
    def press(self, key: str, note: str = "") -> None:
        self.page.keyboard.press(key)
        self.log.note("KEY", f"{key} {note}".strip())
        self.page.wait_for_timeout(400)

    def click_button(self, name: str, exact: bool = False) -> bool:
        try:
            btn = self.page.get_by_role("button", name=name, exact=exact).first
            btn.scroll_into_view_if_needed(timeout=3000)
            btn.click(timeout=3000)
            self.log.note("CLICK", f"button '{name}'")
            self.page.wait_for_timeout(500)
            return True
        except Exception as e:  # noqa: BLE001
            self.log.finding("major", f"button '{name}' not clickable: {type(e).__name__}")
            return False

    def begin_mission_if_present(self) -> None:
        """Dismiss the pre-mission briefing overlay (a real feature: the
        world holds until BEGIN)."""
        try:
            b = self.page.locator("#begin-mission-btn")
            if b.count() > 0 and b.first.is_visible():
                b.first.click(timeout=2000)
                self.log.note("CLICK", "#begin-mission-btn (briefing dismissed)")
                self.page.wait_for_timeout(600)
        except Exception:  # noqa: BLE001
            pass

    def click_by_id(self, element_id: str) -> bool:
        try:
            el = self.page.locator(f"#{element_id}")
            el.scroll_into_view_if_needed(timeout=3000)
            el.click(timeout=3000)
            self.log.note("CLICK", f"#{element_id}")
            self.page.wait_for_timeout(500)
            return True
        except Exception as e:  # noqa: BLE001
            self.log.finding("major", f"element #{element_id} not clickable: {type(e).__name__}")
            return False

    def button_names(self) -> list[str]:
        return self.page.evaluate(
            "() => [...document.querySelectorAll('button')].map(b => b.innerText.trim().replace(/\\s+/g,' ')).filter(Boolean)"
        )

    def select_scenario(self, label_fragment: str) -> bool:
        try:
            trigger = self.page.locator("button[role='combobox'], [role='combobox']").first
            trigger.scroll_into_view_if_needed(timeout=3000)
            trigger.click(timeout=3000)
            self.page.wait_for_timeout(300)
            opt = self.page.get_by_role("option").filter(has_text=label_fragment).first
            opt.click(timeout=3000)
            self.log.note("SCENARIO", f"selected '{label_fragment}'")
            self.page.wait_for_timeout(800)
            self.begin_mission_if_present()
            return True
        except Exception as e:  # noqa: BLE001
            self.log.finding("major", f"could not select scenario '{label_fragment}': {type(e).__name__}")
            self.page.keyboard.press("Escape")
            return False

    def click_track(self, index: int = 0, track_id: str | None = None) -> dict | None:
        """Click a track on the radar canvas, like aiming the light gun."""
        canvas = self.page.locator("canvas").first
        try:
            canvas.scroll_into_view_if_needed(timeout=3000)
        except Exception as e:  # noqa: BLE001
            self.log.finding("critical", f"radar canvas not found/visible: {e}")
            return None
        state = self.scope_state()
        tracks = state.get("tracks") or []
        if not tracks:
            self.log.finding("critical", "no tracks on radar scope to click")
            return None
        target = None
        if track_id is not None:
            target = next((t for t in tracks if str(t["id"]) == str(track_id)), None)
        if target is None:
            target = tracks[min(index, len(tracks) - 1)]
        rect = state["rect"]
        px = rect["left"] + target["x"] * rect["width"]
        py = rect["top"] + target["y"] * rect["height"]
        self.page.mouse.click(px, py)
        self.log.note("LIGHTGUN", f"clicked track {target['id']} at ({target['x']:.2f},{target['y']:.2f})")
        self.page.wait_for_timeout(600)
        return target

    def wait_sim(self, seconds: float, note: str = "") -> None:
        self.log.note("WAIT", f"{seconds}s {note}".strip())
        self.page.wait_for_timeout(int(seconds * 1000))

    # -- report ----------------------------------------------------------
    def write_report(self) -> Path:
        (self.report_dir / "console.log").write_text(
            "\n".join(self.console_lines), encoding="utf-8", errors="replace"
        )
        (self.report_dir / "page_errors.log").write_text(
            "\n".join(self.page_errors), encoding="utf-8", errors="replace"
        )
        (self.report_dir / "playlog.json").write_text(
            json.dumps({"entries": self.log.entries, "findings": self.log.findings}, indent=1),
            encoding="utf-8",
        )
        lines = [f"# Play report: {self.session_name}", ""]
        if self.log.findings:
            lines += ["## Findings", ""]
            lines += [f"- **{f['severity']}**: {f['text']}" for f in self.log.findings]
        else:
            lines += ["## Findings", "", "- none recorded"]
        lines += ["", "## Play log", ""]
        lines += [f"- `{e['kind']}` {e['text']}" for e in self.log.entries]
        errs = [l for l in self.console_lines if l.startswith("[error]")]
        lines += ["", f"## Console errors ({len(errs)})", ""]
        lines += [f"- `{l[:300]}`" for l in errs[:40]]
        lines += ["", f"## Page errors ({len(self.page_errors)})", ""]
        lines += [f"- `{l[:300]}`" for l in self.page_errors[:40]]
        path = self.report_dir / "report.md"
        path.write_text("\n".join(lines), encoding="utf-8", errors="replace")
        return path
