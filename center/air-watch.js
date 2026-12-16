// A fictional conversation. The marks on the glass are actors and recipients.
// Only the order in which the player passes calls affects their story.
export const pilots = ['TOM', 'JACK']
export const desks = ['NORAD', 'RESCUE']
export const pilotName = (id) => (id === 'TOM' ? 'Tom' : 'Jack')
export const activeAir = (s) => {
  const c = s.crisis?.book.at(-1)
  return c?.phase === 'air' ? c.air : null
}
export const traveling = (s) => !!activeAir(s)?.move
export function openAir(s, c, draw) {
  const first = s.crisis.book.find((e) => e.day === 0)?.air
  c.phase = 'air'
  c.air = {
    stage: 'warning',
    focus: null,
    move: null,
    patches: [],
    rush: false,
    summit: !c.day && c.truth === 'bomber',
    heardCaptain: false,
    recalled: (draw & 64) === 0,
    firm: ((draw & 64) === 0) !== ((draw & 160) === 160),
    hurt: pilots[(draw >> 4) & 1],
    // A pilot who was never found cannot speak on a subsequent watch.
    absent: first && !first.saved ? first.hurt : null,
    rescueTime:
      c.early || (c.day === 11 && (s.crisis.families || (s.crisis.orlov?.promise && s.crisis.orlov.returned)))
        ? 2
        : 1,
    commandTime: 1,
    turns: 0,
    beat: 0,
  }
}

function note(s, c, text) {
  c.entries.push({ at: s.time, text })
  s.tour.current.events.push({ at: s.time, text: 'Track ' + c.id + ' · ' + text })
}
const clamp = (n) => Math.max(0, Math.min(100, n))
function consequences(s, confidence, strain, fatigue = 0) {
  const w = s.world
  w.trust = clamp(w.trust + confidence)
  w.worry = clamp(w.worry + strain)
  s.tour.current.trust = w.trust
  if (fatigue)
    w.fatigue.forEach((n, i) => {
      w.fatigue[i] = clamp(n + fatigue)
    })
}

export function patchFor(a, desk) {
  return a.patches.find((p) => p.desk === desk)
}
export function dueIn(a, desk) {
  return (desk === 'NORAD' ? a.commandTime : a.rescueTime) - a.turns
}
export function canRush(s, a) {
  return a.stage === 'calls' && !a.rush && !a.patches.length && s.lines > 0
}
export function voiceName(c, id) {
  if (c.id === id) return 'Orlov'
  return c.air.absent === id ? 'Bill' : pilotName(id)
}
function move(s, a, kind) {
  a.move = { kind, from: s.time, to: s.time + 8 }
  a.focus = null
}

export function airOrder(s, id) {
  const c = s.crisis.book.at(-1),
    a = activeAir(s)
  if (!a || a.move || s.alerts[0] !== 'incident') return false
  if (a.stage === 'ending') {
    if (id !== 'finish') return false
    c.phase = 'closed'
    c.closed = s.time
    const contact = s.contacts.find((m) => m.incident)
    if (contact) {
      delete contact.incident
      contact.until = s.time + 1
    }
    s.alerts.shift()
    s.selected = null
    s.outcome = null
    return true
  }
  if (a.stage === 'warning') {
    if (id === c.id) {
      if (a.focus === id) return false
      a.focus = id
      return true
    }
    if (a.focus !== c.id || !['alert', 'wait'].includes(id)) return false
    c.order = id
    a.commandTime = id === 'alert' || (c.day && s.crisis.correction) ? 2 : 1
    if (id === 'alert') {
      consequences(s, 0, 12, 8)
      note(s, c, 'The command staff came in. Leave was canceled.')
    } else note(s, c, 'You kept the duty crew alone on the phones.')
    move(s, a, 'answer')
    return true
  }
  if (a.stage === 'general') {
    if (id === c.id || pilots.includes(id)) {
      if (id === c.id) a.heardCaptain = true
      a.focus = id
      return true
    }
    if (!['hold', 'trust'].includes(id) || (id === 'trust' && !a.heardCaptain)) return false
    a.advice = id
    note(
      s,
      c,
      id === 'trust'
        ? 'You vouched for Orlov. The general called off the alert.'
        : 'You asked the general to keep the bases on alert.',
    )
    move(s, a, 'return')
    return true
  }
  if (id === 'rush') {
    if (!canRush(s, a)) return false
    a.rush = true
    s.lines--
    a.commandTime++
    a.rescueTime++
    consequences(s, 0, 0, 6)
    note(s, c, 'A second operator bought time for both calls. One priority line used.')
    return true
  }
  if (pilots.includes(id) || (a.summit && id === c.id)) {
    if (a.focus === id) return false
    if (id === c.id) a.heardCaptain = true
    a.focus = id
    return true
  }
  if (!desks.includes(id) || !a.focus || patchFor(a, id)) return false
  const p = { pilot: a.focus, desk: id, onTime: dueIn(a, id) > 0 }
  a.patches.push(p)
  move(s, a, 'patch')
  return true
}

function confirm(s, c) {
  const a = c.air
  a.stage = 'calls'
  c.headline =
    c.truth === 'bomber'
      ? 'Soviet bomber confirmed'
      : c.truth === 'ours'
        ? 'An American aircraft'
        : 'Identity unknown'
  c.report =
    c.truth === 'bomber'
      ? 'NORAD confirms a Soviet bomber.'
      : c.truth === 'ours'
        ? 'NORAD confirms an American aircraft.'
        : 'NORAD still has no name for the aircraft.'
  note(s, c, c.report)
  if (c.order === 'alert' && c.truth === 'ours') {
    s.crisis.falseAlarm = true
    consequences(s, -3, 6)
  }
  if (c.order === 'alert' && c.truth === 'bomber') consequences(s, 4, 0)
}

function connect(s, c) {
  const a = c.air,
    p = a.patches.at(-1)
  const who = voiceName(c, p.pilot),
    hurt = pilotName(a.hurt)
  a.turns++
  if (a.summit) {
    const captain = p.pilot === c.id
    if (p.desk === 'NORAD') {
      a.promised = captain && p.onTime
      a.clear = !captain && p.onTime
      a.update = !p.onTime
        ? 'The general heard the report of an attack first.'
        : captain
          ? 'The general heard Orlov promise to turn back.'
          : who + ' told the general both men are alive. The general wants the Soviet captain’s word, too.'
    } else {
      a.held = !captain && p.onTime
      a.update = a.held
        ? who + ' stopped the report of a missing fighter at the base.'
        : 'The base reported a missing fighter. Both men are still up.'
    }
    note(s, c, a.update)
    if (a.patches.length === 2) {
      a.stage = 'general'
      a.saved = true
      a.alarm = !a.clear && !a.held
      if (a.alarm) note(s, c, 'A report of an American loss reached Division. Both men were alive.')
    } else if (p.desk === 'NORAD' && dueIn(a, 'RESCUE') <= 0)
      a.update += ' The base has already reported a missing fighter.'
    return
  }
  const direct = p.pilot === a.hurt
  // The second scene is a disputed stand-down on the last Saturday.
  // A direct witness can clear the rumor. The other pilot has the base's reply.
  if (p.desk === 'NORAD') {
    a.clear = direct
    a.alarm = !direct || !p.onTime
    a.update = direct
      ? p.onTime
        ? who + ' stopped the attack warning before it went out.'
        : who + ' corrected the story. The warning had already gone out.'
      : 'NORAD heard ' + who + '’s secondhand report. The attack warning went out.'
  } else if (!c.day) {
    a.saved = direct && p.onTime
    a.update = a.saved
      ? 'Rescue has ' + hurt + ' on the line. They’re going out for him.'
      : direct
        ? 'Rescue got ' + hurt + '’s last words too late.'
        : 'Rescue heard ' + who + ' instead of ' + hurt + '. They’ve lost contact with him.'
  } else {
    a.held = !direct && p.onTime
    a.update = a.held
      ? 'The base heard ' + who + '’s warning. The relief crew stayed at their posts.'
      : 'The relief crew left before the base got the message. Your watch has to stay on.'
  }
  note(s, c, a.update)
  if (!patchFor(a, 'NORAD') && dueIn(a, 'NORAD') <= 0) a.alarm = true
  if (a.patches.length < 2) return
  a.stage = 'ending'
  const clear =
    c.truth === 'bomber'
      ? 'The bomber turned back.'
      : c.truth === 'ours'
        ? 'The American plane continued home.'
        : 'The unknown left the sector.'
  const response = a.alarm
    ? a.clear
      ? 'The attack warning went out and was recalled.'
      : 'The false attack warning reached every base.'
    : 'No attack warning went out.'
  const last = c.day
    ? a.held
      ? 'The relief crew is on duty.'
      : 'Your crew is working a second shift.'
    : a.saved
      ? 'Rescue picked up ' + hurt + '. Both pilots are safe.'
      : 'They found an empty parachute. ' + hurt + ' is missing.'
  c.standDown = clear + ' ' + response
  c.consequence = last
  const ok = c.day ? a.held : a.saved
  if (c.day) s.crisis.last = a.alarm ? 'inquiry' : a.held ? 'relief' : 'extended'
  consequences(
    s,
    (a.alarm ? -8 : 4) + (ok ? 2 : -6),
    (a.alarm ? 14 : -5) + (ok ? 0 : 14),
    ok ? 0 : c.day ? 24 : 10,
  )
  note(s, c, c.standDown + ' ' + last)
}

function turnBack(s, c) {
  const a = c.air
  a.stage = 'ending'
  const trust = a.advice === 'trust'
  const facts = a.promised && !a.alarm
  // The captain's orders were fixed at the start of this watch. A later
  // change in Moscow may keep him out regardless of Boston's advice.
  c.departure = a.recalled ? 'The bomber turned back.' : 'The bomber flew on into the next sector.'
  c.standDown = (a.recalled ? 'Orlov kept his word. ' : 'Moscow changed his orders. ') + c.departure
  if (trust) {
    c.consequence = a.recalled
      ? 'The general released the crews. Both Americans came home.'
      : 'The general had to recall every crew he’d just released. You’re due at the inquiry.'
    consequences(
      s,
      a.recalled ? (facts ? 7 : 2) : facts ? -6 : -12,
      a.recalled ? -10 : 18,
      a.recalled ? 0 : 14,
    )
  } else {
    c.consequence = a.recalled
      ? 'Both pilots came home. The extra watch cost your day crew its rest.'
      : 'The general had everyone in the room when Orlov called back. The day crew lost its rest.'
    s.crisis.recalls.push({ shift: 1, cost: 18 })
    consequences(s, a.recalled ? 0 : 6, 4)
  }
  if (a.alarm) {
    consequences(s, -6, 8)
    c.consequence += ' Division had to retract the report of a loss.'
  }
  s.crisis.orlov = { trusted: trust, promise: facts, returned: a.recalled }
  note(s, c, c.standDown + ' ' + c.consequence)
}

// An accepted call takes eight eight-second ticks on the existing sector clock.
// A reload can land on any one of them. No frame callback makes a decision.
export function tickAir(s) {
  const a = activeAir(s)
  if (!a?.move) return
  const c = s.crisis.book.at(-1)
  if (s.time < a.move.to) return
  const kind = a.move.kind
  a.move = null
  a.beat++
  if (kind === 'return') turnBack(s, c)
  else if (kind === 'answer') confirm(s, c)
  else connect(s, c)
}
