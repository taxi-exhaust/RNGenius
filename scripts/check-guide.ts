// Compare the no-input policy chart against the full ranking calculation.
// The probes are independent of the chart scan and include every displayed
// boundary. Both sides use the same frozen prices and future-value model.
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
  const s = { ...defaults(page, boss, floor), ...extra }
  const { events, plan, guide } = calculate({ page, boss, floor, g, s }, snapshot, true)
  assert.ok(guide)
  const { limit, phases } = guide
  const compiled = policy(events, limit, g, s.planLength)
  const probes = new Set<number>([0, limit])
  for (let i = 1; i <= 4096; i++) {
    probes.add(Math.floor((i * limit) / 4096))
    probes.add(Math.floor((i * (plan.goal?.need ?? limit)) / 4096))
  }
  for (const rows of phases) {
    let start = 0
    for (const p of rows) {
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
  ]
    .filter(Boolean)
    .join(' ')
  for (const xp of probes) {
    const live = optimize(events, xp, g, s.planLength, compiled)
    live.decisions.forEach((d, i) => {
      const kind = !Number.isFinite(d.cash)
        ? 'missing'
        : !d.open
          ? 'skip'
          : !d.selected
            ? 'save'
            : d.selected.ready
              ? 'claim'
              : 'target'
      const id = d.open ? d.selected?.id : undefined
      const band = phases[i].find((p) => xp >= p.from && xp <= p.to)
      checks++
      if (!band || band.kind !== kind || band.id !== id) {
        assert.fail(JSON.stringify({ profile: label, lane: i, xp, expected: { kind, id }, band }))
      }
    })
  }
  console.log(label, probes.size * phases.length)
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
console.log('Verified', checks, 'chart decisions across', profiles, 'profiles.')
