import test from 'node:test'
import assert from 'node:assert/strict'
import { flight } from '../../game/center/crisis-flights.js'
import { standing } from '../../game/center/crisis-sky.js'

const weather = ['clear', 'fog', 'rain', 'wind']
function scene(seed, serial, changes = {}) {
  const day = Math.floor(serial / 7) % 13
  const state = {
    seed,
    serial,
    day,
    pressure: day % 6,
    weather: weather[day % 4],
    trust: (serial * 29) % 101,
    load: (serial * 61) % 101,
    ...changes,
  }
  const routine = standing(seed, state.day, state.pressure, state.weather, state.trust)
  return Object.freeze({ ...state, routine: Object.freeze(routine.map((t) => Object.freeze(t))) })
}

test('calls are stable across replays, named distinctly and valid for a full campaign', () => {
  const sources = new Set(),
    answers = new Set(),
    endings = new Set()
  for (const seed of [0, 1, 19621026, 20261215, 0xffffffff]) {
    const options = Array.from({ length: 150 }, (_, i) => scene(seed, i))
    const calls = options.map(flight)
    assert.deepEqual(calls, [...options].reverse().map(flight).reverse())
    assert.equal(new Set(calls.map((t) => t.name)).size, calls.length)
    for (const [i, t] of calls.entries()) {
      assert.ok(!options[i].routine.some((air) => air.name === t.name))
      for (const field of ['id', 'at', 'due']) assert.ok(!Object.hasOwn(t, field))
      for (const field of ['name', 'lead', 'idDesk', 'liaison', 'after']) {
        assert.ok(t[field].length > 0 && t[field].length <= 120, t[field])
        assert.doesNotMatch(t[field], /[{}]|undefined|NaN/)
      }
      if (t.answer === 'known') assert.ok((t.idDesk + ' ' + t.liaison).includes(t.name), t.name)
      if (t.answer === 'handoff' || t.answer === 'help') assert.notEqual(t.proof, 'idDesk')
      sources.add(t.proof)
      answers.add(t.answer)
      endings.add(t.after)
    }
    for (let i = 0; i < 91; i += 7) assert.equal(new Set(calls.slice(i, i + 7).map((t) => t.lead)).size, 7)
  }
  assert.deepEqual(sources, new Set(['liaison', 'idDesk', 'both']))
  assert.deepEqual(answers, new Set(['known', 'unknown', 'handoff', 'help']))
  assert.ok(endings.size >= 70)
})

test('a relay is an optional way to get the same message from a standing flight', () => {
  const marks = new Set()
  for (let serial = 0; serial < 150; serial++) {
    const state = scene(602, serial)
    const t = flight(state)
    if (!t.relay) continue
    const [id, code] = t.relay
    const witness = state.routine.find((v) => v.id === id)
    assert.ok(witness)
    assert.equal(witness.code, code)
    assert.ok(t.lead.includes(witness.name))
    assert.equal(t.proof, 'both')
    marks.add(id)
    const byPhone = flight({ ...state, routine: [] })
    assert.equal(byPhone.relay, undefined)
    for (const key of ['name', 'liaison', 'idDesk', 'proof', 'answer', 'after'])
      assert.equal(byPhone[key], t[key])
  }
  assert.equal(marks.size, 5)
})

test('the same request for a doctor can concern either flight; the named captain determines our duty', () => {
  const outcomes = new Set()
  for (let seed = 0; seed < 8; seed++) {
    for (let serial = 0; serial < 100; serial++) {
      const t = flight(scene(seed, serial))
      if (!t.name.startsWith('Mercy ')) continue
      const [, our, other] = t.idDesk.match(/I show Captain (\w+) on Mercy \d+\. Captain (\w+)/)
      const [, doctor, taken] = t.liaison.match(/Captain (\w+) needs a doctor.*Captain (\w+)’s flight/)
      assert.notEqual(our, other)
      assert.deepEqual(new Set([our, other]), new Set([doctor, taken]))
      assert.equal(t.proof, 'both')
      assert.equal(t.answer, our === doctor ? 'help' : 'handoff')
      outcomes.add(t.answer)
    }
  }
  assert.deepEqual(outcomes, new Set(['help', 'handoff']))
})

test('when two names come back, only the person on our flight determines who keeps it', () => {
  const reports = {
    Survey: /taken (\w+)\. You keep (\w+)/,
    Laboratory: /taken Dr\. (\w+).*still got Dr\. (\w+)/,
    Staff: /taken Lieutenant (\w+).*Lieutenant (\w+) is still with us/,
    'Staff callback': /took Lieutenant (\w+).*You’ve got (\w+) there/,
    'Air Ferry': /Captain (\w+) is still with us.*took Captain (\w+)/,
  }
  const seen = new Set()
  for (let seed = 0; seed < 8; seed++) {
    for (let serial = 0; serial < 150; serial++) {
      const t = flight(scene(seed, serial))
      const type = t.name.replace(/ \d+$/, '')
      if (t.proof !== 'both' || !Object.hasOwn(reports, type)) continue
      const variant = type === 'Staff' && t.liaison.includes('We took') ? 'Staff callback' : type
      const id = t.idDesk.match(
        /(\w+) (?:on(?: the copy I have for)?|signed for) (.+? \d+)\. (?:Dr\. |Lieutenant |Captain )?(\w+)/,
      )
      assert.ok(id, t.idDesk)
      const [, ours, flightName, other] = id
      assert.equal(flightName, t.name)
      assert.notEqual(ours, other)
      assert.ok(!t.liaison.includes(t.name), t.liaison)
      const report = t.liaison.match(reports[variant])
      assert.ok(report, t.liaison)
      const [, first, second] = report
      assert.deepEqual(new Set([first, second]), new Set([ours, other]))
      const taken = type === 'Air Ferry' ? second : first
      assert.equal(t.answer, taken === ours ? 'handoff' : 'known', t.liaison)
      seen.add(variant + ' ' + t.answer)
    }
  }
  for (const variant of Object.keys(reports)) {
    for (const answer of ['known', 'handoff']) assert.ok(seen.has(variant + ' ' + answer), variant)
  }
})

test('the same cast reacts to workload, pressure, public confidence and weather', () => {
  function count(overrides) {
    const n = { both: 0, help: 0, unknown: 0 }
    for (let seed = 0; seed < 5; seed++)
      for (let serial = 0; serial < 100; serial++) {
        const t = flight(
          scene(seed, serial, { day: 0, weather: 'clear', pressure: 0, trust: 80, load: 0, ...overrides }),
        )
        if (t.proof === 'both') n.both++
        if (t.answer === 'help') n.help++
        if (t.answer === 'unknown') n.unknown++
      }
    return n
  }
  const baseline = count({})
  assert.ok(count({ day: 11 }).both > baseline.both)
  assert.ok(count({ pressure: 5 }).both > baseline.both)
  assert.ok(count({ load: 100 }).both > baseline.both)
  assert.ok(count({ trust: 5 }).unknown > baseline.unknown)
  for (const w of weather.slice(1)) assert.ok(count({ weather: w }).help > baseline.help)
})
