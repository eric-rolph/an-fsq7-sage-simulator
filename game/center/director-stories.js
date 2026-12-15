// Fictional work on the floor, in calendar order from October 16. Returning
// characters can ask for help again whichever way the earlier assignment went.
const job = (title, desk, win, loss) => ({ title, desk, win, loss })

export const stories = [
  {
    title: 'The missing glove',
    lead: 'The boy on Captain Ames’s flight wants his ball glove. Frank needs help with the standby computer.',
    jobs: [
      job(
        'Ring the baggage rooms',
        'phones',
        'Jean found the glove. The ambulance driver took it up to the ward.',
        'The last porter went home. The boy kept asking for his glove.',
      ),
      job(
        'Service the spare',
        'service',
        'Frank signed off the standby computer and let the shop crew go.',
        'Frank left an unfinished service card on the relief chief’s chair.',
      ),
    ],
  },
  {
    title: 'No relief at the desk',
    lead: 'Airline amendments are piling up at Identification. The incoming clerks are stranded at the depot.',
    jobs: [
      job(
        'Clear the amendments',
        'records',
        'Ada put names to the last of the unclaimed passenger flights.',
        'The chief had to brief Division with a tray of names still unchecked.',
      ),
      job(
        'Bring in the ID crew',
        'rest',
        'Lou borrowed a coach. Fresh clerks took over the filing desks.',
        'Lou came back in a cab with as many clerks as he could squeeze in.',
      ),
    ],
  },
  {
    title: 'The carbon slipped',
    lead: 'The printer is out in the computer room. Pete needs a supervisor. Ada has flight names on the wrong rows.',
    jobs: [
      job(
        'Pair Pete with a fitter',
        'service',
        'Pete brought up a clean printout with the fitter’s initials on it.',
        'The printer stayed idle. Pete carried handwritten lists upstairs.',
      ),
      job(
        'Rebuild the flight list',
        'records',
        'Ada matched the carbons. The air mail crew lost its charter label.',
        'The airline disputed every name below the crease in the paper.',
      ),
    ],
  },
  {
    title: 'A missing charter',
    lead: 'A paper says a charter is overdue. Families have tied up Liaison. The operator has lost her voice.',
    jobs: [
      job(
        'Staff a public line',
        'phones',
        'Mrs. Cole got word of the delay. The airline finally got through.',
        'Mrs. Cole kept ringing. Liaison missed the dispatcher’s call.',
      ),
      job(
        'Relieve the operator',
        'rest',
        'A relief operator took the headset. Nell brought hot tea.',
        'The chief had to sit beside her and repeat every word aloud.',
      ),
    ],
  },
  {
    title: 'Saturday on standby',
    lead: 'The shop has a full cart of service tickets. The operators have missed their meal break again.',
    jobs: [
      job(
        'Call in the bench crew',
        'service',
        'Pete wheeled the cart out. The foreman signed the standby book.',
        'The foreman came upstairs to explain the delay to the director.',
      ),
      job(
        'Rotate the console crew',
        'rest',
        'Nell kept the grill open until the last operator had eaten.',
        'The tired crew handed over a shift log full of crossed-out names.',
      ),
    ],
  },
  {
    title: 'A Sunday visitor',
    lead: 'A father wants to visit the boy from the Mercy flight. His name is missing from the hospital list.',
    jobs: [
      job(
        'Find the family entry',
        'records',
        'Ada found his surname under the boy’s middle name in the register.',
        'The hospital clerk had to send for the family papers all over again.',
      ),
      job(
        'Put him through',
        'phones',
        'The boy asked his father if he’d heard the end of the Series.',
        'His father spent his change on the pay phone without reaching the ward.',
      ),
    ],
  },
  {
    title: 'After the broadcast',
    lead: 'Families crowd the gate. The people at the phones want to call home too.',
    jobs: [
      job(
        'Open a family line',
        'phones',
        'Mae read out the names. A man at the gate waved as he heard his own.',
        'The chaplain filled the back of an envelope with unanswered numbers.',
      ),
      job(
        'Give operators a break',
        'rest',
        'Mae got through to her boy. He wanted to know if school was open.',
        'Mae folded up the number she’d written out and went back to work.',
      ),
    ],
  },
  {
    title: 'Still on the board',
    lead: 'The airline says its flights have landed. Our desks still show them aloft. Ada wants the arrival slips.',
    jobs: [
      job(
        'Audit the arrivals',
        'records',
        'Ada found the missing arrivals filed under yesterday’s date.',
        'The chief inherited a list of flights the airline says are home.',
      ),
      job(
        'Check the display room',
        'service',
        'Pete got the spare console back. The clerk could clear old listings.',
        'Operators queued at the working console with their corrections.',
      ),
    ],
  },
  {
    title: 'Passengers waiting',
    lead: 'The airline office is swamped. Parents at the gate are asking after a charter.',
    jobs: [
      job(
        'Take the airline calls',
        'phones',
        'The ticket clerk got through to the gate. The parents heard his voice.',
        'A rumor of a cancellation emptied the waiting room into the street.',
      ),
      job(
        'Reconcile the bookings',
        'records',
        'Ada found the missing children on the school party’s separate sheet.',
        'The teacher had to unpack the attendance book and start again.',
      ),
    ],
  },
  {
    title: 'The last seat',
    lead: 'Our computer specialist is on standby for a full flight. Pete needs a senior hand to cover the bench.',
    jobs: [
      job(
        'Secure a seat aboard',
        'rest',
        'The airline found a seat. Lou met the specialist at the steps.',
        'Lou got the bad news at the field. Our specialist was still waiting.',
      ),
      job(
        'Reassign a foreman',
        'service',
        'A foreman from the next watch took the bench beside Pete.',
        'Pete had to put back every job that needed a senior signature.',
      ),
    ],
  },
  {
    title: 'Whose flight is it?',
    lead: 'The next center disputes a stack of handovers. Ada caught a clerk copying the same entry over and over.',
    jobs: [
      job(
        'Reconcile the logs',
        'records',
        'Ada found the missing signatures. The next chief accepted the list.',
        'The next chief sent the bundle back with a question on every page.',
      ),
      job(
        'Replace the tired clerks',
        'rest',
        'The relief spotted a duplicate while Nell walked the clerk out.',
        'The same flight went into the log again under a different name.',
      ),
    ],
  },
  {
    title: 'The Moscow bulletin',
    lead: 'The press wants a comment. The computer foreman is due off after overtime.',
    jobs: [
      job(
        'Handle press calls',
        'phones',
        'The editor took the official statement and freed the line for families.',
        'A reporter kept calling back. Mrs. Cole gave up trying to get through.',
      ),
      job(
        'Back the shop foreman',
        'service',
        'Pete took the standby roster. The foreman finally put his hat on.',
        'The foreman rang home to say he was staying on again.',
      ),
    ],
  },
  {
    title: 'Word of a settlement',
    lead: 'The next director wants the open files. The children’s ward is calling.',
    jobs: [
      job(
        'Prepare the handover',
        'records',
        'Ada tied the open files in red string and signed the cover sheet.',
        'The incoming clerk had to piece the story together from loose carbons.',
      ),
      job(
        'Connect the ward',
        'phones',
        'The boy from the Mercy flight asked if Captain Ames could play catch.',
        'A nurse took down a message for Ames. The boy had fallen asleep.',
      ),
    ],
  },
]
