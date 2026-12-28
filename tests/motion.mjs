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

async function settingsMask(page, tab, forward) {
  const panel = page.locator('.settings-panel')
  const prices = await page.locator('.price-settings').boundingBox()
  const samples = await page.getByRole('tab', { name: tab }).evaluate(async (button) => {
    const box = button.closest('.settings-panel')
    button.click()
    await Promise.resolve()
    const slide = box.getAnimations().find((a) => a.transitionProperty === '--settings-slide')
    const resize = box.getAnimations().find((a) => a.effect.getKeyframes().some((k) => k.height))
    const slider = getComputedStyle(box.querySelector('.settings-tabs'), '::before')
    const clip = (selector) => getComputedStyle(box.querySelector(selector)).clipPath
    const frames = [0, 80, 160, 240, 320].map((time) => {
      slide.currentTime = time
      resize.currentTime = time
      return {
        height: box.getBoundingClientRect().height,
        position: new DOMMatrixReadOnly(slider.transform).m41 / parseFloat(slider.width),
        modifiers: clip('.mod-panel'),
        strategy: clip('.strategy-panel'),
      }
    })
    await Promise.all([slide.finished, resize.finished])
    return frames
  })
  assert.deepEqual(await page.locator('.price-settings').boundingBox(), prices)
  assert.equal((await panel.boundingBox()).height, samples.at(-1).height)
  if (!forward) samples.reverse()
  assert.ok(samples[0].height > samples[2].height && samples[2].height > samples.at(-1).height)
  assert.equal(samples[0].position, 0)
  assert.equal(samples.at(-1).position, 1)
  assert.equal(samples[2].modifiers, 'inset(0px 0px 0px 100%)')
  assert.equal(samples[2].strategy, 'inset(0px 100% 0px 0px)')
  for (const { position, modifiers, strategy } of samples) {
    // Each pane sweeps the entire width during half of the slider's travel.
    const left = parseFloat(modifiers.match(/([\d.]+)%/)[1])
    const right = parseFloat(strategy.match(/([\d.]+)%/)[1])
    assert.ok(Math.abs(left - Math.min(100, position * 200)) < 0.01)
    assert.ok(Math.abs(right - Math.min(100, (1 - position) * 200)) < 0.01)
  }
}

async function dropdownMask(page, selector) {
  const menu = page.locator(selector)
  const sample = () =>
    menu.evaluate(async (container) => {
      const options = container.querySelector('.display-options, .lang-options')
      container.querySelector('button').click()
      await Promise.resolve()
      const move = options.getAnimations().find((a) => a.transitionProperty === '--menu-progress')
      const frames = [0, 80, 160].map((time) => {
        move.currentTime = time
        return [getComputedStyle(options).clipPath, getComputedStyle(options, '::after').clipPath]
      })
      await move.finished
      return frames
    })
  const opening = await sample()
  assert.deepEqual(opening, [
    ['inset(0px 0px 100%)', 'inset(0% 0px 0px)'],
    ['inset(0px 0px 0%)', 'inset(0% 0px 0px)'],
    ['inset(0px 0px 0%)', 'inset(100% 0px 0px)'],
  ])
  assert.deepEqual(await sample(), opening.reverse())
}

async function dialogMask(page) {
  const trigger = page.locator('.explain')
  const layout = () =>
    page.evaluate(() => ({
      scrollY,
      boxes: ['.tabs', '.toolbar-group', '.settings-rail', '#meter', '.scenery'].map((selector) =>
        document.querySelector(selector).getBoundingClientRect().toJSON(),
      ),
    }))
  await page.evaluate(() => window.scrollTo(0, 100))
  await trigger.focus()
  const before = await layout()
  assert.ok(before.scrollY > 0)
  const sample = (button) =>
    button.evaluate(async (el) => {
      el.click()
      await Promise.resolve()
      const dialog = document.querySelector('dialog:modal')
      const move = dialog.getAnimations().find((a) => a.transitionProperty === '--menu-progress')
      const frames = [0, 52.5, 105, 157.5, 210].map((time) => {
        move.currentTime = time
        return {
          dim: Number(getComputedStyle(dialog, '::backdrop').opacity),
          mask: getComputedStyle(dialog).clipPath,
          body: getComputedStyle(dialog.querySelector('.dialog-content')).clipPath,
        }
      })
      await move.finished
      return frames
    })
  const opening = await sample(trigger)
  assert.deepEqual(await layout(), before)
  const closing = await sample(page.locator('dialog header .icon-btn'))
  assert.deepEqual(opening, closing.reverse())
  const hidden = 'inset(100% 0px 0px)'
  const shown = 'inset(0% 0px 0px)'
  assert.deepEqual(opening[0], { dim: 0, mask: hidden, body: hidden })
  assert.deepEqual(opening[2], { dim: 0.5, mask: shown, body: hidden })
  assert.deepEqual(opening[4], { dim: 1, mask: shown, body: shown })
  assert.ok(opening[1].dim > 0 && opening[1].dim < 0.5)
  assert.ok(opening[3].dim > 0.5 && opening[3].dim < 1)
  await page.locator('dialog').waitFor({ state: 'detached' })
  assert.deepEqual(await layout(), before)
  assert.ok(await trigger.evaluate((el) => document.activeElement === el))
  await page.evaluate(() => window.scrollTo(0, 0))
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
  for (const name of ['options', 'recommendation', 'meter', 'prices', 'settings']) {
    const paint = landing.find((a) => a.target === 'group(' + name + ')' && a.name === 'paint')
    const entry = landing.find((a) => a.target === 'new(' + name + ')')
    assert.ok(intro.end < paint.delay && paint.delay < entry.delay)
    assert.equal(entry.easing, 'ease-in-out')
    assert.equal(entry.frames[0].match(/100%/g)?.length, 1)
    assert.equal(entry.frames.at(-1), 'inset(0px)')
  }
  await page.locator('.panels[aria-busy=false]').waitFor()
  await page.setViewportSize({ width: 1440, height: 1080 })
  await settingsMask(page, 'Strategy settings', true)
  await settingsMask(page, 'Modifiers', false)
  await page.setViewportSize({ width: 1440, height: 800 })
  await dropdownMask(page, '.display-menu')
  await dropdownMask(page, '.language-menu')
  await dialogMask(page)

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
    '✓ Hover lift, scene fade, one-sided panel masks, retained headers and synchronized settings and dialog wipes',
  )
}
