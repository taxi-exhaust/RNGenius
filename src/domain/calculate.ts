import type { Market } from '../market/api'
import { pricing, type Pricing } from '../market/pricing'
import { dyeEffect } from '../market/rotation'
import { catacombs } from './dungeons'
import { loot } from './data'
import { dropOdds } from './drops'
import { experiment, slayer } from './independent'
import { frozen, nucleus } from './pools'
import { enabled, type RunConfig } from './settings'
import { forecast, optimize, planningRange, policy, requirement, type Guide } from './strategy'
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
let lastPolicy: { key: string; limit: number; compiled: ReturnType<typeof policy>; guide: Guide } | undefined
export function calculate(
  { page, boss, floor, g, s, previewXP }: RunConfig,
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
  const bonusXP = (page === 'experimentation' ? s.feathers * 150000 : 0) + s.juice * s.juiceXP
  const charge = page === 'experimentation' && s.feathers ? prices.buy('ANANKE_FEATHER', s.feathers) : 0
  // Unpriced top-ups cannot fund a recommendation. Finite charges are
  // applied only to the current action after the repeating policy is solved.
  const unpricedTopUp = !Number.isFinite(charge)
  if (unpricedTopUp) events[0].cost = Infinity
  const stored = s.xp + bonusXP
  const xp = previewXP ?? stored
  const key = includeGuide
    ? JSON.stringify([
        page,
        boss,
        floor,
        { ...s, xp: 0, focus: 0, shaft: null, juice: 0, juiceXP: 0, feathers: 0 },
        unpricedTopUp,
        { ...g, lang: null, autoAuction: null },
        market,
      ])
    : ''
  const limit = Math.max(planningRange(events, s.meterTarget), stored, xp)
  let cached = includeGuide && lastPolicy?.key === key && lastPolicy.limit === limit ? lastPolicy : undefined
  const compiled = cached?.compiled ?? policy(events, limit, g, s.planLength, s.meterTarget)
  const plan = optimize(events, xp, g, s.planLength, compiled)
  if (includeGuide && !cached) {
    cached = { key, limit, compiled, guide: forecast(events, plan, compiled.v) }
    lastPolicy = cached
  }
  const guide = cached?.guide
  const shaft = page === 'frozen-corpses' && includeShaft ? planMineshaft(events, plan, s.shaft) : undefined
  if (charge > 0) {
    // Feathers are a one-off top-up, never charged to a future repeat experiment.
    events[0].cost += charge
    events[0].expenses.push({ id: 'ANANKE_FEATHER', amount: charge, quantity: s.feathers })
    plan.decisions[0].cash -= charge
    plan.decisions[0].value -= charge
    if (plan.decisions[0].open) plan.expected -= charge
  }
  const ids = new Set<string>()
  for (const event of events) {
    for (const entry of event.parts)
      if (!['powder', 'mithril', 'gemstone', 'bits'].includes(entry.id)) ids.add(entry.id)
    for (const entry of event.expenses)
      if (!['motes', 'bits', 'quest', 'pass'].includes(entry.id)) ids.add(entry.id)
    for (const id of event.required ?? []) ids.add(id)
  }
  const drops = dropOdds(events, xp)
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
