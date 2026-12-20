import type { Global, PriceOverride } from '../domain/settings'

// A blank cell restores its feed. Zero is a valid, intentional estimate.
export function parsePrice(text: string): number | undefined | null {
  const clean = text.normalize('NFKC').trim().toLowerCase().replace('。', '.')
  if (!clean) return undefined
  const match = clean.match(/^((?:\d{1,3}(?:[, ]\d{3})+|\d+)(?:\.\d*)?|\.\d+)\s*([kmbt]?)$/)
  if (!match) return null
  const factor = { k: 1000, m: 1e6, b: 1e9, t: 1e12 }[match[2]] ?? 1
  const value = Number(match[1].replace(/[, ]/g, '')) * factor
  if (!Number.isFinite(value) || value > 1e12 || (value > 0 && value < 0.005)) return null
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function withPrice(
  overrides: Global['overrides'],
  id: string,
  side: keyof PriceOverride,
  value?: number,
) {
  const next = { ...overrides }
  const item = { ...next[id] }
  if (value === undefined) delete item[side]
  else item[side] = value
  if (Object.keys(item).length) next[id] = item
  else delete next[id]
  return next
}
