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
test('Grid solver agrees with an exhaustive finite-horizon solution on an integer lattice', () => {
  const events = [
    encounter({ weight: 2, canSkip: true }),
    encounter({ weight: 1, xp: 3, cost: 24, canSkip: true, goals: [independent('Y', 15, 0.2, 190)] }),
  ]
  const h = 5
  const rate = optimize(events, 0, base, h).xpValue
  // Independent reference recurrence enumerates all branches including no target.
  function run(steps: number, bank: number): number {
    if (!steps) return bank * rate
    return events.reduce(
      (sum, e) => sum + (e.weight / 3) * Math.max(run(steps - 1, bank), ...choices(e, steps, bank)),
      0,
    )
  }
  function choices(e: Encounter, steps: number, bank: number) {
    const base = e.loot - e.cost,
      next = bank + e.xp,
      miss = run(steps - 1, next)
    return [
      base + miss,
      ...e.goals.map((t) => {
        const o = t.eval(Math.min(1, bank / t.need))
        const hit = run(steps - 1, Math.max(0, bank - t.need) + e.xp)
        return base + o.gain + o.chance * hit + (1 - o.chance) * miss
      }),
    ]
  }
  for (const xp of [0, 2, 9, 10, 14, 15, 22]) {
    const plan = optimize(events, xp, base, h)
    events.forEach((e, i) => {
      const advantage = Math.max(...choices(e, h, xp)) - run(h - 1, xp)
      approx(plan.decisions[i].value, advantage)
      assert.equal(plan.decisions[i].open, advantage >= 0)
    })
  }
})
test('Forecast covers the range without gaps, preserving exact guarantee boundaries', () => {
  const e = encounter()
  const guide = forecast([e], optimize([e], 5, base, 8))
  const rows = guide.phases[0]
  assert.equal(rows[0].from, 0)
  assert.ok(rows.some((x) => x.kind === 'save'))
  assert.equal(rows.at(-1)?.kind, 'claim')
  assert.equal(rows.at(-1)?.from, 10)
  rows.slice(1).forEach((row, i) => assert.equal(row.from, rows[i].to + 1))
})

test('The guide extends beyond the best per-XP target and includes one-point full claims', () => {
  const best = independent('best', 100, 0.02, 1000)
  const dye = independent('dye', 25_000_000, 1e-8, 4000)
  const events = [encounter({ goals: [best, dye] })]
  const g = { ...base, objective: 'next' as const }
  const plan = optimize(events, 0, g)
  const guide = forecast(events, plan)
  assert.equal(plan.goal?.id, 'best')
  assert.equal(guide.limit, dye.need)
  const bands = guide.phases[0]
  assert.deepEqual(bands.at(-1), { from: dye.need, to: dye.need, kind: 'claim', id: 'dye' })
  assert.equal(bands.find((p) => p.from === 100)?.id, 'best')
  assert.equal(planningRange(events, dye.need + 15.2), dye.need + 16)
})
test('Earned XP between guarantees does not cause artificial claim and wait cycles', () => {
  const e = encounter({
    xp: 300,
    goals: [independent('best', 6525, 0.036, 4e6), independent('other', 26100, 0.02, 1000)],
  })
  const events = [e]
  const c = policy(events, 26100, base)
  const guide = forecast(events, optimize(events, 0, base, 32, c), c.v)
  const claims = guide.phases[0].filter((p) => p.kind === 'claim')
  assert.deepEqual(claims, [{ from: 6525, to: 26100, kind: 'claim', id: 'best' }])
  for (const xp of [6525, 10799, 10800, 10801, 11099, 11100, 11101, 25999, 26100]) {
    const choice = optimize(events, xp, base, 32, c).decisions[0]
    assert.equal(choice.selected?.id, 'best')
    assert.ok(choice.selected!.advantage >= -1e-5)
  }
})
test('Four lanes preserve missing prices and one common XP axis', () => {
  const events = [
    encounter({ canSkip: true }),
    encounter({ canSkip: true, cost: Infinity }),
    encounter({ canSkip: true, cost: 2e5 }),
    encounter({ goals: [independent('last', 247, 0.01, 1000)] }),
  ]
  const guide = forecast(events, optimize(events, 0, base))
  assert.equal(guide.limit, 247)
  assert.equal(guide.phases.length, 4)
  assert.deepEqual(guide.phases[1], [{ from: 0, to: 247, kind: 'missing' }])
  assert.equal(guide.phases[2].length, 1)
  assert.equal(guide.phases[2][0].kind, 'skip')
  for (const rows of guide.phases) assert.equal(rows.at(-1)?.to, 247)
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
