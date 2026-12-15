# SAGE • Dispatch Desk

[Take the watch](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/dispatch.html) · [Try today's reports](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/dispatch.html?daily) · [Play the turn-based campaign](DIRECTION_CENTER.md)

This is the earlier paperwork campaign. [Air Defense Watch](AIR_DEFENSE_WATCH.md) is the main console game.

Three offices in New England are trying to agree on a single picture of the evening's traffic. Your first call is easy. A few minutes later, the paper wants two notices at once and a clerk is still looking for the original. Do you give up a callback, file an open question or move a member of the crew?

## First signature

1. Select **Take the watch**. Press **Space** to pause if you want a closer look. You can still work while the clock is stopped.
2. Find the letter and number on the ticket in the **middle row** of a label. Tap the label or the cross. The top line is the report ID. The bottom line is its filing time in hours and minutes. **Report list** gives you the same information as text.
3. File the passenger count supported by the signed statement. Follow the paper through Telephone, Computer, Display and Command. You score when Command signs.
4. Open **Manage crew**. Check the signature forecast against the deadline. Try moving one person from Display to Command. Watch both estimates change. **Run 5s** advances the clock by up to five seconds, stopping for the next event.
5. Return to the glass. Use **Advance to next event** between calls or let the clock run. If the watch is paused, press **Space** again to resume.

## What the caller wants

- **An office and a time.** Press Boston, East or North to isolate its reports, then compare the bottom rows. The ticket can ask for the earliest, middle or latest filing. Choose **All** to bring the other offices back.
- **A missing page.** The saved picture comes up when you open the file. Read the requested time from that picture. **Live** returns to the present. **Recall** brings the page back. The picture can be held while time continues.
- **Two returns.** Mark both labels in either order. A shared name or a returned bag changes the total.
- **A dispute.** Spend a callback for a signed answer or file **Leave open**. Another call can be worked during the six-second wait. Selecting the waiting call again brings the clerk's reply back with it. Open items add paperwork now and carry into the next handover. An incorrect filing costs a correction sheet and the chance to call back on that report.
- **The evening paper.** Two simultaneous notices get a shared deadline. Tap the countdown to check both files. Their individual deadlines still stand. Finish both by press time for 75 points and 25 seconds of extra help at Command.

## The crew

Your seven operators start with two each at Telephone, Computer and Display and one at Command. Walking to another floor takes three seconds. A floor always keeps at least one person. **Rush** moves one job to the front at every remaining desk. The forecasts run the filed work through a copy of the actual simulation, including the time lost walking between rooms. New filings and earned bonuses can change those forecasts.

The final pair of notices comes with four sheets and a 40-second press deadline. Try saving a callback for it. Start the call, work on the other notice while the clerk searches, then check the press estimate in the crew roster. A spare hand at the right desk can save the edition.

Command signs first and copies the log in spare moments. A signed sheet can still occupy one of the five drum slots. If the drum is full, a second person at Command can make more difference than another person at Computer. The duty computer slows at 80 heat and rests at 100. Changing duty pauses computer work for four seconds. Cooling both machines takes six.

You have three director actions at the start of a normal watch. Use one to check a display copy with the light pen, spot a mismatched ledger row, run a small program or complete a telephone patch. A correct check gets that desk an extra hand for 25 seconds. A wrong check still spends the action. Moving people, changing priority and switching computers are free of action costs.

**Line 2** offers a favor in the middle of each watch. The cost is one action. Mae can secure an extra callback for the second watch, Ray can train a volunteer for two more actions on the last watch, and Evelyn can free a callback immediately. Completing a watch lets you choose a permanent improvement for the rest of that run.

## A night's work

| Watch | Local time | Calls | On time to pass | Paired deadlines |
| --- | --- | ---: | ---: | ---: |
| The evening rush | 18:00 | 10 | 6 | 1 |
| Snowbound | 20:00 | 12 | 8 | 1 |
| The last hour | 22:00 | 14 | 10 | 2 |

Each hour lasts up to four minutes at normal speed. Time ends when every file is signed or the hour expires. A signature on the last second counts. Nothing clears after the bell.

- **One star** for passing.
- **Two stars** for passing with every file signed and at most two late.
- **Three stars** for a watch with no corrections, no late or missing signatures and at least two disputes settled by phone.

An on-time signature earns 100 points. A late one earns 35. Add 10 for a clean signature, 25 for a dispute settled by phone, 10 for a successful desk check, 30 for a favor and 75 for each edition. Your longest uninterrupted string of clean on-time signatures adds five per report.

The debrief shows each file's outcome. Replay the same hour with the same starting conditions or continue with an upgrade. A new career draws new papers, times and reports. The daily watch uses the UTC date so everyone starting that day gets the same deal. Each mode has its own local save. A reload pauses the clock. No account or networked score service is required.

## Controls

| Key | Action |
| --- | --- |
| Space | Pause or resume |
| 1–8 | Mark a report in the current list |
| A, B, C | File the corresponding answer |
| Left, Right | Step the display tape |
| R | Manage crew. Inside the roster, 1–4 select rooms |
| L | Read the watch log |
| ? | Open the guide |
| Escape | Open the watch menu or close a panel |

Use the speed key for half, normal or double time. Tap a portrait to replay the last message. The roster, guide and hands-on desks pause the normal clock. Switching tabs pauses the game too.

## History and design

The shared picture and the people responsible for it are the part of SAGE explored here. The [IBM history](https://www.ibm.com/history/sage), [MIT Lincoln Laboratory retrospective](https://www.ll.mit.edu/about/history/sage-semi-automatic-ground-environment-air-defense-system), [Computer History Museum photograph](https://www.computerhistory.org/revolution/real-time-computing/6/120/506) and [repository display audit](SCOPE_FIDELITY_AUDIT.md) informed the setting, round hood, amber lettering and physical controls.

The civilian stories, paper trails, flight paths, deadlines, staffing and heat scale are fictional. Each picture represents prewritten exercise records on an illustrative chart. The 2.6-second rhythm and label sizes were chosen for legibility. The three characters use [synthesized voices](../game/center/audio/LIVE-CREDITS.txt).

For every filing, [the plant](../game/center/plant.js) runs a batch on a [five-instruction browser CPU](../game/center/core.js). The instruction count sets the computer workload. The result contributes to the log total when the last copy clears. The [trace comparison](../tests/night-shift/check_cpu.py) checks four runs against [this project's Python CPU](../an_fsq7_simulator/cpu_core.py). This is a game model of work and computing, with no claim of cycle accuracy for the original machine.

## Development

Serve the static game from the repository root.

```powershell
uv run python -m http.server 8763 --directory game --bind 127.0.0.1
```

Open [the local watch](http://127.0.0.1:8763/center/dispatch.html). In another terminal run the checks.

```powershell
node --test (Get-ChildItem tests/night-shift -Filter '*.test.mjs').FullName
uv run python tests/night-shift/check_cpu.py
uv run python tests/night-shift/live_smoke.py
uv run python tests/night-shift/live_desks.py
```

The Chrome checks play all three watches through visible controls and test phone input, callbacks, desk work, saves, a failed watch and retry. The save in [live-save.js](../game/center/live-save.js) records a seed and accepted commands interleaved with elapsed seconds. The real-time, advance and restore paths all use [the same clock](../game/center/live-model.js). Only the contents of `game/` are published to GitHub Pages.
