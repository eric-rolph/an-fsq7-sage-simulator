import test from 'node:test'
import assert from 'node:assert/strict'
import {
  active,
  advance,
  briefing,
  canOrder,
  career,
  decision,
  eta,
  load,
  next,
  nights,
  open,
  orders,
  result,
  retry,
  save,
  send,
  started,
  supported,
} from '../../game/center/sector-model.js'
import { stories, alternates } from '../../game/center/sector-stories.js'

const dates = [19621022, 20261215, 20270101, 20280229]
const desks = ['idDesk', 'liaison']
const issue = (s, ...cmd) => assert.equal(send(s, ...cmd), true, 'Rejected ' + cmd + ' at ' + s.time)

test('authored and daily casts have unique, reachable cases and retain the teaching sequence', () => {
  const cases = [...stories, ...alternates].flat()
  assert.equal(new Set(cases.map((t) => t.id)).size, cases.length)
  for (const t of cases) {
    assert.match(t.id, /^[AC-Z]\d\d$/)
    assert.ok([...desks, 'both'].includes(t.proof))
    assert.ok(Object.hasOwn(orders, t.answer))
    for (const field of ['lead', 'name', ...desks, 'after']) assert.ok(t[field].trim())
  }
  const seen = new Set()
  for (const seed of [0, ...dates, 1, 0xffffffff, ...Array.from({ length: 50 }, (_, i) => i * 7919)]) {
    for (const [w, n] of nights.entries()) {
      const { deck } = started(seed, w)
      assert.deepEqual(
        deck.map((t) => t.at),
        n.at,
      )
      assert.equal(new Set(deck.map((t) => t.id)).size, n.at.length)
      assert.deepEqual(deck, started(seed, w).deck)
      if (!seed)
        assert.deepEqual(
          deck.map((t) => t.id),
          stories[w].map((t) => t.id),
        )
      if (!w)
        assert.deepEqual(
          deck.slice(0, 4).map((t) => t.answer),
          ['known', 'unknown', 'help', 'handoff'],
        )
      deck.forEach((t) => seen.add(t.id))
    }
  }
  assert.equal(seen.size, cases.length)
})

test('a lucky guess with the wrong witness earns no credit and a closed report cannot be changed', () => {
  const s = started(),
    t = s.tracks[0]
  assert.equal(send(s, 'file', t.id, t.answer), false)
  assert.equal(send(s, 'rush', 'Z00', 'liaison'), false)
  assert.equal(send(s, 'ask', t.id, 'plant'), false)
  assert.equal(s.tape.length, 0)
  issue(s, 'ask', t.id, 'liaison')
  assert.equal(send(s, 'ask', t.id, 'liaison'), false)
  advance(s, eta(s, t, 'liaison'))
  assert.ok(canOrder(t))
  assert.ok(!supported(t))
  issue(s, 'ask', t.id, 'idDesk')
  issue(s, 'file', t.id, t.answer)
  assert.equal(s.reports[0].right, false)
  assert.equal(s.reports[0].score, 0)
  assert.equal(s.queue.length, 0)
  assert.equal(send(s, 'ask', t.id, 'idDesk'), false)
  assert.equal(send(s, 'file', t.id, t.answer), false)
})

test('two-source decisions need both callbacks and the second one relights the call', () => {
  const s = started(0, 1)
  advance(s, s.deck.find((t) => t.proof === 'both').at)
  const t = s.tracks.find((t) => t.proof === 'both')
  for (const d of desks) {
    assert.equal(supported(t), false)
    issue(s, 'ask', t.id, d)
    assert.ok(t.pending)
    advance(s, eta(s, t, d))
    assert.ok(t.unread)
    issue(s, 'read', t.id)
    assert.equal(t.unread, false)
  }
  assert.ok(supported(t))
  issue(s, 'file', t.id, t.answer)
  assert.equal(s.reports.at(-1).right, true)
})

function checkForecast(s, t, d) {
  const before = structuredClone(s)
  const wait = eta(s, t, d)
  assert.deepEqual(s, before)
  assert.ok(wait > 0)
  advance(s, wait - 1)
  assert.equal(t.replies[d], undefined)
  advance(s)
  assert.equal(t.replies[d], s.time)
  assert.equal(eta(s, t, d), 0)
}

test('the forecast follows walking crew, machine changeover, and a dispute ahead in the queue', () => {
  const s = started()
  const t = s.tracks[0]
  issue(s, 'crew', 'liaison')
  assert.equal(active(s, 'liaison'), false)
  assert.equal(send(s, 'crew', 'plant'), false)
  issue(s, 'ask', t.id, 'liaison')
  checkForecast(s, t, 'liaison')
  assert.ok(active(s, 'liaison'))
  issue(s, 'swap')
  assert.equal(send(s, 'swap'), false)
  const wait = eta(s, t, 'idDesk')
  issue(s, 'ask', t.id, 'idDesk')
  assert.equal(eta(s, t, 'idDesk'), wait)
  checkForecast(s, t, 'idDesk')
  assert.equal(s.duty, 1)
  advance(s, t.due - s.time - 1)
  const nextTrack = s.tracks[1]
  issue(s, 'ask', nextTrack.id, 'liaison')
  checkForecast(s, nextTrack, 'liaison')
  assert.equal(s.reports[0].order, null)
})

test('priority moves a job ahead of a queue and spends one line per upgrade', () => {
  const s = started()
  advance(s, s.deck[1].at)
  const [a, b] = s.tracks
  for (const t of [a, b]) issue(s, 'ask', t.id, 'liaison')
  const wait = eta(s, b, 'liaison'),
    lines = s.lines
  issue(s, 'rush', b.id, 'liaison')
  assert.equal(send(s, 'rush', b.id, 'liaison'), false)
  assert.equal(s.lines, lines - 1)
  assert.ok(eta(s, b, 'liaison') < wait)
  checkForecast(s, b, 'liaison')
  assert.ok(a.pending)
})

test('a forced changeover holds the regular ID queue while a priority call can still get through', () => {
  const s = started()
  const t = s.tracks[0]
  s.heat[s.duty] = 99
  issue(s, 'ask', t.id, 'idDesk')
  advance(s)
  assert.equal(s.stalls, 1)
  assert.ok(s.switching)
  const regular = structuredClone(s)
  assert.ok(eta(regular, regular.tracks[0], 'idDesk') > regular.switching)
  issue(s, 'rush', t.id, 'idDesk')
  checkForecast(s, t, 'idDesk')
  assert.ok(s.switching)
  checkForecast(regular, regular.tracks[0], 'idDesk')
  assert.equal(regular.duty, 1)
})

test('director choices expire, temporarily change capacity and pay out on schedule', () => {
  for (const [w, n] of nights.entries()) {
    const s = started(0, w)
    assert.equal(send(s, 'choose', 0), false)
    advance(s, n.decision)
    const kept = structuredClone(s)
    issue(kept, 'choose', 1)
    assert.equal(kept.penalty, null)
    issue(s, 'choose', 0)
    assert.equal(s.penalty, ['liaison', 'spare', 'idDesk'][w])
    assert.equal(send(s, 'choose', 1), false)
    if (w === 1) assert.equal(send(s, 'crew', 'plant'), false)
    if (w === 2) assert.ok(s.lines > kept.lines)
    advance(s, s.until - s.time - 1)
    assert.ok(s.penalty)
    advance(s)
    assert.equal(s.penalty, null)
    if (!w) assert.ok(s.lines > kept.lines)
    const missed = started(0, w)
    advance(missed, n.briefAt)
    assert.equal(send(missed, 'choose', 1), false)
  }
})

test('briefing is a single commitment, and a missed or mistaken mark cannot be sent again', () => {
  const s = started()
  const { id, due } = briefing(s)
  assert.equal(send(s, 'show', id), false)
  advance(s, nights[0].briefAt)
  assert.equal(send(s, 'show', s.tracks[0].id), false)
  const wrong = structuredClone(s),
    late = structuredClone(s)
  issue(wrong, 'show', id === 'B10' ? 'B11' : 'B10')
  assert.equal(wrong.brief, 'wrong')
  advance(late, due - late.time)
  assert.equal(late.brief, 'missed')
  issue(s, 'show', id)
  assert.ok(result(s).command)
  assert.ok(s.lines > wrong.lines)
  for (const run of [s, wrong, late]) assert.equal(send(run, 'show', id), false)
})

test('unattended watches fail and jumping from event to event produces the same log', () => {
  for (const w of nights.keys()) {
    const fast = started(0, w),
      real = started(0, w)
    advance(real, 200)
    const events = []
    while (!fast.done && fast.time < 200) {
      advance(fast, 200, true)
      events.push(...fast.events)
    }
    assert.deepEqual({ ...fast, events }, real)
    assert.equal(result(real).stars, 0)
    assert.equal(real.reports.length, real.deck.length)
    assert.equal(real.queue.length, 0)
    assert.equal(send(real, 'swap'), false)
  }
})

test('even with all evidence and a correct briefing, repeating any one answer fails the watch', () => {
  for (const seed of [0, ...dates]) {
    for (const w of nights.keys()) {
      for (const order of Object.keys(orders)) {
        const s = started(seed, w)
        while (!s.done && s.time < 200) {
          if (decision(s)) issue(s, 'choose', 1)
          if (s.brief === 'waiting') issue(s, 'show', briefing(s).id)
          for (const t of open(s)) {
            if (s.time === t.at) for (const d of desks) issue(s, 'ask', t.id, d)
            if (t.replies.idDesk && t.replies.liaison) issue(s, 'file', t.id, order)
          }
          advance(s)
        }
        assert.ok(s.done)
        assert.equal(result(s).passed, false, order + ' passed watch ' + w + ' on seed ' + seed)
      }
    }
  }
})

// This scheduler knows the story outcomes. Leave a few seconds for reading,
// prioritise slow calls, and change computers before a forced stall.
function work(s, choice, stop = 200) {
  while (!s.done && s.time < stop) {
    if (decision(s)) issue(s, 'choose', choice)
    if (s.brief === 'waiting') issue(s, 'show', briefing(s).id)
    if (s.heat[s.duty] >= 70 && !s.switching) issue(s, 'swap')
    for (const t of open(s)) {
      if (s.time === t.at + 1) {
        for (const d of t.proof === 'both' ? desks : [t.proof]) {
          issue(s, 'ask', t.id, d)
          if (s.lines && eta(s, t, d) >= 9) issue(s, 'rush', t.id, d)
        }
      }
      if (supported(t) && s.time - Math.max(...Object.values(t.replies)) >= 3)
        issue(s, 'file', t.id, t.answer)
    }
    advance(s)
  }
}

test('all three watches can earn top marks across daily deals and restore from inputs alone', () => {
  for (const seed of [0, ...dates]) {
    let run = career(seed)
    for (const w of nights.keys()) {
      const { s } = run
      assert.equal(s.watch, w)
      if (w === 2) assert.equal(s.extra, seed % 2 === 0)
      work(s, seed % 2)
      assert.equal(result(s).stars, 3, 'seed ' + seed + ' watch ' + w)
      const restored = load(save(run))
      assert.deepEqual(result(restored.s), result(s))
      assert.deepEqual(restored.s.activity, s.activity)
      assert.equal(save(restored), save(run))
      run = restored
      assert.equal(next(run), w !== 2)
    }
    const deck = run.s.deck,
      prior = run.s.prior
    retry(run)
    assert.deepEqual(run.s.deck, deck)
    assert.deepEqual(run.s.prior, prior)
    assert.equal(run.s.time, 0)
    assert.equal(run.s.tape.length, 0)
  }
})

test('resume retains unfinished calls and rejects tampered history', () => {
  const run = career()
  work(run.s, 1, 2)
  assert.ok(run.s.queue.length)
  const saved = save(run)
  const resumed = load(saved)
  work(run.s, 1)
  work(resumed.s, 1)
  assert.deepEqual(resumed, run)
  const raw = JSON.parse(saved)
  for (const patch of [
    { version: 0 },
    { seed: -1 },
    { past: [raw.current] },
    { current: { time: 201, tape: [] } },
    {
      current: {
        time: 2,
        tape: [
          [1, 'swap'],
          [0, 'crew', 'plant'],
        ],
      },
    },
    { current: { time: 2, tape: [[1, 'file', 'A17', 'known']] } },
    { current: { time: 2, tape: [[3, 'swap']] } },
  ])
    assert.throws(() => load(JSON.stringify({ ...raw, ...patch })))
})

test('only Northeast 63 can relay R36, replacing the pending Liaison call while ID keeps working', () => {
  const run = career()
  const { s } = run
  advance(s, s.deck.find((t) => t.id === 'R36').at)
  const t = s.tracks.find((t) => t.id === 'R36')
  issue(s, 'ask', 'R36', 'idDesk')
  issue(s, 'ask', 'R36', 'liaison')
  const before = save(run)
  assert.equal(send(s, 'relay', 'R36', 'B11'), false)
  assert.equal(save(run), before)
  assert.deepEqual(t.replies, {})
  assert.equal(s.queue.length, 2)

  issue(s, 'relay', 'R36', 'B10')
  assert.equal(t.relayed, true)
  assert.equal(t.unread, true)
  assert.equal(t.replies.liaison, s.time)
  assert.equal(t.pending, true)
  assert.equal(supported(t), false)
  assert.deepEqual(
    s.queue.map((q) => q.desk),
    ['idDesk'],
  )
  assert.equal(send(s, 'relay', 'R36', 'B10'), false)
  assert.equal(send(s, 'ask', 'R36', 'liaison'), false)
  assert.deepEqual(load(save(run)).s.tracks, s.tracks)
  advance(s, eta(s, t, 'idDesk'))
  assert.equal(t.pending, false)
  assert.ok(supported(t))
  issue(s, 'file', t.id, 'known')
  assert.ok(s.reports.at(-1).right)
})
