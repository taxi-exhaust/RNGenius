import test from 'node:test'
import assert from 'node:assert/strict'
import { actionEarnings, planEarnings } from '../src/domain/earnings'
import { calculate } from '../src/domain/calculate'
import { defaults, globalDefaults, type Settings } from '../src/domain/settings'
import { optimize, independent, type Encounter } from '../src/domain/strategy'
import type { Path } from '../src/domain/mineshaft'
import { type Route } from '../src/domain/data'
import type { Market } from '../src/market/api'
import snapshot from '../src/data/snapshot.json'

const market = snapshot as unknown as Market
function run(page: Route, xp: number, patch: Partial<Settings> = {}, objective: 'long' | 'next' = 'long') {
  const floor = 'M3'
  return calculate(
    {
      page,
      boss: 0,
      floor,
      g: { ...globalDefaults, objective },
      s: { ...defaults(page, 0, floor), xp, ...patch },
    },
    market,
    false,
    page === 'frozen-corpses',
  )
}
const close = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-5, x + ' ≠ ' + y)

test('Every profit uses the target once and the same XP delta as the decision, for all activities and objectives', () => {
  for (const objective of ['long', 'next'] as const) {
    for (const page of [
      'frozen-corpses',
      'crystal-nucleus',
      'catacombs',
      'slayer',
      'experimentation',
    ] as const) {
      const { plan, events } = run(page, page === 'frozen-corpses' ? 2486200 : 1530, {}, objective)
      const result = planEarnings(events, plan)
      close(result.cash, plan.expected)
      close(result.base + result.target, result.cash)
      close(result.cash + result.progress, result.total)
      if (objective === 'next') close(result.progress, 0)
      for (const [i, d] of plan.decisions.entries()) {
        const one = actionEarnings(d)
        close(one.base, events[i].loot - events[i].cost)
        close(one.target, d.selected?.gain ?? 0)
        close(one.progress + one.cash, d.value)
      }
    }
  }
})

test('A key with negative cash and positive XP-adjusted profit is shown as a gain. Skips keep their weights.', () => {
  const { plan, events } = run('frozen-corpses', 2486200, { extraLoot: 160000 })
  const tungsten = actionEarnings(plan.decisions[2])
  assert.ok(tungsten.cash < 0 && tungsten.total > 0)
  assert.deepEqual(
    plan.decisions.map((d) => d.open),
    [true, false, true, false],
  )
  const result = planEarnings(events, plan)
  const weight = events.reduce((sum, e) => sum + e.weight, 0)
  close(result.total, (plan.decisions[0].value * events[0].weight + tungsten.total * events[2].weight) / weight)
  assert.ok(result.total > result.cash && result.total > 0)
  const all = run('frozen-corpses', 0, { extraLoot: 50000000 })
  const skips = run('frozen-corpses', 0, { extraCost: 1000000000 })
  assert.ok(all.plan.decisions.every((d) => d.open))
  close(planEarnings(all.events, all.plan).cash, all.plan.expected)
  assert.deepEqual(planEarnings(skips.events, skips.plan), {
    base: 0,
    target: 0,
    cash: 0,
    progress: 0,
    total: 0,
  })
})

test('Temporary choices and guarantees use the active item, including the cost of spending banked XP', () => {
  const m3 = run('catacombs', 1, { switchCostPercent: 0 })
  assert.equal(m3.plan.selected?.id, 'RECOMBOBULATOR_3000')
  assert.equal(m3.plan.goal?.id, 'FIRST_MASTER_STAR')
  close(planEarnings(m3.events, m3.plan).target, m3.plan.selected!.gain)
  const claim = run('frozen-corpses', 2500000)
  const one = actionEarnings(claim.plan.decisions[3])
  assert.ok(one.target > 0 && one.progress < 0 && Math.abs(one.total) < 1e-4 && one.total < one.cash)
  const aggregate = planEarnings(claim.events, claim.plan)
  assert.ok(aggregate.target > 0 && aggregate.progress < 0)
  close(aggregate.total, aggregate.base + aggregate.target + aggregate.progress)
})

test('A missing required price produces no numerical total, and an unavailable key cannot poison the average', () => {
  const missing: Encounter = {
    name: 'Unknown',
    xp: 1,
    weight: 1,
    loot: 10,
    cost: Infinity,
    goals: [],
    parts: [],
    expenses: [],
  }
  const only = optimize([missing], 5, globalDefaults)
  assert.ok(!Number.isFinite(planEarnings([missing], only).total))
  const events = [
    { ...missing, canSkip: true },
    { ...missing, canSkip: true, cost: 5, goals: [independent('X', 10, 0.02, 100)] },
  ]
  const plan = optimize(events, 5, globalDefaults)
  const result = planEarnings(events, plan)
  close(result.total, plan.decisions[1].value / 2)
  close(result.cash, plan.decisions[1].cash / 2)
})

test('Automatic Ananke purchases reduce target income once, leaving fixed costs and gross loot unchanged', () => {
  const ready = run('experimentation', 500000, {}, 'next')
  const full = planEarnings(ready.events, ready.plan)
  assert.equal(ready.charge, 0)
  assert.equal(ready.plan.ananke?.cashGain, 0)
  assert.equal(ready.plan.ananke?.valueGain, 0)
  for (const [xp, count] of [
    [200000, 2],
    [350000, 1],
  ]) {
    const { plan, events, charge } = run('experimentation', xp, {}, 'next')
    const [e] = events
    const [d] = plan.decisions
    const a = planEarnings(events, plan)
    assert.equal(charge, count * 32900000)
    assert.equal(e.cost, ready.events[0].cost)
    assert.deepEqual(e.expenses, ready.events[0].expenses)
    close(d.loot, ready.plan.decisions[0].loot)
    close(d.cash, d.loot - e.cost - charge)
    close(a.base, e.loot - e.cost)
    close(a.target, d.selected!.gain)
    close(a.target + charge, full.target)
    close(a.base + a.target, plan.expected)
    close(a.cash + charge, full.cash)
    close(a.total, a.cash)
    close(a.progress, 0)
  }
})

test('Ananke gains compare against the best choice at the same starting XP without the purchase', () => {
  const paid = run('experimentation', 350000, {}, 'next')
  const noQuote = structuredClone(market)
  delete noQuote.auctions.bins.ANANKE_FEATHER
  const unassisted = calculate(
    {
      page: 'experimentation',
      boss: 0,
      floor: 'M3',
      g: { ...globalDefaults, objective: 'next' },
      s: { ...defaults('experimentation'), xp: 350000 },
    },
    noQuote,
  )
  const a = planEarnings(paid.events, paid.plan)
  const b = planEarnings(unassisted.events, unassisted.plan)
  assert.ok(b.target > 0)
  assert.notEqual(paid.plan.selected?.id, unassisted.plan.selected?.id)
  assert.ok(paid.plan.ananke)
  close(paid.plan.ananke.cashGain, a.cash - b.cash)
  close(paid.plan.ananke.valueGain, a.total - b.total)
})

test('Mineshaft steps add up to the whole plan across hit and miss branches', () => {
  function expected(path: Path): number {
    if (!path.step) return 0
    const { net, progressValue, miss, hit, chance } = path.step
    return net + progressValue + (1 - chance) * expected(miss) + (hit ? chance * expected(hit) : 0)
  }
  for (const objective of ['long', 'next'] as const)
    for (const xp of [0, 2486200, 2500000]) {
      const { shaft } = run('frozen-corpses', xp, { shaft: [2, 1, 1, 0], extraLoot: 1500000 }, objective)
      assert.ok(shaft?.path.step)
      close(expected(shaft.path), shaft.increment)
      if (objective === 'next') close(shaft.path.cash, shaft.increment)
    }
})

test('A zero-value XP bank does not create a spurious fractional gain on a high-value run', () => {
  const page = 'catacombs',
    floor = 'M7'
  const { events, plan } = calculate(
    {
      page,
      boss: 0,
      floor,
      g: globalDefaults,
      s: { ...defaults(page, 0, floor), xp: 13247, meterTarget: 'AUTO_RECOMBOBULATOR' },
    },
    market,
    true,
  )
  const result = planEarnings(events, plan)
  assert.equal(plan.xpValue, 0)
  assert.equal(result.progress, 0)
  assert.equal(result.cash, result.total)
})
