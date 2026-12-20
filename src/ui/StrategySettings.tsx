import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconCheck,
  IconChevronDown,
  IconHelpCircle,
  IconDeviceFloppy,
} from '@tabler/icons-react'
import { type Mode } from '../domain/settings'
import { amount } from './language'
import { corpses, roman } from '../domain/data'
import { frozenKeys, frozenCrystals, nucleusCrystals } from '../domain/pools'
import { useUI } from './context'
import { Select, Dialog, Sprite, Segments } from './components'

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
  const [expanded, setExpanded] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  const listId = useId()
  const held = ids.filter((id) => s.locks.includes(id))
  const label = t('Crystals you hold', '选择已持有的 Crystal')
  const names = held.map(item).join(', ')
  const picker = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (expanded) picker.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [expanded])
  useEffect(() => {
    if (!expanded) return
    // A blur between pointerdown and pointerup would move the presets
    // underneath the pointer and swallow the very click that dismisses us.
    const dismiss = (e: MouseEvent) => {
      if (e.target instanceof Node && !picker.current?.contains(e.target)) setExpanded(false)
    }
    document.addEventListener('click', dismiss)
    return () => document.removeEventListener('click', dismiss)
  }, [expanded])
  return (
    <div
      ref={picker}
      className="crystal-locks"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && expanded) {
          e.preventDefault()
          e.stopPropagation()
          setExpanded(false)
          ref.current?.focus()
        }
      }}
    >
      <div className="strategy-row">
        <span>{label}</span>
        <button
          ref={ref}
          type="button"
          className="held-picker"
          aria-label={label}
          aria-expanded={expanded}
          aria-controls={listId}
          title={names || t('None selected', '未选择')}
          onClick={() => setExpanded((v) => !v)}
        >
          <span className="held-icons">
            {held.length ? held.map((id) => <Sprite id={id} size={16} key={id} />) : t('None', '未持有')}
          </span>
          <span className="held-count">
            {held.length}/{ids.length}
          </span>
          <IconChevronDown size={16} />
        </button>
      </div>
      <div className="crystal-options" id={listId} hidden={!expanded} role="group" aria-label={label}>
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
          'Choose based on this corpse and the next ' + count + '. Skips count.',
          '按当前和之后 ' + count + ' 具的收益选目标，跳过也算一次。',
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
          'Auto chooses the best guaranteed return per XP. Until the meter fills, another item can earn more. The earnings panel tells you which item to select now. Pin an item to compare only that item with saving XP.',
          '自动模式按每 XP 的保底净收益选择满进度目标。中途其他物品可能更划算，收益区会显示当前选择。指定目标后，只比较选择该物品与暂不选择。',
        )}
      </p>
      <h3>{g.objective === 'long' ? planFor + ' ' + s.planLength + unit : t('Next action', '本次收益')}</h3>
      <p>
        {g.objective === 'long'
          ? planNote +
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
      {page === 'frozen-corpses' && (
        <>
          <h3>{t('Corpses to consider', '可开启的尸体类型')}</h3>
          <p>
            {t(
              'A check lets the strategy consider opening that type. It may still recommend skipping if the key costs too much. All four types share one selection. Each skip contributes zero coins and zero XP to the average.',
              '勾选表示允许计算器考虑这种尸体，钥匙太贵时仍会建议跳过。四种尸体共用同一个物品选择，跳过的尸体按零金币、零新增 XP 计入平均值。',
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
          <h3>{t('Crystals you hold', '选择已持有的 Crystal')}</h3>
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

export function StrategySettings({ inline = false }: { inline?: boolean }) {
  const { g, s, data, t, change, show, close, item } = useUI()
  const title = t('Strategy settings', '策略设置')
  const target = t('Meter target', 'RNG Meter 目标')
  const objective = t('Optimize for', '优化目标')
  const { scope, unit, planFor, planNote } = useStrategyLabels()
  const manual = data?.events[0].manualTargets
  const options = [...(data?.plan.ranking ?? []).filter((r) => !manual?.[r.id])].sort(
    (a, b) => a.need - b.need || item(a.id).localeCompare(item(b.id)),
  )
  const value = manual?.[s.meterTarget] || options.some((r) => r.id === s.meterTarget) ? s.meterTarget : ''
  const controls = (
    <div className="strategy-fields">
      <div className="strategy-scope">
        <span title={scope}>
          <IconDeviceFloppy size={15} />
          <span>
            {t('Saved for ', '独立保存 · ')}
            <b>{scope}</b>
          </span>
        </span>
        <button type="button" className="inline-link" onClick={() => show('strategy-help')}>
          <IconHelpCircle size={16} />
          {t('Guide', '说明')}
        </button>
      </div>
      <TradeModes />
      <label className="strategy-row target-picker">
        <span>{target}</span>
        <Select
          label={target}
          value={value}
          disabled={!options.length || !data?.plan.goal}
          options={[
            ['', t('Auto · Best return', '自动 · 最高收益')],
            ...options.map((r) => [r.id, item(r.id)] as const),
            ...Object.keys(manual ?? {}).map((id) => [id, item(id) + t(' · unverified', ' · 待核实')] as const),
          ]}
          onChange={(meterTarget) => change({ meterTarget })}
        />
      </label>
      <label className="strategy-row">
        <span>{objective}</span>
        <Select
          label={objective}
          value={g.objective}
          options={[
            ['long', t('Long term', '长期收益')],
            ['next', t('Next action', '本次收益')],
          ]}
          onChange={(objective) => change({ objective })}
        />
      </label>
      {g.objective === 'long' ? (
        <div className="plan-for">
          <label className="strategy-row">
            <span>{planFor}</span>
            <Select
              label={planFor}
              options={[8, 32, 64, 128].map((v) => [v, v + unit])}
              value={s.planLength}
              onChange={(planLength) => change({ planLength })}
            />
          </label>
          <p className="setting-hint">{planNote}</p>
        </div>
      ) : (
        <p className="setting-hint">
          {t(
            'Counts this attempt’s coins only. Saved XP has no added value.',
            '只计算本次净金币，不折算后续 XP。',
          )}
        </p>
      )}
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
      <PoolSettings />
    </div>
  )
  const costs = (
    <button type="button" className="soft-btn costs-btn" onClick={() => show('costs')}>
      <Sprite id="ANVIL" size={16} />
      {t('Costs & rules', '成本与规则')}
    </button>
  )
  if (inline)
    return (
      <section className="strategy-panel panel frame" aria-label={title}>
        <header className="panel-header">
          <h2>
            <Sprite id="COMPASS" size={32} />
            {title}
          </h2>
          {costs}
        </header>
        {controls}
      </section>
    )
  return (
    <Dialog
      title={title}
      footer={
        <>
          {costs}
          <button type="button" className="action" onClick={close}>
            {t('Done', '完成')}
          </button>
        </>
      }
    >
      {controls}
    </Dialog>
  )
}
