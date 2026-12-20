import type { Settings, Global } from './settings'

export type Outcome = { chance: number; gain: number; appearance?: number }
export type Goal = {
  id: string
  need: number
  value: number
  eval: (progress: number) => Outcome // fraction of XP, 1 means guaranteed
  approximate?: boolean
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

// A cycle has one redemption goal. Other items may be better temporary
// selections below its threshold. Pinning a goal only allows that item or
// leaving the meter off. Types with no usable key cannot set the XP scale.
type Cycle = { id: string; need: number; rate: number; locked: boolean }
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
  const ceiling = x + reach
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
      .filter((t) => !cycle?.locked || cycle.id === t.id)
      .map((t) => {
        if (!group.has(t.id)) group.set(t.id, group.size)
        const slot = group.get(t.id)!
        const ends = t.eval(1)
        const count = t.need > ceiling ? size : Math.round(locate(t.need))
        const p = new Float64Array(count),
          gain = new Float64Array(count)
        for (let j = 0; j < count; j++) {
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
          p,
          gain,
          hit: after.get(t.need)!,
          full: ends.gain - ends.chance * t.need * rate,
          prob: ends.chance,
        }
      })
    return { e, jumps, movements, base: net(e) + e.xp * rate, weight: e.weight / allWeight, reset: 0 }
  })
  const combined = new Float64Array(group.size)
  const goal = cycle ? group.get(cycle.id) : undefined
  const redeem = cycle ? Math.round(locate(cycle.need)) : size
  const fullAt = cycle && cycle.need <= ceiling && (cycle.rate > 0 || cycle.locked) ? redeem : size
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
          const offset = i - m.p.length
          const option =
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
  const xpValue = turns > 1 ? (cycle?.rate ?? 0) : 0
  return { turns, xpValue, v: continuation(events, xp, turns, xpValue, cycle) }
}
export type Phase = {
  from: number
  to: number
  kind: 'skip' | 'save' | 'target' | 'claim' | 'hold' | 'missing'
  id?: string
  // Bit i means this action applies to encounter i. All four corpse types
  // belong to the same phase, including openers that cannot hit its target.
  open: number
  eligible: number
  missing: number
}
export type Guide = { limit: number; grid: number; phases: Phase[] }

type Scored = Pick<Ranked, 'id' | 'advantage' | 'valuePerXP' | 'guaranteed'>
const order = (a: Scored, b: Scored) =>
  Math.abs(a.advantage - b.advantage) > EPS
    ? b.advantage - a.advantage
    : b.valuePerXP - a.valuePerXP || b.guaranteed - a.guaranteed || a.id.localeCompare(b.id)

// Share exactly the same scoring pass between ranking, preview and live XP.
// In a multi-pool activity, a target only boosts the pools that contain it.
// An ineligible opening still earns XP, with no chance to consume the bank.
function evaluator(events: Encounter[], v: Future) {
  const { cycle } = v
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
      return { t, rate, full, baseChance: t.eval(0).chance, score: 0, gain: 0, chance: 0, slot: -1 }
    })
    return {
      e,
      choices,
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
  function evaluate(x: number) {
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
      for (const m of choices) {
        const { t } = m
        const ready = x >= t.need
        const hit = ready ? v.at(x - t.need + e.xp) : stage.reset
        const now = ready ? m.full : t.eval(x / t.need)
        m.score = now.gain + now.chance * (hit - miss)
        // With identical mandatory runs, once the goal is full a save
        // followed by a claim can be swapped with a claim followed by
        // a save. Both end with the same bank on either branch. At the
        // horizon an unused guarantee is worth exactly its terminal rate.
        // Interpolation across reset points must not invent a loss here.
        if (ready && !e.canSkip && events.length === 1 && t.id === cycle?.id && m.rate > 0) {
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
    if (goal && x >= goal.need && (goal.valuePerXP > 0 || cycle!.locked)) {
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
      // A zero balance earns no selection bonus. Never suggest an unrelated
      // item just because the goal only appears on a currently skipped body.
      if (x === 0) chosen = goal && goal.open & goal.eligible && goal.valuePerXP > 0 ? goal : undefined
    }
    const open = chosen?.open ?? off
    const eligible = chosen?.eligible ?? 0
    // A user-pinned collectible can have zero market value. Explain when
    // the guarantee is ready but none of its keys repays the opening cost.
    const hold = goal && x >= goal.need && (!chosen || !(open & eligible))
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
    return {
      from: x,
      to: x,
      kind,
      id: hold ? goal?.id : kind === 'claim' || kind === 'target' ? chosen?.id : undefined,
      open,
      eligible,
      missing,
    } satisfies Phase
  }
  function rank(x: number) {
    const phase = evaluate(x)
    const decisions = stages.map(({ e, bit, cash: base, base: value, choices }): Decision => {
      const ranking = choices
        .map(({ t, rate, full, baseChance, score, gain, chance }) => ({
          id: t.id,
          need: t.need,
          unit: t.value,
          chance,
          baseChance,
          gain,
          guaranteed: full.gain,
          valuePerXP: rate,
          approximate: !!t.approximate,
          ready: x >= t.need,
          remaining: Math.max(0, t.need - x),
          advantage: score,
        }))
        .sort(order)
      const selected = ranking.find((r) => r.id === chosen?.id)
      const cash = base + (selected?.gain ?? 0)
      const projected = value + (selected?.advantage ?? 0)
      return {
        name: e.name,
        ranking,
        cash,
        loot: e.loot + (selected?.gain ?? 0),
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
      decisions,
      expected,
      ranking,
      selected: ranking.find((t) => t.id === chosen?.id),
      goal: ranking.find((t) => t.id === goal?.id),
    }
  }
  return { rank, evaluate }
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
): Goal {
  const unit = value * quantity
  return {
    id,
    need,
    value: unit,
    eval: (p) => {
      // Drop amounts can exceed one set with Magic Find (e.g. 110%).
      const copies = p >= 1 ? Math.max(1, base) : base * boost(p)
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
  const phases: Phase[] = [evaluate(0)]
  function advance(next: Phase) {
    const last = phases.at(-1)!
    if (
      last.kind === next.kind &&
      last.id === next.id &&
      last.open === next.open &&
      last.eligible === next.eligible
    ) {
      last.to = next.to
    } else if (next.from - last.to <= 1) phases.push(next)
    else {
      advance(evaluate(Math.floor((last.to + next.from) / 2)))
      advance(next)
    }
  }
  for (const x of [...probes].sort((a, b) => a - b)) if (x > 0) advance(evaluate(x))
  return { limit, grid: v.step, phases }
}
