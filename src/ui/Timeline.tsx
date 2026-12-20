import { useMemo, useState, type CSSProperties, type PointerEvent } from 'react'
import {
  IconChevronLeft,
  IconChevronRight,
  IconZoomIn,
  IconZoomOut,
  IconX,
  IconMinus,
  IconPlayerPauseFilled,
  IconTargetArrow,
  IconCheck,
  IconAlertTriangle,
} from '@tabler/icons-react'
import { clamp, type Phase, type Guide } from '../domain/strategy'
import { amount, number } from './language'
import { useResults } from './context'
import { Sprite } from './components'

const marks = {
  skip: IconMinus,
  save: IconPlayerPauseFilled,
  claim: IconCheck,
  target: IconTargetArrow,
  missing: IconAlertTriangle,
}
const range = ({ from, to }: Phase) => number(from) + (from === to ? '' : ' – ' + number(to)) + ' XP'
const phaseIndex = (rows: Phase[], xp: number) =>
  Math.max(
    0,
    rows.findIndex((row) => row.from <= Math.floor(xp) && row.to >= Math.floor(xp)),
  )

export function Timeline({ guide }: { guide: Guide }) {
  const { t, data, focus, page, corpse, item, change, viewMarket } = useResults()
  const { plan } = data
  const [preview, setPreview] = useState<number>()
  const [zoom, setZoom] = useState<[number, number]>()
  const [hover, setHover] = useState<{ index: number; xp: number }>()
  const { limit, phases } = guide
  const frozen = page === 'frozen-corpses'
  const firstGoal = Math.ceil(plan.goal?.need ?? limit)
  // Include a little of the next cycle, so the first claim is visible too.
  const zoomEnd = frozen ? firstGoal : Math.ceil(firstGoal * 1.25)
  const position = clamp(preview ?? plan.xp, 0, limit)
  const rows = phases[focus]
  const [origin, end] = zoom ?? [0, limit]
  const span = end - origin
  const toPercent = (xp: number) => (100 * (xp - origin)) / span + '%'
  const lanes = useMemo(
    () => phases.map((parts) => parts.filter((p) => p.to >= origin && p.from <= end)),
    [phases, origin, end],
  )
  const current = phaseIndex(rows, position)
  const selected = rows[current]
  const start = clamp(current - 1, 0, Math.max(0, rows.length - 3))
  const steps = rows.slice(start, start + 3)
  const actions = useMemo(
    () => ({
      skip: t('Skip', '跳过'),
      save: frozen ? t('Open · save XP', '开启 · 存 XP') : t('Save XP', '存 XP'),
      claim: frozen ? t('Open · claim', '开启 · 必得') : t('Claim', '必得'),
      target: frozen ? t('Open · select', '开启 · 选择') : t('Select', '选择'),
      missing: t('Set price', '设置价格'),
    }),
    [t, frozen],
  )
  // Keep the colored strips stable while the preview and hover cursors move.
  const goal = plan.goal?.id
  const strips = useMemo(
    () =>
      lanes.map((parts) =>
        parts.map((p, j) => {
          const start = Math.max(0, (p.from - origin) / span),
            stop = ((parts[j + 1]?.from ?? end) - origin) / span
          const size = stop - start
          const Mark = marks[p.kind]
          const styles: CSSProperties = { left: start * 100 + '%', width: size * 100 + '%' }
          return (
            <div
              key={p.from}
              style={styles}
              className={
                'phase ' + p.kind + (p.id && p.id !== goal ? ' alt' : '') + (size < 0.008 ? ' sliver' : '')
              }
              aria-hidden="true"
            >
              {size > 0.04 && (
                <span className="phase-label">
                  {p.id ? <Sprite id={p.id} size="1.45em" /> : <Mark />}
                  <span>
                    {p.id ? (
                      <>
                        <span className="phase-verb">{actions[p.kind]} </span>
                        {item(p.id)}
                      </>
                    ) : (
                      actions[p.kind]
                    )}
                  </span>
                </span>
              )}
            </div>
          )
        }),
      ),
    [lanes, origin, end, span, actions, goal, item],
  )
  const action = (p: Phase) => actions[p.kind] + (p.id ? ' ' + item(p.id) : '')
  function move(e: PointerEvent<HTMLInputElement>, index: number) {
    if (e.pointerType === 'touch' || e.buttons) return
    const box = e.currentTarget.getBoundingClientRect()
    setHover({ index, xp: origin + Math.round(clamp((e.clientX - box.left) / box.width) * span) })
  }
  function inspect(i: number, xp: number) {
    if (frozen && i !== focus) change({ focus: i })
    setHover(undefined)
    if (xp < origin || xp > end) setZoom(undefined)
    setPreview(xp)
  }
  function clearPreview() {
    setPreview(undefined)
    if (plan.xp < origin || plan.xp > end) setZoom(undefined)
  }
  const toGoal = preview === undefined && zoomEnd < limit && plan.xp <= zoomEnd
  const zoomText = zoom
    ? t('Full range', '全部范围')
    : toGoal
      ? t('Zoom to goal', '放大至目标')
      : t('Zoom here', '局部放大')
  function toggleZoom() {
    setHover(undefined)
    if (zoom) return setZoom(undefined)
    if (toGoal) return setZoom([0, zoomEnd])
    // Use a local window for dense later cycles, centered on the preview.
    const surrounding = rows[Math.min(rows.length - 1, current + 3)].to - rows[Math.max(0, current - 3)].from
    const width = Math.min(limit, Math.max(2, Math.ceil(Math.min(surrounding, firstGoal, limit / 8))))
    const left = clamp(Math.floor(position - width / 2), 0, limit - width)
    setZoom([left, left + width])
  }
  return (
    <div
      className={'timeline' + (frozen ? ' multi' : ' single')}
      aria-label={t('Strategy by XP', 'XP 分段策略')}
      role="group"
    >
      <div className="axis">
        <span className="axis-title">XP</span>
        <div className="ticks">
          {(zoom ? [0, 2, 4] : [0, 1, 2, 3, 4]).map((tick) => {
            const xp = origin + Math.round((tick * span) / 4)
            return (
              <span key={tick} style={{ left: tick * 25 + '%' }} title={number(xp) + ' XP'}>
                {zoom ? number(xp) : amount(xp)}
                {!frozen && tick === 4 && ' XP'}
              </span>
            )
          })}
        </div>
      </div>
      <div className="lanes">
        {lanes.map((parts, i) => {
          const label = frozen ? corpse(i) : t('Strategy', '策略')
          const dense = parts.length > 36
          const tip = hover?.index === i ? parts[phaseIndex(parts, hover.xp)] : undefined
          const now = parts[phaseIndex(parts, position)]
          return (
            <div className={'lane' + (i === focus ? ' focused' : '')} key={i}>
              {frozen && (
                <button
                  type="button"
                  className="lane-label"
                  aria-pressed={i === focus}
                  onClick={() => change({ focus: i })}
                >
                  {label}
                </button>
              )}
              <div className={'track' + (dense ? ' dense' : '')}>
                {strips[i]}
                <div className="track-grid" />
                {plan.xp >= origin && plan.xp <= end && (
                  <span className="you" style={{ left: toPercent(plan.xp) }} />
                )}
                {preview !== undefined && <span className="pointer" style={{ left: toPercent(position) }} />}
                {tip && hover && (
                  <div
                    className="phase-tip"
                    style={{ left: `clamp(min(50%, 135px), ${toPercent(hover.xp)}, max(50%, 100% - 135px))` }}
                  >
                    <b>{range(tip)}</b>
                    <span>{action(tip)}</span>
                  </div>
                )}
                <input
                  type="range"
                  min={origin}
                  max={end}
                  step={1}
                  value={Math.floor(position)}
                  aria-label={label + ' · ' + t('Preview XP', '预览 XP')}
                  aria-valuetext={number(position) + ' XP · ' + action(now)}
                  onPointerMove={(e) => move(e, i)}
                  onPointerLeave={() => setHover(undefined)}
                  onPointerDown={() => setHover(undefined)}
                  onChange={(e) => inspect(i, Number(e.target.value))}
                  onClick={(e) => inspect(i, Number(e.currentTarget.value))}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') clearPreview()
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>
      {!frozen && rows.length > 1 && (
        <div className="switches" role="group" aria-label={t('Nearby switching points', '附近的切换点')}>
          {steps.map((p) => {
            const Mark = marks[p.kind]
            return (
              <button
                key={p.from}
                type="button"
                className={'switch-point ' + p.kind}
                title={range(p) + ' · ' + action(p)}
                aria-pressed={p === selected}
                onClick={() => inspect(focus, p.from)}
              >
                {p.id ? <Sprite id={p.id} size="1.86em" /> : <Mark />}
                <span>
                  <span>{number(p.from)} XP</span>
                  <strong className={'interval-action ' + p.kind}>{action(p)}</strong>
                </span>
              </button>
            )
          })}
        </div>
      )}
      <div className="timeline-tools">
        <div className="phase-nav">
          <button
            type="button"
            disabled={current === 0}
            onClick={() => inspect(focus, rows[current - 1].from)}
            aria-label={t('Previous interval', '上一区间')}
          >
            <IconChevronLeft />
          </button>
          <button
            type="button"
            disabled={current === rows.length - 1}
            onClick={() => inspect(focus, rows[current + 1].from)}
            aria-label={t('Next interval', '下一区间')}
          >
            <IconChevronRight />
          </button>
        </div>
        <div className="readout" aria-live="polite">
          <span className="interval-title">
            {preview !== undefined ? t('Preview ', '预览 ') + number(position) + ' XP · ' : ''}
            {frozen ? corpse(focus) + ' · ' : ''}
            {range(selected)}
          </span>
          <span className={'interval-action ' + selected.kind}>{action(selected)}</span>
        </div>
        <div className="timeline-actions">
          {preview !== undefined && (
            <button
              type="button"
              className="inline-link preview-end"
              aria-label={t('End preview', '结束预览')}
              onClick={clearPreview}
            >
              <IconX />
              <span>{t('End preview', '结束预览')}</span>
            </button>
          )}
          {(zoom || (rows.length > 1 && limit > 2)) && (
            <button type="button" className="inline-link zoom" onClick={toggleZoom} aria-label={zoomText}>
              {zoom ? <IconZoomOut /> : <IconZoomIn />}
              <span>{zoomText}</span>
            </button>
          )}
          {selected.kind === 'missing' && (
            <button type="button" className="inline-link" onClick={() => viewMarket('unpriced')}>
              {t('Prices', '价格')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
