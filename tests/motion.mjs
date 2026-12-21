import assert from 'node:assert/strict'

// Inspect the browser's timelines instead of sampling frames on a wall clock.
export async function checkMotion(browser, root) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', { value: false }))
  await page.goto(root)
  await page.locator('.landscape.visible').waitFor()
  await page.evaluate(() => document.fonts.ready)
  const tab = page.getByRole('link', { name: 'Catacombs' })
  const tile = () =>
    tab.evaluate((el) => {
      const css = getComputedStyle(el)
      return { top: el.getBoundingClientRect().top, color: css.backgroundColor }
    })
  const before = await tile()
  await tab.hover()
  await tab.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  const after = await tile()
  assert.ok(after.top < before.top)
  assert.equal(after.color, before.color)

  const panels = await tab.evaluate(async (el) => {
    const start = document.startViewTransition.bind(document)
    let change
    document.startViewTransition = (...args) => (change = start(...args))
    document.addEventListener('animationstart', (event) => {
      if (event.target.matches('.landscape')) window.sceneAnimation = event.animationName
    })
    el.click()
    await change.ready
    const panels = document
      .getAnimations()
      .filter((a) => a.animationName === 'reveal')
      .map(({ effect }) => ({
        old: effect.pseudoElement.startsWith('::view-transition-old'),
        edge: effect.getKeyframes()[0].clipPath,
        delay: effect.getTiming().delay,
        end: effect.getComputedTiming().endTime,
      }))
    await change.finished
    return panels
  })
  await page.waitForFunction(() => window.sceneAnimation === 'scene-in')
  const closing = panels.filter((panel) => panel.old)
  const opening = panels.filter((panel) => !panel.old)
  assert.ok(closing.length && new Set(opening.map((panel) => panel.edge)).size >= 5)
  assert.ok(Math.max(...closing.map((panel) => panel.end)) < Math.min(...opening.map((panel) => panel.delay)))

  const transitions = (target, property) =>
    target.evaluate(async (el, property) => {
      el.click()
      await Promise.resolve()
      const active = document
        .getAnimations()
        .filter(
          (a) =>
            a.transitionProperty === property && a.effect.target.matches('[role="tabpanel"], .switch-point'),
        )
      const result = active.map(({ effect }) => ({
        entering: effect.target === el || effect.target.id === el.getAttribute('aria-controls'),
        frames: effect.getKeyframes().map((frame) => frame.clipPath ?? frame.transform),
        delay: effect.getTiming().delay,
        end: effect.getComputedTiming().endTime,
      }))
      await Promise.all(active.map((a) => a.finished))
      return result.sort((a, b) => Number(a.entering) - Number(b.entering))
    }, property)
  const [up, down] = await transitions(page.getByRole('tab', { name: 'Strategy settings' }), 'clip-path')
  assert.ok(up.end < down.delay)
  assert.deepEqual(up.frames, ['inset(0px)', 'inset(0px 0px 100%)'])
  assert.deepEqual(down.frames, up.frames.toReversed())

  const card = page.locator('.switch-point').nth(1)
  await card.hover()
  const origin = await card.evaluate((el) => getComputedStyle(el, '::before').transformOrigin)
  assert.match(origin, /^0px /)
  const [retract, fill] = await transitions(card, 'transform')
  assert.ok(retract.end < fill.delay)
  assert.deepEqual(fill.frames, ['scaleX(0)', 'scaleX(1)'])
  await page.close()
  console.log('✓ Hover lift, scene fade, staged panel directions, settings roll-up and interval fill')
}
