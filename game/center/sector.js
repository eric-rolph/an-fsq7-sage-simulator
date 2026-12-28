import { decorate, icon, reduce } from '../art.js'
import { Sound } from '../sound.js'
import { SectorVoice, dialogue as shortAudio } from './sector-voice.js'
import { CrisisVoice, dialogue as longAudio } from './crisis-voice.js'
import * as detail from './director-desk.js'
import { forecast } from './director-model.js'
import { FloorChannel, floorKeys, deskKeys, spoken, conversation } from './floor-channel.js'
import * as watch from './continuous-desk.js'
import { firstCase } from './first-cases.js'
import { outcomeSheet, firstCall, stepDesk, openingVoice, focusGlass, pauseForJobs } from './first-watch.js'
import { continuous, recover, snapshot, elapse, instruct, SHIFT, END } from './continuous-model.js'
import * as book from './crisis-desk.js'
import { changeTime, choiceDetail } from './crisis-world.js'
import { answered, campaign, schedule, resume, serialize, relieve } from './sector-model.js'
import { mountGlass } from './glass.js'
import { sectorView } from './sector-tube.js'
import {
  advance,
  booked,
  briefing,
  canOrder,
  career,
  decision,
  desks,
  eta,
  get,
  load,
  next,
  nights,
  open,
  orders,
  result,
  retry,
  save,
  send as sendLegacy,
} from './sector-model.js'

decorate()
const $ = (id) => document.getElementById(id)
const text = (id, str) => {
  if ($(id).textContent !== str) $(id).textContent = str
}
// Keep keyboard focus on a changing readout. All content comes from authored
// strings or the validated, replayed simulation, never from a URL or raw save.
function html(id, value) {
  const root = $(id)
  if (root.source === value) return
  root.source = value
  const el = root.contains(document.activeElement) ? document.activeElement : null
  root.innerHTML = value
  if (el)
    [...root.querySelectorAll('button')]
      .find((b) => b.dataset.do === el.dataset.do && b.dataset.value === el.dataset.value)
      ?.focus({ preventScroll: true })
}
function key(action, title, value = '', style = '', off = false) {
  return `<button data-do="${action}" data-value="${value}" class="${style}" ${off ? 'disabled' : ''}>${title}</button>`
}
function storage(k, v) {
  try {
    if (v === undefined) return localStorage.getItem(k)
    localStorage.setItem(k, v)
  } catch {
    unavailable = true
  }
}
const params = new URLSearchParams(location.search)
const day = Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
const daily = params.has('daily')
const full = !daily && !params.has('short')
const round = full && !params.has('evenings')
const send = round ? instruct : sendLegacy
const countdown = (t) => (round ? watch.duration(t) : t + 's')
document.body.classList.toggle('round', round)
document.body.classList.toggle('crisis', full)
if (!full) document.title = 'SAGE • Air Defense Watch'
const slot = round
  ? 'sage.continuous.v1'
  : full
    ? 'sage.crisis.v1'
    : 'sage.sector.v1.' + (daily ? 'daily' : 'career')
let unavailable = false
let brokenSave = false
function restore() {
  const raw = storage(slot)
  try {
    const data = JSON.parse(raw)
    if (data?.run) {
      const run = round ? recover(data.run) : full ? resume(data.run) : load(data.run)
      if (!daily || run.seed === day)
        return {
          run,
          begun: data.begun === true,
          rate: data.rate,
          delegateRate: data.delegateRate,
          fraction: data.fraction,
          selected: data.selected,
          seen: data.seen,
          covering: data.covering,
        }
    }
  } catch {
    if (raw) {
      // Preserve the unreadable journal before the next autosave.
      storage(slot + '.recovery', raw)
      brokenSave = true
    }
  }
  return { run: round ? continuous() : full ? campaign() : career(daily ? day : 0), begun: false }
}
const restored = restore()
let { run, begun } = restored
let seen = restored.seen ?? run.s.tour?.director?.history.length ?? 0
let covering = restored.covering ?? null
let reportNote = ''
let roomOpen = false
let s = run.s,
  paused = begun,
  rate = round ? (watch.rates.includes(restored.rate) ? restored.rate : run.s.tour.auto ? 600 : 8) : 1,
  delegateRate = round && watch.rates.includes(restored.delegateRate) ? restored.delegateRate : 600,
  selectedCrew = 0,
  last = performance.now(),
  fraction =
    round && Number.isFinite(restored.fraction) && restored.fraction > 0 && restored.fraction < 1
      ? restored.fraction
      : 0
const panel = $('boardPanel')
const sound = new Sound(),
  radio = new SectorVoice(sound),
  calls = new CrisisVoice(sound)
const dialogue = { ...shortAudio, ...longAudio }
const floor = new FloorChannel()
const phone = document.querySelector('.voice-card')
const turns = new Map()
let lastKeys = []
let nextLine = null
function updateReplay() {
  const replay = panel.querySelector('[data-do="hear"]')
  if (replay) {
    replay.textContent = mute ? 'Sound on' : 'Replay'
    replay.setAttribute('aria-label', mute ? 'Enable sound and replay conversation' : 'Replay conversation')
  }
}
function talking(key, audible = true) {
  if (!key && nextLine) return hear(nextLine)
  sound.setSpeech(audible && !!key)
  for (const row of panel.querySelectorAll('[data-clip]'))
    row.classList.toggle('talking', row.dataset.clip === key)
  if (key && !s.tour?.alert) {
    const [line] = spoken([key])
    text('speaker', line.speaker)
    text('spoken', line.text)
    phone.setAttribute(
      'aria-label',
      (mute ? 'Enable sound and replay' : 'Replay intercom') + ' · ' + line.speaker + ' · ' + line.text,
    )
  }
  phone.classList.toggle('talking', audible && !!key)
}
function quietFloor() {
  nextLine = null
  floor.stop()
  talking(null)
}
function hear(keys, play = true, reply = false) {
  if (!keys.length) return
  nextLine = null
  lastKeys = keys
  // Show the transcript now. The audio clock activates the mixer once loaded.
  if (!reply || !floor.replies) talking(keys[0], false)
  if (play && !mute) floor.play(keys, talking, reply)
  else talking(null)
}
const voice = {
  unlock() {
    if (round) {
      floor.unlock()
      return
    }
    radio.unlock()
    if (full) calls.unlock()
  },
  play(id) {
    this.stop()
    ;(longAudio[id] ? calls : radio).play(id)
  },
  stop() {
    if (round) quietFloor()
    radio.stop()
    calls.stop()
  },
}
let mute = storage('sage.live.muted') === 'true',
  currentVoice = '',
  lastVoiceAt = -Infinity,
  modal = ''
const view = {
  selected:
    begun && s.tour?.progressive && !s.tour.auto
      ? (get(s, restored.selected)?.id ?? (firstWatch() ? firstCall(s)?.id : null))
      : null,
  filter: 'all',
  zoom: 1,
  bright: 1.12,
  map: true,
  grid: true,
  trails: true,
  labels: true,
}
function firstWatch() {
  return !!(s.tour?.progressive && !s.tour.auto && s.world.serial <= 3 && !s.done)
}
function glass() {
  const first = s.tracks[0]
  const guide =
    first && !s.watch && !first.closed && !first.pending && !first.tag && !view.selected ? [first.id] : []
  const frame = sectorView(s, {
    ...view,
    guide,
    reduced: reduce.matches || (round && !paused && rate > 60),
    phase: fraction,
  })
  if (firstWatch()) focusGlass(frame, s)
  return frame
}
const allRecords = () => sectorView(s, { archive: true }).records
const active = () => get(s, view.selected)
const running = () => begun && !paused && !modal && !s.done && !document.hidden
const night = () => schedule(s)
const store = () =>
  storage(
    slot,
    JSON.stringify({
      begun,
      ...(round ? { rate, delegateRate, fraction, selected: view.selected, seen, covering } : {}),
      run: round ? snapshot(run) : full ? serialize(run) : save(run),
    }),
  )
function clock(time) {
  const n = night().start * 60 + Math.floor(time * 8)
  return [Math.floor(n / 3600) % 24, Math.floor(n / 60) % 60, n % 60]
    .map((v) => String(v).padStart(2, '0'))
    .join(':')
}

function speak(id, play = true, force = false, event = { voice: id }) {
  if (round) {
    if (force) return hear(lastKeys)
    if (s.tour.auto || (rate > 60 && !paused && begun) || floor.replies) return
    const speakerCue = s.tour.team + '-' + id
    const count = turns.get(speakerCue) || 0
    const keys = deskKeys(s, event, count, open(s).length > 1)
    if (!keys.length) return
    if (play) turns.set(speakerCue, count + 1)
    // When the player works quickly, keep only the most recent routine reply.
    // Replays and urgent calls bypass this slot and take the line immediately.
    if (play && !mute && floor.active && !s.done) nextLine = keys
    else hear(keys, play)
    return
  }
  const now = performance.now()
  if (
    !force &&
    play &&
    (currentVoice.startsWith('open') || currentVoice.startsWith('day')) &&
    now - lastVoiceAt < 3500 &&
    ['id', 'liaison', 'move'].includes(id)
  )
    return
  const v = dialogue[id]
  if (!v) return
  currentVoice = id
  $('caller').className = 'face face' + { Mae: 2, Ray: 0, Evelyn: 1 }[v.speaker]
  text('speaker', v.speaker)
  text('spoken', v.text)
  if (play && !mute) {
    lastVoiceAt = now
    voice.play(id)
  }
}
function sync() {
  sound.sync({ enabled: !mute, playing: running(), danger: open(s).some((t) => t.due - s.time < 10) ? 1 : 0 })
}
function cue(id) {
  if (mute) return
  if (round) {
    // The key and the noise of the phone line are in the new recordings.
    if (id === 'start' || id === 'radio') return
    if (id === 'select' || id === 'route') id = 'click'
  }
  sound.cue(id)
}
function activate() {
  if (!mute) {
    sound.unlock()
    voice.unlock()
  }
  if (begun) return
  begun = true
  paused = firstWatch()
  last = performance.now()
  fraction = 0
  if (firstWatch()) hear(['mail-ring'])
  else speak((full ? 'day' : 'open') + s.watch)
  cue('start')
  store()
}
function start() {
  brokenSave = false
  activate()
  const item = open(s)[0]
  if (item && !view.selected) pick(item.id)
  else paint()
}

function pendingOutcome() {
  const d = s.tour?.director
  return !!(s.tour?.progressive && d && !d.active && d.history.length > seen && !s.done)
}
function handleEvents() {
  if (round) {
    if (view.selected && !allRecords().some((t) => t.id === view.selected)) view.selected = null
    // Emergency-only shifts file the results in the book without calling the player.
    if (!pauseForJobs(s) && s.tour.director) seen = s.tour.director.history.length
    if (pendingOutcome() && !modal) {
      paused = true
      fraction = 0
      covering = null
      quietFloor()
      show('outcomes')
      const { voice } = outcomeSheet(s)
      if (voice) hear([voice])
    } else if (s.tour.alert) {
      paused = true
      fraction = 0
      const exchange = conversation(s)
      if (!exchange.length) cue('warning')
      view.filter = 'all'
      view.zoom = 1
      if (s.tour.alert.id) view.selected = s.tour.alert.id
      if (!modal) {
        show('page')
        if (exchange.length) hear(exchange)
      }
    }
  }
  for (const event of s.events) {
    if (round && s.tour.auto) continue
    if (event.voice === 'bulletin' || event.voice === 'amend' || event.voice === 'returning')
      Object.assign(view, { filter: 'all', zoom: 1, labels: true })
    if (['new', 'crowd'].includes(event.voice) && s.tracks.at(-1)?.relay)
      Object.assign(view, { filter: 'all', zoom: 1, labels: true })
    else if (['new', 'crowd'].includes(event.voice) && view.filter === 'calls') view.filter = 'all'
    if (event.voice === 'clock' || event.voice === 'chief') cue('warning')
    if (event.voice === 'new' || event.voice === 'crowd') cue('spawn')
    if (['reply', 'call', 'bulletin'].includes(event.voice)) cue('radio')
  }
  const replies = round && !s.tour.auto ? s.events.filter((e) => ['ames', 'amesID'].includes(e.intercom)) : []
  const lastVoiced = s.events.findLast((e) => e.voice)
  if (firstWatch() && active()) {
    const t = active()
    const lines = openingVoice(t)
    if (lines.length && !t.pending && (lines[0] !== lastKeys[0] || t.closed)) hear(lines)
    if (!lines.length) {
      quietFloor()
      lastKeys = []
    }
  } else if (replies.length)
    hear(
      replies.flatMap((e) => floorKeys(s.tour.team, e)),
      true,
      true,
    )
  else if (lastVoiced && !(round && (s.tour.auto || modal === 'outcomes'))) {
    const away =
      !full && s.watch === 0 && s.penalty === 'liaison' && dialogue[lastVoiced.voice]?.speaker === 'Mae'
    if (!away) speak(lastVoiced.voice, true, false, lastVoiced)
    else if (lastVoiced.voice === 'call') speak('reply')
  }
  if (active()?.unread && !s.tour?.auto && view.filter !== 'calls') send(s, 'read', view.selected)
  if (s.done) {
    cue((round ? s.world.trust >= 60 : result(s).passed) ? 'win' : 'fail')
    show('result')
  }
  store()
  paint()
}
function action(...args) {
  const p = s.tour?.director?.active
  const helping = p && covering === p.day && args[0] === 'file'
  const job = helping ? detail.coverageTitle(s) : ''
  if (!send(s, ...args)) return
  const t = active()
  if (round && args[0] === 'file' && t?.correction && !t.closed) {
    paused = true
    fraction = 0
  }
  cue(args[0] === 'file' ? (active()?.correct ? 'route' : 'lost') : 'select')
  if (helping && t?.closed) {
    covering = null
    fraction = 0
    paused = true
    reportNote = t.released
      ? `${job} · Your report freed a clerk for ${t.released} minutes.`
      : `${job} · Your report was disputed. The clerk stayed on duty.`
  }
  handleEvents()
  if (helping && t?.closed && !modal && s.tour.director.active === p) {
    quietFloor()
    show('board')
  }
  reportNote = ''
}
function pick(id) {
  if (s.done || modal) return
  if (firstWatch() && id !== firstCall(s)?.id && id !== firstCall(s)?.relay?.[0]) return
  if (round && s.tour.auto) {
    if (s.tour.alert) return show('page')
    if (get(s, id) && !get(s, id).closed) takeControl(id)
    else paused = true
  }
  activate()
  if (!allRecords().some((r) => r.id === id)) return
  if (!glass().records.some((r) => r.id === id)) view.filter = 'all'
  const changed = view.selected !== id
  view.selected = id
  if (changed && firstWatch() && active()) {
    const lines = openingVoice(active())
    if (lines.length && lines[0] !== lastKeys[0]) hear(lines)
  }
  if (active()?.unread) {
    send(s, 'read', id)
    store()
  }
  if (view.filter === 'calls' && !active()?.pending) view.filter = 'all'
  cue('select')
  if (round) store()
  paint()
}

function card(meta, by, title, copy, keys) {
  text('meta', meta)
  text('by', by)
  text('subject', title)
  html('words', copy)
  html('controls', keys)
}
const pair = (a, b) => '<div class="pair">' + a + b + '</div>'
const header = (left, right) => `<div class="st-heading"><label>${left}</label><span>${right}</span></div>`
function deskKey(t, d) {
  const pending = booked(s, t, d)
  const time = eta(s, t, d)
  const called = answered(t, d)
  const sub = called
    ? 'On file ✓'
    : pending
      ? (pending.rush ? 'Priority' : 'Calling') + ' · ' + countdown(time)
      : 'Request · ' + countdown(time)
  return key(
    'ask',
    (s.tour?.progressive ? (d === 'idDesk' ? 'Check records' : 'Make a call') : desks[d]) +
      '<small>' +
      sub +
      '</small>',
    d,
    'receiver' + (called ? ' received' : pending ? ' busy' : ''),
    called || !!pending,
  )
}

function reliefNote() {
  const unknowns = s.tracks.filter((t) => t.correct && t.filed === 'unknown').map((t) => t.id)
  const disputed = s.tracks.filter((t) => t.closed && !t.correct).map((t) => t.id)
  const lines = []
  if (unknowns.length) lines.push('Still unidentified · ' + unknowns.join(', '))
  if (disputed.length) lines.push('Review requested · ' + disputed.join(', '))
  return lines.length
    ? '<p class="relief-note"><b>For the next crew</b><br>' + lines.join('<br>') + '</p>'
    : ''
}

function consolePanel() {
  const t = active(),
    n = night(),
    items = open(s),
    report = s.reports.find((r) => r.id === view.selected)
  const urgent = items.some((r) => r.due - s.time <= 10)
  $('station').classList.toggle('offline', !begun)
  $('inbox').hidden = !begun || !items.length
  $('order').classList.toggle('short', !!t && !t.closed && t.due - s.time <= 10)
  html(
    'inbox',
    items
      .map(
        (r) =>
          `<button data-do="select" data-value="${r.id}" aria-pressed="${r === t}" class="${r.due - s.time <= 10 ? 'due' : ''}">◇ ${r.id}<small>${r.unread ? 'CALL' : r.pending ? 'WAIT' : r.tag || ''} ${countdown(r.due - s.time)}</small></button>`,
      )
      .join(''),
  )
  if (firstWatch() && !begun) {
    card(
      'Boston   /   16 Oct 1962',
      'Midnight',
      'The night watch',
      '<p class="start-intro">You run Boston’s SAGE direction center. Your crew keeps the flight board up to date. You settle the calls they can’t.</p>' +
        '<div class="incoming"><b>Jean · Switchboard</b><strong>Two numbers for one mail flight.</strong>The driver’s waiting. Which number should he use?</div>',
      key('start', 'Take Jean’s call  ·  A17', '', 'primary'),
    )
    return
  }
  if (firstWatch() && t && t.serial <= 3) {
    const slip = firstCase(s, t, mute)
    card(slip.meta, slip.time, slip.title, slip.words, slip.controls)
    return
  }
  if (round && !begun) {
    card('16 Oct 62 / DC–02', 'Day 1 of 13', 'The midnight watch', watch.introduction(s), watch.openingKeys())
    return
  }
  if (!begun && full) {
    card(
      'Night ' + (s.watch + 1) + ' / 13',
      n.dates,
      n.title,
      book.takeOver(s),
      key('start', 'Take the watch ' + icon('arrow'), '', 'primary') +
        pair(key('help', 'Field guide', '', 'console-key'), key('journal', 'Duty book', '', 'console-key')),
    )
    return
  }
  if (!begun) {
    card(
      'Watch 0' + (s.watch + 1) + ' / 03',
      n.dates,
      n.title,
      `${s.watch === 0 ? '<p class="context">NORAD keeps this room staffed around the clock. The fear is a Soviet bomber raid. Your job is to tell Air Division what’s flying over the coast.</p>' : ''}<p>${n.opening}</p><p class="prompt">${s.extra ? 'A spare priority line came back from the next sector. ' : ''}Touch the diamond marked <b>${s.tracks[0].id}</b> on the glass. Your crew is standing by.</p>`,
      key('start', 'Take the watch ' + icon('arrow'), '', 'primary') +
        pair(
          key('help', 'Field guide', '', 'console-key'),
          key('mode', daily ? 'Campaign' : 'Daily watch', '', 'console-key'),
        ),
    )
    return
  }
  const cmd = briefing(s)
  const waiting = s.brief === 'waiting'
  const routine = allRecords().find((r) => r.id === view.selected && r.background)
  const further = items[0]
  const forward = key(
    'jump',
    s.tour?.auto
      ? 'Until needed »'
      : s.tour?.progressive && further && !t
        ? 'Open ' + further.id
        : 'Next event »',
    '',
    'console-key',
  )
  if (round && ((s.tour.auto && !routine) || (!t && !routine && !items.length && !waiting && !decision(s)))) {
    const a = s.tour
    const desc = a.alert ? 'Recall waiting' : a.auto ? 'Crew has control' : 'Standing watch'
    card(
      'Shift ' + (a.shift + 1) + ' / 39',
      watch.date(s.time) + ' · ' + s.world.weather,
      desc,
      watch.situation(s),
      pair(
        a.alert
          ? key('page', 'Answer recall', '', 'primary')
          : a.director?.active
            ? key('board', 'Plan the jobs ›', '', 'console-key')
            : key('journal', 'Duty book', '', 'console-key'),
        forward,
      ),
    )
    return
  }
  if (routine) {
    const lift = round ? detail.lift(s, routine.id) : null
    const witness = items.find((r) => r.relay?.[0] === routine.id && !answered(r, 'liaison'))
    card(
      routine.id + '  /  IDENTIFIED',
      routine.lines[1],
      routine.name,
      (lift?.message || '') +
        (witness
          ? '<p>Message for ' +
            witness.id +
            ' · ' +
            witness.name +
            '. Copy it straight to the track without using Liaison.</p>'
          : '') +
        (waiting
          ? '<p>' + cmd.text + ' Air Division asked for ' + cmd.name + ' (' + cmd.code + ').</p>'
          : witness || lift
            ? ''
            : '<p>Identification has signed off. No further call requested.</p>'),
      (lift?.keys || '') +
        (witness ? key('relay', 'Copy message to ' + witness.id, witness.id, 'primary') : '') +
        pair(
          waiting
            ? key('show', 'Send this mark', '', 'primary')
            : key('index', 'Track index', '', 'console-key'),
          forward,
        ),
    )
    return
  }
  if (!t) {
    card(
      'SD–02  /  Light gun',
      urgent ? 'Priority' : 'On watch',
      further ? 'Select a diamond' : 'Standing watch',
      '<p>' +
        (further
          ? 'Point to a symbol or its number. Ask a desk for its report, then tell command what you know.'
          : waiting
            ? cmd.text
            : decision(s)
              ? 'The director has a call waiting.'
              : 'Your board is clear. Use the pause between calls to shift your crew or give the duty computer a rest.') +
        '</p>',
      pair(key('index', 'Track index', '', 'console-key'), forward),
    )
    return
  }
  if (t.closed) {
    const ack = report.right ? 'Accepted' : t.filed ? 'Challenged' : 'Overdue'
    card(
      t.id + ' / ' + ack,
      clock(t.stamp),
      t.name,
      '<p>' +
        (report.right
          ? orders[t.filed] +
            ' · ' +
            (round && t.after
              ? t.after +
                (t.released ? ' You freed a clerk for ' + t.released + ' minutes.' : '') +
                (s.tour.director?.report?.earned && s.tour.director.report.id === t.id
                  ? ' Relief credit ' + (s.tour.director.signed % 3 || 3) + '/3.'
                  : '')
              : 'Air Division copied your report. ' +
                {
                  help: 'Help is on the way.',
                  unknown: 'The question stays open for the next watch.',
                  handoff: 'The other sector now has responsibility.',
                  known: 'The crew put the name on the board.',
                }[t.filed])
          : report.reason) +
        '</p><p class="prompt">' +
        (further
          ? 'Next call on the glass · ' + further.id
          : waiting
            ? 'Find ' + cmd.code + ' on the glass.'
            : decision(s)
              ? 'The chief is waiting on the command line.'
              : 'Quiet on the circuit. Check the computer room or skip ahead.') +
        '</p>' +
        reliefNote(),
      pair(
        further
          ? key('select', 'Work ' + further.id + ' ›', further.id, 'console-key')
          : s.tour?.rejoin
            ? key('resumeTeam', 'Hand back ›', '', 'console-key custody')
            : key('log', 'Review log', '', 'console-key'),
        s.tour?.progressive && further ? key('delegate', 'Delegate', '', 'console-key') : forward,
      ),
    )
    return
  }

  const details = ['idDesk', 'liaison']
    .filter((d) => answered(t, d))
    .sort((a, b) => t.replies[a] - t.replies[b])
    .map((d) => {
      const via =
        d === 'idDesk'
          ? s.tour?.progressive
            ? 'Records'
            : 'ID'
          : t.relayed
            ? t.relay[1]
            : s.tour?.progressive
              ? 'Phone'
              : 'Liaison'
      const crew = round ? s.tour.teams[Math.floor(t.replies[d] / SHIFT) % s.tour.teams.length] : null
      const who = crew
        ? d === 'idDesk'
          ? crew.names[0]
          : t.serial === 3
            ? 'Ames'
            : t.relayed
              ? ''
              : crew.names[1]
        : ''
      const replay =
        round && t.serial === 3
          ? `<button class="listen-slip" data-do="listen" data-value="${d}" aria-label="${mute ? 'Enable sound and replay' : 'Replay'} ${who}">${mute ? 'Sound on' : 'Replay'}</button>`
          : ''
      return `<p class="reply">${replay}<b>${via}${who ? ' · ' + who : ''}</b> ${t[d]}</p>`
    })
    .join('')
  const relay =
    t.relay && !answered(t, 'liaison')
      ? `<p class="reply"><b>Relay</b> Touch ${t.relay[1]} on the glass to collect the message, or ${s.tour?.progressive ? 'make a call' : 'ask Liaison'}.</p>`
      : ''
  const have = canOrder(t)
  const calls = s.queue.filter((q) => q.id === t.id && !q.rush)
  const priority = calls
    .map((q) =>
      key('rush', 'Rush ' + (q.desk === 'idDesk' ? 'ID' : 'Liaison'), q.desk, 'mini', s.lines === 0),
    )
    .join('')
  const actionable = t.correction
    ? 'Correct your report'
    : have
      ? 'Report to command'
      : t.pending
        ? 'Await a reply'
        : 'Ask a desk first'
  const labels = s.tour?.progressive
    ? { known: 'Post the name', unknown: 'Leave unnamed', help: 'Call rescue', handoff: 'Hand off' }
    : orders
  const ordersRow = Object.keys(orders)
    .map((name, i) => key('file', '<small>' + (i + 1) + '</small>' + labels[name], name, 'issue', !have))
    .join('')
  const ask = !s.tour?.progressive || !answered(t, 'idDesk') || !answered(t, 'liaison')
  const body =
    (ask
      ? header(
          s.tour?.progressive ? 'Check the story' : 'Request report',
          s.lines + ' priority ' + (s.lines === 1 ? 'line' : 'lines'),
        ) + pair(deskKey(t, 'idDesk'), deskKey(t, 'liaison'))
      : '') +
    (t.pending || !s.tour?.progressive
      ? `<div class="operator"><div class="rush">${priority || (have ? 'Review the reply' : '')}</div>${key('jump', s.tour?.progressive ? 'Hear reply »' : 'Next event »', '', 'mini')}</div>`
      : '') +
    (have || !s.tour?.progressive
      ? header(actionable, have && t.pending ? 'Another call pending' : '') +
        '<div class="issue-row">' +
        ordersRow +
        '</div>'
      : '')
  card(
    'Track ' +
      t.id +
      (t.history
        ? ' / ' + (t.origin === 'return' ? 'Return' : 'Review') + ' · ' + (16 + t.history.day) + ' Oct'
        : ' / inquiry'),
    countdown(t.due - s.time) + ' left',
    t.name,
    '<p>' + t.lead + '</p>' + relay + details,
    body,
  )
}

function plant() {
  const n = night(),
    b = briefing(s),
    waiting = s.brief === 'waiting'
  $('chief').hidden = !(decision(s) || waiting)
  if (decision(s)) {
    html(
      'chief',
      key(
        'chief',
        icon('headset') +
          ' Director · ' +
          n.titleCall +
          ' <b>' +
          countdown(n.decision + 24 - s.time) +
          ' &nbsp;›</b>',
      ),
    )
  } else if (waiting) {
    const sending = view.selected?.startsWith('B')
    html(
      'chief',
      key(
        'flash',
        `<strong>Air Division · ${countdown(b.due - s.time)}</strong> Show ${b.name} / ${b.code} ›`,
      ),
    )
    $('chief').classList.toggle('sending', !!sending)
  }
  const unavailable = s.penalty === 'spare'
  text(
    'relief',
    s.penalty
      ? (unavailable ? 'Away' : desks[s.penalty] + ' short') + ' · ' + countdown(s.until - s.time)
      : s.moving
        ? (full && s.moving > 3 ? 'Covering · ' : 'Moving · ') + countdown(s.moving)
        : full
          ? 'Select a desk · Fatigue'
          : 'Assign one extra hand',
  )
  html(
    'crew',
    Object.keys(desks)
      .map((d, i) => {
        const assigned = d === s.spare && !unavailable
        const ids = s.queue.filter((q) => q.desk === d).map((q) => q.id)
        let detail =
          d === 'plant'
            ? assigned && !s.moving
              ? 'Cooling'
              : 'On duty'
            : ids.length
              ? ids.join(' ')
              : 'Free'
        if (s.moving && assigned) detail = 'In ' + countdown(s.moving)
        return `<button data-do="crew" data-value="${d}" aria-pressed="${assigned}" ${!begun || !!s.moving || unavailable ? 'disabled' : ''}><strong>${desks[d]}</strong><small>${full && !ids.length && !s.moving && !(d === 'plant' && assigned) ? book.crewValue(s, i) : detail}</small></button>`
      })
      .join(''),
  )
  html(
    'computers',
    s.heat
      .map(
        (v, i) =>
          `<div class="bank ${v >= 80 ? 'hot' : ''} ${s.duty === i ? 'duty' : ''}"><b>${'AB'[i]}</b><i><em style="width:${v}%"></em></i><span>${v}%</span></div>`,
      )
      .join(''),
  )
  text('swap', s.switching ? s.switching + 's' : 'Switch ' + 'BA'[s.duty])
  $('swap').disabled = !begun || s.switching > 0
  $('swap').setAttribute('aria-pressed', s.heat[s.duty] >= 80)
  $('swap').title =
    'Transfer duty in ' +
    countdown(full ? changeTime(s) : 4) +
    '. Heat slows ID at 80%. At 100%, the crew needs ' +
    countdown(12) +
    '.'
}
function paint() {
  sync()
  text('dateCode', (round && s.done ? '29 OCT 62' : night().dates) + ' · Sector')
  text('watchName', (daily ? 'Daily · ' : '') + 'Boston Air Defense Sector')
  text('at', clock(s.time + (round ? fraction : 0)))
  text('watchNo', s.watch + 1 + (full ? ' / 13' : ' / 3'))
  if (full) {
    $('centerKey').hidden = false
    html('centerKey', round ? watch.head(s) : book.airHead(s))
    text('countLabel', round ? 'Day' : 'Night')
    text('watchName', 'Thirteen days · Boston')
    text(
      'swap',
      s.switching ? countdown(s.switching) : 'Switch ' + 'BA'[s.duty] + ' · ' + countdown(changeTime(s)),
    )
  }
  if (round) {
    const r = s.tour.current
    const guided = firstWatch()
    document.body.classList.toggle('first-watch', guided)
    document.body.classList.toggle('new-director', !!s.tour.progressive)
    document.body.classList.toggle('at-desk', begun)
    document.body.classList.toggle('room-open', roomOpen)
    $('roomToggle').hidden = !s.tour.progressive || guided
    $('roomToggle').setAttribute('aria-expanded', String(roomOpen))
    if (s.tour.progressive) {
      const hot = s.heat[s.duty] >= 80
      const tired = Math.max(...s.world.fatigue) >= 70
      $('roomToggle').classList.toggle('attention', hot || tired)
      text(
        'roomToggle',
        roomOpen ? 'Hide controls' : hot ? 'Heat warning' : tired ? 'Crew tired' : 'Crew & display',
      )
    }
    $('sceneState').hidden = !guided
    const jobs = s.tour.director?.history
    text('scoreLabel', s.tour.progressive ? 'Jobs on time' : 'Accepted')
    text('score', s.tour.progressive ? jobs.filter((j) => j.ok).length + ' / 26' : r.good + ' / ' + r.calls)
    const p = s.tour.director?.active
    $('promise').hidden = !(p && covering === p.day && !s.tour.auto)
    if (!$('promise').hidden)
      text('promise', detail.coverageTitle(s) + ' · Your report can free a clerk for up to 30 min.  ›')
    $('watchstrip').hidden = !begun || s.done
    html('watchstrip', watch.strip(s, begun))
    phone.classList.toggle('on-watch', begun && !s.done && !s.tour.auto && lastKeys.length > 0)
    phone.setAttribute(
      'aria-label',
      (mute ? 'Enable sound and replay' : 'Replay intercom') +
        ' · ' +
        $('speaker').textContent +
        ' · ' +
        $('spoken').textContent,
    )
    updateReplay()
    $('speed').title = 'Time compression · choose playback speed'
  } else text('score', result(s).good + ' / ' + s.deck.length)
  text('speed', rate + '×')
  $('elapsed').style.width = (s.time / (round ? END : Math.max(...s.deck.map((t) => t.due)))) * 100 + '%'
  html('hold', icon(paused || !begun ? 'play' : 'pause'))
  $('hold').dataset.paused = String(paused)
  $('hold').setAttribute('aria-label', !begun ? 'Take the watch' : paused ? 'Resume watch' : 'Pause watch')
  html('lamp', '<i></i> ' + (!begun ? 'Ready' : s.done ? 'Relief' : paused ? 'Paused' : 'Live'))
  html('audio', icon(mute ? 'mute' : 'speaker'))
  $('audio').setAttribute('aria-label', mute ? 'Enable sound' : 'Mute sound')
  document.querySelectorAll('.select-bank .plunger:not([data-do=index])').forEach((b) => {
    const { do: name, value } = b.dataset
    b.setAttribute(
      'aria-pressed',
      name === 'filter' ? view.filter === value : name === 'zoom' ? view.zoom > 1 : view[name],
    )
  })
  const last = s.activity.at(-1)
  text(
    'status',
    unavailable
      ? 'Storage unavailable. This session is in memory.'
      : brokenSave
        ? 'Save unreadable. A backup was kept. Take the watch to start over.'
        : (paused ? 'Paused · ' : '') +
          (s.tour?.progressive && begun && last.voice === 'day0'
            ? paused
              ? 'You can give orders while the clock is stopped.'
              : 'Pause any time to read a reply or give orders.'
            : last.msg),
  )

  consolePanel()
  plant()
}

function guide() {
  if (s.tour?.progressive)
    return `<p>The crew keeps Boston’s flight board. You settle the calls they pass to you and decide who can spare a hand.</p>
  <h3>First three calls</h3>
  <p>Tap the bright diamond or take Jean’s call. Ask for the missing information, then hear the reply. The clock waits while you decide. The chief will return a wrong answer once. You can play with sound off.</p>
  <p>After the hospital call, choose <b>Delegate to crew</b> or <b>Keep watch</b>. To put the chief in charge earlier, choose <b>Delegate now</b> in the SAGE menu.</p>
  <h3>At the console</h3>
  <p><b>Check records</b> for the paperwork. <b>Make a call</b> to speak to someone. If the slip mentions a message, select the flight carrying it and copy the message. More than one person can have part of the story.</p>
  <p><b>Post the name</b> when the claim checks out. <b>Leave unnamed</b> if nobody can vouch for it. <b>Call rescue</b> if someone needs help, even when you know their name. <b>Hand off</b> when another sector agrees to take the call.</p>
  <p>Use <b>Crew &amp; display</b> for the relief operator, computers and scope controls. Calls can overlap from October 17. Use <b>Rush</b> to spend a priority line on a reply.</p>
  ${watch.guide}
  <p>After the first three calls, <b>Space</b> pauses, <b>N</b> steps ahead, <b>I</b> opens the index, <b>A / L</b> call the desks and <b>1–4</b> file a decision. <b>Esc</b> opens the SAGE menu.</p>
  <p class="fine">A fictional Cold War drama with synthetic voices. The characters, calls, symbols, deadlines and computer workloads are invented for the game.</p>`
  const text = `<p>You run the Boston sector and work its situation display. The clock stops while this guide is open. The sector clock runs eight times faster than the countdowns, which show playing seconds.</p>
  <h3>01 &nbsp; Put the light gun on a track</h3>
  <p>Touch a <b>◇ diamond</b> or its number. Ask <b>Identification</b> for records or <b>Liaison</b> for a voice call. You can work another track while you wait. WAIT means the desk is busy. CALL means a reply has come in. When a flight holds a message, select its circle and copy the relay to save a phone call.</p>
  <h3>02 &nbsp; Give Air Division your word</h3>
  <p>Read the reply on the slip. If a crew member mentions another claim, get the other desk too. You can commit after one reply. A lucky guess with missing evidence will be challenged.</p>
  <p><b>○ Confirm ID</b> if the proposed flight is accounted for. <b>◇ Report unknown</b> when no claim holds. <b>+ Call rescue</b> for distress, even if named. <b>› Hand off</b> once another sector accepts responsibility. ERR and LATE mark disputed or missed calls.</p>
  <h3>03 &nbsp; Direct the floor</h3>
  <p>Send the relief operator to the busiest desk. They take 3s to move. <b>Rush</b> puts a call first and uses a priority line. ID depends on the duty computer. At 80% heat it slows. At 100% it stops for 12s. Switch in 4s or staff Computer to keep it cool.</p>
  <p>Answer the <b>director’s call</b> about your crew. If Air Division asks to see a flight, find its short code under a circle on <b>All</b> and send the mark. A good briefing earns a priority line.</p>
  ${
    round
      ? watch.guide
      : full
        ? book.directions
        : `<h3>04 &nbsp; Make relief</h3>
  <p>Miss at most two calls to pass. Earn a second star with a correct briefing and at most one miss. For three, answer every track correctly and both command calls without a forced computer switch. Each accepted report earns 100 points, plus 20 with 12s to spare and 10 for asking only the desks you need.</p>`
  }
  <p><b>Space</b> pauses while you give orders. <b>N</b> steps to the next event. <b>I</b> opens the track index. <b>A / L</b> call ID or Liaison. <b>1–4</b> file a decision. <b>Esc</b> opens the menu.</p>
  <p class="fine">A fictional Cold War drama. You combine several jobs. The people, flights, calls, symbols, time limits and machine workload are dramatized. Voices are synthetic.</p>`
  return round
    ? text
        .replace(
          'The sector clock runs eight times faster than the countdowns, which show playing seconds.',
          'Deadlines use sector time in minutes and seconds.',
        )
        .replace('3s to move', '24s to move')
        .replace('12s. Switch in 4s', '96s. Switch early')
    : text
}

function debrief() {
  const r = result(s)
  const stats = [...s.prior, r]
  const total = (k) => stats.reduce((sum, x) => sum + x[k], 0)
  const crew = s.choice === null ? 'The chief went ahead without you.' : night().choices[s.choice][0]
  return `<div class="stats"><strong>${r.good}/${r.count} accepted</strong><strong>${'★'.repeat(r.stars) + '☆'.repeat(3 - r.stars)}</strong><strong>${r.points} pts</strong></div>
    <p>${r.passed ? (s.watch === 2 ? 'Your relief has the sector.' : 'The next watch has your log.') : 'The chief asks for a second run. You can miss at most two reports.'}
      ${r.command ? 'Air Division received the right mark.' : 'Air Division never got the right mark.'} ${s.stalls ? 'Forced changeovers · ' + s.stalls + '.' : ''}</p>
    ${reliefNote()}
    <p><b>Director</b> &nbsp; ${crew}</p>
    <p><b>Campaign</b> &nbsp; ${total('good')}/${total('count')} reports · ${total('stars')}/9 stars · ${total('points')} pts</p>
    <div class="actions">${r.passed && s.watch < 2 ? key('next', 'Next watch · ' + nights[s.watch + 1].dates, '', 'primary') : ''}
      ${r.passed && s.watch === 2 && !daily ? key('fresh', 'New campaign · New calls', '', 'primary') : ''}
      ${pair(key('retry', 'Repeat watch', '', 'secondary'), key('menu', 'Menu', '', 'secondary'))}</div>
    <h3>From the relief log</h3>
    ${s.tracks
      .map(
        (
          t,
        ) => `<section class="turn"><b>${t.correct ? '✓' : '×'} ${t.id} · ${t.name}</b> &nbsp; ${orders[t.filed] || 'Missed'}
      ${!t.correct ? `<p>${s.reports.find((r) => r.id === t.id).reason} <b>${orders[t.answer]}</b> was supported by ${t.proof === 'both' ? 'both desks' : desks[t.proof]}.</p>` : ''}
      <p>${t.correct ? t.after : [t.proof !== 'liaison' && t.idDesk, t.proof !== 'idDesk' && t.liaison].filter(Boolean).join(' ')}</p></section>`,
      )
      .join('')}`
}
const menuLinks = () =>
  `<div class="archive"><a href="../">Game room</a>${full ? '' : '<a href="./live.html">Thirteen days</a>'}<a href="./film.html">Film archive</a><a href="./dispatch.html">Dispatch Desk</a></div>`
function show(which) {
  modal = which
  sync()
  const simple = which === 'delegate' && s.tour?.progressive && !s.tour.alert
  panel.classList.toggle(
    'wide',
    full &&
      !simple &&
      (['center', 'journal', 'result', 'delegate', 'roster', 'board'].includes(which) ||
        (which === 'page' && detail.isAssignment(s))),
  )
  const n = night()
  let title = '',
    body = '',
    back = true
  switch (which) {
    case 'outcomes': {
      const sheet = outcomeSheet(s)
      title = sheet.title
      body =
        sheet.body +
        key(
          'continueWatch',
          s.tour.alert ? 'Answer the chief' : s.tour.auto ? 'Until next decision' : 'Back to the watch',
          '',
          'primary continue-watch',
        )
      back = false
      break
    }
    case 'board':
      title = detail.jobTitle(s)
      body = (reportNote ? '<p class="cover-receipt">' + reportNote + '</p>' : '') + detail.board(s)
      break
    case 'page':
      title = s.tour.alert.title
      body = watch.recallCard(s)
      back = false
      break
    case 'delegate':
    case 'roster':
      title = which === 'delegate' ? 'Delegate the watch' : 'Shift orders'
      body = simple ? watch.delegation(s) : watch.orders(s, selectedCrew)
      break
    case 'compression':
      title = 'Time compression'
      body = watch.compression(s, rate)
      break
    case 'center':
      title = 'Direction center'
      body = round ? watch.center(s, begun) : book.center(s, begun)
      break
    case 'journal':
      title = 'Duty book'
      body = round ? watch.journal(s) : book.journal(s)
      break
    case 'menu':
      if (full) {
        title = 'Thirteen days'
        body = `<p>Boston Air Defense Sector · October 1962<br>${round && !s.tour.director ? 'Original watch in progress. Start a new campaign to play with the relief detail.<br>' : ''}${round ? 'Day ' + (s.watch + 1) + ' of 13 · Shift ' + (s.tour.shift + 1) + ' of 39' : 'Night ' + (s.watch + 1) + ' of 13 · ' + n.title}</p><div class="actions">${key('close', s.done ? 'Handover' : 'Return to console', '', 'primary')}
          ${pair(key('journal', 'Duty book', '', 'secondary'), key('help', 'Field guide', '', 'secondary'))}
          ${firstWatch() ? key('delegate', 'Delegate now', '', 'secondary') : ''}
          ${key('campaignMode', round ? 'Evening campaign' : 'Continuous campaign', '', 'secondary')}${pair(key('short', 'Three nights', '', 'secondary'), key('mode', 'Daily watch', '', 'secondary'))}
          ${key('new', 'New campaign', '', 'secondary')}</div>${menuLinks()}`
        back = false
        break
      }
      title = 'Air Defense Watch'
      body = `<p>Boston Air Defense Sector · October 1962<br>${daily ? 'Daily watch' : 'Campaign'} · ${n.title}</p>
       <div class="actions">${key('close', s.done ? 'Relief log' : 'Return to console', '', 'primary')}
       ${pair(key('mode', daily ? 'Campaign' : 'Daily watch', '', 'secondary'), key('help', 'Field guide', '', 'secondary'))}
       ${pair(key('reset', 'Restart watch', '', 'secondary'), key('new', daily ? 'Restart daily' : 'New campaign', '', 'secondary'))}
       </div>${menuLinks()}`
      back = false
      break
    case 'help':
      title = 'Taking the watch'
      body = guide()
      break
    case 'chief':
      title = n.titleCall
      body =
        round && s.tour.director
          ? detail.chief(s, false)
          : `${full ? '<p class="wire"><b>From the evening desk</b>' + (n.memory || n.opening) + '</p>' : ''}<p>${n.call}</p><div class="actions">${n.choices.map(([name, detail], i) => key('choose', '<strong>' + name + '</strong><span>' + (full ? choiceDetail(s, i) : detail) + '</span>', i, 'option', full && n.policy === 'phones' && i === 0 && !s.lines)).join('')}</div>`
      break
    case 'flash': {
      const b = briefing(s)
      title = 'Air Division calling'
      body =
        `<p>“${b.text}”</p><p>Find the circle labelled <b>${b.code}</b> for <b>${b.name}</b>. Touch it, then send its mark. ${countdown(b.due - s.time)} left.</p>` +
        key('find', 'Show all flights', '', 'primary')
      break
    }
    case 'index':
      title = 'Track index'
      body = allRecords()
        .map((r) =>
          key('select', `<b>${r.id}</b> ${r.name}<span>${r.lines.slice(1).join(' ')}</span>`, r.id, 'entry'),
        )
        .join('')
      break
    case 'log':
      title = 'Watch log'
      body = s.activity
        .slice()
        .reverse()
        .map((a) => `<p class="line-item"><b>${round ? watch.stamp(a.time) : clock(a.time)}</b> ${a.msg}</p>`)
        .join('')
      break
    case 'new':
    case 'reset':
      title = which === 'new' ? 'Start over?' : 'Repeat this watch?'
      body =
        '<p>This will replace ' +
        (which === 'new' ? 'this campaign' : 'your current watch') +
        ' in this browser.</p>' +
        key(which === 'new' ? 'fresh' : 'retry', 'Start again', '', 'primary')
      break
    case 'result':
      if (round) {
        title = 'Last relief'
        body = watch.ending(s)
        back = false
        break
      }
      if (full) {
        title = s.watch === 12 ? 'The last watch' : 'Change of watch'
        body = book.turnover(s)
        back = false
        break
      }
      title = !result(s).passed ? 'Relief refused' : s.watch === 2 ? 'The next crew' : 'Change of watch'
      body = debrief()
      back = false
      break
  }
  panel.innerHTML = `<label>DC–02 &nbsp; / &nbsp; ${round && s.done ? '29 OCT 62' : n.dates} &nbsp; / &nbsp; ${clock(s.time)}</label><h2 id="panelTitle">${title}</h2>${body}
    ${back ? key('close', s.done ? 'Relief log' : 'Back to console', '', 'secondary back-key') : ''}`
  if (round) updateReplay()
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
  panel
    .querySelector('button:not([data-do="hear"]):not([data-do="replayResult"])')
    ?.focus({ preventScroll: true })
}
function dismiss() {
  if (modal === 'outcomes') {
    seen = s.tour.director.history.length
    quietFloor()
    lastKeys = []
    store()
  }
  if (s.done) return show('result')
  if (round && s.tour.alert) return show('page')
  panel.close()
  modal = ''
  last = performance.now()
  sync()
}
function changeWatch() {
  roomOpen = false
  seen = 0
  covering = null
  turns.clear()
  lastKeys = []
  s = run.s
  begun = paused = false
  if (round) {
    rate = 8
    delegateRate = 600
  }
  fraction = 0
  Object.assign(view, { selected: null, filter: 'all', zoom: 1, labels: true })
  dismiss()
  voice.stop()
  speak((full ? 'day' : 'open') + s.watch, false)
  store()
  paint()
}

function takeControl(target) {
  const p = s.tour.alert
  if (!instruct(s, 'take')) return
  quietFloor()
  lastKeys = []
  if (modal) dismiss()
  paused = true
  rate = 8
  fraction = 0
  Object.assign(view, {
    selected: target || p?.id || open(s)[0]?.id || (firstWatch() ? firstCall(s)?.id : null),
    zoom: 1,
    filter: 'all',
  })
  if (firstWatch() && p?.kind === 'flight') hear(openingVoice(active()), false)
  else if (p?.kind === 'flight') speak(open(s).length > 1 ? 'crowd' : 'new', false)
  else speak('open', false)
  handleEvents()
  if (p?.kind === 'chief') show('chief')
  if (p?.kind === 'flash') show('flash')
  if (['crew', 'plant', 'review'].includes(p?.kind)) show('center')
}
function launch(speed) {
  if (round && s.tour.auto) {
    quietFloor()
    lastKeys = []
  }
  if (modal) dismiss()
  if (!begun) activate()
  brokenSave = false
  paused = false
  rate = speed
  last = performance.now()
  if (s.tour.auto) delegateRate = speed
  store()
  paint()
}
function shiftKey(k, v) {
  switch (k) {
    case 'roomToggle':
      roomOpen = !roomOpen
      if (!roomOpen)
        Object.assign(view, { filter: 'all', zoom: 1, grid: true, map: true, labels: true, trails: true })
      paint()
      break
    case 'replayResult':
      mute = false
      storage('sage.live.muted', 'false')
      hear([outcomeSheet(s).voice])
      paint()
      break
    case 'continueWatch':
      dismiss()
      if (s.tour.alert) {
        const exchange = conversation(s)
        if (exchange.length) hear(exchange)
      } else if (s.tour.auto) shiftKey('jump')
      else paint()
      break
    case 'board':
      if (s.tour.director?.active) show(detail.isAssignment(s) ? 'page' : 'board')
      break
    case 'focus':
    case 'staff': {
      const [team, order] = v.split('-')
      const args = k === 'staff' ? ['assign', Number(team), order] : ['focus', Number(v)]
      if (instruct(s, ...args)) {
        const scroll = panel.scrollTop
        const extra = panel.querySelector('.extra-help')?.open
        store()
        paint()
        show(modal)
        if (extra) panel.querySelector('.extra-help').open = true
        panel.scrollTop = scroll
        ;[...panel.querySelectorAll('button')]
          .find((b) => b.dataset.do === k && b.dataset.value === v)
          ?.focus({ preventScroll: true })
      }
      break
    }
    case 'rule':
      if (instruct(s, 'rule', Number(v))) launch(delegateRate)
      break
    case 'planCover':
    case 'cover': {
      const p = s.tour.director?.active
      if (!p || p.cover >= 2 || (s.tour.alert && !detail.isAssignment(s))) break
      if (k === 'planCover') {
        const [order, index] = v.split('-')
        if (!instruct(s, 'assign', s.tour.team, order)) break
        v = index
      }
      if (v && p.focus !== Number(v) && !instruct(s, 'focus', Number(v))) break
      if (s.tour.auto) takeControl()
      else dismiss()
      if (s.tour.progressive) covering = p.day
      paused = true
      rate = 8
      fraction = 0
      // Advance only to the next real inquiry, respecting other obligations.
      const count = p.jobs.filter((j) => j.result).length
      while (
        s.tour.director.active === p &&
        !open(s).length &&
        !decision(s) &&
        s.brief !== 'waiting' &&
        p.jobs.filter((j) => j.result).length === count
      ) {
        elapse(s, 1)
      }
      Object.assign(view, { selected: open(s)[0]?.id || null, filter: 'all', zoom: 1, labels: true })
      handleEvents()
      break
    }
    case 'checkpoint':
    case 'findLift': {
      if (!s.tour.director?.active || (s.tour.alert && !detail.isAssignment(s))) break
      if (s.tour.alert && !instruct(s, 'release')) break
      paused = true
      fraction = 0
      quietFloor()
      lastKeys = []
      dismiss()
      Object.assign(view, { selected: null, zoom: 1, filter: 'all', labels: true })
      if (k === 'checkpoint') {
        const end = Math.min(...forecast(s).map((f) => f.at))
        elapse(s, end - s.time)
      }
      handleEvents()
      if (k === 'checkpoint' && !s.tour.alert && s.tour.director.active) show('board')
      break
    }
    case 'borrow':
      if (view.selected === v && instruct(s, 'borrow', v)) {
        view.selected = null
        handleEvents()
        if (s.tour.director.active) show('board')
      }
      break
    case 'roster':
    case 'delegate':
      selectedCrew = s.tour.team
      show(k)
      break
    case 'team':
      selectedCrew = Number(v)
      show(modal)
      break
    case 'allTeams':
      if (s.tour.director && s.tape.length <= 65533 && v === s.tour.orders[selectedCrew]) {
        const scroll = panel.scrollTop
        for (const [i, order] of s.tour.orders.entries()) if (order !== v) instruct(s, 'assign', i, v)
        store()
        paint()
        show(modal)
        panel.scrollTop = scroll
      }
      break
    case 'recall':
    case 'assign': {
      const scroll = panel.scrollTop
      const command = k === 'assign' ? [k, selectedCrew, v] : [k, v]
      if (instruct(s, ...command)) {
        store()
        paint()
        show(modal)
        panel.scrollTop = scroll
        panel.querySelector(`[data-do="${k}"][data-value="${v}"]`)?.focus({ preventScroll: true })
      }
      break
    }
    case 'resumeTeam':
      v = s.tour.until === s.tour.shift + 1 ? 'watch' : 'continuous'
    // fall through
    case 'run':
      if (instruct(s, 'delegate', v)) {
        covering = null
        view.selected = null
        view.filter = 'all'
        view.zoom = 1
        fraction = 0
        voice.stop()
        launch(delegateRate)
      }
      break
    case 'release':
      if (instruct(s, 'release')) {
        view.selected = null
        launch(delegateRate)
      }
      break
    case 'take':
      takeControl()
      break
    case 'page':
      show('page')
      break
    case 'speed':
      show('compression')
      break
    case 'rate':
      launch(Number(v))
      break
    case 'swap':
      if (begun) action('swap')
      break
    case 'jump':
      if (!begun) break
      if (s.tour.alert) {
        show('page')
        break
      }
      fraction = 0
      if (firstWatch() && active()?.closed) {
        quietFloor()
        lastKeys = []
      }
      view.selected = stepDesk(s, view.selected)
      if (!s.tour.auto && (rate > 8 || s.tour.progressive)) {
        rate = 8
        paused = true
      }
      handleEvents()
      break
    default:
      return false
  }
  return true
}
function press(k, v) {
  if (!mute) sound.unlock()
  if (round && shiftKey(k, v)) return
  if (['menu', 'journal', 'center', 'log', 'help', 'index', 'chief', 'flash', 'new', 'reset'].includes(k))
    return show(k)
  switch (k) {
    case 'assist':
      dismiss()
      return action('assist', v)
    case 'relieve':
      if (relieve(run, Number(v))) changeWatch()
      return
    case 'campaignMode':
      location.href = round ? './live.html?evenings' : './live.html'
      return
    case 'short':
      location.href = './live.html?short'
      return
    case 'mode':
      location.href = daily ? './live.html?short' : './live.html?daily'
      return
    case 'fresh':
      brokenSave = false
      run = (round ? continuous : full ? campaign : career)(
        daily ? day : crypto.getRandomValues(new Uint32Array(1))[0] || 1,
      )
      return changeWatch()
    case 'retry':
      retry(run)
      return changeWatch()
    case 'next':
      if (next(run)) changeWatch()
      return
    case 'close':
      return dismiss()
    case 'start':
      return start()
    case 'select':
      if (modal) dismiss()
      return pick(v)
    case 'choose':
      dismiss()
      return action('choose', Number(v))
    case 'relay': {
      const source = view.selected
      if (s.tour?.auto) takeControl(v)
      view.selected = v
      return action('relay', v, source)
    }
    case 'show':
      return action('show', view.selected)
    case 'find':
      dismiss()
      Object.assign(view, { filter: 'all', zoom: 1, labels: true })
      break
    case 'listen':
    case 'hear':
    case 'speak':
      if (round) {
        if (mute) {
          mute = false
          storage('sage.live.muted', 'false')
          sound.unlock()
          paint()
        }
        if (k === 'hear') hear(conversation(s))
        else if (k === 'listen') {
          const t = active()
          if (t?.serial === 3 && answered(t, v))
            hear(floorKeys(s.tour.team, { intercom: v === 'idDesk' ? 'amesID' : 'ames' }))
        } else hear(lastKeys)
        return
      }
      speak(currentVoice, true, true)
      return
    case 'audio':
      mute = !mute
      if (mute) voice.stop()
      else {
        sound.unlock()
        speak(currentVoice, true, true)
      }
      storage('sage.live.muted', String(mute))
      break
    case 'pause':
      if (!begun) return start()
      paused = !paused
      if (round) store()
      last = performance.now()
      break
    case 'speed':
      rate = rate === 1 ? 2 : rate === 2 ? 4 : 1
      break
    case 'filter':
      view.filter = v
      view.zoom = 1
      if (!glass().records.some((r) => r.id === view.selected)) view.selected = null
      break
    case 'zoom':
      view.zoom = view.zoom === 1 ? 2 : 1
      break
    case 'grid':
    case 'map':
    case 'labels':
    case 'trails':
      view[k] = !view[k]
      break
    case 'home':
      Object.assign(view, { zoom: 1, filter: 'all', grid: true, map: true, trails: true, labels: true })
      break
    case 'jump':
      if (!begun) return
      fraction = 0
      advance(s, 180, true)
      return handleEvents()
    case 'crew':
    case 'swap':
      if (begun) action(k, v)
      return
    case 'ask':
    case 'rush':
    case 'file':
      if (begun) action(k, view.selected, v)
      return
  }
  if (!mute) cue('select')
  paint()
}
$('intensity').oninput = (e) => {
  view.bright = Number(e.target.value) / 100
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]')
  if (b && !b.disabled) press(b.dataset.do, b.dataset.value)
})
panel.oncancel = (e) => {
  e.preventDefault()
  dismiss()
}
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || modal || e.target.matches('input')) return
  const k = e.key.toLowerCase()
  if (firstWatch() && !['escape', '?', 'd'].includes(k)) {
    if ([' ', 'n', 'a', 'l', '1', '2', '3', '4'].includes(k) && !(k === ' ' && e.target.closest('button'))) {
      e.preventDefault()
      const controls = $('controls')
      const target = {
        ' ': '[data-do=start]',
        n: '[data-do=jump]',
        a: '[data-value=idDesk]',
        l: '[data-value=liaison]',
      }[k]
      const button = target
        ? controls.querySelector(target)
        : controls.querySelectorAll('[data-do=file]')[Number(k) - 1]
      button?.click()
    }
    return
  }
  const shortcuts = { ' ': 'pause', i: 'index', n: 'jump', escape: 'menu', '?': 'help', a: 'ask', l: 'ask' }
  if (round && k === 'd') return press(s.tour.auto ? 'take' : 'delegate')
  if (round && k === 't') return show('compression')
  if (full && k === 'c') return show('center')
  if (full && k === 'j') return show('journal')
  if (Object.hasOwn(shortcuts, k)) {
    e.preventDefault()
    press(shortcuts[k], k === 'a' ? 'idDesk' : k === 'l' ? 'liaison' : '')
  } else if (/^[1-4]$/.test(k) && canOrder(active())) press('file', Object.keys(orders)[Number(k) - 1])
})
function suspend() {
  if (begun && !s.done) {
    paused = true
    if (round) store()
  }
  voice.stop()
  paint()
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend()
})
window.addEventListener('pagehide', suspend)
function loop(now) {
  if (running()) {
    fraction += (Math.min(Math.max(0, now - last), 1500) * rate) / (round ? 8000 : 1000)
    if (round && fraction < 1) text('at', clock(s.time + fraction))
    if (fraction >= 1) {
      const seconds = Math.floor(fraction)
      fraction -= seconds
      if (round) {
        elapse(s, seconds, rate > 8, pauseForJobs(s))
        if (!s.tour.auto && rate > 8 && s.events.length) {
          paused = true
          rate = 8
          fraction = 0
        }
        if (s.done) fraction = 0
      } else advance(s, seconds)
      handleEvents()
    }
  }
  last = now
  requestAnimationFrame(loop)
}
if (firstWatch()) {
  if (begun) hear(openingVoice(active()), false)
} else speak(round ? 'open' : (s.activity.findLast((e) => e.voice)?.voice ?? 'day0'), false)
paint()
mountGlass($('glass'), glass, pick)
$('live').inert = false
document.querySelector('.watch-name').disabled = false
if (pendingOutcome()) show('outcomes')
else if (s.tour?.alert) show('page')
else if (params.has('guide')) show('help')
else if (s.done) show('result')
requestAnimationFrame(loop)
