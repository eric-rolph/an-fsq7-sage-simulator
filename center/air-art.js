// A stage for the radio play. The three arcs are drawn in glass coordinates,
// independent of the sky behind the desk. Only the script moves the marks.
function overhead(t, returning = false) {
  if (returning && t > 0.75) {
    const turn = (t - 0.75) * Math.PI * 4
    const [x, y] = overhead(0.75)
    return [x + 114 * Math.sin(turn), y + 62 * (1 - Math.cos(turn))]
  }
  const a = (t - 0.5) * 1.6
  return [500 + 226 * Math.sin(a), 111 + 96 * (1 - Math.cos(a))]
}

function pilot(t, right) {
  const a = (t - 0.5) * 2.45
  const spread = 258 + 114 * Math.cos(a)
  return [500 + (right ? spread : -spread), (right ? 477 : 462) + 82 * Math.sin(a)]
}

function moving(path, t, glyph, side) {
  const [x, y] = path(t)
  const [nextX, nextY] = path(t + 0.01)
  const scale = 12 / Math.hypot(nextX - x, nextY - y)
  // Include the lead-in to the first line so the pilots arrive already moving.
  const trail = Array.from({ length: 14 }, (_, i) => path(t - (i + 1) * 0.065))
  return { x, y, dx: (nextX - x) * scale, dy: (nextY - y) * scale, trail, glyph, side }
}

// Keep the three desk buttons in fixed places even when Jean is off the line.
const desks = {
  NORAD: { x: 126, y: 698, glyph: 'both', side: 'right' },
  RESCUE: { x: 874, y: 698, glyph: 'cross', side: 'left' },
  JEAN: { x: 480, y: 773, glyph: 'chevron', side: 'below' },
}

function stageMark(key, scene) {
  if (desks[key]) return { ...desks[key], dx: 0, dy: 0, trail: [] }
  if (key === String(scene.id))
    return moving((t) => overhead(t, scene.returning), scene.progress, 'diamond', 'below')
  const right = key === 'JACK'
  return moving((t) => pilot(t, right), scene.progress, 'circle', right ? 'left' : 'right')
}

export function airFrame(s, view, scene) {
  const { labels, selected, guides, links, active, muted } = scene
  const records = Object.entries(labels).map(([key, lines]) => {
    const mark = stageMark(key, scene)
    const live = active.includes(key)
    return {
      ...mark,
      id: key,
      lines,
      sector: mark.glyph !== 'both',
      dim: muted.includes(key),
      queued: live,
      fresh: live,
    }
  })
  return {
    frame: scene.frame ?? s.time,
    picture: true,
    records,
    guide: guides,
    selected,
    marked: active,
    links,
    center: { x: 500, y: 500 },
    zoom: 1,
    bright: 1.14,
    map: false,
    grid: view.grid ?? true,
    labels: true,
    trails: view.trails ?? true,
    reduced: view.reduced,
  }
}
