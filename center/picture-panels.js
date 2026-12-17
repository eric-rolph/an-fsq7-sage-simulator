import { verify, recovery } from './duplex.js'
import { duties } from './sector-duties.js'
import { callLimit, forecast, effects, overtimeOffer, startTime } from './director-model.js'
import { effectiveOrder } from './continuous-plant.js'
import { clock as sectorTime, stamp, SHIFT, canCorrect } from './picture-model.js'
import { firstReceipt } from './midnight.js'
import { incidentBook, incidentBrief, disposition } from './incident-desk.js'
import { lastTransfer } from './watch-story.js'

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
const confidenceGoal = 75,
  jobsGoal = 22,
  reportsGoal = duties.length
const group = (name, keys) => `<div role="group" aria-label="${name}" class="pr-keys">${keys}</div>`

function report(s, result) {
  const { day, index, ok, at } = result
  const job = duties[day].jobs[index]
  const change = s.tour.director.outcomes[day * 2 + index]
  return `<div class="pr-outcome${ok ? '' : ' pr-late'}">
    <h3>${clock(at)} · ${ok ? 'Done' : 'Missed'} · ${job.title}</h3>
    <p>${ok ? job.win : job.loss}</p>
    ${change ? `<p class="pr-change">${text(change.replace('worry', 'strain').replace('trust', 'confidence'))}</p>` : ''}</div>`
}

const eta = (job) => (job.ok ? 'Finish ' + clock(job.at) : job.short + ' min short')
function duty(s, j, i, prediction) {
  if (j.result) return report(s, j.result)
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
  const title = duties[p.day].jobs[i].title
  const result = effects[j.desk][prediction.ok ? 0 : 1]
    .replace('worry', 'strain')
    .replace('trust', 'confidence')
  const row = `<span><small>${posts[j.desk]} · ${crew}</small><strong>${title}</strong>
    <span class="pr-cost">${prediction.ok ? 'On time' : 'Late'} · ${result}</span></span>
    <span class="pr-time"><small>Due ${clock(j.due)}</small><b>${eta(prediction)}</b></span>`
  const cls = 'pr-duty' + (prediction.ok ? '' : ' pr-late')
  return p.jobs[1 - i].result ? `<div class="${cls}">${row}</div>` : key('focus', row, i, cls, selected)
}

function prioritiesFor(a, team, list, splitting = false) {
  return group(
    a.teams[team].name + ' crew priority',
    list
      .map((post) => {
        const label = splitting && post === 'chief' ? 'Split jobs' : posts[post]
        return key('order', label, team + '-' + post, 'pr-switch', a.orders[team] === post)
      })
      .join(''),
  )
}

function shiftOrders(s, shift) {
  const a = s.tour,
    team = shift % 3,
    p = a.director.active
  const open = p.jobs.filter((j) => !j.result)
  const choices = new Set(['chief', 'balanced', ...open.map((j) => j.desk)])
  // Previewing a different assignment must leave a way back to the standing order.
  if (p.original) choices.add(p.original[team])
  choices.add(a.orders[team])
  const when = shift === a.shift ? 'now' : 'from ' + clock(shift * SHIFT)
  return `<div class="pr-assign"><h3>${a.teams[team].name} crew · ${when}</h3>
    ${prioritiesFor(a, team, [...choices], open.length === 2)}</div>`
}

// Preview the alternative on the same running clock, including any change of shift.
function outlook(s, prediction) {
  const a = s.tour,
    p = a.director.active
  const other = p.jobs[1 - p.focus]
  const short = (list) => list.reduce((total, job) => total + job.short, 0)
  const extra = a.order === p.jobs[p.focus].desk ? ' Working together tires the watch faster.' : ''
  if (other.result)
    return prediction[p.focus].ok
      ? 'The remaining job is on schedule.' + extra
      : 'The crew needs help to finish the last job.' + extra
  if (prediction.every((j) => j.ok)) return 'Both jobs are on schedule.' + extra
  if (a.order !== other.desk && a.order !== 'chief') {
    const orders = [...a.orders]
    orders[a.team] = 'chief'
    const split = forecast({ ...s, tour: { ...a, orders } })
    const gain = short(prediction) - short(split)
    if (gain > 0) {
      const suggestion =
        'Choose Split jobs to put the ' +
        a.teams[a.team].name.toLowerCase() +
        ' crew on ' +
        posts[other.desk] +
        '. '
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
    ? 'Take a track to free another operator for the selected job.'
    : 'You’ve covered two tracks. Check which deadline can wait.'
}

function callUp(s) {
  const offer = overtimeOffer(s)
  if (!offer) return ''
  const { remaining, used, team, shift, minutes, fatigue } = offer
  const a = s.tour,
    p = a.director.active
  if (used)
    return `<p class="pr-small pr-call">${a.teams[used.team].name} crew worked ${used.minutes} min overtime on ${posts[p.jobs[used.index].desk]}. ${remaining} ${remaining === 1 ? 'call' : 'calls'} left.</p>`
  if (!offer.forecast) return '<p class="pr-small pr-call">No overtime calls left.</p>'
  const focus = p.focus
  const preview = offer.forecast
    .filter((j) => !p.jobs[j.index].result)
    .map((j) => posts[j.desk] + ' · ' + eta(j))
    .join('<br>')
  const title = posts[p.jobs[focus].desk]
  const who = a.teams[team].name
  return `<details class="pr-call">
    <summary>Overtime · ${remaining} of ${callLimit} calls left<span>${minutes} min for ${title}</span></summary>
    <div><p>${preview}<br>${who} crew starts at ${clock(shift * SHIFT)} with +${fatigue} fatigue per operator.</p>
      ${key('overtime', 'Call in ' + who.toLowerCase() + ' crew')}</div>
    </details>`
}

function receipt(s) {
  const r = s.outcome
  if (!r) return ''
  const time = r.released + (r.released === 1 ? ' minute' : ' minutes')
  const relief = r.released ? `You freed an operator for ${time}.` : ''
  const title = r.title ? text(r.title) : 'Track ' + text(r.id)
  if (r.text && (r.title || r.ok === false)) {
    const status = r.ok ? 'Signed' : r.late ? 'Late' : 'Returned'
    const delta = r.delta ? (r.delta > 0 ? '+' : '−') + Math.abs(r.delta) : 'unchanged'
    return `<div class="pr-recap${r.ok ? '' : ' pr-disputed'}" role="status">
      <b>${status} · ${title} · Confidence ${delta}</b>
      <span>${text(r.text)}</span>
      ${relief ? `<span class="pr-receipt">${relief}</span>` : ''}</div>`
  }
  return relief ? `<p class="pr-receipt">${title} · ${relief}</p>` : ''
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
  const pending =
    s.edition === 2 &&
    !s.reports?.some((r) => r.day === p.day) &&
    (s.crisis || !s.queue.length || s.queue[0].paper)
  const deadline = startTime(p.day) + 75
  const prompt =
    pending && p.day === 0 && s.time < deadline
      ? `<p class="pr-small">The chief will call at ${clock(deadline)} to check the shared picture.</p>`
      : ''
  const cover =
    p.cover < 2
      ? key(
          'cover',
          `${pending ? 'Check the picture' : 'Take a track'} <span>Up to ${credit} min for ${desk}</span>`,
          '',
          'pr-cover',
        )
      : ''
  return panel(
    story.title,
    `
    ${incidentBrief(s)}${receipt(s) || (started || p.cover ? '' : '<p>' + story.lead + '</p>')}
    ${
      canCorrect(s)
        ? '<p class="pr-small">One correction before the clock moves. The confidence loss stands.</p>' +
          key('correct', 'Correct report · 1 priority line', '', 'pr-cover')
        : ''
    }
    <h3>${started ? 'Progress' : 'Choose a job for the relief crew'}</h3>
    <div class="pr-jobs">${p.jobs.map((j, i) => duty(s, j, i, prediction[i])).join('')}</div>
    ${shiftOrders(s, a.shift)}
    ${next ? shiftOrders(s, a.shift + 1) : ''}
    <p class="pr-note" aria-live="polite">${outlook(s, prediction)}</p>
    ${callUp(s)}
    ${prompt}
    <div class="pr-actions pr-plan-actions">${key('commit', a.auto ? 'Crew keeps the scope' : 'Hand scope to crew', '', 'primary')}${cover}
      ${key('close', 'Return to watch')}</div>`,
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
  const spare = 'AB'[1 - s.duty]
  const row = (wear, i) =>
    `<div class="pr-machine"><b>${'AB'[i]} · ${s.duty === i ? 'Active' : 'Standby'}</b><span>${s.heat[i] >= 85 ? 'Overheating' : s.heat[i] > 70 ? 'Running hot' : 'Normal'}</span><span>${wear >= 70 ? 'Overdue' : wear >= 40 ? 'Service due' : 'Checked'}</span></div>`
  const status =
    '<div class="pr-computer"><div>' +
    s.world.wear.map(row).join('') +
    '</div>' +
    key('swap', 'Switch to ' + spare) +
    '</div>'
  if (!s.crisis?.station) return status
  const { pending, delay, steps, result } = verify(s)
  const effect = delay
    ? 'Still copying ' +
      pending.join(', ') +
      '. Switching now adds ' +
      delay * 8 +
      ' seconds to identification checks. Next update in ' +
      Math.max(0, (s.duplex.next - s.time) * 8) +
      ' seconds.'
    : 'Both sets agree on all ' +
      result.length / 2 +
      ' tracks. The maintenance crew can switch without delaying a check.'
  const active = recovery(s)
    ? '<p>Restoring the picture. Checks delayed ' + recovery(s) * 8 + ' more seconds.</p>'
    : ''
  const trace = steps
    .map((r) =>
      [r.pc, r.name, r.address, r.i, r.a >>> 0]
        .map((v, i) => String(v).padStart([2, 4, 5, 4, 11][i]))
        .join(' '),
    )
    .join('\n')
  return (
    status +
    active +
    '<p>' +
    effect +
    '</p><details class="ic-test"><summary>How the spare keeps up</summary><p>The active computer sends changes through the drums. The standby follows along so the maintenance crew can switch sets and work on the one they took off duty.</p><p>Training example using this watch’s tracks. Each pair of words holds a number and its identity. This copy loop runs on the simulator’s simplified CPU. It loads a word, stores it, then counts down the index.</p><pre>PC   OP  ADDR  IDX  ACCUMULATOR\n' +
    trace +
    '</pre></details>'
  )
}

export function machine(s) {
  return panel(
    'Computer room · AN/FSQ-7',
    '<p>Computer ' +
      'AB'[s.duty] +
      ' is running hot. The crew is taking longer to check tracks. If it trips, the other computer takes over and Division will ask us to verify the picture.</p>' +
      computer(s) +
      key('close', 'Keep ' + 'AB'[s.duty] + ' on duty'),
  )
}

function recap(s) {
  const a = s.tour,
    w = s.world,
    r = a.current
  const calls = a.director.overtime || []
  const pending = calls.find((o) => !o.charged)
  const handover = pending ? `${a.teams[pending.team].name} crew worked overtime and will start tired.` : ''
  const record = r.calls ? `${r.good} of ${r.calls} accepted` : 'No entries filed'
  const watch = `${a.teams[a.team].name} · ${record} · ${s.queue.length} open`
  const orders = w.backlog.length
    ? 'Records can clear disputed entries.'
    : w.worry >= 30
      ? 'Records can lower the strain on the desks.'
      : s.lines < 2
        ? 'Phones can free a priority line.'
        : Math.max(...w.fatigue) >= 55
          ? 'Send the watch for breaks to lower fatigue.'
          : ''
  return `<div class="pr-recap">
    <b>${watch}</b>
    <span>${s.lines} priority ${s.lines === 1 ? 'line' : 'lines'} · ${w.backlog.length} for review · Strain ${w.worry}</span>
    ${handover || orders ? `<span class="pr-alert">${handover} ${orders}</span>` : ''}
    </div>`
}

function standards(s) {
  if (s.edition !== 2) return ''
  return `<p class="pr-small pr-standards"><strong>Clean handover</strong> · Confidence ${confidenceGoal}+ · ${jobsGoal} jobs on time · ${reportsGoal} reports accepted · Records clear</p>`
}

export function command(s) {
  const a = s.tour
  const modeKeys = Object.entries(modes)
    .map(([mode, [name]]) => key('mode', name, mode, 'pr-switch', a.recall === mode))
    .join('')
  const relief = clock((a.shift + 1) * SHIFT)
  const recall =
    a.recall === 'quiet' && s.edition === 2
      ? 'The chief handles the daily checks. Call me for emergencies and major news.'
      : modes[a.recall][1]
  const go = a.recall === 'shift' ? 'Delegate until ' + relief : 'Delegate across shifts'
  return panel(
    'Command desk',
    `${recap(s)}${incidentBrief(s)}<h3>When should the chief call you?</h3>
    ${group('Delegation', modeKeys)}
    <p class="pr-note" aria-live="polite">${recall}</p>
    <div class="pr-actions">${key('delegate', go, '', 'primary')}${a.auto ? key('manual', 'Take over') : key('close', 'Return to scope')}</div>
    <h3>Shift orders</h3>
    <p class="pr-small">Select a crew to change its standing order. Fatigue shows the highest reading.</p>
    ${a.teams.map((crew, i) => roster(s, crew, i)).join('')}
    <h3>AN/FSQ-7 · Computer room</h3>
    ${computer(s)}
    ${standards(s)}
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
  if (
    jobs[0].day === 0 &&
    (s.midnight?.personal || s.crisis?.staff || s.crisis?.book[0]?.air || s.crisis?.book[0]?.flight) &&
    jobs.length === 2
  ) {
    const first = s.crisis?.book.find((c) => !c.day)
    if (first?.flight?.seat === 'report' && !first.flight.archived) {
      const transfer = jobs.find((j) => j.desk === 'phones')
      const standby = jobs.find((j) => j.desk === 'service')
      return panel(
        transfer.ok ? 'The next sector has 47' : 'Both sectors counted 47',
        `<p>${duties[0].jobs[1][standby.ok ? 'win' : 'loss']}</p>
         <p class="pr-note">Track 59 · ${text(first.headline)}. ${text(first.standDown)} ${text(first.consequence)}</p>
         <details class="incident-record"><summary>Midnight watch · 16 October</summary>${firstReceipt(s)}</details>
         <details><summary>Crew and computer log</summary>${jobs.map((j) => report(s, j)).join('')}</details>
         <div class="pr-actions">${key('close', 'Continue watch', '', 'primary')}</div>`,
      )
    }
    if (first) {
      const what =
        first.air || first.flight
          ? first.standDown + ' ' + first.consequence
          : first.standDown || first.report
      const next =
        s.crisis.handover ||
        (s.crisis.orlov && !s.crisis.orlov.trusted
          ? 'Holding the alert cost the day crew 18 fatigue each.'
          : '') ||
        (s.crisis.recalls.length
          ? 'Ruth’s crew will start their shift with ' + s.crisis.recalls[0].cost + ' extra fatigue each.'
          : 'The day shift got its rest.')
      return panel(
        'Track 59 · ' +
          (first.air || first.flight
            ? 'End of the alert'
            : first.truth === 'ours'
              ? 'False alarm'
              : first.standDown
                ? 'Warning lifted'
                : 'Warning still in effect'),
        `<p>${what}</p><p class="pr-note">${title}. ${next}</p>
         <details class="incident-record"><summary>Midnight watch · 16 October</summary>${firstReceipt(s)}</details>
         <details><summary>Crew and computer log</summary>${jobs.map((j) => report(s, j)).join('')}</details>
         <div class="pr-actions">${key('close', 'Continue watch', '', 'primary')}</div>`,
      )
    }
    return panel(
      title,
      `<p>16 October · Midnight watch</p>${firstReceipt(s)}
      <details><summary>Crew and computer log</summary>${jobs.map((j) => report(s, j)).join('')}</details>
      <div class="pr-actions">${key('close', 'Continue watch', '', 'primary')}</div>`,
    )
  }
  return panel(
    duties[jobs[0].day].title,
    `<p>${16 + jobs[0].day} Oct · ${title}</p>
    ${receipt(s)}${jobs.map((j) => report(s, j)).join('')}
    ${
      s.reports
        ?.filter((r) => r.day === jobs[0].day && s.outcome?.title !== r.title)
        .map(special)
        .join('') || ''
    }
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
function special(r) {
  const status = r.corrected?.ok ? 'Corrected' : r.ok ? 'Accepted' : r.late ? 'Late' : 'Returned'
  return `<div class="pr-outcome${r.ok ? '' : ' pr-late'}">
    <h3>${stamp(r.at)} · ${r.personal ? 'Your report' : 'Crew report'} · ${status}</h3>
      <p><b>${text(r.title)}</b> · ${text(r.after)}</p>
      ${r.corrected ? '<p>Correction ' + (r.corrected.ok ? 'accepted' : 'returned') + ' at ' + clock(r.corrected.at) + '.</p>' : ''}</div>`
}

function reportBook(s) {
  const reports = s.reports
  if (!reports?.length) return ''
  return `<details><summary>Special reports · ${tally(reports)} of ${reports.length} accepted</summary>
    ${reports.slice().reverse().map(special).join('')}</details>`
}

function overtimeBook(s) {
  const calls = s.tour.director.overtime
  if (!calls?.length) return ''
  const list = calls.map((call) => {
    const who = s.tour.teams[call.team].name
    const job = duties[call.day].jobs[call.index]
    return entry({ at: call.at, text: `${who} crew · ${call.minutes} min on “${job.title}”.` })
  })
  return `<details><summary>Overtime · ${calls.length} of ${callLimit} calls used</summary>${list.join('')}</details>`
}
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
  const sheet = firstReceipt(s)
  const recent = s.log.slice().reverse()
  return panel(
    'Duty log',
    `${score(s)}${standards(s)}${incidentBook(s)}
    ${sheet ? '<details><summary>16 Oct · First watch</summary>' + sheet + '</details>' : ''}
    ${s.broadcasts?.length ? `<details><summary>Priority updates to NORAD · ${s.broadcasts.length}</summary>${s.broadcasts.map(({ id, at }) => entry({ at, text: 'Aircraft ' + id + ' reported as unidentified.' })).join('')}</details>` : ''}
    <h3>Recent entries</h3>${recent.slice(0, 5).map(entry).join('') || '<p>The crew has just come on duty.</p>'}
    ${reportBook(s)}${overtimeBook(s)}
    ${recent.length > 5 ? '<details><summary>Earlier entries</summary>' + recent.slice(5).map(entry).join('') + '</details>' : ''}
    ${
      jobs.length
        ? '<details><summary>Duty assignments · ' +
          jobs.length +
          '</summary>' +
          jobs
            .slice()
            .reverse()
            .map((j) => '<h3>' + (16 + j.day) + ' Oct</h3>' + report(s, j))
            .join('') +
          '</details>'
        : ''
    }
    <details><summary>Shifts · ${rows.length} of 39</summary>${rows.join('')}</details>
    <div class="pr-actions">${key('close', s.done ? 'Handover' : 'Return to scope', '', 'primary')}</div>`,
  )
}

function verdict(s) {
  const problems = s.reports?.filter((r) => !r.ok) || []
  const recent = problems.at(-1)
  const jobs = s.tour.director.history
  if (s.world.trust < 40 || problems.length >= 4)
    return 'Division wants each watch chief to read back every disputed transfer.'
  if (recent)
    return `Before signing for the picture, the night chief must check “${text(recent.title)}” from ${recent.day + 16} October.`
  if (s.edition === 2 && s.reports.length < reportsGoal)
    return 'Division wants the missing reports before the night chief signs for the picture.'
  if (s.edition === 2 && tally(jobs) < jobsGoal)
    return `The watch missed ${jobs.length - tally(jobs)} deadlines. Division wants the relief roster reviewed before the next shift.`
  if (s.world.trust < confidenceGoal || (s.edition === 2 && s.world.backlog.length))
    return 'Division wants Boston to keep a second operator on disputed tracks.'
  return 'Division accepts the handover.'
}

function watchReview(s) {
  const reports = s.reports
  if (!reports?.length) return ''
  const d = s.tour.director
  const personal = reports.filter((r) => r.personal)
  const minutes = (d.overtime || []).reduce((total, call) => total + call.minutes, 0)
  const effort = minutes
    ? `The crew worked ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} of overtime.`
    : 'No overtime calls from the duty board.'
  const largest = s.tour.history.reduce((a, b) => (a.calls > b.calls ? a : b), s.tour.current)
  const crew = s.tour.teams[largest.index % 3]
  return `<div class="pr-recap">
    <b>${tally(reports)} of ${reports.length} special reports accepted</b>
    ${s.broadcasts?.length ? `<span>You sent ${s.broadcasts.length} priority ${s.broadcasts.length === 1 ? 'update' : 'updates'} to NORAD.</span>` : ''}
    <span>You filed ${personal.length}. The crew filed ${reports.length - personal.length}. ${effort}</span>
    <span>Busiest watch · ${stamp(largest.index * SHIFT)} · ${crew.name} crew · ${largest.good} of ${largest.calls} accepted.</span>
    </div>`
}

// Distinguish time lost at the scope from the time Boston had to cover a
// late handoff. A missed plot can matter even on a watch that ends well.
function surveillanceReview(flights) {
  const fixes = flights.filter((c) => c.flight.fix?.picked)
  if (!fixes.length) return ''
  const misses = fixes.filter((c) => !c.flight.fix.ok)
  const samples = fixes.filter((c) => c.flight.fix.sampled)
  const late = flights.filter((c) => c.flight.alarm && !c.flight.covered)
  const seconds = late.reduce((sum, { flight: f }) => sum + (f.gapUntil - f.crossedAt) * 8, 0)
  const extra = seconds
    ? 'Boston covered ' +
      seconds +
      ' extra seconds waiting for relief on ' +
      (late.length === 1 ? 'track ' : 'tracks ') +
      late.map((c) => text(c.id)).join(', ') +
      '.'
    : flights.some((c) => c.flight.alarm)
      ? 'The receiving sector was ready at every alert handoff.'
      : 'No alert handoff was needed.'
  return `<div class="pr-recap"><b>Surveillance · ${fixes.length - misses.length} of ${fixes.length} tracks recovered on the first try</b>
   ${samples.map((c) => '<span>Track ' + text(c.id) + ' · You spent 24 seconds watching for movement.</span>').join('')}
   ${misses.map((c) => '<span>Track ' + text(c.id) + ' · A false return cost each pilot 48 seconds on patrol.</span>').join('')}
   <span>${extra}</span></div>`
}

// The watch may have made the correct decision without identifying the
// aircraft. Use only reports and landings the crew actually witnessed.
function patrols(s) {
  const flights = s.crisis?.book.filter((c) => c.closed && c.flight?.seat === 'report' && !c.flight.archived)
  if (!flights?.length) return disposition(s)
  return (
    surveillanceReview(flights) +
    flights
      .map((c) => {
        const pilots = c.flight.planes.slice(1)
        const home = pilots.filter((p) => p.tag === 'DOWN').map((p) => p.name)
        const away = pilots.filter((p) => p.tag === 'AWAY').map((p) => p.name)
        const landings = [
          home.length && text(home.join(' and ')) + ' landed at home.',
          away.length && text(away.join(' and ')) + ' landed at another field.',
        ]
          .filter(Boolean)
          .join(' ')
        return `<div class="pr-recap"><b>${16 + c.day} Oct · Track ${text(c.id)} · ${text(c.headline)}</b>
     <span>${text(c.standDown)} ${landings}</span></div>`
      })
      .join('')
  )
}

export function final(s) {
  const d = s.tour.director
  const files = s.world.backlog.length
  return panel(
    'Sector handover',
    `<p>29 October 1962 · 312 hours · 39 shifts</p>
    <p>At midnight Jean takes the headset from Mae. Moscow has agreed to remove the missiles. Boston is still under alert.</p>
    ${s.edition === 2 ? '<p class="pr-note">' + text(lastTransfer(s)) + '</p>' : ''}
    <p>${verdict(s)} ${files ? 'Files waiting at Records · ' + files + '.' : ''}</p>
    ${patrols(s)}
    <div class="pr-actions">${key('log', 'Read duty log', '', 'primary')}${key('reset', 'New campaign')}</div>
    <details><summary>Watch totals and final assignments</summary>${score(s)}${watchReview(s)}${d.history
      .slice(-2)
      .map((j) => report(s, j))
      .join('')}</details>
    <details><summary>What happened on 27 October?</summary>
    <p>In Washington, officials learned that two different U.S. reconnaissance flights had run into trouble. A U-2 strayed into Soviet airspace by mistake. Another was shot down over Cuba, killing its pilot. Neither was the aircraft on your scope.</p>
    <p>The Boston incidents and pilots are fictional. NORAD remained at DEFCON 3 until 27 November.</p>
    <p><a href="https://microsites.jfklibrary.org/cmc/oct27/doc2.html" target="_blank" rel="noopener">Read the White House meeting record</a></p></details>
    ${incidentBook(s)}`,
  )
}
