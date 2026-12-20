import { items, chests, corpses, loot, stakes, type Route } from '../domain/data'
import labels from '../data/zh.json'
import type { Language } from '../domain/settings'
export const routeNames: Record<Route, [string, string, string, string]> = {
  'frozen-corpses': ['Frozen Corpses', '冰冻尸体', 'ICE', 'Frozen_Corpse'],
  'crystal-nucleus': ['Crystal Nucleus', '水晶核心', 'CRYSTAL', 'Crystal_Nucleus'],
  catacombs: ['Catacombs', '地下城', 'CATA', 'Dungeon_Reward_Chest'],
  slayer: ['Slayer', '讨伐', 'SLAYER', 'Slayer_Boss'],
  experimentation: ['Experiments', '附魔实验', 'EXPERIMENTATION', 'Experiments'],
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
const special: Record<string, [string, string]> = {
  bits: ['Bits', 'Bits 点数'],
  powder: ['Glacite Powder', '冰川粉末'],
  quest: ['Quest fee', '任务费用'],
  motes: ['Motes', '微粒'],
  pass: ['Crystal Hollows pass', '水晶洞穴通行费'],
  mithril: ['Mithril Powder', '秘银粉末'],
  gemstone: ['Gemstone Powder', '宝石粉末'],
}
export function language(lang: Language) {
  const zh = lang === 'zh'
  const t = (en: string, cn: string) => (zh ? cn : en)
  const item = (id: string) =>
    special[id]?.[+zh] ?? (zh ? (labels as Record<string, string>)[id] : undefined) ?? items[id]?.name ?? id
  const bossName = (i: number) =>
    t(loot.slayers[i].name, ['亡魂恐魔', '狼蛛育母', '斯文狼王', '虚空魔神', '裂隙吸血鬼', '炼狱魔王'][i])
  const corpse = (i: number) => t(corpses[i], ['青金石', '棕土', '钨', '先锋'][i])
  const chest = (i: number) =>
    t(chests[i] + ' Chest', ['木', '黄金', '钻石', '绿宝石', '黑曜石', '基岩'][i] + '宝箱')
  const stake = (i: number) => t(stakes[i], ['初级', '高级', '宏大', '至尊', '超凡', '形而上'][i])
  const route = (r: Route) => routeNames[r][+zh]
  const time = (ts: number) =>
    new Date(ts).toLocaleString(zh ? 'zh-CN' : 'en-GB', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
  return { zh, t, item, bossName, corpse, chest, stake, route, time }
}
