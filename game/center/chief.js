import { project, activeReports, eventAt, canCompare } from './model.js'

// The chief can move the crew and transfer duty. The player keeps control of
// the priority order, the director action, the intercom and the reel copy.
export function suggest(state) {
  let best = -Infinity,
    result
  const checks =
    canCompare(state) && activeReports(state).some((r) => r.flag && r.work[2]) ? [false, true] : [false]
  const urgent = activeReports(state)
    .filter((r) => r.due <= state.turn)
    .map((r) => r.id)
  for (const duty of ['A', 'B']) {
    if (eventAt(state).lock === duty) continue
    for (const compare of checks)
      for (let x = 1; x <= 4; x++)
        for (let y = 1; y <= 4; y++)
          for (let z = 1; z <= 4; z++) {
            const crew = [x, y, z, state.total - x - y - z]
            if (crew[3] < 1 || crew[3] > 4) continue
            const proposal = { crew, duty, compare }
            const trial = project({ ...state, ...proposal })
            const left = activeReports(trial.s)
            const value =
              trial.gain * 1200 -
              trial.late.length * 700 -
              left.reduce(
                (n, r) =>
                  n +
                  (urgent.includes(r.id) ? 65 : 38) *
                    (r.work.reduce((a, b) => a + b, 0) + (r.flag ? 2 - (r.review || 0) : 0)),
                0,
              ) -
              trial.s.heat.reduce((n, h) => n + h * 0.12 + Math.max(0, h - 80) * 0.6, 0) -
              crew.reduce((n, v, i) => n + Math.abs(v - state.crew[i]), 0) * 0.8 -
              Number(duty !== state.active) * 1.6 -
              Number(compare)
            if (value > best) {
              best = value
              result = { proposal, trial }
            }
          }
  }
  return result
}
