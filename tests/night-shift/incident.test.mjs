import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advance,
  create,
  current,
  issue,
  nextStop,
  save,
  restore,
  track,
  crewEstimate,
  SHIFT,
  END,
} from '../../game/center/picture-model.js'
import { crewTransfer, touchOpening, firstReceipt } from '../../game/center/midnight.js'
import { consoleSlip, frame } from '../../game/center/picture-console.js'
import { command, log, final } from '../../game/center/picture-panels.js'
import { latest, onCall } from '../../game/center/incident-model.js'
import { recording, clips } from '../../game/center/incident-voice.js'
import { statSync } from 'node:fs'

function send(s, key, v) {
  assert.ok(issue(s, key, v), [s.time, key, v, s.alerts].join(' '))
}
function roundTrip(s) {
  assert.deepEqual(restore(save(s)), s)
}
function fileCount(s) {
  nextStop(s)
  assert.ok(crewTransfer(s))
  for (const id of current(s).ids) send(s, 'pen', id)
  send(s, 'file', 'send')
}
function start(seed, early = true) {
  const s = create()
  if (seed !== null) send(s, 'scenario', String(seed))
  touchOpening(s, '47')
  send(s, 'file', 'post')
  nextStop(s)
  touchOpening(s, '59')
  if (early) send(s, 'broadcast', '59')
  else fileCount(s)
  return s
}

function staff(s, order, relief) {
  send(s, 'decide', order)
  if (s.outcome?.serial === 2) fileCount(s)
  assert.equal(s.alerts.length, 0)
  nextStop(s)
  assert.equal(s.time, 282)
  assert.ok(onCall(s))
  assert.equal(track(s, '59').code, 'RPT')
  send(s, 'decide', relief)
  nextStop(s)
  assert.deepEqual(s.alerts, ['plan'])
  return s
}

function verdict(s) {
  send(s, 'order', '0-service')
  send(s, 'mode', 'quiet')
  send(s, 'ack')
  send(s, 'delegate')
  nextStop(s)
  assert.equal(s.time, 495)
  assert.equal(latest(s).phase, 'verdict')
  assert.equal(frame(s, {}).marked[0], '59')
  roundTrip(s)
  return latest(s)
}

test('The first NORAD report interrupts once, even on a priority line. No shortcut can dismiss it.', () => {
  for (const early of [false, true]) {
    const s = start(0, early)
    assert.equal(onCall(s), true)
    assert.equal(latest(s).early, early)
    assert.match(consoleSlip(s), /NORAD has 59/)
    assert.equal(advance(s, END), 0)
    const before = save(s)
    for (const key of ['ack', 'delegate', 'manual', 'cover', 'pen', 'swap', 'correct', 'scenario'])
      assert.equal(issue(s, key, '59'), false)
    for (const v of ['resume', 'bring', 'phones', 'bogus']) assert.equal(issue(s, 'decide', v), false)
    assert.equal(save(s), before)
    const lines = s.lines
    assert.equal(issue(s, 'inquire', '47'), false)
    send(s, 'inquire', '59')
    assert.equal(issue(s, 'inquire', '59'), false)
    assert.equal(s.lines, lines - 1)
    assert.match(consoleSlip(s), /The aide/)
    roundTrip(s)
    staff(s, 'alert', 'bring')
    assert.equal(s.crisis.book.length, 1)
    roundTrip(s)
  }
})

test('One sealed outcome under different orders. The account from headquarters is fallible.', () => {
  for (const [seed, truth] of [
    [0, 'bomber'],
    [1, 'ours'],
    [2, 'open'],
    [12, 'bomber'],
  ]) {
    const fast = staff(start(seed), 'alert', 'bring')
    const late = staff(start(seed, false), 'watch', 'release')
    assert.equal(
      fast.tour.director.active.jobs[0].total - late.tour.director.active.jobs[0].total,
      (28 - 42) * 15,
    )
    const a = verdict(fast)
    const b = verdict(late)
    assert.equal(a.truth, truth)
    assert.equal(a.truth, b.truth)
    assert.notEqual(a.consequence, b.consequence)
    if (truth === 'bomber') assert.ok(fast.world.trust > late.world.trust)
    if (truth === 'ours') assert.ok(fast.world.trust < late.world.trust)
    if (seed === 12) assert.equal(a.concerned, false)
    if (seed === 1) assert.equal(a.concerned, true)
  }
})

test('Double watch covers the additional risk. All borrowed hours are charged once at the same relief.', () => {
  const s = staff(start(0), 'alert', 'bring')
  send(s, 'overtime')
  verdict(s)
  const solo = restore(save(s))
  send(s, 'decide', 'reinforce')
  send(solo, 'decide', 'resume')
  const t = { serial: 10 }
  assert.equal(crewEstimate(solo, t).risk - crewEstimate(s, t).risk, 8)
  assert.match(command(s), /Double watch/)
  for (const branch of [s, solo]) {
    send(branch, 'mode', 'quiet')
    nextStop(branch)
    assert.deepEqual(branch.alerts, ['standDown'])
    roundTrip(branch)
    send(branch, 'ack')
    advance(branch, SHIFT - 1 - branch.time)
    assert.equal(branch.time, SHIFT - 1)
    assert.match(firstReceipt(branch), /turned back/)
    // Account for the last eight seconds of ordinary off-duty rest.
    const rested = restore(save(branch))
    rested.crisis.recalls = []
    rested.tour.director.overtime = []
    advance(rested, 1)
    const before = rested.world.fatigue
    advance(branch, 1)
    const cost = 24 + 24 + (branch === s ? 16 : 0)
    assert.deepEqual(
      branch.world.fatigue,
      before.map((n) => Math.min(100, n + cost)),
    )
    assert.equal(branch.crisis.recalls[0].charged, true)
    assert.equal(branch.tour.director.overtime[0].charged, true)
    assert.ok(!branch.contacts.some((m) => m.incident))
    roundTrip(branch)
  }
})

test('A pre-incident journal can continue, including a call made before the update', () => {
  for (const early of [false, true]) {
    const old = start(null, early)
    roundTrip(old)
    assert.equal(old.crisis, undefined)
    const upgrade = restore(save(old))
    send(upgrade, 'scenario', '1')
    assert.equal(onCall(upgrade), true)
    const c = verdict(staff(upgrade, 'watch', 'release'))
    assert.equal(c.truth, 'ours')
    assert.equal(issue(upgrade, 'decide', 'reinforce'), false)
    send(upgrade, 'decide', 'resume')
    assert.equal(issue(upgrade, 'scenario', '2'), false)
    roundTrip(upgrade)
  }
  assert.equal(issue(create(1, 1), 'scenario', '0'), false)
  for (const value of ['-1', '4294967296', '', '1.5']) assert.equal(issue(create(), 'scenario', value), false)
})

test('Every crisis reaches the director on emergency delegation. Track reuse cannot rewrite 59.', () => {
  for (const first of [false, true]) {
    const s = create(first ? 199 : 44)
    send(s, 'scenario', '0')
    send(s, 'mode', 'quiet')
    send(s, 'delegate')
    const calls = []
    for (let count = 0; !s.done && count < 120; count++) {
      if (onCall(s)) {
        const { day, phase, id } = latest(s)
        assert.equal(track(s, id).incident, true)
        assert.match(consoleSlip(s), /Fictional incident/)
        calls.push([day, phase])
        const decision =
          phase === 'verdict'
            ? 'resume'
            : phase === 'relief'
              ? 'release'
              : day === 6
                ? first
                  ? 'phones'
                  : 'stay'
                : day === 8
                  ? first
                    ? 'send'
                    : 'keep'
                  : 'watch'
        send(s, 'decide', decision)
      } else if (s.alerts.length) send(s, 'ack')
      else if (!s.tour.auto) send(s, 'delegate')
      else nextStop(s)
    }
    assert.equal(s.time, END)
    assert.deepEqual(calls, [
      [0, 'call'],
      [0, 'relief'],
      [0, 'verdict'],
      ...[6, 8, 11].flatMap((d) => [
        [d, 'call'],
        [d, 'verdict'],
      ]),
    ])
    assert.equal(s.crisis.last, first ? 'relief' : 'inquiry')
    assert.match(log(s), /Track 59 · It was a Soviet bomber/)
    assert.match(final(s), /turned back/)
    roundTrip(s)
  }
})

test('The fictional intercom has three discrete voiced cues', () => {
  assert.ok(statSync(new URL('../../game/center/' + recording, import.meta.url)).size > 10000)
  let last = 0
  for (const key of ['warRoom', 'warRelief', 'warCall']) {
    const [start, end, speaker, words] = clips[key]
    assert.ok(start >= last && end > start)
    assert.match(speaker, /Jean|Frank/)
    assert.ok(words.length > 20)
    last = end
  }
})
