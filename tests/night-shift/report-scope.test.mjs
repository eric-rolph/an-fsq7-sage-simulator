import test from 'node:test'
import assert from 'node:assert/strict'
import { create, DAY } from '../../game/center/picture-model.js'
import { crisisSky } from '../../game/center/crisis-sky.js'
import { prepareReport, postReport } from '../../game/center/watch-reports.js'
import {
  reportCode,
  reportEvidence,
  reportHistory,
  reportKind,
  reportPlot,
} from '../../game/center/report-scope.js'

function exercise(day, seed = 0, instruments = true) {
  const s = create(seed)
  s.time = day * DAY + 3600
  s.crisis = { instruments }
  s.selected = null
  s.contacts.forEach((m, i) => {
    // Force the short-history and six-character edge cases on every run.
    m.at = s.time
    m.code = 'ANG' + (123 + i)
  })
  let random = seed
  let names = 600
  const draw = (limit) => {
    random = (Math.imul(1664525, random) + 1013904223) >>> 0
    return Math.floor((random * limit) / 2 ** 32)
  }
  const paper = prepareReport(s, day, draw, () => 'ANG' + names++)
  const t = { paper, marks: [] }
  const contacts = s.contacts.filter((m) => paper.pool.includes(m.id))
  return { s, t, contacts, random, names }
}

function interrogate(s, t, id) {
  s.selected = id
  const rows = reportEvidence(s, t, id)
  const values = {}
  let label
  for (const [field, value] of rows) {
    assert.ok(field.length <= 5 && value.length <= 5)
    if (field) label = field
    values[label] = (values[label] || '') + value
  }
  return values
}

test('Instrument checks retain the issued tracks, transaction and random stream for all thirteen reports', () => {
  for (let seed = 0; seed < 16; seed++)
    for (let day = 0; day < 13; day++) {
      const { t, random, names } = exercise(day, seed)
      const old = exercise(day, seed, false)
      assert.equal(old.random, random)
      assert.equal(old.names, names)
      assert.equal(reportKind(old.t), null)
      for (const key of ['day', 'pool', 'ids', 'changes', 'form'])
        assert.deepEqual(t.paper[key], old.t.paper[key])
      if (day === 0) assert.deepEqual(t.paper, old.t.paper)
      else assert.deepEqual(t.paper.rows, [])
    }
})

test('The categories separate fresh diamonds from reported tracks and drill crosses from live flights', () => {
  for (const day of [1, 2, 6, 9]) {
    const { s, t, contacts } = exercise(day)
    assert.equal(reportKind(t), 'mark')
    const count = t.paper.form === 'count'
    const marks = contacts.filter((m) =>
      count ? reportCode(t, m) === 'UNK' : reportCode(t, m).startsWith('EX'),
    )
    assert.deepEqual(marks.map((m) => m.id).sort(), t.paper.ids)
    const other = contacts.filter((m) => !marks.includes(m))
    assert.ok(other.every((m) => (count ? m.code === 'RPT' : m.code.startsWith('ANG'))))
    const before = other.map((m) => m.code)
    postReport(s, t)
    assert.deepEqual(
      other.map((m) => m.code),
      before,
    )
    assert.ok(marks.every((m) => m.code === (count ? 'RPT' : 'SIM')))
  }
})

test('One digital reply at a time identifies amended names and withdrawals independently of markings', () => {
  for (const day of [3, 5, 7, 8, 11, 12]) {
    for (let seed = 0; seed < 16; seed++) {
      const { s, t, contacts } = exercise(day, seed)
      assert.equal(reportKind(t), 'read')
      let restored = 0,
        withdrawn = 0
      for (const { id, code } of contacts) {
        assert.deepEqual(reportEvidence(s, t, id), [])
        const reply = interrogate(s, t, id)
        if (reply.RCPT) {
          if (reply.RCPT !== 'YES') t.marks.push(id)
          if (reply.RCPT === 'WDRN') withdrawn++
        } else {
          assert.equal(reply.PLAN.length, 6)
          if ((reply.AMEND || reply.PLAN) !== code) t.marks.push(id)
          if (reply.AMEND === code && reply.PLAN !== code) restored++
        }
        assert.deepEqual(interrogate(s, t, id), reply)
      }
      assert.equal(restored, day === 11 ? 1 : 0)
      assert.equal(withdrawn, [8, 12].includes(day) ? 1 : 0)
      assert.deepEqual(t.marks.sort(), t.paper.ids)
    }
  }
})

test('A duplicated name belongs to the earlier plots. The 26th also has an unrelated fresh return.', () => {
  for (const day of [4, 10]) {
    const { s, t, contacts } = exercise(day)
    const sky = crisisSky(s, {})
    assert.equal(reportKind(t), 'mark')
    let fresh = 0
    for (const m of contacts) {
      const original = sky.plot(m.slot, m)
      assert.equal(original.trail.length, 0)
      const plot = reportPlot(t, m, original)
      assert.equal(plot.x, original.x)
      assert.equal(plot.y, original.y)
      if (plot.trail.length) {
        assert.equal(reportHistory(t, m, plot), 'Earlier plots')
        assert.deepEqual(plot.trail, sky.plot(m.slot, { ...m, at: s.time - 48 }).trail)
      } else {
        assert.equal(reportHistory(t, m, plot), 'Fresh return')
        fresh++
        if (contacts.filter((p) => p.code === m.code).length > 1) t.marks.push(m.id)
      }
    }
    assert.equal(fresh, day === 4 ? 2 : 3)
    assert.deepEqual(t.marks.sort(), t.paper.ids)
    const outside = { id: '00' }
    const sample = { x: 7, y: 8, trail: [[6, 5]] }
    assert.equal(reportPlot(t, outside, sample), sample)
    assert.equal(reportHistory(t, outside, sample), '')
  }
})
