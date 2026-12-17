import { lettering } from './stencil.js'

// Keep these marks in the same 1,000-unit space as the simulation. They are
// part of the chart, so only the three aircraft can be picked with the pen.
export function flightChart(
  ctx,
  { limit, center, zoom, previous, routes, station = 'LINE', readiness = 0 },
  cell,
) {
  ctx.save()
  if (center && zoom !== 1) {
    ctx.translate(500, 500)
    ctx.scale(zoom, zoom)
    ctx.translate(-center.x, -center.y)
    cell /= zoom
  }
  ctx.fillStyle = ctx.strokeStyle = '#ffba71'
  function traces(paths, pattern, width, alpha) {
    if (!paths) return
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.lineWidth = width * cell
    ctx.lineCap = 'round'
    ctx.setLineDash(pattern)
    for (const path of paths) {
      ctx.beginPath()
      for (const [x, y] of path) ctx.lineTo(x, y)
      ctx.stroke()
    }
    ctx.restore()
  }
  // Last attempt in long faint strokes. At the end of this attempt, all
  // three paths remain on the glass in brighter, evenly spaced dots.
  traces(previous, [31, 13], 0.5, 0.32)
  traces(routes, [0, 15], 1.38, 0.78)
  ctx.globalAlpha = 0.64
  ctx.lineWidth = 0.76 * cell
  ctx.setLineDash([16, 11])
  ctx.beginPath()
  ctx.moveTo(limit, 110)
  ctx.lineTo(limit, 470)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath()
  for (const y of [110, 470]) {
    ctx.moveTo(limit - 11, y)
    ctx.lineTo(limit + 11, y)
  }
  ctx.stroke()
  // As the receiving watch comes on duty the boundary fills from below.
  if (readiness > 0) {
    ctx.save()
    ctx.globalAlpha = 0.95
    ctx.lineWidth = 1.5 * cell
    ctx.beginPath()
    ctx.moveTo(limit, 470)
    ctx.lineTo(limit, 470 - 360 * readiness)
    ctx.stroke()
    ctx.restore()
  }
  ctx.save()
  const pitch = Math.max(2.85, cell * 0.8)
  ctx.translate(limit - station.length * 3 * pitch, 97 - 7 * pitch)
  ctx.scale(pitch, pitch)
  ctx.fill(lettering(station))
  ctx.restore()

  ctx.globalAlpha = 0.5
  ctx.lineWidth = 0.57 * cell
  for (const x of [310, 670]) {
    ctx.save()
    ctx.translate(x, 815)
    ctx.rotate(-0.42)
    ctx.strokeRect(-49, -9, 98, 18)
    for (const end of [-42, 42]) ctx.fillRect(end - 2, -7, 4, 14)
    for (let i = -3; i <= 3; i++) ctx.fillRect(i * 11 - 3, -1.3, 6, 2.6)
    ctx.restore()
  }
  ctx.restore()
}

function mark(p, subject, phase, ending) {
  const speed = Math.hypot(p.vx, p.vy)
  const stroke = speed && !p.done ? 13 / speed : 0
  // Interpolate between ticks without allowing another tick's worth of
  // movement on a stopped mark. History is sampled from actual positions.
  const t = p.done ? 0 : phase
  let side = p.x < 500 ? 'left' : 'right'
  if (subject) side = p.done ? 'inset' : 'below'
  else if (p.done && !p.late) side = 'above'
  return {
    id: p.id,
    x: p.x + p.vx * t,
    y: p.y + p.vy * t,
    dx: p.vx * stroke,
    dy: p.vy * stroke,
    trail: ending ? [] : p.trail.slice(0, 42).filter((_, i) => i % 3 === 2),
    lines: [subject ? p.id : p.name.toUpperCase(), p.tag],
    glyph: subject && p.tag !== 'USAF' ? 'diamond' : 'circle',
    side,
    sector: true,
    dim: p.done,
    queued: !p.done && p.urgent,
  }
}

export function flightFrame(s, view, c) {
  const f = c.flight
  const ending = f.stage === 'ending'
  const trails = view.trails ?? true
  const phase = view.reduced ? 0 : Math.floor((view.phase ?? 0) * 4) / 4
  const ready = f.gapUntil || f.ready
  return {
    frame: Math.floor(s.time / 5),
    picture: true,
    records: f.planes.map((p) => mark(p, p.id === c.id, phase, ending)),
    selected: ending ? null : f.focus,
    marked: [],
    links: f.assigned ? [[f.assigned, c.id]] : [],
    guide: [],
    limit: f.line ?? 395,
    station:
      f.gapUntil > s.time
        ? 'HOLD'
        : f.crossed
          ? 'SENT'
          : f.ready <= s.time && f.ready
            ? 'READY'
            : f.ready
              ? 'CALL'
              : 'LINE',
    readiness: ready ? Math.min(1, (s.time - f.called) / (ready - f.called)) : 0,
    previous: trails ? f.previous : undefined,
    routes: trails && ending ? f.planes.map((p) => [[p.x, p.y], ...p.trail]) : undefined,
    // Crop the illustrated coast around the two home fields.
    chart: { x: 232, y: 253, scale: 1.9 },
    center: { x: 500, y: 500 },
    zoom: 1,
    bright: 1.12,
    map: view.map ?? true,
    grid: view.grid ?? true,
    labels: true,
    trails,
    reduced: view.reduced,
  }
}
