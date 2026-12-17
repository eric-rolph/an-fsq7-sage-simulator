// A teaching model of intercommunication (IBM C686-416L-ST, 3.2.2).
// The record format, sync interval and recovery time are game rules.
// The CPU copy exercise in core.js is not an original SAGE program.
import { runBatch } from './core.js'

// Two words per entry. The first is its track number. Six base-37
// characters fit in the second 32-bit word, including a leading blank.
const alphabet = ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
function identity(code) {
  return [...code.slice(0, 6)].reduce((word, c) => word * 37 + Math.max(0, alphabet.indexOf(c)), 0)
}
function register(s) {
  return s.contacts.flatMap(({ id, code }) => [Number(id), identity(code)])
}

export function syncStandby(s) {
  if (!s.crisis?.station) return
  const standby = 1 - s.duty
  if (s.duplex && s.time < s.duplex.next) return
  // A set awaiting service falls further behind between updates.
  s.duplex = { at: s.time, next: s.time + (s.world.wear[standby] >= 40 ? 15 : 3), words: register(s) }
}

export function verify(s) {
  const values = register(s)
  const source = 100,
    destination = 150
  // Run the repository's indexed array copy. Compare the reconstructed
  // transfer against the last standby image, including any changed names.
  const batch = values.length
    ? runBatch(
        { source, destination, copy: true, values },
        source + values.length - 1,
        destination + values.length - 1,
      )
    : { pass: true, steps: [], result: [] }
  const shadow = s.duplex?.words || batch.result
  const pending = []
  for (let i = 0; i < batch.result.length; i += 2) {
    const number = batch.result[i]
    const cell = shadow.findIndex((n, j) => j % 2 === 0 && n === number)
    if (cell < 0 || shadow[cell + 1] !== batch.result[i + 1]) pending.push(String(number))
  }
  return { ...batch, pending, delay: pending.length * 3 }
}
export const recovery = (s) => Math.max(0, (s.restoreAt || 0) - s.time)

export function transfer(s) {
  const check = verify(s)
  if (!check.pass) throw Error('Standby copy failed')
  // A switch before the next update uses the retained record. Replay
  // delays outstanding identity checks. Never remove a real aircraft.
  if (check.delay) {
    s.restoreAt = Math.max(s.time, s.restoreAt || 0) + check.delay
    for (const t of s.queue) {
      if (t.deskAt > s.time) t.deskAt += check.delay
      if (t.ready > s.time) t.ready += check.delay
    }
  }
  s.duplex = { at: s.time, next: s.time + (s.world.wear[s.duty] >= 40 ? 15 : 3), words: check.result }
  return check
}
