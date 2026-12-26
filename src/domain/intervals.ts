import type { Phase } from './strategy'

/** Reassign short ranges without changing the action at the full meter. */
export function redistributeIntervals(
  phases: readonly Phase[],
  limit: number,
  percent: number,
  scale = limit,
): { phases: Phase[]; discarded: number } {
  const last = phases.at(-1)
  const count = phases.length - (last?.from === limit ? 1 : 0)
  if (!last || count < 2 || percent <= 0) return { phases: phases.slice(), discarded: 0 }

  // Measure every original range before redistributing any XP. A tie for
  // longest goes to the first range, and 100% contributes no extra length.
  const kept: Phase[] = []
  let longest = phases[0]
  let maxLength = 0
  for (let i = 0; i < count; i++) {
    const phase = phases[i]
    const length = (phases[i + 1]?.from ?? limit) - phase.from
    // The reference action can now be inside the chart. Even a single
    // XP at that mark must survive a large discard threshold.
    const reference = scale < limit && phase.from <= scale && scale <= phase.to
    if (reference || (100 * length) / scale >= percent) kept.push(phase)
    if (length > maxLength) {
      longest = phase
      maxLength = length
    }
  }
  if (!kept.length) kept.push(longest)

  const result: Phase[] = []
  let from = 0
  for (const [i, phase] of kept.entries()) {
    const right = kept[i + 1]
    // Split each entire gap once, giving the left action the odd XP.
    const to = right ? Math.ceil((phase.to + 1 + right.from) / 2) - 1 : phase.to === limit ? limit : limit - 1
    const previous = result.at(-1)
    // A discarded alternative can leave identical Superpairs cards on
    // either side. Keep one card, without touching the original guide.
    if (
      phase.feathers !== undefined &&
      previous?.feathers === phase.feathers &&
      previous.kind === phase.kind &&
      previous.id === phase.id &&
      previous.open === phase.open &&
      previous.eligible === phase.eligible &&
      previous.missing === phase.missing
    ) {
      result[result.length - 1] = {
        ...previous,
        to,
        sourceFrom: previous.sourceFrom ?? previous.from,
        sourceTo: phase.to,
      }
    } else {
      result.push(
        from === phase.from && to === phase.to
          ? phase
          : { ...phase, from, to, sourceFrom: phase.from, sourceTo: phase.to },
      )
    }
    from = to + 1
  }

  if (last.from === limit) result.push(last)
  else if (last.to === limit && from === limit) {
    // The final ordinary range was discarded, but its last observation is
    // still the exact full-meter action, including the final Kismet cutoff.
    const endpoint = { ...last, from: limit }
    if (endpoint.endCutoff !== undefined) {
      endpoint.cutoff = endpoint.endCutoff
      delete endpoint.endCutoff
    }
    result.push(endpoint)
  }
  return { phases: result, discarded: count - kept.length }
}
