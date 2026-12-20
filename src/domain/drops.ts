import { chests } from './data'
import { clamp, type Component, type Encounter } from './strategy'

// Each pool already combines the rolls of one item. The remaining duplicates
// are fixed rewards plus extra copies (Essence, Fine gems and Slayer tokens).
// Sum the quantities, never the chances. A fixed copy makes the item certain.
export function mergeDrops(parts: Component[]): Component[] {
  const rows = new Map<string, Component>()
  for (const part of parts) {
    const row = rows.get(part.id)
    if (!row) {
      rows.set(part.id, { ...part })
      continue
    }
    row.count += part.count
    row.net += part.net
    if (part.chance === 1 || row.chance === 1) row.chance = 1
  }
  return [...rows.values()]
}

export type DropSource = {
  name: string
  chance?: number
  selected?: number
  approximate?: boolean
}
export type Drop = {
  chance?: number
  approximate?: boolean
  need?: number
  sources: DropSource[]
}

// Natural appearance is independent of item prices and the optimizer's
// purchase/skip decisions. Keep it distinct from the chance to spend XP.
export function dropOdds(events: Encounter[], xp: number) {
  const drops: Record<string, Drop> = {}
  const total = events.reduce((s, e) => s + e.weight, 0) || 1
  for (const e of events) {
    const goals = new Map(e.goals.map((g) => [g.id, g]))
    const row = (id: string): Drop => (drops[id] ??= { sources: [] })
    if (e.chestDrops) {
      for (const [i, chest] of e.chestDrops.entries()) {
        for (const [id, chance] of Object.entries(chest)) {
          const d = row(id)
          const g = i === e.chestDrops.length - 1 ? goals.get(id) : undefined
          const selected = g?.eval(xp / g.need).appearance
          d.sources.push({ name: chests[i], chance, selected })
          // A run offers independent chests. Count an item seen in two only once.
          const prev = d.chance ?? 0
          d.chance = clamp(prev + (1 - prev) * chance)
          if (g) d.need = g.need
        }
      }
      continue
    }
    for (const { id, chance, approximate } of mergeDrops(e.parts)) {
      const d = row(id)
      const g = goals.get(id)
      const selected = g && (chance !== undefined || xp >= g.need) ? g.eval(xp / g.need).chance : undefined
      d.sources.push({ name: e.name, chance, selected, approximate })
      if (g) d.need = g.need
      // Corpse types are mutually exclusive. Count one randomly encountered
      // corpse as opened, even if the corresponding key is currently too costly.
      if (chance !== undefined) d.chance = clamp((d.chance ?? 0) + (e.weight / total) * chance)
      if ((approximate || chance === undefined) && e.weight) d.approximate = true
    }
  }
  return drops
}
