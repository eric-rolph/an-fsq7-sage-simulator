import { crisisLinks, crisisSky } from './crisis-sky.js'

// Stage directions on the 1,000-unit glass. These paths only animate the
// picture. Cases, available evidence and outcomes are owned by the watch.
const paths = [
  [648, 387, 371, 500],
  [326, 397, 210, 574],
  [606, 621, 761, 459],
  [457, 109, 625, 127],
  [705, 771, 582, 886],
  [813, 317, 506, 383],
  [464, 508, 356, 681],
  [855, 669, 665, 726],
  [324, 853, 192, 750],
  [108, 453, 163, 294],
  [484, 316, 291, 167],
  [441, 686, 410, 852],
  [639, 131, 782, 226],
  [892, 478, 865, 645],
]

const routine = [
  ['B10', 'Northeast 63', 'NE63'],
  ['B11', 'TWA 18', 'TW18'],
  ['B12', 'Eastern 25', 'EA25'],
  ['B13', 'Capital Air Taxi 7', 'CA07'],
  ['B14', 'Pan American 31', 'PA31'],
].map(([id, name, code]) => ({ id, name, code, background: true, filed: 'known' }))

const glyphs = {
  known: 'circle',
  unknown: 'reported',
  help: 'cross',
  handoff: 'chevron',
}

const codes = { unknown: 'UNK', help: 'AID', handoff: 'OUT' }

function letteringFor(t, left) {
  if (t.background) return [t.id, t.code]
  if (t.filed && t.correct === false) return [t.id, 'ERR']
  if (t.filed === 'known') {
    const name = (t.name ?? '').toUpperCase()
    const number = name.replace(/\D/g, '').slice(-3)
    const letters = name.replace(/[^A-Z]/g, '').slice(0, 5 - number.length)
    return [t.id, letters + number || 'ID']
  }
  if (t.filed) return [t.id, codes[t.filed]]
  if (t.closed) return [t.id, 'LATE']
  const note = t.unread ? 'CALL' : t.pending ? 'WAIT' : t.tag || 'OPEN'
  return [t.id, note, left <= 15 ? left + 'S' : null].filter(Boolean)
}

function plot(slot, time, rotation) {
  const [startX, startY, endX, endY] = paths[slot]
  // A shallow arc between two hand-placed points. Space the history dots
  // evenly along it so long paths don't crowd out the surrounding traffic.
  const length = Math.hypot(endX - startX, endY - startY)
  const u = (endX - startX) / length
  const v = (endY - startY) / length
  const distance = (Math.min(time, 180) * length) / 180
  const { cos, sin } = rotation
  function mark(d) {
    const bend = 14 * Math.sin((d * Math.PI) / length) * (slot % 2 ? -1 : 1)
    const x = startX - 500 + d * u - bend * v
    const y = startY - 500 + d * v + bend * u
    return [Math.round(500 + x * cos - y * sin), Math.round(500 + y * cos + x * sin)]
  }
  const [x, y] = mark(distance)
  const [ax, ay] = mark(distance + 13)
  const dx = ax - x
  const dy = ay - y
  const side = Math.abs(dx) > Math.abs(dy) ? (y < 500 ? 'below' : 'above') : x < 500 ? 'right' : 'left'
  const trail = Array.from({ length: 9 }, (_, i) => mark(distance - (i + 1) * 15))
  return { x, y, dx, dy, side, trail }
}

// Pass directly to mountGlass. Assign animation paths before filtering
// so switching a console key never moves an aircraft or changes its trail.
export function sectorView(s, view = {}) {
  const { selected = null, zoom = 1, filter = 'all' } = view
  const angle = (s.watch ?? 0) * 2.1 + (((s.seed ?? 0) % 101) - 50) / 300
  const rotation = { cos: Math.cos(angle), sin: Math.sin(angle) }
  const sky = s.world || s.tour ? crisisSky(s, view) : null
  const records = []
  const guide = new Set(view.guide)
  for (const [i, t] of [...s.tracks, ...(sky?.traffic ?? routine)].entries()) {
    const open = !t.filed && !t.closed
    if (filter === 'open' && !open) continue
    if (filter === 'calls' && !(t.unread || t.pending)) continue
    const slot = t.background ? i - s.tracks.length + paths.length - routine.length : i
    const left = open ? Math.max(0, t.due - s.time) : 0
    const urgent = open && left <= 15
    if (open && (t.unread || urgent)) guide.add(t.id)
    const record = {
      ...(sky ? sky.plot(slot, t) : plot(slot, s.time, rotation)),
      id: t.id,
      name: t.name,
      background: Boolean(t.background),
      sector: true,
      dim: !open,
      compact: t.correct === true,
      urgent,
      glyph: glyphs[t.filed] ?? 'diamond',
      lines: letteringFor(t, left),
      queued: open && Boolean(t.pending),
      fresh: open && (t.at === s.time || Boolean(t.unread)),
    }
    if (!sky || sky.show(t, record)) records.push(record)
  }
  const focus = zoom > 1 && records.find((r) => r.id === selected)
  return {
    frame: s.time,
    records,
    ...(sky ? { links: crisisLinks(s, selected, records) } : {}),
    guide: [...guide],
    selected,
    marked: [],
    zoom,
    center: view.center ?? (focus ? { x: focus.x, y: focus.y } : { x: 500, y: 500 }),
    map: view.map ?? true,
    grid: view.grid ?? true,
    labels: view.labels ?? true,
    trails: view.trails ?? true,
    bright: view.bright ?? 1,
    reduced: view.reduced ?? false,
  }
}
