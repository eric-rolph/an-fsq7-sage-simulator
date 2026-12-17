import assert from 'node:assert/strict'
import test from 'node:test'
import { create, nextStop, advance, current, issue, restore, save } from '../../game/center/picture-model.js'
import { touchOpening } from '../../game/center/midnight.js'
import { flightNow } from '../../game/center/flight-model.js'
import { frame, key } from '../../game/center/picture-console.js'
import { settings, routed, updateMessage, digitalText, operate } from '../../game/center/station.js'
import { visibleIndex } from '../../game/center/surveillance.js'
import { visiblePlots } from '../../game/center/station-controls.js'
import { practiceFormation } from '../../game/center/report-scope.js'

function order(s, cmd, v = '') {
  assert.ok(issue(s, cmd, v), cmd + ' ' + v)
}
const flip = (s, ...keys) => keys.forEach((k) => order(s, 'switch', k))
function start(seed = 0, legacy = false) {
  const s = create()
  order(s, 'scenario', 'sector/' + seed)
  order(s, 'station')
  if (!legacy) order(s, 'instruments')
  return s
}
function duplicate(s) {
  assert.ok(touchOpening(s, '47'))
  order(s, 'file', 'post')
  nextStop(s)
  return s
}
function lost(seed) {
  const s = duplicate(start(seed))
  flip(s, 'bank-0-identity')
  touchOpening(s, '59')
  assert.equal(flightNow(s).seat, 'acquire')
  return s
}
function scope(s) {
  const view = { ...settings(), ...s.panel, phase: 0, site: 'all' }
  return routed(frame(s, view), view)
}
function index(s) {
  return visibleIndex(s, current(s), flightNow(s), scope(s), key)
}
function expand(s) {
  const fix = flightNow(s).fix
  flip(s, 'x-' + fix.column, 'y-' + fix.row, 'expansion')
  return fix
}

test('An interrogation writes the PLAN to the small tube. Erasing it leaves the locator intact', () => {
  const s = start(),
    view = settings()
  touchOpening(s, '47')
  updateMessage(view, s)
  assert.match(digitalText(view), /PLAN\s+AF261/)
  const screen = scope(s)
  operate(view, 'erase')
  updateMessage(view, s)
  assert.equal(digitalText(view), '')
  assert.deepEqual(scope(s), screen)
  updateMessage(view, s, '47')
  assert.match(digitalText(view), /PLAN\s+AF261/)
})

test('The flight-name switch controls both index and scope. Recentring preserves the levers', () => {
  const s = duplicate(start())
  flip(s, 'unit', 'expansion', 'normal')
  assert.equal(s.panel.blank, false)
  assert.equal(s.panel.expansion, 1)
  assert.equal(s.panel.routing.exercise, 0)
  assert.equal(s.panel.routing.trails, 0)
  assert.doesNotMatch(index(s), /AF261/)
  touchOpening(s, '59')
  assert.ok(!flightNow(s))
  flip(s, 'cat-traffic', 'cat-traffic')
  assert.equal(index(s).match(/AF261/g).length, 2)
  touchOpening(s, '59')
  assert.equal(flightNow(s).seat, 'acquire')
})

test('No index, emergency order, clock jump or hidden point can skip the lost plot', () => {
  const s = lost(93),
    f = flightNow(s)
  const locked = () => {
    assert.doesNotMatch(index(s), /echo-[abc]/)
    assert.ok(!issue(s, 'air', f.fix.correct))
    assert.equal(advance(s, 140400), 0)
  }
  locked()
  for (const [cmd, val] of [
    ['delegate', ''],
    ['mode', 'quiet'],
    ['ack', ''],
    ['air', 'plans'],
    ['air', 'finish'],
    ['switch', 'x-18'],
  ])
    assert.ok(!issue(s, cmd, val))
  const fix = expand(s)
  locked()
  flip(s, 'cat-trails', 'x-1')
  locked()
  flip(s, 'x-' + fix.column, 'unit')
  locked()
  flip(s, 'unit')
  assert.equal(visiblePlots(scope(s)).length, 2)
  assert.match(index(s), /Last two fixes/)
  const twin = restore(save(s))
  assert.equal(index(twin), index(s))
  order(twin, 'air', fix.correct)
  assert.equal(flightNow(twin).seat, 'identification')
  assert.equal(s.time, twin.time)
  assert.equal(twin.panel.expansion, 1)
})

test('The wrong echo flies the normal eight-second steps and costs both pilots real patrol time', () => {
  const s = lost(0)
  flip(s, 'cat-trails')
  const fix = expand(s)
  const before = structuredClone(flightNow(s).planes)
  const time = s.time
  order(s, 'air', fix.points.find((p) => p.id !== fix.correct).id)
  assert.ok(!issue(s, 'air', 'plans'))
  assert.equal(advance(s, 3), 3)
  const twin = restore(save(s))
  assert.equal(flightNow(twin).seat, 'coasting')
  advance(twin, 3)
  const f = flightNow(twin)
  assert.equal(f.seat, 'identification')
  assert.equal(twin.time - time, 6)
  assert.equal(f.planes[0].x, before[0].x + 6 * before[0].vx)
  for (const i of [1, 2]) assert.equal(f.planes[i].left, before[i].left - 6)
  order(twin, 'air', 'plans')
  assert.deepEqual(flightNow(restore(save(twin))), f)
})

test('Loading an older flight does not rewind it to a new acquisition', () => {
  const older = duplicate(start(165, true))
  touchOpening(older, '59')
  order(older, 'air', 'plans')
  const s = restore(save(older))
  order(s, 'instruments')
  assert.deepEqual(flightNow(restore(save(s))), flightNow(older))
})

test('Either the category filter or a sufficiently close view separates the drill from live traffic', () => {
  const panel = settings()
  const t = { paper: { instrument: { practicePair: ['11', '12'] }, pool: ['11', '12'] } }
  const records = [
    { x: 2, y: 3, id: '11', glyph: 'cross', lines: ['11', 'EX22'] },
    { x: 523, y: 530, id: '12', glyph: 'circle', lines: ['12', 'AF262'], dx: 2, dy: 3, trail: [[521, 527]] },
  ]
  const live = structuredClone(records[1])
  practiceFormation(t, records)
  assert.deepEqual(records[1], { ...live, alongside: '11' })
  const plot = () =>
    routed({ center: { x: 500, y: 500 }, instrument: true, guide: [], marked: [], records }, panel)
  assert.equal(visiblePlots(plot()).length, 0)
  const index = visibleIndex({ tour: { auto: false } }, t, null, plot(), key)
  assert.match(index, /Overlapping returns/)
  assert.doesNotMatch(index, /data-act="pen"/)
  operate(panel, 'cat-traffic')
  assert.deepEqual(
    visiblePlots(plot()).map((p) => p.id),
    ['11'],
  )
  operate(panel, 'cat-traffic')
  operate(panel, 'expansion')
  assert.deepEqual(
    visiblePlots(plot()).map((p) => p.id),
    ['11', '12'],
  )
})
