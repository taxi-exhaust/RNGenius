import type { Market } from '../market/api'
import { pricing, type Pricing } from '../market/pricing'
import { dyeEffect } from '../market/rotation'
import { catacombs } from './dungeons'
import { loot } from './data'
import { dropOdds } from './drops'
import { experiment, slayer } from './independent'
import { frozen, nucleus } from './pools'
import { enabled, type RunConfig } from './settings'
import { adjustedGuide, forecast, optimize, planningRange, policy, requirement, type Guide } from './strategy'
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
      guide: Guide
      adjusted?: { percent: number; guide: Guide }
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
  const needsGuide = includeGuide || s.discardPercent > 0
  const key = needsGuide
    ? JSON.stringify([
        page,
        boss,
        floor,
        { ...s, xp: 0, discardPercent: 0, focus: 0, shaft: null, juice: 0, juiceXP: 0 },
        { ...g, lang: null, autoAuction: null },
        market,
      ])
    : ''
  const limit = Math.max(planningRange(events, s.meterTarget), xp)
  let cached = needsGuide && lastPolicy?.key === key && lastPolicy.limit === limit ? lastPolicy : undefined
  const compiled = cached?.compiled ?? policy(events, limit, g, s.planLength, s.meterTarget)
  const initial = cached ? undefined : optimize(events, xp, g, s.planLength, compiled)
  if (needsGuide && initial) {
    cached = { key, limit, compiled, guide: forecast(events, initial, compiled.v) }
    lastPolicy = cached
  }
  let strategy = cached?.guide
  if (cached && s.discardPercent > 0) {
    const percent = s.discardPercent
    if (cached.adjusted?.percent !== percent)
      cached.adjusted = { percent, guide: adjustedGuide(events, cached.guide, percent, compiled.v) }
    strategy = cached.adjusted.guide
  }
  // Only constrain a choice in the absorbed portion. Keep the exact full
  // meter and any overflow untouched, including when a guide isn't requested.
  const inherited =
    strategy?.discarded && xp < strategy.limit
      ? strategy.phases.find(
          (p) =>
            p.sourceFrom !== undefined &&
            xp >= p.from &&
            xp < p.to + 1 &&
            (xp < p.sourceFrom || xp >= p.sourceTo! + 1),
        )
      : undefined
  const plan = initial && !inherited ? initial : optimize(events, xp, g, s.planLength, compiled, inherited)
  const guide = includeGuide ? strategy : undefined
  const shaft = page === 'frozen-corpses' && includeShaft ? planMineshaft(events, plan, s.shaft) : undefined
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
