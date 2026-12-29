import assert from 'node:assert/strict'
import test from 'node:test'
import snapshot from '../src/data/snapshot.json'
import { bonusPreset } from '../src/domain/boosts'
import { calculate } from '../src/domain/calculate'
import { defaults, globalDefaults, type Settings } from '../src/domain/settings'
import { shaftLayouts, shaftPolicy } from '../src/domain/shaftPolicy'
import { weighted } from '../src/domain/pools'
import { pricing } from '../src/market/pricing'
import type { Market } from '../src/market/api'
import overrides from './fixtures/corpse-prices.json'

// Fixed post-tax prices from the comparison with Glacite Lab, 21 Dec 2026.
// 8.6% Fairy, max perks, held crystals, no powder value, market keys.
const page = 'frozen-corpses'
const full = {
  ...defaults(page),
  ...bonusPreset(page, 0, true),
  customFairy: true,
  fairy: 8.6,
  autoDye: false,
  dye: 1,
}
const market = snapshot as unknown as Market
const locket = 'SHATTERED_PENDANT'
function check(xp: number, changes: Partial<Settings> = {}, objective: 'next' | 'long' = 'long') {
  const s = { ...full, shaft: [0, 0, 0, 1], ...changes, xp }
  return calculate(
    { page, boss: 0, floor: 'F7', s, g: { ...globalDefaults, objective, overrides } },
    market,
    true,
    true,
  )
}
function near(a: number, b: number, tolerance = 1e-7) {
  assert.ok(Math.abs(a - b) < tolerance, a + ' vs ' + b)
}

test('Generated shafts preserve Fairy exclusivity, bonus spawns and type frequencies', () => {
  for (const [fairy, extra] of [
    [0, 0],
    [1, 1],
    [0.086, 0.455],
  ]) {
    const layouts = shaftLayouts(fairy, extra)
    const counts = [0, 0, 0, 0]
    const sizes = [0, 0, 0, 0, 0]
    for (const { types, probability } of layouts) {
      if (types.includes(3)) assert.deepEqual(types, [3])
      for (const i of types) counts[i] += probability
      sizes[types.length] += probability
    }
    const normal = 1 - fairy
    near(sizes[1], fairy)
    near(sizes[2], (normal * (1 - extra)) / 2)
    near(sizes[3], normal / 2)
    near(sizes[4], (normal * extra) / 2)
    for (const [i, p] of [0.5, 0.25, 0.25].entries()) near(counts[i], normal * (2.5 + extra) * p)
  }
})

test('Known long-run policy agrees with independent 50 XP renewal estimate and skips late Vanguard banking', () => {
  const { plan, guide } = check(2450000, { switchCostPercent: 0 })
  assert.ok(plan.average?.converged)
  // Renewal propagation gives about 1,042,851 coins per generated shaft.
  near((plan.average.high + plan.average.low) / 2, 1042851, 30)
  assert.ok(plan.average.high - plan.average.low < 1)
  assert.deepEqual(
    guide!.phases.map((p) => p.open),
    [7, 15, 7, 15],
  )
  near(guide!.phases[1].from, 344500, 5000)
  near(guide!.phases[2].from, 922000, 5000)
  assert.equal(guide!.phases[1].id, locket)
  for (const xp of [2450000, 2499500])
    for (const planLength of [8, 32, 64, 128]) {
      const raw = check(xp, { planLength, switchCostPercent: 0, discardPercent: 0 })
      const simple = check(xp, { planLength, switchCostPercent: 0, discardPercent: 100 })
      assert.equal(raw.plan.phase.open, 7)
      assert.equal(raw.shaft!.path.step, undefined)
      assert.equal(raw.shaft!.increment, 0)
      near(raw.plan.decisions[3].value, -637000, 5000)
      assert.deepEqual(simple.plan, raw.plan)
      assert.deepEqual(simple.shaft, raw.shaft)
      if (xp === 2450000) assert.deepEqual(raw.plan, plan)
    }
  assert.equal(check(500000).shaft!.path.step?.id, locket)
  const full = check(2500000)
  assert.equal(full.shaft!.path.step?.id, locket)
  assert.equal(full.shaft!.path.step?.hit?.xp, 27500)
})

test('Full progress does not remove actions. Main chart and known shaft can adapt after observing the type', () => {
  for (const xp of [2499999, 2500000, 2500001]) {
    const { plan, shaft } = check(xp, { shaft: [1, 0, 0, 0] }, 'next')
    assert.equal(plan.goal?.id, locket)
    assert.equal(plan.decisions[0].selected?.id, 'UMBER_KEY')
    assert.equal(plan.decisions[1].selected?.id, 'CAGED_WISP')
    assert.equal(plan.phase.byType?.[0], 'UMBER_KEY')
    assert.equal(shaft!.path.step?.id, 'UMBER_KEY')
    assert.equal(Math.round(shaft!.increment), 3499922)
  }
  const pinned = check(2500000, { meterTarget: locket, shaft: [1, 0, 0, 0] }, 'next')
  assert.ok(pinned.plan.locked)
  assert.equal(pinned.shaft!.path.step?.id, undefined)
  assert.equal(Math.round(pinned.shaft!.increment), 242497)
  const preset = check(2500000, { sharedTarget: true, shaft: [1, 0, 0, 0] }, 'next')
  assert.equal(preset.plan.selected?.id, 'CAGED_WISP')
  assert.equal(Math.round(preset.plan.expected), 22812829)
  assert.equal(preset.shaft!.path.step?.id, 'UMBER_KEY')
})

test('Unavailable bodies remain in the shaft distribution. Empty shafts earn zero', () => {
  const { events } = check(0)
  // With no targets, the Bellman residual is exactly the expected payout of
  // all profitable bodies. A missing key and an exclusion both remove actions.
  const inputs = events.map((e) => ({ ...e, goals: [], loot: 100, cost: 0 }))
  inputs[1].disabled = true
  inputs[2].cost = Infinity
  const solution = shaftPolicy(inputs)
  near(solution.average.low, 100 * (events[0].weight + events[3].weight))
  near(solution.average.high, solution.average.low)
  for (const e of inputs) e.disabled = true
  near(shaftPolicy(inputs).average.high, 0)
})

test('Corpse boost ends on the first target hit. Remaining draws have ordinary expected value', () => {
  const s = defaults(page)
  const prices = pricing(
    market,
    { ...globalDefaults, overrides: { UMBER_KEY: { sell: 100 }, TUNGSTEN_KEY: { sell: 0 } } },
    0,
  )
  for (const stopAtHit of [true, false]) {
    const pool = weighted(
      {
        pool: [
          ['UMBER_KEY', 1, 1],
          ['TUNGSTEN_KEY', 1, 1],
        ],
        targets: { UMBER_KEY: 100, DYE_FROSTBITTEN: 200 },
        rolls: { from: 2, to: 2, extra: [] },
        dye: 'DYE_FROSTBITTEN',
        dyeRate: 0,
        stopAtHit,
      },
      s,
      prices,
    )
    const goal = pool.goals[0]
    near(goal.eval(0.5).chance, 8 / 9)
    near(goal.eval(0.5).gain, (stopAtHit ? 1 + 1 / 3 : 2) * (2 / 3 - 1 / 2) * 100)
    near(goal.eval(1).gain, 50)
  }
})

test('A four-opening guarantee cycle credits XP on the claim and includes skipped shafts', () => {
  const { events } = check(0)
  // All normal bodies can pay 5 to earn 25k XP. The meter replaces a
  // draw worth zero with 100 at 100k XP. In steady state each fourth body
  // claims, and starts the next cycle at 25k. Fairy shafts are skipped.
  const goal = {
    id: 'guarantee',
    need: 100000,
    value: 100,
    eval: (progress: number) => (progress >= 1 ? { gain: 100, chance: 1 } : { gain: 0, chance: 0 }),
  }
  const ordinary = events.map((e, i) => ({
    ...e,
    disabled: i === 3,
    cost: 5,
    loot: 0,
    xp: 25000,
    goals: [goal],
  }))
  const solution = shaftPolicy(ordinary)
  const expected = (100 / 4 - 5) * (1 - full.fairy / 100) * (2.5 + events[0].details!.extra)
  assert.ok(solution.average.converged)
  near(solution.average.low, expected, 1e-4)
  near(solution.average.high, expected, 1e-4)
  near(shaftPolicy(ordinary, 'other').average.high, 0)
})
