import { AnankeAdvice } from './Ananke'
import type { Kismet } from '../domain/kismet'
import { IconInfoCircle, IconListDetails, IconLoader2, IconPencil } from '@tabler/icons-react'
import { corpses } from '../domain/data'
import { type Ranked } from '../domain/strategy'
import { useUI, useResults } from './context'
import { Sprite, Loading, Numeric, Money } from './components'
import { number, chance } from './language'
import { art } from './paths'
import { Timeline } from './Timeline'
import { percentXP } from './timelineLayout'

export function FocusSelect() {
  const { page, corpse, focus, t, change } = useUI()
  return page === 'frozen-corpses' ? (
    <div role="group" aria-label={t.common.corpseType} className="focus-options">
      {corpses.map((name, i) => (
        <button
          type="button"
          className="plain-btn"
          aria-pressed={i === focus}
          onClick={() => change({ focus: i })}
          key={name}
        >
          <img alt="" src={art(name.toLowerCase())} />
          {corpse(i)}
        </button>
      ))}
    </div>
  ) : null
}

export function useRanking() {
  const { data, t, g } = useResults()
  const d = data.plan
  const zero = (d.ananke?.rollXP ?? d.xp) === 0
  const label = zero ? t.panels.perThousand : g.objective === 'next' ? t.panels.addedProfit : t.panels.planGain
  const value = (r: Ranked) => (zero ? 1000 * r.valuePerXP : r.advantage)
  const info = d.ananke && !zero ? t.panels.anankeHint : zero ? t.panels.zeroHint : t.panels.gainHint
  return {
    label,
    value,
    d,
    info,
  }
}

// XP matters only when the two decisions have different reset outcomes.
// Keep the usual single cutoff when it classifies all possible offers.
export function KismetConditions({ rule }: { rule: Kismet }) {
  const { t } = useResults()
  const target = rule.targetRule
  if (target === undefined) return null
  const condition = (n: number) =>
    n > 0 ? (
      <>
        {t.panels.rerollBelow}
        <Money n={n} full />
        {t.panels.coins}
      </>
    ) : (
      t.panels.keepFirst
    )
  return (
    <>
      {rule.appearance < 1 && (
        <div>
          {t.panels.withoutTarget}
          {condition(rule.threshold)}
        </div>
      )}
      <div>
        {t.panels.withTarget}
        {condition(target)}
      </div>
    </>
  )
}

function KismetAdvice() {
  const { t, show, chest, data, g } = useResults()
  const d = data.plan.decisions[0]
  const k = d.kismet
  if (!k) return null
  const top = chest(data.events[0].details!.top)
  const priced = Number.isFinite(k.price)
  const reroll = k.retry > 0
  const long = g.objective === 'long'
  return (
    <div className="feather-advice kismet-advice" data-reroll={reroll}>
      <button
        className="feather-price kismet-price"
        type="button"
        onClick={() => show({ id: 'KISMET_FEATHER' })}
      >
        <Sprite id="KISMET_FEATHER" size={32} />
        <span>
          Kismet Feather
          <small>
            {priced ? (
              <>
                {t.common.price}
                <Money n={k.price} />
              </>
            ) : (
              t.common.enterQuote
            )}
          </small>
        </span>
      </button>
      <div className="feather-rule kismet-rule">
        {reroll && k.targetRule !== undefined ? (
          <div className="kismet-conditions">
            <KismetConditions rule={k} />
          </div>
        ) : (
          <strong>
            {reroll ? (
              <>
                {t.panels.rerollThreshold}
                <Money n={k.threshold} full />
                {t.panels.coins}
              </>
            ) : (
              t.panels.skipReroll
            )}
          </strong>
        )}
        <span>
          {!priced ? t.panels.missingFeatherPrice : reroll ? t.panels.checkChest(top) : t.panels.keepOffer(top)}
        </span>
      </div>
      {reroll && (
        <button className="feather-result kismet-result" type="button" onClick={() => show('profit')}>
          <strong>
            <Money n={long ? k.valueGain : k.cashGain} signed />
            {t.panels.perRun}
          </strong>
          <small>
            {t.panels.rerollChance}
            {chance(k.retry)}
          </small>
        </button>
      )}
    </div>
  )
}

function Meter() {
  const ui = useResults()
  const { t, item, page, data, show, s, viewMarket } = ui
  const { plan, guide } = data
  const target = plan.goal
  if (!target && data.events.some((e) => !e.disabled && !Number.isFinite(e.cost)))
    return (
      <div className="empty">
        <IconInfoCircle />
        <button type="button" className="inline-link" onClick={() => viewMarket('unpriced')}>
          {t.panels.missingCosts}
        </button>
      </div>
    )
  if (!target)
    return (
      <div className="empty">
        <IconInfoCircle />
        {page === 'catacombs'
          ? !s.classMilestone
            ? t.panels.milestoneRequired
            : t.panels.rankRequired
          : page === 'frozen-corpses'
            ? t.panels.noSpawn
            : t.panels.noDrop}
      </div>
    )
  const x = s.xp + data.bonusXP
  const current = plan.locked ? Math.min(x, target.need) : x
  const percent = percentXP(current, target.need, current > target.need ? 2 : 1)
  const shown = Number(percent.slice(0, -1).replaceAll(',', ''))
  const meterText = number(current) + ' / ' + number(target.need) + ' XP'
  const name = item(target.id)
  const advice =
    plan.phase.kind === 'hold'
      ? t.panels.tooExpensive
      : !plan.locked &&
          (page === 'frozen-corpses' ||
            (guide && (guide.limit > guide.scale || guide.phases.at(-1)?.id !== target.id)))
        ? t.common.meterScale
        : t.common.fullGoal
  return (
    <>
      <div className="meter-detail">
        <button
          type="button"
          className="goal"
          onClick={() => show({ id: target.id })}
          aria-label={t.panels.viewItem(name)}
        >
          <span className="target-image">
            <Sprite id={target.id} size={64} />
          </span>
          <span className="target-info">
            <span className="target-note">
              {advice}
              {plan.locked && t.panels.pinned}
            </span>
            <span className={'target-name pixel' + (name.length > 22 ? ' long-name' : '')}>{name}</span>
          </span>
        </button>
        <div className="progress-summary">
          <div
            className="progress-value"
            role="progressbar"
            aria-label={name}
            aria-valuetext={meterText}
            aria-valuenow={shown}
            aria-valuemin={0}
            aria-valuemax={Math.max(100, shown)}
          >
            <span title={meterText}>{meterText}</span>
            <strong className="pixel">{percent}</strong>
          </div>
          {x < target.need && (
            <small>
              {number(target.need - x)} XP {t.panels.remaining}
            </small>
          )}
          {x > target.need && (
            <small>
              +{number(x - target.need)} XP {plan.locked ? t.panels.carriedOver : t.panels.aboveFull}
            </small>
          )}
        </div>
      </div>
      {guide && <Timeline guide={guide} key={[page, target.id, guide.limit].join('/')} />}
    </>
  )
}
function InputBar() {
  const { s, t, change } = useUI()
  const label = t.panels.storedXp
  return (
    <label className="input-bar">
      {label}
      <span className={'xp-input' + (number(s.xp).length > 9 ? ' many-digits' : '')}>
        <Numeric label={label} value={s.xp} digits={2} onChange={(xp) => change({ xp })} />
        <IconPencil aria-hidden="true" />
      </span>
    </label>
  )
}

export function Panels() {
  const { t, show, data, calculating } = useUI()
  return (
    <section className="panels panel frame meter-panel" id="meter" aria-busy={calculating}>
      <header className="panel-header">
        <h2 className="pixel">
          <Sprite id="XP_ORB" size={32} />
          RNG Meter
        </h2>
        {data?.guide && <span className="meter-hint">{t.panels.editXp}</span>}
        {calculating && <IconLoader2 className="spin" />}
        <InputBar />
        <button
          className="soft-btn all-ranges"
          disabled={!data?.plan.goal}
          type="button"
          aria-label={t.panels.allXpRanges}
          onClick={() => show('guide')}
        >
          <IconListDetails />
          <span>{t.panels.allRanges}</span>
        </button>
      </header>
      {data ? <Meter /> : <Loading />}
      {data?.events[0]?.kismet && <KismetAdvice />}
      {data?.plan.ananke && <AnankeAdvice />}
      {data?.events[0]?.details?.unknownUltra === 1 && <p className="note warning">{t.panels.unknownRates}</p>}
    </section>
  )
}
