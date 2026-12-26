import { type ReactNode, createContext, useContext } from 'react'
import { IconCheck, IconChevronDown } from '@tabler/icons-react'
import { enabled, type Settings, type Perk } from '../domain/settings'
import { useUI } from './context'
import { Field, Toggle, Select, Numeric, Sprite } from './components'

type Key<T> = { [P in keyof Settings]: Settings[P] extends T ? P : never }[keyof Settings]
export const Inline = createContext(false)
export function Group({
  icon,
  title,
  children,
  open = false,
}: {
  icon: string
  title: string
  children: ReactNode
  open?: boolean
}) {
  return (
    <details className="group" open={useContext(Inline) || open}>
      <summary>
        <Sprite id={icon} size={32} /> <span>{title}</span>
        <IconChevronDown size="1.1em" />
      </summary>
      <div>{children}</div>
    </details>
  )
}
type Control = { label: string; note?: ReactNode }
export function Num({
  k,
  label,
  note,
  max = 1e10,
  min = 0,
  digits = 0,
  unit,
}: { k: Key<number>; max?: number; min?: number; digits?: number; unit?: string } & Control) {
  const { s, change } = useUI()
  return (
    <Field label={label} note={note}>
      <span className="numbox">
        <Numeric
          label={label}
          min={min}
          max={max}
          value={s[k]}
          onChange={(v) => change({ [k]: v })}
          digits={digits}
        />
        {unit && <span>{unit}</span>}
      </span>
    </Field>
  )
}
export function Switch({ k, label, note }: { k: Key<boolean> } & Control) {
  const { s, change } = useUI()
  return (
    <Field label={label} note={note}>
      <Toggle label={label} checked={s[k]} onChange={(v) => change({ [k]: v })} />
    </Field>
  )
}
export function PerkSelect({
  label,
  perk,
  value,
  onChange,
}: {
  label: string
  perk: string
  value: Perk
  onChange: (newValue: Perk) => void
}) {
  const {
    t,
    feeds: { market },
  } = useUI()
  const on = t('On', '开启'),
    off = t('Off', '关闭')
  const auto = t('Auto', '自动') + ' · ' + (enabled(market, 'auto', perk) ? on : off)
  return (
    <Select
      value={value}
      label={label}
      options={[
        ['auto', auto],
        ['on', on],
        ['off', off],
      ]}
      onChange={onChange}
    />
  )
}
export function PerkField({ k, perk, label, note }: { k: Key<Perk>; perk: string } & Control) {
  const { s, change } = useUI()
  return (
    <Field label={label} note={note}>
      <PerkSelect label={label} perk={perk} value={s[k]} onChange={(v) => change({ [k]: v })} />
    </Field>
  )
}

export function HeldCrystals({ ids }: { ids: string[] }) {
  const { t, s, item, change } = useUI()
  const held = ids.filter((id) => s.locks.includes(id))
  const label = t('Crystals you hold', '已持有的 Crystal')
  return (
    <div className="crystal-locks">
      <div className="pool-title">
        {label}
        <span className="held-count">
          {held.length}/{ids.length}
        </span>
      </div>
      <div className="crystal-options" role="group" aria-label={label}>
        {ids.map((id) => {
          const owned = held.includes(id)
          return (
            <button
              type="button"
              key={id}
              className="crystal-chip"
              role="checkbox"
              aria-checked={owned}
              aria-label={item(id)}
              title={item(id)}
              onClick={() => change({ locks: owned ? s.locks.filter((k) => k !== id) : [...s.locks, id] })}
            >
              <span>
                <Sprite id={id} size={32} />
                <span className="held-check">{owned && <IconCheck size={12} stroke={3.5} />}</span>
              </span>
              {item(id).split(' ')[0]}
            </button>
          )
        })}
      </div>
      <p className="setting-hint">{t('Held Crystals cannot drop again.', '已持有的 Crystal 不会再次掉落。')}</p>
    </div>
  )
}
