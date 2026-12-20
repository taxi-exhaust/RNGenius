import { useUI } from './context'
import { Select, Dialog, Sprite } from './components'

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
