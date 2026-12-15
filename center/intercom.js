// In and out points, in seconds, for the desk speaker recording.
const cues = {
  1: [0, 4.592],
  2: [4.592, 10.166],
  3: [10.166, 13.841],
  4: [13.841, 17.58],
  5: [17.58, 21.703],
  6: [21.703, 25.89],
  7: [25.89, 30.034],
  8: [30.034, 34.584],
  9: [34.584, 38.046],
  10: [38.046, 42.574],
  11: [42.574, 46.206],
  12: [46.206, 50.415],
  13: [50.415, 55.135],
  14: [55.135, 59.578],
  15: [59.578, 63.573],
  16: [63.573, 67.227],
  17: [67.227, 71.798],
  18: [71.798, 75.686],
  19: [75.686, 79.084],
  20: [79.084, 82.673],
  21: [82.673, 85.559],
  22: [85.559, 88.679],
  23: [88.679, 92.568],
  class: [92.568, 94.707],
  storm: [94.707, 97.016],
  home: [97.016, 99.518],
  miss: [99.518, 101.849],
  repeat: [101.849, 103.604],
}

export class Intercom {
  serial = 0

  // Permission and the single download are deferred until a player gesture.
  async unlock() {
    try {
      if (!this.ctx) {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
        if (!Audio) return false
        try {
          this.ctx = new Audio({ sampleRate: 24000 })
        } catch {
          this.ctx = new Audio()
        }
        this.recording = fetch(new URL('./audio/intercom.mp3', import.meta.url))
          .then(async (response) => response.ok && this.ctx.decodeAudioData(await response.arrayBuffer()))
          .catch(() => null)
      }
      if (this.ctx.state !== 'running') await this.ctx.resume()
      return true
    } catch {
      // The printed work order remains available without audio.
      return false
    }
  }

  async play(key) {
    if (!Object.hasOwn(cues, key) || document.hidden) return
    if (!this.ctx && navigator.userActivation && !navigator.userActivation.isActive) return
    this.stop()
    const request = this.serial
    const started = performance.now()
    if (!(await this.unlock())) return
    const recording = await this.recording
    // A slow download must never play a call from a previous decision.
    if (!recording || request !== this.serial || document.hidden || performance.now() - started > 5000) return
    const [start, end] = cues[key]
    const source = this.ctx.createBufferSource()
    const level = this.ctx.createGain()
    level.gain.value = 0.71
    source.buffer = recording
    source.connect(level)
    level.connect(this.ctx.destination)
    this.active = { source, level }
    source.onended = () => {
      this.active = null
    }
    source.start(0, start, end - start)
  }

  stop() {
    this.serial++
    if (!this.active) return
    const { source, level } = this.active
    source.onended = null
    const now = this.ctx.currentTime
    level.gain.setTargetAtTime(0, now, 0.003)
    source.stop(now + 0.015)
    this.active = null
  }
}
