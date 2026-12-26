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
  return (
    <Dialog wide title={t('Strategy by XP', 'XP 分段策略')}>
      {plan.goal && (
        <>
          <Stat label={!plan.locked ? t('Meter scale', '进度条基准') : t('Target at 100%', '满进度目标')}>
            <span className="item-label">
              <Sprite id={plan.goal.id} size={32} />
              {item(plan.goal.id)}
            </span>
          </Stat>
          <Stat label={t('Required XP', '所需 XP')}>{number(plan.goal.need)} XP</Stat>
        </>
      )}
      {frozen && (
        <>
          <p className="intro">
            {ui.s.sharedTarget
              ? t(
                  'The chart uses one preset across all types. The shaft planner can switch after seeing each body.',
                  '图表为各类型预选同一目标。矿井规划可按实际类型切换目标。',
                )
              : t(
                  'Choose a target after seeing the type. For several bodies, use the shaft planner to choose the order.',
                  '根据遇到的类型选择目标。矿井里有多具时，可用矿井规划确定顺序。',
                )}
          </p>
          <Stat
            label={
              ui.g.objective === 'long'
                ? t('Profit per encounter incl. XP', '每具平均收益（含 XP）')
                : t('Net profit per encounter', '每具平均净收益')
            }
          >
            <Money n={planEarnings(events, plan).total} signed full />
          </Stat>
          <Stat label={t('New XP per encounter', '每次遇到尸体的新增 XP')}>
            +{number(encounterXP(events, plan))} XP
          </Stat>
        </>
      )}
      {plan.average && <AverageReturn average={plan.average} />}
      {!guide || calculating ? (
        <Loading />
      ) : !plan.goal ? (
        <p>{t('No eligible drop', '无可选目标')}</p>
      ) : (
        <>
          <h3>{t('Switching points', '策略切换点')}</h3>
          {guide.limit > guide.scale && (
            <p className="note">
              {t(
                `100% marks the guarantee for ${item(plan.goal.id)}. The chart recommends a guaranteed drop at ${number(guide.limit)} XP.`,
                `100% 是 ${item(plan.goal.id)} 的保底线。图表建议在 ${number(guide.limit)} XP 时领取保底。`,
              )}
            </p>
          )}
          {plan.xp > guide.limit && (
            <p className="profit-advice">
              {t('Beyond chart · ', '超出图表范围 · ')}
              {number(plan.xp)} XP · {phaseText(plan.phase, ui).label}
              <AnankeNote phase={plan.phase} ui={ui} />
              <KismetNote phase={plan.phase} ui={ui} compact />
            </p>
          )}
          <p className="note">
            {t(
              'All ranges are shown here. Choose one to set and save XP at its start.',
              '这里保留所有分段。点选区间可将 XP 设为起点并保存。',
            )}
          </p>
          {page === 'catacombs' && (plan.phase.kismet || guide.phases.some((p) => p.kismet)) && (
            <p className="note">
              {t(
                'Cutoffs are net chest profit at the first and last XP of each range. The amount can change within a range. Enter your exact XP in the meter before rerolling.',
                '重抽门槛按首抽净利润计算。下方列出区间起点与终点的门槛，区间内也会变化。重抽前请在 RNG Meter 输入实际 XP。',
              )}
            </p>
          )}
          {page === 'experimentation' && (
            <p className="note">
              {t(
                'Find your XP after RNG Juice, before using any feathers. Use the listed Ananke Feathers before starting Superpairs. Each adds ',
                '先按使用 RNG Juice 后、使用羽毛前的 XP 查找区间。在开始 Superpairs 前使用建议数量的 Ananke Feather。每根增加 ',
              )}
              {number(ANANKE_XP)}
              {t(
                ' XP, unaffected by Pity. A full meter guarantees the pair appears. You still need to match it.',
                ' XP，不受 Pity 加成。补满只保证目标牌出现，仍需成功配对才能领取。',
              )}
            </p>
          )}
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
                    {active && <small>{t('Your XP', '当前进度')}</small>}
                  </span>
                  <span>
                    <AnankeNote phase={decision} ui={ui} />
                    <strong>
                      <Sprite id={p.id ?? (p.kind === 'save' ? 'EXP_BOTTLE' : 'CLOCK')} size={32} />
                      {p.kind === 'hold' ? a.title : a.target}
                    </strong>
                    {p.claimAt !== undefined && <span className="claim-at">{claimHint(p, ui)}</span>}
                    {p.kind === 'hold' && (
                      <span>
                        {t('Edit the item value or cost to recalculate.', '可修改物品估值或成本重新计算。')}
                      </span>
                    )}
                    {frozen && (
                      <span>
                        {a.open}
                        {a.via && !a.allOpen ? ' · ' + t('From ', '来自 ') + a.via : ''}
                      </span>
                    )}
                    <KismetNote phase={decision} ui={ui} compact />
                    {decision.kismet && (
                      <span className="kismet-cutoffs">
                        {p.variedCutoff || decision.variedCutoff || p.cutoff === undefined ? (
                          t(
                            'Check the meter at your XP for the applicable profit cutoffs.',
                            '请在 RNG Meter 输入实际 XP，查看对应的首抽净利润条件。',
                          )
                        ) : (
                          <>
                            {t('Cutoff at start ', '起点门槛 ')}
                            {number(p.cutoff)}
                            {p.endCutoff !== undefined && (
                              <>
                                {t(' · End ', ' · 终点门槛 ')}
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
          <p className="note">
            {t(
              'Prices and modifiers are fixed for this estimate. Very narrow intervals can be missed. Use the actual XP for close calls.',
              '估算使用当前价格和加成。极窄区间可能被遗漏，接近分界时请按实际 XP 计算。',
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
}
