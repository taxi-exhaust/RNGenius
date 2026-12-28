import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconCheck,
  IconHelpCircle,
  IconDeviceFloppy,
  IconTag,
} from '@tabler/icons-react'
import { type Mode } from '../domain/settings'
import { amount, number } from './language'
import { corpses, roman } from '../domain/data'
import { frozenKeys } from '../domain/pools'
import { useUI } from './context'
import { Select, Dialog, External, Sprite, Segments } from './components'
import { Num, Switch } from './SettingsControls'

function TradeModes() {
  const { t, g, change } = useUI()
  const options: [Mode, string][] = [
    ['instant', t.common.instant],
    ['orders', t.common.order],
  ]
  return (
    <div className="trade-modes">
      <div className="strategy-row">
        <span>
          <IconTag aria-hidden="true" size={16} stroke={2.5} />
          {t.strategy.itemPrices}
        </span>
        <Segments
          label={t.strategy.itemPrices}
          value={g.priceMode}
          options={[
            ['recent', t.strategy.recent],
            ['live', t.strategy.live],
          ]}
          onChange={(priceMode) => change({ priceMode })}
        />
      </div>
      {g.priceMode === 'recent' && (
        <External url="https://sky.coflnet.com/data">{t.strategy.recentSource}</External>
      )}
      {(['buyMode', 'sellMode'] as const).map((key) => {
        const buy = key === 'buyMode'
        const Arrow = buy ? IconArrowDownLeft : IconArrowUpRight
        return (
          <div className="strategy-row trade-side" key={key}>
            <span>
              <Arrow aria-hidden="true" size={16} stroke={2.5} />
              {buy ? t.common.buy : t.common.sell}
            </span>
            <Segments
              label={buy ? t.strategy.buyMode : t.strategy.sellMode}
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
    <div className="type-chips" role="group" aria-label={t.strategy.eligibleTypes}>
      {corpses.map((name, i) => {
        const bit = 1 << i,
          included = !(s.excluded & bit),
          next = s.excluded ^ bit
        return (
          <button
            type="button"
            className={'type-chip type-' + i}
            key={name}
            aria-label={t.strategy.include(name)}
            aria-pressed={included}
            disabled={next === 15}
            title={next === 15 ? t.strategy.keepOne : t.strategy.includeHint}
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
  const label = t.strategy.sapphireSource
  const parts = t.strategy.parts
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
            ['cheapest', t.common.lowestCost],
            ['parts', parts],
            ['apparatus', 'Precursor Apparatus'],
          ]}
          onChange={(sapphire) => change({ sapphire })}
        />
      </label>
      {cost !== undefined && (
        <p className="setting-hint">
          <Sprite id={prices?.usesParts ? 'CONTROL_SWITCH' : 'PRECURSOR_APPARATUS'} size={16} />
          {method} · {Number.isFinite(cost) ? amount(cost) + t.strategy.perRun : t.strategy.enterPrice}
        </p>
      )}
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
          <div className="pool-title">{t.strategy.corpses}</div>
          <CorpseTypes />
          <Switch k="sharedTarget" label={t.strategy.sharedTarget} />
          <p className="setting-hint">{t.strategy.sharedHint}</p>
        </>
      ) : (
        <SapphireMethod />
      )}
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
      ? t.strategy.corpseCount
      : page === 'slayer'
        ? t.strategy.bossCount
        : page === 'experimentation'
          ? t.strategy.experimentCount
          : page === 'crystal-nucleus'
            ? t.strategy.nucleusRuns
            : t.strategy.dungeonRuns
  const planFor = t.strategy.planFor
  const count = s.planLength - 1
  const planNote =
    page === 'frozen-corpses'
      ? t.strategy.shaftPlan
      : !s.planLength
        ? t.strategy.repeatedPlan
        : page === 'slayer'
          ? t.strategy.bossPlan(count)
          : page === 'experimentation'
            ? t.strategy.experimentPlan(count)
            : t.strategy.runPlan(count)
  return { scope, unit, planFor, planNote }
}

export function StrategyHelp() {
  const { t, page, s, g } = useUI()
  const { scope, unit, planFor, planNote } = useStrategyLabels()
  return (
    <Dialog title={t.strategy.guideTitle}>
      <h3>{scope}</h3>
      <p>{t.strategy.profileHint}</p>
      {(page === 'slayer' || page === 'experimentation') && (
        <p className="note">{page === 'slayer' ? t.strategy.tiersHint : t.strategy.stakesHint}</p>
      )}
      <h3>{t.common.advancedStrategy}</h3>
      <p>
        {t.strategy.advancedHint}
        {page === 'slayer' && t.strategy.questCosts}
      </p>
      <h3>{t.strategy.itemPrices}</h3>
      <p>{t.strategy.priceHint}</p>
      <h3>{t.strategy.trades}</h3>
      <p>{t.strategy.tradesHint}</p>
      <h3>{t.common.meterTarget}</h3>
      <p>{t.strategy.targetHint}</p>
      <h3>
        {g.objective === 'long'
          ? page === 'frozen-corpses'
            ? t.strategy.longShaft
            : !s.planLength
              ? t.strategy.repeated
              : planFor + ' ' + s.planLength + unit
          : t.strategy.nextAction}
      </h3>
      <p>
        {g.objective === 'long'
          ? page === 'frozen-corpses' || !s.planLength
            ? planNote
            : planNote + ' ' + t.strategy.horizonHint
          : t.strategy.nextHint}
      </p>
      {page === 'experimentation' && <p>{t.strategy.anankeHint}</p>}
      <h3>{t.strategy.discardShort}</h3>
      <p>{t.strategy.discardExample}</p>
      <p>{t.strategy.chartHint}</p>
      {page === 'frozen-corpses' && (
        <>
          <h3>{t.strategy.corpses}</h3>
          <p>{t.strategy.corpseHint}</p>
        </>
      )}
      {page === 'crystal-nucleus' && (
        <>
          <h3>{t.strategy.sapphireSource}</h3>
          <p>{t.strategy.sapphireHint}</p>
        </>
      )}
      {(page === 'frozen-corpses' || page === 'crystal-nucleus') && (
        <>
          <h3>{t.common.heldCrystals}</h3>
          <p>{t.strategy.crystalsHint}</p>
        </>
      )}
    </Dialog>
  )
}

export function StrategySettings() {
  const { page, g, s, data, t, change, show, item } = useUI()
  const target = t.common.meterTarget
  const objective = t.strategy.objective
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
            {t.strategy.savedFor}
            <b>{scope}</b>
          </span>
        </span>
        <button type="button" className="inline-link settings-help" onClick={() => show('strategy-help')}>
          <IconHelpCircle size={16} /> {t.strategy.guide}
        </button>
      </div>
      <label className="strategy-row target-picker">
        <span>{target}</span>
        <Select
          label={target}
          value={value}
          disabled={!options.length || !data?.plan.goal}
          options={[
            ['', t.strategy.auto],
            ...options.map((r) => [r.id, item(r.id)] as const),
            ...Object.keys(manual ?? {}).map((id) => [id, item(id) + t.strategy.unverified] as const),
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
            ['long', t.strategy.longTerm],
            ['next', t.strategy.nextAction],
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
                options={[...[8, 32, 64, 128].map((v) => [v, v + unit] as const), [0, t.strategy.repeated]]}
                value={s.planLength}
                onChange={(planLength) => change({ planLength })}
              />
            </label>
            <p className="setting-hint">{planNote}</p>
          </div>
        )
      ) : (
        <p className="setting-hint">{t.strategy.cashOnly}</p>
      )}
      <div className="discard-setting">
        <Num k="discardPercent" label={t.strategy.discardShort} max={100} digits={2} unit="%" />
        <p className="setting-hint">
          {s.discardPercent && minimumXP ? t.strategy.mergeBelow(minimumXP) : t.strategy.allSwitches}
        </p>
      </div>
      {value && <p className="note">{manual?.[value] ? t.strategy.simulation : t.strategy.pinned}</p>}
      {s.meterTarget && !value && data && (
        <button type="button" className="inline-link" onClick={() => change({ meterTarget: '' })}>
          {t.strategy.unpin}
        </button>
      )}
      <TradeModes />
      {page === 'experimentation' && g.objective === 'long' && (
        <div className="pool-settings">
          <Switch k="allowAnankeLoss" label={t.strategy.allowPayback} />
          <p className="setting-hint">
            {s.allowAnankeLoss ? t.strategy.paybackHint : t.strategy.immediateHint}
          </p>
        </div>
      )}
      {page === 'catacombs' && (
        <div className="pool-settings">
          <Switch k="secondChest" label="Dungeon Chest Key" />
          <p className="setting-hint">{t.strategy.secondChestHint}</p>
        </div>
      )}
      <PoolSettings />
      <button type="button" className="soft-btn costs-btn" onClick={() => show('costs')}>
        <Sprite id="ANVIL" size={16} />
        {t.common.advancedStrategy}
      </button>
    </div>
  )
}
