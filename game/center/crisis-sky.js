// The five standing flights are fictional. Their codes appear on the glass
// and in the crew's calls, so each one needs to be unique that day.
const services = [
  ['Northeast', 'NE', 63],
  ['Eastern', 'EA', 25],
  ['TWA', 'TW', 18],
  ['Pan American', 'PA', 31],
]
const local = {
  clear: ['Island Air Taxi', 'IA', 12],
  wind: ['Harbor Mail', 'HM', 29],
  rain: ['Cape Shuttle', 'CS', 27],
  fog: ['Morning Freight', 'MF', 15],
}
const charters = [
  ['College Express', 'CE', 14],
  ['Touring Company', 'TC', 36],
  ['News Pool', 'NP', 21],
  ['Embassy Staff', 'ES', 47],
  ['Red Cross', 'RC', 38],
  ['Family Reunion', 'FR', 17],
]
const courtesy = [
  ['Postal Special', 'PS', 16],
  ['County Hospital', 'CH', 26],
  ['Children’s Clinic', 'CC', 34],
]

export function standing(seed, day, pressure, weather, trust) {
  // A rotating pair of familiar services anchors the day. Keep yesterday's
  // second flight, then introduce the next one. The local schedule, charter
  // and visiting aircraft reflect the state carried into the watch.
  const shift = ((seed >>> 0) + day) % services.length
  const flights = [
    services[shift],
    services[(shift + 1) % services.length],
    local[weather] ?? local.clear,
    charters[pressure] ?? charters[0],
    courtesy[trust >= 75 ? 2 : trust >= 45 ? 1 : 0],
  ]
  const first = ((seed >>> 0) + day) % flights.length
  return flights.map((_, i) => {
    const [service, prefix, number] = flights[(first + i) % flights.length]
    return {
      id: 'B1' + i,
      code: prefix + number,
      name: service + ' ' + number,
      background: true,
      filed: 'known',
    }
  })
}

// Hand-placed paths on the round glass, in the same 1,000-unit illustration
// space as glass.js. The entire drawing turns and reverses on different days.
// The paths are visual only and never used in the director's decisions.
const paths = [
  [719, 382, 418, 534],
  [335, 587, 500, 205],
  [907, 537, 750, 821],
  [368, 116, 710, 160],
  [594, 887, 247, 811],
  [879, 361, 533, 383],
  [532, 457, 482, 854],
  [748, 819, 593, 536],
  [193, 761, 101, 434],
  [371, 877, 120, 622],
  [487, 286, 168, 260],
  [170, 271, 363, 684],
  [543, 103, 837, 281],
  [615, 631, 893, 432],
]

export function crisisSky(s, view) {
  const { weather, trust } = s.world
  // A bulletin can change pressure. Keep the opening traffic pattern so
  // that a settled flight cannot come back halfway through its departure.
  const pressure = s.plan?.initialPressure ?? s.plan?.basePressure ?? s.world.pressure ?? 0
  const traffic = s.routine ?? standing(s.seed, s.watch, pressure, weather, trust)
  const angle = s.watch * 2.4 + ((s.seed % 149) - 62) / 110
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const direction = (s.seed + s.watch) % 2 ? -1 : 1
  const bend = { clear: 3, wind: 7, rain: 5, fog: 4 }[weather] ?? 3
  // Limit costly glass recompositions. Preserve the whole-second refresh
  // pulse even with intermediate motion, and disable that motion on request.
  const phase = view.reduced ? 0 : Math.floor(Math.min(1, Math.max(0, view.phase ?? 0)) * 4) / 4
  const now = s.time + phase
  const seconds = direction > 0 ? now : 180 - now

  function plot(slot) {
    const [x0, y0, x1, y1] = paths[slot]
    const length = Math.hypot(x1 - x0, y1 - y0)
    const ux = (x1 - x0) / length
    const uy = (y1 - y0) / length
    const dist = (seconds * length) / 180
    const sway = slot % 2 ? bend : -bend
    function mark(offset) {
      const d = dist + direction * offset
      const shift = sway * Math.sin((d * Math.PI) / length)
      const x = x0 - 500 + d * ux - shift * uy
      const y = y0 - 500 + d * uy + shift * ux
      return [500 + x * cos - y * sin, 500 + y * cos + x * sin]
    }
    const [x, y] = mark(0)
    const [aheadX, aheadY] = mark(13)
    const dx = aheadX - x
    const dy = aheadY - y
    const side = Math.abs(dx) > Math.abs(dy) ? (y < 500 ? 'below' : 'above') : x < 500 ? 'right' : 'left'
    const trail = Array.from({ length: 9 }, (_, i) => mark(-15 * (i + 1)))
    return { x, y, dx, dy, side, trail }
  }

  function show(t, record) {
    if (t.background) return true
    if (!t.closed) {
      if (record.lines[1] === 'OPEN') {
        if (t.origin === 'return') record.lines[1] = 'RET'
        if (t.origin === 'amend') record.lines[1] = 'REV'
      }
      // New marks build up a string of dots as the watch progresses.
      if (t.at > 0) record.trail.length = Math.min(9, 2 + Math.max(0, Math.floor((now - t.at) / 2)))
      return true
    }
    // Unanswered questions and disputed reports stay on the board. A
    // selected record is pinned until the player puts the pen elsewhere.
    if (!t.correct || t.filed === 'unknown' || view.archive || view.selected === t.id) return true
    const stay = { handoff: 10, known: 16, help: 24 }[t.filed] ?? 16
    const left = stay + 4 * pressure - (now - t.stamp)
    if (left <= 0) return false
    if (left < 7) {
      record.trail.length = Math.ceil((9 * left) / 7)
      record.dx *= left / 7
      record.dy *= left / 7
      if (left < 3) record.lines.length = 1
    }
    return true
  }

  return { traffic, plot, show }
}

// Only link an active inquiry with marks present on the same visible page.
// Never draw a clue to a possible connection before the crew reports it.
export function crisisLinks(s, selected, records) {
  const t = s.tracks.find((track) => track.id === selected)
  if (!t || t.closed || !records.some((r) => r.id === selected)) return []
  const destinations = new Set([t.sourceId, t.relayed ? t.relay?.[0] : null])
  return records.filter((r) => r.id !== selected && destinations.has(r.id)).map((r) => [selected, r.id])
}
