import { concentrated } from './director-model.js'
// Fictional staffing and workload model. One tick is eight seconds. Carry
// partial work between ticks so changing orders on the hour earns no windfall.
const HOUR = 450
const UNIT = 2 * HOUR // A rate of one per tick moves a gauge half a point per hour.
const LIMIT = 100

function meter(values, fractions, i, rate) {
  const balance = fractions[i] + rate
  // Don't bank rest or cooling at zero, or excess work at the upper stop.
  if ((balance < 0 && values[i] === 0) || (balance > 0 && values[i] === LIMIT)) {
    fractions[i] = 0
    return
  }
  const whole = Math.trunc(balance / UNIT)
  values[i] += whole
  fractions[i] = balance - whole * UNIT
}

function team(name, names, fatigue, skill = [0, 0, 0]) {
  return { name, names, fatigue, skill }
}

export function initPlant(s) {
  const { tour, world } = s
  tour.order ??= 'balanced'
  tour.teams = [
    team('Night', ['Al', 'Jean', 'Frank'], world.fatigue, world.skill),
    team('Day', ['Ruth', 'Bill', 'Jo'], [18, 21, 16]),
    team('Evening', ['Evelyn', 'Mae', 'Ray'], [33, 37, 28]),
  ]
  tour.plant = {
    fatigue: tour.teams.map(() => [0, 0, 0]),
    heat: [0, 0],
    wear: [0, 0],
    service: [0, 0, 0],
    phones: 0,
    records: 0,
    tired: tour.teams.map(() => [false, false, false]),
    worn: [false, false],
  }
  s.hours = [0, 0]
  rotate(s, 0)
}

// Keep the current team's arrays live for callbacks, overtime and the queue
// model. Clone world and tour together when forecasting across a rotation.
export function rotate(s, index) {
  const next = s.tour.teams[index]
  s.tour.team = index
  s.world.fatigue = next.fatigue
  s.world.skill = next.skill
}

export function effort(s, desk, rush) {
  const i = desk === 'idDesk' ? 0 : 1
  const fatigue = s.world.fatigue
  fatigue[i] = Math.min(LIMIT, fatigue[i] + (rush ? 3 : 2))
  if (rush) s.priorityUses++
}

// Keep the standing order on the roster. When the special duty is complete
// the crew goes back to general duty until the next job arrives.
export function effectiveOrder(s) {
  const { order, director } = s.tour
  if (!director) return order
  if (order === 'chief') {
    const p = director.active
    if (p && !p.jobs[1 - p.focus].result) return p.jobs[1 - p.focus].desk
    if (Math.max(...s.world.fatigue) >= 55) return 'rest'
    if (s.world.backlog.some((f) => f.kind === 'review') || s.world.worry >= 30) return 'records'
    if (s.lines < 2) return 'phones'
    if (s.world.wear[1 - s.duty] >= 20) return 'service'
    return 'balanced'
  }
  if (director.active?.jobs.some((j) => !j.result && j.desk === order)) return order
  if (order === 'service' && s.world.wear[1 - s.duty] === 0) return 'balanced'
  if (order === 'phones' && s.lines >= 5) return 'balanced'
  if (order === 'records' && !s.world.worry && !s.world.backlog.some((f) => f.kind === 'review'))
    return 'balanced'
  return order
}

function workDesks(s, order, forecast, say) {
  const { plant, team, director } = s.tour
  const w = s.world
  if (order === 'phones' && s.lines < 5 && ++plant.phones === HOUR) {
    plant.phones = 0
    s.lines++
    if (!forecast) say(s, '', 'Liaison has freed a priority line.')
  }
  if (order === 'records' && ++plant.records === (director ? HOUR : (3 * HOUR) / 2)) {
    plant.records = 0
    w.worry = Math.max(0, w.worry - 5)
    // A disputed report can be checked at a desk. An unanswered call must
    // come back on the air before anyone can account for the flight.
    const i = w.backlog.findIndex((entry) => entry.kind === 'review')
    if (i >= 0) {
      const [entry] = w.backlog.splice(i, 1)
      w.cleared++
      const credit = director && w.trust < LIMIT
      if (credit) w.trust++
      if (!forecast)
        say(s, '', 'Records closed the review on ' + entry.id + '.' + (credit ? ' Trust up 1.' : ''))
    }
  }
  if (order === 'service' && ++plant.service[team] === 2 * HOUR) {
    plant.service[team] = 0
    w.skill[2] = Math.min(36, w.skill[2] + 1)
  }
}

function workCrew(s, order, staffed, forecast, say) {
  const { team, teams, plant } = s.tour
  const rest = order === 'rest'
  const extra = staffed ? 2 : s.moving || s.penalty === 'spare' ? -1 : s.spare === 'idDesk' ? 0 : 1
  const loading = concentrated(s) ? 12 : 0
  const pace = loading + 6 + Number(team === 0) + Number(s.world.pressure >= 4) - (rest ? 8 : 0)
  for (let index = 0; index < teams.length; index++) {
    const crew = teams[index]
    for (let i = 0; i < 3; i++) {
      // Sixteen hours off can undo a normal shift but not repeated overtime.
      let rate = s.tour.director ? -5 : rest ? -8 : -6
      if (index === team) {
        rate = pace - (extra === i ? 3 : 0)
        if (i === 0 && order === 'records') rate += 4
        if (i === 1 && order === 'phones') rate += 4
        if (i === 2) {
          if (order === 'service') rate += 8
          if (s.heat[s.duty] >= 75) rate += 3
        }
      }
      meter(crew.fatigue, plant.fatigue[index], i, rate)
      if (crew.fatigue[i] < 60) plant.tired[index][i] = false
      if (index === team && crew.fatigue[i] >= 70 && !plant.tired[index][i]) {
        plant.tired[index][i] = true
        if (!forecast) say(s, team === 2 && i === 0 ? 'exhausted' : '', crew.names[i] + ' needs a break.')
      }
    }
  }
}

// Called once per tick, including changeover. Both machines stay in the
// building across the entire tour. The caller handles alarms and switching.
export function runPlant(s, b, busy, staffed, forecast, say) {
  const { plant, team } = s.tour
  const { wear, fatigue, skill } = s.world
  const idle = 1 - b
  // Charge the tick that finishes a job to the people who did the work.
  const order = effectiveOrder(s)
  workDesks(s, order, forecast, say)
  workCrew(s, order, staffed, forecast, say)

  // Full service is only possible on the standby computer. The active
  // computer still has to be relieved before the shop can catch up with it.
  const service = order === 'service'
  const repair = service ? 8 + Math.floor(skill[2] / 12) : order === 'balanced' ? 2 : 1
  meter(wear, plant.wear, idle, -repair)
  meter(s.heat, plant.heat, idle, -26)
  if (wear[idle] < 60) plant.worn[idle] = false
  if (s.switching) {
    meter(s.heat, plant.heat, b, -26)
    return
  }
  s.hours[b]++
  meter(wear, plant.wear, b, (staffed ? 2 : 3) + (busy ? 30 : 0))
  if (wear[b] >= 70 && !plant.worn[b]) {
    plant.worn[b] = true
    if (!forecast) say(s, team === 2 ? 'worn' : '', 'Computer ' + 'AB'[b] + ' is worn and running hotter.')
  }
  const base = (staffed ? 3 : 8) - (service ? 2 : 0)
  const stress = (wear[b] >= 70 ? 6 : wear[b] >= 40 ? 2 : 0) + (fatigue[2] >= 70 ? 2 : 0)
  const work = busy ? (staffed ? 100 : 300) : 0
  meter(s.heat, plant.heat, b, base + stress + work)
}
