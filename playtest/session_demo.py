"""A full scripted play session: play the game the way the docs say to.

Follows the on-screen operator workflow (DETECT -> INSPECT -> DESIGNATE ->
ASSIGN INTERCEPT -> CONFIRM) and the QUICKSTART instructions, recording
every place the game fights back, confuses, or breaks.
"""
from __future__ import annotations

from playtest.player import SagePlayer


def run() -> None:
    with SagePlayer("demo-playthrough") as p:
        # --- arrival: what does a brand-new player see? -------------------
        p.wait_sim(2, "let page settle")
        p.check_connection()
        p.snapshot("landing", "first impression, top of page")
        p.log.note("OBSERVE", "buttons on page: " + ", ".join(p.button_names()[:40]))
        state = p.scope_state()
        p.log.note("OBSERVE", f"scope tracks at start: {state.get('tracks')}")

        # --- step 1: arm the light gun (the D key, per on-screen text) ----
        p.press("d", "arm light gun")
        p.snapshot("lightgun-armed", "after pressing D")

        # --- step 2: click each track, try to inspect ----------------------
        for i in range(3):
            t = p.click_track(index=i)
            p.snapshot(f"track-{i}-selected", f"clicked track {t['id'] if t else '?'}")
            p.log.note("OBSERVE", "system messages:\n" + p.system_messages())

        # --- step 3: classify / designate ----------------------------------
        clicked_hostile = p.click_button("HOSTILE")
        p.snapshot("after-classify-hostile", f"clicked HOSTILE={clicked_hostile}")

        # --- step 4: assign an interceptor ----------------------------------
        for name in ("ASSIGN TO TARGET", "LAUNCH INTERCEPT", "CONFIRM"):
            p.click_button(name)
        p.snapshot("after-intercept-attempt", "tried assign/launch/confirm chain")
        st = p.scope_state()
        p.log.note("OBSERVE", f"interceptors now: {st.get('interceptors')}")

        # --- let the sim run at max speed, see if anything ever happens ----
        p.click_button("Set simulation speed to five times speed")
        p.wait_sim(20, "watch world evolve at 5x")
        p.snapshot("after-5x-run", "did intercepts resolve? did bombers arrive?")
        st = p.scope_state()
        p.log.note("OBSERVE", f"tracks after 5x run: {st.get('tracks')}")
        p.log.note("OBSERVE", f"interceptors after 5x run: {st.get('interceptors')}")
        p.log.note("OBSERVE", "system messages:\n" + p.system_messages())

        # --- end scenario, get the debrief ----------------------------------
        p.click_button("End the current scenario and open the mission debrief")
        p.wait_sim(2)
        p.snapshot("debrief", "the scoring screen")
        p.log.note("OBSERVE", "debrief text:\n" + p.body_text()[:3000])

        # --- try a harder scenario with time pressure ------------------------
        if p.select_scenario("Storm Front"):
            p.wait_sim(3)
            p.snapshot("storm-front", "scenario 8 with weather")
            p.press("d", "arm light gun again")
            p.click_track(index=0)
            p.snapshot("storm-track-selected")
        p.check_connection()

    print("done")


if __name__ == "__main__":
    run()
