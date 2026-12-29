import assert from 'node:assert/strict'
import test from 'node:test'
import snapshot from '../src/data/snapshot.json'
import type { Market } from '../src/market/api'
import { ANANKE_ID, featherLimit } from '../src/domain/ananke'
import { calculate } from '../src/domain/calculate'
import { redistributeIntervals } from '../src/domain/intervals'
import { defaults, globalDefaults } from '../src/domain/settings'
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
  for (const allowAnankeLoss of [false, true])
    for (const price of [0, 20, 27, 40])
      for (const match of [0.8, 1]) {
        const e = { ...board(price, match), allowAnankeLoss }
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
          const initialAppearance = x >= 500_000 ? 1 : 0.01 * (1 + (2 * x) / 500_000)
          for (let n = 0; n === 0 || x + (n - 1) * 150_000 < 500_000; n++) {
            const y = x + n * 150_000
            const appearance = y >= 500_000 ? 1 : 0.01 * (1 + (2 * y) / 500_000)
            if (n && !allowAnankeLoss && (appearance - initialAppearance) * 100 * match <= n * price + 1e-6)
              continue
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

test('Order prices: four 30M feathers for First Strike V at 110M require payback on later boards', () => {
  const first = 'ENCHANTMENT_FIRST_STRIKE_5'
  const market = structuredClone(snapshot) as unknown as Market
  market.auctions.bins[ANANKE_ID].price = 30_000_000
  market.bazaar.books[first].asks = [[110_000_000 / 0.9875, 10]]
  const run = (xp: number, planLength: number, meterTarget = first, allowAnankeLoss = false, guide = false) =>
    calculate(
      {
        page: 'experimentation',
        floor: 'F7',
        boss: 0,
        g: {
          ...globalDefaults,
          buyMode: 'orders',
          sellMode: 'orders',
          objective: planLength === 1 ? 'next' : 'long',
        },
        s: {
          ...defaults('experimentation'),
          switchCostPercent: 0,
          xp,
          planLength,
          meterTarget,
          allowAnankeLoss,
        },
      },
      market,
      guide,
    )
  for (const turns of [1, 32, 0]) {
    const auto = run(0, turns, '')
    assert.equal(auto.charge, 0)
    assert.equal(auto.plan.ranking.find((t) => t.id === first)?.feathers, 0)
    const { plan, prices, charge, guide } = run(0, turns, first, false, true)
    close(prices.sell(first), 110_000_000)
    assert.equal(prices.buy(ANANKE_ID), 30_000_000)
    assert.equal(plan.ananke?.count, 0)
    assert.equal(plan.phase.feathers, 0)
    assert.equal(charge, 0)
    assert.ok(guide!.phases.every((p) => p.feathers! <= 3))
    assert.equal(run(49_999, turns).charge, 0)
    const affordable = run(50_000, turns)
    assert.equal(affordable.plan.ananke?.count, 3)
    assert.equal(affordable.charge, 90_000_000)
    assert.equal(affordable.plan.ananke?.rollXP, 500_000)
    assert.ok(affordable.plan.ananke!.cashGain > 19_900_000)
    const carry = run(0, turns, first, true)
    if (turns === 1) assert.equal(carry.charge, 0)
    else {
      assert.equal(carry.plan.ananke?.count, 4)
      assert.equal(carry.charge, 120_000_000)
      assert.ok(carry.plan.ananke!.cashGain < -10_000_000)
      assert.ok(carry.plan.ananke!.valueGain > 0)
      close(carry.plan.expected - plan.expected, carry.plan.ananke!.cashGain)
    }
  }
})

test('Feathers must beat the best available no-purchase option after match odds and natural drops', () => {
  // At 50k, three feathers guarantee 99 in extra loot at a cost of 90.
  // An already full alternative earns 10. Pinning A excludes that option.
  const e = board(30)
  e.goals.push(independent('B', 50_000, 0, 10, 1, 1, true))
  const auto = optimize([e], 50_000, globalDefaults, 1)
  assert.equal(auto.selected?.id, 'B')
  assert.equal(auto.ranking.find((t) => t.id === 'A')?.feathers, 0)
  const pinned = optimize([e], 50_000, globalDefaults, 1, policy([e], 50_000, globalDefaults, 1, 'A'))
  assert.equal(pinned.ananke?.count, 3)
  close(pinned.ananke!.cashGain, 8.8)
  for (const trial of [board(30, 0.9), board(32.95), board(98.8 / 3)]) {
    // At 90% match odds or when the gain over natural drops is at most the cost, keep the coins.
    assert.equal(optimize([trial], 50_000, globalDefaults, 4).ananke?.count, 0)
  }
})

test('A later three-feather guarantee cannot be borrowed one XP early', () => {
  const e = board(30, 1, 0)
  e.xp = 400
  e.goals = [
    independent('A', 500_000, 0, 110, 1, 1, true),
    independent('B', 15_000, 0, 0, 1, 1, true),
    independent('Dye', 2_500_000, 0, 1, 1, 1, true),
  ]
  const { v, xpValue } = policy([e], 500_000, globalDefaults, 4)
  // V covers three future boards. After saving twice, only the upper
  // balance can afford the 90-coin guarantee. The last board earns 400 XP.
  close(v.at(49_199), 50_399 * xpValue)
  close(v.at(49_200), 110 - 90 + 400 * xpValue)
})

test('When banking and redeeming give equal total value, payback off takes the cash now', () => {
  // At most one match is possible over four boards. Both paths finish
  // with the same XP. The first can cash in 100 - 3 × 30 immediately.
  const e = { ...board(30, 1, 0), xp: 400, allowAnankeLoss: false }
  const plan = optimize([e], 90_000, globalDefaults, 4)
  assert.equal(plan.ananke?.count, 3)
  close(plan.ananke!.valueGain, 0)
  close(plan.ananke!.cashGain, 10)
})

test('Payback off keeps equivalent feather purchases together at integer and fractional board XP', () => {
  const first = 'ENCHANTMENT_FIRST_STRIKE_5'
  const page = 'experimentation'
  const g = {
    ...globalDefaults,
    buyMode: 'orders' as const,
    sellMode: 'orders' as const,
    overrides: { ANANKE_FEATHER: { buy: 30_000_000 }, [first]: { sell: 110_000_000 } },
  }
  const market = snapshot as unknown as Market
  for (const [planLength, pity, pairXP] of [
    [32, 3, 0],
    [32, 10, 1250],
    [0, 3, 0],
  ]) {
    const s = {
      ...defaults(page),
      switchCostPercent: 0,
      meterTarget: first,
      allowAnankeLoss: false,
      planLength,
      pity,
      pairXP,
      discardPercent: 0,
    }
    const run = (xp: number, guide = false) =>
      calculate({ page, floor: 'F7', boss: 0, s: { ...s, xp }, g }, market, guide)
    const {
      guide,
      events: [e],
    } = run(0, true)
    // No repeated switching between redeeming now and banking the same
    // purchase for one of the following boards.
    assert.deepEqual(
      guide!.phases.filter((p) => p.kind === 'claim').map((p) => [p.from, p.feathers]),
      [
        [50_000, 3],
        [200_000, 2],
        [350_000, 1],
        [500_000, 0],
      ],
    )
    assert.ok(guide!.phases.length <= 6)
    if (planLength) assert.equal(guide!.phases[1].from, Math.ceil(50_000 - (planLength - 1) * e.xp))
    for (const [xp, count] of [
      [49_999, 0],
      [50_000, 3],
      [90_123, 3],
      [100_000, 3],
      [199_999, 3],
      [200_000, 2],
      [349_999, 2],
      [350_000, 1],
      [500_000, 0],
    ]) {
      const { plan } = run(xp)
      assert.equal(plan.ananke?.count, count)
      assert.equal(plan.ranking.find((t) => t.id === first)?.feathers, count)
      if (count) assert.ok(plan.ananke!.cashGain > 0)
    }
  }
  for (const [planLength, pity, match] of [
    [32, 3, 100],
    [32, 10, 98],
    [0, 0, 98],
  ]) {
    const s = {
      ...defaults(page),
      switchCostPercent: 0,
      allowAnankeLoss: false,
      planLength,
      pity,
      match,
      discardPercent: 0,
    }
    const { guide, plan } = calculate({ page, floor: 'F7', boss: 0, s, g }, market, true)
    const { phases, limit } = guide!
    if (!planLength) assert.ok(plan.average?.converged)
    // Previously 740 ranges at 412 XP per board and 80 at a 98% match rate.
    assert.ok(phases.length <= 24, 'unexpected switches: ' + phases.length)
    assert.ok(phases.some((p) => p.from === 50000 && p.to === 199999 && p.feathers === 3))
    assert.ok(redistributeIntervals(phases, limit, 1).phases.length <= 14)
  }

  // This custom requirement and one feather have a GCD of just 1 XP.
  // Auto has a genuine single-XP opportunity before the top-up count drops.
  const s = {
    ...defaults(page),
    switchCostPercent: 0,
    allowAnankeLoss: false,
    pity: 3,
    requirements: { [first]: 500_001 },
  }
  const auto = calculate({ page, floor: 'F7', boss: 0, s: { ...s, xp: 200_000 }, g }, market, true)
  const { phases, limit } = auto.guide!
  assert.ok(phases.length <= 24)
  assert.ok(phases.some((p) => p.from === 200_000 && p.to === 200_000 && p.id === first && p.feathers === 3))
  assert.ok(!redistributeIntervals(phases, limit, 1).phases.some((p) => p.from === 200_000 && p.to === 200_000))
  assert.equal(auto.plan.selected?.id, first)
  assert.equal(auto.plan.ananke?.count, 3)
  const pinned = calculate({ page, floor: 'F7', boss: 0, s: { ...s, meterTarget: first }, g }, market, true)
  assert.deepEqual(
    pinned.guide!.phases.map((p) => p.from),
    [0, 37229, 50001, 200001, 350001, 500001],
  )
})
