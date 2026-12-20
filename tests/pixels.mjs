// Exercise the real CSS, fractional flex/grid origins, glyph outlines and artwork.
// Painting white labels on black lets us detect unintended grey edge pixels.
// Only diagnostic colours are overridden, never type sizes or layout coordinates.
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { readFile } from 'node:fs/promises'

const labels = [
  '.tab-label',
  '.tab-short',
  '.brand',
  '.crisp',
  '.target-name',
  '.target-note',
  '.name-tag',
  '.type-panel h2',
  '.control-bar h1',
  '.money',
  '.progress-value>*',
  '.switch-text>*',
  '.strategy-row>span:first-child',
  '.tick-text',
  '.note',
  '.panel-header h2',
  '.type-chip>span:not(.sprite,.check-box)',
  '.interval-action',
  '.phase-label>span:last-child',
].join(',')

export async function checkPixels(browser, root) {
  const { hashes, cols, rows } = JSON.parse(await readFile('src/data/icons.json', 'utf8'))
  const atlas = await sharp('dist/art/items.webp').metadata()
  assert.equal(atlas.width, cols * 32)
  assert.equal(atlas.height, rows * 32)
  const modelNames = [
    'lapis',
    'umber',
    'tungsten',
    'vanguard',
    'table',
    'bedrock',
    'obsidian',
    'zombie',
    'spider',
    'wolf',
    'enderman',
    'vampire',
    'blaze',
  ]
  const artwork = ['items', ...modelNames, ...modelNames.slice(0, 4).map((n) => n + '-64')]
  for (const name of artwork) {
    assert.ok(hashes[name])
    const { data, info } = await sharp('dist/art/' + name + '.webp')
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    if (name !== 'items') assert.equal(info.height, name.endsWith('-64') ? 64 : 80)
    for (let i = 3; i < data.length; i += 4)
      if (data[i] !== 0 && data[i] !== 255) assert.fail(name + ' has a partially transparent pixel')
  }
  let total = 0
  for (const [width, height, dpr, lang] of [
    [1366, 768, 1, 'en'],
    [1536, 964, 2, 'zh'],
    [390, 844, 1, 'zh'],
    [390, 844, 2, 'en'],
    [1920, 1080, 1, 'en'],
  ]) {
    const p = await browser.newPage({
      deviceScaleFactor: dpr,
      viewport: { width, height },
      reducedMotion: 'reduce',
    })
    try {
      await p.route('https://**', (r) => r.abort())
      await p.addInitScript((lang) => {
        Object.defineProperty(navigator, 'onLine', { value: false })
        localStorage.setItem('rngenius.v1.global', JSON.stringify({ lang }))
        localStorage.setItem('rngenius.v1.frozen-corpses', JSON.stringify({ xp: 789123 }))
      }, lang)
      await p.goto(root)
      await p.waitForSelector('.panels[aria-busy=false]')
      await p.evaluate(async () => {
        await document.fonts.ready
        await Promise.all([...document.images].map((img) => img.decode()))
      })
      const errors = await p.evaluate(() => {
        const issues = []
        for (const el of document.querySelectorAll('.corpse,.feature,.sprite,.brand img')) {
          const { width: w, height: h } = el.getBoundingClientRect()
          if (!w || !h) continue
          if (getComputedStyle(el).imageRendering !== 'pixelated') issues.push('smoothing ' + el.className)
          if (el instanceof HTMLImageElement && (h % el.naturalHeight || w % el.naturalWidth))
            issues.push('fractional model ' + el.src)
          if (el.classList.contains('sprite') && (w !== h || w % 16))
            issues.push('atlas scaling ' + w + 'x' + h)
        }
        for (const el of document.querySelectorAll('body *:not(svg, path, option)')) {
          if (el.clientHeight && el.textContent && parseFloat(getComputedStyle(el).fontSize) % 16)
            issues.push('fractional em ' + el.className)
        }
        return issues
      })
      assert.deepEqual(errors, [])
      await p.addStyleTag({
        content: `
        *,*::before,*::after{color:white!important;background:#000!important;text-shadow:none!important;border-color:transparent!important;box-shadow:none!important;opacity:1!important;filter:none!important}
        img,.sprite,svg,.track input{visibility:hidden!important}
      `,
      })
      const boxes = await p.evaluate(
        (sel) =>
          [...document.querySelectorAll(sel)]
            .map((el) => {
              const { x, y, width, height } = el.getBoundingClientRect()
              return [el.textContent.slice(0, 24), x, y, width, height]
            })
            .filter(([, x, y, w, h]) => x >= 0 && y >= 0 && w > 0 && y + h < innerHeight),
        labels,
      )
      assert.ok(boxes.length >= 30)
      const png = await p.screenshot()
      const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      let white = 0
      for (const [txt, x, y, w, h] of boxes) {
        for (let i = Math.round(y * dpr); i < Math.round((y + h) * dpr); i++) {
          for (let j = Math.round(x * dpr); j < Math.round((x + w) * dpr); j++) {
            const c = data[(i * info.width + j) * 3]
            if (c === 255) white++
            else if (c !== 0)
              assert.fail('grey edge in ' + txt + ' at ' + width + 'px ' + dpr + 'x at ' + j + ',' + i)
          }
        }
        total++
      }
      assert.ok(white > 1000, 'expected visible text')
    } finally {
      await p.close()
    }
  }
  console.log(
    '✓',
    total,
    'visible label checks at 1× and 2×, binary alpha in',
    artwork.length,
    'foreground assets',
  )
}
