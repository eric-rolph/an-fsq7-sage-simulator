import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advance,
  create,
  issue,
  nextStop,
  restore,
  save,
  END,
  SHIFT,
} from '../../game/center/picture-model.js'
import { touchOpening } from '../../game/center/midnight.js'
import { latest } from '../../game/center/incident-model.js'
import { consoleSlip, frame } from '../../game/center/picture-console.js'
import { flightCue } from '../../game/center/flight-desk.js'
import { clips } from '../../game/center/sector-radio.js'
import { observer, lookTime } from '../../game/center/sector-flight.js'

const flight = (s) => latest(s).flight
const voice = (s) => flightCue(latest(s))
function begin(seed = 64, version = 'sector/') {
  const s = create()
  assert.ok(issue(s, 'scenario', version + seed))
  touchOpening(s, '47')
  issue(s, 'file', 'post')
  nextStop(s)
  touchOpening(s, '59')
  return s
}
function act(s, ...values) {
  for (const v of values) assert.ok(issue(s, 'air', v), v + ' at ' + s.time)
}
function replay(s) {
  const again = restore(save(s))
  assert.deepEqual(again, s)
  return again
}
function until(s, seat) {
  for (let i = 0; i < 250 && flight(s).seat !== seat; i++) {
    assert.equal(advance(s, 1), 1)
    assert.doesNotMatch(consoleSlip(s), /undefined|Orlov|safe passage|put through/i)
  }
  assert.equal(flight(s).seat, seat)
}
function finish(s) {
  for (const p of flight(s).planes.slice(1)) if (!p.leaving) act(s, p.id, 'home')
  advance(s, END)
  assert.equal(flight(s).stage, 'ending')
  assert.ok(s.time < 338)
  replay(s)
  return flight(s)
}

test('One watch, independent tracks. Only the American pilot who got close can report markings.', () => {
  const s = begin()
  assert.equal(s.lines, 3)
  assert.equal(voice(s), 'idCheck')
  for (const k of ['home', 'visual', 'assign', 'closer', 'routine', 'passage', 'NORAD'])
    assert.equal(issue(s, 'air', k), false)
  act(s, 'neighbor')
  assert.equal(voice(s), 'watchPair')
  const radar = replay(s)
  act(radar, 'radar')
  until(radar, 'region')
  assert.equal(voice(radar), null)
  assert.equal(flight(radar).known, false)
  assert.match(consoleSlip(radar), /steady course/)
  act(radar, 'routine')
  const r = finish(radar)
  assert.equal(r.cost, 16)
  assert.equal(r.gapUntil - r.crossedAt, 18)
  assert.doesNotMatch(consoleSlip(radar), /Soviet|Bear/)
  act(s, 'visual', 'TOM', 'assign')
  assert.deepEqual(frame(s, {}).links, [['TOM', '59']])
  assert.equal(voice(s), null)
  const swap = replay(s)
  act(swap, 'JACK', 'assign')
  assert.equal(flight(swap).planes[1].leaving, true)
  until(swap, 'cockpit')
  assert.equal(voice(swap), 'visualJack')
  until(s, 'cockpit')
  assert.ok(swap.time - s.time > 12)
  assert.equal(voice(s), 'visualTom')
  act(s, 'closer')
  advance(s, lookTime - 1)
  assert.equal(voice(s), 'visualTom')
  assert.equal(flight(s).known, false)
  advance(s, 1)
  assert.equal(voice(s), 'bearTom')
  assert.equal(flight(s).seat, 'region')
  assert.match(consoleSlip(s), /0:48/)
  act(s, 'guard')
  advance(s, 3)
  assert.equal(frame(s, {}).readiness, 0.5)
  advance(s, 3)
  assert.equal(frame(s, {}).station, 'READY')
  const f = finish(s)
  assert.deepEqual(f.planes[0].trail, r.planes[0].trail)
  assert.notDeepEqual(f.planes[1].trail, r.planes[1].trail)
  assert.ok(f.covered)
  assert.equal(f.cost, 8)
  assert.ok(radar.world.trust < s.world.trust)
  act(s, 'finish')
  assert.equal(s.serial, 4)
  issue(s, 'mode', 'quiet')
  issue(s, 'delegate')
  advance(s, SHIFT)
  assert.equal(s.crisis.recalls[0].charged, true)
  replay(s)
})

test('A pilot on his last minute can choose a landing away and still deliver the ID', () => {
  const s = begin()
  act(s, 'plans', 'visual')
  advance(s, 22)
  act(s, 'TOM', 'assign')
  until(s, 'cockpit')
  assert.ok(observer(flight(s)).left <= lookTime)
  assert.match(consoleSlip(s), /landing away/)
  const safe = replay(s)
  act(safe, 'shape', 'guard')
  const partial = finish(safe)
  assert.equal(partial.known, false)
  assert.equal(partial.planes[1].tag, 'DOWN')
  act(s, 'closer')
  advance(s, 10)
  assert.ok(observer(flight(s)).committed)
  replay(s)
  assert.equal(voice(s), 'visualTom')
  until(s, 'region')
  assert.equal(voice(s), 'bearTom')
  act(s, 'guard')
  const complete = finish(s)
  assert.equal(complete.planes[1].tag, 'AWAY')
  assert.equal(complete.cost - partial.cost, 4)
})

test('A matching plan cannot speak for a pilot. Clouds and partial reports never disclose the sealed identity.', () => {
  for (const [seed, pilot] of [
    [64, 'bearTom'],
    [65, 'oursTom'],
    [66, 'lostTom'],
  ]) {
    const s = begin(seed)
    act(s, 'plans', 'visual', 'TOM', 'assign')
    until(s, 'cockpit')
    act(s, 'closer')
    advance(s, lookTime - 1)
    assert.equal(flight(s).known, seed === 65)
    assert.equal(voice(s), 'visualTom')
    const home = replay(s)
    act(home, 'home')
    assert.equal(voice(home), 'visualTom')
    advance(s, 1)
    assert.equal(voice(s), pilot)
    assert.equal(flight(s).known, seed !== 66)
    if (seed === 66) assert.doesNotMatch(consoleSlip(s), /Bear|American|Soviet|USAF/)
    if (seed === 65) {
      assert.match(consoleSlip(s), /Relieve Boston early/)
      const before = s.world.fatigue.slice()
      act(s, 'guard')
      assert.deepEqual(
        s.world.fatigue,
        before.map((n) => Math.max(0, n - 12)),
      )
      assert.equal(finish(s).alarm, false)
    }
    replay(s)
  }
})

test('Ordering relief late shortens the handoff delay. Run at any rate without a missed deadline.', () => {
  const s = begin()
  act(s, 'neighbor', 'radar')
  until(s, 'region')
  advance(s, 60 - (s.time - latest(s).at))
  const alone = replay(s)
  act(alone, 'routine')
  act(s, 'guard')
  advance(s, 12)
  assert.equal(frame(s, {}).station, 'HOLD')
  assert.equal(flight(s).gapUntil - s.time, 6)
  advance(s, 6)
  assert.equal(frame(s, {}).station, 'SENT')
  assert.equal(finish(s).cost, 12)
  assert.equal(finish(alone).cost, 16)
})

test('Old live calls and withdrawals resume under the new watch without changing elapsed time or prior flight paths', () => {
  const s = begin(80, 'flight/')
  advance(s, 10)
  act(s, 'JACK', 'home')
  advance(s, 20)
  act(s, '59', 'passage')
  const old = flight(s).planes.map((p) => p.trail.slice())
  assert.ok(issue(s, 'sector'))
  assert.equal(s.time, 60)
  assert.deepEqual(
    flight(s).planes.map((p) => p.trail),
    old,
  )
  assert.equal(flight(s).planes[2].leaving, true)
  assert.equal(issue(s, 'air', 'passage'), false)
  assert.equal(issue(s, 'sector'), false)
  assert.doesNotMatch(consoleSlip(s), /Orlov|safe passage/)
  replay(s)
  const a = begin(0, 'air/')
  issue(a, 'broadcast', '59')
  act(a, '59', 'alert')
  advance(a, 3)
  issue(a, 'flight')
  assert.ok(issue(a, 'sector'))
  assert.equal(flight(a).seat, 'identification')
  assert.equal(latest(a).air, undefined)
  replay(a)
  const closed = begin(0, 'flight/')
  advance(closed, END)
  const outcome = latest(closed).consequence
  assert.ok(issue(closed, 'sector'))
  assert.equal(latest(closed).consequence, outcome)
  act(closed, 'finish')
  replay(closed)
})

test('Every opening resolves before first duties. New radio cues belong to the floor and US pilots only.', () => {
  assert.deepEqual([...new Set(Object.values(clips).map((c) => c[2]))].sort(), ['Al', 'Jack', 'Jean', 'Tom'])
  for (let seed = 0; seed < 256; seed++) {
    const s = begin(seed)
    const f = flight(s)
    act(s, seed & 4 ? 'plans' : 'neighbor')
    if (seed & 8) act(s, 'radar')
    else {
      const p = f.planes[seed & 128 ? 1 : 2]
      act(s, 'visual', p.id, 'assign')
      until(s, 'cockpit')
      act(s, seed & 32 ? 'shape' : 'closer')
    }
    until(s, 'region')
    act(s, seed & 16 ? 'guard' : 'routine')
    finish(s)
    assert.equal(f.crossed, !!(seed & 64))
    assert.equal(
      f.planes.some((p) => p.trail.some(([x, y]) => !Number.isFinite(x + y))),
      false,
    )
    act(s, 'finish')
    nextStop(s)
    assert.equal(s.alerts[0], 'plan')
  }
})
