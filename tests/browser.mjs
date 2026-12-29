// Production app inside the real project path. Fixtures keep a test run off public APIs.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { once } from 'node:events'
import { chromium } from 'playwright'
import { gzipSync } from 'node:zlib'
import { checkPixels } from './pixels.mjs'
import { checkMotion } from './motion.mjs'
const snapshot = JSON.parse(await readFile('src/data/snapshot.json', 'utf8'))
const prefix = '/RNGenius/',
  dist = resolve('dist')
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.xml': 'application/xml',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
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
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  // Exercise the real viewport width when modal dialogs lock the scrollbar.
  ignoreDefaultArgs: ['--hide-scrollbars'],
})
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
const stats = { bazaar: 0, auctions: 0, mayor: 0, recent: 0 }
const firstRecent = Promise.withResolvers()
let omitKey = false,
  failAuction = false,
  pauseScan,
  started
const bookSide = (levels) => levels.map(([pricePerUnit, amount]) => ({ pricePerUnit, amount }))
await context.route('https://hypixelskyblock.minecraft.wiki/**', (r) =>
  r.fulfill({ json: { parse: { text: '' } } }),
)
await context.route('https://sky.coflnet.com/**', async (r) => {
  if (r.request().url() !== 'https://sky.coflnet.com/api/prices/change') {
    issues.push('Unexpected request ' + r.request().url())
    return r.abort()
  }
  stats.recent++
  if (stats.recent === 1) await firstRecent.promise
  return r.fulfill({
    json: {
      SUSPICIOUS_SCRAP: { recent: stats.recent === 1 ? 150_000 : 160_000, now: 110_000 },
      SHATTERED_PENDANT: { monthly: 500_000_000, now: 550_000_000 },
    },
  })
})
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
const settingsTab = async (label) => {
  const tab = role('tab', label, $('.settings-tabs'))
  if ((await tab.getAttribute('aria-selected')) !== 'true') await tab.click()
  assert.equal(await tab.getAttribute('aria-selected'), 'true')
  assert.equal(await $('.settings-tabs [aria-selected=true]').count(), 1)
  assert.equal(await $('.settings-panel [role=tabpanel]:visible').count(), 1)
}
const strategy = () => settingsTab('Strategy settings')
const checkPriceCredit = async (label) => {
  const credit = role('link', label, $('.market-board'))
  assert.equal(await credit.isVisible(), true)
  assert.equal(await credit.getAttribute('href'), 'https://sky.coflnet.com/data')
  assert.equal(await role('link', /SkyCofl/).count(), 1)
  assert.ok(
    await credit.evaluate((link) => {
      const board = link.closest('.market-board').getBoundingClientRect()
      const box = link.getBoundingClientRect()
      const right = board.right - box.right
      const bottom = board.bottom - box.bottom
      return right >= 0 && right <= 24 && bottom >= 0 && bottom <= 24
    }),
  )
}
const modifiers = () => settingsTab('Modifiers')
const openSettings = async (chinese = false) => {
  await $('.open-settings').click()
  assert.equal(await role('dialog', chinese ? '设置' : 'Settings').isVisible(), true)
  assert.equal(await role('tab', chinese ? '加成设置' : 'Modifiers').getAttribute('aria-selected'), 'true')
}
const advanced = async (chinese = false) => {
  const title = chinese ? '高级策略设置' : 'Advanced strategy settings'
  await settingsTab(chinese ? '策略设置' : 'Strategy settings')
  await button(title).click()
  await role('dialog', title).waitFor()
}
const sideButton = (side, mode) => role('button', mode, role('group', side + ' mode'))
const objective = () => role('group', 'Optimize for')
const switchCostInput = role('textbox', 'Strategy switch cost', $('.strategy-panel'))
const discardInput = role('textbox', 'Discard short intervals', $('.strategy-panel'))
const switchStarts = () =>
  $('.switch-point').evaluateAll((cards) => cards.map((card) => Number(card.dataset.start)))
const trade = async (side, mode) => {
  await sideButton(side, mode).click()
  await ready()
  assert.equal(await sideButton(side, mode).getAttribute('aria-pressed'), 'true')
}
const search = (term) => role('searchbox', 'Search items or IDs').fill(term)
const rowButton = (name) => role('button', name, $('.market-board'))
const marketRow = (id) => $('.offer:has(.item-label[title="' + id + '"])')
const marketToggle = $('#market .market-toggle')
const expandMarket = async () => {
  if ((await marketToggle.count()) && (await marketToggle.getAttribute('aria-expanded')) === 'false') {
    await marketToggle.click()
    assert.equal(await marketToggle.getAttribute('aria-expanded'), 'true')
  }
}
const prices = () => $('.body-card .profit').allTextContents()
const step = (s) => console.log('✓', s)
const activityNames = {
  'frozen-corpses': 'Frozen Corpses',
  'crystal-nucleus': 'Crystal Nucleus',
  catacombs: 'Catacombs',
  slayer: 'Slayer',
  experimentation: 'Experiments',
}
const activities = Object.keys(activityNames)
const siteTitle = 'RNGenius | SkyBlock RNG Calculator'
const published = 'https://taxi-exhaust.github.io' + prefix
const entries = new Map()
const metadata = async (page) => {
  const title = await page.title()
  const url = await page.locator('link[rel=canonical]').getAttribute('href')
  const content = (selector) => page.locator('meta[' + selector + ']').getAttribute('content')
  assert.equal(await content('property="og:title"'), title)
  assert.equal(await content('name="twitter:title"'), title)
  assert.equal(await content('property="og:url"'), url)
  const app = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())
  assert.equal(app['@type'], 'WebApplication')
  assert.equal(app.name, title)
  assert.equal(app.url, url)
  const lang = await page.locator('html').getAttribute('lang')
  const description = await content('name=description')
  const image = await content('property="og:image"')
  assert.equal(await content('name="twitter:image"'), image)
  assert.equal(app.description, description)
  assert.equal(app.inLanguage, lang)
  return { title, url, lang, description, image }
}
const checkStaticPages = async () => {
  const page = await b.newPage({ javaScriptEnabled: false })
  await page.goto(root)
  const directories = await page
    .locator('link[rel=alternate][hreflang]')
    .evaluateAll(
      (links, base) => Object.fromEntries(links.map((link) => [link.hreflang, link.href.slice(base.length)])),
      published,
    )
  assert.equal(directories.en, '')
  assert.equal(directories['zh-CN'], 'zh-CN/')
  assert.equal(directories['x-default'], '')
  for (const [tag, dir] of Object.entries(directories)) {
    if (tag === 'x-default') continue
    for (const slug of ['', ...activities]) {
      const route = slug ? slug + '/' : ''
      const path = dir + route
      assert.equal((await page.goto(root + path)).status(), 200)
      const info = await metadata(page)
      entries.set(path, info)
      assert.equal(info.url, published + path)
      assert.equal(info.lang, tag)
      assert.equal(info.title, slug ? activityNames[slug] + ' · ' + siteTitle : siteTitle)
      assert.ok(info.description.trim())
      assert.equal(info.image, published + dir + 'preview.jpg')
      if (!slug) assert.equal((await page.request.get(root + dir + 'preview.jpg')).status(), 200)
      for (const [lang, prefix] of Object.entries(directories)) {
        const link = page.locator('link[rel=alternate][hreflang="' + lang + '"]')
        assert.equal(await link.getAttribute('href'), published + prefix + route)
        if (lang !== tag && lang !== 'x-default') {
          const alternate = page.locator('a[lang="' + lang + '"]')
          assert.equal(await alternate.evaluate((a) => a.href), root + prefix + route)
        }
      }
      assert.ok((await page.locator('h1').innerText()).trim())
      assert.ok((await page.locator('p').first().innerText()).trim())
      const links = await page.locator('a[href]').evaluateAll((nodes) => nodes.map((a) => a.href))
      for (const activity of activities) assert.ok(links.includes(root + dir + activity + '/'), path + activity)
    }
  }
  const pages = Array.from(entries.values())
  assert.equal(new Set(pages.map((info) => info.description)).size, pages.length)
  await page.goto(root + 'sitemap.xml')
  assert.deepEqual((await page.locator('loc').allTextContents()).sort(), pages.map((info) => info.url).sort())
  await page.close()
  step(
    'All languages preserve the full site title, crawlable links, unique descriptions and matching sitemap entries without JavaScript',
  )
}
const checkRoute = async (path) => {
  assert.equal(new URL(p.url()).pathname, prefix + path)
  assert.deepEqual(await metadata(p), entries.get(path))
}
const lang = async (chinese) => {
  await button(chinese ? 'Language' : '语言').click()
  await button(chinese ? '简体中文' : 'English').click()
  await ready()
  assert.equal(await $('html').getAttribute('lang'), chinese ? 'zh-CN' : 'en')
}
const docs = 'https://github.com/taxi-exhaust/RNGenius/blob/main/docs/'
const checkGuides = async (chinese) => {
  const suffix = chinese ? '.zh-CN.md' : '.md'
  const activity = await $('.tab[aria-current=page]').getAttribute('aria-label')
  const anchor = activity.toLowerCase().replaceAll(' ', '-')
  await role('button', chinese ? '计算方式' : 'How it works', $('.site-footer')).click()
  const link = (name) => role('link', name, $('dialog[open]')).getAttribute('href')
  assert.equal(await link(chinese ? '玩家指南' : 'Player guide'), docs + 'guide' + suffix)
  assert.equal(
    await link(activity + (chinese ? ' 指南' : ' guide')),
    docs + 'activities' + suffix + '#' + anchor,
  )
  assert.equal(await link(chinese ? '模型说明（英文）' : 'Model notes'), docs + 'ai/model.md')
  await layout()
  await close()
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
      '.outlook',
      '.corpses',
      '.price-settings',
      '.trade-modes',
      '.run-stats',
      '.run-stat',
      '.current-choice',
      '.strategy-scope',
      '.crystal-options',
      '.settings-panel',
      '.settings-tabs',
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
      '.kismet-advice',
      '.ananke-advice',
      '.phase-tip',
      '.type-panel',
      '.strategy-panel',
      '.settings-rail',
      '.mod-panel',
      '.market-toggle',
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
    const toolbar = document.querySelector('.toolbar').getBoundingClientRect()
    const brand = document.querySelector('.brand').getBoundingClientRect()
    const meter = document.querySelector('#meter').getBoundingClientRect()
    const rail = document.querySelector('.settings-rail')?.getBoundingClientRect()
    const board = document.querySelector('#market').getBoundingClientRect()
    const chartErrors = []
    if (tabs.some((r) => r.top < toolbar.top || r.bottom > toolbar.bottom))
      chartErrors.push('tabs outside toolbar')
    if (
      tabs.length !== 5 ||
      tabs.some(
        (r, i) =>
          !r.width ||
          !r.height ||
          Math.abs(r.top - tabs[0].top) > 1 ||
          Math.abs(r.height - tabs[0].height) > 1 ||
          Math.abs(r.width - tabs[0].width) > 1 ||
          (i > 0 && r.left < tabs[i - 1].right - 1),
      )
    )
      chartErrors.push('activity tabs must share one row with equal widths and no overlaps')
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
    const slider = document.querySelector('.axis-overlay .xp-slider')
    if (slider) {
      const axis = document.querySelector('.axis-overlay').getBoundingClientRect()
      const marks = [...document.querySelectorAll('.switch-point')]
      const from = Number(slider.dataset.origin),
        to = Number(slider.max)
      if (!Number.isFinite(from) || from >= to) chartErrors.push('invalid chart origin')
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
      if (document.querySelectorAll('#meter input[type=range]').length !== 1 || slider.clientHeight < 28)
        chartErrors.push('inaccessible current XP control')
      const pointers = document.querySelectorAll('#meter .you')
      if (pointers.length !== 1) chartErrors.push('expected a single XP marker across all lanes')
      const pointer = pointers[0]
      const needle = pointer.getBoundingClientRect()
      const triangle = getComputedStyle(pointer, '::before')
      if (triangle.content === 'none' || triangle.display === 'none')
        chartErrors.push('missing XP drag indicator')
      const valueX = axis.left + (axis.width * (Number(slider.value) - from)) / (to - from)
      if (Math.abs((needle.left + needle.right) / 2 - valueX) > 5)
        chartErrors.push('XP marker does not align with the selected value')
      for (const lane of document.querySelectorAll('.lane')) {
        const track = lane.querySelector('.track')
        const phases = [...track.querySelectorAll('.phase')]
        if (
          !phases.length ||
          Number(phases[0].dataset.start) > from ||
          Number(phases.at(-1).dataset.end) < to ||
          phases.some(
            (phase, index) =>
              phase.classList.contains('discarded') ||
              (index > 0 && Number(phase.dataset.start) !== Number(phases[index - 1].dataset.end) + 1),
          )
        )
          chartErrors.push('strategy bands must cover the visible XP range without gaps or overlaps')
        const bounds = track.getBoundingClientRect()
        const laneBottom = lane.getBoundingClientRect().bottom
        if (Math.abs(bounds.x - axis.x) > 1 || Math.abs(bounds.width - axis.width) > 1)
          chartErrors.push('XP control is not aligned with the lane')
        if (needle.top >= bounds.top || needle.bottom <= bounds.bottom)
          chartErrors.push('XP marker does not extend beyond the lane')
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
            box.bottom > laneBottom + 1 ||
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
        ((types && (types.right > profit.left || (innerWidth < 1260 && types.bottom > meter.top))) ||
          profit.bottom > meter.top)
      )
        chartErrors.push('top panel placement')
      if (types && innerWidth >= 1260) {
        if (
          types.right > meter.left ||
          Math.abs(profit.left - meter.left) > 1 ||
          Math.abs(profit.right - meter.right) > 1
        )
          chartErrors.push('independent left rail overlaps the calculator')
        if (Math.abs(types.left + rail.right - document.documentElement.clientWidth) > 2)
          chartErrors.push('off-center workspace')
        if (types.width < 220 || types.width > 310) chartErrors.push('left rail width')
      }
      if (
        types &&
        innerWidth >= 1024 &&
        innerWidth < 1260 &&
        (types.width < meter.width * 0.25 || profit.width < meter.width * 0.6)
      )
        chartErrors.push('narrow activity controls or recommendation')
      if (types && innerWidth <= 760 && types.bottom > profit.top) chartErrors.push('stacked controls')
      if (!types && (Math.abs(profit.left - meter.left) > 1 || Math.abs(profit.right - meter.right) > 1))
        chartErrors.push('unused scene width')
      const recommendation = document.querySelector('.current-choice').getBoundingClientRect()
      const stats = document.querySelector('.run-stats').getBoundingClientRect()
      const outlook = document.querySelector('.outlook').getBoundingClientRect()
      const bodies = document.querySelector('.corpses')?.getBoundingClientRect()
      if (recommendation.bottom > stats.top + 1 || (innerWidth > 760 && stats.bottom > outlook.bottom + 1))
        chartErrors.push('recommendation must precede profit estimates')
      if (innerWidth <= 760 && stats.top < meter.bottom - 1)
        chartErrors.push('small screens should show the chart before profit estimates')
      if (bodies && bodies.top < meter.bottom - 1) chartErrors.push('corpse decisions must follow the meter')
      const cells = Array.from(document.querySelectorAll('.run-stats > div'), (el) =>
        el.getBoundingClientRect(),
      )
      const columns = cells.filter((cell) => Math.abs(cell.top - cells[0].top) < 1).length
      if (cells.length !== 4 || ![2, 4].includes(columns)) chartErrors.push('unexpected profit grid')
      cells.forEach((cell, index) => {
        if (index % columns && cell.left < cells[index - 1].right - 1)
          chartErrors.push('overlapping profit columns')
        if (index >= columns && cell.top < cells[index - columns].bottom - 1)
          chartErrors.push('overlapping profit rows')
      })
      const target = document.querySelector('.meter-detail').getBoundingClientRect()
      if (target.bottom > document.querySelector('.timeline').getBoundingClientRect().top + 1)
        chartErrors.push('target below timeline')
      const settings = document.querySelector('.settings-panel')
      if (settings) {
        const prices = document.querySelector('.price-settings')
        if (
          !prices?.querySelector('.trade-modes') ||
          prices.getBoundingClientRect().bottom > settings.getBoundingClientRect().top + 1 ||
          document.querySelectorAll('.trade-modes').length !== 1
        )
          chartErrors.push('price settings must appear once above the tabs')
        const priceBar = prices.querySelector('.panel-header').getBoundingClientRect()
        const tabBar = settings.querySelector('.settings-tabs').getBoundingClientRect()
        if (priceBar.height !== tabBar.height) chartErrors.push('settings header heights differ')
        const title = getComputedStyle(prices.querySelector('h2'))
        const tab = getComputedStyle(settings.querySelector('[role=tab]'))
        for (const key of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'textTransform'])
          if (title[key] !== tab[key]) chartErrors.push('price heading differs from tabs: ' + key)
      }
      if (rail && rail.bottom > innerHeight + 1) chartErrors.push('settings rail outside viewport')
    }
    return [
      ...chartErrors,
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
  await checkStaticPages()
  const chinese = await b.newPage()
  await chinese.addInitScript(() => Object.defineProperty(navigator, 'onLine', { value: false }))
  await chinese.goto(root + 'zh-CN/catacombs/?floor=M4')
  await chinese.locator('#meter[aria-busy=false]').waitFor()
  assert.deepEqual(await metadata(chinese), entries.get('zh-CN/catacombs/'))
  assert.equal(
    await chinese.getByRole('button', { name: 'M4', exact: true }).getAttribute('aria-pressed'),
    'true',
  )
  await chinese.close()
  await p.goto(root)
  await $('.start h1').waitFor()
  await checkRoute('')
  assert.equal(await $('.tab').count(), 5)
  assert.equal(await $('.tab[aria-current], main, .settings-rail').count(), 0)
  assert.match(await $('.start-intro').innerText(), /RNG Meter/)
  assert.equal(await role('link', 'Credits').getAttribute('href'), docs + 'credits.md')
  await $('.start .landscape.visible').waitFor()
  assert.match(await $('.landscape').getAttribute('src'), /start\.webp/)
  assert.equal(await $('.brand img').evaluate((el) => el.naturalWidth), 16)
  await role('link', 'Catacombs').click()
  await ready()
  await checkRoute('catacombs/')
  await pick('M · Master')
  await pick('M4')
  await $('.brand').click()
  await $('.start').waitFor()
  assert.equal(p.url(), root)
  await checkRoute('')
  await p.goBack()
  await ready()
  await checkRoute('catacombs/')
  assert.equal(await button('M4').getAttribute('aria-pressed'), 'true')
  await p.goForward()
  await $('.start').waitFor()
  await p.goto(root)
  await ready()
  assert.equal(p.url(), root + 'catacombs/')
  await checkRoute('catacombs/')
  assert.equal(await button('M4').getAttribute('aria-pressed'), 'true')
  const pinned = () =>
    $('.site-header,.type-panel,.settings-rail').evaluateAll((els) =>
      els.map((el) => Math.round(el.getBoundingClientRect().top)),
    )
  const positions = await pinned()
  assert.equal(positions.length, 3)
  await p.evaluate(() => window.scrollTo(0, 480))
  await p.waitForFunction(
    () => getComputedStyle(document.querySelector('main')).getPropertyValue('--page-y') === '480px',
  )
  assert.deepEqual(await pinned(), positions)
  assert.equal(
    await $('.site-header').evaluate((el) => getComputedStyle(el).backgroundColor),
    'rgba(0, 0, 0, 0)',
  )
  assert.match(await $('main').evaluate((el) => getComputedStyle(el).maskImage), /linear-gradient/)
  await pick('F · Normal')
  await pick('F7')
  await button('Back to activity selection').click()
  await $('.start').waitFor()
  assert.equal(await p.evaluate(() => scrollY), 0)
  await role('link', 'Frozen Corpses').click()
  await ready()
  step('First visit, picker history, last activity and floor, pinned rails and transparent toolbar')
  assert.equal(await $('html').getAttribute('lang'), 'en')
  assert.equal(await $('.tab').count(), 5)
  assert.equal(await $('.body-card').count(), 4)
  assert.equal(await xp(), '0')
  await layout()
  assert.equal(
    await $('.landscape').evaluate((el) => new URL(el.currentSrc).pathname),
    prefix + 'art/mine.webp',
  )
  assert.equal(
    await $('.switch-point').evaluateAll((cards) =>
      cards.every((card) => card.getBoundingClientRect().bottom <= innerHeight),
    ),
    true,
  )
  assert.match(await $('.current-choice').textContent(), /Open Lapis only/)
  assert.match(await $('.current-choice').textContent(), /Leave the meter empty/)
  assert.equal(await $('.target-note').innerText(), 'Meter scale')
  // Test both independent controls without changing the saved strategy.
  const display = button('Display settings')
  const animation = role('switch', 'Animations')
  const parallax = role('switch', 'Background parallax')
  const brightness = role('slider', 'Scene brightness')
  const corpseModel = $('.frozen-display .feature')
  const modelPath = () => corpseModel.evaluate((el) => new URL(el.src).pathname)
  assert.equal(await modelPath(), prefix + 'art/lapis.webp')
  assert.equal(await button('View loot details · Lapis').isVisible(), true)
  assert.equal(await $('.frozen-display svg').count(), 0)
  await corpseModel.click()
  assert.match(await $('dialog[open]').innerText(), /Lapis/)
  await close()
  await display.click()
  for (const toggle of [animation, parallax]) {
    assert.equal(await toggle.isDisabled(), true)
    assert.equal(await toggle.isChecked(), false)
  }
  const foreground = () =>
    $('.site-header,.briefing,.feature,.run-stats,.axis-overlay,.corpses,.settings-rail').evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().toJSON()),
    )
  const sceneFilter = () => $('.scenery').evaluate((el) => getComputedStyle(el).filter)
  const fixed = await foreground()
  const centered = await $('.panorama').boundingBox()
  assert.equal(await sceneFilter(), 'brightness(1)')
  assert.equal(await $('.panorama').evaluate((el) => getComputedStyle(el).opacity), '0.7')
  assert.equal(await $('.landscape').evaluate((el) => getComputedStyle(el).filter), 'none')
  await p.emulateMedia({ reducedMotion: 'no-preference' })
  await $('.display-options .switch:enabled').first().waitFor()
  assert.equal(await parallax.isChecked(), true)
  assert.equal(await animation.isChecked(), true)
  const { width, height } = p.viewportSize()
  for (const [x, y, sign] of [
    [8, 8, 1],
    [width - 8, height - 8, -1],
  ]) {
    await p.mouse.move(x, y)
    await p.waitForFunction(
      ({ centered, sign }) => {
        const scene = document.querySelector('.panorama')
        const rect = scene.getBoundingClientRect()
        return (
          (rect.x - centered.x) * sign > 0 && (rect.y - centered.y) * sign > 0 && !scene.getAnimations().length
        )
      },
      { centered, sign },
    )
    assert.deepEqual(await foreground(), fixed)
    assert.equal(await sceneFilter(), 'brightness(1)')
  }
  await parallax.click()
  await p.mouse.move(8, 8)
  assert.deepEqual(await $('.panorama').boundingBox(), centered)
  assert.equal(await animation.isChecked(), true)
  await brightness.press('Home')
  assert.equal(await brightness.inputValue(), '60')
  assert.equal(await sceneFilter(), 'brightness(0.6)')
  await brightness.press('End')
  assert.equal(await brightness.inputValue(), '200')
  assert.equal(await sceneFilter(), 'brightness(2)')
  await brightness.press('ArrowLeft')
  assert.equal(await brightness.inputValue(), '195')
  assert.equal(await sceneFilter(), 'brightness(1.95)')
  await animation.click()
  await p.keyboard.press('Escape')
  assert.equal(await display.getAttribute('aria-expanded'), 'false')
  assert.equal(await display.evaluate((el) => el === document.activeElement), true)
  await role('link', 'Crystal Nucleus').click()
  await ready()
  await $('.landscape.visible').waitFor()
  assert.match(await $('.landscape').getAttribute('src'), /nucleus\.webp/)
  assert.equal(await sceneFilter(), 'brightness(1.95)')
  assert.match(await $('.run-image img').getAttribute('src'), /fragment\.webp/)
  assert.equal(await $('.run-image svg').count(), 0)
  assert.equal(await $('.tab-indicator').evaluate((el) => el.getAnimations().length), 0)
  await p.reload()
  await ready()
  await display.click()
  assert.equal(await parallax.isChecked(), false)
  assert.equal(await animation.isChecked(), false)
  assert.equal(await brightness.inputValue(), '195')
  await button('Reset display settings').click()
  assert.equal(await brightness.inputValue(), '100')
  assert.equal(await parallax.isChecked(), true)
  assert.equal(await animation.isChecked(), true)
  await role('link', 'Frozen Corpses').click()
  await ready()
  await p.waitForFunction(() => {
    const selected = document.querySelector('.tab[aria-current]')
    const indicator = document.querySelector('.tab-indicator')
    return Math.abs(selected.getBoundingClientRect().x - indicator.getBoundingClientRect().x) < 1
  })
  assert.equal(await display.getAttribute('aria-expanded'), 'false')
  assert.equal(await xp(), '0')
  await p.emulateMedia({ reducedMotion: 'reduce' })
  step(
    'Scene switching, reduced motion, background-only parallax, keyboard dismissal and saved display preferences',
  )
  const meter = role('slider', 'Current XP')
  assert.equal(await $('#meter .xp-input input').count(), 1)
  assert.equal(await $('.preview-strip,.preview-badge,.next-switch,.preview-end,.xp-rail').count(), 0)
  assert.equal(await role('slider', 'Preview XP').count(), 0)
  const firstChange = $('.switch-point').nth(1)
  assert.deepEqual(await switchStarts(), [0, 2500000])
  const endpoint = $('.switch-point[data-start="2500000"]')
  assert.match(await endpoint.innerText(), /100%/)
  assert.match(await endpoint.innerText(), /Vanguard/)
  await endpoint.click()
  await ready()
  assert.equal(await xp(), '2,500,000')
  assert.match(await $('.current-choice').textContent(), /Claim from Vanguard/)
  assert.equal(await modelPath(), prefix + 'art/vanguard.webp')
  await button('View loot details · Vanguard').click()
  assert.match(await $('dialog[open]').innerText(), /Vanguard/)
  await close()
  await button('Previous interval').click()
  await ready()
  assert.equal(await xp(), '0')
  await button('Next interval').click()
  await ready()
  assert.equal(await xp(), '2,500,000')
  assert.equal(await firstChange.getAttribute('aria-pressed'), 'true')
  assert.equal(await button('Next interval').isDisabled(), true)
  assert.equal(await $('.lane-3').getAttribute('data-action'), 'claim')
  await meter.press('ArrowLeft')
  await ready()
  assert.equal(await xp(), '2,499,999')
  const activeCard = $('.switch-point[aria-pressed=true]')
  const simplified = $('.readout .chart-note')
  assert.equal(await activeCard.getAttribute('data-start'), '0')
  assert.equal(await $('.phase.discarded,.phase-label.discarded').count(), 0)
  assert.equal(await simplified.isVisible(), false)
  assert.equal(await $('.lane-3').getAttribute('data-action'), 'skip')
  assert.equal(await button('Previous interval').isDisabled(), true)
  await meter.press('Home')
  await ready()
  assert.equal(await $('.kind-2 .open-btn').innerText(), 'Skip')
  assert.equal(await xp(), '0')
  await edit('Stored XP', '1234.56')
  assert.equal(await xp(), '1,234.56')
  assert.ok(Math.abs(Number(await meter.inputValue()) - 1234.56) < 1)
  await edit('Stored XP', 0)
  step('The long-run policy skips paid keys before the guarantee with the bundled prices')
  assert.equal(await $('.settings-panel').count(), 1)
  assert.equal(await $('.settings-tabs [role=tab]').count(), 2)
  assert.equal(await role('tab', 'Modifiers').getAttribute('aria-selected'), 'true')
  assert.equal(await $('.mod-panel').isVisible(), true)
  assert.equal(await $('.strategy-panel').isVisible(), false)
  assert.equal(await $('.jump-mods,.jump-strategy').count(), 0)
  await role('tab', 'Modifiers').press('ArrowRight')
  assert.equal(await role('tab', 'Strategy settings').getAttribute('aria-selected'), 'true')
  await role('tab', 'Strategy settings').press('Home')
  assert.equal(await role('tab', 'Modifiers').getAttribute('aria-selected'), 'true')
  await strategy()
  assert.equal(await $('.strategy-panel').isVisible(), true)
  assert.equal(await $('.mod-panel').isVisible(), false)
  assert.equal(await switchCostInput.inputValue(), '1')
  assert.equal(await $('.switch-cost-setting + .discard-setting').count(), 1)
  const costHint = $('.switch-cost-setting .setting-hint')
  const discardHint = $('.discard-setting .setting-hint')
  assert.equal(await costHint.innerText(), 'Each mid-plan switch reduces final profit by 1%.')
  assert.equal(await discardInput.inputValue(), '1')
  assert.equal(await discardHint.innerText(), 'Merge ranges shorter than 25,000 XP on the chart.')
  await edit('Stored XP', 2499427)
  assert.equal(await activeCard.getAttribute('data-start'), '0')
  assert.match(await $('.current-choice h2').innerText(), /Open Lapis only/)
  assert.equal(await simplified.isVisible(), false)
  await button('All XP ranges').click()
  await $('.band.active').waitFor()
  assert.equal(await $('.band').count(), 2)
  assert.equal(await $('.band.active').count(), 1)
  assert.match(await $('.band.active').innerText(), /2,499,999/)
  assert.doesNotMatch(await $('.band.save').first().innerText(), /Clear RNG target/)
  assert.match(await $('.band').last().innerText(), /2,500,000/)
  await close()
  await edit('Discard short intervals', 0)
  assert.equal(await discardHint.innerText(), 'Simplify the chart only. Set 0% to show all switches.')
  assert.deepEqual(await switchStarts(), [0, 2500000])
  assert.equal(await activeCard.getAttribute('data-start'), '0')
  assert.equal(await simplified.count(), 0)
  assert.equal(await xp(), '2,499,427')
  assert.equal(await button('Previous interval').isDisabled(), true)
  // Exercise the chart filter against the original, unpenalized policy.
  await edit('Strategy switch cost', 0)
  assert.equal(await costHint.innerText(), 'Each mid-plan switch reduces final profit by 0%.')
  await pick('Next action', objective())
  await edit('Stored XP', 2500000)
  assert.match(await $('.current-choice').innerText(), /Umber Key/)
  assert.match(await $('.current-choice').innerText(), /Shattered Locket/)
  const preset = role('switch', 'Preselect one target for the chart')
  await preset.click()
  await ready()
  await edit('Discard short intervals', 2)
  await edit('Stored XP', 79999)
  assert.deepEqual((await switchStarts()).slice(0, 3), [0, 80000, 150000])
  assert.equal(await activeCard.getAttribute('data-start'), '0')
  assert.match(await $('.interval-action').innerText(), /Claim Refined Umber/)
  assert.equal(await simplified.isVisible(), true)
  assert.deepEqual(await $('.body-card .open-btn').allInnerTexts(), ['Open', 'Open', 'Open', 'Skip'])
  await meter.press('ArrowRight')
  await ready()
  assert.equal(await xp(), '80,000')
  assert.equal(await activeCard.getAttribute('data-start'), '80000')
  assert.match(await activeCard.locator('.claim-at').innerText(), /100,000/)
  assert.match(await $('.interval-action').innerText(), /Claim Refined Umber/)
  const exactProfit = await $('.run-summary .money').getAttribute('title')
  await button('All XP ranges').click()
  await $('.band.active').waitFor()
  assert.match(await $('.band.active').innerText(), /60,000 – 99,999/)
  assert.match(await $('.band.active').innerText(), /Refined Umber/)
  await close()
  await edit('Discard short intervals', 0)
  assert.equal(await activeCard.getAttribute('data-start'), '60000')
  assert.equal(await $('.run-summary .money').getAttribute('title'), exactProfit)
  await edit('Stored XP', 99999)
  await meter.press('ArrowRight')
  await ready()
  assert.equal(await xp(), '100,000')
  assert.match(await $('.interval-action').innerText(), /Claim Umber Key/)
  await preset.click()
  await ready()
  await pick('Long term', objective())
  await edit('Discard short intervals', 1)
  await edit('Stored XP', 0)
  step('Chart simplification leaves exact advice, profit and All ranges unchanged')
  assert.ok(
    await $('.costs-btn').evaluate((button) => {
      const bottom = button.getBoundingClientRect().top
      return [...document.querySelectorAll('.strategy-panel .strategy-row')].every(
        (el) => el.getBoundingClientRect().bottom <= bottom + 1,
      )
    }),
  )
  await layout()
  await edit('Stored XP', 2486200)
  assert.equal(await $('.kind-2 .open-btn').innerText(), 'Skip')
  assert.equal(await $('.lane-2').getAttribute('data-action'), 'skip')
  const lapisOnlyProfit = await $('.run-summary .money').getAttribute('title')
  await edit('Discard short intervals', 0)
  assert.equal(await xp(), '2,486,200')
  assert.equal(await $('.kind-2 .open-btn').innerText(), 'Skip')
  assert.equal(await $('.run-summary .money').getAttribute('title'), lapisOnlyProfit)
  await button('Why this plan?').click()
  const why = role('dialog', 'Why this plan?')
  assert.match(await why.innerText(), /Long-run net coins per generated shaft/)
  assert.equal(
    await why.locator('.earnings-equation .money').last().innerText(),
    await $('.run-summary .money').innerText(),
  )
  await button('See profit breakdown').click()
  assert.equal(await $('dialog[open]').count(), 2)
  await close()
  await close()
  await edit('Discard short intervals', 1)
  await edit('Stored XP', 0)
  step('Tabbed settings, advanced controls at the bottom and long-run return per generated shaft')
  const backToPicker = button('Back to activity selection')
  await backToPicker.hover()
  assert.equal(await $('.identity [role=tooltip]').count(), 0)
  await $('.brand').focus()
  await p.keyboard.press('Tab')
  assert.equal(await backToPicker.evaluate((el) => document.activeElement === el), true)
  assert.equal(await backToPicker.getAttribute('aria-describedby'), null)
  assert.equal(await backToPicker.getAttribute('aria-expanded'), null)
  await backToPicker.press('Enter')
  await $('.start').waitFor()
  await p.waitForFunction(() => document.activeElement?.classList.contains('tab'))
  await p.keyboard.press('Enter')
  await ready()
  await strategy()
  step('The question mark returns directly to the picker and restores keyboard focus')
  const phone = await b.newPage({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  await phone.addInitScript(() => {
    Object.defineProperty(navigator, 'onLine', { value: false })
    localStorage.setItem('rngenius.v1.global', JSON.stringify({ lang: 'zh' }))
  })
  await phone.goto(root)
  await phone.locator('.start').waitFor()
  assert.match(await phone.locator('.start-intro').innerText(), /切换时机/)
  assert.equal(await role('link', '来源与致谢', phone).getAttribute('href'), docs + 'credits.zh-CN.md')
  await phone.getByRole('link', { name: 'Frozen Corpses' }).tap()
  await phone.locator('#meter[aria-busy=false]').waitFor()
  await phone.getByRole('button', { name: '显示设置' }).tap()
  const displayBounds = await phone.locator('.display-options').boundingBox()
  assert.ok(displayBounds.x >= 0 && displayBounds.x + displayBounds.width <= 390)
  await phone.getByRole('switch', { name: '切换动画' }).tap()
  assert.equal(await phone.getByRole('switch', { name: '切换动画' }).isChecked(), false)
  await phone.getByRole('button', { name: '返回玩法选择' }).tap()
  await phone.locator('.start').waitFor()
  assert.equal(await phone.locator('.display-options').isVisible(), false)
  const bounds = await phone.locator('.tabs').boundingBox()
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 390)
  await phone.getByRole('link', { name: 'Frozen Corpses' }).tap()
  await phone.locator('#meter[aria-busy=false]').waitFor()
  const touch = phone.getByRole('slider', { name: '当前 XP' })
  await touch.tap()
  await phone.locator('#meter[aria-busy=false]').waitFor()
  const touchMax = Number(await touch.getAttribute('max'))
  const touchValue = Number(await touch.inputValue())
  assert.ok(Math.abs(touchValue / touchMax - 0.5) <= 0.01)
  assert.equal(await phone.locator('.xp-input input').inputValue(), touchValue.toLocaleString('en-US'))
  await phone.close()
  step('Chinese touch picker opens from the question mark, and a tap on the visible slider sets stored XP')
  const instant = await prices()
  const lapisCash = await $('.kind-0 .body-cash .money').innerText()
  assert.match(await $('.strategy-scope').innerText(), /Frozen Corpses/)
  assert.equal(await role('combobox', 'Plan for').count(), 0)
  await button('Guide').click()
  assert.match(await role('dialog', 'Strategy settings guide').innerText(), /Long term per shaft/)
  await close()
  assert.match(await $('.current-choice').textContent(), /Shattered Locket/)
  assert.equal(await $('.summary-title').innerText(), 'Profit incl. XP')
  assert.equal(await $('.lane').count(), 4)
  assert.equal(await $('.track').count(), 4)
  assert.deepEqual(await $('.lane-name').allTextContents(), ['Lapis', 'Umber', 'Tungsten', 'Vanguard'])
  assert.deepEqual(await $('.switch-position b').allTextContents(), ['0%', '100%'])
  assert.equal(await $('.type-panel select').count(), 0)
  assert.equal(await $('.type-panel').count(), 0)
  assert.equal(await $('.strategy-panel .type-chip').count(), 4)
  assert.equal(await $('.strategy-panel .crystal-locks').count(), 0)
  assert.equal(await $('.mod-panel .crystal-chip').count(), 5)
  assert.equal(await $('.price-settings .trade-side').count(), 2)
  assert.equal(await $('.strategy-panel .trade-modes').count(), 0)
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
  await advanced()
  await edit('Additional income', 50000000)
  await close()
  assert.match(await $('.interval-action').innerText(), /Open all corpses/)
  assert.doesNotMatch(await $('.readout').innerText(), /Lapis \+ Umber \+ Tungsten \+ Vanguard/)
  await lang(true)
  assert.match(await $('.interval-action').innerText(), /开启全部尸体/)
  await lang(false)
  await advanced()
  await edit('Additional income', 0)
  await close()
  step(
    'Strategy settings group, four weighted contributions, key expenses, simplified opening instructions in both languages',
  )
  assert.equal(await $('.lane-0').getAttribute('data-action'), 'open')
  assert.equal(await $('.lane-3').getAttribute('data-action'), 'skip')
  assert.equal(await $('.axis-overlay input').count(), 1)
  assert.equal(await $('.axis-overlay input').getAttribute('max'), '2500000')
  assert.match(await endpoint.innerText(), /Vanguard/)
  await edit('Discard short intervals', 0)
  await edit('Stored XP', 2479224)
  assert.equal(await xp(), '2,479,224')
  assert.equal(await activeCard.getAttribute('data-start'), '0')
  assert.match(await $('.interval-action').innerText(), /Open Lapis/)
  assert.equal(await $('.kind-2 .open-btn').innerText(), 'Skip')
  assert.equal(await $('.lane-2').getAttribute('data-action'), 'skip')
  assert.equal(await $('.kind-2 .profit .negative').count(), 1)
  assert.match(await $('.kind-2 .body-cash').innerText(), /−/)
  await $('.kind-2').click()
  assert.match(await $('.profit-advice').innerText(), /Opening would lose/)
  assert.equal(await $('.earnings-equation .money.negative').count(), 2)
  assert.equal(
    await $('.earnings-equation .money').first().getAttribute('title'),
    await $('.kind-2 .body-cash .money').getAttribute('title'),
  )
  assert.equal(await $('.earnings-equation .money').last().innerText(), await $('.kind-2 .profit').innerText())
  await close()
  assert.equal(await xp(), '2,479,224')
  await edit('Discard short intervals', 1)
  await meter.press('End')
  await ready()
  assert.equal(await xp(), '2,500,000')
  assert.match(await $('.interval-action').innerText(), /Shattered Locket/)
  assert.equal(await $('.kind-3 .open-btn').innerText(), 'Open')
  assert.equal(await $('.progress-value[role=progressbar]').getAttribute('aria-valuenow'), '100')
  assert.equal(await $('.lane-3').getAttribute('data-action'), 'claim')
  assert.match(await $('.current-choice').textContent(), /Claim from Vanguard/)
  assert.equal(await $('.progress-stat .negative').count(), 1)
  assert.match(await $('.bonus-stat .money').innerText(), /^\+/)
  assert.equal(await $('.lane-3 .short-action').innerText(), 'Claim')
  assert.equal(await $('.lane-0').getAttribute('data-action'), 'open')
  await button('Zoom here').click()
  assert.ok(Number(await meter.getAttribute('min')) > 0)
  await layout()
  assert.equal(await meter.getAttribute('data-origin'), await meter.getAttribute('min'))
  assert.equal(await activeCard.getAttribute('data-start'), '2500000')
  assert.equal(await activeCard.locator('.switch-position b').innerText(), '100%')
  assert.equal(await $('.switch-point[data-start="2499427"]').count(), 0)
  await meter.press('Escape')
  await ready()
  assert.equal(await meter.getAttribute('min'), '0')
  assert.equal(await xp(), '2,500,000')
  await meter.press('Home')
  await ready()
  assert.equal(await xp(), '0')
  await meter.hover({ position: { x: 42, y: 5 } })
  await $('.phase-tip').waitFor()
  await layout()
  assert.equal(await xp(), '0')
  await meter.click()
  await ready()
  const middleXP = Number(await meter.inputValue())
  assert.ok(Math.abs(middleXP / 2500000 - 0.5) <= 0.01)
  assert.equal(await xp(), middleXP.toLocaleString('en-US'))
  assert.notEqual(await $('.progress-value[role=progressbar]').getAttribute('aria-valuenow'), '0')
  assert.equal(await $('.lane .phase-label').count(), 4)
  await layout()
  await edit('Stored XP', 1250000)
  await layout()
  assert.equal(await $('.lane .phase-label').count(), 4)
  await edit('Stored XP', 0)
  await select('Meter target', 'REFINED_UMBER')
  assert.equal(await meter.getAttribute('max'), '60000')
  await edit('Stored XP', 60001)
  assert.equal(await $('.progress-value[role=progressbar]').getAttribute('aria-valuenow'), '100')
  assert.match(await $('.progress-summary').innerText(), /1 XP carried over/)
  await edit('Stored XP', 0)
  await select('Meter target', 'ONYX_CRYSTAL')
  await meter.press('End')
  await ready()
  assert.match(await $('.target-note').innerText(), /Ready/)
  assert.match(await $('.readout').innerText(), /Skip claim/)
  await edit('Stored XP', 0)
  await select('Meter target', '')
  await button('Include Vanguard').click()
  await ready()
  assert.equal(await $('.kind-3 .open-btn').innerText(), 'Excluded')
  assert.notEqual(await meter.getAttribute('max'), '2500000')
  await button('Include Vanguard').click()
  await ready()
  assert.equal(await meter.getAttribute('max'), '2500000')
  step('Four opening lanes with one XP marker, a fixed 100% endpoint, manual targets and excluded types')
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
  await strategy()
  assert.equal(await sideButton('Buy', 'Instant').getAttribute('aria-pressed'), 'true')
  assert.equal(await sideButton('Sell', 'Order').getAttribute('aria-pressed'), 'true')
  assert.deepEqual(await prices(), sellOnly)
  await trade('Sell', 'Instant')
  assert.deepEqual(await prices(), instant)
  step('Four independent buy/sell combinations, persistence and XP chart keyboard, zoom and pointer controls')
  await edit('Stored XP', '625,000')
  await modifiers()
  await button('Increase Pity').click()
  await ready()
  assert.equal(await $('.progress-value[role=progressbar]').getAttribute('aria-valuenow'), '25')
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
  assert.equal(await xp(), '0')
  await meter.press('End')
  await ready()
  await $('.kind-0').click()
  await role('dialog', /Lapis/).waitFor()
  await pick('Vanguard', $('dialog .focus-options'))
  await close()
  await button('Plan a single Mineshaft').click()
  assert.equal(await role('dialog', 'Plan a single Mineshaft').isVisible(), true)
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
  const topRows = await $('.offer .item-label').allTextContents()
  assert.equal(topRows.length, 10)
  assert.equal(await marketToggle.getAttribute('aria-expanded'), 'false')
  assert.ok(
    await marketToggle.evaluate(
      (el) =>
        el.getBoundingClientRect().top >= document.querySelector('.offers').getBoundingClientRect().bottom - 1,
    ),
  )
  await expandMarket()
  assert.equal(await $('.ranked').count(), 26)
  assert.equal(await $('.offers tbody tr').first().locator('.col-need').innerText(), '2,500,000')
  assert.deepEqual((await $('.offer .item-label').allTextContents()).slice(0, 10), topRows)
  await marketToggle.click()
  assert.equal(await marketToggle.getAttribute('aria-expanded'), 'false')
  assert.deepEqual(await $('.offer .item-label').allTextContents(), topRows)
  await expandMarket()
  await button('Other items').click()
  assert.equal(await $('.ranked').count(), 0)
  assert.equal(await $('.unranked').count(), 10)
  assert.equal(await marketToggle.getAttribute('aria-expanded'), 'false')
  await button('Sort by Drop chance').click()
  assert.equal(await $('thead .col-chance').getAttribute('aria-sort'), 'descending')
  await expandMarket()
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
  assert.equal(await $('.ranked').count(), 10)
  await button('Sort by Buy').click()
  assert.equal(await $('thead .col-buy').getAttribute('aria-sort'), 'descending')
  assert.equal(await $('.offer').count(), 10)
  await search('shattered')
  assert.equal(await $('.offer').count(), 1)
  assert.equal(await marketToggle.count(), 0)
  step('The market starts with ten results, expands and collapses, and filters the full list')
  const buyCell = role('textbox', 'Shattered Locket · Buy')
  const sellCell = role('textbox', 'Shattered Locket · Net sell')
  const buyFeed = await buyCell.inputValue(),
    sellFeed = await sellCell.inputValue()
  await buyCell.fill('12.5M')
  await buyCell.press('Tab')
  // Tab reaches the next input before the worker finishes re-ranking.
  assert.equal(await sellCell.inputValue(), '11760050')
  await sellCell.press('Escape')
  await ready()
  assert.equal(await buyCell.inputValue(), '12.5M')
  assert.equal(await sellCell.inputValue(), '11.8M')
  assert.equal(await $('.price-cell.custom').count(), 1)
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
  await edit('Shattered Locket · Buy', '1M')
  assert.equal(await sellCell.inputValue(), '0')
  await button('Restore price · Shattered Locket · Net sell').click()
  await ready()
  assert.equal(await sellCell.inputValue(), '5M') // NPC offer beats the discounted BIN
  await edit('Shattered Locket · Buy', '')
  assert.equal(await buyCell.inputValue(), buyFeed)
  assert.equal(await sellCell.inputValue(), sellFeed)
  assert.equal(await $('.price-cell.custom').count(), 0)
  step('Buy edits update net sales, preserve explicit zero and restore NPC or feed prices on reset')
  await rowButton('Shattered Locket').click()
  const detail = role('dialog', 'Shattered Locket')
  await role('switch', 'Override Required XP', detail).click()
  await edit('Required XP', 3000000, detail)
  assert.equal(await role('textbox', 'Required XP', detail).inputValue(), '3,000,000')
  assert.equal(await $('.progress-value[role=progressbar]').getAttribute('aria-valuenow'), '83.3')
  await role('switch', 'Override Required XP', detail).click()
  await role('switch', 'Override Sell value', detail).click()
  await edit('Sell value', '0', detail)
  assert.match(await detail.innerText(), /Net sale · Custom/)
  await role('switch', 'Override Sell value', detail).click()
  await button('Set as meter target').click()
  await ready()
  await strategy()
  assert.equal(await role('combobox', 'Meter target').inputValue(), 'SHATTERED_PENDANT')
  await button('View Shattered Locket').click()
  await button('Restore automatic target').click()
  await ready()
  assert.equal(await role('combobox', 'Meter target').inputValue(), '')
  await button('Back to top').click()
  await modifiers()
  const locks = $('.mod-panel .crystal-locks')
  assert.equal(await locks.isVisible(), true)
  assert.equal(await $('.crystal-options').isVisible(), true)
  assert.equal(await $('.held-picker').count(), 0)
  assert.equal(await locks.getByRole('checkbox').count(), 5)
  await role('checkbox', 'Onyx Crystal', locks).click()
  await ready()
  const owned = () => locks.locator('[role=checkbox][aria-checked=true]').count()
  assert.equal(await owned(), 1)
  await pick('All on')
  assert.equal(await owned(), 5)
  assert.equal(await $('.held-count').innerText(), '5/5')
  assert.equal(await role('textbox', 'Pity level').inputValue(), '10')
  assert.equal(await role('textbox', 'Resourceful').inputValue(), '5')
  assert.equal(await xp(), '2,500,000')
  await pick('All off')
  assert.equal(await owned(), 0)
  assert.equal(await $('.held-count').innerText(), '0/5')
  assert.equal(await role('textbox', 'Pity level').inputValue(), '0')
  assert.equal(await role('textbox', 'Resourceful').inputValue(), '0')
  await button('Undo').click()
  await ready()
  assert.equal(await owned(), 1)
  assert.equal(await role('textbox', 'Pity level').inputValue(), '1')
  assert.equal(await $('.held-count').innerText(), '1/5')
  assert.equal(await locks.locator('[aria-label="Onyx Crystal"]').getAttribute('aria-checked'), 'true')
  await strategy()
  await pick('Next action', objective())
  assert.equal(await $('.progress-stat').count(), 0)
  assert.equal(await $('.summary-title').innerText(), 'Net profit')
  assert.equal(await $('.body-cash').count(), 0)
  assert.equal(await $('.plan-for').count(), 0)
  assert.equal(await discardInput.isVisible(), true)
  await button('Breakdown').click()
  assert.match(await $('.earnings-equation').innerText(), /Target bonus/)
  assert.equal(
    await $('.earnings-equation .money').last().innerText(),
    await $('.run-summary .money').innerText(),
  )
  await close()
  await modifiers()
  await edit('Resourceful', '7')
  assert.equal(await role('textbox', 'Resourceful').inputValue(), '5')
  await advanced()
  await edit('Additional cost', '291')
  await close()
  await modifiers()
  await button('Reset modifiers').click()
  await ready()
  await advanced()
  assert.equal(await role('textbox', 'Additional cost').inputValue(), '291')
  await edit('Additional cost', 0)
  await close()
  await modifiers()
  assert.equal(await role('textbox', 'Resourceful').inputValue(), '0')
  await strategy()
  await pick('Long term', objective())
  await ready()
  assert.equal(await xp(), '2,500,000')
  await p.reload()
  await ready()
  assert.equal(await xp(), '2,500,000')
  assert.deepEqual(stats, { bazaar: 0, auctions: 0, mayor: 0, recent: 0 })
  step('Search, editable threshold, manual zero prices, validation, reset, cache and persistence')
  await p.evaluate(() =>
    localStorage.setItem('rngenius.v1.crystal-nucleus', JSON.stringify({ sapphire: 'free', xp: 21930 })),
  )
  await role('link', 'Crystal Nucleus').click()
  await ready()
  assert.equal(await xp(), '21,930')
  await strategy()
  assert.equal(await button('Already owned').count(), 0)
  assert.equal(await $('.type-panel').count(), 0)
  assert.equal(await role('combobox', 'Sapphire Crystal source').inputValue(), 'cheapest')
  assert.equal(await $('.sapphire-method option').count(), 3)
  assert.equal(await $('.strategy-panel .crystal-locks').count(), 0)
  assert.equal(await $('.mod-panel .crystal-chip').count(), 2)
  assert.equal(await switchCostInput.inputValue(), '1')
  await edit('Strategy switch cost', 0)
  await edit('Stored XP', 0)
  await pick('Next action', objective())
  assert.equal(await meter.getAttribute('max'), '1000000')
  assert.equal(await discardInput.inputValue(), '1')
  assert.match(await $('.discard-setting .setting-hint').innerText(), /10,000 XP/)
  const nucleusStarts = [0, 20000, 35000, 450000, 1000000]
  assert.deepEqual(await switchStarts(), nucleusStarts)
  assert.equal(await activeCard.getAttribute('data-start'), '0')
  assert.match(await activeCard.locator('.claim-at').innerText(), /8,000/)
  assert.equal(await simplified.isVisible(), true)
  assert.match(await $('.current-choice h2').innerText(), /Select Divan.*Alloy/)
  assert.equal(await firstChange.locator('.switch-position b').innerText(), '2%')
  assert.equal(await button('Previous interval').isDisabled(), true)
  await layout()
  await button('All XP ranges').click()
  await $('.band.active').waitFor()
  assert.equal(await $('.band').count(), nucleusStarts.length + 2)
  assert.equal(await $('.band.active').count(), 1)
  assert.match(await $('.band.active').innerText(), /Alloy/)
  await close()
  await edit('Stored XP', 7999)
  assert.match(await $('.interval-action').innerText(), /Select Divan Fragment/)
  await meter.press('ArrowRight')
  await ready()
  assert.equal(await xp(), '8,000')
  assert.match(await $('.current-choice h2').innerText(), /Claim Divan Fragment/)
  assert.equal(await activeCard.getAttribute('data-start'), '0')
  // The range starting at 8,000 XP lasts exactly 12,000 XP (1.2% of the full meter).
  await edit('Discard short intervals', 1.2)
  assert.match(await $('.discard-setting .setting-hint').innerText(), /12,000 XP/)
  assert.deepEqual(await switchStarts(), nucleusStarts)
  assert.match(await $('.interval-action').innerText(), /Claim Divan Fragment/)
  await edit('Discard short intervals', 1.21)
  assert.match(await $('.discard-setting .setting-hint').innerText(), /12,100 XP/)
  assert.deepEqual(await switchStarts(), [0, 35000, 450000, 1000000])
  assert.equal(await activeCard.getAttribute('data-start'), '0')
  assert.match(await activeCard.locator('.claim-at').innerText(), /20,000/)
  assert.match(await $('.interval-action').innerText(), /Claim Divan Fragment/)
  await button('Next interval').click()
  await ready()
  assert.equal(await xp(), '35,000')
  await edit('Discard short intervals', 0)
  assert.deepEqual(await switchStarts(), [0, 1, 8000, 20000, 35000, 450000, 1000000])
  await button('Previous interval').click()
  await ready()
  assert.equal(await xp(), '20,000')
  await button('Previous interval').click()
  await ready()
  assert.equal(await xp(), '8,000')
  await edit('Stored XP', 0)
  await edit('Discard short intervals', 1)
  await pick('Long term', objective())
  step('Crystal Nucleus preserves exact advice while simplified cards mark actual claim thresholds')
  await modifiers()
  await role('switch', 'High Roller').click()
  await role('switch', 'Miner’s Blessing').click()
  await ready()
  assert.match(await $('.activity-note').innerText(), /19 rolls/)
  await strategy()
  await select('Sapphire Crystal source', 'apparatus')
  assert.match(await $('.sapphire-method .setting-hint').innerText(), /Precursor Apparatus/)
  await select('Sapphire Crystal source', 'parts')
  assert.match(await $('.sapphire-method .setting-hint').innerText(), /Six robot parts/)
  await modifiers()
  assert.equal(await $('.held-count').innerText(), '0/2')
  assert.equal(await locks.getByRole('checkbox').count(), 2)
  await role('checkbox', 'Ruby Crystal', locks).click()
  await ready()
  assert.equal(await $('.held-count').innerText(), '1/2')
  await pick('All on')
  assert.equal(await owned(), 2)
  assert.equal(await $('.held-count').innerText(), '2/2')
  await pick('All off')
  assert.equal(await owned(), 0)
  assert.equal(await $('.held-count').innerText(), '0/2')
  await button('Undo').click()
  await ready()
  assert.equal(await $('.held-count').innerText(), '1/2')
  assert.equal(await role('checkbox', 'Ruby Crystal', locks).isChecked(), true)
  assert.equal(await role('checkbox', 'Jasper Crystal', locks).isChecked(), false)
  await strategy()
  assert.equal(await role('combobox', 'Sapphire Crystal source').inputValue(), 'parts')
  await button('Breakdown').click()
  assert.match(await $('dialog').innerText(), /six robot parts/i)
  await $('.earnings-list summary').click()
  assert.equal((await $('.earnings-list .inline-link').count()) >= 6, true)
  await close()
  await trade('Sell', 'Order')
  await strategy()
  await select('Plan for', '8')
  await pick('Next action', objective())
  await edit('Discard short intervals', 0.25)
  await p.goBack()
  await ready()
  await strategy()
  assert.equal(await xp(), '2,500,000')
  assert.equal(await sideButton('Sell', 'Order').getAttribute('aria-pressed'), 'true')
  assert.equal(await role('button', 'Long term', objective()).getAttribute('aria-pressed'), 'true')
  assert.equal(await role('combobox', 'Plan for').count(), 0)
  assert.equal(await discardInput.inputValue(), '1')
  await p.goForward()
  await ready()
  await strategy()
  assert.equal(await role('combobox', 'Sapphire Crystal source').inputValue(), 'parts')
  assert.equal(await locks.locator('[aria-label="Ruby Crystal"]').getAttribute('aria-checked'), 'true')
  assert.equal(await sideButton('Sell', 'Order').getAttribute('aria-pressed'), 'true')
  assert.equal(await role('button', 'Next action', objective()).getAttribute('aria-pressed'), 'true')
  assert.equal(await discardInput.inputValue(), '0.25')
  await pick('Long term', objective())
  assert.equal(await role('combobox', 'Plan for').inputValue(), '8')
  await edit('Discard short intervals', 1)
  await select('Plan for', '0')
  await ready()
  await button('Breakdown').click()
  assert.match(await $('dialog').innerText(), /Long-run net coins per attempt/)
  await close()
  await select('Plan for', '32')
  await trade('Sell', 'Instant')
  await modifiers()
  await button('Reset modifiers').click()
  await ready()
  assert.equal(await $('.held-count').innerText(), '0/2')
  await strategy()
  assert.equal(await role('combobox', 'Sapphire Crystal source').inputValue(), 'parts')
  step('Nucleus extra rolls, crystal costs and history navigation')

  await open('catacombs')
  await edit('Stored XP', 10000)
  await expandMarket()
  const wither = marketRow('SHARD_WITHER')
  assert.match(await wither.locator('.col-chance').innerText(), /%/)
  assert.equal(await wither.locator('.col-need').innerText(), '—')
  await strategy()
  assert.equal(await role('combobox', 'Meter target').locator('option[value="SHARD_WITHER"]').count(), 0)
  assert.equal(await $('.floor-row button').count(), 7)
  assert.equal(await button('F7').getAttribute('aria-pressed'), 'true')
  const chestKey = role('switch', 'Dungeon Chest Key', $('.strategy-panel'))
  const kismet = $('#meter .kismet-advice')
  const checkKismetLabels = async (zh = false) => {
    const reroll = (await kismet.getAttribute('data-reroll')) === 'true'
    const use = zh ? '低于门槛才用 Kismet' : 'Kismet below cutoff'
    const skip = zh ? '不用 Kismet' : 'No Kismet'
    const current = reroll ? use : skip
    const checkNotes = async (selector) => {
      const notes = await $(selector + ' .kismet-note').evaluateAll((nodes) =>
        nodes.map((el) => ({
          label: el.textContent.trim(),
          reroll: el.classList.contains('reroll'),
          title: el.title,
        })),
      )
      assert.equal(notes.length, await $(selector).count())
      for (const note of notes) {
        assert.equal(note.label, note.reroll ? use : skip)
        assert.doesNotMatch(note.title, /target misses|未出目标|没出目标/i)
      }
    }
    await checkNotes('.switch-point')
    assert.equal(await $('.switch-point[aria-pressed=true] .kismet-note').innerText(), current)
    assert.equal(await $('.readout .kismet-note.reroll').count(), Number(reroll))
    assert.doesNotMatch(
      await $('#meter').innerText(),
      /only reroll a miss|keep the first roll if the target appears|首抽出现目标就保留|没出目标时才/i,
    )
    await button(zh ? '全部 XP 区间' : 'All XP ranges').click()
    await $('.band.active').waitFor()
    await checkNotes('.band')
    assert.equal(await $('.band.active .kismet-note').innerText(), current)
    assert.equal(await $('.band.active .kismet-cutoffs').count(), Number(reroll))
    await close()
  }
  const checkKismetBreakdown = async () => {
    const reroll = (await kismet.getAttribute('data-reroll')) === 'true'
    const threshold = $('dialog .stat').filter({ hasText: 'Reroll below this net profit' })
    const conditions = kismet.locator('.kismet-conditions')
    const split = (await conditions.count()) > 0
    assert.equal(await threshold.count(), Number(reroll && !split))
    const chance = $('dialog .stat').filter({ hasText: 'Reroll chance' }).locator('strong')
    assert.doesNotMatch(await kismet.innerText(), /XP adjustment/i)
    assert.doesNotMatch(await $('dialog').innerText(), /XP adjustment for buying/i)
    if (reroll) {
      if (split) {
        assert.equal(await $('dialog .kismet-conditions').innerText(), await conditions.innerText())
      } else {
        assert.equal(
          await threshold.locator('.money').getAttribute('title'),
          await kismet.locator('.kismet-rule strong .money').getAttribute('title'),
        )
      }
      assert.equal(
        await kismet.locator('.kismet-result small').innerText(),
        'Reroll chance ' + (await chance.innerText()),
      )
      assert.doesNotMatch(await $('dialog').innerText(), /is missing and the first offer|only reroll a miss/i)
    } else assert.equal(await chance.innerText(), '0%')
  }
  assert.equal(await chestKey.getAttribute('aria-checked'), 'true')
  assert.equal(await role('switch', 'Kismet Feather').count(), 0)
  await advanced()
  assert.equal(await role('switch', 'Dungeon Chest Key', $('dialog')).count(), 0)
  assert.equal(await role('switch', 'Kismet Feather', $('dialog')).count(), 0)
  assert.equal(await role('switch', 'Spend meter on claim', $('dialog')).count(), 0)
  await close()
  await pick('M · Master')
  await strategy()
  assert.equal(await chestKey.getAttribute('aria-checked'), 'true')
  assert.equal(await $('.floor-row button').count(), 7)
  assert.equal(await button('M7').getAttribute('aria-pressed'), 'true')
  assert.equal(await button('F7').count(), 0)
  await p.goto(root + 'catacombs/?floor=M4')
  await ready()
  await checkRoute('catacombs/')
  assert.equal(await button('M4').getAttribute('aria-pressed'), 'true')
  assert.equal(await $('.offer').count(), 10)
  // Keep the single-roll reference odds independent of this snapshot's feather price.
  await search('KISMET_FEATHER')
  await edit('Kismet Feather · Buy', '1B')
  await search('')
  assert.equal(await kismet.getAttribute('data-reroll'), 'false')
  await expandMarket()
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
  await strategy()
  await edit('Strategy switch cost', 0)
  assert.equal(await role('combobox', 'Meter target').inputValue(), 'SPIRIT_MASK')
  assert.equal(await meter.getAttribute('max'), '87900')
  await meter.press('Home')
  await ready()
  await meter.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const rail = await $('.axis-overlay').boundingBox()
  const y = rail.y + rail.height / 2
  await p.mouse.move(rail.x, y)
  await p.mouse.down()
  await p.mouse.move(rail.x + rail.width / 2, y, { steps: 10 })
  await p.mouse.up()
  await ready()
  const dragged = Number(await meter.inputValue())
  assert.ok(Math.abs(dragged - 43950) <= (2 * 87900) / rail.width)
  assert.equal(await xp(), dragged.toLocaleString('en-US'))
  assert.equal(await $('.preview-badge,.preview-strip').count(), 0)
  assert.match(await mask.locator('.col-hit').innerText(), /1.05%/)
  await meter.press('ArrowRight')
  await ready()
  assert.equal(await xp(), (dragged + 1).toLocaleString('en-US'))
  await $('.switch-point').last().click()
  await ready()
  assert.equal(await xp(), '87,900')
  assert.equal(await meter.inputValue(), '87900')
  assert.equal(await $('.progress-value[role=progressbar]').getAttribute('aria-valuenow'), '100')
  await p.reload()
  await ready()
  assert.equal(await xp(), '87,900')
  await button('Zoom here').click()
  const start = Number(await meter.getAttribute('min'))
  assert.ok(start > 0)
  await meter.press('Home')
  await ready()
  assert.equal(Number(await meter.inputValue()), start)
  assert.equal(await meter.getAttribute('min'), String(start))
  await button('Full range').click()
  await advanced()
  await edit('RNG Juice to use', 1)
  await close()
  assert.equal(await meter.getAttribute('min'), '1200')
  await meter.press('Home')
  await ready()
  assert.equal(await xp(), '0')
  assert.equal(await meter.inputValue(), '1200')
  await meter.press('End')
  await ready()
  assert.equal(await xp(), '86,700')
  assert.equal(await $('.progress-value[role=progressbar]').getAttribute('aria-valuenow'), '100')
  await advanced()
  await edit('RNG Juice to use', 0)
  await close()
  await meter.press('End')
  await ready()
  step('One XP slider saves drags and keyboard changes, respects zoom, and counts item XP once')
  await expandMarket()
  assert.equal(await mask.locator('.col-chance').innerText(), firstRate)
  assert.equal(await mask.locator('.col-hit').innerText(), '100%')
  assert.match(await $('.current-choice p').innerText(), /Guaranteed to appear/)
  assert.match(
    await $('.current-choice .choice-chance').getAttribute('title'),
    /either roll.*skip the purchase/,
  )
  await button('Breakdown').click()
  assert.match(await $('dialog').innerText(), /first appearance of the selected item spends meter XP/)
  await $('.group:has(.loot-list) summary').click()
  assert.equal(await $('.loot-list button').filter({ hasText: 'Wither Essence' }).count(), 1)
  assert.equal(
    await $('.loot-list button').filter({ hasText: 'Spirit Mask' }).locator('.loot-rate').innerText(),
    firstRate,
  )
  await close()
  // Compare the same pinned item in both objective modes at the bundled feather price.
  await edit('Stored XP', 43950)
  await search('KISMET_FEATHER')
  await button('Restore price · Kismet Feather · Buy').click()
  await ready()
  await strategy()
  assert.equal(await kismet.getAttribute('data-reroll'), 'false')
  await pick('Next action', objective())
  assert.match(await $('.current-choice h2').innerText(), /Spirit Mask/)
  assert.doesNotMatch(await $('.current-choice .choice-chance').getAttribute('title'), /first roll misses/i)
  assert.equal(await kismet.getAttribute('data-reroll'), 'true')
  await checkKismetLabels()
  await edit('Discard short intervals', 60)
  assert.deepEqual(await switchStarts(), [0, 87900])
  assert.equal(await activeCard.getAttribute('data-start'), '0')
  assert.equal(await $('.readout .kismet-note').innerText(), 'Kismet below cutoff')
  assert.equal(await kismet.getAttribute('data-reroll'), 'true')
  await edit('Stored XP', 0)
  assert.equal(await simplified.isVisible(), true)
  assert.equal(await kismet.getAttribute('data-reroll'), 'false')
  await edit('Stored XP', 43950)
  await edit('Discard short intervals', 1)
  await button('Breakdown').click()
  await checkKismetBreakdown()
  await close()
  await lang(true)
  await checkRoute('zh-CN/catacombs/')
  assert.equal(new URL(p.url()).searchParams.get('floor'), 'M4')
  assert.equal(await costHint.innerText(), '中途每切换一次策略，最终利润扣减0%')
  assert.equal(await discardHint.innerText(), '在图表中合并不足879 XP的区间')
  assert.match(await $('.current-choice .choice-chance').getAttribute('title'), /只扣一次 XP/)
  assert.doesNotMatch(await kismet.innerText(), /XP 价值调整/)
  await checkKismetLabels(true)
  await lang(false)
  await checkRoute('catacombs/')
  assert.equal(new URL(p.url()).searchParams.get('floor'), 'M4')
  await strategy()
  await pick('Long term', objective())
  await search('KISMET_FEATHER')
  await edit('Kismet Feather · Buy', '1B')
  await search('')
  step('The same M4 target uses the profit cutoff in the chart, every XP range and the breakdown')
  await select('Meter target', '')
  await edit('Stored XP', 0)
  await pick('M6')
  assert.equal(new URL(p.url()).searchParams.get('floor'), 'M6')
  await expandMarket()
  const gk = marketRow('ENCHANTMENT_GIANT_KILLER_7')
  assert.match(await gk.locator('.col-item').innerText(), /unverified/i)
  await strategy()
  await select('Meter target', 'ENCHANTMENT_GIANT_KILLER_7')
  assert.match(await $('.strategy-fields').innerText(), /Simulation only/)
  await select('Meter target', '')
  assert.equal(await gk.locator('.col-hit').innerText(), '—')
  step('M4 Spirit Mask selection, 87,900 cap, item probabilities, F7 exclusion and opt-in M6 simulation')
  await modifiers()
  await pick('All off')
  await edit('Stored XP', 6770)
  assert.equal(await meter.getAttribute('max'), '6908')
  assert.equal(await $('.ticks .reference').innerText(), '100%')
  assert.equal(await $('.target-note').innerText(), 'Meter scale')
  assert.match(await activeCard.innerText(), /Fourth Master Star/)
  assert.equal(await $('.switch-position b').last().innerText(), '102.04%')
  await layout()
  await button('Next interval').click()
  await ready()
  assert.equal(await xp(), '6,908')
  assert.match(await activeCard.innerText(), /Guaranteed Recombobulator 3000/)
  assert.match(await meter.getAttribute('aria-valuetext'), /102.04%/)
  await button('All XP ranges').click()
  assert.match(await $('.band.active').innerText(), /102.04%/)
  await close()
  await meter.press('ArrowLeft')
  await ready()
  assert.match(await $('.current-choice h2').innerText(), /Fourth Master Star/)
  await meter.press('End')
  await ready()
  assert.match(await $('.current-choice h2').innerText(), /Recombobulator 3000/)
  await edit('Stored XP', 7070)
  assert.equal(await activeCard.count(), 0)
  assert.match(await $('.readout').innerText(), /Beyond chart.*7,070/)
  await button('All XP ranges').click()
  assert.equal(await $('.band.active').count(), 0)
  assert.match(await $('dialog .profit-advice').innerText(), /7,070 XP.*Recombobulator 3000/)
  await close()
  await edit('Stored XP', 0)
  step('M6 extends past 100%, with an independent reference mark and live advice beyond the chart')
  await pick('M3')
  // The reference M3 profile compares one chest with no reroll.
  await strategy()
  assert.equal(await switchCostInput.inputValue(), '1')
  assert.equal(await chestKey.getAttribute('aria-checked'), 'true')
  await chestKey.click()
  await ready()
  assert.equal(await chestKey.getAttribute('aria-checked'), 'false')
  await edit('Stored XP', 1)
  await expandMarket()
  assert.match(await $('.current-choice h2').innerText(), /First Master Star/)
  assert.match(await $('.offer.current-target .col-item').innerText(), /First Master Star/)
  const costAwareStarts = await switchStarts()
  await button('All XP ranges').click()
  assert.match(await $('dialog').innerText(), /1 paid switch\. The 1% deduction/)
  await close()
  await button('Breakdown').click()
  assert.match(await $('dialog').innerText(), /At 1% per switch/)
  await close()
  await edit('Strategy switch cost', 0)
  assert.equal(await xp(), '1')
  assert.ok((await switchStarts()).length > costAwareStarts.length)
  assert.match(await $('.current-choice').textContent(), /Recombobulator 3000/)
  assert.match(await $('.offer.current-target .col-item').innerText(), /Recombobulator 3000/)
  assert.match(await $('.offer.meter-goal .col-item').innerText(), /First Master Star/)
  await $('.board-guide summary').click()
  assert.equal(await $('#price-hint').isVisible(), true)
  await $('.board-guide summary').click()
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
  await strategy()
  await edit('Discard short intervals', 0)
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
  const resetCard = $('.switch-point.target + .switch-point.save').first()
  assert.match(await resetCard.innerText(), /Clear RNG target · Save XP/)
  assert.match(await resetCard.getAttribute('aria-label'), /Clear RNG target · Save XP/)
  await button('All XP ranges').click()
  assert.equal(await $('.band-percent').count(), await $('.switch-point').count())
  assert.equal(await $('.band .kismet-note').count(), await $('.band').count())
  const resetBand = $('.band.target + .band.save').first()
  assert.match(await resetBand.innerText(), /Clear RNG target · Save XP/)
  await resetBand.click()
  await ready()
  assert.match(await $('.current-choice').innerText(), /Clear your RNG Meter target to save XP/)
  assert.match(await meter.getAttribute('aria-valuetext'), /Clear RNG target · Save XP/)
  await lang(true)
  assert.match(await $('.interval-action').innerText(), /重置 RNG 选择，保留 XP/)
  await lang(false)
  await edit('Stored XP', 0)
  await edit('Discard short intervals', 1)
  await trade('Buy', 'Order')
  await pick('M7')
  await strategy()
  assert.equal(await sideButton('Buy', 'Order').getAttribute('aria-pressed'), 'true')
  assert.equal(await chestKey.getAttribute('aria-checked'), 'true')
  await pick('M3')
  await strategy()
  assert.equal(await switchCostInput.inputValue(), '0')
  assert.equal(await sideButton('Buy', 'Order').getAttribute('aria-pressed'), 'true')
  assert.equal(await chestKey.getAttribute('aria-checked'), 'false')
  await trade('Buy', 'Instant')
  await pick('M7')
  await p.setViewportSize(previousSize)
  assert.equal(await xp(), '0')
  await edit('Stored XP', 15000)
  await edit('Run score', 250)
  assert.match(await $('#meter').innerText(), /rank S/)
  await edit('Run score', 300)
  await modifiers()
  await select('Boss Luck', '10')
  await strategy()
  await edit('Strategy switch cost', 0)
  assert.equal(await chestKey.getAttribute('aria-checked'), 'true')
  await search('KISMET_FEATHER')
  const checkKismet = async (reroll) => {
    assert.equal(await kismet.getAttribute('data-reroll'), String(reroll))
    assert.match(await kismet.innerText(), /Kismet Feather/)
    assert.match(await kismet.innerText(), reroll ? /Reroll/i : /Skip/i)
    await checkKismetLabels()
    if (reroll) assert.ok(await $('.phase.reroll').count())
    const total = await $('.run-summary .money').getAttribute('title')
    await button('Breakdown').click()
    assert.match(await $('dialog').innerText(), /Bedrock Chest/)
    await checkKismetBreakdown()
    const equation = $('.earnings-equation .money')
    assert.equal(await equation.last().getAttribute('title'), total)
    await $('.earnings-list summary').click()
    const expense = $('.earnings-list .inline-link').filter({ hasText: /Kismet Feather ×/ })
    assert.equal(await expense.count(), reroll ? 1 : 0)
    assert.equal(
      await $('.earnings-list .money').last().getAttribute('title'),
      await equation.first().getAttribute('title'),
    )
    const ledger = await $('.earnings-list .stat .money').evaluateAll((lines) =>
      lines.map((line) => Number(line.title.replaceAll(',', ''))),
    )
    const cash = ledger.pop()
    // Amounts in titles are rounded to cents. A repeated feather charge would break the sum.
    assert.ok(Math.abs(ledger.reduce((sum, n) => sum + n, 0) - cash) <= 0.02, JSON.stringify(ledger))
    if (reroll) {
      const spend = $('dialog .stat').filter({ hasText: 'Average feather cost per run' }).locator('.money')
      const fee = Number(await spend.getAttribute('title'))
      assert.ok(fee > 0 && fee <= 1)
      assert.equal(ledger.at(-1), -fee)
    }
    await close()
    return Number(total.replaceAll(',', ''))
  }
  assert.equal(await role('textbox', 'Kismet Feather · Buy').inputValue(), '1B')
  const skipProfit = await checkKismet(false)
  await edit('Kismet Feather · Buy', 1)
  const rerollProfit = await checkKismet(true)
  assert.ok(rerollProfit > skipProfit)
  await meter.press('End')
  await ready()
  // The guarantee determines the drop. The first chest's profit still determines the reroll.
  assert.equal(await $('.progress-value[role=progressbar]').getAttribute('aria-valuenow'), '100')
  await checkKismetLabels()
  await button('Breakdown').click()
  await checkKismetBreakdown()
  await close()
  await edit('Stored XP', 15000)
  await button('Restore price · Kismet Feather · Buy').click()
  await ready()
  await search('')
  await pick('F · Normal')
  assert.equal(await xp(), '10,000')
  step(
    'Per-floor XP and Dungeon Chest Key, invalid rank, and M7 reroll advice, costs and profit after repricing',
  )
  await open('slayer')
  assert.equal(await role('tab', 'Modifiers').getAttribute('aria-selected'), 'true')
  await select('Pathfinder', 'on')
  await select('Slashed Pricing', 'off')
  for (const preset of ['All on', 'All off']) {
    await pick(preset)
    assert.equal(await role('combobox', 'Pathfinder').inputValue(), 'on')
    assert.equal(await role('combobox', 'Slashed Pricing').inputValue(), 'off')
    assert.equal(await role('combobox', 'Slayer XP Buff').inputValue(), 'auto')
  }
  await select('Slayer XP Buff', 'on')
  await button('Undo').click()
  await ready()
  assert.equal(await role('combobox', 'Slayer XP Buff').inputValue(), 'on')
  await button('Reset modifiers').click()
  await ready()
  assert.equal(await role('combobox', 'Slayer XP Buff').inputValue(), 'auto')
  step('Modifier presets leave mayor settings intact and Undo preserves a later manual change')
  const quest = role('combobox', 'Quest discount', $('.mod-panel'))
  const discount = await quest.inputValue()
  await select('Quest discount', '4')
  assert.equal(await quest.inputValue(), '4')
  await advanced()
  assert.doesNotMatch(await $('dialog').innerText(), /Quest costs/)
  assert.equal(await $('dialog [aria-label="Quest discount"]').count(), 0)
  const overflow = role('switch', 'Keep boosted copies at full meter', $('dialog'))
  assert.equal(await overflow.getAttribute('aria-checked'), 'false')
  await overflow.click()
  assert.equal(await overflow.getAttribute('aria-checked'), 'true')
  await overflow.click()
  await close()
  await modifiers()
  await select('Quest discount', discount)
  step('Slayer quest fees are adjustable in Modifiers only')
  // At 100% of Scythe Blade, Warden Heart still beats claiming it.
  // Keep the 100% reference inside the band, then show the actual switch.
  await strategy()
  await edit('Strategy switch cost', 0)
  assert.equal(await $('.switch-point').count(), 3)
  assert.ok(Number(await meter.getAttribute('max')) > 250000)
  await edit('Stored XP', 250000)
  assert.equal(await xp(), '250,000')
  assert.match(await $('.current-choice h2').innerText(), /Warden Heart/)
  assert.match(await $('.readout').innerText(), /Warden Heart/)
  await meter.press('End')
  await ready()
  assert.match(await $('.readout').innerText(), /Claim Scythe Blade/)
  await meter.click()
  await ready()
  await button('Zoom here').click()
  assert.ok(Number(await meter.getAttribute('min')) > 0)
  await button('Full range').click()
  const switchXP = Number(await firstChange.getAttribute('data-start'))
  await firstChange.click()
  await ready()
  assert.equal(await xp(), switchXP.toLocaleString('en-US'))
  assert.equal(Number(await meter.inputValue()), switchXP)
  await edit('Stored XP', '88,880')
  await pick('Voidgloom Seraph', $('.type-panel'))
  assert.equal(await xp(), '0')
  await button('Tier III').click()
  await ready()
  await modifiers()
  await edit('Magic Find', 250)
  await ready()
  assert.match(await $('.activity-note').innerText(), /2[59]0 Magic Find/)
  await edit('Stored XP', 263)
  await trade('Buy', 'Order')
  await strategy()
  await select('Plan for', '8')
  await pick('Tier IV')
  assert.equal(await xp(), '263')
  await strategy()
  assert.equal(await sideButton('Buy', 'Order').getAttribute('aria-pressed'), 'true')
  assert.equal(await role('combobox', 'Plan for').inputValue(), '32')
  await pick('Tier III')
  await strategy()
  assert.equal(await role('combobox', 'Plan for').inputValue(), '8')
  assert.equal(await sideButton('Buy', 'Order').getAttribute('aria-pressed'), 'true')
  await pick('Revenant Horror', $('.type-panel'))
  assert.equal(await sideButton('Buy', 'Order').getAttribute('aria-pressed'), 'true')
  await trade('Buy', 'Instant')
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
  await modifiers()
  const boost = 'Other skill XP boosts'
  assert.equal(await role('textbox', boost).inputValue(), '0')
  assert.match(await $('.mod-panel').innerText(), /event that boosts all XP/)
  assert.equal(await $('.experiment-xp').count(), 0)
  assert.equal(await $('.xp-stat strong').innerText(), '+400')
  await edit('Enchanting Wisdom', 20)
  assert.equal(await $('.xp-stat strong').innerText(), '+480')
  await edit('Pity level', 10)
  assert.equal(await $('.xp-stat strong').innerText(), '+528')
  await edit(boost, 30)
  assert.equal(await $('.xp-stat strong').innerText(), '+686.4')
  await button('View loot details').click()
  assert.doesNotMatch(await $('dialog').innerText(), /Enchanting skill XP|Base Superpairs XP/)
  assert.equal(
    await $('dialog .stat').filter({ hasText: 'New RNG Meter XP' }).locator('strong').innerText(),
    '+686.4 XP',
  )
  await close()
  await edit(boost, 0)
  assert.equal(await $('.xp-stat strong').innerText(), '+528')
  await edit('Pity level', 0)
  await edit('Enchanting Wisdom', 0)
  step('Superpairs defaults to zero extra XP, with an editable event boost and no duplicate XP breakdown')
  await expandMarket()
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
  await pick('Supreme', $('.type-panel'))
  assert.match(await $('#meter .warning').innerText(), /Ultra-rare odds are unknown/)
  await advanced()
  await $('dialog summary span')
    .filter({ hasText: /^Reward rates$/ })
    .click()
  await role('switch', 'Assume a 0% pool rate', $('dialog')).click()
  await close()
  await ready()
  assert.equal(await $('#meter .warning').count(), 0)
  await pick('Beginner', $('.type-panel'))
  const n = await $('.board-filter button').nth(1).innerText()
  await pick('Metaphysical', $('.type-panel'))
  await pick('1 · 150 Bits')
  await trade('Sell', 'Order')
  await pick('Beginner', $('.type-panel'))
  await strategy()
  assert.equal(await sideButton('Sell', 'Order').getAttribute('aria-pressed'), 'true')
  assert.equal(await button('Free run').getAttribute('aria-pressed'), 'true')
  await pick('Metaphysical', $('.type-panel'))
  assert.equal(await button('1 · 150 Bits').getAttribute('aria-pressed'), 'true')
  await strategy()
  assert.equal(await sideButton('Sell', 'Order').getAttribute('aria-pressed'), 'true')
  await trade('Sell', 'Instant')
  await pick('Free run')
  assert.notEqual(await $('.board-filter button').nth(1).innerText(), n)
  await advanced()
  await $('dialog summary span')
    .filter({ hasText: /^Reward rates$/ })
    .click()
  assert.equal(await role('textbox', 'Metaphysical rare pool').isVisible(), true)
  assert.equal(await $('dialog [aria-label="Ananke Feathers"]').count(), 0)
  await close()
  await strategy()
  await edit('Strategy switch cost', 0)
  await pick('Next action', objective())
  await select('Meter target', 'ENCHANTMENT_FIRST_STRIKE_5')
  const ananke = $('#meter .ananke-advice')
  const checkAnanke = async (stored, count, chart = count) => {
    const bank = stored.toLocaleString('en-US')
    const label = count ? 'Ananke × ' + count : 'No Ananke'
    assert.equal(await ananke.getAttribute('data-count'), String(count))
    assert.equal(await xp(), bank)
    assert.equal(await meter.inputValue(), String(stored))
    assert.equal(await $('.progress-value').getAttribute('aria-valuetext'), bank + ' / 500,000 XP')
    assert.equal(await $('.switch-point .ananke-note').count(), await $('.switch-point').count())
    assert.equal(
      await $('.switch-point[aria-pressed=true] .ananke-note').innerText(),
      chart ? 'Ananke × ' + chart : 'No Ananke',
    )
    assert.equal(await $('.readout .ananke-note').innerText(), label)
  }
  await trade('Buy', 'Order')
  await trade('Sell', 'Order')
  await edit('Stored XP', 0)
  await search('ANANKE_FEATHER')
  await edit('Ananke Feather · Buy', '30M')
  await search('ENCHANTMENT_FIRST_STRIKE_5')
  await edit('First Strike V · Net sell', '110M')
  const paybackLabel = 'Allow Ananke payback on later boards'
  const crossBoard = role('switch', paybackLabel, $('.strategy-panel'))
  assert.equal(await crossBoard.count(), 0)
  await pick('Long term', objective())
  assert.equal(await crossBoard.getAttribute('aria-checked'), 'true')
  await checkAnanke(0, 4)
  assert.match(await ananke.locator('.feather-result .money').getAttribute('title'), /^-10,031,428/)
  await advanced()
  assert.equal(await role('switch', paybackLabel, $('dialog')).count(), 0)
  await close()
  await crossBoard.click()
  await ready()
  await checkAnanke(0, 0)
  assert.match(await ananke.innerText(), /would not improve/)
  await modifiers()
  await edit('Pity level', 3)
  await strategy()
  await edit('Discard short intervals', 0)
  assert.deepEqual(await switchStarts(), [0, 37228, 50000, 200000, 350000, 500000])
  await edit('Discard short intervals', 1)
  await modifiers()
  await edit('Pity level', 0)
  await strategy()
  await edit('Stored XP', 50000)
  await checkAnanke(50000, 3)
  await edit('Stored XP', 0)
  await p.reload()
  await ready()
  await strategy()
  assert.equal(await crossBoard.getAttribute('aria-checked'), 'false')
  await checkAnanke(0, 0)
  await crossBoard.click()
  await ready()
  await checkAnanke(0, 4)
  await pick('Next action', objective())
  await checkAnanke(0, 0)
  await expandMarket()
  await search('ENCHANTMENT_FIRST_STRIKE_5')
  await button('Restore price · First Strike V · Net sell').click()
  await ready()
  await search('ANANKE_FEATHER')
  await button('Restore price · Ananke Feather · Buy').click()
  await ready()
  await search('')
  await trade('Buy', 'Instant')
  await trade('Sell', 'Instant')
  step('Ananke payback in Strategy settings defaults on, persists when off and only affects Long term')
  await edit('Stored XP', 199999)
  await checkAnanke(199999, 0)
  await meter.press('ArrowRight')
  await ready()
  await checkAnanke(200000, 2)
  assert.equal(await $('.phase.ananke[data-start="200000"]').getAttribute('data-feathers'), '2')
  await button('All XP ranges').click()
  await $('.band.active').waitFor()
  assert.equal(await $('.band .ananke-note').count(), await $('.band').count())
  assert.equal(await $('.band.active .ananke-note').innerText(), 'Ananke × 2')
  assert.match(await $('.band.active').innerText(), /200,000/)
  await close()
  const anankeProfit = await $('.run-summary .money').getAttribute('title')
  await edit('Discard short intervals', 30)
  assert.deepEqual(await switchStarts(), [0, 200000, 350000, 500000])
  await edit('Discard short intervals', 30.01)
  assert.deepEqual(await switchStarts(), [0, 500000])
  assert.equal(await activeCard.getAttribute('data-start'), '0')
  assert.equal(await simplified.isVisible(), true)
  await checkAnanke(200000, 2, 0)
  assert.equal(await $('.run-summary .money').getAttribute('title'), anankeProfit)
  await button('Breakdown').click()
  await $('.earnings-list summary').click()
  assert.equal(await $('.earnings-list .stat').filter({ hasText: 'Ananke Feather' }).count(), 1)
  await close()
  await edit('Discard short intervals', 1)
  await checkAnanke(200000, 2)
  assert.equal(await $('.run-summary .money').getAttribute('title'), anankeProfit)
  const checkProfitIncrease = async (amount) => {
    const total = await $('.run-summary .money').getAttribute('title')
    const increase = Number(total.replaceAll(',', '')) - Number(anankeProfit.replaceAll(',', ''))
    assert.ok(Math.abs(increase - amount) < 0.01)
  }
  await button('View loot details').click()
  assert.match(await $('dialog').innerText(), /Ananke Feather/)
  assert.match(await $('dialog').innerText(), /150,000 XP/)
  assert.equal(await $('.earnings-equation .money').last().getAttribute('title'), anankeProfit)
  await $('.earnings-list summary').click()
  const featherCost = $('.earnings-list .stat').filter({ hasText: 'Ananke Feather' })
  assert.equal(await featherCost.count(), 1)
  assert.match(await featherCost.innerText(), /Ananke Feather × 2/)
  assert.equal(await featherCost.locator('.money').getAttribute('title'), '-65,800,000')
  assert.equal(await $('.earnings-list .money').last().getAttribute('title'), anankeProfit)
  await close()
  await search('ANANKE_FEATHER')
  const featherPrice = role('textbox', 'Ananke Feather · Buy')
  assert.equal(await featherPrice.inputValue(), '32.9M')
  await edit('Ananke Feather · Buy', '1B')
  await checkAnanke(200000, 0)
  assert.notEqual(await $('.run-summary .money').getAttribute('title'), anankeProfit)
  await button('Restore price · Ananke Feather · Buy').click()
  await ready()
  await checkAnanke(200000, 2)
  assert.equal(await $('.run-summary .money').getAttribute('title'), anankeProfit)
  await p.reload()
  await ready()
  await checkAnanke(200000, 2)
  await $('.switch-point[data-start="350000"]').click()
  await ready()
  await checkAnanke(350000, 1)
  await checkProfitIncrease(32_900_000)
  await meter.press('End')
  await ready()
  await checkAnanke(500000, 0)
  await checkProfitIncrease(65_800_000)
  await strategy()
  await edit('Stored XP', 0)
  await select('Meter target', '')
  await pick('Long term', objective())
  step('Superpairs stakes and automatic Ananke advice, stored XP, purchase cost and price changes')
  for (const size of [320, 390, 540, 768, 820, 1024, 1366, 1536, 1920]) {
    await p.setViewportSize({
      width: size,
      height: size < 540 ? 760 : size === 1366 ? 768 : size === 1920 ? 1080 : 900,
    })
    console.log('Checking ' + size + ' CSS pixels')
    for (const slug of activities) {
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
      const mode = await $('#meter').evaluate((el) => getComputedStyle(el).getPropertyValue('--accent').trim())
      if (slug === 'catacombs') assert.equal(mode, '#ffd35f')
      if (slug === 'experimentation') assert.equal(mode, '#c19aff')
      assert.equal(await $('#meter .axis-overlay .xp-slider').count(), 1)
      assert.equal(await $('#meter .xp-input input').count(), 1)
      assert.equal(await $('.tab[aria-current=page]').getAttribute('href'), prefix + slug + '/')
      await layout()
      if (size <= 390) {
        await select('Sort by', 'chance')
        assert.equal(await $('thead .col-chance').getAttribute('aria-sort'), 'descending')
        if (slug === 'frozen-corpses') {
          await expandMarket()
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
        if (size === 390) await checkGuides(false)
        await lang(true)
        if (size === 390) await checkGuides(true)
        await checkPriceCredit('近期价格由 SkyCofl 提供')
        if (slug === 'frozen-corpses') assert.equal(await button('单次 Mineshaft 开启规划').isVisible(), true)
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
        await openSettings(true)
        const crystalCount = slug === 'frozen-corpses' ? 5 : slug === 'crystal-nucleus' ? 2 : 0
        assert.equal(await $('dialog .crystal-options').isVisible(), crystalCount > 0)
        const heldCount = $('dialog .held-count')
        const originalCount = crystalCount ? await heldCount.innerText() : ''
        await settingsTab('策略设置')
        assert.equal(
          await role('button', '近期', role('group', '物品价格')).getAttribute('aria-pressed'),
          'true',
        )
        assert.equal(await $('.price-settings .external').count(), 0)
        assert.equal(await role('textbox', '切换策略成本', $('dialog')).isVisible(), true)
        assert.equal(await role('textbox', '丢弃短区间', $('dialog')).isVisible(), true)
        assert.equal(await $('dialog .trade-side').count(), 2)
        assert.equal(await $('dialog .crystal-options').isVisible(), false)
        assert.equal(await $('dialog .sapphire-method').isVisible(), slug === 'crystal-nucleus')
        await layout()
        await advanced(true)
        await layout()
        await close()
        await close()
        await openSettings(true)
        await layout()
        await button('全部开启').click()
        await ready()
        if (crystalCount) assert.equal(await heldCount.innerText(), crystalCount + '/' + crystalCount)
        await button('全部关闭').click()
        await ready()
        if (crystalCount) assert.equal(await heldCount.innerText(), '0/' + crystalCount)
        await close()
        await openSettings(true)
        await button('撤销').click()
        await ready()
        if (crystalCount) assert.equal(await heldCount.innerText(), originalCount)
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
    if (width < 1024) await openSettings()
    await modifiers()
    assert.equal(await $('.crystal-options').isVisible(), true)
    await $('.crystal-options').scrollIntoViewIfNeeded()
    assert.ok(
      await $('.crystal-options').evaluate((el) => {
        const { top, bottom } = el.getBoundingClientRect()
        return (
          top >= 0 &&
          bottom <= innerHeight &&
          [...el.children].every((chip) => {
            const rect = chip.getBoundingClientRect()
            return (
              document
                .elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
                ?.closest('.crystal-chip') === chip
            )
          })
        )
      }),
    )
    await role('checkbox', 'Onyx Crystal').click()
    await ready()
    assert.equal(await $('.crystal-options').isVisible(), true)
    await role('checkbox', 'Onyx Crystal').click()
    await ready()
    if (width < 1024) {
      assert.equal(await $('dialog[open]').count(), 1)
      await close()
    }
  }
  step('Held Crystal choices remain fully visible on short phone and desktop screens')
  await p.setViewportSize({ width: 980, height: 1280 })
  await open('catacombs')
  await openSettings()
  const sheetHeight = async () => (await $('dialog').boundingBox()).height
  const expandedHeight = await sheetHeight()
  assert.ok(expandedHeight > 0.9 * 1280 && expandedHeight < 1280)
  await strategy()
  assert.ok((await sheetHeight()) < expandedHeight)
  await modifiers()
  assert.equal(await sheetHeight(), expandedHeight)
  await close()
  step('The tablet settings dialog grows to the viewport limit and shrinks with the active tab')
  await p.setViewportSize({ width: 1150, height: 850 })
  assert.deepEqual(stats, { bazaar: 0, auctions: 0, mayor: 0, recent: 0 })
  await p.evaluate(() => sessionStorage.setItem('connected', 'true'))
  await p.clock.install({ time: new Date() })
  await open('frozen-corpses')
  // Live scans can finish while the median request is still in flight.
  await $('.refresh:not(:disabled)').waitFor()
  assert.deepEqual(stats, { bazaar: 1, auctions: 2, mayor: 1, recent: 1 })
  const marketStatus = () =>
    $('.market-link').evaluate((link) => ({
      label: link.getAttribute('aria-label'),
      title: link.title,
      text: link.textContent,
    }))
  const liveStatus = await marketStatus()
  assert.equal(liveStatus.label, 'Market prices · Prices')
  assert.equal(liveStatus.title, 'Prices as of this time · go to ranking')
  firstRecent.resolve()
  const priceMode = role('group', 'Item prices')
  const checkPriceMode = async (label) => {
    assert.equal(await role('button', label, priceMode).getAttribute('aria-pressed'), 'true')
    await checkPriceCredit('Recent prices by SkyCofl')
  }
  const scrapBuy = role('textbox', 'Suspicious Scrap · Buy')
  const waitForScrap = async (value) => {
    await search('SUSPICIOUS_SCRAP')
    await p.waitForFunction((v) => document.querySelector('.offer .col-buy input')?.value === v, value)
    assert.equal(await scrapBuy.inputValue(), value)
  }
  await checkPriceMode('Recent')
  await waitForScrap('150k')
  assert.deepEqual(await marketStatus(), liveStatus)
  await pick('Live', priceMode)
  await checkPriceMode('Live')
  assert.deepEqual(await marketStatus(), liveStatus)
  step('The market timestamp, label and tooltip stay independent of median downloads and price mode')
  const liveScrap = await scrapBuy.inputValue()
  assert.ok(liveScrap)
  assert.notEqual(liveScrap, '150k')
  await p.reload()
  await ready()
  await $('.refresh:not(:disabled)').waitFor()
  await checkPriceMode('Live')
  await search('SUSPICIOUS_SCRAP')
  assert.equal(await scrapBuy.inputValue(), liveScrap)
  await role('link', 'Crystal Nucleus').click()
  await ready()
  await checkPriceMode('Live')
  await role('link', 'Frozen Corpses').click()
  await ready()
  await checkPriceMode('Live')
  await pick('Recent', priceMode)
  await checkPriceMode('Recent')
  await search('SUSPICIOUS_SCRAP')
  assert.equal(await scrapBuy.inputValue(), '150k')
  step('SkyCofl stays at the bottom right of the ranking across price modes, activities and reloads')

  await p.clock.fastForward('00:59:00')
  await p.reload()
  await ready()
  await $('.refresh:not(:disabled)').waitFor()
  await search('SUSPICIOUS_SCRAP')
  assert.equal(await scrapBuy.inputValue(), '150k')
  await button('Refresh prices').click()
  await $('.refresh:not(:disabled)').waitFor()
  await ready()
  assert.equal(await scrapBuy.inputValue(), '150k')
  const before = { ...stats }
  assert.deepEqual(before, { bazaar: 4, auctions: 8, mayor: 4, recent: 1 })
  step('Page reload and manual refresh reuse the recent prices within an hour while live feeds refresh')
  await role('link', 'Crystal Nucleus').click()
  await ready()
  await role('link', 'Frozen Corpses').click()
  await ready()
  await p.clock.fastForward('00:02:00')
  await p.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('online'))
    window.dispatchEvent(new Event('focus'))
  })
  await p.clock.fastForward(30_000)
  assert.deepEqual(stats, before)
  step('Expiry, navigation and visibility changes do not trigger background refreshes')
  await button('Refresh prices').click()
  await $('.refresh:not(:disabled)').waitFor()
  await ready()
  assert.deepEqual(stats, {
    bazaar: before.bazaar + 1,
    auctions: before.auctions + 2,
    mayor: before.mayor + 1,
    recent: 2,
  })
  await waitForScrap('160k')
  await search('shattered')
  assert.equal(await buyCell.inputValue(), '600M')
  step('Manual refresh updates expired medians, missing medians use the original live quote')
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
  await checkPriceMode('Recent')
  for (const side of ['Buy', 'Sell'])
    assert.equal(await sideButton(side, 'Order').getAttribute('aria-pressed'), 'true')
  step('Legacy trade setting migrates to both sides')
  assert.deepEqual(issues, [])
  step('No unexpected HTTP, console or page errors')
  await checkMotion(b, root)
  await checkPixels(b, root)
} finally {
  await b.close()
  server.close()
}
