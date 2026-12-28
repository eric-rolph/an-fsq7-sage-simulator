// Original intercom dialogue and synthetic switch, line and room sounds.
// Speech rendered locally with Kokoro-82M v1.0 (Apache 2.0), kokoro-onnx 0.6.1.
// Evelyn uses af_heart / af_sky, Mae af_kore / af_bella, Ray am_michael / am_onyx.
// https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md
// https://github.com/thewh1teagle/kokoro-onnx

// In and out points in seconds, followed by the caption for each performance.
const clips = {
  open0: [0, 3.696, 'Evelyn', 'Boston, you have the watch. That first unknown is yours.'],
  open1: [3.696, 7.777, 'Mae', 'The relief crew is snowed in. I’ve got two sectors on the line.'],
  open2: [7.777, 12.262, 'Ray', 'Cuba on every radio in the building. Keep your head, Boston.'],
  new: [12.262, 14.017, 'Evelyn', 'New track on the board.'],
  crowd: [14.017, 16.178, 'Mae', 'Hold on. Both lines at once.'],
  id: [16.178, 18.957, 'Evelyn', 'Identification here. I’ll pull the file.'],
  liaison: [18.957, 20.733, 'Mae', 'I’ll get them on the other end.'],
  reply: [20.733, 22.573, 'Evelyn', 'I’ve got an answer for you.'],
  call: [22.573, 24.264, 'Mae', 'Boston, take this down.'],
  known: [24.264, 26.254, 'Evelyn', 'Copy the identification.'],
  unknown: [26.254, 28.798, 'Ray', 'Unknown passed up to command.'],
  help: [28.798, 30.575, 'Mae', 'I’ve got rescue on the line.'],
  handoff: [30.575, 32.18, 'Mae', 'They’ve taken the handoff.'],
  wrong: [32.18, 34.746, 'Evelyn', 'Boston, they’re challenging that report.'],
  clock: [34.746, 37.226, 'Ray', 'Command’s waiting on your word.'],
  move: [37.226, 39.067, 'Evelyn', 'I can spare a controller.'],
  warm: [39.067, 41.91, 'Ray', 'Computer room here. We’re running hot.'],
  switch: [41.91, 44.625, 'Ray', 'Stand by. Changing computers.'],
  ready: [44.625, 46.252, 'Ray', 'Back on the air.'],
  chief: [46.252, 48.903, 'Evelyn', 'Director, you’re wanted on the command line.'],
  relief: [48.903, 51.34, 'Mae', 'Your relief is here. I’ll take the phones.'],
  end: [51.34, 54.845, 'Evelyn', 'They’ve got the watch. Let’s go see if we can get a call home.'],
  bulletin: [54.845, 57.09, 'Mae', 'Wait. There’s more on that last call.'],
}

export const dialogue = Object.fromEntries(
  Object.entries(clips).map(([key, [, , speaker, text]]) => [key, { speaker, text }]),
)

// Keep the decoded track across watches while the player is on this page.
let ctx, recording
let retryAt = 0

export class SectorVoice {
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
        recording = fetch(new URL('./audio/sector.mp3', import.meta.url))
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
