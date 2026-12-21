import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { IconSettings, IconSun, IconTransitionRight, IconLayersIntersect } from '@tabler/icons-react'
import { persist, restore } from '../domain/settings'
import { Toggle } from './components'
import { useUI } from './context'

const defaults = { animations: true, parallax: true, brightness: 100 }
const brightnessRange = { min: 60, max: 200, step: 5 }
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const subscribe = (notify: () => void) => {
  reducedMotion.addEventListener('change', notify)
  return () => reducedMotion.removeEventListener('change', notify)
}

export function useAppearance() {
  const [values, set] = useState(() => {
    const saved = restore('appearance', defaults)
    const { min, max } = brightnessRange
    return { ...saved, brightness: Math.min(max, Math.max(min, saved.brightness)) }
  })
  const reduced = useSyncExternalStore(subscribe, () => reducedMotion.matches)
  useEffect(() => persist('appearance', values), [values])
  return { values, set, reduced }
}

export type Appearance = ReturnType<typeof useAppearance>

export function AppearanceMenu({ values, set, reduced }: Appearance) {
  const { t } = useUI()
  const menu = useId()
  const [open, setOpen] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const title = t('Display settings', '显示设置')
  useEffect(() => {
    if (!open) return
    const dismiss = (e: PointerEvent) => {
      if (!container.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', dismiss)
    return () => window.removeEventListener('pointerdown', dismiss)
  }, [open])

  return (
    <div
      className="display-menu"
      ref={container}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          setOpen(false)
          trigger.current?.focus()
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="toolbar-btn"
        title={title}
        aria-label={title}
        aria-expanded={open}
        aria-controls={menu}
        onClick={() => setOpen(!open)}
      >
        <IconSettings />
      </button>
      <section id={menu} className="display-options frame" aria-label={title} hidden={!open} inert={!open}>
        <h2>{title}</h2>
        {(
          [
            ['animations', IconTransitionRight, t('Animations', '切换动画')],
            ['parallax', IconLayersIntersect, t('Background parallax', '背景视差')],
          ] as const
        ).map(([key, Icon, label]) => (
          <label className="display-row" key={key}>
            <Icon />
            {label}
            <Toggle
              label={label}
              checked={!reduced && values[key]}
              disabled={reduced}
              onChange={(on) => set({ ...values, [key]: on })}
            />
          </label>
        ))}
        {reduced && (
          <p className="note">
            {t('Motion is off in your system settings.', '系统已开启“减少动态效果”，动画和视差已暂停。')}
          </p>
        )}
        <label className="display-row">
          <IconSun />
          {t('Scene brightness', '场景亮度')}
          <span>{values.brightness}%</span>
          <input
            aria-label={t('Scene brightness', '场景亮度')}
            type="range"
            {...brightnessRange}
            value={values.brightness}
            onChange={(e) => set({ ...values, brightness: e.target.valueAsNumber })}
          />
        </label>
        <button type="button" className="text-button" onClick={() => set(defaults)}>
          {t('Reset display settings', '恢复默认显示设置')}
        </button>
      </section>
    </div>
  )
}
