import assert from 'node:assert/strict'
import test from 'node:test'
import { packMarkers, openingAt, percentXP, switchPercent } from '../src/ui/timelineLayout'

test('Switch captions preserve every phase, including densely clustered starts and endpoints', () => {
  for (const size of [248, 279, 302, 364, 420, 522, 668, 794, 1066, 1520, 2115]) {
    for (const n of [1, 2, 3, 4, 5, 6, 9, 13, 22]) {
      for (const power of [1, 10, 0.05]) {
        const fractions = Array.from({ length: n }, (_, i) => (i / Math.max(1, n - 1)) ** power)
        const rows = packMarkers(fractions, size, 90)
        assert.equal(rows.flatMap((r) => r.markers).length, n)
        assert.equal(new Set(rows.flatMap((r) => r.markers.map((m) => m.index))).size, n)
        for (const row of rows) {
          const right = Array<number>(row.levels).fill(-5)
          for (const m of row.markers) {
            assert.ok(m.width >= 112)
            assert.ok(m.left >= right[m.depth] + 4)
            assert.ok(m.left + m.width <= size + 0.001)
            assert.ok(m.start >= 0 && m.start <= m.left + m.width)
            assert.ok(m.depth === 0 ? m.start >= m.left : m.start < m.left)
            assert.equal(m.anchor, 90 + fractions[m.index] * (size - 90))
            right[m.depth] = m.left + m.width
          }
        }
      }
    }
  }
})
test('Switch percentages distinguish partial XP from endpoints and nearby decisions', () => {
  const list = switchPercent([0, 1, 2, 2499998, 2499999, 2500000], 2500000)
  assert.equal(new Set(list).size, list.length)
  assert.equal(list.at(-1), '100%')
  assert.equal(percentXP(2499427, 2500000), '99.98%')
  assert.equal(percentXP(2500001, 2500000), '100%')
  assert.equal(percentXP(1, 10), '10%')
  assert.equal(percentXP(125, 1000, 1), '12.5%')
})
test('All four opening tracks read the same phase without leaking one claim into other pools', () => {
  const phase = { open: 9, eligible: 8, kind: 'claim', missing: 4 }
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => openingAt(phase, i, { weight: 1 })),
    ['open', 'skip', 'missing', 'claim'],
  )
  assert.equal(openingAt(phase, 0, { weight: 0 }), 'absent')
  assert.equal(openingAt(phase, 3, { weight: 1, disabled: true }), 'excluded')
})
