# SAGE • Thirteen Days · Evening campaign

[Take the watch](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html?evenings) · [Three-night game](AIR_DEFENSE_WATCH.md) · [Game room](https://eric-rolph.github.io/an-fsq7-sage-simulator/)

Boston, October 16, 1962. You have the evening shift for thirteen days. Your last night will be October 28. At 20:00 each day you get the sector, the two computers and whatever the last crew left in the duty book.

## Your first four calls

1. Touch the **A17** diamond on the display. Ask **Identification** for the amendment. Evelyn will get back to you. **Next event** skips to the next change. When you have a signed name, **Confirm ID**.
2. Someone has claimed a charter group. Get Mae at **Liaison** to check with the clerk who knows the passengers. You can **Report unknown** when the evidence warrants it. That can be the right decision even if the file stays on your desk for days.
3. Two pilots are flying hospital trips. Whose crew needs the doctor? Ask for the crew list. A flight already on the display has heard the pilot. Touch its circle and copy the message, or have Mae make the call. Match the names before you **Call rescue**.
4. Another flight comes in while you work. Start its inquiry if a desk is free. When another sector actually accepts responsibility, **Hand off**. Three accepted handoffs earn a favor.

A diamond needs a decision. A circle is a known service. **WAIT** means an inquiry is in progress, **CALL** means a reply is waiting, **REV** brings an earlier file back and **RET** is a return leg. **All** restores the full picture. **Index** lets you find a mark by name or revisit a departed flight. See [the common display guide](AIR_DEFENSE_WATCH.md#read-the-console) for the other abbreviations.

## The room

- **Evelyn** checks records. **Mae** handles voice calls. Each works one request at a time. They gain experience when their evidence supports an accepted decision. Too many calls, including rushed ones, tire them out. Put the relief operator at the busier desk.
- **Ray** looks after the computers. The active machine heats up while the other cools. Change duty early or put your spare at Computer. Heat can fall in a minute. Wear lasts for days. A worn machine slows work and a tired shop crew takes longer to complete a change.
- **Center** shows fatigue, wear, weather, trust, public worry and old files. Once per evening you can call in a favor, cover a break or ask for overtime. A favor buys two priority calls. Overtime helps now and costs everyone sleep.
- **Command** brings a decision about the whole room. A trainee needs supervision on a busy Sunday. Six days later, who can cover Mae’s switchboard when her son calls? Air Division will also ask to see a flight. The reason depends on the floor at the time. Look for the requested short name on the display.

Watch how the dates change the work. Before the President speaks, the public has heard very little. On October 22, a line you lent to the passenger office six days ago can soften the rush of family calls. Bad weather, lost trust and unresolved reports can keep the room busy even as the news improves.

## Handing over

A bad evening stays in the record. You can always go on to tomorrow. Read the report on each flight before choosing one assignment for the other shifts.

| Overnight assignment | What you get | Who pays for it |
| --- | --- | --- |
| Rest the crew | Lower fatigue | The other jobs get routine attention |
| Service the machines | Less wear on both computers | Ray stays late |
| Clear the files | Close up to three disputed reports, improve trust and answer public mail | Evelyn stays late. Genuine unknowns need a new witness |
| Staff the phones | More call capacity, priority lines and a favor | Mae stays late |

The simulation advances through the intervening hours when you give the order. The next watch opens with an hourly graph of calls since relief. Orange bars mark hours that ended with people waiting. If a queue survives to 20:00, an incoming flight has already waited and you have less time to answer. A long queue can also leave you an extra case.

The duty book pairs each evening’s historical note with your crew’s record. Follow an arrow back to a previous flight number. The same name may return with new evidence. At the final relief you can see the whole run, including rescues, fatigue, forced computer changes and open files.

## Time and saves

Each playable watch is a compressed evening. One second on a countdown advances the sector clock eight seconds at normal speed. Use **Space** to pause and keep working. **N** advances one event, **I** opens the index, **A** and **L** contact the desks, **1** through **4** file a decision, **C** opens Center and **J** opens the duty book. **Esc** or the SAGE name opens the menu. On narrow screens, scroll down to the crew and machine controls.

The watch saves automatically in this browser on this site. A hidden tab pauses. Nothing runs while the game is closed. Reloading an active watch brings it back paused. **New campaign** asks before replacing the current run with a fresh mix of weather and flights. The three-night, daily, film and dispatch games have separate saves.

## The history behind the desk

The dates follow the Kennedy Library’s record of the [first White House discussions on October 16](https://microsites.jfklibrary.org/cmc/oct16/index.html), the [national address on October 22](https://microsites.jfklibrary.org/cmc/oct22/index.html), [Black Saturday](https://microsites.jfklibrary.org/cmc/oct27/index.html) and the [public settlement on October 28](https://microsites.jfklibrary.org/cmc/oct28/index.html). The [Office of the Historian](https://history.state.gov/milestones/1961-1968/cuban-missile-crisis) describes the diplomacy. The historical notes at relief include events the crew could not have known that evening.

SAGE was a continental air defense network. The [Computer History Museum](https://www.computerhistory.org/revolution/computer-hardware/6/120) and [IBM](https://www.ibm.com/history/sage) give background on the people and machines. The game combines several jobs into one playable role. The characters, flights, pressures, dialogue, symbols, deadlines and machine behavior are fictional. The [intercom voices](../game/center/crisis-voice.js) are synthetic. Your decisions change the sector and the people in it. The historical diplomatic outcome stays fixed.

## Running and checking the game

Serve the static files from the repository root with `uv run python -m http.server 8763 --bind 127.0.0.1 --directory game`. Open [the game room](http://127.0.0.1:8763/). In another PowerShell window, run the following checks.

```powershell
node --test (Get-ChildItem tests/night-shift -Filter '*.test.mjs').FullName
uv run python tests/night-shift/check_cpu.py
uv run python tests/night-shift/crisis_smoke.py --full-touch
uv run python tests/night-shift/sector_smoke.py
uv run python tests/night-shift/watch_pen.py
```

The [world model](../game/center/crisis-world.js) and [calendar](../game/center/crisis-calendar.js) supply changing conditions to the [flight generator](../game/center/crisis-flights.js). The [shared clock](../game/center/sector-model.js) uses instruction counts from the project’s [simplified processor](../game/center/core.js) as game workload. A save under `sage.crisis.v1` contains a seed, timing, decisions and handovers. Replay rebuilds the archive and the active watch. Keep the existing timeline reproducible when changing the generator or version the save and provide a migration.

The browser test drives the visible controls and the CRT with a repeatable set of decisions. It checks reloads and the final duty book. To check a deployment, pass its site root with a trailing slash as the first argument.
