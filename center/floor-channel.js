// Original dramatization. Sources for the writing are in docs/WATCH_VOICES.md.
// The simulation owns the clock. Speech can be missed, muted or replayed
// without changing evidence, the order journal, or the crew's decisions.
import { clips, joins, exchanges, recording } from './watch-floor.js'

export function conversation(s) {
  const a = s.tour
  const p = a.alert
  if (p?.kind === 'flight' && s.tracks.some((t) => t.id === p.id && t.serial === 3)) return exchanges.mercy
  // Reopening Detail after taking over keeps the original conversation.
  if ((!p || p.kind === 'assignment' || p.kind === 'wire') && a.director?.active) {
    return exchanges[a.director.active.day]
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

export function floorKeys(team, event, alternate = false, mood = '') {
  const id = event.voice
  if (event.intercom === 'ames') return ['0-ames', '0-amesPilot']
  if (event.intercom === 'amesID') return ['0-amesID']
  const cues = { returning: 'amend', relayed: 'call' }
  const cue = event.intercom || (/^day\d+$/.test(id) ? 'open' : id)
  const key = team + '-' + (cues[cue] || cue)
  if (mood && Object.hasOwn(clips, key + '-' + mood)) return [key + '-' + mood]
  if (alternate && Object.hasOwn(clips, key + '2')) return [key + '2']
  return Object.hasOwn(clips, key) ? [key] : []
}

// Let the person answering sound tired even if the rest of the room is fresh.
// Interleave ordinary takes so a long rush doesn't repeat one urgent reading.
export function deskKeys(s, event, count, crowded) {
  const { team } = s.tour
  const cue = event.intercom || event.voice
  if (!['id', 'new', 'clock', 'reply', 'liaison', 'call', 'relayed'].includes(cue))
    return floorKeys(team, event, count % 2 === 1)
  const busy = crowded || s.world.pressure >= 4
  const desk = ['liaison', 'call', 'relayed'].includes(cue) ? 1 : 0
  const tired = s.world.fatigue[desk] >= 55
  if (!busy && !tired) return floorKeys(team, event, count % 2 === 1)
  const alternate = count % 4 >= 2
  if (count % 2) return floorKeys(team, event, alternate)
  return floorKeys(team, event, alternate, tired && (!busy || !alternate) ? 'tired' : 'busy')
}

// Keep both sides of a call together, even if another reply arrives while
// the first is still loading. Explicit replay or leaving the desk cancels it.
export class FloorChannel {
  constructor(source = { recording, clips, joins }) {
    this.source = source
  }
  async unlock() {
    if (navigator.userActivation?.hasBeenActive === false) return false
    try {
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext
        if (!Ctx) return false
        this.ctx = new Ctx()
      }
      if (!this.recording) {
        this.recording = fetch(new URL(this.source.recording, import.meta.url))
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
    if (document.hidden || !keys.length) return this.stop()
    if (reply && this.replies) {
      this.replies.push(...keys)
      if (this.active.buffer) this.schedule(this.active)
      return
    }
    this.stop()
    const call = { keys: [...keys], onLine, starts: [], next: 0, sources: new Set() }
    this.active = call
    if (reply) this.replies = call.keys
    const at = performance.now()
    const buffer = (await this.unlock()) ? await this.recording : null
    if (this.active !== call) return
    if (!buffer || document.hidden || performance.now() - at > 4000) {
      if (!buffer) this.recording = null
      this.stop()
      onLine(null)
      return
    }
    call.buffer = buffer
    call.level = this.ctx.createGain()
    call.level.gain.value = 0.75
    call.level.connect(this.ctx.destination)
    this.schedule(call)
  }

  // Schedule the whole exchange against the audio clock. A negative join puts
  // the next speaker over the end of a line. A late reply can only start now.
  schedule(call) {
    const earliest = this.ctx.currentTime + 0.02
    for (let i = call.starts.length; i < call.keys.length; i++) {
      const key = call.keys[i]
      const [start, end] = this.source.clips[key]
      const at = i ? Math.max(earliest, call.end + (this.source.joins?.[key] ?? 0)) : earliest
      call.starts.push(at)
      call.end = at + (end - start)
      const source = this.ctx.createBufferSource()
      call.sources.add(source)
      source.buffer = call.buffer
      source.connect(call.level)
      source.onended = () => {
        if (this.active !== call) return
        call.sources.delete(source)
        if (call.sources.size) return
        this.stop()
        call.onLine(null)
      }
      source.start(at, start, end - start)
    }
    if (call.frame == null) this.caption(call)
  }

  // An outgoing speaker can still be audible when the next one cuts in.
  // Move the highlight only on starts, skipping stale turns after a slow frame.
  caption(call) {
    if (this.active !== call) return
    let key
    while (call.next < call.keys.length && (!call.next || call.starts[call.next] <= this.ctx.currentTime))
      key = call.keys[call.next++]
    call.frame = call.next < call.keys.length ? requestAnimationFrame(() => this.caption(call)) : null
    if (key) call.onLine(key)
  }
  stop() {
    const call = this.active
    this.replies = null
    this.active = null
    if (!call?.buffer) return
    if (call.frame != null) cancelAnimationFrame(call.frame)
    const now = this.ctx.currentTime
    call.level.gain.setTargetAtTime(0, now, 0.004)
    for (const source of call.sources) {
      source.onended = null
      source.stop(now + 0.02)
    }
  }
}
