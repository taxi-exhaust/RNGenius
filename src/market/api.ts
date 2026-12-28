import { gunzipSync } from 'fflate'
import { items } from '../domain/data'
import { fetchRotation, type Rotation } from './rotation'

export const endpoint = 'https://api.hypixel.net/v2/'
export type Level = [price: number, amount: number]
export type Book = { asks: Level[]; bids: Level[] }
export type Bazaar = { ts: number; books: Record<string, Book> }
export type Bin = { price: number; listings: number }
export type Auctions = { ts: number; bins: Record<string, Bin> }
export type Mayor = { ts: number; name: string; minister?: string; perks: string[]; rotation?: Rotation }
export type Recent = { ts: number; prices: Record<string, number> }
export type Market = { bazaar: Bazaar; auctions: Auctions; mayor: Mayor; recent?: Recent }
type Summary = { pricePerUnit: number; amount: number }
type RawBook = { buy_summary: Summary[]; sell_summary: Summary[] }
type BazaarData = { success: boolean; lastUpdated: number; products: Record<string, RawBook> }
type ElectionData = {
  success: boolean
  lastUpdated: number
  mayor: { name: string; perks: { name: string }[]; minister?: { name: string; perk: { name: string } } }
}
export type Auction = {
  bin?: boolean
  claimed?: boolean
  end: number
  item_name: string
  starting_bid: number
  item_bytes: string
  tier: string
  uuid: string
}
type Page = { success: boolean; page: number; totalPages: number; lastUpdated: number; auctions: Auction[] }
export type GetJSON = <T>(url: string) => Promise<T>

function validPrice(n: number) {
  return Number.isFinite(n) && n > 0
}
function levelList(summary: Summary[], direction: 1 | -1): Level[] {
  return summary
    .filter((s) => validPrice(s.pricePerUnit) && validPrice(s.amount))
    .sort((a, b) => direction * (a.pricePerUnit - b.pricePerUnit))
    .map((s) => [s.pricePerUnit, s.amount])
}
// Hypixel names the summaries by what the player can do immediately.
// buy_summary lists asks, sell_summary lists bids. Do not use the 2% blended prices.
export function readBazaar(data: BazaarData): Bazaar {
  if (!data.success || !data.products || !validPrice(data.lastUpdated)) throw Error('Invalid Bazaar response')
  const books: Record<string, Book> = {}
  for (const id of Object.keys(items)) {
    const book = data.products[id]
    if (book) books[id] = { asks: levelList(book.buy_summary, 1), bids: levelList(book.sell_summary, -1) }
  }
  if (!Object.keys(books).length) throw Error('Empty Bazaar')
  return { ts: data.lastUpdated, books }
}
export async function fetchBazaar(get: GetJSON) {
  return readBazaar(await get<BazaarData>(endpoint + 'skyblock/bazaar'))
}
export async function fetchRecent(get: GetJSON): Promise<Recent> {
  const data = await get<Record<string, { recent?: number }>>('https://sky.coflnet.com/api/prices/change')
  const prices: Recent['prices'] = {}
  // Match exact IDs only. A generic pet quote can refer to a different tier and level.
  for (const [id, item] of Object.entries(items)) {
    const price = data?.[id]?.recent
    if (item.source !== 'manual' && typeof price === 'number' && validPrice(price)) prices[id] = price
  }
  if (!Object.keys(prices).length) throw Error('No matching recent prices')
  return { ts: Date.now(), prices }
}
export async function fetchMayor(get: GetJSON): Promise<Mayor> {
  const [d, rotation] = await Promise.all([
    get<ElectionData>(endpoint + 'resources/skyblock/election'),
    fetchRotation(get),
  ])
  if (!d.success || !d.mayor?.name) throw Error('Invalid election response')
  const { name, minister, perks } = d.mayor
  return {
    ts: d.lastUpdated || Date.now(),
    name,
    minister: minister?.name,
    perks: [...(perks || []).map((p) => p.name), ...(minister?.perk ? [minister.perk.name] : [])],
    rotation,
  }
}

const clean = (name: string) =>
  name
    .replace(/§./g, '')
    .replace(/\[Lvl \d+\] /, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase()
const byName = new Map<string, string>()
for (const [id, meta] of Object.entries(items)) {
  if (meta.source !== 'auction') continue
  const name = meta.name.replace(/^(EPIC |LEGENDARY )/, '').replace(/ Pet$/, '')
  byName.set(clean(name) + (id.startsWith('RUNE_') ? 'i' : ''), id)
}
const endings = [...byName.entries()]
  .filter(([name]) => name.length > 5)
  .sort((a, b) => b[0].length - a[0].length)

// Read just the stack count and the string item ID in the gzipped SkyBlock NBT.
// A tag is identified by its type, big-endian name length, and complete name.
// Avoid deserializing 40k items — only candidate BINs reach this function.
export function stackInfo(encoded: string) {
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))
  const raw = gunzipSync(bytes)
  const text = new TextDecoder('latin1').decode(raw)
  const quantity = text.match(/\x01\x00\x05Count([\x01-\x40])/s)?.[1].charCodeAt(0) ?? 1
  const id = text.match(/\x08\x00\x02id\x00.([A-Z0-9_]+)/s)?.[1]
  const upgraded = text.includes('\x00\x0frarity_upgrades') || text.includes('\x00\x0dupgrade_level')
  return { quantity, id, upgraded }
}
export function identify(a: Auction) {
  const n = clean(a.item_name)
  let id = byName.get(n) ?? endings.find(([key]) => n.endsWith(key))?.[1]
  if (!id) return
  if (id.startsWith('PET_') && !id.startsWith('PET_ITEM') && !id.startsWith('PET_SKIN')) {
    if (n === 'spirit' && a.tier === 'EPIC') id = 'PET_SPIRIT_EPIC'
    else if (a.tier !== 'LEGENDARY') return
    if (!/\[Lvl 1\]/.test(a.item_name)) return
  }
  if (id.startsWith('RUNE_') && n !== clean(items[id].name) + 'i') return
  let info
  try {
    info = stackInfo(a.item_bytes)
  } catch {
    return
  }
  // Reject look-alikes such as starred variants and skins applied to other items.
  if (
    info.id &&
    info.id !== id &&
    !id.startsWith('PET_') &&
    !id.startsWith('RUNE_') &&
    id !== 'WISP_POTION' &&
    !id.startsWith('DYE_')
  )
    return
  if (info.upgraded) return
  return { id, price: a.starting_bid / info.quantity }
}

export async function fetchAuctions(
  get: GetJSON,
  onProgress?: (done: number, total: number) => void,
): Promise<Auctions> {
  const page = (i: number) => get<Page>(endpoint + 'skyblock/auctions?page=' + i)
  const first = await page(0)
  if (
    !first.success ||
    !Number.isInteger(first.totalPages) ||
    first.totalPages < 1 ||
    first.totalPages > 200 ||
    !validPrice(first.lastUpdated)
  )
    throw Error('Invalid auction index')
  const bins: Record<string, Bin> = {}
  const seen = new Set<string>()
  let count = 0,
    next = 1,
    oldest = first.lastUpdated
  function process(d: Page, i: number) {
    if (!d.success || d.page !== i || !d.auctions?.length || !validPrice(d.lastUpdated))
      throw Error('Invalid auction page')
    oldest = Math.min(oldest, d.lastUpdated)
    for (const a of d.auctions) {
      if (!a.bin || a.claimed || a.end <= first.lastUpdated || !validPrice(a.starting_bid) || seen.has(a.uuid))
        continue
      seen.add(a.uuid)
      const found = identify(a)
      if (!found) continue
      const { id, price } = found
      const last = bins[id]
      bins[id] = { price: Math.min(price, last?.price ?? Infinity), listings: (last?.listings ?? 0) + 1 }
    }
    onProgress?.(++count, first.totalPages)
  }
  process(first, 0)
  // Limit concurrency and never replace a complete snapshot with a partial one.
  let failed = false
  async function worker() {
    try {
      while (!failed && next < first.totalPages) {
        const n = next++
        process(await page(n), n)
      }
    } catch (e) {
      failed = true
      throw e
    }
  }
  await Promise.all([worker(), worker(), worker()])
  if (!Object.keys(bins).length) throw Error('No matching auctions')
  return { ts: oldest, bins }
}
