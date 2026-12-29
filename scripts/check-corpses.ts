// Check both preselection and choosing by observed type. Hold the model's future
// values fixed and independently enumerate the current opening combinations.
import assert from 'node:assert/strict'
import seed from '../src/data/snapshot.json'
import type { Market } from '../src/market/api'
import { calculate } from '../src/domain/calculate'
import { defaults, globalDefaults, type Global, type RunConfig } from '../src/domain/settings'
import { policy, optimize } from '../src/domain/strategy'

const market = seed as unknown as Market
const page = 'frozen-corpses'
const init: RunConfig = {
  page,
  boss: 0,
  floor: 'F7',
  g: globalDefaults,
  // Compare the optimal opening set at each XP before switch costs and chart simplification.
  s: { ...defaults(page, 0, 'F7'), switchCostPercent: 0, discardPercent: 0 },
}
const ids = calculate(init, market).plan.ranking.map((r) => r.id)
const profiles = [
  // Excluding all four types would leave no decision.
  ...Array.from({ length: 15 }, (_, excluded) => ({ excluded, meterTarget: '' })),
  ...ids.map((meterTarget) => ({ excluded: 0, meterTarget })),
]
let combinations = 0,
  probes = 0
for (const sharedTarget of [true, false])
  for (const [i, profile] of profiles.entries()) {
    const s = {
      ...init.s,
      ...profile,
      sharedTarget,
      pity: i % 11,
      planLength: [8, 32, 64, 128][i % 4],
      resourceful: i % 6,
    }
    const g: Global = {
      ...globalDefaults,
      buyMode: i % 2 ? 'instant' : 'orders',
      sellMode: i % 3 ? 'instant' : 'orders',
      objective: i % 6 === 5 ? 'next' : 'long',
    }
    const { events, plan, guide } = calculate({ ...init, s, g }, market, true)
    assert.ok(guide && plan.goal)
    const { phases, limit } = guide
    const compiled = policy(events, limit, g, s.planLength, s.meterTarget)
    const value = compiled.v.at
    if (s.meterTarget) assert.equal(s.meterTarget, plan.goal.id)
    assert.equal(guide.scale, plan.goal.need)
    assert.ok(limit >= guide.scale)
    if (limit > guide.scale) {
      assert.ok(!plan.locked)
      const last = phases.at(-1)!
      assert.equal(last.from, limit)
      assert.ok(last.kind === 'claim' || last.claims)
    }
    assert.equal(phases.at(-1)?.to, limit)
    if (g.objective === 'long')
      assert.ok(plan.average?.converged, JSON.stringify({ profile, average: plan.average }))
    const weight = events.reduce((a, e) => a + e.weight, 0)
    const progress = new Set([0, guide.scale, limit, limit - 1, 1, ...phases.flatMap((r) => [r.from, r.to])])
    for (let j = 1; j < 200; j++) progress.add(Math.floor((j * limit) / 200))
    for (const xp of progress) {
      const live = optimize(events, xp, g, s.planLength, compiled)
      const phase = phases.find((r) => r.from <= xp && xp <= r.to)
      assert.ok(phase)
      assert.equal(phase.open & s.excluded, 0)
      assert.equal(phase.id, live.phase.id)
      assert.equal(phase.open, live.phase.open)
      assert.deepEqual(phase.byType, live.phase.byType)
      assert.equal(phase.claims, live.phase.claims)
      const laneBest = [0, 0, 0, 0]
      const targets = ['', ...(plan.locked ? [s.meterTarget] : ids)]
      let best = -Infinity,
        picked = -Infinity
      for (const id of targets) {
        // Net improvement over skipping each type. Any unavailable opening
        // invalidates all subsets containing that type.
        const score = events.map((e) => {
          if (e.disabled || !e.weight || !Number.isFinite(e.cost)) return -Infinity
          const target = e.goals.find((t) => t.id === id)
          const now = target ? target.eval(Math.min(1, xp / target.need)) : { gain: 0, chance: 0 }
          const miss = value(xp + e.xp)
          const hit = value(Math.max(0, xp - (target?.need ?? 0)) + e.xp)
          const next = (1 - now.chance) * miss + now.chance * hit
          return (e.weight * (e.loot - e.cost + now.gain + next - value(xp))) / weight
        })
        for (const [i, n] of score.entries()) laneBest[i] = Math.max(laneBest[i], n)
        if (!sharedTarget) {
          combinations += 4
          continue
        }
        for (let mask = 0; mask < 16; mask++) {
          let sum = 0
          for (let k = 0; k < 4; k++) if (mask & (1 << k)) sum += score[k]
          best = Math.max(sum, best)
          if (mask === phase.open && (live.selected?.id ?? '') === id) picked = sum
          combinations++
        }
      }
      if (!sharedTarget) {
        best = laneBest.reduce((a, b) => a + b)
        picked = live.decisions.reduce(
          (sum, d, i) => sum + (d.open ? (events[i].weight * d.value) / weight : 0),
          0,
        )
      }
      assert.ok(Math.abs(best - picked) < 0.0001, JSON.stringify({ xp, picked, best, profile, phase }))
      probes++
    }
  }
console.log(
  'Verified',
  probes,
  'XP positions and',
  combinations,
  'combinations across',
  profiles.length,
  'profiles in each target mode.',
)
