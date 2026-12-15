import test from 'node:test'
import assert from 'node:assert/strict'
import {
  assignments,
  continuous,
  elapse,
  instruct,
  recover,
  snapshot,
  DAY,
  END,
  HOUR,
} from '../../game/center/continuous-model.js'
import { concentrated, forecast, startTime, transport } from '../../game/center/director-model.js'
import { jobCost } from '../../game/center/crisis-world.js'
import { answered, booked, get, supported } from '../../game/center/sector-model.js'

const first = 338 // First 8-second tick at or after 00:45.
const issue = (s, ...cmd) => assert.ok(instruct(s, ...cmd), 'Rejected ' + cmd + ' at ' + s.time)

function restore(run) {
  const data = snapshot(run)
  const copy = recover(data)
  assert.equal(snapshot(copy), data)
  // A single display frame's notifications aren't part of the watch journal.
  assert.deepEqual({ ...copy.s, events: [] }, { ...run.s, events: [] })
  return copy
}

function firstDetail(seed = 0) {
  const run = continuous(seed)
  elapse(run.s, first)
  assert.ok(run.s.tour.director.active)
  return run
}

function waitFor(s, time) {
  while (s.time < time) {
    if (s.tour.alert) issue(s, 'release')
    const before = s.time
    elapse(s, time - s.time)
    assert.ok(s.time > before)
  }
}

test('a saved v1 delegation crosses the new detail time without changing its original commands or score', () => {
  // Captured from the distributed game before director assignments existed.
  const data = JSON.stringify({
    version: 'dc02-312-1',
    seed: 0,
    time: 1200,
    tape: [
      [0, 'assign', 0, 'phones'],
      [0, 'delegate', 'continuous'],
      [42, 'release'],
    ],
  })
  const restored = recover(data)
  assert.equal(snapshot(restored), data)
  assert.ok(!restored.s.tour.director)
  assert.equal(restored.s.tour.current.good, 6)
  assert.deepEqual(restored.s.world.fatigue, [22, 30, 25])
  const before = continuous(0, false)
  issue(before.s, 'assign', 0, 'phones')
  issue(before.s, 'delegate', 'continuous')
  waitFor(before.s, 1200)
  assert.equal(snapshot(before), data)
  assert.equal(instruct(restored.s, 'focus', 1), false)
  assert.equal(instruct(restored.s, 'borrow', restored.s.routine[2].id), false)
  assert.notEqual(JSON.parse(snapshot(continuous())).version, JSON.parse(data).version)
})

test('the first pair starts together and the journal refuses invalid or out-of-window orders', () => {
  const run = continuous()
  const { s } = run
  const d = s.tour.director
  elapse(s, first - 1)
  assert.equal(d.active, null)
  assert.equal(instruct(s, 'focus', 0), false)
  assert.equal(instruct(s, 'borrow', s.routine[2].id), false)
  elapse(s, 1)
  const { active } = d
  assert.equal(active.day, 0)
  assert.equal(active.jobs.length, 2)
  for (const job of active.jobs) {
    assert.ok(Object.hasOwn(assignments, job.desk))
    assert.ok(job.due > s.time && job.left > 0)
    assert.equal(job.result, null)
  }
  const data = snapshot(run)
  const invalid = [
    ['focus', -1],
    ['focus', 2],
    ['focus', '0'],
    ['focus'],
    ['borrow', s.routine[1].id],
    ['borrow', 'Z99'],
  ]
  for (const cmd of invalid) {
    assert.equal(instruct(s, ...cmd), false)
    const bad = JSON.parse(data)
    bad.tape.push([s.time, ...cmd])
    assert.throws(() => recover(JSON.stringify(bad)))
  }
  assert.equal(snapshot(run), data)
  const other = active.focus === 0 ? 1 : 0
  issue(s, 'focus', other)
  assert.equal(active.focus, other)
  restore(run)
})

test('borrowing needs a seat, a favor, two lines and the right flight, and charges once per detail', () => {
  const run = firstDetail()
  const { s } = run
  const id = s.routine[2].id
  for (const resource of ['lines', 'favor', 'seat']) {
    const copy = structuredClone(s)
    if (resource === 'lines') copy.lines = 1
    if (resource === 'favor') copy.world.favors = 0
    if (resource === 'seat') copy.tour.director.seats = 0
    assert.equal(instruct(copy, 'borrow', id), false)
    assert.equal(copy.tour.director.active.helped, false)
    assert.equal(copy.lines, resource === 'lines' ? 1 : s.lines)
    assert.equal(copy.world.favors, resource === 'favor' ? 0 : s.world.favors)
    assert.equal(copy.tour.director.seats, resource === 'seat' ? 0 : s.tour.director.seats)
  }
  const { lines } = s,
    favors = s.world.favors,
    seats = s.tour.director.seats
  issue(s, 'borrow', id)
  assert.equal(s.lines, lines - 2)
  assert.equal(s.world.favors, favors - 1)
  assert.equal(s.tour.director.seats, seats - 1)
  assert.ok(s.tour.director.active.helped)
  const copy = restore(run).s
  // Replenishing the pool cannot turn one detail into two loans.
  copy.lines = lines
  copy.world.favors = favors
  copy.tour.director.seats = seats
  assert.equal(instruct(copy, 'borrow', id), false)
  assert.equal(copy.lines, lines)
  assert.equal(copy.world.favors, favors)
  assert.equal(copy.tour.director.seats, seats)
})

// Under "Every flight", take the next referral and obtain its supporting
// replies. The test knows which desks to ask and which answer to file.
function signNextCall(s) {
  const until = Math.min(s.time + DAY, END)
  while (s.time < until && s.tour.alert?.kind !== 'flight') {
    if (s.tour.alert) issue(s, 'release')
    elapse(s, until - s.time)
  }
  assert.equal(s.tour.alert?.kind, 'flight')
  const t = get(s, s.tour.alert.id)
  issue(s, 'take')
  for (const d of t.proof === 'both' ? ['idDesk', 'liaison'] : [t.proof]) {
    if (!booked(s, t, d) && !answered(t, d)) issue(s, 'ask', t.id, d)
  }
  while (!supported(t) && s.time < t.due) elapse(s, 1)
  issue(s, 'file', t.id, t.answer)
  assert.ok(s.tour.director.report.earned)
  issue(s, 'delegate', 'continuous')
  return t
}

test('three personally resolved referrals earn a new seat, including across reloads', () => {
  let run = continuous()
  const seats = run.s.tour.director.seats
  issue(run.s, 'recall', 'all')
  issue(run.s, 'delegate', 'continuous')
  for (let n = 1; n <= 3; n++) {
    const { s } = run
    signNextCall(s)
    assert.equal(s.tour.director.signed, n)
    assert.equal(s.tour.director.seats, seats + Number(n === 3))
    run = restore(run)
  }
})

test('only two personal reports per detail can free a clerk, even after the focus changes', () => {
  const run = continuous()
  const { s } = run
  issue(s, 'delegate', 'continuous')
  waitFor(s, startTime(1))
  issue(s, 'recall', 'all')
  const d = s.tour.director
  assert.equal(signNextCall(s).released, 30)
  assert.equal(signNextCall(s).released, 30)
  const copy = restore(run).s
  assert.equal(signNextCall(copy).released, undefined)
  assert.equal(copy.tour.director.active.cover, 2)
  assert.equal(copy.tour.director.covered, 2)
  assert.equal(d.covered, 2)
})

test('all 26 deadlines are attainable with parallel work, personal reports and selective borrowing', () => {
  const run = continuous()
  const { s } = run
  const d = s.tour.director
  issue(s, 'delegate', 'continuous')
  for (let day = 0; day < 13; day++) {
    waitFor(s, startTime(day))
    if (s.tour.alert) issue(s, 'release')
    const { jobs, focus } = d.active
    // Let the detail work the earlier deadline. Put this crew and the
    // incoming one on the other desk, then check whether either will slip.
    const parallel = jobs[1 - focus].desk
    issue(s, 'assign', s.tour.team, parallel)
    issue(s, 'assign', (s.tour.team + 1) % 3, parallel)
    if (forecast(s).some((job) => !job.ok)) {
      issue(s, 'recall', 'all')
      assert.ok(signNextCall(s).released)
      issue(s, 'recall', 'normal')
      if (forecast(s).some((job) => !job.ok)) issue(s, 'borrow', transport(s).id)
    }
    waitFor(s, Math.max(jobs[0].due, jobs[1].due))
    for (const job of jobs) assert.ok(job.result.ok, 'Missed ' + job.desk + ' on day ' + day)
    for (const [team, order] of ['service', 'rest', 'rest'].entries()) issue(s, 'assign', team, order)
  }
  waitFor(s, END)
  assert.equal(d.history.filter((job) => job.ok).length, 26)
  assert.ok(d.covered > 0 && s.tape.some(([, kind]) => kind === 'borrow'))
  restore(run)
})

test('focus can change while a page holds the clock, but borrowing requires answering it first', () => {
  const run = continuous()
  const { s } = run
  issue(s, 'delegate', 'continuous')
  waitFor(s, first)
  const a = s.tour
  assert.ok(a.alert)
  const id = s.routine[2].id
  const focus = a.director.active.focus === 0 ? 1 : 0
  issue(s, 'focus', focus)
  assert.equal(a.director.active.focus, focus)
  assert.equal(instruct(s, 'borrow', id), false)
  elapse(s, DAY)
  assert.equal(s.time, first)
  restore(run)
  issue(s, 'take')
  issue(s, 'borrow', id)
  restore(run)
})

test('both completion forecasts follow focus, shift orders and a borrowed hand without mutating the clock', () => {
  const seed = firstDetail(54)
  const outcomes = new Set()
  const times = (jobs) => jobs.map(({ ok, at }) => ({ ok, at }))
  for (const order of Object.keys(assignments)) {
    for (const focus of [0, 1]) {
      for (const borrow of [false, true]) {
        const { s } = structuredClone(seed)
        const { active, history } = s.tour.director
        issue(s, 'assign', s.tour.team, order)
        if (active.focus !== focus) issue(s, 'focus', focus)
        if (borrow) issue(s, 'borrow', s.routine[2].id)
        const before = structuredClone(s)
        const predicted = forecast(s)
        assert.equal(predicted.length, 2)
        assert.deepEqual(s, before)
        outcomes.add(JSON.stringify(times(predicted)))
        elapse(s, Math.max(...active.jobs.map((j) => j.due)) - s.time + 1)
        assert.equal(history.length, 2)
        assert.deepEqual(
          times([...history].sort((a, b) => a.index - b.index)),
          times(predicted),
          [order, focus, borrow].join(' '),
        )
      }
    }
  }
  assert.ok(outcomes.size > 1)
})

test('concentrating speeds the focused desk at a cost to incoming calls and crew fatigue', () => {
  const { s } = firstDetail()
  const { jobs } = s.tour.director.active
  const together = structuredClone(s),
    split = structuredClone(s)
  issue(together, 'assign', 0, jobs[0].desk)
  issue(split, 'assign', 0, jobs[1].desk)
  assert.ok(concentrated(together))
  assert.ok(!concentrated(split) && !concentrated(s))
  for (const desk of ['idDesk', 'liaison']) {
    assert.equal(jobCost(together, desk), jobCost(s, desk) + 8)
    assert.equal(jobCost(split, desk), jobCost(s, desk))
  }
  const before = jobs.map((j) => j.left)
  function progress(state) {
    elapse(state, HOUR)
    return state.tour.director.active.jobs.map((j, i) => (before[i] - j.left) / 15)
  }
  assert.deepEqual(progress(s), [75, 0])
  assert.deepEqual(progress(together), [90, 0])
  assert.deepEqual(progress(split), [60, 60])
  // Identification is outside both job specialties and still pays for
  // the extra workload at a concentrated desk.
  assert.equal(together.world.fatigue[0], s.world.fatigue[0] + 6)
  assert.equal(split.world.fatigue[0], s.world.fatigue[0])
})

test('an incoming shift can save the second deadline and the estimate survives the handover', () => {
  const run = continuous()
  const { s } = run
  issue(s, 'delegate', 'continuous')
  waitFor(s, startTime(1))
  issue(s, 'take')
  const d = s.tour.director
  issue(s, 'assign', 1, 'rest')
  issue(s, 'assign', 2, 'service')
  const original = forecast(s)
  assert.equal(original[0].ok, false)
  issue(s, 'assign', 2, 'records')
  const planned = forecast(s)
  assert.ok(planned.every((j) => j.ok))
  assert.deepEqual(planned[1], original[1])
  elapse(s, planned[1].at - s.time)
  assert.equal(d.active.focus, 0)
  assert.equal(instruct(s, 'focus', 1), false)
  const copy = restore(run).s
  assert.deepEqual(forecast(copy), planned)
  elapse(copy, planned[0].at - copy.time)
  assert.equal(copy.tour.team, 2)
  assert.deepEqual(copy.tour.director.history.slice(-2), [planned[1], planned[0]])
})

test('the director can answer a command question and return the crew to work without leaving delegation', () => {
  const run = continuous()
  const { s } = run
  assert.equal(instruct(s, 'rule', 1), false)
  issue(s, 'delegate', 'continuous')
  waitFor(s, s.plan.decision)
  assert.equal(s.tour.alert.kind, 'chief')
  assert.equal(instruct(s, 'rule', 3), false)
  assert.equal(s.tour.alert.kind, 'chief')
  issue(s, 'rule', 1)
  assert.equal(s.choice, 1)
  assert.ok(s.tour.auto)
  assert.equal(s.tour.alert, null)
  assert.equal(instruct(s, 'rule', 0), false)
  restore(run)
})

test('the thirteen daily pairs resolve once each, including under continuous delegation', () => {
  for (const auto of [false, true]) {
    const run = continuous(auto ? 19621016 : 0)
    const { s } = run
    if (auto) issue(s, 'delegate', 'continuous')
    waitFor(s, END)
    const d = s.tour.director
    assert.equal(d.active, null)
    assert.equal(d.history.length, 26)
    for (let day = 0; day < 13; day++) {
      const pair = d.history.filter((j) => j.day === day)
      assert.deepEqual(pair.map((j) => j.index).sort(), [0, 1])
      for (const j of pair) {
        assert.equal(typeof j.ok, 'boolean')
        assert.ok(j.at >= day * DAY && j.at <= (day + 1) * DAY)
      }
    }
    restore(run)
  }
})

test('director recalls preserve the four news decisions and filter routine referrals', () => {
  function play(mode) {
    const run = continuous()
    const { s } = run
    issue(s, 'recall', mode)
    issue(s, 'delegate', 'continuous')
    const pages = []
    while (!s.done) {
      elapse(s, END)
      if (s.done) break
      const page = s.tour.alert
      pages.push(page.kind)
      if (page.kind === 'wire') assert.equal(s.tour.director.active.day, s.watch)
      issue(s, 'release')
    }
    restore(run)
    return pages
  }
  const director = play('director')
  assert.equal(director[0], 'flight')
  assert.equal(director.filter((p) => p === 'wire').length, 4)
  assert.equal(director.filter((p) => p === 'assignment').length, 9)
  assert.ok(
    director.filter((p) => p === 'flight').length < play('normal').filter((p) => p === 'flight').length,
  )
  assert.equal(instruct(continuous(0, false).s, 'recall', 'director'), false)
})

test('a shift chief splits the two jobs and deals with fatigue and wear between details', () => {
  const run = continuous(1)
  const { s } = run
  issue(s, 'recall', 'director')
  issue(s, 'delegate', 'continuous')
  for (const id of [0, 1, 2]) issue(s, 'assign', id, 'chief')
  waitFor(s, first)
  const d = s.tour.director
  const predicted = forecast(s)
  assert.ok(predicted.every((j) => j.ok))
  const left = d.active.jobs.map((j) => j.left)
  waitFor(s, s.time + 450)
  assert.deepEqual(
    d.active.jobs.map((j) => j.left),
    left.map((n) => n - 900),
  )
  waitFor(s, first + 4 * 450)
  assert.deepEqual(d.history, predicted)
  assert.equal(d.active, null)
  assert.equal(s.tour.order, 'chief')
  restore(run)
  assert.equal(instruct(continuous(0, false).s, 'assign', 0, 'chief'), false)
})
