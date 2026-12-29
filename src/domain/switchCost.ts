import type { Guide, Phase } from './strategy'

// Compare complete plans. A percentage of a loss must not turn into a bonus.
export function adjustedProfit(profit: number, switches: number, percent: number) {
  return profit - Math.abs(profit) * Math.min(1, (switches * percent) / 100)
}

type Path = { profit: number; action: number; previous?: Path }

// At each XP range, keep the highest gross profit for each last action
// and number of changes. Applying a local penalty at each boundary would
// compound the cost and could miss a better plan with fewer changes.
export function bestSequence(rows: number[][], percent: number) {
  let paths: Path[][] = []
  for (const row of rows) {
    const high = new Float64Array(row.length).fill(-Infinity)
    const next: Path[][] = []
    const max = paths.length
    for (let changes = 0; changes <= max; changes++) {
      let best: Path | undefined, second: Path | undefined
      for (const path of paths[changes - 1] ?? []) {
        if (!path) continue
        if (!best || path.profit > best.profit) {
          second = best
          best = path
        } else if (!second || path.profit > second.profit) second = path
      }
      const layer: Path[] = []
      for (let action = 0; action < row.length; action++) {
        if (!Number.isFinite(row[action])) continue
        const keep = paths[changes]?.[action]
        const change = best?.action === action ? second : best
        const previous = keep && (!change || keep.profit >= change.profit) ? keep : change
        if (!previous && paths.length) continue
        const profit = (previous?.profit ?? 0) + row[action]
        // A cheaper path ending in this action can take the same suffix.
        if (profit <= high[action]) continue
        high[action] = profit
        layer[action] = { profit, action, previous }
      }
      next.push(layer)
    }
    while (next.length && !next.at(-1)!.length) next.pop()
    if (!next.length) return undefined
    paths = next
  }

  let score = -Infinity,
    switches = 0,
    winner: Path | undefined
  for (const [changes, layer] of paths.entries()) {
    // A single range or just the initial and final ranges are free.
    const count = Math.max(0, changes - 1)
    for (const path of layer) {
      if (!path) continue
      const value = adjustedProfit(path.profit, count, percent)
      if (value > score) {
        winner = path
        score = value
        switches = count
      }
    }
  }
  const actions: number[] = []
  for (let path = winner; path; path = path.previous) actions.push(path.action)
  return { actions: actions.reverse(), switches, score }
}

export function sameAction(a: Phase, b: Phase) {
  return (
    a.kind === b.kind &&
    a.id === b.id &&
    a.open === b.open &&
    a.eligible === b.eligible &&
    a.claims === b.claims &&
    a.byType?.join() === b.byType?.join() &&
    a.feathers === b.feathers &&
    a.kismet === b.kismet
  )
}

export type Choice = Pick<Phase, 'id' | 'byType' | 'feathers'>
type Quote = (xp: number, choice: Choice) => { phase: Phase; profit: number }

// Only fix the meter selection and any purchase. Eligibility, claims,
// opening costs and Kismet offers are evaluated at the actual balance.
export function switchPlan(guide: Guide, percent: number, quote: Quote, targets: string[]) {
  const { phases, limit, scale } = guide
  // Include steady targets even when they never win an individual range.
  // Multi-type combinations and feather doses come from the original guide.
  const choices: Choice[] = [{}, ...targets.map((id) => ({ id }))]
  for (const { id, byType, feathers } of phases) {
    if (
      !choices.some(
        (c) => c.id === id && c.byType?.join() === byType?.join() && (c.feathers ?? 0) === (feathers ?? 0),
      )
    )
      choices.push({ id, byType, feathers })
  }
  const actions: Phase[] = []
  const rows = phases.map((range, i) => {
    const row: number[] = []
    const length = range.to - range.from + 1
    // Equal-width strata keep long ranges proportional to their XP span.
    // Always check both edges, including one-XP guarantees.
    const samples = Math.min(32, length)
    // A held guarantee names the pinned reward without selecting it.
    const final = i === phases.length - 1
    const candidates = final ? [range.kind === 'hold' ? {} : range] : choices
    for (const choice of candidates) {
      const first = quote(range.from, choice)
      const action = first.phase
      if (final && !sameAction(range, action)) continue
      if (range.to >= scale && range.to < limit && (action.kind === 'claim' || action.claims)) continue
      const last = length === 1 ? first : quote(range.to, choice)
      if (!sameAction(action, last.phase)) continue
      let sum = 0
      for (let j = 0; j < samples; j++) {
        const x = range.from + Math.floor(((j + 0.5) * length) / samples)
        const trial = x === range.from ? first : x === range.to ? last : quote(x, choice)
        if (!sameAction(action, trial.phase)) {
          sum = -Infinity
          break
        }
        sum += trial.profit
      }
      if (!Number.isFinite(sum)) continue
      let index = actions.findIndex((a) => sameAction(a, action))
      if (index < 0) index = actions.push(action) - 1
      row[index] = (sum / samples) * (length / (limit + 1))
    }
    return row
  })
  const best = bestSequence(rows, percent)
  if (!best) return
  const overrides = phases.flatMap((p, i) => {
    const action = actions[best.actions[i]]
    return sameAction(action, p) ? [] : [{ ...action, from: p.from, to: p.to }]
  })
  return overrides
}
