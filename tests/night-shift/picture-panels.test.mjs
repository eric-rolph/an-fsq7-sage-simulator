import assert from 'node:assert/strict'
import test from 'node:test'
import { create, SHIFT, clock } from '../../game/center/picture-model.js'
import { forecast, runDetail, startTime } from '../../game/center/director-model.js'
import { rotate } from '../../game/center/continuous-plant.js'
import { duties } from '../../game/center/sector-duties.js'
import { plan, command, results, log, final } from '../../game/center/picture-panels.js'

function assignment(day) {
  const s = create()
  s.watch = day
  s.time = startTime(day)
  const a = s.tour
  a.shift = Math.floor(s.time / SHIFT)
  rotate(s, a.shift % 3)
  a.order = a.orders[a.team]
  runDetail(
    s,
    () => true,
    () => {},
  )
  return s
}

test('both slots on the duty board reflect the live forecast for every shift', () => {
  for (let day = 0; day < 13; day++) {
    const s = assignment(day)
    const a = s.tour,
      p = a.director.active
    for (const job of p.jobs) {
      a.orders[a.team] = a.order = job.desk
      const before = structuredClone(s)
      const html = plan(s)
      assert.deepEqual(s, before)
      assert.ok(html.includes(duties[day].title))
      assert.ok(html.includes('data-value="' + a.team + '-' + p.original[a.team] + '"'))
      assert.ok(html.includes('data-act="commit"'))
      for (const result of forecast(s)) {
        assert.ok(html.includes(duties[day].jobs[result.index].title))
        const due = clock(p.jobs[result.index].due).slice(0, 5)
        const outcome = result.ok ? 'Finish ' + clock(result.at).slice(0, 5) : result.short + ' min short'
        assert.ok(html.includes('Due ' + due))
        assert.ok(html.includes(outcome))
      }
      if (p.jobs.some((j) => j.due > (a.shift + 1) * SHIFT))
        assert.ok(html.includes('data-value="' + ((a.shift + 1) % 3) + '-'))
    }
  }
})

test('the first duty explains a split, previews cover for the selected job and retires spent actions', () => {
  const s = assignment(0),
    a = s.tour,
    p = a.director.active
  assert.match(plan(s), /night crew on Computer/)
  assert.match(plan(s), /Up to 30 min for Phones/)
  a.orders[0] = a.order = 'service'
  assert.match(plan(s), /Both jobs are on schedule/)
  p.focus = 1
  p.jobs[1].left = 15 * 11
  assert.match(plan(s), /Up to 11 min for Computer/)
  p.cover = 2
  s.outcome = { id: '47', released: 19 }
  assert.match(plan(s), /Track 47 · You freed an operator for 19 minutes/)
  assert.doesNotMatch(plan(s), /data-act="cover"/)
  s.outcome = null
  while (a.director.active) {
    s.time++
    runDetail(
      s,
      () => true,
      () => {},
    )
  }
  const summary = results(s)
  for (const r of a.director.history) {
    const job = duties[0].jobs[r.index]
    assert.ok(summary.includes(r.ok ? job.win : job.loss))
    assert.ok(summary.includes(clock(r.at).slice(0, 5)))
  }
  assert.doesNotMatch(plan(s), /data-act="commit"/)
})

test('the command desk represents all three crews, standing orders and recall choices', () => {
  const s = create()
  for (const mode of ['shift', 'command', 'quiet']) {
    s.tour.recall = mode
    const before = structuredClone(s)
    const html = command(s)
    assert.deepEqual(s, before)
    assert.ok(html.includes('data-value="' + mode + '" aria-pressed="true"'))
    for (const [index, order] of s.tour.orders.entries()) {
      assert.ok(html.includes('data-value="' + index + '-' + order + '" aria-pressed="true"'))
    }
    assert.match(html, /A · On duty/)
    assert.match(html, /B · Standby/)
    assert.match(html, /data-act="delegate"/)
  }
  s.tour.auto = true
  assert.match(command(s), /data-act="manual"/)
})

test('the duty log escapes entries, reports the current shift once and carries totals into relief', () => {
  const s = create(),
    a = s.tour
  s.log.push({ at: 1, text: '<entry> & note' })
  Object.assign(a.current, { calls: 4, good: 2, personal: 3, late: 1 })
  const before = structuredClone(s)
  const live = log(s)
  assert.deepEqual(s, before)
  assert.match(live, /&lt;entry&gt; &amp; note/)
  assert.match(live, /1 disputed · 1 late/)
  assert.match(live, /3 handled by you/)
  assert.match(live, /Shifts · 1 of 39/)
  s.done = true
  a.history.push(a.current)
  assert.match(log(s), /Shifts · 1 of 39/)
  assert.match(final(s), /2 \/ 4/)
  assert.match(final(s), /under alert/)
})
