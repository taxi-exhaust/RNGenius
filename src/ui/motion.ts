import { flushSync } from 'react-dom'

type Change = 'picker' | 'activity' | 'profile'

const panels = {
  options: ['.type-panel', '.type-header'],
  recommendation: ['.arena', '.control-bar'],
  prices: ['.settings-rail .price-settings', '.panel-header'],
  settings: ['.settings-rail .settings-panel', '.settings-tabs'],
  meter: ['.meter-panel', '.panel-header'],
  profit: ['.mobile-summary', '.net-stat > span'],
  corpses: ['.openings', '.opening-heading'],
  market: ['.market-board', '.panel-header'],
}

type Snapshot = { node: HTMLElement; cap: number; crop: number }

// Only name panels visible on this side of the change. The body can scroll
// independently of the sticky rails, and navigation may reset scrollY.
function visiblePanels(kind: Change, entering: boolean) {
  const visible = new Map<string, Snapshot>()
  const top = document.querySelector('.site-header')!.getBoundingClientRect().bottom + 5
  for (const [name, [selector, heading]] of Object.entries(panels)) {
    if (kind === 'profile' && (name === 'options' || name === 'prices')) continue
    const node = document.querySelector<HTMLElement>(selector)
    if (!node) continue
    const box = node.getBoundingClientRect()
    if (box.top >= innerHeight || box.bottom <= top || !box.width || !box.height) continue
    const bottom = node.querySelector(heading)?.getBoundingClientRect().bottom
    // A long table can be visible without its title. Wipe the exposed
    // slice in place instead of flying the offscreen title across the page.
    const crop = Math.max(0, top - box.top)
    const key = crop ? name + (entering ? '-below' : '-above') : name
    visible.set(key, { node, cap: bottom ? bottom - box.top : 0, crop })
  }
  return visible
}

function clearNames() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-snapshot]')) {
    el.style.removeProperty('view-transition-name')
    el.style.removeProperty('view-transition-class')
    delete el.dataset.snapshot
  }
}

function capture(kind: Change, before?: Map<string, Snapshot>) {
  clearNames()
  const visible = visiblePanels(kind, !!before)
  const theme = getComputedStyle(document.querySelector('.app')!).getPropertyValue('--accent')
  document.documentElement.style.setProperty(before ? '--new-accent' : '--old-accent', theme)
  for (const [name, { node, crop }] of visible) {
    node.dataset.snapshot = name
    node.style.viewTransitionName = name
    const phase = !before ? 'leaving' : before.has(name) ? 'shared' : 'entering'
    node.style.viewTransitionClass = crop ? phase + ' cropped' : phase
    if (crop) document.documentElement.style.setProperty('--' + phase + '-crop', crop + 'px')
  }
  return visible
}

// Avoid measuring the short loading placeholder as the final panel. Slow
// computations can still finish live without blocking navigation indefinitely.
function waitForLayout() {
  const meter = document.querySelector('.meter-panel')
  if (!meter?.querySelector('.loading')) return
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer)
      observer.disconnect()
      resolve()
    }
    const observer = new MutationObserver(() => {
      if (!meter.querySelector('.loading')) done()
    })
    const timer = setTimeout(done, 120)
    observer.observe(meter, { childList: true })
  })
}

// The browser moves each shared snapshot group between the two layouts
// while only its title is visible. Measure both caps since mobile wraps XP.
function fold(name: string, from: number, to: number) {
  const cap = (height: number) => `inset(0 0 calc(100% - ${height}px) 0)`
  const ease = 'ease-in-out'
  document.documentElement.animate(
    [
      { clipPath: 'inset(0)', easing: ease },
      { clipPath: cap(from), offset: 210 / 740, easing: ease },
      { clipPath: cap(to), offset: 440 / 740, easing: ease },
      { clipPath: 'inset(0)' },
    ],
    { duration: 740, pseudoElement: `::view-transition-image-pair(${name})` },
  )
}

let active: ViewTransition | undefined

// Only take snapshots on navigation. Edits and price updates always stay live.
export function switchScreen(kind: Change, update: () => void) {
  if (!document.querySelector('.app[data-animations="true"]')) return update()
  if (document.startViewTransition) {
    const before = capture(kind)
    let after: Map<string, Snapshot>
    const transition = document.startViewTransition(async () => {
      flushSync(update)
      await waitForLayout()
      if (active === transition) after = capture(kind, before)
    })
    active = transition
    transition.types?.add(kind)
    void transition.ready.then(
      () => {
        if (transition !== active) return
        for (const [name, old] of before) {
          const next = after.get(name)
          if (next) fold(name, old.cap, next.cap || old.cap)
        }
      },
      (error: unknown) => {
        // A newer navigation skips the interrupted snapshot.
        if (!(error instanceof DOMException && error.name === 'AbortError')) throw error
      },
    )
    void transition.finished.then(() => {
      if (active !== transition) return
      active = undefined
      clearNames()
      for (const property of ['--old-accent', '--new-accent', '--leaving-crop', '--entering-crop'])
        document.documentElement.style.removeProperty(property)
    })
    return
  }
  // With no snapshot API, move the live header from its old position.
  if (kind !== 'picker') return update()
  const selectors = ['.brand', '.tabs']
  const before = selectors.map((s) => document.querySelector(s)!.getBoundingClientRect())
  flushSync(update)
  selectors.forEach((s, i) => {
    const el = document.querySelector(s)!
    const after = el.getBoundingClientRect()
    const dx = before[i].x - after.x
    const dy = before[i].y - after.y
    const scale = before[i].width / after.width
    el.animate(
      [
        { transformOrigin: 'top left', transform: `translate(${dx}px,${dy}px) scale(${scale})` },
        { transformOrigin: 'top left', transform: 'none' },
      ],
      { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' },
    )
  })
}

export function dismissDialog(done: () => void) {
  const dialog = document.querySelector<HTMLDialogElement>('.app dialog[open]:last-child')
  if (!dialog) return done()
  if (dialog.inert) return
  dialog.inert = true
  const exit = dialog
    .getAnimations()
    .find((a) => a instanceof CSSTransition && a.transitionProperty === '--menu-progress')
  if (!exit) return done()
  // Switching to reduced motion cancels the transition but still closes the modal.
  const finish = () => {
    if (dialog.isConnected) done()
  }
  void exit.finished.then(finish, finish)
}
