// Fictional calls heard from the watch floor. The two voices can describe
// different flights. What counts is the evidence for the mark under the pen.
const pilots = [
  'Grant',
  'Reese',
  'Ward',
  'Ortega',
  'Ames',
  'Parks',
  'Pike',
  'Roy',
  'Greene',
  'Bell',
  'Vega',
  'Lane',
  'Ford',
  'Doyle',
  'Walsh',
  'Liu',
  'Bass',
  'Love',
  'Cruz',
  'Stern',
  'Starr',
  'Webb',
  'Lowe',
  'Cole',
  'Jordan',
  'Kahn',
  'Brooks',
  'Nash',
  'Bishop',
  'Rao',
  'Rose',
]

const records = [
  [
    'MATS',
    [
      'Check the family charter for me. They moved the children to another flight.',
      'I’ve got the old list for the children’s party. Pull the amendment, will you?',
    ],
    '“I’m meeting six children off that charter. They didn’t give me a flight number.”',
    'Found the change under dependents. Captain {pilot} signed for six children on {flight}.',
    'The escort asked for a second car. Two of the children are infants.',
    'I checked both lists. The children are still waiting for a crew. No entry fits this flight.',
    'I left the flight open and sent the escort a copy of the delay notice.',
  ],
  [
    'Courier',
    [
      'The embassy says a courier left this morning. Try the book under his name.',
      'I have a receipt here for an embassy pouch. Check the courier’s travel order.',
    ],
    '“He signed for the pouch at nine. I couldn’t tell you how he went.”',
    'I have his ticket stub with the travel order. The courier signed aboard {flight}.',
    'The embassy clerk read the number back and asked me to hold for his boss.',
    'His air ticket was turned in for a rail ticket. I went over the rest of the book. No match.',
    'Embassy withdrew its claim. I kept the receipt with the inquiry.',
  ],
  [
    'Eastern',
    [
      'The Army band took a whole cabin. Check the airline’s copy for me.',
      'The bandmaster gave me a charter number. See how the airline filed it.',
    ],
    '“I sold him thirty seats in one block. The ticket office handles the actual booking.”',
    'I pulled the airline copy. All thirty seats on {flight} went to the Army band.',
    'The airline wants a separate receipt for the instruments.',
    'The band went out yesterday. I checked today’s bookings twice. Nothing for this one.',
    'I put yesterday’s slip back in the file. Still need a name for this flight.',
  ],
  [
    'Survey',
    [
      'See if the map company sent a crew out. I have a job number here.',
      'The survey office gave me two dates for this job. Check the signed copy.',
    ],
    '“They picked up the cameras Friday. We let them keep the equipment all week.”',
    'Job number checks. I have Captain {pilot}’s signature on the crew list for {flight}.',
    'The survey office corrected the date on its copy.',
    'The company called the job off. All its crews are in. I can’t match this to any other filing.',
    'The clerk is sending over the cancellation. I left the name blank.',
  ],
  [
    'State',
    [
      'The governor went by train. Check whether the press kept his charter.',
      'The state office struck the governor’s name off my list. Pull the revision.',
    ],
    '“His car took him to the station. I was supposed to pick up the reporters later.”',
    'I have the revised list here. Eleven reporters on {flight}. Only the governor came off.',
    'The press secretary called back to make sure we had eleven.',
    'They canceled the charter and hired a bus. No other trip on file covers this one.',
    'The state office confirmed the cancellation in writing. Still unidentified.',
  ],
  [
    'Reserve',
    [
      'The clinic expects three dentists from the Reserve. Check today’s roster.',
      'I have a request for a car for three dental officers. Check their orders.',
    ],
    '“They told me to open up the clinic early. I’ve been here since seven.”',
    'Three dental officers on {flight}. I checked the date with Captain {pilot}’s orders.',
    'I gave the clinic the names. They had only two appointments down.',
    'Those orders expired last week. I checked the current roster and the other lists. No match.',
    'I asked the clerk to date the next copy. This flight stays on the list without a name.',
  ],
  [
    'Mercury',
    [
      'They say a man from the space program is aboard. Check the college list.',
      'The news desk called about a professor. See if he picked up his ticket.',
    ],
    '“My editor sent me out to get a picture of him. All I have is the time.”',
    'He booked through the university. I have the gate copy, {flight}, one seat used.',
    'I referred the photographer to the university office.',
    'The professor turned his ticket in. I’ve checked the whole passenger file. No match for this flight.',
    'The editor wanted a name for the afternoon edition. I couldn’t give him one.',
  ],
  [
    'Ferry',
    [
      'Check a delivery for the factory. My copy’s missing the pilot’s name.',
      'The factory called about a new plane. See who signed it out this morning.',
    ],
    '“The customer paid the balance yesterday. I’d have to get the shop to tell you when it left.”',
    'I have the original. Captain {pilot} signed the plane out as {flight}.',
    'The factory clerk is making a fresh carbon for the customer.',
    'The plane’s still in the paint shop. I checked every delivery slip. None fits.',
    'I put a hold on the delivery entry. Our flight is still unidentified.',
  ],
  [
    'Coastal',
    [
      'The aquarium’s expecting a seal. Check the air freight bill for me.',
      'The keeper gave me a shipping date for that seal. Try the freight office.',
    ],
    '“They sent me down here with the truck. I’ve got a crate and a pickup slip, no number.”',
    'One live seal on {flight}. I checked the keeper’s receipt against the freight bill.',
    'The freight agent asked the driver to come around to the side door.',
    'The aquarium sent the seal by truck. I ran through the other bills. Nothing fits this flight.',
    'I crossed off the aquarium. The freight office had no further word.',
  ],
  [
    'Guard',
    [
      'The paymaster says the Guard’s bringing the money today. Check the orders.',
      'See if the Guard put a pay clerk on this one. I have his name here.',
    ],
    '“The pay clerk left with two bags. I took him as far as the bus stop.”',
    'I found the pay detail on {flight}. Captain {pilot} signed for both bags.',
    'The pay office asked me to repeat the last digit.',
    'The pay clerk went by train. I accounted for every Guard flight. No one else has a match.',
    'The pay office took its name off the inquiry. I kept the original time.',
  ],
  [
    'Air Mail',
    [
      'The post office is trying out the Christmas schedule. Check the date on it.',
      'I’ve got a test shipment of parcel post here. Pull the postmaster’s order.',
    ],
    '“We made up six sacks for the trial. I went off duty before they picked them up.”',
    'It’s a trial run all right. I have a receipt for six sacks on {flight}.',
    'The postmaster wants the time entered on both copies.',
    'The trial is in December. I checked the regular mail runs too. This one’s unaccounted for.',
    'I marked the trial date in full and left the flight open.',
  ],
]

// Here an actual voice settles the question. The paperwork describes only
// what was intended before the crew left the ground.
const phones = [
  [
    'Island Air',
    [
      'I lost the woman who called from the plane. Get her back, please.',
      'A student nurse is speaking for the pilot. Put her through to me.',
    ],
    'I have a student nurse on the passenger list. No message from the captain on my copy.',
    [
      'help',
      '“I can’t wake the pilot up. Please get somebody to help me. I’m up here alone with him.”',
      'The operator stayed on with the nurse. A second line went to the field.',
    ],
    [
      'known',
      '“Yes, this is {flight}. Captain {pilot} asked me to give you the names. We’re all right.”',
      'She spelled the last name twice for the clerk.',
    ],
  ],
  [
    'Hospital',
    [
      'The doctor on the hospital plane tried twice. Give him this line.',
      'I missed part of the doctor’s call. Get the hospital plane back for me.',
    ],
    'I have an order for two cots. The space for patients’ names was left blank.',
    [
      'help',
      '“We’ve lost the heat back here. I’ve got a very small baby. I need a warm ambulance right away.”',
      'The hospital is sending a nurse with the ambulance.',
    ],
    [
      'handoff',
      'The doctor reports empty cots. The next chief came on and said, “We’ve taken the flight over here.”',
      'I entered the other chief’s initials on the hospital slip.',
    ],
  ],
  [
    'Navy Mail',
    [
      'The mail pilot asked for Bill at the hangar. See if Bill’s still on.',
      'Bill has the mail crew on the hangar phone. Let me hear the pilot.',
    ],
    'I show two men on the mail run. Neither one left a message for Bill here.',
    [
      'help',
      '“Bill, get the fire trucks out for us. There’s smoke coming up through the floor.”',
      'Bill called back to say the fire crew was on the way.',
    ],
    [
      'known',
      '“This is {flight}. We’re fine. Bill, I picked up your pouch by mistake. I’ll bring it back.”',
      'Bill asked the mail clerk to keep the pouch for him.',
    ],
  ],
  [
    'Club',
    [
      'Two brothers are overdue at the flying club. Try the club office again.',
      'A mother’s looking for her two boys. Put me through to the flying club.',
    ],
    'I found both names in the lesson book. The instructor didn’t sign the page.',
    [
      'help',
      '“We just heard from the boys. They’re going down in the water. Get a boat out there, please.”',
      'The club secretary stayed by the phone for word from the boat.',
    ],
    [
      'unknown',
      '“Both boys are here. The plane never left the hangar.” I tried the other clubs. Nobody claims this flight.',
      'Their mother has been notified. I still have no name for the flight.',
    ],
  ],
  [
    'Staff',
    [
      'West called about a staff plane on both our sheets. Get their chief.',
      'I have two entries for the staff trip. Check with the west watch.',
    ],
    'I’ve got two copies of the order, one for each center. Neither has been initialed.',
    [
      'handoff',
      '“West here. Yes, we’ve taken over the staff flight. I have it on my sheet now.”',
      'West read back the time. I struck the duplicate entry.',
    ],
    [
      'unknown',
      '“Our staff plane got back hours ago. I’ve checked around for you. Nobody can place this one.”',
      'West is sending the arrival slip. I left the inquiry open for the next watch.',
    ],
  ],
  [
    'Press',
    [
      'One of the reporters on the charter wants to talk to us. Put him on.',
      'I could barely hear that man on the press charter. Get him back, please.',
    ],
    'The press pool paid for twelve seats. I have one bill for the lot and no list of names.',
    [
      'known',
      '“That’s right, {flight}. Captain {pilot} just checked it for me. Can you hear me better now?”',
      'The reporter asked us to pass the number to his city desk.',
    ],
    [
      'help',
      '“The man next to me just passed out. The captain says have a doctor and a stretcher meet us.”',
      'A photographer stayed with the man while the reporter gave us his name.',
    ],
  ],
  [
    'College',
    [
      'Two colleges put in for the same charter. Try the dean’s office.',
      'I’ve got two teams down for one plane. See if the dean’s still there.',
    ],
    'I found a deposit from each school. The agent hasn’t sent me the final count.',
    [
      'known',
      '“Yes, our team’s on {flight}. We let the other school have the six seats we didn’t use.”',
      'The dean corrected the count to include an assistant coach.',
    ],
    [
      'unknown',
      '“We all took the train. Both teams.” The agent confirmed the cancellation. No other claim checks out.',
      'The ticket office is returning both deposits. Our flight remains unidentified.',
    ],
  ],
  [
    'Relief',
    [
      'A Red Cross worker called the next center. Let me hear what she said.',
      'The chief at the next center heard from the relief party. Put him through.',
    ],
    'I have a freight slip for blankets. Somebody crossed out the delivery address.',
    [
      'handoff',
      '“We checked with the woman from the Red Cross. We’ve taken over the relief flight.”',
      'The other center asked us to forward the freight slip.',
    ],
    [
      'help',
      '“She says a crate shifted and caught a man’s leg. They need an ambulance at the field.”',
      'The volunteer called again with the injured man’s full name.',
    ],
  ],
  [
    'Leave',
    [
      'A sergeant’s calling collect about a leave party. Go ahead and accept it.',
      'Get that sergeant back for me. I missed the end of his roll call.',
    ],
    'My list has twenty-seven men due back. I haven’t received the boarding count.',
    [
      'known',
      '“I checked them aboard {flight} myself. Twenty-six men and me. That makes twenty-seven.”',
      'The sergeant wanted to know if the bus would wait.',
    ],
    [
      'handoff',
      'The sergeant put the next chief on. “I’ve taken over that flight. The leave party’s with us now.”',
      'The other chief took down the sergeant’s number in case the count changed.',
    ],
  ],
  [
    'Union',
    [
      'Two agents billed the union for the same trip. Try the hall for me.',
      'The shop steward kept his receipt. See if he’ll read it to us.',
    ],
    'I have two requests for fifteen machinists. Both agents used the same purchase order.',
    [
      'unknown',
      '“We canceled one and the men are still boarding the other.” I checked the rest. No match.',
      'The union secretary wants copies of both bills. I left this flight open.',
    ],
    [
      'known',
      '“Wait a minute, I’ve got it here. Fifteen fares on {flight}. Yes, all fifteen went.”',
      'The steward asked which agent sent the second bill.',
    ],
  ],
  [
    'Patrol',
    [
      'The fisheries pilot broke off in the middle of a call. Get him back.',
      'I lost the last few words from the fish count crew. Try them again.',
    ],
    'I show a pilot and two observers assigned to the count. That’s all I have here.',
    [
      'help',
      '“One of my men’s hurt pretty bad. Will you have an ambulance meet us, please?”',
      'The ambulance driver asked how many men were hurt. I told him one.',
    ],
    [
      'handoff',
      'The pilot says all three are fine. The coast chief confirmed, “We’ve taken the flight over.”',
      'The coast clerk called back for the spelling of an observer’s name.',
    ],
  ],
  [
    'Consular',
    [
      'The consulate gave me two last names for one family. Get the clerk back.',
      'I’m short two children on this list. Try the clerk at the consulate.',
    ],
    'I have a cable approving four visas. It gives only the father’s last name.',
    [
      'known',
      '“All four boarded {flight}. You’ll find both children under their mother’s name.”',
      'I put a note under the father’s name referring to the second entry.',
    ],
    [
      'unknown',
      '“The family’s still in my office waiting for papers.” That leaves us without a match for this flight.',
      'The consulate wants its cable back. No further word on the flight.',
    ],
  ],
  [
    'Reserve',
    [
      'The next center called twice about a Reserve crew. Give me their chief.',
      'I have an old number for the Reserve desk. Try the next center for me.',
    ],
    'The assignment I have was signed on the last watch. I’m still waiting for the new sheet.',
    [
      'handoff',
      '“Yes, we’ve taken over that Reserve flight. Put my initials down, J. J. That’s J twice.”',
      'I read the initials back and entered the time beside them.',
    ],
    [
      'unknown',
      '“I checked with every office on the list. All our crews are back. Nobody can account for that flight.”',
      'The other chief asked us to keep his office on the call list.',
    ],
  ],
]

// Both desks have a piece of the story. Either one can answer first.
const pairs = [
  [
    'Mercy',
    [
      'Which of the two hospital flights called in? I’ve got a doctor waiting.',
      'They want the captain’s name at the hospital. Have you got it handy?',
    ],
    'I show Captain {pilot} on {flight}. Captain {other} has the other one.',
    'Captain {voice} needs a doctor. They’ve already taken Captain {second}’s flight at the next center.',
    ['help', 'The hospital called back. They met the plane.'],
    ['handoff', 'The other center has our patient list. They asked for a second copy.'],
  ],
  [
    'Embassy',
    [
      'I’m short a name on the embassy booking.',
      'Can you check that ticket for me? Mine hasn’t got a number on it.',
      'The consulate wants to send a car. I need the passenger’s name.',
      'They put one man on an open ticket. Which one?',
    ],
    'Mr. {pilot}, {flight}. I’ve got an open ticket for Mr. {other}. No number on that one.',
    'I asked him to check. He says, “Just the one passenger, Mr. {voice}.”',
    ['known', 'The driver has the right name now.'],
    ['unknown', 'I’ll leave it open. The ticket office is closed till morning.'],
  ],
  [
    'Guard',
    [
      'West just called about one of the Guard flights. Who signed for ours?',
      'I’ve got the majors’ names here. Which one’s on our copy?',
      'One of those Guard crews needs an ambulance. Can you get me the name?',
      'The surgeon’s calling back on that Guard party.',
    ],
    'Major {pilot} signed our copy. Major {other} signed the second one.',
    'West has Major {voice}’s crew. The ambulance is for Major {second}.',
    ['handoff', 'West called back for the passenger count.'],
    ['help', 'Ambulance met the crew. It was one of the mechanics.'],
  ],
  [
    'Mail',
    [
      'Did they change pilots on the mail run?',
      'Can you check the name on that mail contract?',
      'The post office is holding up the payroll delivery.',
      'They’ve got the payroll on board. I need to know who signed for it.',
    ],
    'I have {pilot} down for {flight}. They asked about a substitute. I never got a name.',
    '“This is {voice}. Yes, I signed for the payroll. This morning.”',
    ['known', 'The post office signed for the bags.'],
    ['unknown', 'The clerk’s going to look for the original contract.'],
  ],
  [
    'Navy',
    [
      'One of those Navy pilots called about a sick man.',
      'Get me the name again, will you? The hospital’s waiting.',
    ],
    'Lieutenant {pilot} has {flight}. The other one’s Lieutenant {other}.',
    'Lieutenant {voice} wants a stretcher. Lieutenant {second} says everybody’s all right on his plane.',
    ['help', 'They took him straight to the hospital.'],
    ['known', 'I told the hospital it was the other crew.'],
  ],
  [
    'Charter',
    [
      'Is that the chairman’s party on the phone?',
      'One group came in without a reservation. Was that ours?',
      'I’ve got a driver at the wrong terminal. Who’s with the chairman?',
      'His interpreter called. I didn’t catch her last name.',
      'The committee made one reservation. Can you tell me who it’s under?',
      'Who did they send along to interpret?',
    ],
    'Miss {pilot} is listed on {flight}. I’ve got no reservation for Miss {other}’s party.',
    '“Miss {voice} speaking. The chairman wants to know if anyone’s meeting us.”',
    ['known', 'The committee sent the car around to the main entrance.'],
    ['unknown', 'The driver never got a flight number either.'],
  ],
  [
    'Survey',
    [
      'North took one of the survey parties. Which one was it?',
      'North called about the survey crew. Who’s the engineer?',
      'The survey office sent two people out. Have you got a name?',
      'I think North has our man. Could you ask?',
    ],
    'I have {pilot} on {flight}. {other} went with the second party.',
    'North called back. “We’ve taken {voice}. You keep {second}.”',
    ['handoff', 'The survey office has the number for North.'],
    ['known', 'Survey called back to check the spelling.'],
  ],
  [
    'Reserve',
    [
      'One of the majors called to cancel. Would you check which one?',
      'I’ve got two signatures on a Reserve order. Can they both sign?',
    ],
    'Only Major {pilot} can sign for {flight}. Major {other} is the visiting instructor.',
    '“Major {voice} stands by his signature. Major {second} just withdrew his.”',
    ['known', 'I sent a clean copy down for the major.'],
    ['unknown', 'We’re still short a signature. I’ll leave it with the clerk.'],
  ],
  [
    'Flying Club',
    [
      'I’ve got a student calling for a doctor. Who’s up there with him?',
      'Can I get the instructor’s name? The boy calling is a student.',
    ],
    'The club has {pilot} down as our instructor. {other} went up with the second student.',
    'The student with {voice} says the instructor passed out. The other center’s taken {second}’s flight.',
    ['help', 'The doctor is out at the field now.'],
    ['handoff', 'The club has the other center on the phone.'],
  ],
  [
    'Radio',
    ['I’ve got a reporter asking for the city desk.', 'Which one of the reporters made his own reservation?'],
    '{pilot} booked {flight} through the paper. No flight number for {other}.',
    '“This is {voice}. Will you get me the city desk, please? I can hold.”',
    ['known', 'I put the call through.'],
    ['unknown', 'The editor didn’t know which flight either.'],
  ],
  [
    'Rail Air',
    [
      'The railroad chartered two planes. Was that our conductor asking for help?',
      'Can you get me the conductor again? There’s a doctor on the other line.',
    ],
    'I show Conductor {pilot} on {flight}. {other} had the second train.',
    'Conductor {voice} needs a doctor for a passenger. {second} says everyone on his plane is well.',
    ['help', 'The railroad sent its own doctor.'],
    ['known', 'I gave the conductor the number of the ticket office.'],
  ],
  [
    'Laboratory',
    [
      'Did the coast office take both parties from the university?',
      'The lab wants to know who’s got the second shipment.',
    ],
    'Dr. {pilot} signed for {flight}. Dr. {other} signed for the other load.',
    '“We’ve taken Dr. {voice} here on the coast. You’ve still got Dr. {second}.”',
    ['handoff', 'The lab’s talking to the coast office now.'],
    ['known', 'They’ve got the doctor’s receipt at the lab.'],
  ],
  [
    'Service',
    [
      'Passenger service has a message for somebody’s husband.',
      'Did they find room for the woman with the baby?',
    ],
    'Mrs. {pilot}, one seat on {flight}. Mrs. {other} made her own arrangements. No number.',
    '“Mrs. {voice}. Would you tell my husband I’ve got the baby with me? He’s expecting me alone.”',
    ['known', 'Her husband got the message.'],
    ['unknown', 'I’ve left her name with the ticket agent.'],
  ],
  [
    'Air Ferry',
    [
      'They’re both named Bill. Can I have the last name?',
      'Could you read me the name on the delivery slip? The carbon’s no good.',
    ],
    'Captain {pilot} on {flight}. Captain {other} signed for the second delivery.',
    'Captain {voice} is still with us. The next center took Captain {second}.',
    ['known', 'We’ve got a legible copy now.'],
    ['handoff', 'Next center has the delivery slip.'],
  ],
  [
    'Red Cross',
    [
      'Did you get the sergeant’s name on that ambulance call?',
      'One of the men loading supplies got hurt. They’re calling from the plane.',
    ],
    'Sergeant {pilot} is on our sheet. Sergeant {other} went with the second load.',
    'Sergeant {voice} has an injured man. He wants an ambulance. West already took Sergeant {second}.',
    ['help', 'An ambulance met them. The sergeant went along.'],
    ['handoff', 'West signed for the Red Cross flight.'],
  ],
  [
    'Staff',
    [
      'The general wants his aide on the phone.',
      'Have you got the name of the lieutenant who went with our party?',
      'There’s a driver here for the general’s aide.',
      'Did the lieutenant go on to the next center?',
      'I’ve got two receipts for that briefcase. Which one’s ours?',
      'They say they’ve taken one of the staff flights. Would you check?',
    ],
    'Lieutenant {pilot} signed for {flight}. Lieutenant {other} signed for the second case.',
    'They’ve taken Lieutenant {voice} over there. Lieutenant {second} is still with us.',
    ['handoff', 'I gave the general the other office.'],
    ['known', 'His aide called back. He still has the case.'],
  ],
  [
    'Cable',
    [
      'The telephone company’s short a man. Did he get on?',
      'Can you get the name on that ticket for me?',
      'The hotel’s looking for a telephone man.',
      'He left his tools at the gate. They want to send them on.',
      'They paid for one seat. Who used it?',
      'The repair crew says their foreman’s on his way. Can you check?',
      'Did they have room for the man on standby?',
      'The driver wants to know who to ask for at the counter.',
    ],
    '{pilot} had a seat on {flight}. I’ve got no flight number for {other}.',
    'The foreman says, “It was {voice} who went. I don’t know what flight he got.”',
    ['known', 'The truck’s on its way to pick him up.'],
    ['unknown', 'I asked them to call back when they find the ticket.'],
  ],
]

// Alternate between the file clerks and switchboard after the shared cases.
const rotation = pairs.map((_, index) => ({ book: pairs, index }))
for (let index = 0; index < phones.length; index++) {
  if (index < records.length) rotation.push({ book: records, index })
  rotation.push({ book: phones, index })
}

// Every draw has its own key. Looking up one call never consumes randomness
// from a neighbouring ticket, including when replaying an interrupted day.
function mix(word) {
  word = Math.imul(word ^ (word >>> 16), 0x7feb352d)
  word = Math.imul(word ^ (word >>> 15), 0x846ca68b)
  return (word ^ (word >>> 16)) >>> 0
}

// A desk can read back a different part of the same slip the next time
// this story comes round. Keep the names and the decision on the same draw.
const callbacks = {
  Staff: [
    'That’s {pilot} on the copy I have for {flight}. {other} was the other aide.',
    '“We took Lieutenant {voice}. You’ve got {second} there.”',
  ],
  Cable: [
    'They gave {pilot} the seat on {flight}. {other}’s still on the waiting list.',
    '“We sent {voice}. I can’t tell you which plane.”',
  ],
  Charter: [
    '{flight}, Miss {pilot}, interpreter. I don’t have a ticket here for Miss {other}.',
    '“Yes, I’m with the chairman. My name? It’s {voice}.”',
  ],
  Mail: [
    'They may have changed pilots. All I have for {flight} is {pilot}.',
    '“{voice} here. Yes, I flew the mail out. Who’s asking?”',
  ],
  Navy: [
    'I had to get the original. It says Lieutenant {pilot}, {flight}. {other}’s on the second sheet.',
    '“{second} reports everybody well. It was {voice} who asked for the stretcher.”',
  ],
}

export function flight({ seed, day, serial, pressure, weather, trust, load, routine = [] }) {
  const base = mix(seed ^ Math.imul(serial + 1, 0x9e3779b9) ^ Math.imul(day + 1, 0x85ebca6b))
  const draw = (salt, limit) => mix(base + Math.imul(salt, 0x27d4eb2d)) % limit
  // A complete rotation visits 41 different stories. In a quiet period,
  // substitute one-desk calls for some of the contested claims. At the height
  // of the crisis the converse happens. The 17-place offset puts a substitute
  // 19 or 22 tickets from its original even when the pressure changes.
  const slot = (mix(seed) + serial * 16) % rotation.length
  const two = slot < 7 + Math.floor(day / 3) + pressure * 2 + Math.floor(load / 40)
  const substitute = (rotation[slot].book === pairs) !== two
  const place = substitute ? slot + (two ? -pairs.length : pairs.length) : slot
  const { book, index } = rotation[place]
  const row = book[(mix(seed ^ book.length) + index * 7) % book.length]
  const [title, questions] = row
  const question = questions[(Math.floor(serial / rotation.length) + Number(substitute)) % questions.length]
  const first = draw(1, pilots.length)
  const pilot = pilots[first]
  const other = pilots[(first + 1 + draw(2, pilots.length - 1)) % pilots.length]
  const number = 10 + (((mix(seed ^ 7) % 151) + serial * 47) % 151)
  const proposed = title + ' ' + number
  const name = routine.some((t) => t.name === proposed) ? title + ' ' + (number + 151) : proposed
  const unsettled = 19 + pressure * 4 + Math.round((100 - trust) / 5)
  const emergency = 19 + (weather === 'clear' ? 0 : 25) + Math.round(load / 5)
  const roll = draw(3, 100)
  let idDesk, liaison, answer, after, proof, witness
  let voice = pilot,
    second = other
  if (book === records) {
    proof = 'idDesk'
    liaison = row[2]
    if (roll < unsettled) {
      answer = 'unknown'
      idDesk = row[5]
      after = row[6]
    } else {
      answer = 'known'
      idDesk = row[3]
      after = row[4]
    }
  } else {
    const pair = book === pairs
    proof = pair ? 'both' : 'liaison'
    idDesk = row[2]
    const choices = row.slice(pair ? 4 : 3)
    // Which crew is in trouble, which claim still stands and who actually
    // boarded can all change on a subsequent playthrough.
    const chance = { unknown: unsettled, help: emergency, handoff: 35 + Math.round(load / 3), known: 50 }
    const firstOdds = choices[0][0] === 'known' ? 100 - chance[choices[1][0]] : chance[choices[0][0]]
    const pick = Number(roll >= firstOdds)
    answer = choices[pick][0]
    after = choices[pick].at(-1)
    if (pair) {
      liaison = row[3]
      if (pick) {
        voice = other
        second = pilot
      }
      if (routine.length && draw(4, 100) < 57) witness = routine[draw(5, routine.length)]
    } else liaison = choices[pick][1]
  }
  const values = { flight: name, pilot, other, voice, second }
  const fill = (line) => line.replace(/\{(\w+)\}/g, (_, key) => values[key])
  const alternate = book === pairs && callbacks[title]
  if (alternate && Math.floor(serial / rotation.length) % 2) [idDesk, liaison] = alternate
  const lead = witness ? question + ' ' + witness.name + ' can relay.' : question
  const call = { name, lead, idDesk: fill(idDesk), liaison: fill(liaison), proof, answer, after }
  if (witness) call.relay = [witness.id, witness.code]
  return call
}
