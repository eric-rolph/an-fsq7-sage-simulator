// A fictional reciprocal withdrawal. Coordinates are in the glass's 1,000-unit
// drawing space. Only the sector clock can move the three independent marks.
export function flightNow(s) {
  const c = s.crisis?.book.at(-1)
  return c?.phase === 'flight' && s.alerts[0] === 'incident' ? c.flight : null
}
const cap = (v) => Math.min(1, Math.max(0, v))
const bound = (v) => Math.max(0, Math.min(100, v))

function record(s, c, text) {
  c.entries.push({ at: s.time, text })
  s.tour.current.events.push({ at: s.time, text: 'Track ' + c.id + ' · ' + text })
}
function plane(id, name, x, y, vx, vy, tag) {
  return { id, name, x, y, vx, vy, tag, done: false, urgent: false, trail: [] }
}
function pilot(id, name, side, time) {
  const x = side < 0 ? 310 : 670
  return {
    ...plane(id, name, x - side * 70, side < 0 ? 493 : 635, side * 3, side * 2.5, 'UP'),
    field: x,
    left: time,
    release: 0,
    leaving: false,
    late: false,
  }
}
export function openFlight(s, c, draw) {
  const first = s.crisis.book.find((e) => e.day === 0)
  const absent = first?.air && !first.air.saved ? first.air.hurt : null
  const tired = (draw & 16) === 0 ? 'TOM' : 'JACK'
  const extra = c.early ? 10 : 0
  const veteran = c.day && first?.flight?.witness && !first.flight.crossed
  const short = (c.day ? 24 : 36) + extra + (s.crisis.families ? 8 : 0)
  const long = (c.day ? 51 : 70) + extra + (veteran ? 10 : 0)
  const start = c.early ? 755 : c.day ? 622 : 670
  c.phase = 'flight'
  c.flight = {
    stage: 'live',
    line: 395,
    focus: c.id,
    known: false,
    // A wary crew may start to turn, then wait for a second concession.
    wary: c.truth === 'bomber' && !!(draw & 64 || (c.day && !s.crisis.correction)),
    pledge: null,
    broken: false,
    witness: null,
    crossed: false,
    outbound: 0,
    alarm: false,
    planes: [
      plane(c.id, c.id, start, 208, -5, 0.85, 'UNK'),
      pilot('TOM', absent === 'TOM' ? 'Bill' : 'Tom', -1, tired === 'TOM' ? short : long),
      pilot('JACK', absent === 'JACK' ? 'Bill' : 'Jack', 1, tired === 'JACK' ? short : long),
    ],
  }
  record(
    s,
    c,
    c.flight.planes
      .slice(1)
      .map((p) => p.name)
      .join(' and ') + ' are airborne.',
  )
}

export function canPledge(c) {
  const f = c.flight
  return (
    f.stage === 'live' &&
    f.known &&
    c.truth === 'bomber' &&
    !f.crossed &&
    !f.pledge &&
    !f.witness &&
    f.planes.some((p) => p.leaving && !p.late) &&
    f.planes.slice(1).some((p) => !p.leaving)
  )
}
function leave(s, c, p, late) {
  p.leaving = true
  p.late = late
  p.urgent = false
  p.tag = late ? 'DIV' : 'HOME'
  p.fromY = p.y
  record(s, c, late ? p.name + ' ran out of time and diverted.' : 'You sent ' + p.name + ' home.')
  const f = c.flight
  if (f.planes.slice(1).every((q) => q.leaving)) {
    if (!f.witness && !f.crossed && c.truth !== 'ours') f.unseen = true
    if (f.pledge && !f.broken && !f.crossed) {
      f.kept = true
      record(s, c, 'Both pilots withdrew in time. Boston kept its word.')
    }
  }
}
export function flightOrder(s, c, id) {
  const f = c.flight
  if (f.stage !== 'live') {
    if (id !== 'finish') return false
    c.phase = 'closed'
    c.closed = s.time
    const m = s.contacts.find((m) => m.incident)
    if (m) {
      delete m.incident
      m.until = s.time + 1
    }
    s.alerts.shift()
    s.outcome = s.selected = null
    return true
  }
  if (f.planes.some((p) => p.id === id)) {
    f.focus = id
    return true
  }
  if (id === 'passage' && f.focus === c.id && canPledge(c)) {
    f.pledge = s.time + 24
    record(
      s,
      c,
      'You promised safe passage. Both fighters must be on their way home in 3 minutes 12 seconds.',
    )
    return true
  }
  const p = f.planes.find((q) => q.id === f.focus)
  if (id !== 'home' || !p.field || p.leaving) return false
  leave(s, c, p, false)
  return true
}

function move(p) {
  p.trail.unshift([p.x, p.y])
  p.x += p.vx
  p.y += p.vy
}
function flyPilot(s, c, p) {
  if (p.done) return
  if (!p.leaving && --p.left <= 0) leave(s, c, p, true)
  if (!p.leaving) {
    // Independent drift around each pilot's original patch of sky.
    p.vx += (p.field - p.x) * 0.003
    p.vy += (560 - p.y) * 0.0025
    p.urgent = p.left <= 16
    move(p)
    return
  }
  const x = p.late ? (p.field < 500 ? 156 : 590) : p.field
  const y = p.late ? 720 : 815
  const distance = Math.hypot(x - p.x, y - p.y)
  const rise = Math.min(1, 11 / Math.max(distance, 1))
  p.vx += ((x - p.x) * rise - p.vx) * 0.34
  p.vy += ((y - p.y) * rise - p.vy) * 0.34
  move(p)
  // 59 responds to the departure on the glass, not to a button press.
  p.release = Math.max(p.release, cap((p.y - p.fromY) / (y - p.fromY)))
  if (Math.hypot(x - p.x, y - p.y) <= 12) {
    Object.assign(p, { x, y, done: true, vx: 0, vy: 0, release: 1, tag: p.late ? 'AWAY' : 'DOWN' })
    record(s, c, p.name + (p.late ? ' landed away from home.' : ' is down at home.'))
  }
}
function identify(s, c) {
  c.flight.known = true
  c.headline = { bomber: 'Soviet bomber', ours: 'American aircraft', open: 'Unidentified aircraft' }[c.truth]
  c.report =
    c.truth === 'open'
      ? 'No word from ' + c.id + '.'
      : 'NORAD confirms a ' + (c.truth === 'ours' ? 'U.S. aircraft.' : 'Soviet bomber.')
  record(s, c, c.report)
}
function flyOther(s, c) {
  const f = c.flight
  const [p, a, b] = f.planes
  if (p.done) return
  const was = p.tag
  const promise = f.pledge && !f.broken && !f.crossed
  const leaving = (a.late ? 0 : a.release) + (b.late ? 0 : b.release)
  // The captain decides for himself. A partial withdrawal can slow him
  // without persuading him. Breaking a pledge can reverse a tentative turn.
  const goodwill = leaving + (promise ? 0.92 : 0)
  let desire = cap(goodwill / (f.wary ? 2.55 : 0.99))
  if (leaving >= 1.3 || (promise && leaving > 0.25)) desire = 1
  if (!f.known || f.crossed || f.broken) desire = 0
  else if (c.truth === 'ours') desire = 1
  const lostTime = a.leaving && b.leaving && (a.late || b.late) && !f.witness && !promise
  const speed = f.crossed || f.broken ? -8 : lostTime && c.truth !== 'ours' ? -5 : desire * 12 - 5
  p.vx += (speed - p.vx) * 0.17
  p.vy += (0.55 + 3.1 * (1 - cap(Math.abs(p.vx) / 5)) - p.vy) * 0.21
  p.vy = Math.min(p.vy, Math.max(0, 372 - p.y))
  move(p)
  if (!f.crossed && p.x <= f.line) {
    f.crossed = true
    f.alarm = true
    record(s, c, c.id + ' crossed the sector limit. The alert went out.')
  }
  f.outbound = p.vx > 1 ? f.outbound + 1 : 0
  if (f.outbound >= 3 && !f.witness && !f.broken) {
    const witness = [a, b].find((q) => !q.leaving)
    if (witness) {
      f.witness = witness.name
      record(s, c, witness.name + ' saw ' + c.id + ' turn back.')
    }
  }
  p.urgent = !f.crossed && p.vx < 0 && p.x - f.line < 90
  p.tag = !f.known
    ? 'UNK'
    : f.crossed
      ? 'PAST'
      : f.outbound >= 3
        ? 'OUT'
        : p.vx > -2.3
          ? f.wary && !promise && leaving >= 0.85 && leaving < 1.3
            ? 'WAIT'
            : 'TURN'
          : 'IN'
  if (p.tag === 'WAIT' && was !== p.tag) record(s, c, c.id + ' slowed but is still coming in.')
  if (p.x >= 852 || p.x <= 130) {
    p.done = true
    p.urgent = false
    p.tag = f.crossed ? 'PAST' : 'CLEAR'
    p.vx = p.vy = 0
  }
}

function closeFlight(s, c) {
  const f = c.flight
  f.stage = 'ending'
  const late = f.planes.slice(1).filter((p) => p.late)
  const blind = f.unseen && c.truth !== 'ours'
  f.alarm = !!(f.crossed || f.broken || blind)
  c.order = f.alarm ? 'alert' : 'standDown'
  c.standDown = f.crossed
    ? c.id + ' crossed the limit. NORAD put the sector on alert.'
    : blind
      ? 'Both fighters left before the turn. NORAD kept the alert in force.'
      : f.witness
        ? f.witness + ' saw ' + c.id + ' turn back. NORAD lifted the alert.'
        : 'The American crew turned home. NORAD lifted the alert.'
  const home =
    late.length === 2
      ? 'Both pilots had to land away from home.'
      : late.length
        ? late[0].name + ' had to divert. ' + f.planes.slice(1).find((p) => !p.late).name + ' made it home.'
        : 'Both pilots made it home.'
  const cost = (f.alarm ? 14 : 0) + 4 * late.length
  if (cost) {
    f.relief = s.tour.shift + 1
    s.crisis.recalls.push({ shift: f.relief, cost })
  }
  const delta = (f.crossed ? -10 : blind ? -4 : 5) - 2 * late.length - (f.broken ? 4 : 0)
  s.world.trust = bound(s.world.trust + delta)
  s.tour.current.trust = s.world.trust
  s.world.worry = bound(s.world.worry + (f.alarm ? 12 : -5) + late.length * 3)
  c.consequence =
    home + (cost ? ' The next crew comes in early. Fatigue +' + cost + '.' : ' The next crew gets its rest.')
  record(s, c, c.standDown + ' ' + c.consequence)
}

export function tickFlight(s, c) {
  const f = c.flight
  if (!f.known && s.time - c.at >= 8) identify(s, c)
  if (f.pledge === s.time && !f.kept && !f.crossed) {
    f.broken = f.alarm = true
    record(s, c, 'Your guarantee expired with a fighter still up. The captain turned inland again.')
  }
  for (const p of f.planes.slice(1)) flyPilot(s, c, p)
  flyOther(s, c)
  if (f.planes.every((p) => p.done)) closeFlight(s, c)
}
