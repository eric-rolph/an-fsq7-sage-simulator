# Player's guide: the Python simulator

This guide covers the original AN/FSQ-7 simulator, the Python app you run on your own computer. The browser games have their own guides, linked from the [README](../README.md#choose-a-game).

You are a weapons director at Boston's SAGE direction center in 1959. Hostile aircraft are heading for eight defended cities. Find them, identify them and scramble fighters before they get through.

## Start

You need Python 3.10 or later, Git and [uv](https://docs.astral.sh/uv/getting-started/installation/).

```sh
git clone https://github.com/eric-rolph/an-fsq7-sage-simulator.git
cd an-fsq7-sage-simulator
uv sync
uv run reflex run
```

Open http://localhost:3000. The first start takes longer because Reflex has to compile the page. Read the mission briefing and choose **BEGIN**. The clock waits until you do.

`setup.ps1` (Windows) and `setup.sh` (Linux and Mac) are an alternative. They install with `pip` into your current Python environment and start the app.

## Work a contact

1. **Detect.** Contacts appear on the scope and in the **Active Tracks** list. A bare dot with a **?** still needs work. Correlated contacts show a small block of text beside a point, with a line for heading and speed.
2. **Hook.** Click the contact on the scope or in the list. A ring marks your choice. The light gun arms itself when you click. **D** arms it by hand and changes the cursor to a crosshair.
3. **Identify.** Gather evidence before you decide. Each answer takes a few seconds, and the aircraft keeps flying.
4. **Classify.** Call it hostile, friendly or unknown, or choose **IGNORE**.
5. **Scramble.** For a hostile, choose **LAUNCH INTERCEPT**, or **SCRAMBLE** beside a ready fighter.

| Evidence | What it tells you | How far to trust it |
| --- | --- | --- |
| **Challenge IFF** | Whether the aircraft's radio transponder gives a valid friendly code | A friendly can fail to answer. Jamming blocks the check |
| **Height** | Altitude, from a height-finder site | Takes the longest, 8 to 14 seconds |
| **Crosstell** | Whether a flight plan is on file | Some friendlies are off their filed route |

A hostile that reaches a city costs 25 points. Shooting down a friendly costs 35.

## Keys

| Key | What it does |
| --- | --- |
| **D** | Arm or disarm the light gun |
| **I**, **E**, **C** | Challenge IFF, request height, check for a flight plan (Crosstell) |
| **H**, **F**, **U** | Classify as hostile, friendly or unknown |
| **A** | Launch the intercept |
| **P** or **Space** | Hold or resume |
| **1** to **4** | Run at 0.5x, 1x, 2x or 5x speed |
| **Esc** | Close panels and clear the selection |
| **Shift+I** | Open the System Inspector |
| **?** | Open the in-app key list, which shows some keys that aren't connected |

This table follows `assets/sage_keyboard.js`, the script that handles the keys.

## Fighters

| Aircraft | Base | Weapons | Top speed |
| --- | --- | --- | ---: |
| F-101B Voodoo | Otis AFB, Cape Cod | AIM-4 Falcon and AIR-2A Genie | 985 knots |
| F-102A Delta Dagger | Selfridge AFB, Detroit | AIM-4 Falcon | 717 knots |
| F-89J Scorpion | Suffolk County AFB, Long Island | MB-1 Genie | 553 knots |

The Scorpion starts each scenario refueling. Watch its status go from **READY** to **SCRAMBLING**, **AIRBORNE** and **ENGAGING**. A fighter that misses tries again until its weapons run out.

Choose targets carefully. In the current version a fighter stays at **RETURNING** after its mission and never lands to refuel, so each one flies once per scenario.

## Console controls

The left rail holds the console switches. Badges at the top show which are on.

**Category select (S1–S13)** filters the scope. Filters add up, so HOSTILE and FRIENDLY together hide everything.

| Show | Switch |
| --- | --- |
| Everything | S1 ALL |
| One identity | S2 FRIENDLY, S3 UNKNOWN, S4 HOSTILE |
| One type | S5 MISSILE, S6 BOMBER, S7 FIGHTER |
| One height band | S8 under 10,000 ft, S9 from 10,000 to 30,000 ft, S10 over 30,000 ft |
| One kind of movement | S11 INBOUND, S12 OUTBOUND, S13 LOITERING (under 200 knots) |

**Feature select** has S20 FLIGHT PATHS, S21 INTERCEPTS, S23 CALLSIGNS and S24 COASTLINES. Only S24 changes the scope today. Intercept lines, track text and city names are always drawn. There is no S22, because range rings weren't on the real console.

**Off-centering** zooms into one square of a 7 by 7 grid. Pick a row (1–7), a column (A–G) and a magnification (1X, 2X, 4X or 8X). **SHOW GRID** draws the squares.

**Scope brightness** runs from 20% to 100%, with DIM (30%), MED (50%) and BRIGHT (90%).

**Network view** draws 28 radar stations and their coverage, from the DEW Line in the Arctic to ground-controlled intercept sites.

## The scope

The screen imitates the P14 phosphor of the real 19-inch console. The computer repaints the whole picture every 2.6 seconds: a violet flash, then a slow orange fade. Everything on the glass is one color, so read the text and shapes. Fighters are triangles with a dashed line to their target. The lamps and buttons around the glass do use color for status.

## Scenarios

Pick a scenario from the menu in the top bar. The page remembers your best grade for each one in your browser.

| Scenario | What it is about | Time limit |
| --- | --- | --- |
| Demo 1 – Three Inbound | Three aircraft from different directions | None |
| Demo 2 – Mixed Friendly/Unknown | Not every unknown is hostile | None |
| Demo 3 – High Threat Saturation | Several fast threats at once | None |
| Demo 4 – Patrol Route | Mostly routine traffic. Show restraint | None |
| Scenario 5 – Correlation Training | Four ambiguous contacts to judge by hand | None |
| Scenario 6 – Equipment Degradation | Tubes weaken during a raid | None |
| Scenario 7 – Saturated Defense | A large raid and few fighters | 150 seconds |
| Scenario 8 – Storm Front | Rain hides contacts, and a hostile uses it | None |
| Scenario 9 – ECM Corridor | A jammer blocks IFF until you destroy its carrier | 240 seconds |
| Scenario 10 – Combined Arms | Storm and jamming together | 210 seconds |

## Scoring

A mission ends when you choose **END EXERCISE**, when time runs out or when every hostile is accounted for. The debrief then shows your grade, the objectives and what went wrong. You can continue, replay or go to the next scenario.

| Part of the score | Points |
| --- | ---: |
| Contacts you selected, out of all that appeared | up to 30 |
| Identifications you got right | up to 40 |
| Intercepts that succeeded, out of those you launched | up to 30 |
| Each identification made under jamming or heavy rain | +3, up to 15 in total |
| Each city hit | −25 |
| Each friendly shot down | −35 |

An A needs 90, a B 80, a C 70 and a D 60. Each debrief also includes a short true story about SAGE.

## Side panels

- **Mission Orders** repeats the briefing.
- **Vacuum Tube Maintenance** shows 64 tubes. Weak ones turn amber. Click a tube to replace it at once. Weak tubes don't slow the simulation yet.
- **Sound Settings** has volumes for ambient sounds, effects and alerts, four presets (Silent, Subtle, Normal, Immersive), test buttons and mute. The browser generates every sound, so there are no audio files to add. No ambient sound plays at the moment.
- **CPU Trace** stays idle, because no program can be loaded from the page yet. The processor model is described in [Indexed addressing](INDEXED_ADDRESSING.md).
- **System Inspector (Shift+I)** shows registers, memory banks and queues. The queue sizes follow the traffic. The register values are made up.

## Troubleshooting

| Problem | Try this |
| --- | --- |
| Port 3000 is in use | `uv run reflex run --frontend-port 3005`, then open that port |
| The app won't start | Check that `python --version` is 3.10 or later, then run `uv sync --reinstall` |
| Still failing | Stop the app, delete the `.web` folder in the project and start again |
| Blank page or connection error | Wait for compiling to finish, then reload |
| No contacts on the scope | Choose **BEGIN**. Check that the clock isn't on hold, then press S1 to clear the filters |
| Clicking a contact does nothing | Click closer to it. The open browser console (F12) reports each click |
| No sound | Click the page once, because browsers block sound until you do. Then check mute and the volumes |

## Learn more

- [History](HISTORY.md): what SAGE was and why it mattered
- [Architecture](ARCHITECTURE.md): how the simulator is put together
- [Ed Thelen's SAGE documentation](https://ed-thelen.org/SageIntro.html): scanned manuals and first-hand accounts
- [GitHub issues](https://github.com/eric-rolph/an-fsq7-sage-simulator/issues): report a problem or suggest something
