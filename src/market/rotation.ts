import { type Route, items } from '../domain/data'
import type { Settings } from '../domain/settings'
import type { GetJSON, Market } from './api'

export type Rotation = { year: number; dyes: [string, string, string] }
const source =
  'https://hypixelskyblock.minecraft.wiki/api.php?action=parse&page=Vincent&prop=text&format=json&formatversion=2&origin=*'
const key = 'rngenius.vincent.v1'
// The first SkyBlock day was June 11, 2019, 17:55 UTC. Years last 372 × 20 minutes.
export const skyblockYear = (ms: number) => 1 + Math.floor((ms - 1560275700000) / 446400000)
const valid = (r?: Rotation) =>
  !!r &&
  Array.isArray(r.dyes) &&
  r.dyes.length === 3 &&
  r.dyes.every((s) => typeof s === 'string' && /^DYE_[A-Z][A-Z0-9_]{0,59}$/.test(s))
type Page = { parse: { text: string } }
export function parseRotation(page: Page, year: number): Rotation | undefined {
  // Read only plain labels from the Wiki's numeric year row. No HTML is injected.
  const text = page?.parse?.text
  if (typeof text !== 'string') return
  for (const row of text.split(/<tr(?:\s[^>]*)?>/i)) {
    const cells = Array.from(row.split('</tr>')[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi), (m) =>
      m[1]
        .replace(/<[^>]*>/g, '')
        .replace(/&(?:nbsp|#160|#xa0);/gi, ' ')
        .trim(),
    )
    if (cells.length !== 4 || cells[0] !== String(year)) continue
    const dyes = cells.slice(1).map(
      (label) =>
        'DYE_' +
        label
          .toUpperCase()
          .replace(/ DYE$/, '')
          .replace(/[^A-Z0-9]+/g, '_'),
    ) as Rotation['dyes']
    if (valid({ year, dyes })) return { year, dyes }
  }
}
export async function fetchRotation(get: GetJSON, now = Date.now()) {
  const year = skyblockYear(now)
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (saved?.year === year && valid(saved)) return saved as Rotation
  } catch {
    /* Also runs during server-side snapshot generation. */
  }
  try {
    const rotation = parseRotation(await get<Page>(source), year)
    if (rotation)
      try {
        localStorage.setItem(key, JSON.stringify(rotation))
      } catch {
        /* optional */
      }
    return rotation
  } catch {
    return undefined
  }
}

export function dyeFor(page: Route, boss: number, floor: string) {
  if (page === 'catacombs') return floor === 'M5' ? 'DYE_LIVID' : floor === 'M7' ? 'DYE_NECRON' : undefined
  if (page === 'slayer')
    return ['DYE_MATCHA', 'DYE_BRICK_RED', 'DYE_CELESTE', 'DYE_BYZANTIUM', 'DYE_SANGRIA', 'DYE_FLAME'][boss]
  return page === 'experimentation'
    ? 'DYE_NADESHIKO'
    : page === 'crystal-nucleus'
      ? 'DYE_JADE'
      : 'DYE_FROSTBITTEN'
}
export function dyeEffect(market: Market, page: Route, boss: number, floor: string, s: Settings) {
  const dye = dyeFor(page, boss, floor)
  const { rotation } = market.mayor
  const known = rotation?.year === skyblockYear(Date.now()) && valid(rotation)
  const index = dye && items[dye] && known ? rotation.dyes.indexOf(dye) : -1
  const rate = index === 2 ? 3 : index >= 0 ? 2 : 1
  return { dye, known, year: rotation?.year, rate, multiplier: s.autoDye ? rate : s.dye }
}
