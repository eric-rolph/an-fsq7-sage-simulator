"""Simulation sweep: exercise every subsystem, not just the golden path.

Covers: every scenario loads and runs; filters actually filter; brightness
reaches the renderer; HOLD freezes the world; height/crosstell evidence
round-trips resolve; weather and ECM scenarios activate their environments;
the debrief's REPLAY button restarts cleanly.

Run with the dev server up:  python -m playtest.session_sweep
"""
from __future__ import annotations

import sys

from playtest.player import SagePlayer

BRIDGE_JS = """() => {
    const b = document.getElementById('sage-data-bridge');
    const parse = (n) => { try { return JSON.parse(b.dataset[n]); } catch (e) { return null; } };
    return {
        tracks: parse('tracks') || [],
        environment: parse('environment') || {},
        brightness: b.dataset.brightness,
        masterIntensity: window.crtRadarScope ? window.crtRadarScope.masterIntensity : null,
    };
}"""


def run() -> int:
    failures: list[str] = []

    def gate(name: str, ok: bool, detail: str = "") -> None:
        line = f"{'PASS' if ok else 'FAIL'}: {name}" + (f" - {detail}" if detail else "")
        print(line.encode("ascii", "replace").decode())
        if not ok:
            failures.append(line)

    with SagePlayer("simulation-sweep") as p:
        p.wait_sim(3)
        p.begin_mission_if_present()
        bridge = lambda: p.page.evaluate(BRIDGE_JS)  # noqa: E731

        # --- 1. Every scenario loads and runs without page errors ----------
        scenario_names = p.page.evaluate(
            "() => { const b = document.querySelector(\"[role='combobox']\");"
            " return b ? 'have-combobox' : 'none'; }"
        )
        options = []
        try:
            p.page.locator("[role='combobox']").first.click(timeout=3000)
            p.page.wait_for_timeout(400)
            options = p.page.evaluate(
                "() => [...document.querySelectorAll(\"[role='option']\")].map(o => o.innerText.trim())"
            )
            p.page.keyboard.press("Escape")
        except Exception as e:  # noqa: BLE001
            gate("scenario list enumerable", False, str(e)[:80])
        gate("scenario list enumerable", len(options) >= 8, f"{len(options)} scenarios")

        err_before = len(p.page_errors)
        for name in options:
            if not p.select_scenario(name):
                continue
            p.wait_sim(6, f"run {name}")
            n_tracks = len(bridge()["tracks"])
            gate(f"scenario runs: {name[:34]}", len(p.page_errors) == err_before,
                 f"{n_tracks} tracks")
        p.snapshot("all-scenarios-cycled")

        # --- back to Demo 1 for the interaction checks --------------------
        p.select_scenario("Demo 1")
        p.click_button("Set simulation speed to half speed")
        p.wait_sim(4)

        # --- 2. Filters actually filter ------------------------------------
        n0 = len(bridge()["tracks"])
        p.click_button("S4 HOSTILE", exact=True)
        p.wait_sim(2)
        n_hostile = len(bridge()["tracks"])
        p.click_button("S1 ALL", exact=True)
        p.wait_sim(2)
        n_all = len(bridge()["tracks"])
        # (n_all can be < n0 if a bomber leaked mid-test - that's the game
        # working, not the filter failing)
        gate("S4 HOSTILE filter hides unclassified tracks",
             n0 > 0 and n_hostile < n0 and n_all > n_hostile,
             f"{n0} -> {n_hostile} -> {n_all}")

        # --- 3. Brightness reaches the renderer -----------------------------
        b0 = bridge()
        p.click_button("DIM", exact=True)
        p.wait_sim(4, "brightness propagation + regen")
        b1 = bridge()
        gate("DIM changes brightness through bridge to renderer",
             b0["brightness"] != b1["brightness"]
             and b1["masterIntensity"] is not None
             and b1["masterIntensity"] < 0.95,
             f"{b0['brightness']} -> {b1['brightness']}, intensity {b1['masterIntensity']}")
        p.click_button("BRIGHT", exact=True)

        # --- 4. HOLD freezes the world --------------------------------------
        p.click_button("Pause simulation. Keyboard shortcut: P key")
        p.wait_sim(1)
        t0 = [t["x"] for t in bridge()["tracks"]]
        p.wait_sim(4, "world should be frozen")
        t1 = [t["x"] for t in bridge()["tracks"]]
        gate("HOLD freezes track motion", t0 == t1)
        p.click_button("Resume simulation")
        p.wait_sim(2)

        def dismiss_debrief():
            """The auto-debrief (a real feature) can pop mid-sweep and block
            clicks; dismiss it before the next interaction."""
            if "MISSION DEBRIEF" in p.body_text().upper():
                p.click_button("CONTINUE", exact=True)
                p.wait_sim(1.5)
                p.click_button("Resume simulation")
                p.wait_sim(1)

        # --- 5. Evidence round trips: height + crosstell --------------------
        dismiss_debrief()
        p.press("d", "arm light gun")
        p.click_track(index=0)
        p.wait_sim(4, "light gun repaint")
        if "CLASSIFY TRACK" in p.body_text():
            p.click_by_id("classify-height-btn")
            p.click_by_id("classify-crosstell-btn")
            p.wait_sim(32, "height (8-14 SIM s at 0.5x) and crosstell round trips")
            tr = next((t for t in bridge()["tracks"] if t.get("selected")), None) \
                or (bridge()["tracks"] or [None])[0]
            gate("height request resolves",
                 tr is not None and tr.get("height_status") == "known",
                 f"height_status={tr and tr.get('height_status')}")
            gate("crosstell resolves",
                 tr is not None and tr.get("crosstell_status") in ("plan_on_file", "no_plan"),
                 f"crosstell_status={tr and tr.get('crosstell_status')}")
            p.snapshot("evidence-resolved")
            p.click_by_id("classify-unknown-btn")
        else:
            gate("height request resolves", False, "classification panel never opened")
            gate("crosstell resolves", False, "classification panel never opened")

        # --- 6. Weather and ECM scenarios activate their environments ------
        dismiss_debrief()
        p.select_scenario("Storm Front")
        p.click_button("Set simulation speed to five times speed")
        found_weather = False
        for _ in range(10):
            p.wait_sim(5)
            env = bridge()["environment"]
            if env.get("weather_cells"):
                found_weather = True
                break
        gate("Storm Front produces weather cells", found_weather)
        p.snapshot("storm-front-weather")

        dismiss_debrief()
        p.select_scenario("ECM Corridor")
        # Half speed: the jammer RIDES carrier K901 and dies with it - at the
        # 5x left over from the weather gate, the carrier crosses a bomb
        # release line before the first poll and the jam window vanishes
        p.click_button("Set simulation speed to half speed")
        found_jam = False
        for _ in range(20):
            p.wait_sim(2)
            env = bridge()["environment"]
            if env.get("jammers"):
                found_jam = True
                break
        gate("ECM Corridor produces jammers", found_jam)
        p.snapshot("ecm-jammers")

        # --- 7. Debrief REPLAY restarts cleanly ------------------------------
        dismiss_debrief()
        p.click_button("End the current scenario and open the mission debrief")
        p.wait_sim(2)
        gate("debrief opens from END EXERCISE", "MISSION DEBRIEF" in p.body_text().upper())
        p.click_button("REPLAY SCENARIO")
        p.wait_sim(3)
        body = p.body_text().upper()
        gate("REPLAY closes debrief and restarts",
             "MISSION DEBRIEF" not in body and len(bridge()["tracks"]) > 0)
        p.snapshot("after-replay")

        gate("no page JS errors across the sweep", len(p.page_errors) == 0,
             f"{len(p.page_errors)} errors")
        for f in failures:
            p.log.finding("critical", f)

    print(f"\n{len(failures)} sweep gate(s) failed" if failures else "\nSWEEP: ALL GATES PASSED")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(run())
