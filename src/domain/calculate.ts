import type { Market } from '../market/api'
import { pricing, type Pricing } from '../market/pricing'
import { dyeEffect } from '../market/rotation'
import { catacombs } from './dungeons'
import { loot } from './data'
import { dropOdds } from './drops'
import { experiment, slayer } from './independent'
import { frozen, nucleus } from './pools'
import { enabled, type RunConfig } from './settings'
import { forecast, optimize, policy, requirement, type Guide } from './strategy'
import { planMineshaft } from './mineshaft'
// Chest distributions are expensive and independent of the stored progress.
// The worker keeps just one floor in memory while the user changes XP or Pity.
let lastFloor: { key: string; events: ReturnType<typeof catacombs> } | undefined
function dungeon(config: RunConfig, prices: Pricing, market: Market) {
  const { floor, s, g } = config
  const key = JSON.stringify([
    floor,
    {
      ...s,
      xp: 0,
      pity: 0,
      meterTarget: loot.floors[floor].manualTargets?.[s.meterTarget] ? s.meterTarget : null,
      planLength: 0,
      switchCostPercent: 0,
      discardPercent: 0,
      juice: 0,
      juiceXP: 0,
    },
    { ...g, lang: null, objective: null, autoAuction: null },
    market,
  ])
  if (lastFloor?.key !== key) lastFloor = { key, events: catacombs(floor, { ...s, pity: 0 }, prices, market) }
  return lastFloor.events.map((e) => ({ ...e, xp: e.xp * (1 + s.pity / 100) }))
}

// The same activity, prices and modifiers produce a single policy for the
// whole XP range. Moving the cursor, editing XP or switching a corpse must not
// incur another full policy build. Keep only the most recent policy per worker.
let lastPolicy:
  | {
      key: string
      limit: number
      compiled: ReturnType<typeof policy>
      guide?: Guide
    }
  | undefined
export function calculate(
  { page, boss, floor, g, s }: RunConfig,
  market: Market,
  includeGuide = false,
  includeShaft = false,
) {
  s = { ...s, dye: dyeEffect(market, page, boss, floor, s).multiplier }
  const prices = pricing(market, g, s.pricePerMote)
  const events =
    page === 'catacombs'
      ? dungeon({ page, boss, floor, g, s }, prices, market)
      : page === 'slayer'
        ? slayer(boss, s, prices, market)
        : page === 'crystal-nucleus'
          ? nucleus(s, prices)
          : page === 'experimentation'
            ? experiment(s, prices, enabled(market, g.derpy, 'MOAR SKILLZ'))
            : frozen(s, prices)
  // Juice is an explicit top-up. Ananke is a strategy choice made from
  // this balance and must not move the saved slider or its minimum.
  const bonusXP = s.juice * s.juiceXP
  const xp = s.xp + bonusXP
  const corpses = page === 'frozen-corpses'
  const key = JSON.stringify([
    page,
    boss,
    floor,
    {
      ...s,
      xp: 0,
      discardPercent: 0,
      focus: 0,
      shaft: null,
      juice: 0,
      juiceXP: 0,
      planLength: corpses ? 0 : s.planLength,
    },
    { ...g, lang: null, autoAuction: null },
    market,
  ])
  // A larger manual balance can widen the grid and change interpolation.
  // Restore the regular grid on return, but reuse it throughout the chart.
  const balance = corpses || g.objective === 'next' ? 0 : xp
  if (lastPolicy?.key !== key || Math.max(balance, lastPolicy.compiled.coverage) !== lastPolicy.limit) {
    const compiled = policy(events, balance, g, s.planLength, s.meterTarget, s.switchCostPercent)
    lastPolicy = { key, limit: Math.max(balance, compiled.coverage), compiled }
  }
  const { compiled } = lastPolicy
  const plan = optimize(events, xp, g, s.planLength, compiled)
  if (includeGuide && !lastPolicy.guide) lastPolicy.guide = forecast(events, plan, compiled.v)
  const guide = includeGuide ? lastPolicy.guide : undefined
  const shaft = corpses && includeShaft ? planMineshaft(events, plan, s.shaft, compiled.v) : undefined
  const charge = plan.ananke?.cost ?? 0
  const ids = new Set<string>()
  for (const event of events) {
    for (const entry of event.parts)
      if (!['powder', 'mithril', 'gemstone', 'bits'].includes(entry.id)) ids.add(entry.id)
    for (const entry of event.expenses)
      if (!['motes', 'bits', 'quest', 'pass'].includes(entry.id)) ids.add(entry.id)
    for (const id of event.required ?? []) ids.add(id)
  }
  const drops = dropOdds(events, plan.ananke?.rollXP ?? xp)
  if (plan.ananke)
    for (const row of plan.ranking) {
      const source = drops[row.id]?.sources[0]
      if (source) source.selected = source.chance !== undefined || row.ready ? row.chance : undefined
    }
  // A lower-rank run may show a reward that is a valid floor target, but
  // cannot use the meter now. Keep its known threshold out of the optimizer.
  if (page === 'catacombs') {
    for (const [id, base] of Object.entries(loot.floors[floor].targets)) {
      if (drops[id]) drops[id].need = requirement(s, id, base)
    }
  }
  return { events, plan, guide, shaft, prices, ids: [...ids], drops, bonusXP, charge }
}
export type Result = ReturnType<typeof calculate>
