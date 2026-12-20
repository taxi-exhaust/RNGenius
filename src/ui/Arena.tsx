import { planEarnings } from '../domain/earnings'
import { phaseText } from './Timeline'
import { encounterXP } from '../domain/strategy'
import { IconCheck, IconChevronRight, IconInfoCircle, IconMinus } from '@tabler/icons-react'
import { bossKeys, corpses, loot, roman, stakes, items } from '../domain/data'
import { levelCost } from '../domain/independent'
import { useUI, useResults } from './context'
import { Sprite, Money, Numeric, Loading } from './components'
import { art } from './paths'
import { routeNames, number, chance } from './language'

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

function Corpses() {
  const { t, corpse, corpseAction, data, show, change, g } = useResults()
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
            title={[
              corpse(i),
              t('Net now ', '本次净收益 ') + number(d.cash),
              ...(g.objective === 'long'
                ? [t('XP value change ', 'XP 价值变化 ') + number(d.progressValue)]
                : []),
              '+' + number(e.xp) + ' XP',
            ].join(' · ')}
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
              <Money n={d.value} signed />
            </strong>
            {g.objective === 'long' && (
              <small className="body-cash">
                {t('Now ', '本次 ')}
                <Money n={d.cash} signed color={false} />
              </small>
            )}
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
      <span className="name-tag">{center}</span>
      <img src={art(scene)} alt="" className={'feature ' + scene} />
      {note && <span className="activity-note">{note}</span>}
    </button>
  )
}

function CurrentChoice() {
  const ui = useResults()
  const {
    t,
    item,
    show,
    data: { plan },
  } = ui
  const p = plan.phase
  const selected = p.kind === 'target' || p.kind === 'claim'
  const id = selected ? p.id : plan.goal?.id
  const name = id ? item(id) : t('No target', '无可选目标')
  const via = phaseText(p, ui).via
  const label =
    p.kind === 'missing'
      ? t('Missing price', '需补全价格')
      : !id
        ? t('RNG Meter inactive', 'RNG Meter 未生效')
        : p.kind === 'target'
          ? t('Select now', '现在选择')
          : p.kind === 'claim'
            ? via
              ? t('Claim from ', '开启 ') + via
              : t('Claim now', '现在领取')
            : p.kind === 'hold'
              ? t('Wait to claim', '暂缓领取')
              : p.kind === 'skip'
                ? t('Skip all · Goal', '全部跳过 · 保底目标')
                : t('No selection · Goal', '暂不选择 · 保底目标')
  const hit =
    selected && plan.selected && (!via || p.kind !== 'claim')
      ? (plan.selected.approximate ? '≈ ' : '') + chance(plan.selected.chance)
      : ''
  const hint = hit
    ? (via
        ? t('Chance per encounter', '每遇一具的获得概率')
        : t('Chance of obtaining the target', '获得目标的概率')) +
      ' · ' +
      hit
    : ''
  return (
    <button
      className="current-choice"
      type="button"
      disabled={!id}
      title={[label, name, hint].filter(Boolean).join(' · ')}
      onClick={() => id && show({ id })}
    >
      <Sprite id={id ?? 'XP_ORB'} size={64} />
      <span>
        <small>
          {label}
          {hit && <b className="choice-chance">{hit}</b>}
        </small>
        <strong>{name}</strong>
      </span>
    </button>
  )
}

function RunSummary() {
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
  const cashNote = long
    ? t(
        'Average net coins after costs, including the target bonus.',
        '扣除成本后的平均净金币，已包含目标增益。',
      )
    : t('Net coins after costs without selecting a target.', '不选择目标时扣除成本后的净金币。')
  const xpNote = t(
    'Estimated change in future earnings from gaining or spending RNG XP.',
    '新增或消耗 RNG XP 对后续收益的预计影响。',
  )
  return (
    <div className={'run-stats' + (long ? '' : ' cash-only')}>
      <CurrentChoice />
      <div className="run-stat xp-stat">
        <span>
          <Sprite id="XP_ORB" size={16} /> RNG XP <small>{unit}</small>
        </span>
        <strong>+{number(xp)}</strong>
      </div>
      <div className="run-stat net-stat" title={cashNote}>
        <span>{long ? t('Net now', '本次净收益') : t('Base net', '基础净收益')}</span>
        <Money n={long ? result.cash : result.base} signed />
      </div>
      <div className={'run-stat bonus-stat' + (long ? ' included' : '')}>
        <span>{long ? t('incl. target bonus', '其中目标增益') : t('Target bonus', '目标增益')}</span>
        <Money n={available ? result.target : NaN} signed color={!long} />
      </div>
      {long && (
        <div className="run-stat progress-stat" title={xpNote}>
          <span>{t('XP value change', 'XP 价值变化')}</span>
          <Money n={available ? result.progress : NaN} signed />
        </div>
      )}
      <div className="run-summary">
        <button
          className="open-btn"
          type="button"
          aria-label={breakdown}
          title={breakdown + ' · ' + unit}
          onClick={() => show(frozen ? 'encounters' : 'profit')}
        >
          <span className="summary-title">
            {long ? t('Profit incl. XP', '含 XP 收益') : t('Net profit', '本次净收益')}
          </span>
          <strong className="profit">
            <Money n={result.total} signed />
          </strong>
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
