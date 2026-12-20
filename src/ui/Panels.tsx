import { IconPencil, IconInfoCircle, IconListDetails, IconLoader2 } from '@tabler/icons-react'
import { corpses } from '../domain/data'
import { clamp, type Ranked } from '../domain/strategy'
import { useUI, useResults } from './context'
import { Sprite, Numeric, Loading } from './components'
import { number } from './language'
import { art } from './paths'
import { Timeline, phaseText } from './Timeline'
import { percentXP } from './timelineLayout'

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

export function FocusSelect() {
  const { page, corpse, focus, t, change } = useUI()
  return page === 'frozen-corpses' ? (
    <div role="group" aria-label={t('Corpse type', '尸体类型')} className="focus-options">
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
  const { data, t, g, page } = useResults()
  const d = data.plan
  const zero = d.xp === 0
  const label = zero
    ? t('Per 1k XP', '每千 XP')
    : g.objective === 'next'
      ? t('Added profit', '额外收益')
      : t('Plan gain', '策略增益')
  const value = (r: Ranked) => (zero ? 1000 * r.valuePerXP : r.advantage)
  const info = zero
    ? t(
        'At 0 XP, targets are ranked by net value at full progress per 1,000 XP.',
        '0 XP 时按满进度每千 XP 的净价值排序。',
      )
    : t('Gain compares selecting the item with saving XP.', '增益以保留 XP 为基准。')
  return {
    label,
    value,
    d,
    info:
      info +
      (page === 'frozen-corpses'
        ? t(' Chance includes all four types and skips.', ' 概率按四种尸体的出现频率和跳过策略计算。')
        : ''),
  }
}

function Meter() {
  const ui = useResults()
  const { t, item, page, data, show, s, previewXP, viewMarket } = ui
  const { plan, guide } = data
  const target = plan.goal
  if (!target && data.events.some((e) => !e.disabled && !Number.isFinite(e.cost)))
    return (
      <div className="empty">
        <IconInfoCircle />
        <button type="button" className="inline-link" onClick={() => viewMarket('unpriced')}>
          {t('Enter missing costs to calculate a strategy', '补全缺失的成本报价后即可计算策略')}
        </button>
      </div>
    )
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
          : page === 'frozen-corpses'
            ? t(
                'Choose a type that can spawn with your current settings.',
                '请选择当前设置下能够出现的尸体类型。',
              )
            : t(
                'No eligible drop. Check the unlock level in Modifiers.',
                '暂无可选目标，请在加成设置中检查解锁等级。',
              )}
      </div>
    )
  const x = previewXP ?? s.xp + data.bonusXP
  const current = Math.min(x, target.need)
  const progress = clamp(current / target.need)
  const percent = percentXP(current, target.need, 1)
  const shown = Number(percent.slice(0, -1))
  const meterText = number(current) + ' / ' + number(target.need) + ' XP'
  const name = item(target.id)
  const phase = plan.phase
  const action = phaseText(phase, ui)
  const same = phase.id === target.id
  const advice =
    phase.kind === 'hold'
      ? t('Ready · Cost exceeds value', '已满 · 成本高于当前估值')
      : action.via && phase.kind === 'claim'
        ? t('Claim from ', '开启 ') + action.via
        : same && phase.kind === 'target'
          ? t('Select now', '现在选择')
          : same && phase.kind === 'claim'
            ? t('Claim now', '现在领取')
            : !same && (phase.kind === 'target' || phase.kind === 'claim')
              ? t('100% goal', '满进度目标')
              : action.target
  return (
    <>
      <div className="meter-detail">
        <button
          type="button"
          className="goal"
          onClick={() => show({ id: target.id })}
          aria-label={t('View ', '查看 ') + name}
        >
          <span className="target-image">
            <Sprite id={target.id} size={64} />
          </span>
          <span className="target-info">
            <span className={'target-name pixel' + (name.length > 22 ? ' long-name' : '')}>{name}</span>
            <span className="target-note">{advice}</span>
          </span>
        </button>
        <div className="progress-summary">
          <div className="progress-value">
            <span title={meterText}>{meterText}</span>
            <strong className="pixel">{percent}</strong>
          </div>
          <div
            className="progress"
            role="progressbar"
            aria-label={name}
            aria-valuetext={meterText}
            aria-valuenow={shown}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div style={{ width: progress * 100 + '%' }} />
          </div>
          {x > target.need && (
            <small>
              +{number(x - target.need)} XP {t('carried over', '结余')}
            </small>
          )}
        </div>
      </div>
      {guide && <Timeline guide={guide} key={[page, target.id, guide.limit, s.xp].join('/')} />}
    </>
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
        {calculating && <IconLoader2 className="spin" />}
        <InputBar />
        <button
          className="soft-btn all-ranges"
          disabled={!data?.plan.goal}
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
