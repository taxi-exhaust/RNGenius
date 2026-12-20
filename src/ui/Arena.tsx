import { encounterXP } from '../domain/strategy'
import { IconCheck, IconChevronRight, IconInfoCircle, IconMinus } from '@tabler/icons-react'
import { bossKeys, corpses, loot, roman, stakes, items } from '../domain/data'
import { levelCost } from '../domain/independent'
import { useUI, useResults } from './context'
import { Sprite, Money, Numeric, Loading } from './components'
import { art } from './paths'
import { routeNames, number } from './language'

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
              onClick={() => change({ tier, highest: Math.max(tier, s.highest), meterTarget: '' })}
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
              onClick={() => change({ stake: i, meterTarget: '' })}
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

function Corpses() {
  const { t, corpse, corpseAction, data, show, change } = useResults()
  return (
    <div className="corpses">
      {corpses.map((name, i) => {
        const d = data.plan.decisions[i]
        const e = data.events[i]
        const advice = corpseAction(e, d)
        return (
          <button
            type="button"
            key={name}
            className={'body-card kind-' + i + (d.open ? ' open' : '') + (e.disabled ? ' excluded' : '')}
            onClick={() => {
              change({ focus: i })
              show('profit')
            }}
            title={t('Profit breakdown', '收益明细') + ' · ' + corpse(i) + ' · +' + number(e.xp) + ' XP'}
            aria-label={corpse(i) + ' · ' + advice + ' · ' + t('Profit breakdown', '收益明细')}
          >
            <span className="name-tag">{corpse(i)}</span>
            <span className="model">
              <img
                className="corpse"
                src={art(name.toLowerCase())}
                alt=""
                draggable="false"
                fetchPriority="high"
              />
            </span>
            <strong className="profit">
              <Money n={d.cash} signed />
            </strong>
            <span className="open-btn">
              {d.open ? <IconCheck size={16} stroke={3} /> : <IconMinus size={16} stroke={3} />}
              <span className="crisp">{advice}</span>
            </span>
          </button>
        )
      })}
    </div>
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
  return (
    <button
      className="run-image"
      type="button"
      onClick={() => show('profit')}
      aria-label={t('View loot details', '查看掉落详情')}
    >
      <span className="name-tag">{center}</span>
      <img src={art(scene)} alt="" className={'feature ' + scene} />
    </button>
  )
}

function RunSummary() {
  const { data, page, t, show, s } = useResults()
  const frozen = page === 'frozen-corpses'
  const event = data.events[0]
  const top = event.details?.top
  const xp = frozen ? encounterXP(data.events, data.plan) : event.xp
  const cash = frozen ? data.plan.expected : data.plan.decisions[0].cash
  const unit = frozen
    ? t('Net / encounter', '每遇到一具的净收益')
    : page === 'slayer'
      ? t('Net profit / boss', '每个 Boss 净收益')
      : page === 'experimentation'
        ? t('Net / experiment', '每次实验净收益')
        : t('Net profit / run', '每次净收益')
  const note = frozen
    ? t('Skips count as zero', '跳过计为零')
    : event.rolls
      ? number(event.rolls) + t(' rolls', ' 次抽取')
      : page === 'catacombs' && top !== -1
        ? 'Quality ' + event.details?.quality
        : page === 'slayer'
          ? number(event.details!.find) + ' Magic Find'
          : ''
  return (
    <div className="run-stats">
      <div className="run-stat xp-stat">
        <span>
          <Sprite id="XP_ORB" size={16} />{' '}
          {frozen ? t('RNG XP / encounter', '每遇到一具的 RNG XP') : 'RNG Meter XP'}
        </span>
        <strong>+{number(xp)}</strong>
        {note && <small>{note}</small>}
        {page === 'experimentation' && (
          <small>
            {levelCost[s.stake]} XP {t('levels', '级')}
          </small>
        )}
      </div>
      <div className="run-stat run-summary">
        <span>
          <Sprite id="COINS" size={16} />
          {unit}
        </span>
        <strong className="profit">
          <Money n={cash} signed />
        </strong>
        <button className="open-btn" type="button" onClick={() => show(frozen ? 'encounters' : 'profit')}>
          {t('Breakdown', '收益明细')}
          <IconChevronRight size={16} />
        </button>
      </div>
    </div>
  )
}
const bossLocations = ['crypts', 'burrow', 'cave', 'end', 'oubliette', 'tomb']
export function Arena() {
  const { page, t, data, viewMarket, boss, route, show, previewXP, preview } = useUI()
  const frozen = page === 'frozen-corpses'
  const scene = frozen
    ? 'mine'
    : page === 'catacombs'
      ? 'dungeon'
      : page === 'crystal-nucleus'
        ? 'nucleus'
        : page === 'slayer'
          ? bossLocations[boss]
          : 'library'
  const missing =
    data?.ids.filter((id) => items[id]?.source !== 'manual' && data.prices.quote(id).missing) ?? []
  const unavailable = data?.events.some((e) => !e.disabled && !Number.isFinite(e.cost))
  return (
    <section className={'arena frame scene-' + scene} aria-label={t('Profit estimates', '收益估算')}>
      <div className="scene-back">
        <img className="landscape" src={art(scene)} alt="" fetchPriority="high" draggable="false" />
      </div>
      <header className="control-bar">
        <h1 className="pixel">
          <Sprite id={frozen ? 'LANTERN' : routeNames[page].icon} size={32} />
          {route(page)}
        </h1>
        {previewXP !== undefined && (
          <button type="button" className="preview-badge" onClick={() => preview()}>
            {t('Preview', '预览')} · {number(previewXP)} XP ×
          </button>
        )}
        {frozen && (
          <button
            className="soft-btn plan-shaft"
            type="button"
            onClick={() => show('shaft')}
            aria-label={t('Plan a mineshaft', 'Mineshaft 开启规划')}
          >
            <Sprite id="PICKAXE" size={16} />
            <span>{t('Plan a mineshaft', 'Mineshaft 开启规划')}</span>
            <span className="shaft-short">Mineshaft</span>
          </button>
        )}
      </header>
      {data ? (
        <div className={'activity' + (frozen ? ' with-corpses' : '')}>
          {frozen ? <Corpses /> : <Activity />}
          <RunSummary />
        </div>
      ) : (
        <Loading />
      )}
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
