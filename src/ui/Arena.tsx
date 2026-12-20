import { IconCheck, IconChevronRight, IconInfoCircle, IconMinus } from '@tabler/icons-react'
import { bossKeys, corpses, loot, roman, stakes, items } from '../domain/data'
import { levelCost } from '../domain/independent'
import { frozenKeys, nucleusCrystals } from '../domain/pools'
import { useUI, useResults } from './context'
import { Sprite, Money, Numeric, Loading } from './components'
import { art } from './paths'
import { routeNames, number } from './language'

function TypeOptions() {
  const { page, boss, floor, choose, s, t, bossName, stake, change, item } = useUI()
  const bossTier = loot.slayers[boss].tiers.length
  if (page === 'frozen-corpses')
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
  const methods = [
    ['cheapest', 'COINS', t('Lowest cost', '最低成本')],
    ['parts', 'CONTROL_SWITCH', t('Robot parts', 'Automaton 零件')],
    ['apparatus', 'PRECURSOR_APPARATUS', 'Precursor Apparatus'],
    ['free', 'SAPPHIRE', t('Already owned', '已持有')],
  ] as const
  return (
    <>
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
      <div className="type-subtitle">{t('Owned crystals', '已持有的 Crystal')}</div>
      <div className="tier-row owned" role="group" aria-label={t('Owned crystals', '已持有的 Crystal')}>
        {nucleusCrystals.map((id) => {
          const locked = s.locks.includes(id)
          return (
            <button
              type="button"
              className="plain-btn"
              key={id}
              aria-pressed={locked}
              title={t('Owned crystals are removed from the loot pool.', '已持有的 Crystal 会从掉落池移除。')}
              onClick={() => change({ locks: locked ? s.locks.filter((k) => k !== id) : [...s.locks, id] })}
            >
              <Sprite id={id} size={32} />
              {item(id).split(' ')[0]}
              <span className="check-box">{locked && <IconCheck size={14} stroke={3} />}</span>
            </button>
          )
        })}
      </div>
    </>
  )
}
export function TypeSelection() {
  const { page, t, show } = useUI()
  const [icon, label] = {
    'frozen-corpses': ['CHEST', t('Corpse types', '尸体类型')],
    'crystal-nucleus': ['SAPPHIRE', 'Sapphire Crystal'],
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
        <div className="mobile-settings">
          <button type="button" className="soft-btn open-strategy" onClick={() => show('strategy')}>
            <Sprite id="COMPASS" size={16} />
            {t('Strategy settings', '策略设置')}
          </button>
          <button type="button" className="soft-btn open-mods" onClick={() => show('modifiers')}>
            <Sprite id="STAR" size={16} />
            {t('Modifiers', '加成设置')}
          </button>
        </div>
      </header>
      <div className="type-options">
        <TypeOptions />
      </div>
    </section>
  )
}

function Corpses() {
  const { t, corpse, data, show, change } = useUI()
  return (
    <div className="corpses">
      {corpses.map((name, i) => {
        const d = data?.plan.decisions[i]
        const e = data?.events[i]
        const available = !!d && Number.isFinite(d.cash)
        const advice = !d
          ? '…'
          : e?.disabled
            ? t('Excluded', '已排除')
            : e?.weight === 0
              ? t('No spawn', '不出现')
              : !available
                ? t('Set price', '设置价格')
                : d.open
                  ? t('Open', '开启')
                  : t('Skip', '跳过')
        return (
          <button
            type="button"
            key={name}
            className={'body-card kind-' + i + (d?.open ? ' open' : '') + (e?.disabled ? ' excluded' : '')}
            onClick={() => {
              change({ focus: i })
              show('profit')
            }}
            title={
              t('Profit breakdown', '收益明细') + ' · ' + corpse(i) + (e ? ' · +' + number(e.xp) + ' XP' : '')
            }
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
            <strong className="profit">{d ? <Money n={d.cash} signed /> : '…'}</strong>
            <span className="open-btn">
              {d?.open ? <IconCheck size={16} stroke={3} /> : <IconMinus size={16} stroke={3} />}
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
  const note = event.rolls
    ? number(event.rolls) + t(' rolls', ' 次抽取')
    : page === 'catacombs' && top !== -1
      ? 'Quality ' + event.details?.quality
      : page === 'slayer'
        ? number(event.details!.find) + ' Magic Find'
        : ''
  const { cash } = data.plan.decisions[0]
  const unit =
    page === 'slayer'
      ? t('Net profit / boss', '单个 Boss 净收益')
      : page === 'experimentation'
        ? t('Net profit / experiment', '每次净收益')
        : t('Net profit / run', '每次净收益')
  return (
    <div className="activity">
      <div className="run-stat xp-stat">
        <span>{t('Meter XP', 'RNG Meter XP')}</span>
        <strong>+{number(event.xp)}</strong>
        <span>{note}</span>
        {page === 'experimentation' && (
          <span>
            {levelCost[s.stake]} XP {t('levels', '级')}
          </span>
        )}
      </div>
      <button
        className="run-image"
        type="button"
        onClick={() => show('profit')}
        aria-label={t('View loot details', '查看掉落详情')}
      >
        <span className="name-tag">{center}</span>
        <img src={art(scene)} alt="" className={'feature ' + scene} />
      </button>
      <div className="run-stat run-summary">
        <span>{unit}</span>
        <strong className="profit">
          <Money n={cash} signed />
        </strong>
        <button className="open-btn" type="button" onClick={() => show('profit')}>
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
      {frozen ? <Corpses /> : data ? <Activity /> : <Loading />}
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
