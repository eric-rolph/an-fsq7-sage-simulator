import assert from 'node:assert/strict'
import test from 'node:test'
import {
  create,
  issue,
  current,
  save,
  restore,
  delay,
  advance,
  clock,
  nextStop,
} from '../../game/center/picture-model.js'
import { frame, consoleSlip } from '../../game/center/picture-console.js'
import { touchOpening } from '../../game/center/midnight.js'
import {
  digitalText,
  operate,
  panelHardware,
  routed,
  settings,
  updateMessage,
} from '../../game/center/station.js'
import { verify, recovery } from '../../game/center/duplex.js'
import { arrivalEstimate } from '../../game/center/sector-flight.js'
import { correlate } from '../../game/center/returns.js'

function watch(seed = 0) {
  const s = create(seed)
  send(s, 'scenario', 'sector/64')
  send(s, 'station')
  return s
}
function send(s, key, value) {
  assert.ok(issue(s, key, value), key)
}
test('Fig 4-14 control counts, Fig 4-15 expansion, switching and forced messages', () => {
  const html = panelHardware()
  assert.equal(html.match(/class="cross-key"/g).length, 14)
  assert.equal(html.match(/class="feature"/g).length, 10)
  assert.equal(html.match(/class="cat( spare)?"/g).length, 15)
  const s = watch(),
    v = settings(),
    before = save(s)
  const plot = () => routed(frame(s, {}), v)
  operate(v, 'x-5')
  operate(v, 'y-5')
  operate(v, 'expansion')
  assert.deepEqual(plot().center, { x: 625, y: 375 })
  assert.equal(plot().zoom, 4)
  operate(v, 'expansion')
  assert.equal(plot().zoom, 0.5)
  operate(v, 'cat-traffic')
  operate(v, 'cat-unknown')
  assert.deepEqual(
    plot().records.map((m) => m.id),
    ['47'],
  )
  operate(v, 'cat-traffic')
  assert.equal(v.routing.traffic, 1)
  operate(v, 'bank-1-vector')
  operate(v, 'bank-1-point')
  const r = plot().records.find((m) => m.id === '12')
  assert.equal(r.dx, 0)
  assert.equal(r.hidePoint, true)
  operate(v, 'unit')
  assert.equal(plot().records.length, 0)
  operate(v, 'normal')
  assert.deepEqual(plot().records.length, 6)
  assert.equal(save(s), before)
})
test('The small storage tube retains a requested answer until erase or replacement', () => {
  const s = watch(),
    v = settings()
  updateMessage(v, s)
  assert.doesNotMatch(digitalText(v), /AF261/)
  touchOpening(s, '47')
  updateMessage(v, s)
  assert.match(digitalText(v), /PLAN\s+AF261/)
  assert.ok(
    digitalText(v)
      .split('\n')
      .every((row) => row.length === 11),
  )
  const message = digitalText(v)
  const time = s.time
  s.time += 14
  updateMessage(v, s)
  assert.equal(digitalText(v), message)
  s.time = time
  const before = save(s)
  operate(v, 'erase')
  updateMessage(v, s)
  assert.equal(digitalText(v), '')
  updateMessage(v, s, '47')
  assert.equal(digitalText(v), message)
  assert.equal(save(s), before)
})
test('47 is one track with multiple site reports, and a distant return cannot change its position', () => {
  for (let i = 0; i < 1531; i++) {
    const s = watch(i)
    const p = frame(s, {}).records.filter((p) => p.id === '47')
    assert.equal(p.length, 1)
    assert.ok(p[0].echoes.length >= 2)
    const v = settings()
    updateMessage(v, s)
    assert.match(digitalText(v), new RegExp('SITES ' + p[0].echoes.length))
  }
  const c = correlate({ x: 40, y: 20 }, [
    [42, 22],
    [38, 18],
    [141, 28],
  ])
  assert.deepEqual([c.x, c.y, c.echoes.length], [40, 20, 2])
})
test('A premature transfer replays the changed record and delays ID. Both sets match after the next copy.', () => {
  const s = watch()
  touchOpening(s, '47')
  send(s, 'file', 'post')
  const original = save(s)
  const cost = delay(s)
  const v = verify(s)
  assert.deepEqual(v.pending, ['47'])
  assert.equal(v.steps.at(-1).name, 'HLT')
  assert.ok(v.pass)
  send(s, 'swap')
  assert.equal(s.duty, 1)
  assert.equal(recovery(s), 3)
  assert.equal(verify(s).pending.length, 0)
  assert.equal(delay(s), cost + 3)
  assert.deepEqual(s, restore(save(s)))
  const wait = restore(original)
  advance(wait, 3)
  assert.equal(verify(wait).pending.length, 0)
  send(wait, 'swap')
  assert.equal(recovery(wait), 0)
})
function firstMorning(s) {
  touchOpening(s, '47')
  send(s, 'file', 'post')
  nextStop(s)
  touchOpening(s, '59')
  send(s, 'air', 'plans')
  send(s, 'air', 'radar')
  advance(s, 16)
  send(s, 'air', 'guard')
  advance(s, 2000)
  send(s, 'air', 'finish')
  nextStop(s)
  send(s, 'order', '0-service')
  send(s, 'ack')
  send(s, 'cover')
  for (const id of current(s).ids) send(s, 'pen', id)
  send(s, 'file', 'send')
  while (s.alerts.length) send(s, 'ack')
  send(s, 'delegate')
  for (let i = 0; i < 20 && s.time < 2159; i++) {
    if (s.alerts.length) send(s, 'ack')
    else if (!s.tour.auto) send(s, 'delegate')
    else advance(s, 2159 - s.time)
  }
  assert.equal(clock(s.time), '04:47:52')
  assert.equal(s.tour.current.calls, 7)
  return s
}
test('An older 04:47:52 save separates AF787 from 59 without rewriting the incident or open entries', () => {
  const s = create()
  send(s, 'scenario', 'sector/64')
  firstMorning(s)
  const old = structuredClone(s.crisis.book)
  const flight = s.contacts.find((m) => m.code === 'AF787')
  assert.equal(flight.id, '59')
  send(s, 'station')
  const pending = structuredClone(s)
  pending.queue.push({ ids: ['59'], marks: [] })
  assert.equal(issue(pending, 'renumber'), false)
  const before = verify(s).pending.length
  send(s, 'renumber')
  assert.equal(issue(s, 'renumber'), false)
  assert.notEqual(flight.id, '59')
  assert.equal(verify(s).pending.length, before)
  assert.deepEqual(old, s.crisis.book)
  assert.deepEqual(s, restore(save(s)))
})
test('04:47:52 on 16 October gives one way forward and the next relief. No stale script or recycled 59.', () => {
  const s = firstMorning(watch())
  assert.ok(!s.contacts.some((m) => m.id === '59'))
  const card = consoleSlip(s, 'all', {})
  assert.match(card, /Ruth takes over at 08:00/)
  assert.match(card, /Run to next decision/)
  assert.doesNotMatch(card, /Midnight relief|Crew has the scope|Until needed|Take over|confidence|heat/i)
  assert.equal(card.match(/<button/g).length, 1)
  assert.deepEqual(s, restore(save(s)))
})

test('The fighter preview uses only the visible course and agrees with a flight that holds it', () => {
  for (const pilot of ['TOM', 'JACK']) {
    const s = watch()
    touchOpening(s, '47')
    send(s, 'file', 'post')
    nextStop(s)
    touchOpening(s, '59')
    send(s, 'air', 'plans')
    send(s, 'air', 'visual')
    const f = s.crisis.book.at(-1).flight
    const p = f.planes.find((m) => m.id === pilot)
    const before = structuredClone(f)
    const ticks = arrivalEstimate(f, p)
    assert.ok(ticks > 0)
    assert.deepEqual(f, before)
    assert.equal(arrivalEstimate({ ...f, turn: 750 }, p), ticks)
    send(s, 'air', pilot)
    send(s, 'air', 'assign')
    advance(s, ticks - 1)
    assert.equal(f.seat, 'intercept')
    advance(s, 1)
    assert.equal(f.seat, 'cockpit')
    assert.equal(f.sight, p.name)
  }
})
