// The work unit is a fictional measure of effort in a 15-minute exercise period.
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
      'Boston, 1963. Exercise North Star begins at 1800. NORAD wants one air picture on every desk. The opening brief already has two versions.',
    ending:
      'The duty officer calls from upstairs. “Boston, we’ve got the same picture.” Behind you, someone finally sits down.',
    // arrival, deadline, name, phone, compute, display, command, suspect, human consequence
    jobs: [
      [
        1,
        1,
        'Opening brief',
        0,
        0,
        1,
        1,
        true,
        'The carbon copy disagrees with the original. The command post is waiting for a clean copy.',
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
        'Personnel needs a head count before the evening bus leaves for the barracks.',
      ],
      [
        2,
        3,
        'Snow bulletin',
        2,
        3,
        2,
        1,
        true,
        'Snow is closing the back roads. Two copies of the weather bulletin give different times.',
      ],
      [
        3,
        4,
        'Evening news',
        1,
        3,
        1,
        2,
        false,
        'A Boston radio station wants the approved North Star announcement for its seven o’clock news.',
      ],
      [
        4,
        5,
        'Regional brief',
        3,
        2,
        1,
        1,
        true,
        'The regional office has an older air picture. Its duty officer is still on the phone.',
      ],
      [
        5,
        5,
        'Overtime slips',
        2,
        1,
        0,
        2,
        false,
        'Payroll closes in fifteen minutes. The relief crew worked through supper.',
      ],
      [
        6,
        6,
        'Shift handoff',
        1,
        1,
        2,
        2,
        false,
        'The next watch wants the latest air picture and a list of desks still waiting for copies.',
      ],
    ],
    events: {
      3: {
        name: 'Press call',
        note: 'The radio station calls back. Command spends one unit on the phone.',
        cut: 1,
      },
      5: {
        name: 'Steam heat',
        note: 'It’s snowing outside and sweltering below. Both computers gain 12 heat.',
        heat: 12,
      },
    },
  },
  {
    name: 'The second machine',
    start: 20,
    turns: 8,
    goal: 13,
    brief:
      'Snow has held up the relief bus. The exercise reports keep coming, and the pay office has booked computer B at 2045.',
    ending:
      'Headlights sweep the frosted lobby windows. The relief crew stamps snow off their boots and asks where you keep the coffee.',
    jobs: [
      [
        1,
        1,
        'Evening picture',
        1,
        3,
        1,
        1,
        true,
        'Two offices claim the latest edition. The watch officer wants one signed brief.',
      ],
      [
        1,
        2,
        'Relief schedule',
        3,
        2,
        2,
        1,
        false,
        'Three desks expect the same relief operator. Personnel has sent a revised list.',
      ],
      [
        2,
        2,
        'Press correction',
        2,
        2,
        1,
        1,
        true,
        'The news desk got the exercise name wrong. The announcer is due back on air.',
      ],
      [
        3,
        4,
        'Duty hours',
        1,
        4,
        1,
        1,
        false,
        'The pay office needs a total for both shifts before it takes over computer B.',
      ],
      [
        3,
        4,
        'Board revision',
        2,
        3,
        3,
        1,
        true,
        'The latest air picture carries yesterday’s date. Command needs the corrected edition.',
      ],
      [
        4,
        5,
        'Leave requests',
        2,
        1,
        1,
        3,
        false,
        'Three operators offered to stay late. Someone has to sign their weekend passes.',
      ],
      [
        5,
        6,
        'Office returns',
        4,
        2,
        1,
        1,
        true,
        'Four offices sent in their North Star summaries. One page number appears twice.',
      ],
      [
        6,
        6,
        'Snow update',
        1,
        1,
        3,
        1,
        true,
        'The motor pool says the road is open. The crew notice still says closed.',
      ],
      [
        7,
        7,
        'Night copies',
        2,
        3,
        1,
        2,
        false,
        'One box of paper left. The print room needs a firm count for the midnight watch.',
      ],
      [
        7,
        8,
        'Handoff notes',
        3,
        3,
        1,
        2,
        true,
        'Mae has two lists of outstanding calls. Half the names are on both.',
      ],
    ],
    events: {
      2: { name: 'Payroll rush', note: 'An extra pay run adds 18 heat to both computers.', heat: 18 },
      4: { name: 'B reserved', note: 'The pay office has B. Only A can run this turn.', lock: 'B' },
      6: { name: 'Supper break', note: 'The mess hall closes soon. Display loses one unit.', cut: 0 },
      7: {
        name: 'Bus delayed',
        note: 'Command spends one unit arranging rides for the off-duty crew.',
        cut: 1,
      },
    },
  },
  {
    name: 'Midnight watch',
    start: 22,
    turns: 9,
    goal: 18,
    brief:
      'The relief crew is here. At midnight the date changes on every North Star report. Leave the next watch a clear air picture and a signed log.',
    ending:
      'NORAD signs off on North Star. The last sheet curls out of the printer. Mae hangs up her headset and draws a star in the frost on the bus window.',
    jobs: [
      [
        1,
        1,
        'Night roster',
        1,
        1,
        1,
        2,
        false,
        'The bus arrived full. The watch officer wants every name in the log.',
      ],
      [
        1,
        2,
        'Night picture',
        2,
        2,
        3,
        1,
        true,
        'The new crew has a draft. The command post has a signed revision.',
      ],
      [
        2,
        2,
        'Office calls',
        4,
        2,
        1,
        1,
        true,
        'Four departments asked for the evening brief. One extension is illegible.',
      ],
      [
        2,
        3,
        'Shift totals',
        1,
        4,
        1,
        1,
        false,
        'Personnel wants a count of everyone still on the clock after the shift change.',
      ],
      [
        3,
        4,
        'Boston summary',
        2,
        4,
        2,
        2,
        true,
        'The regional desk found a page missing from Boston’s exercise summary.',
      ],
      [
        4,
        4,
        'Evening minutes',
        1,
        0,
        1,
        3,
        false,
        'Lee needs three signed copies before the eleven o’clock conference.',
      ],
      [
        4,
        5,
        'Late bulletin',
        2,
        3,
        1,
        1,
        true,
        'The news desk sent a correction. The old headline is still on the notice board.',
      ],
      [
        5,
        6,
        'Weather brief',
        1,
        1,
        3,
        2,
        false,
        'The storm has passed. The motor pool wants the new road report posted upstairs.',
      ],
      [
        6,
        6,
        'Regional calls',
        4,
        2,
        1,
        1,
        true,
        'Two offices logged the same conference under different dates.',
      ],
      [
        6,
        7,
        'File copy',
        2,
        4,
        1,
        2,
        false,
        'Records wants a complete set of North Star briefs before the date changes.',
      ],
      [
        7,
        8,
        'Last edition',
        2,
        2,
        3,
        1,
        true,
        'The midnight air picture still carries the old date. Command wants a fresh copy.',
      ],
      [
        8,
        8,
        'Midnight log',
        2,
        3,
        1,
        2,
        true,
        'The clerk turned the page early. One entry appears on both sides of midnight.',
      ],
      [
        9,
        9,
        'North Star close',
        1,
        2,
        2,
        3,
        false,
        'The duty officer has a pen in hand. Boston owes NORAD one final exercise report.',
      ],
    ],
    events: {
      2: { name: 'Calls home', note: 'The late crew calls home. Telephone loses one unit.', cut: 3 },
      3: { name: 'A reserved', note: 'Personnel has A for the night roster. Only B can run.', lock: 'A' },
      4: { name: 'Night printing', note: 'The conference copies add 20 heat to both computers.', heat: 20 },
      6: { name: 'Briefing upstairs', note: 'Command borrows an operator. Display loses one unit.', cut: 0 },
      8: { name: 'B reserved', note: 'Records has B for its end-of-day totals. Only A can run.', lock: 'B' },
    },
  },
]

// A call trades capacity now for help later. Ignoring a call preserves
// the normal schedule. Neither answer spends the director's desk action.
export const calls = [
  {
    2: {
      from: 'Evelyn · Personnel',
      name: 'Early relief',
      cost: 0,
      reward: 0,
      ask: 'One of my relief operators got here early. Can someone show her the desk? She can take the next half hour.',
      reply: 'Evelyn’s relief operator takes a seat at the display.',
    },
    4: {
      from: 'Ray · Relief desk',
      name: 'A spare clerk',
      cost: 3,
      reward: 1,
      ask: 'Put me through to Records. I can get a clerk upstairs to help with those overtime slips.',
      reply: 'Ray’s clerk arrives with a fresh pad of forms.',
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
      name: 'The call list',
      cost: 0,
      reward: 3,
      ask: 'Can you put the new extension list on the board? That’ll free one of my people to help with your calls.',
      reply: 'Mae sends over an operator from the switchboard.',
    },
  },
  {
    3: {
      from: 'Lee · Regional office',
      name: 'Leave the minutes to us',
      cost: 3,
      reward: 1,
      ask: 'Give me a line back to the office. My secretary can type up the conference notes while you finish the brief.',
      reply: 'Lee’s secretary takes over the conference notes.',
    },
    6: {
      from: 'Evelyn · Personnel',
      name: 'Half an hour more',
      cost: 1,
      reward: 0,
      ask: 'Remember that relief operator who got here early? She’ll stay through midnight if you sign her overtime now.',
      reply: 'Evelyn’s operator hangs her coat back on the hook.',
    },
  },
]
export const incoming = (s) => calls[s.index][s.turn]
export const helpers = (s) =>
  s.log.filter((l) => l.call && l.turn + 2 >= s.turn).map((l) => calls[s.index][l.turn])

// An honest open question leaves a desk to follow up. An unanswered matter
// about a count needs a display clerk, a signature needs a command clerk, etc.
const reviewDesks = [
  { 2: 0, 4: 1, 6: 1 },
  { 1: 0, 3: 3, 5: 3, 7: 1 },
  { 1: 1, 2: 0, 4: 0, 5: 3, 7: 3, 9: 1 },
]
export const reviewFloor = (s) => reviewDesks[s.index][s.turn]
export function canClarify(s) {
  return reviewFloor(s) !== undefined
}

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
    reel: null,
    rings: 2,
    rang: false,
    smudge: false,
    priority: null,
    orders: null,
    relief: previous.at(-1)?.stars === 3 ? 3 : 2,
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
  if (type === 'ring' && s.rings > 0 && !s.rang && !s.reel && !s.smudge) {
    s.rang = true
    s.rings--
    return true
  }
  if (type === 'smudge' && !s.reel && !s.smudge) {
    s.smudge = true
    return true
  }
  if (type === 'reel' && !s.reel && ['class', 'retake'].includes(arg) && !(s.smudge && arg === 'class')) {
    s.reel = arg
    if (arg === 'class') s.score += 1 + Number(s.rang && canClarify(s))
    return true
  }
  if (type === 'destination' && s.reel && s.reel !== 'retake' && ['class', 'archive'].includes(arg)) {
    s.reel = arg
    return true
  }
  if (
    type === 'staffing' &&
    arg &&
    Array.isArray(arg.crew) &&
    arg.crew.length === 4 &&
    arg.crew.every((n) => Number.isInteger(n) && n >= 1 && n <= 4) &&
    arg.crew.reduce((n, m) => n + m, 0) === s.total &&
    ['A', 'B'].includes(arg.duty) &&
    arg.duty !== eventAt(s).lock &&
    typeof arg.compare === 'boolean' &&
    (!arg.compare || canCompare(s))
  ) {
    s.crew = arg.crew.slice()
    s.duty = arg.duty
    s.compare = arg.compare
    return true
  }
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
  } else if (type !== 'mistake' && !(type === 'batch' && job)) return false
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
  if (s.orders?.type === 'batch') cap[2] += 2
  if (s.reel === 'class') cap[0] += 2
  if (s.reel === 'retake') cap[0]++
  if (s.reel === 'archive') cap[1]++
  if (s.log.at(-1)?.reel === 'archive') cap[2]++
  cap[2] += 1 - Number(s.duty !== s.active)
  if (s.call) cap[incoming(s).cost] = Math.max(0, cap[incoming(s).cost] - 1)
  for (const help of helpers(s)) cap[help.reward]++
  if (s.reel && !s.rang && canClarify(s)) {
    const f = reviewFloor(s)
    cap[f] = Math.max(0, cap[f] - 1)
  }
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
    reel: s.reel,
    rang: s.rang,
    clarified: s.rang && canClarify(s) && (s.reel === 'class' || s.reel === 'archive'),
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
  s.reel = null
  s.rang = false
  s.smudge = false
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

export function standing(s) {
  const watch = watches[s.index]
  const clean = Boolean(s.reel && s.reel !== 'retake')
  const first = s.log.filter((row) => row.reel && row.reel !== 'retake').length + Number(clean)
  const resolved = s.log.filter((row) => row.clarified).length + Number(clean && s.rang && canClarify(s))
  const needed = watch.turns - 1
  const stars = s.score < watch.goal ? 0 : first < needed ? 1 : resolved < 2 ? 2 : 3
  return { first, resolved, stars, needed }
}
export function record(s) {
  const count = (status) => s.reports.filter((r) => r.result?.status === status).length
  return {
    index: s.index,
    reels: s.log.filter((row) => row.reel).length,
    ...standing(s),
    programs: s.log.filter((row) => row.orders?.type === 'batch').length,
    score: s.score,
    passed: s.score >= watches[s.index].goal,
    signed: count('Signed'),
    late: count('Late'),
    held: count('Unfiled'),
    provisional: count('Provisional'),
  }
}
