import { useState } from 'react'
import { IconMinus, IconPlus, IconChevronRight } from '@tabler/icons-react'
import { corpses } from '../domain/data'
import type { Path } from '../domain/mineshaft'
import { useResults } from './context'
import { art } from './paths'
import { number, chance } from './language'
import { Dialog, Loading, Money, Sprite, Stat } from './components'

function Sequence({ path, counts }: { path: Path; counts: number[] }) {
  const { t, corpse, item, g } = useResults()
  const [results, set] = useState<boolean[]>([])
  const steps = []
  const skipped = counts.slice()
  let row = path
  let hadTarget = false
  while (row.step) {
    const idx = steps.length
    const { index, id, hit, miss, chance: p, net, progressValue } = row.step
    skipped[index]--
    const got = !!hit && (p === 1 || !!results[idx])
    const next = got ? hit! : miss
    const xp = row.xp
    const choose = (flag: boolean) => set([...results.slice(0, idx), flag])
    steps.push(
      <div key={idx} className="shaft-step">
        <div className="shaft-line">
          <span>
            {idx + 1}. {t.mineshaft.openCorpse(corpse(index))}
          </span>
          <span>
            {number(xp)} → {number(next.xp)} XP
          </span>
        </div>
        <div className="shaft-line">
          {id ? (
            <span className="item-label">
              <Sprite id={id} size={32} />
              {item(id)} · {chance(p)}
            </span>
          ) : (
            <span>{hadTarget ? t.timeline.resetTarget : t.mineshaft.leaveEmpty}</span>
          )}
          <Money n={net + progressValue} signed />
        </div>
        {g.objective === 'long' && (
          <div className="shaft-line shaft-values">
            <span>
              {t.common.netNow} <Money n={net} signed />
            </span>
            <span>
              {t.common.xpChange} <Money n={progressValue} signed />
            </span>
          </div>
        )}
        {hit && p < 1 && xp > 0 && (
          <div className="outcomes" role="group" aria-label={t.mineshaft.outcome(idx + 1)}>
            <button className="plain-btn" type="button" aria-pressed={!got} onClick={() => choose(false)}>
              {t.mineshaft.miss}
            </button>
            <button className="plain-btn" type="button" aria-pressed={got} onClick={() => choose(true)}>
              {t.mineshaft.hit}
            </button>
          </div>
        )}
      </div>,
    )
    hadTarget = !!id
    row = next
  }
  return (
    <section className="path">
      {steps}
      {skipped.some((n) => n > 0) && (
        <div className="shaft-step">
          <div className="shaft-line">
            <span>{t.common.skip}</span>
            <span>
              {skipped
                .map((n, i) => (n ? corpse(i) + ' × ' + n : ''))
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
        </div>
      )}
    </section>
  )
}

export function Mineshaft() {
  const {
    t,
    data: { shaft, plan },
    calculating,
    s,
    corpse,
    change,
    g,
    viewMarket,
  } = useResults()
  const total = s.shaft.reduce((sum, n) => sum + n, 0)
  function adjust(i: number, delta: number) {
    const counts = s.shaft.slice()
    if (i === 3 || counts[3]) counts.fill(0)
    counts[i] = Math.max(0, counts[i] + delta)
    change({ shaft: counts })
  }
  return (
    <Dialog wide title={t.common.planMineshaft}>
      <p className="intro">{t.mineshaft.instructions}</p>
      {s.excluded !== 0 && (
        <p className="note">
          {t.mineshaft.excluded + ' · ' + corpses.filter((_, i) => s.excluded & (1 << i)).join(', ')}
        </p>
      )}
      <div className="shaft-inputs">
        {corpses.map((name, i) => (
          <div key={name}>
            <img src={art(name.toLowerCase())} alt="" />
            <strong>{corpse(i)}</strong>
            <div className="counter">
              <button
                type="button"
                disabled={!s.shaft[i]}
                aria-label={t.mineshaft.remove(corpse(i))}
                onClick={() => adjust(i, -1)}
              >
                <IconMinus />
              </button>
              <span>{s.shaft[i]}</span>
              <button
                type="button"
                disabled={!!(s.excluded & (1 << i)) || (i === 3 ? !!s.shaft[3] : total >= 4)}
                aria-label={t.mineshaft.add(corpse(i))}
                onClick={() => adjust(i, 1)}
              >
                <IconPlus />
              </button>
            </div>
          </div>
        ))}
      </div>
      {!total ? (
        <p className="note">{t.mineshaft.start}</p>
      ) : !shaft || calculating ? (
        <Loading />
      ) : (
        <>
          <Stat label={t.mineshaft.initialXp}>{number(plan.xp)} XP</Stat>
          <Stat label={t.mineshaft.netCoins} important={g.objective === 'next'}>
            <Money n={shaft.path.cash} full signed />
          </Stat>
          {g.objective === 'long' && (
            <>
              <Stat label={t.common.xpChange}>
                <Money n={shaft.increment - shaft.path.cash} full signed />
              </Stat>
              <Stat label={t.mineshaft.profitWithXp} important>
                <Money n={shaft.increment} full signed />
              </Stat>
            </>
          )}
          <Stat label={t.mineshaft.exitXp}>{number(shaft.path.endXP)} XP</Stat>
          {shaft.missing.length > 0 && (
            <button type="button" className="link-row" onClick={() => viewMarket('unpriced')}>
              {t.mineshaft.missingCost + ' · ' + shaft.missing.map(corpse).join(', ')}
              <IconChevronRight />
            </button>
          )}
          <h3>{t.mineshaft.openingOrder}</h3>
          <p className="note">{t.mineshaft.averageHint}</p>
          <Sequence key={s.shaft.join('') + ':' + plan.xp} path={shaft.path} counts={shaft.counts} />
          <p className="note">{g.objective === 'long' ? t.mineshaft.longHint : t.mineshaft.nextHint}</p>
        </>
      )}
    </Dialog>
  )
}
