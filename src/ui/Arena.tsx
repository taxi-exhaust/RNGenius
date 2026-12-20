import { IconAdjustmentsHorizontal, IconChevronRight, IconInfoCircle } from '@tabler/icons-react'
import { bossKeys, corpses, loot, roman, stakes, items } from '../domain/data'
import { levelCost } from '../domain/independent'
import { type Mode } from '../domain/settings'
import { useUI, useResults } from './context'
import { Sprite, Coin, Money, Numeric, Segments, Select, Loading } from './components'
import { art } from './paths'
import { routeNames, number } from './language'

function ControlBar() {
  const { page, route, t, g, global, show } = useUI()
  const id = page === 'frozen-corpses' ? 'LANTERN' : routeNames[page][2]
  return (
    <div className="control-bar">
      <h1 className="pixel">
        <Sprite id={id} size="1.15em" />
        {route(page)}
      </h1>
      <div className="controls">
        <Segments<Mode>
          label={t('Trading mode', '交易模式')}
          value={g.mode}
          onChange={(mode) => global({ mode })}
          options={[
            ['instant', t('Instant', '即时买卖')],
            ['orders', t('Orders', '挂单')],
          ]}
        />
        <div className="divider" />
        <button className="frame control-button" type="button" onClick={() => show('modifiers')}>
          <IconAdjustmentsHorizontal stroke={2} />
          {t('Modifiers', '加成设置')}
        </button>
      </div>
    </div>
  )
}
function Corpses() {
  const { t, corpse, data, show, change, focus } = useUI()
  return (
    <div className="corpses">
      {corpses.map((name, i) => {
        const action = data?.plan.decisions[i]
        const ready = !!action && Number.isFinite(action.cash)
        const advice = !action
          ? t('Loading', '计算中')
          : !ready
            ? t('Set price', '设置价格')
            : action.open
              ? t('Open', '开启')
              : t('Skip', '跳过')
        const why = t('See profit and meter strategy for ', '查看开启建议和保底策略 · ') + corpse(i)
        return (
          <button
            type="button"
            key={name}
            className={'body-card kind-' + i + (action?.open ? ' open' : '') + (focus === i ? ' focused' : '')}
            onClick={() => {
              change({ focus: i })
              show('profit')
            }}
            title={why}
            aria-label={corpse(i) + ' · ' + advice + ' · ' + t('Profit breakdown', '收益明细')}
          >
            <span className="name-tag frame">{corpse(i)}</span>
            <span className="model">
              <img
                className="corpse"
                src={art(name.toLowerCase())}
                alt=""
                draggable="false"
                fetchPriority="high"
              />
            </span>
            <strong className="profit">{action ? <Money n={action.cash} signed /> : '…'}</strong>
            <span className="open-btn frame">
              <span>{advice}</span>
              <Coin />
            </span>
          </button>
        )
      })}
    </div>
  )
}

function Selection() {
  const { page, boss, floor, choose, s, t, bossName, stake, change } = useUI()
  const bossTier = loot.slayers[boss].tiers.length
  if (page === 'slayer')
    return (
      <>
        <span className="eyebrow">{t('Slayer boss', '讨伐首领')}</span>
        <Select
          value={boss}
          label={t('Slayer boss', '讨伐首领')}
          options={bossKeys.map((_, i) => [i, bossName(i)])}
          onChange={(b) => choose(b, floor)}
        />
        <div className="tier-row" role="group" aria-label={t('Boss tier', '首领阶级')}>
          {[3, 4, 5].slice(0, bossTier - 2).map((tier) => (
            <button
              type="button"
              className="plain-btn"
              key={tier}
              onClick={() => change({ tier, highest: Math.max(tier, s.highest) })}
              aria-pressed={s.tier === tier}
            >
              {t('Tier ', '阶级 ') + roman[tier]}
            </button>
          ))}
        </div>
      </>
    )
  if (page === 'catacombs')
    return (
      <>
        <span className="eyebrow">{t('Dungeon floor', '地下城楼层')}</span>
        <Select
          value={floor}
          label={t('Floor', '楼层')}
          options={Object.keys(loot.floors).map((key) => [
            key,
            key + ' · ' + (key.startsWith('M') ? t('Master', '大师') : t('Normal', '普通')),
          ])}
          onChange={(v) => choose(boss, v)}
        />
        <label className="quick-field">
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
        <span className="eyebrow">{t('Superpairs', '超级配对')}</span>
        <Select
          value={s.stake}
          options={stakes.map((_, i) => [i, stake(i)])}
          label={t('Stakes', '实验档位')}
          onChange={(stake) => change({ stake })}
        />
        <div className="quick-field">
          <span>{t('XP levels', '消耗等级')}</span>
          <strong>{levelCost[s.stake]}</strong>
        </div>
      </>
    )
  return (
    <>
      <span className="eyebrow">{t('Sapphire Crystal', '蓝宝石水晶')}</span>
      <Select
        value={s.sapphire}
        label={t('Sapphire Crystal', '蓝宝石水晶')}
        options={[
          ['cheapest', t('Lowest cost', '最低成本')],
          ['parts', t('Robot parts', '机器人零件')],
          ['apparatus', t('Precursor Apparatus', '先驱装置')],
          ['free', t('Already owned', '已持有')],
        ]}
        onChange={(sapphire) => change({ sapphire })}
      />
      <div className="quick-field">
        <span>{t('Crystals locked', '已锁定水晶')}</span>
        <strong>{s.locks.length} / 2</strong>
      </div>
    </>
  )
}

function RunSummary() {
  const { page, t, show, data } = useResults()
  const { cash } = data.plan.decisions[0]
  const unit =
    page === 'slayer'
      ? t('Net profit / boss', '每次讨伐净收益')
      : page === 'experimentation'
        ? t('Net profit / experiment', '每次实验净收益')
        : t('Net profit / run', '每次完成净收益')
  return (
    <div className="run-summary">
      <span className="eyebrow">{unit}</span>
      <strong className="profit">
        <Money n={cash} signed />
      </strong>
      <button className="open-btn frame" type="button" onClick={() => show('profit')}>
        {t('Breakdown', '收益明细')}
        <IconChevronRight size="1.1em" />
      </button>
    </div>
  )
}
function Activity() {
  const { data, page, boss, t, chest, show } = useUI()
  const event = data?.events[0]
  const top = event?.details?.top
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
      ? t('Nucleus bundle', '核心奖励包')
      : page === 'catacombs' && top !== undefined
        ? top < 0
          ? t('No chest', '无宝箱')
          : chest(top)
        : ''
  const note = event?.rolls
    ? number(event.rolls) + t(' rolls', ' 次抽取')
    : page === 'catacombs' && event && top !== -1
      ? t('Quality ', '品质 ') + event.details?.quality
      : page === 'slayer' && event
        ? number(event.details!.find) + t(' Magic Find', ' 幸运值')
        : ''
  return (
    <div className="activity">
      <div className="run-options">
        <Selection />
      </div>
      <button
        className="run-image"
        type="button"
        onClick={() => show('profit')}
        aria-label={t('View loot details', '查看掉落详情')}
      >
        {center && <span className="name-tag frame">{center}</span>}
        {scene ? (
          <img src={art(scene)} alt="" className={'feature ' + scene} />
        ) : (
          <Sprite
            id={
              page === 'crystal-nucleus'
                ? 'CRYSTAL'
                : top === -1
                  ? 'CATA'
                  : (event?.name.toUpperCase() ?? 'BEDROCK')
            }
            size="var(--feature)"
          />
        )}
        <span className="xp-line">
          {event && (
            <>
              +{number(event.xp)} XP
              {note && (
                <>
                  <span>·</span>
                  {note}
                </>
              )}
            </>
          )}
        </span>
      </button>
      {data ? <RunSummary /> : <Loading />}
    </div>
  )
}
const bossLocations = ['crypts', 'burrow', 'cave', 'end', 'oubliette', 'tomb']
export function Arena() {
  const { page, t, data, show, boss } = useUI()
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
  const unavailable = data?.events.some((e) => !Number.isFinite(e.cost))
  return (
    <>
      <section className={'arena scene-' + scene} aria-label={t('Profit estimates', '收益估算')}>
        <img className="landscape" src={art(scene)} alt="" fetchPriority="high" draggable="false" />
        <ControlBar />
        {frozen ? <Corpses /> : <Activity />}
      </section>
      {(unavailable || missing.length > 0) && (
        <button type="button" className="notice" onClick={() => show('market')}>
          <IconInfoCircle />
          {unavailable
            ? t(
                'A cost is unavailable. Set a buy price to calculate profit.',
                '成本报价缺失，填写买入价后即可估算利润。',
              )
            : t('Unpriced drops counted at zero', '以下掉落暂按零价计算') + ' · ' + missing.length}
          <IconChevronRight size={16} />
        </button>
      )}
    </>
  )
}
