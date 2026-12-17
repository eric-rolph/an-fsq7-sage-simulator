// Replayed display settings and the projection used by the CRT, index and light gun.
// The switch arrangement follows T.O. 3-62-0 vol. I, figures 4-14 and 4-15.
// Category assignments, training presets and the resolution limit are game rules.
export const cats = [
  ['traffic', 'FRND', 'Named aircraft'],
  ['unknown', 'UNK', 'Unidentified'],
  ['report', 'RPT', 'Reported unknowns'],
  ['review', 'REV', 'Under review'],
  ['exercise', 'EX', 'Exercise'],
  ['handoff', 'OUT', 'Released to another sector'],
  ['friendly', 'FTR', 'Fighters'],
  ['flight', 'TRK', 'Track under investigation'],
  ['map', 'MAP', 'Coastline'],
  ['trails', 'RD', 'Radar history'],
  ['grid', 'GRID', 'Reference grid'],
]
export const features = [
  ['number', 'NO', 'Track number'],
  ['identity', 'ID', 'Flight identity'],
  ['vector', 'VEC', 'Course vector'],
  ['point', 'LOC', 'Locator'],
]

export const settings = () => ({
  routing: Object.fromEntries(
    cats.map(([k]) => [k, k === 'grid' ? 0 : ['traffic', 'handoff'].includes(k) ? -1 : 1]),
  ),
  banks: [
    { number: true, identity: true, vector: true, point: true, bright: false },
    { number: true, identity: true, vector: true, point: true, bright: true },
  ],
  expansion: 1,
  x: 4,
  y: 4,
  level: 1,
  lighting: true,
  shelf: true,
  blank: false,
  erase: false,
  dd: null,
  ddKey: '',
  reset: '',
  lastBank: {},
})
const position = (name, v) => name + ' · ' + ['left bank', 'off', 'right bank'][v + 1]
export const descriptors = ['CNTD', 'NORM', 'EXPD']
export function switchLabel(control) {
  const [type, id, which] = control.split('-')
  if (type === 'cat') return cats.find((c) => c[0] === id)?.[2]
  if (type === 'bank')
    return (
      (id === '0' ? 'Left' : 'Right') + ' bank · ' + (features.find((f) => f[0] === which)?.[2] || 'Bright')
    )
  if (type === 'x' || type === 'y') return 'Off-center ' + type.toUpperCase() + ' ' + id
  return {
    expansion: 'Expansion',
    unit: 'Unit status',
    normal: 'Restore display',
    light: 'Panel light',
    desk: 'Desk light',
    brightness: 'Intensity',
    erase: 'Erase digital display',
    reset: 'Reset alarm',
  }[type]
}
export function settingValue(v, control) {
  const [type, id, feature] = control.split('-')
  if (type === 'cat') return position(cats.find((c) => c[0] === id)[2], v.routing[id])
  if (type === 'bank') return switchLabel(control) + (v.banks[id][feature] ? ' on' : ' off')
  if (type === 'x' || type === 'y') return switchLabel(control) + (v[type] === Number(id) ? ' selected' : '')
  if (type === 'expansion') return 'Expansion · ' + descriptors[v.expansion]
  if (type === 'unit') return v.blank ? 'Standby · restore signal' : 'Operate · set standby'
  if (type === 'brightness') return 'Brightness · ' + ['low', 'normal', 'high'][v.level]
  return switchLabel(control)
}
export function operate(v, control) {
  const [type, id, feature] = control.split('-')
  if (type === 'cat') {
    const prev = v.routing[id]
    // Center detent is OFF. Repeated operation alternates the two banks.
    const memory = (v.lastBank ??= {})
    if (prev) memory[id] = prev
    v.routing[id] = prev ? 0 : -(memory[id] ?? -1)
  } else if (type === 'bank') v.banks[id][feature] = !v.banks[id][feature]
  else if (type === 'x' || type === 'y') v[type] = Number(id)
  else if (type === 'expansion') v.expansion = (v.expansion + 1) % 3
  else if (type === 'unit') v.blank = !v.blank
  else if (type === 'light') v.lighting = !v.lighting
  else if (type === 'desk') v.shelf = !v.shelf
  else if (type === 'brightness') v.level = (v.level + 1) % 3
  else if (type === 'erase') v.erase = true
  else if (type === 'reset') v.reset = v.signal
  else if (type === 'normal') Object.assign(v, settings())
}

const category = (p, air) =>
  air
    ? p.glyph === 'circle' && ['TOM', 'JACK'].includes(p.id)
      ? 'friendly'
      : 'flight'
    : p.glyph === 'reported'
      ? 'report'
      : p.glyph === 'cross'
        ? 'exercise'
        : p.glyph === 'chevron'
          ? 'handoff'
          : p.lines[1] === 'REV'
            ? 'review'
            : p.glyph === 'diamond'
              ? 'unknown'
              : 'traffic'

export function routed(frame, v) {
  const rt = v.routing
  frame.zoom = [0.5, 1, 4][v.expansion]
  if (v.expansion === 2) frame.center = { x: v.x * 125, y: (8 - v.y) * 125 }
  frame.bright = [0.76, 1.08, 1.38][v.level]
  for (const key of ['map', 'trails', 'grid']) frame[key] = !!rt[key]
  // DAB-forced active messages bypass optional selectors. There must
  // always be a visible locator for the order currently under the pen.
  const override = new Set([frame.selected, ...frame.guide, ...frame.marked])
  frame.records = v.blank
    ? []
    : frame.records.flatMap((p) => {
        if (p.echo) return rt.trails ? [p] : []
        const route = rt[category(p, frame.limit != null)]
        const forced = override.has(p.id) || p.queued || p.highlight || p.assigned
        if (!route && !forced) return []
        const b = v.banks[route === -1 ? 0 : 1]
        if (!b.point && !forced && !b.vector && !b.number && !b.identity) return []
        const lines =
          forced && !frame.instrument
            ? p.lines
            : p.lines.filter((_, i) => route && (i ? b.identity : b.number))
        return [
          {
            ...p,
            lines,
            hidePoint: !b.point && !forced,
            dx: (route && b.vector) || (forced && !frame.instrument) ? p.dx : 0,
            dy: (route && b.vector) || (forced && !frame.instrument) ? p.dy : 0,
            dim: !forced && (p.dim || !b.bright),
          },
        ]
      })
  // A practice return in formation is visible but cannot be picked
  // separately until the operator filters or expands the picture.
  for (const p of frame.records) {
    if (!p.alongside) continue
    const q = frame.records.find((other) => other.id === p.alongside)
    if (q && !q.hidePoint && !p.hidePoint && frame.zoom * Math.hypot(p.x - q.x, p.y - q.y) < aperture)
      p.overlap = true
  }
  return frame
}

const panelControls = new Set([
  ...cats.map(([id]) => 'cat-' + id),
  ...[0, 1].flatMap((bank) =>
    ['bright', ...features.map(([id]) => id)].map((key) => 'bank-' + bank + '-' + key),
  ),
  ...['x', 'y'].flatMap((axis) => Array.from({ length: 7 }, (_, i) => axis + '-' + (i + 1))),
  'unit',
  'expansion',
  'normal',
])
export const onPanel = (key) => panelControls.has(key)

// The first surveillance seat starts with labels suppressed on routine traffic.
// Do not hide names halfway through a report when an old journal is loaded.
export function surveillancePanel(first) {
  const { banks, routing, expansion, x, y, blank, lastBank } = settings()
  if (first) banks[0].identity = false
  routing.trails = 0
  routing.exercise = 0
  return { banks, routing, expansion, x, y, blank, lastBank }
}
export function setPanel(panel, key) {
  if (!onPanel(key)) return false
  if (key === 'normal') {
    // Recover the signal and field of view. Keep the physical lever positions.
    Object.assign(panel, { expansion: 1, x: 4, y: 4, blank: false })
  } else operate(panel, key)
  return true
}

export const bankFor = (panel, cat) => {
  const side = panel.routing[cat]
  return side && panel.banks[side < 0 ? 0 : 1]
}
export function projected(p, frame) {
  return { x: 500 + (p.x - frame.center.x) * frame.zoom, y: 500 + (p.y - frame.center.y) * frame.zoom }
}
export function inGlass(p, frame) {
  const { x, y } = projected(p, frame)
  return Math.hypot(x - 500, y - 500) <= 476
}
export function visiblePlots(frame) {
  return frame.records.filter((p) => !p.overlap && inGlass(p, frame) && (!p.hidePoint || p.lines.length))
}

// A pair inside one light-gun aperture has no separate targets. No prescribed
// pair of keys: any expanded view that separates and contains both works.
const aperture = 86
export function resolved(panel, fix) {
  if (panel.blank || !panel.routing.trails) return false
  const zoom = [0.5, 1, 4][panel.expansion]
  const center = { x: panel.x * 125, y: (8 - panel.y) * 125 }
  return fix.points.every(
    (p, i) =>
      inGlass(p, { center, zoom }) &&
      fix.points.slice(i + 1).every((q) => zoom * Math.hypot(p.x - q.x, p.y - q.y) >= aperture),
  )
}
