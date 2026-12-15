# SAGE • Direction Center

[Play Radar Watch](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html) for a continuous shift with moving flight reports, crew transfers and real-time deadlines. Its [operator guide](RADAR_WATCH.md) covers the two displays, camera team and daily challenge. This page covers the separate turn-based campaign.

## Exercise North Star

[Take the radar console](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/?desk=radar) · [Manage the center](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/) · [Computer desk](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/?desk=computer) · [Field guide](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/?read=manual)

Boston, 1963. During Exercise North Star, the captain needs one account of the airspace. The airline and the exercise office have both used flight number 42. The same number comes back hours later. Will the original paperwork still tell you what you need to know?

## Your first fifteen minutes

1. Find **B 42** on the middle row of a group on the glass. Tap the cross or its label with the light pen. **Boston** isolates its reports. **Report list** shows the same data as text.
2. Choose **Open file**. Weigh the statements and tell command what the paperwork supports. Selecting the wrong report is free. Filing an unsupported conclusion costs the first-pass merit, with a chance to correct it.
3. Decide where to send a clean brief. **Board** frees two Display units. **Log** frees one Command unit now and one Computer unit on the next turn of this watch. A correction frees one Display unit.
4. Check the crew chief’s proposed signatures, delays and duty computer. **Run 15 min** accepts that roster and moves to the next briefing. **Manage floors myself** lets you change the plan. The game waits while you think.

## Working the watch

The three rows give a report ID, the issuing desk and flight number, and the four-digit filing time. Boston, North and East use B, N and E. Each briefing has four replay frames. Use 01–04 to compare a revision, hold the tape or select the exact page a witness saw. Marking a report on a frame-specific assignment freezes the tape. Choose **2 ×** to enlarge a marked report and **Center** below it to restore the full view.

Two callbacks are available per watch. A conflicting account can stay open. Doing so costs one unit of follow-up work at the affected desk. A callback can resolve a dispute in either direction. Use the new information to earn a second merit on that brief. A call about an already settled matter still spends a call. The callback and your first filing attempt survive a reload.

Open **Watch board** for findings, staff offers, deadlines, computer heat and scheduled events. **Line 2** lights when another department has an offer. These agreements use their own line and leave your callbacks intact.

| Watch | Turns | Work orders | One star | Two stars |
| --- | ---: | ---: | ---: | ---: |
| First watch | 6 | 7 | 10 merit | 5 clean briefs |
| The second machine | 8 | 10 | 13 merit | 7 clean briefs |
| Midnight watch | 9 | 13 | 18 merit | 8 clean briefs |

Each star requires the previous one. Two disputes settled on the first submission earn the third star and an extra relief call for the following watch. The full challenge is 23 clean briefs and six resolved disputes. Replay a watch to try a different strategy. A new career reshuffles the flight reports and callback outcomes.

| Key | At the console |
| --- | --- |
| 1–9 | Select or remove a report using its current key number |
| Space | Hold or roll while the glass has focus |
| Left and right | Step through replay frames |
| L | Open or close the watch board |
| ? | Console guide |
| Esc | Close the top panel or return to management |

From the building, **R** opens the radar console and **C** opens the computer desk. They share the same watch. You can run the center manually for a full career, or play from the console and let the crew chief plan the roster.

## Managing the center

- **Order.** Each report travels from Telephone to Computer, then Display and Command. A number on the paper shows work left, a check means that stage is clear. **Move first** gives a report priority this turn. Other reports run in deadline order. Partly finished work carries over.
- **Director action.** You have one per turn. Check a display, connect three pairs on the telephone patchboard, file a computer result, call relief by selecting a room, or file a provisional report once computing is complete. Relief adds two units to one room, twice per watch plus any distinction bonus. A failed check costs your action. The crew can complete a job without your help.
- **Calls.** Lend another department one unit this turn to get a unit back in each of the next two turns. Read which floor receives it. You can change your answer before advancing the clock. A call leaves your director action available.
- **Computers.** See the current and projected heat of A and B. Moving duty costs a unit for the transfer. Compare uses both halves to check disputed records that finish computing this turn. It also heats both, and does nothing for work already at Display. Watch for scheduled bookings in the next turn.
- **Scoring.** Earn two merit for an on-time signature, one for a late or provisional filing and zero for an unfinished report. Filing early frees the remaining rooms but forfeits the second point. Between watches choose an improvement. Replaying the current watch keeps earlier improvements.
- **Controls.** Use a mouse, touch or Tab and Enter. Press **?** for the field guide and **Escape** to close a panel or open the menu. Press **Space** outside a control to advance. The SAGE insignia returns to the title screen. Saves and personal bests stay in local browser storage.

## Computer desk

The first pay run totals 270, but the ten entries total 275. Step through the program. Compare the addresses lit on the memory panel with the entries on the ticket. Adjust where the read starts, run again and file the result. Copy jobs also have an output address. Tests are free. Filing uses your one director action. A verified job adds two Computer units for the current turn, subject to heat and availability. After filing, you can keep experimenting in practice mode.

The [browser CPU](../game/center/core.js) implements five instructions from the [repository’s simplified CPU](../an_fsq7_simulator/cpu_core.py). The [array sum and copy examples](../an_fsq7_simulator/sage_programs.py) count down from the length of the list to one, skipping the first entry at their original base addresses. This is the puzzle. The [trace check](../tests/night-shift/check_cpu.py) compares instruction words, addresses, registers and result memory after every step in four runs. That verifies agreement with the Python examples. Physical AN/FSQ-7 instruction fidelity is outside the scope of this desk.

## History and fiction

[SAGE was a North American air defense network](https://www.ibm.com/history/sage). The challenge of keeping people at many desks looking at a shared picture inspired the game. The [Computer History Museum’s floor model](https://www.computerhistory.org/revolution/story/122), [operator photograph](https://www.computerhistory.org/revolution/real-time-computing/6/120/506) and [MIT Lincoln Laboratory history](https://www.ll.mit.edu/about/history/sage-semi-automatic-ground-environment-air-defense-system) informed the presentation.

The round hood, keyed controls and stencil characters draw from period equipment. The [repository’s display audit](SCOPE_FIDELITY_AUDIT.md) informed the brief violet flash, persistent amber lettering and staggered redraw. The 2.6-second replay rhythm, character sizes and mobile layout serve readability. The game uses prewritten exercise reports on an illustrative chart. It simulates the decisions of a fictional watch team. The labels, messages, briefing rules, workloads, deadlines, heat scale and seven-person starting crew are inventions. The [intercom voices](../game/center/audio/CREDITS.txt) are synthesized performances.

## Local checks

Serve the entire static site from the repository root. No bundler or API keys are needed.

```sh
uv run python -m http.server 8763 --directory game --bind 127.0.0.1
```

Open [the title screen](http://127.0.0.1:8763/) or [the center](http://127.0.0.1:8763/center/). In a second terminal use Node.js 22 or newer and the project's Playwright environment.

```sh
node --test tests/night-shift/center.test.mjs tests/night-shift/engine.test.mjs tests/night-shift/reels.test.mjs tests/night-shift/core.test.mjs
uv run python tests/night-shift/check_cpu.py
uv run python tests/night-shift/radar_smoke.py
uv run python tests/night-shift/computer_smoke.py
uv run python tests/night-shift/center_smoke.py
uv run python tests/night-shift/browser_smoke.py http://127.0.0.1:8763/night-shift.html
```

The scripts use Chrome by default. For bundled Chromium run `uv run playwright install chromium` and pass `--channel chromium`. The radar check plays all 23 briefs using visible cues, verifies callback decisions and restores a saved career. The computer check covers the first batch, practice, capacity and save timing. The center check plays the full career via visible controls, reloads the save and checks a phone viewport with touch emulation. The game model in `game/center/model.js` projects and advances the same rules. The browser stores a replay of the player's decisions, so check save compatibility when changing those rules.

## Publishing

GitHub Pages serves the root of `gh-pages`, a split of `game/` on main. The only published content is the static site. After committing and pushing the tested changes to main, run `git subtree push --prefix game origin gh-pages` from an up-to-date checkout. Wait for the Pages build to complete, then run the four browser checks against the live site.

```sh
uv run python tests/night-shift/radar_smoke.py "https://eric-rolph.github.io/an-fsq7-sage-simulator/center/?desk=radar"
uv run python tests/night-shift/computer_smoke.py https://eric-rolph.github.io/an-fsq7-sage-simulator/center/
uv run python tests/night-shift/center_smoke.py https://eric-rolph.github.io/an-fsq7-sage-simulator/center/
uv run python tests/night-shift/browser_smoke.py https://eric-rolph.github.io/an-fsq7-sage-simulator/night-shift.html
```
