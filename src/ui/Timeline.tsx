import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type CSSProperties } from 'react'
import {
  IconArrowsHorizontal,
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
  packCaptions,
  openingAt,
  percentXP,
  switchPercent,
  type Opening,
  type MarkerLayout,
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
  const all = (1 << corpses.length) - 1
  const open =
    !frozen || !p.open
      ? ''
      : p.open === all
        ? t('Open all corpses', '开启全部尸体')
        : t('Open ', '开启 ') + names(p.open)
  const source = p.open & p.eligible
  const via = frozen && p.id && source ? (source === all ? t('any corpse', '任意尸体') : names(source)) : ''
  const title =
    p.kind === 'hold'
      ? t('Ready · Skip claim', '已满 · 暂缓领取')
      : via && p.kind === 'claim'
        ? t('Claim · ', '领取 · ') + via
        : frozen && open && p.kind === 'save'
          ? open
          : target
  const label =
    frozen && p.kind === 'save' && p.open === all
      ? open
      : [p.kind === 'hold' ? title : target, open].filter(Boolean).join(' · ')
  return { title, target, open, label, via, allOpen: frozen && p.open === all }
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
  row: MarkerLayout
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
  const level = (depth: number) => row.levels - depth
  return (
    <div className="switches">
      <div className="switch-row" style={{ gridTemplateRows: 'repeat(' + row.levels + ', auto)' }}>
        {row.markers
          .filter((m) => m.depth)
          .map(({ index, depth, start }) => (
            <span
              className={'riser ' + phases[index].kind}
              key={index}
              aria-hidden="true"
              style={{
                gridRow: level(depth) + 1 + ' / -1',
                marginLeft: (100 * start) / width + '%',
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
              data-level={level(depth)}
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
  const { s, data, t, preview, previewXP, page, change } = ui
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
  const layout = packMarkers(
    parts.map((p) => (p.from - origin) / span),
    width,
    gutter,
  )
  const captions = switchPercent(
    parts.map((p) => Math.max(p.from, origin)),
    limit,
  )
  const opening = {
    open: t('Open', '开启'),
    skip: t('Skip', '跳过'),
    absent: t('No spawn', '不出现'),
    excluded: t('Excluded', '已排除'),
    missing: t('Set price', '设置价格'),
    claim: t('Claim', '领取'),
  }
  const xpAndPercent = (x: number) => number(x) + ' XP · ' + percentXP(x, limit)
  const axisWidth = Math.max(1, width - gutter)
  const xPixel = (x: number) => clamp((x - origin) / span) * axisWidth
  const lanes = frozen ? corpses : ['']
  const markers = (
    <>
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
    </>
  )
  // The slider edits the bank. Top-ups are already included in the chart's
  // coordinates, so exclude them from the saved value and keep the axis aligned.
  const minimum = clamp(data.bonusXP, origin, end)
  const sliderXP = clamp(saved, minimum, end)
  const xpLabel = t('Current XP', '当前 XP')
  const dragHint = t('Drag to set your current XP', '拖动设置当前 XP')
  const sliderNote =
    minimum === end
      ? t('XP items already cover this range', '道具增加的 XP 已覆盖此区间')
      : data.bonusXP
        ? t('Includes ', '含道具增加的 ') + number(data.bonusXP) + t(' XP from items', ' XP')
        : dragHint
  return (
    <div
      className={'timeline' + (frozen ? ' frozen' : ' single') + (layout.levels > 1 ? ' dense' : '')}
      role="group"
      aria-label={t('Strategy by XP', 'XP 分段策略')}
    >
      <div ref={root} className="plot" style={{ '--gutter': gutter + 'px' } as CSSProperties}>
        <div className="annotations top" role="group" aria-label={t('Switching points', '策略切换点')}>
          <Callouts
            row={layout}
            width={width}
            phases={parts}
            current={current}
            percentages={captions}
            inspect={inspect}
            limit={limit}
            ui={ui}
            origin={origin}
          />
        </div>
        <div className="track-field">
          {lanes.map((name, row) => {
            const bands: { p: Phase; to: number; action?: Opening }[] = frozen
              ? laneAt(parts, row, ui)
              : parts.map((p) => ({ p, to: p.to }))
            const active = Math.max(
              0,
              bands.findIndex(({ to }) => Math.floor(position) <= to),
            )
            const actionNow = frozen ? openingAt(readout, row, data.events[row]) : undefined
            const captions = packCaptions(
              bands.map(({ p }) => xPixel(p.from)),
              active,
              axisWidth,
              frozen ? 86 : axisWidth < 500 ? 124 : 168,
            )
            return (
              <div
                key={name}
                className={'lane lane-' + row}
                role="group"
                aria-label={actionNow ? name + ' · ' + opening[actionNow] : phaseText(readout, ui).label}
                data-action={actionNow}
              >
                {actionNow && (
                  <div className="lane-name" title={name + ' · ' + opening[actionNow]}>
                    <img src={art(name.toLowerCase())} alt="" />
                    <span>{name}</span>
                    {width >= 780 && <span className="action-dot" aria-hidden="true" />}
                  </div>
                )}
                <div className="lane-body" aria-hidden="true">
                  <div className="track">
                    {bands.map(({ p, action, to }) => {
                      const distance = (Math.min(end, to + 1) - Math.max(origin, p.from)) / span
                      const alt = !frozen && p.id && p.id !== data.plan.goal?.id
                      return (
                        <div
                          key={p.from}
                          data-start={p.from}
                          data-end={to}
                          className={
                            'phase ' +
                            (action ?? p.kind) +
                            (alt ? ' alt' : '') +
                            (p.from === end && end === limit ? ' endpoint' : '')
                          }
                          style={{ left: percent(p.from), width: Math.max(0, distance * 100) + '%' }}
                        />
                      )
                    })}
                    {markers}
                  </div>
                  <div className="lane-labels">
                    {bands.map((band, i) => {
                      const caption = captions[i]
                      if (!caption) return null
                      const p = i === active ? readout : band.p
                      const action = i === active ? actionNow : band.action
                      const text = action
                        ? opening[action]
                        : p.kind === 'target' && p.id
                          ? ui.item(p.id)
                          : phaseText(p, ui).title
                      return (
                        <span
                          key={band.p.from}
                          className={
                            'phase-label ' + (action ?? p.kind) + (caption.short ? ' short-action' : '')
                          }
                          style={{
                            marginLeft: (100 * caption.left) / axisWidth + '%',
                            width: (100 * caption.width) / axisWidth + '%',
                          }}
                        >
                          {action === 'open' ? (
                            <IconCheck />
                          ) : action && action !== 'claim' ? (
                            <IconMinus />
                          ) : (
                            <Sprite id={typeIcon(p)} size={16} />
                          )}
                          <span>{text}</span>
                        </span>
                      )
                    })}
                  </div>
                </div>
              </div>
            )
          })}
          <div className="axis-overlay">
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
        <div className="xp-control">
          <div className="xp-caption">
            <label htmlFor="current-xp">
              <IconArrowsHorizontal size={17} aria-hidden="true" />
              {xpLabel}
              <b>{number(saved)}</b>
            </label>
            <span id="slider-note">{sliderNote}</span>
          </div>
          <div
            className="xp-rail"
            style={{ '--progress': percent(sliderXP), '--minimum': percent(minimum) } as CSSProperties}
          >
            <input
              id="current-xp"
              className="xp-slider"
              type="range"
              min={minimum}
              max={end}
              step={1}
              disabled={minimum === end}
              value={Math.round(sliderXP)}
              aria-label={xpLabel}
              title={sliderNote}
              aria-describedby="slider-note"
              aria-valuetext={xpAndPercent(sliderXP)}
              onChange={(e) => {
                setHover(undefined)
                change({ xp: Math.max(0, Number(e.currentTarget.value) - data.bonusXP) })
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') inspect()
              }}
            />
          </div>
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
      </div>
      <div className="timeline-tools">
        <div className="phase-nav">
          <button
            className="plain-btn"
            type="button"
            disabled={!index}
            onClick={() => inspect(phases[index - 1].from)}
            aria-label={t('Previous interval', '上一区间')}
          >
            <IconChevronLeft />
          </button>
          <button
            className="plain-btn"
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
