import { duties } from './sector-duties.js'
import { SHIFT } from './picture-model.js'

// Show only reports a Boston operator could have received by this tick.
// Read the dated incident, never the current occupant of a reused number
// or the sealed identity. These lines need no extra journal commands.
function watchAfterFlight(c) {
  const f = c.flight
  const pilots = f.planes.slice(1)
  const away = pilots.filter((p) => p.late)
  if (away.length === 2) return 'Both fighters had to divert. The next watch is covering the extra work.'
  if (away.length === 1) {
    const other = pilots.find((p) => !p.late)
    return away[0].name + ' landed at another field. ' + other.name + ' got home.'
  }
  if (f.alarm && !f.covered) return 'The next sector was late taking ' + c.id + '. Boston covered the gap.'
  if (!f.known) return 'Both pilots got home. The space for ' + c.id + '’s identity is still blank.'
  return (
    'Both pilots got home. The watch entered ' +
    c.id +
    ' as a ' +
    (f.identity === 'ours' ? 'US aircraft.' : 'Soviet bomber.')
  )
}

// The desk already carries the job names and clock. Keep the line below
// them about a particular person or a specific cost of what just happened.
export function watchSituation(s) {
  const a = s.tour
  const d = a.director
  const today = d.history.filter((j) => j.day === s.watch)
  const last = s.crisis?.book.at(-1)
  const report = s.reports?.at(-1)
  if (last?.day === s.watch && !last.closed && last.review) {
    if (last.review === 'relief')
      return 'The relief pilot is taking over. Boston still needs a look at the markings.'
    if (last.review === 'north')
      return 'Two crews are comparing the last plot in one sector with the first in the other.'
    return 'Identification is checking the late departures. The base still owes us an answer.'
  }
  if (a.shift === 0 && today.length === 2) {
    const transfer = today.find((j) => j.desk === 'phones')
    const standby = today.find((j) => j.desk === 'service')
    if (!transfer?.ok) return 'Both centers counted 47. Jean left the discrepancy in the book for Ruth.'
    if (!standby?.ok) return 'The next center took 47. Frank left the standby checks open for Jo.'
    return last?.flight?.cost
      ? 'The next center took 47. Ruth’s crew is coming in short on sleep after the check on 59.'
      : 'The next center took 47. Frank signed off on the standby before relief.'
  }
  if (
    last?.day === s.watch &&
    last.closed &&
    last.flight?.seat === 'report' &&
    !last.flight.archived &&
    last.closed >= a.shift * SHIFT &&
    (!report || report.at <= last.closed)
  )
    return watchAfterFlight(last)
  if (
    report?.day === s.watch &&
    report.ids?.length &&
    !report.ok &&
    s.world.backlog.some((m) => m.id === report.ids[0])
  ) {
    return 'Division returned the report on ' + report.ids[0] + '. Records has the discrepancy.'
  }
  if (today.length === 2 && today.some((j) => !j.ok)) {
    const missed = today.find((j) => !j.ok)
    return duties[missed.day].jobs[missed.index].loss
  }
  // Public news stays out of the room until the corresponding wire item.
  // A shift may begin hours before a bulletin reaches Boston.
  switch (s.watch) {
    case 0:
      if (s.serial < 2) return 'Jean has a track from two radar sites. Al has the flight plans.'
      return a.team === 0
        ? 'Jean needs the other center to read back 47 before she can let it go.'
        : 'Two tracks carried the same flight name this morning. Ruth wants a receipt for every transfer.'
    case 1:
      return 'Bill is checking the times. An aircraft can cross the boundary between two counts.'
    case 2:
      return 'The trainees need to tell an exercise track from a real return before they take a console.'
    case 3:
      return 'An amended departure can put a friendly aircraft on the board under the wrong name.'
    case 4:
      return 'The weekend patrols change at different times. Only one pilot may be free for a check.'
    case 5:
      return 'The next center has to accept a track before Boston can stop watching it.'
    case 6:
      if (s.wire < 6) return 'The chief has kept two extra operators for the evening. Nobody has said why.'
      return s.crisis?.reliefCrew
        ? 'Mae’s controllers stayed late. The patrols now overlap at the change of watch.'
        : 'US fighters are moving to other fields. A missing flight plan alone tells us very little.'
    case 7:
      return 'Ruth has new departure fields for the patrols. A crew coming home may look like an unknown.'
    case 8:
      if (s.wire < 8) return 'A receipt can be withdrawn. Bill keeps a copy of every outgoing track.'
      return s.crisis?.crossCheck
        ? 'Both sectors now keep the earlier plots together. Course checks will come back sooner.'
        : 'NORAD is on alert. Division wants to know which sector has each crossing.'
    case 9:
      return s.crisis?.crossCheck
        ? 'Both desks can see the earlier plots now. They may be the only record of a turn in cloud.'
        : 'Cloud cover is closing in. A pilot may see the wings and miss the markings.'
    case 10:
      return 'Evelyn kept the first night’s log. She knows how easily two tracks can acquire the same name.'
    case 11:
      if (s.crisis?.reliefCrew && s.crisis.crossCheck)
        return 'The patrols overlap and the sectors share their old plots. Both overtime crews bought us time.'
      if (s.crisis?.reliefCrew)
        return 'The patrols overlap. The nearest pilot has longer to stay, but the old plots are still in two files.'
      if (s.crisis?.crossCheck)
        return 'The sectors share their old plots. Course checks are faster, but the patrols still change on the hour.'
      return 'Bill needs a name for every change. The briefing will go ahead with whatever Boston can confirm.'
    case 12:
      if (s.wire < 12)
        return 'Ruth needs a list of the tracks Boston still owns. The alert is still in force.'
      return 'Moscow has agreed to remove the missiles. Jean still needs to know who has each aircraft.'
  }
}

// Day 13's signed list is evidence of who took responsibility at transfer,
// even though the aircraft themselves may have left by midnight.
export function lastTransfer(s) {
  const r = s.reports?.find((r) => r.day === 12)
  if (!r?.ids?.length)
    return 'Jean has no final transfer sheet. The two centers will have to compare their lists.'
  if (!r.ok)
    return 'Division returned the last transfer. Jean keeps the circuit open until the next center reads its list back.'
  const names =
    r.ids.length > 2 ? r.ids.slice(0, -1).join(', ') + ' and ' + r.ids.at(-1) : r.ids.join(' and ')
  const check = s.tour.director.history.filter((j) => j.day === 12)
  const keep = 'Boston kept tracks ' + names + ' on the final transfer. '
  if (check.some((j) => j.desk === 'records' && !j.ok))
    return keep + 'Jean still has to find an operator for each open entry.'
  if (check.some((j) => j.desk === 'phones' && !j.ok))
    return keep + 'Bill left the other sector on the line to check the outgoing flights.'
  if (check.length < 2) return keep + 'Jean needs the rest of the handover.'
  return (
    keep +
    (r.corrected ? 'The correction reached both centers. ' : '') +
    'Jean has a name beside every track on the sheet.'
  )
}
