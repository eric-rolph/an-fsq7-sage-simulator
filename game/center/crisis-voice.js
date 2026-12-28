// Original intercom dialogue and synthetic switch, line and room sounds.
// Speech rendered locally with Kokoro-82M v1.0 (Apache 2.0), kokoro-onnx 0.6.1.
// Evelyn uses af_heart / af_sky, Mae af_kore / af_bella, Ray am_michael / am_onyx.
// https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md
// https://github.com/thewh1teagle/kokoro-onnx

// In and out points in seconds, followed by the caption for each performance.
const clips = {
  day0: [0, 4.016, 'Evelyn', 'Eight o’clock, Boston. Pull up a chair. I’m on identification.'],
  day1: [4.016, 8.033, 'Mae', 'Mae on the phones. Somebody left a wedding ring by the switchboard.'],
  day2: [8.033, 12.198, 'Ray', 'Found the owner of that ring. Boy, was he glad to see me.'],
  day3: [12.198, 16.065, 'Evelyn', 'Friday night. We can hear the high school band from the parking lot.'],
  day4: [16.065, 19.292, 'Mae', 'Somebody’s got the ball game on. I’ll shut the door.'],
  day5: [19.292, 23.223, 'Ray', 'Sunday supper in a paper bag. There’s pie if you want it.'],
  day6: [23.223, 27.09, 'Evelyn', 'We heard the President at seven. Nobody’s touched the coffee since.'],
  day7: [27.09, 31.747, 'Mae', 'My sister just called from Miami. First time she’s ever called collect.'],
  day8: [31.747, 36.808, 'Ray', 'Everybody’s got a question about Cuba. I just tell ’em I fix computers.'],
  day9: [36.808, 41.209, 'Evelyn', 'They’ve got the U.N. debate on downstairs. Nobody wants to miss a word.'],
  day10: [41.209, 45.396, 'Mae', 'My boy asked if I’d be home for breakfast. I told him I’d try.'],
  day11: [45.396, 49.263, 'Ray', 'Quietest Saturday night I’ve ever heard in this building.'],
  day12: [49.263, 53.002, 'Evelyn', 'Moscow’s agreed. I heard somebody laugh in the hall tonight.'],
  overtime: [53.002, 54.97, 'Mae', 'I’ll call down for more coffee.'],
  worn: [54.97, 58.005, 'Ray', 'That machine could use some time in the shop.'],
  rest: [58.005, 59.888, 'Evelyn', 'Get some sleep. We’ll cover.'],
  returning: [59.888, 61.664, 'Mae', 'Good to hear your voice again.'],
  amend: [61.664, 64.763, 'Evelyn', 'This file’s back on my desk. Take another look.'],
  wire: [64.763, 66.924, 'Mae', 'Just in. I’ll read you the wire.'],
  exhausted: [66.924, 69.105, 'Evelyn', 'I’ve read the same line three times.'],
  relieved: [69.105, 71.735, 'Mae', 'Relief’s here. I’ll show them where we left off.'],
  service: [71.735, 73.981, 'Ray', 'I’ll put the shop crew on it.'],
  farewell: [73.981, 76.781, 'Evelyn', 'Go on home, Boston. I’ll turn out the light.'],
}

export const dialogue = Object.fromEntries(
  Object.entries(clips).map(([key, [, , speaker, text]]) => [key, { speaker, text }]),
)

// Keep the decoded track across watches while the player is on this page.
let ctx, recording
let retryAt = 0

export class CrisisVoice {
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
        recording = fetch(new URL('./audio/crisis.mp3', import.meta.url))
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
