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
        <div className="type-chips boss-choices" role="group" aria-label="Slayer Boss">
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
        <div className="tier-row" role="group" aria-label="Boss Tier">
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
        <div className="tier-row" role="group" aria-label={t('Dungeon mode', 'Catacombs 模式')}>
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
        <div className="floor-row" role="group" aria-label={t('Floor', '楼层')}>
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
          <span>{t('Run score', '本轮评分')}</span>
          <Numeric
            label={t('Run score', '本轮评分')}
            value={s.score}
            max={320}
            onChange={(score) => change({ score })}
          />
        </label>
      </>
    )
  }
  if (page === 'experimentation')
    return (
      <>
        <div className="type-chips stake-choices" role="group" aria-label={t('Stakes', '实验档位')}>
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
          {t('Daily reset', '当日重置')} <span>Bits</span>
        </div>
        <div className="tier-row reset-row" role="group" aria-label={t('Daily reset', '当日重置')}>
          {[0, 150, 300, 500].map((bits, i) => (
            <button
              key={i}
              className="plain-btn"
              type="button"
              aria-pressed={i === s.reset}
              aria-label={i ? i + ' · ' + bits + ' Bits' : t('Free run', '首次免费')}
              onClick={() => change({ reset: i })}
            >
              {i ? bits : t('Free', '免费')}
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
    catacombs: ['CATA', t('Dungeon floor', 'Catacombs 楼层')],
    slayer: ['SLAYER', t('Slayer boss', 'Slayer Boss')],
    experimentation: ['TABLE', t('Superpairs stakes', 'Superpairs 档位')],
  }[page]
  return (
    <section className="type-panel frame panel" aria-label={t('Type selection', '类型选择')}>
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
          {t('Profit if opened', '开启收益')}
          {long && <span>{t('Incl. XP value', '含 XP 价值')}</span>}
        </h2>
        <button
          className="soft-btn plan-shaft"
          type="button"
          onClick={() => show('shaft')}
          aria-label={t('Plan a single Mineshaft', '单次 Mineshaft 开启规划')}
        >
          <Sprite id="PICKAXE" size={32} />
          <span>{t('Plan a single Mineshaft', '单次 Mineshaft 开启规划')}</span>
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
                      t('Net now ', '本次净收益 ') + number(d.cash),
                      ...(long ? [t('XP value change ', 'XP 价值变化 ') + number(d.progressValue)] : []),
                      '+' + number(e.xp) + ' XP',
                    ].join(' · ')
              }
              aria-label={corpse(i) + ' · ' + advice + ' · ' + t('Profit breakdown', '收益明细')}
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
                      {t('Now ', '本次 ')}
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
      aria-label={
        index < 0
          ? t('Compare corpses', '对比尸体收益')
          : t('View loot details', '查看掉落详情') + ' · ' + corpses[index]
      }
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
        {index < 0 ? t('Compare corpses', '对比尸体收益') : t('Loot', '掉落') + ' · ' + corpses[index]}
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
          ? t('No chest', '无宝箱')
          : floor + ' · ' + chest(top)
        : page === 'slayer'
          ? bossName(boss)
          : stake(s.stake)
  const note = event.rolls
    ? number(event.rolls) + t(' rolls', ' 次抽取')
    : page === 'catacombs' && top !== -1
      ? 'Quality ' + event.details?.quality
      : page === 'slayer'
        ? number(event.details!.find) + ' Magic Find'
        : page === 'experimentation'
          ? levelCost[s.stake] + ' XP ' + t('levels', '级')
          : ''
  return (
    <button
      className="run-image"
      type="button"
      onClick={() => show('profit')}
      aria-label={t('View loot details', '查看掉落详情')}
    >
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
    ? t('per encounter', '每遇一具')
    : page === 'slayer'
      ? t('per boss', '每个 Boss')
      : page === 'experimentation'
        ? t('per experiment', '每次实验')
        : t('per run', page === 'crystal-nucleus' ? '每次循环' : '每次通关')
  const breakdown = t('Breakdown', '收益明细')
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
            <span className="summary-title">
              {long ? t('Profit incl. XP', '含 XP 收益') : t('Net profit', '本次净收益')}
            </span>
          </span>
          <strong className="profit">
            <Money n={result.total} signed />
            <IconChevronRight size={18} />
          </strong>
          <small>
            {unit}
            {frozen && t(' incl. skips', '，含跳过')}
          </small>
        </button>
      </div>
      <div
        className="run-stat net-stat"
        title={
          long
            ? t('After costs, including the target bonus.', '扣除成本，已包含目标增益。')
            : t('Net without selecting a target.', '不选择目标时的净金币。')
        }
      >
        <span>
          <IconCoins size={16} />
          {long ? t('Net now', '本次净收益') : t('Base net', '基础净收益')}
        </span>
        <Money n={long ? result.cash : result.base} signed />
        {long && result.target !== 0 && available && (
          <small className="bonus-stat">
            {t('incl. ', '含 ')}
            <Money n={result.target} signed color={false} />
            {t(' bonus', ' 增益')}
          </small>
        )}
      </div>
      {long ? (
        <div
          className="run-stat progress-stat"
          title={t(
            'Change in future earnings from gaining or spending XP.',
            '新增或消耗 XP 对后续收益的影响。',
          )}
        >
          <span>
            <IconTrendingUp size={16} />
            {t('XP value change', 'XP 价值变化')}
          </span>
          <Money n={available ? result.progress : NaN} signed />
        </div>
      ) : (
        <div className="run-stat bonus-stat">
          <span>
            <IconTargetArrow size={16} />
            {t('Target bonus', '目标增益')}
          </span>
          <Money n={available ? result.target : NaN} signed />
        </div>
      )}
      <div className="run-stat xp-stat">
        <span>
          <IconBolt size={16} />
          {t('RNG XP gained', '新增 RNG XP')}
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
    <section className="arena" aria-busy={calculating} aria-label={t('Recommendation', '策略建议')}>
      <div className="outlook" id="recommendation" tabIndex={-1}>
        <div className="advice">
          <div className="briefing">
            <ChoiceHeader />
            {data ? (
              <>
                <CurrentChoice />
                <button type="button" className="explain" onClick={() => show('why')}>
                  <IconInfoCircle size={16} />
                  {t('Why this plan?', '推荐依据')}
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
          {unavailable
            ? t('Missing cost · enter a buy price', '成本报价缺失 · 输入买入价')
            : t('Unpriced drops counted at zero', '未报价掉落按零价计算') + ' · ' + missing.length}
          <IconChevronRight size={16} />
        </button>
      )}
    </section>
  )
}
