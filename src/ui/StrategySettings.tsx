import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconCheck,
  IconHelpCircle,
  IconDeviceFloppy,
} from '@tabler/icons-react'
import { type Mode } from '../domain/settings'
import { amount, number } from './language'
import { corpses, roman } from '../domain/data'
import { frozenKeys, frozenCrystals, nucleusCrystals } from '../domain/pools'
import { useUI } from './context'
import { Select, Dialog, Sprite, Segments } from './components'
import { Num, Switch } from './SettingsControls'

function TradeModes() {
  const { t, g, change } = useUI()
  const options: [Mode, string][] = [
    ['instant', t('Instant', '即时')],
    ['orders', t('Order', '挂单')],
  ]
  return (
    <div className="trade-modes">
      {(['buyMode', 'sellMode'] as const).map((key) => {
        const buy = key === 'buyMode'
        const Arrow = buy ? IconArrowDownLeft : IconArrowUpRight
        return (
          <div className="strategy-row trade-side" key={key}>
            <span>
              <Arrow aria-hidden="true" size={16} stroke={2.5} />
              {buy ? t('Buy', '买入') : t('Sell', '卖出')}
            </span>
            <Segments
              label={buy ? t('Buy mode', '买入模式') : t('Sell mode', '卖出模式')}
              value={g[key]}
              options={options}
              onChange={(mode) => change({ [key]: mode })}
            />
          </div>
        )
      })}
    </div>
  )
}

function CorpseTypes() {
  const { s, t, change } = useUI()
  return (
    <div className="type-chips" role="group" aria-label={t('Eligible corpse types', '可开启的尸体类型')}>
      {corpses.map((name, i) => {
        const bit = 1 << i,
          included = !(s.excluded & bit),
          next = s.excluded ^ bit
        return (
          <button
            type="button"
            className={'type-chip type-' + i}
            key={name}
            aria-label={t('Include ', '纳入计算 · ') + name}
            aria-pressed={included}
            disabled={next === 15}
            title={
              next === 15
                ? t('Keep at least one type', '至少保留一种类型')
                : t('Include in the shared strategy', '纳入全局策略')
            }
            onClick={() => change({ excluded: next })}
          >
            <Sprite id={frozenKeys[i] || 'ICE'} size={32} />
            <span>{name}</span>
            <span className="check-box">{included && <IconCheck size={14} stroke={3.5} />}</span>
          </button>
        )
      })}
    </div>
  )
}
function SapphireMethod() {
  const { s, t, change, data } = useUI()
  const label = t('Sapphire Crystal source', 'Sapphire 水晶获取方式')
  const parts = t('Six robot parts', '6 种 Automaton 零件')
  const prices = data?.events[0]?.details
  const method = prices?.usesParts ? parts : 'Precursor Apparatus'
  const cost = prices?.usesParts ? prices.partsTotal : prices?.apparatus
  return (
    <div className="sapphire-method">
      <label className="strategy-row">
        <span>{label}</span>
        <Select
          label={label}
          value={s.sapphire}
          options={[
            ['cheapest', t('Lowest cost', '最低成本')],
            ['parts', parts],
            ['apparatus', 'Precursor Apparatus'],
          ]}
          onChange={(sapphire) => change({ sapphire })}
        />
      </label>
      {cost !== undefined && (
        <p className="setting-hint">
          <Sprite id={prices?.usesParts ? 'CONTROL_SWITCH' : 'PRECURSOR_APPARATUS'} size={16} />
          {method} ·{' '}
          {Number.isFinite(cost) ? amount(cost) + t(' per run', ' / 次') : t('Enter a price', '请补全价格')}
        </p>
      )}
    </div>
  )
}

function HeldCrystals({ ids }: { ids: string[] }) {
  const { t, s, item, change } = useUI()
  const held = ids.filter((id) => s.locks.includes(id))
  const label = t('Crystals you hold', '已持有的 Crystal')
  return (
    <div className="crystal-locks">
      <div className="pool-title">
        {label}
        <span className="held-count">
          {held.length}/{ids.length}
        </span>
      </div>
      <div className="crystal-options" role="group" aria-label={label}>
        {ids.map((id) => {
          const owned = held.includes(id)
          return (
            <button
              type="button"
              key={id}
              className="crystal-chip"
              role="checkbox"
              aria-checked={owned}
              aria-label={item(id)}
              title={item(id)}
              onClick={() => change({ locks: owned ? s.locks.filter((k) => k !== id) : [...s.locks, id] })}
            >
              <span>
                <Sprite id={id} size={32} />
                <span className="held-check">{owned && <IconCheck size={12} stroke={3.5} />}</span>
              </span>
              {item(id).split(' ')[0]}
            </button>
          )
        })}
      </div>
      <p className="setting-hint">{t('Held Crystals cannot drop again.', '已持有的 Crystal 不会再次掉落。')}</p>
    </div>
  )
}

function PoolSettings() {
  const { page, t } = useUI()
  if (page !== 'frozen-corpses' && page !== 'crystal-nucleus') return null
  const frozen = page === 'frozen-corpses'
  return (
    <div className="pool-settings">
      {frozen ? (
        <>
          <div className="pool-title">{t('Corpses to consider', '可开启的尸体类型')}</div>
          <CorpseTypes />
          <Switch k="sharedTarget" label={t('Preselect one target for the chart', '主图预选同一目标')} />
          <p className="setting-hint">
            {t(
              'Off by default. Choose after seeing the type. The shaft planner always adapts to the bodies you enter.',
              '默认按遇到的类型选择目标。单次矿井规划始终按输入的组合计算。',
            )}
          </p>
        </>
      ) : (
        <SapphireMethod />
      )}
      <HeldCrystals ids={frozen ? frozenCrystals : nucleusCrystals} />
    </div>
  )
}

function useStrategyLabels() {
  const { t, page, route, boss, bossName, stake, s, floor } = useUI()
  const scope =
    page === 'catacombs'
      ? floor
      : page === 'slayer'
        ? bossName(boss) + ' ' + roman[s.tier]
        : page === 'experimentation'
          ? stake(s.stake)
          : route(page)
  const unit =
    page === 'frozen-corpses'
      ? t(' corpses', ' 具尸体')
      : page === 'slayer'
        ? t(' bosses', ' 个 Boss')
        : page === 'experimentation'
          ? t(' experiments', ' 次实验')
          : t(' runs', page === 'crystal-nucleus' ? ' 次循环' : ' 次通关')
  const planFor = t('Plan for', '考虑次数')
  const count = s.planLength - 1
  const planNote =
    page === 'frozen-corpses'
      ? t(
          'Maximize long-run net coins per generated mineshaft. Each shaft can end early. Skipped shafts count.',
          '按每座生成矿井的长期平均净金币优化。可提前离开，整座跳过也计入平均值。',
        )
      : !s.planLength
        ? t(
            'Maximize average net coins per attempt at fixed prices. XP carries over between attempts.',
            '按固定行情下每次的长期平均净金币优化，结余 XP 带入下一次。',
          )
        : page === 'slayer'
          ? t(
              'Compare rewards from this boss and the next ' + count + ' at this tier.',
              '根据当前和之后 ' + count + ' 个同 Tier 的 Boss 收益选目标。',
            )
          : page === 'experimentation'
            ? t(
                'Compare rewards from this game and the next ' + count + ' at these stakes.',
                '根据当前和之后 ' + count + ' 次同档实验的收益选目标。',
              )
            : t(
                'Compare rewards from this run and the next ' + count + ' at current prices.',
                '按当前价格，结合本次和之后 ' + count + ' 次的收益选目标。',
              )
  return { scope, unit, planFor, planNote }
}

export function StrategyHelp() {
  const { t, page, s, g } = useUI()
  const { scope, unit, planFor, planNote } = useStrategyLabels()
  return (
    <Dialog title={t('Strategy settings guide', '策略设置说明')}>
      <h3>{scope}</h3>
      <p>
        {t(
          'These settings and costs are saved separately for this activity, floor, boss tier or experiment difficulty. Other profiles keep their own choices. Language, market quotes, custom prices and fees are shared.',
          '策略和成本按玩法、楼层、Boss 与 Tier 或实验档位分别保存。切换后可以继续使用各自的配置。语言、行情、手动报价和交易税费全站共用。',
        )}
      </p>
      {(page === 'slayer' || page === 'experimentation') && (
        <p className="note">
          {page === 'slayer'
            ? t(
                'Tiers of the same boss share stored XP and player stats.',
                '同一个 Boss 的不同 Tier 共用已存 XP 和个人属性。',
              )
            : t(
                'All Superpairs stakes share stored XP and player stats.',
                '所有 Superpairs 档位共用已存 XP 和个人属性。',
              )}
        </p>
      )}
      <h3>{t('Advanced strategy settings', '高级策略设置')}</h3>
      <p>
        {t(
          'Adjust item costs, XP top-ups and extra income at the bottom of the Strategy settings tab.',
          '在策略设置底部可调整消耗成本、额外 XP 及其他收入。',
        )}
        {page === 'slayer' && t(' Find Quest costs under Modifiers.', 'Slayer 任务成本在加成设置中调整。')}
      </p>
      <h3>{t('Buy and sell', '买入与卖出')}</h3>
      <p>
        {t(
          'Choose each side separately. Instant trades use available Bazaar orders. Buy orders use the highest bid and sell offers use the lowest ask. Both may take time to fill. Auction House sales use the BIN discount in Prices & fees for instant sales.',
          '两侧可以分别选择。即时交易按 Bazaar 当前可成交的订单计算。挂单时，买入按最高买价、卖出按最低卖价估算，可能需要等待成交。Auction House 即时卖出会使用价格与费用中的 BIN 折让。',
        )}
      </p>
      <h3>{t('Meter target', 'RNG Meter 目标')}</h3>
      <p>
        {t(
          'Auto uses the best guaranteed return per XP as the 100% mark. If another action pays more there, the chart looks ahead to the next recommended guarantee. Pin an item to compare only that item with saving XP.',
          '自动模式把每 XP 保底净收益最高的物品设为 100% 基准。如果此时其他选择更划算，图表会继续寻找下一次值得领取的保底。指定目标后，只比较选择该物品与暂不选择。',
        )}
      </p>
      <h3>
        {g.objective === 'long'
          ? page === 'frozen-corpses'
            ? t('Long term per shaft', '长期每座矿井')
            : !s.planLength
              ? t('Repeated play', '持续刷取')
              : planFor + ' ' + s.planLength + unit
          : t('Next action', '本次收益')}
      </h3>
      <p>
        {g.objective === 'long'
          ? page === 'frozen-corpses' || !s.planLength
            ? planNote
            : planNote +
              ' ' +
              t(
                'A larger number looks further ahead when valuing XP. The panel still shows profit for one attempt. Unspent XP at the end uses the goal’s net guaranteed return per XP.',
                '次数越大，越会考虑未来使用 XP 的机会。面板显示的仍是单次收益。最后剩余的 XP 按目标保底净收益除以所需 XP 估值。',
              )
          : t(
              'Choose the highest expected net coins on this attempt. Target drops count, and any XP kept for later is valued at zero.',
              '只比较这一次能赚的净金币，包含选中物品的掉落增益，保留给以后的 XP 按零估值。',
            )}
      </p>
      {page === 'experimentation' && (
        <p>
          {t(
            'Each ranked item uses its own best Ananke quantity. Edit the price from the meter. Long term allows payback on later boards by default. Turn it off to require higher expected net coins on the current board.',
            '排行中的每件物品分别计算最优 Ananke Feather 用量。点击进度条下方的羽毛可修改买入价。长期收益默认允许跨局回本。关闭后，只有能提高本局预期净收益才会用羽毛。',
          )}
        </p>
      )}
      <h3>{t('Discard short intervals', '丢弃短区间')}</h3>
      <p>
        {t(
          'At 1%, a range from 40% to 40.8% switches from the preceding strategy to the following one at 40.4%. Ranges exactly 1% long stay. Consecutive short ranges split together, with any odd XP going to the left. At either end, use the nearest remaining strategy. The actions at 100% and at the end of the chart stay visible.',
          '设为 1% 时，40% 到 40.8% 的短区间会在 40.4% 从前一段策略切换到后一段。长度恰好为 1% 的区间保留。连续短区间合在一起平分，多出的 1 XP 归前一段。开头沿用后一段，末尾沿用前一段。始终保留 100% 处和图表终点的策略。',
        )}
      </p>
      <p>
        {t(
          'Only the chart is simplified. If all ranges are short, the longest stays. Advice, profit and All ranges use the original decisions. Set 0% to show every switch.',
          '只简化图表。若所有区间都过短，保留最长的一段。当前建议、收益和完整分段表始终使用原始结果。设为 0% 可显示所有切换点。',
        )}
      </p>
      {page === 'frozen-corpses' && (
        <>
          <h3>{t('Corpses to consider', '可开启的尸体类型')}</h3>
          <p>
            {t(
              'A check lets the strategy consider opening that type. It may still recommend skipping if the key costs too much. All types share XP. Auto compares targets even at full progress. Each skip contributes zero coins and zero XP to the average.',
              '勾选表示允许计算器考虑这种尸体，钥匙太贵时仍会建议跳过。四类共用进度。满进度时自动模式仍会比较其他目标。跳过的尸体按零金币、零新增 XP 计入平均值。',
            )}
          </p>
        </>
      )}
      {page === 'crystal-nucleus' && (
        <>
          <h3>{t('Sapphire Crystal source', 'Sapphire 水晶获取方式')}</h3>
          <p>
            {t(
              'Lowest cost compares one Precursor Apparatus with the sum of all six robot parts. You can also choose one method directly. Each run pays for just that method.',
              '最低成本会比较一个 Precursor Apparatus 与六种 Automaton 零件的总价。你也可直接指定方式，每次只扣除所选方式的成本。',
            )}
          </p>
        </>
      )}
      {(page === 'frozen-corpses' || page === 'crystal-nucleus') && (
        <>
          <h3>{t('Crystals you hold', '已持有的 Crystal')}</h3>
          <p>
            {t(
              'Choose every Crystal you currently hold. Each one leaves the drop pool, which changes the chances of the remaining items. Clear it once you use it.',
              '可多选当前持有的 Crystal。它们会移出掉落池，其他物品的概率随之变化。用掉后请取消勾选。',
            )}
            {page === 'frozen-corpses' &&
              t(
                ' The modifier presets also update these five choices.',
                ' 加成设置的全部开启和全部关闭也会切换这五项。',
              )}
          </p>
        </>
      )}
    </Dialog>
  )
}

export function StrategySettings() {
  const { page, g, s, data, t, change, show, item } = useUI()
  const target = t('Meter target', 'RNG Meter 目标')
  const objective = t('Optimize for', '优化目标')
  const { scope, unit, planFor, planNote } = useStrategyLabels()
  const minimumXP =
    data?.guide && data.plan.goal ? number((data.guide.scale * s.discardPercent) / 100, 4) : undefined
  const manual = data?.events[0].manualTargets
  const options = [...(data?.plan.ranking ?? []).filter((r) => !manual?.[r.id])].sort(
    (a, b) => a.need - b.need || item(a.id).localeCompare(item(b.id)),
  )
  const value = manual?.[s.meterTarget] || options.some((r) => r.id === s.meterTarget) ? s.meterTarget : ''
  return (
    <div className="strategy-fields">
      <div className="strategy-scope">
        <span title={scope}>
          <IconDeviceFloppy size={15} />
          <span>
            {t('Saved for ', '独立保存 · ')}
            <b>{scope}</b>
          </span>
        </span>
        <button type="button" className="inline-link settings-help" onClick={() => show('strategy-help')}>
          <IconHelpCircle size={16} /> {t('Guide', '说明')}
        </button>
      </div>
      <label className="strategy-row target-picker">
        <span>{target}</span>
        <Select
          label={target}
          value={value}
          disabled={!options.length || !data?.plan.goal}
          options={[
            ['', t('Auto · Best return per XP', '自动 · 每 XP 保底收益最高')],
            ...options.map((r) => [r.id, item(r.id)] as const),
            ...Object.keys(manual ?? {}).map((id) => [id, item(id) + t(' · unverified', ' · 待核实')] as const),
          ]}
          onChange={(meterTarget) => change({ meterTarget })}
        />
      </label>
      <div className="objective-picker">
        <span>{objective}</span>
        <Segments
          label={objective}
          value={g.objective}
          options={[
            ['long', t('Long term', '长期收益')],
            ['next', t('Next action', '本次收益')],
          ]}
          onChange={(objective) => change({ objective })}
        />
      </div>
      {g.objective === 'long' ? (
        page === 'frozen-corpses' ? (
          <p className="setting-hint">{planNote}</p>
        ) : (
          <div className="plan-for">
            <label className="strategy-row">
              <span>{planFor}</span>
              <Select
                label={planFor}
                options={[
                  ...[8, 32, 64, 128].map((v) => [v, v + unit] as const),
                  [0, t('Repeated play', '持续刷取')],
                ]}
                value={s.planLength}
                onChange={(planLength) => change({ planLength })}
              />
            </label>
            <p className="setting-hint">{planNote}</p>
          </div>
        )
      ) : (
        <p className="setting-hint">
          {t(
            'Counts this attempt’s coins only. Saved XP has no added value.',
            '只计算本次净金币，不折算后续 XP。',
          )}
        </p>
      )}
      <div className="discard-setting">
        <Num
          k="discardPercent"
          label={t('Discard short intervals', '丢弃短区间')}
          max={100}
          digits={2}
          unit="%"
        />
        <p className="setting-hint">
          {s.discardPercent && minimumXP
            ? t(
                'Chart only. Merge ranges shorter than ' +
                  minimumXP +
                  ' XP. Advice, profit and All ranges stay unchanged.',
                '仅在图表中合并不足 ' + minimumXP + ' XP 的区间。当前建议、收益和完整分段表保持不变。',
              )
            : t(
                'Simplify the chart only. Set 0% to show all switches.',
                '仅简化图表，设为 0% 可显示所有切换点。',
              )}
        </p>
      </div>
      {value && (
        <p className="note">
          {manual?.[value]
            ? t(
                'Simulation only. Check availability and XP in /rngmeter.',
                '仅供模拟，请在 /rngmeter 核对能否选择及所需 XP。',
              )
            : t('Pinned · only this item and saving XP are compared.', '已锁定 · 仅比较此物品与保留 XP。')}
        </p>
      )}
      {s.meterTarget && !value && data && (
        <button type="button" className="inline-link" onClick={() => change({ meterTarget: '' })}>
          {t('Pinned item unavailable · unpin', '锁定物品不可用 · 解除锁定')}
        </button>
      )}
      <TradeModes />
      {page === 'experimentation' && g.objective === 'long' && (
        <div className="pool-settings">
          <Switch
            k="allowAnankeLoss"
            label={t('Allow Ananke payback on later boards', '允许 Ananke 跨局回本')}
          />
          <p className="setting-hint">
            {s.allowAnankeLoss
              ? t(
                  'Surplus XP can offset a loss now by saving feathers later.',
                  '允许用结余 XP 在后续实验中节省的羽毛费用抵消本局亏损。',
                )
              : t(
                  'Only use feathers if they increase this board’s expected net coins.',
                  '仅在羽毛能提高本局预期净收益时使用。',
                )}
          </p>
        </div>
      )}
      {page === 'catacombs' && (
        <div className="pool-settings">
          <Switch k="secondChest" label="Dungeon Chest Key" />
          <p className="setting-hint">
            {t(
              'Open a second chest only when its profit covers the key.',
              '仅当第二箱的利润能覆盖钥匙成本时开启。',
            )}
          </p>
        </div>
      )}
      <PoolSettings />
      <button type="button" className="soft-btn costs-btn" onClick={() => show('costs')}>
        <Sprite id="ANVIL" size={16} />
        {t('Advanced strategy settings', '高级策略设置')}
      </button>
    </div>
  )
}
