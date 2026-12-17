import { crisisSky } from './crisis-sky.js'

// These checks use the same contacts, deadlines and orders as the original
// reports. Store the evidence at issue so that a returned report can be
// checked again even after the selected contacts have been marked REV.
export function instrumentReport(s, paper, pool) {
  const { day, form, changes, ids } = paper
  const mode = ['copies', 'receipt', 'recall'].includes(form) ? 'read' : 'mark'
  const instrument = { mode }
  paper.instrument = instrument
  paper.rows = []
  switch (form) {
    case 'count':
      for (const m of pool) if (!ids.includes(m.id)) m.code = 'RPT'
      paper.prompt =
        day === 1
          ? 'Division already has the RPT tracks. The RPT lever lets you hide them. Touch only the UNK diamonds.'
          : 'Division wants new unknowns before the President goes off the air. Send only the UNK diamonds. RPT tracks went in the last count.'
      break
    case 'drill':
      // The second exercise injects a practice plot alongside a live flight.
      // Only the practice track is synthetic. Never shift the real flight.
      if (day === 9) instrument.practicePair = [pool[0].id, pool[ids.length].id]
      paper.prompt =
        day === 2
          ? 'The exercise is over. Use EX to see the practice tracks as crosses. Touch each cross. Leave the live aircraft alone.'
          : 'The patrol is coming on. Clear the EX crosses. One practice track is flying alongside a live aircraft.'
      paper.reason =
        'The crew cleared ' +
        pool
          .filter((m) => ids.includes(m.id))
          .map((m) => m.code)
          .join(', ') +
        ' from the exercise. The live aircraft stayed on the scope.'
      paper.verb = 'Clear exercise'
      break
    case 'copies': {
      paper.prompt =
        day === 3
          ? 'The departure list is out of date. Touch each track and compare FILE with PLAN on the small tube. Mark any name that differs.'
          : day === 7
            ? 'The fighters have changed fields. Touch each track and compare FILE with PLAN. If AMEND appears, use it instead of PLAN. Mark the mismatches.'
            : 'One amendment cancels an earlier change. Compare FILE with the latest name on the small tube. AMEND takes precedence over PLAN. Mark only the mismatches.'
      instrument.plans = {}
      for (const m of pool) {
        const plan = changes[m.id] || m.code
        // On the 23rd the late sheet changes a name that used to fit.
        // On the 27th a second amendment restores a name already on file.
        if (day > 5 && m === pool[0]) instrument.plans[m.id] = [m.code, plan]
        else if (day === 11 && m === pool[ids.length]) instrument.plans[m.id] = [pool[0].code, plan]
        else instrument.plans[m.id] = [plan]
      }
      break
    }
    case 'receipt':
    case 'recall':
      instrument.receipts = {}
      for (const m of pool) {
        instrument.receipts[m.id] =
          form === 'recall' && m === pool[0] ? 'WDRN' : changes[m.id] === 'OUT' ? 'YES' : 'NONE'
      }
      paper.prompt =
        form === 'receipt'
          ? 'Touch each flight to check its receipt on the small tube. RCPT YES means the next center has it. Mark the flights with NONE for Boston.'
          : 'The next center withdrew a receipt. Touch each flight and read RCPT on the small tube. Mark NONE and WDRN for Boston. YES belongs to the other center.'
      break
    case 'double': {
      // The old tracks arrived with earlier plots from the other sector.
      // Recover the points along the same paths, even for a contact which
      // has only just entered the Boston register. Short histories here
      // would make both copies of a flight look equally new.
      const sky = crisisSky(s, {})
      instrument.history = {}
      for (const m of pool) {
        if (ids.includes(m.id) || m === pool[4]) continue
        instrument.history[m.id] = sky.plot(m.slot, { ...m, at: s.time - 48 }).trail
      }
      paper.prompt =
        day === 4
          ? 'Each name belongs to the plane with an earlier trail of dots. Check RD for radar history. Touch the fresh return in each pair to clear its borrowed name.'
          : 'Two names appear twice. Use RD to find the fresh return in each pair and clear its name. One more new arrival has a name of its own. Leave it alone.'
      break
    }
  }
}

const instrument = (t) => t?.paper?.instrument
export const reportKind = (t) => instrument(t)?.mode ?? null
export const reportCode = (t, m) => m.code

// The digital display has two columns of five characters. Preserve the
// sixth character of ANG designations in the same way as the FILE row.
function field(key, value) {
  const pair = [[key, value.slice(0, 5)]]
  if (value.length > 5) pair.push(['', value.slice(5)])
  return pair
}

export function reportEvidence(s, t, id) {
  const data = instrument(t)
  if (!id || s.selected !== id || data?.mode !== 'read') return []
  const receipt = data.receipts?.[id]
  if (receipt) return [['RCPT', receipt]]
  const plan = data.plans?.[id]
  if (!plan) return []
  return plan.flatMap((value, i) => field(i ? 'AMEND' : 'PLAN', value))
}

// RD on a double shows the history supplied at handoff. Keep the index
// alternative tied to exactly the same evidence as the drawn dots.
export function reportHistory(t, m) {
  const history = instrument(t)?.history
  if (!history || !t.paper.pool.includes(m.id)) return ''
  return history[m.id] ? 'Earlier plots' : 'Fresh return'
}

export function reportPlot(t, m, plot) {
  if (!reportHistory(t, m)) return plot
  const earlier = instrument(t).history[m.id]
  if (!earlier) return { ...plot, trail: [] }
  if (plot.trail?.length >= 6) return plot
  return { ...plot, trail: earlier }
}

export function practiceFormation(t, records) {
  const pair = instrument(t)?.practicePair
  if (!pair) return
  const [practice, live] = pair.map((id) => records.find((p) => p.id === id))
  if (!practice || !live) return
  // Keep the formation together as it moves. Offset the simulated point
  // toward the center so both locators fit even at the rim.
  const a = Math.atan2(500 - live.y, 500 - live.x)
  const dx = 32 * Math.cos(a),
    dy = 32 * Math.sin(a)
  Object.assign(practice, {
    x: live.x + dx,
    y: live.y + dy,
    dx: live.dx,
    dy: live.dy,
    trail: live.trail?.map(([x, y]) => [x + dx, y + dy]),
  })
  practice.alongside = live.id
  live.alongside = practice.id
}
