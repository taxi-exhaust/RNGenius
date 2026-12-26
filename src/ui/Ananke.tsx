import { IconChevronRight } from '@tabler/icons-react'
import { ANANKE_ID, ANANKE_XP, type Ananke } from '../domain/ananke'
import { Money, Sprite, Stat } from './components'
import { useResults } from './context'
import { number } from './language'

function summary(a: Ananke, { t, data }: ReturnType<typeof useResults>) {
  if (a.count) return t.ananke.beforeStart(a.count)
  if (data.plan.goal && data.plan.xp >= data.plan.goal.need && (data.plan.locked || !a.alternative))
    return t.ananke.full
  if (!Number.isFinite(a.price)) return t.ananke.noPrice
  return t.ananke.noFeather
}

export function AnankeAdvice() {
  const ui = useResults()
  const {
    t,
    show,
    data: { plan },
    s,
    g,
  } = ui
  const a = plan.ananke
  if (!a) return null
  const quoted = Number.isFinite(a.price)
  const other = a.alternative
  const requirePayback = g.objective === 'next' || !s.allowAnankeLoss
  return (
    <div className="feather-advice ananke-advice" data-count={a.count}>
      <button className="feather-price" type="button" onClick={() => show({ id: ANANKE_ID })}>
        <Sprite id={ANANKE_ID} size={32} />
        <span>
          Ananke Feather
          <small>
            {quoted ? (
              <>
                {t.common.price}
                <Money n={a.price} />
              </>
            ) : (
              t.common.enterQuote
            )}
          </small>
        </span>
      </button>
      <div className="feather-rule">
        <strong>{summary(a, ui)}</strong>
        <span>
          {a.count ? (
            <>
              {number(plan.xp)} → {number(a.rollXP)} XP · {t.ananke.cost}
              <Money n={a.cost} />
            </>
          ) : !quoted ? (
            t.ananke.enterPrice
          ) : requirePayback && !other && plan.goal && plan.xp < plan.goal.need ? (
            t.ananke.noGain
          ) : (
            t.ananke.perFeather
          )}
        </span>
      </div>
      <button className="feather-result" type="button" onClick={() => show('profit')}>
        {other ? (
          <>
            <strong>
              <Money n={a.count ? other.cashGain : other.valueGain} signed />
            </strong>
            <small>{a.count ? t.ananke.netChange : t.ananke.alternative(other.count)}</small>
          </>
        ) : (
          t.ananke.breakdown
        )}
      </button>
    </div>
  )
}

export function AnankeBreakdown() {
  const ui = useResults()
  const {
    t,
    show,
    g,
    data: { plan },
  } = ui
  const a = plan.ananke
  if (!a) return null
  const other = a.alternative
  return (
    <>
      <h3>{t.ananke.title}</h3>
      <p className="note">
        {summary(a, ui)}
        {t.ananke.rules}
        {g.objective === 'long' && ui.s.allowAnankeLoss ? t.ananke.futureSavings : t.ananke.immediateGain}
      </p>
      <Stat
        label={
          <button type="button" className="inline-link" onClick={() => show({ id: ANANKE_ID })}>
            <Sprite id={ANANKE_ID} />
            {t.common.featherPrice}
            <IconChevronRight size={14} />
          </button>
        }
      >
        {Number.isFinite(a.price) ? <Money n={a.price} full /> : t.common.missingPrice}
      </Stat>
      {a.count > 0 && (
        <>
          <Stat label={t.ananke.featherCost + ' × ' + a.count}>
            <Money n={a.cost} full />
          </Stat>
          <Stat label={t.ananke.beforeMatch}>
            {number(plan.xp)} + {number(a.count * ANANKE_XP)} = {number(a.rollXP)} XP
          </Stat>
        </>
      )}
      {other && (
        <>
          <Stat important={g.objective === 'next'} label={t.ananke.alternativeGain(other.count)}>
            <Money n={other.cashGain} signed full />
          </Stat>
          {g.objective === 'long' && (
            <Stat important label={t.ananke.futureGain}>
              <Money n={other.valueGain} signed full />
            </Stat>
          )}
          <p className="note">{t.ananke.comparison}</p>
        </>
      )}
    </>
  )
}
