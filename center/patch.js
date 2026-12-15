const inputs = ['A', 'B', 'C']
const outputs = ['1', '2', '3', '4']
const leads = { A: '#ff7347', B: '#ffc551', C: '#61dbca' }

function slip(seed) {
  // Three lines, a spare outlet and at least one crossing. All twenty
  // possible slips are reachable, including with consecutive seeds.
  const slips = []
  for (const a of outputs) {
    for (const b of outputs) {
      if (a === b) continue
      for (const c of outputs) {
        if (a !== c && b !== c && (a > b || b > c)) slips.push([a, b, c])
      }
    }
  }
  return slips[(seed >>> 0) % slips.length]
}

function bank(jacks) {
  return `<div class="patch-bank">${jacks
    .map(
      (id) => `
    <button type="button" data-jack="${id}" aria-keyshortcuts="${id}">
      <span>${id}</span><i class="patch-socket"></i>
    </button>`,
    )
    .join('')}</div>`
}

// Stacked strokes give a round jacket, a fine woven highlight and a shadow
// that falls on the cable underneath at each crossing.
function cable(a, b, color, height, rise) {
  const dx = (b.x - a.x) * 0.24
  const sag = Math.min(height * 0.3 + rise, height - Math.max(a.y, b.y) + 6)
  const path = `M${a.x} ${a.y} C${a.x + dx} ${a.y + sag} ${b.x - dx} ${b.y + sag} ${b.x} ${b.y}`
  return `<g stroke="${color}">
    <path d="${path}" stroke="#0007" stroke-width="13" transform="translate(1 4)"/>
    <path d="${path}" stroke="#100e0a" stroke-width="12"/>
    <path d="${path}" stroke-width="10"/>
    <path d="${path}" stroke="#1b08006b" stroke-width="10"/>
    <path d="${path}" stroke-width="7" transform="translate(0 -1)"/>
    <path d="${path}" stroke="#fff7" stroke-width="1.6" transform="translate(0 -2)"/>
  </g>`
}

export function mountPatch(el, seed, finish) {
  const routes = slip(seed)
  const controller = new AbortController()
  const { signal } = controller
  const paired = new Map()
  let picked = null,
    drag = null,
    failed = false,
    ignoreClick = false
  const serial = String((seed >>> 0) % 100000).padStart(5, '0')
  el.innerHTML = `
    <section class="patch" aria-labelledby="panelTitle">
      <div class="patch-head">
        <h2 id="panelTitle" tabindex="-1">Telephone patch</h2>
        <span class="patch-count" aria-live="polite"></span>
      </div>
      <p class="patch-hint">Tap or drag from each letter to the number on the slip.</p>
      <div class="patch-paper">
        <div class="patch-strip">Routing slip <span>No. ${serial}</span></div>
        <div class="patch-routes">${inputs
          .map(
            (id, i) => `
          <span>${id} → ${routes[i]}</span>`,
          )
          .join('')}
        </div>
      </div>
      <div class="patch-board" role="group" aria-label="Switchboard">
        ${bank(inputs)}${bank(outputs)}
        <svg class="patch-cords" aria-hidden="true" fill="none" stroke-linecap="round"></svg>
      </div>
      <p class="patch-result" role="alert" hidden></p>
      <div class="patch-keys">
        <button type="button" class="patch-exit">Cancel</button>
        <button type="button" class="patch-check" disabled>Test lines</button>
      </div>
    </section>`
  const board = el.querySelector('.patch-board')
  const svg = el.querySelector('.patch-cords')
  const jacks = Array.from(board.querySelectorAll('[data-jack]'))
  const count = el.querySelector('.patch-count')
  const check = el.querySelector('.patch-check')
  const cancel = el.querySelector('.patch-exit')
  const result = el.querySelector('.patch-result')

  function draw() {
    const box = svg.getBoundingClientRect()
    const positions = {}
    for (const jack of jacks) {
      const r = jack.querySelector('.patch-socket').getBoundingClientRect()
      positions[jack.dataset.jack] = { x: r.x + r.width / 2 - box.x, y: r.y + r.height / 2 - box.y }
    }
    let wires = ''
    inputs.forEach((id, i) => {
      const other = paired.get(id)
      if (other && !(drag?.moved && [id, other].includes(drag.id))) {
        wires += cable(positions[id], positions[other], leads[id], box.height, 13 - i * 17)
      }
    })
    if (drag?.moved) {
      const end = { x: drag.x - box.x, y: drag.y - box.y }
      wires += cable(positions[drag.id], end, leads[drag.id] || '#eedbae', box.height, -20)
    }
    svg.innerHTML = wires
  }

  function update() {
    for (const jack of jacks) {
      const id = jack.dataset.jack
      const mate = paired.get(id)
      jack.setAttribute('aria-label', mate ? `${id} connected to ${mate}` : `${id}, open`)
      jack.setAttribute('aria-pressed', String(id === picked))
      jack.classList.toggle('patch-live', Boolean(mate))
      jack.style.setProperty('--cord', leads[id] || leads[mate] || '#ffe5a9')
    }
    count.textContent = picked ? `Selected ${picked}` : `${paired.size / 2} / 3 linked`
    check.disabled = paired.size !== 6
    draw()
  }

  function free(id) {
    paired.delete(paired.get(id))
    paired.delete(id)
  }

  function connect(first, second) {
    free(first)
    free(second)
    paired.set(first, second)
    paired.set(second, first)
    picked = null
    update()
  }

  function tap(id) {
    if (failed) return
    if (picked && inputs.includes(id) !== inputs.includes(picked)) return connect(picked, id)
    picked = id === picked ? null : id
    update()
  }

  for (const jack of jacks) {
    const id = jack.dataset.jack
    jack.addEventListener(
      'click',
      (event) => {
        if (event.detail && ignoreClick) return
        tap(id)
      },
      { signal },
    )
    jack.addEventListener(
      'pointerdown',
      (event) => {
        if (event.button || !event.isPrimary || failed) return
        ignoreClick = false
        jack.setPointerCapture(event.pointerId)
        drag = { id, pointer: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
      },
      { signal },
    )
  }
  board.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerId !== drag?.pointer) return
      if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 8) return
      drag.moved = true
      drag.x = event.clientX
      drag.y = event.clientY
      draw()
    },
    { signal },
  )
  board.addEventListener(
    'pointerup',
    (event) => {
      if (event.pointerId !== drag?.pointer) return
      const { id, moved } = drag
      drag = null
      if (!moved) return
      ignoreClick = true
      const end = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-jack]')
      if (end && board.contains(end) && inputs.includes(id) !== inputs.includes(end.dataset.jack)) {
        connect(id, end.dataset.jack)
      } else draw()
    },
    { signal },
  )
  board.addEventListener(
    'pointercancel',
    () => {
      drag = null
      draw()
    },
    { signal },
  )

  function resolve(value) {
    if (signal.aborted) return
    controller.abort()
    finish(value)
  }

  check.addEventListener(
    'click',
    () => {
      if (failed) return resolve(false)
      const wrong = inputs.filter((id, i) => paired.get(id) !== routes[i])
      if (!wrong.length) return resolve(true)
      failed = true
      drag = null
      picked = null
      update()
      count.textContent = 'Test failed'
      for (const jack of jacks) {
        jack.disabled = true
        jack.classList.toggle('patch-wrong', wrong.includes(jack.dataset.jack))
      }
      const why = wrong
        .map((id) => `${id} went to ${paired.get(id)} instead of ${routes[inputs.indexOf(id)]}`)
        .join('. ')
      result.textContent = why + '. One director action spent. The telephone crew still has the order.'
      result.hidden = false
      cancel.hidden = true
      check.textContent = 'Continue'
      check.focus()
    },
    { signal },
  )
  cancel.addEventListener('click', () => resolve(null), { signal })
  const host = el.closest('dialog') || el
  host.addEventListener(
    'cancel',
    (event) => {
      event.preventDefault()
      resolve(failed ? false : null)
    },
    { signal },
  )
  host.addEventListener(
    'keydown',
    (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      event.stopPropagation()
      const id = event.key.toUpperCase()
      const target = jacks.find((b) => b.dataset.jack === id)
      if (!target || failed || drag) return
      event.preventDefault()
      if (event.repeat) return
      tap(id)
      if (!picked && !check.disabled) check.focus()
      else target.focus()
    },
    { signal },
  )
  const resize = new ResizeObserver(draw)
  resize.observe(board)
  signal.addEventListener('abort', () => resize.disconnect(), { once: true })
  update()
  el.querySelector('#panelTitle').focus({ preventScroll: true })
  return () => controller.abort()
}
