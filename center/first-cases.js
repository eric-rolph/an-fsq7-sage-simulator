// Selected inquiry on the first watch. The slip asks the question the
// player can actually answer with the information on the paper.
import { answered, booked, open } from './sector-model.js'
import { duration, tod } from './continuous-desk.js'
import { clips } from './watch-floor.js'

const action = (verb, label, value = '', style = 'primary') =>
  `<button class="${style}" data-do="${verb}" data-value="${value}">${label}</button>`
const post = (label, value) => action('file', label, value, 'case-choice')
const pair = (first, second) => `<div class="pair">${first}${second}</div>`
const note = (from, message, key = '') => `<p>${key}<b>${from}</b>${message}</p>`
// Keep the written slip in sync with the cast. Print flight numbers as
// figures to match the choices and the corrected label on the glass.
const quote = (key) => {
  const line = clips[key][3]
  const written = key.startsWith('mail-')
    ? line.replace('eleven forty', '23:40').replace('forty-two', '42').replace('forty', '40')
    : line
  return '“' + written + '”'
}

function request(s, t, desk, label, reply) {
  return booked(s, t, desk) ? action('jump', reply) : action('ask', label, desk)
}

function mail(s, t) {
  const ready = answered(t, 'idDesk')
  return {
    title: 'Which number goes on the board?',
    words:
      note('Jean · Switchboard', quote('mail-ring')) +
      (ready ? note('Al · Signed change', quote('mail-slip')) : ''),
    controls: ready
      ? pair(post('Keep 40', 'unknown'), post('Post 42', 'known'))
      : request(s, t, 'idDesk', 'Ask Al for the signed change', 'Hear Al’s reply'),
  }
}

function charter(s, t) {
  const ready = answered(t, 'liaison')
  return {
    title: 'Is this the captain’s charter?',
    words:
      note('Jean · Booking sheet', quote('charter-ring')) +
      (ready ? note('Jean · Clerk reached', quote('charter-reply')) : ''),
    controls: ready
      ? pair(post('Post as charter', 'known'), post('Leave unnamed', 'unknown'))
      : request(s, t, 'liaison', 'Call the charter clerk', 'Hear Jean’s reply'),
  }
}

function mercy(s, t, mute) {
  const replay = (desk, who) =>
    `<button class="listen-slip" data-do="listen" data-value="${desk}" aria-label="${mute ? 'Enable sound and replay' : 'Replay'} ${who}">${mute ? 'Sound on' : 'Replay'}</button>`
  const list = answered(t, 'idDesk')
  const pilot = answered(t, 'liaison')
  const match = list && pilot
  const words =
    (match
      ? ''
      : note(
          'Jean · Hospital flights',
          'Two pilots are flying patients in. One needs a doctor at the field.',
        )) +
    (list ? note('Al · Crew list', t.idDesk, replay('idDesk', 'Al')) : '') +
    (pilot ? note(t.relayed ? 'Pilot · Message' : 'Pilot · Phone', t.liaison, replay('liaison', 'Ames')) : '')
  return {
    title: match ? 'What does Ames need?' : list ? 'Which pilot called?' : 'Who’s flying Mercy 6?',
    words,
    controls: match
      ? pair(post('File name only', 'known'), post('Send a doctor', 'help'))
      : !list
        ? request(s, t, 'idDesk', 'Ask Al for the crew list', 'Hear Al’s reply')
        : request(s, t, 'liaison', 'Get the pilot on the line', 'Hear the pilot'),
  }
}

const cases = [mail, charter, mercy]
const names = ['Boston mail', 'Charter group', 'Mercy 6']
const results = [
  ['Atlantic 42 posted', 'Jean', quote('mail-post')],
  [
    'Charter ruled out',
    'Watch log',
    'The party went by train. Nobody else claims this flight. Jean left her number in case they call back.',
  ],
  ['Doctor on the way', 'Jean', quote('mercy-sent')],
]
const missed = [
  'The signed change says Atlantic 42. The driver still needs the right number.',
  'The clerk canceled the charter. Nobody else claimed this flight.',
  'The caller was Captain Ames. He asked for a doctor to meet the boy.',
]

function outcome(s, t) {
  const [title, who, message] = results[t.serial - 1]
  const next = open(s)[0]
  const handover = t.serial === 3
  const advance = next
    ? action(
        'select',
        'Open ' + (names[next.serial - 1] || next.id),
        next.id,
        handover ? 'console-key' : 'primary',
      )
    : handover
      ? action('jump', 'Keep watch', '', 'console-key')
      : action('jump', 'Next call')
  const handBack = s.tour.rejoin
    ? action('resumeTeam', 'Hand back to crew')
    : action('delegate', 'Delegate to crew')
  return {
    title: t.correct ? title : t.filed ? 'Report disputed' : 'Time ran out',
    words:
      (t.correct ? note(who, message) : note('Chief', missed[t.serial - 1])) +
      (handover ? note('Night chief', 'I can take the routine calls. I’ll get you if we need a hand.') : ''),
    controls: handover ? pair(handBack, advance) : advance,
  }
}

export function firstCase(s, t, mute = false) {
  const slip = t.closed ? outcome(s, t) : cases[t.serial - 1](s, t, mute)
  const returned = !t.closed && t.correction && (!t.correctionDesk || !answered(t, t.correctionDesk))
  const match = t.serial === 3 && answered(t, 'idDesk') && answered(t, 'liaison')
  const correction = !returned ? '' : match ? note('Al', quote('mercy-confirm')) : note('Chief', t.correction)
  const subject = match ? 'Mercy 6 · Ames' : names[t.serial - 1]
  return {
    meta: t.id + ' / ' + subject,
    time: t.closed ? tod(t.stamp) : duration(t.due - s.time) + ' left',
    title: slip.title,
    words: `<div class="case-notes${returned ? ' case-return' : ''}">${slip.words}${correction}</div>`,
    controls: `<div class="case-actions">${slip.controls}</div>`,
  }
}
