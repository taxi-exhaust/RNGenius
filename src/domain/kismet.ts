import { clamp } from './strategy'

// All values are incremental to the best purchases from the other chests.
// Cutoffs use the actual first offer's net profit in coins.
export type Kismet = {
  price: number
  appearance: number
  margin: number
  threshold: number
  retry: number
  retryTarget: number
  cashGain: number
  valueGain: number
  // Separate cutoff after seeing the target, only if it changes a decision.
  // A zero cutoff means keep the first offer.
  targetRule?: number
}

export type Offer = {
  index: number
  probability: number
  variant: number
  profit: number
  value: number
  dyed: boolean
}
export type Roll = {
  value: number
  appearance: number
  misses?: Distribution
  targets?: Distribution
}

type Distribution = ReturnType<typeof distribution>
const block = 16
const epsilon = 1e-7

// The offers are sorted by net profit. Shared terminal masses and sparse
// prefix sums avoid copying every shard/dye variant for each meter sample.
export function distribution(offers: Offer[], mass: Float64Array) {
  const size = Math.floor(offers.length / block) + 1
  const probability = new Float64Array(size)
  const value = new Float64Array(size)
  let p = 0,
    v = 0
  for (let i = 0; i < offers.length; i++) {
    const offer = offers[i]
    const weight = mass[offer.index] * offer.probability
    p += weight
    v += weight * offer.value
    if ((i + 1) % block === 0) {
      const index = (i + 1) / block
      probability[index] = p
      value[index] = v
    }
  }
  return { offers, probability, value, mass }
}

function prefix(n: number, dist: Distribution) {
  const start = Math.floor(n / block)
  let retry = dist.probability[start]
  let forgone = dist.value[start]
  for (let i = start * block; i < n; i++) {
    const offer = dist.offers[i]
    const weight = dist.mass[offer.index] * offer.probability
    retry += weight
    forgone += weight * offer.value
  }
  return { retry, forgone }
}

function below(offers: Offer[], margin: number) {
  if (margin <= epsilon) return 0
  let lo = 0,
    hi = offers.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (offers[mid].value < margin - epsilon) lo = mid + 1
    else hi = mid
  }
  return lo
}

// Interpolate the mass and the value of the first offers we would give up.
function rerolls(
  a: Distribution | undefined,
  b: Distribution | undefined,
  mix: number,
  margin: number,
  limit: number,
) {
  const count = a && b && limit > 0 ? below(a.offers, margin) : 0
  if (!count || !a || !b) return { count, retry: 0, forgone: 0 }
  const left = prefix(count, a)
  const right = mix ? prefix(count, b) : left
  return {
    count,
    retry: clamp(left.retry + mix * (right.retry - left.retry), 0, limit),
    forgone: left.forgone + mix * (right.forgone - left.forgone),
  }
}

export function kismetPolicy(price: number, inverse: (value: number) => number) {
  const cutoff = (margin: number) => (margin > epsilon ? inverse(margin) : 0)
  return function decide(a: Roll, b = a, mix = 0, resetDelta = 0, allowKismet = true) {
    const value = a.value + mix * (b.value - a.value)
    const appearance = clamp(a.appearance + mix * (b.appearance - a.appearance))
    // After a first hit, XP is already spent. Only rerolling a miss
    // can change the probability of spending XP on this run.
    const cashMargin = value - price
    const margin = appearance === 1 ? cashMargin : cashMargin + appearance * resetDelta
    const misses = rerolls(a.misses, b.misses, mix, margin, allowKismet ? 1 - appearance : 0)
    const targets = rerolls(a.targets, b.targets, mix, cashMargin, allowKismet ? appearance : 0)
    const retry = misses.retry + targets.retry
    const extraHits = misses.retry * appearance
    const chance = clamp(appearance + extraHits)
    const cashGain = retry ? retry * cashMargin - (misses.forgone + targets.forgone) : 0
    const separate =
      retry > 0 &&
      appearance > 0 &&
      a.targets &&
      margin !== cashMargin &&
      targets.count !== below(a.targets.offers, margin)
    return {
      cash: value + cashGain,
      chance: 1 - chance < 1e-12 ? 1 : chance,
      appearance,
      kismet: {
        price,
        appearance,
        margin,
        threshold: retry ? cutoff(margin) : 0,
        retry,
        retryTarget: targets.retry,
        cashGain,
        valueGain: cashGain + extraHits * resetDelta,
        targetRule: separate ? cutoff(cashMargin) : undefined,
      } satisfies Kismet,
    }
  }
}
