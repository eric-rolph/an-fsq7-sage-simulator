import { icon, decorate, reduce } from '../art.js'
import { Sound } from '../sound.js'
import { LiveVoice, dialogue } from './live-voice.js'
import { mountGlass } from './glass.js'
import { forecast, mountFloor } from './live-floor.js'
import { mountPatch } from './patch.js'
import { mountProof } from './proof.js'
import { mountComputer } from './computer.js'
import { plantReadout } from './plant.js'
import { session, restoreLive } from './live-save.js'
import {
  tick,
  advanceToEvent,
  shifts,
  upgrades,
  selected,
  pending,
  lamp,
  press,
  dialing,
  hasReply,
  favors,
  result,
  total,
  length,
} from './live-model.js'
import { lookup } from './lookups.js'
import { clock, frameAt, atFrame, pad, heading, stamp } from './dispatches.js'

decorate()
const $ = (id) => document.getElementById(id)
const set = (id, text) => {
  if ($(id).textContent !== String(text)) $(id).textContent = text
}
const each = (query, fn) => document.querySelectorAll(query).forEach(fn)
const rooms = ['Display', 'Command', 'Computer', 'Telephone']
const initial = new URLSearchParams(location.search)
const today = Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
const daily = initial.has('daily')
const mode = daily ? 'daily' : 'career'
const storeKey = 'sage.live.v1.' + mode
const sound = new Sound(),
  voice = new LiveVoice(sound)
const sheet = $('sheet'),
  roster = $('roster')
let volatile = false
function read(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    volatile = true
    return null
  }
}
function write(key, v) {
  try {
    localStorage.setItem(key, v)
  } catch {
    volatile = true
  }
}
const muteKey = 'sage.live.muted'
let mute = read(muteKey) === 'true'
let high = Number(read(storeKey + '.best' + (daily ? today : ''))) || 0
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]
function restore() {
  const data = read(storeKey)
  if (data) {
    try {
      const run = restoreLive(data)
      if (run.state.mode === mode && (!daily || run.state.seed === today)) return run
    } catch {
      volatile = true
    }
  }
  return session(daily ? today : newSeed(), mode)
}
let tape = restore(),
  s = tape.state
let paused = s.started,
  speed = 1,
  elapsed = 0,
  lastTick = performance.now(),
  modal = '',
  detach = null,
  floorCleanup = null
let lastVoice = '',
  shown = '',
  alarm = '',
  selectedId = null,
  table = false,
  zoom = 1,
  filter = 'all',
  frame = null,
  map = true,
  labels = true,
  trails = true,
  bright = 1.08
let snapshot = [],
  cacheKey = ''
const running = () => s.started && !s.finished && !paused && !sheet.open && !roster.open && !document.hidden
const now = () => clock(s.level, s.time)
const callButton = (action, label, cls = 'secondary', value = '', disabled = false) =>
  '<button type="button" class="' +
  cls +
  '" data-do="' +
  action +
  '" data-value="' +
  value +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  label +
  '</button>'
const menuActions = (...list) => '<div class="actions">' + list.join('') + '</div>'
const line = (label, value) => '<div class="scoreline"><span>' + label + '</span><b>' + value + '</b></div>'
const count = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's')
const noScroll = () => {
  if (window.scrollY > 0) window.scrollTo(0, 0)
}
function save() {
  write(storeKey, JSON.stringify(tape.snapshot()))
  if (s.finished && total(s) > high) {
    high = total(s)
    write(storeKey + '.best' + (daily ? today : ''), String(high))
  }
}
function dispatch(action, value) {
  const accepted = tape.dispatch(action, value)
  s = tape.state
  if (accepted) save()
  return accepted
}
const cue = (name) => sound.cue(name)
function audio() {
  sound.sync({
    enabled: !mute,
    playing: running(),
    danger: Math.max(0, (Math.max(...s.plant.heat) - 60) / 40),
  })
}
function speak(key, play = true) {
  lastVoice = key
  const v = dialogue[key]
  if (!v) return
  $('caller').className = 'face face' + { Mae: 2, Ray: 0, Evelyn: 1 }[v.speaker]
  set('speaker', v.speaker)
  set('spoken', v.text)
  if (play && !mute) voice.play(key)
  else voice.stop()
}
function eventVoice(events) {
  if (events.includes('end')) return
  if (events.includes('printed')) speak('printed')
  else if (events.includes('slipped')) speak('slipped')
  else if (events.includes('rush')) speak('edition')
  else if (events.includes('overdue')) speak('late')
  else if (events.includes('warm')) speak('warm')
  else if (events.includes('side')) speak('side')
  else if (events.includes('arrival') && s.calls.at(-1).at === s.time) speak('closing')
  else if (events.includes('final')) speak('final')
  else if (events.includes('reply')) speak('callback')
  else if (events.includes('amend')) speak('amend')
  else if (events.includes('conflict')) speak('conflict')
  else if (events.includes('arrival') && pending(s).length >= 3) speak('crowded')
  else if (events.includes('signed') && result(s).onTime === shifts[s.level].goal) speak('pass')
  else if (events.includes('signed') || events.includes('late'))
    speak('signed', s.calls.filter((c) => c.signed !== null).length === 1)
  else if (s.time === 6 && !s.opened && s.active === 1 && s.level === 0) speak('first')
  else if (lastVoice === 'side' && !lamp(s)) speak('standby', false)
  if (events.some((k) => ['overdue', 'warm'].includes(k))) cue('warning')
  else if (events.some((k) => ['arrival', 'side', 'reply', 'amend', 'rush', 'conflict'].includes(k)))
    cue('route')
  else if (events.includes('signed')) cue('arrival')
}
function clearGlass() {
  selectedId = null
  frame = null
  filter = 'all'
  zoom = 1
  alarm = ''
  labels = true
}
function frameNow() {
  return frame ?? frameAt(s.time)
}
function picture() {
  const k = [s.key, frameNow(), filter].join('.')
  if (cacheKey !== k) {
    cacheKey = k
    snapshot = atFrame(s.key, frameNow(), s.level).filter((r) => filter === 'all' || filter === r.kind)
  }
  return snapshot
}
function view() {
  const records = picture(),
    point = records.find((r) => r.id === selectedId)
  return {
    frame: frameNow(),
    records,
    marked: s.marks,
    selected: selectedId,
    zoom,
    center: zoom === 2 && point ? { x: point.x, y: point.y } : { x: 500, y: 500 },
    map,
    labels,
    trails,
    bright,
    reduced: reduce.matches,
  }
}
function pick(id) {
  const r = picture().find((o) => o.id === id)
  if (!r) return
  selectedId = id
  const c = selected(s)
  if (s.started && !s.finished && c && !s.opened) {
    if (!dispatch('mark', id)) {
      const look = lookup(s, c)
      alarm = look
        ? heading(r) + ' filed at ' + stamp(r.value) + '. ' + look.hint
        : heading(r) + ' belongs to another return. Match the middle row, ' + c.tags.join(' and ') + '.'
      cue('warning')
    } else {
      alarm = ''
      cue(s.opened ? 'clear' : 'select')
      if (s.opened && c.frame !== undefined) frame = c.frame
      if (s.opened) noScroll()
    }
  } else cue('select')
  paint()
}
mountGlass($('glass'), view, pick)
function refresh(id, html) {
  const el = $(id)
  if (el.lastHTML === html) return
  const focus = document.activeElement
  const key = el.contains(focus) ? [focus.dataset.do, focus.dataset.value] : null
  el.lastHTML = html
  el.innerHTML = html
  if (key)
    Array.from(el.querySelectorAll('button'))
      .find((b) => b.dataset.do === key[0] && b.dataset.value === key[1])
      ?.focus({ preventScroll: true })
}
function panel(meta, title, message, hint = '', tag = '', style = '') {
  refresh(
    'ticket',
    '<div class="pinbar"></div><div class="ticket-meta"><span>' +
      meta +
      '</span><span>' +
      tag +
      '</span></div><h3>' +
      title +
      '</h3><p>' +
      message +
      '</p>' +
      (hint ? '<div class="hint ' + style + '">' + hint + '</div>' : ''),
  )
}
function keys(c) {
  return (
    '<div class="line"><label>Light pen · ' +
    s.marks.length +
    ' / ' +
    c.targets.length +
    '</label>' +
    callButton('table', table ? 'Keys only' : 'Report list', 'text-key') +
    '</div>' +
    '<div class="keylist ' +
    (table ? 'table' : '') +
    '">' +
    picture()
      .map(
        (r, i) =>
          '<button data-do="pick" data-value="' +
          r.id +
          '" aria-label="' +
          r.id +
          ' · ' +
          heading(r) +
          ' · ' +
          stamp(r.value) +
          '" aria-pressed="' +
          s.marks.includes(r.id) +
          '"><small>' +
          (i + 1) +
          '</small>' +
          r.id +
          (table ? ' ' + heading(r) + ' ' + stamp(r.value) : '') +
          '</button>',
      )
      .join('') +
    '</div>'
  )
}
function ticket() {
  const c = selected(s),
    watch = shifts[s.level],
    p = s.plant
  const queue = pending(s)
  const next = s.calls.find((o) => o.at > s.time)
  const group = press(s)
  $('edition').hidden = !group || s.finished
  if (group)
    set(
      'edition',
      'Press in ' +
        (group.due - s.time) +
        's · ' +
        group.ids.filter((id) => s.calls[id - 1].signed !== null).length +
        '/2 signed · +75 pts',
    )
  const items = s.started && !s.finished ? queue : []
  refresh(
    'inbox',
    items
      .map(
        (o) =>
          '<button data-do="select" data-value="' +
          o.id +
          '">' +
          (lookup(s, o)?.short ?? o.tags[0]) +
          ' <small></small></button>',
      )
      .join(''),
  )
  // Leave the keys mounted while their countdowns change under a finger.
  items.forEach((o, i) => {
    const button = $('inbox').children[i]
    const timer = dialing(s, o)
      ? 'Line ' + (o.repliedAt - s.time) + 's'
      : hasReply(s, o)
        ? 'Reply'
        : o.limit < s.time
          ? 'Late'
          : o.limit - s.time + 's'
    button.classList.toggle('due', o.limit - s.time <= 20)
    button.setAttribute('aria-pressed', String(s.active === o.id))
    button.querySelector('small').textContent = timer
  })
  if (!s.started) {
    panel(
      'SAGE · Boston 1963',
      watch.name,
      watch.brief,
      s.level
        ? 'Check the crew before the rush. Command signs reports and clears the log. Give it a second hand.'
        : 'Find each flight by its middle row. File the report, then keep the four floors moving. You can pause at any time.',
      daily ? 'Daily · ' + String(today).slice(4) : 'Watch ' + (s.level + 1) + ' / 3',
    )
    refresh(
      'controls',
      '<div class="register"><b>' +
        s.calls.length +
        ' calls · ' +
        watch.goal +
        ' due on time</b><span>1 hour in 4 minutes</span></div>' +
        callButton('start', 'Take the watch ' + icon('arrow'), 'primary') +
        '<div class="call-actions">' +
        callButton('help', 'How to play') +
        (s.level === 0
          ? callButton('mode', daily ? 'Career' : 'Daily watch')
          : callButton('floor', 'Crew roster')) +
        '</div>',
    )
    return
  }
  if (s.finished) {
    const grade = result(s)
    panel(
      'End of watch',
      watch.name,
      grade.onTime + ' of ' + s.calls.length + ' returns signed on time.',
      grade.pass ? watch.end : 'Open the debrief to review missed deadlines.',
    )
    refresh('controls', callButton('report', 'Read debrief', 'primary'))
    return
  }
  if (!c) {
    const job = p.jobs.find((j) => !j.done && j.id === p.rush) || p.jobs.find((j) => !j.done)
    const card = job && s.calls[job.id - 1]
    const recent = s.calls.filter((o) => o.filed !== null).sort((a, b) => b.filed - a.filed)[0]
    const route = [3, 2, 0, 1]
    const list = p.jobs.filter((j) => !j.done)
    const times = forecast(p, length - s.time)
    const behind = list.find((j) => (times.get(j.id) ?? Infinity) > s.calls[j.id - 1].limit - s.time)
    let tip = lamp(s)
      ? 'Line 2 is waiting. Mae has a favor to ask.'
      : 'The crew is caught up. Check computer heat before the next call.'
    let state = recent.signed <= recent.limit ? 'Signed on time' : 'Signed late'
    if (job) {
      const eta = times.get(job.id)
      state = eta ? 'Sign in ' + eta + 's' : 'Beyond watch'
      tip = behind
        ? 'File ' + pad(behind.id) + ' is running late. Inspect the crew to rush it or lend a hand.'
        : 'Due in ' +
          (card.limit - s.time) +
          's. ' +
          (list.length > 1
            ? 'You can change priority in the crew roster.'
            : 'Check the roster to see how much work is left.')
    }
    const strip =
      '<span class="paper-route">' +
      route
        .map(
          (f) =>
            '<span class="' +
            (!job || job.remaining[f] === 0 ? 'cleared' : job.floor === f ? 'working' : '') +
            '">' +
            rooms[f] +
            '</span>',
        )
        .join('') +
      '</span>'
    panel(
      'Board · ' + count(list.length, 'pending file'),
      card?.title || recent.title,
      (job ? 'Filed' : 'Signed') + ' · ' + (job ? card : recent).choice + strip,
      tip,
      state,
      behind ? 'error' : '',
    )
    const nextTime = next ? 'Next call · ' + clock(s.level, next.at) : 'Last signatures'
    refresh(
      'controls',
      '<div class="register"><b>' +
        nextTime +
        '</b><span>' +
        count(s.rings, 'callback') +
        ' left</span></div>' +
        callButton('jump', 'Advance to next event ' + icon('fast'), 'primary') +
        '<div class="call-actions">' +
        callButton('floor', 'Inspect crew') +
        callButton(lamp(s) ? 'favor' : 'log', lamp(s) ? 'Line 2 waiting' : 'Watch log') +
        '</div>',
    )
    return
  }
  const remaining = c.limit - s.time
  const a = 'File ' + pad(c.id) + ' · ' + count(Math.min(3, c.size + Number(!!c.errors)), 'sheet')
  const due = 'Sign by ' + clock(s.level, c.limit)
  const tag = '<em>' + c.tags.join(' + ') + '</em>'
  if (!s.opened) {
    const one = c.targets.length === 1
    const hint =
      alarm ||
      (c.id === 1 && s.level === 0
        ? 'The top row is the report ID. Match the office letter and number underneath it.'
        : 'Tap a label or its cross. Report list also works. ' + (one ? '' : 'Either order works.'))
    const look = lookup(s, c)
    if (look) panel(a, look.tag + ' · ' + c.title, look.text, alarm || look.hint, due, alarm ? 'error' : '')
    else
      panel(
        a,
        tag + ' · ' + c.title,
        'Mark ' +
          (one ? 'the flight' : 'both flights') +
          ' on the glass. Look for ' +
          c.tags.join(' and ') +
          ' on the middle row.',
        hint,
        due,
        alarm ? 'error' : '',
      )
    refresh('controls', keys(c))
    return
  }
  const waiting = dialing(s, c)
  const ready = hasReply(s, c)
  const recall = c.frame !== undefined
  const correction = c.errors ? (ready ? c.reply : c.clue) : ''
  const note =
    correction ||
    (waiting
      ? 'The clerk is checking the original. Work another call or advance to the reply.'
      : ready
        ? 'Signed reply · ' + c.reply
        : recall
          ? frame === c.frame
            ? 'Original picture recalled. Look below ' +
              heading(atFrame(s.key, c.frame, s.level).find((r) => r.id === c.targets[0])) +
              '.'
            : 'Use Recall to see the original picture.'
          : c.reply
            ? 'An open item adds a page. A callback takes six seconds.'
            : remaining < 0
              ? 'Overdue. There is still credit for a late signature.'
              : 'A correction adds one page of work. Check before filing.')
  panel(a, tag + ' · ' + c.title, c.text, note, due, correction ? 'error' : ready ? 'reply' : '')
  const picks = c.options
    .map((o, i) =>
      callButton(
        'file',
        '<kbd>' + ['A', 'B', 'C'][i] + '</kbd><span>' + o + '</span>',
        'finding',
        i,
        c.misses?.includes(o),
      ),
    )
    .join('')
  const back = callButton('review', 'Glass', 'text-key')
  const body = waiting
    ? '<div class="register">Reply in ' +
      (c.repliedAt - s.time) +
      ' seconds</div>' +
      callButton('jump', 'Advance to next event', 'primary')
    : picks
  const extra =
    c.reply && !ready && !waiting
      ? callButton('ring', 'Call back · ' + s.rings + ' left', 'secondary', '', !s.rings || c.errors)
      : recall
        ? callButton('recall', 'Recall picture', 'secondary')
        : ''
  refresh('controls', '<div class="line"><label>Brief command</label>' + back + '</div>' + body + extra)
}

function paint() {
  const p = s.plant
  const r = plantReadout(p),
    grade = result(s)
  set('at', now())
  set('watchName', (daily ? 'Daily ' : 'Watch ') + (s.level + 1) + ' / 3')
  set('dateCode', paused ? 'Paused' : 'Boston · 1963')
  set('onTime', grade.onTime + ' / ' + grade.goal)
  $('onTime').style.color = grade.pass ? 'var(--mint)' : ''
  $('elapsed').style.width = (100 * s.time) / length + '%'
  $('hold').dataset.paused = String(paused)
  $('hold').disabled = !s.started || s.finished
  $('hold').setAttribute('aria-label', paused ? 'Resume watch' : 'Pause watch')
  refresh('hold', icon(paused ? 'play' : 'pause'))
  set('speed', speed + '×')
  refresh('audio', icon(mute ? 'mute' : 'speaker'))
  $('audio').setAttribute('aria-label', mute ? 'Enable sound' : 'Mute sound')
  $('lineButton').classList.toggle('ringing', lamp(s))
  $('lineButton').setAttribute('aria-label', lamp(s) ? 'Line 2 waiting' : 'Line 2')
  $('logButton').setAttribute('aria-label', 'Watch log')
  set('screenClock', clock(s.level, frameNow() * 2.6))
  refresh(
    'liveLED',
    '<i></i> ' + (frame !== null ? 'Tape' : paused ? 'Paused' : s.started ? 'Live' : 'Ready'),
  )
  $('liveLED').classList.toggle('past', frame !== null)
  each('.plunger', (b) => {
    const k = b.dataset.do
    const on = {
      filter: b.dataset.value === filter,
      map,
      labels,
      trails,
      zoom: zoom === 2,
      live: frame === null,
      recall: frame !== null && frame === selected(s)?.frame,
    }[k]
    if (on !== undefined) b.setAttribute('aria-pressed', String(on))
    if (k === 'next') b.disabled = frameNow() >= frameAt(s.time)
    if (k === 'previous') b.disabled = frameNow() === 0
  })
  const work = r.loads
    .map(
      (n, i) =>
        '<button data-do="floor" data-value="' +
        i +
        '" class="' +
        (n > 8 * r.rates[i] ? 'busy' : '') +
        '" title="Manage ' +
        rooms[i] +
        '. ' +
        n +
        ' units waiting"><span>' +
        rooms[i] +
        '</span><b>' +
        p.crew[i] +
        (p.boost[i] ? '+' : '') +
        '</b><i style="--fill:' +
        Math.min(100, Math.ceil(n / 2) * 10) +
        '%"></i></button>',
    )
    .join('')
  refresh('rooms', work)
  set(
    'machine',
    'CPU ' + p.duty + ' · ' + p.heat[p.duty === 'A' ? 0 : 1] + '%   /   Drum ' + r.used + ' of ' + r.capacity,
  )
  set(
    'advice',
    s.level > 0 && r.log && r.rates[1] < 2 && Math.max(...p.heat) < 76
      ? 'Send a second hand to Command.'
      : r.advice,
  )
  $('building').classList.toggle(
    'ringing',
    p.heat[p.duty === 'A' ? 0 : 1] >= 80 || r.blocked || (s.level > 0 && r.log >= 6 && r.rates[1] < 2),
  )
  set('actionCount', count(s.actions, 'action') + ' left')
  ticket()
  audio()
}
function dismiss() {
  detach?.()
  detach = null
  if (sheet.open) sheet.close()
  sheet.className = ''
  modal = ''
  lastTick = performance.now()
  audio()
}
function dialog(kind, kicker, title, body, canClose = true) {
  if (sheet.open) dismiss()
  modal = kind
  sheet.innerHTML =
    (canClose ? callButton('close', icon('close'), 'close') : '') +
    '<label>' +
    kicker +
    '</label><h2 id="panelTitle">' +
    title +
    '</h2>' +
    body
  sheet.querySelector('.close')?.setAttribute('aria-label', 'Close')
  sheet.showModal()
  sheet.scrollTop = 0
  audio()
}
function guide() {
  dialog(
    'guide',
    'Operator reference · exercise only',
    'Work the watch',
    '<p><b>Read the middle row.</b> Tap the group on the round display that matches your ticket, or use Report list. For two flights, mark both. The top line is the report ID. The bottom is the filing time.</p>' +
      '<p><b>Office requests.</b> If the ticket asks for the oldest, middle or latest report, press the office key to narrow the list. Compare the bottom lines.</p>' +
      '<p><b>Read before signing.</b> A caller can be wrong. A correction adds a sheet. With conflicting statements, leave the claim open for one more page of work or spend a callback for a signed answer. Another call can be worked during the six-second wait.</p>' +
      '<p><b>The crew still needs time.</b> The countdown is time left for Command to sign. A single sheet usually takes 14 seconds to go through all four rooms. Prioritize urgent work under Manage crew. Run 5s advances until the next event or five seconds, whichever comes first.</p>' +
      '<p><b>Make the evening edition.</b> When two notices arrive together, the paper offers a bonus. Get both signed before press time for 75 points and 25 seconds of extra help at Command. Each notice still has its own deadline.</p>' +
      '<p><b>Protect the computer room.</b> At 80 heat the active computer slows. At 100 it rests. A duty change costs four seconds. Extra hands at Command help empty the drum. Desk checks can buy 25 seconds of help without moving staff.</p>' +
      '<p><b>Pause whenever you need to.</b> Space stops the clock but leaves all decisions open. Recall and the − / + keys show earlier pictures. Live returns to the present. Holding a picture does not stop staff or deadlines.</p>' +
      '<p>Use 1–8 for reports, A/B/C to file, R for the crew, L for the log and Esc for the watch menu. Planning and hands-on assignments pause the clock. Speed changes between normal, double and half time.</p>' +
      '<p class="fine">Fictional 1963 training records and compressed time. The console and computer are inspired by SAGE. The workflow and scoring are designed for play.</p>' +
      menuActions(callButton('close', 'Back to the watch', 'primary')),
  )
}
function ledger() {
  const r = result(s)
  dialog(
    'log',
    now() + ' · ' + s.rings + ' callbacks left',
    'Watch log',
    line('On time', r.onTime + ' / ' + r.goal) +
      line('Late · Open', r.late + ' · ' + r.open) +
      line('Clean streak · Longest', s.streak + ' · ' + s.longest) +
      line('Career score', total(s)) +
      '<p class="fine">The clock is stopped. Signed sheets awaiting a log copy still take drum space.</p>' +
      s.activity
        .slice()
        .reverse()
        .map(
          (e) =>
            '<div class="scoreline logline"><time>' +
            clock(s.level, e.time) +
            '</time><span>' +
            e.text +
            '</span></div>',
        )
        .join('') +
      menuActions(callButton('close', 'Return', 'primary')),
  )
}
function lineTwo() {
  const f = favors[s.level]
  if (!lamp(s))
    return dialog(
      'phone',
      'Line two',
      'Telephone office',
      '<p>' +
        (s.favor
          ? f[2]
          : s.time < 65
            ? 'No personal calls yet. The key will light when a colleague needs your help.'
            : 'The other line has cleared.') +
        '</p><p>Callbacks available for disputed reports · ' +
        s.rings +
        '</p>' +
        menuActions(callButton('close', 'Return', 'primary')),
    )
  dialog(
    'phone',
    'Line two · ' + count(s.actions, 'action') + ' remaining',
    f[0],
    '<p>' +
      f[1] +
      '</p><p class="fine">The line will close at ' +
      clock(s.level, 155) +
      '. Agreeing also adds 30 points.</p>' +
      menuActions(
        callButton('lend', 'Send a hand', 'primary', 'yes', !s.actions),
        callButton('lend', 'Decline the request', 'secondary', 'no'),
        callButton('close', 'Decide later'),
      ),
  )
}
function menu() {
  dialog(
    'menu',
    daily ? 'Daily watch · ' + today : 'Direction center · 1963',
    shifts[s.level].name,
    '<p>' +
      (volatile
        ? 'Browser storage is unavailable. Progress may last only this session.'
        : 'Your decisions are saved on this device. The clock stops while you are away.') +
      '</p>' +
      line('Best score', high) +
      menuActions(
        callButton('close', 'Back to the watch', 'primary'),
        callButton('log', 'Watch log'),
        callButton('help', 'Field guide'),
        callButton('confirm', 'Restart watch', 'secondary', 'retry'),
        callButton('confirm', daily ? 'Restart daily run' : 'New career', 'secondary', 'new'),
        callButton('mode', daily ? 'Return to career' : 'Daily watch'),
        callButton('title', 'Title screen'),
      ),
  )
}
function report() {
  const r = result(s),
    watch = shifts[s.level],
    last = s.level === 2
  const first = s.calls.find((c) => c.signed === null || c.signed > c.limit)
  let advice = 'Every report reached Command in time.'
  if (first)
    advice =
      first.title +
      ' · ' +
      (first.filed === null
        ? 'The slip stayed on your desk. Pause to check the queue when two calls arrive together.'
        : first.limit - first.filed < first.pages * 13
          ? 'The crew received it with only ' +
            Math.max(0, first.limit - first.filed) +
            ' seconds left. File earlier or prioritize it.'
          : 'The crew had work waiting. Check the forecast, shift a hand to Command and watch computer heat.')
  const final = [...s.previous, r]
  const history = s.calls
    .map((c) =>
      line(
        pad(c.id) + ' · ' + c.title,
        c.signed === null
          ? c.filed === null
            ? 'Unfiled'
            : 'In work'
          : c.signed <= c.limit
            ? 'On time'
            : 'Late',
      ),
    )
    .join('')
  const body =
    '<div class="stars" aria-label="' +
    r.stars +
    ' out of 3 stars">' +
    '★'.repeat(r.stars) +
    '☆'.repeat(3 - r.stars) +
    '</div>' +
    '<p>' +
    (r.pass
      ? watch.end
      : 'The next shift inherits too much uncertainty. Run the hour again with the same reports.') +
    '</p>' +
    line('On time · ' + r.goal + ' needed', r.onTime + ' / ' + s.calls.length) +
    line('Late · Unfinished', r.late + ' · ' + r.missing) +
    line('Settled by phone · Open', r.resolved + ' · ' + r.open) +
    line('Editions printed · Bonus', r.editions + ' / ' + s.editions.length + ' · +' + r.editions * 75) +
    line('Score this watch', r.score) +
    '<p>' +
    advice +
    '</p>' +
    (last && r.pass
      ? '<p><b>Across three watches</b><br>' +
        final.reduce((total, w) => total + w.onTime, 0) +
        ' / 36 on time · ' +
        final.reduce((n, w) => n + w.stars, 0) +
        ' / 9 stars · ' +
        total(s) +
        ' points</p>'
      : '') +
    '<details><summary>Signed returns and scoring</summary>' +
    history +
    '<p>Each on-time signature earns 100. Late earns 35. A clean signature adds 10, a resolved dispute 25, and each successful desk check 10. The longest clean streak pays 5 per report. Lending a hand adds 30.</p>' +
    '<p>Earn a star by reaching the goal. For two, finish all returns with at most two late. For three, avoid errors and delays and resolve at least two disputes by phone.</p></details>'
  const options =
    r.pass && !last
      ? '<p><b>Choose equipment or staff for the rest of the night</b></p>' +
        menuActions(
          ...Object.entries(upgrades)
            .filter(([key]) => !s.grants.includes(key))
            .map(([key, [name, desc]]) =>
              callButton(
                'upgrade',
                '<strong>' + name + '</strong><small>' + desc + '</small>',
                'secondary grant',
                key,
              ),
            ),
        )
      : ''
  dialog(
    'report',
    watch.name + ' · ' + total(s) + ' points',
    r.pass ? (last ? 'Center certified' : 'Watch complete') : 'Watch incomplete',
    body +
      options +
      menuActions(
        last && r.pass ? callButton('new', daily ? 'Replay daily' : 'New career', 'primary') : '',
        callButton('retry', 'Replay this watch', r.pass ? 'secondary' : 'primary'),
        callButton('title', 'Title screen'),
      ),
    false,
  )
}

function floor(focus = null) {
  if (sheet.open) dismiss()
  if (roster.open || s.finished) return
  floorCleanup = mountFloor(roster, s, {
    focus,
    action: (name, arg) => {
      const ok = dispatch('plant', [name, arg])
      if (ok) {
        cue('click')
        if (name === 'move') speak('move', lastVoice !== 'move')
        paint()
      }
      return ok
    },
    run: runCrew,
    desk,
    close: closeFloor,
  })
  audio()
}
function closeFloor() {
  floorCleanup?.()
  floorCleanup = null
  lastTick = performance.now()
  paint()
}
function desk(f) {
  if (!s.started || s.finished || !s.actions || s.plant.boost[f]) return
  closeFloor()
  const k = (s.key + 71 * s.actions + f * 487) >>> 0
  if (f === 1) {
    const serial = 100 + Math.floor(k % 800)
    const paper = [serial, serial + 1, serial + 2, serial + 3]
    const digit = k % 4
    const values = paper.map((n, i) => (i === digit ? n + (k % 2 ? 1 : -1) : n))
    dialog(
      'sign',
      'Records office · One action',
      'Sign the ledger',
      '<p>One clerk copied the wrong page number. Mark that row to clear the backlog for 25 seconds.</p>' +
        '<div class="line"><label>Original &nbsp; / &nbsp; Carbon</label></div>' +
        menuActions(
          ...paper.map((n, i) => callButton('sign', 'Page ' + n + '   /   ' + values[i], 'secondary', i)),
          callButton('close', 'Cancel'),
        ),
    )
    sheet.dataset.page = String(digit)
    return
  }
  modal = 'task'
  sheet.className = 'task'
  sheet.innerHTML = '<div></div>'
  sheet.showModal()
  let filed = false
  const apply = (ok) => {
    if (ok !== null && !filed) {
      filed = dispatch('aid', [f, ok])
      cue(ok ? 'clear' : 'warning')
      paint()
    }
  }
  const finish = (ok) => {
    apply(ok)
    dismiss()
    floor(f)
  }
  const options = {
    live: true,
    watch: s.level,
    turn: 4 - s.actions + 2,
    seed: k,
    order: { id: k % 99, name: 'Live watch · Office return' },
    heat: s.plant.heat[s.plant.duty === 'A' ? 0 : 1],
    duty: s.plant.duty,
    onFile: apply,
    cue,
  }
  detach =
    f === 2
      ? mountComputer(sheet.firstElementChild, options, finish)
      : (f === 3 ? mountPatch : mountProof)(sheet.firstElementChild, k, finish)
  audio()
}
function begin() {
  if (!dispatch('start')) return
  clearGlass()
  paused = false
  elapsed = 0
  lastTick = performance.now()
  cue('start')
  speak('opening' + s.level)
  noScroll()
}
function reset(action, value) {
  if (action === 'new') {
    tape = session(daily ? today : newSeed(), mode)
    s = tape.state
    save()
  } else if (!dispatch(action, value)) return
  dismiss()
  paused = false
  elapsed = 0
  cacheKey = ''
  clearGlass()
  table = false
  lastTick = performance.now()
  speak('opening' + s.level, false)
  noScroll()
}
function runCrew() {
  const from = s.time
  elapsed = 0
  const events = progress(false, 5)
  if (events.includes('end')) return ''
  const message = {
    rush: 'Two calls waiting. Return to the glass.',
    conflict: 'A disputed call is waiting on the glass.',
    arrival: 'New call. Return to the glass.',
    amend: 'An amended return is waiting on the glass.',
    reply: 'A clerk called back. The reply is on the glass.',
    printed: 'Both notices printed. Command has extra help.',
    slipped: 'The paper went to press. Regular deadlines still apply.',
    overdue: 'A deadline has passed. File for partial credit.',
    side: 'Line 2 is waiting.',
    late: 'Command signed a late return.',
    warm: 'The computer room is getting hot.',
    signed: 'Command signed a return.',
    final: 'Fifteen minutes left on the clock.',
  }
  const stop = Object.keys(message).find((k) => events.includes(k))
  return (
    '+' +
    (s.time - from) +
    's · ' +
    (stop
      ? message[stop]
      : pending(s).length
        ? count(pending(s).length, 'call') + ' waiting on the glass.'
        : 'No new calls.')
  )
}
function progress(jump, steps = 1) {
  if (!s.started || s.finished) return
  const active = s.active,
    from = s.time
  const events = jump ? advanceToEvent(s) : tick(s)
  for (let i = 1; i < steps && !events.length && !s.finished; i++) events.push(...tick(s))
  tape.remember(s.time - from)
  if (active !== s.active) clearGlass()
  eventVoice(events)
  save()
  if (s.finished) {
    if (roster.open) closeFloor()
    const grade = result(s)
    voice.stop()
    cue(grade.pass ? 'win' : 'fail')
    speak(grade.pass ? (grade.stars === 3 ? 'record' : 'end' + s.level) : 'retry')
    report()
  }
  paint()
  return events
}
function operate(action, value) {
  if (!action) return
  sound.unlock()
  const n = Number(value)
  const c = selected(s)
  if (action !== 'audio' && action !== 'pick') cue('click')
  switch (action) {
    case 'title':
      location.href = '../'
      return
    case 'mode':
      location.href = daily ? './dispatch.html' : './dispatch.html?daily'
      return
    case 'menu':
      return menu()
    case 'close':
      dismiss()
      break
    case 'help':
      return guide()
    case 'log':
      return ledger()
    case 'report':
      return report()
    case 'edition': {
      const group = press(s)
      if (!group) return
      return dialog(
        'edition',
        'Evening paper · ' + (group.due - s.time) + ' seconds left',
        'Make the edition',
        group.ids
          .map((id) => {
            const c = s.calls[id - 1]
            return line(
              pad(id) + ' · ' + c.title,
              c.signed !== null ? 'Signed' : c.filed === null ? 'On desk' : 'In work',
            )
          })
          .join('') +
          '<p>Get both notices signed by ' +
          clock(s.level, group.due) +
          ' to earn 75 points and 25 seconds of extra help at Command. Even if the paper goes to press, keep working toward the regular deadlines.</p>' +
          (group.ids.some((id) => s.calls[id - 1].reply && s.calls[id - 1].filed === null) && s.rings
            ? '<p>Try calling back on the disputed account first. You can work the other notice while the clerk checks.</p>'
            : '<p>Check the press estimate in the crew roster. A desk assignment can give the busiest room an extra hand.</p>') +
          menuActions(callButton('floor', 'Crew roster', 'primary'), callButton('close', 'Return')),
      )
    }
    case 'favor':
      return lineTwo()
    case 'lend':
      if (dispatch('favor', value === 'yes')) speak(value === 'yes' ? 'thanks' : 'standby')
      dismiss()
      break
    case 'confirm':
      return dialog(
        'confirm',
        'Confirm restart',
        value === 'retry' ? 'Restart this watch?' : 'Start again?',
        '<p>' +
          (value === 'retry'
            ? 'Your earlier watches and upgrades will stay. The current hour will start over.'
            : 'This run and its improvements will be replaced. Your best score stays.') +
          '</p>' +
          menuActions(callButton(value, 'Confirm restart', 'primary'), callButton('close', 'Cancel')),
      )
    case 'retry':
    case 'upgrade':
    case 'new':
      reset(action, value)
      break
    case 'floor':
      return floor(value == null || value === '' ? null : n)
    case 'sign': {
      const ok = Number(sheet.dataset.page) === n
      dispatch('aid', [1, ok])
      cue(ok ? 'clear' : 'warning')
      if (ok) {
        dismiss()
        return floor(1)
      }
      return dialog(
        'review',
        'Records office',
        'Carbon mismatch',
        '<p>Row ' +
          (Number(sheet.dataset.page) + 1) +
          ' had the wrong number. One director action spent.</p>' +
          menuActions(callButton('floor', 'Back to the crew', 'primary', 1)),
      )
    }
    case 'start':
      begin()
      break
    case 'pause':
      if (s.started && !s.finished) {
        paused = !paused
        lastTick = performance.now()
        if (paused) voice.stop()
      }
      break
    case 'speed':
      speed = speed === 1 ? 2 : speed === 2 ? 0.5 : 1
      break
    case 'audio':
      mute = !mute
      write(muteKey, String(mute))
      if (mute) voice.stop()
      else speak(lastVoice)
      break
    case 'speak':
      if (mute) {
        mute = false
        write(muteKey, 'false')
      }
      speak(lastVoice)
      break
    case 'jump':
      elapsed = 0
      lastTick = performance.now()
      return progress(true)
    case 'select':
      if (c?.id !== n && dispatch('select', n)) {
        clearGlass()
        if (s.opened && hasReply(s, selected(s))) speak('callback', false)
      }
      break
    case 'review':
      if (dispatch('review')) {
        selectedId = null
        zoom = 1
        filter = 'all'
        table = true
      }
      break
    case 'pick':
      return pick(value)
    case 'ring': {
      const id = s.active
      if (dispatch('ring')) {
        if (id !== s.active) clearGlass()
        cue('route')
        noScroll()
      }
      break
    }
    case 'file': {
      if (!c || !dispatch('file', c.options[n])) return
      if (c.filed === null) {
        speak('bad')
        cue('warning')
      } else {
        clearGlass()
        cue('clear')
        if (plantReadout(s.plant).pending >= 3) speak('backlog')
        else speak('filed', c.id === 1)
      }
      noScroll()
      break
    }
    case 'map':
      map = !map
      break
    case 'trails':
      trails = !trails
      break
    case 'labels':
      labels = !labels
      break
    case 'filter':
      filter = value
      zoom = 1
      break
    case 'home':
      zoom = 1
      filter = 'all'
      break
    case 'zoom':
      zoom = zoom === 2 ? 1 : 2
      break
    case 'recall':
      frame = c?.frame ?? Math.max(0, frameAt(s.time) - 4)
      filter = 'all'
      zoom = 1
      labels = true
      break
    case 'previous':
      frame = Math.max(0, frameNow() - 1)
      break
    case 'next':
      frame = Math.min(frameAt(s.time), frameNow() + 1)
      break
    case 'live':
      frame = null
      break
    case 'table':
      table = !table
      break
  }
  paint()
}
document.addEventListener('click', (event) => {
  const b = event.target.closest('[data-do]')
  if (b && !b.disabled) operate(b.dataset.do, b.dataset.value)
})
$('intensity').addEventListener('input', (e) => {
  bright = Number(e.target.value) / 100
})
sheet.addEventListener('cancel', (e) => {
  if (modal === 'task') return
  e.preventDefault()
  if (modal !== 'report') dismiss()
})
window.addEventListener('keydown', (e) => {
  if (
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    e.repeat ||
    sheet.open ||
    roster.open ||
    e.target.tagName === 'INPUT'
  )
    return
  const k = e.key.toLowerCase()
  const acts = {
    ' ': 'pause',
    r: 'floor',
    l: 'log',
    '?': 'help',
    escape: 'menu',
    arrowleft: 'previous',
    arrowright: 'next',
  }
  if (Object.hasOwn(acts, k)) {
    e.preventDefault()
    operate(acts[k])
    return
  }
  if (s.opened && /^[abc]$/.test(k)) {
    const b = document.querySelector('[data-do=file][data-value="' + 'abc'.indexOf(k) + '"]')
    if (b) {
      e.preventDefault()
      b.click()
    }
  } else if (/^[1-8]$/.test(k) && picture()[Number(k) - 1]) {
    e.preventDefault()
    operate('pick', picture()[Number(k) - 1].id)
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && s.started && !s.finished) {
    paused = true
    voice.stop()
    save()
    paint()
  }
  lastTick = performance.now()
})
function pulse() {
  const now = performance.now(),
    delta = Math.max(0, Math.min(1000, now - lastTick))
  lastTick = now
  if (!running()) return
  elapsed += delta * speed
  while (elapsed >= 1000 && running()) {
    elapsed -= 1000
    progress(false)
  }
}
if (s.opened && selected(s)?.frame !== undefined) frame = selected(s).frame
speak(
  !s.started
    ? 'opening' + s.level
    : s.finished
      ? 'end' + s.level
      : s.active === null
        ? 'filed'
        : hasReply(s, selected(s))
          ? 'callback'
          : press(s)
            ? 'edition'
            : 'opening' + s.level,
  false,
)
paint()
if (s.finished) report()
else if (initial.has('guide')) {
  history.replaceState(null, '', location.pathname)
  guide()
}
setInterval(pulse, 100)
