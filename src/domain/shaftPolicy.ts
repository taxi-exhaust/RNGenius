import type { Encounter, Goal } from './strategy'

// Equivalent claim/skip values can differ after interpolating large balances.
export const SHAFT_TIE = 1e-4

// Unordered inventories. A normal shaft has two bodies, a 50% chance of
// another and an independent bonus. Fairy shafts contain only a Vanguard.
export function shaftLayouts(fairy: number, extra: number) {
  const layouts: { types: number[]; probability: number }[] = []
  if (fairy > 0) layouts.push({ types: [3], probability: fairy })
  for (const [n, mass] of [
    [2, (1 - extra) / 2],
    [3, 0.5],
    [4, extra / 2],
  ]) {
    if (!mass || fairy === 1) continue
    const factorial = [1, 1, 2, 6, 24]
    for (let l = 0; l <= n; l++)
      for (let u = 0; u <= n - l; u++) {
        const t = n - l - u
        const orders = factorial[n] / (factorial[l] * factorial[u] * factorial[t])
        layouts.push({
          types: [...Array(l).fill(0), ...Array(u).fill(1), ...Array(t).fill(2)],
          probability: (1 - fairy) * mass * orders * 0.5 ** l * 0.25 ** (n - l),
        })
      }
  }
  return layouts
}

type Opening = { e: Encounter; goals: Goal[] }
type Action = {
  from: number
  to: number
  index: Uint16Array
  fraction: Float64Array
  cash: number
  partial?: { gain: Float64Array; chance: Float64Array }
}
// Every guarantee and post-reset balance is a grid point. A very large
// manual requirement gets a sparse tail instead of widening all earlier cells.
function balances(openings: Opening[], scale: number, delayed?: number) {
  const earnings = openings.map(({ e }) => e.xp)
  const needs = openings.flatMap((o) => o.goals.map((t) => t.need))
  const buffer = 2 * Math.max(1, ...earnings)
  const upper = 2 * Math.max(scale, delayed ?? 0) + buffer
  const limit = Math.max(upper, ...needs.map((x) => x + buffer))
  const stride = Math.max(500, Math.ceil(upper / 1024 / 500) * 500)
  const grid = new Set([0, ...earnings, ...needs, upper, limit])
  for (let x = stride; x < upper; x += stride) grid.add(x)
  // A deferred claim compares the small remaining bank with keeping
  // the full meter. Refine both balances for each possible XP reward.
  if (delayed) {
    for (const xp of new Set(earnings)) {
      for (let i = 0; i <= 32; i++) {
        const x = xp + (i * buffer) / 32
        if (x <= limit) grid.add(x)
        if (delayed + x <= limit) grid.add(delayed + x)
      }
    }
  }
  for (let x = upper; x < limit; x *= 1.1) grid.add(x)
  return Float64Array.from([...grid].sort((a, b) => a - b))
}

function action(xp: number, points: Float64Array, cash: number, from = 0): Action {
  const to = points.length
  const index = new Uint16Array(to)
  const fraction = new Float64Array(to)
  let j = 0
  for (let i = from; i < to; i++) {
    const x = points[i] + xp
    while (j < to - 2 && points[j + 1] <= x) j++
    index[i] = j
    fraction[i] = Math.min(1, (x - points[j]) / (points[j + 1] - points[j]))
  }
  return { from, to, cash, index, fraction }
}

// All sub-inventories share the same per-type transitions. A miss banks XP,
// a partial hit resets before earning XP, a guarantee carries over the excess.
function actions({ e, goals }: Opening, points: Float64Array) {
  const net = e.loot - e.cost
  const save = action(e.xp, points, net)
  const options = [save]
  const full = new Map<number, Action>()
  for (const goal of goals) {
    const end = points.indexOf(goal.need)
    const payout = net + goal.eval(1).gain
    if (payout > (full.get(goal.need)?.cash ?? -Infinity))
      full.set(goal.need, action(e.xp - goal.need, points, payout, end))
    const gain = new Float64Array(end)
    const chance = new Float64Array(end)
    for (let i = 0; i < end; i++) {
      const roll = goal.eval(points[i] / goal.need)
      gain[i] = roll.gain
      chance[i] = roll.chance
    }
    options.push({ ...save, to: end, partial: { gain, chance } })
  }
  return options.concat([...full.values()])
}

function at(values: Float64Array, i: number, a: Action) {
  const j = a.index[i]
  return values[j] + a.fraction[i] * (values[j + 1] - values[j])
}

type State = { values: Float64Array; queue: number[]; mass: Float64Array }
type Move = { source: State; action: Action }
type Stage = State & { moves: Move[]; policy: Uint16Array }
function state(size: number): State {
  return { values: new Float64Array(size), queue: [], mass: new Float64Array(size) }
}
function deposit(s: State, i: number, mass: number) {
  if (!mass) return
  if (!s.mass[i]) s.queue.push(i)
  s.mass[i] += mass
}
// Push probability through the chosen hit/miss branches. Linear interpolation
// is equivalent to splitting mass between adjacent balances.
function transfer({ source, action: a }: Move, i: number, mass: number) {
  const hit = a.partial ? mass * a.partial.chance[i] : 0
  if (hit) {
    deposit(source, a.index[0], hit * (1 - a.fraction[0]))
    deposit(source, a.index[0] + 1, hit * a.fraction[0])
  }
  deposit(source, a.index[i], (mass - hit) * (1 - a.fraction[i]))
  deposit(source, a.index[i] + 1, (mass - hit) * a.fraction[i])
}

// Each row of P describes the XP on leaving a whole shaft at a fixed policy.
// Solve (I - P + damping I) delta = T(h) - h - c, then normalize h(0) = 0.
// Damping makes the correction well defined even for absorbing skip states.
// Only the improvement sweep's undiscounted residual determines convergence.
function correct(
  boundary: State,
  stages: Stage[],
  roots: { root: State; probability: number }[],
  next: Float64Array,
  rows: Float64Array[],
) {
  const bias = boundary.values
  const n = bias.length
  let band = 0
  for (let start = 0; start < n; start++) {
    for (const { root, probability } of roots) deposit(root, start, probability)
    for (const stage of stages) {
      for (const i of stage.queue) {
        transfer(stage.moves[stage.policy[i]], i, stage.mass[i])
        stage.mass[i] = 0
      }
      stage.queue.length = 0
    }
    const row = rows[start]
    row.fill(0)
    row[start] = 1 + 1e-6
    for (const i of boundary.queue) {
      row[i] -= boundary.mass[i]
      band = Math.max(band, i - start)
      boundary.mass[i] = 0
    }
    boundary.queue.length = 0
  }
  // XP can only increase by the sum of the shaft's XP. Eliminate from
  // high to low so only the few preceding rows in this band need updates.
  const origin = next[0]
  for (let i = n - 1; i >= 0; i--) {
    next[i] -= origin
    const row = rows[i]
    for (let j = Math.min(n - 1, i + band); j > i; j--) {
      const coeff = row[j]
      if (!coeff) continue
      const upper = rows[j]
      const factor = coeff / upper[j]
      next[i] -= factor * next[j]
      for (let k = 0; k < j; k++) row[k] -= factor * upper[k]
    }
  }
  for (let i = 0; i < n; i++) {
    const row = rows[i]
    let value = next[i]
    for (let j = 0; j < i; j++) value -= row[j] * next[j]
    next[i] = value / row[i]
    bias[i] += next[i] - next[0]
  }
}
// Solve the in-shaft decision tree bottom up. Leaving now returns the value
// of entering a new shaft at the same XP, even when all keys are unavailable.
function improve(stage: Stage, boundary: Float64Array) {
  const { values, moves, policy } = stage
  values.set(boundary)
  policy.fill(0)
  for (let k = 1; k < moves.length; k++) {
    const {
      source: { values: source },
      action: a,
    } = moves[k]
    const partial = a.partial
    if (partial) {
      const reset = at(source, 0, a)
      for (let i = 0; i < a.to; i++) {
        const miss = at(source, i, a)
        const value = a.cash + partial.gain[i] + miss + partial.chance[i] * (reset - miss)
        if (value > values[i] + 1e-6) {
          values[i] = value
          policy[i] = k
        }
      }
    } else {
      for (let i = a.from; i < a.to; i++) {
        const value = a.cash + at(source, i, a)
        if (value > values[i] + 1e-6) {
          values[i] = value
          policy[i] = k
        }
      }
    }
  }
}

function grid(
  openings: Opening[],
  layouts: ReturnType<typeof shaftLayouts>,
  points: Float64Array,
  seed: (xp: number) => number,
) {
  const size = points.length
  const boundary = state(size)
  const bias = boundary.values
  for (let i = 0; i < size; i++) bias[i] = seed(points[i])
  const rows: Float64Array[] = []
  const next = new Float64Array(size)
  const options = openings.map((o) => actions(o, points))
  const stages = new Map<string, Stage>()
  const leave = { source: boundary, action: action(0, points, 0) }
  function stage(types: number[]): State {
    if (!types.length) return boundary
    const key = types.join('')
    if (stages.has(key)) return stages.get(key)!
    const moves = [leave]
    for (const [i, type] of types.entries()) {
      if (types[i - 1] === type) continue
      const source = stage(types.filter((_, j) => i !== j))
      for (const action of options[type]) moves.push({ source, action })
    }
    const remaining = { ...state(size), policy: new Uint16Array(size), moves }
    stages.set(key, remaining)
    return remaining
  }
  const roots = layouts.map(({ types, probability }) => ({ root: stage(types), probability }))
  const best = new Float64Array(size)
  let width = Infinity,
    bestLow = 0,
    bestHigh = 0
  const forward = [...stages.values()].reverse()
  for (let iter = 0; ; iter++) {
    for (const state of stages.values()) improve(state, bias)
    next.fill(0)
    // Center before weighting. A skip then contributes exactly zero, even
    // when an absorbing balance holds hundreds of millions of coins.
    for (const { root, probability } of roots)
      for (let i = 0; i < size; i++) next[i] += probability * (root.values[i] - bias[i])
    let low = Infinity
    let high = -Infinity
    for (let i = 0; i < size; i++) {
      low = Math.min(low, next[i])
      high = Math.max(high, next[i])
    }
    // The span of the Bellman residual bounds the grid average. Retain the
    // tightest bounds and their matching bias even at the iteration limit.
    if (high - low < width) {
      width = high - low
      best.set(bias)
      bestLow = low
      bestHigh = high
    }
    if (width <= 1e-6 || iter === 32 || (iter >= 8 && width <= 1)) break
    if (!rows.length) for (let i = 0; i < size; i++) rows.push(new Float64Array(size))
    correct(boundary, forward, roots, next, rows)
  }
  let step = 0
  for (let i = 1; i < size; i++) step = Math.max(step, points[i] - points[i - 1])
  function value(xp: number) {
    if (xp >= points[size - 1]) return best[size - 1]
    let i = 0,
      j = size - 1
    while (i + 1 < j) {
      const mid = (i + j) >>> 1
      if (points[mid] <= xp) i = mid
      else j = mid
    }
    return best[i] + ((xp - points[i]) / (points[j] - points[i])) * (best[j] - best[i])
  }
  return { at: value, step, points, average: { low: bestLow, high: bestHigh, converged: width <= 1 } }
}

export function shaftPolicy(events: Encounter[], pin?: string, delayed?: number) {
  const { fairy, extra } = events[0].details!
  const available = events.map((e) => !e.disabled && Number.isFinite(e.cost) && e.weight > 0)
  // Removing unavailable types preserves the probability of empty shafts.
  const layouts = shaftLayouts(fairy, extra).map(({ types, probability }) => ({
    types: types.filter((i) => available[i]),
    probability,
  }))
  let rate = 0,
    scale = 0
  const openings = events.map((e, i) => {
    const goals = e.goals.filter(
      (t) => available[i] && (!pin || t.id === pin) && (t.eval(1).gain > 0 || t.eval(0.5).gain > 0),
    )
    for (const t of goals) {
      const gain = t.eval(1).gain
      // Warm start only. A key bought solely to redeem earns fresh XP too.
      const net = e.loot - e.cost
      const marginal = t.need > e.xp ? (net + gain) / (t.need - e.xp) : gain / t.need
      const estimate = Math.min(gain / t.need, marginal)
      if (estimate > rate) {
        scale = t.need
        rate = estimate
      }
    }
    return { e, goals }
  })
  // Bias the initial tie toward redemption to avoid trapping the initial
  // policy at the top of the grid. Subsequent comparisons use actual rewards.
  return grid(
    openings,
    layouts,
    balances(openings, scale, delayed),
    (x) => Math.min(x, scale * 2) * rate * 0.999999,
  )
}
