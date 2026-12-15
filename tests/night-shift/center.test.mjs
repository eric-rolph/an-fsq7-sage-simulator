import test from 'node:test'
import assert from 'node:assert/strict'
import {
  activeReports,
  advance,
  canCompare,
  issue,
  project,
  record,
  reserve,
  startWatch,
  timeAt,
  watches,
} from '../../game/center/model.js'

test('moving operators conserves the roster and keeps every floor staffed', () => {
  const s = startWatch()
  assert.equal(reserve(s), 1)
  assert.equal(issue(s, 'remove', 0), false)
  assert.equal(issue(s, 'add', 2), true)
  assert.equal(issue(s, 'add', 3), false)
  assert.equal(issue(s, 'remove', 3), true)
  assert.equal(issue(s, 'add', 2), true)
  assert.deepEqual(s.crew, [1, 1, 4, 1])
  assert.equal(reserve(s), 0)

  const extra = startWatch(0, ['staff'])
  assert.equal(reserve(extra), 2)
  issue(extra, 'remove', 3)
  issue(extra, 'add', 2)
  issue(extra, 'add', 2)
  assert.equal(reserve(extra), 1)
  assert.equal(issue(extra, 'add', 2), false)
  assert.equal(project(extra).cap[1], 0) // Command supervises the new hire.
  const visitors = advance(advance(extra))
  assert.equal(project(visitors).cap[1], 0) // Escort duty cannot create negative work.
  assert.equal(project(advance(visitors)).cap[1], 1)
})

test('a call costs capacity now, supplies two turns of help and preserves the desk action', () => {
  let s = advance(startWatch())
  const before = project(s)
  assert.equal(issue(s, 'call'), true)
  assert.equal(project(s).cap[0], before.cap[0] - 1)
  assert.equal(s.orders, null)
  for (let i = 0; i < 2; i++) {
    s = advance(s)
    assert.equal(project(s).cap[0], s.crew[0] + 1)
  }
  s = advance(s)
  assert.equal(project(s).cap[0], s.crew[0])
  assert.equal(issue(s, 'call'), false)
})

test('a partially reviewed card still contributes its own work to the display forecast', () => {
  const p = project(startWatch(1))
  assert.equal(p.queues[0], 3)
  assert.equal(p.used[0], 1)
})

test('priority sends a different report through the same bottleneck for one turn', () => {
  const s = startWatch()
  assert.equal(project(s).bottleneck, 0)
  assert.equal(issue(s, 'priority', 103), false)
  assert.equal(issue(s, 'priority', 102), true)
  const next = advance(s)
  assert.deepEqual(next.log[0].signed, ['Boston roll call'])
  assert.deepEqual(next.log[0].late, ['Console trial'])
  assert.equal(next.priority, null)
  assert.equal(activeReports(next)[0].id, 101)
})

test('grants change their specific capacities without creating operators', () => {
  const baseline = project(startWatch(1))
  for (const [grant, floor] of [
    ['terminal', 0],
    ['clerk', 1],
    ['line', 3],
  ]) {
    const plan = project(startWatch(1, [grant]))
    const expected = [...baseline.cap]
    expected[floor]++
    assert.deepEqual(plan.cap, expected)
    assert.equal(plan.s.total, baseline.s.total)
  }
  const cool = project(startWatch(1, ['cooling']))
  assert.equal(cool.s.heat[0], baseline.s.heat[0] - 12)
  assert.equal(cool.s.heat[1], 0)
})

test('a successful proof saves two display units, while a mistake leaves the crew to check the card', () => {
  const s = startWatch()
  assert.equal(issue(s, 'proof', 102), false) // No dispute.
  assert.equal(issue(s, 'proof', 103), false) // Not yet received.
  assert.equal(issue(s, 'proof', 101), true)
  assert.equal(issue(s, 'patch', 102), false)
  assert.equal(issue(s, 'add', 0), true) // Staffing remains available.
  const signed = advance(s)
  assert.deepEqual(signed.reports[0].result, { status: 'Signed', credit: 2, turn: 1 })

  const error = startWatch()
  issue(error, 'mistake', 101)
  assert.equal(issue(error, 'proof', 101), false)
  const pending = advance(error)
  assert.equal(pending.reports[0].review, 1)
  assert.deepEqual(pending.log[0].late, ['Console trial'])
  const checked = advance(pending)
  assert.deepEqual(checked.log[1].checked, ['Console trial'])
  assert.equal(checked.reports[0].result, null)
  const late = advance(advance(checked))
  assert.equal(late.reports[0].result.status, 'Late')
  assert.equal(late.reports[0].result.credit, 1)
})

test('patching removes telephone work only, and a provisional filing cannot score again', () => {
  const patch = startWatch()
  assert.equal(issue(patch, 'patch', 102), true)
  assert.deepEqual(patch.reports[1].work, [1, 1, 2, 0])
  assert.equal(project(patch).used[3], 0)
  const s = startWatch()
  assert.equal(issue(s, 'provisional', 102), false)
  assert.equal(issue(s, 'provisional', 101), true)
  assert.equal(s.score, 1)
  assert.deepEqual(
    activeReports(s).map((r) => r.id),
    [102],
  )
  const next = advance(s)
  assert.equal(next.score, 3)
  assert.equal(record(next).provisional, 1)
  assert.equal(issue(next, 'provisional', 101), false)
})

test('relief is temporary and limited to two uses per watch', () => {
  let s = startWatch()
  assert.equal(issue(s, 'relief', 4), false)
  assert.equal(issue(s, 'relief', 0), true)
  assert.equal(project(s).cap[0], 3)
  s = advance(s)
  assert.equal(project(s).cap[0], 1)
  assert.equal(issue(s, 'relief', 0), true)
  assert.equal(issue(advance(s), 'relief', 0), false)
})

test('comparison verifies a computed report but heats the spare, and a switch costs throughput', () => {
  const s = startWatch(1)
  const solo = project(s)
  assert.deepEqual(solo.verified, [])
  assert.equal(issue(s, 'compare'), true)
  const pair = project(s)
  assert.deepEqual(pair.verified, ['Core census'])
  assert.ok(pair.s.heat[1] > solo.s.heat[1])
  assert.equal(pair.gain, 2)
  assert.equal(issue(s, 'duty', 'B'), true)
  const switched = project(s)
  assert.equal(switched.cap[2], pair.cap[2] - 1)
  assert.deepEqual(switched.verified, []) // One computer unit is still pending.
})

test('overheating throttles work and forces a handoff, and a reserved half stays unavailable', () => {
  let s = startWatch(1)
  issue(s, 'compare')
  s = advance(s)
  assert.equal(s.heat[0], 80)
  assert.equal(project(s).cap[2], 1)
  s = advance(s)
  assert.equal(s.heat[0], 100)
  assert.equal(s.duty, 'B')
  assert.equal(s.compare, false)
  assert.equal(canCompare(s), false)
  s = advance(s)
  assert.ok(s.heat[0] < 100)
  assert.equal(s.duty, 'A')
  assert.equal(issue(s, 'duty', 'B'), false)
  assert.equal(issue(s, 'compare'), false)
})

// Reproducible plans using only player commands and no grants. Crew arrays are
// ordered display, command, computer, telephone. Omitted settings carry over.
const plans = [
  [
    { crew: [2, 2, 1, 2], order: ['proof', 101] },
    { crew: [2, 1, 2, 2], order: ['proof', 103] },
    { crew: [1, 2, 3, 1] },
    { crew: [1, 2, 1, 3], order: ['proof', 105] },
    {},
    { crew: [2, 2, 1, 2] },
  ],
  [
    { crew: [3, 1, 2, 1], order: ['patch', 202] },
    { crew: [2, 1, 2, 2], duty: 'B', order: ['relief', 2] },
    { crew: [1, 1, 3, 2], order: ['provisional', 203] },
    { crew: [1, 3, 1, 2], order: ['proof', 205], priority: 206 },
    { crew: [3, 1, 2, 1], order: ['patch', 207] },
    { crew: [4, 1, 1, 1], duty: 'B', order: ['proof', 208], priority: 208 },
    { crew: [1, 3, 2, 1], order: ['patch', 209], priority: 209 },
    { duty: 'A', compare: true },
  ],
  [
    { crew: [2, 2, 2, 1], compare: true, order: ['patch', 302] },
    { crew: [2, 1, 2, 2], duty: 'B', compare: false, order: ['patch', 303] },
    { crew: [1, 1, 3, 2], order: ['provisional', 303] },
    { crew: [1, 3, 2, 1], order: ['proof', 307] },
    { crew: [1, 1, 4, 1], order: ['patch', 307], priority: 307 },
    { crew: [2, 2, 1, 2], order: ['relief', 0], priority: 308 },
    { crew: [1, 2, 3, 1], order: ['patch', 310], priority: 310 },
    { crew: [3, 1, 2, 1], order: ['provisional', 305] },
    { crew: [2, 3, 1, 1], priority: 313 },
  ],
]

function planTurn(s, { crew, duty, compare = s.compare, order, priority }) {
  const command = (...args) => assert.ok(issue(s, ...args), timeAt(s) + ' ' + args.join(' '))
  if (crew) {
    crew.forEach((n, i) => {
      while (s.crew[i] > n) command('remove', i)
    })
    crew.forEach((n, i) => {
      while (s.crew[i] < n) command('add', i)
    })
  }
  if (duty) command('duty', duty)
  if (compare !== s.compare) command('compare')
  if (priority) command('priority', priority)
  if (order) command(...order)
}

for (const [index, watch] of watches.entries()) {
  test(watch.name + ' is winnable without grants and every forecast matches the log', () => {
    let s = startWatch(index)
    for (const turn of plans[index]) {
      planTurn(s, turn)
      const before = structuredClone(s)
      const preview = project(s)
      assert.deepEqual(s, before)
      s = advance(s)
      const entry = s.log.at(-1)
      for (const key of ['cap', 'used', 'checked', 'verified']) assert.deepEqual(entry[key], preview[key])
      assert.deepEqual(
        entry.signed,
        preview.signed.map((r) => r.name),
      )
      assert.deepEqual(
        entry.late,
        preview.late.map((r) => r.name),
      )
      assert.deepEqual(entry.heat, preview.s.heat)
      assert.equal(entry.score, before.score + preview.gain)
      assert.equal(s.score, entry.score)
    }
    assert.equal(s.done, true)
    assert.equal(s.log.length, watch.turns)
    assert.equal(record(s).passed, true)
    assert.equal(
      s.score,
      s.reports.reduce((sum, r) => sum + r.result.credit, 0),
    )
    assert.equal(issue(s, 'remove', 0), false)
    assert.equal(advance(s), s)
  })
}

test('an unattended watch closes with unfiled reports worth zero and no passing grade', () => {
  let s = startWatch(2)
  while (!s.done) s = advance(s)
  assert.equal(timeAt(s, 9), '00:00')
  assert.equal(record(s).passed, false)
  const held = s.reports.filter((r) => r.result.status === 'Unfiled')
  assert.ok(held.length > 0)
  assert.equal(record(s).held, held.length)
  assert.ok(held.every((r) => r.result.credit === 0 && r.result.turn === null))
})
