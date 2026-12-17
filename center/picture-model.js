import { surveillancePanel, setPanel } from './station-controls.js'
import { reportKind } from './report-scope.js'
// Fictional shared track register and sector clock. Incident flights
// and the watch floor use the same ticks, seed and replay journal.
import { syncStandby, transfer, recovery } from './duplex.js'
import { initPlant, runPlant, rotate, effort } from './continuous-plant.js'
import { focus, newDirector, runDetail, recordCase, startTime, overtime } from './director-model.js'
import { duties, dispatches } from './sector-duties.js'
import { prepareReport, postReport } from './watch-reports.js'
import { airOrder, activeAir, traveling, tickAir } from './air-watch.js'
import { flightNow, flightOrder, tickFlight } from './flight-model.js'
import { openMidweek, upgradeSector } from './sector-flight.js'
import {
  beginWatch,
  includeResponse,
  checkAccount,
  decide,
  dueCase,
  onCall,
  reportUnknown,
  tickIncidents,
  extraRisk,
} from './incident-model.js'

export const HOUR = 450,
  SHIFT = 8 * HOUR,
  DAY = 3 * SHIFT,
  END = 13 * DAY
export const slot = 'sage.picture.v2'
export const earlierSlot = 'sage.picture.v1'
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
export function create(seed = 0, edition = 2) {
  const s = {
    edition,
    reports: [],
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
export const subject = (t, id) => (t.paper?.pool ?? t.ids).includes(id)
const taken = (s, id) => s.queue.some((t) => subject(t, id))
function freshCode(s) {
  const prefix = ['AF', 'NV', 'CF', 'AF', 'ANG'][roll(s, 5)]
  let n = 100 + roll(s, 900)
  while (s.contacts.some((m) => m.code === prefix + n)) n = 100 + ((n - 99) % 900)
  return prefix + n
}
// Keep the numbers in the incident log distinct throughout a station watch.
// Advancing to the next free number never consumes another random draw.
const reserved = (s, id) =>
  s.crisis?.station && (id === '47' || id === '59' || s.crisis.book.some((c) => c.id === id))
function newNumber(s, n) {
  while (track(s, String(n)) || reserved(s, String(n))) n = 10 + ((n - 9) % 90)
  return String(n)
}
function add(s, code, id = null, slot = null) {
  id ??= newNumber(s, 10 + roll(s, 90))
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
      m.incident ||
      taken(s, m.id) ||
      (m.id === '47' && (s.serial <= 3 || (m.held && s.tour.director.history.length < 2)))
    )
      continue
    s.contacts.splice(s.contacts.indexOf(m), 1)
    if (s.selected === m.id) s.selected = null
    if (s.edition === 2) for (const t of s.queue) t.marks = t.marks.filter((id) => id !== m.id)
    if (m.slot >= 9) add(s, freshCode(s), null, m.slot)
    s.retired++
  }
}
const kinds = ['identity', 'pair', 'pass', 'summary', 'change', 'exercise']
// The duty board and the desk share a single report. Taking it early
// cancels the chief's later call. Standby positions are pinned until filing.
function daily(s) {
  const p = s.tour.director.active
  if (s.edition !== 2 || !p || s.reports.length > p.day || s.queue.some((t) => t.paper)) return
  const paper = prepareReport(
    s,
    p.day,
    (n) => roll(s, n),
    () => freshCode(s),
  )
  const id = paper.ids[0]
  const t = {
    kind: 'report',
    paper,
    serial: ++s.serial,
    id,
    ids: paper.ids,
    marks: [],
    name: paper.title,
    code: track(s, id).code,
    at: s.time,
    ready: s.time,
    due: s.time + 72 - s.world.pressure * 6,
    risk: roll(s, 100),
    answer: 'send',
  }
  s.queue.push(t)
  s.active = t.serial
  s.selected = null
  s.watchNext = Math.max(s.watchNext, t.due + 1)
  return t
}

function arrive(s, assignment) {
  if (s.queue.length >= (s.watch < 2 ? 1 : s.watch < 6 ? 2 : 3)) return false
  // Make space only by retiring finished entries. A pending task always
  // retains its original symbols, even across a shift change.
  const space = 14 - s.contacts.length
  if (space < 3) {
    const old = s.contacts
      .filter(
        (m) =>
          m.slot < 9 &&
          !m.incident &&
          !taken(s, m.id) &&
          (s.edition === 2
            ? !(m.id === '47' && m.held && !s.tour.director.history.length)
            : s.time - m.at > 20 && !m.held),
      )
      .sort((a, b) => a.at - b.at)
    if (old.length + space < 3) return false
    for (const m of old.slice(0, 3 - space)) {
      s.contacts.splice(s.contacts.indexOf(m), 1)
      if (s.edition === 2) {
        if (s.selected === m.id) s.selected = null
        for (const q of s.queue) q.marks = q.marks.filter((id) => id !== m.id)
      }
    }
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
  if (s.edition === 2 && serial > 4) {
    // Give the crew time for routine entries, compress the margin for
    // competing requests in the last week. Two ordinary replies can collide.
    t.due = s.time + (s.queue.length ? 26 : 34) + roll(s, 9) + (5 - p) * 6
    if (t.kind === s.lastKind) t.kind = kinds[(kinds.indexOf(t.kind) + 1) % kinds.length]
  }
  if (assignment) t.kind = assignment
  if (s.watch && dueCase(s) && !assignment && !s.queue.some((q) => q.kind === 'summary')) t.kind = 'summary'
  if (missed && serial > 4 && !assignment) {
    t.review = missed.id
    t.kind = 'identity'
    if (
      s.edition === 1 ||
      (/^(AF|NV|CF|ANG)\d{3}$/.test(missed.code) && !s.contacts.some((m) => m.code === missed.code))
    )
      t.code = missed.code
    s.world.backlog.splice(s.world.backlog.indexOf(missed), 1)
  }
  if (isSet(t) && s.queue.some((q) => q.kind === t.kind)) t.kind = 'change'
  // A reserve cross still belongs to a later exercise. Don't immediately
  // issue a general clearance that contradicts the signed list.
  if (s.edition === 2 && t.kind === 'exercise' && s.contacts.some((m) => m.code.startsWith('EX')))
    t.kind = 'identity'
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
    let count = 2 + (s.watch > 4 ? roll(s, 2) : 0)
    if (s.edition === 2 && !drill) {
      for (const m of s.contacts) {
        // A paid early call counts toward one update only, and only while
        // this exact symbol is on the glass. Numbers can be reused later.
        if (m.early && m.code === 'RPT' && count > 1) {
          count--
          delete m.early
        }
        if (!taken(s, m.id) && (m.code === 'NEW' || m.code === 'UNK')) {
          m.code = 'NEW'
          t.ids.push(m.id)
        }
      }
    }
    while (t.ids.length < count) t.ids.push(add(s, drill ? 'EX' + (20 + roll(s, 70)) : 'NEW'))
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
  if (s.edition === 2) {
    s.lastKind = t.kind
    // A quiet watch has fewer, more distinct entries. Keep short bursts.
    if (serial > 4 && s.watchNext - s.time > 20) s.watchNext += 450 - p * 50
  }
  t.risk = roll(s, 100)
  return true
}
export const isSet = (t) => t.kind === 'summary' || t.kind === 'exercise' || !!t.paper
export const selectedAll = (t) => t.ids.length === t.marks.length && t.ids.every((id) => t.marks.includes(id))
export const answered = (s, t) => t.ready != null && s.time >= t.ready
export const briefing = (s, t) => {
  if (!answered(s, t)) return ''
  if (t.paper) return t.paper.reason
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
  if (t.paper) return postReport(s, t)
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
        : `${t.id} stays unidentified. Headquarters needs an update.`
    case 'pair':
      fix(track(s, t.answer), 'UNK')
      return `${t.code} remains on ${t.ids.find((id) => id !== t.answer)}. ${t.answer} is back on the unknown list.`
    case 'pass':
      fix(contact, t.answer === 'transfer' ? 'OUT' : contact.code)
      contact.held = t.answer === 'hold'
      return contact.held
        ? `Boston will keep watching ${t.id} until the next center takes over.`
        : `The other center is watching ${t.id} now.`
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
      return `Headquarters now knows ${t.ids.join(' and ')} ${t.ids.length === 1 ? 'is' : 'are'} unidentified. The dot in each diamond means the update went through.`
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
    const file =
      s.crisis?.station &&
      a.auto &&
      a.recall === 'command' &&
      s.watch > 0 &&
      d.history.slice(-2).every((j) => j.ok)
    if (!file && (!a.auto || a.recall !== 'quiet')) notify(s, 'results')
    s.cover = false
  }
}
function finish(s, t, ok, late = false) {
  const a = s.tour,
    w = s.world,
    d = a.director,
    r = a.current
  const before = w.trust,
    personal = !a.auto,
    prior = d.history.length
  const original = t.paper && !ok && !t.correction ? t.ids.map((id) => track(s, id).code) : null
  r.calls++
  if (personal && !late) r.personal++
  if (late) r.late++
  if (ok) {
    r.good++
    t.after = correctMark(s, t)
    if (s.edition === 2) {
      // A signed report or recovered file counts more than any single entry.
      const earned = t.correction
        ? 0
        : t.paper
          ? personal
            ? 4
            : 2
          : t.review
            ? 3
            : personal
              ? Number(r.personal % 2 === 0)
              : Number(r.good % 7 === 0)
      w.trust = limit(w.trust + earned)
    } else if (personal || r.good % 12 === 0) w.trust = limit(w.trust + (personal ? 2 : 1))
    if (t.review) w.cleared++
  } else {
    w.trust = limit(w.trust - (t.correction ? 0 : t.paper ? 8 : late ? 4 : 6))
    w.worry = limit(w.worry + 4)
    if (!t.correction)
      w.backlog.push({ id: t.id, kind: 'review', ready: s.time + 300 + roll(s, 240), code: t.code })
    let correction = briefing(s, t)
    if (personal && isSet(t) && !t.paper) {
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
    if (t.paper)
      t.after =
        (late ? 'The report was late. ' : 'Division returned the report. ') +
        t.paper.reason +
        ' Records will check it.'
  }
  if (t.paper) {
    const { title, day } = t.paper
    if (t.correction) {
      const report = s.reports.at(-1)
      report.ok = ok
      report.corrected = { at: s.time, personal, ok }
      if (ok) {
        const index = w.backlog.findIndex((f) => f.id === t.id && f.ready > report.at)
        if (index >= 0) {
          w.backlog.splice(index, 1)
          w.cleared++
        }
        t.after = 'Division accepted the correction. ' + t.after
      }
      if (s.crisis?.station) {
        report.returned.after = report.after
        report.after = report.corrected.after = t.after
      }
    } else {
      const report = { day, title, at: s.time, ids: t.ids, personal, ok, late, after: t.after }
      if (original) report.returned = { paper: t.paper, codes: original }
      s.reports.push(report)
    }
    if (!personal && ok) note(s, 'Chief · ' + title + ' · ' + t.after)
  }
  // Save a copy of the first count before these numbers leave the board.
  // This is derived during replay, including on existing edition 2 journals.
  if (s.edition === 2 && t.serial === 4 && t.kind === 'summary') {
    s.midnight = { at: s.time, ids: [...(ok ? t.ids : t.marks)], ok, personal }
    if (ok) note(s, 'Jean updated headquarters on ' + t.ids.join(' and ') + '.')
  }
  if (t.kind === 'summary' && ok && s.crisis)
    reportUnknown(s, t.serial === 4 && t.ids.includes('59') ? '59' : t.id)
  r.trust = w.trust
  if (!t.correction) recordCase(s, t, ok, say)
  const delta = w.trust - before
  if (personal || !ok)
    note(
      s,
      (personal ? 'Your desk' : 'Chief') +
        ' · ' +
        t.after +
        (delta ? ' Confidence ' + before + ' → ' + w.trust + '.' : ''),
    )
  s.queue.splice(s.queue.indexOf(t), 1)
  if (s.active === t.serial) s.active = s.queue[0]?.serial ?? null
  if (personal || (t.paper && !ok)) {
    if (s.edition === 2) s.recalled = ''
    s.selected = t.id
    s.outcome = {
      delta,
      title: t.paper?.title,
      kind: t.kind,
      ruling: ok ? t.answer : null,
      id: t.id,
      serial: t.serial,
      ok,
      late,
      text: t.after,
      released: t.released || 0,
      marks: t.ids,
    }
    if (s.cover || (t.paper && !ok)) {
      s.cover = false
      if (d.active) notify(s, 'plan')
    }
  }
  creditStop(s, prior)
}
function swap(s) {
  const check = s.crisis?.station && transfer(s)
  s.duty = 1 - s.duty
  note(
    s,
    'Computer ' +
      'AB'[s.duty] +
      ' on duty.' +
      (check
        ? check.delay
          ? ' Restoring ' + check.pending.join(', ') + ' adds ' + check.delay * 8 + ' seconds to checks.'
          : ' All ' + check.result.length / 2 + ' tracks current.'
        : ''),
  )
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
// A director can see how much time the chief needs and the effect of
// the current workload. The random draw stays private to the simulation.
export function crewEstimate(s, t) {
  const w = s.world
  const at =
    t.deskAt ??
    s.time +
      recovery(s) +
      5 +
      w.pressure * 2 +
      Math.floor(Math.max(...w.fatigue) / 16) +
      Math.floor(s.heat[s.duty] / 30)
  const risk = Math.max(
    0,
    Math.floor((Math.max(...w.fatigue) - 30) / 8) +
      w.pressure +
      (s.queue.length > 1 ? 8 : 0) +
      (s.heat[s.duty] > 70 ? 4 : 0) +
      Math.floor(w.worry / 27),
  )
  return { at: Math.max(s.time + 1, at), risk: t.serial <= 3 ? 0 : risk + (t.paper ? 12 : 0) + extraRisk(s) }
}
function crew(s, t) {
  const estimate = crewEstimate(s, t)
  t.deskAt ??= estimate.at
  if (s.time < t.deskAt) return
  finish(s, t, t.risk >= estimate.risk)
}

// These watches begin between the scheduled duties. If an operator has
// an entry in hand, let them finish it before interrupting the room.
function midweek(s) {
  if (!s.crisis?.station || s.alerts.length || s.queue.length) return false
  const hour = s.watch === 4 ? 9.5 : s.watch === 9 ? 21 + 1 / 6 : null
  if (hour === null) return false
  const at = s.watch * DAY + Math.round(hour * HOUR)
  if (s.time < at || s.time >= at + HOUR || s.crisis.stationAt >= at) return false
  const recent = s.crisis.book.at(-1)
  if (recent && (recent.day === s.watch || !recent.closed)) return false
  const slot = Array.from({ length: 9 }, (_, i) => i).find((i) => !s.contacts.some((m) => m.slot === i))
  if (slot === undefined) return false
  const id = newNumber(s, s.watch === 4 ? 33 : 76)
  s.contacts.push({ id, code: 'RPT', slot, at: s.time, until: s.time + 1, incident: true })
  openMidweek(s, id)
  return true
}

function step(s) {
  const a = s.tour,
    d = a.director,
    w = s.world
  s.time++
  syncStandby(s)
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
  tickIncidents(s)
  const msg = dispatches[s.watch]
  if (s.watch > s.wire && s.time % DAY >= msg.hour * HOUR) {
    s.wire = s.watch
    w.pressure = msg.pressure
    note(s, msg.title + ' · ' + msg.text)
    if (
      s.watch >= 6 &&
      (!a.auto ||
        (a.recall !== 'quiet' && !(s.crisis?.station && a.recall === 'command')) ||
        (s.edition === 2 && [6, 8, 11, 12].includes(s.watch)))
    )
      notify(s, 'news')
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
  if (flightNow(s) || traveling(s)) {
    // Other operators cover the floor while the director has the scope.
    for (const t of s.queue) {
      t.due++
      if (t.ready != null && t.ready >= s.time) t.ready++
      if (t.deskAt != null) t.deskAt++
    }
    if (flightNow(s)) tickFlight(s, s.crisis.book.at(-1))
    else tickAir(s)
    return true
  }
  if (midweek(s)) return true
  let stop = false
  if (s.edition === 2 && d.active && s.time >= startTime(s.watch) + 75 && !s.queue.length && daily(s)) {
    if (!a.auto || a.recall !== 'quiet') {
      if (a.auto) {
        take(s)
        s.recalled = 'Headquarters needs a fresh picture.'
      }
      s.cover = true
      stop = true
    }
  }
  if (s.time >= s.watchNext && s.time < END - 90 && arrive(s)) {
    const t = s.queue.at(-1)
    if (!a.auto) stop = true
    else if (
      (t.serial <= 3 && a.recall !== 'quiet') ||
      (s.queue.length > 1 &&
        a.recall !== 'quiet' &&
        !a.current.burst &&
        (s.edition === 1 || a.recall === 'shift' || (s.watch >= 4 && s.lastBurst !== s.watch))) ||
      (a.recall === 'shift' && (t.kind === 'pair' || t.kind === 'summary' || t.review)) ||
      (a.recall === 'command' && t.review && !a.current.review) ||
      (a.recall === 'quiet' &&
        s.watch !== s.emergencyDay &&
        (s.queue.length === 3 || (s.queue.length > 1 && w.trust < 40) || (t.review && w.trust < 50)))
    ) {
      // A recall is a real change of custody. None of the crew's work is
      // discarded when the director returns to the console.
      if (t.review) a.current.review = true
      if (s.edition === 2) {
        if (s.queue.length > 1) s.lastBurst = s.watch
        s.recalled = t.review
          ? 'Division returned a track.'
          : s.queue.length > 1
            ? 'Two entries due together.'
            : 'The chief needs you.'
      }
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
  if (!Number.isInteger(ticks) || ticks < 1 || s.done) return 0
  const start = s.time
  if (flightNow(s)?.seat === 'acquire') return 0
  if (flightNow(s)) {
    while (
      !s.done &&
      flightNow(s)?.stage === 'live' &&
      flightNow(s).seat !== 'acquire' &&
      s.time - start < ticks
    )
      step(s)
    return s.time - start
  }
  if (traveling(s)) {
    while (!s.done && traveling(s) && s.time - start < ticks) step(s)
    return s.time - start
  }
  if (s.alerts.length) return 0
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
  s.recalled = ''
  s.selected = null
  s.cover = false
  s.outcome = null
}
// A returned sheet can be replaced once, only before the picture moves.
// The original error remains in the shift totals and still costs confidence.
export function canCorrect(s) {
  const last = s.reports?.at(-1)
  return !!(
    last?.returned &&
    !last.corrected &&
    s.time === last.at &&
    !s.queue.length &&
    s.tour.director.active &&
    !s.done &&
    s.lines
  )
}
function correctReport(s) {
  if (!canCorrect(s)) return false
  const r = s.reports.at(-1)
  const { paper, codes } = r.returned
  const id = paper.ids[0]
  s.lines--
  effort(s, 'liaison', true)
  paper.ids.forEach((number, i) => {
    track(s, number).code = codes[i]
  })
  take(s)
  s.cover = true
  s.selected = null
  s.active = ++s.serial
  s.queue.push({
    kind: 'report',
    correction: true,
    serial: s.serial,
    paper,
    id,
    ids: paper.ids,
    marks: [],
    name: r.title,
    code: codes[0],
    at: s.time,
    ready: s.time,
    due: s.time + 30,
    risk: roll(s, 100),
    answer: 'send',
  })
  s.watchNext = Math.max(s.watchNext, s.time + 31)
  note(s, 'Reopened “' + r.title + '” on a priority line.')
  return true
}
// Include the effort the request itself will cost in the preview.
export function delay(s, preview = false) {
  const w = s.world
  const at = current(s)?.kind === 'pass' ? 1 : 0
  const fatigue = w.fatigue.map((n, i) => limit(n + (preview && i === at ? 2 : 0)))
  return (
    5 +
    recovery(s) +
    Math.floor(Math.max(...fatigue) / 13) +
    Math.floor(s.heat[s.duty] / 22) +
    w.pressure +
    s.queue.filter((q) => q.ready > s.time).length * 4 +
    (s.edition === 2 ? Math.max(0, w.pressure - 2) * 3 + (s.queue.length > 1 ? 4 : 0) : 0)
  )
}
function run(s, key, v) {
  if (s.done) return false
  // Only future assignments adopt the new evidence rules. Activated at the
  // end of the stored commands, so an in-progress order keeps its meaning.
  if (key === 'instruments' && !v && s.crisis?.station && !s.panel) {
    s.crisis.instruments = true
    s.panel = surveillancePanel(s.serial < 3 && !s.crisis.book.length)
    return true
  }
  if (key === 'switch') return !!s.panel && setPanel(s.panel, v)
  if (key === 'response' && !v) return includeResponse(s)
  if (key === 'sector' && !v && s.crisis?.flight && !s.crisis.sector) {
    upgradeSector(s)
    return true
  }
  // Previous builds could assign a closed incident's number to a new
  // standing flight (e.g. AF787). Keep existing tape and open work intact.
  // This entry is recorded only when there is actually a collision.
  if (key === 'renumber' && !v && s.crisis?.station && !onCall(s)) {
    let changed = false
    for (const m of s.contacts) {
      if (
        !(m.slot >= 9) ||
        !reserved(s, m.id) ||
        m.incident ||
        m.held ||
        taken(s, m.id) ||
        s.outcome?.marks?.includes(m.id) ||
        s.queue.some((t) => t.marks.includes(m.id))
      )
        continue
      const old = m.id
      m.id = newNumber(s, Number(old))
      if (s.selected === old) s.selected = m.id
      const index = s.duplex.words.findIndex((n, i) => i % 2 === 0 && n === Number(old))
      if (index >= 0) s.duplex.words[index] = Number(m.id)
      note(s, m.code + ' is now track ' + m.id + '. ' + old + ' stays with the earlier watch record.')
      changed = true
    }
    return changed
  }
  // Apply at the end of a journal. Earlier orders retain their original
  // numbers, positions and timing, even when the old watch spans both dates.
  if (key === 'station' && !v && s.crisis?.sector && !s.crisis.station) {
    s.crisis.station = true
    s.crisis.stationAt = s.time
    syncStandby(s)
    const team = s.tour.teams[s.tour.team]
    if (s.world.fatigue !== team.fatigue) {
      team.fatigue.splice(0, team.fatigue.length, ...s.world.fatigue)
      s.world.fatigue = team.fatigue
    }
    return true
  }
  // Upgrade only subsequent incidents. Replay all calls already recorded.
  if (key === 'flight' && !v && s.crisis?.response && !s.crisis.flight) {
    s.crisis.flight = true
    shareOpening(s)
    return true
  }
  if (onCall(s) && (flightNow(s) || activeAir(s))) {
    if (key !== 'air') return false
    if (flightNow(s) ? !flightOrder(s, s.crisis.book.at(-1), v) : !airOrder(s, v)) return false
    if (v === 'finish' && s.serial === 2) {
      // Jean takes the routine handoff and count while you have the pilots.
      // Run the ordinary entries so the roster, tape and random stream agree.
      const auto = s.tour.auto
      s.tour.auto = true
      for (let i = 0; i < 2; i++) {
        arrive(s)
        finish(s, current(s), true)
      }
      s.tour.auto = auto
      s.watchNext = Math.max(432, s.watchNext)
    }
    return true
  }
  if (onCall(s)) return key === 'decide' ? decide(s, v) : key === 'inquire' && checkAccount(s, v)
  const a = s.tour,
    p = a.director.active,
    t = current(s)
  switch (key) {
    case 'scenario':
      return beginWatch(s, v)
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
    case 'correct':
      return correctReport(s)
    case 'overtime': {
      const prior = a.director.history.length
      if (s.edition !== 2 || !overtime(s, say)) return false
      creditStop(s, prior)
      return true
    }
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
      // A routine arrival can share this tick with the duty board. Give
      // "Check the picture" the desk it promises. Keep the other job queued.
      const report = s.crisis && (s.queue.find((q) => q.paper) || daily(s))
      if (!s.queue.length && !daily(s) && !arrive(s, briefs[p.day])) return false
      take(s)
      s.active = (report || s.queue[0]).serial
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
    case 'markEntry': {
      if (
        a.auto ||
        s.outcome ||
        reportKind(t) !== 'read' ||
        !s.selected ||
        !subject(t, s.selected) ||
        v !== s.selected
      )
        return false
      const i = t.marks.indexOf(v)
      if (i === -1) t.marks.push(v)
      else t.marks.splice(i, 1)
      return true
    }
    case 'pen': {
      if (!track(s, v)) return false
      if (a.auto && taken(s, v)) {
        take(s)
        if (s.edition === 2) s.active = s.queue.find((q) => subject(q, v)).serial
      }
      const entry = current(s)
      if (entry?.paper && !s.outcome && !a.auto && !subject(entry, v)) return false
      s.selected = v
      if (!entry || s.outcome || reportKind(entry) === 'read') return true
      if (entry.ids.includes(v) || isSet(entry)) {
        const i = entry.marks.indexOf(v)
        if (i === -1) entry.marks.push(v)
        else if (isSet(entry) || (entry.kind === 'pair' && entry.ready == null)) {
          entry.marks.splice(i, 1)
          if (s.edition === 2) s.selected = null
        }
      }
      return true
    }
    case 'audit': {
      if (a.auto || !t?.paper || t.audit || !s.lines || !t.marks.length || s.outcome) return false
      s.lines--
      effort(s, 'liaison', true)
      const extra = t.marks.find((id) => !t.ids.includes(id))
      const missed = t.ids.find((id) => !t.marks.includes(id))
      t.audit = extra
        ? 'Strike ' + extra + ' from your marks.'
        : missed
          ? 'Add ' + missed + ' to your marks.'
          : 'Your count agrees with mine.'
      return true
    }
    case 'clear':
      if (!t) return false
      t.marks = []
      s.selected = null
      return true
    case 'broadcast': {
      const r = s.outcome
      const m = track(s, v)
      if (
        s.edition !== 2 ||
        a.auto ||
        !s.lines ||
        !r?.ok ||
        !r.marks.includes(v) ||
        !['pair', 'identity'].includes(r.kind) ||
        m?.code !== 'UNK' ||
        taken(s, v)
      )
        return false
      s.lines--
      m.code = 'RPT'
      m.early = true
      m.stamp = s.time
      r.sent = v
      s.broadcasts ??= []
      s.broadcasts.push({ at: s.time, id: v, serial: r.serial })
      note(s, 'NORAD received ' + v + ' as unidentified on a priority line.')
      if (r.serial === 2 || s.watch) reportUnknown(s, v, true)
      return true
    }
    case 'readback':
      if (
        s.edition !== 2 ||
        a.auto ||
        t?.serial !== 4 ||
        t.kind !== 'summary' ||
        !t.marks.length ||
        selectedAll(t) ||
        s.outcome
      )
        return false
      t.checked = true
      return true
    case 'request':
      if (a.auto || !t || !selectedAll(t) || t.ready != null || (v === 'priority' && !s.lines)) return false
      if (v === 'priority') s.lines--
      effort(s, t.kind === 'pass' ? 'liaison' : 'idDesk', v === 'priority')
      t.ready = s.time + (v === 'priority' ? 2 + recovery(s) : delay(s))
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
      shareOpening(s)
      return true
    }
    default:
      return false
  }
}
function shareOpening(s) {
  if (!s.crisis?.flight || s.crisis.book.length || s.outcome?.serial !== 2 || !s.outcome.ok) return
  const m = track(s, '59')
  if (m?.code !== 'UNK') return
  m.code = 'RPT'
  m.early = true
  m.stamp = s.time
  s.outcome.sent = m.id
  reportUnknown(s, m.id, true)
}
export function issue(s, key, v = '') {
  if (typeof v !== 'string' || !run(s, key, v)) return false
  s.tape.push([s.time, key, v])
  return true
}
export function save(s) {
  return JSON.stringify({ version: s.edition, seed: s.seed, time: s.time, tape: s.tape })
}
export function restore(raw) {
  const log = JSON.parse(raw)
  if (
    ![1, 2].includes(log?.version) ||
    log.seed !== log.seed >>> 0 ||
    !Number.isInteger(log.time) ||
    log.time < 0 ||
    log.time > END ||
    !Array.isArray(log.tape) ||
    log.tape.length > 100000
  )
    throw Error('Invalid watch record')
  const s = create(log.seed, log.version)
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
