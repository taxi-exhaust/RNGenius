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
    mayor: t.market.election,
  }
  const statuses = {
    snapshot: t.market.snapshot,
    updating: t.common.updating,
    current: t.market.updated,
    cached: t.market.cache,
    failed: t.market.updateFailed,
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
        aria-label={t.market.refreshFeed(labels[feed])}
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
        {t.market.fees}
        <IconChevronDown />
      </summary>
      <div>
        <Field label={t.market.preferNpc} note={t.market.moteHint}>
          <Toggle label={t.market.npcOffers} checked={g.npc} onChange={(npc) => global({ npc })} />
        </Field>
        <Field
          label={t.market.applyTaxes}
          note={t.market.effectiveTax + ' · ' + chance(data?.prices.salesTax ?? 0, true)}
        >
          <Toggle label={t.market.taxes} checked={g.taxes} onChange={(taxes) => global({ taxes })} />
        </Field>
        <Field label={t.market.flipper} note={t.market.flipperHint}>
          <Numeric
            label={t.market.flipper}
            value={g.flipper}
            max={2}
            onChange={(flipper) => global({ flipper })}
          />
        </Field>
        <Field label={t.market.fastSale} note={t.market.fastSaleHint}>
          <span className="numbox">
            <Numeric
              label={t.market.discount}
              value={g.binDiscount}
              digits={2}
              max={100}
              onChange={(binDiscount) => global({ binDiscount })}
            />
            <span>%</span>
          </span>
        </Field>
        <Field label={t.market.durationFee} note={t.market.durationHint}>
          <Numeric
            label={t.market.durationFee}
            value={g.binDurationFee}
            onChange={(binDurationFee) => global({ binDurationFee })}
          />
        </Field>
        <Field label={t.market.derpy} note={t.market.derpyHint}>
          <PerkSelect label="Derpy" perk="QUAD TAX" value={g.derpy} onChange={(derpy) => global({ derpy })} />
        </Field>
      </div>
    </details>
  )
}
export function Market() {
  const {
    feeds: { market, recentStatus },
    t,
    time,
    viewMarket,
    g,
    global,
  } = useUI()
  return (
    <Dialog
      wide
      title={t.market.settings}
      footer={
        <button className="link-row" type="button" onClick={() => viewMarket()}>
          {t.market.ranking} <IconChevronRight />
        </button>
      }
    >
      {g.priceMode === 'recent' && (
        <>
          <Stat label={t.market.recentMedian}>
            {recentStatus === 'updating' ? (
              t.common.updating
            ) : market.recent ? (
              <time dateTime={new Date(market.recent.ts).toISOString()}>{time(market.recent.ts)}</time>
            ) : (
              t.market.usingLive
            )}
          </Stat>
          <p className="note">{t.strategy.priceHint}</p>
        </>
      )}
      <div className="feed-list">
        <QuoteStatus feed="bazaar" />
        <QuoteStatus feed="auctions" />
        <QuoteStatus feed="mayor" />
      </div>
      <p className="note">
        {t.market.localTime} · {t.market.mayor(market.mayor.name)}
        {market.mayor.minister && ' · ' + t.market.minister(market.mayor.minister)}
      </p>
      <Field label={t.market.includeAuctions} note={t.market.refreshHint}>
        <Toggle
          label={t.market.includeAuctions}
          checked={g.autoAuction}
          onChange={(autoAuction) => global({ autoAuction })}
        />
      </Field>
      <FeeSettings />
      <h3>{g.priceMode === 'recent' ? t.market.liveFallback : t.market.pricing}</h3>
      <Stat label={t.market.bazaarBuy}>
        {g.buyMode === 'instant' ? t.market.instantBuy : t.market.buyOrder}
      </Stat>
      <Stat label={t.market.bazaarSell}>
        {g.sellMode === 'instant' ? t.market.instantSell : t.market.sellOrder}
      </Stat>
      <Stat label="Auction House">
        {g.sellMode === 'instant' ? t.market.discountedBin(number(g.binDiscount)) : t.market.lowestBin}
      </Stat>
      <p className="note">{t.market.ordersHint}</p>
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
          label={t.market.override(label)}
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
      manual: t.common.custom,
      npc: t.market.npcSale,
      recent: t.market.recentMedian,
      bazaar: 'Bazaar',
      auction: t.market.lowestBin,
      none: q.missing ? t.market.noQuote : t.market.untradeable,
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
  const recent = g.priceMode === 'recent' ? market.recent?.prices[id] : undefined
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
          {info.wiki && <External url={wiki + info.wiki}>{t.market.wiki}</External>}
        </div>
      </div>
      <DropDetails id={id} />
      {pairChance !== undefined && (
        <Stat label={t.market.pairAppears}>
          {r?.approximate ? '≈' : ''}
          {chance(pairChance, true)}
        </Stat>
      )}
      {manual && (
        <p className="note warning">
          {t.market.unverifiedHint} {s.requirements[id] ? t.market.customXp : t.market.estimatedXp} ·{' '}
          {number(manual)}
        </p>
      )}
      {!r && !manual && drop && (
        <Stat label={t.common.meterTarget}>
          {drop.need ? t.market.unavailable + ' · ' + number(drop.need) + ' XP' : t.market.dropOnly}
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
            ? t.market.restoreTarget
            : manual
              ? t.market.simulateTarget
              : t.market.setTarget}
        </button>
      )}
      {r && (
        <>
          <h3>{t.market.selected}</h3>
          <Stat label={r.feathers ? t.market.afterFeathers : t.market.storedXp}>
            {number(data.plan.xp + (r.feathers ?? 0) * ANANKE_XP)} / {number(r.need)}
          </Stat>
          {r.feathers !== undefined && <Stat label={t.market.feathers}>{r.feathers}</Stat>}
          <Stat label={hitLabel}>{meterHit(r, true)}</Stat>
          <p className="note">{hit}</p>
          <Stat label={page === 'frozen-corpses' ? t.market.gainPerEncounter : t.market.gainNow}>
            <Money n={r.gain} signed full />
          </Stat>
          <Stat label={page === 'frozen-corpses' ? t.market.bestPool : t.market.fullGain}>
            <Money n={r.guaranteed} signed full />
          </Stat>
          <Stat label={t.market.perThousand}>
            <Money n={r.valuePerXP * 1000} full />
          </Stat>
          {g.objective === 'long' && (
            <Stat label={t.market.afterXpCost} important>
              <Money n={r.advantage} signed full />
            </Stat>
          )}
          <p className="note">
            {t.market.gainHint}
            {r.approximate && t.market.estimatedRate}
          </p>
          <Editor
            label={t.common.requiredXp}
            note={t.market.meterHint}
            min={1}
            digits={0}
            fallback={r.need}
            value={s.requirements[id]}
            set={(v) => change({ requirements: replace(s.requirements, id, v) })}
          />
          {(page === 'slayer' || page === 'experimentation') && (
            <Editor
              label={t.market.dropRate}
              unit="%"
              note={page === 'slayer' ? t.market.tierHint : t.market.stakesHint}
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
          label={t.market.collectionChance}
          note={t.market.collectionHint}
          unit="%"
          fallback={0}
          max={100}
          digits={6}
          value={s.rates[key]}
          set={(v) => change({ rates: replace(s.rates, key, v) })}
        />
      )}
      <h3>{t.market.value}</h3>
      {recent !== undefined && <Stat label={t.market.recentMedian}>{number(recent)}</Stat>}
      {book && (
        <Stat label={t.market.bidAsk}>
          {number(book.bids[0]?.[0])} / {number(book.asks[0]?.[0])}
        </Stat>
      )}
      {recent === undefined && book?.bids.length === 0 && <p className="note warning">{t.market.noBids}</p>}
      {bin && (
        <Stat label={t.market.lowestBin + ' · ' + t.market.listings(bin.listings)}>{number(bin.price)}</Stat>
      )}
      {info.npc > 0 && <Stat label={t.market.npcPrice}>{number(info.npc)}</Stat>}
      <Stat label={t.market.unitCost + ' · ' + source(buy)}>{buy.via === 'none' ? '—' : number(buy.net)}</Stat>
      <Stat label={t.market.netSale + ' · ' + source(sell)}>{number(sell.net)}</Stat>
      <p className="note">{t.market.personalHint}</p>
      <Editor
        label={t.market.sellValue}
        note={t.market.proceeds}
        value={saved?.sell}
        fallback={sell.net}
        set={(v) => price('sell', v)}
      />
      <Editor
        label={t.market.buyCost}
        note={t.market.paid}
        value={saved?.buy}
        fallback={buy.net}
        set={(v) => price('buy', v)}
      />
    </Dialog>
  )
}
