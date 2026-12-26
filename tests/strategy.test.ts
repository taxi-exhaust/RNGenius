import test from 'node:test'
import assert from 'node:assert/strict'
import {
  boost,
  earn,
  independent,
  nextXP,
  optimize,
  forecast,
  policy,
  planningRange,
  type Encounter,
} from '../src/domain/strategy'
import { globalDefaults as base, defaults } from '../src/domain/settings'
import { rollModel } from '../src/domain/pools'
import { planMineshaft, validShaft } from '../src/domain/mineshaft'

const approx = (a: number, b: number, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, a + ' ≠ ' + b)
function encounter(changes: Partial<Encounter> = {}): Encounter {
  return {
    name: 'Test',
    xp: 1,
    weight: 1,
    loot: 10,
    cost: 8,
    goals: [independent('X', 10, 0.05, 100)],
    parts: [],
    expenses: [],
    ...changes,
  }
}
test('An early hit resets banked XP. A full meter consumes one threshold and preserves excess', () => {
  assert.equal(nextXP(90, 15, 100, true), 15)
  assert.equal(nextXP(100, 15, 100, true), 15)
  assert.equal(nextXP(238, 15, 100, true), 153)
  assert.equal(nextXP(238, 15, 100, false), 253)
  assert.equal(nextXP(90, 15, 100, false), 105)
  assert.equal(boost(0.25), 1.5)
  assert.equal(boost(7), 3)
  approx(earn(25000, { ...defaults('frozen-corpses'), pity: 10 }), 27500)
})
test('Drop counts and probability of seeing one or more items remain distinct', () => {
  const model = rollModel({ from: 2, to: 4, extra: [0.2, 0.5] })
  approx(model.count, 3.7)
  const p = 0.14,
    m = 1 - p
  approx(model.any(p), 1 - ((m ** 2 + m ** 3 + m ** 4) / 3) * (1 - 0.2 * p) * (1 - 0.5 * p))
  assert.equal(model.any(0), 0)
  assert.equal(model.any(1), 1)
  approx(model.any(1e-7), 3.7e-7, 1e-12)
  const rich = independent('copies', 10, 0.7, 50).eval(0.75)
  assert.equal(rich.chance, 1)
  approx(rich.gain, 52.5)
})
test('The choice can be different for cash now, saving XP and redeeming a guarantee', () => {
  const e = encounter()
  const next = optimize([e], 9, { ...base, objective: 'next' })
  const hold = optimize([e], 9, base, 8)
  const claim = optimize([e], 10, base, 8)
  assert.equal(next.decisions[0].selected?.id, 'X')
  approx(next.decisions[0].cash, 11)
  assert.equal(hold.decisions[0].wait, true)
  assert.equal(hold.decisions[0].cash, 2)
  assert.equal(claim.decisions[0].selected?.ready, true)
  assert.equal(claim.decisions[0].cash, 97)
  assert.equal(claim.decisions[0].selected?.chance, 1)
})
test('A key cost, its skipped alternative, XP and missing costs all affect opening', () => {
  const free = encounter({ canSkip: true, weight: 0.5 })
  const key = encounter({ goals: [], loot: 0, cost: 6, canSkip: true, weight: 0.5 })
  const bad = encounter({ ...key, cost: Infinity })
  assert.equal(optimize([free, key], 0, { ...base, objective: 'next' }).decisions[1].open, false)
  const plan = optimize([free, key], 0, base, 4)
  assert.equal(plan.decisions[1].open, true)
  assert.equal(plan.decisions[1].cash, -6)
  assert.ok(plan.decisions[1].value > 0)
  assert.equal(optimize([free, bad], 10, base).decisions[1].open, false)
  assert.equal(optimize([bad], 0, base).expected, 0)
})
test('Full-meter value includes the cost of a loss-making corpse and excludes impossible lanes', () => {
  const paid = encounter({ canSkip: true, cost: 30 })
  const unreachable = encounter({ weight: 0, goals: [independent('Y', 1, 0.1, 10000000)] })
  const plan = optimize([paid, unreachable], 10, base)
  assert.equal(plan.xpValue, 7.5)
  assert.equal(plan.goal?.id, 'X')
  assert.equal(plan.decisions[0].open, true)
  assert.equal(plan.decisions[0].cash, 75)
})
test('One target is chosen before weighting openings, with different best items per pool', () => {
  const events = [
    encounter({ canSkip: true, weight: 5, goals: [independent('A', 100, 0.1, 200)] }),
    encounter({ canSkip: true, weight: 1, goals: [independent('B', 100, 0.1, 600)] }),
    encounter({ canSkip: true, weight: 1, goals: [independent('B', 100, 0.1, 600)], cost: 2000 }),
    encounter({ canSkip: true, weight: 0.1, goals: [] }),
  ]
  const g = { ...base, objective: 'next' as const }
  const a = optimize(events, 50, g)
  assert.equal(a.selected?.id, 'A')
  assert.deepEqual(
    a.decisions.map((d) => d.selected?.id),
    ['A', undefined, undefined, undefined],
  )
  assert.equal(a.decisions[1].cash, 2)
  assert.equal(a.decisions[2].open, false)
  const b = optimize(
    events.map((e, i) => (i === 1 ? { ...e, weight: 3 } : e)),
    50,
    g,
  )
  assert.equal(b.selected?.id, 'B')
  assert.equal(b.decisions[0].cash, 2)
  assert.equal(b.decisions[1].cash, 62)
  assert.equal(b.ranking.length, 2)
})

test('Joint grid agrees with exhaustive enumeration of all targets and 16 opening subsets on every turn', () => {
  const events = [
    encounter({ canSkip: true, weight: 4, goals: [independent('A', 10, 0.05, 100)] }),
    encounter({ canSkip: true, xp: 2, cost: 21, weight: 2, goals: [independent('B', 12, 0.2, 190)] }),
    encounter({
      canSkip: true,
      xp: 2,
      cost: 70,
      weight: 2,
      goals: [independent('B', 12, 0.2, 190), independent('A', 10, 0.1, 25)],
    }),
    encounter({ canSkip: true, xp: 4, cost: 50, weight: 1, goals: [independent('A', 10, 0.1, 170)] }),
  ]
  const turns = 5
  const referenceRate = (170 * 0.9 - 40) / 10
  const better = (190 * 0.8 - 11) / 12
  assert.ok(better > referenceRate)
  const memory = new Map<string, number>()
  function exact(n: number, x: number): number {
    if (!n) return x * better
    const key = n + '@' + x
    if (memory.has(key)) return memory.get(key)!
    let best = -Infinity
    for (const id of x >= 12 ? ['B'] : ['', 'A', 'B']) {
      for (let mask = 0; mask < 16; mask++) {
        let total = 0
        events.forEach((e, i) => {
          if (!(mask & (1 << i))) {
            total += e.weight * exact(n - 1, x)
            return
          }
          const goal = e.goals.find((t) => t.id === id)
          const o = goal?.eval(Math.min(1, x / goal.need)) ?? { gain: 0, chance: 0 }
          total +=
            e.weight *
            (e.loot -
              e.cost +
              o.gain +
              (1 - o.chance) * exact(n - 1, x + e.xp) +
              o.chance * exact(n - 1, Math.max(0, x - (goal?.need ?? 0)) + e.xp))
        })
        best = Math.max(best, total / 9)
      }
    }
    memory.set(key, best)
    return best
  }
  for (let x = 0; x <= 24; x++) {
    const compiled = policy(events, x, base, turns)
    const plan = optimize(events, x, base, turns, compiled)
    assert.equal(plan.goal?.id, 'B')
    approx(plan.xpValue, better)
    approx(compiled.v.at(x), exact(turns - 1, x))
    const delta = plan.decisions.reduce((sum, d, i) => sum + (d.open ? events[i].weight * d.value : 0), 0) / 9
    approx(delta + compiled.v.at(x), exact(turns, x))
  }
})

test('A delayed guarantee on one corpse lane ends the chart while other lanes keep targeting', () => {
  const events = [
    encounter({
      details: { sharedTarget: 0 },
      goals: [independent('scale', 10, 0.05, 100), independent('later', 20, 0.5, 200)],
    }),
    encounter({ goals: [independent('other', 100, 0.05, 100)] }),
  ]
  const plan = optimize(events, 10, { ...base, objective: 'next' })
  const { scale, limit, phases } = forecast(events, plan)
  assert.equal(scale, 10)
  assert.equal(limit, 20)
  assert.equal(plan.phase.claims, 0)
  assert.deepEqual(phases.at(-1)?.byType, ['later', 'other'])
  assert.equal(phases.at(-1)?.kind, 'target')
  assert.equal(phases.at(-1)?.claims, 1)
})

test('Forecast covers the range without gaps, preserving exact guarantee boundaries', () => {
  const e = encounter()
  const guide = forecast([e], optimize([e], 5, base, 8))
  const rows = guide.phases
  assert.equal(rows[0].from, 0)
  assert.ok(rows.some((x) => x.kind === 'save'))
  assert.equal(rows.at(-1)?.kind, 'claim')
  assert.equal(rows.at(-1)?.from, 10)
  rows.slice(1).forEach((row, i) => assert.equal(row.from, rows[i].to + 1))
})

test('A chart ends at the chosen target even with overfill or a more expensive dye in the pool', () => {
  const best = independent('best', 100, 0.02, 1000)
  const dye = independent('dye', 25_000_000, 1e-8, 4000)
  const events = [encounter({ goals: [best, dye] })]
  const g = { ...base, objective: 'next' as const }
  for (const xp of [0, 99, 100, dye.need + 15.2]) {
    const plan = optimize(events, xp, g)
    const guide = forecast(events, plan)
    assert.equal(plan.goal?.id, 'best')
    assert.equal(guide.limit, best.need)
    assert.equal(guide.phases.at(-1)?.from, 100)
    assert.equal(guide.phases.at(-1)?.to, 100)
    assert.equal(guide.phases.at(-1)?.id, 'best')
    assert.equal(plan.xp, xp)
  }
  const override = policy(events, dye.need, g, 1, 'dye')
  const plan = optimize(events, 0, g, 1, override)
  assert.equal(plan.locked, true)
  const chart = forecast(events, plan, override.v)
  assert.equal(chart.limit, dye.need)
  assert.equal(chart.phases.at(-1)?.kind, 'claim')
  assert.equal(chart.phases.at(-1)?.id, 'dye')
  assert.ok(chart.phases.every((p) => !p.id || p.id === 'dye'))
  assert.equal(planningRange(events, 'missing'), 100)
})
test('Earned XP between guarantees does not cause artificial claim and wait cycles', () => {
  const e = encounter({
    xp: 300,
    goals: [independent('best', 6525, 0.036, 4e6), independent('other', 26100, 0.02, 1000)],
  })
  const events = [e]
  const c = policy(events, 26100, base)
  const guide = forecast(events, optimize(events, 0, base, 32, c), c.v)
  const claims = guide.phases.filter((p) => p.kind === 'claim')
  assert.deepEqual(claims, [
    { from: 6525, to: 6525, kind: 'claim', id: 'best', open: 1, eligible: 1, missing: 0 },
  ])
  for (const xp of [6525, 10799, 10800, 10801, 11099, 11100, 11101, 25999, 26100]) {
    const choice = optimize(events, xp, base, 32, c).decisions[0]
    assert.equal(choice.selected?.id, 'best')
    assert.ok(choice.selected!.advantage >= -1e-5)
  }
})
test('Missing prices and excluded types stay outside the shared opening set', () => {
  const events = [
    encounter({ canSkip: true }),
    encounter({ canSkip: true, cost: Infinity }),
    encounter({ canSkip: true, cost: 2e5 }),
    encounter({ disabled: true, canSkip: true, goals: [independent('last', 247, 0.01, 1e8)] }),
  ]
  const guide = forecast(events, optimize(events, 0, base))
  assert.equal(guide.limit, 10)
  assert.ok(guide.phases.every((p) => p.missing === 2 && p.open === 1))
  assert.equal(guide.phases.at(-1)?.kind, 'claim')
})
test('Known mineshaft: a free opener can unlock a profitable key use in the same visit', () => {
  const free = encounter({ xp: 1, canSkip: true, goals: [] })
  const key = encounter({ canSkip: true, cost: 30, loot: 10 })
  const other = encounter({ canSkip: true, cost: 1e6, loot: 0 })
  const events = [free, key, other, other]
  const plan = optimize(events, 9, { ...base, objective: 'next' })
  assert.equal(plan.decisions[1].open, false)
  const { path, increment } = planMineshaft(events, plan, [1, 1, 1, 0])
  assert.equal(path.step?.index, 0)
  assert.equal(path.step?.miss.step?.index, 1)
  assert.equal(path.step?.miss.step?.id, 'X')
  assert.equal(path.step?.miss.step?.chance, 1)
  assert.equal(path.endXP, 1)
  assert.equal(path.cash, 77)
  assert.equal(increment, 77)
  assert.equal(path.step?.miss.step?.hit?.step, undefined)
})
test('Known mineshaft branches on hits without spending XP on the miss path', () => {
  const regular = encounter({ canSkip: true, xp: 2 })
  const events = Array(4).fill(regular)
  const plan = optimize(events, 5, { ...base, objective: 'next' })
  const { path } = planMineshaft(events, plan, [2, 0, 0, 0])
  assert.equal(path.step?.hit?.xp, 2)
  assert.equal(path.step?.miss.xp, 7)
  approx(path.cash, 2 + 5 + 0.1 * (2 + 2) + 0.9 * (2 + 7))
  const fairy = planMineshaft(events, plan, [0, 0, 0, 1])
  approx(fairy.path.cash, plan.decisions[3].cash)
})
test('Known mineshaft handles partial counts, isolated Fairy layouts and unavailable keys', () => {
  assert.equal(validShaft([2, 1, 1, 0]), true)
  assert.equal(validShaft([1, 1, 0, 1]), false)
  assert.equal(validShaft([2, 2, 1, 0]), false)
  assert.equal(validShaft([1, 0.5, 0, 0]), false)
  const events = Array(4).fill(encounter({ cost: Infinity, canSkip: true }))
  const plan = optimize(events, 6, base)
  const { path, missing } = planMineshaft(events, plan, [0, 0, 0, 1])
  assert.equal(path.step, undefined)
  assert.deepEqual(missing, [3])
  assert.equal(path.endXP, 6)
})

test('A pinned reward at 100% distinguishes an uneconomic key from an unfilled meter', () => {
  const events = [
    encounter({ canSkip: true, goals: [], cost: 0 }),
    encounter({ canSkip: true, goals: [independent('personal', 100, 0.01, 0)], cost: 200 }),
  ]
  const compiled = policy(events, 100, base, 8, 'personal')
  const plan = optimize(events, 100, base, 8, compiled)
  assert.equal(plan.phase.kind, 'hold')
  assert.equal(plan.phase.open, 1)
  assert.equal(plan.phase.id, 'personal')
  assert.equal(plan.goal?.ready, true)
  const guide = forecast(events, plan, compiled.v)
  assert.equal(guide.phases.at(-1)?.from, 100)
  assert.equal(guide.phases.at(-1)?.kind, 'hold')
  events[1].goals = [independent('personal', 100, 0.01, 500)]
  const profitable = optimize(events, 100, base, 8, policy(events, 100, base, 8, 'personal'))
  assert.equal(profitable.phase.kind, 'claim')
  assert.equal(profitable.phase.open, 3)
})
test('Zero-frequency or excluded types cannot supply a goal or contribute to a joint probability', () => {
  const unreachable = independent('absent', 4, 0.01, 10000)
  const events = [
    encounter({ canSkip: true, weight: 1 }),
    encounter({ canSkip: true, weight: 0, goals: [unreachable] }),
    encounter({ canSkip: true, weight: 3, goals: [unreachable], disabled: true }),
  ]
  const plan = optimize(events, 10, base)
  assert.deepEqual(
    plan.ranking.map((r) => r.id),
    ['X'],
  )
  assert.equal(plan.phase.open, 1)
  assert.equal(plan.selected?.chance, 0.25)
  approx(plan.expected, 97 / 4)
})
test('A fractional XP boundary uses the exact current state even when the displayed range has integer ticks', () => {
  const e = encounter({ xp: 1.75, canSkip: true })
  const events = [e]
  const compiled = policy(events, 10, base, 8)
  const short = optimize(events, 9.99, base, 8, compiled)
  assert.equal(short.phase.from, 9.99)
  assert.equal(short.goal?.ready, false)
  assert.notEqual(short.phase.kind, 'claim')
  const full = optimize(events, 10.01, base, 8, compiled)
  assert.equal(full.phase.kind, 'claim')
  assert.equal(full.phase.id, full.goal?.id)
  approx(nextXP(full.xp, e.xp, full.goal!.need, true), 1.76)
})
