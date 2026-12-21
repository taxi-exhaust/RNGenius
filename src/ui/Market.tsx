import { ANANKE_XP } from '../domain/ananke'
import { type ReactNode } from 'react'
import { IconSearch, IconRefresh, IconChevronRight, IconChevronDown } from '@tabler/icons-react'
import { items, wiki, loot } from '../domain/data'
import { rateKey, type PriceOverride } from '../domain/settings'
import { type Feed } from '../market/useMarket'
import { type Quote } from '../market/pricing'
import { withPrice } from '../market/overrides'
import { useResults, useUI } from './context'
import { number, chance } from './language'
import { Field, Toggle, Sprite, Numeric, Dialog, Money, Stat, External } from './components'
import { PerkSelect } from './SettingsControls'
import { DropDetails, useOdds } from './Odds'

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
  (name + ' ' + id).toLowerCase().includes(q.trim().toLowerCase())

function QuoteStatus({ feed }: { feed: Feed }) {
  const {
    t,
    time,
    feeds: { status, market, progress, refresh },
  } = useUI()
  const labels = {
    bazaar: 'Bazaar',
    auctions: 'Auction House',
    mayor: 'Election',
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
          note={t('Includes personal Mote values.', '包括自定义的 Mote 估值。')}
        >
          <Toggle label={t('NPC offers', 'NPC 收购')} checked={g.npc} onChange={(npc) => global({ npc })} />
        </Field>
        <Field
          label={t('Charge taxes & fees', '计入税费')}
          note={
            t('Effective Bazaar sales tax', 'Bazaar 实际销售税率') +
            ' · ' +
            chance(data?.prices.salesTax ?? 0, true)
          }
        >
          <Toggle label={t('Taxes', '税费')} checked={g.taxes} onChange={(taxes) => global({ taxes })} />
        </Field>
        <Field
          label={t('Bazaar Flipper level', 'Bazaar Flipper 等级')}
          note={t(
            'Reduces the 1.25% sales tax by 0.125 points per level.',
            '初始销售税 1.25%，每级降低 0.125 个百分点。',
          )}
        >
          <Numeric
            label={t('Bazaar Flipper level', 'Bazaar Flipper 等级')}
            value={g.flipper}
            max={2}
            onChange={(flipper) => global({ flipper })}
          />
        </Field>
        <Field
          label={t('Fast BIN sale discount', 'BIN 快速出售折让')}
          note={t(
            'Instant mode estimates a faster sale below the lowest BIN.',
            '即时模式假设低于最低 BIN 出售，无法保证成交。',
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
          note={t('Coins per BIN listing', '每次 BIN 上架的额外费用')}
        >
          <Numeric
            label={t('Listing duration fee', '拍卖时长费用')}
            value={g.binDurationFee}
            onChange={(binDurationFee) => global({ binDurationFee })}
          />
        </Field>
        <Field
          label={t('Derpy', 'Derpy')}
          note={t(
            'Quadruple applicable sales taxes and +50% skill XP.',
            '适用的销售税乘 4，Skill XP 增加 50%。',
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
    viewMarket,
    g,
    global,
  } = useUI()
  return (
    <Dialog
      wide
      title={t('Market settings', '行情设置')}
      footer={
        <button className="link-row" type="button" onClick={() => viewMarket()}>
          {t('Target ranking & market prices', '目标排行与市场行情')} <IconChevronRight />
        </button>
      }
    >
      <div className="feed-list">
        <QuoteStatus feed="bazaar" />
        <QuoteStatus feed="auctions" />
        <QuoteStatus feed="mayor" />
      </div>
      <p className="note">
        {t('Local time', '本地时间')} · Mayor {market.mayor.name}
        {market.mayor.minister && ' · Minister ' + market.mayor.minister}
      </p>
      <Field
        label={t('Include Auction House', '包含 Auction House')}
        note={t(
          'Prices update once on entry or when you press Refresh. Including all BIN pages uses more data.',
          '进入网站时更新一次，之后点「刷新」才会更新。扫描全部 BIN 页面会消耗较多流量。',
        )}
      >
        <Toggle
          label={t('Include Auction House', '包含 Auction House')}
          checked={g.autoAuction}
          onChange={(autoAuction) => global({ autoAuction })}
        />
      </Field>
      <FeeSettings />
      <h3>{t('How trades are priced', '交易估价方式')}</h3>
      <Stat label={t('Bazaar purchases', 'Bazaar 买入')}>
        {g.buyMode === 'instant'
          ? t('Instant · lowest asks', '即时 · 按最低卖单买入')
          : t('Order · highest bid', '挂单 · 按最高买单出价')}
      </Stat>
      <Stat label={t('Bazaar sales', 'Bazaar 卖出')}>
        {g.sellMode === 'instant'
          ? t('Instant · highest bids', '即时 · 向最高买单出售')
          : t('Order · lowest ask', '挂单 · 按最低卖单报价')}
      </Stat>
      <Stat label="Auction House">
        {g.sellMode === 'instant'
          ? t('Lowest BIN less ', '最低 BIN 减 ') + number(g.binDiscount) + '%'
          : t('Lowest BIN', '最低 BIN')}
      </Stat>
      <p className="note">
        {t(
          'Orders may not fill. Auction House purchases use the lowest BIN. Instant resale is an estimate, since there is no guaranteed buyer.',
          '挂单不一定成交。Auction House 按最低 BIN 买入，即时转售没有确定买家，使用估算价格。',
        )}
      </p>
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
      bazaar: 'Bazaar',
      auction: t('Lowest BIN', '最低 BIN'),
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
    close,
    change,
    global,
    item,
    data,
    feeds: { market },
    boss,
  } = useResults()
  const info = items[id]
  const { hit, hitLabel, meterHit } = useOdds()
  const drop = data.drops[id]
  const manual = data.events[0].manualTargets?.[id]
  const pack = page === 'experimentation' && drop && (id === 'EXP_BOTTLE' || id === 'GRAND_EXP_BOTTLE')
  const source = useSource()
  const r = data.plan.ranking.find((o) => o.id === id)
  const bin = market.auctions.bins[id],
    book = market.bazaar.books[id]
  const buy = data.prices.quote(id, 'buy'),
    sell = data.prices.quote(id)
  const saved = g.overrides[id]
  function price(side: keyof PriceOverride, v?: number) {
    global({ overrides: withPrice(g.overrides, id, side, v) })
  }
  const base =
    page === 'slayer' ? loot.slayers[boss].tiers[s.tier - 1].loot.find((d) => d[0] === id)?.[2] : undefined
  const pairChance =
    page === 'experimentation' ? data.events[0].parts.find((v) => v.id === id)?.pairChance : undefined
  const probability = base ?? pairChance ?? 0
  const key = rateKey(id, page === 'slayer' ? s.tier : s.stake)
  return (
    <Dialog title={item(id)}>
      <div className="detail-heading">
        <Sprite id={id} size={64} />
        <div>
          <div className="note code">{id}</div>
          {info.wiki && <External url={wiki + info.wiki}>{t('View on Wiki', '查看 Wiki')}</External>}
        </div>
      </div>
      <DropDetails id={id} />
      {pairChance !== undefined && (
        <Stat label={t('Pair appears before matching', '配对前的奖励出现概率')}>
          {r?.approximate ? '≈' : ''}
          {chance(pairChance, true)}
        </Stat>
      )}
      {manual && (
        <p className="note warning">
          {t(
            'This drop is missing from the published target list. Check /rngmeter before using this simulation.',
            '已知该物品会掉落，但公开目标表未收录。模拟前请在 /rngmeter 核实。',
          )}{' '}
          {s.requirements[id] ? t('Custom XP', '自定义 XP') : t('Estimated XP', '预计所需 XP')} ·{' '}
          {number(manual)}
        </p>
      )}
      {!r && !manual && drop && (
        <Stat label={t('Meter target', 'RNG Meter 目标')}>
          {drop.need
            ? t('Unavailable here', '当前设置不可用') + ' · ' + number(drop.need) + ' XP'
            : t('Drop only', '仅普通掉落')}
        </Stat>
      )}
      {(r || !!manual) && (
        <button
          type="button"
          className="link-row"
          onClick={(e) => {
            const dialog = e.currentTarget.closest('dialog')
            change({ meterTarget: s.meterTarget === id ? '' : id })
            dialog?.addEventListener(
              'close',
              () => {
                if (!document.querySelector('dialog[open]'))
                  document.getElementById('meter')?.scrollIntoView({ block: 'nearest' })
              },
              { once: true },
            )
            close()
          }}
        >
          <Sprite id="COMPASS" size={32} />
          {s.meterTarget === id
            ? t('Restore automatic target', '恢复自动选择')
            : manual
              ? t('Simulate this target', '模拟此目标')
              : t('Set as meter target', '设为 RNG Meter 目标')}
        </button>
      )}
      {r && (
        <>
          <h3>{t('If selected', '选中该物品时')}</h3>
          <Stat
            label={
              r.feathers
                ? t('After feathers / required XP', '用羽毛后 / 所需 XP')
                : t('Stored / required XP', '已存 / 所需 XP')
            }
          >
            {number(data.plan.xp + (r.feathers ?? 0) * ANANKE_XP)} / {number(r.need)}
          </Stat>
          {r.feathers !== undefined && (
            <Stat label={t('Ananke Feathers for this item', '该目标的 Ananke Feather 用量')}>{r.feathers}</Stat>
          )}
          <Stat label={hitLabel}>{meterHit(r, true)}</Stat>
          <p className="note">{hit}</p>
          <Stat
            label={
              page === 'frozen-corpses'
                ? t('Net gain per encounter', '每遇到一具尸体的净增益')
                : t('Net gain this action', '本次额外收益')
            }
          >
            <Money n={r.gain} signed full />
          </Stat>
          <Stat
            label={
              page === 'frozen-corpses'
                ? t('Full gain in best eligible pool', '最优掉落池满进度增益')
                : t('Gain at full meter', 'RNG Meter 满时的额外收益')
            }
          >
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
                      '当前阶级的概率，未计 Magic Find 和 Dye 轮换。',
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
      {pack && (
        <Editor
          label={t('Collection chance', '获得概率')}
          note={t(
            'Chance to collect at least one pack at these stakes. Set the average number of bottles in Modifiers to price your rewards.',
            '在本档实验中至少获得一组的概率。收益按加成设置中填写的平均瓶数计算。',
          )}
          unit="%"
          fallback={0}
          max={100}
          digits={6}
          value={s.rates[key]}
          set={(v) => change({ rates: replace(s.rates, key, v) })}
        />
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
            '当前 Bazaar 没有买单。没有 NPC 收购价或自定义价格时，即时出售按零计。',
          )}
        </p>
      )}
      {bin && (
        <Stat label={t('Lowest BIN', '最低 BIN') + ' · ' + bin.listings + t(' listings', ' 个在售')}>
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
          'Personal values are final coins per item. They replace quotes and fees on the corresponding side in any mode. Turn off to restore automatic prices.',
          '自定义的单位净价会替代相应一侧的行情、NPC 收购和费用。关闭开关即可恢复自动报价。',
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
