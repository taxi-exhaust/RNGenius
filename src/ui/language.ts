import { items, chests, corpses, loot, stakes, type Route } from '../domain/data'
import type { Decision, Encounter } from '../domain/strategy'
import type { Language } from '../domain/settings'
export const routeNames: Record<Route, { name: string; icon: string; wiki: string; short: string }> = {
  'frozen-corpses': { name: 'Frozen Corpses', icon: 'ICE', wiki: 'Frozen_Corpse', short: 'Frozen' },
  'crystal-nucleus': { name: 'Crystal Nucleus', icon: 'CRYSTAL', wiki: 'Crystal_Nucleus', short: 'Nucleus' },
  catacombs: { name: 'Catacombs', icon: 'CATA', wiki: 'Dungeon_Reward_Chest', short: 'Cata' },
  slayer: { name: 'Slayer', icon: 'SLAYER', wiki: 'Slayer_Boss', short: 'Slayer' },
  experimentation: { name: 'Experiments', icon: 'EXPERIMENTATION', wiki: 'Experiments', short: 'Exper.' },
}
export const number = (n: number, decimals = 2) =>
  Number.isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: decimals }) : '—'
export function amount(n: number, plus = false, full = false) {
  if (!Number.isFinite(n)) return '—'
  const abs = Math.abs(n)
  const [scale, unit]: [number, string] = full
    ? [1, '']
    : abs >= 999950000
      ? [1e9, 'B']
      : abs >= 999950
        ? [1e6, 'M']
        : abs >= 10000
          ? [1e3, 'k']
          : [1, '']
  const small = abs > 0 && abs < 0.005
  const digits = full
    ? 2
    : scale === 1e3 && abs >= 100000
      ? 0
      : scale !== 1 && abs / scale >= 10
        ? 1
        : scale !== 1
          ? 2
          : abs >= 100
            ? 0
            : 2
  return (n < 0 ? '−' : plus && n > 0 ? '+' : '') + (small ? '<0.01' : number(abs / scale, digits)) + unit
}
export function chance(p: number, detailed = false) {
  if (p === 0) return '0%'
  if (p >= 1) return '100%'
  if (p < 0.00000001) return '<0.000001%'
  return number(100 * p, detailed ? 7 : p < 0.0001 ? 6 : p < 0.001 ? 4 : p < 0.01 ? 3 : 2) + '%'
}
// The in-game spellings double as Bazaar and Auction House search terms.
const special: Record<string, string> = {
  bits: 'Bits',
  powder: 'Glacite Powder',
  motes: 'Motes',
  mithril: 'Mithril Powder',
  gemstone: 'Gemstone Powder',
}
export function language(lang: Language) {
  const zh = lang === 'zh'
  const t = (en: string, cn: string) => (zh ? cn : en)
  const item = (id: string) =>
    id === 'quest'
      ? t('Quest fee', '任务费用')
      : id === 'pass'
        ? t('Crystal Hollows pass', 'Crystal Hollows 通行费')
        : (special[id] ?? items[id]?.name ?? id)
  const bossName = (i: number) => loot.slayers[i].name
  const corpse = (i: number) => corpses[i]
  const corpseAction = (
    event: Pick<Encounter, 'disabled' | 'weight'>,
    decision: Pick<Decision, 'cash' | 'open'>,
  ) => {
    if (event.disabled) return t('Excluded', '已排除')
    if (!event.weight) return t('No spawn', '不出现')
    if (!Number.isFinite(decision.cash)) return t('Set price', '设置价格')
    return decision.open ? t('Open', '开启') : t('Skip', '跳过')
  }
  const chest = (i: number) => chests[i] + ' Chest'
  const stake = (i: number) => stakes[i]
  const route = (r: Route) => routeNames[r].name
  const time = (ts: number) =>
    new Date(ts).toLocaleString(zh ? 'zh-CN' : 'en-GB', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
  return { zh, t, item, bossName, corpse, corpseAction, chest, stake, route, time }
}
