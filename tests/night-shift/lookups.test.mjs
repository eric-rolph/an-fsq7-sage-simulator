import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mark, startLive } from '../../game/center/live-model.js'
import { lookup } from '../../game/center/lookups.js'
import { traffic } from '../../game/center/traffic.js'

test('the opening, paired and closing files retain their original flight numbers', () => {
  for (const level of [0, 1, 2]) {
    const s = startLive(1963, level)
    assert.equal(lookup(s, null), null)
    const prompts = s.calls.filter((c) => lookup(s, c))
    assert.deepEqual(
      prompts.map((c) => c.id),
      [3, 5, 8, 10, 12].slice(0, 3 + level),
    )
    for (const c of s.calls) {
      if (c.id === 1 || c.kind === 'final' || c.targets.length > 1) assert.equal(lookup(s, c), null)
    }
    // A paired call stays a pair even if its place in the timetable changes.
    const pair = s.calls.find((c) => c.targets.length === 2)
    assert.equal(lookup(s, { ...pair, id: 3 }), null)
  }
})

test('the prompt alone identifies exactly one filing at every office, including recalled pictures', () => {
  const seen = new Set()
  for (const level of [0, 1, 2]) {
    for (let seed = 0; seed < 32; seed++) {
      const s = startLive(seed, level)
      for (const c of s.calls) {
        const prompt = lookup(s, c)
        if (!prompt) continue
        const [, office, order] = /^(Boston|North|East) · (Oldest|Latest|Middle)$/.exec(prompt.tag)
        seen.add(prompt.tag)
        assert.equal(prompt.short, office)
        assert.ok(prompt.text.includes(office))
        assert.match(prompt.hint, /bottom row/)
        assert.doesNotMatch(Object.values(prompt).join(' '), /\d/)

        // Read only the visible office letter and four-digit filing time.
        for (const time of [0, c.at, (c.frame ?? 0) * 2.6, c.limit, 240]) {
          assert.deepEqual(lookup({ ...s, time }, c), prompt)
          const rows = traffic(s.key, time, level).filter((r) => r.id.startsWith(office[0]))
          assert.equal(new Set(rows.map((r) => r.value)).size, rows.length)
          if (order === 'Middle') assert.equal(rows.length, 3)
          const chosen = rows.filter((r) => {
            const earlier = rows.filter((other) => other.value < r.value).length
            return earlier === { Oldest: 0, Middle: 1, Latest: rows.length - 1 }[order]
          })
          assert.deepEqual(
            chosen.map((r) => r.id),
            c.targets,
          )
          const active = { ...s, time: c.at, started: true, active: c.id, marks: [] }
          assert.equal(mark(active, rows.find((r) => r !== chosen[0]).id), false)
          assert.ok(mark(active, chosen[0].id))
          assert.ok(active.opened)
        }
      }
    }
  }
  for (const office of ['Boston', 'North', 'East']) {
    assert.ok(seen.has(office + ' · Latest'))
    assert.ok(seen.has(office + ' · Oldest'))
  }
  assert.ok(seen.has('Boston · Middle'))
  assert.ok(seen.has('East · Middle'))
})
