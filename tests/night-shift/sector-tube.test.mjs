import assert from 'node:assert/strict'
import test from 'node:test'
import { sectorView } from '../../game/center/sector-tube.js'
import { sectorSymbol } from '../../game/center/glass-ink.js'
import { advance, briefing, nights, send, started } from '../../game/center/sector-model.js'

function watch(time = 15, count = 1) {
  const tracks = Array.from({ length: count }, (_, i) => ({
    id: 'A' + (17 + i),
    at: 0,
    due: 32 + i,
    name: 'MATS 63',
    tag: '',
    filed: null,
  }))
  return { time, watch: 0, seed: 72, tracks }
}

test('the scope protects the proposed name until the operator confirms it', () => {
  const s = watch()
  const contact = () => sectorView(s).records[0]
  assert.deepEqual(contact().lines, ['A17', 'OPEN'])
  assert.equal(contact().glyph, 'diamond')
  assert.equal(contact().dim, false)
  s.tracks[0].tag = 'ID'
  assert.deepEqual(contact().lines, ['A17', 'ID'])
  s.time = 17
  assert.deepEqual(contact().lines, ['A17', 'ID', '15S'])
  assert.deepEqual(sectorView(s).guide, ['A17'])
  s.tracks[0].closed = true
  assert.deepEqual(contact().lines, ['A17', 'LATE'])
  assert.equal(contact().dim, true)
  const filings = [
    ['known', 'circle', 'MAT63'],
    ['unknown', 'reported', 'UNK'],
    ['help', 'cross', 'AID'],
    ['handoff', 'chevron', 'OUT'],
  ]
  for (const [filed, glyph, label] of filings) {
    s.tracks[0].filed = filed
    assert.equal(contact().glyph, glyph)
    assert.deepEqual(contact().lines, ['A17', label])
    assert.equal(contact().urgent, false)
  }
  s.tracks[0].correct = false
  assert.deepEqual(contact().lines, ['A17', 'ERR'])
  assert.equal(contact().compact, false)
})

test('the command request has one matching flight code even on a crowded glass', () => {
  for (const watch of [0, 1, 2]) {
    for (const seed of [0, 1, 2]) {
      const s = started(seed, watch)
      advance(s, nights[watch].briefAt)
      const { code, name } = briefing(s)
      const matches = sectorView(s).records.filter((r) => r.lines[1] === code)
      assert.equal(matches.length, 1)
      assert.equal(matches[0].name, name)
      assert.equal(matches[0].compact, false)
      assert.equal(send(s, 'show', matches[0].id), true)
      assert.equal(s.brief, 'sent')
    }
  }
})

test('line activity, fresh replies and briefings remain visible under the appropriate filter', () => {
  const s = watch(12, 4)
  s.tracks[0].filed = 'handoff'
  s.tracks[2].pending = true
  s.tracks[3].unread = true
  const all = sectorView(s, { guide: ['A17'] })
  const calls = sectorView(s, { filter: 'calls' })
  const open = sectorView(s, { filter: 'open' })
  assert.deepEqual(all.guide, ['A17', 'A20'])
  assert.deepEqual(calls.records, all.records.slice(2, 4))
  assert.deepEqual(open.records, all.records.slice(1, 4))
  assert.equal(calls.records[0].queued, true)
  assert.equal(calls.records[0].lines[1], 'WAIT')
  assert.equal(calls.records[1].fresh, true)
  assert.equal(calls.records[1].lines[1], 'CALL')
  const traffic = all.records.slice(4)
  assert.equal(traffic.length, 5)
  assert.deepEqual(traffic, sectorView(watch(12)).records.slice(1))
  assert.ok(traffic.every((r) => r.background && r.name && r.dim && r.glyph === 'circle'))
})

test('zoom can follow the selected aircraft or inspect a fixed location', () => {
  const s = watch()
  const selected = 'B12'
  const view = { selected, zoom: 2, reduced: true, labels: false }
  const before = sectorView(s, view)
  assert.equal(before.reduced, true)
  assert.equal(before.labels, false)
  const { x, y } = before.records.find((r) => r.id === selected)
  assert.deepEqual(before.center, { x, y })
  s.time += 10
  assert.notDeepEqual(sectorView(s, view).center, before.center)
  assert.deepEqual(sectorView(s, { ...view, center: before.center }).center, before.center)
})

test('every point stays on the glass with room for the pen throughout a full watch', () => {
  const s = watch(0, 9)
  for (s.watch = 0; s.watch < 3; s.watch++) {
    for (s.time = 0; s.time <= 180; s.time++) {
      const { records } = sectorView(s)
      assert.equal(records.length, 14)
      for (const [i, p] of records.entries()) {
        assert.ok(Math.hypot(p.x - 500, p.y - 500) < 410)
        assert.equal(p.trail.length, 9)
        for (const q of records.slice(0, i)) {
          assert.ok(Math.hypot(q.x - p.x, q.y - p.y) > 140)
        }
      }
    }
  }
})

test('the five status glyphs stay distinct with text suppressed', () => {
  const drawings = new Set()
  for (const glyph of ['diamond', 'circle', 'cross', 'chevron', 'reported']) {
    const strokes = []
    const c = { globalAlpha: 1 }
    for (const method of [
      'save',
      'restore',
      'translate',
      'scale',
      'moveTo',
      'lineTo',
      'arc',
      'beginPath',
      'closePath',
      'stroke',
      'fillRect',
    ]) {
      c[method] = (...args) => strokes.push([method, ...args])
    }
    sectorSymbol(c, { glyph, x: 10, y: 10, vx: 0, vy: 0 }, 3, false)
    drawings.add(JSON.stringify(strokes))
  }
  assert.equal(drawings.size, 5)
})
