import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Core, encode, ops, makeBatch, runBatch } from '../../game/center/core.js'

test('word encoding matches the Python core and indexed addresses wrap at 16 bits', () => {
  const cpu = new Core()
  assert.equal(encode(ops.ADD, 100, true), 0x03020064)
  assert.equal(encode(ops.HLT, 0), 0xff000000)
  cpu.i = 8
  cpu.memory[0] = encode(ops.LDA, 65535, true)
  cpu.memory[7] = 25
  assert.equal(cpu.step().address, 7)
  assert.equal(cpu.a, 25)
})

test('arithmetic wraps in the accumulator and stores unsigned memory words', () => {
  const cpu = new Core()
  cpu.memory.set([encode(ops.LDA, 10), encode(ops.ADD, 11), encode(ops.STO, 12), encode(ops.HLT, 0)])
  cpu.memory[10] = 0x7fffffff
  cpu.memory[11] = 1
  cpu.step()
  cpu.step()
  assert.equal(cpu.a, -2147483648)
  cpu.step()
  assert.equal(cpu.memory[12], 0x80000000)
  cpu.step()
  assert.equal(cpu.step(), null)
})

test('the original sum skips address 100, corrected base 99 includes all ten slips', () => {
  const batch = makeBatch()
  const faulty = runBatch(batch)
  assert.deepEqual(faulty.result, [270])
  assert.deepEqual(faulty.steps.at(-1).visited, [110, 109, 108, 107, 106, 105, 104, 103, 102, 101])
  const corrected = runBatch(batch, 109)
  assert.equal(corrected.steps.length, 44)
  assert.deepEqual(corrected.result, [275])
  assert.equal(corrected.steps.at(-1).i, 0)
  assert.equal(corrected.pass, true)
})

test('the original copy needs both indexed heads aligned', () => {
  const batch = {
    copy: true,
    values: [10, 20, 30, 40, 50],
    source: 100,
    destination: 150,
    read: 105,
    write: 155,
  }
  assert.deepEqual(runBatch(batch).result, [0, 20, 30, 40, 50])
  assert.equal(runBatch(batch, 104, 155).pass, false)
  assert.equal(runBatch(batch, 105, 154).pass, false)
  const corrected = runBatch(batch, 104, 154)
  assert.equal(corrected.steps.length, 17)
  assert.deepEqual(corrected.result, batch.values)
  assert.equal(corrected.pass, true)
})

test('every batch starts with a fault and exactly one selector combination fixes it', () => {
  for (let seed = 0; seed < 60; seed++) {
    const batch = makeBatch({ seed, watch: seed % 3, turn: (seed % 7) + 1 })
    assert.equal(runBatch(batch).pass, false)
    const choices = [-1, 0, 1]
    const solutions = choices
      .flatMap((read) =>
        (batch.copy ? choices : [0]).map((write) => runBatch(batch, batch.read + read, batch.write + write)),
      )
      .filter((run) => run.pass)
    assert.equal(solutions.length, 1)
  }
})
