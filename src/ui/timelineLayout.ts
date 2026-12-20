import { clamp } from '../domain/strategy'
import { number } from './language'

/** Round the displayed figure without turning partial progress into 0 or 100. */
export function percentXP(x: number, limit: number, digits = 2) {
  if (x <= 0) return '0%'
  if (x >= limit) return '100%'
  const percent = (100 * x) / limit
  while (digits < 10 && (+percent.toFixed(digits) === 100 || +percent.toFixed(digits) === 0)) digits++
  return number(percent, digits) + '%'
}

/** Display additional digits for adjacent switches that would look identical. */
export function switchPercent(points: number[], limit: number) {
  return points.map((x, i) => {
    let digits = 2
    while (
      digits < 10 &&
      [points[i - 1], points[i + 1]].some(
        (n) => n !== undefined && percentXP(x, limit, digits) === percentXP(n, limit, digits),
      )
    )
      digits++
    return percentXP(x, limit, digits)
  })
}

export type Marker = {
  index: number
  left: number
  width: number
  anchor: number
  start: number
  depth: number
}
export type MarkerRow = { below: boolean; markers: Marker[]; levels: number }
/**
 * Pack captions without moving the real XP axis. Alternate above and below
 * once a single row would shrink labels too much. Additional tiers use the
 * gaps between columns to reach the axis, even across a narrow phone.
 */
export function packMarkers(fractions: number[], size: number, gutter: number): MarkerRow[] {
  if (!fractions.length || size <= 0) return []
  const gap = size < 530 ? 6 : 10
  const min = size < 390 ? 130 : size < 790 ? 151 : 186
  const capacity = Math.max(1, Math.floor((size + gap) / (min + gap)))
  const count = fractions.length > capacity ? 2 : 1
  const rows: MarkerRow[] = Array.from({ length: count }, (_, i) => ({
    below: i === 1,
    markers: [],
    levels: 1,
  }))
  for (const [index, f] of fractions.entries()) {
    const anchor = gutter + clamp(f) * (size - gutter)
    rows[index % count].markers.push({ anchor, index, left: 0, width: 0, start: 0, depth: 0 })
  }
  for (const row of rows) {
    const { markers } = row
    const columns = Math.min(markers.length, capacity)
    const width = Math.min(size >= 1200 ? 261 : 224, (size + gap) / columns - gap)
    row.levels = Math.ceil(markers.length / columns)
    let edge = 0
    for (let c = 0; c < columns; c++) {
      // Adjacent starts share a column when the screen needs multiple tiers.
      const group = markers.slice(
        Math.ceil((c * markers.length) / columns),
        Math.ceil(((c + 1) * markers.length) / columns),
      )
      const right = size - width - (columns - c - 1) * (width + gap)
      const left = clamp(group[0].anchor - width / 2, edge, Math.max(right, edge))
      const channel = group.length === 1 ? 0 : Math.min(width * 0.14, group.length * 3)
      for (const [i, m] of group.entries()) {
        m.left = left + channel
        m.width = width - channel
        m.depth = group.length - i - 1
        m.start = m.depth
          ? left + (channel * i) / (group.length - 1)
          : clamp(m.anchor, m.left, m.left + m.width)
      }
      edge = left + width + gap
    }
  }
  return rows
}

export type Opening = 'open' | 'skip' | 'claim' | 'excluded' | 'absent' | 'missing'
export function openingAt(
  p: { kind: string; missing: number; open: number; eligible: number },
  index: number,
  event: { disabled?: boolean; weight: number },
): Opening {
  const bit = 1 << index
  if (event.disabled) return 'excluded'
  if (!event.weight) return 'absent'
  if (p.missing & bit) return 'missing'
  if (!(p.open & bit)) return 'skip'
  return p.kind === 'claim' && p.eligible & bit ? 'claim' : 'open'
}
