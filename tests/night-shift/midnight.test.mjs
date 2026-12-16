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
import {
  firstReceipt,
  atDesk,
  nightCue,
  nightOrders,
  nightPlan,
  touchOpening,
  crewTransfer,
} from '../../game/center/midnight.js'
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
      assert.equal(nightCue(s), 'double')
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

test('touching the glass finds the flight and fixes the name in either order of an old selection', () => {
  for (const existing of [[], ['47'], ['59'], ['59', '47']]) {
    const s = create(53)
    assert.equal(touchOpening(s, '12'), false)
    assert.ok(touchOpening(s, '47'))
    assert.equal(nightCue(s), 'identified')
    send(s, 'file', 'post')
    nextStop(s)
    for (const id of existing) send(s, 'pen', id)
    assert.ok(touchOpening(s, '47'))
    assert.ok(current(s).tried)
    assert.ok(touchOpening(s, '59'))
    assert.equal(track(s, '47').code, 'AF261')
    assert.equal(track(s, '59').code, 'UNK')
    assert.deepEqual(restore(save(s)), s)
  }
})

test('one priority line changes what headquarters knows and leaves the seeded flight and the crew intact', () => {
  for (const seed of [0, 17, 122]) {
    const s = create(seed)
    touchOpening(s, '47')
    send(s, 'file', 'post')
    nextStop(s)
    touchOpening(s, '59')
    const normal = restore(save(s))
    assert.equal(issue(s, 'broadcast', '47'), false)
    send(s, 'broadcast', '59')
    assert.equal(issue(s, 'broadcast', '59'), false)
    assert.equal(s.lines, normal.lines - 1)
    for (const watch of [normal, s]) {
      nextStop(watch)
      assert.equal(crewTransfer(watch), true)
      assert.equal(watch.tour.current.personal, 2)
      assert.equal(watch.tour.current.calls, 3)
      assert.equal(track(watch, '47').held, true)
      assert.deepEqual(restore(save(watch)), watch)
    }
    assert.equal(s.random, normal.random)
    assert.equal(s.time, normal.time)
    assert.deepEqual(
      current(s).ids,
      current(normal).ids.filter((id) => id !== '59'),
    )
    assert.equal(current(s).ids.length, 1)
    assert.equal(track(s, '59').code, 'RPT')
    assert.equal(track(normal, '59').code, 'NEW')
    send(s, 'pen', current(s).ids[0])
    send(s, 'file', 'send')
    assert.notEqual(nightCue(s), 'sent', 'the actor should not say she just sent two')
    nextStop(s)
    send(s, 'order', '0-service')
    send(s, 'cover')
    send(s, 'ack')
    send(s, 'pen', '47')
    send(s, 'file', 'send')
    send(s, 'ack')
    send(s, 'delegate')
    nextStop(s)
    assert.match(firstReceipt(s), /59 on NORAD’s display 18 minutes early/)
    assert.deepEqual(restore(save(s)), s)
  }
})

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
    assert.match(consoleSlip(s), /59 is missing/)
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
