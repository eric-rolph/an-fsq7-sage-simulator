import { lettering } from './stencil.js'

// Additional ink for the copy desk. The underlying board, room reflections
// and projection are shared with the earlier games in glass.js.
const amber = '#ffb464'
const violet = '#bba2ff'
const white = '#fff0bb'
const turn = Math.PI * 2
const settleMs = 1250

// T.O. 31P2-2FSQ7-3-62-0 Vol. I p.19. Keep this drum clock on
// presentation time even at 64× or with the simulated air picture paused.
// The violet/amber balance is an optical approximation of P14 afterglow.
export const SD_CYCLE_MS = 2620

export function excitation(time, index, count) {
  // Refresh the track messages separately in successive slots. A whole
  // screen flash would have the unrelated tracks light up in unison.
  const offset = (SD_CYCLE_MS * index) / count
  const age = (time + SD_CYCLE_MS - offset) % SD_CYCLE_MS
  return {
    violet: 0.77 * Math.max(0, 1 - age / 245) ** 2,
    amber: 0.16 * (1 - age / SD_CYCLE_MS) ** 2,
  }
}

// Casteel, Recollections of the SAGE System, “Display”. The latest
// locator is painted by sectorSymbol. Draw only its six prior returns
// here, from the actual history ring, oldest first. Never generate dots
// for a newly acquired track that has no earlier radar samples.
export function radarReturns(c, points, center, zoom, cell) {
  c.save()
  c.fillStyle = amber
  for (let age = 6; age >= 1; age--) {
    for (const p of points) {
      const sample = p.trail?.[age - 1]
      if (!sample) continue
      const [x, y] = sample
      c.globalAlpha = (p.dim && !p.selected ? 0.5 : 1) * 0.8 ** age
      c.beginPath()
      c.arc(500 + (x - center.x) * zoom, 500 + (y - center.y) * zoom, cell * 0.86, 0, turn)
      c.fill()
    }
  }
  // In expansion the digitized reports under a single locator separate.
  // Keep them distinct from the light-gun targets.
  if (zoom>1) for(const p of points) for (const [x,y] of p.echoes||[]) {
    c.globalAlpha=.75
    c.beginPath()
    c.arc(500+(x-center.x)*zoom,500+(y-center.y)*zoom,cell*.66,0,turn)
    c.fill()
  }
  c.restore()
}

export function graticule(c, bright) {
  c.save()
  c.translate(500, 500)
  c.fillStyle = c.strokeStyle = '#ffb769'
  c.globalAlpha = 0.2 * bright
  c.lineWidth = 1.5
  for (const r of [118, 236, 354, 472]) {
    c.beginPath()
    c.arc(0, 0, r, 0, turn)
    c.stroke()
  }
  // Leave the four principal divisions clear for stencil letters.
  for (let i = 0; i < 72; i++) {
    const major = i % 6 === 0
    const length = major ? 17 : 8
    c.globalAlpha = (major ? 0.57 : 0.33) * bright
    if (i % 18 !== 0) c.fillRect(-1, 472 - length, 2, length)
    c.rotate(turn / 72)
  }
  for (const [letter, x, y] of [
    ['N', 0, -456],
    ['E', 456, 0],
    ['S', 0, 456],
    ['W', -456, 0],
  ]) {
    c.save()
    c.translate(x, y)
    c.globalAlpha = 0.58 * bright
    c.scale(3.25, 3.25)
    c.translate(-2.5, -3.5)
    c.fill(lettering(letter))
    c.restore()
  }
  c.restore()
}

// Keep traces out of hollow squares and clip the animated rings before they
// cross a label, including labels belonging to neighboring records.
export function openSpace(points, cell, skipSymbols) {
  const mask = new Path2D()
  mask.rect(0, 0, 1000, 1000)
  for (const p of points) {
    if (skipSymbols && !p.hidePoint) {
      const r = (p.picture ? 5.2 : 7) * cell
      mask.moveTo(p.x + r, p.y)
      mask.arc(p.x, p.y, r, 0, turn)
    }
    if (p.box) {
      const { x, y, w, h } = p.box
      mask.rect(x - cell / 2, y - cell / 2, w + cell, h + cell)
    }
  }
  return mask
}

export function penLinks(c, points, links, cell) {
  const byId = new Map(points.map((p) => [p.id, p]))
  c.save()
  c.lineCap = 'round'
  c.lineWidth = 0.76 * cell
  c.strokeStyle = '#ffcb87ce'
  c.setLineDash([3.6 * cell, 2.5 * cell])
  for (const [first, second] of links) {
    const a = byId.get(first)
    const b = byId.get(second)
    if (!a || !b) continue
    const dx = b.x - a.x
    const dy = b.y - a.y
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.quadraticCurveTo((a.x + b.x) / 2 + dy * 0.21, (a.y + b.y) / 2 - dx * 0.21, b.x, b.y)
    c.stroke()
  }
  c.restore()
}

function corners(c, radius, length, width) {
  c.lineWidth = width
  c.beginPath()
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      c.moveTo(i * (radius - length), j * radius)
      c.lineTo(i * radius, j * radius)
      c.lineTo(i * radius, j * (radius - length))
    }
  }
  c.stroke()
}

// Single-phosphor marks for the sector watch. Status remains legible with
// labels suppressed, including the distinction between open and reported.
export function sectorSymbol(c, p, cell, flash) {
  const dim = p.dim && !p.selected && !p.guide
  const gold = flash ? '#eddbff' : '#ffcd7b'
  const glow = flash ? '#d9b4ff' : amber
  c.save()
  if (dim) c.globalAlpha *= 0.57
  c.save()
  c.translate(p.x, p.y)
  c.scale(cell, cell)
  c.strokeStyle = glow
  c.lineWidth = 0.65
  const len = Math.hypot(p.vx, p.vy)
  const gap = p.hidePoint ? 0 : p.selected || p.guide || p.queued ? 9 : dim ? 4.4 : 5.7
  if (len > gap * cell) {
    c.beginPath()
    c.moveTo((gap * p.vx) / len, (gap * p.vy) / len)
    c.lineTo(p.vx / cell, p.vy / cell)
    c.stroke()
  }
  if (!p.hidePoint) {
    // The point feature remains identifiable when the vector or either
    // character group is switched out. The larger status marks are game aids.
    if (p.picture && p.glyph !== 'reported') {
      c.beginPath()
      c.fillStyle = flash ? '#efe6ff' : '#ffe599'
      c.arc(0, 0, 1.02, 0, turn)
      c.fill()
    }
    c.strokeStyle = dim ? glow : gold
    c.lineWidth = dim ? 1.04 : 1.37
    c.beginPath()
    if (p.glyph === 'circle') {
      c.arc(0, 0, dim ? 3.1 : 4.65, 0, turn)
    } else if (p.glyph === 'cross') {
      c.moveTo(-4.2, 0)
      c.lineTo(4.2, 0)
      c.moveTo(0, -4.2)
      c.lineTo(0, 4.2)
    } else if (p.glyph === 'chevron') {
      c.moveTo(-2.5, -4.1)
      c.lineTo(2.8, 0)
      c.lineTo(-2.5, 4.1)
    } else {
      const r = dim ? 4 : 5.3
      c.moveTo(0, -r)
      c.lineTo(r, 0)
      c.lineTo(0, r)
      c.lineTo(-r, 0)
      c.closePath()
      if (p.glyph === 'reported') {
        c.fillStyle = gold
        c.fillRect(-2, -2, 4, 4)
      }
    }
    c.stroke()
    if (p.selected) {
      c.strokeStyle = white
      corners(c, 7.2, 3.1, 1.25)
    }
  }
  c.restore()
  if (p.box) {
    c.translate(p.box.x, p.box.y)
    c.scale(p.box.cell, p.box.cell)
    p.lines.forEach((line, i) => {
      c.fillStyle = i === 0 ? gold : i === 2 && p.urgent ? white : glow
      c.fill(line)
      c.translate(0, 9)
    })
  }
  c.restore()
}

// Painting the two phosphors separately avoids orange bloom in violet text.
// The custom labels have the same row pitch and stencil as the replay desk.
export function copySymbol(warm, cool, p, cell, flash) {
  const square = p.glyph === 'square'
  const boxed = p.glyph === 'both'
  const orange = flash ? '#ffe5ce' : amber
  const lilac = flash ? '#e7daff' : violet
  if (!flash) {
    const stroke = p.violet ? cool : warm
    const length = Math.hypot(p.vx, p.vy)
    const gap = cell * (boxed || square ? 7.2 : 5.8)
    if (length > gap) {
      stroke.strokeStyle = p.violet ? lilac : orange
      stroke.lineWidth = 0.63 * cell
      stroke.beginPath()
      stroke.moveTo(p.x + (p.vx * gap) / length, p.y + (p.vy * gap) / length)
      stroke.lineTo(p.x + p.vx, p.y + p.vy)
      stroke.stroke()
    }
  }
  const c = square ? cool : warm
  c.save()
  c.translate(p.x, p.y)
  c.scale(cell, cell)
  if (boxed || square) {
    c.strokeStyle = square ? lilac : orange
    c.lineWidth = square ? 1.35 : 0.94
    c.strokeRect(-4.75, -4.75, 9.5, 9.5)
  }
  if (!square) {
    const r = boxed ? 2.75 : 5.2
    c.strokeStyle = boxed ? orange : '#ffcf78'
    c.lineWidth = boxed ? 1.18 : 1.78
    c.beginPath()
    c.moveTo(-r, 0)
    c.lineTo(r, 0)
    c.moveTo(0, -r)
    c.lineTo(0, r)
    c.stroke()
  }
  c.strokeStyle = square ? '#e8dfff' : white
  if (p.marked && !p.queued) {
    c.beginPath()
    c.arc(0, 0, 7.3, 0, turn)
    c.lineWidth = 0.74
    c.stroke()
  }
  if (p.selected) corners(c, 7.05, 3.25, 1.3)
  c.restore()

  if (!p.box) return
  p.lines.forEach((line, i) => {
    const purple = p.violet || (p.alert && i === p.lines.length - 1)
    const ink = purple ? cool : warm
    ink.save()
    ink.translate(p.box.x, p.box.y + i * 9 * p.box.cell)
    ink.scale(p.box.cell, p.box.cell)
    ink.fillStyle = purple ? lilac : flash || i === 0 ? '#ffcf85' : orange
    ink.fill(line)
    ink.restore()
  })
}

// Start the impression once per false → true transition. It survives a
// short pulse from the caller and never replays on an ordinary redraw.
export function freshSince(p, previous, now) {
  if (p.fresh && !previous?.fresh) return now
  if (previous?.since !== undefined && now - previous.since < settleMs) return previous.since
}

export function copyCues(c, p, cell, now, reduced, bright) {
  c.save()
  c.translate(p.x, p.y)
  c.scale(cell, cell)
  const intensity = Math.min(1, bright)
  c.fillStyle = c.strokeStyle = p.glyph === 'square' ? '#d6c5ff' : white
  if (p.guide && !p.selected && !p.marked) {
    c.globalAlpha = intensity * (reduced ? 0.88 : 0.67 + 0.3 * Math.sin(now / 260))
    corners(c, 7.2, 2.5, 0.94)
  }
  if (p.queued) {
    for (let i = 0; i < 16; i++) {
      const angle = (turn * i) / 16
      c.globalAlpha = intensity * (reduced ? 0.85 : 0.61 + 0.38 * Math.cos(angle - now / 220))
      c.beginPath()
      c.arc(7.1 * Math.cos(angle), 7.1 * Math.sin(angle), 0.68, 0, turn)
      c.fill()
    }
  }
  if (p.since !== undefined && !reduced) {
    const progress = (now - p.since) / settleMs
    if (progress >= 1) p.since = undefined
    else {
      for (const delay of [0, 0.15]) {
        const t = (progress - delay) / (1 - delay)
        if (t < 0) continue
        c.globalAlpha = intensity * (1 - t) ** 2
        c.strokeStyle = delay ? '#ffb464' : p.sector ? white : '#f0ddff'
        c.lineWidth = 1.4 - t
        c.beginPath()
        c.arc(0, 0, 6.8 + 11 * (1 - (1 - t) ** 2), 0, turn)
        c.stroke()
      }
    }
  }
  c.restore()
}
