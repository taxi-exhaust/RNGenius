import assert from 'node:assert/strict'

// Sample actual timelines, independent of how fast the test machine paints.
async function navigate(tab) {
  return tab.evaluate(async (el) => {
    const start = document.startViewTransition.bind(document)
    let change
    document.startViewTransition = (...args) => (change = start(...args))
    el.click()
    document.startViewTransition = start
    await change.ready
    const animations = document
      .getAnimations()
      .filter(({ effect }) => effect.pseudoElement?.startsWith('::view-transition-'))
      .map(({ animationName, effect }) => ({
        name: animationName,
        target: effect.pseudoElement.replace('::view-transition-', ''),
        frames: effect.getKeyframes().map((k) => k.clipPath),
        delay: effect.getTiming().delay,
        end: effect.getComputedTiming().endTime,
        easing: effect.getKeyframes()[0].easing,
      }))
    await change.finished
    return animations
  })
}

async function settingsMask(page, tab, from, to) {
  const panel = page.locator('.settings-panel')
  const height = (await panel.boundingBox()).height
  await panel.evaluate((el) => {
    window.wipes = []
    function record(event) {
      if (event.target !== el || event.pseudoElement !== '::after') return
      const mask = el.getAnimations({ subtree: true }).find((a) => a.transitionProperty === 'clip-path')
      window.wipes.push(mask.effect.getKeyframes().map((k) => k.clipPath))
      if (window.wipes.length === 2) el.removeEventListener('transitionrun', record)
    }
    el.addEventListener('transitionrun', record)
  })
  await page.getByRole('tab', { name: tab }).click()
  await page.waitForFunction(() => window.wipes.length === 2)
  assert.equal((await panel.boundingBox()).height, height)
  assert.deepEqual(await page.evaluate(() => window.wipes), [
    [from, 'inset(0px)'],
    ['inset(0px)', to],
  ])
  await panel.evaluate((el) =>
    Promise.all(
      el
        .getAnimations({ subtree: true })
        .filter((a) => a.transitionProperty === 'clip-path')
        .map((a) => a.finished),
    ),
  )
}

export async function checkMotion(browser, root) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 800 } })
  await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', { value: false }))
  await page.goto(root)
  await page.locator('.landscape.visible').waitFor()
  await page.evaluate(() => {
    document.addEventListener('animationstart', (event) => {
      if (event.target.matches('.landscape')) window.sceneAnimation = event.animationName
    })
    return document.fonts.ready
  })
  const tab = page.getByRole('link', { name: 'Catacombs' })
  const tile = () =>
    tab.evaluate((el) => ({
      top: el.getBoundingClientRect().top,
      color: getComputedStyle(el).backgroundColor,
    }))
  const before = await tile()
  await tab.hover()
  await tab.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  const after = await tile()
  assert.ok(after.top < before.top)
  assert.equal(after.color, before.color)

  const landing = await navigate(tab)
  await page.waitForFunction(() => window.sceneAnimation === 'scene-in')
  const intro = landing.find((a) => a.target === 'old(intro)')
  for (const name of ['options', 'recommendation', 'meter', 'settings']) {
    const paint = landing.find((a) => a.target === 'group(' + name + ')' && a.name === 'paint')
    const entry = landing.find((a) => a.target === 'new(' + name + ')')
    assert.ok(intro.end < paint.delay && paint.delay < entry.delay)
    assert.equal(entry.easing, 'ease-in-out')
    assert.equal(entry.frames[0].match(/100%/g)?.length, 1)
    assert.equal(entry.frames.at(-1), 'inset(0px)')
  }
  await page.locator('.panels[aria-busy=false]').waitFor()
  const left = 'inset(0px 100% 0px 0px)'
  const right = 'inset(0px 0px 0px 100%)'
  await settingsMask(page, 'Strategy settings', left, right)
  await settingsMask(page, 'Modifiers', right, left)

  const card = page.locator('.switch-point').nth(1)
  await card.hover()
  const [retract, fill] = await card.evaluate(async (el) => {
    el.click()
    await Promise.resolve()
    return document
      .getAnimations()
      .filter((a) => a.transitionProperty === 'transform' && a.effect.target.matches('.switch-point'))
      .map(({ effect }) => ({
        frames: effect.getKeyframes().map((k) => k.transform),
        delay: effect.getTiming().delay,
        end: effect.getComputedTiming().endTime,
      }))
      .sort((a, b) => a.delay - b.delay)
  })
  assert.match(await card.evaluate((el) => getComputedStyle(el, '::before').transformOrigin), /^0px /)
  assert.ok(retract.end < fill.delay)
  assert.deepEqual(fill.frames, ['scaleX(0)', 'scaleX(1)'])

  const switchToIce = await navigate(page.getByRole('link', { name: 'Frozen Corpses' }))
  const meter = switchToIce.find((a) => a.target === 'image-pair(meter)')
  assert.equal(meter.frames[0], 'inset(0px)')
  assert.match(meter.frames[1], /100% - [1-9][0-9.]*px/)
  assert.match(meter.frames[2], /100% - [1-9][0-9.]*px/)
  assert.equal(meter.frames[3], 'inset(0px)')
  assert.ok(switchToIce.some((a) => a.target === 'group(options)' && a.name === 'paint'))
  assert.ok(!switchToIce.some((a) => a.target.includes('market') || a.target.includes('corpses')))
  await page.close()
  console.log(
    '✓ Hover lift, scene fade, one-sided panel masks, retained headers and bidirectional settings wipes',
  )
}
