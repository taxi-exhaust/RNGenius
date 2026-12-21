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
  // Only present when XP changes the reroll decision for a possible first
  // offer containing the target. Negative infinity means always keep.
  targetRule?: number
  // Signed change in future rewards if the final target chest is bought.
  purchaseDelta?: number
}

// Following a nearby "keep" instruction leaves the first offer and the
// market quote intact, even when a reroll would pay at the current XP.
export function withoutKismet({ price, appearance, margin, purchaseDelta }: Kismet): Kismet {
  return {
    price,
    appearance,
    margin,
    ...(purchaseDelta !== undefined && { purchaseDelta }),
    threshold: 0,
    retry: 0,
    retryTarget: 0,
    cashGain: 0,
    valueGain: 0,
  }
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
  const stride = target ? 1 : block
  const size = Math.floor(offers.length / stride) + 1
  const probability = new Float64Array(size)
  const value = new Float64Array(size)
  const raw = new Float64Array(target ? size : 0)
  let p = 0,
    v = 0,
    profit = 0
  for (let i = 0; i < offers.length; i++) {
    const offer = offers[i]
    const weight = mass[offer.index] * offer.probability
    p += weight
    v += weight * offer.value
    if (target) profit += weight * offer.profit
    if ((i + 1) % stride === 0) {
      const index = (i + 1) / stride
      probability[index] = p
      value[index] = v
      if (target) raw[index] = profit
    }
  }
  return { offers, probability, value, raw, mass }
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

type Hurdle = {
  evaluate: (profit: number) => { value: number; buy: number }
  inverse: (value: number) => number
}

// H(z) = E[max(0,z-T)] for the other chests' hurdle T, including
// the key. H'(z) gives the probability of buying (ties favor saving).
// For a claim costing -delta XP value, decide on z = profit + delta,
// then remove the XP contribution again to report actual wallet cash.
// H is piecewise linear. Integrate entire sorted ranges whose endpoint
// slopes agree using prefix sums, subdividing only across slope changes.
function purchases(a: Distribution, b: Distribution, mix: number, delta: number, h: Hurdle, end: number) {
  const offers = a.offers
  let cash = 0,
    buy = 0
  function range(lo: number, hi: number) {
    const pa = a.probability[hi] - a.probability[lo]
    const mass = mix ? pa + mix * (b.probability[hi] - b.probability[lo] - pa) : pa
    if (!mass) return
    const first = offers[lo].profit
    const left = h.evaluate(first + delta)
    if (hi - lo > 1) {
      const last = h.evaluate(offers[hi - 1].profit + delta)
      if (left.buy !== last.buy) {
        const mid = (lo + hi) >>> 1
        range(lo, mid)
        range(mid, hi)
        return
      }
    }
    if (!left.buy) return
    const v = a.raw[hi] - a.raw[lo]
    const profit = mix ? v + mix * (b.raw[hi] - b.raw[lo] - v) : v
    cash += mass * left.value + left.buy * (profit - mass * (first + delta))
    buy += mass * left.buy
  }
  if (end) range(0, end)
  return { cash, buy }
}

// Both draws have the same purchase options. On an appearance reset
// the XP debit is sunk after a first hit and cannot be charged again.
export function kismetPolicy(price: number, h: Hurdle, claimOnly: boolean) {
  return function decide(a: Roll, b = a, mix = 0, resetDelta = 0, allowKismet = true) {
    let value = a.value + mix * (b.value - a.value)
    let hit = clamp(a.hit + mix * (b.hit - a.hit))
    const appearance = clamp(a.appearance + mix * (b.appearance - a.appearance))
    const delta = claimOnly ? resetDelta : 0
    const first = a.targets,
      second = b.targets
    if (delta && first && second && appearance) {
      const n = first.offers.length
      const adjusted = purchases(first, second, mix, delta, h, n)
      value += adjusted.cash - (first.value[n] + mix * (second.value[n] - first.value[n]))
      hit = clamp(adjusted.buy, 0, appearance)
    }
    const cashMargin = value - price
    const margin = cashMargin + hit * resetDelta
    const targetMargin = claimOnly ? margin : cashMargin
    let retryMiss = 0,
      retryTarget = 0,
      forgone = 0,
      discarded = 0
    if (allowKismet && a.misses && b.misses && margin > epsilon) {
      const n = below(a.misses.offers, margin)
      if (n) {
        const left = prefix(n, a.misses),
          right = mix ? prefix(n, b.misses) : left
        retryMiss = clamp(left.retry + mix * (right.retry - left.retry), 0, 1 - appearance)
        forgone = left.forgone + mix * (right.forgone - left.forgone)
      }
    }
    let threshold = margin > epsilon ? h.inverse(margin) : 0
    let targetRule: number | undefined
    if (allowKismet && appearance && first && second && targetMargin > epsilon) {
      const cutoff = h.inverse(targetMargin) - delta
      let lo = 0,
        hi = first.offers.length
      while (lo < hi) {
        const m = (lo + hi) >>> 1
        if (h.evaluate(first.offers[m].profit + delta).value < targetMargin - epsilon) lo = m + 1
        else hi = m
      }
      if (lo) {
        retryTarget = clamp(
          first.probability[lo] + mix * (second.probability[lo] - first.probability[lo]),
          0,
          appearance,
        )
        const skipped = purchases(first, second, mix, delta, h, lo)
        forgone += skipped.cash
        discarded = skipped.buy
      }
      if (appearance === 1) threshold = cutoff
      else if (lo !== below(first.offers, margin)) targetRule = cutoff
    }
    if (appearance && first && targetMargin <= epsilon && below(first.offers, margin)) targetRule = -Infinity
    const retry = retryMiss + retryTarget
    const cashGain = retry ? retry * cashMargin - forgone : 0
    const extraHits = claimOnly ? retry * hit - discarded : retryMiss * hit
    const chance = clamp(hit + extraHits)
    const valueGain = cashGain + extraHits * resetDelta
    return {
      cash: value + cashGain,
      chance: 1 - chance < 1e-12 ? 1 : chance,
      appearance,
      kismet: {
        price,
        appearance,
        margin,
        threshold: retry ? threshold : 0,
        retry,
        retryTarget,
        cashGain,
        valueGain,
        targetRule: retry ? targetRule : undefined,
        ...(delta !== 0 && { purchaseDelta: delta }),
      } satisfies Kismet,
    }
  }
}
