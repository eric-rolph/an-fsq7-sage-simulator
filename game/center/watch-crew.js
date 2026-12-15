import { drawBuilding } from './building.js'
import { plantReadout } from './plant.js'

const rooms = ['Display', 'Command', 'Computer', 'Telephone']
const banks = ['A', 'B']
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const text = (el, value) => {
  if (el.textContent !== String(value)) el.textContent = value
}
const attr = (el, key, value) => {
  if (el.getAttribute(key) !== String(value)) el.setAttribute(key, value)
}

// Keep all the switches mounted. The clock can tick between pointerdown and
// click, including while an operator is choosing a destination.
export function mountCrew(el, { action, details, cue }) {
  el.classList.add('watch-crew')
  el.innerHTML = `
    <div class="wc-head">
      <strong>Crew <span class="wc-count"></span></strong>
      <span class="wc-help" role="status"></span>
      <button type="button" data-crew="details">Details <i aria-hidden="true">›</i></button>
    </div>
    <div class="wc-house" role="group" aria-label="Move an operator between rooms">
      <div class="wc-window"><canvas width="750" height="480" aria-hidden="true"></canvas></div>
      ${rooms
        .map(
          (name, i) => `<button type="button" class="wc-floor" data-crew="move" data-index="${i}">
        <span class="wc-plate">
          <span class="wc-number"></span>
          <span>${name}<span class="wc-staff">
            <span class="wc-seats" aria-hidden="true">${'<i></i>'.repeat(4)}</span>
            <small></small>
          </span></span>
        </span>
        <span class="wc-load"><span></span><small></small></span>
      </button>`,
        )
        .join('')}
    </div>
    <div class="wc-power">
      ${banks
        .map(
          (name) => `<button type="button" class="wc-bank" data-crew="duty" data-index="${name}">
        <strong>${name}</strong>
        <span class="wc-data"><span class="wc-mode"></span><small></small>
          <span class="wc-gauge"><i></i></span>
        </span>
      </button>`,
        )
        .join('')}
      <div class="wc-store"><span>Drum <small></small></span>
        <span class="wc-slots" aria-hidden="true">${'<i></i>'.repeat(5)}</span>
      </div>
    </div>`

  const find = (query) => el.querySelector(query)
  const count = find('.wc-count')
  const help = find('.wc-help')
  const drum = find('.wc-store')
  const slots = drum.querySelectorAll('i')
  const floors = [...el.querySelectorAll('.wc-floor')].map((button) => ({
    button,
    number: button.querySelector('.wc-number'),
    seats: button.querySelectorAll('.wc-seats i'),
    line: button.querySelector('.wc-staff small'),
    work: button.querySelector('.wc-load span'),
    jobs: button.querySelector('.wc-load small'),
  }))
  const duty = [...el.querySelectorAll('.wc-bank')].map((button) => ({
    button,
    mode: button.querySelector('.wc-mode'),
    heat: button.querySelector('small'),
    bar: button.querySelector('i'),
  }))
  const ctx = find('canvas').getContext('2d')
  ctx.scale(0.75, 0.75)
  let s,
    view,
    from = null,
    animation = null,
    lastDraw = -100
  function draw(t) {
    animation = null
    if (!el.isConnected || !view) return
    const still = reduced.matches || !s.started || s.finished
    if ((still || t - lastDraw >= 80) && !document.hidden) {
      if (el.getClientRects().length) drawBuilding(ctx, view, t / 1000, still)
      lastDraw = t
    }
    if (!still) animation = requestAnimationFrame(draw)
  }

  function update(state) {
    s = state
    const p = s.plant
    const live = s.started && !s.finished
    const r = plantReadout(p)
    const jobs = [0, 0, 0, 0]
    const crew = p.crew.slice()
    const walking = [0, 0, 0, 0]
    for (const job of p.jobs) if (!job.done) jobs[job.floor]++
    for (const { to, left } of p.transfers) {
      crew[to]--
      walking[to] = Math.max(left, walking[to])
    }
    if (!live || (from !== null && crew[from] <= 1)) from = null
    const picking = from !== null
    text(
      count,
      p.crew.reduce((n, x) => n + x, 0),
    )
    text(
      help,
      !live
        ? s.finished
          ? 'Watch complete'
          : 'Move staff during the watch'
        : picking
          ? 'From ' + rooms[from] + ' · choose a room'
          : 'Tap two rooms to move · 3s',
    )
    floors.forEach(({ button, number, seats, line, work, jobs: tally }, i) => {
      const here = from === i
      const off = !live || (picking ? !here && p.crew[i] >= 4 : crew[i] <= 1)
      const incoming = p.crew[i] - crew[i]
      const walkingText = '+' + incoming + ' in ' + walking[i] + 's'
      const boostText = p.boost[i] ? '+1 for ' + p.boost[i] + 's' : ''
      const jobText = jobs[i] + (jobs[i] === 1 ? ' job' : ' jobs')
      const workText = r.loads[i] + ' work'
      const hint = here
        ? 'Cancel move'
        : picking
          ? off
            ? 'Full'
            : 'Send here'
          : incoming
            ? walkingText
            : boostText
      const source = !live
        ? ''
        : here
          ? 'Cancel transfer'
          : picking
            ? off
              ? 'Full'
              : 'Send one here'
            : off
              ? 'One must stay'
              : 'Move one from here'
      const detail = [
        rooms[i],
        crew[i] + ' present',
        incoming && walkingText,
        boostText,
        jobText,
        workText + ' at ' + r.rates[i] + '/s',
        source,
      ]
        .filter(Boolean)
        .join(' · ')
      if (button.disabled !== off) button.disabled = off
      attr(button, 'aria-pressed', here)
      attr(button, 'aria-label', detail)
      attr(button, 'title', detail)
      button.classList.toggle('wc-destination', picking && !here && !off)
      button.classList.toggle('wc-queued', r.loads[i] > 0)
      button.classList.toggle('wc-delay', r.loads[i] > 0 && (!r.rates[i] || r.loads[i] >= r.rates[i] * 9))
      text(number, crew[i])
      text(line, hint)
      text(work, workText)
      text(
        tally,
        p.setup?.floor === i && p.setup.left && crew[i] + Number(p.boost[i] > 0) >= p.setup.needed
          ? 'PHOTO ' + p.setup.left + 's'
          : jobText,
      )
      seats.forEach((lamp, n) => lamp.classList.toggle('wc-lit', n < crew[i]))
    })

    duty.forEach(({ button, mode, heat, bar }, i) => {
      const on = banks[i] === p.duty
      const level = p.heat[i]
      const off = !live || on || p.switching > 0 || p.chill > 0 || p.resting[i]
      const label = p.chill
        ? 'Cool ' + p.chill + 's'
        : p.resting[i]
          ? 'Resting'
          : p.switching
            ? on
              ? 'In ' + p.switching + 's'
              : 'Standby'
            : on
              ? 'On duty'
              : 'Swap 4s'
      const hint = 'Computer ' + banks[i] + ' · ' + level + ' heat · ' + label
      if (button.disabled !== off) button.disabled = off
      attr(button, 'aria-pressed', on)
      attr(button, 'aria-label', hint)
      attr(button, 'title', hint + '. Slows at 80. Changing duty takes 4s.')
      button.classList.toggle('wc-hot', level >= 80)
      text(mode, label)
      text(heat, level)
      if (bar.style.width !== level + '%') bar.style.width = level + '%'
    })
    text(drum.querySelector('small'), r.used + '/' + r.capacity)
    attr(drum, 'title', r.drum + ' in use. Command copies signed sheets to free space.')
    drum.classList.toggle('wc-hot', r.blocked || r.used === r.capacity)
    slots.forEach((lamp, n) => lamp.classList.toggle('wc-lit', n < r.used))

    view = { crew, active: p.duty, heat: p.heat, queues: r.loads, selected: from, compact: true }
    if (animation === null) draw(performance.now())
  }

  function click(e) {
    const button = e.target.closest('button[data-crew]')
    if (!button || button.disabled || !s) return
    const { crew, index } = button.dataset
    if (crew === 'details') {
      from = null
      update(s)
      return details()
    }
    if (crew === 'duty') action('duty', index)
    if (crew === 'move') {
      const source = from
      const target = Number(index)
      from = source === null ? target : null
      if (source === null || source === target) cue()
      else action('move', [source, target])
    }
    update(s)
  }
  el.addEventListener('click', click)
  update.destroy = () => {
    el.removeEventListener('click', click)
    cancelAnimationFrame(animation)
  }
  return update
}
