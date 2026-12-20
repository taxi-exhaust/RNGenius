// Optional, developer-run seed for offline use. Only prices and times are persisted.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { writeFile } from 'node:fs/promises'
import { fetchAuctions, fetchBazaar, fetchMayor, type GetJSON } from '../src/market/api'
import { items } from '../src/domain/data'
const run = promisify(execFile)
const get: GetJSON = async (url: string) => {
  const { stdout } = await run('curl', ['-fsSL', '--compressed', '--max-time', '45', '--retry', '2', url], {
    maxBuffer: 24_000_000,
  })
  return JSON.parse(stdout)
}
const bazaar = await fetchBazaar(get)
const mayor = await fetchMayor(get)
const auctions = await fetchAuctions(get, (n, total) => {
  if (n % 10 === 0 || n === total) console.log(n, '/', total)
})
console.log('Products', Object.keys(bazaar.books).length, 'BINs', Object.keys(auctions.bins).length)
console.log(
  'No listings',
  Object.keys(items).filter((id) => items[id].source === 'auction' && !auctions.bins[id]),
)
console.log('Auction timestamp', new Date(auctions.ts), 'Bazaar timestamp', new Date(bazaar.ts))
await writeFile('src/data/snapshot.json', JSON.stringify({ bazaar, auctions, mayor }) + '\n')
