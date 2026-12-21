// Exercise the real CSS, fractional flex/grid origins, glyph outlines and artwork.
// Painting white labels on black lets us detect unintended grey edge pixels.
// Only diagnostic colours are overridden, never type sizes or layout coordinates.
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { readFile } from 'node:fs/promises'

const labels = [
  '.brand',
  '.current-choice h2',
  '.target-name',
  '.control-bar h1',
  '.progress-value>.pixel',
  '.panel-header h2',
].join(',')
const copy = [
  '.tab-label',
  '.type-chip',
  '.money',
  '.switch-point strong',
  '.progress-value>span',
  '.tick-text',
  '.note',
  '.field-name',
  '.price-cell input',
].join(',')

export async function checkPixels(browser, root) {
  const { hashes, cols, rows, side } = JSON.parse(await readFile('src/data/icons.json', 'utf8'))
  const atlas = await sharp('dist/art/items.webp').metadata()
  assert.equal(atlas.width, cols * side)
  assert.equal(atlas.height, rows * side)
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
  assert.ok(side >= 64)
  const artwork = ['items', ...modelNames, 'diamond', 'gold', 'wood', 'emerald', 'mort', 'fragment']
  for (const name of artwork) {
    assert.ok(hashes[name])
    const { data, info } = await sharp('dist/art/' + name + '.webp')
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    if (name !== 'items') assert.equal(info.height, name === 'fragment' ? 160 : name === 'mort' ? 300 : 384)
    // Render assets retain soft edges instead of being quantized to a bitmap.
    if (name !== 'fragment' && name !== 'mort')
      assert.ok(
        data.some((v, i) => i % 4 === 3 && v > 0 && v < 255),
        name,
      )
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
      await p.route('https://api.hypixel.net/**', (r) => r.abort())
      await p.addInitScript((lang) => {
        Object.defineProperty(navigator, 'onLine', { value: false })
        localStorage.setItem('rngenius.v1.global', JSON.stringify({ lang }))
        localStorage.setItem('rngenius.v1.frozen-corpses', JSON.stringify({ xp: 789123 }))
      }, lang)
      await p.goto(root + 'frozen-corpses/')
      await p.waitForSelector('.panels[aria-busy=false]')
      await p.evaluate(async () => {
        await document.fonts.ready
        await Promise.all([...document.images].map((img) => img.decode()))
      })
      const errors = await p.evaluate((copy) => {
        const issues = []
        if (!document.fonts.check('14px Inter')) issues.push('missing Inter font')
        if (![...document.fonts].some((font) => font.family === 'Grid' && font.status === 'loaded'))
          issues.push('pixel display font did not load')
        for (const el of document.querySelectorAll('.corpse,.feature,.sprite,.lane-name img')) {
          if (getComputedStyle(el).imageRendering === 'pixelated')
            issues.push('forced pixelation ' + el.className)
          if (el.classList.contains('sprite') && el.clientWidth !== el.clientHeight)
            issues.push('distorted sprite ' + el.className)
        }
        for (const el of document.querySelectorAll(copy)) {
          if (!getComputedStyle(el).fontFamily.startsWith('Inter'))
            issues.push('incorrect body font ' + el.className)
        }
        return issues
      }, copy)
      assert.deepEqual(errors, [])
      if (lang === 'zh') {
        // Check rendered glyphs, since a mixed heading uses two faces in one text node.
        const heading = await p.locator('.current-choice h2').innerText()
        assert.match(heading, /\p{Script=Han}/u)
        assert.match(heading, /Lapis/)
        const session = await p.context().newCDPSession(p)
        await session.send('DOM.enable')
        await session.send('CSS.enable')
        const { root: doc } = await session.send('DOM.getDocument')
        const { nodeId } = await session.send('DOM.querySelector', {
          nodeId: doc.nodeId,
          selector: '.current-choice h2',
        })
        const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId })
        await session.detach()
        assert.ok(
          fonts.some((f) => f.isCustomFont && f.familyName.includes('Grid') && f.glyphCount >= 5),
          JSON.stringify(fonts),
        )
        assert.ok(
          fonts.some((f) => !f.isCustomFont && f.glyphCount > 0),
          JSON.stringify(fonts),
        )
      }
      await p.addStyleTag({
        content: `
        *,*::before,*::after{color:white!important;background:#000!important;text-shadow:none!important;border-color:transparent!important;box-shadow:none!important;opacity:1!important;filter:none!important}
        img,.sprite,svg,.axis-overlay input{visibility:hidden!important}
      `,
      })
      const boxes = await p.evaluate(
        (sel) =>
          [...document.querySelectorAll(sel)]
            .filter(
              (el) =>
                getComputedStyle(el).fontFamily.startsWith('Grid') &&
                /^[\x20-\x7e]+$/.test(el.textContent.trim()),
            )
            .map((el) => {
              const { x, y, width, height } = el.getBoundingClientRect()
              return [el.textContent.slice(0, 24), x, y, width, height]
            })
            .filter(([, x, y, w, h]) => x >= 0 && y >= 0 && w > 0 && y + h < innerHeight),
        labels,
      )
      assert.ok(boxes.length >= 3, JSON.stringify(boxes))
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
    'Latin pixel heading checks at 1× and 2×, Chinese system fonts, original soft edges in',
    artwork.length,
    'foreground assets checked',
  )
}
