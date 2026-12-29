import { IconChartBar, IconChevronRight, IconInfoCircle, IconSnowflake } from '@tabler/icons-react'
import { corpses } from '../domain/data'
import { planEarnings } from '../domain/earnings'
import { Dialog, Money, Sprite, Stat } from './components'
import { useResults, useUI } from './context'
import { number, routeNames } from './language'
import { useOdds } from './Odds'
import { ProfitEquation, AverageReturn } from './Profit'
import { phaseText } from './Timeline'

type Results = ReturnType<typeof useResults>

// Only the phase says what to select. A ready but unprofitable guarantee
// can still appear in plan.selected while the correct move is to wait.
function advice(ui: Results) {
  const {
    t,
    item,
    data: { plan },
    page,
  } = ui
  const p = plan.phase
  const { via, open, target, resetTarget } = phaseText(p, ui)
  const frozen = page === 'frozen-corpses'
  if (p.kind === 'missing')
    return {
      title: t.advice.addPrices,
      detail: t.advice.priceHint,
    }
  if (!plan.goal)
    return {
      title: t.advice.noTarget,
      detail: t.advice.checkUnlocks,
    }
  if (p.byType) return { title: t.advice.chooseByType, detail: target }
  const name = p.id ? item(p.id) : ''
  if (p.feathers && p.id) {
    return {
      title: t.common.selectItem(name),
      detail: p.kind === 'claim' ? t.advice.anankeClaim(p.feathers) : t.advice.anankeTarget(p.feathers),
    }
  }
  switch (p.kind) {
    case 'target': {
      const temporary = p.id !== plan.goal.id
      return {
        title: t.common.selectItem(name),
        detail: frozen ? open : temporary ? t.advice.scale : t.advice.keepSelected,
        mention: !frozen && temporary ? plan.goal.id : undefined,
      }
    }
    case 'claim':
      if (via)
        return {
          title: t.advice.claimFrom(via),
          detail: t.advice.setMeter,
          mention: p.id,
        }
      if (page === 'catacombs')
        return {
          title: t.common.selectItem(name),
          detail: p.kismet ? t.advice.guaranteedReroll : t.advice.guaranteedChest,
        }
      return {
        title: t.common.claimItem(name),
        detail: page === 'experimentation' ? t.advice.matchPair : t.advice.ready,
      }
    case 'hold':
      return {
        title: t.advice.wait,
        detail: t.advice.expensive,
      }
    case 'skip':
      return {
        title: t.advice.skipAll,
        detail: t.advice.skipHint,
      }
    case 'save': {
      if (!frozen && plan.xp >= plan.goal.need)
        return {
          title: resetTarget ? t.timeline.resetTarget : t.common.saveXp,
          detail: t.advice.fullMeter,
        }
      const single = frozen && open && !(p.open & (p.open - 1))
      return {
        title: single ? t.advice.only(open) : open || t.advice.saveXp,
        detail: resetTarget ? t.advice.resetFor : t.advice.saveFor,
        mention: plan.goal.id,
      }
    }
  }
}

export function ChoiceHeader() {
  const { page, route, t } = useUI()
  return (
    <header className="control-bar">
      <h1 className="pixel">
        {page === 'frozen-corpses' ? (
          <IconSnowflake size={20} />
        ) : (
          <Sprite id={routeNames[page].icon} size={32} />
        )}
        {route(page)}
      </h1>
      <span className="recommendation-label">{t.advice.recommended}</span>
    </header>
  )
}

export function CurrentChoice() {
  const ui = useResults()
  const {
    t,
    item,
    show,
    page,
    data: { plan },
    viewMarket,
  } = ui
  const { meterHit, hit } = useOdds()
  const { title, detail, mention } = advice(ui)
  const p = plan.phase
  const extras =
    !p.byType && p.kind === 'claim' && page === 'frozen-corpses'
      ? corpses.filter((_, i) => p.open & ~p.eligible & (1 << i)).join(' + ')
      : ''
  const id = (p.kind === 'target' || p.kind === 'claim') && p.id
  const showChance = id && !(page === 'frozen-corpses' && p.kind === 'claim')
  return (
    <div className="current-choice">
      <h2 className="pixel" data-long={title.length > 22} aria-live="polite">
        {id ? (
          <button type="button" onClick={() => show({ id })}>
            {title}
          </button>
        ) : p.kind === 'missing' ? (
          <button type="button" onClick={() => viewMarket('unpriced')}>
            {title}
          </button>
        ) : (
          title
        )}
      </h2>
      {showChance && plan.selected && (
        <button className="choice-chance" title={hit} type="button" onClick={() => show({ id })}>
          <Sprite id={id} size={32} />
          {meterHit(plan.selected)} {page === 'frozen-corpses' ? t.advice.perEncounter : t.advice.hit}
          <IconChevronRight size={15} />
        </button>
      )}
      <p>
        {detail}
        {mention && (
          <button className="named-item" type="button" onClick={() => show({ id: mention })}>
            {item(mention)}
          </button>
        )}
        {extras && (
          <span className="other-open">
            {t.advice.alsoOpen}
            {extras}
          </span>
        )}
      </p>
    </div>
  )
}

function Reason() {
  const {
    t,
    item,
    g,
    data: { plan, events },
  } = useResults()
  const { phase, goal, selected, xp } = plan
  if (phase.kind === 'missing' || !goal) return null
  if (plan.switchAdjusted && plan.switchCostPercent)
    return t.strategy.switchReason(number(plan.switchCostPercent))
  if (phase.byType) return t.advice.byTypeHint
  if (phase.kind === 'hold') return t.advice.holdHint
  if (phase.kind === 'skip') return t.advice.skipReason
  if (plan.ananke?.count && selected) {
    const a = plan.ananke
    const future = g.objective === 'long' ? t.advice.futureGain(number(a.valueGain)) : ''
    return t.advice.anankeReason({
      xp: number(a.rollXP),
      cost: number(a.cost),
      gain: number(a.cashGain),
      future,
      remaining: number(Math.max(0, a.rollXP - selected.need)),
    })
  }
  if (phase.kind === 'claim' && selected)
    return t.advice.hitCost({ cost: number(selected.need), remaining: number(xp - selected.need) })
  const tradeoff = plan.decisions.findIndex((d) => d.open && d.cash < 0 && d.value >= 0)
  if (tradeoff !== -1 && events.length > 1) {
    const d = plan.decisions[tradeoff]
    const e = events[tradeoff]
    return t.advice.recoverLoss({
      corpse: e.name,
      loss: number(-d.cash, 0),
      xp: number(e.xp),
      gain: number(d.progressValue, 0),
    })
  }
  if (!xp) return t.advice.zeroXp
  if (phase.kind === 'target' && selected)
    return t.advice.targetGain({ target: item(selected.id), gain: number(selected.advantage) })
  return g.objective === 'long' ? t.advice.saveReason : t.advice.noGain
}

export function Explanation() {
  const ui = useResults()
  const {
    t,
    item,
    show,
    page,
    g,
    data: { plan, events },
    viewMarket,
  } = ui
  const { goal } = plan
  const frozen = page === 'frozen-corpses'
  const { title, detail, mention } = advice(ui)
  return (
    <Dialog title={t.common.why}>
      <div className="profit-advice">
        <strong>
          {title} · {number(plan.xp)} XP
        </strong>
        <p>
          {detail}
          {mention && item(mention)}
        </p>
      </div>
      <p>
        <Reason />
      </p>
      {plan.phase.missing !== 0 && (
        <button className="inline-link" type="button" onClick={() => viewMarket('unpriced')}>
          {t.advice.missingKeys} <IconChevronRight size={16} />
        </button>
      )}
      <h3>{frozen ? t.advice.average : t.advice.expectedProfit}</h3>
      {frozen && <p className="note">{t.advice.weightHint}</p>}
      <ProfitEquation result={planEarnings(events, plan)} />
      {plan.average && <AverageReturn average={plan.average} />}
      {g.objective === 'long' && !frozen && !plan.average && (
        <p className="note">{t.advice.horizon(plan.horizon)}</p>
      )}
      {goal && (
        <>
          <h3>{plan.locked ? t.common.fullGoal : t.common.meterScale}</h3>
          <p>{plan.locked ? t.advice.pinned : t.advice.auto}</p>
          <Stat label={item(goal.id)}>{number(goal.need)} XP</Stat>
          <Stat label={t.advice.guaranteeValue}>
            <Money n={goal.valuePerXP * 1000} full />
          </Stat>
        </>
      )}
      <button type="button" className="link-row" onClick={() => show(frozen ? 'encounters' : 'profit')}>
        <IconChartBar size={18} />
        {t.advice.breakdown}
        <IconChevronRight size={17} />
      </button>
      <button type="button" className="link-row" onClick={() => show('method')}>
        <IconInfoCircle size={18} />
        {t.common.howItWorks}
        <IconChevronRight size={17} />
      </button>
    </Dialog>
  )
}
