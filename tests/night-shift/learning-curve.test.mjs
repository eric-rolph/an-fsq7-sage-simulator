import test from 'node:test'
import assert from 'node:assert/strict'
import {
  continuous,
  DAY,
  elapse,
  END,
  instruct,
  recover,
  snapshot,
} from '../../game/center/continuous-model.js'
import { forecast, startTime } from '../../game/center/director-model.js'
import { answered, open } from '../../game/center/sector-model.js'

const issue = (s, ...cmd) => assert.ok(instruct(s, ...cmd), 'Rejected ' + cmd + ' at ' + s.time)

function reply(s, t, desk) {
  issue(s, 'ask', t.id, desk)
  while (!answered(t, desk) && s.time < t.due) elapse(s, 1)
  assert.ok(answered(t, desk))
}

test('a director journal from before the new tour keeps its calls, clock and original work rates', () => {
  const data = JSON.stringify({
    version: 'dc02-312-2',
    seed: 0,
    time: 2000,
    tape: [
      [0, 'delegate', 'continuous'],
      [42, 'release'],
      [338, 'release'],
    ],
  })
  const run = recover(data)
  assert.equal(snapshot(run), data)
  assert.ok(!run.s.tour.progressive)
  assert.equal(run.s.world.serial, 8)
  assert.equal(run.s.world.trust, 64)
  assert.deepEqual(run.s.world.fatigue, [27, 33, 31])
  assert.deepEqual(run.s.tour.director.history, [
    { day: 0, index: 0, at: 1058, desk: 'phones', ok: true, short: 0 },
  ])
})

test('the first reports wait their turn, even when the director uses the full reading time', () => {
  const { s } = continuous()
  elapse(s, 89)
  assert.equal(s.world.serial, 1)
  assert.equal(s.world.missed, 0)
  for (const name of ['Atlantic 42', 'Charter group', 'Mercy 6']) {
    const [t] = open(s)
    assert.equal(t.name, name)
    assert.equal(t.due - t.at, 90)
    elapse(s, t.due - s.time)
    assert.equal(open(s).length, 0)
    elapse(s, 1)
  }
  assert.equal(s.world.missed, 3)
})

test('the chief returns a premature filing once, preserving the evidence and the correction across reloads', () => {
  const run = continuous()
  const { s } = run
  const [t] = open(s)
  const trust = s.world.trust
  assert.equal(instruct(s, 'file', t.id, 'known'), false)
  reply(s, t, 'liaison')
  elapse(s, t.due - s.time - 1)
  assert.equal(instruct(s, 'file', t.id, 'invalid'), false)
  issue(s, 'file', t.id, 'known')
  assert.equal(t.correctionDesk, 'idDesk')
  assert.ok(t.correction && !t.closed)
  assert.equal(t.due - s.time, 45)
  assert.equal(s.tour.current.calls, 0)
  assert.equal(s.world.trust, trust)
  const saved = snapshot(run)
  assert.equal(JSON.parse(saved).version, 'dc02-312-3')
  const copy = recover(saved).s
  assert.deepEqual(open(copy), [t])
  issue(copy, 'file', t.id, 'known')
  assert.equal(copy.world.trust, trust - 7)
  assert.equal(copy.world.missed, 1)
  reply(s, t, 'idDesk')
  issue(s, 'file', t.id, 'known')
  assert.equal(s.tour.current.good, 1)
  assert.equal(s.world.trust, trust)
})

test('each of the first three reports gets a fresh correction, then the director signs alone', () => {
  const { s } = continuous()
  for (const at of [0, 19, 42, 147]) {
    elapse(s, at - s.time)
    const [t] = open(s)
    for (const desk of t.proof === 'both' ? ['idDesk', 'liaison'] : [t.proof]) reply(s, t, desk)
    issue(s, 'file', t.id, t.answer === 'known' ? 'unknown' : 'known')
    if (t.serial === 4) {
      assert.ok(t.closed && !t.correct)
      break
    }
    assert.ok(t.correction && !t.closed)
    assert.equal(t.correctionDesk, undefined)
    issue(s, 'file', t.id, t.answer)
    assert.ok(t.correct)
  }
  assert.equal(s.tour.current.good, 3)
  assert.equal(s.world.missed, 1)
})

test('either splitting the first detail or covering a single call saves both deadlines without borrowing', () => {
  const { s } = continuous()
  issue(s, 'delegate', 'continuous')
  elapse(s, END)
  assert.equal(s.tour.alert.at, 42)
  issue(s, 'release')
  elapse(s, END)
  assert.equal(s.time, startTime(0))
  issue(s, 'take')
  const [, shop] = forecast(s)
  assert.ok(shop.short > 0 && shop.short < 30)
  for (const order of ['service', 'chief']) {
    const split = structuredClone(s)
    issue(split, 'assign', 0, order)
    assert.ok(forecast(split).every((j) => j.ok))
  }
  while (!open(s).length && s.tour.director.active) elapse(s, 1)
  const [t] = open(s)
  reply(s, t, 'idDesk')
  issue(s, 'file', t.id, 'known')
  assert.equal(t.released, 30)
  assert.ok(forecast(s).every((j) => j.ok))
})

test('chief standing orders handle the first three days, need help later and recover on the final day', () => {
  for (const seed of [0, 19621016, 0xffffffff]) {
    const { s } = continuous(seed)
    for (const team of [0, 1, 2]) issue(s, 'assign', team, 'chief')
    issue(s, 'delegate', 'continuous')
    while (!s.done) {
      elapse(s, END)
      if (s.tour.alert) issue(s, 'release')
    }
    const calls = (day) => s.tour.history.slice(3 * day, 3 * day + 3).reduce((n, shift) => n + shift.calls, 0)
    const jobs = (day) => s.tour.director.history.filter((j) => j.day === day)
    assert.ok(s.tour.history.slice(0, 3).every((shift) => shift.good === shift.calls))
    for (const day of [0, 1, 2, 12]) assert.ok(jobs(day).every((j) => j.ok))
    assert.ok(jobs(3).some((j) => j.short > 0 && j.short <= 30))
    for (let day = 6; day < 12; day++) assert.ok(jobs(day).some((j) => !j.ok))
    assert.ok(jobs(11).some((j) => j.short > 60))
    assert.ok(calls(11) > 2 * calls(0) && calls(11) > calls(12))
    assert.equal(s.time, 13 * DAY)
  }
})
