import assert from 'node:assert/strict'
import test from 'node:test'
import { board, coverageTitle, isAssignment, jobTitle, updates } from '../../game/center/director-desk.js'
import { forecast, recordCase } from '../../game/center/director-model.js'
import { continuous, elapse, END, instruct } from '../../game/center/continuous-model.js'

const issue = (s, ...args) => assert.ok(instruct(s, ...args), args.join(' '))

function assignment(day) {
  const { s } = continuous()
  issue(s, 'delegate', 'continuous')
  while (!s.done) {
    elapse(s, END)
    if (isAssignment(s)) {
      if (s.watch === day) return s
      if (!s.watch) issue(s, 'assign', 0, 'service')
    }
    if (s.tour.alert?.kind === 'chief') issue(s, 'rule', 0)
    else if (s.tour.alert) issue(s, 'release')
  }
  assert.fail('No assignment on day ' + day)
}

test('the first plan shows the shortfall, keeps advanced help available and leads with the actual result', () => {
  const s = assignment(0)
  const before = structuredClone(s)
  const card = board(s)
  assert.deepEqual(s, before)
  assert.match(card, /Put Night on Shop/)
  assert.match(card, /min short/)
  assert.equal(coverageTitle(s), 'Help Jean find the glove')
  assert.doesNotMatch(card.split('<details')[0], /data-do="cover"|trust|fatigue/)
  issue(s, 'assign', 0, 'service')
  assert.match(board(s), /Both jobs on time/)
  issue(s, 'release')
  elapse(s, Math.min(...forecast(s).map((f) => f.at)) - s.time)
  const now = board(s).split('<details')[0]
  assert.equal(jobTitle(s), 'Jean found the glove')
  assert.match(now, /driver’s taking it up to the ward/)
  assert.doesNotMatch(now, /which bag|can you try baggage/)
  assert.match(updates(s), /Trust unchanged/)
})

test('the evening offer uses the split forecast and carries the family line into the report', () => {
  const s = assignment(6)
  const before = structuredClone(s)
  const card = board(s)
  assert.deepEqual(s, before)
  assert.match(card, /Give Mae a break and take a report/)
  const [, order, index] = card.match(/data-do="planCover" data-value="(\w+)-(\d+)"/)
  assert.equal(order, 'rest')
  issue(s, 'assign', s.tour.team, order)
  assert.equal(s.tour.director.active.focus, Number(index))
  const expected = forecast(s)[index].short
  assert.ok(expected > 0 && expected <= 30)
  assert.ok(card.includes('need ' + expected + ' minutes'))
  assert.equal(coverageTitle(s), 'Open a family line')
  assert.match(board(s), /data-do="cover" data-value="0"/)
  assert.doesNotMatch(board(s), /data-do="planCover"/)
  issue(s, 'focus', 1)
  assert.equal(coverageTitle(s), 'Give Mae time to call home')
  issue(s, 'focus', Number(index))
  issue(s, 'take')
  recordCase(s, { id: 'test' }, true)
  const [revised, history] = board(s).split('<details')
  assert.match(revised, /Both jobs on time/)
  assert.doesNotMatch(revised, /Who can cover|give me your headset/)
  assert.match(history, /give me your headset/)
})
