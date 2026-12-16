// These are three fictional editions of the same already plotted picture.
// A slot can appear on two screens. The display never changes the game clock,
// draws a random number or makes a decision from an aircraft's position.
const sites = [
  { id: 'pine', name: 'Pine', slots: [0, 2, 5, 8, 9, 10] },
  { id: 'bay', name: 'Bay', slots: [0, 3, 4, 6, 11, 12] },
  { id: 'cape', name: 'Cape', slots: [1, 4, 5, 7, 10, 13] },
]
const combined = { id: 'all', name: 'All sites' }
const source = (id) => sites.find((s) => s.id === id) ?? combined
export const siteName = (id) => source(id).name

export function siteRecords(records, site) {
  const { slots } = source(site)
  const seen = new Set()
  return records.filter(({ slot, id }) => {
    if ((slots && !slots.includes(slot)) || seen.has(id)) return false
    seen.add(id)
    return true
  })
}

// The little tubes use the same 1,000-unit picture as the main glass.
// Only the labels are omitted. The bezel has its own inset margin.
const symbols = {
  circle: '<circle r="36"/>',
  diamond: '<path d="M0 -60 60 0 0 60 -60 0Z"/>',
  cross: '<path d="M0 -48V48M-48 0H48"/>',
  chevron: '<path d="M-28 -46 28 0 -28 46"/>',
  reported: '<path d="M0 -60 60 0 0 60 -60 0Z"/><circle r="13"/>',
}
function mark({ x, y, glyph, highlight, queued }) {
  const lit = highlight || queued
  return `<g transform="translate(${Math.round(x)} ${Math.round(y)})"${lit ? ' class="linked-mark"' : ''}>
    ${lit ? '<circle r="89" fill="#ff892a" fill-opacity=".37" stroke="none"/>' : ''}
    ${symbols[glyph] ?? symbols.circle}</g>`
}

function tube(records, site, active) {
  const rows = siteRecords(records, site.id)
  const caption = site === combined ? 'Shared picture' : 'Radar site'
  return `<button type="button" data-act="site" data-value="${site.id}" aria-pressed="${active === site}"
      aria-label="${site.name} ${rows.length} aircraft · ${caption}" aria-controls="glass">
    <svg viewBox="-50 -50 1100 1100" aria-hidden="true" focusable="false" fill="none">
      <path d="M500 0V95M500 905V1000M0 500H95M905 500H1000" stroke="#955633" stroke-width="16"/>
      <circle cx="500" cy="500" r="332" stroke="#6d3d23" stroke-width="14"/>
      <g class="network-ink">${rows.map(mark).join('')}</g>
    </svg>
    <span>${site.name} <b>${rows.length}</b></span>
  </button>`
}

export function networkHTML(records, site = 'all') {
  const active = source(site)
  return `<div class="network-switch" role="group" aria-label="Choose a radar site or the shared picture">
    <span>Radar sites</span><span>Shared picture</span>
    ${sites.map((s) => tube(records, s, active)).join('')}
    <svg class="network-wire" viewBox="0 0 36 40" aria-hidden="true" fill="none">
      <path d="M0 7H6L17 20H30M0 20H17M0 33H6L17 20M23 13L31 20L23 27" stroke="currentColor" stroke-width="2.5"/>
    </svg>
    ${tube(records, combined, active)}
  </div>`
}
