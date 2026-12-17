import { seats, lookTime, muster, afterWatch, observer, toLine, arrivalEstimate } from './sector-flight.js'

const duration = (n) => new Date(8000 * n).toISOString().slice(14, 19)
const language = { HOME: 'Returning', DOWN: 'Home', DIV: 'Diverting', AWAY: 'Diverted' }

export function flightCue(c) {
  const f = c.flight
  if (f.stage === 'ending') return null
  if (f.seat === 'identification' && !c.day) return 'idCheck'
  if (f.sight) {
    const cue = { open: 'lost', bomber: 'bear', ours: 'ours' }[f.observed] || 'visual'
    return cue + f.sight
  }
  return ['senior', 'weapons'].includes(f.seat) && f.planes.slice(1).every((p) => !p.leaving)
    ? 'watchPair'
    : null
}

// Keep the keys mounted while their clocks change, including keyboard focus.
export function flightBoard(c) {
  return (
    '<div class="flight-bank">' +
    c.flight.planes
      .map(
        (p) =>
          '<button data-act="air" data-value="' +
          p.id +
          '"><span>' +
          (p.field ? p.name : 'Track ' + p.id) +
          '</span><strong></strong><small></small></button>',
      )
      .join('') +
    '</div>'
  )
}

export function updateBoard(root, c, time) {
  const f = c.flight
  for (const [i, p] of f.planes.entries()) {
    const button = root.firstElementChild.children[i]
    const assigned = p.id === f.assigned
    const waiting = !i && f.gapUntil > time
    const caption = waiting
      ? 'Boston holds'
      : i
        ? p.leaving
          ? 'USAF'
          : p.committed
            ? 'Alternate'
            : assigned
              ? 'On check'
              : 'To divert'
        : f.crossed || f.turning
          ? f.identity === 'bomber'
            ? 'Bear'
            : f.identity === 'ours'
              ? 'USAF'
              : 'Radar'
          : 'To line'
    const status = waiting
      ? duration(f.gapUntil - time)
      : i
        ? p.leaving
          ? language[p.tag]
          : duration(p.left)
        : f.crossed
          ? 'Across'
          : f.turning
            ? p.done
              ? 'Clear'
              : p.vx > 1
                ? 'Outbound'
                : 'Turning'
            : duration(toLine(f))
    button.setAttribute('aria-pressed', String(f.focus === p.id))
    button.classList.toggle('urgent', p.urgent || (!i && f.alarm))
    button.classList.toggle('safe', p.tag === 'DOWN' || (!i && f.turning))
    button.querySelector('strong').textContent = status
    button.querySelector('small').textContent = caption
  }
}

function evidence(c) {
  const f = c.flight
  if (f.identity === 'bomber' && !f.sight) return 'The earlier watch identified a Soviet bomber.'
  if (f.identity === 'bomber')
    return f.sight + ' saw a red star on the tail. He reports a Soviet Bear bomber.'
  if (f.identity === 'ours')
    return f.observed === 'ours'
      ? f.sight + ' saw US markings.'
      : f.reply || 'The previous watch identified a US aircraft.'
  if (f.lost) return f.sight + ' lost sight in cloud. Four engines, no markings.'
  if (f.sight) return f.sight + ' saw four engines. We still don’t know whose plane it is.'
  return f.reply || 'No pilot saw the aircraft.'
}

export function flightSlip(s, c, { slip, key }, options = {}) {
  const f = c.flight,
    id = c.id
  const [mark, ...pilots] = f.planes
  const up = pilots.filter((p) => !p.leaving)
  const selected = up.find((p) => p.id === f.focus)
  const lead = observer(f)
  const action = (value, title, detail = '') =>
    key('air', title + (detail ? '<small>' + detail + '</small>' : ''), value)
  const pair = (a, b) => '<div class="key-row send-choices">' + a + b + '</div>'
  const card = (heading, body, hint = '', actions = '') =>
    slip(
      (f.seat === 'cockpit' ? f.sight + ' · ' : f.seat === 'report' ? '' : 'Your seat · ') + seats[f.seat],
      heading,
      '<p>' + body + '</p>' + (hint ? '<p class="pencil">' + hint + '</p>' : ''),
      actions,
      'Track ' + id,
      'incident-ticket seat-ticket',
    )
  const home = selected
    ? action('home', selected.committed ? 'End the check' : 'Bring ' + selected.name + ' home')
    : ''
  const check =
    f.reply ||
    (f.request === 'plans'
      ? 'Identification is checking late flight plans.'
      : 'The next sector is checking its earlier plots.')
  const select =
    'Touch ' +
    up.map((p) => p.name).join(' or ') +
    ' on the scope. At zero a pilot has to land away from home.'
  const recall = selected ? 'At zero, ' + selected.name + ' has to land away from home.' : select
  if (f.stage === 'ending') {
    const again = options.retry ? key('retryFlight', 'Fly again', '', 'primary') : ''
    const next = key('air', 'Return to the sector', 'finish', again ? '' : 'primary')
    return card(
      c.headline,
      (f.fix?.ok === false ? 'The first return cost each pilot 48 seconds. ' : '') +
        c.standDown +
        ' ' +
        c.consequence,
      options.comparison || (again ? 'Try the same watch. Dashes trace your last flight.' : ''),
      again ? pair(again, next) : next,
    )
  }
  if (f.seat === 'scanning')
    return card(
      'Watch the returns',
      'The patrol is still flying. Look for a change in position.',
      'Next plot · ' + duration(f.fix.until - s.time),
    )
  if (f.seat === 'coasting')
    return card(
      'That return faded',
      'The patrol is holding while Surveillance recovers ' + id + '.',
      'Time to the next fix · ' + duration(f.fix.until - s.time),
    )
  if (f.seat === 'identification')
    return card(
      'Who’s flying ' + id + '?',
      (f.fix && !f.fix.ok
        ? 'Surveillance recovered ' + id + '. The patrol lost 48 seconds.'
        : f.midweek === 'cloud'
          ? 'Cloud over the coast. A pilot may have only a glimpse.'
          : c.day
            ? 'It’s Saturday. The pilots have less time today.'
            : 'Surveillance cleared the duplicate name.') +
        ' Boston and the next sector both see an unknown heading inland.',
      'A late flight plan could identify a US plane. Earlier radar plots could tell you if it’s been turning back.',
      pair(
        action('plans', 'Flight plans', 'Check for a match'),
        action('neighbor', 'Next sector', f.fastCheck ? 'Joint review ready' : 'See earlier course'),
      ),
    )
  if (f.seat === 'senior')
    return card(
      f.known ? 'Verify the match?' : 'Send a pilot to look?',
      check +
        (up.length === 2
          ? ' Two US fighters are on patrol.'
          : ' Only ' + up[0].name + ' is still on patrol.'),
      'A pilot could see the markings. With radar alone you can keep tracking ' +
        id +
        ' and release the patrol now.',
      pair(
        action('visual', 'Get a visual', 'Use a fighter'),
        action('radar', 'Radar only', 'Release patrol'),
      ),
    )
  if (f.seat === 'weapons') {
    const first = up
      .slice()
      .sort((a, b) => Math.hypot(a.x - mark.x, a.y - mark.y) - Math.hypot(b.x - mark.x, b.y - mark.y))[0]
    const longest = up.slice().sort((a, b) => b.left - a.left)[0]
    const eta = selected && arrivalEstimate(f, selected)
    const estimate = !eta
      ? 'On this course he’ll have to divert before he can get a look.'
      : 'On this course, about ' +
        duration(eta) +
        ' to reach ' +
        id +
        '. ' +
        (selected.left <= eta + lookTime
          ? 'Staying for markings would cost him his home field.'
          : 'He should have time for the markings and still get home.')
    return card(
      selected ? selected.name + ' for the check?' : 'Pick a fighter',
      up.length === 2
        ? first.name +
            (first === longest
              ? ' is closer and has more time.'
              : ' is closer. ' + longest.name + ' can stay up longer.') +
            ' A good look at the markings takes two minutes once the pilot gets there.'
        : 'Only ' + first.name + ' is still on patrol.',
      selected ? estimate : select,
      selected ? action('assign', 'Assign ' + selected.name + ' to ' + id) : '',
    )
  }
  if (f.seat === 'cockpit')
    return card(
      'Can you see the tail?',
      f.midweek === 'lowFuel'
        ? 'Your relief is already heading home. You can make out four engines through the cloud. You have ' +
            duration(Math.max(0, lead.left)) +
            ' left for a landing at home.'
        : f.identity === 'ours'
          ? 'Boston found a US flight plan that fits. Can you confirm the markings?'
          : 'You can see the wings through a break in the clouds. Boston can hand off the track faster if you can identify the plane.',
      lead.left <= lookTime
        ? 'Staying two more minutes means landing away from home.'
        : 'Your clock shows how long you have to get back to your own field.',
      pair(
        action('closer', 'Stay with him', '2 min for markings'),
        action('shape', 'Break off', 'Report four engines'),
      ),
    )
  if (f.seat === 'region') {
    if (afterWatch(f)) {
      const status = f.crossed
        ? 'The track has crossed.'
        : f.turning
          ? id + ' is turning away.'
          : 'The patrol can come home.'
      return card(
        'Relieve Boston early?',
        evidence(c) + ' ' + status,
        'Give Boston a break now or keep the next crew rested. Current fatigue ' +
          Math.max(...s.world.fatigue) +
          '.',
        pair(
          action('guard', 'Relieve Boston', '−12 now · +8 next'),
          action('routine', 'Keep Boston', '+6 now · rest next'),
        ),
      )
    }
    const late = toLine(f) < muster(f)
    const hint = late
      ? 'Relief is already late. Calling now limits the cost if ' + id + ' crosses.'
      : (f.identity === 'bomber'
          ? 'With a pilot ID, the next crew needs only 0:48.'
          : 'Relief needs 2:24 to check an unknown.') +
        ' If ' +
        id +
        ' turns away, the duty crew is enough.'
    return card(
      'Staff the next sector?',
      evidence(c) + (f.request === 'neighbor' && f.sight && f.reply ? ' ' + f.reply : ''),
      hint,
      pair(
        action('guard', 'Call in relief', late ? '+8 · +4 if across' : '+8 fatigue'),
        action('routine', 'Duty crew', '+16 if across'),
      ),
    )
  }
  if (f.seat === 'intercept' && lead) {
    const spare = up.find((p) => p !== lead)
    const other = selected && selected !== lead
    const swap = other && !f.sight
    const hint = lead.committed
      ? 'The pilot will land at the alternate field after his report.'
      : other
        ? swap
          ? 'Switching sends ' + lead.name + ' home. Or release ' + selected.name + ' now.'
          : recall
        : spare
          ? 'Touch ' + spare.name + ' to release the spare fighter before his clock runs out.'
          : 'Watch the dotted trail. Bringing ' + lead.name + ' home now ends the check.'
    return card(
      f.sight ? lead.name + ' is looking for markings' : lead.name + ' is closing on ' + id,
      check,
      hint,
      swap ? pair(action('assign', 'Switch to ' + selected.name), home) : home,
    )
  }
  if (f.seat === 'intercept')
    return card(
      'Watching on radar',
      check,
      'The patrol is heading home. Region gets the report as soon as the check comes back.',
    )
  const notice =
    f.gapUntil > s.time
      ? 'Boston is still covering ' + id + '. The clock shows how long until the next sector takes over.'
      : f.crossed
        ? 'The next sector has the track.'
        : f.turning
          ? id + ' is turning away.'
          : f.identity === 'ours'
            ? 'US flight confirmed. No extra coverage needed.'
            : f.guard
              ? s.time >= f.ready
                ? 'The next sector is ready to take ' + id + '.'
                : 'The next sector is calling in its extra watch.'
              : 'The duty crew will take the handoff if ' + id + ' crosses the dashed line.'
  return up.length
    ? card('Bring the fighters home', notice, recall, home)
    : card('Watch the handoff', notice, 'Follow the trails to the fields. Use 64× to run ahead.')
}
