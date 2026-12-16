// One sector clock. Every speed, the skip key and journal replay use step().
// The delegated desk submits the same requests and reports as the player.
import {
  begin,
  say,
  spawn,
  act,
  tickPlant,
  closeTrack,
  decision,
  canOrder,
  get,
  orders,
  open,
  booked,
  answered,
  supported,
} from './sector-model.js'
import { worldStart, prepareDay, callFromDivision, clamp, context } from './crisis-world.js'
import { standing } from './crisis-sky.js'
import { newDirector, runDetail, focus, borrow, startTime } from './director-model.js'
import { initPlant, rotate, effectiveOrder } from './continuous-plant.js'
import { wires } from './continuous-wire.js'

export const HOUR = 450,
  SHIFT = 8 * HOUR,
  DAY = 3 * SHIFT,
  END = 13 * DAY
export const assignments = {
  balanced: ['General duty', 'Keep the desks running and do light service on standby.'],
  chief: [
    'Chief’s discretion',
    'Split the detail. Between jobs the chief arranges breaks, reviews, lines and service.',
  ],
  rest: ['Stagger breaks', 'Recover fatigue throughout the room. Less time for the shop.'],
  service: ['Service standby', 'Repair the idle machine faster. The computer operator works late.'],
  phones: ['Staff the phones', 'Recover a priority line each hour. Liaison takes the strain.'],
  records: ['Review files', 'Every 90 minutes lower worry and clear one dispute. Identification works late.'],
}
export const recalls = {
  normal: 'Trouble & news',
  director: 'Director’s desk',
  urgent: 'Emergencies only',
  all: 'Every flight',
}
const pick = (s, salt, limit) => {
  let a = (s.seed ^ Math.imul(s.time + 127, 2654435761) ^ Math.imul(salt + 37, 2246822519)) >>> 0
  a = Math.imul(a ^ (a >>> 16), 0x7feb352d)
  return ((a ^ (a >>> 15)) >>> 0) % limit
}
const service = (s, i, initial = false) => {
  const w = s.world,
    lap = s.tour.cycles[i]++
  const span = 265 + pick(s, 40 + i, 150)
  const t = standing(s.seed, s.watch + lap * 3, w.pressure, w.weather, w.trust)[i]
  // Use a service number per departure. The slot address stays constant.
  if (lap) {
    const number = 10 + ((i * 13 + lap * 7 + s.seed) % 89)
    t.code = t.code.slice(0, 2) + number
    t.name = t.name.replace(/\d+$/, number)
  }
  const at = s.time - (initial ? i * 53 : 0)
  return { ...t, at, until: at + span }
}
function rotateAir(s) {
  for (let i = 0; i < 5; i++) {
    const t = s.routine[i]
    if (t.until > s.time) continue
    if (
      (s.brief === 'waiting' && s.flash.id === t.id) ||
      s.tracks.some((x) => !x.closed && x.relay?.[0] === t.id)
    )
      continue
    // Only one instance of a service code can appear on a desk.
    let fresh = service(s, i)
    while (s.routine.some((other) => other.code === fresh.code)) fresh = service(s, i)
    s.routine[i] = fresh
    s.tour.current.transits++
  }
  if (s.tracks.some((t) => t.closed && s.time - t.stamp >= 42)) {
    s.tracks = s.tracks.filter((t) => !t.closed || s.time - t.stamp < 42)
    s.reports = s.reports.filter((r) => s.tracks.some((t) => t.id === r.id))
  }
}

function plan(s) {
  prepareDay(s)
  const n = s.plan
  n.start = 0
  n.decision += s.watch * DAY + 20 * HOUR
  n.briefAt += s.watch * DAY + 20 * HOUR
  s.choice = s.brief = null
  s.flash = null
  s.plan.choices = s.plan.choices.map(([label, desc]) => [
    label,
    desc.replace(/(\d+)s\b/g, (_, v) => (s.tour.director ? Number(v) * 4 + ' min' : Number(v) * 8 + 's')),
  ])
}
function startShift(s, index) {
  const a = s.tour,
    w = s.world
  rotate(s, index % 3)
  a.shift = index
  a.order = a.orders[a.team]
  a.current = {
    index,
    at: s.time,
    order: a.order,
    transits: 0,
    calls: 0,
    good: 0,
    misses: [],
    personal: 0,
    saved: 0,
    resolved: 0,
    pages: 0,
    stalls: s.stalls,
    events: [],
  }
  s.assist = null
  s.priorityUses = 0
  s.lines = clamp(Math.max(s.lines, 2 + Number(w.trust >= 80) - Number(w.trust < 35)), 5)
  if (index) {
    say(
      s,
      'relief',
      a.teams[a.team].name +
        ' shift on duty. ' +
        open(s).length +
        (open(s).length === 1 ? ' call' : ' calls') +
        ' handed over.',
    )
    if (a.auto && a.until === index)
      page(s, 'relief', 'End of delegation', 'We’ve got the desk. Are you staying on?', true)
  }
}
function endShift(s) {
  const a = s.tour,
    r = a.current,
    w = s.world
  r.stalls = s.stalls - r.stalls
  r.trust = w.trust
  r.wear = [...w.wear]
  r.fatigue = [...w.fatigue]
  r.files = w.backlog.length
  r.inFlight = open(s).length
  r.rushed = s.priorityUses
  r.assist = s.assist
  a.history.push(r)
  if (a.team === 2) {
    s.prior.push({ day: s.watch, choice: s.choice, brief: s.brief, trust: w.trust })
    if (s.time !== END) {
      w.day = ++s.watch
      plan(s)
    }
  }
}
function page(s, kind, title, message, critical = false, id = null) {
  const a = s.tour
  if (a.recall === 'director') {
    // Bring the director back for trouble on the floor. The chief takes
    // referrals after the hospital call unless a live queue is at risk.
    if (
      kind === 'flight' &&
      s.world.serial !== 3 &&
      !(critical && s.tracks.some((t) => !t.closed && t.due - s.time <= 12))
    )
      return false
    if (kind === 'chief' && !s.plan.memory && s.plan.policy !== 'release') return false
  }
  if (kind === 'flight' && a.recall !== 'all' && a.current.flightPages >= 2) return false
  if (a.alert || !a.auto || (a.recall === 'urgent' && !critical)) return false
  a.alert = { kind, title, message, at: s.time, id, critical }
  if (kind === 'flight') a.current.flightPages = (a.current.flightPages || 0) + 1
  a.current.pages++
  if (kind !== 'wire') a.current.events.push({ at: s.time, text: title })
  say(s, '', title + ' · Director requested.')
  return true
}
function readWire(s) {
  const a = s.tour,
    w = s.world
  const item = wires[a.wire + 1]
  if (!item || item.at !== s.time) return
  a.wire++
  w.wirePressure = item.pressure
  w.worry = clamp(w.worry + item.worry)
  w.pressure = context(w)
  a.current.events.push({ at: s.time, text: item.title })
  say(s, 'wire', item.source + ' · ' + item.title)
  if (item.major) {
    page(s, 'wire', item.title, item.text)
    a.next = Math.min(a.next, s.time + 9)
    if (item.pressure >= 4) {
      for (const q of s.queue) if (q.desk === 'liaison' && !q.rush) q.left += s.plan.phoneDelay
      w.fatigue[1] = clamp(w.fatigue[1] + s.plan.phoneDelay)
      a.extras.push({ at: s.time + 16, history: null })
    }
  }
}
// Give new directors space to read a reply, then introduce overlapping
// work before the news bulletins start tying up the phones. Time is in
// eight-second ticks. Legacy journals keep their original timing.
function pace(s) {
  if (!s.tour.progressive) return { margin: 0, spacing: 100, bursts: 100 }
  if (s.watch === 0) return { margin: 24, spacing: 150, bursts: 0 }
  if (s.watch < 3) return { margin: 12, spacing: 120, bursts: 40 }
  if (s.watch < 6) return { margin: 5, spacing: 105, bursts: 80 }
  if (s.watch < 10) return { margin: 2, spacing: 100, bursts: 100 }
  if (s.watch < 12) return { margin: 0, spacing: 93, bursts: 120 }
  return { margin: 10, spacing: 120, bursts: 40 }
}
function arrivals(s) {
  const a = s.tour,
    w = s.world
  if (s.time >= END - 65) return
  const extra = a.extras.findIndex((x) => x.at <= s.time)
  if (a.next > s.time && extra < 0) return
  // Reserve a stable slot for the lifetime of each mark.
  let slot = 0
  while (s.tracks.some((t) => t.slot === slot)) slot++
  const firstDay = a.progressive && s.watch === 0
  if (slot >= 9 || open(s).length >= (firstDay ? 1 : 4)) return
  const { margin, spacing, bursts } = pace(s)
  const regular = extra < 0
  const surprise = regular ? null : a.extras.splice(extra, 1)[0]
  const historyIndex = w.backlog.findIndex((h) => h.ready <= s.time)
  const history = regular
    ? historyIndex === -1
      ? null
      : w.backlog.splice(historyIndex, 1)[0]
    : surprise.history
  const span =
    s.time < 60
      ? 46
      : Math.max(26, 48 - 3 * w.pressure - (w.weather === 'fog' ? 4 : 0) - Number(!regular) * 3)
  const item = {
    at: s.time,
    due: s.time + span,
    slot,
    history,
    origin: !history ? 'new' : regular ? 'amend' : 'return',
  }
  s.deck = [item]
  spawn(s)
  s.deck = []
  const track = s.tracks.at(-1)
  track.serial = w.serial
  if (firstDay && w.serial === 3) track.after = 'The doctor will meet Mercy Six on arrival.'
  track.due = firstDay && w.serial <= 3 ? s.time + 90 : track.due + margin
  const names = a.teams[a.team].names
  for (const field of ['lead', 'liaison', 'idDesk', 'after'])
    track[field] = track[field].replace(/Evelyn|Mae|Ray/g, (m) => names[['Evelyn', 'Mae', 'Ray'].indexOf(m)])
  // The computer room cannot sign a disputed story for the director.
  const crowded = open(s).length > 1
  track.refer =
    w.serial === 3 ||
    (!firstDay &&
      track.proof === 'both' &&
      (crowded || pick(s, 9, 100) < (Math.max(...w.fatigue) > 77 ? 19 : 5)))
  track.risk = pick(s, 11, 100)
  if (regular) {
    const gap = [550, 325, 370][a.team] - w.pressure * 37 - (w.weather === 'clear' ? 0 : 26)
    a.next = s.time + Math.max(75, Math.floor((gap * (60 + pick(s, 3, 81)) * spacing) / 10000))
    const chance = 3 + w.pressure * 2 + Math.floor(w.worry / 18)
    // Leave room for the hospital call. Put the next opportunity to
    // relieve a clerk just after the first two jobs reach the duty board.
    if (firstDay && w.serial === 3) a.next = s.time + 105
    else if (firstDay && w.serial === 4) a.next = Math.max(s.time + 90, startTime(0) + 40)
    else if (w.serial < 4) a.next = [0, 19, 42, 46][w.serial]
    else if (pick(s, 5, 100) * 100 < chance * bursts)
      a.extras.push({ at: s.time + 6 + pick(s, 6, 10), history: null })
  }
  if (a.auto && (a.recall === 'all' || track.refer)) {
    if (track.refer && !booked(s, track, 'idDesk')) act(s, 'ask', track.id, 'idDesk')
    track.paged = page(
      s,
      'flight',
      track.id + ' · ' + track.name,
      track.refer ? 'I’ve asked Identification. ' + track.lead : track.lead,
      track.refer && (crowded || w.serial === 3 || track.answer === 'help'),
      track.id,
    )
  }
}
export function continuous(seed = 0, edition = true) {
  return startTour(seed, edition ? 'dc02-312-3' : 'dc02-312-1')
}
function startTour(seed, version) {
  const s = begin(seed)
  const w = (s.world = worldStart())
  s.deck = []
  s.heat = [...w.heat]
  s.tour = {
    shift: 0,
    wire: -1,
    cycles: [0, 0, 0, 0, 0],
    auto: false,
    until: 39,
    recall: 'normal',
    orders: ['balanced', 'balanced', 'balanced'],
    history: [],
    extras: [],
    next: 0,
    alert: null,
    staffCheck: 0,
    plantCheck: 0,
    passed: 0,
  }
  if (version !== 'dc02-312-1') s.tour.director = newDirector()
  if (version === 'dc02-312-3') s.tour.progressive = true
  initPlant(s)
  startShift(s, 0)
  readWire(s)
  plan(s)
  s.routine = Array.from({ length: 5 }, (_, i) => service(s, i, true))
  arrivals(s)
  return { seed, s }
}

// The shift chief can schedule the two desks, use a relay or spend a line.
// The same clock still runs for the other calls while the crew deliberates.
function delegated(s) {
  const a = s.tour,
    w = s.world
  const tasks = open(s).sort((l, r) => l.due - r.due)
  if (!s.switching && s.heat[s.duty] >= 75 && s.heat[1 - s.duty] < 60) act(s, 'swap')
  if (!s.moving && s.penalty !== 'spare' && s.time % 6 === 0 && s.time >= (a.staffUntil ?? 0)) {
    const spare =
      s.heat[s.duty] > 58 ? 'plant' : s.queue.some((q) => q.desk === 'liaison') ? 'liaison' : 'idDesk'
    if (s.spare !== spare) act(s, 'crew', spare)
  }
  for (const t of tasks) {
    const age = s.time - t.at,
      left = t.due - s.time
    if (
      !t.paged &&
      left <= 12 &&
      !supported(t) &&
      page(
        s,
        'flight',
        t.id + ' · Time running out',
        'They’re still holding. Can you get an answer any quicker?',
        tasks.length > 1,
        t.id,
      )
    ) {
      t.paged = true
      return
    }
    const fatigue = Math.max(...w.fatigue.slice(0, 2))
    const delay = 2 + Math.floor(fatigue / 26) + Number(effectiveOrder(s) === 'rest')
    if (age < delay) continue
    const both = t.proof === 'both'
    for (const d of both ? ['idDesk', 'liaison'] : [t.proof]) {
      if (answered(t, d)) continue
      const q = booked(s, t, d)
      if (q) {
        if (!q.rush && s.lines && left <= 12) act(s, 'rush', t.id, d)
        continue
      }
      if (d === 'liaison' && t.relay) act(s, 'relay', t.id, t.relay[0])
      else act(s, 'ask', t.id, d)
    }
    if (!supported(t)) continue
    if (s.time - Math.max(...Object.values(t.replies)) < delay + (t.refer ? 5 : 0)) continue
    // Uncertain calls can go wrong, especially if a page was passed back.
    const risk =
      (t.refer ? 55 : 0) +
      Math.max(0, Math.floor((fatigue - 55) / 3)) +
      (tasks.length - 1) * 4 +
      w.pressure -
      Math.floor((w.skill[0] + w.skill[1]) / 12)
    const uncertain = !(a.progressive && s.watch === 0) && t.risk < risk
    const order = uncertain ? (t.answer === 'unknown' ? 'known' : 'unknown') : t.answer
    act(s, 'file', t.id, order)
  }
  if (decision(s) && s.time - s.plan.decision >= 4) {
    const policy = s.plan.policy
    const yes =
      policy === 'records'
        ? w.backlog.some((h) => h.kind === 'review')
        : policy === 'shop'
          ? Math.max(...w.wear) > 26
          : policy === 'phones'
            ? s.lines > 0
            : policy === 'loan'
              ? tasks.length < 2
              : true
    act(s, 'choose', yes ? 0 : 1)
  }
  if (s.brief === 'waiting' && s.time - s.plan.briefAt >= 7) act(s, 'show', s.flash.id)
}
function division(s) {
  const n = s.plan
  if (s.time === n.decision) {
    say(s, 'chief', n.titleCall + ' · Director wanted.')
    if (!s.tour.director || n.policy !== 'records' || s.world.backlog.some((f) => f.kind === 'review'))
      page(s, 'chief', n.titleCall, n.call)
  }
  if (s.time === n.decision + 24 && s.choice === null) {
    s.world.worry = clamp(s.world.worry + 6)
    say(s, '', 'The chief went ahead without you. Public worry rose.')
  }
  if (s.time === n.briefAt) {
    const p = s.routine[pick(s, 18, 5)]
    s.flash = {
      ...p,
      due: s.time + 32,
      text: 'They’re asking about a flight upstairs. Can you get me the name?',
      result: 'The next office copied ' + p.code + '.',
    }
    callFromDivision(s)
    s.brief = 'waiting'
    say(s, 'bulletin', 'Command wants ' + p.name + ' · ' + p.code + '.')
    if (s.flash.aid === 'crew' && Math.max(...s.world.fatigue) >= 85)
      page(s, 'flash', 'Relief on a flight', s.flash.text)
  }
  if (s.brief === 'waiting' && s.time === s.flash.due) {
    s.brief = 'missed'
    s.world.trust = clamp(s.world.trust - 3)
    say(s, 'wrong', 'The briefing broke up. Trust down three.')
  }
}
function monitor(s) {
  const a = s.tour,
    w = s.world
  if (!a.auto || a.alert) return
  const r = a.current
  if (r.misses.length >= 2 && !r.reviewed) {
    const ids = r.misses
      .slice(-2)
      .map((m) => m.id)
      .join(' and ')
    r.reviewed = page(
      s,
      'review',
      'Two reports disputed',
      'They sent back ' + ids + '. Can I put somebody on the files?',
      true,
    )
    if (r.reviewed) return
  }
  const worst = Math.max(...w.wear)
  if (
    s.time >= a.plantCheck &&
    ((worst >= 65 && effectiveOrder(s) !== 'service') || Math.min(...s.heat) >= 80)
  ) {
    const b = w.wear.indexOf(worst)
    if (
      page(
        s,
        'plant',
        'Shop needs time',
        'I need some time on ' +
          'AB'[b] +
          '. ' +
          (b === s.duty ? 'Can you give me the other machine?' : 'Can I get the shop crew on it?'),
        worst >= 85 || Math.min(...s.heat) >= 80,
      )
    )
      a.plantCheck = s.time + SHIFT * 2
  }
  const tired = Math.max(...w.fatigue)
  if (s.time >= a.staffCheck && tired >= 75 && effectiveOrder(s) !== 'rest') {
    const name = a.teams[a.team].names[w.fatigue.indexOf(tired)]
    if (
      page(
        s,
        'crew',
        name + ' needs relief',
        `Can you get somebody to sit in for ${name}? Just long enough for a break.`,
        tired >= 90,
      )
    )
      a.staffCheck = s.time + SHIFT
  }
}
function step(s) {
  const a = s.tour,
    w = s.world
  s.time++
  tickPlant(s)
  if (s.time % SHIFT === 0) {
    endShift(s)
    if (s.time === END) {
      s.done = true
      a.auto = false
      say(s, 'farewell', 'Midnight. Your thirteen days are over.')
      return
    }
    startShift(s, s.time / SHIFT)
  }
  if (s.time % (4 * HOUR) === 0 && pick(s, 13, 100) < 67) {
    const weather = ['clear', 'clear', 'rain', 'wind', 'fog'][pick(s, 14, 5)]
    if (weather !== w.weather)
      say(s, '', 'Weather desk · ' + (weather === 'clear' ? 'Clearing skies.' : weather + ' moving in.'))
    w.weather = weather
  }
  readWire(s)
  w.pressure = context(w)
  rotateAir(s)
  if (a.director) runDetail(s, page, say)
  arrivals(s)
  for (const t of s.tracks) {
    if (t.closed) continue
    if (t.due <= s.time) closeTrack(s, t, null)
    else if (t.due - s.time === 10) say(s, 'clock', t.id + ' · Only 80 seconds left.')
  }
  division(s)
  monitor(s)
  if (a.auto && !a.alert) delegated(s)
  // Only the live console log is a rolling window. The duty book lasts
  // through all 39 shifts and the save retains the complete input journal.
  if (s.activity.length > 140) s.activity.splice(0, s.activity.length - 100)
}

// stop=true pauses compressed manual time at the next console event.
// A delegated watch always stops on a page, even across a very large step.
export function elapse(s, ticks, stop = false, stopAtResult = false) {
  s.events = []
  const book = stopAtResult && s.tour.progressive && s.tour.director
  const recorded = book && book.history.length
  for (let i = 0; i < ticks && !s.done && !s.tour.alert; i++) {
    step(s)
    // Reading the outcome is a presentation stop. Replaying the journal
    // continues on exactly the same clock without synthesizing a recall.
    if (book && book.history.length !== recorded && !book.active) break
    if (!s.tour.auto && stop && s.events.length) break
    if (s.events.length > 24) s.events.splice(0, s.events.length - 10)
  }
}
export function totals(s) {
  const a = s.tour
  return (s.done ? a.history : [...a.history, a.current]).reduce(
    (r, h) => ({ calls: r.calls + h.calls, good: r.good + h.good }),
    { calls: 0, good: 0 },
  )
}
function answeredPage(s) {
  const d = s.tour.director
  if (!d) return
  d.seen = s.time
  d.last = { ...totals(s), trust: s.world.trust }
}
// The chief checks the first three slips before they go upstairs. A
// correction doesn't consume the evidence, settle a case or earn credit.
function returnSlip(s, t, order) {
  if (!canOrder(t) || !Object.hasOwn(orders, order) || t.serial > 3 || t.correction) return false
  if (!supported(t)) {
    t.correctionDesk = t.proof !== 'liaison' && !answered(t, 'idDesk') ? 'idDesk' : 'liaison'
    t.correction =
      t.correctionDesk === 'idDesk'
        ? 'Hold that. Get Identification’s copy first.'
        : 'Hold that. We still need the word from Liaison.'
  } else {
    if (order === t.answer) return false
    t.correction = [
      'Read that back. The dispatcher signed the change to 42.',
      'His clerk canceled the charter. Nobody else claims it.',
      'That’s Ames all right. What did he ask us to have waiting?',
    ][t.serial - 1]
  }
  t.due = Math.max(t.due, s.time + 45)
  say(s, '', t.id + ' · ' + t.correction)
  return true
}
function control(s, kind, id, d) {
  const a = s.tour
  if (s.done) return false
  if (kind === 'focus') return focus(s, id)
  if (kind === 'borrow') return borrow(s, id, say)
  if (kind === 'rule') {
    if (!a.director || a.alert?.kind !== 'chief') return false
    a.auto = false
    const ok = act(s, 'choose', id)
    a.auto = true
    if (ok) {
      answeredPage(s)
      a.alert = null
    }
    return ok
  }
  if (kind === 'take') {
    if (!a.auto) return false
    if (a.alert) answeredPage(s)
    a.alert = null
    a.rejoin = true
    a.auto = false
    say(s, '', 'You have the console. Calls in progress stay on the board.')
    return true
  }
  if (kind === 'delegate') {
    if (a.alert || !['watch', 'continuous'].includes(id)) return false
    a.auto = true
    a.rejoin = false
    a.until = id === 'watch' ? a.shift + 1 : 39
    say(s, '', a.teams[a.team].name + ' shift has the console. Orders · ' + assignments[a.order][0] + '.')
    return true
  }
  if (kind === 'release') {
    if (!a.alert) return false
    if (a.alert.kind === 'relief') a.until = a.shift + 1
    answeredPage(s)
    a.alert = null
    a.passed++
    say(
      s,
      '',
      a.director?.active
        ? 'Relief assigned. You can change orders from Jobs.'
        : 'The shift chief is handling it.',
    )
    return true
  }
  if (kind === 'assign') {
    if (d === 'chief' && !a.director) return false
    if (!Number.isInteger(id) || id < 0 || id > 2 || !Object.hasOwn(assignments, d)) return false
    if (a.orders[id] !== d)
      a.current.events.push({
        at: s.time,
        text: a.teams[id].name + ' shift ordered to ' + assignments[d][0].toLowerCase() + '.',
      })
    a.orders[id] = d
    if (a.team === id) {
      a.order = d
      a.current.order = d
    }
    say(s, '', a.teams[id].name + ' orders · ' + assignments[d][0] + '.')
    return true
  }
  if (kind === 'recall') {
    if (!Object.hasOwn(recalls, id) || (!a.director && id === 'director')) return false
    a.recall = id
    return true
  }
  if (a.alert) return false
  if (!['ask', 'rush', 'relay', 'file', 'read', 'crew', 'show', 'swap', 'assist', 'choose'].includes(kind))
    return false
  if (a.auto && !['read', 'swap', 'assist', 'choose', 'show', 'crew'].includes(kind)) return false
  if (a.progressive && kind === 'file' && returnSlip(s, get(s, id), d)) return true
  const ok = act(s, kind, id, d)
  if (ok && a.auto && kind === 'crew') {
    a.staffUntil = Math.min(s.time + HOUR, (a.shift + 1) * SHIFT)
    say(s, '', 'The chief will keep your relief assignment for an hour or until handover.')
  }
  return ok
}
export function instruct(s, ...command) {
  const sizes = {
    focus: 2,
    borrow: 2,
    rule: 2,
    assign: 3,
    delegate: 2,
    recall: 2,
    take: 1,
    release: 1,
    ask: 3,
    rush: 3,
    relay: 3,
    file: 3,
    read: 2,
    crew: 2,
    show: 2,
    swap: 1,
    assist: 2,
    choose: 2,
  }
  if (
    s.tape.length >= 65536 ||
    sizes[command[0]] !== command.length ||
    command.some((v) => typeof v !== 'string' && !Number.isInteger(v))
  )
    return false
  s.events = []
  if (!control(s, ...command)) return false
  s.tape.push([s.time, ...command])
  return true
}
export function snapshot({ s }) {
  return JSON.stringify({
    version: s.tour.progressive ? 'dc02-312-3' : s.tour.director ? 'dc02-312-2' : 'dc02-312-1',
    seed: s.seed,
    time: s.time,
    tape: s.tape,
  })
}
export function recover(data) {
  const { version, seed, time, tape } = JSON.parse(data)
  if (
    !['dc02-312-1', 'dc02-312-2', 'dc02-312-3'].includes(version) ||
    seed !== seed >>> 0 ||
    !Number.isInteger(time) ||
    time < 0 ||
    time > END ||
    !Array.isArray(tape) ||
    tape.length > 65536
  )
    throw Error('Invalid tour')
  const run = startTour(seed, version),
    s = run.s
  for (const [at, ...cmd] of tape) {
    if (
      !Number.isInteger(at) ||
      at < s.time ||
      at > time ||
      cmd.length > 3 ||
      cmd.some((v) => typeof v !== 'string' && !Number.isInteger(v))
    )
      throw Error('Invalid order')
    elapse(s, at - s.time)
    if (s.time !== at || !instruct(s, ...cmd)) throw Error('Unknown order')
  }
  elapse(s, time - s.time)
  if (s.time !== time) throw Error('Missing recall')
  return run
}
