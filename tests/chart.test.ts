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
    page === 'frozen-corpses',
  )
  const earnings = planEarnings(result.events, result.plan)
  close(earnings.cash, result.plan.expected)
  if (global.objective !== 'long') close(earnings.total, earnings.cash)
  return result
}

function compare(
  page: Route,
  xp: number,
  percent: number,
  settings: Partial<Settings> = {},
  global: Partial<Global> = {},
) {
  const raw = run(page, xp, 0, settings, global)
  const simplified = run(page, xp, percent, settings, global)
  const headless = run(page, xp, percent, settings, global, false)
  assert.equal(headless.guide, undefined)
  assert.deepEqual(simplified.guide, raw.guide)
  assert.ok(raw.guide!.phases.every((p) => p.sourceFrom === undefined))
  for (const result of [simplified, headless]) {
    assert.deepEqual(result.plan, raw.plan)
    assert.deepEqual(result.shaft, raw.shaft)
    assert.deepEqual(result.drops, raw.drops)
    assert.equal(result.charge, raw.charge)
  }
  return simplified
}

test('A simplified Crystal Nucleus chart cannot bring forward a guaranteed Divan Fragment', () => {
  const early = compare('crystal-nucleus', 4000, 1, { switchCostPercent: 0 })
  assert.equal(early.plan.selected?.ready, false)
  assert.equal(early.plan.selected?.remaining, 4000)
  close(early.plan.expected, 1945574.985274165)
  const ready = compare('crystal-nucleus', 8000, 100, { switchCostPercent: 0 })
  assert.equal(ready.plan.phase.kind, 'claim')
  assert.equal(ready.plan.selected?.chance, 1)
  close(ready.plan.expected, 2137240.805043609)
})

test('Joining the 60k–100k range on the chart cannot change either side of its midpoint', () => {
  for (const xp of [79999, 79999.9, 80000, 99999]) {
    const { plan } = compare('frozen-corpses', xp, 2, { sharedTarget: true, switchCostPercent: 0 })
    assert.equal(plan.selected?.id, 'REFINED_UMBER')
    assert.equal(plan.phase.kind, 'claim')
    assert.equal(plan.phase.open, 7)
    assert.equal(Math.round(plan.expected), 2337193)
  }
})

test('Chart threshold leaves adaptive advice and the full XP guide untouched, including overfill', () => {
  for (const xp of [0, 80000, 2486200, 2500000, 2500001]) compare('frozen-corpses', xp, 100)
})

test('The chart cannot change Ananke quantity, cost, roll XP or matching odds', () => {
  const id = 'ENCHANTMENT_FIRST_STRIKE_5'
  const result = compare(
    'experimentation',
    0,
    10.01,
    { meterTarget: id, juice: 1 },
    { overrides: { ANANKE_FEATHER: { buy: 20000000 } } },
  )
  assert.equal(result.bonusXP, 10000)
  assert.equal(result.plan.ananke?.count, 4)
  assert.equal(result.plan.ananke?.rollXP, 610000)
  assert.equal(result.plan.selected?.chance, 1)
  assert.equal(result.charge, 80000000)
})

test('Chart simplification leaves Kismet cutoff, chance and income at the actual XP', () => {
  const s = { meterTarget: 'SPIRIT_MASK' }
  const g = { overrides: { KISMET_FEATHER: { buy: 1800000 } } }
  const first = run('catacombs', 80000, 20, s, g, false)
  const reroll = compare('catacombs', 80000, 20, s, g)
  assert.deepEqual(first.plan, reroll.plan)
  const k = reroll.plan.decisions[0].kismet!
  assert.ok(k.retry > 0)
  close(k.cashGain, 28793.264104223825)
  const early = compare('catacombs', 25000, 50, s)
  assert.equal(early.plan.phase.kismet, false)
  close(early.plan.expected, 1562568.225755033)
  const late = compare('catacombs', 87899, 50, s)
  assert.ok(late.plan.decisions[0].kismet!.retry > 0)
})
