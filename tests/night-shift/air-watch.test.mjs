import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advance,
  create,
  current,
  nextStop,
  issue,
  restore,
  save,
  END,
  SHIFT,
} from '../../game/center/picture-model.js'
import { consoleSlip, frame } from '../../game/center/picture-console.js'
import { touchOpening, crewTransfer } from '../../game/center/midnight.js'
import { activeAir, traveling, voiceName } from '../../game/center/air-watch.js'
import { latest } from '../../game/center/incident-model.js'
import { airCue } from '../../game/center/air-desk.js'
import { clips } from '../../game/center/air-voice.js'
import { final } from '../../game/center/picture-panels.js'

function send(s, k, v) {
  assert.ok(issue(s, k, v), [s.time, k, v, s.alerts].join(' '))
}
function start(seed, early = true, prefix = 'air/') {
  const s = create()
  send(s, 'scenario', prefix + seed)
  touchOpening(s, '47')
  send(s, 'file', 'post')
  nextStop(s)
  touchOpening(s, '59')
  if (early) send(s, 'broadcast', '59')
  else {
    nextStop(s)
    crewTransfer(s)
    for (const id of current(s).ids) send(s, 'pen', id)
    send(s, 'file', 'send')
  }
  return s
}
function replay(s) {
  assert.deepEqual(restore(save(s)), s)
}
function press(s, ...ids) {
  for (const id of ids) {
    send(s, 'air', id)
    if (traveling(s)) {
      assert.equal(advance(s, 3), 3)
      replay(s)
      assert.equal(issue(s, 'air', 'finish'), false)
      assert.equal(advance(s, END), 5)
    }
    replay(s)
  }
}
function contact(s) {
  press(s, '59', 'alert')
  assert.match(consoleSlip(s), /Soviet bomber confirmed/)
  press(s, '59')
  assert.equal(airCue(latest(s)), 'airCaptain')
  press(s, 'NORAD', 'TOM', 'RESCUE')
  assert.equal(activeAir(s).stage, 'general')
}
test('Early and regular calls put the pilots on the glass. Both paths return to the same sector watch.', () => {
  for (const early of [true, false]) {
    const s = start(0, early)
    const symbols = () => frame(s, { grid: true }).records.map((r) => r.id)
    assert.deepEqual(symbols(), ['59', 'TOM', 'JACK', 'NORAD'])
    for (const k of ['delegate', 'manual', 'pen', 'ack', 'decide', 'inquire', 'response'])
      assert.equal(issue(s, k, '59'), false)
    assert.equal(advance(s, END), 0)
    assert.equal(issue(s, 'air', 'alert'), false)
    contact(s)
    assert.deepEqual(frame(s, {}).links, [
      ['59', 'NORAD'],
      ['TOM', 'RESCUE'],
    ])
    assert.equal(activeAir(s).held, early)
    assert.equal(activeAir(s).alarm, !early)
    press(s, 'trust')
    assert.equal(airCue(latest(s)), 'airTurn')
    assert.equal(issue(s, 'air', 'hold'), false)
    press(s, 'finish')
    assert.equal(s.serial, 4)
    assert.equal(s.tour.current.calls, 4)
    assert.equal(s.midnight.ok, true)
    assert.equal(activeAir(s), null)
    nextStop(s)
    assert.deepEqual(s.alerts, ['plan'])
    replay(s)
  }
})

test('Two recommendations from the same situation change the cost, never the captain’s orders', () => {
  for (const seed of [0, 64]) {
    const trust = start(seed)
    contact(trust)
    const hold = restore(save(trust))
    press(trust, 'trust', 'finish')
    press(hold, 'hold', 'finish')
    assert.equal(latest(trust).standDown, latest(hold).standDown)
    assert.notEqual(latest(trust).consequence, latest(hold).consequence)
    assert.equal(trust.crisis.orlov.returned, seed === 0)
    assert.equal(trust.world.trust > hold.world.trust, seed === 0)
    for (const s of [trust, hold]) {
      send(s, 'mode', 'quiet')
      send(s, 'delegate')
      advance(s, SHIFT)
      assert.equal(s.time, latest(s).closed + SHIFT)
      replay(s)
    }
    assert.ok(hold.crisis.recalls[0].charged)
    assert.equal(hold.crisis.recalls[0].cost, 18)
  }
})

test('The fork in the rescue story is playable from the voices alone. Time and testimony both matter.', () => {
  for (const seed of [1, 2, 17, 18]) {
    const safe = start(seed, false)
    press(safe, '59', 'wait', 'TOM')
    const pilot = clips[airCue(latest(safe))][3].includes('sick') ? 'TOM' : 'JACK'
    if (pilot === 'JACK') press(safe, pilot)
    const missed = restore(save(safe)),
      late = restore(save(safe)),
      rumor = restore(save(safe))
    const before = safe.lines
    press(safe, 'rush', 'RESCUE', pilot, 'NORAD')
    assert.equal(safe.lines, before - 1)
    assert.ok(activeAir(safe).saved && !activeAir(safe).alarm)
    press(missed, 'NORAD', pilot, 'RESCUE')
    assert.equal(airCue(latest(missed)), 'airLost')
    assert.equal(activeAir(missed).alarm, false)
    press(late, 'RESCUE', pilot, 'NORAD')
    assert.equal(activeAir(late).alarm, true)
    assert.equal(activeAir(late).saved, true)
    press(rumor, 'rush', 'RESCUE', pilot === 'TOM' ? 'JACK' : 'TOM', 'NORAD')
    assert.equal(activeAir(rumor).clear, false)
    assert.equal(activeAir(rumor).alarm, true)
  }
})

test('An old watch replays with the old assignments before joining the new response', () => {
  const legacy = start(1, true, '')
  assert.equal(activeAir(legacy), null)
  replay(legacy)
  send(legacy, 'response')
  assert.equal(activeAir(legacy).stage, 'warning')
  assert.equal(issue(legacy, 'response'), false)
  replay(legacy)
  const answered = start(0, true, '')
  send(answered, 'decide', 'watch')
  send(answered, 'response')
  assert.equal(activeAir(answered), null)
  assert.equal(latest(answered).order, 'watch')
  replay(answered)
})

test('Emergency delegation still returns the scope. A pilot lost in October cannot speak on Saturday.', () => {
  for (const seed of [1, 17]) {
    const s = start(seed, false)
    press(s, '59', 'wait')
    const pilot = activeAir(s).hurt
    press(s, pilot, 'NORAD', pilot, 'RESCUE', 'finish')
    send(s, 'mode', 'quiet')
    send(s, 'delegate')
    let saturday = false
    for (let i = 0; !s.done && i < 150; i++) {
      const c = latest(s)
      if (activeAir(s) && s.alerts[0] === 'incident') {
        assert.equal(c.day, 11)
        assert.equal(voiceName(c, pilot), 'Bill')
        saturday = true
        const first = c.air.hurt
        for (const v of [
          c.id,
          'alert',
          first,
          'NORAD',
          first === 'TOM' ? 'JACK' : 'TOM',
          'RESCUE',
          'finish',
        ]) {
          send(s, 'air', v)
          if (traveling(s)) advance(s, END)
        }
      } else if (s.alerts[0] === 'incident') {
        send(s, 'decide', c.phase === 'verdict' ? 'resume' : c.day === 6 ? 'phones' : 'send')
      } else if (s.alerts.length) send(s, 'ack')
      else if (!s.tour.auto) send(s, 'delegate')
      else nextStop(s)
    }
    assert.ok(saturday)
    assert.equal(s.time, END)
    assert.equal(s.tour.history.length, 39)
    assert.match(final(s), /is missing/)
    replay(s)
  }
})
