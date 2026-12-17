// Counterfactual episodes on the Boston watch. The result of each inquiry
// is sealed when the watch starts. Nothing on the scope decides its truth.
import { openAir } from './air-watch.js'
import { openFlight } from './flight-model.js'
import { openSector } from './sector-flight.js'
const days = [0, 6, 8, 11]
const limit = (n) => Math.min(100, Math.max(0, n))
export const onCall = (s) => s.alerts[0] === 'incident'
export const latest = (s) => s.crisis?.book.at(-1)
export const liveCase = (s) => {
  const c = latest(s)
  return c && !c.closed ? c : null
}

export function beginWatch(s, value) {
  const sector = value.startsWith('sector/')
  const flight = sector || value.startsWith('flight/')
  const response = flight || value.startsWith('air/')
  if (response) value = value.slice(flight ? 7 : 4)
  if (s.crisis || s.edition !== 2 || String(Number(value) >>> 0) !== value) return false
  s.crisis = { seed: Number(value), book: [], recalls: [] }
  if (response) s.crisis.response = true
  if (flight) s.crisis.flight = true
  if (sector) s.crisis.sector = true
  if (s.time < 282 && (s.midnight?.ok || s.broadcasts?.some((e) => e.serial === 2)))
    reportUnknown(s, '59', !!s.broadcasts?.some((e) => e.serial === 2))
  return true
}

export function dueCase(s) {
  return (
    !!s.crisis && days.includes(s.wire) && s.watch === s.wire && !liveCase(s) && latest(s)?.day !== s.wire
  )
}

// Upgrade only at the end of the old tape. Do not change any previous
// choices or insert a missed callback when loading an older watch.
export function includeResponse(s) {
  if (!s.crisis || s.crisis.response) return false
  s.crisis.response = true
  const c = liveCase(s)
  if (c?.phase === 'call' && [0, 11].includes(c.day) && !c.checked)
    openAir(s, c, (s.crisis.seed >>> (days.indexOf(c.day) * 8)) & 255)
  return true
}

function journal(s, text) {
  const c = latest(s)
  c.entries.push({ at: s.time, text })
  s.tour.current.events.push({ at: s.time, text: 'Track ' + c.id + ' · ' + text })
}
function interrupt(s, phase) {
  latest(s).phase = phase
  s.alerts.push('incident')
}
export function reportUnknown(s, id, early = false) {
  if (!dueCase(s)) return
  const day = s.wire
  if (!day && (s.time >= 282 || id !== '59')) return
  const contact = s.contacts.find((m) => m.id === id)
  if (!contact || contact.code !== 'RPT') return
  const offset = days.indexOf(day) * 8
  const draw = (s.crisis.seed >>> offset) & 255
  const truth = ['bomber', 'ours', 'open', s.crisis.response && !day ? 'bomber' : 'ours'][draw % 4]
  // The aide sometimes has first-hand news and sometimes only a rumor.
  // Both accounts occur with each outcome. Hearing him is optional.
  const concerned = (draw >> 2) % 4 < { bomber: 3, ours: 1, open: 2 }[truth]
  const c = {
    day,
    id,
    early,
    at: s.time,
    truth,
    concerned,
    due: day ? s.time + 180 : 495,
    entries: [],
    phase: 'call',
  }
  s.crisis.book.push(c)
  contact.incident = true
  journal(
    s,
    s.crisis.flight && !day && early
      ? 'You cleared the duplicate name. NORAD now sees 59 as unidentified.'
      : early
        ? 'You called NORAD on a priority line.'
        : 'NORAD received the regular update.',
  )
  interrupt(s, 'call')
  if (s.crisis.response && (!day || day === 11)) {
    if (s.crisis.sector) openSector(s, c, draw)
    else if (s.crisis.flight) openFlight(s, c, draw)
    else openAir(s, c, draw)
  }
}

export function checkAccount(s, id) {
  const c = latest(s)
  if (!onCall(s) || ![0, 11].includes(c.day) || c.phase !== 'call' || c.id !== id || c.checked || !s.lines)
    return false
  s.lines--
  c.checked = true
  journal(
    s,
    c.concerned
      ? 'The general had already called his staff in before Boston rang.'
      : 'The colonel had been quoting a question as if it were an answer.',
  )
  return true
}

function change(s, trust, strain, fatigue = 0) {
  const w = s.world
  const before = [w.trust, w.worry, Math.max(...w.fatigue)]
  w.trust = limit(w.trust + trust)
  w.worry = limit(w.worry + strain)
  if (fatigue)
    w.fatigue.forEach((n, i) => {
      w.fatigue[i] = limit(n + fatigue)
    })
  s.tour.current.trust = w.trust
  const after = [w.trust, w.worry, Math.max(...w.fatigue)]
  return ['Confidence', 'Strain', 'Crew fatigue']
    .flatMap((label, i) => (after[i] === before[i] ? [] : [label + ' ' + before[i] + ' → ' + after[i]]))
    .join(' · ')
}

// A relief order borrows people from a specific shift. Their fatigue
// arrives when they sign in, even if the desk was delegated in between.
function borrow(s, cost = 24) {
  const shift = s.tour.shift + 1
  const prior = reliefDue(s)
  if (prior) prior.cost += cost
  else s.crisis.recalls.push({ shift, cost })
}
export function reliefDue(s) {
  return s.crisis?.recalls.find((e) => e.shift === s.tour.shift + 1)
}
export const nightWatch = (s) => s.tour.shift === 0 && s.crisis?.staff
export const extraRisk = (s) => (nightWatch(s) === 'single' ? 8 : 0)
export function dutyLoad(s, day, desk) {
  const c = latest(s)
  if (day !== 0 || c?.day !== 0 || desk !== 'phones') return 0
  return (c.order === 'alert' ? 28 : 0) - (c.relief === 'bring' ? 42 : 0)
}

export function decide(s, value) {
  if (!onCall(s)) return false
  const c = latest(s)
  if (c.phase === 'air') return false
  if (c.phase === 'verdict') {
    const unsettled = !c.day && c.truth !== 'ours'
    if (value !== 'resume' && !(unsettled && value === 'reinforce')) return false
    if (unsettled) {
      if (value === 'reinforce') {
        borrow(s, 16)
        s.crisis.staff = 'double'
        journal(s, 'Two crews on duty through 08:00. Day crew fatigue +16 at relief.')
      } else {
        s.crisis.staff = 'single'
        journal(s, 'The night crew took the extra calls alone. Risk of error up eight points until 08:00.')
      }
    }
    const m = s.contacts.find((m) => m.incident)
    if (m) {
      delete m.incident
      m.until = s.time + 1
    }
    c.closed = s.time
    c.phase = 'closed'
    s.alerts.shift()
    return true
  }
  if (c.phase === 'relief') {
    if (!['bring', 'release'].includes(value)) return false
    c.relief = value
    if (value === 'bring') {
      borrow(s)
      journal(
        s,
        'Ruth brought the day shift in. Jean gets 42 minutes of help. Day crew fatigue +24 at 08:00.',
      )
    } else journal(s, 'Ruth took her people home. The night shift has the room to itself.')
  } else {
    if (c.phase !== 'call') return false
    if (s.crisis.sector && (c.day === 6 || c.day === 8)) {
      // Retain the tape keys. Record the actual assignment here, so an upgrade
      // while a previous watch is awaiting its answer still honors that order.
      if (c.day === 6) {
        if (!['phones', 'stay'].includes(value)) return false
        s.crisis.reliefCrew = value === 'phones'
        c.review = s.crisis.reliefCrew ? 'relief' : 'records'
      } else {
        if (!['send', 'keep'].includes(value)) return false
        s.crisis.crossCheck = value === 'send'
        c.review = s.crisis.crossCheck ? 'north' : 'records'
      }
      const assignment = {
        relief: 'The controllers stayed late. A fresh pilot took over the watch.',
        north: 'An operator from each sector stayed late to compare the old plots.',
        records: 'The extra hands went off duty. Identification is checking the base departure list.',
      }
      c.effect = change(s, 0, 0, { relief: 12, north: 10, records: -6 }[c.review])
      journal(s, assignment[c.review])
    } else if (c.day === 6) {
      if (value === 'phones' && !s.lines) return false
      if (!['phones', 'stay'].includes(value)) return false
      c.effect = value === 'phones' ? change(s, 0, -18, 6) : change(s, 0, 9)
      if (value === 'phones') s.lines--
      journal(
        s,
        value === 'phones'
          ? 'You gave one line to the families. The watch covered for each other.'
          : 'You kept the lines free. The crew had to let their families wait.',
      )
    } else if (c.day === 8) {
      if (!['send', 'keep'].includes(value)) return false
      c.effect = value === 'send' ? change(s, 4, -8, s.crisis.families ? 7 : 14) : change(s, 0, 6)
      journal(
        s,
        value === 'send'
          ? 'The chief corrected the briefing in person. The crew covered the empty chair.'
          : 'The chief stayed. The correction went up in writing.',
      )
    } else {
      if (!['alert', 'watch'].includes(value)) return false
      c.effect = value === 'alert' ? change(s, 0, 12, 8) : ''
      journal(
        s,
        value === 'alert'
          ? 'You put the base on alert. Leave was canceled. The barracks lights came on.'
          : 'You kept the warning on the watch floor. The rest of the base slept.',
      )
    }
    c.order = value
  }
  c.phase = 'waiting'
  c.answered = s.time
  s.alerts.shift()
  return true
}

function resolve(s, c) {
  const raid = c.truth === 'bomber'
  const own = c.truth === 'ours'
  const alert = c.order === 'alert'
  c.headline = raid ? 'It was a Soviet bomber' : own ? 'It was one of ours' : 'No answer on ' + c.id
  c.report = raid
    ? bomberReport(c)
    : own
      ? 'An American bomber crew has checked in. NORAD has withdrawn the warning.'
      : c.day
        ? 'NORAD lifted the warning. Nobody ever established whose plane it was.'
        : 'NORAD can’t say whose plane it was. The warning stands.'
  if (c.review) {
    // No answer from the other aircraft. Only evidence the assigned people
    // actually obtained can become part of the regional picture.
    const match = c.review === 'records' ? own : raid
    c.headline = !match ? 'Still unidentified' : own ? 'U.S. flight confirmed' : 'Soviet bomber sighted'
    const evidence = {
      relief: raid
        ? 'The relief pilot saw a red star on the tail of a Bear.'
        : 'The relief pilot lost sight of the plane in cloud.',
      north: raid
        ? 'The plots join. A U.S. pilot in the next sector had identified a Soviet Bear on that track.'
        : 'There’s a gap in the plots. The two desks can’t establish that it was the same plane.',
      records: own
        ? 'A U.S. flight left late. Its amended flight plan matches the track.'
        : 'Identification checked every departure on the list. None matched.',
    }
    c.report = evidence[c.review]
    c.consequence = {
      relief:
        'The base will overlap shifts through Saturday. The pilot due home first gets another 1 min 36 sec.',
      north: 'The two desks will keep the files together. Boston can check them faster next time.',
      records:
        c.day === 6 ? 'Fighter shifts still change at the usual hour.' : 'Each sector keeps its own files.',
    }[c.review]
    c.effect = match ? change(s, 5, -6) : change(s, 0, 8)
  } else if (c.day === 6) {
    const phones = c.order === 'phones'
    c.consequence = phones
      ? raid
        ? 'The warning came through while Mae was talking to her husband. The chief had to cover her desk.'
        : 'Mae reached her husband before the radio bulletin. He kept the children home.'
      : 'Mae finally got home on the phone. Her husband had already packed the car.'
    c.effect = phones ? change(s, raid ? -3 : 3, 0) : change(s, raid ? 4 : 0, 8)
    s.crisis.families = phones
  } else if (c.day === 8) {
    const sent = c.order === 'send'
    c.consequence = sent
      ? 'The chief got “attack confirmed” struck from the briefing before it left the room.'
      : 'The first copy went out saying an attack was under way. The correction followed it to every base.'
    c.effect = sent ? change(s, 0, -5) : change(s, -5, 8)
    s.crisis.correction = sent
  } else {
    const ready = alert || c.relief === 'bring' || (c.day === 11 && s.crisis.correction)
    const strain = s.crisis.falseAlarm && c.day === 11 ? 8 : 0
    if (raid) {
      c.consequence = alert
        ? 'The commander was at his desk when the warning came. Every section answered him on the first call.'
        : ready
          ? 'Ruth and her crew took the calls while the duty officer woke the commander.'
          : 'The warning went to an empty office. Jean had to find the commander at home. He wants you at the inquiry.'
      if (!alert && c.day)
        c.consequence = ready
          ? 'The chief still had the commander’s private number from the briefing. He answered on the first ring.'
          : 'The warning went to an empty office. The duty officer had to find the commander at home. He wants you at the inquiry.'
      c.effect = change(s, (alert ? 7 : ready ? 1 : -9) + (c.early ? 3 : 0), ready ? -6 : 15)
    } else if (alert) {
      c.consequence = own
        ? 'Forty men came back from leave. Their bus had just pulled in when the order came to send them home.'
        : 'The commander has everyone staying on base. The bus left empty.'
      c.effect = change(s, own ? -3 : 0, 5, 6 + strain)
      if (own) s.crisis.falseAlarm = true
    } else {
      c.consequence = own
        ? 'The duty officer tore up the recall list. Nobody on leave ever heard about the scare.'
        : 'The duty officer put the unsigned message in his safe. The next watch has to live with the same doubt.'
      c.effect = change(s, own ? 3 : 0, own ? -6 : 6)
    }
    if (!c.day && raid)
      c.consequence += c.early ? ' Your early call bought time.' : ' Waiting cost nearly twenty minutes.'
    if (c.day === 11) s.crisis.last = raid && !ready ? 'inquiry' : alert && own ? 'recall' : 'relief'
  }
  journal(s, c.report + ' ' + c.consequence)
  interrupt(s, 'verdict')
}

function bomberReport(c) {
  return c.day
    ? 'NORAD confirms a Soviet bomber. It turned back without attacking.'
    : 'NORAD confirms the bomber. Fighters are up. No word yet on whether more are coming.'
}

export function tickIncidents(s) {
  if (!s.crisis) return
  if (s.time === 945 && s.crisis.staff) {
    const first = s.crisis.book[0]
    first.standDown =
      first.truth === 'bomber'
        ? 'NORAD reports the Soviet bomber turned back. All crews came home. No attack followed.'
        : 'NORAD lifted the warning. The aircraft is still unidentified.'
    journal(s, first.standDown)
    if ((s.tour.auto && s.tour.recall === 'quiet') || !s.tour.director.active) s.alerts.push('standDown')
  }
  const due = s.crisis.recalls.find((e) => !e.charged && e.shift === s.tour.shift)
  if (due) {
    due.charged = true
    const effect = change(s, 0, 0, due.cost)
    const incident =
      s.crisis.book.find((entry) => entry.flight && entry.flight.relief === due.shift) || s.crisis.book[0]
    const text =
      (incident.flight
        ? 'Extra duty over ' + incident.id + ' fell to the new watch. '
        : s.crisis.orlov
          ? 'The alert over 59 cost Ruth’s crew its rest. '
          : 'Ruth’s crew came in early for 59. ') +
      effect +
      '.'
    if (!incident.day) s.crisis.handover = text
    incident.entries.push({ at: s.time, text })
    s.tour.current.events.push({ at: s.time, text })
  }
  const c = liveCase(s)
  if (c?.phase !== 'waiting') return
  if (!c.day && s.time >= 282 && !c.relief) interrupt(s, 'relief')
  else if (s.time >= c.due) resolve(s, c)
}
