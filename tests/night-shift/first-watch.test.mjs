import assert from 'node:assert/strict'
import test from 'node:test'
import { continuous, recover, snapshot, instruct } from '../../game/center/continuous-model.js'
import { firstCall, focusGlass, openingVoice, outcomeSheet, stepDesk } from '../../game/center/first-watch.js'
import { sectorView } from '../../game/center/sector-tube.js'

test('advancing at the desk waits for a reply and keeps the next unanswered case on screen', () => {
  const { s } = continuous()
  const frame = sectorView(s)
  const t = firstCall(s)
  focusGlass(frame, s)
  assert.deepEqual(frame.guide, [t.id])
  assert.deepEqual(
    frame.records.filter((r) => r.lines.length).map((r) => r.id),
    [t.id],
  )
  assert.equal(stepDesk(s, null), t.id)
  assert.equal(s.time, 0)
  assert.deepEqual(openingVoice(t), ['mail-ring'])
  assert.ok(instruct(s, 'ask', t.id, 'idDesk'))
  assert.equal(stepDesk(s, t.id), t.id)
  assert.deepEqual(openingVoice(t), ['mail-slip'])
  const at = s.time
  stepDesk(s, t.id)
  assert.equal(s.time, at)
  assert.ok(instruct(s, 'file', t.id, 'known'))
  assert.deepEqual(openingVoice(t), ['mail-post'])
  assert.equal(stepDesk(s, t.id), 'C54')
  assert.deepEqual(openingVoice(firstCall(s)), ['charter-ring'])
})

test('a result stop does not manufacture a recall or alter the saved tour', () => {
  const run = continuous()
  const { s } = run
  assert.ok(instruct(s, 'delegate', 'watch'))
  for (let i = 0; i < 10 && s.tour.director.history.length < 2; i++) {
    stepDesk(s)
    if (s.tour.alert) {
      if (s.tour.director.active) assert.ok(instruct(s, 'assign', 0, 'service'))
      assert.ok(instruct(s, 'release'))
    }
  }
  const jobs = s.tour.director.history
  assert.equal(jobs.length, 2)
  assert.equal(s.time, jobs.at(-1).at)
  assert.equal(s.tour.alert, null)
  const report = outcomeSheet(s)
  assert.equal(report.voice, 'glove-found')
  assert.match(report.body, /Help Jean find the glove/)
  assert.match(report.body, /Help Frank check the backup/)
  assert.deepEqual(outcomeSheet(recover(snapshot(run)).s), report)
})

test('emergency-only delegation files job results without interrupting the shift', () => {
  const { s } = continuous()
  assert.ok(instruct(s, 'recall', 'urgent'))
  assert.ok(instruct(s, 'delegate', 'watch'))
  for (let i = 0; i < 20; i++) {
    stepDesk(s)
    assert.ok(s.tour.alert)
    if (s.tour.alert.kind === 'relief') break
    assert.ok(s.tour.alert.critical)
    assert.ok(instruct(s, 'release'))
  }
  assert.equal(s.tour.alert.kind, 'relief')
  assert.equal(s.tour.director.history.length, 2)
})
