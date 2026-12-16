import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import test from 'node:test'
import { create, current } from '../../game/center/picture-model.js'
import { clips, recording, deskCue } from '../../game/center/picture-voice.js'
import { clips as desks } from '../../game/center/watch-floor.js'
import { dispatches } from '../../game/center/sector-duties.js'

test('the picture intercom has a continuous cue sheet for its own sound file', () => {
  const source = new URL(recording, new URL('../../game/center/picture-voice.js', import.meta.url))
  assert.ok(source.pathname.endsWith('/audio/picture.mp3'))
  let end = 0
  for (const [key, [start, stop, name, line]] of Object.entries(clips)) {
    assert.equal(start, end, key)
    assert.ok(stop > start && name.trim() && line.trim(), key)
    end = stop
  }
  // The 64 kb/s constant-rate reel includes a few frames of padding and tags.
  assert.ok(Math.abs(statSync(source).size / 8000 - end) < 0.15)
})

test('the voice at each desk responds to workload, fatigue and the ruling', () => {
  for (const team of [0, 1, 2]) {
    const s = create()
    s.tour.team = team
    const [identification, liaison, shop] = s.tour.teams[team].names
    const t = current(s)
    t.serial = 6
    t.ready = 0
    const speaker = (modal = '') => desks[deskCue(s, modal)][2]
    assert.equal(speaker('machine'), shop)
    assert.equal(speaker(), identification)
    t.kind = 'pass'
    assert.equal(speaker(), liaison)
    s.world.fatigue[1] = 67
    assert.equal(deskCue(s, ''), team + '-call-tired')
    assert.equal(speaker(), liaison)
    s.world.fatigue[1] = 20
    t.due = 7
    assert.equal(deskCue(s, ''), team + '-call-busy')
    assert.equal(speaker(), liaison)
    s.outcome = { serial: 6, ok: true, ruling: 'transfer' }
    assert.equal(speaker(), liaison)
    s.outcome.ok = false
    assert.equal(speaker(), identification)
    assert.equal(deskCue(s, 'log'), null)
  }
})

test('the spoken introduction and news calls agree with the watch on duty', () => {
  const s = create()
  const { teams } = s.tour
  assert.equal(current(s).id, '47')
  assert.equal(current(s).code, 'AF261')
  assert.match(clips.first[3], /forty-seven/)
  assert.match(clips.identified[3], /Air Force two six one/)
  for (const key of ['first', 'identified', 'posted', 'second', 'third']) {
    assert.ok(teams[0].names.includes(clips[key][2]), key)
  }
  for (const [key, day] of [
    ['address', 6],
    ['saturday', 11],
    ['sunday', 12],
  ]) {
    const crew = teams[Math.floor(dispatches[day].hour / 8)]
    assert.ok(crew.names.includes(clips[key][2]), key)
  }
})

test('each shift alternates two different operators for new entries, rushes and relief', () => {
  for (const [i, team] of create().tour.teams.entries()) {
    for (const cue of ['new', 'rush', 'watch']) {
      const key = i + '-' + cue
      const [, , speaker, line] = clips[key]
      const [, , alternate, reply] = clips[key + '2']
      assert.ok(team.names.includes(speaker) && team.names.includes(alternate), key)
      assert.notEqual(speaker, alternate, key)
      assert.notEqual(line, reply, key)
    }
  }
})
