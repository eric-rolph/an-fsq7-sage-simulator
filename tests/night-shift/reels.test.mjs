import test from 'node:test'
import assert from 'node:assert/strict'
import { dossier } from '../../game/center/briefs.js'
import { suggest } from '../../game/center/chief.js'
import {
  advance,
  canClarify,
  issue,
  project,
  record,
  reviewFloor,
  startWatch,
  watches,
} from '../../game/center/model.js'
import { evaluateReel, frameRecords, makeReel, programs, reelNumber } from '../../game/center/reels.js'

// Solve from the displayed rows and the printed clue, independently of the answer key.
function readGlass(reel, frame) {
  const rows = frameRecords(reel, frame)
  const east = rows.filter((r) => r.kind === 'east')
  switch (reel.mode) {
    case 'flight':
      return rows.filter((r) => r.kind === 'boston' && reel.instruction.includes('B ' + r.code))
    case 'pair':
    case 'twins':
      return rows.filter((r) => rows.some((other) => r !== other && r.code === other.code))
    case 'high':
    case 'low': {
      const extreme = reel.mode === 'high' ? Math.max : Math.min
      const value = extreme(...east.map((r) => Number(r.value)))
      return east.filter((r) => Number(r.value) === value)
    }
    case 'sequence':
      return [...reel.instruction.matchAll(/[BNE] \d{2}/g)].flatMap(([label]) =>
        rows.filter((r) => r.id[0] + ' ' + r.code === label),
      )
    case 'still':
      return east.filter((r) => reel.instruction.includes(r.value))
    case 'change': {
      const last = frameRecords(reel, 3)
      return frameRecords(reel, 0).filter((r) => r.value !== last.find((other) => r.id === other.id).value)
    }
    case 'final':
      return rows.filter((r) => r.kind === 'north')
  }
}

test('each seeded brief has a unique solution visible on the glass', () => {
  for (let seed = 0; seed < 20; seed++) {
    for (let num = 1; num <= programs.length; num++) {
      const reel = makeReel(seed, num)
      const frame = reel.frame ?? 0
      const rows = readGlass(reel, frame)
      const marks = rows.map((r) => r.id)
      assert.deepEqual(makeReel(seed, num), reel)
      assert.ok([0, 1].includes(reel.variant))
      assert.deepEqual([...reel.order].sort(), [0, 1, 2])
      for (let page = 0; page < 4; page++) {
        for (const row of frameRecords(reel, page)) assert.match(row.value, /^(?:[01]\d|2[0-3])[0-5]\d$/)
      }
      assert.equal(new Set(reel.records.map((r) => r.id)).size, reel.records.length)
      const codes = new Set(reel.records.map((r) => r.code))
      assert.equal(reel.records.length - codes.size, ['pair', 'twins'].includes(reel.mode) ? 1 : 0)
      if (num === 1)
        assert.deepEqual(
          rows.map((r) => [r.kind, r.code]),
          [['boston', '42']],
        )
      if (reel.mode === 'pair') assert.deepEqual(rows.map((r) => r.kind).sort(), ['boston', 'north'])
      if (reel.mode === 'twins')
        assert.deepEqual(
          rows.map((r) => r.kind),
          ['north', 'north'],
        )
      if (reel.mode === 'change') assert.ok(reel.instruction.toLowerCase().includes(rows[0].kind))
      if (reel.frame !== null) assert.ok(reel.instruction.includes('frame 0' + (frame + 1)))
      assert.equal(evaluateReel(reel, marks, frame), null, `seed ${seed}, reel ${num}`)
      const wrong = reel.records.find((r) => !marks.includes(r.id))
      assert.ok(evaluateReel(reel, [wrong.id, ...marks.slice(1)], frame))
    }
  }
})

test('capture requires the right frame even when the next print has the same reading', () => {
  const reel = makeReel(1963, 8)
  const [target] = readGlass(reel, 1)
  const [later] = readGlass(reel, 2)
  assert.equal(target.value, later.value)
  assert.notEqual(target.x, later.x)
  assert.match(evaluateReel(reel, [later.id], 2), /frame/i)
  assert.equal(evaluateReel(reel, [target.id], 1), null)
})

test('partial and repeated marks fail, and only an ordered task cares about mark order', () => {
  const board = makeReel(63, 23)
  const [a, b, c] = board.answer
  assert.ok(evaluateReel(board, [a, b], 3))
  assert.ok(evaluateReel(board, [a, a, c], 3))
  assert.ok(evaluateReel(board, [a, b, c], 2))
  assert.equal(evaluateReel(board, [c, b, a], 3), null)
  const run = makeReel(63, 16)
  assert.match(evaluateReel(run, [...run.answer].reverse(), 0), /order/i)
})

test('a clean brief pays once, with either immediate board help or a delayed filing bonus', () => {
  const s = startWatch()
  const [display, command, cpu, phone] = project(s).cap
  assert.equal(issue(s, 'destination', 'archive'), false)
  assert.equal(issue(s, 'reel', 'archive'), false)
  assert.equal(issue(s, 'reel', 'class'), true)
  assert.deepEqual(project(s).cap, [display + 2, command, cpu, phone])
  for (const target of ['archive', 'class', 'archive']) assert.ok(issue(s, 'destination', target))
  assert.equal(issue(s, 'reel', 'class'), false)
  assert.equal(issue(s, 'smudge'), false)
  assert.equal(s.score, 1)
  assert.deepEqual(project(s).cap, [display, command + 1, cpu, phone])
  const next = advance(s)
  assert.equal(next.log[0].reel, 'archive')
  assert.equal(record(next).first, 1)
  const baseline = advance(startWatch())
  assert.equal(project(next).cap[2], project(baseline).cap[2] + 1)
  assert.equal(project(advance(next)).cap[2], project(advance(baseline)).cap[2])
})

test('a smudge survives replay, blocks a clean claim and expires after one turn', () => {
  const s = startWatch()
  const display = project(s).cap[0]
  assert.ok(issue(s, 'smudge'))
  const replay = JSON.parse(JSON.stringify(s))
  assert.equal(issue(replay, 'smudge'), false)
  assert.equal(issue(replay, 'reel', 'class'), false)
  assert.ok(issue(replay, 'reel', 'retake'))
  assert.equal(issue(replay, 'destination', 'archive'), false)
  assert.equal(issue(replay, 'destination', 'class'), false)
  assert.equal(issue(replay, 'reel', 'class'), false)
  assert.equal(project(replay).cap[0], display + 1)
  assert.equal(replay.score, 0)
  const next = advance(replay)
  assert.equal(record(next).reels, 1)
  assert.equal(record(next).first, 0)
  assert.ok(issue(next, 'reel', 'class'))
})

test('the callback schedule agrees with both possible replies to all 23 briefs', () => {
  let number = 0
  for (const [index, watch] of watches.entries()) {
    let s = startWatch(index)
    const disputes = []
    for (let turn = 1; turn <= watch.turns; turn++) {
      assert.equal(reelNumber(s), ++number)
      const initial = dossier(number, 0, false)
      const disputed = canClarify(s)
      if (disputed) disputes.push(turn)
      assert.deepEqual(dossier(number, 1, false), initial)
      assert.equal(initial.disputed, disputed)
      assert.equal(initial.extra, '')
      assert.equal(new Set(initial.choices).size, 3)
      assert.ok(initial.choices.includes(initial.finding))
      const findings = new Set([initial.finding])
      for (const variant of [0, 1]) {
        const reply = dossier(number, variant, true)
        assert.equal(reply.disputed, disputed)
        assert.ok(reply.extra && reply.consequence)
        assert.equal(reply.note, initial.note)
        assert.deepEqual(reply.choices, initial.choices)
        assert.ok(initial.choices.includes(reply.finding))
        assert.equal(reply.consequence !== initial.consequence, disputed)
        findings.add(reply.finding)
      }
      assert.equal(findings.size, disputed ? 3 : 1)

      // Try the call on a copy so the two-call budget does not mask later turns.
      const attempt = structuredClone(s)
      assert.ok(issue(attempt, 'ring'))
      assert.ok(issue(attempt, 'reel', 'class'))
      assert.equal(attempt.score - s.score, disputed ? 2 : 1)
      const next = advance(attempt)
      assert.equal(next.log.at(-1).clarified, disputed)
      assert.equal(record(next).resolved, Number(disputed))
      s = advance(s)
    }
    assert.deepEqual(
      disputes,
      [
        [2, 4, 6],
        [1, 3, 5, 7],
        [1, 2, 4, 5, 7, 9],
      ][index],
    )
    assert.equal(issue(s, 'ring'), false)
  }
  assert.equal(number, 23)
})

test('filing an open brief costs one unit of review on its floor unless the desk called back', () => {
  for (const index of watches.keys()) {
    let s = startWatch(index, index ? ['staff'] : [])
    while (!s.done) {
      const floor = reviewFloor(s)
      if (canClarify(s)) assert.ok([0, 1, 3].includes(floor))
      else assert.equal(floor, undefined)
      const baseline = project(s).cap
      for (const called of [false, true]) {
        for (const destination of ['class', 'archive', 'retake']) {
          const attempt = structuredClone(s)
          if (called) assert.ok(issue(attempt, 'ring'))
          if (destination === 'retake') assert.ok(issue(attempt, 'smudge'))
          assert.deepEqual(project(attempt).cap, baseline)
          assert.ok(issue(attempt, 'reel', destination === 'retake' ? 'retake' : 'class'))
          if (destination === 'archive') assert.ok(issue(attempt, 'destination', 'archive'))
          const expected = [...baseline]
          if (destination === 'archive') expected[1]++
          else expected[0] += destination === 'class' ? 2 : 1
          if (!called && floor !== undefined) expected[floor] = Math.max(0, expected[floor] - 1)
          assert.deepEqual(project(attempt).cap, expected)
          assert.deepEqual(advance(attempt).log.at(-1).cap, expected)
        }
      }
      s = advance(s)
    }
  }
})

test('two callbacks per watch, one per turn, with no extra merit for switching destinations', () => {
  let s = startWatch()
  assert.equal(s.rings, 2)
  for (let turn = 1; turn <= 6; turn++) {
    if (turn === 2 || turn === 4) {
      const before = s.score
      assert.ok(issue(s, 'ring'))
      assert.equal(issue(s, 'ring'), false)
      assert.equal(s.score, before)
      assert.ok(issue(s, 'reel', 'class'))
      for (const target of ['archive', 'class', 'archive']) assert.ok(issue(s, 'destination', target))
      assert.equal(s.score, before + 2)
      assert.equal(s.orders, null)
    } else if (turn === 6) {
      assert.equal(s.rings, 0)
      assert.equal(issue(s, 'ring'), false)
      const before = s.score
      assert.ok(issue(s, 'reel', 'class'))
      assert.equal(s.score, before + 1)
    }
    s = advance(s)
    assert.equal(s.rang, false)
  }
  assert.deepEqual(
    s.log.filter((row) => row.rang).map((row) => row.turn),
    [2, 4],
  )
  assert.equal(record(s).resolved, 2)
  assert.equal(record(s).first, 3)
  assert.equal(s.score, 5 + s.reports.reduce((sum, r) => sum + r.result.credit, 0))
  assert.equal(startWatch(1, ['staff'], [record(s)]).rings, 2)
})

test('a call must precede the first attempt and is spent even on a correction or skipped brief', () => {
  for (const command of [['smudge'], ['reel', 'class'], ['reel', 'retake']]) {
    const s = startWatch(1)
    assert.ok(issue(s, ...command))
    assert.equal(issue(s, 'ring'), false)
    assert.equal(s.rings, 2)
  }
  for (const correct of [false, true]) {
    const s = startWatch(1)
    assert.ok(issue(s, 'ring'))
    if (correct) {
      assert.ok(issue(s, 'smudge'))
      assert.ok(issue(s, 'reel', 'retake'))
    }
    assert.equal(s.score, 0)
    const next = advance(s)
    assert.equal(next.rings, 1)
    assert.equal(next.log[0].rang, true)
    assert.equal(next.log[0].clarified, false)
    assert.equal(record(next).resolved, 0)
  }
})

test('the computer batch requires an active report and can accompany a brief', () => {
  const s = startWatch()
  const cpu = project(s).cap[2]
  const id = s.reports[0].id
  assert.equal(issue(s, 'batch', 999), false)
  assert.equal(issue(s, 'batch', 103), false) // Not received yet.
  const priority = startWatch()
  assert.ok(issue(priority, 'priority', 102))
  const closed = advance(priority)
  assert.ok(closed.reports[1].result)
  assert.equal(issue(closed, 'batch', 102), false)
  assert.equal(closed.orders, null)
  assert.ok(issue(s, 'batch', id))
  assert.ok(issue(s, 'reel', 'class'))
  assert.equal(issue(s, 'batch', id), false)
  assert.equal(issue(s, 'proof', id), false)
  assert.equal(project(s).cap[2], cpu + 2)
  assert.equal(record(advance(s)).programs, 1)
})

test('staffing rejects invalid proposals atomically, including locked duty and comparison', () => {
  const s = advance(advance(startWatch(2)))
  const before = structuredClone(s)
  const { proposal } = suggest(s)
  for (const invalid of [
    { crew: [1, 3, 3] },
    { crew: [0, 2, 2, 3] },
    { crew: [1, 1, 1, 1] },
    { crew: [1.5, 1.5, 2, 2] },
    { duty: 'A' },
    { compare: true },
    { compare: 0 },
  ]) {
    assert.equal(issue(s, 'staffing', { ...proposal, ...invalid }), false)
    assert.deepEqual(s, before)
  }
  assert.ok(issue(s, 'staffing', proposal))
  assert.notEqual(s.crew, proposal.crew)
})

test('clean briefs and chief staffing alone pass each watch and replay to the same result', () => {
  const grants = ['staff', 'line']
  const history = []
  let number = 0
  for (const [index, watch] of watches.entries()) {
    let s = startWatch(index, grants.slice(0, index), history)
    let replay = structuredClone(s)
    const tape = []
    for (let turn = 1; turn <= watch.turns; turn++) {
      assert.equal(reelNumber(s), ++number)
      assert.ok(issue(s, 'reel', 'class'))
      const before = structuredClone(s)
      const { proposal, trial } = suggest(s)
      assert.deepEqual(s, before)
      assert.ok(issue(s, 'staffing', proposal))
      assert.deepEqual(project(s), trial)
      tape.push([
        ['reel', 'class'],
        ['staffing', proposal],
      ])
      s = advance(s)
    }
    for (const commands of JSON.parse(JSON.stringify(tape))) {
      for (const command of commands) assert.ok(issue(replay, ...command))
      replay = advance(replay)
    }
    assert.deepEqual(replay, s)
    assert.equal(s.done, true)
    assert.equal(issue(s, 'reel', 'class'), false)
    const result = record(s)
    assert.equal(result.passed, true)
    assert.equal(result.reels, watch.turns)
    assert.equal(result.first, watch.turns)
    assert.equal(result.score, result.first + s.reports.reduce((sum, r) => sum + r.result.credit, 0))
    history.push(result)
  }
  assert.equal(number, programs.length)
})
test('three stars earn one additional relief call for the following watch only', () => {
  for (const calls of [0, 1, 2]) {
    let s = startWatch()
    for (let turn = 1; turn <= 6; turn++) {
      if (turn <= 2 * calls && canClarify(s)) assert.ok(issue(s, 'ring'))
      assert.ok(issue(s, 'reel', turn === 3 ? 'retake' : 'class'))
      assert.ok(issue(s, 'staffing', suggest(s).proposal))
      s = advance(s)
    }
    const result = record(s)
    assert.equal(result.first, 5)
    assert.equal(result.resolved, calls)
    assert.equal(result.stars, calls === 2 ? 3 : 2)
    const next = startWatch(1, ['terminal'], [result])
    assert.equal(next.relief, calls === 2 ? 3 : 2)
    assert.equal(startWatch(2, ['terminal', 'line'], [result, record(next)]).relief, 2)
  }
})
