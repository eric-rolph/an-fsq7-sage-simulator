import test from 'node:test'
import assert from 'node:assert/strict'
import { continuous, elapse, instruct, END } from '../../game/center/continuous-model.js'
import {
  delegation,
  orders,
  recallCard,
  journal,
  ending,
  situation,
} from '../../game/center/continuous-desk.js'

test('the chief and shift orders share a single recall preference', () => {
  const { s } = continuous()
  assert.match(delegation(s), /Delegate until 08:00/)
  assert.match(delegation(s), /Al, Jean and Frank/)
  assert.match(delegation(s), /Delegate across shifts/)
  for (const mode of ['normal', 'urgent', 'all', 'director']) {
    assert.ok(instruct(s, 'recall', mode))
    for (const html of [delegation(s), orders(s, 1)]) {
      assert.equal(html.match(/aria-pressed="true"/g).length, 1)
      assert.match(html, new RegExp('data-value="' + mode + '"[^>]+aria-pressed="true"'))
    }
  }
  const previous = continuous(0, false).s
  assert.doesNotMatch(orders(previous, 0), /data-value="director"/)
})

test('the first handover distinguishes late work from finished jobs and names the next crew', () => {
  const { s } = continuous()
  assert.ok(instruct(s, 'delegate', 'watch'))
  elapse(s, END)
  while (s.tour.alert?.kind !== 'assignment') {
    assert.ok(instruct(s, 'release'))
    elapse(s, END)
  }
  const pending = journal(s)
  assert.match(pending, /Due 03:15/)
  assert.match(pending, /Due 04:45/)
  assert.doesNotMatch(pending, /Jean found the glove/)
  while (s.tour.alert?.kind !== 'relief') {
    assert.ok(instruct(s, 'release'))
    elapse(s, END)
  }
  const [brief, notes] = recallCard(s).split('<details class="watch-notes">')
  assert.match(brief, /Ruth, Bill and Jo/)
  assert.match(brief, /Done · Help Jean/)
  assert.match(brief, /Late · Help Frank/)
  assert.match(brief, /Delegate next shift/)
  assert.match(notes, /Since your last call/)
  assert.ok(instruct(s, 'release'))
  assert.equal(s.tour.until, 2)
  assert.match(situation(s), /Until needed/)
})

test('after 13 days the full assignment record matches the result above the report totals', () => {
  const { s } = continuous()
  assert.ok(instruct(s, 'delegate', 'continuous'))
  while (!s.done) {
    elapse(s, END)
    if (!s.done) assert.ok(instruct(s, 'release'))
  }
  const history = s.tour.director.history
  const tally = history.filter((e) => e.ok).length + ' of 26'
  const [result, stats] = ending(s).split('<details class="watch-notes">')
  assert.ok(result.includes(tally + ' jobs on time'))
  assert.match(result, /Ames/)
  assert.match(stats, /Reports, crew and computers/)
  const book = journal(s)
  assert.ok(book.includes(tally + ' on time'))
  assert.equal(book.match(/class="job-note/g).length, 26)
  assert.match(book, /39 of 39 complete/)
  assert.match(book, /News received · 30/)
  assert.doesNotMatch(book + result + stats, /undefined|NaN/)
})
