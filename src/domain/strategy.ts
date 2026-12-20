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

// V(h,x) = max expected cash over h encounters + liquidation value of remaining XP.
// Store only V(h,x)-x*rate. This both simplifies the recurrence and lets us use
// a uniformly spaced XP grid without losing the linear part during interpolation.
// The opening decision is always evaluated at the exact user-entered XP.
export function continuation(events: Encounter[], x: number, horizon: number, rate: number) {
  const available = events.filter((e) => e.weight > 0 && Number.isFinite(e.cost))
  const allWeight = events.reduce((sum, e) => sum + e.weight, 0) || 1
  const dx = Math.max(1, Math.min(...available.map((e) => e.xp)))
  const ceiling = x + horizon * Math.max(1, ...available.map((e) => e.xp))
  const step = Math.max(dx, ceiling / (events.length > 1 ? 8192 : 4096))
  const size = Math.ceil(ceiling / step) + 2
  if (horizon <= 1 || !available.length) return { at: () => 0, step: 0 }
  let prev = new Float64Array(size),
    next = new Float64Array(size)
  // Pre-sample the loot functions, which can include a weighted multi-roll distribution.
  const stages = available.map((e) => {
    const jump = e.xp / step
    const movements = e.goals.map((t) => {
      const ends = t.eval(1)
      const count = Math.min(size, Math.ceil(t.need / step))
      const p = new Float64Array(count),
        gain = new Float64Array(count)
      for (let j = 0; j < count; j++) {
        const chance = t.eval((j * step) / t.need)
        p[j] = chance.chance
        gain[j] = chance.gain - chance.chance * j * step * rate
      }
      return { p, gain, after: t.need / step, full: ends.gain - ends.chance * t.need * rate, prob: ends.chance }
    })
    return { jump, movements, base: net(e) + e.xp * rate, weight: e.weight / allWeight, skip: !!e.canSkip }
  })
  for (let turn = 1; turn < horizon; turn++) {
    for (let i = 0; i < size; i++) {
      let total = 0
      for (const stage of stages) {
        const miss = interpolate(prev, i + stage.jump)
        const reset = interpolate(prev, stage.jump)
        let bonus = 0 // leave the meter empty
        for (const m of stage.movements) {
          const option =
            i < m.p.length
              ? m.gain[i] + m.p[i] * (reset - miss)
              : m.full + m.prob * (interpolate(prev, Math.max(0, i - m.after) + stage.jump) - miss)
          if (option > bonus) bonus = option
        }
        const take = stage.base + miss + bonus
        total += stage.weight * ((stage.skip ? Math.max(take, prev[i]) : take) - prev[i])
      }
      next[i] = total + prev[i]
    }
    const tmp = prev
    prev = next
    next = tmp
  }
  return { at: (value: number) => interpolate(prev, value / step) + rate * value, step }
}

function decide(e: Encounter, xp: number, v: ReturnType<typeof continuation>): Decision {
  const miss = v.at(xp + e.xp)
  const ranking = e.goals
    .map((t) => {
      const now = t.eval(clamp(xp / t.need))
      const after = v.at(nextXP(xp, e.xp, t.need, true))
      const advantage = now.gain + now.chance * (after - miss)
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
    best &&
    (best.advantage > EPS ||
      (best.advantage >= -EPS &&
        best.guaranteed > 0 &&
        best.unit > 0 &&
        (xp === 0 || best.ready || best.gain > 0)))
      ? best
      : undefined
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

export function optimize(events: Encounter[], xp: number, g: Global, horizon = 32): Plan {
  const long = g.objective === 'long'
  const turns = long ? horizon : 1
  const xpValue = long
    ? Math.max(0, ...events.filter((e) => e.weight > 0).flatMap((e) => e.goals.map((t) => fullRate(e, t))))
    : 0
  const v = continuation(events, xp, turns, xpValue)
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

// Optional policy scan. Share one value function between the displayed XP
// intervals. Include both sides of *every* guarantee boundary, even when two
// guarantees are closer together than the sample spacing.
export function forecast(events: Encounter[], plan: Plan): Guide {
  let limit = Math.ceil(Math.max(1, plan.xp, plan.goal?.need ?? 0))
  let v = continuation(events, limit, plan.horizon, plan.xpValue)
  // A partial meter on a second item can beat the first guaranteed reward.
  // Follow that recommendation to its own guarantee, within a bounded scan.
  for (let i = 0; i < 3; i++) {
    const end = Math.max(
      limit,
      ...events.map((e) => {
        const last = decide(e, limit, v)
        return last.open ? Math.ceil(last.selected?.need ?? 0) : 0
      }),
    )
    if (end === limit) break
    limit = end
    v = continuation(events, limit, plan.horizon, plan.xpValue)
  }
  const points = new Set<number>([0, 1, limit, Math.floor(plan.xp)])
  for (let i = 1; i < 320; i++) points.add(Math.round((i * limit) / 320))
  for (const e of events)
    for (const { need } of e.goals) {
      const n = Math.ceil(need)
      if (n <= limit) {
        points.add(n)
        points.add(n - 1)
      }
    }
  const samples = [...points].sort((a, b) => a - b)
  const phases = events.map((e) => {
    const scan = (xp: number): Phase => {
      const d = decide(e, xp, v)
      const kind = !Number.isFinite(d.cash)
        ? 'missing'
        : !d.open
          ? 'skip'
          : !d.selected
            ? 'save'
            : d.selected.ready
              ? 'claim'
              : 'target'
      return { from: xp, to: xp, kind, id: d.open ? d.selected?.id : undefined }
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
