import { duties } from './sector-duties.js'
import { forecast, effects } from './director-model.js'
import { effectiveOrder } from './continuous-plant.js'
import { clock as sectorTime, stamp, SHIFT } from './picture-model.js'

const clock = (t) => sectorTime(t).slice(0, 5)
const text = (v) => String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const posts = {
  balanced: 'General',
  phones: 'Phones',
  service: 'Computer',
  records: 'Records',
  rest: 'Breaks',
  chief: 'Chief decides',
}
const priorities = {
  balanced: 'Help the relief crew with their first job.',
  phones: 'Free up lines for the sector.',
  service: 'Put a crew on the standby computer.',
  records: 'Review disputed entries for Division.',
  rest: 'Rotate operators off the scopes for a break.',
  chief: 'Split the work and let the chief cover shortages.',
}
const modes = {
  shift: ['One shift', 'Call me on difficult tracks and duty assignments. Stop at relief.'],
  command: ['Across shifts', 'Call me when the board gets busy or the crew needs orders.'],
  quiet: ['Emergencies', 'Leave routine decisions to the chief across shifts. Call only in an emergency.'],
}
const key = (act, label, value = '', style = '', selected = null) =>
  `<button type="button" class="${style}" data-act="${act}" data-value="${value}"${selected === null ? '' : ' aria-pressed="' + selected + '"'}>${label}</button>`
const panel = (title, contents) => `<section class="picture-report"><h2>${title}</h2>${contents}</section>`
const tally = (jobs) => jobs.filter((j) => j.ok).length
const group = (name, keys) => `<div role="group" aria-label="${name}" class="pr-keys">${keys}</div>`

function report(result) {
  const { day, index, ok, at } = result
  const job = duties[day].jobs[index]
  return `<div class="pr-outcome${ok ? '' : ' pr-late'}">
    <h3>${clock(at)} · ${ok ? 'Done' : 'Missed'} · ${job.title}</h3>
    <p>${ok ? job.win : job.loss}</p></div>`
}

function duty(s, j, i, prediction) {
  if (j.result) return report(j.result)
  const a = s.tour,
    p = a.director.active
  const selected = p.focus === i
  const crew = selected
    ? a.order === j.desk
      ? 'Both crews'
      : 'Relief crew'
    : a.order === 'chief' || a.order === j.desk
      ? a.teams[a.team].name + ' crew'
      : 'Waiting'
  const eta = prediction.ok ? 'Finish ' + clock(prediction.at) : prediction.short + ' min short'
  const title = duties[p.day].jobs[i].title
  const risk = effects[j.desk][1].replace('worry', 'strain').replace('trust', 'confidence')
  const row = `<span><small>${posts[j.desk]} · ${crew}</small><strong>${title}</strong><span class="pr-cost">Late · ${risk}</span></span>
    <span class="pr-time"><small>Due ${clock(j.due)}</small><b>${eta}</b></span>`
  const cls = 'pr-duty' + (prediction.ok ? '' : ' pr-late')
  return p.jobs[1 - i].result ? `<div class="${cls}">${row}</div>` : key('focus', row, i, cls, selected)
}

function prioritiesFor(a, team, list) {
  return group(
    a.teams[team].name + ' crew priority',
    list
      .map((post) => key('order', posts[post], team + '-' + post, 'pr-switch', a.orders[team] === post))
      .join(''),
  )
}

function shiftOrders(s, shift) {
  const a = s.tour,
    team = shift % 3,
    p = a.director.active
  const choices = new Set(['balanced', ...p.jobs.filter((j) => !j.result).map((j) => j.desk)])
  // Previewing a different assignment must leave a way back to the standing order.
  if (p.original) choices.add(p.original[team])
  choices.add(a.orders[team])
  const when = shift === a.shift ? 'now' : 'from ' + clock(shift * SHIFT)
  return `<div class="pr-assign"><h3>${a.teams[team].name} crew · ${when}</h3>
    ${prioritiesFor(a, team, [...choices])}</div>`
}

// Preview the alternative on the same running clock, including any change of shift.
function outlook(s, prediction) {
  const a = s.tour,
    p = a.director.active
  const other = p.jobs[1 - p.focus]
  const short = (list) => list.reduce((total, job) => total + job.short, 0)
  if (other.result)
    return prediction[p.focus].ok
      ? 'The remaining job is on schedule.'
      : 'The crew needs help to finish the last job.'
  if (prediction.every((j) => j.ok)) return 'Both jobs are on schedule.'
  if (a.order !== other.desk && a.order !== 'chief') {
    const orders = [...a.orders]
    orders[a.team] = other.desk
    const split = forecast({ ...s, tour: { ...a, orders } })
    const gain = short(prediction) - short(split)
    if (gain > 0) {
      const suggestion =
        'Put the ' + a.teams[a.team].name.toLowerCase() + ' crew on ' + posts[other.desk] + '. '
      return (
        suggestion +
        (short(split) ? 'That cuts the shortage by ' + gain + ' min.' : 'Both jobs would finish on time.')
      )
    }
  }
  if (a.order === p.jobs[p.focus].desk)
    return 'Both crews are on one job. The other job waits and the crew tires faster.'
  if (prediction[p.focus].ok && p.cover < 2)
    return 'Choose the short job for relief if you want to give it time from the console.'
  return p.cover < 2
    ? 'A turn at the console can free another operator.'
    : 'You’ve covered two tracks. Check which deadline can wait.'
}

function receipt(s) {
  const minutes = s.outcome?.released
  if (!minutes) return ''
  const time = minutes + (minutes === 1 ? ' minute' : ' minutes')
  return `<p class="pr-receipt">Track ${text(s.outcome.id)} · You freed an operator for ${time}.</p>`
}

export function plan(s) {
  const a = s.tour,
    p = a.director.active
  if (!p)
    return panel(
      'Crew assignments',
      '<p>No jobs waiting.</p>' + key('close', 'Return to scope', '', 'primary'),
    )
  const story = duties[p.day],
    prediction = forecast(s)
  const next = p.jobs.some((j) => !j.result && j.due > (a.shift + 1) * SHIFT)
  const started = p.jobs.some((j) => j.result)
  const desk = posts[p.jobs[p.focus].desk]
  const credit = Math.min(30, Math.ceil(p.jobs[p.focus].left / 15))
  const cover =
    p.cover < 2
      ? key('cover', `Take a track <span>Up to ${credit} min for ${desk}</span>`, '', 'pr-cover')
      : ''
  return panel(
    story.title,
    `
    ${receipt(s) || (started || p.cover ? '' : '<p>' + story.lead + '</p>')}
    <h3>${started ? 'Progress' : 'Choose a job for the relief crew'}</h3>
    <div class="pr-jobs">${p.jobs.map((j, i) => duty(s, j, i, prediction[i])).join('')}</div>
    ${shiftOrders(s, a.shift)}
    ${next ? shiftOrders(s, a.shift + 1) : ''}
    <p class="pr-note" aria-live="polite">${outlook(s, prediction)}</p>
    <div class="pr-actions">${key('commit', 'Run these orders', '', 'primary')}${cover}</div>`,
  )
}

function roster(s, crew, i) {
  const a = s.tour
  const active = i === a.team
  const order = a.orders[i]
  const actual = active ? effectiveOrder(s) : order
  const fatigue = Math.max(...crew.fatigue)
  const names = crew.names.map((name, index) => name + ' ' + crew.fatigue[index]).join(' · ')
  return `<details class="pr-roster" name="picture-roster">
    <summary><span>${crew.name} · ${clock(i * SHIFT)}${active ? ' · On duty' : ''}</span>
      <span class="${fatigue >= 70 ? 'pr-warn' : ''}">Fatigue ${fatigue}</span><strong>${posts[order]}</strong></summary>
    <p>Fatigue per operator · ${names}</p>
    ${prioritiesFor(a, i, Object.keys(posts))}
    <p>${priorities[order]}${order === actual ? '' : ' Now on ' + posts[actual] + '.'}</p>
  </details>`
}

function computer(s) {
  const row = (wear, i) =>
    `<div class="pr-machine"><b>${'AB'[i]} · ${s.duty === i ? 'On duty' : 'Standby'}</b><span>Heat ${s.heat[i]}%</span><span>Wear ${wear}%</span></div>`
  return `<div class="pr-computer"><div>${s.world.wear.map(row).join('')}</div>${key('swap', 'Switch to ' + 'AB'[1 - s.duty])}</div>`
}

export function command(s) {
  const a = s.tour
  const modeKeys = Object.entries(modes)
    .map(([mode, [name]]) => key('mode', name, mode, 'pr-switch', a.recall === mode))
    .join('')
  const relief = clock((a.shift + 1) * SHIFT)
  const go = a.recall === 'shift' ? 'Delegate until ' + relief : 'Delegate across shifts'
  return panel(
    'Command desk',
    `<h3>When should the chief call you?</h3>
    ${group('Delegation', modeKeys)}
    <p class="pr-note" aria-live="polite">${modes[a.recall][1]}</p>
    <div class="pr-actions">${key('delegate', go, '', 'primary')}${a.auto ? key('manual', 'Take over') : key('close', 'Return to scope')}</div>
    <h3>Shift orders</h3>
    <p class="pr-small">Select a shift to change its standing order. Fatigue shows the highest reading on each crew.</p>
    ${a.teams.map((crew, i) => roster(s, crew, i)).join('')}
    <h3>AN/FSQ-7 · Computer room</h3>
    ${computer(s)}
    <div class="pr-actions">${key('log', 'Duty log')}${key('reset', 'New campaign')}</div>`,
  )
}

export function results(s) {
  const pair = s.tour.director.history.slice(-2)
  if (!pair.length) return plan(s)
  const jobs = pair.filter((j) => j.day === pair.at(-1).day)
  const title =
    jobs.length === 1
      ? 'Duty update'
      : ['Both jobs ran late', 'One job ran late', 'Both jobs on time'][tally(jobs)]
  return panel(
    title,
    `<p>${duties[jobs[0].day].title} · ${16 + jobs[0].day} Oct</p>
    ${receipt(s)}${jobs.map(report).join('')}
    <div class="pr-actions">${key('close', 'Continue watch', '', 'primary')}</div>`,
  )
}

function entries(s) {
  return s.done ? s.tour.history : [...s.tour.history, s.tour.current]
}
function score(s) {
  const shifts = entries(s)
  const jobs = s.tour.director.history
  const sum = (field) => shifts.reduce((n, r) => n + r[field], 0)
  const calls = sum('calls'),
    good = sum('good'),
    late = sum('late')
  return `<div class="pr-stats"><span><b>${good} / ${calls}</b>Tracks accepted</span>
    <span><b>${tally(jobs)} / ${jobs.length}</b>Jobs on time</span>
    <span><b>${s.world.trust} / 100</b>Confidence</span></div>
    <p class="pr-small">${sum('personal')} handled by you · ${calls - good - late} disputed · ${late} late</p>`
}
const entry = (e) => `<p class="pr-entry"><time>${stamp(e.at)}</time>${text(e.text)}</p>`
export function log(s) {
  const shifts = entries(s)
  const rows = shifts
    .slice()
    .reverse()
    .map(
      (r) => `<p class="pr-entry"><time>${stamp(r.index * SHIFT)}</time>
    ${s.tour.teams[r.index % 3].name} · ${r.good}/${r.calls} accepted · ${r.personal} by you · ${r.late} late</p>`,
    )
  const jobs = s.tour.director.history
  const recent = s.log.slice().reverse()
  return panel(
    'Duty log',
    `${score(s)}
    <h3>Recent entries</h3>${recent.slice(0, 5).map(entry).join('') || '<p>The crew has just come on duty.</p>'}
    ${recent.length > 5 ? '<details><summary>Earlier entries</summary>' + recent.slice(5).map(entry).join('') + '</details>' : ''}
    ${
      jobs.length
        ? '<details><summary>Duty assignments · ' +
          jobs.length +
          '</summary>' +
          jobs
            .slice()
            .reverse()
            .map((j) => '<h3>' + (16 + j.day) + ' Oct</h3>' + report(j))
            .join('') +
          '</details>'
        : ''
    }
    <details><summary>Shifts · ${rows.length} of 39</summary>${rows.join('')}</details>
    <div class="pr-actions">${key('close', s.done ? 'Handover' : 'Return to scope', '', 'primary')}</div>`,
  )
}

export function final(s) {
  const d = s.tour.director
  const files = s.world.backlog.length
  const note =
    s.world.trust >= 75
      ? 'Division accepts your picture.'
      : s.world.trust >= 40
        ? 'Division wants a second look at disputed tracks.'
        : 'Division has ordered a review of the whole watch.'
  return panel(
    'Sector handover',
    `<p>29 October 1962 · 312 hours · 39 shifts</p>${score(s)}
    <p class="pr-note">${note} ${files ? 'Open files for night shift · ' + files + '.' : 'No open files for the night shift.'}</p>
    <h3>Final assignments</h3>${d.history.slice(-2).map(report).join('')}
    <p>The agreement has been announced. The next crew takes the watch under alert.</p>
    <div class="pr-actions">${key('log', 'Read duty log', '', 'primary')}${key('reset', 'New campaign')}</div>`,
  )
}
