import rawLoot from '../data/loot.json'
import rawItems from '../data/items.json'

export type Item = { name: string; source: 'bazaar' | 'auction' | 'manual'; npc: number; wiki?: string }
export type Table = Record<string, number>
export type PoolDrop = [id: string, quantity: number, weight: number | null]
export type BossDrop = [id: string, quantity: number, chance: number, level: number]
export type ChestDrop = [
  id: string,
  quantity: number,
  addCost: number,
  quality: number,
  weight: number,
  fixedChance: number,
]
export type Boss = { name: string; tiers: { fee: number; xp: number; loot: BossDrop[] }[] }
export type Chest = { price: number; quality: number; loot: ChestDrop[] }
export type Floor = { targets: Table; manualTargets?: Table; chests: Chest[] }
interface Loot {
  experiments: Table
  corpses: { pools: PoolDrop[][]; targets: Table }
  nucleus: { pool: PoolDrop[]; targets: Table }
  slayers: Boss[]
  floors: Record<string, Floor>
}
export const items = rawItems as Record<string, Item>
export const loot = rawLoot as unknown as Loot
export const routes = ['frozen-corpses', 'crystal-nucleus', 'catacombs', 'slayer', 'experimentation'] as const
export type Route = (typeof routes)[number]
export const corpses = ['Lapis', 'Umber', 'Tungsten', 'Vanguard'] as const
export const bossKeys = ['zombie', 'spider', 'wolf', 'enderman', 'vampire', 'blaze'] as const
export const chests = ['Wood', 'Gold', 'Diamond', 'Emerald', 'Obsidian', 'Bedrock']
export const roman = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
export const stakes = ['Beginner', 'High', 'Grand', 'Supreme', 'Transcendent', 'Metaphysical']
export const wiki = 'https://hypixelskyblock.minecraft.wiki/w/'
export const github = 'https://github.com/taxi-exhaust/RNGenius'
