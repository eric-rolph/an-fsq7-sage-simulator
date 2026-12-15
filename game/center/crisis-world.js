import { recordCase, concentrated } from './director-model.js'
import { calendar } from './crisis-calendar.js'
import { standing } from './crisis-sky.js'
import { flight } from './crisis-flights.js'

export const crewNames = ['Evelyn', 'Mae', 'Ray']
export const priorities = ['Rest the crew', 'Service the machines', 'Clear the files', 'Staff the phones']
export const clamp = (n, max = 100) => Math.max(0, Math.min(max, n))
export const morale = (w) => Math.round(100 - w.fatigue.reduce((a, b) => a + b, 0) / 3)
export const worldStart = () => ({
  day: 0,
  weather: 'clear',
  pressure: 0,
  worry: 0,
  trust: 64,
  fatigue: [9, 12, 16],
  skill: [0, 0, 0],
  wear: [14, 6],
  heat: [22, 4],
  duty: 0,
  spare: 'idDesk',
  favors: 1,
  backlog: [],
  serial: 0,
  saved: 0,
  handoffs: 0,
  cleared: 0,
  missed: 0,
  overtime: 0,
  stalls: 0,
  carry: '',
  reserve: 0,
})

// Independent random streams keep an unrelated button press from re-dealing
// the weather. The input seed and the director's decisions reproduce the night.
function dice(seed, day, channel, count) {
  let x = (seed ^ Math.imul(day + 1, 0x6d2b79f5) ^ Math.imul(channel + 61, 0x9e3779b1)) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return ((x ^ (x >>> 16)) >>> 0) % count
}

export function context(w) {
  const pressure = w.wirePressure ?? calendar(w.day).basePressure
  return clamp(
    pressure + (w.worry >= 45 ? 1 : 0) - (w.trust >= 87 && w.worry < 15 && pressure > 1 ? 1 : 0),
    5,
  )
}
export const load = (s) =>
  clamp(
    s.world.pressure * 9 +
      s.queue.length * 11 +
      s.tracks.filter((t) => !t.closed).length * 5 +
      s.world.backlog.length * 4 +
      Math.floor(s.world.worry / 5),
  )

const first = {
  name: 'Atlantic 42',
  lead: 'The terminal says it’s the Boston mail flight. Evelyn has the late amendment at Identification.',
  idDesk: 'Atlantic 42, signed by the dispatcher. Boston mail and a cabin full of empty bags.',
  liaison: 'The clerk heard a different number. He says Evelyn has the signed entry.',
  answer: 'known',
  proof: 'idDesk',
  after: 'A clerk called from the field. The Christmas catalogs made it after all.',
}
const second = {
  name: 'Charter group',
  lead: 'An officer insists the charter is his. His clerk is holding on the telephone. Ask Liaison.',
  idDesk: 'Only a pencilled entry. We need to hear from the officer’s clerk.',
  liaison: 'His party took the train. The other offices have checked too. Nobody claims this group.',
  answer: 'unknown',
  proof: 'liaison',
  after: 'Mae left the file open. She thinks another call may come in tomorrow.',
}
function ambulance(s) {
  const witness = s.routine[0]
  return {
    name: 'Mercy 6',
    lead: 'Two hospital flights. One needs an ambulance. Get the crew list and the pilot’s message.',
    idDesk: 'Captain Ames has Mercy 6. Captain Cole is flying the other plane. Who made the call?',
    liaison: '“Ames speaking. The boy’s breathing is getting worse. Have a doctor waiting for us.”',
    answer: 'help',
    proof: 'both',
    relay: [witness.id, witness.code],
    after: 'The driver called back from the hospital. The boy is asking for his baseball glove.',
  }
}
function idFor(serial) {
  return 'ACDEFGHJKLMNPQRSTUVWXY'[serial % 22] + String((serial * 37 + 17) % 100).padStart(2, '0')
}

function makeSlot(s, at, origin = 'new', history = null) {
  const w = s.world
  const window = s.watch === 0 ? 46 : Math.max(23, 43 - w.pressure * 3 - (w.weather === 'fog' ? 3 : 0))
  return { at, due: at + window, origin, history }
}
function append(s, slot) {
  if (s.deck.length >= 9) return false
  s.deck.push(slot)
  return true
}

// A file is attached to a later flight or a callback, never left suspended in
// midair overnight. A new appearance has its own identity and deadline.
function reopened(h, seed, day, serial) {
  const reason =
    h.kind === 'review'
      ? 'The chief returned the disputed entry.'
      : 'The other office called about the open name.'
  const lead = `${h.id} · ${reason} The name has come up again.`
  const variant = dice(seed, day, serial + 25, 4)
  const name = h.name
  if (variant === 0)
    return {
      name,
      lead,
      proof: 'liaison',
      answer: 'handoff',
      idDesk: 'I found a second office on the old file. We need its chief on the line.',
      liaison: '“I have your old entry and today’s flight. My watch accepts both. You can close the folder.”',
      after: `The other watch signed for ${h.id}. Two nights of carbon copies went into one envelope.`,
    }
  if (variant === 1)
    return {
      name,
      lead,
      proof: 'both',
      answer: 'known',
      idDesk: 'Captain Davis signed for this flight. Captain Clark signed for the other. Who called?',
      liaison: '“Davis here. Sorry it took so long to call you back.” We still need the captain’s list.',
      after: `Captain Davis put his name to ${h.id}. Evelyn finally took the clip off the folder.`,
    }
  if (variant === 2 && !h.tries)
    return {
      name,
      lead,
      proof: 'idDesk',
      answer: 'unknown',
      idDesk: 'I’ve checked the amended list. The only claim was withdrawn. Still no name we can sign.',
      liaison: 'The field sent a new register overnight. Has Identification checked it?',
      after: `The new register left ${h.id} unanswered. The chief ordered one more review.`,
    }
  return {
    name,
    lead,
    proof: 'idDesk',
    answer: 'known',
    idDesk: `The signed amendment confirms ${name}. Both clerks initialled it. We can put the name back.`,
    liaison: 'I remember the name. I can’t swear to it. Look at the new amendment.',
    after: `The next crew got a signed name for ${h.id} at last.`,
  }
}

function returnFlight(h) {
  return {
    name: h.name,
    lead: `The dispatcher on ${h.id} is back. The return crew wants to talk to the other sector.`,
    idDesk: 'Both our names are on the sheet. Ask the other chief who has agreed to take them.',
    liaison: '“I remember this crew. We have the return leg now. You can let them go.”',
    proof: 'liaison',
    answer: 'handoff',
    after: `The return crew asked to thank the operator who worked ${h.id}.`,
  }
}

// Generate only when the mark enters the picture. Earlier decisions can
// change the characters, number and spacing of later calls in the same watch.
export function materialize(s, slot) {
  const w = s.world,
    day = s.watch,
    serial = w.serial++
  const history = slot.history
  const story = history
    ? slot.origin === 'return'
      ? returnFlight(history)
      : reopened(history, s.seed, day, serial)
    : serial === 0
      ? first
      : serial === 1
        ? second
        : serial === 2
          ? ambulance(s)
          : flight({
              seed: s.seed,
              day,
              serial,
              pressure: w.pressure,
              weather: w.weather,
              trust: w.trust,
              load: load(s),
              routine: s.routine,
            })
  Object.assign(slot, story, { id: idFor(serial) })
  if (slot.held) slot.lead = 'Delayed on the day shift. ' + slot.lead
  if (history?.day === day) slot.sourceId = history.id
  if (story.proof === 'both') slot.due += 6
  if (w.pressure > s.plan.initialPressure) slot.due -= 2
  if (story.answer === 'help') slot.due -= day === 0 && (!s.tour || serial === 2) ? 23 : 3
}

export function prepareDay(s) {
  const w = s.world,
    day = s.watch
  const n = (s.plan = { ...calendar(day), initialPressure: w.pressure })
  n.choices = n.choices.map(([name, detail]) => [name, detail])
  n.loanTime = 24
  n.phoneDelay = 5
  n.breakTime = 19
  // Copy the choices above because these promises belong to one campaign.
  if (day === 6) {
    if (s.prior[0].choice === 0) {
      n.memory =
        'The passenger office remembers the line you lent them on the 16th. They’re taking family calls and easing the delay on Mae’s board.'
      n.phoneDelay = 2
    } else
      n.memory =
        'The passenger office never got a line on the 16th. Since the speech, every family in Boston seems to have it.'
  }
  if (day === 8) {
    if (s.prior[2].choice === 0) {
      n.memory =
        'The chief you helped on the 18th found a replacement. He only needs your spare for half the usual time.'
      n.loanTime = 12
      n.choices[0][1] = 'Your spare leaves for 12s. Gain a favor and 3 trust.'
    } else
      n.memory =
        'You couldn’t spare anyone on the 18th. With the quarantine in force, the other sector needs someone at the desk.'
  }
  if (day === 11) {
    if (s.prior[5].choice === 0) {
      n.memory =
        'One of the clerks Mae trained on Sunday has come in on her day off. “I know this board. Let me take her seat.”'
      n.breakTime = 6
      n.choices[0][1] = 'Her trainee takes over. Liaison slows for 6s. Mae recovers 22 fatigue.'
    } else n.memory = 'The Sunday trainees missed their lesson. Nobody on relief has learned Mae’s board yet.'
  }
}

export function openDay(s, world) {
  const w = (s.world = world),
    day = s.watch
  w.pressure = context(w)
  prepareDay(s)
  const n = s.plan
  s.routine = standing(s.seed, day, w.pressure, w.weather, w.trust)
  const count =
    day === 0 ? 4 : 4 + Math.floor((w.pressure + 1) / 2) + Number(w.weather === 'fog' || w.worry >= 50)
  const total = Math.min(8, count + Number(w.backlog.length > 0 && count < 6))
  const last = 73 + w.pressure * 5 + dice(s.seed, day, 5, 9)
  const pace = Math.floor(last / (total - 1))
  s.deck = []
  // Clear weather spreads traffic out. Bad weather and a tense news cycle
  // release groups together, leaving a pause before the next group.
  const bunch = 1 + dice(s.seed, day, 7, total - 2)
  for (let i = 0; i < total; i++) {
    let at = i === 0 ? 0 : i === total - 1 ? last : i * pace + dice(s.seed, day, i + 9, 7) - 3
    if (i === bunch && day > 0 && (w.weather !== 'clear' || w.pressure > 1)) at = s.deck.at(-1).at + 4
    if (i && day === 0) at = [0, 19, 42, 46][i]
    const item = i === 0 || (i === 3 && w.backlog.length >= 2) ? w.backlog.shift() : null
    append(s, makeSlot(s, at, item ? 'amend' : 'new', item))
  }
  const held = w.off?.waiting ?? 0
  if (held > 0) {
    const slot = s.deck.find((t) => !t.history)
    slot.held = held
    slot.due -= Math.min(5, held)
    if (held >= 6 && s.deck.length < 8) append(s, makeSlot(s, last + 8))
  }
  s.opening = structuredClone(w)
  s.opening.backlog = s.deck
    .filter((t) => t.history)
    .map((t) => t.history)
    .concat(w.backlog)
  s.extra = false
  s.lines = clamp(2 + w.reserve + Number(w.trust >= 80) - Number(w.trust < 35), 5)
  w.reserve = 0
  s.duty = w.duty
  s.heat = [...w.heat]
  s.spare = w.spare
  s.hours = [0, 0]
  s.assist = null
  s.priorityUses = 0
  s.spill = false
  s.warned = false
  const pick = s.routine[dice(s.seed, day, 21, 5)]
  const contextText =
    w.pressure >= 4
      ? 'The wire services have confused this flight with a government party. Settle it before the evening edition.'
      : w.weather !== 'clear'
        ? 'The weather desk has two different passenger lists. Point out the service the terminal means.'
        : 'The next sector wants to check a name before taking the night traffic. Show them the right flight.'
  s.flash = {
    ...pick,
    due: n.briefAt + 25,
    text: contextText,
    result: 'The next office copied ' + pick.code + '.',
  }
}

export function jobCost(s, d) {
  const w = s.world,
    i = d === 'idDesk' ? 0 : 1
  return Math.max(
    0,
    w.pressure +
      (concentrated(s) ? 8 : 0) +
      (w.weather === 'fog' ? 2 : 0) +
      Math.floor(w.fatigue[i] / 20) * 2 -
      Math.floor(w.skill[i] / 12) +
      (i === 0 ? Math.floor(w.wear[s.duty] / 30) * 2 : 0),
  )
}
export function effort(s, d, rush) {
  const w = s.world,
    i = d === 'idDesk' ? 0 : 1
  w.fatigue[i] = clamp(w.fatigue[i] + (rush ? 4 : 3))
  if (rush) s.priorityUses++
}

export function runRoom(s, b, busy, staffed, forecast, say) {
  const w = s.world
  s.hours[b]++
  if (!forecast && !s.warned && Math.max(...w.fatigue) >= 70) {
    const index = w.fatigue.indexOf(Math.max(...w.fatigue))
    s.warned = true
    say(
      s,
      index === 0 ? 'exhausted' : '',
      crewNames[index] + ' is exhausted. Check Center for relief or arrange rest tonight.',
    )
  }
  if (s.hours[b] % 10 === 0) w.wear[b] = clamp(w.wear[b] + 1 + Number(busy && !staffed))
  if (s.time % 15 === 0) {
    const i = staffed ? 2 : s.spare === 'idDesk' ? 0 : 1
    w.fatigue[i] = clamp(w.fatigue[i] - 1)
    w.fatigue[2] = clamp(w.fatigue[2] + (s.heat[b] >= 75 ? 3 : 1))
    if (staffed) w.wear[b] = clamp(w.wear[b] - 1)
  }
  if (!forecast && w.wear[b] === 70 && s.hours[b] % 10 === 0)
    say(s, 'worn', 'Computer ' + 'AB'[b] + ' is worn. It now runs hotter.')
  const heat = w.wear[b] >= 70 ? Number(s.time % 2 === 0) : w.wear[b] >= 42 ? Number(s.time % 4 === 0) : 0
  return heat + Number(w.fatigue[2] >= 70 && s.time % 3 === 0)
}
export function changeTime(s) {
  return 4 + Math.floor(s.world.fatigue[2] / 40) + Math.floor(s.world.wear[1 - s.duty] / 45)
}

function addArrival(s, say, history = null) {
  if (s.tour) {
    if (s.tour.extras.length >= 3) return false
    s.tour.extras.push({ at: s.time + (history ? 180 : 11), history })
    say(
      s,
      'wire',
      history
        ? history.name + ' will call back on the return leg.'
        : 'The next office passed us an extra flight.',
    )
    return true
  }
  if (s.spill || s.time > 100 || s.deck.length >= 9) return false
  const at = Math.max(s.time + 10, Math.min(116, s.deck.at(-1).at + 6))
  s.spill = append(s, makeSlot(s, at, history ? 'return' : 'new', history))
  if (s.spill)
    say(
      s,
      'wire',
      history
        ? history.name + ' is coming back on a return leg.'
        : 'The next office passed us an extra flight.',
    )
  return s.spill
}

export function report(s, t, right, say) {
  const w = s.world
  const h = {
    name: t.name,
    id: t.id,
    day: s.watch,
    kind: right ? 'unknown' : 'review',
    tries: (t.history?.tries ?? -1) + 1,
  }
  if (s.tour) {
    const r = s.tour.current
    recordCase(s, t, right, say)
    r.calls++
    if (!s.tour.auto) r.personal++
    if (right) r.good++
    else r.misses.push({ at: s.time, name: t.name, id: t.id })
    if (t.filed === 'help' && right) r.saved++
    if (t.history && right && t.filed !== 'unknown') r.resolved++
    r.latest = { at: s.time, name: t.name, id: t.id, right, order: t.filed, after: t.after }
    if (!s.tour.auto || t.paged || !right || t.filed === 'help' || t.history || t.filed === 'unknown')
      r.events.push({
        at: s.time,
        text:
          t.id +
          (t.history ? ' ← ' + t.history.id : '') +
          ' · ' +
          t.name +
          ' · ' +
          (right ? t.after : 'Report disputed. Review requested.'),
      })
    if (s.tour.auto) t.by = s.tour.teams[s.tour.team].name
    t.actor = s.tour.auto ? 'crew' : 'director'
  }
  w.trust = clamp(
    w.trust + (right ? (!s.tour || s.tour.current.good % (s.tour.director ? 10 : 7) === 0 ? 1 : 0) : -7),
  )
  w.worry = clamp(w.worry + (right ? (s.tour ? -1 : -2) : 9))
  for (const [i, d] of ['idDesk', 'liaison'].entries())
    if (Object.hasOwn(t.replies, d) && right) w.skill[i] = clamp(w.skill[i] + 1, 36)
  if (t.history && t.origin === 'amend' && right && t.filed !== 'unknown') w.cleared++
  if (!right || t.filed === 'unknown') {
    if (!right) w.missed++
    if (s.tour) h.ready = s.time + 480
    if (w.backlog.length < (s.tour ? 12 : 8)) w.backlog.push(h)
    else w.worry = clamp(w.worry + 4)
  }
  if (right && t.filed === 'help') w.saved++
  if (right && t.filed === 'handoff' && ++w.handoffs % 3 === 0) w.favors = clamp(w.favors + 1, 3)
  w.pressure = context(w)
  if (!right && w.worry >= 35 && (!s.tour || s.tour.current.misses.length === 1)) addArrival(s, say)
  if (
    right &&
    !t.history &&
    t.filed === 'known' &&
    (s.tour ? s.tour.current.calls % 3 === 0 : s.time < 58) &&
    s.watch > 0 &&
    dice(s.seed, s.watch, w.serial + 50, 3) === 0
  )
    addArrival(s, say, h)
}

function clear(w, n) {
  // The duty clerk can work disputed paperwork, but cannot make a genuinely
  // unknown identity disappear. Those require a later on-air callback.
  w.backlog = w.backlog.filter((f) => {
    if (f.kind === 'unknown' || n <= 0) return true
    w.cleared++
    n--
    return false
  })
}
function fatigue(w, i, delta) {
  w.fatigue[i] = clamp(w.fatigue[i] + delta)
}
function repair(w, n) {
  const i = Number(w.wear[1] > w.wear[0])
  w.wear[i] = clamp(w.wear[i] - n)
}
function penalty(s, d, n) {
  s.penalty = d
  s.until = s.time + n * (s.tour?.director ? 30 : 1)
}

export function choiceDetail(s, id) {
  if (s.plan.policy !== 'records' || id !== 0) return s.plan.choices[id][1]
  const count = Math.min(2, s.world.backlog.filter((f) => f.kind === 'review').length)
  return (
    (count
      ? 'Close ' + count + ' disputed file' + (count === 1 ? '' : 's') + '.'
      : 'No disputed files. Free one priority line instead.') + ' Evelyn takes 14 fatigue.'
  )
}

export function policy(s, id, say) {
  const detail = choiceDetail(s, id)
  const w = s.world
  const yes = id === 0
  switch (s.plan.policy) {
    case 'phones':
      if (yes) {
        if (!s.lines) return false
        s.lines--
        w.trust = clamp(w.trust + 6)
        w.worry = clamp(w.worry - 15)
      } else {
        w.worry = clamp(w.worry + 14)
        if (w.worry >= 18) addArrival(s, say)
      }
      break
    case 'records':
      if (yes) {
        if (w.backlog.some((f) => f.kind === 'review')) clear(w, 2)
        else s.lines++
      }
      fatigue(w, 0, yes ? 14 : -8)
      break
    case 'loan':
      if (yes) {
        penalty(s, 'spare', s.plan.loanTime)
        w.favors = clamp(w.favors + 1, 3)
        w.trust = clamp(w.trust + 3)
      } else addArrival(s, say)
      break
    case 'desk':
      if (yes) {
        penalty(s, 'idDesk', 23)
        s.lines++
        w.trust = clamp(w.trust + 4)
      } else fatigue(w, 1, 7)
      break
    case 'shop':
      if (yes) repair(w, 24)
      fatigue(w, 2, yes ? 12 : -9)
      break
    case 'teach':
      if (yes) {
        penalty(s, 'liaison', 20)
        w.favors = clamp(w.favors + 1, 3)
        for (const i of [0, 1]) w.skill[i] = clamp(w.skill[i] + 6, 36)
      } else {
        fatigue(w, 0, -6)
        fatigue(w, 1, -6)
        w.worry = clamp(w.worry + 12)
        addArrival(s, say)
      }
      break
    case 'home':
      if (yes) penalty(s, 'liaison', s.plan.breakTime)
      else s.lines++
      fatigue(w, 1, yes ? -22 : 10)
      break
    case 'release':
      if (yes) penalty(s, 'spare', 25)
      else s.lines += 2
      for (const i of [0, 1, 2]) fatigue(w, i, yes ? -15 : 7)
      break
  }
  w.pressure = context(w)
  s.choice = id
  if (s.tour)
    s.tour.current.events.push({
      at: s.time,
      text: s.plan.titleCall + ' · ' + s.plan.choices[id][0] + (s.tour.auto ? ' (chief)' : ' (you)'),
    })
  const voice = !yes
    ? ''
    : s.plan.policy === 'shop'
      ? 'service'
      : ['release', 'home'].includes(s.plan.policy)
        ? 'rest'
        : ''
  say(s, voice, s.plan.choices[id][0] + ' · ' + detail)
  return true
}

export function support(s, kind, say) {
  const w = s.world
  if (s.assist || !['favor', 'overtime', 'rest'].includes(kind)) return false
  if (kind === 'favor') {
    if (!w.favors) return false
    w.favors--
    s.lines += 2
    say(s, 'returning', 'The next sector gave you two priority calls. One favor spent.')
  } else if (kind === 'overtime') {
    for (const i of [0, 1, 2]) fatigue(w, i, 12)
    w.overtime++
    s.lines += 2
    for (const q of s.queue) q.left = Math.max(1, q.left - 9)
    say(s, 'overtime', 'Overtime · Calls brought forward. Two priority lines. Everyone takes 12 fatigue.')
  } else {
    if (s.penalty || s.moving) return false
    const i = w.fatigue.indexOf(Math.max(...w.fatigue))
    fatigue(w, i, -20)
    s.moving = 18
    say(
      s,
      'rest',
      (s.tour?.teams[s.tour.team].names ?? crewNames)[i] +
        (s.tour
          ? ' is getting a break. Relief tied up for 2m 24s.'
          : ' is getting a break. Relief tied up for 18s.'),
    )
  }
  s.assist = kind
  return true
}

export function bulletin(s, say) {
  const w = s.world
  // Command pressure reaches the room later than the morning papers. It
  // affects the still-unborn flights as well as work already on the desks.
  const old = w.pressure
  w.worry = clamp(w.worry + [-2, 3, 2, 4, 7, 6, 20, 10, 15, 8, 5, 20, -38][s.watch] + (w.trust < 45 ? 9 : 0))
  w.pressure = context(w)
  const phones = s.watch >= 6 && s.watch < 12 && (w.worry > 35 || s.watch === 6)
  if (phones) {
    for (const q of s.queue) if (q.desk === 'liaison' && !q.rush) q.left += s.plan.phoneDelay
    fatigue(w, 1, s.plan.phoneDelay - 1)
  }
  const msg =
    s.watch === 12
      ? 'The rush of family calls is easing.'
      : phones
        ? 'The switchboard is flooded. Mae’s regular calls are delayed.'
        : w.pressure > old
          ? 'The evening news has brought more calls. Traffic pressure is up.'
          : 'The chief wants a word about the shift.'
  say(s, 'wire', msg)
}

export function handover(s, order) {
  if (!s.done || s.watch >= 12 || !Number.isInteger(order) || order < 0 || order >= priorities.length)
    return null
  const w = structuredClone(s.world)
  w.day++
  const draw = dice(s.seed, w.day, 4, 100)
  const forecast = ['clear', 'wind', 'rain', 'fog']
  // Fronts can linger. A very busy night also leaves the off-shift crews
  // with less of their usual time for recovery and routine service.
  if (draw >= 31) w.weather = forecast[dice(s.seed, w.day, 2, 4)]
  const stress = w.pressure + Number(w.weather !== 'clear') * 2
  const unresolved = w.backlog.length
  w.worry = clamp(w.worry + unresolved * 3 + (s.choice === null ? 5 : 0) + (s.brief === 'sent' ? -7 : 4) - 5)
  w.trust = clamp(
    w.trust + (s.brief === 'sent' ? 1 : -3) - (s.choice === null ? 3 : 0) - Math.ceil(unresolved / 2),
  )
  w.trust = clamp(
    w.trust -
      Math.min(s.stalls * 2, 6) -
      w.fatigue.filter((v) => v >= 80).length * 2 -
      Math.floor(stress / 2),
  )
  w.stalls += s.stalls
  w.duty = s.duty
  w.spare = s.spare
  for (let i = 0; i < 2; i++) {
    const on = i === s.duty
    w.wear[i] = clamp(w.wear[i] + (on ? 5 + stress : 1) - (order === 1 ? (on ? 12 : 20) : 4))
    w.heat[i] = clamp(Math.round(s.heat[i] * 0.25) + (on ? 14 + stress * 2 : 4), 76)
  }
  for (let i = 0; i < 3; i++) fatigue(w, i, stress - 6 - (order === 0 ? 22 : 0))
  if (order === 1) {
    repair(w, 20)
    fatigue(w, 2, 5)
  }
  if (order === 2) {
    clear(w, 3)
    w.worry = clamp(w.worry - 20)
    w.trust = clamp(w.trust + 4)
    fatigue(w, 0, 4)
  }
  if (order === 3) {
    w.reserve = 2
    w.favors = clamp(w.favors + 1, 3)
    fatigue(w, 1, 6)
  }
  interveningShifts(s, w, order)
  w.pressure = context(w)
  const note = [
    'Everyone got a long break.',
    'Ray’s shop crew serviced both computers.',
    unresolved > w.backlog.length ? 'Evelyn cleared disputed files.' : 'Evelyn answered the public mail.',
    'Mae arranged priority calls with the next sector.',
  ][order]
  w.carry =
    note + ' ' + (w.backlog.length ? w.backlog[0].id + ' is back for review.' : 'No outstanding files.')
  return w
}

export function summary(s) {
  const w = s.world
  return {
    day: s.watch,
    off: w.off ? structuredClone(w.off) : null,
    weather: w.weather,
    pressure: w.pressure,
    trust: w.trust,
    fatigue: [...w.fatigue],
    wear: [...w.wear],
    choice: s.choice,
    memory: s.plan.memory,
    rush: s.priorityUses,
    assist: s.assist,
    brief: s.brief,
    stalls: s.stalls,
    backlog: w.backlog.length,
    reports: s.tracks.map((t) => ({
      name: t.name,
      id: t.id,
      origin: t.history?.id,
      correct: t.correct,
      filed: t.filed,
      after: t.correct ? t.after : null,
    })),
    good: s.reports.filter((r) => r.right).length,
    count: s.deck.length,
  }
}

// The intervening shifts settle work once each hour. The first interval
// starts at actual relief time. Before 19:00 on the 22nd the public still
// has not heard Kennedy speak. Driver values are invented for the game.
function interveningShifts(s, w, order) {
  const flow = []
  let waiting = 0,
    handled = 0,
    high = 0
  const before = s.plan.basePressure
  const after = calendar(w.day).basePressure
  for (let hour = 0; hour < 24; hour++) {
    const local = (20 + hour) % 24
    const old = hour < 4 || (w.day === 6 && local < 19) || (w.day === 12 && local < 10)
    const news = old ? before : after
    const weather = hour < 10 ? s.world.weather : w.weather
    const commuters = local < 6 ? 0 : local < 9 || local >= 16 ? 5 : 3
    const demand =
      2 + commuters + Math.floor(news / 2) + Number(w.worry >= 40) + dice(s.seed, w.day, 81 + hour, 5)
    const bank = w.duty
    const capacity =
      11 +
      Number(order === 3) +
      Number(order === 2 && w.worry > 35) -
      Number(['rain', 'fog'].includes(weather)) -
      Number(w.wear[bank] >= 68) -
      Number(w.heat[bank] >= 60)
    const span = hour === 0 ? Math.max(0, 1 - (s.time * 8) / 3600) : 1
    const calls = Math.round(demand * span)
    const worked = Math.min(Math.round(capacity * span), calls + waiting)
    waiting += calls - worked
    handled += worked
    high = Math.max(waiting, high)
    flow.push({ local, calls, waiting })
    // Temperature settles towards the present load. The day crew rotates
    // duty when the burden becomes heavy, leaving the other side to cool.
    w.heat[bank] = clamp(Math.round(w.heat[bank] * 0.84 + worked * 0.92 + (w.wear[bank] >= 60 ? 3 : 0)), 90)
    w.heat[1 - bank] = clamp(w.heat[1 - bank] - 5)
    if ((hour + 1) % 6 === 0) w.wear[bank] = clamp(w.wear[bank] + (worked >= 10 ? 2 : 1))
    if (w.heat[bank] >= 75) w.duty = 1 - bank
  }
  w.worry = clamp(w.worry + Math.min(10, waiting))
  if (waiting > 0) fatigue(w, 1, Math.min(6, Math.floor(waiting / 2)))
  w.off = { flow, handled, waiting, high }
}

// A late command call has a different stake depending on the floor at the
// moment it rings. Helping a relief detail, for example, gets it to work.
export function callFromDivision(s) {
  const w = s.world,
    flash = s.flash
  const max = Math.max(...w.fatigue)
  const tired = w.fatigue.indexOf(max)
  const review = w.backlog.find((f) => f.kind === 'review')
  if (max >= 66) {
    Object.assign(flash, {
      aid: 'crew',
      tired,
      text:
        'An off-duty clerk on this flight has offered to cover for ' +
        crewNames[tired] +
        '. Point out the plane so the duty car can meet it.',
      result: crewNames[tired] + ' has a stand-in. Fatigue down 12.',
    })
  } else if (Math.max(...w.wear) >= 55) {
    Object.assign(flash, {
      aid: 'shop',
      text: 'Ray’s replacement parts are on a passenger service. Tell the shop which flight to meet.',
      result: 'The shop got the parcel. Wear down 9 on the older computer.',
    })
  } else if (w.worry >= 25 || s.watch === 6 || s.watch === 11) {
    Object.assign(flash, {
      aid: 'public',
      text: 'The papers have mistaken this flight for an unclaimed group. The evening editor is holding the front page.',
      result: 'The city editor ran the correction. Public worry down 12.',
    })
  } else if (review) {
    Object.assign(flash, {
      aid: 'files',
      text:
        'An airline clerk has the missing copy for ' + review.id + '. Show the flight that’s carrying it.',
      result: 'The chief closed the disputed file on ' + review.id + '.',
    })
  } else if (s.watch && w.weather !== 'clear') {
    Object.assign(flash, {
      aid: 'weather',
      text: 'A busload of passengers is waiting for word of this delayed service. The airline has two conflicting lists.',
      result: 'The terminal posted the right name. Trust up 3.',
    })
  }
}
export function returnFavor(s) {
  const w = s.world,
    b = s.flash
  switch (b.aid) {
    case 'crew':
      fatigue(w, b.tired, -12)
      break
    case 'shop':
      repair(w, 9)
      break
    case 'public':
      w.worry = clamp(w.worry - 12)
      break
    case 'files':
      clear(w, 1)
      break
    case 'weather':
      w.trust = clamp(w.trust + 3)
      break
  }
  w.pressure = context(w)
}
