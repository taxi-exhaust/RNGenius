import assert from 'node:assert/strict'
import test from 'node:test'
import snapshot from '../src/data/snapshot.json'
import { bonusPreset } from '../src/domain/boosts'
import { calculate } from '../src/domain/calculate'
import type { Route } from '../src/domain/data'
import { defaults, globalDefaults, type Settings, type Global } from '../src/domain/settings'
import { nextXP, type Encounter } from '../src/domain/strategy'
import type { Market } from '../src/market/api'
import m6Prices from './fixtures/m6-prices.json'

const market = snapshot as unknown as Market
function profile(page: Route, settings: Partial<Settings>, options: Partial<Global>) {
  const floor = 'M6'
  const g = { ...globalDefaults, ...options }
  const base = { ...defaults(page, 0, floor), ...settings }
  return (xp: number, patch: Partial<Settings> = {}, guide = true) =>
    calculate({ page, boss: 0, floor, g, s: { ...base, ...patch, xp } }, market, guide)
}

// Independent backward induction on reachable balances only. The common
// no-target cash cancels out. Never interpolate a future XP balance here.
function reference(e: Encounter, rate: number, turns: number) {
  const memo = Array.from({ length: turns }, () => new Map<number, number>())
  function value(x: number, left: number): number {
    if (!left) return rate * x
    const saved = memo[left].get(x)
    if (saved !== undefined) return saved
    const result = Math.max(...choices(x, left).values())
    memo[left].set(x, result)
    return result
  }
  function choices(x: number, left: number) {
    const miss = value(x + e.xp, left - 1)
    const scores = new Map([['save', miss]])
    for (const t of e.goals) {
      const hit = value(Math.max(0, x - t.need) + e.xp, left - 1)
      const { chance, gain } = t.eval(x / t.need, hit - miss)
      scores.set(t.id, gain + chance * hit + (1 - chance) * miss)
    }
    return scores
  }
  return (xp: number) => choices(xp, turns)
}

test('M6 with all bonuses off delays the 6,770 XP guarantee to the independently verified switch', () => {
  // Net quotes from the reported M6 case, held fixed across all 32 runs.
  const run = profile('catacombs', bonusPreset('catacombs', 0, false), { overrides: m6Prices })
  const {
    plan,
    guide,
    events: [e],
  } = run(6770)
  assert.ok(guide && plan.goal)
  assert.equal(guide.scale, 6770)
  assert.equal(guide.limit, 6862)
  assert.equal(plan.goal.id, 'RECOMBOBULATOR_3000')
  assert.equal(plan.goal.ready, true)
  assert.deepEqual(
    guide.phases.map((p) => [p.from, p.to, p.id, p.kind]),
    [
      [0, 4074, 'RECOMBOBULATOR_3000', 'target'],
      [4075, 6861, 'FOURTH_MASTER_STAR', 'target'],
      [6862, 6862, 'RECOMBOBULATOR_3000', 'claim'],
    ],
  )
  const exact = reference(e, plan.xpValue, plan.horizon)
  for (const x of [6769, 6770, 6771, 6861, 6862, 6863, 7070, 9500]) {
    const { plan: live, guide: cached } = run(x)
    const scores = exact(x)
    const [id, score] = [...scores].sort((a, b) => b[1] - a[1])[0]
    assert.equal(live.phase.id, id, String(x))
    assert.ok(Math.abs(live.selected!.advantage - (score - scores.get('save')!)) < 1)
    assert.equal(cached, guide)
    assert.deepEqual(run(x, {}, false).plan, live)
  }
  assert.equal(nextXP(6770, e.xp, plan.selected!.need, false), 7070)
  assert.equal(nextXP(6862, e.xp, plan.goal.need, true), 392)
  // The endpoint is a switch, not a prescription for every higher balance.
  assert.equal(run(9500).plan.phase.id, 'FOURTH_MASTER_STAR')
  run(1_000_000_000, {}, false)
  const restored = run(6770)
  assert.deepEqual(restored.guide, guide)
  assert.deepEqual(restored.plan, plan)
  assert.equal(run(4862, { juice: 1 }).plan.phase.kind, 'claim')
  const pin = run(6770, { meterTarget: plan.goal.id })
  assert.equal(pin.guide!.limit, 6770)
  assert.equal(pin.plan.phase.kind, 'claim')
})

test('All modes use the first optimal guarantee after the reference, including other items and repeated play', () => {
  const examples: [Route, Partial<Settings>, Partial<Global>, number, string][] = [
    ['catacombs', { planLength: 0 }, {}, 6770, 'RECOMBOBULATOR_3000'],
    ['slayer', {}, {}, 250000, 'SCYTHE_BLADE'],
    [
      'frozen-corpses',
      {
        sharedTarget: true,
        customFairy: true,
        fairy: 0.01,
        requirements: { SHATTERED_PENDANT: 10000 },
      },
      { objective: 'next', overrides: { SHATTERED_PENDANT: { sell: 60000000 } } },
      10000,
      'REFINED_UMBER',
    ],
    [
      'crystal-nucleus',
      {
        ...bonusPreset('crystal-nucleus', 0, true),
        requirements: { DIVAN_FRAGMENT: 1000 },
      },
      { objective: 'next', overrides: { PICKONIMBUS: { sell: 72000000 }, DIVAN_FRAGMENT: { sell: 22000000 } } },
      1000,
      'PICKONIMBUS',
    ],
    [
      'experimentation',
      { rates: { 'ENCHANTMENT_FIRST_STRIKE_5@5': 45 } },
      {
        objective: 'next',
        overrides: {
          ANANKE_FEATHER: { buy: 1e10 },
          ENCHANTMENT_FIRST_STRIKE_5: { sell: 300000000 },
          ENCHANTMENT_SHARPNESS_6: { sell: 60000000 },
        },
      },
      150000,
      'ENCHANTMENT_FIRST_STRIKE_5',
    ],
  ]
  for (const [page, settings, options, scale, id] of examples) {
    const run = profile(page, settings, options)
    const { guide, plan } = run(scale)
    assert.ok(guide && plan.goal, page)
    const { limit, phases } = guide
    assert.equal(guide.scale, scale)
    assert.ok(limit > scale, page)
    assert.notEqual(plan.phase.kind, 'claim')
    assert.equal(phases.at(-1)?.from, limit)
    assert.equal(phases.at(-1)?.id, id)
    assert.equal(phases.at(-1)?.kind, 'claim')
    assert.equal(phases.at(-2)?.to, limit - 1)
    assert.notEqual(run(limit - 1).plan.phase.kind, 'claim')
    const endpoint = run(limit)
    assert.equal(endpoint.plan.phase.id, id)
    assert.equal(endpoint.plan.phase.kind, 'claim')
    assert.equal(endpoint.guide, guide)
    assert.equal(run(limit + 1).plan.xp, limit + 1)
    assert.equal(run(scale, { meterTarget: plan.goal.id }).guide!.limit, scale)
  }
})

test('Unavailable and valueless meters do not create an overflow claim', () => {
  const missing = profile('catacombs', { score: 269 }, {})(9000)
  assert.equal(missing.plan.goal, undefined)
  assert.equal(missing.guide!.limit, 1)
  const empty = profile('experimentation', { match: 0 }, { objective: 'next' })(0)
  assert.equal(empty.guide!.limit, empty.guide!.scale)
  assert.ok(empty.guide!.phases.every((p) => p.kind === 'save'))
})
