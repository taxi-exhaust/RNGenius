import assert from 'node:assert/strict'
import test from 'node:test'
import type { Phase } from '../src/domain/strategy'
import { redistributeIntervals } from '../src/domain/intervals'
import {
  extendedTicks,
  packCaptions,
  packMarkers,
  openingAt,
  percentXP,
  switchPercent,
} from '../src/ui/timelineLayout'

function intervals(starts: number[]): Phase[] {
  return starts.map((from, i) => ({
    from,
    to: starts[i + 1] === undefined ? from : starts[i + 1] - 1,
    kind: i === starts.length - 1 ? 'claim' : 'save',
    open: i % 2 ? 5 : 1,
    eligible: 8,
    missing: 0,
  }))
}

test('Frozen Corpses extends the preceding decision through both short ranges before the Vanguard claim', () => {
  const phases = intervals([0, 2479224, 2499427, 2500000])
  phases[3].open = 9 // Lapis and Vanguard, with the claim on Vanguard only
  const before = structuredClone(phases)
  const { phases: kept, discarded } = redistributeIntervals(phases, 2500000, 1)
  assert.equal(discarded, 2)
  assert.deepEqual(kept, [{ ...before[0], to: 2499999, sourceFrom: 0, sourceTo: 2479223 }, before[3]])
  assert.equal(openingAt(kept[0], 2, { weight: 1 }), 'skip')
  assert.equal(openingAt(kept[1], 0, { weight: 1 }), 'open')
  assert.equal(openingAt(kept[1], 3, { weight: 1 }), 'claim')
  assert.equal(openingAt(phases[1], 2, { weight: 1 }), 'open')
  assert.deepEqual(redistributeIntervals(phases, 2500000, 0), { phases: before, discarded: 0 })
  assert.deepEqual(phases, before)
})

test('Crystal Nucleus extends the first retained interval back to zero, measuring each original interval once', () => {
  const phases = intervals([0, 1, 8000, 20000, 35000, 450000, 1000000])
  const keep = (percent: number) => redistributeIntervals(phases, 1000000, percent)
  const first = { ...phases[2], from: 0, sourceFrom: 8000, sourceTo: 19999 }
  assert.deepEqual(keep(1), { phases: [first, ...phases.slice(3)], discarded: 2 })
  assert.deepEqual(keep(1.2), keep(1))
  assert.equal(keep(1.21).phases[0].sourceFrom, 20000)
  // The range starting at 1 XP is only 7,999 XP long.
  assert.deepEqual(keep(0.8), keep(1))
  assert.equal(keep(0.79).phases[0].sourceFrom, 1)
  assert.deepEqual(keep(0), { phases, discarded: 0 })
})

test('Consecutive discarded ranges form a single gap, split evenly between the surviving neighbours', () => {
  const phases = intervals([0, 60, 120, 180, 4000, 4099, 4150, 4200, 9850, 9901, 10000])
  const before = structuredClone(phases)
  assert.deepEqual(redistributeIntervals(phases, 10000, 1), {
    discarded: 8,
    phases: [
      { ...before[3], from: 0, to: 4099, sourceFrom: 180, sourceTo: 3999 },
      { ...before[7], from: 4100, to: 9999, sourceFrom: 4200, sourceTo: 9849 },
      before[10],
    ],
  })
  assert.deepEqual(phases, before)
})

test('A discarded mid-meter claim with an odd width gives its extra XP to the left action', () => {
  const phases = intervals([0, 1, 60000, 99999, 149999, 300000, 1250000, 2500000])
  phases[2] = { ...phases[2], kind: 'claim', id: 'REFINED_UMBER', open: 7 }
  assert.deepEqual(redistributeIntervals(phases, 2500000, 2), {
    discarded: 2,
    phases: [
      { ...phases[1], from: 0, to: 79999, sourceFrom: 1, sourceTo: 59999 },
      { ...phases[3], from: 80000, sourceFrom: 99999, sourceTo: 149998 },
      ...phases.slice(4),
    ],
  })
})

test('The cutoff is strict, including one XP, decimal percentages and fractional XP thresholds', () => {
  const phases = intervals([0, 1, 101, 202, 9900, 10000])
  const sources = (percent: number) =>
    redistributeIntervals(phases, 10000, percent).phases.map((p) => p.sourceFrom ?? p.from)
  assert.deepEqual(sources(0.01), [0, 1, 101, 202, 9900, 10000])
  assert.deepEqual(sources(0.02), [1, 101, 202, 9900, 10000])
  assert.deepEqual(sources(1), [1, 101, 202, 9900, 10000])
  assert.deepEqual(sources(1.01), [101, 202, 10000])
  const odd = intervals([0, 100, 201, 10001])
  assert.deepEqual(redistributeIntervals(odd, 10001, 1), {
    phases: [{ ...odd[1], from: 0, sourceFrom: 100, sourceTo: 200 }, ...odd.slice(2)],
    discarded: 1,
  })
})

test('A short final range contributes only its full-meter action and the exact ending Kismet cutoff', () => {
  const phases = intervals([0, 9901])
  phases[1] = {
    ...phases[1],
    to: 10000,
    id: 'SPIRIT_MASK',
    kismet: true,
    cutoff: 400,
    endCutoff: 700,
    variedCutoff: true,
  }
  const before = structuredClone(phases)
  const endpoint = { ...before[1], from: 10000, cutoff: 700 }
  delete endpoint.endCutoff
  assert.deepEqual(redistributeIntervals(phases, 10000, 0.99), { phases: before, discarded: 0 })
  const expected = {
    phases: [{ ...before[0], to: 9999, sourceFrom: 0, sourceTo: 9900 }, endpoint],
    discarded: 1,
  }
  assert.deepEqual(redistributeIntervals(phases, 10000, 1), expected)
  assert.deepEqual(redistributeIntervals(phases, 10000, 100), expected)
  assert.deepEqual(phases, before)
})

test('When all ordinary ranges are short, the earliest longest action covers all XP below the guarantee', () => {
  const phases = intervals([0, 1000, 5000, 9000, 10000])
  assert.deepEqual(redistributeIntervals(phases, 10000, 100), {
    phases: [{ ...phases[1], from: 0, to: 9999, sourceFrom: 1000, sourceTo: 4999 }, phases[4]],
    discarded: 3,
  })
  const quarters = intervals([0, 2500, 5000, 7500, 10000])
  assert.deepEqual(redistributeIntervals(quarters, 10000, 26), {
    phases: [{ ...quarters[0], to: 9999, sourceFrom: 0, sourceTo: 2499 }, quarters[4]],
    discarded: 3,
  })
})

test('A retained action continuing through 100% keeps the endpoint without creating a duplicate claim', () => {
  const phases = intervals([0, 100])
  phases[1] = { ...phases[1], to: 10000, kind: 'hold', open: 0, id: 'SHATTERED_PENDANT' }
  assert.deepEqual(redistributeIntervals(phases, 10000, 100), {
    phases: [{ ...phases[1], from: 0, sourceFrom: 100, sourceTo: 10000 }],
    discarded: 1,
  })
  const full = intervals([0, 10000])
  for (const original of [[], [full[1]], full, [{ ...full[0], to: 10000 }]]) {
    assert.deepEqual(redistributeIntervals(original, 10000, 100), { phases: original, discarded: 0 })
  }
})

test('A one-XP gap keeps matching Kismet decisions separate and preserves both original cutoff samples', () => {
  const phases = intervals([0, 100, 101, 10000])
  phases[0] = { ...phases[0], kind: 'target', id: 'SPIRIT_MASK', kismet: true, cutoff: 400, endCutoff: 500 }
  phases[1] = { ...phases[1], kind: 'target', id: 'SPIRIT_MASK', kismet: false }
  phases[2] = { ...phases[2], kind: 'target', id: 'SPIRIT_MASK', kismet: true, cutoff: 700, endCutoff: 800 }
  const before = structuredClone(phases)
  assert.deepEqual(redistributeIntervals(phases, 10000, 1), {
    phases: [{ ...before[0], to: 100, sourceFrom: 0, sourceTo: 99 }, before[2], before[3]],
    discarded: 1,
  })
  assert.deepEqual(redistributeIntervals(phases, 10000, 0), { phases: before, discarded: 0 })
})

test('A discarded Superpairs detour leaves one card for the same target and quantity', () => {
  const phases = intervals([0, 1000, 1040, 2500, 5000, 10000]).map((phase, i) => ({
    ...phase,
    open: 1,
    eligible: 1,
    kind: 'claim' as const,
    id: i === 1 ? 'B' : 'A',
    feathers: i < 3 ? 2 : i === 3 ? 1 : 0,
  }))
  const before = structuredClone(phases)
  const { phases: chart, discarded } = redistributeIntervals(phases, 10_000, 1)
  assert.equal(discarded, 1)
  assert.deepEqual(
    chart.map((p) => [p.from, p.to, p.feathers]),
    [
      [0, 2499, 2],
      [2500, 4999, 1],
      [5000, 9999, 0],
      [10000, 10000, 0],
    ],
  )
  assert.deepEqual(redistributeIntervals(phases, 10_000, 0).phases, before)
  assert.deepEqual(phases, before)
})

test('Ananke keeps distinct quantities for the same target and never extends a full-meter claim backwards', () => {
  const phases = intervals([0, 200000, 350000, 500000])
  for (const i of [1, 2, 3]) {
    phases[i] = {
      ...phases[i],
      kind: 'claim',
      id: 'ENCHANTMENT_FIRST_STRIKE_5',
      open: 1,
      eligible: 1,
      feathers: 3 - i,
    }
  }
  const before = structuredClone(phases)
  assert.deepEqual(redistributeIntervals(phases, 500000, 30), { phases: before, discarded: 0 })
  assert.deepEqual(redistributeIntervals(phases, 500000, 30.01), {
    phases: [{ ...before[0], to: 499999, sourceFrom: 0, sourceTo: 199999 }, before[3]],
    discarded: 2,
  })
  assert.deepEqual(phases, before)
})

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

test('A shared XP marker leaves the active corpse label clear at each position', () => {
  for (const width of [194, 275, 536, 885, 1520]) {
    for (const points of [[0], [0, 0.21, 0.35, 0.5], [0, 0.9917, 0.9998, 1]]) {
      const starts = points.map((p) => p * width)
      for (let cursor = 0; cursor <= width; cursor++) {
        const active = starts.filter((x) => x <= cursor).length - 1
        const captions = packCaptions(starts, active, width, 86, cursor)
        const label = captions[active]!
        const center = label.left + label.width / 2
        assert.ok(Math.abs(center - cursor) >= 49)
        let edge = 0
        for (const caption of captions) {
          if (!caption) continue
          assert.ok(caption.left >= edge - 1e-8)
          edge = caption.left + caption.width
          assert.ok(edge <= width + 1e-8)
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
  assert.equal(percentXP(2500001, 2500000), '100.00004%')
  assert.equal(percentXP(6862, 6770), '101.36%')
  assert.deepEqual(switchPercent([99, 100, 101, 200], 100), ['99%', '100%', '101%', '200%'])
  assert.equal(percentXP(1, 10), '10%')
  assert.equal(percentXP(125, 1000, 1), '12.5%')
})

test('Extended axes keep the 100% reference visible across narrow and wide layouts', () => {
  for (const width of [170, 315, 608, 1100]) {
    for (const end of [6771, 6862, 13540, 1000000]) {
      const ticks = extendedTicks(6770, end, width)
      assert.ok(ticks.includes(6770))
      assert.ok(ticks.every((x, i) => x <= end && (!i || ((x - ticks[i - 1]) * width) / end >= 53)))
    }
  }
})

test('Discard thresholds refer to 100% and retain both the reference action and the later claim', () => {
  const phases = intervals([0, 100, 101, 199, 200])
  phases[1] = { ...phases[1], kind: 'target', id: 'later' }
  const result = redistributeIntervals(phases, 200, 2, 100)
  assert.equal(result.discarded, 1)
  assert.equal(result.phases.find((p) => p.from <= 100 && p.to >= 100)?.id, phases[1].id)
  assert.deepEqual(result.phases.at(-1), phases.at(-1))
  assert.equal(redistributeIntervals(phases, 200, 1, 100).discarded, 0)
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

test('A desktop meter can show all four corpse decisions on the first row', () => {
  const starts = [0, 0.9917, 0.9998, 1]
  const row = packMarkers(starts, 928, 123)
  assert.equal(row.levels, 1)
  assert.deepEqual(
    row.markers.map((m) => m.anchor),
    starts.map((x) => 123 + x * 805),
  )
  assert.ok(row.markers.every((m) => m.width >= 186))
  assert.equal(packMarkers(starts, 340, 84).levels, 2)
})
