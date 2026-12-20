import { IconInfoCircle, IconChevronRight } from '@tabler/icons-react'
import { type Phase } from '../domain/strategy'
import { useResults } from './context'
import { Money, Sprite, Dialog, Loading, Stat } from './components'
import { number } from './language'

function Bands({ phases, frozen }: { phases: Phase[]; frozen: boolean }) {
  const {
    data: { plan },
    t,
    item,
  } = useResults()
  const labels = {
    missing: t('Set key price', '请设置钥匙价格'),
    skip: t('Skip', '跳过'),
    save: frozen ? t('Open · save XP', '开启 · 不选目标，保留 XP') : t('Leave meter off', '不选目标，保留 XP'),
    target: frozen ? t('Open · select', '开启 · 选择') : t('Select', '选择'),
    claim: frozen ? t('Open · claim', '开启 · 兑现') : t('Claim', '兑现'),
  }
  return (
    <div className="bands">
      {phases.map(({ from, to, kind, id }) => {
        const current = Math.floor(plan.xp) >= from && Math.floor(plan.xp) <= to
        return (
          <div className={'band ' + kind + (current ? ' active' : '')} key={from}>
            <div>
              <span>
                {number(from)}
                {to !== from ? ' – ' + number(to) : ''} XP
              </span>
              {current && <small>{t('Your XP', '当前进度')}</small>}
            </div>
            <div>
              {labels[kind]}
              {id && (
                <strong>
                  <Sprite id={id} size="1.55em" />
                  {item(id)}
                </strong>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
export function Guide() {
  const {
    page,
    g,
    t,
    corpse,
    focus,
    item,
    show,
    change,
    data: { guide, plan, events },
    calculating,
  } = useResults()
  const frozen = page === 'frozen-corpses'
  const gain = events.reduce(
    (sum, e, i) => sum + (plan.decisions[i].open ? e.weight * plan.decisions[i].cash : 0),
    0,
  )
  const xp = events.reduce((sum, e, i) => sum + (plan.decisions[i].open ? e.weight * e.xp : 0), 0)
  return (
    <Dialog wide title={t('Strategy by XP', '分段策略')}>
      <p className="intro">
        {g.objective === 'long'
          ? t(
              'Recheck the target before each attempt. A full meter can make a rare item worth more than a better early drop.',
              '每次行动前按当前进度重新选目标。某些稀有物品在满进度时比前期最优目标更有价值。',
            )
          : t(
              'Each row maximizes immediate expected profit at the listed progress. It ignores the value of carrying XP forward.',
              '每一行只最大化该进度下的本次期望净收益，忽略留存的经验价值。',
            )}
      </p>
      {plan.goal && plan.goal.valuePerXP > 0 && (
        <>
          <Stat label={t('Highest full-meter value per XP', '满进度时每 XP 价值最高')}>
            <span className="item-label">
              <Sprite id={plan.goal.id} size="1.75em" />
              {item(plan.goal.id)}
            </span>
          </Stat>
          <Stat label={t('XP still required', '距离必得还需')}>{number(plan.goal.remaining)} XP</Stat>
        </>
      )}
      {frozen && (
        <>
          <Stat label={t('Expected cash per mineshaft', '每座 Mineshaft 预计净收益')}>
            <Money n={gain} signed full />
          </Stat>
          <Stat label={t('New XP per mineshaft', '每座 Mineshaft 新增经验')}>+{number(xp)} XP</Stat>
          <p className="note">
            {t(
              'Assumes each corpse starts at your current progress and you follow Open or Skip. XP shown is before spending.',
              '按当前进度分别判断每具尸体，并依照开启或跳过的建议估算。新增经验尚未扣除命中消耗。',
            )}
          </p>
        </>
      )}
      {!guide || calculating ? (
        <Loading />
      ) : (
        <>
          <h3>{t('Approximate switching points', '预计切换区间')}</h3>
          <p className="note">
            {t(
              'At 0 XP the target has no immediate boost. The table favors the best potential payout.',
              '在 0 XP 时目标没有即时加成，此时按满进度的潜在价值排序。',
            )}
          </p>
          {guide.phases.map((rows, i) => (
            <section key={i}>
              {frozen && (
                <div className="band-title">
                  {corpse(i)}
                  <button type="button" className="inline-link" onClick={() => showFor(i)}>
                    {t('Breakdown', '收益明细')}
                    <IconChevronRight size={15} />
                  </button>
                </div>
              )}
              {plan.decisions[i].ranking.length ? (
                <Bands phases={rows} frozen={frozen} />
              ) : (
                <p className="note">{t('No eligible drop', '无可选目标')}</p>
              )}
            </section>
          ))}
          <p className="note">
            {t(
              'Prices and modifiers are held constant. We sample up to ',
              '假设价格和加成不变。进度采样上限为 ',
            ) +
              number(guide.limit) +
              t(
                ' XP, refining detected transitions. Very narrow intervals can be missed. Use the main recommendation near a boundary.',
                ' XP，对检测到的变化进一步细分。极窄区间可能被遗漏。接近分界时请以主页当前值为准。',
              )}
          </p>
        </>
      )}
      <button className="link-row" type="button" onClick={() => show('method')}>
        <IconInfoCircle />
        {t('How it works', '计算方式')}
      </button>
    </Dialog>
  )
  function showFor(index: number) {
    if (index !== focus) change({ focus: index })
    show('profit')
  }
}
