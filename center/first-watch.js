import { END, elapse } from './continuous-model.js'
import { open, answered } from './sector-model.js'
import { stories } from './director-stories.js'
import { assignments } from './director-desk.js'
import { tod } from './continuous-desk.js'
import { clips } from './watch-floor.js'

export const firstCall = (s) => open(s)[0] ?? s.tracks.at(-1)

// Keep the full live picture underneath. Only the lettering and emphasis
// change while the player is working the first three cases.
export function focusGlass(frame, s) {
  const t = firstCall(s)
  if (!t) return
  frame.guide = t.closed ? [] : [t.id]
  const witness = !t.closed && t.relay?.[0]
  for (const r of frame.records) {
    if (r.id === t.id) {
      r.dim = false
      if (!t.closed) r.lines = [t.id, ['', 'MAIL', 'CHARTER', 'MERCY'][t.serial]]
    } else if (r.id !== witness) {
      r.lines = []
      r.trail = []
      r.dim = true
    }
  }
}

// A desk key is a promise to wait for a specific reply. Never spend an
// open case's time while the player is trying to read it.
export function stepDesk(s, selected) {
  const waiting = open(s)
  const t = waiting.find((r) => r.id === selected) || waiting[0]
  if (s.tour.progressive && !s.tour.auto && t && (!t.pending || t.id !== selected)) {
    s.events = []
    return t.id
  }
  elapse(s, END, true, pauseForJobs(s))
  if (!s.tour.progressive || s.tour.auto) return selected
  if (t && !t.closed) return t.id
  return open(s)[0]?.id ?? selected
}

export function pauseForJobs(s) {
  return s.tour.progressive && !(s.tour.auto && s.tour.recall === 'urgent')
}

export function openingVoice(t) {
  if (!t) return []
  if (t.closed) {
    if (!t.correct) return []
    return [['mail-post'], [], ['mercy-sent']][t.serial - 1] || []
  }
  if (t.serial === 1) return [answered(t, 'idDesk') ? 'mail-slip' : 'mail-ring']
  if (t.serial === 2) return [answered(t, 'liaison') ? 'charter-reply' : 'charter-ring']
  if (t.correction && answered(t, 'liaison') && answered(t, 'idDesk')) return ['mercy-confirm']
  if (answered(t, 'liaison')) return ['0-ames', '0-amesPilot']
  if (answered(t, 'idDesk')) return ['0-amesID']
  return ['mercy-in', 'mercy-out', 'mercy-case', 'mercy-which']
}

// Recover both results from the actual work ledger, including jobs settled
// by a personal report. This never predicts or awards a result.
export function outcomeSheet(s) {
  const d = s.tour.director
  if (!s.tour.progressive || d.active || !d.history.length) return null
  const results = d.history.slice(-2)
  const { day } = results[0]
  const story = stories[day]
  let voice
  const rows = results
    .map(({ index, ok, at }) => {
      const j = story.jobs[index]
      let message = `<p>${ok ? j.win : j.loss}</p>`
      const cue =
        day === 0 && index === 0 && ok
          ? 'glove-found'
          : day === 6 && index === 1
            ? ok
              ? 'mae-home'
              : 'mae-missed'
            : null
      if (cue) {
        voice = cue
        const [, , who, line] = clips[cue]
        message = `<div class="outcome-call"><div><b>${who} · Intercom</b><p>“${line}”</p></div><button data-do="replayResult" class="console-key">Replay</button></div>`
      }
      return `<div class="job-result${ok ? '' : ' missed'}"><b>${tod(at)} · ${ok ? 'Done' : 'Missed'} · ${assignments[day][index]}</b>${message}</div>`
    })
    .join('')
  const title =
    voice === 'glove-found'
      ? 'Jean found the glove'
      : voice === 'mae-home'
        ? 'Mae got through'
        : voice === 'mae-missed'
          ? 'No answer at home'
          : story.title
  return { title, voice, body: rows }
}
