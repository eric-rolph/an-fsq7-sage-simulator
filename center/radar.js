import { dossier } from './briefs.js'
import { canClarify, incoming, helpers, eventAt, reviewFloor, activeReports, standing } from './model.js'
import { mountGlass } from './glass.js'
import { frameRecords, evaluateReel, makeReel, reelNumber } from './reels.js'
import { suggest } from './chief.js'
import { project, short, timeAt, watches } from './model.js'
import { icon, reduce } from '../art.js'
import { Intercom } from './intercom.js'

const voice = new Intercom()
const pad = (n) => String(n).padStart(2, '0')
const portrait = { Evelyn: 1, Mae: 2, Ray: 0 }
const key = (cmd, label, value = '', id = '') =>
  `<button type="button" class="plunger" data-key="${cmd}" data-arg="${value}" ${id ? 'id="' + id + '"' : ''}>${label}</button>`
const screw = '<i class="bolt"></i>'
const keys = ['all', 'boston', 'east', 'north']
const films = [0, 1, 2, 3]
const home = () => ({ x: 500, y: 500 })

export function mountRadar(root, { s, seed, cue, apply, close, run, isMuted, toggle }) {
  const reel = makeReel(seed, reelNumber(s))
  const file = () => dossier(reel.num, reel.variant, s.rang)
  let briefing = false,
    missed = new Set()
  const finalTurn = s.turn === watches[s.index].turns
  const host = root.closest('dialog')
  const abort = new AbortController()
  const listen = (el, name, fn) => el.addEventListener(name, fn, { signal: abort.signal })
  let frame = 0,
    marks = [],
    selected = null,
    zoom = 1,
    center = home(),
    bright = 1.08,
    filter = 'all',
    map = true,
    labels = true,
    trails = true
  let movie = !reduce.matches,
    help = false,
    notice = '',
    speaking = false,
    crew = null,
    showData = false
  const $ = (id) => root.querySelector('#' + id)
  const edit = (id, value) => {
    if ($(id).textContent !== String(value)) $(id).textContent = value
  }
  const say = (which) => {
    if (!isMuted()) voice.play(String(which))
  }
  const visible = () => frameRecords(reel, frame).filter((r) => filter === 'all' || r.kind === filter)
  const view = () => ({
    frame,
    records: visible(),
    selected,
    marked: marks,
    zoom,
    center,
    map,
    trails,
    labels,
    bright,
    reduced: reduce.matches,
  })
  const offer = incoming(s)
  const watch = watches[s.index]
  const rank = () => {
    const { first, resolved, stars, needed } = standing(s)
    return (
      '★'.repeat(stars) +
      '☆'.repeat(3 - stars) +
      '  ' +
      (stars === 3
        ? 'Distinguished watch'
        : first + ' clean (need ' + needed + ') · ' + resolved + '/2 resolved')
    )
  }
  const last = s.log.at(-1)
  root.className = 'instrument'
  root.innerHTML = `
    <header class="console-top">
      <button data-key="back" class="return-center">${icon('arrow')}<span>Center</span></button>
      <div class="rack-title"><small>SAGE &nbsp; / &nbsp; AN/FSQ-7</small><b id="panelTitle">Situation display</b></div>
      <button class="watch-key" id="watchKey" data-key="board" title="Watch board and department calls (L)"></button>
      <div class="film-count"><small>${watches[s.index].name} · ${timeAt(s)}</small><b>Brief ${pad(reel.num)} / 23</b></div>
      <div class="film-score"><small>Merit</small><b id="filmMerit"></b></div>
      <div class="switches"><button data-key="audio" id="audioKey"></button><button data-key="help" aria-label="Console guide">${icon('help')}</button></div>
    </header>
    <div class="cabinet">
      <section class="metal sd-panel">
        <div class="rivets">${screw.repeat(4)}</div>
        <div class="select-bank">
          <label>Desk</label>
          ${keys.map((k, i) => key('filter', ['All', 'Boston', 'East', 'North'][i], k)).join('')}
          <label>Features</label>
          ${key('map', 'Map')}${key('trails', 'History')}${key('labels', 'Data')}
          <label>Expand</label>
          ${key('zoom', '2 ×')}${key('home', 'Center')}
        </div>
        <div class="visor">
          <div class="barrel"><div class="lip"><canvas id="glass" role="img" aria-label="North Star exercise display. Tap a flight report or use the report keys."></canvas></div></div>
          <div class="sd-tag">SD &nbsp; 02</div><div class="sd-led" aria-hidden="true"><i></i> EXERCISE</div>
        </div>
        <div class="transport">
          <div class="dial"><label for="intensity">Intensity</label><input id="intensity" type="range" min="50" max="140" value="108" step="2"/></div>
          <div class="film-controls"><label>Replay</label>
            ${films.map((i) => key('frame', pad(i + 1), i)).join('')}
            ${key('roll', 'Hold', '', 'roll')}${key('reset', 'Reset')}
          </div>
        </div>
      </section>
      <section class="console-side">
        <button data-key="listen" id="lineCall">
          <i class="face face${portrait[reel.caller]}"></i>
          <span><b>${icon('headset')} ${reel.caller} · Intercom</b><span id="spoken"></span></span>
        </button>
        <div class="film-order" id="filmOrder">
          <div class="pinbar"></div><span class="stamp">North Star &nbsp; / &nbsp; ${pad(reel.num)}</span>
          <h3>${reel.title}</h3><p id="mission"></p>
          <div id="evidence"></div>
        </div>
        <div class="metal entry-device" id="operator">
          <div class="register-head"><label>Light pen</label><button data-key="table" id="listMode">Report list</button></div>
          <div class="register" id="selectedCopy" aria-live="polite"></div>
          <div class="keylist" id="recordKeys" aria-label="Flight reports"></div>
          <div class="transmit-row"><button class="secondary" data-key="clear" id="unmark">Clear</button>
          <button class="primary" data-key="send" id="send">Open file ${icon('arrow')}</button></div>
        </div>
        <div id="briefing" class="metal entry-device" hidden></div>
        <div id="projection" class="metal entry-device" hidden></div>
        <div class="legend-line" id="legendLine"></div>
      </section>
    </div>
    <section class="howto" id="board" hidden></section>
    <section class="howto" id="howto" hidden>
      <label>Operator reference</label><h3>Working the display</h3>
      <p>Boston, 1963. You’re on watch in a SAGE air-defense direction center. In Exercise North Star, three offices feed one picture to command. You decide what the board can honestly say.</p>
      <div class="sample"><code>B18<br>B 42<br>1751</code><span>Report ID<br>Boston · Flight 42<br>Filed at 17:51</span></div>
      <p>Tap a label or cross with the light pen. B, N and E mean Boston, North and East. Use a desk key to isolate reports or 2 × to enlarge a selection. The four-frame replay advances every 2.6 seconds. Select a numbered frame to hold it.</p>
      <p>Open the file and choose a statement. When evidence conflicts, you can leave a claim open. You have two callbacks per watch. Resolving a dispute by phone earns a bonus. An open item takes one unit of staff time. Calling about a settled question spends a call too.</p>
      <p>A first-pass briefing earns one merit. A correction still helps the display room. Let your crew chief run the next 15 minutes or manage the center yourself. Aim for 23 clean briefs and six resolved disputes across three watches.</p>
      <p>Press L for the watch board and incoming offers. 1–9 select reports. Space holds or rolls the tape. The arrow keys change frames. Esc returns to the center. The reports and briefing rules are fiction.</p>
      <button class="primary" data-key="help">Back to the glass</button>
    </section>`
  function syncButtons() {
    for (const b of root.querySelectorAll('[data-key]')) {
      const { key: k, arg } = b.dataset
      const on = {
        filter: filter === arg,
        frame: frame === Number(arg),
        map,
        labels,
        trails,
        zoom: zoom === 2,
        roll: !movie,
        table: showData,
      }[k]
      if (on !== undefined) b.setAttribute('aria-pressed', String(on))
    }
    edit('roll', movie ? 'Hold' : 'Roll')
    for (const b of root.querySelectorAll('.film-controls button')) b.disabled = briefing || Boolean(s.reel)
    const b = $('audioKey')
    b.innerHTML = icon(isMuted() ? 'mute' : 'speaker')
    b.setAttribute('aria-label', isMuted() ? 'Enable audio' : 'Mute audio')
    edit('watchKey', !offer ? 'Watch board' : s.call ? 'Line 2 · Agreed' : 'Line 2 · Call')
    $('watchKey').classList.toggle('ringing', !!offer && !s.call)
    edit('filmMerit', s.score + ' / ' + watches[s.index].goal)
    edit('spoken', s.reel ? file().consequence : reel.request)
  }
  function update() {
    syncButtons()
    if (s.reel || briefing) return
    const list = visible()
    $('send').disabled = marks.length !== reel.answer.length
    $('unmark').disabled = !marks.length
    edit('mission', reel.instruction)
    edit('evidence', notice || reel.hint)
    $('evidence').classList.toggle('again', Boolean(notice))
    const samples = frameRecords(reel, frame)
    const armed = marks
      .map((id) => samples.find((r) => r.id === id))
      .map((r) => r.id + ' · ' + r.id[0] + ' ' + r.code + ' · ' + r.value)
    $('selectedCopy').innerHTML = armed.length
      ? '<b>' + armed.join('</b><b>') + '</b>'
      : '<span>Ready &nbsp; / &nbsp; Mark ' + reel.answer.length + '</span>'
    const group = $('recordKeys')
    group.classList.toggle('tabular', showData)
    const active = document.activeElement?.dataset?.arg
    const html = list
      .map(
        (r, i) => `<button data-key="pick" data-arg="${r.id}" aria-pressed="${marks.includes(r.id)}"
      aria-label="${r.id} · ${r.kind} ${r.code} · ${r.value}" title="${i + 1} · ${r.id} · ${r.kind} ${r.code} · ${r.value}">
      <small>${i + 1}</small>${r.id}${showData ? '<em>' + r.id[0] + ' ' + r.code + ' &nbsp;' + r.value + '</em>' : ''}</button>`,
      )
      .join('')
    if (group.dataset.render !== html) {
      const refocus = group.contains(document.activeElement)
      group.innerHTML = html
      group.dataset.render = html
      if (refocus) group.querySelector('[data-arg="' + active + '"]')?.focus({ preventScroll: true })
    }
    edit('listMode', showData ? 'Keys only' : 'Report list')
    edit(
      'legendLine',
      s.smudge
        ? 'Correction · +1 display on success'
        : s.score >= watch.goal
          ? rank()
          : last
            ? 'Last turn · ' +
              last.signed.length +
              ' signed · ' +
              last.late.length +
              ' late · ' +
              s.rings +
              (s.rings === 1 ? ' call' : ' calls') +
              ' left'
            : 'Air defense exercise · Brief the captain',
    )
  }
  function mark(id) {
    if (help || s.reel || briefing || !visible().some((r) => r.id === id)) return
    if (reel.frame !== null) movie = false
    notice = ''
    if (marks.includes(id)) marks = marks.filter((k) => k !== id)
    else {
      if (marks.length >= reel.answer.length) marks.pop()
      marks.push(id)
    }
    selected = marks.at(-1) || null
    cue('select')
    update()
  }
  function setFrame(i) {
    if (reel.frame !== null && frame !== i) {
      marks = []
      selected = null
    }
    frame = i
    update()
  }
  function finish() {
    if (s.reel || marks.length !== reel.answer.length) return
    const error = evaluateReel(reel, marks, frame)
    if (error) {
      notice = 'Try again. ' + error
      marks = []
      selected = null
      cue('warning')
      say('miss')
      update()
      return
    }
    movie = false
    briefing = true
    cue('clear')
    present()
  }
  function present(correction = '') {
    const f = file()
    syncButtons()
    $('operator').hidden = true
    $('briefing').hidden = false
    edit('mission', f.note)
    edit(
      'evidence',
      correction ||
        (s.rang
          ? 'Call back · ' + f.extra
          : !s.rings
            ? 'No calls left. Brief only what the evidence supports.'
            : reel.num === 1
              ? 'What can command put on the board? Save your two calls for disputed reports.'
              : 'What can command put on the board? An open item takes one staff unit.'),
    )
    $('evidence').classList.toggle('again', Boolean(correction))
    $('briefing').innerHTML =
      '<div class="register-head"><label>Brief command</label><span>' +
      marks.join(' / ') +
      '</span></div>' +
      reel.order
        .map(
          (i) =>
            '<button class="finding" data-key="decision" data-arg="' +
            i +
            '" ' +
            (missed.has(i) ? 'disabled' : '') +
            '>' +
            f.choices[i] +
            '</button>',
        )
        .join('') +
      '<div class="transmit-row"><button class="secondary" data-key="review">Review</button><button class="primary" data-key="ring" ' +
      (s.rang || !s.rings || s.smudge ? 'disabled' : '') +
      '>' +
      (s.rang ? 'Line closed' : 'Call back · ' + s.rings + ' left') +
      '</button></div>'
    edit(
      'legendLine',
      s.smudge
        ? 'Correction · +1 display on success'
        : s.rang
          ? 'Callback logged · ' + s.rings + ' left this watch'
          : 'First pass +1 merit · Resolve a dispute +1',
    )
    if (host.scrollTop > 0) host.scrollTop = 0
  }
  function decide(i) {
    const f = file()
    if (!briefing || s.reel) return
    if (f.choices[i] !== f.finding) {
      if (!s.smudge) apply('smudge')
      missed.add(i)
      cue('warning')
      say('miss')
      const tip = s.rang
        ? f.extra
        : f.disputed
          ? 'The statements leave an open question. Keep the uncertainty in the report.'
          : {
              1: 'Only the airline has passengers aboard. The other entry was cancelled.',
              3: 'Look at the order of the pages in the photograph. When did the red pencil appear?',
              5: 'The captain asked about passengers. One flight carried crew alone.',
              8: 'The amendment came a minute after the page in question.',
              10: 'Compare the times. The captain signed the later page.',
              12: 'Three desks were still taking calls during the pause.',
              14: 'The supervisor signed before the change arrived.',
              17: 'Only one name changed. Check the other two fields.',
              20: 'The library still has a loan on the original.',
              22: 'A carbon carries the same withdrawal as the page it copies.',
            }[reel.num]
      return present('Try again. ' + tip)
    }
    briefing = false
    apply('reel', s.smudge ? 'retake' : 'class')
    cue('arrival')
    say({ Evelyn: 'class', Mae: 'storm', Ray: 'home' }[reel.caller])
    summary()
  }
  function summary() {
    movie = false
    syncButtons()
    if (host.scrollTop > 0) host.scrollTop = 0
    $('operator').hidden = true
    $('briefing').hidden = true
    const box = $('projection')
    box.hidden = false
    const clean = s.reel !== 'retake'
    const merit = s.rang && canClarify(s) ? 2 : 1
    edit(
      'mission',
      (clean ? 'Brief accepted · +' + merit + ' merit' : 'Correction accepted') +
        ' — ' +
        file().finding +
        '.',
    )
    const review = canClarify(s) && !s.rang ? 'Open item costs 1 ' + short[reviewFloor(s)] + ' unit. ' : ''
    edit(
      'evidence',
      review +
        (clean
          ? 'Board adds 2 Display. Log adds 1 Command' + (finalTurn ? '.' : ' now and 1 Computer next turn.')
          : 'Display gains one unit. The other desks are available.'),
    )
    $('evidence').classList.remove('again')
    const before = project(s)
    crew = suggest(s)
    const p = crew.trial
    const assigned = crew.proposal
    const options = clean
      ? `<div class="copies">${['class', 'archive'].map((k) => `<button class="plunger" data-key="copy" data-arg="${k}" aria-pressed="${s.reel === k}">${k === 'class' ? 'Board' : 'Log'}</button>`).join('')}</div>`
      : ''
    const where = p.bottleneck === undefined ? 'All rooms clear' : short[p.bottleneck] + ' has a queue'
    box.innerHTML =
      options +
      `<label>Crew chief · Proposed next 15 min</label>
      <div class="register"><b>${p.signed.length} signed · ${p.late.length} late · +${p.gain} merit</b>
      <span>Duty ${assigned.duty}${assigned.compare ? ' + compare' : ''} · ${where}</span></div>
      <p class="crew-report">${p.late.length ? p.late.map((r) => r.name).join(', ') + ' will be late. The center lets you intervene.' : p.signed.length ? p.signed.map((r) => r.name).join(' · ') : 'Work carries into the next turn.'}</p>
      <button class="primary" data-key="go" id="nextReel">${s.turn === watches[s.index].turns ? 'End watch' : 'Run 15 min · Next brief'} ${icon('arrow')}</button>
      <button class="secondary" data-key="back">Manage floors myself</button>`
    edit(
      'legendLine',
      s.score >= watch.goal
        ? rank()
        : offer
          ? s.call
            ? 'Line 2 agreed · ' + offer.name
            : 'Line 2 is waiting · ' + offer.name
          : 'Your current crew would earn +' + before.gain + ' merit.',
    )
  }
  function watchBoard() {
    const list = [...s.log]
    if (s.reel) list.push(s)
    const due = activeReports(s)
      .filter((job) => job.due === s.turn)
      .map((job) => job.name)
    const log = list
      .reverse()
      .map((row) => {
        const item = makeReel(seed, reelNumber({ ...s, turn: row.turn }))
        const report = dossier(item.num, item.variant, row.rang)
        const finding = row.reel ? report.finding : 'Crew only'
        const status = !row.reel
          ? ''
          : row.reel === 'retake'
            ? 'Correction'
            : report.disputed
              ? row.rang
                ? 'Resolved'
                : 'Open'
              : 'Filed'
        return (
          '<li><time>' +
          timeAt(s, row.turn) +
          '</time><div><b>' +
          item.title +
          '</b><br>' +
          finding +
          '</div><small>' +
          status +
          '</small></li>'
        )
      })
      .join('')
    const gift = helpers(s)
      .map((h) => '<p>' + h.reply + ' +1 ' + short[h.reward] + '.</p>')
      .join('')
    const line = offer
      ? '<div class="offer"><label>Line 2 · ' +
        offer.from +
        '</label><p>“' +
        offer.ask +
        '”</p><p>−1 ' +
        short[offer.cost] +
        ' now. +1 ' +
        short[offer.reward] +
        ' each of the next two turns.</p><button data-key="agree" class="secondary">' +
        (s.call ? 'Cancel agreement' : 'Accept offer') +
        '</button></div>'
      : ''
    $('board').innerHTML =
      '<label>Boston · ' +
      timeAt(s) +
      ' / Turn ' +
      s.turn +
      ' of ' +
      watch.turns +
      '</label><h3>' +
      watch.name +
      ' · ' +
      s.score +
      ' / ' +
      watch.goal +
      ' merit' +
      '</h3>' +
      '<p>' +
      watch.brief +
      '</p>' +
      line +
      '<p><b>Due this turn</b> &nbsp; ' +
      (due.join(' · ') || 'No deadlines') +
      '</p>' +
      '<p><b>Computer ' +
      s.duty +
      '</b> &nbsp; Heat A ' +
      s.heat[0] +
      ' / B ' +
      s.heat[1] +
      '</p>' +
      (eventAt(s).note ? '<p>' + eventAt(s).note + '</p>' : '') +
      gift +
      '<label>' +
      rank() +
      '</label><p>Reach ' +
      watch.goal +
      ' merit for one star. File ' +
      (watch.turns - 1) +
      ' clean briefs for two. Resolve two disputes as well for three stars' +
      (s.index < 2 ? ' and extra relief next watch' : '') +
      '.</p>' +
      '<ol>' +
      log +
      '</ol><button class="primary" data-key="board">Back to the glass</button>'
  }
  function toggleSheet(k) {
    const was = help
    if (was) $(was).hidden = true
    help = k === 'board' ? 'board' : 'howto'
    if (was === help) help = false
    root.querySelector('.cabinet').inert = Boolean(help)
    if (help) {
      if (help === 'board') watchBoard()
      $(help).hidden = false
      $(help).scrollTop = 0
      $(help).querySelector('button').focus({ preventScroll: true })
    } else root.querySelector('.console-top [data-key="' + k + '"]').focus({ preventScroll: true })
  }
  function keyAction(k, arg) {
    if (k === 'back') return close()
    if (k === 'audio') {
      toggle()
      if (isMuted()) voice.stop()
      else say(reel.num)
      syncButtons()
      return
    }
    if (k === 'help' || k === 'board') return toggleSheet(k)
    if (help === 'board' && k === 'agree') {
      apply('call')
      cue('route')
      if (s.reel) summary()
      else syncButtons()
      watchBoard()
      $('board').querySelector('[data-key=agree]').focus({ preventScroll: true })
      return
    }
    if (help) return
    if (k === 'listen') {
      if (isMuted()) toggle()
      syncButtons()
      say(reel.num)
      return
    }
    cue('click')
    switch (k) {
      case 'decision':
        return decide(Number(arg))
      case 'ring':
        apply('ring')
        cue('route')
        return present()
      case 'review':
        briefing = false
        $('operator').hidden = false
        $('briefing').hidden = true
        notice = ''
        break
      case 'pick':
        return mark(arg)
      case 'clear':
        marks = []
        selected = null
        notice = ''
        break
      case 'send':
        return finish()
      case 'table':
        showData = !showData
        break
      case 'copy':
        apply('destination', arg)
        return summary()
      case 'go':
        return run(crew.proposal)
      case 'frame':
        movie = false
        setFrame(Number(arg))
        break
      case 'roll':
        movie = !movie
        if (movie && reel.frame !== null) {
          marks = []
          selected = null
        }
        break
      case 'filter':
        filter = arg
        zoom = 1
        center = home()
        break
      case 'map':
        map = !map
        break
      case 'labels':
        labels = !labels
        break
      case 'trails':
        trails = !trails
        break
      case 'home':
        center = home()
        zoom = 1
        break
      case 'zoom': {
        zoom = zoom === 1 ? 2 : 1
        const r = visible().find((r) => r.id === selected)
        center = zoom === 2 && r ? { x: r.x, y: r.y } : home()
        break
      }
      case 'reset':
        frame = 0
        filter = 'all'
        marks = []
        selected = null
        center = home()
        zoom = 1
        bright = 1.08
        map = labels = trails = true
        movie = false
        $('intensity').value = '108'
        notice = ''
        say('repeat')
        break
    }
    update()
  }
  function gesture() {
    if (speaking || isMuted() || help || s.reel) return
    speaking = true
    say(reel.num)
  }
  listen(root, 'pointerdown', (e) => {
    if (!e.target.closest('[data-key=listen],[data-key=audio],[data-key=back]')) gesture()
  })
  listen(root, 'click', (e) => {
    const b = e.target.closest('[data-key]')
    if (b) keyAction(b.dataset.key, b.dataset.arg)
  })
  listen($('intensity'), 'input', (e) => {
    bright = Number(e.target.value) / 100
  })
  listen(host, 'cancel', (e) => {
    e.preventDefault()
    if (help) keyAction(help === 'board' ? 'board' : 'help')
    else close()
  })
  listen(host, 'keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.target.tagName === 'INPUT' || e.repeat) return
    if (help) {
      if (help === 'board' && e.key.toLowerCase() === 'l') keyAction('board')
      return
    }
    const k = e.key
    if (k === 'Escape') return
    gesture()
    if (k === '?') return keyAction('help')
    if (k.toLowerCase() === 'l') return keyAction('board')
    if (k === ' ' && !briefing && !s.reel && e.target.tagName !== 'BUTTON') {
      e.preventDefault()
      keyAction('roll')
    }
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault()
      keyAction('frame', (frame + (k === 'ArrowLeft' ? 3 : 1)) % 4)
    }
    if (!s.reel && visible()[Number(k) - 1]) mark(visible()[Number(k) - 1].id)
    if (k === 'Enter' && !briefing && e.target === root) {
      e.preventDefault()
      if (s.reel) keyAction('go')
      else finish()
    }
  })
  listen(document, 'visibilitychange', () => {
    if (document.hidden) voice.stop()
  })
  root.tabIndex = -1
  root.focus({ preventScroll: true })
  if (s.reel) {
    marks = reel.answer.slice()
    selected = marks.at(-1)
    frame = reel.frame ?? 0
    summary()
  } else {
    update()
    if (navigator.userActivation?.isActive) gesture()
  }
  const detach = mountGlass($('glass'), view, mark)
  const clock = setInterval(() => {
    if (!document.hidden && !help && movie) setFrame((frame + 1) % 4)
  }, 2600)
  return () => {
    abort.abort()
    clearInterval(clock)
    detach()
    voice.stop()
  }
}
