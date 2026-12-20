// Independent check against published no-bonus and maxed average drop columns.
// Regenerate the reference columns first with python3 scripts/import_wiki.py.
import { readFile } from 'node:fs/promises'
import { buildChest, quality } from '../src/domain/dungeons'
import { loot } from '../src/domain/data'
import { pricing } from '../src/market/pricing'
import type { Market } from '../src/market/api'
import { defaults, globalDefaults } from '../src/domain/settings'
import seed from '../src/data/snapshot.json'
type Reference = {
  floor: string
  chest: number
  quality: number
  maxed: boolean
  plus: boolean
  values: number[]
}
const columns: Reference[] = JSON.parse(await readFile('.cache/wiki-odds.json', 'utf8'))
const price = pricing(seed as unknown as Market, globalDefaults)
const settings = defaults('catacombs')
const maxed = { ...settings, treasure: 3, catBox: 10, bossLuck: 10, echo: 10, echoEcho: 10 }
let errors = 0,
  rows = 0,
  referenceDiscrepancies = 0
let maxError = 0,
  worstResidueGap = 0
for (const check of columns) {
  const c = loot.floors[check.floor].chests[check.chest]
  const q = quality(c.quality, check.plus, check.maxed ? maxed : settings)
  const info = [check.floor, check.chest, check.maxed ? 'max' : 'none']
  if (q !== check.quality) {
    errors++
    console.log('Quality', ...info, q, check.quality)
  }
  const data = buildChest(c, check.quality, 1, settings, price)
  let spent = 0
  for (const [i, [id, n, , cost]] of c.loot.entries()) {
    const part = data.parts[i]
    if (part.id !== id) throw Error('Row order mismatch in ' + check.floor + ' ' + id)
    const actual = part.count / n
    const err = Math.abs(actual - check.values[i])
    rows++
    spent += actual * cost
    // The wiki's residual Essence columns sometimes contradict total quality.
    // Count such inconsistencies separately AND check exact conservation below.
    if (cost === 1 && id === 'ESSENCE_UNDEAD') {
      const implied =
        check.quality -
        c.loot.reduce((sum, row, index) => sum + (row[3] > 1 ? row[3] * check.values[index] : 0), 0)
      if (Math.abs(implied - check.values[i]) > 0.005) {
        referenceDiscrepancies++
        worstResidueGap = Math.max(worstResidueGap, err)
        if (Math.abs(implied - actual) > 0.005) errors++
        continue
      }
    }
    maxError = Math.max(maxError, err)
    // Four decimals in percentage points on wiki, with a larger error for
    // repeated Wither Essence rolls than for singleton item probabilities.
    const tolerance = id === 'ESSENCE_WITHER' ? 5e-6 : 1e-6
    if (err > tolerance) {
      ++errors
      if (errors <= 20) console.log('Frequency', ...info, id, actual, check.values[i])
    }
  }
  if (Math.abs(check.quality - spent) > 1e-7) {
    errors++
    console.log('Quality balance', ...info, spent)
  }
}
console.log({ columns: columns.length, rows, maxError, referenceDiscrepancies, worstResidueGap, errors })
if (errors || columns.length !== 152) process.exitCode = 1
