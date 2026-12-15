import test from 'node:test'
import assert from 'node:assert/strict'
import { continuous, elapse, END, instruct, snapshot, recover } from '../../game/center/continuous-model.js'
import { clips } from '../../game/center/watch-floor.js'
import { conversation, floorKeys, spoken, transcript } from '../../game/center/floor-channel.js'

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
      assert.equal(lines.length, 2)
      assert.notEqual(lines[0].speaker, lines[1].speaker)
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
