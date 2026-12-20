import { useState, type ReactNode } from 'react'
import {
  IconSearch,
  IconRefresh,
  IconChevronRight,
  IconChevronDown,
  IconPencil,
  IconAlertTriangle,
} from '@tabler/icons-react'
import { items, wiki, loot } from '../domain/data'
import { rateKey, type PriceOverride } from '../domain/settings'
import { type Feed } from '../market/useMarket'
import { type Quote } from '../market/pricing'
import { useResults, useUI } from './context'
import { number, chance } from './language'
import { Field, Toggle, Sprite, Numeric, Dialog, Money, Stat, External, Loading } from './components'
import { PerkSelect } from './Modifiers'

export function Search({ term, set, label }: { term: string; set: (v: string) => void; label: string }) {
  return (
    <label className="search">
      <IconSearch size={20} />
      <input
        aria-label={label}
        type="search"
        autoComplete="off"
        placeholder={label}
        value={term}
        onChange={(e) => set(e.currentTarget.value)}
      />
    </label>
  )
}
export const matches = (q: string, id: string, name: string) =>
  (name + ' ' + items[id].name + ' ' + id).toLowerCase().includes(q.trim().toLowerCase())

function QuoteStatus({ feed }: { feed: Feed }) {
  const {
    t,
    time,
    feeds: { status, market, progress, refresh },
  } = useUI()
  const labels = {
    bazaar: t('Bazaar', '集市'),
    auctions: t('Auction House', '拍卖行'),
    mayor: t('Election', '选举'),
  }
  const statuses = {
    snapshot: t('Snapshot', '内置快照'),
    updating: t('Updating', '更新中'),
    current: t('Updated', '已更新'),
    cached: t('Cache', '缓存'),
    failed: t('Update failed · saved prices', '更新失败 · 沿用已有数据'),
  }
  const busy = status[feed] === 'updating'
  const stamp = market[feed].ts
  return (
    <div className="quote-status">
      <strong>{labels[feed]}</strong>
      <div>
        <time dateTime={new Date(stamp).toISOString()}>{time(stamp)}</time>
        <span className={'state ' + status[feed]}>
          {statuses[status[feed]]}
          {busy && feed === 'auctions' && progress[1] > 0 ? ' ' + progress.join('/') : ''}
        </span>
      </div>
      <button
        className="icon-btn"
        type="button"
        disabled={busy}
        onClick={() => refresh(feed, true)}
        aria-label={t('Refresh ', '刷新') + labels[feed]}
      >
        <IconRefresh size={19} className={busy ? 'spin' : ''} />
      </button>
    </div>
  )
}

function FeeSettings() {
  const { g, t, global, data } = useUI()
  return (
    <details className="group">
      <summary>
        {t('Fees & selling rules', '税费和出售规则')}
        <IconChevronDown />
      </summary>
      <div>
        <Field
          label={t('Sell to NPC if better', '优先选择更高的 NPC 收购价')}
          note={t('Includes personal Mote values.', '包括自定义的裂隙微粒估值。')}
        >
          <Toggle label={t('NPC offers', 'NPC 收购')} checked={g.npc} onChange={(npc) => global({ npc })} />
        </Field>
        <Field
          label={t('Charge taxes & fees', '计入税费')}
          note={
            t('Effective Bazaar sales tax', '集市实际销售税率') +
            ' · ' +
            chance(data?.prices.salesTax ?? 0, true)
          }
        >
          <Toggle label={t('Taxes', '税费')} checked={g.taxes} onChange={(taxes) => global({ taxes })} />
        </Field>
        <Field
          label={t('Bazaar Flipper level', '集市交易员等级')}
          note={t(
            'Reduces the 1.25% sales tax by 0.125 points per level.',
            '初始销售税 1.25%，每级降低 0.125 个百分点。',
          )}
        >
          <Numeric
            label={t('Bazaar Flipper level', '集市交易员等级')}
            value={g.flipper}
            max={2}
            onChange={(flipper) => global({ flipper })}
          />
        </Field>
        <Field
          label={t('Fast BIN sale discount', '一口价快速出售折让')}
          note={t(
            'Instant mode estimates a faster sale below the lowest BIN.',
            '即时模式假设低于最低一口价出售，无法保证成交。',
          )}
        >
          <span className="numbox">
            <Numeric
              label={t('BIN discount', '快速出售折让')}
              value={g.binDiscount}
              digits={2}
              max={100}
              onChange={(binDiscount) => global({ binDiscount })}
            />
            <span>%</span>
          </span>
        </Field>
        <Field
          label={t('Listing duration fee', '拍卖时长费用')}
          note={t('Coins per BIN listing', '每次一口价上架的额外费用')}
        >
          <Numeric
            label={t('Listing duration fee', '拍卖时长费用')}
            value={g.binDurationFee}
            onChange={(binDurationFee) => global({ binDurationFee })}
          />
        </Field>
        <Field
          label={t('Derpy', 'Derpy 市长')}
          note={t(
            'Quadruple applicable sales taxes and +50% skill XP.',
            '适用的销售税乘 4，技能经验增加 50%。',
          )}
        >
          <PerkSelect label="Derpy" perk="QUAD TAX" value={g.derpy} onChange={(derpy) => global({ derpy })} />
        </Field>
      </div>
    </details>
  )
}
export function Market() {
  const {
    feeds: { market },
    t,
    item,
    show,
    g,
    global,
    data,
  } = useUI()
  const [term, set] = useState('')
  const ids = data?.ids
    .filter((id) => matches(term, id, item(id)))
    .sort(
      (a, b) =>
        Number(data.prices.quote(b).missing) - Number(data.prices.quote(a).missing) ||
        Number(!!g.overrides[b]) - Number(!!g.overrides[a]) ||
        item(a).localeCompare(item(b)),
    )
  return (
    <Dialog wide title={t('Market prices', '市场行情')}>
      <div className="feed-list">
        <QuoteStatus feed="bazaar" />
        <QuoteStatus feed="auctions" />
        <QuoteStatus feed="mayor" />
      </div>
      <p className="note">
        {t('Local time', '本地时间')} · {t('Mayor', '市长')} {market.mayor.name}
        {market.mayor.minister && ' · ' + t('Minister', '部长') + ' ' + market.mayor.minister}
      </p>
      <Field
        label={t('Automatic BIN scans', '自动扫描拍卖行')}
        note={t(
          'Scans every 10 min. Downloads all auction pages and may use significant data. Bazaar refreshes every minute.',
          '每 10 分钟扫描全部拍卖页，可能消耗较多流量。集市每分钟刷新。',
        )}
      >
        <Toggle
          label={t('Automatic BIN scans', '自动扫描拍卖行')}
          checked={g.autoAuction}
          onChange={(autoAuction) => global({ autoAuction })}
        />
      </Field>
      <FeeSettings />
      <h3>{g.mode === 'instant' ? t('Instant trades', '即时买卖') : t('Buy and sell orders', '挂单交易')}</h3>
      <p className="note">
        {g.mode === 'instant'
          ? t(
              'Buy at the lowest asks and sell to the highest bids. BIN sales use a configurable discount.',
              '按最低卖价买入，按最高买价卖出。拍卖行按可调折让估算快速出售。',
            )
          : t(
              'Post at the best buy and sell offers. BIN uses the lowest current listing. Fills and sale times are uncertain.',
              '按当前最高买单、最低卖单挂单。一口价使用当前最低在售价。成交量和时间不保证。',
            )}
      </p>
      {data && data.ids.some((id) => data.prices.quote(id).missing) && (
        <p className="note warning">
          {t(
            'Missing sale quotes appear first. Items with no buyer or eligible listing count as zero. Select one to enter a value.',
            '缺失卖价的物品置顶。没有买单或合适在售记录时，售出价值按零计。点击物品可填写估值。',
          )}
        </p>
      )}
      <Search label={t('Search items or IDs', '搜索物品或 ID')} term={term} set={set} />
      <div className="price-list">
        <div className="price-row column-head">
          <span>{t('Item', '物品')}</span>
          <span>{t('Buy', '买入价')}</span>
          <span>{t('Net sell', '卖出实收')}</span>
          <span />
        </div>
        {ids?.map((id) => {
          const buy = data!.prices.quote(id, 'buy'),
            sell = data!.prices.quote(id)
          return (
            <button type="button" className="price-row" key={id} onClick={() => show({ id })}>
              <span className="item-label">
                <Sprite id={id} size="1.75em" />
                <span>{item(id)}</span>
                {g.overrides[id] && <IconPencil size={14} />}
              </span>
              <span>{buy.via === 'none' ? '—' : <Money n={buy.net} />}</span>
              <span>
                {sell.missing ? <IconAlertTriangle className="warn" size={18} /> : <Money n={sell.net} />}
              </span>
              <IconChevronRight size={16} />
            </button>
          )
        })}
      </div>
      {!data ? (
        <Loading />
      ) : !ids?.length ? (
        <div className="empty">{t('No matching items', '找不到匹配物品')}</div>
      ) : null}
    </Dialog>
  )
}

function Editor({
  label,
  note,
  value,
  fallback,
  set,
  digits = 2,
  min = 0,
  max = 1e12,
  unit,
}: {
  label: string
  note: ReactNode
  value?: number
  fallback: number
  set: (v?: number) => void
  digits?: number
  min?: number
  max?: number
  unit?: string
}) {
  const { t } = useUI()
  return (
    <Field label={label} note={note}>
      <div className="override">
        {value !== undefined && (
          <span className="numbox">
            <Numeric value={value} digits={digits} min={min} max={max} label={label} onChange={set} />
            {unit && <span>{unit}</span>}
          </span>
        )}
        <Toggle
          label={t('Override ', '自定义') + label}
          checked={value !== undefined}
          onChange={(v) => set(v ? Number(fallback.toFixed(digits)) : undefined)}
        />
      </div>
    </Field>
  )
}
function useSource() {
  const { t } = useUI()
  return (q: Quote) =>
    ({
      manual: t('Custom', '自定义'),
      npc: t('NPC sale', 'NPC 收购'),
      bazaar: t('Bazaar', '集市'),
      auction: t('Lowest BIN', '最低一口价'),
      none: q.missing ? t('No quote', '无报价') : t('Untradeable', '无法交易'),
    })[q.via]
}
function replace<T>(values: Record<string, T>, key: string, v?: T) {
  const next = { ...values }
  if (v === undefined) delete next[key]
  else next[key] = v
  return next
}
export function ItemDetail({ id }: { id: string }) {
  const {
    t,
    s,
    g,
    page,
    focus,
    change,
    global,
    item,
    zh,
    data,
    feeds: { market },
    boss,
  } = useResults()
  const info = items[id]
  const source = useSource()
  const decision = data.plan.decisions[focus]
  const r = decision.ranking.find((o) => o.id === id)
  const bin = market.auctions.bins[id],
    book = market.bazaar.books[id]
  const buy = data.prices.quote(id, 'buy'),
    sell = data.prices.quote(id)
  const saved = g.overrides[id]
  function price(side: keyof PriceOverride, v?: number) {
    const next = { ...saved }
    if (v === undefined) delete next[side]
    else next[side] = v
    global({ overrides: replace(g.overrides, id, Object.keys(next).length ? next : undefined) })
  }
  const base =
    page === 'slayer' ? loot.slayers[boss].tiers[s.tier - 1].loot.find((d) => d[0] === id)?.[2] : undefined
  const probability = base ?? (r?.baseChance ?? 0) / (s.match / 100 || 1)
  const key = rateKey(id, page === 'slayer' ? s.tier : s.stake)
  return (
    <Dialog title={item(id)}>
      <div className="detail-heading">
        <Sprite id={id} size="4em" />
        <div>
          {zh && <strong>{info.name}</strong>}
          <div className="note code">{id}</div>
          {info.wiki && <External url={wiki + info.wiki}>{t('View on Wiki', '查看 Wiki')}</External>}
        </div>
      </div>
      {r && (
        <>
          <h3>{t('If selected', '选中该物品时')}</h3>
          <Stat label={t('Stored / required XP', '已存 / 所需经验')}>
            {number(data.plan.xp)} / {number(r.need)}
          </Stat>
          <Stat label={t('Base → selected chance', '基础概率 → 选中后概率')}>
            {chance(r.baseChance, true)} → {chance(r.chance, true)}
          </Stat>
          <Stat label={t('Net gain this action', '本次额外收益')}>
            <Money n={r.gain} signed full />
          </Stat>
          <Stat label={t('Gain at full meter', '保底满时的额外收益')}>
            <Money n={r.guaranteed} signed full />
          </Stat>
          <Stat label={t('Value per 1,000 XP', '每千 XP 价值')}>
            <Money n={r.valuePerXP * 1000} full />
          </Stat>
          {g.objective === 'long' && (
            <Stat label={t('Gain after XP cost', '扣除消耗的 XP 价值后')} important>
              <Money n={r.advantage} signed full />
            </Stat>
          )}
          <p className="note">
            {t(
              'Compared with the same action and no target. Odds include active modifiers.',
              '以同次行动且未选目标为基准。概率已计入当前加成。',
            )}
            {r.approximate && t(' The base rate is an estimate.', '基础概率为估计值。')}
          </p>
          <Editor
            label={t('Required XP', '所需 XP')}
            note={t('Match your in-game meter.', '以游戏内显示为准。')}
            min={1}
            digits={0}
            fallback={r.need}
            value={s.requirements[id]}
            set={(v) => change({ requirements: replace(s.requirements, id, v) })}
          />
          {(page === 'slayer' || page === 'experimentation') && (
            <Editor
              label={t('Drop rate', '掉落概率')}
              unit="%"
              note={
                page === 'slayer'
                  ? t(
                      'Current tier before Magic Find and dye rotation.',
                      '当前阶级的概率，未计幸运值和染料轮换。',
                    )
                  : t(
                      'Current stakes after bonuses, before matching.',
                      '当前实验档位的概率，已计加成，未计配对成功率。',
                    )
              }
              fallback={Math.min(100, probability * 100)}
              max={100}
              digits={8}
              value={s.rates[key]}
              set={(v) => change({ rates: replace(s.rates, key, v) })}
            />
          )}
        </>
      )}
      <h3>{t('Market value', '市场估值')}</h3>
      {book && (
        <Stat label={t('Best bid / ask', '最高买单 / 最低卖单')}>
          {number(book.bids[0]?.[0])} / {number(book.asks[0]?.[0])}
        </Stat>
      )}
      {book?.bids.length === 0 && (
        <p className="note warning">
          {t(
            'No current Bazaar bids. Instant sales have no value here unless an NPC or personal value applies.',
            '当前集市没有买单。没有 NPC 收购价或自定义价格时，即时出售按零计。',
          )}
        </p>
      )}
      {bin && (
        <Stat label={t('Lowest BIN', '最低一口价') + ' · ' + bin.listings + t(' listings', ' 个在售')}>
          {number(bin.price)}
        </Stat>
      )}
      {info.npc > 0 && <Stat label={t('NPC price', 'NPC 收购价')}>{number(info.npc)}</Stat>}
      <Stat label={t('Cost per item', '单位成本') + ' · ' + source(buy)}>
        {buy.via === 'none' ? '—' : number(buy.net)}
      </Stat>
      <Stat label={t('Net sale', '出售实收') + ' · ' + source(sell)}>{number(sell.net)}</Stat>
      <p className="note">
        {t(
          'Personal values are final coins per item. They replace live quotes, NPC alternatives and fees in both modes. Turn off to restore automatic prices.',
          '填入每个物品的最终净价，将覆盖两种模式下的行情、NPC 收购和费用。关闭开关即可恢复自动报价。',
        )}
      </p>
      <Editor
        label={t('Sell value', '卖出净价')}
        note={t('Coins received', '每件实际到手')}
        value={saved?.sell}
        fallback={sell.net}
        set={(v) => price('sell', v)}
      />
      <Editor
        label={t('Buy cost', '买入成本')}
        note={t('Coins paid', '每件实际支付')}
        value={saved?.buy}
        fallback={buy.net}
        set={(v) => price('buy', v)}
      />
    </Dialog>
  )
}
