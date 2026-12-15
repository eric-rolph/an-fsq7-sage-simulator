import test from 'node:test'
import assert from 'node:assert/strict'
import { session, restoreLive } from '../../game/center/live-save.js'
import { tick, selected, advanceToEvent, hasReply } from '../../game/center/live-model.js'

function verify(run) {
  const tape = JSON.stringify(run.snapshot())
  const copy = restoreLive(tape)
  assert.deepEqual(copy.state, run.state)
  assert.equal(JSON.stringify(copy.snapshot()), tape)
  return copy
}
function jump(run) {
  const t = run.state.time
  advanceToEvent(run.state)
  run.remember(run.state.time - t)
}

test('career transcript reproduces each outcome, upgrades, extra action, queue and heat through certification', () => {
  let run = session(1234)
  for (const grant of ['clerk', 'cooling', null]) {
    assert.ok(run.dispatch('start'))
    let s = run.state
    assert.equal(run.dispatch('plant', ['boost', 1]), false)
    assert.ok(run.dispatch('aid', [1, true]))
    if (s.level === 0) assert.ok(run.dispatch('plant', ['move', [3, 1]]))
    while (!s.finished) {
      if (s.plant.heat[s.plant.duty === 'A' ? 0 : 1] >= 76)
        run.dispatch('plant', ['duty', s.plant.duty === 'A' ? 'B' : 'A'])
      if (s.time >= 65 && s.favor === null) run.dispatch('favor', true)
      const c = selected(s)
      if (!c) {
        jump(run)
        continue
      }
      if (!s.opened) for (const id of c.targets) assert.ok(run.dispatch('mark', id))
      if (c.reply && s.rings > 0 && c.repliedAt === undefined) {
        assert.ok(run.dispatch('ring'))
        verify(run)
        continue
      }
      if (c.repliedAt !== undefined && !hasReply(s, c)) {
        jump(run)
        continue
      }
      assert.ok(run.dispatch('file', hasReply(s, c) ? c.confirmed : c.finding))
    }
    run = verify(run)
    if (grant) assert.ok(run.dispatch('upgrade', grant))
  }
  assert.equal(run.state.level, 2)
  assert.equal(run.state.previous.length, 2)
  assert.ok(run.dispatch('retry'))
  assert.equal(run.state.time, 0)
  assert.equal(run.state.calls[0].filed, null)
  assert.equal(run.state.actions, 5)
  verify(run)
})

test('daily replay restores a partially read file and late unfinished watch without adding time', () => {
  const run = session(19631001, 'daily')
  run.dispatch('start')
  const s = run.state
  assert.ok(run.dispatch('mark', s.calls[0].targets[0]))
  assert.ok(
    run.dispatch(
      'file',
      s.calls[0].options.find((v) => v !== s.calls[0].finding),
    ),
  )
  assert.ok(run.dispatch('review'))
  verify(run)
  for (let i = 0; i < 240; i++) {
    tick(s)
    run.remember(1)
  }
  assert.equal(s.finished, true)
  assert.equal(run.dispatch('upgrade', 'clerk'), false)
  assert.equal(run.snapshot().tape.at(-1), 240)
  verify(run)
  run.dispatch('retry')
  assert.deepEqual(run.snapshot().tape, [])
  verify(run)
})
test('invalid tape entries are rejected without trusting archived labels or answers', () => {
  for (const tape of [
    [-1],
    [['start'], 241],
    [1],
    [['award', 500]],
    [['start'], ['mark', '<button>']],
    [['upgrade', 'staff']],
  ]) {
    assert.throws(() => restoreLive(JSON.stringify({ mode: 'career', seed: 4, tape })))
  }
})
