import { icon, reduce } from '../art.js'
import { Sound } from '../sound.js'
import { mountGlass } from './glass.js'
import { FloorChannel } from './floor-channel.js'
import * as cast from './picture-voice.js'
import * as midnightCast from './midnight-voice.js'
import * as incidentCast from './incident-voice.js'
import * as airCast from './air-voice.js'
import { activeAir, traveling } from './air-watch.js'
import { airCue, patchBoard } from './air-desk.js'
import { flightNow } from './flight-model.js'
import { flightBoard, flightCue, updateBoard } from './flight-desk.js'
import { incidentCue, status, readback } from './incident-desk.js'
import { onCall, latest } from './incident-model.js'
import { atDesk, nightCue, nightPlan, nightOrders, touchOpening, crewTransfer } from './midnight.js'
import { siteName, siteRecords, networkHTML } from './shared-display.js'
import { clips as deskClips } from './watch-floor.js'
import {
  current,
  create,
  save,
  restore,
  issue,
  advance,
  slot,
  earlierSlot,
  crewEstimate,
  nextStop,
  clock,
  stamp,
  answered,
  selectedAll,
  subject,
} from './picture-model.js'
import { frame, key, consoleSlip, taskStrip } from './picture-console.js'
import * as panels from './picture-panels.js'
import { dispatches } from './sector-duties.js'

const $ = (id) => document.getElementById(id)
const set = (id, html) => {
  if ($(id)._content !== html) {
    $(id).innerHTML = html
    $(id)._content = html
  }
}
const tool = (id, name, k = id) =>
  `<button data-act="${k}" title="${name}" aria-label="${name}">${icon(id)}</button>`
document.body.className = 'picture-game'
document.body.innerHTML = `<main id="scope-room" class="instrument">
<header class="picture-head"><button class="badge" data-act="menu" aria-label="Watch menu">${icon('star')}<span>SAGE<small>Boston Air Defense Sector</small></span></button>
<div class="watch-clock"><span id="calendar"></span><time id="now"></time></div>
<div id="timer"></div><div class="round-keys"><button data-act="audio" id="audio"></button>${tool('help', 'Field guide', 'guide')}</div></header>
<div class="picture-stage">
<section class="picture-metal metal" aria-label="Situation display">
<div class="visor"><div class="barrel"><div class="lip"><canvas width="1000" height="1000" id="glass" aria-label="Sector tracks. Select a symbol or use the Track index."></canvas></div></div></div>
<span class="sd-tag" id="screen-label">SD • 02</span><button class="power-tag" data-act="incidentLog" disabled><i></i> ON LINE</button>
<div class="scope-keys">${key('map', 'Map')}${key('trails', 'History')}${key('grid', 'Grid')}${key('index', 'Index')}${key('display', 'Display')}</div></section>
<section class="picture-desk" aria-label="Air surveillance">
<div id="crew-bar"></div>
<div id="network"></div>
<div id="queue"></div>
<button id="headset" data-act="replay" aria-label="Replay intercom"></button>
<div id="copy" aria-live="polite"></div>
<div id="handover"></div>
</section>
</div>
<footer class="picture-foot"><span>DC–02   /   Stewart AFB</span><span id="custody"></span><button data-act="log">Duty log  ›</button></footer>
</main>
<dialog id="brief" aria-labelledby="brief-title"></dialog>`
const dialog = $('brief'),
  voice = new FloorChannel(cast),
  night = new FloorChannel(midnightCast),
  intercom = new FloorChannel(incidentCast),
  radio = new FloorChannel(airCast),
  floor = new FloorChannel(),
  sound = new Sound()
let unavailable = false,
  broken = false
function store(k, v) {
  try {
    if (v == null) return localStorage.getItem(k)
    localStorage.setItem(k, v)
  } catch {
    unavailable = true
  }
}
const params = new URLSearchParams(location.search)
const prior = params.get('picture') === '1'
const preview = !prior && params.has('opening')
if (preview) {
  const log = document.querySelector('.picture-foot button')
  log.textContent = 'Exit preview ›'
  log.dataset.act = 'home'
}
const journal = prior ? earlierSlot : slot
const toss = () => crypto.getRandomValues(new Uint32Array(1))[0]
function withIncidents(watch) {
  if (!watch.crisis?.flight && !watch.done && watch.edition === 2) {
    if (watch.crisis) {
      if (!watch.crisis.response) issue(watch, 'response')
      issue(watch, 'flight')
    } else issue(watch, 'scenario', 'flight/' + toss())
    if (!preview && !broken) store(journal, save(watch))
  }
  return watch
}
function read() {
  if (preview && params.has('59')) {
    // A direct, unsaved seat at the first flight. Play the ordinary opening
    // orders so the campaign can continue from the same journal state.
    const demo = create()
    issue(demo, 'scenario', 'flight/' + (toss() >>> 2) * 4)
    touchOpening(demo, '47')
    issue(demo, 'file', 'post')
    nextStop(demo)
    touchOpening(demo, '59')
    return demo
  }
  if (preview) return withIncidents(create())
  const raw = store(journal)
  if (raw)
    try {
      return withIncidents(restore(raw))
    } catch {
      store(journal + '.recovery', raw)
      broken = true
    }
  return withIncidents(create(0, prior ? 1 : 2))
}
let s = read(),
  detailed = false,
  muted = store('sage.live.muted') === 'true',
  modal = '',
  running = false,
  rate = 8,
  last = performance.now(),
  fraction = 0
const view = { map: true, trails: true, grid: true, site: 'all', phase: 0, reduced: reduce.matches }
// Compression and preview comparisons are display settings, never tape orders.
let pausedFlight = false,
  flightRate = 16,
  flightStart = null,
  previousResult = ''
function syncFlight() {
  const f = flightNow(s)
  if (view.flight === f) return
  view.flight = f
  pausedFlight = false
  flightRate = 16
  fraction = 0
  last = performance.now()
  if (f) {
    running = false
    view.site = 'all'
    if (preview && !latest(s).day) flightStart = save(s)
  } else {
    flightStart = null
    previousResult = ''
  }
}
function retryFlight() {
  if (!flightStart || flightNow(s)?.stage !== 'ending') return
  const f = flightNow(s)
  previousResult = f.crossed ? 'crossed the line' : f.alarm ? 'no witness' : 'turned back'
  const home = f.planes.filter((p) => p.tag === 'DOWN').length
  previousResult = 'Previous flight · ' + previousResult + ' · ' + home + ' home'
  s = restore(flightStart)
  flightNow(s).previous = f.planes.map((p) => [[p.x, p.y], ...p.trail])
  view.trails = true
  heard = previous = ''
}
const opening = () =>
  !s.tour.auto && !s.done && (s.serial <= 3 || (s.edition === 2 && current(s)?.serial === 4 && !s.outcome))
function cue(name) {
  if (!muted) sound.cue(name)
}
function crewCue(k) {
  const variant = k === 'watch' ? s.watch : s.serial
  return s.tour.team + '-' + k + (variant % 2 ? '' : '2')
}
function line() {
  if (flightNow(s)) {
    if (modal) return null
    // An early turn can beat the end of Orlov's question at high speed.
    // Keep his caption until the recording ends without holding the clock.
    if (radio.active?.keys[0] === 'airCaptain') return 'airCaptain'
    return flightCue(latest(s))
  }
  if (onCall(s) && activeAir(s)) return modal ? null : airCue(latest(s))
  if (onCall(s)) return modal ? null : incidentCue(s)
  const early = nightCue(s, modal)
  if (early !== undefined) return early
  if (modal === 'news') return { 6: 'address', 11: 'saturday', 12: 'sunday' }[s.wire]
  if (modal === 'relief') return crewCue('watch')
  const desk = cast.deskCue(s, modal)
  if (desk) return desk
  if (modal || s.tour.auto || s.done) return null
  const t = current(s)
  if (s.outcome) return s.outcome.ok && s.outcome.serial === 1 ? 'posted' : null
  if (!t) return null
  if (t.serial === 1) return answered(s, t) ? 'identified' : 'first'
  if (t.serial === 2) return 'second'
  if (t.serial === 3) return answered(s, t) ? 'third' : null
  if (t.paper || t.marks.length || t.ready > s.time || (s.queue.length === 1 && t.serial % 3 === 0))
    return null
  return crewCue(s.queue.length > 1 ? 'rush' : 'new')
}
let previous = ''
let heard = ''
const recording = (k) =>
  airCast.clips[k] ?? incidentCast.clips[k] ?? midnightCast.clips[k] ?? cast.clips[k] ?? deskClips[k]
function play(force = false) {
  const k = line(),
    id = k ? k + '-' + s.serial : ''
  if (!force && id === previous) return
  previous = id
  radio.stop()
  intercom.stop()
  voice.stop()
  night.stop()
  floor.stop()
  sound.setSpeech(false)
  $('headset').classList.remove('talking')
  if (!k || muted || (!force && heard === id)) return
  heard = id
  const channel = airCast.clips[k]
    ? radio
    : incidentCast.clips[k]
      ? intercom
      : midnightCast.clips[k]
        ? night
        : cast.clips[k]
          ? voice
          : floor
  $('headset').classList.remove('unheard')
  channel.play([k], (current) => {
    sound.setSpeech(!!current)
    $('headset').classList.toggle('talking', !!current)
    if (!current && k === 'airCaptain' && flightNow(s) && line() !== k) {
      render()
      play()
    }
  })
}
function saveNow() {
  if (!preview && !broken) store(journal, save(s))
}
function stop() {
  running = false
  fraction = 0
}
function launch(n = rate) {
  if (s.alerts.length || s.done || opening()) return
  view.site = 'all'
  rate = n
  last = performance.now()
  running = true
}
function render() {
  syncFlight()
  const a = s.tour,
    d = a.director
  const flight = flightNow(s)
  const air = flight || (onCall(s) && activeAir(s))
  $('scope-room').classList.toggle('flight-watch', !!flight)
  $('scope-room').classList.toggle('air-watch', !!air)
  const hand = !opening() && !onCall(s)
  const warning = status(s)
  const lamp = document.querySelector('.power-tag')
  lamp.classList.toggle('warning', !!warning)
  if (lamp.dataset.call !== warning) {
    lamp.dataset.call = warning
    lamp.disabled = !warning
    lamp.title = warning ? 'Read the messages about track ' + latest(s).id : ''
    lamp.innerHTML = '<i></i> ' + (warning ? warning + ' ›' : 'ON LINE')
  }
  $('scope-room').classList.toggle('incident', onCall(s))
  const clip = line()
  $('scope-room').classList.toggle('learning', !hand)
  $('scope-room').classList.toggle('midnight', atDesk(s))
  $('scope-room').classList.toggle('shared', s.edition === 2)
  if (flight) {
    set('network', flightBoard(latest(s)))
    updateBoard($('network'), latest(s), s.time)
    $('screen-label').textContent = 'Air defense · Boston'
    $('glass').setAttribute('aria-label', 'Three aircraft. Select a flight on the scope or use Index.')
  } else if (air) {
    set('network', patchBoard(latest(s)))
    $('screen-label').textContent = 'Air defense · Boston'
    $('glass').setAttribute('aria-label', 'Air defense circuit. Touch a pilot and then a desk, or use Index.')
  } else if (s.edition === 2) {
    const full = frame(s, { ...view, site: 'all' }).records
    const active = $('network').contains(document.activeElement) ? document.activeElement.dataset.value : ''
    set('network', networkHTML(full, view.site))
    if (active && !$('network').contains(document.activeElement))
      $('network').querySelector(`[data-value="${active}"]`)?.focus({ preventScroll: true })
    const label = view.site === 'all' ? 'SAGE · All sites' : siteName(view.site) + ' only'
    $('screen-label').textContent = label
    $('glass').setAttribute('aria-label', label + '. Select an aircraft or use Index.')
  }
  $('calendar').textContent = (s.done ? 29 : 16 + s.watch) + ' OCT 1962'
  $('now').textContent = clock(s.time)
  set(
    'timer',
    flight?.stage === 'live'
      ? key('flightPause', icon(pausedFlight ? 'play' : 'pause') + (pausedFlight ? 'Run' : 'Pause')) +
          key('flightRate', flightRate + '×')
      : hand
        ? key('pause', icon(running ? 'pause' : 'play') + (running ? 'Pause' : 'Run')) +
          key('speed', rate + '×')
        : traveling(s)
          ? '<span>On line</span>'
          : '<span>Ⅱ Paused</span>',
  )
  set('audio', icon(muted ? 'mute' : 'speaker'))
  $('audio').setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound')
  for (const k of ['map', 'trails', 'grid'])
    document.querySelector('[data-act="' + k + '"]').setAttribute('aria-pressed', String(view[k]))
  const crew = a.teams[a.team],
    hot = s.heat[s.duty] >= 75
  set(
    'crew-bar',
    hand && !atDesk(s)
      ? key(
          'command',
          `<span>${crew.name} shift</span><span class="${hot ? 'warning' : ''}">Computer ${'AB'[s.duty]} · ${s.heat[s.duty]}% heat</span><span>Confidence ${s.world.trust} ›</span>`,
        )
      : '',
  )
  set('queue', onCall(s) ? '' : taskStrip(s))
  $('headset').hidden = !clip || !!modal
  if (clip) {
    const [, , name, words] = recording(clip)
    const role =
      air && name !== 'Jean'
        ? name.includes('Orlov')
          ? 'Track 59'
          : 'Air Force'
        : onCall(s)
          ? name === 'Frank'
            ? 'Computer room'
            : 'Next console'
          : atDesk(s)
            ? name === 'Al'
              ? 'Flight plans'
              : 'Next console'
            : 'Intercom'
    const waiting = !heard && (clip === 'first' || clip === 'airUp')
    $('headset').classList.toggle('unheard', waiting)
    $('headset').setAttribute('aria-label', (waiting ? 'Listen to ' : 'Replay ') + name + '. ' + words)
    set('headset', `<b>${icon('headset')}${name} · ${role}</b><span>“${words}”</span>`)
  }
  set('copy', consoleSlip(s, view.site, { retry: !!flightStart, comparison: previousResult }))
  const task = current(s)
  const forecast = task && crewEstimate(s, task)
  const handBack = !task
    ? ''
    : forecast.at >= task.due
      ? 'Delegate · Late'
      : 'Delegate · ' + forecast.risk + '% risk'
  set(
    'handover',
    hand && view.site === 'all'
      ? key('command', 'Command desk') +
          (d.active ? key('plan', 'Duties', '', 'lit') : '') +
          (a.auto || s.outcome || !current(s)
            ? key('log', 'Duty log')
            : key('delegate', handBack, '', 'custody'))
      : '',
  )
  const crewKey = $('handover').querySelector('[data-act="delegate"]')
  if (crewKey) {
    crewKey.title =
      'Hand all open entries to the crew. Allow ' +
      clock(forecast.at - s.time).slice(3) +
      ' for this one. Risk estimates a disputed entry at this workload.'
    crewKey.setAttribute('aria-label', 'Give crew scope. ' + handBack)
  }
  const alert = s.wire >= 8 ? 'NORAD · DEFCON 3' : s.wire >= 6 ? 'CONAD · DEFCON 3' : ''
  const custody = broken
    ? 'Unreadable save · Copy kept'
    : unavailable
      ? 'Local save unavailable'
      : s.done
        ? 'Watch complete'
        : a.auto
          ? 'Crew has control'
          : s.cover
            ? 'You have the scope'
            : s.recalled
              ? 'Chief requests help'
              : 'You have the scope'
  $('custody').textContent = preview ? 'Preview · Not saved' : alert ? alert + '   /   ' + custody : custody
  sound.sync({
    enabled: !muted,
    playing: (running || (flight?.stage === 'live' && !pausedFlight)) && !modal,
    danger: s.queue.length > 1 ? 1 : 0,
  })
}
function panel(title, body) {
  return `<section class="picture-report"><h2>${title}</h2>${body}</section>`
}
const guide = () =>
  panel(
    'The air picture',
    `<p>SAGE stands for Semi-Automatic Ground Environment. NORAD relied on the network for warning of a possible Soviet air attack. You’re in charge of Boston’s share of the picture.</p>
${s.edition === 2 ? '<h3>Read the room</h3><p>Choose Pine, Bay or Cape to see one site. All sites returns to the combined display. An aircraft can appear on two screens and still be one plane. The number identifies the symbol. The name below it identifies the flight.</p><p>Clearing the duplicate name on 59 updates NORAD automatically. On later watches you can spend a priority line on an early report.</p>' : ''}
${s.crisis?.flight && !activeAir(s) ? '<h3>Bring them home</h3><p>The clock keeps running while the fighters are up. Use Pause to think and the speed key to change pace. Touch a pilot on the glass or above the slip to send him home. At zero he has to land away from home.</p><p>Can you get the other crew to turn back before the dashed line? If both of your men leave before one sees the turn, NORAD keeps the alert in force. Watch the dots behind each plane to see which way it’s moving.</p><p>If the Soviet captain hesitates, touch his symbol to consider a promise of safe passage. Both pilots must head home before the promise expires. Breaking it can send him back across the line.</p>' : s.crisis ? '<h3>Earlier watch</h3><p>Touch a pilot to listen, then a desk to connect the call. Each desk takes one call.</p>' : ''}
<h3>Light gun</h3>
<p>Touch a symbol or its lettering on the scope. Use <b>Index</b> for a list. ${s.edition === 2 ? 'For the first duplicate, touch the aircraft with the wrong name. Later, select both planes so the crew can check them.' : 'Mark both symbols when a name appears twice.'} Touch a marked symbol again to undo a selection.</p>
<p>◇ UNK · Unknown &nbsp; ○ · Identified &nbsp; › OUT · Signed over</p>
<p>◇ NEW · Include in the update &nbsp; ◈ RPT · Already sent &nbsp; + EX · Exercise</p>
<p>Outside a live flight, the clock stops for each new request. Calling a desk advances to the reply or the next interruption. Use the numbered keys to switch between aircraft. A priority check takes 16 seconds and tires the operator sooner.</p>
${s.edition === 2 ? '<h3>Check the shared picture</h3><p>Once a day, compare the screen with another desk. Touch the planes you need to update. Ask a colleague for a second opinion at the cost of one priority line.</p><p>A correct update earns four points of confidence. The crew earns two. A disputed or late update costs eight. Before the clock moves, a priority line buys one correction. The original loss stands.</p><p>Delegate gives the crew all open entries. The percentage estimates their risk of an error on the current entry.</p>' : '<p class="watch-claim">Earlier air picture saved here. <a href="./live.html">Open the new watch</a> for Division reports and overtime.</p>'}
<h3>Running the sector</h3>
<p>Give the crew the scope from <b>Command desk</b>. The clock stops when they need you. Split work between your shift and the relief crew. Taking a track yourself can free an operator for up to 30 minutes. Check the duty log for what carried over.</p>
${s.edition === 2 ? '<p>Overtime brings the next crew in early. You get three calls for all thirteen days. Each one costs that crew 24 fatigue at the next change of watch.</p>' : ''}
<p><b>Space</b> clock · <b>N</b> next stop · <b>I</b> index · <b>D</b> command desk · <b>Esc</b> menu</p>
<p class="fine">A fictional composite of several jobs. Tracks, codes, console keys, deadlines and synthetic voices are dramatized. Historical events follow the public chronology. <a href="https://github.com/eric-rolph/an-fsq7-sage-simulator/blob/main/docs/THIRTEEN_DAYS.md" target="_blank" rel="noopener">History and sources</a></p>`,
  )
function content(which) {
  if (which === 'plan' && nightPlan(s)) {
    const html = detailed ? panels.plan(s) : nightOrders(s, key)
    return html + key('details', detailed ? 'Back to Jean and Frank' : 'Full duty board', '', 'night-more')
  }
  if (Object.hasOwn(panels, which)) return panels[which](s)
  const a = s.tour,
    w = dispatches[s.wire]
  switch (which) {
    case 'incidentLog':
      return panel('Track ' + latest(s).id, readback(s) + key('close', 'Back to the scope', '', 'primary'))
    case 'standDown':
      return panel(
        'The warning is over',
        `<p>Track 59 · Fictional incident</p><p>${s.crisis.book[0].standDown}</p><p class="pr-note">${status(s)} through 08:00.</p>${key('close', 'Continue watch', '', 'primary')}`,
      )
    case 'menu':
      return panel(
        'Thirteen days',
        `<p>Boston Air Defense Sector · October 1962</p><div class="menu-keys">${key('close', 'Return to watch', '', 'primary')}${key('guide', 'Field guide')}${key('display', 'Scope display')}${onCall(s) ? '' : key('command', 'Command desk')}${key('log', 'Duty log')}${key('reset', 'New campaign')}${prior ? '<a href="./live.html">New watch with Division reports</a>' : '<a href="./live.html?picture=1">Previous air picture and save</a>'}<a href="./live.html?archive">Earlier campaign and save</a><a href="./live.html?evenings">Evening campaign</a><a href="./film.html">Film archive</a><a href="../">Game room</a></div>`,
      )
    case 'display':
      return panel(
        'Scope display',
        `<div class="menu-keys">${['map', 'trails', 'grid']
          .map((id, i) =>
            key(
              id,
              ['Map', 'Track history', 'Grid'][i] + (view[id] ? ' · On' : ' · Off'),
              '',
              view[id] ? 'lit' : '',
            ),
          )
          .join('')}${key('close', 'Back to scope', '', 'primary')}</div>`,
      )
    case 'guide':
      return guide()
    case 'index':
      if (flightNow(s) || (onCall(s) && activeAir(s))) {
        const records = frame(s, view).records
        return panel(
          flightNow(s) ? 'Aircraft' : 'Air defense circuit',
          '<p>Choose a symbol just as you would on the glass.</p><div class="track-index">' +
            records
              .map((m) =>
                key(
                  'pen',
                  m.lines.join(' · '),
                  m.id,
                  (flightNow(s) || activeAir(s)).focus === m.id ? 'lit' : '',
                ),
              )
              .join('') +
            '</div>',
        )
      }
      return panel(
        'Track index',
        `<p>${view.site === 'all' ? 'Choose a number to mark it on the scope.' : siteName(view.site) + ' only · Choose an aircraft to select it on the shared picture.'}</p><div class="track-index">${siteRecords(
          s.contacts,
          view.site,
        )
          .filter((m) => s.outcome || a.auto || !current(s)?.paper || subject(current(s), m.id))
          .slice()
          .sort((a, b) => a.id.localeCompare(b.id))
          .map((m) => key('pen', m.id + ' · ' + m.code, m.id, current(s)?.marks.includes(m.id) ? 'lit' : ''))
          .join('')}</div>`,
      )
    case 'speed':
      return panel(
        'Sector clock',
        `<p>One second of play advances the sector by the time shown. The clock stops for your decisions.</p><div class="track-index">${[1, 8, 60, 600, 3600, 14400].map((v, i) => key('rate', v + '× · ' + ['Real time', '8 seconds', '1 minute', '10 minutes', '1 hour', '4 hours'][i], v, rate === v ? 'lit' : '')).join('')}</div>`,
      )
    case 'reset':
      return panel(
        'Relieve this watch?',
        `<p>Start again at midnight on October 16. This replaces the current sector watch in this browser. The earlier campaign has a separate save.</p>${key('fresh', 'Start a new campaign', '', 'primary')}`,
      )
    case 'news': {
      const readiness = {
        6: 'The U.S. continental command has gone to DEFCON 3. Division wants a fresh count from Boston.',
        8: 'NORAD is now at DEFCON 3. The watch continues under alert.',
        12: 'The agreement has been announced. The alert remains in effect.',
      }[s.wire]
      return panel(
        w.title,
        `<p>${w.source} · ${stamp(s.time)}</p><p>${w.text}</p>${readiness ? '<p class="pr-note">' + readiness + '</p>' : ''}${line() ? '<p><b>' + cast.clips[line()][2] + '</b> &nbsp; “' + cast.clips[line()][3] + '”</p>' : ''}${key('close', s.alerts.includes('plan') ? 'Issue watch orders' : 'Return to watch', '', 'primary')}`,
      )
    }
    case 'relief': {
      const r = a.history.at(-1)
      return panel(
        'Change of watch',
        `<p>${a.teams[a.team].names.join(', ')} have signed in. Division accepted ${r.good} of ${r.calls} entries. ${s.queue.length} open.</p>${a.shift === 1 && s.crisis?.handover ? '<p class="pr-note">' + s.crisis.handover + '</p>' : ''}${key('delegate', 'Delegate next shift', '', 'primary')}${key('manual', 'Take over')}${key('command', 'Shift orders')}`,
      )
    }
    case 'machine':
      return panel(
        'Computer room',
        `<p class="pr-note">${recording(line())[2]} · “${recording(line())[3]}”</p><p>Computer ${'AB'[s.duty]} is slowing the desks. At 100% the crew will have to switch, costing two points of confidence.</p>${s.heat.map((heat, i) => `<p>${'AB'[i]} · ${i === s.duty ? 'On duty' : 'Standby'} · ${heat}% heat · ${s.world.wear[i]}% wear</p>`).join('')}${key('swap', 'Put ' + 'AB'[1 - s.duty] + ' on duty', '', 'primary')}${key('close', 'Keep ' + 'AB'[s.duty] + ' on duty')}`,
      )
  }
}
function show(which, focusKey) {
  if (!flightNow(s)) stop()
  const preserve = modal === which,
    scroll = preserve ? dialog.scrollTop : 0
  modal = which
  if (!preserve) detailed = false
  dialog.innerHTML =
    (which === 'final'
      ? ''
      : `<button class="dismiss" aria-label="Close" data-act="close">${icon('close')}</button>`) +
    content(which)
  dialog.querySelector('h2').id = 'brief-title'
  const k = nightCue(s, which)
  if (k && midnightCast.clips[k]) {
    const [, , name, words] = recording(k)
    dialog
      .querySelector('h2')
      .insertAdjacentHTML(
        'afterend',
        key('replay', `<b>${icon('headset')} ${name}</b><span>“${words}”</span>`, '', 'night-call'),
      )
  }
  if (!dialog.open) dialog.showModal()
  if (focusKey?.key === 'order' && which === 'command')
    dialog.querySelectorAll('.pr-roster')[Number(focusKey.v[0])].open = true
  const restore =
    focusKey &&
    [...dialog.querySelectorAll('button')].find(
      (b) => b.dataset.act === focusKey.key && b.dataset.value === focusKey.v,
    )
  ;(restore || dialog.querySelector('.primary') || dialog.querySelector('button'))?.focus({
    preventScroll: true,
  })
  dialog.scrollTop = scroll
}
function hide(ack = true) {
  if (ack && s.alerts[0] === modal) issue(s, 'ack')
  if (modal === 'command' && s.alerts[0] === 'relief' && ack) issue(s, 'ack')
  modal = ''
  dialog.close()
}
function settle() {
  if (s.alerts.length && !modal && !onCall(s)) show(s.alerts[0])
  render()
  saveNow()
  play()
}
function press(k, v = '') {
  if (k === 'pause' && flightNow(s)) k = 'flightPause'
  if (onCall(s) && ['command', 'next', 'pause', 'plan', 'speed'].includes(k)) return
  if (k === 'home') {
    location.href = '../'
    return
  }
  if (!muted) {
    sound.unlock()
    if (flightNow(s) || (onCall(s) && activeAir(s))) radio.unlock()
    else if (onCall(s)) intercom.unlock()
    else if (atDesk(s)) night.unlock()
    else voice.unlock()
  }
  if (flightNow(s) && (k === 'pen' || k === 'air')) {
    if (modal) hide(false)
    if (issue(s, 'air', v)) cue(v === 'home' || v === 'passage' ? 'route' : 'click')
  } else if (k === 'flightPause') {
    pausedFlight = !pausedFlight
    last = performance.now()
  } else if (k === 'flightRate') {
    flightRate = flightRate === 16 ? 64 : flightRate === 64 ? 8 : 16
  } else if (k === 'retryFlight') {
    retryFlight()
  } else if (onCall(s) && activeAir(s) && (k === 'pen' || k === 'air')) {
    if (modal) hide(false)
    view.site = 'all'
    if (issue(s, 'air', v)) {
      fraction = 0
      last = performance.now()
      cue(traveling(s) ? 'route' : 'click')
    } else if (k === 'pen' && !traveling(s)) {
      if (v === latest(s).id) show('incidentLog')
      else cue('click')
    }
  } else if (k === 'incidentLog' || (k === 'pen' && onCall(s) && v === latest(s).id)) {
    show('incidentLog')
  } else if (k === 'site') {
    stop()
    view.site = v
    cue('click')
  } else if (['plan', 'command', 'menu', 'guide', 'index', 'log', 'reset', 'speed', 'display'].includes(k)) {
    show(k)
  } else if (k === 'audio') {
    muted = !muted
    store('sage.live.muted', String(muted))
    if (muted) {
      radio.stop()
      intercom.stop()
      voice.stop()
      night.stop()
      floor.stop()
    }
    play(true)
  } else if (k === 'replay') {
    muted = false
    store('sage.live.muted', 'false')
    sound.unlock()
    play(true)
  } else if (k === 'close') {
    hide()
  } else if (k === 'details') {
    detailed = !detailed
    show('plan')
    dialog.scrollTop = 0
  } else if (k === 'fresh') {
    hide(false)
    stop()
    s = withIncidents(create(toss(), prior ? 1 : 2))
    rate = 8
    broken = false
    Object.assign(view, { map: true, trails: true, grid: true, site: 'all' })
    previous = ''
    heard = ''
  } else if (['map', 'grid', 'trails'].includes(k)) {
    view[k] = !view[k]
    if (modal === 'display') show('display', { key: k, v })
  } else if (k === 'pause') {
    if (running) stop()
    else launch()
  } else if (k === 'rate') {
    hide(false)
    launch(+v)
  } else if (k === 'crew-transfer') {
    crewTransfer(s)
  } else if (k === 'decide' || k === 'inquire') {
    stop()
    view.site = 'all'
    if (issue(s, k, v)) cue('route')
  } else if (k === 'next') {
    stop()
    const transfer = atDesk(s) && s.outcome?.serial === 2 && s.outcome.ok
    if (s.outcome && s.queue.length) issue(s, 'manual')
    else nextStop(s)
    if (transfer) crewTransfer(s)
    if (!s.tour.auto) rate = 8
  } else if (['focus', 'mode', 'order', 'overtime'].includes(k)) {
    if (issue(s, k, v)) {
      if (k === 'overtime' && !s.tour.director.active) hide()
      else show(modal, { key: k, v })
    }
  } else if (k === 'swap') {
    issue(s, k)
    if (modal === 'command') show(modal)
    else hide()
  } else if (k === 'cover' || k === 'correct') {
    if (issue(s, k)) {
      view.site = 'all'
      if (modal) hide()
      stop()
      rate = 8
    }
  } else if (['delegate', 'commit', 'manual'].includes(k)) {
    if (modal) hide()
    stop()
    issue(s, k === 'commit' ? 'delegate' : k)
    if (s.tour.auto) launch(rate < 60 ? 600 : rate)
    else rate = 8
  } else {
    if (modal) hide(false)
    stop()
    if (k === 'pen') view.site = 'all'
    if (k === 'pen' && touchOpening(s, v)) {
      cue(s.outcome ? 'route' : current(s)?.tried ? 'lost' : 'click')
      return settle()
    }
    if (k === 'file' && atDesk(s) && current(s)?.serial === 4 && !selectedAll(current(s))) {
      issue(s, 'readback')
      cue('click')
      return settle()
    }
    if (!issue(s, k, v)) return settle()
    if (k === 'request') nextStop(s)
    if (onCall(s)) cue('warning')
    else if (k === 'file' || k === 'broadcast') cue(s.outcome?.ok ? 'route' : 'lost')
    else cue('click')
  }
  settle()
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]')
  if (b && !b.disabled) press(b.dataset.act, b.dataset.value)
})
dialog.oncancel = (e) => {
  e.preventDefault()
  if (modal !== 'final') press('close')
}
document.addEventListener('keydown', (e) => {
  if (modal || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
  const job = { n: 'next', i: 'index', d: 'command', ' ': 'pause', '?': 'guide', escape: 'menu' }[
    e.key.toLowerCase()
  ]
  if (!job || (e.key === ' ' && e.target.closest('button'))) return
  e.preventDefault()
  if (job === 'next') {
    const button = $('copy').querySelector('[data-act="next"]')
    if (button) button.click()
  } else press(job)
})
function suspend() {
  if (flightNow(s)) pausedFlight = true
  else stop()
  radio.stop()
  intercom.stop()
  voice.stop()
  night.stop()
  floor.stop()
  sound.setSpeech(false)
  saveNow()
  render()
}
window.addEventListener('pagehide', suspend)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend()
})
let lastWrite = 0
function loop(now) {
  const flight = flightNow(s)
  if (flight?.stage === 'live' && !pausedFlight && !document.hidden && !modal) {
    fraction += (Math.min(1000, Math.max(0, now - last)) * flightRate) / 8000
    const whole = Math.floor(fraction)
    if (whole) {
      fraction -= whole
      const witness = flight.witness,
        alarm = flight.alarm
      advance(s, whole)
      if (flight.stage === 'ending') fraction = 0
      settle()
      if (!alarm && flight.alarm) cue('warning')
      else if (!witness && flight.witness) cue('route')
    }
  } else if (traveling(s) && !document.hidden && !modal) {
    fraction += Math.min(Math.max(0, now - last), 500) / 190
    const whole = Math.floor(fraction)
    if (whole) {
      fraction -= whole
      advance(s, whole)
      if (!traveling(s)) {
        fraction = 0
        settle()
        cue('click')
      } else $('now').textContent = clock(s.time)
    }
  } else if (running && !document.hidden && !modal) {
    fraction += (Math.min(Math.max(0, now - last), 1000) * rate) / 8000
    const n = Math.floor(fraction)
    fraction -= n
    if (n) {
      const auto = s.tour.auto
      const ticks = advance(s, n)
      if (
        s.done ||
        s.alerts.length ||
        ticks < n ||
        (auto && !s.tour.auto) ||
        (!auto && (s.outcome || s.queue.some((t) => t.at === s.time || t.ready === s.time)))
      ) {
        stop()
        if (!s.tour.auto) rate = 8
        settle()
        cue('warning')
      } else {
        render()
        if (now - lastWrite > 1200) {
          saveNow()
          lastWrite = now
        }
      }
    }
    if (running) $('now').textContent = clock(s.time + fraction)
  }
  last = now
  requestAnimationFrame(loop)
}
if (s.alerts.length && !onCall(s)) show(s.alerts[0])
else if (new URLSearchParams(location.search).has('guide')) show('guide')
render()
mountGlass(
  $('glass'),
  () => frame(s, { ...view, phase: fraction, reduced: reduce.matches || (running && rate > 60) }),
  (id) => press('pen', id),
)
requestAnimationFrame(loop)
