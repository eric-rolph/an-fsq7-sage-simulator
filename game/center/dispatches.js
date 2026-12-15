import { traffic } from './traffic.js'

// Calls and times are fictional. A new career changes the paperwork, the
// decisions and the arrival pattern. A replay always uses the original seed.
export const pad = (n) => String(n).padStart(2, '0')
export const clock = (level, t) => {
  const seconds = (18 + level * 2) * 3600 + Math.round(t * 15)
  return pad(Math.floor(seconds / 3600)) + ':' + pad(Math.floor(seconds / 60) % 60) + ':' + pad(seconds % 60)
}
export const heading = (r) => r.id[0] + ' ' + r.code
export const stamp = (n) => n.slice(0, 2) + ':' + n.slice(2)
export const frameAt = (t) => Math.floor((t * 10) / 26)
export const atFrame = (seed, frame, level) => traffic(seed, frame * 2.6, level)
const pick = (rng, pool) => pool[rng(pool.length)]
function random(seed) {
  let word = seed >>> 0
  return (n) => {
    word = (Math.imul(word, 1664525) + 1013904223) >>> 0
    return Math.floor((word / 4294967296) * n)
  }
}
function shuffle(rng, l) {
  const a = l.slice()
  for (let i = l.length - 1; i > 0; i--) {
    const j = rng(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
// Timetables include simultaneous dispatches and quiet intervals. The
// sequence teaches each task before combining them under heavier loads.
const waves = [
  [
    [0, 'intro', 1],
    [25, 'dispute', 1],
    [49, 'stamp', 1],
    [69, 'pair', 2],
    [92, 'amend', 1],
    [92, 'dispute', 1],
    [123, 'wire', 2],
    [150, 'copy', 1],
    [175, 'dispute', 2],
    [198, 'final', 1],
  ],
  [
    [0, 'return', 1],
    [17, 'amend', 2],
    [36, 'dispute', 1],
    [55, 'pair', 2],
    [74, 'stamp', 1],
    [91, 'wire', 2],
    [91, 'dispute', 1],
    [115, 'copy', 2],
    [132, 'dispute', 2],
    [156, 'amend', 1],
    [177, 'pair', 2],
    [200, 'final', 1],
  ],
  [
    [0, 'return', 1],
    [15, 'dispute', 2],
    [30, 'stamp', 1],
    [46, 'wire', 3],
    [62, 'dispute', 1],
    [62, 'pair', 2],
    [88, 'copy', 2],
    [103, 'amend', 1],
    [116, 'dispute', 2],
    [130, 'stamp', 1],
    [147, 'dispute', 2],
    [147, 'wire', 2],
    [177, 'pair', 2],
    [201, 'final', 1],
  ],
]
const folders = [
  'Island service',
  'The night mail',
  'The spare crew',
  'A change of plan',
  'School charter',
  'Waiting families',
  'The last ferry',
  'The borrowed copy',
]
const pairs = ['Boston and North', 'The joint return', 'Two carbon copies', 'The roll call']
const disputable = [
  [
    'The press line',
    'The radio says the flight was cancelled. The airline says it left on time.',
    'Cancelled',
    'Departed',
    'The airline withdraws its message. All passengers are still in the terminal.',
    'The studio retracts its bulletin. The airline signs for the departure.',
  ],
  [
    'The relief plane',
    'One office lists the flight as a rehearsal. A second calls it a real passenger service.',
    'Exercise',
    'Civil flight',
    'The exercise umpire has signed for it. No passengers booked.',
    'The umpire withdraws his slip. The passenger list is genuine.',
  ],
  [
    'Two slips',
    'The desk has two receipts under one number. The clerk cannot tell whether the second is a carbon.',
    'One flight',
    'Two flights',
    'The clerk finds the carbon paper. The second slip is a copy.',
    'Two airlines each sign for a different departure with that number.',
  ],
  [
    'Night mail',
    'The clerk lists mail, the pilot lists passengers. Neither has signed. Which load belongs in the log?',
    'Mail only',
    'Passengers only',
    'The signed manifest lists twelve sacks and no passengers.',
    'The signed manifest lists twelve passengers and no mail.',
  ],
  [
    'The transfer',
    'Boston says East took over the file. East says Boston still has it.',
    'Boston',
    'East',
    'Boston reads out the original and signs for it.',
    'East finds the signed receipt on the back of the folder.',
  ],
  [
    'The stranded crew',
    'The duty roster shows one crew. The bus driver remembers collecting two.',
    'One crew',
    'Two crews',
    'The driver made a second trip for luggage. The roster stands.',
    'The clerk produces two crew lists, both signed.',
  ],
  [
    'A borrowed hour',
    'The station clock was wrong. Accounts place the departure at either six or seven.',
    'Six o’clock',
    'Seven o’clock',
    'The signed correction puts it one hour before seven.',
    'The signed correction puts it one hour after six.',
  ],
]
export function dispatches(seed, level, prior) {
  const rng = random(seed ^ 0x72511648)
  const records = traffic(seed, 0, level)
  let deck = shuffle(rng, records),
    disputes = shuffle(rng, disputable)
  let last = null,
    time = 0
  return waves[level].map(([base, kind, size], index) => {
    if (!deck.length) deck = shuffle(rng, records)
    if (deck.at(-1).id === last) deck.unshift(deck.pop())
    const a = index === 0 ? records[0] : deck.pop()
    last = a.id
    const b = pick(
      rng,
      records.filter((o) => o.kind !== a.kind),
    )
    const at = base ? (base === waves[level][index - 1][0] ? time : base + rng(7) - 3) : 0
    time = at
    const call = {
      id: index + 1,
      at,
      kind,
      size,
      targets: [a.id],
      title: pick(rng, folders),
      tags: [heading(a)],
      signed: null,
      filed: null,
      errors: 0,
      limit: Math.min(240, at + [57, 48, 40][level] + (size - 1) * 12 + (kind === 'dispute' ? 4 : 0)),
    }
    const first = 10 + rng(33),
      extra = 2 + rng(7)
    let options = []
    function numbers(value, other, third) {
      options = [...new Set([value, other, third].map(String))]
      while (options.length < 3) options.push(String(Math.max(...options.map(Number)) + 1 + rng(4)))
    }
    switch (kind) {
      case 'intro':
        call.title = 'First return'
        call.text =
          'The airline has signed for ' +
          first +
          ' passengers. An earlier estimate says ' +
          (first + extra) +
          '. What count goes on the board?'
        call.clue = 'Use the signed count. Estimates are provisional.'
        numbers(first, first + extra, first - 1)
        break
      case 'return': {
        const unresolved = prior?.open || 0
        call.title = 'Shift handover'
        call.text =
          'The last watch left ' +
          unresolved +
          ' open ' +
          (unresolved === 1 ? 'question' : 'questions') +
          '. This desk adds ' +
          extra +
          '. How many still need a reply?'
        call.clue = 'Count both the inherited questions and this desk’s new ones.'
        call.size = unresolved ? 2 : 1
        numbers(unresolved + extra, unresolved || 1, unresolved + extra + 2)
        break
      }
      case 'dispute': {
        const [name, text, one, two, r1, r2] = disputes.pop()
        call.title = name
        call.text = text
        call.clue = 'The two accounts conflict. Leave it open or wait for a callback.'
        const second = rng(2)
        call.reply = second ? r2 : r1
        call.confirmed = second ? two : one
        options = ['Leave open', one, two]
        break
      }
      case 'copy':
      case 'stamp': {
        call.title = kind === 'copy' ? 'The lost page' : 'Time of filing'
        call.frame = frameAt(Math.max(0, at - (kind === 'copy' ? 21 : 9)))
        const old = atFrame(seed, call.frame, level)
        const target = old.find((r) => r.id === a.id)
        const v = old.filter((r) => r.value !== target.value)
        call.text =
          'At ' +
          clock(level, call.frame * 2.6) +
          ', what filing time was printed below ' +
          heading(a) +
          '? Recall the saved picture and read its bottom row.'
        call.clue =
          'Recall shows the original picture. The four digits under the flight are hours and minutes.'
        options = [target.value, v[0].value, v[1].value].map(stamp)
        break
      }
      case 'pair': {
        const count = first + extra
        call.targets.push(b.id)
        call.tags.push(heading(b))
        call.title = pick(rng, pairs.slice(1))
        if (rng(2)) {
          call.text =
            heading(a) +
            ' has ' +
            first +
            ' names. ' +
            heading(b) +
            ' has ' +
            extra +
            '. The same two inspectors signed both lists. How many different people?'
          call.clue = 'The two inspectors appear twice. Remove one copy of each name.'
          numbers(count - 2, count, count - 1)
        } else {
          call.text =
            'The first flight carried ' +
            first +
            ' bags and the second carried ' +
            extra +
            '. One bag was sent back. How many went through?'
          call.clue = 'Add both lists and subtract the returned bag.'
          numbers(count - 1, count, count + 1)
        }
        break
      }
      case 'amend': {
        const boarded = rng(2)
        call.title = boarded ? 'Late arrivals' : 'Amended list'
        call.text =
          'The clerk signed for ' +
          first +
          ' passengers. ' +
          extra +
          (boarded ? ' more boarded' : ' left') +
          ' before departure. What is the revised count?'
        call.clue = boarded
          ? 'The signed number pre-dates the extra passengers. Add the new arrivals.'
          : 'Remove those who left from the original count.'
        numbers(first + (boarded ? extra : -extra), first, first + (boarded ? -extra : extra))
        break
      }
      case 'wire': {
        const names = ['Boston', 'East', 'North'],
          [from, to, other] = shuffle(rng, names)
        const reverse = rng(2)
        call.title = 'Custody of the file'
        call.text =
          from +
          ' sent the file to ' +
          to +
          '. ' +
          other +
          ' got a copy. ' +
          (reverse ? to + ' sent the original back.' : 'The receipt bears ' + to + '’s signature.') +
          ' Who has the original?'
        call.clue = reverse
          ? 'The original went back to the sending office.'
          : 'Only one office received the original. Follow the receipt.'
        options = [reverse ? from : to, reverse ? to : from, other]
        break
      }
      case 'final': {
        call.title = ['The closing return', 'Snowbound', 'Last word to command'][level]
        const arrived = rng(2)
        if (level === 0) {
          call.text =
            'Three offices must sign the final sheet. Boston and East signed. ' +
            (arrived ? 'North’s signature arrived on the back page.' : 'North sent an unsigned draft.') +
            ' Can the captain close the file?'
          call.clue = 'An unsigned draft still needs a signature. Both sides of the page count.'
          options = [
            arrived ? 'All three signed' : 'One still due',
            arrived ? 'One still due' : 'All three signed',
            'Two still due',
          ]
        } else if (level === 1) {
          call.text =
            'Every seat on the relief bus is taken. Mae gives up her seat. ' +
            (arrived ? 'Ray takes it.' : 'No one takes it.') +
            ' How many seats are empty?'
          call.clue = 'The bus was full. Check whether anyone took Mae’s seat.'
          options = arrived
            ? ['No empty seats', 'One empty seat', 'Two empty seats']
            : ['One empty seat', 'No empty seats', 'Two empty seats']
        } else {
          const north = arrived ? '22:40' : '22:25'
          call.text =
            'Evelyn closes the night ledger at the time of the last call. East rang at 22:30, Boston at 22:35 and North at ' +
            north +
            '. What time goes in the ledger?'
          call.clue = 'Compare the minutes on all three slips and enter the latest time.'
          options = arrived ? [north, '22:35', '22:30'] : ['22:35', north, '22:30']
        }
      }
    }
    call.finding = options[0]
    call.options = shuffle(rng, options)
    return call
  })
}
