import assert from 'node:assert/strict'
import test from 'node:test'
import { create, SHIFT, clock, issue, advance, END, restore, save } from '../../game/center/picture-model.js'
import { forecast, overtimeOffer, runDetail, startTime } from '../../game/center/director-model.js'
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

test('the chief can always split the crew. The plan distinguishes scope custody and daily report credit', () => {
  const s = assignment(0)
  // A live entry must be handled before the chief can issue the paper.
  assert.match(plan(s), /Take a track/)
  assert.doesNotMatch(plan(s), /Check the picture/)
  s.queue = []
  s.active = null
  const html = plan(s)
  assert.match(html, /data-value="0-chief"[^>]*>Split jobs/)
  assert.match(html, /Check the picture/)
  assert.match(html, /Hand scope to crew/)
  assert.match(html, /Return to watch/)
  assert.match(html, /00:55/)
  assert.equal(issue(s, 'order', '0-chief'), true)
  assert.match(plan(s), /Both jobs are on schedule/)
  s.reports.push({ day: 0 })
  assert.equal(issue(s, 'delegate'), true)
  assert.match(plan(s), /Take a track/)
  assert.match(plan(s), /Crew keeps the scope/)
})

test('overtime forecasts both jobs exactly and charges only the next crew at relief', () => {
  const s = assignment(0)
  const a = s.tour
  const before = structuredClone(s)
  const preview = overtimeOffer(s)
  assert.equal(preview.team, 1)
  assert.equal(preview.minutes, 45)
  assert.match(plan(s), /3 of 3 calls left/)
  assert.match(plan(s), /08:00 with \+24 fatigue/)
  assert.deepEqual(s, before)
  assert.equal(issue(s, 'overtime'), true)
  assert.deepEqual(forecast(s), preview.forecast)
  assert.deepEqual(a.teams, before.tour.teams)
  assert.match(command(s), /Day crew worked overtime/)
  assert.match(plan(s), /2 calls left/)
  assert.equal(issue(s, 'focus', '1'), true)
  assert.equal(issue(s, 'overtime'), false)
  assert.equal(issue(s, 'focus', '0'), true)
  const tick = () => runDetail(s, () => true, () => {})
  while (a.director.active) {
    s.time++
    tick()
  }
  assert.deepEqual(a.director.history, preview.forecast.slice().sort((x, y) => x.at - y.at))
  const outcome = results(s)
  assert.match(outcome, /Lines 3 → 4/)
  assert.match(outcome, /Computer B wear/)
  s.duty = 1
  assert.match(log(s), /Computer B wear/)
  s.time = SHIFT
  a.shift = 1
  rotate(s, 1)
  tick()
  tick()
  assert.deepEqual(s.world.fatigue, before.tour.teams[1].fatigue.map((v) => v + 24))
  assert.deepEqual(a.teams[0], before.tour.teams[0])
  assert.deepEqual(a.teams[2], before.tour.teams[2])
  assert.doesNotMatch(command(s), /Day crew worked overtime/)
})

test('overtime applies the remaining minutes, posts the results once and refuses an archived watch', () => {
  const s = assignment(0)
  const d = s.tour.director
  s.edition = 1
  assert.equal(issue(s, 'overtime'), false)
  assert.doesNotMatch(plan(s), /data-act="overtime"/)
  s.edition = 2
  while (!d.history.length) {
    s.time++
    runDetail(s, () => true, () => {})
  }
  const j = d.active.jobs[d.active.focus]
  j.left = 12 * 15
  const offer = overtimeOffer(s)
  assert.equal(offer.minutes, 12)
  assert.equal(issue(s, 'overtime'), true)
  assert.deepEqual(s.alerts, ['results'])
  assert.equal(d.active, null)
  assert.deepEqual(j.result, offer.forecast[j.result.index])
  assert.equal(issue(s, 'overtime'), false)
  assert.equal(d.history.length, 2)
})

test('overtime calls are capped across days, saved, and charged in replay', () => {
  const s = create(31)
  let plans = 0
  issue(s, 'delegate')
  for (let n = 0; plans < 4 && n < 200; n++) {
    advance(s, END)
    if (s.alerts[0] === 'plan') {
      // Division can reopen the same duty board to return a report.
      const firstVisit = s.tour.director.active.day === plans
      assert.equal(issue(s, 'overtime'), firstVisit && plans < 3)
      if (firstVisit) plans++
      assert.deepEqual(restore(save(s)), s)
    }
    if (s.alerts[0] === 'machine') issue(s, 'swap')
    if (s.alerts.length) issue(s, 'ack')
    if (!s.tour.auto) issue(s, 'delegate')
  }
  assert.equal(plans, 4)
  assert.equal(s.tour.director.overtime.length, 3)
  assert.equal(s.tour.director.overtime.every((call) => call.charged), true)
  assert.match(plan(s), /No overtime calls left/)
  assert.deepEqual(restore(save(s)), s)
})

test('the final review names the returned report. The duty log retains and escapes every readback', () => {
  const s = create()
  s.done = true
  s.tour.history.push(s.tour.current)
  s.reports.push({ day: 0, at: 450, title: 'First receipt', ok: true, personal: true, after: 'Receipt confirmed.' })
  assert.match(final(s), /missing reports/)
  s.reports.push({ day: 1, at: 10800, title: 'Next <count>', ok: false, personal: false, after: 'A & B disagree.' })
  const html = log(s)
  assert.match(html, /Special reports · 1 of 2 accepted/)
  assert.match(html, /16 Oct · 01:00 · Your report · Accepted/)
  assert.match(html, /17 Oct · 00:00 · Crew report · Returned/)
  assert.match(html, /A &amp; B disagree/)
  const handover = final(s)
  assert.match(handover, /1 of 2 special reports accepted/)
  assert.match(handover, /Next &lt;count&gt;/)
  assert.doesNotMatch(handover, /Division accepts/)
})

test('the handover uses the same standards the director can see at the command desk', () => {
  const s = create()
  const requirements = /Confidence 75\+ · 22 jobs on time · 13 reports accepted · Records clear/
  assert.match(command(s), requirements)
  assert.match(log(s), requirements)
  s.done = true
  s.tour.history.push(s.tour.current)
  s.reports = duties.map(({ title }, day) => ({ day, title, ok: true, personal: true, after: 'Accepted' }))
  s.tour.director.history = Array.from({ length: 26 }, (_, i) => ({
    day: Math.floor(i / 2),
    index: i % 2,
    at: 450,
    ok: i < 21,
  }))
  s.world.trust = 75
  assert.match(final(s), /missed 5 deadlines/)
  s.tour.director.history[21].ok = true
  assert.match(final(s), /Division accepts/)
  s.world.trust = 74
  assert.doesNotMatch(final(s), /Division accepts/)
  s.world.trust = 75
  s.world.backlog.push({ id: '47' })
  assert.doesNotMatch(final(s), /Division accepts/)
  s.world.backlog.length = 0
  s.reports[2].ok = false
  assert.doesNotMatch(final(s), /Division accepts/)
})

test('the duty board explains signed, disputed and late reports even when no operator is freed', () => {
  const s = assignment(0)
  s.outcome = { id: '47', title: 'First receipt', ok: true, text: 'Boston keeps AF261.', delta: 4, released: 30 }
  const signed = plan(s)
  assert.match(signed, /Signed · First receipt · Confidence \+4/)
  assert.match(signed, /Boston keeps AF261/)
  assert.match(signed, /freed an operator for 30 minutes/)
  Object.assign(s.outcome, { ok: false, text: 'Boston retains <47>.', delta: -8, released: 0 })
  const returned = plan(s)
  assert.match(returned, /Returned · First receipt · Confidence −8/)
  assert.match(returned, /Boston retains &lt;47&gt;/)
  assert.doesNotMatch(returned, /freed an operator/)
  Object.assign(s.outcome, { title: undefined, late: true, text: 'No entry for 47.', delta: -4 })
  assert.match(plan(s), /Late · Track 47 · Confidence −4/)
  assert.match(plan(s), /No entry for 47/)
})
