import { ANANKE_XP, featherLimit, featherTransitions, paybackGrid } from './ananke'
import type { Encounter, Goal, Cycle } from './strategy'

// One attempt per transition. For fixed prices and modifiers solve
// g + h(x) = max_a E[net(a) + h(next XP)]. Only differences of h matter.

function grid(
  goals: Goal[],
  earned: number,
  cycle: Cycle,
  balance: number,
  canBuy: boolean,
  payNow: boolean,
  refine: boolean,
) {
  const scale = cycle.need
  // Keep the reachable balances and subdivide the gaps when the best
  // guarantee occurs between two of them. Bound the linear solve size.
  const divisions = refine ? Math.max(1, Math.min(32, Math.floor((1800 * earned) / scale))) : 1
  const dx = Math.max(earned / divisions, scale / 1800)
  const limit =
    Math.max(balance, scale, ...goals.map((t) => t.need)) + Math.max(scale, canBuy ? ANANKE_XP : 0, 2 * earned)
  const end = Math.min(limit, scale + ANANKE_XP + 2 * earned)
  const aligned = payNow ? paybackGrid(goals, earned, end, 0) : undefined
  const knots = aligned ?? new Set([0, earned])
  knots.add(limit)
  const split = aligned ? end : scale + 2 * earned
  // Keep the reachable lattice for ordinary cycles. Beyond it use a
  // geometric tail so a very expensive dye cannot coarsen the main grid.
  if (!aligned) for (let i = 1; i * dx <= split; i++) knots.add(i * dx)
  for (let x = split; x < limit; x += Math.max(dx, x / 64)) knots.add(x)
  for (const need of new Set(goals.map((t) => t.need))) {
    const n = canBuy ? featherLimit(0, need) : 0
    for (let k = 0; k <= n; k++) {
      const at = need - k * ANANKE_XP
      if (at <= 0 || (aligned && at < end)) break
      knots.add(at)
      knots.add(Math.max(0, at - Math.min(1, earned)))
      knots.add(at + earned)
    }
  }
  const points = Float64Array.from(knots).sort()
  const n = points.length
  function locate(x: number) {
    if (x >= limit) return n - 1
    let l = 0,
      r = n - 1
    while (l + 1 < r) {
      const m = (l + r) >>> 1
      if (points[m] <= x) l = m
      else r = m
    }
    return l + (x - points[l]) / (points[r] - points[l])
  }
  let step = 0
  for (let i = 1; i < n; i++) step = Math.max(step, points[i] - points[i - 1])
  return { points, locate, step }
}

function interpolate(arr: Float64Array, x: number) {
  const i = Math.floor(x)
  return i === x ? arr[i] : arr[i] + (arr[i + 1] - arr[i]) * (x - i)
}

// For a fixed policy, each row puts mass on at most two neighbors of
// each of the hit and miss balances. Eliminate in descending XP order,
// storing only the nonzero lower coefficients. Long saving sequences
// are resolved in a single solve instead of thousands of value sweeps.
function correct(
  h: Float64Array,
  residual: Float64Array,
  miss: Float64Array,
  hit: Float64Array,
  prob: Float64Array,
  damping: number,
) {
  const n = h.length,
    work = new Float64Array(n)
  const rows: number[][] = new Array(n)
  const origin = residual[0]
  function subtract(index: number, mass: number) {
    const j = Math.floor(index),
      f = index - j
    work[j] -= mass * (1 - f)
    if (f) work[j + 1] -= mass * f
  }
  for (let i = n - 1; i >= 0; i--) {
    work.fill(0)
    work[i] = 1 + damping
    subtract(miss[i], 1 - prob[i])
    subtract(hit[i], prob[i])
    let rhs = residual[i] - origin
    for (let j = n - 1; j > i; j--) {
      const factor = work[j]
      if (!factor) continue
      rhs -= factor * residual[j]
      const row = rows[j]
      for (let k = 0; k < row.length; k += 2) work[row[k]] -= factor * row[k + 1]
    }
    const row: number[] = []
    for (let j = 0; j < i; j++) if (work[j]) row.push(j, work[j] / work[i])
    rows[i] = row
    residual[i] = rhs / work[i]
  }
  for (let i = 0; i < n; i++) {
    const row = rows[i]
    for (let j = 0; j < row.length; j += 2) residual[i] -= row[j + 1] * residual[row[j]]
    h[i] += residual[i] - residual[0]
  }
}

export function repeatPolicy(e: Encounter, cycle: Cycle, balance: number, refine = false) {
  const goals = e.goals.filter((t) => (cycle.locked ? t.id === cycle.id : !t.dominatedPair))
  const price = e.anankePrice ?? Infinity
  const canBuy = Number.isFinite(price)
  const { points, locate, step } = grid(
    goals,
    e.xp,
    cycle,
    balance,
    canBuy,
    canBuy && !e.allowAnankeLoss,
    refine,
  )
  const n = points.length
  const miss = new Float64Array(n),
    hit = new Float64Array(n),
    prob = new Float64Array(n)
  const residual = new Float64Array(n),
    best = new Float64Array(n)
  const rate = Math.min(cycle.rate, price / ANANKE_XP)
  const h = points.map((x) => Math.min(x, 2 * cycle.need) * rate * 0.999999)
  const base = e.loot - e.cost
  const reset = locate(e.xp)
  const purchases = canBuy ? featherTransitions(points, locate, e, goals) : undefined
  let low = -Infinity,
    high = Infinity
  for (let iter = 0; iter <= 28; iter++) {
    let min = Infinity,
      max = -Infinity
    for (let i = 0; i < n; i++) {
      const x = points[i]
      const carry = locate(x + e.xp)
      const bank = interpolate(h, carry)
      const start = bank - h[i]
      let value = start
      miss[i] = carry
      prob[i] = 0
      for (const t of goals) {
        const after = x < t.need ? reset : locate(x - t.need + e.xp)
        const delta = interpolate(h, after) - bank
        const roll = t.eval(x / t.need, delta)
        const v = start + roll.gain + roll.chance * delta
        if (v > value) {
          value = v
          hit[i] = after
          prob[i] = roll.chance
        }
      }
      if (purchases) {
        for (const move of purchases[i]) {
          const keep = interpolate(h, move.miss)
          const v = move.reward + (keep - h[i]) + move.chance * (interpolate(h, move.hit) - keep)
          if (v > value) {
            value = v
            miss[i] = move.miss
            hit[i] = move.hit
            prob[i] = move.chance
          }
        }
      }
      residual[i] = value
      min = Math.min(min, value)
      max = Math.max(max, value)
    }
    // The undamped Bellman residual bounds the average for this grid.
    if (max - min < high - low) {
      best.set(h)
      low = min
      high = max
    }
    if (high - low < 0.0001 || (iter >= 8 && high - low <= 1) || iter === 28) break
    correct(h, residual, miss, hit, prob, iter < 4 ? 1e-6 : 1e-9)
  }
  return {
    points,
    step,
    at: (x: number) => interpolate(best, locate(x)),
    average: { low: base + low, high: base + high, converged: high - low <= 1 },
  }
}
