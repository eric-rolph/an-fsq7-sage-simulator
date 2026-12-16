// Fictional watch papers for the existing, already plotted symbols. The
// paperwork is frozen when issued. Position and motion never affect a ruling.
const schedule = [
  ['receipt', 'Who still belongs to Boston?'],
  ['count', 'The noon count'],
  ['drill', 'Practice is over'],
  ['copies', 'Which copy went upstairs?'],
  ['double', 'Two names copied twice'],
  ['receipt', 'An unsigned page'],
  ['count', 'The broadcast is starting'],
  ['copies', 'The night crew’s corrections'],
  ['recall', 'An acknowledgment withdrawn'],
  ['drill', 'Two exercises on one sheet'],
  ['double', 'Evelyn’s duplicate entries'],
  ['copies', 'The last change before the briefing'],
  ['recall', 'Sign for the last watch'],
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
  // The five standing positions remain visible until the report is filed.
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
        ? 'Mark the flights Boston still carries. A withdrawn signature puts a flight back with us.'
        : 'Mark the flights Boston still carries. Only a signature takes a flight off our count.'
      row('Offered', names(shuffle(pool, draw)))
      row('Signed for', names(shuffle(recall ? [...signed, pool[0]] : signed, draw)))
      if (recall) row('Withdrawn', pool[0].code)
      for (const m of signed) changes[m.id] = 'OUT'
      reason = 'Boston keeps ' + names(solution) + '. The rest have signed receipts.'
      verb = 'Keep'
      break
    }
    case 'count': {
      for (const m of pool) m.code = 'UNK'
      solution = pool.slice(0, cut)
      const sent = pool.slice(cut)
      prompt =
        day === 6
          ? 'Division is on the line. Mark the UNK diamonds missing from the last count.'
          : 'Mark the UNK diamonds we haven’t reported yet. Skip the numbers on the carbon.'
      row('Last count', numbers(sent))
      for (const m of pool) changes[m.id] = 'RPT'
      reason = 'The last count covered ' + numbers(sent) + '. New this time · ' + numbers(solution) + '.'
      verb = 'Report'
      break
    }
    case 'drill': {
      const numbers = shuffle(
        Array.from({ length: 9 }, (_, i) => 21 + i),
        draw,
      )
      for (const m of pool) m.code = 'EX' + numbers.pop()
      solution = pool.slice(0, cut)
      prompt = 'Mark the exercise crosses to remove. The next watch needs the ones on the reserve list.'
      row('Reserve', names(pool.slice(cut)))
      for (const m of solution) changes[m.id] = 'SIM'
      reason = 'Remove ' + names(solution) + '. The reserve list stays on the glass.'
      verb = 'Remove'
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
      prompt =
        'Mark every track whose name on the glass disagrees with the signed sheet.' +
        (amended ? ' Apply the amendment first.' : '')
      row('Signed', sheet.slice(0, 3).join('   '))
      row('', sheet.slice(3).join('   '))
      if (amended) row('Amend', last.id + ' ' + changes[last.id])
      reason = 'Correct entries · ' + list(solution.map((m) => m.id + ' ' + changes[m.id])) + '.'
      verb = 'Correct'
      break
    }
    case 'double': {
      const [a, b, c, d] = pool
      a.code = b.code
      c.code = d.code
      solution = [a, c]
      prompt = 'Two names appear twice. Mark the extra copy of each name. Leave the signed tracks alone.'
      row('Signed', list([b.id + ' ' + b.code, d.id + ' ' + d.code]))
      for (const m of solution) changes[m.id] = 'NEW'
      reason = numbers([b, d]) + ' have signatures. ' + numbers(solution) + ' go on the unknown list.'
      verb = 'Clear'
      break
    }
  }
  return {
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
