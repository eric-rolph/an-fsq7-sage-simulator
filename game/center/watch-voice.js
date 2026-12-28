// In and out points in seconds, followed by the caption for each performance.
const clips = {
  opening0: [0, 3.483, 'Evelyn', 'Two pictures, Boston. Yours and the wall. Make them agree.'],
  opening1: [3.483, 6.881, 'Mae', 'Snow’s held up our relief. We’re on for another hour.'],
  opening2: [6.881, 10.492, 'Ray', 'Boston, the whole country’s watching. No pressure.'],
  post: [10.492, 13.441, 'Evelyn', 'Find the lone plus. It needs a square on the wall.'],
  erase: [13.441, 17.031, 'Mae', 'Empty square. Check for a matching plus before you erase it.'],
  link: [17.031, 20.557, 'Ray', 'Same number, two places. Touch both copies.'],
  swap: [20.557, 23.869, 'Evelyn', 'The tags are crossed. Find the two that traded names.'],
  restore: [23.869, 28.312, 'Ray', 'A name’s missing. Mark VOID, then find the same number on tape.'],
  rush: [28.312, 29.875, 'Mae', 'They’re coming in together!'],
  warm: [29.875, 32.014, 'Ray', 'Machine’s running hot.'],
  move: [32.014, 33.364, 'Mae', 'Help’s on the way.'],
  line: [33.364, 35.247, 'Mae', 'Direct line. I’ve got it.'],
  filed: [35.247, 37.087, 'Ray', 'Computer’s on it.'],
  bad: [37.087, 38.714, 'Evelyn', 'Give that another look.'],
  signed: [38.714, 40.106, 'Mae', 'We’ve fixed the wall.'],
  hurry: [40.106, 42.203, 'Evelyn', 'Fifteen seconds to briefing.'],
  perfect: [42.203, 44.918, 'Ray', 'Every last one. The pictures match!'],
  missed: [44.918, 46.417, 'Mae', 'We didn’t get them all.'],
  end0: [46.417, 49.366, 'Ray', 'That’s the first watch. Coffee’s on me.'],
  end1: [49.366, 51.868, 'Mae', 'I see headlights! Here comes our relief.'],
  end2: [51.868, 54.562, 'Evelyn', 'They’ve got the picture. Good night, Boston.'],
  retry: [54.562, 57.405, 'Ray', 'Let’s roll the tape back and try again.'],
  splice: [57.405, 61.57, 'Ray', 'These films are out of step. Line up the squares and crosses.'],
  staff: [61.57, 63.859, 'Evelyn', 'Could you spare someone for the photograph?'],
  ready: [63.859, 66.36, 'Evelyn', 'Camera ready. I can spare someone now.'],
}

export const dialogue = Object.fromEntries(
  Object.entries(clips).map(([key, [, , speaker, text]]) => [key, { speaker, text }]),
)

// Keep the decoded track across watches while the player is on this page.
let ctx, recording
let retryAt = 0

export class WatchVoice {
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
        recording = fetch(new URL('./audio/watch.mp3', import.meta.url))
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
    if (!buffer || request !== this.serial || document.hidden || performance.now() - started > 2500) return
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
