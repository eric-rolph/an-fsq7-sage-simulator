// Local illustration coordinates. These simulated sites, scan resolution
// and coverage limits do not represent the 1962 Boston radar network.
// A track gate is centred on the predicted plot, never on the flight name.
const sites = [
  [339, 457, 540],
  [605, 523, 520],
  [273, 715, 385],
]
export function sampleSites(x, y) {
  const samples = []
  for (const [sx, sy, radius] of sites) {
    const distance = Math.hypot(x - sx, y - sy)
    if (distance > radius) continue
    const bearing = (Math.round((Math.atan2(y - sy, x - sx) * 180) / Math.PI) * Math.PI) / 180
    const range = Math.round(distance / 4) * 4
    samples.push([sx + range * Math.cos(bearing), sy + range * Math.sin(bearing)])
  }
  return samples
}

export function correlate(prediction, reports) {
  const { x, y } = prediction
  const matches = reports.filter(([px, py]) => Math.hypot(px - x, py - y) < 10)
  if (!matches.length) return { ...prediction, echoes: [] }
  const mean = (axis) => matches.reduce((sum, r) => sum + r[axis], 0) / matches.length
  return { ...prediction, x: mean(0), y: mean(1), echoes: matches }
}

export function observed(p) {
  const returns = sampleSites(p.x, p.y)
  return correlate(p, returns)
}
