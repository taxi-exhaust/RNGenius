import { flushSync } from 'react-dom'

// Only take snapshots on navigation. Edits and price updates always stay live.
export function switchScreen(kind: 'picker' | 'activity' | 'profile', update: () => void) {
  if (!document.querySelector('.app[data-animations="true"]')) return update()
  if (document.startViewTransition) {
    const transition = document.startViewTransition(() => flushSync(update))
    transition.types?.add(kind)
    // An immediate second navigation cancels the first snapshot, even
    // though its DOM update still completes. Keep other failures visible.
    void transition.ready.catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === 'AbortError')) throw error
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
  const panel = document.querySelector<HTMLElement>(
    '.app[data-animations="true"] dialog[open]:last-child .dialog-content',
  )
  if (!panel) return done()
  if (panel.inert) return
  panel.inert = true
  const exit = panel.animate([{ clipPath: 'inset(0)' }, { clipPath: 'inset(0 0 100% 0)' }], {
    duration: 140,
    easing: 'ease-in',
    fill: 'forwards',
  })
  exit.onfinish = () => {
    if (panel.isConnected) done()
  }
}
