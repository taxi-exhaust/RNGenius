import { AnankeBreakdown } from './Ananke'
import { ANANKE_ID } from '../domain/ananke'
import { IconChevronRight, IconChevronDown, IconSettings } from '@tabler/icons-react'
import { corpses, items } from '../domain/data'
import { forgeCost } from '../domain/pools'
import { actionEarnings, planEarnings, type Earnings as Estimate } from '../domain/earnings'
import { encounterXP, nextXP, type AverageBounds, type Decision, type Expense } from '../domain/strategy'
import { phaseText } from './Timeline'
import { useResults } from './context'
import { Money, Stat, Dialog, Sprite } from './components'
import { art } from './paths'
import { FocusSelect, KismetConditions } from './Panels'
import { amount, chance, number } from './language'
import { mergeDrops } from '../domain/drops'
import { useOdds } from './Odds'

export function ProfitEquation({ result }: { result: Estimate }) {
  const { t, g, page } = useResults()
  const long = g.objective === 'long'
  const valid = Number.isFinite(result.cash)
  const change = valid ? (long ? result.progress : result.target) : NaN
  const projected = t('Profit incl. XP', '含 XP 收益')
  return (
    <>
      <div className="earnings-equation">
        <div>
          <span>{long ? t('Net now', '本次净收益') : t('Base net', '基础净收益')}</span>
          <Money n={long ? result.cash : result.base} color />
        </div>
        <span>{change < 0 ? '−' : '+'}</span>
        <div>
          <span>{long ? t('XP value change', 'XP 价值变化') : t('Target bonus', '目标增益')}</span>
          <Money n={Math.abs(change)} />
        </div>
        <span>≈</span>
        <div>
          <span>{long ? projected : t('Net profit', '本次净收益')}</span>
          <Money n={result.total} signed />
        </div>
      </div>
      {valid && (
        <p className="note">
          {long ? (
            <>
              {result.target !== 0 && (
                <>
                  {t('Net now includes ', '本次净收益已包含 ')}
                  <Money n={result.target} full signed />
                  {t(' from the selected target. ', ' 的目标增益。')}
                </>
              )}
              {t(
                'XP value estimates how later rewards change as you gain XP or spend it on a hit.',
                'XP 价值变化表示本次新增或消耗的 XP 预计会给后续收益带来多少变化。',
              )}
            </>
          ) : page === 'experimentation' ? (
            t(
              'Base net assumes no target and no feathers. The target bonus deducts the recommended feather cost.',
              '基础净收益按不选目标、不用羽毛计算。目标增益已扣除建议使用的羽毛费用。',
            )
          ) : page === 'catacombs' ? (
            t(
              'Base net assumes no target. The target bonus includes any change in chest rewards and Kismet Feather spending.',
              '基础净收益按未选目标计算。目标增益包含选中后宝箱收益和 Kismet Feather 支出的变化。',
            )
          ) : (
            t(
              'Base net is what you would earn with no target. Only this attempt’s extra drops count toward the bonus.',
              '基础净收益按暂不选择目标计算。目标增益只计算本次选择物品带来的额外收益。',
            )
          )}
        </p>
      )}
    </>
  )
}

export function EncounterBreakdown() {
  const ui = useResults()
  const {
    t,
    data: { plan, events },
    change,
    show,
  } = ui
  const total = events.reduce((n, e) => n + e.weight, 0) || 1
  const description = phaseText(plan.phase, ui)
  const result = planEarnings(events, plan)
  const long = ui.g.objective === 'long'

  return (
    <Dialog wide title={t('Frozen Corpses · Average per encounter', 'Frozen Corpses · 每具平均收益')}>
      <div className="profit-advice">
        <strong>{description.label}</strong>
        <p>
          {t(
            'Every corpse you find counts once. Skipping one costs no key and gives no loot or XP. The averages below include these skips.',
            '每遇到一具尸体就计算一次。跳过不耗钥匙，也没有掉落和 XP。下方平均数包含跳过的尸体。',
          )}
        </p>
      </div>
      <ProfitEquation result={result} />
      <Stat label={t('Average new RNG Meter XP', '平均新增 RNG Meter XP')}>
        +{number(encounterXP(events, plan))} XP
      </Stat>
      {long && (
        <>
          <Stat label={t('Net coins per encounter', '每具平均净金币')}>
            <Money n={result.cash} signed full />
          </Stat>
          <Stat label={t('Change in future earnings', '后续收益变化')}>
            <Money n={result.progress} signed full />
          </Stat>
        </>
      )}
      <Stat
        important
        label={
          long
            ? t('Average profit including XP', '每具平均收益（含 XP）')
            : t('Average net profit', '平均净收益')
        }
      >
        <Money n={result.total} signed full />
      </Stat>
      {plan.average && <AverageReturn average={plan.average} />}
      {plan.phase.missing !== 0 && (
        <p className="note warning">
          {t(
            'Types without a key price are skipped until you enter one.',
            '缺少钥匙报价的类型暂按跳过处理。填写买入价后会重新计算。',
          )}
        </p>
      )}
      {long && result.cash < 0 && (
        <p className="note">
          {t(
            'The plan accepts a loss now because the extra XP can earn more on later openings. Select a type below to see how much the XP is worth.',
            '这次平均会亏钱，但多获得的 XP 能提高后续收益。点选下方尸体可查看这些 XP 预计会带来多少收益。',
          )}
        </p>
      )}
      <h3>{t('How each type contributes', '每种尸体能带来多少收益')}</h3>
      <p className="note">
        {t(
          'Each row multiplies the profit from opening by the chance of finding that type. Skips add zero. Select a row for key costs and drops.',
          '每行右侧是这种尸体的出现概率乘以开启收益和新增 XP，跳过的按零计算。各行相加即上方平均值。点选可查看钥匙成本和掉落。',
        )}
      </p>
      <div className="average-list">
        {events.map((event, i) => {
          const d = plan.decisions[i]
          const frequency = event.weight / total
          const action = ui.corpseAction(event, d)
          const needsPrice = !event.disabled && event.weight > 0 && !Number.isFinite(d.cash)
          return (
            <button
              type="button"
              key={event.name}
              onClick={() => {
                change({ focus: i })
                show('profit')
              }}
            >
              <img src={art(corpses[i].toLowerCase())} alt="" />
              <span>
                <b>
                  {corpses[i]} · {action}
                </b>
                <small>
                  {chance(frequency)} × {needsPrice ? '—' : <Money n={d.open ? d.value : 0} />}
                </small>
              </span>
              <span className="contribution">
                <Money n={d.open ? d.value * frequency : 0} signed full />
                <small>{number(d.open ? event.xp * frequency : 0)} XP</small>
              </span>
              <IconChevronRight size={17} />
            </button>
          )
        })}
      </div>
      <p className="note">
        {t(
          'Know which corpses are in this Mineshaft? Use the planner for the best opening order.',
          '已经知道 Mineshaft 里有哪些尸体？可以打开规划，查看推荐的开启顺序。',
        )}
      </p>
      <button type="button" className="link-row" onClick={() => show('shaft')}>
        {t('Plan a single Mineshaft', '单次 Mineshaft 开启规划')} <IconChevronRight size={16} />
      </button>
    </Dialog>
  )
}

function Advice() {
  const ui = useResults()
  const {
    t,
    item,
    page,
    data: { plan, events },
    focus,
    g,
    viewMarket,
    show,
    corpse,
    s,
  } = ui
  const e = events[focus],
    d = plan.decisions[focus]
  const frozen = page === 'frozen-corpses'
  const long = g.objective === 'long'
  const name = corpse(focus)
  const missing = !Number.isFinite(d.cash)
  const select = d.selected
  const goal = plan.goal && item(plan.goal.id)
  const loss = amount(-d.cash)
  const xp = number(e.xp) + ' XP'
  const action = e.disabled
    ? t(name + ' excluded', '已排除 ' + name)
    : !e.weight
      ? t(name + ' cannot appear', name + ' 当前不会出现')
      : missing
        ? t('Enter the missing cost', '补全成本报价')
        : frozen
          ? (d.open ? t('Open ', '开启 ') : t('Skip ', '跳过 ')) + name
          : !plan.goal
            ? t('No target available', '当前没有可选目标')
            : select
              ? page === 'experimentation'
                ? phaseText(plan.phase, ui).title
                : (select.ready && !(page === 'catacombs' && s.claimOnly && select.chance < 1)
                    ? t('Claim ', '领取 ')
                    : t('Select ', '选择 ')) + item(select.id)
              : !frozen && plan.xp >= plan.goal.need
                ? t('Save your XP', '保留 XP')
                : t('Save XP for ', '积攒 XP，等待 ') + goal

  function reason() {
    if (e.disabled)
      return t(
        'This type is turned off in Strategy settings. The amounts below show what opening it would cost and earn.',
        '你已在策略设置中排除此类型。下方仅供比较，显示开启时的花费和收益。',
      )
    if (!e.weight)
      return t(
        'Your current Mineshaft settings give this type a 0% chance. It contributes nothing to the average.',
        '按当前 Mineshaft 设置，这种尸体的出现概率是 0%，不会影响平均收益。',
      )
    if (missing)
      return t(
        'A required item has no buy price. Enter its cost to calculate net profit.',
        '有必需物品缺少买入价。填入价格后即可计算净收益。',
      )
    if (frozen && !d.open) {
      if (long && d.cash >= 0)
        return t(
          'Keeping your stored XP is worth more than opening this corpse now. Skipping gives no loot and uses no key.',
          '现在保留进度更划算。跳过不耗钥匙，掉落和新增 XP 均为零。',
        )
      return long
        ? t(
            'Opening would lose about ' +
              loss +
              ' coins on average. Even with the change in XP, skipping is worth more.',
            '开启平均会亏 ' + loss + ' 金币。算上进度变化，仍然是跳过更划算。',
          )
        : t(
            'Opening would lose about ' + loss + ' coins on average. Skipping costs nothing and keeps your XP.',
            '开启平均会亏 ' + loss + ' 金币。跳过不花钱，也会保留当前 XP。',
          )
    }
    if (frozen && d.cash < 0 && long)
      return t(
        'Opening loses about ' +
          loss +
          ' coins now, but the ' +
          xp +
          ' you earn improves future rewards by more than that.',
        '这次开启平均会亏 ' + loss + ' 金币，但获得的 ' + xp + ' 能提高后续收益，足以抵消这笔亏损。',
      )
    if (select) {
      const target = item(select.id)
      if (plan.ananke?.count) {
        const a = plan.ananke
        return t(
          'Use ' +
            a.count +
            ' × Ananke Feather first. At ' +
            number(a.rollXP) +
            ' XP your chance of matching ' +
            target +
            ' is ' +
            chance(select.chance) +
            '.',
          '先用 ' +
            a.count +
            ' 根 Ananke Feather 补至 ' +
            number(a.rollXP) +
            ' XP，本次配对获得 ' +
            target +
            ' 的概率为 ' +
            chance(select.chance) +
            '。',
        )
      }
      if (!plan.xp)
        return t(
          'At 0 XP the drop rate is unchanged. Set ' +
            target +
            ' now so your next attempts benefit as you earn XP.',
          '0 XP 时掉率不变。现在选好 ' + target + '，积累进度后就能提高掉率。',
        )
      if (select.chance >= 1 && select.ready)
        return t(
          target + ' is guaranteed on this attempt. Any XP above ' + number(select.need) + ' carries over.',
          '这次必得 ' + target + '。超过 ' + number(select.need) + ' 的 XP 会保留。',
        )
      if (page === 'experimentation' && select.ready)
        return t(
          'Your meter guarantees that the reward appears. You still need to match the pair to collect it.',
          '进度已满，奖励一定会出现。配对成功后才能领取。',
        )
      if (page === 'catacombs' && s.claimOnly && select.ready)
        return t(
          'The target will be offered. You only spend XP if you buy the chest containing it.',
          '目标一定会出现在宝箱里。只有买下这个宝箱才会消耗 XP。',
        )
      return t(
        'Selecting ' +
          target +
          ' changes your chance of a hit from ' +
          chance(select.baseChance) +
          ' to ' +
          chance(select.chance) +
          ' this time.',
        '选中 ' +
          target +
          ' 后，这次命中概率从 ' +
          chance(select.baseChance) +
          ' 变为 ' +
          chance(select.chance) +
          '。',
      )
    }
    if (frozen && plan.selected)
      return t(
        'Keep ' +
          item(plan.selected.id) +
          ' selected. This corpse cannot drop it, so you earn ' +
          xp +
          ' without spending stored XP.',
        '保持选中 ' +
          item(plan.selected.id) +
          '。这种尸体不会掉落该物品，开启可得 ' +
          xp +
          '，也不会扣除已存 XP。',
      )
    if (page === 'catacombs' && !e.xp)
      return t(
        'Complete a run with at least 270 score to earn RNG Meter XP. The amounts below only include rewards available at your current score.',
        '完成一次至少 270 分的通关才能获得 RNG Meter XP。下方只计算当前分数可以获得的奖励。',
      )
    if (!goal)
      return t(
        'You can still earn regular drops. No meter target is unlocked with these settings.',
        '仍可获得普通掉落。当前设置下没有解锁可选的 RNG Meter 目标。',
      )
    if (!long)
      return t(
        'No target improves this attempt’s profit. Leave the meter without a target to keep your progress.',
        '选择目标无法增加这次收益。暂不选择目标即可保留进度。',
      )
    return t(
      'Leave the meter without a target. You still get normal drops and keep your XP for ' + goal + '.',
      '暂不选择目标。照常获得掉落，把 XP 留给 ' + goal + '。',
    )
  }
  return (
    <div className="profit-advice">
      <strong>{action}</strong>
      <p>{reason()}</p>
      {missing && (
        <button type="button" className="inline-link" onClick={() => viewMarket('unpriced')}>
          {t('Edit missing prices', '填写缺失价格')}
          <IconChevronRight size={16} />
        </button>
      )}
      {e.disabled && (
        <button type="button" className="inline-link" onClick={() => show('strategy')}>
          {t('Strategy settings', '策略设置')}
          <IconChevronRight size={16} />
        </button>
      )}
    </div>
  )
}

const featherID = 'KISMET_FEATHER'

function featherSpend(k: NonNullable<Decision['kismet']>) {
  return Number.isFinite(k.price) && k.retry > 0 ? k.retry * k.price : 0
}

function incomeAndExpenses(baseline: Expense[], d: Decision) {
  const gain = d.selected?.gain ?? 0
  const k = d.kismet
  if (d.ananke?.count) {
    const { count, cost } = d.ananke
    return { expenses: [...baseline, { id: ANANKE_ID, amount: cost, quantity: count }], gain: gain + cost }
  }
  if (!k) return { expenses: baseline, gain }
  // The target gain is net of the change in feather spending. Add that
  // difference back to chest income before charging the actual expense once.
  const previous = baseline.find((x) => x.id === featherID)?.amount ?? 0
  const expenses = baseline.filter((x) => x.id !== featherID)
  const spent = featherSpend(k)
  if (k.retry > 0 && Number.isFinite(k.price)) {
    expenses.push({ id: featherID, amount: spent, quantity: k.retry })
  }
  return { expenses, gain: gain + spent - previous }
}

function Earnings() {
  const { focus, t, item, page, s, data, show } = useResults()
  const e = data.events[focus],
    d = data.plan.decisions[focus]
  const frozen = page === 'frozen-corpses',
    dungeon = page === 'catacombs'
  const { expenses, gain } = incomeAndExpenses(e.expenses, d)
  // Without a target there is no separate target-gain row to account
  // for a change in reroll policy. Show actual pre-feather income here.
  const income =
    dungeon && !d.selected
      ? d.cash + s.extraCost + expenses.reduce((sum, entry) => sum + entry.amount, 0)
      : e.loot
  const label = t('Net now', '本次净收益')
  const title = frozen
    ? t('If you open this corpse', '如果开启这具尸体')
    : page === 'slayer'
      ? t('Average per boss', '每个 Boss 的平均收益')
      : page === 'experimentation'
        ? t('Average per experiment', '每次实验的平均收益')
        : t('Average per run', '每次的平均收益')
  return (
    <>
      <h3>{title}</h3>
      <ProfitEquation result={actionEarnings(d)} />
      <p className="note">
        {dungeon
          ? t(
              'Chest profit already accounts for purchase prices and selling fees. Skipping a losing offer costs nothing.',
              '宝箱收益已扣除开箱费用和卖出手续费。放弃亏损的宝箱不花钱。',
            )
          : t(
              'Income uses sale prices after fees and your custom values. Rare drops count in proportion to their chance.',
              '收入按扣除手续费后的售价和你的物品估值计算。稀有物品按掉落概率折算到每次收益中。',
            )}
        {frozen && !d.open && t(' Skipping gives 0 coins and 0 new XP.', ' 跳过时，净收益和新增 XP 都是 0。')}
      </p>
      <details className="group earnings-list">
        <summary>
          {t('Income and expenses in coins', '金币收支明细')}
          <IconChevronDown />
        </summary>
        <div>
          <Stat
            label={
              dungeon
                ? t('Chest profit before feathers · no target', '未选目标时的宝箱收益（未扣羽毛费）')
                : t('Drops without a target', '未选目标时的掉落收入')
            }
          >
            <Money n={income - s.extraLoot} full />
          </Stat>
          {d.selected && (
            <Stat
              label={
                (dungeon
                  ? t('Change in chest profit · ', '宝箱收益变化 · ')
                  : t('Change from selecting ', '选择目标带来的收益变化 · ')) + item(d.selected.id)
              }
            >
              <Money n={gain} signed full />
            </Stat>
          )}
          {!!s.extraLoot && (
            <Stat label={t('Additional income', '额外收入')}>
              <Money n={s.extraLoot} signed full />
            </Stat>
          )}
          {expenses.map(({ id, amount: spent, quantity }, i) => {
            const name =
              item(id) +
              (quantity !== undefined && (quantity !== 1 || id === featherID)
                ? ' × ' + number(quantity, 4)
                : '')
            return (
              <Stat
                key={i}
                label={
                  items[id] ? (
                    <button type="button" className="inline-link" onClick={() => show({ id })}>
                      <Sprite id={id} />
                      <span>{name}</span>
                      <IconChevronRight size={14} />
                    </button>
                  ) : (
                    name
                  )
                }
              >
                <Money n={-spent} full />
              </Stat>
            )
          })}
          {!!s.extraCost && (
            <Stat label={t('Additional cost', '额外成本')}>
              <Money n={-s.extraCost} full />
            </Stat>
          )}
          <Stat label={label} important>
            <Money n={d.cash} signed full />
          </Stat>
          {expenses.some((x) => x.quantity && !Number.isInteger(x.quantity)) && (
            <p className="note">
              {t(
                'Fractional quantities are average amounts used over many attempts.',
                '小数表示多次尝试后，平均每次消耗的数量。',
              )}
            </p>
          )}
          {d.kismet && (
            <p className="note">
              {t(
                'Chest profit includes rewards from any rerolls. Average feather spending equals the price of one feather times the reroll chance for this plan.',
                '宝箱收益已计入重抽后的奖励。平均羽毛费按羽毛单价乘以当前方案的重抽概率计算，单独扣除一次。',
              )}
            </p>
          )}
        </div>
      </details>
    </>
  )
}

function KismetBreakdown() {
  const { t, show, g, data, chest } = useResults()
  const d = data.plan.decisions[0]
  const k = d.kismet
  if (!k) return null
  const top = chest(data.events[0].details!.top)
  const hasPrice = Number.isFinite(k.price)
  return (
    <>
      <h3>{t('Kismet Feather · Automatic reroll', 'Kismet Feather · 自动重抽')}</h3>
      <p className="note">
        {!hasPrice
          ? t(
              'No feather price is available. Enter a buy price to check whether a reroll pays off.',
              '缺少羽毛报价，当前按不重抽计算。填入买入价后即可判断是否值得重抽。',
            )
          : !k.retry
            ? t(
                'Keeping the first ' + top + ' offer is worth at least as much as rerolling at this price.',
                '按当前价格，保留 ' + top + ' 首抽的收益不低于重抽。',
              )
            : t(
                'Check ' + top + ' first. Compare net profit even if the target drops. Reroll at most once.',
                '先看 ' + top + '。即使已出目标，也按首抽净利润判断，最多重抽一次。',
              )}
      </p>
      {k.purchaseDelta !== undefined && (
        <>
          <Stat label={t('XP adjustment for buying a target chest', '购买目标箱时的 XP 价值调整')}>
            <Money n={k.purchaseDelta} signed full />
          </Stat>
          <p className="note">
            {t(
              'Use the original net profit for the reroll cutoff. Then add the adjustment once to a final offer containing the target. Compare all chests including the second key cost. Skip any purchase that brings no gain.',
              '重抽门槛直接对照首抽净利润。决定购买时，仅给最终含目标的宝箱加上这笔调整，再计入第二箱钥匙成本比较各箱。没有额外收益即可不买。',
            )}
          </p>
        </>
      )}
      {k.retry > 0 &&
        (k.targetRule === undefined ? (
          <Stat important label={t('Reroll below this net profit', '首抽净利润低于此值时重抽')}>
            <Money n={k.threshold} full />
          </Stat>
        ) : (
          <div className="kismet-conditions">
            <KismetConditions rule={k} />
          </div>
        ))}
      <Stat
        label={
          <button type="button" className="inline-link" onClick={() => show({ id: featherID })}>
            <Sprite id={featherID} />
            {t('Feather price', '羽毛单价')}
            <IconChevronRight size={14} />
          </button>
        }
      >
        {hasPrice ? <Money n={k.price} full /> : t('Missing', '缺少报价')}
      </Stat>
      <Stat label={t('Reroll chance', '重抽概率')}>{chance(k.retry)}</Stat>
      {k.retryTarget > 0 && (
        <Stat label={t('Runs rerolled after a first-roll target', '首抽已出目标仍重抽的通关占比')}>
          {chance(k.retryTarget)}
        </Stat>
      )}
      <Stat label={t('Average feather cost per run', '每次通关平均羽毛支出')}>
        <Money n={featherSpend(k)} full />
      </Stat>
      <Stat label={t('Net coins gained per run', '每次通关净收益增量')}>
        <Money n={k.cashGain} signed full />
      </Stat>
      {g.objective === 'long' && (
        <Stat label={t('Gain per run including XP', '每次通关收益增量（含 XP）')}>
          <Money n={k.valueGain} signed full />
        </Stat>
      )}
      <p className="note">
        {t(
          'Gains compare this plan with keeping every first roll. They include feather costs and are already in the totals above.',
          '增量以始终保留首抽结果为基准，已扣除羽毛费，也已计入上方总收益。',
        )}
      </p>
    </>
  )
}

function Progress() {
  const {
    focus,
    t,
    data: { plan, events, bonusXP },
    g,
    page,
  } = useResults()
  const e = events[focus],
    d = plan.decisions[focus]
  const frozen = page === 'frozen-corpses'
  const select = d.selected
  const long = g.objective === 'long' && Number.isFinite(d.cash)
  const skip = frozen && !d.open
  const rollXP = plan.ananke?.rollXP ?? plan.xp
  const showHit = select && select.chance > 0
  const showMiss = !select || select.chance < 1
  return (
    <>
      <h3>
        {skip
          ? t('How opening would affect your meter', '开启后进度会怎样变化')
          : t('What happens to your XP?', 'XP 会怎样变化？')}
      </h3>
      <Stat label={t('Starting XP', '当前进度')}>{number(plan.xp)} XP</Stat>
      {bonusXP > 0 && (
        <p className="note">
          {t('Includes ', '其中已包含额外添加的 ') + number(bonusXP) + t(' XP from top-ups.', ' XP。')}
        </p>
      )}
      {!!plan.ananke?.count && (
        <Stat label={t('After Ananke Feathers', '使用羽毛后')}>{number(rollXP)} XP</Stat>
      )}
      <Stat label={skip ? t('XP if opened', '若开启可得 XP') : t('New RNG Meter XP', '本次新增 RNG Meter XP')}>
        +{number(e.xp)} XP
      </Stat>
      {showHit && (
        <Stat label={t('XP after a target hit', '命中目标后剩余 XP')}>
          {number(nextXP(rollXP, e.xp, select.need, true))} XP
        </Stat>
      )}
      {showMiss && (
        <Stat
          label={
            showHit ? t('XP if you miss the target', '未命中目标后的 XP') : t('Ending XP', '本次结束后的 XP')
          }
        >
          {number(rollXP + e.xp)} XP
        </Stat>
      )}
      {long && (
        <>
          <p className="note">
            {t(
              'The XP value below compares future rewards after this attempt with keeping your starting XP. It accounts for both hits and misses.',
              '将本次结束后的进度与保留当前进度相比，按命中和未命中的概率折算后续收益的变化。',
            )}
          </p>
          <Stat label={t('Effect on future earnings', '对后续收益的影响')}>
            <Money n={d.progressValue} signed full />
          </Stat>
          <Stat
            important
            label={
              frozen
                ? t('Opening vs. skipping, including XP', '算上 XP 后，开启与跳过的收益差')
                : t('Net profit plus the effect of XP', '本次净收益加上进度的影响')
            }
          >
            <Money n={d.value} signed full />
          </Stat>
        </>
      )}
    </>
  )
}
function KeyCosts() {
  const {
    focus,
    t,
    item,
    s,
    g,
    data: { events, plan, prices },
  } = useResults()
  const e = events[focus],
    dt = e.details!,
    d = plan.decisions[focus]
  const key = forgeCost(focus, s, prices)
  const handle = key.cheapHandle ? '3 × ' + item('GLACITE_JEWEL') : item('BEJEWELED_HANDLE')
  const material =
    focus === 3
      ? key.cheapPlate
        ? 'Umber Plate + Tungsten Plate + Mithril Plate'
        : item('PERFECT_PLATE')
      : '192 × ' + item(focus === 1 ? 'ENCHANTED_UMBER' : 'ENCHANTED_TUNGSTEN')
  const keep = 1 - s.resourceful / 100
  const cash = (d.loot - s.extraCost) / keep
  const long = (d.loot + d.progressValue - s.extraCost) / keep
  const limit = (v: number) => (v < 0 ? t('Loss even at 0', '免费也会亏') : <Money n={v} full />)
  return (
    <>
      <h3>
        {focus
          ? t('How much can you spend on a key?', '钥匙买到什么价位划算？')
          : t('What affects your drops?', '哪些因素影响掉落？')}
      </h3>
      {focus > 0 ? (
        <>
          <Stat
            label={
              t('Key price used', '采用的钥匙价格') + ' · ' + (key.forging ? 'Forge' : t('Market', '市场'))
            }
          >
            <Money n={key.price} full />
          </Stat>
          <Stat label={t('Break-even key price for this opening', '只看本次的钥匙保本价')}>{limit(cash)}</Stat>
          {g.objective === 'long' && Number.isFinite(d.cash) && (
            <Stat label={t('Break-even key price including XP', '算上 XP 的钥匙保本价')}>{limit(long)}</Stat>
          )}
          <p className="note">
            {t(
              'Below the break-even price, opening pays off on average. Above it, skipping saves coins. Future prices stay fixed.',
              '低于保本价时，平均来说值得开启。高于保本价时，跳过更划算。计算假设后续物价不变。',
            )}
            {s.resourceful > 0 &&
              t(
                ' Your ' + s.resourceful + '% chance to keep the key is included.',
                ' 已计入 ' + s.resourceful + '% 保留钥匙的概率。',
              )}
          </p>
          <details className="group">
            <summary>
              {t('Buy or forge a key?', '直接购买还是用 Forge？')}
              <IconChevronDown />
            </summary>
            <div>
              <Stat label={t('Buy the key', '直接买入')}>
                <Money n={key.market} full />
              </Stat>
              <Stat label={t('Forge it from materials', '使用材料在 Forge 制作')}>
                <Money n={key.forge} full />
              </Stat>
              <p className="note">
                {handle + ' + ' + material}
                {focus === 3 && !s.hotm10 && t(' · Requires HotM 10', ' · 需要 HotM 10')}
              </p>
            </div>
          </details>
        </>
      ) : (
        <p className="note">
          {t(
            'Lapis needs no key. You only pay any additional cost you set.',
            '开启 Lapis 不需要钥匙，只会扣除你设置的额外成本。',
          )}
        </p>
      )}
      <Stat label={t('Average item rolls per opening', '平均每次抽取物品的次数')}>{number(e.rolls!, 4)}</Stat>
      <Stat label={t('Chance of an extra item roll', '额外抽取一次物品的概率')}>{chance(dt.bonus)}</Stat>
      <Stat label={t('Chance of a Fairy Mineshaft', '遇到 Fairy Mineshaft 的概率')}>{chance(dt.fairy)}</Stat>
      <Stat label={t('Chance of one more corpse', '多出现一具尸体的概率')}>{chance(dt.extra)}</Stat>
      {focus === 3 && !s.vanguardWeight && (
        <p className="note warning">
          {t(
            'Dead Man’s Chestplate has no confirmed drop rate. Its value is left out until you set a weight in Modifiers.',
            'Dead Man’s Chestplate 的掉率尚未公开。可在加成设置中填写权重，默认按零计算。',
          )}
        </p>
      )}
    </>
  )
}

function ActivityNotes() {
  const { page, focus, data, t, item, s, viewMarket, chest } = useResults()
  const e = data.events[focus],
    dt = e.details!
  if (page === 'frozen-corpses') return <KeyCosts />
  if (page === 'catacombs') {
    if (dt.top < 0) return null
    return (
      <>
        <h3>{t('Which chest pays more?', '哪个宝箱更赚钱？')}</h3>
        <p className="note">
          {t('Your RNG Meter affects the ', 'RNG Meter 作用于 ') +
            chest(dt.top) +
            t(
              '. Each row shows what you would earn by checking only that chest and skipping losses, with no target selected. The total above compares the offers before buying. Adding these rows would overstate profit.',
              '。每一行表示未选目标、只看这一种宝箱且跳过亏损时的平均净收益。上方净收益已经比较了各箱报价，不能把每行金额直接相加。',
            )}
        </p>
        {Array.from({ length: dt.top + 1 }, (_, i) => (
          <Stat key={i} label={chest(i) + ' · Quality ' + dt['q' + i]}>
            <Money n={dt['net' + i]} full />
          </Stat>
        ))}
        <Stat label={chest(dt.top) + t(' base cost', ' 基础费用')}>
          <Money n={dt.fee} full />
        </Stat>
        <p className="note">
          {t(
            'The reroll decision uses the highest chest first. It estimates the other chests from their drop rates and factors in a Dungeon Chest Key if you allow a second purchase.',
            '重抽时先看最高级宝箱，其他宝箱按掉落概率估值。若允许购买第二个宝箱，也会计入 Dungeon Chest Key 的成本。',
          )}
        </p>
      </>
    )
  }
  if (page === 'crystal-nucleus') {
    const parts = t('All six robot parts', '六种 Automaton 零件')
    const apparatus = item('PRECURSOR_APPARATUS')
    const used = dt.usesParts ? t('all six robot parts', '六种 Automaton 零件') : apparatus
    return (
      <>
        <h3>{t('How you get the Sapphire Crystal', 'Sapphire 水晶获取方式')}</h3>
        <p className="note">
          {t('The Sapphire Crystal cost covers ', 'Sapphire Crystal 计入 ') +
            used +
            t('. Change the method in Strategy settings.', ' 的费用。可在策略设置中更换方式。')}
        </p>
        <Stat label={parts}>
          <Money n={dt.partsTotal} full />
        </Stat>
        <Stat label={apparatus}>
          <Money n={dt.apparatus} full />
        </Stat>
        {s.jungleKey && (
          <>
            <h3>{t('Cost of the Amethyst Crystal', 'Amethyst Crystal 获取成本')}</h3>
            <Stat label={item('JUNGLE_KEY')}>
              <Money n={dt.jungle} full />
            </Stat>
            {s.odawa && (
              <Stat label={'100 × ' + item('SLUDGE_JUICE')}>
                <Money n={dt.sludge} full />
              </Stat>
            )}
          </>
        )}
        <h3>{t('What is in the Nucleus Bundle?', 'Nucleus Bundle 包含什么？')}</h3>
        <p className="note">
          {t(
            'Every run includes seven guaranteed Fine Gemstones plus an average of ' +
              number(e.rolls!, 4) +
              ' random item rolls.',
            '每次固定获得七种 Fine Gemstone 各一颗，另外平均随机抽取 ' + number(e.rolls!, 4) + ' 次物品。',
          )}
        </p>
      </>
    )
  }
  if (page === 'slayer')
    return (
      <>
        <h3>{t('Which drops can you get?', '你能获得哪些掉落？')}</h3>
        <Stat label={t('Magic Find after bonuses', '加成后的 Magic Find')}>{number(dt.find)}</Stat>
        <Stat label={t('Drops still locked at your Slayer level', '因 Slayer 等级不足而无法获得的物品数')}>
          {dt.levelLocked}
        </Stat>
        {dt.netMotes !== 0 && (
          <Stat
            label={t('Motes left after the quest fee without a target', '未选目标时扣除任务费后的净 Motes')}
          >
            {number(dt.netMotes)}
          </Stat>
        )}
      </>
    )
  return (
    <>
      <h3>{t('Finding a reward in Superpairs', 'Superpairs 奖励出现概率')}</h3>
      {s.stake >= 3 && (
        <Stat label={t('Base chance of an ultra-rare reward', '超稀有奖励的基础出现概率')}>
          {dt.unknownUltra ? t('Unknown', '未公布') : chance(dt.rare)}
        </Stat>
      )}
      <Stat label={t('Chance you match a pair after seeing it', '奖励出现后配对成功的概率')}>
        {chance(s.match / 100)}
      </Stat>
      <p className="note">
        {t(
          'You only earn the item after matching its pair. Rates marked ≈ are estimates. You can replace them with your own rates in the market table.',
          '奖励出现后还要配对成功才能获得。标有 ≈ 的概率为估计值，可以在行情表中改成自己的数据。',
        )}
      </p>
      <button type="button" className="link-row" onClick={() => viewMarket('targets')}>
        {t('Edit reward probabilities', '修改奖励概率')}
        <IconChevronRight />
      </button>
    </>
  )
}

function Loot() {
  const { t, page, focus, data, show, item } = useResults()
  const { format, dropLabel } = useOdds()
  const e = data.events[focus]
  if (!e.parts.length) return null
  return (
    <details className="group">
      <summary>
        {t('Drops without a meter target', '未选目标时的掉落明细')}
        <IconChevronDown />
      </summary>
      <div className="loot-list">
        <p className="note">
          {page === 'catacombs'
            ? t(
                'First roll of the highest available chest. Values include item surcharges and exclude the base chest fee. Select an item to compare chests.',
                '按最高级宝箱首次开出的结果计算，价值已扣除物品附加费，尚未扣除宝箱基础费用。点击物品可查看各箱掉率。',
              )
            : t(
                'Each row shows the average quantity and coin value per attempt, including attempts where that item never drops.',
                '每行显示一种物品平均每次的数量和金币价值，计算时包含没有掉落该物品的次数。',
              )}
        </p>
        <div className="loot-head">
          <span>{t('Item', '物品')}</span>
          <span>{dropLabel}</span>
          <span>{t('Avg. qty', '平均数量')}</span>
          <span>{t('Avg. value', '平均价值')}</span>
        </div>
        {mergeDrops(e.parts)
          .sort((a, b) => b.net - a.net)
          .map((part) => (
            <button
              type="button"
              key={part.id}
              disabled={!items[part.id]}
              onClick={() => show({ id: part.id })}
            >
              <span className="item-label">
                <Sprite id={part.id} size={32} />
                {item(part.id)}
              </span>
              <span className="loot-rate" title={format(part, true)}>
                {format(part)}
              </span>
              <span>×{number(part.count, 6)}</span>
              <Money n={part.net} />
            </button>
          ))}
      </div>
    </details>
  )
}

export function Profit() {
  const { focus, t, page, corpse, bossName, boss, show, route, data } = useResults()
  const frozen = page === 'frozen-corpses'
  const title = frozen ? corpse(focus) : page === 'slayer' ? bossName(boss) : route(page)
  return (
    <Dialog wide title={title + ' · ' + t('Breakdown', '收益明细')}>
      {frozen && (
        <div className="focus-bar">
          {t('Corpse type', '尸体类型')}
          <FocusSelect />
        </div>
      )}
      <Advice />
      <Earnings />
      {!frozen && data.plan.average && <AverageReturn average={data.plan.average} />}
      {page === 'catacombs' && <KismetBreakdown />}
      {page === 'experimentation' && <AnankeBreakdown />}
      <Progress />
      <ActivityNotes />
      <Loot />
      <button type="button" className="link-row" onClick={() => show('market')}>
        <IconSettings />
        {t('Prices and fees', '价格与费用')}
      </button>
    </Dialog>
  )
}

export function AverageReturn({ average }: { average: AverageBounds }) {
  const { t, page } = useResults()
  return (
    <>
      <Stat
        label={
          page === 'frozen-corpses'
            ? t('Long-run net coins per generated shaft', '长期平均净金币 / 生成矿井')
            : t('Long-run net coins per attempt', '每次长期平均净金币')
        }
      >
        {average.converged ? (
          <Money n={(average.low + average.high) / 2} full />
        ) : (
          number(average.low, 0) + ' – ' + number(average.high, 0)
        )}
      </Stat>
      {!average.converged && (
        <p className="note warning">
          {t(
            'The solver reached its iteration limit. The range bounds the grid average. Close decisions may change.',
            '迭代达到上限。区间表示网格模型的平均收益范围，接近分界的建议可能变化。',
          )}
        </p>
      )}
    </>
  )
}
