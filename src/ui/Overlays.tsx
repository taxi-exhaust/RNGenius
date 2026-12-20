import { IconChevronRight, IconChevronDown, IconSettings } from '@tabler/icons-react'
import { items, wiki, github } from '../domain/data'
import { forgeCost } from '../domain/pools'
import { nextXP } from '../domain/strategy'
import { type Popup, useUI, useResults } from './context'
import { Money, Stat, Dialog, External, Sprite, Loading } from './components'
import { Market, ItemDetail } from './Market'
import { Modifiers } from './Modifiers'
import { Costs } from './Costs'
import { StrategySettings } from './StrategySettings'
import { FocusSelect } from './Panels'
import { chance, number, routeNames } from './language'
import { Guide } from './Guide'
import { Mineshaft } from './Mineshaft'

function ActivityNotes() {
  const { page, focus, data, t, item, s, viewMarket, chest } = useResults()
  const e = data.events[focus],
    dt = e.details!,
    d = data.plan.decisions[focus]
  const key = page === 'frozen-corpses' ? forgeCost(focus, s, data.prices) : undefined
  if (page === 'catacombs')
    return (
      <>
        <h3>{t('Chest alternatives', '宝箱比较')}</h3>
        <p className="note">
          {t(
            'Base net profit if you only consider each chest on its own and skip losses. The total instead takes the best profitable offer after fees.',
            '各行单独考虑该箱，扣除费用并跳过亏损时的基础期望。总收益按实际最优的开箱组合计算。',
          )}
        </p>
        {Array.from({ length: dt.top + 1 }, (_, i) => (
          <Stat key={i} label={chest(i) + ' · ' + t('Quality ', '品质 ') + dt['q' + i]}>
            <Money n={dt['net' + i]} full />
          </Stat>
        ))}
        <Stat label={t('Top chest base price', '最高级宝箱底价')}>
          <Money n={dt.fee} full />
        </Stat>
        <Stat label={t('Kismet reroll rate before meter', '未选目标时的 Kismet Feather 重抽率')}>
          {chance(dt.retry)}
        </Stat>
        <p className="note">
          {t(
            'The top eligible chest uses the meter. Individual loot entries below exclude the chest base fee and the choice to decline it.',
            'RNG Meter 用于可获得的最高级宝箱。下方各项掉落未扣宝箱底价，也未考虑放弃开箱的选择。',
          )}
        </p>
      </>
    )
  if (page === 'frozen-corpses')
    return (
      <>
        <h3>{t('Opening strategy', '开启策略')}</h3>
        {focus > 0 && key && (
          <>
            <Stat label={t('Market price', '市场直购价')}>
              <Money n={key.market} full />
            </Stat>
            <Stat label={t('Forge cost', 'Forge 成本')}>
              <Money n={key.forge} full />
            </Stat>
            <p className="note">
              {(key.cheapHandle ? t('3 Glacite Jewels', '3 × Glacite Jewel') : item('BEJEWELED_HANDLE')) +
                ' + ' +
                (focus === 3
                  ? key.cheapPlate
                    ? t('Umber, Tungsten & Mithril Plates', 'Umber Plate、Tungsten Plate 和 Mithril Plate')
                    : item('PERFECT_PLATE')
                  : '192 × ' + item(focus === 1 ? 'ENCHANTED_UMBER' : 'ENCHANTED_TUNGSTEN'))}
              {focus === 3 && !s.hotm10 && t(' · HotM 10 required', ' · 需要 HotM 10')}
            </p>
            <Stat
              label={
                t('Key before savings', '未计 Resourceful 的钥匙成本') +
                ' · ' +
                (key.forging ? 'Forge' : t('Market', '市场'))
              }
            >
              <Money n={key.price} full />
            </Stat>
            <Stat label={t('Key price ceiling · cash only', '钥匙可接受上限 · 仅本次')}>
              <Money n={(d.loot - s.extraCost) / (1 - s.resourceful / 100)} full />
            </Stat>
            <Stat label={t('Key price ceiling · current plan', '钥匙可接受上限 · 当前策略')}>
              <Money n={(d.loot + d.progressValue - s.extraCost) / (1 - s.resourceful / 100)} full />
            </Stat>
            <p className="note">
              {t(
                'Ceilings hold future prices fixed. They include the chance of keeping your key.',
                '上限计算保持未来价格不变，已考虑保留钥匙的概率。',
              )}
            </p>
          </>
        )}
        <Stat label={t('Fairy Mineshaft chance', 'Fairy Mineshaft 概率')}>{chance(dt.fairy)}</Stat>
        <Stat label={t('Extra loot roll', '额外一次抽取概率')}>{chance(dt.bonus)}</Stat>
        <Stat label={t('Extra corpse roll', '额外尸体概率')}>{chance(dt.extra)}</Stat>
        {focus === 3 && !s.vanguardWeight && (
          <p className="note warning">
            {t(
              'Vanguard’s Dead Man’s Chestplate weight is unknown. Adjust its assumed weight in Modifiers.',
              'Vanguard 掉落 Dead Man’s Chestplate 的权重未知。可在加成设置中调整假设值。',
            )}
          </p>
        )}
      </>
    )
  if (page === 'crystal-nucleus')
    return (
      <>
        <h3>{t('Sapphire alternatives', 'Sapphire Crystal 成本对比')}</h3>
        <Stat label={t('Six robot parts', '六种机器人零件')}>
          <Money n={dt.partsTotal} full />
        </Stat>
        <Stat label={item('PRECURSOR_APPARATUS')}>
          <Money n={dt.apparatus} full />
        </Stat>
        {s.jungleKey && (
          <>
            <h3>{t('Amethyst alternatives', 'Amethyst Crystal 成本对比')}</h3>
            <Stat label={item('JUNGLE_KEY')}>
              <Money n={dt.jungle} full />
            </Stat>
            <Stat label={'100 × ' + item('SLUDGE_JUICE')}>
              <Money n={dt.sludge} full />
            </Stat>
          </>
        )}
        <p className="note">
          {t(
            'Includes one of each of the seven guaranteed Fine Gemstones plus the variable bundle.',
            '收益含七种固定的 Fine Gemstone 各一颗，以及随机奖励包。',
          )}
        </p>
      </>
    )
  if (page === 'slayer')
    return (
      <>
        <Stat label={t('Effective Magic Find', '实际 Magic Find')}>{number(dt.find)}</Stat>
        <Stat label={t('Drops locked by level', '等级未解锁的掉落')}>{dt.levelLocked}</Stat>
        {dt.netMotes !== 0 && (
          <Stat label={t('Mote balance before meter', '未选目标时的净 Motes')}>{number(dt.netMotes)}</Stat>
        )}
      </>
    )
  return (
    <>
      <Stat label={t('Rare pool / eligible targets', '稀有池概率 / 可选数')}>
        {chance(dt.rare)} / {dt.poolSize}
      </Stat>
      <p className="note warning">
        {t(
          'Superpairs rates marked ≈ are estimates. Check or override them before relying on the absolute profit.',
          'Superpairs 中标有 ≈ 的概率为估计值。请在据此判断总利润之前核对或修正。',
        )}
      </p>
      <button type="button" className="link-row" onClick={() => viewMarket('targets')}>
        {t('Edit reward probabilities', '修改奖励概率')}
        <IconChevronRight />
      </button>
    </>
  )
}
function Profit() {
  const { focus, t, item, page, corpse, bossName, boss, s, data, show, g, route } = useResults()
  const { events, plan } = data
  const d = plan.decisions[focus],
    e = events[focus]
  const frozen = page === 'frozen-corpses',
    dungeon = page === 'catacombs'
  const valueMissing = !Number.isFinite(d.cash)
  const title = frozen ? corpse(focus) : page === 'slayer' ? bossName(boss) : route(page)
  const decision = e.disabled
    ? t('Excluded', '已排除')
    : !e.weight
      ? t('No spawn', '不出现')
      : valueMissing
        ? t('Set a buy price', '请设置买入价')
        : frozen
          ? d.open
            ? t('Open', '开启')
            : t('Skip', '跳过')
          : d.wait
            ? t('Save XP', '保留经验')
            : t('Select target', '选中目标')
  const goTo = (id: string) => {
    if (items[id]) show({ id })
  }
  const ifOpen =
    frozen && plan.selected && !d.selected
      ? t('Keep ', '保留目标 ') +
        item(plan.selected.id) +
        t(' selected. This type cannot drop it.', '，此类型不会掉落该物品。')
      : d.selected
        ? t('Select ', '选择') + item(d.selected.id)
        : t('Leave the meter off', '不选目标，保留 XP')
  return (
    <Dialog wide title={title + ' · ' + t('Breakdown', '收益明细')}>
      {frozen && (
        <div className="focus-bar">
          {t('Corpse type', '尸体类型')}
          <FocusSelect />
        </div>
      )}
      <div className="callout">
        <strong>{decision}</strong>
        <div>
          {valueMissing
            ? t('Open Market and enter a cost for the missing item.', '在行情中填入缺失物品的成本。')
            : frozen && !d.open
              ? t('Keep your key and stored XP. If opening, ', '保留钥匙和进度。若仍决定开启，') + ifOpen
              : ifOpen}
        </div>
      </div>
      <h3>{t('Expected profit', '期望收益')}</h3>
      <Stat
        label={
          dungeon
            ? t('Best chests net of purchase costs¹', '扣除购买成本的最优宝箱组合¹')
            : t('Base loot after selling fees', '扣除交易费用后的基础掉落')
        }
      >
        <Money n={e.loot - s.extraLoot} full />
      </Stat>
      {s.extraLoot > 0 && (
        <Stat label={t('Other income', '额外收入')}>
          <Money n={s.extraLoot} signed full />
        </Stat>
      )}
      <Stat label={t('Meter benefit', 'RNG Meter 带来的额外收益')}>
        <Money n={d.selected?.gain ?? 0} signed full />
      </Stat>
      {e.expenses.map(({ id, amount, quantity }, i) => (
        <Stat
          key={i}
          label={
            items[id] ? (
              <button type="button" className="inline-link" onClick={() => goTo(id)}>
                <Sprite id={id} />
                {item(id)}
                <IconChevronRight size={14} />
              </button>
            ) : (
              item(id) + (quantity && quantity !== 1 ? ' × ' + number(quantity) : '')
            )
          }
        >
          <Money n={-amount} full />
        </Stat>
      ))}
      {s.extraCost > 0 && (
        <Stat label={t('Other costs', '额外成本')}>
          <Money n={-s.extraCost} full />
        </Stat>
      )}
      <Stat label={frozen ? t('Net if opened', '若开启的净收益') : t('Expected net', '期望净收益')} important>
        <Money n={d.cash} signed full />
      </Stat>
      {dungeon && (
        <p className="note">
          {t(
            '¹ Before expected feather spend. A change in reroll cost from targeting is included in the meter benefit.',
            '¹ 未扣预期 Kismet Feather 消耗。选择目标带来的重抽成本变化计入 RNG Meter 增益。',
          )}
        </p>
      )}
      {g.objective === 'long' && (
        <>
          <Stat label={t('Change in future XP value', '未来进度价值变化')}>
            <Money n={d.progressValue} signed full />
          </Stat>
          <Stat
            important
            label={
              frozen ? t('Open vs. skip', '开启相对跳过的价值') : t('Net including XP', '含经验价值的净收益')
            }
          >
            <Money n={d.value} signed full />
          </Stat>
        </>
      )}
      <h3>{t('Meter progress', 'RNG Meter 进度')}</h3>
      <Stat label={t('XP earned', '本次获得经验')}>+{number(e.xp)} XP</Stat>
      {data.bonusXP > 0 && <Stat label={t('Direct top-up', '直接增加进度')}>+{number(data.bonusXP)} XP</Stat>}
      {e.rolls && <Stat label={t('Average random rolls', '平均随机抽取次数')}>{number(e.rolls, 4)}</Stat>}
      {d.selected && (
        <Stat label={t('XP after hitting the target', '命中后的经验')}>
          {number(nextXP(plan.xp, e.xp, d.selected.need, true))}
        </Stat>
      )}
      <Stat label={d.selected ? t('XP after missing', '未命中后的经验') : t('XP after action', '行动后的经验')}>
        {number(plan.xp + e.xp)}
      </Stat>
      <ActivityNotes />
      <details className="group">
        <summary>
          {t('Base loot contributions', '基础掉落明细')}
          <IconChevronDown />
        </summary>
        <div className="loot-list">
          <p className="note">
            {t(
              'Expected quantities and coin contributions without a selected target.',
              '未选择目标时，各物品的期望数量和金币贡献。',
            )}
          </p>
          {[...e.parts]
            .sort((a, b) => b.net - a.net)
            .map((part, i) => (
              <button type="button" key={i} disabled={!items[part.id]} onClick={() => goTo(part.id)}>
                <span className="item-label">
                  <Sprite id={part.id} size={32} />
                  {item(part.id)}
                </span>
                <span>×{number(part.count, 6)}</span>
                <Money n={part.net} />
              </button>
            ))}
        </div>
      </details>
      <button type="button" className="link-row" onClick={() => show('market')}>
        <IconSettings />
        {t('Prices and fees', '价格与费用')}
      </button>
    </Dialog>
  )
}

function Method() {
  const { t, page, route, data, g } = useUI()
  const plan = data?.plan
  return (
    <Dialog title={t('How it works', '计算方式')}>
      <h3>{t('One decision at a time', '每次行动前重新判断')}</h3>
      <p>
        {t(
          'The bar ends at the target’s required XP. Auto picks the best net full-meter return per XP, allowing temporary selections along the way. Choose a specific target to compare only that item and saving XP. Choose an XP or percentage marker to preview a switch. For Frozen Corpses, all four opening tracks share one meter target. Each floor and Slayer boss has its own save.',
          '进度条终点是目标的必得 XP。自动模式按满进度时每 XP 净价值选定目标，中途可临时切换。锁定目标时只比较该物品与保留 XP。点击 XP 和百分比标签可预览切换点。Frozen Corpses 的四条开启轨道共用同一个目标。每个 Catacombs 楼层和 Slayer Boss 分别保存进度。',
        )}
      </p>
      <p>
        {t(
          'A selected target gets a multiplier of 1 + 2 × progress on its base chance or roll weight. At 100% it is guaranteed in an eligible roll. A hit spends up to the requirement. Fresh XP is credited after the roll.',
          '选中目标后，基础概率或权重乘以 1 + 2 × 进度比例。达到 100% 后，在符合条件的抽取中保底出现。命中时最多扣除所需 XP，本次新增经验在抽取后计入。',
        )}
      </p>
      <h3>
        {g.objective === 'long' ? t('Long-term profit', '长期利润') : t('Next action only', '仅本次行动')}
      </h3>
      {g.objective === 'long' ? (
        <>
          <p>
            {t(
              'The solver compares selecting each item, saving progress and, for corpses, skipping the key cost. It works backwards through a finite number of future opportunities at current prices. Remaining XP is valued at the best net full-meter gain per XP.',
              '计算器按当前价格，从规划期末逆向比较每个目标和保留进度。Frozen Corpses 还会比较跳过与开启。期末剩余经验按单位 XP 可获得的最高必得净价值估算。',
            )}
          </p>
          {plan && (
            <>
              <Stat label={t('Opportunities incl. this one', '规划次数，含本次')}>{plan.horizon}</Stat>
              <Stat label={t('Terminal value per XP', '期末单位 XP 价值')}>{number(plan.xpValue, 4)}</Stat>
              <Stat label={t('Largest XP grid step', '未来 XP 最大网格步长')}>{number(plan.grid, 4)} XP</Stat>
            </>
          )}
          <p>
            {t(
              'Your starting XP is evaluated directly. Later values use interpolation. A recommendation can change near a threshold or after market movement. Coin totals are estimates, not guaranteed sales.',
              '输入进度直接计算，未来进度采用网格插值。接近必得门槛或价格变化时，建议可能改变。金币数是估计值，实际成交存在不确定性。',
            )}
          </p>
        </>
      ) : (
        <p>
          {t(
            'The next action uses only expected net coins and puts no value on retained progress.',
            '只按本次行动的预期净金币决策，忽略留存经验的后续价值。',
          )}
        </p>
      )}
      <h3>{route(page)}</h3>
      <p>
        {page === 'frozen-corpses'
          ? t(
              'One target is shared across all four types. Each target is evaluated with the best set of openings, weighted by encounter frequency. Amounts show expected cash after key costs if opened. Pick a corpse to check its break-even key price.',
              '四种尸体共用同一目标。针对每个目标计算最优开启组合，按出现概率加权比较。金额是开启后扣除钥匙费用的预计净收入。点击尸体可查看钥匙保本价。',
            )
          : page === 'catacombs'
            ? t(
                'Chest draws use the remaining quality budget. The model compares the best profitable chest and an optional second one, with independent offers. The selected odds curve uses 20 intervals below full progress.',
                '按剩余品质抽取物品。假设各箱独立，比较最赚钱的宝箱，并可购买第二箱。未满进度的目标概率曲线使用 20 个区间插值。',
              )
            : page === 'slayer'
              ? t(
                  'Eligible independent drops use your tier, unlock level and Magic Find. Enter a Mote value to include Rift costs. Use the highest defeated tier to set the XP thresholds.',
                  '各掉落独立判定，计入阶级、解锁等级和 Magic Find。可填写 Motes 估值计入 Rift 成本。所需 XP 取决于已击败的最高阶级。',
                )
              : page === 'experimentation'
                ? t(
                    'Some Superpairs appearance rates are unknown. Estimates are marked ≈ and editable in the ranking. The XP cost uses average bottle consumption. A matching failure can prevent collection.',
                    'Superpairs 的部分出现概率没有公开。估计项以 ≈ 标记，可在排行中修改。经验成本采用平均用瓶量，配对失败可能导致无法领取。',
                  )
                : t(
                    'The target weight applies to all random rolls. The calculation includes seven guaranteed Fine Gemstones and the selected Crystal acquisition costs.',
                    '所有随机抽取都应用所选目标的权重加成。收益包含固定的七种 Fine Gemstone，并扣除已启用的 Crystal 获取成本。',
                  )}
      </p>
      <div className="sources">
        <External url={wiki + 'RNG_Meters'}>RNG Meters</External>
        <External url={wiki + routeNames[page].wiki}>{route(page)} Wiki</External>
        <External url="https://api.hypixel.net/">Hypixel API</External>
        <External url={github + '#model'}>{t('Model notes', '模型说明')}</External>
      </div>
    </Dialog>
  )
}

export function Overlays({ popup }: { popup: Popup }) {
  const { data, t } = useUI()
  if (popup === 'strategy') return <StrategySettings />
  if (popup === 'costs') return <Costs />
  if (popup === 'modifiers') return <Modifiers />
  if (popup === 'market') return <Market />
  if (popup === 'method') return <Method />
  if (!data)
    return (
      <Dialog title={t('Calculating', '计算中')}>
        <Loading />
      </Dialog>
    )
  if (popup === 'profit') return <Profit />
  if (popup === 'guide') return <Guide />
  if (popup === 'shaft') return <Mineshaft />
  return <ItemDetail id={popup.id} />
}
