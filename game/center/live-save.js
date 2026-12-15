import { startLive, tick, aid, file, assign, mark, favor, ring, promote, retry } from './live-model.js'
import { plantAction } from './plant.js'

// Keep user decisions, never DOM strings or computed answers, in local storage.
// A clock entry is the exact number of integer ticks since the previous action.
export function session(seed, mode = 'career', record = []) {
  let s = startLive(seed, 0, [], [], mode)
  const tape = []
  function remember(n) {
    if (!n) return
    if (typeof tape.at(-1) === 'number') tape[tape.length - 1] += n
    else tape.push(n)
  }
  function dispatch(name, value) {
    let ok = false
    switch (name) {
      case 'start':
        if (!s.started) {
          s.started = true
          ok = true
        }
        break
      case 'select':
        ok = assign(s, value)
        break
      case 'mark':
        ok = mark(s, value)
        break
      case 'review':
        if (s.opened && !s.finished) {
          s.opened = false
          s.marks = []
          ok = true
        }
        break
      case 'file':
        ok = file(s, value) !== 'invalid'
        break
      case 'ring':
        ok = ring(s)
        break
      case 'favor':
        ok = favor(s, value)
        break
      case 'aid':
        ok = aid(s, ...value)
        break
      case 'plant':
        ok = !s.finished && s.started && value[0] !== 'boost' && plantAction(s.plant, ...value)
        break
      case 'upgrade': {
        const next = promote(s, value)
        if (next) {
          s = next
          ok = true
        }
        break
      }
      case 'retry': {
        s = retry(s)
        while (tape.length && tape.at(-1)?.[0] !== 'upgrade') tape.pop()
        return true
      }
    }
    if (ok) tape.push([name, value])
    return ok
  }
  for (const entry of record) {
    if (Number.isSafeInteger(entry) && entry > 0 && entry <= 240) {
      if (!s.started || s.time + entry > 240) throw Error('Invalid clock')
      for (let i = 0; i < entry; i++) tick(s)
      remember(entry)
    } else if (!Array.isArray(entry) || !dispatch(...entry)) throw Error('Invalid watch record')
  }
  return {
    get state() {
      return s
    },
    snapshot: () => ({ seed, mode, tape }),
    dispatch,
    remember,
  }
}
export function restoreLive(value) {
  const data = JSON.parse(value)
  if (
    !Number.isSafeInteger(data.seed) ||
    !['daily', 'career'].includes(data.mode) ||
    !Array.isArray(data.tape)
  )
    throw Error('Invalid save')
  return session(data.seed, data.mode, data.tape)
}
