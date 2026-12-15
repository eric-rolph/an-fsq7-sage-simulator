import test from 'node:test'
import assert from 'node:assert/strict'
import {
  continuous,
  elapse,
  instruct,
  snapshot,
  recover,
  END,
  DAY,
  SHIFT,
  HOUR,
} from '../../game/center/continuous-model.js'
import { wires } from '../../game/center/continuous-wire.js'
import {
  advance,
  booked,
  campaign,
  career,
  get,
  load,
  open,
  resume,
  save,
  send,
  serialize,
  supported,
} from '../../game/center/sector-model.js'

const issue = (s, ...cmd) => assert.ok(instruct(s, ...cmd), 'Rejected ' + cmd + ' at ' + s.time)

// Frame notifications depend on how often we paint. The clock, log, current
// board, crew, archive and actual player inputs should be identical.
function same(a, b) {
  assert.deepEqual({ ...a, events: [] }, { ...b, events: [] })
}

function reload(run) {
  const data = snapshot(run)
  const restored = recover(data)
  assert.equal(snapshot(restored), data)
  same(restored.s, run.s)
  assert.equal(restored.s.world.fatigue, restored.s.tour.teams[restored.s.tour.team].fatigue)
  return restored
}

function leaveToCrew(s, until, stride = END) {
  while (s.time < until) {
    if (s.tour.alert) issue(s, 'release')
    const before = s.time
    elapse(s, Math.min(stride, until - s.time))
    assert.ok(s.time > before)
  }
}

test('one tick, compressed time and stopping at each console event run the same clock', () => {
  for (const seed of [0, 0xffffffff]) {
    const run = continuous(seed)
    const { s } = run
    issue(s, 'ask', s.tracks[0].id, 'idDesk')
    const normal = structuredClone(s),
      jump = structuredClone(s)
    const until = DAY + HOUR
    elapse(s, until)
    for (let i = 0; i < until; i++) elapse(normal, 1)
    while (jump.time < until) {
      const before = jump.time
      elapse(jump, until - jump.time, true)
      assert.ok(jump.time > before)
      if (jump.time < until) assert.ok(jump.events.length)
    }
    same(s, normal)
    same(s, jump)
    reload(run)
  }
})

test('a page stops a long delegated advance. Taking the console preserves the work already in progress', () => {
  const run = continuous()
  const { s } = run
  issue(s, 'delegate', 'continuous')
  assert.equal(instruct(s, 'file', s.tracks[0].id, 'known'), false)
  elapse(s, END)
  const { alert } = s.tour
  assert.equal(alert.kind, 'flight')
  assert.equal(alert.at, s.time)
  assert.ok(s.queue.some((q) => q.id === alert.id))
  const paused = reload(run)
  elapse(s, END)
  assert.equal(instruct(s, 'swap'), false)
  assert.equal(instruct(s, 'delegate', 'watch'), false)
  same(s, paused.s)
  issue(s, 'take')
  assert.equal(s.tour.alert, null)
  assert.equal(s.tour.auto, false)
  assert.deepEqual(s.queue, paused.s.queue)
  const t = get(s, alert.id)
  for (const d of t.proof === 'both' ? ['idDesk', 'liaison'] : [t.proof]) {
    if (!booked(s, t, d) && !Object.hasOwn(t.replies, d)) issue(s, 'ask', t.id, d)
  }
  while (!supported(t) && s.time < t.due) elapse(s, 1)
  issue(s, 'file', t.id, t.answer)
  assert.ok(t.correct)
  assert.equal(t.actor, 'director')
  assert.equal(s.tour.current.personal, 1)
  assert.ok(s.tour.current.good > 1)
  reload(run)
})

test('recall preferences filter pages, and one-watch delegation stops at relief with standing orders intact', () => {
  function firstShift(recall) {
    const run = continuous(54)
    const { s } = run
    issue(s, 'assign', 1, 'service')
    issue(s, 'assign', 2, 'phones')
    assert.equal(s.tour.order, 'balanced')
    issue(s, 'recall', recall)
    issue(s, 'delegate', 'watch')
    leaveToCrew(s, SHIFT)
    assert.equal(s.tour.alert.kind, 'relief')
    assert.ok(s.tour.alert.critical)
    assert.equal(s.tour.order, 'service')
    assert.equal(s.tour.team, 1)
    assert.equal(s.tour.history[0].order, 'balanced')
    const pages = s.tour.passed
    issue(s, 'release')
    assert.ok(s.tour.auto)
    assert.equal(s.tour.passed, pages + 1)
    leaveToCrew(s, 2 * SHIFT)
    assert.equal(s.tour.alert.kind, 'relief')
    assert.equal(s.tour.order, 'phones')
    issue(s, 'take')
    issue(s, 'assign', 2, 'rest')
    assert.equal(s.tour.current.order, 'rest')
    reload(run)
    return pages
  }
  assert.ok(firstShift('all') > firstShift('urgent'))
})

test('an open call and its queue cross midnight together and resume with the incoming team', () => {
  const run = continuous()
  const { s } = run
  // Find a natural late caller. No artificial entries in the saved journal.
  for (let day = 1; day < 13; day++) {
    elapse(s, day * DAY - 1 - s.time)
    const t = open(s).find((t) => t.due > s.time + 20)
    if (!t) continue
    const id = t.id,
      deadline = t.due
    issue(s, 'ask', id, 'liaison')
    const left = booked(s, t, 'liaison').left
    elapse(s, 1)
    assert.equal(s.time, DAY * day)
    assert.equal(s.watch, day)
    assert.equal(s.prior.length, day)
    assert.equal(s.tour.team, 0)
    assert.ok(s.tour.history.at(-1).inFlight > 0)
    assert.equal(get(s, id).due, deadline)
    assert.ok(booked(s, t, 'liaison').left < left)
    const next = reload(run).s
    elapse(next, deadline - next.time - 1)
    assert.ok(get(next, id).replies.liaison >= day * DAY)
    return
  }
  assert.fail('No late caller in the campaign')
})

test('all 39 shifts, every wire bulletin and delegated results survive a complete journal replay', () => {
  assert.equal(END * 8, 312 * 3600)
  assert.equal(END, 39 * SHIFT)
  const run = continuous(19621016)
  const { s } = run
  issue(s, 'delegate', 'continuous')
  const stepped = structuredClone(s)
  leaveToCrew(s, END)
  leaveToCrew(stepped, END, 73)
  same(stepped, s)
  assert.ok(s.done)
  assert.equal(s.tour.auto, false)
  assert.equal(s.tour.wire, wires.length - 1)
  assert.equal(s.prior.length, 13)
  assert.equal(s.tour.history.length, 39)
  const archive = s.tour.history.flatMap((shift) => shift.events)
  for (const wire of wires) {
    assert.ok(archive.some((entry) => entry.at === wire.at && entry.text === wire.title))
  }
  const sum = (key) => s.tour.history.reduce((total, r) => total + r[key], 0)
  for (const [i, r] of s.tour.history.entries()) {
    assert.equal(r.index, i)
    assert.equal(r.at, i * SHIFT)
    assert.ok(r.calls > 0 && r.transits > 0)
    assert.equal(r.good + r.misses.length, r.calls)
    assert.equal(r.personal, 0)
  }
  assert.equal(sum('pages'), s.tour.passed)
  assert.equal(sum('calls'), s.world.serial)
  assert.equal(sum('good') + s.world.missed, s.world.serial)
  assert.equal(sum('stalls'), s.stalls)
  assert.equal(sum('saved'), s.world.saved)
  assert.equal(open(s).length, 0)
  assert.equal(s.queue.length, 0)
  assert.equal(instruct(s, 'delegate', 'continuous'), false)
  elapse(s, DAY)
  assert.equal(s.time, END)
  assert.equal(s.tour.history.length, 39)
  reload(run)
})

test('unanswered calls fail without recursively overwhelming subsequent shifts', () => {
  const { s } = continuous()
  elapse(s, END)
  assert.ok(s.done)
  assert.equal(s.world.missed, s.world.serial)
  // A miss once spawned another penalty call on every subsequent timeout.
  // This generous ceiling allows bursts but rules out a self-sustaining loop.
  assert.ok(s.tour.history.every((r) => r.calls < SHIFT / 40))
  assert.ok(s.stalls > 0)
})

test('original three-watch and evening campaign saves stay independent of the continuous journal', () => {
  const data = snapshot(continuous())
  for (const [run, encode, decode] of [
    [career(7), save, load],
    [campaign(7), serialize, resume],
  ]) {
    assert.ok(send(run.s, 'ask', run.s.tracks[0].id, 'idDesk'))
    advance(run.s, 1)
    const old = encode(run)
    assert.throws(() => recover(old))
    assert.throws(() => decode(data))
    same(decode(old).s, run.s)
  }
})

test('invalid orders stay out of saves and replay cannot run past an unacknowledged page', () => {
  const run = continuous()
  const { s } = run
  const invalid = [
    ['delegate', 'day'],
    ['recall', ['normal']],
    ['assign', -1, 'rest'],
    ['assign', 3, 'service'],
    ['assign', 1, 'unknown'],
    ['assign', 0, 'rest', 'extra'],
    ['crew', 'plant', undefined],
    ['release'],
    ['take'],
    ['swap', 2],
  ]
  for (const command of invalid) assert.equal(instruct(s, ...command), false)
  assert.equal(s.tape.length, 0)
  const base = JSON.parse(snapshot(run))
  for (const patch of [
    { seed: -1 },
    { version: 'unknown' },
    { time: END + 1 },
    { time: -1 },
    { time: 0.5 },
    { tape: {} },
    { tape: [[1, 'swap']] },
    {
      time: 2,
      tape: [
        [2, 'swap'],
        [1, 'crew', 'plant'],
      ],
    },
    ...invalid.map((cmd) => ({ tape: [[0, ...cmd]] })),
  ])
    assert.throws(() => recover(JSON.stringify({ ...base, ...patch })))
  issue(s, 'delegate', 'continuous')
  elapse(s, END)
  const paused = JSON.parse(snapshot(run))
  assert.ok(s.tour.alert)
  assert.throws(() => recover(JSON.stringify({ ...paused, time: s.time + 1 })))
  assert.throws(() =>
    recover(JSON.stringify({ ...paused, time: s.time + 1, tape: [...paused.tape, [s.time + 1, 'release']] })),
  )
})
