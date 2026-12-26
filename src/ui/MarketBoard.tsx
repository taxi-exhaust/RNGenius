import { useState, useEffect, useLayoutEffect, useRef } from 'react'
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
import type { Quote } from '../market/pricing'
import { useUI, useResults, type MarketScope } from './context'
import { PriceCell } from './PriceCell'
import { Money, Sprite, Loading, Select } from './components'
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
  const { t, item, data, show, g, s, page } = useResults()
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
    const sell = data.prices.quote(id)
    const buy = data.prices.quote(id, 'buy')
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
  const buyText = t('Buy', '买入价')
  const sellText = t('Net sell', '卖出实收')
  const xpText = t('Required XP', '所需 XP')
  const columns: [Column, string][] = [
    ['rank', '#'],
    ['item', t('Item', '物品')],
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
  const source = (row: Row) =>
    row.sell.via === 'npc'
      ? 'NPC'
      : row.sell.via === 'manual'
        ? t('Custom', '自定义')
        : items[row.id].source === 'auction'
          ? 'BIN'
          : items[row.id].source === 'bazaar'
            ? 'Bazaar'
            : ''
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
            {t('How to read this table', '如何看表')}
            <IconChevronDown size={16} aria-hidden="true" />
          </strong>
        </summary>
        <dl>
          <dt>{label}</dt>
          <dd>
            {(d.ananke?.rollXP ?? d.xp) === 0
              ? t(
                  'Selecting a target at zero XP adds no extra drops. Rank compares what each guarantee is worth for the same amount of XP.',
                  '0 XP 时选目标不会提高掉率。排行按相同 XP 能换来的保底价值进行比较。',
                )
              : g.objective === 'next'
                ? t(
                    'Positive values mean more net coins on this attempt than leaving the meter empty.',
                    '正值表示本次选它比留空多赚的净金币。',
                  )
                : t(
                    'Positive values favor selecting the item. Negative values favor saving XP. Both include the effect on future rewards.',
                    '正值表示选它更划算，负值表示留空更划算。两者都计入了 XP 对后续收益的影响。',
                  )}
            {d.decisions.length > 1 &&
              t(
                ' Each row compares one preset across all types. Current advice can choose separately by type.',
                ' 各行按四种尸体预选同一目标计算。当前建议可按类型分别选择。',
              )}
            {d.locked &&
              t(
                ' Your plan only compares the pinned item with saving XP. Other rows are for comparison.',
                ' 已锁定目标，策略只考虑该物品和保留 XP，其他行仅作参考。',
              )}
          </dd>
          <dt>{dropLabel}</dt>
          <dd>{natural}</dd>
          <dt>{hitLabel}</dt>
          <dd>{hit}</dd>
          <dt>{t('Edit prices', '修改单价')}</dt>
          <dd id="price-hint">
            {t(
              'Enter your final buy cost or proceeds after fees. Press Enter to save, Esc to cancel, or clear the field to restore the quote. Custom prices apply across activities.',
              '填入实际买入成本或卖出实收。回车保存，Esc 取消，清空恢复行情。自定义价格对所有玩法生效。',
            )}
          </dd>
        </dl>
      </details>
      <div className="mobile-sort">
        <label>
          {t('Sort by', '排序')}
          <Select
            label={t('Sort by', '排序依据')}
            value={sort.by}
            options={columns.map(([key, title]) => [key, key === 'rank' ? t('Rank', '排名') : title] as const)}
            onChange={sortBy}
          />
        </label>
        <button type="button" className="soft-btn" onClick={() => sortBy(sort.by)}>
          {sort.reverse ? <IconArrowDown /> : <IconArrowUp />}
          {sort.reverse ? t('Descending', '降序') : t('Ascending', '升序')}
        </button>
      </div>
      <table className="offers" aria-label={t('Target ranking and item prices', '目标排行与物品单价')}>
        <thead>
          <tr>
            {columns.map(([key, title]) => {
              const active = sort.by === key
              return (
                <th
                  scope="col"
                  key={key}
                  className={'col-' + key}
                  title={key === 'chance' ? natural : key === 'hit' ? hit : key === 'value' ? info : undefined}
                  aria-sort={!active ? 'none' : sort.reverse ? 'descending' : 'ascending'}
                >
                  <button
                    type="button"
                    aria-label={t('Sort by ', '排序依据 · ') + (key === 'rank' ? t('Rank', '排名') : title)}
                    onClick={() => sortBy(key)}
                  >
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
                              {r?.ready && page !== 'catacombs'
                                ? t('Claim now', '现在领取')
                                : t('Select now', '现在选择')}
                            </span>
                          )}
                          {goal && (
                            <span className="at-goal">
                              {pinned ? t('100% goal', '保底目标') : t('100% reference', '100% 基准')}
                            </span>
                          )}
                          {pinned && (
                            <span>
                              <IconPin size={13} aria-hidden="true" />
                              {t('Pinned', '已锁定')}
                            </span>
                          )}
                          {unverified && <span>{t('Unverified', '目标待核实')}</span>}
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
            ? t('No missing prices for this setup.', '当前配置没有缺失的报价。')
            : !filter.trim() && scope === 'targets'
              ? t('No eligible targets for this setup.', '当前配置没有可选目标。')
              : t('No matching items', '找不到匹配物品')}
        </div>
      )}
      <div className="market-end">
        <span>
          {visible.length < rows.length && visible.length + ' / '}
          {rows.length} {t('items · ≈ marks estimates', '项 · ≈ 表示估算值')}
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
              ? t(
                  'Collapse to ' + initialRows + ' of ' + rows.length + ' items',
                  '收起为前 ' + initialRows + ' 项（共 ' + rows.length + ' 项）',
                )
              : t('Show all ' + rows.length + ' items', '显示全部 ' + rows.length + ' 项')}
            <IconChevronDown aria-hidden="true" />
          </button>
        )}
        <button type="button" className="inline-link" onClick={() => window.scrollTo(0, 0)}>
          <IconArrowUpBar size={17} />
          {t('Back to top', '回到顶部')}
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
    ['all', t('All items', '全部物品')],
    ['targets', t('Targets', '目标') + ' ' + count],
    ['other', t('Other items', '其他物品')],
    ['unpriced', t('Missing prices', '缺失报价')],
  ]
  const instant = t('Instant', '即时'),
    order = t('Order', '挂单')
  return (
    <section className="panel frame market-board" id="market" tabIndex={-1} ref={ref} aria-busy={calculating}>
      <header className="panel-header">
        <h2 className="pixel">
          <Sprite id="COINS" size={32} />
          {t('Target ranking & market', '目标排行与市场行情')}
        </h2>
        <div className="board-actions">
          <button type="button" className="soft-btn" onClick={() => show('market')}>
            <IconSettings />
            {t('Prices & fees', '行情与税费')}
          </button>
        </div>
      </header>
      <div className="board-tools">
        <div role="group" aria-label={t('Filter items', '筛选物品')} className="board-filter">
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
        <Search label={t('Search items or IDs', '搜索物品或 ID')} term={term} set={set} />
      </div>
      <div className="mobile-prices">
        {t('Buy', '买入')} · {g.buyMode === 'instant' ? instant : order}　{t('Sell', '卖出')} ·{' '}
        {g.sellMode === 'instant' ? instant : order}
      </div>
      {data ? <Offers scope={scope} filter={term} /> : <Loading />}
    </section>
  )
}
