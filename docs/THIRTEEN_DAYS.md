# SAGE • Thirteen Days

[Take the scope](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html) · [Earlier campaign and save](ARCHIVED_WATCH.md) · [Game room](https://eric-rolph.github.io/an-fsq7-sage-simulator/)

Boston Air Defense Sector, midnight on October 16, 1962. Your crew shares one picture of the aircraft in the sector. If an operator puts the same identity on two tracks, the error goes upstairs to Division. If the next sector has yet to accept a handover, Boston still owes a report.

The watch runs continuously for thirteen days. Your relief inherits the open tracks, the backlog, two computers and the standing orders you left for each crew.

## First watch

1. Touch the bright diamond marked **47**. The brackets show where the light gun is pointing. You can also select a number from **Index**.
2. Request the identification. Hear Al’s answer or read it on the slip. Decide what belongs beside the symbol. Watch the glass change.
3. When the name appears twice, touch both symbols. The line connects the entries you selected. Ask the desk which track still has a confirmed identity.
4. Check the handover. Has the other sector agreed to carry the track? Your answer changes Boston’s count.

The first three entries wait for you. If a choice comes back, read the correction and try again. After that, a disputed entry costs six points of confidence and a late one costs four. The next watch can inherit either problem. Assign someone to Records to clear the backlog or handle a returned entry on the scope.

### Reading the game display

| Mark | Meaning on this board |
| --- | --- |
| ◇ UNK | Unidentified aircraft |
| ○ and a name | An identity is on file |
| ◇ NEW | Include this new unknown in the requested count |
| ◇ RPT | Unknown already included in a previous count |
| + EX | Exercise entry mixed into the picture |
| › OUT | The receiving sector has taken responsibility |
| REV | The watch needs to review a disputed entry |

For a group request, select the symbols on the glass. Touch a symbol again to remove it from the group. The number on the submit key is **your count**. The computer leaves the choice to you.

## Direct the shift

**Keep watch** leaves you at the console. When two entries overlap, the numbered keys above the slip show what’s waiting. Switch between them while a reply is outstanding. A priority line gets a faster reply at the cost of a limited line and more strain on the desk.

**Delegate to crew** opens the command desk. Choose how often to hear from the watch chief.

| Setting | When you return |
| --- | --- |
| One shift | Difficult entries, staffing decisions, news and the next change of watch |
| Across shifts | A crowded board, a returned entry, duty assignments, major news or trouble in the computer room |
| Emergencies | The chief files routine results in the book. A serious interruption can still bring you back |

**Until needed** runs the clock straight to the next interruption. You can also run at 1×, 8×, 60×, 600×, 3,600× or 14,400×. One second at top speed covers four hours. A request for your attention stops the clock. You can pause to read, go over the roster or switch computers.

### Two jobs, one relief crew

At 00:45 the first staffing decision comes in. Choose a job for the relief crew, then give the operators on duty a standing order. Compare the expected finish time to the deadline. Putting both crews on the same job gets it done sooner but makes the other job wait. Orders follow a crew the next time it comes on shift.

**Take a track** brings you back to the running air picture. A correct entry can free an operator for up to 30 minutes on the selected job, twice per assignment. The forecast changes as soon as you return. On October 22 the evening chief has operators overdue for relief just as Division asks for an updated count. Decide which job needs the time before you sit down.

The **Duty log** shows disputed and late entries, jobs finished on time and the record of every shift. At midnight on October 29 the next crew signs for the picture. Your work changes the handover. The historical agreement remains fixed.

## History and fiction

The [Computer History Museum](https://www.computerhistory.org/revolution/real-time-computing/6/120) describes a SAGE operator querying displayed objects and assigning numbers with a light gun. A [history of the AN/FSQ-7 design](https://archive.computerhistory.org/resources/access/text/2018/09/102686388-05-01-acc.pdf#page=7) describes the shared picture, the map on the display and the combination of light-gun selection and keyed entries. [MIT Lincoln Laboratory](https://www.ll.mit.edu/about/history/sage-semi-automatic-ground-environment-air-defense-system) documents the direction center and the people at its consoles. The [Air Force](https://www.af.mil/About-Us/Biographies/Display/Article/107587/brigadier-general-denis-m-brown/) places the Boston sector at Stewart Air Force Base in New York during the crisis.

[NORAD’s chronology, page 20](https://www.norad.mil/Portals/29/Documents/History/Brief%20History%20of%20NORAD/A%20Brief%20History%20of%20NORAD%202020.pdf?ver=S_hqhyuj86oqSPU617OYkA%3D%3D#page=20) dates the U.S. continental alert to October 22 and NORAD’s alert to October 24. The alert continued until November 27. That is why the final crew still has a watch to stand. The [State Department chronology](https://history.state.gov/milestones/1961-1968/cuban-missile-crisis) gives the wider diplomatic context.

You play a composite of a console operator and a shift supervisor. The game starts with aircraft already plotted. Its symbols, tracks, flight designations, conversations, staffing decisions and timing are fictional. The clock shows receipt of news in the game. Individual events are not a transcript of the Boston watch. The [intercom voices](WATCH_VOICES.md) are synthetic. There are no combat controls.

## Controls and saves

Click the SAGE badge or press **Esc** for the watch menu. **I** opens the index. **N** advances when the next key is available. **D** opens the command desk. **Space** pauses or runs after the opening. Switching tabs suspends play. Returning to a saved tour leaves the clock stopped.

This campaign keeps its journal in `sage.picture.v1` in this browser. **New campaign** asks before replacing it. Open **Earlier campaign and save** for `sage.continuous.v1`. The [evening campaign](EVENINGS.md), [three nights](AIR_DEFENSE_WATCH.md) and [film archive](RADAR_WATCH.md) keep separate saves.

## Running the checks

Serve `game/` from the repository root with `uv run python -m http.server 8763 --bind 127.0.0.1 --directory game`. In a second PowerShell window, run these checks.

```powershell
node --test (Get-ChildItem tests/night-shift -Filter '*.test.mjs').FullName
uv run python tests/night-shift/continuous_smoke.py
uv run python tests/night-shift/archived_smoke.py
uv run python tests/night-shift/crisis_smoke.py --full-touch
uv run python tests/night-shift/sector_smoke.py
uv run python tests/night-shift/watch_pen.py
uv run python tests/night-shift/check_cpu.py
```

The [watch model](../game/center/picture-model.js) runs at eight seconds per step. Clock playback, time compression, delegation and save recovery use the same transitions. The glass uses the [existing display renderer](../game/center/glass.js) and [animated illustration paths](../game/center/crisis-sky.js). The [shift simulation](../game/center/continuous-plant.js) carries fatigue and computer load across reliefs. [Forecasts](../game/center/director-model.js) use the same work calculation as committed orders. The [daily assignments and dispatches](../game/center/sector-duties.js) include references for the public news items.

The Chrome test selects moving symbols directly on the canvas, checks feedback and reloads, changes compression, takes the October 22 count and reaches all 39 shifts. Pass a deployed site root with a trailing slash to check GitHub Pages.
