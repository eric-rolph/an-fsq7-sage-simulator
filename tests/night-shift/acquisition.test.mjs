import assert from 'node:assert/strict'
import test from 'node:test'
import { acquisition, acquireOrder } from '../../game/center/acquisition.js'
import { move, plane } from '../../game/center/flight-motion.js'
import { holds, openSector, sectorOrder, tickSector } from '../../game/center/sector-flight.js'
import { resolved, setPanel, surveillancePanel } from '../../game/center/station-controls.js'

function incident(x = 755, y = 208, day = 0) {
  const id = day === 9 ? '76' : day === 11 ? '39' : '59'
  const vy = day === 11 ? -1.9 : day === 9 ? 1.9 : 0.85
  const mark = plane(id, id, x, y, -5, vy, 'UNK')
  return { day, id, entries: [], flight: { seat: 'acquire', planes: [mark] } }
}

test('All approaches resolve on the 4× tube, with room to read at least four prior fixes', () => {
  const approaches = [
    ...[208, 285, 155, 335].map((y) => incident(755, y)),
    incident(690, 208),
    incident(595, 208, 9),
    incident(655, 350, 11),
  ]
  for (const c of approaches) {
    const variations = new Set()
    const mark = c.flight.planes[0]
    for (let seed = 0; seed < 256; ++seed) {
      const fix = acquisition(c, seed)
      assert.equal(fix.column, Math.round(fix.x / 125))
      assert.equal(fix.row, 8 - Math.round(fix.y / 125))
      const radius = (x, y) => 4 * Math.hypot(x - fix.column * 125, y - (8 - fix.row) * 125)
      assert.deepEqual(
        fix.points.map((p) => p.id),
        c.day === 11 ? ['echo-a', 'echo-b', 'echo-c'] : ['echo-a', 'echo-b'],
      )
      const found = fix.points.find((p) => p.id === fix.correct)
      for (const { id, x, y } of fix.points) {
        assert.ok(radius(x, y) < 426)
        assert.ok(Math.hypot(x - 500, y - 500) < 476)
        if (id !== found.id) assert.ok(Math.hypot(x - found.x, y - found.y) < 33)
        for (const p of fix.points) {
          if (p.id !== id) assert.ok(4 * Math.hypot(x - p.x, y - p.y) > 105)
        }
      }
      assert.deepEqual([found.x, found.y], [mark.x, mark.y])
      assert.deepEqual(found.trail[0], [fix.x, fix.y])
      assert.equal(found.trail.length, 6)
      assert.ok(found.trail.filter(([x, y]) => radius(x, y) < 426).length >= 4)
      const [[x1, y1], [x2, y2]] = found.trail
      assert.ok(Math.hypot(found.x - 2 * x1 + x2, found.y - 2 * y1 + y2) < 1e-6)
      // Classify the alternatives by the spacing and heading of the dots.
      const others = fix.points.filter((p) => p.id !== found.id)
      const far = others.find((p) => Math.hypot(p.x - (4 * x1 - 3 * x2), p.y - (4 * y1 - 3 * y2)) < 1e-6)
      assert.equal(!!far, c.day === 11)
      const offset = others.find((p) => p !== far)
      const [dx, dy] = [offset.x - found.x, offset.y - found.y]
      const cross = dx * mark.vy - dy * mark.vx
      const along = dx * mark.vx + dy * mark.vy
      assert.ok(Math.abs(cross) / Math.hypot(mark.vx, mark.vy) > 26)
      variations.add([found.id, far?.id, Math.sign(cross), Math.sign(along)].join('/'))
    }
    assert.equal(variations.size, c.day === 11 ? 24 : 8)
  }
})

test('The 27 October on-course echo is a miss when its spacing is wrong, whichever label it gets', () => {
  const tried = new Set()
  for (let seed = 0; seed < 256 && tried.size < 3; seed++) {
    const s = { time: 100, tour: { current: { events: [] } } }
    const c = incident(655, 350, 11)
    const f = c.flight
    f.fix = acquisition(c, seed)
    const far = f.fix.points.find((p) => p.x === 625)
    tried.add(far.id)
    assert.equal(acquireOrder(s, c, far.id), true)
    assert.equal(f.seat, 'coasting')
    assert.equal(f.fix.until, 106)
  }
  assert.equal(tried.size, 3)
})

test('The radar history uses measured positions when available, independent of the secret outcome', () => {
  const c = incident()
  const mark = c.flight.planes[0]
  for (let i = 0; i < 18; ++i) {
    mark.vy += 0.1
    move(mark)
  }
  const before = structuredClone(c)
  const fix = acquisition(c, 24)
  assert.deepEqual(c, before)
  const plot = fix.points.find((p) => p.id === fix.correct)
  assert.deepEqual(
    plot.trail,
    [2, 5, 8, 11, 14, 17].map((i) => mark.trail[i]),
  )
  c.truth = 'bomber'
  c.flight.turn = 479
  assert.deepEqual(acquisition(c, 24), fix)
  move(mark)
  assert.deepEqual(plot.trail[0], [fix.x, fix.y])
})

test('Only a valid pick closes acquisition, with a one-time six-tick delay for the wrong return', () => {
  for (const success of [true, false]) {
    const s = { time: 55, tour: { current: { events: [] } } }
    const c = incident()
    const f = c.flight
    assert.equal(acquireOrder(s, c, 'echo-a'), false)
    f.fix = acquisition(c, 24)
    const before = structuredClone(c)
    for (const bad of ['TOM', c.id, 'echo-c', undefined]) {
      assert.equal(acquireOrder(s, c, bad), false)
    }
    assert.deepEqual(c, before)
    const id = f.fix.points.find((p) => (p.id === f.fix.correct) === success).id
    assert.equal(acquireOrder(s, c, id), true)
    assert.equal(f.fix.picked, id)
    assert.equal(f.fix.ok, success)
    assert.equal(f.fix.until, success ? undefined : 61)
    assert.equal(f.seat, success ? 'identification' : 'coasting')
    assert.equal(f.focus, c.id)
    assert.equal(acquireOrder(s, c, f.fix.correct), false)
    assert.equal(s.time, 55)
    assert.deepEqual(f.planes, before.flight.planes)
    assert.equal(c.entries.length, 1)
    assert.equal(s.tour.current.events.length, 1)
    assert.match(c.entries[0].text, success ? /same course/ : /48 seconds/)
  }
})

function patrol(day, seed = 0) {
  const s = {
    time: 100,
    crisis: { seed, station: true },
    tour: { current: { events: [] } },
    panel: surveillancePanel(false),
  }
  const c = { id: '76', day, entries: [] }
  openSector(s, c, 64)
  return { s, c, f: c.flight }
}

function aim(panel, fix) {
  for (const key of ['x-' + fix.column, 'y-' + fix.row, 'expansion', 'cat-trails']) {
    assert.ok(setPanel(panel, key))
  }
  assert.ok(resolved(panel, fix))
}

test('An extra scan requires resolved returns on 25 or 27 October', () => {
  for (const day of [0, 9, 11]) {
    const { s, c, f } = patrol(day)
    const before = structuredClone(c)
    assert.equal(sectorOrder(s, c, 'scan'), false)
    aim(s.panel, f.fix)
    setPanel(s.panel, 'cat-trails')
    assert.equal(sectorOrder(s, c, 'scan'), false)
    setPanel(s.panel, 'cat-trails')
    assert.deepEqual(c, before)
    assert.equal(sectorOrder(s, c, 'scan'), day !== 0)
  }
})

test('A single scan costs three ticks, keeps the aim, and leaves two independently selectable returns', () => {
  for (const day of [9, 11]) {
    for (let seed = 0; seed < 32; ++seed) {
      const { s, c, f } = patrol(day, seed)
      const fix = f.fix
      aim(s.panel, fix)
      const panel = structuredClone(s.panel)
      const before = structuredClone(f)
      const actual = before.fix.points.find((p) => p.id === fix.correct)
      const stationary = before.fix.points.find((p) => p.id !== fix.correct && p.x !== 625)
      assert.ok(sectorOrder(s, c, 'scan'))
      assert.equal(f.fix.until, 103)
      for (let tick = 1; tick <= 3; ++tick) {
        assert.equal(f.seat, 'scanning')
        assert.equal(holds(f.seat), false)
        assert.equal(sectorOrder(s, c, 'scan'), false)
        assert.equal(sectorOrder(s, c, fix.correct), false)
        assert.equal(sectorOrder(s, c, 'TOM'), false)
        assert.deepEqual(fix.points, before.fix.points)
        ++s.time
        tickSector(s, c)
        for (const [i, p] of f.planes.entries()) {
          assert.notEqual(p.x, before.planes[i].x)
          if (i > 0) assert.equal(p.left, before.planes[i].left - tick)
        }
      }
      assert.equal(f.seat, 'acquire')
      assert.equal(holds(f.seat), true)
      assert.equal(fix.sampled, true)
      assert.equal(fix.until, undefined)
      assert.equal(fix.correct, before.fix.correct)
      assert.deepEqual([fix.column, fix.row], [before.fix.column, before.fix.row])
      assert.deepEqual(s.panel, panel)
      assert.ok(resolved(s.panel, fix))
      assert.equal(fix.points.length, 2)
      const newPlot = fix.points.find((p) => p.id === fix.correct)
      assert.deepEqual([newPlot.x, newPlot.y], [f.planes[0].x, f.planes[0].y])
      assert.deepEqual([fix.x, fix.y], [actual.x, actual.y])
      assert.deepEqual(newPlot.trail, [[actual.x, actual.y], ...actual.trail.slice(0, 5)])
      assert.deepEqual(
        fix.points.find((p) => p.id !== fix.correct),
        stationary,
      )
      assert.match(c.entries.at(-1).text, /24 seconds/)
      assert.equal(sectorOrder(s, c, 'scan'), false)
      if (day === 11) assert.equal(sectorOrder(s, c, before.fix.points.find((p) => p.x === 625).id), false)
      setPanel(s.panel, 'cat-trails')
      assert.equal(sectorOrder(s, c, fix.correct), false)
      setPanel(s.panel, 'cat-trails')
      assert.ok(sectorOrder(s, c, seed % 2 ? fix.correct : stationary.id))
      assert.equal(f.seat, seed % 2 ? 'identification' : 'coasting')
      assert.equal(fix.until, seed % 2 ? undefined : 109)
    }
  }
})
