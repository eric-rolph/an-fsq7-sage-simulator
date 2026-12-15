// The first line is what reaches this fictional crew. The archive line belongs
// to the reader after relief, especially before the public address on Oct 22.
const days = [
  [
    'An ordinary Tuesday',
    0,
    'At eight the duty chief hands you a pencil, two working computers and the Boston sector. Washington has said nothing unusual.',
    'Kennedy learned of the Soviet missile sites in Cuba. His advisers began meeting in secret.',
    'A phone for the families',
    'The passenger office is getting calls from worried parents. Can we give them one of our lines?',
    'phones',
  ],
  [
    'The names in the book',
    1,
    'Three offices have requested yesterday’s log. None will say why. Keep a copy of every doubtful identification.',
    'Deliberations continued privately. The administration kept its public schedule.',
    'The carbon copies',
    'The day chief has two boxes of amendments. Evelyn can stay late to work through them.',
    'records',
  ],
  [
    'A visitor in Washington',
    1,
    'The Soviet foreign minister has been to the White House. The radio has gone back to the election.',
    'Kennedy met Soviet foreign minister Andrei Gromyko. He kept what he knew about Cuba to himself.',
    'The other end of the wire',
    'A clerk at the next center went home sick. They want your relief operator for the rush.',
    'loan',
  ],
  [
    'Friday night',
    1,
    'Election talk fills the mess hall. Upstairs the colonel has asked for an extra written briefing.',
    'Kennedy traveled to campaign while his advisers debated the American response.',
    'The colonel’s copy',
    'Air Division would like its own clerk in the room. Evelyn will have to talk him through each entry.',
    'desk',
  ],
  [
    'The early return',
    2,
    'The President has cut his trip short. Nobody at the desk knows what changed. The weekend roster is already thin.',
    'Back in Washington, Kennedy chose a naval quarantine after consulting his advisers.',
    'Two men and a tool cart',
    'The shop can send in a bench crew now. Ray would have to stay on and supervise.',
    'shop',
  ],
  [
    'Sunday dinner',
    2,
    'A bus is due at the front gate with replacements. Half the people on the bus have never worked an evening shift.',
    'Officials prepared for the announcement. Kennedy reviewed the available options once more.',
    'Sunday replacements',
    'The new people can learn on the job tonight. Mae will lose some time showing them around.',
    'teach',
  ],
  [
    'The President has spoken',
    4,
    'Kennedy has told the country about Cuba. A naval quarantine is coming. The switchboard is full of people trying to get home.',
    'In a televised evening address, Kennedy made the confrontation public and announced the quarantine.',
    'Calls from home',
    'A line of families is forming outside the gate. The base chaplain offers to take their messages.',
    'phones',
  ],
  [
    'A vote in Washington',
    4,
    'The Organization of American States has backed the quarantine. Every newsroom on the coast seems to have our number.',
    'The regional vote gave the United States diplomatic backing. Kennedy signed the proclamation.',
    'Names for the press',
    'A civilian press officer can take the newspaper calls. He needs your clerk to help check the list.',
    'desk',
  ],
  [
    'Quarantine in effect',
    5,
    'The quarantine has begun. Rumors outrun the news. The day crew left three pots of coffee and nobody has gone home.',
    'The quarantine went into effect. Some Soviet ships turned back. The confrontation remained unresolved.',
    'A favor to the north',
    'The next sector is short again. Their chief promises to remember who helped tonight.',
    'loan',
  ],
  [
    'The argument at the UN',
    4,
    'The Security Council meeting is on the radio downstairs. Every time there is a pause somebody turns the volume up.',
    'Adlai Stevenson confronted Valerian Zorin at the UN Security Council about the Soviet presence in Cuba.',
    'A clean record',
    'Headquarters is asking about contested reports again. Can Evelyn stay on and put the dates in order?',
    'records',
  ],
  [
    'Waiting for an answer',
    4,
    'The papers are going to press. No one can tell Mae what tomorrow will bring. Ray has started a list of things he can fix before dawn.',
    'A private letter from Khrushchev offered a possible way out. It was not yet a settlement.',
    'The overnight shop',
    'The bench crew offers one last visit before the weekend. Ray is the only one here who can sign the work off.',
    'shop',
  ],
  [
    'Black Saturday',
    5,
    'Radio Moscow has carried new terms. The chair beside you has been empty for an hour. Its owner is trying to get a call home.',
    'A second Soviet message complicated negotiations. A US pilot died over Cuba. A private meeting that night helped break the impasse.',
    'No word from home',
    'Mae missed breakfast with her boy. The operator finally has him on the line again. Can you cover for her?',
    'home',
  ],
  [
    'Radio Moscow',
    1,
    'Moscow has announced an agreement. The phones are still ringing. The people who take over tomorrow will inherit whatever you leave on the board.',
    'Khrushchev publicly accepted the settlement. The thirteen days ended, though the quarantine would continue into November.',
    'The last bus',
    'The relief bus is at the gate. You can start sending the most exhausted people home now.',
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
