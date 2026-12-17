import { latest, liveCase, onCall, reliefDue, nightWatch } from './incident-model.js'
import { stamp } from './picture-model.js'

export function incidentCue(s) {
  const c = latest(s)
  if (!onCall(s) || c.day) return null
  if (c.phase === 'relief') return 'warRelief'
  if (c.phase === 'call') return c.checked ? 'warCall' : 'warRoom'
  return null
}

export function status(s) {
  const c = liveCase(s)
  if (c?.flight)
    return c.id + ' · ' + (c.flight.stage === 'ending' ? 'Report' : c.flight.alarm ? 'Alert' : 'Live')
  if (c?.air) return c.id + ' · ' + (c.air.stage === 'ending' ? 'Report' : c.air.alarm ? 'Warning' : 'Live')
  if (nightWatch(s)) return nightWatch(s) === 'double' ? 'Double watch' : 'Single watch · +8% risk'
  if (!c) return ''
  if (c.phase === 'verdict') return 'NORAD · ' + c.id
  return c.id + (c.order === 'alert' ? ' · Base alert' : ' · Unconfirmed')
}

export function incidentSlip(s, { slip, key, next }) {
  const c = liveCase(s)
  if (!c) return
  const { id, day, phase } = c
  const entry = c.entries.at(-1)
  const decision = (value, label, cost, disabled = false) =>
    key('decide', label + '<small>' + cost + '</small>', value, '', disabled)
  const choices = (...buttons) => '<div class="key-row send-choices">' + buttons.join('') + '</div>'
  const card = (title, text, actions, detail = '', tag = 'NORAD · Track ' + id) =>
    slip(
      tag,
      title,
      '<p>' + text + '</p>' + (detail ? '<p class="pencil">' + detail + '</p>' : ''),
      actions,
      'Fictional incident',
      'incident-ticket',
    )
  if (!onCall(s)) {
    if (phase !== 'waiting' || s.time !== c.answered || s.queue.length) return
    if (!day && c.relief)
      return card(
        c.relief === 'bring' ? 'Two shifts on the floor' : 'The night shift stays on',
        entry.text,
        next('Assign the night crew'),
      )
    return card(
      c.order === 'alert'
        ? 'The base is on alert'
        : c.order === 'watch'
          ? 'The watch stays on duty'
          : 'Order given',
      entry.text,
      next(day ? 'Continue watch' : c.early ? 'Update NORAD' : 'Stay with 59'),
      c.effect,
    )
  }
  if (phase === 'verdict') {
    if (!day && c.truth !== 'ours')
      return card(
        c.headline,
        c.report + ' ' + c.consequence,
        choices(
          decision('reinforce', 'Double watch', 'Day crew +16 fatigue'),
          decision('resume', 'Night crew only', 'Error risk +8 pts'),
        ),
        'Extra calls until 08:00. Who takes them?',
      )
    return card(
      c.headline,
      c.report + ' ' + c.consequence,
      key('decide', 'Return to the watch', 'resume', 'primary'),
      c.effect,
    )
  }
  if (phase === 'relief')
    return card(
      'Bring the day crew in?',
      c.order === 'alert'
        ? 'The base is on alert. Every section wants to know if 59 means war. Jean has all the calls.'
        : 'The base is asleep. Word about 59 got out anyway. The day crew drove in on their own.',
      choices(
        decision('bring', 'Put them to work', '42 min of help now'),
        decision('release', 'Send them home', 'Rested at 08:00'),
      ),
      'Ruth’s people still have to work at eight. Keeping them adds 24 fatigue each.',
    )
  if (s.crisis.sector && (day === 6 || day === 8)) {
    const tired = Math.max(...s.world.fatigue)
    const load = (delta) => 'Fatigue ' + tired + ' → ' + Math.max(0, Math.min(100, tired + delta))
    if (day === 6) {
      const first = s.crisis.book.find((e) => e.day === 0)
      return card(
        'Who takes over ' + id + '?',
        (c.concerned
          ? 'Our pilot saw four engines before the clouds closed in. He’s due home.'
          : 'The base has a late departure that might fit. Our pilot is due home.') +
          ' A fresh pilot can take over if the controllers stay late.',
        choices(
          decision('phones', 'Relieve the pilot', load(12)),
          decision('stay', 'Check departures', load(-6)),
        ),
        (first?.flight?.alarm ? 'Boston already worked overtime on 59. ' : '') +
          'Relieve him and the base will overlap shifts, giving one pilot more time on each watch.',
        'Watch supervisor · Track ' + id,
      )
    }
    return card(
      'Where did ' + id + ' come from?',
      (c.concerned
        ? 'The next sector lost a track just before Boston picked this one up.'
        : 'Boston has a late departure. The next sector has an older track on a similar course.') +
        ' Both sectors see the same picture now. Comparing the old plots takes overtime.',
      choices(decision('send', 'Compare tracks', load(10)), decision('keep', 'Check departures', load(-6))),
      'Compare tracks and the two desks will share a file for faster checks next time.',
      'Regional command · Track ' + id,
    )
  }
  if (day === 6)
    return card(
      '“Can I call my wife?”',
      'The President has just been on the radio. Word of a possible Soviet bomber has reached the barracks. The men are lining up at the switchboard.',
      choices(
        decision('phones', 'Let them call', s.lines ? 'Use 1 priority line' : 'No lines left', !s.lines),
        decision('stay', 'Hold the lines', 'Families have to wait'),
      ),
      'The crew can take turns covering the phones. They’ll be tired for the rest of the shift.',
    )
  if (day === 8)
    return card(
      'Who said we’re at war?',
      'Division’s briefing says Boston confirmed an attack. Your watch said “unidentified.” The chief wants to go upstairs and stop the briefing.',
      choices(
        decision('send', 'Send the chief', 'Crew covers his desk'),
        decision('keep', 'Send a note', 'May arrive too late'),
      ),
      s.crisis.families
        ? 'Mae remembers who covered the phones on Monday. She offers to take his place.'
        : s.crisis.families === false
          ? 'Your crew is still asking about the calls home. Nobody volunteers for his desk.'
          : 'Sending the chief leaves one chair empty until he gets back.',
    )
  const first = s.crisis.book.find((e) => e.day === 0)
  const numbers = s.midnight?.ids.join(' and ')
  const context =
    day === 11
      ? 'NORAD fears a Soviet bomber. ' +
        (s.crisis.correction
          ? 'The chief has a direct line to the commander after Wednesday’s briefing.'
          : s.crisis.correction === false
            ? 'The last briefing went out wrong. Division wants your decision in person.'
            : 'The commander wants your decision now.') +
        (s.crisis.falseAlarm ? ' The men still talk about the recall over 59.' : '')
      : (c.early ? 'NORAD has 59.' : 'NORAD has ' + numbers + '.') +
        ' The colonel thinks 59 could be a Soviet bomber. He wants to know if you’ll wake the base.'
  const account = c.concerned
    ? '“The general? He had his staff in here before you called. That’s all I can tell you.”'
    : '“I asked if it might be a bomber. Somewhere along the line they dropped the ‘might.’”'
  const callback = c.checked
    ? ''
    : key(
        'inquire',
        s.lines ? 'Question the warning · 1 line' : 'No priority lines left',
        id,
        'query',
        !s.lines,
      )
  return card(
    day === 11 ? 'Another bomber scare' : 'Is this an attack?',
    c.checked ? account : context,
    choices(
      decision(
        'alert',
        'Alert the base',
        s.crisis.falseAlarm ? 'Second recall · Extra fatigue' : 'Cancel leave · Wake staff',
      ),
      decision('watch', 'Keep watch', 'Staff may be late'),
    ) + callback,
    c.checked
      ? 'The aide at headquarters · ' + s.lines + (s.lines === 1 ? ' line left' : ' lines left')
      : day === 11 && first
        ? '16 Oct · ' + first.headline + '.'
        : '',
  )
}

export function readback(s) {
  const c = latest(s)
  const messages = c.entries
    .map((e) => '<p class="pr-entry"><time>' + stamp(e.at) + '</time>' + e.text + '</p>')
    .join('')
  const report =
    !c.day && c.phase === 'call'
      ? '<p><b>Boston</b> &nbsp; “Five nine. Unidentified.”</p><p><b>Division</b> &nbsp; “I have Boston reporting a possible Soviet bomber. Is that correct?”</p>'
      : ''
  return '<p>Boston Air Defense Sector · Fictional incident</p>' + report + messages
}

export function incidentBrief(s) {
  const c = liveCase(s)
  if (nightWatch(s))
    return (
      '<p class="pr-note">59 · ' +
      (s.crisis.book[0].standDown || 'The warning is still in effect.') +
      ' ' +
      status(s) +
      ' through 08:00.' +
      (reliefDue(s) ? ' Day crew fatigue +' + reliefDue(s).cost + ' at relief.' : '') +
      '</p>'
    )
  if (!c)
    return reliefDue(s)
      ? '<p class="pr-note">Track 59 · Day crew fatigue +' + reliefDue(s).cost + ' at 08:00.</p>'
      : ''
  return (
    '<p class="pr-note">Track ' +
    c.id +
    ' · ' +
    (c.order === 'alert' ? 'The base is on alert.' : 'The warning is unconfirmed.') +
    (reliefDue(s) ? ' Day crew fatigue +24 at relief.' : '') +
    '</p>'
  )
}
export function incidentBook(s) {
  if (!s.crisis?.book.length) return ''
  return (
    '<h3>Air defense · Fictional incidents</h3>' +
    s.crisis.book
      .map(
        (c) =>
          '<details><summary>Track ' +
          c.id +
          ' · ' +
          (c.headline || 'Unconfirmed') +
          '</summary>' +
          c.entries
            .map((e) => '<p class="pr-entry"><time>' + stamp(e.at) + '</time>' + e.text + '</p>')
            .join('') +
          '</details>',
      )
      .join('')
  )
}
export function disposition(s) {
  const first = s.crisis?.book.find((c) => c.day === 0)
  if (!first) return ''
  const close =
    (s.crisis.book.at(-1).air || s.crisis.book.at(-1).flight) && s.crisis.book.at(-1).day === 11
      ? s.crisis.book.at(-1).standDown + ' ' + s.crisis.book.at(-1).consequence
      : {
          inquiry:
            'The commander wants to know why nobody was in his office for Saturday’s warning. You’re due upstairs at eight.',
          recall:
            'The men whose leave you canceled on Saturday are still here. You sign their passes before you go.',
          relief:
            'The commander releases the extra staff. For the first time in days, the whole shift can leave together.',
        }[s.crisis.last]
  return (
    '<div class="pr-recap"><b>Track 59 · ' +
    first.headline +
    '</b><span>' +
    first.consequence +
    ' ' +
    (first.standDown || '') +
    '</span>' +
    (close ? '<span>' + close + '</span>' : '') +
    '</div>'
  )
}
