import type { Route } from '../domain/data'
import type { Language } from '../domain/settings'
import { language, routeNames } from './language'

export type Page = Route | 'home'
const calculatorName = 'SkyBlock RNG Calculator'
const siteTitle = 'RNGenius | ' + calculatorName
export const site = 'https://taxi-exhaust.github.io/RNGenius/'
export const pagePath = (page: Page, lang: Language) =>
  (lang === 'zh' ? 'zh-CN/' : '') + (page === 'home' ? '' : page + '/')

export function pageInfo(page: Page, lang: Language) {
  const { t } = language(lang)
  const descriptions: Record<Page, string> = {
    home: t(
      'Choose the best Hypixel SkyBlock RNG Meter target for your XP and perks. Use Bazaar and Auction House prices to see when to switch drops or save XP.',
      '在 Hypixel SkyBlock 里，RNG Meter 现在选什么最划算？输入已存 XP 和加成，按 Bazaar 和 Auction House 行情实时比较预期净收益，查看何时换目标或留空攒 XP。',
    ),
    'frozen-corpses': t(
      'Decide which Frozen Corpses to open in a Glacite Mineshaft. Compare RNG Meter targets, key costs and the value of saving XP across all four corpse types.',
      '在 Glacite Mineshaft 里哪些 Frozen Corpses 值得开？按四种尸体共用的 RNG Meter XP、钥匙成本和掉落价值，计算该开哪些、选什么目标或何时攒 XP。',
    ),
    'crystal-nucleus': t(
      "Compare Crystal Nucleus RNG Meter targets such as Divan's Alloy. Estimate profit per run after robot parts, crystal costs and market fees.",
      "比较 Crystal Nucleus 的 Divan's Alloy 等 RNG Meter 目标。计入机器人零件、水晶成本和交易手续费，估算每轮净收益和目标切换时机。",
    ),
    catacombs: t(
      'Choose a Catacombs RNG Meter target by floor, run score and stored XP. Compare dungeon chest profits and see when a Kismet Feather reroll pays off.',
      '根据 Catacombs 楼层、通关评分和已存 XP 选择 RNG Meter 目标。比较地牢宝箱的净收益，查看什么时候值得用 Kismet Feather 重抽。',
    ),
    slayer: t(
      'Find the best Slayer RNG Meter drop for your boss and tier. Compare drop chances and expected net profit with your Slayer level, Magic Find and quest fees.',
      '根据 Slayer Boss、难度和等级选择 RNG Meter 目标。输入 Magic Find 和已存 XP，比较掉落概率和扣除任务费用后的预期净收益。',
    ),
    experimentation: t(
      'Choose a Superpairs RNG Meter target at the Experimentation Table. Compare book prices, your pair collection rate and the cost of using Ananke Feathers.',
      '在 Experimentation Table 的 Superpairs 中选哪本附魔书？按书价、配对成功率和 RNG Meter 已存 XP，计算使用几根 Ananke Feather 最划算。',
    ),
  }
  const heading = page === 'home' ? calculatorName : routeNames[page].name
  const title = page === 'home' ? siteTitle : heading + ' · ' + siteTitle
  const description = descriptions[page]
  const url = site + pagePath(page, lang)
  const image = site + pagePath('home', lang) + 'preview.jpg'
  const imageAlt = t('RNGenius activity selection', 'RNGenius 玩法选择页')
  const en = site + pagePath(page, 'en')
  const alternates = { en, 'zh-CN': site + pagePath(page, 'zh'), 'x-default': en }
  const meta = {
    description,
    'og:title': title,
    'og:description': description,
    'og:url': url,
    'og:locale': t('en_US', 'zh_CN'),
    'og:image': image,
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': imageAlt,
    'twitter:title': title,
    'twitter:description': description,
    'twitter:image': image,
    'twitter:image:alt': imageAlt,
  }
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: title,
    description,
    url,
    image,
    inLanguage: t('en', 'zh-CN'),
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any',
    isAccessibleForFree: true,
  }
  return { heading, title, description, url, alternates, meta, schema }
}

// Reuse the built page's tags when the calculator changes routes without a reload.
export function updatePage(page: Page, lang: Language) {
  const { title, url, alternates, meta, schema } = pageInfo(page, lang)
  document.documentElement.lang = schema.inLanguage
  document.title = title
  for (const [key, value] of Object.entries(meta)) {
    const attr = key.startsWith('og:') ? 'property' : 'name'
    const tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
    if (tag) tag.content = value
  }
  document.head.querySelector('link[rel="canonical"]')?.setAttribute('href', url)
  for (const [locale, href] of Object.entries(alternates)) {
    document.head.querySelector(`link[hreflang="${locale}"]`)?.setAttribute('href', href)
  }
  const data = document.head.querySelector('script[type="application/ld+json"]')
  if (data) data.textContent = JSON.stringify(schema)
}
