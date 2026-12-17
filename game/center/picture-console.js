import { echoFrame, acquireSlip, reportSlip } from './surveillance.js'
import { reportPlot, reportKind, practiceFormation } from './report-scope.js'
import { recovery } from './duplex.js'
import { continuity } from './plot-continuity.js'
import { watchSituation } from './watch-story.js'
import { forecast } from './director-model.js'
import { crisisSky } from './crisis-sky.js'
import {
  SHIFT,
  track,
  current,
  selectedAll,
  answered,
  briefing,
  isSet,
  clock,
  subject,
  delay,
} from './picture-model.js'
import { duties, dispatches } from './sector-duties.js'
import { atDesk, openingSlip, broadcastKeys } from './midnight.js'
import { siteRecords, siteName } from './shared-display.js'
import { incidentSlip } from './incident-desk.js'
import { onCall, liveCase } from './incident-model.js'
import { activeAir } from './air-watch.js'
import { responseFrame, airSlip } from './air-desk.js'
import { flightNow } from './flight-model.js'
import { flightFrame } from './flight-glass.js'
import { flightSlip } from './flight-desk.js'

export const key = (k, title, v = '', style = '', disabled = false) =>
  `<button data-act="${k}" data-value="${v}" class="${style}"${disabled ? ' disabled' : ''}>${title}</button>`
const minutes = (t) => clock(Math.max(t, 0)).slice(3)
export function frame(s, view) {
  const plot = pictureFrame(s, view)
  plot.instrument = !!s.panel
  return plot
}
function pictureFrame(s, view) {
  if (flightNow(s)) return echoFrame(flightFrame(s, view, liveCase(s)), flightNow(s), s.panel)
  if (onCall(s) && activeAir(s)) return responseFrame(s, view, liveCase(s))
  const t = current(s)
  const call = onCall(s) && liveCase(s)
  const marks = call ? [call.id] : (s.outcome?.marks ?? t?.marks ?? [])
  const sky = crisisSky(s, view)
  const start = !s.outcome && !s.tour.auto && t?.serial === 1
  const conflict = s.edition === 2 && !s.outcome && !s.tour.auto && t?.serial === 2
  const local = s.edition === 2 && view.site && view.site !== 'all'
  const records = continuity(
    s,
    s.contacts.map((m) => {
      const { code, id } = m
      const live = s.queue.find((q) => subject(q, id))
      const outside = !call && !s.outcome && !s.tour.auto && t?.paper && !subject(t, id)
      const active = marks.includes(id)
      const glyph =
        code === 'OUT'
          ? 'chevron'
          : code === 'RPT'
            ? 'reported'
            : ['UNK', 'REV', 'NEW'].includes(code)
              ? 'diamond'
              : code.startsWith('EX') || code === 'SIM'
                ? 'cross'
                : 'circle'
      const intro = start || conflict || (s.edition === 2 && !s.outcome && !s.tour.auto && t?.serial === 4)
      const lines =
        outside ||
        (call && !m.incident && code !== 'RPT') ||
        (!local && intro && !live && id !== s.selected && code !== 'RPT')
          ? []
          : [id, code]
      return {
        ...reportPlot(t, m, sky.plot(m.slot, m)),
        id,
        slot: m.slot,
        highlight: call ? !!m.incident : active || (intro && !!live) || s.selected === id,
        sector: true,
        lines,
        glyph,
        dim: call ? !m.incident : !!outside || (!local && intro && !live && !m.incident) || code === 'OUT',
        fresh: s.time - m.stamp < 2,
        queued: active || !!(live && live.ready > s.time),
        urgent: live && live.due - s.time < 14,
      }
    }),
  )
  if (!s.outcome) practiceFormation(t, records)
  return {
    frame: s.time,
    picture: true,
    records: local ? siteRecords(records, view.site) : records,
    guide: call ? [call.id] : start && !marks.length ? ['47'] : conflict ? t.ids : [],
    selected:
      reportKind(t) === 'read'
        ? s.selected
        : call || (t && (isSet(t) || t.kind === 'pair') && !marks.includes(s.selected))
          ? null
          : s.selected,
    marked: marks,
    links: local
      ? []
      : marks.length === 2 && t?.kind === 'pair' && !s.outcome
        ? [[...marks]]
        : conflict
          ? [t.ids]
          : [],
    center: { x: 500, y: 500 },
    zoom: 1,
    bright: 1.12,
    map: view.map,
    grid: view.grid,
    labels: true,
    trails: view.trails,
    reduced: view.reduced,
  }
}

export function taskTitle(t) {
  if (t.paper) return t.paper.title
  const titles = {
    identity: t.review ? 'Returned by Division' : 'Unidentified track ' + t.id,
    pair: 'Two tracks, one identity',
    pass: 'Who has track ' + t.id + '?',
    exercise: 'Exercise traffic',
    change: 'Amended flight plan',
    summary: 'Report new unknowns',
  }
  return titles[t.kind]
}
const requestName = (t) =>
  ({
    pass: 'Check handover',
    change: 'Read amendment',
    identity: 'Request identification',
    pair: 'Check both entries',
  })[t.kind]
const ask = (t) =>
  ({
    identity:
      t.serial === 1
        ? 'You have the midnight watch at Boston Air Defense Sector. One aircraft has no name on the board.'
        : t.review
          ? 'Records sent this track back. Division needs a new entry.'
          : 'Identification has a report for this unknown.',
    pair: `Two planes show ${t.code}. Touch both to find out which one should keep the name.`,
    pass: `The next center may have taken over ${t.code}. Select it to check who’s watching.`,
    change: `Someone wants to change the name of ${t.old}. Select that flight to check the new name.`,
    summary:
      'Touch the diamonds marked NEW so headquarters knows which flights we can’t identify. Skip the ones marked RPT.',
    exercise:
      'The exercise has ended. Take the practice entries out of the duty picture. Keep all other tracks on the board.',
  })[t.kind]
const hint = (t) =>
  ({
    identity: `Touch the ${t.serial === 1 ? 'bright ' : ''}diamond marked ${t.id} on the scope.`,
    pair: `Touch both circles labeled ${t.code} on the scope.`,
    pass: `Select ${t.id} on the scope to read the handover.`,
    change: `Touch the symbol carrying ${t.old}.`,
    summary: 'Mark every diamond labeled NEW. Touch again to undo.',
    exercise: 'Mark all crosses labeled EX. Touch again to undo.',
  })[t.kind]
function choices(t) {
  switch (t.kind) {
    case 'identity':
      return [
        ['unknown', 'Keep unknown'],
        ['post', 'Post ' + t.code],
      ]
    case 'pair':
      return t.ids.map((id) => [id, 'Clear name on ' + id])
    case 'pass':
      return [
        ['transfer', 'Hand over'],
        ['hold', 'Keep at Boston'],
      ]
    case 'change':
      return [
        ['change', 'Post ' + t.code],
        ['keep', 'Retain ' + t.old],
      ]
  }
}
function slip(label, heading, body, actions, time = '', className = '') {
  return `<section class="plot-ticket${className ? ' ' + className : ''}"><div class="plot-line"><span>${label}</span><span>${time}</span></div><h1>${heading}</h1>${body}</section><div class="plot-keys">${actions}</div>`
}
const pair = (a, b) => `<div class="key-row">${a}${b}</div>`
const next = (label = 'Next track') => key('next', label, '', 'primary')
const note = (text) => `<p class="pencil">${text}</p>`
function paperSlip(s, t) {
  if (reportKind(t)) return reportSlip(s, t, { slip, key }, minutes(t.due - s.time))
  const p = t.paper
  // Cross-light only the labels the operator can see on the two displays.
  // A correction supersedes an earlier name on the same track number.
  const marked = t.marks.map((id) => track(s, id))
  const update = p.rows.find(({ label }) => label === 'Amend' || label === 'Withdrawn')
  const reference = (label, item) => {
    const token = item.split(' ')[0]
    const lit = marked.some((m) => m.id === token || m.code === token)
    const old = update?.value.split(' ')[0] === token && label !== update.label && label !== 'Offered'
    return `<span${lit ? ' class="linked"' : ''}>${old ? '<del>' + item + '</del>' : item}</span>`
  }
  const rows = p.rows
    .map(
      ({ label, value }) =>
        `<div><dt>${label}</dt><dd>${value
          .split(/\s+·\s+|\s{2,}/)
          .map((item) => reference(label, item))
          .join(' ')}</dd></div>`,
    )
    .join('')
  const clerk = s.tour.teams[s.tour.team].names[1]
  const marks = marked.map((m) => `<span>${m.id} ${m.code}</span>`).join(' ')
  const audit = t.audit ? `<p class="check-note">${clerk} at last check · ${t.audit}</p>` : ''
  const instruction = `<p>${p.prompt}</p><dl class="carbon">${rows}</dl>`
  const status = marks ? `<div class="pen-count">Selected ${marks}</div>` : ''
  const actions = !marks
    ? ''
    : pair(
        !t.audit && s.lines ? key('audit', 'Ask ' + clerk + ' · 1 line') : key('clear', 'Start over'),
        key('file', p.verb, 'send', 'primary'),
      )
  return slip(
    t.correction ? 'Correction' : 'Shared picture',
    p.title,
    instruction + status + audit,
    actions,
    minutes(t.due - s.time) + ' left',
    'link-update',
  )
}

export function consoleSlip(s, site = 'all', options = {}) {
  if (flightNow(s)?.seat === 'acquire') return acquireSlip(s, liveCase(s), { slip, key })
  if (flightNow(s)) return flightSlip(s, liveCase(s), { slip, key }, options)
  if (onCall(s) && activeAir(s)) return airSlip(s, liveCase(s), { slip, key })
  const mostRecent = s.crisis?.book.at(-1)
  if (mostRecent?.flight && !mostRecent.day && mostRecent.closed === s.time && !s.queue.length)
    return slip(
      'Boston · Watch resumed',
      'The crew after 59',
      '<p>' + mostRecent.consequence + ' Frank needs help in the computer room.</p>',
      next('Assign the night crew'),
      clock(s.time),
    )
  if (mostRecent?.air && !mostRecent.day && mostRecent.closed === s.time && !s.queue.length)
    return slip(
      'Boston · Watch resumed',
      'The crew after 59',
      '<p>' +
        mostRecent.consequence +
        ' ' +
        (mostRecent.order === 'alert'
          ? 'The command staff are still on the phones.'
          : 'Jean has the phones to herself.') +
        ' Frank needs help in the computer room.</p>',
      next('Assign the night crew'),
      clock(s.time),
    )
  const warning = incidentSlip(s, { slip, key, next })
  if (warning) return warning
  if (s.edition === 2 && site !== 'all') {
    const local = siteRecords(s.contacts, site)
    const label = siteName(site)
    const focus = current(s)
    const detail =
      focus?.serial === 1
        ? local.some((m) => m.id === '47')
          ? 'Pine and Bay both show 47. It’s the same aircraft on both screens.'
          : 'Cape has no 47. The other two sites both show it.'
        : focus?.serial === 2
          ? `${label} shows AF261 on ${local
              .filter((m) => m.code === 'AF261')
              .map((m) => m.id)
              .join(' and ')}. Compare that with the shared picture.`
          : `This view has ${local.length} of the ${s.contacts.length} aircraft on Boston’s display. Other sites may show some of the same flights.`
    const action =
      focus?.serial === 2
        ? 'Touch the plane with the wrong name to clear it.'
        : 'Touch a plane to select it on the shared picture.'
    return slip(
      'Radar site',
      label + ' only',
      `<p>${detail}</p><p class="pencil">${action}</p>`,
      key('site', 'Show all sites', 'all', 'primary'),
      local.length + ' aircraft',
      'live-board',
    )
  }
  if (atDesk(s)) {
    const opening = openingSlip(s, { slip, pair, key, next })
    if (opening) return opening
  }
  const a = s.tour,
    t = current(s),
    r = s.outcome,
    m = track(s, s.selected)
  const back = key('delegate', 'Hand back', '', 'primary')
  const raw = m
    ? note(
        `${m.id}   /   ${m.code}   ·   ${m.held ? 'Boston has the watch' : m.code === 'OUT' ? 'Signed over' : m.code === 'RPT' ? 'Unknown reported' : m.code === 'REV' ? 'Under review' : m.code === 'UNK' ? 'Unidentified' : 'On the board'}`,
      )
    : ''
  if (r) {
    const send = broadcastKeys(s, key, next('Wait for the next update'))
    const heading = r.sent
      ? 'NORAD has ' + r.sent
      : r.late
        ? 'Entry overdue'
        : !r.ok
          ? 'Entry disputed'
          : r.serial === 1
            ? '47  ·  AF261'
            : r.serial === 2
              ? 'Conflict cleared'
              : r.serial === 3
                ? 'Boston keeps the watch'
                : r.title
                  ? 'Picture confirmed'
                  : 'Picture updated'
    const handoff = s.rejoin || r.serial === 3
    const msg =
      r.serial === 3
        ? 'The night crew can take the scopes. You decide when they call you back.'
        : r.released
          ? `Your entry freed an operator for ${r.released} minutes.`
          : ''
    return slip(
      `${r.title ? 'Division' : 'Track ' + r.id}  /  ${r.ok ? 'Accepted' : 'Review'}${r.delta && r.serial > 3 ? '  ·  Confidence ' + (r.delta > 0 ? '+' : '−') + Math.abs(r.delta) : ''}`,
      heading,
      `<p>${r.sent ? 'Headquarters has the new unknown. You have ' + s.lines + ' priority lines left.' : r.text}</p>${msg ? note(msg) : ''}`,
      send ||
        (handoff
          ? pair(
              s.rejoin ? back : key('command', 'Delegate to crew', '', 'primary'),
              key('next', s.queue.length ? 'Next entry' : 'Keep watch'),
            )
          : next(r.serial === 1 ? 'Next track' : s.queue.length ? 'Next entry' : 'Continue watch')),
      clock(s.time),
    )
  }
  if (s.crisis?.station && (a.auto || !t)) {
    const plan = a.director.active
    const post =
      plan &&
      plan.jobs.findIndex(
        (j) => !j.result && j.due === Math.min(...plan.jobs.filter((q) => !q.result).map((q) => q.due)),
      )
    const nextShift = a.teams[(a.team + 1) % 3].names[0]
    const relief = clock((a.shift + 1) * SHIFT).slice(0, 5)
    const when = a.shift === 38 ? 'Final handover at midnight' : nextShift + ' takes over at ' + relief
    const late = plan && post >= 0 && !forecast(s)[post].ok
    const title = t ? taskTitle(t) : plan && post >= 0 ? duties[plan.day].jobs[post].title : when
    const detail = t
      ? 'The crew is working this entry. Select the track to handle it yourself.'
      : plan && post >= 0
        ? (late ? 'The crew will miss the deadline at ' : 'On course for the deadline at ') +
          clock(plan.jobs[post].due).slice(0, 5) +
          '.'
        : a.auto
          ? a.recall === 'quiet'
            ? 'Routine traffic stays with the crews. They’ll call you for an emergency.'
            : a.recall === 'shift'
              ? 'The crew will call you for trouble or at relief.'
              : 'The crew will call you for disputed tracks and watch orders.'
          : 'You have the next contact.'
    const label = a.auto ? 'Watch supervisor' : 'Air surveillance'
    const control = next(a.auto ? 'Run to next decision' : 'Next contact')
    const option = t
      ? key('manual', 'Take this entry')
      : !a.auto
        ? key('delegate', 'Give crew the watch')
        : null
    return slip(
      label,
      title,
      '<p>' + watchSituation(s) + '</p>' + (raw || note(detail)),
      option ? pair(control, option) : control,
      t ? clock(t.due).slice(0, 5) : late ? 'Help needed' : '',
    )
  }
  if (a.auto || !t) {
    const crew = a.teams[a.team]
    const w = dispatches[s.wire]
    return slip(
      crew.name + ' shift',
      a.auto ? 'Crew has the scope' : 'Sector watch',
      `<p>${crew.names.join(', ')}. ${a.current.good} of ${a.current.calls} updates accepted this shift.</p>` +
        (a.auto && s.queue.length ? note('Open · ' + s.queue.map(taskTitle).join(' / ')) : '') +
        (raw || note(w.title + ' · ' + w.text)),
      pair(
        next(a.auto ? 'Until needed' : 'Next aircraft'),
        a.auto ? key('manual', 'Take over') : key('command', 'Delegate'),
      ),
      s.queue.length + ' open',
    )
  }
  if (t.paper) return paperSlip(s, t)
  const team = a.teams[a.team],
    label =
      t.kind === 'pair'
        ? 'Identification'
        : t.kind === 'pass'
          ? 'Sector handover'
          : isSet(t)
            ? 'Air Division'
            : 'Air surveillance'
  let heading = taskTitle(t),
    body = '',
    actions = ''
  const correct = selectedAll(t)
  if (!correct || isSet(t)) {
    const wrong = m && !t.ids.includes(m.id) && !isSet(t)
    body =
      (t.serial <= 4
        ? `<p>${ask(t)}</p>` + note(hint(t))
        : `<p>${t.kind === 'exercise' ? 'Touch each EX cross to take the practice flights off the shared screen.' : ask(t)}</p>` +
          (t.kind === 'identity' && t.review ? note('Review track ' + t.id + '.') : '')) +
      (wrong ? `<small>${m.id} carries ${m.code}. Try another symbol.</small>` : '')
    if (isSet(t)) {
      const count = t.marks.length
      actions = pair(
        key('clear', 'Clear marks'),
        key('file', t.kind === 'summary' ? 'Report ' + count : 'Set aside ' + count, 'send', 'primary'),
      )
      if (count) {
        body += key('index', 'Marked · ' + t.marks.join('  /  ') + '  ›', '', 'marks-list')
      } else actions = ''
    } else
      actions = t.marks.length
        ? key('index', 'One marked · ' + t.marks[0] + '   /   Track index', '', 'auxiliary')
        : ''
  } else if (t.ready == null) {
    heading =
      t.kind === 'pair' ? `${t.code}  ·  ${t.ids.join(' and ')}` : `${t.id}  ·  ${track(s, t.id).code}`
    body = `<p>${t.serial === 1 ? 'The brackets show which track you’ve selected. Ask Identification for the flight plan.' : ask(t)}</p>`
    actions = key('request', requestName(t), '', 'primary')
    if (t.serial > 3) {
      const wait = delay(s, true)
      const endangered = s.queue.filter((q) => q.due <= s.time + wait)
      body = `<p>${t.kind === 'pair' ? 'Ask which plane the flight plan belongs to.' : requestName(t) + ' for track ' + t.id + '.'}</p>`
      if (endangered.length)
        body += note(
          'Ordinary call would miss the deadline for ' + endangered.map((q) => q.id).join(' and ') + '.',
        )
      actions = pair(
        key('request', 'Ordinary · ' + minutes(wait), '', endangered.length ? '' : 'primary'),
        s.lines
          ? key(
              'request',
              'Priority · ' + minutes(recovery(s) + 2) + ' (' + s.lines + ' left)',
              'priority',
              endangered.length ? 'primary' : '',
            )
          : '',
      )
    }
  } else if (!answered(s, t)) {
    heading = 'Waiting for ' + (t.kind === 'pass' ? 'the other sector' : 'Identification')
    body = `<p>Reply due in ${minutes(t.ready - s.time)}. ${s.queue.length > 1 ? 'You can work the other entry in the meantime.' : 'Advance to the reply when you’re ready.'}</p>`
    actions = next('Get reply')
  } else {
    const message = t.serial < 5 || s.edition === 1 ? briefing(s, t) : deskReply(t)
    heading = {
      identity: 'What goes on ' + t.id + '?',
      pair: 'Which plane has the wrong name?',
      pass: 'Who is watching ' + t.id + '?',
      change: 'Which name stays?',
    }[t.kind]
    body = `<p><b>${team.names[Number(t.kind === 'pass')]} · ${t.kind === 'pass' ? 'Liaison' : 'Identification'}</b>${message}</p>`
    if (t.tried)
      body += note(
        [
          '',
          'Al confirmed AF261. Put it on 47.',
          'Keep 47. Clear the name from 59.',
          'No receipt. Keep 47 at Boston.',
        ][t.serial],
      )
    actions = pair(...choices(t).map(([v, title]) => key('file', title, v)))
  }
  return slip(label, heading, body, actions, t.serial <= 3 ? '16 OCT 62' : minutes(t.due - s.time) + ' left')
}
function deskReply(t) {
  switch (t.kind) {
    case 'pair':
      return `${t.code} belongs to ${t.ids.find((id) => id !== t.answer)}. There’s only one flight with that name.`
    case 'identity':
      return t.answer === 'post'
        ? `The flight plan for ${t.code} matches ${t.id}.`
        : `${t.code} is a different plane. We still don’t know who ${t.id} is.`
    case 'change':
      return t.answer === 'change'
        ? `The chief confirmed the change from ${t.old} to ${t.code}.`
        : `The chief canceled the change to ${t.code}. The original name was ${t.old}.`
    case 'pass':
      return t.answer === 'hold'
        ? `The next center hasn’t answered about ${t.id} yet.`
        : `The next center confirmed they’re watching ${t.id}.`
  }
}
export function taskStrip(s) {
  const t = current(s),
    d = s.tour.director
  const promise = t?.correction
    ? key('plan', 'Correction · No time credit', '', 'covering')
    : s.cover && d.active
      ? key('plan', `Covering  ·  ${duties[d.active.day].jobs[d.active.focus].title}`, '', 'covering')
      : ''
  const pending =
    s.queue.length > 1
      ? `<div class="key-row tasks">${s.queue.map((q) => key('queue', q.id + ' · ' + (q.ready != null && !isSet(q) && q.ready <= s.time ? 'Reply' : minutes(q.due - s.time)), q.serial, q === t && !s.outcome ? 'lit' : '')).join('')}</div>`
      : ''
  const reason =
    !promise && !s.outcome && s.recalled && s.rejoin && t ? `<p class="why-called">${s.recalled}</p>` : ''
  return reason + promise + pending
}
