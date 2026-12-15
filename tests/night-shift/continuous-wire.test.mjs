import test from 'node:test'
import assert from 'node:assert/strict'
import { wires } from '../../game/center/continuous-wire.js'

const hour = 450
const day = hour * 24

test('the wire spans thirteen full watches in strict eight-second tick order', () => {
  const counts = Array(13).fill(0)
  assert.equal(wires[0].at, 0)
  assert.equal(wires[0].major, false)
  let previous = -1
  for (const event of wires) {
    const { at, source, title, text, pressure, worry, major } = event
    assert.ok(Number.isInteger(at) && previous < at && at < counts.length * day)
    assert.ok(Number.isInteger(pressure) && pressure >= 0 && pressure <= 5)
    assert.ok(Number.isInteger(worry) && worry >= -15 && worry <= 20)
    assert.equal(typeof major, 'boolean')
    assert.ok(source.trim() && title.trim() && text.trim())
    counts[Math.floor(at / day)]++
    previous = at
  }
  assert.ok(counts.every((n) => n >= 2 && n <= 3))
})

test('the public story breaks at seven on October 22 and leaves four handbacks to the director', () => {
  const speech = 6 * day + 19 * hour
  for (const event of wires.filter((w) => w.at < speech)) {
    assert.doesNotMatch([event.source, event.title, event.text].join(' '), /Cuba|quarantine|crisis|Havana/i)
    assert.ok(event.pressure <= 2)
  }
  const breaks = wires.filter((w) => w.major)
  assert.deepEqual(
    breaks.map((w) => Math.floor(w.at / day) + 16),
    [22, 24, 27, 28],
  )
  assert.equal(breaks[0].at, speech)
  assert.match(breaks[0].text, /Cuba/)
  assert.equal(breaks[1].at, 8 * day + 10 * hour)
  assert.ok(breaks[3].pressure < breaks[2].pressure && breaks[3].worry < 0)
})
