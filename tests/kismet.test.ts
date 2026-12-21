import assert from 'node:assert/strict'
import test from 'node:test'
import type { Chest, ChestDrop } from '../src/domain/data'
import { alternatives, buildChest } from '../src/domain/dungeons'
import { withoutKismet } from '../src/domain/kismet'
import { defaults, globalDefaults } from '../src/domain/settings'
import { optimize, type Encounter } from '../src/domain/strategy'
import { pricing } from '../src/market/pricing'

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ≠ ' + b)
const handle = 'NECRON_HANDLE'
const recomb = 'RECOMBOBULATOR_3000'
const dye = 'DYE_NECRON'
const chest: Chest = {
  price: 20,
  quality: 1,
  loot: [
    [handle, 1, 5, 1, 1, 0],
    [recomb, 1, 0, 1, 3, 0],
  ],
}
const settings = defaults('catacombs')
const solo = alternatives([], Infinity)

// One draw pays 100 net with probability 1/4 and 'low' otherwise.
// Empty price books keep all outcomes independent of the bundled market.
function top(feather: number | undefined, { low = 5, hurdle = solo, claimOnly = true, box = chest } = {}) {
  const prices = pricing(
    { bazaar: { ts: 0, books: {} }, auctions: { ts: 0, bins: {} }, mayor: { ts: 0, name: '', perks: [] } },
    {
      ...globalDefaults,
      overrides: {
        KISMET_FEATHER: { buy: feather },
        [handle]: { sell: 125 },
        [recomb]: { sell: 20 + low },
        [dye]: { sell: 100 },
        ESSENCE_UNDEAD: { sell: 0 },
      },
    },
  )
  return buildChest(box, box.quality, 1, { ...settings, claimOnly }, prices, hurdle)
}

test('A small positive offer can be worth replacing, at most once', () => {
  const box = top(15)
  const { cash, kismet } = box.base
  near(box.standalone, 28.75)
  near(kismet.threshold, 13.75)
  near(kismet.retry, 0.75)
  // Give up 5 and pay 15 even when the new offer is another 5.
  near(kismet.cashGain, 0.75 * (28.75 - 5 - 15))
  near(cash, 35.3125)
  const selected = box.curve(handle, 100)!.eval(0)
  near(selected.appearance!, 1 / 4)
  near(selected.chance, 7 / 16)
  near(selected.gain, 0)
})

test('Following a no-reroll instruction keeps the current XP odds and the automatic cash baseline', () => {
  const box = top(15)
  const goal = box.curve(handle, 100)!
  const automatic = goal.eval(0.025, -5)
  assert.deepEqual(goal.eval(0.025, -5, true), automatic)
  assert.ok(automatic.kismet!.retry > 0)
  const keep = goal.eval(0.025, -5, false)
  // Halfway between the first two samples, the two offers pay 100 and 5.
  const p = (1 / 4 + 11 / 41) / 2
  near(keep.chance, p)
  near(keep.appearance!, p)
  near(keep.gain, 5 + 95 * p - 35.3125)
  const k = keep.kismet!
  near(k.price, 15)
  near(k.appearance, p)
  near(k.retry, 0)
  near(k.threshold, 0)
  near(k.cashGain, 0)
  near(k.valueGain, 0)
  const base = withoutKismet(box.base.kismet)
  near(base.price, 15)
  near(base.retry, 0)
  near(base.cashGain, 0)
  near(box.base.kismet.cashGain, 6.5625)
  near(goal.eval(0, 0, false).gain, -6.5625)
})

test('Keeping a first target uses its purchase odds only in claim mode, even with a free feather', () => {
  const hurdle = alternatives(
    [
      [
        { profit: 0, prob: 0.5 },
        { profit: 60, prob: 0.5 },
      ],
    ],
    Infinity,
  )
  for (const claimOnly of [false, true]) {
    const box = top(0, { low: 10, hurdle, claimOnly })
    const goal = box.curve(recomb, 100)!
    near(goal.eval(0).kismet!.retryTarget, 0.75)
    const keep = goal.eval(0, -40, false)
    near(keep.chance, claimOnly ? 0 : 0.75)
    near(keep.appearance!, 0.75)
    near(keep.gain, 0.25 * 70 + (claimOnly ? 0 : 0.75 * 5) - box.base.cash)
    assert.equal(keep.kismet!.purchaseDelta, claimOnly ? -40 : undefined)
    near(keep.kismet!.retryTarget, 0)
    near(keep.kismet!.price, 0)
    assert.equal(keep.kismet!.targetRule, undefined)
  }
})

test('A loss-making first target is rerolled like any other loss', () => {
  for (const claimOnly of [false, true]) {
    const box = top(15, { low: -10, claimOnly })
    near(box.base.cash, 32.5)
    const goal = box.curve(recomb, 100)!
    const start = goal.eval(0)
    near(start.appearance!, 0.75)
    near(start.kismet!.retry, 0.75)
    near(start.kismet!.retryTarget, 0.75)
    near(start.kismet!.cashGain, 7.5)
    near(start.chance, claimOnly ? 0 : 0.75)
    near(start.gain, 0)
    const full = goal.eval(1)
    near(full.appearance!, 1)
    near(full.kismet!.retry, 0)
    near(full.chance, claimOnly ? 0 : 1)
  }
})

test('An appearance spends the meter at most once when rerolling both hits and misses', () => {
  const box: Chest = {
    ...chest,
    loot: [chest.loot[0], [recomb, 1, 0, 1, 2, 0], ['ESSENCE_UNDEAD', 1, 0, 1, 1, 0]],
  }
  const result = top(15, { low: -10, claimOnly: false, box })
  const target = result.curve(recomb, 100)!.eval(0)
  // Keep the handle (1/4), replace both the target (1/2) and the essence (1/4).
  near(result.base.kismet.retry, 3 / 4)
  near(target.kismet!.retry, 3 / 4)
  near(target.kismet!.retryTarget, 1 / 2)
  near(target.chance, 1 / 2 + (1 / 4) * (1 / 2))
  near(target.gain, 0)
})

test('The key and the runner-up determine how much a better top chest adds', () => {
  const others = [[{ profit: 40, prob: 1 }], [{ profit: 10, prob: 1 }]]
  // Without a key the handle improves the best alternative by 60.
  // A 20 key lowers the hurdle to 20, a 5 key only lowers it to 10.
  for (const [key, baseline, margin, cutoff, total] of [
    [Infinity, 40, 0, 0, 55],
    [20, 40, 5, 25, 63.75],
    [5, 45, 7.5, 17.5, 73.125],
  ]) {
    const hurdle = alternatives(others, key)
    const { cash, kismet } = top(15, { hurdle }).base
    near(hurdle.baseline, baseline)
    near(kismet.margin, margin)
    near(kismet.threshold, cutoff)
    near(kismet.retry, margin > 0 ? 0.75 : 0)
    near(baseline + cash, total)
  }
})

test('A competing chest can halve the value of a visible offer and its purchase chance', () => {
  const other = [
    { profit: 0, prob: 0.5 },
    { profit: 60, prob: 0.5 },
  ]
  const hurdle = alternatives([other], Infinity)
  const box = top(10, { low: 10, hurdle })
  // Incremental offers are 70 or 5. Below 60 each extra coin adds half a coin on average.
  near(box.base.kismet.margin, 11.25)
  near(box.base.kismet.threshold, 22.5)
  near(box.base.kismet.cashGain, 0.75 * (11.25 - 5))
  const target = box.curve(recomb, 100)!.eval(0)
  near(target.appearance!, 0.75)
  // Reroll the 10-coin first target even though it could have been bought.
  near(target.kismet!.retryTarget, 0.75)
  near(target.chance, 0.75 * 0.375)
  near(target.gain, 0)
})

test('The XP lost on a reroll hit reduces strategic value without changing the sale price', () => {
  const goal = top(25, { low: 0 }).curve(handle, 100)!
  // Half-full meter doubles the handle weight. A second draw earns 40 before fees.
  const retry = goal.eval(0.5, -25)
  near(retry.kismet!.retry, 0.6)
  near(retry.chance, 0.64)
  near(retry.kismet!.cashGain, 9)
  near(retry.kismet!.valueGain, 3)
  const tie = goal.eval(0.5, -37.5)
  near(tie.kismet!.retry, 0)
  near(tie.chance, 0.4)
  near(tie.kismet!.cashGain, 0)
  near(tie.kismet!.valueGain, 0)
})

test('The live decision prices a reset using the next run’s own optimal reroll', () => {
  const box = top(30, { low: 0 })
  const run: Encounter = {
    name: 'Bedrock',
    xp: 25,
    weight: 1,
    cost: 0,
    loot: box.base.cash,
    kismet: box.base.kismet,
    goals: [box.curve(handle, 100)!],
    parts: [],
    expenses: [],
  }
  const next = optimize([run], 25, { ...globalDefaults, objective: 'next' })
  near(next.decisions[0].kismet!.retry, 2 / 3)
  near(next.selected!.chance, 5 / 9)
  near(next.expected, 320 / 9)

  // Terminal XP is worth (100 - 25) / 100 each. With one run left, keep the first offer
  // at both 25 and 50 XP. Their values are 775/12 and 975/12, a reset costs 50/3.
  const long = optimize([run], 25, { ...globalDefaults, objective: 'long' }, 2)
  near(long.xpValue, 0.75)
  near(long.decisions[0].kismet!.margin, 100 / 3 - 30 - 50 / 9)
  near(long.decisions[0].kismet!.retry, 0)
  near(long.selected!.chance, 1 / 3)
  near(long.selected!.advantage, 25 / 9)
  near(long.expected, 100 / 3)
})

test('A high-value dye naturally clears the profit cutoff, including across a prefix block', () => {
  // Twenty equally likely stacks worth 1..20 each have an independent 25% dye roll.
  const stacks = Array.from({ length: 20 }, (_, i): ChestDrop => [recomb, i + 1, 0, 0, 0, 1 / 20])
  const box: Chest = { price: 0, quality: 0, loot: [...stacks, [dye, 1, 0, 0, 0, 0.25]] }
  const result = top(15, { low: -19, box })
  near(result.base.kismet.threshold, 20.5)
  near(result.base.kismet.retry, 0.75)
  near(result.base.cash, 43)
  const goal = result.curve(dye, 100)!
  const half = goal.eval(0.5)
  near(half.appearance!, 0.5)
  near(half.kismet!.retry, 0.5)
  near(half.chance, 0.75)
  near(half.gain, 35)
  near(goal.eval(1).kismet!.retry, 0)
})

test('Interpolate the first draw before deciding whether the feather pays for itself', () => {
  // Halfway between sample points with handle odds 1/4 and 11/41.
  const p = (1 / 4 + 11 / 41) / 2
  for (const fee of [25.5, 26]) {
    const result = top(fee, { low: 0 }).curve(handle, 100)!.eval(0.025)
    near(result.appearance!, p)
    near(result.kismet!.retry, fee < 100 * p ? 1 - p : 0)
  }
})

test('Missing prices and exact ties keep the offer, while a free feather is usable', () => {
  for (const fee of [undefined, 23.75]) {
    const { cash, kismet } = top(fee).base
    near(kismet.retry, 0)
    near(kismet.cashGain, 0)
    near(cash, 28.75)
  }
  near(top(23.74).base.kismet.cashGain, 0.0075)
  near(top(0).base.cash, 46.5625)
})

test('A positive first target can be replaced, or kept on an exact tie', () => {
  for (const claimOnly of [true, false]) {
    const target = top(15, { claimOnly }).curve(recomb, 100)!.eval(0)
    near(target.kismet!.retryTarget, 0.75)
    near(target.kismet!.threshold, 13.75)
    near(target.kismet!.cashGain, 0.75 * (13.75 - 5))
    near(target.chance, claimOnly ? 0.75 ** 2 : 0.75)
    const tie = top(23.75, { claimOnly }).curve(recomb, 100)!.eval(0)
    near(tie.kismet!.retry, 0)
    near(tie.chance, 0.75)
  }
})

test('Passing up a target can beat buying or paying to reroll it', () => {
  // A 5-coin target costs 40 in future XP. Only the 100-coin handle
  // is worth buying, so a fresh roll is worth 25 before the feather.
  const claim = top(30).curve(recomb, 100)!.eval(0, -40)
  near(claim.kismet!.retry, 0)
  near(claim.kismet!.cashGain, 0)
  near(claim.kismet!.valueGain, 0)
  near(claim.chance, 0)
  near(claim.gain, 25 - 28.75)
  const cheap = top(15, { low: 15 }).curve(recomb, 100)!.eval(0, -40)
  near(cheap.kismet!.retryTarget, 0.75)
  near(cheap.kismet!.targetRule!, 50)
  near(cheap.kismet!.cashGain, 7.5)
  near(cheap.chance, 0)
  const instant = top(30, { claimOnly: false }).curve(recomb, 100)!.eval(0, -40)
  near(instant.kismet!.retry, 0)
  near(instant.chance, 0.75)
  // With a cheaper feather the same immediate reset cancels on both sides.
  const paid = top(15, { claimOnly: false }).curve(recomb, 100)!.eval(0, -40)
  near(paid.kismet!.retryTarget, 0.75)
  near(paid.kismet!.targetRule as number, 13.75)
  near(paid.kismet!.valueGain, paid.kismet!.cashGain)
})

test('Full progress forces the target but still rerolls low-value secondary loot', () => {
  // The handle is guaranteed but can still be paired with either drop.
  const box: Chest = {
    price: 20,
    quality: 2,
    loot: [
      [handle, 1, 5, 1, 1, 0],
      [recomb, 1, 0, 1, 1, 0],
      ['ESSENCE_UNDEAD', 1, 0, 1, 1, 0],
    ],
  }
  // The remaining roll pays either 25 (recomb) or 0 (essence).
  for (const claimOnly of [true, false]) {
    const result = top(5, { box, claimOnly })
    const goal = result.curve(handle, 100)!
    if (claimOnly) {
      const skip = goal.eval(1, -200)
      near(skip.appearance!, 1)
      near(skip.chance, 0)
      near(skip.kismet!.retry, 0)
      near(skip.gain, -result.base.cash)
    }
    const full = goal.eval(1, -40)
    near(full.appearance!, 1)
    near(full.chance, 1)
    near(full.kismet!.retry, 0.5)
    near(full.kismet!.retryTarget, 0.5)
    near(full.kismet!.threshold, 107.5)
    near(full.kismet!.cashGain, 3.75)
    near(full.kismet!.valueGain, 3.75)
    const keep = goal.eval(1, -40, false)
    near(keep.gain, 112.5 - result.base.cash)
    near(keep.kismet!.retry, 0)
    near(keep.chance, 1)
    assert.deepEqual(goal.eval(1, -40, true), full)
  }
})

test('A guarantee also retains random dye-chest variants, even with no natural dye chance', () => {
  const box: Chest = {
    price: 0,
    quality: 0,
    loot: [
      [recomb, 1, 0, 0, 0, 0.5],
      [recomb, 5, 0, 0, 0, 0.5],
      [dye, 1, 0, 0, 0, 0],
    ],
  }
  const target = top(10, { box }).curve(dye, 100)!
  near(target.eval(0).appearance!, 0)
  const full = target.eval(1)
  near(full.appearance!, 1)
  near(full.chance, 1)
  near(full.kismet!.threshold, 165)
  near(full.kismet!.retryTarget, 0.5)
  near(full.kismet!.cashGain, 20)
})

test('Competing chests and XP costs change both the buy and reroll cutoffs', () => {
  // Competing chest pays 150. Deduct 80 in XP from 125, 175 or 275.
  // Only 275 beats the competitor. A fresh roll earns 45/3 - 10.
  const box: Chest = {
    price: 0,
    quality: 0,
    loot: [
      [recomb, 1, 0, 0, 0, 1 / 3],
      [recomb, 3, 0, 0, 0, 1 / 3],
      [recomb, 7, 0, 0, 0, 1 / 3],
      [dye, 1, 0, 0, 0, 0.25],
    ],
  }
  const hurdle = alternatives([[{ profit: 150, prob: 1 }]], Infinity)
  const result = top(10, { box, hurdle })
  const goal = result.curve(dye, 100)!
  const full = goal.eval(1, -80)
  near(full.kismet!.retry, 2 / 3)
  near(full.kismet!.retryTarget, 2 / 3)
  near(full.chance, 1 / 3 + 2 / 9)
  near(full.kismet!.cashGain, (2 / 3) * (125 / 3 - 10))
  near(full.kismet!.valueGain, (2 / 3) * 5)
  near(full.kismet!.threshold, 235)
  assert.equal(full.kismet!.targetRule, undefined)
  const keep = goal.eval(1, -80, false)
  near(keep.chance, 1 / 3)
  near(keep.gain, 125 / 3 - result.base.cash)
  near(keep.kismet!.retry, 0)
  assert.equal(keep.kismet!.targetRule, undefined)
  assert.equal(withoutKismet(full.kismet!).targetRule, undefined)
})

test('Joint reroll and purchase choices agree with enumerating every chest combination', () => {
  const others = [
    [
      { profit: 0, prob: 0.4 },
      { profit: 65, prob: 0.6 },
    ],
    [
      { profit: 10, prob: 0.5 },
      { profit: 80, prob: 0.5 },
    ],
  ]
  for (const key of [Infinity, 0, 20, 90])
    for (const claimOnly of [true, false])
      for (const fee of [0, 7, 30])
        for (const delta of [0, -5, -25, -110, 10]) {
          const hurdle = alternatives(others, key)
          const box = top(fee, { hurdle, claimOnly, low: 35 })
          const actual = box.curve(recomb, 100)!.eval(0, delta)
          // The highest chest is checked first. After committing to keep or
          // reroll, the two lower offers become known and any affordable subset
          // may be purchased. Ties on purchases keep the meter.
          const rolls = [
            { target: false, p: 0.25, profit: 100 },
            { target: true, p: 0.75, profit: 35 },
          ]
          function keep(r: (typeof rolls)[number], spent: boolean) {
            let cash = 0,
              hit = 0
            for (const a of others[0])
              for (const b of others[1]) {
                const skip = Math.max(0, a.profit, b.profit, a.profit + b.profit - key)
                const take = r.profit + Math.max(0, a.profit - key, b.profit - key)
                const buy = take + (claimOnly && r.target ? delta : 0) > skip
                cash += a.prob * b.prob * (buy ? take : skip)
                if (spent || (r.target && (!claimOnly || buy))) hit += a.prob * b.prob
              }
            return { cash, hit }
          }
          let cash = 0,
            hit = 0,
            retry = 0
          for (const r of rolls) {
            const first = keep(r, false)
            let replacement = -fee,
              second = 0
            for (const u of rolls) {
              const outcome = keep(u, !claimOnly && r.target)
              replacement += u.p * outcome.cash
              second += u.p * outcome.hit
            }
            const reroll = replacement + second * delta > first.cash + first.hit * delta + 1e-8
            cash += r.p * (reroll ? replacement : first.cash)
            hit += r.p * (reroll ? second : first.hit)
            if (reroll) retry += r.p
          }
          near(actual.chance, hit)
          near(actual.gain, cash - hurdle.baseline - box.base.cash)
          near(actual.kismet!.retry, retry)
        }
})
