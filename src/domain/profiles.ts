import { loot, type Route } from './data'
import { validShaft } from './mineshaft'
import { defaults, globalDefaults, persist, profileKey, restore, type Global, type Settings } from './settings'

// Pricing and the solver take a single configuration. Only the preferences
// outside these fields are shared between the user's strategies.
export type Modes = Pick<Global, 'priceMode' | 'buyMode' | 'sellMode' | 'objective'>
export type Preferences = Omit<Global, keyof Modes>
export type Profile = Settings & Modes
export function splitModes({ priceMode, buyMode, sellMode, objective, ...settings }: Profile) {
  return { modes: { priceMode, buyMode, sellMode, objective }, settings }
}

export function readPreferences() {
  const { priceMode, buyMode, sellMode, objective, ...preferences } = restore('global', globalDefaults)
  // Older versions saved trade sides and objective globally. Freeze those as
  // initial values, so changing one profile never seeds the next one.
  return { preferences, initial: restore('strategyDefaults', { priceMode, buyMode, sellMode, objective }) }
}

type Difficulty = Pick<Settings, 'tier' | 'stake'>
export function strategyKey(page: Route, meter: string, s: Difficulty) {
  if (page === 'slayer') return meter + '.tier' + s.tier
  if (page === 'experimentation') return meter + '.stake' + s.stake
  return meter
}

// A boss's tiers use one game meter, as do the Superpairs stakes. Store the
// decisions and purchase assumptions independently of XP and player stats.
const common = [
  'meterTarget',
  'planLength',
  'discardPercent',
  'extraCost',
  'extraLoot',
  'juice',
  'juiceXP',
] as const
const tierCosts = ['slayerOverflow', 'questDiscount', 'pricePerBit', 'pricePerMote'] as const
const stakeCosts = [
  'allowAnankeLoss',
  'reset',
  'bitsMarket',
  'pricePerBit',
  'buyXP',
  'xpBottle',
  'wholeBottles',
  'bottleMultiplier',
  'ultra',
  'lowerUltra',
  'assumeZeroUltra',
  'ordinary',
] as const
function splitProfile(page: Route, s: Profile) {
  const { modes, settings } = splitModes(s)
  const meter: Partial<Settings> = settings
  const strategy: Modes & Partial<Settings> = modes
  const scoped =
    page === 'slayer' ? [...common, ...tierCosts] : page === 'experimentation' ? [...common, ...stakeCosts] : []
  for (const key of scoped) {
    Object.assign(strategy, { [key]: s[key] })
    delete meter[key]
  }
  return { meter, strategy }
}

function withStrategy(page: Route, meter: string, values: Profile, seed: Profile) {
  const key = strategyKey(page, meter, values)
  const saved = restore('strategy.' + key, splitProfile(page, seed).strategy)
  return { ...values, ...saved }
}

export function readProfile(page: Route, boss: number, floor: string, initial: Modes): Profile {
  const meter = profileKey(page, boss, floor)
  const init = { ...defaults(page, boss, floor), ...initial }
  const values = restore(meter, init)
  const lastTier = loot.slayers[boss].tiers.length
  if (
    !validShaft(values.shaft) ||
    ![0, 1, 2, 3].includes(values.focus) ||
    ![0, 1, 2, 3, 4, 5].includes(values.stake) ||
    (page === 'slayer' && (!Number.isInteger(values.tier) || values.tier < 3 || values.tier > lastTier)) ||
    values.bossLuck > 10 ||
    values.treasure > 3 ||
    values.catBox > 10 ||
    values.echo > 10 ||
    values.echoEcho > 10
  )
    return init
  // Existing one-profile saves seed the strategy for the active difficulty.
  return withStrategy(page, meter, values, values)
}

export function updateProfile(
  page: Route,
  boss: number,
  floor: string,
  initial: Modes,
  prev: Profile,
  patch: Partial<Profile>,
): Profile {
  const next = { ...prev, ...patch }
  if (
    (page !== 'slayer' || prev.tier === next.tier) &&
    (page !== 'experimentation' || prev.stake === next.stake)
  )
    return next
  const init = { ...defaults(page, boss, floor), ...initial }
  return withStrategy(page, profileKey(page, boss, floor), next, init)
}

export function saveProfile(page: Route, boss: number, floor: string, s: Profile) {
  const key = profileKey(page, boss, floor)
  const { meter, strategy } = splitProfile(page, s)
  persist('strategy.' + strategyKey(page, key, s), strategy)
  persist(key, meter)
}
