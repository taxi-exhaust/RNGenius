import { AnankeAdvice } from './Ananke'
import type { Kismet } from '../domain/kismet'
import { IconInfoCircle, IconListDetails, IconLoader2, IconPencil } from '@tabler/icons-react'
import { corpses } from '../domain/data'
import { type Ranked } from '../domain/strategy'
import { useUI, useResults } from './context'
import { Sprite, Loading, Numeric, Money } from './components'
import { number, chance } from './language'
import { art } from './paths'
import { Timeline } from './Timeline'
import { percentXP } from './timelineLayout'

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
  const { data, t, g } = useResults()
  const d = data.plan
  const zero = (d.ananke?.rollXP ?? d.xp) === 0
  const label = zero
    ? t('Per 1k XP', '每千 XP')
    : g.objective === 'next'
      ? t('Added profit', '额外收益')
      : t('Plan gain', '策略增益')
  const value = (r: Ranked) => (zero ? 1000 * r.valuePerXP : r.advantage)
  const info =
    d.ananke && !zero
      ? t(
          'Each item uses its own best Ananke quantity. Gains include its cost.',
          '每件物品分别计算最优 Ananke Feather 用量，增益已扣除对应成本。',
        )
      : zero
        ? t(
            'At 0 XP, targets are ranked by net value at full progress per 1,000 XP.',
            '0 XP 时按满进度每千 XP 的净价值排序。',
          )
        : t('Gain compares selecting the item with saving XP.', '增益以保留 XP 为基准。')
  return {
    label,
    value,
    d,
    info,
  }
}

// XP matters only when the two decisions have different reset outcomes.
// Keep the usual single cutoff when it classifies all possible offers.
export function KismetConditions({ rule }: { rule: Kismet }) {
  const { t } = useResults()
  const target = rule.targetRule
  if (target === undefined) return null
  const condition = (n: number) =>
    Number.isFinite(n) ? (
      <>
        {t('Reroll below ', '低于 ')}
        <Money n={n} full />
        {t(' coins', ' 金币才重抽')}
      </>
    ) : (
      t('Keep the first roll', '保留首抽')
    )
  return (
    <>
      {rule.appearance < 1 && (
        <div>
          {t('Without target · ', '未出目标 · ')}
          {condition(rule.margin > 0 ? rule.threshold : -Infinity)}
        </div>
      )}
      <div>
        {t('With target · ', '已出目标 · ')}
        {condition(target)}
      </div>
    </>
  )
}

function KismetAdvice() {
  const { t, show, chest, data, g } = useResults()
  const d = data.plan.decisions[0]
  const k = d.kismet
  if (!k) return null
  const top = chest(data.events[0].details!.top)
  const priced = Number.isFinite(k.price)
  const reroll = k.retry > 0
  const long = g.objective === 'long'
  return (
    <div className="feather-advice kismet-advice" data-reroll={reroll}>
      <button
        className="feather-price kismet-price"
        type="button"
        onClick={() => show({ id: 'KISMET_FEATHER' })}
      >
        <Sprite id="KISMET_FEATHER" size={32} />
        <span>
          Kismet Feather
          <small>
            {priced ? (
              <>
                {t('Price ', '单价 ')}
                <Money n={k.price} />
              </>
            ) : (
              t('Set price', '填写报价')
            )}
          </small>
        </span>
      </button>
      <div className="feather-rule kismet-rule">
        {reroll && k.targetRule !== undefined ? (
          <div className="kismet-conditions">
            <KismetConditions rule={k} />
          </div>
        ) : (
          <strong>
            {reroll ? (
              <>
                {t('Reroll if net profit is below ', '首抽净利润低于 ')}
                <Money n={k.threshold} full />
                {t(' coins', ' 金币才重抽')}
              </>
            ) : (
              t('Skip reroll', '不重抽')
            )}
          </strong>
        )}
        <span>
          {!priced
            ? t('Missing buy price. Enter a feather price to compare.', '缺少羽毛买入价，补全报价后即可比较。')
            : reroll
              ? t('Check ' + top + ' first. Reroll at most once.', '先看 ' + top + '，最多重抽一次。')
              : t(
                  'Keeping the first ' + top + ' offer pays at least as much.',
                  '按当前 XP 和价格，重抽 ' + top + ' 没有额外收益。',
                )}
        </span>
        {k.purchaseDelta !== undefined && (
          <span className="purchase-adjustment">
            {t('Target chest XP adjustment ', '目标箱 XP 价值调整 ')}
            <Money n={k.purchaseDelta} signed full />
            {t(' · Apply once when comparing purchases.', ' · 比较买箱收益时计入一次。')}
          </span>
        )}
      </div>
      {reroll && (
        <button className="feather-result kismet-result" type="button" onClick={() => show('profit')}>
          <strong>
            <Money n={long ? k.valueGain : k.cashGain} signed />
            {t(' / run', ' / 次通关')}
          </strong>
          <small>
            {t('Reroll chance ', '重抽概率 ')}
            {chance(k.retry)}
          </small>
        </button>
      )}
    </div>
  )
}

function Meter() {
  const ui = useResults()
  const { t, item, page, data, show, s, viewMarket } = ui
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
  const x = s.xp + data.bonusXP
  const current = Math.min(x, target.need)
  const percent = percentXP(current, target.need, 1)
  const shown = Number(percent.slice(0, -1))
  const meterText = number(current) + ' / ' + number(target.need) + ' XP'
  const name = item(target.id)
  const advice =
    plan.phase.kind === 'hold'
      ? t('Ready · Cost exceeds value', '已满 · 成本高于当前估值')
      : !plan.locked && (page === 'frozen-corpses' || (guide && guide.phases.at(-1)?.id !== target.id))
        ? t('Meter scale', '进度条基准')
        : t('100% goal', '满进度目标')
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
            <span className="target-note">
              {advice}
              {plan.locked && t(' · Pinned', ' · 已锁定')}
            </span>
            <span className={'target-name pixel' + (name.length > 22 ? ' long-name' : '')}>{name}</span>
          </span>
        </button>
        <div className="progress-summary">
          <div
            className="progress-value"
            role="progressbar"
            aria-label={name}
            aria-valuetext={meterText}
            aria-valuenow={shown}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span title={meterText}>{meterText}</span>
            <strong className="pixel">{percent}</strong>
          </div>
          {x < target.need && (
            <small>
              {number(target.need - x)} XP {t('remaining', '后达到保底')}
            </small>
          )}
          {x > target.need && (
            <small>
              +{number(x - target.need)} XP{' '}
              {plan.locked ? t('carried over', '结余') : t('above scale', '超出刻度')}
            </small>
          )}
        </div>
      </div>
      {guide && <Timeline guide={guide} key={[page, target.id, guide.limit].join('/')} />}
    </>
  )
}
function InputBar() {
  const { s, t, change } = useUI()
  const label = t('Stored XP', '已存 XP')
  return (
    <label className="input-bar">
      {label}
      <span className={'xp-input' + (number(s.xp).length > 9 ? ' many-digits' : '')}>
        <Numeric label={label} value={s.xp} digits={2} onChange={(xp) => change({ xp })} />
        <IconPencil aria-hidden="true" />
      </span>
    </label>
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
        {data?.guide && (
          <span className="meter-hint">
            {t('Drag the gold line or select a range to save XP.', '拖动金线或点选区间，自动保存 XP。')}
          </span>
        )}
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
      {data?.events[0]?.kismet && <KismetAdvice />}
      {data?.plan.ananke && <AnankeAdvice />}
      {data?.events[0]?.details?.unknownUltra === 1 && (
        <p className="note warning">
          {t(
            'Ultra-rare odds are unknown. This estimate excludes natural appearances with unknown rates and includes guarantees. Set the pool rate in Advanced strategy settings → Reward rates.',
            'Ultra-Rare 概率未知，当前建议暂不计入未填写概率的自然出现，仍计算保底。可在高级策略设置 → 奖励概率中填写假设值。',
          )}
        </p>
      )}
    </section>
  )
}
