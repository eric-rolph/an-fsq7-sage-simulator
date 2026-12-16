import { icon, reduce } from '../art.js'
import { Sound } from '../sound.js'
import { mountGlass } from './glass.js'
import { FloorChannel } from './floor-channel.js'
import * as cast from './picture-voice.js'
import {
  current,
  create,
  save,
  restore,
  issue,
  advance,
  slot,
  nextStop,
  clock,
  stamp,
  answered,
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
<span class="sd-tag">SD • 02</span><span class="power-tag"><i></i> ON LINE</span>
<div class="scope-keys">${key('map', 'Map')}${key('trails', 'History')}${key('grid', 'Grid')}${key('index', 'Index')}</div></section>
<section class="picture-desk" aria-label="Air surveillance">
<div id="crew-bar"></div>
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
function read() {
  const raw = store(slot)
  if (raw)
    try {
      return restore(raw)
    } catch {
      store(slot + '.recovery', raw)
      broken = true
    }
  return create()
}
let s = read(),
  muted = store('sage.live.muted') === 'true',
  modal = '',
  running = false,
  rate = 8,
  last = performance.now(),
  fraction = 0
const view = { map: true, trails: true, grid: true, phase: 0, reduced: reduce.matches }
const opening = () => !s.tour.auto && s.serial <= 3 && !s.done
function cue(name) {
  if (!muted) sound.cue(name)
}
function crewCue(k) {
  const variant = k === 'watch' ? s.watch : s.serial
  return s.tour.team + '-' + k + (variant % 2 ? '' : '2')
}
function line() {
  if (modal === 'news') return { 6: 'address', 11: 'saturday', 12: 'sunday' }[s.wire]
  if (modal === 'relief') return crewCue('watch')
  if (modal || s.tour.auto || s.done) return null
  const t = current(s)
  if (s.outcome) return s.outcome.ok && s.outcome.serial === 1 ? 'posted' : null
  if (!t) return null
  if (t.serial === 1) return answered(s, t) ? 'identified' : 'first'
  if (t.serial === 2) return 'second'
  if (t.serial === 3) return answered(s, t) ? 'third' : null
  return crewCue(s.queue.length > 1 ? 'rush' : 'new')
}
let previous = ''
function play(force = false) {
  const k = line(),
    id = k ? k + '-' + s.serial : ''
  if (!force && id === previous) return
  previous = id
  voice.stop()
  sound.setSpeech(false)
  $('headset').classList.remove('talking')
  if (!k || muted) return
  voice.play([k], (current) => {
    sound.setSpeech(!!current)
    $('headset').classList.toggle('talking', !!current)
  })
}
function saveNow() {
  if (!broken) store(slot, save(s))
}
function stop() {
  running = false
  fraction = 0
}
function launch(n = rate) {
  if (s.alerts.length || s.done || opening()) return
  rate = n
  last = performance.now()
  running = true
}
function render() {
  const a = s.tour,
    d = a.director
  const hand = !opening()
  const clip = line()
  $('scope-room').classList.toggle('learning', !hand)
  $('calendar').textContent = (s.done ? 29 : 16 + s.watch) + ' OCT 1962'
  $('now').textContent = clock(s.time)
  set(
    'timer',
    hand
      ? key('pause', icon(running ? 'pause' : 'play') + (running ? 'Pause' : 'Run')) +
          key('speed', rate + '×')
      : '<span>Ⅱ Clock stopped</span>',
  )
  set('audio', icon(muted ? 'mute' : 'speaker'))
  $('audio').setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound')
  for (const k of ['map', 'trails', 'grid'])
    document.querySelector('[data-act="' + k + '"]').setAttribute('aria-pressed', String(view[k]))
  const crew = a.teams[a.team],
    hot = s.heat[s.duty] >= 75
  set(
    'crew-bar',
    hand
      ? key(
          'command',
          `<span>${crew.name} shift</span><span class="${hot ? 'warning' : ''}">Computer ${'AB'[s.duty]} · ${s.heat[s.duty]}% heat</span><span>Confidence ${s.world.trust} ›</span>`,
        )
      : '',
  )
  set('queue', taskStrip(s))
  $('headset').hidden = !clip || !!modal
  if (clip) {
    const [, , name, words] = cast.clips[clip]
    set('headset', `<b>${icon('headset')}${name} · Intercom</b><span>“${words}”</span>`)
  }
  set('copy', consoleSlip(s))
  set(
    'handover',
    hand
      ? key('command', 'Command desk') +
          (d.active ? key('plan', 'Duties', '', 'lit') : '') +
          (a.auto
            ? key('log', 'Duty log')
            : key(s.rejoin ? 'delegate' : 'command', s.rejoin ? 'Hand back' : 'Delegate', '', 'custody'))
      : '',
  )
  const alert = s.wire >= 8 ? 'NORAD · DEFCON 3' : s.wire >= 6 ? 'CONAD · DEFCON 3' : ''
  const custody = broken
    ? 'Unreadable save · Copy kept'
    : unavailable
      ? 'Local save unavailable'
      : s.done
        ? 'Watch complete'
        : a.auto
          ? 'Crew has control'
          : s.rejoin
            ? 'Chief requests help'
            : 'You have the scope'
  $('custody').textContent = alert ? alert + '   /   ' + custody : custody
  sound.sync({ enabled: !muted, playing: running && !modal, danger: s.queue.length > 1 ? 1 : 0 })
}
function panel(title, body) {
  return `<section class="picture-report"><h2>${title}</h2>${body}</section>`
}
const guide = () =>
  panel(
    'The air picture',
    `<p>Boston’s direction center keeps a shared picture of the aircraft in its sector. The watch chief needs to know which tracks are unidentified and which ones are still Boston’s responsibility.</p>
<h3>Light gun</h3>
<p>Touch a symbol or its lettering on the scope. Brackets show the selected track. Use <b>Index</b> for a list. Mark both symbols when a name appears twice. Select a marked symbol again to undo.</p>
<p>◇ UNK · Unknown &nbsp; ○ · Identified &nbsp; › OUT · Signed over</p>
<p>◇ NEW · Requested for a summary &nbsp; + EX · Exercise</p>
<p>On the first three entries, the clock waits while you read. After that, ask for a reply and use <b>Get reply</b> to advance. A priority line buys time when two entries are due together. Switch between them with the numbered keys above the slip.</p>
<h3>Running the sector</h3>
<p>Give the crew the scope from <b>Command desk</b>. The clock stops when they need you. Split work between your shift and the relief crew. Taking a track yourself can free an operator for up to 30 minutes. Check the duty log for what carried over.</p>
<p><b>Space</b> clock · <b>N</b> next stop · <b>I</b> index · <b>D</b> command desk · <b>Esc</b> menu</p>
<p class="fine">A fictional composite of several jobs. Tracks, codes, console keys, deadlines and synthetic voices are dramatized. Historical events follow the public chronology. <a href="https://github.com/eric-rolph/an-fsq7-sage-simulator/blob/main/docs/THIRTEEN_DAYS.md" target="_blank" rel="noopener">History and sources</a></p>`,
  )
function content(which) {
  if (Object.hasOwn(panels, which)) return panels[which](s)
  const a = s.tour,
    w = dispatches[s.wire]
  switch (which) {
    case 'menu':
      return panel(
        'Thirteen days',
        `<p>Boston Air Defense Sector · October 1962</p><div class="menu-keys">${key('close', 'Return to watch', '', 'primary')}${key('guide', 'Field guide')}${key('command', 'Command desk')}${key('log', 'Duty log')}${key('reset', 'New campaign')}<a href="./live.html?archive">Earlier campaign and save</a><a href="./live.html?evenings">Evening campaign</a><a href="./film.html">Film archive</a><a href="../">Game room</a></div>`,
      )
    case 'guide':
      return guide()
    case 'index':
      return panel(
        'Track index',
        `<p>Choose a number to mark it on the scope.</p><div class="track-index">${s.contacts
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
        `<p>${a.teams[a.team].names.join(', ')} have signed in. Division accepted ${r.good} of ${r.calls} entries. ${s.queue.length} open.</p>${key('delegate', 'Delegate next shift', '', 'primary')}${key('manual', 'Take over')}${key('command', 'Shift orders')}`,
      )
    }
    case 'machine':
      return panel(
        'Computer room',
        `<p>The crew wants to change computers. The longer they wait, the longer it takes to answer your requests. A forced changeover costs two points of confidence.</p><p>A · ${s.heat[0]}% heat &nbsp; B · ${s.heat[1]}% heat</p>${key('swap', 'Put ' + 'AB'[1 - s.duty] + ' on duty', '', 'primary')}${key('close', 'Leave it with the crew')}`,
      )
  }
}
function show(which, focusKey) {
  stop()
  const preserve = modal === which,
    scroll = preserve ? dialog.scrollTop : 0
  modal = which
  dialog.innerHTML =
    (which === 'final'
      ? ''
      : `<button class="dismiss" aria-label="Close" data-act="close">${icon('close')}</button>`) +
    content(which)
  dialog.querySelector('h2').id = 'brief-title'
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
  if (s.alerts.length && !modal) show(s.alerts[0])
  render()
  saveNow()
  play()
}
function press(k, v = '') {
  if (!muted) {
    sound.unlock()
    voice.unlock()
  }
  if (['plan', 'command', 'menu', 'guide', 'index', 'log', 'reset', 'speed'].includes(k)) {
    show(k)
  } else if (k === 'audio') {
    muted = !muted
    store('sage.live.muted', String(muted))
    if (muted) voice.stop()
    play(true)
  } else if (k === 'replay') {
    muted = false
    store('sage.live.muted', 'false')
    sound.unlock()
    play(true)
  } else if (k === 'close') {
    hide()
  } else if (k === 'fresh') {
    hide(false)
    stop()
    s = create(crypto.getRandomValues(new Uint32Array(1))[0])
    rate = 8
    broken = false
    Object.assign(view, { map: true, trails: true, grid: true })
    previous = ''
  } else if (['map', 'grid', 'trails'].includes(k)) {
    view[k] = !view[k]
  } else if (k === 'pause') {
    if (running) stop()
    else launch()
  } else if (k === 'rate') {
    hide(false)
    launch(+v)
  } else if (k === 'next') {
    stop()
    if (s.outcome && s.queue.length) issue(s, 'manual')
    else nextStop(s)
    if (!s.tour.auto) rate = 8
  } else if (['focus', 'mode', 'order'].includes(k)) {
    if (issue(s, k, v)) show(modal, { key: k, v })
  } else if (k === 'swap') {
    issue(s, k)
    if (modal === 'command') show(modal)
    else hide()
  } else if (['delegate', 'commit', 'cover', 'manual'].includes(k)) {
    if (modal) hide()
    stop()
    issue(s, k === 'commit' ? 'delegate' : k)
    if (s.tour.auto) launch(rate < 60 ? 600 : rate)
    else rate = 8
  } else {
    if (modal) hide(false)
    stop()
    if (!issue(s, k, v)) return settle()
    if (k === 'request') nextStop(s)
    if (k === 'file') cue(s.outcome?.ok ? 'route' : 'lost')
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
  stop()
  voice.stop()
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
  if (running && !document.hidden && !modal) {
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
if (s.alerts.length) show(s.alerts[0])
else if (new URLSearchParams(location.search).has('guide')) show('guide')
render()
mountGlass(
  $('glass'),
  () => frame(s, { ...view, phase: fraction, reduced: reduce.matches || (running && rate > 60) }),
  (id) => press('pen', id),
)
requestAnimationFrame(loop)
