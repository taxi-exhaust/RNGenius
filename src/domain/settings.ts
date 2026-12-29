import { defaultLanguage, languages, type Language } from '../i18n'
import type { Market } from '../market/api'
import { items, loot, type Route } from './data'
export type Mode = 'instant' | 'orders'
export type { Language } from '../i18n'
export type PriceOverride = { buy?: number; sell?: number }
export type Perk = 'auto' | 'on' | 'off'
export const globalDefaults = {
  lang: defaultLanguage as Language,
  priceMode: 'recent' as 'recent' | 'live',
  buyMode: 'instant' as Mode,
  sellMode: 'instant' as Mode,
  objective: 'long' as 'next' | 'long',
  npc: true,
  taxes: true,
  flipper: 0,
  binDiscount: 3,
  binDurationFee: 1200,
  derpy: 'auto' as Perk,
  autoAuction: true,
  overrides: {} as Record<string, PriceOverride>,
}
export type Global = typeof globalDefaults

export const baseSettings = {
  xp: 0,
  pity: 0,
  dye: 1,
  autoDye: true,
  extraCost: 0,
  extraLoot: 0,
  planLength: 32, // 0 selects the per-attempt average over repeated play.
  switchCostPercent: 1,
  discardPercent: 1,
  // XP or odds reported by the player's in-game meter can supersede wiki estimates.
  requirements: {} as Record<string, number>,
  rates: {} as Record<string, number>,
  // Frozen Corpses
  milestone: 0,
  departed: 0,
  blueCheese: false,
  resourceful: 0,
  deadChest: 0,
  keySource: 'market' as 'market' | 'cheapest' | 'forge',
  forgeHour: 0,
  forgeReduction: 0,
  moltenForge: 'auto' as Perk,
  kinetic: 0,
  bonusGuarantee: false,
  seeker: 0,
  matchingBlock: true,
  customFairy: false,
  fairy: 4.26,
  powder: 0,
  hotm10: false,
  vanguardWeight: 0,
  focus: 3,
  excluded: 0,
  sharedTarget: false,
  meterTarget: '',
  locks: [] as string[],
  shaft: [1, 1, 0, 0],
  // Crystal Nucleus
  minersBlessing: false,
  highRoller: false,
  mole: 0,
  biggerBox: 0,
  echo: 0,
  echoEcho: 0,
  gemstonePowder: 0,
  mithrilPowder: 0,
  compasses: 0,
  passCost: 0,
  sapphire: 'cheapest' as 'cheapest' | 'apparatus' | 'parts',
  jungleKey: true,
  egg: true,
  odawa: false,
  // Slayer
  tier: 4,
  highest: 4,
  level: 9,
  magicFind: 0,
  slayerOverflow: false,
  huntingFortune: 0,
  questDiscount: 0,
  pricePerMote: 0,
  pricePerBit: 0,
  bitsEligible: false,
  bonusMobs: 0,
  halfFee: 'auto' as Perk,
  slayerXP: 'auto' as Perk,
  pathfinder: 'auto' as Perk,
  // Superpairs
  allowAnankeLoss: true,
  stake: 5,
  pairXP: 0,
  wisdom: 0,
  skillXP: 0,
  guardian: 0,
  guardianMythic: true,
  endermanVIII: false,
  match: 100,
  normalBottles: 0,
  grandBottles: 0,
  wholeBottles: false,
  ultra: 1,
  lowerUltra: 0,
  assumeZeroUltra: false,
  ordinary: 5.618,
  reset: 0,
  bitsMarket: true,
  buyXP: true,
  xpBottle: 'auto' as 'auto' | 'grand' | 'titanic' | 'colossal' | 'normal',
  bottleMultiplier: 4,
  juice: 0,
  juiceXP: 10000,
  // Catacombs
  score: 300,
  treasure: 0,
  bossLuck: 0,
  catBox: 0,
  doubleQuality: true,
  secondChest: true,
  marauder: 'auto' as Perk,
  ezpz: 'auto' as Perk,
  extraDiscount: 0,
  completed: true,
  gearBonus: 0,
  classMilestone: true,
  witherKing: false,
  m5Wood: 135,
  starPrice: 0,
  rarityPremium: 0,
  enchantPremium: 0,
  salvageEssence: 0,
}
export type Settings = typeof baseSettings
export type RunConfig = { page: Route; floor: string; boss: number; g: Global; s: Settings }
export const profileKey = (page: Route, boss: number, floor: string) =>
  page === 'slayer' ? 'boss' + boss : page === 'catacombs' ? floor : page

// RNG Juice is soulbound. Wiki table by activity, in bossKeys/F1–7/M1–7 order.
export function juiceReward(page: Route, boss = 0, floor = 'F7') {
  if (page === 'slayer') return [50000, 30000, 30000, 7000, 800, 8500][boss]
  if (page === 'catacombs') {
    const rewards =
      floor[0] === 'F' ? [1000, 1000, 1000, 1000, 4000, 3000, 800] : [700, 700, 1200, 1200, 2000, 2000, 700]
    return rewards[Number(floor[1]) - 1]
  }
  return page === 'experimentation' ? 10000 : page === 'frozen-corpses' ? 3750 : 1700
}
export function defaults(page: Route, boss = 0, floor = 'F7'): Settings {
  const size = loot.slayers[boss].tiers.length
  return {
    ...baseSettings,
    tier: size,
    highest: size,
    level: boss === 4 ? 5 : 9,
    juiceXP: juiceReward(page, boss, floor),
    magicFind: page === 'slayer' && boss !== 4 ? 100 : 0,
  }
}
export const enabled = (market: Market, toggle: Perk, name: string) =>
  toggle === 'auto'
    ? market.mayor.perks.some((perk) => perk.toLowerCase().includes(name.toLowerCase()))
    : toggle === 'on'
// A manual probability belongs to one difficulty. Prices remain global and
// the XP requirement is shared by every difficulty of the same meter.
export const rateKey = (id: string, difficulty: number) => id + '@' + difficulty

const choices: Record<string, string[]> = {
  lang: languages,
  priceMode: ['recent', 'live'],
  buyMode: ['instant', 'orders'],
  sellMode: ['instant', 'orders'],
  objective: ['long', 'next'],
  keySource: ['market', 'cheapest', 'forge'],
  xpBottle: ['auto', 'normal', 'grand', 'titanic', 'colossal'],
  // Old 'free' profiles use the new default, without losing the rest of the profile.
  sapphire: ['cheapest', 'apparatus', 'parts'],
}
const bounds: Record<string, number> = {
  flipper: 2,
  binDiscount: 100,
  switchCostPercent: 100,
  discardPercent: 100,
  excluded: 14,
  pity: 10,
  resourceful: 5,
  deadChest: 50,
  departed: 100,
  milestone: 7,
  seeker: 50,
  fairy: 100,
  forgeReduction: 100,
  kinetic: 1800,
  match: 100,
  mole: 100,
  echo: 10,
  echoEcho: 10,
  biggerBox: 10,
  score: 320,
  extraDiscount: 100,
  guardian: 100,
  ultra: 100,
  ordinary: 100,
  lowerUltra: 100,
  magicFind: 500,
  questDiscount: 5,
  treasure: 3,
  catBox: 10,
  bossLuck: 10,
}

export function restore<T extends object>(key: string, initial: T): T {
  try {
    const data = JSON.parse(localStorage.getItem('rngenius.v1.' + key) ?? 'null')
    if (!data || typeof data !== 'object') return initial
    // Migrate old profiles once. A side that has already been edited always wins.
    if (key === 'global' && (data.mode === 'orders' || data.mode === 'instant')) {
      data.buyMode ??= data.mode
      data.sellMode ??= data.mode
    }
    // Older profiles saved the old second-chest default even if never edited.
    // The retired reroll flag disappears on save, so later opt-outs survive.
    if (Object.hasOwn(data, 'rollKismet')) delete data.secondChest
    // Keep the player's threshold when upgrading from the old grouping option.
    if (!Object.hasOwn(data, 'discardPercent')) data.discardPercent = data.mergePercent
    const base = { ...initial }
    for (const k of Object.keys(initial) as (keyof T)[]) {
      const value = data[k]
      if (typeof value !== typeof initial[k] || value === null) continue
      if (
        typeof value === 'number' &&
        (!Number.isFinite(value) || value < 0 || value > (bounds[String(k)] ?? 1e12))
      )
        continue
      if (k === 'excluded' && !Number.isInteger(value)) continue
      if (k === 'planLength' && ![0, 8, 32, 64, 128].includes(value)) continue
      if ((k === 'switchCostPercent' || k === 'discardPercent') && value !== Number(value.toFixed(2))) continue
      if (k === 'reset' && ![0, 1, 2, 3].includes(value)) continue
      if (k === 'bottleMultiplier' && value === 0) continue
      if (k === 'meterTarget' && value && !Object.hasOwn(items, value)) continue
      if (typeof value === 'string') {
        const valid = choices[String(k)] ?? (initial[k] === 'auto' ? ['auto', 'on', 'off'] : undefined)
        if (valid && !valid.includes(value)) continue
      }
      if (Array.isArray(initial[k]) && !Array.isArray(value)) continue
      if (
        k === 'locks' &&
        !value.every(
          (id: unknown) => typeof id === 'string' && id.endsWith('_CRYSTAL') && Object.hasOwn(items, id),
        )
      )
        continue
      if (k === 'overrides' || k === 'requirements' || k === 'rates') {
        const valid = (n: unknown) =>
          typeof n === 'number' &&
          Number.isFinite(n) &&
          (k !== 'requirements' || Number.isInteger(n)) &&
          n >= (k === 'requirements' ? 1 : 0) &&
          n <= (k === 'rates' ? 100 : 1e12)
        base[k] = Object.fromEntries(
          Object.entries(value).filter(([id, v]) => {
            const item = k === 'rates' ? id.replace(/@[0-5]$/, '') : id
            if (!Object.hasOwn(items, item)) return false
            return k === 'overrides'
              ? v &&
                  typeof v === 'object' &&
                  Object.entries(v).every(([side, n]) => (side === 'buy' || side === 'sell') && valid(n))
              : valid(v)
          }),
        ) as T[keyof T]
      } else base[k] = value
    }
    return base
  } catch {
    return initial
  }
}
export function persist(key: string, value: unknown) {
  try {
    localStorage.setItem('rngenius.v1.' + key, JSON.stringify(value))
  } catch {
    /* optional in private browsing */
  }
}
