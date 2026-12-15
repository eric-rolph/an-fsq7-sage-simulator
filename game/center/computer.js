import { makeBatch, runBatch } from './core.js'

const padded = (n, digits) => String(n).padStart(digits, '0')
const hex = (word) => word.toString(16).toUpperCase().padStart(8, '0')
const lampBank = (key, title, bits) => `
  <div class="cpu-bank">
    <div><span>${title}</span><strong data-register="${key}"></strong></div>
    <div class="cpu-lights" aria-hidden="true">${'<i></i>'.repeat(bits)}</div>
  </div>`
const selector = (key, title, initial) => `
  <div class="cpu-selector" role="group" aria-label="${title}">
    <span>${title}</span>
    ${[-1, 0, 1]
      .map(
        (offset) => `
      <button type="button" data-selector="${key}" data-address="${initial + offset}"
        aria-label="${title} ${initial + offset}">${initial + offset}</button>`,
      )
      .join('')}
  </div>`
const row = (base, values, type) => `
  <div class="cpu-cells" data-row="${type}">
    ${values.map((n, i) => `<div><small>${base + i}</small><b>${n}</b></div>`).join('')}
  </div>`

function describe(step) {
  const { name, address, a, i, p, value } = step
  switch (name) {
    case 'ADD':
      return 'Add ' + value + ' from ' + address + ' to get ' + a + '.'
    case 'LDA':
      return 'Read ' + value + ' from cell ' + address + '.'
    case 'STO':
      return 'Write ' + a + ' to cell ' + address + '.'
    case 'TIX':
      return i ? 'Go back to line ' + p + ' with ' + i + ' left.' : 'All cells processed.'
    case 'HLT':
      return 'Stopped after the last pass.'
  }
}

export function mountComputer(root, options, finish) {
  const { order, duty, heat, practice, cue = () => {} } = options
  const batch = makeBatch(options)
  const { copy, values, source, destination } = batch
  const heads = { read: batch.read, write: batch.write }
  const controller = new AbortController()
  const { signal } = controller
  const host = root.closest('dialog') || root
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const find = (selector) => root.querySelector(selector)
  const buttons = (selector) => [...root.querySelectorAll(selector)]
  const delay = copy ? 145 : 72
  let run = runBatch(batch)
  let index = run.steps.length - 1
  let timer = null
  let filed = null

  root.innerHTML = `
    <section class="cpu" aria-labelledby="panelTitle">
      <header>
        <h2 id="panelTitle" tabindex="-1">${copy ? 'Copy the manifest' : 'Balance the payroll'}</h2>
        <span class="cpu-half"></span>
      </header>
      <p class="cpu-help">${
        copy
          ? 'Copy the top row exactly. Both heads move left. Start each on the last cell of its row.'
          : 'Add all ten pay slips. The machine reads from right to left. Start on the last cell.'
      }</p>

      <div class="cpu-ticket">
        <div class="cpu-strip"><strong></strong><span>${copy ? '5 entries' : 'Due $' + run.target[0]}</span></div>
        ${row(source, values, 'input')}
        ${
          copy
            ? row(
                destination,
                values.map(() => 0),
                'output',
              )
            : ''
        }
      </div>

      <div class="cpu-console">
        <div class="cpu-registers">
          ${lampBank('a', 'A · Value', 10)}
          ${lampBank('i', 'I · Left', 4)}
          ${lampBank('p', 'P · Next', 4)}
        </div>
        <div class="cpu-glass">
          <div class="cpu-line"><span class="cpu-line-no"></span><span class="cpu-op"></span><span class="cpu-word"></span></div>
          <div class="cpu-readout"><span class="cpu-instruction"></span><strong class="cpu-total"></strong></div>
        </div>
      </div>

      <div class="cpu-controls">
        ${selector('read', 'Read from', batch.read)}
        ${copy ? selector('write', 'Write from', batch.write) : ''}
        <div class="cpu-playback">
          <button class="cpu-step" type="button">Step</button>
          <button class="cpu-run" type="button">Run test</button>
        </div>
      </div>
      <p class="cpu-status" role="status"></p>
      <footer>
        <button type="button" class="cpu-cancel">Cancel</button>
        <button type="button" class="cpu-submit">${practice ? 'Check answer' : 'File result'}</button>
      </footer>
    </section>`
  const panel = find('.cpu')
  find('.cpu-strip strong').textContent = order?.name || 'Training batch'
  find('.cpu-half').textContent = practice ? 'Practice' : 'CPU ' + duty + ' / ' + Math.round(heat) + '%'
  const selectors = buttons('[data-selector]')
  const input = buttons('[data-row=input] > div')
  const output = buttons('[data-row=output] > div')
  const registers = buttons('[data-register]').map((el) => ({
    el,
    key: el.dataset.register,
    lamps: [...el.parentElement.nextElementSibling.children],
  }))
  const status = find('.cpu-status')
  const test = find('.cpu-run')
  const step = find('.cpu-step')
  const cancel = find('.cpu-cancel')
  const submit = find('.cpu-submit')
  const completed = () => index === run.steps.length - 1

  function paint() {
    const s = run.steps[index]
    const end = completed()
    const current = s?.indexed ? s.address : -1
    for (const { el, key, lamps } of registers) {
      const value = s ? s[key] : key === 'i' ? values.length : 0
      el.textContent = padded(value, key === 'a' ? 3 : 2)
      lamps.forEach((light, i) => {
        light.classList.toggle('lit', Boolean(value & (1 << (lamps.length - i - 1))))
      })
    }
    input.forEach((cell, i) => {
      const read = s?.visited.includes(source + i)
      cell.classList.toggle('current', current === source + i)
      cell.classList.toggle('covered', !!read)
      cell.classList.toggle('missed', end && !read)
    })
    output.forEach((cell, i) => {
      const value = s?.output[i] || 0
      cell.lastElementChild.textContent = value || '–'
      cell.classList.toggle('current', current === destination + i)
      cell.classList.toggle('covered', value === values[i])
      cell.classList.toggle('missed', end && value !== values[i])
    })
    find('.cpu-line-no').textContent = 'Line ' + padded(s?.pc ?? 0, 2)
    find('.cpu-op').textContent = s
      ? s.name + (s.name === 'HLT' ? '' : ' ' + s.base + (s.indexed ? ' + I' : ''))
      : 'READY'
    find('.cpu-word').textContent = s ? hex(s.word) : '--------'
    find('.cpu-instruction').textContent = !s
      ? 'Ready for a test.'
      : end
        ? run.steps.length + ' instructions complete.'
        : describe(s)
    find('.cpu-total').textContent = copy
      ? (s?.output.filter((value, i) => value === values[i]).length || 0) + '/5'
      : '$' + (s?.output[0] || 0)
    selectors.forEach((button) => {
      button.setAttribute('aria-pressed', heads[button.dataset.selector] === +button.dataset.address)
    })
    test.textContent = timer ? 'Finish run' : 'Run test'
    step.disabled = Boolean(timer)
    submit.disabled = !end
    panel.dataset.result = end ? (run.pass ? 'match' : 'mismatch') : 'pending'
  }

  function message() {
    const cost = practice ? 'Practice leaves your watch unchanged.' : 'Filing spends one director action.'
    const tip = !completed()
      ? 'Run or step through the batch. Tests are free.'
      : run.pass
        ? practice
          ? 'The ticket matches.'
          : options.live
            ? 'Match. File for 25 seconds of help at Computer.'
            : 'Match. File to gain 2 computer units this turn.'
        : (copy ? 'The rows differ.' : 'The total is off.') + ' Adjust the start and retest for free.'
    status.textContent = tip + ' ' + cost
  }

  function stop() {
    clearInterval(timer)
    timer = null
  }

  function tick() {
    index++
    if (completed()) stop()
    paint()
    if (completed()) {
      cue(run.pass ? 'clear' : 'click')
      message()
    } else if (!timer || (run.steps[index].indexed && run.steps[index].name !== 'STO')) {
      cue('click')
    }
  }

  const listen = (el, fn) => el.addEventListener('click', fn, { signal })
  for (const button of selectors)
    listen(button, () => {
      stop()
      heads[button.dataset.selector] = +button.dataset.address
      run = runBatch(batch, heads.read, heads.write)
      index = -1
      cue('select')
      paint()
      message()
    })
  listen(test, () => {
    if (timer || reduced) {
      index = run.steps.length - 2
    } else {
      if (completed()) index = -1
      timer = setInterval(tick, delay)
    }
    tick()
    message()
  })
  listen(step, () => {
    if (completed()) index = -1
    tick()
    message()
  })

  function cleanup() {
    stop()
    controller.abort()
  }
  function close() {
    cleanup()
    finish(practice ? null : filed)
  }
  listen(cancel, close)
  listen(submit, () => {
    if (filed !== null) return close()
    filed = run.pass
    if (!practice) options.onFile(filed)
    stop()
    for (const button of [...selectors, test, step]) button.disabled = true
    cancel.hidden = true
    submit.textContent = 'Continue'
    const correct =
      'Start reading at ' +
      (source + values.length - 1) +
      (copy ? ' and writing at ' + (destination + values.length - 1) : '') +
      '.'
    status.textContent =
      (filed ? 'Every entry matches. ' : 'Mismatch. ' + correct + ' ') +
      (practice
        ? 'Practice complete.'
        : filed
          ? options.live
            ? 'Computer gains an extra hand for 25 seconds.'
            : 'Two extra computer units this turn.'
          : 'One director action spent.')
    cue(filed ? 'clear' : 'warning')
    submit.focus()
  })
  host.addEventListener(
    'cancel',
    (e) => {
      e.preventDefault()
      close()
    },
    { signal },
  )
  paint()
  message()
  find('#panelTitle').focus({ preventScroll: true })
  return cleanup
}
