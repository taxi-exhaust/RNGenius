import type { Settings, Global } from './settings'

export type Outcome = { chance: number; gain: number }
export type Goal = {
  id: string
  need: number
  value: number
  eval: (progress: number) => Outcome // fraction of XP, 1 means guaranteed
  approximate?: boolean
}
export type Component = { id: string; count: number; net: number; chance?: number }
export type Expense = { id: string; amount: number; quantity?: number }
export type Encounter = {
  name: string
  xp: number
  cost: number
  loot: number
  weight: number
  goals: Goal[]
  parts: Component[]
  expenses: Expense[]
  rolls?: number
  details?: Record<string, number>
  required?: string[]
  canSkip?: boolean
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
  target?: Ranked
  loot: number
  wait: boolean
}
export type Plan = {
  decisions: Decision[]
  xpValue: number
  goal?: Ranked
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
  if (!end.chance || !Number.isFinite(e.cost)) return 0
  // If a key would otherwise be skipped, claiming the guarantee must cover it.
  const fee = e.canSkip ? Math.min(0, net(e)) : 0
  return Math.max(0, (end.gain + fee) / end.chance / t.need)
}

function interpolate(array: Float64Array, idx: number) {
  const n = Math.floor(idx)
  return n >= array.length - 1 ? array[array.length - 1] : array[n] + (array[n + 1] - array[n]) * (idx - n)
}

// Store V(h,x) − x × rate. Keep a fine grid near the first profitable
// guarantee even when a dye stretches the chart far beyond a normal cycle.
// Include both sides of each discontinuity explicitly. Grid lookups for every
// reachable transition are compiled once, outside the horizon loop.
export function continuation(events: Encounter[], x: number, horizon: number, rate: number) {
  const available = events.filter((e) => e.weight > 0 && Number.isFinite(e.cost))
  if (horizon <= 1 || !available.length)
    return { at: () => 0, step: 0, points: new Float64Array(), span: 0, rate: 0, claimFloor: undefined }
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
  const stages = available.map((e) => {
    const jumps = points.map((n) => locate(n + e.xp))
    const after = new Map<number, Float64Array>()
    const movements = e.goals.map((t) => {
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
        p,
        gain,
        hit: after.get(t.need)!,
        full: ends.gain - ends.chance * t.need * rate,
        prob: ends.chance,
      }
    })
    return { jumps, movements, base: net(e) + e.xp * rate, weight: e.weight / allWeight, skip: !!e.canSkip }
  })
  let span = 0
  for (let turn = 1; turn < horizon; turn++) {
    next.set(prev)
    for (const stage of stages) {
      const reset = interpolate(prev, stage.jumps[0])
      for (let i = 0; i < size; i++) {
        const miss = interpolate(prev, stage.jumps[i])
        let bonus = 0
        for (const m of stage.movements) {
          const offset = i - m.p.length
          const option =
            offset < 0
              ? m.gain[i] + m.p[i] * (reset - miss)
              : m.full + m.prob * (interpolate(prev, m.hit[offset]) - miss)
          if (option > bonus) bonus = option
        }
        const take = stage.base + miss + bonus
        next[i] += stage.weight * ((stage.skip ? Math.max(take, prev[i]) : take) - prev[i])
      }
    }
    span = Math.max(span, Math.max(...next) - Math.min(...next))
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
    claimFloor: events.length === 1 ? guaranteedChoice(events[0], rate, span, horizon) : undefined,
  }
}

// In a repeating, non-skippable activity a full target has constant odds and
// payout. If a sequence begins with saving and its first selection is this
// same guarantee, swapping the selection and the first save preserves both
// the payout and the bank on every hit/miss branch. Never selecting at all
// ties a full claim at the terminal rate. So an apparent loss from claiming
// can only be real if a different first selection is viable after saving.
// Use the widest residual span to rule out rivals conservatively. This avoids
// alternating claim/save bands caused by interpolating across a reset.
function guaranteedChoice(e: Encounter, rate: number, span: number, horizon: number) {
  if (e.canSkip || rate <= 0) return
  const best = e.goals.find((t) => fullRate(e, t) === rate)
  if (!best) return
  const viable = (t: Goal, xp: number) => {
    const { gain, chance } = t.eval(Math.min(1, xp / t.need))
    return gain + chance * (span - rate * Math.min(xp, t.need)) > EPS
  }
  const others = e.goals.filter((t) => t !== best).map((t) => ({ t, full: viable(t, t.need) }))
  return (t: Goal, xp: number) => {
    if (t.id !== best.id || xp < t.need) return false
    for (const other of others) {
      for (let i = 1; i < horizon; i++) {
        const next = xp + e.xp * i
        if (next >= other.t.need) {
          if (other.full) return false
          break
        }
        if (viable(other.t, next)) return false
      }
    }
    return true
  }
}

type Future = ReturnType<typeof continuation>
function score(t: Goal, xp: number, outcome: Outcome, delta: number, v: Future) {
  const net = outcome.gain + outcome.chance * delta
  return net < 0 && v.claimFloor?.(t, xp) ? 0 : net
}

function useTarget(
  advantage: number,
  guaranteed: number,
  value: number,
  xp: number,
  ready: boolean,
  gain: number,
) {
  return (
    advantage > EPS || (advantage >= -EPS && guaranteed > 0 && value > 0 && (xp === 0 || ready || gain > 0))
  )
}

function decide(e: Encounter, xp: number, v: ReturnType<typeof continuation>): Decision {
  const miss = v.at(xp + e.xp)
  const ranking = e.goals
    .map((t) => {
      const now = t.eval(clamp(xp / t.need))
      const after = v.at(nextXP(xp, e.xp, t.need, true))
      const advantage = score(t, xp, now, after - miss, v)
      return {
        id: t.id,
        need: t.need,
        unit: t.value,
        chance: now.chance,
        baseChance: t.eval(0).chance,
        gain: now.gain,
        guaranteed: t.eval(1).gain,
        valuePerXP: fullRate(e, t),
        approximate: !!t.approximate,
        ready: xp >= t.need,
        remaining: Math.max(0, t.need - xp),
        advantage,
      }
    })
    .sort((a, b) =>
      Math.abs(a.advantage - b.advantage) > EPS
        ? b.advantage - a.advantage
        : b.valuePerXP - a.valuePerXP || b.guaranteed - a.guaranteed,
    )
  const best = ranking[0]
  const selected =
    best && useTarget(best.advantage, best.guaranteed, best.unit, xp, best.ready, best.gain) ? best : undefined
  const target =
    selected ?? ranking.slice().sort((a, b) => b.valuePerXP - a.valuePerXP || b.guaranteed - a.guaranteed)[0]
  const cash = net(e) + (selected?.gain ?? 0)
  const value = net(e) + miss - v.at(xp) + (selected?.advantage ?? 0)
  return {
    name: e.name,
    ranking,
    cash,
    loot: e.loot + (selected?.gain ?? 0),
    open: Number.isFinite(value) && (!e.canSkip || value >= 0),
    value,
    progressValue: Number.isFinite(value) ? value - cash : 0,
    selected,
    target,
    wait: !selected,
  }
}

export function planningRange(events: Encounter[], xp: number) {
  return Math.ceil(Math.max(1, xp, ...events.flatMap((e) => e.goals.map((t) => t.need))))
}
export function policy(events: Encounter[], xp: number, g: Global, horizon = 32) {
  const long = g.objective === 'long'
  const turns = long ? horizon : 1
  const xpValue = long
    ? Math.max(0, ...events.filter((e) => e.weight > 0).flatMap((e) => e.goals.map((t) => fullRate(e, t))))
    : 0
  return { turns, xpValue, v: continuation(events, xp, turns, xpValue) }
}
export function optimize(
  events: Encounter[],
  xp: number,
  g: Global,
  horizon = 32,
  compiled = policy(events, xp, g, horizon),
): Plan {
  const { turns, xpValue, v } = compiled
  const decisions = events.map((e) => decide(e, xp, v))
  const weight = events.reduce((a, e) => a + e.weight, 0) || 1
  const expected = decisions.reduce((sum, d, i) => sum + ((d.open ? d.cash : 0) * events[i].weight) / weight, 0)
  const goal = decisions
    .flatMap((d, i) => (events[i].weight > 0 ? d.ranking : []))
    .sort((a, b) => b.valuePerXP - a.valuePerXP)[0]
  return { decisions, goal, xpValue, xp, expected, horizon: turns, grid: v.step }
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

export type Phase = {
  from: number
  to: number
  kind: 'skip' | 'save' | 'target' | 'claim' | 'missing'
  id?: string
}
export type Guide = { limit: number; grid: number; phases: Phase[][] }

// Cover all selectable thresholds, including those beyond the best per-XP goal.
// This scan shares the same value function as the live recommendation, but
// avoids allocating/sorting a full table of ranked items for every probe.
export function forecast(events: Encounter[], plan: Plan, future?: Future): Guide {
  const limit = planningRange(events, plan.xp)
  const v = future ?? continuation(events, limit, plan.horizon, plan.xpValue)
  const points = new Set<number>([0, 1, limit])
  const add = (n: number) => {
    if (n >= 0 && n <= limit) points.add(Math.round(n))
  }
  const first = Math.min(limit, plan.goal?.need ?? limit)
  for (let i = 1; i <= 1024; i++) {
    add((limit * i) / 1024)
    if (first < limit) add((first * i) / 1024)
  }
  for (const e of events)
    for (const { need } of e.goals) {
      const n = Math.ceil(need)
      add(n - 1)
      add(n)
      add(n + 1)
      // Declining an item to save for an approaching guarantee may be
      // worthwhile for only a few opportunities before that threshold.
      for (const ahead of [1, 2, 4, 8, 16, 32, 64, 128]) {
        if (ahead > plan.horizon) break
        add(n - ahead * e.xp)
      }
    }
  const phases = events.map((e) => {
    if (!Number.isFinite(e.cost)) return [{ from: 0, to: limit, kind: 'missing' as const }]
    const probes = new Set(points)
    // The continuation changes slope when a skip, miss, or a full-meter
    // hit crosses a grid vertex. Probe both integer neighbors, including
    // isolated one-XP windows between two identical recommendations.
    const offsets = new Set([e.xp])
    if (e.canSkip) offsets.add(0)
    const candidates = e.goals.map((t) => {
      const end = t.eval(1)
      // No full claim can recover more than the entire residual value
      // span. This bound avoids adding grids for dominated targets.
      const relevant = end.gain + end.chance * (v.span - t.need * v.rate) >= -EPS
      if (relevant && end.chance > 0) offsets.add(e.xp - t.need)
      return { t, rate: fullRate(e, t), end: end.gain, full: end, relevant }
    })
    for (const offset of offsets) {
      for (const vertex of v.points) {
        const x = vertex - offset
        if (x > limit) break
        if (x < 0) continue
        probes.add(Math.floor(x))
        probes.add(Math.ceil(x))
      }
    }
    const samples = [...probes].sort((a, b) => a - b)
    const reset = v.at(e.xp)
    const scan = (xp: number): Phase => {
      const miss = v.at(xp + e.xp)
      let best = -Infinity,
        bestRate = -Infinity,
        bestEnd = -Infinity,
        selected: Goal | undefined
      for (const { t, rate, end, full, relevant } of candidates) {
        const ready = xp >= t.need
        if (ready && !relevant) continue
        const now = ready ? full : t.eval(xp / t.need)
        const hit = ready ? v.at(xp - t.need + e.xp) : reset
        const value = score(t, xp, now, hit - miss, v)
        if (
          value > best + EPS ||
          (Math.abs(value - best) <= EPS && (rate > bestRate || (rate === bestRate && end > bestEnd)))
        ) {
          best = value
          bestRate = rate
          bestEnd = end
          selected = useTarget(value, end, t.value, xp, ready, now.gain) ? t : undefined
        }
      }
      const skip = e.canSkip && net(e) + miss - v.at(xp) + (selected ? best : 0) < 0
      const kind = skip ? 'skip' : !selected ? 'save' : xp >= selected.need ? 'claim' : 'target'
      return { from: xp, to: xp, kind, id: skip ? undefined : selected?.id }
    }
    const rows = [scan(0)]
    const same = (a: Phase, b: Phase) => a.kind === b.kind && a.id === b.id
    // Locate the boundaries between different sampled decisions to 1 XP.
    function advance(next: Phase) {
      const last = rows.at(-1)!
      if (same(last, next)) {
        last.to = next.to
        return
      }
      if (next.from - last.to <= 1) {
        rows.push(next)
        return
      }
      const mid = Math.floor((last.to + next.from) / 2)
      advance(scan(mid))
      advance(next)
    }
    for (const x of samples.slice(1)) advance(scan(x))
    return rows
  })
  return { limit, grid: v.step, phases }
}
