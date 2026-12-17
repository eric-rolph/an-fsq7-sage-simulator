// Motion shared by the current watch and historical order journals.
const cap = (v) => Math.min(1, Math.max(0, v))
export function record(s, c, text) {
  c.entries.push({ at: s.time, text })
  s.tour.current.events.push({ at: s.time, text: 'Track ' + c.id + ' · ' + text })
}
export function plane(id, name, x, y, vx, vy, tag) {
  return { id, name, x, y, vx, vy, tag, done: false, urgent: false, trail: [] }
}
export function pilot(id, name, side, time) {
  const x = side < 0 ? 310 : 670
  return {
    ...plane(id, name, x - side * 70, side < 0 ? 493 : 635, side * 3, side * 2.5, 'UP'),
    field: x,
    left: time,
    release: 0,
    leaving: false,
    late: false,
  }
}
export function leave(s, c, p, late) {
  p.leaving = true
  p.late = late
  p.urgent = false
  p.tag = late ? 'DIV' : 'HOME'
  p.fromY = p.y
  record(s, c, late ? p.name + ' ran out of time and diverted.' : 'You sent ' + p.name + ' home.')
  const f = c.flight
  if (!f.seat && f.planes.slice(1).every((q) => q.leaving)) {
    if (!f.witness && !f.crossed && c.truth !== 'ours') f.unseen = true
    if (f.pledge && !f.broken && !f.crossed) {
      f.kept = true
      record(s, c, 'Both pilots withdrew in time. Boston kept its word.')
    }
  }
}
export function move(p) {
  p.trail.unshift([p.x, p.y])
  p.x += p.vx
  p.y += p.vy
}
export function flyPilot(s, c, p) {
  if (p.done) return
  if (!p.leaving && --p.left <= 0) leave(s, c, p, true)
  if (!p.leaving) {
    // Independent drift around each pilot's original patch of sky.
    p.vx += (p.field - p.x) * 0.003
    p.vy += (560 - p.y) * 0.0025
    p.urgent = p.left <= 16
    move(p)
    return
  }
  const x = p.late ? (p.field < 500 ? 156 : 590) : p.field
  const y = p.late ? 720 : 815
  const distance = Math.hypot(x - p.x, y - p.y)
  const rise = Math.min(1, 11 / Math.max(distance, 1))
  p.vx += ((x - p.x) * rise - p.vx) * 0.34
  p.vy += ((y - p.y) * rise - p.vy) * 0.34
  move(p)
  p.release = Math.max(p.release, cap((p.y - p.fromY) / (y - p.fromY)))
  if (Math.hypot(x - p.x, y - p.y) <= 12) {
    Object.assign(p, { x, y, done: true, vx: 0, vy: 0, release: 1, tag: p.late ? 'AWAY' : 'DOWN' })
    record(s, c, p.name + (p.late ? ' landed away from home.' : ' is down at home.'))
  }
}
