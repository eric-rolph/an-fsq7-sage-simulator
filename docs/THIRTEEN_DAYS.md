# SAGE • Thirteen Days

[Take the continuous watch](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html) · [Evening campaign](EVENINGS.md) · [Three nights](AIR_DEFENSE_WATCH.md) · [Game room](https://eric-rolph.github.io/an-fsq7-sage-simulator/)

Boston, 00:00 on October 16, 1962. Three crews run the direction center in eight-hour shifts. You have 312 hours until the final relief. When the new crew takes over, every open call, deadline and computer stays where it was.

## Try the first recall

1. Select **Delegate**. Give the day shift **Service standby** and the evening shift **Stagger breaks**. Leave the night crew on **General duty**.
2. Keep **Trouble & news** selected and choose **Delegate until 08:00**. The chief works the console. The clock stops when the duty desk calls you.
3. On the first recall, choose **Take the call**. Identification is already working on the hospital flight. Another crew has heard a pilot asking for a doctor. Touch the indicated circle to copy the message. Use **Next event** to wait for the crew list. Does the caller’s name match?
4. File your answer. You can work the other diamond yourself or **Delegate** again. Use **Until needed** to run to the next recall. At 08:00 check **Center** to see who came on duty and how much rest the outgoing crew needs.

If you'd rather work the opening calls, choose **Take control** at midnight. Touch **A17** and ask Identification about the amendment. Use the [common console guide](AIR_DEFENSE_WATCH.md#read-the-console) for the symbols and reporting keys.

## Who has the board?

**Take over** stops the clock and puts you at the console with the evidence, queues and remaining time the chief had. You can give orders while paused. Selecting a live diamond while the crew is working also takes control. **Delegate across shifts** leaves the current chief in charge and passes the same responsibility to each successive crew. Delegating until relief brings you back at the next scheduled change.

| Recall setting | When the room calls |
| --- | --- |
| Trouble & news | Difficult flights, the daily director decision, major news, fatigue and problems in the machine room |
| Emergencies only | Serious trouble, including multiple disputed reports in one shift. The chief decides routine issues |
| Every flight | Each new inquiry as well as the usual recalls |

A chief requests evidence, uses relays and priority lines, moves the relief operator and changes computers. Tired people can misread a difficult call. If a decision goes wrong, watch for a disputed report, a new caller or a file that returns with a different flight number. **Leave it to the crew** accepts that risk. The duty book records who made the daily decision.

## Time compression

The header shows sector time. The number beside Pause is the speed selector. Choose a rate to start or resume. Deadlines stay in sector time and read in minutes and seconds.

| Speed | Sector time per second |
| --- | --- |
| 1× | One second |
| 8× | Eight seconds |
| 60× | One minute |
| 600× | Ten minutes |
| 3,600× | One hour |
| 14,400× | Four hours |

At the manual console, speeds above 8× stop at the next event and return to 8×. During delegation the regular work continues at the selected speed until a recall. **Until needed** runs the same simulation immediately up to the next recall or the end of the tour. You can also pause at any moment and look around.

## Run the room

Open **Orders** to give each shift a standing assignment. Night works 00:00–08:00, Day 08:00–16:00 and Evening 16:00–00:00. Orders apply as soon as that crew is on duty and still apply when they come back tomorrow.

| Order | Effect |
| --- | --- |
| General duty | Routine service on the standby machine. The extra hand helps one desk at a time |
| Stagger breaks | Staff recover faster. The shop gets less time |
| Service standby | Repair the off-duty computer more quickly. Watch the shop operator’s fatigue |
| Staff the phones | Regain one priority call per hour, up to five. Liaison works harder |
| Review files | Every 90 minutes, answer public mail and close one disputed file if possible. Genuine unknowns need new evidence |

In **Center**, compare all nine operators’ fatigue and both computers’ wear and heat. Switch duty to get a worn computer into the shop. Once per shift you can spend a favor on two priority calls, cover the most tired operator’s break or use overtime to bring calls forward at a cost to everyone on duty. Heat can fall while the shop still has hours of repairs ahead.

The **Duty book** lists the current shift and every completed relief. Read the incoming dispatches alongside the crew’s record. The evening shift’s closed entry adds a historical note for the day. The game ends at midnight on October 29 with trust, reports, rescues, open files, fatigue and machine wear.

## Keys and saves

**Space** pauses or resumes. **T** opens the speed selector, **D** delegates or takes control and **N** advances to the next event or recall. **C** opens Center and **J** opens the duty book. **I** opens the index. **A** and **L** call the desks and **1** through **4** file a report. Use **Esc** or the SAGE name for the watch menu. On smaller phones scroll down for the rest of the controls.

Your browser saves the tour on this site. Switching tabs suspends play. Closing the browser stops time. Reloading restores your crew assignments, open calls and outstanding recall, with the clock paused. **New campaign** asks before replacing this save. The earlier [evening-only campaign](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html?evenings) retains its own save, as do the other games.

## The history behind the desk

The 30 dispatches use fictional local receipt times on a fixed 24-hour clock. The dates follow the Kennedy Library’s record of the [first White House discussions on October 16](https://microsites.jfklibrary.org/cmc/oct16/index.html), the [national address on October 22](https://microsites.jfklibrary.org/cmc/oct22/index.html), [Black Saturday](https://microsites.jfklibrary.org/cmc/oct27/index.html) and the [public settlement on October 28](https://microsites.jfklibrary.org/cmc/oct28/index.html). The [Office of the Historian](https://history.state.gov/milestones/1961-1968/cuban-missile-crisis) describes the diplomacy. The historical notes at relief include events the crew could not have known that evening.

SAGE was a continental air defense network. The [Computer History Museum](https://www.computerhistory.org/revolution/computer-hardware/6/120) and [IBM](https://www.ibm.com/history/sage) give background on the people and machines. The game combines several jobs into one playable role. The characters, flights, pressures, dialogue, symbols, deadlines and machine behavior are fictional. The [intercom voices](../game/center/crisis-voice.js) are synthetic. Your decisions change the sector and the people in it. The historical diplomatic outcome stays fixed.

## Running and checking the game

Serve the static files from the repository root with `uv run python -m http.server 8763 --bind 127.0.0.1 --directory game`. Open [the game room](http://127.0.0.1:8763/). In another PowerShell window, run the following checks.

```powershell
node --test (Get-ChildItem tests/night-shift -Filter '*.test.mjs').FullName
uv run python tests/night-shift/check_cpu.py
uv run python tests/night-shift/continuous_smoke.py
uv run python tests/night-shift/crisis_smoke.py --full-touch
uv run python tests/night-shift/sector_smoke.py
uv run python tests/night-shift/watch_pen.py
```

The [continuous clock](../game/center/continuous-model.js) advances the world in eight-second steps. Time compression, delegation, instant advance and save replay use the same steps. The [personnel and machine model](../game/center/continuous-plant.js) tracks partial work across changes of orders. The [shared console](../game/center/sector-model.js) uses instruction counts from the repository’s [simplified processor](../game/center/core.js) to estimate fictional workload. Keep action ordering deterministic for saves under `sage.continuous.v1`. The evening game uses `sage.crisis.v1`.

The Chrome test uses the visible controls to set orders, take a recall, copy a message on the CRT, change speeds, delegate, reload and reach the 39th relief on desktop and touch. Pass the deployed site root with a trailing slash to check a release.
