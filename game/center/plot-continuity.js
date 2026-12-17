import { observed } from './returns.js'
import { crisisSky } from './crisis-sky.js'

// The enlarged flight plot and the overview share the underlying coastline.
// Undo the crop in flight-glass.js, then apply the overview in glass.js.
const scaleX = 1.33 / 1.9
const scaleY = 1.435 / 1.9
const overviewX = (x) => 500 + (232 - 475) * 1.33 + (x - 500) * scaleX
const overviewY = (y) => 500 + (253 - 350) * 1.435 + (y - 500) * scaleY
const vx = -5 * scaleX
const vy = 0.85 * scaleY
const scale = 13 / Math.hypot(vx, vy)

// Other traffic rotates with the watch seed. Pick a clear approach once
// from the positions at the duplicate's arrival, never from the camera
// angle, display size, or the time taken to resolve the duplicate.
export function openingRow(s) {
  const duplicate = s.contacts.find((m) => m.id === '59')
  if (!duplicate) return 208
  const sky = crisisSky({ tour: s.tour, seed: s.seed, time: duplicate.at }, {})
  const others = s.contacts.filter((m) => m !== duplicate).map((m) => sky.plot(m.slot, m))
  let best = 208
  let widest = 0
  for (const row of [208, 285, 155, 335]) {
    const clear = Math.min(
      ...others.map((p) => Math.hypot(p.x - overviewX(770), p.y - overviewY(row - 2.55))),
    )
    if (clear >= 105) return row
    if (clear > widest) {
      best = row
      widest = clear
    }
  }
  return best
}

export function continuity(s, records) {
  if (!s.crisis?.station) return records
  // The incident has its own continuous flight path. All other tactical
  // plots use the mean of the digitized reports inside their own gate.
  records=records.map(p=>p.x!=null && p.id!=='59' && p.glyph!=='cross'? observed(p) : p)
  // Release the displayed track on the same tick as the handoff. The
  // roster retires it on the next tick under the usual journal rules.
  const last = s.crisis.book.at(-1)
  if (last?.closed === s.time) return records.filter((m) => m.id !== last.id)
  if (last || s.serial !== 2) return records
  const contact = s.contacts.find((m) => m.id === '59')
  if (!contact) return records
  const row = openingRow(s)
  // Back up the six ticks used by Identification to check the duplicate.
  const before = Math.max(0, contact.at + 6 - s.time)
  return records.map((m) =>
    m.id !== '59'
      ? m
      : {
          ...m,
          x: overviewX(755) - vx * before,
          y: overviewY(row) - vy * before,
          dx: vx * scale,
          dy: vy * scale,
          side: 'below',
          trail: [],
        },
  )
}
