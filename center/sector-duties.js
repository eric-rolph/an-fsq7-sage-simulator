// The Boston watch and its conversations are fictional. Each pair is in
// deadline-table order. The game can resolve either job first, including
// after relief, so each entry in the log must stand on its own.
const job = (title, desk, win, loss) => ({ title, desk, win, loss })

export const duties = [
  {
    title: 'Who has 47?',
    lead: 'Jean can see Air Force 261 in two sectors. She needs someone at the other end to take it. Downstairs, Frank has one man on the standby computer.',
    jobs: [
      job(
        'Get a receipt for 47',
        'phones',
        'Jean heard the other center read back 47. They have the watch.',
        'Both sectors counted 47. Jean had to call the other center back.',
      ),
      job(
        'Check the standby computer',
        'service',
        'Frank finished the standby checks. He sent the second man back upstairs.',
        'Frank left the standby checks open for the next crew.',
      ),
    ],
  },
  {
    title: 'An extra diamond',
    lead: 'Ruth counted the unknowns twice. Division still has a different figure. Her relief is standing behind her chair.',
    jobs: [
      job(
        'Reconcile the unknowns',
        'records',
        'Bill found the time of the last transfer. Division and Boston counted at different minutes.',
        'Division started the briefing with two different counts of unknown aircraft.',
      ),
      job(
        'Relieve the scope crew',
        'rest',
        'Ruth gave her relief the track numbers and got out of the chair.',
        'Ruth stayed through the briefing. Her replacement was still covering another desk.',
      ),
    ],
  },
  {
    title: 'The exercise ends',
    lead: 'There are still practice tracks on the glass. Ruth needs them accounted for. Jo wants the maintenance crew back downstairs.',
    jobs: [
      job(
        'Return Jo’s crew',
        'service',
        'Jo got the maintenance crew back in time to finish the standby checks.',
        'The test ran over. Jo carried the unfinished checks into the evening shift.',
      ),
      job(
        'Separate the drill plots',
        'records',
        'Ruth found the last exercise entry on the back of the duty sheet.',
        'An exercise track appeared in the count of real aircraft. Division sent the count back.',
      ),
    ],
  },
  {
    title: 'Two names for one flight',
    lead: 'A base amended its departures after the day crew went home. Mae needs the old list checked before an American flight comes up as an unknown.',
    jobs: [
      job(
        'Verify the departures',
        'phones',
        'The base read back the changes. Mae circled the names that were still good.',
        'The base was still going through the list when Division asked about a missing flight.',
      ),
      job(
        'Rotate the headsets',
        'rest',
        'Evelyn read the last entry back to Mae and took her place.',
        'Mae had to finish two lists herself. The relief operator arrived with a third.',
      ),
    ],
  },
  {
    title: 'The Saturday patrol',
    lead: 'Two aircraft have picked up names that belong to other flights. The weekend crew can cover breaks on the scopes or help Jo check the standby.',
    jobs: [
      job(
        'Test the standby',
        'service',
        'Jo signed the standby log and released the weekend crew.',
        'Jo left the console checks unfinished. The evening watch has to run them again.',
      ),
      job(
        'Rotate surveillance',
        'rest',
        'Ruth made each incoming operator point to the last aircraft in the handover before sitting down.',
        'Half the row had to stay. The relief crew was still on the first handover.',
      ),
    ],
  },
  {
    title: 'The unsigned handoff',
    lead: 'A neighboring center offered to take over a group of flights. Its new chief can’t say which ones his crew took. The old chief is walking out.',
    jobs: [
      job(
        'Find the signed copy',
        'records',
        'Evelyn found the names on the reverse of the transfer sheet.',
        'The sheet came back unsigned. Records had to trace each transfer separately.',
      ),
      job(
        'Reach the outgoing chief',
        'phones',
        'Mae caught him at the door. He remembered the order the flights came over.',
        'The old chief had gone. His relief had to ask each operator in turn.',
      ),
    ],
  },
  {
    title: 'The broadcast',
    lead: 'Kennedy is still speaking. Division wants every unknown over New England. Two of Mae’s operators have been at their consoles since noon.',
    jobs: [
      job(
        'Report new unknowns',
        'phones',
        'Mae heard Division repeat the last number before the briefing began.',
        'The briefing began with a blank against Boston. Division held a line open for the count.',
      ),
      job(
        'Relieve the noon crew',
        'rest',
        'The two operators handed over their tracks and went downstairs to hear the rest of the news.',
        'The noon crew stayed. One operator put her headset down and sat there holding the cord.',
      ),
    ],
  },
  {
    title: 'Different departure fields',
    lead: 'Some of our fighters have moved to other fields. Ruth’s flight plans still list the old bases. Jo has a separate stack of work on the standby.',
    jobs: [
      job(
        'Match the new fields',
        'records',
        'Ruth matched the amended names to the new departure fields.',
        'Ruth handed the evening crew two sets of departure sheets. Both carried the same date.',
      ),
      job(
        'Catch up on standby',
        'service',
        'Jo finished the standby checks before her crew went off duty.',
        'Jo had to stop halfway through the checks to brief the next crew.',
      ),
    ],
  },
  {
    title: 'One flight comes back',
    lead: 'The next sector just withdrew a receipt. Bill has to tell Division who is watching the flight. Ruth needs to find every copy of the old list.',
    jobs: [
      job(
        'Notify Division',
        'phones',
        'Bill got the duty officer to read the change back. Boston has the flight.',
        'Division called the other sectors looking for an aircraft still on Boston’s screen.',
      ),
      job(
        'Replace the old list',
        'records',
        'Ruth pulled the last bad copy off the briefing stand.',
        'An old list went to the briefing. Records had to trace the copies.',
      ),
    ],
  },
  {
    title: 'A break in the clouds',
    lead: 'A pilot can lose sight of an aircraft in seconds. The next controller needs its history. Relief is here, but Jo needs the same people on standby.',
    jobs: [
      job(
        'Overlap the two watches',
        'rest',
        'Each incoming operator saw the track history before the previous operator left.',
        'Several operators had to stay for a second turn at the scopes.',
      ),
      job(
        'Finish the standby checks',
        'service',
        'Jo had both crews together long enough to finish the checks.',
        'The evening shift inherited a page of unfinished checks on the standby.',
      ),
    ],
  },
  {
    title: 'It happened again',
    lead: 'Evelyn found two flight names in use twice. She’s marked them the way Jean did on the first night. She wants somebody else to look.',
    jobs: [
      job(
        'Trace both duplicates',
        'records',
        'Evelyn found the original names in the signed flight plans. Records struck the duplicates.',
        'Division asked which aircraft the names belonged to. The room had two answers.',
      ),
      job(
        'Put fresh eyes on the glass',
        'rest',
        'Mae sat down beside Evelyn and read the numbers back one at a time.',
        'Evelyn stayed on the glass. Mae had to repeat one number three times.',
      ),
    ],
  },
  {
    title: 'Keep the picture live',
    lead: 'Division wants every change as it happens. Bill needs a second operator. Jo needs one too, in case the other computer has to carry the sector.',
    jobs: [
      job(
        'Keep Division current',
        'phones',
        'Bill got the last change into the briefing before the general spoke.',
        'The briefing ran ahead of the picture. Two officers waited for corrections.',
      ),
      job(
        'Back the computer crew',
        'service',
        'Jo finished the standby checks and kept a technician at the machine.',
        'Jo had to leave the checks to the next crew. Bill kept the old list beside the scope.',
      ),
    ],
  },
  {
    title: 'Who keeps the watch?',
    lead: 'One of the next sector’s receipts has been withdrawn. Ruth needs a name beside every track Boston keeps. Bill is checking the ones going out.',
    jobs: [
      job(
        'Assign the open tracks',
        'records',
        'Ruth wrote an operator’s name beside each track still in Boston’s care.',
        'Ruth passed the next chief a list with empty spaces beside several tracks.',
      ),
      job(
        'Confirm the transfers',
        'phones',
        'Bill and the neighboring chief read the outgoing tracks back in the same order.',
        'Bill left the circuit open. The other center was still checking the transfers.',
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
    'Jean is taking the handover. Two radar sites show the same aircraft. Al has the flight plans.',
    0,
  ),
  dispatch(
    9,
    'Watch log',
    'Extra copy for Division',
    'Division wants a separate list of every unknown we keep across a shift change. Ruth put another carbon in the typewriter.',
    1,
  ),
  dispatch(
    7,
    'Watch log',
    'Day crew reporting early',
    'Al brought the new operators in for practice. Each has to take a track from the night watch and follow it to the sector boundary.',
    1,
  ),
  dispatch(
    8,
    'Watch log',
    'Full attendance',
    'The chief wants names for the weekend roster. Bill asked how many extra patrols to expect. The chief asked for the names again.',
    1,
  ),
  dispatch(
    7,
    'Watch log',
    'A call before relief',
    'Jean checked the weekend relief sheet. One patrol has to come home before its replacement is due.',
    2,
  ),
  dispatch(
    13,
    'Watch log',
    'Sunday afternoon',
    'Six visiting officers stood behind the consoles during the briefing. One wanted to know how long a flight could go unclaimed.',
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
