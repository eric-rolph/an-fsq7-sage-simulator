import assert from 'node:assert/strict'
import test from 'node:test'
import { consoleSlip, frame } from '../../game/center/picture-console.js'
import { create, current, issue, nextStop, save, restore, END } from '../../game/center/picture-model.js'

const send = (s, key, value) => assert.ok(issue(s, key, value), key + ' at ' + s.time)

test('an immediate correction costs a line and keeps the first mistake on record', () => {
  const s = create(8)
  send(s, 'delegate')
  for (let n = 0; n < 15 && !s.alerts.length; n++) {
    if (!s.tour.auto) send(s, 'delegate')
    nextStop(s)
  }
  assert.equal(s.alerts[0], 'plan')
  send(s, 'ack')
  send(s, 'cover')
  const t = current(s)
  const confidence = s.world.trust
  const lines = s.lines
  const wrong = t.paper.pool.find((id) => !t.ids.includes(id))
  send(s, 'pen', wrong)
  send(s, 'file', 'send')
  assert.equal(s.reports[0].ok, false)
  assert.equal(s.world.backlog.length, 1)
  assert.equal(s.alerts[0], 'plan')
  send(s, 'correct')
  send(s, 'ack')
  assert.equal(s.lines, lines - 1)
  assert.equal(issue(s, 'correct'), false)
  assert.deepEqual(restore(save(s)), s)
  for (const id of t.ids) send(s, 'pen', id)
  send(s, 'file', 'send')
  assert.equal(s.world.trust, confidence - 8)
  assert.equal(s.world.backlog.length, 0)
  assert.equal(s.tour.director.active.cover, 0)
  assert.equal(s.reports.length, 1)
  assert.equal(s.reports[0].corrected.ok, true)
  assert.equal(s.reports[0].ok, true)
  assert.equal(issue(s, 'correct'), false)
  assert.deepEqual(restore(save(s)), s)
})

test('the first air picture journal still replays the 47 and 59 conflict', () => {
  const old = {
    version: 1,
    seed: 17,
    time: 30,
    tape: [
      [0, 'pen', '47'],
      [0, 'request', ''],
      [6, 'file', 'post'],
      [24, 'pen', '47'],
      [24, 'pen', '59'],
      [24, 'request', ''],
    ],
  }
  const s = restore(JSON.stringify(old))
  assert.equal(s.edition, 1)
  assert.deepEqual(current(s).marks, ['47', '59'])
  assert.deepEqual(JSON.parse(save(s)), old)
  assert.equal(issue(s, 'overtime'), false)
  assert.equal(issue(s, 'correct'), false)
})

// Derive the marks independently from the printed rows and the lit labels.
// Neither the stored solution nor the list of candidate IDs is an input.
function readPaper({ form, rows }, records) {
  const lit = records.filter((r) => !r.dim).map(({ lines: [id, name] }) => ({ id, name }))
  const words = (label) => rows.find((r) => r.label === label)?.value.split(/[ ·]+/) ?? []
  const signed = new Map()
  for (const { label, value } of rows) {
    if (!['Signed', '', 'Amend'].includes(label)) continue
    // The last entry on paper supersedes a name on the original sheet.
    for (const [, id, name] of value.matchAll(/(\d{2})\s+([A-Z]+\d+)/g)) signed.set(id, name)
  }
  return lit
    .filter(({ id, name }) => {
      switch (form) {
        case 'receipt':
        case 'recall':
          return (
            words('Offered').includes(name) &&
            (!words('Signed for').includes(name) || words('Withdrawn').includes(name))
          )
        case 'count':
          return name === 'UNK' && !words('Last count').includes(id)
        case 'drill':
          return name.startsWith('EX') && !words('Reserve').includes(name)
        case 'copies':
          return signed.has(id) && signed.get(id) !== name
        case 'double':
          return !signed.has(id) && [...signed.values()].includes(name)
        default:
          assert.fail('Unknown report form ' + form)
      }
    })
    .map((r) => r.id)
}

for (const early of [false, true]) {
  test(
    'all thirteen reports are solvable from the slip and scope · ' + (early ? 'early' : 'on recall'),
    () => {
      const s = create(early ? 1515 : 0)
      send(s, 'delegate')
      for (let i = 0; i < 500 && !s.done; i++) {
        const alert = s.alerts[0]
        if (alert) {
          send(s, 'ack')
          if (alert === 'machine') send(s, 'swap')
          if (alert === 'plan' && early && !s.queue.length && s.reports.length === s.watch) send(s, 'cover')
          continue
        }
        const paper = current(s)?.paper
        if (!s.tour.auto && paper) {
          const slip = consoleSlip(s)
          for (const { value } of paper.rows)
            for (const item of value.split(/\s+·\s+|\s{2,}/)) assert.ok(slip.includes(item), item)
          const records = frame(s, {}).records
          const ids = readPaper(paper, records)
          assert.ok(ids.length, paper.title)
          for (const r of records.filter((r) => r.dim)) {
            assert.deepEqual(r.lines, [])
            assert.equal(issue(s, 'pen', r.id), false)
          }
          if (paper.day === 0) {
            const extra = records.find((r) => !r.dim && !ids.includes(r.id))
            const lines = s.lines
            send(s, 'pen', extra.id)
            send(s, 'audit')
            assert.ok(current(s).audit.includes(extra.id))
            assert.equal(issue(s, 'audit'), false)
            assert.equal(s.lines, lines - 1)
            send(s, 'pen', extra.id)
          }
          for (const id of ids) send(s, 'pen', id)
          if (paper.day === 6) assert.deepEqual(restore(save(s)), s)
          send(s, 'file', 'send')
          const filed = s.reports.at(-1)
          assert.equal(filed.day, paper.day)
          assert.ok(filed.ok && filed.personal, paper.title + ' · ' + ids.join(', '))
          if (early && paper.form === 'drill') {
            // A second cover on the same assignment must respect the exercise
            // symbols we just agreed to keep on the board.
            assert.equal(s.alerts[0], 'plan')
            send(s, 'ack')
            send(s, 'cover')
            assert.notEqual(current(s).kind, 'exercise')
          }
        } else if (!s.tour.auto) send(s, 'delegate')
        else nextStop(s)
      }
      assert.equal(s.time, END)
      assert.deepEqual(
        s.reports.map((r) => r.day),
        Array.from({ length: 13 }, (_, i) => i),
      )
    },
  )
}
