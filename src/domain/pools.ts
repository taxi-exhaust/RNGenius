import type { Pricing } from '../market/pricing'
import { corpses, loot, type PoolDrop, type Table } from './data'
import {
  boost,
  clamp,
  earn,
  requirement,
  type Component,
  type Encounter,
  type Goal,
  type Expense,
} from './strategy'
import type { Settings } from './settings'

export const frozenKeys = ['', 'UMBER_KEY', 'TUNGSTEN_KEY', 'SKELETON_KEY']
const keyMaterials = ['', 'ENCHANTED_UMBER', 'ENCHANTED_TUNGSTEN', 'PERFECT_PLATE']
export function forgeCost(index: number, s: Settings, p: Pricing) {
  if (index === 0)
    return {
      market: 0,
      forge: 0,
      cheapHandle: false,
      cheapPlate: false,
      forging: false,
      price: 0,
      required: [],
    }
  const market = p.buy(frozenKeys[index])
  const cole = s.moltenForge === 'auto' ? p.moltenForge : s.moltenForge === 'on'
  const slot = (seconds: number) =>
    (s.forgeHour / 3600) * Math.max(0, seconds * (1 - s.forgeReduction / 100) * (cole ? 0.75 : 1) - s.kinetic)
  const handle = p.buy('BEJEWELED_HANDLE')
  const craftedHandle = p.buy('GLACITE_JEWEL', 3) + slot(30)
  const plates = ['UMBER_PLATE', 'TUNGSTEN_PLATE', 'MITHRIL_PLATE']
  const craftedPlate = index === 3 ? plates.reduce((sum, id) => sum + p.buy(id), slot(1800)) : Infinity
  const material = p.buy(keyMaterials[index], index === 3 ? 1 : 192)
  const forge =
    Math.min(handle, craftedHandle) + Math.min(material, craftedPlate) + slot(index === 3 ? 1800 : 30)
  const forging =
    (index !== 3 || s.hotm10) && (s.keySource === 'forge' || (s.keySource === 'cheapest' && forge < market))
  const required = [
    frozenKeys[index],
    'GLACITE_JEWEL',
    'BEJEWELED_HANDLE',
    keyMaterials[index],
    ...(index === 3 ? plates : []),
  ]
  return {
    market,
    forge,
    cheapHandle: craftedHandle < handle,
    cheapPlate: craftedPlate < material,
    forging,
    price: forging ? forge : market,
    required,
  }
}
export const frozenCrystals = [
  'ONYX_CRYSTAL',
  'PERIDOT_CRYSTAL',
  'CITRINE_CRYSTAL',
  'AQUAMARINE_CRYSTAL',
  'OPAL_CRYSTAL',
]
export const nucleusCrystals = ['RUBY_CRYSTAL', 'JASPER_CRYSTAL']
export const automaton = [
  'CONTROL_SWITCH',
  'SUPERLITE_MOTOR',
  'SYNTHETIC_HEART',
  'ELECTRON_TRANSMITTER',
  'FTX_3070',
  'ROBOTRON_REFLECTOR',
]
export const fineGems = ['RUBY', 'AMETHYST', 'SAPPHIRE', 'JADE', 'AMBER', 'TOPAZ', 'JASPER'].map(
  (gem) => 'FINE_' + gem + '_GEM',
)
export const goblinEggs = [
  'GOBLIN_EGG',
  'GOBLIN_EGG_RED',
  'GOBLIN_EGG_GREEN',
  'GOBLIN_EGG_YELLOW',
  'GOBLIN_EGG_BLUE',
]

type Rolls = { from: number; to: number; extra: number[] }
export function rollModel({ from, to, extra }: Rolls) {
  const count = (from + to) / 2 + extra.reduce((a, b) => a + b, 0)
  // 1 - E[(1-p)^N], with a uniform integer N and independent bonus rolls.
  // This is the chance of at least one drop, not the expected number of copies.
  function any(p: number) {
    const miss = 1 - clamp(p)
    let sum = 0,
      term = miss ** from
    for (let n = from; n <= to; n++) {
      sum += term
      term *= miss
    }
    for (const bonus of extra) sum *= 1 - p * bonus
    return clamp(1 - sum / (to - from + 1))
  }
  return { count, any }
}

type WeightedPool = {
  pool: PoolDrop[]
  targets: Table
  rolls: Rolls
  dye: string
  dyeRate: number
  stopAtHit?: boolean
}
export function weighted(
  { pool, targets, rolls, dye, dyeRate, stopAtHit }: WeightedPool,
  s: Settings,
  p: Pricing,
) {
  const model = rollModel(rolls)
  // For a corpse, assume the first target hit ends the boost. The expected
  // number of boosted draws is E[1 - (1 - p)^N] / p. Later draws pay base EV.
  function boostedRolls(p: number, chance: number) {
    return stopAtHit && p > 0 ? chance / p : model.count
  }
  const groups = new Map<string, { weight: number; quantity: number; value: number }>()
  let total = 0,
    gross = 0
  for (const [id, n, w] of pool) {
    if (s.locks.includes(id)) continue
    const weight = w ?? s.vanguardWeight
    const curr = groups.get(id) ?? { weight: 0, quantity: 0, value: 0 }
    const value = p.sell(id, n)
    groups.set(id, {
      weight: curr.weight + weight,
      quantity: curr.quantity + n * weight,
      value: curr.value + weight * value,
    })
    gross += value * weight
    total += weight
  }
  const ordinary = gross / total,
    dyeValue = p.sell(dye)
  const dp = clamp(dyeRate * s.dye)
  const average = dp * dyeValue + (1 - dp) * ordinary
  const goals: Goal[] = [],
    parts: Component[] = []
  for (const [id, entry] of groups) {
    const w = entry.weight
    const value = w > 0 ? entry.value / w : p.sell(id)
    const per = ((1 - dp) * w) / total
    parts.push({
      id,
      count: (model.count * (1 - dp) * entry.quantity) / total,
      net: model.count * per * value,
      chance: w > 0 ? model.any(per) : undefined,
    })
    if (!targets[id]) continue
    goals.push({
      id,
      need: requirement(s, id, targets[id]),
      value,
      approximate: w === 0,
      eval: (progress) => {
        if (progress >= 1) return { chance: 1, gain: value - (s.bonusGuarantee ? 0 : average) }
        const mult = boost(progress)
        // Every matching stack size is boosted, so the denominator changes too.
        const newShare = ((1 - dp) * w * mult) / (total + w * (mult - 1))
        const chance = model.any(newShare)
        return {
          chance,
          gain:
            w === total
              ? 0
              : (boostedRolls(newShare, chance) * (newShare - per) * (value - ordinary)) / (1 - w / total),
        }
      },
    })
  }
  parts.push({ id: dye, count: dp * model.count, net: model.count * dp * dyeValue, chance: model.any(dp) })
  goals.push({
    id: dye,
    need: requirement(s, dye, targets[dye]),
    value: dyeValue,
    eval: (progress) => {
      if (progress >= 1) return { chance: 1, gain: dyeValue - (s.bonusGuarantee ? 0 : average) }
      const boosted = clamp(dp * boost(progress))
      const chance = model.any(boosted)
      return { chance, gain: boostedRolls(boosted, chance) * (boosted - dp) * (dyeValue - ordinary) }
    },
  })
  return { goals, parts, total, base: average * model.count, rolls: model.count }
}

export function fairChance(s: Settings) {
  const fairy = 100 + s.seeker + Number(s.blueCheese && s.seeker > 0)
  return s.customFairy ? clamp(s.fairy / 100) : fairy / (fairy + 1600 + (s.matchingBlock ? 650 : 0))
}

export function frozen(s: Settings, p: Pricing): Encounter[] {
  const bonus = clamp(
    (s.departed + Number(s.blueCheese && s.departed > 0)) * 0.002 +
      (s.milestone >= 3 ? 0.1 : 0) +
      (s.milestone >= 6 ? 0.1 : 0),
  )
  const extra = clamp(
    (s.deadChest + Number(s.blueCheese && s.deadChest > 0)) * 0.005 +
      (s.milestone >= 2 ? 0.1 : 0) +
      (s.milestone >= 5 ? 0.1 : 0),
  )
  const fairy = fairChance(s)
  return corpses.map((name, i) => {
    const type = [0, 1, 1, 2][i]
    const entry = weighted(
      {
        pool: loot.corpses.pools[type],
        targets: loot.corpses.targets,
        rolls: { from: 3 + type, to: 6 + type, extra: [bonus] },
        dye: 'DYE_FROSTBITTEN',
        stopAtHit: true,
        dyeRate: [1 / 250000, 1 / 25000, 1 / 10000][type],
      },
      s,
      p,
    )
    const key = frozenKeys[i]
    const source = forgeCost(i, s, p)
    const spend = source.price * (1 - s.resourceful / 100)
    const powder = [1500, 7500, 37500][type] + (s.hotm10 ? [100, 1000, 5000][type] : 0)
    const parts = entry.parts.slice()
    parts.push({ id: 'powder', count: powder, net: powder * s.powder, chance: 1 })
    const expenses = key ? [{ id: key, amount: spend, quantity: 1 - s.resourceful / 100 }] : []
    return {
      name,
      goals: entry.goals,
      rolls: entry.rolls,
      parts,
      expenses,
      required: source.required,
      loot: entry.base + powder * s.powder + s.extraLoot,
      cost: spend + s.extraCost,
      canSkip: true,
      disabled: !!(s.excluded & (1 << i)),
      xp: ([500, 2500, 25000][type] * (100 + s.pity)) / 100,
      // Normalize by all potential openings, including negative-EV opportunities.
      weight: i === 3 ? fairy : (1 - fairy) * (2.5 + extra) * (i === 0 ? 0.5 : 0.25),
      details: {
        fairy,
        sharedTarget: Number(s.sharedTarget),
        bonus,
        extra,
        totalWeight: entry.total,
        spend,
        breakEven: (entry.base + powder * s.powder + s.extraLoot - s.extraCost) / (1 - s.resourceful / 100),
      },
    }
  })
}
export function boxMultiplier(s: Settings) {
  return 1 + s.echo * 0.02 * (1 + s.echoEcho * 0.05)
}
export function nucleus(s: Settings, p: Pricing): Encounter[] {
  const extra = [s.mole / 100, clamp(0.05 * s.biggerBox * boxMultiplier(s))]
  const fixed = Number(s.minersBlessing) + Number(s.highRoller)
  const entry = weighted(
    {
      pool: loot.nucleus.pool,
      targets: loot.nucleus.targets,
      rolls: { from: 14 + fixed, to: 20 + fixed, extra },
      dye: 'DYE_JADE',
      dyeRate: 1 / 100000,
    },
    s,
    p,
  )
  const expenses: Expense[] = []
  const apparatus = p.buy('PRECURSOR_APPARATUS')
  const partsTotal = automaton.reduce((sum, id) => sum + p.buy(id), 0)
  const parts = s.sapphire === 'parts' || (s.sapphire === 'cheapest' && partsTotal < apparatus)
  const egg = goblinEggs.slice().sort((a, b) => p.buy(a) - p.buy(b))[0]
  const sludge = p.buy('SLUDGE_JUICE', 100)
  const jungle = p.buy('JUNGLE_KEY')
  for (const id of parts ? automaton : ['PRECURSOR_APPARATUS']) expenses.push({ id, amount: p.buy(id) })
  if (s.egg) expenses.push({ id: egg, amount: p.buy(egg) })
  if (s.jungleKey)
    expenses.push(
      s.odawa && sludge < jungle
        ? { id: 'SLUDGE_JUICE', amount: sludge, quantity: 100 }
        : { id: 'JUNGLE_KEY', amount: jungle },
    )
  if (s.compasses)
    expenses.push({
      id: 'WISHING_COMPASS',
      amount: s.compasses * p.buy('WISHING_COMPASS'),
      quantity: s.compasses,
    })
  if (s.passCost) expenses.push({ id: 'pass', amount: s.passCost })
  const guaranteed: Component[] = fineGems.map((id) => ({ id, count: 1, net: p.sell(id), chance: 1 }))
  // At HotM X, 800 HotM XP is replaced with 2,000–7,000 powder of one type.
  if (s.hotm10) {
    guaranteed.push({ id: 'mithril', count: 2250, net: 2250 * s.mithrilPowder, chance: 0.5 })
    guaranteed.push({ id: 'gemstone', count: 2250, net: 2250 * s.gemstonePowder, chance: 0.5 })
  }
  return [
    {
      name: 'nucleus',
      goals: entry.goals,
      rolls: entry.rolls,
      parts: [...entry.parts, ...guaranteed],
      expenses,
      loot: entry.base + guaranteed.reduce((sum, v) => sum + v.net, 0) + s.extraLoot,
      cost: expenses.reduce((sum, e) => sum + e.amount, 0) + s.extraCost,
      xp: earn(1000, s),
      weight: 1,
      details: { totalWeight: entry.total, apparatus, partsTotal, usesParts: Number(parts), jungle, sludge },
      required: [
        ...automaton,
        ...goblinEggs,
        'PRECURSOR_APPARATUS',
        'JUNGLE_KEY',
        'SLUDGE_JUICE',
        'WISHING_COMPASS',
      ],
    },
  ]
}
