import { clamp } from '../domain/strategy'
import { number } from './language'

/** Round the displayed figure without turning partial progress into 0 or 100. */
export function percentXP(x: number, scale: number, digits = 2) {
  if (x <= 0) return '0%'
  if (x === scale) return '100%'
  const percent = (100 * x) / scale
  while (digits < 10 && (+percent.toFixed(digits) === 100 || +percent.toFixed(digits) === 0)) digits++
  return number(percent, digits) + '%'
}

/** Display additional digits for adjacent switches that would look identical. */
export function switchPercent(points: number[], scale: number) {
  return points.map((x, i) => {
    let digits = 2
    while (
      digits < 10 &&
      [points[i - 1], points[i + 1]].some(
        (n) => n !== undefined && percentXP(x, scale, digits) === percentXP(n, scale, digits),
      )
    )
      digits++
    return percentXP(x, scale, digits)
  })
}

// Keep the scale label even when a delayed claim falls just a few
// pixels away. The final card already gives its XP and percentage.
export function extendedTicks(scale: number, limit: number, width: number) {
  const gap = Math.min(0.45, 54 / width) * limit
  const step = (scale / 4) * 2 ** Math.max(0, Math.ceil(Math.log2(gap / (scale / 4))))
  const ticks = [scale]
  for (let x = 0; x <= limit; x += step) {
    if (Math.abs(x - scale) >= gap && (x <= scale || limit - x >= gap / 2)) ticks.push(x)
  }
  return ticks.sort((a, b) => a - b)
}

export type Marker = {
  index: number
  left: number
  width: number
  anchor: number
  start: number
  depth: number
}
export type MarkerLayout = { markers: Marker[]; levels: number }
/**
 * All cards sit above the tracks. Alternate heights when a group of switches
 * bunches up or a single row would shrink the text. Leave an open channel
 * through each lower row for the line from each higher card.
 */
export function packMarkers(fractions: number[], size: number, gutter: number): MarkerLayout {
  const count = fractions.length
  if (!count || size <= 0) return { markers: [], levels: 0 }
  const gap = size < 530 ? 8 : 10
  const min = size < 390 ? 130 : size < 790 ? 151 : 186
  const capacity = Math.max(1, Math.floor((size + gap) / (min + gap)))
  const anchors = fractions.map((f) => gutter + clamp(f) * (size - gutter))
  const crowded = anchors.some((x, i) => i > 0 && x - anchors[i - 1] < min * 0.55)
  // Three or more full-size callouts can sit side by side even when their
  // anchors bunch up near the guarantee. The elbows keep the true positions.
  const fitsRow = count >= 3 && size + gap >= count * (186 + gap)
  let levels = Math.max(crowded && !fitsRow ? 2 : 1, Math.ceil(count / capacity))
  let columns = Math.ceil(count / levels)
  // Very long lists on a small phone need room for the connector channels.
  while (columns > 1 && (size + gap) / columns - gap - (levels - 1) * 5 < 112) {
    columns--
    levels = Math.ceil(count / columns)
  }
  const space = (size + gap) / columns - gap
  const desired = size >= 1200 ? 261 : 224
  const shift =
    levels === 1
      ? 0
      : Math.min(
          (desired * 0.48) / (levels - 1),
          Math.max(5, (space - min + (size >= 530 ? 4 : 14)) / (levels - 1)),
        )
  const width = Math.min(desired, space - shift * (levels - 1))
  const markers: Marker[] = []
  // A pair can spread out independently. More than two tiers instead use
  // a fixed staircase within each column, even on a phone.
  let edge = 0
  for (let c = 0; c < columns; c++) {
    const first = c * levels
    const n = Math.min(levels, count - first)
    const block = width + (levels - 1) * shift
    const right = size - block - (columns - c - 1) * (block + gap)
    const left = clamp(anchors[first] - width / 2, edge, Math.max(right, edge))
    for (let j = 0; j < n; j++) {
      const index = first + j
      const anchor = anchors[index]
      const x =
        levels === 2 && j === 1
          ? clamp(anchor - width / 2, left + shift, Math.max(left + shift, right + shift))
          : n === 1
            ? clamp(anchor - width / 2, left, right + block - width)
            : left + j * shift
      markers.push({ index, left: x, width, anchor, start: clamp(anchor, x, x + width), depth: levels - 1 - j })
    }
    const last = markers[markers.length - 1]
    edge = last.left + width + gap
  }
  for (const [i, m] of markers.entries()) {
    if (!m.depth) continue
    const next = markers[i + 1]
    // The bottom of the card is the highest point of its connector.
    if (next && next.depth < m.depth) m.start = clamp(m.anchor, m.left, Math.min(m.left + width, next.left - 3))
  }
  return { markers, levels }
}

export type Opening = 'open' | 'skip' | 'claim' | 'excluded' | 'absent' | 'missing'
export function openingAt(
  p: { kind: string; missing: number; open: number; eligible: number; claims?: number },
  index: number,
  event: { disabled?: boolean; weight: number },
): Opening {
  const bit = 1 << index
  if (event.disabled) return 'excluded'
  if (!event.weight) return 'absent'
  if (p.missing & bit) return 'missing'
  if (!(p.open & bit)) return 'skip'
  return (p.claims ?? (p.kind === 'claim' ? p.eligible : 0)) & bit ? 'claim' : 'open'
}

// Keep captions below their own bands. A switch may cover just one XP, so
// reserve a readable caption for the active band even at the 100% endpoint.
// Only captions borrow space. The actual intervals and their anchors stay exact.
export function packCaptions(
  starts: number[],
  active: number,
  width: number,
  minimum: number,
  cursor?: number,
) {
  const space = Math.min(minimum, width)
  const end = (i: number) => starts[i + 1] ?? width
  const center = (starts[active] + end(active)) / 2
  const short = end(active) - starts[active] < space
  let left = short ? clamp(center - space / 2, 0, width - space) : starts[active]
  let right = short ? left + space : end(active)
  // The shared cursor crosses the gaps between corpse tracks. Move only
  // a caption it would cover, leaving all other labels centred as usual.
  const gap = 6
  if (cursor !== undefined && Math.abs(cursor - (left + right) / 2) < space / 2 + gap) {
    const before = cursor - gap - space
    const after = cursor + gap
    if (before >= 0 && (cursor >= center || after + space > width)) {
      left = before
      right = before + space
    } else if (after + space <= width) {
      left = after
      right = after + space
    }
  }
  return starts.map((start, i) => {
    if (i === active) return { left, width: right - left, short }
    const x = i > active ? Math.max(start, right) : start
    const size = (i < active ? Math.min(end(i), left) : end(i)) - x
    return size >= space ? { left: x, width: size, short: false } : undefined
  })
}
