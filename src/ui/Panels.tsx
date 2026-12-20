import {
  IconChartBarPopular,
  IconPencil,
  IconChevronRight,
  IconInfoCircle,
  IconListDetails,
  IconLoader2,
} from '@tabler/icons-react'
import { corpses } from '../domain/data'
import { clamp, type Ranked } from '../domain/strategy'
import { useUI, useResults } from './context'
import { Sprite, Numeric, Select, Loading } from './components'
import { number } from './language'
import { Timeline } from './Timeline'

function InputBar() {
  const { s, t, change } = useUI()
  const label = t('Stored XP', '已存 XP')
  return (
    <label className="input-bar">
      {label}
      <span className={'xp-input' + (number(s.xp).length > 9 ? ' many-digits' : '')}>
        <Numeric label={label} value={s.xp} max={1e10} digits={2} onChange={(xp) => change({ xp })} />
        <IconPencil aria-hidden="true" />
      </span>
    </label>
  )
}

export function FocusSelect({ table = false }: { table?: boolean }) {
  const { page, corpse, focus, t, change } = useUI()
  return page === 'frozen-corpses' ? (
    <Select
      className="context-select"
      value={focus}
      label={table ? t('Ranking for corpse', '排行对应的尸体') : t('Corpse type', '尸体类型')}
      options={corpses.map((_, i) => [i, corpse(i)])}
      onChange={(focus) => change({ focus })}
    />
  ) : null
}

export function useRanking() {
  const { data, focus, t, g } = useResults()
  const d = data.plan.decisions[focus]
  const zero = data.plan.xp === 0
  const label = zero
    ? t('Per 1k XP', '每千 XP')
    : g.objective === 'next'
      ? t('Added profit', '额外收益')
      : t('Plan gain', '策略增益')
  const value = (r: Ranked) => (zero ? 1000 * r.valuePerXP : r.advantage)
  const info = zero
    ? t(
        'Extra value at a full meter per 1,000 XP, after any loss from opening a skipped corpse. All targets have the same zero boost at 0 XP.',
        '按满进度时每千 XP 的额外价值排序，扣除原本跳过的尸体的开启亏损。0 XP 时所有目标的即时加成都为零。',
      )
    : g.objective === 'next'
      ? t(
          'Extra expected profit for this action compared with leaving the meter off.',
          '相对于不选目标，本次目标带来的额外期望收益。',
        )
      : t(
          'Extra expected value compared with leaving the meter off for this action. Includes the cost of losing XP on a hit.',
          '相对于本次不选目标的额外期望收益，已计入命中后消耗的经验价值。',
        )
  return { label, value, info, d }
}

function Meter() {
  const { t, item, focus, page, corpse, data, show, s } = useResults()
  const { plan, events } = data
  const d = plan.decisions[focus],
    event = events[focus]
  const frozen = page === 'frozen-corpses'
  const target = d.target
  if (!target)
    return (
      <div className="empty">
        <IconInfoCircle />
        {page === 'catacombs'
          ? !s.classMilestone
            ? t('Reach Class Milestone II to open reward chests.', '达到 Class Milestone II 后才能开箱。')
            : t(
                'Complete a run with rank S or higher to earn meter XP.',
                '完成至少 S 评级的通关后才能积累 RNG Meter XP。',
              )
          : t(
              'No eligible drop. Check the unlock level in Modifiers.',
              '暂无可选目标，请在加成设置中检查解锁等级。',
            )}
      </div>
    )
  const progress = clamp(plan.xp / target.need)
  const meterText = number(plan.xp) + ' / ' + number(target.need) + ' XP'
  const advice = !Number.isFinite(d.cash)
    ? t('Set the missing cost', '补全缺失成本')
    : frozen && !d.open
      ? t('Skip ', '跳过 ') + corpse(focus)
      : d.wait
        ? t('Leave the meter off', '不选目标，保留 XP')
        : target.ready
          ? t('Claim now', '现在领取')
          : t('Select now', '现在选择')
  const name = item(target.id)
  const actionLabel = frozen ? t('per opening', '每次开启') : t('per run', '每次完成')
  return (
    <>
      <div className="meter-detail">
        <div className="goal">
          <button
            type="button"
            className="target-image"
            aria-label={t('View ', '查看 ') + name}
            onClick={() => show({ id: target.id })}
          >
            <Sprite id={target.id} size="100%" />
          </button>
          <div className="target-info">
            <button
              type="button"
              className="target-name pixel"
              title={name}
              onClick={() => show({ id: target.id })}
            >
              {name}
            </button>
            <button type="button" className="target-note" onClick={() => show('profit')}>
              <span>{advice}</span>
              <span className="note-xp">
                +{number(event.xp)} XP {actionLabel}
              </span>
              <IconChevronRight />
            </button>
          </div>
        </div>
        <div className="progress-summary">
          <div>
            <span title={meterText}>{meterText}</span>
            <strong>{Math.floor(progress * 100)}%</strong>
          </div>
          <div
            className="progress"
            role="progressbar"
            aria-label={name}
            aria-valuetext={meterText}
            aria-valuenow={Math.floor(progress * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div style={{ width: progress * 100 + '%' }} />
          </div>
        </div>
      </div>
      {data.guide && <Timeline guide={data.guide} key={[page, plan.xp, data.guide.limit].join('/')} />}
    </>
  )
}
export function Panels() {
  const { t, show, data, calculating } = useUI()
  return (
    <section className="panels panel frame meter-panel" id="meter" aria-busy={calculating}>
      <header className="panel-header">
        <h2 className="pixel">
          <IconChartBarPopular />
          RNG Meter
        </h2>
        <FocusSelect />
        {calculating && <IconLoader2 className="spin" />}
        <InputBar />
        <button
          className="soft-btn all-ranges"
          type="button"
          aria-label={t('All XP ranges', '全部 XP 区间')}
          onClick={() => show('guide')}
        >
          <IconListDetails />
          <span>{t('All ranges', '全部区间')}</span>
        </button>
      </header>
      {data ? <Meter /> : <Loading />}
    </section>
  )
}
