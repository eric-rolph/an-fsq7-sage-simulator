# Night Shift

[Play on GitHub Pages](https://eric-rolph.github.io/an-fsq7-sage-simulator/night-shift.html)

Night Shift imagines a civilian rescue watch in a 1963 SAGE computer room. Flight times, geography, fuel and separation are fictional game rules. The original Reflex simulator still has its own app, documentation and tests.

## First watch

Choose **Start shift**. The first flight is already selected. Tap Boston (BOS) to send Ocean 17 there. The next crew needs a path around a storm. Tap a clear point north of the cloud, then Bangor (BGR). You can also drag a path from an aircraft to a runway. Planning a turn slows the clock to quarter speed.

- Tap the plane, its callsign or its strip to change the route. Set the entire replacement path before choosing the new destination. An X predicts a close pass. A newly detected crossing briefly slows the clock.
- Storms multiply fuel burn by 4.5. A close pass costs each flight four seconds of fuel. Runways usually need four seconds to clear. Aircraft waiting to land continue burning fuel.
- Flight strips show remaining fuel in seconds. The airport keys show estimated time to land, or a warning. Another arrival can still take the field first.
- The header keeps both objectives visible. A safe diversion counts towards the rescue goal. Only the requested field counts towards the second goal.
- Earn one star for meeting both goals, two for also saving everyone, three for also avoiding incidents and landing every flight at its requested field. The daily challenge permits clean diversions for the third star. It changes at midnight UTC.
- Requested landings earn 500 points, diversions 200. Remaining fuel is worth up to 200. Clean consecutive requested landings earn a bonus increasing by 50 each time, capped at 250.
- In **Shift select → Overtime**, waves get busier. You have a shared budget of two losses. A third loss or a missed requested-field goal ends the run at the wave report. After each success, choose extra fuel, a faster runway turnaround or double clean points without rewind for the next wave.

### Keys

| Keys | Action |
| --- | --- |
| 1–9 | Select a flight by strip position |
| Arrows, then Enter | Move and place a turn. Hold Shift for finer control. |
| J, B, G, Y | Send to New York, Boston, Bangor, Halifax |
| Backspace, Esc | Undo a turn, clear the plot or pause |
| R | Rewind up to eight seconds, twice per shift |
| X, Space | Toggle double speed, pause or resume |
| M, F, ? | Sound, full screen, handbook |

## Run and test

From the repository root, serve the static directory. There is no app server to deploy. The project uses uv for its local Python tooling.

```sh
uv run python -m http.server 8762 --directory game --bind 127.0.0.1
```

Open [the game locally](http://127.0.0.1:8762/night-shift.html). In a second terminal run the JavaScript suite using Node.js 22 or newer, then exercise real controls in Chrome.

```sh
node --test tests/night-shift/engine.test.mjs
uv run python tests/night-shift/browser_smoke.py
```

For Playwright's bundled browser, use `uv run playwright install chromium` followed by `uv run python tests/night-shift/browser_smoke.py --channel chromium`. The browser script also accepts a URL as a positional argument. The six campaign solutions in the engine tests are feasibility checks. They cannot establish player enjoyment or difficulty.

## Release

The game uses only relative URLs, local fonts, two original generated illustrations, a hand-drawn vector coastline and a procedural Web Audio score. No build step, external asset hosts, accounts or analytics. All four typefaces include their open font licenses in `game/fonts/`. Game progress and audio preference use local storage.

GitHub Pages publishes the root of `gh-pages`, a split of the committed `game/` directory. From an up-to-date, tested main checkout, publish a new release with the following commands. Pushing main alone does not redeploy the game.

```sh
git subtree push --prefix game origin gh-pages
uv run python tests/night-shift/browser_smoke.py https://eric-rolph.github.io/an-fsq7-sage-simulator/night-shift.html
```

Wait for the Pages deployment to finish before running the live smoke test. If a different static host is used, give it the contents of `game/` as its document root.
