import assert from 'node:assert/strict'
import test from 'node:test'
import { sectorView } from '../../game/center/sector-tube.js'
import { standing } from '../../game/center/crisis-sky.js'
import { continuous, elapse, recover, snapshot } from '../../game/center/continuous-model.js'

const day = 10800
const end = 13 * day

function tour(time = 0, count = 9) {
  const tracks = Array.from({ length: count }, (_, slot) => ({
    id: 'A' + (10 + slot),
    slot,
    at: 0,
    due: end,
    name: 'Day mail',
  }))
  const routine = standing(0, 0, 0, 'clear', 64).map((t, i) => ({ ...t, at: -i * 53, until: 350 - i * 53 }))
  return {
    time,
    seed: 0,
    watch: Math.floor(time / day),
    tour: {},
    world: { weather: 'clear' },
    tracks,
    routine,
  }
}
const find = (s, id, opts) => sectorView(s, opts).records.find((r) => r.id === id)
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

test('retiring a case or reordering the roster cannot move a different aircraft', () => {
  const s = tour(day * 3 + 248)
  s.seed = 2213
  const before = sectorView(s).records
  s.tracks.splice(1, 3)
  s.tracks.reverse()
  s.routine.reverse()
  assert.equal(find(s, 'A11'), undefined)
  const after = sectorView(s).records
  for (const r of after)
    assert.deepEqual(
      r,
      before.find((b) => b.id === r.id),
    )
  s.tracks.push({ id: 'Z91', slot: 1, name: 'Day shuttle', at: s.time, due: s.time + 20 })
  assert.equal(gap(find(s, 'Z91'), before[1]), 0)
  assert.equal(find(s, 'Z91').trail.length, 0)
  assert.ok(find(s, 'Z91').fresh)
})

test('the picture moves across midnight and shift changes without a jump or a drift after replay', () => {
  for (let i = 1; i <= 39; i++) {
    const s = tour((i * day) / 3 - 1)
    s.seed = 0xffffffff
    const before = sectorView(s, { phase: 0.75 }).records
    const boundary = sectorView(s, { phase: 1 }).records
    s.time++
    s.watch = Math.floor(s.time / day)
    s.world.weather = 'fog'
    const after = sectorView(s).records
    for (const [index, p] of after.entries()) {
      const distance = gap(p, before[index])
      assert.ok(distance > 0.2 && distance < 0.8)
      assert.equal(gap(p, boundary[index]), 0)
    }
    assert.deepEqual(after, sectorView(structuredClone(s)).records)
  }
})

test('the live schedule can rotate a service and recover the same dots after a reload', () => {
  const run = continuous(28)
  const { s } = run
  const prior = new Map(s.routine.map((t) => [t.id, t.code]))
  elapse(s, 450)
  const { records } = sectorView(s)
  const visible = records.filter((r) => r.background)
  assert.equal(visible.length, 5)
  assert.ok(visible.some((r) => prior.get(r.id) !== r.lines[1]))
  assert.equal(new Set(visible.map((r) => r.lines[1])).size, 5)
  for (const t of s.routine) assert.deepEqual(find(s, t.id).lines, [t.id, t.code])
  assert.deepEqual(sectorView(recover(snapshot(run)).s), sectorView(s))
})

test('all five standing flights keep moving during a quiet hour; rotation starts a new history', () => {
  const s = tour(150, 0)
  const current = sectorView(s).records
  assert.equal(current.length, 5)
  s.time += 40
  for (const r of current) assert.ok(gap(r, find(s, r.id)) > 30)
  const departed = find(s, 'B13')
  assert.ok(departed.trail.length > 0)
  Object.assign(s.routine[3], { at: s.time, until: s.time + 380, name: 'Afternoon Mail 20', code: 'AM20' })
  const arriving = find(s, 'B13')
  assert.deepEqual(arriving.lines, ['B13', 'AM20'])
  assert.equal(gap(departed, arriving), 0)
  assert.equal(arriving.trail.length, 0)
  assert.equal(arriving.fresh, true)
  s.time += 8
  const later = find(s, 'B13')
  assert.deepEqual(later.trail, [[arriving.x, arriving.y]])
  assert.equal(later.fresh, false)
  assert.equal(sectorView(s, { filter: 'open' }).records.length, 0)
})

test('a pinned service keeps its label and relay arc until the roster changes', () => {
  const s = tour(710, 1)
  Object.assign(s.tracks[0], { pending: true, relay: ['B12', s.routine[2].code], relayed: true })
  const selected = 'A10'
  const v = sectorView(s, { selected, zoom: 2, phase: 0.6 })
  const r = v.records[0]
  assert.deepEqual(v.center, { x: r.x, y: r.y })
  assert.deepEqual(v.links, [[selected, 'B12']])
  const witness = v.records.find((p) => p.id === 'B12')
  assert.deepEqual(witness.lines, ['B12', s.routine[2].code])
  const calls = sectorView(s, { filter: 'calls', phase: 0.6, selected })
  assert.deepEqual(calls.records, [r])
  assert.deepEqual(calls.links, [])
})

test('tour countdowns use sector time and motion preferences leave all labels intact', () => {
  const s = tour(128000, 1)
  const t = s.tracks[0]
  Object.assign(t, { at: s.time - 7, origin: 'return' })
  for (const [ticks, label] of [
    [16, undefined],
    [15, '2M'],
    [8, '1M'],
    [7, '56S'],
    [1, '8S'],
  ]) {
    t.due = s.time + ticks
    const r = find(s, t.id)
    assert.equal(r.lines[1], 'RET')
    assert.equal(r.lines[2], label)
    assert.equal(r.urgent, label !== undefined)
  }
  t.origin = 'amend'
  assert.equal(find(s, t.id).lines[1], 'REV')
  const a = sectorView(s, { phase: 0, reduced: true })
  assert.deepEqual(a, sectorView(s, { phase: 0.91, reduced: true }))
  assert.notEqual(gap(a.records[0], find(s, t.id, { phase: 0.75 })), 0)
  Object.assign(t, { closed: true, correct: true, filed: 'handoff', stamp: s.time - 41 })
  assert.deepEqual(find(s, t.id).lines, [t.id, 'OUT'])
})

test('fourteen pen positions stay apart across the entire 312-hour tour', () => {
  // Sample at an interval relatively prime to a shift, and include a
  // particularly close pass between two independent sets of curves.
  const s = tour()
  const samples = [6979, end]
  for (let t = 0; t < end; t += 47) samples.push(t)
  for (const time of samples) {
    s.time = time
    const { records } = sectorView(s)
    assert.equal(records.length, 14)
    for (const [index, p] of records.entries()) {
      assert.ok(Math.hypot(p.x - 500, p.y - 500) < 410)
      for (let i = 0; i < index; i++) assert.ok(gap(records[i], p) > 140)
    }
  }
})
