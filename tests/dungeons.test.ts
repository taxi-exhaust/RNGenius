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
        if (progress === 0) approx(v.gain, 0)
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
  const [e] = catacombs('M4', { ...s, claimOnly: false }, p, market)
  const target = e.goals.find((g) => g.id === mask)!
  assert.equal(target.need, 87900)
  const initial = target.eval(0)
  approx(initial.chance, 0.00525785113)
  approx(initial.appearance!, initial.chance)
  assert.ok(target.eval(87899 / target.need).chance < 0.02)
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
      approx(h.baseline + h.evaluate(target).value, ev)
    }
  }
})
test('Single-slot toy chest respects the added cost, claim choice, reroll and guaranteed item', () => {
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
  const one = buildChest(c, 20, 1, s, prices, h)
  approx(one.base.cash, 25)
  approx(one.curve('NECRON_HANDLE', 100)!.eval(0.5).chance, 0.4)
  approx(one.curve('NECRON_HANDLE', 100)!.eval(1).gain, 75)
  assert.equal(one.curve('RECOMBOBULATOR_3000', 100)!.eval(1).chance, 0)
  const reroll = buildChest(c, 20, 1, { ...s, rollKismet: true }, prices, h)
  approx(reroll.base.retry, 0.75)
  approx(reroll.base.cash, 32.5)
  approx(reroll.curve('NECRON_HANDLE', 100)!.eval(0).chance, 0.4375)
  const noClaim = buildChest(c, 20, 1, { ...s, claimOnly: false }, prices, h)
  assert.equal(noClaim.curve('RECOMBOBULATOR_3000', 100)!.eval(1).chance, 1)
  approx(buildChest(c, 20, 0.8, s, prices, h).base.cash, 26.25)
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
