import { clamp } from './strategy'

// All values are incremental to the best purchases from the other chests.
// Cutoffs and ranges use the actual first offer's net profit in coins.
export type Kismet = {
  price: number
  appearance: number
  margin: number
  threshold: number
  retry: number
  retryTarget: number
  cashGain: number
  valueGain: number
  // Only present when the XP cost changes the decision for a possible first
  // offer containing the target. A zero cutoff means always keep that offer.
  targetRule?: number | [number, number][]
}

// Following a nearby "keep" instruction leaves the first offer and the
// market quote intact, even when a reroll would pay at the current XP.
export function withoutKismet({ price, appearance, margin }: Kismet): Kismet {
  return { price, appearance, margin, threshold: 0, retry: 0, retryTarget: 0, cashGain: 0, valueGain: 0 }
}

export type Offer = {
  index: number
  probability: number
  variant: number
  profit: number
  value: number
  buy: number
  dyed: boolean
}
export type Roll = {
  value: number
  hit: number
  appearance: number
  misses?: Distribution
  targets?: Distribution
}

type Distribution = ReturnType<typeof distribution>
const block = 16
const epsilon = 1e-7

// The offers are sorted by net profit. Shared terminal masses and sparse
// prefix sums avoid copying every shard/dye variant for each meter sample.
export function distribution(offers: Offer[], mass: Float64Array, target = false) {
  const size = Math.floor(offers.length / block) + 1
  const probability = new Float64Array(size)
  const value = new Float64Array(size)
  const purchases = new Float64Array(target ? size : 0)
  let p = 0,
    v = 0,
    bought = 0
  for (let i = 0; i < offers.length; i++) {
    const offer = offers[i]
    const weight = mass[offer.index] * offer.probability
    p += weight
    v += weight * offer.value
    if (target) bought += weight * offer.buy
    if ((i + 1) % block === 0) {
      const index = (i + 1) / block
      probability[index] = p
      value[index] = v
      if (target) purchases[index] = bought
    }
  }
  return { offers, probability, value, purchases, mass }
}

function prefix(n: number, dist: Distribution) {
  const start = Math.floor(n / block)
  let retry = dist.probability[start]
  let forgone = dist.value[start]
  let discarded = dist.purchases[start] ?? 0
  for (let i = start * block; i < n; i++) {
    const offer = dist.offers[i]
    const weight = dist.mass[offer.index] * offer.probability
    retry += weight
    forgone += weight * offer.value
    if (dist.purchases.length) discarded += weight * offer.buy
  }
  return { retry, forgone, discarded }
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

// A first target can consume XP only when bought (claim mode). Both the
// cash value and purchase probability increase with profit, but their sum
// weighted by a negative reset delta need not. Bound whole sorted blocks by
// their endpoints, splitting only ambiguous ones. Adjacent runs coalesce.
type Runs = [number, number][]
function targetRuns(
  offers: Offer[],
  margin: number,
  delta: number,
  lo = 0,
  hi = offers.length,
  runs: Runs = [],
): Runs {
  if (lo === hi) return runs
  const first = offers[lo],
    last = offers[hi - 1]
  const low = (delta < 0 ? last.buy : first.buy) * delta
  const high = (delta < 0 ? first.buy : last.buy) * delta
  if (first.value + low >= margin - epsilon) return runs
  if (last.value + high >= margin - epsilon) {
    if (low !== high) {
      const mid = (lo + hi) >>> 1
      targetRuns(offers, margin, delta, lo, mid, runs)
      return targetRuns(offers, margin, delta, mid, hi, runs)
    }
    // With a fixed purchase chance the decision is monotone. Most high
    // value offers are always bought and take this fast path.
    hi = Math.min(hi, below(offers, margin - low))
    if (hi <= lo) return runs
  }
  const previous = runs[runs.length - 1]
  if (previous && previous[1] === lo) previous[1] = hi
  else runs.push([lo, hi])
  return runs
}

// Keep cash purchases consistent with the key planner. A replacement has
// the same meter odds, including at a guarantee. A meter spent on appearance
// cannot be refunded or spent twice. In claim mode, only the final offer can
// spend it. Interpolate the roll probabilities before testing the decision.
export function kismetPolicy(price: number, inverse: (value: number) => number, claimOnly: boolean) {
  return function decide(a: Roll, b = a, mix = 0, resetDelta = 0, allowKismet = true) {
    const value = a.value + mix * (b.value - a.value)
    const hit = clamp(a.hit + mix * (b.hit - a.hit))
    const appearance = clamp(a.appearance + mix * (b.appearance - a.appearance))
    const cashMargin = value - price
    const margin = cashMargin + hit * resetDelta
    let retryMiss = 0,
      retryTarget = 0,
      forgone = 0,
      discarded = 0
    let targetRule: Kismet['targetRule']
    if (allowKismet && margin > epsilon && a.misses && b.misses) {
      const end = below(a.misses.offers, margin)
      if (end) {
        const first = prefix(end, a.misses)
        const second = mix ? prefix(end, b.misses) : first
        retryMiss = clamp(first.retry + mix * (second.retry - first.retry), 0, 1 - appearance)
        forgone = first.forgone + mix * (second.forgone - first.forgone)
      }
    }
    // With an immediate reset a first hit has already paid the XP cost,
    // so the continuation cancels out of the comparison on that branch.
    const targetMargin = claimOnly ? margin : cashMargin
    const delta = claimOnly ? resetDelta : 0
    if (allowKismet && appearance && a.targets && b.targets && Number.isFinite(price)) {
      const offers = a.targets.offers
      const runs = targetRuns(offers, targetMargin, delta)
      for (const [lo, hi] of runs) {
        for (const end of lo ? [hi, lo] : [hi]) {
          const first = prefix(end, a.targets)
          const second = mix ? prefix(end, b.targets) : first
          const sign = end === hi ? 1 : -1
          retryTarget += sign * (first.retry + mix * (second.retry - first.retry))
          forgone += sign * (first.forgone + mix * (second.forgone - first.forgone))
          discarded += sign * (first.discarded + mix * (second.discarded - first.discarded))
        }
      }
      retryTarget = clamp(retryTarget, 0, appearance)
      // A single visible cutoff suffices whenever it gives the right action
      // for every possible target offer. Otherwise show the affected branch.
      if (resetDelta && (retryTarget || retryMiss)) {
        const normal = below(offers, margin)
        const end = runs[0]?.[1] ?? 0
        if (appearance === 1 || runs.length > 1 || runs[0]?.[0] || end !== normal) {
          const adjusted = end ? targetMargin - offers[end - 1].buy * delta : 0
          if (!end || (runs.length === 1 && !runs[0][0] && below(offers, adjusted) === end))
            targetRule = end ? inverse(adjusted) : 0
          else targetRule = runs.map(([lo, hi]) => [offers[lo].profit, offers[hi - 1].profit])
        }
      }
    }
    const retry = retryMiss + retryTarget
    const cashGain = retry ? retry * cashMargin - forgone : 0
    const extraHits = claimOnly ? retry * hit - discarded : retryMiss * hit
    const chance = clamp(hit + extraHits)
    const valueGain = cashGain + extraHits * resetDelta
    let threshold = retry && margin > epsilon ? inverse(margin) : 0
    if (appearance === 1 && typeof targetRule === 'number') {
      threshold = targetRule
      targetRule = undefined
    }
    return {
      cash: value + cashGain,
      chance: 1 - chance < 1e-12 ? 1 : chance,
      appearance,
      kismet: { price, appearance, margin, threshold, retry, retryTarget, cashGain, valueGain, targetRule },
    }
  }
}
