import test from 'node:test'
import assert from 'node:assert/strict'
import {
  create,
  track,
  current,
  advance,
  issue,
  save,
  restore,
  END,
  nextStop,
  answered,
  selectedAll,
} from '../../game/center/picture-model.js'
import { consoleSlip, frame } from '../../game/center/picture-console.js'

const send = (s, k, v = '') => assert.equal(issue(s, k, v), true, k + ' ' + v + ' @ ' + s.time)
function mark(s, t) {
  for (const id of t.ids) if (!t.marks.includes(id)) send(s, 'pen', id)
}
function returnToCrew(s) {
  send(s, 'delegate')
  advance(s, END)
}
function solve(s) {
  const t = current(s)
  assert.ok(t)
  if (s.outcome) send(s, 'queue', String(t.serial))
  for (const id of t.ids) assert.ok(track(s, id))
  mark(s, t)
  if (t.ready == null) send(s, 'request')
  while (!answered(s, t) && !s.alerts.length && s.queue.includes(t)) {
    if (current(s) !== t) send(s, 'queue', String(t.serial))
    nextStop(s)
  }
  if (s.alerts.length || !s.queue.includes(t)) return
  send(s, 'queue', String(t.serial))
  send(s, 'file', t.answer)
}
test('the first plotted identity is carried through both corrections and custody', () => {
  const s = create()
  assert.equal(track(s, '47').code, 'UNK')
  assert.equal(issue(s, 'request'), false)
  send(s, 'pen', '47')
  send(s, 'request')
  assert.equal(issue(s, 'file', 'post'), false)
  nextStop(s)
  send(s, 'file', 'unknown')
  assert.ok(current(s).tried)
  send(s, 'file', 'post')
  assert.equal(track(s, '47').code, 'AF261')
  nextStop(s)
  send(s, 'pen', '59')
  assert.equal(issue(s, 'request'), false)
  send(s, 'pen', '47')
  assert.deepEqual(frame(s, {}).links, [['59', '47']])
  send(s, 'request')
  nextStop(s)
  send(s, 'file', '59')
  assert.equal(track(s, '59').code, 'UNK')
  assert.equal(track(s, '47').code, 'AF261')
  nextStop(s)
  solve(s)
  assert.equal(track(s, '47').held, true)
  assert.deepEqual(restore(save(s)), s)
})
test('only a correct set on the shared display counts, a disputed entry returns later', () => {
  const s = create(77)
  for (let i = 0; i < 3; i++) {
    solve(s)
    nextStop(s)
  }
  assert.equal(current(s).kind, 'summary')
  const t = current(s)
  mark(s, t)
  send(s, 'pen', t.ids[0])
  assert.equal(selectedAll(t), false)
  send(s, 'file', 'send')
  assert.equal(s.world.backlog[0].id, t.id)
  assert.equal(track(s, t.id).code, 'REV')
  assert.ok(s.outcome.text.includes('Missing from your count · ' + t.id))
  assert.deepEqual(restore(save(s)), s)
})
test('a paused job board can lend time to the console and the returned entry updates that same plan', () => {
  const s = create()
  for (let i = 0; i < 3; i++) {
    solve(s)
    if (i < 2) nextStop(s)
  }
  returnToCrew(s)
  assert.deepEqual(s.alerts, ['plan'])
  send(s, 'ack')
  send(s, 'focus', '1')
  send(s, 'cover')
  const p = s.tour.director.active,
    before = p.jobs[1].left
  solve(s)
  assert.equal(s.outcome.released, 30)
  assert.ok(p.jobs[1].left <= before - 450)
  assert.deepEqual(s.alerts, ['plan'])
  assert.deepEqual(restore(save(s)), s)
})

for (const mode of ['command', 'shift', 'quiet']) {
  test('all thirteen days · ' + mode + ' · thirty-nine watches and deterministic handover', () => {
    const s = create(36)
    send(s, 'mode', mode)
    for (let i = 0; !s.done && i < 1000; i++) {
      const action = s.alerts[0]
      assert.ok(s.contacts.every((m) => m.slot >= 0 && m.slot < 14))
      assert.equal(new Set(s.contacts.map((m) => m.id)).size, s.contacts.length)
      assert.equal(new Set(s.contacts.map((m) => m.slot)).size, s.contacts.length)
      assert.doesNotMatch(consoleSlip(s), /glove|mail flight|mercy|charter group|pilot/i)
      if (action) {
        send(s, 'ack')
        if (action === 'plan') send(s, 'order', s.tour.team + '-chief')
        if (action === 'machine') send(s, 'swap')
      } else if (!s.tour.auto && current(s)) {
        solve(s)
        if (s.alerts.length) continue
        if (!s.queue.length) send(s, 'delegate')
      } else returnToCrew(s)
      if (s.tour.auto && !s.done && !s.alerts.length) advance(s, END)
    }
    assert.equal(s.time, END)
    assert.equal(s.tour.history.length, 39)
    assert.equal(s.tour.director.history.length, 26)
    assert.equal(s.wire, 12)
    assert.deepEqual(restore(save(s)), s)
  })
}
test('the clock stops at the same event regardless of time compression', () => {
  const s = create(54),
    other = create(54)
  for (const x of [s, other]) {
    send(x, 'mode', 'quiet')
    send(x, 'delegate')
  }
  advance(s, END)
  while (!other.alerts.length && other.tour.auto) advance(other, 17)
  assert.deepEqual(s, other)
  assert.throws(() => restore(JSON.stringify({ ...JSON.parse(save(s)), time: END + 1 })))
})
