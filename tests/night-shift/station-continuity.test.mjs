import test from 'node:test'
import assert from 'node:assert/strict'
import {
  create,
  current,
  advance,
  nextStop,
  issue,
  save,
  restore,
  END,
  DAY,
} from '../../game/center/picture-model.js'
import { touchOpening } from '../../game/center/midnight.js'
import { latest, onCall } from '../../game/center/incident-model.js'
import { frame } from '../../game/center/picture-console.js'
import { observer, toLine } from '../../game/center/sector-flight.js'

const send = (s, key, v) => assert.ok(issue(s, key, v), [s.time, key, v].join(' '))
function act(s, ...orders) {
  for (const order of orders) send(s, 'air', order)
}
function replay(s) {
  const copy = restore(save(s))
  assert.deepEqual(copy, s)
  return copy
}
function begin(seed = 0, scenario = 64, station = true) {
  const s = create(seed)
  send(s, 'scenario', 'sector/' + scenario)
  if (station) send(s, 'station')
  touchOpening(s, '47')
  send(s, 'file', 'post')
  nextStop(s)
  return s
}
function land(s) {
  act(s, 'guard')
  advance(s, END)
  act(s, 'finish')
  if (s.crisis.station) assert.ok(!frame(s, {}).records.some((p) => p.id === latest(s).id))
}

test('Both copies of AF261 are selectable at every sky rotation. Zooming follows the same plane.', () => {
  for (let seed = 0; seed < 1531; ++seed) {
    const s = begin(seed)
    const check = () => {
      const marks = frame(s, {}).records
      const mark = marks.find((p) => p.id === '59')
      assert.deepEqual(
        marks.filter((p) => p.lines.includes('AF261')).map((p) => p.id),
        ['47', '59'],
      )
      for (const p of marks) if (p !== mark) assert.ok(Math.hypot(p.x - mark.x, p.y - mark.y) > 80, seed)
      return mark
    }
    const before = check()
    touchOpening(s, '47')
    const now = check()
    assert.ok(now.x < before.x)
    touchOpening(s, '59')
    const p = latest(s).flight.planes[0]
    assert.ok(Math.abs((now.x - 500) / 1.33 + 475 - (232 + (p.x - 500) / 1.9)) < 1e-6)
    assert.ok(Math.abs((now.y - 500) / 1.435 + 350 - (253 + (p.y - 500) / 1.9)) < 1e-6)
  }
})

test('Relief acts on the duty roster, including a journal upgraded just after an old order', () => {
  for (const station of [false, true]) {
    const s = begin(0, 65, station)
    touchOpening(s, '59')
    act(s, 'plans', 'radar')
    advance(s, 16)
    const before = s.world.fatigue.slice()
    act(s, 'guard')
    assert.deepEqual(
      s.world.fatigue,
      before.map((n) => Math.max(0, n - 12)),
    )
    if (!station) {
      replay(s)
      send(s, 'station')
    }
    assert.equal(issue(s, 'station'), false)
    assert.strictEqual(s.world.fatigue, s.tour.teams[s.tour.team].fatigue)
    replay(s)
  }
})

test('A returned report keeps its original rejection while the current result follows the correction', () => {
  const s = begin()
  touchOpening(s, '59')
  act(s, 'plans', 'radar')
  advance(s, 16)
  land(s)
  nextStop(s)
  send(s, 'ack')
  send(s, 'cover')
  const t = current(s)
  send(
    s,
    'pen',
    t.paper.pool.find((id) => !t.ids.includes(id)),
  )
  send(s, 'file', 'send')
  const r = s.reports.at(-1)
  const rejected = r.after
  send(s, 'ack')
  send(s, 'correct')
  for (const id of current(s).ids) send(s, 'pen', id)
  send(s, 'file', 'send')
  assert.equal(r.returned.after, rejected)
  assert.match(r.after, /accepted the correction/)
  assert.equal(r.after, r.corrected.after)
  replay(s)
})

function sighting(s) {
  const f = latest(s).flight
  assert.equal(f.seat, 'cockpit')
  const pilot = observer(f)
  assert.equal(pilot.left, 12)
  const home = replay(s)
  act(home, 'shape')
  land(home)
  assert.ok(
    latest(home)
      .flight.planes.slice(1)
      .every((p) => p.tag === 'DOWN'),
  )
  act(s, 'closer')
  advance(s, 12)
  assert.equal(pilot.committed, true)
  replay(s)
  advance(s, 3)
  assert.equal(f.observed, latest(s).truth)
  assert.ok(f.reply)
  land(s)
  assert.equal(pilot.tag, 'AWAY')
  assert.ok(f.cost > latest(home).flight.cost)
}

test('Two extra watches interrupt delegation, honor prior staffing orders and never backfill an old save', () => {
  for (const upgraded of [false, true]) {
    const s = begin(0, 64, !upgraded)
    touchOpening(s, '59')
    act(s, 'neighbor', 'radar')
    advance(s, 22)
    land(s)
    send(s, 'mode', 'quiet')
    send(s, 'delegate')
    for (let i = 0; i < 200 && !s.done; ++i) {
      if (onCall(s)) {
        const c = latest(s)
        if (c.day === 4) sighting(s)
        else if (c.phase === 'flight') {
          const f = c.flight
          if (c.day === 9) {
            assert.equal(toLine(f), 40)
            assert.equal(Math.min(...f.planes.slice(1).map((p) => p.left)), upgraded ? 24 : 36)
          }
          act(s, 'neighbor', 'radar')
          assert.equal(f.due - s.time, upgraded ? 22 : 10)
          advance(s, f.due - s.time)
          land(s)
        } else if (c.phase === 'verdict') send(s, 'decide', 'resume')
        else if (c.day === 6) {
          if (upgraded) {
            replay(s)
            send(s, 'station')
          }
          send(s, 'decide', upgraded ? 'stay' : 'phones')
        } else send(s, 'decide', upgraded ? 'keep' : 'send')
      } else if (s.alerts.length) send(s, 'ack')
      else if (!s.tour.auto) send(s, 'delegate')
      else nextStop(s)
      if (s.crisis.station && s.time > DAY) assert.ok(!s.contacts.some((p) => ['47', '59'].includes(p.id)))
    }
    assert.equal(s.time, END)
    assert.equal(s.tour.history.length, 39)
    const dates = s.crisis.book.map((c) => c.day)
    assert.deepEqual(dates, upgraded ? [0, 6, 8, 9, 11] : [0, 4, 6, 8, 9, 11])
    assert.equal(new Set(s.crisis.book.map((c) => c.id)).size, dates.length)
    replay(s)
  }
})
