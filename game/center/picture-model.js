// Fictional shared track register. All tracks are already plotted. Display
// positions are illustration only and never enter a decision or a score.
import { initPlant, runPlant, rotate, effort } from './continuous-plant.js'
import { focus, newDirector, runDetail, recordCase } from './director-model.js'
import { duties, dispatches } from './sector-duties.js'

export const HOUR = 450,
  SHIFT = 8 * HOUR,
  DAY = 3 * SHIFT,
  END = 13 * DAY
export const slot = 'sage.picture.v1'
export const clock = (t) => new Date(8000 * t).toISOString().slice(11, 19)
export const stamp = (t) => 16 + Math.floor(t / DAY) + ' Oct · ' + clock(t).slice(0, 5)
const limit = (n) => Math.min(100, Math.max(0, n))
const shiftBook = (index) => ({ index, calls: 0, good: 0, personal: 0, late: 0, events: [], trust: 80 })
// Each tour uses a seeded stream. Rendering, time compression and opening
// the log must never consume a draw.
function roll(s, n) {
  s.random = (Math.imul(s.random, 1664525) + 1013904223) >>> 0
  return Math.floor((s.random / 4294967296) * n)
}
function note(s, text) {
  s.log.push({ at: s.time, text })
  if (s.log.length > 100) s.log.shift()
}
function say(s, voice, text) {
  note(s, text.replaceAll('worry', 'strain').replaceAll('trust', 'confidence'))
}
export function create(seed = 0) {
  const s = {
    time: 0,
    watch: 0,
    seed,
    random: seed,
    serial: 0,
    watchNext: 0,
    wire: 0,
    alerts: [],
    done: false,
    rejoin: false,
    tour: {
      picture: true,
      progressive: true,
      order: 'balanced',
      orders: ['balanced', 'chief', 'chief'],
      team: 0,
      shift: 0,
      history: [],
      current: shiftBook(0),
      director: newDirector(),
      auto: false,
      recall: 'command',
    },
    world: {
      pressure: 0,
      trust: 80,
      worry: 0,
      wear: [6, 0],
      skill: [0, 0, 0],
      fatigue: [14, 12, 10],
      backlog: [],
      cleared: 0,
    },
    duty: 0,
    heat: [18, 0],
    lines: 3,
    spare: 'machine',
    priorityUses: 0,
    stalls: 0,
    log: [],
    tape: [],
    contacts: [],
    queue: [],
    active: null,
    selected: null,
    outcome: null,
    cover: false,
    nextSwap: 0,
    retired: 0,
    emergencyDay: -1,
  }
  initPlant(s)
  ;['AF812', 'NV103', 'AF565', 'CF152', 'AF399'].forEach((code, i) => {
    s.contacts.push({
      id: ['12', '38', '65', '26', '81'][i],
      code,
      slot: 9 + i,
      at: -90,
      until: 250 + i * 29,
    })
  })
  note(s, dispatches[0].text)
  arrive(s)
  return s
}
export const current = (s) => s.queue.find((t) => t.serial === s.active) || s.queue[0]
export const track = (s, id) => s.contacts.find((m) => m.id === id)
const taken = (s, id) => s.queue.some((t) => t.ids.includes(id))
function freshCode(s) {
  const prefix = ['AF', 'NV', 'CF', 'AF', 'ANG'][roll(s, 5)]
  let n = 100 + roll(s, 900)
  while (s.contacts.some((m) => m.code === prefix + n)) n = 100 + ((n - 99) % 900)
  return prefix + n
}
function add(s, code, id = null, slot = null) {
  if (!id) {
    let n = 10 + roll(s, 90)
    while (track(s, String(n))) n = 10 + ((n - 9) % 90)
    id = String(n)
  }
  if (slot == null) {
    const free = Array.from({ length: 9 }, (_, i) => i).filter((i) => !s.contacts.some((m) => m.slot === i))
    slot = free[roll(s, free.length)]
  }
  s.contacts.push({ id, code, slot, at: s.time, until: s.time + 185 + roll(s, 165) })
  return id
}
function rotatePicture(s) {
  for (const m of [...s.contacts]) {
    if (
      m.until > s.time ||
      taken(s, m.id) ||
      (m.id === '47' && (s.serial <= 3 || (m.held && s.tour.director.history.length < 2)))
    )
      continue
    s.contacts.splice(s.contacts.indexOf(m), 1)
    if (s.selected === m.id) s.selected = null
    if (m.slot >= 9) add(s, freshCode(s), null, m.slot)
    s.retired++
  }
}
const kinds = ['identity', 'pair', 'pass', 'summary', 'change', 'exercise']
function arrive(s, assignment) {
  if (s.queue.length >= (s.watch < 2 ? 1 : s.watch < 6 ? 2 : 3)) return false
  // Make space only by retiring finished entries. A pending task always
  // retains its original symbols, even across a shift change.
  const space = 14 - s.contacts.length
  if (space < 3) {
    const old = s.contacts
      .filter((m) => m.slot < 9 && !taken(s, m.id) && s.time - m.at > 20 && !m.held)
      .sort((a, b) => a.at - b.at)
    if (old.length + space < 3) return false
    for (const m of old.slice(0, 3 - space)) s.contacts.splice(s.contacts.indexOf(m), 1)
  }
  const serial = ++s.serial,
    p = s.world.pressure
  const t = {
    serial,
    at: s.time,
    due: s.time + (serial <= 3 ? 90 : Math.max(26, 78 - 7 * p - 2 * s.watch) + roll(s, 12)),
    kind: serial <= 4 ? kinds[serial - 1] : kinds[(serial + roll(s, kinds.length - 1)) % kinds.length],
    code: serial <= 3 ? 'AF261' : freshCode(s),
    ids: [],
    marks: [],
    tried: false,
    answer: null,
  }
  const missed = s.world.backlog.find((e) => e.ready <= s.time && !track(s, e.id))
  if (assignment) t.kind = assignment
  if (missed && serial > 4 && !assignment) {
    t.review = missed.id
    t.kind = 'identity'
    t.code = missed.code
    s.world.backlog.splice(s.world.backlog.indexOf(missed), 1)
  }
  if (isSet(t) && s.queue.some((q) => q.kind === t.kind)) t.kind = 'change'
  const yes = roll(s, 100) >= 31
  if (t.kind === 'identity') {
    t.ids = [add(s, 'UNK', serial === 1 ? '47' : t.review, serial === 1 ? 0 : null)]
    t.answer = serial === 1 || yes ? 'post' : 'unknown'
  } else if (t.kind === 'pass') {
    t.ids = [serial === 3 ? '47' : add(s, t.code)]
    t.answer = serial === 3 || !yes ? 'hold' : 'transfer'
  } else if (t.kind === 'pair') {
    t.ids = serial === 2 ? ['47', add(s, t.code, '59', 1)] : [add(s, t.code), add(s, t.code)]
    t.answer = serial === 2 ? '59' : t.ids[roll(s, 2)]
  } else if (t.kind === 'change') {
    t.old = freshCode(s)
    while (t.old === t.code) t.old = freshCode(s)
    t.ids = [add(s, t.old)]
    t.answer = yes ? 'change' : 'keep'
  } else {
    const drill = t.kind === 'exercise'
    const count = 2 + (s.watch > 4 ? roll(s, 2) : 0)
    for (let i = 0; i < count; i++) t.ids.push(add(s, drill ? 'EX' + (20 + roll(s, 70)) : 'NEW'))
    t.answer = 'send'
    t.ready = s.time
  }
  t.id = t.ids[0]
  t.name = 'Track ' + t.id
  const rush = !!s.queue.length
  s.queue.push(t)
  if (s.active === null || s.queue.length === 1) {
    s.active = serial
    s.selected = null
  }
  s.watchNext =
    s.time +
    (serial <= 2 ? 24 : serial === 3 ? 124 : serial === 4 ? 260 : Math.max(78, 405 - p * 44 + roll(s, 170)))
  if (!rush && s.watch > 0 && roll(s, 100) < 10 + p * 7) s.watchNext = s.time + 5 + roll(s, 9)
  t.risk = roll(s, 100)
  return true
}
export const isSet = (t) => t.kind === 'summary' || t.kind === 'exercise'
export const selectedAll = (t) => t.ids.length === t.marks.length && t.ids.every((id) => t.marks.includes(id))
export const answered = (s, t) => t.ready != null && s.time >= t.ready
export const briefing = (s, t) => {
  if (!answered(s, t)) return ''
  switch (t.kind) {
    case 'identity':
      return t.answer === 'post'
        ? `Identification confirms ${t.code} for ${t.id}. The board still reads unknown.`
        : `Identification withdrew ${t.code}. The flight plan belongs to another track. No other claim.`
    case 'pair':
      return `Identification confirms ${t.code} on ${t.ids.find((id) => id !== t.answer)} only. The other entry has no confirmed identity.`
    case 'pass':
      return t.answer === 'hold'
        ? `Our offer went out. No acknowledgment from the other sector. Boston still has ${t.id}.`
        : `The other sector signed for ${t.id}. They’re carrying it on their board now.`
    case 'change':
      return t.answer === 'change'
        ? `Identification sent a correction. The new designation is ${t.code}. Strike ${t.old}.`
        : `Cancel that amendment. ${t.code} belongs to a different flight. Our original entry stands.`
    default:
      return ''
  }
}
function correctMark(s, t) {
  const contact = track(s, t.id)
  const fix = (m, code) => {
    m.code = code
    m.stamp = s.time
    m.until = s.time + 225
  }
  switch (t.kind) {
    case 'identity':
      fix(contact, t.answer === 'post' ? t.code : 'UNK')
      return t.answer === 'post'
        ? `${t.id} now carries ${t.code}. The other consoles have the same entry.`
        : `${t.id} stays unknown. Division has it on the next summary.`
    case 'pair':
      fix(track(s, t.answer), 'UNK')
      return `${t.code} remains on ${t.ids.find((id) => id !== t.answer)}. ${t.answer} is back on the unknown list.`
    case 'pass':
      fix(contact, t.answer === 'transfer' ? 'OUT' : contact.code)
      contact.held = t.answer === 'hold'
      return contact.held
        ? `Boston retains ${t.id}. It stays in our count until we get a receipt.`
        : `${t.id} signed over. It’s off Boston’s count.`
    case 'change':
      fix(contact, t.answer === 'change' ? t.code : t.old)
      return `Track ${t.id} confirmed as ${contact.code}. Division has the amended list.`
    case 'exercise':
      t.ids.forEach((id) => {
        fix(track(s, id), 'SIM')
        track(s, id).until = s.time + 12
      })
      return `${t.ids.length} exercise entries set aside. The duty picture is clear of exercise traffic.`
    case 'summary':
      t.ids.forEach((id) => {
        fix(track(s, id), 'RPT')
      })
      return `Division has ${t.ids.length} new unknowns. They stay on the glass until the next watch update.`
  }
}

function notify(s, kind) {
  if (!s.alerts.includes(kind)) s.alerts.push(kind)
}
function creditStop(s, before) {
  const a = s.tour,
    d = a.director
  if (d.history.length > before && !d.active) {
    if (d.history.length === 2) {
      const m = track(s, '47')
      if (m?.held) {
        m.held = false
        m.code = d.history.find((e) => e.index === 0).ok ? 'OUT' : 'REV'
        m.stamp = s.time
        m.until = s.time + 40
      }
    }
    if (!a.auto || a.recall !== 'quiet') notify(s, 'results')
    s.cover = false
  }
}
function finish(s, t, ok, late = false) {
  const a = s.tour,
    w = s.world,
    d = a.director,
    r = a.current
  const personal = !a.auto,
    prior = d.history.length
  r.calls++
  if (personal && !late) r.personal++
  if (late) r.late++
  if (ok) {
    r.good++
    t.after = correctMark(s, t)
    if (personal || r.good % 12 === 0) w.trust = limit(w.trust + (personal ? 2 : 1))
    if (t.review) w.cleared++
  } else {
    w.trust = limit(w.trust - (late ? 4 : 6))
    w.worry = limit(w.worry + 4)
    w.backlog.push({ id: t.id, kind: 'review', ready: s.time + 300 + roll(s, 240), code: t.code })
    let correction = briefing(s, t)
    if (personal && isSet(t)) {
      const missed = t.ids.filter((id) => !t.marks.includes(id))
      const extra = t.marks.filter((id) => !t.ids.includes(id))
      correction =
        [
          missed.length ? 'Missing from your count · ' + missed.join(', ') : '',
          extra.length ? 'Included in error · ' + extra.join(', ') : '',
        ]
          .filter(Boolean)
          .join('. ') + '.'
    }
    t.after = late
      ? `Division received no entry for ${t.id}. The next watch must check it again.`
      : `Division returned the entry for ${t.id}. ${correction || 'The watch report disagreed with the picture.'} It goes back to Records.`
    for (const id of t.ids) track(s, id).code = 'REV'
  }
  r.trust = w.trust
  recordCase(s, t, ok, say)
  if (personal || !ok) note(s, (personal ? 'Your desk' : 'Chief') + ' · ' + t.after)
  s.queue.splice(s.queue.indexOf(t), 1)
  if (s.active === t.serial) s.active = s.queue[0]?.serial ?? null
  if (personal) {
    s.selected = t.id
    s.outcome = {
      id: t.id,
      serial: t.serial,
      ok,
      late,
      text: t.after,
      released: t.released || 0,
      marks: t.ids,
    }
    if (s.cover) {
      s.cover = false
      if (d.active) notify(s, 'plan')
    }
  }
  creditStop(s, prior)
}
function swap(s) {
  s.duty = 1 - s.duty
  note(s, 'Computer ' + 'AB'[s.duty] + ' on duty.')
}
function shift(s) {
  const a = s.tour
  a.current.trust = s.world.trust
  a.history.push(a.current)
  if (s.time === END) {
    s.done = true
    a.auto = false
    s.alerts = ['final']
    return
  }
  a.shift++
  s.watch = Math.floor(s.time / DAY)
  rotate(s, a.shift % 3)
  a.order = a.orders[a.team]
  a.current = shiftBook(a.shift)
  a.current.trust = s.world.trust
  s.lines = Math.max(s.lines, 2)
  note(s, a.teams[a.team].name + ' crew on watch. Open entries · ' + s.queue.length + '.')
  if (a.recall === 'shift' && a.auto) notify(s, 'relief')
}
function crew(s, t) {
  const a = s.tour,
    w = s.world
  if (!t.deskAt)
    t.deskAt =
      s.time + 5 + w.pressure * 2 + Math.floor(Math.max(...w.fatigue) / 16) + Math.floor(s.heat[s.duty] / 30)
  if (s.time < t.deskAt) return
  const risk = Math.max(
    0,
    Math.floor((Math.max(...w.fatigue) - 30) / 8) +
      w.pressure +
      (s.queue.length > 1 ? 8 : 0) +
      (s.heat[s.duty] > 70 ? 4 : 0) +
      Math.floor(w.worry / 27),
  )
  finish(s, t, t.serial <= 3 || t.risk >= risk)
}
function step(s) {
  const a = s.tour,
    d = a.director,
    w = s.world
  s.time++
  runPlant(
    s,
    s.duty,
    s.queue.some((t) => t.ready > s.time),
    true,
    false,
    say,
  )
  if (s.heat[s.duty] >= 85 && s.time >= s.nextSwap) {
    s.nextSwap = s.time + 2 * HOUR
    if (a.auto && a.recall === 'quiet' && w.wear[1 - s.duty] < 65) swap(s)
    else notify(s, 'machine')
  }
  if (s.heat[s.duty] === 100) {
    s.stalls++
    s.heat[s.duty] = 65
    swap(s)
    w.trust = limit(w.trust - 2)
    note(s, 'Unscheduled changeover. Division requested a fresh picture.')
  }
  if (s.time % SHIFT === 0) shift(s)
  if (s.done) return true
  const msg = dispatches[s.watch]
  if (s.watch > s.wire && s.time % DAY >= msg.hour * HOUR) {
    s.wire = s.watch
    w.pressure = msg.pressure
    note(s, msg.title + ' · ' + msg.text)
    if (s.watch >= 6 && (!a.auto || a.recall !== 'quiet')) notify(s, 'news')
  }
  const count = d.history.length
  runDetail(
    s,
    () => {
      note(s, duties[s.watch].title + ' · ' + duties[s.watch].lead)
      if (!a.auto || a.recall !== 'quiet') notify(s, 'plan')
      return true
    },
    say,
  )
  creditStop(s, count)
  rotatePicture(s)
  let stop = false
  if (s.time >= s.watchNext && s.time < END - 90 && arrive(s)) {
    const t = s.queue.at(-1)
    if (!a.auto) stop = true
    else if (
      (t.serial <= 3 && a.recall !== 'quiet') ||
      (s.queue.length > 1 && a.recall !== 'quiet' && !a.current.burst) ||
      (a.recall === 'shift' && (t.kind === 'pair' || t.kind === 'summary' || t.review)) ||
      (a.recall === 'command' && t.review && !a.current.review) ||
      (a.recall === 'quiet' &&
        s.watch !== s.emergencyDay &&
        (s.queue.length === 3 || (s.queue.length > 1 && w.trust < 40) || (t.review && w.trust < 50)))
    ) {
      // A recall is a real change of custody. None of the crew's work is
      // discarded when the director returns to the console.
      if (t.review) a.current.review = true
      if (a.recall === 'quiet') s.emergencyDay = s.watch
      if (s.queue.length > 1) a.current.burst = true
      s.rejoin = true
      a.auto = false
      s.active = s.queue[0].serial
      s.outcome = null
      s.selected = null
      note(
        s,
        t.review
          ? 'Chief recalled the director to review ' + t.id + '.'
          : s.queue.length > 1
            ? 'Chief called the director back. Two entries outstanding.'
            : 'Chief recalled the director to the scope.',
      )
      stop = true
    }
  }
  for (const t of [...s.queue]) {
    if (t.due <= s.time) {
      finish(s, t, false, true)
      stop = true
    } else if (a.auto && !s.alerts.length) crew(s, t)
    else if (!a.auto && t.ready === s.time) {
      s.active = t.serial
      stop = true
    }
  }
  return stop
}
// Animation, single-step, delegated skips and journal playback all use
// this clock. A modal stop can never be crossed by a large time step.
export function advance(s, ticks) {
  if (!Number.isInteger(ticks) || ticks < 1 || s.done || s.alerts.length) return 0
  const start = s.time
  if (s.outcome) s.outcome = null
  while (!s.done && !s.alerts.length && s.time - start < ticks) {
    const stop = step(s)
    if (stop && !s.tour.auto) break
  }
  return s.time - start
}
export function nextStop(s) {
  if (s.alerts.length || s.done) return
  const t = current(s)
  if (!s.tour.auto && t && !(t.ready > s.time)) {
    s.outcome = null
    return
  }
  advance(s, END)
}
function take(s) {
  if (s.tour.auto) s.rejoin = true
  s.tour.auto = false
  s.outcome = null
}
function handBack(s) {
  s.tour.auto = true
  s.rejoin = false
  s.selected = null
  s.cover = false
  s.outcome = null
}
function run(s, key, v) {
  if (s.done) return false
  const a = s.tour,
    p = a.director.active,
    t = current(s)
  switch (key) {
    case 'ack':
      if (!s.alerts.length) return false
      s.alerts.shift()
      return true
    case 'order': {
      const [team, order] = v.split('-')
      if (
        !['0', '1', '2'].includes(team) ||
        !['balanced', 'chief', 'rest', 'service', 'records', 'phones'].includes(order)
      )
        return false
      a.orders[team] = order
      if (+team === a.team) a.order = order
      return true
    }
    case 'mode':
      if (!['shift', 'command', 'quiet'].includes(v)) return false
      a.recall = v
      return true
    case 'swap':
      swap(s)
      return true
    case 'focus':
      return focus(s, Number(v))
    case 'cover': {
      if (!p || p.cover >= 2) return false
      // Working the scope in person ties the task to this shift's order.
      const briefs = [
        'pass',
        'summary',
        'exercise',
        'identity',
        'change',
        'pass',
        'summary',
        'identity',
        'change',
        'pass',
        'pair',
        'summary',
        'pass',
      ]
      if (!s.queue.length && !arrive(s, briefs[p.day])) return false
      take(s)
      s.active = s.queue[0].serial
      s.cover = true
      return true
    }
    case 'manual':
      take(s)
      return true
    case 'delegate':
      handBack(s)
      return true
    case 'queue':
      if (!s.queue.some((x) => x.serial === +v)) return false
      take(s)
      s.active = +v
      s.selected = null
      return true
    case 'pen': {
      if (!track(s, v)) return false
      if (a.auto && taken(s, v)) take(s)
      s.selected = v
      if (!t || s.outcome) return true
      if (t.ids.includes(v) || isSet(t)) {
        const i = t.marks.indexOf(v)
        if (i === -1) t.marks.push(v)
        else if (isSet(t) || (t.kind === 'pair' && t.ready == null)) t.marks.splice(i, 1)
      }
      return true
    }
    case 'clear':
      if (!t) return false
      t.marks = []
      s.selected = null
      return true
    case 'request':
      if (a.auto || !t || !selectedAll(t) || t.ready != null || (v === 'priority' && !s.lines)) return false
      if (v === 'priority') s.lines--
      effort(s, t.kind === 'pass' ? 'liaison' : 'idDesk', v === 'priority')
      t.ready =
        s.time +
        (v === 'priority'
          ? 2
          : 5 +
            Math.floor(Math.max(...s.world.fatigue) / 13) +
            Math.floor(s.heat[s.duty] / 22) +
            s.world.pressure +
            s.queue.filter((q) => q.ready > s.time).length * 4)
      return true
    case 'file': {
      if (a.auto || !t || !answered(s, t) || !t.marks.length || s.outcome) return false
      const ok = v === t.answer && selectedAll(t)
      if (t.serial <= 3 && t.tried && !ok) return false
      if (!ok && t.serial <= 3 && !t.tried) {
        t.tried = true
        return true
      }
      finish(s, t, ok)
      return true
    }
    default:
      return false
  }
}
export function issue(s, key, v = '') {
  if (typeof v !== 'string' || !run(s, key, v)) return false
  s.tape.push([s.time, key, v])
  return true
}
export function save(s) {
  return JSON.stringify({ version: 1, seed: s.seed, time: s.time, tape: s.tape })
}
export function restore(raw) {
  const log = JSON.parse(raw)
  if (
    log?.version !== 1 ||
    log.seed !== log.seed >>> 0 ||
    !Number.isInteger(log.time) ||
    log.time < 0 ||
    log.time > END ||
    !Array.isArray(log.tape) ||
    log.tape.length > 100000
  )
    throw Error('Invalid watch record')
  const s = create(log.seed)
  function reach(time) {
    if (!Number.isInteger(time) || time < s.time || time > log.time) throw Error('Invalid watch time')
    while (s.time < time) if (!advance(s, time - s.time)) throw Error('Unanswered interruption')
  }
  for (const [at, key, v] of log.tape) {
    reach(at)
    if (!issue(s, key, v)) throw Error('Invalid order')
  }
  reach(log.time)
  return s
}
