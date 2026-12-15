import { drawBuilding } from './building.js'
import { clock } from './dispatches.js'
import { length as duration, press as currentEdition, upgrades } from './live-model.js'
import { plantAction, plantReadout, tickPlant } from './plant.js'

const rooms = ['Display', 'Command', 'Computer', 'Telephone']
const tasks = ['Light pen', 'Sign off', 'Program', 'Patch']
const pad = (n) => String(n).padStart(2, '0')
const disabled = (off) => (off ? 'disabled' : '')
const lamps = (count, lit, walking = 0) =>
  Array.from(
    { length: count },
    (_, i) => '<i class="' + (i < lit - walking ? 'lf-on' : i < lit ? 'lf-walk' : '') + '"></i>',
  ).join('')

// Forecast only filed work. Run a copy through the same rules so the estimate
// includes transfer time, cooling pauses and waits for space on the drum.
export function forecast(plant, seconds, rush) {
  const copy = structuredClone(plant)
  if (rush !== undefined) plantAction(copy, 'rush', rush)
  const finish = new Map()
  for (let t = 1; t <= seconds && copy.jobs.some((job) => !job.done); t++) {
    for (const id of tickPlant(copy)) finish.set(id, t)
    if (finish.has(rush)) break
  }
  return finish
}

function queue(s, active) {
  const p = s.plant
  const jobs = p.jobs.filter((j) => !j.done)
  const signed = p.jobs.length - jobs.length
  const seconds = duration - s.time
  const times = forecast(p, seconds)
  const edition = currentEdition(s)
  jobs.sort((a, b) => Number(b.id === p.rush) - Number(a.id === p.rush))
  const lines = jobs.map((job) => {
    const call = s.calls.find((c) => c.id === job.id)
    const due = call.limit - s.time
    const eta = times.get(job.id)
    const inPrint = edition?.ids.includes(job.id)
    const channel = job.direct ? 'Direct line' : 'Q-7'
    const note = p.setup
      ? channel +
        ' · ' +
        (call.reel < s.reel ? 'Archiving' : 'Photo in ' + ((call.reel + 1) * 80 - s.time) + 's')
      : job.weight + ' ' + (job.weight === 1 ? 'sheet' : 'sheets')
    const slack = inPrint && eta ? edition.due - s.time - eta : null
    const priority = p.rush === job.id
    const expedited = !priority && jobs.length > 1 ? forecast(p, seconds, job.id).get(job.id) : null
    const saving =
      expedited && (!eta || expedited < eta)
        ? eta
          ? '−' + (eta - expedited) + 's'
          : 'In ' + expedited + 's'
        : ''
    return `<li class="${priority ? 'lf-first' : ''}">
      <div>
        <strong><small>${pad(job.id)}</small> ${call.title}</strong>
        <div class="lf-location">${rooms[job.floor]} · ${note}</div>
        <div class="lf-eta ${!eta || eta > due ? 'lf-late' : ''}">
          ${eta ? (p.setup ? 'Post in ' : 'Sign in ') + eta + 's' : 'Past watch end'} · ${due < 0 ? -due + 's overdue' : 'Due in ' + due + 's'}
        </div>
        ${
          inPrint
            ? `<div class="lf-eta lf-press ${slack === null || slack < 0 ? 'lf-late' : ''}">
          Press · ${slack === null ? 'Too late' : slack < 0 ? -slack + 's late' : slack + 's spare'}
        </div>`
            : ''
        }
      </div>
      <button type="button" data-floor="rush" data-arg="${job.id}" aria-pressed="${priority}"
        aria-label="${priority ? 'Rushed' : 'Rush'} file ${job.id} ${saving}" ${disabled(!active || priority || jobs.length < 2)}>
        ${priority ? 'Rushed' : 'Rush'}${saving ? '<small>' + saving + '</small>' : ''}
      </button>
    </li>`
  })
  const waiting = s.calls.find((c) => c.filed === null && c.at <= s.time && (!p.setup || c.reel === s.reel))
  const last = s.calls.filter((c) => c.signed != null).sort((a, b) => b.signed - a.signed)[0]
  const empty = p.setup
    ? `<div class="lf-empty"><strong>No changes in transit</strong>
    ${waiting ? 'Use the light pen on the glass to send the next change.' : 'The wall is up to date.'}
    <div><strong>${p.setup.task}</strong>${p.setup.left ? 'Keep ' + p.setup.needed + ' at ' + rooms[p.setup.floor] + ' for ' + p.setup.left + ' more seconds.' : 'Projection ready. You can move your spare operators.'}</div></div>`
    : `<div class="lf-empty"><strong>No papers waiting</strong>
    ${waiting ? 'File “' + waiting.title + '” on the glass to start work.' : 'New reports enter here when you file them on the glass.'}
    ${
      last
        ? `<div><strong>Last signature</strong>${last.title} · ${clock(s.level, last.signed)}<br>
      ${last.signed <= last.limit ? 'Signed on time' : 'Signed ' + (last.signed - last.limit) + 's late'}</div>`
        : ''
    }
    </div>`
  return `<div class="lf-paper-top">
      <h3>Work queue</h3><span>${pad(signed)} ${p.setup ? 'posted' : 'signed'}</span>
    </div>
    <div class="lf-path">Telephone → Computer → Display → Command</div>
    ${jobs.length ? '<ol>' + lines.join('') + '</ol>' : empty}
    <div class="lf-note">
      ${p.setup ? 'A direct call skips the computer. Rush a change to move it ahead of others in every room.' : jobs.length ? 'Times assume this workload. Rush one file to the front at every desk.' : 'Command must sign each file by its deadline. Each operator does one unit of work per second.'}
    </div>`
}

function machines(p, r, canAct) {
  const busy = p.switching || p.chill
  const banks = ['A', 'B'].map((bank, i) => {
    const active = p.duty === bank
    const state = p.resting[i] ? 'Resting' : active ? 'On duty' : 'Switch · 4s'
    return `<button type="button" data-floor="duty" data-arg="${bank}" aria-pressed="${active}"
      class="lf-machine ${p.heat[i] >= 80 ? 'lf-hot' : ''}" ${disabled(!canAct || active || busy || p.resting[i])}>
      <strong>${bank}</strong>
      <span>${state}<span class="lf-meter"><i style="width:${p.heat[i]}%"></i></span></span>
      <span class="lf-temp">${p.heat[i]}<small>Heat</small></span>
    </button>`
  })
  const heat = p.heat[Number(p.duty === 'B')]
  const hint = busy
    ? 'The other rooms keep working while computer processing is paused.'
    : heat >= 80
      ? 'At 80 heat work slows to 1/s. At 100 the machine rests until 60.'
      : 'Work slows at 80 heat. Switching and cooling pause computer work.'
  return `<div class="lf-banks">
      ${banks.join('')}
      <button type="button" data-floor="chill" ${disabled(!canAct || busy || !p.heat.some(Boolean))}>
        Cool both<small>${p.chill || 6}s</small>
      </button>
    </div>
    <div class="lf-tip">${hint}</div>
    <div class="lf-drum ${r.blocked ? 'lf-block' : ''}">
      <strong>Drum</strong>
      <span class="lf-lights" aria-hidden="true">${lamps(r.capacity, r.used)}</span>
      ${r.drum}
      <span>${r.log ? 'Command has ' + r.log + ' units of copying left.' : 'Command copies signed sheets to free slots.'}</span>
    </div>`
}

export function mountFloor(dialog, s, { action, desk, close, focus, run }) {
  const p = s.plant
  const active = s.started !== false && !s.finished
  const canAid = active && s.actions > 0
  const grants = (s.grants || p.grants).map((g) => upgrades[g]).filter(Boolean)
  let from = null
  let selected = focus ?? plantReadout(p).floor
  const $ = (part) => dialog.querySelector('.lf-' + part)
  const title = dialog.getAttribute('aria-labelledby')
  dialog.setAttribute('aria-labelledby', 'lf-title')
  dialog.innerHTML = `
    <header class="lf-head">
      <h2 id="lf-title">Crew roster</h2>
      <span>Paused <time></time></span>
      <button type="button" data-floor="queue">Queue ↓</button>
      <button type="button" data-floor="close" autofocus>Return <span aria-hidden="true">›</span></button>
    </header>
    <div class="lf-body">
      <div class="lf-plant">
        <div class="lf-transfer"><h3>Move staff</h3><span role="status"></span></div>
        <div class="lf-bank">
          <canvas width="1200" height="768" aria-hidden="true"></canvas>
          <div class="lf-rows"></div>
        </div>
        <div class="lf-aid">
          <strong>${s.actions} ${s.actions === 1 ? 'action' : 'actions'} left</strong>
          <span>${
            !active
              ? 'Desk assignments are available only during a watch.'
              : !s.actions
                ? 'No desk assignments left. You can still move staff or rush files.'
                : 'Spend 1 action at a desk. Success adds one hand for 25s of watch time.'
          }</span>
        </div>
        <div class="lf-foreman">
          <strong>Crew chief</strong><span role="status"></span>
          <button type="button" data-floor="run" title="Run up to five seconds or until the next event"
            ${disabled(!active || !run)}>Run 5s</button>
        </div>
        <div class="lf-machines"></div>
      </div>
      <section class="lf-paper" aria-label="Work queue"></section>
    </div>
    ${grants.length ? `<footer class="lf-grants">${grants.map(([name, desc]) => `<span><strong>${name}</strong> ${desc}</span>`).join('')}</footer>` : ''}`
  const canvas = dialog.querySelector('canvas')
  const context = canvas.getContext('2d')
  context.setTransform(1.2, 0, 0, 1.2, 0, 0)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const compact = matchMedia('(max-width: 610px)')
  let state,
    animation,
    last = -100
  function draw(now) {
    if (now - last >= 65 && !document.hidden) {
      drawBuilding(context, { ...state, compact: compact.matches }, now / 1000, reduced.matches)
      last = now
    }
    if (!reduced.matches) animation = requestAnimationFrame(draw)
  }

  function render(message = '', report = '') {
    const r = plantReadout(p)
    $('head').querySelector('time').textContent = clock(s.level, s.time)
    const walking = rooms.map((_, i) => p.transfers.filter((t) => t.to === i))
    const crew = p.crew.map((n, i) => n - walking[i].length)
    state = { crew, selected, active: p.duty, heat: p.heat, queues: r.loads }
    const selecting = from !== null
    $('transfer').querySelector('span').textContent = selecting
      ? 'From ' + rooms[from] + '. Choose a destination or tap again to cancel.'
      : message ||
        (active
          ? 'Pick a room with a spare hand, then a destination. The walk takes 3s.'
          : 'Staffing changes are available during a watch.')
    $('rows').innerHTML = rooms
      .map((name, i) => {
        const cancel = from === i
        const off = !active || (selecting ? !cancel && p.crew[i] >= 4 : crew[i] <= 1)
        const role = cancel ? 'Cancel' : off ? (selecting ? 'Full' : 'Stay') : selecting ? 'Here' : 'Move'
        const hint = cancel ? 'Cancel transfer' : (selecting ? 'Send one to ' : 'Move one from ') + name
        const travel = walking[i].length
          ? ' +' + walking[i].length + ' in ' + Math.max(...walking[i].map((t) => t.left)) + 's'
          : ''
        const line = r.loads[i] + ' work · ' + r.rates[i] + '/s'
        return `<button type="button" class="lf-room ${i === selected ? 'lf-mark' : ''} ${selecting && !off && !cancel ? 'lf-target' : ''}"
          data-floor="move" data-arg="${i}" aria-pressed="${cancel}" aria-keyshortcuts="${i + 1}"
          aria-label="${hint}. ${crew[i]} present${travel}. ${line}" ${disabled(off)}>
          <span class="lf-tag">
            <span><strong>${name}</strong><span class="lf-order">${role}</span></span>
            <span class="lf-strength"><span class="lf-lights">${lamps(4, p.crew[i], walking[i].length)}</span>${crew[i]}${travel}</span>
            <small>${line}</small>
          </span>
        </button>
        <button type="button" class="lf-desk" data-floor="desk" data-arg="${i}"
          ${disabled(!canAid || p.boost[i])}>
          ${tasks[i]}${p.boost[i] ? `<small>+1 · ${p.boost[i]}s</small>` : ''}
        </button>`
      })
      .join('')
    $('foreman').querySelector('span').textContent = report || r.advice
    $('machines').innerHTML = machines(p, r, active)
    const scroll = $('paper').querySelector('ol')?.scrollTop
    $('paper').innerHTML = queue(s, active)
    const list = $('paper').querySelector('ol')
    if (list && scroll && p.rush === null) list.scrollTop = scroll
    cancelAnimationFrame(animation)
    last = -100
    draw(performance.now())
  }

  function press(b) {
    if (!b || b.disabled) return
    const { floor: name, arg } = b.dataset
    if (name === 'close') return close()
    if (name === 'run') {
      from = null
      const report = run()
      if (!dialog.open) return
      render('', report)
      return
    }
    if (name === 'queue') {
      dialog.scrollTop = atQueue() ? 0 : $('paper').offsetTop - $('head').offsetHeight - 8
      return
    }
    const i = Number(arg)
    if (name === 'desk') return desk(i)
    let feedback = ''
    if (name === 'move') {
      selected = i
      if (from === null) from = i
      else {
        if (from !== i && action('move', [from, i]))
          feedback = 'One hand walking from ' + rooms[from] + ' to ' + rooms[i] + '. Arrives in 3s.'
        from = null
      }
    } else {
      from = null
      if (name === 'rush') {
        if (action(name, i))
          feedback = 'File ' + pad(i) + ' goes first at each desk. Check the other deadlines.'
      } else {
        selected = 2
        action(name, arg)
      }
    }
    render(feedback)
    const same = dialog.querySelector('[data-floor="' + name + '"]' + (arg ? '[data-arg="' + arg + '"]' : ''))
    const next = same?.disabled ? dialog.querySelector('[data-floor="' + name + '"]:enabled') : same
    const target = next || dialog.querySelector('[data-floor="close"]')
    target.focus({ preventScroll: true })
  }
  const abort = new AbortController()
  const listen = (type, fn) => dialog.addEventListener(type, fn, { signal: abort.signal })
  const atQueue = () =>
    dialog.scrollTop > 1 &&
    (dialog.scrollTop + dialog.clientHeight >= dialog.scrollHeight - 2 ||
      dialog.scrollTop + $('head').offsetHeight >= $('paper').offsetTop - 12)
  const jump = dialog.querySelector('[data-floor="queue"]')
  listen('scroll', () => {
    const label = atQueue() ? 'Crew ↑' : 'Queue ↓'
    if (jump.textContent !== label) jump.textContent = label
  })
  listen('click', (e) => press(e.target.closest('[data-floor]')))
  listen('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
    if (/^[1-4]$/.test(e.key))
      press(dialog.querySelector('[data-floor="move"][data-arg="' + (Number(e.key) - 1) + '"]'))
  })
  listen('cancel', (e) => {
    e.preventDefault()
    close()
  })
  render()
  dialog.showModal()
  dialog.scrollTop = 0
  return () => {
    abort.abort()
    cancelAnimationFrame(animation)
    dialog.close()
    if (title === null) dialog.removeAttribute('aria-labelledby')
    else dialog.setAttribute('aria-labelledby', title)
  }
}
