import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { IconCheck } from '@tabler/icons-react'
import { Dialog, Sprite } from './components'
import { useUI } from './context'
import { Modifiers } from './Modifiers'
import { PriceSettings } from './PriceSettings'
import { StrategySettings } from './StrategySettings'

type Tab = 'modifiers' | 'strategy'

export function SettingsPanel({ initial = 'modifiers', dialog = false }: { initial?: Tab; dialog?: boolean }) {
  const { t } = useUI()
  const id = useId()
  const [active, setActive] = useState(initial)
  const buttons = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({})
  const panel = useRef<HTMLDivElement>(null)
  const previousHeight = useRef(0)

  function select(next: Tab) {
    if (next === active) return
    previousHeight.current = panel.current!.getBoundingClientRect().height
    setActive(next)
  }

  // Let layout determine the new height, including the viewport limit. Use
  // the wipe's timing so interrupted switches and reduced motion stay in sync.
  useLayoutEffect(() => {
    const node = panel.current!
    const wipe = node
      .getAnimations()
      .find(
        (animation) =>
          animation instanceof CSSTransition && animation.transitionProperty === '--settings-slide',
      )
    if (!wipe?.effect) return
    const from = previousHeight.current
    const to = node.getBoundingClientRect().height
    if (from === to) return
    const resize = node.animate({ height: [from + 'px', to + 'px'] }, wipe.effect.getTiming())
    return () => resize.cancel()
  }, [active])

  const tabs = [
    { key: 'modifiers', label: t.settings.modifiers, icon: 'STAR', content: <Modifiers /> },
    {
      key: 'strategy',
      label: t.common.strategy,
      icon: 'COMPASS',
      content: <StrategySettings />,
    },
  ] as const

  function handleKeys(event: KeyboardEvent) {
    let next: Tab
    switch (event.key) {
      case 'Home':
        next = 'modifiers'
        break
      case 'End':
        next = 'strategy'
        break
      case 'ArrowLeft':
      case 'ArrowRight':
        next = active === 'modifiers' ? 'strategy' : 'modifiers'
        break
      default:
        return
    }
    event.preventDefault()
    select(next)
    buttons.current[next]?.focus()
  }

  return (
    <div ref={panel} className={dialog ? 'settings-panel' : 'settings-panel frame panel'} data-tab={active}>
      <div className="settings-tabs" role="tablist" aria-label={t.common.settings} onKeyDown={handleKeys}>
        {tabs.map(({ key, label, icon }) => (
          <button
            key={key}
            ref={(button) => {
              buttons.current[key] = button
            }}
            type="button"
            role="tab"
            id={id + '-tab-' + key}
            aria-selected={active === key}
            aria-controls={id + '-panel-' + key}
            tabIndex={active === key ? 0 : -1}
            onClick={() => select(key)}
          >
            <Sprite id={icon} size={32} />
            <span>{label}</span>
          </button>
        ))}
      </div>
      {tabs.map(({ key, content }) => (
        <div
          key={key}
          id={id + '-panel-' + key}
          className={key === 'modifiers' ? 'mod-panel' : 'strategy-panel'}
          role="tabpanel"
          aria-labelledby={id + '-tab-' + key}
          hidden={active !== key}
          inert={active !== key}
        >
          {content}
        </div>
      ))}
    </div>
  )
}

export function SettingsDialog({ initial }: { initial: Tab }) {
  const { t, close } = useUI()
  return (
    <Dialog
      title={t.common.settings}
      footer={
        <button className="action" type="button" onClick={close}>
          <IconCheck size={18} />
          {t.common.done}
        </button>
      }
    >
      <PriceSettings />
      <SettingsPanel initial={initial} dialog />
    </Dialog>
  )
}
