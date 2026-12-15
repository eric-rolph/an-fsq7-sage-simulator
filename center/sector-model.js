// A fictional shift told in calls, identity decisions and command interruptions.
// A playthrough is the seed and timestamped player inputs. No wall clock or DOM here.
import { stories, alternates } from './sector-stories.js'
import { runBatch } from './core.js'
import * as crisis from './crisis-world.js'
import { runPlant, effort as shiftEffort } from './continuous-plant.js'
const effort = (s, d, rush) => (s.tour ? shiftEffort : crisis.effort)(s, d, rush)

export const orders = {
  known: 'Confirm ID',
  unknown: 'Report unknown',
  help: 'Call rescue',
  handoff: 'Hand off',
}
export const desks = { idDesk: 'Identification', liaison: 'Liaison', plant: 'Computer' }
export const nights = [
  {
    title: 'The first unknown',
    start: 18 * 60,
    dates: '20 OCT 62',
    opening:
      'An Air Force transport is due home with twenty families. Three other aircraft will put the room on edge. If anyone asks, be clear about what you know.',
    at: [0, 19, 41, 44, 79, 86],
    window: 45,
    decision: 34,
    titleCall: 'Relief for the switchboard',
    call: 'Mae has been on the phones since noon. Give her a break now or ask her to stay through the rush?',
    choices: [
      ['Give Mae a break', 'Liaison takes longer for 23s. Mae returns with a spare priority line.'],
      ['Keep her here', 'No delay. Finish the watch with the lines you have.'],
    ],
    briefAt: 68,
  },
  {
    title: 'All circuits busy',
    start: 22 * 60 + 10,
    dates: '21 OCT 62',
    opening:
      'A bus carrying the relief shift is stranded in a snow squall. The neighboring sector wants to pass you its overflow. Last night’s names are still on the grease board.',
    at: [0, 12, 26, 49, 56, 82, 92],
    window: 34,
    decision: 24,
    titleCall: 'A favor next door',
    call: 'The next sector needs a relief operator. Do you let them borrow yours?',
    choices: [
      ['Lend a hand', 'Lose your spare operator for 25s. They will return the favor tomorrow.'],
      ['Keep the crew', 'Keep your spare operator. No reinforcements tomorrow.'],
    ],
    briefAt: 64,
  },
  {
    title: 'The President is on the air',
    start: 19 * 60 + 4,
    dates: '22 OCT 62',
    opening:
      'Kennedy is speaking about Cuba. Even the off-duty crew are listening. A dozen voices are asking whether the unknowns on your board mean an attack. You owe them a straight answer.',
    at: [0, 9, 24, 29, 56, 72, 77, 98],
    window: 26,
    decision: 36,
    titleCall: 'A seat in the room',
    call: 'Air Division asks for a running briefing. A colonel at the ID desk would free up the phones. He also needs someone to read him the board.',
    choices: [
      ['Seat the colonel', 'Identification slows for 30s. Gain two priority calls now.'],
      ['Brief by phone', 'Keep Identification clear. Work with the lines you have.'],
    ],
    briefAt: 65,
  },
]

// The characters, favors and aircraft in these callbacks are inventions.
// The previously routine flight remains a selectable mark on the same glass.
const flash = [
  [
    'B11',
    'TW18',
    'TWA 18',
    'Someone upstairs has listed an airliner as an unknown. Point out the airliner before the briefing.',
    'The colonel has taken the airliner off the unknown list.',
  ],
  [
    'B14',
    'PA31',
    'Pan American 31',
    'The next sector has a second listing for this flight. Show them the one on our board.',
    'They struck the duplicate. Mae finally has a free line.',
  ],
  [
    'B10',
    'NE63',
    'Northeast 63',
    'Someone has mistaken an airliner for the unknown in the briefing. Show command the airliner.',
    'Air Division has withdrawn the warning about the airliner.',
  ],
]
export const schedule = (s) => s.plan ?? nights[s.watch]
export function briefing(s) {
  if (s.world) return s.flash
  const [id, code, name, text, result] = flash[(s.watch + (s.seed % 3)) % 3]
  return { id, code, name, text, result, due: nights[s.watch].briefAt + 25 }
}

function deal(seed, w) {
  const n = nights[w]
  const list = [...stories[w]]
  let x = (seed + w * 931) >>> 0
  const draw = (size) => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0
    return Math.floor((x / 4294967296) * size)
  }
  const start = w === 0 ? 4 : 1
  const stop = w === 2 ? list.length - 1 : list.length
  // Seed zero is the authored first campaign. The daily and fresh deals vary.
  if (seed) {
    for (const item of alternates[w]) list[start + draw(stop - start)] = item
    for (let i = stop - 1; i > start; i--) {
      const j = start + draw(i - start + 1)
      ;[list[i], list[j]] = [list[j], list[i]]
    }
  }
  return list.map((t, i) => ({
    ...t,
    at: n.at[i],
    due: n.at[i] + (t.id === 'T08' ? 21 : t.id === 'G51' ? 29 : n.window + (t.proof === 'both' ? 5 : 0)),
  }))
}

export function begin(seed = 0, watch = 0, prior = []) {
  const backup = watch === 2 && prior[1]?.choice === 0
  return {
    seed,
    watch,
    prior,
    time: 0,
    deck: deal(seed, watch),
    tracks: [],
    queue: [],
    reports: [],
    spare: 'idDesk',
    moving: 0,
    penalty: null,
    until: 0,
    choice: null,
    brief: null,
    done: false,
    lines: backup ? 3 : 2,
    duty: 0,
    heat: [20 + watch * 12, 0],
    switching: 0,
    stalls: 0,
    activity: [],
    serial: 0,
    events: [],
    extra: backup,
    tape: [],
  }
}
export function say(s, voice, msg, intercom) {
  const item = { time: s.time, voice, msg, index: ++s.serial }
  if (intercom) item.intercom = intercom
  s.activity.push(item)
  s.events.push(item)
}

export function spawn(s) {
  for (const item of s.deck.filter((t) => t.at === s.time)) {
    if (s.world) crisis.materialize(s, item)
    s.tracks.push({
      ...item,
      pending: false,
      unread: false,
      closed: false,
      filed: null,
      tag: '',
      replies: {},
    })
    if (s.time === 0)
      say(
        s,
        (s.world ? 'day' : 'open') + s.watch,
        'Touch the diamond marked ' + item.id + ' to take the call.',
      )
    else if (item.origin === 'amend')
      say(s, 'amend', item.id + ' · The old file on ' + item.history.id + ' is back.')
    else if (item.origin === 'return') say(s, 'returning', item.id + ' · A return crew is calling.')
    else say(s, open(s).length > 1 ? 'crowd' : 'new', item.id + ' · Decision requested on ' + item.name + '.')
  }
}

export function open(s) {
  return s.tracks.filter((t) => !t.closed)
}
export const active = (s, d) => s.spare === d && !s.moving && s.penalty !== 'spare'
export const get = (s, id) => s.tracks.find((t) => t.id === id)
export function started(seed = 0, watch = 0, prior = []) {
  const s = begin(seed, watch, prior)
  spawn(s)
  return s
}

export const answered = (t, d) => Object.hasOwn(t.replies, d)
function update(s, t) {
  t.pending = s.queue.some((q) => q.id === t.id)
  t.tag = answered(t, 'idDesk')
    ? answered(t, 'liaison')
      ? 'BOTH'
      : 'ID'
    : answered(t, 'liaison')
      ? 'TEL'
      : ''
}

function validDesk(d) {
  return d === 'idDesk' || d === 'liaison'
}

// A short copy on the repo's five-instruction computer stands in for the clerical
// work of moving a record. The instruction count is converted to game time.
const work = [3, 4, 5].map((n) => {
  const batch = runBatch({
    values: Array.from({ length: n }, (_, i) => i + 1),
    source: 100,
    read: 99 + n,
    destination: 150,
    write: 149 + n,
    copy: true,
  })
  if (!batch.pass) throw new Error('Record copy failed')
  return batch.steps.length
})
function job(s, t, d) {
  const load = work[(Number(t.id.slice(1)) + (d === 'liaison' ? 1 : 0)) % work.length]
  return { id: t.id, desk: d, left: load + (s.world ? crisis.jobCost(s, d) : s.watch * 4), rush: false }
}
function speed(s, d, rush) {
  if (rush) return 6
  if (d === 'idDesk' && s.switching) return 0
  let rate = active(s, d) ? 4 : 2
  if (s.penalty === d) rate--
  if (d === 'idDesk' && s.heat[s.duty] >= 80) rate--
  return Math.max(1, rate)
}

export function tickPlant(s, forecast = false) {
  if (s.moving && !--s.moving && !forecast) say(s, '', desks[s.spare] + ' has the extra operator.')
  if (s.penalty && s.time >= s.until) {
    if (!s.world && s.watch === 0) s.lines++
    s.penalty = null
    if (!forecast)
      say(
        s,
        'move',
        !s.world && s.watch === 0
          ? 'Mae is back with a spare priority line.'
          : 'Your full crew is back on duty.',
      )
  }
  const b = s.duty,
    a = 1 - b
  const temp = s.heat[b]
  if (s.tour)
    runPlant(
      s,
      b,
      s.queue.some((q) => q.desk === 'idDesk' && !q.rush),
      active(s, 'plant'),
      forecast,
      say,
    )
  else s.heat[a] = Math.max(0, s.heat[a] - 2)
  if (s.switching) {
    if (!--s.switching) {
      s.duty = a
      if (!forecast) say(s, 'ready', 'Computer ' + 'AB'[a] + ' is on duty.')
    }
  } else {
    const busy = s.queue.some((q) => q.desk === 'idDesk' && !q.rush)
    const extra = s.world && !s.tour ? crisis.runRoom(s, b, busy, active(s, 'plant'), forecast, say) : 0
    const step = (busy ? 3 : s.time % 2) - (active(s, 'plant') ? 2 : 0) + extra
    if (!s.tour) s.heat[b] = Math.min(100, Math.max(0, temp + step))
    if (s.heat[b] >= 100) {
      s.switching = 12
      s.stalls++
      if (s.world) s.world.wear[b] = crisis.clamp(s.world.wear[b] + 6)
      if (!forecast)
        say(
          s,
          'warm',
          s.tour
            ? 'Forced changeover. Identification delayed 1m 36s. Priority lines still work.'
            : 'Forced changeover. Identification delayed 12s. Priority lines still work.',
        )
    } else if (temp < 80 && s.heat[b] >= 80 && !forecast)
      say(s, 'warm', 'Identification is slowing. Switch computers or send your spare to Computer.')
  }
  for (const d of ['idDesk', 'liaison']) {
    const q = s.queue.find((item) => item.desk === d)
    if (!q) continue
    q.left -= speed(s, d, q.rush)
    if (q.left > 0) continue
    s.queue.splice(s.queue.indexOf(q), 1)
    if (forecast) continue
    const t = get(s, q.id)
    t.replies[d] = s.time
    t.unread = true
    update(s, t)
    say(
      s,
      d === 'idDesk' ? 'reply' : 'call',
      t.id + ' · ' + desks[d] + ' has called back.',
      t.serial === 3 ? (d === 'idDesk' ? 'amesID' : 'ames') : undefined,
    )
  }
}

// Simulate the same queues, machine and staffing until the requested job is done.
// Assumes no new orders from the director during the forecast.
export function eta(s, t, d) {
  if (!t || t.closed || !validDesk(d) || answered(t, d)) return 0
  const copy = { ...s, queue: s.queue.map((q) => ({ ...q })), heat: [...s.heat] }
  if (s.world) {
    if (s.tour) {
      const { team, teams, plant, order } = s.tour
      Object.assign(
        copy,
        structuredClone({
          world: s.world,
          tour: {
            team,
            teams,
            plant,
            order,
            director: s.tour.director && { active: s.tour.director.active },
          },
        }),
      )
    } else copy.world = structuredClone(s.world)
    copy.hours = [...s.hours]
  }
  let target = copy.queue.find((q) => q.id === t.id && q.desk === d)
  if (!target) {
    target = job(copy, t, d)
    copy.queue.push(target)
    if (copy.world) effort(copy, d, false)
  }
  while (copy.queue.includes(target) && copy.time - s.time < 180) {
    copy.time++
    tickPlant(copy, true)
    if (copy.world && !copy.tour && copy.time === copy.plan.decision) crisis.bulletin(copy, () => {})
    for (const late of open(s).filter((x) => x.due === copy.time && x !== t)) {
      copy.queue = copy.queue.filter((q) => q.id !== late.id)
      dispute(copy)
    }
  }
  return copy.time - s.time
}

export function supported(t) {
  return t.proof === 'both' ? Boolean(answered(t, 'idDesk') && answered(t, 'liaison')) : answered(t, t.proof)
}
export const booked = (s, t, d) => s.queue.find((q) => q.id === t.id && q.desk === d)
export const canOrder = (t) => Boolean(t && !t.closed && (answered(t, 'idDesk') || answered(t, 'liaison')))

const effects = {
  known: 'A name you could not support went up to command.',
  unknown: 'The duty officer spent the next call chasing your uncertainty.',
  handoff: 'The next sector refused responsibility. Your team had to take the call back.',
  help: 'Rescue tied up a line checking your report.',
}

export function closeTrack(s, t, order) {
  const right = order === t.answer && supported(t)
  t.filed = order
  t.closed = true
  t.unread = false
  t.correct = right
  t.stamp = s.time
  s.queue = s.queue.filter((q) => q.id !== t.id)
  update(s, t)
  const reason = !order
    ? 'No report before the deadline.'
    : right
      ? t.after
      : order === t.answer
        ? 'Right conclusion, missing evidence. The duty officer sent it back.'
        : effects[order]
  const score = right
    ? 100 + (t.due - s.time >= 12 ? 20 : 0) + (t.proof === 'both' || t.calls === 1 ? 10 : 0)
    : 0
  s.reports.push({ id: t.id, order, reason, right, score })
  if (!right) dispute(s)
  if (s.world) crisis.report(s, t, right, say)
  say(
    s,
    right ? order : 'wrong',
    t.id + ' · ' + (right ? orders[order] + ' acknowledged by Air Division.' : reason),
  )
}

function dispute(s) {
  for (const d of ['idDesk', 'liaison']) {
    const q = s.queue.find((item) => item.desk === d)
    if (q) q.left += 4
  }
}

export function result(s) {
  const good = s.reports.filter((r) => r.right).length
  const count = s.deck.length
  const passed = good >= count - 2
  const command = s.brief === 'sent'
  const stars = !passed
    ? 0
    : 1 +
      Number(good >= count - 1 && command) +
      Number(good === count && command && !s.stalls && s.choice !== null)
  return {
    good,
    count,
    passed,
    command,
    stars,
    choice: s.choice,
    points:
      s.reports.reduce((sum, r) => sum + r.score, 0) + (command ? 100 : 0) + (s.choice !== null ? 30 : 0),
  }
}

function finish(s) {
  if (s.tour) return
  if (s.world && (!s.brief || s.brief === 'waiting')) return
  if (s.reports.length === s.deck.length && !s.done) {
    s.done = true
    say(
      s,
      s.world ? (s.watch === 12 ? 'farewell' : 'relieved') : s.watch === 2 ? 'end' : 'relief',
      'End of watch. Read the relief log.',
    )
  }
}

function tick(s) {
  s.time++
  tickPlant(s)
  spawn(s)
  for (const t of open(s)) {
    if (t.due <= s.time) closeTrack(s, t, null)
    else if (t.due - s.time === 10) say(s, 'clock', t.id + ' · Ten seconds to answer command.')
  }
  const n = schedule(s)
  if (s.world && s.time === n.decision) crisis.bulletin(s, say)
  if (s.time === n.decision) say(s, 'chief', n.titleCall + ' · Director wanted.')
  if (s.time === n.decision + 24 && s.choice === null)
    say(s, '', 'The chief kept the crew in place. Your call went unanswered.')
  if (s.time === n.briefAt) {
    if (s.world) crisis.callFromDivision(s)
    s.brief = 'waiting'
    const { name, code } = briefing(s)
    say(s, 'bulletin', 'Command wants the position of ' + name + ' · ' + code + '.')
  }
  if (s.time === briefing(s).due && s.brief === 'waiting') {
    s.brief = 'missed'
    say(s, 'wrong', 'The briefing broke up before you could show them the flight.')
  }
  finish(s)
}

export function decision(s) {
  const at = schedule(s).decision
  return s.choice === null && s.time >= at && s.time < at + 24
}

export function act(s, kind, id, d) {
  const t = get(s, id)
  if (s.done) return false
  switch (kind) {
    case 'read':
      if (!t?.unread) return false
      t.unread = false
      break
    case 'ask':
      if (!t || t.closed || !validDesk(d) || booked(s, t, d) || answered(t, d)) return false
      t.calls = (t.calls || 0) + 1
      s.queue.push(job(s, t, d))
      if (s.world) effort(s, d, false)
      update(s, t)
      say(
        s,
        d === 'idDesk' ? 'id' : 'liaison',
        t.id + ' · ' + desks[d] + ' answering in ' + (s.tour ? 8 : 1) * eta(s, t, d) + 's.',
      )
      break
    case 'relay': {
      if (!t || t.closed || !t.relay || d !== t.relay[0] || answered(t, 'liaison')) return false
      s.queue = s.queue.filter((q) => q.id !== t.id || q.desk !== 'liaison')
      t.replies.liaison = s.time
      t.relayed = true
      t.unread = true
      update(s, t)
      say(
        s,
        'reply',
        t.id + ' · Message copied from ' + t.relay[1] + '.',
        s.tour ? (t.serial === 3 ? 'ames' : 'relayed') : undefined,
      )
      break
    }
    case 'rush': {
      if (!t || !validDesk(d)) return false
      const q = booked(s, t, d)
      if (!q || q.rush || !s.lines) return false
      s.lines--
      s.queue.splice(s.queue.indexOf(q), 1)
      s.queue.unshift(q)
      q.rush = true
      if (s.world) effort(s, d, true)
      say(s, '', t.id + ' · Priority line, ' + (s.tour ? 8 : 1) * eta(s, t, d) + 's to answer.')
      break
    }
    case 'file':
      if (!canOrder(t) || !Object.hasOwn(orders, d)) return false
      closeTrack(s, t, d)
      finish(s)
      break
    case 'crew':
      if (s.spare === id || s.penalty === 'spare' || s.moving || !Object.hasOwn(desks, id)) return false
      s.spare = id
      s.moving = 3
      say(s, 'move', 'Relief walking to ' + desks[id] + (s.tour ? ' · 24s.' : ' · 3s.'))
      break
    case 'swap':
      if (s.switching) return false
      s.switching = s.world ? crisis.changeTime(s) : 4
      say(
        s,
        'switch',
        'Computer changeover · Identification held for ' + s.switching * (s.tour ? 8 : 1) + 's.',
      )
      break
    case 'assist':
      return !!s.world && crisis.support(s, id, say)
    case 'choose':
      if (!decision(s) || ![0, 1].includes(id)) return false
      if (s.world) return crisis.policy(s, id, say)
      s.choice = id
      if (id === 0) {
        s.penalty = ['liaison', 'spare', 'idDesk'][s.watch]
        s.until = s.time + [23, 25, 30][s.watch]
        if (s.watch === 2) s.lines += 2
      }
      say(s, '', nights[s.watch].choices[id][1])
      break
    case 'show':
      if (s.brief !== 'waiting' || !/^B1[0-4]$/.test(id)) return false
      if (id !== briefing(s).id) {
        s.brief = 'wrong'
        say(s, 'wrong', 'The colonel asked for ' + briefing(s).name + '. You sent a different mark.')
      } else {
        s.brief = 'sent'
        if (s.world) crisis.returnFavor(s)
        s.lines++
        say(s, 'known', briefing(s).result + ' Priority line freed.')
      }
      if (s.world) finish(s)
      break
    default:
      return false
  }
  return true
}

// Jump stops at the first observable change. Advancing an idle or paused game
// manually is equivalent to running the clock the same number of seconds.
export function advance(s, seconds = 1, jump = false) {
  s.events = []
  for (let i = 0; i < seconds && !s.done; i++) {
    tick(s)
    if (jump && s.events.length) break
  }
}
export function send(s, ...command) {
  s.events = []
  if (s.tape.length >= 4096 || !act(s, ...command)) return false
  s.tape.push([s.time, ...command])
  return true
}
function replay(s, tape, time) {
  if (!Array.isArray(tape) || tape.length > 4096 || !Number.isInteger(time) || time < 0 || time > 200)
    throw Error('Invalid watch')
  for (const [at, ...command] of tape) {
    if (!Number.isInteger(at) || at < s.time || at > time) throw Error('Out of sequence')
    advance(s, at - s.time)
    if (!send(s, ...command)) throw Error('Invalid action')
  }
  advance(s, time - s.time)
  if (s.time !== time) throw Error('Watch already ended')
  return s
}

export function career(seed = 0) {
  return { seed, past: [], s: started(seed) }
}
const record = (s) => ({ time: s.time, tape: s.tape })
export function save(run) {
  return JSON.stringify({ version: 1, seed: run.seed, past: run.past, current: record(run.s) })
}
export function load(data) {
  const { version, seed, past, current } = JSON.parse(data)
  if (version !== 1 || seed !== seed >>> 0 || !Array.isArray(past) || past.length > 2)
    throw Error('Invalid campaign')
  const run = career(seed)
  for (const entry of past) {
    replay(run.s, entry.tape, entry.time)
    if (!next(run)) throw Error('Unfinished watch')
  }
  replay(run.s, current.tape, current.time)
  return run
}
export function next(run) {
  const s = run.s
  if (!s.done || !result(s).passed || s.watch >= 2) return false
  run.past.push(record(s))
  run.s = started(s.seed, s.watch + 1, [...s.prior, result(s)])
  return true
}
export function retry(run) {
  run.s = started(run.seed, run.s.watch, run.s.prior)
}

// Campaign persistence uses the same input journal as the short watches.
// Store no generated prose or mutable machine snapshots from the browser.
function crisisShift(seed, world, prior) {
  const s = begin(seed)
  s.watch = world.day
  s.prior = prior
  crisis.openDay(s, world)
  spawn(s)
  return s
}
export function campaign(seed = 0) {
  return { seed, past: [], s: crisisShift(seed, crisis.worldStart(), []) }
}
export function relieve(run, order) {
  const w = crisis.handover(run.s, order)
  if (!w) return false
  const day = { ...crisis.summary(run.s), order }
  run.past.push({ ...record(run.s), order })
  run.s = crisisShift(run.seed, w, [...run.s.prior, day])
  return true
}
export function serialize(run) {
  return JSON.stringify({ version: 'oct62-1', seed: run.seed, past: run.past, current: record(run.s) })
}
export function resume(data) {
  const { version, seed, past, current } = JSON.parse(data)
  if (version !== 'oct62-1' || seed !== seed >>> 0 || !Array.isArray(past) || past.length > 12)
    throw Error('Unknown watch journal')
  const run = campaign(seed)
  for (const entry of past) {
    replay(run.s, entry.tape, entry.time)
    if (!relieve(run, entry.order)) throw Error('Incomplete handover')
  }
  replay(run.s, current.tape, current.time)
  return run
}
