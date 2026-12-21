import test from 'node:test'
import assert from 'node:assert/strict'
import seed from '../src/data/snapshot.json'
import { calculate } from '../src/domain/calculate'
import { chests, loot, type Route } from '../src/domain/data'
import { dropOdds, mergeDrops } from '../src/domain/drops'
import { run } from '../src/domain/engine'
import { defaults, globalDefaults, rateKey, type Settings } from '../src/domain/settings'
import { fineGems } from '../src/domain/pools'
import { pricing } from '../src/market/pricing'
import { experiment, slayer } from '../src/domain/independent'
import type { Market } from '../src/market/api'

const market: Market = { ...(seed as unknown as Market), mayor: { name: 'Cole', perks: [], ts: 1 } }
const g = { ...globalDefaults, objective: 'next' as const }
const prices = pricing(market, g)
const approx = (x: number | undefined, y: number) => {
  assert.ok(x !== undefined && Math.abs(x - y) < 1e-8, String(x) + ' ≠ ' + y)
}
const calc = (page: Route, patch: Partial<Settings> = {}, floor = 'F7') =>
  calculate({ page, boss: 0, floor, g, s: { ...defaults(page), ...patch } }, market)

test('Every highest-tier weighted drop or independent dye has an explicit eligibility decision', () => {
  for (const [floor, f] of Object.entries(loot.floors)) {
    const top = f.chests.at(-1)!.loot
    const candidates = top.filter(([id, , , , w]) => (w && !id.startsWith('ESSENCE_')) || id.startsWith('DYE_'))
    const extra = candidates.filter(([id]) => !f.targets[id]).map(([id]) => id)
    assert.deepEqual(
      extra,
      floor === 'F7' ? ['SHARD_WITHER'] : floor === 'M6' ? ['ENCHANTMENT_GIANT_KILLER_7'] : [],
      floor,
    )
    for (const id of Object.keys(f.targets))
      assert.ok(
        candidates.some(([k]) => k === id),
        floor + ' ' + id,
      )
    if (floor === 'M4') {
      assert.equal(candidates.length, 22)
      for (const [id, , , , weight] of candidates) assert.equal(f.targets[id], Math.floor(87900 / weight))
    }
  }
})

test('All 76 Catacombs chests provide first-roll rates, including lower chests and both guaranteed Essence stacks', () => {
  for (const [floor, f] of Object.entries(loot.floors)) {
    const { drops, ids } = calc('catacombs', {}, floor)
    assert.deepEqual(ids.filter((id) => !drops[id]).sort(), ['DUNGEON_CHEST_KEY', 'KISMET_FEATHER'])
    for (const [i, chest] of f.chests.entries()) {
      for (const [id] of chest.loot) {
        const source = drops[id].sources.find((v) => v.name === chests[i])
        assert.ok(source && source.chance !== undefined, floor + ' ' + chests[i] + ' ' + id)
        assert.ok(source.chance >= 0 && source.chance <= 1)
        if (id.startsWith('ESSENCE_')) assert.equal(source.chance, 1)
      }
    }
    for (const drop of Object.values(drops)) {
      approx(drop.chance, 1 - drop.sources.reduce((miss, source) => miss * (1 - source.chance!), 1))
    }
  }
  const m7 = calc('catacombs', {}, 'M7').drops
  for (const id of ['SHARD_APEX_DRAGON', 'SHARD_POWER_DRAGON']) {
    assert.deepEqual(
      m7[id].sources.map((r) => r.chance),
      [0.5, 0.5, 0.5],
    )
    assert.equal(m7[id].chance, 0.875)
  }
  const lower = m7.ENCHANTMENT_ULTIMATE_BANK_1
  assert.equal(lower.need, undefined)
  assert.ok(lower.chance! > 0)
  assert.deepEqual(
    lower.sources.map((v) => v.name),
    chests.slice(0, 4),
  )
  const inactive = calc('catacombs', { score: 250 }, 'F7')
  assert.equal(inactive.plan.ranking.length, 0)
  assert.ok(inactive.drops.RECOMBOBULATOR_3000.chance! > 0)
  assert.equal(inactive.drops.RECOMBOBULATOR_3000.need, 10542)
})

test('Spirit Mask can drive the entire XP guide and guarantees appearance even if the chest is a loss', () => {
  const s = { ...defaults('catacombs'), meterTarget: 'SPIRIT_MASK', xp: 87900 }
  const config = { page: 'catacombs' as const, boss: 0, floor: 'M4', g, s }
  const full = structuredClone(run({ config, market, includeGuide: true }))
  assert.equal(full.guide!.limit, 87900)
  assert.equal(full.plan.locked, true)
  assert.equal(full.plan.goal?.id, 'SPIRIT_MASK')
  assert.equal(full.plan.selected?.chance, 1)
  assert.equal(full.drops.SPIRIT_MASK.sources[0].selected, 1)
  assert.equal(full.drops.SHARD_THORN.chance, 1)
  const poor = { ...g, overrides: Object.fromEntries(Object.keys(full.drops).map((id) => [id, { sell: 0 }])) }
  const decline = calculate({ ...config, g: poor }, market)
  assert.equal(decline.plan.goal?.chance, 1)
  assert.equal(decline.plan.phase.kind, 'save')
  assert.deepEqual(decline.drops.SPIRIT_MASK, full.drops.SPIRIT_MASK)
  const half = calculate({ ...config, s: { ...config.s, xp: 43950 } }, market)
  approx(half.drops.SPIRIT_MASK.chance, full.drops.SPIRIT_MASK.chance!)
  const selected = half.drops.SPIRIT_MASK.sources[0].selected!
  assert.ok(selected > half.drops.SPIRIT_MASK.chance! && selected < 1)
  const adjusted = calc('catacombs', { ...s, requirements: { SPIRIT_MASK: 98000 } }, 'M4')
  assert.equal(adjusted.plan.goal?.need, 98000)
})

test('Wither Shard stays drop-only. Simulating the unverified M6 book never changes Auto or another floor', () => {
  const f7 = calc('catacombs', { meterTarget: 'SHARD_WITHER' })
  assert.equal(f7.plan.locked, false)
  assert.ok(!f7.plan.ranking.some((r) => r.id === 'SHARD_WITHER'))
  assert.equal(f7.events[0].manualTargets?.SHARD_WITHER, undefined)
  approx(f7.drops.SHARD_WITHER.chance, 0.0411970604134)
  const id = 'ENCHANTMENT_GIANT_KILLER_7'
  const auto = () => calc('catacombs', {}, 'M6')
  const original = auto()
  assert.equal(original.events[0].manualTargets?.[id], 81540)
  assert.ok(!original.plan.ranking.some((r) => r.id === id))
  const pinned = calc('catacombs', { meterTarget: id, xp: 81540 }, 'M6')
  assert.equal(pinned.plan.locked, true)
  assert.equal(pinned.plan.goal?.id, id)
  assert.equal(pinned.drops[id].sources[0].selected, 1)
  assert.deepEqual(auto().plan, original.plan)
  const noBedrock = calc('catacombs', { score: 290, meterTarget: id }, 'M6')
  assert.equal(noBedrock.plan.locked, false)
  assert.equal(noBedrock.drops[id], undefined)
})

test('Frozen Corpses show per-body chances and a frequency-weighted opening irrespective of exclusions', () => {
  const all = calc('frozen-corpses')
  const scrap = all.drops.SUSPICIOUS_SCRAP
  assert.deepEqual(Object.keys(loot.corpses.targets).sort(), all.plan.ranking.map((r) => r.id).sort())
  assert.equal(scrap.need, undefined)
  for (const [i, rate] of [0.126982423, 0.604754668, 0.604754668, 0.366515673].entries()) {
    approx(scrap.sources[i].chance, rate)
  }
  approx(scrap.chance, 0.365879849)
  assert.equal(all.drops.PERFECT_PLATE, undefined)
  assert.equal(all.drops.DEAD_MANS_CHESTPLATE.approximate, true)
  assert.equal(all.drops.DEAD_MANS_CHESTPLATE.sources.at(-1)!.chance, undefined)
  const skip = calc('frozen-corpses', { excluded: 8 })
  assert.deepEqual(skip.drops.SUSPICIOUS_SCRAP, scrap)
  assert.ok(!skip.plan.ranking.some((r) => r.id === 'SHATTERED_PENDANT'))
  assert.equal(skip.drops.SHATTERED_PENDANT.need, 2500000)
  assert.ok(skip.drops.SHATTERED_PENDANT.chance! > 0)
  const boost = calc('frozen-corpses', { milestone: 6, vanguardWeight: 10 })
  assert.ok(boost.drops.SUSPICIOUS_SCRAP.sources[0].chance! > scrap.sources[0].chance!)
  assert.ok(boost.drops.DEAD_MANS_CHESTPLATE.sources.at(-1)!.chance! > 0)
})

test('Crystal Nucleus keeps guaranteed and weighted copies separate from probability', () => {
  const result = calc('crystal-nucleus')
  assert.deepEqual(result.plan.ranking.map((r) => r.id).sort(), Object.keys(loot.nucleus.targets).sort())
  const parts = mergeDrops(result.events[0].parts)
  for (const id of fineGems) {
    assert.equal(result.drops[id].chance, 1)
    assert.ok(parts.find((v) => v.id === id)!.count > 1)
  }
  assert.equal(result.drops.PRECURSOR_APPARATUS, undefined)
  assert.ok(result.drops.WISHING_COMPASS.chance! > 0)
  assert.equal(calc('crystal-nucleus', { locks: ['RUBY_CRYSTAL'] }).drops.RUBY_CRYSTAL, undefined)
})

test('All Slayer tiers keep unlocked non-token targets and 100% tokens with or without extra mobs', () => {
  for (const [boss, b] of loot.slayers.entries()) {
    for (const [idx, t] of b.tiers.entries()) {
      if (idx < 2) continue
      const settings = { ...defaults('slayer', boss), tier: idx + 1, bonusMobs: 2, magicFind: 350 }
      const events = slayer(boss, settings, prices, market)
      const drops = dropOdds(events, 0)
      assert.deepEqual(
        events[0].goals.map((v) => v.id),
        t.loot.slice(1).map((r) => r[0]),
      )
      assert.equal(drops[t.loot[0][0]].chance, 1)
      assert.equal(drops[t.loot[0][0]].need, undefined)
      for (const [id] of t.loot) assert.ok(drops[id].chance! > 0 && drops[id].chance! <= 1)
    }
  }
})

test('All Superpairs stakes distinguish unpublished pack rates, observed collections and guaranteed pairs', () => {
  const id = 'GRAND_EXP_BOTTLE'
  const rare = 'ENCHANTMENT_GIANT_KILLER_7'
  for (let stake = 0; stake < 6; stake++) {
    const s = { ...defaults('experimentation'), stake, grandBottles: 12, match: 50 }
    const events = experiment(s, prices, false)
    const drops = dropOdds(events, 500000)
    assert.equal(events[0].goals.length, [1, 2, 21, 57, 57, 58][stake])
    if (stake === 5)
      assert.deepEqual(events[0].goals.map((v) => v.id).sort(), Object.keys(loot.experiments).sort())
    if (stake >= 1) {
      assert.ok(drops[id])
      assert.equal(drops[id].chance, undefined)
      const rates = { [rateKey(id, stake)]: 65 }
      approx(dropOdds(experiment({ ...s, rates }, prices, false), 0)[id].chance, 0.65)
    }
    if (stake >= 3) {
      assert.equal(drops[rare].sources[0].selected, 0.5)
      if (stake < 5) assert.equal(drops[rare].chance, undefined)
      else {
        approx(drops[rare].chance, 0.005 / 35)
        approx(events[0].parts.find((v) => v.id === rare)?.pairChance, 0.01 / 35)
      }
    }
  }
})
