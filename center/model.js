// The work unit is a fictional measure of effort in a 15-minute training period.
// Floors use building order. Work follows a different path through the center.
export const floors = ['Display room', 'Command post', 'Computer room', 'Telephone & test']
export const short = ['Display', 'Command', 'Computer', 'Telephone']
export const flow = [3, 2, 0, 1]
export const choices = {
  terminal: { name: 'Second console', text: 'One extra unit of display work each turn.' },
  cooling: { name: 'Cooling plant', text: 'Both computers shed 12 more heat each turn.' },
  staff: {
    name: 'Relief roster',
    text: 'One more operator. Command spends one unit on each of the first two turns supervising the new hire.',
  },
  line: { name: 'Leased circuit', text: 'One extra unit of telephone work each turn.' },
  clerk: { name: 'Records clerk', text: 'One extra unit of command work each turn.' },
}

export const watches = [
  {
    name: 'First watch',
    start: 18,
    turns: 6,
    goal: 10,
    brief:
      'A class of new operators is waiting for its first exercise. Clear the disputed display card before the next class arrives.',
    ending:
      'The first class files out to the buses. Their instructor pins a copy of your report above the new consoles.',
    // arrival, deadline, name, phone, compute, display, command, suspect, human consequence
    jobs: [
      [
        1,
        1,
        'Console trial',
        0,
        0,
        1,
        1,
        true,
        'A trainee needs a certified display before the class can sit down.',
      ],
      [
        1,
        2,
        'Boston roll call',
        2,
        2,
        1,
        1,
        false,
        'The telephone crew needs a signed copy for each visiting team.',
      ],
      [
        2,
        3,
        'Weather film',
        2,
        3,
        2,
        1,
        true,
        'The weather office has booked a single screening of last week’s storm.',
      ],
      [
        3,
        4,
        'Tape library',
        1,
        3,
        1,
        2,
        false,
        'The librarian is waiting to send a reel to the next center.',
      ],
      [
        4,
        5,
        'Training exchange',
        3,
        2,
        1,
        1,
        true,
        'A neighboring class needs a clean copy for its final exam.',
      ],
      [5, 5, 'Pay records', 2, 1, 0, 2, false, 'The overtime slips need to reach the last mail truck.'],
      [
        6,
        6,
        'Shift handoff',
        1,
        1,
        2,
        2,
        false,
        'The night supervisor needs the desk before the next crew arrives.',
      ],
    ],
    events: {
      3: {
        name: 'Visitors on the floor',
        note: 'Command spends one unit escorting the visiting class.',
        cut: 1,
      },
      5: { name: 'Hot evening', note: 'The computer room gains 12 heat on each half.', heat: 12 },
    },
  },
  {
    name: 'The second machine',
    start: 20,
    turns: 8,
    goal: 13,
    brief:
      'A visiting software team needs test time on the same computers as a full evening class. Protect enough capacity for the next deadline.',
    ending:
      'The visiting programmers board the midnight bus with the first successful printout folded into a coat pocket.',
    jobs: [
      [1, 1, 'Core census', 1, 3, 1, 1, true, 'The software team needs its reserved memory accounted for.'],
      [1, 2, 'Boston rehearsal', 3, 2, 2, 1, false, 'The next class has a bus to catch.'],
      [2, 2, 'Practice reel', 2, 2, 1, 1, true, 'A second copy must agree with the first.'],
      [
        3,
        4,
        'Compiler run',
        1,
        4,
        1,
        1,
        false,
        'A visiting programmer has waited all week for a machine slot.',
      ],
      [3, 4, 'Overnight test', 2, 3, 3, 1, true, 'One monitor is drawing the wrong symbols.'],
      [4, 5, 'Library ledger', 2, 1, 1, 3, false, 'Every reel on loan needs an entry in the book.'],
      [5, 6, 'Line survey', 4, 2, 1, 1, true, 'Four stations have sent in their exercise results.'],
      [6, 6, 'Display class', 1, 1, 3, 1, true, 'The instructor cannot sign an inconsistent exercise.'],
      [7, 7, 'Printer trial', 2, 3, 1, 2, false, 'The print room has one box of forms left.'],
      [7, 8, 'Handoff tape', 3, 3, 1, 2, true, 'A fresh copy will let the next watch start on time.'],
    ],
    events: {
      2: { name: 'Coolant ration', note: 'Tonight’s demonstration adds 18 heat to both halves.', heat: 18 },
      4: { name: 'B reserved', note: 'The visiting team has booked B. Only A can run this turn.', lock: 'B' },
      6: { name: 'Open house', note: 'One display unit goes to the visiting class.', cut: 0 },
      7: { name: 'Last bus', note: 'Command loses a unit coordinating transport.', cut: 1 },
    },
  },
  {
    name: 'Acceptance night',
    start: 22,
    turns: 9,
    goal: 18,
    brief:
      'The final certification combines the training school, test office and a visiting review board in one night. Every floor has a different peak.',
    ending:
      'The review board signs off. For the first time this week the staff can hear the coffee urn over the printers.',
    jobs: [
      [1, 1, 'Night roster', 1, 1, 1, 2, false, 'The watch captain needs to assign seats.'],
      [1, 2, 'Console checkout', 2, 2, 3, 1, true, 'Two students are sharing a display.'],
      [2, 2, 'Test exchange', 4, 2, 1, 1, true, 'The second center has a single telephone window.'],
      [2, 3, 'Memory study', 1, 4, 1, 1, false, 'The lab needs a final set of run times.'],
      [3, 4, 'Software revision', 2, 4, 2, 2, true, 'A new exercise deck has arrived on punched cards.'],
      [4, 4, 'Board minutes', 1, 0, 1, 3, false, 'The secretary needs three signed copies.'],
      [4, 5, 'Drum test', 2, 3, 1, 1, true, 'An independent test requires a matching display.'],
      [5, 6, 'Class photo', 1, 1, 3, 2, false, 'The newspaper is waiting for a picture of the full room.'],
      [6, 6, 'Regional link', 4, 2, 1, 1, true, 'The western office closes at midnight.'],
      [6, 7, 'Archive spool', 2, 4, 1, 2, false, 'A sealed copy is due in the vault tonight.'],
      [7, 8, 'Final practical', 2, 2, 3, 1, true, 'The trainees need a final score to graduate.'],
      [8, 8, 'Test transcript', 2, 3, 1, 2, true, 'The review chair needs one clean transcript.'],
      [9, 9, 'Certification', 1, 2, 2, 3, false, 'The board has one voting session left.'],
    ],
    events: {
      2: { name: 'Lines shared', note: 'One telephone unit goes to the review board.', cut: 3 },
      3: { name: 'A reserved', note: 'A is booked for the laboratory. Only B can run.', lock: 'A' },
      4: { name: 'Heat wave', note: 'Both computer halves gain 20 heat.', heat: 20 },
      6: { name: 'Instructor called away', note: 'One display unit goes to the guest lecture.', cut: 0 },
      8: { name: 'B reserved', note: 'B is booked for a demonstration. Only A can run.', lock: 'B' },
    },
  },
]

// A call trades capacity now for help later. Ignoring a call preserves
// the normal schedule. Neither answer spends the director's desk action.
export const calls = [
  {
    2: {
      from: 'Evelyn · School office',
      name: 'One more student',
      cost: 0,
      reward: 0,
      ask: 'My last student needs one more session at the console. Can you spare an operator to get her started?',
      reply: 'Evelyn’s student takes a seat at the display.',
    },
    4: {
      from: 'Ray · Relief desk',
      name: 'Last collection',
      cost: 3,
      reward: 1,
      ask: 'Connect me to the records office and I can get a clerk over there before the collection truck arrives.',
      reply: 'Ray sends over a clerk for the mail run.',
    },
  },
  {
    2: {
      from: 'Jo · Software lab',
      name: 'New print routine',
      cost: 3,
      reward: 2,
      ask: 'Can you spare a line to the lab? The shorter program will free up machine time for your next two runs.',
      reply: 'Jo loads the shorter print routine.',
    },
    5: {
      from: 'Mae · Telephone office',
      name: 'Borrowed desks',
      cost: 0,
      reward: 3,
      ask: 'Lend us a console for the exchange demonstration and I’ll send two people back in rotation for the regional calls.',
      reply: 'Mae sends the first exchange operator.',
    },
  },
  {
    3: {
      from: 'Lee · Review board',
      name: 'Leave the minutes to us',
      cost: 3,
      reward: 1,
      ask: 'Give our secretary a line to the office. We can then type the minutes and the follow-up ourselves.',
      reply: 'Lee’s secretary starts on the board paperwork.',
    },
    6: {
      from: 'Evelyn · School office',
      name: 'Graduation practice',
      cost: 1,
      reward: 0,
      ask: 'Sign the practice register now and my senior students can cover the next two display sessions.',
      reply: 'Evelyn’s students report for the final practical.',
    },
  },
]
export const incoming = (s) => calls[s.index][s.turn]
export const helpers = (s) =>
  s.log.filter((l) => l.call && l.turn + 2 >= s.turn).map((l) => calls[s.index][l.turn])

export function startWatch(index = 0, grants = [], previous = []) {
  const watch = watches[index]
  return {
    index,
    grants: [...grants],
    previous: [...previous],
    turn: 1,
    score: 0,
    crew: [1, 1, 2, 2],
    total: grants.includes('staff') ? 8 : 7,
    heat: [32 + index * 8, 15],
    active: 'A',
    duty: 'A',
    compare: false,
    priority: null,
    orders: null,
    relief: 2,
    reports: watch.jobs.map(([at, due, name, phone, cpu, display, command, flag, story], i) => ({
      at,
      due,
      name,
      flag,
      story,
      id: 100 * (index + 1) + i + 1,
      work: [display, command, cpu, phone],
      result: null,
    })),
    log: [],
    done: false,
    call: false,
  }
}

export const timeAt = (s, t = s.turn) => {
  const minutes = (watches[s.index].start * 60 + 15 * (t - 1)) % 1440
  return (
    Math.floor(minutes / 60)
      .toString()
      .padStart(2, '0') +
    ':' +
    String(minutes % 60).padStart(2, '0')
  )
}
export const eventAt = (s, t = s.turn) => watches[s.index].events[t] || {}
export const activeReports = (s) =>
  s.reports
    .filter((r) => r.at <= s.turn && !r.result)
    .sort((a, b) => Number(b.id === s.priority) - Number(a.id === s.priority) || a.due - b.due || a.id - b.id)
export const reserve = (s) => s.total - s.crew.reduce((n, v) => n + v, 0)
export const canCompare = (s) => !eventAt(s).lock && s.heat.every((h) => h < 100)
export const slot = (half) => (half === 'A' ? 0 : 1)
export const nextFloor = (r) => flow.find((f) => r.work[f] > 0 || (f === 0 && r.flag))
export const freeHalf = (half) => (half === 'A' ? 'B' : 'A')
export const has = (s, grant) => s.grants.includes(grant)
export const speed = (s, i) => (s.heat[i] >= 100 ? 0 : s.heat[i] >= 80 ? 1 : Infinity)
const clamp = (n) => Math.min(100, Math.max(0, n))

// All player commands are checked by the model, also when dispatched by key.
export function issue(s, type, arg) {
  if (s.done) return false
  const job = activeReports(s).find((j) => j.id === arg)
  if (type === 'call' && incoming(s)) {
    s.call = !s.call
    return true
  }
  if (type === 'priority' && job) {
    s.priority = job.id
    return true
  }
  if (type === 'duty' && ['A', 'B'].includes(arg) && eventAt(s).lock !== arg) {
    s.duty = arg
    return true
  }
  if (type === 'compare' && canCompare(s)) {
    s.compare = !s.compare
    return true
  }
  if ((type === 'add' || type === 'remove') && !flow.includes(arg)) return false
  if (type === 'add' && s.crew[arg] < 4 && reserve(s) > 0) {
    s.crew[arg]++
    return true
  }
  if (type === 'remove' && s.crew[arg] > 1) {
    s.crew[arg]--
    return true
  }
  if (s.orders) return false
  if (type === 'relief' && Number.isInteger(arg) && arg >= 0 && arg < 4 && s.relief > 0) s.relief--
  else if (type === 'proof' && job?.flag) job.flag = false
  else if (type === 'patch' && job?.work[3] > 0) job.work[3] = 0
  else if (type === 'provisional' && job && job.work[2] + job.work[3] === 0) {
    job.result = { credit: 1, turn: s.turn, status: 'Provisional' }
    s.score++
  } else if (type !== 'mistake') return false
  s.orders = { type, arg }
  return true
}

// Preview and commit run the same model, so a staffing change has a
// visible, exact effect before the operator advances the clock.
export function project(state) {
  const s = structuredClone(state)
  const event = eventAt(s)
  const i = slot(s.duty),
    j = 1 - i
  const cross = s.compare && canCompare(s)
  const cap = s.crew.slice()
  cap[0] += Number(has(s, 'terminal'))
  cap[1] += Number(has(s, 'clerk')) - Number(has(s, 'staff') && s.turn <= 2)
  cap[3] += Number(has(s, 'line'))
  if (event.cut !== undefined) cap[event.cut] = Math.max(0, cap[event.cut] - 1)
  if (s.orders?.type === 'relief') cap[s.orders.arg] += 2
  cap[2] += 1 - Number(s.duty !== s.active)
  if (s.call) cap[incoming(s).cost] = Math.max(0, cap[incoming(s).cost] - 1)
  for (const help of helpers(s)) cap[help.reward]++
  cap[2] = event.lock === s.duty ? 0 : Math.min(cap[2], speed(s, i))
  const left = cap.slice()
  const tasks = activeReports(s)
  const queues = [0, 0, 0, 0],
    signed = [],
    verified = [],
    checked = []
  for (const r of tasks) {
    for (const f of flow) {
      if (f === 0 && r.flag) {
        // The display crew verifies the suspect card manually. The two
        // additional units can be worked across more than one period.
        const extra = 2 - (r.review || 0)
        queues[0] += extra
        const audit = Math.min(left[0], extra)
        left[0] -= audit
        r.review = (r.review || 0) + audit
        if (r.review < 2) {
          queues[0] += r.work[0]
          break
        }
        r.flag = false
        checked.push(r.name)
      }
      queues[f] += r.work[f]
      const n = Math.min(r.work[f], left[f])
      left[f] -= n
      r.work[f] -= n
      if (r.work[f]) break
      if (f === 2 && cross && r.flag && n > 0) {
        verified.push(r.name)
        r.flag = false
      }
    }
    if (nextFloor(r) === undefined) {
      const onTime = s.turn <= r.due
      r.result = { credit: onTime ? 2 : 1, status: onTime ? 'Signed' : 'Late', turn: s.turn }
      s.score += r.result.credit
      signed.push(r)
    }
  }
  const used = cap.map((x, f) => x - left[f])
  const cooling = Number(has(s, 'cooling')) * 12
  const change = used[2] ? used[2] * 12 + 4 : -12
  s.heat[i] = clamp(s.heat[i] + change - cooling + (event.heat || 0))
  s.heat[j] = clamp(s.heat[j] + (cross && used[2] ? used[2] * 10 + 4 : -30) - cooling + (event.heat || 0))
  s.active = s.duty
  const gain = s.score - state.score
  const late = activeReports(s).filter((r) => r.due === s.turn)
  const bottleneck = flow.find((f) => queues[f] > cap[f])
  return { s, queues, cap, used, signed, verified, checked, late, bottleneck, gain }
}

export function advance(state) {
  if (state.done) return state
  const { s, cap, used, signed, verified, checked, late } = project(state)
  s.log.push({
    turn: s.turn,
    score: s.score,
    orders: s.orders,
    crew: s.crew.slice(),
    call: s.call,
    active: s.active,
    heat: s.heat.slice(),
    verified,
    checked,
    late: late.map((r) => r.name),
    signed: signed.map((r) => r.name),
    used,
    cap,
    compare: s.compare,
  })
  s.turn++
  s.call = false
  s.done = s.turn > watches[s.index].turns
  if (s.done) {
    for (const r of s.reports) if (!r.result) r.result = { status: 'Unfiled', credit: 0, turn: null }
    return s
  }
  if (
    eventAt(s).lock === s.active ||
    (s.heat[slot(s.active)] === 100 && eventAt(s).lock !== freeHalf(s.active))
  )
    s.duty = freeHalf(s.active)
  if (!canCompare(s)) s.compare = false
  s.priority = null
  s.orders = null
  return s
}

export function record(s) {
  const count = (status) => s.reports.filter((r) => r.result?.status === status).length
  return {
    index: s.index,
    score: s.score,
    passed: s.score >= watches[s.index].goal,
    signed: count('Signed'),
    late: count('Late'),
    held: count('Unfiled'),
    provisional: count('Provisional'),
  }
}
