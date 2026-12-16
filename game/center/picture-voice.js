// Fictional watch dialogue rendered locally with the synthetic cast.
// See audio/CREDITS.txt for the models and docs/WATCH_VOICES.md for production notes.
export const recording = './audio/picture.mp3?v=1'

// Each entry is [start in seconds, end in seconds, speaker, caption].
export const clips = {
  'first': [0.0, 3.4192, 'Jean', 'You have the scope. See the diamond? That’s forty-seven.'],
  'identified': [3.4192, 7.1056, 'Al', 'Forty-seven, I have it. Air Force two six one.'],
  'posted': [7.1056, 9.3577, 'Jean', 'There it is. Got it on my board too.'],
  'second': [9.3577, 12.4395, 'Al', 'Wait a minute. I’ve got two numbers for the same flight.'],
  'third': [12.4395, 15.4177, 'Jean', 'They haven’t taken it yet. Boston still has the watch.'],
  '0-new': [15.4177, 16.7687, 'Al', 'See that new one?'],
  '1-new': [16.7687, 18.0907, 'Ruth', 'There. Just came up.'],
  '2-new': [18.0907, 19.3627, 'Evelyn', 'Take a look at your scope.'],
  '0-rush': [19.3627, 21.2347, 'Jean', 'Al, hang on. There’s another one.'],
  '1-rush': [21.2347, 23.2857, 'Bill', 'Wait, wait. Which one do you want first?'],
  '2-rush': [23.2857, 25.5236, 'Mae', 'Evelyn? I’ve got two here.'],
  '0-watch': [25.5236, 28.0818, 'Jean', 'Midnight already? All right, we’ve got it.'],
  '1-watch': [28.0818, 30.1694, 'Ruth', 'Morning. What’ve you got for me?'],
  '2-watch': [30.1694, 32.3904, 'Evelyn', 'Evening watch. Let me have that headset.'],
  'address': [32.3904, 34.5544, 'Mae', 'Listen. Kennedy’s on the air.'],
  'saturday': [34.5544, 37.2214, 'Bill', 'Upstairs again. They want another summary.'],
  'sunday': [37.2214, 39.8594, 'Ruth', 'Well, thank God. We’re still on watch, though.'],
  '0-new2': [39.8594, 41.1904, 'Jean', 'That one just came in.'],
  '1-new2': [41.1904, 42.5694, 'Bill', 'Say, you got that one?'],
  '2-new2': [42.5694, 44.4533, 'Mae', 'There’s one more on the board.'],
  '0-rush2': [44.4533, 46.1183, 'Al', 'One at a time, Jean!'],
  '1-rush2': [46.1183, 48.1885, 'Ruth', 'Bill? I need a hand here.'],
  '2-rush2': [48.1885, 49.9468, 'Evelyn', 'Hang on, Mae. I’m coming.'],
  '0-watch2': [49.9468, 52.1244, 'Al', 'Al here. Nights are on.'],
  '1-watch2': [52.1244, 53.4254, 'Bill', 'I’ll take it from here.'],
  '2-watch2': [53.4254, 55.4483, 'Mae', 'Mae here. You’re relieved.'],
}

// Use the same cast as the longer intercom reel. Only desk calls that
// match the current watch belong here. No file, name or answer is spoken
// until the player has committed the entry.
export function deskCue(s, modal) {
  const team = s.tour.team
  const cue = (name) => team + '-' + name
  if (modal === 'machine') return cue('warm')
  if (modal || s.tour.auto || s.done) return null
  const t = s.queue.find((q) => q.serial === s.active) ?? s.queue[0]
  const r = s.outcome
  if (r) {
    if (r.serial <= 3) return null
    if (!r.ok) return cue(r.serial % 2 ? 'wrong' : 'wrong2')
    if (r.ruling === 'transfer') return cue('handoff')
    if (r.kind === 'identity') return cue(r.ruling === 'post' ? 'known' : 'unknown')
    return null
  }
  if (!t || t.serial <= 3 || t.paper) return null
  if (t.review && !t.marks.length) return cue(t.serial % 2 ? 'amend' : 'amend2')
  if (t.ready == null || t.ready > s.time || ['exercise', 'summary'].includes(t.kind)) return null
  const pass = t.kind === 'pass'
  const desk = pass ? 'call' : 'reply'
  if (s.world.fatigue[pass ? 1 : 0] >= 55) return cue(desk + '-tired')
  if (s.queue.length > 1 || t.due - s.time < 8) return cue(desk + '-busy')
  return t.serial % 3 === 0 ? cue(desk + (t.serial % 2 ? '' : '2')) : null
}
