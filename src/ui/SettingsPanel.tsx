import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { IconCheck } from '@tabler/icons-react'
import { Dialog, Sprite } from './components'
import { useUI } from './context'
import { Modifiers } from './Modifiers'
import { StrategySettings } from './StrategySettings'

type Tab = 'modifiers' | 'strategy'

export function SettingsPanel({ initial = 'modifiers', dialog = false }: { initial?: Tab; dialog?: boolean }) {
  const { t } = useUI()
  const id = useId()
  const [active, setActive] = useState(initial)
  const [visible, setVisible] = useState(initial)
  const panel = useRef<HTMLDivElement>(null)
  const buttons = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({})

  // The slider responds immediately. Keep the old fields until the mask
  // covers them, or switch synchronously if motion is disabled.
  useLayoutEffect(() => {
    if (active === visible) return
    const cover = panel
      .current!.getAnimations({ subtree: true })
      .find((a) => a instanceof CSSTransition && a.transitionProperty === 'clip-path')
    if (!cover) return setVisible(active)
    let current = true
    const reveal = () => {
      if (current) setVisible(active)
    }
    // Disabling animations mid-wipe cancels the transition.
    void cover.finished.then(reveal, reveal)
    return () => {
      current = false
    }
  }, [active, visible])

  const tabs = [
    { key: 'modifiers', label: t('Modifiers', '加成设置'), icon: 'STAR', content: <Modifiers /> },
    {
      key: 'strategy',
      label: t('Strategy settings', '策略设置'),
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
    setActive(next)
    buttons.current[next]?.focus()
  }

  return (
    <div
      ref={panel}
      className={dialog ? 'settings-panel' : 'settings-panel frame panel'}
      data-mask={active === visible ? visible : 'covered'}
    >
      <div className="settings-tabs" role="tablist" aria-label={t('Settings', '设置')} onKeyDown={handleKeys}>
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
            onClick={() => setActive(key)}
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
          hidden={visible !== key}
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
      title={t('Settings', '设置')}
      footer={
        <button className="action" type="button" onClick={close}>
          <IconCheck size={18} />
          {t('Done', '完成')}
        </button>
      }
    >
      <SettingsPanel initial={initial} dialog />
    </Dialog>
  )
}
