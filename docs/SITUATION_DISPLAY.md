# The Boston console

[Try the opening without saving](https://eric-rolph.github.io/an-fsq7-sage-simulator/center/live.html?opening) · [Thirteen days on watch](CRISIS_STORY.md) · [How to play](THIRTEEN_DAYS.md)

**What makes an aircraft safe to hand over?** A position, a name, a pilot’s sighting and another center’s acknowledgment are different kinds of evidence. An operator can have three of those and still be missing the one that matters.

## Why the old watch went quiet

At 04:47:52 on 16 October, the crew had handled seven entries. The game was still telling the player about midnight. Three reviews turned up different causes.

| Review | What failed | How to check the change |
| --- | --- | --- |
| Player decisions | A score and two menus competed with an empty queue. Taking over meant inheriting no work. The accelerated watch kept stopping to report successes. | Leave the crew in charge. The slip names the next deadline or the person coming on duty. A pending entry can be taken over. Under Across shifts, routine successes after the first day go into the log. A missed duty can still bring you back. |
| Story and continuity | Track 59 jumped relative to the coastline when the view changed. The register could later reuse 59 for AF787. A successful correction could still look rejected. | Follow 59 into the enlarged flight plot. Switch pilots, watch them land and check the relief crew afterward. Read the original and corrected reports in sequence. New incident numbers stay reserved. |
| Equipment and perception | Four thumbnails filtered the same finished track list by slot. They implied a sensor comparison the program had never made. Heat and confidence looked like instruments. | Pick 47. Compare SITES with the single locator on the large tube. Read PLAN on the small tube. Erase the reply. The locator remains. Maintenance status belongs to the computer room and the campaign score to the paperwork. |

The earlier watch also put instructions on the same footing as evidence. Today a paper slip carries the player’s job, the headset carries a report and the tubes carry the air picture and computer replies. A first-time player can use the light gun without setting up the console. The controls become useful as more tracks accumulate.

## Decisions worth replaying

[Hunicke, LeBlanc and Zubek’s MDA framework](https://aaai.org/papers/ws04-04-001-mda-a-formal-approach-to-game-design-and-game-research/) suggests starting with the experience we want. Here it is the unease of having to commit people while the evidence is still coming in. That requires simultaneous motion. The patrol uses up its time while Identification looks for a match. The unknown can turn before anyone gets close.

[Salen and Zimmerman’s discussion of meaningful play](https://sites.cc.gatech.edu/classes/AY2006/cs4455_spring/documents/sz-unit11.pdf#page=7) gives us two tests. Can the player see the outcome? Does it affect later play? Assigning a pilot changes his path immediately. A diversion puts work on the next shift. A pilot who sees only four engines cannot supply a nationality. The written account must preserve that uncertainty.

[Sid Meier’s talk on interesting decisions](https://www.gdcvault.com/play/1015756/Interesting-Decisions) informed the timing of the choice. On 20 October a pilot has 96 seconds of margin. A closer look takes two minutes. Break off and he gets home with a partial report. Stay and the chance to see the tail costs him his home field. Neither answer works as a standing order. On the 25th, the time available and the speed of the comparison depend on work the player authorized on the 22nd and 24th.

The [story calendar](CRISIS_STORY.md) distinguishes what the Boston watch could know from what we now know about the Cuban Missile Crisis. The player changes the fate of the watch, its aircraft and its records. The President’s public address and the agreement on the 28th keep their historical dates.

## What the drawing establishes

The reference for the front of the console is the [August 1958 Display System manual, figure 4-14](https://bitsavers.trailing-edge.com/pdf/ibm/sage/3-62-0_Display_System_Vol1_Aug58.pdf#page=156). Compare it with the [photograph in volume II, figure 5-48](https://bitsavers.trailing-edge.com/pdf/ibm/sage/3-62-0_Display_System_Vol2_Aug58.pdf#page=80). This is a reconstruction of the central face of a Type 2 situation display. The Smithsonian [catalogues a surviving IBM console](https://americanhistory.si.edu/collections/object/nmah_334360).

| Part | In the game | Limits |
| --- | --- | --- |
| [Situation display and digital display](https://bitsavers.trailing-edge.com/pdf/ibm/sage/3-62-0_Display_System_Vol1_Aug58.pdf#page=60) | A large circular plotting tube and smaller hooded storage tube. Two columns of five characters, up to sixteen rows. DD ERASE clears only the stored message. | Message content and abbreviations belong to this watch. A mouse, finger or index selection stands in for the light gun. |
| [Display generator](https://bitsavers.trailing-edge.com/pdf/ibm/sage/C702-416L-ST_Situation_Display_Generator_Element.pdf#page=20) | Stencil-shaped characters, points, vectors and a [2.62-second message cycle](https://bitsavers.trailing-edge.com/pdf/ibm/sage/3-62-0_Display_System_Vol1_Aug58.pdf#page=61). A recent plot leaves a short fading history. | Letter outlines, pulse timing within the cycle, bloom and phosphor decay are approximations. The browser redraws between messages. Reduced motion is supported. |
| [Off-centering, figure 4-15b](https://bitsavers.trailing-edge.com/pdf/ibm/sage/3-62-0_Display_System_Vol1_Aug58.pdf#page=158) | Seven horizontal and seven vertical keys. In EXPD the selected column and row center a 4× view. Row 1 is at the bottom. CNTD contracts the picture. | This is the 4× arrangement from the manual. The camera change for an incident and the dashed assignment and boundary lines are aids for play. |
| [Category and feature switching](https://bitsavers.trailing-edge.com/pdf/ibm/sage/3-62-0_Display_System_Vol1_Aug58.pdf#page=160) | Fifteen category positions, eleven assigned. Each lever routes left, off or right. Two banks select features and brightness. Some messages remain visible by assignment. | The game supplies the switch legends and forced assignments. The specific wiring of the Stewart watch in 1962 is unverified. The telephone key units illustrate the layout. The side wings, key circuits, full alarm logic and physical signal path are outside this reconstruction. |
| [Drum intercommunication and duplex switching](https://ed-thelen.org/SageIntro.html#3.2.2) | The standby follows the active track register. In Command desk the maintenance crew can switch sets. Expand **How the spare keeps up** to inspect a copy run over the actual roster. | This is a report from the computer room. The [separate maintenance and switching consoles](https://ed-thelen.org/SageIntro.html#3.2.3.7) have no front-panel replicas here. The repository’s teaching CPU runs the example. The real operational program, tube circuits and drum timing remain unmodeled. |

The [observation model](../game/center/returns.js) starts with a predicted location for each ordinary plotted aircraft. It rounds range and bearing separately at three fictional sites within coverage. The mean of returns near the prediction supplies the displayed position. Expand the view with RD on to see individual returns. The model knows which aircraft generated a report. This is a limited illustration of correlation. Weather clutter, an actual 1962 radar network, altitude estimation and association of unlabelled plots are further work. The tactical flights use their own continuous trajectories.

The [duplex model](../game/center/duplex.js) takes a snapshot every three eight-second ticks, or fifteen ticks when the standby needs service. The game packs each track into two words. Switching before a changed entry reaches the other set adds three ticks per affected track to identification work. These intervals, the packing format and the thermal model are design choices. IBM describes a continuously updated standby and separate [maintenance responsibilities](https://ed-thelen.org/SageIntro.html#3.2.3.7).

## What still needs human testing

Give someone the opening without coaching. Ask them to point to the plane Al identified, explain why the other name is doubtful, and predict the cost of another look before clicking. After relief, ask which decision left extra work for the next crew. If players can finish by following the highlighted controls yet cannot explain those four things, the design still needs work. Automated playthroughs establish reachability and consistency. They cannot establish enjoyment.
