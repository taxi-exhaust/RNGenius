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

type Trial = { cash: number; value: number; active: boolean }

// All alternatives share the same starting bank. Using the value of the
// topped-up bank as the comparison baseline would erase the benefit of XP.
export function chooseFeathers(
  xp: number,
  need: number,
  price: number,
  trial: (rollXP: number, count: number) => Trial,
): Ananke {
  const base = trial(xp, 0)
  const limit = Number.isFinite(price) ? featherLimit(xp, need) : 0
  let alternative: Ananke['alternative']
  for (let n = 1; n <= limit; n++) {
    const candidate = trial(xp + n * ANANKE_XP, n)
    if (!candidate.active) continue
    const valueGain = candidate.value - base.value - n * price
    if (!alternative || valueGain > alternative.valueGain + 1e-5) {
      alternative = { count: n, valueGain, cashGain: candidate.cash - base.cash - n * price }
    }
  }
  const selected = alternative && alternative.valueGain > 1e-5 ? alternative : undefined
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
