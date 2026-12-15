// Browser subset of an_fsq7_simulator/cpu_core.py's simplified instruction set.
// Words are stored unsigned. Arithmetic wraps to a signed 32-bit accumulator.
export const ops = { LDA: 1, STO: 2, ADD: 3, TIX: 0x14, HLT: 0xff }
const names = Object.fromEntries(Object.entries(ops).map(([name, code]) => [code, name]))
const indexedBit = 0x20000

export function encode(op, address, indexed = false) {
  return ((op << 24) | (address & 0xffff) | (indexed ? indexedBit : 0)) >>> 0
}

export class Core {
  constructor() {
    this.memory = new Uint32Array(65536)
    this.a = this.i = this.p = 0
    this.halted = false
  }

  step() {
    if (this.halted) return null
    const pc = this.p
    const word = this.memory[this.p++] ?? encode(ops.HLT, 0)
    const op = word >>> 24
    const base = word & 0xffff
    const indexed = Boolean(word & indexedBit)
    const address = (base + (indexed ? this.i : 0)) & 0xffff
    const value = this.memory[address]
    switch (op) {
      case ops.LDA:
        this.a = value
        break
      case ops.STO:
        this.memory[address] = this.a
        break
      case ops.ADD:
        this.a = (this.a + value) | 0
        break
      case ops.TIX:
        this.i = (this.i - 1) | 0
        if (this.i > 0) this.p = address
        break
      case ops.HLT:
        this.halted = true
        break
      default:
        throw new Error('Unknown instruction at ' + pc)
    }
    return { pc, word, name: names[op], indexed, base, address, value, a: this.a, i: this.i, p: this.p }
  }
}

// The index counts down from N to 1. The original programs use the first
// data address as the base, so the last access skips the first data cell.
// Expose the initial read/write addresses as controls and derive the bases.
export function runBatch(batch, read = batch.read, write = batch.write) {
  const cpu = new Core()
  const { values, source, destination, copy } = batch
  const n = values.length
  cpu.i = n
  cpu.memory.set(values, source)
  cpu.memory[copy ? 200 : 202] = n
  const { LDA, STO, ADD, TIX, HLT } = ops
  // Same operations and program counters as SAGEPrograms.array_copy_program
  // and SAGEPrograms.array_sum_program, including the constant loads.
  cpu.memory.set(
    copy
      ? [
          encode(LDA, 200),
          encode(LDA, read - n, true),
          encode(STO, write - n, true),
          encode(TIX, 1),
          encode(HLT, 0),
        ]
      : [
          encode(LDA, 200),
          encode(STO, 201),
          encode(LDA, 202),
          encode(LDA, 201),
          encode(ADD, read - n, true),
          encode(STO, 201),
          encode(TIX, 3),
          encode(HLT, 0),
        ],
  )
  const steps = []
  const visited = new Set()
  while (!cpu.halted) {
    const state = cpu.step()
    if (state.indexed && state.name !== 'STO') visited.add(state.address)
    const output = copy ? Array.from(cpu.memory.subarray(destination, destination + n)) : [cpu.memory[201]]
    steps.push({ ...state, visited: [...visited], output })
  }
  const result = steps.at(-1).output
  const target = copy ? values : [values.reduce((a, b) => a + b, 0)]
  return { steps, result, target, pass: target.every((v, i) => v === result[i]) }
}

export function makeBatch({ seed = 0, watch = 0, turn = 1, order } = {}) {
  const first = watch === 0 && turn === 1
  const copy = !first && (watch + turn) % 2 === 0
  let state = (Number(seed) + (order?.id || 0) * 31 + turn * 73) >>> 0
  const draw = (n) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return Math.floor((state / 2 ** 32) * n)
  }
  const source = first ? 100 : 100 + draw(4) * 10
  const destination = 150 + draw(4) * 10
  const values = Array.from({ length: copy ? 5 : 10 }, (_, i) => (first ? (i + 1) * 5 : 10 + draw(80)))
  const read = source + values.length - 1 + (first || draw(2) ? 1 : -1)
  const write = destination + values.length - 1 + draw(3) - 1
  return { source, destination, copy, values, read, write }
}
