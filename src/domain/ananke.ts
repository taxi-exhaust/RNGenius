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
  // Best positive quantity even when the zero-feather action wins.
  alternative?: { count: number; cashGain: number; valueGain: number }
}

// Once every eligible target is full, any further purchase can wait. The cap bounds
// searches for custom requirements (the built-in goals need at most 17).
export function featherLimit(xp: number, need: number) {
  return Math.min(100, Math.max(0, Math.ceil((need - xp) / ANANKE_XP)))
}

// For each future turn compare the costs of reaching higher XP states
// before taking the action. The table stores V(x) − rate × x, so restore
// the added XP's terminal value when moving from x to x + k × 150,000.
export function featherTransitions(
  points: Float64Array,
  locate: (xp: number) => number,
  need: number,
  price: number,
  rate: number,
) {
  const count = featherLimit(0, need)
  const jumps = Array.from({ length: count }, (_, i) => {
    const step = (i + 1) * ANANKE_XP
    const to = new Float64Array(points.length)
    let end = 0
    while (end < points.length && points[end] + i * ANANKE_XP < need) {
      to[end] = locate(points[end] + step)
      end++
    }
    return { to, end, cost: (i + 1) * (price - rate * ANANKE_XP) }
  })
  return (turn: Float64Array) => {
    // All destinations are to the right. Ascending updates keep the source
    // values unmodified even when interpolating between grid points.
    for (let i = 0; i < turn.length && points[i] < need; i++) {
      let best = turn[i]
      for (const jump of jumps) {
        if (i >= jump.end) break
        const at = jump.to[i]
        const lo = Math.floor(at)
        const candidate = turn[lo] + (at - lo) * ((turn[lo + 1] ?? turn[lo]) - turn[lo]) - jump.cost
        if (candidate > best) best = candidate
      }
      turn[i] = best
    }
  }
}

type Trial = { cash: number; value: number; active: boolean }

// All alternatives share the same starting bank. Using the value of the
// topped-up bank as the comparison baseline would erase the benefit of XP.
export function chooseFeathers(
  xp: number,
  need: number,
  price: number,
  trial: (rollXP: number) => Trial,
): Ananke {
  const base = trial(xp)
  const limit = Number.isFinite(price) ? featherLimit(xp, need) : 0
  let alternative: Ananke['alternative']
  for (let n = 1; n <= limit; n++) {
    const candidate = trial(xp + n * ANANKE_XP)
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
