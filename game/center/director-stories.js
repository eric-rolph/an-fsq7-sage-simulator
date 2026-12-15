// Fictional work on the floor, in calendar order from October 16. Returning
// characters can ask for help again whichever way the earlier assignment went.
const job = (title, desk, win, loss) => ({ title, desk, win, loss })

export const stories = [
  {
    title: 'The missing glove',
    lead: 'Have Jean check on that glove for the boy in the hospital. Frank needs help on the standby computer.',
    jobs: [
      job(
        'Ring the baggage rooms',
        'phones',
        'Jean found the glove. The driver’s taking it up to the ward.',
        'Baggage closed before we got through. Still looking for the glove.',
      ),
      job(
        'Service the spare',
        'service',
        'Frank says the standby job’s done. I let the shop crew go.',
        'Frank’s still got that job open. I left the card for his relief.',
      ),
    ],
  },
  {
    title: 'No relief at the desk',
    lead: 'Can Lou bring that crew in from the depot? I need somebody on the airline changes right now.',
    jobs: [
      job(
        'Clear the amendments',
        'records',
        'Ada’s through the stack. We’ve got names for all those flights.',
        'We had to send the list up to Division with names still to check.',
      ),
      job(
        'Bring in the ID crew',
        'rest',
        'Lou got them here. The regular crew’s off the desk.',
        'Lou could only get a cab. We’re still short at ID.',
      ),
    ],
  },
  {
    title: 'The carbon slipped',
    lead: 'Every name’s a line too low on Ada’s copy. I need somebody down there with Pete on that printer.',
    jobs: [
      job(
        'Pair Pete with a fitter',
        'service',
        'Printer’s back. Pete just brought up a good copy.',
        'Printer’s still out. Pete brought up a handwritten list.',
      ),
      job(
        'Rebuild the flight list',
        'records',
        'Ada matched up the copies. That charter was the mail flight.',
        'The airline won’t take our list. Everything below the fold is off.',
      ),
    ],
  },
  {
    title: 'A missing charter',
    lead: 'Families are calling about that overdue charter. Can we get Mae off the phone for a while?',
    jobs: [
      job(
        'Staff a public line',
        'phones',
        'We got word to Mrs. Cole. The dispatcher’s on with Liaison now.',
        'We missed the dispatcher while Mrs. Cole was calling back.',
      ),
      job(
        'Relieve the operator',
        'rest',
        'Evelyn got somebody to cover for Mae. Nell brought her some tea.',
        'Mae’s back on the phone. I can barely hear her.',
      ),
    ],
  },
  {
    title: 'Saturday on standby',
    lead: 'Can I get the operators out for lunch? The shop wants the bench crew in on those service jobs.',
    jobs: [
      job(
        'Call in the bench crew',
        'service',
        'Pete’s got the cart put away. The foreman signed off on the work.',
        'The foreman’s coming up. He says the shop’s still behind.',
      ),
      job(
        'Rotate the console crew',
        'rest',
        'Nell kept the grill open. Everybody on the floor got a break.',
        'The crew worked through lunch. We’re still checking their entries.',
      ),
    ],
  },
  {
    title: 'A Sunday visitor',
    lead: 'That boy on the Mercy flight, his dad’s downstairs at the hospital. Can we check the visitors’ list?',
    jobs: [
      job(
        'Find the family entry',
        'records',
        'Ada found the entry. They’d filed it under the boy’s middle name.',
        'The hospital wants the family to send the papers over again.',
      ),
      job(
        'Put him through',
        'phones',
        'Got his dad through. They’re talking baseball.',
        'The hospital operator couldn’t get the ward. His dad’s still waiting.',
      ),
    ],
  },
  {
    title: 'After the broadcast',
    lead: 'Who’s taking the calls from the gate? I’ve got people up here who’d like to call home, too.',
    jobs: [
      job(
        'Open a family line',
        'phones',
        'Mae got the names out to the gate. They’re taking messages now.',
        'The chaplain’s got a list of families we haven’t called back.',
      ),
      job(
        'Give operators a break',
        'rest',
        'Mae got her boy. He asked if he had school tomorrow.',
        'Mae tried her boy again. No answer. She’s back on the board.',
      ),
    ],
  },
  {
    title: 'Still on the board',
    lead: 'The airline says those flights are in. Get Ada to check the slips. I need the spare console back.',
    jobs: [
      job(
        'Audit the arrivals',
        'records',
        'Ada found the other slip in yesterday’s file. Both flights are in.',
        'We’re still short an arrival slip. I left it open for the next shift.',
      ),
      job(
        'Check the display room',
        'service',
        'Pete’s got the spare console back. We’re clearing the old entries.',
        'The clerks are still waiting for a console to put the changes in.',
      ),
    ],
  },
  {
    title: 'Passengers waiting',
    lead: 'The airline can’t take any more calls. Can we find out if that woman’s little girl got aboard?',
    jobs: [
      job(
        'Take the airline calls',
        'phones',
        'The ticket clerk’s talking to the girl’s mother now.',
        'Somebody said the flight was canceled. The parents are still waiting.',
      ),
      job(
        'Reconcile the bookings',
        'records',
        'Ada found the girl’s name on the list from the school.',
        'The teacher’s checking the names against her attendance book.',
      ),
    ],
  },
  {
    title: 'The last seat',
    lead: 'The man from IBM’s still at the airport. Who’s going to spell Pete?',
    jobs: [
      job(
        'Secure a seat aboard',
        'rest',
        'He got on the flight. Lou’s gone to pick him up.',
        'Lou just called from the field. Our man didn’t get on.',
      ),
      job(
        'Reassign a foreman',
        'service',
        'The foreman’s taking over. Pete can make his class tonight.',
        'Pete called the school. He’ll miss class again.',
      ),
    ],
  },
  {
    title: 'Whose flight is it?',
    lead: 'The next center’s questioning those handoffs. Ada says her clerk put the same flight down again.',
    jobs: [
      job(
        'Reconcile the logs',
        'records',
        'Ada found the signatures. The other chief’s taken the list.',
        'They sent the whole list back. They want each page checked.',
      ),
      job(
        'Replace the tired clerks',
        'rest',
        'The relief caught that duplicate. Nell’s getting the clerk some food.',
        'Same flight’s in there again under a different name.',
      ),
    ],
  },
  {
    title: 'The Moscow bulletin',
    lead: 'I need somebody on those press calls and a man to relieve the foreman. He’s already on overtime.',
    jobs: [
      job(
        'Handle press calls',
        'phones',
        'The editor’s got the statement. We can take family calls again.',
        'The paper kept calling back. Mrs. Cole couldn’t get through.',
      ),
      job(
        'Back the shop foreman',
        'service',
        'Pete’s taken over on standby. The foreman’s gone home.',
        'The foreman just called home. He’s staying on.',
      ),
    ],
  },
  {
    title: 'Word of a settlement',
    lead: 'The next director wants the open files. Can you get Captain Ames for the children’s ward?',
    jobs: [
      job(
        'Prepare the handover',
        'records',
        'Ada signed the sheet. The files are ready for the next watch.',
        'We handed over loose copies. The new clerk’s sorting them out.',
      ),
      job(
        'Connect the ward',
        'phones',
        'That boy wants to know if Captain Ames can come by and play catch.',
        'The boy was asleep by then. The nurse left word for Captain Ames.',
      ),
    ],
  },
]
