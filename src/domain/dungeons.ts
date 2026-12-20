import type { Market } from '../market/api'
import type { Pricing } from '../market/pricing'
import { chests, items, loot, type Chest, type ChestDrop } from './data'
import { enabled, type Settings } from './settings'
import { boxMultiplier } from './pools'
import { mergeDrops } from './drops'
import {
  boost,
  clamp,
  earn,
  requirement,
  type Component,
  type Encounter,
  type Goal,
  type Outcome,
} from './strategy'

export function quality(base: number, plus: boolean, s: Settings) {
  const treasure = 1 + 0.01 * s.treasure
  const perks = s.bossLuck + s.catBox * boxMultiplier(s)
  const improve = (q: number) => Math.round(q * treasure + perks)
  const initial = Math.floor(base * (plus ? 1.05 : 1) + 1e-8)
  const shown = improve(initial)
  return s.doubleQuality ? improve(shown) : shown
}

export type Point = { profit: number; prob: number }
export type Distribution = Point[]
// Expected optimal wallet profit from independent chests. Integrate the upper
// tail of the best chest and, above the key cost, the second-best chest.
// Adding a new outcome X contributes E[max(0,X-T)] where the hurdle T is
// min(best, max(key cost, second best)) over the other chests.
export function alternatives(distributions: Distribution[], key: number) {
  const stops = distributions.flatMap((list, index) =>
    list.filter((x) => x.profit > 0).map((x) => ({ ...x, index })),
  )
  stops.sort((a, b) => a.profit - b.profit)
  const cdf = distributions.map((d) => d.reduce((a, b) => a + (b.profit <= 0 ? b.prob : 0), 0))
  const points = [...new Set([0, ...stops.map((x) => x.profit), ...(Number.isFinite(key) ? [key] : [])])].sort(
    (a, b) => a - b,
  )
  let baseline = 0,
    prefix = 0,
    previous = 0,
    position = 0
  const segments: { x: number; value: number; buy: number }[] = []
  let buy = 0,
    slope = 0
  for (const x of points) {
    baseline += slope * (x - previous)
    prefix += buy * (x - previous)
    while (position < stops.length && stops[position].profit <= x) {
      const o = stops[position++]
      cdf[o.index] += o.prob
    }
    let none = 1,
      one = 0
    for (const c of cdf) {
      const f = clamp(c)
      one = one * f + none * (1 - f)
      none *= f
    }
    buy = clamp(none + (x >= key ? one : 0))
    slope = 1 - none + (x >= key ? Math.max(0, 1 - none - one) : 0)
    segments.push({ x, value: prefix, buy })
    previous = x
  }
  function evaluate(profit: number) {
    if (profit <= 0) return { value: 0, buy: 0 }
    let lo = 0,
      hi = segments.length
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1
      if (segments[mid].x < profit) lo = mid
      else hi = mid
    }
    const a = segments[lo]
    return { value: a.value + (profit - a.x) * a.buy, buy: a.buy }
  }
  return { baseline, evaluate }
}

type Edge = { slot: number; weight: number; to: Node }
type Node = {
  quality: number
  mask: number
  mass: number
  raw: number
  edges: Edge[]
  weight: number
  value: number
  buy: number
  bad: number
  nextValue: number
  hit: number
  appearance: number
  nextBad: number
}
function node(q: number, mask: number, raw: number): Node {
  return {
    quality: q,
    mask,
    mass: 0,
    raw,
    edges: [],
    weight: 0,
    value: 0,
    buy: 0,
    bad: 0,
    nextValue: 0,
    hit: 0,
    appearance: 0,
    nextBad: 0,
  }
}
const contains = (mask: number, bit: number) => Math.floor(mask / bit) % 2 === 1
const isDye = (id: string) => id.startsWith('DYE_')
const isEssence = (id: string) => id.startsWith('ESSENCE_')
export function equipmentBonus(id: string, s: Settings, master: boolean) {
  const name = items[id].name
  const armor = /(Boots|Leggings|Chestplate|Helmet|Mask|Precursor Eye)$/.test(name)
  const weapon = /(Sword|Blade|Dagger|Claymore|Shortbow|Staff|Fury|Last Breath)$/.test(name)
  if (!(armor || weapon)) return 0
  // Expected star count: 10% + 2×5% + 3×3% + 4×2% + 5×1%. Master doubles each.
  return (
    s.gearBonus +
    (master ? 0.84 : 0.42) * s.starPrice +
    0.01 * s.rarityPremium +
    (armor ? 0.02 * s.enchantPremium : 0)
  )
}
function itemValue(row: ChestDrop, p: Pricing, s: Settings, master: boolean) {
  const [id, n] = row
  return p.sell(id, n) + equipmentBonus(id, s, master)
}

type Hurdle = ReturnType<typeof alternatives>
// A finite DAG indexed by remaining quality and the set of non-repeatable
// entries already drawn. Combine paths to the same state before evaluating it.
// Wither Essence repeats and Undead Essence consumes leftover points.
export function buildChest(
  c: Chest,
  q: number,
  discount: number,
  s: Settings,
  p: Pricing,
  hurdle?: Hurdle,
  master = false,
) {
  const draws = c.loot.filter((r) => r[4] > 0)
  const fixed = c.loot.filter((r) => r[3] === 0)
  const dye = fixed.find((r) => isDye(r[0]))
  const dyeRate = dye ? clamp(dye[5] * s.dye) : 0
  const dyeValue = dye ? p.sell(dye[0]) : 0
  const salvage = p.sell('ESSENCE_UNDEAD', s.salvageEssence * 0.1)
  const constant = fixed.filter((r) => r[5] === 1).reduce((a, r) => a + itemValue(r, p, s, master), salvage)
  const variants = fixed
    .filter((r) => r[5] < 1 && !isDye(r[0]))
    .map((r) => ({ price: itemValue(r, p, s, master), prob: r[5] }))
  if (variants.length === 0) variants.push({ price: 0, prob: 1 })
  const residual = p.sell('ESSENCE_UNDEAD')
  const each = draws.map((r) => itemValue(r, p, s, master) - r[2] * discount)
  const bits = draws.map((r, i) => (isEssence(r[0]) ? 0 : 2 ** i))
  const layers = Array.from({ length: q + 1 }, () => new Map<number, Node>())
  const root = node(q, 0, constant - c.price * discount)
  layers[q].set(0, root)
  root.mass = 1
  const graph: Node[] = [],
    outcomes: Distribution = []
  const frequencies = draws.map(() => 0)
  let dyeWin = 0,
    dyeBuy = 0,
    dyeBad = 0,
    noDyeWin = 0,
    noDyeBad = 0
  let residue = 0,
    pruned = 0
  for (let left = q; left >= 0; left--) {
    for (const n of layers[left].values()) {
      graph.push(n)
      if (n.mass > 1e-15) {
        for (let i = 0; i < draws.length; i++) {
          const r = draws[i]
          if (r[3] > left || (bits[i] && contains(n.mask, bits[i]))) continue
          const next = layers[left - r[3]]
          const mask = n.mask + bits[i]
          let child = next.get(mask)
          if (!child) {
            child = node(left - r[3], mask, n.raw + each[i])
            next.set(mask, child)
          }
          n.weight += r[4]
          n.edges.push({ slot: i, weight: r[4], to: child })
        }
      } else pruned += n.mass
      if (n.weight) {
        for (const e of n.edges) {
          const probability = (n.mass * e.weight) / n.weight
          e.to.mass += probability
          frequencies[e.slot] += probability
        }
      } else {
        residue += left * n.mass
        for (const v of variants) {
          const cash = n.raw + left * residual + v.price
          const prob = n.mass * v.prob
          outcomes.push({ profit: cash, prob: prob * (1 - dyeRate) })
          if (dyeRate) outcomes.push({ profit: cash + dyeValue, prob: prob * dyeRate })
          if (!hurdle) continue
          const plain = hurdle.evaluate(cash)
          const dyed = dye ? hurdle.evaluate(cash + dyeValue) : plain
          const bad = Number(cash <= 0),
            badDyed = Number(cash + dyeValue <= 0)
          noDyeWin += prob * plain.value
          noDyeBad += prob * bad
          dyeWin += prob * dyed.value
          dyeBuy += prob * dyed.buy
          dyeBad += prob * badDyed
          n.value += v.prob * ((1 - dyeRate) * plain.value + dyeRate * dyed.value)
          n.buy += v.prob * ((1 - dyeRate) * plain.buy + dyeRate * dyed.buy)
          n.bad += v.prob * ((1 - dyeRate) * bad + dyeRate * badDyed)
        }
      }
    }
  }
  const parts: Component[] = draws.map(([id, n], i) => ({
    id,
    count: frequencies[i] * n,
    net: each[i] * frequencies[i],
    chance: bits[i] ? frequencies[i] : undefined,
  }))
  parts.push({
    id: 'ESSENCE_UNDEAD',
    count: residue + s.salvageEssence * 0.1,
    net: residual * residue + salvage,
  })
  for (const row of fixed) {
    const freq = isDye(row[0]) ? dyeRate : row[5]
    parts.push({ id: row[0], count: freq * row[1], net: freq * itemValue(row, p, s, master), chance: freq })
  }
  graph.reverse()
  if (hurdle)
    for (const n of graph) {
      if (!n.weight) continue
      for (const e of n.edges) {
        const weight = e.weight / n.weight
        n.value += weight * e.to.value
        n.buy += weight * e.to.buy
        n.bad += weight * e.to.bad
      }
    }
  const feather = s.rollKismet ? p.buy('KISMET_FEATHER') : Infinity
  // Only reroll a nonpositive top chest, and only if its unconditional
  // incremental value is larger than the price of the irreversible reroll.
  function effective(value: number, bad: number, hit: number) {
    const retry = feather < value ? bad : 0
    const chance = clamp(hit * (1 + retry))
    return {
      cash: value + (retry > 0 ? retry * (value - feather) : 0),
      // A guaranteed purchase can sum to 0.9999999999999997 across the DAG.
      // Do not display a fictitious miss branch for round-off at the endpoint.
      chance: 1 - chance < 1e-12 ? 1 : chance,
      retry,
    }
  }
  const base = effective(root.value, root.bad, 0)
  function curve(id: string, need: number): Goal | undefined {
    if (!hurdle) return
    if (dye && id === dye[0]) {
      return {
        id,
        need,
        value: dyeValue,
        eval: (progress) => {
          const dp = progress >= 1 ? 1 : clamp(dyeRate * boost(progress))
          const offer = effective(
            dp * dyeWin + (1 - dp) * noDyeWin,
            dp * dyeBad + (1 - dp) * noDyeBad,
            dp * (s.claimOnly ? dyeBuy : 1),
          )
          return { chance: offer.chance, gain: offer.cash - base.cash, appearance: dp }
        },
      }
    }
    const slot = draws.findIndex((r) => r[0] === id)
    const first = root.edges.find((e) => e.slot === slot)?.to
    if (slot < 0 || !first) return
    // Once the target was drawn or becomes too expensive all remaining
    // transitions are identical to the unboosted graph. Reuse those subtrees.
    const qualityCost = draws[slot][3],
      bit = bits[slot]
    const affected = graph.filter((n) => n.quality >= qualityCost && !contains(n.mask, bit) && n.weight)
    const evaluate = (mult: number): Outcome & { appearance: number } => {
      for (const n of affected) {
        let val = 0,
          hit = 0,
          appearance = 0,
          bad = 0,
          total = 0
        for (const e of n.edges) {
          const picked = e.slot === slot,
            child = e.to
          const w = e.weight * (picked ? mult : 1)
          const same = picked || child.quality < qualityCost || child.weight === 0
          total += w
          val += w * (same ? child.value : child.nextValue)
          hit += w * (picked ? (s.claimOnly ? child.buy : 1) : same ? 0 : child.hit)
          appearance += w * (picked ? 1 : same ? 0 : child.appearance)
          bad += w * (same ? child.bad : child.nextBad)
        }
        n.nextValue = val / total
        n.hit = hit / total
        n.appearance = appearance / total
        n.nextBad = bad / total
      }
      const result = effective(root.nextValue, root.nextBad, root.hit)
      // All first-draw paths that can still hit the item end in a purchase
      // or a pass. Track appearance separately from the reset rule.
      return {
        chance: result.chance,
        gain: mult === 1 ? 0 : result.cash - base.cash,
        appearance: clamp(root.appearance),
      }
    }
    const guaranteed = effective(first.value, first.bad, s.claimOnly ? first.buy : 1)
    // Sample the continuous odds curve, keeping the guarantee discontinuity separate.
    const resolution = 20
    const samples = Array.from({ length: resolution + 1 }, (_, i) => evaluate(1 + (2 * i) / resolution))
    return {
      id,
      need,
      value: each[slot] - c.price * discount,
      eval: (progress) => {
        if (progress >= 1)
          return { chance: guaranteed.chance, gain: guaranteed.cash - base.cash, appearance: 1 }
        const scaled = progress * resolution
        const i = Math.min(resolution - 1, Math.floor(scaled)),
          mix = scaled - i
        const a = samples[i],
          b = samples[i + 1]
        return {
          chance: a.chance + (b.chance - a.chance) * mix,
          gain: a.gain + (b.gain - a.gain) * mix,
          appearance: a.appearance + (b.appearance - a.appearance) * mix,
        }
      },
    }
  }
  return {
    outcomes,
    parts,
    // Both repeatable Essence entries also have a guaranteed stack in
    // every chest. Use the fixed probability, never their expected count.
    drops: Object.fromEntries(mergeDrops(parts).map((part) => [part.id, clamp(part.chance ?? 0)])),
    curve,
    base,
    pruned,
    standalone: outcomes.reduce((sum, o) => sum + o.prob * Math.max(0, o.profit), 0),
  }
}

export function catacombs(floorName: string, s: Settings, p: Pricing, market: Market): Encounter[] {
  const floor = loot.floors[floorName]
  const score = s.score + (enabled(market, s.ezpz, 'EZPZ') ? 10 : 0)
  const plus = score >= 300
  const master = floorName.startsWith('M')
  const failedM7 = floorName === 'M7' && !s.completed && s.witherKing
  const available = failedM7
    ? 5
    : floorName === 'M7' && s.completed
      ? 6
      : plus
        ? 6
        : score >= 270 || floorName === 'F7'
          ? 5
          : score >= 230
            ? 4
            : 3
  const open = floor.chests.slice(0, available)
  const factor = (enabled(market, s.marauder, 'Marauder') ? 0.8 : 1) * (1 - s.extraDiscount / 100)
  const top = open[open.length - 1]
  const key = s.secondChest ? p.buy('DUNGEON_CHEST_KEY') : Infinity
  const details: Record<string, number> = { score, top: open.length - 1, discount: 1 - factor }
  if (!s.classMilestone || (!s.completed && !failedM7)) {
    return [
      {
        name: 'none',
        xp: 0,
        weight: 1,
        details: { score, top: -1, fee: 0, retry: 0 },
        goals: [],
        expenses: [],
        loot: s.extraLoot,
        cost: s.extraCost,
        parts: [],
        required: [],
      },
    ]
  }
  const qs = open.map((c, i) =>
    quality(floorName === 'M5' && i === 0 && s.m5Wood === 140 ? 140 : c.quality, plus, s),
  )
  const chestDrops: Record<string, number>[] = []
  const others = open.slice(0, -1).map((c, i) => {
    const data = buildChest(c, qs[i], factor, s, p, undefined, master)
    chestDrops.push(data.drops)
    details['net' + i] = data.standalone
    return data.outcomes
  })
  const hurdle = alternatives(others, key)
  const rolled = buildChest(top, qs[qs.length - 1], factor, s, p, hurdle, master)
  chestDrops.push(rolled.drops)
  const goals = Object.entries(floor.targets)
    .map(([id, need]) => rolled.curve(id, requirement(s, id, need)))
    .filter((t): t is Goal => !!t)
  const feather = rolled.base.retry ? rolled.base.retry * p.buy('KISMET_FEATHER') : 0
  const expenses = feather ? [{ id: 'KISMET_FEATHER', amount: feather, quantity: rolled.base.retry }] : []
  const xp = score >= 270 && s.completed ? earn(score * (plus ? 1 : 0.7), s) : 0
  const manualTargets: Record<string, number> = {}
  if (xp > 0) {
    for (const [id, need] of Object.entries(floor.manualTargets ?? {})) {
      if (!rolled.drops[id]) continue
      manualTargets[id] = requirement(s, id, need)
      if (s.meterTarget === id) {
        const pinned = rolled.curve(id, manualTargets[id])
        if (pinned) goals.push(pinned)
      }
    }
  }
  qs.forEach((value, i) => (details['q' + i] = value))
  Object.assign(details, {
    ['net' + (open.length - 1)]: rolled.standalone,
    quality: qs.at(-1),
    others: hurdle.baseline,
    retry: rolled.base.retry,
    fee: top.price * factor,
    pruned: rolled.pruned,
  })
  return [
    {
      name: chests[open.length - 1],
      xp,
      weight: 1,
      details,
      goals: xp > 0 ? goals : [],
      expenses,
      loot: hurdle.baseline + rolled.base.cash + feather + s.extraLoot,
      cost: s.extraCost + feather,
      parts: rolled.parts,
      chestDrops,
      manualTargets,
      required: [
        ...new Set(['DUNGEON_CHEST_KEY', 'KISMET_FEATHER', ...open.flatMap((c) => c.loot.map((r) => r[0]))]),
      ],
    },
  ]
}
