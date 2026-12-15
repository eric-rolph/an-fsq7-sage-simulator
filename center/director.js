import { decorate, icon, reduce } from '../art.js'
import { Sound } from '../sound.js'
import { drawBuilding } from './building.js'
import { mountProof } from './proof.js'
import { mountPatch } from './patch.js'
import { mountRadar } from './radar.js'
import { mountComputer } from './computer.js'
import { suggest } from './chief.js'
import { programs, reelNumber } from './reels.js'
import { calls, incoming, helpers } from './model.js'
import {
  startWatch,
  advance,
  issue,
  project,
  timeAt,
  watches,
  eventAt,
  floors,
  activeReports,
  short,
  reserve,
  slot,
  flow,
  canCompare,
  nextFloor,
  choices,
  record,
} from './model.js'

const $ = (id) => document.getElementById(id)
const write = (id, t) => ($(id).textContent = t)
const fill = (id, t) => ($(id).innerHTML = t)
const pad = (n) => String(n).padStart(2, '0')
const ui = new Sound(),
  panel = $('sheet'),
  canvas = $('cut'),
  ctx = canvas.getContext('2d')
const saveKey = 'sage.center.1'
const phoneLayout = matchMedia('(max-width:615px)')
const text = {
  batch: 'Batch verified. Two extra computer units.',
  proof: 'Display discrepancy cleared by light pen.',
  patch: 'Circuit connected. Telephone work cleared.',
  relief: 'Relief team called in. Two extra work units.',
  provisional: 'Provisional report filed. One merit awarded.',
  mistake: 'Check failed. The crew must finish the work.',
}
const description = [
  'Operators compare the computer’s output with each exercise card. A disputed card adds two work units. Check it yourself with the light pen to save that time.',
  'Clerks sign finished reports in priority order. An on-time signature earns two merit. Late reports earn one. You can file a provisional copy once computing is complete.',
  'One half of the AN/FSQ-7 runs the queue. The other cools or checks the output. The duty computer supplies one unit beyond its crew capacity, except on transfer turns.',
  'Operators bring in each batch over the telephone network. Take a turn on the patchboard to clear the selected report’s telephone work yourself.',
]
let s = startWatch(),
  plan,
  focus = 0,
  selected = 101,
  serial = Date.now() >>> 0,
  cleanup = null,
  muted = false
let history = [],
  high = 0,
  volatile = false,
  locked = false
let atGlass = new URLSearchParams(location.search).get('desk') === 'radar'
const watch = () => watches[s.index]
const current = () => activeReports(s).find((r) => r.id === selected)
const acting = () => s.orders !== null
const chosen = (r) => s.priority === r.id
const chips = (n, max) =>
  Array.from({ length: max }, (_, j) => '<i class="' + (n > j ? 'lit' : '') + '"></i>').join('')
const button = (act, caption, value = '', disabled = false, cls = '') =>
  `<button class="${cls}" data-act="${act}" data-value="${value}" ${disabled ? 'disabled' : ''}>${caption}</button>`
const actions = (...items) => '<div class="actions">' + items.join('') + '</div>'
const title = (t) => '<h2 id="panelTitle">' + t + '</h2>'
const audio = () =>
  ui.sync({
    enabled: !muted,
    playing: !s.done && !panel.open,
    danger: Math.min(1, (Math.max(...s.heat) - 55) / 50),
  })
function runCommand(type, value) {
  if (type === 'run' && !s.done) s = advance(s)
  else if (
    type === 'upgrade' &&
    s.done &&
    record(s).passed &&
    s.index < watches.length - 1 &&
    Object.hasOwn(choices, value) &&
    !s.grants.includes(value)
  )
    s = startWatch(s.index + 1, [...s.grants, value], [...s.previous, record(s)])
  else if (type === 'retry') s = startWatch(s.index, s.grants, s.previous)
  else if (!issue(s, type, value)) return false
  return true
}
// Save the decisions rather than serializing mutable copies of every work order.
function restore() {
  try {
    const save = JSON.parse(localStorage.getItem(saveKey))
    if (!save) return
    muted = !!save.muted
    high = Number(save.high) || 0
    serial = Number(save.serial) >>> 0
    for (const [type, value] of save.history) {
      if (!runCommand(type, value)) break
      history.push([type, value])
    }
    selected = activeReports(s)[0]?.id
  } catch {
    volatile = true
  }
}
function save() {
  try {
    localStorage.setItem(saveKey, JSON.stringify({ history, high, muted, serial }))
  } catch {
    volatile = true
  }
}
function apply(type, value) {
  if (!runCommand(type, value)) return
  history.push([type, value])
  if (type === 'run' || type === 'upgrade' || type === 'retry') {
    selected = activeReports(s)[0]?.id
    focus = nextFloor(current() || { work: [] }) ?? 0
  }
  if (s.done) high = Math.max(high, s.previous.reduce((sum, w) => sum + w.score, 0) + s.score)
  save()
  render()
}
function overlay(body, mode = '') {
  panel.className = mode
  panel.innerHTML =
    '<button class="close" aria-label="Close" data-act="close">' + icon('close') + '</button>' + body
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
  audio()
}
function dismiss() {
  cleanup?.()
  cleanup = null
  panel.close()
  panel.className = ''
  audio()
}
function enterDesk(mode) {
  if (panel.open) dismiss()
  panel.className = mode
  panel.innerHTML = '<div></div>'
  panel.showModal()
  audio()
  return panel.firstElementChild
}
function leaveDesk() {
  atGlass = false
  window.history.replaceState(null, '', location.pathname)
  dismiss()
}
function showRadar() {
  if (s.done) return debrief()
  atGlass = true
  window.history.replaceState(null, '', location.pathname + '?desk=radar')
  cleanup = mountRadar(enterDesk('radar'), {
    s,
    seed: serial,
    apply,
    cue: (name) => {
      ui.unlock()
      ui.cue(name)
    },
    close: leaveDesk,
    toggle: () => command('sound'),
    isMuted: () => muted,
    run: (proposal) => {
      if (locked || !s.reel) return
      dismiss()
      apply('staffing', proposal)
      advanceTurn()
    },
  })
}
function showComputer() {
  if (s.done) return debrief()
  const r = current() || s.reports[0]
  const practice = acting() || !current()
  cleanup = mountComputer(
    enterDesk('task'),
    {
      seed: serial,
      order: r,
      watch: s.index,
      turn: s.turn,
      duty: s.duty,
      heat: s.heat[slot(s.duty)],
      practice,
      cue: (name) => {
        ui.unlock()
        ui.cue(name)
      },
      onFile: (success) => apply(success ? 'batch' : 'mistake', r.id),
    },
    leaveDesk,
  )
}
function chief() {
  const { proposal, trial } = suggest(s)
  overlay(
    '<label>Staffing desk · ' +
      timeAt(s) +
      '</label>' +
      title('Crew chief') +
      '<p>One proposal for this turn. Your priorities and director action stay yours.</p>' +
      floors
        .map(
          (f, i) =>
            '<div class="ticket"><span>' +
            f +
            '</span><b>' +
            s.crew[i] +
            ' → ' +
            proposal.crew[i] +
            '</b></div>',
        )
        .join('') +
      '<p>Duty ' +
      proposal.duty +
      (proposal.compare ? ' with comparison' : '') +
      '. Expected signatures ' +
      trial.signed.length +
      '. Late ' +
      trial.late.length +
      '. Merit +' +
      trial.gain +
      '.</p>' +
      actions(
        button('acceptCrew', 'Apply assignments', '', false, 'primary'),
        button('close', 'Keep my plan', '', false, 'secondary'),
      ),
  )
}
function showTask(type) {
  const r = current()
  if (!r || acting()) return
  const mount = type === 'proof' ? mountProof : mountPatch
  panel.className = 'task'
  panel.innerHTML = '<div></div>'
  panel.showModal()
  audio()
  cleanup = mount(panel.firstElementChild, serial + r.id * 101 + s.turn * 73, (success) => {
    dismiss()
    if (success === null) return
    ui.cue(success ? 'arrival' : 'lost')
    apply(success ? type : 'mistake', r.id)
  })
}
function setMessage(origin, message) {
  write('origin', origin)
  write('message', message)
}
function brief() {
  const hazard = eventAt(s),
    r = current()
  const count = reserve(s)
  if (s.done) return setMessage('Watch ended', 'See the signed reports and decide the fate of this crew.')
  if (s.orders)
    return setMessage('Director action used', text[s.orders.type] + ' Adjust staffing or run the turn.')
  if (s.reel)
    return setMessage(
      'Brief filed',
      {
        class: 'The board frees two Display units.',
        archive:
          'The log frees one Command unit' +
          (s.turn === watch().turns ? '.' : ' now and one Computer unit next turn.'),
        retake: 'The correction frees one Display unit.',
      }[s.reel] + ' Your director action is still available.',
    )
  if (s.index === 0 && s.turn === 1 && plan.late.length && r?.id === 101)
    return setMessage(
      'First order · Opening brief',
      'Open Radar to brief command, check the display card by hand or put three people on Display.',
    )
  if (hazard.name) return setMessage(hazard.name, hazard.note)
  if (s.call)
    return setMessage(
      incoming(s).name,
      short[incoming(s).cost] +
        ' lends one unit now. ' +
        short[incoming(s).reward] +
        ' gains one on each of the next two turns.',
    )
  if (s.heat[slot(s.duty)] >= 80)
    return setMessage(
      'Computer room · Heat warning',
      'Capacity is limited. Transfer duty to the cooler half, then let the hot machine rest.',
    )
  if (count > 0)
    return setMessage(
      'Relief desk',
      'Assign ' +
        count +
        ' available ' +
        (count === 1 ? 'operator' : 'operators') +
        ' with the + keys. A red work count shows where help is needed.',
    )
  if (plan.late.length) {
    const job = plan.s.reports.find((j) => j.id === plan.late[0].id)
    return setMessage(
      'Deadline at risk',
      job.name +
        ' will stall at ' +
        short[nextFloor(job)] +
        '. Shift staff, call relief or change the queue order.',
    )
  }
  if (r?.flag && r.work[2] && canCompare(s) && !s.compare)
    return setMessage(
      'Computer room',
      'Compare mode will check a disputed batch when computing finishes. Both halves will gain heat.',
    )
  if (incoming(s))
    return setMessage(
      incoming(s).from,
      'You have a call. Answer it to trade a little capacity now for help on the next two turns.',
    )
  if (helpers(s).length)
    return setMessage(
      'Reinforcements',
      helpers(s)[0].reply + ' One extra unit at ' + short[helpers(s)[0].reward] + '.',
    )
  const last = s.log.at(-1)
  if (last?.signed.length)
    return setMessage(
      'Command post · Signed ' + last.signed.length,
      last.signed.join(' / ') +
        '. ' +
        (plan.gain ? 'Ready for the next run.' : 'Review the next workload before you proceed.'),
    )
  setMessage('Shift director', watch().brief)
}
function floorRows() {
  const count = reserve(s)
  const call = incoming(s)
  $('phone').hidden = !call
  if (call) fill('phone', icon('headset') + (s.call ? 'Agreed · Review' : 'Incoming call'))
  $('perks').hidden = !s.grants.length
  if (s.grants.length) write('perks', s.grants.map((k) => choices[k].name).join(' + '))
  fill('spares', '<span class="pips">' + chips(count, 4) + '</span>' + count + ' available ' + icon('help'))
  fill(
    'floors',
    floors
      .map((room, f) => {
        const q = plan.queues[f],
          cap = plan.cap[f]
        const state = q > cap ? 'over' : q > 0 ? 'ok' : 'idle'
        return `<section class="level ${state} ${f === focus ? 'picked' : ''}">
      <button class="room-name" data-act="floor" data-value="${f}"><small>0${4 - f}</small>${room}</button>
      <div class="load"><span>${q} work</span><span>${cap} capacity</span></div>
      <div class="stepper">
        <button data-act="remove" data-value="${f}" aria-label="Release operator from ${room}" ${s.crew[f] <= 1 ? 'disabled' : ''}>−</button>
        <strong>${s.crew[f]} <span>staff</span></strong>
        <button data-act="add" data-value="${f}" aria-label="Assign operator to ${room}" ${s.crew[f] === 4 || !count ? 'disabled' : ''}>+</button>
      </div></section>`
      })
      .join(''),
  )
}
function machines() {
  for (const [i, id] of ['A', 'B'].entries()) {
    const b = $('bank' + id),
      active = s.duty === id
    const reserved = eventAt(s).lock === id
    b.disabled = reserved
    b.setAttribute('aria-pressed', active)
    b.title =
      'Computer ' +
      id +
      ' · Heat now and after this turn. ' +
      (reserved ? 'Reserved' : active ? 'Selected for duty' : 'Select to transfer duty here')
    const name = reserved
      ? 'Booked'
      : active
        ? s.active === id
          ? 'Duty'
          : 'Transfer'
        : s.compare
          ? 'Checking'
          : 'Standby'
    const heat = plan.s.heat[i]
    b.innerHTML = `<span class="bank-id">${id}</span><span class="bank-data"><span>${name} <small>${s.heat[i]} → ${heat}°</small></span><i class="thermometer ${heat >= 80 ? 'hot' : ''}" style="--heat:${heat}%"></i></span>`
  }
  $('mirror').setAttribute('aria-pressed', s.compare)
  $('mirror').disabled = !canCompare(s)
  fill(
    'mirror',
    '<span class="lamp"></span>Compare <small>' +
      (canCompare(s) ? (s.compare ? 'On' : 'Off') : 'Locked') +
      '</small>',
  )
}
function ticket(r) {
  const future = plan.s.reports.find((x) => x.id === r.id)
  const dest = nextFloor(future)
  const deadline = r.due < s.turn ? 'Late' : r.due === s.turn ? 'Due now' : timeAt(s, r.due + 1)
  const result = future.result ? '+' + future.result.credit + ' if run' : 'Wait at ' + short[dest]
  const risk = !future.result && r.due <= s.turn
  return `<button class="job ${risk ? 'risk' : ''}" aria-pressed="${r.id === selected}" data-act="select" data-value="${r.id}">
    <span class="seq">${chosen(r) ? '↑' : r.id}</span>
    <span>${r.name}${r.flag ? ' <b>◆</b>' : ''}<small>${short[nextFloor(r)]} → ${result}</small></span><em>${deadline}</em></button>`
}
function desk() {
  const r = current()
  const list = activeReports(s)
  const recent = s.log.at(-1)
  $('receipt').hidden = !recent
  if (recent) {
    const pts = recent.score - (s.log.at(-2)?.score || 0)
    fill(
      'receipt',
      '<span>' +
        timeAt(s, recent.turn + 1) +
        ' · ' +
        recent.signed.length +
        ' signed' +
        (recent.orders?.type === 'provisional' ? ' · 1 filed' : '') +
        '</span><b>+' +
        pts +
        ' merit</b>',
    )
  }
  const prev = $('queue').scrollTop
  fill('queue', list.length ? list.map(ticket).join('') : '<p class="quiet">All current reports filed.</p>')
  $('queue').scrollTop = prev
  const next = s.reports.filter((x) => x.at === s.turn + 1)
  const nextEvent = eventAt(s, s.turn + 1)
  fill(
    'arrivals',
    '<b>Next</b> ' +
      (next.map((j) => j.name).join(' / ') || 'End of watch') +
      (nextEvent.name ? ' · ' + nextEvent.name : ''),
  )
  if (!r) {
    fill('detail', '<h3>Clear desk</h3><p>Advance the clock to receive the next order.</p>')
    return
  }
  const trail = flow
    .map((f) => {
      const n = r.work[f] + (f === 0 && r.flag ? 2 - (r.review || 0) : 0)
      return (
        '<span class="' +
        (!n ? 'complete' : '') +
        '">' +
        short[f] +
        '<strong>' +
        (n || '✓') +
        '</strong></span>'
      )
    })
    .join('')
  const buttons = []
  if (r.flag) buttons.push(button('proof', 'Light pen', r.id, acting(), 'check'))
  if (r.work[3]) buttons.push(button('patch', 'Patch line', r.id, acting(), 'check'))
  if (!r.work[3] && !r.work[2]) buttons.push(button('provisional', 'Provisional +1', r.id, acting()))
  if (!buttons.length) buttons.push(button('floor', 'Computer desk', 2))
  fill(
    'detail',
    `<div class="folio"><label>Order ${r.id} · Due ${timeAt(s, r.due + 1)}</label>
    ${button('priority', list[0] === r ? 'First in line' : 'Move first', r.id, list[0] === r)}</div>
    <h3>${r.name}</h3><p>${r.story}</p>
    <div class="journey">${trail}</div>
    <p class="note">${explain(r)}</p>
    <div class="jobActions">${buttons.join('')}</div>`,
  )
}
function explain(r) {
  if (s.orders) return 'Director action spent. Staffing and computer controls are still open.'
  if (r.flag && !r.work[3] && !r.work[2])
    return (
      '◆ Light pen saves ' +
      (r.review ? '1 display unit' : '2 display units') +
      '. Provisional settles for 1 point. Either uses your action.'
    )
  if (r.flag)
    return (
      '◆ Disputed. A light pen check saves ' +
      (r.review ? '1 display unit' : '2 display units') +
      '. One director action.'
    )
  if (r.work[3])
    return 'Patch the call yourself to clear ' + r.work[3] + ' telephone work. One director action.'
  if (r.work[2]) return 'Choose a computer below the building, or open the room to call in relief.'
  if (r.due < s.turn)
    return 'Already late. A provisional filing clears it now for the same one merit and uses your director action.'
  return 'Spend one director action to file for one merit, or let the crew earn two by finishing on time.'
}
function render() {
  plan = project(s)
  if (!current()) selected = activeReports(s)[0]?.id
  write('number', 'Watch ' + pad(s.index + 1) + ' / 03')
  write('name', watch().name)
  write('period', 'Turn ' + Math.min(s.turn, watch().turns) + ' / ' + watch().turns)
  write('time', timeAt(s))
  write('score', s.score + ' / ' + watch().goal)
  $('radarKey').classList.toggle('accepted', Boolean(s.reel))
  $('score').classList.toggle('earned', s.score >= watch().goal)
  fill('sound', icon(muted ? 'mute' : 'speaker'))
  $('sound').setAttribute('aria-label', muted ? 'Enable audio' : 'Mute')
  floorRows()
  machines()
  desk()
  brief()
  const r = current()
  $('quick').hidden = acting() || !(r?.flag || r?.work[3])
  write('quick', r?.flag ? 'Light pen' : 'Patch line')
  const n = plan.late.length
  fill(
    'predict',
    '<span>Forecast ' +
      icon('help') +
      '</span><strong>+' +
      plan.gain +
      ' merit' +
      (n ? ' · ' + n + ' late' : '') +
      '</strong>',
  )
  $('predict').classList.toggle('bad', !!n)
  fill('run', (s.done ? 'Report' : s.turn === watch().turns ? 'End watch' : 'Run 15 min') + icon('arrow'))
  audio()
}
function floorDetail(f) {
  focus = f
  floorRows()
  const q = plan.queues[f],
    c = plan.cap[f]
  const names = activeReports(s)
    .filter((j) => j.work[f] || (j.flag && f === 0))
    .map((j) => j.name)
  overlay(
    `<label>Floor 0${4 - f} · ${s.crew[f]} staff</label>` +
      title(floors[f]) +
      `<p>${description[f]}</p><p><b>${q} work this turn · ${c} capacity</b></p>
    <p>${names.length ? 'Open orders — ' + names.join(', ') + '.' : 'No orders need this room.'} Earlier floors can hold up work.</p>
    <p>Call relief to add two units here for this turn. This uses your director action. ${s.relief} ${s.relief === 1 ? 'call' : 'calls'} left.</p>` +
      actions(
        button('relief', 'Call relief · +2', f, acting() || !s.relief, 'primary'),
        f === 0 ? button('radar', 'Open radar console', '', false, 'secondary') : '',
        f === 2 ? button('program', 'Open computer desk', '', false, 'secondary') : '',
        f === 2 ? button('computer', 'Duplex instructions', '', '', 'secondary') : '',
        button('close', 'Back to center', '', false, 'secondary'),
      ),
  )
}
function callDesk() {
  const job = incoming(s)
  if (!job) return
  overlay(
    '<label>' +
      job.from +
      '</label>' +
      title(job.name) +
      '<p>“' +
      job.ask +
      '”</p>' +
      '<p>Give up <b>one ' +
      short[job.cost] +
      ' unit now</b> to gain one extra ' +
      short[job.reward] +
      ' unit in each of the next two turns.</p>' +
      '<p class="fine">No director action needed. You can change your answer until you run this turn.</p>' +
      actions(
        button(s.call ? 'close' : 'call', s.call ? 'Keep agreement' : 'Accept offer', '', false, 'primary'),
        button(
          s.call ? 'call' : 'close',
          s.call ? 'Cancel agreement' : 'Keep current plan',
          '',
          false,
          'secondary',
        ),
      ),
  )
}
function forecast() {
  const { s: future, queues, cap } = plan
  overlay(
    '<label>Projection · ' +
      timeAt(s, s.turn + 1) +
      '</label>' +
      title('Next 15 minutes') +
      flow
        .map(
          (f) =>
            `<div class="ticket"><span>${short[f]}</span><b class="${queues[f] > cap[f] ? 'lost' : ''}">${queues[f]} work / ${cap[f]} capacity</b></div>`,
        )
        .join('') +
      '<p>After the run</p>' +
      activeReports(s)
        .map((r) => {
          const j = future.reports.find((x) => x.id === r.id)
          return (
            '<div class="ticket"><span>' +
            j.name +
            '</span><b>' +
            (j.result ? '+' + j.result.credit + ' ' + j.result.status : 'Waiting at ' + short[nextFloor(j)]) +
            '</b></div>'
          )
        })
        .join('') +
      `<p>Merit will reach <b>${future.score} of ${watch().goal}</b>. Work moves through each floor in priority order. Red counts show where more work arrives than the floor can handle.</p>` +
      actions(button('close', 'Back to plan', '', false, 'primary')),
  )
}
function log() {
  const events = s.log.toReversed().map(
    (
      r,
    ) => `<section class="entry"><label>${timeAt(s, r.turn + 1)} · Computer ${r.active} · ${r.score} merit</label>
    ${r.reel ? '<p>Brief · ' + programs[reelNumber({ ...s, turn: r.turn }) - 1][1] + ' · ' + { class: 'Board', archive: 'Log', retake: 'Correction' }[r.reel] + (r.clarified ? ' · Dispute resolved' : r.rang ? ' · Callback' : '') + '</p>' : ''}
    ${r.call ? '<p>Agreed to “' + calls[s.index][r.turn].name + '”. Extra help at ' + short[calls[s.index][r.turn].reward] + ' for the following two turns.</p>' : ''}
    <p>${r.orders ? text[r.orders.type] + ' ' : ''}${r.verified.length ? 'Duplex checked ' + r.verified.join(', ') + '. ' : ''}${r.checked.length ? 'Operators checked ' + r.checked.join(', ') + '. ' : ''}${r.signed.length ? 'Signed ' + r.signed.join(', ') + '.' : 'No signatures.'} ${r.late.length ? 'Missed deadline — ' + r.late.join(', ') + '.' : ''}</p></section>`,
  )
  overlay(
    '<label>DC–02 · Boston</label>' +
      title('Watch log') +
      '<p>' +
      watch().brief +
      '</p>' +
      (s.grants.length
        ? '<p><b>Improvements</b> ' + s.grants.map((g) => choices[g].name).join(', ') + '</p>'
        : '') +
      (events.join('') || '<p>When the first reports come in, the clerk will record them here.</p>') +
      actions(button('close', 'Close log', '', false, 'secondary')),
  )
}
function handbook(which) {
  const pages = {
    manual: [
      'Field guide',
      `<p><b>Earn ${watch().goal} merit in ${watch().turns} turns.</b> Each turn is 15 minutes. A signed report earns two points on time, one if late or provisional. Unfinished work earns nothing.</p>
    <p><b>At the console (R)</b> you control the situation board for Exercise North Star. Open the requested flight file, weigh conflicting statements and brief command. Two callbacks each watch can settle disputes. A clean brief earns one merit and a resolved dispute adds one more. The crew chief can run the floors for you.</p>
    <p><b>At the computer (C)</b> you can step through a small program. A verified batch can add two Computer units this turn, subject to heat. Testing is free. Filing costs your director action.</p>
    <p><b>1. Read the queue.</b> Each report passes from Telephone to Computer, then Display and Command. Its card shows the work remaining at each floor. Select an order and choose Move first to change the order for this turn.</p>
    <p><b>2. Move the crew.</b> Release an operator with − and assign them with +. Red numbers mean work will wait. Your changes update the forecast immediately.</p>
    <p><b>3. Take one director action.</b> Check a disputed card with the light pen, patch a call, open a room to call relief or file early for one point. You can also leave it to the crew.</p>
    <p><b>4. Watch the heat.</b> Alternate computers to give them time to cool. Compare uses both to verify disputed work that finishes computing this turn.</p>
    <p>Answer incoming calls to trade some capacity for help on later turns. Click Forecast to see the outcome. Only Run 15 min advances time.</p>`,
    ],
    computer: [
      'Duplex operation',
      `<p>Choose <b>A</b> or <b>B</b> for duty. The number beside each is current heat → heat after this turn. Duty capacity is staff plus one. A transfer costs the extra unit for one turn.</p>
      <p>Each computing unit generates 12 heat plus 4 on a busy turn. At 80 the computer handles only one unit next turn. At 100 it must rest. The standby half normally loses 30 heat.</p>
      <p><b>Compare</b> uses the standby half to check disputed cards when they finish computing. It heats both halves. Cards already upstairs need a light pen or two extra display units.</p>
      <p>These figures are fictional game rules.</p>`,
    ],
    staff: [
      'Staffing',
      `<p>The center has ${s.total} operators. Keep at least one on each floor. To move someone, press <b>−</b> on their old floor, then <b>+</b> at their new desk.</p>
      <p>Each person supplies one unit of capacity. The count beside a floor shows how much work will reach it this turn. The computer also has a duty bonus.</p>
      <p>Click a room in the cutaway to call relief. The team adds two units for this turn and can come twice per watch. Earning three stars grants an extra call next watch.</p>`,
    ],
    history: [
      'The real SAGE',
      `<p>SAGE was a North American air defense network. A direction center brought crews and a duplex AN/FSQ-7 computer together to maintain a shared picture of the airspace.</p>
      <p>Exercise North Star and its personnel are fictional. Display styling draws on period hardware. The labels, flights, replay controls, decisions, staffing, timing and heat are game abstractions. The computer desk runs a small subset of this project’s teaching simulator.</p>
      <p>Explore <a href="https://www.computerhistory.org/revolution/story/122" target="_blank" rel="noopener">the Computer History Museum’s floor model</a>, <a href="https://www.computerhistory.org/revolution/real-time-computing/6/120/506" target="_blank" rel="noopener">a console photograph</a>, <a href="https://www.ibm.com/history/sage" target="_blank" rel="noopener">IBM’s history of SAGE</a> and <a href="https://www.ll.mit.edu/about/history/sage-semi-automatic-ground-environment-air-defense-system" target="_blank" rel="noopener">MIT Lincoln Laboratory’s archive</a>.</p>`,
    ],
  }
  const [heading, body] = pages[which]
  overlay(
    '<label>Operator reference</label>' +
      title(heading) +
      body +
      actions(
        button('close', 'Return to watch', '', false, 'primary'),
        which === 'manual'
          ? button('history', 'Historical notes', '', false, 'secondary')
          : button('manual', 'Field guide', '', false, 'secondary'),
      ),
  )
}
function menu() {
  overlay(
    '<label>SAGE · Direction Center</label>' +
      title(watch().name) +
      '<p>' +
      watch().brief +
      '</p><p class="fine">' +
      (volatile
        ? 'Browser storage unavailable. Progress lasts this session.'
        : 'Auto-saved on this device.') +
      ' Best career score ' +
      high +
      '.</p>' +
      actions(
        button('close', 'Resume', '', false, 'primary'),
        button('manual', 'Field guide', '', false, 'secondary'),
        button('log', 'Watch log', '', false, 'secondary'),
        button('confirm', 'Restart watch', 'retry', false, 'secondary'),
        button('confirm', 'New career', 'new', false, 'secondary'),
        '<a class="secondary" href="../">Main menu</a>',
      ),
  )
}
function debrief() {
  const result = record(s),
    last = s.index === watches.length - 1
  const career = s.previous.reduce((n, x) => n + x.score, s.score)
  const total = (key) => s.previous.concat(result).reduce((sum, w) => sum + w[key], 0)
  const perfect = total('first') === 23 && total('resolved') === 6
  const trouble = s.log.find((x) => x.late.length)
  const lesson = trouble
    ? 'At ' +
      timeAt(s, trouble.turn + 1) +
      ' the crew missed ' +
      trouble.late.join(' and ') +
      '. Try moving that work first or calling in relief.'
    : 'All deadlines met. The next watch will inherit your improvements.'
  const rows = s.reports
    .map(
      (r) =>
        `<div class="ticket"><span>${r.name}</span><b class="${r.result.credit < 2 ? 'lost' : ''}">${r.result.status} +${r.result.credit}</b></div>`,
    )
    .join('')
  const verdict = result.passed ? (last ? 'Center certified' : 'Watch passed') : 'Watch incomplete'
  const bonuses = Object.entries(choices)
    .filter(([id]) => !s.grants.includes(id))
    .map(([id, item]) =>
      button(
        'upgrade',
        '<strong>' + item.name + '</strong><small>' + item.text + '</small>',
        id,
        false,
        'grant',
      ),
    )
    .join('')
  overlay(
    '<label>' +
      watch().name +
      ' · ' +
      career +
      ' career merit</label>' +
      title(verdict) +
      (result.reels
        ? '<p><b>' +
          '★'.repeat(result.stars) +
          '☆'.repeat(3 - result.stars) +
          ' &nbsp; ' +
          (result.stars === 3
            ? last
              ? 'Distinguished watch'
              : 'Distinguished watch · Extra relief next watch'
            : result.stars === 2
              ? 'Resolve two disputes for three stars'
              : result.stars === 1
                ? 'File ' + result.needed + ' clean briefs for two stars'
                : 'Reach the merit target for one star') +
          '</b></p>'
        : '') +
      (result.reels || result.programs
        ? '<p>' +
          result.reels +
          ' briefs filed · ' +
          result.first +
          ' first pass · ' +
          result.resolved +
          ' disputes resolved · ' +
          result.programs +
          ' programs verified</p>'
        : '') +
      '<p><b>' +
      s.score +
      ' merit · ' +
      watch().goal +
      ' required</b></p><p>' +
      (result.passed ? watch().ending : lesson) +
      '</p>' +
      (last && result.passed
        ? '<p>Across three watches your crew signed ' +
          [...s.previous, result].reduce((n, r) => n + r.signed, 0) +
          ' reports on time.</p>' +
          (total('reels')
            ? '<p><b>' +
              (perfect ? 'North Star · Distinguished watch' : 'North Star · Watch record') +
              '</b><br>' +
              total('first') +
              ' / 23 clean briefs · ' +
              total('resolved') +
              ' / 6 disputes resolved</p>'
            : '')
        : '') +
      '<details><summary>Signed orders and delays</summary>' +
      rows +
      '</details>' +
      (result.passed && !last
        ? '<p><b>Choose a permanent improvement to start the next watch</b></p>' + bonuses
        : '') +
      actions(
        button('retry', 'Replay watch', '', false, result.passed ? 'secondary' : 'primary'),
        last && result.passed ? button('new', 'New career', '', false, 'secondary') : '',
        '<a class="secondary" href="../">Main menu</a>',
      ),
    'report',
  )
  panel.querySelector('.close').remove()
}
function advanceTurn() {
  if (s.done) return debrief()
  if (locked) return
  const late = plan.late.length
  ui.cue('route')
  apply('run')
  locked = true
  $('run').disabled = true
  if (!reduce.matches)
    $('cut').animate([{ filter: 'brightness(1.36)' }, { filter: 'none' }], { duration: 420 })
  setTimeout(() => {
    locked = false
    $('run').disabled = false
    if (s.done) {
      ui.cue(record(s).passed ? 'win' : 'fail')
      debrief()
    } else {
      ui.cue(late ? 'warning' : s.log.at(-1).signed.length ? 'arrival' : 'radio')
      if (atGlass) showRadar()
    }
  }, 360)
}
function command(act, arg) {
  const n = Number(arg)
  if (act === 'sound') {
    muted = !muted
    save()
    render()
    return
  }
  if (act === 'close') return dismiss()
  if (act === 'radar') return showRadar()
  if (act === 'program') return showComputer()
  if (act === 'chief') return chief()
  if (act === 'acceptCrew') {
    dismiss()
    apply('staffing', suggest(s).proposal)
    return
  }
  if (act === 'run') return advanceTurn()
  if (['manual', 'staff', 'computer', 'history'].includes(act)) return handbook(act)
  if (act === 'log') return log()
  if (act === 'menu') return menu()
  if (act === 'forecast') return forecast()
  if (act === 'callDesk') return callDesk()
  if (act === 'call') {
    dismiss()
    apply(act)
    return
  }
  if (act === 'floor') return floorDetail(n)
  if (act === 'select') {
    selected = n
    focus = nextFloor(current())
    render()
    if (phoneLayout.matches) $('detail').scrollIntoView({ block: 'nearest' })
    return
  }
  if (act === 'confirm') {
    overlay(
      '<label>Confirm reset</label>' +
        title(arg === 'new' ? 'Start over?' : 'Restart watch?') +
        '<p>' +
        (arg === 'new'
          ? 'Your current watches and improvements will be cleared.'
          : 'This watch will start again with the same improvements.') +
        ' Your personal best stays.</p>' +
        actions(
          button(arg, 'Confirm', '', false, 'primary'),
          button('close', 'Cancel', '', false, 'secondary'),
        ),
    )
    return
  }
  if (act === 'new') {
    dismiss()
    history = []
    s = startWatch()
    serial = Date.now() >>> 0
    focus = 0
    selected = 101
    save()
    render()
    if (atGlass) showRadar()
    return
  }
  if (act === 'retry' || act === 'upgrade') {
    dismiss()
    if (act === 'retry') while (history.length && history.at(-1)[0] !== 'upgrade') history.pop()
    apply(act, arg)
    ui.cue('start')
    if (atGlass) showRadar()
    return
  }
  if (act === 'quick') return showTask(current()?.flag ? 'proof' : 'patch')
  if (act === 'patch' || act === 'proof') return showTask(act)
  if (act === 'provisional') {
    overlay(
      '<label>Command post</label>' +
        title('File provisional?') +
        '<p>' +
        current().name +
        ' will earn one merit now. It leaves the queue and cannot earn the second point. This uses your director action.</p>' +
        actions(
          button('file', 'File for +1', n, false, 'primary'),
          button('close', 'Back', '', false, 'secondary'),
        ),
    )
    return
  }
  if (act === 'file') {
    dismiss()
    apply('provisional', n)
    return
  }
  if (act === 'relief') dismiss()
  if (act === 'add' || act === 'remove') focus = n
  apply(act, act === 'duty' ? arg : n)
  if (act === 'priority') $('queue').scrollTo(0, 0)
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-cell],[data-jack]')) ui.cue('select')
  const b = e.target.closest('button[data-act]')
  if (!b || b.disabled || locked) return
  ui.unlock()
  const { act, value } = b.dataset
  if (act !== 'sound') ui.cue('click')
  command(act, value)
  if (!panel.open && !b.isConnected && !e.detail) {
    document
      .querySelector('[data-act="' + act + '"][data-value="' + value + '"]')
      ?.focus({ preventScroll: true })
  }
})
panel.addEventListener('cancel', (e) => {
  if (cleanup) return
  e.preventDefault()
  if (!panel.classList.contains('report')) dismiss()
})
document.addEventListener('keydown', (e) => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || panel.open || locked) return
  if (e.key === '?') handbook('manual')
  if (e.key.toLowerCase() === 'r') showRadar()
  if (e.key.toLowerCase() === 'c') showComputer()
  if (e.key === 'Escape') menu()
  if (e.key === ' ' && !e.target.closest('button')) {
    e.preventDefault()
    ui.unlock()
    advanceTurn()
  }
})
let frameTime = -100
function paint(now) {
  if (!panel.open && now - frameTime > (reduce.matches ? 140 : 1000 / 28)) {
    frameTime = now
    ctx.setTransform(canvas.width / 1000, 0, 0, canvas.height / 640, 0, 0)
    drawBuilding(
      ctx,
      {
        crew: s.crew,
        heat: s.heat,
        active: s.duty,
        queues: plan.queues,
        selected: focus,
        compact: phoneLayout.matches,
      },
      now / 1000,
      reduce.matches,
    )
  }
  requestAnimationFrame(paint)
}
restore()
decorate()
fill(
  'floorKeys',
  floors
    .map(
      (r, f) =>
        `<button aria-label="Open ${r}" data-act="floor" data-value="${f}" title="${r} · Inspect floor or call relief"></button>`,
    )
    .join(''),
)
render()
paint(0)
const read = new URLSearchParams(location.search).get('read')
if (read === 'history' || read === 'manual') {
  window.history.replaceState(null, '', location.pathname)
  handbook(read)
} else if (s.done) debrief()
else if (atGlass) showRadar()
else if (new URLSearchParams(location.search).get('desk') === 'computer') showComputer()
