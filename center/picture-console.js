import { crisisSky } from './crisis-sky.js'
import { track, current, selectedAll, answered, briefing, isSet, clock } from './picture-model.js'
import { duties, dispatches } from './sector-duties.js'

export const key = (k, title, v = '', style = '') =>
  `<button data-act="${k}" data-value="${v}" class="${style}">${title}</button>`
const minutes = (t) => clock(Math.max(t, 0)).slice(3)
export function frame(s, view) {
  const t = current(s)
  const marks = s.outcome?.marks ?? t?.marks ?? []
  const sky = crisisSky(s, view)
  const start = !s.outcome && !s.tour.auto && t?.serial === 1
  const records = s.contacts.map((m) => {
    const { code, id } = m
    const live = s.queue.find((q) => q.ids.includes(id))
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
    const lines = start && id !== '47' && id !== s.selected ? [] : [id, code]
    return {
      ...sky.plot(m.slot, m),
      id,
      sector: true,
      lines,
      glyph,
      dim: (start && !live) || code === 'OUT',
      fresh: s.time - m.stamp < 2,
      queued: active || !!(live && live.ready > s.time),
      urgent: live && live.due - s.time < 14,
    }
  })
  return {
    frame: s.time,
    records,
    guide: start && !marks.length ? ['47'] : [],
    selected: s.selected,
    marked: marks,
    links: marks.length === 2 && t?.kind === 'pair' && !s.outcome ? [[...marks]] : [],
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
    pair: `${t.code} appears twice. Division needs to know which track can keep that designation.`,
    pass: `Boston offered ${t.code} to the next sector. Check who’s responsible before you take it off the board.`,
    change: `The desk has a change for ${t.old}. The operator needs your approval to put it on the board.`,
    summary: 'Division wants every new unknown on the shared picture. Skip the ones already reported.',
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
      return t.ids.map((id) => [id, 'Clear ID on ' + id])
    case 'pass':
      return [
        ['transfer', 'Sign over'],
        ['hold', 'Keep at Boston'],
      ]
    case 'change':
      return [
        ['change', 'Post ' + t.code],
        ['keep', 'Retain ' + t.old],
      ]
  }
}
function slip(label, heading, body, actions, time = '') {
  return `<section class="plot-ticket"><div class="plot-line"><span>${label}</span><span>${time}</span></div><h1>${heading}</h1>${body}</section><div class="plot-keys">${actions}</div>`
}
const pair = (a, b) => `<div class="key-row">${a}${b}</div>`
const next = (label = 'Next track') => key('next', label, '', 'primary')
const note = (text) => `<p class="pencil">${text}</p>`
export function consoleSlip(s) {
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
    const heading = r.late
      ? 'Entry overdue'
      : !r.ok
        ? 'Entry disputed'
        : r.serial === 1
          ? '47  ·  AF261'
          : r.serial === 2
            ? 'Conflict cleared'
            : r.serial === 3
              ? 'Boston keeps the watch'
              : 'Picture updated'
    const handoff = s.rejoin || r.serial === 3
    const msg =
      r.serial === 3
        ? 'The night crew can take the scopes. You decide when they call you back.'
        : r.released
          ? `Your entry freed an operator for ${r.released} minutes.`
          : ''
    return slip(
      `Track ${r.id}  /  ${r.ok ? 'Accepted' : 'Review'}`,
      heading,
      `<p>${r.text}</p>${msg ? note(msg) : ''}`,
      handoff
        ? pair(
            s.rejoin ? back : key('command', 'Delegate to crew', '', 'primary'),
            key('next', s.queue.length ? 'Next entry' : 'Keep watch'),
          )
        : next(r.serial === 1 ? 'Next track' : s.queue.length ? 'Next entry' : 'Continue watch'),
      clock(s.time),
    )
  }
  if (a.auto || !t) {
    const crew = a.teams[a.team]
    const w = dispatches[s.wire]
    return slip(
      crew.name + ' shift',
      a.auto ? 'Crew has the scope' : 'Sector watch',
      `<p>${crew.names.join(', ')}. ${a.current.good} of ${a.current.calls} entries accepted this shift.</p>` +
        (raw || note(w.title + ' · ' + w.text)),
      pair(
        next(a.auto ? 'Until needed' : 'Next entry'),
        a.auto ? key('manual', 'Take over') : key('command', 'Delegate'),
      ),
      s.queue.length + ' open',
    )
  }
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
      `<p>${ask(t)}</p>` +
      note(hint(t)) +
      (wrong ? `<small>${m.id} carries ${m.code}. Try another symbol.</small>` : '')
    if (isSet(t)) {
      const count = t.marks.length
      actions = pair(
        key('clear', 'Clear marks'),
        key('file', t.kind === 'summary' ? 'Report ' + count : 'Set aside ' + count, 'send', 'primary'),
      )
      if (count) {
        body += key('index', 'Marked · ' + t.marks.join('  /  ') + '  ›', '', 'marks-list')
      } else actions = key('index', 'Track index', '', 'auxiliary')
    } else
      actions =
        t.serial === 1
          ? key('pen', 'Select track 47', '47', 'primary')
          : key(
              'index',
              t.marks.length ? 'One marked · ' + t.marks[0] + '   /   Track index' : 'Track index',
              '',
              'auxiliary',
            )
  } else if (t.ready == null) {
    heading =
      t.kind === 'pair' ? `${t.code}  ·  ${t.ids.join(' and ')}` : `${t.id}  ·  ${track(s, t.id).code}`
    body = `<p>${t.serial === 1 ? 'The brackets show which track you’ve selected. Ask Identification for the flight plan.' : ask(t)}</p>`
    actions = key('request', requestName(t), '', 'primary')
    if (s.serial > 3 && s.lines > 0)
      actions += key('request', 'Use priority line · ' + s.lines + ' left', 'priority')
  } else if (!answered(s, t)) {
    heading = 'Waiting for ' + (t.kind === 'pass' ? 'the other sector' : 'Identification')
    body = `<p>Reply due in ${minutes(t.ready - s.time)}. ${s.queue.length > 1 ? 'You can work the other entry in the meantime.' : 'Advance to the reply when you’re ready.'}</p>`
    actions = next('Get reply')
  } else {
    const message = briefing(s, t)
    heading = {
      identity: 'What goes on ' + t.id + '?',
      pair: 'Which ID comes off?',
      pass: 'Who holds ' + t.id + '?',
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
export function taskStrip(s) {
  const t = current(s),
    d = s.tour.director
  const promise =
    s.cover && d.active
      ? key('plan', `Covering  ·  ${duties[d.active.day].jobs[d.active.focus].title}`, '', 'covering')
      : ''
  const pending =
    s.queue.length > 1
      ? `<div class="key-row tasks">${s.queue.map((q) => key('queue', q.id + ' · ' + (q.ready != null && !isSet(q) && q.ready <= s.time ? 'Reply' : minutes(q.due - s.time)), q.serial, q === t && !s.outcome ? 'lit' : '')).join('')}</div>`
      : ''
  return promise + pending
}
