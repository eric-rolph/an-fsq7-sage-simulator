// The first line is what reaches this fictional crew. The archive line belongs
// to the reader after relief, especially before the public address on Oct 22.
const days = [
  [
    'An ordinary Tuesday',
    0,
    'Boston sector. Both computers are up. You’ve got the evening watch.',
    'Kennedy learned of the Soviet missile sites in Cuba. His advisers began meeting in secret.',
    'A phone for the families',
    'The passenger office is backed up with calls from parents. Can I let them have a line?',
    'phones',
  ],
  [
    'The names in the book',
    1,
    'We’ve had three requests for yesterday’s log. Save a copy of anything still in doubt.',
    'Deliberations continued privately. The administration kept its public schedule.',
    'The carbon copies',
    'Day shift left us two boxes of changes. Want Evelyn to stay and go through them?',
    'records',
  ],
  [
    'A visitor in Washington',
    1,
    'The Soviet foreign minister was at the White House today. That’s all we’ve heard.',
    'Kennedy met Soviet foreign minister Andrei Gromyko. He kept what he knew about Cuba to himself.',
    'The other end of the wire',
    'The next center sent a clerk home sick. Can I lend them our relief operator?',
    'loan',
  ],
  [
    'Friday night',
    1,
    'The colonel wants his own copy of the evening report.',
    'Kennedy traveled to campaign while his advisers debated the American response.',
    'The colonel’s copy',
    'Division wants to send a clerk over. Can Evelyn sit with him or should Mae call it in?',
    'desk',
  ],
  [
    'The early return',
    2,
    'The President’s back early. We’re short of people this weekend.',
    'Back in Washington, Kennedy chose a naval quarantine after consulting his advisers.',
    'Two men and a tool cart',
    'The shop can give us a crew now if Ray stays on. Want me to call them in?',
    'shop',
  ],
  [
    'Sunday dinner',
    2,
    'The replacements are coming in by bus. Some of them have never worked this shift.',
    'Officials prepared for the announcement. Kennedy reviewed the available options once more.',
    'Sunday replacements',
    'Want Mae to sit with the new people or should I put them right to work?',
    'teach',
  ],
  [
    'The President has spoken',
    4,
    'Kennedy spoke about Cuba. He announced a naval quarantine. Everybody’s trying to call home.',
    'In a televised evening address, Kennedy made the confrontation public and announced the quarantine.',
    'Calls from home',
    'The chaplain’s at the gate with the families. Can we spare him a line to take messages?',
    'phones',
  ],
  [
    'A vote in Washington',
    4,
    'The Organization of American States backed the quarantine. We’re getting calls from the papers.',
    'The regional vote gave the United States diplomatic backing. Kennedy signed the proclamation.',
    'Names for the press',
    'The press office can take those calls. Can I give their man a seat here and a clerk to check names?',
    'desk',
  ],
  [
    'Quarantine in effect',
    5,
    'The quarantine’s in effect. The day crew is still here.',
    'The quarantine went into effect. Some Soviet ships turned back. The confrontation remained unresolved.',
    'A favor to the north',
    'North is short again. They’ll owe us a favor. Can I lend them our relief operator?',
    'loan',
  ],
  [
    'The argument at the UN',
    4,
    'They’re carrying the Security Council debate on the radio downstairs.',
    'Adlai Stevenson confronted Valerian Zorin at the UN Security Council about the Soviet presence in Cuba.',
    'A clean record',
    'Headquarters wants the dates checked on those disputed reports. Can Evelyn stay late?',
    'records',
  ],
  [
    'Waiting for an answer',
    4,
    'The papers are going to press. We’re still waiting for word.',
    'A private letter from Khrushchev offered a possible way out. It was not yet a settlement.',
    'The overnight shop',
    'The shop can get here before the weekend. Do I hold Ray over to sign off on the work?',
    'shop',
  ],
  [
    'Black Saturday',
    5,
    'Radio Moscow has announced new terms. We’re still waiting for a reply.',
    'A second Soviet message complicated negotiations. A US pilot died over Cuba. A private meeting that night helped break the impasse.',
    'No word from home',
    'The operator’s got Mae’s boy on the line. Can I get somebody to cover for her?',
    'home',
  ],
  [
    'Radio Moscow',
    1,
    'Moscow announced an agreement. The phones are still busy. We need a list of what’s open.',
    'Khrushchev publicly accepted the settlement. The thirteen days ended, though the quarantine would continue into November.',
    'The last bus',
    'The bus is out front. Do I send the tired people home or keep the whole shift here?',
    'release',
  ],
]

// These are human decisions and fictional resource costs, not historical orders.
export const policies = {
  phones: [
    ['Share a line', 'Spend one priority call. Gain 6 trust and quiet the switchboard.'],
    ['Keep it open', 'Keep the line. Public worry rises and another call may come in.'],
  ],
  records: [
    ['Work late', 'Clear up to two reviews. Evelyn takes 14 fatigue.'],
    ['Leave on time', 'Evelyn recovers 8 fatigue. Keep the outstanding files.'],
  ],
  loan: [
    ['Lend a hand', 'Your spare leaves for 24s. Gain a favor and 3 trust.'],
    ['Hold the crew', 'Keep the spare. Take one extra call from their sector.'],
  ],
  desk: [
    ['Seat the clerk', 'Identification slows for 23s. Gain a priority line and 4 trust.'],
    ['Brief by phone', 'Keep Identification clear. Mae takes 7 fatigue.'],
  ],
  shop: [
    ['Call the shop', 'Remove 24 wear from the worse computer. Ray takes 12 fatigue.'],
    ['Stand them down', 'Keep both computers as they are. Ray recovers 9 fatigue.'],
  ],
  teach: [
    ['Pair up', 'Liaison slows for 20s. Earn a favor and build experience on both desks.'],
    ['Put them to work', 'Both clerks recover 6 fatigue. The trainees leave files for review.'],
  ],
  home: [
    ['Give her the call', 'Liaison slows for 19s. Mae recovers 22 fatigue.'],
    ['Ask her to wait', 'Gain a priority line. Mae takes 10 fatigue.'],
  ],
  release: [
    ['Catch the bus', 'Your spare leaves for 25s. Everyone recovers 15 fatigue.'],
    ['Hold the shift', 'Gain two priority lines. Everyone takes 7 fatigue.'],
  ],
}

export function calendar(day) {
  const [title, basePressure, opening, history, titleCall, call, policy] = days[day]
  return {
    title,
    basePressure,
    opening,
    history,
    titleCall,
    call,
    policy,
    choices: policies[policy],
    dates: 16 + day + ' OCT 62',
    start: 20 * 60,
    decision: 20 + ((day * 7) % 11),
    briefAt: 55 + ((day * 5) % 8),
  }
}
