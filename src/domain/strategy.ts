import { switchPlan, sameAction, type Choice } from './switchCost'
import { repeatPolicy } from './repeatPolicy'
import { shaftPolicy, SHAFT_TIE } from './shaftPolicy'
import {
  ANANKE_XP,
  betterFeatherReturn,
  chooseFeathers,
  featherCashFloor,
  featherLimit,
  paybackGrid,
  featherTransitions,
  type Ananke,
} from './ananke'
import type { Settings, Global } from './settings'
import type { Kismet } from './kismet'

export type Outcome = { chance: number; gain: number; appearance?: number; kismet?: Kismet }
export type Goal = {
  id: string
  need: number
  value: number
  // XP fraction, 1 means guaranteed. For Catacombs, the second parameter
  // is V(after a hit) - V(after a miss) when pricing a possible second roll.
  eval: (progress: number, resetDelta?: number, allowKismet?: boolean) => Outcome
  approximate?: boolean
  dominatedPair?: boolean
}
export type Component = {
  id: string
  count: number
  net: number
  chance?: number
  approximate?: boolean
  pairChance?: number
}
export type Expense = { id: string; amount: number; quantity?: number }
export type Encounter = {
  name: string
  xp: number
  cost: number
  loot: number
  weight: number
  goals: Goal[]
  parts: Component[]
  // First roll of each available chest, before Kismet or a purchase decision.
  chestDrops?: Record<string, number>[]
  kismet?: Kismet
  anankePrice?: number
  allowAnankeLoss?: boolean
  manualTargets?: Record<string, number>
  expenses: Expense[]
  rolls?: number
  details?: Record<string, number>
  required?: string[]
  canSkip?: boolean
  disabled?: boolean
}
export type Ranked = {
  id: string
  need: number
  unit: number
  chance: number
  baseChance: number
  gain: number
  advantage: number
  guaranteed: number
  valuePerXP: number
  approximate: boolean
  ready: boolean
  remaining: number
  feathers?: number
}
export type Decision = {
  ananke?: Ananke
  kismet?: Kismet
  name: string
  open: boolean
  cash: number
  value: number
  progressValue: number
  selected?: Ranked
  ranking: Ranked[]
  loot: number
  wait: boolean
}
export type AverageBounds = { low: number; high: number; converged: boolean }
export type Plan = {
  average?: AverageBounds
  ananke?: Ananke
  phase: Phase
  decisions: Decision[]
  xpValue: number
  goal?: Ranked
  selected?: Ranked
  ranking: Ranked[]
  locked: boolean
  horizon: number
  xp: number
  expected: number
  switchCostPercent?: number
  switchAdjusted?: boolean
  grid: number
}
const EPS = 1e-5
export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n))
export const boost = (progress: number) => 1 + 2 * clamp(progress)
export const earn = (xp: number, s: Settings) => xp * (1 + s.pity / 100)
export const requirement = (s: Settings, id: string, base: number) => s.requirements[id] || base

// A realized target consumes the stored amount up to the requirement. The
// completion's new XP is then credited. A different drop never resets the meter.
export function nextXP(x: number, earned: number, need: number, hit: boolean) {
  return earned + (hit ? Math.max(0, x - need) : x)
}
const net = (e: Encounter) => e.loot - e.cost
const fullRate = (e: Encounter, t: Goal) => {
  const end = t.eval(1)
  if (!end.chance || !Number.isFinite(e.cost) || e.disabled || !e.weight) return 0
  // If a key would otherwise be skipped, claiming the guarantee must cover it.
  const fee = e.canSkip ? Math.min(0, net(e)) : 0
  return Math.max(0, (end.gain + fee) / end.chance / t.need)
}

function interpolate(array: Float64Array, idx: number) {
  const n = Math.floor(idx)
  return n >= array.length - 1 ? array[array.length - 1] : array[n] + (array[n + 1] - array[n]) * (idx - n)
}

// A cycle sets the XP scale and terminal valuation. In Experiments one
// feather can cross several thresholds at once. Auto still compares all
// items, even beyond the displayed endpoint. Pinning limits every trial.
export type Cycle = { id: string; need: number; rate: number; locked: boolean; featherNeed?: number }
function cycleFor(events: Encounter[], requested = ''): Cycle | undefined {
  let best: Cycle | undefined,
    payout = -Infinity
  for (const e of events) {
    if (e.disabled || !e.weight || !Number.isFinite(e.cost)) continue
    for (const t of e.goals) {
      const rate = fullRate(e, t)
      const locked = requested === t.id
      const gain = t.eval(1).gain
      if (best && best.locked !== locked && !locked) continue
      if (!best || (locked && !best.locked) || rate > best.rate || (rate === best.rate && gain > payout)) {
        best = { id: t.id, need: t.need, rate, locked }
        payout = gain
      }
    }
  }
  if (best && events[0]?.anankePrice !== undefined) {
    best.featherNeed = best.locked ? best.need : Math.max(...events[0].goals.map((t) => t.need))
  }
  return best
}
function meterScale(goal?: { need: number }) {
  return Math.max(1, Math.ceil(goal?.need ?? 1))
}
export function planningRange(events: Encounter[], requested = '') {
  return meterScale(cycleFor(events, requested))
}

// A mixed corpse action can redeem a guarantee on just one of its lanes.
function claims(p: Phase) {
  return p.kind === 'claim' || !!p.claims
}

// Bound the search even if waiting or skipping remains optimal everywhere.
// Include one more cycle and every eligible item's own guarantee.
function searchEnd(events: Encounter[], cycle: Cycle) {
  let end = 2 * cycle.need
  for (const e of events) {
    if (e.disabled || !e.weight || !Number.isFinite(e.cost)) continue
    for (const t of e.goals) if (!t.dominatedPair) end = Math.max(end, t.need)
  }
  return Math.min(1e12, Math.ceil(end))
}

function netOption(e: Encounter, value: number) {
  return e.canSkip ? Math.max(0, value) : value
}

// Store V(h,x) − x × rate. One shared target is chosen *before* weighting
// encounters. With a target fixed, each corpse can independently be opened
// or skipped. The sum of those maxima is the best of all 16 opening subsets.
export function continuation(
  events: Encounter[],
  x: number,
  horizon: number,
  rate: number,
  cycle = cycleFor(events),
  refine = false,
) {
  const available = events.filter((e) => !e.disabled && e.weight > 0 && Number.isFinite(e.cost))
  if (horizon <= 1 || !available.length)
    return { at: () => 0, step: 0, points: new Float64Array(), span: 0, rate: 0, cycle }
  const allWeight = events.reduce((sum, e) => sum + e.weight, 0) || 1
  let dx = Math.max(1, Math.min(...available.map((e) => e.xp)))
  const reach = horizon * Math.max(1, ...available.map((e) => e.xp))
  const price = events[0]?.anankePrice
  const featherNeed = cycle?.featherNeed ?? 0
  const canBuy = cycle && featherNeed > 0 && price !== undefined && Number.isFinite(price)
  // A failed pairing retains the entire topped-up balance, even above the goal.
  const ceiling = (canBuy ? Math.max(x, featherNeed + ANANKE_XP) : x) + reach
  const limit = events.length > 1 ? 8192 : 6144
  const eligible = (t: Goal) => (cycle?.locked ? cycle.id === t.id : !t.dominatedPair)
  const pairs = canBuy ? events[0].goals.filter(eligible) : undefined
  // The feather price can cap the terminal rate below the best guarantee
  // rate. Keep a fine grid on the main meter even when a dye costs more XP.
  const best = canBuy
    ? cycle.need + reach
    : Math.min(
        ceiling,
        ...available.flatMap((e) =>
          e.goals.filter((t) => rate > 0 && fullRate(e, t) === rate).map((t) => t.need + reach),
        ),
      )
  // Align save, top-up and redemption on one lattice when affordable.
  // Ananke can move directly between different targets' thresholds.
  let alignPairs = false
  const denseEnd = refine && cycle && !pairs ? Math.min(ceiling, 2 * cycle.need + reach) : ceiling
  if (cycle && events.length === 1 && (!events[0].kismet || refine) && Number.isInteger(dx)) {
    const steps = pairs ? [ANANKE_XP, ...pairs.map((t) => t.need)] : [cycle.need]
    if (steps.every(Number.isInteger)) {
      let spacing = dx
      for (let b of steps) while (b) [spacing, b] = [b, spacing % b]
      const extent = pairs && best < ceiling / 3 ? best : denseEnd
      if (extent / spacing <= (pairs || refine ? limit / 2 : 2048)) {
        dx = spacing
        alignPairs = !!pairs && dx > 1
      }
    }
  }
  // When the best claim is delayed, the value of the small carry after
  // spending a requirement determines the switch. Resolve both sides of
  // that transaction on a finer grid, keeping earned-XP steps aligned.
  if (refine && (!pairs || events[0].allowAnankeLoss)) {
    const subdivisions = Math.min(32, Math.floor((limit * dx) / (2 * denseEnd)))
    if (subdivisions > 1) dx = Math.max(1, dx / subdivisions)
  }
  // A missed match can retain up to one feather beyond a guarantee.
  const end = Math.min(ceiling, best + ANANKE_XP)
  const aligned =
    pairs && !events[0].allowAnankeLoss ? paybackGrid(pairs, events[0].xp, end, horizon) : undefined
  const sparseTail = denseEnd < ceiling
  const split = aligned
    ? end
    : sparseTail
      ? denseEnd
      : best < ceiling / 3 && (canBuy || ceiling / dx > limit)
        ? best
        : ceiling
  const nearStep = Math.max(dx, split / (split < ceiling ? limit / 2 : limit))
  const count = Math.ceil(split / nearStep)
  const step = sparseTail ? nearStep : Math.max(nearStep, (ceiling - split) / Math.max(1, limit - count))
  const grid = aligned ?? new Set<number>([0])
  grid.add(ceiling)
  if (!aligned)
    for (let i = 1; i < count; ++i) {
      grid.add(i * nearStep)
      // Keep the two sides of a price jump separate as it propagates
      // backwards through future saves, purchases and matches.
      if (alignPairs) grid.add(i * nearStep - 1)
    }
  // A distant dye or custom threshold must not coarsen the first cycles.
  if (sparseTail) {
    for (let n = split; n < ceiling; n += Math.max(step, n / 64)) grid.add(n)
  } else {
    for (let i = 0; i * step + split < ceiling; ++i) grid.add(split + i * step)
  }
  const requirements = new Set((pairs ?? available.flatMap((e) => e.goals)).map((t) => t.need))
  for (const need of requirements) {
    const max = pairs ? featherLimit(0, need) : 0
    for (let k = 0; k <= max; k++) {
      const threshold = need - k * ANANKE_XP
      if (threshold < 0 || threshold > ceiling || (aligned && threshold < end)) continue
      grid.add(threshold)
      grid.add(Math.max(0, threshold - 1))
    }
  }
  const points = Float64Array.from(grid).sort()
  const size = points.length
  function locate(value: number) {
    if (value <= 0) return 0
    if (value >= ceiling) return size - 1
    let lo = 0,
      hi = size - 1
    while (lo + 1 < hi) {
      const m = (lo + hi) >>> 1
      if (points[m] > value) hi = m
      else lo = m
    }
    // Round-off from adding fractional XP must not cross a price jump.
    if (aligned && value - points[lo] < 1e-7) return lo
    if (aligned && points[hi] - value < 1e-7) return hi
    return lo + (value - points[lo]) / (points[hi] - points[lo])
  }
  let prev = new Float64Array(size),
    next = new Float64Array(size)
  const group = new Map<string, number>()
  // A non-negative slot uniquely identifies a selectable item in every pool.
  const stages = available.map((e) => {
    const jumps = points.map((n) => locate(n + e.xp))
    const after = new Map<number, Float64Array>()
    const movements = (pairs ?? e.goals.filter(eligible)).map((t) => {
      if (!group.has(t.id)) group.set(t.id, group.size)
      const slot = group.get(t.id)!
      const ends = t.eval(1)
      const count = t.need > ceiling ? size : Math.round(locate(t.need))
      // The reroll cutoff depends on the turn-specific reset value.
      // Only fixed-odds choices can reuse a precomputed partial-XP table.
      const p = new Float64Array(e.kismet ? 0 : count),
        gain = new Float64Array(p.length)
      for (let j = 0; j < p.length; j++) {
        const chance = t.eval(points[j] / t.need)
        p[j] = chance.chance
        gain[j] = chance.gain - chance.chance * points[j] * rate
      }
      if (!after.has(t.need)) {
        const indices = new Float64Array(size - count)
        for (let i = count; i < size; ++i) indices[i - count] = locate(points[i] - t.need + e.xp)
        after.set(t.need, indices)
      }
      return {
        slot,
        count,
        p,
        gain,
        hit: after.get(t.need)!,
        dungeon: e.kismet ? { goal: t, rejectedAt: new Float64Array(count).fill(-Infinity) } : undefined,
        full: ends.gain - ends.chance * t.need * rate,
        prob: ends.chance,
      }
    })
    return { e, jumps, movements, base: net(e) + e.xp * rate, weight: e.weight / allWeight, reset: 0 }
  })
  const purchases = pairs ? featherTransitions(points, locate, events[0], pairs, rate) : undefined
  const combined = new Float64Array(group.size)
  let span = 0
  for (let turn = 1; turn < horizon; turn++) {
    for (const stage of stages) stage.reset = interpolate(prev, stage.jumps[0])
    let low = Infinity,
      high = -Infinity
    for (let i = 0; i < size; i++) {
      combined.fill(0)
      let off = prev[i]
      for (const stage of stages) {
        const miss = interpolate(prev, stage.jumps[i])
        const base = stage.base + miss - prev[i]
        const save = netOption(stage.e, base)
        off += stage.weight * save
        for (const m of stage.movements) {
          const offset = i - m.count
          let option: number
          if (m.dungeon && offset < 0) {
            // Only a partial meter can miss and leave XP at stake on a reroll.
            const { goal, rejectedAt } = m.dungeon
            const delta = stage.reset - miss - points[i] * rate
            // Each reroll policy earns cash + P(hit) × delta.
            // Their maximum is nondecreasing. If even a smaller XP cost
            // loses to saving, skip all larger costs at this same XP.
            if (delta <= rejectedAt[i]) continue
            const progress = points[i] / goal.need
            const result = goal.eval(progress, delta)
            option = result.gain + result.chance * delta
            if (option <= 0) {
              if (rejectedAt[i] === -Infinity && delta < 0) {
                const probe = goal.eval(progress, delta / 2)
                if (probe.gain + (probe.chance * delta) / 2 <= 0) {
                  rejectedAt[i] = delta / 2
                  continue
                }
              }
              rejectedAt[i] = delta
              continue
            }
          } else
            option =
              offset < 0
                ? m.gain[i] + m.p[i] * (stage.reset - miss)
                : m.full + m.prob * (interpolate(prev, m.hit[offset]) - miss)
          combined[m.slot] += stage.weight * (netOption(stage.e, base + option) - save)
        }
      }
      let bonus = 0
      for (let k = 0; k < combined.length; ++k) if (combined[k] > bonus) bonus = combined[k]
      if (purchases) {
        const bank = interpolate(prev, stages[0].jumps[i])
        for (const move of purchases[i]) {
          const miss = interpolate(prev, move.miss)
          const value = move.reward + (miss - bank) + move.chance * (interpolate(prev, move.hit) - miss)
          if (value > bonus) bonus = value
        }
      }
      next[i] = off + bonus
      low = Math.min(low, next[i])
      high = Math.max(high, next[i])
    }
    span = Math.max(span, high - low)
    const tmp = prev
    prev = next
    next = tmp
  }
  return {
    at: (value: number) => interpolate(prev, locate(value)) + rate * value,
    step,
    points,
    rate,
    span,
    cycle,
  }
}
type Future = {
  at: (xp: number) => number
  step: number
  points: Float64Array
  span: number
  rate: number
  cycle?: Cycle
  average?: AverageBounds
  overrides?: Phase[]
  switchCostPercent?: number
  guide?: Guide
}
export function policy(
  events: Encounter[],
  xp: number,
  g: Pick<Global, 'objective'>,
  horizon = 32,
  requested = '',
  switchCostPercent = 0,
): { turns: number; xpValue: number; v: Future; coverage: number } {
  const shaft = events[0]?.details?.fairy !== undefined && g.objective === 'long'
  const turns = shaft ? 0 : g.objective === 'long' ? horizon : 1
  const cycle = cycleFor(events, requested)
  // Remaining XP cannot be worth more per point than buying it. Otherwise
  // cheap feathers would create profit simply by stockpiling unused XP.
  const price = events[0]?.anankePrice ?? Infinity
  const xpValue = turns > 1 ? Math.min(cycle?.rate ?? 0, price / ANANKE_XP) : 0
  function build(balance: number, refine: boolean): Future {
    if (shaft) {
      const values = shaftPolicy(events, cycle?.locked ? cycle.id : undefined, refine ? cycle?.need : undefined)
      return { ...values, rate: 0, span: 0, cycle }
    }
    if (turns === 0 && events.length === 1) {
      const e = events[0]
      if (cycle) return { ...repeatPolicy(e, cycle, balance, refine), cycle, rate: 0, span: 0 }
      // With no eligible meter target each attempt earns the ordinary loot.
      const value = net(e)
      if (Number.isFinite(value))
        return { ...continuation(events, balance, 1, 0), average: { low: value, high: value, converged: true } }
    }
    return continuation(events, balance, turns, xpValue, cycle, refine)
  }
  // Compile the overflow only for a delayed guarantee. The chart, live
  // ranking and any later cursor moves all use the same continuation.
  let coverage = meterScale(cycle)
  const auto = turns !== 1 && cycle && !cycle.locked && cycle.rate > 0
  let v = build(auto ? coverage : Math.max(coverage, xp), false)
  if (auto && !claims(evaluator(events, v).evaluate(coverage))) {
    coverage = searchEnd(events, cycle)
    v = build(Math.max(coverage, xp), true)
  } else if (auto && !shaft && xp > coverage) {
    v = build(xp, false)
  }
  if (cycle && switchCostPercent > 0) {
    const raw = sampleGuide(events, turns, v)
    v.switchCostPercent = switchCostPercent
    if (raw.phases.length > 2) {
      const targets = cycle.locked
        ? [cycle.id]
        : [
            ...new Set(
              events
                .filter((e) => !e.disabled && e.weight && Number.isFinite(e.cost))
                .flatMap((e) => e.goals.filter((t) => t.value > 0 && !t.dominatedPair).map((t) => t.id)),
            ),
          ]
      v.overrides = switchPlan(raw, switchCostPercent, evaluator(events, v, true).quote, targets)
    }
    v.guide = v.overrides?.length ? sampleGuide(events, turns, v) : raw
  }
  return { turns, xpValue, v, coverage }
}
export type Phase = {
  from: number
  to: number
  // Original inclusive bounds when a neighboring range was absorbed.
  sourceFrom?: number
  sourceTo?: number
  claimAt?: number
  kind: 'skip' | 'save' | 'target' | 'claim' | 'hold' | 'missing'
  id?: string
  // Different choices after observing a corpse. Empty entries bank XP or skip.
  byType?: string[]
  claims?: number
  // Bit i means this action applies to encounter i.
  open: number
  eligible: number
  missing: number
  feathers?: number
  kismet?: boolean
  // Numeric cutoffs vary within a phase. Only a change in the decision
  // splits it, and the guide records samples at the two inclusive ends.
  cutoff?: number
  endCutoff?: number
  variedCutoff?: boolean
}
export type Guide = { scale: number; limit: number; grid: number; phases: Phase[] }

type Scored = Pick<Ranked, 'id' | 'advantage' | 'valuePerXP' | 'guaranteed'>
const order = (a: Scored, b: Scored) =>
  Math.abs(a.advantage - b.advantage) > EPS
    ? b.advantage - a.advantage
    : b.valuePerXP - a.valuePerXP || b.guaranteed - a.guaranteed || a.id.localeCompare(b.id)

// Share exactly the same scoring pass between ranking and live XP.
// In a multi-pool activity, a target only boosts the pools that contain it.
// An ineligible opening still earns XP, with no chance to consume the bank.
function evaluator(events: Encounter[], v: Future, quoting = false) {
  const { cycle } = v
  const tolerance = events[0]?.details?.fairy !== undefined && v.average ? SHAFT_TIE : EPS
  const adaptive = events[0]?.details?.sharedTarget === 0
  const total = events.reduce((n, e) => n + e.weight, 0) || 1
  const catalog = new Map<
    string,
    { id: string; need: number; unit: number; valuePerXP: number; guaranteed: number; approximate: boolean }
  >()
  const stages = events.map((e, i) => {
    const active = !e.disabled && e.weight > 0 && Number.isFinite(e.cost)
    const choices = e.goals.map((t) => {
      const full = t.eval(1)
      const rate = fullRate(e, t)
      const item = catalog.get(t.id)
      if (!item || rate > item.valuePerXP || (rate === item.valuePerXP && full.gain > item.guaranteed)) {
        catalog.set(t.id, {
          id: t.id,
          need: t.need,
          unit: t.value,
          valuePerXP: rate,
          guaranteed: full.gain,
          approximate: !!t.approximate,
        })
      }
      return {
        t,
        rate,
        full,
        kismet: full.kismet,
        baseChance: t.eval(0).chance,
        score: 0,
        gain: 0,
        chance: 0,
        slot: -1,
      }
    })
    return {
      e,
      choices,
      trials:
        e.anankePrice === undefined
          ? choices
          : choices.filter(({ t }) => (cycle?.locked ? cycle.id === t.id : !t.dominatedPair)),
      bit: 1 << i,
      active,
      weight: active ? e.weight / total : 0,
      base: 0,
      cash: net(e),
      reset: v.at(e.xp),
    }
  })
  const all = [...catalog.values()].map((item) => ({
    ...item,
    advantage: 0,
    chance: 0,
    gain: 0,
    baseChance: 0,
    eligible: 0,
    open: 0,
  }))
  const slots = new Map(all.map((t, i) => [t.id, i]))
  for (const { choices } of stages) for (const m of choices) m.slot = slots.get(m.t.id)!
  const missing = stages.reduce(
    (mask, { e, bit }) => mask | (!e.disabled && !Number.isFinite(e.cost) ? bit : 0),
    0,
  )
  const goal = cycle ? all[slots.get(cycle.id)!] : undefined
  let chosen: (typeof all)[number] | undefined
  const selectedOffer = (stage: (typeof stages)[number]) => {
    const base = stage.e.kismet
    if (chosen) return stage.choices.find((m) => m.t.id === chosen?.id)?.kismet ?? base
    return base
  }
  function evaluateRoll(x: number, trial = false, purchaseFloor?: number, pick?: Choice): Phase {
    const prev = v.at(x)
    let off = 0
    for (const stage of stages) {
      // Subtract the starting bank first. Adding a large continuation to
      // cash before removing it can create a fictitious sub-cent XP gain.
      stage.base = stage.cash + (v.at(x + stage.e.xp) - prev)
      if (stage.active && (!stage.e.canSkip || stage.base >= -tolerance)) off |= stage.bit
    }
    for (const item of all) {
      item.advantage = item.chance = item.gain = item.baseChance = item.eligible = 0
      item.open = off
    }
    for (const stage of stages) {
      const { e, choices, weight, base, bit } = stage
      const miss = v.at(x + e.xp)
      const save = netOption(e, base)
      for (const m of trial ? stage.trials : choices) {
        const { t } = m
        if (quoting && !adaptive && pick && t.id !== pick.id) continue
        const ready = x >= t.need
        const hit = ready ? v.at(x - t.need + e.xp) : stage.reset
        const now = ready ? m.full : t.eval(x / t.need, hit - miss)
        m.kismet = now.kismet
        m.score = now.gain + now.chance * (hit - miss)
        m.gain = now.gain
        m.chance = now.chance
        const item = all[m.slot]
        if (!stage.active) continue
        item.eligible |= bit
        const value = base + m.score
        const open = !e.canSkip || value >= -tolerance
        if (open) item.open |= bit
        else item.open &= ~bit
        item.advantage += weight * (netOption(e, value) - save)
        item.baseChance += weight * m.baseChance
        if (open) item.chance += weight * m.chance
        // At fixed XP compare cash under each target's best opening set
        // to the optimal opening set with no target active.
        item.gain +=
          weight * (e.canSkip ? (open ? stage.cash + m.gain : 0) - (off & bit ? stage.cash : 0) : m.gain)
      }
    }
    chosen = undefined
    if (adaptive) {
      // The ranking above compares single presets. For visible bodies take
      // the maximum before weighting instead. A pin still allows banking.
      let open = off,
        eligible = 0,
        claims = 0
      const byType = stages.map(({ active, bit, base, choices }, i) => {
        if (!active) return ''
        let best: (typeof choices)[number] | undefined
        for (const m of choices) {
          if (cycle?.locked && m.t.id !== cycle.id) continue
          if (pick) {
            if (m.t.id === (pick.byType?.[i] ?? pick.id) && base + m.score >= -tolerance) best = m
            continue
          }
          if (m.score < -tolerance || base + m.score < -tolerance) continue
          if (m.score <= tolerance && !(m.gain > 0 || (x === 0 && m.t.id === goal?.id && goal.valuePerXP > 0)))
            continue
          if (
            !best ||
            m.score > best.score + tolerance ||
            (Math.abs(m.score - best.score) <= tolerance && m.gain > best.gain)
          )
            best = m
        }
        if (!best) return ''
        eligible |= bit
        open |= bit
        if (x >= best.t.need) claims |= bit
        return best.t.id
      })
      const id = byType.find(Boolean)
      if (id) {
        const preset = all[slots.get(id)!]
        if (byType.some((t) => t && t !== id) || (preset.eligible & open) !== eligible)
          return {
            from: x,
            to: x,
            kind: claims === eligible ? 'claim' : 'target',
            byType,
            claims,
            open,
            eligible,
            missing,
          } satisfies Phase
        chosen = preset
      }
    } else {
      for (const t of all) {
        if (cycle?.locked && t !== goal) continue
        if (pick && t.id !== pick.id) continue
        if (!(t.eligible & t.open)) continue
        if (purchaseFloor !== undefined) {
          if (x - ANANKE_XP >= t.need || t.gain <= purchaseFloor) continue
        } else if (
          !pick &&
          !(
            t.advantage > tolerance ||
            (t.advantage >= -tolerance &&
              t.guaranteed > 0 &&
              t.unit > 0 &&
              (x === 0 || x >= t.need || t.gain > 0))
          )
        )
          continue
        if (!chosen || order(t, chosen) < 0) chosen = t
      }
      // At zero XP selecting the goal gives no boost. Prefer the cycle
      // goal when it has a positive redemption value and ties saving XP.
      if (!pick && x === 0 && (!chosen || chosen.advantage <= tolerance))
        chosen =
          goal && goal.open & goal.eligible && goal.valuePerXP > 0 && goal.advantage >= -tolerance
            ? goal
            : undefined
    }
    const open = chosen?.open ?? off
    const eligible = chosen?.eligible ?? 0
    // A user-pinned collectible can have zero market value. Explain when
    // the guarantee is ready but none of its keys repays the opening cost.
    const hold =
      events[0]?.canSkip && cycle?.locked && goal && x >= goal.need && (!chosen || !(open & eligible))
    const kind = hold
      ? 'hold'
      : !open
        ? missing
          ? 'missing'
          : 'skip'
        : !chosen || !(open & eligible)
          ? 'save'
          : x >= chosen.need
            ? 'claim'
            : 'target'
    const offer = events[0]?.kismet ? selectedOffer(stages[0]) : undefined
    return {
      ...(offer && { kismet: offer.retry > 0 }),
      ...(offer && offer.retry > 0 && { cutoff: offer.threshold }),
      ...(offer?.targetRule !== undefined && { variedCutoff: true }),
      from: x,
      to: x,
      kind,
      id: hold ? goal?.id : kind === 'claim' || kind === 'target' ? chosen?.id : undefined,
      open,
      eligible,
      missing,
    } satisfies Phase
  }
  const experiment = events[0]
  const pairs = stages[0]?.trials.map(({ t }) => t)
  // Next action has no continuation, even if a long-term preference is saved.
  const payLater = experiment?.allowAnankeLoss && v.points.length > 0
  const preferCash = experiment?.anankePrice !== undefined && !payLater && v.points.length > 0
  function pickAt(x: number) {
    return v.overrides?.find((p) => x >= p.from && x < p.to + 1)
  }
  function decide(x: number, pick?: Choice) {
    if (experiment?.anankePrice === undefined || !cycle?.featherNeed || !Number.isFinite(experiment.cost))
      return { phase: evaluateRoll(x, false, undefined, pick), ananke: undefined, floor: 0 }
    // Evaluate the same optimized choice of target at every reachable XP.
    // The common run costs and V(x) cancel in the comparison.
    const floor = featherCashFloor(x, pairs, payLater)
    const price = experiment.anankePrice
    const required = (count: number) => (count ? floor + count * price : undefined)
    const ananke = chooseFeathers(
      x,
      pick && !pick.feathers ? 0 : cycle.featherNeed,
      price,
      (y, count) => {
        if (pick && count && count !== pick.feathers) return { active: false, cash: 0, value: 0 }
        const minimum = required(count)
        if (
          minimum !== undefined &&
          !payLater &&
          !pairs.some((t) => y - ANANKE_XP < t.need && t.eval(y / t.need).gain > minimum)
        ) {
          return { active: false, cash: 0, value: 0 }
        }
        // A paid choice is always compared with the best no-purchase
        // option, even when the plan fixes a particular dose and target.
        evaluateRoll(y, true, minimum, !count && pick?.feathers ? undefined : pick)
        return {
          active: !!chosen,
          cash: chosen?.gain ?? 0,
          value: (chosen?.advantage ?? 0) + v.at(y + experiment.xp),
        }
      },
      preferCash,
    )
    // Restore the chosen offer in the shared ranking buffers. The phase
    // boundaries refer to XP before using any recommended feathers.
    const phase: Phase = {
      ...evaluateRoll(ananke.rollXP, false, required(ananke.count), pick),
      from: x,
      to: x,
      feathers: ananke.count,
    }
    return { phase, ananke, floor }
  }
  // Score a candidate with the same cash, XP continuation and encounter
  // weights as rank(), without building every item row at each sample.
  function quote(x: number, pick: Choice) {
    const { phase, ananke } = decide(x, pick)
    let profit = 0
    for (const [i, stage] of stages.entries()) {
      if (!(phase.open & stage.bit)) continue
      const id = phase.byType?.[i] ?? chosen?.id
      const score = id ? stage.choices.find((m) => m.t.id === id)?.score : 0
      profit += stage.weight * (stage.base + (score ?? 0))
    }
    if (ananke?.count) profit += v.at(ananke.rollXP) - v.at(x) - ananke.cost
    return { phase, profit }
  }
  function evaluate(x: number) {
    return decide(x, pickAt(x)).phase
  }
  function rank(x: number) {
    const pick = pickAt(x)
    // The breakdown still needs the best paid offer when switching
    // costs make the recommended plan skip that purchase.
    const alternative =
      pick && !pick.feathers && experiment?.anankePrice !== undefined
        ? decide(x).ananke?.alternative
        : undefined
    const { phase, ananke, floor } = decide(x, pick)
    if (ananke && alternative) ananke.alternative = alternative
    const rollXP = ananke?.rollXP ?? x
    const cost = ananke?.cost ?? 0
    const benefit = ananke?.count ? v.at(rollXP + experiment.xp) - v.at(x + experiment.xp) - cost : 0
    const decisions = stages.map((stage, i): Decision => {
      const { e, bit, cash: base, base: value, choices } = stage
      const ranking = choices
        .map(({ t, rate, full, baseChance, score, gain, chance }): Ranked => {
          let y = rollXP,
            count = ananke?.count
          let cashGain = gain - cost,
            advantage = score + benefit
          // The winning purchase only applies to the selected pair. Every
          // other row gets its own choice of dose against the same no-buy baseline.
          if (ananke && t.id !== chosen?.id) {
            const price = ananke.price
            const limit = Number.isFinite(price) ? featherLimit(x, t.need) : 0
            const baseline = v.at(x + e.xp)
            const minimum = cycle?.locked && t.id !== cycle.id ? featherCashFloor(x, [t], payLater) : floor
            advantage = -Infinity
            for (let k = 0; k <= limit; k++) {
              const roll = x + k * ANANKE_XP
              const trial = t.eval(roll / t.need)
              const miss = v.at(roll + e.xp)
              const hit = v.at(nextXP(roll, e.xp, t.need, true))
              const cash = trial.gain - (k ? k * price : 0)
              if (k && cash <= minimum) continue
              const value = cash + (miss - baseline) + trial.chance * (hit - miss)
              if (betterFeatherReturn(value - advantage, cash - cashGain, preferCash)) {
                advantage = value
                cashGain = cash
                chance = trial.chance
                count = k
                y = roll
              }
            }
          }
          return {
            id: t.id,
            need: t.need,
            unit: t.value,
            chance,
            baseChance,
            gain: cashGain,
            guaranteed: full.gain,
            valuePerXP: rate,
            approximate: !!t.approximate,
            ready: y >= t.need,
            remaining: Math.max(0, t.need - y),
            advantage,
            ...(count !== undefined && { feathers: count }),
          }
        })
        .sort(order)
      const selected = ranking.find((r) => r.id === (phase.byType?.[i] ?? chosen?.id))
      // Unselected dungeon cash already includes profitable rerolls.
      // A selected target's gain is measured against that same baseline.
      const cash = base + (selected?.gain ?? 0)
      const baseline = ananke?.count ? base + v.at(x + e.xp) - v.at(x) : value
      const projected = baseline + (selected?.advantage ?? 0)
      return {
        name: e.name,
        ...(ananke && { ananke }),
        ...(e.kismet && { kismet: selectedOffer(stage) }),
        ranking,
        cash,
        loot: e.loot + (selected?.gain ?? 0) + cost,
        open: !!(phase.open & bit),
        value: projected,
        progressValue: Number.isFinite(projected) ? projected - cash : 0,
        selected,
        wait: !selected,
      }
    })
    const ranking: Ranked[] =
      events.length === 1
        ? decisions[0].ranking
        : all
            .filter((item) => item.eligible)
            .map(
              ({
                id,
                need,
                unit,
                valuePerXP,
                guaranteed,
                approximate,
                advantage,
                chance,
                baseChance,
                gain,
              }) => ({
                id,
                need,
                unit,
                valuePerXP,
                guaranteed,
                approximate,
                advantage,
                chance,
                baseChance,
                gain,
                ready: x >= need,
                remaining: Math.max(0, need - x),
              }),
            )
            .sort(order)
    const expected = decisions.reduce((sum, d, i) => sum + (d.open ? stages[i].weight * d.cash : 0), 0)
    return {
      phase,
      ...(pick && { switchAdjusted: true }),
      ...(ananke && { ananke }),
      decisions,
      expected,
      ranking,
      selected: ranking.find((t) => t.id === chosen?.id),
      goal: ranking.find((t) => t.id === goal?.id),
    }
  }
  return { rank, evaluate, quote }
}

// Average over all encounters, just like plan.expected. Skipped types add
// no XP and still count when weighting the frequency of each type.
export function encounterXP(events: Pick<Encounter, 'weight' | 'xp'>[], plan: Pick<Plan, 'decisions'>) {
  const total = events.reduce((n, e) => n + e.weight, 0)
  return total ? events.reduce((n, e, i) => n + (plan.decisions[i].open ? e.weight * e.xp : 0), 0) / total : 0
}

export function optimize(
  events: Encounter[],
  xp: number,
  g: Global,
  horizon = 32,
  compiled = policy(events, xp, g, horizon),
): Plan {
  const { turns, xpValue, v } = compiled
  return {
    ...evaluator(events, v).rank(xp),
    ...(v.switchCostPercent && { switchCostPercent: v.switchCostPercent }),
    ...(v.average && { average: v.average }),
    locked: !!v.cycle?.locked,
    xpValue,
    xp,
    horizon: turns,
    grid: v.step,
  }
}
export function independent(
  id: string,
  need: number,
  base: number,
  value: number,
  quantity = 1,
  match = 1,
  singlePair = false,
  keepOverflow = false,
): Goal {
  const unit = value * quantity
  return {
    id,
    need,
    value: unit,
    eval: (p) => {
      // Drop amounts can exceed one set with Magic Find (e.g. 110%).
      const boosted = p >= 1 ? Math.max(1, base * (keepOverflow ? boost(1) : 1)) : base * boost(p)
      const copies = singlePair ? clamp(boosted) : boosted
      return { chance: clamp(copies) * match, gain: (copies - base) * unit * match }
    },
  }
}

// The scale marks 100%. Auto can continue to the first preferred guarantee
// at or above that mark. Actual balances remain independent of the chart.
export function forecast(events: Encounter[], plan: Plan, future?: Future): Guide {
  const v =
    future ??
    policy(
      events,
      Math.max(meterScale(plan.goal), plan.xp),
      { objective: plan.horizon === 1 ? 'next' : 'long' },
      plan.horizon,
      plan.locked ? plan.goal?.id : '',
      plan.switchCostPercent,
    ).v
  return v.guide ?? sampleGuide(events, plan.horizon, v)
}

function sampleGuide(events: Encounter[], horizon: number, v: Future): Guide {
  const { evaluate } = evaluator(events, v)
  const cycle = v.cycle
  const scale = meterScale(cycle)
  const limit =
    cycle && !cycle.locked && cycle.rate > 0 && !claims(evaluate(scale)) ? searchEnd(events, cycle) : scale
  const probes = new Set<number>([0, 1, scale - 1, scale, limit])
  const add = (n: number) => {
    if (n >= 0 && n <= limit) {
      probes.add(Math.floor(n))
      probes.add(Math.ceil(n))
    }
  }
  for (const p of v.overrides ?? []) {
    add(p.from - 1)
    add(p.from)
    add(p.to)
    add(p.to + 1)
  }
  for (let i = 1; i < 1024; i++) add((scale * i) / 1024)
  // Keep the original sampling density through 100%. Check the immediate
  // overfill one XP at a time, then widen the search for remote guarantees.
  for (let x = scale + 1; x < limit; x += Math.max(1, Math.floor((x - scale) / 256))) add(x)
  const offsets = new Set<number>()
  for (const e of events) {
    if (e.disabled || !Number.isFinite(e.cost)) continue
    offsets.add(e.xp)
    if (e.canSkip) offsets.add(0)
    for (const t of e.goals) {
      if ((cycle?.locked && t.id !== cycle.id) || t.need > limit) continue
      add(t.need - 1)
      add(t.need)
      add(t.need + 1)
      for (let turn = 1; turn <= horizon; turn++) add(t.need - turn * e.xp)
      const end = t.eval(1)
      if (end.chance && end.gain + end.chance * (v.span - t.need * v.rate) >= -EPS) offsets.add(e.xp - t.need)
    }
  }
  for (const offset of offsets) {
    for (const vertex of v.points) {
      const x = vertex - offset
      if (x > limit) break
      add(x)
    }
  }
  if (Number.isFinite(events[0]?.anankePrice)) {
    const e = events[0]
    const needs = new Set(e.goals.filter((t) => !cycle?.locked || t.id === cycle.id).map((t) => t.need))
    for (const need of needs) {
      for (let k = 1; k <= featherLimit(0, cycle?.featherNeed ?? limit); k++) {
        const at = need - k * ANANKE_XP
        if (at < 0) break
        add(at - 1)
        add(at)
        add(at + 1)
        for (let turn = 1; turn <= horizon; turn++) add(at - turn * e.xp)
      }
    }
  }
  const phases: Phase[] = [evaluate(0)]
  function advance(next: Phase) {
    const last = phases.at(-1)!
    if (last.to >= scale && claims(last)) return
    if (sameAction(last, next)) {
      last.to = next.to
      if (next.kismet) last.endCutoff = next.cutoff
      if (next.variedCutoff) last.variedCutoff = true
    } else if (next.from - last.to <= 1) phases.push(next)
    else {
      advance(evaluate(Math.floor((last.to + next.from) / 2)))
      advance(next)
    }
  }
  let base: Phase | undefined
  for (const x of [...probes].sort((a, b) => a - b)) {
    if (x === 0) continue
    advance(evaluate(x))
    if (x === scale && limit > scale) base = { ...phases.at(-1)! }
    if (x >= scale && claims(phases.at(-1)!)) break
  }
  // A non-paying meter may have no claim at all. Never invent one or
  // stretch the chart to an unrelated expensive item in that case.
  if (base && !claims(phases.at(-1)!)) {
    while (phases.at(-1)!.from > scale) phases.pop()
    phases[phases.length - 1] = base
  }
  return { scale, limit: phases.at(-1)!.to, grid: v.step, phases }
}
