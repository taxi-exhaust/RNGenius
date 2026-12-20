import type { Decision, Encounter, Plan } from './strategy'

export type Earnings = {
  base: number
  target: number
  cash: number
  progress: number
  total: number
}

// The decision's cash already includes the selected drop. Future XP is a
// marginal change, including the risk of a reset. Adding the full bank or
// adding the drop a second time would overstate what this action earns.
export function actionEarnings(d: Decision): Earnings {
  const target = d.selected?.gain ?? 0
  return { base: d.cash - target, target, cash: d.cash, progress: d.progressValue, total: d.value }
}

// For a known type show the value of opening it. For the shared Frozen Corpses
// summary apply that same decision only to types the strategy actually opens.
// Keeping the skipped weights in the denominator yields a per-encounter figure.
export function planEarnings(events: Pick<Encounter, 'weight'>[], plan: Pick<Plan, 'decisions'>): Earnings {
  if (events.length === 1) return actionEarnings(plan.decisions[0])
  const weight = events.reduce((sum, e) => sum + e.weight, 0)
  const result: Earnings = { base: 0, target: 0, cash: 0, progress: 0, total: 0 }
  if (!weight) return result
  for (const [i, d] of plan.decisions.entries()) {
    if (!d.open || !events[i].weight) continue
    const frequency = events[i].weight / weight
    const row = actionEarnings(d)
    for (const k of Object.keys(result) as (keyof Earnings)[]) result[k] += frequency * row[k]
  }
  return result
}
