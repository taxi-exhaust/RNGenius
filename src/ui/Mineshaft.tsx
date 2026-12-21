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
            {idx + 1}. {t('Open ', '开启') + corpse(index)}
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
            <span>{t('Leave the meter off', '不选目标，保留 XP')}</span>
          )}
          <Money n={net + progressValue} signed />
        </div>
        {g.objective === 'long' && (
          <div className="shaft-line shaft-values">
            <span>
              {t('Net now', '本次净收益')} <Money n={net} signed />
            </span>
            <span>
              {t('XP value change', 'XP 价值变化')} <Money n={progressValue} signed />
            </span>
          </div>
        )}
        {hit && p < 1 && xp > 0 && (
          <div className="outcomes" role="group" aria-label={t('Outcome of step ', '步骤结果 ') + (idx + 1)}>
            <button className="plain-btn" type="button" aria-pressed={!got} onClick={() => choose(false)}>
              {t('Miss', '未命中')}
            </button>
            <button className="plain-btn" type="button" aria-pressed={got} onClick={() => choose(true)}>
              {t('Hit', '已命中')}
            </button>
          </div>
        )}
      </div>,
    )
    row = next
  }
  return (
    <section className="path">
      {steps}
      {skipped.some((n) => n > 0) && (
        <div className="shaft-step">
          <div className="shaft-line">
            <span>{t('Skip', '跳过')}</span>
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
    <Dialog wide title={t('Plan a single Mineshaft', '单次 Mineshaft 开启规划')}>
      <p className="intro">
        {t(
          'Enter the corpses still available. A normal mineshaft holds up to four. A Fairy mineshaft has just one Vanguard.',
          '输入尚未开启的尸体数量。普通 Mineshaft 最多四具，Fairy Mineshaft 只有一具 Vanguard。',
        )}
      </p>
      {s.excluded !== 0 && (
        <p className="note">
          {t('Excluded from the plan', '排除的类型') +
            ' · ' +
            corpses.filter((_, i) => s.excluded & (1 << i)).join(', ')}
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
                aria-label={t('Remove ', '减少') + corpse(i)}
                onClick={() => adjust(i, -1)}
              >
                <IconMinus />
              </button>
              <span>{s.shaft[i]}</span>
              <button
                type="button"
                disabled={!!(s.excluded & (1 << i)) || (i === 3 ? !!s.shaft[3] : total >= 4)}
                aria-label={t('Add ', '增加') + corpse(i)}
                onClick={() => adjust(i, 1)}
              >
                <IconPlus />
              </button>
            </div>
          </div>
        ))}
      </div>
      {!total ? (
        <p className="note">{t('Add a corpse to start.', '请先添加尸体。')}</p>
      ) : !shaft || calculating ? (
        <Loading />
      ) : (
        <>
          <Stat label={t('Starting XP', '初始 XP')}>{number(plan.xp)} XP</Stat>
          <Stat
            label={t('Net coins from this shaft', '当前 Mineshaft 的净金币')}
            important={g.objective === 'next'}
          >
            <Money n={shaft.path.cash} full signed />
          </Stat>
          {g.objective === 'long' && (
            <>
              <Stat label={t('XP value change', 'XP 价值变化')}>
                <Money n={shaft.increment - shaft.path.cash} full signed />
              </Stat>
              <Stat label={t('Shaft profit including XP', '当前 Mineshaft 的收益（含 XP）')} important>
                <Money n={shaft.increment} full signed />
              </Stat>
            </>
          )}
          <Stat label={t('Expected XP on exit', '离开时期望进度')}>{number(shaft.path.endXP)} XP</Stat>
          {shaft.missing.length > 0 && (
            <button type="button" className="link-row" onClick={() => viewMarket('unpriced')}>
              {t('Missing key cost', '缺少钥匙报价') + ' · ' + shaft.missing.map(corpse).join(', ')}
              <IconChevronRight />
            </button>
          )}
          <h3>{t('Opening order', '开启顺序')}</h3>
          <p className="note">
            {t(
              'Each step shows profit before the roll. The total averages all possible outcomes. Choose Hit or Miss to preview a path without changing stored XP.',
              '每一步显示抽取前的预计收益，总收益按所有结果的概率加权。切换命中结果可预览后续路线，不会更改已存 XP。',
            )}
          </p>
          <Sequence key={s.shaft.join('') + ':' + plan.xp} path={shaft.path} counts={shaft.counts} />
          <p className="note">
            {g.objective === 'long'
              ? t(
                  'Compares all available opening orders, targets and stopping points, then values the remaining XP for later mineshafts.',
                  '对比所有可行的开启顺序、目标和停止时机，再估算剩余 XP 在后续 Mineshaft 的价值。',
                )
              : t(
                  'Maximizes cash for this entire shaft. XP left at the exit is valued at zero.',
                  '优化整座 Mineshaft 的净利润，离开后留存的 XP 价值按零计。',
                )}
          </p>
        </>
      )}
    </Dialog>
  )
}
