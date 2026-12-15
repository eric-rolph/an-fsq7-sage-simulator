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

// Local colour. These are remarks by the cast, never historical quotations.
const room = [
  'The coffee is still hot.',
  'A new teletype is clattering.',
  'The colonel is due in.',
  'Friday already, says the clerk.',
  'Half the crew want Sunday off.',
  'Nobody got Sunday off.',
  'The radio is on the desk.',
  'Cuba is on every front page.',
  'The pay phone has a queue.',
  'The crew are talking about the UN.',
  'Even the mess hall has a radio.',
  'Nobody’s touched the food.',
  'Somebody opened the curtains.',
]
const outside = {
  clear: ['It’s clear for once.', 'The crews have good weather.'],
  wind: ['The wind’s up again.', 'The flagpole’s rattling.'],
  rain: ['Rain is coming down hard.', 'The relief crew are soaked.'],
  fog: ['The buses are lost in fog.', 'Fog right up to the doors.'],
}

// The signed record can vindicate a rumour or leave the crew without a name.
// The person on the phone has only circumstantial evidence in these cases.
const records = [
  [
    'MATS',
    [
      'An Air Force crew is bringing children home. Is the charter in the book?',
      'Another family party from overseas. Did their Air Force crew file a change?',
    ],
    'A sergeant at the gate has a crate of milk. He says to look in the charter book.',
    'Signed amendment for {flight}. Captain {pilot} has the children.',
    'A dozen little boys came down the steps in paper overseas caps.',
    'That charter is still waiting for a crew. Every other entry is spoken for.',
    'The sergeant sent the milk back to the kitchen. We never did get a name.',
  ],
  [
    'Courier',
    [
      'An attaché insists this is his plane. Pull the embassy amendments.',
      'The ambassador’s man is demanding a name. Check the courier list first.',
    ],
    'He wants his ambassador on the line. I told him we’re looking up the number.',
    'The embassy filed under the courier’s name. Here it is, {flight}.',
    'The attaché took delivery of one grey envelope. He signed for it three times.',
    'The attaché came up by train. No courier flew today. Nothing else fits.',
    'The embassy sent a written apology. Still no word on who was up there.',
  ],
  [
    'Eastern',
    [
      'A stewardess says the Army bought every seat. Whose flight plan is it?',
      'A bandmaster insists this plane is Army property. What does the ticket office show?',
    ],
    'A bandmaster bought thirty tickets. His receipt has the fare and nothing else.',
    'It’s {flight}. Same civil crew, all thirty seats let to the Army band.',
    'The band got in on time. The bass drum arrived in the morning mail.',
    'Army charter left yesterday. I’ve checked every airline and drawn a blank.',
    'The major stopped calling when he heard the band through his office window.',
  ],
  [
    'Survey',
    [
      'A map company claims this one. See who signed out the survey crew.',
      'The surveyors want their camera crew back. See who signed the contract.',
    ],
    'Their secretary remembers packing lunches. She tossed the carbon of the order.',
    'Captain {pilot} signed for the camera crew on {flight}. Same job number.',
    'They sent us a print of the canteen roof with a circle round the leak.',
    'Whole crew booked off sick. No other company filed for the job.',
    'A week’s work went back on the calendar. That flight stayed nameless.',
  ],
  [
    'State',
    [
      'The governor gave up his seat. Find out if that changed the filing.',
      'The governor took the train again. Has anyone amended his charter?',
    ],
    'His driver says the governor took the train. He left the press behind.',
    'Just a passenger change. The press party kept {flight}.',
    'Eleven reporters lined up at the same pay phone. The twelfth had a pocketful of dimes.',
    'The press went by bus and the plane stayed home. Nothing in our book for this.',
    'One paper printed a correction in the late edition. Nobody offered a better name.',
  ],
  [
    'Reserve',
    [
      'Somebody says the Reserve is flying in dentists. Is that on the roster?',
      'The clinic says its dentists are due. Pull the Reserve duty list.',
    ],
    'The clinic ordered sixty towels and a case of soap. That’s the extent of my information.',
    'Roster has three dental officers on {flight}. Captain {pilot} in charge.',
    'The first man in the waiting room was our own duty officer.',
    'Those dentists arrived last week. No other names left on the roster.',
    'I took the Reserve tag off the board. The flight stayed open through supper.',
  ],
  [
    'Mercury',
    [
      'The news desk says a space scientist is aboard. Check the passenger list.',
      'A photographer wants the name of a professor. Check his reservation.',
    ],
    'A photographer has been at the gate since dawn. He got the tip from a barber.',
    'Professor Bell is on the list for {flight}. He signed in as a schoolteacher.',
    'The professor slipped out through the baggage room with his hat over his eyes.',
    'The professor declined the trip. His plane never left. No other filing matches.',
    'The photographer went home. The editor rang twice more to ask who it was.',
  ],
  [
    'Ferry',
    [
      'A factory pilot borrowed a suit and an airplane. Did he sign the delivery book?',
      'The delivery clerk is missing a signature. See which pilot took the plane.',
    ],
    'The tailor remembers a short man in a hurry. He kept the measurements.',
    'Delivery signed by Captain {pilot}. The works lists this as {flight}.',
    'The customer signed for the plane. The pilot asked where he could change.',
    'The factory kept the plane for paint. There’s no other delivery on the books.',
    'The tailor got his suit back by express. We got no closer to a name.',
  ],
  [
    'Coastal',
    [
      'Crew says there’s a live seal in the cabin. Any special freight in the file?',
      'The aquarium called again. Did anybody file for a live animal?',
    ],
    'The aquarium sent a truck with a bathtub on it. The driver lost his ticket.',
    'Live cargo, one seal, signed by the keeper. It’s {flight}.',
    'The keeper called to say the seal slept better than he did.',
    'The seal went by road. No air freight today, and no other claim on this flight.',
    'That evening the aquarium sent over two free tickets. I still owed the chief a name.',
  ],
  [
    'Guard',
    [
      'An officer says the Guard’s bringing our pay. Check the orders.',
      'The men want to know where their money is. Is there a Guard pay flight?',
    ],
    'Half the men in the barracks believe that story. So far I’ve found no paymaster.',
    'Pay party attached to {flight}. Captain {pilot} signed for two locked bags.',
    'The paymaster came in with the bags handcuffed to his wrists and no key.',
    'Pay party left by rail on Monday. All Guard flights accounted for. No other match.',
    'The men blamed the railroad. The chief kept the question open.',
  ],
  [
    'Air Mail',
    [
      'A postmaster swears this is the Christmas parcel trial. What did he file?',
      'The postmaster wants to run another trial. Does the date check out?',
    ],
    'His wife says he’s been cutting red tape into ribbons since breakfast.',
    'Trial load accepted, six bags of old newspapers. The order says {flight}.',
    'One bag contained a real parcel. A corporal got his Christmas cake in October.',
    'December order, dated today by mistake. The book has nothing on our flight.',
    'The postmaster thanked us for catching the date. Our board still had a hole in it.',
  ],
]

// Here an actual voice settles the question. The paperwork describes only
// what was intended before the crew left the ground.
const phones = [
  [
    'Island Air',
    [
      'A woman has taken the microphone from the pilot. Get her back.',
      'That nurse is calling from the cockpit. What’s happened to the pilot?',
    ],
    'The passenger is a student nurse. Was she speaking for the captain?',
    [
      'help',
      '“The pilot’s slumped over. I’m holding the wheel. Please get somebody to talk to me.”',
      'The nurse stayed on the line until the ambulance doors closed.',
    ],
    [
      'known',
      '“Sorry, this is {flight}. Captain {pilot} asked me to read the passenger list. All well.”',
      'The student nurse finished the names and went back to her crossword.',
    ],
  ],
  [
    'Hospital',
    [
      'A hospital plane tried to call twice. Put the doctor through.',
      'The hospital line just lit up. Hear what the doctor has to say.',
    ],
    'Half the time they carry empty cots. I’ve no word on who’s aboard today.',
    [
      'help',
      '“The baby’s getting cold. The heater quit. We need a warmed ambulance standing by.”',
      'The driver could hear that baby yelling all the way to the hospital.',
    ],
    [
      'handoff',
      'The next sector patched the doctor through. “Empty cots.” Their chief has taken the flight.',
      'The other center called after the last cot came off. The doctor was asleep on it.',
    ],
  ],
  [
    'Navy Mail',
    [
      'The mail pilot asked for his friend Bill at the field. Take the call.',
      'Bill from the hangar passed us a call from his friend on the mail run.',
    ],
    'Two crew on the manifest. No idea why they’d want Bill in particular.',
    [
      'help',
      '“Bill, there’s smoke coming up between my feet. Get the trucks out for us.”',
      'Bill rang from the hangar. Both men walked away smelling of burnt paper.',
    ],
    [
      'known',
      '“{flight} here. Tell Bill I’ve got his wedding ring in my pocket. Everything’s fine.”',
      'Bill met the plane in his shirtsleeves. He never told us how he lost it.',
    ],
  ],
  [
    'Club',
    [
      'The flying club thinks its two missing boys are up there. Ring the club.',
      'The club boys are late for supper. Has their mother had a call?',
    ],
    'Two brothers booked a lesson. There’s no instructor’s signature.',
    [
      'help',
      '“We’ve just heard from the boys. They’re going into the water. Send a boat!”',
      'The two brothers came back in a lobster boat, both under the same enormous coat.',
    ],
    [
      'unknown',
      'They found both boys at the pictures. The club plane is in its shed. No one else claims this.',
      'Their mother sent them to bed. The duty officer stayed up looking for an answer.',
    ],
  ],
  [
    'Staff',
    [
      'The west watch chief wants a word about a staff plane. Take the call.',
      'Another center put this staff flight on its list. Talk to their chief.',
    ],
    'Both centers got a copy of the order. Nobody signed the space at the bottom.',
    [
      'handoff',
      '“I’ve put my own crew on the staff plane. It’s my responsibility from here.”',
      'The west chief stayed by his operator until the last passenger got off.',
    ],
    [
      'unknown',
      '“Our staff plane’s been home for hours. Every other desk has passed. Nobody knows this one.”',
      'The general sent his driver home. Our relief inherited the question.',
    ],
  ],
  [
    'Press',
    [
      'A reporter in the back of a charter has a message for us. Hear him out.',
      'The press charter called in again. Who’s on the other end?',
    ],
    'We sold the whole cabin to the press pool. Any of twelve men could be calling.',
    [
      'known',
      '“Captain {pilot} confirms we’re {flight}. Sorry about the noise. Twelve typewriters.”',
      'The reporter sent us a copy of the afternoon extra, hot off the press.',
    ],
    [
      'help',
      '“The man beside me has collapsed. Captain wants a doctor and a stretcher at the field.”',
      'A photographer carried the man’s typewriter all the way to admissions.',
    ],
  ],
  [
    'College',
    [
      'Two colleges tried to hire one plane. The dean is calling about the players.',
      'One team has gone missing from the passenger count. Ask the dean.',
    ],
    'All I have is a bill for twenty leather helmets. Which school paid it?',
    [
      'known',
      '“It’s {flight}. They’re our boys. We sold the other school our spare tickets.”',
      'The two coaches shared a bench at the terminal. No one spoke.',
    ],
    [
      'unknown',
      'Both teams took the train. The charter never flew. No other desk has a claim.',
      'A boy at the switchboard gave us the final score. The plane remained a mystery.',
    ],
  ],
  [
    'Relief',
    [
      'A Red Cross volunteer called the other center about a charter. Try their chief.',
      'Somebody from the relief party rang the next sector. Get the chief.',
    ],
    'A load of blankets was due. The delivery address has been crossed out.',
    [
      'handoff',
      '“We’ve taken charge of the blanket charter. You can let it go.”',
      'Their watch chief helped carry the sacks when he got off duty.',
    ],
    [
      'help',
      '“We’ve got her on the line. A crate came loose and pinned a man. Send an ambulance.”',
      'The loadmaster came out on a stretcher under three of his own blankets.',
    ],
  ],
  [
    'Leave',
    [
      'A sergeant called collect about men coming off leave. Get him back.',
      'That sergeant is counting heads again. What did he say this time?',
    ],
    'Twenty-seven men are due. Nobody here knows what happened after roll call.',
    [
      'known',
      '“I checked them aboard {flight} myself. Twenty-seven, counting the one in the washroom.”',
      'They were still counting heads when the bus rolled away.',
    ],
    [
      'handoff',
      'The sergeant put me through to the next chief. “I’ve taken that party. Our watch now.”',
      'The next chief called after roll call. Every last man had made it.',
    ],
  ],
  [
    'Union',
    [
      'Two dispatchers claim the same labor delegation. Call the union hall.',
      'The shop steward has a receipt for fifteen fares. Get him on the line.',
    ],
    'Both filed for fifteen machinists. I can’t tell who collected the fare.',
    [
      'unknown',
      'One charter was cancelled, the other is still boarding. Nobody can account for this flight.',
      'The delegates took a vote on who should apologize. We never got the name.',
    ],
    [
      'known',
      '“Fifteen machinists on {flight}. I’ve got the receipt here, right down to the sales tax.”',
      'The secretary came round with the receipt tucked under his hatband.',
    ],
  ],
  [
    'Patrol',
    [
      'A fishery pilot broke off in mid-sentence. Get the rest of his call.',
      'The fishery men are still trying to get through. Who’s calling?',
    ],
    'Two observers aboard for the fishing season. Nothing else in the folder.',
    [
      'help',
      '“One of my men is badly hurt. Have somebody meet us with an ambulance.”',
      'The pilot waited outside the hospital with his cap in both hands.',
    ],
    [
      'handoff',
      '“All well.” The coast watch chief came on after him and took responsibility for the flight.',
      'The chief kept us on the phone until the pilot had both feet on the ground.',
    ],
  ],
  [
    'Consular',
    [
      'A consulate called about a family travelling under two names. Who took the call?',
      'The children travel on family papers. Did the consulate leave word?',
    ],
    'The visas arrived by cable. Which names did they give at the gate?',
    [
      'known',
      '“The family boarded {flight}. The children travel under their mother’s name.”',
      'The father was the first man through the rope when the doors opened.',
    ],
    [
      'unknown',
      '“They’re still here waiting for papers.” That was our last lead. Nobody claims the flight.',
      'The family stayed another night above the consulate. Our question went to the next watch.',
    ],
  ],
  [
    'Reserve',
    [
      'The other direction center keeps ringing about a Reserve crew. Hear them out.',
      'The Reserve clerk gave us another center’s number. Ask who’s in charge.',
    ],
    'All I have is an old assignment. The watch changed since then.',
    [
      'handoff',
      '“We’ve taken over the Reserve crew. Put my initials beside it, J. J.”',
      'J. J. called on his way out. It was his last watch before retirement.',
    ],
    [
      'unknown',
      '“We’ve asked every unit. All their men are down. We’re out of names.”',
      'The other chief asked for a clean copy of the log. He was still on duty when we left.',
    ],
  ],
]

// No single statement resolves these. Match the person or group in the file
// with the voice, then act for our flight. Either crew can be the caller.
const pairs = [
  [
    'Mercy',
    [
      'Two flights of patients. Which captain asked for a doctor?',
      'Two medical crews. Get our pilot’s name and the other center’s message.',
    ],
    'Our captain is {pilot}. Captain {other} has the other patients.',
    'Captain {voice} needs a doctor at once. The next center accepted Captain {second}’s flight.',
    ['help', 'The doctor was waiting with his bag open when our captain stepped out.'],
    ['handoff', 'The other chief stayed with our patients. Our doctor went to the second plane.'],
  ],
  [
    'Embassy',
    [
      'The consulate has one seat on two different lists. Match the passenger.',
      'Two passengers on consular business. Whose ticket has a flight number?',
      'An embassy car is waiting at the steps. Can we place the man aboard?',
      'One visitor flew on an open ticket. Get a name before we sign for him.',
    ],
    'Mr. {pilot} is down for {flight}. Mr. {other} holds an open ticket with no flight assigned.',
    '“I’ve got Mr. {voice} aboard. We’ve no other passengers.” That’s our only clue.',
    ['known', 'A clerk met the passenger with a fresh shirt and a sealed cable.'],
    ['unknown', 'The ticket agent closed his office early. We still couldn’t place the plane.'],
  ],
  [
    'Guard',
    [
      'The next watch wants one of two Guard crews. Check the officers.',
      'One Guard crew is changing hands. Which major has our men?',
      'West called just as the ambulance request came in. Find our major.',
      'The field surgeon wants a name. Which Guard party is still ours?',
    ],
    'Our flight is led by Major {pilot}. Major {other} heads the other party.',
    'West accepted Major {voice}’s party. Major {second}’s crew just called for an ambulance.',
    ['handoff', 'The other watch saw our crew in. We lent the field a driver for the ambulance.'],
    ['help', 'The major rode up front in the ambulance. His mechanic was in the back.'],
  ],
  [
    'Mail',
    [
      'Two mail pilots left the field together. Which one kept the contract?',
      'Somebody lost a mail assignment. Match today’s caller to our list.',
      'The postmaster won’t sign for the payroll until we place the pilot.',
      'Pay sacks aboard, says the caller. Check his name against the contract.',
    ],
    'If it’s Captain {pilot}, the contract number is {flight}. The clerk lost the other assignment.',
    '“Captain {voice} on the telephone. I’m carrying the payroll sacks today.”',
    ['known', 'The postmaster checked the cord on every sack before signing.'],
    ['unknown', 'The postmaster came himself to search the floor for the missing assignment.'],
  ],
  [
    'Navy',
    [
      'One Navy crew is carrying a sick man. Which crew have we got?',
      'There’s a hospital call from a Navy flight. Is it our lieutenant?',
    ],
    'Lt. {pilot} has our plane. Lt. {other} has her sister ship. Both left with empty cots.',
    'Lt. {voice} wants a stretcher at once. Lt. {second} confirms {flight} and says everyone is well.',
    ['help', 'The patient came off under a blue blanket. An orderly carried his shoes.'],
    ['known', 'Our pilot walked off with the empty cot folded under his arm.'],
  ],
  [
    'Charter',
    [
      'A chairman wants a car at the steps. Which interpreter is travelling with him?',
      'One delegation left without booking. Can we place the woman on the phone?',
      'The committee sent a driver to the wrong gate. Get the interpreter’s name.',
      'The chairman speaks no English. Check who translated his message.',
      'One party booked through the committee. Is their interpreter aboard?',
      'A driver is holding up a name card. Did that woman just call us?',
    ],
    'Miss {pilot} interprets for the men on {flight}. Miss {other}’s group has no booking.',
    '“Miss {voice} speaking for the chairman. He asks if the committee will meet us.”',
    ['known', 'The committee brought its own interpreter. The women recognized each other immediately.'],
    ['unknown', 'The committee sent a car to both terminals. Neither driver could put a name to the flight.'],
  ],
  [
    'Survey',
    [
      'North is taking a survey party. Match our engineer to the message.',
      'North wants one of the survey parties. Which engineer did they name?',
      'The mapmakers split up at the gate. Which engineer is on our books?',
      'The survey office is ringing both centers. Who has our party now?',
    ],
    'Our surveyor is Mr. {pilot}. The other outfit sent Mrs. {other}.',
    'North accepted the {voice} party. The {second} crew stays with you as {flight}.',
    ['handoff', 'The north watch kept the surveyor talking until the job was finished.'],
    ['known', 'Our engineer came off the plane with a map rolled under each arm.'],
  ],
  [
    'Reserve',
    [
      'Two officers claimed this flight. The colonel wants to know who recanted.',
      'The colonel smells a mistake. Whose signature is good on that Reserve order?',
    ],
    'Only Major {pilot} has authority to sign for {flight}. Major {other} is a visiting instructor.',
    'Major {voice} stands by the claim. Major {second} withdrew his. No one else has come forward.',
    ['known', 'The colonel sent the instructor downstairs to meet the Reserve crew.'],
    ['unknown', 'The colonel picked up his phone and asked for the instructor’s commanding officer.'],
  ],
  [
    'Flying Club',
    [
      'Two flying lessons. One of the students called for help. Match the instructor.',
      'A flying pupil is in trouble. Which instructor went up with our student?',
    ],
    'Mr. {pilot} is teaching our pupil. Mrs. {other} took up the second student.',
    'The {voice} pupil reports an unconscious instructor. The other center took the {second} lesson.',
    ['help', 'The student asked for the ambulance man by name the next morning.'],
    ['handoff', 'The next center worked our lesson. Their switchboard kept a line free for the other pupil.'],
  ],
  [
    'Radio',
    [
      'A newsman rang from a charter. His paper says two reporters have gone up.',
      'One reporter booked privately. Can we place the man who called?',
    ],
    'Reporter {pilot} booked {flight}. Reporter {other} bought a ticket privately. No record of which plane.',
    '“{voice} on the line. Can you get a message to the evening editor?” No other clue to the flight.',
    ['known', 'The editor got his message before the last edition went to press.'],
    ['unknown', 'The editor pulled a confident headline off the presses while we were still on the phone.'],
  ],
  [
    'Rail Air',
    [
      'A railway hired two planes for stranded passengers. Whose train was ours?',
      'Some of the railway passengers need help. Did our conductor call?',
    ],
    'Our party had Conductor {pilot}. The second train came in under Conductor {other}.',
    'The {voice} party needs a doctor immediately. Conductor {second} says all well aboard {flight}.',
    ['help', 'The conductor held the door for the doctor, punch still in his hand.'],
    ['known', 'The conductor walked the cabin once more and collected every ticket stub.'],
  ],
  [
    'Laboratory',
    [
      'Two professors are bringing samples home. Which party did the coast watch take?',
      'The laboratory split the load. Which professor stayed on our watch?',
    ],
    'We have Dr. {pilot} and three crates. Dr. {other} has the second party.',
    'The coast desk signed for Dr. {voice}. Dr. {second} reports in to us as {flight}.',
    ['handoff', 'The coast chief asked the professor what was in the crates. “More crates,” he said.'],
    ['known', 'The professor counted the crates twice. The dean counted the students.'],
  ],
  [
    'Service',
    [
      'Two military wives arranged lifts home. Which woman is aboard?',
      'Two families are flying home on short notice. Which wife left a message?',
    ],
    'Mrs. {pilot} has a seat on {flight}. Mrs. {other} made her own arrangements. No details.',
    '“This is Mrs. {voice}. Please tell my husband I’m bringing the baby.” That’s all she said.',
    ['known', 'The father arrived with a bunch of roses and an empty baby carriage.'],
    [
      'unknown',
      'Her husband came to the passenger desk with a suitcase full of baby things. We kept asking.',
    ],
  ],
  [
    'Air Ferry',
    [
      'Two factory pilots have the same first name. Get the surnames.',
      'Our name on the delivery order is smudged. Match the pilot to the call.',
    ],
    'Our pilot is Captain {pilot}. Captain {other} left in the second delivery.',
    'Captain {voice} says {flight} is his. The next sector has taken Captain {second}.',
    ['known', 'The pilot put his full name on the receipt in letters an inch high.'],
    ['handoff', 'The next sector saw the delivery in. They insisted on a signature they could read.'],
  ],
  [
    'Red Cross',
    [
      'One of two mercy crews had trouble with a cargo door. Match the loadmaster.',
      'One of those relief planes needs help. Whose sergeant is on the line?',
    ],
    'Our loadmaster is Sgt. {pilot}. Sgt. {other} has the other consignment.',
    'Sgt. {voice} has a man down and needs an ambulance. West confirms it has taken Sgt. {second}.',
    ['help', 'The sergeant turned up at the hospital with the man’s wallet and a change of clothes.'],
    ['handoff', 'The west chief called in when our last case of supplies went ashore.'],
  ],
  [
    'Staff',
    [
      'The general sent a case on each plane. Who has the aide from our list?',
      'A driver is waiting at the wrong field. Which lieutenant is still ours?',
      'The general wants a receipt for his briefcase. Which desk has our courier?',
      'The general wants a word with his aide. Which center has him?',
      'Both cases bear the general’s initials. Use the name of the man carrying ours.',
      'The next sector signed for one staff plane. Did our lieutenant go with it?',
    ],
    'Our aide is Lt. {pilot}. Lt. {other} left with the second case.',
    'The next sector took Lt. {voice}’s plane. Lt. {second} calls it {flight} and stays with us.',
    ['handoff', 'The other chief had to read the aide’s name twice before the general let him go.'],
    ['known', 'The lieutenant still had the case on his lap when the driver came to collect him.'],
  ],
  [
    'Cable',
    [
      'A repair crew is waiting for its foreman. Who did the company put aboard?',
      'A man went up on short notice. Does the name on the phone match the ticket?',
      'The hotel switchboard has gone dead. Which telephone man is on the way?',
      'A mechanic left his tools at the gate. Can we place him by name?',
      'The company paid for one seat. Who got it when they called for boarding?',
      'A broken line has cut off a village. Can we place the man they sent?',
      'One technician was on standby. Which of the men actually boarded?',
      'The repair truck has room for one more. Which man should the driver expect?',
    ],
    'Mr. {pilot} has a ticket on {flight}. Mr. {other} went on standby with no assigned seat.',
    'The company rang back. “It was {voice} who went up.” They have no further particulars.',
    ['known', 'The switchboard men raised a cheer when the technician walked through the door.'],
    ['unknown', 'The company manager came in to make a statement. He had no more details than we did.'],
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

function setting(day, pressure, weather, trust, load, serial, seed) {
  const remarks = [room[day], ...outside[weather]]
  if (pressure >= 4) remarks.push('The general is listening.', 'Air Division wants an answer.')
  if (load > 68) remarks.push('Both phones are lit.', 'Three callers are waiting.')
  if (trust < 46) remarks.push('The city editor wants proof.', 'More complaints on the wire.')
  if (trust > 80) remarks.push('The chief wants your opinion.')
  return remarks[(Math.floor(serial / 3) + mix(day ^ seed)) % remarks.length]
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
  let lead = question
  if (witness) lead += ' ' + witness.name + ' has word.'
  else if ((seed + serial) % 3 === 0)
    lead = setting(day, pressure, weather, trust, load, serial, seed) + ' ' + question
  const call = { name, lead, idDesk: fill(idDesk), liaison: fill(liaison), proof, answer, after }
  if (witness) call.relay = [witness.id, witness.code]
  return call
}
