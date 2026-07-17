# Play report: verify-core-loop

## Findings

- **major**: button 'ASSIGN TO TARGET' not clickable: TimeoutError
- **major**: button 'LAUNCH INTERCEPT' not clickable: TimeoutError
- **major**: button 'ASSIGN INTERCEPT' not clickable: TimeoutError
- **critical**: FAIL: light gun click selects track SERVER-side - clicked TGT-1001, server selected_track=''
- **critical**: FAIL: classification panel opens on selecting uncorrelated track
- **critical**: FAIL: HOSTILE classification sticks to the track - panel never opened
- **critical**: FAIL: an interceptor can be assigned/launched - interceptors: [{'id': 'INT-001', 'x': 0.85, 'y': 0.25, 'status': 'READY', 'assigned_target_id': None}, {'id': 'INT-002', 'x': 0.82, 'y': 0.3, 'status': 'READY', 'assigned_target_id': None}, {'id': 'INT-003', 'x': 0.75, 'y': 0.15, 'status': 'REFUELING', 'assigned_target_id': None}]
- **critical**: FAIL: engagement resolves visibly (ENGAGING/SPLASH in messages)

## Play log

- `SESSION` start verify-core-loop -> http://localhost:3000
- `WAIT` 3s let page settle and sim start
- `WAIT` 6s watch for movement
- `SNAPSHOT` 01-world-alive.png
- `KEY` d arm light gun
- `WAIT` 1.5s
- `OBSERVE` after pressing D: server lightgun_armed=True
- `LIGHTGUN` clicked track TGT-1001 at (0.27,0.27)
- `WAIT` 1.5s
- `SNAPSHOT` 02-after-lightgun-select.png
- `FINDING` [major] button 'ASSIGN TO TARGET' not clickable: TimeoutError
- `FINDING` [major] button 'LAUNCH INTERCEPT' not clickable: TimeoutError
- `FINDING` [major] button 'ASSIGN INTERCEPT' not clickable: TimeoutError
- `WAIT` 2s
- `SNAPSHOT` 03-interceptor-out.png
- `CLICK` button 'Set simulation speed to five times speed'
- `WAIT` 25s engagement at 5x
- `SNAPSHOT` 04-after-engagement.png
- `FINDING` [critical] FAIL: light gun click selects track SERVER-side - clicked TGT-1001, server selected_track=''
- `FINDING` [critical] FAIL: classification panel opens on selecting uncorrelated track
- `FINDING` [critical] FAIL: HOSTILE classification sticks to the track - panel never opened
- `FINDING` [critical] FAIL: an interceptor can be assigned/launched - interceptors: [{'id': 'INT-001', 'x': 0.85, 'y': 0.25, 'status': 'READY', 'assigned_target_id': None}, {'id': 'INT-002', 'x': 0.82, 'y': 0.3, 'status': 'READY', 'assigned_target_id': None}, {'id': 'INT-003', 'x': 0.75, 'y': 0.15, 'status': 'REFUELING', 'assigned_target_id': None}]
- `FINDING` [critical] FAIL: engagement resolves visibly (ENGAGING/SPLASH in messages)

## Console errors (1)

- `[error] Using UNSAFE_componentWillMount in strict mode is not recommended and may indicate bugs in your code. See https://react.dev/link/unsafe-component-lifecycles for details.

* Move code with side effects to componentDidMount, and set initial state in the constructor.

Please update the followin`

## Page errors (0)
