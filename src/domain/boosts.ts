import type { Route } from './data'
import { defaults, type Settings } from './settings'
import { frozenCrystals, nucleusCrystals } from './pools'

// Presets include held Crystals. Mayor perks, player stats, trade settings,
// targets, paid actions and XP stay independent.
export function bonusPreset(page: Route, boss: number, on: boolean): Partial<Settings> {
  const level = (max: number) => (on ? max : 0)
  const common: Partial<Settings> = { pity: level(10) }
  const echoes = { echo: level(10), echoEcho: level(10) }
  switch (page) {
    case 'frozen-corpses':
      return {
        ...common,
        locks: on ? [...frozenCrystals] : [],
        milestone: level(7),
        departed: level(100),
        resourceful: level(5),
        blueCheese: on,
        hotm10: on,
        deadChest: level(50),
        seeker: level(50),
        forgeReduction: level(30),
      }
    case 'crystal-nucleus':
      return {
        ...common,
        ...echoes,
        locks: on ? [...nucleusCrystals] : [],
        minersBlessing: on,
        highRoller: on,
        mole: level(100),
        biggerBox: level(10),
        hotm10: on,
      }
    case 'catacombs':
      return {
        ...common,
        ...echoes,
        treasure: level(3),
        catBox: level(10),
        bossLuck: level(10),
      }
    case 'slayer':
      return {
        ...common,
        bitsEligible: on,
        ...(boss === 4 ? {} : { questDiscount: level(5) }),
      }
    case 'experimentation':
      return {
        ...common,
        guardian: level(100),
        guardianMythic: on,
        endermanVIII: on,
      }
  }
}

export function previousBonuses(s: Settings, patch: Partial<Settings>) {
  return Object.fromEntries(
    (Object.keys(patch) as (keyof Settings)[]).map((key) => [key, s[key]]),
  ) as Partial<Settings>
}

// Keep strategy, purchased items, player-entered prices and type selection
// intact. Unlike All on/off, Reset also restores mayor perks to Auto.
export function modifierDefaults(page: Route, boss: number, floor: string, tier: number) {
  const values = defaults(page, boss, floor)
  const fields: Record<Route, (keyof Settings)[]> = {
    'frozen-corpses': ['matchingBlock', 'customFairy', 'fairy', 'vanguardWeight', 'moltenForge'],
    'crystal-nucleus': [],
    catacombs: ['completed', 'classMilestone', 'witherKing', 'doubleQuality', 'ezpz', 'marauder'],
    slayer: [
      'level',
      'highest',
      'magicFind',
      'huntingFortune',
      'bonusMobs',
      'pathfinder',
      'halfFee',
      'slayerXP',
    ],
    experimentation: ['match', 'pairXP', 'normalBottles', 'grandBottles', 'wisdom', 'skillXP'],
  }
  values.highest = Math.max(tier, values.highest)
  const names = [
    'autoDye',
    'dye',
    ...Object.keys(bonusPreset(page, boss, true)),
    ...fields[page],
  ] as (keyof Settings)[]
  return Object.fromEntries(names.map((name) => [name, values[name]])) as Partial<Settings>
}
