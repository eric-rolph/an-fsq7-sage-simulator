import test from 'node:test'
import assert from 'node:assert/strict'
import { atFrame, clock, dispatches, frameAt, heading, stamp } from '../../game/center/dispatches.js'
import {
  advanceToEvent,
  aid,
  arrive,
  assign,
  available,
  dialing,
  favor,
  file,
  hasReply,
  lamp,
  length,
  mark,
  pending,
  press,
  promote,
  result,
  retry,
  ring,
  selected,
  shifts,
  startLive,
  tick,
  total,
} from '../../game/center/live-model.js'
import { plantAction, plantReadout } from '../../game/center/plant.js'

function begin(...args) {
  const s = startLive(...args)
  s.started = true
  return s
}

function until(s, time) {
  while (s.time < time && !s.finished) tick(s)
  assert.equal(s.time, time)
}

function open(s) {
  const c = selected(s)
  if (!s.opened) for (const target of c.targets) assert.ok(mark(s, target))
  assert.ok(s.opened)
  return c
}

// Read the paperwork independently of the generated answer key.
function read(call, seed, level) {
  const text = call.text
  const [a, b] =
    text
      .replace(/[BNE] \d{2}/g, '')
      .match(/\d+/g)
      ?.map(Number) ?? []
  switch (call.kind) {
    case 'intro':
      return String(a)
    case 'return':
      return String(a + b)
    case 'amend':
      return String(text.includes('boarded') ? a + b : a - b)
    case 'pair':
      return String(a + b - (text.includes('inspectors') ? 2 : 1))
    case 'wire': {
      const [sender, receiver] = text.match(/Boston|East|North/g)
      return text.includes('original back') ? sender : receiver
    }
    case 'final':
      if (text.includes('relief bus'))
        return text.includes('Ray takes it') ? 'No empty seats' : 'One empty seat'
      if (text.includes('night ledger'))
        return text
          .match(/22:\d{2}/g)
          .sort()
          .at(-1)
      return text.includes('unsigned') ? 'One still due' : 'All three signed'
    case 'dispute':
      return 'Leave open'
    case 'stamp':
    case 'copy': {
      assert.ok(call.frame < frameAt(call.at))
      assert.ok(text.includes(clock(level, call.frame * 2.6)))
      const row = atFrame(seed, call.frame, level).find((r) => heading(r) === call.tags[0])
      return stamp(row.value)
    }
    default:
      assert.fail(call.kind)
  }
}

test('seeded dispatches are solvable from their tags, printed clues and saved frames', () => {
  for (let seed = 0; seed < 16; seed++) {
    for (const [level, shift] of shifts.entries()) {
      const prior = { open: seed % 4 }
      const calls = dispatches(seed, level, prior)
      assert.deepEqual(dispatches(seed, level, prior), calls)
      assert.equal(calls.length, [10, 12, 14][level])
      assert.equal(calls.filter((c) => c.reply).length, shift.disputes)
      for (const [i, c] of calls.entries()) {
        assert.equal(c.id, i + 1)
        assert.ok(c.at >= (calls[i - 1]?.at ?? 0) && c.at < c.limit && c.limit <= length)
        assert.equal(new Set(c.options).size, 3)
        assert.ok(c.options.includes(c.finding))
        assert.equal(read(c, seed, level), c.finding)
        if (c.reply) assert.ok(c.options.includes(c.confirmed) && c.confirmed !== c.finding)
        const frame = atFrame(seed, frameAt(c.at), level)
        assert.equal(c.targets.length, c.kind === 'pair' ? 2 : 1)
        assert.deepEqual(
          c.tags.map((tag) => frame.find((r) => heading(r) === tag).id),
          c.targets,
        )
      }
    }
  }
})

test('selection excludes future and filed calls and cannot carry marks across cases', () => {
  const s = begin(42)
  assert.equal(assign(s, 2), false)
  assert.equal(arrive(s).length, 1)
  const first = open(s)
  assert.equal(file(s, first.finding), 'accepted')
  assert.equal(assign(s, 1), false)
  assert.equal(file(s, first.finding), 'invalid')
  const pair = s.calls.find((c) => c.kind === 'pair')
  until(s, pair.at)
  assert.ok(assign(s, pair.id))
  const [a, b] = pair.targets
  assert.equal(mark(s, 'unknown'), false)
  assert.ok(mark(s, b))
  mark(s, b)
  assert.deepEqual(s.marks, [b])
  assert.equal(file(s, pair.finding), 'invalid')
  assert.ok(assign(s, 2))
  assert.ok(assign(s, pair.id))
  assert.deepEqual(s.marks, [])
  assert.ok(mark(s, b))
  assert.ok(mark(s, a))
  assert.equal(file(s, pair.finding), 'accepted')
  assert.equal(pending(s).length, arrive(s).length - 2)
})

test('callbacks take six live seconds, release the desk and replace the provisional answer', () => {
  const s = begin(1963)
  const call = s.calls[1]
  until(s, call.at)
  assert.ok(assign(s, call.id))
  assert.equal(ring(s), false)
  open(s)
  assert.ok(ring(s))
  assert.equal(s.rings, 1)
  assert.equal(selected(s).id, 1)
  assert.equal(available(s).at(-1), call)
  assert.ok(assign(s, call.id))
  open(s)
  assert.equal(ring(s), false)
  until(s, call.at + 5)
  assert.ok(dialing(s, call))
  assert.equal(file(s, call.confirmed), 'invalid')
  assert.ok(tick(s).includes('reply'))
  assert.ok(hasReply(s, call))
  assert.equal(file(s, call.finding), 'wrong')
  assert.equal(file(s, call.confirmed), 'accepted')
  assert.equal(call.open, false)
  assert.equal(call.pages, call.size + 1)
  until(s, call.limit)
  assert.equal(result(s).resolved, 1)
  assert.equal(result(s).clean, 0)
})

test('a wrong answer blocks a callback and adds one correction sheet even after repeated guesses', () => {
  const s = begin(11)
  const call = s.calls[1]
  until(s, call.at)
  assert.ok(assign(s, call.id))
  open(s)
  assert.equal(file(s, 'invalid'), 'invalid')
  assert.equal(call.errors, 0)
  for (let i = 0; i < 2; i++) assert.equal(file(s, call.confirmed), 'wrong')
  assert.equal(ring(s), false)
  assert.equal(s.rings, 2)
  assert.deepEqual(call.misses, [call.confirmed])
  assert.equal(s.plant.jobs.length, 0)
  assert.equal(file(s, call.finding), 'accepted')
  assert.equal(call.open, true)
  assert.equal(s.plant.jobs[0].weight, 3)
  until(s, call.limit)
  assert.equal(result(s).errors, 1)
  assert.equal(result(s).open, 1)
})

test('the plant signs exactly on the deadline, and a second later earns only late credit', () => {
  for (const late of [0, 1]) {
    const s = begin(4)
    const c = open(s)
    until(s, c.limit - 14 + late)
    assert.equal(file(s, c.finding), 'accepted')
    assert.equal(result(s).signed, 0)
    until(s, c.limit - 1 + late)
    assert.equal(c.signed, null)
    assert.ok(tick(s).includes(late ? 'late' : 'signed'))
    assert.equal(s.plant.jobs[0].signedAt, c.signed)
    assert.equal(result(s).onTime, 1 - late)
    assert.equal(result(s).score, late ? 45 : 115)
  }
})

test('the closing tick counts a last signature but never drains unfinished work after time expires', () => {
  for (const delay of [0, 1]) {
    const s = begin(33)
    const final = s.calls.at(-1)
    until(s, length - 14 + delay)
    assert.ok(assign(s, final.id))
    assert.equal(file(s, open(s).finding), 'accepted')
    until(s, length - 1)
    assert.ok(tick(s).includes('end'))
    assert.equal(result(s).signed, 1 - delay)
    assert.equal(s.plant.elapsed, length)
    assert.deepEqual(advanceToEvent(s), [])
    assert.equal(s.plant.elapsed, length)
  }
})

test('a paused save preserves the clock, pending callback and work, and skip advances the same simulation', () => {
  const s = startLive(8)
  const initial = structuredClone(s)
  assert.deepEqual(tick(s), [])
  assert.deepEqual(advanceToEvent(s), [])
  assert.equal(aid(s, 0, true), false)
  assert.equal(mark(s, selected(s).targets[0]), false)
  assert.deepEqual(s, initial)
  s.started = true
  until(s, s.calls[1].at)
  assert.equal(file(s, open(s).finding), 'accepted')
  open(s)
  assert.ok(ring(s))
  const saved = JSON.stringify(s)
  const skipped = JSON.parse(saved)
  while (!s.finished) {
    let events = []
    while (!events.length && !s.finished) events = tick(s)
    assert.deepEqual(advanceToEvent(skipped), events)
    assert.deepEqual(skipped, s)
  }
  assert.equal(s.time, 240)
  assert.equal(result(s).stars, 0)
  assert.equal(promote(s, 'line'), null)
  assert.equal(assign(s, 2), false)
  assert.equal(aid(s, 0, true), false)
  assert.equal(ring(s), false)
  assert.equal(file(s, s.calls[1].confirmed), 'invalid')
  assert.deepEqual(tick(s), [])
  assert.deepEqual(advanceToEvent(s), [])
  assert.deepEqual(s, skipped)
})

test('a successful desk check adds 25s of help, and a failed check still spends an action', () => {
  const s = begin(2)
  assert.ok(aid(s, 2, true))
  assert.equal(plantReadout(s.plant).rates[2], 3)
  assert.equal(aid(s, 2, true), false)
  assert.equal(aid(s, 9, true), false)
  assert.ok(aid(s, 3, false))
  assert.ok(aid(s, 0, true))
  assert.equal(s.actions, 0)
  assert.equal(result(s).good, 2)
  assert.deepEqual(s.plant.boost, [25, 0, 25, 0])
  until(s, 65)
  assert.ok(lamp(s))
  assert.equal(favor(s, true), false)
  assert.ok(favor(s, false))
  assert.equal(lamp(s), false)
  assert.equal(aid(s, 2, true), false)
  const missed = begin(2)
  until(missed, 155)
  assert.equal(missed.favor, false)
  assert.equal(favor(missed, true), false)
})

// Spend seven simulated seconds on a new file and two on a returned call.
// All choices use live commands. Switch before the duty computer slows down.
function play(s, callbacks = true) {
  s.started = true
  let work = 0
  while (!s.finished) {
    if (lamp(s)) assert.ok(favor(s, true))
    const p = s.plant
    if (p.heat[p.duty === 'A' ? 0 : 1] >= 76) plantAction(p, 'duty', p.duty === 'A' ? 'B' : 'A')
    const c = selected(s)
    if (c && !dialing(s, c) && ++work >= (hasReply(s, c) ? 2 : 7)) {
      work = 0
      open(s)
      if (!callbacks || !ring(s)) {
        assert.equal(file(s, hasReply(s, c) ? c.confirmed : c.finding), 'accepted')
      }
    }
    tick(s)
  }
  return result(s)
}

test('career promotion stashes earned scores and favors, retry restores the original deal and grants', () => {
  const first = startLive(1963)
  assert.equal(promote(first, 'clerk'), null)
  const one = play(first)
  assert.equal(one.stars, 3)
  assert.ok(first.time < length)
  assert.equal(first.time, Math.max(...first.calls.map((c) => c.signed)))
  assert.equal(one.resolved, 2)
  assert.equal(one.open, 1)
  assert.equal(promote(first, 'unknown'), null)
  const second = promote(first, 'clerk')
  assert.deepEqual(second.previous, [one])
  assert.equal(total(second), one.score)
  assert.equal(second.rings, 3)
  assert.equal(second.calls[0].size, 2)
  assert.equal(plantReadout(second.plant).rates[1], 2)
  const pristine = structuredClone(second)
  const two = play(second)
  assert.equal(two.pass, true)
  assert.equal(two.open, 0)
  assert.equal(promote(second, 'clerk'), null)
  const replay = retry(second)
  assert.deepEqual(replay, pristine)
  assert.deepEqual(play(replay), two)
  assert.deepEqual(replay, second)

  const third = promote(second, 'terminal')
  assert.equal(third.actions, 5)
  assert.equal(third.rings, 2)
  assert.equal(third.calls[0].size, 1)
  assert.deepEqual(third.grants, ['clerk', 'terminal'])
  const three = play(third)
  assert.equal(three.pass, true)
  assert.equal(three.resolved, 3)
  assert.equal(three.open, 1)
  assert.equal(third.actions, 4)
  assert.equal(total(third), one.score + two.score + three.score)
  assert.equal(promote(third, 'line'), null)
})

test('leaving every dispute open costs more paper and caps stars even with a perfect deadline record', () => {
  const s = startLive(0)
  const r = play(s, false)
  assert.equal(r.open, 3)
  assert.equal(r.onTime, s.calls.length)
  assert.equal(r.stars, 2)
  assert.equal(s.rings, 2)
  for (const c of s.calls.filter((c) => c.reply)) assert.equal(c.pages, c.size + 1)
})

test('an identified callback stays open on return, and both signatures at press time earn the edition', () => {
  for (const lag of [0, 1]) {
    const s = begin(13)
    const e = s.editions[0]
    assert.equal(press(s), undefined)
    until(s, e.at + 14 + lag)
    assert.equal(press(s), e)
    const [first, second] = e.ids
    assert.ok(assign(s, second))
    const disputed = open(s)
    assert.ok(ring(s))
    assert.ok(assign(s, first))
    assert.equal(file(s, open(s).finding), 'accepted')
    until(s, e.at + 20 + lag)
    assert.ok(assign(s, second))
    assert.ok(hasReply(s, disputed))
    assert.ok(s.opened)
    assert.deepEqual(s.marks, disputed.targets)
    assert.equal(file(s, disputed.confirmed), 'accepted')
    until(s, e.due - 1)
    const events = tick(s)
    assert.ok(events.includes(lag ? 'slipped' : 'printed'))
    assert.equal(press(s), undefined)
    assert.equal(s.plant.boost[1], lag ? 0 : 25)
    tick(s)
    assert.equal(disputed.signed, e.due + lag)
    assert.equal(result(s).editions, lag ? 0 : 1)
    assert.equal(result(s).score, lag ? 255 : 330)
    assert.equal(result(s).onTime, 2)
  }
})

// A complete, unpaused route to all four bonuses. Each new call occupies
// seven clock ticks, each reply two. No inspection of future paperwork.
test('a prepared crew can make every edition with time to read the calls', () => {
  let s = startLive(4)
  for (const upgrade of ['clerk', 'line', null]) {
    s.started = true
    let work = 0
    while (!s.finished) {
      const p = s.plant
      if (s.level === 1 && press(s)?.at === s.time) assert.ok(assign(s, 7))
      const c = selected(s)
      if (lamp(s)) assert.ok(favor(s, true))
      if (p.heat[p.duty === 'A' ? 0 : 1] >= 76) plantAction(p, 'duty', p.duty === 'A' ? 'B' : 'A')
      if (c && !dialing(s, c) && ++work >= (hasReply(s, c) ? 2 : 7)) {
        open(s)
        // Leave one earlier dispute open to save a callback for the last pair.
        if ((s.level === 2 && c.id === 9) || !ring(s)) {
          assert.equal(file(s, hasReply(s, c) ? c.confirmed : c.finding), 'accepted')
        }
        work = 0
      }
      if (press(s)?.at === s.time - 10) {
        assert.ok(aid(s, 3, true))
        assert.ok(aid(s, 0, true))
      }
      tick(s)
    }
    assert.equal(result(s).stars, 3)
    assert.equal(result(s).editions, s.level === 2 ? 2 : 1)
    if (upgrade) s = promote(s, upgrade)
  }
  const last = s.editions.at(-1)
  assert.equal(last.due - last.at, 40)
  assert.equal(Math.max(...last.ids.map((id) => s.calls[id - 1].signed)), last.due - 1)
})
