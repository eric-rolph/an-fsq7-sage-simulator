// In and out points in seconds, followed by the caption for each performance.
const clips = {
  opening0: [
    0,
    5.51,
    'Evelyn',
    'Boston, six o’clock. Three offices, one board. Let’s see if we can keep them in agreement.',
  ],
  opening1: [
    5.51,
    9.697,
    'Mae',
    'It’s eight. The relief bus is stuck in the snow. Looks like we’re staying.',
  ],
  opening2: [
    9.697,
    15.164,
    'Ray',
    'Ten o’clock, Boston. One hour before the conference. Keep that board honest.',
  ],
  first: [15.164, 19.137, 'Mae', 'First call. Pick the report on the glass. I’ll read you the slip.'],
  conflict: [19.137, 22.535, 'Evelyn', 'Those two statements disagree. We can leave it open.'],
  callback: [22.535, 24.567, 'Mae', 'I’ve got the clerk on the other line.'],
  amend: [24.567, 28.264, 'Ray', 'Correction coming in. Take a look before you sign.'],
  late: [28.264, 30.872, 'Mae', 'That one’s overdue. We can still get it in.'],
  crowded: [30.872, 33.822, 'Evelyn', 'Three calls waiting. Take the one that can’t wait.'],
  backlog: [33.822, 38.222, 'Ray', 'The paperwork’s piling up downstairs. Could you spare somebody?'],
  warm: [38.222, 40.916, 'Ray', 'It’s getting warm in the machine room.'],
  pass: [40.916, 43.887, 'Evelyn', 'Command has the same picture. Nicely done.'],
  bad: [43.887, 47.476, 'Ray', 'That copy came back. Read the last line again.'],
  rush: [47.476, 49.573, 'Mae', 'Hold on, Boston. Two at once.'],
  side: [49.573, 52.714, 'Mae', 'Personal call on line two. Have you got a moment?'],
  final: [52.714, 56.347, 'Evelyn', 'Last fifteen minutes, Boston. Let’s bring this watch home.'],
  end0: [56.347, 60.811, 'Ray', 'The first shift just got its coats. I’ve saved you a cup of coffee.'],
  end1: [60.811, 64.422, 'Mae', 'I can see the bus. About time. I’ll stay for the handover.'],
  end2: [64.422, 68.46, 'Evelyn', 'The captain has the final sheet. We’re off the air, Boston. Good night.'],
  retry: [68.46, 72.433, 'Ray', 'The board’s still a little thin. We can run that hour again.'],
  record: [72.433, 75.106, 'Mae', 'Nobody left on hold. Imagine that.'],
  filed: [75.106, 78.055, 'Ray', 'I’ve got your slip. It’s going upstairs.'],
  signed: [78.055, 80.237, 'Evelyn', 'Signed and on the board, Boston.'],
  thanks: [80.237, 82.504, 'Mae', 'That’ll mean a lot to them. Thank you.'],
  standby: [82.504, 85.048, 'Mae', 'Line’s clear. I’ll call you when I need you.'],
  edition: [
    85.048,
    89.769,
    'Evelyn',
    'The evening paper has room for both notices. Can you get them signed in time?',
  ],
  printed: [89.769, 92.889, 'Ray', 'You made the edition! They’re running it now.'],
  slipped: [92.889, 96.948, 'Ray', 'The paper went to press. We still need the regular copies.'],
  move: [96.948, 99.834, 'Mae', 'Relief is on the way. Give them a few seconds.'],
  closing: [99.834, 102.975, 'Evelyn', 'Last call. Get me the signed copy before the hour.'],
}

export const dialogue = Object.fromEntries(
  Object.entries(clips).map(([key, [, , speaker, text]]) => [key, { speaker, text }]),
)

// Keep the decoded track across watches while the player is on this page.
let ctx, recording
let retryAt = 0

export class LiveVoice {
  serial = 0

  constructor(mix) {
    this.mix = mix
  }

  async unlock() {
    if (navigator.userActivation?.hasBeenActive === false) return false
    try {
      if (!ctx) {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
        if (!Audio) return false
        try {
          ctx = new Audio({ sampleRate: 24000 })
        } catch {
          ctx = new Audio()
        }
      }
      if (!recording && performance.now() >= retryAt) {
        recording = fetch(new URL('./audio/live.mp3', import.meta.url))
          .then(async (response) => response.ok && ctx.decodeAudioData(await response.arrayBuffer()))
          .catch(() => null)
          .then((buffer) => {
            if (!buffer) {
              recording = null
              retryAt = performance.now() + 10000
            }
            return buffer
          })
      }
      if (ctx.state !== 'running') await ctx.resume()
      return true
    } catch {
      // Captions are available even when audio playback is blocked.
      return false
    }
  }

  async play(key) {
    if (document.hidden || !Object.hasOwn(clips, key)) return
    this.stop()
    const request = this.serial
    const started = performance.now()
    if (!(await this.unlock())) return
    const buffer = await recording
    // Drop a delayed call if a new one arrived or the player muted the desk.
    if (!buffer || request !== this.serial || document.hidden || performance.now() - started > 5000) return
    const [start, end] = clips[key]
    const source = ctx.createBufferSource()
    const level = ctx.createGain()
    source.buffer = buffer
    level.gain.value = 0.71
    source.connect(level).connect(ctx.destination)
    this.active = { source, level }
    source.onended = () => {
      if (this.active?.source !== source) return
      this.active = null
      this.mix?.setSpeech(false)
    }
    source.start(ctx.currentTime + 0.025, start, end - start)
    this.mix?.setSpeech(true)
  }

  stop() {
    this.serial++
    if (!this.active) return
    const { source, level } = this.active
    this.active = null
    this.mix?.setSpeech(false)
    source.onended = null
    const now = ctx.currentTime
    level.gain.setTargetAtTime(0, now, 0.003)
    source.stop(now + 0.015)
  }
}
