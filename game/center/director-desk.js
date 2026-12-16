import { transcript } from './floor-channel.js'
import { stories } from './director-stories.js'
import { effects, forecast, transport, canBorrow, startTime, concentrated } from './director-model.js'
import { totals, SHIFT } from './continuous-model.js'
import { choiceDetail } from './crisis-world.js'

const button = (k, v, label, cls = 'secondary', off = false, pressed = null) =>
  `<button class="${cls}" data-do="${k}" data-value="${v}" ${off ? 'disabled' : ''} ${pressed === null ? '' : 'aria-pressed="' + pressed + '"'}>${label}</button>`
const pad = (n) => String(n).padStart(2, '0')
const time = (t) => pad(Math.floor((t * 8) / 3600) % 24) + ':' + pad(Math.floor((t * 8) / 60) % 60)
const deskName = { chief: 'Chief', rest: 'Breaks', service: 'Shop', records: 'Files', phones: 'Phones' }
const tally = (d) => d.history.filter((e) => e.ok).length
const report = (d) => (e) => {
  const job = stories[e.day].jobs[e.index]
  return `<div class="return-slip ${e.ok ? '' : 'late'}"><b>${16 + e.day} Oct ${time(e.at)} ${e.ok ? '✓' : '×'}</b> ${e.ok ? job.win : job.loss} <em>${d.outcomes[e.day * 2 + e.index]}</em></div>`
}
export function updates(s) {
  const d = s.tour.director
  if (!d) return ''
  const t = d.report
  const before = d.last || { calls: 0, good: 0, trust: 64 }
  const now = totals(s),
    delta = s.world.trust - before.trust
  const elapsed = Math.floor((s.time - d.seen) / 450)
  const summary = elapsed
    ? `<div class="return-slip"><b>Since last recall · ${elapsed}h ${Math.floor((((s.time - d.seen) % 450) * 8) / 60)}m</b> ${now.good - before.good}/${now.calls - before.calls} accepted · Trust ${delta ? (delta > 0 ? '+' : '') + delta : 'unchanged'}</div>`
    : ''
  const recent = d.history.filter((e) => e.at > d.seen)
  return `<div class="dispatches">${summary}${recent.slice(-2).map(report(d)).join('')}${t && t.at > d.seen ? `<div class="return-slip"><b>${t.id} · ${t.name}</b> ${t.text}${t.earned ? ' Relief credit ' + (d.signed % 3 || 3) + '/3' + (d.signed % 3 ? '' : ' · Seat earned') + '.' : ''}</div>` : ''}</div>`
}
function instruments(s) {
  const a = s.tour,
    w = s.world
  return `<div class="dispatch-gauges"><span>${a.teams[a.team].names.map((n, i) => n + ' ' + w.fatigue[i]).join(' / ')} fatigue</span><span>Wear A ${w.wear[0]} · B ${w.wear[1]} (${'AB'[1 - s.duty]} standby)</span><span>${s.lines} lines · ${w.trust} trust · ${w.worry} worry</span></div>`
}
export function chief(s, quick) {
  const n = s.plan
  return `${s.tour.director && !s.tour.progressive ? instruments(s) : ''}<p><b>Evening chief</b> ${n.call}</p><div class="actions">${n.choices.map(([name], i) => button(quick ? 'rule' : 'choose', i, '<strong>' + name + '</strong><span>' + choiceDetail(s, i) + '</span>', 'option', n.policy === 'phones' && i === 0 && !s.lines)).join('')}</div>${s.tour.progressive ? '<details class="chief-status"><summary>Check crew and equipment</summary>' + instruments(s) + '</details>' : ''}`
}
export function isAssignment(s) {
  return !!s.tour.director?.active && ['assignment', 'wire'].includes(s.tour.alert?.kind)
}
export function jobTitle(s) {
  const p = s.tour.director.active
  const result = p.jobs.find((j) => j.result)?.result
  if (s.tour.progressive && result && !s.tour.alert) {
    if (p.day === 0 && result.index === 0) return result.ok ? 'Jean found the glove' : 'Baggage has closed'
    if (p.day === 6 && result.index === 0)
      return result.ok ? 'The family line is open' : 'Families are still waiting'
  }
  return stories[p.day].title
}

function staffing(s, index) {
  const a = s.tour,
    p = a.director.active
  const team = index % 3,
    order = a.orders[team]
  const options = [...new Set(['balanced', ...p.jobs.map((j) => j.desk), p.original?.[team] || order, order])]
  const shiftLabel = a.progressive
    ? a.teams[team].name + ' crew'
    : a.teams[team].name + ' · ' + time(index * SHIFT)
  return `<div class="muster"><b>${shiftLabel}</b>${options.map((o) => button('staff', team + '-' + o, deskName[o] || 'General', '', false, order === o)).join('')}</div>`
}
function outcome(j, f) {
  if (j.result) return f.ok ? 'Done ' + time(f.at) : 'Missed ' + time(f.at)
  return f.ok ? 'Finish ' + time(f.at) : f.short + ' min short'
}
function staffingNote(s) {
  const a = s.tour,
    p = a.director.active
  if (concentrated(s))
    return 'Choose a job for the detail and a standing order for each shift. <b class="strain">Working together · 90 min/h. Slower calls and +6 fatigue per person each hour.</b>'
  const split = p.jobs.some((j) => !j.result && j.desk === a.order)
  const rate =
    a.order === 'chief'
      ? 'The chief gives each open job 60 min/h. Once one finishes, the chief returns to the floor.'
      : a.order === 'balanced'
        ? 'General duty · 75 min/h. Split the jobs for 60 min/h each.'
        : split
          ? 'Split crews · 60 min/h each. If the detail finishes first, it joins the other job.'
          : 'Detail alone · 60 min/h. Give the crew a matching order to help.'
  return `Choose a job for the detail and a standing order for each shift. <b>${rate}</b>`
}
// The short names travel with the player to the console while they cover a job.
// Keep the full instructions and historical ledger separate from the decision.
export const assignments = [
  ['Help Jean find the glove', 'Help Frank check the backup'],
  ['Check the flight changes', 'Bring Lou’s crew in'],
  ['Get Pete a mechanic', 'Rebuild Ada’s flight list'],
  ['Answer the families’ calls', 'Give Mae a break'],
  ['Get the shop crew in', 'Get the crew to lunch'],
  ['Find the visitor’s name', 'Put the boy’s father through'],
  ['Open a family line', 'Give Mae time to call home'],
  ['Check the arrival slips', 'Get the spare console back'],
  ['Take the airline calls', 'Check the school list'],
  ['Get Pete’s relief a seat', 'Send the foreman to Pete'],
  ['Check the duplicate entries', 'Give the clerks a break'],
  ['Handle the press calls', 'Let the foreman go home'],
  ['Prepare the next shift’s files', 'Call Ames for the boy'],
]
export function coverageTitle(s, index) {
  const p = s.tour.director?.active
  if (!p) return ''
  const i = index ?? p.focus
  return s.tour.progressive ? assignments[p.day][i] : stories[p.day].jobs[i].title
}
function coverageBenefit(s) {
  const p = s.tour.director.active
  if (p.day === 6 && p.focus === 0) return 'A correct report gives the family line up to 30 minutes of help.'
  const title = coverageTitle(s)
  return (
    'A correct report frees a clerk for up to 30 minutes to ' + title[0].toLowerCase() + title.slice(1) + '.'
  )
}

// Compare the two assignments with exactly the same clock as the live board.
// No decisions, random draws or journal entries should be made for previews.
function splitPlan(s) {
  const a = s.tour,
    p = a.director.active
  if (p.jobs.some((j) => j.result)) return null
  const order = p.jobs[1 - p.focus].desk
  if (a.order === order || a.order === 'chief') return null
  const orders = [...a.orders]
  orders[a.team] = order
  return { order, est: forecast({ ...s, tour: { ...a, orders } }) }
}
function guidance(s, est, split) {
  const a = s.tour,
    p = a.director.active
  const timed = est.every((f) => f.ok)
  const together = concentrated(s)
  if (p.jobs.some((j) => j.result)) {
    if (together) return 'Both crews are finishing the last job. Calls take longer until they’re done.'
    return est[p.focus].ok ? 'The crew can finish on time.' : 'The remaining job needs another hand.'
  }
  if (timed)
    return (
      '<b>Both jobs on time.</b> ' +
      (together ? 'Calls take longer with both crews on one job.' : 'You can leave this with the crew.')
    )
  if (split) {
    const order = deskName[split.order]
    const team = a.teams[a.team].name
    if (split.est.every((f) => f.ok))
      return `Put ${team} on ${order}. ${p.day === 0 ? 'Jean and Frank can start together.' : 'Both jobs will finish on time.'}`
    const gap = split.est[p.focus].short
    if (p.day === 6 && split.order === 'rest' && gap && split.est[1].ok)
      return `Choose <b>Breaks</b> for Mae. The family line would still need ${gap} minutes of help.`
    const sum = (list) => list.reduce((n, f) => n + f.short, 0)
    if (sum(split.est) < sum(est))
      return `Put ${team} on ${order} to start both jobs. You’ll still need ${sum(split.est)} minutes of help.`
  }
  if (together) return 'Both crews are on one job. The other waits and calls take longer.'
  if (p.day === 6 && !est[0].ok && est[1].ok)
    return 'Mae has time to call her boy. Families at the gate are still waiting.'
  if (p.cover < 2) {
    if (est[p.focus].ok)
      return `Send the relief crew to ${deskName[p.jobs[1 - p.focus].desk]} to try a different plan.`
    return 'There’s more work here than the crew can finish alone.'
  }
  return p.helped
    ? 'All extra hands are out. Check which deadline can wait.'
    : 'You’ve already freed two clerks. Check for a relief flight.'
}
function intervention(s, est, split) {
  const p = s.tour.director.active
  if (p.cover >= 2) return null
  const short = (list) => list.filter((f, i) => !p.jobs[i].result && !f.ok)
  const gaps = short(est)
  const other = split && short(split.est)
  // If changing the assignment alone is enough, make that the first move.
  if (!gaps.length || other?.length === 0) return null
  const pair =
    (gaps.length > 1 || gaps[0].short > 30) &&
    other?.length === 1 &&
    other[0].short <= 30 &&
    other[0].index === p.focus
  // A change of focus changes the forecast too. Let the director see the
  // new times first if the short job is currently assigned to another crew.
  if (!pair && est[p.focus].ok) return null
  return pair
    ? {
        key: 'planCover',
        value: split.order + '-' + p.focus,
        label:
          p.day === 6 && split.order === 'rest'
            ? 'Give Mae a break and take a report'
            : `Choose ${deskName[split.order]} and take a report`,
      }
    : { key: 'cover', value: p.focus, label: 'I’ll take a report' }
}

function jobCard(s, j, i, f) {
  const a = s.tour,
    p = a.director.active
  const priority = p.focus === i
  const crew = priority
    ? concentrated(s)
      ? 'Both crews'
      : 'Relief crew'
    : a.order === j.desk || a.order === 'chief'
      ? a.teams[a.team].name + ' crew'
      : 'Waiting'
  return button(
    'focus',
    i,
    `<span class="plan-name"><small>${crew} · ${deskName[j.desk]}</small><strong>${coverageTitle(s, i)}</strong></span>
    <span class="plan-time"><small>Due ${time(j.due)}</small><strong>${outcome(j, f)}</strong></span>`,
    'plan-job' + (f.ok ? '' : ' late'),
    !!p.jobs[1 - i].result,
    priority,
  )
}

function dailyPlan(s) {
  const a = s.tour,
    d = a.director,
    p = d.active
  const est = forecast(s),
    split = splitPlan(s)
  const done = p.jobs.find((j) => j.result)?.result
  const story = stories[p.day],
    finished = done && story.jobs[done.index]
  const canRun = !a.alert || isAssignment(s)
  const check = a.auto && canRun && !done
  const lead =
    p.day === 0
      ? 'The boy from Mercy Six is at the hospital without his glove. Frank needs help with the backup computer.'
      : p.day === 6
        ? 'Who can cover Mae’s phone?'
        : story.lead
  const next = p.jobs.some((j) => !j.result && j.due > (a.shift + 1) * SHIFT)
  const resultText = done && (done.ok ? finished.win : finished.loss)
  const update =
    done && (resultText.startsWith(jobTitle(s) + '.') ? resultText.slice(jobTitle(s).length + 2) : resultText)
  const briefed = done || p.cover > 0 || p.helped
  const now = done
    ? `<div class="plan-result ${done.ok ? '' : 'late'}"><b>${time(done.at)} · ${done.ok ? 'Done' : 'Missed'}</b> ${update}</div>`
    : briefed
      ? ''
      : `${transcript(s)}<p class="plan-lead">${lead}</p>`
  const personal = canRun && intervention(s, est, split)
  const plane = transport(s)
  const apply = !canRun
    ? ''
    : a.alert
      ? button('release', '', 'Run plan', check ? 'secondary' : 'primary')
      : a.auto || a.rejoin
        ? button('resumeTeam', '', a.auto ? 'Run plan' : 'Hand back', check ? 'secondary' : 'primary')
        : button('run', 'watch', 'Delegate until relief', 'primary')
  return `<div class="workbook daily-plan">
  ${a.alert?.kind === 'wire' ? '<p class="wire">' + a.alert.message + '</p>' : ''}
  ${now}
  <div class="plan-list">
    <div class="plan-heading">${done ? 'Still open' : 'Choose a job for the relief crew'}</div>
    ${p.jobs.map((j, i) => (j.result ? '' : jobCard(s, j, i, est[i]))).join('')}
  </div>
  <div class="muster-rows">${staffing(s, a.shift)}${next ? staffing(s, a.shift + 1) : ''}</div>
  <p aria-live="polite" class="plan-tip">${guidance(s, est, split)}</p>
  ${personal ? button(personal.key, personal.value, `<strong>${personal.label}</strong><span>${coverageBenefit(s)}</span>`, 'personal-help') : ''}
  <div class="dispatch-actions">${check ? button('checkpoint', '', 'Watch first result', 'primary') : ''}${apply}</div>
  <details class="extra-help"><summary>Other ways to help · Shift orders</summary>
    ${canRun && p.cover < 2 && personal?.key !== 'cover' ? `<div class="lift">${button('cover', p.focus, 'Work next flight')}<span>${coverageBenefit(s)}</span></div>` : ''}
    ${plane ? `<div class="lift">${canRun ? button('findLift', '', 'Find ' + plane.code + ' on scope', 'secondary', !canBorrow(s)) : ''}<span>Bring in help for up to an hour. Cost is one seat, one favor and two lines. You have ${d.seats} seats, ${s.world.favors} favors and ${s.lines} lines.</span></div>` : '<p>Today’s relief flight has arrived.</p>'}
    <div class="dispatch-actions">${a.alert && canRun ? button('take', '', 'Take control') : ''}${button('roster', '', 'Shift orders')}</div>
    ${instruments(s)}
    ${p.jobs.map((j, i) => `<div class="return-slip"><b>${coverageTitle(s, i)}</b> ${j.result ? d.outcomes[p.day * 2 + i] : Math.ceil(j.left / 15) + ' minutes of work left · On time ' + effects[j.desk][0] + ' · Late ' + effects[j.desk][1]}</div>`).join('')}
    ${briefed ? transcript(s) : ''}
    ${a.alert && canRun ? updates(s) : ''}
  </details>
</div>`
}

export function board(s) {
  if (s.tour.progressive) return dailyPlan(s)
  const a = s.tour,
    d = a.director,
    p = d.active,
    story = stories[p.day]
  const issued = startTime(p.day)
  const issuingTeam = a.teams[Math.floor(issued / SHIFT) % a.teams.length]
  const est = forecast(s),
    plane = transport(s)
  const next = p.jobs.some((j) => !j.result && j.due > (a.shift + 1) * SHIFT)
  const news = a.alert?.kind === 'wire'
  const tickets = `${d.seats} seat${d.seats === 1 ? '' : 's'} · ${s.world.favors} favor${s.world.favors === 1 ? '' : 's'} · ${s.lines} lines`
  const canRun = !a.alert || isAssignment(s)
  const check = a.auto && canRun && !p.jobs.some((j) => j.result)
  return `<div class="workbook">${news ? '<p class="wire">' + a.alert.message + '</p>' : ''}
 ${transcript(s)}<p class="brief-line"><b>${issuingTeam.name} chief · ${time(issued)}</b> ${story.lead}</p>
 ${instruments(s)}
 <div class="slips">${p.jobs
   .map((j, i) => {
     const f = est[i],
       lit = p.focus === i,
       job = story.jobs[i]
     const completed = Math.floor((100 * (j.total - j.left)) / j.total)
     const predicted = (100 * (j.total - 15 * f.short)) / j.total
     return button(
       'focus',
       i,
       `<span class="job-name"><small>${j.result ? 'Filed' : lit ? '● Detail here' : 'Send detail'} / ${deskName[j.desk]}</small><strong>${job.title}</strong></span>
   <span class="estimate"><small>${Math.ceil(j.left / 15)} min left · Due ${time(j.due)}</small>
   <span class="ruler"><i style="width:${Math.max(0, predicted)}%"></i><i style="width:${completed}%"></i></span>
   <b>${outcome(j, f)}</b></span>
   <span class="stakes">${j.result ? (f.ok ? job.win : job.loss) : 'Done &nbsp; ' + effects[j.desk][0] + '<br>Late &nbsp; ' + effects[j.desk][1]}</span>`,
       f.ok ? 'on-time-job' : 'late',
       !!j.result,
       lit,
     )
   })
   .join('')}</div>
 <div class="muster-rows">${staffing(s, a.shift)}${next ? staffing(s, a.shift + 1) : ''}</div>
 <p class="dispatch-note" aria-live="polite">${staffingNote(s)}</p>
 ${p.cover < 2 ? `<div class="lift">${canRun ? button('cover', '', 'Work next flight') : ''}<span>File a correct report at the console to free a clerk for 30 minutes on the selected job. ${2 - p.cover} left today.</span></div>` : ''}
 ${plane ? `<div class="lift">${canRun ? button('findLift', '', 'Find ' + plane.code + ' on scope', 'secondary', !canBorrow(s)) : ''}<span>Spend a seat, a favor and two lines for 60 minutes. You have ${tickets}.</span></div>` : '<p class="dispatch-note">Extra hands already sent. One flight per day.</p>'}
 <div class="dispatch-actions">${a.alert && canRun ? button('release', '', 'Run plan', 'primary') : !a.alert && (a.auto || a.rejoin) ? button('resumeTeam', '', a.auto ? 'Run plan' : 'Hand back', 'primary') : ''}${check ? button('checkpoint', '', 'Watch first result') : ''}${a.alert && canRun ? button('take', '', 'Take control') : ''}${button('roster', '', 'Orders')}</div>
 ${a.alert && canRun ? updates(s) : ''}</div>`
}
export function docket(s) {
  const a = s.tour,
    d = a.director
  if (!d) return ''
  const p = d.active
  if (!p) {
    const day = s.time < startTime(s.watch) ? s.watch : s.watch + 1
    return `<div class="next-jobs">${day < 13 ? 'Next assignment · ' + (16 + day) + ' Oct ' + time(startTime(day)) : 'All assignments complete'} · ${tally(d)}/${d.history.length} on time</div>${d.history.slice(-1).map(report(d)).join('')}`
  }
  const est = forecast(s),
    plane = transport(s)
  return `<div class="work-summary"><b>${jobTitle(s)}</b>
 ${p.jobs.map((j, i) => `<div class="${est[i].ok ? '' : 'late'}"><span>${p.focus === i ? '● ' : ''}${a.progressive ? coverageTitle(s, i) : stories[p.day].jobs[i].title}</span><strong>${outcome(j, est[i])}</strong></div>`).join('')}
 ${plane ? '<small>○ ' + plane.code + ' carries relief. Select on the scope.</small>' : ''}
 </div>`
}
export function lift(s, id) {
  if (transport(s)?.id !== id) return null
  const d = s.tour.director,
    p = d.active
  const title = coverageTitle(s)
  return {
    message: `<p><b>Relief passenger · ${title}</b><br>Gain up to 60 minutes for one seat, one favor and two lines. You have ${d.seats} seats, ${s.world.favors} favors and ${s.lines} lines.</p>`,
    keys:
      button('borrow', id, 'Bring in relief', 'primary', !canBorrow(s)) +
      button('board', '', 'Change assignment', 'console-key'),
  }
}
export function record(s) {
  const d = s.tour.director
  if (!d) return ''
  const missed = d.history.filter((e) => !e.ok)
  return `<div class="ledger"><h3>${tally(d)} of ${d.history.length} jobs on time · ${d.covered} flight${d.covered === 1 ? '' : 's'} covered for the detail</h3>${d.history.slice(-2).map(report(d)).join('') + (missed.length ? '<details><summary>What slipped · ' + missed.length + '</summary>' + missed.map(report(d)).join('') + '</details>' : '')}</div>`
}
