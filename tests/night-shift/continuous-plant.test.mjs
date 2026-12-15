import test from 'node:test'
import assert from 'node:assert/strict'
import { effort, initPlant, rotate, runPlant } from '../../game/center/continuous-plant.js'
import { changeTime, jobCost, support, worldStart } from '../../game/center/crisis-world.js'
import { begin, eta, tickPlant } from '../../game/center/sector-model.js'

const hour = 450
const shift = 8 * hour
function station() {
  const s = begin()
  s.tour = {}
  s.world = worldStart()
  s.priorityUses = 0
  initPlant(s)
  return s
}

function work(s, ticks) {
  for (let n = 0; n < ticks; n++) {
    s.time++
    tickPlant(s)
  }
}

test('three distinct crews relieve each other without resetting machines, learned skills or overtime', () => {
  const s = station()
  const { teams } = s.tour
  assert.equal(new Set(teams.flatMap((team) => team.names)).size, 9)
  assert.deepEqual(teams[2].names, ['Evelyn', 'Mae', 'Ray'])
  assert.equal(teams[0].skill, s.world.skill)
  s.world.skill[1] = 12
  for (let i = 0; i < 11; i++) effort(s, 'liaison', false)
  effort(s, 'liaison', true)
  assert.equal(s.priorityUses, 1)
  const standard = structuredClone(s)
  assert.ok(support(s, 'overtime', () => {}))
  for (const run of [s, standard]) {
    work(run, shift)
    const heat = run.heat.slice(),
      wear = run.world.wear.slice()
    const tired = run.world.fatigue[1]
    rotate(run, 1)
    assert.deepEqual(run.heat, heat)
    assert.deepEqual(run.world.wear, wear)
    assert.equal(run.world.skill[1], 0)
    assert.ok(run.world.fatigue[1] < tired)
    work(run, shift)
    rotate(run, 2)
    work(run, shift)
    rotate(run, 0)
    assert.equal(run.world.fatigue, run.tour.teams[0].fatigue)
    assert.ok(run.world.fatigue[1] < tired)
    assert.equal(run.world.skill[1], 12)
  }
  assert.ok(s.world.fatigue[1] > standard.world.fatigue[1])
  assert.ok(jobCost(s, 'liaison') > jobCost(standard, 'liaison'))
})

test('phones and records earn progress for actual time assigned, with no credit for unverified names', () => {
  const s = station()
  s.lines = 4
  work(s, hour - 1)
  s.tour.order = 'phones'
  work(s, 1)
  assert.equal(s.lines, 4)
  s.world.worry = 11
  s.world.backlog = [
    { id: 'A17', kind: 'unknown' },
    { id: 'C54', kind: 'review' },
  ]
  s.tour.order = 'records'
  work(s, 1.5 * hour - 1)
  assert.equal(s.world.cleared, 0)
  work(s, 1)
  assert.equal(s.world.cleared, 1)
  assert.equal(s.world.worry, 6)
  assert.deepEqual(s.world.backlog, [{ id: 'A17', kind: 'unknown' }])
  s.tour.order = 'phones'
  work(s, hour - 2)
  assert.equal(s.lines, 4)
  work(s, 1)
  assert.equal(s.lines, 5)
  work(s, hour)
  assert.equal(s.lines, 5)
  s.lines--
  work(s, 1)
  assert.equal(s.lines, 4)
})

test('service repairs the standby computer. Relieving the hot machine lets the shop work on it', () => {
  const s = station()
  s.world.wear = [71, 55]
  s.heat = [75, 45]
  const usual = structuredClone(s)
  s.tour.order = 'service'
  work(s, 2 * hour)
  work(usual, 2 * hour)
  assert.ok(s.world.wear[0] > 71)
  assert.ok(s.world.wear[1] < usual.world.wear[1])
  assert.ok(s.heat[0] < usual.heat[0])
  assert.ok(s.world.fatigue[2] > usual.world.fatigue[2])
  assert.ok(s.world.skill[2] > usual.world.skill[2])
  const worn = s.world.wear[0],
    hot = s.heat[0]
  s.switching = changeTime(s)
  work(s, s.switching)
  assert.equal(s.duty, 1)
  work(s, hour)
  assert.ok(s.world.wear[0] < worn)
  assert.ok(s.heat[0] < hot)
})

test('forecasting ongoing review work never changes the real crew, emits alerts or removes a review early', () => {
  const s = station()
  s.tour.order = 'records'
  s.world.backlog = [{ id: 'C54', kind: 'review' }]
  work(s, 1.5 * hour - 1)
  s.world.fatigue[1] = 72
  const t = { id: 'A17', replies: {}, due: s.time + 50 }
  s.tracks = [t]
  const before = structuredClone(s)
  const wait = eta(s, t, 'liaison')
  assert.ok(wait > 0)
  assert.deepEqual(s, before)
  const prediction = structuredClone(s)
  prediction.time++
  runPlant(prediction, 0, false, false, true, () => assert.fail('Forecast sent an alert'))
  work(s, 1)
  assert.equal(s.world.cleared, 1)
  assert.deepEqual(prediction.world, s.world)
  assert.deepEqual(prediction.tour, s.tour)
  assert.ok(s.activity.some((event) => event.msg.includes('Jean')))
})

// Identical synthetic desk load on each run. The only differences are
// when the director changes computers, lends the spare and assigns a shop.
function fullTour(managed) {
  const s = station()
  for (let index = 0; index < 39; index++) {
    rotate(s, index % 3)
    s.world.pressure = index >= 18 && index < 36 ? 4 : 1
    for (let tick = 0; tick < shift; tick++) {
      if (tick % 300 === 0) {
        effort(s, 'idDesk', false)
        effort(s, 'liaison', false)
        s.queue.push({ desk: 'idDesk', left: 18 })
      }
      if (managed) {
        const temp = s.heat[s.duty]
        s.spare = temp >= 55 ? 'plant' : 'idDesk'
        s.tour.order =
          s.world.wear[1 - s.duty] >= 30
            ? 'service'
            : Math.max(...s.world.fatigue) >= 50
              ? 'rest'
              : 'balanced'
        if (temp >= 78 && !s.switching) s.switching = changeTime(s)
      }
      s.time++
      // Skip the story callback when a synthetic request leaves the queue.
      tickPlant(s, true)
    }
    for (const n of [...s.heat, ...s.world.wear, ...s.tour.teams.flatMap((t) => t.fatigue)]) {
      assert.ok(Number.isInteger(n) && n >= 0 && n <= 100)
    }
  }
  return s
}

test('over 312 hours, a managed workload avoids stalls and reduces accumulated wear and fatigue', () => {
  const unattended = fullTour(false),
    managed = fullTour(true)
  assert.equal(managed.time, 140400)
  assert.ok(unattended.stalls > 0)
  assert.equal(managed.stalls, 0)
  assert.ok(Math.max(...managed.world.wear) < Math.max(...unattended.world.wear))
  assert.ok(Math.max(...managed.world.fatigue) < Math.max(...unattended.world.fatigue))
  assert.ok(managed.hours.every((n) => n > 0))
})
