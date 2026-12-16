import assert from 'node:assert/strict'
import test from 'node:test'
import { create } from '../../game/center/picture-model.js'
import { networkHTML, siteName, siteRecords } from '../../game/center/shared-display.js'

const sites = ['pine', 'bay', 'cape']

test('the three site displays cover all 14 slots and preserve the original records in order', () => {
  const records = Array.from({ length: 14 }, (_, slot) =>
    Object.freeze({ slot, id: String(slot + 10) }),
  ).reverse()
  const copies = sites.flatMap((site) => siteRecords(records, site))
  assert.equal(new Set(copies).size, records.length)
  assert.ok(copies.length > records.length)
  assert.deepEqual(siteRecords(records, 'all'), records)
  for (const site of sites) {
    const subset = siteRecords(records, site)
    assert.ok(subset.length && subset.length < records.length)
    assert.deepEqual(
      subset,
      records.filter((r) => subset.includes(r)),
    )
    for (const row of subset) assert.ok(records.includes(row))
  }
})

test('two copies of 47 share one mark, while 59 is a separate flight even with the same name', () => {
  const records = create().contacts
  const views = sites.map((site) => siteRecords(records, site))
  assert.deepEqual(
    views.map((rows) => rows.length),
    [3, 3, 2],
  )
  const shared = siteRecords(views.flat(), 'all')
  assert.equal(shared.length, 6)
  assert.deepEqual(
    shared.filter((r) => r.id === '47'),
    records.filter((r) => r.id === '47'),
  )
  const conflict = [
    { slot: 0, id: '47', code: 'AF261' },
    { slot: 1, id: '59', code: 'AF261' },
  ]
  assert.deepEqual(
    sites.map((site) => siteRecords(conflict, site).map((r) => r.id)),
    [['47'], ['47'], ['59']],
  )
  assert.deepEqual(siteRecords(conflict, 'all'), conflict)
})

test('the four selectors show live symbols, independent of the current selection', () => {
  const records = [{ slot: 0, id: '47', x: 768.1, y: 338.9, glyph: 'diamond', highlight: true }]
  const html = networkHTML(records, 'cape')
  assert.deepEqual([...sites, 'all'].map(siteName), ['Pine', 'Bay', 'Cape', 'All sites'])
  assert.equal(html.match(/data-act="site"/g).length, 4)
  assert.equal(html.match(/aria-pressed="true"/g).length, 1)
  assert.match(html, /data-value="cape" aria-pressed="true"/)
  assert.match(html, /All sites 1 aircraft · Shared picture/)
  assert.equal(html.match(/translate\(768 339\)/g).length, 3)
  assert.equal(html.match(/class="linked-mark"/g).length, 3)
  records[0].x = 715
  records[0].glyph = 'circle'
  records[0].highlight = false
  const updated = networkHTML(records)
  assert.match(updated, /data-value="all" aria-pressed="true"/)
  assert.equal(updated.match(/translate\(715 339\)/g).length, 3)
  assert.doesNotMatch(updated, /class="linked-mark"/)
})
