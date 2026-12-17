import { instrumentReport } from './report-scope.js'

// A second desk's view of the plotted symbols. Replaying an older journal
// must still generate the same paper, contact numbers and random draws.
const schedule = [
  ['receipt', 'Which flight stays with Boston?'],
  ['count', 'Which unknowns did Division miss?'],
  ['drill', 'Clear the practice tracks'],
  ['copies', 'Check the amended departures'],
  ['double', 'Four aircraft, two names'],
  ['receipt', 'Which flights still need a watch?'],
  ['count', 'Unknowns during the broadcast'],
  ['copies', 'Patrols from the new fields'],
  ['recall', 'The other sector gave one back'],
  ['drill', 'Clear the drill from the live picture'],
  ['double', 'Two more borrowed names'],
  ['copies', 'Last changes before the briefing'],
  ['recall', 'Which tracks does Boston keep?'],
]

function shuffle(items, draw) {
  const list = items.slice()
  for (let i = list.length - 1; i > 0; --i) {
    const j = draw(i + 1)
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

const list = (items) => items.join('  ·  ')
const byNumber = (a, b) => a.id.localeCompare(b.id)
const names = (rows) => list(rows.map((m) => m.code))
const numbers = (rows) => list(rows.map((m) => m.id))

export function prepareReport(s, day, draw, fresh) {
  const [form, title] = schedule[day]
  const rows = []
  const row = (label, value) => rows.push({ label, value })
  // The five standing positions remain visible until the update is complete.
  // This also leaves all nine queue positions available for regular work.
  const pool = shuffle(
    s.contacts.filter((m) => m.slot >= 9),
    draw,
  )
  const first = day === 0 && s.contacts.find((m) => m.id === '47' && m.held)
  if (first) pool.unshift(first)
  pool.length = day === 0 ? 3 : day < 5 ? 4 : 5
  const cards = pool.slice().sort(byNumber)
  let prompt, verb, solution, reason
  const changes = {}
  const cut = day === 0 ? 1 : day < 5 ? 2 : 2 + draw(2)
  switch (form) {
    case 'receipt':
    case 'recall': {
      const recall = form === 'recall'
      solution = pool.slice(0, cut)
      const signed = pool.slice(cut)
      prompt = recall
        ? 'The other center withdrew one receipt. Touch that flight and every flight missing from “Signed for.” Boston keeps them.'
        : day === 0
          ? 'The next center took two flights. Touch the one they haven’t signed for so Boston keeps it on screen.'
          : 'The next center took the flights under “Signed for.” Touch the others to keep them with Boston.'
      row('Offered', names(shuffle(pool, draw)))
      row('Signed for', names(shuffle(recall ? [...signed, pool[0]] : signed, draw)))
      if (recall) row('Withdrawn', pool[0].code)
      for (const m of signed) changes[m.id] = 'OUT'
      reason = 'Boston keeps ' + names(solution) + '. The next center has the rest.'
      verb = 'Keep at Boston'
      break
    }
    case 'count': {
      for (const m of pool) m.code = 'UNK'
      solution = pool.slice(0, cut)
      const sent = pool.slice(cut)
      prompt =
        day === 6
          ? 'Division is counting unidentified aircraft. Touch each UNK diamond missing from the last count.'
          : 'Headquarters already has the numbers below. Touch the other UNK diamonds to add them to the count.'
      row('Last count', numbers(sent))
      for (const m of pool) changes[m.id] = 'RPT'
      reason = 'The last count covered ' + numbers(sent) + '. New this time · ' + numbers(solution) + '.'
      verb = 'Send update'
      break
    }
    case 'drill': {
      const numbers = shuffle(
        Array.from({ length: 9 }, (_, i) => 21 + i),
        draw,
      )
      solution = pool.slice(0, cut)
      for (const m of pool) {
        const code = 'EX' + numbers.pop()
        // Real aircraft remain on the glass during the exercise.
        if (!s.crisis?.instruments || solution.includes(m)) m.code = code
      }
      prompt =
        'The next crew needs the exercise tracks on the reserve list. Touch the other EX tracks to clear them.'
      row('Reserve', names(pool.slice(cut)))
      for (const m of solution) changes[m.id] = 'SIM'
      reason = 'Only ' + names(solution) + ' can come off the screen. The reserve flights stay.'
      verb = 'Remove flights'
      break
    }
    case 'copies': {
      solution = pool.slice(0, cut)
      const amended = day > 5
      const last = pool[0]
      const sheet = cards.map((m) => {
        let code = m.code
        if (solution.includes(m)) {
          do changes[m.id] = fresh()
          while (Object.entries(changes).some(([id, v]) => id !== m.id && v === changes[m.id]))
          if (!amended || m !== last) code = changes[m.id]
        }
        return m.id + ' ' + code
      })
      prompt = amended
        ? 'Use “Amend” for the crossed-out entry. Touch each plane whose name differs from the latest one below.'
        : 'The other desk confirmed these names. Touch each number on your scope that shows a different name.'
      row('Signed', sheet.slice(0, 3).join('   '))
      row('', sheet.slice(3).join('   '))
      if (amended) row('Amend', last.id + ' ' + changes[last.id])
      reason = 'Confirmed names · ' + list(solution.map((m) => m.id + ' ' + changes[m.id])) + '.'
      verb = 'Update names'
      break
    }
    case 'double': {
      const [a, b, c, d] = pool
      a.code = b.code
      c.code = d.code
      solution = [a, c]
      prompt =
        'The signed names below are correct. For each name, touch the other plane showing it on your scope.'
      row('Signed', list([b.id + ' ' + b.code, d.id + ' ' + d.code]))
      for (const m of solution) changes[m.id] = 'NEW'
      reason = numbers([b, d]) + ' keep their names. ' + numbers(solution) + ' are still unidentified.'
      verb = 'Clear names'
      break
    }
  }
  const paper = {
    day,
    title,
    form,
    prompt,
    rows,
    reason,
    verb,
    changes,
    pool: cards.map((m) => m.id),
    ids: solution.map((m) => m.id).sort(),
  }
  if (s.crisis?.instruments && day > 0) instrumentReport(s, paper, pool)
  return paper
}

export function postReport(s, t) {
  const { form, changes, reason, pool } = t.paper
  for (const m of s.contacts) {
    if (!pool.includes(m.id)) continue
    if (changes[m.id]) {
      m.code = changes[m.id]
      m.stamp = s.time
    }
    if (form === 'receipt' || form === 'recall') m.held = m.code !== 'OUT'
    m.until = s.time + (m.code === 'SIM' ? 12 : 150)
  }
  return reason
}
