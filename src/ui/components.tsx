import { type ReactNode, type CSSProperties, type ChangeEvent, useState, useRef, useLayoutEffect } from 'react'
import { IconX, IconChevronDown, IconExternalLink, IconLoader2 } from '@tabler/icons-react'
import atlas from '../data/icons.json'
import { art } from './paths'
import { useUI } from './context'
import { amount, number } from './language'

export function Sprite({
  id,
  size = 16,
  className = '',
}: {
  id: string
  size?: 16 | 32 | 64 | 96 | 128 | 160 | 192 | 256
  className?: string
}) {
  const i = (atlas.index as Record<string, number>)[id] ?? atlas.index.GOLD_COIN
  const style: CSSProperties = {
    '--icon-size': size + 'px',
    backgroundImage: 'url("' + art('items') + '")',
    backgroundSize: 'calc(var(--icon-size) * ' + atlas.cols + ') calc(var(--icon-size) * ' + atlas.rows + ')',
    backgroundPosition:
      'calc(var(--icon-size) * -' +
      (i % atlas.cols) +
      ') calc(var(--icon-size) * -' +
      Math.floor(i / atlas.cols) +
      ')',
  } as CSSProperties
  return <span aria-hidden="true" className={'sprite ' + className} style={style} />
}
export function Money({
  n,
  signed = false,
  color = signed,
  full = false,
}: {
  n: number
  signed?: boolean
  color?: boolean
  full?: boolean
}) {
  const cls = !Number.isFinite(n) || !color || n === 0 ? '' : n < 0 ? 'negative' : 'positive'
  return (
    <span className={'money ' + cls} title={number(n)}>
      {amount(n, signed, full)}
    </span>
  )
}

type NumericProps = {
  label: string
  value: number
  onChange: (n: number) => void
  min?: number
  max?: number
  digits?: number
  className?: string
  id?: string
  disabled?: boolean
}
export function Numeric({ label, value, onChange, min = 0, max = 1e12, digits = 0, ...rest }: NumericProps) {
  const [draft, setDraft] = useState<string>()
  const parse = (v: string) => {
    const cleaned = v
      .trim()
      .replace(/[,， _]/g, '')
      .replace('。', '.')
    if (!/^\d*\.?\d+$/.test(cleaned)) return
    const n = Number(Number(cleaned).toFixed(digits))
    return Math.max(min, Math.min(max, n))
  }
  function update(e: ChangeEvent<HTMLInputElement>) {
    const val = e.currentTarget.value
    setDraft(val)
    const n = parse(val)
    if (n !== undefined && n !== value) onChange(n)
  }
  return (
    <input
      {...rest}
      type="text"
      inputMode={digits ? 'decimal' : 'numeric'}
      autoComplete="off"
      spellCheck={false}
      aria-label={label}
      value={draft ?? number(value, digits)}
      onChange={update}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={() => {
        if (draft?.trim() === '' && value !== min) onChange(min)
        setDraft(undefined)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          e.currentTarget.blur()
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          const n = Math.max(
            min,
            Math.min(max, Number((value + (e.key === 'ArrowUp' ? 1 : -1)).toFixed(digits))),
          )
          setDraft(String(n))
          onChange(n)
        }
      }}
    />
  )
}
type SelectProps<T extends number | string> = {
  value: T
  options: readonly (readonly [T, string])[]
  label: string
  onChange: (v: T) => void
  className?: string
  disabled?: boolean
}
export function Select<T extends number | string>({
  label,
  value,
  options,
  onChange,
  className = '',
  disabled,
}: SelectProps<T>) {
  return (
    <span className={'select ' + className}>
      <select
        title={options.find(([key]) => key === value)?.[1]}
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          const index = e.currentTarget.selectedIndex
          if (index >= 0) onChange(options[index][0])
        }}
      >
        {options.map(([v, name]) => (
          <option key={v} value={v}>
            {name}
          </option>
        ))}
      </select>
      <IconChevronDown aria-hidden="true" size="1em" stroke={2.5} />
    </span>
  )
}
export function Segments<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (v: T) => void
}) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {options.map(([v, name]) => (
        <button
          key={v}
          className="plain-btn"
          type="button"
          aria-pressed={v === value}
          onClick={() => onChange(v)}
        >
          <span className="crisp">{name}</span>
        </button>
      ))}
    </div>
  )
}
export function Field({ label, note, children }: { label: ReactNode; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="field">
      <div>
        <div className="field-name">{label}</div>
        {note && <div className="note">{note}</div>}
      </div>
      {children}
    </div>
  )
}
export function Toggle({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className="switch"
      aria-label={label}
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  )
}
export function Stat({
  label,
  children,
  important = false,
}: {
  label: ReactNode
  children: ReactNode
  important?: boolean
}) {
  return (
    <div className={'stat' + (important ? ' important' : '')}>
      <span>{label}</span>
      <strong>{children}</strong>
    </div>
  )
}
export function External({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a className="external" target="_blank" rel="noopener noreferrer" href={url}>
      {children} <IconExternalLink size="1em" aria-hidden="true" />
    </a>
  )
}
export function Loading() {
  const { t } = useUI()
  return (
    <div className="loading" role="status">
      <IconLoader2 className="spin" />
      {t('Calculating…', '计算中…')}
    </div>
  )
}
export function Dialog({
  title,
  children,
  wide = false,
  footer,
}: {
  title: ReactNode
  children: ReactNode
  wide?: boolean
  footer?: ReactNode
}) {
  const { close, t } = useUI()
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={'dialog ' + (wide ? 'wide' : '')}
      aria-label={typeof title === 'string' ? title : undefined}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="dialog-content frame">
        <header>
          <h2>{title}</h2>
          <button className="icon-btn" type="button" aria-label={t('Close', '关闭')} onClick={close}>
            <IconX />
          </button>
        </header>
        <div className="dialog-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </dialog>
  )
}
