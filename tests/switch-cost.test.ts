import test from 'node:test'
import assert from 'node:assert/strict'
import { adjustedProfit, bestSequence } from '../src/domain/switchCost'
import { forecast, optimize, policy, type Encounter, type Goal } from '../src/domain/strategy'
import { defaults, globalDefaults } from '../src/domain/settings'
import { calculate } from '../src/domain/calculate'
import snapshot from '../src/data/snapshot.json'
import type { Market } from '../src/market/api'

test('Only interior steps cost profit, linearly and without rewarding losses', () => {
  assert.equal(adjustedProfit(100, 5, 1), 95)
  assert.equal(adjustedProfit(100, 5, 0), 100)
  assert.equal(adjustedProfit(100, 5, 0.25), 98.75)
  assert.equal(adjustedProfit(100, 10, 20), 0)
  assert.ok(adjustedProfit(-100, 5, 1) < -100)
  assert.equal(bestSequence([[97]], 100)!.score, 97)
  assert.equal(bestSequence([[97], [0, 3]], 100)!.score, 100)
  assert.equal(bestSequence([[97], [0, 1], [0, 1], [0, 1], [-Infinity, -Infinity, 0.1]], 1)!.switches, 1)
})

test('Five switches reverse the recommendation between 0.5% and 1% for profits of 97 and 100', () => {
  // Seven integer XP balances. The initial target earns one coin at
  // each balance. Five other targets each add 0.6 at a single step.
  const goal = (id: string, tick: number): Goal => ({
    id,
    need: 6,
    value: 1,
    eval: (p) => ({ chance: 1, gain: !tick ? 1 : Math.round(p * 6) === tick ? 1.6 : 0 }),
  })
  const events: Encounter[] = [
    {
      name: 'test',
      weight: 1,
      loot: 90 / 7,
      cost: 0,
      xp: 1,
      expenses: [],
      parts: [],
      goals: [goal('steady', 0), ...[1, 2, 3, 4, 5].map((i) => goal('step' + i, i))],
    },
  ]
  const g = { ...globalDefaults, objective: 'next' as const }
  function run(percent: number) {
    const compiled = policy(events, 0, g, 1, '', percent)
    const at = (xp: number) => optimize(events, xp, g, 1, compiled)
    const guide = forecast(events, at(0), compiled.v)
    const total = Array.from({ length: 7 }, (_, x) => at(x).expected).reduce((a, b) => a + b)
    return { at, guide, total }
  }
  for (const percent of [0, 0.5]) {
    const { at, guide, total } = run(percent)
    assert.equal(guide.phases.length, 7)
    assert.equal(at(3).selected?.id, 'step3')
    assert.ok(Math.abs(total - 100) < 1e-8)
  }
  const { at, guide, total } = run(1)
  assert.ok(Math.abs(total - 97) < 1e-8)
  assert.deepEqual(
    guide.phases.map((p) => [p.from, p.to, p.kind, p.id]),
    [
      [0, 5, 'target', 'steady'],
      [6, 6, 'claim', 'steady'],
    ],
  )
  assert.equal(at(3).ranking[0].id, 'step3')
  assert.equal(at(3).selected?.id, 'steady')
  assert.equal(at(3).decisions[0].selected?.id, 'steady')
  assert.equal(at(5.99).phase.kind, 'target')
  assert.equal(at(6).phase.kind, 'claim')
  assert.equal(at(6.01).phase.kind, 'claim')
})

test('The default affects M3 recommendations independently of the visible chart and XP cursor', () => {
  const page = 'catacombs',
    floor = 'M3'
  const run = (xp: number, patch = {}, guide = true) =>
    calculate(
      { page, floor, boss: 0, s: { ...defaults(page, 0, floor), xp, ...patch }, g: globalDefaults },
      snapshot as unknown as Market,
      guide,
    )
  const raw = run(1200, { switchCostPercent: 0 })
  assert.equal(raw.plan.selected?.id, 'RECOMBOBULATOR_3000')
  const result = run(1200)
  assert.ok(result.guide!.phases.length < raw.guide!.phases.length)
  assert.equal(result.plan.selected?.id, 'FIRST_MASTER_STAR')
  assert.equal(result.plan.switchAdjusted, true)
  assert.deepEqual(
    result.guide!.phases.map((p) => p.from),
    [0, 6648, 11850],
  )
  assert.equal(run(6648).plan.phase.kind, 'save')
  assert.equal(run(6648).plan.selected, undefined)
  assert.deepEqual(run(1200, { discardPercent: 100 }, false).plan, result.plan)
  for (const p of result.guide!.phases) {
    for (const x of [p.from, p.to]) {
      const current = run(x)
      assert.equal(current.guide, result.guide)
      assert.equal(current.plan.phase.id, p.id)
      assert.equal(current.plan.phase.kind, p.kind)
    }
  }
  assert.deepEqual(run(1200, { switchCostPercent: 0 }).plan, raw.plan)
})

test('Skipping a profitable top-up due to switching cost keeps the comparison with no purchase', () => {
  const page = 'experimentation'
  const run = (switchCostPercent: number) =>
    calculate(
      {
        page,
        floor: 'F7',
        boss: 0,
        s: { ...defaults(page), xp: 200000, switchCostPercent },
        g: { ...globalDefaults, objective: 'next' },
      },
      snapshot as unknown as Market,
      true,
    )
  const paid = run(0)
  const steady = run(100)
  assert.equal(paid.plan.ananke?.count, 2)
  assert.equal(steady.plan.switchAdjusted, true)
  assert.equal(steady.plan.ananke?.count, 0)
  assert.equal(steady.charge, 0)
  assert.equal(steady.plan.ananke?.rollXP, 200000)
  assert.deepEqual(steady.plan.ananke?.alternative, paid.plan.ananke?.alternative)
  assert.ok(steady.plan.ananke!.alternative!.cashGain > 0)
})

test('A steady alternative can win even if it never wins a single XP range', () => {
  const events: Encounter[] = [
    {
      name: 'test',
      weight: 1,
      xp: 1,
      cost: 0,
      loot: 100,
      expenses: [],
      parts: [],
      goals: ['A', 'B', 'C'].map((id, i) => ({
        id,
        need: 4,
        value: 10,
        eval: (p) => ({ chance: 1, gain: i === 2 ? 9.5 : Math.round(p * 4) % 2 === i ? 10 : 0 }),
      })),
    },
  ]
  const g = { ...globalDefaults, objective: 'next' as const }
  const compiled = policy(events, 0, g, 1, '', 1)
  for (const xp of [0, 1, 2, 3]) {
    const plan = optimize(events, xp, g, 1, compiled)
    assert.equal(plan.selected?.id, 'C')
    assert.equal(plan.ranking[0].id, xp % 2 ? 'B' : 'A')
  }
  assert.equal(optimize(events, 4, g, 1, compiled).phase.id, 'A')
  const pin = policy(events, 0, g, 1, 'B', 1)
  assert.ok(forecast(events, optimize(events, 0, g, 1, pin), pin.v).phases.every((p) => !p.id || p.id === 'B'))
})
