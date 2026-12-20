// Production app inside the real project path. Fixtures keep a test run off public APIs.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { once } from 'node:events'
import { chromium } from 'playwright'
import { gzipSync } from 'node:zlib'
import { checkPixels } from './pixels.mjs'
const snapshot = JSON.parse(await readFile('src/data/snapshot.json', 'utf8'))
const prefix = '/RNGenius/',
  dist = resolve('dist')
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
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
  // Local navigation still works while the Hypixel feeds are offline.
  if (!sessionStorage.getItem('connected')) Object.defineProperty(navigator, 'onLine', { value: false })
  if (localStorage.getItem('rngenius.quotes.v2.bazaar')) return
  for (const [key, data] of Object.entries(seed)) {
    localStorage.setItem('rngenius.quotes.v2.' + key, JSON.stringify({ ...data, ts: Date.now() }))
  }
}, snapshot)
const $ = (s) => p.locator(s)
const role = (type, name, scope = p) => scope.getByRole(type, { name, exact: typeof name === 'string' })
const button = (name) => role('button', name)
const pick = async (name, scope = p) => {
  const option = role('button', name, scope)
  await option.click()
  await ready()
  assert.equal(await option.getAttribute('aria-pressed'), 'true')
}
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
const sideButton = (side, mode) => role('button', mode, role('group', side + ' mode'))
const trade = async (side, mode) => {
  await sideButton(side, mode).click()
  await ready()
  assert.equal(await sideButton(side, mode).getAttribute('aria-pressed'), 'true')
}
const search = (term) => role('searchbox', 'Search items or IDs').fill(term)
const rowButton = (name) => role('button', name, $('.market-board'))
const marketRow = (id) => $('.offer:has(.item-label[title="' + id + '"])')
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
      '.body-card',
      '.trade-modes',
      '.run-stats',
      '.run-stat',
      '.current-choice',
      '.strategy-scope',
      '.held-picker',
      '.sapphire-method',
      '.run-summary .open-btn',
      '.pool-settings',
      '.earnings-equation',
      '.crystal-locks',
      '.profit-advice',
      '.average-list',
      '.control-bar',
      '.switches',
      '.timeline',
      '.meter-detail',
      '.phase-tip',
      '.type-panel',
      '.strategy-panel',
      '.settings-rail',
      '.mod-panel',
      '.meter-detail',
      '.target-info',
      '.switch-point',
      '.timeline-tools',
      '.strategy-fields',
      '.board-tools',
      '.market-board',
      '.offers',
      '.offer',
      '.drop-sources > div',
      '.loot-list button',
      '.panels',
      '.input-bar',
      '.site-footer',
      'dialog[open]',
      '.dialog-body',
      '.band',
    ]
    const tabs = Array.from(document.querySelectorAll('.tab'), (el) => el.getBoundingClientRect())
    const range = (key) => Math.max(...tabs.map((r) => r[key])) - Math.min(...tabs.map((r) => r[key]))
    const toolbar = document.querySelector('.toolbar').getBoundingClientRect()
    const brand = document.querySelector('.brand').getBoundingClientRect()
    const meter = document.querySelector('#meter').getBoundingClientRect()
    const rail = document.querySelector('.settings-rail')?.getBoundingClientRect()
    const board = document.querySelector('#market').getBoundingClientRect()
    const chartErrors = []
    if (tabs.some((r) => r.top < toolbar.top || r.bottom > toolbar.bottom))
      chartErrors.push('tabs outside toolbar')
    if (innerWidth >= 1024 && tabs.some((r) => r.top > brand.bottom || r.bottom < brand.top))
      chartErrors.push('extra row for desktop activities')
    const trade = [...document.querySelectorAll('.trade-side')]
    if (trade.length === 2) {
      const style = (row) =>
        [...row.querySelectorAll('.segments button')].map((btn) => {
          const css = getComputedStyle(btn)
          return [btn.offsetWidth, btn.offsetHeight, css.borderRadius, css.fontSize, css.fontWeight]
        })
      if (JSON.stringify(style(trade[0])) !== JSON.stringify(style(trade[1]))) chartErrors.push('trade styles')
    }
    const slider = document.querySelector('.axis-overlay input')
    if (slider) {
      const axis = slider.getBoundingClientRect()
      const marks = [...document.querySelectorAll('.switch-point')]
      const from = Number(slider.min),
        to = Number(slider.max)
      for (const mark of marks) {
        const x = Number(mark.dataset.start)
        const point = document.querySelector('.leaders g[data-start="' + x + '"] circle')
        const r = point.getBoundingClientRect()
        if (Math.abs(r.width - r.height) > 0.1) chartErrors.push('stretched dot ' + x)
        const actual = (r.left + r.right) / 2
        const y = (r.top + r.bottom) / 2
        if (Math.abs(actual - (axis.left + (axis.width * (x - from)) / (to - from))) > 1.5)
          chartErrors.push('bad pointer x ' + x)
        if (Math.abs(y - axis.top) > 1.5)
          chartErrors.push('bad pointer y ' + x + ':' + [axis.top, axis.bottom, y].join(','))
        const b = mark.getBoundingClientRect()
        if (b.bottom >= axis.top) chartErrors.push('label below switch ' + x)
        for (const line of document.querySelectorAll('.riser')) {
          const wire = line.getBoundingClientRect()
          if (
            wire.left > b.left + 1 &&
            wire.left < b.right - 1 &&
            Math.min(wire.bottom, b.bottom) > Math.max(wire.top, b.top) + 1
          )
            chartErrors.push('connector crosses label ' + x)
        }
        for (const other of marks) {
          if (mark === other) continue
          const c = other.getBoundingClientRect()
          if (
            Math.min(b.right, c.right) > Math.max(b.left, c.left) + 1 &&
            Math.min(b.bottom, c.bottom) > Math.max(b.top, c.top) + 1
          )
            chartErrors.push('overlap ' + x)
        }
      }
      const current = document.querySelector('.xp-slider')
      const xpRail = document.querySelector('.xp-rail').getBoundingClientRect()
      if (
        xpRail.top < axis.bottom ||
        Math.abs(xpRail.x - axis.x) > 1 ||
        Math.abs(xpRail.width - axis.width) > 1
      )
        chartErrors.push('misaligned XP control')
      if (current.max !== slider.max || getComputedStyle(current).opacity === '0' || current.clientHeight < 28)
        chartErrors.push('inaccessible current XP control')
      for (const lane of document.querySelectorAll('.lane')) {
        const track = lane.querySelector('.track')
        const bounds = track.getBoundingClientRect()
        if (bounds.height > (lane.closest('.frozen') ? 32 : 43) || track.textContent.trim())
          chartErrors.push('overly thick or labelled track')
        let edge = bounds.left
        const captions = lane.querySelectorAll('.phase-label')
        if (!captions.length) chartErrors.push('missing caption')
        for (const label of captions) {
          const box = label.getBoundingClientRect()
          const text = label.lastElementChild
          if (text.scrollHeight > label.clientHeight + 1 || text.scrollWidth > text.clientWidth + 1)
            chartErrors.push('truncated action ' + label.innerText)
          if (
            box.top < bounds.bottom - 0.1 ||
            box.bottom > xpRail.top ||
            box.left < edge - 1 ||
            box.right > bounds.right + 1
          )
            chartErrors.push('misplaced action ' + label.innerText)
          edge = box.right
        }
      }
      const types = document.querySelector('.type-panel')?.getBoundingClientRect()
      const profit = document.querySelector('.arena').getBoundingClientRect()
      if (
        innerWidth >= 1024 &&
        ((types && (types.right > profit.left || types.bottom > meter.top)) || profit.bottom > meter.top)
      )
        chartErrors.push('top panel placement')
      if (
        types &&
        innerWidth >= 1024 &&
        (types.width < meter.width * 0.32 || profit.width > meter.width * 0.68)
      )
        chartErrors.push('wide profit panel')
      if (types && innerWidth <= 760 && types.bottom > profit.top) chartErrors.push('stacked controls')
      if (!types && (Math.abs(profit.left - meter.left) > 1 || Math.abs(profit.right - meter.right) > 1))
        chartErrors.push('unused scene width')
      const xp = document.querySelector('.xp-stat').getBoundingClientRect()
      const net = document.querySelector('.run-summary').getBoundingClientRect()
      const scene = document.querySelector('.corpses, .run-image').getBoundingClientRect()
      if (xp.bottom > net.top + 1 || Math.abs(net.left - xp.left) > 1 || scene.right > xp.left + 1)
        chartErrors.push('profit column')
      const target = document.querySelector('.meter-detail').getBoundingClientRect()
      if (target.bottom > document.querySelector('.timeline').getBoundingClientRect().top + 1)
        chartErrors.push('target below timeline')
      if (
        document.querySelector('.toolbar .trade-modes') ||
        (rail && !document.querySelector('.strategy-panel .trade-modes'))
      )
        chartErrors.push('trade controls')
    }
    return [
      ...chartErrors,
      tabs.length === 5 && range('width') <= 1 && range('height') <= 1 ? '' : 'unequal tabs',
      !!rail === innerWidth >= 1024 ? '' : 'rail breakpoint',
      rail && rail.left < meter.right ? 'rail overlaps meter' : '',
      board.top >= meter.bottom && Math.abs(board.width - meter.width) < 1 ? '' : 'market placement',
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
  const about = button('About RNGenius')
  const purpose = role('tooltip', /Hypixel SkyBlock/)
  await about.hover()
  await purpose.waitFor()
  assert.match(await purpose.innerText(), /RNG Meter/)
  await p.keyboard.press('Escape')
  await purpose.waitFor({ state: 'hidden' })
  await p.mouse.move(0, 0)
  await $('.brand').focus()
  await p.keyboard.press('Tab')
  await purpose.waitFor()
  await p.keyboard.press('Tab')
  await purpose.waitFor({ state: 'hidden' })
  step('The title help opens on hover and keyboard focus and closes with Escape or blur')
  const phone = await b.newPage({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  await phone.addInitScript(() => {
    Object.defineProperty(navigator, 'onLine', { value: false })
    localStorage.setItem('rngenius.v1.global', JSON.stringify({ lang: 'zh' }))
  })
  await phone.goto(root)
  await phone.locator('#meter[aria-busy=false]').waitFor()
  await phone.getByRole('button', { name: '关于 RNGenius' }).tap()
  const tip = phone.getByRole('tooltip')
  await tip.waitFor({ timeout: 3000 })
  assert.match(await tip.innerText(), /切换时机/)
  const bounds = await tip.boundingBox()
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 390)
  await phone.locator('.meter-panel h2').tap()
  await tip.waitFor({ state: 'hidden', timeout: 3000 })
  const touch = phone.getByRole('slider', { name: '当前 XP' })
  await touch.tap()
  await phone.locator('#meter[aria-busy=false]').waitFor()
  const touchMax = Number(await touch.getAttribute('max'))
  const touchValue = Number(await touch.inputValue())
  assert.ok(Math.abs(touchValue / touchMax - 0.5) <= 0.01)
  assert.equal(await phone.locator('.xp-input input').inputValue(), touchValue.toLocaleString('en-US'))
  await phone.close()
  step('Chinese touch help opens and dismisses, and a tap on the visible slider sets stored XP')
  const instant = await prices()
  const lapisCash = await $('.kind-0 .body-cash .money').innerText()
  assert.match(await $('.strategy-scope').innerText(), /Frozen Corpses/)
  assert.match(await $('.plan-for').innerText(), /next 31/)
  await select('Plan for', '8')
  assert.match(await $('.plan-for').innerText(), /next 7/)
  await button('Guide').click()
  assert.match(await role('dialog', 'Strategy settings guide').innerText(), /8 corpses/)
  await close()
  await select('Plan for', '32')
  assert.match(await $('.current-choice').innerText(), /Shattered Locket/)
  assert.equal(await $('.summary-title').innerText(), 'Profit incl. XP')
  assert.equal(await $('.lane').count(), 4)
  assert.equal(await $('.track').count(), 4)
  assert.deepEqual(await $('.lane-name').allTextContents(), ['Lapis', 'Umber', 'Tungsten', 'Vanguard'])
  assert.deepEqual(await $('.switch-position b').allTextContents(), ['0%', '99.17%', '99.98%', '100%'])
  assert.equal(await $('.type-panel select').count(), 0)
  assert.equal(await $('.type-panel').count(), 0)
  assert.equal(await $('.strategy-panel .type-chip').count(), 4)
  assert.equal(await $('.strategy-panel .crystal-chip').count(), 5)
  assert.equal(await $('.strategy-panel .trade-side').count(), 2)
  await button('Breakdown').click()
  assert.equal(await $('.average-list button').count(), 4)
  assert.equal(
    await $('.earnings-equation .money').last().getAttribute('title'),
    await $('.run-summary .money').getAttribute('title'),
  )
  assert.equal(await $('.average-list .contribution small').count(), 4)
  assert.equal(await $('.average-list .contribution small').nth(1).innerText(), '0 XP')
  assert.match(await $('.average-list button').nth(1).innerText(), /Umber · Skip/)
  await $('.average-list button').nth(1).click()
  await role('dialog', /Umber/).waitFor()
  assert.match(await $('.profit-advice').last().innerText(), /Skip Umber/)
  assert.match(await $('dialog').last().innerText(), /0 coins and 0 new XP/)
  assert.equal(await $('dialog').last().locator('.earnings-equation .money').count(), 3)
  await $('.earnings-list summary').click()
  assert.match(await $('.earnings-list').innerText(), /Umber Key/)
  await close()
  await close()
  await button('Costs & rules').click()
  await edit('Additional income', 50000000)
  await close()
  assert.match(await $('.interval-action').innerText(), /Open all corpses/)
  assert.doesNotMatch(await $('.readout').innerText(), /Lapis \+ Umber \+ Tungsten \+ Vanguard/)
  await lang(true)
  assert.match(await $('.interval-action').innerText(), /开启全部尸体/)
  await lang(false)
  await button('Costs & rules').click()
  await edit('Additional income', 0)
  await close()
  step(
    'Strategy settings group, four weighted contributions, key expenses, simplified opening instructions in both languages',
  )
  assert.equal(await $('.lane-0').getAttribute('data-action'), 'open')
  assert.equal(await $('.lane-3').getAttribute('data-action'), 'skip')
  assert.equal(await $('.axis-overlay input').count(), 1)
  assert.equal(await $('.axis-overlay input').getAttribute('max'), '2500000')
  assert.match(await $('.switch-point').last().innerText(), /Vanguard/)
  await button('Next interval').click()
  await ready()
  assert.match(await $('.readout').innerText(), /Preview/)
  assert.match(await $('.interval-action').innerText(), /Tungsten/)
  assert.equal(await $('.kind-2 .open-btn').innerText(), 'Open')
  assert.equal(await $('.lane-2').getAttribute('data-action'), 'open')
  assert.equal(await $('.lane-2 .short-action').innerText(), 'Open')
  assert.equal(await $('.kind-2 .profit .positive').count(), 1)
  assert.match(await $('.kind-2 .body-cash').innerText(), /−/)
  await $('.kind-2').click()
  assert.match(await $('.profit-advice').innerText(), /future rewards/)
  assert.equal(await $('.earnings-equation .money.negative').count(), 1)
  assert.equal(
    await $('.earnings-equation .money').first().getAttribute('title'),
    await $('.kind-2 .body-cash .money').getAttribute('title'),
  )
  assert.equal(await $('.earnings-equation .money').last().innerText(), await $('.kind-2 .profit').innerText())
  await close()
  assert.equal(await xp(), '0')
  await button('End preview').click()
  const meter = role('slider', 'Preview XP')
  await meter.press('End')
  await ready()
  assert.match(await $('.readout').innerText(), /2,500,000 XP/)
  assert.match(await $('.interval-action').innerText(), /Shattered Locket/)
  assert.equal(await $('.kind-3 .open-btn').innerText(), 'Open')
  assert.equal(await $('.progress').getAttribute('aria-valuenow'), '100')
  assert.equal(await $('.lane-3').getAttribute('data-action'), 'claim')
  assert.match(await $('.current-choice').innerText(), /Claim from Vanguard/)
  assert.equal(await $('.progress-stat .negative').count(), 1)
  assert.match(await $('.bonus-stat .money').innerText(), /^\+/)
  assert.equal(await $('.lane-3 .short-action').innerText(), 'Claim')
  assert.equal(await $('.lane-0').getAttribute('data-action'), 'open')
  await button('Zoom here').click()
  assert.ok(Number(await meter.getAttribute('min')) > 0)
  await layout()
  assert.equal(await $('.switch-point').first().getAttribute('data-start'), await meter.getAttribute('min'))
  await meter.press('Escape')
  await ready()
  assert.equal(await meter.getAttribute('min'), '0')
  assert.equal(await xp(), '0')
  await meter.press('End')
  await button('Zoom here').click()
  await $('.preview-badge').click()
  await ready()
  assert.equal(await meter.getAttribute('min'), '0')
  await meter.hover({ position: { x: 1, y: 5 } })
  await $('.phase-tip').waitFor()
  await layout()
  await meter.click()
  await ready()
  assert.equal(await xp(), '0')
  assert.notEqual(await $('.progress').getAttribute('aria-valuenow'), '0')
  assert.equal(await $('.lane .phase-label').count(), 4)
  await layout()
  await button('End preview').click()
  await edit('Stored XP', 1250000)
  await layout()
  assert.equal(await $('.lane .phase-label').count(), 4)
  await edit('Stored XP', 0)
  await select('Meter target', 'REFINED_UMBER')
  assert.equal(await meter.getAttribute('max'), '60000')
  await edit('Stored XP', 60001)
  assert.equal(await $('.progress').getAttribute('aria-valuenow'), '100')
  assert.match(await $('.progress-summary').innerText(), /1 XP carried over/)
  await edit('Stored XP', 0)
  await select('Meter target', 'ONYX_CRYSTAL')
  await meter.press('End')
  await ready()
  assert.match(await $('.target-note').innerText(), /Ready/)
  assert.match(await $('.readout').innerText(), /Skip claim/)
  await select('Meter target', '')
  await button('Include Vanguard').click()
  await ready()
  assert.equal(await $('.kind-3 .open-btn').innerText(), 'Excluded')
  assert.notEqual(await meter.getAttribute('max'), '2500000')
  await button('Include Vanguard').click()
  await ready()
  assert.equal(await meter.getAttribute('max'), '2500000')
  step(
    'Four opening lanes with one joint target, fixed 100% endpoint, persistent XP, preview, manual targets and excluded types',
  )
  await trade('Buy', 'Order')
  const buyOnly = await prices()
  assert.equal(await $('.kind-0 .body-cash .money').innerText(), lapisCash)
  assert.notDeepEqual(buyOnly, instant)
  await trade('Sell', 'Order')
  assert.notDeepEqual(await prices(), buyOnly)
  await trade('Buy', 'Instant')
  const sellOnly = await prices()
  assert.notDeepEqual(sellOnly, instant)
  await p.reload()
  await ready()
  assert.equal(await sideButton('Buy', 'Instant').getAttribute('aria-pressed'), 'true')
  assert.equal(await sideButton('Sell', 'Order').getAttribute('aria-pressed'), 'true')
  assert.deepEqual(await prices(), sellOnly)
  await trade('Sell', 'Instant')
  assert.deepEqual(await prices(), instant)
  step(
    'Four independent buy/sell combinations, persistence and no-input XP chart with keyboard, zoom and pointer preview',
  )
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
  assert.match(await $('dialog').innerText(), /Break-even key price/)
  await close()
  await button('All XP ranges').click()
  await $('.band.active.claim').waitFor({ timeout: 20000 })
  assert.ok((await $('.band.save').count()) > 0)
  assert.equal(await $('.bands').count(), 1)
  assert.match(await $('.band.active').innerText(), /Vanguard/)
  await $('dialog .link-row').last().click()
  assert.equal(await $('dialog[open]').count(), 2)
  await close()
  await $('.band').first().click()
  await ready()
  assert.equal(await $('dialog').count(), 0)
  assert.equal(await xp(), '2,500,000')
  await button('End preview').click()
  await ready()
  await $('.kind-0').click()
  await role('dialog', /Lapis/).waitFor()
  await pick('Vanguard', $('dialog .focus-options'))
  await close()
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
  step('English first visit, guarantees, key thresholds, mineshaft planning, all XP ranges and nested dialogs')
  await $('.market-link').click()
  await p.waitForFunction(() => document.activeElement?.id === 'market')
  assert.equal(await $('dialog').count(), 0)
  assert.equal(await $('.ranked').count(), 26)
  assert.equal(await $('.offers tbody tr').first().locator('.col-need').innerText(), '2,500,000')
  await button('Other items').click()
  assert.equal(await $('.ranked').count(), 0)
  assert.ok(await $('.unranked').count())
  await button('Sort by Drop chance').click()
  assert.equal(await $('thead .col-chance').getAttribute('aria-sort'), 'descending')
  const scrap = marketRow('SUSPICIOUS_SCRAP')
  assert.match(await scrap.locator('.col-chance').innerText(), /%/)
  assert.equal(await $('.offers tbody tr').last().locator('.col-chance').innerText(), 'Cost only')
  await rowButton('Suspicious Scrap').click()
  assert.equal(await $('.drop-sources > div:not(.drop-columns)').count(), 4)
  assert.match(await $('.drop-sources').innerText(), /Vanguard/)
  assert.equal(await button('Set as meter target').count(), 0)
  await close()
  step('Natural rates for ordinary drops, all four sources and a distinct label for cost-only materials')
  await button('Targets 26').click()
  assert.equal(await $('.unranked').count(), 0)
  await button('Sort by Buy').click()
  assert.equal(await $('thead .col-buy').getAttribute('aria-sort'), 'descending')
  await search('shattered')
  assert.equal(await $('.offer').count(), 1)
  const buyCell = role('textbox', 'Shattered Locket · Buy')
  const sellCell = role('textbox', 'Shattered Locket · Net sell')
  const buyFeed = await buyCell.inputValue(),
    sellFeed = await sellCell.inputValue()
  await edit('Shattered Locket · Buy', '12.5M')
  assert.equal(await buyCell.inputValue(), '12.5M')
  assert.equal(await sellCell.inputValue(), sellFeed)
  await sellCell.fill('0')
  await sellCell.press('Tab')
  await ready()
  assert.equal(await $('dialog').count(), 0)
  assert.equal(await sellCell.inputValue(), '0')
  assert.equal(await $('.price-cell.custom').count(), 2)
  await buyCell.fill('-4')
  await buyCell.press('Enter')
  assert.equal(await buyCell.getAttribute('aria-invalid'), 'true')
  await buyCell.press('Escape')
  assert.equal(await buyCell.inputValue(), '12.5M')
  await edit('Shattered Locket · Buy', '')
  assert.equal(await buyCell.inputValue(), buyFeed)
  assert.equal(await sellCell.inputValue(), '0')
  await button('Restore price · Shattered Locket · Net sell').click()
  await ready()
  assert.equal(await sellCell.inputValue(), sellFeed)
  assert.equal(await $('.price-cell.custom').count(), 0)
  step('Inline buy and net sell edits, shorthand, zero, Tab, Enter, Escape, clear and independent reset')
  await rowButton('Shattered Locket').click()
  const detail = role('dialog', 'Shattered Locket')
  await role('switch', 'Override Required XP', detail).click()
  await edit('Required XP', 3000000, detail)
  assert.equal(await role('textbox', 'Required XP', detail).inputValue(), '3,000,000')
  assert.equal(await $('.progress').getAttribute('aria-valuenow'), '83.3')
  await role('switch', 'Override Required XP', detail).click()
  await role('switch', 'Override Sell value', detail).click()
  await edit('Sell value', '0', detail)
  assert.match(await detail.innerText(), /Net sale · Custom/)
  await role('switch', 'Override Sell value', detail).click()
  await button('Set as meter target').click()
  await ready()
  assert.equal(await role('combobox', 'Meter target').inputValue(), 'SHATTERED_PENDANT')
  await button('View Shattered Locket').click()
  await button('Restore automatic target').click()
  await ready()
  assert.equal(await role('combobox', 'Meter target').inputValue(), '')
  await button('Back to top').click()
  await role('region', 'Modifiers').waitFor()
  const locks = $('.strategy-panel .crystal-locks')
  assert.equal(await locks.isVisible(), true)
  assert.equal(await $('.mod-panel .crystal-locks').count(), 0)
  assert.equal(await $('.crystal-options').isVisible(), false)
  await button('Crystals you hold').click()
  await role('checkbox', 'Onyx Crystal', locks).click()
  await ready()
  const owned = () => locks.locator('[role=checkbox][aria-checked=true]').count()
  assert.equal(await owned(), 1)
  await button('All on').click()
  await ready()
  assert.equal(await owned(), 5)
  assert.equal(await button('All on').getAttribute('aria-pressed'), 'true')
  await ready()
  assert.equal(await role('textbox', 'Pity level').inputValue(), '10')
  assert.equal(await role('textbox', 'Resourceful').inputValue(), '5')
  assert.equal(await xp(), '2,500,000')
  await button('All off').click()
  await ready()
  assert.equal(await owned(), 0)
  assert.equal(await button('All off').getAttribute('aria-pressed'), 'true')
  assert.equal(await role('textbox', 'Pity level').inputValue(), '0')
  assert.equal(await role('textbox', 'Resourceful').inputValue(), '0')
  await button('Undo').click()
  await ready()
  assert.equal(await owned(), 1)
  assert.equal(await $('.held-count').innerText(), '1/5')
  assert.equal(await locks.locator('[aria-label="Onyx Crystal"]').getAttribute('aria-checked'), 'true')
  assert.equal(await role('textbox', 'Pity level').inputValue(), '1')
  await select('Optimize for', 'next')
  assert.equal(await $('.progress-stat').count(), 0)
  assert.equal(await $('.summary-title').innerText(), 'Net profit')
  assert.equal(await $('.body-cash').count(), 0)
  assert.equal(await $('.plan-for').count(), 0)
  await button('Breakdown').click()
  assert.match(await $('.earnings-equation').innerText(), /Target bonus/)
  assert.equal(
    await $('.earnings-equation .money').last().innerText(),
    await $('.run-summary .money').innerText(),
  )
  await close()
  await edit('Resourceful', '7')
  assert.equal(await role('textbox', 'Resourceful').inputValue(), '5')
  await button('Costs & rules').click()
  await edit('Additional cost', '291')
  await close()
  await button('Reset modifiers').click()
  await ready()
  await button('Costs & rules').click()
  assert.equal(await role('textbox', 'Additional cost').inputValue(), '291')
  await edit('Additional cost', 0)
  await close()
  assert.equal(await role('textbox', 'Resourceful').inputValue(), '0')
  await select('Optimize for', 'long')
  await ready()
  assert.equal(await xp(), '2,500,000')
  await p.reload()
  await ready()
  assert.equal(await xp(), '2,500,000')
  assert.deepEqual(stats, { bazaar: 0, auctions: 0, mayor: 0 })
  step('Search, editable threshold, manual zero prices, validation, reset, cache and persistence')
  await p.evaluate(() =>
    localStorage.setItem('rngenius.v1.crystal-nucleus', JSON.stringify({ sapphire: 'free', xp: 21930 })),
  )
  await role('link', 'Crystal Nucleus').click()
  await ready()
  assert.equal(await xp(), '21,930')
  assert.equal(await button('Already owned').count(), 0)
  assert.equal(await $('.type-panel').count(), 0)
  assert.equal(await role('combobox', 'Sapphire Crystal source').inputValue(), 'cheapest')
  assert.equal(await $('.sapphire-method option').count(), 3)
  assert.equal(await $('.held-count').innerText(), '0/2')
  assert.equal(await $('.strategy-panel .crystal-chip').count(), 2)
  await edit('Stored XP', 0)
  await role('switch', 'High Roller').click()
  await role('switch', 'Miner’s Blessing').click()
  await ready()
  assert.match(await $('.activity-note').innerText(), /19 rolls/)
  await select('Sapphire Crystal source', 'apparatus')
  assert.match(await $('.sapphire-method .setting-hint').innerText(), /Precursor Apparatus/)
  await select('Sapphire Crystal source', 'parts')
  assert.match(await $('.sapphire-method .setting-hint').innerText(), /Six robot parts/)
  await button('Crystals you hold').click()
  await role('checkbox', 'Ruby Crystal', locks).click()
  await p.keyboard.press('Escape')
  assert.equal(await $('.crystal-options').isVisible(), false)
  await ready()
  await button('Breakdown').click()
  assert.match(await $('dialog').innerText(), /six robot parts/i)
  await $('.earnings-list summary').click()
  assert.equal((await $('.earnings-list .inline-link').count()) >= 6, true)
  await close()
  await trade('Sell', 'Order')
  await select('Plan for', '8')
  await select('Optimize for', 'next')
  await p.goBack()
  await ready()
  assert.equal(await xp(), '2,500,000')
  assert.equal(await sideButton('Sell', 'Instant').getAttribute('aria-pressed'), 'true')
  assert.equal(await role('combobox', 'Optimize for').inputValue(), 'long')
  assert.equal(await role('combobox', 'Plan for').inputValue(), '32')
  await p.goForward()
  await ready()
  assert.equal(await role('combobox', 'Sapphire Crystal source').inputValue(), 'parts')
  assert.equal(await locks.locator('[aria-label="Ruby Crystal"]').getAttribute('aria-checked'), 'true')
  assert.equal(await sideButton('Sell', 'Order').getAttribute('aria-pressed'), 'true')
  assert.equal(await role('combobox', 'Optimize for').inputValue(), 'next')
  await select('Optimize for', 'long')
  assert.equal(await role('combobox', 'Plan for').inputValue(), '8')
  await select('Plan for', '32')
  await trade('Sell', 'Instant')
  step('Nucleus extra rolls, crystal costs and history navigation')

  await open('catacombs')
  await edit('Stored XP', 10000)
  const wither = marketRow('SHARD_WITHER')
  assert.match(await wither.locator('.col-chance').innerText(), /%/)
  assert.equal(await wither.locator('.col-need').innerText(), '—')
  assert.equal(await role('combobox', 'Meter target').locator('option[value="SHARD_WITHER"]').count(), 0)
  assert.equal(await $('.floor-row button').count(), 7)
  assert.equal(await button('F7').getAttribute('aria-pressed'), 'true')
  await pick('M · Master')
  assert.equal(await $('.floor-row button').count(), 7)
  assert.equal(await button('M7').getAttribute('aria-pressed'), 'true')
  assert.equal(await button('F7').count(), 0)
  await p.goto(root + 'catacombs/?floor=M4')
  await ready()
  assert.equal(await button('M4').getAttribute('aria-pressed'), 'true')
  assert.equal(await $('.ranked').count(), 22)
  const mask = marketRow('SPIRIT_MASK')
  assert.equal(await mask.locator('.col-need').innerText(), '87,900')
  const firstRate = await mask.locator('.col-chance').innerText()
  assert.equal(firstRate, '0.526%')
  assert.equal(await marketRow('SHARD_THORN').locator('.col-chance').innerText(), '100%')
  await rowButton('Spirit Mask').click()
  assert.match(await $('.drop-sources').innerText(), /Obsidian Chest/)
  await button('Set as meter target').click()
  await ready()
  assert.equal(await role('combobox', 'Meter target').inputValue(), 'SPIRIT_MASK')
  assert.equal(await role('slider', 'Preview XP').getAttribute('max'), '87900')
  const storedSlider = role('slider', 'Current XP')
  assert.equal(await storedSlider.getAttribute('max'), '87900')
  await storedSlider.press('Home')
  await ready()
  await storedSlider.scrollIntoViewIfNeeded()
  const rail = await $('.xp-rail').boundingBox()
  const y = rail.y + rail.height / 2
  await p.mouse.move(rail.x, y)
  await p.mouse.down()
  await p.mouse.move(rail.x + rail.width / 2, y, { steps: 10 })
  await p.mouse.up()
  await ready()
  const dragged = Number(await storedSlider.inputValue())
  assert.ok(Math.abs(dragged - 43950) <= (2 * 87900) / rail.width)
  assert.equal(await xp(), dragged.toLocaleString('en-US'))
  assert.equal(await $('.preview-badge').count(), 0)
  assert.match(await mask.locator('.col-hit').innerText(), /1.05%/)
  await storedSlider.press('ArrowRight')
  await ready()
  assert.equal(await xp(), (dragged + 1).toLocaleString('en-US'))
  await $('.switch-point').last().click()
  await ready()
  assert.equal(await xp(), (dragged + 1).toLocaleString('en-US'))
  assert.equal(await $('.progress').getAttribute('aria-valuenow'), '100')
  await storedSlider.press('End')
  await ready()
  assert.equal(await $('.preview-badge').count(), 0)
  assert.equal(await xp(), '87,900')
  await p.reload()
  await ready()
  assert.equal(await xp(), '87,900')
  await button('Zoom here').click()
  const start = Number(await storedSlider.getAttribute('min'))
  assert.ok(start > 0)
  await storedSlider.press('Home')
  await ready()
  assert.equal(Number(await storedSlider.inputValue()), start)
  assert.equal(await storedSlider.getAttribute('min'), String(start))
  await button('Full range').click()
  await button('Costs & rules').click()
  await edit('RNG Juice to use', 1)
  await close()
  await storedSlider.press('Home')
  await ready()
  assert.equal(await xp(), '0')
  assert.equal(await storedSlider.inputValue(), '1200')
  await storedSlider.press('End')
  await ready()
  assert.equal(await xp(), '86,700')
  assert.equal(await $('.progress').getAttribute('aria-valuenow'), '100')
  await button('Costs & rules').click()
  await edit('RNG Juice to use', 0)
  await close()
  await storedSlider.press('End')
  await ready()
  step('Gold XP slider saves drags and keyboard changes, respects zoom, and counts item XP once')
  assert.equal(await mask.locator('.col-chance').innerText(), firstRate)
  assert.equal(await mask.locator('.col-hit').innerText(), '100%')
  await button('Breakdown').click()
  await $('.group:has(.loot-list) summary').click()
  assert.equal(await $('.loot-list button').filter({ hasText: 'Wither Essence' }).count(), 1)
  assert.equal(
    await $('.loot-list button').filter({ hasText: 'Spirit Mask' }).locator('.loot-rate').innerText(),
    firstRate,
  )
  await close()
  await select('Meter target', '')
  await edit('Stored XP', 0)
  await pick('M6')
  assert.equal(new URL(p.url()).searchParams.get('floor'), 'M6')
  const gk = marketRow('ENCHANTMENT_GIANT_KILLER_7')
  assert.match(await gk.locator('.col-item').innerText(), /unverified/i)
  await select('Meter target', 'ENCHANTMENT_GIANT_KILLER_7')
  assert.match(await $('.strategy-fields').innerText(), /Simulation only/)
  await select('Meter target', '')
  assert.equal(await gk.locator('.col-hit').innerText(), '—')
  step('M4 Spirit Mask selection, 87,900 cap, item probabilities, F7 exclusion and opt-in M6 simulation')
  await pick('M3')
  await edit('Stored XP', 1)
  assert.match(await $('.current-choice').innerText(), /Recombobulator 3000/)
  assert.match(await $('.target-name').innerText(), /First Master Star/)
  assert.equal(await $('.target-note').innerText(), '100% goal')
  assert.equal(await $('.current-choice .choice-chance').count(), 1)
  assert.match(await $('.bonus-stat .money').innerText(), /^\+/)
  await button('Breakdown').click()
  assert.match(await $('.profit-advice').innerText(), /Recombobulator 3000/)
  assert.equal(
    await $('.earnings-equation .money').last().innerText(),
    await $('.run-summary .money').innerText(),
  )
  await close()
  await edit('Stored XP', 0)
  // At this width five M3 cards are just too wide for one row. A second
  // row must not widen the plot and force it back to a single row.
  const previousSize = p.viewportSize()
  await p.setViewportSize({ width: 1440, height: 940 })
  const stable = await p.evaluate(async () => {
    await document.fonts.ready
    const sizes = new Set()
    for (let i = 0; i < 12; i++) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      const box = document.querySelector('.floor-row').getBoundingClientRect()
      if (i >= 4) sizes.add([box.y, box.height, document.querySelector('.plot').clientWidth].join('/'))
    }
    return [...sizes]
  })
  assert.equal(stable.length, 1, 'M3 changed size while idle: ' + stable.join(', '))
  await layout()
  assert.ok((await $('.switch-point').count()) >= 5)
  assert.equal(await $('.switch-point').count(), await $('.leaders path').count())
  await button('All XP ranges').click()
  assert.equal(await $('.band-percent').count(), await $('.switch-point').count())
  await close()
  await trade('Buy', 'Order')
  await pick('M7')
  assert.equal(await sideButton('Buy', 'Instant').getAttribute('aria-pressed'), 'true')
  await pick('M3')
  assert.equal(await sideButton('Buy', 'Order').getAttribute('aria-pressed'), 'true')
  await pick('M7')
  await p.setViewportSize(previousSize)
  assert.equal(await xp(), '0')
  await edit('Stored XP', 15000)
  await edit('Run score', 250)
  assert.match(await $('#meter').innerText(), /rank S/)
  await edit('Run score', 300)
  await select('Boss Luck', '10')
  await button('Costs & rules').click()
  await role('switch', 'Dungeon Chest Key').click()
  await role('switch', 'Kismet Feather').click()
  await ready()
  await close()
  await button('Breakdown').click()
  assert.match(await $('dialog').innerText(), /Bedrock Chest/)
  await close()
  await pick('F · Normal')
  assert.equal(await xp(), '10,000')
  step('Independent floor XP, invalid rank, M7 rerolls, second chest and detailed costs')
  await open('slayer')
  assert.equal(await $('.switch-point').count(), 3)
  await $('.axis-overlay input').click()
  await button('Zoom here').click()
  assert.ok(Number(await $('.axis-overlay input').getAttribute('min')) > 0)
  await button('Full range').click()
  await button('End preview').click()
  await $('.switch-point').nth(1).click()
  assert.match(await $('.readout').innerText(), /Preview/)
  assert.equal(await xp(), '0')
  await button('End preview').click()
  await edit('Stored XP', '88,880')
  await pick('Voidgloom Seraph', $('.type-panel'))
  assert.equal(await xp(), '0')
  await button('Tier III').click()
  await ready()
  await edit('Magic Find', 250)
  await ready()
  assert.match(await $('.activity-note').innerText(), /2[59]0 Magic Find/)
  await edit('Stored XP', 263)
  await trade('Buy', 'Order')
  await select('Plan for', '8')
  await pick('Tier IV')
  assert.equal(await xp(), '263')
  assert.equal(await sideButton('Buy', 'Instant').getAttribute('aria-pressed'), 'true')
  assert.equal(await role('combobox', 'Plan for').inputValue(), '32')
  await pick('Tier III')
  assert.equal(await role('combobox', 'Plan for').inputValue(), '8')
  assert.equal(await sideButton('Buy', 'Order').getAttribute('aria-pressed'), 'true')
  await pick('Revenant Horror', $('.type-panel'))
  assert.equal(await xp(), '88,880')
  await lang(true)
  await p.reload()
  await ready()
  assert.equal(await $('h1').textContent(), 'Slayer')
  assert.equal(await $('#meter h2').textContent(), 'RNG Meter')
  assert.match(await $('.mod-panel').innerText(), /Magic Find/)
  assert.match(await $('.offer').first().innerText(), /[a-zA-Z]{3,}/)
  await lang(false)
  step('Tier, Magic Find, independent boss progress and language preference')
  await open('experimentation')
  const packs = marketRow('GRAND_EXP_BOTTLE')
  assert.equal(await packs.locator('.col-chance').innerText(), 'Unknown')
  await packs.locator('.item-label').click()
  await role('switch', 'Override Collection chance').click()
  await edit('Collection chance', 27.5)
  assert.equal(await packs.locator('.col-chance').innerText(), '27.5%')
  await role('switch', 'Override Collection chance').click()
  await close()
  await ready()
  assert.equal(await packs.locator('.col-chance').innerText(), 'Unknown')
  await pick('Beginner', $('.type-panel'))
  const n = await $('.board-filter button').nth(1).innerText()
  await pick('Metaphysical', $('.type-panel'))
  await pick('1 · 150 Bits')
  await trade('Sell', 'Order')
  await pick('Beginner', $('.type-panel'))
  assert.equal(await sideButton('Sell', 'Instant').getAttribute('aria-pressed'), 'true')
  assert.equal(await button('Free run').getAttribute('aria-pressed'), 'true')
  await pick('Metaphysical', $('.type-panel'))
  assert.equal(await button('1 · 150 Bits').getAttribute('aria-pressed'), 'true')
  assert.equal(await sideButton('Sell', 'Order').getAttribute('aria-pressed'), 'true')
  await trade('Sell', 'Instant')
  await pick('Free run')
  assert.notEqual(await $('.board-filter button').nth(1).innerText(), n)
  await button('Costs & rules').click()
  await $('dialog summary').filter({ hasText: 'Reward rates & feathers' }).click()
  await edit('Ananke Feathers', 1)
  await close()
  await ready()
  await button('View loot details').click()
  assert.match(await $('dialog').innerText(), /150,000 XP/)
  await close()
  step('Superpairs availability by stake, top-ups and one-off charges')
  for (const size of [320, 390, 540, 768, 820, 1024, 1366, 1536, 1920]) {
    await p.setViewportSize({
      width: size,
      height: size < 540 ? 760 : size === 1366 ? 768 : size === 1920 ? 1080 : 900,
    })
    console.log('Checking ' + size + ' CSS pixels')
    for (const slug of ['frozen-corpses', 'crystal-nucleus', 'catacombs', 'slayer', 'experimentation']) {
      await open(slug)
      assert.equal(await $('.type-panel select').count(), 0)
      assert.equal(await $('.lane').count(), slug === 'frozen-corpses' ? 4 : 1)
      assert.equal(await $('.switch-position b').count(), await $('.switch-point').count())
      assert.equal(await $('.leaders path').count(), await $('.switch-point').count())
      assert.ok(
        await p.evaluate(
          () =>
            document.querySelector('.meter-detail').getBoundingClientRect().bottom <=
            document.querySelector('.timeline').getBoundingClientRect().top + 1,
        ),
      )
      const mode = await p.evaluate(
        () => getComputedStyle(document.querySelector('.progress>div')).backgroundColor,
      )
      if (slug === 'catacombs') assert.equal(mode, 'rgb(255, 211, 95)')
      if (slug === 'experimentation') assert.equal(mode, 'rgb(193, 154, 255)')
      assert.equal(await $('.tab[aria-current=page]').getAttribute('href'), prefix + slug + '/')
      await layout()
      if (size <= 390) {
        await select('Sort by', 'chance')
        assert.equal(await $('thead .col-chance').getAttribute('aria-sort'), 'descending')
        if (slug === 'frozen-corpses') {
          assert.ok(await marketRow('SUSPICIOUS_SCRAP').locator('.col-chance').isVisible())
          assert.match(await marketRow('SUSPICIOUS_SCRAP').locator('.col-chance').innerText(), /%/)
        }
        if (size === 390 && slug === 'frozen-corpses') {
          await search('SKELETON_KEY')
          await edit('Skeleton Key · Buy', '12.3k')
          assert.equal(await role('textbox', 'Skeleton Key · Buy').inputValue(), '12.3k')
          await p.reload()
          await ready()
          await search('SKELETON_KEY')
          assert.equal(await role('textbox', 'Skeleton Key · Buy').inputValue(), '12.3k')
          await button('Restore price · Skeleton Key · Buy').click()
          await ready()
          await search('')
        }
        await select('Sort by', 'buy')
        assert.equal(await $('thead .col-buy').getAttribute('aria-sort'), 'descending')
        await button('Descending').click()
        assert.equal(await $('thead .col-buy').getAttribute('aria-sort'), 'ascending')
        await select('Sort by', 'item')
        await $('.tab[aria-current=page]').click()
        await lang(true)
        await layout()
        await button('收益明细').click()
        await layout()
        if (slug === 'frozen-corpses') {
          await $('.average-list button').nth(2).click()
          await layout()
        }
        await $('.earnings-list summary').click()
        await layout()
        await close()
        if (slug === 'frozen-corpses') await close()
        await button('策略设置').click()
        assert.equal(await $('dialog .trade-side').count(), 2)
        assert.equal(
          await $('dialog .crystal-options').count(),
          ['frozen-corpses', 'crystal-nucleus'].includes(slug) ? 1 : 0,
        )
        await layout()
        await button('成本与规则').click()
        await layout()
        await close()
        await close()
        await button('加成设置').click()
        await layout()
        await button('全部开启').click()
        await ready()
        await button('全部关闭').click()
        await ready()
        await close()
        await button('加成设置').click()
        await button('撤销').click()
        await ready()
        await close()
        await button('全部 XP 区间').click()
        await layout()
        await close()
        await lang(false)
      }
    }
  }
  step('All five direct URLs, nine widths (320–1920 px), mobile Chinese dialogs and controls')
  for (const [width, height] of [
    [320, 590],
    [1024, 684],
  ]) {
    await p.setViewportSize({ width, height })
    await open('frozen-corpses')
    if (width < 1024) await button('Strategy settings').click()
    await button('Crystals you hold').click()
    assert.ok(
      await $('.crystal-options').evaluate((el) => {
        const { top, bottom } = el.getBoundingClientRect()
        const box = el.closest('.dialog-body, .strategy-panel .strategy-fields').getBoundingClientRect()
        return top >= box.top && bottom <= box.bottom && bottom <= innerHeight
      }),
    )
    await p.keyboard.press('Escape')
    assert.equal(await $('.crystal-options').isVisible(), false)
    if (width < 1024) {
      assert.equal(await $('dialog[open]').count(), 1)
      await close()
    }
  }
  step('Held Crystal choices remain fully visible on short phone and desktop screens')
  await p.setViewportSize({ width: 1150, height: 850 })
  assert.deepEqual(stats, { bazaar: 0, auctions: 0, mayor: 0 })
  await p.evaluate(() => sessionStorage.setItem('connected', 'true'))
  await p.clock.install({ time: new Date() })
  await open('frozen-corpses')
  await $('.refresh:not(:disabled)').waitFor()
  const before = { ...stats }
  assert.deepEqual(before, { bazaar: 1, auctions: 2, mayor: 1 })
  await role('link', 'Crystal Nucleus').click()
  await ready()
  await role('link', 'Frozen Corpses').click()
  await ready()
  await p.clock.fastForward('01:30:00')
  await p.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('online'))
    window.dispatchEvent(new Event('focus'))
  })
  await p.clock.fastForward(30_000)
  assert.deepEqual(stats, before)
  step('One refresh per feed on load despite a cache, no timer, navigation or visibility refresh')
  await button('Refresh prices').click()
  await $('.refresh:not(:disabled)').waitFor()
  await ready()
  assert.deepEqual(stats, { bazaar: before.bazaar + 1, auctions: before.auctions + 2, mayor: before.mayor + 1 })
  await $('.market-link').click()
  await button('Prices & fees').click()
  assert.equal(await $('.state.current').count(), 3)
  await $('summary').filter({ hasText: 'Fees & selling rules' }).click()
  await role('switch', 'Taxes').click()
  await ready()
  await close()
  await search('shattered')
  assert.match(await $('.offer .col-buy input').inputValue(), /600M/)
  await button('Prices & fees').click()
  omitKey = true
  await button('Refresh Bazaar').click()
  await $('.refresh:not(:disabled)').waitFor()
  await close()
  await ready()
  assert.match(await $('.notice').innerText(), /Missing cost/)
  assert.match(await $('.kind-3').innerText(), /Set price/)
  await button('Breakdown').click()
  assert.match(await $('.dialog .warning').innerText(), /without a key price/)
  await $('.average-list button').last().click()
  assert.equal(await $('.earnings-equation .money').last().innerText(), '—')
  await button('Edit missing prices').click()
  await p.waitForFunction(() => document.activeElement?.id === 'market')
  assert.equal(await button('Missing prices').getAttribute('aria-pressed'), 'true')
  await search('SKELETON_KEY')
  await edit('Skeleton Key · Buy', 100)
  assert.equal(await $('dialog').count(), 0)
  assert.equal(await $('.kind-3 .open-btn').innerText(), 'Open')
  step('Live-format Bazaar, BIN and election mocks, missing supply, manual repair and sale fees')
  failAuction = true
  await button('Prices & fees').click()
  await button('Refresh Auction House').click()
  await $('.state.failed').waitFor()
  await close()
  await button('All items').click()
  await search('shattered')
  assert.match(await $('.offer .col-buy input').inputValue(), /600M/)
  await button('Prices & fees').click()
  failAuction = false
  let release
  pauseScan = new Promise((r) => (release = r))
  const pending = new Promise((r) => (started = r))
  await button('Refresh Auction House').click()
  await pending
  await role('switch', 'Include Auction House').click()
  await $('.refresh:not(:disabled)').waitFor()
  release()
  pauseScan = null
  assert.equal(await $('.state.updating').count(), 0)
  await close()
  const callsBeforeReload = { ...stats }
  await p.reload()
  await ready()
  await $('.refresh:not(:disabled)').waitFor()
  assert.deepEqual(stats, {
    ...callsBeforeReload,
    bazaar: callsBeforeReload.bazaar + 1,
    mayor: callsBeforeReload.mayor + 1,
  })
  assert.equal(await $('.kind-3 .open-btn').innerText(), 'Open')
  step('Incomplete auction refresh rollback, scan cancellation, reload after editing prices')
  await p.evaluate(() => {
    localStorage.removeItem('rngenius.v1.strategyDefaults')
    localStorage.removeItem('rngenius.v1.strategy.frozen-corpses')
    localStorage.setItem('rngenius.v1.global', JSON.stringify({ mode: 'orders' }))
  })
  await p.reload()
  await ready()
  for (const side of ['Buy', 'Sell'])
    assert.equal(await sideButton(side, 'Order').getAttribute('aria-pressed'), 'true')
  step('Legacy trade setting migrates to both sides')
  assert.deepEqual(issues, [])
  step('No unexpected HTTP, console or page errors')
  await checkPixels(b, root)
} finally {
  await b.close()
  server.close()
}
