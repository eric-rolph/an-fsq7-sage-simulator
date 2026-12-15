# SAGE • Radar Watch

[Take the watch](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/film.html) · [Today's exercise](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/film.html?daily) · [Dispatch Desk](LIVE_WATCH.md) · [Exercise North Star](DIRECTION_CENTER.md)

The wall upstairs and the console in front of you are showing different copies of the same civilian training film. The crew has 80 seconds until the camera records what you've put on the wall.

## Your first photograph

1. Press **Take the watch**. You can press **Space** or the pause key at any time and keep working.
2. Find the amber plus between four corners. Tap it or its label. Choose **Send · Q-7**. A dotted halo stays on the glass while the correction travels through the building. A square appears around the plus when the crew finishes.
3. While that's happening, tap **Display** in the cutaway, then **Command**. The operator takes three seconds to walk. Keep both operators there until **Projection ready** lights. You can move the extra person back afterward.
4. Look for a violet square. If its ID appears on a loose plus elsewhere, mark both. If the square is alone, mark only the square. Check the pen slip before sending.
5. Press **Next event** between changes. When the shutter closes, look at the print. A ring shows a corrected label that's still on the wall. An erased copy disappears.

## Read the glass

Use **Compare** for both pictures. Each tag has up to three rows. Read the ID at the top, the local name in the middle and the wall name at the bottom. **Local** and **Wall** isolate one copy each, with its filing time in the third row.

| What you see | Light pen action |
| --- | --- |
| A boxed plus with matching names | Both copies agree. Leave it alone. |
| An amber plus alone | Post it to the wall. |
| A violet square alone | Erase the obsolete copy. |
| A loose plus and an empty square with the same top ID | Tap both in either order. A dotted arc joins the two marks. Send the link. |
| Two tags whose names are reversed | Mark both to swap their wall labels. Match the names across rows, even if the top IDs differ. |
| VOID on the wall | Mark the damaged tag, press **Tape**, then find the same top ID on the earlier picture. Send the recovered name. |

At the start of the second reel the prints run out of step. Use **−** and **+** to shuttle the wall film until six moving crosses sit inside six squares. Press **Lock**. You can also have the crew do it for one director action. The shutter clock keeps running.

## Run the center

**Two routes.** The Q-7 path takes work through Telephone, Computer, Display and Command. The time on each key forecasts the actual queue with that change added. A direct call skips Computer and its drum. You have two calls per watch. A perfect picture earns one for the next reel. Long paired changes make good candidates.

**Two deadlines.** Priority time is a chance at extra points. The photograph is the hard deadline. A correction that finishes after the shutter still takes crew time, but it cannot change an earlier print. Tap a pending mark or its queue entry to compare priority times and rush the change.

**One shared crew.** The illuminated room needs the indicated team for the photograph. One person prepares the projection while the others process corrections. When the team falls below strength, setup stalls. Its progress is retained. Temporary hands count. The crew stays where you put it between reels.

**Machine time.** A machine slows at 80 heat and rests at 100. Changing duty takes four seconds. The idle machine cools. Command copies completed work off the five-slot drum during breaks. An operator at Command may free a slot before anyone at Computer can use it.

**Desks.** Open **Details** to pause the normal clock. Check a display with the light pen, compare a carbon, run a program or complete a telephone patch. Each attempt costs one of three actions. Success buys an extra hand at that desk for 25 seconds. **Run 5s** advances the roster to the next event or by five seconds, whichever is sooner.

## Progress

| Watch | Changes | Post by the shutter | Photographs required |
| --- | ---: | ---: | ---: |
| Two pictures | 10 | 7 | 2 of 3 |
| The relief shift | 12 | 9 | 2 of 3 |
| The national hookup | 14 | 11 | 2 of 3 |

A prepared photo and a correct picture are separate achievements. Both matter to passing. Earn one star for passing, two if you also miss at most one change. For three, prepare every photograph, post every correction, avoid wrong submissions and meet all but two priority deadlines.

A posted correction earns 100 points. Meeting priority adds 25. Perfect pictures add 100 each. Aligning the leader manually earns 50. Successful desk tasks and spare direct calls are worth 10 each. A wrong submission costs 20. A hint costs 10 once per change, with the first change of each watch free.

Pick one permanent improvement after each of the first two watches. Retrying repeats a watch with the same changes and inherited improvements. The daily game uses the UTC date. Career, daily game and [the earlier paperwork campaign](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/dispatch.html) have separate browser saves. Reloading pauses an active watch.

## Controls

| Control | Action |
| --- | --- |
| Space | Pause or resume |
| I and 1–8 | Open the accessible symbol index and select a visible mark |
| T, C | Toggle the earlier picture or clear the pen |
| Enter, D | Send through the Q-7 or use a direct line |
| Left and right arrows | Shuttle the film leader |
| R, L | Crew roster or watch log |
| ? and Escape | Guide or watch menu |

## History and invention

The challenge of maintaining a common picture across many people and machines comes from the setting. [IBM's history](https://www.ibm.com/history/sage), [MIT Lincoln Laboratory](https://www.ll.mit.edu/about/history/sage-semi-automatic-ground-environment-air-defense-system), the [Computer History Museum console photograph](https://www.computerhistory.org/revolution/real-time-computing/6/120/506) and the [display audit](SCOPE_FIDELITY_AUDIT.md) informed the computer room and the round display.

The Boston crew, moving civilian films, copy symbols, colors, timing and photographic challenges are game inventions. The [voices](../game/center/audio/WATCH-CREDITS.txt) are synthesized. The [browser computer](../game/center/core.js) implements five instructions from the project's simplified Python CPU. The Q-7 route counts instructions from its batch program to set computer workload. The forecasts step the same [crew model](../game/center/plant.js) on a copy, including transfers, the camera crew, switching and drum contention. See the [comparison against the Python examples](../tests/night-shift/check_cpu.py).

## Local checks

Serve the static files under `game/`.

```powershell
uv run python -m http.server 8763 --directory game --bind 127.0.0.1
```

Open [the game](http://127.0.0.1:8763/) and run the checks in a second terminal with Chrome installed.

```powershell
node --test (Get-ChildItem tests/night-shift -Filter '*.test.mjs').FullName
uv run python tests/night-shift/check_cpu.py
uv run python tests/night-shift/watch_pen.py
uv run python tests/night-shift/watch_smoke.py
```

The pen test clicks or taps real points on the CRT on a repeatable daily deal. The campaign test reads visible rows using the accessible index, prepares all nine photographs and checks the final result after reload.
