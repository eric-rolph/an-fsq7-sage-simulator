import test from 'node:test'
import assert from 'node:assert/strict'
import {
  create,
  DAY,
  HOUR,
  nextStop,
  issue,
  advance,
  END,
  save,
  restore,
} from '../../game/center/picture-model.js'
import { touchOpening } from '../../game/center/midnight.js'
import { watchSituation, lastTransfer } from '../../game/center/watch-story.js'
import { final } from '../../game/center/picture-panels.js'
import { dispatches } from '../../game/center/sector-duties.js'

test('The idle console at 04:47:52 reports what happened to 47 and the standby', () => {
  const s = create()
  s.time = (4 * 3600 + 47 * 60 + 52) / 8
  s.tour.director.history = [
    { day: 0, index: 0, desk: 'phones', ok: true },
    { day: 0, index: 1, desk: 'service', ok: false },
  ]
  const before = structuredClone(s)
  assert.match(watchSituation(s), /took 47.+Frank left the standby/)
  assert.deepEqual(s, before)
  s.tour.director.history[1].ok = true
  s.crisis = { book: [{ day: 0, flight: { cost: 4 } }] }
  assert.match(watchSituation(s), /Ruth.+59/)
  s.tour.director.history[0].ok = false
  assert.match(watchSituation(s), /Both centers counted 47/)
})

test('The crew does not hear public news early and remembers the two overtime decisions', () => {
  const s = create()
  for (const [day, item] of dispatches.entries()) {
    s.watch = day
    s.time = DAY * day + item.hour * HOUR
    s.wire = Math.max(0, day - 1)
    if (day <= 6)
      assert.doesNotMatch(watchSituation(s), /Kennedy|Cuba|quarantine|Moscow|moving to other fields/)
    if (day === 12) assert.doesNotMatch(watchSituation(s), /agreed/)
    s.wire = day
    assert.ok(watchSituation(s).length > 10)
    if (day === 12) assert.match(watchSituation(s), /agreed/)
  }
  s.watch = 11
  const alternatives = new Set()
  for (const reliefCrew of [true, false])
    for (const crossCheck of [true, false]) {
      s.crisis = { book: [], reliefCrew, crossCheck }
      alternatives.add(watchSituation(s))
    }
  assert.equal(alternatives.size, 4)
})

test('The final receipt preserves the signed list despite track number reuse and can remain unsigned', () => {
  const s = create()
  s.reports = [{ day: 12, ok: false, ids: ['31', '78', '95'] }]
  assert.doesNotMatch(lastTransfer(s), /Boston kept|31|78|95/)
  Object.assign(s.reports[0], { ok: true, corrected: { ok: true } })
  s.contacts.push({ id: '31', code: 'AF000' })
  s.tour.director.history = [
    { day: 12, desk: 'phones', ok: true },
    { day: 12, desk: 'records', ok: true },
  ]
  assert.match(lastTransfer(s), /31, 78 and 95.+correction reached both centers/)
  assert.doesNotMatch(lastTransfer(s), /AF000/)
  s.tour.director.history[0].ok = false
  assert.match(lastTransfer(s), /Bill left the other sector/)
})

test('The handover describes the actual landing and never discloses a hidden identity', () => {
  const s = create()
  const order = (k, v) => assert.ok(issue(s, k, v), v)
  order('scenario', 'sector/64')
  touchOpening(s, '47')
  order('file', 'post')
  nextStop(s)
  touchOpening(s, '59')
  for (const v of ['neighbor', 'visual', 'JACK', 'assign']) order('air', v)
  const f = s.crisis.book[0].flight
  for (let i = 0; i < 60 && f.seat !== 'cockpit'; i++) advance(s, 1)
  order('air', 'shape')
  order('air', 'routine')
  advance(s, END)
  order('air', 'finish')
  const receipt = final(s)
  assert.match(receipt, /Track 59 · Four engines, markings unknown/)
  assert.match(receipt, /Jack landed at home. Tom landed at another field./)
  assert.doesNotMatch(receipt, /Soviet bomber|a Bear/)
  assert.ok(receipt.indexOf('Jack landed') < receipt.indexOf('Tracks accepted'))
  assert.equal(final(restore(save(s))), receipt)
})
