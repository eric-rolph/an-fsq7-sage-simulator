import test from 'node:test'
import assert from 'node:assert/strict'
import { enqueue, newPlant, plantAction, plantReadout, tickPlant } from '../../game/center/plant.js'

function run(p, seconds) {
  const signed = []
  for (let i = 0; i < seconds; i++) signed.push(...tickPlant(p))
  return signed
}

test('a normal order crosses each floor, signs once at 14s and then leaves the drum', () => {
  const p = newPlant()
  const order = enqueue(p, 42)
  assert.deepEqual(order.remaining, [6, 4, 8, 6])
  assert.deepEqual(plantReadout(p).loads, [0, 0, 0, 6])
  for (const [seconds, floor] of [
    [3, 2],
    [4, 0],
    [3, 1],
  ]) {
    assert.deepEqual(run(p, seconds), [])
    assert.equal(order.floor, floor)
  }
  assert.deepEqual(run(p, 4), [42])
  assert.equal(order.signedAt, 14)
  assert.equal(order.done, true)
  assert.equal(order.floor, null)
  assert.deepEqual(order.remaining, [0, 0, 0, 0])
  assert.equal(plantReadout(p).used, 1)
  assert.deepEqual(plantReadout(p).loads, [0, 6, 0, 0])
  assert.deepEqual(run(p, 6), [])
  assert.equal(plantReadout(p).used, 0)
  assert.equal(plantReadout(p).floor, null)
  assert.equal(p.logTotal, 42)
  assert.equal(enqueue(p, 42), false)
})

test('the log sums all sheet words with 32-bit wrap and rejects invalid filings', () => {
  const p = newPlant()
  for (const args of [[1.5], [null], [1, 0], [1, 4]]) assert.equal(enqueue(p, ...args), false)
  assert.equal(enqueue(p, 0xffffffff).sum, 0xffffffff)
  run(p, 5)
  const order = enqueue(p, 7, 3)
  assert.equal(order.sum, 7 + 2 + 5 + 3 + 5)
  assert.equal(order.remaining[2], 24)
  assert.equal(enqueue(p, 7), false)
  assert.deepEqual(run(p, 200), [0xffffffff, 7])
  assert.equal(p.logTotal, order.sum - 1)
})

test('a transfer preserves the roster and costs three seconds of travel', () => {
  const p = newPlant()
  assert.ok(plantAction(p, 'move', [3, 1]))
  assert.deepEqual(p.crew, [2, 2, 2, 1])
  assert.deepEqual(plantReadout(p).rates, [2, 1, 2, 1])
  const before = structuredClone(p)
  for (const move of [[3, 2], [1, 2], [0, 0], [0, 4], [0], null]) {
    assert.equal(plantAction(p, 'move', move), false)
  }
  assert.deepEqual(p, before)
  run(p, 2)
  assert.equal(p.transfers[0].left, 1)
  tickPlant(p)
  assert.deepEqual(plantReadout(p).rates, p.crew)
  assert.ok(plantAction(p, 'move', [1, 3]))
})

test('grants and temporary help stack across rooms without duplicating staff', () => {
  const p = newPlant(1, ['staff', 'clerk', 'terminal', 'line', 'cooling'])
  assert.deepEqual(p.crew, [2, 2, 2, 2])
  assert.deepEqual(plantReadout(p).rates, [3, 3, 2, 3])
  assert.ok(plantAction(p, 'boost', 0))
  assert.ok(plantAction(p, 'boost', 2))
  assert.equal(plantAction(p, 'boost', 4), false)
  run(p, 24)
  assert.deepEqual(plantReadout(p).rates, [4, 3, 3, 3])
  assert.equal(plantAction(p, 'boost', 0), false)
  tickPlant(p)
  assert.deepEqual(plantReadout(p).rates, [3, 3, 2, 3])
  assert.ok(plantAction(p, 'boost', 0))
  assert.ok(plantAction(p, 'move', [0, 2]))
  assert.ok(plantAction(p, 'move', [3, 2]))
  assert.equal(plantAction(p, 'move', [1, 2]), false)
})

test('switching banks stops computing for four seconds while the standby cools', () => {
  const p = newPlant(2)
  const j = enqueue(p, 1)
  run(p, 3)
  const heat = p.heat[0]
  assert.equal(plantAction(p, 'duty', 'A'), false)
  assert.ok(plantAction(p, 'duty', 'B'))
  assert.equal(plantAction(p, 'duty', 'A'), false)
  assert.equal(plantAction(p, 'chill'), false)
  run(p, 4)
  assert.equal(j.remaining[2], 8)
  assert.equal(p.heat[0], heat - 12)
  const afterSwitch = p.heat[1]
  tickPlant(p)
  assert.equal(j.remaining[2], 6)
  assert.equal(p.heat[1], afterSwitch + 4)
})

test('extra cooling helps standby every second and idle duty on even seconds only', () => {
  const p = newPlant(2, ['cooling'])
  enqueue(p, 1)
  const [a, b] = p.heat
  tickPlant(p)
  assert.deepEqual(p.heat, [a - 1, b - 4])
  tickPlant(p)
  assert.deepEqual(p.heat, [a - 3, b - 8])
  tickPlant(p)
  const idle = p.heat[0]
  tickPlant(p)
  assert.equal(p.heat[0], idle + 4) // Working on an even second.
  assert.ok(plantAction(p, 'duty', 'B'))
  tickPlant(p)
  assert.equal(p.heat[0], idle)
})

test('heat limits the machine until it rests, or the director trades six seconds for cooling', () => {
  const p = newPlant(2)
  enqueue(p, 1, 3)
  enqueue(p, 2, 2)
  run(p, 19)
  assert.equal(plantReadout(p).rates[2], 1)
  const cooled = structuredClone(p)
  const left = cooled.jobs[0].remaining[2]
  assert.ok(plantAction(cooled, 'chill'))
  assert.equal(plantAction(cooled, 'chill'), false)
  run(cooled, 6)
  assert.equal(cooled.jobs[0].remaining[2], left)
  assert.equal(plantReadout(cooled).rates[2], 2)
  run(p, 10)
  assert.equal(p.heat[0], 100)
  assert.equal(plantReadout(p).rates[2], 0)
  run(p, 10)
  assert.equal(p.heat[0], 60)
  assert.equal(plantReadout(p).rates[2], 2)
})

test('an older major order reserves space, but a rushed single sheet can go first', () => {
  const p = newPlant()
  enqueue(p, 1, 3)
  enqueue(p, 2, 3)
  enqueue(p, 3)
  run(p, 24)
  assert.ok(plantReadout(p).blocked)
  assert.equal(plantReadout(p).used, 3)
  assert.equal(p.jobs[2].pages, 0)
  const rushed = JSON.parse(JSON.stringify(p))
  assert.ok(plantAction(rushed, 'rush', 3))
  assert.equal(plantAction(rushed, 'rush', 3), false)
  assert.deepEqual(run(rushed, 120), [3, 1, 2])
  assert.equal(rushed.rush, null)
  assert.equal(plantAction(rushed, 'rush', 3), false)
  assert.deepEqual(run(p, 120), [1, 2, 3])
  assert.equal(p.logTotal, rushed.logTotal)
})

test('a 240s busy watch needs intervention and replays exactly after a mid-transfer save', () => {
  const filings = [1, 2, 1, 3, 2, 1, 2, 3, 1, 2, 1, 3, 2, 1]
  function watch(managed, reload) {
    let p = newPlant(2)
    for (let t = 0; t < 240; t++) {
      if (t % 14 === 0 && t / 14 < filings.length) enqueue(p, t, filings[t / 14])
      if (managed && t === 0) plantAction(p, 'move', [3, 1])
      if (managed && p.heat[p.duty === 'A' ? 0 : 1] >= 76) {
        plantAction(p, 'duty', p.duty === 'A' ? 'B' : 'A')
      }
      if (reload && t % 23 === 1) p = JSON.parse(JSON.stringify(p))
      tickPlant(p)
      const view = plantReadout(p)
      assert.ok(view.used <= view.capacity)
      assert.equal(view.pending + view.signed, p.jobs.length)
    }
    return p
  }
  assert.ok(plantReadout(watch(false)).pending > 0)
  const result = watch(true)
  assert.equal(plantReadout(result).signed, 14)
  assert.deepEqual(watch(true, true), result)
})
