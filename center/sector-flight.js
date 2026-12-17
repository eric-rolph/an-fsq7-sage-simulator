import { acquisition, acquireOrder, finishScan } from './acquisition.js'
import { resolved } from './station-controls.js'
// One fictional incident, observed from several seats. All distances are in
// drawing units. Reports come from the register or a pilot in sight of the
// track. The aircraft never reads the player's orders or the alert state.
import { record, plane, pilot, move, flyPilot, leave } from './flight-motion.js'
import { openingRow } from './plot-continuity.js'

const clamp = (v) => Math.max(0, Math.min(100, v))
export const lookTime = 15
// A positive report spares the other sector a second comparison.
export const muster = (f) => (f.identity === 'bomber' ? 6 : 18)
export const afterWatch = (f) => f.turning || f.crossed || f.identity === 'ours'
export const seats = {
  acquire: 'Air surveillance',
  scanning: 'Air surveillance',
  coasting: 'Air surveillance',
  identification: 'Identification',
  senior: 'Senior director',
  weapons: 'Weapons director',
  intercept: 'Intercept director',
  cockpit: 'Fighter pilot',
  region: 'NORAD region',
  recovery: 'Intercept director',
  report: 'Watch report',
}
export const holds = (seat) => ['acquire', 'identification', 'cockpit', 'region'].includes(seat)
const pilots = (f) => f.planes.slice(1)
const available = (f) => pilots(f).filter((p) => !p.leaving)
export const observer = (f) => pilots(f).find((p) => p.id === f.assigned)
const readyIn = (f) => (f.fastCheck ? 10 : 22)
export const toLine = (f) => Math.max(0, Math.ceil((f.planes[0].x - f.line) / 5))

export function openSector(s, c, draw) {
  const short = (c.day ? 24 : 36) + (c.early ? 10 : 0) + (s.crisis.reliefCrew ? 12 : 0)
  const long = (c.day ? 52 : 78) + (c.early ? 10 : 0)
  const tired = draw & 16 ? 'JACK' : 'TOM'
  // The earlier course is a clue, not an infallible forecast.
  const inbound = !!(draw & 64)
  const straight = inbound !== ((draw & 12) === 12)
  const start = c.early ? 755 : c.day ? 655 : 690
  const row = s.crisis.station && !c.day && c.early ? openingRow(s) : 208
  c.phase = 'flight'
  c.headline = 'Unidentified aircraft'
  c.flight = {
    seat: 'identification',
    stage: 'live',
    focus: c.id,
    line: 395,
    fastCheck: !!s.crisis.crossCheck,
    straight,
    turn: inbound ? null : 458 + (draw & 32),
    known: false,
    crossed: false,
    alarm: false,
    planes: [
      plane(c.id, c.id, start, row, -5, 0.85, 'UNK'),
      pilot('TOM', 'Tom', -1, tired === 'TOM' ? short : long),
      pilot('JACK', 'Jack', 1, tired === 'JACK' ? short : long),
    ],
  }
  // The pilot who can get there sooner has less time left. Keep the
  // home fields independent of their starting positions.
  for (const p of pilots(c.flight))
    Object.assign(
      p,
      p.id === tired ? { x: 650, y: 470, vx: -2.5, vy: 0 } : { x: 276, y: 673, vx: 0.7, vy: -1 },
    )
  if (s.panel) {
    // The situation display changes to the patrol area on assignment.
    Object.assign(s.panel, { expansion: 1, x: 4, y: 4, blank: false })
    if (c.day !== 4) {
      const target = c.flight.planes[0]
      if (c.day === 9) Object.assign(target, { x: 595, vy: 1.9 })
      if (c.day === 11) Object.assign(target, { y: 350, vy: -1.9 })
      c.flight.fix = acquisition(c, s.crisis.seed)
      c.flight.seat = 'acquire'
      record(
        s,
        c,
        'Surveillance · ' +
          (c.flight.fix.points.length === 3 ? 'Three' : 'Two') +
          ' returns at the end of track ' +
          c.id +
          '.',
      )
    }
  }
  record(s, c, 'Surveillance · Identification has no match yet.')
}

export function openMidweek(s, id) {
  const day = s.watch
  const sighting = day === 4
  // Derive a separate incident draw without taking a byte from Oct 22, 24
  // or 27. Cloud on the 25th makes an inconclusive sighting more likely.
  const draw = Math.imul(s.crisis.seed ^ day, 0x9e3779b1) >>> 24
  const truth = ['bomber', 'ours', 'open', sighting ? 'ours' : 'open'][draw % 4]
  const c = { day, id, truth, at: s.time, entries: [] }
  s.crisis.book.push(c)
  s.alerts.push('incident')
  openSector(s, c, draw)
  const f = c.flight
  const mark = f.planes[0]
  if (!sighting) {
    // The first usable plot is already close to the boundary. The pilot
    // overlap and cross-sector search arranged earlier in the week matter.
    f.midweek = 'cloud'
    if (!f.fix) mark.x = 595
    record(s, c, 'Surveillance · Low cloud over the coast. Five minutes twenty seconds to handoff.')
    return
  }

  // On Saturday the player takes over in the middle of a sighting. One
  // pilot is heading home. The other has less than a full look remaining.
  const [lead, spare] = pilots(f).sort((a, b) => a.left - b.left)
  f.midweek = 'lowFuel'
  f.visual = true
  f.seat = 'cockpit'
  // Identification was already checking the approach when the pilot
  // called in. Stay for markings and that report can reach Region too.
  f.request = 'neighbor'
  f.due = s.time + 9
  f.assigned = f.focus = lead.id
  f.sight = lead.name
  mark.tag = '4 ENG'
  Object.assign(lead, {
    x: mark.x,
    y: mark.y + 144,
    vx: mark.vx,
    vy: mark.vy,
    left: 12,
    urgent: true,
    tag: 'EYES',
  })
  Object.assign(spare, { leaving: true, fromY: spare.y, tag: 'HOME' })
  record(s, c, 'Identification · Waiting on the next sector’s earlier plots.')
  record(s, c, 'Intercept director · ' + spare.name + ' is already on the way home.')
  record(s, c, lead.name + ' to Boston · Four engines. No markings visible yet.')
}

// A journal can stop mid-call, on a live plot, or after a completed sortie.
// Never re-run its orders under different rules. Preserve completed outcomes
// and any actual flights including aircraft already on the way home.
export function upgradeSector(s) {
  s.crisis.sector = true
  const c = s.crisis.book.at(-1)
  if (!c || !['flight', 'air'].includes(c.phase)) return
  const prior = c.flight
  if ((prior || c.air).stage === 'ending') {
    c.flight = prior || { planes: [], stage: 'ending', alarm: c.air.alarm }
    c.flight.seat = 'report'
    c.flight.archived = true
    c.phase = 'flight'
    return
  }
  openSector(s, c, (s.crisis.seed >>> (c.day ? 24 : 0)) & 255)
  const f = c.flight
  if (prior) {
    f.planes = prior.planes
    f.focus = prior.focus
    f.crossed = prior.crossed
    if (prior.known && c.truth !== 'open') identify(s, c, c.truth, 'Earlier watch')
    if (f.planes[0].vx > 0 || prior.witness) f.turn = 1000
    if (f.known || f.crossed || f.planes[0].done || !available(f).length) refer(s, c)
  }
  if (c.air) delete c.air
  record(s, c, 'Change of watch · Boston has the plot. Only the American pilots are on the radio.')
}

function identify(s, c, identity, source) {
  const f = c.flight
  if (f.known) return
  f.known = true
  f.identity = identity
  if (!f.planes[0].done) f.planes[0].tag = identity === 'ours' ? 'USAF' : 'BEAR'
  c.headline = identity === 'ours' ? 'US aircraft' : 'Soviet bomber'
  c.report = source + ' · ' + c.headline + ' identified.'
  record(s, c, c.report)
}

function check(s, c) {
  const f = c.flight
  if (f.reply || !f.request || s.time < f.due) return
  if (f.request === 'plans') {
    if (c.truth === 'ours') {
      f.reply = 'A late flight plan matches ' + c.id + '. It’s an American flight.'
      identify(s, c, 'ours', 'Identification')
    } else f.reply = 'Flight plans checked the amendments. Still no match.'
  } else {
    f.reply = f.straight
      ? 'The next sector tracked a steady course inland.'
      : 'The next sector saw two turns along the coast.'
  }
  record(s, c, 'Identification · ' + f.reply)
}

function refer(s, c) {
  const f = c.flight
  f.seat = 'region'
  f.focus = c.id
  f.assigned = null
  const evidence = f.known
    ? c.headline
    : f.sight
      ? 'Four engines. No positive identification.'
      : 'Radar contact only. No identification.'
  record(s, c, 'Boston to Region · ' + evidence)
}

function regionOrder(s, c, id) {
  const f = c.flight
  f.guard = id === 'guard'
  f.relieve = !!afterWatch(f)
  f.ready = f.guard && !f.relieve ? s.time + muster(f) : null
  if (f.ready) f.called = s.time
  f.seat = 'recovery'
  f.focus = available(f).sort((a, b) => a.left - b.left)[0]?.id || c.id
  if (f.relieve) {
    const fatigue = s.world.fatigue
    if (s.crisis.station) {
      // The plant and the currently assigned crew share the same array.
      fatigue.forEach((n, i) => {
        fatigue[i] = clamp(n + (f.guard ? -12 : 6))
      })
    } else s.world.fatigue = fatigue.map((n) => clamp(n + (f.guard ? -12 : 6)))
    record(
      s,
      c,
      f.guard
        ? 'Region · The next watch comes in early. Current crew fatigue −12.'
        : 'Region · Boston stays through the change. Current crew fatigue +6.',
    )
    return
  }
  record(
    s,
    c,
    f.guard
      ? 'Region · Call in the extra watch for the handoff.'
      : 'Region · Leave the next sector on normal staffing.',
  )
}

function assign(s, c, p) {
  const f = c.flight
  const old = observer(f)
  if (old) leave(s, c, old, false)
  f.assigned = p.id
  p.tag = 'ID'
  record(s, c, seats[f.seat] + ' · ' + p.name + ' takes the visual check.')
  f.seat = 'intercept'
}

export function sectorOrder(s, c, id) {
  const f = c.flight
  if (f.seat === 'coasting' || f.seat === 'scanning') return false
  if (f.seat === 'acquire') {
    if (!resolved(s.panel, f.fix) || !acquireOrder(s, c, id)) return false
    if (id !== 'scan') s.panel.expansion = 1
    return true
  }
  if (f.planes.some((p) => p.id === id)) {
    f.focus = id
    return true
  }
  const p = available(f).find((p) => p.id === f.focus)
  switch (f.seat) {
    case 'identification':
      if (!['plans', 'neighbor'].includes(id)) return false
      f.request = id
      f.due = s.time + (id === 'plans' ? 16 : readyIn(f))
      record(
        s,
        c,
        id === 'plans'
          ? 'Identification · Check late flight plans.'
          : 'Identification · Compare earlier plots with the next sector.',
      )
      f.seat = 'senior'
      break
    case 'senior':
      if (!['visual', 'radar'].includes(id) || (id === 'visual' && !available(f).length)) return false
      f.visual = id === 'visual'
      record(
        s,
        c,
        f.visual
          ? 'Senior director · Get a visual identification.'
          : 'Senior director · Keep the track on radar. Release the fighters.',
      )
      if (f.visual) f.seat = 'weapons'
      else {
        for (const q of available(f)) leave(s, c, q, false)
        f.seat = 'intercept'
        if (f.reply) refer(s, c)
      }
      break
    case 'weapons':
      if (!p || id !== 'assign') return false
      assign(s, c, p)
      break
    case 'intercept':
    case 'recovery':
      if (!p) return false
      if (id === 'assign' && f.assigned && p.id !== f.assigned && !f.sight) assign(s, c, p)
      else if (id === 'home') {
        leave(s, c, p, !!p.committed)
        if (p.id === f.assigned) refer(s, c)
      } else return false
      break
    case 'cockpit':
      if (!['shape', 'closer'].includes(id)) return false
      if (id === 'closer') {
        f.inspect = s.time + lookTime
        f.seat = 'intercept'
        record(s, c, observer(f).name + ' · Staying for the markings.')
      } else {
        record(s, c, observer(f).name + ' · Four engines. Breaking off without a tail marking.')
        leave(s, c, observer(f), false)
        refer(s, c)
      }
      break
    case 'region':
      if (!['guard', 'routine'].includes(id)) return false
      regionOrder(s, c, id)
      break
    default:
      return false
  }
  return true
}

function alongTrack(s, c) {
  const f = c.flight
  const p = f.planes[0]
  if (p.done) return
  if (f.turn && p.x <= f.turn && !f.crossed) f.turning = true
  if (f.turning) {
    p.vx += (7 - p.vx) * 0.14
    p.vy += (0.5 + 3 * (1 - Math.min(1, Math.abs(p.vx) / 5)) - p.vy) * 0.18
  }
  move(p)
  if (!f.crossed && p.x <= f.line) {
    f.crossed = true
    f.crossedAt = s.time
    f.alarm = f.identity !== 'ours'
    f.handoffTime = muster(f)
    f.covered = !!f.ready && f.ready <= s.time
    if (f.alarm && !f.covered) {
      f.called ??= s.time
      f.gapUntil = f.ready || s.time + f.handoffTime
      record(s, c, 'Region · Handoff incomplete. Boston still has the track.')
    }
    record(
      s,
      c,
      'Surveillance · ' +
        c.id +
        ' crossed the handoff line. ' +
        (!f.alarm
          ? 'American flight on file.'
          : f.covered
            ? 'Extra watch already in place.'
            : 'Relief was late.'),
    )
  }
  p.urgent = !f.turning && !f.crossed && toLine(f) <= muster(f)
  p.tag = f.identity === 'ours' ? 'USAF' : f.identity === 'bomber' ? 'BEAR' : f.sight ? '4 ENG' : 'UNK'
  if (p.x >= 846 || p.x <= 146) {
    p.done = true
    p.urgent = false
    p.vx = p.vy = 0
    p.tag = f.crossed ? 'PAST' : 'OUT'
    record(s, c, 'Surveillance · ' + c.id + (f.crossed ? ' passed to the next sector.' : ' turned away.'))
  }
}

// Converge on a readable offset from the mark. Arrival, cloud cover
// and time left aloft govern what can reach the desk.
function closeOnMark(p, mark) {
  const dx = mark.x - p.x,
    dy = mark.y + 144 - p.y
  const rate = Math.min(1, 15 / Math.max(1, Math.hypot(dx, dy)))
  p.vx += (dx * rate - p.vx) * 0.48
  p.vy += (dy * rate - p.vy) * 0.48
  move(p)
  return Math.hypot(dx, dy) < 38
}

// Project solely from the visible course and fighter motion. Never consult
// the sealed identity, planned turn or weather outcome in a preview.
export function arrivalEstimate(f, pilot) {
  const mark = { ...f.planes[0], trail: [] }
  const p = { ...pilot, trail: [] }
  for (let ticks = 1; ticks < p.left; ticks++) {
    move(mark)
    if (mark.x >= 846 || mark.x <= 146) return null
    if (closeOnMark(p, mark)) return ticks
  }
  return null
}

function observe(s, c, p) {
  const f = c.flight
  const mark = f.planes[0]
  p.left = Math.max(0, p.left - 1)
  if (!p.left && !p.committed) {
    if (!f.inspect) {
      leave(s, c, p, true)
      refer(s, c)
      return
    }
    p.committed = true
    p.tag = 'ALT'
    record(s, c, p.name + ' · Committed to the alternate field to finish the check.')
  }
  p.urgent = p.left <= lookTime
  const inSight = closeOnMark(p, mark)
  if (!f.sight && inSight && !mark.done) {
    f.sight = p.name
    if (!f.identity) mark.tag = '4 ENG'
    f.seat = 'cockpit'
    f.focus = p.id
    p.tag = 'EYES'
    record(s, c, p.name + ' to Boston · Four engines. No markings visible yet.')
  }
  if (f.inspect && s.time >= f.inspect && !mark.done) {
    f.observed = c.truth
    if (c.truth === 'open') {
      f.lost = true
      record(s, c, p.name + ' to Boston · Lost in cloud. No markings seen.')
    } else if (f.known) record(s, c, p.name + ' to Boston · US markings confirmed.')
    else identify(s, c, c.truth, p.name + ' to Boston')
    if (p.committed) leave(s, c, p, true)
    refer(s, c)
  }
}

function closeSector(s, c) {
  const f = c.flight
  f.stage = 'ending'
  f.seat = 'report'
  const late = pilots(f).filter((p) => p.late)
  const missed = f.alarm && !f.covered
  const recall = f.guard ? 8 : 0
  const delay = missed ? f.gapUntil - f.crossedAt : 0
  const cost = recall + (missed ? (f.ready ? 4 : 16) : 0) + late.length * 4
  const extra = missed
    ? 'Boston covered ' + delay * 8 + ' seconds past handoff.'
    : f.alarm
      ? 'The next sector was ready for the handoff.'
      : f.relieve
        ? f.guard
          ? 'The next crew relieved Boston early.'
          : 'Boston worked through the change.'
        : f.guard
          ? 'The extra watch came in but never took the track.'
          : 'The extra watch stayed home.'
  c.order = f.alarm ? 'alert' : 'standDown'
  const name = f.known ? c.headline : f.sight ? 'Four engines, markings unknown' : 'Unidentified aircraft'
  c.headline = name
  c.report = name + ' · ' + (f.crossed ? 'Crossed the line' : 'Turned away')
  c.standDown = c.id + (f.crossed ? ' crossed the line. ' : ' turned away. ') + extra
  const home =
    late.length === 2
      ? 'Both fighters diverted.'
      : late.length
        ? late[0].name + ' diverted. ' + pilots(f).find((p) => !p.late).name + ' got home.'
        : 'Both fighters landed at home.'
  c.consequence = home + (cost ? ' Next shift fatigue +' + cost + '.' : ' The next shift gets its rest.')
  if (cost) {
    f.relief = s.tour.shift + 1
    s.crisis.recalls.push({ shift: f.relief, cost })
  }
  const verified = f.request === 'plans' && f.observed === 'ours'
  const delta =
    (verified ? 8 : f.known ? 5 : f.sight ? 1 : -2) +
    (missed ? -Math.ceil((10 * delay) / f.handoffTime) : f.alarm ? 4 : 0) -
    2 * late.length
  s.world.trust = clamp(s.world.trust + delta)
  s.tour.current.trust = s.world.trust
  s.world.worry = clamp(s.world.worry + (missed ? 14 : f.known ? -5 : 4) + 3 * late.length)
  f.cost = cost
  if (verified) record(s, c, 'Identification · Two independent matches. Three extra points of confidence.')
  record(s, c, c.standDown + ' ' + c.consequence)
}

export function tickSector(s, c) {
  const f = c.flight
  if (f.seat === 'coasting' && s.time >= f.fix.until) {
    f.seat = 'identification'
    record(s, c, 'Surveillance · Recovered ' + c.id + '. The patrol has lost 48 seconds.')
  }
  check(s, c)
  if (f.gapUntil === s.time) record(s, c, 'Region · The next watch has the track. Boston released.')
  alongTrack(s, c)
  for (const p of pilots(f)) {
    if (p.id === f.assigned) observe(s, c, p)
    else flyPilot(s, c, p)
    if (!p.leaving && !f.assigned && p.tag !== 'UP') p.tag = 'UP'
  }
  if (f.seat === 'scanning') finishScan(s, c)
  if (
    !['region', 'recovery'].includes(f.seat) &&
    (f.planes[0].done || (f.visual === false && f.reply) || (!available(f).length && f.visual !== false))
  )
    refer(s, c)
  // A player may deliberately run straight through a decision. The duty
  // crew then takes the track, and pilots divert when their clocks expire.
  if (f.seat === 'region' && f.planes[0].done) {
    f.seat = 'recovery'
    f.guard = false
  }
  if (f.planes.every((p) => p.done)) closeSector(s, c)
}
