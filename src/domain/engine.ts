import { calculate } from './calculate'
import type { RunConfig } from './settings'
import type { Market } from '../market/api'

export type Job = { config: RunConfig; market: Market; includeGuide?: boolean; includeShaft?: boolean }
export function run({ config, market, includeGuide, includeShaft }: Job) {
  const { events, plan, guide, shaft, ids, drops, bonusXP, charge } = calculate(
    config,
    market,
    includeGuide,
    includeShaft,
  )
  // Strip closures before sending results through postMessage.
  return {
    events: events.map(({ goals: _, chestDrops: __, ...e }) => e),
    plan,
    guide,
    shaft,
    ids,
    drops,
    bonusXP,
    charge,
  }
}
export type Summary = ReturnType<typeof run>
