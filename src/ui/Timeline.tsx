import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type CSSProperties } from 'react'
import {
  IconCheck,
  IconMinus,
  IconChevronLeft,
  IconChevronRight,
  IconZoomIn,
  IconZoomOut,
  IconX,
} from '@tabler/icons-react'
import { clamp, type Phase, type Guide } from '../domain/strategy'
import { corpses } from '../domain/data'
import { number } from './language'
import { useResults, type UI } from './context'
import { Sprite } from './components'
import { art } from './paths'
import {
  packMarkers,
  openingAt,
  percentXP,
  switchPercent,
  type Opening,
  type MarkerRow,
} from './timelineLayout'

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
function Callouts({
  row,
  width,
  phases,
  current,
  percentages,
  inspect,
  limit,
  ui,
  origin,
}: {
  row: MarkerRow
  width: number
  phases: Phase[]
  current: Phase
  percentages: string[]
  inspect: (x: number) => void
  limit: number
  ui: UI
  origin: number
}) {
  const { t } = ui
  const wires = Math.min(46, 19 + row.markers.filter((m) => Math.abs(m.start - m.anchor) > 4).length * 4)
  const level = (depth: number) => (row.below ? 1 + depth : row.levels - depth)
  return (
    <div className={'switches' + (row.below ? ' below' : ' above')}>
      <div className="switch-row" style={{ gridTemplateRows: 'repeat(' + row.levels + ',1fr)' }}>
        {row.markers
          .filter((m) => m.depth)
          .map(({ index, depth, left, start }) => (
            <span
              className={'riser ' + phases[index].kind}
              key={index}
              aria-hidden="true"
              style={{
                gridRow: row.below ? '1 / ' + (level(depth) + 1) : level(depth) + ' / -1',
                marginLeft: (100 * start) / width + '%',
                width: (100 * (left - start)) / width + '%',
              }}
            />
          ))}
        {row.markers.map(({ index, left, width: card, depth }) => {
          const p = phases[index]
          const a = phaseText(p, ui)
          const at = Math.max(origin, p.from)
          const label = number(at) + ' XP · ' + percentages[index] + ' · ' + a.label
          return (
            <button
              key={p.from}
              type="button"
              className={'switch-point ' + p.kind + (card < 184 ? ' narrow' : '')}
              style={{
                gridRow: level(depth),
                width: (100 * card) / width + '%',
                marginLeft: (100 * left) / width + '%',
              }}
              aria-pressed={p === current}
              title={range(p) + ' · ' + a.label}
              aria-label={label}
              data-start={at}
              onClick={() => inspect(at)}
            >
              <span className="switch-position">
                <b>{percentages[index]}</b>
                <span>{number(at)} XP</span>
              </span>
              <span className="switch-text">
                <Sprite id={typeIcon(p)} size={32} />
                <strong>{a.open && (p.kind === 'save' || p.kind === 'target') ? a.label : a.title}</strong>
              </span>
              {p.from < origin && <small>{t('In progress', '区间内')}</small>}
            </button>
          )
        })}
      </div>
      <svg aria-hidden="true" className="leaders" width="100%" height={wires}>
        {row.markers.map(({ index, start, anchor }, ordinal) => {
          const p = phases[index]
          const dx = anchor - start
          // Endpoints and tight clusters get individual elbow paths. Most
          // connectors run straight down to the true position on the XP axis.
          const order = dx > 0 ? row.markers.length - 1 - ordinal : ordinal
          const bend = 5 + ((wires - 10) * order) / Math.max(1, row.markers.length - 1)
          return (
            <g
              key={p.from}
              data-start={Math.max(origin, p.from)}
              className={p.kind + (p === current ? ' active' : '')}
            >
              {/* Only the leader bends scale with the available vertical space. */}
              <svg overflow="visible" viewBox={'0 0 ' + width + ' ' + wires} preserveAspectRatio="none">
                <path
                  vectorEffect="non-scaling-stroke"
                  d={'M ' + start + ' 0 V ' + bend + ' H ' + anchor + ' V ' + wires}
                />
              </svg>
              <circle cx={(anchor / width) * 100 + '%'} cy="100%" r={p.from === limit ? 3.5 : 3} />
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function laneAt(parts: Phase[], row: number, ui: ReturnType<typeof useResults>) {
  const event = ui.data.events[row]
  const states: { p: Phase; action: Opening; to: number }[] = []
  for (const p of parts) {
    const action = openingAt(p, row, event)
    const last = states.at(-1)
    if (last?.action === action) last.to = p.to
    else states.push({ p, action, to: p.to })
  }
  return states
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
  const root = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(960)
  useLayoutEffect(() => {
    const el = root.current!
    const resize = () => setWidth(Math.max(el.clientWidth, 1))
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const gutter = frozen ? (width >= 780 ? 123 : width >= 500 ? 104 : width >= 338 ? 84 : 66) : 0
  const rows = packMarkers(
    parts.map((p) => (p.from - origin) / span),
    width,
    gutter,
  )
  const captions = switchPercent(
    parts.map((p) => Math.max(p.from, origin)),
    limit,
  )
  const annotations = (below: boolean) =>
    rows
      .filter((row) => row.below === below)
      .map((row, idx) => (
        <Callouts
          key={idx}
          row={row}
          width={width}
          phases={parts}
          current={current}
          percentages={captions}
          inspect={inspect}
          limit={limit}
          ui={ui}
          origin={origin}
        />
      ))
  const opening = {
    open: t('Open', '开启'),
    skip: t('Skip', '跳过'),
    absent: t('No spawn', '不出现'),
    excluded: t('Excluded', '已排除'),
    missing: t('Set price', '设置价格'),
    claim: t('Claim', '领取'),
  }
  const xpAndPercent = (x: number) => number(x) + ' XP · ' + percentXP(x, limit)
  // Keep the text centred whenever possible. A saved or preview cursor near
  // the middle of a phase should never slice through its icon or action.
  const axisWidth = width - gutter
  const xPixel = (x: number) => clamp((x - origin) / span) * axisWidth
  const cursors = [Math.min(limit, saved), previewXP]
    .filter((x): x is number => x !== undefined && x >= origin && x <= end)
    .map((x) => clamp(xPixel(x), 3, axisWidth - 4))
  const dividers = [...cursors, ...parts.map((p) => xPixel(p.from))].sort((a, b) => a - b)
  const cursorX = clamp(xPixel(position), 3, axisWidth - 4)
  const before = cursorX > axisWidth / 2
  const badgeStart = before ? cursorX - 76 : cursorX
  const badgeEnd = before ? cursorX : cursorX + 76
  function labelStyle(from: number, distance: number, withBadge = false): CSSProperties | undefined {
    const size = distance * axisWidth
    if (size <= (frozen ? 90 : 126)) return
    const start = xPixel(from)
    const cuts = withBadge ? [...dividers, badgeStart, badgeEnd].sort((a, b) => a - b) : dividers
    const gaps = [0, ...cuts.map((x) => x - start).filter((x) => x > 0 && x < size), size]
    let left = 0,
      right = 0
    for (let i = 1; i < gaps.length; i++) {
      if (withBadge && gaps[i - 1] + start < badgeEnd - 0.01 && gaps[i] + start > badgeStart + 0.01) continue
      if (gaps[i] - gaps[i - 1] > right - left) {
        left = gaps[i - 1]
        right = gaps[i]
      }
    }
    if (right - left < (frozen ? 69 : 92)) return
    return {
      maxWidth: right - left - 8,
      '--label-left': left + 4 - size / 2 + 'px',
      '--label-right': right - 4 - size / 2 + 'px',
    } as CSSProperties
  }
  return (
    <div
      className={'timeline' + (frozen ? ' frozen' : ' single')}
      role="group"
      aria-label={t('Strategy by XP', 'XP 分段策略')}
    >
      <div ref={root} className="plot" style={{ '--gutter': gutter + 'px' } as CSSProperties}>
        <div className="annotations top" role="group" aria-label={t('Switching points', '策略切换点')}>
          {annotations(false)}
        </div>
        <div className="track-field">
          {frozen ? (
            corpses.map((name, i) => {
              const states = laneAt(parts, i, ui)
              const event = data.events[i]
              const currentAction = openingAt(readout, i, event)
              // A claim can occupy a single XP. Give short actions a readable
              // pointer label without enlarging their actual time span.
              const activeRun = states.find(({ p, to }) => position >= p.from && Math.floor(position) <= to)
              const badge =
                activeRun &&
                (activeRun.action !== currentAction ||
                  xPixel(activeRun.to + 1) - xPixel(activeRun.p.from) <= 90)
              return (
                <div
                  key={name}
                  className={'lane lane-' + i}
                  role="group"
                  aria-label={name + ' · ' + opening[currentAction]}
                  data-action={currentAction}
                >
                  <div className="lane-name" title={name + ' · ' + opening[currentAction]}>
                    <img src={art(name.toLowerCase())} alt="" />
                    <span>{name}</span>
                    {width >= 780 && <span className="action-dot" aria-hidden="true" />}
                  </div>
                  <div className="track">
                    {states.map(({ p, action, to }) => {
                      const distance = (Math.min(end, to + 1) - Math.max(origin, p.from)) / span
                      const label = labelStyle(p.from, distance, badge)
                      const terminal = p.from === end && end === limit
                      return (
                        <div
                          key={p.from}
                          data-start={p.from}
                          data-end={to}
                          className={'phase ' + action + (terminal ? ' endpoint' : '')}
                          style={{ left: percent(p.from), width: distance * 100 + '%' }}
                        >
                          {label && (
                            <span className="phase-label" style={label}>
                              {action === 'open' ? (
                                <IconCheck />
                              ) : action === 'claim' ? (
                                <Sprite id={typeIcon(p)} size={16} />
                              ) : (
                                <IconMinus />
                              )}
                              <span>{opening[action]}</span>
                            </span>
                          )}
                        </div>
                      )
                    })}
                    {badge && (
                      <span
                        className={'short-action ' + (before ? 'before' : 'after')}
                        style={{ '--marker': pointer(position) } as CSSProperties}
                        aria-hidden="true"
                      >
                        {opening[currentAction]}
                      </span>
                    )}
                  </div>
                </div>
              )
            })
          ) : (
            <div className="lane">
              <div className="track">
                {parts.map((p, i) => {
                  const last = parts[i + 1]?.from ?? end
                  const distance = (last - Math.max(p.from, origin)) / span
                  const label = labelStyle(p.from, distance)
                  return (
                    <div
                      key={p.from}
                      data-start={p.from}
                      className={
                        'phase ' +
                        p.kind +
                        (p.id && p.id !== data.plan.goal?.id ? ' alt' : '') +
                        (p.from === end && end === limit ? ' endpoint' : '')
                      }
                      style={{ left: percent(p.from), width: Math.max(0, distance * 100) + '%' }}
                    >
                      {label && (
                        <span className="phase-label" style={label}>
                          <Sprite id={typeIcon(p)} size={32} />
                          <span>{p.kind === 'target' && p.id ? ui.item(p.id) : phaseText(p, ui).title}</span>
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          <div className="axis-overlay">
            <div className="track-grid" />
            {parts.map(
              (p) =>
                p.from > origin &&
                p.from < end && <span key={p.from} className="switch-line" style={{ left: percent(p.from) }} />,
            )}
            {Math.min(limit, saved) >= origin && Math.min(limit, saved) <= end && (
              <span className="you" style={{ left: pointer(saved) }} />
            )}
            {previewXP !== undefined && <span className="pointer" style={{ left: pointer(position) }} />}
            {tip && hover !== undefined && (
              <span
                className="phase-tip"
                style={{ left: 'clamp(min(50%, 148px), ' + percent(hover) + ', max(50%, 100% - 148px))' }}
              >
                <b>{xpAndPercent(hover)}</b>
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
              aria-valuetext={xpAndPercent(position) + ' · ' + phaseText(readout, ui).label}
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
        </div>
        <div className="annotations bottom">{annotations(true)}</div>
        <div className={'ticks' + (zoom ? ' zoomed' : '')} aria-hidden="true">
          {[0, 1, 2, 3, 4].map((tick) => {
            const x = origin + Math.round((tick * span) / 4)
            return (
              <span className="tick-text" key={tick} title={xpAndPercent(x)}>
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
              ? t('Preview', '预览') + ' · ' + xpAndPercent(position)
              : matches
                ? range(current)
                : xpAndPercent(actual.from)}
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
    </div>
  )
}
