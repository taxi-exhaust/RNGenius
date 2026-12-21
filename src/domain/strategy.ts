import { ANANKE_XP, chooseFeathers, featherLimit, featherTransitions, type Ananke } from './ananke'
import type { Settings, Global } from './settings'
import { withoutKismet, type Kismet } from './kismet'
import { redistributeIntervals } from './intervals'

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
export type Plan = {
  inherited?: boolean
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
type Cycle = { id: string; need: number; rate: number; locked: boolean; featherNeed?: number }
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
export function planningRange(events: Encounter[], requested = '') {
  return Math.max(1, Math.ceil(cycleFor(events, requested)?.need ?? 1))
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
) {
  const available = events.filter((e) => !e.disabled && e.weight > 0 && Number.isFinite(e.cost))
  if (horizon <= 1 || !available.length)
    return { at: () => 0, step: 0, points: new Float64Array(), span: 0, rate: 0, cycle }
  const allWeight = events.reduce((sum, e) => sum + e.weight, 0) || 1
  const dx = Math.max(1, Math.min(...available.map((e) => e.xp)))
  const reach = horizon * Math.max(1, ...available.map((e) => e.xp))
  const price = events[0]?.anankePrice
  const featherNeed = cycle?.featherNeed ?? 0
  const canBuy = cycle && featherNeed > 0 && price !== undefined && Number.isFinite(price)
  // A failed pairing retains the entire topped-up balance, even above the goal.
  const ceiling = (canBuy ? Math.max(x, featherNeed + ANANKE_XP) : x) + reach
  const limit = events.length > 1 ? 8192 : 6144
  const best = Math.min(
    ceiling,
    ...available.flatMap((e) =>
      e.goals.filter((t) => rate > 0 && fullRate(e, t) === rate).map((t) => t.need + reach),
    ),
  )
  const split = best < ceiling / 3 && ceiling / dx > limit ? best : ceiling
  const nearStep = Math.max(dx, split / (split < ceiling ? limit / 2 : limit))
  const count = Math.ceil(split / nearStep)
  const step = Math.max(nearStep, (ceiling - split) / Math.max(1, limit - count))
  const grid = new Set<number>([0, ceiling])
  for (let i = 1; i < count; ++i) grid.add(i * nearStep)
  for (let i = 0; i * step + split < ceiling; ++i) grid.add(split + i * step)
  for (const e of available) {
    for (const { need } of e.goals) {
      if (need <= ceiling) {
        grid.add(need)
        grid.add(Math.max(0, need - 1))
      }
    }
  }
  if (canBuy) {
    const requirements = new Set(
      available[0].goals.filter((t) => !cycle.locked || t.id === cycle.id).map((t) => t.need),
    )
    // Keep distinct values immediately below and at every guarantee that
    // can be reached with an integer number of feathers.
    for (const need of requirements) {
      for (let k = 0; k <= featherLimit(0, featherNeed); k++) {
        const threshold = need - k * ANANKE_XP
        if (threshold < 0) break
        grid.add(threshold)
        grid.add(Math.max(0, threshold - 1))
      }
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
    return lo + (value - points[lo]) / (points[hi] - points[lo])
  }
  let prev = new Float64Array(size),
    next = new Float64Array(size)
  const group = new Map<string, number>()
  // A non-negative slot uniquely identifies a selectable item in every pool.
  const stages = available.map((e) => {
    const jumps = points.map((n) => locate(n + e.xp))
    const after = new Map<number, Float64Array>()
    const movements = e.goals
      .filter((t) => (cycle?.locked ? cycle.id === t.id : !t.dominatedPair))
      .map((t) => {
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
          dungeon: e.kismet ? t : undefined,
          full: ends.gain - ends.chance * t.need * rate,
          prob: ends.chance,
        }
      })
    return { e, jumps, movements, base: net(e) + e.xp * rate, weight: e.weight / allWeight, reset: 0 }
  })
  const topUp = canBuy ? featherTransitions(points, locate, featherNeed, price, rate) : undefined
  const combined = new Float64Array(group.size)
  const goal = cycle ? group.get(cycle.id) : undefined
  const redeem = cycle ? Math.round(locate(cycle.need)) : size
  const fullAt =
    cycle && cycle.need <= ceiling && (cycle.locked || (!featherNeed && cycle.rate > 0)) ? redeem : size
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
          if (i >= fullAt && m.slot !== goal) continue
          const offset = i - m.count
          let option: number
          if (m.dungeon) {
            // The value of consuming XP changes with both XP and horizon.
            // Re-evaluate the reroll here, not just for the current action.
            const delta =
              offset < 0
                ? stage.reset - miss - points[i] * rate
                : interpolate(prev, m.hit[offset]) - miss - m.dungeon.need * rate
            const result = m.dungeon.eval(points[i] / m.dungeon.need, delta)
            option = result.gain + result.chance * delta
          } else
            option =
              offset < 0
                ? m.gain[i] + m.p[i] * (stage.reset - miss)
                : m.full + m.prob * (interpolate(prev, m.hit[offset]) - miss)
          combined[m.slot] += stage.weight * (netOption(stage.e, base + option) - save)
        }
      }
      let bonus = 0
      if (i >= fullAt && goal !== undefined) bonus = combined[goal]
      else for (let k = 0; k < combined.length; ++k) if (combined[k] > bonus) bonus = combined[k]
      next[i] = off + bonus
      low = Math.min(low, next[i])
      high = Math.max(high, next[i])
    }
    topUp?.(next)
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
type Future = ReturnType<typeof continuation>

export function policy(events: Encounter[], xp: number, g: Global, horizon = 32, requested = '') {
  const turns = g.objective === 'long' ? horizon : 1
  const cycle = cycleFor(events, requested)
  // Remaining XP cannot be worth more per point than buying it. Otherwise
  // cheap feathers would create profit simply by stockpiling unused XP.
  const price = events[0]?.anankePrice ?? Infinity
  const xpValue = turns > 1 ? Math.min(cycle?.rate ?? 0, price / ANANKE_XP) : 0
  return { turns, xpValue, v: continuation(events, xp, turns, xpValue, cycle) }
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
  // Bit i means this action applies to encounter i. All four corpse types
  // belong to the same phase, including openers that cannot hit its target.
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
export type Guide = { limit: number; grid: number; phases: Phase[]; discarded?: number }

type Scored = Pick<Ranked, 'id' | 'advantage' | 'valuePerXP' | 'guaranteed'>
const order = (a: Scored, b: Scored) =>
  Math.abs(a.advantage - b.advantage) > EPS
    ? b.advantage - a.advantage
    : b.valuePerXP - a.valuePerXP || b.guaranteed - a.guaranteed || a.id.localeCompare(b.id)

// Share exactly the same scoring pass between ranking and live XP.
// In a multi-pool activity, a target only boosts the pools that contain it.
// An ineligible opening still earns XP, with no chance to consume the bank.
function evaluator(events: Encounter[], v: Future) {
  const { cycle } = v
  const autoExperiment = cycle?.featherNeed !== undefined && !cycle.locked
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
  const selectedOffer = (stage: (typeof stages)[number], inherited?: Phase) => {
    const base = stage.e.kismet
    if (chosen) return stage.choices.find((m) => m.t.id === chosen?.id)?.kismet ?? base
    return base && inherited?.kismet === false ? withoutKismet(base) : base
  }
  function evaluateRoll(x: number, trial = false, inherited?: Phase) {
    const prev = v.at(x)
    let off = 0
    for (const stage of stages) {
      // Subtract the starting bank first. Adding a large continuation to
      // cash before removing it can create a fictitious sub-cent XP gain.
      stage.base = stage.cash + (v.at(x + stage.e.xp) - prev)
      if (stage.active && (!stage.e.canSkip || stage.base >= -EPS)) off |= stage.bit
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
        const ready = x >= t.need
        const hit = ready ? v.at(x - t.need + e.xp) : stage.reset
        const now =
          ready && !e.kismet
            ? m.full
            : t.eval(x / t.need, hit - miss, inherited?.id === t.id ? inherited.kismet : undefined)
        m.kismet = now.kismet
        m.score = now.gain + now.chance * (hit - miss)
        // With identical mandatory runs, once the goal is full a save
        // followed by a claim can be swapped with a claim followed by
        // a save. Both end with the same bank on either branch. At the
        // horizon an unused guarantee is worth exactly its terminal rate.
        // Interpolation across reset points must not invent a loss here.
        if (ready && !autoExperiment && !e.canSkip && events.length === 1 && t.id === cycle?.id && m.rate > 0) {
          m.score = Math.max(0, m.score)
        }
        m.gain = now.gain
        m.chance = now.chance
        const item = all[m.slot]
        if (!stage.active) continue
        item.eligible |= bit
        const value = base + m.score
        const open = !e.canSkip || value >= -EPS
        if (open) item.open |= bit
        else item.open &= ~bit
        item.advantage += weight * (netOption(e, value) - save)
        item.baseChance += weight * m.baseChance
        if (open) item.chance += weight * m.chance
        // At fixed XP compare cash under each target's best opening set
        // to the optimal opening set with no target active.
        item.gain += weight * ((open ? stage.cash + m.gain : 0) - (off & bit ? stage.cash : 0))
      }
    }
    chosen = undefined
    if (inherited) {
      // Only inherit the action. Its drop chance, costs, and the value of
      // spending XP must all come from the current roll.
      if (inherited.id) chosen = all[slots.get(inherited.id)!]
      if (chosen && events.length > 1 && chosen.open !== inherited.open) {
        chosen.chance = chosen.gain = chosen.advantage = 0
        for (const stage of stages) {
          if (!stage.active) continue
          const m = stage.choices.find((m) => m.t.id === chosen?.id)
          const open = inherited.open & stage.bit
          const cash = open ? stage.cash + (m?.gain ?? 0) : 0
          const value = open ? stage.base + (m?.score ?? 0) : 0
          chosen.gain += stage.weight * (cash - (off & stage.bit ? stage.cash : 0))
          chosen.advantage += stage.weight * (value - netOption(stage.e, stage.base))
          if (open) chosen.chance += stage.weight * (m?.chance ?? 0)
        }
      }
    } else if (!autoExperiment && goal && x >= goal.need && (goal.valuePerXP > 0 || cycle!.locked)) {
      // The endpoint is a decision, not a second cycle. Once ready, keep
      // the goal selected until a suitable opening, without spending a
      // loss-making key or losing excess stored XP.
      chosen = goal
    } else {
      for (const t of all) {
        if (cycle?.locked && t !== goal) continue
        if (
          !(t.eligible & t.open) ||
          !(
            t.advantage > EPS ||
            (t.advantage >= -EPS && t.guaranteed > 0 && t.unit > 0 && (x === 0 || x >= t.need || t.gain > 0))
          )
        )
          continue
        if (!chosen || order(t, chosen) < 0) chosen = t
      }
      // At zero XP selecting the goal gives no boost. Prefer the cycle
      // goal when it has a positive redemption value and ties saving XP.
      if (x === 0)
        chosen =
          goal && goal.open & goal.eligible && goal.valuePerXP > 0 && goal.advantage >= -EPS ? goal : undefined
    }
    const open = inherited?.open ?? chosen?.open ?? off
    const eligible = chosen?.eligible ?? 0
    // A user-pinned collectible can have zero market value. Explain when
    // the guarantee is ready but none of its keys repays the opening cost.
    const hold = !autoExperiment && goal && x >= goal.need && (!chosen || !(open & eligible))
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
    const offer = events[0]?.kismet ? selectedOffer(stages[0], inherited) : undefined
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
  function decide(x: number, inherited?: Phase) {
    if (experiment?.anankePrice === undefined || !cycle?.featherNeed || !Number.isFinite(experiment.cost))
      return { phase: evaluateRoll(x, false, inherited), ananke: undefined }
    if (inherited) {
      const count = inherited.feathers ?? 0
      const price = experiment.anankePrice
      const rollXP = x + count * ANANKE_XP
      const cost = count ? count * price : 0
      const ananke: Ananke = { count, price, rollXP, cost, cashGain: 0, valueGain: 0 }
      if (count) evaluateRoll(x)
      const base = chosen
      const baseCash = base?.gain ?? 0
      const baseScore = base?.advantage ?? 0
      const phase = { ...evaluateRoll(rollXP, false, inherited), from: x, to: x, feathers: count }
      if (count) {
        const cashGain = (chosen?.gain ?? 0) - baseCash - cost
        const valueGain =
          (chosen?.advantage ?? 0) - baseScore + (v.at(rollXP + experiment.xp) - v.at(x + experiment.xp)) - cost
        Object.assign(ananke, { cashGain, valueGain, alternative: { count, cashGain, valueGain } })
      }
      return { phase, ananke }
    }
    // Evaluate the same optimized choice of target at every reachable XP.
    // The common run costs and V(x) cancel in the comparison.
    const ananke = chooseFeathers(x, cycle.featherNeed, experiment.anankePrice, (y) => {
      evaluateRoll(y, true)
      return {
        active: !!chosen,
        cash: chosen?.gain ?? 0,
        value: (chosen?.advantage ?? 0) + v.at(y + experiment.xp),
      }
    })
    // Restore the chosen offer in the shared ranking buffers. The phase
    // boundaries refer to XP before using any recommended feathers.
    const phase: Phase = { ...evaluateRoll(ananke.rollXP), from: x, to: x, feathers: ananke.count }
    return { phase, ananke }
  }
  function evaluate(x: number) {
    return decide(x).phase
  }
  function rank(x: number, inherited?: Phase) {
    const { phase, ananke } = decide(x, inherited)
    const rollXP = ananke?.rollXP ?? x
    const cost = ananke?.cost ?? 0
    const benefit = ananke?.count ? v.at(rollXP + experiment.xp) - v.at(x + experiment.xp) - cost : 0
    const decisions = stages.map((stage): Decision => {
      const { e, bit, cash: base, base: value, choices } = stage
      const ranking = choices
        .map(({ t, rate, full, baseChance, score, gain, chance }) => ({
          id: t.id,
          need: t.need,
          unit: t.value,
          chance,
          baseChance,
          gain: gain - cost,
          guaranteed: full.gain,
          valuePerXP: rate,
          approximate: !!t.approximate,
          ready: rollXP >= t.need,
          remaining: Math.max(0, t.need - rollXP),
          advantage: score + benefit,
        }))
        .sort(order)
      const selected = ranking.find((r) => r.id === chosen?.id)
      // Unselected dungeon cash already includes profitable rerolls.
      // A selected target's gain is measured against that same baseline.
      const forgone = !selected && inherited?.kismet === false ? (e.kismet?.cashGain ?? 0) : 0
      const cash = base + (selected?.gain ?? 0) - forgone
      const baseline = ananke?.count ? base + v.at(x + e.xp) - v.at(x) : value
      const projected = baseline + (selected?.advantage ?? 0) - forgone
      return {
        name: e.name,
        ...(ananke && { ananke }),
        ...(e.kismet && { kismet: selectedOffer(stage, inherited) }),
        ranking,
        cash,
        loot: e.loot + (selected?.gain ?? 0) + cost - forgone,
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
      ...(ananke && { ananke }),
      decisions,
      expected,
      ranking,
      selected: ranking.find((t) => t.id === chosen?.id),
      goal: ranking.find((t) => t.id === goal?.id),
    }
  }
  return { rank, evaluate, evaluateRoll }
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
  inherited?: Phase,
): Plan {
  const { turns, xpValue, v } = compiled
  return {
    ...evaluator(events, v).rank(xp, inherited),
    ...(inherited && { inherited: true }),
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
): Goal {
  const unit = value * quantity
  return {
    id,
    need,
    value: unit,
    eval: (p) => {
      // Drop amounts can exceed one set with Magic Find (e.g. 110%).
      const boosted = p >= 1 ? Math.max(1, base) : base * boost(p)
      const copies = singlePair ? clamp(boosted) : boosted
      return { chance: clamp(copies) * match, gain: (copies - base) * unit * match }
    },
  }
}

// Only one cycle is displayed. The solver still accounts for overfill
// after a hit, and never clamps the player's actual XP to the chart width.
export function forecast(events: Encounter[], plan: Plan, future?: Future): Guide {
  const limit = Math.max(1, Math.ceil(plan.goal?.need ?? 1))
  const cycle = cycleFor(events, plan.locked ? plan.goal?.id : undefined)
  const v = future ?? continuation(events, Math.max(limit, plan.xp), plan.horizon, plan.xpValue, cycle)
  const { evaluate } = evaluator(events, v)
  const probes = new Set<number>([0, 1, limit - 1, limit])
  const add = (n: number) => {
    if (n >= 0 && n <= limit) {
      probes.add(Math.floor(n))
      probes.add(Math.ceil(n))
    }
  }
  for (let i = 1; i < 1024; i++) add((limit * i) / 1024)
  const offsets = new Set<number>()
  for (const e of events) {
    if (e.disabled || !Number.isFinite(e.cost)) continue
    offsets.add(e.xp)
    if (e.canSkip) offsets.add(0)
    for (const t of e.goals) {
      if ((plan.locked && t.id !== plan.goal?.id) || t.need > limit) continue
      add(t.need - 1)
      add(t.need)
      add(t.need + 1)
      for (let turn = 1; turn <= plan.horizon; turn++) add(t.need - turn * e.xp)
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
    const needs = new Set(e.goals.filter((t) => !plan.locked || t.id === plan.goal?.id).map((t) => t.need))
    for (const need of needs) {
      for (let k = 1; k <= featherLimit(0, cycle?.featherNeed ?? limit); k++) {
        const at = need - k * ANANKE_XP
        if (at < 0) break
        add(at - 1)
        add(at)
        add(at + 1)
        for (let turn = 1; turn <= plan.horizon; turn++) add(at - turn * e.xp)
      }
    }
  }
  const phases: Phase[] = [evaluate(0)]
  function advance(next: Phase) {
    const last = phases.at(-1)!
    if (
      last.kind === next.kind &&
      last.id === next.id &&
      last.open === next.open &&
      last.eligible === next.eligible &&
      last.feathers === next.feathers &&
      last.kismet === next.kismet
    ) {
      last.to = next.to
      if (next.kismet) last.endCutoff = next.cutoff
      if (next.variedCutoff) last.variedCutoff = true
    } else if (next.from - last.to <= 1) phases.push(next)
    else {
      advance(evaluate(Math.floor((last.to + next.from) / 2)))
      advance(next)
    }
  }
  for (const x of [...probes].sort((a, b) => a - b)) if (x > 0) advance(evaluate(x))
  return { limit, grid: v.step, phases }
}

// Keep the raw forecast intact so changing the threshold always starts
// from the original switches. A wider range can cross an item's guarantee.
export function adjustedGuide(events: Encounter[], raw: Guide, percent: number, v: Future): Guide {
  const { phases, discarded } = redistributeIntervals(raw.phases, raw.limit, percent)
  if (!discarded) return raw
  const roll = events[0]?.kismet ? evaluator(events, v).evaluateRoll : undefined
  for (const p of phases) {
    if (p.sourceFrom === undefined) continue
    if (p.id && (p.kind === 'claim' || p.kind === 'target')) {
      const need = events.flatMap((e) => e.goals).find((t) => t.id === p.id)!.need
      const at = Math.ceil(need - (p.feathers ?? 0) * ANANKE_XP)
      p.kind = p.from >= at ? 'claim' : 'target'
      if (p.from < at && at <= p.to) p.claimAt = at
    }
    if (roll && p.kismet) {
      const start = roll(p.from, false, p)
      const end = roll(p.to, false, p)
      p.cutoff = start.cutoff ?? 0
      p.endCutoff = end.cutoff ?? 0
      if (start.variedCutoff || end.variedCutoff) p.variedCutoff = true
    }
  }
  return { ...raw, phases, discarded }
}
