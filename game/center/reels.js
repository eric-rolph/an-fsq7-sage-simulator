// Prewritten exercise reports. Positions and identifiers are invented for play.
export const programs = [
  [
    'Evelyn',
    'Flight 42',
    'flight',
    'Boston, command wants Flight Forty-Two on the board. The captain is waiting.',
  ],
  [
    'Mae',
    'Double entry',
    'pair',
    'Two offices are calling about the same plane. Please tell me we haven’t counted it twice.',
  ],
  ['Ray', 'What he saw', 'still', 'Stop the replay. I need the page the colonel saw.'],
  ['Evelyn', 'Stop order', 'high', 'The old copy is still on the wall. Which report came in last?'],
  ['Mae', 'Priority line', 'sequence', 'Headquarters has one line free. Give me both flights in order.'],
  ['Ray', 'The extra name', 'change', 'The night shift is here. Something changed while we were talking.'],
  ['Mae', 'Live or exercise?', 'pair', 'North says it’s an exercise. Boston says it’s a real flight.'],
  ['Ray', 'The inquiry', 'still', 'Two copies, a minute apart. I need the first one for the inquiry.'],
  ['Evelyn', 'A torn return', 'sequence', 'The general has three questions and about a minute to spare.'],
  ['Ray', 'B takes over', 'change', 'Back on the second machine. One line on my board looks different.'],
  ['Mae', 'Still waiting', 'low', 'One aircrew has been waiting on the telephone all evening.'],
  ['Evelyn', 'News flash', 'still', 'That headline is already on the radio. Get me the original report.'],
  ['Mae', 'Two originals', 'twins', 'North filed the same flight twice. The second clerk sounds terrified.'],
  ['Ray', 'Shift change', 'change', 'I promised a clean handover. Check the last revision with me.'],
  [
    'Evelyn',
    'Forty-two returns',
    'flight',
    'Midnight watch. A flight from the first shift is back on the board.',
  ],
  ['Mae', 'Three stories', 'sequence', 'Three offices, three stories. I’ve got them all on the line.'],
  [
    'Ray',
    'Amended by Boston',
    'change',
    'A correction just came in from Boston. We need it before the briefing.',
  ],
  ['Mae', 'One plane or two?', 'pair', 'North says we have two aircraft. Boston thinks we have one.'],
  ['Evelyn', 'The press desk', 'high', 'Command wants a statement. Get me the latest from East.'],
  ['Ray', 'Missing page', 'still', 'The duty log is missing a page. Try the replay.'],
  ['Evelyn', 'On the air', 'sequence', 'The colonel wants to hear the whole story, in order.'],
  ['Mae', 'Withdrawal', 'change', 'Hold the presses. North just changed its story.'],
  [
    'Evelyn',
    'The midnight board',
    'final',
    'It’s midnight, Boston. One last briefing. Let’s get this right.',
  ],
]
export const reelNumber = (s) => [0, 6, 14][s.index] + s.turn
const spots = [
  [303, 291],
  [533, 209],
  [730, 380],
  [559, 494],
  [327, 529],
  [594, 768],
  [218, 659],
  [790, 596],
  [410, 743],
]
const shuffle = (list, rng) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = rng(i + 1)
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}
const fmt = (n, width = 2) => String(n).padStart(width, '0')
export function makeReel(seed, num) {
  let a = (seed ^ Math.imul(num, 0x9e3779b1)) >>> 0
  const random = (n) => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0
    return Math.floor((a / 4294967296) * n)
  }
  const [caller, title, mode, request] = programs[num - 1]
  const quantity = num < 4 ? 6 : num <= 8 ? 7 : num < 15 ? 8 : 9
  const points = shuffle(spots.slice(0, quantity), random)
  const values = shuffle(
    Array.from({ length: 89 }, (_, i) => i + 10),
    random,
  )
  const extra = shuffle(
    Array.from({ length: 88 }, (_, i) => i + 11),
    random,
  )
  const clock = (min) => fmt(Math.floor(min / 60) % 24) + fmt(min % 60)
  const now = num <= 6 ? 1080 + (num - 1) * 15 : num <= 14 ? 1200 + (num - 7) * 15 : 1320 + (num - 15) * 15
  const times = shuffle(
    Array.from({ length: 25 }, (_, i) => clock(now - 26 - i)),
    random,
  )
  const records = points.map(([x, y], i) => {
    const kind = ['boston', 'north', 'east'][i % 3]
    const dx = (random(6) + 4) * (random(2) ? 1 : -1),
      dy = (random(7) + 2) * (random(2) ? 1 : -1)
    return {
      id: kind[0].toUpperCase() + values[i],
      kind,
      code: fmt(extra[i]),
      value: times.pop(),
      x,
      y,
      dx,
      dy,
    }
  })
  const group = (k) => records.filter((r) => r.kind === k)
  const boston = group('boston'),
    north = group('north'),
    east = group('east')
  const fresh = Array.from({ length: 4 }, (_, f) =>
    records.map((_, i) => clock(now - 24 + f * 6 + Math.floor(i / 3))),
  )
  let targets = [],
    instruction = '',
    hint = '',
    frame = null,
    changed = null
  const any = (list) => list[random(list.length)]
  switch (mode) {
    case 'flight': {
      const r = any(boston)
      const other = records.find((o) => o.code === '42')
      if (other) other.code = r.code
      r.code = '42'
      targets = [r]
      instruction = 'Find Boston’s report for Flight 42. Tap the label with B 42 on the middle row.'
      hint = 'Use the light pen on the glass, then open the file to brief command.'
      break
    }
    case 'pair':
    case 'twins': {
      const a = any(north),
        b = mode === 'twins' ? any(north.filter((r) => r !== a)) : any(boston)
      a.code = b.code
      targets = [a, b]
      instruction =
        mode === 'twins'
          ? 'Mark the two North reports with the same middle number.'
          : 'Mark a Boston (B) and a North (N) report with the same middle number.'
      hint = 'Match the flight numbers on the second row. Either order works.'
      break
    }
    case 'high':
    case 'low': {
      const sorted = east.sort((a, b) => Number(a.value) - Number(b.value))
      targets = [mode === 'high' ? sorted.at(-1) : sorted[0]]
      instruction =
        'Select the East report (E) with the ' + (mode === 'high' ? 'latest' : 'earliest') + ' filing time.'
      hint = 'Read the bottom rows as hours and minutes. The East key isolates that desk.'
      break
    }
    case 'sequence': {
      const list = num === 5 ? boston : num === 16 ? [any(north), any(boston), any(east)] : north
      targets = shuffle(list, random).slice(0, num < 9 ? 2 : 3)
      instruction =
        'Mark these flights in briefing order — ' +
        targets.map((r) => r.id[0] + ' ' + r.code).join('  /  ') +
        '.'
      hint = 'Use the middle row. Tap a marked report again to remove it.'
      break
    }
    case 'still': {
      const r = any(east)
      frame = num === 8 ? 1 : 1 + random(3)
      targets = [r]
      instruction =
        'On frame 0' + (frame + 1) + ', capture the East report showing ' + r.value + ' on its bottom row.'
      hint = 'Use the numbered replay keys to stop the tape. Marking a report locks the frame.'
      break
    }
    case 'change': {
      changed = any(num <= 10 ? east : num === 17 ? boston : north)
      targets = [changed]
      instruction =
        'Which ' +
        { east: 'East', boston: 'Boston', north: 'North' }[changed.kind] +
        ' report changes its filing time between frames 01 and 04?'
      hint = 'Tap 01 and 04 to compare bottom rows. The other times stay fixed.'
      break
    }
    case 'final':
      frame = 3
      targets = north
      instruction = 'On frame 04, mark all three North reports for the last briefing.'
      hint = 'Press North and the 04 replay key. Select all three N labels.'
  }
  return {
    num,
    caller,
    title,
    mode,
    request,
    instruction,
    hint,
    records,
    frame,
    fresh,
    changed: changed?.id,
    answer: targets.map((r) => r.id),
    variant: random(2),
    order: shuffle([0, 1, 2], random),
  }
}
export function frameRecords(reel, frame) {
  return reel.records.map((r, i) => {
    let value = r.value
    if (
      reel.mode === 'still' &&
      r.kind === 'east' &&
      frame !== reel.frame &&
      !(reel.num === 8 && frame === 2)
    )
      value = reel.fresh[frame][i]
    if (r.id === reel.changed && frame >= 2) value = reel.fresh[2][i]
    return { ...r, value, x: r.x + (frame - 1.5) * r.dx, y: r.y + (frame - 1.5) * r.dy }
  })
}
export function evaluateReel(reel, marks, frame) {
  if (reel.frame !== null && frame !== reel.frame)
    return 'That was frame 0' + (frame + 1) + '. Stop on 0' + (reel.frame + 1) + ' before marking.'
  if (marks.length !== reel.answer.length || new Set(marks).size !== marks.length)
    return 'Mark ' + reel.answer.length + ' different reports.'
  const rows = frameRecords(reel, frame)
  const wrong = marks.find((id) => !reel.answer.includes(id))
  if (wrong) {
    const r = rows.find((row) => row.id === wrong)
    if (!r) return reel.hint
    const name = r.id + ' reads ' + r.id[0] + ' ' + r.code
    if (reel.mode === 'change') return r.id + ' keeps the same time on both pages. Compare 01 and 04.'
    if (reel.mode === 'pair' || reel.mode === 'twins')
      return (
        marks.map((id) => rows.find((row) => row.id === id)?.code).join(' and ') +
        ' are different flight numbers.'
      )
    if (['high', 'low', 'still'].includes(reel.mode))
      return name + ' at ' + r.value + '. Check the East times on the bottom row.'
    return name + '. ' + reel.hint
  }
  if (reel.mode === 'sequence' && marks.some((id, i) => reel.answer[i] !== id))
    return 'Right reports, wrong order. Start with ' + reel.answer[0] + '.'
  return null
}
