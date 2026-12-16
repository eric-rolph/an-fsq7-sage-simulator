import assert from 'node:assert/strict'
import test from 'node:test'
import { arrange } from '../../game/center/glass.js'
import { crisisSky } from '../../game/center/crisis-sky.js'

const distance = (p, b) =>
  Math.hypot(Math.max(b.x - p.x, 0, p.x - b.x - b.w), Math.max(b.y - p.y, 0, p.y - b.y - b.h))

test('crowded sector lettering stays nearest its own symbol and clear of adjacent labels', () => {
  for (let day = 0; day < 13; day++) {
    const sky = crisisSky({ tour: {}, time: day * 10800 + 172 }, {})
    // Fill every slot with the widest two-row designation, including the
    // five background slots. Exercise the full range of stencil pitches.
    for (const cell of [3.05, 4.5, 6.35]) {
      const points = Array.from({ length: 14 }, (_, slot) => {
        const p = sky.plot(slot, { slot })
        return { ...p, vx: p.dx * 6, vy: p.dy * 6, lines: ['47', 'ANG261'], columns: 6 }
      })
      arrange(points, cell, true)
      for (const p of points) {
        const b = p.box
        const dx = Math.abs(b.x + b.w / 2 - 500) + b.w / 2
        const dy = Math.abs(b.y + b.h / 2 - 500) + b.h / 2
        assert.ok(Math.hypot(dx, dy) < 472)
        assert.ok(distance(p, b) > 8 * b.cell)
        for (const q of points) {
          if (p === q) continue
          assert.ok(distance(q, b) > distance(p, b) + b.cell)
          const a = q.box
          const gap = Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h)
          assert.ok(gap > 3 * b.cell)
        }
      }
    }
  }
})
