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
    ? `<div class="return-slip"><b>Since last recall · ${elapsed}h ${Math.floor((((s.time - d.seen) % 450) * 8) / 60)}m</b> ${now.good - before.good}/${now.calls - before.calls} accepted · Trust ${delta > 0 ? '+' : ''}${delta}</div>`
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
  return `${s.tour.director ? instruments(s) : ''}<p><b>Evening chief</b> ${n.call}</p><div class="actions">${n.choices.map(([name], i) => button(quick ? 'rule' : 'choose', i, '<strong>' + name + '</strong><span>' + choiceDetail(s, i) + '</span>', 'option', n.policy === 'phones' && i === 0 && !s.lines)).join('')}</div>`
}
export function isAssignment(s) {
  return !!s.tour.director?.active && ['assignment', 'wire'].includes(s.tour.alert?.kind)
}
export function jobTitle(s) {
  return stories[s.tour.director.active.day].title
}

function staffing(s, index) {
  const a = s.tour,
    p = a.director.active
  const team = index % 3,
    order = a.orders[team]
  const options = [...new Set(['balanced', ...p.jobs.map((j) => j.desk), p.original?.[team] || order, order])]
  return `<div class="muster"><b>${a.teams[team].name} · ${time(index * SHIFT)}</b>${options.map((o) => button('staff', team + '-' + o, deskName[o] || 'General', '', false, order === o)).join('')}</div>`
}
function outcome(j, f) {
  if (j.result) return f.ok ? 'Done ' + time(f.at) : 'Missed ' + time(f.at)
  return f.ok ? 'Finish ' + time(f.at) : f.short + ' min short'
}
function staffingNote(s, est, check) {
  const a = s.tour,
    p = a.director.active
  const short = p.jobs.some((j, i) => !j.result && !est[i].ok)
  const both = p.jobs.every((j) => !j.result)
  if (a.progressive && p.day === 0 && both) {
    const here = deskName[p.jobs[p.focus].desk]
    const other = deskName[p.jobs[1 - p.focus].desk]
    if (concentrated(s))
      return `Both crews are on <b>${here}</b>. Calls take longer. Send the detail to <b>${other}</b> to split the work.`
    if (!short)
      return (
        '<b>Both jobs on time.</b> ' +
        (check
          ? 'Choose <b>Watch first result</b> to stop as soon as one job finishes.'
          : 'Check the finish times again if you change orders.')
      )
    if (a.order !== 'chief' && a.order !== p.jobs[1 - p.focus].desk)
      return `The relief detail is on <b>${here}</b>. Put <b>${a.teams[a.team].name}</b> on <b>${other}</b> to start both jobs now.`
    return 'Both jobs have crews. Open <b>Extra help</b> to make up time on the selected job.'
  }
  if (a.progressive && short && p.day < 3 && both && a.order === 'balanced')
    return 'Put the relief detail on one job and the shift crew on the other. Check both finish times.'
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
  if (a.progressive && short && p.day >= 3 && (split || a.order === 'chief') && p.cover < 2)
    return `<b>${rate}</b> Select the job running short, then work a flight to free a clerk.`
  return `Choose a job for the detail and a standing order for each shift. <b>${rate}</b>`
}
export function board(s) {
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
  const first = a.progressive && p.day === 0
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
 <p class="dispatch-note" aria-live="polite">${staffingNote(s, est, check)}</p>
 ${first ? '<details class="extra-help"><summary>Extra help · Work a flight or bring in relief</summary>' : ''}
 ${p.cover < 2 ? `<div class="lift">${canRun ? button('cover', '', 'Work next flight') : ''}<span>File a correct report at the console to free a clerk for 30 minutes on the selected job. ${2 - p.cover} left today.</span></div>` : ''}
 ${plane ? `<div class="lift">${canRun ? button('findLift', '', 'Find ' + plane.code + ' on scope', 'secondary', !canBorrow(s)) : ''}<span>Spend a seat, a favor and two lines for 60 minutes. You have ${tickets}.</span></div>` : '<p class="dispatch-note">Extra hands already sent. One flight per day.</p>'}
 ${first ? '</details>' : ''}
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
    return `<div class="next-jobs">${day < 13 ? 'Next detail · ' + (16 + day) + ' Oct ' + time(startTime(day)) : 'All details filed'} · ${tally(d)}/${d.history.length} on time</div>${d.history.slice(-1).map(report(d)).join('')}`
  }
  const est = forecast(s),
    plane = transport(s)
  return `<div class="work-summary"><b>${jobTitle(s)}</b>
 ${p.jobs.map((j, i) => `<div class="${est[i].ok ? '' : 'late'}"><span>${p.focus === i ? '● ' : ''}${stories[p.day].jobs[i].title}</span><strong>${outcome(j, est[i])}</strong></div>`).join('')}
 ${plane ? '<small>○ ' + plane.code + ' carries relief. Select on the scope.</small>' : ''}
 </div>`
}
export function lift(s, id) {
  if (transport(s)?.id !== id) return null
  const d = s.tour.director,
    p = d.active
  const title = stories[p.day].jobs[p.focus].title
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
