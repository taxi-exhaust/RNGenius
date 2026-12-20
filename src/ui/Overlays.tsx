import { wiki, github } from '../domain/data'
import { type Popup, useUI } from './context'
import { Stat, Dialog, External, Loading } from './components'
import { Market, ItemDetail } from './Market'
import { Modifiers } from './Modifiers'
import { Costs } from './Costs'
import { StrategySettings, StrategyHelp } from './StrategySettings'
import { number, routeNames } from './language'
import { Guide } from './Guide'
import { Mineshaft } from './Mineshaft'
import { Profit, EncounterBreakdown } from './Profit'

function Method() {
  const { t, page, route, data, g } = useUI()
  const plan = data?.plan
  return (
    <Dialog title={t('How it works', '计算方式')}>
      <h3>{t('One decision at a time', '每次行动前重新判断')}</h3>
      <p>
        {t(
          'The bar ends at the target’s required XP. Auto picks the best net full-meter return per XP, allowing temporary selections along the way. Choose a specific target to compare only that item and saving XP. For Frozen Corpses, all four opening tracks share one meter target. Each floor and Slayer boss has its own save.',
          '进度条终点是目标的必得 XP。自动模式按满进度时每 XP 净价值选定目标，中途可临时切换。锁定目标时只比较该物品与保留 XP。Frozen Corpses 的四条开启轨道共用同一个目标。每个 Catacombs 楼层和 Slayer Boss 分别保存进度。',
        )}
      </p>
      <p>
        {t(
          'Drag the gold slider to set your current XP. To preview another strategy without changing your save, click a card or drag across a colored band. The white marker shows the preview.',
          '拖动下方金色滑块可设置并保存当前 XP。点击策略卡或拖动上方色带可临时预览，白线表示预览位置，已存 XP 保持不变。',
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
              'Profit including XP is the net from this attempt plus the change in later rewards caused by earning or spending XP. Net now already includes the extra drops from your selection. The calculation considers as many attempts as you choose in Strategy settings, at today’s prices. Unspent XP is valued at the goal’s net guaranteed return per XP.',
              '含 XP 收益等于本次净收益加上 XP 增减对后续收益的影响。本次净收益已经包含所选目标的掉落增益。计算使用当前价格和策略设置中选择的次数，期末剩余 XP 按满进度目标每 XP 的保底净收益估值。',
            )}
          </p>
          {plan && (
            <>
              <Stat label={t('Opportunities incl. this one', '规划次数，含本次')}>{plan.horizon}</Stat>
              <Stat label={t('Value of each unused XP at the end', '期末单位 XP 价值')}>
                {number(plan.xpValue, 4)}
              </Stat>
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
              'All four types share one target. Each figure shows the profit from opening that type after key costs. In Long term it includes the effect of XP, with net coins shown underneath. The summary on the right averages all encounters, counting each skip as zero. Choose a corpse to check its break-even key price.',
              '四种尸体共用一个目标。每具尸体下方显示扣除钥匙费用后的开启收益。长期模式下，大字计入 XP 价值变化，小字显示本次净金币。右侧按出现概率计算每遇到一具的平均值，跳过的计零。点击尸体可查看钥匙保本价。',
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
                    'The target weight applies to all random rolls. Each run includes seven guaranteed Fine Gemstones and pays for the Sapphire Crystal method in Strategy settings.',
                    '所有随机抽取都应用目标的权重加成。每轮固定获得七种 Fine Gemstone，并按策略设置中的方式扣除 Sapphire Crystal 获取成本。',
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
  if (popup === 'strategy-help') return <StrategyHelp />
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
  if (popup === 'encounters') return <EncounterBreakdown />
  if (popup === 'guide') return <Guide />
  if (popup === 'shaft') return <Mineshaft />
  return <ItemDetail id={popup.id} />
}
