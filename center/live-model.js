import { dispatches } from './dispatches.js'
import { newPlant, enqueue, plantAction, tickPlant } from './plant.js'

export const length = 240
export const shifts = [
  {
    name: 'The evening rush',
    goal: 6,
    disputes: 3,
    brief:
      'Three desks are sending flight reports to Boston. Read the glass, settle conflicting accounts and get six signatures on time.',
    end: 'The captain draws a line under the first hour. The board upstairs matches yours.',
  },
  {
    name: 'Snowbound',
    goal: 8,
    disputes: 3,
    brief:
      'The relief bus is late. There are twelve calls, three disputed accounts and more work for the machines. Plan a duty change before the rush.',
    end: 'Headlights move across the frosted lobby windows. The new shift stamps snow off its boots.',
  },
  {
    name: 'The last hour',
    goal: 10,
    disputes: 4,
    brief:
      'Fourteen reports before the conference. Two pairs of calls arrive together. Keep room on the drum and make the last signatures count.',
    end: 'Boston hands over the final air picture. Across the room the last telephone light goes dark.',
  },
]
export const upgrades = {
  clerk: ['Records clerk', 'Command signs and clears the drum faster.'],
  cooling: ['Cooling plant', 'The standby and idle computers cool faster between runs.'],
  terminal: ['Spare console', 'Display gains one unit of work per second.'],
  line: ['Leased circuit', 'Telephone gains one unit of work per second.'],
  staff: ['Relief operator', 'One extra person starts on Command. Move them as needed.'],
}
export const favors = [
  [
    'A seat on the bus',
    'Mae needs help processing a relief pass. Give up one director action now for an extra callback on the next watch.',
    'Mae puts a clerk on the bus. You inherit an extra callback.',
  ],
  [
    'The late clerk',
    'Ray can teach a volunteer the night ledger. Spend one director action now to earn two extra actions next watch.',
    'The volunteer takes the stairs two at a time. Two extra actions tonight.',
  ],
  [
    'A call home',
    'Evelyn wants to put a crew through to their families. Give up one director action for a final callback.',
    'The families hang up. Evelyn leaves the line open for you.',
  ],
]
export function startLive(seed, level = 0, grants = [], previous = [], mode = 'career') {
  const key = (seed ^ Math.imul(level + 1, 0x745ca593)) >>> 0
  const prior = previous.at(-1)
  const calls = dispatches(key, level, prior)
  const editions = calls.flatMap((c, i) => {
    const other = calls[i - 1]
    if (c.at !== other?.at) return []
    // The final pair carries four sheets even with a signed phone reply.
    const extra = c.size + other.size >= 4 ? 4 : 0
    return [{ at: c.at, due: c.at + [34, 37, 36][level] + extra, ids: [i, i + 1], printed: null }]
  })
  return {
    version: 1,
    seed,
    key,
    mode,
    level,
    grants: [...grants],
    previous: structuredClone(previous),
    plant: newPlant(level, grants),
    calls,
    editions,
    time: 0,
    active: 1,
    started: false,
    finished: false,
    marks: [],
    actions: 3 + (level === 2 && prior?.favor ? 2 : 0),
    rings: 2 + (level === 1 && prior?.favor ? 1 : 0),
    favor: null,
    streak: 0,
    longest: 0,
    good: 0,
    activity: [],
    warning: false,
    opened: false,
  }
}
export const arrive = (s) => s.calls.filter((c) => c.at <= s.time)
export const pending = (s) => arrive(s).filter((c) => c.filed === null)
export const selected = (s) => s.calls.find((c) => c.id === s.active)
export const hasReply = (s, c) => c.repliedAt !== undefined && s.time >= c.repliedAt
export const dialing = (s, c) => c.repliedAt !== undefined && s.time < c.repliedAt
export const lamp = (s) => s.favor === null && s.time >= 65 && s.time < 155
export const press = (s) => s.editions.find((e) => e.at <= s.time && e.printed === null)
export const available = (s) =>
  pending(s).sort((a, b) => Number(dialing(s, a)) - Number(dialing(s, b)) || a.limit - b.limit)
export function log(s, text) {
  s.activity.push({ time: s.time, text })
}
export function assign(s, id) {
  if (s.finished || !pending(s).some((c) => c.id === id)) return false
  if (id !== s.active) focus(s, s.calls[id - 1])
  return true
}
function focus(s, c) {
  s.active = c?.id ?? null
  // A requested call already has an identified return attached to it.
  s.opened = c?.repliedAt !== undefined
  s.marks = s.opened ? [...c.targets] : []
}
function focusNext(s) {
  focus(s, available(s)[0])
}
export function mark(s, id) {
  const c = selected(s)
  if (!c || s.finished || !s.started || s.opened) return false
  if (!c.targets.includes(id)) return false
  if (!s.marks.includes(id)) s.marks.push(id)
  if (s.marks.length === c.targets.length) s.opened = true
  return true
}
export function ring(s) {
  const c = selected(s)
  if (!c?.reply || !s.opened || !s.rings || c.repliedAt !== undefined || c.errors || s.finished) return false
  s.rings--
  c.repliedAt = s.time + 6
  log(s, 'Line reserved for ' + c.title + '.')
  if (pending(s).length > 1) focusNext(s)
  return true
}
export function favor(s, accept) {
  if (!lamp(s) || s.finished || (accept && s.actions <= 0)) return false
  s.favor = accept
  if (accept) {
    s.actions--
    if (s.level === 2) s.rings++
  }
  log(s, accept ? favors[s.level][2] : 'Line two released. Your crew stays at the desks.')
  return true
}
export function aid(s, floor, success) {
  if (!s.started || s.finished || !s.actions || ![0, 1, 2, 3].includes(floor) || s.plant.boost[floor])
    return false
  if (success && !plantAction(s.plant, 'boost', floor)) return false
  s.actions--
  if (success) s.good++
  log(
    s,
    success
      ? ['Display', 'Command', 'Computer', 'Telephone'][floor] + ' gained a hand for 25 seconds.'
      : 'The check came back. One director action spent.',
  )
  return true
}
export function file(s, choice) {
  const c = selected(s)
  if (!c || s.finished || !s.opened || dialing(s, c) || !c.options.includes(choice)) return 'invalid'
  const resolved = hasReply(s, c)
  if (choice !== (resolved ? c.confirmed : c.finding)) {
    c.errors++
    c.misses ??= []
    if (!c.misses.includes(choice)) c.misses.push(choice)
    s.streak = 0
    return 'wrong'
  }
  c.filed = s.time
  c.choice = choice
  c.open = !!c.reply && !resolved
  c.pages = Math.min(3, c.size + Number(c.open) + Number(c.errors > 0))
  enqueue(s.plant, c.id, c.pages)
  log(s, c.title + ' · ' + choice + ' · ' + c.pages + (c.pages === 1 ? ' sheet' : ' sheets') + '.')
  focusNext(s)
  return 'accepted'
}
export function result(s) {
  const signed = s.calls.filter((c) => c.signed !== null)
  const onTime = signed.filter((c) => c.signed <= c.limit).length
  const open = signed.filter((c) => c.open).length
  const late = signed.length - onTime
  const missing = s.calls.length - signed.length
  const errors = s.calls.filter((c) => c.errors).length
  const resolved = signed.filter((c) => c.reply && !c.open).length
  const clean = signed.length - signed.filter((c) => c.errors).length
  const goal = shifts[s.level].goal
  const pass = onTime >= goal
  const stars = !pass
    ? 0
    : missing || onTime < s.calls.length - 2
      ? 1
      : errors || late || resolved < 2
        ? 2
        : 3
  const editions = s.editions.filter((e) => e.printed).length
  const score = Math.max(
    0,
    onTime * 100 +
      late * 35 +
      resolved * 25 +
      clean * 10 +
      s.longest * 5 +
      s.good * 10 +
      (s.favor ? 30 : 0) +
      editions * 75,
  )
  return {
    level: s.level,
    score,
    onTime,
    goal,
    signed: signed.length,
    open,
    late,
    missing,
    errors,
    resolved,
    clean,
    pass,
    stars,
    editions,
    favor: s.favor === true,
    streak: s.longest,
    good: s.good,
  }
}
export const total = (s) => [...s.previous, result(s)].reduce((n, r) => n + r.score, 0)
export function promote(s, grant) {
  if (
    !s.finished ||
    s.level === 2 ||
    !result(s).pass ||
    !Object.hasOwn(upgrades, grant) ||
    s.grants.includes(grant)
  )
    return null
  return startLive(s.seed, s.level + 1, [...s.grants, grant], [...s.previous, result(s)], s.mode)
}
export function retry(s) {
  return startLive(s.seed, s.level, s.grants, s.previous, s.mode)
}
// The single simulation clock is stepped by the real-time and skip controls.
// Job sign-off at exactly the deadline counts. The tape never rewinds work.
export function tick(s) {
  if (!s.started || s.finished) return []
  const events = []
  s.time++
  for (const id of tickPlant(s.plant)) {
    const c = s.calls[id - 1]
    c.signed = s.time
    const good = c.limit >= s.time
    s.streak = good && !c.errors ? s.streak + 1 : 0
    s.longest = Math.max(s.streak, s.longest)
    log(s, c.title + (good ? ' signed on time.' : ' signed late.'))
    events.push(good ? 'signed' : 'late')
  }
  const due = s.calls.filter((c) => c.at === s.time)
  if (due.length) {
    if (!selected(s) || dialing(s, selected(s))) focusNext(s)
    events.push(
      due.length > 1 ? 'rush' : due[0].reply ? 'conflict' : due[0].kind === 'amend' ? 'amend' : 'arrival',
    )
  }
  // The editor needs both sheets before press time. Miss the edition and
  // both original deadlines still apply. Make it and a clerk stays to help.
  const edition = press(s)
  if (edition) {
    if (edition.ids.every((id) => s.calls[id - 1].signed !== null)) {
      edition.printed = true
      s.plant.boost[1] += 25
      log(s, 'Both notices made the paper. +75 points and 25 seconds of extra help at Command.')
      events.push('printed')
    } else if (s.time >= edition.due) {
      edition.printed = false
      log(s, 'The paper went to press. The regular deadlines still stand.')
      events.push('slipped')
    }
  }
  if (s.calls.some((c) => c.repliedAt === s.time)) events.push('reply')
  if (s.calls.some((c) => c.limit + 1 === s.time && c.signed === null)) events.push('overdue')
  if (s.time === 65) events.push('side')
  if (s.time === 155 && s.favor === null) s.favor = false
  if (s.time === 180) events.push('final')
  const hottest = Math.max(...s.plant.heat)
  if (hottest >= 80 && !s.warning) {
    events.push('warm')
    s.warning = true
  }
  if (hottest < 65) s.warning = false
  if (s.time >= length || s.calls.every((c) => c.signed !== null)) {
    s.finished = true
    events.push('end')
  }
  return events
}
export function advanceToEvent(s) {
  if (!s.started || s.finished) return []
  let events = []
  do {
    events = tick(s)
  } while (!events.length && !s.finished)
  return events
}
