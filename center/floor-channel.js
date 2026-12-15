// Original dramatization. Sources for the writing are in docs/WATCH_VOICES.md.
// The simulation owns the clock. Speech can be missed, muted or replayed
// without changing evidence, the order journal, or the crew's decisions.
import { clips } from './watch-floor.js'

export function conversation(s) {
  const a = s.tour
  const p = a.alert
  if (p?.kind === 'flight' && s.tracks.some((t) => t.id === p.id && t.serial === 3))
    return ['mercy-in', 'mercy-out']
  // Reopening Detail after taking over keeps the original conversation.
  if ((!p || p.kind === 'assignment' || p.kind === 'wire') && a.director?.active) {
    const key = 'detail-' + a.director.active.day
    return [key + 'a', key + 'b']
  }
  return []
}

export function transcript(s) {
  const keys = conversation(s)
  if (!keys.length) return ''
  return `<div class="exchange"><div>${keys
    .map((key) => {
      const [, , speaker, line] = clips[key]
      return `<div data-clip="${key}"><b>${speaker}</b><span>${line}</span></div>`
    })
    .join(
      '',
    )}</div><button class="console-key" data-do="hear" aria-label="Replay conversation">Replay</button></div>`
}

export function spoken(keys) {
  return keys.map((k) => ({ key: k, speaker: clips[k][2], text: clips[k][3] }))
}

export function floorKeys(team, event, alternate = false) {
  const id = event.voice
  if (event.intercom === 'ames') return ['0-ames', '0-amesPilot']
  if (event.intercom === 'amesID') return ['0-amesID']
  const cues = { returning: 'amend', relayed: 'call' }
  const cue = event.intercom || (/^day\d+$/.test(id) ? 'open' : id)
  const key = team + '-' + (cues[cue] || cue)
  if (alternate && Object.hasOwn(clips, key + '2')) return [key + '2']
  return Object.hasOwn(clips, key) ? [key] : []
}

// Keep both sides of a call together, even if another reply arrives while
// the first is still loading. Explicit replay or leaving the desk cancels it.
export class FloorChannel {
  serial = 0
  async unlock() {
    if (navigator.userActivation?.hasBeenActive === false) return false
    try {
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext
        if (!Ctx) return false
        this.ctx = new Ctx()
      }
      if (!this.recording) {
        this.recording = fetch(new URL('./audio/watch-floor.mp3', import.meta.url))
          .then(async (r) => (r.ok ? this.ctx.decodeAudioData(await r.arrayBuffer()) : null))
          .catch(() => null)
      }
      if (this.ctx.state !== 'running') await this.ctx.resume()
      return true
    } catch {
      return false
    }
  }
  async play(keys, onLine = () => {}, reply = false) {
    if (reply && this.replies) {
      this.replies.push(...keys)
      return
    }
    this.stop()
    if (document.hidden || !keys.length) return
    const lines = [...keys]
    if (reply) this.replies = lines
    const stamp = this.serial,
      at = performance.now()
    const buffer = (await this.unlock()) ? await this.recording : null
    if (stamp !== this.serial) return
    if (!buffer || document.hidden || performance.now() - at > 4000) {
      if (!buffer) this.recording = null
      this.replies = null
      onLine(null)
      return
    }
    const next = (i) => {
      if (stamp !== this.serial || document.hidden) return
      this.active = null
      if (i === lines.length) {
        this.replies = null
        onLine(null)
        return
      }
      const key = lines[i]
      const [start, end] = clips[key]
      const source = this.ctx.createBufferSource(),
        level = this.ctx.createGain()
      source.buffer = buffer
      level.gain.value = 0.75
      source.connect(level).connect(this.ctx.destination)
      this.active = { source, level }
      source.onended = () => next(i + 1)
      onLine(key)
      source.start(this.ctx.currentTime + (i ? 0.07 : 0), start, end - start)
    }
    next(0)
  }
  stop() {
    this.serial++
    this.replies = null
    if (!this.active) return
    const { source, level } = this.active
    this.active = null
    source.onended = null
    const now = this.ctx.currentTime
    level.gain.setTargetAtTime(0, now, 0.004)
    source.stop(now + 0.02)
  }
}
