import { encounterXP } from '../src/domain/strategy'
import test from 'node:test'
import assert from 'node:assert/strict'
import { language } from '../src/ui/language'
import icons from '../src/data/icons.json'
import seed from '../src/data/snapshot.json'
import { items, loot, type Route } from '../src/domain/data'
import { defaults, globalDefaults as base, juiceReward, type Settings } from '../src/domain/settings'
import { calculate } from '../src/domain/calculate'
import {
  frozen,
  nucleus,
  fairChance,
  rollModel,
  automaton,
  fineGems,
  frozenCrystals,
  nucleusCrystals,
} from '../src/domain/pools'
import { experiment, slayer, slayerRequirement, levelPoints, experimentXP } from '../src/domain/independent'
import { pricing } from '../src/market/pricing'
import type { Market } from '../src/market/api'

const market: Market = { ...(seed as unknown as Market), mayor: { name: 'Cole', perks: [], ts: 100 } }
const approx = (a: number, b: number, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, a + ' ≠ ' + b)
const run = (page: Route, patch: Partial<Settings> = {}, boss = 0, floor = 'F7') =>
  calculate({ page, boss, floor, g: base, s: { ...defaults(page, boss, floor), ...patch } }, market)
const nextExperiment = (xp: number, patch: Partial<Settings> = {}, quotes = market) =>
  calculate(
    {
      page: 'experimentation',
      boss: 0,
      floor: 'F7',
      g: { ...base, objective: 'next' },
      s: { ...defaults('experimentation'), xp, ...patch },
    },
    quotes,
    true,
  )
const prices = pricing(market, base)

test('Imported pools, target counts, shared game names and atlas agree', () => {
  assert.equal(loot.slayers.length, 6)
  assert.equal(Object.keys(loot.experiments).length, 58)
  assert.equal(Object.keys(loot.corpses.targets).length, 26)
  assert.equal(Object.keys(loot.nucleus.targets).length, 17)
  assert.deepEqual(
    loot.corpses.pools.map((pool) => pool.reduce((a, r) => a + (r[2] ?? 0), 0)),
    [16750, 6640, 3515],
  )
  assert.equal(
    loot.nucleus.pool.reduce((a, r) => a + r[2]!, 0),
    307212,
  )
  for (const [id, m] of Object.entries(items)) {
    assert.ok(m.name, id)
    assert.equal(language('en').item(id), m.name)
    assert.equal(language('zh').item(id), m.name)
    assert.ok(Object.hasOwn(icons.index, id), id)
  }
})
test('Frozen Corpses distinguish free loot, keys, average rolls and independent bonus sources', () => {
  const s = defaults('frozen-corpses')
  const rows = frozen(s, prices)
  assert.deepEqual(
    rows.map((e) => e.rolls),
    [4.5, 5.5, 5.5, 6.5],
  )
  assert.deepEqual(
    rows.map((e) => e.xp),
    [500, 2500, 2500, 25000],
  )
  assert.deepEqual(
    rows.map((e) => e.cost),
    [0, ...['UMBER_KEY', 'TUNGSTEN_KEY', 'SKELETON_KEY'].map((k) => prices.buy(k))],
  )
  assert.equal(rows[1].loot, rows[2].loot)
  approx(fairChance(s), 100 / 2350)
  const buffed = frozen(
    {
      ...s,
      resourceful: 5,
      departed: 100,
      milestone: 6,
      deadChest: 50,
      seeker: 50,
      blueCheese: true,
      pity: 3,
      hotm10: true,
      powder: 1,
    },
    prices,
  )
  approx(buffed[0].rolls!, 4.902)
  approx(buffed[3].details!.extra, 0.455)
  approx(buffed[3].weight, 151 / 2401)
  approx(buffed[3].cost, prices.buy('SKELETON_KEY') * 0.95)
  approx(buffed[3].xp, 25750)
  assert.equal(buffed[3].parts.at(-1)?.net, 42500)
})
test('Vanguard boost replaces weights in every individual roll and a guarantee can add or replace a roll', () => {
  const s = defaults('frozen-corpses')
  const e = frozen(s, prices)[3],
    locket = e.goals.find((g) => g.id === 'SHATTERED_PENDANT')!
  const model = rollModel({ from: 5, to: 8, extra: [] })
  approx(locket.eval(0.25).chance, model.any((0.9999 * 7.5) / 3517.5))
  approx(locket.eval(0).gain, 0)
  assert.equal(locket.eval(1).chance, 1)
  approx(locket.eval(1).gain, prices.sell(locket.id) - e.loot / 6.5)
  const extra = frozen({ ...s, bonusGuarantee: true }, prices)[3].goals.find((g) => g.id === locket.id)!
  approx(extra.eval(1).gain, prices.sell(locket.id))
  const chest = e.goals.find((g) => g.id === 'DEAD_MANS_CHESTPLATE')!
  assert.equal(chest.approximate, true)
  assert.equal(chest.eval(0).chance, 0)
  assert.ok(
    frozen({ ...s, vanguardWeight: 30 }, prices)[3]
      .goals.find((g) => g.id === chest.id)!
      .eval(0).chance > 0,
  )
})
test('Crystal locks remove only those entries and redistribute the odds', () => {
  const s = defaults('frozen-corpses')
  for (const [get, locks] of [
    [(x: Settings) => frozen(x, prices)[3], frozenCrystals],
    [(x: Settings) => nucleus(x, prices)[0], nucleusCrystals],
  ] as const) {
    const from = get(s),
      to = get({ ...s, locks })
    assert.equal(from.goals.length - to.goals.length, locks.length)
    assert.ok(to.details!.totalWeight < from.details!.totalWeight)
    for (const id of locks) assert.ok(!to.parts.some((r) => r.id === id))
    const target = from.name === 'nucleus' ? 'DIVAN_ALLOY' : 'SHATTERED_PENDANT'
    assert.ok(
      to.goals.find((r) => r.id === target)!.eval(0).chance >
        from.goals.find((r) => r.id === target)!.eval(0).chance,
    )
  }
})
test('Nucleus: weigh every roll, keep seven fine gems and choose the cheaper Sapphire route', () => {
  const s = defaults('crystal-nucleus')
  const p = pricing(market, {
    ...base,
    overrides: Object.fromEntries(
      [...automaton, 'PRECURSOR_APPARATUS'].map((id) => [id, { buy: id === 'PRECURSOR_APPARATUS' ? 100 : 10 }]),
    ),
  })
  const e = nucleus({ ...s, jungleKey: false, egg: false }, p)[0]
  assert.equal(e.cost, 60)
  assert.equal(e.rolls, 17)
  assert.deepEqual(
    e.parts.slice(-7).map((row) => row.id),
    fineGems,
  )
  assert.equal(e.xp, 1000)
  const a = e.goals.find((g) => g.id === 'DIVAN_ALLOY')!
  assert.equal(a.need, 1000000)
  approx(a.eval(0).chance, rollModel({ from: 14, to: 20, extra: [] }).any((0.99999 * 17) / 307212))
  const max = nucleus(
    {
      ...s,
      mole: 100,
      minersBlessing: true,
      highRoller: true,
      biggerBox: 10,
      echo: 10,
      echoEcho: 10,
      pity: 10,
      hotm10: true,
      mithrilPowder: 1,
      gemstonePowder: 2,
    },
    p,
  )[0]
  approx(max.rolls!, 20.65)
  assert.equal(max.xp, 1100)
  assert.equal(max.parts.at(-1)!.net, 4500)
  assert.equal(max.parts.at(-2)!.net, 2250)
})
test('Slayer token drops cannot be selected, dye requirements are fixed and other requirements use the best completed tier', () => {
  for (const [i, b] of loot.slayers.entries()) {
    for (let tier = 3; tier <= b.tiers.length; tier++) {
      const s = { ...defaults('slayer', i), tier, highest: tier }
      const e = slayer(i, s, prices, market)[0]
      const rows = b.tiers[tier - 1].loot
      assert.equal(e.goals.length, rows.length - 1)
      assert.ok(!e.goals.some((g) => g.id === rows[0][0]))
      assert.equal(e.xp, b.tiers[tier - 1].xp)
      assert.equal(e.goals.find((g) => g.id.startsWith('DYE_'))!.need, i === 4 ? 500000 : 25000000)
      assert.ok(e.goals.every((g) => g.need > 0 && Number.isFinite(g.need)))
    }
  }
  assert.equal(slayerRequirement(loot.slayers[0], 'WARDEN_HEART', 5), 2500000)
  assert.equal(slayerRequirement(loot.slayers[3], 'JUDGEMENT_CORE', 4), 666666)
  assert.equal(slayerRequirement(loot.slayers[4], 'UNFANGED_VAMPIRE_PART', 5), 22500)
})
test('Level locks, Aatrox modifiers, shards and overflow Magic Find affect actual Slayer loot', () => {
  const s = { ...defaults('slayer', 0), magicFind: 100 }
  const e = slayer(0, s, prices, market)[0]
  const high = slayer(
    0,
    {
      ...s,
      magicFind: 480,
      halfFee: 'on',
      questDiscount: 4,
      huntingFortune: 100,
      pathfinder: 'on',
      slayerXP: 'on',
      pity: 10,
    },
    prices,
    market,
  )[0]
  assert.ok(!slayer(0, { ...s, level: 6 }, prices, market)[0].goals.some((g) => g.id === 'WARDEN_HEART'))
  assert.equal(high.cost, 48000)
  approx(high.xp, 2062.5)
  assert.equal(high.details?.find, 500)
  assert.equal(high.parts[0].count, 48 * 6)
  approx(high.parts.find((a) => a.id === 'SHARD_REVENANT')!.count, 0.12)
  approx(high.parts.find((a) => a.id === 'SHARD_OF_THE_SHREDDED')!.count, 0.006)
  approx(e.goals.find((g) => g.id === 'WARDEN_HEART')!.eval(0.5).chance, 0.0008)
  const rift = run('slayer', { pricePerMote: 2 }, 4).events[0]
  assert.equal(rift.cost, 20000)
})
test('Superpairs: correct XP bands, conditional rewards, rare chance, match probability and reset costs', () => {
  const s = defaults('experimentation')
  assert.deepEqual([0, 16, 17, 31, 32, 100].map(levelPoints), [0, 352, 394, 1507, 1628, 30970])
  const e = experiment(
    {
      ...s,
      guardian: 100,
      endermanVIII: true,
      match: 80,
      pity: 10,
      reset: 3,
      bitsMarket: false,
      pricePerBit: 2,
    },
    prices,
    false,
  )[0]
  approx(e.xp, 572)
  approx(e.details!.enchantingXP, 520000)
  assert.equal(e.details!.poolSize, 35)
  approx(e.goals.find((g) => g.need === 500000)!.eval(0).chance, ((0.01 * 1.22) / 35) * 0.8)
  approx(e.goals.find((g) => g.id === 'DYE_NADESHIKO')!.eval(0).chance, 0.00008)
  assert.equal(e.expenses.find((x) => x.id === 'bits')!.amount, 1000)
  assert.equal(e.expenses.length, 3)
  assert.deepEqual(experimentXP({ ...s, pairXP: 100000, wisdom: 20 }, true), {
    baseXP: 500000,
    wisdom: 20,
    skillMultiplier: 1.5,
    enchantingXP: 900000,
    meterXP: 900,
  })
  assert.equal(experiment({ ...s, stake: 0, buyXP: false }, prices, false)[0].cost, 0)
  assert.equal(experiment({ ...s, stake: 1 }, prices, false)[0].goals.length, 2)
  assert.ok(!experiment({ ...s, stake: 2 }, prices, false)[0].goals.some((g) => g.need === 500000))
})
test('All six stakes convert boosted Superpairs skill XP once, then apply Pity to the meter', () => {
  const s = defaults('experimentation')
  for (const [stake, base] of [50000, 75000, 100000, 200000, 300000, 400000].entries()) {
    const input = { ...s, stake, pairXP: 12500, wisdom: 20, guardian: 100, skillXP: 10 }
    const natural = base + 12500
    const boosted = experimentXP(input, true)
    approx(boosted.baseXP, natural)
    approx(boosted.enchantingXP, natural * 1.5 * 1.6)
    approx(boosted.meterXP, (natural * 1.5 * 1.6) / 1000)
    const pity = experimentXP({ ...input, pity: 10 }, true)
    approx(pity.enchantingXP, boosted.enchantingXP)
    approx(pity.meterXP, boosted.meterXP * 1.1)
  }
})

test('Wisdom affects future meter credit but not the saved balance or the pre-board Ananke boost', () => {
  const page = 'experimentation'
  for (const objective of ['next', 'long'] as const) {
    const g = { ...base, objective, derpy: 'off' as const, overrides: { ANANKE_FEATHER: { buy: 20_000_000 } } }
    const s = { ...defaults(page), xp: 200000, meterTarget: 'ENCHANTMENT_FIRST_STRIKE_5' }
    const simulate = (wisdom: number, guide: boolean) =>
      calculate({ page, boss: 0, floor: 'F7', s: { ...s, wisdom }, g }, market, guide)
    const plain = simulate(0, true)
    const boosted = simulate(20, true)
    assert.equal(plain.events[0].details!.enchantingXP, 400000)
    assert.equal(boosted.events[0].details!.enchantingXP, 480000)
    assert.equal(boosted.events[0].xp, 480)
    assert.equal(boosted.plan.xp, 200000)
    assert.equal(boosted.plan.ananke?.count, 2)
    assert.equal(boosted.plan.ananke?.rollXP, 500000)
    assert.equal(boosted.plan.expected, plain.plan.expected)
    assert.deepEqual(simulate(20, false).plan, boosted.plan)
    if (objective === 'long') assert.notEqual(boosted.plan.decisions[0].value, plain.plan.decisions[0].value)
  }
})

test('A Superpairs total already includes Stakes, and Guardian contributes to total Wisdom once', () => {
  const s = { ...defaults('experimentation'), pairXP: 612_000, wisdom: 78, skillXP: 30, pity: 10 }
  const estimate = experimentXP(s, false)
  assert.equal(estimate.baseXP, 1_012_000)
  approx(estimate.enchantingXP, 2_341_768)
  approx(estimate.meterXP, 2575.9448)
  assert.deepEqual(experimentXP({ ...s, wisdom: 48, guardian: 100 }, false), estimate)
})

test('Juice sets the starting balance, Ananke affects only the roll, and Pity multiplies only earned XP', () => {
  const boost = { pity: 10, juice: 2, xp: 500 }
  const e = nextExperiment(330000.5, { pity: 10, juice: 2 })
  assert.equal(e.bonusXP, 20000)
  assert.equal(e.plan.xp, 350000.5)
  assert.equal(e.plan.ananke?.count, 1)
  assert.equal(e.plan.ananke?.rollXP, 500000.5)
  assert.equal(e.charge, prices.buy('ANANKE_FEATHER'))
  approx(e.events[0].xp, 440)
  assert.equal(run('frozen-corpses', boost).plan.xp, 8000)
  assert.equal(run('crystal-nucleus', boost).plan.xp, 3900)
  assert.equal(run('slayer', boost, 4).plan.xp, 2100)
  assert.deepEqual(
    Object.keys(loot.floors).map((f) => juiceReward('catacombs', 0, f)),
    [1000, 1000, 1000, 1000, 4000, 3000, 800, 700, 700, 1200, 1200, 2000, 2000, 700],
  )
})
test('Bottles respect market depth, quantity rounding, pet rarity and non-metered packs', () => {
  const s = {
    ...defaults('experimentation'),
    buyXP: true,
    grandBottles: 12,
    guardian: 100,
    guardianMythic: false,
    match: 50,
  }
  const p = pricing(market, {
    ...base,
    overrides: { COLOSSAL_EXP_BOTTLE: { buy: 10 }, GRAND_EXP_BOTTLE: { sell: 13 } },
  })
  const e = experiment({ ...s, wholeBottles: true }, p, false)[0]
  assert.equal(e.expenses[0].id, 'COLOSSAL_EXP_BOTTLE')
  assert.equal(e.cost, 10)
  assert.equal(e.parts.find((x) => x.id === 'GRAND_EXP_BOTTLE')?.net, 156)
  approx(e.goals.find((g) => g.need === 500000)!.eval(0).chance, (0.01 / 35) * 0.5)
  approx(e.xp, 520)
  approx(e.details!.enchantingXP, 520000)
  const grand = experiment({ ...s, xpBottle: 'grand' }, p, false)[0]
  approx(grand.expenses[0].quantity!, levelPoints(350) / 6000)
  assert.equal(
    experiment({ ...s, stake: 1, normalBottles: 20 }, p, false)[0].parts.find((v) => v.id === 'EXP_BOTTLE')
      ?.count,
    20,
  )
})

test('Key sourcing compares forging, direct purchases and the HotM X gate before Resourceful', () => {
  const keys = [
    'UMBER_KEY',
    'TUNGSTEN_KEY',
    'SKELETON_KEY',
    'ENCHANTED_UMBER',
    'ENCHANTED_TUNGSTEN',
    'GLACITE_JEWEL',
    'BEJEWELED_HANDLE',
    'PERFECT_PLATE',
    'UMBER_PLATE',
    'TUNGSTEN_PLATE',
    'MITHRIL_PLATE',
  ]
  const values = [500, 100, 900, 1, 1, 8, 90, 700, 110, 120, 100]
  const p = pricing(market, {
    ...base,
    overrides: Object.fromEntries(keys.map((id, i) => [id, { buy: values[i] }])),
  })
  const s: Settings = {
    ...defaults('frozen-corpses'),
    keySource: 'cheapest',
    resourceful: 5,
    forgeHour: 120,
    forgeReduction: 50,
  }
  const e = frozen(s, p)
  approx(e[1].cost, (192 + 24 + 1) * 0.95)
  approx(e[2].cost, 100 * 0.95)
  approx(e[3].cost, 900 * 0.95)
  approx(frozen({ ...s, hotm10: true }, p)[3].cost, (330 + 30 + 24 + 0.5 + 30) * 0.95)
  approx(frozen({ ...s, keySource: 'forge' }, p)[2].cost, (192 + 24 + 1) * 0.95)
})
test('Odawa trades one Jungle Key for 100 Sludge Juice when economical and enabled', () => {
  const s: Settings = { ...defaults('crystal-nucleus'), egg: false, sapphire: 'apparatus' }
  const p = pricing(market, {
    ...base,
    overrides: { PRECURSOR_APPARATUS: { buy: 0 }, JUNGLE_KEY: { buy: 2000 }, SLUDGE_JUICE: { buy: 15 } },
  })
  assert.equal(nucleus(s, p)[0].cost, 2000)
  assert.equal(nucleus({ ...s, odawa: true }, p)[0].cost, 1500)
  assert.equal(nucleus({ ...s, odawa: true, jungleKey: false }, p)[0].cost, 0)
})

test('Probability edits are local to the selected tier, even on a shared meter', () => {
  const s = { ...defaults('experimentation'), rates: { 'TITANIC_EXP_BOTTLE@1': 2.4 } }
  const titanic = (stake: number) =>
    experiment({ ...s, stake }, prices, false)[0].goals.find((g) => g.id === 'TITANIC_EXP_BOTTLE')!
  approx(titanic(1).eval(0).chance, 0.024)
  approx(titanic(5).eval(0).chance, 0.011236)
  const sl = { ...defaults('slayer'), magicFind: 0, rates: { 'FOUL_FLESH@5': 1 } }
  const foul = (tier: number) =>
    slayer(0, { ...sl, tier }, prices, market)[0].goals.find((g) => g.id === 'FOUL_FLESH')!
  approx(foul(5).eval(0).chance, 0.01)
  assert.notEqual(foul(4).eval(0).chance, 0.01)
})
test('Cole multiplies Quick Forge first and Kinetic subtracts seconds from each job', () => {
  const p = pricing(
    { ...market, mayor: { ...market.mayor, perks: ['Molten Forge'] } },
    {
      ...base,
      overrides: {
        BEJEWELED_HANDLE: { buy: 150 },
        GLACITE_JEWEL: { buy: 100 },
        ENCHANTED_UMBER: { buy: 10 },
      },
    },
  )
  const s: Settings = {
    ...defaults('frozen-corpses'),
    keySource: 'forge',
    forgeHour: 3600,
    forgeReduction: 30,
    kinetic: 2,
  }
  approx(frozen(s, p)[1].cost, 1920 + 150 + 30 * 0.7 * 0.75 - 2)
  approx(frozen({ ...s, moltenForge: 'off' }, p)[1].cost, 1920 + 150 + 30 * 0.7 - 2)
})

test('Metaphysical Next action switches Ananke quantities on the pre-purchase XP axis', () => {
  const firstStrike = 'ENCHANTMENT_FIRST_STRIKE_5'
  assert.equal(prices.buy('ANANKE_FEATHER'), 32900000)
  for (const [xp, count, id, net] of [
    [199999, 0, 'ENCHANTMENT_PROTECTION_6', 3419753.09],
    [200000, 2, firstStrike, 25077000.3],
    [349999, 2, firstStrike, 25077000.3],
    [350000, 1, firstStrike, 57977000.3],
    [499999, 1, firstStrike, 57977000.3],
    [500000, 0, firstStrike, 90877000.3],
  ] as const) {
    const { plan, guide, charge, bonusXP, drops } = nextExperiment(xp)
    assert.equal(bonusXP, 0)
    assert.equal(plan.xp, xp)
    assert.equal(plan.selected?.id, id)
    assert.equal(plan.phase.feathers ?? 0, count)
    assert.equal(plan.ananke?.count ?? 0, count)
    assert.equal(charge, count * 32900000)
    approx(plan.expected, net, 0.005)
    if (count) {
      assert.equal(plan.ananke?.price, 32900000)
      assert.equal(plan.ananke?.cost, charge)
      assert.equal(plan.ananke?.rollXP, xp + count * 150000)
      assert.equal(plan.selected?.ready, true)
      assert.equal(plan.selected?.remaining, 0)
      assert.equal(plan.selected?.chance, 1)
      assert.equal(drops[id].sources[0].selected, 1)
      approx(drops[id].chance!, 0.01 / 35)
    }
    const band = guide?.phases.find((p) => p.from <= xp && xp <= p.to)
    assert.equal(band?.id, id)
    assert.equal(band?.feathers ?? 0, count)
  }
})

test('Switching Superpairs stakes at the same balance recalculates both the target and Ananke guide', () => {
  const high = nextExperiment(200000)
  const low = nextExperiment(200000, { stake: 0 })
  assert.equal(high.plan.ananke?.count, 2)
  assert.equal(low.plan.xp, high.plan.xp)
  assert.equal(low.plan.selected?.id, 'PET_GUARDIAN_LEGENDARY')
  assert.equal(low.charge, 0)
  assert.equal(low.guide?.limit, 150000)
  assert.ok(low.guide?.phases.every((p) => !p.feathers))
  const restored = nextExperiment(200000)
  assert.deepEqual(restored.guide, high.guide)
  assert.equal(restored.charge, high.charge)
})

test('Missing Ananke quotes disable only the purchase and restoring the quote refreshes the guide', () => {
  const empty: Market = structuredClone(market)
  delete empty.bazaar.books.ANANKE_FEATHER
  delete empty.auctions.bins.ANANKE_FEATHER
  const absent = nextExperiment(350000, {}, empty)
  assert.equal(absent.charge, 0)
  assert.equal(absent.plan.decisions[0].open, true)
  assert.equal(absent.plan.selected?.id, 'ENCHANTMENT_PROTECTION_6')
  assert.ok(Number.isFinite(absent.plan.expected))
  assert.ok(absent.guide?.phases.every((p) => !p.feathers))
  assert.equal(absent.guide?.phases.at(-1)?.kind, 'claim')
  const restored = nextExperiment(350000)
  assert.equal(restored.plan.ananke?.count, 1)
  assert.ok(restored.guide?.phases.some((p) => p.feathers === 2))
  assert.ok(restored.plan.expected > absent.plan.expected)
})

test('Frozen Corpses averages use all encountered types and credit only the recommended openings', () => {
  for (const patch of [
    { xp: 0 },
    { xp: 2486200 },
    { xp: 2500000, pity: 10 },
    { xp: 2500000, excluded: 9 },
    { xp: 0, extraLoot: 50000000 },
    { xp: 0, extraCost: 50000000 },
  ]) {
    const { events, plan } = run('frozen-corpses', patch)
    const total = events.reduce((sum, e) => sum + e.weight, 0)
    let xp = 0,
      net = 0
    events.forEach((e, i) => {
      const d = plan.decisions[i]
      approx(d.loot - e.cost, d.cash)
      approx(d.progressValue + d.cash, d.value)
      if (e.disabled) assert.equal(d.open, false)
      if (plan.phase.open & (1 << i)) {
        xp += (e.xp * e.weight) / total
        net += (d.cash * e.weight) / total
      }
    })
    approx(encounterXP(events, plan), xp)
    approx(plan.expected, net)
    if (patch.extraLoot) assert.equal(plan.phase.open, 15)
    if (patch.extraCost) assert.equal(plan.phase.open, 0)
  }
})
test('Sapphire acquisition includes exactly the chosen method on each Nucleus run', () => {
  const s = { ...defaults('crystal-nucleus'), egg: false, jungleKey: false }
  for (const price of [50, 100]) {
    const p = pricing(market, {
      ...base,
      overrides: Object.fromEntries(
        [...automaton, 'PRECURSOR_APPARATUS'].map((id) => [
          id,
          { buy: id === 'PRECURSOR_APPARATUS' ? price : 10 },
        ]),
      ),
    })
    for (const sapphire of ['parts', 'apparatus', 'cheapest'] as const) {
      const e = nucleus({ ...s, sapphire }, p)[0]
      const parts = sapphire === 'parts' || (sapphire === 'cheapest' && price > 60)
      assert.equal(e.cost, parts ? 60 : price)
      assert.deepEqual(
        e.expenses.map((x) => x.id),
        parts ? automaton : ['PRECURSOR_APPARATUS'],
      )
      assert.equal(e.details!.usesParts, Number(parts))
    }
  }
})
test('Income minus fixed costs and any automatic feather charge agrees with displayed net', () => {
  for (const page of ['frozen-corpses', 'crystal-nucleus', 'catacombs', 'slayer', 'experimentation'] as const) {
    const patch = {
      xp: page === 'experimentation' ? 350000 : 123456,
      extraLoot: 2178,
      extraCost: 1111,
      resourceful: 5,
      reset: 1,
    }
    const { events, plan, charge } =
      page === 'experimentation' ? nextExperiment(patch.xp, patch) : run(page, patch)
    assert.equal(charge, page === 'experimentation' ? prices.buy('ANANKE_FEATHER') : 0)
    events.forEach((e, i) => {
      const d = plan.decisions[i]
      approx(
        e.expenses.reduce((sum, x) => sum + x.amount, patch.extraCost),
        e.cost,
      )
      approx(d.loot - e.cost - charge, d.cash)
      approx(e.loot + (d.selected?.gain ?? 0) - e.cost, d.cash)
    })
  }
})

test('Grand compares all guarantees crossed at once while a pinned lower-value book stays selectable', () => {
  const page = 'experimentation'
  const runAt = (meterTarget: string, buy: number) =>
    calculate(
      {
        page,
        boss: 0,
        floor: 'F7',
        g: { ...base, objective: 'next', overrides: { ANANKE_FEATHER: { buy } } },
        s: { ...defaults(page), stake: 2, xp: 0, meterTarget },
      },
      market,
      true,
    )
  const auto = runAt('', 1_000_000)
  assert.equal(auto.plan.goal?.id, 'TITANIC_EXP_BOTTLE')
  assert.equal(auto.plan.selected?.id, 'ENCHANTMENT_PROTECTION_6')
  assert.equal(auto.plan.ananke?.count, 1)
  approx(auto.plan.ananke!.cashGain, 1_846_605.1, 0.005)
  const alternative = auto.plan.ranking.find(
    (r) =>
      r.need === 150_000 &&
      r.guaranteed > 0 &&
      r.id.startsWith('ENCHANTMENT_') &&
      r.guaranteed < auto.plan.selected!.guaranteed,
  )!
  assert.ok(alternative)
  const pinned = runAt(alternative.id, 0)
  assert.equal(pinned.plan.selected?.id, alternative.id)
  assert.equal(pinned.plan.ananke?.count, 1)
  assert.equal(pinned.guide?.phases[0].id, alternative.id)
  assert.equal(pinned.guide?.phases[0].feathers, 1)
})
