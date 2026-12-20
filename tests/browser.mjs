// Production app inside the real project path. Fixtures keep a test run off public APIs.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { once } from 'node:events'
import { chromium } from 'playwright'
import { gzipSync } from 'node:zlib'
const snapshot = JSON.parse(await readFile('src/data/snapshot.json', 'utf8'))
const prefix = '/RNGenius/',
  dist = resolve('dist')
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}
const server = createServer(async (req, res) => {
  try {
    let pathname = new URL(req.url, 'http://localhost').pathname
    if (!pathname.startsWith(prefix)) throw Error()
    if (pathname.endsWith('/')) pathname += 'index.html'
    const file = resolve(dist, pathname.slice(prefix.length))
    if (!file.startsWith(dist + sep)) throw Error()
    const content = await readFile(file)
    res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'text/plain' }).end(content)
  } catch {
    res.writeHead(404).end('Missing asset')
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const host = 'http://127.0.0.1:' + server.address().port
const root = host + prefix
const issues = []
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
const context = await b.newContext({ reducedMotion: 'reduce', viewport: { width: 1536, height: 1024 } })
context.setDefaultTimeout(9000)
context.on('page', (page) => {
  page.on('pageerror', (err) => issues.push(err.message))
  page.on('console', (msg) => {
    if (['warning', 'error'].includes(msg.type())) issues.push(msg.text())
  })
  page.on('response', (resp) => {
    if (resp.status() >= 400) issues.push(resp.status() + ' ' + resp.url())
  })
})
const p = await context.newPage()
const stats = { bazaar: 0, auctions: 0, mayor: 0 }
let omitKey = false,
  failAuction = false,
  pauseScan,
  started
const bookSide = (levels) => levels.map(([pricePerUnit, amount]) => ({ pricePerUnit, amount }))
await context.route('https://hypixelskyblock.minecraft.wiki/**', (r) =>
  r.fulfill({ json: { parse: { text: '' } } }),
)
await context.route('https://api.hypixel.net/**', async (r) => {
  const url = r.request().url()
  const common = { success: true, lastUpdated: Date.now() }
  if (url.endsWith('/skyblock/bazaar')) {
    stats.bazaar++
    const products = Object.fromEntries(
      Object.entries(snapshot.bazaar.books).map(([id, book]) => [
        id,
        {
          sell_summary: bookSide(book.bids),
          buy_summary: bookSide(id === 'SKELETON_KEY' && omitKey ? [] : book.asks),
        },
      ]),
    )
    return r.fulfill({ json: { ...common, products } })
  }
  if (url.endsWith('/skyblock/election')) {
    stats.mayor++
    return r.fulfill({ json: { ...common, mayor: { name: 'Paul', perks: [{ name: 'Marauder' }] } } })
  }
  if (url.includes('/skyblock/auctions?page=')) {
    stats.auctions++
    const page = Number(new URL(url).searchParams.get('page'))
    if (pauseScan && page === 1) {
      started()
      await pauseScan
    }
    if (failAuction && page === 1) return r.fulfill({ json: { success: false } })
    const item_bytes = gzipSync(
      Buffer.from('\x01\x00\x05Count\x01\x08\x00\x02id\x00\x12SHATTERED_PENDANT', 'binary'),
    ).toString('base64')
    return r.fulfill({
      json: {
        ...common,
        page,
        totalPages: 2,
        auctions: [
          {
            uuid: 'test' + page,
            bin: true,
            end: common.lastUpdated + 50000,
            item_name: 'Shattered Locket',
            starting_bid: (page ? 600 : 620) * 1e6,
            item_bytes,
          },
        ],
      },
    })
  }
  issues.push('Unexpected request ' + url)
  return r.abort()
})
await context.addInitScript((seed) => {
  if (localStorage.getItem('rngenius.quotes.v2.bazaar')) return
  for (const [key, data] of Object.entries(seed)) {
    localStorage.setItem('rngenius.quotes.v2.' + key, JSON.stringify({ ...data, ts: Date.now() }))
  }
}, snapshot)
const $ = (s) => p.locator(s)
const role = (type, name, scope = p) => scope.getByRole(type, { name, exact: typeof name === 'string' })
const button = (name) => role('button', name)
const select = async (name, value) => {
  await role('combobox', name).selectOption(String(value))
  await ready()
}
const edit = async (name, value, scope = p) => {
  const input = role('textbox', name, scope)
  await input.fill(String(value))
  await input.press('Enter')
  await ready()
}
const xp = () => role('textbox', 'Stored XP').inputValue()
const ready = async () => {
  await $('.panels[aria-busy=false]').waitFor({ state: 'attached', timeout: 20000 })
  await p.evaluate(() => document.fonts.ready)
}
const close = async () => {
  const count = await $('dialog[open]').count()
  await p.keyboard.press('Escape')
  await p.waitForFunction((count) => document.querySelectorAll('dialog[open]').length === count - 1, count)
}
const prices = () => $('.body-card .profit').allTextContents()
const step = (s) => console.log('✓', s)
const lang = async (chinese) => {
  await button(chinese ? 'Language' : '语言').click()
  await button(chinese ? '简体中文' : 'English').click()
  await ready()
  assert.equal(await $('html').getAttribute('lang'), chinese ? 'zh-CN' : 'en')
}
const open = async (slug) => {
  const res = await p.goto(root + (slug ? slug + '/' : ''))
  assert.equal(res.status(), 200)
  await ready()
}
const layout = async () => {
  await p.evaluate(async () => Promise.all(Array.from(document.images).map((i) => i.decode())))
  const status = await p.evaluate(() => {
    const elements = [
      '.toolbar',
      '.tabs',
      '.tab',
      '.arena',
      '.panels',
      '.rank-entry',
      '.input-bar',
      '.outlook',
      '.site-footer',
      'dialog[open]',
      '.dialog-body',
      '.band',
    ]
    return [
      document.documentElement.scrollWidth > innerWidth ? 'page' : '',
      ...Array.from(document.querySelectorAll(elements.join(',')))
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 3)
        })
        .map((el) => el.className + ' ' + el.scrollWidth + '/' + el.clientWidth),
    ].filter(Boolean)
  })
  assert.deepEqual(status, [], p.url() + ' ' + JSON.stringify(p.viewportSize()) + ' ' + status)
}
try {
  await open('')
  assert.equal(await $('html').getAttribute('lang'), 'en')
  assert.equal(await $('.tab').count(), 5)
  assert.equal(await $('.body-card').count(), 4)
  assert.equal(await xp(), '0')
  await layout()
  const instant = await prices()
  await button('Orders').click()
  await ready()
  assert.notDeepEqual(await prices(), instant)
  await button('Instant').click()
  await ready()
  assert.deepEqual(await prices(), instant)
  await edit('Stored XP', '625,000')
  await button('Increase Pity').click()
  await ready()
  assert.equal(await $('.progress').getAttribute('aria-valuenow'), '25')
  assert.equal(await $('.kind-3 .open-btn').innerText(), 'Skip')
  await edit('Stored XP', 2500000)
  assert.equal(await xp(), '2,500,000')
  assert.equal(await $('.kind-3 .open-btn').innerText(), 'Open')
  await $('.kind-3').click()
  await role('dialog', /Vanguard/).waitFor()
  assert.match(await $('dialog').innerText(), /Key price ceiling/)
  await close()
  await $('.outlook button').last().click()
  await $('.band.active.claim').waitFor({ timeout: 20000 })
  assert.ok((await $('.band.skip').count()) > 0)
  assert.equal(
    await $('.band.skip')
      .first()
      .evaluate((el) => getComputedStyle(el).position),
    'static',
  )
  assert.equal(await $('.band-title').count(), 4)
  await $('.band-title button').first().click()
  await role('dialog', /Lapis/).waitFor()
  await close()
  await close()
  assert.equal(await $('dialog').count(), 0)
  await select('Corpse type', 3)
  await button(/Plan a mineshaft/).click()
  await $('.shaft-step').first().waitFor()
  await button('Add Lapis').click()
  await button('Add Tungsten').click()
  await ready()
  assert.equal(await button('Add Umber').isDisabled(), true)
  await button('Add Vanguard').click()
  await ready()
  assert.deepEqual(await $('.counter span').allInnerTexts(), ['0', '0', '0', '1'])
  assert.match(await $('.path').innerText(), /Open Vanguard/)
  await close()
  assert.equal(await xp(), '2,500,000')
  step('English first visit, both order sides, guarantees, key thresholds, XP policy and nested dialogs')
  await $('.all-link').click()
  await role('searchbox', 'Find a target').fill('shattered')
  assert.equal(await $('dialog .rank-entry').count(), 1)
  await $('dialog .rank-entry').click()
  const detail = role('dialog', 'Shattered Locket')
  await role('switch', 'Override Required XP', detail).click()
  await edit('Required XP', 3000000, detail)
  assert.equal(await role('textbox', 'Required XP', detail).inputValue(), '3,000,000')
  assert.equal(await $('.progress').getAttribute('aria-valuenow'), '83')
  await role('switch', 'Override Required XP', detail).click()
  await role('switch', 'Override Sell value', detail).click()
  await edit('Sell value', '0', detail)
  assert.match(await detail.innerText(), /Net sale · Custom/)
  await role('switch', 'Override Sell value', detail).click()
  await close()
  await close()
  await button('Modifiers').click()
  await select('Optimize for', 'next')
  await edit('Resourceful', '7')
  assert.equal(await role('textbox', 'Resourceful').inputValue(), '5')
  await button('Reset modifiers').click()
  assert.equal(await role('textbox', 'Resourceful').inputValue(), '0')
  await select('Optimize for', 'long')
  await button('Done').click()
  await ready()
  assert.equal(await xp(), '2,500,000')
  await p.reload()
  await ready()
  assert.equal(await xp(), '2,500,000')
  assert.deepEqual(stats, { bazaar: 0, auctions: 0, mayor: 0 })
  step('Search, editable threshold, manual zero prices, validation, reset, cache and persistence')
  await role('link', 'Crystal Nucleus').click()
  await ready()
  assert.equal(await xp(), '0')
  await button('Modifiers').click()
  await role('switch', 'High Roller').click()
  await role('switch', 'Miner’s Blessing').click()
  await button('Done').click()
  await ready()
  assert.match(await $('.xp-line').innerText(), /19 rolls/)
  await select('Sapphire Crystal', 'free')
  await p.goBack()
  await ready()
  assert.equal(await xp(), '2,500,000')
  await p.goForward()
  await ready()
  assert.equal(await role('combobox', 'Sapphire Crystal').inputValue(), 'free')
  step('Nucleus extra rolls, crystal costs and history navigation')

  await open('catacombs')
  await edit('Stored XP', 10000)
  await select('Floor', 'M7')
  assert.equal(await xp(), '0')
  await edit('Stored XP', 15000)
  await edit('Run score', 250)
  assert.match(await $('#meter').innerText(), /rank S/)
  await edit('Run score', 300)
  await button('Modifiers').click()
  await select('Boss Luck', '10')
  await p.getByText('Chests & rerolls', { exact: true }).click()
  await role('switch', 'Dungeon Chest Key').click()
  await role('switch', 'Kismet Feather').click()
  await button('Done').click()
  await ready()
  await button('Breakdown').click()
  assert.match(await $('dialog').innerText(), /Bedrock Chest/)
  await close()
  await select('Floor', 'F7')
  assert.equal(await xp(), '10,000')
  step('Independent floor XP, invalid rank, M7 rerolls, second chest and detailed costs')
  await open('slayer')
  await edit('Stored XP', '88,880')
  await select('Slayer boss', 3)
  assert.equal(await xp(), '0')
  await button('Tier III').click()
  await ready()
  await button('Modifiers').click()
  await edit('Magic Find', 250)
  await button('Done').click()
  await ready()
  assert.match(await $('.xp-line').innerText(), /2[59]0 Magic Find/)
  await select('Slayer boss', 0)
  assert.equal(await xp(), '88,880')
  await lang(true)
  await p.reload()
  await ready()
  assert.equal(await $('h1').innerText(), '讨伐')
  await lang(false)
  step('Tier, Magic Find, independent boss progress and language preference')
  await open('experimentation')
  await select('Stakes', 0)
  const n = await $('.all-link').innerText()
  await select('Stakes', 5)
  assert.notEqual(await $('.all-link').innerText(), n)
  await button('Modifiers').click()
  await p.getByText('Reward rates & feathers', { exact: true }).click()
  await edit('Ananke Feathers', 1)
  await button('Done').click()
  await ready()
  await button('View loot details').click()
  assert.match(await $('dialog').innerText(), /150,000 XP/)
  await close()
  step('Superpairs availability by stake, top-ups and one-off charges')
  for (const size of [320, 390, 540, 768, 820, 1024, 1366]) {
    await p.setViewportSize({ width: size, height: size < 540 ? 760 : 900 })
    for (const slug of ['frozen-corpses', 'crystal-nucleus', 'catacombs', 'slayer', 'experimentation']) {
      await open(slug)
      assert.equal(await $('.tab[aria-current=page]').getAttribute('href'), prefix + slug + '/')
      await layout()
      if (size <= 390) {
        await lang(true)
        await layout()
        await button('加成设置').click()
        await layout()
        await close()
        await $('.all-link').click()
        await layout()
        await close()
        await lang(false)
      }
    }
  }
  step('All five direct URLs, seven widths (320–1366 px), mobile Chinese dialogs and controls')
  await p.setViewportSize({ width: 1150, height: 850 })
  await open('frozen-corpses')
  await $('.refresh:not(:disabled)').waitFor()
  const before = { ...stats }
  await button('Refresh prices').click()
  await $('.refresh:not(:disabled)').waitFor()
  await ready()
  assert.deepEqual(stats, { bazaar: before.bazaar + 1, auctions: before.auctions + 2, mayor: before.mayor + 1 })
  await $('.market-link').click()
  assert.equal(await $('.state.current').count(), 3)
  await $('summary').filter({ hasText: 'Fees & selling rules' }).click()
  await role('switch', 'Taxes').click()
  await ready()
  await role('searchbox', 'Search items or IDs').fill('shattered')
  assert.match(await $('dialog .price-row').last().innerText(), /600M/)
  omitKey = true
  await button('Refresh Bazaar').click()
  await $('.refresh:not(:disabled)').waitFor()
  await close()
  await ready()
  assert.match(await $('.notice').innerText(), /cost is unavailable/)
  assert.match(await $('.kind-3').innerText(), /Set price/)
  await $('.notice').click()
  await role('searchbox', 'Search items or IDs').fill('SKELETON_KEY')
  await $('button.price-row').click()
  await role('switch', 'Override Buy cost').click()
  await edit('Buy cost', 100)
  await close()
  await close()
  assert.equal(await $('.kind-3 .open-btn').innerText(), 'Open')
  step('Live-format Bazaar, BIN and election mocks, missing supply, manual repair and sale fees')
  failAuction = true
  await $('.market-link').click()
  await button('Refresh Auction House').click()
  await $('.state.failed').waitFor()
  await role('searchbox', 'Search items or IDs').fill('shattered')
  assert.match(await $('dialog .price-row').last().innerText(), /600M/)
  failAuction = false
  let release
  pauseScan = new Promise((r) => (release = r))
  const pending = new Promise((r) => (started = r))
  await button('Refresh Auction House').click()
  await pending
  await role('switch', 'Automatic BIN scans').click()
  await $('.refresh:not(:disabled)').waitFor()
  release()
  pauseScan = null
  assert.equal(await $('.state.updating').count(), 0)
  await close()
  await p.reload()
  await ready()
  assert.equal(await $('.kind-3 .open-btn').innerText(), 'Open')
  step('Incomplete auction refresh rollback, scan cancellation, reload after editing prices')
  assert.deepEqual(issues, [])
  step('No unexpected HTTP, console or page errors')
} finally {
  await b.close()
  server.close()
}
