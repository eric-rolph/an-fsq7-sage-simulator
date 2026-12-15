import { calendar } from './crisis-calendar.js'
import { changeTime, crewNames, handover, load, priorities, summary } from './crisis-world.js'
import { orders } from './sector-model.js'

const deskNames = ['Identification', 'Liaison', 'Computer']
const weather = { clear: 'Clear', fog: 'Fog', rain: 'Rain', wind: 'High wind' }
const pressure = ['Quiet', 'Routine', 'Busy', 'Strained', 'Heavy', 'Critical']
const aidNames = { favor: 'Called in a favor', overtime: 'Worked overtime', rest: 'Covered a break' }
const dates = (i) => 16 + i + ' Oct'
const join = (lines) => lines.filter(Boolean).join(' · ')
const button = (kind, name, value = '', style = '', disabled = false) =>
  `<button data-do="${kind}" data-value="${value}" class="${style}" ${disabled ? 'disabled' : ''}>${name}</button>`
const face = (i) => `<i class="face face${[1, 2, 0][i]}"></i>`
function calendarRail(day) {
  return `<div class="days" aria-label="Day ${day + 1} of 13">${Array.from({ length: 13 }, (_, i) => `<span class="${i === day ? 'now' : i < day ? 'past' : ''}">${i + 16}</span>`).join('')}</div>`
}
const meter = (v, invert = false) =>
  `<span class="strip-meter ${(invert ? 100 - v : v) >= 70 ? 'alarm' : ''}"><i style="width:${v}%"></i></span>`
export function airHead(s) {
  const w = s.world
  return `<span class="telegram">${dates(s.watch)} <em>${weather[w.weather]}</em></span><span>${pressure[w.pressure]} <em>traffic</em></span><span>${w.trust} <em>trust</em></span><b>Center ›</b>`
}
function flowChart(off) {
  if (!off) return ''
  return `<div class="handoff-flow"><strong>Other shifts · ${off.handled} handled · ${off.waiting} waiting</strong>
    <div aria-hidden="true">${off.flow.map((h) => `<i class="${h.waiting ? 'delay' : ''}" style="height:${Math.min(100, Math.max(8, h.calls * 6))}%" title="${String(h.local).padStart(2, '0')}:00 · ${h.calls} calls · ${h.waiting} waiting"></i>`).join('')}</div>
    <small>20:00 – 20:00 · Calls per hour${off.high ? ' · Peak queue ' + off.high : ''}</small></div>`
}
function disputed(n) {
  return n ? 'Close ' + n + ' disputed file' + (n === 1 ? '' : 's') + '.' : 'No disputed files.'
}
export function takeOver(s) {
  const n = s.plan,
    w = s.world
  const emphasis = s.watch === 0 ? 'NORAD · Boston Air Defense Sector' : w.carry
  return `<div class="daycard">${calendarRail(s.watch)}
    <p class="headline">${n.opening}</p>
    <p class="memo">${emphasis}</p>${flowChart(w.off)}
    <p class="prompt">${
      s.watch === 0
        ? 'Touch <b>◇ A17</b> and ask Identification about the mail flight. Keep the same crew and both computers running through October 28.'
        : 'First call · <b>' +
          s.tracks[0].id +
          ' / ' +
          s.tracks[0].name +
          '</b>. ' +
          (w.fatigue.some((v) => v >= 70)
            ? 'The crew needs relief.'
            : w.wear.some((v) => v >= 70)
              ? 'Ray is worried about the duty hours.'
              : 'You have ' + s.lines + ' priority call' + (s.lines === 1 ? '' : 's') + '.')
    }</p></div>`
}
export function crewValue(s, i) {
  const f = s.world.fatigue[i]
  return `<span class="person ${f >= 70 ? 'tired' : ''}">${s.tour?.teams[s.tour.team].names[i] ?? crewNames[i]} · ${f}</span>`
}
function roster(s) {
  const w = s.world
  return `<div class="people">${crewNames
    .map(
      (name, i) => `<div>${face(i)}
    <section><b>${name}</b> · ${deskNames[i]}<small>${w.fatigue[i]} fatigue${i < 2 ? ' · ' + w.skill[i] + ' experience' : ' · ' + changeTime(s) + 's change'}</small>
    ${meter(w.fatigue[i])}</section></div>`,
    )
    .join('')}</div>`
}
export function center(s, begun) {
  const w = s.world
  const tired = crewNames[w.fatigue.indexOf(Math.max(...w.fatigue))]
  const incoming = s.tracks.filter((t) => !t.closed).length
  const waiting = (kind) =>
    w.backlog
      .filter((t) => t.kind === kind)
      .map((t) => t.id)
      .join(' · ')
  const late = join([
    waiting('review') && 'Disputed ' + waiting('review'),
    waiting('unknown') && 'Awaiting a witness ' + waiting('unknown'),
  ])
  const assist = (value, name, consequence, off = false) =>
    button('assist', `<strong>${name}</strong><span>${consequence}</span>`, value, 'order-key', off)
  return `${calendarRail(s.watch)}
    <div class="duo"><div>
    <h3>On the floor</h3>${roster(s)}
    <h3>Machine room</h3>
    ${w.wear.map((v, i) => `<div class="unit"><b>${'AB'[i]} &nbsp; ${s.duty === i ? 'Duty' : 'Standby'}</b> ${v} wear · ${s.heat[i]}% heat ${meter(v)}</div>`).join('')}
    <p class="minor">Fatigue and wear slow work. With enough rest, experience gives you quicker answers.</p>
    </div><div><h3>Boston sector</h3>
    <p class="minor">${join([weather[w.weather], pressure[w.pressure] + ' traffic', incoming + ' open', load(s) + '% load'])}</p>
    <p class="minor">${w.trust} public trust · ${w.worry} worry · ${w.favors} favor${w.favors === 1 ? '' : 's'}</p>
    <p class="minor">${late || 'No files awaiting review.'}</p>
    <h3>Director’s reserve</h3>
    ${
      s.assist
        ? '<p>' + aidNames[s.assist] + '. Your reserve is spent for tonight.</p>'
        : !begun
          ? '<p>Take the watch to use your reserve. Choose one intervention each night.</p>'
          : '<div class="crisis-options">' +
            assist('favor', 'Call in a favor', 'Spend one favor for two priority calls.', !w.favors) +
            assist(
              'rest',
              'Cover for ' + tired,
              'Cut 20 fatigue. Tie up your spare for 18s.',
              Boolean(s.moving || s.penalty),
            ) +
            assist(
              'overtime',
              'Ask for overtime',
              'Shorten pending calls and add two priority lines. Everyone takes 12 fatigue.',
            ) +
            '</div>'
    }
    </div></div>${button('journal', 'Read the duty book', '', 'secondary')}`
}

const signoff = (r) =>
  join([
    r.choice === null ? 'Director unavailable' : calendar(r.day).choices[r.choice][0],
    r.assist && aidNames[r.assist],
    r.brief === 'sent' ? 'Briefing received' : 'Briefing missed',
    r.stalls && r.stalls + ' forced change' + (r.stalls === 1 ? '' : 's'),
    r.rush && r.rush + ' rushed',
  ])
function files(r) {
  return r.reports
    .map(
      (
        t,
      ) => `<li><b>${t.id} ${t.origin ? '← ' + t.origin : ''} · ${t.name}</b><span>${t.correct ? '✓' : '×'} ${orders[t.filed] || 'Late'}</span>
    ${t.after ? '<small>' + t.after + '</small>' : ''}</li>`,
    )
    .join('')
}

export function journal(s) {
  const list = s.done ? [...s.prior, summary(s)] : s.prior
  const current = !s.done ? `<p><b>${dates(s.watch)} · On watch</b> ${s.plan.opening}</p>` : ''
  const entries = list
    .slice()
    .reverse()
    .map(
      (
        r,
        i,
      ) => `<details ${!i ? 'open' : ''}><summary>${dates(r.day)} · ${calendar(r.day).title} &nbsp; ${r.good}/${r.count}</summary>
    <p><b>Historical record</b> &nbsp; ${calendar(r.day).history}</p>${r.memory ? `<p>${r.memory}</p>` : ''}<p>${signoff(r)}${r.order != null ? ' · ' + priorities[r.order] : ''}</p>
    <small>${weather[r.weather]} · ${r.trust} trust · Fatigue ${r.fatigue.join('/')} · Wear ${r.wear.join('/')}</small>
    ${flowChart(r.off)}<ul class="case-list">${files(r)}</ul></details>`,
    )
    .join('')
  return `${calendarRail(s.watch)}${current}<section class="entries">${entries || '<p>The first entry will appear at relief.</p>'}</section>`
}

function nextOrder(s) {
  const w = s.world
  return `<h3>One overnight assignment</h3>
    <p class="minor">The other shifts cover the hours until 20:00. Choose what they do with their spare time.</p>
    <div class="crisis-options">${priorities
      .map((name, i) => {
        const next = handover(s, i)
        const desc = [
          'Fatigue tomorrow · ' + next.fatigue.join(' / ') + ' for Evelyn, Mae and Ray.',
          'Wear tomorrow · A ' + next.wear[0] + ' / B ' + next.wear[1] + '. Ray takes the late hours.',
          disputed(w.backlog.length - next.backlog.length) +
            ' Trust to ' +
            next.trust +
            ', worry to ' +
            next.worry +
            '. Unknowns stay open.',
          'Up to two extra priority calls, ' +
            next.favors +
            ' favor' +
            (next.favors === 1 ? '' : 's') +
            ' in reserve. Mae works late.',
        ][i]
        return button('relieve', `<strong>${name} <em>›</em></strong><span>${desc}</span>`, i, 'order-key')
      })
      .join('')}</div>`
}

function ending(s) {
  const w = s.world,
    all = [...s.prior, summary(s)]
  const sum = (k) => all.reduce((v, d) => v + d[k], 0)
  const slogan =
    w.trust >= 75
      ? 'The next crew trusts the board.'
      : w.trust >= 45
        ? 'The next crew has questions.'
        : 'The chief asks for a full review.'
  const worst = Math.max(...w.fatigue),
    person = crewNames[w.fatigue.indexOf(worst)]
  return `<h3>Thirteen nights in Boston</h3>
    <div class="numbers"><b>${sum('good')}/${sum('count')} calls</b><b>${w.saved} rescues</b><b>${w.cleared} files closed</b></div>
    <p>${slogan} ${worst >= 70 ? person + ' fell asleep on the relief bus.' : 'The crew is still awake when the first bus pulls away.'}
    ${Math.max(...w.wear) >= 70 ? 'Ray has a long list for the shop.' : 'Ray signed off both computers for the morning.'}</p>
    <p>${sum('stalls')} forced changes · ${w.overtime} nights of overtime · ${w.backlog.length} open files</p>
    <p class="minor">Your record and the history behind each date stay in the duty book until you start a new campaign.</p>
    <div class="actions">${button('journal', 'Open the duty book', '', 'primary')}${button('new', 'Start a new campaign', '', 'secondary')}</div>`
}
export function turnover(s) {
  const r = summary(s),
    w = s.world
  const change = w.trust - s.opening.trust
  return `${calendarRail(s.watch)}
    <div class="duo"><div>
    <div class="numbers"><b>${r.good}/${r.count} accepted</b><b>${w.trust} trust (${change >= 0 ? '+' : ''}${change})</b></div>
    <p class="minor">${signoff(r)}</p>${r.memory ? `<p class="minor">${r.memory}</p>` : ''}
    <p class="wire"><b>Historical record · ${dates(s.watch)}</b>${s.plan.history}</p>
    <h3>Handed to relief</h3>
    <p class="minor">${join(['Fatigue ' + r.fatigue.join(' / '), 'Wear A ' + r.wear[0] + ' / B ' + r.wear[1]])}</p>
    <p class="minor">${w.backlog.length ? 'Files open · ' + w.backlog.map((t) => t.id).join(', ') : 'All current files settled.'}</p>
    <ul class="case-list">${s.tracks.map((t) => `<li><b>${t.id} · ${t.name}</b> ${t.correct ? '✓' : '×'} ${orders[t.filed] || 'Late'}<small>${t.correct ? t.after : s.reports.find((r) => r.id === t.id).reason + ' The desk needed ' + orders[t.answer] + ' from ' + (t.proof === 'both' ? 'both desks' : t.proof === 'idDesk' ? 'Identification' : 'Liaison') + '.'}</small></li>`).join('')}</ul>
    </div><div class="plan">${s.watch === 12 ? ending(s) : nextOrder(s)}</div></div>
    <div class="pair">${button('journal', 'Duty book', '', 'secondary')}${button('menu', 'Watch menu', '', 'secondary')}</div>`
}
export const directions = `<h3>04 &nbsp; Keep the center running</h3>
  <p>One evening watch each day from October 16 to 28. The command call brings a decision for the whole room. Open <b>Center</b> to see fatigue, computer wear, and the duty book. Use one reserve action per evening. An operator who answers calls gains experience but also gets tired. A service crew, rest, extra phone coverage and clearing disputed files compete for the same overnight hours.</p>
  <p>Correctly reporting an unknown protects public trust. Someone may call back on a later flight. <b>REV</b> connects to a prior file and <b>RET</b> marks a returning crew. Yesterday’s numbers stay in the duty book. A disputed report costs time and trust. Three successful handoffs earn a favor.</p>
  <p>Pressure follows the public crisis. Local worry, trust and weather affect the traffic at your desk. A poor night carries forward. At relief you choose tomorrow’s priority. The game saves as you play in this browser.</p>`
