// North Star is a fictional command-post exercise. The player edits a
// situation board from written testimony. No live data or tactical model.
// A settled file has a signed statement, a conclusion and two distractors.
// An open file has two possible replies. Calling back reveals one of them.
const settled = (note, finding, alt, other, consequence, callback) => ({
  note,
  choices: [finding, alt, other],
  consequence,
  callback,
})
const disputed = (note, unresolved, consequence, a, b) => ({
  note,
  choices: [unresolved, a[0], b[0]],
  consequence,
  replies: [a, b],
})

const files = [
  settled(
    'The airline has signed for Flight 42. Forty-six passengers are aboard. The exercise office says its flight of the same number was cancelled.',
    'Civil flight',
    'Exercise flight',
    'Two flights',
    'The captain writes CIVIL beside 42. The exercise copy comes off the wall.',
    'The airline clerk reads all 46 names again.',
  ),
  disputed(
    'Boston and North both filed the same number. The airline names tore off the slips. Mae thinks they are duplicates. What can we say about the count?',
    'Count uncertain',
    'Mae puts a pencil mark beside the count. No one has to erase an invented aircraft.',
    [
      'One aircraft',
      'Both agents read back the same signed passenger list and aircraft registration.',
      'Mae tears up the extra slip. One seat on the board opens up.',
    ],
    [
      'Two aircraft',
      'Different airlines answer. Each has a plane in the air with that flight number.',
      'The board keeps both entries. Mae labels them by airline.',
    ],
  ),
  settled(
    'The colonel recalls a warning in red pencil. The dated photograph of the board shows it on the following page. The page he saw is blank.',
    'Added later',
    'Warning already up',
    'No warning ever',
    'Ray staples the photograph to the log. The colonel initials the correction.',
    'The photographer confirms the page order.',
  ),
  disputed(
    'A wire says the exercise is suspended. Command has signed no such order here. Evelyn remembers a phone call, but she never heard the end of it.',
    'Order unconfirmed',
    'Evelyn reads out the wire as an unconfirmed report. The room stays quiet.',
    [
      'Exercise paused',
      'Headquarters reads back the signed suspension.',
      'The plotters put their pencils down for five minutes.',
    ],
    [
      'Wire withdrawn',
      'The sender retracts the wire. It was a draft sent in error.',
      'Evelyn calls the desks back before the rumor spreads.',
    ],
  ),
  settled(
    'Headquarters asks how many passenger flights are on these two slips. The first lists a crew ferry with no passengers. The second lists a full cabin.',
    'One passenger flight',
    'Two passenger flights',
    'Neither carries passengers',
    'Mae gets both crews through on one call.',
    'The ferry captain confirms he is carrying crew only.',
  ),
  disputed(
    'The revision adds a second exercise aircraft in different handwriting. There are no initials. Ray thinks the relief clerk wrote it.',
    'Addition unsigned',
    'Ray keeps the added line in the margin for the next watch.',
    [
      'Addition stands',
      'The relief clerk confirms the entry and signs the page.',
      'A fresh name goes up on the roster.',
    ],
    [
      'Addition withdrawn',
      'The clerk strikes the extra line and initials the deletion.',
      'The next shift gets a shorter list and a clean start.',
    ],
  ),
  disputed(
    'North lists a rehearsal. Boston lists a passenger service. Both messages carry today’s date. The printed running order is missing.',
    'Accounts conflict',
    'Mae reads both accounts to command. Nobody guesses which was meant.',
    [
      'Exercise only',
      'Both offices sign a correction. Today’s entry is a rehearsal.',
      'North’s copy stays on the exercise wall.',
    ],
    [
      'Civil service',
      'The airline confirms a passenger service. North withdraws its exercise slip.',
      'Boston gets the last word this time.',
    ],
  ),
  settled(
    'The first print is stamped 20:14. The second says 20:15 and bears a handwritten amendment. The inquiry concerns the board at 20:14.',
    'Quote original',
    'Quote amendment',
    'Discard both',
    'The inquiry gets the page as it stood before the amendment.',
    'The clerk confirms that the clock ran on time.',
  ),
  disputed(
    'The general asks whether all three flights checked in with the exercise umpire. Two names are ticked. The bottom corner of the sheet is missing.',
    'Two confirmed',
    'Evelyn reports two confirmations and leaves the third line open.',
    [
      'All three checked in',
      'The umpire produces the missing corner with the third signature.',
      'The general finally puts down the telephone.',
    ],
    [
      'Third absent',
      'The umpire says the last crew never arrived and signs the absence slip.',
      'The general sends the waiting clerk home.',
    ],
  ),
  settled(
    'Machine B shows a revised flight list. The watch captain signed that revision at 20:41. The paper copy on A was printed at 20:39.',
    'Use B’s revision',
    'Use A’s copy',
    'Neither signed',
    'Ray clips the signed revision to the machine log.',
    'The watch captain confirms his signature on B.',
  ),
  disputed(
    'East says the old report belongs to a crew still waiting on the line. The phone book shows the same family name twice. Neither entry has initials.',
    'Caller uncertain',
    'Mae holds the line and asks both clerks to leave their names.',
    [
      'First crew',
      'The operator reads out the first crew’s full name and gets an answer.',
      'The first crew can finally hang up.',
    ],
    [
      'Second crew',
      'The operator recognizes the second crew and gets their signed message.',
      'The second crew gets a belated apology.',
    ],
  ),
  settled(
    'The radio says the whole center closed. The log records a ten-minute pause in the exercise. Three desks took calls throughout.',
    'Exercise paused',
    'Center closed',
    'No interruption',
    'The evening bulletin carries a correction before the music resumes.',
    'All three desk clerks confirm they were working.',
  ),
  disputed(
    'A clerk typed two copies with identical flight numbers. Only one carries a signature. She says she may have dropped a page.',
    'One signed copy',
    'Mae keeps the second slip separate. The clerk gets time to find the page.',
    [
      'Duplicate slip',
      'The clerk finds the carbon under the first original. Both came from one form.',
      'Mae returns the carbon. The clerk laughs for the first time tonight.',
    ],
    [
      'Two originals',
      'Two originals turn up, each signed by a different airline.',
      'The clerk hands the second airline its own folder.',
    ],
  ),
  settled(
    'The outgoing shift wrote “complete” before a correction arrived. The incoming supervisor has signed only the earlier version.',
    'Revision still due',
    'Revision accepted',
    'No change filed',
    'Ray stays long enough to get the new page signed.',
    'The incoming supervisor asks to see the correction.',
  ),
  disputed(
    'Flight 42 is back. The first watch signed for a civil flight. The night clerk has the same number on a new slip without a date.',
    'New slip unverified',
    'Evelyn leaves the old signature on its own page. Tonight’s entry stays open.',
    [
      'Same service',
      'The airline signs a note linking the new slip to the earlier flight.',
      'Evelyn reunites the two halves of the passenger file.',
    ],
    [
      'Exercise entry',
      'The umpire confirms the number was reused for a night exercise entry.',
      'The earlier passenger flight keeps its own line.',
    ],
  ),
  disputed(
    'One desk says three flights. Another counts two. A third counts crews instead of aircraft. The colonel wants the aircraft total.',
    'Total disputed',
    'Mae reports the disagreement. The colonel puts a dash in the total box.',
    [
      'Two aircraft',
      'The offices sign a joint return listing two aircraft and three crews.',
      'The extra crew was riding along. Mae gets her line back.',
    ],
    [
      'Three aircraft',
      'All offices sign the corrected list of three separate aircraft.',
      'Three entries go on the board under one signature.',
    ],
  ),
  settled(
    'Boston’s correction changes the crew chief’s name. The aircraft count and flight number are unchanged. What belongs in the amendment?',
    'Crew name only',
    'Aircraft count',
    'Flight number',
    'Ray finds the new crew chief a clean nameplate.',
    'Boston spells the new surname aloud.',
  ),
  disputed(
    'North counted two aircraft. Boston says its second message was a correction. Both copies say ORIGINAL. The clerk who sent them is off duty.',
    'Count disputed',
    'Neither office gets to settle the argument by speaking louder.',
    [
      'One aircraft',
      'The clerk returns with a carbon marked REPLACES FIRST MESSAGE.',
      'Mae leaves one entry on the board.',
    ],
    [
      'Two aircraft',
      'The airline signs for two separate aircraft. Boston retracts the correction.',
      'The colonel adds a second chalk mark.',
    ],
  ),
  disputed(
    'East reports the exercise is over. Boston is still taking exercise calls. No signed closing time appears on the board.',
    'End unconfirmed',
    'Evelyn tells the press office it is too early to announce an ending.',
    [
      'Exercise over',
      'The umpire reads the signed closing order. Boston is handling paperwork.',
      'The press office releases a short statement.',
    ],
    [
      'Exercise continues',
      'East corrects its message. Only the local staff meeting ended.',
      'The duty officer tears a premature headline in half.',
    ],
  ),
  settled(
    'The page is stamped COPY. A later pencil note calls it the original. Ray’s ledger lists the original as still out on loan.',
    'File as copy',
    'File as original',
    'Destroy page',
    'Ray numbers the replacement and leaves room for the original.',
    'The borrowing office still has the original.',
  ),
  disputed(
    'The three reports agree on the flight list. One clerk says the briefing was broadcast. The studio log ends before the scheduled announcement.',
    'Broadcast unverified',
    'Evelyn keeps the broadcast separate from the signed flight list.',
    [
      'Broadcast aired',
      'The studio plays a recording of the announcement going out over the air.',
      'The colonel hears his own voice on the tape.',
    ],
    [
      'Broadcast held',
      'The producer confirms she held the bulletin for a correction.',
      'The colonel gets a chance to change a sentence.',
    ],
  ),
  settled(
    'North withdraws its second message in writing. The first message still stands. The third was a carbon of the withdrawn second message.',
    'Keep first only',
    'Keep first and third',
    'Withdraw all three',
    'Mae pins the withdrawal to both copies before they can circulate again.',
    'The clerk confirms the third page is a carbon.',
  ),
  disputed(
    'Three reports remain at midnight. Two are signed. The third bears an unreadable scrawl. The captain asks if he can sign off the whole board.',
    'One item still open',
    'The clock strikes twelve. The new crew takes over with one honest question still on the wall.',
    [
      'All three signed',
      'The last clerk returns, identifies her signature and countersigns the page.',
      'Every desk answers. The captain signs the board and hands you the pencil.',
    ],
    [
      'Third withdrawn',
      'North recalls the third entry in writing. Both remaining reports are signed.',
      'The last eraser squeaks across the wall. The captain signs for two.',
    ],
  ),
]
export function dossier(number, variant, called) {
  const file = files[number - 1]
  const reply = file.replies?.[variant]
  const [finding, extra, consequence] =
    called && reply ? reply : [file.choices[0], called ? file.callback : '', file.consequence]
  return { note: file.note, choices: file.choices, finding, extra, consequence, disputed: Boolean(reply) }
}
