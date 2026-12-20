import assert from 'node:assert/strict'
import test from 'node:test'
import { packCaptions, packMarkers, openingAt, percentXP, switchPercent } from '../src/ui/timelineLayout'

test('Band captions keep their own space, including one-XP actions and a guarantee at the edge', () => {
  for (const width of [74, 212, 348, 534, 843, 1742]) {
    for (const min of [86, 124, 168]) {
      for (const points of [[0], [0, 0.0001, 0.23, 0.57, 1], [0, 0.9917, 0.9998, 1]]) {
        const starts = points.map((p) => p * width)
        const copy = [...starts]
        for (const active of points.keys()) {
          const captions = packCaptions(starts, active, width, min)
          assert.ok(captions[active])
          let edge = 0
          for (const [i, caption] of captions.entries()) {
            if (!caption) continue
            assert.ok(caption.left >= edge - 1e-8)
            assert.ok(caption.width >= Math.min(width, min) - 1e-8)
            edge = caption.left + caption.width
            assert.ok(edge <= width + 1e-8)
            if (caption.short) assert.equal(i, active)
            else {
              assert.ok(caption.left >= starts[i])
              assert.ok(edge <= (starts[i + 1] ?? width) + 1e-8)
            }
          }
          assert.deepEqual(starts, copy)
        }
      }
    }
  }
})

test('Switch captions preserve every phase, including densely clustered starts and endpoints', () => {
  for (const size of [248, 279, 302, 364, 420, 522, 668, 794, 1066, 1520, 2115]) {
    for (const n of [1, 2, 3, 4, 5, 6, 7, 9, 13, 22]) {
      for (const power of [1, 10, 0.05]) {
        const fractions = Array.from({ length: n }, (_, i) => (i / Math.max(1, n - 1)) ** power)
        const { markers, levels } = packMarkers(fractions, size, 90)
        assert.equal(markers.length, n)
        const right = Array<number>(levels).fill(-5)
        for (const [index, m] of markers.entries()) {
          assert.equal(m.index, index)
          assert.ok(m.width >= 112, JSON.stringify({ size, n, levels, m }))
          assert.ok(m.left >= right[m.depth] + 4)
          assert.ok(m.left + m.width <= size + 0.001)
          assert.ok(m.start >= m.left && m.start <= m.left + m.width)
          assert.equal(m.anchor, 90 + fractions[index] * (size - 90))
          for (const other of markers) {
            if (other.depth >= m.depth) continue
            assert.ok(
              m.start <= other.left - 2.9 || m.start >= other.left + other.width + 2.9,
              JSON.stringify({ m, other }),
            )
          }
          right[m.depth] = m.left + m.width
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

test('Close neighbours alternate between upper rows and stay readable in a zoomed range', () => {
  const pair = packMarkers([0, 0.01], 1050, 0)
  assert.equal(pair.levels, 2)
  assert.deepEqual(
    pair.markers.map((x) => x.depth),
    [1, 0],
  )
  const crowded = packMarkers([0, 0.9956, 0.9957, 0.9994, 0.9997, 0.9998, 1], 692, 104)
  assert.deepEqual(
    crowded.markers.map((x) => x.depth),
    [1, 0, 1, 0, 1, 0, 1],
  )
  assert.ok(crowded.markers.every((m) => m.width >= 145))
  assert.equal(packMarkers([0, 0.5, 1], 1050, 0).levels, 1)
})
