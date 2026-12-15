// One hour of fictional civil traffic on the 1,000-unit chart. Each drawing
// has a desk, a side for the three-line label, then four Bézier points.
// The label travels with its flight, even when other desks are hidden.
const routes = [
  ['boston', 'below', 230, 622, 53, 462, 247, 391, 475, 449],
  ['east', 'right', 764, 438, 800, 561, 720, 676, 630, 755],
  ['north', 'above', 579, 253, 463, 216, 340, 263, 253, 348],
  ['boston', 'right', 448, 591, 562, 387, 627, 251, 526, 158],
  ['east', 'right', 753, 595, 664, 762, 523, 863, 372, 859],
  ['north', 'left', 355, 265, 370, 432, 500, 541, 730, 589],
  ['boston', 'below', 575, 754, 454, 764, 328, 733, 242, 641],
  ['east', 'below', 708, 188, 811, 253, 880, 371, 859, 490],
]

const duration = 240
const interval = 2.6
const pad = (n) => String(n).padStart(2, '0')

function roster(seed, level) {
  let state = 2166136261
  for (const ch of String(seed) + '/' + level) state = Math.imul(state ^ ch.charCodeAt(0), 16777619)
  const draw = (pool) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return pool.splice(Math.floor((state / 2 ** 32) * pool.length), 1)[0]
  }
  const numbers = Array.from({ length: 90 }, (_, i) => String(10 + i))
  const ages = Array.from({ length: level + 6 }, (_, i) => i)
  return routes.slice(0, level + 6).map(([kind, side, ...curve]) => ({
    kind,
    side,
    curve,
    id: kind[0].toUpperCase() + draw(numbers),
    code: draw(numbers),
    age: draw(ages),
  }))
}

function position(curve, seconds, level) {
  // The middle watch follows the return journeys. The last watch uses
  // a different set of destinations on the opposite side of the chart.
  const t = level === 1 ? 1 - seconds / duration : seconds / duration
  const u = 1 - t
  const coordinate = (i) =>
    u ** 3 * curve[i] + 3 * u ** 2 * t * curve[i + 2] + 3 * u * t ** 2 * curve[i + 4] + t ** 3 * curve[i + 6]
  const x = coordinate(0)
  return [level === 2 ? 1000 - x : x, coordinate(1)]
}

// A pure time sample. Rewinding a replay reconstructs exactly the same
// afterimages, with no mutable clock or dependence on the playback rate.
export function traffic(seed, seconds, level = 0, startHour = 18 + 2 * level) {
  const time = Math.min(duration, Math.max(0, seconds))
  const minutes = startHour * 60 + Math.floor(time / 4)
  return roster(seed, level).map(({ id, code, kind, side, curve, age }) => {
    const filed = minutes - age
    const value = pad(Math.floor(filed / 60)) + pad(filed % 60)
    const [x, y] = position(curve, time, level)
    const [nextX, nextY] = position(curve, time + interval, level)
    const trail = []
    for (let i = 1; i <= 16 && time >= interval * i; i++) {
      trail.push(position(curve, time - interval * i, level))
    }
    if (level === 2) side = { left: 'right', right: 'left' }[side] || side
    return { id, kind, code, value, x, y, dx: nextX - x, dy: nextY - y, side, trail }
  })
}
