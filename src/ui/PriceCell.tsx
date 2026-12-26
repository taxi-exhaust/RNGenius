import { useLayoutEffect, useRef, useState } from 'react'
import { IconRotateClockwise, IconPencil } from '@tabler/icons-react'
import type { PriceOverride } from '../domain/settings'
import type { Quote } from '../market/pricing'
import { parsePrice, withPrice } from '../market/overrides'
import { useUI } from './context'
import { amount, number } from './language'

export function PriceCell({
  id,
  side,
  quote,
  heading,
}: {
  id: string
  side: keyof PriceOverride
  quote: Quote
  heading: string
}) {
  const { g, global, t, item } = useUI()
  const saved = g.overrides[id]?.[side]
  const input = useRef<HTMLInputElement>(null)
  const edited = useRef(false)
  const [draft, setDraft] = useState<string>()
  const editing = draft !== undefined
  const invalid = editing && parsePrice(draft) === null
  const label = item(id) + ' · ' + heading
  const value = saved ?? (quote.via === 'none' ? undefined : quote.net)
  const missing = quote.missing || quote.partial
  const set = (v?: number) => global({ overrides: withPrice(g.overrides, id, side, v) })
  useLayoutEffect(() => {
    if (editing) input.current?.select()
  }, [editing])
  // Defer recalculation until commit. Re-ranking rows while a number is being
  // typed can move the input or drop it from the Missing prices filter.
  function finish() {
    if (edited.current && draft !== undefined) {
      const price = parsePrice(draft)
      if (price !== null && price !== saved) set(price)
    }
    edited.current = false
    setDraft(undefined)
  }
  const warning = t.editor.warning
  const hint = t.editor.hint
  return (
    <td className={'col-' + side} data-label={heading} onClick={(e) => e.stopPropagation()}>
      <div
        className={
          'price-cell' +
          (saved !== undefined ? ' custom' : missing ? ' missing' : '') +
          (invalid ? ' invalid' : '')
        }
      >
        <input
          ref={input}
          aria-label={label}
          type="text"
          inputMode="decimal"
          spellCheck={false}
          autoComplete="off"
          title={label + ' · ' + (value === undefined ? '—' : number(value)) + ' · ' + hint}
          aria-invalid={invalid}
          aria-describedby={invalid ? 'error-' + id + '-' + side : 'price-hint'}
          placeholder={editing ? t.common.auto : missing ? t.common.setPrice : '—'}
          value={draft ?? (value === undefined ? '' : amount(value))}
          onFocus={() => {
            edited.current = false
            setDraft(value === undefined ? '' : String(Number(value.toFixed(2))))
          }}
          onChange={(e) => {
            edited.current = true
            setDraft(e.currentTarget.value)
          }}
          onBlur={finish}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              edited.current = false
              e.currentTarget.blur()
            }
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              if (!invalid) e.currentTarget.blur()
            }
          }}
        />
        {saved !== undefined ? (
          <button
            type="button"
            aria-label={t.editor.restorePrice(label)}
            title={t.editor.restoreAuto}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              edited.current = false
              input.current?.blur()
              set(undefined)
            }}
          >
            <IconRotateClockwise size={14} />
          </button>
        ) : (
          <IconPencil size={13} aria-hidden="true" />
        )}
        {invalid && (
          <span className="price-error" role="alert" id={'error-' + id + '-' + side}>
            {warning}
          </span>
        )}
      </div>
    </td>
  )
}
