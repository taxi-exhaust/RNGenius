import { globalDefaults } from './settings'
import { clamp, policy, nextXP, type Encounter, type Plan } from './strategy'

export interface Path {
  xp: number
  value: number
  cash: number
  endXP: number
  step?: {
    index: number
    id?: string
    chance: number
    net: number
    progressValue: number
    hit?: Path
    miss: Path
  }
}

export function validShaft(counts: number[]) {
  const size = counts.reduce((sum, n) => sum + n, 0)
  return (
    counts.length === 4 &&
    counts.every((n) => Number.isInteger(n) && n >= 0) &&
    size <= 4 &&
    (!counts[3] || size === 1)
  )
}

// The player knows the entire current mineshaft. Unlike future encounters,
// these bodies can be opened in any order. Solve every remaining multiset at
// each reachable XP, branching on target hits. A stop leaves every remaining
// key unspent. Only the continuation *outside* this shaft needs interpolation.
export function planMineshaft(events: Encounter[], plan: Plan, counts: number[]) {
  if (!validShaft(counts)) throw Error('Invalid mineshaft')
  const count = counts.reduce((sum, x) => sum + x, 0)
  const max = counts.reduce((total, x, i) => total + x * events[i].xp, plan.xp)
  const remaining = Math.max(1, plan.horizon - count + 1)
  const future = policy(events, max, globalDefaults, remaining, plan.locked ? plan.goal?.id : undefined).v
  const states = new Map<string, Path>()
  function solve(left: number[], xp: number): Path {
    if (!left.some(Boolean)) return { xp, value: future.at(xp), cash: 0, endXP: xp }
    const key = left.join('') + '@' + xp
    const saved = states.get(key)
    if (saved) return saved
    let best: Path = { xp, value: future.at(xp), cash: 0, endXP: xp }
    for (let i = 0; i < 4; i++) {
      const e = events[i]
      if (left[i] === 0 || e.disabled || !Number.isFinite(e.cost)) continue
      const rest = left.slice()
      rest[i]--
      const miss = solve(rest, xp + e.xp)
      const offer = (gain: number, prob: number, id?: string, hit?: Path) => {
        const net = e.loot - e.cost + gain
        const follow = hit ?? miss
        const value = net + (1 - prob) * miss.value + prob * follow.value
        const cash = net + (1 - prob) * miss.cash + prob * follow.cash
        const tie = Math.abs(value - best.value) < 1e-6
        if (value > best.value + 1e-6 || (tie && cash > best.cash + 1e-6)) {
          const endXP = (1 - prob) * miss.endXP + prob * follow.endXP
          // Use the same outside-shaft continuation for every step. These
          // changes telescope to the exit XP value minus the starting value.
          const bank = future.at(xp)
          const progressValue = (1 - prob) * (future.at(miss.xp) - bank) + prob * (future.at(follow.xp) - bank)
          best = { xp, value, cash, endXP, step: { index: i, id, chance: prob, net, progressValue, hit, miss } }
        }
      }
      const redeem = plan.goal && xp >= plan.goal.need && (plan.locked || plan.goal.valuePerXP > 0)
      if (!redeem || !e.goals.some((t) => t.id === plan.goal?.id)) offer(0, 0)
      for (const goal of e.goals) {
        if ((redeem || plan.locked) && goal.id !== plan.goal?.id) continue
        const { chance, gain } = goal.eval(clamp(xp / goal.need))
        if (chance === 0) continue
        const hit = solve(rest, nextXP(xp, e.xp, goal.need, true))
        offer(gain, chance, goal.id, hit)
      }
    }
    states.set(key, best)
    return best
  }
  const path = solve(counts, plan.xp)
  return {
    path,
    counts,
    increment: path.value - future.at(plan.xp),
    missing: counts
      .map((n, i) => (n && !events[i].disabled && !Number.isFinite(events[i].cost) ? i : -1))
      .filter((i) => i >= 0),
  }
}
