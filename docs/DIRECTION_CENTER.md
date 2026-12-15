# SAGE • Direction Center

[Play on GitHub Pages](https://eric-rolph.github.io/an-fsq7-sage-simulator/) · [Open the field guide](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/?read=manual)

A training exercise occupies several rooms in succession. If you clear one room's backlog, you might overload the next one. You are in charge of the whole building and can also sit down to do one job yourself each turn.

## Your first fifteen minutes

1. Select **Console trial**. It needs three units of display work. Two of those are for checking a disputed card.
2. Try **Light pen**. Compare the printed sheet with the six symbols on the screen and mark the two discrepancies. Success removes the two extra units. You can instead let the display crew do the check over one or more turns.
3. Read the forecast again. More reports can now reach Command. Move an operator from a floor with spare capacity or assign the available operator using **+**. At least one person stays on every floor.
4. Open **Forecast** to see exactly what will be signed or delayed. **Run 15 min** commits your plan. The receipt opens the **Watch log**. Time waits while you think.

## Running the watch

- **Order.** Each report travels from Telephone to Computer, then Display and Command. A number on the paper shows work left, a check means that stage is clear. **Move first** gives a report priority this turn. Other reports run in deadline order. Partly finished work carries over.
- **Director action.** You have one per turn. Check a display, connect three pairs on the telephone patchboard, call relief by selecting a room, or file a provisional report once computing is complete. Relief adds two units to one room, twice per watch. A failed check costs your action. The crew can complete a job without your help.
- **Calls.** Lend another department one unit this turn to get a unit back in each of the next two turns. Read which floor receives it. You can change your answer before advancing the clock. A call leaves your director action available.
- **Computers.** See the current and projected heat of A and B. Moving duty costs a unit for the transfer. Compare uses both halves to check disputed records that finish computing this turn. It also heats both, and does nothing for work already at Display. Watch for scheduled bookings in the next turn.
- **Scoring.** Earn two merit for an on-time signature, one for a late or provisional filing and zero for an unfinished report. Filing early frees the remaining rooms but forfeits the second point. Between watches choose an improvement. Replaying the current watch keeps earlier improvements.
- **Controls.** Use a mouse, touch or Tab and Enter. Press **?** for the field guide and **Escape** to close a panel or open the menu. Press **Space** outside a control to advance. The SAGE insignia returns to the title screen. Saves and personal bests stay in local browser storage.

| Watch | Turns | Reports | Merit needed |
| --- | ---: | ---: | ---: |
| First watch | 6 | 7 | 10 |
| The second machine | 8 | 10 | 13 |
| Acceptance night | 9 | 13 | 18 |

## History and fiction

The [Computer History Museum’s cutaway model](https://www.computerhistory.org/revolution/story/122) inspired the four floors. [IBM’s history of SAGE](https://www.ibm.com/history/sage) describes the paired computers and operator displays. [MIT Lincoln Laboratory](https://www.ll.mit.edu/about/history/sage-semi-automatic-ground-environment-air-defense-system) describes the larger computing project.

The game compresses a large organization into seven starting operators. The training schedule, people, report flow, light pen and patchboard puzzles, comparison rules, temperature scale and scores are invented for play. The original Python simulator remains a separate project in this repository.

## Local checks

Serve the entire static site from the repository root. No bundler or API keys are needed.

```sh
uv run python -m http.server 8763 --directory game --bind 127.0.0.1
```

Open [the title screen](http://127.0.0.1:8763/) or [the center](http://127.0.0.1:8763/center/). In a second terminal use Node.js 22 or newer and the project's Playwright environment.

```sh
node --test tests/night-shift/center.test.mjs tests/night-shift/engine.test.mjs
uv run python tests/night-shift/center_smoke.py
uv run python tests/night-shift/browser_smoke.py http://127.0.0.1:8763/night-shift.html
```

The scripts use Chrome by default. For bundled Chromium run `uv run playwright install chromium` and pass `--channel chromium`. The center check plays the full career via visible controls, reloads the save and checks a phone viewport with touch emulation. The game model in `game/center/model.js` projects and advances the same rules. The browser stores a replay of the player's decisions, so check save compatibility when changing those rules.

## Publishing

GitHub Pages serves the root of `gh-pages`, a split of `game/` on main. The only published content is the static site. After committing and pushing the tested changes to main, run `git subtree push --prefix game origin gh-pages` from an up-to-date checkout. Wait for the Pages build to complete, then run both browser checks against the live site.

```sh
uv run python tests/night-shift/center_smoke.py https://eric-rolph.github.io/an-fsq7-sage-simulator/center/
uv run python tests/night-shift/browser_smoke.py https://eric-rolph.github.io/an-fsq7-sage-simulator/night-shift.html
```
