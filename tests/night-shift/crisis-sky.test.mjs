import assert from 'node:assert/strict'
import test from 'node:test'
import { standing } from '../../game/center/crisis-sky.js'
import { sectorView } from '../../game/center/sector-tube.js'

function day(watch = 0, count = 1) {
  const world = { pressure: watch % 6, weather: 'wind', trust: 56 }
  const seed = 0xfffffffe
  const tracks = Array.from({ length: count }, (_, i) => ({
    id: 'N' + (15 + i),
    at: 0,
    due: 90,
    name: 'Survey 21',
    filed: null,
    closed: false,
    tag: '',
  }))
  return {
    watch,
    seed,
    time: 20,
    world,
    tracks,
    plan: { basePressure: world.pressure },
    routine: standing(seed, watch, world.pressure, world.weather, world.trust),
  }
}
const mark = (s, id, view) => sectorView(s, view).records.find((r) => r.id === id)

test('every standing flight has a distinct pen code and a repeatable name', () => {
  for (const seed of [0, 14, 0xffffffff]) {
    for (let d = 0; d < 13; d++) {
      for (const weather of ['clear', 'wind', 'rain', 'fog']) {
        const f = standing(seed, d, d % 6, weather, d * 8)
        assert.deepEqual(f, standing(seed, d, d % 6, weather, d * 8))
        assert.deepEqual(
          f.map((t) => t.id),
          ['B10', 'B11', 'B12', 'B13', 'B14'],
        )
        assert.equal(new Set(f.map((t) => t.code)).size, 5)
        for (const t of f) {
          assert.match(t.code, /^[A-Z]{2}[0-9]{2}$/)
          assert.ok(t.name.endsWith(t.code.slice(-2)))
          assert.ok(t.background && t.filed === 'known')
        }
      }
    }
  }
})

test('recurring services share the glass with different traffic as conditions change', () => {
  const codes = (...args) => standing(...args).map((t) => t.code)
  const today = codes(32, 0, 0, 'clear', 0)
  const tomorrow = codes(32, 1, 0, 'clear', 0)
  assert.ok(tomorrow.some((code) => today.includes(code)))
  assert.ok(tomorrow.some((code) => !today.includes(code)))
  assert.notDeepEqual(today, codes(32, 0, 5, 'clear', 0))
  assert.notDeepEqual(today, codes(32, 0, 0, 'rain', 0))
  assert.notDeepEqual(today, codes(32, 0, 0, 'clear', 90))
  const s = day()
  s.world.trust = 99
  s.world.pressure = 4
  for (const t of s.routine) assert.deepEqual(mark(s, t.id).lines, [t.id, t.code])
})

test('settled marks depart, disputed and unknowns remain, and the index recovers every flight', () => {
  const s = day(0, 5)
  const results = ['known', 'unknown', 'help', 'handoff', 'known']
  s.tracks.forEach((t, i) =>
    Object.assign(t, { closed: true, stamp: 8, filed: results[i], correct: i !== 4 }),
  )
  const partial = mark(s, 'N15')
  assert.ok(partial.trail.length > 0 && partial.trail.length < 9)
  assert.equal(mark(s, 'N18'), undefined)
  s.world.pressure++
  assert.equal(mark(s, 'N18'), undefined)
  s.time = 55
  assert.equal(mark(s, 'N15'), undefined)
  assert.equal(mark(s, 'N17'), undefined)
  assert.equal(mark(s, 'N16').glyph, 'reported')
  assert.equal(mark(s, 'N19').lines[1], 'ERR')
  assert.ok(mark(s, 'N15', { selected: 'N15' }))
  assert.equal(sectorView(s, { archive: true }).records.length, 10)
  const busy = day(5)
  busy.tracks[0] = s.tracks[0]
  busy.time = 29
  assert.ok(mark(busy, 'N15'))
})

test('returns and revisions join visible sources only when selected and relays only after copying', () => {
  const s = day(3, 2)
  const [a, b] = s.tracks
  Object.assign(a, { origin: 'return', at: 20 })
  Object.assign(b, { origin: 'amend', sourceId: a.id, relay: ['B11', s.routine[1].code] })
  const view = { selected: b.id }
  assert.equal(mark(s, a.id).lines[1], 'RET')
  assert.equal(mark(s, b.id).lines[1], 'REV')
  assert.equal(mark(s, a.id).trail.length, 2)
  s.time += 20
  assert.equal(mark(s, a.id).trail.length, 9)
  assert.deepEqual(sectorView(s).links, [])
  assert.deepEqual(sectorView(s, view).links, [[b.id, a.id]])
  b.relayed = true
  assert.deepEqual(sectorView(s, view).links, [
    [b.id, a.id],
    [b.id, 'B11'],
  ])
  assert.deepEqual(sectorView(s, { ...view, filter: 'open' }).links, [[b.id, a.id]])
  Object.assign(a, { closed: true, correct: true, stamp: 4, filed: 'handoff' })
  assert.deepEqual(sectorView(s, view).links, [[b.id, 'B11']])
  b.closed = true
  assert.deepEqual(sectorView(s, view).links, [])
})

test('subsecond movement respects reduced motion and leaves the original game unchanged', () => {
  const s = day()
  const v = sectorView(s, { phase: 0.25 })
  assert.equal(v.frame, s.time)
  assert.notEqual(v.records[0].x, sectorView(s).records[0].x)
  assert.deepEqual(v, sectorView(s, { phase: 0.49 }))
  assert.deepEqual(sectorView(s, { reduced: true }), sectorView(s, { reduced: true, phase: 0.91 }))
  const q = sectorView(s, { phase: 0.75, selected: 'N15', zoom: 2 })
  const { x, y } = q.records[0]
  assert.deepEqual(q.center, { x, y })
  delete s.world
  const old = sectorView(s, { phase: 0.75, archive: true })
  delete s.routine
  assert.deepEqual(old, sectorView(s))
  assert.equal(old.links, undefined)
  assert.equal(old.records[1].name, 'Northeast 63')
})

test('every pen mark stays in reach and clear of its neighbors for thirteen full watches', () => {
  for (let d = 0; d < 13; d++) {
    const s = day(d, 9)
    for (s.time = 0; s.time <= 180; s.time++) {
      const { records } = sectorView(s, { phase: 0.5 })
      assert.equal(records.length, 14)
      for (const [i, p] of records.entries()) {
        assert.ok(Math.hypot(p.x - 500, p.y - 500) < 412)
        for (const q of records.slice(0, i)) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 140)
      }
    }
  }
})
