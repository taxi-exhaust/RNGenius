import test from 'node:test'
import assert from 'node:assert/strict'
import seed from '../src/data/snapshot.json'
import type { Market } from '../src/market/api'
import { calculate } from '../src/domain/calculate'
import { defaults, globalDefaults, type Settings } from '../src/domain/settings'
import { loot, type Route } from '../src/domain/data'
import { ANANKE_XP, featherLimit } from '../src/domain/ananke'
import { optimize, policy, independent, type Encounter } from '../src/domain/strategy'

const market: Market = { ...(seed as unknown as Market), mayor: { name: 'Cole', perks: [], ts: 100 } }
function run(
  page: Route,
  xp: number,
  changes: Partial<Settings> = {},
  floor = 'M4',
  boss = 0,
  objective: 'next' | 'long' = 'next',
  guide = true,
) {
  return calculate(
    {
      page,
      boss,
      floor,
      g: { ...globalDefaults, objective },
      s: { ...defaults(page, boss, floor), xp, ...changes },
    },
    market,
    guide,
  )
}
test('An overfilled meter still picks the highest current net return', () => {
  for (const [page, xp, floor, id] of [
    ['catacombs', 87900, 'M4', 'SPIRIT_MASK'],
    ['catacombs', 160020, 'F6', 'GIANTS_SWORD'],
    ['slayer', 2500000, 'F7', 'WARDEN_HEART'],
  ] as const) {
    const { plan, guide } = run(page, xp, {}, floor)
    assert.ok(guide!.limit < xp)
    assert.equal(plan.selected?.id, id)
    assert.equal(plan.ranking[0].id, id)
    assert.equal(plan.expected, run(page, xp, { meterTarget: id }, floor).plan.expected)
    assert.deepEqual(run(page, xp, { discardPercent: 100 }, floor).plan, plan)
  }
})
test('Pinned guarantees can lose money. Keep saving at and beyond full, including the lookahead', () => {
  for (const [page, xp, meterTarget] of [
    ['catacombs', 4395, 'HOT_POTATO_BOOK'],
    ['crystal-nucleus', 35000, 'ENCHANTMENT_FORTUNE_4'],
  ] as const)
    for (const [objective, planLength] of [
      ['next', 32],
      ['long', 32],
      ['long', 0],
    ] as const) {
      const {
        events: [e],
        plan,
        guide,
      } = run(page, xp, { meterTarget, planLength }, 'M4', 0, objective)
      assert.equal(plan.phase.kind, 'save')
      assert.equal(guide!.phases.at(-1)?.kind, 'save')
      assert.equal(plan.expected, e.loot - e.cost)
      assert.ok(plan.goal!.gain < 0)
      assert.ok(Math.abs(plan.decisions[0].progressValue) < 0.001)
    }
})
test('Experiments rank each target with its own Ananke purchase', () => {
  const { plan } = run('experimentation', 200000)
  const id = 'ENCHANTMENT_PROTECTION_6'
  const alt = plan.ranking.find((t) => t.id === id)!
  assert.equal(plan.ananke!.count, 2)
  assert.equal(alt.feathers, 0)
  assert.equal(alt.gain, run('experimentation', 200000, { meterTarget: id }).plan.selected!.gain)
  assert.ok(alt.gain > 2_800_000)
  assert.equal(plan.selected!.feathers, 2)
})
test('A renewal policy agrees with independent fixed-target cycle averages on reachable XP states', () => {
  for (const [page, id, boss, firstSave, average] of [
    ['crystal-nucleus', 'DIVAN_ALLOY', 0, 544000, 3500048.0974],
    ['slayer', 'HIGH_CLASS_ARCHFIEND_DICE', 5, 120000, 493910.3125],
    ['experimentation', 'ENCHANTMENT_FIRST_STRIKE_5', 0, 258000, 646554.8674],
  ] as const) {
    const { plan, events, guide } = run(page, firstSave, { meterTarget: id, planLength: 0 }, 'F7', boss, 'long')
    assert.ok(plan.average?.converged)
    assert.ok(Math.abs(plan.average.low - average) < 1)
    assert.equal(plan.phase.kind, 'save')
    assert.equal(
      guide!.phases.find((x) => x.from <= firstSave - events[0].xp && x.to >= firstSave - events[0].xp)?.id,
      id,
    )
    assert.equal(guide!.phases.at(-1)?.kind, 'claim')
  }
})
test('Two guarantees can favor different targets for immediate cash and repeated play', () => {
  // Neither can drop at partial XP. Redeeming A twice pays 200 per
  // 8 XP, while a single B pays 180. Each attempt also pays 10.
  const e: Encounter = {
    name: 'example',
    weight: 1,
    xp: 1,
    goals: [independent('A', 4, 0, 100), independent('B', 8, 0, 180)],
    loot: 10,
    cost: 0,
    expenses: [],
    parts: [],
  }
  const g = globalDefaults,
    c = policy([e], 8, g, 0)
  const avg = optimize([e], 8, g, 0, c)
  assert.ok(avg.average?.converged)
  assert.ok(Math.abs(avg.average.low - 35) < 0.001)
  assert.equal(avg.selected?.id, 'A')
  assert.equal(optimize([e], 8, { ...g, objective: 'next' }).selected?.id, 'B')
})

test('At every built-in threshold Auto matches exhaustive cash maximization, including saving', () => {
  function check(page: Route, floor = 'F7', boss = 0, stake = 5) {
    const { events } = run(page, 0, { stake, autoDye: false, dye: 1 }, floor, boss, 'next', false)
    const [e] = events
    for (const x of new Set(e.goals.map((t) => t.need))) {
      const auto = optimize(events, x, { ...globalDefaults, objective: 'next' })
      let best = 0
      for (const t of e.goals) {
        const max = e.anankePrice === undefined ? 0 : featherLimit(x, t.need)
        for (let k = 0; k <= max; k++) {
          const gain = t.eval((x + ANANKE_XP * k) / t.need).gain
          best = Math.max(best, gain - k * (e.anankePrice ?? 0))
        }
      }
      assert.ok(
        Math.abs(auto.expected - (e.loot - e.cost + best)) < 0.01,
        [page, floor, boss, stake, x].join(' '),
      )
    }
  }
  check('crystal-nucleus')
  for (const floor of Object.keys(loot.floors)) check('catacombs', floor)
  for (const boss of loot.slayers.keys()) check('slayer', 'F7', boss)
  for (let stake = 0; stake <= 5; stake++) check('experimentation', 'F7', 0, stake)
})

test('F5 guarantee is offered every time but sometimes costs more XP than it earns', () => {
  const { plan } = run('catacombs', 19050, {}, 'F5', 0, 'long')
  const decision = plan.decisions[0]
  assert.equal(plan.selected?.id, 'RECOMBOBULATOR_3000')
  assert.equal(decision.kismet!.appearance, 1)
  assert.equal(decision.kismet!.retry, 0)
  assert.ok(Math.abs(plan.selected!.chance - 0.78303487) < 0.00001)
  assert.ok(decision.kismet!.purchaseDelta! < -4e6)
  assert.ok(plan.selected!.advantage > 0)
  const instant = run('catacombs', 19050, { claimOnly: false }, 'F5', 0, 'long')
  assert.equal(instant.plan.goal!.chance, 1)
})

test('Superpairs separates missing rates from a deliberate zero and supports individual overrides', () => {
  const id = 'ENCHANTMENT_FIRST_STRIKE_5'
  for (const stake of [3, 4]) {
    const check = (s: Partial<Settings>) =>
      run('experimentation', 100000, { stake, ...s }, 'F7', 0, 'long', false)
    const unknown = check({}),
      zero = check({ assumeZeroUltra: true }),
      estimate = check({ lowerUltra: 0.1 })
    assert.equal(unknown.drops[id].chance, undefined)
    assert.equal(unknown.events[0].details!.unknownUltra, 1)
    assert.equal(zero.events[0].details!.unknownUltra, 0)
    assert.equal(zero.drops[id].chance, 0)
    assert.equal(unknown.plan.expected, zero.plan.expected)
    assert.equal(estimate.events[0].details!.unknownUltra, 0)
    assert.ok(estimate.drops[id].chance! > 0)
    assert.equal(estimate.plan.selected?.id, id)
    assert.equal(check({ rates: { [id + '@' + stake]: 0 } }).drops[id].chance, 0)
  }
})

test('Slayer full-meter copy assumptions keep the same pre-guarantee drops and single XP debit', () => {
  const id = 'FOUL_FLESH'
  function target(slayerOverflow: boolean) {
    return run('slayer', 5000, { magicFind: 500, slayerOverflow, meterTarget: id }).events[0].goals.find(
      (t) => t.id === id,
    )!
  }
  const base = target(false),
    boost = target(true)
  assert.equal(base.need, 5000)
  assert.deepEqual(base.eval(4999 / 5000), boost.eval(4999 / 5000))
  for (const [t, packs] of [
    [base, 1],
    [boost, 1.8],
  ] as const) {
    assert.equal(t.eval(1).chance, 1)
    assert.ok(Math.abs(t.eval(1).gain / t.value + 0.6 - packs) < 1e-8)
  }
})

test('Repeated Superpairs include the feather cost, failed matches and overfill', () => {
  const goal = independent('A', 500000, 0, 100, 1, 0.8, true)
  // Each attempt earns 50k XP. Each successful match spends 500k.
  // A 150k feather costs 3. Long-run cost = (0.8 × 500k − 50k) × 3 / 150k.
  const e: Encounter = {
    name: 'board',
    weight: 1,
    xp: 50000,
    anankePrice: 3,
    goals: [goal],
    loot: 0,
    cost: 0,
    expenses: [],
    parts: [],
  }
  const result = optimize([e], 200000, globalDefaults, 0)
  assert.ok(result.average?.converged)
  assert.ok(Math.abs(result.average.low - 73) < 0.01)
  assert.equal(result.ananke?.count, 2)
  assert.equal(result.expected, 74)
  assert.equal(result.selected?.chance, 0.8)
  assert.equal(result.ranking[0].feathers, 2)
})
