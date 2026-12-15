import { traffic } from './traffic.js'

const lookupFiles = [3, 5, 8, 10, 12]

// The filing clock advances for every report together. Their order survives
// a change of minute, a replay, or a pause while the player reads the glass.
export function lookup(s, c) {
  if (!c || !lookupFiles.includes(c.id) || c.kind === 'final' || c.targets.length !== 1) return null

  const picture = traffic(s.key, s.time, s.level)
  const target = picture.find((r) => r.id === c.targets[0])
  if (!target) return null
  const office = target.kind[0].toUpperCase() + target.kind.slice(1)
  const reports = picture.filter((r) => r.kind === target.kind).sort((a, b) => a.value - b.value)
  const rank = reports[0] === target ? 'Oldest' : reports.at(-1) === target ? 'Latest' : 'Middle'
  const instruction = {
    Oldest: 'filed first',
    Latest: 'filed last',
    Middle: 'filed between the other two',
  }
  return {
    tag: office + ' · ' + rank,
    text: 'Mark the ' + office + ' report ' + instruction[rank] + '.',
    hint: 'Use the ' + office + ' key to isolate that office. Compare the times on the bottom row.',
    short: office,
  }
}
