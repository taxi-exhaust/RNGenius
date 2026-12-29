import { planEarnings } from '../domain/earnings'
import { ANANKE_XP } from '../domain/ananke'
import { encounterXP } from '../domain/strategy'
import { IconInfoCircle } from '@tabler/icons-react'
import { useResults } from './context'
import { Money, Sprite, Dialog, Loading, Stat } from './components'
import { AverageReturn } from './Profit'
import { number } from './language'
import { AnankeNote, KismetNote, claimHint, phaseText, range } from './Timeline'
import { percentXP } from './timelineLayout'

export function Guide() {
  const ui = useResults()
  const {
    page,
    t,
    show,
    item,
    change,
    close,
    data: { guide, plan, events, bonusXP },
    calculating,
  } = ui
  const frozen = page === 'frozen-corpses'
  const switches = Math.max(0, (guide?.phases.length ?? 0) - 2)
  return (
    <Dialog wide title={t.common.strategyByXp}>
      {plan.goal && (
        <>
          <Stat label={!plan.locked ? t.common.meterScale : t.guide.fullTarget}>
            <span className="item-label">
              <Sprite id={plan.goal.id} size={32} />
              {item(plan.goal.id)}
            </span>
          </Stat>
          <Stat label={t.common.requiredXp}>{number(plan.goal.need)} XP</Stat>
        </>
      )}
      {frozen && (
        <>
          <p className="intro">{ui.s.sharedTarget ? t.guide.sharedTarget : t.guide.byType}</p>
          <Stat label={ui.g.objective === 'long' ? t.guide.profitWithXp : t.guide.netProfit}>
            <Money n={planEarnings(events, plan).total} signed full />
          </Stat>
          <Stat label={t.guide.newXp}>+{number(encounterXP(events, plan))} XP</Stat>
        </>
      )}
      {plan.average && <AverageReturn average={plan.average} />}
      {!guide || calculating ? (
        <Loading />
      ) : !plan.goal ? (
        <p>{t.guide.noDrop}</p>
      ) : (
        <>
          <h3>{t.common.switches}</h3>
          {guide.limit > guide.scale && (
            <p className="note">{t.guide.guarantee({ target: item(plan.goal.id), xp: number(guide.limit) })}</p>
          )}
          {plan.xp > guide.limit && (
            <p className="profit-advice">
              {t.common.beyondChart}
              {number(plan.xp)} XP · {phaseText(plan.phase, ui).label}
              <AnankeNote phase={plan.phase} ui={ui} />
              <KismetNote phase={plan.phase} ui={ui} compact />
            </p>
          )}
          {plan.switchCostPercent && (
            <p className="note">
              {t.strategy.switchTotal(switches, number(Math.min(100, switches * plan.switchCostPercent)))}
            </p>
          )}
          <p className="note">{t.guide.rangesHint}</p>
          {page === 'catacombs' && (plan.phase.kismet || guide.phases.some((p) => p.kismet)) && (
            <p className="note">{t.guide.cutoffsHint}</p>
          )}
          {page === 'experimentation' && <p className="note">{t.guide.anankeHint(number(ANANKE_XP))}</p>}
          <section className="bands">
            {guide.phases.map((p) => {
              const x = Math.floor(plan.xp)
              const active = plan.xp <= guide.limit && x >= p.from && x <= p.to
              const a = phaseText(p, ui)
              const decision = active ? plan.phase : p
              return (
                <button
                  type="button"
                  className={'band ' + p.kind + (active ? ' active' : '')}
                  key={p.from}
                  disabled={p.to < Math.floor(bonusXP)}
                  onClick={() => {
                    change({ xp: Math.max(0, p.from - bonusXP) })
                    close()
                  }}
                >
                  <span>
                    <b>{range(p)}</b>
                    <span className="band-percent">
                      {percentXP(p.from, guide.scale)}
                      {p.to !== p.from ? ' – ' + percentXP(p.to, guide.scale) : ''}
                    </span>
                    {active && <small>{t.guide.yourXp}</small>}
                  </span>
                  <span>
                    <AnankeNote phase={decision} ui={ui} />
                    <strong>
                      <Sprite id={p.id ?? (p.kind === 'save' ? 'EXP_BOTTLE' : 'CLOCK')} size={32} />
                      {p.kind === 'hold' ? a.title : a.target}
                    </strong>
                    {p.claimAt !== undefined && <span className="claim-at">{claimHint(p, ui)}</span>}
                    {p.kind === 'hold' && <span>{t.guide.editPrice}</span>}
                    {frozen && (
                      <span>
                        {a.open}
                        {a.via && !a.allOpen ? ' · ' + t.guide.from(a.via) : ''}
                      </span>
                    )}
                    <KismetNote phase={decision} ui={ui} compact />
                    {decision.kismet && (
                      <span className="kismet-cutoffs">
                        {p.variedCutoff || decision.variedCutoff || p.cutoff === undefined ? (
                          t.guide.checkMeter
                        ) : (
                          <>
                            {t.guide.cutoffStart}
                            {number(p.cutoff)}
                            {p.endCutoff !== undefined && (
                              <>
                                {t.guide.cutoffEnd}
                                {number(p.endCutoff)}
                              </>
                            )}
                          </>
                        )}
                      </span>
                    )}
                  </span>
                </button>
              )
            })}
          </section>
          <p className="note">{t.guide.estimates}</p>
        </>
      )}
      <button className="link-row" type="button" onClick={() => show('method')}>
        <IconInfoCircle />
        {t.common.howItWorks}
      </button>
    </Dialog>
  )
}
