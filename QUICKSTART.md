# Quick Start Guide

You are a weapons director at a SAGE Direction Center. Hostile bombers are
inbound toward the cities marked on your scope. Find them, identify them, and
scramble interceptors before they get through. A hostile that reaches a city
has beaten you.

## Installation (5 minutes)

### Prerequisites
- Python 3.10 or higher
- Internet connection for downloading packages

### Steps (uv — recommended)

1. **Open a terminal in the project directory**

2. **Install dependencies and run** ([install uv](https://docs.astral.sh/uv/getting-started/installation/) first if needed)
   ```bash
   uv sync
   uv run reflex run
   ```

3. **Open your browser** at http://localhost:3000

### Steps (pip alternative)

```bash
pip install -r requirements.txt
reflex run
```

## How to Play

Read the **MISSION BRIEFING** that opens first. It states your objectives.
The clock starts when you choose **BEGIN**.

The operator's cycle, same as the real one in 1958:

1. **DETECT** — Watch the scope. Contacts appear with their tabular data
   blocks (track ID, altitude/speed code, classification, heading).
2. **SELECT** — Click a contact on the scope or in the **ACTIVE TRACKS**
   list. The light gun arms itself, or press **D** first. The cursor becomes
   a crosshair while armed. A pulsing ring marks your selected track.
3. **IDENTIFY** — The tactical console on the right shows the track. Check
   its transponder (**I**), height (**E**) and flight plan (**C**). Judge it:
   speed, altitude, heading, origin. Call it
   **HOSTILE**, **FRIENDLY**, or **UNKNOWN**. Identification is *your* job —
   the computer only correlates radar returns into stable tracks.
   Misidentify a friendly as hostile and shoot it down, and you'll answer
   for it in the debrief.
4. **COMMIT** — For a declared hostile, click **LAUNCH INTERCEPT**. The best
   available interceptor scrambles (F-101B / F-102A / F-89J, each with its own
   speed and weapons), flies out, engages, and either
   splashes the target or misses and re-engages. You have three fighters.
   In the current version each flies once per scenario.
5. **WATCH THE CLOCK** — Bombers keep flying while you deliberate. The
   defended cities (BOS, NYC, PHL, DC, CHI, CLE, BUF, DET) are marked on
   the scope. `DEFENSE FAILED` in the message log means one got through.

End the exercise with **END EXERCISE** (or let the engagement window expire
in timed scenarios) to get your scored debrief: identification accuracy,
intercept results, cities lost, friendly-fire incidents.

## Controls Reference

| Control | Effect |
|---|---|
| **D** | Arm/disarm the light gun |
| Click on scope | Select track (this also arms the light gun) |
| **I** / **E** / **C** | Challenge IFF / request height / check flight plan |
| **H** / **F** / **U** | Classify hostile / friendly / unknown |
| **A** | Launch intercept |
| **P** or **Space** | Pause / resume |
| 0.5x / 1x / 2x / 5x | Simulation speed |
| S1–S13 buttons | Category filters (show only hostile/friendly/altitude bands...) |
| S24 button | Coastlines on or off |
| OFF-CENTERING grid | Zoom into a sector (row + column + magnification) |
| END EXERCISE | Score the scenario and open the debrief |

## Scenarios

Pick from the menu at the top left. They escalate:

- **Demo 1–4**: small raids and patrols to learn the cycle
- **Scenarios 5–7**: ambiguous tracks, failing tubes, a saturation raid
- **Scenario 8 — Storm Front**: weather clutter obscures returns
- **Scenario 9 — ECM Corridor**: jamming denies IFF and degrades tracks
- **Scenario 10 — Combined Arms**: everything at once, against the clock

## Troubleshooting

- **Port 3000 in use**: `reflex run --frontend-port 3005`
- **App won't start**: check `python --version` (3.10+), then
  `uv sync --reinstall`
- **Playtest harness** (scripted player + screenshots):
  `python -m playtest.session_verify` with the dev server running

## Learn More

- `docs/HISTORY.md` — what SAGE was and why it mattered
- `docs/EVALUATION_2026-07.md` — design evaluation and redesign blueprint
- `docs/USER_GUIDE.md` — full manual
