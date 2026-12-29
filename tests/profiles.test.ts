import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { routes } from '../src/domain/data'
import { persist } from '../src/domain/settings'
import { defaultLanguage, languages } from '../src/i18n'
import {
  readPreferences,
  readProfile,
  saveProfile,
  updateProfile,
  splitModes,
  type Profile,
} from '../src/domain/profiles'

function storage(t: TestContext) {
  const values = new Map<string, string>()
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
}

test('The slider and stored XP can reach a custom meter limit without losing progress on reload', (t) => {
  storage(t)
  const { initial } = readPreferences()
  const read = () => readProfile('catacombs', 0, 'M4', initial)
  const xp = 1e12
  saveProfile('catacombs', 0, 'M4', { ...read(), xp, requirements: { SPIRIT_MASK: xp } })
  const saved = read()
  assert.equal(saved.xp, xp)
  assert.equal(saved.requirements.SPIRIT_MASK, xp)
  persist('M4', { xp: xp + 1 })
  assert.equal(read().xp, 0)
})

test('Old dungeon saves adopt the new key default once and keep later opt-outs per floor', (t) => {
  storage(t)
  const { initial } = readPreferences()
  const read = (floor: string) => readProfile('catacombs', 0, floor, initial)
  assert.equal(read('M4').secondChest, true)
  for (const rollKismet of [true, false]) {
    persist('M4', { xp: 12345, rollKismet, secondChest: false })
    const migrated = read('M4')
    assert.equal(migrated.xp, 12345)
    assert.equal(migrated.secondChest, true)
    assert.equal('rollKismet' in migrated, false)
    saveProfile('catacombs', 0, 'M4', { ...migrated, secondChest: false })
    assert.equal(read('M4').secondChest, false)
    assert.equal(read('M7').secondChest, true)
    assert.equal('rollKismet' in JSON.parse(localStorage.getItem('rngenius.v1.M4')!), false)
  }
})

test('Both old meter rules are ignored without changing stored XP or key settings', (t) => {
  storage(t)
  const { initial } = readPreferences()
  for (const claimOnly of [true, false]) {
    persist('M4', { xp: 12345, claimOnly, secondChest: false })
    const profile = readProfile('catacombs', 0, 'M4', initial)
    assert.equal(profile.xp, 12345)
    assert.equal(profile.secondChest, false)
    assert.equal('claimOnly' in profile, false)
    saveProfile('catacombs', 0, 'M4', profile)
    assert.equal('claimOnly' in JSON.parse(localStorage.getItem('rngenius.v1.M4')!), false)
  }
})

test('Old grouping percentages migrate to the interval filter and respect newer choices', (t) => {
  storage(t)
  const { initial } = readPreferences()
  persist('frozen-corpses', { xp: 600, mergePercent: 0.25 })
  const profile = readProfile('frozen-corpses', 0, 'F7', initial)
  assert.equal(profile.switchCostPercent, 1)
  assert.equal(profile.discardPercent, 0.25)
  assert.equal(profile.xp, 600)
  saveProfile('frozen-corpses', 0, 'F7', profile)
  assert.equal('mergePercent' in JSON.parse(localStorage.getItem('rngenius.v1.frozen-corpses')!), false)
  persist('strategy.experimentation.stake5', { mergePercent: 0 })
  persist('experimentation', { stake: 5 })
  assert.equal(readProfile('experimentation', 0, 'F7', initial).discardPercent, 0)
  persist('M4', { mergePercent: 1.25, discardPercent: 0 })
  assert.equal(readProfile('catacombs', 0, 'M4', initial).discardPercent, 0)
})

test('Switch cost and discard threshold independently accept 0–100 with up to two decimals', (t) => {
  storage(t)
  const { initial } = readPreferences()
  const read = () => readProfile('frozen-corpses', 0, 'F7', initial)
  const fresh = read()
  for (const field of ['switchCostPercent', 'discardPercent'] as const) {
    assert.equal(fresh[field], 1)
    for (const value of [0, 0.01, 1.15, 99.99, 100]) {
      saveProfile('frozen-corpses', 0, 'F7', { ...fresh, [field]: value })
      assert.equal(read()[field], value)
    }
    for (const value of [-1, 100.01, 0.001, '20', null]) {
      const saved = { xp: 450, planLength: 64, switchCostPercent: 0.5, discardPercent: 2 }
      persist('frozen-corpses', { ...saved, [field]: value })
      assert.deepEqual(read(), { ...fresh, ...saved, [field]: 1 })
    }
  }
})

test('Saved language IDs follow the registry and invalid IDs leave other preferences intact', (t) => {
  storage(t)
  for (const lang of languages) {
    persist('global', { lang })
    assert.equal(readPreferences().preferences.lang, lang)
  }
  persist('global', { lang: 'unsupported', taxes: false })
  const { preferences } = readPreferences()
  assert.equal(preferences.lang, defaultLanguage)
  assert.equal(preferences.taxes, false)
})

test('Price source and independent trade modes are shared across activities and difficulties', (t) => {
  storage(t)
  const { initial, preferences } = readPreferences()
  assert.equal(preferences.priceMode, 'recent')
  assert.equal(preferences.buyMode, 'instant')
  assert.equal(preferences.sellMode, 'instant')
  const shared = { ...preferences, priceMode: 'live', buyMode: 'orders' }
  persist('global', shared)
  for (const page of routes) {
    const profile = readProfile(page, 0, 'M4', initial)
    for (const key of ['priceMode', 'buyMode', 'sellMode']) assert.equal(key in profile, false)
    saveProfile(page, 0, 'M4', profile)
    assert.deepEqual(readPreferences(page, 0, 'M4').preferences, shared)
  }
})

test('An upgrade adopts the active strategy’s prices and ignores other old choices after saving', (t) => {
  storage(t)
  persist('strategyDefaults', { buyMode: 'orders', sellMode: 'orders', objective: 'next' })
  persist('boss0', { tier: 3, xp: 125.5 })
  persist('strategy.boss0.tier3', { priceMode: 'live', sellMode: 'instant', objective: 'long' })
  persist('strategy.boss0.tier4', { priceMode: 'recent', buyMode: 'instant', sellMode: 'orders' })
  persist('strategy.M4', { priceMode: 'recent', buyMode: 'instant', sellMode: 'orders' })
  const { preferences, initial } = readPreferences('slayer')
  assert.equal(preferences.priceMode, 'live')
  assert.equal(preferences.buyMode, 'orders')
  assert.equal(preferences.sellMode, 'instant')
  assert.deepEqual(initial, { objective: 'next' })
  persist('global', preferences)
  persist('strategyDefaults', initial)
  const profile = readProfile('slayer', 0, 'F7', initial)
  assert.equal(profile.objective, 'long')
  const next = updateProfile('slayer', 0, 'F7', initial, profile, { tier: 4 })
  assert.equal(next.objective, 'next')
  assert.equal(next.xp, 125.5)
  saveProfile('slayer', 0, 'F7', next)
  for (const key of ['boss0', 'strategy.boss0.tier4']) {
    const saved = JSON.parse(localStorage.getItem('rngenius.v1.' + key)!)
    for (const field of ['priceMode', 'buyMode', 'sellMode']) assert.equal(field in saved, false)
  }
  assert.deepEqual(readPreferences('slayer').preferences, preferences)
  assert.deepEqual(readPreferences('catacombs', 0, 'M4').preferences, preferences)
})

test('Legacy trade sides remain global while the old objective seeds each strategy', (t) => {
  storage(t)
  persist('global', {
    lang: 'zh',
    mode: 'orders',
    sellMode: 'instant',
    objective: 'next',
    taxes: false,
    overrides: { SHATTERED_PENDANT: { sell: 230000 } },
  })
  const { initial, preferences } = readPreferences()
  assert.deepEqual(initial, { objective: 'next' })
  assert.equal(preferences.priceMode, 'recent')
  assert.equal(preferences.buyMode, 'orders')
  assert.equal(preferences.sellMode, 'instant')
  assert.equal(preferences.lang, 'zh')
  assert.equal(preferences.taxes, false)
  assert.equal(preferences.overrides.SHATTERED_PENDANT.sell, 230000)
  assert.equal('objective' in preferences, false)
  persist('strategyDefaults', initial)
  persist('global', preferences)
  const frozen = readProfile('frozen-corpses', 0, 'F7', initial)
  saveProfile('frozen-corpses', 0, 'F7', {
    ...frozen,
    objective: 'long',
    planLength: 8,
    discardPercent: 0,
    locks: ['ONYX_CRYSTAL'],
  })
  const later = readPreferences().initial
  const nu = readProfile('crystal-nucleus', 0, 'F7', later)
  assert.deepEqual(splitModes(nu).modes, initial)
  assert.equal(nu.planLength, 32)
  assert.equal(nu.discardPercent, 1)
  assert.deepEqual(nu.locks, [])
  const restored = readProfile('frozen-corpses', 0, 'F7', later)
  assert.deepEqual(splitModes(restored).modes, { objective: 'long' })
  assert.equal(restored.planLength, 8)
  assert.equal(restored.discardPercent, 0)
  assert.deepEqual(restored.locks, ['ONYX_CRYSTAL'])
})

test('Each Normal and Master floor retains its own objective, target, progress and costs', (t) => {
  storage(t)
  const { initial } = readPreferences()
  const read = (floor: string) => readProfile('catacombs', 0, floor, initial)
  const profile: Profile = {
    ...read('M3'),
    xp: 1320,
    planLength: 64,
    switchCostPercent: 0,
    discardPercent: 0.45,
    objective: 'next',
    extraCost: 18,
    meterTarget: 'FIRST_MASTER_STAR',
  }
  saveProfile('catacombs', 0, 'M3', profile)
  for (const name of ['F3', 'M7']) {
    const s = read(name)
    assert.equal(s.xp, 0)
    assert.equal(s.meterTarget, '')
    assert.equal(s.extraCost, 0)
    assert.equal(s.planLength, 32)
    assert.equal(s.switchCostPercent, 1)
    assert.equal(s.discardPercent, 1)
    assert.deepEqual(splitModes(s).modes, initial)
  }
  assert.deepEqual(read('M3'), profile)
})

test('Tier changes keep the boss bank and player stats while restoring the exact saved strategy', (t) => {
  storage(t)
  const { initial } = readPreferences()
  persist('boss0', {
    tier: 4,
    xp: 850,
    magicFind: 240,
    planLength: 8,
    discardPercent: 0.25,
    questDiscount: 5,
    extraLoot: 150,
    meterTarget: 'RECOMBOBULATOR_3000',
  })
  const read = () => readProfile('slayer', 0, 'F7', initial)
  const saved: Profile = { ...read(), objective: 'next', juice: 1, switchCostPercent: 0.45 }
  saveProfile('slayer', 0, 'F7', saved)
  const next = updateProfile('slayer', 0, 'F7', initial, saved, { tier: 3 })
  assert.equal(next.xp, 850)
  assert.equal(next.magicFind, 240)
  assert.equal(next.extraLoot, 0)
  assert.equal(next.questDiscount, 0)
  assert.equal(next.juice, 0)
  assert.equal(next.meterTarget, '')
  assert.equal(next.planLength, 32)
  assert.equal(next.switchCostPercent, 1)
  assert.equal(next.discardPercent, 1)
  assert.deepEqual(splitModes(next).modes, initial)
  saveProfile('slayer', 0, 'F7', { ...next, xp: 880, pricePerBit: 235, extraCost: 200 })
  assert.equal(read().tier, 3)
  assert.deepEqual(updateProfile('slayer', 0, 'F7', initial, read(), { tier: 4 }), { ...saved, xp: 880 })
  assert.equal(readProfile('slayer', 1, 'F7', initial).xp, 0)
})

test('Superpairs ignores retired manual feather counts without changing XP or other settings', (t) => {
  storage(t)
  const { initial } = readPreferences()
  persist('experimentation', { stake: 5, xp: 350000.5, feathers: 3, match: 96 })
  persist('strategy.experimentation.stake5', { feathers: 2, juice: 1, reset: 2, objective: 'next' })
  const read = () => readProfile('experimentation', 0, 'F7', initial)
  const s = read()
  assert.equal('feathers' in s, false)
  assert.equal(s.allowAnankeLoss, true)
  assert.equal(s.xp, 350000.5)
  assert.equal(s.match, 96)
  assert.equal(s.juice, 1)
  assert.equal(s.reset, 2)
  assert.equal(s.objective, 'next')
  saveProfile('experimentation', 0, 'F7', s)
  for (const key of ['experimentation', 'strategy.experimentation.stake5']) {
    assert.equal('feathers' in JSON.parse(localStorage.getItem('rngenius.v1.' + key)!), false)
  }
  assert.deepEqual(read(), s)
})

test('Superpairs isolates stake-specific strategy and reset expenses while retaining the real XP bank', (t) => {
  storage(t)
  const { initial } = readPreferences()
  const read = () => readProfile('experimentation', 0, 'F7', initial)
  const a: Profile = {
    ...read(),
    xp: 82,
    stake: 5,
    allowAnankeLoss: false,
    reset: 3,
    juice: 1,
    planLength: 128,
    switchCostPercent: 0.75,
    discardPercent: 2.5,
    buyXP: false,
    bottleMultiplier: 8,
    match: 98,
    ultra: 0.4,
  }
  saveProfile('experimentation', 0, 'F7', a)
  const low = updateProfile('experimentation', 0, 'F7', initial, a, { stake: 0 })
  assert.equal(low.xp, 82)
  assert.equal(low.match, 98)
  assert.equal(low.allowAnankeLoss, true)
  assert.equal(low.reset, 0)
  assert.equal(low.juice, 0)
  assert.equal(low.buyXP, true)
  assert.equal(low.bottleMultiplier, 4)
  assert.equal(low.ultra, 1)
  assert.equal(low.planLength, 32)
  assert.equal(low.switchCostPercent, 1)
  assert.equal(low.discardPercent, 1)
  assert.deepEqual(splitModes(low).modes, initial)
  saveProfile('experimentation', 0, 'F7', { ...low, objective: 'next', xp: 85 })
  assert.equal(read().objective, 'next')
  assert.deepEqual(updateProfile('experimentation', 0, 'F7', initial, read(), { stake: 5 }), { ...a, xp: 85 })
})

test('Invalid saved strategy fields fall back individually, preserving other settings and progress', (t) => {
  storage(t)
  persist('strategy.experimentation.stake4', {
    planLength: 1,
    bottleMultiplier: 0,
    reset: 1.2,
    priceMode: 'unknown',
    buyMode: 'unknown',
    sellMode: 'orders',
  })
  persist('experimentation', { xp: 324000, stake: 4 })
  const { initial, preferences } = readPreferences('experimentation')
  const s = readProfile('experimentation', 0, 'F7', initial)
  assert.equal(s.xp, 324000)
  assert.equal(preferences.priceMode, 'recent')
  assert.equal(preferences.buyMode, 'instant')
  assert.equal(preferences.sellMode, 'orders')
  assert.equal(s.planLength, 32)
  assert.equal(s.reset, 0)
  assert.equal(s.bottleMultiplier, 4)
})

test('Repeated play and optional rate assumptions persist only in the selected strategy', (t) => {
  storage(t)
  const { initial } = readPreferences()
  for (const page of ['slayer', 'experimentation'] as const) {
    const initialProfile = readProfile(page, 0, 'F7', initial)
    const changes = page === 'slayer' ? { slayerOverflow: true } : { assumeZeroUltra: true, stake: 4 }
    const selected = { ...initialProfile, ...changes, planLength: 0 }
    saveProfile(page, 0, 'F7', selected)
    assert.deepEqual(readProfile(page, 0, 'F7', initial), selected)
    const next = updateProfile(page, 0, 'F7', initial, selected, page === 'slayer' ? { tier: 3 } : { stake: 3 })
    assert.equal(next.planLength, 32)
    assert.equal(next.slayerOverflow, false)
    assert.equal(next.assumeZeroUltra, false)
  }
})
