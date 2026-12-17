import { record } from './flight-motion.js'

// The flight plot samples one radar dot every three movement ticks.
// A flight entering this view already has a course. Extend that measured
// course backwards where its earlier sector history isn't on this plot.
const sampleTicks = 3
const labels = ['echo-a', 'echo-b', 'echo-c']
const key = (value) => Math.max(1, Math.min(7, Math.round(value / 125)))

export function acquisition(c, seed = 0) {
  const mark = c.flight.planes[0]
  const { x, y, vx, vy } = mark
  const trail = Array.from({ length: 6 }, (_, i) => {
    const age = (i + 1) * sampleTicks
    const sample = mark.trail?.[age - 1]
    return sample ? [...sample] : [x - age * vx, y - age * vy]
  })
  const [lastX, lastY] = trail[0]

  // A second return close to the predicted position, across the course.
  // Neither its side nor its label can disclose the sealed aircraft identity.
  // Use a local mix so that replay and the rest of the watch keep their draws.
  const salt = Math.imul(Number(c.id), 0x9e3779b1) ^ (c.day << 8)
  const bits = Math.imul(seed ^ salt, 0x85ebca6b) >>> 24
  const speed = Math.hypot(vx, vy)
  const across = (bits & 1 ? 30 : -30) / speed
  const along = (bits & 2 ? 10 : -10) / speed
  const offset = { x: x - vy * across + vx * along, y: y + vx * across + vy * along, trail: [] }
  const actual = { x, y, trail }
  const plots = bits & 4 ? [actual, offset] : [offset, actual]
  const transient = (bits >>> 3) % 3
  if (c.day === 11) {
    // On 27 October another echo also lies on the course line. It would
    // take three scan intervals to reach it from the last measured fix.
    const ahead = { x: x + 2 * sampleTicks * vx, y: y + 2 * sampleTicks * vy, trail: [] }
    plots.splice(transient, 0, ahead)
  }
  return {
    x: lastX,
    y: lastY,
    column: key(lastX),
    row: 8 - key(lastY),
    points: plots.map((plot, i) => ({ id: labels[i], ...plot })),
    correct: labels[plots.indexOf(actual)],
    ...(c.day === 11 ? { fading: labels[transient] } : {}),
  }
}

// The patrol and aircraft use the ordinary sector ticks during a scan. Only
// post the new measurement after all three have elapsed. The side return
// stays put, and a transient on 27 October drops out without renaming either
// remaining echo or changing the operator's field of view.
export function finishScan(s, c) {
  const f = c.flight
  const fix = f.fix
  if (f.seat !== 'scanning' || s.time < fix.until) return
  const plot = fix.points.find((p) => p.id === fix.correct)
  fix.x = plot.x
  fix.y = plot.y
  plot.trail.unshift([plot.x, plot.y])
  plot.trail.pop()
  plot.x = f.planes[0].x
  plot.y = f.planes[0].y
  fix.points = fix.points.filter((p) => p.id !== fix.fading)
  fix.sampled = true
  delete fix.until
  f.seat = 'acquire'
  record(s, c, 'Surveillance · New plot on ' + c.id + '. Both pilots used 24 seconds of patrol time.')
}

// The clock and aircraft advance only in the normal sector tick. A miss
// costs the patrol the six ticks it takes Surveillance to recover the track.
export function acquireOrder(s, c, id) {
  const f = c.flight
  if (f?.seat !== 'acquire' || !f.fix) return false
  const fix = f.fix
  if (id === 'scan') {
    if ((c.day !== 9 && c.day !== 11) || fix.sampled) return false
    fix.until = s.time + sampleTicks
    f.seat = 'scanning'
    return true
  }
  if (!fix.points.some((p) => p.id === id)) return false
  fix.picked = id
  fix.ok = id === fix.correct
  f.focus = c.id
  if (fix.ok) {
    f.seat = 'identification'
    record(s, c, 'Surveillance · Track ' + c.id + ' picked up on the same course.')
  } else {
    f.seat = 'coasting'
    fix.until = s.time + 6
    record(
      s,
      c,
      'Surveillance · Wrong return. Both pilots lose 48 seconds on patrol while we recover ' + c.id + '.',
    )
  }
  return true
}
