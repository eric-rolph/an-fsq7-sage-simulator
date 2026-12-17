import { drawCoast } from '../coast.js'
import { flightChart } from './flight-glass.js'
import { lettering } from './stencil.js'
import {
  copyCues,
  copySymbol,
  excitation,
  freshSince,
  graticule,
  openSpace,
  penLinks,
  radarReturns,
  sectorSymbol,
} from './glass-ink.js'

// The glass is a view of the supplied exercise cards. All drawing and pen
// coordinates use the same 1,000-unit diameter, independently of pixel ratio.
const AMBER = '#ffb464'
const FLASH = '#e2ccfa'
const FLASH_MS = 420
const distance = (x, y) => Math.hypot(x - 500, y - 500)

function surface(size) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')
  c.scale(size / 1000, size / 1000)
  return c
}

function circle(c, x, y, r) {
  c.beginPath()
  c.arc(x, y, r, 0, 2 * Math.PI)
}

function radial(c, x, y, r, stops) {
  const fill = c.createRadialGradient(x, y, 0, x, y, r)
  for (const [pos, color] of stops) fill.addColorStop(pos, color)
  c.fillStyle = fill
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

function lens(c) {
  c.save()
  circle(c, 500, 500, 500)
  c.clip()
  radial(c, 500, 500, 500, [
    [0, '#1d1813'],
    [0.68, '#17130f'],
    [0.9, '#100f0d'],
    [0.975, '#090b0a'],
    [1, '#030505'],
  ])
  // Faint reflection from a cool ceiling lamp, bent around the shoulder.
  c.save()
  c.translate(285, 164)
  c.rotate(-0.61)
  c.scale(1, 0.5)
  radial(c, 0, 0, 327, [
    [0, '#ccf4ff16'],
    [0.65, '#9ab5b90e'],
    [1, '#94d7ed00'],
  ])
  c.translate(36, -80)
  c.scale(1, 0.43)
  radial(c, 0, 0, 182, [
    [0, '#dceef713'],
    [0.7, '#dceef705'],
    [1, '#dceef700'],
  ])
  c.restore()
  c.lineCap = 'round'
  for (const [r, w, a, b, col] of [
    [482, 1.5, 0, Math.PI * 2, '#ffb46423'],
    [491, 7, 3.58, 5.12, '#bcddd20b'],
    [494, 2, 3.98, 4.62, '#e1f4ff21'],
    [489, 4, 0.24, 1.72, '#d1edff0c'],
    [493, 1.5, 0.66, 1.91, '#9dcdff12'],
  ]) {
    c.lineWidth = w
    c.strokeStyle = col
    c.beginPath()
    c.arc(500, 500, r, a, b)
    c.stroke()
  }
  c.restore()
}

// Redrawn only for a change of scale, center or chart switch.
function plate(size, { map, center, zoom, bright, grid, chart: crop }) {
  const c = surface(size)
  lens(c)
  if (grid) graticule(c, bright)
  if (!map) return c.canvas
  const chart = surface(size)
  chart.translate(500, 500)
  chart.scale(zoom, zoom)
  chart.translate(-center.x, -center.y)
  // The original harbor drawing is 1000 × 700. Fill the circular aperture
  // with its central portion, leaving the cut edges outside the glass.
  chart.translate(500, 500)
  chart.scale(crop?.scale ?? 1.33, crop?.scale ?? 1.435)
  chart.translate(-(crop?.x ?? 475), -(crop?.y ?? 350))
  // The mainland polygon closes beyond the 1,000 × 700 map. At half
  // scale those edges would look like two straight coastlines.
  chart.beginPath()
  chart.rect(0, 0, 1000, 700)
  chart.clip()
  drawCoast(chart, zoom === 4)
  c.save()
  circle(c, 500, 500, 481)
  c.clip()
  c.globalAlpha = Math.min(1, 0.74 * bright)
  c.drawImage(chart.canvas, 0, 0, 1000, 1000)
  c.restore()
  return c.canvas
}

function boxDistance(x, y, b) {
  return Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h))
}

// A three-line format beside a cross, as in tabular_track_display.js.
// Prefer the middle line level with the point, on the side away from its
// stroke. Stack above/below if the glass edge or another card intervenes.
export function arrange(records, cell, picture = false, symbols = records) {
  const gap = (picture ? 9.7 : 8.5) * cell
  // A track label must be closer to its own mark than to a neighbour.
  // Leave enough black glass for the phosphor bloom between adjacent rows.
  const clearance = (picture ? 3.5 : 2) * cell
  const choices = records.map((p) => {
    const w = cell * (p.columns * 6.25 - 1.25)
    const h = cell * (p.lines.length * 9 - 2)
    const left = [p.x - w - gap, p.y - h / 2]
    const right = [p.x + gap, p.y - h / 2]
    const above = [p.x - w / 2, p.y - h - gap]
    const below = [p.x - w / 2, p.y + gap]
    const belowLeft = [p.x - w, below[1]]
    const belowRight = [p.x, below[1]]
    const options = [
      ...(p.dx > 0 ? [left, right] : [right, left]),
      ...(p.dy > 0 ? [above, below] : [below, above]),
      [left[0], p.y - h],
      [left[0], p.y],
      [right[0], p.y - h],
      [right[0], p.y],
      [p.x - w, above[1]],
      [p.x, above[1]],
      belowLeft,
      belowRight,
    ]
    if (picture) {
      // Give a crowded mark four diagonal ways out before shrinking type.
      const offset = 8.8 * cell
      for (const x of [p.x - offset - w, p.x + offset]) {
        options.push([x, p.y - offset - h], [x, p.y + offset])
      }
    }
    // The new hour-long replay supplies a stable side for each flight.
    // Retain it while zoomed too, unless it would run outside the glass.
    // A departure at the rim leaves its history on the inboard side.
    // Offset its last label below that line instead of hiding the turn.
    const inset = p.x < 500 ? belowRight : belowLeft
    const preferred = { left, right, above, below, inset }[p.side]
    const boxes = options.map(([x, y], i) => {
      const box = { x, y, w, h, cell, cost: i + (preferred && options[i] !== preferred ? 30 : 0) }
      const far = Math.hypot(Math.abs(x + w / 2 - 500) + w / 2, Math.abs(y + h / 2 - 500) + h / 2)
      box.cost += Math.max(0, far - 469) * 50
      const neighbourGap = picture ? boxDistance(p.x, p.y, box) + 3 * cell : gap
      for (const q of symbols) {
        const space = q === p ? gap : neighbourGap
        box.cost += Math.max(0, space - boxDistance(q.x, q.y, box)) * 25
        box.cost += Math.max(0, cell * 2 - boxDistance(q.x + q.vx, q.y + q.vy, box))
      }
      return box
    })
    return { p, boxes: boxes.sort((a, b) => a.cost - b.cost) }
  })
  // Try the preferred side first. At phone size a later card sometimes
  // needs that spot, so allow earlier choices to move out of the way.
  const cards = []
  const overlap = (a, b) => Math.min(a.x + a.w - b.x, b.x + b.w - a.x, a.y + a.h - b.y, b.y + b.h - a.y)
  const free = (box) => box.cost < 100 && !cards.some((a) => overlap(a, box) > -clearance)
  let tries = 0
  function place(i) {
    if (i === choices.length) return true
    if (tries++ > 500) return false
    const { p, boxes } = choices[i]
    for (const box of boxes) {
      if (!free(box)) continue
      p.box = box
      cards.push(box)
      if (choices.slice(i + 1).every((q) => q.boxes.some(free)) && place(i + 1)) return true
      cards.pop()
    }
    return false
  }

  if (!place(0)) {
    if (cell > 3) return arrange(records, cell * 0.95, picture, symbols)
    for (const { p, boxes } of choices) {
      for (const box of boxes) {
        for (const a of cards) {
          box.cost += Math.max(0, overlap(a, box) + cell * 3) * 8
        }
      }
      p.box = boxes.sort((a, b) => a.cost - b.cost)[0]
      cards.push(p.box)
    }
  }
  // Stop the stroke just short of the first character in its path.
  for (const p of records) {
    for (let t = 0.05; t <= 1.01; t += 0.05) {
      if (cards.some((b) => boxDistance(p.x + p.vx * t, p.y + p.vy * t, b) < 2 * cell)) {
        p.vx *= t - 0.05
        p.vy *= t - 0.05
        break
      }
    }
  }
}

function layout(view, cell) {
  const { center, zoom, records, labels, selected, marked } = view
  const points = []
  for (const record of records) {
    const {
      x,
      y,
      id,
      dx = 0,
      dy = 0,
      kind,
      code,
      value,
      side,
      trail,
      glyph,
      violet,
      queued,
      fresh,
      alert,
    } = record
    const px = 500 + (x - center.x) * zoom
    const py = 500 + (y - center.y) * zoom
    if (distance(px, py) > 476) continue
    const factor = Math.min(6 * zoom, 80 / (Math.hypot(dx, dy) || 1))
    const hidePoint = Boolean(record.hidePoint)
    const guide = !hidePoint && view.guide?.includes(id)
    const copy = Boolean(glyph || record.lines || violet || queued || fresh || alert || guide)
    // The watch chief may ask for a flight by its second row. Preserve
    // those names on phones and collapse only completed player reports.
    const compact = record.compact && id !== selected && cell > 4 && records.length > 8 && zoom === 1
    const rows = labels
      ? (
          record.lines?.slice(0, compact ? 1 : 3) ??
          (kind ? [id, kind[0].toUpperCase() + ' ' + code, value] : [id])
        ).map((r) => String(r ?? ''))
      : []
    points.push({
      x: px,
      y: py,
      id,
      dx,
      dy,
      vx: dx * factor,
      vy: dy * factor,
      side,
      trail,
      echoes:record.echoes,
      copy,
      picture: !!view.picture,
      hidePoint,
      sector: record.sector,
      dim: record.dim,
      urgent: record.urgent,
      glyph,
      violet,
      queued: !hidePoint && queued,
      fresh: !hidePoint && fresh,
      alert,
      guide,
      columns: record.lines ? Math.max(1, ...rows.map((r) => r.length)) : 4,
      lines: rows.map(lettering),
      selected: selected === id,
      marked: marked.includes(id),
    })
  }
  if (labels) {
    const cards = points.filter((p) => p.lines.length)
    // Unlettered traffic stays on the glass behind a Division report.
    arrange(cards, cell, view.picture, view.picture ? points : cards)
  }
  return points
}

function history(c, view, points, cell) {
  const { center, frame, zoom, trails } = view
  if (view.picture) {
    if (trails) radarReturns(c, points, center, zoom, cell)
    return
  }
  c.fillStyle = AMBER
  // A repeatable stippled test pattern, independent of the clickable records.
  for (let i = 1; i <= 69; i++) {
    const x = 500 + (500 + 436 * Math.sqrt(i / 69) * Math.sin(i * 2.4) - center.x) * zoom
    const y = 500 + (500 + 436 * Math.sqrt(i / 69) * Math.cos(i * 2.4) - center.y) * zoom
    c.globalAlpha = 0.26 + 0.15 * Math.sin(frame * 0.3 + i)
    c.fillRect(x, y, cell * (1 + (i % 3) * 0.4), cell * 0.9)
    if (i % 4 === 0) c.fillRect(x + 4, y - 8, 3, 2)
    if (i % 5 === 0) c.fillRect(x - 7, y + 4, 2, 2)
  }
  if (trails) {
    for (const p of points) {
      // The longer civil replay retains a faint curve of earlier samples.
      // Keep the original decay and nine linear dots for short exercises.
      const decay = p.trail ? 0.99891 : 0.998
      const strength = p.sector ? (p.dim && !p.selected ? 0.58 : 1) : 0.83
      for (let age = 1; age <= (p.trail?.length ?? 9); age++) {
        c.globalAlpha = strength * Math.pow(decay, age * 60 * 2.6)
        if (p.trail) {
          const [x, y] = p.trail[age - 1]
          circle(c, 500 + (x - center.x) * zoom, 500 + (y - center.y) * zoom, cell * 0.68)
        } else {
          circle(c, p.x - p.dx * zoom * age, p.y - p.dy * zoom * age, cell * 0.68)
        }
        c.fill()
      }
    }
  }
  c.globalAlpha = 1
}

function symbols(c, p, cell, flash = false, cool = c) {
  if (p.sector) return sectorSymbol(c, p, cell, flash)
  if (p.copy) return copySymbol(c, cool, p, cell, flash)
  c.save()
  c.fillStyle = c.strokeStyle = flash ? FLASH : AMBER
  c.translate(p.x, p.y)
  if (!flash) {
    c.lineWidth = 0.6 * cell
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(p.vx, p.vy)
    c.stroke()
  }
  c.scale(cell, cell)
  c.lineWidth = 1.1
  c.beginPath()
  c.moveTo(-3.2, 0)
  c.lineTo(3.2, 0)
  c.moveTo(0, -3.2)
  c.lineTo(0, 3.2)
  c.stroke()
  if (p.selected) {
    circle(c, 0, 0, 5.7)
    c.lineWidth = 0.8
    c.stroke()
  }
  if (p.marked) {
    c.lineWidth = 1.1
    c.beginPath()
    for (const side of [-1, 1]) {
      c.moveTo(2 * side, -5.8)
      c.lineTo(5.8 * side, -5.8)
      c.lineTo(5.8 * side, -2)
      c.moveTo(2 * side, 5.8)
      c.lineTo(5.8 * side, 5.8)
      c.lineTo(5.8 * side, 2)
    }
    c.stroke()
  }
  c.restore()
  if (!p.box) return
  c.save()
  c.translate(p.box.x, p.box.y)
  c.scale(p.box.cell, p.box.cell)
  p.lines.forEach((line, i) => {
    c.fillStyle = flash ? FLASH : i === 0 ? '#ffcf85' : AMBER
    c.fill(line)
    c.translate(0, 9)
  })
  c.restore()
}

function image(size, base, view, points, cell) {
  const c = surface(size)
  c.drawImage(base, 0, 0, 1000, 1000)
  c.save()
  circle(c, 500, 500, 481)
  c.clip()
  const ink = surface(size)
  const purple = points.some((p) => p.violet || p.alert || p.glyph === 'square') ? surface(size) : null
  ink.save()
  if (view.links?.length || points.some((p) => p.copy)) ink.clip(openSpace(points, cell, true), 'evenodd')
  if (view.limit != null) flightChart(ink, view, cell)
  history(ink, view, points, cell)
  if (view.links?.length) penLinks(ink, points, view.links, cell)
  ink.restore()
  for (const p of points) {
    if (!p.hidePoint && (p.selected || p.marked)) {
      const color = p.glyph === 'square' ? '#a47cff' : '#ffb154'
      radial(c, p.x, p.y, 15 * cell, [
        [0, color + '54'],
        [1, '#ff8c0000'],
      ])
    }
    symbols(ink, p, cell, false, purple ?? ink)
  }
  // A separate pass for optical bloom keeps the stencil itself sharp.
  c.globalCompositeOperation = 'lighter'
  function bloom(layer, color) {
    c.globalAlpha = Math.min(1, 0.82 * view.bright)
    c.shadowColor = color
    c.shadowBlur = size * cell * (view.picture ? 0.00175 : 0.0025)
    c.drawImage(layer.canvas, 0, 0, 1000, 1000)
    c.shadowBlur = 0
    if (view.bright > 1.22) {
      c.globalAlpha = view.bright * 0.82 - 1
      c.drawImage(layer.canvas, 0, 0, 1000, 1000)
    }
  }
  bloom(ink, '#ff861cca')
  if (purple) bloom(purple, '#9452ffcb')
  c.restore()
  return c.canvas
}

// Archive a single exposure at a fixed resolution. CSS can shrink the print
// independently of the live display without moving its labels or pen marks.
export function printGlass(canvas, view) {
  const size = 900
  const cell = 5
  const points = layout(view, cell)
  // Pending dots are animated on live glass. A marked print uses a solid ring.
  for (const p of points) if (p.marked) p.queued = false
  canvas.width = canvas.height = size
  const still = image(size, plate(size, view), view, points, cell)
  canvas.getContext('2d').drawImage(still, 0, 0)
  return canvas
}

export function mountGlass(canvas, getView, onPick) {
  const ctx = canvas.getContext('2d')
  let animation,
    base,
    scene,
    cueMask,
    plateKey,
    sceneKey,
    lastFrame,
    lastExcitation,
    flashedAt,
    points = []
  let width = 0,
    size = 0,
    cell = 0
  let pointer,
    hover,
    previewEnabled = false
  function resize() {
    pointer = null
    width = canvas.getBoundingClientRect().width
    size = Math.min(1800, Math.max(800, Math.round(width * Math.max(1.5, devicePixelRatio))))
    canvas.width = canvas.height = size
    ctx.setTransform(size / 1000, 0, 0, size / 1000, 0, 0)
    sceneKey = ''
  }

  function paint(now) {
    const view = getView()
    if (!view || !width) return
    if (view.picture && !previewEnabled) {
      canvas.addEventListener('pointermove', preview)
      canvas.addEventListener('pointerleave', preview)
      previewEnabled = true
    }
    const key = JSON.stringify(view)
    const changed = key !== sceneKey
    if (changed) {
      sceneKey = key
      const chart = JSON.stringify([
        size,
        view.map,
        view.chart,
        view.center,
        view.zoom,
        view.bright,
        view.grid,
      ])
      if (chart !== plateKey) {
        base = plate(size, view)
        plateKey = chart
      }
      if (view.frame !== lastFrame) {
        lastFrame = view.frame
        flashedAt = view.reduced || view.picture ? null : now
      }
      const previous = points
      cell = view.picture
        ? Math.max(3.05, Math.min(6.35, 1860 / width))
        : Math.max(2.9, Math.min(5.25, 1660 / width))
      points = layout(view, cell)
      // If the label solver reduced the type, keep the selection corners
      // and waiting rings at the same pitch so they don't cross the text.
      if (view.picture) cell = points.find((p) => p.box)?.box.cell ?? cell
      for (const p of points) {
        if (p.copy && !p.hidePoint)
          p.since = freshSince(
            p,
            previous.find((q) => q.id === p.id),
            now,
          )
      }
      cueMask = points.some((p) => p.copy) ? openSpace(points, cell, false) : null
      scene = image(size, base, view, points, cell)
    }
    const previousHover = hover
    hover = view.picture && pointer ? nearest(pointer) : null
    const cue = points.some((p) => p.queued || p.guide || p.since !== undefined)
    const refreshing = view.picture && !view.reduced && points.length
    const sample = Math.floor(now / 40)
    if (
      !changed &&
      previousHover === hover &&
      flashedAt === null &&
      (!cue || view.reduced) &&
      (!refreshing || sample === lastExcitation)
    )
      return
    lastExcitation = sample
    ctx.clearRect(0, 0, 1000, 1000)
    ctx.drawImage(scene, 0, 0, 1000, 1000)
    // The light gun's red sighting ring follows the mouse while the
    // press still uses the forgiving hit area shared with touchscreens.
    if (hover && !hover.hidePoint) {
      ctx.save()
      circle(ctx, hover.x, hover.y, 6.5 * cell)
      ctx.strokeStyle = '#ff534cd8'
      ctx.lineWidth = 0.78 * cell
      ctx.stroke()
      ctx.restore()
    }
    if (flashedAt === null && !cue && !refreshing) return
    const age = flashedAt === null ? Infinity : now - flashedAt
    if (age >= FLASH_MS + points.length * 52 || view.reduced) flashedAt = null
    ctx.save()
    circle(ctx, 500, 500, 481)
    ctx.clip()
    if (cue) {
      ctx.save()
      ctx.clip(cueMask, 'evenodd')
      for (const p of points) {
        if (p.queued || p.guide || p.since !== undefined) {
          copyCues(ctx, p, cell, now, view.reduced, view.bright)
        }
      }
      ctx.restore()
    }
    points.forEach((p, i) => {
      if (refreshing) {
        const { amber, violet } = excitation(now, i, points.length)
        if (amber > 0.01) {
          ctx.globalAlpha = Math.min(1, amber * view.bright)
          symbols(ctx, p, cell)
        }
        if (violet > 0.01) {
          ctx.globalAlpha = Math.min(1, violet * view.bright)
          symbols(ctx, p, cell, true)
        }
        return
      }
      const fade = 1 - (age - i * 52) / FLASH_MS
      if (flashedAt === null || fade <= 0 || fade > 1) return
      ctx.globalAlpha = Math.min(0.8, 0.74 * view.bright) * fade * fade
      symbols(ctx, p, cell, true)
    })
    ctx.restore()
  }

  function loop(now) {
    paint(now)
    animation = requestAnimationFrame(loop)
  }

  function position(event) {
    const rect = canvas.getBoundingClientRect()
    const x = ((event.clientX - rect.left) * 1000) / rect.width
    const y = ((event.clientY - rect.top) * 1000) / rect.height
    return { x, y, reach: Math.max(21, 16000 / rect.width) }
  }
  function nearest({ x, y, reach }) {
    if (distance(x, y) > 492) return null
    let best = reach
    let pen = null
    for (const p of points) {
      const d = Math.min(
        p.hidePoint ? Infinity : Math.hypot(p.x - x, p.y - y),
        p.box ? boxDistance(x, y, p.box) : Infinity,
      )
      if (d < best) {
        best = d
        pen = p
      }
    }
    return pen
  }
  function pick(event) {
    const pen = nearest(position(event))
    if (pen) onPick(pen.id)
  }
  function preview(event) {
    pointer = event.type === 'pointermove' && event.pointerType === 'mouse' ? position(event) : null
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  canvas.addEventListener('click', pick)
  resize()
  loop(performance.now())
  return () => {
    observer.disconnect()
    cancelAnimationFrame(animation)
    canvas.removeEventListener('click', pick)
    canvas.removeEventListener('pointermove', preview)
    canvas.removeEventListener('pointerleave', preview)
  }
}
