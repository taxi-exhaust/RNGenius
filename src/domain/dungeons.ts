import type { Market } from '../market/api'
import type { Pricing } from '../market/pricing'
import { chests, items, loot, type Chest, type ChestDrop } from './data'
import { enabled, type Settings } from './settings'
import { boxMultiplier } from './pools'
import { mergeDrops } from './drops'
import { distribution, kismetPolicy, type Offer, type Roll } from './kismet'
import { boost, clamp, earn, requirement, type Component, type Encounter, type Goal } from './strategy'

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
  // Convert the marginal value of a reroll to a cutoff for the chest
  // profit shown in game. Above the last other offer the slope is one.
  function inverse(value: number) {
    if (value <= 0) return 0
    let lo = 0,
      hi = segments.length
    while (lo + 1 < hi) {
      const mid = (lo + hi) >>> 1
      if (segments[mid].value < value) lo = mid
      else hi = mid
    }
    const a = segments[lo]
    return a.x + (value - a.value) / a.buy
  }
  return { baseline, evaluate, inverse }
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
  offset: number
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
    offset: 0,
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
  const terminals: Node[] = []
  const offers: Offer[] = []
  let dyeWin = 0,
    dyeBuy = 0,
    noDyeWin = 0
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
        const index = terminals.length
        if (hurdle) terminals.push(n)
        residue += left * n.mass
        for (const v of variants) {
          const cash = n.raw + left * residual + v.price
          const prob = n.mass * v.prob
          outcomes.push({ profit: cash, prob: prob * (1 - dyeRate) })
          if (dyeRate) outcomes.push({ profit: cash + dyeValue, prob: prob * dyeRate })
          if (!hurdle) continue
          const plain = hurdle.evaluate(cash)
          const dyed = dye ? hurdle.evaluate(cash + dyeValue) : plain
          offers.push({
            index,
            profit: cash,
            ...plain,
            variant: v.prob,
            probability: v.prob * (1 - dyeRate),
            dyed: false,
          })
          if (dye)
            offers.push({
              index,
              profit: cash + dyeValue,
              ...dyed,
              variant: v.prob,
              probability: v.prob * dyeRate,
              dyed: true,
            })
          noDyeWin += prob * plain.value
          dyeWin += prob * dyed.value
          dyeBuy += prob * dyed.buy
          n.value += v.prob * ((1 - dyeRate) * plain.value + dyeRate * dyed.value)
          n.buy += v.prob * ((1 - dyeRate) * plain.buy + dyeRate * dyed.buy)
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
  // Process all partial-meter samples in parallel, reusing one scratch
  // vector per graph node instead of walking the graph 21 times per item.
  const resolution = 20
  // The extra lane starts at the forced first draw. At full XP the
  // remaining loot still varies and can be worth rerolling.
  const guarantee = resolution + 1
  const size = guarantee + 1
  const weights = new Float64Array(hurdle ? graph.length * size : 0)
  graph.forEach((n, i) => (n.offset = i * size))
  const price = hurdle ? p.buy('KISMET_FEATHER') : Infinity
  offers.sort((a, b) => a.profit - b.profit)
  const decide = kismetPolicy(price, hurdle?.inverse ?? ((x) => x), s.claimOnly)
  const ordinary = offers.filter((o) => o.probability > 0)
  const natural = Float64Array.from(terminals, (n) => n.mass)
  const base = decide({
    value: noDyeWin * (1 - dyeRate) + dyeWin * dyeRate,
    hit: 0,
    appearance: 0,
    misses: distribution(ordinary, natural),
  })
  type Result = ReturnType<typeof decide>
  function outcome(result: Result) {
    return {
      chance: result.chance,
      gain: result.cash - base.cash,
      appearance: result.appearance,
      kismet: result.kismet,
    }
  }
  function curve(id: string, need: number): Goal | undefined {
    if (!hurdle) return
    if (dye && id === dye[0]) {
      // A guaranteed dye still leaves all other loot random. Construct
      // conditional distributions directly even at a zero natural dye rate.
      const variantsFor = (dyed: boolean) =>
        offers
          .filter((o) => o.dyed === dyed)
          .map((o) => ({
            ...o,
            probability: o.variant,
          }))
      const plain = variantsFor(false)
      const colored = variantsFor(true)
      const empty = new Float64Array(natural.length)
      const none: Roll = {
        value: noDyeWin,
        hit: 0,
        appearance: 0,
        misses: distribution(plain, natural),
        targets: distribution(colored, empty, true),
      }
      const all: Roll = {
        value: dyeWin,
        hit: s.claimOnly ? dyeBuy : 1,
        appearance: 1,
        misses: distribution(plain, empty),
        targets: distribution(colored, natural, true),
      }
      return {
        id,
        need,
        value: dyeValue,
        eval: (progress, delta, allowKismet) => {
          const prob = progress >= 1 ? 1 : clamp(dyeRate * boost(progress))
          return outcome(decide(none, all, prob, delta, allowKismet))
        },
      }
    }
    const slot = draws.findIndex((r) => r[0] === id)
    const first = root.edges.find((e) => e.slot === slot)
    if (slot < 0 || !first || !bits[slot]) return
    const hasTarget = terminals.map((n) => contains(n.mask, bits[slot]))
    const targets = ordinary.filter((o) => hasTarget[o.index])
    const misses = ordinary.filter((o) => !hasTarget[o.index])
    // Continue through every child after a target. Its complete terminal
    // profit and purchase probability determine whether to keep that roll.
    const extra = Float64Array.from({ length: size }, (_, j) => (2 * first.weight * j) / resolution)
    weights.fill(0)
    weights.fill(1, root.offset, root.offset + guarantee)
    weights[first.to.offset + guarantee] = 1
    for (const n of graph) {
      if (!n.weight) continue
      const eligible = n.quality >= draws[slot][3] && !contains(n.mask, bits[slot])
      if (eligible) {
        for (let j = 0; j < guarantee; j++) weights[n.offset + j] /= n.weight + extra[j]
      } else {
        for (let j = 0; j < size; j++) weights[n.offset + j] /= n.weight
      }
      for (const e of n.edges) {
        if (e.slot === slot) {
          for (let j = 0; j < guarantee; j++)
            weights[e.to.offset + j] += weights[n.offset + j] * (e.weight + extra[j])
        } else {
          for (let j = 0; j < size; j++) weights[e.to.offset + j] += weights[n.offset + j] * e.weight
        }
      }
    }
    const samples = Array.from({ length: size }, (_, j): Roll => {
      const mass = new Float64Array(terminals.length)
      let value = 0,
        hit = 0,
        appearance = 0
      for (let i = 0; i < terminals.length; i++) {
        const n = terminals[i]
        mass[i] = weights[n.offset + j]
        value += mass[i] * n.value
        if (hasTarget[i]) {
          hit += mass[i] * (s.claimOnly ? n.buy : 1)
          appearance += mass[i]
        }
      }
      return {
        value,
        hit,
        appearance: j === guarantee ? 1 : appearance,
        ...(j !== guarantee && { misses: distribution(misses, mass) }),
        targets: distribution(targets, mass, true),
      }
    })
    const full = samples[guarantee]
    // When every guaranteed offer has the same reset probability, a
    // reroll cannot change the continuation and the cash comparison suffices.
    const fixed = !s.claimOnly || targets[0]?.buy === targets.at(-1)?.buy ? outcome(decide(full)) : undefined
    return {
      id,
      need,
      value: each[slot] - c.price * discount,
      eval: (progress, delta, allowKismet = true) => {
        if (progress >= 1) {
          if (allowKismet && fixed) return fixed
          return outcome(decide(full, full, 0, delta, allowKismet))
        }
        const scaled = progress * resolution
        const i = Math.min(resolution - 1, Math.floor(scaled))
        return outcome(decide(samples[i], samples[i + 1], scaled - i, delta, allowKismet))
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
        details: { score, top: -1, fee: 0 },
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
  const feather = rolled.base.kismet.retry ? rolled.base.kismet.retry * p.buy('KISMET_FEATHER') : 0
  const expenses = feather
    ? [{ id: 'KISMET_FEATHER', amount: feather, quantity: rolled.base.kismet.retry }]
    : []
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
      kismet: rolled.base.kismet,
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
