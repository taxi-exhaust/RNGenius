import { useEffect, useState, type PointerEvent } from 'react'
import { IconChevronLeft, IconChevronRight, IconZoomIn, IconZoomOut, IconX } from '@tabler/icons-react'
import { clamp, type Phase, type Guide } from '../domain/strategy'
import { corpses } from '../domain/data'
import { number } from './language'
import { useResults, type UI } from './context'
import { Sprite } from './components'

export const range = ({ from, to }: Phase) => number(from) + (from === to ? '' : ' – ' + number(to)) + ' XP'
export function phaseText(p: Phase, { t, item, page }: UI) {
  const names = (bits: number) => corpses.filter((_, i) => bits & (1 << i)).join(' + ')
  const frozen = page === 'frozen-corpses'
  const action = {
    skip: t('Skip all', '全部跳过'),
    missing: t('Set price', '设置价格'),
    save: t('Save XP', '保留 XP'),
    target: t('Select', '选择'),
    claim: t('Claim', '领取'),
    hold: t('Ready', '已满'),
  }[p.kind]
  const target = p.id ? action + ' ' + item(p.id) : action
  const open = frozen && p.open ? t('Open ', '开启 ') + names(p.open) : ''
  const via = frozen && p.id && p.open & p.eligible ? names(p.open & p.eligible) : ''
  const title =
    p.kind === 'hold'
      ? t('Ready · Skip claim', '已满 · 暂缓领取')
      : via && p.kind === 'claim'
        ? t('Claim · ', '领取 · ') + via
        : frozen && open && p.kind === 'save'
          ? open
          : target
  const detail =
    p.kind === 'hold'
      ? t('Cost exceeds value', '成本高于收益')
      : frozen && p.kind === 'save'
        ? action
        : via && p.kind === 'claim'
          ? item(p.id!)
          : via
            ? t('From ', '来自 ') + via
            : ''
  const label = [p.kind === 'hold' ? title : target, open].filter(Boolean).join(' · ')
  return { title, target, detail, open, label, via }
}
const typeIcon = (p: Phase) =>
  p.id ?? (p.kind === 'save' ? 'EXP_BOTTLE' : p.kind === 'missing' ? 'COINS' : 'CLOCK')
export function findPhase(phases: Phase[], x: number) {
  return Math.max(
    0,
    phases.findIndex((p) => Math.floor(x) >= p.from && Math.floor(x) <= p.to),
  )
}
export function Timeline({ guide }: { guide: Guide }) {
  const ui = useResults()
  const { s, data, t, preview, previewXP, page } = ui
  const frozen = page === 'frozen-corpses'
  const [zoom, setZoom] = useState<[number, number]>()
  const [hover, setHover] = useState<number>()
  const { limit, phases } = guide
  const saved = s.xp + data.bonusXP
  const position = clamp(previewXP ?? saved, 0, limit)
  const [origin, end] = zoom ?? [0, limit]
  // The hero badge and All ranges can also move the preview. Never leave
  // the active XP outside a zoomed slider's accessible range.
  useEffect(() => {
    if (zoom && (position < zoom[0] || position > zoom[1])) {
      setHover(undefined)
      setZoom(undefined)
    }
  }, [position, zoom])
  const span = end - origin
  const percent = (x: number) => 100 * clamp((x - origin) / span) + '%'
  const pointer = (x: number) => 'clamp(3px, ' + percent(x) + ', 100% - 4px)'
  const parts = phases.filter((p) => p.to >= origin && p.from <= end)
  const index = findPhase(phases, position)
  const current = phases[index]
  const actual = data.plan.phase
  const readout = actual.from === (previewXP ?? saved) ? actual : current
  const matches = readout.kind === current.kind && readout.id === current.id && readout.open === current.open
  // Keep the 100% decision visible even when the last several switches
  // are less than one pixel apart. The full list is in All ranges.
  const start = clamp(index - 1, 0, Math.max(0, phases.length - 4))
  const steps = [...phases.slice(start, Math.min(start + 3, phases.length - 1)), phases[phases.length - 1]]
  const tip = hover === undefined ? undefined : phases[findPhase(phases, hover)]
  function inspect(x?: number) {
    setHover(undefined)
    const next = x ?? Math.min(limit, saved)
    if (next < origin || next > end) setZoom(undefined)
    preview(x)
  }
  function move(e: PointerEvent<HTMLInputElement>) {
    if (e.pointerType === 'touch' || e.buttons) return
    const box = e.currentTarget.getBoundingClientRect()
    setHover(origin + Math.round(clamp((e.clientX - box.left) / box.width) * span))
  }
  function toggleZoom() {
    setHover(undefined)
    if (zoom) return setZoom(undefined)
    // Give short decisions room for a readable label, including the final
    // opening before a 100% guarantee that's only a few XP away.
    const band = current.from === limit && index > 0 ? phases[index - 1] : current
    const width = Math.min(limit, Math.max(4, Math.min(Math.ceil(limit / 8), 3 * (band.to - band.from + 1))))
    const left = clamp(Math.round(position - width / 2), 0, limit - width)
    setZoom([left, left + width])
  }
  const zoomLabel = zoom ? t('Full range', '全部范围') : t('Zoom here', '局部放大')
  const previewLabel = t('Preview XP', '预览 XP')
  return (
    <div className="timeline" role="group" aria-label={t('Strategy by XP', 'XP 分段策略')}>
      <div className="lane">
        <div className="track">
          {parts.map((p, i) => {
            const last = parts[i + 1]?.from ?? end
            const width = (last - Math.max(p.from, origin)) / span
            return (
              <div
                key={p.from}
                aria-hidden="true"
                className={
                  'phase ' +
                  p.kind +
                  (p.id && p.id !== data.plan.goal?.id ? ' alt' : '') +
                  (width < 0.01 ? ' sliver' : '') +
                  (p.from === end ? ' endpoint' : '') +
                  (i % 2 ? ' alternating' : '')
                }
                style={{ left: percent(p.from), width: Math.max(0, width * 100) + '%' }}
              >
                {width > 0.13 && (
                  <span className="phase-label">
                    <Sprite id={typeIcon(p)} size={16} />
                    <span>{phaseText(p, ui).title}</span>
                  </span>
                )}
              </div>
            )
          })}
          <div className="track-grid" />
          {Math.min(limit, saved) >= origin && Math.min(limit, saved) <= end && (
            <span className="you" style={{ left: pointer(saved) }} />
          )}
          {previewXP !== undefined && <span className="pointer" style={{ left: pointer(position) }} />}
          {tip && hover !== undefined && (
            <span
              className="phase-tip"
              style={{ left: 'clamp(min(50%, 146px), ' + percent(hover) + ', max(50%, 100% - 146px))' }}
            >
              <b>{range(tip)}</b>
              <span>{phaseText(tip, ui).label}</span>
            </span>
          )}
          <input
            type="range"
            min={origin}
            max={end}
            step={1}
            value={Math.floor(position)}
            aria-label={previewLabel}
            aria-valuetext={number(position) + ' XP · ' + phaseText(current, ui).label}
            onPointerMove={move}
            onPointerLeave={() => setHover(undefined)}
            onPointerDown={() => setHover(undefined)}
            onChange={(e) => inspect(Number(e.target.value))}
            onClick={(e) => inspect(Number(e.currentTarget.value))}
            onKeyDown={(e) => {
              if (e.key === 'Escape') inspect()
            }}
          />
        </div>
        <div className={'ticks' + (zoom ? ' zoomed' : '')} aria-hidden="true">
          {[0, 1, 2, 3, 4].map((tick) => {
            const x = origin + Math.round((tick * span) / 4)
            return (
              <span className="tick-text" key={tick} title={number(x) + ' XP'}>
                {zoom ? number(x) : tick * 25 + '%'}
              </span>
            )
          })}
        </div>
      </div>
      <div className="timeline-tools">
        <div className="phase-nav">
          <button
            type="button"
            disabled={!index}
            onClick={() => inspect(phases[index - 1].from)}
            aria-label={t('Previous interval', '上一区间')}
          >
            <IconChevronLeft />
          </button>
          <button
            type="button"
            disabled={index >= phases.length - 1}
            onClick={() => inspect(phases[index + 1].from)}
            aria-label={t('Next interval', '下一区间')}
          >
            <IconChevronRight />
          </button>
        </div>
        <div className="readout" aria-live="polite">
          <span>
            {previewXP !== undefined
              ? t('Preview', '预览') + ' · ' + number(position) + ' XP'
              : matches
                ? range(current)
                : number(actual.from) + ' XP'}
          </span>
          <b className="interval-action">{phaseText(readout, ui).label}</b>
        </div>
        <div className="timeline-actions">
          {previewXP !== undefined && (
            <button
              type="button"
              className="inline-link preview-end"
              aria-label={t('End preview', '结束预览')}
              onClick={() => inspect()}
            >
              <IconX />
              <span>{t('End preview', '结束预览')}</span>
            </button>
          )}
          {limit > 2 && (
            <button type="button" className="inline-link zoom" onClick={toggleZoom} aria-label={zoomLabel}>
              {zoom ? <IconZoomOut /> : <IconZoomIn />}
              <span>{zoomLabel}</span>
            </button>
          )}
        </div>
      </div>
      <div
        className={'switches' + (steps.length === 4 ? ' four' : '')}
        role="group"
        aria-label={t('Switching points', '策略切换点')}
      >
        {steps.map((p) => {
          const { title, detail, label } = phaseText(p, ui)
          const gap = p === phases.at(-1) && phases.length > start + steps.length
          return (
            <button
              key={p.from}
              type="button"
              title={range(p) + ' · ' + label}
              aria-label={number(p.from) + ' XP · ' + label}
              aria-pressed={p === current}
              className={'switch-point ' + p.kind + (gap ? ' jump' : '')}
              onClick={() => inspect(p.from)}
            >
              <Sprite id={typeIcon(p)} size={32} />
              <span className="switch-text">
                <span>
                  {number(p.from)} XP{p.from === limit && <em>100%</em>}
                </span>
                <strong>
                  {gap ? '… ' : ''}
                  {title}
                </strong>
                {frozen && detail && <span className="switch-detail">{detail}</span>}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
