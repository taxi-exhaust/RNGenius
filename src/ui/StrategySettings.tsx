import { IconArrowDownLeft, IconArrowUpRight, IconCheck, IconLock, IconLockOpen } from '@tabler/icons-react'
import { type Mode } from '../domain/settings'
import { corpses } from '../domain/data'
import { frozenKeys, frozenCrystals, nucleusCrystals } from '../domain/pools'
import { useUI } from './context'
import { Select, Dialog, Sprite, Segments } from './components'

function TradeModes() {
  const { t, g, global } = useUI()
  const options: [Mode, string][] = [
    ['instant', t('Instant', '即时')],
    ['orders', t('Order', '挂单')],
  ]
  return (
    <div className="trade-modes">
      <div className="trade-side">
        <span>
          <IconArrowDownLeft />
          {t('Buy', '买入')}
        </span>
        <Segments
          label={t('Buy mode', '买入模式')}
          value={g.buyMode}
          options={options}
          onChange={(buyMode) => global({ buyMode })}
        />
      </div>
      <div className="trade-side">
        <span>
          <IconArrowUpRight />
          {t('Sell', '卖出')}
        </span>
        <Segments
          label={t('Sell mode', '卖出模式')}
          value={g.sellMode}
          options={options}
          onChange={(sellMode) => global({ sellMode })}
        />
      </div>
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
  const { s, t, change } = useUI()
  const methods = [
    ['cheapest', 'COINS', t('Lowest cost', '最低成本')],
    ['parts', 'CONTROL_SWITCH', t('Robot parts', 'Automaton 零件')],
    ['apparatus', 'PRECURSOR_APPARATUS', 'Precursor Apparatus'],
  ] as const
  return (
    <div className="type-chips sapphire-choices" role="group" aria-label="Sapphire Crystal">
      {methods.map(([key, icon, title]) => (
        <button
          key={key}
          type="button"
          className="type-chip"
          aria-pressed={s.sapphire === key}
          onClick={() => change({ sapphire: key })}
        >
          <Sprite id={icon} size={32} />
          <span>{title}</span>
        </button>
      ))}
    </div>
  )
}

function PoolSettings() {
  const { page, s, t, item, change } = useUI()
  if (page !== 'frozen-corpses' && page !== 'crystal-nucleus') return null
  const frozen = page === 'frozen-corpses'
  const ids = frozen ? frozenCrystals : nucleusCrystals
  const locks = t('Crystal locking', '锁定 Crystal')
  const description = t(
    'Lock Crystals you have to remove them from drops.',
    '锁定已有的 Crystal 后，它们不会再次掉落。',
  )
  return (
    <div className="pool-settings">
      <div className="pool-title">{frozen ? t('Corpse types', '可开启的尸体类型') : 'Sapphire Crystal'}</div>
      {frozen ? <CorpseTypes /> : <SapphireMethod />}
      <div className="crystal-locks" role="group" aria-label={locks}>
        <div className="pool-title">
          {locks}
          <span>
            {ids.filter((id) => s.locks.includes(id)).length} / {ids.length}
          </span>
        </div>
        <div className="crystal-options">
          {ids.map((id) => {
            const locked = s.locks.includes(id)
            const label = item(id)
            return (
              <button
                type="button"
                className="crystal-chip"
                key={id}
                role="switch"
                aria-checked={locked}
                aria-label={label}
                title={label + ' · ' + description}
                onClick={() => change({ locks: locked ? s.locks.filter((k) => k !== id) : [...s.locks, id] })}
              >
                <span>
                  <Sprite id={id} size={32} />
                  {locked ? <IconLock /> : <IconLockOpen />}
                </span>
                {label.split(' ')[0]}
              </button>
            )
          })}
        </div>
        <p className="lock-hint">{description}</p>
      </div>
    </div>
  )
}

export function StrategySettings({ inline = false }: { inline?: boolean }) {
  const { g, s, data, t, global, change, show, close, item } = useUI()
  const title = t('Strategy settings', '策略设置')
  const target = t('Meter target', 'RNG Meter 目标')
  const objective = t('Optimize for', '优化目标')
  const horizon = t('Planning horizon', '规划长度')
  const options = [...(data?.plan.ranking ?? [])].sort(
    (a, b) => a.need - b.need || item(a.id).localeCompare(item(b.id)),
  )
  const value = options.some((r) => r.id === s.meterTarget) ? s.meterTarget : ''
  const controls = (
    <div className="strategy-fields">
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
          onChange={(objective) => global({ objective })}
        />
      </label>
      {g.objective === 'long' && (
        <label className="strategy-row">
          <span>{horizon}</span>
          <Select
            label={horizon}
            options={[8, 32, 64, 128].map((v) => [v, v + t(' attempts', ' 次机会')])}
            value={s.planLength}
            onChange={(planLength) => change({ planLength })}
          />
        </label>
      )}
      {value && (
        <p className="note">
          {t('Pinned · only this item and saving XP are compared.', '已锁定 · 仅比较此物品与保留 XP。')}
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
