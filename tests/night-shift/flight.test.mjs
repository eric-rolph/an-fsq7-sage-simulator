import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advance,
  create,
  END,
  issue,
  nextStop,
  restore,
  save,
  SHIFT,
  track,
} from '../../game/center/picture-model.js'
import { latest } from '../../game/center/incident-model.js'
import { flightNow } from '../../game/center/flight-model.js'
import { touchOpening } from '../../game/center/midnight.js'
import { consoleSlip, frame } from '../../game/center/picture-console.js'

function open(seed = 0, version = 'flight/') {
  const s = create()
  assert.ok(issue(s, 'scenario', version + seed))
  touchOpening(s, '47')
  issue(s, 'file', 'post')
  nextStop(s)
  touchOpening(s, '59')
  return s
}
function act(s, ...ids) {
  for (const id of ids) assert.ok(issue(s, 'air', id), id)
}
function positions(s) {
  return frame(s, {}).records.map(({ x, y }) => [x, y])
}
function replay(s) {
  const restored = restore(save(s))
  assert.deepEqual(restored, s)
  return restored
}
function result(s) {
  advance(s, END)
  const f = flightNow(s)
  assert.equal(f.stage, 'ending')
  assert.equal(advance(s, 10), 0)
  assert.ok(frame(s, {}).routes.every((route) => route.length > 10))
  replay(s)
  return f.planes.map((p) => p.tag)
}

test('Clearing the duplicate reports 59 automatically. The screen has only aircraft and no phone choices.', () => {
  const s = open()
  assert.equal(s.lines, 3)
  assert.equal(track(s, '59').code, 'RPT')
  assert.equal(s.time, 30)
  assert.equal(latest(s).at, s.time)
  assert.doesNotMatch(consoleSlip(s), /broadcast|Send 59|Wait|Connect/)
  assert.deepEqual(
    frame(s, {}).records.map((p) => p.id),
    ['59', 'TOM', 'JACK'],
  )
  assert.deepEqual(frame(s, {}).links, [])
  for (const key of ['ack', 'delegate', 'manual', 'broadcast', 'decide'])
    assert.equal(issue(s, key, '59'), false)
  for (const key of ['NORAD', 'RESCUE', 'alert', 'wait', 'finish', 'hold', 'trust', 'home', 'passage'])
    assert.equal(issue(s, 'air', key), false)
  const before = positions(s)
  assert.equal(advance(s, 6), 6)
  positions(s).forEach((p, i) => assert.notDeepEqual(before[i], p))
  assert.equal(flightNow(s).known, false)
  const fork = replay(s)
  act(fork, 'JACK', 'TOM', '59')
  advance(fork, 9)
  for (let i = 0; i < 9; i++) advance(s, 1)
  assert.deepEqual(positions(s), positions(fork))
  assert.equal(flightNow(s).known, true)
})

test('Same watch, same time. Leaving both up, bringing one home or bringing both home changes actual trails and relief.', () => {
  const wait = open()
  advance(wait, 10)
  const both = replay(wait),
    single = replay(wait)
  act(both, 'TOM', 'home', 'JACK', 'home')
  act(single, 'JACK', 'home')
  assert.equal(issue(single, 'air', 'home'), false)
  for (const s of [wait, single, both]) advance(s, 19)
  const [unmoved, one, two] = [wait, single, both].map(positions)
  assert.notDeepEqual(one[0], unmoved[0])
  assert.notDeepEqual(one[0], two[0])
  assert.deepEqual(unmoved[1], one[1])
  assert.deepEqual(one[2], two[2])
  assert.notDeepEqual(one[1], two[1])
  assert.equal(flightNow(single).witness, 'Tom')
  act(single, 'TOM', 'home')
  assert.deepEqual(result(wait), ['PAST', 'AWAY', 'AWAY'])
  assert.deepEqual(result(single), ['CLEAR', 'DOWN', 'DOWN'])
  assert.deepEqual(result(both), ['CLEAR', 'DOWN', 'DOWN'])
  assert.equal(flightNow(both).alarm, true)
  assert.equal(flightNow(single).alarm, false)
  assert.ok(wait.world.trust < both.world.trust && both.world.trust < single.world.trust)
  assert.deepEqual(
    [wait, single, both].map((s) => s.crisis.recalls[0]?.cost || 0),
    [22, 0, 14],
  )
  for (const s of [wait, single, both]) {
    act(s, 'finish')
    assert.equal(s.serial, 4)
    assert.equal(s.midnight.ok, true)
    assert.equal(flightNow(s), null)
    assert.equal(s.lines, 3)
    issue(s, 'mode', 'quiet')
    issue(s, 'delegate')
    advance(s, SHIFT)
    assert.ok(s.crisis.recalls.every((e) => e.charged))
    replay(s)
  }
})

test('A cautious captain can hesitate, turn back or reverse after the same promise. Reload preserves the clock.', () => {
  const s = open(80)
  advance(s, 10)
  act(s, 'JACK', 'home')
  advance(s, 20)
  assert.equal(flightNow(s).planes[0].tag, 'WAIT')
  act(s, '59')
  assert.match(consoleSlip(s), /Promise safe passage/)
  const wait = replay(s)
  act(s, 'passage')
  assert.equal(issue(s, 'air', 'passage'), false)
  advance(s, 9)
  assert.equal(flightNow(s).witness, 'Tom')
  const broken = replay(s)
  act(s, 'TOM', 'home')
  assert.deepEqual(result(s), ['CLEAR', 'DOWN', 'DOWN'])
  assert.equal(flightNow(s).kept, true)
  advance(broken, flightNow(broken).pledge - broken.time)
  assert.equal(flightNow(broken).broken, true)
  assert.equal(flightNow(broken).planes[0].vx > 0, true)
  act(broken, 'TOM', 'home')
  advance(broken, 12)
  assert.ok(flightNow(broken).planes[0].vx < 0)
  assert.deepEqual(result(broken), ['PAST', 'DOWN', 'DOWN'])
  assert.deepEqual(result(wait), ['PAST', 'AWAY', 'DOWN'])
})

test('Every opening finishes on its own before duties. Large skips and single steps reproduce all three flights.', () => {
  for (const seed of [0, 1, 2, 3, 16, 17, 18, 64, 80, 255]) {
    const s = open(seed),
      fork = replay(s)
    result(s)
    while (fork.time < s.time) assert.equal(advance(fork, 1), 1)
    assert.deepEqual(s, fork)
    assert.ok(s.time < 338)
    act(s, 'finish')
    nextStop(s)
    assert.equal(s.alerts[0], 'plan')
  }
})

test('An existing watch on the obsolete send or wait screen continues immediately, retaining its tape and lines.', () => {
  const s = open(0, 'air/')
  assert.match(consoleSlip(s), /Send 59 now/)
  const before = replay(s)
  assert.ok(issue(s, 'flight'))
  assert.deepEqual(positions(s), positions(open()))
  assert.equal(s.lines, before.lines)
  assert.equal(s.time, before.time)
  replay(s)
  // A player who already placed a call can still play out that old incident.
  assert.ok(issue(before, 'broadcast', '59'))
  act(before, '59', 'alert')
  advance(before, 3)
  assert.ok(issue(before, 'flight'))
  assert.equal(flightNow(before), null)
  assert.equal(advance(before, END), 5)
  replay(before)
})
