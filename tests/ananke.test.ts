import assert from 'node:assert/strict'
import test from 'node:test'
import { featherLimit } from '../src/domain/ananke'
import { globalDefaults } from '../src/domain/settings'
import { forecast, independent, optimize, policy, type Encounter } from '../src/domain/strategy'

function board(price: number, match = 1, base = 0.01): Encounter {
  return {
    name: 'experiment',
    xp: 50_000,
    anankePrice: price,
    weight: 1,
    cost: 0,
    loot: 0,
    parts: [],
    expenses: [],
    goals: [independent('A', 500_000, base, 100, 1, match, true)],
  }
}
function close(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 1e-6, a + ' ≠ ' + b)
}

test('Pre-board purchases agree with exact multi-turn match and miss branches, including overflow', () => {
  // All states in this example are multiples of 50k. Enumerate the decision
  // tree directly, without using the optimizer's grid or transition helpers.
  for (const price of [0, 20, 40])
    for (const match of [0.8, 1]) {
      const e = board(price, match)
      const rate = Math.min(99 / 500_000, price / 150_000)
      function solve(
        x: number,
        turns: number,
      ): { value: number; count: number; cash: number; without: number } {
        if (!turns) return { value: x * rate, count: 0, cash: 0, without: x * rate }
        let value = x < 500_000 ? solve(x + 50_000, turns - 1).value : -Infinity
        let count = 0,
          cash = 0,
          without = value
        for (let n = 0; n === 0 || x + (n - 1) * 150_000 < 500_000; n++) {
          const y = x + n * 150_000
          const appearance = y >= 500_000 ? 1 : 0.01 * (1 + (2 * y) / 500_000)
          const chance = appearance * match
          const now = 100 * (appearance - 0.01) * match - n * price
          const hit = solve(Math.max(0, y - 500_000) + 50_000, turns - 1).value
          const miss = solve(y + 50_000, turns - 1).value
          const total = now + chance * hit + (1 - chance) * miss
          if (!n) without = Math.max(without, total)
          if (total > value + 1e-6 || (!n && Math.abs(total - value) < 1e-6)) {
            value = total
            cash = now
            count = n
          }
        }
        return { value, count, cash, without }
      }
      const model = policy([e], 600_000, globalDefaults, 4, 'A')
      close(model.xpValue, rate)
      for (let x = 0; x <= 600_000; x += 50_000) {
        const expected = solve(x, 4)
        const prev = solve(x, 3).value
        const plan = optimize([e], x, globalDefaults, 4, model)
        close(model.v.at(x), prev)
        close(plan.decisions[0].value, expected.value - prev)
        close(plan.expected, expected.cash)
        assert.equal(plan.ananke?.count, expected.count)
        close(plan.ananke!.valueGain, expected.value - expected.without)
      }
    }
})

test('A partial top-up can win before the guarantee and never awards more than one pair', () => {
  const e = board(8, 1, 0.5)
  const plan = optimize([e], 0, globalDefaults, 1)
  assert.equal(plan.ananke?.count, 2)
  assert.equal(plan.ananke?.rollXP, 300_000)
  assert.equal(plan.phase.kind, 'target')
  assert.equal(plan.selected?.chance, 1)
  close(plan.expected, 50 - 16)
  assert.equal(plan.selected?.remaining, 200_000)
})

test('Use fewer on a tie, including unusable matches, full meters and missing prices', () => {
  for (const e of [board(0, 0), board(Infinity), board(100, 1, 0)]) {
    const plan = optimize([e], 350_000, globalDefaults, 1)
    assert.equal(plan.ananke?.count, 0)
    assert.equal(plan.ananke?.cost, 0)
    assert.ok(Number.isFinite(plan.expected))
  }
  assert.equal(featherLimit(500_000, 500_000), 0)
  assert.equal(featherLimit(500_001, 500_000), 0)
  assert.equal(featherLimit(0, 2_500_000), 17)
  assert.equal(featherLimit(0, 1e12), 100)
})

test('Auto compares every eligible goal when a feather crosses the scale endpoint, pinning restricts it', () => {
  const e = board(10)
  e.goals.push(independent('B', 15_000, 0, 20, 1, 1, true))
  const auto = optimize([e], 0, globalDefaults, 1)
  assert.equal(auto.goal?.id, 'B')
  assert.equal(auto.selected?.id, 'A')
  assert.equal(auto.ananke?.count, 4)
  assert.equal(auto.expected, 59)
  assert.ok(forecast([e], auto).phases.every((p) => p.id === 'A' && p.feathers === 4))
  const pinned = optimize([e], 0, globalDefaults, 1, policy([e], 15_000, globalDefaults, 1, 'B'))
  assert.equal(pinned.selected?.id, 'B')
  assert.equal(pinned.ananke?.count, 1)
  assert.equal(pinned.expected, 10)
})
