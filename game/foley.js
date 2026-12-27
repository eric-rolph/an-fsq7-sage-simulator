// Short stereo effects from the original Signal Arcade sessions. Times are
// seconds in the decoded recording. Each cue has gain, retrigger gap and takes.
const cuts = {
  "click": [0.087,0.068,[[0.07,0.087],[0.227,0.087],[0.384,0.087],[0.541,0.087]]],
  "select": [0.111,0.103,[[0.698,0.18],[0.948,0.152521],[1.170521,0.15825]]],
  "route": [0.103,0.121,[[1.398771,0.24],[1.708771,0.189917],[1.968687,0.24]]],
  "radio": [0.084,0.22,[[2.278688,0.142458],[2.491146,0.18],[2.741146,0.141313]]],
  "shutter": [0.147,0.3,[[2.952458,0.2115],[3.233958,0.159792],[3.46375,0.211208]]],
  "start": [0.122,0.7,[[3.744958,0.88],[4.694958,0.820542]]],
  "clear": [0.099,0.23,[[5.5855,0.213062],[5.868563,0.15925]]],
  "spawn": [0.086,0.3,[[6.097812,0.250167],[6.417979,0.207354],[6.695333,0.217188]]]
}

export class Foley {
  constructor(ctx, output) {
    this.ctx = ctx
    this.output = output
    this.active = new Set()
    this.turn = new Map()
    this.last = new Map()
    this.ready = this.load()
  }

  async load() {
    if (!this.ctx.decodeAudioData) return false
    try {
      const res = await fetch(new URL('./foley-e8cb1c1b9a.mp3', import.meta.url))
      if (!res.ok) return false
      const buffer = await this.ctx.decodeAudioData(await res.arrayBuffer())
      if (buffer.numberOfChannels !== 2 || buffer.duration < 6.9505) return false
      this.buffer = buffer
      return true
    } catch {
      // Recorded detail is optional. Keep the game's original sound intact.
      return false
    }
  }

  play(id, amount = 1, pan = 0, rate = 1) {
    const ctx = this.ctx
    if (!this.buffer || ctx.state !== 'running' || this.active.size >= 6 ||
        !(amount > 0) || !Object.hasOwn(cuts, id)) return false
    const [level, gap, takes] = cuts[id]
    const now = ctx.currentTime
    if (now - this.last.get(id) < gap) return false

    // Never feed audio choices back into the game's random stream.
    const index = this.turn.get(id) || 0
    const [start, length] = takes[index]
    let src, gain, position
    const release = () => {
      this.active.delete(src)
      src?.disconnect()
      gain?.disconnect()
      position?.disconnect()
    }
    try {
      src = ctx.createBufferSource()
      src.buffer = this.buffer
      src.playbackRate.value = Math.max(0.72, Math.min(1.35, rate))
      gain = ctx.createGain()
      gain.gain.value = level * Math.min(amount, 1.5)
      src.connect(gain)
      if (pan && ctx.createStereoPanner) {
        position = ctx.createStereoPanner()
        position.pan.value = Math.max(-1, Math.min(1, pan))
        gain.connect(position)
      }
      ;(position || gain).connect(this.output)
      src.onended = release
      this.active.add(src)
      src.start(now, start, length)
      this.turn.set(id, (index + 1) % takes.length)
      this.last.set(id, now)
      return true
    } catch {
      release()
      return false
    }
  }

  stop() {
    for (const src of this.active) {
      try { src.stop() } catch {}
      src.onended?.()
    }
    this.last.clear()
  }
}
