import { useEffect, useId, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { IconSettings, IconSun, IconTransitionRight, IconLayersIntersect } from '@tabler/icons-react'
import { persist, restore } from '../domain/settings'
import { Toggle } from './components'
import { useUI } from './context'

const defaults = { animations: true, parallax: true, brightness: 100 }
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const mouse = matchMedia('(hover: hover) and (pointer: fine)')
const subscribe = (notify: () => void) => {
  reducedMotion.addEventListener('change', notify)
  return () => reducedMotion.removeEventListener('change', notify)
}

// Only paint on pointer movement. Keep the coordinate system still during a drag,
// especially while the player is adjusting a precise XP threshold.
function useParallax(ref: RefObject<HTMLDivElement | null>, enabled: boolean) {
  useEffect(() => {
    const node = ref.current
    if (!node || !enabled) return
    let frame = 0
    let x = 0
    let y = 0
    const move = (e: PointerEvent) => {
      if (!mouse.matches || e.pointerType !== 'mouse' || e.buttons) return
      x = (2 * e.clientX) / innerWidth - 1
      y = (2 * e.clientY) / innerHeight - 1
      if (!frame) {
        frame = requestAnimationFrame(() => {
          node.style.setProperty('--pointer-x', x.toFixed(3))
          node.style.setProperty('--pointer-y', y.toFixed(3))
          frame = 0
        })
      }
    }
    const reset = () => {
      cancelAnimationFrame(frame)
      frame = 0
      node.style.removeProperty('--pointer-x')
      node.style.removeProperty('--pointer-y')
    }
    window.addEventListener('pointermove', move)
    document.addEventListener('pointerleave', reset)
    window.addEventListener('blur', reset)
    mouse.addEventListener('change', reset)
    return () => {
      window.removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', reset)
      window.removeEventListener('blur', reset)
      mouse.removeEventListener('change', reset)
      reset()
    }
  }, [ref, enabled])
}

export function useAppearance(ref: RefObject<HTMLDivElement | null>) {
  const [values, set] = useState(() => {
    const saved = restore('appearance', defaults)
    return { ...saved, brightness: Math.min(140, Math.max(40, saved.brightness)) }
  })
  const reduced = useSyncExternalStore(subscribe, () => reducedMotion.matches)
  useEffect(() => persist('appearance', values), [values])
  useParallax(ref, !reduced && values.parallax)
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
      <section id={menu} className="display-options frame" aria-label={title} hidden={!open}>
        <h2>{title}</h2>
        {(
          [
            ['animations', IconTransitionRight, t('Animations', '切换动画')],
            ['parallax', IconLayersIntersect, t('Mouse parallax', '鼠标视差')],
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
            min={40}
            max={140}
            step={5}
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
