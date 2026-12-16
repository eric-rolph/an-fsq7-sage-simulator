// The Boston watch and its conversations are fictional. Each pair is in
// deadline-table order. The game can resolve either job first, including
// after relief, so each entry in the log must stand on its own.
const job = (title, desk, win, loss) => ({ title, desk, win, loss })

export const duties = [
  {
    title: 'Who has the track?',
    lead: 'Two sectors are counting the same track. Jean needs a hand on the phones. Frank needs a second man at the spare computer.',
    jobs: [
      job(
        'Confirm the handoff',
        'phones',
        'Jean got the other chief on the line. He’s got the track. We crossed it off our count.',
        'Both sectors counted it. Division wants the night chiefs on the phone.',
      ),
      job(
        'Cover the spare computer',
        'service',
        'Frank signed off on the second computer. He’s sent our man back upstairs.',
        'Frank’s still alone downstairs. The standby work is piling up.',
      ),
    ],
  },
  {
    title: 'The noon count',
    lead: 'Ruth’s got a higher count on the board than the one we sent upstairs. She was due off the scope an hour ago.',
    jobs: [
      job(
        'Check the count',
        'records',
        'One sheet was still in the typewriter. Division took the corrected figure.',
        'The noon figure went into the briefing. Nobody here will sign for it.',
      ),
      job(
        'Relieve the scope crew',
        'rest',
        'Ruth’s relief took the chair. The rest of the row got a turn away from the glass.',
        'The same crew’s still sitting there. Ruth asked me what hour this was.',
      ),
    ],
  },
  {
    title: 'Practice on the day watch',
    lead: 'The exercise is over. Jo wants her computer crew back. Ruth’s still sorting drill reports out of the watch book.',
    jobs: [
      job(
        'Send Jo her crew',
        'service',
        'Jo has her people back. They finished the standby work in one sitting.',
        'The exercise took the whole morning. Jo’s put the spare on tomorrow’s sheet.',
      ),
      job(
        'Pull the drill reports',
        'records',
        'Ruth found the last exercise sheet. You could just see the red stamp under the clip.',
        'A practice track made the afternoon summary. We owe Division a correction.',
      ),
    ],
  },
  {
    title: 'Three calls for one answer',
    lead: 'Three men on the colonel’s staff keep calling for the same figures. Mae wants one operator on it. The others need a break.',
    jobs: [
      job(
        'Staff the command line',
        'phones',
        'The colonel took the figures himself. His staff finally quit ringing us.',
        'The staff called back on two more lines. The next sector had to wait.',
      ),
      job(
        'Rotate the phone crew',
        'rest',
        'The relief took the headsets. Mae’s gone round to check on the new people.',
        'Mae’s still on. I heard her ask the colonel to hold for the colonel.',
      ),
    ],
  },
  {
    title: 'Saturday roster',
    lead: 'Jo has a weekend crew of two. One is due up here to cover breaks. She needs both for the second computer.',
    jobs: [
      job(
        'Fill the computer watch',
        'service',
        'Jo has two signatures in the computer book. Standby’s caught up.',
        'The computer room carried the job over. Jo left the book open at the page.',
      ),
      job(
        'Cover the console breaks',
        'rest',
        'Everybody got away from the scopes for a while. The evening watch starts fresh.',
        'Evening relief came in early. Half of them have already put in an extra hour.',
      ),
    ],
  },
  {
    title: 'Unsigned transfers',
    lead: 'A whole page of handoffs and no signature. The other center’s changing shifts too. Mae can still get their old chief.',
    jobs: [
      job(
        'Trace the entries',
        'records',
        'Evelyn found the signed original under the carbon. We can account for every entry.',
        'The page went back to Records. Each transfer needs a separate check.',
      ),
      job(
        'Reach the outgoing chief',
        'phones',
        'Mae caught him at the door. He read us his whole list before he left.',
        'We got his relief. He’ll have to call each desk in turn.',
      ),
    ],
  },
  {
    title: 'Division wants the picture',
    lead: '“Mae here. Division wants a count of the unknowns. I’ve got two operators on since noon. Who’s taking over?”',
    jobs: [
      job(
        'Send the unknown count',
        'phones',
        'Division read our figure back. They’ve got the Boston picture in front of them now.',
        'They started the briefing with a blank against Boston. Division’s holding a line for us.',
      ),
      job(
        'Relieve the early crew',
        'rest',
        'Mae read the two names off the relief sheet. Both operators got up at once.',
        'The noon crew’s still here. One of them took her headset off and sat there holding it.',
      ),
    ],
  },
  {
    title: 'Yesterday’s unknowns',
    lead: 'Ruth’s two copies of last night’s list disagree. Jo needs the relief crew downstairs before day shift goes off.',
    jobs: [
      job(
        'Check the overnight list',
        'records',
        'Ruth checked the pencil changes. Three entries can come off the open list.',
        'We passed both copies to the evening watch. They’ll have to go through it all again.',
      ),
      job(
        'Clear the standby work',
        'service',
        'Jo got the second machine signed off before the crew changed.',
        'Jo ran out of hands. The new shift’s got two watches’ worth of work on the spare.',
      ),
    ],
  },
  {
    title: 'Which report went upstairs?',
    lead: '“Bill speaking. Command just read me a track number we withdrew. Somebody’s still got the first report.”',
    jobs: [
      job(
        'Call the command post',
        'phones',
        'Bill got the duty officer. He asked for the correction twice, then read it back right.',
        'The command post called the other sectors looking for that track. Now they’re calling us.',
      ),
      job(
        'Replace the old copies',
        'records',
        'Ruth picked up the last bad copy off the briefing stand.',
        'An old sheet went out with the changes. We’ll have to account for every copy.',
      ),
    ],
  },
  {
    title: 'Holding the day shift',
    lead: 'The next crew’s here to give the scope operators a break. Jo wants to borrow them till the spare’s caught up.',
    jobs: [
      job(
        'Stagger the relief',
        'rest',
        'The last chair changed hands. Nobody had to sit back down for a second turn.',
        'Half the row stayed on. Their relief came in too late to give them a break.',
      ),
      job(
        'Double up on standby',
        'service',
        'The two crews had an hour together. The spare’s off the foreman’s list.',
        'The day crew left a full page of work. The evening crew’s starting at the top.',
      ),
    ],
  },
  {
    title: 'Two numbers for one track',
    lead: '“Evelyn. I copied that number twice myself. Give me another pair of eyes on the book. Somebody had better take my chair.”',
    jobs: [
      job(
        'Check for duplicates',
        'records',
        'The clerk found the double entry. The figures on the board and in the book agree.',
        'The duplicate went into the total. Division sent the whole column back.',
      ),
      job(
        'Bring in fresh operators',
        'rest',
        'Evelyn stood up as soon as her relief came in. The others followed, one at a time.',
        'Evelyn’s still on the glass. I’ve had to give her the same number three times.',
      ),
    ],
  },
  {
    title: 'The Saturday briefing',
    lead: '“It’s Bill. Division wants changes as they come in, right through the briefing. Jo’s hollering for help downstairs.”',
    jobs: [
      job(
        'Keep Division up to date',
        'phones',
        'Bill stayed on through the briefing. They took the last change just before the general spoke.',
        'The briefing ran ahead of us. Bill’s got two officers waiting for corrections.',
      ),
      job(
        'Back the computer crew',
        'service',
        'Jo called up herself. She’s got the spare caught up and a man to stay with it.',
        'The shop’s still behind. Jo can’t give the next watch a finish time.',
      ),
    ],
  },
  {
    title: 'Still on watch',
    lead: '“Ruth here. I need a name against each track we’re carrying over. Bill, get me the ones the next center’s taken.”',
    jobs: [
      job(
        'Sign for the open tracks',
        'records',
        'Ruth put a name beside every open entry. The next watch knows who has each one.',
        'The new chief inherited a page of open entries without a single signature.',
      ),
      job(
        'Confirm the final tally',
        'phones',
        'Bill read their list against ours. Both centers signed for the same tally.',
        'The other center’s still checking. We left the line open for the next watch.',
      ),
    ],
  },
]

// One item received per day, starting on 16 October 1962. Times on the
// game's Boston clock indicate receipt, not the timing of foreign events.
// Watch log items are fiction. The first public news of the crisis arrives
// with Kennedy's broadcast. Subsequent news items paraphrase public events.
const dispatch = (hour, source, title, text, pressure) => ({ hour, source, title, text, pressure })

export const dispatches = [
  dispatch(
    0,
    'Watch log',
    'Midnight relief',
    'Boston sector. Al, Jean and Frank have the night watch. The last shift left the air picture on the glass.',
    0,
  ),
  dispatch(
    9,
    'Watch log',
    'Extra copy for Division',
    'Ruth put a second carbon in the typewriter. Division wants a copy of each watch report from now on.',
    1,
  ),
  dispatch(
    7,
    'Watch log',
    'Day crew reporting early',
    'The new operators came in for exercise duty. Al counted heads twice before he signed the room over.',
    1,
  ),
  dispatch(
    8,
    'Watch log',
    'Full attendance',
    'The watch chief wants the weekend roster on his desk by noon. He asked which men could stay over.',
    1,
  ),
  dispatch(
    7,
    'Watch log',
    'A call before relief',
    'Division asked for the names of the chiefs on through Monday. Jean had to wake one to make sure.',
    2,
  ),
  dispatch(
    13,
    'Watch log',
    'Sunday afternoon',
    'Six officers from outside the sector sat in on the briefing. Bill had to take his notes standing up.',
    2,
  ),
  // https://microsites.jfklibrary.org/cmc/oct22/
  dispatch(
    19,
    'Network radio',
    'Kennedy addresses the nation',
    'President Kennedy says the Soviet Union has put missiles in Cuba. He calls for their removal and announces a naval quarantine.',
    4,
  ),
  // https://microsites.jfklibrary.org/cmc/oct23/
  dispatch(
    20,
    'News wire',
    'Support for the quarantine',
    'The Organization of American States has backed the quarantine. In Washington, President Kennedy has signed the proclamation.',
    4,
  ),
  // Proclamation 3504, effective at 14:00 GMT (10:00 in Boston).
  // https://archives.federalregister.gov/issue_slice/1962/10/25/10400-10403.pdf#page=2
  dispatch(
    10,
    'News wire',
    'Quarantine in effect',
    'The naval quarantine of Cuba took effect at ten this morning, Eastern Daylight Time.',
    5,
  ),
  // https://microsites.jfklibrary.org/cmc/oct25/
  dispatch(
    20,
    'Network radio',
    'Debate at the United Nations',
    'At the Security Council, Adlai Stevenson challenged Soviet delegate Valerian Zorin over Cuba and produced photographs.',
    4,
  ),
  // https://microsites.jfklibrary.org/cmc/oct26/
  // The decision to release this news is recorded in the October 26 minutes.
  // https://history.state.gov/historicaldocuments/frus1961-63v10-12mSupp/d417
  dispatch(
    16,
    'News wire',
    'Freighter cleared for Cuba',
    'A freighter under Soviet charter has resumed its voyage to Cuba. A U.S. search found no prohibited cargo.',
    4,
  ),
  // https://history.state.gov/historicaldocuments/frus1961-63v10-12mSupp/d435
  dispatch(
    12,
    'News wire',
    'Moscow brings up Turkey',
    'Premier Khrushchev has publicly linked a settlement in Cuba to the withdrawal of American missiles from Turkey.',
    5,
  ),
  // https://microsites.jfklibrary.org/cmc/oct28/
  dispatch(
    10,
    'Radio Moscow',
    'Moscow accepts a settlement',
    'Khrushchev says the Soviet Union will remove its missiles from Cuba in exchange for an American pledge against invasion.',
    1,
  ),
]
