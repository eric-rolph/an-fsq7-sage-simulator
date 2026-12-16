import { canPledge } from './flight-model.js'

const duration = (n) => new Date(8000 * n).toISOString().slice(14, 19)
const language = {
  UNK: 'Unknown',
  IN: 'Inbound',
  WAIT: 'Slowing',
  TURN: 'Turning',
  OUT: 'Outbound',
  CLEAR: 'Clear',
  PAST: 'Across',
  HOME: 'Returning',
  DOWN: 'Landed',
  AWAY: 'Diverted',
  DIV: 'Diverting',
}

export function flightCue(c) {
  if (c.day) return null
  const f = c.flight
  if (!f.known) return 'airUp'
  if (c.truth !== 'bomber') return f.stage === 'ending' ? null : c.truth === 'ours' ? 'airOurs' : 'airOpen'
  if (f.broken || f.crossed) return null
  if (f.planes[0].done || (f.witness && (!f.pledge || f.kept))) return 'airTurn'
  return f.planes[0].trail.length < 16 ? 'airSoviet' : 'airCaptain'
}

// The three keys stay mounted while their clocks change. A countdown must
// never interrupt a key press or reset keyboard focus.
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
    const active = !p.leaving && p.field
    const countdown = !i && f.pledge && !f.kept && !f.broken && !f.crossed
    const caption = active
      ? 'to divert'
      : countdown
        ? 'to withdraw'
        : i
          ? 'USAF'
          : f.known
            ? { bomber: 'Soviet', ours: 'USAF', open: 'Unknown' }[c.truth]
            : 'NORAD'
    const status = active ? duration(p.left) : countdown ? duration(f.pledge - time) : language[p.tag]
    button.setAttribute('aria-pressed', String(f.focus === p.id))
    button.classList.toggle('urgent', p.urgent || !!countdown || (!i && f.alarm))
    button.classList.toggle('safe', p.tag === 'DOWN' || p.tag === 'CLEAR')
    button.querySelector('strong').textContent = status
    button.querySelector('small').textContent = caption
  }
}
export function flightSlip(s, c, { slip, key }, options = {}) {
  const f = c.flight
  const id = c.id
  const [other, ...pilots] = f.planes
  const selected = pilots.find((p) => p.id === f.focus)
  const up = pilots.filter((p) => !p.leaving)
  const gone = pilots.find((p) => p.leaving)
  const card = (heading, body, hint = '', actions = '') =>
    slip(
      'Track ' + id + ' · ' + (c.headline || 'Unidentified'),
      heading,
      '<p>' + body + '</p>' + (hint ? '<p class="pencil">' + hint + '</p>' : ''),
      actions,
      f.stage === 'ending' ? 'Result' : 'Fictional incident',
      'incident-ticket',
    )
  if (f.stage === 'ending') {
    const outcome = f.crossed
      ? 'Sector alert'
      : f.alarm
        ? 'No witness'
        : pilots.some((p) => p.late)
          ? 'Diversion'
          : 'All clear'
    const again = options.retry ? key('retryFlight', 'Fly again', '', 'primary') : ''
    const next = key('air', 'Return to the sector', 'finish', again ? '' : 'primary')
    return card(
      f.broken ? 'Boston broke its word' : outcome,
      c.standDown + ' ' + c.consequence,
      options.comparison ||
        (again ? 'Fly again with the same crews. Dashed lines show your previous flight.' : ''),
      again ? '<div class="key-row">' + again + next + '</div>' : next,
    )
  }
  const names = pilots.map((p) => p.name).join(' and ')
  const american = c.truth === 'ours' && f.known
  const pledge = f.pledge && !f.kept && !f.broken && !f.crossed
  let heading = 'Will ' + id + ' turn back?'
  let body =
    'If ' +
    id +
    ' crosses the dashed line, NORAD sounds the alert. Sending one fighter home may get ' +
    id +
    ' to turn back.'
  let hint =
    'Touch ' + pilots[0].name + ' or ' + pilots[1].name + '. Their clocks show how long they can stay.'
  let action = ''
  if (f.crossed || f.broken) {
    heading = f.broken ? 'Orlov turned inland' : id + ' crossed the limit'
    body = f.broken
      ? 'A fighter stayed up past the deadline. The captain has abandoned the deal.'
      : 'NORAD has put the sector on alert. Every base has to keep its night crew.'
    hint = up.length
      ? 'Bring ' + up.map((p) => p.name).join(' and ') + ' home before time runs out.'
      : 'Use 64× to see where the flights end.'
  } else if (american) {
    heading = 'It’s one of ours'
    body = 'The American crew is turning back on its own. NORAD has canceled the alert.'
    hint = up.length
      ? 'Bring ' + up.map((p) => p.name).join(' and ') + ' home before they have to divert.'
      : 'Watch the two fields at the bottom of the scope.'
  } else if (up.length === 0) {
    heading = f.witness ? f.witness + ' confirmed the turn' : 'Both fighters have left'
    body = f.witness
      ? id + ' is heading out. NORAD has enough to lift the alert.'
      : 'Neither pilot stayed to see the turn. Even if ' +
        id +
        ' turns back, NORAD will keep the bases on alert.'
    hint = 'Follow the last part of each flight. Use 64× to speed up the clock.'
  } else if (f.witness) {
    heading = f.witness + ' saw the turn'
    body =
      id +
      ' is heading back. ' +
      (pledge ? 'Your promise lasts until the clock on ' + id + ' runs out.' : 'NORAD can lift the alert.')
    hint =
      selected && !selected.leaving
        ? selected.name + ' can come home.'
        : 'Touch ' + up[0].name + ' to bring him home.'
  } else if (pledge) {
    heading = 'Safe passage promised'
    body =
      'You gave the captain your word. Both pilots must head home before the clock on ' + id + ' runs out.'
    hint = 'Watch for the turn. Wait too long and the captain will turn inland again.'
  } else if (gone) {
    heading =
      other.tag === 'WAIT'
        ? id + ' is hesitating'
        : other.tag === 'TURN'
          ? id + ' is turning'
          : gone.name + (gone.late ? ' had to divert' : gone.done ? ' is home' : ' is heading home')
    body = gone.late
      ? gone.name + ' ran out of time. ' + up[0].name + ' can still make it home.'
      : 'The last fighter can confirm a turn for NORAD. If ' +
        up[0].name +
        ' leaves too soon, the alert stays on.'
    hint =
      other.tag === 'WAIT'
        ? 'Offer safe passage or bring ' + up[0].name + ' home without confirmation.'
        : 'Watch ' + id + ' and ' + up[0].name + '’s clock. The pilot will divert at zero.'
  } else if (c.day) {
    body = names + ' are back over the coast. A shorter watch leaves less time to bring them home.'
  }
  if (selected && !selected.leaving) {
    action = key('air', 'Bring ' + selected.name + ' home', 'home', 'primary')
    if (!gone && !american && !f.broken && !f.crossed && !pledge && !f.witness)
      hint = 'Keep one pilot up to see the turn. At zero, a pilot has to land away from home.'
  }
  if (canPledge(c)) {
    if (f.focus === id) {
      body =
        'Orlov may turn sooner if you promise safe passage. You’ll have 3:12 to bring ' +
        up[0].name +
        ' back or Orlov will head inland again.'
      hint =
        other.tag === 'WAIT'
          ? 'He’s still coming in. You can also bring ' + up[0].name + ' home and accept the alert.'
          : 'You can also wait and see if he turns on his own.'
      action = key('air', 'Promise safe passage', 'passage', 'primary')
    } else if (!action) {
      action = key('air', 'Review safe passage', id)
    } else {
      hint += ' Touch ' + id + ' for safe passage.'
    }
  }
  if (selected?.leaving && up.length && !action) hint += ' Touch ' + up[0].name + ' to recall him.'
  return card(heading, body, hint, action)
}
