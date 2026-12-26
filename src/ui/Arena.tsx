import { planEarnings } from '../domain/earnings'
import { ChoiceHeader, CurrentChoice } from './Recommendation'
import { encounterXP } from '../domain/strategy'
import {
  IconCheck,
  IconChevronRight,
  IconInfoCircle,
  IconMinus,
  IconTargetArrow,
  IconChartBar,
  IconTrendingUp,
  IconCoins,
  IconBolt,
} from '@tabler/icons-react'
import { bossKeys, corpses, loot, roman, stakes, items } from '../domain/data'
import { levelCost } from '../domain/independent'
import { useUI, useResults } from './context'
import { Sprite, Money, Numeric, Loading } from './components'
import { art } from './paths'
import { number } from './language'

function TypeOptions() {
  const { page, boss, floor, choose, s, t, bossName, stake, change } = useUI()
  const bossTier = loot.slayers[boss].tiers.length
  if (page === 'slayer')
    return (
      <>
        <div className="type-chips boss-choices" role="group" aria-label={t.arena.boss}>
          {bossKeys.map((key, i) => (
            <button
              type="button"
              className="type-chip"
              key={key}
              aria-pressed={boss === i}
              onClick={() => choose(i, floor)}
            >
              <img src={art(key)} alt="" />
              <span>{bossName(i)}</span>
            </button>
          ))}
        </div>
        <div className="tier-row" role="group" aria-label={t.arena.bossTier}>
          {[3, 4, 5].slice(0, bossTier - 2).map((tier) => (
            <button
              type="button"
              className="plain-btn"
              key={tier}
              onClick={() => change({ tier, highest: Math.max(tier, s.highest) })}
              aria-pressed={s.tier === tier}
            >
              {'Tier ' + roman[tier]}
            </button>
          ))}
        </div>
      </>
    )
  if (page === 'catacombs') {
    const mode = floor[0]
    return (
      <>
        <div className="tier-row" role="group" aria-label={t.arena.mode}>
          {(['F', 'M'] as const).map((key) => (
            <button
              className="plain-btn"
              key={key}
              type="button"
              aria-pressed={mode === key}
              onClick={() => choose(boss, key + floor.slice(1))}
            >
              <Sprite id={key === 'F' ? 'CATA' : 'WITHER'} size={32} />
              {key === 'F' ? 'F · Normal' : 'M · Master'}
            </button>
          ))}
        </div>
        <div className="floor-row" role="group" aria-label={t.arena.floor}>
          {Object.keys(loot.floors)
            .filter((key) => key[0] === mode)
            .map((key) => (
              <button
                className="plain-btn"
                key={key}
                type="button"
                aria-pressed={floor === key}
                onClick={() => choose(boss, key)}
              >
                {key}
              </button>
            ))}
        </div>
        <label className="quick-field">
          <Sprite id="QUILL" size={32} />
          <span>{t.arena.runScore}</span>
          <Numeric label={t.arena.runScore} value={s.score} max={320} onChange={(score) => change({ score })} />
        </label>
      </>
    )
  }
  if (page === 'experimentation')
    return (
      <>
        <div className="type-chips stake-choices" role="group" aria-label={t.arena.stakes}>
          {stakes.map((name, i) => (
            <button
              className="type-chip"
              type="button"
              key={name}
              aria-pressed={i === s.stake}
              onClick={() => change({ stake: i })}
            >
              <Sprite id="EXPERIMENTATION" size={32} />
              <span>{stake(i)}</span>
            </button>
          ))}
        </div>
        <div className="type-subtitle">
          <Sprite id="CLOCK" size={16} />
          {t.arena.reset} <span>Bits</span>
        </div>
        <div className="tier-row reset-row" role="group" aria-label={t.arena.reset}>
          {[0, 150, 300, 500].map((bits, i) => (
            <button
              key={i}
              className="plain-btn"
              type="button"
              aria-pressed={i === s.reset}
              aria-label={i ? i + ' · ' + bits + ' Bits' : t.arena.freeRun}
              onClick={() => change({ reset: i })}
            >
              {i ? bits : t.arena.free}
            </button>
          ))}
        </div>
      </>
    )
  return null
}
export function TypeSelection() {
  const { page, t } = useUI()
  if (page === 'frozen-corpses' || page === 'crystal-nucleus') return null
  const [icon, label] = {
    catacombs: ['CATA', t.arena.dungeonFloor],
    slayer: ['SLAYER', t.arena.boss],
    experimentation: ['TABLE', t.arena.superpairs],
  }[page]
  return (
    <section className="type-panel frame panel" aria-label={t.arena.typeSelection}>
      <header className="type-header">
        <h2>
          <Sprite id={icon} size={32} />
          {label}
        </h2>
      </header>
      <div className="type-options">
        <TypeOptions />
      </div>
    </section>
  )
}

export function Corpses() {
  const { t, corpse, corpseAction, data, show, change, g } = useUI()
  // Keep the panel in the transition while the worker calculates its contents.
  if (!data) return <section className="openings" aria-busy="true" />
  const long = g.objective === 'long'
  return (
    <section className="openings">
      <div className="opening-heading">
        <h2 className="pixel">
          {t.arena.openingProfit}
          {long && <span>{t.arena.includesXp}</span>}
        </h2>
        <button
          className="soft-btn plan-shaft"
          type="button"
          onClick={() => show('shaft')}
          aria-label={t.common.planMineshaft}
        >
          <Sprite id="PICKAXE" size={32} />
          <span>{t.common.planMineshaft}</span>
        </button>
      </div>
      <div className="corpses">
        {corpses.map((name, i) => {
          const d = data.plan.decisions[i]
          const e = data.events[i]
          const advice = corpseAction(e, d)
          const excluded = e.disabled || !e.weight
          return (
            <button
              type="button"
              key={name}
              className={'body-card frame kind-' + i + (d.open ? ' open' : '') + (excluded ? ' excluded' : '')}
              onClick={() => {
                change({ focus: i })
                show('profit')
              }}
              title={
                excluded
                  ? advice
                  : [
                      corpse(i),
                      t.arena.currentProfit(number(d.cash)),
                      ...(long ? [t.arena.progressValue(number(d.progressValue))] : []),
                      '+' + number(e.xp) + ' XP',
                    ].join(' · ')
              }
              aria-label={corpse(i) + ' · ' + advice + ' · ' + t.arena.breakdown}
            >
              <span className="corpse-heading">
                <span className="name-tag">{corpse(i)}</span>
                <span className="open-btn">
                  {d.open ? <IconCheck size={14} stroke={3} /> : <IconMinus size={14} stroke={2.5} />}
                  {advice}
                </span>
              </span>
              <span className="corpse-body">
                <img className="corpse" src={art(name.toLowerCase())} alt="" draggable="false" />
                <span>
                  <strong className="profit">
                    <Money n={excluded ? NaN : d.value} signed />
                  </strong>
                  {long && !excluded && (
                    <small className="body-cash">
                      {t.arena.now}
                      <Money n={d.cash} signed color={false} />
                    </small>
                  )}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function FrozenLoot() {
  const { data, t, change, show } = useResults()
  const { open, eligible } = data.plan.phase
  const choices = open & eligible || open
  // Prefer a corpse that can fulfil the current target. When no opening
  // is worthwhile the shortcut links to the overall comparison.
  const index = corpses.findIndex((_, i) => choices & (1 << i))
  const model = corpses[Math.max(0, index)].toLowerCase()
  return (
    <button
      type="button"
      className="run-image frozen-display"
      aria-label={index < 0 ? t.arena.compareCorpses : t.arena.lootDetails + ' · ' + corpses[index]}
      onClick={() => {
        if (index < 0) show('encounters')
        else {
          change({ focus: index })
          show('profit')
        }
      }}
    >
      <img className="feature" key={model} src={art(model)} alt="" draggable="false" />
      <span className="activity-caption">
        {index < 0 ? t.arena.compareCorpses : t.arena.loot + ' · ' + corpses[index]}
      </span>
    </button>
  )
}

function Activity() {
  const { data, page, boss, t, chest, show, bossName, stake, s, floor } = useResults()
  const event = data.events[0]
  const top = event.details?.top
  const scene =
    page === 'catacombs'
      ? top === -1
        ? 'mort'
        : event.name.toLowerCase()
      : page === 'slayer'
        ? bossKeys[boss]
        : page === 'experimentation'
          ? 'table'
          : 'fragment'
  const center =
    page === 'crystal-nucleus'
      ? 'Nucleus Bundle'
      : page === 'catacombs' && top !== undefined
        ? top < 0
          ? t.arena.noChest
          : floor + ' · ' + chest(top)
        : page === 'slayer'
          ? bossName(boss)
          : stake(s.stake)
  const note = event.rolls
    ? number(event.rolls) + t.arena.rolls
    : page === 'catacombs' && top !== -1
      ? t.common.quality + ' ' + event.details?.quality
      : page === 'slayer'
        ? number(event.details!.find) + ' Magic Find'
        : page === 'experimentation'
          ? levelCost[s.stake] + ' XP ' + t.arena.levels
          : ''
  return (
    <button className="run-image" type="button" onClick={() => show('profit')} aria-label={t.arena.lootDetails}>
      <img className="feature" key={scene} src={art(scene)} alt="" draggable="false" />
      <span className="activity-caption">
        <span className="name-tag">{center}</span>
        {note && <span className="activity-note">{note}</span>}
      </span>
    </button>
  )
}

export function RunSummary() {
  const { data, page, t, show, g } = useResults()
  const long = g.objective === 'long'
  const frozen = page === 'frozen-corpses'
  const xp = frozen ? encounterXP(data.events, data.plan) : data.events[0].xp
  const result = planEarnings(data.events, data.plan)
  const unit = frozen
    ? t.arena.perEncounter
    : page === 'slayer'
      ? t.arena.perBoss
      : page === 'experimentation'
        ? t.arena.perExperiment
        : page === 'crystal-nucleus'
          ? t.arena.perNucleusRun
          : t.arena.perDungeonRun
  const breakdown = t.common.breakdown
  const available = Number.isFinite(result.cash)
  return (
    <div className="run-stats">
      <div className={'run-summary' + (!available ? ' unavailable' : result.total < 0 ? ' loss' : '')}>
        <button
          className="open-btn"
          type="button"
          aria-label={breakdown}
          title={breakdown + ' · ' + unit}
          onClick={() => show(frozen ? 'encounters' : 'profit')}
        >
          <span>
            <IconChartBar size={16} />
            <span className="summary-title">{long ? t.common.profitWithXp : t.common.netProfit}</span>
          </span>
          <strong className="profit">
            <Money n={result.total} signed />
            <IconChevronRight size={18} />
          </strong>
          <small>
            {unit}
            {frozen && t.arena.includesSkips}
          </small>
        </button>
      </div>
      <div className="run-stat net-stat" title={long ? t.arena.netNowHint : t.arena.baseNetHint}>
        <span>
          <IconCoins size={16} />
          {long ? t.common.netNow : t.common.baseNet}
        </span>
        <Money n={long ? result.cash : result.base} signed />
        {long && result.target !== 0 && available && (
          <small className="bonus-stat">
            {t.arena.includesBonusPrefix}
            <Money n={result.target} signed color={false} />
            {t.arena.includesBonusSuffix}
          </small>
        )}
      </div>
      {long ? (
        <div className="run-stat progress-stat" title={t.arena.xpChangeHint}>
          <span>
            <IconTrendingUp size={16} />
            {t.common.xpChange}
          </span>
          <Money n={available ? result.progress : NaN} signed />
        </div>
      ) : (
        <div className="run-stat bonus-stat">
          <span>
            <IconTargetArrow size={16} />
            {t.common.targetBonus}
          </span>
          <Money n={available ? result.target : NaN} signed />
        </div>
      )}
      <div className="run-stat xp-stat">
        <span>
          <IconBolt size={16} />
          {t.arena.gainedXp}
        </span>
        <strong>+{number(xp)}</strong>
      </div>
    </div>
  )
}

export function Arena({ showSummary }: { showSummary: boolean }) {
  const { page, t, data, viewMarket, show, calculating } = useUI()
  const frozen = page === 'frozen-corpses'
  const missing =
    data?.ids.filter((id) => items[id]?.source !== 'manual' && data.prices.quote(id).missing) ?? []
  const unavailable = data?.events.some((e) => !e.disabled && !Number.isFinite(e.cost))
  return (
    <section className="arena" aria-busy={calculating} aria-label={t.arena.recommendation}>
      <div className="outlook" id="recommendation" tabIndex={-1}>
        <div className="advice">
          <div className="briefing">
            <ChoiceHeader />
            {data ? (
              <>
                <CurrentChoice />
                <button type="button" className="explain" onClick={() => show('why')}>
                  <IconInfoCircle size={16} />
                  {t.common.why}
                  <IconChevronRight size={15} />
                </button>
              </>
            ) : (
              <Loading />
            )}
          </div>
          {data && (frozen ? <FrozenLoot /> : <Activity />)}
        </div>
        {showSummary && (data ? <RunSummary /> : <div className="run-stats" aria-hidden="true" />)}
      </div>
      {(unavailable || missing.length > 0) && (
        <button type="button" className="notice" onClick={() => viewMarket('unpriced')}>
          <IconInfoCircle size={16} />
          {unavailable ? t.arena.missingCost : t.arena.unpriced + ' · ' + missing.length}
          <IconChevronRight size={16} />
        </button>
      )}
    </section>
  )
}
