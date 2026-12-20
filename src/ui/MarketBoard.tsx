import { useState, useEffect, useRef } from 'react'
import {
  IconSettings,
  IconArrowUp,
  IconArrowDown,
  IconSelector,
  IconAlertTriangle,
  IconPencil,
  IconChevronRight,
  IconInfoCircle,
  IconArrowUpBar,
} from '@tabler/icons-react'
import { items } from '../domain/data'
import type { Ranked } from '../domain/strategy'
import type { Quote } from '../market/pricing'
import { useUI, useResults, type MarketScope } from './context'
import { Money, Sprite, Loading, Select } from './components'
import { matches, Search } from './Market'
import { useRanking } from './Panels'
import { chance, number } from './language'

type Column = 'rank' | 'item' | 'chance' | 'need' | 'value' | 'buy' | 'sell'
type Sort = { by: Column; reverse: boolean }
type Row = {
  id: string
  item: string
  rank?: number
  target?: Ranked
  buy: Quote
  sell: Quote
  missing: boolean
}

function Offers({ scope, filter }: { scope: MarketScope; filter: string }) {
  const { t, item, data, show, g } = useResults()
  const { d, label, value, info } = useRanking()
  const [sort, setSort] = useState<Sort>({ by: 'rank', reverse: false })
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
    if (scope === 'unpriced' && !missing) continue
    rows.push({ id, item: name, ...target, buy, sell, missing })
  }
  function metric(row: Row) {
    switch (sort.by) {
      case 'rank':
        return row.rank
      case 'chance':
        return row.target?.chance
      case 'need':
        return row.target?.need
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
  const buyText = t('Buy', '买入价')
  const sellText = t('Net sell', '卖出实收')
  const oddsText = t('Chance', '概率')
  const xpText = t('Required XP', '所需 XP')
  const columns: [Column, string][] = [
    ['rank', '#'],
    ['item', t('Item', '物品')],
    ['need', xpText],
    ['chance', oddsText],
    ['value', label],
    ['buy', buyText],
    ['sell', sellText],
  ]
  const sortBy = (by: Column) =>
    setSort({
      by,
      reverse: sort.by === by ? !sort.reverse : ['chance', 'value', 'buy', 'sell'].includes(by),
    })
  const price = (q: Quote) =>
    q.missing ? (
      <span className="no-quote" title={t('Missing quote · edit value', '缺失报价 · 编辑估值')}>
        <IconAlertTriangle size={15} />
        {t('Edit', '编辑')}
      </span>
    ) : q.via === 'none' ? (
      '—'
    ) : (
      <Money n={q.net} />
    )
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
  return (
    <>
      <div className="board-caption">
        <IconInfoCircle />
        {info}
      </div>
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
      <table className="offers">
        <thead>
          <tr>
            {columns.map(([key, title]) => {
              const active = sort.by === key
              return (
                <th
                  scope="col"
                  key={key}
                  className={'col-' + key}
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
        <tbody>
          {rows.map((row) => {
            const { id, rank, target: r, buy, sell } = row
            const best = r && id === (d.selected ?? d.goal)?.id
            return (
              <tr
                key={id}
                className={'offer' + (r ? ' ranked' : ' unranked') + (best ? ' best' : '')}
                onClick={() => show({ id })}
              >
                <td className="col-rank">{rank ?? '·'}</td>
                <th scope="row" className="col-item">
                  <button type="button" className="item-label" aria-label={row.item} title={row.id}>
                    <Sprite id={id} size={32} />
                    <span>
                      {row.item}
                      <small>{source(row)}</small>
                    </span>
                    {g.overrides[id] && <IconPencil size={15} />}
                    <IconChevronRight className="inspect" />
                  </button>
                </th>
                <td className="col-need" data-label={xpText}>
                  {r ? number(r.need) : '—'}
                </td>
                <td className="col-chance" data-label={oddsText}>
                  {r ? (r.approximate ? '≈' : '') + chance(r.chance) : '—'}
                </td>
                <td className="col-value" data-label={label}>
                  {r ? <Money n={value(r)} signed /> : '—'}
                </td>
                <td className="col-buy" data-label={buyText}>
                  {price(buy)}
                </td>
                <td className="col-sell" data-label={sellText}>
                  {price(sell)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {!rows.length && <div className="empty">{t('No matching items', '找不到匹配物品')}</div>}
      <div className="market-end">
        <span>
          {rows.length} {t('items · ≈ marks estimated rates', '项 · ≈ 表示估计概率')}
        </span>
        <button type="button" className="inline-link" onClick={() => window.scrollTo(0, 0)}>
          <IconArrowUpBar size={17} />
          {t('Back to top', '回到顶部')}
        </button>
      </div>
    </>
  )
}

export function MarketBoard({ jump }: { jump?: { scope: MarketScope } }) {
  const { t, data, show, g, calculating, previewXP } = useUI()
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
          {previewXP !== undefined && (
            <span>
              {t('Preview', '预览')} · {number(previewXP)} XP
            </span>
          )}
          <button type="button" className="soft-btn" onClick={() => show('market')}>
            <IconSettings />
            {t('Prices & fees', '行情与税费')}
          </button>
        </div>
      </header>
      <div className="board-tools">
        <div role="group" aria-label={t('Filter items', '筛选物品')} className="board-filter">
          {scopes.map(([k, label]) => (
            <button type="button" key={k} aria-pressed={scope === k} onClick={() => setScope(k)}>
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
