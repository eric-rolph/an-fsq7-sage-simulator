import test from 'node:test'
import assert from 'node:assert/strict'
import { continuous, elapse, END, instruct, snapshot, recover } from '../../game/center/continuous-model.js'
import { clips, joins, exchanges } from '../../game/center/watch-floor.js'
import {
  FloorChannel,
  conversation,
  deskKeys,
  floorKeys,
  spoken,
  transcript,
} from '../../game/center/floor-channel.js'

test('the voice follows the person on duty, the queue and the pressure in the room', () => {
  const { s } = continuous()
  for (const [team, crew] of s.tour.teams.entries()) {
    s.tour.team = team
    for (const voice of ['id', 'new', 'reply', 'clock', 'liaison', 'call', 'relayed']) {
      const who = ['liaison', 'call', 'relayed'].includes(voice) ? 1 : 0
      const key = team + '-' + (voice === 'relayed' ? 'call' : voice)
      const line = (n, queued = false) => spoken(deskKeys(s, { voice }, n, queued))[0]
      s.world.pressure = 0
      s.world.fatigue = [0, 0, 0]
      s.world.fatigue[1 - who] = 65
      assert.equal(line(0).key, key)
      assert.equal(line(0, true).key, key + '-busy')
      assert.equal(line(0, true).speaker, crew.names[who])
      s.world.fatigue[who] = 65
      assert.equal(line(0).speaker, crew.names[who])
      assert.equal(line(0).key, key + '-tired')
      s.world.pressure = 4
      assert.deepEqual(
        [0, 1, 2, 3].map((n) => line(n).key),
        [key + '-tired', key, key + '-busy', key + '2'],
      )
    }
  }
  assert.deepEqual(deskKeys(s, { intercom: 'ames' }, 0, true), ['0-ames', '0-amesPilot'])
})

test('each cut has a speaker and caption, and intercom keys follow desk assignments', () => {
  let end = 0
  for (const [start, stop, name, line] of Object.values(clips)) {
    assert.equal(start, end)
    assert.ok(stop > start && name && line)
    end = stop
  }
  const { s } = continuous()
  for (const [team, crew] of s.tour.teams.entries()) {
    for (const [key, desk] of [
      ['id', 0],
      ['reply', 0],
      ['liaison', 1],
      ['call', 1],
      ['switch', 2],
      ['relief', 1],
    ]) {
      for (const alternate of [true, false]) {
        const [line] = spoken(floorKeys(team, { voice: key }, alternate))
        assert.equal(line.speaker, crew.names[desk])
      }
    }
  }
})

test('a cut-in can shorten a pause but never skips a voice or outlasts its reply', () => {
  const used = new Set()
  for (const keys of [...Object.values(exchanges), ['0-ames', '0-amesPilot', '0-amesID']]) {
    for (let i = 1; i < keys.length; i++) {
      const [a, b] = clips[keys[i - 1]]
      const [c, d] = clips[keys[i]]
      const gap = joins[keys[i]]
      assert.ok(Number.isFinite(gap) && b - a + gap > 0 && d - c + gap > 0, keys[i])
      used.add(keys[i])
    }
  }
  assert.deepEqual(used, new Set(Object.keys(joins)))
  assert.ok(joins['detail-1d'] < -0.2)
})

test('all thirteen assignments use the people on duty, including those delivered with the news', () => {
  const { s } = continuous()
  instruct(s, 'delegate', 'continuous')
  const heard = []
  while (!s.done) {
    elapse(s, END)
    if (s.done) break
    const keys = conversation(s)
    if (keys.length) {
      const lines = spoken(keys)
      assert.ok(lines.length >= 2)
      for (let i = 1; i < lines.length; i++) assert.notEqual(lines[i - 1].speaker, lines[i].speaker)
      const before = JSON.stringify(s)
      const caption = transcript(s)
      assert.equal(before, JSON.stringify(s))
      for (const { text, speaker } of lines) {
        assert.ok(s.tour.teams[s.tour.team].names.includes(speaker))
        assert.ok(caption.includes(text))
      }
      heard.push(keys[0])
    }
    assert.ok(instruct(s, 'release'))
  }
  assert.deepEqual(heard, ['mercy-in', ...Array.from({ length: 13 }, (_, i) => 'detail-' + i + 'a')])
})

test('Mercy 6 survives reload and neither name is given away before the two replies', () => {
  const run = continuous()
  instruct(run.s, 'delegate', 'watch')
  elapse(run.s, END)
  const { s } = recover(snapshot(run))
  assert.equal(transcript(s), transcript(run.s))
  assert.match(transcript(s), /Which one/)
  assert.doesNotMatch(transcript(s) + s.tour.alert.message, /Ames|Cole/)
  const id = s.tour.alert.id
  assert.ok(instruct(s, 'take'))
  assert.deepEqual(conversation(s), [])
  const t = s.tracks.find((t) => t.id === id)
  assert.ok(instruct(s, 'relay', id, t.relay[0]))
  const pilot = spoken(s.events.flatMap((e) => floorKeys(0, e)))
  assert.deepEqual(
    pilot.map((q) => q.speaker),
    ['Jean', 'Ames'],
  )
  assert.ok(t.liaison.includes(pilot[1].text))
  for (let i = 0; i < 10 && !s.events.some((e) => e.intercom === 'amesID'); i++) elapse(s, 1)
  const clerk = spoken(s.events.flatMap((e) => floorKeys(0, e))).find((q) => q.key === '0-amesID')
  assert.equal(clerk.speaker, 'Al')
  assert.ok(t.idDesk.startsWith(clerk.text))
})

// Exercise the real scheduler with a controllable audio clock. Advancing a
// frame is separate from ending a source, as it is on a busy browser thread.
function intercom(t) {
  const floor = new FloorChannel()
  const cuts = [],
    captions = [],
    frames = new Set()
  globalThis.document = { hidden: false }
  globalThis.requestAnimationFrame = (fn) => {
    frames.add(fn)
    return fn
  }
  globalThis.cancelAnimationFrame = (fn) => frames.delete(fn)
  t.after(() => {
    delete globalThis.document
    delete globalThis.requestAnimationFrame
    delete globalThis.cancelAnimationFrame
  })
  floor.recording = {}
  floor.ctx = {
    state: 'running',
    currentTime: 10,
    createGain: () => ({ gain: { setTargetAtTime() {} }, connect() {} }),
    createBufferSource: () => ({
      connect() {},
      start(at, offset, length) {
        cuts.push(this)
        Object.assign(this, { at, offset, length })
      },
      stop() {
        this.stopped = true
      },
    }),
  }
  function frame(at) {
    floor.ctx.currentTime = at
    const next = [...frames]
    frames.clear()
    for (const fn of next) fn()
  }
  const play = (keys, reply) => floor.play(keys, (key) => captions.push(key), reply)
  return { floor, cuts, captions, frame, play }
}

test('a speaker can interrupt before the first source ends without losing the highlight', async (t) => {
  const { play, cuts, captions, frame } = intercom(t)
  await play(['detail-1c', 'detail-1d'])
  assert.equal(cuts.length, 2)
  const [a, b] = cuts
  assert.equal(b.at, a.at + a.length + joins['detail-1d'])
  assert.ok(b.at < a.at + a.length)
  assert.equal(b.offset, clips['detail-1d'][0])
  frame(b.at - 0.01)
  assert.deepEqual(captions, ['detail-1c'])
  frame(b.at)
  a.onended()
  assert.deepEqual(captions, ['detail-1c', 'detail-1d'])
  b.onended()
  assert.equal(captions.at(-1), null)
})

test('protected replies append during loading and playback, even across a skipped frame', async (t) => {
  const { floor, play, cuts, captions, frame } = intercom(t)
  let ready
  floor.recording = new Promise((resolve) => {
    ready = resolve
  })
  const loading = play(['0-ames'], true)
  await play(['0-amesPilot'], true)
  assert.equal(cuts.length, 0)
  ready({})
  await loading
  assert.equal(cuts.length, 2)
  await play(['0-amesID'], true)
  assert.equal(cuts.length, 3)
  const [jean, pilot, al] = cuts
  assert.equal(pilot.at, jean.at + jean.length + (joins['0-amesPilot'] ?? 0))
  assert.equal(al.at, pilot.at + pilot.length + (joins['0-amesID'] ?? 0))
  jean.onended()
  pilot.onended()
  frame(al.at)
  assert.deepEqual(captions, ['0-ames', '0-amesID'])
  assert.ok(floor.replies)
  al.onended()
  assert.equal(floor.replies, null)
})

test('replay and mute cancel scheduled speakers and a stale load cannot restart them', async (t) => {
  const { floor, play, cuts, captions, frame } = intercom(t)
  const pending = play(['0-amesID'], true)
  floor.stop()
  await pending
  assert.equal(cuts.length, 0)
  const hiding = play(['mercy-in', 'mercy-out'])
  document.hidden = true
  await hiding
  assert.equal(cuts.length, 0)
  document.hidden = false
  captions.length = 0
  await play(['mercy-in', 'mercy-out'])
  const stale = cuts[0].onended
  await play(['mercy-out'])
  const [first, second, replay] = cuts
  assert.ok(first.stopped && second.stopped)
  assert.equal(replay.at, first.at)
  stale()
  frame(second.at)
  assert.deepEqual(captions, ['mercy-in', 'mercy-out'])
  floor.stop()
  assert.ok(replay.stopped)
  assert.equal(replay.onended, null)
})
