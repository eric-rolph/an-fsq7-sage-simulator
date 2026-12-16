import { transcript } from './floor-channel.js'
import * as detail from './director-desk.js'
import { effectiveOrder } from './continuous-plant.js'
import { HOUR, SHIFT, DAY, END, assignments, recalls } from './continuous-model.js'
import { wires } from './continuous-wire.js'
import { answered, open, orders as reports } from './sector-model.js'
import { calendar } from './crisis-calendar.js'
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
    (a.director?.active ? key('board', 'Detail', '', 'console-key duty-key') : '') +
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
export function introduction(s) {
  if (s.tour.progressive)
    return `<div class="daycard">${bar(s)}<p class="headline">Boston, midnight. Two different numbers for the same mail flight. Which one goes on the board?</p>${shiftDial(s)}<p class="memo"><b>Take control</b> to check the mail flight with Al. The chief lets you correct each of the first three reports once.</p><p class="prompt">Delegate when you’re ready. The crew will call you back for orders.</p></div>`
  return `<div class="daycard">${bar(s)}<p class="headline">Boston, 00:00. Three crews share the same board. You have 312 hours until the last relief.</p>${shiftDial(s)}<p class="memo">Work <b>◇ A17</b> at the console, or delegate the room. ${s.tour.director ? 'At 00:45 two jobs need one relief detail. Set shift orders to get both done.' : 'The shift chief will call you back when a decision can’t wait.'}</p><p class="prompt">Change time with <b>8×</b>. On a recall the clock stops. You can take over with every call still in progress.</p></div>`
}
// The chief gives one cue at a time, then leaves the decisions to the operator.
export function deskNote(s, t) {
  if (!s.tour.progressive || t.serial > 3) return null
  const id = answered(t, 'idDesk')
  const phone = answered(t, 'liaison')
  if (t.correction && (!t.correctionDesk || !answered(t, t.correctionDesk)))
    return { key: t.pending ? 'jump' : t.correctionDesk, text: t.correction, returned: true }
  if (t.pending) return { key: 'jump', text: 'Use Next event to hear back from the desk.' }
  if (t.serial === 1)
    return id
      ? { key: 'known', text: 'If the signed copy agrees, choose Confirm ID.' }
      : { key: 'idDesk', text: 'Ask Identification for the signed copy.' }
  if (t.serial === 2)
    return phone
      ? { text: 'Does anybody claim the flight?' }
      : { key: 'liaison', text: 'Liaison can get the clerk on the phone.' }
  if (!id || !phone) return { text: 'Check the pilot’s name against the flight list.' }
  return null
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
export function delegation(s) {
  const a = s.tour
  return `<p class="wire"><b>${a.teams[a.team].name} crew · ${assignments[a.order][0]}</b>${a.teams[a.team].names.join(', ')} · ${recalls[a.recall]}</p>
 <p>The crew will work the desk. Use <b>Until needed</b> to skip to their next call. You can take over at any time.</p>
 <div class="actions">${key('run', 'Delegate until ' + tod((a.shift + 1) * SHIFT), 'watch', 'primary')}${key('run', 'Delegate across shifts', 'continuous')}${key('roster', 'Change shift orders')}</div>`
}
export function orders(s, selected) {
  const a = s.tour
  const team = a.teams[selected]
  const urgent = a.recall === 'urgent'
  return `<div class="duo"><div>
 <h3>Standing orders · select a crew</h3>
 <div class="watch-tabs">${a.teams.map((t, i) => key('team', t.name + '<small>' + tod(i * SHIFT) + '</small>', i, selected === i ? 'lit' : '')).join('')}</div>
 <p class="minor">${team.names.map((name, i) => name + ' ' + team.fatigue[i]).join(' · ')} fatigue</p>
 <div class="crisis-options">${Object.entries(assignments)
   .filter(([v]) => a.director || v !== 'chief')
   .map(([v, [name, desc]]) =>
     key(
       'assign',
       `<strong>${a.orders[selected] === v ? '✓ ' : ''}${name}</strong><span>${a.director ? desc.replace('90 minutes', 'hour') : desc}</span>`,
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
 <div><h3>When to call you back</h3><div class="crisis-options">${Object.entries(recalls)
   .filter(([v]) => a.director || v !== 'director')
   .map(([v, name]) => key('recall', name, v, 'console-key ' + (v === a.recall ? 'lit' : '')))
   .join('')}</div>
 <p class="minor">${urgent ? 'The chief handles the daily detail, ordinary trouble, news and command calls. Serious problems still stop the clock.' : a.recall === 'director' ? 'Handle the first referral, the daily detail and trouble in the room. Your chief answers routine calls. Earlier promises still come back to you.' : a.recall === 'all' ? 'Stop on each incoming inquiry, as well as news and trouble.' : 'Stop for disputed calls, major news, problems on the floor and daily assignments.'}</p>
 <h3>${a.teams[a.team].name} shift · on duty</h3>
 <p class="minor">${a.director?.active ? key('board', 'Direct the detail', '', 'console-key') : ''}${a.order === 'chief' ? 'Chief selected ' + assignments[effectiveOrder(s)][0] + '. ' : effectiveOrder(s) !== a.order ? 'Special duty caught up. Back on general duty. ' : ''}${a.teams[a.team].names.join(', ')}. ${assignments[a.order][0]}. ${a.order === 'service' ? 'Servicing standby ' + 'AB'[1 - s.duty] + '.' : ''} The next crew takes over at ${stamp((a.shift + 1) * SHIFT)}.</p>
 <div class="actions launch-crew">${a.alert ? key('page', 'Answer recall', '', 'primary') : key('run', 'Delegate across shifts', 'continuous', 'primary') + key('run', 'Delegate until ' + tod((a.shift + 1) * SHIFT), 'watch') + (a.auto ? key('take', 'Take control') : '')}</div>
 <small>Orders take effect immediately and stay with the crew. You can take over at any time.</small>
 </div></div>`
}
export function recallCard(s) {
  const a = s.tour,
    p = a.alert
  if (detail.isAssignment(s)) return detail.board(s)
  if (a.director && p.kind === 'chief')
    return `${s.plan.memory ? '<p class="wire">' + s.plan.memory + '</p>' : ''}${detail.chief(s, true)}<div class="actions">${key('release', 'Let the chief decide')}${key('take', 'Take control')}${key('roster', 'Orders')}</div>${detail.updates(s)}`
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
        ? 'Ask Liaison for the pilot or use the relay on the scope.'
        : 'A disputed report costs seven trust.',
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
 <div class="actions">${key('take', action, '', 'primary')}${key('release', p.kind === 'relief' ? 'Delegate next shift' : p.kind === 'wire' ? 'Continue delegation' : 'Leave it to the crew')}${key('roster', 'Review shift orders')}</div>${detail.updates(s)}`
}
export const rates = [1, 8, 60, 600, 3600, 14400]
export function compression(s, rate) {
  return `<p>One second of play advances the sector by the amount below. ${s.tour.auto ? 'The clock stops at recalls.' : 'Above 8× the clock returns to 8× and pauses on the next event. Delegate to run through routine work.'}</p>
 <div class="rate-options">${rates.map((v, i) => key('rate', '<strong>' + v + '×</strong><small>' + ['Real time', '8 seconds', '1 minute', '10 minutes', '1 hour', '4 hours'][i] + '</small>', v, 'order-key ' + (v === rate ? 'lit' : ''))).join('')}</div>
 <p class="minor">All deadlines on the console use sector time. Choosing a speed starts the clock.</p>`
}
export function journal(s) {
  const a = s.tour
  const entries = [...a.history, ...(s.done ? [] : [a.current])].reverse()
  const latest = wires.slice(0, a.wire + 1).reverse()
  return `${bar(s)}<p class="wire"><b>Latest · ${stamp(latest[0].at)} · ${latest[0].title}</b>${latest[0].text}</p>
 <div class="duo"><div class="entries"><h3>Relief book · ${a.history.length} / 39 complete</h3>${entries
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
   .join('')}</div>
 <div class="entries"><h3>News received</h3>${latest.map((w) => `<details><summary>${stamp(w.at)} · ${w.title}</summary><p>${w.source} · ${w.text}</p></details>`).join('')}</div></div>`
}
export function ending(s) {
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
 <p>From midnight October 16 to the end of October 28 the board never clears for relief. Night, Day and Evening work eight hours each. Choose <b>Delegate</b> until the next relief or across shifts. Try <b>Director’s desk</b> to concentrate on staffing and major decisions. Choose <b>Chief’s discretion</b> to let a shift split the work and tend to the room between jobs. Set each crew’s standing orders. A delegated crew works the desk and may get a report wrong.</p>
 <p>Press <b>D</b> to delegate or take control. Use <b>T</b> or the speed key for real time through 14,400×, or <b>Until needed</b> to reach a recall immediately. The clock stops when the room calls you. <b>Take over</b> with the evidence gathered so far. Keep working while paused, or resume. Hand back control with <b>Delegate</b>.</p>
 <h3>Intercom</h3><p>Press a speaker’s name on the intercom to hear the last call again. The Mercy 6 slip keeps the pilot and clerk on separate replay keys. On a recall, <b>Replay</b> repeats both sides. <a href="https://github.com/eric-rolph/an-fsq7-sage-simulator/blob/main/docs/WATCH_VOICES.md" target="_blank" rel="noopener">How we wrote the dialogue</a></p>
 <h3>Directing the detail</h3><p>In a new campaign two jobs compete for the relief detail each day. Pick one, then try matching a shift order to either job. Working in parallel gives each job an hour of work per hour. Putting both crews together gets one job done faster but adds fatigue and slows replies. File up to two correct reports yourself to release a clerk for 30 minutes each. You can see the expected shortfall before time moves. <b>Watch first result</b> stops after the first job so you can change orders. If a call interrupts, reopen <b>Detail</b> to continue. Missed jobs affect wear, staff, trust or the switchboard.</p>
 <p>A flight on the scope can bring help. Select its circle, then <b>Bring in relief</b>. You start with two seats and earn another for every three referred reports you file correctly yourself. One trip costs a seat, a favor and two priority lines. Choose the job before you send the flight.</p>
 <p>Open <b>Center</b> for one reserve action per shift. Use <b>Orders</b> to arrange rest or service. Maintenance repairs the standby machine. Switch duty to get a worn computer into the shop. The duty book records each shift and news received so far. Saves are local to this browser.</p>`
