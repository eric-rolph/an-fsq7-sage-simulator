// All names, plates, errors and timings are authored civilian training fiction.
// The player edits a second copy of a pre-recorded film, never a real feed.
import { traffic } from './traffic.js'
import { newPlant, enqueue, plantAction, tickPlant, setupStatus } from './plant.js'
import { upgrades } from './live-model.js'
import { clock } from './dispatches.js'

export const watches = [
  {
    name: 'Two pictures',
    goal: 7,
    story:
      'Boston • 18:00. Evelyn is upstairs with the visitors. Every twenty minutes they will photograph the wall. Make it agree with your glass.',
  },
  {
    name: 'The relief shift',
    goal: 9,
    story:
      'Snow has delayed the relief crew. Both copies are changing at once. Keep a direct line free for the last changes.',
  },
  {
    name: 'The national hookup',
    goal: 11,
    story:
      'The other centers are watching tonight. Take three pictures for the conference. A clean sweep would put Boston on the front page of the exercise report.',
  },
]
export const verbs = { post: 'Post', erase: 'Erase', link: 'Link', swap: 'Swap', restore: 'Restore' }
export const clues = {
  post: 'A plus without a box belongs on the wall. Mark it and send the change.',
  erase: 'An empty square is on the wall only. Erase it if no plus has the same ID.',
  link: 'A loose plus and an empty square share a top ID. Mark both copies to link them.',
  swap: 'Two names are crossed. Mark both tags whose middle and bottom lines trade places.',
  restore: 'Mark the tag with VOID. Press Tape, then mark the same top ID in the earlier picture.',
}
export const circuit = ['Display', 'Command', 'Computer', 'Telephone']
export const period = 80
const plan = [
  [
    [
      [0, 'post'],
      [10, 'erase'],
      [28, 'link'],
    ],
    [
      [0, 'swap'],
      [8, 'post'],
      [29, 'restore'],
    ],
    [
      [0, 'link'],
      [0, 'erase'],
      [20, 'swap'],
      [42, 'post'],
    ],
  ],
  [
    [
      [0, 'post'],
      [0, 'link'],
      [15, 'restore'],
      [34, 'swap'],
    ],
    [
      [0, 'swap'],
      [11, 'erase'],
      [11, 'link'],
      [36, 'post'],
    ],
    [
      [0, 'link'],
      [5, 'restore'],
      [19, 'swap'],
      [39, 'restore'],
    ],
  ],
  [
    [
      [0, 'link'],
      [0, 'post'],
      [12, 'swap'],
      [26, 'restore'],
      [39, 'erase'],
    ],
    [
      [0, 'restore'],
      [0, 'swap'],
      [14, 'link'],
      [25, 'swap'],
    ],
    [
      [0, 'swap'],
      [0, 'link'],
      [16, 'restore'],
      [22, 'link'],
      [40, 'post'],
    ],
  ],
]
const shuffle = (a, random) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = random(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
function programme(seed, level) {
  let word = seed >>> 0
  function rnd(n) {
    word = (Math.imul(1664525, word) + 1013904223) >>> 0
    return Math.floor((word / 4294967296) * n)
  }
  const calls = []
  for (const [reel, changes] of plan[level].entries()) {
    const lanes = shuffle([0, 1, 2, 3, 4, 5, 6, 7], rnd)
    const script = changes.map(([at, kind]) => ({ at, kind }))
    // A new deal moves single corrections around but leaves the lesson intact.
    if (level || reel === 2) {
      const simple = shuffle(
        script.filter((c) => ['post', 'erase', 'restore'].includes(c.kind)).map((c) => c.kind),
        rnd,
      )
      for (const c of script) if (['post', 'erase', 'restore'].includes(c.kind)) c.kind = simple.pop()
    }
    for (const { at, kind } of script) {
      const n = ['link', 'swap'].includes(kind) ? 2 : 1
      const start = period * reel + at + (at && level ? rnd(5) - 2 : 0)
      calls.push({
        id: calls.length + 1,
        reel,
        kind,
        at: start,
        slots: lanes.splice(0, n),
        weight: n,
        limit: Math.min((reel + 1) * period, start + (n === 2 ? 53 : 43) - level * 2),
        filed: null,
        signed: null,
        via: null,
        title: verbs[kind],
        guessed: false,
      })
    }
  }
  return calls
}
export function shift(seed, level = 0, grants = [], previous = []) {
  const key = (seed ^ Math.imul(level + 1, 0x745ca593)) >>> 0
  const s = {
    seed,
    key,
    level,
    grants: [...grants],
    previous: [...previous],
    plant: newPlant(level, grants),
    calls: programme(key, level),
    started: false,
    finished: false,
    intermission: false,
    reel: 0,
    time: 0,
    actions: 3,
    lines: 2,
    marks: [],
    tape: null,
    recovered: false,
    editions: [],
    errors: 0,
    helps: 0,
    good: 0,
    log: [],
    photos: [],
    hint: null,
    sync: null,
    manual: false,
    last: '',
  }
  for (const c of s.calls) c.title = verbs[c.kind] + ' ' + film(s, c.at)[c.slots[0]].id
  prepare(s)
  return s
}
function prepare(s) {
  const floor = [
    [1, 0, 3],
    [3, 1, 0],
    [0, 3, 1],
  ][s.level][s.reel]
  const task = ['Mount the film', 'Set up camera', 'Check playback', 'Connect upstairs'][floor]
  const seconds = [16, 21, 26][s.level]
  s.plant.setup = { floor, task, needed: floor === 1 && s.level === 0 ? 2 : 3, total: seconds, left: seconds }
}
export function film(s, time, reel) {
  // Each reel splices a new set of names onto the same eight animated lanes.
  const r = reel ?? Math.min(2, Math.floor(Math.max(0, time) / period))
  const key = (s.key + Math.imul(r, 0x91bd15)) >>> 0
  const frame = Math.floor(Math.max(0, time) / 2.6) * 2.6
  return traffic(key, frame, 2, 18 + 2 * s.level)
}
export const onReel = (s) => s.calls.filter((c) => c.reel === s.reel)
export const todo = (s) => onReel(s).filter((c) => c.at <= s.time && c.filed === null)
export const inWork = (s) => s.calls.filter((c) => c.filed !== null && c.signed === null)
export const remaining = (s) => period * (s.reel + 1) - s.time
export const now = (s) => clock(s.level, s.time)
export const shownTime = (s) => s.tape ?? s.time
const name = (r) => r.kind[0].toUpperCase() + ' ' + r.code
const openAt = (c, t) => c.at <= t && (c.signed === null || c.signed > t)
export function picture(s, layer = 'both', time = shownTime(s)) {
  const filmRows = film(s, time, s.reel)
  const records = []
  for (const [i, r] of filmRows.entries()) {
    const c = onReel(s).find((o) => o.slots.includes(i))
    const active = c && openAt(c, time)
    const second = c?.slots[1] === i
    const ghost = c && (c.kind === 'erase' || (c.kind === 'link' && second))
    if (ghost && !active) continue
    const base = ghost && second ? filmRows[c.slots[0]] : r
    const local = ghost ? null : name(base)
    let wall = name(base)
    if (active) {
      if (c.kind === 'post' || (c.kind === 'link' && !second)) wall = null
      if (c.kind === 'swap') wall = name(filmRows[c.slots[Number(!second)]])
      if (c.kind === 'restore') wall = 'VOID'
    }
    if ((layer === 'wall' && !wall) || (layer === 'local' && !local)) continue
    const glyph = layer === 'local' || !wall ? 'plus' : layer === 'wall' || !local ? 'square' : 'both'
    const lines =
      layer === 'both'
        ? [base.id, local || '    ', wall || '    ']
        : [base.id, layer === 'wall' ? wall : local, r.value]
    records.push({
      ...r,
      id: 'p' + i,
      index: i,
      tag: base.id,
      glyph,
      lines,
      local,
      wall,
      alert: glyph === 'both' && local !== wall,
      violet: glyph === 'square',
      queued: !!active && c.filed !== null && c.filed <= time,
      fresh: !!c && c.signed !== null && c.signed <= time && time - c.signed < 5,
    })
  }
  return records
}

// The splice before the second reel has a short section of duplicate film.
// Shuttle one copy relative to the other. A tick moves both prints together.
export function leader(s) {
  const offset = s.sync.cursor - s.sync.target
  const a = film(s, s.time, s.reel),
    b = film(s, s.time + offset * 5.2, s.reel)
  return [1, 2, 3, 4, 5, 6].flatMap((i) => {
    const x = { ...a[i], id: 'a' + i, glyph: offset ? 'plus' : 'both', lines: [], alert: false }
    return offset ? [x, { ...b[i], id: 'b' + i, glyph: 'square', violet: true, lines: [] }] : [x]
  })
}
export function actionName(s) {
  if (!s.marks.length) return ''
  const rows = picture(s)
  const chosen = s.marks.map((id) => rows.find((r) => r.id === id))
  if (chosen.some((r) => !r)) return ''
  if (chosen.length === 2) return chosen.every((r) => r.glyph === 'both') ? 'swap' : 'link'
  const r = chosen[0]
  if (r.glyph === 'plus') return 'post'
  if (r.glyph === 'square') return 'erase'
  return r.wall === 'VOID' ? 'restore' : 'swap'
}
export const candidates = (s) => todo(s).find((c) => c.slots.some((i) => s.marks.includes('p' + i)))
export const correction = (s) =>
  todo(s).find(
    (c) =>
      c.slots.length === s.marks.length &&
      c.slots.every((i) => s.marks.includes('p' + i)) &&
      (c.kind !== 'restore' || s.recovered),
  )
export function hintFor(s) {
  return todo(s).find((c) => c.id === s.hint) ?? candidates(s) ?? todo(s)[0]
}
export function result(s) {
  const n = s.calls.length
  const good = s.calls.filter((c) => c.signed !== null && c.signed <= (c.reel + 1) * period)
  const quick = good.filter((c) => c.signed <= c.limit).length
  const clean = s.photos.filter((r) => r.perfect).length
  const goal = watches[s.level].goal
  const ready = s.photos.filter((r) => r.ready).length
  const pass = good.length >= goal && ready >= 2
  const stars = !pass
    ? 0
    : good.length < n - 1
      ? 1
      : good.length < n || s.errors || quick < n - 2 || ready < 3
        ? 2
        : 3
  const score = Math.max(
    0,
    good.length * 100 +
      quick * 25 +
      clean * 100 +
      10 * s.good +
      10 * s.lines +
      Number(s.manual) * 50 -
      20 * s.errors -
      10 * s.helps,
  )
  return {
    name: watches[s.level].name,
    n,
    posted: good.length,
    quick,
    clean,
    ready,
    goal,
    pass,
    stars,
    score,
  }
}
export const points = (s) => [...s.previous, result(s)].reduce((n, r) => n + r.score, 0)
function log(s, text) {
  s.log.push({ time: s.time, text })
  s.last = text
}
function unmark(s) {
  s.marks = []
  s.tape = null
  s.recovered = false
}
export function route(p, c, direct) {
  return enqueue(p, c.id, c.weight, direct)
}
function submit(s, direct) {
  if (!s.marks.length || s.tape !== null || (direct && !s.lines)) return false
  const c = correction(s)
  if (!c) {
    s.errors++
    const tip = candidates(s)
    log(s, tip ? clues[tip.kind] : 'That picture already agrees. Try a different mark.')
    unmark(s)
    return 'bad'
  }
  c.filed = s.time
  c.via = direct ? 'Line' : 'Q-7'
  if (direct) s.lines--
  route(s.plant, c, direct)
  log(s, c.title + ' sent by ' + c.via + '.')
  unmark(s)
  s.hint = null
  return direct ? 'line' : 'filed'
}
function tick(s) {
  const events = []
  s.time++
  const before = s.plant.setup.left
  for (const id of tickPlant(s.plant)) {
    const c = s.calls[id - 1]
    c.signed = s.time
    log(
      s,
      c.title +
        ' · ' +
        (c.reel !== s.reel
          ? 'Archived after the photograph.'
          : s.time > c.limit
            ? 'Made the wall.'
            : 'On the wall in time.'),
    )
    events.push('signed')
  }
  if (before && !s.plant.setup.left) {
    log(s, 'Projection ready for picture ' + (s.reel + 1) + '. The extra hand can move.')
    events.push('ready')
  }
  if (!remaining(s)) {
    const set = onReel(s)
    const fixed = set.filter((c) => c.signed !== null).length
    const ready = !s.plant.setup.left && !s.sync
    const perfect = fixed === set.length && ready
    s.photos.push({ fixed, n: set.length, perfect, ready, unlocked: !!s.sync })
    s.sync = null
    s.finished = s.reel === 2
    s.intermission = !s.finished
    unmark(s)
    log(s, 'Photograph ' + (s.reel + 1) + ' · ' + fixed + ' of ' + set.length + ' corrections in place.')
    return ['photo']
  }
  const arrivals = onReel(s).filter((c) => c.at === s.time)
  if (arrivals.length) {
    log(s, arrivals.length > 1 ? 'Two changes at once.' : 'A new change on the glass.')
    events.push(arrivals.length > 1 ? 'rush' : arrivals[0].kind)
  }
  const setup = setupStatus(s.plant)
  if (setup.left && !setup.staffed && remaining(s) === setup.left + 12) {
    log(s, 'Move staff now to ' + circuit[setup.floor] + ' for the photograph.')
    events.push('staff')
  }
  if (remaining(s) === 15 && (setup.left || s.sync || todo(s).length || inWork(s).length))
    events.push('hurry')
  const heat = s.plant.heat[s.plant.duty === 'A' ? 0 : 1]
  if (heat >= 80 && !s.warn) {
    events.push('warm')
    s.warn = true
  }
  if (heat < 70) s.warn = false
  return events
}
export function advance(s, n, stop = true) {
  if (!s.started || s.finished || s.intermission) return []
  let events = []
  for (let i = 0; i < n && !s.finished && !s.intermission; i++) {
    events.push(...tick(s))
    if (stop && events.length) break
  }
  return events
}
function change(s, name, arg) {
  if (name === 'start' && !s.started) {
    s.started = true
    log(s, 'First photograph due in 80 seconds.')
    return 'opening' + s.level
  }
  if (name === 'continue' && s.intermission) {
    s.intermission = false
    s.reel++
    s.hint = null
    prepare(s)
    if (s.photos.at(-1).perfect) s.lines++
    if (s.reel === 1) {
      s.sync = { cursor: 0, target: [-4, 2, -3, 5, -2, 4, -5, 3][(s.key >>> 5) % 8] }
      log(s, 'New film leader. Line up the two prints on the glass.')
      return 'splice'
    }
    const list = todo(s)
    log(s, 'Reel ' + (s.reel + 1) + ' mounted. The crew keeps working.')
    return list.length > 1 ? 'rush' : list[0].kind
  }
  if (!s.started || s.finished || s.intermission) return false
  if (s.sync && ['mark', 'submit', 'tape', 'hint'].includes(name)) return false
  switch (name) {
    case 'frame':
      if (!s.sync || ![-1, 1].includes(arg) || Math.abs(s.sync.cursor + arg) > 5) return false
      s.sync.cursor += arg
      return 'click'
    case 'delegate':
    case 'lock':
      if (!s.sync) return false
      if (name === 'delegate') {
        if (!s.actions) return false
        s.actions--
      } else {
        if (s.sync.cursor !== s.sync.target) return false
        s.manual = true
      }
      s.sync = null
      log(s, s.manual ? 'Film lined up by hand. +50 points.' : 'Display lined up the film. One action spent.')
      return 'clear'
    case 'clear':
      unmark(s)
      s.hint = null
      return 'click'
    case 'hint': {
      const c = hintFor(s)
      if (!c) return false
      if (!c.guessed && c.id !== 1) s.helps++
      c.guessed = true
      s.hint = c.id
      return 'hint'
    }
    case 'tape': {
      if (s.tape !== null) {
        s.tape = null
        return 'click'
      }
      const c = candidates(s)
      // The rehearsal tape includes a clean leader just before each reel.
      s.tape = c?.kind === 'restore' ? c.at - 1 : Math.max(s.reel * period - 1, s.time - 12)
      return 'click'
    }
    case 'mark': {
      const row = picture(s).find((o) => o.id === arg)
      if (!row || row.queued) return false
      if (s.tape !== null) {
        const c = candidates(s)
        if (c?.kind !== 'restore' || s.marks.length !== 1) return false
        if (s.marks[0] !== arg || row.wall === 'VOID') return 'wrongTape'
        s.recovered = true
        s.tape = null
        return 'recovered'
      }
      if (s.marks.includes(arg)) s.marks = s.marks.filter((id) => id !== arg)
      else if (s.marks.length === 2) s.marks = [arg]
      else s.marks.push(arg)
      s.recovered = false
      return 'select'
    }
    case 'submit':
      return submit(s, arg === 'line')
    case 'plant':
      if (!['move', 'duty', 'rush', 'chill'].includes(arg?.[0]) || !plantAction(s.plant, ...arg)) return false
      log(
        s,
        {
          move: 'Relief arrives in three seconds.',
          duty: 'Duty is changing to ' + s.plant.duty + '.',
          rush: 'Priority set for ' + s.calls[arg[1] - 1]?.title + '.',
          chill: 'Both machines cooling.',
        }[arg[0]],
      )
      return arg[0] === 'move' ? 'move' : 'click'
    case 'aid': {
      const [f, ok] = arg
      if (!s.actions || ![0, 1, 2, 3].includes(f) || s.plant.boost[f]) return false
      if (ok && !plantAction(s.plant, 'boost', f)) return false
      s.actions--
      if (ok) s.good++
      log(
        s,
        ok
          ? circuit[f] + ' has an extra hand for 25 seconds.'
          : 'One action spent. The regular team carries on.',
      )
      return ok ? 'clear' : 'bad'
    }
  }
  return false
}
// Replay accepted input and clock ticks, never HTML or solutions stored by the browser.
export function makeRun(seed, record = []) {
  let s = shift(seed)
  const tape = []
  const execute = (name, arg) => {
    if (name === 'time') {
      if (!Number.isInteger(arg) || arg < 1 || arg > remaining(s)) return false
      const before = s.time
      const e = advance(s, arg, false)
      if (s.time - before !== arg) return false
      if (tape.at(-1)?.[0] === 'time') tape.at(-1)[1] += arg
      else tape.push([name, arg])
      return e
    }
    let signal = 'click'
    if (name === 'grant') {
      if (
        !s.finished ||
        !result(s).pass ||
        s.level >= 2 ||
        !Object.hasOwn(upgrades, arg) ||
        s.grants.includes(arg)
      )
        return false
      s = shift(seed, s.level + 1, [...s.grants, arg], [...s.previous, result(s)])
    } else if (name === 'retry') {
      s = shift(seed, s.level, s.grants, s.previous)
      while (tape.length && tape.at(-1)[0] !== 'grant') tape.pop()
      return 'click'
    } else signal = change(s, name, arg)
    if (!signal) return false
    tape.push([name, arg])
    return signal
  }
  for (const entry of record) if (!Array.isArray(entry) || !execute(...entry)) throw Error('Invalid watch')
  return {
    get state() {
      return s
    },
    execute,
    snapshot: () => JSON.stringify({ seed, tape }),
  }
}
export function restore(raw) {
  const { seed, tape } = JSON.parse(raw)
  if (!Number.isSafeInteger(seed) || !Array.isArray(tape)) throw Error('Invalid recording')
  return makeRun(seed, tape)
}
