import { calculate } from '../src/domain/calculate'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loot, type Chest } from '../src/domain/data'
import { defaults, globalDefaults } from '../src/domain/settings'
import {
  buildChest,
  quality,
  alternatives,
  catacombs,
  equipmentBonus,
  type Distribution,
} from '../src/domain/dungeons'
import { pricing } from '../src/market/pricing'
import seed from '../src/data/snapshot.json'
import type { Market } from '../src/market/api'

const market: Market = { ...(seed as unknown as Market), mayor: { name: 'Cole', perks: [], ts: 100 } }
const p = pricing(market, globalDefaults)
const s = defaults('catacombs')
const approx = (a: number, b: number, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, a + ' ≠ ' + b)

test('M3 reprices chests and recomputes the strategy when item prices or medians change', () => {
  const config = {
    page: 'catacombs' as const,
    floor: 'M3',
    boss: 0,
    s: { ...defaults('catacombs', 0, 'M3'), xp: 1200 },
    g: globalDefaults,
  }
  const quotes = { ...market, recent: { ts: 1, prices: { RECOMBOBULATOR_3000: 100e6 } } }
  const live = calculate({ ...config, g: { ...globalDefaults, priceMode: 'live' } }, quotes, true)
  const recent = calculate(config, quotes, true)
  assert.equal(live.plan.goal?.id, 'FIRST_MASTER_STAR')
  assert.equal(recent.plan.goal?.id, 'RECOMBOBULATOR_3000')
  assert.ok(recent.plan.expected > live.plan.expected)
  assert.notDeepEqual(recent.guide?.phases, live.guide?.phases)
  const refreshed = calculate(config, { ...market, recent: { ts: 2, prices: { RECOMBOBULATOR_3000: 80e6 } } })
  assert.ok(refreshed.plan.expected < recent.plan.expected)
  approx(calculate(config, market).plan.expected, live.plan.expected)
})

test('Quality applies S+ rounding once and the other upgrades twice', () => {
  const maxed = { ...s, treasure: 3, catBox: 10, bossLuck: 10, echo: 10, echoEcho: 10 }
  assert.equal(quality(370, true, s), 388)
  assert.equal(quality(370, true, maxed), 459)
  assert.equal(quality(370, true, { ...maxed, doubleQuality: false }), 423)
  assert.equal(quality(420, true, maxed), 514)
  assert.equal(quality(135, true, maxed), 196)
})
test('Every eligible floor and top chest exposes all targets with valid probabilities', () => {
  const floors = Object.entries(loot.floors)
  assert.equal(floors.length, 14)
  assert.equal(
    floors.reduce((n, [, f]) => n + f.chests.length, 0),
    76,
  )
  assert.equal(
    floors.reduce((n, [, f]) => n + Object.keys(f.targets).length, 0),
    299,
  )
  for (const [floor, f] of floors) {
    const e = catacombs(floor, s, p, market)[0]
    assert.equal(e.goals.length, Object.keys(f.targets).length, floor)
    assert.equal(e.xp, 300)
    assert.ok(e.details!.pruned < 1e-8)
    for (const goal of e.goals) {
      for (const progress of [0, 0.5, 0.999, 1]) {
        const v = goal.eval(progress)
        assert.ok(v.chance >= 0 && v.chance <= 1)
        assert.ok(Number.isFinite(v.gain))
        const k = v.kismet!
        approx(v.chance, k.appearance * (1 + k.retry - k.retryTarget), 1e-10)
        if (progress === 1) assert.equal(v.chance, 1)
        // At zero XP, every target and the empty meter share the same
        // cash-optimal policy, even for an unprofitable first target.
        if (progress === 0) {
          approx(v.gain, 0)
          approx(v.kismet!.retry, e.kismet!.retry)
        }
      }
    }
  }
})
test('M4 Spirit Mask is a 87,900 Dungeon Score target with a separate guarantee', () => {
  const floor = loot.floors.M4
  const mask = 'SPIRIT_MASK'
  assert.equal(floor.targets[mask], 87900)
  const top = floor.chests.at(-1)!
  assert.equal(
    top.loot.reduce((sum, r) => sum + r[4], 0),
    293,
  )
  assert.equal(top.loot.find((r) => r[0] === mask)![4], 1)
  const [e] = catacombs('M4', s, p, market)
  const target = e.goals.find((g) => g.id === mask)!
  assert.equal(target.need, 87900)
  const initial = target.eval(0)
  approx(initial.chance, 0.00525785113)
  approx(initial.appearance!, initial.chance)
  const before = target.eval(87899 / target.need)
  assert.ok(before.appearance! < 0.02)
  assert.ok(before.kismet!.retry > 0)
  approx(before.chance, before.appearance! * (1 + before.kismet!.retry))
  assert.equal(target.eval(1).kismet!.retry, 0)
  assert.equal(target.eval(1).chance, 1)
  assert.equal(target.eval(1).appearance, 1)
  assert.ok(!catacombs('F4', s, p, market)[0].goals.some((g) => g.id === mask))
})
test('Bedrock handle and scroll odds agree with F7 and M7 Wiki roll examples', () => {
  for (const [floor, quality, odds, scroll] of [
    ['F7', 388, 0.1067, 0.1423],
    ['F7', 459, 0.1176, 0.2041],
    ['M7', 420, 0.1296, 0.18],
    ['M7', 514, 0.2003, 0.2781],
  ] as const) {
    const chest = loot.floors[floor].chests[5]
    const result = buildChest(chest, quality, 1, s, p)
    approx(
      result.outcomes.reduce((a, b) => a + b.prob, 0),
      1,
      1e-8,
    )
    approx(result.parts.find((v) => v.id === 'NECRON_HANDLE')!.chance! * 100, odds, 0.0001)
    approx(result.parts.find((v) => v.id === 'IMPLOSION_SCROLL')!.chance! * 100, scroll, 0.0001)
    approx(
      result.parts.reduce((sum, r, i) => sum + (r.count / chest.loot[i][1]) * chest.loot[i][3], 0),
      quality,
      1e-7,
    )
  }
  assert.equal(loot.floors.F7.targets.NECRON_HANDLE, 281120)
  assert.equal(loot.floors.M7.targets.NECRON_HANDLE, 231566)
})
test('Buying the best chest and optionally a second one matches enumeration', () => {
  const a: Distribution = [
    { profit: -7, prob: 0.2 },
    { profit: 45, prob: 0.8 },
  ]
  const b: Distribution = [
    { profit: 5, prob: 0.3 },
    { profit: 55, prob: 0.7 },
  ]
  const c: Distribution = [
    { profit: 10, prob: 0.25 },
    { profit: 100, prob: 0.75 },
  ]
  for (const key of [0, 8, 50, 100, Infinity]) {
    const h = alternatives([a, b, c], key)
    for (const target of [-10, 0, 6, 25, 48, 75, 120]) {
      let ev = 0
      for (const x of a)
        for (const y of b)
          for (const z of c) {
            const sorted = [x.profit, y.profit, z.profit, target].sort((a, b) => b - a)
            ev += (sorted[0] + Math.max(0, sorted[1] - key)) * x.prob * y.prob * z.prob
          }
      approx(h.baseline + h.evaluate(target), ev)
    }
  }
})
test('Single-slot toy chest respects the added cost, purchase choice, reroll and guaranteed item', () => {
  const c: Chest = {
    price: 20,
    quality: 20,
    loot: [
      ['NECRON_HANDLE', 1, 5, 20, 1, 0],
      ['RECOMBOBULATOR_3000', 1, 0, 20, 3, 0],
      ['ESSENCE_UNDEAD', 1, 0, 1, 0, 0],
    ],
  }
  const prices = pricing(market, {
    ...globalDefaults,
    overrides: { NECRON_HANDLE: { sell: 125 }, RECOMBOBULATOR_3000: { sell: 10 }, KISMET_FEATHER: { buy: 15 } },
  })
  const h = alternatives([], Infinity)
  const costly = pricing(market, {
    ...globalDefaults,
    overrides: {
      NECRON_HANDLE: { sell: 125 },
      RECOMBOBULATOR_3000: { sell: 10 },
      KISMET_FEATHER: { buy: 200 },
    },
  })
  const one = buildChest(c, 20, 1, s, costly, h)
  approx(one.base.cash, 25)
  approx(one.curve('NECRON_HANDLE', 100)!.eval(0.5).chance, 0.4)
  approx(one.curve('NECRON_HANDLE', 100)!.eval(1).gain, 75)
  assert.equal(one.curve('RECOMBOBULATOR_3000', 100)!.eval(1).chance, 1)
  const reroll = buildChest(c, 20, 1, s, prices, h)
  approx(reroll.base.kismet.retry, 0.75)
  approx(reroll.base.cash, 32.5)
  approx(reroll.curve('NECRON_HANDLE', 100)!.eval(0).chance, 0.4375)
  assert.equal(reroll.curve('RECOMBOBULATOR_3000', 100)!.eval(1).chance, 1)
  approx(buildChest(c, 20, 0.8, s, costly, h).base.cash, 26.25)
})
test('S threshold, Paul, chest eligibility, M7 exception and player upgrades', () => {
  const run = (score: number) => catacombs('F5', { ...s, score }, p, market)[0]
  assert.equal(run(229).details?.top, 2)
  assert.equal(run(230).details?.top, 3)
  assert.equal(run(269).xp, 0)
  assert.equal(run(270).details?.top, 4)
  approx(run(270).xp, 189)
  assert.equal(run(300).details?.top, 5)
  const paul = catacombs('F5', { ...s, score: 290, ezpz: 'on', marauder: 'on' }, p, market)[0]
  assert.equal(paul.xp, 300)
  approx(paul.details!.discount, 0.2)
  const fail = catacombs('M7', { ...s, completed: false, witherKing: true }, p, market)[0]
  assert.equal(fail.xp, 0)
  assert.equal(fail.details?.top, 4)
  assert.equal(catacombs('M7', { ...s, completed: false }, p, market)[0].loot, 0)
  assert.equal(catacombs('F7', { ...s, classMilestone: false }, p, market)[0].goals.length, 0)
  const gear = { ...s, starPrice: 100, rarityPremium: 1000, enchantPremium: 100 }
  assert.equal(equipmentBonus('WITHER_BOOTS', gear, true), 96)
  assert.equal(equipmentBonus('DARK_CLAYMORE', gear, false), 52)
  assert.equal(equipmentBonus('NECRON_HANDLE', gear, true), 0)
})

test('M4 keeps the same target across a Kismet switch and updates cash and odds at that exact XP', () => {
  const snapshot = seed as unknown as Market
  const floor = 'M4'
  const page = 'catacombs'
  const run = (xp: number, objective: 'long' | 'next' = 'next') =>
    calculate(
      {
        floor,
        page,
        boss: 0,
        g: { ...globalDefaults, objective },
        s: { ...defaults(page, 0, floor), xp, switchCostPercent: 0, meterTarget: 'SPIRIT_MASK' },
      },
      snapshot,
      true,
    )
  const { guide, plan } = run(43950)
  assert.ok(guide)
  assert.deepEqual(
    guide.phases.map((p) => [p.from, p.id, p.kismet]),
    [
      [0, 'SPIRIT_MASK', false],
      [39145, 'SPIRIT_MASK', true],
      [87900, 'SPIRIT_MASK', false],
    ],
  )
  const second = guide.phases[1]
  assert.equal(run(second.from - 1).plan.decisions[0].kismet!.retry, 0)
  approx(second.cutoff!, run(second.from).plan.decisions[0].kismet!.threshold)
  approx(second.endCutoff!, run(second.to).plan.decisions[0].kismet!.threshold)
  const d = plan.decisions[0],
    k = d.kismet!
  assert.ok(k.retry > 0 && k.cashGain > 0)
  assert.ok(k.threshold > second.cutoff! && k.threshold < second.endCutoff!)
  approx(d.cash, plan.expected)
  approx(d.cash, d.value)
  assert.equal(run(87900).plan.decisions[0].kismet!.retry, 0)
  const long = run(43950, 'long')
  assert.equal(long.plan.selected?.id, 'SPIRIT_MASK')
  assert.equal(long.plan.decisions[0].kismet!.retry, 0)
  assert.ok(long.plan.selected!.chance < d.selected!.chance)
})

test('M4 compares guaranteed Spirit Mask offers on price in both modes', () => {
  const page = 'catacombs',
    floor = 'M4'
  for (const objective of ['next', 'long'] as const) {
    const { plan, guide } = calculate(
      {
        page,
        boss: 0,
        floor,
        s: { ...defaults(page, 0, floor), xp: 87900, meterTarget: 'SPIRIT_MASK' },
        g: { ...globalDefaults, objective, overrides: { KISMET_FEATHER: { buy: 10000 } } },
      },
      seed as unknown as Market,
      true,
    )
    const k = plan.decisions[0].kismet!
    assert.equal(guide!.phases.at(-1)!.kismet, true)
    assert.equal(plan.phase.kind, 'claim')
    assert.equal(plan.phase.kismet, true)
    approx(k.retryTarget, 11 / 18)
    approx(k.retry, k.retryTarget)
    approx(k.cashGain, 14178.53325618)
    approx(k.valueGain, k.cashGain)
    approx(k.threshold, 66345341.52430555)
    approx(plan.selected!.chance, 1)
  }
})

test('M7 uses one profit rule with and without a target, including actual target drops', () => {
  const page = 'catacombs',
    floor = 'M7'
  const { plan, guide } = calculate(
    {
      page,
      boss: 0,
      floor,
      s: {
        ...defaults(page, 0, floor),
        xp: 5210,
        switchCostPercent: 0,
        meterTarget: 'WITHER_CATALYST',
        discardPercent: 0,
      },
      g: { ...globalDefaults, objective: 'next' },
    },
    seed as unknown as Market,
    true,
  )
  const k = plan.decisions[0].kismet!
  assert.equal(plan.selected?.id, 'WITHER_CATALYST')
  assert.deepEqual(
    guide!.phases.slice(0, 2).map((p) => [p.kind, p.kismet]),
    [
      ['save', true],
      ['target', true],
    ],
  )
  assert.equal(k.targetRule, undefined)
  approx(k.threshold, 652644.1112829362)
  approx(k.retryTarget, 0.002095197458139483)
  approx(k.retry, 0.7270987572190837)
  approx(k.cashGain, 215461.48618973538)
  approx(plan.selected.chance, 0.26417943751403783)
})
