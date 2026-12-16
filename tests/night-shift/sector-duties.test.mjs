import assert from 'node:assert/strict'
import test from 'node:test'
import { dispatches, duties } from '../../game/center/sector-duties.js'
import { stories } from '../../game/center/director-stories.js'
import { continuous } from '../../game/center/continuous-model.js'
import { forecast, recordCase, runDetail, startTime } from '../../game/center/director-model.js'

test('each day has two distinct assignments in the existing workload and deadline order', () => {
  assert.equal(duties.length, 13)
  assert.equal(new Set(duties.map((d) => d.title)).size, duties.length)
  for (const [day, duty] of duties.entries()) {
    const desks = duty.jobs.map((j) => j.desk)
    assert.equal(desks.length, 2)
    assert.notEqual(desks[0], desks[1])
    assert.deepEqual(
      desks,
      stories[day].jobs.map((j) => j.desk),
    )
    assert.ok(duty.title && duty.lead)
    for (const job of duty.jobs) {
      assert.ok(job.title && job.win && job.loss)
      assert.notEqual(job.win, job.loss)
    }
  }
})

test('pages, relief credit and results follow the edition while the actual workload stays the same', () => {
  for (const [day, duty] of duties.entries()) {
    const records = [duty, stories[day]].map((entry) => {
      const { s } = continuous()
      s.tour.picture = entry === duty
      s.watch = day
      s.time = startTime(day)
      const chief = (_, kind, title, lead) => {
        assert.equal(kind, 'assignment')
        assert.equal(title, entry.title)
        assert.equal(lead, entry.lead)
        return true
      }
      const log = []
      const record = (_, __, text) => log.push(text)
      runDetail(s, chief, record)
      const { director, current } = s.tour
      const assigned = entry.jobs[director.active.focus]
      recordCase(s, { id: 'A17' }, true, record)
      assert.ok(current.events.at(-1).text.includes(assigned.title.toLowerCase()))
      const predicted = forecast(s)
      const end = Math.max(...predicted.map((result) => result.at))
      while (++s.time <= end) runDetail(s, chief, record)
      assert.equal(director.active, null)
      assert.equal(log.length, 2)
      for (const [i, outcome] of director.history.entries()) {
        assert.deepEqual(outcome, predicted[outcome.index])
        const job = entry.jobs[outcome.index]
        assert.ok(log[i].includes(outcome.ok ? job.win : job.loss))
      }
      return director.history
    })
    assert.deepEqual(records[0], records[1])
  }
})

test('the six private days show only the fictional watch log before Kennedy speaks', () => {
  assert.equal(dispatches.length, duties.length)
  const early = dispatches.slice(0, 6)
  for (const item of early) assert.equal(item.source, 'Watch log')
  assert.doesNotMatch(JSON.stringify([early, duties.slice(0, 6)]), /Cuba|quarantine|Khrushchev|Moscow/i)
  const speech = dispatches[22 - 16]
  assert.equal(speech.hour, 19)
  assert.match(speech.title, /Kennedy/)
  assert.match(speech.text, /quarantine/)
  for (const item of dispatches.slice(6)) assert.notEqual(item.source, 'Watch log')
  assert.equal(dispatches[24 - 16].hour, 10)
  assert.match(dispatches[27 - 16].text, /Turkey/)
  assert.match(dispatches.at(-1).title, /settlement/)
})

test('dispatches fit the sector clock and pressure eases on the final Sunday', () => {
  for (const { hour, pressure, title, source, text } of dispatches) {
    assert.ok(Number.isInteger(hour) && hour >= 0 && hour < 24)
    assert.ok(Number.isInteger(pressure) && pressure >= 0 && pressure <= 5)
    assert.ok(title && source && text)
  }
  assert.equal(dispatches[0].hour, 0)
  assert.equal(dispatches[0].pressure, 0)
  assert.ok(dispatches[6].pressure > dispatches[5].pressure)
  assert.equal(dispatches.at(-2).pressure, 5)
  assert.ok(dispatches.at(-1).pressure < dispatches.at(-2).pressure)
})
