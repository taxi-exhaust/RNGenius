import { planEarnings } from '../domain/earnings'
import { encounterXP } from '../domain/strategy'
import { IconInfoCircle } from '@tabler/icons-react'
import { useResults } from './context'
import { Money, Sprite, Dialog, Loading, Stat } from './components'
import { number } from './language'
import { phaseText, range } from './Timeline'
import { percentXP } from './timelineLayout'

export function Guide() {
  const ui = useResults()
  const {
    page,
    t,
    show,
    item,
    preview,
    close,
    data: { guide, plan, events },
    calculating,
  } = ui
  const frozen = page === 'frozen-corpses'
  return (
    <Dialog wide title={t('Strategy by XP', 'XP 分段策略')}>
      {plan.goal && (
        <>
          <Stat label={t('Target at 100%', '满进度目标')}>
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
            {t(
              'One shared target applies to all four types. Open only the types listed for each interval. Recheck after each drop.',
              '四种尸体共用同一个目标。每段只开启列出的类型，其他跳过。获得掉落后按新进度重新判断。',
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
      {!guide || calculating ? (
        <Loading />
      ) : !plan.goal ? (
        <p>{t('No eligible drop', '无可选目标')}</p>
      ) : (
        <>
          <h3>{t('Switching points', '策略切换点')}</h3>
          <p className="note">
            {t(
              'Choose an interval to preview it. Saved XP stays unchanged.',
              '点击区间预览，已存 XP 保持不变。',
            )}
          </p>
          <section className="bands">
            {guide.phases.map((p) => {
              const x = Math.min(Math.floor(plan.xp), guide.limit)
              const active = x >= p.from && x <= p.to
              const a = phaseText(p, ui)
              return (
                <button
                  type="button"
                  className={'band ' + p.kind + (active ? ' active' : '')}
                  key={p.from}
                  onClick={() => {
                    preview(p.from)
                    close()
                  }}
                >
                  <span>
                    <b>{range(p)}</b>
                    <span className="band-percent">
                      {percentXP(p.from, guide.limit)}
                      {p.to !== p.from ? ' – ' + percentXP(p.to, guide.limit) : ''}
                    </span>
                    {active && (
                      <small>
                        {ui.previewXP !== undefined ? t('Preview', '预览') : t('Your XP', '当前进度')}
                      </small>
                    )}
                  </span>
                  <span>
                    <strong>
                      <Sprite id={p.id ?? (p.kind === 'save' ? 'EXP_BOTTLE' : 'CLOCK')} size={32} />
                      {p.kind === 'hold' ? a.title : a.target}
                    </strong>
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
