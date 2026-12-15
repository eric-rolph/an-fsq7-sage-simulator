// Each master uses six different symbols. A seventh is the substitution on the glass.
const symbols = [
  ['hourglass', 'M4 3H20L4 21H20Z'],
  ['stairs', 'M3 21V15H9V9H15V3H21V21Z'],
  ['coil', 'M20 4H4V20H20V10H10V14H14'],
  ['wave', 'M2 12H6L9 3L15 21L18 12H22'],
  ['umbrella', 'M2 12A10 9 0 0 1 22 12H2ZM12 12V18A3 3 0 0 0 18 18'],
  ['crown', 'M3 6L8 12L12 3L16 12L21 6L19 19H5Z'],
  ['cube', 'M12 2L21 7V17L12 22L3 17V7ZM3 7L12 12L21 7M12 12V22'],
  ['mountains', 'M2 19L9 5L13 13L16 8L22 19ZM13 13L10 19'],
  ['ladder', 'M5 2V22M19 2V22M5 5H19M5 12H19M5 19H19'],
  ['envelope', 'M2 5H22V19H2ZM2 5L12 14L22 5'],
  ['bridge', 'M2 19V5H22V19H18V16A6 6 0 0 0 6 16V19Z'],
  ['diamond', 'M12 2L22 12L12 22L2 12ZM12 2V22'],
]

function deal(seed) {
  let state = seed >>> 0
  function draw(pool) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return pool.splice(Math.floor((state / 2 ** 32) * pool.length), 1)[0]
  }
  const shapes = [...symbols]
  const letters = [...'ABCDEFGHJKLMNPRSTUVWXYZ']
  const card = Array.from({ length: 6 }, () => ({
    symbol: draw(shapes),
    code: draw(letters) + draw([...'123456789']) + draw([...'0123456789']),
  }))
  const screen = card.map((cell) => ({ ...cell }))
  const positions = [0, 1, 2, 3, 4, 5]
  const shape = draw(positions)
  const text = draw(positions)
  screen[shape].symbol = draw(shapes)
  const code = card[text].code
  const digit = draw([1, 2])
  screen[text].code =
    code.slice(0, digit) + draw([...'123456789'].filter((n) => n !== code[digit])) + code.slice(digit + 1)
  return { card, screen, shape, text }
}

function print({ symbol, code }) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${symbol[1]}"/></svg><span>[${code}]</span>`
}

function describe({ symbol, code }, i) {
  return `Cell ${i + 1}, ${symbol[0]}, ${code.split('').join(' ')}`
}

export function mountProof(el, seed, finish) {
  const { card, screen, shape, text } = deal(seed)
  const serial = String((seed >>> 0) % 100000).padStart(5, '0')
  const controller = new AbortController()
  const { signal } = controller
  const selected = new Set()
  let failed = false

  el.innerHTML = `
    <section class="proof" aria-labelledby="panelTitle">
      <div class="proof-head">
        <h2 id="panelTitle" tabindex="-1">Light pen check</h2>
        <span class="proof-count" aria-live="polite">0 / 2 marked</span>
      </div>
      <p class="proof-hint">Mark the two screen errors. Compare each symbol and code to the card.</p>
      <div class="proof-rim">
        <div class="proof-glass" role="group" aria-label="Training display">
          ${screen
            .map(
              (cell, i) => `
            <button type="button" data-cell="${i}" aria-pressed="false" aria-label="${describe(cell, i)}" aria-keyshortcuts="${i + 1}">
              <small>${i + 1}</small>${print(cell)}
            </button>`,
            )
            .join('')}
        </div>
      </div>
      <div class="proof-card" role="group" aria-label="Printed test card">
        <div class="proof-strip">Test card <span>No. ${serial}</span></div>
        <div class="proof-grid">
          ${card
            .map(
              (cell, i) => `
            <div role="img" aria-label="${describe(cell, i)}"><small>${i + 1}</small>${print(cell)}</div>`,
            )
            .join('')}
        </div>
      </div>
      <p class="proof-result" role="alert" hidden></p>
      <div class="proof-keys">
        <button type="button" class="proof-exit">Cancel</button>
        <button type="button" class="proof-check" disabled>Check marks</button>
      </div>
    </section>`
  const cells = [...el.querySelectorAll('[data-cell]')]
  const check = el.querySelector('.proof-check')
  const cancel = el.querySelector('.proof-exit')
  const count = el.querySelector('.proof-count')
  const result = el.querySelector('.proof-result')

  function resolve(value) {
    if (signal.aborted) return
    controller.abort()
    finish(value)
  }

  function mark(index) {
    if (failed) return
    if (selected.has(index)) selected.delete(index)
    else if (selected.size < 2) selected.add(index)
    else {
      count.textContent = 'Unmark one first'
      return
    }
    cells[index].setAttribute('aria-pressed', String(selected.has(index)))
    count.textContent = `${selected.size} / 2 marked`
    check.disabled = selected.size !== 2
  }

  function submit() {
    if (failed) return resolve(false)
    if (selected.size !== 2) return
    if (selected.has(shape) && selected.has(text)) return resolve(true)

    // Leave the original comparison visible until the player acknowledges the cost.
    failed = true
    count.textContent = 'Check failed'
    const why = []
    if (!selected.has(shape)) why.push(`Cell ${shape + 1} should show the ${card[shape].symbol[0]}.`)
    if (!selected.has(text)) why.push(`Cell ${text + 1} should read ${card[text].code}.`)
    cells.forEach((button, i) => {
      button.disabled = true
      button.classList.toggle('proof-error', i === shape || i === text)
    })
    result.textContent = why.join(' ') + ' One director action spent. The crew can recheck the batch.'
    result.hidden = false
    cancel.hidden = true
    check.textContent = 'Continue'
    check.focus()
  }

  cells.forEach((cell, i) => cell.addEventListener('click', () => mark(i), { signal }))
  check.addEventListener('click', submit, { signal })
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
      if (event.altKey || event.ctrlKey || event.metaKey) return
      event.stopPropagation()
      if (failed) return
      const i = cells.indexOf(event.target)
      const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }
      if (i >= 0 && Object.hasOwn(steps, event.key)) {
        event.preventDefault()
        cells[(i + steps[event.key] + 6) % 6].focus()
      } else if (/^[1-6]$/.test(event.key)) {
        event.preventDefault()
        if (event.repeat) return
        const index = Number(event.key) - 1
        mark(index)
        if (!check.disabled) check.focus()
        else cells[index].focus()
      }
    },
    { signal },
  )
  el.querySelector('#panelTitle').focus({ preventScroll: true })
  return () => controller.abort()
}
