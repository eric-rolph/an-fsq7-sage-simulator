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

The scenario loads and runs automatically. Read the **MISSION BRIEFING**
panel (left column) — it states your objectives before you start.

The operator's cycle, same as the real one in 1958:

1. **DETECT** — Watch the scope. Contacts appear with their tabular data
   blocks (track ID, altitude/speed code, classification, heading).
2. **SELECT** — Press **D** (or click **ARM LIGHT GUN**), then click a
   contact on the scope. The cursor becomes a crosshair while armed. A
   pulsing ring marks your selected track.
3. **IDENTIFY** — The classification panel opens for any track you haven't
   identified. Judge it: speed, altitude, heading, origin. Call it
   **HOSTILE**, **FRIENDLY**, or **UNKNOWN**. Identification is *your* job —
   the computer only correlates radar returns into stable tracks.
   Misidentify a friendly as hostile and shoot it down, and you'll answer
   for it in the debrief.
4. **COMMIT** — For a declared hostile, click **LAUNCH INTERCEPT**. The best
   available interceptor scrambles (F-106 / F-102 / F-89, each with real
   speed, fuel, and weapons differences), flies out, engages, and either
   splashes the target or misses and re-engages. Interceptors return to
   base to refuel and rearm — you have a finite force.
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
| Click on scope | Select track (light gun must be armed) |
| **P** | Pause / resume |
| 0.5x / 1x / 2x / 5x | Simulation speed |
| S1–S13 buttons | Category filters (show only hostile/friendly/altitude bands...) |
| S20–S24 buttons | Display overlays (flight paths, intercept vectors, coastlines) |
| OFF-CENTERING grid | Zoom into a sector (row + column + magnification) |
| END EXERCISE | Score the scenario and open the debrief |

## Scenarios

Pick from the SCENARIO SELECTOR (top left). They escalate:

- **Demo 1–3**: small raids to learn the cycle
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
