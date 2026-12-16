// A work minute is 15 units. Each eight-second tick earns two units from
// the detail. Divide the floor to work in parallel, or crowd the same desk.
import { stories } from './director-stories.js'
import { duties } from './sector-duties.js'
import { dutyLoad } from './incident-model.js'

// Keep the original journal's assignments when replaying an archived watch.
const duty = (s, day) => (s.tour.picture ? duties : stories)[day]

const HOUR = 450,
  SHIFT = 8 * HOUR,
  DAY = 3 * SHIFT
const clamp = (v) => Math.max(0, Math.min(100, v))
// Start hour, deadlines in minutes, work minutes. The four major bulletins
// arrive on this same clock. Demand is locked in when the chief presents it.
const rota = [
  [0.75, 150, 240, 120, 189],
  [13, 285, 165, 182, 168],
  [10, 155, 225, 155, 166],
  [16, 210, 130, 166, 135],
  [12, 180, 300, 148, 251],
  [16, 115, 210, 117, 146],
  [19, 130, 210, 171, 229],
  [13, 240, 140, 203, 124],
  [10, 135, 220, 171, 220],
  [14, 230, 145, 201, 130],
  [16, 165, 260, 148, 223],
  [12.4, 215, 140, 207, 183],
  [9.4, 210, 130, 199, 116],
]
// New tours keep the same story clock. First let a divided crew clear
// both jobs. Later, covering a report or borrowing relief becomes vital.
// The final watch gives a well-run room time to catch up.
const workload = [
  [110, 196],
  [206, 132],
  [128, 155],
  [166, 133],
  [148, 251],
  [119, 146],
  [140, 225],
  [203, 145],
  [171, 218],
  [201, 153],
  [182, 242],
  [207, 201],
  [173, 102],
]
export const startTime = (day) => day * DAY + Math.round(rota[day][0] * HOUR)
export const newDirector = () => ({
  active: null,
  history: [],
  outcomes: [],
  seats: 2,
  signed: 0,
  covered: 0,
  seen: 0,
  report: null,
})

export function recordCase(s, t, right, say) {
  const d = s.tour.director
  if (!d || !(t.paged || !s.tour.auto)) return
  const earned = right && !s.tour.auto && (t.paged || t.refer)
  if (earned && ++d.signed % 3 === 0) d.seats++
  const p = d.active
  if (right && !s.tour.auto && p && p.cover < 2) {
    p.cover++
    d.covered++
    t.released = Math.min(30, Math.ceil(p.jobs[p.focus].left / 15))
    const text =
      t.id +
      ' · Your report freed a clerk for ' +
      t.released +
      ' minutes on ' +
      duty(s, p.day).jobs[p.focus].title.toLowerCase() +
      '.'
    s.tour.current.events.push({ at: s.time, text })
    credit(s, 30, say)
  }
  d.report = {
    id: t.id,
    name: t.name,
    at: s.time,
    text: right ? t.after : 'Disputed. Trust down 7. Records can review the report.',
    earned,
  }
}
function start(s, page, say) {
  const day = s.watch,
    a = s.tour,
    w = s.world
  const story = duty(s, day),
    row = rota[day]
  const jobs = story.jobs.map(({ desk }, i) => {
    const strain = {
      phones: 4 * w.pressure,
      rest: Math.floor(Math.max(...w.fatigue) / 4),
      service: Math.floor(Math.max(...w.wear) / 5),
      records: Math.min(30, 5 * w.backlog.length + Math.floor(w.worry / 3)),
    }[desk]
    const base = a.progressive ? workload[day][i] : row[3 + i]
    const total = (base + strain + dutyLoad(s, day, desk)) * 15
    return { desk, due: s.time + Math.round(row[1 + i] * 7.5), total, strain, left: total, result: null }
  })
  a.director.active = { day, jobs, cover: 0, focus: jobs[0].due < jobs[1].due ? 0 : 1, helped: false }
  if (a.progressive) a.director.active.original = [...a.orders]
  if (!page(s, 'assignment', story.title, story.lead)) {
    a.current.events.push({ at: s.time, text: story.title })
    say(s, '', story.title + ' · Two jobs waiting. Check the duty board.')
  }
}

export const effects = {
  phones: ['+1 line · −12 worry', '−2 lines · +18 worry'],
  records: ['+4 trust · −10 worry', '−7 trust · +12 worry'],
  service: ['−16 standby wear', '+18 standby wear'],
  rest: ['−14 crew fatigue', '+18 crew fatigue'],
}
// Save the actual movement, including clamping, against the job. The crew
// and standby machine may both have changed before the director reads it.
function outcomeReadings(s, desk) {
  const w = s.world
  switch (desk) {
    case 'phones':
      return { Lines: s.lines, strain: w.worry }
    case 'records':
      return { Confidence: w.trust, strain: w.worry }
    case 'service':
      return { [`Computer ${'AB'[1 - s.duty]} wear`]: w.wear[1 - s.duty] }
    case 'rest':
      return { [`${s.tour.teams[s.tour.team].name} crew peak fatigue`]: Math.max(...w.fatigue) }
  }
}
function settle(s, event, say) {
  const { desk, ok } = event,
    w = s.world,
    b = 1 - s.duty
  const before = s.edition === 2 && outcomeReadings(s, desk)
  switch (desk) {
    case 'service':
      w.wear[b] = clamp(w.wear[b] + (ok ? -16 : 18))
      break
    case 'phones':
      s.lines = Math.max(0, s.lines + (ok ? 1 : -2))
      w.worry = clamp(w.worry + (ok ? -12 : 18))
      break
    case 'records':
      w.trust = clamp(w.trust + (ok ? 4 : -7))
      w.worry = clamp(w.worry + (ok ? -10 : 12))
      break
    case 'rest':
      for (let i = 0; i < 3; i++) w.fatigue[i] = clamp(w.fatigue[i] + (ok ? -14 : 18))
      break
  }
  const job = duty(s, event.day).jobs[event.index]
  const status = before
    ? Object.entries(outcomeReadings(s, desk))
        .map(
          ([name, value]) =>
            name + ' ' + (before[name] === value ? value + ' unchanged' : before[name] + ' → ' + value),
        )
        .join(' · ')
    : {
        phones: s.lines + ' lines · ' + w.worry + ' worry',
        service: 'AB'[b] + ' now at ' + w.wear[b] + ' wear',
        rest: s.tour.teams[s.tour.team].name + ' fatigue ' + w.fatigue.join('/'),
        records: w.trust + ' trust · ' + w.worry + ' worry',
      }[desk]
  const text = (ok ? job.win : job.loss) + ' ' + status + '.'
  s.tour.director.outcomes[event.day * 2 + event.index] = status
  s.tour.director.history.push(event)
  s.tour.current.events.push({ at: s.time, text })
  say(s, '', text)
}

function rateFor(plan, i, order) {
  const focus = plan.focus === i
  // A chief staffs the other job until one is done, then turns back to the
  // room. The remaining job has the undivided attention of the detail alone.
  if (order === 'chief') return 2
  if (order === 'balanced') return focus ? 2.5 : 0
  if (order === plan.jobs[i].desk) return focus ? 3 : 2
  return focus ? 2 : 0
}
export function concentrated(s) {
  const p = s.tour?.director?.active
  return Boolean(p && p.jobs[p.focus].desk === s.tour.order)
}
// Advance to a finish, deadline, handover, or the caller's limit. The printed
// forecast uses the exact same rule as the live clock, with no side effects.
function work(plan, orders, at, limit, onFinish) {
  const { jobs, day } = plan
  while (at < limit) {
    const watch = Math.floor(at / SHIFT)
    const order = orders[watch % 3]
    let next = Math.min(limit, (watch + 1) * SHIFT)
    for (let i = 0; i < 2; i++) {
      const j = jobs[i]
      if (j.result) continue
      const rate = rateFor(plan, i, order)
      next = Math.min(next, j.due, rate ? at + Math.ceil(j.left / rate) : Infinity)
    }
    for (let i = 0; i < 2; i++) {
      const j = jobs[i]
      if (j.result) continue
      const rate = rateFor(plan, i, order)
      j.left = Math.max(0, j.left - (next - at) * rate)
      if (!j.left || next >= j.due) {
        j.result = { day, index: i, at: next, desk: j.desk, ok: j.left === 0, short: Math.ceil(j.left / 15) }
        onFinish?.(j.result)
      }
    }
    if (jobs[0].result && jobs[1].result) return true
    if (jobs[plan.focus].result) plan.focus = 1 - plan.focus
    at = next
  }
  return false
}
export function forecast(s, extraMinutes = 0) {
  const a = s.tour,
    p = a.director?.active
  if (!p) return []
  const copy = { ...p, jobs: p.jobs.map((j) => ({ ...j })) }
  if (extraMinutes) {
    const selected = copy.jobs[copy.focus]
    selected.left = Math.max(0, selected.left - extraMinutes * 15)
  }
  work(copy, a.orders, s.time, Math.max(...p.jobs.map((j) => j.due)))
  return copy.jobs.map((j) => j.result)
}
// The next watch gives up rest for time on one job. Bill the fatigue when
// that watch reports, or a long stretch off duty would erase the whole cost.
export const callLimit = 3
const callMinutes = 45,
  callFatigue = 24
export function overtimeOffer(s) {
  const a = s.tour,
    p = a.director?.active
  if (s.edition !== 2 || !a.picture || s.done || !p || a.shift >= 38) return null
  const calls = a.director.overtime || []
  const used = calls.find((call) => call.day === p.day)
  const remaining = callLimit - calls.length
  const job = p.jobs[p.focus]
  if (job.result || job.left <= 0 || job.due <= s.time) return null
  const minutes = Math.min(callMinutes, Math.ceil(job.left / 15))
  return {
    remaining,
    used,
    team: (a.team + 1) % 3,
    shift: a.shift + 1,
    minutes,
    fatigue: callFatigue,
    forecast: !used && remaining > 0 ? forecast(s, minutes) : null,
  }
}
export function overtime(s, say) {
  const offer = overtimeOffer(s)
  if (!offer?.forecast || (s.alerts.length && s.alerts[0] !== 'plan')) return false
  const a = s.tour,
    d = a.director,
    p = d.active
  const { shift, team, minutes } = offer
  const job = duty(s, p.day).jobs[p.focus]
  const record = { day: p.day, index: p.focus, at: s.time, team, shift, minutes }
  d.overtime ??= []
  d.overtime.push(record)
  const text = `${a.teams[team].name} crew · ${minutes} min overtime on “${job.title}”. Fatigue +${callFatigue} at relief.`
  a.current.events.push({ at: s.time, text })
  say(s, '', text)
  credit(s, minutes, say)
  return true
}

function chargeOvertime(s, say) {
  const a = s.tour
  const call = a.director.overtime?.find((item) => item.shift === a.shift && !item.charged)
  if (!call || a.team !== call.team) return
  const crew = a.teams[call.team]
  const before = Math.max(...crew.fatigue)
  for (let i = 0; i < crew.fatigue.length; i++) crew.fatigue[i] = clamp(crew.fatigue[i] + callFatigue)
  call.charged = true
  const text = `${crew.name} crew worked overtime. Peak fatigue ${before} → ${Math.max(...crew.fatigue)}.`
  a.current.events.push({ at: s.time, text })
  say(s, '', text)
}
export function runDetail(s, page, say) {
  const a = s.tour,
    d = a.director
  if (s.edition === 2 && s.time % SHIFT === 0) chargeOvertime(s, say)
  if (d.active && work(d.active, a.orders, s.time - 1, s.time, (e) => settle(s, e, say))) d.active = null
  if (s.time === startTime(s.watch)) start(s, page, say)
}
export function focus(s, index) {
  const p = s.tour.director?.active
  if (!p || ![0, 1].includes(index) || p.jobs[index].result) return false
  p.focus = index
  return true
}
export function transport(s) {
  const p = s.tour.director?.active
  if (!p || p.helped) return null
  return s.routine[(p.day + 2) % 5]
}
export function canBorrow(s) {
  return Boolean(transport(s) && s.tour.director.seats && s.world.favors && s.lines >= 2)
}
export function borrow(s, id, say) {
  if (s.tour.alert || !canBorrow(s) || transport(s).id !== id) return false
  const d = s.tour.director,
    p = d.active
  const text =
    transport(s).code + ' · Relief arrived for ' + duty(s, p.day).jobs[p.focus].title.toLowerCase() + '.'
  s.tour.current.events.push({ at: s.time, text })
  say(s, '', text)
  d.seats--
  s.world.favors--
  s.lines -= 2
  p.helped = true
  credit(s, 60, say)
  return true
}
function credit(s, minutes, say) {
  const d = s.tour.director,
    p = d.active,
    j = p.jobs[p.focus]
  j.left = Math.max(0, j.left - minutes * 15)
  if (!j.left) {
    j.result = { day: p.day, index: p.focus, at: s.time, desk: j.desk, ok: true, short: 0 }
    settle(s, j.result, say)
    if (p.jobs[1 - p.focus].result) d.active = null
    else p.focus = 1 - p.focus
  }
}
