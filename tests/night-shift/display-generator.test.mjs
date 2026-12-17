import assert from 'node:assert/strict'
import test from 'node:test'
import { excitation, radarReturns, sectorSymbol } from '../../game/center/glass-ink.js'

test('the SD repeats each track at 2.62 seconds with a brief violet flash and a slower amber tail', () => {
  const fresh = excitation(0, 0, 2)
  assert.ok(fresh.violet > fresh.amber)
  assert.deepEqual(excitation(2620, 0, 2), fresh)
  assert.deepEqual(excitation(1310, 1, 2), fresh)
  const afterglow = excitation(300, 0, 2)
  assert.equal(afterglow.violet, 0)
  assert.ok(fresh.amber > afterglow.amber)
  assert.ok(afterglow.amber > excitation(1300, 0, 2).amber)
  assert.ok(excitation(2619, 0, 2).amber < 0.001)
})

test('the six older radar plots are written oldest first in the same coordinates as the locator', () => {
  const samples = []
  const c = {
    save() {},
    restore() {},
    beginPath() {},
    fill() {},
    arc(x, y) {
      samples.push([x, y, this.globalAlpha])
    },
  }
  const trail = Array.from({ length: 9 }, (_, i) => [249 - i, 626 + i])
  radarReturns(c, [{ trail }, { trail: [] }, {}], { x: 250, y: 625 }, 4, 3)
  assert.equal(samples.length, 6)
  for (let i = 0; i < 6; i++) {
    const [x, y, alpha] = samples[i]
    assert.equal(x, 500 - 4 * (6 - i))
    assert.equal(y, 500 + 4 * (6 - i))
    assert.ok(alpha > 0 && alpha < 1)
    if (i) assert.ok(alpha > samples[i - 1][2])
  }
})

test('point, vector and character groups can be switched out independently', () => {
  const marks = []
  const c = {
    save() {},
    restore() {},
    translate() {},
    scale() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    arc() {
      marks.push('point')
    },
    stroke() {
      marks.push('stroke')
    },
    fill(line) {
      if (line) marks.push(line)
    },
  }
  const p = { picture: true, x: 500, y: 500, vx: 80, vy: 0, glyph: 'circle', lines: [], hidePoint: true }
  sectorSymbol(c, p, 3, false)
  assert.deepEqual(marks.splice(0), ['stroke'])
  p.vx = 0
  p.lines = ['59']
  p.box = { x: 540, y: 490, cell: 3 }
  sectorSymbol(c, p, 3, true)
  assert.deepEqual(marks.splice(0), ['59'])
  p.hidePoint = false
  p.box = null
  p.lines = []
  sectorSymbol(c, p, 3, false)
  assert.deepEqual(marks.splice(0), ['point', 'point', 'stroke'])
})
