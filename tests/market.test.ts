import test from 'node:test'
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import {
  fetchAuctions,
  fetchMayor,
  fetchRecent,
  identify,
  readBazaar,
  stackInfo,
  type Auction,
  type Market,
  type GetJSON,
} from '../src/market/api'
import { globalDefaults as base } from '../src/domain/settings'
import { withPrice } from '../src/market/overrides'
import { pricing, binFees, fill } from '../src/market/pricing'
import { parseRotation, skyblockYear, dyeEffect } from '../src/market/rotation'
import { defaults } from '../src/domain/settings'
import { items } from '../src/domain/data'

const levels = (...rows: number[][]) => rows.map(([pricePerUnit, amount]) => ({ pricePerUnit, amount }))
const bazaar = readBazaar({
  success: true,
  lastUpdated: 1000,
  products: {
    UMBER_KEY: { buy_summary: levels([135, 15], [120, 2], [0, 2]), sell_summary: levels([99, 4], [100, 2]) },
    SKELETON_KEY: { buy_summary: [], sell_summary: [] },
    FROZEN_SCUTE: { buy_summary: levels([1e7, 3]), sell_summary: levels([4000000, 1]) },
  },
})
const market: Market = {
  bazaar,
  auctions: { ts: 10, bins: { SHATTERED_PENDANT: { price: 1e8, listings: 3 } } },
  mayor: { name: 'Paul', perks: [], ts: 100 },
}
const approx = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ≠ ' + b)

test('SkyCofl keeps only positive recent prices for exact, tradable item IDs', async () => {
  const get = (async (url: string) => {
    assert.equal(url, 'https://sky.coflnet.com/api/prices/change')
    return {
      SHATTERED_PENDANT: { recent: 2e8 },
      UMBER_KEY: { recent: 117.5, now: 150 },
      SKELETON_KEY: { monthly: 500, now: 100 },
      FROZEN_SCUTE: { recent: 0 },
      SUSPICIOUS_SCRAP: { recent: -5 },
      NECRON_HANDLE: { recent: '500' },
      RECOMBOBULATOR_3000: { recent: Infinity },
      PET_SPIRIT: { recent: 300 },
      JASPER_CRYSTAL: { recent: 10 },
    }
  }) as GetJSON
  const { prices } = await fetchRecent(get)
  assert.deepEqual(prices, { SHATTERED_PENDANT: 2e8, UMBER_KEY: 117.5 })
  await assert.rejects(fetchRecent((async () => ({ UMBER_KEY: { recent: null } })) as GetJSON))
})
test('Recent mode prices both sides, preserving taxes, BIN discounts, NPC sales and manual zeroes', () => {
  const recent = { ts: 1, prices: { UMBER_KEY: 110, SHATTERED_PENDANT: 2e8, FROZEN_SCUTE: 1 } }
  const p = pricing({ ...market, recent }, base)
  assert.equal(p.quote('UMBER_KEY', 'buy').via, 'recent')
  assert.equal(p.buy('UMBER_KEY', 20), 2200)
  approx(p.sell('UMBER_KEY', 20), 2200 * 0.9875)
  assert.equal(p.quote('SHATTERED_PENDANT').via, 'recent')
  assert.equal(p.buy('SHATTERED_PENDANT'), 2e8)
  assert.equal(p.sell('SHATTERED_PENDANT'), 194e6 - binFees(194e6, 1, 1200))
  assert.equal(p.quote('FROZEN_SCUTE').via, 'npc')
  const posted = pricing(
    { ...market, recent },
    {
      ...base,
      sellMode: 'orders',
      taxes: false,
      overrides: { UMBER_KEY: { sell: 0 } },
    },
  )
  assert.equal(posted.sell('SHATTERED_PENDANT'), 2e8)
  assert.equal(posted.sell('UMBER_KEY'), 0)
  assert.equal(posted.buy('UMBER_KEY'), 110)
})
test('A custom buy reprices automatic Bazaar and BIN sales in both price modes', () => {
  const recent = { ts: 1, prices: { UMBER_KEY: 110, SHATTERED_PENDANT: 2e8 } }
  const overrides = { UMBER_KEY: { buy: 200 }, SHATTERED_PENDANT: { buy: 12.5e6 } }
  for (const priceMode of ['live', 'recent'] as const) {
    const g = { ...base, priceMode, overrides }
    const p = pricing({ ...market, recent }, g)
    assert.equal(p.buy('UMBER_KEY', 20), 4000)
    assert.equal(p.sell('UMBER_KEY', 20), 3950)
    assert.equal(p.quote('UMBER_KEY').via, 'manual')
    assert.equal(p.quote('SHATTERED_PENDANT').gross, 12_125_000)
    assert.equal(p.sell('SHATTERED_PENDANT', 2), 2 * 11_760_050)
    const posted = pricing({ ...market, recent }, { ...g, sellMode: 'orders', taxes: false })
    assert.equal(posted.sell('UMBER_KEY'), 200)
    assert.equal(posted.sell('SHATTERED_PENDANT'), 12.5e6)
  }
})
test('Manual buy references work without quotes, including zero, while explicit proceeds take priority', () => {
  const overrides = { SKELETON_KEY: { buy: 20_000, sell: 0 }, ADAPTIVE_BELT: { buy: 0 } }
  const p = pricing(market, { ...base, overrides })
  assert.equal(p.sell('SKELETON_KEY'), 0)
  assert.equal(p.quote('ADAPTIVE_BELT').missing, false)
  assert.equal(p.sell('ADAPTIVE_BELT'), 0)
  const automatic = withPrice(overrides, 'SKELETON_KEY', 'sell')
  assert.equal(pricing(market, { ...base, overrides: automatic }).sell('SKELETON_KEY'), 19_750)
  const cleared = withPrice(automatic, 'SKELETON_KEY', 'buy')
  assert.equal(pricing(market, { ...base, overrides: cleared }).quote('SKELETON_KEY').via, 'npc')
})
test('A missing median falls back per item and Live ignores every median', () => {
  const recent = { ts: 1, prices: { SKELETON_KEY: 250, UMBER_KEY: 110 } }
  const p = pricing({ ...market, recent }, base)
  assert.equal(p.buy('SKELETON_KEY'), 250)
  assert.equal(p.buy('SHATTERED_PENDANT'), 1e8)
  assert.equal(p.quote('SHATTERED_PENDANT').via, 'auction')
  const live = pricing({ ...market, recent }, { ...base, priceMode: 'live' })
  assert.equal(live.buy('SKELETON_KEY'), Infinity)
  assert.equal(live.buy('UMBER_KEY', 3), 375)
  const fallback = pricing({ ...market, recent: { ts: 2, prices: { SKELETON_KEY: 260 } } }, base)
  assert.equal(fallback.quote('UMBER_KEY', 'buy').via, 'bazaar')
  assert.equal(fallback.buy('UMBER_KEY', 3), 375)
})

test('Bazaar sorts asks up and bids down and rejects invalid responses', () => {
  assert.deepEqual(bazaar.books.UMBER_KEY, {
    asks: [
      [120, 2],
      [135, 15],
    ],
    bids: [
      [100, 2],
      [99, 4],
    ],
  })
  assert.throws(() => readBazaar({ success: false, products: {}, lastUpdated: 123 }))
  assert.throws(() => readBazaar({ success: true, products: {}, lastUpdated: 123 }))
  assert.deepEqual(
    fill(
      [
        [11, 1],
        [9, 4],
      ],
      7,
    ),
    { total: 47, left: 2 },
  )
})
test('Instant trades walk market depth, posted orders use the opposite side', () => {
  const instant = pricing(market, { ...base, npc: false })
  const posted = pricing(market, { ...base, npc: false, buyMode: 'orders', sellMode: 'orders' })
  assert.equal(instant.buy('UMBER_KEY', 3), 375)
  approx(instant.sell('UMBER_KEY', 3), 299 * 0.9875)
  assert.equal(posted.buy('UMBER_KEY', 3), 300)
  approx(posted.sell('UMBER_KEY', 3), 360 * 0.9875)
  assert.equal(instant.buy('UMBER_KEY', 18), Infinity)
  assert.equal(instant.quote('UMBER_KEY', 'buy', 18).partial, true)
  assert.equal(instant.sell('SKELETON_KEY'), 0)
  assert.equal(instant.buy('SKELETON_KEY'), Infinity)
})
test('Four combinations price the two sides independently, including depth and BIN resale', () => {
  for (const buyMode of ['instant', 'orders'] as const) {
    for (const sellMode of ['instant', 'orders'] as const) {
      const p = pricing(market, { ...base, npc: false, taxes: false, buyMode, sellMode })
      assert.equal(p.buy('UMBER_KEY', 3), buyMode === 'instant' ? 375 : 300)
      assert.equal(p.sell('UMBER_KEY', 3), sellMode === 'instant' ? 299 : 360)
      assert.equal(p.buy('UMBER_KEY', 18), buyMode === 'instant' ? Infinity : 1800)
      assert.equal(p.buy('SHATTERED_PENDANT'), 1e8)
      assert.equal(p.sell('SHATTERED_PENDANT'), sellMode === 'instant' ? 97e6 : 1e8)
    }
  }
})
test('Best NPC value, personal net values and an explicit zero behave differently', () => {
  assert.equal(pricing(market, base).sell('FROZEN_SCUTE'), items.FROZEN_SCUTE.npc)
  const p = pricing(market, { ...base, overrides: { FROZEN_SCUTE: { sell: 1 }, SKELETON_KEY: { buy: 0 } } })
  assert.equal(p.sell('FROZEN_SCUTE', 2), 2)
  assert.equal(p.buy('SKELETON_KEY'), 0)
  assert.equal(p.quote('FROZEN_SCUTE').via, 'manual')
  assert.equal(p.quote('SKELETON_KEY').via, 'npc')
  assert.equal(p.quote('JASPER_CRYSTAL').missing, false)
  assert.equal(pricing(market, base, 2).sell('COVEN_SEAL', 2), 40)
})
test('A mixed sale uses the best after-tax bids and sells the remainder to an NPC', () => {
  const floor = items.FROZEN_SCUTE.npc
  const bazaar = readBazaar({
    success: true,
    lastUpdated: 1000,
    products: {
      FROZEN_SCUTE: { buy_summary: [], sell_summary: levels([floor * 2, 1], [floor * 0.5, 20]) },
    },
  })
  const withNpc = pricing({ ...market, bazaar }, base)
  approx(withNpc.sell('FROZEN_SCUTE', 3), floor * 2 * 0.9875 + floor * 2)
})
test('BIN collection cannot reduce proceeds below 1m before listing fees', () => {
  assert.equal(binFees(800000, 1, 1200), 9200)
  assert.equal(binFees(1000100, 4, 0), 10101)
  assert.equal(binFees(10000000, 1, 0), 300000)
  assert.equal(binFees(100000000, 1, 0), 3000000)
  assert.equal(binFees(200000000, 1, 0), 7000000)
  assert.equal(binFees(200000000, 4, 0), 13000000)
  const instant = pricing(market, base)
  assert.equal(instant.quote('SHATTERED_PENDANT', 'sell').gross, 97e6)
  assert.equal(instant.buy('SHATTERED_PENDANT'), 1e8)
  const posted = pricing(market, { ...base, buyMode: 'orders', sellMode: 'orders', taxes: false })
  assert.equal(posted.sell('SHATTERED_PENDANT'), 1e8)
})
test('Flipper and Derpy adjust sales, never the purchase price', () => {
  approx(pricing(market, { ...base, flipper: 2 }).salesTax, 0.01)
  const p = pricing(market, { ...base, flipper: 2, derpy: 'on', npc: false })
  approx(p.salesTax, 0.04)
  assert.equal(p.sell('UMBER_KEY'), 96)
  assert.equal(p.buy('UMBER_KEY'), 120)
})
function nbt(id: string, n = 1, extra = '') {
  return gzipSync(
    Buffer.from(
      '\x01\x00\x05Count' +
        String.fromCharCode(n) +
        '\x08\x00\x02id\x00' +
        String.fromCharCode(id.length) +
        id +
        extra,
      'binary',
    ),
  ).toString('base64')
}
const auction = (uuid: string, total = 900, count = 3): Auction => ({
  uuid,
  bin: true,
  end: 800,
  item_name: 'Shattered Locket',
  tier: 'LEGENDARY',
  starting_bid: total,
  item_bytes: nbt('SHATTERED_PENDANT', count),
})
test('Auction identification uses NBT quantities, ignores upgraded and mismatched items', () => {
  assert.deepEqual(identify(auction('1')), { id: 'SHATTERED_PENDANT', price: 300 })
  assert.equal(identify({ ...auction('2'), item_bytes: nbt('OTHER') }), undefined)
  assert.equal(identify({ ...auction('3'), item_bytes: 'not nbt' }), undefined)
  for (const tag of ['rarity_upgrades', 'upgrade_level']) {
    const item_bytes = nbt(
      'SHATTERED_PENDANT',
      1,
      '\x03\x00' + String.fromCharCode(tag.length) + tag + '\x00\x00\x00\x01',
    )
    assert.equal(stackInfo(item_bytes).upgraded, true)
    assert.equal(identify({ ...auction(tag), item_bytes }), undefined)
  }
})
test('Only valid current BINs across all pages enter the quote', async () => {
  const page = (i: number) => ({
    success: true,
    page: i,
    totalPages: 2,
    lastUpdated: 100 - i,
    auctions:
      i === 0
        ? [
            auction('a'),
            { ...auction('expired', 1, 1), end: 10 },
            { ...auction('bid', 2, 1), bin: false },
            { ...auction('claimed', 1, 1), claimed: true },
          ]
        : [auction('a', 100, 1), auction('b', 450, 2)],
  })
  const get = (async (url: string) => page(+url.at(-1)!)) as GetJSON
  let done = 0
  const result = await fetchAuctions(get, (n) => {
    done = n
  })
  assert.equal(done, 2)
  assert.equal(result.ts, 99)
  assert.deepEqual(result.bins.SHATTERED_PENDANT, { price: 225, listings: 2 })
  await assert.rejects(fetchAuctions((async () => page(0)) as GetJSON))
})
test('Vincent data is parsed as text only and expires at the game year boundary', () => {
  const html =
    '<table><tr><td>532</td><td><img/>&#160;<a>Treasure</a></td><td> Fossil </td><td>&nbsp;Frostbitten</td></tr></table>'
  const page = { parse: { text: html } }
  const rotation = parseRotation(page, 532)!
  assert.deepEqual(rotation.dyes, ['DYE_TREASURE', 'DYE_FOSSIL', 'DYE_FROSTBITTEN'])
  assert.equal(parseRotation(page, 533), undefined)
  assert.equal(skyblockYear(1560275700000), 1)
  assert.equal(skyblockYear(1560275700000 + 446400000), 2)
  const s = defaults('frozen-corpses')
  const m = { ...market, mayor: { ...market.mayor, rotation: { ...rotation, year: skyblockYear(Date.now()) } } }
  assert.equal(dyeEffect(m, 'frozen-corpses', 0, 'F7', s).multiplier, 3)
  assert.equal(dyeEffect(m, 'frozen-corpses', 0, 'F7', { ...s, autoDye: false, dye: 2 }).multiplier, 2)
  m.mayor.rotation.year--
  assert.equal(dyeEffect(m, 'frozen-corpses', 0, 'F7', s).multiplier, 1)
})
test('Mayor and minister perks both count even if the optional wiki feed fails', async () => {
  const get = (async (url: string) => {
    if (url.includes('wiki')) throw Error('offline')
    return {
      success: true,
      lastUpdated: 900,
      mayor: {
        name: 'Cole',
        perks: [{ name: 'Mining Fiesta' }],
        minister: { name: 'Aatrox', perk: { name: 'Pathfinder' } },
      },
    }
  }) as GetJSON
  const mayor = await fetchMayor(get)
  assert.deepEqual(mayor.perks, ['Mining Fiesta', 'Pathfinder'])
  assert.equal(mayor.rotation, undefined)
})
