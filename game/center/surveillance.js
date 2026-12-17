// Read the same plotted evidence with either a light gun or a keyboard.
// Corrections, zoom and role changes are handled by the watch journal.
import { inGlass, visiblePlots, projected, resolved, bankFor } from './station-controls.js'
import { reportHistory, reportKind } from './report-scope.js'

export function echoFrame(frame, f, panel) {
  if (!['acquire', 'scanning'].includes(f.seat)) return frame
  const fix = f.fix
  const clear = resolved(panel, fix)
  // At normal scale there is one old track and a merged radar report.
  // At high magnification the raw radar returns can be designated individually.
  if (clear) {
    frame.records = fix.points.map((p) => ({
      ...p,
      echo: true,
      sector: true,
      dx: 0,
      dy: 0,
      side: 'below',
      lines: [],
      glyph: 'circle',
      dim: false,
    }))
    frame.selected = null
    frame.limit = null
    frame.previous = undefined
  } else {
    const old = frame.records[0]
    Object.assign(old, {
      x: fix.x,
      y: fix.y,
      lines: [old.id, 'LOST'],
      dx: 0,
      dy: 0,
      trail: fix.points.find((p) => p.trail.length).trail.slice(1),
      assigned: true,
    })
  }
  return frame
}

const xy = (p, frame) => {
  const { x, y } = projected(p, frame)
  return Math.round(x) + ',' + Math.round(y)
}
export function visibleIndex(s, t, flight, frame, key) {
  const visible = visiblePlots(frame)
  if (flight?.seat === 'scanning')
    return (
      '<p>The next plot is due in ' +
      8 * (flight.fix.until - s.time) +
      ' seconds. Return to the scope to resume.</p>'
    )
  if (flight?.seat === 'acquire') {
    const dots = visible.find((p) => p.echo && p.trail.length)?.trail
    if (!dots)
      return (
        '<p>No separate returns in this view. Switch RD on, set COL and ROW from the small tube and turn EXPANSION to EXPD.</p>' +
        key('display', 'Panel controls')
      )
    const [last, prior] = dots
    const history =
      inGlass({ x: last[0], y: last[1] }, frame) && inGlass({ x: prior[0], y: prior[1] }, frame)
        ? '<p class="echo-history">Last two fixes ' +
          xy({ x: prior[0], y: prior[1] }, frame) +
          ' → ' +
          xy({ x: last[0], y: last[1] }, frame) +
          '</p>'
        : '<p>The last two fixes are outside this view. Center on the column and row on the small tube.</p>'
    return (
      '<p>Positions on the expanded tube. The first number increases to the right. The second increases downward. Follow the same distance and direction one more step.</p>' +
      history +
      '<div class="track-index">' +
      visible
        .map((p) => key('pen', 'Return ' + p.id.at(-1).toUpperCase() + ' · ' + xy(p, frame), p.id))
        .join('') +
      '</div>'
    )
  }
  const picks = visible.filter(
    (p) => flight || !t?.paper || s.outcome || s.tour.auto || t.paper.pool.includes(p.id),
  )
  const rows = picks
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((p) => {
      const trail = frame.trails ? reportHistory(t, p) : ''
      const position = 'Locator at ' + xy(p, frame)
      const text = (p.lines.length ? p.lines.join(' · ') : position) + (trail ? ' · ' + trail : '')
      return key('pen', text, p.id, flight?.focus === p.id || t?.marks?.includes(p.id) ? 'lit' : '')
    })
  const overlap = frame.records.some((p) => p.overlap)
    ? '<p>Overlapping returns. Suppress FRND or expand the pair to select one.</p>'
    : ''
  return (
    overlap +
    '<p>' +
    (rows.length
      ? 'Select a visible mark to use the light gun. The index follows the display switches.'
      : 'No targets in this view. Check the category switches and expansion.') +
    '</p><div class="track-index">' +
    rows.join('') +
    '</div>' +
    key('display', 'Panel controls')
  )
}

export function acquireSlip(s, c, { slip, key }) {
  const f = c.flight,
    v = s.panel,
    fix = f.fix
  const found = resolved(v, fix)
  const aimed = v.x === fix.column && v.y === fix.row
  const mode = ['CNTD', 'NORM', 'EXPD'][v.expansion]
  const three = fix.points.length === 3
  const hint = v.blank
    ? 'Set UNIT STATUS to OPERATE.'
    : !v.routing.trails
      ? 'Radar history is off. Flip RD on the left of the scope to see the earlier plots.'
      : !found && !aimed
        ? 'Read COL and ROW on the small tube. Set that column above the scope and that row on the left.'
        : v.expansion !== 2
          ? 'Turn EXPANSION to EXPD to separate the returns.'
          : three
            ? 'Check the spacing between dots. Pick the return one interval past the brightest dot.'
            : 'Follow the dots one more step. Touch the return on that course with the light gun.'
  const scan = found && c.day > 0 && !fix.sampled ? key('air', 'Take another plot · 24 seconds', 'scan') : ''
  const body =
    found && fix.sampled
      ? 'One echo moved in the last 24 seconds. The other stayed put. Both pilots are still on station.'
      : found
        ? (three
            ? 'Two returns line up with the track. Only one fits its speed.'
            : 'One echo continues the track. The other may be clutter.') +
          ' A false fix costs both pilots 48 seconds.'
        : 'We lost ' +
          c.id +
          '. ' +
          (three ? 'Three returns' : 'Two returns') +
          ' fall inside one aiming circle. The patrol needs a position.'
  return slip(
    'Air surveillance · ' + c.id,
    found ? 'Which return fits the track?' : 'Recover track ' + c.id,
    '<p>' + body + '</p><p class="pencil">' + hint + '</p>',
    '<div class="instrument-strip"><span>RD ' +
      (v.routing.trails ? 'ON' : 'OFF') +
      '</span><span>SET TO &nbsp;' +
      v.x +
      ' / ' +
      v.y +
      '</span><span>' +
      mode +
      '</span></div>' +
      scan,
    'Plot held',
    'recovery-ticket',
  )
}

function missingSwitch(s, t) {
  const v = s.panel
  if (v.blank) return ['unit', 'Set UNIT STATUS to OPERATE.']
  if (v.expansion === 2) return ['normal', 'Use Restore display to see the whole sector.']
  const form = t.paper.form
  if (form === 'count' && !v.routing.unknown)
    return ['cat-unknown', 'UNK is off. Restore unidentified tracks.']
  if (form === 'drill' && !v.routing.exercise) return ['cat-exercise', 'Switch EX on to show the exercise.']
  if (
    t.paper.instrument.practicePair &&
    !t.marks.includes(t.paper.instrument.practicePair[0]) &&
    bankFor(v, 'traffic')?.point &&
    bankFor(v, 'exercise')?.point
  )
    return ['cat-traffic', 'The light gun covers both. Hide FRND or expand the pair to separate them.']
  if (form === 'double' || reportKind(t) === 'read') {
    if (!v.routing.traffic) return ['cat-traffic', 'Switch FRND on to see named aircraft.']
    if (form === 'double' && !bankFor(v, 'traffic').identity) {
      const left = v.routing.traffic < 0
      return [
        'bank-' + (left ? 0 : 1) + '-identity',
        'Turn on ' + (left ? 'left' : 'right') + ' ID to compare flight names.',
      ]
    }
    if (form === 'double' && !v.routing.trails) return ['cat-trails', 'Radar history is off. Switch RD on.']
  }
  return []
}
export function reportSlip(s, t, { slip, key }, time) {
  const paper = t.paper
  const selected = s.selected && paper.pool.includes(s.selected) ? s.selected : null
  const read = reportKind(t) === 'read'
  const mark = selected && t.marks.includes(selected)
  const labels = t.marks.join(' · ')
  const [, hint] = missingSwitch(s, t)
  const prompt = paper.prompt + (hint && !(paper.day === 2 && hint.startsWith('Switch EX')) ? ' ' + hint : '')
  const toggle = read && selected ? key('markEntry', (mark ? 'Unmark ' : 'Mark ') + selected, selected) : ''
  const send = t.marks.length ? key('file', paper.verb, 'send', 'primary') : ''
  const action = toggle && send ? '<div class="key-row">' + toggle + send + '</div>' : toggle || send
  const active = read && selected ? '<p class="pencil">Track ' + selected + ' · Read the small tube.</p>' : ''
  return slip(
    t.correction ? 'Correction' : 'Air surveillance',
    paper.title,
    '<p>' +
      prompt +
      '</p>' +
      active +
      (labels ? '<div class="pen-count">Marked &nbsp; ' + labels + '</div>' : ''),
    action,
    time + ' left',
    'instrument-report',
  )
}

// Draw attention to the actual switch family involved. Do not point to
// a particular echo, off-center choice or report answer.
export function coach(s, t, f) {
  if (f?.seat === 'acquire') {
    if (s.panel.blank) return 'unit'
    if (!s.panel.routing.trails) return 'cat-trails'
    if (!resolved(s.panel, f.fix) && (s.panel.x !== f.fix.column || s.panel.y !== f.fix.row)) return 'axes'
    if (s.panel.expansion !== 2) return 'expansion'
  } else if (!f && !s.outcome && s.panel) {
    if (t?.serial === 2 && !bankFor(s.panel, 'traffic')?.identity)
      return s.panel.routing.traffic
        ? 'bank-' + (s.panel.routing.traffic < 0 ? 0 : 1) + '-identity'
        : 'cat-traffic'
    if (reportKind(t)) {
      const [control] = missingSwitch(s, t)
      if (control) return control
      if (t.paper.form === 'count' && s.panel.routing.report) return 'cat-report'
    }
  }
  return ''
}
