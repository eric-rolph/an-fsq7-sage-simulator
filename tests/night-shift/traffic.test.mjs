import { test } from 'node:test'
import assert from 'node:assert/strict'
import { traffic } from '../../game/center/traffic.js'

const identity = ({ id, kind, code, side }) => ({ id, kind, code, side })
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

test('every watch keeps the same civil flights and distinct numbers throughout playback', () => {
  for (const level of [0, 1, 2]) {
    for (let seed = 0; seed < 32; seed++) {
      const initial = traffic(seed, 0, level)
      assert.equal(initial.length, 6 + level)
      assert.equal(initial[0].kind, 'boston')
      assert.deepEqual(new Set(initial.map((p) => p.kind)), new Set(['boston', 'north', 'east']))
      assert.equal(new Set(initial.map((p) => p.id)).size, initial.length)
      assert.equal(new Set(initial.map((p) => p.code)).size, initial.length)
      for (const { id, kind, code } of initial) {
        assert.match(id, /^[BNE][1-9]\d$/)
        assert.equal(id[0], kind[0].toUpperCase())
        assert.match(code, /^[1-9]\d$/)
      }
      assert.deepEqual(traffic(seed, 240, level).map(identity), initial.map(identity))
      assert.notDeepEqual(traffic(seed + 1, 0, level).map(identity), initial.map(identity))
    }
  }
})

test('filing times use a 15:1 clock, including the minute and hour boundaries', () => {
  for (const level of [0, 1, 2]) {
    for (const second of [0, 3.999, 4, 59.8, 60, 120, 239.99, 240]) {
      const watch = traffic(358, second, level)
      const times = watch.map(({ value }) => {
        assert.match(value, /^\d\d[0-5]\d$/)
        return Number(value.slice(0, 2)) * 60 + Number(value.slice(2))
      })
      const minute = (18 + 2 * level) * 60 + Math.floor(second / 4)
      assert.equal(new Set(times).size, watch.length)
      assert.equal(Math.max(...times), minute)
      assert.equal(Math.min(...times), minute - watch.length + 1)
    }
  }
})

test('a replay recovers the exact drawing and its curved afterimages without jumping', () => {
  const tick = 2.6
  for (const level of [0, 1, 2]) {
    const frames = []
    for (let n = 0; n * tick <= 240; n++) {
      const frame = traffic(42, n * tick, level)
      for (const [i, p] of frame.entries()) {
        assert.equal(p.trail.length, Math.min(16, n))
        for (const [age, [x, y]] of p.trail.entries()) {
          assert.ok(distance({ x, y }, frames[n - age - 1][i]) < 1e-8)
        }
        if (n === 0) continue
        const q = frames[n - 1][i]
        assert.ok(distance(q, p) > 3 && distance(q, p) < 8)
        assert.ok(distance({ x: q.x + q.dx, y: q.y + q.dy }, p) < 1e-8)
      }
      frames.push(frame)
    }
    assert.deepEqual(traffic(42, 12 * tick, level), frames[12])
    assert.deepEqual(traffic(42, -tick, level), frames[0])
    assert.deepEqual(traffic(42, 245, level), traffic(42, 240, level))
  }
})

// The fixed side of each card is part of the drawing. Check the same
// three-row stencil bounds as glass.js in chart units, without a browser.
function card({ x, y, side }, cell) {
  const w = 23.75 * cell
  const h = 25 * cell
  const gap = 8.5 * cell
  const left = side === 'left' ? x - w - gap : side === 'right' ? x + gap : x - w / 2
  const top = side === 'above' ? y - h - gap : side === 'below' ? y + gap : y - h / 2
  return { left, top, right: left + w, bottom: top + h }
}

test('cards and crosses stay distinct and inside both phone and desktop glass for the whole hour', () => {
  for (const level of [0, 1, 2]) {
    for (let second = 0; second <= 240; second++) {
      const points = traffic(42, second, level)
      for (const cell of [2.9, 3.25, 3.75, 4, 4.5, 4.75, 5, 5.25]) {
        const cards = points.map((p) => card(p, cell))
        for (const [i, a] of cards.entries()) {
          const farX = Math.max(Math.abs(a.right - 500), Math.abs(a.left - 500))
          const farY = Math.max(Math.abs(a.bottom - 500), Math.abs(a.top - 500))
          assert.ok(Math.hypot(farX, farY) < 469)
          for (const [j, b] of cards.entries()) {
            if (i === j) continue
            const p = points[j]
            assert.ok(distance(p, points[i]) > 125)
            const gap = Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom)
            assert.ok(gap > 2 * cell)
            assert.ok(Math.max(p.x - a.right, a.left - p.x, p.y - a.bottom, a.top - p.y) > 8.5 * cell)
          }
        }
      }
    }
  }
})
