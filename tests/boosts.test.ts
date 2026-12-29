import test from 'node:test'
import assert from 'node:assert/strict'
import { bonusPreset, previousBonuses, modifierDefaults } from '../src/domain/boosts'
import { defaults } from '../src/domain/settings'
import { routes } from '../src/domain/data'
import { frozenCrystals, nucleusCrystals } from '../src/domain/pools'

test('All on and All off include held Crystals and can be undone without losing a later XP edit', () => {
  for (const page of routes) {
    const s = {
      ...defaults(page),
      xp: 12345,
      magicFind: 207,
      departed: 29,
      extraCost: 4000,
      secondChest: false,
      discardPercent: 0.25,
      juice: 2,
      locks: ['RUBY_CRYSTAL'],
      pity: 4,
    }
    const on = bonusPreset(page, 0, true),
      off = bonusPreset(page, 0, false)
    const boosted = { ...s, ...on }
    assert.deepEqual(Object.keys(on), Object.keys(off))
    assert.equal(boosted.pity, 10)
    for (const key of [
      'xp',
      'magicFind',
      'extraCost',
      'juice',
      'completed',
      'secondChest',
      'planLength',
      'switchCostPercent',
      'discardPercent',
      'classMilestone',
      'rates',
      'requirements',
      'level',
      'score',
      'keySource',
      'sapphire',
      'autoDye',
      'fee',
      'bonusGuarantee',
      'match',
    ])
      assert.ok(!Object.hasOwn(on, key))
    if (page === 'frozen-corpses' || page === 'crystal-nucleus') {
      assert.deepEqual(on.locks, page === 'frozen-corpses' ? frozenCrystals : nucleusCrystals)
      assert.deepEqual(off.locks, [])
    } else assert.ok(!Object.hasOwn(on, 'locks'))
    for (const [key, v] of Object.entries(off)) if (key !== 'locks') assert.ok(v === false || v === 0)
    assert.deepEqual({ ...boosted, ...off, xp: 888, ...previousBonuses(s, on) }, { ...s, xp: 888 })
  }
  assert.equal(bonusPreset('slayer', 4, true).questDiscount, undefined)
  assert.equal(bonusPreset('slayer', 0, true).questDiscount, 5)
  assert.equal(bonusPreset('experimentation', 0, true).guardian, 100)
  assert.equal(bonusPreset('crystal-nucleus', 0, true).biggerBox, 10)
  assert.equal(bonusPreset('catacombs', 0, true).bossLuck, 10)
  assert.equal(bonusPreset('frozen-corpses', 0, true).resourceful, 5)
})

test('All on, All off and Undo leave mayor perks alone while Reset restores Auto', () => {
  const perks = {
    'frozen-corpses': ['moltenForge'],
    catacombs: ['ezpz', 'marauder'],
    slayer: ['pathfinder', 'halfFee', 'slayerXP'],
  } as const
  for (const page of Object.keys(perks) as (keyof typeof perks)[]) {
    const reset = modifierDefaults(page, 0, 'F7', 4)
    for (const key of perks[page]) {
      assert.equal(reset[key], 'auto')
      for (const on of [true, false]) {
        const preset = bonusPreset(page, 0, on)
        assert.ok(!Object.hasOwn(preset, key), key)
        assert.ok(!Object.hasOwn(previousBonuses(defaults(page), preset), key), key)
      }
    }
  }
})

test('Resetting the modifiers panel preserves target, costs, rules and activity selection', () => {
  for (const page of routes) {
    const initial = defaults(page)
    const patch = modifierDefaults(page, 0, 'F7', initial.tier)
    for (const k of Object.keys(bonusPreset(page, 0, true)) as (keyof typeof initial)[])
      assert.deepEqual(patch[k], initial[k])
    for (const k of [
      'xp',
      'meterTarget',
      'planLength',
      'switchCostPercent',
      'discardPercent',
      'keySource',
      'extraLoot',
      'extraCost',
      'juice',
      'juiceXP',
      'shaft',
      'excluded',
      'tier',
      'score',
      'reset',
      'stake',
      'secondChest',
      'sapphire',
      'rates',
      'requirements',
    ])
      assert.equal(Object.hasOwn(patch, k), false, k)
  }
  assert.deepEqual(modifierDefaults('crystal-nucleus', 0, 'F7', 4).locks, [])
  assert.deepEqual(modifierDefaults('frozen-corpses', 0, 'F7', 4).locks, [])
})
