import { transcript } from './floor-channel.js'
import * as detail from './director-desk.js'
import { effectiveOrder } from './continuous-plant.js'
import { HOUR, SHIFT, DAY, assignments, recalls } from './continuous-model.js'
import { wires } from './continuous-wire.js'
import { open, orders as reports } from './sector-model.js'
import { calendar } from './crisis-calendar.js'
import { stories } from './director-stories.js'
const key = (k, label, value = '', style = 'secondary', disabled = false) =>
  `<button data-do="${k}" data-value="${value}" class="${style}" ${disabled ? 'disabled' : ''}>${label}</button>`
const pair = (x, y) => '<div class="pair">' + x + y + '</div>'
const count = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's')
const pad = (n) => String(n).padStart(2, '0')
export const tod = (t) => pad(Math.floor(t / HOUR) % 24) + ':' + pad(Math.floor(((t * 8) % 3600) / 60))
export const date = (t) => 16 + Math.floor(t / DAY) + ' Oct'
export const stamp = (t) => date(t) + ' · ' + tod(t)
export const duration = (t) => (t < 8 ? t * 8 + 's' : Math.floor((t * 8) / 60) + ':' + pad((t * 8) % 60))
const shiftTitle = (s, index) =>
  s.tour.teams[index % 3].name + ' · ' + tod(index * SHIFT) + '–' + tod((index + 1) * SHIFT)
const weather = { clear: 'Clear', rain: 'Rain', fog: 'Fog', wind: 'Wind' }
const meter = (v) => `<span class="strip-meter ${v >= 70 ? 'alarm' : ''}"><i style="width:${v}%"></i></span>`
const bar = (s) =>
  `<div class="days" aria-label="Day ${s.watch + 1} of 13">${Array.from({ length: 13 }, (_, i) => `<span class="${i === s.watch ? 'now' : i < s.watch ? 'past' : ''}">${16 + i}</span>`).join('')}</div>`
const roster = (s) =>
  s.tour.teams
    .map(
      (
        team,
        index,
      ) => `<div class="roster-line ${index === s.tour.team ? 'now' : ''}"><b>${shiftTitle(s, index)}</b><small>${assignments[s.tour.orders[index]][0]}</small>
 <div>${team.names.map((n, i) => `<span>${n} ${team.fatigue[i]}${meter(team.fatigue[i])}</span>`).join('')}</div></div>`,
    )
    .join('')

export function head(s) {
  const a = s.tour
  return `<span>${date(s.time)} <em>${weather[s.world.weather]}</em></span><span>${a.teams[a.team].name} <em>shift</em></span><span>${s.world.trust} <em>trust</em></span><b>Center ›</b>`
}
export function strip(s, begun) {
  const a = s.tour
  if (!begun || s.done) return ''
  const on = a.auto
  return (
    `<div class="authority ${a.alert ? 'recall' : on ? 'away' : ''}"><i></i><span>${a.alert ? 'Recalled' : on ? 'Delegated' : 'You have control'}<small>${a.order === 'chief' ? 'Chief · ' + assignments[effectiveOrder(s)][0] : assignments[a.order][0]} · Relief ${tod((a.shift + 1) * SHIFT)}</small></span></div>` +
    (a.director?.active ? key('board', 'Jobs', '', 'console-key duty-key') : '') +
    key('roster', 'Orders', '', 'console-key') +
    key(
      a.alert ? 'page' : on ? 'take' : 'delegate',
      a.alert ? 'Answer' : on ? 'Take over' : 'Delegate',
      '',
      'console-key custody',
    )
  )
}
const dailyWire = (s) => wires[s.tour.wire]
function shiftDial(s) {
  const mark = (100 * (s.time % DAY)) / DAY
  return `<div class="relief-dial"><div>${s.tour.teams.map((team, i) => `<span class="${i === s.tour.team ? 'present' : ''}">${tod(i * SHIFT)} ${team.name}</span>`).join('')}</div>
 <div class="timeline" aria-label="Now ${tod(s.time)}"><i style="left:${mark}%"></i></div></div>`
}
function lastCall(r) {
  const t = r.latest
  if (!t) return ''
  return `<p><b>${tod(t.at)} · ${t.id} ${t.name}</b><br>${t.right ? reports[t.order] + ' · ' + t.after : 'Report disputed. The chief wants a review.'}</p>`
}
function wireNote(s) {
  const w = dailyWire(s)
  return `<div class="news-copy"><b>${stamp(w.at)} / ${w.source}</b><strong>${w.title}</strong>${w.text}</div>`
}

// A shift change is a transfer of unfinished work. Keep the named cases and
// the people carrying them visible even when the chief is running the desk.
function teamNames(team) {
  const [first, second, third] = team.names
  return first + ', ' + second + ' and ' + third
}
function attention(s) {
  const { fatigue, backlog, wear } = s.world
  const worst = Math.max(...fatigue)
  const staff = s.tour.teams[s.tour.team].names
  if (worst >= 70)
    return (
      staff[fatigue.indexOf(worst)] + ' needs a break. Stagger breaks in Orders to give the crew time off.'
    )
  const dispute = backlog.find((file) => file.kind === 'review')
  if (dispute)
    return dispute.name + ' came back disputed. Choose Review files in Orders to put a clerk on it.'
  if (!s.lines) return 'No priority lines free. Staff the phones in Orders to get one back.'
  if (wear[1 - s.duty] >= 65) return 'The backup needs work. Choose Service standby in Orders to send help.'
  if (backlog.length) return 'Still waiting for word on ' + backlog[0].name + '.'
  return ''
}
function dispatch(s, tasks) {
  const a = s.tour
  const note = attention(s)
  const crew = teamNames(a.teams[a.team])
  const status = a.auto ? crew + ' have the board.' : crew + ' are standing by.'
  const stop = a.auto
    ? 'Use <b>Until needed</b> to skip to the next call for you.'
    : 'Work the next call or let the chief take the watch.'
  return `<div class="daycard shift-brief"><p>${status}</p>
    ${a.director.active ? detail.docket(s) : ''}
    ${tasks ? '<p>' + tasks + '</p>' : ''}
    ${note ? '<p><b>Needs attention</b> · ' + note + '</p>' : ''}
    ${!a.director.active ? wireNote(s) : ''}
    <p class="prompt">${stop}</p></div>`
}
export function introduction(s) {
  return `<div class="daycard">${bar(s)}<p class="headline">Boston, 00:00. Three crews share the same board. You have 312 hours until the last relief.</p>${shiftDial(s)}<p class="memo">Work <b>◇ A17</b> at the console, or delegate the room. ${s.tour.director ? 'At 00:45 two jobs need one relief detail. Set shift orders to get both done.' : 'The shift chief will call you back when a decision can’t wait.'}</p><p class="prompt">Change time with <b>8×</b>. On a recall the clock stops. You can take over with every call still in progress.</p></div>`
}
export function openingKeys() {
  return (
    pair(
      key('start', 'Take control', '', 'primary'),
      key('delegate', 'Delegate ›', '', 'console-key custody'),
    ) + pair(key('help', 'Field guide', '', 'console-key'), key('journal', 'Duty book', '', 'console-key'))
  )
}
export function situation(s) {
  const a = s.tour,
    r = a.current,
    flights = open(s)
  const tasks = flights
    .map((t) => `<b>${t.id}</b> ${t.name} · ${t.pending ? 'Waiting for desk' : t.tag ? 'Reply in' : 'Open'}`)
    .join('<br>')
  if (a.progressive) return dispatch(s, tasks)
  if (a.director?.active)
    return `<div class="daycard">${detail.docket(s)}${tasks ? '<p>' + tasks + '</p>' : wireNote(s)}</div>`
  return `<div class="daycard">${detail.docket(s)}<p class="memo">${r.good}/${r.calls} accepted · ${count(r.transits, 'crossing')} · ${count(s.world.backlog.length, 'file')} open</p>
 ${shiftDial(s)}${tasks ? '<p>' + tasks + '</p>' : lastCall(r)}${wireNote(s)}
 <p class="prompt">${a.auto ? 'The chief has the board ' + (a.until < 39 ? 'until ' + stamp(a.until * SHIFT) : 'across handovers') + '. Recall · ' + recalls[a.recall] + '.' : 'New calls come in around the clock. Skip to the next event or delegate to a shift chief.'}</p></div>`
}
export function center(s, begun) {
  const a = s.tour,
    w = s.world,
    team = a.teams[a.team]
  const member = team.names[w.fatigue.indexOf(Math.max(...w.fatigue))]
  const support = (v, title, desc, disabled = false) =>
    key('assist', '<strong>' + title + '</strong><span>' + desc + '</span>', v, 'order-key', disabled)
  return `${bar(s)}<div class="duo"><div><h3>Crew fatigue · ID / Liaison / Computer</h3>${roster(s)}
 <p class="minor">${team.name} experience · ${w.skill.join(' / ')}. Staff recover while another crew works.</p>
 <h3>Machine room</h3>${w.wear.map((v, i) => `<div class="unit"><b>${'AB'[i]} · ${i === s.duty ? 'Duty' : 'Standby'}</b> ${v} wear · ${s.heat[i]}% heat ${meter(v)}</div>`).join('')}
 </div><div><h3>Boston sector</h3><p>${w.trust} trust · ${w.worry} worry · ${w.favors} favor${w.favors === 1 ? '' : 's'}</p>
 <p class="minor">Weather · ${weather[w.weather]} &nbsp; Traffic · ${['Quiet', 'Routine', 'Busy', 'Strained', 'Heavy', 'Critical'][w.pressure]}</p>
 <p class="minor">${w.backlog.length ? w.backlog.map((t) => t.id + ' ' + (t.kind === 'review' ? 'disputed' : 'unknown')).join(' · ') : 'No open files.'}</p>
 <h3>Reserve · once per shift</h3>
 ${
   a.alert
     ? '<p>Answer the recall to take control.</p>'
     : s.assist
       ? '<p>Reserve spent. More help at ' + tod((a.shift + 1) * SHIFT) + '.</p>'
       : !begun
         ? '<p>Take control to call in a favor, cover a break or authorize overtime.</p>'
         : '<div class="crisis-options">' +
           support('favor', 'Call in a favor', 'Spend a favor to secure two priority lines.', !w.favors) +
           support(
             'rest',
             'Cover for ' + member,
             'Cut fatigue by 20. Relief tied up for 2m 24s.',
             Boolean(s.penalty || s.moving),
           ) +
           support(
             'overtime',
             'Order overtime',
             'Bring pending calls forward. Two extra lines. Add 12 fatigue to everyone on duty.',
           ) +
           '</div>'
 }
 <p class="minor">Use Orders to set each crew’s priority for this shift and every time they return.</p>
 </div></div>${pair(key('roster', 'Shift orders', '', 'primary'), key('journal', 'Duty book'))}`
}
const callRules = {
  normal: 'Call for tough reports, staffing decisions, major news or trouble on the floor.',
  director: 'Let the crew check the reports. Call for staffing decisions, major news and urgent problems.',
  urgent:
    'Decide the daily jobs and handle the news. Stop only for serious trouble or a requested shift change.',
  all: 'Stop for each new flight inquiry as well as the usual news, trouble and staffing decisions.',
}
function recallChoice(a) {
  return `<div class="call-rules" role="group" aria-label="When should the crew call you?">${Object.entries(
    recalls,
  )
    .filter(([k]) => a.director || k !== 'director')
    .map(
      ([k, title]) =>
        `<button data-do="recall" data-value="${k}" class="console-key" aria-pressed="${a.recall === k}">${title}</button>`,
    )
    .join('')}</div><p class="call-rule" aria-live="polite">${callRules[a.recall]}</p>`
}
export function delegation(s) {
  const a = s.tour
  const crew = a.teams[a.team]
  const end = tod((a.shift + 1) * SHIFT)
  return `<div class="hand-over">
    <p class="wire"><b>${crew.name} shift · ${assignments[a.order][0]}</b>${teamNames(crew)} will work the desk. You can take over at any time.</p>
    <h3>When should they call you?</h3>
    ${recallChoice(a)}
    <div class="actions">
      ${key('run', 'Delegate until ' + end, 'watch', 'primary')}
      ${a.shift < 38 ? key('run', 'Delegate across shifts', 'continuous') : ''}
      ${key('roster', 'Change shift orders')}
    </div>
    </div>`
}
export function orders(s, selected) {
  const a = s.tour
  const team = a.teams[selected]
  const orderText = (v, desc) => {
    if (a.progressive && v === 'chief')
      return 'Work on both jobs at once. Between jobs the chief decides who needs a break or extra help.'
    return a.director ? desc.replace('90 minutes', 'hour') : desc
  }
  return `<div class="duo"><div>
 <h3>Standing orders · select a crew</h3>
 <div class="watch-tabs">${a.teams.map((t, i) => key('team', t.name + '<small>' + tod(i * SHIFT) + '</small>', i, selected === i ? 'lit' : '')).join('')}</div>
 <p class="minor">${team.names.map((name, i) => name + ' ' + team.fatigue[i]).join(' · ')} fatigue</p>
 <div class="crisis-options">${Object.entries(assignments)
   .filter(([v]) => a.director || v !== 'chief')
   .map(([v, [name, desc]]) =>
     key(
       'assign',
       `<strong>${a.orders[selected] === v ? '✓ ' : ''}${name}</strong><span>${orderText(v, desc)}</span>`,
       v,
       'order-key ' + (a.orders[selected] === v ? 'lit' : ''),
     ),
   )
   .join('')}</div>${
   a.director
     ? key(
         'allTeams',
         'Set all shifts to ' + assignments[a.orders[selected]][0],
         a.orders[selected],
         'secondary',
         a.orders.every((o) => o === a.orders[selected]),
       )
     : ''
 }</div>
 <div><h3>When to call you back</h3>${recallChoice(a)}
 <h3>${a.teams[a.team].name} shift · on duty</h3>
 <p class="minor">${a.director?.active ? key('board', 'Plan the jobs', '', 'console-key') : ''}${a.order === 'chief' ? 'Chief selected ' + assignments[effectiveOrder(s)][0] + '. ' : effectiveOrder(s) !== a.order ? 'Special duty caught up. Back on general duty. ' : ''}${a.teams[a.team].names.join(', ')}. ${assignments[a.order][0]}. ${a.order === 'service' ? 'Servicing standby ' + 'AB'[1 - s.duty] + '.' : ''} The next crew takes over at ${stamp((a.shift + 1) * SHIFT)}.</p>
 <div class="actions launch-crew">${a.alert ? key('page', 'Answer recall', '', 'primary') : key('run', 'Delegate across shifts', 'continuous', 'primary') + key('run', 'Delegate until ' + tod((a.shift + 1) * SHIFT), 'watch') + (a.auto ? key('take', 'Take control') : '')}</div>
 <small>Orders take effect immediately and stay with the crew. You can take over at any time.</small>
 </div></div>`
}
function jobNote(e) {
  const job = stories[e.day].jobs[e.index]
  return `<div class="job-note${e.ok ? '' : ' late'}"><b>${tod(e.at)} · ${e.ok ? 'Done' : 'Late'} · ${detail.assignments[e.day][e.index]}</b> ${e.ok ? job.win : job.loss}</div>`
}
function pendingJobs(p) {
  return p.jobs
    .map((e, i) =>
      e.result ? '' : `<div class="job-note"><b>Due ${tod(e.due)}</b> ${detail.assignments[p.day][i]}</div>`,
    )
    .join('')
}
function dispatchLog(s) {
  const a = s.tour
  const updates = detail.updates(s)
  if (!a.progressive) return updates
  const d = a.director
  // Some calls arrive before there is anything to report.
  if (s.time - d.seen < HOUR && !(d.report?.at > d.seen) && !(d.history.at(-1)?.at > d.seen)) return ''
  return `<details class="watch-notes"><summary>Since your last call</summary>${updates}</details>`
}
function handover(s) {
  const a = s.tour
  const current = a.teams[a.team]
  const prev = a.history.at(-1)
  const jobs = a.director.history.filter((e) => e.at >= prev.at)
  const calls = open(s)
  const now = calls.length
    ? 'Still waiting · ' + calls.map((t) => t.name).join(', ') + '.'
    : 'No calls waiting.'
  const note = attention(s)
  return `<div class="handover"><p class="wire"><b>${current.name} shift · ${tod(s.time)} to ${tod((a.shift + 1) * SHIFT)}</b>
    ${teamNames(current)} are on duty. ${now}</p>
    ${jobs.map(jobNote).join('')}
    ${a.director.active ? pendingJobs(a.director.active) : ''}
    ${note ? '<p>' + note + '</p>' : ''}
    <div class="actions">${key('release', 'Delegate next shift', '', 'primary')}${key('take', 'Take control')}${key('roster', 'Change shift orders')}</div>
    ${dispatchLog(s)}</div>`
}
export function recallCard(s) {
  const a = s.tour,
    p = a.alert
  if (detail.isAssignment(s)) return detail.board(s)
  if (a.progressive && p.kind === 'relief') return handover(s)
  if (a.director && p.kind === 'chief')
    return `${s.plan.memory ? '<p class="wire">' + s.plan.memory + '</p>' : ''}${detail.chief(s, true)}<div class="actions">${key('release', 'Let the chief decide')}${key('take', 'Take control')}${key('roster', 'Orders')}</div>${dispatchLog(s)}`
  const t = s.tracks.find((t) => t.id === p.id)
  const affected = t ? ' · ' + duration(t.due - s.time) + ' remaining' : ''
  const action = {
    flight: 'Take the call',
    chief: 'Make the decision',
    plant: 'Take control',
    crew: 'Cover the desk',
    review: 'Review the room',
    wire: 'Take control',
    flash: 'Brief command',
    relief: 'Take control',
  }[p.kind]
  const note = {
    flight:
      t?.serial === 3
        ? 'Check the pilot’s name, then find out what he needs on landing.'
        : 'Take the call to check it yourself. A disputed report costs seven trust.',
    relief: 'The outgoing crew’s report is in the duty book.',
    crew:
      'Fatigue ' + Math.max(...s.world.fatigue) + '. Cover the break in Center or order staggered breaks.',
    plant:
      'Wear A ' +
      s.world.wear[0] +
      ' · B ' +
      s.world.wear[1] +
      '. ' +
      'AB'[s.duty] +
      ' is on duty. Service works on standby.',
    review: 'Trust ' + s.world.trust + '. Review files can clear disputed entries.',
  }[p.kind]
  return `${transcript(s)}<p class="wire"><b>${a.teams[a.team].name} chief · Clock stopped${affected}</b>${p.message}</p>
 ${note ? '<p>' + note + '</p>' : ''}
 <div class="actions">${key('take', action, '', 'primary')}${key('release', p.kind === 'relief' ? 'Delegate next shift' : p.kind === 'wire' ? 'Continue delegation' : 'Leave it to the crew')}${key('roster', 'Review shift orders')}</div>${dispatchLog(s)}`
}
export const rates = [1, 8, 60, 600, 3600, 14400]
export function compression(s, rate) {
  return `<p>One second of play advances the sector by the amount below. ${s.tour.auto ? 'The clock stops at recalls.' : 'Above 8× the clock returns to 8× and pauses on the next event. Delegate to run through routine work.'}</p>
 <div class="rate-options">${rates.map((v, i) => key('rate', '<strong>' + v + '×</strong><small>' + ['Real time', '8 seconds', '1 minute', '10 minutes', '1 hour', '4 hours'][i] + '</small>', v, 'order-key ' + (v === rate ? 'lit' : ''))).join('')}</div>
 <p class="minor">All deadlines on the console use sector time. Choosing a speed starts the clock.</p>`
}
function dailyBook(s) {
  const d = s.tour.director
  if (!s.tour.progressive) return ''
  const days = stories
    .slice(0, s.watch + 1)
    .map((story, day) => {
      const jobs = d.history.filter((e) => e.day === day)
      if (!jobs.length && d.active?.day !== day) return ''
      const progress = jobs.length < 2 ? 'In progress' : jobs.filter((e) => e.ok).length + ' of 2 on time'
      const pending = d.active?.day === day ? pendingJobs(d.active) : ''
      return `<details${pending ? ' open' : ''}><summary>${16 + day} Oct · ${story.title} <small>${progress}</small></summary>${jobs.map(jobNote).join('')}${pending}</details>`
    })
    .reverse()
    .join('')
  const progress = d.history.length
    ? `${d.history.filter((e) => e.ok).length} of ${d.history.length} on time`
    : 'In progress'
  return days
    ? `<details class="watch-notes daily-book" ${d.active ? 'open' : ''}><summary>Daily jobs · ${progress}</summary>${days}</details>`
    : ''
}
export function journal(s) {
  const a = s.tour
  const entries = [...a.history, ...(s.done ? [] : [a.current])].reverse()
  const latest = wires.slice(0, a.wire + 1).reverse()
  const section = (title, html) =>
    a.progressive
      ? `<details class="watch-notes"><summary>${title}</summary><div class="entries">${html}</div></details>`
      : `<div class="entries"><h3>${title}</h3>${html}</div>`
  const shifts = entries
    .map(
      (
        r,
        i,
      ) => `<details ${i === 0 ? 'open' : ''}><summary>${date(r.at)} · ${a.teams[r.index % 3].name} · ${r.good}/${r.calls} accepted</summary>
 <p>${assignments[r.order][0]} · ${count(r.transits, 'crossing')} · ${r.personal} by you · ${count(r.pages, 'recall')}</p>
 ${r.wear ? `<small>Fatigue ${r.fatigue.join('/')} · Wear ${r.wear.join('/')} · ${r.trust} trust · ${r.inFlight} live at relief</small>` : ''}
 ${r.events.map((e) => `<p class="line-item"><b>${tod(e.at)}</b> ${e.text}</p>`).join('')}
 ${r.index % 3 === 2 && r.wear ? `<p><b>Historical record</b> ${calendar(Math.floor(r.index / 3)).history}</p>` : ''}</details>`,
    )
    .join('')
  const news = latest
    .map(
      (w) =>
        `<details><summary>${stamp(w.at)} · ${w.title}</summary><p>${w.source} · ${w.text}</p></details>`,
    )
    .join('')
  return `${bar(s)}<p class="wire"><b>Latest · ${stamp(latest[0].at)} · ${latest[0].title}</b>${latest[0].text}</p>
 ${dailyBook(s)}
 <div class="${a.progressive ? 'log-sections' : 'duo'}">${section('Shift reports · ' + a.history.length + ' of 39 complete', shifts)}${section('News received · ' + latest.length, news)}</div>`
}
function finalWatch(s) {
  const { tour: a, world: w } = s
  const d = a.director
  const onTime = d.history.filter((e) => e.ok).length
  const calls = open(s)
  const last = d.history.filter((e) => e.day === 12)
  const chief =
    w.trust >= 75
      ? 'The incoming chief takes your word for the board.'
      : w.trust >= 40
        ? 'The incoming chief wants a second look at disputed reports.'
        : 'The incoming chief wants every report checked.'
  const looseEnds = [
    calls.length ? 'Live calls · ' + calls.map((t) => t.name).join(', ') : '',
    w.backlog.length ? 'Open files · ' + w.backlog.map((t) => t.name).join(', ') : '',
  ].filter(Boolean)
  const total = (k) => a.history.reduce((n, r) => n + r[k], 0)
  return `<div class="final-watch">
    <p class="wire"><b>29 Oct · 312 hours complete</b><strong>${onTime} of ${d.history.length} jobs on time</strong>
    ${chief} Trust ${w.trust} out of 100.</p>
    <h3>What you’re handing over</h3>
    ${last.map(jobNote).join('')}
    <p class="minor">${looseEnds.join('<br>') || 'No open calls or files.'}</p>
    <div class="pair">${key('journal', 'Duty book', '', 'primary')}${key('new', 'New campaign')}</div>
    <details class="watch-notes"><summary>Reports, crew and computers</summary>
      <p>Over 39 shifts the room filed ${count(total('calls'), 'report')}. ${total('good')} accepted · ${count(w.saved, 'rescue')} · ${count(total('pages'), 'recall')}.</p>
      <p>${total('personal') ? 'You handled ' + count(total('personal'), 'report') + '.' : 'The crew handled every report.'} ${d.covered ? 'You freed a clerk ' + count(d.covered, 'time') + ' to help with daily jobs.' : ''}</p>
      <div class="duo"><div><h3>Final fatigue</h3>${roster(s)}</div>
        <div><h3>Computer wear</h3>${w.wear.map((v, i) => `<p>${'AB'[i]} · ${v} ${meter(v)}</p>`).join('')}
        <p>${count(s.stalls, 'forced change')} · ${count(w.overtime, 'overtime order')}</p></div></div>
    </details>
    ${key('menu', 'Watch menu')}
  </div>`
}
export function ending(s) {
  if (s.tour.progressive) return finalWatch(s)
  const a = s.tour,
    w = s.world,
    total = (k) => a.history.reduce((n, r) => n + r[k], 0)
  return `${bar(s)}<p class="wire"><b>29 Oct · Midnight · 312 hours complete</b>${a.director && w.trust >= 75 && a.director.history.every((e) => e.ok) ? 'The incoming chief signs for a full book. Every detail made its deadline.' : a.director && w.trust >= 75 && a.director.history.filter((e) => !e.ok).length >= 6 ? 'The chief accepts the air picture but calls in both shifts to explain the missed work.' : w.trust >= 75 ? 'The relief chief takes your word for the board.' : w.trust >= 40 ? 'The next director wants a second look at your disputed calls.' : 'The relief chief has asked for a review of the entire book.'} ${w.backlog.length ? count(w.backlog.length, 'file') + (w.backlog.length === 1 ? ' is' : ' are') + ' still open.' : 'No files left open.'}</p>
 <div class="numbers"><b>${total('good')}/${total('calls')} accepted</b><b>${w.trust} trust</b><b>${count(w.saved, 'rescue')}</b></div>
 <p>You filed ${count(total('personal'), 'report')}. The crews handled ${total('calls') - total('personal')} through 39 shifts. ${count(total('pages'), 'recall')} · ${count(s.stalls, 'forced change')} · ${count(w.overtime, 'overtime order')}.</p>
 ${detail.record(s)}<div class="duo"><div><h3>Final fatigue</h3>${roster(s)}</div><div><h3>Computer wear</h3><p>A · ${w.wear[0]} ${meter(w.wear[0])}</p><p>B · ${w.wear[1]} ${meter(w.wear[1])}</p>
 <div class="actions">${key('journal', 'Duty book', '', 'primary')}${key('new', 'New campaign')}${key('menu', 'Watch menu')}</div></div></div>`
}
export const guide = `<h3>Running the center</h3>
 <p>Night, Day and Evening each work eight hours. The next crew inherits all unfinished work. You’re responsible for the center from midnight on October 16 through the end of October 28.</p>
 <p>Choose <b>Delegate</b> to hand the desk to the crew. They can get a report wrong. Choose <b>Director’s desk</b> to concentrate on staffing and major decisions. Choose how long the crew should work before checking in with you.</p>
 <p>Use <b>Until needed</b> to go straight to the next request for help. The clock stops when the room calls you. <b>Take over</b> to finish a case yourself. Press <b>D</b> to delegate or take control and <b>T</b> to change speed.</p>
 <h3>Intercom</h3><p>Press a speaker’s name on the intercom to hear the last call again. The Mercy 6 slip keeps the pilot and clerk on separate replay keys. On a recall, <b>Replay</b> repeats both sides. <a href="https://github.com/eric-rolph/an-fsq7-sage-simulator/blob/main/docs/WATCH_VOICES.md" target="_blank" rel="noopener">How we wrote the dialogue</a></p>
 <h3>Two jobs a day</h3><p>Choose one job for the relief crew. Give the shift on duty a matching order for the other job so both can start. Putting both crews together gets one job done faster but tires people out and slows replies. <b>Chief’s discretion</b> in Orders lets the chief split the jobs for you.</p>
 <p>Look at the finish times before you start. File up to two correct reports yourself to free a clerk for 30 minutes each. <b>Watch first result</b> stops after the first job so you can change orders. If a call interrupts, open <b>Jobs</b> to continue.</p>
 <p>A flight on the scope can bring help. Select its circle, then <b>Bring in relief</b>. You start with two seats and earn another for every three referred reports you file correctly yourself. One trip costs a seat, a favor and two priority lines. Choose the job before you send the flight.</p>
 <p>Open <b>Center</b> for one reserve action per shift. Use <b>Orders</b> to arrange rest or service. Maintenance repairs the standby machine. Switch duty to get a worn computer into the shop. The duty book records each shift and news received so far. Saves are local to this browser.</p>`
