import test from 'node:test'
import assert from 'node:assert/strict'
import {
  actionName,
  advance,
  film,
  leader,
  makeRun,
  period,
  picture,
  points,
  remaining,
  restore,
  result,
  shift,
} from '../../game/center/watch-model.js'

test('the single-layer clocks use the current watch hour even on the eight-lane layout', () => {
  for (let level = 0; level < 3; level++) {
    const s = shift(13, level)
    const stamp = String(18 + 2 * level) + '15'
    assert.equal(film(s, 60).length, 8)
    assert.equal(
      picture(s, 'local', 60).every((row) => row.lines[2] <= stamp),
      true,
    )
    assert.equal(
      picture(s, 'wall', 60).every((row) => row.lines[2].startsWith(stamp.slice(0, 2))),
      true,
    )
  }
})

// Read only the same three rows, symbols and pending marks the player sees.
// The model's call list, schedule and answer helpers are not a solver.
function readGlass(s) {
  const visible = picture(s)
    .filter((row) => !row.queued)
    .map(({ id, glyph, lines }) => {
      const [tag, local, wall] = lines.map((line) => line.trim())
      return { id, glyph, tag, local, wall }
    })
  const edits = []
  const seen = new Set()
  for (const row of visible) {
    if (seen.has(row.id) || row.local === row.wall) continue
    const { id, glyph, tag, local, wall } = row
    if (glyph === 'both' && wall === 'VOID') {
      edits.push({ verb: 'restore', tag, ids: [id] })
    } else if (glyph === 'both') {
      const crossed = visible.filter((other) => other.wall === local && other.local === wall)
      assert.equal(crossed.length, 1, 'Crossed rows must have a unique partner')
      seen.add(crossed[0].id)
      edits.push({ verb: 'swap', ids: [id, crossed[0].id] })
    } else {
      const twin = visible.find((other) => other.tag === tag && other.glyph !== glyph)
      if (twin) {
        seen.add(twin.id)
        edits.push({ verb: 'link', ids: [id, twin.id] })
      } else {
        edits.push({ verb: glyph === 'plus' ? 'post' : 'erase', ids: [id] })
      }
    }
  }
  return edits
}

function mark(run, edit) {
  for (const id of edit.ids) assert.equal(run.execute('mark', id), 'select')
  assert.equal(actionName(run.state), edit.verb)
  if (edit.verb === 'restore') {
    assert.ok(run.execute('tape'))
    const earlier = picture(run.state).filter((row) => row.lines[0] === edit.tag)
    assert.equal(earlier.length, 1)
    const [row] = earlier
    assert.equal(row.lines[1], row.lines[2], 'The tape must show the unspoiled label')
    assert.equal(run.execute('mark', row.id), 'recovered')
    assert.equal(run.state.tape, null)
  }
}

function replay(run) {
  const tape = run.snapshot()
  const saved = restore(tape)
  assert.deepEqual(saved.state, run.state)
  assert.equal(saved.snapshot(), tape)
  return saved
}

function start(seed = 1963) {
  const run = makeRun(seed)
  assert.equal(run.execute('start'), 'opening0')
  return run
}

function stepTo(run, frame) {
  const { cursor } = run.state.sync
  const step = Math.sign(frame - cursor)
  for (let i = 0; i < Math.abs(frame - cursor); i++) {
    assert.ok(run.execute('frame', step))
    assert.equal(run.state.sync.cursor, cursor + (i + 1) * step)
  }
}

function nextReel(run) {
  assert.ok(run.execute('continue'))
  const { sync, reel, actions, time } = run.state
  assert.equal(Boolean(sync), reel === 1)
  if (sync) {
    // Inspect each setting until the two visible prints coincide.
    for (let frame = -5; frame <= 5; frame++) {
      stepTo(run, frame)
      if (leader(run.state).every((row) => row.glyph === 'both')) break
    }
    assert.ok(run.execute('lock'))
    assert.equal(run.state.sync, null)
    assert.equal(run.state.actions, actions)
    assert.equal(run.state.time, time)
  }
}

// At the start of each reel, borrow from the largest available crew. The
// roster counts walkers immediately, even though work waits for their arrival.
function staffProjection(run) {
  const { crew, setup } = run.state.plant
  while (crew[setup.floor] < setup.needed) {
    const other = crew.map((n, i) => (i === setup.floor ? 0 : n))
    const donor = other.indexOf(Math.max(...other))
    assert.equal(run.execute('plant', ['move', [donor, setup.floor]]), 'move')
  }
}

test('moving crew and reading the wall and glass can earn all nine stars, including tape leader cases', () => {
  const verbs = new Set()
  let leaders = 0
  for (const seed of [0, 1, 1963, 0xffffffff]) {
    let run = start(seed)
    let score = 0
    for (const grant of ['clerk', 'line', null]) {
      if (!run.state.started) assert.ok(run.execute('start'))
      const s = run.state
      let edits = 0
      while (!s.finished) {
        if (s.intermission) {
          replay(run)
          const lines = s.lines
          nextReel(run)
          assert.equal(s.lines, lines + Number(s.photos.at(-1).perfect))
        }
        if (s.time % period === 0) staffProjection(run)
        const change = readGlass(s)[0]
        if (!change) {
          assert.ok(run.execute('time', Math.min(3, remaining(s))))
          continue
        }
        if (change.verb === 'restore' && s.time % period === 0) leaders++
        verbs.add(change.verb)
        mark(run, change)
        const direct = s.lines > 0 && change.ids.length === 2
        assert.equal(run.execute('submit', direct ? 'line' : 'q7'), direct ? 'line' : 'filed')
        assert.deepEqual(s.marks, [])
        for (const id of change.ids) {
          assert.ok(picture(s).find((row) => row.id === id).queued)
          assert.equal(run.execute('mark', id), false)
        }
        edits++
      }
      const grade = result(s)
      assert.equal(edits, grade.n)
      assert.equal(grade.posted, edits)
      assert.equal(grade.ready, 3)
      assert.equal(grade.clean, 3)
      assert.equal(grade.stars, 3)
      assert.equal(grade.pass, true)
      assert.equal(s.helps + s.errors, 0)
      score += grade.score
      assert.equal(points(s), score)
      run = replay(run)
      if (grant) assert.equal(run.execute('grant', grant), 'click')
    }
    assert.deepEqual(run.state.grants, ['clerk', 'line'])
    assert.equal(run.execute('grant', 'cooling'), false)
    assert.equal(run.execute('retry'), 'click')
    assert.equal(run.state.level, 2)
    assert.equal(run.state.time, 0)
    assert.equal(run.state.previous.length, 2)
    replay(run)
  }
  assert.deepEqual([...verbs].sort(), ['erase', 'link', 'post', 'restore', 'swap'])
  assert.ok(leaders > 0)
})

test('a correct wall still needs two staffed photographs to pass the first watch', () => {
  for (const prepared of [0, 1, 2]) {
    const run = start()
    const s = run.state
    while (!s.finished) {
      if (s.intermission) nextReel(run)
      if (s.reel < prepared) assert.equal(run.execute('aid', [s.plant.setup.floor, true]), 'clear')
      while (!s.finished && !s.intermission) {
        for (const edit of readGlass(s)) {
          mark(run, edit)
          assert.equal(run.execute('submit'), 'filed')
        }
        run.execute('time', Math.min(3, remaining(s)))
      }
    }
    const grade = result(s)
    assert.equal(grade.posted, grade.n)
    assert.equal(grade.ready, prepared)
    assert.equal(grade.clean, prepared)
    assert.equal(grade.pass, prepared === 2)
    assert.equal(grade.stars, prepared === 2 ? 2 : 0)
    assert.equal(Boolean(run.execute('grant', 'clerk')), prepared === 2)
    replay(run)
  }
})

test('projection waits for walkers, pauses when short and resumes without losing prior work', () => {
  const run = start()
  const { plant } = run.state
  const { setup } = plant
  const target = setup.floor
  run.execute('time', 4)
  assert.equal(setup.left, setup.total)
  assert.equal(run.execute('plant', ['move', [0, target]]), 'move')
  run.execute('time', 3)
  assert.equal(setup.left, setup.total)
  run.execute('time', 4)
  assert.equal(setup.left, setup.total - 4)
  assert.equal(run.execute('plant', ['move', [target, 0]]), 'move')
  run.execute('time', 5)
  assert.equal(setup.left, setup.total - 4)
  assert.equal(run.execute('aid', [target, true]), 'clear')
  assert.ok(run.execute('time', setup.left).includes('ready'))
  assert.equal(setup.left, 0)
  replay(run)
})

test('a wrong mark costs a mistake but never a line, hints charge once and a linked pair needs both marks', () => {
  const run = start()
  const s = run.state
  const [edit] = readGlass(s)
  const clean = picture(s).find((row) => row.lines[1] === row.lines[2])
  assert.ok(run.execute('hint'))
  assert.equal(s.helps, 0)
  assert.ok(run.execute('mark', clean.id))
  assert.equal(run.execute('submit', 'line'), 'bad')
  assert.equal(s.errors, 1)
  assert.equal(s.lines, 2)
  assert.equal(s.plant.jobs.length, 0)
  mark(run, edit)
  assert.equal(run.execute('submit', 'line'), 'line')
  run.execute('time', 10)
  assert.ok(run.execute('hint'))
  assert.ok(run.execute('hint'))
  assert.equal(s.helps, 1)
  mark(run, readGlass(s)[0])
  assert.equal(run.execute('submit', 'line'), 'line')
  run.execute('time', 18)
  const [link] = readGlass(s)
  assert.equal(link.verb, 'link')
  run.execute('mark', link.ids[1])
  assert.equal(run.execute('submit'), 'bad')
  assert.equal(s.errors, 2)
  mark(run, link)
  assert.equal(run.execute('submit', 'line'), false)
  assert.deepEqual(s.marks, link.ids)
  assert.equal(run.execute('submit'), 'filed')
  replay(run)
})

test('the leader advances one frame at a time and survives reload before and after locking', () => {
  let run = start()
  assert.equal(run.execute('frame', 1), false)
  assert.equal(run.execute('lock'), false)
  run.execute('time', period)
  run.execute('continue')
  const { time, actions, sync } = run.state
  const id = readGlass(run.state)[0].ids[0]
  const score = points(run.state)
  assert.equal(leader(run.state).filter((row) => row.glyph === 'plus').length, 6)
  assert.equal(leader(run.state).filter((row) => row.glyph === 'square').length, 6)
  assert.notEqual(sync.cursor, sync.target)
  assert.equal(run.execute('lock'), false)
  assert.equal(run.execute('mark', id), false)
  assert.equal(run.execute('submit'), false)
  assert.equal(run.execute('tape'), false)
  assert.equal(run.execute('hint'), false)
  for (const invalid of [-2, 0, 0.5, 2]) assert.equal(run.execute('frame', invalid), false)
  for (const limit of [-5, 5]) {
    stepTo(run, limit)
    assert.equal(run.execute('frame', Math.sign(limit)), false)
    assert.equal(run.state.sync.cursor, limit)
    run = replay(run)
  }
  stepTo(run, sync.target)
  run = replay(run)
  assert.deepEqual(
    leader(run.state).map((row) => row.glyph),
    Array(6).fill('both'),
  )
  assert.equal(run.execute('mark', id), false)
  assert.ok(run.execute('lock'))
  assert.equal(run.state.sync, null)
  assert.equal(run.state.time, time)
  assert.equal(run.state.actions, actions)
  assert.equal(run.execute('lock'), false)
  assert.equal(run.execute('frame', 1), false)
  run = replay(run)
  assert.equal(points(run.state), score + 50)
  assert.equal(run.execute('mark', id), 'select')
})

test('delegating alignment spends exactly one action, and manual alignment still works at zero', () => {
  for (const exhausted of [false, true]) {
    const run = start()
    assert.equal(run.execute('delegate'), false)
    if (exhausted) {
      const budget = run.state.actions
      for (let i = 0; i < budget; i++) assert.equal(run.execute('aid', [0, false]), 'bad')
    }
    run.execute('time', period)
    run.execute('continue')
    const { sync, actions } = run.state
    const score = points(run.state)
    if (exhausted) {
      assert.equal(run.execute('delegate'), false)
      assert.equal(run.state.actions, 0)
      stepTo(run, sync.target)
      assert.ok(run.execute('lock'))
    } else {
      assert.ok(run.execute('delegate'))
      assert.equal(run.execute('delegate'), false)
      assert.equal(run.state.actions, actions - 1)
      assert.equal(points(run.state), score)
    }
    assert.equal(run.state.sync, null)
    assert.equal(run.state.time, period)
    replay(run)
  }
})

test('a staffed projection room still needs a locked print when the shutter closes', () => {
  const run = start()
  run.execute('time', period)
  run.execute('continue')
  const s = run.state
  assert.ok(run.execute('aid', [s.plant.setup.floor, true]))
  stepTo(run, s.sync.target)
  assert.ok(run.execute('time', period))
  assert.equal(s.plant.setup.left, 0)
  assert.equal(s.photos[1].unlocked, true)
  assert.equal(s.photos[1].ready, false)
  assert.equal(s.sync, null)
  replay(run)
})

test('rewinding needs the same label, and saves remember both the old frame and the recovered page', () => {
  let run = start()
  run.execute('time', period)
  nextReel(run)
  run.execute('time', 29)
  const restoreEdit = readGlass(run.state).find((edit) => edit.verb === 'restore')
  assert.ok(restoreEdit)
  const id = restoreEdit.ids[0]
  run.execute('mark', id)
  assert.equal(run.execute('submit'), 'bad')
  run.execute('mark', id)
  run.execute('tape')
  assert.equal(run.execute('submit'), false)
  const other = picture(run.state).find((row) => row.lines[0] !== restoreEdit.tag)
  assert.equal(run.execute('mark', other.id), 'wrongTape')
  run = replay(run)
  assert.equal(run.state.recovered, false)
  const original = picture(run.state).find((row) => row.lines[0] === restoreEdit.tag)
  assert.notEqual(original.lines[2], 'VOID')
  assert.equal(run.execute('mark', original.id), 'recovered')
  run = replay(run)
  assert.equal(run.execute('submit'), 'filed')
  assert.equal(run.state.errors, 1)
})

test('a direct line bypasses the computer and drum, including during cooling', () => {
  for (const direct of [false, true]) {
    const run = start()
    const s = run.state
    assert.ok(run.execute('plant', ['chill']))
    assert.equal(run.execute('plant', ['duty', 'B']), false)
    mark(run, readGlass(s)[0])
    run.execute('submit', direct ? 'line' : 'q7')
    const job = s.plant.jobs[0]
    const floors = new Set()
    let pages = 0
    while (!job.done && s.time < period) {
      floors.add(job.floor)
      run.execute('time', 1)
      pages = Math.max(job.pages, pages)
    }
    assert.ok(job.done)
    assert.deepEqual([...floors], direct ? [3, 0, 1] : [3, 2, 0, 1])
    assert.equal(pages, direct ? 0 : 1)
    assert.equal(s.lines, direct ? 1 : 2)
    replay(run)
  }
})

test('the shutter includes a signature on the last tick but excludes work carried into the next reel', () => {
  for (const delay of [0, 1]) {
    const run = start()
    const s = run.state
    run.execute('time', period - 8 + delay)
    const post = readGlass(s).find((edit) => edit.verb === 'post')
    mark(run, post)
    run.execute('submit', 'line')
    run.execute('time', remaining(s))
    assert.equal(s.intermission, true)
    assert.equal(s.photos[0].fixed, 1 - delay)
    const exposed = picture(s).find((row) => row.id === post.ids[0])
    assert.equal(exposed.glyph, delay ? 'plus' : 'both')
    assert.equal(exposed.queued, delay === 1)
    assert.equal(exposed.fresh, delay === 0)
    assert.equal(exposed.lines[1] === exposed.lines[2], delay === 0)
    assert.equal(run.execute('submit'), false)
    assert.equal(run.execute('time', 1), false)
    nextReel(run)
    run.execute('time', 1)
    assert.equal(s.plant.jobs[0].signedAt, period + delay)
    assert.equal(result(s).posted, 1 - delay)
    assert.equal(result(s).quick, 0)
    replay(run)
  }
})

test('crew transfers, duty changes, rush orders and director actions survive replay', () => {
  const run = start()
  const s = run.state
  assert.ok(run.execute('plant', ['move', [0, 1]]))
  assert.equal(run.execute('plant', ['move', [1, 0]]), false)
  assert.ok(run.execute('plant', ['duty', 'B']))
  assert.ok(run.execute('aid', [3, true]))
  assert.equal(run.execute('aid', [3, true]), false)
  assert.equal(run.execute('plant', ['boost', 0]), false)
  assert.equal(run.execute('aid', [0, false]), 'bad')
  run.execute('time', 2)
  assert.equal(s.plant.transfers[0].left, 1)
  assert.equal(s.plant.switching, 2)
  assert.equal(s.plant.boost[3], 23)
  assert.equal(s.actions, 1)
  replay(run)
  run.execute('time', 8)
  for (const change of readGlass(s)) {
    mark(run, change)
    run.execute('submit')
  }
  const id = s.plant.jobs.at(-1).id
  assert.ok(run.execute('plant', ['rush', id]))
  assert.equal(s.plant.rush, id)
  replay(run)
})

test('the event clock stops at a change, a failed watch cannot upgrade and malformed clocks are atomic', () => {
  const run = start()
  const before = run.snapshot()
  for (const time of [0, -1, 0.5, period + 1]) assert.equal(run.execute('time', time), false)
  assert.equal(run.state.time, 0)
  assert.equal(run.snapshot(), before)
  const copy = structuredClone(run.state)
  assert.deepEqual(advance(copy, period), ['erase'])
  assert.equal(copy.time, 10)
  for (let reel = 0; reel < 3; reel++) {
    if (reel) nextReel(run)
    run.execute('time', period)
  }
  assert.equal(run.state.finished, true)
  assert.equal(result(run.state).pass, false)
  assert.equal(run.execute('grant', 'clerk'), false)
  replay(run)
  assert.equal(run.execute('retry'), 'click')
  assert.deepEqual(JSON.parse(run.snapshot()).tape, [])
  replay(run)
  for (const bad of [
    ['time', period + 1],
    ['mark', 'unknown'],
    ['plant', ['boost', 0]],
    ['grant', 'line'],
  ]) {
    assert.throws(() => restore(JSON.stringify({ seed: 7, tape: [['start'], bad] })))
  }
})
