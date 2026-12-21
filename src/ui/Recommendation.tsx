import { IconChartBar, IconChevronRight, IconInfoCircle, IconSnowflake } from '@tabler/icons-react'
import { corpses } from '../domain/data'
import { planEarnings } from '../domain/earnings'
import { Dialog, Money, Sprite, Stat } from './components'
import { useResults, useUI } from './context'
import { number, routeNames } from './language'
import { useOdds } from './Odds'
import { ProfitEquation, AverageReturn } from './Profit'
import { phaseText } from './Timeline'

type Results = ReturnType<typeof useResults>

// Only the phase says what to select. A ready but unprofitable guarantee
// can still appear in plan.selected while the correct move is to wait.
function advice(ui: Results) {
  const {
    t,
    item,
    data: { plan },
    page,
  } = ui
  const p = plan.phase
  const { via, open } = phaseText(p, ui)
  const frozen = page === 'frozen-corpses'
  if (p.kind === 'missing')
    return {
      title: t('Add missing prices', '补全缺失价格'),
      detail: t('Enter the missing costs to compare your options.', '先填入缺失的成本，再比较可选方案。'),
    }
  if (!plan.goal)
    return {
      title: t('No target available', '暂无可选目标'),
      detail: t('Check your activity settings and unlocks.', '请检查玩法设置及解锁条件。'),
    }
  if (p.byType) return { title: t('Choose by corpse type', '按尸体类型选择'), detail: phaseText(p, ui).target }
  const name = p.id ? item(p.id) : ''
  if (p.feathers && p.id) {
    return {
      title: t('Select ', '选择 ') + name,
      detail:
        p.kind === 'claim'
          ? t(
              'Use ' + p.feathers + ' × Ananke Feather before starting. Then match the pair.',
              '实验前使用 ' + p.feathers + ' 根 Ananke Feather，再配对领取。',
            )
          : t(
              'Use ' + p.feathers + ' × Ananke Feather before starting. Match the pair if it appears.',
              '实验前使用 ' + p.feathers + ' 根 Ananke Feather，目标出现时再配对。',
            ),
    }
  }
  switch (p.kind) {
    case 'target': {
      const temporary = p.id !== plan.goal.id
      return {
        title: t('Select ', '选择 ') + name,
        detail: frozen
          ? open
          : temporary
            ? t('Your meter scale is based on ', '图表的进度基准是 ')
            : t('Keep this item selected on your RNG Meter.', '在 RNG Meter 中保持选中此物品。'),
        mention: !frozen && temporary ? plan.goal.id : undefined,
      }
    }
    case 'claim':
      if (via)
        return {
          title: t('Claim from ', '开启并领取 · ') + via,
          detail: t('Set your RNG Meter to ', '将 RNG Meter 设为 '),
          mention: p.id,
        }
      if (page === 'catacombs')
        return {
          title: t('Select ', '选择 ') + name,
          detail: p.kismet
            ? t(
                'Guaranteed to appear. Check the first offer against the reroll cutoff.',
                '目标保底出现。请对照重抽门槛判断是否保留首抽。',
              )
            : t(
                'Guaranteed to appear. Compare net profits before buying a chest.',
                '目标保底出现。请比较各箱净利润后再决定是否购买。',
              ),
        }
      return {
        title: t('Claim ', '领取 ') + name,
        detail:
          page === 'experimentation'
            ? t('Match the guaranteed pair to collect it.', '这组奖励一定出现，配对成功后即可领取。')
            : t('Your meter is ready for an eligible roll.', '进度已满，在符合条件的抽取中可获得保底。'),
      }
    case 'hold':
      return {
        title: t('Wait to claim', '暂缓领取'),
        detail: t('The meter is full, but the cost exceeds the reward.', '进度已满，但领取成本高于当前估值。'),
      }
    case 'skip':
      return {
        title: t('Skip all corpses', '跳过全部尸体'),
        detail: t('Keep your XP. No available opening pays off.', '保留 XP。当前可开启的尸体都不划算。'),
      }
    case 'save': {
      if (!frozen && plan.xp >= plan.goal.need)
        return {
          title: t('Save your XP', '保留 XP'),
          detail: t(
            'The meter is full. Leaving it empty is at least as profitable as redeeming now.',
            '进度已满。按当前设置，留空保留 XP 的收益不低于现在领取。',
          ),
        }
      const single = frozen && open && !(p.open & (p.open - 1))
      return {
        title: single ? t(open + ' only', '只' + open) : open || t('Save your XP', '继续积攒 XP'),
        detail: t('Leave the meter empty to save XP for ', '暂不选择目标，积攒 XP 用于 '),
        mention: plan.goal.id,
      }
    }
  }
}

export function ChoiceHeader() {
  const { page, route, t } = useUI()
  return (
    <header className="control-bar">
      <h1 className="pixel">
        {page === 'frozen-corpses' ? (
          <IconSnowflake size={20} />
        ) : (
          <Sprite id={routeNames[page].icon} size={32} />
        )}
        {route(page)}
      </h1>
      <span className="recommendation-label">{t('Recommended now', '当前建议')}</span>
    </header>
  )
}

export function CurrentChoice() {
  const ui = useResults()
  const {
    t,
    item,
    show,
    page,
    data: { plan },
    viewMarket,
  } = ui
  const { meterHit, hit } = useOdds()
  const { title, detail, mention } = advice(ui)
  const p = plan.phase
  const extras =
    !p.byType && p.kind === 'claim' && page === 'frozen-corpses'
      ? corpses.filter((_, i) => p.open & ~p.eligible & (1 << i)).join(' + ')
      : ''
  const id = (p.kind === 'target' || p.kind === 'claim') && p.id
  const showChance = id && !(page === 'frozen-corpses' && p.kind === 'claim')
  return (
    <div className="current-choice">
      <h2 className="pixel" data-long={title.length > 22} aria-live="polite">
        {id ? (
          <button type="button" onClick={() => show({ id })}>
            {title}
          </button>
        ) : p.kind === 'missing' ? (
          <button type="button" onClick={() => viewMarket('unpriced')}>
            {title}
          </button>
        ) : (
          title
        )}
      </h2>
      {showChance && plan.selected && (
        <button className="choice-chance" title={hit} type="button" onClick={() => show({ id })}>
          <Sprite id={id} size={32} />
          {meterHit(plan.selected)}{' '}
          {page === 'frozen-corpses' ? t('per encounter', '每具命中率') : t('meter hit', '本次命中率')}
          <IconChevronRight size={15} />
        </button>
      )}
      <p>
        {detail}
        {mention && (
          <button className="named-item" type="button" onClick={() => show({ id: mention })}>
            {item(mention)}
          </button>
        )}
        {extras && (
          <span className="other-open">
            {t('. You can also open ', '。还可开启 ')}
            {extras}
          </span>
        )}
      </p>
    </div>
  )
}

function Reason() {
  const {
    t,
    item,
    g,
    data: { plan, events },
  } = useResults()
  const { phase, goal, selected, xp } = plan
  if (phase.kind === 'missing' || !goal) return null
  if (phase.byType)
    return t(
      'Choose after seeing the type. Recheck after each drop because a hit can spend XP.',
      '看到类型后再选目标。命中会消耗进度，每次开启后请重新判断。',
    )
  if (phase.kind === 'hold')
    return t(
      'Keep the guarantee until a key costs less or the reward is worth more to you.',
      '等钥匙降价再领取。如果你对掉落的估值更高，可以在行情表修改卖出实收。',
    )
  if (phase.kind === 'skip')
    return t(
      'Skipping costs nothing. Each eligible opening has a negative expected return.',
      '跳过不耗钥匙。按当前设置，开启任何可选类型的预期收益都为负。',
    )
  if (plan.ananke?.count && selected) {
    const a = plan.ananke
    const future =
      g.objective === 'long'
        ? t(
            ' Including future XP, the expected change is ' + number(a.valueGain) + ' coins.',
            '计入后续 XP 后，预计收益变化为 ' + number(a.valueGain) + ' 金币。',
          )
        : ''
    return t(
      'Start at ' +
        number(a.rollXP) +
        ' XP after spending ' +
        number(a.cost) +
        ' coins on feathers. Compared with using none, the expected change this board is ' +
        number(a.cashGain) +
        ' coins.' +
        future +
        ' A successful match leaves ' +
        number(Math.max(0, a.rollXP - selected.need)) +
        ' XP plus the new XP from this experiment.',
      '花费 ' +
        number(a.cost) +
        ' 金币购买羽毛后，以 ' +
        number(a.rollXP) +
        ' XP 开始实验。相比不用羽毛，本局预期净收益变化为 ' +
        number(a.cashGain) +
        ' 金币。' +
        future +
        '配对成功后结余 ' +
        number(Math.max(0, a.rollXP - selected.need)) +
        ' XP，再加上本次新增进度。',
    )
  }
  if (phase.kind === 'claim' && selected)
    return t(
      'A hit spends ' +
        number(selected.need) +
        ' XP. You keep ' +
        number(xp - selected.need) +
        ' XP plus any new progress.',
      '命中将消耗 ' +
        number(selected.need) +
        ' XP。结余 ' +
        number(xp - selected.need) +
        ' XP，再加上本次新增进度。',
    )
  const tradeoff = plan.decisions.findIndex((d) => d.open && d.cash < 0 && d.value >= 0)
  if (tradeoff !== -1 && events.length > 1) {
    const d = plan.decisions[tradeoff]
    const e = events[tradeoff]
    return t(
      'Opening ' +
        e.name +
        ' costs ' +
        number(-d.cash, 0) +
        ' coins more than its expected loot. Its ' +
        number(e.xp) +
        ' XP increases expected future earnings by ' +
        number(d.progressValue, 0) +
        ' coins, covering that loss.',
      '开启 ' +
        e.name +
        ' 的成本比预计掉落价值高 ' +
        number(-d.cash, 0) +
        ' 金币。获得的 ' +
        number(e.xp) +
        ' XP 预计带来 ' +
        number(d.progressValue, 0) +
        ' 金币的后续收益，足以抵消亏损。',
    )
  }
  if (!xp)
    return t(
      'At 0 XP, selecting an item gives no extra drops. Recheck after you gain XP.',
      '0 XP 时选中物品不会增加掉率。获得 XP 后，再按新进度查看建议。',
    )
  if (phase.kind === 'target' && selected)
    return t(
      'Compared with leaving the meter empty, selecting ' +
        item(selected.id) +
        ' changes expected profit by ' +
        number(selected.advantage) +
        ' coins.',
      '与留空相比，选择 ' + item(selected.id) + ' 的预期收益变化为 ' + number(selected.advantage) + ' 金币。',
    )
  return g.objective === 'long'
    ? t(
        'A target hit spends stored XP. The potential extra drops do not outweigh keeping that progress for later.',
        '命中目标会消耗已存 XP。按当前估值，额外掉落的收益不足以抵消进度消耗。',
      )
    : t('No eligible selection improves net coins on this attempt.', '本次选择可用目标不会带来更多净金币。')
}

export function Explanation() {
  const ui = useResults()
  const {
    t,
    item,
    show,
    page,
    g,
    data: { plan, events },
    viewMarket,
  } = ui
  const { goal } = plan
  const frozen = page === 'frozen-corpses'
  const { title, detail, mention } = advice(ui)
  return (
    <Dialog title={t('Why this plan?', '推荐依据')}>
      <div className="profit-advice">
        <strong>
          {title} · {number(plan.xp)} XP
        </strong>
        <p>
          {detail}
          {mention && item(mention)}
        </p>
      </div>
      <p>
        <Reason />
      </p>
      {plan.phase.missing !== 0 && (
        <button className="inline-link" type="button" onClick={() => viewMarket('unpriced')}>
          {t('Add missing key prices', '补全钥匙价格')} <IconChevronRight size={16} />
        </button>
      )}
      <h3>
        {frozen
          ? t('Average per encounter', '每遇一具的平均收益')
          : t('Expected profit this attempt', '本次预期收益')}
      </h3>
      {frozen && (
        <p className="note">
          {t(
            'The average weights each type by how often it appears. Skips count as zero coins and zero XP.',
            '按各类尸体出现的频率加权。跳过的尸体按零金币、零新增 XP 计入平均值。',
          )}
        </p>
      )}
      <ProfitEquation result={planEarnings(events, plan)} />
      {plan.average && <AverageReturn average={plan.average} />}
      {g.objective === 'long' && !frozen && !plan.average && (
        <p className="note">
          {t(
            'The plan considers ' +
              plan.horizon +
              ' opportunities, including this one. The total above covers one.',
            '本次计算考虑了含当前在内的 ' + plan.horizon + ' 次机会，上方显示单次收益。',
          )}
        </p>
      )}
      {goal && (
        <>
          <h3>{plan.locked ? t('100% goal', '满进度目标') : t('Meter scale', '进度条基准')}</h3>
          <p>
            {plan.locked
              ? t(
                  'You pinned this item. Only this selection and saving XP are compared.',
                  '你已锁定这个物品，方案只比较选择它与保留 XP。',
                )
              : t(
                  'Auto favors the highest net guarantee value per XP. A different item may earn more at your current XP.',
                  '自动模式选择每 XP 保底净价值最高的物品，当前 XP 下其他物品可能更划算。',
                )}
          </p>
          <Stat label={item(goal.id)}>{number(goal.need)} XP</Stat>
          <Stat label={t('Net guarantee value per 1,000 XP', '保底净价值 / 每千 XP')}>
            <Money n={goal.valuePerXP * 1000} full />
          </Stat>
        </>
      )}
      <button type="button" className="link-row" onClick={() => show(frozen ? 'encounters' : 'profit')}>
        <IconChartBar size={18} />
        {t('See profit breakdown', '查看收益明细')}
        <IconChevronRight size={17} />
      </button>
      <button type="button" className="link-row" onClick={() => show('method')}>
        <IconInfoCircle size={18} />
        {t('How it works', '计算方式')}
        <IconChevronRight size={17} />
      </button>
    </Dialog>
  )
}
