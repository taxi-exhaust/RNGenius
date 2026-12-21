import assert from 'node:assert/strict'
import test from 'node:test'
import snapshot from '../src/data/snapshot.json'
import { calculate } from '../src/domain/calculate'
import type { Route } from '../src/domain/data'
import { planEarnings } from '../src/domain/earnings'
import { defaults, globalDefaults, type Global, type Settings } from '../src/domain/settings'
import type { Market } from '../src/market/api'

const market = snapshot as unknown as Market
const close = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-5, x + ' ≠ ' + y)

function run(
  page: Route,
  xp: number,
  discardPercent: number,
  settings: Partial<Settings> = {},
  global: Partial<Global> = {},
  includeGuide = true,
) {
  const floor = 'M4'
  const result = calculate(
    {
      page,
      floor,
      boss: 0,
      s: { ...defaults(page, 0, floor), ...settings, xp, discardPercent },
      g: { ...globalDefaults, objective: 'next', ...global },
    },
    market,
    includeGuide,
  )
  const earnings = planEarnings(result.events, result.plan)
  close(earnings.cash, result.plan.expected)
  if (global.objective !== 'long') close(earnings.total, earnings.cash)
  return result
}

test('A claim extended back to zero selects Divan Fragment but cannot grant it before 8,000 XP', () => {
  const start = run('crystal-nucleus', 0, 1)
  assert.equal(start.guide!.discarded, 2)
  const first = start.guide!.phases[0]
  assert.deepEqual([first.from, first.to, first.sourceFrom, first.sourceTo], [0, 19999, 8000, 19999])
  assert.equal(first.claimAt, 8000)
  assert.ok(start.plan.inherited)
  assert.equal(start.plan.goal?.id, 'DIVAN_ALLOY')
  assert.equal(start.plan.selected?.id, 'DIVAN_FRAGMENT')
  assert.equal(start.plan.phase.kind, 'target')
  assert.equal(start.plan.selected?.remaining, 8000)
  close(start.plan.expected, start.events[0].loot - start.events[0].cost)

  const partial = run('crystal-nucleus', 4000, 1)
  assert.equal(partial.plan.selected?.ready, false)
  close(partial.plan.selected!.chance, 0.48369827342887883)
  close(partial.plan.expected, 1945574.985274165)
  const ready = run('crystal-nucleus', 8000, 1)
  assert.ok(!ready.plan.inherited)
  assert.equal(ready.plan.phase.kind, 'claim')
  assert.equal(ready.plan.selected?.chance, 1)
  close(ready.plan.expected, 2137240.805043609)
})

test('The two halves of a middle gap inherit different openings, with actual XP determining the guarantee', () => {
  // The discarded Refined Umber claim is [60,000, 99,999]. The right
  // neighbour spans exactly 2% of the full meter, so it remains in play.
  const left = run('frozen-corpses', 79999, 2)
  assert.equal(left.guide!.discarded, 2)
  assert.deepEqual(
    left.guide!.phases.slice(0, 2).map((p) => [p.from, p.to, p.sourceFrom, p.sourceTo, p.claimAt]),
    [
      [0, 79999, 1, 59999, 60000],
      [80000, 149999, 100000, 149999, 100000],
    ],
  )
  assert.ok(left.plan.inherited)
  assert.equal(left.plan.phase.kind, 'claim')
  assert.equal(left.plan.selected?.id, 'REFINED_UMBER')
  assert.deepEqual(
    left.plan.decisions.map((d) => d.open),
    [true, false, false, false],
  )
  assert.equal(left.plan.decisions[0].selected?.chance, 1)
  close(left.plan.expected, 1545565.6779030424)
  assert.equal(run('frozen-corpses', 79999.9, 2).plan.selected?.id, 'REFINED_UMBER')

  const right = run('frozen-corpses', 80000, 2)
  assert.ok(right.plan.inherited)
  assert.equal(right.plan.phase.kind, 'target')
  assert.equal(right.plan.selected?.id, 'UMBER_KEY')
  assert.equal(right.plan.selected?.remaining, 20000)
  assert.deepEqual(
    right.plan.decisions.map((d) => d.open),
    [true, true, true, false],
  )
  // At 80% of the key requirement, opening Umber and Tungsten still costs
  // more than they pay. Both losses belong in the inherited strategy.
  close(right.plan.decisions[1].cash, -1014693.2279997375)
  close(right.plan.decisions[2].cash, -610789.5279997378)
  close(right.plan.expected, -266233.0430650901)
  close(right.plan.selected!.chance, 0.018953214584561937)

  const headless = run('frozen-corpses', 80000, 2, {}, {}, false)
  assert.equal(headless.guide, undefined)
  assert.deepEqual(headless.plan, right.plan)
})

test('Trailing ranges inherit Lapis only, disabling the filter restores Tungsten and 100% stays unchanged', () => {
  const at = (xp: number, percent: number) => run('frozen-corpses', xp, percent, {}, { objective: 'long' })
  const raw = at(2486200, 0)
  assert.deepEqual(
    raw.guide!.phases.map((p) => p.from),
    [0, 2479224, 2499427, 2500000],
  )
  assert.deepEqual(
    raw.plan.decisions.map((d) => d.open),
    [true, false, true, false],
  )
  close(raw.plan.expected, -46277.918985226075)
  const kept = at(2486200, 1)
  assert.equal(kept.guide!.discarded, 2)
  assert.deepEqual(
    kept.guide!.phases.map((p) => p.from),
    [0, 2500000],
  )
  assert.ok(kept.plan.inherited)
  assert.deepEqual(
    kept.plan.decisions.map((d) => d.open),
    [true, false, false, false],
  )
  const weight = kept.events.reduce((sum, e) => sum + e.weight, 0)
  const lapis = kept.events[0]
  close(kept.plan.expected, ((lapis.loot - lapis.cost) * lapis.weight) / weight)
  close(kept.plan.decisions[0].progressValue, raw.plan.decisions[0].progressValue)
  const restored = at(2486200, 0)
  assert.ok(!restored.plan.inherited)
  assert.deepEqual(restored.plan, raw.plan)
  assert.deepEqual(restored.guide, raw.guide)

  const full = at(2500000, 100)
  assert.ok(!full.plan.inherited)
  assert.equal(full.plan.phase.kind, 'claim')
  assert.equal(full.plan.selected?.id, 'SHATTERED_PENDANT')
  assert.deepEqual(
    full.plan.decisions.map((d) => d.open),
    [true, false, false, true],
  )
  assert.deepEqual(full.plan, at(2500000, 0).plan)
  const overflow = at(2500123, 100)
  assert.equal(overflow.plan.xp, 2500123)
  assert.deepEqual(overflow.plan, at(2500123, 0).plan)
})

test('An inherited Ananke quantity is charged once and only its actual roll XP boosts the board', () => {
  const id = 'ENCHANTMENT_FIRST_STRIKE_5'
  const at = (percent: number) =>
    run(
      'experimentation',
      0,
      percent,
      { meterTarget: id, juice: 1 },
      { overrides: { ANANKE_FEATHER: { buy: 20000000 } } },
    )
  const raw = at(10)
  assert.equal(raw.plan.ananke?.count, 4)
  assert.equal(raw.plan.selected?.chance, 1)
  const { plan, charge, events, drops, bonusXP, guide } = at(10.01)
  assert.equal(guide!.phases[0].claimAt, 50000)
  assert.ok(plan.inherited)
  assert.equal(bonusXP, 10000)
  assert.equal(plan.xp, 10000)
  assert.equal(plan.phase.feathers, 3)
  assert.equal(plan.ananke?.count, 3)
  assert.equal(plan.ananke?.rollXP, 460000)
  assert.equal(charge, 60000000)
  assert.equal(plan.phase.kind, 'target')
  assert.equal(plan.selected?.id, id)
  assert.equal(plan.selected?.remaining, 40000)
  const chance = (0.01 / 35) * (1 + (2 * 460000) / 500000)
  close(plan.selected!.chance, chance)
  close(drops[id].sources[0].selected!, chance)
  close(plan.expected, 620635.5903785639 - charge)
  close(plan.decisions[0].loot - events[0].cost - charge, plan.expected)
  const extraChance = (0.01 / 35) * ((2 * 450000) / 500000)
  close(plan.ananke!.cashGain, plan.selected!.unit * extraChance - charge)
  close(plan.ananke!.valueGain, plan.ananke!.cashGain)
})

test('An inherited no-Kismet strategy on M4 keeps the first offer and loses exactly the reroll income', () => {
  const at = (percent: number, includeGuide = true) =>
    run(
      'catacombs',
      80000,
      percent,
      { meterTarget: 'SPIRIT_MASK' },
      { overrides: { KISMET_FEATHER: { buy: 1800000 } } },
      includeGuide,
    )
  // Request the plan alone first, before any cached M4 forecast is available.
  const kept = at(20, false)
  assert.equal(kept.guide, undefined)
  const raw = at(0)
  const reroll = raw.plan.decisions[0].kismet!
  assert.ok(reroll.retry > 0)
  close(reroll.cashGain, 28793.264104223825)
  assert.ok(kept.plan.inherited)
  assert.equal(kept.plan.phase.kismet, false)
  assert.equal(kept.plan.selected?.id, 'SPIRIT_MASK')
  const k = kept.plan.decisions[0].kismet!
  assert.equal(k.price, 1800000)
  assert.equal(k.retry, 0)
  assert.equal(k.cashGain, 0)
  close(kept.plan.selected!.chance, reroll.appearance)
  close(kept.plan.expected, raw.plan.expected - reroll.cashGain)
  assert.deepEqual(at(20).plan, kept.plan)
})

test('Extending an M4 reroll interval permits a feather only if it pays at the current XP', () => {
  const at = (xp: number) => run('catacombs', xp, 50, { meterTarget: 'SPIRIT_MASK' })
  const early = at(25000)
  const band = early.guide!.phases[0]
  assert.equal(band.sourceFrom, 39145)
  assert.equal(band.kismet, true)
  assert.equal(band.cutoff, 0)
  assert.ok(early.plan.inherited)
  assert.equal(early.plan.phase.kismet, false)
  assert.equal(early.plan.decisions[0].kismet!.retry, 0)
  close(early.plan.expected, 1562568.225755033)
  const late = at(87899)
  assert.ok(!late.plan.inherited)
  assert.ok(late.plan.decisions[0].kismet!.retry > 0)
  close(band.endCutoff!, late.plan.decisions[0].kismet!.threshold)
})
