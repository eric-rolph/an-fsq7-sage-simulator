// Fictional paperwork exercise. Work is measured in staff-seconds. The player
// controls the clock outside this model, so each tick is one whole second.
import { runBatch } from './core.js'

const DISPLAY = 0,
  COMMAND = 1,
  COMPUTER = 2,
  PHONE = 3
const route = [PHONE, COMPUTER, DISPLAY, COMMAND]
const rooms = ['Display', 'Command', 'Computer', 'Telephone']
const slots = 5
const logCost = 6 // Command work to copy one signed sheet off the drum.
const isFloor = (n) => route.includes(n)
const bank = (duty) => (duty === 'A' ? 0 : 1)
const used = (p) => p.jobs.reduce((sum, j) => sum + j.pages, 0)
const has = (p, grant) => p.grants.includes(grant)

export function newPlant(level = 0, grants = []) {
  return {
    level,
    grants: [...grants],
    elapsed: 0,
    crew: [2, grants.includes('staff') ? 2 : 1, 2, 2],
    transfers: [],
    boost: [0, 0, 0, 0],
    duty: 'A',
    heat: [20 + level * 15, level * 8],
    resting: [false, false],
    switching: 0,
    chill: 0,
    jobs: [],
    rush: null,
    logTotal: 0,
  }
}

export function enqueue(p, id, weight = 1, direct = false) {
  if (!Number.isSafeInteger(id) || ![1, 2, 3].includes(weight) || p.jobs.some((j) => j.id === id))
    return false
  // The first sheet has a serial. Each extra sheet contributes a line number
  // and a time stamp. The existing indexed sum program gives both the actual
  // instruction count (machine work) and the 32-bit total for the paper log.
  const values = [id >>> 0]
  for (let page = 2; page <= weight; page++) values.push(page, p.elapsed)
  const batch = direct ? null : runBatch({ values, source: 100, read: 99 + values.length, copy: false })
  const job = {
    id,
    weight,
    arrived: p.elapsed,
    signedAt: null,
    done: false,
    floor: PHONE,
    remaining: direct
      ? [2 * weight, 3 * weight, 0, 5 + 2 * weight]
      : [6 * weight, 4 * weight, batch.steps.length, 6 * weight],
    pages: 0,
    log: 0,
    sum: batch?.result[0] ?? 0,
  }
  if (direct) job.direct = true
  p.jobs.push(job)
  return job
}

export function plantAction(p, action, arg) {
  switch (action) {
    case 'move': {
      if (!Array.isArray(arg) || arg.length !== 2) return false
      const [from, to] = arg
      if (!isFloor(from) || !isFloor(to) || from === to || p.crew[to] >= 4) return false
      const arriving = p.transfers.filter((t) => t.to === from).length
      if (p.crew[from] - arriving <= 1) return false
      p.crew[from]--
      p.crew[to]++
      p.transfers.push({ from, to, left: 3 })
      return true
    }
    case 'duty':
      if (!['A', 'B'].includes(arg) || p.duty === arg || p.switching || p.chill || p.resting[bank(arg)])
        return false
      p.duty = arg
      p.switching = 4
      return true
    case 'boost':
      if (!isFloor(arg) || p.boost[arg]) return false
      p.boost[arg] = 25
      return true
    case 'rush':
      if (p.rush === arg || !p.jobs.some((j) => j.id === arg && !j.done)) return false
      p.rush = arg
      return true
    case 'chill':
      if (p.switching || p.chill || !p.heat.some(Boolean)) return false
      p.chill = 6
      return true
    default:
      return false
  }
}

export function setupStatus(p) {
  const job = p.setup
  if (!job) return null
  const f = job.floor
  const present = p.crew[f] - p.transfers.filter((t) => t.to === f).length + Number(p.boost[f] > 0)
  return { ...job, present, staffed: present >= job.needed }
}

function rates(p) {
  const rate = p.crew.map((n, i) => n + Number(p.boost[i] > 0))
  for (const t of p.transfers) rate[t.to]--
  if (has(p, 'terminal')) rate[DISPLAY]++
  if (has(p, 'clerk')) rate[COMMAND]++
  if (has(p, 'line')) rate[PHONE]++
  const setup = setupStatus(p)
  if (setup?.left && setup.staffed) rate[setup.floor]--
  const i = bank(p.duty)
  if (p.switching || p.chill || p.resting[i]) rate[COMPUTER] = 0
  else if (p.heat[i] >= 80) rate[COMPUTER] = 1
  return rate
}

function adjustHeat(p, work) {
  const duty = bank(p.duty)
  for (let i = 0; i < 2; i++) {
    const change = p.chill ? -7 : p.resting[i] ? -4 : i !== duty ? -3 : work ? work * 2 : -1
    // Extra cooling favors swapping machines. Standby gets every second,
    // the duty machine only gets even seconds when it has no work.
    const extra = has(p, 'cooling') && (i !== duty || (!work && p.elapsed % 2 === 0))
    p.heat[i] = Math.max(0, Math.min(100, p.heat[i] + change - Number(extra)))
    if (p.heat[i] === 100) p.resting[i] = true
    else if (p.heat[i] <= 60) p.resting[i] = false
  }
}

// Command signs first. Spare time goes to copying the signed sheets, freeing
// one slot at a time. Even when all slots are full, resident jobs can finish.
function copyLog(p, budget) {
  for (const job of p.jobs) {
    if (!budget) break
    if (!job.log) continue
    const n = Math.min(job.log, budget)
    job.log -= n
    budget -= n
    job.pages = Math.ceil(job.log / logCost)
    if (!job.log) p.logTotal = (p.logTotal + job.sum) >>> 0
  }
}

export function tickPlant(p) {
  p.elapsed++
  const left = rates(p)
  if (p.setup?.left && setupStatus(p).staffed) p.setup.left--
  const capacity = left[COMPUTER]
  const completed = []
  const queue = p.jobs.filter((j) => !j.done)
  if (p.rush !== null) queue.sort((a, b) => Number(b.id === p.rush) - Number(a.id === p.rush))
  let waitingForSpace = false
  // Visit the receiving floors first so no sheet crosses two floors per tick.
  for (let i = route.length - 1; i >= 0; i--) {
    const floor = route[i]
    for (const job of queue) {
      if (!left[floor]) break
      if (job.floor !== floor) continue
      if (floor === COMPUTER && !job.pages) {
        // Keep the next available slots for the oldest waiting job. A later
        // one-page job can go first only if the player explicitly rushes it.
        if (waitingForSpace || used(p) + job.weight > slots) {
          waitingForSpace = true
          continue
        }
        job.pages = job.weight
      }
      const n = Math.min(left[floor], job.remaining[floor])
      job.remaining[floor] -= n
      left[floor] -= n
      if (job.remaining[floor]) continue
      // In the display exercise an operator can dictate a change straight
      // to Display. These jobs never occupy the duty computer or its drum.
      job.floor = job.direct && floor === PHONE ? DISPLAY : (route[i + 1] ?? null)
      if (job.floor === null) {
        job.done = true
        job.signedAt = p.elapsed
        job.log = job.pages * logCost
        if (p.rush === job.id) p.rush = null
        completed.push(job.id)
      }
    }
    if (floor === COMMAND) copyLog(p, left[COMMAND])
  }
  adjustHeat(p, capacity - left[COMPUTER])
  p.transfers = p.transfers.filter((t) => --t.left > 0)
  p.boost = p.boost.map((n) => Math.max(0, n - 1))
  if (p.switching) p.switching--
  if (p.chill) p.chill--
  return completed
}

export function plantReadout(p) {
  const loads = [0, 0, 0, 0]
  const rate = rates(p)
  const pages = used(p)
  let signed = 0,
    log = 0,
    blocked = false
  for (const j of p.jobs) {
    if (j.done) {
      signed++
      log += j.log
    } else {
      loads[j.floor] += j.remaining[j.floor]
      if (j.floor === COMPUTER && !j.pages && pages + j.weight > slots) blocked = true
    }
  }
  loads[COMMAND] += log
  const waits = loads.map((n, i) => n / Math.max(1, rate[i]))
  let floor = waits.indexOf(Math.max(...waits))
  const i = bank(p.duty)
  let advice
  if (p.switching) advice = 'Changing duty · ' + p.switching + 's'
  else if (p.chill) advice = 'Cooling both computers · ' + p.chill + 's'
  else if (p.heat[i] >= 80 || p.resting[i]) {
    floor = COMPUTER
    advice = 'Hot computer. Switch to ' + (i ? 'A' : 'B') + ' or cool both.'
  } else if (blocked) {
    floor = loads[COMMAND] ? COMMAND : loads[DISPLAY] ? DISPLAY : COMPUTER
    advice = 'Drum waiting. Help ' + rooms[floor] + ' free space.'
  } else if (!waits[floor]) {
    floor = null
    advice = 'All desks clear.'
  } else if (waits[floor] >= 9) advice = 'Move a spare hand to ' + rooms[floor] + '.'
  else if (log && floor === COMMAND) advice = 'Command is copying the log.'
  else advice = rooms[floor] + ' is working.'
  return {
    loads,
    rates: rate,
    floor,
    advice,
    drum: pages + '/' + slots + ' slots',
    used: pages,
    capacity: slots,
    log,
    blocked,
    signed,
    pending: p.jobs.length - signed,
  }
}
