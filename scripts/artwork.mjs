// Optional maintenance command after scripts/import_wiki.py. Pack original game renders
// in a single, transparent atlas to avoid a request for every row in the calculator.
import sharp from 'sharp'
import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir, access } from 'node:fs/promises'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'

const run = promisify(execFile)
const files = JSON.parse(await readFile('.cache/artwork.json', 'utf8'))
const items = JSON.parse(await readFile('src/data/items.json', 'utf8'))
const base = 'https://hypixelskyblock.minecraft.wiki'
const locations = {
  mine: 'Glacite_Mineshafts.png?197fc',
  nucleus: 'Crystal_Nucleus.png?dd26d',
  dungeon: 'F7NecronPhase.png?a69bb',
  end: 'Dragon%27s_Nest.png?ad128',
  crypts: 'Crypts.png?b5832',
  burrow: 'Arachne%27s_Burrow.png?9042b',
  cave: 'Howling_Cave.png?c4d3f',
  oubliette: 'Oubliette.png?cc53e',
  tomb: 'Smoldering_Tomb.png?600b2',
  library: 'Library.png?927bd',
}
const scenes = {
  ...locations,
  lapis: 'Lapis_Corpse.png?5d5a9',
  umber: 'Umber_Corpse.png?8ca0a',
  tungsten: 'Tungsten_Corpse.png?4ab69',
  vanguard: 'Vanguard_Corpse.png?9c215',
  table: 'Experimentation_Table_Render.png?8eefd',
  zombie: 'Revenant_Horror.png?34a7e',
  spider: 'Tarantula_Broodfather.png?c54bd',
  wolf: 'Wolf_%28angry%29.png?bc8ea',
  enderman: 'Enderman.png?e7e3a',
  vampire: 'Riftstalker_Bloodfiend.png?1b5da',
  blaze: 'Blaze.gif?9b67b',
  bedrock: 'Bedrock_Chest_Render.png?5760a',
  obsidian: 'Obsidian_Chest_Render.png?ac2a9',
}
const extra = {
  PITY: 'Daemon_Shard.png?30b0d',
  JUICE: 'RNG_Juice.png?2227a',
  HOTM: 'Heart_of_the_Mountain.png?5bea4',
  OMELETTE: 'Blue_Cheese_Goblin_Omelette.png?82aaf',
  COMPASS: 'Compass.png?aa246',
  FAIRY: 'Fairy_Soul.png?29c61',
  AATROX: 'Aatrox_Head.png?4fa47',
  PAUL: 'Paul_Head.png?9cf7f',
  ANVIL: 'Anvil.png?aeaf2',
  QUILL: 'Book_and_Quill.png?310a5',
  CHEST: 'Chest.png?35936',
  CLOCK: 'Clock.png?870d7',
  PICKAXE: 'Diamond_Pickaxe.png?35ffb',
  SWORD: 'Diamond_Sword.png?a36d5',
  STAR: 'Nether_Star.png?90e38',
  XP_ORB: 'Experience_Orb.png?89c69',
  EMERALD_ITEM: 'Emerald.png?c1511',
  MOLE: 'Mole_Pet.png?18d21',
  SAPPHIRE: 'Sapphire_Crystal.png?a28cc',
  TREASURE: 'Treasure_Artifact.png?f59ad',
  WITHER: 'Wither_Skeleton_Skull.png?31956',
  JADE: 'Jade_Crystal.png?e95c4',
  ICE: 'Sea_Lantern.png?41da8',
  LANTERN: 'Lantern.png',
  CRYSTAL: 'Crystal_Fragment.png?3240e',
  GOLD_COIN: 'Gold_Nugget.png',
  FROZEN: 'Vanguard_Helmet.png?9bf3a',
  CATA: 'Mort_Skull.png?1c618',
  SLAYER: 'Maddox_Batphone.png?15587',
  EXPERIMENTATION: 'Enchanted_Book.png?ba15a',
  TABLE: 'Experimentation_Table.png?829c1',
  COINS: 'Coins.png?72609',
  KISMET_FEATHER: 'Kismet_Feather.png?ad43c',
  ANANKE_FEATHER: 'Enchanted_Feather.png?a47eb',
  EXP_BOTTLE: 'Bottle_o%27_Enchanting.png?04315',
  PERFECT_PLATE: 'Perfect_Plate.png?60491',
  SLUDGE_JUICE: 'Sludge_Juice.png?fe2fe',
  GRAND_EXP_BOTTLE: 'Bottle_o%27_Enchanting.png?04315',
  COLOSSAL_EXP_BOTTLE: 'Bottle_o%27_Enchanting.png?04315',
  DUNGEON_CHEST_KEY: 'Dungeon_Chest_Key.png?159e4',
  PRECURSOR_APPARATUS: 'Precursor_Apparatus.png?1e97e',
  JUNGLE_KEY: 'Jungle_Key.png',
  DICE: 'High_Class_Archfiend_Dice.gif?3b66d',
  BEDROCK: 'Bedrock_Chest_Render.png?5760a',
  OBSIDIAN: 'Obsidian_Chest_Render.png?ac2a9',
  DIAMOND: 'Diamond_Chest_Render.png?8833d',
  GOLD: 'Gold_Chest_Render.png?06422',
  EMERALD: 'Emerald_Chest_Render.png?b8a14',
  WOOD: 'Wood_Chest_Render.png?2f0b5',
}
for (const [id, file] of Object.entries(extra)) files[id] = '/images/' + file
for (const id of Object.keys(items))
  if (id.startsWith('ENCHANTMENT_') && !files[id]) files[id] = files.EXPERIMENTATION
const unique = [...new Set(Object.values(files))].sort()
const root = '.cache/img/'
await mkdir(root, { recursive: true })
const local = (file) => root + file.split('/').pop().split('?')[0]
const queue = [...new Set([...Object.values(scenes).map((f) => '/images/' + f), ...unique])]
async function download() {
  while (queue.length) {
    const file = queue.shift()
    if (!/^\/images\/[^/]+$/.test(file)) throw Error(file)
    const dest = local(file)
    try {
      await access(dest)
    } catch {
      try {
        await run('curl', ['-fsSL', '--retry', '2', '--max-time', '30', base + file, '-o', dest])
      } catch (e) {
        console.warn('Missing image', file, e.message)
      }
    }
  }
}
await Promise.all(Array.from({ length: 4 }, download))
const output = 'public/art/'
await mkdir(output, { recursive: true })
// A logical pixel is opaque or transparent. Avoid antialiasing and fractional
// alpha at the silhouette, including inputs that are high-res Wiki renders.
async function pixelSource(file, width, height, fit) {
  const { data, info } = await sharp(local(file))
    .ensureAlpha()
    .resize(width, height, { fit, background: '#00000000', kernel: 'nearest', fastShrinkOnLoad: false })
    .raw()
    .toBuffer({ resolveWithObject: true })
  for (let i = 3; i < data.length; i += 4) data[i] = data[i] >= 128 ? 255 : 0
  return sharp(data, { raw: info })
}
for (const [name, file] of Object.entries(scenes)) {
  const photo = Object.hasOwn(locations, name)
  if (photo) {
    await sharp(local(file))
      .resize({ width: 1800, withoutEnlargement: true })
      .webp({ quality: 85 })
      .toFile(output + name + '.webp')
  } else {
    // Character and container art has a fixed-height grid. The UI renders
    // these at 1×, 2×, 3× or 4× their native size without stretching.
    const model = await pixelSource(file, null, 80, 'inside')
    await model.webp({ lossless: true }).toFile(output + name + '.webp')
    // A native compact render gives the four bodies a 128px and 192px
    // option between the usual 80px steps on short laptop screens.
    if (file.includes('_Corpse.')) {
      const compact = await pixelSource(file, null, 64, 'inside')
      await compact.webp({ lossless: true }).toFile(output + name + '-64.webp')
    }
  }
}
const side = 32,
  cols = 16,
  rows = Math.ceil(unique.length / cols)
const sprites = []
for (const [i, file] of unique.entries()) {
  const meta = await sharp(local(file)).metadata()
  // Vanilla 16×16 textures are commonly uploaded at 160×160. Collapse
  // each 10×10 tile before doubling so one texel occupies exactly four dots.
  const native = meta.width === 160 && meta.height === 160 ? 16 : side
  const source = await pixelSource(file, native, native, 'contain')
  const input = await source.resize(side, side, { kernel: 'nearest' }).png().toBuffer()
  sprites.push({ input, top: Math.floor(i / cols) * side, left: (i % cols) * side })
}
await sharp({ create: { width: side * cols, height: side * rows, channels: 4, background: '#00000000' } })
  .composite(sprites)
  .webp({ lossless: true })
  .toFile(output + 'items.webp')
const index = Object.fromEntries(
  Object.keys(files)
    .sort()
    .map((key) => [key, unique.indexOf(files[key])]),
)
const hashes = {}
for (const name of [
  ...Object.keys(scenes),
  ...['lapis', 'umber', 'tungsten', 'vanguard'].map((n) => n + '-64'),
  'items',
]) {
  const bytes = await readFile(output + name + '.webp')
  hashes[name] = createHash('sha256').update(bytes).digest('hex').slice(0, 10)
}
await writeFile('src/data/icons.json', JSON.stringify({ cols, rows, index, hashes }, null, 2) + '\n')
const sources = [...new Set([...Object.values(scenes), ...unique.map((path) => path.slice(8))])].sort()
const links = sources.map((file) => base + '/w/File:' + file.split('?')[0])
await writeFile(
  'public/art/sources.txt',
  [
    'SkyBlock screenshots and item renders from the Hypixel SkyBlock Wiki community.',
    'Each file page lists the upload history, authors and individual licensing details.',
    'Game imagery belongs to Hypixel Inc., Mojang Studios and their respective owners.',
    'Wiki contributions are under CC BY-NC-SA 3.0 unless otherwise noted. Images are resized,',
    're-encoded as WebP or packed together in the item atlas. These remain separate from the AGPL code.',
    'https://creativecommons.org/licenses/by-nc-sa/3.0/',
    'https://hypixelskyblock.minecraft.wiki/w/Hypixel_SkyBlock_Wiki:Copyrights',
    'Foreground art uses nearest-neighbor sampling on integer grids. The die is drawn with SVG paths. Interface icons are from Tabler Icons.',
    '',
    ...links,
  ].join('\n') + '\n',
)
console.log(unique.length, 'unique item renders', Object.keys(index).length, 'entries')
