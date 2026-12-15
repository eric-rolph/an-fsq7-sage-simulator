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

function markFollowup(t, record) {
  if (record.lines[1] !== 'OPEN') return
  if (t.origin === 'return') record.lines[1] = 'RET'
  if (t.origin === 'amend') record.lines[1] = 'REV'
}

// The continuous campaign runs straight through midnight. Each mark
// moves along a closed curve in the drawing. Two harmonics per axis
// keep the velocities smooth, even at the joins. These
// illustration coefficients were fitted to leave space for the light pen.
// Each row is five x coefficients followed by five y coefficients.
const curves = [
  [236, 7, 186, 25, 12, 101, -236, -66, -26, 26],
  [-186, 86, -148, -16, 51, -62, 170, 214, -50, -19],
  [241, -134, 127, -14, 26, 89, -113, -229, -26, -34],
  [-184, -6, 178, 32, 36, -77, -248, -114, -43, 22],
  [241, -96, -159, 23, -20, 88, 251, -57, 8, 43],
  [240, 151, 104, 4, -27, 91, -199, 162, 40, 21],
  [-180, 178, -29, -45, -22, -75, -70, 263, 22, -49],
  [245, 56, -170, 13, 20, 76, 218, 148, -43, 10],
  [-193, -166, -57, 2, -41, -57, 180, -201, 56, -1],
  // B10–B14. These slots are independent of the number of open inquiries.
  [-189, -52, -161, 50, 7, -48, 283, 14, 3, 55],
  [-180, 141, 113, 34, -41, -81, -250, 119, 33, 35],
  [-189, -143, 99, -32, 26, -73, -70, -262, -20, -45],
  [243, 169, -58, -23, 6, 86, 6, 260, 11, -40],
  [248, -172, -18, -18, -13, 68, 77, -242, 27, -29],
]

function continuousSky(s, now) {
  const rotation = ((s.seed ?? 0) % 1531) * ((2 * Math.PI) / 1531)
  function point(a, tick) {
    // The two groups pass one another at different rates. A much slower
    // turn of the drawing changes their composition over the whole tour.
    const angle = rotation + tick / 4570
    const t = a[0] < 0 ? -tick / 149 : tick / 163
    const u = Math.cos(t),
      v = Math.sin(t)
    const w = u * u - v * v,
      z = 2 * u * v
    const x = a[0] + a[1] * u + a[2] * v + a[3] * w + a[4] * z
    const y = a[5] + a[6] * u + a[7] * v + a[8] * w + a[9] * z
    const c = Math.cos(angle),
      d = Math.sin(angle)
    return [500 + x * c - y * d, 500 + x * d + y * c]
  }

  function plot(slot, t) {
    const path = curves[t.background ? 9 + Number(t.id[2]) : (t.slot ?? slot)]
    const [x, y] = point(path, now)
    const [ax, ay] = point(path, now + 1)
    const length = Math.hypot(ax - x, ay - y)
    const dx = (13 * (ax - x)) / length
    const dy = (13 * (ay - y)) / length
    const side = Math.abs(dx) > Math.abs(dy) ? (y < 500 ? 'below' : 'above') : x < 500 ? 'right' : 'left'
    // A newly arrived service starts a new history even when it inherits
    // another service's console number. Each dot is a past pen position.
    const count = Math.min(9, Math.max(0, Math.floor((now - (t.at ?? 0)) / 8)))
    const trail = Array.from({ length: count }, (_, i) => point(path, now - (i + 1) * 8))
    return { x, y, dx, dy, side, trail }
  }

  function show(t, record) {
    if (t.background) record.fresh = t.at > 0 && t.at === s.time
    else if (!t.closed) markFollowup(t, record)
    if (record.urgent) {
      const seconds = (t.due - s.time) * 8
      record.lines[2] = seconds >= 60 ? Math.round(seconds / 60) + 'M' : Math.max(0, seconds) + 'S'
    }
    // The model retires old entries and keeps briefing and relay witnesses
    // in the roster until the player has finished with them.
    return true
  }
  return { traffic: s.routine, plot, show }
}

export function crisisSky(s, view) {
  // Limit costly glass recompositions. Preserve the whole-tick refresh
  // pulse even with intermediate motion, and disable that motion on request.
  const phase = view.reduced ? 0 : Math.floor(Math.min(1, Math.max(0, view.phase ?? 0)) * 4) / 4
  const now = s.time + phase
  if (s.tour) return continuousSky(s, now)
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
      markFollowup(t, record)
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
