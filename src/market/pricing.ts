import { items } from '../domain/data'
import { enabled, type Global } from '../domain/settings'
import type { Market, Level } from './api'

export type Quote = {
  gross: number
  net: number
  via: 'manual' | 'npc' | 'auction' | 'bazaar' | 'recent' | 'none'
  missing: boolean
  partial: boolean
}
export const motes: Record<string, number> = {
  COVEN_SEAL: 10,
  MCGRUBBER_BURGER: 30000,
  UNFANGED_VAMPIRE_PART: 50000,
}
export function fill(levels: Level[], amount: number) {
  let total = 0,
    left = amount
  for (const [price, size] of levels) {
    const qty = Math.min(size, left)
    total += price * qty
    left -= qty
    if (left <= 0) break
  }
  return { total, left }
}
export function binFees(price: number, multiplier: number, duration: number) {
  const listing = price * (price > 100_000_000 ? 0.025 : price >= 10_000_000 ? 0.02 : 0.01)
  const collection = Math.max(0, Math.min(price - 1_000_000, price * 0.01 * multiplier))
  return Math.min(price, listing + collection + duration)
}
export function pricing(market: Market, g: Global, pricePerMote = 0) {
  const taxFactor = enabled(market, g.derpy, 'QUAD TAX') ? 4 : 1
  const salesTax = g.taxes ? (0.0125 - 0.00125 * g.flipper) * taxFactor : 0
  const quotes = new Map<string, Quote>()
  function quote(id: string, side: 'buy' | 'sell' = 'sell', qty = 1): Quote {
    const key = id + ':' + side + ':' + qty
    const cached = quotes.get(key)
    if (cached) return cached
    const meta = items[id]
    if (!meta) throw Error('Missing item ' + id)
    const override = g.overrides[id]
    const manual = override?.[side]
    // Keep an edited buy as the reference for automatic sales so changes
    // to fees, the instant discount and NPC offers still affect proceeds.
    const reference = override?.buy ?? (g.priceMode === 'recent' ? market.recent?.prices[id] : undefined)
    const source = override?.buy !== undefined ? 'manual' : 'recent'
    const buy = side === 'buy'
    const instant = (buy ? g.buyMode : g.sellMode) === 'instant'
    let via: Quote['via'] = 'none'
    let gross = 0,
      net = 0,
      partial = false
    const npcPrice = meta.npc || (motes[id] || 0) * pricePerMote
    if (manual !== undefined) {
      via = 'manual'
      gross = net = manual * qty
    } else if (meta.source === 'bazaar' && reference !== undefined) {
      via = source
      gross = reference * qty
      net = buy ? gross : gross * (1 - salesTax)
    } else if (meta.source === 'bazaar') {
      const book = market.bazaar.books[id]
      if (book) {
        const levels = buy === instant ? book.asks : book.bids
        // Sell only into bids beating the guaranteed NPC payout after tax.
        // Remaining units can go to the NPC, even when the book has deep low bids.
        const usable =
          !buy && g.npc && npcPrice > 0 ? levels.filter(([v]) => v * (1 - salesTax) > npcPrice) : levels
        const matched = instant
          ? fill(usable, qty)
          : { total: (usable[0]?.[0] ?? 0) * qty, left: usable.length ? 0 : qty }
        partial = matched.left > 0 && matched.left < qty
        if (matched.total > 0) {
          via = 'bazaar'
          gross = matched.total
          net = buy ? gross : gross * (1 - salesTax)
          if (partial && !buy && g.npc) net += matched.left * npcPrice
        }
      }
    } else if (meta.source === 'auction') {
      const bin = reference ?? market.auctions.bins[id]?.price
      if (bin !== undefined) {
        via = reference !== undefined ? source : 'auction'
        const unit = bin * (buy || !instant ? 1 : 1 - g.binDiscount / 100)
        gross = unit * qty
        net = buy || !g.taxes ? gross : qty * (unit - binFees(unit, taxFactor, g.binDurationFee))
      }
    }
    // Explicit net proceeds are final, even if deliberately lower than NPC.
    if (manual === undefined && !buy && g.npc && npcPrice * qty > net) {
      via = 'npc'
      net = gross = npcPrice * qty
      partial = false
    }
    const result = { gross, net, via, missing: via === 'none' && meta.source !== 'manual', partial }
    quotes.set(key, result)
    return result
  }
  const sell = (id: string, n = 1) => quote(id, 'sell', n).net
  const buy = (id: string, n = 1) => {
    const q = quote(id, 'buy', n)
    return q.missing || q.partial ? Infinity : q.net
  }
  return { quote, sell, buy, taxFactor, salesTax, moltenForge: enabled(market, 'auto', 'Molten Forge') }
}
export type Pricing = ReturnType<typeof pricing>
