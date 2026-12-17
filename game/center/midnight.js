import { bankFor } from './station-controls.js'
// A first watch on the shared picture. The visible actions use the same
// journal as any later shift, including a watch resumed halfway through.
import {
  advance,
  answered,
  canCorrect,
  clock,
  current,
  issue,
  nextStop,
  selectedAll,
  track,
} from './picture-model.js'
import { forecast } from './director-model.js'
import { latest } from './incident-model.js'

export const atDesk = (s) =>
  s.edition === 2 && !s.done && !s.tour.auto && (s.outcome?.serial ?? current(s)?.serial) <= 4

export function nightCue(s, modal) {
  if (s.edition !== 2) return
  const d = s.tour.director,
    t = current(s)
  if (modal) {
    if (modal === 'plan' && nightPlan(s) && !s.reports.length) return 'room'
    if (modal === 'results' && s.crisis?.book[0]?.day === 0 && d.history.length === 2) return null
    if (modal === 'results' && s.midnight && d.history.length === 2)
      return d.history.find((r) => r.index === 0).ok ? 'signed' : 'missed'
    if (modal === 'relief' && s.tour.shift === 1) return 'relief'
    return
  }
  if (!atDesk(s)) return
  const r = s.outcome
  if (r) {
    if (!r.ok) return
    if (r.serial === 1) return 'posted'
    if (r.serial === 4 && r.marks.length === 2 && !latest(s)) return 'sent'
    return null
  }
  if (t.serial === 1) return answered(s, t) ? 'identified' : 'first'
  if (t.serial === 2) return 'double'
  if (t.serial === 3) return 'hold'
  return 'count'
}

// Let the operator select the disputed aircraft directly. Keep the
// underlying lookup and cross-check in the journal for existing saves.
export function touchOpening(s, id) {
  const t = current(s)
  if (!atDesk(s) || s.outcome || !t || t.serial > 2 || !t.ids.includes(id)) return false
  if (t.serial === 2 && s.panel && !bankFor(s.panel, 'traffic')?.identity) {
    // A tag must be on the tube to be struck. A light gun query with
    // ID suppressed is still useful for reading one record on the DD.
    issue(s, 'pen', id)
    return true
  }
  if (!answered(s, t)) {
    for (const n of t.ids) if (!t.marks.includes(n)) issue(s, 'pen', n)
    if (t.ready == null) issue(s, 'request')
    nextStop(s)
  }
  if (t.serial === 2 && answered(s, t)) issue(s, 'file', id)
  return true
}

// Give the routine transfer to the crew. Stop on the next task or alert.
export function crewTransfer(s) {
  const t = current(s)
  if (!atDesk(s) || t?.serial !== 3 || s.outcome || s.alerts.length) return false
  issue(s, 'delegate')
  while (current(s) === t && s.tour.auto) {
    if (!advance(s, 1)) break
  }
  if (s.tour.auto) issue(s, 'manual')
  if (!current(s) && !s.alerts.length) nextStop(s)
  return true
}

export function broadcastKeys(s, key, otherwise) {
  const r = s.outcome
  if (s.edition !== 2 || !r?.ok || !['identity', 'pair'].includes(r.kind)) return ''
  if (r.sent) return ''
  const id = r.marks.find((n) => track(s, n)?.code === 'UNK')
  if (!id || !s.lines) return ''
  const cost = s.lines === 1 ? 'Use last line' : 'Use 1 of ' + s.lines + ' lines'
  return `<div class="key-row send-choices">${key('broadcast', 'Send ' + id + ' now<small>' + cost + '</small>', id)}
    ${otherwise}</div>`
}

export function openingSlip(s, { slip, pair, key, next }) {
  const t = current(s),
    r = s.outcome
  const pending = s.contacts.filter((m) => m.code === 'NEW' || m.code === 'UNK').length
  const status = t?.serial === 2 ? 'Name conflict' : pending ? `${pending} to check` : 'Up to date'
  const ticket = (title, body, action = '', hint = '') =>
    slip(
      `${t?.serial === 2 || (!r && t?.serial === 1) ? 'Air surveillance' : 'Boston'} · ${s.contacts.length} aircraft`,
      title,
      `<p>${body}</p>` + (hint ? `<p class="pencil">${hint}</p>` : ''),
      action,
      status,
      'live-board',
    )
  const early = s.broadcasts?.find((e) => e.serial === 2)
  if (r) {
    if (!r.ok) return null
    switch (r.serial) {
      case 1:
        return ticket(
          '47 is Air Force 261',
          'The diamond became a circle. Everyone in the center can see that 47 is a known flight.',
          next('Continue watch'),
        )
      case 2:
        if (r.sent)
          return ticket(
            'NORAD has 59',
            `The dot in the diamond means you’ve reported it. Jean can skip 59 next time. You have ${s.lines} priority ${s.lines === 1 ? 'line' : 'lines'} left.`,
            next('Continue watch'),
          )
        return ticket(
          '59 is unidentified',
          s.lines
            ? 'NORAD still sees a routine flight. Reporting 59 now gives you time for an extra call to the base if it’s a Soviet bomber.'
            : 'You’re out of priority lines. Include 59 in the next update to NORAD.',
          broadcastKeys(s, key, key('next', 'Wait<small>Next update · Free</small>')) || next('Next update'),
        )
      case 3:
        return ticket(
          'Boston still has 47',
          'Jean is following 47 until the next center takes over.',
          next('Update NORAD'),
        )
      case 4:
        if (latest(s))
          return ticket(
            'NORAD has ' + r.marks.join(' and '),
            '59 is still unidentified. ' +
              (latest(s).order === 'alert'
                ? 'The commander has canceled leave.'
                : 'The duty officer is handling the warning alone.'),
            next('Stay with 59'),
          )
        return ticket(
          'NORAD has both aircraft',
          early
            ? `Headquarters already knew about 59. You added ${r.marks[0]}. Both diamonds stay on the screen until somebody identifies them.`
            : `You sent ${r.marks.join(' and ')} as unidentified. They stay on the screen. The dot inside a diamond means headquarters knows about it.`,
          next('Answer the computer room'),
        )
    }
  }
  const seen = track(s, s.selected)
  const wrong = seen && !t.ids.includes(seen.id)
  if (t.serial === 1) {
    if (!t.marks.length)
      return ticket(
        'One unidentified aircraft',
        s.crisis?.station
          ? 'Several radars see one plane. SAGE combines their reports into track 47. NORAD needs to know who’s flying it.'
          : 'You run Boston’s air defense center. Pine and Bay both show 47. NORAD needs to know if the plane belongs here.',
        '',
        wrong
          ? `${seen.id} is already identified. Touch the diamond marked 47.`
          : s.crisis?.station
            ? 'Use the light gun. Touch 47 on the big tube and read the reply on the small one.'
            : 'Touch the bright diamond marked 47.',
      )
    if (!answered(s, t))
      return ticket(
        'Who’s flying 47?',
        'Al has the flight plans.',
        key('request', 'Check flight plans', '', 'primary'),
      )
    if (s.panel)
      return ticket(
        'Flight plan received',
        'Read PLAN on the small tube. Put the flight name on 47 so the other desks can see it.',
        key('file', 'Post flight name', 'post', 'primary'),
      )
    return ticket(
      'It’s a scheduled flight',
      s.crisis?.station
        ? 'Al found Air Force 261. The digital display shows PLAN AF261. Post that name on track 47 so the next sector sees it too.'
        : 'Al checked the flight plan. The computer calls this plane 47. Its flight name is Air Force 261, or AF261.',
      key('file', 'Put AF261 on every screen', 'post', 'primary'),
    )
  }
  if (t.serial === 2 && s.panel && !bankFor(s.panel, 'traffic')?.identity) {
    const route = s.panel.routing.traffic
    return ticket(
      'Two planes on one flight plan',
      'Al confirmed 47. Somebody put that same name on another aircraft. Your scope is showing numbers only.',
      '',
      route
        ? 'Flip the ' +
            (route < 0 ? 'left' : 'right') +
            ' ID switch to display flight names. Then touch the aircraft with the borrowed name.'
        : 'FRND is off. Turn it on to see the named aircraft.',
    )
  }
  if (t.serial === 2)
    return ticket(
      'AF261 just appeared twice',
      s.crisis?.station
        ? '47 and 59 are miles apart. If Boston lets both through as friendly, nobody will check the second plane.'
        : 'You put AF261 on 47. Now 59 has the same name. Leave it there and we’ll tell NORAD we know both planes.',
      '',
      t.tried
        ? '47 is the flight Al confirmed. Touch 59 to clear the other name.'
        : wrong
          ? 'Choose one of the two circles marked AF261.'
          : 'Touch the plane with the wrong name to clear it.',
    )
  if (t.serial === 3)
    return ticket(
      'Who’s watching 47?',
      'The next center hasn’t taken over yet. Jean can keep 47 on Boston’s screen while you work on the unknowns.',
      key('crew-transfer', 'Let Jean watch 47', '', 'primary'),
    )
  const count = t.marks.length
  const extra = t.marks.find((id) => !t.ids.includes(id))
  const missing = t.ids.find((id) => !t.marks.includes(id))
  const advice = extra
    ? track(s, extra).code === 'RPT'
      ? `NORAD already has ${extra}. Touch it again to leave it out.`
      : `${extra} already has a name. Touch it again to leave it out.`
    : missing
      ? `${missing} is missing. Look for its diamond.`
      : 'Ready to send. Both pictures will agree.'
  return ticket(
    'Update NORAD',
    early
      ? 'Jean has 47. NORAD already knows about 59. Which unidentified plane is new?'
      : 'Jean is watching 47. A second unidentified plane has joined 59. Send both to headquarters.',
    count
      ? pair(
          key('clear', 'Start over'),
          key('file', 'Send ' + count + ' to NORAD', 'send', 'primary', t.checked && !selectedAll(t)),
        )
      : '',
    t.checked
      ? advice
      : count
        ? 'Selected · ' + t.marks.join(' · ') + '  /  Touch again to undo.'
        : 'Touch each diamond marked NEW.',
  )
}

// Once the first count has been sent, timing and responsibility are real.
// The first two choices change the actual night crew standing order.
export const nightPlan = (s) => {
  const p = s.tour.director.active
  if (
    s.edition !== 2 ||
    !(s.midnight?.personal || s.crisis?.book[0]?.air || s.crisis?.book[0]?.flight) ||
    p?.day !== 0
  )
    return false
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
    const reason = filed.late ? 'Our update came in late.' : 'The centers disagree about who’s watching 47.'
    const cost = retry
      ? 'Jean can call in one correction now. It costs one priority line.'
      : 'Records will check the disagreement.'
    return `<section class="picture-report first-orders">
      <h2>Check the handover</h2>
      <p>${reason} The other center took two flights. Only AF261, the flight you identified, stays with Boston.</p>
      <p class="pr-note">${cost} Division’s confidence is down eight points.</p>
      <div class="pr-actions">${retry ? key('correct', 'Fix the picture', '', 'primary') : ''}${key('commit', 'Leave it to Records')}</div>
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
    ? 'Both centers agree'
    : filed
      ? 'Boston is watching 47'
      : 'Who gets the night crew?'
  const incident = latest(s)
  const burden =
    incident?.order === 'alert'
      ? 'The alert added 28 minutes of calls for Jean.'
      : 'Jean is taking every call about 59 herself.'
  const backup = incident?.relief === 'bring' ? ' Ruth can cover 42 minutes.' : ''
  const update = filed?.corrected
    ? '47 is back on our screen. The correction took the time Jean would have saved on the phones.'
    : filed
      ? `By taking the scope you freed an operator for ${s.outcome.released} minutes to help Jean.`
      : incident
        ? burden + backup + ' Frank needs help keeping the spare computer ready.'
        : 'Jean needs the next center to take over 47. Frank needs a hand with the second computer. If the first one quits, that spare keeps every screen in the room alive.'
  const actions = filed
    ? key('commit', 'Give crew the scope', '', 'primary') + key('close', 'Stay at the scope')
    : key('cover', 'Check the handover', '', 'primary') + key('commit', 'Let the crew check')
  return `<section class="picture-report first-orders">
    <h2>${heading}</h2>
    <p>${update}</p>
    <div class="pr-keys" aria-label="Assign the night crew" role="group">
    ${choice('phones', 'Help Jean', 'Phones') + choice('service', 'Help Frank', 'Computer room')}</div>
    <div class="night-forecast" aria-live="polite">
    ${line(0, incident ? 'Jean · Clear calls' : 'Jean · Transfer 47') + line(1, 'Frank · Spare ready')}
    <p>${effect}</p></div>
    <p>${filed ? 'The crew will keep these orders each night until you change them. They’ll call when they need you.' : 'Check the handover yourself to free an operator for Jean, or leave it to the crew.'}</p>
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
    ? 'NORAD received ' + ids.join(' and ') + ' as unidentified.'
    : 'Headquarters asked for another count.'
  const items = [{ at, line: count }]
  const incident = s.crisis?.book.find((c) => c.day === 0)
  const early = s.broadcasts?.find((call) => call.serial === 2)
  if (early)
    items.push({
      at: early.at,
      line: incident?.air
        ? 'Your priority call gave the base time for a second voice.'
        : `Your priority call put ${early.id} on NORAD’s display ${Math.floor(((at - early.at) * 8) / 60)} minutes early.`,
    })
  const report = s.reports.find((r) => r.day === 0)
  if (incident)
    for (const e of incident.entries.slice(incident.flight ? 0 : 1))
      items.push({ at: e.at, line: '59 · ' + e.text })
  if (report)
    items.push({
      at: report.at,
      line: report.ok && !report.corrected ? 'Boston kept watch on 47.' : 'The centers disagreed over 47.',
    })
  if (report?.corrected)
    items.push({
      at: report.corrected.at,
      line: report.corrected.ok
        ? 'Boston corrected the picture and kept 47.'
        : 'The correction went to Records for review.',
    })
  for (const j of jobs)
    items.push({
      at: j.at,
      line:
        j.index === 0
          ? j.ok
            ? 'Jean heard the next center take over 47.'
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
