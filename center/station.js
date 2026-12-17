// IBM 3-62-0 vol I, figs 4-14 and 4-15, and vol II §3.4.
// Switch wiring depended on the seat. These legends are this game's
// assignments. View controls never edit a track or spend campaign time.
import { crisisSky } from './crisis-sky.js'
import { observed } from './returns.js'
import { current, answered, clock } from './picture-model.js'
import { flightNow } from './flight-model.js'

import { cats, features, descriptors, switchLabel, settingValue } from './station-controls.js'
export { switchLabel, settingValue, operate, settings, routed } from './station-controls.js'
import { reportCode, reportEvidence } from './report-scope.js'
const field = (v) =>
  String(v ?? '')
    .toUpperCase()
    .slice(0, 5)
export function ddMessage(s, id) {
  const t = current(s),
    f = flightNow(s)
  const pilot = f?.planes.find((p) => p.id === id)
  const rows = []
  if (f?.seat === 'acquire' || f?.seat === 'scanning') {
    rows.push(
      ['TRK', f.planes[0].id],
      ['ECHO', f.fix.points.length],
      ['COL', f.fix.column],
      ['ROW', f.fix.row],
    )
  } else if (f) {
    const p = pilot || f.planes[0]
    if (p) {
      rows.push(['TRK', p.id], ['ID', p.tag])
      if (p.field)
        rows.push([
          p.leaving ? 'RTB' : 'LEFT',
          p.leaving ? p.tag : clock(Math.max(0, p.left)).slice(3).replace(':', ''),
        ])
      else {
        rows.push(['BOS', f.crossed ? 'XFER' : f.turning ? 'OUT' : 'IN'])
        if (f.sight) rows.push(['EYES', f.sight])
        if (f.assigned) rows.push(['FTR', f.assigned])
      }
    }
  } else {
    const m = s.contacts.find((q) => q.id === (id || (t?.serial === 1 ? '47' : null)))
    if (m) {
      const show = (key, value) => {
        rows.push([key, value.slice(0, 5)])
        if (value.length > 5) rows.push(['', value.slice(5)])
      }
      rows.push(['TRK', m.id])
      if (s.crisis?.station && m.id !== '59' && !m.code.startsWith('EX') && m.code !== 'SIM') {
        const plot = observed(crisisSky(s, {}).plot(m.slot, m))
        rows.push(['SITES', String(plot.echoes.length)])
      }
      show('FILE', t?.paper ? reportCode(t, m) : m.code)
      if (t?.paper && t.paper.pool.includes(m.id))
        for (const [label, content] of reportEvidence(s, t, m.id)) show(label, String(content))
      if (t && t.ids.includes(m.id) && !t.paper && answered(s, t)) {
        if (t.kind === 'identity') show('PLAN', t.answer === 'post' ? t.code : 'NONE')
        if (t.kind === 'pass') show('RCPT', t.answer === 'hold' ? 'NONE' : 'YES')
        if (t.kind === 'change') show('AMEND', t.answer === 'change' ? t.code : t.old)
        if (t.kind === 'pair') show('PLAN', t.answer === m.id ? 'NONE' : t.code)
      }
      if (m.held) rows.push(['HOLD', 'BOS'])
      if (t?.serial === 2 && m.code === 'AF261') rows.push(['DUP', '47 59'])
      if (m.code === 'RPT') rows.push(['SENT', 'REG'])
    } else if (s.crisis?.instruments) {
      rows.push(['BOS', 'DC 02'], ['TRKS', s.contacts.length], ['COMP', 'AB'[s.duty]])
    } else {
      rows.push(['BOS', 'DC 02'])
      for (const q of s.contacts) {
        if (rows.length + (q.code.length > 5 ? 2 : 1) > 15) break
        rows.push([q.id, q.code.slice(0, 5)])
        if (q.code.length > 5) rows.push(['', q.code.slice(5)])
      }
    }
  }
  rows.push(['TIME', clock(s.time).replaceAll(':', '').slice(0, 4)])
  return rows.slice(0, 16).map((row) => row.map(field))
}

export function updateMessage(v, s, request = null) {
  const f = flightNow(s)
  const id = request || f?.focus || s.selected || current(s)?.marks?.at(-1)
  // The DD is a storage tube. Preserve the last message between requests.
  const key = f
    ? [s.serial, f.seat, id, f.known, f.crossed, f.turning, f.planes.map((p) => p.tag)].join('/')
    : [
        s.tour.shift,
        s.serial,
        id,
        s.outcome?.serial,
        !!current(s)?.marks.length,
        current(s) && answered(s, current(s)),
        s.duty,
      ].join('/')
  if (!request && key === v.ddKey) return
  v.ddKey = key
  v.erase = false
  v.dd = ddMessage(s, id)
}
export function digitalText(v) {
  if (v.blank || v.erase || !v.dd) return ''
  return v.dd.map(([left, right]) => left.padEnd(5) + ' ' + right.padEnd(5)).join('\n')
}

const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
function control(id, inner, cls = '') {
  return (
    '<button type="button" class="' +
    cls +
    '" data-act="switch" data-value="' +
    id +
    '" aria-label="' +
    switchLabel(id) +
    '">' +
    inner +
    '</button>'
  )
}
const lever = '<i class="toggle"></i>'
const row = (bank, feature) => control('bank-' + bank + '-' + feature, lever, 'feature')
const dial = '<i class="dial"></i>'
const bar = (axis) =>
  '<div class="cross-' +
  axis +
  '">' +
  repeat(7, (i) => control(axis + '-' + (axis === 'y' ? 7 - i : i + 1), '<i></i>', 'cross-key')) +
  '</div>'
export const panelHardware = () => `
<div class="console-face">
 <div class="feature-banks">${[['bright', 'B / D'], ...features].map(([k, name]) => row(0, k) + '<span>' + name + '</span>' + row(1, k)).join('')}</div>
 <div class="cat-bank">${repeat(15, (i) => (i < cats.length ? control('cat-' + cats[i][0], '<span>' + cats[i][1] + '</span>' + lever, 'cat') : '<div class="cat spare"><span></span>' + lever + '</div>'))}</div>
 <div class="metal-plate"><span>OA-1008/FSQ</span>Situation display</div>
 ${bar('x')}${bar('y')}
 <div class="dial-group">
 ${control('unit', '<span>UNIT STATUS</span>' + dial + '<small>OPERATE</small>', 'knob')}
 <div class="rheostats">${control('light', '<span>Panel</span>' + dial)}${control('desk', dial + '<span>Desk</span>')}</div>
 ${control('expansion', '<span>EXPANSION</span>' + dial + '<small>NORM</small>', 'knob')}
 </div>
 <div class="dd-setting">${control('brightness', dial + '<span>BRIGHT</span>')}${control('erase', 'DD<br>ERASE')}</div>
 <div class="hood"><button type="button" id="dd-hood" data-act="readDD" title="Read the digital display" aria-label="Enlarge the digital display"><span id="dd"></span></button></div>
 <div class="telephone" aria-hidden="true">${repeat(3, () => '<div><span></span>' + repeat(12, () => '<i></i>') + '</div>')}</div>
 <div class="warning-unit"><i></i>${control('reset', 'RESET')}<i></i></div>
 <div class="screen-rail"><i></i><i></i></div>
 <div class="sd-ring"><div class="sd-recess"><canvas width="1000" height="1000" id="glass" aria-label="Situation display"></canvas></div></div>
 <div id="standby" hidden>Standby<button data-act="switch" data-value="unit">Restore signal</button></div>
</div>`

export function refreshHardware(root, v, signal) {
  v.signal = signal
  const set = (kind, value) => root.classList.toggle(kind, value)
  set('lamps-out', !v.lighting)
  set('desk-dark', !v.shelf)
  set('alarm', !!signal && signal !== v.reset)
  set('blanked', v.blank)
  root.querySelector('#standby').hidden = !v.blank
  const txt = digitalText(v)
  const dd = root.querySelector('#dd')
  if (dd.textContent !== txt) dd.textContent = txt
  const size = txt.split('\n').length
  dd.style.filter = 'brightness(' + [0.71, 1, 1.26][v.level] + ')'
  dd.classList.toggle('dense', size > 7)
  dd.classList.toggle('full', size > 11)
  const stamp = JSON.stringify([
    v.x,
    v.y,
    v.expansion,
    v.blank,
    v.lighting,
    v.shelf,
    v.level,
    v.routing,
    v.banks,
  ])
  if (v.drawn === stamp) return
  v.drawn = stamp
  for (const btn of root.querySelectorAll('.console-face [data-act="switch"]')) {
    const key = btn.dataset.value
    const [t, id, k] = key.split('-')
    const title = settingValue(v, key)
    btn.title = title
    btn.setAttribute('aria-label', title)
    if (t === 'cat') btn.dataset.detent = v.routing[id]
    if (t === 'bank') btn.setAttribute('aria-pressed', v.banks[id][k])
    if (t === 'x' || t === 'y') btn.querySelector('i').dataset.number = id
    if (t === 'x' || t === 'y') btn.setAttribute('aria-pressed', v[t] === Number(id))
    if (t === 'brightness' || t === 'expansion' || t === 'unit') {
      const setting = { brightness: v.level, expansion: v.expansion, unit: v.blank ? 0 : 1 }[t]
      btn.style.setProperty('--angle', (setting - 1) * 45 + 'deg')
      if (t === 'expansion') btn.querySelector('small').textContent = descriptors[v.expansion]
      if (t === 'unit' && btn.classList.contains('knob'))
        btn.querySelector('small').textContent = v.blank ? 'STANDBY' : 'OPERATE'
    }
  }
}

export function enlarged(v) {
  return (
    '<div class="dd-close"><pre>' +
    digitalText(v) +
    '</pre></div><p>The five-inch digital display holds the last computer message. The light gun requests a new one. DD ERASE clears this tube without dropping the track.</p><p class="pr-note">TRK is the track number. COL and ROW give the nearest off-centering keys, counting from the left and from the bottom. SITES counts radar stations reporting the same position within the computer’s tolerance. FILE is the name on the shared picture. PLAN is the answer from Identification. TIME is the time of the message. LEFT gives minutes and seconds until the pilot has to divert, as of that report.</p>'
  )
}
export function controlPanel(v, key) {
  const press = (id) => key('switch', settingValue(v, id), id)
  return (
    '<p>Set COL and ROW, then turn EXPANSION to EXPD. RD shows earlier radar plots. Restore display centers the sector and takes the set out of standby. The levers stay where you left them.</p>' +
    '<div class="track-index">' +
    press('expansion') +
    press('brightness') +
    press('erase') +
    press('unit') +
    key('switch', 'Restore display', 'normal') +
    key('readDD', 'Digital display') +
    '</div>' +
    ['x', 'y']
      .map(
        (axis) =>
          '<div class="axis">' +
          (axis === 'x' ? 'COL' : 'ROW') +
          repeat(7, (i) => key('switch', i + 1, axis + '-' + (i + 1), v[axis] === i + 1 ? 'lit' : '')) +
          '</div>',
      )
      .join('') +
    '<h3>Category switches</h3><p>Move a lever through left, off, right and off. Each bank has its own brightness and selection of marks.</p><div class="track-index">' +
    cats.map((c) => press('cat-' + c[0])).join('') +
    '</div>' +
    '<h3>Feature switches</h3><div class="track-index">' +
    ['bright', ...features.map((f) => f[0])]
      .map((f) => press('bank-0-' + f) + press('bank-1-' + f))
      .join('') +
    '</div>'
  )
}
