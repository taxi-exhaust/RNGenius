import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import {
  IconSettings,
  IconArrowUp,
  IconArrowDown,
  IconSelector,
  IconPencil,
  IconChevronRight,
  IconChevronDown,
  IconInfoCircle,
  IconPin,
  IconArrowUpBar,
} from '@tabler/icons-react'
import { items } from '../domain/data'
import type { Ranked } from '../domain/strategy'
import { pricing, type Quote } from '../market/pricing'
import { useUI, useResults, type MarketScope } from './context'
import { PriceCell } from './PriceCell'
import { External, Money, Sprite, Loading, Select } from './components'
import { matches, Search } from './Market'
import { useRanking } from './Panels'
import { number } from './language'
import { useOdds } from './Odds'

const initialRows = 10

type Column = 'rank' | 'item' | 'chance' | 'hit' | 'need' | 'value' | 'buy' | 'sell'
type Sort = { by: Column; reverse: boolean }
type Row = {
  id: string
  item: string
  rank?: number
  target?: Ranked
  need?: number
  buy: Quote
  sell: Quote
  missing: boolean
}

function Offers({ scope, filter }: { scope: MarketScope; filter: string }) {
  const { t, item, data, show, g, s, page, feeds } = useResults()
  // Tab can move from Buy to Net sell before the worker finishes re-ranking.
  const prices = useMemo(() => pricing(feeds.market, g, s.pricePerMote), [feeds.market, g, s.pricePerMote])
  const { d, label, value, info } = useRanking()
  const { dropLabel, hitLabel, meterHit, costOnly, natural, hit, format, tooltip } = useOdds()
  const manual = data.events[0].manualTargets
  const [sort, setSort] = useState<Sort>({ by: 'rank', reverse: false })
  const [expanded, setExpanded] = useState(false)
  const [editing, setEditing] = useState<{ id: string; index: number }>()
  const firstExtra = useRef<HTMLButtonElement>(null)
  const keyboardToggle = useRef(false)
  useLayoutEffect(() => {
    setExpanded(false)
  }, [scope, filter])
  useLayoutEffect(() => {
    if (!expanded) return
    // The new rows appear before the button. Start keyboard navigation at
    // the first one and keep it visible even with browser scroll anchoring.
    if (keyboardToggle.current) firstExtra.current?.focus({ preventScroll: true })
    firstExtra.current?.scrollIntoView({ block: 'nearest' })
  }, [expanded])

  const targets = new Map(d.ranking.map((r, i) => [r.id, { rank: i + 1, target: r }]))
  const ids = new Set([...targets.keys(), ...data.ids])
  const rows: Row[] = []
  for (const id of ids) {
    const name = item(id)
    if (!matches(filter, id, name)) continue
    const target = targets.get(id)
    if ((scope === 'targets' && !target) || (scope === 'other' && target)) continue
    const sell = prices.quote(id)
    const buy = prices.quote(id, 'buy')
    const missing = sell.missing || buy.missing || buy.partial
    if (scope === 'unpriced' && !missing && editing?.id !== id) continue
    const need = target?.target.need ?? data.drops[id]?.need ?? manual?.[id]
    rows.push({ id, item: name, ...target, need, buy, sell, missing })
  }
  function metric(row: Row) {
    switch (sort.by) {
      case 'rank':
        return row.rank
      case 'chance':
        return data.drops[row.id]?.chance
      case 'hit':
        return row.target?.ready || data.drops[row.id]?.chance !== undefined ? row.target?.chance : undefined
      case 'need':
        return row.need
      case 'value':
        return row.target ? value(row.target) : undefined
      case 'buy':
        return row.buy.via === 'none' ? undefined : row.buy.net
      case 'sell':
        return row.sell.via === 'none' ? undefined : row.sell.net
    }
  }
  rows.sort((a, b) => {
    const x = metric(a),
      y = metric(b)
    if ((x === undefined) !== (y === undefined)) return x === undefined ? 1 : -1
    const delta = sort.by === 'item' ? a.item.localeCompare(b.item) : (x ?? 0) - (y ?? 0)
    return (
      (sort.reverse ? -1 : 1) * delta || Number(b.missing) - Number(a.missing) || a.item.localeCompare(b.item)
    )
  })
  // A fresh quote or a committed edit on the other side can change the
  // ranking while typing. Keep the active input mounted until focus leaves.
  if (editing) {
    const index = rows.findIndex((row) => row.id === editing.id)
    if (index >= 0 && index !== editing.index) {
      const [row] = rows.splice(index, 1)
      rows.splice(editing.index, 0, row)
    }
  }
  const visible = expanded ? rows : rows.slice(0, initialRows)
  const buyText = t.board.buyPrice
  const sellText = t.board.netSell
  const xpText = t.common.requiredXp
  const columns: [Column, string][] = [
    ['rank', '#'],
    ['item', t.common.item],
    ['need', xpText],
    ['chance', dropLabel],
    ['hit', hitLabel],
    ['value', label],
    ['buy', buyText],
    ['sell', sellText],
  ]
  const sortBy = (by: Column) =>
    setSort({
      by,
      reverse: sort.by === by ? !sort.reverse : ['chance', 'hit', 'value', 'buy', 'sell'].includes(by),
    })
  const source = (row: Row) => {
    if (row.sell.via === 'npc') return 'NPC'
    if (row.sell.via === 'manual') return t.common.custom
    if (row.sell.via === 'recent') return t.market.recentMedian
    const market = items[row.id].source
    return market === 'auction' ? 'BIN' : market === 'bazaar' ? 'Bazaar' : ''
  }
  // A full meter can be worth holding. In that case the solver retains the
  // goal in selected, but the action for this encounter is still to wait.
  const activeId = d.phase.kind === 'target' || d.phase.kind === 'claim' ? d.phase.id : undefined
  return (
    <>
      <details className="board-guide">
        <summary>
          <IconInfoCircle size={16} aria-hidden="true" />
          <span>{info}</span>
          <strong>
            {t.board.help}
            <IconChevronDown size={16} aria-hidden="true" />
          </strong>
        </summary>
        <dl>
          <dt>{label}</dt>
          <dd>
            {(d.ananke?.rollXP ?? d.xp) === 0
              ? t.board.zeroHint
              : g.objective === 'next'
                ? t.board.nextHint
                : t.board.longHint}
            {d.decisions.length > 1 && t.board.sharedHint}
            {d.locked && t.board.pinnedHint}
          </dd>
          <dt>{dropLabel}</dt>
          <dd>{natural}</dd>
          <dt>{hitLabel}</dt>
          <dd>{hit}</dd>
          <dt>{t.board.editPrices}</dt>
          <dd id="price-hint">{t.board.priceHint}</dd>
        </dl>
      </details>
      <div className="mobile-sort">
        <label>
          {t.board.sort}
          <Select
            label={t.board.sortLabel}
            value={sort.by}
            options={columns.map(([key, title]) => [key, key === 'rank' ? t.board.rank : title] as const)}
            onChange={sortBy}
          />
        </label>
        <button type="button" className="soft-btn" onClick={() => sortBy(sort.by)}>
          {sort.reverse ? <IconArrowDown /> : <IconArrowUp />}
          {sort.reverse ? t.board.descending : t.board.ascending}
        </button>
      </div>
      <table className="offers" aria-label={t.board.table}>
        <thead>
          <tr>
            {columns.map(([key, title]) => {
              const active = sort.by === key
              const column = key === 'rank' ? t.board.rank : title
              return (
                <th
                  scope="col"
                  key={key}
                  className={'col-' + key}
                  title={key === 'chance' ? natural : key === 'hit' ? hit : key === 'value' ? info : undefined}
                  aria-sort={!active ? 'none' : sort.reverse ? 'descending' : 'ascending'}
                >
                  <button type="button" aria-label={t.board.sortBy(column)} onClick={() => sortBy(key)}>
                    {title}
                    {active ? (
                      sort.reverse ? (
                        <IconArrowDown />
                      ) : (
                        <IconArrowUp />
                      )
                    ) : (
                      key !== 'rank' && <IconSelector />
                    )}
                  </button>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody id="market-rows">
          {visible.map((row, index) => {
            const { id, rank, target: r, buy, sell } = row
            const drop = data.drops[id]
            const unverified = !!manual?.[id]
            const current = id === activeId || d.phase.byType?.includes(id)
            const goal = id === d.goal?.id
            const pinned = goal && d.locked
            const market = source(row)
            return (
              <tr
                key={id}
                className={
                  'offer' +
                  (r ? ' ranked' : ' unranked') +
                  (current ? ' current-target' : '') +
                  (goal ? ' meter-goal' : '') +
                  (row.need ? ' has-need' : '')
                }
                onClick={() => show({ id })}
                onFocus={(e) => {
                  if (e.target instanceof HTMLInputElement) setEditing({ id, index })
                }}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setEditing(undefined)
                }}
              >
                <td className="col-rank">{rank ?? '·'}</td>
                <th scope="row" className="col-item">
                  <button
                    ref={index === initialRows ? firstExtra : undefined}
                    type="button"
                    className="item-label"
                    aria-label={row.item}
                    aria-describedby={current || goal || unverified ? 'status-' + id : undefined}
                    title={row.id}
                  >
                    <Sprite id={id} size={32} />
                    <span>
                      {row.item}
                      {market && <small>{market}</small>}
                      {!!r?.feathers && <small>Ananke × {r.feathers}</small>}
                      {(current || goal || unverified) && (
                        <span className="item-status" id={'status-' + id}>
                          {current && (
                            <span className="use-now">
                              {r?.ready && page !== 'catacombs' ? t.board.claimNow : t.board.selectNow}
                            </span>
                          )}
                          {goal && (
                            <span className="at-goal">{pinned ? t.board.fullGoal : t.board.reference}</span>
                          )}
                          {pinned && (
                            <span>
                              <IconPin size={13} aria-hidden="true" />
                              {t.board.pinned}
                            </span>
                          )}
                          {unverified && <span>{t.board.unverified}</span>}
                        </span>
                      )}
                    </span>
                    {g.overrides[id] && <IconPencil size={15} />}
                    <IconChevronRight className="inspect" />
                  </button>
                </th>
                <td className="col-need" data-label={xpText}>
                  {row.need ? (unverified && !s.requirements[id] ? '≈' : '') + number(row.need) : '—'}
                </td>
                <td className="col-chance" data-label={dropLabel} title={tooltip(id)}>
                  {drop ? format(drop) : <span className="cost-only">{costOnly}</span>}
                </td>
                <td className="col-hit" data-label={hitLabel}>
                  {r ? meterHit(r) : '—'}
                </td>
                <td className="col-value" data-label={label}>
                  {r ? <Money n={value(r)} signed /> : '—'}
                </td>
                <PriceCell id={id} side="buy" quote={buy} heading={buyText} />
                <PriceCell id={id} side="sell" quote={sell} heading={sellText} />
              </tr>
            )
          })}
        </tbody>
      </table>
      {!rows.length && (
        <div className="empty" role="status">
          {!filter.trim() && scope === 'unpriced'
            ? t.board.allPriced
            : !filter.trim() && scope === 'targets'
              ? t.board.noTargets
              : t.board.noMatches}
        </div>
      )}
      <div className="market-end">
        <span>
          {visible.length < rows.length && visible.length + ' / '}
          {rows.length} {t.board.estimates}
        </span>
        {rows.length > initialRows && (
          <button
            type="button"
            className="market-toggle soft-btn"
            aria-controls="market-rows"
            aria-expanded={expanded}
            onClick={(event) => {
              keyboardToggle.current = event.detail === 0
              setExpanded(!expanded)
            }}
          >
            {expanded
              ? t.board.collapse({ shown: initialRows, total: rows.length })
              : t.board.showAll(rows.length)}
            <IconChevronDown aria-hidden="true" />
          </button>
        )}
        <button type="button" className="inline-link" onClick={() => window.scrollTo(0, 0)}>
          <IconArrowUpBar size={17} />
          {t.board.backToTop}
        </button>
      </div>
    </>
  )
}

export function MarketBoard({ jump }: { jump?: { scope: MarketScope } }) {
  const { t, data, show, g, calculating } = useUI()
  const [scope, setScope] = useState<MarketScope>('all')
  const [term, set] = useState('')
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!jump) return
    setScope(jump.scope)
    set('')
    const handle = requestAnimationFrame(() => {
      ref.current?.focus({ preventScroll: true })
      ref.current?.scrollIntoView({ block: 'start' })
    })
    return () => cancelAnimationFrame(handle)
  }, [jump])
  const count = data?.plan.ranking.length ?? 0
  const scopes: [MarketScope, string][] = [
    ['all', t.board.all],
    ['targets', t.board.targets + ' ' + count],
    ['other', t.board.other],
    ['unpriced', t.board.missing],
  ]
  const instant = t.common.instant,
    order = t.common.order
  return (
    <section className="panel frame market-board" id="market" tabIndex={-1} ref={ref} aria-busy={calculating}>
      <header className="panel-header">
        <h2 className="pixel">
          <Sprite id="COINS" size={32} />
          {t.board.title}
        </h2>
        <div className="board-actions">
          <button type="button" className="soft-btn" onClick={() => show('market')}>
            <IconSettings />
            {t.board.fees}
          </button>
        </div>
      </header>
      <div className="board-tools">
        <div role="group" aria-label={t.board.filter} className="board-filter">
          {scopes.map(([k, label]) => (
            <button
              className="plain-btn"
              type="button"
              key={k}
              aria-pressed={scope === k}
              onClick={() => setScope(k)}
            >
              {label}
            </button>
          ))}
        </div>
        <Search label={t.board.search} term={term} set={set} />
      </div>
      <div className="mobile-prices">
        {t.common.buy} · {g.buyMode === 'instant' ? instant : order}　{t.common.sell} ·{' '}
        {g.sellMode === 'instant' ? instant : order}
      </div>
      {data ? <Offers scope={scope} filter={term} /> : <Loading />}
      <External url="https://sky.coflnet.com/data">{t.board.recentSource}</External>
    </section>
  )
}
