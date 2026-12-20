import { IconAdjustmentsHorizontal, IconChevronRight, IconInfoCircle, IconRoute } from '@tabler/icons-react'
import { bossKeys, corpses, loot, roman, stakes, items } from '../domain/data'
import { levelCost } from '../domain/independent'
import { useUI, useResults } from './context'
import { Sprite, Coin, Money, Numeric, Select, Loading } from './components'
import { art } from './paths'
import { routeNames, number } from './language'

function ControlBar() {
  const { page, route, t, show } = useUI()
  const id = page === 'frozen-corpses' ? 'LANTERN' : routeNames[page].icon
  return (
    <div className="control-bar">
      <h1 className="pixel">
        <Sprite id={id} size="1.15em" />
        {route(page)}
      </h1>
      <div className="controls">
        {page === 'frozen-corpses' && (
          <button
            className="frame control-button plan-shaft"
            type="button"
            onClick={() => show('shaft')}
            aria-label={t('Plan a mineshaft', 'Mineshaft 开启规划')}
          >
            <IconRoute />
            <span>{t('Plan a mineshaft', 'Mineshaft 开启规划')}</span>
            <span className="shaft-short">Mineshaft</span>
          </button>
        )}
        <button
          className="frame control-button open-mods"
          type="button"
          aria-label={t('Modifiers', '加成设置')}
          onClick={() => show('modifiers')}
        >
          <IconAdjustmentsHorizontal stroke={2} />
          <span>{t('Modifiers', '加成设置')}</span>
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
        const why = t('See profit and meter strategy for ', '查看开启建议和 RNG Meter 策略 · ') + corpse(i)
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
        <span className="eyebrow">{t('Slayer boss', 'Slayer Boss')}</span>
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
              onClick={() => change({ tier, highest: Math.max(tier, s.highest) })}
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
        <span className="eyebrow">{t('Dungeon floor', 'Catacombs 楼层')}</span>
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
        <span className="eyebrow">{'Superpairs'}</span>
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
      <span className="eyebrow">{'Sapphire Crystal'}</span>
      <Select
        value={s.sapphire}
        label={'Sapphire Crystal'}
        options={[
          ['cheapest', t('Lowest cost', '最低成本')],
          ['parts', t('Robot parts', 'Automaton 零件')],
          ['apparatus', 'Precursor Apparatus'],
          ['free', t('Already owned', '已持有')],
        ]}
        onChange={(sapphire) => change({ sapphire })}
      />
      <div className="quick-field">
        <span>{t('Crystals locked', '已锁定 Crystal')}</span>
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
      ? t('Net profit / boss', '每个 Boss 的净收益')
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
      ? t('Nucleus bundle', 'Nucleus Bundle')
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
        ? number(event.details!.find) + t(' Magic Find', ' Magic Find')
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
  const { page, t, data, viewMarket, boss } = useUI()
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
        <button type="button" className="notice" onClick={() => viewMarket('unpriced')}>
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
