import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, create, DAY, END, issue, nextStop, restore, save } from '../../game/center/picture-model.js'
import { latest, onCall, reportUnknown, tickIncidents } from '../../game/center/incident-model.js'
import { consoleSlip } from '../../game/center/picture-console.js'

function review(day, draw, sector = true) {
  const s = create()
  const seed = draw << (day === 6 ? 8 : 16)
  assert.ok(issue(s, 'scenario', (sector ? 'sector/' : 'flight/') + seed))
  s.watch = s.wire = day
  s.time = day * DAY + 9000
  s.contacts[0].code = 'RPT'
  reportUnknown(s, s.contacts[0].id)
  return s
}

test('Saturday inherits actual flying time and the speed of the two-sector records search', () => {
  const watches = [true, false].map((staff) => {
    const s = create(44)
    const send = (key, value) => assert.ok(issue(s, key, value), [s.time, key, value].join(' '))
    send('scenario', 'sector/0')
    send('mode', 'quiet')
    send('delegate')
    for (let i = 0; i < 120 && !s.done; i++) {
      if (onCall(s)) {
        const c = latest(s)
        if (c.day === 11) break
        if (c.phase === 'flight') {
          advance(s, END)
          send('air', 'finish')
        } else if (c.phase === 'verdict') send('decide', 'resume')
        else if (c.day === 6) send('decide', staff ? 'phones' : 'stay')
        else send('decide', staff ? 'send' : 'keep')
      } else if (s.alerts.length) send('ack')
      else if (!s.tour.auto) send('delegate')
      else nextStop(s)
    }
    assert.equal(latest(s).day, 11)
    send('air', 'neighbor')
    assert.deepEqual(restore(save(s)), s)
    const { planes, due } = latest(s).flight
    return {
      clocks: planes
        .slice(1)
        .map((p) => p.left)
        .sort((a, b) => a - b),
      delay: due - s.time,
    }
  })
  const [extra, regular] = watches
  assert.equal(extra.clocks[0] - regular.clocks[0], 12)
  assert.equal(extra.clocks[1], regular.clocks[1])
  assert.ok(extra.delay < regular.delay)
})

for (const [day, seat, extra, rest, flag, cost] of [
  [6, 'Watch supervisor', 'phones', 'stay', 'reliefCrew', 12],
  [8, 'Regional command', 'send', 'keep', 'crossCheck', 10],
]) {
  test(seat + ' assigns a watch, then learns only what that watch could establish', () => {
    for (const draw of [0, 1, 2]) {
      for (const overtime of [true, false]) {
        const s = review(day, draw)
        const c = latest(s)
        const fatigue = s.world.fatigue.slice()
        s.lines = 0
        assert.match(consoleSlip(s), new RegExp(seat))
        assert.doesNotMatch(consoleSlip(s), /Soviet|bomber|wife|briefing/)
        assert.equal(issue(s, 'decide', 'alert'), false)
        assert.ok(issue(s, 'decide', overtime ? extra : rest))
        assert.equal(issue(s, 'decide', overtime ? rest : extra), false)
        assert.equal(s.lines, 0)
        assert.equal(s.crisis[flag], overtime)
        assert.deepEqual(
          s.world.fatigue,
          fatigue.map((n) => n + (overtime ? cost : -6)),
        )
        s.time = c.due - 1
        tickIncidents(s)
        assert.equal(c.phase, 'waiting')
        assert.equal(c.report, undefined)
        s.time++
        tickIncidents(s)
        assert.equal(c.phase, 'verdict')
        if (draw === 0 && overtime) assert.match(consoleSlip(s), /Soviet bomber/)
        else if (draw === 1 && !overtime) assert.match(consoleSlip(s), /U.S. flight/)
        else {
          assert.match(consoleSlip(s), /Still unidentified/)
          assert.doesNotMatch(consoleSlip(s), /Soviet|U.S. flight/)
        }
        assert.ok(issue(s, 'decide', 'resume'))
        assert.equal(s.crisis[flag], overtime)
        assert.equal(s.contacts[0].incident, undefined)
      }
    }
  })

  test(seat + ' honors a previous assignment pending when a save is upgraded', () => {
    const s = review(day, 0, false)
    assert.ok(issue(s, 'decide', extra))
    assert.ok(issue(s, 'sector'))
    s.time = latest(s).due
    tickIncidents(s)
    assert.equal(s.crisis[flag], undefined)
    assert.equal(s.crisis[day === 6 ? 'families' : 'correction'], true)
  })
}
