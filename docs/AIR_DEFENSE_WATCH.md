# SAGE • Air Defense Watch

[Play three nights](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html?short) · [Daily watch](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html?daily) · [Thirteen Days](THIRTEEN_DAYS.md) · [Previous film game](RADAR_WATCH.md)

Boston Air Defense Sector, October 1962. It’s your first evening on the floor. A flight from Germany is due home with twenty families. Three aircraft will soon have everyone asking for a name. The colonel would like an answer before the next phone rings.

## First minute

1. Touch the bright **A17** diamond with the light gun. You can click its number or pick it from **Index** too.
2. Read the duty operator’s note. Ask **Identification** for the amended plan. Watch the symbol change to WAIT. You can do something else while the clerk works, or use **Next event**.
3. Read the reply. If you can stand behind the proposed name, choose **Confirm ID**. The display carries your decision for the rest of the watch.
4. On the next call, someone has penciled a name into the book. Decide who could vouch for it. You’re allowed to tell Air Division that a flight is still unknown.
5. When phones start to back up, assign the spare operator to **Liaison**. Check who’s waiting before you spend a priority line.

The clock in the header shows sector time. Eight seconds in the story pass for every second on a countdown. **Space** pauses while you work. **Next event** advances to the next change even while paused. A hidden tab suspends the clock. On narrow phones, the crew and computer controls are below the reporting keys.

## Read the console

| Mark | Meaning in this game |
| --- | --- |
| ◇ | Open track. Select it for the latest calls. |
| ○ | Identified flight. The second line on a standing flight is its short name. |
| WAIT / CALL | An operator is working on a request, or a fresh reply is waiting. |
| ID / TEL / BOTH | You have the record, the voice report, or both. |
| UNK / AID / OUT | Reported unknown, rescue requested, or responsibility transferred. |
| ERR / LATE | The duty officer disputed the report or got no decision in time. |

**All** shows the whole room’s picture. **Open** filters out completed reports and standing flights. **Calls** isolates pending and unread calls. **2×** follows the selected symbol. **Reset** restores the display without touching the watch.

There are two reasons to revisit a circle. Air Division may need to see a specific flight. Find the requested short name and send that mark. A pilot may also be holding a message. Touch the flight, then copy its message to the open case. This frees the telephone desk to work on something else.

## Give a defensible answer

**Identification** has flight records. **Liaison** speaks to the people behind them. Sometimes it matters which of two people made a call. Find out who is on your flight before you act. An answer that happens to be right can still be challenged if your crew never heard the relevant witness.

| Decision | What you are telling the room |
| --- | --- |
| Confirm ID | The proposed flight name is supported. |
| Report unknown | The claims fell through. We still have no name. |
| Call rescue | Someone needs emergency help, even if the flight has a name. |
| Hand off | The other sector has accepted responsibility. |

Each desk works one call at a time. Moving your spare takes three seconds. **Rush** spends a priority line to put a request first. Estimated waits account for staffing, queues, heat, and scheduled changes. A challenged report creates extra work for people already on a call.

The active computer is lit. At 80% heat, Identification slows. At 100% the forced change takes 12 seconds. A planned switch takes four. You can also assign your spare to Computer to cool the active machine. The red command key brings you decisions about the whole crew. What you do for the next sector on Sunday can change your resources on Monday.

## Relief

There are six, seven and eight calls on successive nights. Miss at most two to pass. A correct command briefing and at most one miss earn two stars. For three, get every report and briefing right, answer the director’s call and avoid forced changes. The relief log keeps the unknowns open and tells you what became of the people you heard.

An accepted report earns 100 points. Earn 20 more with at least 12 seconds to spare and 10 for avoiding an unnecessary request. A correct briefing earns 100 points and a priority line. Responding to the crew decision is worth 30 points.

**I** opens the index. **A** and **L** request the two desks. **1** through **4** send the four decisions in reading order. **N** advances to the next event. **?** opens the guide. **Esc** brings up the watch menu. The campaign, UTC daily game, [film archive](RADAR_WATCH.md) and [Dispatch Desk](LIVE_WATCH.md) have separate browser saves.

## The history behind the room

SAGE was built for continental air defense against a feared Soviet air attack. The [Computer History Museum](https://www.computerhistory.org/revolution/computer-hardware/6/120) describes the experience of waiting, the people at the consoles and the light gun used to request information and assign an identity. [MIT Lincoln Laboratory](https://www.ll.mit.edu/about/history/sage-semi-automatic-ground-environment-air-defense-system) describes category selection and the development of the interactive console. The last watch takes place during [President Kennedy’s October 22 address](https://microsites.jfklibrary.org/cmc/oct22/index.html).

This is historical fiction. The player combines operator and director responsibilities. The crew, incidents, shorthand, illustrated paths, telephone calls, deadlines, heat model and scoring are invented. The story focuses on the human work of identification and command reporting. It does not reproduce real defense procedures. The [voices](../game/center/sector-voice.js) are synthetic.

The [game model](../game/center/sector-model.js) uses copy traces from [the project’s simplified processor](../game/center/core.js) to set fictional workload. The projection of a call’s completion time runs the same simulation as the clock. Saves contain timestamped decisions and a seed. Replaying the decisions reconstructs each shift. The authored campaign has 21 cases and fresh deals draw from 27.

## Local checks

Serve the static site with `uv run python -m http.server 8763 --directory game --bind 127.0.0.1`. In another terminal, run the checks below from the repository root.

```powershell
node --test (Get-ChildItem tests/night-shift -Filter '*.test.mjs').FullName
uv run python tests/night-shift/check_cpu.py
uv run python tests/night-shift/sector_smoke.py
```

The Chrome check plays the campaign at desktop and touch sizes, including first-watch light-gun selections, a flight relay, all three command briefings, crew decisions, reload and a switch into and out of the daily game. Browser checks accept the site root with its trailing slash for deployment verification.
