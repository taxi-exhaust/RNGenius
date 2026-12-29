// Compare every original interval against the full ranking calculation.
// Probe all switch points before display-only chart simplification.
// Both sides use the same frozen prices and future-value model.
import assert from 'node:assert/strict'
import seed from '../src/data/snapshot.json'
import { routes, loot, type Route } from '../src/domain/data'
import { defaults, globalDefaults, type Global, type Settings } from '../src/domain/settings'
import { bonusPreset } from '../src/domain/boosts'
import { calculate } from '../src/domain/calculate'
import { policy, optimize } from '../src/domain/strategy'
import type { Market } from '../src/market/api'

const snapshot = seed as unknown as Market
let checks = 0,
  profiles = 0
function check(page: Route, floor = 'F7', boss = 0, g: Global = globalDefaults, extra: Partial<Settings> = {}) {
  const s = { ...defaults(page, boss, floor), ...extra, discardPercent: 0 }
  const { events, plan, guide } = calculate({ page, boss, floor, g, s }, snapshot, true)
  assert.ok(guide)
  const { scale, limit, phases } = guide
  const compiled = policy(events, Math.max(plan.xp, limit), g, s.planLength, s.meterTarget, s.switchCostPercent)
  const probes = new Set<number>([0, scale - 1, scale, limit])
  for (let i = 1; i <= 4096; i++) {
    probes.add(Math.floor((i * limit) / 4096))
    // A second sequence concentrates probes near the final decision.
    probes.add(limit - Math.ceil((i * i * limit) / (4096 * 4096)))
  }
  assert.equal(scale, plan.goal?.need ?? 1)
  assert.ok(limit >= scale)
  if (limit > scale) {
    assert.ok(!plan.locked)
    const last = phases.at(-1)!
    assert.equal(last.from, limit)
    assert.ok(last.kind === 'claim' || last.claims)
    assert.ok(phases.slice(0, -1).every((p) => p.to < scale || (p.kind !== 'claim' && !p.claims)))
  }
  {
    let start = 0
    for (const p of phases) {
      assert.equal(p.from, start)
      assert.ok(p.to >= p.from)
      probes.add(p.from)
      probes.add(p.to)
      probes.add(Math.floor((p.from + p.to) / 2))
      start = p.to + 1
    }
    assert.equal(start, limit + 1)
  }
  const label = [
    page,
    page === 'slayer' ? loot.slayers[boss].name : page === 'catacombs' ? floor : '',
    g.buyMode,
    g.sellMode,
    g.objective,
    !s.planLength && 'repeated',
    page === 'experimentation' &&
      g.objective === 'long' &&
      (s.allowAnankeLoss ? 'allow payback later' : 'pay now'),
  ]
    .filter(Boolean)
    .join(' ')
  for (const xp of probes) {
    const live = optimize(events, xp, g, s.planLength, compiled)
    const mask = live.decisions.reduce((m, d, i) => m | (d.open ? 1 << i : 0), 0)
    const active = live.decisions.some((d) => d.open && d.selected)
    const missing = live.decisions.some((d, i) => !events[i].disabled && !Number.isFinite(d.cash))
    const hold = page === 'frozen-corpses' && live.locked && live.goal?.ready && !active
    const kind = hold
      ? 'hold'
      : !mask
        ? missing
          ? 'missing'
          : 'skip'
        : !active
          ? 'save'
          : live.decisions.every((d) => !d.open || !d.selected || d.selected.ready)
            ? 'claim'
            : 'target'
    const id = hold ? live.goal?.id : active ? live.selected?.id : undefined
    const band = phases.find((p) => xp >= p.from && xp <= p.to)
    checks++
    if (
      !band ||
      band.kind !== kind ||
      band.id !== id ||
      band.open !== mask ||
      band.byType?.join() !== live.phase.byType?.join() ||
      band.claims !== live.phase.claims ||
      band.feathers !== live.ananke?.count ||
      band.kismet !== live.phase.kismet
    ) {
      assert.fail(JSON.stringify({ profile: label, xp, expected: { kind, id, mask }, band }))
    }
    assert.ok(
      live.decisions.every((d, i) => !d.selected || d.selected.id === (band.byType?.[i] ?? live.selected?.id)),
    )
  }
  console.log(label, probes.size)
  profiles++
}
for (const page of routes) {
  if (page === 'slayer') loot.slayers.forEach((_, i) => check(page, 'F7', i))
  else if (page === 'catacombs') for (const floor of Object.keys(loot.floors)) check(page, floor)
  else check(page)
  check(page, 'F7', 0, { ...globalDefaults, buyMode: 'orders' }, bonusPreset(page, 0, true))
  check(page, 'F7', 0, { ...globalDefaults, sellMode: 'orders' }, { pity: 3, xp: 12345 })
  check(page, 'F7', 0, { ...globalDefaults, buyMode: 'orders', sellMode: 'orders', objective: 'next' })
}
for (const planLength of [32, 0]) {
  const g: Global = {
    ...globalDefaults,
    buyMode: 'orders',
    sellMode: 'orders',
    overrides: { ANANKE_FEATHER: { buy: 30_000_000 }, ENCHANTMENT_FIRST_STRIKE_5: { sell: 110_000_000 } },
  }
  check('experimentation', 'F7', 0, g, { planLength })
  check('experimentation', 'F7', 0, g, { planLength, allowAnankeLoss: false, pity: 3 })
  check('experimentation', 'F7', 0, g, {
    planLength,
    allowAnankeLoss: false,
    match: 98,
    pity: 10,
    pairXP: 1250,
  })
  for (const allowAnankeLoss of [false, true])
    check('experimentation', 'F7', 0, g, {
      planLength,
      meterTarget: 'ENCHANTMENT_FIRST_STRIKE_5',
      allowAnankeLoss,
    })
}
check(
  'experimentation',
  'F7',
  0,
  { ...globalDefaults, objective: 'next' },
  { meterTarget: 'ENCHANTMENT_FIRST_STRIKE_5' },
)
check(
  'experimentation',
  'F7',
  0,
  { ...globalDefaults, overrides: { ANANKE_FEATHER: { buy: 20_000_000 } } },
  { match: 80, pity: 3 },
)
check(
  'experimentation',
  'F7',
  0,
  { ...globalDefaults, objective: 'next', overrides: { ANANKE_FEATHER: { buy: 0 } } },
  { meterTarget: 'DYE_NADESHIKO' },
)
check('catacombs', 'M7', 0, { ...globalDefaults, objective: 'next' }, { meterTarget: 'WITHER_CATALYST' })
for (const secondChest of [true, false]) {
  check(
    'catacombs',
    'M4',
    0,
    { ...globalDefaults, overrides: { KISMET_FEATHER: { buy: 10000 } } },
    { meterTarget: 'SPIRIT_MASK', secondChest },
  )
}
check('frozen-corpses', 'F7', 0, globalDefaults, { meterTarget: 'DYE_FROSTBITTEN', pity: 5 })
check('frozen-corpses', 'F7', 0, globalDefaults, { meterTarget: 'SKELETON_KEY', excluded: 1 })
check('frozen-corpses', 'F7', 0, globalDefaults, { excluded: 8, xp: 4_000_000 })
check('crystal-nucleus', 'F7', 0, globalDefaults, {
  meterTarget: 'DIVAN_ALLOY',
  requirements: { DIVAN_ALLOY: 120345 },
})
check('slayer', 'F7', 0, globalDefaults, { meterTarget: 'WARDEN_HEART', xp: 12345 })
check('frozen-corpses', 'F7', 0, globalDefaults, { meterTarget: 'ONYX_CRYSTAL' })
check('frozen-corpses', 'F7', 0, globalDefaults, { excluded: 7, planLength: 8 })
check('frozen-corpses', 'F7', 0, globalDefaults, { customFairy: true, fairy: 0 })
for (const page of routes) {
  if (page !== 'frozen-corpses') check(page, 'F5', 0, globalDefaults, { planLength: 0 })
}
check('crystal-nucleus', 'F7', 0, globalDefaults, { meterTarget: 'ENCHANTMENT_FORTUNE_4' })
check('catacombs', 'M4', 0, globalDefaults, { meterTarget: 'HOT_POTATO_BOOK' })
console.log('Verified', checks, 'chart decisions across', profiles, 'profiles.')
