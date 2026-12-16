import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import test from 'node:test'
import {
  create,
  issue,
  current,
  nextStop,
  restore,
  save,
  clock,
  track,
} from '../../game/center/picture-model.js'
import { consoleSlip, key } from '../../game/center/picture-console.js'
import { forecast } from '../../game/center/director-model.js'
import { firstReceipt, atDesk, nightCue, nightOrders, nightPlan } from '../../game/center/midnight.js'
import { clips, recording } from '../../game/center/midnight-voice.js'
import { clips as picture } from '../../game/center/picture-voice.js'
import { clips as floor } from '../../game/center/watch-floor.js'

function send(s, k, v) {
  assert.ok(issue(s, k, v), `${k} ${v || ''} at ${clock(s.time)}`)
}
function opening(seed = 0, edition = 2) {
  const s = create(seed, edition)
  for (const [ids, decision] of [
    [['47'], 'post'],
    [['59', '47'], '59'],
    [['47'], 'hold'],
  ]) {
    for (const id of ids) send(s, 'pen', id)
    if (edition === 2 && ids.length === 2) {
      assert.equal(nightCue(s), 'paper')
      assert.equal(consoleSlip(s).match(/AF261/g).length, 2)
    }
    send(s, 'request')
    nextStop(s)
    send(s, 'file', decision)
    assert.equal(s.outcome.ok, true)
    nextStop(s)
  }
  return s
}

test('the first count uses the duplicate and a live second number, even after an incomplete readback and reload', () => {
  const seen = new Set()
  for (const seed of [0, 17, 199]) {
    let s = opening(seed)
    assert.equal(nightCue(s), 'count')
    const at = s.time,
      trust = s.world.trust
    const ids = s.contacts.filter((m) => m.code === 'NEW').map((m) => m.id)
    assert.equal(ids.length, 2)
    const other = ids.find((id) => id !== '59')
    seen.add(other)
    send(s, 'pen', other)
    send(s, 'readback')
    assert.match(consoleSlip(s), /Jean still has 59/)
    s = restore(save(s))
    send(s, 'pen', '47')
    assert.match(consoleSlip(s), /47 already has a name/)
    send(s, 'pen', '47')
    send(s, 'pen', '59')
    assert.equal(issue(s, 'readback'), false)
    assert.equal(s.world.trust, trust)
    assert.equal(s.time, at)
    send(s, 'file', 'send')
    assert.equal(nightCue(s), 'sent')
    assert.deepEqual(s.midnight, { at, ok: true, personal: true, ids })
    for (const id of ids) assert.equal(track(s, id).code, 'RPT')
    assert.deepEqual(restore(save(s)), s)
  }
  assert.ok(seen.size > 1)
})

test('changing night orders after the report changes the actual handover on both copies', () => {
  const s = opening(17)
  for (const id of current(s).ids) send(s, 'pen', id)
  send(s, 'file', 'send')
  nextStop(s)
  assert.equal(nightCue(s, 'plan'), 'room')
  assert.ok(nightPlan(s))
  send(s, 'cover')
  send(s, 'ack')
  send(s, 'pen', '47')
  send(s, 'file', 'send')
  assert.equal(nightCue(s, 'plan'), undefined)
  assert.match(nightOrders(s, key), /freed an operator for 30 minutes/)
  assert.equal(firstReceipt(s), '')
  for (const order of ['phones', 'service']) {
    const state = restore(save(s))
    send(state, 'order', '0-' + order)
    assert.ok(nightPlan(state))
    const spare = forecast(state)[1]
    assert.equal(spare.ok, order === 'service')
    assert.equal(nightOrders(state, key).includes('min short'), !spare.ok)
    send(state, 'ack')
    send(state, 'delegate')
    nextStop(state)
    assert.equal(state.alerts[0], 'results')
    assert.equal(nightCue(state, 'results'), 'signed')
    const receipt = firstReceipt(state)
    assert.ok(receipt.includes(state.midnight.ids.join(' and ')))
    assert.ok(receipt.includes(clock(spare.at).slice(0, 5)))
    assert.equal(receipt.includes('still needs attention'), !spare.ok)
    assert.equal(firstReceipt(restore(save(state))), receipt)
  }
})

test('earlier journals retain the original summary and cannot issue a readback', () => {
  const s = opening(17, 1)
  send(s, 'pen', current(s).ids[0])
  assert.equal(atDesk(s), false)
  assert.equal(issue(s, 'readback'), false)
  assert.equal(nightCue(s), undefined)
  assert.deepEqual(restore(save(s)), s)
})

test('each midnight line has a distinct key, a speaker on the roster, and a caption on the 64 kb/s reel', () => {
  const source = new URL(recording, new URL('../../game/center/midnight-voice.js', import.meta.url))
  const names = create().tour.teams.flatMap((t) => t.names)
  let end = 0
  for (const [id, [start, stop, speaker, line]] of Object.entries(clips)) {
    assert.ok(!(id in picture || id in floor), id)
    assert.equal(start, end, id)
    assert.ok(names.includes(speaker) && line.trim() && stop > start, id)
    end = stop
  }
  assert.ok(Math.abs(statSync(source).size / 8000 - end) < 0.15)
})
