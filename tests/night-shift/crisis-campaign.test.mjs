import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advance,
  answered,
  booked,
  briefing,
  campaign,
  canOrder,
  decision,
  eta,
  open,
  relieve,
  result,
  resume,
  send,
  serialize,
  supported,
} from '../../game/center/sector-model.js'
import { changeTime, jobCost, morale, summary } from '../../game/center/crisis-world.js'

const issue = (s, ...cmd) =>
  assert.equal(send(s, ...cmd), true, 'Rejected ' + cmd + ' on day ' + s.watch + ' at ' + s.time)

// Knows which desk has the answer. Allow a second to pick up a call and
// two more to read it. Only issue legal player commands, even during a rush.
function play(s) {
  while (!s.done && s.time < 200) {
    if (decision(s)) issue(s, 'choose', s.plan.policy === 'phones' && !s.lines ? 1 : 0)
    if (s.brief === 'waiting') issue(s, 'show', briefing(s).id)
    if (s.heat[s.duty] >= 70 && !s.switching) issue(s, 'swap')
    for (const t of open(s)) {
      if (s.time === t.at + 1) {
        for (const desk of t.proof === 'both' ? ['idDesk', 'liaison'] : [t.proof]) {
          if (booked(s, t, desk) || answered(t, desk)) continue
          if (desk === 'liaison' && t.relay) issue(s, 'relay', t.id, t.relay[0])
          else {
            issue(s, 'ask', t.id, desk)
            if (s.lines && eta(s, t, desk) >= 12) issue(s, 'rush', t.id, desk)
          }
        }
      }
      if (supported(t) && s.time - Math.max(...Object.values(t.replies)) >= 2)
        issue(s, 'file', t.id, t.answer)
    }
    advance(s)
  }
  assert.ok(s.done)
}

function onDay(day, seed = 0) {
  const run = campaign(seed)
  while (run.s.watch < day) {
    play(run.s)
    assert.ok(relieve(run, run.s.watch % 2))
  }
  return run
}

function reload(run) {
  const data = serialize(run)
  const restored = resume(data)
  assert.equal(serialize(restored), data)
  // events is the last frame's delivery buffer. activity is the full log.
  assert.deepEqual({ ...restored.s, events: [] }, { ...run.s, events: [] })
  return restored
}

test('all thirteen watches can earn three stars and the journal reproduces the archive and live world', () => {
  const weather = new Set()
  let returns = 0
  for (const seed of [0, 54, 19621016, 0xffffffff]) {
    let run = campaign(seed)
    const archive = []
    for (let day = 0; day < 13; day++) {
      const { s } = run
      assert.equal(s.watch, day)
      assert.equal(s.world.day, day)
      assert.equal(s.plan.dates, 16 + day + ' OCT 62')
      assert.equal(s.activity[0].voice, 'day' + day)
      assert.deepEqual(s.prior, archive)
      weather.add(s.world.weather)
      play(s)
      assert.equal(result(s).stars, 3, 'day ' + day + ' seed ' + seed)
      assert.equal(s.reports.length, s.deck.length)
      assert.equal(s.world.missed, 0)
      for (const t of s.tracks.filter((t) => t.origin === 'return')) {
        const outward = s.tracks.find((other) => other.id === t.sourceId)
        assert.equal(outward.filed, 'known')
        assert.equal(outward.name, t.name)
        assert.ok(outward.stamp < t.at)
        returns++
      }
      const order = day % 2
      archive.push({ ...summary(s), order })
      assert.equal(relieve(run, order), day < 12)
      if (day === 5 || day === 12) run = reload(run)
    }
    assert.equal(run.past.length, 12)
    assert.equal(run.s.activity.at(-1).voice, 'farewell')
    const reports = archive.flatMap((day) => day.reports)
    assert.equal(run.s.world.saved, reports.filter((r) => r.filed === 'help').length)
    assert.equal(run.s.world.handoffs, reports.filter((r) => r.filed === 'handoff').length)
    assert.ok(archive[11].pressure > archive[0].pressure && archive[11].pressure > archive[12].pressure)
    assert.ok(!serialize(run).includes('Atlantic 42'))
  }
  assert.deepEqual(weather, new Set(['clear', 'rain', 'fog', 'wind']))
  assert.ok(returns > 0)
})

test('unattended watches finish, leave real consequences and allow relief after a failed day', () => {
  for (const seed of [1, 19621028]) {
    const run = campaign(seed)
    let total = 0
    for (let day = 0; day < 13; day++) {
      const { s } = run
      const jumped = structuredClone(s)
      advance(s, 200)
      while (!jumped.done && jumped.time < 200) advance(jumped, 200, true)
      assert.ok(s.done)
      assert.deepEqual(jumped.activity, s.activity)
      assert.deepEqual(jumped.world, s.world)
      assert.equal(s.brief, 'missed')
      assert.equal(result(s).stars, 0)
      total += s.deck.length
      assert.equal(s.world.missed, total)
      assert.ok(s.world.backlog.length > 0)
      assert.equal(relieve(run, 0), day < 12)
    }
    assert.equal(run.s.world.trust, 0)
    assert.equal(reload(run).s.prior.length, 12)
  }
})

test('clearing reviews leaves genuinely unknown cases for the next crew and preserves the old name', () => {
  const run = campaign()
  play(run.s)
  const original = run.s.tracks[1]
  assert.equal(original.filed, 'unknown')
  assert.ok(original.correct)
  assert.ok(relieve(run, 2))
  const t = run.s.tracks[0]
  assert.equal(t.origin, 'amend')
  assert.equal(t.name, original.name)
  assert.notEqual(t.id, original.id)
  assert.equal(t.history.id, original.id)
  assert.equal(t.history.kind, 'unknown')
  assert.equal(run.s.world.cleared, 0)
  play(run.s)
  assert.ok(run.s.world.cleared > 0)
  assert.ok(relieve(run, 0))
  const [first, second] = reload(run).s.prior
  assert.equal(second.reports[0].origin, first.reports[1].id)
})

test('overnight orders trade recovery, machine wear, reviews and lines without rerolling the weather', () => {
  const run = campaign()
  assert.equal(relieve(run, 0), false)
  advance(run.s, 200)
  const [rest, service, records, phones] = [0, 1, 2, 3].map((order) => {
    const fork = structuredClone(run)
    assert.ok(relieve(fork, order))
    return reload(fork).s
  })
  assert.equal(new Set([rest, service, records, phones].map((s) => s.world.weather)).size, 1)
  assert.ok(morale(rest.world) > morale(service.world))
  assert.ok(Math.max(...service.world.wear) < Math.max(...rest.world.wear))
  assert.ok(records.world.cleared > 0)
  assert.ok(records.world.worry < rest.world.worry)
  assert.ok(records.world.trust > rest.world.trust)
  assert.ok(records.world.pressure < rest.world.pressure)
  assert.equal(phones.lines, rest.lines + 2)
  assert.equal(phones.world.favors, rest.world.favors + 1)
  assert.equal(phones.world.reserve, 0)
})

test('the forecast across the October 22 switchboard surge and a late report is pure and accurate', () => {
  const run = onDay(6)
  advance(run.s, run.s.plan.decision - 1)
  for (const rush of [false, true]) {
    const { s } = structuredClone(run)
    const t = open(s).at(-1)
    const before = structuredClone(s)
    const regular = eta(s, t, 'liaison')
    assert.deepEqual(s, before)
    issue(s, 'ask', t.id, 'liaison')
    assert.equal(eta(s, t, 'liaison'), regular)
    if (rush) issue(s, 'rush', t.id, 'liaison')
    const pending = structuredClone(s)
    const wait = eta(s, t, 'liaison')
    assert.deepEqual(s, pending)
    if (rush) assert.ok(wait < regular)
    advance(s, wait - 1)
    assert.equal(t.replies.liaison, undefined)
    advance(s)
    assert.equal(t.replies.liaison, s.time)
    assert.equal(eta(s, t, 'liaison'), 0)
    if (!rush) assert.ok(s.world.missed)
  }
})

test('weather and fatigue slow calls, wear affects Identification, and an exhausted shop changes over more slowly', () => {
  const { s } = campaign()
  const id = jobCost(s, 'idDesk'),
    phone = jobCost(s, 'liaison'),
    swap = changeTime(s)
  s.world.weather = 'fog'
  assert.ok(jobCost(s, 'idDesk') > id && jobCost(s, 'liaison') > phone)
  s.world.weather = 'clear'
  s.world.wear = [90, 90]
  assert.ok(jobCost(s, 'idDesk') > id)
  assert.equal(jobCost(s, 'liaison'), phone)
  const worn = changeTime(s)
  assert.ok(worn > swap)
  const delay = eta(s, s.tracks[0], 'liaison')
  s.world.fatigue = [90, 90, 90]
  assert.ok(eta(s, s.tracks[0], 'liaison') > delay)
  assert.ok(changeTime(s) > worn)
  issue(s, 'swap')
  assert.equal(s.switching, changeTime(s))
})

test('every command policy has distinct consequences and a choice can only be made once', () => {
  const run = campaign()
  for (let day = 0; day < 13; day++) {
    const { s } = run
    assert.equal(send(s, 'choose', 0), false)
    advance(s, s.plan.decision)
    const other = structuredClone(s)
    issue(s, 'choose', 0)
    issue(other, 'choose', 1)
    assert.equal(send(s, 'choose', 1), false)
    const a = s.world,
      b = other.world
    switch (s.plan.policy) {
      case 'phones':
        assert.equal(s.lines, other.lines - 1)
        assert.ok(a.worry < b.worry)
        break
      case 'records':
        assert.ok(a.fatigue[0] > b.fatigue[0])
        break
      case 'loan':
        assert.equal(s.penalty, 'spare')
        assert.ok(s.deck.length < other.deck.length)
        break
      case 'desk':
        assert.equal(s.penalty, 'idDesk')
        assert.ok(s.lines > other.lines)
        break
      case 'shop':
        assert.ok(Math.max(...a.wear) <= Math.max(...b.wear))
        assert.ok(a.fatigue[2] > b.fatigue[2])
        break
      case 'teach':
        assert.equal(s.penalty, 'liaison')
        assert.ok(a.skill[0] > b.skill[0])
        break
      case 'home':
        assert.equal(s.penalty, 'liaison')
        assert.ok(a.fatigue[1] < b.fatigue[1])
        break
      case 'release':
        assert.equal(s.penalty, 'spare')
        assert.equal(s.lines + 2, other.lines)
        break
      default:
        assert.fail(s.plan.policy)
    }
    advance(s, 200)
    assert.equal(relieve(run, 0), day !== 12)
  }
})

test('the first relay on a paused watch counts even when the clock reads zero', () => {
  const run = onDay(2, 54)
  const { s } = run,
    t = s.tracks[0]
  assert.ok(t.relay)
  issue(s, 'relay', t.id, t.relay[0])
  assert.equal(t.replies.liaison, 0)
  assert.ok(canOrder(t))
  assert.equal(eta(s, t, 'liaison'), 0)
  assert.equal(send(s, 'relay', t.id, t.relay[0]), false)
  assert.equal(send(s, 'ask', t.id, 'liaison'), false)
  issue(s, 'ask', t.id, 'idDesk')
  advance(s, eta(s, t, 'idDesk'))
  assert.ok(supported(t))
  issue(s, 'file', t.id, t.answer)
  assert.ok(reload(run).s.reports[0].right)
})

test('a favor buys two priority calls while a break ties up the spare and helps the most tired operator', () => {
  const run = campaign()
  const { s } = run
  const favor = structuredClone(s)
  issue(favor, 'assist', 'favor')
  assert.equal(favor.lines, s.lines + 2)
  assert.equal(favor.world.favors, s.world.favors - 1)
  const tired = s.world.fatigue.indexOf(Math.max(...s.world.fatigue))
  issue(s, 'assist', 'rest')
  assert.ok(s.world.fatigue[tired] < favor.world.fatigue[tired])
  assert.equal(send(s, 'crew', 'plant'), false)
  assert.equal(send(s, 'assist', 'overtime'), false)
  advance(s, s.moving)
  issue(s, 'crew', 'plant')
  reload(run)
})

test('a single assist persists mid-call and replay rejects invalid times, orders or incomplete handovers', () => {
  const run = onDay(2)
  const { s } = run
  issue(s, 'ask', s.tracks[0].id, 'liaison')
  const before = structuredClone(s)
  issue(s, 'assist', 'overtime')
  assert.ok(s.queue[0].left < before.queue[0].left)
  assert.ok(morale(s.world) < morale(before.world))
  assert.equal(s.lines, before.lines + 2)
  assert.equal(send(s, 'assist', 'favor'), false)
  const copy = reload(run)
  play(copy.s)
  play(s)
  assert.deepEqual(copy, run)
  const journal = JSON.parse(serialize(run))
  const entry = journal.past[0]
  for (const patch of [
    { seed: -1 },
    { version: 1 },
    { past: Array(13).fill(entry) },
    { past: [{ ...entry, order: 4 }] },
    { past: [{ time: 0, tape: [], order: 0 }] },
    { current: { time: 201, tape: [] } },
  ]) {
    assert.throws(() => resume(JSON.stringify({ ...journal, ...patch })))
  }
})

test('the other shifts have an hourly record, and extra phones absorb congestion before the next watch', () => {
  const run = onDay(10)
  play(run.s)
  const fork = structuredClone(run)
  assert.ok(relieve(run, 0))
  assert.ok(relieve(fork, 3))
  const { flow, handled, waiting } = run.s.world.off
  assert.equal(flow.length, 24)
  assert.equal(flow[0].local, 20)
  assert.equal(flow.at(-1).local, 19)
  assert.equal(
    flow.reduce((n, h) => n + h.calls, 0),
    handled + waiting,
  )
  assert.ok(fork.s.world.off.waiting <= waiting)
  assert.ok(fork.s.world.off.handled >= handled)
  reload(run)
  reload(fork)
})
test('a call from division responds to an exhausted operator and can get her relief', () => {
  const s = campaign().s
  s.world.fatigue[0] = 85
  advance(s, s.plan.briefAt)
  assert.equal(briefing(s).aid, 'crew')
  const before = s.world.fatigue[0]
  issue(s, 'show', briefing(s).id)
  assert.equal(s.world.fatigue[0], before - 12)
})

test('a family line, a loan and training have consequences six days later, even across saves', () => {
  for (const choice of [0, 1]) {
    let run = campaign()
    for (let day = 0; day < 12; day++) {
      if (day === 6 || day === 8 || day === 11) run = reload(run)
      const s = run.s
      advance(s, s.plan.decision)
      if (day === 6) assert.equal(s.plan.phoneDelay, choice === 0 ? 2 : 5)
      if (day === 8 || day === 11) {
        issue(s, 'choose', 0)
        assert.equal(s.until - s.time, day === 8 ? (choice === 0 ? 12 : 24) : choice === 0 ? 6 : 19)
        assert.ok(summary(s).memory)
      } else if ([0, 2, 5].includes(day)) issue(s, 'choose', choice)
      advance(s, 200)
      assert.ok(relieve(run, 0))
    }
  }
})
