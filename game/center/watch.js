import { icon, decorate, reduce } from '../art.js'
import { Sound } from '../sound.js'
import { WatchVoice, dialogue } from './watch-voice.js'
import { mountGlass, printGlass } from './glass.js'
import { mountCrew } from './watch-crew.js'
import { forecast, mountFloor } from './live-floor.js'
import { mountPatch } from './patch.js'
import { mountProof } from './proof.js'
import { mountComputer } from './computer.js'
import { plantReadout, setupStatus } from './plant.js'
import { upgrades } from './live-model.js'
import { clock } from './dispatches.js'
import {
  makeRun,
  restore,
  picture,
  leader,
  result,
  points,
  now,
  shownTime,
  remaining,
  watches,
  onReel,
  todo,
  inWork,
  actionName,
  candidates,
  hintFor,
  clues,
  verbs,
  circuit,
  route,
} from './watch-model.js'

decorate()
const $ = (id) => document.getElementById(id)
const set = (id, text) => {
  if ($(id).textContent !== String(text)) $(id).textContent = text
}
const each = (query, fn) => document.querySelectorAll(query).forEach(fn)
const initial = new URLSearchParams(location.search)
const today = Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
const daily = initial.has('daily')
const mode = daily ? 'daily' : 'career'
const storeKey = 'sage.radar.v1.' + mode
const sound = new Sound(),
  voice = new WatchVoice(sound)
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

function load() {
  const data = read(storeKey)
  if (data)
    try {
      const play = restore(data)
      if (!daily || play.state.seed === today) return play
    } catch {
      volatile = true
    }
  return makeRun(daily ? today : newSeed())
}
let run = load(),
  s = run.state
let paused = s.started,
  speed = 1,
  elapsed = 0,
  lastTick = performance.now(),
  modal = '',
  detach = null,
  floorCleanup = null
let lastVoice = '',
  alarm = '',
  layer = 'both',
  zoom = 1,
  map = true,
  trails = true,
  labels = true,
  grid = true,
  bright = 1.08
const running = () =>
  s.started && !s.finished && !s.intermission && !paused && !sheet.open && !roster.open && !document.hidden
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
  write(storeKey, run.snapshot())
  if (s.finished && points(s) > high) {
    high = points(s)
    write(storeKey + '.best' + (daily ? today : ''), String(high))
  }
}
function dispatch(action, value) {
  const signal = run.execute(action, value)
  s = run.state
  if (signal) save()
  return signal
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

function html(id, content) {
  const el = $(id)
  if (el.__html === content) return
  el.__html = content
  // A forecast may change between pointerdown and pointerup. Update the
  // legends without taking the switch out from under the operator's hand.
  if ((id === 'pen' || id === 'slips') && el.firstElementChild?.matches('button')) {
    const next = document.createElement('template')
    next.innerHTML = content
    const buttons = [...next.content.children]
    if (
      buttons.length === el.children.length &&
      buttons.every((b, i) => {
        const prev = el.children[i]
        return (
          b.matches('button') && prev.dataset.do === b.dataset.do && prev.dataset.value === b.dataset.value
        )
      })
    ) {
      buttons.forEach((b, i) => {
        const prev = el.children[i]
        prev.className = b.className
        prev.disabled = b.disabled
        if (prev.innerHTML !== b.innerHTML) prev.replaceChildren(...b.childNodes)
      })
      return
    }
  }
  el.innerHTML = content
}
function clearView() {
  alarm = ''
  layer = 'both'
  zoom = 1
  labels = true
}
function reset(action, value) {
  if (action === 'new') {
    run = makeRun(daily ? today : newSeed())
    s = run.state
    save()
  } else if (!dispatch(action, value)) return
  dismiss()
  clearView()
  paused = false
  elapsed = 0
  lastTick = performance.now()
  speak('opening' + s.level, false)
  noScroll()
}

let view
mountGlass($('glass'), () => view, pick)
function redraw() {
  const records = s.sync ? leader(s) : picture(s, layer)
  const point = records.find((r) => r.id === s.marks.at(-1))
  const tutorial = !s.level && s.reel === 0 && s.calls[0].filed === null
  const hint = todo(s).find((c) => c.id === s.hint) ?? (tutorial ? s.calls[0] : null)
  const links = inWork(s)
    .filter((c) => c.reel === s.reel && c.slots.length === 2 && c.filed <= shownTime(s))
    .map((c) => c.slots.map((i) => 'p' + i))
  if (s.marks.length === 2) links.push(s.marks)
  view = {
    records,
    frame: Math.floor(shownTime(s) / 2.6),
    marked: s.tape === null ? s.marks : [],
    selected: s.tape === null ? s.marks.at(-1) : null,
    center: zoom === 2 && point ? { x: point.x, y: point.y } : { x: 500, y: 500 },
    links,
    guide:
      hint && s.tape === null ? hint.slots.map((i) => 'p' + i).filter((id) => !s.marks.includes(id)) : [],
    bright,
    map,
    trails,
    labels,
    grid,
    zoom,
    reduced: reduce.matches,
  }
}
function pick(id) {
  sound.unlock()
  if (!s.started) {
    begin()
  }
  if (s.finished || s.intermission) return
  if (s.sync) {
    if (s.sync.target === s.sync.cursor) operate('lock')
    return
  }
  if (modal === 'list') dismiss()
  const row = picture(s).find((r) => r.id === id)
  if (!row) return
  alarm = ''
  if (row.queued) {
    const c = inWork(s).find((o) => o.reel === s.reel && o.slots.includes(row.index))
    if (c) return inspect(c.id)
    return
  }
  const signal = dispatch('mark', id)
  if (!signal && s.tape !== null) alarm = 'This is a held picture. Press Live before marking a new change.'
  if (signal === 'wrongTape') alarm = 'That ID belongs to another copy. Read the top line on the tape.'
  cue(signal === 'recovered' ? 'clear' : signal === 'wrongTape' ? 'warning' : 'select')
  if (signal === 'recovered' || s.marks.length === 2) zoom = 1
  paint()
}
function begin() {
  if (s.started) return
  dispatch('start')
  paused = false
  elapsed = 0
  lastTick = performance.now()
  cue('start')
  speak('opening' + s.level)
  clearView()
  noScroll()
}
function eta(c, direct) {
  const p = structuredClone(s.plant)
  route(p, c, direct)
  return forecast(p, 240 - s.time).get(c.id) ?? Infinity
}
function body(kicker, tag, title, copy, error = false) {
  set('meta', kicker)
  set('by', tag)
  set('subject', title)
  set('instruction', copy)
  $('ticket').classList.toggle('problem', error)
}
const note = (a, b) => '<strong>' + a + '</strong><small>' + b + '</small>'
function pen() {
  const selected = s.marks
  const active = todo(s)
  const c = candidates(s),
    tip = hintFor(s)
  const current = picture(s)
  const watch = watches[s.level]
  const names = selected.map((id) => current.find((r) => r.id === id)?.tag).join(' + ')
  const next = onReel(s).find((o) => o.at > s.time)
  const work = inWork(s)
  $('jump').hidden = false
  const clear = $('tools').querySelector('[data-do=clear]')
  clear.disabled = !selected.length && s.tape === null && !alarm && !s.hint
  $('tools').hidden = !s.started || s.finished
  $('tools').querySelector('[data-do=hint]').disabled = !active.length
  set('jump', active.length ? 'Step 5s ›' : 'Next event ↠')
  const primary = (action, text, desc, value = '', disabled = false) =>
    callButton(action, note(text, desc), 'power', value, disabled)
  if (!s.started) {
    body(
      (daily ? 'Daily · ' : 'Watch ') + (s.level + 1) + ' / 3',
      watch.goal + ' of ' + s.calls.length + ' needed',
      watch.name,
      s.level
        ? watch.story
        : 'Match your scope to the wall upstairs. Tap the loose plus inside the flashing corners, then send the change through the crew.',
    )
    html(
      'pen',
      primary('start', 'Take the watch', '3 pictures · 4 min') +
        callButton('help', note('How to play', 'Console keys'), 'alt'),
    )
    return
  }
  if (s.finished || s.intermission) {
    body(
      'Command photograph',
      now(s),
      s.photos.at(-1).perfect ? 'Pictures agree' : 'Picture recorded',
      s.last,
    )
    html('pen', primary('report', 'View result', 'Review this picture'))
    return
  }
  if (s.sync) {
    const { cursor, target } = s.sync
    const lined = cursor === target
    $('tools').hidden = true
    body(
      'Film leader · Reel two',
      remaining(s) + 's to photo',
      lined ? 'Prints aligned' : 'Line up the films',
      lined
        ? 'The marks overlap. Lock the two films together to start editing.'
        : 'Step the wall film back or forward until its violet squares sit on the amber crosses. Both films keep moving.',
    )
    html(
      'pen',
      '<div class="shuttle">' +
        callButton('frame', '−', 'notch', -1, cursor <= -5) +
        '<div class="shuttle-score"><b>Overlap ' +
        (100 - 10 * Math.abs(cursor - target)) +
        '%</b><div aria-hidden="true">' +
        Array.from({ length: 11 }, (_, i) => '<i class="' + (i === cursor + 5 ? 'pin' : '') + '"></i>').join(
          '',
        ) +
        '</div></div>' +
        callButton('frame', '+', 'notch', 1, cursor >= 5) +
        '</div>' +
        callButton('lock', note('Lock', '+50 pts'), 'power', '', !lined) +
        callButton('delegate', note('Crew', '1 action'), 'alt', '', !s.actions),
    )
    return
  }
  if (s.tape !== null) {
    const recall = c?.kind === 'restore'
    body(
      'Tape · ' + (s.tape < s.reel * 80 ? 'Leader' : clock(s.level, Math.max(0, s.tape))),
      paused ? 'Paused' : 'Clock running',
      recall ? 'Find ' + names + ' on tape' : 'Earlier picture',
      alarm ||
        (recall
          ? 'Mark the same top ID here to recover its label from the earlier picture.'
          : 'You can inspect this picture. Return to Live to mark a change.'),
      !!alarm,
    )
    html(
      'pen',
      primary('live', 'Return to live', 'Release the tape') +
        callButton('list', note('Tape index', 'All symbols'), 'alt'),
    )
    return
  }
  if (!selected.length) {
    const first = active.length === 1 && tip?.id === 1 && !s.level
    let title, copy
    if (active.length) {
      title = first
        ? 'Find the loose plus'
        : active.length > 1
          ? count(active.length, 'change') + ' on the glass'
          : {
              post: 'A copy is missing',
              erase: 'An extra copy',
              link: 'One ID in two places',
              swap: 'Crossed labels',
              restore: 'A blank label',
            }[tip.kind]
      copy = clues[tip.kind]
      if (layer !== 'both')
        copy =
          'Only the ' +
          (layer === 'local' ? 'local film' : 'wall') +
          ' is showing. Compare overlays both copies.'
    } else {
      title = work.length ? 'Crew at work' : 'Pictures agree'
      const hot = plantReadout(s.plant)
      copy = work.length
        ? 'The dotted marks are in the queue. Tap a job for priority, or move someone between floors.'
        : next
          ? 'Next revision in ' + (next.at - s.time) + 's. Use Next event to advance the film.'
          : 'All changes posted. Advance to the photograph or prepare your crew.'
      if (hot.blocked || Math.max(...s.plant.heat) >= 80) copy = hot.advice
    }
    body(
      active.length ? 'Light pen · ' + count(active.length, 'change') : 'Command wall',
      tip ? 'Priority ' + Math.max(0, tip.limit - s.time) + 's' : 'Photo in ' + remaining(s) + 's',
      alarm ? 'Check the glass' : title,
      alarm || copy,
      !!alarm,
    )
    html(
      'pen',
      active.length
        ? '<div class="pen-legend"><span><b>+</b> Local</span><span><b>□</b> Wall</span><span><b>⊞</b> Paired</span></div>'
        : primary('jump', 'Next event', work.length ? 'Watch the queue' : 'Advance the film') +
            callButton('floor', note('Work a desk', count(s.actions, 'action')), 'alt'),
    )
    $('jump').hidden = !active.length
    return
  }
  $('jump').hidden = false
  const op = actionName(s)
  if (!c) {
    body(
      'Light pen',
      names,
      'Copies agree',
      'This return is already paired. Clear the pen or tap it again, then find a difference.',
    )
    html(
      'pen',
      primary('clear', 'Clear pen', 'Keep looking') +
        callButton('hint', note('Show me', 'Mark a change'), 'alt'),
    )
    return
  }
  if (op === 'restore' && !s.recovered) {
    body(
      'Light pen · ' + names,
      'Archive needed',
      'Recover the name',
      'Press Tape. Find this top ID on the earlier picture, then touch it to copy the original label.',
    )
    html(
      'pen',
      primary('tape', 'Read tape', 'Hold earlier picture') +
        callButton('clear', note('Release', 'Clear pen'), 'alt'),
    )
    return
  }
  if (op === 'swap' && selected.length === 1) {
    const r = current.find((r) => r.id === selected[0])
    body(
      'Light pen · ' + names,
      'Mark 2 of 2',
      'Find the other half',
      r.local + ' on the film, ' + r.wall + ' on the wall. Mark the tag with those two names reversed.',
    )
    html(
      'pen',
      '<div class="pen-legend"><span>01 · ' + names + '</span><span>02 · Select partner</span></div>',
    )
    return
  }
  const cost = selected.length
  const proposed = { id: c.id, weight: cost }
  const predict = (direct) => {
    const seconds = eta(proposed, direct)
    if (!Number.isFinite(seconds)) return 'After watch'
    return (
      seconds +
      's' +
      (seconds > remaining(s) ? ' · Misses photo' : seconds > c.limit - s.time ? ' · Late' : ' · In time')
    )
  }
  let copy = {
    post: 'Check for an empty square with this ID. Mark both if it exists, otherwise post the plus.',
    erase: 'Check for a loose plus with this ID. Mark both if it exists, otherwise erase this square.',
    link: 'Both labels must have the same top ID. One correction joins them on the wall.',
    swap: 'The two names should be reversed. Send both labels back to their original places.',
    restore: 'The tape supplied the original name. Send the correction to the wall.',
  }[op]
  if (c.id === 1 && !s.level)
    copy =
      'Send through the Q-7. The square appears when Command finishes. Save your direct lines for a rush.'
  body(
    'Light pen · ' + (s.recovered ? 'Tape read' : count(cost, 'mark')),
    'Priority ' + Math.max(0, c.limit - s.time) + 's',
    verbs[op] + ' · ' + names,
    copy,
  )
  html(
    'pen',
    primary('submit', 'Send · Q-7', predict(false), 'cpu') +
      callButton(
        'submit',
        note('Direct line · ' + s.lines, s.lines ? predict(true) : 'No calls left'),
        'alt',
        'line',
        !s.lines,
      ),
  )
}
function board() {
  const jobs = s.plant.jobs.filter((j) => !j.done)
  const times = forecast(s.plant, 240 - s.time)
  const todoNow = todo(s)
  const last = s.calls.filter((c) => c.signed !== null).sort((a, b) => b.signed - a.signed)[0]
  set('openFloor', 'Desks · ' + count(s.actions, 'action'))
  set('workLabel', jobs.length ? 'Posting · ' + jobs.length : todoNow.length ? 'Wall queue' : 'Command wall')
  if (!jobs.length) {
    const message = last
      ? '✓ ' + last.title + ' · ' + clock(s.level, last.signed)
      : 'Telephone → Q-7 → Display → Command'
    html('slips', '<span class="empty">' + message + '</span>')
    return
  }
  const sorted = jobs.sort((a, b) => Number(b.id === s.plant.rush) - Number(a.id === s.plant.rush))
  html(
    'slips',
    sorted
      .map((j) => {
        const c = s.calls[j.id - 1],
          eta = times.get(j.id)
        const late = !eta || eta > (c.reel + 1) * 80 - s.time
        const progress = j.direct ? [3, 0, 1] : [3, 2, 0, 1]
        return callButton(
          'inspect',
          '<b>' +
            (j.id === s.plant.rush ? '↑ ' : '') +
            c.title +
            '</b><span>' +
            circuit[j.floor] +
            '</span><i>' +
            progress
              .map(
                (f) => '<em class="' + (f === j.floor ? 'current' : j.remaining[f] ? '' : 'done') + '"></em>',
              )
              .join('') +
            '</i><small>' +
            (eta ? eta + 's' : 'Late') +
            '</small>',
          'slip ' + (late ? 'miss' : eta > c.limit - s.time ? 'slow' : ''),
          j.id,
        )
      })
      .join(''),
  )
}
function paint() {
  const r = result(s)
  set('watchName', (daily ? 'Daily ' : 'Watch ') + (s.level + 1) + ' / 3')
  set('at', now(s))
  set('dateCode', paused ? 'Paused' : 'Boston · 1963')
  set('onTime', r.posted + ' / ' + r.goal)
  set('reel', 'Photo ' + (s.reel + 1) + ' / 3')
  set('countdown', remaining(s) + 's')
  $('countdown').classList.toggle('short', remaining(s) <= 15)
  $('elapsed').style.width = (80 - remaining(s)) * 1.25 + '%'
  $('hold').disabled = !s.started || s.finished
  $('hold').dataset.paused = String(paused)
  $('hold').setAttribute('aria-label', paused ? 'Resume watch' : 'Pause watch')
  html('hold', icon(paused ? 'play' : 'pause'))
  set('speed', speed + '×')
  html('audio', icon(mute ? 'mute' : 'speaker'))
  $('audio').setAttribute('aria-label', mute ? 'Enable sound' : 'Mute sound')
  $('tape').disabled = !s.started || !!s.sync
  set('screenClock', shownTime(s) < s.reel * 80 ? 'Leader' : clock(s.level, shownTime(s)))
  html('liveLED', '<i></i> ' + (s.tape !== null ? 'Tape' : paused ? 'Paused' : s.started ? 'Live' : 'Ready'))
  $('liveLED').classList.toggle('past', s.tape !== null)
  each('.plunger', (b) => {
    const k = b.dataset.do
    if (['zoom', 'layer', 'live', 'list', 'labels'].includes(k)) b.disabled = !!s.sync
    const on = {
      layer: b.dataset.value === layer,
      map,
      grid,
      trails,
      labels,
      zoom: zoom === 2,
      live: s.tape === null,
      tape: s.tape !== null,
    }[k]
    if (on !== undefined) b.setAttribute('aria-pressed', String(on))
  })
  const plant = plantReadout(s.plant)
  set(
    'status',
    !s.started
      ? 'Exercise film   /   Boston direction center   /   1963'
      : plant.blocked || s.plant.heat[s.plant.duty === 'A' ? 0 : 1] >= 80
        ? plant.advice
        : s.last,
  )
  pen()
  board()
  redraw()
  crew(s)
  projection()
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

function projection() {
  const job = setupStatus(s.plant),
    f = job.floor,
    el = $('projection')
  const here = circuit[f],
    open = job.left > 0
  const coming = s.plant.transfers.filter((t) => t.to === f).length
  const sent = job.present + coming >= job.needed
  const text = !open
    ? 'Ready · release spare staff'
    : job.staffed
      ? job.left + 's · Hold ' + job.needed + ' at ' + here
      : sent
        ? 'Staff on the way'
        : 'Need ' + job.needed + ' at ' + here + ' · ' + job.left + 's'
  set('task', open ? job.task : 'Projection ready')
  set('need', text)
  el.style.setProperty('--load', 100 * (1 - job.left / job.total) + '%')
  el.className = !open ? 'complete' : sent ? 'working' : 'request'
  each('.wc-floor', (b) => b.classList.toggle('requested', open && !sent && Number(b.dataset.index) === f))
  if (!s.started || s.sync) return
  if (!sent && open && !s.marks.length && !todo(s).length && !alarm && s.tape === null) {
    const from = s.plant.crew.findIndex((n, i) => i !== f && n > 1)
    const text =
      from === -1
        ? 'Let the operator arrive.'
        : 'Tap ' +
          circuit[from] +
          ', then ' +
          here +
          ' in the crew panel. Keep ' +
          job.needed +
          ' people there for ' +
          job.left +
          ' seconds to prepare the photograph.'
    body('Crew needed', remaining(s) + 's to photo', job.task, text, true)
  }
  if (open && !sent && remaining(s) <= job.left + 10)
    set('status', 'Urgent · ' + here + ' needs ' + job.needed + ' people now for the photograph.')
}
function showSetup() {
  const job = setupStatus(s.plant)
  dialog(
    'setup',
    'Projection · ' + remaining(s) + ' seconds left',
    job.task,
    '<p>Command needs a photograph of the wall at each briefing. Get at least two ready during this watch.</p>' +
      line('Room', circuit[job.floor]) +
      line('Present / needed', job.present + ' / ' + job.needed) +
      line('Team time left', job.left + 's') +
      '<p>' +
      (job.left
        ? 'Tap a floor with spare staff, then tap ' +
          circuit[job.floor] +
          '. One member works on the photograph while the rest process your corrections. Desk help counts toward the team.'
        : 'This photograph is prepared. You can move the extra operator to another room.') +
      '</p>' +
      menuActions(callButton('close', 'Return to crew', 'primary'), callButton('floor', 'Open desks')),
  )
}
function guide() {
  dialog(
    'help',
    'Boston · Civilian training film',
    'Make the pictures agree',
    '<p><b>You run two things at once.</b> Correct the picture on the wall and staff the room named above the crew. Every 80 seconds the visitors upstairs will see your work. Prepare at least two of the three photographs and reach your posting goal.</p>' +
      '<p><b>Read the glass.</b> A plus is on your local film. A square is on the wall. A boxed plus means both copies are present. The top row is the ID. Compare the local name in the middle with the wall name below it.</p>' +
      Object.entries(clues)
        .map(([key, text]) => '<p><b>' + verbs[key] + '.</b> ' + text + '</p>')
        .join('') +
      '<p><b>Thread reel two.</b> At the splice, the two films are out of step. Press − or + until every moving square sits on a cross. Lock the film to earn 50 points. You can spend a director action to let the crew do it.</p>' +
      '<p><b>Send the change.</b> The Q-7 runs each correction through the crew. Direct lines skip the machine and its drum. Keep one for a late pair. A dotted halo stays until the change is posted. Tap a moving job to rush it.</p>' +
      '<p><b>Staff the photograph.</b> Tap a room to lend a hand and then the room with the lit border. Walking takes three seconds. One person there prepares the picture while the team is large enough. A complete and properly staffed picture earns another direct line.</p>' +
      '<p><b>Run the building.</b> Watch the duty machine. It slows at 80 heat and rests at 100. A switch costs four seconds. Command clears the drum between postings. Work a desk under Details for temporary help.</p>' +
      '<p><b>Controls.</b> Space pauses the clock. I opens the symbol index. Number keys 1–8 mark visible tags. T toggles Tape, C clears the pen, Enter sends, D calls directly, R opens the roster, L opens the log and Esc opens the menu. Pausing leaves all decisions available.</p>' +
      '<p class="fine">This fictional film exercise uses invented symbols, timing and scoring. The people, shared computing and display were inspired by SAGE.</p>' +
      menuActions(callButton('close', 'Return', 'primary')),
  )
}
function menu() {
  dialog(
    'menu',
    daily ? 'Daily · ' + today : 'SAGE · 1963',
    watches[s.level].name,
    '<p>' +
      (volatile
        ? 'Browser storage is unavailable. Progress may last only this session.'
        : 'Saved in this browser. The watch pauses while you are away.') +
      '</p>' +
      line('Career score', points(s)) +
      line('Best score', high) +
      menuActions(
        callButton('close', 'Return to watch', 'primary'),
        callButton('help', 'Field guide'),
        callButton('mode', daily ? 'Career' : 'Daily watch'),
        callButton('confirm', 'Restart watch', 'secondary', 'retry'),
        callButton('confirm', 'New career', 'secondary', 'new'),
        callButton('paper', 'Dispatch desk · earlier game'),
        callButton('title', 'Title screen'),
      ),
  )
}
function ledger() {
  const grade = result(s)
  dialog(
    'log',
    now(s) + ' · ' + s.lines + ' direct lines',
    'Watch log',
    line('Posted by photograph', grade.posted + ' / ' + grade.goal) +
      line('Photographs prepared', grade.ready + ' / 2 needed') +
      line('Priority deadlines met', grade.quick) +
      line('Wrong changes · hints', s.errors + ' · ' + s.helps) +
      line('Total', points(s)) +
      s.log
        .slice()
        .reverse()
        .map(
          (l) =>
            '<div class="scoreline logline"><time>' +
            clock(s.level, l.time) +
            '</time><span>' +
            l.text +
            '</span></div>',
        )
        .join('') +
      menuActions(callButton('close', 'Return', 'primary')),
  )
}
function list() {
  dialog(
    'list',
    'Light pen · ' + (s.tape === null ? 'Live' : 'Tape'),
    'Symbol index',
    '<p>Top ID · Local · Wall. Choose a row to touch that mark on the glass.</p><div id="index">' +
      picture(s, layer)
        .map((r, i) =>
          callButton(
            'pick',
            '<kbd>' +
              (i + 1) +
              '</kbd> ' +
              r.tag +
              ' · ' +
              (r.local ?? '—') +
              ' · ' +
              (r.wall ?? '—') +
              (r.queued ? ' · Posting' : ''),
            'secondary',
            r.id,
          ),
        )
        .join('') +
      '</div>' +
      menuActions(callButton('close', 'Back', 'primary')),
  )
}
function inspect(id) {
  const c = s.calls[id - 1],
    p = s.plant
  const j = p.jobs.find((j) => j.id === id)
  if (!j || j.done) return
  const eta = (rush) => forecast(p, 240 - s.time, rush).get(id)
  const duration = (n) => (n ? n + 's' : 'After watch')
  dialog(
    'inspect',
    'Posting · ' + c.via,
    c.title,
    line('Current desk', circuit[j.floor]) +
      line('Ready in', duration(eta())) +
      line('At front of queue', duration(eta(id))) +
      line('Photo in', Math.max(0, (c.reel + 1) * 80 - s.time) + 's') +
      '<p>Priority moves this change ahead of the others in every room. Direct calls go straight from Telephone to Display. No drum space is needed.</p>' +
      menuActions(
        callButton(
          'rush',
          p.rush === id ? 'Already first' : 'Rush this change',
          'primary',
          id,
          p.rush === id || inWork(s).length < 2,
        ),
        callButton('floor', 'Crew roster'),
        callButton('close', 'Return'),
      ),
  )
}
function prints() {
  const group = s.finished ? s.photos.map((_, i) => i) : [s.reel]
  return (
    '<div class="prints ' +
    (s.finished ? 'triptych' : '') +
    '">' +
    group
      .map((i) => {
        const r = s.photos[i],
          label = r.ready ? clock(s.level, (i + 1) * 80).slice(0, 5) : 'No print'
        return (
          '<figure class="' +
          (r.ready ? '' : 'blank') +
          '">' +
          (r.ready
            ? '<canvas aria-label="Recorded picture ' + (i + 1) + '" data-print="' + i + '"></canvas>'
            : '<div class="unexposed">No exposure</div>') +
          '<figcaption><span>DC–02</span> ' +
          label +
          ' <b>' +
          r.fixed +
          '/' +
          r.n +
          '</b></figcaption></figure>'
        )
      })
      .join('') +
    '</div>'
  )
}
function develop() {
  each('[data-print]', (el) => {
    const reel = Number(el.dataset.print)
    const stop = (reel + 1) * 80
    const snap = { ...s, reel }
    const records = picture(snap, 'both', stop)
    const marked = onReel(snap)
      .filter((c) => c.signed !== null && c.signed <= stop)
      .flatMap((c) => c.slots.map((i) => 'p' + i))
    printGlass(el, {
      records,
      marked,
      frame: Math.floor(stop / 2.6),
      map: true,
      labels: true,
      grid: true,
      trails: true,
      bright: 1.1,
      center: { x: 500, y: 500 },
      zoom: 1,
      reduced: true,
    })
  })
}
function report() {
  const r = result(s),
    photo = s.photos.at(-1),
    w = watches[s.level],
    last = s.level === 2
  const stars =
    '<div class="stars" aria-label="' +
    r.stars +
    ' out of 3 stars">' +
    '★'.repeat(r.stars) +
    '☆'.repeat(3 - r.stars) +
    '</div>'
  const summary = onReel(s)
    .map((c) =>
      line(
        c.title,
        c.signed === null
          ? c.filed === null
            ? 'Unmarked'
            : 'Still posting'
          : c.signed <= c.limit
            ? 'On time'
            : 'On wall',
      ),
    )
    .join('')
  const reason = photo.unlocked
    ? 'The second film was never locked. Align its squares with the crosses and press Lock.'
    : !photo.ready
      ? 'No photograph. ' +
        circuit[s.plant.setup.floor] +
        ' still needed ' +
        s.plant.setup.left +
        ' seconds of team time. The visitors saw the last picture.'
      : photo.perfect
        ? 'Every label on the wall matches the film.' +
          (s.finished ? '' : ' Another direct line is available on the next reel.')
        : 'The camera caught ' +
          count(photo.n - photo.fixed, 'unfinished change') +
          '. Try a direct call or move a hand to the busiest floor.'
  if (!s.finished) {
    dialog(
      'report',
      'Photo ' + (s.reel + 1) + ' / 3 · ' + w.name,
      photo.perfect ? 'Pictures agree' : photo.ready ? 'Picture incomplete' : 'Projection missed',
      '<div class="shutter">' +
        prints() +
        '<div><p>' +
        reason +
        '</p>' +
        summary +
        line('Posted this watch', r.posted + ' / ' + r.goal + ' needed') +
        line('Photos ready', r.ready + ' / 2 needed') +
        '</div></div>' +
        menuActions(callButton('continue', 'Load next reel', 'primary')),
      false,
    )
    sheet.classList.add('briefing')
    develop()
    return
  }
  const total = [...s.previous, r]
  const options =
    r.pass && !last
      ? '<p>Choose an improvement for the rest of the night.</p>' +
        menuActions(
          ...Object.entries(upgrades)
            .filter(([key]) => !s.grants.includes(key))
            .map(([key, [name, desc]]) => callButton('grant', note(name, desc), 'secondary grant', key)),
        )
      : ''
  const advice = r.pass
    ? last
      ? 'Boston signs off. The last projector goes dark.'
      : 'The next shift is coming in.'
    : r.ready < 2
      ? 'Staff the highlighted room for at least two photographs.'
      : 'Post ' + w.goal + ' changes before their photographs. Try half speed or pause to plan.'
  dialog(
    'report',
    w.name + ' · ' + points(s) + ' points',
    r.pass ? (last ? 'Center certified' : 'Watch complete') : 'Run the watch again',
    stars +
      prints() +
      '<p>' +
      advice +
      '</p>' +
      line('Posted · ' + r.goal + ' needed', r.posted + ' / ' + r.n) +
      line('Photos ready · 2 needed', r.ready + ' / 3') +
      line('Perfect pictures', r.clean + ' / 3') +
      line('Priority met · Errors', r.quick + ' · ' + s.errors) +
      (r.pass && last
        ? '<p><b>Three watches</b> · ' +
          total.reduce((n, t) => n + t.posted, 0) +
          ' / 36 posted · ' +
          total.reduce((n, t) => n + t.stars, 0) +
          ' / 9 stars</p>'
        : '') +
      '<details><summary>Last photograph and scoring</summary><p>' +
      reason +
      '</p>' +
      summary +
      '<p>Each posted change earns 100. Meeting priority adds 25. Each perfect picture adds 100. Desk checks and unused lines add 10 each. Wrong submissions cost 20, hints 10. For two stars miss at most one posting. For three prepare all photos, miss no postings, make no mistakes and meet all but two priority times.</p></details>' +
      options +
      menuActions(
        last && r.pass ? callButton('new', 'Another night', 'primary') : '',
        callButton('retry', 'Retry watch', r.pass ? 'secondary' : 'primary'),
        callButton('title', 'Title screen'),
      ),
    false,
  )
  develop()
}
function manage(name, arg) {
  sound.unlock()
  const signal = dispatch('plant', [name, arg])
  if (!signal) return false
  if (signal === 'move') speak('move', lastVoice !== 'move')
  cue('click')
  paint()
  return true
}
const crew = mountCrew($('crew'), { action: manage, details: () => floor(), cue })
function floor(focus = null) {
  if (sheet.open) dismiss()
  if (roster.open || s.finished) return
  floorCleanup = mountFloor(roster, s, {
    focus,
    action: manage,
    run: () => progress(5),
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
    order: { id: k % 99, name: 'Direction center · Display copy' },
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

function progress(seconds = 1) {
  if (s.finished || s.intermission || !s.started) return ''
  const start = s.time
  let events = []
  // After the last signature a single advance is enough to reach the camera.
  if (seconds === 80 && !s.plant.setup.left && onReel(s).every((c) => c.signed !== null))
    events = run.execute('time', remaining(s))
  else for (let t = 0; t < seconds && !events.length; t++) events = run.execute('time', 1)
  save()
  if (events.includes('photo')) {
    if (roster.open) closeFloor()
    clearView()
    const grade = result(s)
    speak(
      s.finished ? (grade.pass ? 'end' + s.level : 'retry') : s.photos.at(-1).perfect ? 'perfect' : 'missed',
    )
    if (s.photos.at(-1).ready) cue('shutter')
    if (s.finished) cue(grade.pass ? 'win' : 'fail')
    else if (!s.photos.at(-1).perfect) cue('warning')
    report()
  } else if (events.length) {
    const key = s.sync ? null : events.find((k) => k !== 'signed' && k !== 'ready')
    if (key) speak(key)
    else if (events.includes('ready')) speak('ready')
    else if (events.includes('signed')) speak('signed', s.calls.filter((c) => c.signed !== null).length <= 2)
    cue(key === 'warm' || key === 'hurry' ? 'warning' : key ? 'route' : 'arrival')
  } else if (s.time === 4 && s.level === 0 && s.calls[0].filed === null && !s.marks.length) speak('post')
  paint()
  return (
    '+' + (s.time - start) + 's · ' + (events.length ? s.last : count(todo(s).length, 'change') + ' waiting.')
  )
}
function operate(action, value) {
  if (!action) return
  sound.unlock()
  const n = Number(value)
  if (!['audio', 'pick', 'submit'].includes(action)) cue('click')
  switch (action) {
    case 'title':
      location.href = '../'
      return
    case 'paper':
      location.href = './dispatch.html'
      return
    case 'mode':
      location.href = daily ? './film.html' : './film.html?daily'
      return
    case 'menu':
      return menu()
    case 'help':
      return guide()
    case 'log':
      return ledger()
    case 'setup':
      return showSetup()
    case 'floor':
      return floor(value == null || value === '' ? null : n)
    case 'inspect':
      return inspect(n)
    case 'rush':
      manage('rush', n)
      dismiss()
      break
    case 'report':
      return report()
    case 'list':
      if (!s.sync) return list()
      break
    case 'frame':
      dispatch('frame', n)
      break
    case 'lock':
    case 'delegate':
      if (dispatch(action)) {
        cue('clear')
        clearView()
        if (todo(s).length) speak(todo(s)[0].kind)
      }
      break
    case 'close':
      dismiss()
      break
    case 'confirm':
      return dialog(
        'confirm',
        'Restart',
        value === 'retry' ? 'Restart this watch?' : 'Start again?',
        '<p>' +
          (value === 'retry'
            ? 'Keep upgrades and earlier results. Roll back this hour to the first reel.'
            : 'All three watches and upgrades will reset. Your best score stays.') +
          '</p>' +
          menuActions(callButton(value, 'Confirm restart', 'primary'), callButton('close', 'Cancel')),
      )
    case 'retry':
    case 'grant':
    case 'new':
      reset(action, value)
      break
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
    case 'continue': {
      const signal = dispatch('continue')
      dismiss()
      clearView()
      elapsed = 0
      lastTick = performance.now()
      noScroll()
      speak(signal)
      break
    }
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
    case 'speak':
      if (mute) {
        mute = false
        write(muteKey, 'false')
      }
      speak(lastVoice)
      break
    case 'audio':
      mute = !mute
      write(muteKey, String(mute))
      if (mute) voice.stop()
      else speak(lastVoice)
      break
    case 'pick':
      return pick(value)
    case 'map':
      map = !map
      break
    case 'trails':
      trails = !trails
      break
    case 'grid':
      grid = !grid
      break
    case 'labels':
      labels = !labels
      break
    case 'layer':
      layer = value
      break
    case 'zoom':
      zoom = zoom === 1 ? 2 : 1
      break
    case 'zoomHome':
      clearView()
      grid = true
      map = true
      trails = true
      break
    case 'clear':
      dispatch('clear')
      clearView()
      break
    case 'hint':
      if (dispatch('hint')) {
        clearView()
        speak(hintFor(s).kind)
      }
      break
    case 'live':
      if (s.tape !== null) dispatch('tape')
      clearView()
      break
    case 'tape':
      dispatch('tape')
      clearView()
      break
    case 'submit': {
      const key = dispatch('submit', value)
      if (!key) return
      clearView()
      speak(key, key !== lastVoice)
      if (key === 'bad') alarm = s.last
      cue(key === 'bad' ? 'warning' : 'clear')
      break
    }
    case 'jump':
      elapsed = 0
      lastTick = performance.now()
      return progress(todo(s).length ? 5 : 80)
  }
  paint()
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-do]')
  if (el && !el.disabled) operate(el.dataset.do, el.dataset.value)
})
$('intensity').addEventListener('input', (e) => {
  bright = Number(e.target.value) / 100
  redraw()
})
sheet.addEventListener('cancel', (e) => {
  if (modal === 'task') return
  e.preventDefault()
  if (modal !== 'report') dismiss()
})
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || roster.open || e.target.tagName === 'INPUT') return
  const k = e.key.toLowerCase()
  if (sheet.open && modal !== 'list') return
  if (/^[1-8]$/.test(k)) {
    const r = view.records[Number(k) - 1]
    if (r) {
      e.preventDefault()
      pick(r.id)
    }
    return
  }
  if (sheet.open) return
  if (s.sync && ['arrowleft', 'arrowright', '-', '+', '='].includes(k)) {
    e.preventDefault()
    operate('frame', ['arrowleft', '-'].includes(k) ? '-1' : '1')
    return
  }
  const keys = {
    ' ': 'pause',
    l: 'log',
    r: 'floor',
    i: 'list',
    t: 'tape',
    c: 'clear',
    '?': 'help',
    escape: 'menu',
  }
  if (Object.hasOwn(keys, k)) {
    e.preventDefault()
    operate(keys[k])
    return
  }
  if (k === 'enter' || k === 'd') {
    if (k === 'enter' && e.target.closest('button') && e.target.closest('button').matches(':focus-visible'))
      return
    const el = document.querySelector(
      '#pen [data-do=submit][data-value=' + (k === 'd' ? 'line' : 'cpu') + ']',
    )
    if (el) {
      e.preventDefault()
      el.click()
    }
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
    progress()
  }
}
speak('opening' + s.level, false)
paint()
if (s.finished || s.intermission) report()
else if (initial.has('guide')) {
  history.replaceState(null, '', location.pathname)
  guide()
}
setInterval(pulse, 100)
