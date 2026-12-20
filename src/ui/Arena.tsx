import { IconCheck, IconChevronRight, IconInfoCircle, IconMinus } from '@tabler/icons-react'
import { bossKeys, corpses, loot, roman, stakes, items } from '../domain/data'
import { levelCost } from '../domain/independent'
import { frozenKeys, nucleusCrystals } from '../domain/pools'
import { useUI, useResults } from './context'
import { Sprite, Money, Numeric, Select, Loading } from './components'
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
            included = !(s.excluded & bit)
          const next = s.excluded ^ bit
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
        <Select
          value={boss}
          label={t('Slayer boss', 'Slayer Boss')}
          options={bossKeys.map((_, i) => [i, bossName(i)])}
          onChange={(b) => choose(b, floor)}
        />
        <div className="tier-row" role="group" aria-label={t('Boss tier', 'Boss Tier')}>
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
  if (page === 'catacombs')
    return (
      <>
        <Select
          value={floor}
          label={t('Floor', '楼层')}
          options={Object.keys(loot.floors).map((key) => [
            key,
            key + ' · ' + (key.startsWith('M') ? 'Master' : 'Normal'),
          ])}
          onChange={(v) => choose(boss, v)}
        />
        <label className="quick-field">
          <Sprite id="QUILL" size={32} />
          <span>{t('Run score', '本轮评分')}</span>
          <Numeric
            value={s.score}
            label={t('Run score', '本轮评分')}
            onChange={(score) => change({ score })}
            max={320}
          />
        </label>
      </>
    )
  if (page === 'experimentation')
    return (
      <>
        <Select
          value={s.stake}
          options={stakes.map((_, i) => [i, stake(i)])}
          label={t('Stakes', '实验档位')}
          onChange={(stake) => change({ stake, meterTarget: '' })}
        />
        <div className="quick-field">
          <Sprite id="CLOCK" size={32} />
          <span>{t('Daily reset', '当日重置')}</span>
          <Select
            label={t('Daily reset', '当日重置')}
            value={s.reset}
            options={[
              [0, t('Free run', '首次免费')],
              [1, '1 · 150 Bits'],
              [2, '2 · 300 Bits'],
              [3, '3 · 500 Bits'],
            ]}
            onChange={(reset) => change({ reset })}
          />
        </div>
      </>
    )
  return (
    <>
      <Select
        value={s.sapphire}
        label="Sapphire Crystal"
        options={[
          ['cheapest', t('Lowest cost', '最低成本')],
          ['parts', t('Robot parts', 'Automaton 零件')],
          ['apparatus', 'Precursor Apparatus'],
          ['free', t('Already owned', '已持有')],
        ]}
        onChange={(sapphire) => change({ sapphire })}
      />
      <div className="tier-row owned" role="group" aria-label={t('Owned crystals', '已持有的 Crystal')}>
        <span className="owned-label">{t('Owned', '已持有')}</span>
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
              <Sprite id={id} size={16} />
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
      <h2>
        <Sprite id={icon} size={32} />
        {label}
      </h2>
      <div className="type-options">
        <TypeOptions />
      </div>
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
                className="corpse standard"
                src={art(name.toLowerCase())}
                alt=""
                draggable="false"
                fetchPriority="high"
              />
              <img className="corpse compact" src={art(name.toLowerCase() + '-64')} alt="" draggable="false" />
            </span>
            <strong className="profit pixel">{d ? <Money n={d.cash} signed /> : '…'}</strong>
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
      ? top === 5
        ? 'bedrock'
        : top === 4
          ? 'obsidian'
          : ''
      : page === 'slayer'
        ? bossKeys[boss]
        : page === 'experimentation'
          ? 'table'
          : ''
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
        <strong className="pixel">+{number(event.xp)}</strong>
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
        {scene ? (
          <img src={art(scene)} alt="" className={'feature ' + scene} />
        ) : (
          <Sprite
            id={page === 'crystal-nucleus' ? 'CRYSTAL' : top === -1 ? 'CATA' : event.name.toUpperCase()}
            size={128}
            className="feature-icon"
          />
        )}
      </button>
      <div className="run-stat run-summary">
        <span>{unit}</span>
        <strong className="profit pixel">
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
