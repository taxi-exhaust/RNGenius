import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { persist } from '../src/domain/settings'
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

test('Legacy trade sides and objective seed every profile once, leaving language, fees and manual quotes shared', (t) => {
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
  assert.deepEqual(initial, { buyMode: 'orders', sellMode: 'instant', objective: 'next' })
  assert.equal(preferences.lang, 'zh')
  assert.equal(preferences.taxes, false)
  assert.equal(preferences.overrides.SHATTERED_PENDANT.sell, 230000)
  assert.equal('buyMode' in preferences, false)
  persist('strategyDefaults', initial)
  persist('global', preferences)
  const frozen = readProfile('frozen-corpses', 0, 'F7', initial)
  saveProfile('frozen-corpses', 0, 'F7', {
    ...frozen,
    buyMode: 'instant',
    sellMode: 'orders',
    objective: 'long',
    planLength: 8,
    locks: ['ONYX_CRYSTAL'],
  })
  const later = readPreferences().initial
  const nu = readProfile('crystal-nucleus', 0, 'F7', later)
  assert.deepEqual(splitModes(nu).modes, initial)
  assert.equal(nu.planLength, 32)
  assert.deepEqual(nu.locks, [])
  const restored = readProfile('frozen-corpses', 0, 'F7', later)
  assert.deepEqual(splitModes(restored).modes, { buyMode: 'instant', sellMode: 'orders', objective: 'long' })
  assert.equal(restored.planLength, 8)
  assert.deepEqual(restored.locks, ['ONYX_CRYSTAL'])
})

test('Each Normal and Master floor retains its own modes, target, progress and costs', (t) => {
  storage(t)
  const { initial } = readPreferences()
  const read = (floor: string) => readProfile('catacombs', 0, floor, initial)
  const profile: Profile = {
    ...read('M3'),
    xp: 1320,
    planLength: 64,
    buyMode: 'orders',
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
    questDiscount: 5,
    extraLoot: 150,
    meterTarget: 'RECOMBOBULATOR_3000',
  })
  const read = () => readProfile('slayer', 0, 'F7', initial)
  const saved: Profile = { ...read(), sellMode: 'orders', objective: 'next', juice: 1 }
  saveProfile('slayer', 0, 'F7', saved)
  const next = updateProfile('slayer', 0, 'F7', initial, saved, { tier: 3 })
  assert.equal(next.xp, 850)
  assert.equal(next.magicFind, 240)
  assert.equal(next.extraLoot, 0)
  assert.equal(next.questDiscount, 0)
  assert.equal(next.juice, 0)
  assert.equal(next.meterTarget, '')
  assert.equal(next.planLength, 32)
  assert.deepEqual(splitModes(next).modes, initial)
  saveProfile('slayer', 0, 'F7', { ...next, xp: 880, pricePerBit: 235, extraCost: 200, buyMode: 'orders' })
  assert.equal(read().tier, 3)
  assert.deepEqual(updateProfile('slayer', 0, 'F7', initial, read(), { tier: 4 }), { ...saved, xp: 880 })
  assert.equal(readProfile('slayer', 1, 'F7', initial).xp, 0)
})

test('Superpairs isolates stake-specific strategy and one-time expenses while retaining the real XP bank', (t) => {
  storage(t)
  const { initial } = readPreferences()
  const read = () => readProfile('experimentation', 0, 'F7', initial)
  const a: Profile = {
    ...read(),
    xp: 82,
    stake: 5,
    reset: 3,
    feathers: 1,
    planLength: 128,
    buyMode: 'orders',
    sellMode: 'orders',
    buyXP: false,
    bottleMultiplier: 8,
    match: 98,
    ultra: 0.4,
  }
  saveProfile('experimentation', 0, 'F7', a)
  const low = updateProfile('experimentation', 0, 'F7', initial, a, { stake: 0 })
  assert.equal(low.xp, 82)
  assert.equal(low.match, 98)
  assert.equal(low.reset, 0)
  assert.equal(low.feathers, 0)
  assert.equal(low.buyXP, true)
  assert.equal(low.bottleMultiplier, 4)
  assert.equal(low.ultra, 1)
  assert.equal(low.planLength, 32)
  assert.deepEqual(splitModes(low).modes, initial)
  saveProfile('experimentation', 0, 'F7', { ...low, objective: 'next', xp: 85 })
  assert.equal(read().objective, 'next')
  assert.deepEqual(updateProfile('experimentation', 0, 'F7', initial, read(), { stake: 5 }), { ...a, xp: 85 })
})

test('Invalid saved strategy fields fall back individually, preserving other settings and progress', (t) => {
  storage(t)
  const { initial } = readPreferences()
  persist('strategy.experimentation.stake5', {
    planLength: 1,
    bottleMultiplier: 0,
    reset: 1.2,
    buyMode: 'unknown',
    sellMode: 'orders',
  })
  persist('experimentation', { xp: 324000 })
  const s = readProfile('experimentation', 0, 'F7', initial)
  assert.equal(s.xp, 324000)
  assert.equal(s.buyMode, 'instant')
  assert.equal(s.sellMode, 'orders')
  assert.equal(s.planLength, 32)
  assert.equal(s.reset, 0)
  assert.equal(s.bottleMultiplier, 4)
})
