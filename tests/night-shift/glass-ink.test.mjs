import assert from 'node:assert/strict'
import test from 'node:test'
import { copyCues, copySymbol, freshSince, penLinks } from '../../game/center/glass-ink.js'

// Record vector primitives before browser-specific rasterization and bloom.
function layer() {
  const log = []
  const ctx = { log }
  for (const name of [
    'save',
    'restore',
    'translate',
    'scale',
    'beginPath',
    'moveTo',
    'lineTo',
    'arc',
    'stroke',
    'strokeRect',
    'fill',
    'setLineDash',
    'quadraticCurveTo',
  ]) {
    ctx[name] = (...args) => log.push({ name, args, alpha: ctx.globalAlpha })
  }
  ctx.calls = (name) => log.filter((cmd) => cmd.name === name).map((cmd) => cmd.args)
  return ctx
}

function symbol(options) {
  const warm = layer()
  const cool = layer()
  copySymbol(warm, cool, { x: 0, y: 0, vx: 0, vy: 0, ...options }, 1, false)
  return { warm, cool }
}

test('the stand-alone cross is larger and the boxed cross clears its border', () => {
  const plus = symbol({ glyph: 'plus' })
  const both = symbol({ glyph: 'both' })
  const square = symbol({ glyph: 'square' })
  const [[left, top, width, height]] = both.warm.calls('strokeRect')
  assert.equal(width, height)
  assert.equal(plus.warm.calls('strokeRect').length, 0)
  assert.equal(plus.warm.calls('lineTo').length, 2)
  assert.equal(both.warm.calls('lineTo').length, 2)
  assert.ok(plus.warm.calls('lineTo')[0][0] > both.warm.calls('lineTo')[0][0])
  for (const [x, y] of [...both.warm.calls('lineTo'), ...both.warm.calls('moveTo')]) {
    assert.ok(x > left && x < left + width && y > top && y < top + height)
  }
  assert.deepEqual(square.cool.calls('strokeRect'), both.warm.calls('strokeRect'))
  assert.equal(square.cool.calls('lineTo').length + square.warm.calls('lineTo').length, 0)
})

test('a disagreement changes just the last line while a violet copy changes all rows', () => {
  const card = { box: { x: 20, y: 20, cell: 1 }, lines: ['B53', 'B 34', 'B 43'] }
  const warning = symbol({ ...card, glyph: 'both', alert: true })
  assert.deepEqual(warning.warm.calls('fill'), [['B53'], ['B 34']])
  assert.deepEqual(warning.cool.calls('fill'), [['B 43']])
  const violet = symbol({ ...card, glyph: 'square', violet: true, vx: 16 })
  assert.deepEqual(violet.cool.calls('fill').flat(), card.lines)
  assert.equal(violet.cool.calls('lineTo').length, 1)
  assert.equal(violet.warm.log.length, 0)
})

test('a fresh impression survives a short pulse without restarting on a redraw', () => {
  const first = { fresh: true }
  first.since = freshSince(first, undefined, 0)
  assert.equal(first.since, 0)
  assert.equal(freshSince(first, first, 150), 0)
  assert.equal(freshSince({ fresh: false }, first, 275), 0)
  assert.equal(freshSince(first, first, 1300), undefined)
  assert.equal(freshSince(first, { fresh: false }, 1400), 1400)
})

test('reduced motion keeps the pending dots stationary and suppresses expanding rings', () => {
  function cues(now, reduced) {
    const c = layer()
    copyCues(c, { x: 0, y: 0, queued: true, since: 0 }, 1, now, reduced, 1)
    return c
  }
  const still = cues(250, true)
  assert.ok(still.calls('fill').length > 0)
  assert.deepEqual(still.log, cues(400, true).log)
  assert.equal(still.calls('stroke').length, 0)
  assert.equal(cues(250, false).calls('stroke').length, 2)
  assert.notDeepEqual(cues(250, false).log, cues(400, false).log)
})

test('a dashed pen arc needs both records inside the projected glass', () => {
  const c = layer()
  const points = [
    { id: 'E11', x: 25, y: 40 },
    { id: 'B23', x: 100, y: 40 },
  ]
  penLinks(
    c,
    points,
    [
      ['E11', 'B23'],
      ['E11', 'N14'],
    ],
    1,
  )
  assert.deepEqual(c.calls('moveTo'), [[25, 40]])
  assert.equal(c.calls('stroke').length, 1)
  assert.ok(c.calls('setLineDash')[0][0].every((n) => n > 0))
  const [[, controlY, endX, endY]] = c.calls('quadraticCurveTo')
  assert.notEqual(controlY, 40)
  assert.deepEqual([endX, endY], [100, 40])
})
