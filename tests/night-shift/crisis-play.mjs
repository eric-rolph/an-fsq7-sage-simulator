// Construct a deterministic sequence of legal controls for the browser check.
// Coordinates are read from the display model here, never from the running tab.
import {
  campaign,
  advance,
  open,
  send,
  briefing,
  decision,
  supported,
  booked,
  answered,
  eta,
  relieve,
} from '../../game/center/sector-model.js'
import { sectorView } from '../../game/center/sector-tube.js'
import assert from 'node:assert/strict'
const run = campaign()
const play = []
const button = (k, v = '') => play.push([k, v])
for (let day = 0; day < 13; day++) {
  const s = run.s
  let selected = null

  const commit = (...cmd) => assert.ok(send(s, ...cmd), 'Failed ' + cmd + ' on ' + day + ' at ' + s.time)
  const mark = (id) => {
    if (id === selected) return
    const record = sectorView(s).records.find((r) => r.id === id)
    assert.ok(record)
    play.push(['point', id, record.x, record.y])
    selected = id
  }
  button('scene', 'open' + day)
  mark(s.tracks[0].id)
  button('pause')
  if (!day) {
    button('crew', 'liaison')
    commit('crew', 'liaison')
  }
  if (day === 2) {
    button('center')
    button('assist', 'favor')
    commit('assist', 'favor')
  }
  let steps = 0
  while (!s.done) {
    assert.ok(++steps < 100)
    if (decision(s)) {
      const choice = s.plan.policy === 'phones' && !s.lines ? 1 : 0
      button('chief')
      button('choose', choice)
      commit('choose', choice)
    }
    if (s.brief === 'waiting') {
      const b = briefing(s)
      mark(b.id)
      button('show')
      commit('show', b.id)
    }
    if (s.heat[s.duty] >= 57 && !s.switching) {
      button('swap')
      commit('swap')
    }
    for (const t of open(s)) {
      if (supported(t)) {
        mark(t.id)
        if ((!day && t.id === 'C54') || (day === 11 && t.proof === 'both')) button('scene', 'report' + day)
        button('file', t.answer)
        commit('file', t.id, t.answer)
        continue
      }
      for (const d of t.proof === 'both' ? ['idDesk', 'liaison'] : [t.proof]) {
        if (answered(t, d) || booked(s, t, d)) continue
        mark(t.id)
        if (d === 'liaison' && t.relay) {
          mark(t.relay[0])
          button('relay', t.id)
          commit('relay', t.id, t.relay[0])
          selected = t.id
        } else {
          button('ask', d)
          commit('ask', t.id, d)
          if (s.lines && eta(s, t, d) > 9) {
            button('rush', d)
            commit('rush', t.id, d)
          }
        }
        if (day === 0 && t.id === 'A17') {
          button('reload', 'paused')
          selected = null
        }
      }
    }
    if (!s.done) {
      button('jump')
      advance(s, 180, true)
    }
  }
  assert.equal(s.world.missed, 0)
  play.push(['relief', day, s.reports.length])
  if (day < 12) {
    const plan = day % 2
    button('relieve', plan)
    assert.ok(relieve(run, plan))
    if (day === 4 || day === 9) button('reload', 'ready')
  }
}
button('reload', 'finish')
button('journal')
button('scene', 'journal')
console.log(JSON.stringify(play))
