import { ANANKE_ID } from './ananke'
import { loot, type Boss } from './data'
import {
  clamp,
  independent,
  earn,
  requirement,
  type Encounter,
  type Goal,
  type Expense,
  type Component,
} from './strategy'
import { enabled, rateKey, type Settings } from './settings'
import type { Market } from '../market/api'
import { motes, type Pricing } from '../market/pricing'

export function slayerRequirement(boss: Boss, id: string, highest: number) {
  const vampire = boss.name === 'Riftstalker Bloodfiend'
  if (id.startsWith('DYE_')) return vampire ? 500000 : 25000000
  const best = Math.max(
    ...boss.tiers.slice(0, highest).flatMap((t) => t.loot.filter((r) => r[0] === id).map((r) => r[2])),
  )
  return Math.floor((vampire ? 225 : 500) / best + 1e-8)
}

export function slayer(bossIndex: number, s: Settings, p: Pricing, market: Market): Encounter[] {
  const boss = loot.slayers[bossIndex]
  const vampire = bossIndex === 4
  const tier = clamp(s.tier, 3, boss.tiers.length)
  const { xp, fee, loot: drops } = boss.tiers[tier - 1]
  const half = enabled(market, s.halfFee, 'SLASHED Pricing')
  const xpBuff = enabled(market, s.slayerXP, 'Slayer XP Buff')
  const find = clamp(s.magicFind + (enabled(market, s.pathfinder, 'Pathfinder') ? 40 : 0), 0, 500)
  const realXP = earn(xp * (xpBuff ? 1.25 : 1), s)
  const budget = fee * (half ? 0.5 : 1) * (vampire ? 1 : 1 - s.questDiscount / 100)
  const cost = vampire ? budget * s.pricePerMote : budget
  const goals: Goal[] = [],
    parts: Component[] = []
  let netMotes = vampire ? -budget : 0
  for (const [id, n, base, level] of drops) {
    if (level > s.level) continue
    const dye = id.startsWith('DYE_')
    const shard = id.startsWith('SHARD_') && id !== 'SHARD_OF_THE_SHREDDED'
    const amount = n * (shard ? 1 + s.huntingFortune / 100 : 1)
    const rate = s.rates[rateKey(id, tier)]
    const raw = rate !== undefined ? rate / 100 : base
    const copies = raw * (1 + find / 100) * (dye ? s.dye : 1)
    const unit = p.sell(id, amount)
    if (vampire && motes[id]) netMotes += amount * copies * motes[id]
    parts.push({ id, count: copies * amount, net: copies * unit, chance: clamp(copies) })
    if (base === 1) continue // token drops cannot be metered
    const need = slayerRequirement(boss, id, Math.max(s.highest, tier))
    goals.push(independent(id, requirement(s, id, need), copies, unit, 1, 1, false, s.slayerOverflow))
  }
  if (s.bitsEligible) {
    const bits = [0, 2, 5, 8, 12, 15][tier]
    parts.push({ id: 'bits', count: bits, net: bits * s.pricePerBit, chance: 1 })
  }
  if (s.bonusMobs > 0) {
    const qty = 3 * s.bonusMobs,
      id = drops[0][0]
    parts.push({ id, count: qty, net: p.sell(id, qty), chance: 1 })
  }
  return [
    {
      name: boss.name,
      xp: realXP,
      weight: 1,
      cost: cost + s.extraCost,
      loot: parts.reduce((sum, c) => sum + c.net, 0) + s.extraLoot,
      goals,
      parts,
      expenses: [{ id: vampire ? 'motes' : 'quest', amount: cost, quantity: vampire ? budget : 1 }],
      details: { find, netMotes, levelLocked: drops.filter((r) => r[3] > s.level).length },
    },
  ]
}

// Total points from level zero (Java Edition).
export function levelPoints(l: number) {
  return Math.ceil(
    l <= 16 ? l * l + 6 * l : l <= 31 ? 2.5 * l * l - 40.5 * l + 360 : 4.5 * l * l - 162.5 * l + 2220,
  )
}
export const completionXP = [50000, 75000, 100000, 200000, 300000, 400000]
export const levelCost = [25, 50, 75, 100, 200, 350]
export const resetLevels = [0, 50, 100, 200]
export const resetBits = [0, 150, 300, 500]

const bottles = {
  normal: ['EXP_BOTTLE', 8],
  grand: ['GRAND_EXP_BOTTLE', 1500],
  titanic: ['TITANIC_EXP_BOTTLE', 250000],
  colossal: ['COLOSSAL_EXP_BOTTLE', 500000],
} as const
function bottleCost(levels: number, s: Settings, p: Pricing) {
  const points = levelPoints(levels) / s.bottleMultiplier
  const which = s.xpBottle === 'auto' ? Object.values(bottles) : [bottles[s.xpBottle]]
  return which
    .map(([id, base]) => {
      const quantity = s.wholeBottles ? Math.ceil(points / base) : points / base
      return { id, amount: p.buy(id, quantity), quantity }
    })
    .sort((a, b) => a.amount - b.amount)[0]
}
export function experimentXP(s: Settings, derpy: boolean) {
  const baseXP = completionXP[s.stake] + s.pairXP
  const wisdom = s.wisdom + s.guardian * 0.3
  const skillMultiplier = 1 + s.skillXP / 100 + (derpy ? 0.5 : 0)
  // Only Superpairs contributes. Apply Wisdom once, to Enchanting XP.
  // Pity scales the subsequent meter credit, never the skill reward.
  const enchantingXP = baseXP * (1 + wisdom / 100) * skillMultiplier
  const meterXP = earn(enchantingXP / 1000, s)
  return { baseXP, wisdom, skillMultiplier, enchantingXP, meterXP }
}
export function experiment(s: Settings, p: Pricing, derpy: boolean): Encounter[] {
  const goals: Goal[] = [],
    parts: Component[] = [],
    expenses: Expense[] = []
  // Equal base odds and requirements give the same chance and XP branches
  // at every feather count. Only the most valuable such pair can win Auto.
  // Keep the entire list for the ranking, odds and pinned strategies.
  const bestPair = new Map<string, Goal>()
  let unknownUltra = false
  const stake = s.stake
  const { meterXP, ...experience } = experimentXP(s, derpy)
  const rare =
    stake < 3
      ? 0
      : clamp(
          ((stake === 5 ? s.ultra : s.lowerUltra) / 100) *
            (1 + (s.guardianMythic ? s.guardian * 0.0007 : 0) + (s.endermanVIII ? 0.15 : 0)),
        )
  const poolSize = Object.values(loot.experiments).filter((x) => x === 500000).length
  for (const [id, needed] of Object.entries(loot.experiments)) {
    const ultra = needed === 500000,
      dye = id === 'DYE_NADESHIKO'
    let base = s.ordinary / 100,
      approximate = true
    if (ultra) {
      if (stake < 3) continue
      base = rare / poolSize
      approximate = stake !== 5
    } else if (dye) {
      if (stake < 3) continue
      base = [0, 0, 0, 1 / 30000, 1 / 20000, 1 / 10000][stake] * s.dye
      approximate = false
    } else if (id === 'PET_GUARDIAN_LEGENDARY') base = 0.00027
    else if (id === 'TITANIC_EXP_BOTTLE') {
      if (stake < 1) continue
      base = 0.011236
    } else if (id === 'EXPERIMENT_THE_FISH') {
      if (stake !== 5) continue
      base = 0.0528
    } else if (id === 'METAPHYSICAL_SERUM') {
      if (stake < 2) continue
      base = 0.010638
    } else if (stake < 2) continue
    const rate = s.rates[rateKey(id, stake)]
    const raw = rate !== undefined ? rate / 100 : base
    const qty = id === 'TITANIC_EXP_BOTTLE' && stake >= 4 ? 1.5 : 1
    const match = s.match / 100,
      value = p.sell(id, qty)
    const goal = independent(id, requirement(s, id, needed), clamp(raw), value, 1, match, true)
    const unknown = ultra && stake < 5 && s.lowerUltra === 0 && !s.assumeZeroUltra && rate === undefined
    unknownUltra ||= unknown
    goal.approximate = approximate && rate === undefined && (!ultra || unknown)
    const key = goal.need + '/' + clamp(raw)
    const best = bestPair.get(key)
    if (!best || goal.value > best.value) {
      if (best) best.dominatedPair = true
      bestPair.set(key, goal)
    } else if (goal.value < best.value) goal.dominatedPair = true
    goals.push(goal)
    parts.push({
      id,
      count: qty * raw * match,
      net: value * raw * match,
      chance: unknown ? undefined : clamp(raw) * match,
      pairChance: unknown ? undefined : clamp(raw),
      approximate: goal.approximate,
    })
  }
  // These packs cannot be selected as a meter target. Count actual average
  // bottles collected, so the pair collection multiplier is not applied twice.
  // The number of bottles per pack varies. An average quantity alone does
  // not identify the chance of at least one pack, so accept that observation
  // separately and leave it unknown when the player has not entered one.
  function packs(id: string, count: number) {
    const rate = s.rates[rateKey(id, stake)]
    parts.push({ id, count, net: p.sell(id, count), chance: rate === undefined ? undefined : rate / 100 })
  }
  if (stake <= 1) packs('EXP_BOTTLE', s.normalBottles)
  if (stake >= 1) packs('GRAND_EXP_BOTTLE', s.grandBottles)
  if (s.buyXP) {
    expenses.push(bottleCost(levelCost[stake], s, p))
    if (s.reset) expenses.push(bottleCost(resetLevels[s.reset], s, p))
  }
  if (s.reset) {
    const bit = s.bitsMarket ? p.sell('KISMET_FEATHER') / 1350 : s.pricePerBit
    expenses.push({ id: 'bits', amount: bit * resetBits[s.reset], quantity: resetBits[s.reset] })
  }
  return [
    {
      name: 'experiment',
      anankePrice: p.buy(ANANKE_ID),
      allowAnankeLoss: s.allowAnankeLoss,
      xp: meterXP,
      weight: 1,
      cost: expenses.reduce((sum, c) => sum + c.amount, 0) + s.extraCost,
      loot: parts.reduce((sum, c) => sum + c.net, 0) + s.extraLoot,
      goals,
      parts,
      expenses,
      required: [...Object.values(bottles).map(([id]) => id), 'KISMET_FEATHER', ANANKE_ID],
      details: { rare, poolSize, unknownUltra: Number(unknownUltra), ...experience },
    },
  ]
}
