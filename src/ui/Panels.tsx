import {
  IconChartBarPopular,
  IconTrophyFilled,
  IconPencil,
  IconMinus,
  IconPlus,
  IconChevronRight,
  IconInfoCircle,
  IconListNumbers,
  IconLoader2,
} from '@tabler/icons-react'
import { corpses, items } from '../domain/data'
import { clamp, type Ranked } from '../domain/strategy'
import { useUI, useResults } from './context'
import { Sprite, Numeric, Money, Select, Loading } from './components'
import { number, chance } from './language'

function InputBar() {
  const { s, t, change } = useUI()
  const label = t('Stored XP', '已存 XP')
  return (
    <div className={'input-bar' + (number(s.xp).length > 9 ? ' many-digits' : '')}>
      <label className="stored">
        {label}
        <span className="xp-input">
          <Numeric label={label} value={s.xp} max={1e10} digits={2} onChange={(xp) => change({ xp })} />
          <IconPencil aria-hidden="true" />
        </span>
      </label>
      <div className="divider" />
      <div className="pity">
        <span title={t('Daemon Shard · +1% meter XP per level', 'Daemon 碎片 · 每级增加 1% 保底经验')}>
          {t('Pity', '保底加成')}
        </span>
        <span className="stepper">
          <button
            type="button"
            aria-label={t('Decrease Pity', '降低保底加成')}
            disabled={s.pity <= 0}
            onClick={() => change({ pity: s.pity - 1 })}
          >
            <IconMinus stroke={3} />
          </button>
          <Numeric
            value={s.pity}
            label={t('Pity level', '保底加成等级')}
            max={10}
            onChange={(pity) => change({ pity })}
          />
          <button
            type="button"
            aria-label={t('Increase Pity', '增加保底加成')}
            disabled={s.pity >= 10}
            onClick={() => change({ pity: s.pity + 1 })}
          >
            <IconPlus stroke={3} />
          </button>
        </span>
      </div>
    </div>
  )
}
function Meter() {
  const { t, item, focus, page, corpse, data, show, s } = useResults()
  const { plan } = data
  const d = plan.decisions[focus]
  const target = d.target
  if (!target)
    return (
      <div className="empty">
        <IconInfoCircle />
        {page === 'catacombs'
          ? !s.classMilestone
            ? t('Reach class milestone II to open reward chests.', '职业里程碑达到 II 后才能开箱。')
            : t(
                'Complete a run with rank S or higher to earn meter XP.',
                '完成至少 S 评级的通关后才能积累保底经验。',
              )
          : t(
              'No eligible drop. Check the unlock level in Modifiers.',
              '暂无可选目标，请在加成设置中检查解锁等级。',
            )}
      </div>
    )
  const progress = clamp(plan.xp / target.need)
  const meterText = number(plan.xp) + ' / ' + number(target.need) + ' XP'
  const open = page === 'frozen-corpses' ? corpse(focus) : ''
  const note =
    !d.open && open
      ? t('Save XP for ', '积攒经验 · ') + open
      : d.wait
        ? t('Leave meter off for now', '暂时不选目标，保留经验')
        : target.ready
          ? t('Meter full · target now', '保底已满 · 立即选择')
          : t('Recommended target', '推荐目标')
  const name = item(target.id)
  return (
    <button
      className="meter-detail"
      type="button"
      title={meterText + ' · ' + items[target.id].name}
      onClick={() => show({ id: target.id })}
    >
      <Sprite id={target.id} size="var(--item-size)" className="target-image" />
      <div className="target-info">
        <div className={'target-name pixel' + (name.length > 19 ? ' smaller' : '')}>{name}</div>
        <div className="target-note">{note}</div>
        <div className="bar-line">
          <div
            className="progress frame"
            role="progressbar"
            aria-label={meterText}
            aria-valuenow={Math.round(progress * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            {Array.from({ length: 16 }, (_, i) => (
              <span key={i}>
                <span style={{ width: clamp(progress * 16 - i) * 100 + '%' }} />
              </span>
            ))}
          </div>
          <strong>{progress < 1 ? Math.floor(progress * 100) : 100}%</strong>
        </div>
      </div>
    </button>
  )
}
export function FocusSelect() {
  const { page, corpse, focus, t, change } = useUI()
  return page === 'frozen-corpses' ? (
    <Select
      className="context-select"
      value={focus}
      label={t('Corpse type', '尸体类型')}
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
        '进度满时，每千点 XP 可带来的额外价值，已扣除原本跳过的尸体的亏损。当前为零进度，所有目标的即时加成都为零。',
      )
    : g.objective === 'next'
      ? t(
          'Extra expected profit for this action compared with leaving the meter off.',
          '相对于保底留空，本次目标带来的额外期望收益。',
        )
      : t(
          'Extra expected value compared with leaving the meter off for this action. Includes the cost of losing XP on a hit.',
          '相对于本次保底留空的额外期望收益，已计入命中后消耗的经验价值。',
        )
  return { label, value, info, d }
}
export function Ranking({ rows, limit }: { rows?: Ranked[]; limit?: number }) {
  const { t, item, show } = useResults()
  const { d, label, value, info } = useRanking()
  const list = (rows ?? d.ranking).slice(0, limit)
  if (!list.length) return <div className="empty">{t('No matching targets', '没有匹配的目标')}</div>
  return (
    <div className="ranking">
      <div className="rank-row rank-label">
        <span>{t('Item', '物品')}</span>
        <span>{t('Chance', '概率')}</span>
        <span title={info}>{label}</span>
      </div>
      {list.map((r) => (
        <button
          type="button"
          className={'rank-row rank-entry' + (r.id === d.selected?.id ? ' best' : '')}
          key={r.id}
          onClick={() => show({ id: r.id })}
          title={items[r.id].name + ' · ' + number(r.need) + ' XP'}
        >
          <span className="rank-name">
            <Sprite id={r.id} size="2.16em" />
            <span>{item(r.id)}</span>
          </span>
          <span className="rank-chance">
            {r.approximate ? '≈' : ''}
            {chance(r.chance)}
          </span>
          <Money n={value(r)} signed />
        </button>
      ))}
    </div>
  )
}
function Advice() {
  const { t, g, data, focus, page, corpse, item, show } = useResults()
  const d = data.plan.decisions[focus],
    e = data.events[focus]
  const frozen = page === 'frozen-corpses'
  const summary = !Number.isFinite(d.cash)
    ? t('Set the missing cost', '补全缺失成本')
    : frozen && !d.open
      ? t('Skip ', '跳过') + corpse(focus)
      : d.wait
        ? t('Leave the meter off', '保底留空')
        : t('Select ', '选择') + item(d.selected!.id)
  const detail =
    frozen && !d.open
      ? t('Opening value including XP', '计入 XP 的开启价值')
      : t('Expected net profit', '期望净收益')
  const value = frozen && !d.open ? d.value : d.cash
  return (
    <section className="outlook" aria-label={t('Strategy summary', '策略摘要')}>
      <button type="button" onClick={() => show('profit')}>
        <span>{summary}</span>
        <span>
          {detail} <Money n={value} signed /> <IconChevronRight />
        </span>
      </button>
      {frozen && (
        <button type="button" onClick={() => show('shaft')}>
          <span>{t('Plan a mineshaft', '矿井开启规划')}</span>
          <span>
            {t('Opening order', '开启顺序')} <IconChevronRight />
          </span>
        </button>
      )}
      <button type="button" onClick={() => show('guide')}>
        <span>
          {g.objective === 'long' ? t('Strategy by XP', '分段策略') : t('Next action by XP', '本次分段策略')}
        </span>
        <span>
          {'+' + number(e.xp)} XP {frozen ? t('per opening', '每次开启') : t('per run', '每次完成')}{' '}
          <IconChevronRight />
        </span>
      </button>
    </section>
  )
}

export function Panels() {
  const { t, data, show, focus, calculating } = useUI()
  const count = data?.plan.decisions[focus]?.ranking.length ?? 0
  return (
    <>
      <div className="panels" aria-busy={calculating}>
        <section id="meter" className="panel frame meter-panel">
          <header className="panel-header">
            <h2 className="pixel">
              <IconChartBarPopular className="bar-icon" stroke={2.6} />
              {t('RNG Meter', 'RNG 保底')}
            </h2>
            {calculating && <IconLoader2 className="spin" />}
            <FocusSelect />
          </header>
          {data ? <Meter /> : <Loading />}
          <InputBar />
        </section>
        <section className="panel frame rank-panel">
          <header className="panel-header">
            <h2 className="pixel">
              <IconTrophyFilled className="trophy" />
              {t('Target Ranking', '目标排行')}
            </h2>
            {count > 0 && (
              <button className="all-link" type="button" onClick={() => show('odds')}>
                <IconListNumbers size="1.1em" />
                {t('All ', '全部 ') + count}
                <IconChevronRight size="1em" />
              </button>
            )}
          </header>
          {data ? <Ranking limit={3} /> : <Loading />}
        </section>
      </div>
      {data && <Advice />}
    </>
  )
}
