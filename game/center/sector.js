import { decorate, icon, reduce } from '../art.js'
import { Sound } from '../sound.js'
import { SectorVoice, dialogue as shortAudio } from './sector-voice.js'
import { CrisisVoice, dialogue as longAudio } from './crisis-voice.js'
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
  send,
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
document.body.classList.toggle('crisis', full)
if (!full) document.title = 'SAGE • Air Defense Watch'
const slot = full ? 'sage.crisis.v1' : 'sage.sector.v1.' + (daily ? 'daily' : 'career')
let unavailable = false
let brokenSave = false
function restore() {
  const raw = storage(slot)
  try {
    const data = JSON.parse(raw)
    if (data?.run) {
      const run = full ? resume(data.run) : load(data.run)
      if (!daily || run.seed === day) return { run, begun: data.begun === true }
    }
  } catch {
    if (raw) {
      // Preserve the unreadable journal before the next autosave.
      storage(slot + '.recovery', raw)
      brokenSave = true
    }
  }
  return { run: full ? campaign() : career(daily ? day : 0), begun: false }
}
let { run, begun } = restore()
let s = run.s,
  paused = begun,
  rate = 1,
  last = performance.now(),
  fraction = 0
const panel = $('boardPanel')
const sound = new Sound(),
  radio = new SectorVoice(),
  calls = new CrisisVoice()
const dialogue = { ...shortAudio, ...longAudio }
const voice = {
  unlock() {
    radio.unlock()
    if (full) calls.unlock()
  },
  play(id) {
    this.stop()
    ;(longAudio[id] ? calls : radio).play(id)
  },
  stop() {
    radio.stop()
    calls.stop()
  },
}
let mute = storage('sage.live.muted') === 'true',
  currentVoice = '',
  lastVoiceAt = -Infinity,
  modal = ''
const view = {
  selected: null,
  filter: 'all',
  zoom: 1,
  bright: 1.12,
  map: true,
  grid: true,
  trails: true,
  labels: true,
}
function glass() {
  const first = s.tracks[0]
  const guide = !s.watch && !first.closed && !first.pending && !first.tag && !view.selected ? [first.id] : []
  return sectorView(s, { ...view, guide, reduced: reduce.matches, phase: fraction })
}
const allRecords = () => sectorView(s, { archive: true }).records
const active = () => get(s, view.selected)
const running = () => begun && !paused && !modal && !s.done && !document.hidden
const night = () => schedule(s)
const store = () => storage(slot, JSON.stringify({ begun, run: full ? serialize(run) : save(run) }))
function clock(time) {
  const n = night().start * 60 + time * 8
  return [Math.floor(n / 3600) % 24, Math.floor(n / 60) % 60, n % 60]
    .map((v) => String(v).padStart(2, '0'))
    .join(':')
}

function speak(id, play = true, force = false) {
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
  if (!mute) sound.cue(id)
}
function activate() {
  if (!mute) {
    sound.unlock()
    voice.unlock()
  }
  if (begun) return
  begun = true
  paused = false
  last = performance.now()
  fraction = 0
  speak((full ? 'day' : 'open') + s.watch)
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

function handleEvents() {
  for (const event of s.events) {
    if (event.voice === 'bulletin' || event.voice === 'amend' || event.voice === 'returning')
      Object.assign(view, { filter: 'all', zoom: 1, labels: true })
    if (['new', 'crowd'].includes(event.voice) && s.tracks.at(-1).relay)
      Object.assign(view, { filter: 'all', zoom: 1, labels: true })
    else if (['new', 'crowd'].includes(event.voice) && view.filter === 'calls') view.filter = 'all'
    if (event.voice === 'clock' || event.voice === 'chief') cue('warning')
    if (event.voice === 'new' || event.voice === 'crowd') cue('spawn')
    if (['reply', 'call', 'bulletin'].includes(event.voice)) cue('radio')
  }
  const lastVoiced = s.events.findLast((e) => e.voice)
  if (lastVoiced) {
    const away =
      !full && s.watch === 0 && s.penalty === 'liaison' && dialogue[lastVoiced.voice]?.speaker === 'Mae'
    if (!away) speak(lastVoiced.voice)
    else if (lastVoiced.voice === 'call') speak('reply')
  }
  if (active()?.unread && view.filter !== 'calls') send(s, 'read', view.selected)
  if (s.done) {
    cue(result(s).passed ? 'win' : 'fail')
    show('result')
  }
  store()
  paint()
}
function action(...args) {
  if (!send(s, ...args)) return
  cue(args[0] === 'file' ? (active()?.correct ? 'route' : 'lost') : 'select')
  handleEvents()
}
function pick(id) {
  if (s.done || modal) return
  activate()
  if (!allRecords().some((r) => r.id === id)) return
  if (!glass().records.some((r) => r.id === id)) view.filter = 'all'
  view.selected = id
  if (active()?.unread) {
    send(s, 'read', id)
    store()
  }
  if (view.filter === 'calls' && !active()?.pending) view.filter = 'all'
  cue('select')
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
      ? (pending.rush ? 'Priority' : 'Calling') + ' · ' + time + 's'
      : 'Request · ' + time + 's'
  return key(
    'ask',
    desks[d] + '<small>' + sub + '</small>',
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
          `<button data-do="select" data-value="${r.id}" aria-pressed="${r === t}" class="${r.due - s.time <= 10 ? 'due' : ''}">◇ ${r.id}<small>${r.unread ? 'CALL' : r.pending ? 'WAIT' : r.tag || ''} ${r.due - s.time}s</small></button>`,
      )
      .join(''),
  )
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
  const forward = key('jump', 'Next event »', '', 'console-key')
  if (routine) {
    const witness = items.find((r) => r.relay?.[0] === routine.id && !answered(r, 'liaison'))
    card(
      routine.id + '  /  IDENTIFIED',
      routine.lines[1],
      routine.name,
      (witness
        ? '<p>Message for ' +
          witness.id +
          ' · ' +
          witness.name +
          '. Copy it straight to the track without using Liaison.</p>'
        : '') +
        (waiting
          ? '<p>' + cmd.text + ' Air Division asked for ' + cmd.name + ' (' + cmd.code + ').</p>'
          : witness
            ? ''
            : '<p>Identification has signed off. No further call requested.</p>'),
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
            ' · Air Division copied your report. ' +
            {
              help: 'Help is on the way.',
              unknown: 'The question stays open for the next watch.',
              handoff: 'The other sector now has responsibility.',
              known: 'The crew put the name on the board.',
            }[t.filed]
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
          : key('log', 'Review log', '', 'console-key'),
        forward,
      ),
    )
    return
  }

  const details = ['idDesk', 'liaison']
    .filter((d) => answered(t, d))
    .map(
      (d) =>
        `<p class="reply"><b>${d === 'idDesk' ? 'ID' : t.relayed ? t.relay[1] : 'Liaison'}</b> ${t[d]}</p>`,
    )
    .join('')
  const relay =
    t.relay && !answered(t, 'liaison')
      ? `<p class="reply"><b>Relay</b> Touch ${t.relay[1]} on the glass to collect the message, or ask Liaison.</p>`
      : ''
  const have = canOrder(t)
  const calls = s.queue.filter((q) => q.id === t.id && !q.rush)
  const priority = calls
    .map((q) =>
      key('rush', 'Rush ' + (q.desk === 'idDesk' ? 'ID' : 'Liaison'), q.desk, 'mini', s.lines === 0),
    )
    .join('')
  const actionable = have ? 'Report to command' : t.pending ? 'Await a reply' : 'Ask a desk first'
  const ordersRow = Object.entries(orders)
    .map(([name, verb], i) => key('file', '<small>' + (i + 1) + '</small>' + verb, name, 'issue', !have))
    .join('')
  const body =
    header('Request report', s.lines + ' priority ' + (s.lines === 1 ? 'line' : 'lines')) +
    pair(deskKey(t, 'idDesk'), deskKey(t, 'liaison')) +
    `<div class="operator"><div class="rush">${priority || (have ? 'Review the reply' : '')}</div>${key('jump', 'Next event »', '', 'mini')}</div>` +
    header(actionable, have && t.pending ? 'Another call pending' : '') +
    '<div class="issue-row">' +
    ordersRow +
    '</div>'
  card(
    'Track ' +
      t.id +
      (t.history
        ? ' / ' + (t.origin === 'return' ? 'Return' : 'Review') + ' · ' + (16 + t.history.day) + ' Oct'
        : ' / inquiry'),
    t.due - s.time + 's left',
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
          (n.decision + 24 - s.time) +
          's &nbsp;›</b>',
      ),
    )
  } else if (waiting) {
    const sending = view.selected?.startsWith('B')
    html(
      'chief',
      key('flash', `<strong>Air Division · ${b.due - s.time}s</strong> Show ${b.name} / ${b.code} ›`),
    )
    $('chief').classList.toggle('sending', !!sending)
  }
  const unavailable = s.penalty === 'spare'
  text(
    'relief',
    s.penalty
      ? (unavailable ? 'Away' : desks[s.penalty] + ' short') + ' · ' + (s.until - s.time) + 's'
      : s.moving
        ? (full && s.moving > 3 ? 'Covering · ' : 'Moving · ') + s.moving + 's'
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
        if (s.moving && assigned) detail = 'In ' + s.moving + 's'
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
    'Transfer duty in ' + (full ? changeTime(s) : 4) + 's. Heat slows ID at 80%. At 100%, the crew needs 12s.'
}
function paint() {
  sync()
  text('dateCode', night().dates + ' · Sector')
  text('watchName', (daily ? 'Daily · ' : '') + 'Boston Air Defense Sector')
  text('at', clock(s.time))
  text('watchNo', s.watch + 1 + (full ? ' / 13' : ' / 3'))
  if (full) {
    $('centerKey').hidden = false
    html('centerKey', book.airHead(s))
    text('countLabel', 'Night')
    text('watchName', 'Thirteen days · Boston')
    text('swap', s.switching ? s.switching + 's' : 'Switch ' + 'BA'[s.duty] + ' · ' + changeTime(s) + 's')
  }
  text('score', result(s).good + ' / ' + s.deck.length)
  text('speed', rate + '×')
  $('elapsed').style.width = (s.time / Math.max(...s.deck.map((t) => t.due))) * 100 + '%'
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
        : (paused ? 'Paused · ' : '') + last.msg,
  )

  consolePanel()
  plant()
}

function guide() {
  return `<p>You run the Boston sector and work its situation display. The clock stops while this guide is open. The sector clock runs eight times faster than the countdowns, which show playing seconds.</p>
  <h3>01 &nbsp; Put the light gun on a track</h3>
  <p>Touch a <b>◇ diamond</b> or its number. Ask <b>Identification</b> for records or <b>Liaison</b> for a voice call. You can work another track while you wait. WAIT means the desk is busy. CALL means a reply has come in. When a flight holds a message, select its circle and copy the relay to save a phone call.</p>
  <h3>02 &nbsp; Give Air Division your word</h3>
  <p>Read the reply on the slip. If a crew member mentions another claim, get the other desk too. You can commit after one reply. A lucky guess with missing evidence will be challenged.</p>
  <p><b>○ Confirm ID</b> if the proposed flight is accounted for. <b>◇ Report unknown</b> when no claim holds. <b>+ Call rescue</b> for distress, even if named. <b>› Hand off</b> once another sector accepts responsibility. ERR and LATE mark disputed or missed calls.</p>
  <h3>03 &nbsp; Direct the floor</h3>
  <p>Send the relief operator to the busiest desk. They take 3s to move. <b>Rush</b> puts a call first and uses a priority line. ID depends on the duty computer. At 80% heat it slows. At 100% it stops for 12s. Switch in 4s or staff Computer to keep it cool.</p>
  <p>Answer the <b>director’s call</b> about your crew. If Air Division asks to see a flight, find its short code under a circle on <b>All</b> and send the mark. A good briefing earns a priority line.</p>
  ${
    full
      ? book.directions
      : `<h3>04 &nbsp; Make relief</h3>
  <p>Miss at most two calls to pass. Earn a second star with a correct briefing and at most one miss. For three, answer every track correctly and both command calls without a forced computer switch. Each accepted report earns 100 points, plus 20 with 12s to spare and 10 for asking only the desks you need.</p>`
  }
  <p><b>Space</b> pauses while you give orders. <b>N</b> steps to the next event. <b>I</b> opens the track index. <b>A / L</b> call ID or Liaison. <b>1–4</b> file a decision. <b>Esc</b> opens the menu.</p>
  <p class="fine">A fictional Cold War drama. You combine several jobs. The people, flights, calls, symbols, time limits and machine workload are dramatized. Voices are synthetic.</p>`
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
  panel.classList.toggle('wide', full && ['center', 'journal', 'result'].includes(which))
  const n = night()
  let title = '',
    body = '',
    back = true
  switch (which) {
    case 'center':
      title = 'Direction center'
      body = book.center(s, begun)
      break
    case 'journal':
      title = 'Duty book'
      body = book.journal(s)
      break
    case 'menu':
      if (full) {
        title = 'Thirteen days'
        body = `<p>Boston Air Defense Sector · October 1962<br>Night ${s.watch + 1} of 13 · ${n.title}</p><div class="actions">${key('close', s.done ? 'Handover' : 'Return to console', '', 'primary')}
          ${pair(key('journal', 'Duty book', '', 'secondary'), key('help', 'Field guide', '', 'secondary'))}
          ${pair(key('short', 'Three nights', '', 'secondary'), key('mode', 'Daily watch', '', 'secondary'))}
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
      body = `${full ? '<p class="wire"><b>From the evening desk</b>' + (n.memory || n.opening) + '</p>' : ''}<p>${n.call}</p><div class="actions">${n.choices.map(([name, detail], i) => key('choose', '<strong>' + name + '</strong><span>' + (full ? choiceDetail(s, i) : detail) + '</span>', i, 'option', full && n.policy === 'phones' && i === 0 && !s.lines)).join('')}</div>`
      break
    case 'flash': {
      const b = briefing(s)
      title = 'Air Division calling'
      body =
        `<p>“${b.text}”</p><p>Find the circle labelled <b>${b.code}</b> for <b>${b.name}</b>. Touch it, then send its mark. ${b.due - s.time}s left.</p>` +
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
        .map((a) => `<p class="line-item"><b>${clock(a.time)}</b> ${a.msg}</p>`)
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
  panel.innerHTML = `<label>DC–02 &nbsp; / &nbsp; ${n.dates} &nbsp; / &nbsp; ${clock(s.time)}</label><h2 id="panelTitle">${title}</h2>${body}
    ${back ? key('close', s.done ? 'Relief log' : 'Back to console', '', 'secondary back-key') : ''}`
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
  panel.querySelector('button')?.focus({ preventScroll: true })
}
function dismiss() {
  if (s.done) return show('result')
  panel.close()
  modal = ''
  last = performance.now()
  sync()
}
function changeWatch() {
  s = run.s
  begun = paused = false
  fraction = 0
  Object.assign(view, { selected: null, filter: 'all', zoom: 1, labels: true })
  dismiss()
  voice.stop()
  speak((full ? 'day' : 'open') + s.watch, false)
  store()
  paint()
}

function press(k, v) {
  if (!mute) sound.unlock()
  if (['menu', 'journal', 'center', 'log', 'help', 'index', 'chief', 'flash', 'new', 'reset'].includes(k))
    return show(k)
  switch (k) {
    case 'assist':
      dismiss()
      return action('assist', v)
    case 'relieve':
      if (relieve(run, Number(v))) changeWatch()
      return
    case 'short':
      location.href = './live.html?short'
      return
    case 'mode':
      location.href = daily ? './live.html?short' : './live.html?daily'
      return
    case 'fresh':
      brokenSave = false
      run = (full ? campaign : career)(daily ? day : crypto.getRandomValues(new Uint32Array(1))[0] || 1)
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
      view.selected = v
      return action('relay', v, source)
    }
    case 'show':
      return action('show', view.selected)
    case 'find':
      dismiss()
      Object.assign(view, { filter: 'all', zoom: 1, labels: true })
      break
    case 'speak':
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
  const shortcuts = { ' ': 'pause', i: 'index', n: 'jump', escape: 'menu', '?': 'help', a: 'ask', l: 'ask' }
  if (full && k === 'c') return show('center')
  if (full && k === 'j') return show('journal')
  if (Object.hasOwn(shortcuts, k)) {
    e.preventDefault()
    press(shortcuts[k], k === 'a' ? 'idDesk' : k === 'l' ? 'liaison' : '')
  } else if (/^[1-4]$/.test(k) && canOrder(active())) press('file', Object.keys(orders)[Number(k) - 1])
})
function suspend() {
  if (begun && !s.done) paused = true
  voice.stop()
  paint()
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend()
})
window.addEventListener('pagehide', suspend)
function loop(now) {
  if (running()) {
    fraction += (Math.min(Math.max(0, now - last), 1500) * rate) / 1000
    if (fraction >= 1) {
      const seconds = Math.floor(fraction)
      fraction -= seconds
      advance(s, seconds)
      handleEvents()
    }
  }
  last = now
  requestAnimationFrame(loop)
}
speak(s.activity.findLast((e) => e.voice).voice, false)
paint()
mountGlass($('glass'), glass, pick)
$('live').inert = false
document.querySelector('.watch-name').disabled = false
if (params.has('guide')) show('help')
else if (s.done) show('result')
requestAnimationFrame(loop)
