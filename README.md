# SAGE • Direction Center

Run Boston's Cold War air-defense center in your browser, through the thirteen days of the Cuban Missile Crisis.

**[Play Thirteen Days](https://eric-rolph.github.io/an-fsq7-sage-simulator/)** · [Try the first watch without saving](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html?opening) · [Campaign guide](docs/THIRTEEN_DAYS.md)

| Title art | Live SAGE situation display |
| --- | --- |
| [![Painted title art: an operator points a light pen at a glowing round radar screen while a programmer reads a printout beside tape banks](game/art/center.webp)](https://eric-rolph.github.io/an-fsq7-sage-simulator/) | [![Live OA-1008/FSQ SAGE console showing Track 47 over the Gulf of Maine and the Boston Air Defense Sector watch briefing](docs/console.jpg)](https://eric-rolph.github.io/an-fsq7-sage-simulator/) |

Midnight, October 16, 1962. NORAD is watching for a possible Soviet air attack. You run Boston’s SAGE center. Several radars see the same unidentified aircraft. Your situation display shows it once, under the number 47. Pick the diamond with the light gun and look to the small digital display for Identification’s reply.

SAGE (Semi-Automatic Ground Environment) was the real air-defense network that ran on the AN/FSQ-7, a huge vacuum-tube computer. The tracks, incidents and conversations in the games are fictional.

## Choose a game

These all run in the browser. There is nothing to install, and progress stays in that browser.

| I want | Play |
| --- | --- |
| The full campaign | [Thirteen Days](https://eric-rolph.github.io/an-fsq7-sage-simulator/) |
| A first look that leaves my save alone | [The first watch](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html?opening) |
| One tense incident, also without saving | [Track 59](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html?opening&59) |
| A shorter game | [Three nights](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html?short) or [today's watch](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html?daily) ([guide](docs/AIR_DEFENSE_WATCH.md)) |
| Turn-based play | [Exercise North Star](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/?desk=radar) |
| Rescue flights instead of air defense | [Night Shift](https://eric-rolph.github.io/an-fsq7-sage-simulator/night-shift.html) |

The repository also holds the [original Python simulator](#original-anfsq-7-sage-computer-simulator), which you run on your own computer.

## Thirteen Days

Work a SAGE console and direct the sector watch through the crisis. Select symbols on the glass, correct disputed identities, keep track of who has accepted a handover and send Division a count of the unknowns. The 312-hour clock carries the picture, three crews and two computers across 39 shifts.

- **On the first watch,** bring up the flight names with the left **ID** switch and clear the borrowed name. The region gets the correction automatically.
- **When Boston loses 59,** two returns fall inside one aiming circle. Switch on **RD**, set the column and row from the small tube and expand the plot. Which return fits the last few radar dots? The wrong pick uses up 48 seconds for both pilots. Decide whether to send one for a closer look with the time left. In the Track 59 preview, **Fly again** shows you what another two minutes in the air buys. The previous flight paths stay on the glass.
- **From the Command desk,** set standing orders and decide when the chief should interrupt you. On October 22, as Kennedy addresses the country, the evening crew needs relief and Division wants a fresh count. Take the scope yourself to free an operator, or leave the work to the crew and live with the report they send.
- **Each day,** check your screen against another desk’s. A flight the next center took over can come back to Boston. If you need more operators, call the next crew in early. They’ll carry that fatigue into their own watch.

| Key | What it does |
| --- | --- |
| **Space** | Pause or run the clock, once the opening is over |
| **N** | Go to the next stop |
| **I** | Open the track index |
| **D** | Open the Command desk |
| **Esc** | Open the watch menu |

The [guide](docs/THIRTEEN_DAYS.md) covers every desk and separates the historical setting from the fictional console cases. The [Boston watch book](docs/CRISIS_STORY.md) follows the crews through the thirteen days. The [console drawing and design review](docs/SITUATION_DISPLAY.md) lists the working controls and the limits of the simulation.

## Exercise North Star

[Play the turn-based campaign](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/?desk=radar) · [Manage the center](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/) · [Computer desk](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/?desk=computer) · [Field guide](docs/DIRECTION_CENTER.md)

The captain wants Flight 42 on the board, and the exercise office has used that number too.

Use the light pen on a round CRT, compare replay frames and decide what the evidence supports. With only two callbacks each watch, you have to choose which disputes to settle. Leave the roster to the crew chief or take over all four floors, step through a computer program and work the switchboard. Your actions at every desk affect the same watch.

Direction Center is a fictional training simulation inspired by the people and computing rooms of SAGE. The [historical notes](docs/DIRECTION_CENTER.md#history-and-fiction) explain what the game compresses for play.

## Night Shift

[Play the civil rescue game](https://eric-rolph.github.io/an-fsq7-sage-simulator/night-shift.html) · [Controls and development](docs/NIGHT_SHIFT.md)

Draw routes around moving storms, keep flights apart and decide when to divert. Play six story shifts, a daily challenge or **Overtime**.

[Night Shift ATC](https://eric-rolph.github.io/night-shift-atc/) is a separate, standalone period air traffic control game.

## Earlier versions

Older campaigns are still playable, and each keeps its own save.

| Game | Guide |
| --- | --- |
| [Previous air picture](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html?picture=1) | [Thirteen Days, controls and saves](docs/THIRTEEN_DAYS.md#controls-and-saves) |
| [Earlier continuous campaign](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html?archive) | [Archived watch](docs/ARCHIVED_WATCH.md) |
| [Evening campaign](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html?evenings) | [Evenings](docs/EVENINGS.md) |
| [Radar Watch, the film game](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/film.html) | [Radar Watch](docs/RADAR_WATCH.md) |
| [Dispatch Desk](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/dispatch.html), with telephone disputes and the evening edition | [Dispatch Desk](docs/LIVE_WATCH.md) |

## Original AN/FSQ-7 SAGE Computer Simulator

This is a separate Python app. You are a weapons director in Boston in 1959, at a P14 phosphor scope that flashes violet and fades to orange. Find the bombers, work out who is who and scramble fighters before a raid reaches a city.

You need Python 3.10 or later and [uv](https://docs.astral.sh/uv/getting-started/installation/).

```sh
git clone https://github.com/eric-rolph/an-fsq7-sage-simulator.git
cd an-fsq7-sage-simulator
uv sync
uv run reflex run
```

Open http://localhost:3000, read the briefing and choose **BEGIN**. Then work each contact in this order:

1. **Detect.** Watch the scope or the Active Tracks list.
2. **Hook.** Click the contact.
3. **Identify.** Check its radio transponder with **I**, its height with **E** and its flight plan with **C**. Then call it hostile (**H**), friendly (**F**) or unknown (**U**).
4. **Scramble.** Press **A** for a hostile, or pick a ready fighter from the list.
5. **Intercept.** The fighter flies out and engages. Shooting down a friendly costs you more points than losing a city.

There are ten scenarios, from three inbound aircraft to a raid hidden by a storm and jamming. Each ends in a graded debrief. The [player's guide](docs/USER_GUIDE.md) covers the console buttons, the scenarios, scoring and troubleshooting. [Quick start](QUICKSTART.md) is the short version.

**What isn't real:** the System Inspector (**Shift+I**) shows made-up register values for atmosphere. The processor and magnetic-drum models are separate Python code that isn't connected to the page yet.

## The real machine

The AN/FSQ-7 ran from 1958 to 1983. It took in radar data over phone lines, tracked aircraft as they flew and let operators point at the screen, years before the mouse. [History](docs/HISTORY.md) covers how SAGE was built and used, and what was [unusual about its hardware](docs/HISTORY.md#unusual-hardware). [Design](docs/DESIGN.md) lists the machine's size, memory and power.

## Development

| Folder | What is in it |
| --- | --- |
| `game/` | The browser games. Plain HTML, CSS and JavaScript with no build step |
| `an_fsq7_simulator/` | The Python simulator, built with [Reflex](https://reflex.dev) |
| `assets/` | The simulator's scope, sound and keyboard scripts |
| `tests/` | Tests for both. The browser games' tests are in `tests/night-shift/` |

Serve the browser games at http://127.0.0.1:8763/:

```sh
uv run python -m http.server 8763 --directory game --bind 127.0.0.1
```

Run the simulator's tests:

```sh
uv run pytest
```

This skips `tests/browser`, which needs a running server and [Playwright](docs/PLAYWRIGHT_SETUP.md). For the games, see [local checks](docs/DIRECTION_CENTER.md#local-checks) and [publishing to GitHub Pages](docs/DIRECTION_CENTER.md#publishing).

| I want to | Read |
| --- | --- |
| Contribute a change | [Contributing](CONTRIBUTING.md) and [development patterns](agents.md) |
| Understand the simulator's code | [Architecture](docs/ARCHITECTURE.md), [design](docs/DESIGN.md) and [components](an_fsq7_simulator/components_v2/README.md) |
| Learn how the CPU model works | [Indexed addressing](docs/INDEXED_ADDRESSING.md) |
| Follow the visual and sound design | [UI patterns](docs/UI_DESIGN_PATTERNS.md) and [sound](docs/SOUND_EFFECTS_GUIDE.md) |
| Find something to work on | [Roadmap](docs/ROADMAP.md) |
| See what changed | [Changelog](CHANGELOG.md), [project status, November 2025](docs/PROJECT_STATUS.md) and [older notes](docs/archive/) |

## License and credits

The project is available under the [MIT License](LICENSE). The typefaces in `game/fonts/` have their own open licenses, included beside them. The games' voices are [synthesized performances](docs/WATCH_VOICES.md).

- Inspired by the thousands who worked on SAGE: engineers, operators and maintainers.
- Thanks to the Computer History Museum for preserving SAGE documentation.
- The CRT effects were inspired by vintage computing enthusiasts.
- The CPU implementation follows SAGE Programming Manual Chapter 12.

This is a simulation for educational and entertainment purposes. It does not represent classified military systems or current air defense technology.
