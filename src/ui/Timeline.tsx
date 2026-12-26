import { redistributeIntervals } from '../domain/intervals'
import {
  useMemo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type CSSProperties,
} from 'react'
import {
  IconCheck,
  IconMinus,
  IconChevronLeft,
  IconChevronRight,
  IconZoomIn,
  IconZoomOut,
} from '@tabler/icons-react'
import { clamp, type Phase, type Guide } from '../domain/strategy'
import { ANANKE_ID, ANANKE_XP } from '../domain/ananke'
import { corpses } from '../domain/data'
import { number } from './language'
import { useResults, type UI } from './context'
import { Sprite } from './components'
import { art } from './paths'
import {
  packMarkers,
  packCaptions,
  extendedTicks,
  openingAt,
  percentXP,
  switchPercent,
  type Opening,
  type MarkerLayout,
} from './timelineLayout'

type Interval = Pick<Phase, 'from' | 'to'>
export const range = ({ from, to }: Interval) => number(from) + (from === to ? '' : ' – ' + number(to)) + ' XP'

// A chart band may extend across the original guarantee. The threshold
// is already in axis XP, before any recommended Ananke Feathers.
function atXP(phase: Phase, xp: number): Phase {
  return phase.kind === 'target' && phase.claimAt !== undefined && xp >= phase.claimAt
    ? { ...phase, kind: 'claim' }
    : phase
}

export function claimHint(phase: Phase, { t, page }: UI) {
  if (phase.claimAt === undefined) return ''
  const xp = number(phase.claimAt) + ' XP'
  if (page === 'experimentation')
    return phase.feathers
      ? t('From ' + xp + ', top up and match', xp + ' 起可补满后配对')
      : t('Guaranteed pair from ' + xp, xp + ' 起必出目标牌，需配对')
  if (page === 'catacombs') return t('Guaranteed from ' + xp, xp + ' 起保底出现')
  return t('Claim from ' + xp, xp + ' 起可领取')
}

function kismetText(p: Phase, { t }: UI) {
  if (!p.kismet) return t('No Kismet Feather', '不使用 Kismet Feather')
  return t(
    'Use a Kismet Feather only when the expected gain exceeds its cost. Check the net profit cutoff for your XP.',
    '只有重抽的期望增益超过羽毛成本时才用 Kismet。请按当前 XP 查看首抽净利润门槛。',
  )
}

export function KismetNote({ phase, ui, compact = false }: { phase: Phase; ui: UI; compact?: boolean }) {
  if (ui.page !== 'catacombs') return null
  const detail = kismetText(phase, ui)
  return (
    <span className={'kismet-note' + (phase.kismet ? ' reroll' : '')} title={detail}>
      <Sprite id="KISMET_FEATHER" size={16} />
      {compact
        ? phase.kismet
          ? ui.t('Kismet below cutoff', '低于门槛才用 Kismet')
          : ui.t('No Kismet', '不用 Kismet')
        : detail}
    </span>
  )
}

function anankeText(p: Phase, { t }: UI) {
  const count = p.feathers ?? 0
  const label = count ? 'Ananke × ' + number(count) : t('No Ananke', '不用 Ananke')
  const detail = count
    ? label + ' · +' + number(count * ANANKE_XP) + t(' XP before the experiment', ' XP（实验前）')
    : label
  return { label, detail }
}

export function AnankeNote({ phase, ui, expanded = false }: { phase: Phase; ui: UI; expanded?: boolean }) {
  if (ui.page !== 'experimentation') return null
  const { label, detail } = anankeText(phase, ui)
  return (
    <span
      className={'ananke-note' + (phase.feathers ? ' boost' : '')}
      data-feathers={phase.feathers ?? 0}
      title={detail}
    >
      <Sprite id={ANANKE_ID} />
      {expanded ? detail : label}
    </span>
  )
}

function description(p: Phase, ui: UI) {
  const text = phaseText(p, ui).label
  if (ui.page === 'experimentation') return anankeText(p, ui).detail + ' · ' + text
  return ui.page === 'catacombs' ? text + ' · ' + kismetText(p, ui) : text
}

export function phaseText(p: Phase, { t, item, page }: UI) {
  const names = (bits: number) => corpses.filter((_, i) => bits & (1 << i)).join(' + ')
  const frozen = page === 'frozen-corpses'
  const action = {
    skip: t('Skip all', '全部跳过'),
    missing: t('Set price', '设置价格'),
    save: t('Save XP', '保留 XP'),
    target: t('Select', '选择'),
    claim:
      page === 'experimentation'
        ? p.feathers
          ? t('Fill meter, then match', '补满后配对')
          : t('Match', '配对领取')
        : page === 'catacombs'
          ? t('Guaranteed', '保底出现')
          : t('Claim', '领取'),
    hold: t('Ready', '已满'),
  }[p.kind]
  function choices(byType: string[]) {
    const groups = new Map<string, number>()
    for (const [i, id] of byType.entries()) {
      if (!(p.open & (1 << i))) continue
      groups.set(id, (groups.get(id) ?? 0) | (1 << i))
    }
    return [...groups]
      .map(([id, bits]) => {
        const verb = (p.claims ?? 0) & bits ? t('Claim ', '领取 ') : t('Select ', '选择 ')
        return names(bits) + ' · ' + (id ? verb + item(id) : t('Save XP', '保留 XP'))
      })
      .join(' / ')
  }
  const target = p.byType ? choices(p.byType) : p.id ? action + ' ' + item(p.id) : action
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
  const label = p.byType
    ? target
    : frozen && p.kind === 'save' && p.open === all
      ? open
      : [p.kind === 'hold' ? title : target, open].filter(Boolean).join(' · ')
  return { title, target, open, label, via, allOpen: frozen && p.open === all }
}
const typeIcon = (p: Phase) =>
  p.id ??
  p.byType?.find(Boolean) ??
  (p.kind === 'save' ? 'EXP_BOTTLE' : p.kind === 'missing' ? 'COINS' : 'CLOCK')
function containsXP(p: Interval, x: number) {
  return x >= p.from && x < p.to + 1
}
function Callouts({
  row,
  width,
  parts,
  current,
  readout,
  percentages,
  setPosition,
  limit,
  ui,
  origin,
}: {
  row: MarkerLayout
  width: number
  parts: Phase[]
  current?: Phase
  readout: Phase
  percentages: string[]
  setPosition: (x: number) => void
  limit: number
  ui: ReturnType<typeof useResults>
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
              className={'riser ' + parts[index].kind}
              key={index}
              aria-hidden="true"
              style={{
                gridRow: level(depth) + 1 + ' / -1',
                marginLeft: (100 * start) / width + '%',
              }}
            />
          ))}
        {row.markers.map(({ index, left, width: card, depth }) => {
          const phase = parts[index]
          const active = phase === current
          const p = active ? readout : phase
          const a = phaseText(p, ui)
          const hint = claimHint(phase, ui)
          const detail = [description(p, ui), hint].filter(Boolean).join(' · ')
          return (
            <button
              key={phase.from}
              type="button"
              className={'switch-point switch-card ' + p.kind + (card < 184 ? ' narrow' : '')}
              style={{
                gridRow: level(depth),
                width: (100 * card) / width + '%',
                marginLeft: (100 * left) / width + '%',
              }}
              disabled={phase.to < Math.floor(ui.data.bonusXP)}
              aria-pressed={active}
              title={range(phase) + ' · ' + detail}
              aria-label={number(phase.from) + ' XP · ' + percentages[index] + ' · ' + detail}
              data-level={level(depth)}
              data-start={Math.max(origin, phase.from)}
              data-from={phase.from}
              onClick={() => setPosition(phase.from)}
            >
              <span className="switch-position">
                <b>{percentages[index]}</b>
                <span>{number(phase.from)} XP</span>
              </span>
              <AnankeNote phase={p} ui={ui} />
              <span className="switch-text">
                <Sprite id={typeIcon(p)} size={32} />
                <strong>
                  {active && hint && p.kind === 'claim' && t('Now · ', '当前 · ')}
                  {p.byType
                    ? t('Choose by type', '按类型选择')
                    : a.open && (p.kind === 'save' || p.kind === 'target' || hint)
                      ? a.label
                      : a.title}
                </strong>
              </span>
              {hint && <small className="claim-at">{hint}</small>}
              <KismetNote phase={p} ui={ui} compact />
              {phase.from < origin && <small>{t('Starts before this view', '起点在当前视野左侧')}</small>}
            </button>
          )
        })}
      </div>
      <svg aria-hidden="true" className="leaders" width="100%" height={wires}>
        {row.markers.map(({ index, start, anchor }, ordinal) => {
          const p = parts[index]
          const dx = anchor - start
          // Endpoints and tight clusters get individual elbow paths. Most
          // connectors run straight down to the true position on the XP axis.
          const order = dx > 0 ? row.markers.length - 1 - ordinal : ordinal
          const bend = 5 + ((wires - 10) * order) / Math.max(1, row.markers.length - 1)
          return (
            <g
              key={p.from}
              data-start={Math.max(origin, p.from)}
              className={p === current ? readout.kind + ' active' : p.kind}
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

type Band = Phase & { action?: Opening }
function laneAt(parts: Phase[], row: number, ui: ReturnType<typeof useResults>, limit: number) {
  const event = ui.data.events[row]
  const states: Band[] = []
  for (const phase of parts) {
    const action = openingAt(phase, row, event)
    const last = states.at(-1)
    if (
      last?.action === action &&
      phase.from !== limit &&
      phase.claimAt === undefined &&
      last.claimAt === undefined
    )
      last.to = phase.to
    else states.push({ ...phase, action })
  }
  return states
}

export function Timeline({ guide }: { guide: Guide }) {
  const ui = useResults()
  const { s, data, t, page, change } = ui
  const frozen = page === 'frozen-corpses'
  const [zoom, setZoom] = useState<[number, number]>()
  const [hover, setHover] = useState<number>()
  const { limit, scale } = guide
  const { phases, discarded } = useMemo(() => {
    const chart = redistributeIntervals(guide.phases, limit, s.discardPercent, scale)
    for (const p of chart.phases) {
      if (p.sourceFrom === undefined || !p.id || (p.kind !== 'target' && p.kind !== 'claim')) continue
      const goal = data.drops[p.id]
      if (!goal?.need) continue
      const at = Math.ceil(goal.need - (p.feathers ?? 0) * ANANKE_XP)
      p.kind = p.from >= at ? 'claim' : 'target'
      if (p.from < at && at <= p.to) p.claimAt = at
    }
    return chart
  }, [guide, limit, scale, s.discardPercent, data.drops])
  const saved = s.xp + data.bonusXP
  const beyond = saved > limit
  const position = clamp(saved, 0, limit)
  const [origin, end] = zoom ?? [0, limit]
  // An exact entry or a range selection can move XP outside the zoomed view.
  useEffect(() => {
    if (zoom && (position < zoom[0] || position > zoom[1])) {
      setHover(undefined)
      setZoom(undefined)
    }
  }, [position, zoom])
  const span = end - origin
  const percent = (x: number) => 100 * clamp((x - origin) / span) + '%'
  const inView = (p: Interval) => p.to >= origin && p.from <= end
  const parts = phases.filter(inView)
  const index = phases.findIndex((p) => containsXP(p, position))
  const current = phases[index]
  const previous = phases[beyond ? index : index - 1]
  const next = phases[index + 1]
  // The readout, hover and accessible value use the original intervals.
  // Never paint a whole simplified band with the action at the cursor.
  const mapped = atXP(current, position)
  const original = guide.phases.find((p) => containsXP(p, position))!
  const actual = data.plan.phase
  const readout = actual.from === saved ? actual : original
  const matches =
    saved <= limit &&
    readout.kind === original.kind &&
    readout.id === original.id &&
    readout.open === original.open &&
    readout.eligible === original.eligible &&
    readout.byType?.join() === original.byType?.join() &&
    readout.claims === original.claims &&
    readout.kismet === original.kismet &&
    readout.feathers === original.feathers
  const tip = hover === undefined ? undefined : guide.phases.find((p) => containsXP(p, hover))
  function setPosition(x: number) {
    setHover(undefined)
    if (x < origin || x > end) setZoom(undefined)
    change({ xp: Math.max(0, x - data.bonusXP) })
  }
  function move(e: PointerEvent<HTMLInputElement>) {
    if (e.pointerType === 'touch' || e.buttons) return
    const box = e.currentTarget.parentElement!.getBoundingClientRect()
    const x = Math.max(minimum, origin + Math.round(clamp((e.clientX - box.left) / box.width) * span))
    const same = containsXP(original, x)
    setHover(same && Math.abs(xPixel(x) - xPixel(position)) < 14 ? undefined : x)
  }
  function toggleZoom() {
    setHover(undefined)
    if (zoom) return setZoom(undefined)
    const band = position === limit && previous ? previous : current
    const width = Math.min(limit, Math.max(4, Math.min(Math.ceil(limit / 8), 3 * (band.to - band.from + 1))))
    const left = clamp(Math.round(position - width / 2), 0, limit - width)
    setZoom([left, left + width])
  }
  const zoomLabel = zoom ? t('Full range', '全部范围') : t('Zoom here', '局部放大')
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
    parts.map((p) => p.from),
    scale,
  )
  const opening = {
    open: t('Open', '开启'),
    skip: t('Skip', '跳过'),
    absent: t('No spawn', '不出现'),
    excluded: t('Excluded', '已排除'),
    missing: t('Set price', '设置价格'),
    claim: t('Claim', '领取'),
  }
  const xpAndPercent = (x: number) => number(x) + ' XP · ' + percentXP(x, scale)
  const axisWidth = Math.max(1, width - gutter)
  const xPixel = (x: number) => clamp((x - origin) / span) * axisWidth
  const ticks = !zoom && limit > scale ? extendedTicks(scale, limit, axisWidth) : undefined
  const lanes = frozen ? corpses : ['']
  const markers = (
    <>
      {ticks ? (
        ticks.map(
          (x) =>
            x !== scale &&
            x > 0 && <span key={x} className="switch-line grid-line" style={{ left: percent(x) }} />,
        )
      ) : (
        <div className="track-grid" />
      )}
      {page === 'experimentation' &&
        parts.map((p) => {
          if (!p.feathers) return null
          const distance = (Math.min(end, p.to + 1) - Math.max(origin, p.from)) / span
          return (
            <span
              key={p.from}
              className="ananke-mark"
              data-feathers={p.feathers}
              style={{ left: percent(p.from), width: 100 * distance + '%' }}
            />
          )
        })}
      {parts.map(
        (p) =>
          p.from > origin &&
          p.from < end && <span key={p.from} className="switch-line" style={{ left: percent(p.from) }} />,
      )}
      {scale < limit && origin <= scale && scale <= end && (
        <span className="reference-line" style={{ left: percent(scale) }} />
      )}
    </>
  )
  // The slider edits the bank. The axis includes selected RNG Juice, but
  // recommended Ananke Feathers are a future action and never move the marker.
  const minimum = clamp(data.bonusXP, origin, end)
  const sliderXP = clamp(saved, minimum, end)
  const xpLabel = t('Current XP', '当前 XP')
  const sliderNote =
    minimum === end
      ? t('XP items already cover this range', '道具增加的 XP 已覆盖此区间')
      : data.bonusXP
        ? t('Includes ', '含道具增加的 ') + number(data.bonusXP) + t(' XP from items', ' XP')
        : undefined
  return (
    <div
      className={'timeline' + (frozen ? ' frozen' : ' single') + (layout.levels > 1 ? ' dense' : '')}
      role="group"
      style={{ '--gutter': gutter + 'px' } as CSSProperties}
      aria-label={t('Strategy by XP', 'XP 分段策略')}
    >
      <div ref={root} className="plot">
        <div className="annotations top" role="group" aria-label={t('Switching points', '策略切换点')}>
          <Callouts
            row={layout}
            width={width}
            parts={parts}
            current={beyond ? undefined : current}
            readout={mapped}
            percentages={captions}
            setPosition={setPosition}
            limit={limit}
            ui={ui}
            origin={origin}
          />
        </div>
        <div className="track-field">
          {lanes.map((name, row) => {
            const bands: Band[] = frozen ? laneAt(parts, row, ui, limit) : parts
            const active = Math.max(
              0,
              bands.findIndex((band) => containsXP(band, position)),
            )
            const actionNow = frozen ? openingAt(readout, row, data.events[row]) : undefined
            const captions = packCaptions(
              bands.map(({ from }) => xPixel(from)),
              active,
              axisWidth,
              frozen ? 86 : axisWidth < 500 ? 124 : 168,
              frozen ? xPixel(position) : undefined,
            )
            return (
              <div
                key={name}
                className={'lane lane-' + row}
                role="group"
                aria-label={actionNow ? name + ' · ' + opening[actionNow] : description(readout, ui)}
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
                    {bands.map((phase) => {
                      const { from, to, action } = phase
                      const distance = (Math.min(end, to + 1) - Math.max(origin, from)) / span
                      const alt = !frozen && phase.id && phase.id !== data.plan.goal?.id
                      return (
                        <div
                          key={from}
                          data-start={from}
                          data-end={to}
                          data-feathers={phase.feathers}
                          className={
                            'phase ' +
                            (action ?? phase.kind) +
                            (alt ? ' alt' : '') +
                            (phase.kismet ? ' reroll' : '') +
                            (phase.feathers ? ' ananke' : '') +
                            (from === limit ? ' endpoint' : '')
                          }
                          style={{ left: percent(from), width: Math.max(0, distance * 100) + '%' }}
                        />
                      )
                    })}
                    {markers}
                  </div>
                  <div className="lane-labels">
                    {bands.map((band, i) => {
                      const caption = captions[i]
                      if (!caption) return null
                      const p = i === active ? mapped : band
                      const action = band.action
                      if (
                        i !== active &&
                        captions[active]?.short &&
                        action &&
                        action === actionNow &&
                        Math.abs(i - active) === 1
                      )
                        return null
                      const text = action
                        ? opening[action]
                        : p.kind === 'target' && p.id
                          ? ui.item(p.id)
                          : phaseText(p, ui).title
                      return (
                        <span
                          key={band.from}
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
                          {p.kismet && <Sprite id="KISMET_FEATHER" />}
                          {!!p.feathers && <Sprite id={ANANKE_ID} />}
                          <span>{text}</span>
                        </span>
                      )
                    })}
                  </div>
                </div>
              </div>
            )
          })}
          <div className="axis-overlay" style={{ '--minimum': percent(minimum) } as CSSProperties}>
            <span
              className={'you' + (beyond ? ' beyond' : '')}
              aria-hidden="true"
              style={{ left: percent(position) }}
            />
            {hover !== undefined && tip && (
              <span
                className="phase-tip"
                style={{ left: 'clamp(min(50%, 148px), ' + percent(hover) + ', max(50%, 100% - 148px))' }}
              >
                <b>{xpAndPercent(hover)}</b>
                <AnankeNote phase={tip} ui={ui} expanded />
                <span>{phaseText(tip, ui).label}</span>
                {tip.claimAt !== undefined && <span className="claim-at">{claimHint(tip, ui)}</span>}
                <KismetNote phase={tip} ui={ui} />
              </span>
            )}
            <input
              id="current-xp"
              className="xp-slider"
              type="range"
              data-origin={origin}
              min={minimum}
              max={end}
              step={1}
              disabled={minimum === end}
              value={Math.round(sliderXP)}
              aria-label={xpLabel}
              aria-describedby={sliderNote ? 'slider-note' : undefined}
              aria-valuetext={[
                xpAndPercent(beyond ? saved : sliderXP),
                beyond && t('Beyond chart', '超出图表范围'),
                description(readout, ui),
              ]
                .filter(Boolean)
                .join(' · ')}
              onPointerMove={move}
              onPointerLeave={() => setHover(undefined)}
              onPointerDown={() => setHover(undefined)}
              onChange={(e) => setPosition(e.currentTarget.valueAsNumber)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setZoom(undefined)
              }}
            />
          </div>
        </div>
        <div className={'ticks' + (zoom ? ' zoomed' : ticks ? ' extended' : '')} aria-hidden="true">
          {ticks
            ? ticks.map((x) => (
                <span
                  className={'tick-text' + (x === scale ? ' reference' : '')}
                  key={x}
                  title={xpAndPercent(x)}
                  style={{
                    left: percent(x),
                    transform:
                      xPixel(x) < 28
                        ? 'none'
                        : xPixel(x) > axisWidth - 28
                          ? 'translateX(-100%)'
                          : 'translateX(-50%)',
                  }}
                >
                  {percentXP(x, scale)}
                </span>
              ))
            : [0, 1, 2, 3, 4].map((tick) => {
                const x = origin + Math.round((tick * span) / 4)
                return (
                  <span className="tick-text" key={tick} title={xpAndPercent(x)}>
                    {zoom ? number(x) : tick * 25 + '%'}
                  </span>
                )
              })}
        </div>
      </div>

      {sliderNote && <div id="slider-note">{sliderNote}</div>}
      <div className="timeline-tools">
        <div className="phase-nav">
          <button
            className="plain-btn"
            type="button"
            disabled={!previous || data.bonusXP >= saved || previous.to < Math.floor(data.bonusXP)}
            onClick={() => previous && setPosition(previous.from)}
            aria-label={t('Previous interval', '上一区间')}
          >
            <IconChevronLeft />
          </button>
          <button
            className="plain-btn"
            type="button"
            disabled={!next}
            onClick={() => next && setPosition(next.from)}
            aria-label={t('Next interval', '下一区间')}
          >
            <IconChevronRight />
          </button>
        </div>
        <div className="readout" aria-live="polite">
          <span>
            {beyond && t('Beyond chart · ', '超出图表范围 · ')}
            {matches ? range(original) : xpAndPercent(saved)}
          </span>
          <AnankeNote phase={readout} ui={ui} />
          <b className="interval-action">{phaseText(readout, ui).label}</b>
          <KismetNote phase={readout} ui={ui} compact />
          {!!discarded && (
            <span className="chart-note">
              {t(
                'Chart simplified. Advice and profit use your actual XP.',
                '仅简化图表，建议和收益均按实际 XP 计算。',
              )}
            </span>
          )}
        </div>
        <div className="timeline-actions">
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
