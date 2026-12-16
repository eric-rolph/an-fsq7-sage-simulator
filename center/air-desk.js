import { airFrame } from './air-art.js'
import { pilots, desks, voiceName, patchFor, dueIn, canRush } from './air-watch.js'

const deskName = (c, id) => (id === 'NORAD' ? 'NORAD' : c.day || c.air.summit ? 'Base' : 'Rescue')
const available = (a) => desks.filter((d) => !patchFor(a, d))
const isPilot = (id) => pilots.includes(id)
const selectedPilot = (a) => isPilot(a.focus) && !a.move

export function airCue(c) {
  const a = c.air
  if (c.day || a.move) return null
  if (a.stage === 'warning') return a.focus ? null : 'airUp'
  if (a.summit) {
    if (a.stage === 'ending') return a.recalled ? 'airTurn' : null
    if (a.focus === c.id) return 'airCaptain'
    if (a.focus === 'TOM') return 'airTom'
    if (a.focus === 'JACK') return 'airJack'
    return a.stage === 'general' ? 'airWait' : a.turns ? null : 'airSoviet'
  }
  if (a.stage === 'ending') return a.saved ? 'airHome' : 'airLost'
  if (!selectedPilot(a)) {
    if (a.turns) return null
    return { ours: 'airOurs', bomber: 'airBear', open: 'airOpen' }[c.truth]
  }
  const name = a.focus === 'TOM' ? 'tom' : 'jack'
  if (a.focus !== a.hurt) return name + 'Fear'
  return name + (a.turns ? 'Safe' : 'Help')
}
function deskStatus(c, id) {
  const a = c.air
  if (a.stage === 'warning') return a.move ? 'ON LINE' : 'CALL'
  if (!patchFor(a, id)) {
    const left = dueIn(a, id)
    return left < 1 ? 'LATE' : left === 1 ? '1 CALL' : left + ' CALLS'
  }
  if (a.move && a.patches.at(-1).desk === id) return 'ON LINE'
  if (a.summit) {
    if (id === 'NORAD') return a.promised ? 'PLEDGE' : a.clear ? 'SAFE' : 'LATE'
    return a.held ? 'SAFE' : 'MISSING'
  }
  if (id === 'NORAD') return a.clear ? 'CLEAR' : 'ALARM'
  if (c.day) return a.held ? 'HELD' : 'LATE'
  return a.saved ? 'SENT' : 'SEARCH'
}
function pilotLabel(c, id) {
  const a = c.air
  if (a.stage === 'warning') return 'UP'
  if (a.stage === 'ending') {
    if (!c.day && !a.summit && id === a.hurt) return a.saved ? 'SAFE' : 'MISSING'
    return 'HOME'
  }
  if (!c.day && !a.summit && a.saved && id === a.hurt) return 'RESCUE'
  return a.focus === id ? 'TALK' : 'CALL'
}
export function responseFrame(s, view, c) {
  const a = c.air
  const labels = {
    [c.id]: [
      c.id,
      a.stage === 'ending'
        ? 'OUT'
        : a.stage === 'warning'
          ? 'RPT'
          : a.summit
            ? 'USSR'
            : c.truth === 'open'
              ? 'UNK'
              : 'ID',
    ],
  }
  for (const id of pilots) labels[id] = [voiceName(c, id).toUpperCase(), pilotLabel(c, id)]
  for (const d of desks)
    if (d === 'NORAD' || a.stage !== 'warning') labels[d] = [deskName(c, d).toUpperCase(), deskStatus(c, d)]
  const during = a.move ? (s.time - a.move.from + (view.phase || 0)) / (a.move.to - a.move.from) : 0
  const part = view.reduced ? 0 : Math.floor(during * 24) / 24
  const progress = Math.min(1, (a.beat + part) / (a.summit ? 4 : 3))
  const waiting = a.stage === 'warning'
  const guides =
    a.move || a.stage === 'ending'
      ? []
      : waiting || a.stage === 'general'
        ? [c.id]
        : a.focus
          ? available(a)
          : a.summit
            ? [c.id, ...pilots]
            : pilots
  const links = a.patches.map((p) => [p.pilot, p.desk])
  if (waiting && (a.focus || a.move)) links.push([c.id, 'NORAD'])
  return airFrame(s, view, {
    id: c.id,
    stage: a.stage,
    progress,
    selected: a.focus,
    guides,
    links,
    labels,
    returning: a.summit && a.recalled && progress > 0.75,
    active: a.move ? links.at(-1) || [] : [],
    muted: [],
    frame: c.at + a.beat,
  })
}
export function patchBoard(c) {
  const a = c.air
  const side = (desk) => {
    const p = patchFor(a, desk)
    const from = p ? voiceName(c, p.pilot) : ''
    const value = deskStatus(c, desk)
    const link = !p && a.focus && a.stage === 'calls'
    const title = link ? 'Connect ' + voiceName(c, a.focus) + ' to ' + deskName(c, desk) : deskName(c, desk)
    return `<button data-act="air" data-value="${desk}" title="${title}" ${link ? '' : 'disabled'} class="line-state ${p ? 'connected' : ''} ${['1 CALL', 'ALARM', 'LATE'].includes(value) ? 'urgent' : ''}">
       <span>${deskName(c, desk)}<b>${link ? 'Connect ›' : from}</b></span>
       <strong>${value}</strong></button>`
  }
  if (a.stage === 'warning')
    return `<div class="flight-state"><small>US Air Force</small><strong>Two fighters airborne</strong><span>${pilots.map((id) => voiceName(c, id)).join(' &amp; ')}</span></div>`
  return `<div class="air-lines">${side('NORAD')}${side('RESCUE')}</div>`
}

function saturday(c, a) {
  const name = voiceName(c, a.focus)
  return a.focus === a.hurt
    ? name + ' · “I’ve got both of our men. Nobody’s been hit. Somebody tell headquarters.”'
    : name + ' · “The base just sent our relief home. Tell them we’re still up here, for Pete’s sake.”'
}
function immediate(c, a) {
  const d = available(a)
  if (!d.length) return ''
  const first = d.map((id) => deskName(c, id)).join(' or ')
  if (a.focus) {
    return (
      'Touch ' +
      first +
      ' to put ' +
      voiceName(c, a.focus) +
      ' through. Touch another pilot to listen instead.'
    )
  }
  if (a.summit)
    return a.turns
      ? 'Choose a voice for ' + first + '. Touch ' + c.id + ', Tom or Jack.'
      : 'Touch ' + c.id + ' to hear the Soviet captain. Touch Tom or Jack to hear your men.'
  return a.turns
    ? 'Touch a pilot, then ' + first + '.'
    : 'Touch either pilot to listen. Only connecting a call costs time.'
}

export function airSlip(s, c, { slip, key }) {
  const a = c.air,
    id = c.id
  const ticket = (heading, body, hint = '', actions = '') =>
    slip(
      'Track ' + id + ' · Air defense',
      heading,
      '<p>' + body + '</p>' + (hint ? '<p class="pencil">' + hint + '</p>' : ''),
      actions,
      'Fiction',
      'incident-ticket',
    )
  if (a.move) {
    if (a.move.kind === 'return')
      return ticket(
        a.advice === 'trust' ? 'The alert is off' : 'The alert stays on',
        'The general has taken your advice. Both pilots are still waiting for word from ' + id + '.',
      )
    const last = a.patches.at(-1)
    return last
      ? ticket(
          voiceName(c, last.pilot) + ' to ' + deskName(c, last.desk),
          'The switchboard is putting the call through.',
        )
      : ticket(
          c.order === 'alert' ? 'The base is on alert' : 'The duty crew stays on',
          c.order === 'alert'
            ? 'The command staff are coming in. The duty officer has canceled leave.'
            : 'The commander is still at home. Your duty officer has the only phone.',
        )
  }
  if (a.stage === 'warning') {
    if (!a.focus)
      return ticket(
        'Two fighters are up',
        c.day
          ? 'NORAD has another possible bomber. ' +
              (a.absent
                ? 'Bill has taken ' + (a.absent === 'TOM' ? 'Tom' : 'Jack') + '’s place.'
                : 'Tom and Jack are back on your screen.')
          : 'Tom and Jack are in the air. NORAD has asked them about 59. Should the colonel put the base on alert?',
        'Touch ' + id + ' on the scope to take the call.',
      )
    const extra = c.day && s.crisis.correction
    return ticket(
      'Call in the command staff?',
      extra
        ? 'The chief still has the commander’s private line. You have time for two calls either way.'
        : 'Call them in and you’ll have time for two calls before NORAD issues a warning. With the duty crew alone, you get one.',
      'Calling everyone in cancels leave and tires your crew.',
      '<div class="key-row send-choices">' +
        key('air', 'Alert the base<small>Two calls</small>', 'alert') +
        key('air', 'Stay on watch<small>' + (extra ? 'Two calls' : 'One call') + '</small>', 'wait') +
        '</div>',
    )
  }
  if (a.stage === 'general') {
    if (!a.heardCaptain)
      return ticket(
        'The Soviet captain is calling',
        'The general wants your advice. You can keep the base on alert or hear the captain out.',
        'Touch ' + id + ' to hear him before you decide.',
        key('air', 'Keep the alert · Day fatigue +18', 'hold'),
      )
    const testimony = a.promised
      ? 'The general heard Orlov’s promise himself.'
      : 'The general has only your word for Orlov’s promise.'
    const loss = a.alarm ? ' Division still thinks you lost a man.' : ' Both Americans are accounted for.'
    return ticket(
      'Do you believe Orlov?',
      testimony + loss,
      (a.firm ? 'Orlov says Moscow has signed his orders.' : 'Orlov says Moscow may change his orders.') +
        ' If you’re wrong, the general will have to call everyone back.',
      '<div class="key-row send-choices">' +
        key('air', 'Vouch for him<small>End the alert</small>', 'trust') +
        key('air', 'Keep the alert<small>Day fatigue +18</small>', 'hold') +
        '</div>',
    )
  }
  if (a.stage === 'ending' && a.summit) {
    return ticket(
      a.recalled ? 'Orlov kept his word' : 'Orlov had new orders',
      c.departure + ' ' + c.consequence,
      '',
      key('air', 'Return to the sector', 'finish', 'primary'),
    )
  }
  if (a.stage === 'ending') {
    return ticket(
      c.day
        ? a.held
          ? 'The relief crew stayed'
          : 'You have the next watch'
        : a.saved
          ? 'Both pilots safe'
          : voiceName(c, a.hurt) + ' is missing',
      c.standDown + ' ' + c.consequence,
      a.alarm ? 'Division wants your account of the false warning.' : 'Headquarters has the pilot’s account.',
      key('air', 'Return to the sector', 'finish', 'primary'),
    )
  }
  const standby = c.day
    ? 'NORAD has a report that one of our pilots was hit. The base is about to send the relief crew home.'
    : 'NORAD heard that a pilot was hit. Rescue needs the man in trouble. Who should hear him first?'
  const heading = a.focus ? voiceName(c, a.focus) + ' on the line' : a.update ? 'One call left' : c.headline
  let body = a.update || standby
  if (a.summit)
    body =
      a.update ||
      'The base thinks it lost a fighter. NORAD wants to hear what the Soviet pilot intends to do. Each can hear one voice.'
  if (a.focus) {
    if (a.summit)
      body =
        a.focus === c.id
          ? patchFor(a, 'NORAD')
            ? 'The base needs an American pilot to settle the report of a loss.'
            : dueIn(a, 'RESCUE') === 1 && !patchFor(a, 'RESCUE')
              ? 'Orlov wants NORAD. If he goes first, the base will report a missing fighter.'
              : 'He wants the general at NORAD to hear his promise to turn back.'
          : patchFor(a, 'RESCUE')
            ? 'He can tell NORAD both men are safe. Only Orlov can speak for Moscow.'
            : 'The base thinks it lost a man. An American pilot can correct that report.'
    else if (c.day) body = saturday(c, a)
    else if (a.focus === a.hurt)
      body = a.saved
        ? 'Rescue has him. NORAD still needs his own account.'
        : a.clear
          ? 'He cleared up the attack report. Rescue still needs him.'
          : 'He needs Rescue. NORAD also wants to ask him directly if he was hit.'
    else body = 'He heard a shout. He can’t confirm an attack or speak for the other pilot.'
  }
  const rush =
    canRush(s, a) && desks.some((id) => dueIn(a, id) === 1)
      ? key('air', 'Gain time · Use 1 line and tire the crew', 'rush', 'query')
      : ''
  return ticket(heading, body, immediate(c, a), rush)
}
