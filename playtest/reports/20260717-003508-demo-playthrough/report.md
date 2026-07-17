# Play report: demo-playthrough

## Findings

- **major**: button 'ASSIGN TO TARGET' not clickable: TimeoutError
- **major**: button 'LAUNCH INTERCEPT' not clickable: TimeoutError
- **major**: button 'CONFIRM' not clickable: TimeoutError

## Play log

- `SESSION` start demo-playthrough -> http://localhost:3000
- `WAIT` 2s let page settle
- `SNAPSHOT` 01-landing.png first impression, top of page
- `OBSERVE` buttons on page: Demo 1 - Three Inbound, S1 ALL, S2 FRIENDLY, S3 UNKNOWN, S4 HOSTILE, S5 MISSILE, S6 BOMBER, S7 FIGHTER, S8 ALT<10K, S9 ALT 10K-30K, S10 ALT>30K, S11 INBOUND, S12 OUTBOUND, S13 LOITERING, S20 FLIGHT PATHS, S21 INTERCEPTS, S23 CALLSIGNS, S24 COASTLINES, SHOW GRID, 1, 2, 3, 4, 5, 6, 7, A, B, C, D, E, F, G, 1X, 2X, 4X, 8X, DIM, MED, BRIGHT
- `OBSERVE` scope tracks at start: [{'id': 'TGT-1001', 'x': 0.125, 'y': 0.125, 'classification': None, 'threat': None, 'selected': False, 'callsign': None}, {'id': 'TGT-1002', 'x': 0.875, 'y': 0.125, 'classification': None, 'threat': None, 'selected': False, 'callsign': None}, {'id': 'TGT-1003', 'x': 0.5, 'y': 0.625, 'classification': None, 'threat': None, 'selected': False, 'callsign': None}]
- `KEY` d arm light gun
- `SNAPSHOT` 02-lightgun-armed.png after pressing D
- `LIGHTGUN` clicked track TGT-1001 at (0.12,0.12)
- `SNAPSHOT` 03-track-0-selected.png clicked track TGT-1001
- `OBSERVE` system messages:
SCENARIO SELECTOR

Demo 1 - Three Inbound

Current: Demo 1 - Three Inbound

Select a scenario to test different track configurations

SD CONSOLE CONTROLS

ACTIVE FILTERS:

ACTIVE OVERLAYS:

COASTLINES
FLIGHT PATHS
RANGE RINGS

CATEGORY SELECT (S1-S13)

Filter radar display by track type

S1 ALL
S2 FRIENDLY
S3 UNKNOWN
S4 HOSTILE
S5 MISSILE
S6 BOMBER
S7 FIGHTER
S8 ALT<10K
S9 ALT 10K-30K
S10 ALT>30K
S11 INBOUND
S12 OUTBOUND
S13 LOITERING

FEATURE SELECT (S20-S24)

Toggle display overlays

S20 FLIGHT PATHS

Show trailing paths behind targets

S21 INTERCEPTS

Show intercept missile vectors

S23 CALLSIGNS

Show track ID labels

S24 COASTLINES

Show geographic coastline overlay

OFF-CENTERING (7×7 SECTORS)

SHOW GRID

SELECT ROW:

1
2
3
4
5
6
7

SELECT COLUMN:

A
B
C
D
E
F
G

MAGNIFICATION:

1X
2X
4X
8X

SECTOR 4-D | 1X

SCOPE BRIGHTNESS

75%

DIM
MED
BRIGHT

VACUUM TUBE MAINTENANCE

SYSTEM PERFORMANCE

100.0%

OPTIMAL

TUBE STATUS

OPERATIONAL

25000

DEGRADING

0

FAILED

0

WARMING UP

0

TUBE RACK

Click failed or degrading tubes to replace

▓

▓

▓

▓

▓

▓

▓

▓

▓

OK

▒

Degrading

✗

Failed

◌

Warming

SOUND SETTINGS

SOUND ENABLED

AMBIENT (radar sweep, computer hum)

30%

EFFECTS (button clicks, selections)

70%

ALERTS (warnings, hostiles, intercepts)

80%

TEST SOUNDS

Radar Ping
Button Click
Light Gun
Hostile Alert
Intercept
Error Tone

PRESETS

SILENT
SUBTLE
NORMAL
IMMERSIVE
NETWORK VIEW

⊕

1. DETECT

◎

2. INSPECT

◉

3. DESIGNATE

►

4. ASSIGN INTERCEPT

✓

5. CONFIRM

SIMULATION CONTROLS

STATUS:

RUNNING

SPEED:

1x

TIME:

3s

HOLD

SPEED MULTIPLIER

0.5x
1x
2x
5x
END EXERCISE

⊕

1. DETECT

Watch radar scope for new contacts (pulsing white)

RADAR MONITORING

New contacts appear as pulsing white dots.

Wait for track correlation...

ACTIVE CONTACTS

--

Press 'D' key when ready to inspect a contact.

LIGHT GUN

ARM LIGHT GUN (D)

INSTRUCTIONS:

1. Press 'D' or click ARM button

2. Crosshair appears over scope

3. Click on radar target

4. Target info
- `LIGHTGUN` clicked track TGT-1002 at (0.88,0.12)
- `SNAPSHOT` 04-track-1-selected.png clicked track TGT-1002
- `OBSERVE` system messages:
SCENARIO SELECTOR

Demo 1 - Three Inbound

Current: Demo 1 - Three Inbound

Select a scenario to test different track configurations

SD CONSOLE CONTROLS

ACTIVE FILTERS:

ACTIVE OVERLAYS:

COASTLINES
FLIGHT PATHS
RANGE RINGS

CATEGORY SELECT (S1-S13)

Filter radar display by track type

S1 ALL
S2 FRIENDLY
S3 UNKNOWN
S4 HOSTILE
S5 MISSILE
S6 BOMBER
S7 FIGHTER
S8 ALT<10K
S9 ALT 10K-30K
S10 ALT>30K
S11 INBOUND
S12 OUTBOUND
S13 LOITERING

FEATURE SELECT (S20-S24)

Toggle display overlays

S20 FLIGHT PATHS

Show trailing paths behind targets

S21 INTERCEPTS

Show intercept missile vectors

S23 CALLSIGNS

Show track ID labels

S24 COASTLINES

Show geographic coastline overlay

OFF-CENTERING (7×7 SECTORS)

SHOW GRID

SELECT ROW:

1
2
3
4
5
6
7

SELECT COLUMN:

A
B
C
D
E
F
G

MAGNIFICATION:

1X
2X
4X
8X

SECTOR 4-D | 1X

SCOPE BRIGHTNESS

75%

DIM
MED
BRIGHT

VACUUM TUBE MAINTENANCE

SYSTEM PERFORMANCE

100.0%

OPTIMAL

TUBE STATUS

OPERATIONAL

25000

DEGRADING

0

FAILED

0

WARMING UP

0

TUBE RACK

Click failed or degrading tubes to replace

▓

▓

▓

▓

▓

▓

▓

▓

▓

OK

▒

Degrading

✗

Failed

◌

Warming

SOUND SETTINGS

SOUND ENABLED

AMBIENT (radar sweep, computer hum)

30%

EFFECTS (button clicks, selections)

70%

ALERTS (warnings, hostiles, intercepts)

80%

TEST SOUNDS

Radar Ping
Button Click
Light Gun
Hostile Alert
Intercept
Error Tone

PRESETS

SILENT
SUBTLE
NORMAL
IMMERSIVE
NETWORK VIEW

⊕

1. DETECT

◎

2. INSPECT

◉

3. DESIGNATE

►

4. ASSIGN INTERCEPT

✓

5. CONFIRM

SIMULATION CONTROLS

STATUS:

RUNNING

SPEED:

1x

TIME:

4s

HOLD

SPEED MULTIPLIER

0.5x
1x
2x
5x
END EXERCISE

⊕

1. DETECT

Watch radar scope for new contacts (pulsing white)

RADAR MONITORING

New contacts appear as pulsing white dots.

Wait for track correlation...

ACTIVE CONTACTS

--

Press 'D' key when ready to inspect a contact.

LIGHT GUN

ARM LIGHT GUN (D)

INSTRUCTIONS:

1. Press 'D' or click ARM button

2. Crosshair appears over scope

3. Click on radar target

4. Target info
- `LIGHTGUN` clicked track TGT-1003 at (0.50,0.62)
- `SNAPSHOT` 05-track-2-selected.png clicked track TGT-1003
- `OBSERVE` system messages:
SCENARIO SELECTOR

Demo 1 - Three Inbound

Current: Demo 1 - Three Inbound

Select a scenario to test different track configurations

SD CONSOLE CONTROLS

ACTIVE FILTERS:

ACTIVE OVERLAYS:

COASTLINES
FLIGHT PATHS
RANGE RINGS

CATEGORY SELECT (S1-S13)

Filter radar display by track type

S1 ALL
S2 FRIENDLY
S3 UNKNOWN
S4 HOSTILE
S5 MISSILE
S6 BOMBER
S7 FIGHTER
S8 ALT<10K
S9 ALT 10K-30K
S10 ALT>30K
S11 INBOUND
S12 OUTBOUND
S13 LOITERING

FEATURE SELECT (S20-S24)

Toggle display overlays

S20 FLIGHT PATHS

Show trailing paths behind targets

S21 INTERCEPTS

Show intercept missile vectors

S23 CALLSIGNS

Show track ID labels

S24 COASTLINES

Show geographic coastline overlay

OFF-CENTERING (7×7 SECTORS)

SHOW GRID

SELECT ROW:

1
2
3
4
5
6
7

SELECT COLUMN:

A
B
C
D
E
F
G

MAGNIFICATION:

1X
2X
4X
8X

SECTOR 4-D | 1X

SCOPE BRIGHTNESS

75%

DIM
MED
BRIGHT

VACUUM TUBE MAINTENANCE

SYSTEM PERFORMANCE

100.0%

OPTIMAL

TUBE STATUS

OPERATIONAL

25000

DEGRADING

0

FAILED

0

WARMING UP

0

TUBE RACK

Click failed or degrading tubes to replace

▓

▓

▓

▓

▓

▓

▓

▓

▓

OK

▒

Degrading

✗

Failed

◌

Warming

SOUND SETTINGS

SOUND ENABLED

AMBIENT (radar sweep, computer hum)

30%

EFFECTS (button clicks, selections)

70%

ALERTS (warnings, hostiles, intercepts)

80%

TEST SOUNDS

Radar Ping
Button Click
Light Gun
Hostile Alert
Intercept
Error Tone

PRESETS

SILENT
SUBTLE
NORMAL
IMMERSIVE
NETWORK VIEW

⊕

1. DETECT

◎

2. INSPECT

◉

3. DESIGNATE

►

4. ASSIGN INTERCEPT

✓

5. CONFIRM

SIMULATION CONTROLS

STATUS:

RUNNING

SPEED:

1x

TIME:

5s

HOLD

SPEED MULTIPLIER

0.5x
1x
2x
5x
END EXERCISE

⊕

1. DETECT

Watch radar scope for new contacts (pulsing white)

RADAR MONITORING

New contacts appear as pulsing white dots.

Wait for track correlation...

ACTIVE CONTACTS

--

Press 'D' key when ready to inspect a contact.

LIGHT GUN

ARM LIGHT GUN (D)

INSTRUCTIONS:

1. Press 'D' or click ARM button

2. Crosshair appears over scope

3. Click on radar target

4. Target info
- `CLICK` button 'HOSTILE'
- `SNAPSHOT` 06-after-classify-hostile.png clicked HOSTILE=True
- `FINDING` [major] button 'ASSIGN TO TARGET' not clickable: TimeoutError
- `FINDING` [major] button 'LAUNCH INTERCEPT' not clickable: TimeoutError
- `FINDING` [major] button 'CONFIRM' not clickable: TimeoutError
- `SNAPSHOT` 07-after-intercept-attempt.png tried assign/launch/confirm chain
- `OBSERVE` interceptors now: [{'id': 'INT-001', 'x': 0.85, 'y': 0.25, 'status': 'READY', 'assigned_target_id': None}, {'id': 'INT-002', 'x': 0.82, 'y': 0.3, 'status': 'READY', 'assigned_target_id': None}, {'id': 'INT-003', 'x': 0.75, 'y': 0.15, 'status': 'REFUELING', 'assigned_target_id': None}]
- `CLICK` button 'Set simulation speed to five times speed'
- `WAIT` 20s watch world evolve at 5x
- `SNAPSHOT` 08-after-5x-run.png did intercepts resolve? did bombers arrive?
- `OBSERVE` tracks after 5x run: [{'id': 'TGT-1001', 'x': 0.125, 'y': 0.125, 'classification': None, 'threat': None, 'selected': False, 'callsign': None}, {'id': 'TGT-1002', 'x': 0.875, 'y': 0.125, 'classification': None, 'threat': None, 'selected': False, 'callsign': None}, {'id': 'TGT-1003', 'x': 0.5, 'y': 0.625, 'classification': None, 'threat': None, 'selected': True, 'callsign': None}]
- `OBSERVE` interceptors after 5x run: [{'id': 'INT-001', 'x': 0.85, 'y': 0.25, 'status': 'READY', 'assigned_target_id': None}, {'id': 'INT-002', 'x': 0.82, 'y': 0.3, 'status': 'READY', 'assigned_target_id': None}, {'id': 'INT-003', 'x': 0.75, 'y': 0.15, 'status': 'REFUELING', 'assigned_target_id': None}]
- `OBSERVE` system messages:
SCENARIO SELECTOR

Demo 1 - Three Inbound

Current: Demo 1 - Three Inbound

Select a scenario to test different track configurations

SD CONSOLE CONTROLS

ACTIVE FILTERS:

HOSTILE

ACTIVE OVERLAYS:

COASTLINES
FLIGHT PATHS
RANGE RINGS

CATEGORY SELECT (S1-S13)

Filter radar display by track type

S1 ALL
S2 FRIENDLY
S3 UNKNOWN
S4 HOSTILE
S5 MISSILE
S6 BOMBER
S7 FIGHTER
S8 ALT<10K
S9 ALT 10K-30K
S10 ALT>30K
S11 INBOUND
S12 OUTBOUND
S13 LOITERING

FEATURE SELECT (S20-S24)

Toggle display overlays

S20 FLIGHT PATHS

Show trailing paths behind targets

S21 INTERCEPTS

Show intercept missile vectors

S23 CALLSIGNS

Show track ID labels

S24 COASTLINES

Show geographic coastline overlay

OFF-CENTERING (7×7 SECTORS)

SHOW GRID

SELECT ROW:

1
2
3
4
5
6
7

SELECT COLUMN:

A
B
C
D
E
F
G

MAGNIFICATION:

1X
2X
4X
8X

SECTOR 4-D | 1X

SCOPE BRIGHTNESS

75%

DIM
MED
BRIGHT

VACUUM TUBE MAINTENANCE

SYSTEM PERFORMANCE

100.0%

OPTIMAL

TUBE STATUS

OPERATIONAL

25000

DEGRADING

0

FAILED

0

WARMING UP

0

TUBE RACK

Click failed or degrading tubes to replace

▓

▓

▓

▓

▓

▓

▓

▓

▓

OK

▒

Degrading

✗

Failed

◌

Warming

SOUND SETTINGS

SOUND ENABLED

AMBIENT (radar sweep, computer hum)

30%

EFFECTS (button clicks, selections)

70%

ALERTS (warnings, hostiles, intercepts)

80%

TEST SOUNDS

Radar Ping
Button Click
Light Gun
Hostile Alert
Intercept
Error Tone

PRESETS

SILENT
SUBTLE
NORMAL
IMMERSIVE
NETWORK VIEW

⊕

1. DETECT

◎

2. INSPECT

◉

3. DESIGNATE

►

4. ASSIGN INTERCEPT

✓

5. CONFIRM

SIMULATION CONTROLS

STATUS:

RUNNING

SPEED:

5x

TIME:

116s

HOLD

SPEED MULTIPLIER

0.5x
1x
2x
5x
END EXERCISE

⊕

1. DETECT

Watch radar scope for new contacts (pulsing white)

RADAR MONITORING

New contacts appear as pulsing white dots.

Wait for track correlation...

ACTIVE CONTACTS

--

Press 'D' key when ready to inspect a contact.

LIGHT GUN

ARM LIGHT GUN (D)

INSTRUCTIONS:

1. Press 'D' or click ARM button

2. Crosshair appears over scope

3. Click on radar target

4. 
- `CLICK` button 'End the current scenario and open the mission debrief'
- `WAIT` 2s
- `SNAPSHOT` 09-debrief.png the scoring screen
- `OBSERVE` debrief text:
Skip to main content
AN/FSQ-7 SAGE Simulator

Interactive Cold War Air Defense System

SCENARIO SELECTOR

Demo 1 - Three Inbound

Current: Demo 1 - Three Inbound

Select a scenario to test different track configurations

SD CONSOLE CONTROLS

ACTIVE FILTERS:

HOSTILE

ACTIVE OVERLAYS:

COASTLINES
FLIGHT PATHS
RANGE RINGS

CATEGORY SELECT (S1-S13)

Filter radar display by track type

S1 ALL
S2 FRIENDLY
S3 UNKNOWN
S4 HOSTILE
S5 MISSILE
S6 BOMBER
S7 FIGHTER
S8 ALT<10K
S9 ALT 10K-30K
S10 ALT>30K
S11 INBOUND
S12 OUTBOUND
S13 LOITERING

FEATURE SELECT (S20-S24)

Toggle display overlays

S20 FLIGHT PATHS

Show trailing paths behind targets

S21 INTERCEPTS

Show intercept missile vectors

S23 CALLSIGNS

Show track ID labels

S24 COASTLINES

Show geographic coastline overlay

OFF-CENTERING (7×7 SECTORS)

SHOW GRID

SELECT ROW:

1
2
3
4
5
6
7

SELECT COLUMN:

A
B
C
D
E
F
G

MAGNIFICATION:

1X
2X
4X
8X

SECTOR 4-D | 1X

SCOPE BRIGHTNESS

75%

DIM
MED
BRIGHT

VACUUM TUBE MAINTENANCE

SYSTEM PERFORMANCE

100.0%

OPTIMAL

TUBE STATUS

OPERATIONAL

25000

DEGRADING

0

FAILED

0

WARMING UP

0

TUBE RACK

Click failed or degrading tubes to replace

▓

▓

▓

▓

▓

▓

▓

▓

▓

OK

▒

Degrading

✗

Failed

◌

Warming

SOUND SETTINGS

SOUND ENABLED

AMBIENT (radar sweep, computer hum)

30%

EFFECTS (button clicks, selections)

70%

ALERTS (warnings, hostiles, intercepts)

80%

TEST SOUNDS

Radar Ping
Button Click
Light Gun
Hostile Alert
Intercept
Error Tone

PRESETS

SILENT
SUBTLE
NORMAL
IMMERSIVE
NETWORK VIEW

⊕

1. DETECT

◎

2. INSPECT

◉

3. DESIGNATE

►

4. ASSIGN INTERCEPT

✓

5. CONFIRM

SIMULATION CONTROLS

STATUS:

RUNNING

SPEED:

5x

TIME:

131s

HOLD

SPEED MULTIPLIER

0.5x
1x
2x
5x
END EXERCISE

⊕

1. DETECT

Watch radar scope for new contacts (pulsing white)

RADAR MONITORING

New contacts appear as pulsing white dots.

Wait for track correlation...

ACTIVE CONTACTS

--

Press 'D' key when ready to inspect a contact.

LIGHT GUN

ARM LIGHT GUN (D)

INSTRUCTIONS:

1. Press 'D' or click ARM button

2. Crosshair appears over scope

3. Click on radar target

4. Target info displays below

SYSTEM MESSAGES

4 entries
CLEAR LOG

00:35:14

•

SCENARIO

Loaded: Demo 1 - Three Inbound

3 tracks, 3 interceptors

00:35:15

•

SCENARIO

Loaded: Demo 1 - Three Inbound

3 tracks, 3 interceptors

00:35:21

•

FILTER

Filter ENABLED

Category: HOSTILE

00:35:31

•

SIMULATION

Speed set to 5x

Last update: 00:35:31

Auto-scroll: ON

CPU TRACE

Status:

Idle

MISSION DEBRIEF

MISSION GRADE

F

UNSATISFACTORY

57/100

MISSION OBJECTIVES

▸

Detect all 3 inbound tracks

▸

Classify each track by threat level

▸

Assign interceptors to HIGH threats first

SUCCESS CRITERIA

Detect all 3 tracks and correctly identify threat levels

SCORE BREAKDOWN

TRACK DETECTION (30%)

3/3 tracks

100%

30.0/30

CLASSIFICATION (40%)

2/3 correct

67%

26.7/40

INTERCEPTS (30%)

0/1 successful

0%

0.0/30

MISSION DURATION

116 seconds

LEARNING MOMENTS

✗

Misclassified Tracks

TGT-1001 (ca
- `SCENARIO` selected 'Storm Front'
- `WAIT` 3s
- `SNAPSHOT` 10-storm-front.png scenario 8 with weather
- `KEY` d arm light gun again
- `LIGHTGUN` clicked track TGT-1001 at (0.12,0.12)
- `SNAPSHOT` 11-storm-track-selected.png

## Console errors (1)

- `[error] Using UNSAFE_componentWillMount in strict mode is not recommended and may indicate bugs in your code. See https://react.dev/link/unsafe-component-lifecycles for details.

* Move code with side effects to componentDidMount, and set initial state in the constructor.

Please update the followin`

## Page errors (0)
