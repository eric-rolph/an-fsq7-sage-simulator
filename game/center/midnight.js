// The night crew's first count. Read the same register as the glass. The
// carbon survives the shift in the journal, even when numbers are reused.
import { answered, canCorrect, clock, current, selectedAll, track } from './picture-model.js'
import { forecast } from './director-model.js'

export const atDesk = (s) =>
  s.edition === 2 && !s.done && !s.tour.auto && (s.outcome?.serial ?? current(s)?.serial) <= 4

export function nightCue(s, modal) {
  if (s.edition !== 2) return
  const d = s.tour.director,
    t = current(s)
  if (modal) {
    if (modal === 'plan' && nightPlan(s) && !s.reports.length) return 'room'
    if (modal === 'results' && s.midnight && d.history.length === 2)
      return d.history.find((r) => r.index === 0).ok ? 'signed' : 'missed'
    if (modal === 'relief' && s.tour.shift === 1) return 'relief'
    if (modal === 'relief' && s.tour.shift === 6) return 'later'
    return
  }
  if (!atDesk(s)) return
  const r = s.outcome
  if (r) {
    if (!r.ok) return
    return ['', 'posted', '', '', 'sent'][r.serial] || null
  }
  if (t.serial === 1) return answered(s, t) ? 'identified' : t.marks.length ? 'ask' : 'pickup'
  if (t.serial === 2) return answered(s, t) ? null : selectedAll(t) ? 'paper' : 'double'
  if (t.serial === 3) return answered(s, t) ? 'hold' : null
  return 'count'
}

const text = (words) => `<p>${words}</p>`
const prompt = (words) => `<p class="pencil">${words}</p>`
const copy = (label, items, signed = false) =>
  `<div class="jean-copy${signed ? ' stamped' : ''}"><span>${label}</span>${items.map(([id, code]) => `<strong>${id} <b>${code}</b></strong>`).join('')}</div>`
function carbon(s, ids) {
  const marks = ids.map((id) => track(s, id)).filter(Boolean)
  return copy(
    'Jean’s copy',
    marks.map((m) => [m.id, m.code]),
  )
}

export function openingSlip(s, { slip, pair, key, next }) {
  const t = current(s),
    r = s.outcome,
    seen = track(s, s.selected)
  const ticket = (title, body, keys = '') => slip('Boston  /  Night watch', title, body, keys, '16 Oct 62')
  const file = (v, label) => key('file', label, v, '', t.tried && v !== t.answer)
  const check = (label) => key('request', label, '', 'primary')
  const first = carbon(s, ['47', '59'])
  if (r) {
    if (!r.ok) return null
    switch (r.serial) {
      case 1:
        return ticket(
          '47 is on Jean’s copy',
          text('The diamond turns into a circle. Jean crosses 47 off her list of unknowns.') + first,
          next('Answer Al'),
        )
      case 2:
        return ticket(
          '59 goes on the list',
          text('47 keeps its name. A diamond appears beside 59. Jean pencils it in under “Unknowns.”') +
            first,
          next('Check the handover'),
        )
      case 3:
        return ticket(
          'Boston keeps the watch',
          text(
            'Jean leaves 47 on Boston’s sheet until the other center signs. Division headquarters is back on the line for a count of the unknowns.',
          ) + first,
          next('Help Jean with the count'),
        )
      case 4:
        return ticket(
          'Boston calls it in',
          text('Division has both numbers. A few minutes ago, 59 would have gone unreported.') +
            copy(
              'Jean sent',
              r.marks.map((id) => [id, 'RPT']),
              true,
            ) +
            prompt('RPT means reported. Both stay on the screen.'),
          next('Answer the computer room'),
        )
    }
  }
  const wrong = seen && !t.ids.includes(seen.id) && !t.marks.includes(seen.id)
  const tip = (words) => prompt(wrong ? `${seen.id} is ${seen.code}. ${words}` : words)
  const mistake = (words) => (t.tried ? prompt(words) : '')
  if (t.serial === 1) {
    if (!t.marks.length)
      return ticket(
        'Unidentified track 47',
        text(
          'You’re in charge of Boston’s air defense watch until eight. Jean’s reading the flight list to headquarters. She’s one name short.',
        ) + tip('Touch the bright diamond marked 47.'),
      )
    if (!answered(s, t))
      return ticket(
        'Jean needs a name',
        text('The brackets are on 47. UNK means nobody’s identified it yet. Al has the flight plans.') +
          carbon(s, ['47']),
        check('Ask Al about 47'),
      )
    return ticket(
      'What goes on 47?',
      text('Al’s slip reads AF261. Whatever you enter will appear on Jean’s screen, too.') +
        mistake('Al confirmed AF261. Put it on 47.') +
        carbon(s, ['47']),
      pair(file('unknown', 'Leave it blank'), file('post', 'Post AF261')),
    )
  }
  if (t.serial === 2) {
    if (!selectedAll(t))
      return ticket(
        'Al stops the count',
        text(
          'The name you put on 47 just appeared on a second aircraft. With both circles on her screen, Jean will report zero unknowns.',
        ) +
          first +
          tip(
            t.marks.length
              ? 'One marked · ' + t.marks[0] + '. Touch the other AF261.'
              : 'Touch both circles labeled AF261.',
          ),
      )
    if (!answered(s, t))
      return ticket(
        'Which entry can we trust?',
        text('Al has one flight plan. Jean has two entries.') + first,
        check('Have Al check the original'),
      )
    return ticket(
      'Which name comes off?',
      text('Al’s original has AF261 on 47 only. Leave both aircraft on the screen.') +
        mistake('Keep the name on 47. Clear it from 59.') +
        first,
      pair(file('47', 'Clear 47’s name'), file('59', 'Clear 59’s name')),
    )
  }
  if (t.serial === 3) {
    if (!t.marks.length)
      return ticket(
        'Who’s watching 47?',
        text(
          'Jean offered 47 to the next air defense center. If she crosses it off too soon, neither room will count it.',
        ) + tip('Select 47 to check for a reply.'),
      )
    if (!answered(s, t))
      return ticket(
        'Has the other center signed?',
        text('Jean has them on the phone. She needs a signature before she can take 47 off Boston’s sheet.') +
          carbon(s, ['47']),
        check('Ask Jean for the receipt'),
      )
    return ticket(
      'Whose count includes 47?',
      text('No acknowledgment yet. The other center has the offer, but the receipt is blank.') +
        mistake('No signature. Keep 47 at Boston.') +
        copy('Receipt', [['47', '—']]),
      pair(file('transfer', 'Sign over'), file('hold', 'Keep at Boston')),
    )
  }
  const count = t.marks.length
  const extra = t.marks.find((id) => !t.ids.includes(id))
  const missing = t.ids.find((id) => !t.marks.includes(id))
  const advice = extra
    ? `${extra} already has a name. Touch it again to leave it out.`
    : missing
      ? `Jean still has ${missing} on her sheet. Look for its diamond.`
      : 'Both desks agree. Send the count.'
  return ticket(
    'Report new unknowns',
    text('Jean has 59 on her sheet. A second unknown just came in. She needs both numbers.') +
      prompt(t.checked ? advice : 'Touch each diamond marked NEW. Touch again to undo.') +
      (count
        ? copy(
            'Your count',
            t.marks.slice(0, 3).map((id) => [id, track(s, id).code]),
          )
        : ''),
    count
      ? pair(
          key('clear', 'Start over'),
          key('file', 'Give Jean ' + count, 'send', 'primary', t.checked && !selectedAll(t)),
        )
      : '',
  )
}

// Once the first count has been sent, timing and responsibility are real.
// The first two choices change the actual night crew standing order.
export const nightPlan = (s) => {
  const p = s.tour.director.active
  if (s.edition !== 2 || !s.midnight?.personal || p?.day !== 0) return false
  const filed = s.outcome?.title && s.outcome.id === '47' && s.reports[0]?.day === 0
  return (
    p.focus === 0 &&
    !p.jobs.some((j) => j.result) &&
    !s.queue.length &&
    !p.helped &&
    (!s.reports.length || !!filed) &&
    ['balanced', 'phones', 'service'].includes(s.tour.order)
  )
}
export function nightOrders(s, key) {
  const a = s.tour
  const filed = s.reports[0]
  if (filed && !filed.ok) {
    const retry = canCorrect(s)
    const reason = filed.late ? 'The list came in late.' : 'The list and the receipts don’t agree.'
    const cost = retry
      ? 'Jean can call in one correction now. It costs one priority line.'
      : 'Records will have to check the list.'
    return `<section class="picture-report first-orders">
      <h2>Division sent the sheet back</h2>
      <p>${reason} Two flights have signatures. Only AF261, the name you put on 47, still belongs on Boston’s sheet.</p>
      <p class="pr-note">${cost} Division’s confidence is down eight points.</p>
      <div class="pr-actions">${retry ? key('correct', 'Correct the list', '', 'primary') : ''}${key('commit', 'Leave it to Records')}</div>
      </section>`
  }
  const eta = forecast(s)
  const line = (index, what) => {
    const j = eta[index]
    const deadline = clock(a.director.active.jobs[index].due).slice(0, 5)
    return `<p><span>${what} by ${deadline}</span><strong class="${j.ok ? '' : 'behind'}">${j.ok ? 'By ' + clock(j.at).slice(0, 5) : j.short + ' min short'}</strong></p>`
  }
  const choice = (desk, who, role) =>
    `<button data-act="order" data-value="0-${desk}" aria-pressed="${a.order === desk}">${who}<small>${role}</small></button>`
  const due = eta.find((j) => !j.ok)
  const effect = !due
    ? 'Both jobs are on schedule.'
    : a.order === 'phones'
      ? 'Jean gets the answer sooner. Frank will be working alone until she’s done.'
      : 'Unless you send help, Frank will miss his deadline.'
  const heading = filed?.corrected
    ? 'Division took the correction'
    : filed
      ? 'Division took your report'
      : 'Who gets the night crew?'
  const update = filed?.corrected
    ? 'Jean has 47 back on the sheet. The correction took the time she’d have saved on the phones.'
    : filed
      ? `47 stays on Boston’s sheet. By taking the scope you freed an operator for ${s.outcome.released} minutes to help Jean.`
      : 'The relief crew is helping Jean get that signature for 47. Frank needs the spare computer ready in case the other one quits.'
  const actions = filed
    ? key('commit', 'Give crew the scope', '', 'primary') + key('close', 'Stay at the scope')
    : key('cover', 'Work the report', '', 'primary') + key('commit', 'Let the crew file')
  return `<section class="picture-report first-orders">
    <h2>${heading}</h2>
    <p>${update}</p>
    <div class="pr-keys" aria-label="Assign the night crew" role="group">
    ${choice('phones', 'Help Jean', 'Phones') + choice('service', 'Help Frank', 'Computer room')}</div>
    <div class="night-forecast" aria-live="polite">
    ${line(0, 'Jean · Get receipt') + line(1, 'Frank · Spare ready')}
    <p>${effect}</p></div>
    <p>${filed ? 'The crew will keep these orders each night until you change them. They’ll call when they need you.' : 'Division wants the flights Boston still carries. Work the report yourself to free up an operator for Jean.'}</p>
    <div class="pr-actions">${actions}</div>
    </section>`
}

// Read what happened from this watch, never from the current occupant of
// a recycled track number.
export function firstReceipt(s) {
  const d = s.tour.director
  const jobs = d.history.filter((j) => j.day === 0)
  if (!s.midnight || jobs.length !== 2) return ''
  const { at, ids, ok } = s.midnight
  const count = ok
    ? 'Jean gave Division ' + ids.join(' and ') + ' as unknowns.'
    : 'Division returned the first count for a check.'
  const items = [{ at, line: count }]
  const report = s.reports.find((r) => r.day === 0)
  if (report)
    items.push({
      at: report.at,
      line:
        report.ok && !report.corrected
          ? 'Boston still carried 47 on the signed list.'
          : 'Division questioned the list of handovers.',
    })
  if (report?.corrected)
    items.push({
      at: report.corrected.at,
      line: report.corrected.ok
        ? 'Division took the correction. Boston kept 47.'
        : 'The correction went to Records for review.',
    })
  for (const j of jobs)
    items.push({
      at: j.at,
      line:
        j.index === 0
          ? j.ok
            ? 'Jean got the signature. Boston took 47 off the count.'
            : 'Both rooms counted 47. Jean has to call back.'
          : j.ok
            ? 'Frank had the spare computer ready on time.'
            : 'Frank missed the deadline. The spare still needs attention.',
    })
  return `<div class="night-record">${items
    .sort((a, b) => a.at - b.at)
    .map((e) => `<p><time>${clock(e.at).slice(0, 5)}</time>${e.line}</p>`)
    .join('')}</div>`
}
