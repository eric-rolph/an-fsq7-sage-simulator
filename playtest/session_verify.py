"""Verification play session: asserts the core kill chain actually works.

This is the pass/fail gate for the rebuild. It plays like a human and checks:
  1. The world is ALIVE - tracks move between observations.
  2. The light gun works - arming + clicking a track selects it server-side.
  3. Selection has consequences - the classification panel opens.
  4. Classification works - HOSTILE classification sticks to the track.
  5. Interception works - an interceptor can be assigned, flies out, and
     the engagement resolves (SPLASH or MISS), visible in system messages.

Exits nonzero if any gate fails, so it can run in CI.
"""
from __future__ import annotations

import sys

from playtest.player import SagePlayer


def run() -> int:
    failures: list[str] = []

    def gate(name: str, ok: bool, detail: str = "") -> None:
        line = f"{'PASS' if ok else 'FAIL'}: {name}" + (f" - {detail}" if detail else "")
        # Windows cp1252 console chokes on arrows/checkmarks from page text
        print(line.encode("ascii", "replace").decode())
        if not ok:
            failures.append(line)

    with SagePlayer("verify-core-loop") as p:
        p.wait_sim(3, "let page settle and sim start")
        # The briefing overlay can render a beat late on a cold server
        for _ in range(3):
            p.begin_mission_if_present()
            if "BEGIN" not in p.body_text():
                break
            p.wait_sim(1.5)
        p.check_connection()

        # Gate 1: world is alive ------------------------------------------
        s0 = p.scope_state()
        p.wait_sim(6, "watch for movement")
        s1 = p.scope_state()
        moved = False
        t0 = {t["id"]: t for t in s0.get("tracks", [])}
        for t in s1.get("tracks", []):
            old = t0.get(t["id"])
            if old and (abs(t["x"] - old["x"]) > 1e-4 or abs(t["y"] - old["y"]) > 1e-4):
                moved = True
        gate("tracks move over time", moved,
             f"{len(s1.get('tracks', []))} tracks observed")

        # Luminance floor: the scope must be VISIBLY alive (guards against
        # brightness/phosphor regressions that leave a black box)
        lit = p.page.evaluate("""() => {
            const c = document.getElementById('radar-scope-canvas');
            if (!c) return -1;
            const ctx = c.getContext('2d');
            const d = ctx.getImageData(0, 0, c.width, c.height).data;
            let lit = 0;
            for (let i = 0; i < d.length; i += 40) {
                if (d[i] > 40 || d[i + 1] > 40) lit++;
            }
            return lit;
        }""")
        gate("scope is visibly lit (luminance floor)", lit > 300,
             f"{lit} sampled lit pixels")
        p.snapshot("world-alive")

        # Slow the world down while we work identification - the bomber does
        # not wait, and at 1x it reaches Chicago during a scripted IFF wait.
        p.click_button("Set simulation speed to half speed")

        # Gate 2+3: light gun selects, classification panel opens ----------
        p.press("d", "arm light gun")
        p.wait_sim(1.5)
        armed = (p.scope_state().get("server") or {}).get("lightgun_armed")
        p.log.note("OBSERVE", f"after pressing D: server lightgun_armed={armed}")
        if not armed:
            p.log.finding("major", "pressing D did not arm the light gun server-side")
            p.click_button("ARM LIGHT GUN")
            p.wait_sim(1.5)
            armed = (p.scope_state().get("server") or {}).get("lightgun_armed")
            p.log.note("OBSERVE", f"after ARM button click: server lightgun_armed={armed}")
        gate("light gun can be armed (D key or ARM button)", bool(armed))
        target = p.click_track(index=0)
        # The light gun resolves at the next display regeneration (up to 2.6s
        # - authentic photomultiplier behavior), plus a server round trip
        p.wait_sim(4, "await light-gun repaint capture")
        body = p.body_text()
        sel = p.scope_state()
        server = sel.get("server") or {}
        gate("light gun click selects track SERVER-side",
             bool(target) and server.get("selected_track") == target["id"],
             f"clicked {target['id'] if target else None}, server selected_track={server.get('selected_track')!r}")
        classify_open = "CLASSIFY TRACK" in body
        gate("classification panel opens on selecting uncorrelated track", classify_open)
        p.snapshot("after-lightgun-select")

        # Gate 4a: IFF interrogation resolves with evidence ------------------
        if classify_open:
            p.click_by_id("classify-iff-btn")
            # 3-5 SIM seconds; at 0.5x world speed that's up to ~11 real seconds
            p.wait_sim(13, "IFF round trip at half speed")
            st = p.scope_state()
            server_tracks = (st.get("server") or {}).get("tracks") or []
            tgt = next((t for t in server_tracks if t["id"] == target["id"]), None)
            iff = tgt.get("iff_status") if tgt else None
            gate("IFF challenge resolves to evidence",
                 iff in ("valid", "invalid", "no_response", "denied_jamming"),
                 f"iff_status={iff!r}")
        else:
            gate("IFF challenge resolves to evidence", False, "panel never opened")

        # Gate 4: classify hostile -----------------------------------------
        if classify_open:
            p.click_by_id("classify-hostile-btn")
            p.wait_sim(1.5)
            s2 = p.scope_state()
            server_tracks = (s2.get("server") or {}).get("tracks") or []
            tgt = next((t for t in server_tracks if t["id"] == target["id"]), None)
            gate("HOSTILE classification sticks to the track",
                 tgt is not None and tgt.get("track_type") == "hostile",
                 f"track now: {tgt and {k: tgt[k] for k in ('id', 'track_type')}}")
            p.snapshot("after-classify")
        else:
            gate("HOSTILE classification sticks to the track", False, "panel never opened")

        # Gate 5: assign interceptor and see the engagement -----------------
        assigned = False
        for name in ("LAUNCH INTERCEPT", "ASSIGN TO TARGET", "ASSIGN INTERCEPT"):
            if p.click_button(name):
                assigned = True
                break
        p.wait_sim(4, "scramble round trip")
        st = p.scope_state()
        moving_int = [i for i in st.get("interceptors", [])
                      if i.get("assigned_target_id") or i.get("status") not in ("READY", "REFUELING")]
        gate("an interceptor can be assigned/launched", assigned and bool(moving_int),
             f"interceptors: {st.get('interceptors')}")
        p.snapshot("interceptor-out")

        # Let the engagement play out at speed. Read the message log from the
        # data bridge (server truth), polling until resolution or timeout.
        p.click_button("Set simulation speed to five times speed")
        splash = False
        for _ in range(12):
            p.wait_sim(5, "engagement at 5x")
            msgs = p.page.evaluate(
                "() => JSON.parse(document.getElementById('sage-data-bridge')"
                ".dataset.messages || '[]').map(m => m.message).join('|')"
            )
            if "SPLASH" in msgs or "DEFENSE FAILED" in msgs:
                splash = True
                break
        gate("engagement resolves (SPLASH or DEFENSE FAILED in message log)", splash,
             msgs[-200:] if msgs else "no messages")
        p.snapshot("after-engagement")

        # Gate 7: a scored debrief appears (auto on raid-resolved, or via
        # END EXERCISE as fallback) and carries the historical interstitial
        body = p.body_text()
        if "MISSION DEBRIEF" not in body.upper():
            p.click_button("End the current scenario and open the mission debrief")
            p.wait_sim(2)
            body = p.body_text()
        debrief_up = "MISSION DEBRIEF" in body.upper() or "MISSION GRADE" in body.upper()
        gate("a scored debrief appears", debrief_up)
        gate("debrief teaches history (FROM THE RECORD)", "FROM THE RECORD" in body.upper())
        p.snapshot("debrief")

        for f in failures:
            p.log.finding("critical", f)

    print(f"\n{len(failures)} gate(s) failed" if failures else "\nALL GATES PASSED")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(run())
