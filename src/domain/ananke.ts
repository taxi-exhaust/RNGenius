import type { Encounter, Goal } from './strategy'

// Ananke is a pre-experiment purchase. It changes the XP used to roll one
// board, never the number of draws. The stored meter remains the chart axis.
export const ANANKE_XP = 150_000
export const ANANKE_ID = 'ANANKE_FEATHER'

export type Ananke = {
  price: number
  count: number
  cost: number
  rollXP: number
  cashGain: number
  valueGain: number
  // Best admissible positive quantity, even when using none wins.
  alternative?: { count: number; cashGain: number; valueGain: number }
}

// Once every eligible target is full, any further purchase can wait. The cap bounds
// searches for custom requirements (the built-in goals need at most 17).
export function featherLimit(xp: number, need: number) {
  return Math.min(100, Math.max(0, Math.ceil((need - xp) / ANANKE_XP)))
}

// When a purchase must pay back immediately, crossing a threshold can
// change which purchases are legal. Preserve those jumps on both sides.
// Replicate the same sample positions across the common unit of feather
// increments and target debits. Matching and saving then interpolate the
// same future balances with the same weights, even for fractional XP.
export function paybackGrid(goals: Goal[], earned: number, end: number, horizon: number) {
  // Bound the number of thresholds before tracing them back through
  // the plan. Custom requirements can have a common unit of just one XP.
  const budget = 320
  const needs = [...new Set(goals.map((goal) => goal.need))]
  const residues = (unit: number) => new Set([0, ...needs.map((need) => need % unit)])
  let unit = ANANKE_XP
  for (const need of needs) {
    if (!Number.isInteger(need)) return
    let a = unit,
      b = need
    while (b) [a, b] = [b, a % b]
    if (a < unit && Math.ceil(end / a) * residues(a).size <= budget) unit = a
  }
  const blocks = Math.ceil(end / unit)
  const capacity = Math.floor(budget / blocks)
  const anchors = residues(unit)
  if (anchors.size > capacity) return
  // Include each custom debit first, then sums for consecutive matches.
  // Set iteration visits new sums in order of increasing path length.
  const debits = [...anchors]
  for (const x of anchors) {
    for (const debit of debits) {
      if (anchors.size >= capacity) break
      anchors.add((x + debit) % unit)
    }
  }
  const offsets = new Set<number>([0])
  const divisions = Math.max(1, Math.min(Math.ceil(unit / Math.max(1, earned)), Math.floor(1200 / blocks) - 2))
  for (let j = 1; j < divisions; j++) offsets.add((j * unit) / divisions)
  // In a finite plan, saving j times shifts every future price step
  // back by j credits. Repeated play uses a bounded stationary grid.
  for (const anchor of anchors) {
    if (!horizon) offsets.add((anchor + earned) % unit)
    for (let j = 0; j < Math.max(1, horizon); j++) {
      const at = (anchor + unit - ((j * earned) % unit)) % unit
      offsets.add(at)
      offsets.add((at + unit - 0.0001) % unit)
    }
  }
  const points = new Set<number>()
  for (let i = 0; i < blocks; i++) {
    for (const offset of offsets) {
      const x = i * unit + offset
      if (x < end) points.add(x)
    }
  }
  return points
}

// A paid offer must beat the best eligible no-feather cash return on this
// board. Natural drops, fees and match odds are already reflected in gain.
// Other loot and fixed costs are identical with or without the purchase.
export function featherCashFloor(xp: number, goals: Goal[], allowAnankeLoss = false) {
  if (allowAnankeLoss) return -Infinity
  let best = 0
  for (const t of goals) best = Math.max(best, t.eval(xp / t.need).gain)
  return best + 1e-5
}

type Purchase = { reward: number; chance: number; hit: number; miss: number }

// Buying XP and selecting a pair are a single decision. Interpolating the
// best action at a higher XP would permit purchases that fail the cash test
// at the original balance, or buying XP just to carry it into the next turn.
export function featherTransitions(
  points: Float64Array,
  locate: (xp: number) => number,
  e: Encounter,
  goals: Goal[],
  rate = 0,
) {
  const price = e.anankePrice ?? Infinity
  const moves: Purchase[][] = []
  for (const x of points) {
    const floor = featherCashFloor(x, goals, e.allowAnankeLoss)
    const row: Purchase[] = []
    for (const t of goals) {
      const limit = featherLimit(x, t.need)
      for (let k = 1; k <= limit; k++) {
        const y = x + k * ANANKE_XP
        const { chance, gain } = t.eval(y / t.need)
        const cash = gain - k * price
        if (cash <= floor) continue
        // Fixed-length tables store V(x) − rate × x. Account for purchased
        // and consumed XP only after the actual coin comparison.
        row.push({
          reward: cash + rate * (k * ANANKE_XP - chance * Math.min(y, t.need)),
          chance,
          hit: locate(Math.max(0, y - t.need) + e.xp),
          miss: locate(y + e.xp),
        })
      }
    }
    moves.push(row)
  }
  return moves
}

// Deferring a guaranteed match can give the same total return. Allow
// sub-coin interpolation noise relative to the cash being moved between
// boards. This tolerance never relaxes the current-board purchase floor.
function featherTie(cash: number, preferCash: boolean) {
  return preferCash ? Math.min(1, Math.max(1e-5, Math.abs(cash) * 1e-8)) : 1e-5
}
// Prefer the higher cash return now, then the lower count (tried first).
export function betterFeatherReturn(value: number, cash: number, preferCash: boolean) {
  const tie = featherTie(cash, preferCash)
  return value > tie || (preferCash && Math.abs(value) <= tie && cash > 1e-5)
}

type Trial = { cash: number; value: number; active: boolean }

// All alternatives share the same starting bank. Using the value of the
// topped-up bank as the comparison baseline would erase the benefit of XP.
export function chooseFeathers(
  xp: number,
  need: number,
  price: number,
  trial: (rollXP: number, count: number) => Trial,
  preferCash = false,
): Ananke {
  const base = trial(xp, 0)
  const limit = Number.isFinite(price) ? featherLimit(xp, need) : 0
  let alternative: Ananke['alternative']
  for (let n = 1; n <= limit; n++) {
    const candidate = trial(xp + n * ANANKE_XP, n)
    if (!candidate.active) continue
    const valueGain = candidate.value - base.value - n * price
    const cashGain = candidate.cash - base.cash - n * price
    if (
      !alternative ||
      betterFeatherReturn(valueGain - alternative.valueGain, cashGain - alternative.cashGain, preferCash)
    ) {
      alternative = { count: n, valueGain, cashGain }
    }
  }
  if (alternative && Math.abs(alternative.valueGain) <= featherTie(alternative.cashGain, preferCash))
    alternative.valueGain = 0
  const selected =
    alternative && betterFeatherReturn(alternative.valueGain, alternative.cashGain, preferCash)
      ? alternative
      : undefined
  const count = selected?.count ?? 0
  return {
    price,
    count,
    cost: count ? count * price : 0,
    rollXP: xp + count * ANANKE_XP,
    cashGain: selected?.cashGain ?? 0,
    valueGain: selected?.valueGain ?? 0,
    alternative,
  }
}
