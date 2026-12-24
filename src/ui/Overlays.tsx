import { Explanation } from './Recommendation'
import { wiki } from '../domain/data'
import { activityGuideHref, docHref, modelHref } from './paths'
import { type Popup, useUI } from './context'
import { Stat, Dialog, External, Loading } from './components'
import { Market, ItemDetail } from './Market'
import { SettingsDialog } from './SettingsPanel'
import { Costs } from './Costs'
import { StrategyHelp } from './StrategySettings'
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
          'The bar ends at the target’s required XP. Auto uses the highest net guarantee value per XP as the scale. All eligible targets and saving remain available beyond it. Choose a specific target to compare only that item and saving XP. Frozen Corpses share XP. Each floor and Slayer boss has its own save.',
          '进度条终点是目标的必得 XP。自动模式按满进度时每 XP 净价值选择基准，满进度后仍比较全部合法目标与留空。锁定目标时只比较该物品与保留 XP。四种尸体共用进度。每个 Catacombs 楼层和 Slayer Boss 分别保存进度。',
        )}
      </p>
      <p>
        {t(
          'Enter your exact Stored XP in the RNG Meter or drag the gold line on the track. The strategy cards and arrows jump to the start of an interval. Each change saves your XP automatically.',
          '在 RNG Meter 中输入准确的已存 XP，或在色带上拖动金线。点选策略卡片或左右箭头可跳到区间起点。每次调整都会自动保存 XP。',
        )}
      </p>
      <p>
        {t(
          'A selected target gets a multiplier of 1 + 2 × progress on its base chance or roll weight. At 100% it is guaranteed in an eligible roll. A hit spends up to the requirement. Fresh XP is credited after the roll.',
          '选中目标后，基础概率或权重乘以 1 + 2 × 进度比例。达到 100% 后，在符合条件的抽取中保底出现。命中时最多扣除所需 XP，本次新增经验在抽取后计入。',
        )}
      </p>
      {page === 'experimentation' && (
        <>
          <h3>Ananke Feather</h3>
          <p>
            {t(
              'The chart starts from your XP before buying feathers. Each feather adds 150,000 XP before Superpairs, without Pity. We assume consecutive uses are possible. Auto compares zero feathers with every quantity up to the highest available XP requirement. Pin an item to stop at its requirement. The search caps at 100 feathers per experiment.',
              '分段按使用羽毛前的进度划分。每根在实验开始前增加 150,000 XP，不受 Pity 加成。模型假设可连续使用。自动模式从不用羽毛开始，逐根比较到满足所有可选物品中最高的 XP 要求。锁定物品时，只算到补满该物品为止。每次最多比较 100 根。',
            )}
          </p>
          <p>
            {t(
              'Long term allows payback on later boards by default. To require a higher expected net return on this board than the best choice without feathers, turn off “Allow Ananke payback on later boards” in Strategy settings. Next action always compares this board alone.',
              '长期收益默认允许跨局回本。在策略设置中关闭「允许 Ananke 跨局回本」后，只有用羽毛能让本局预期净收益超过不用羽毛的最佳方案，才会推荐购买。本次收益始终只比较当前一局。',
            )}
          </p>
          <p>
            {t(
              'A guarantee still requires a successful match. A match spends up to the required XP, leaving the excess. Otherwise you keep the full balance. The experiment then adds XP once.',
              '保底仍需配对成功。配对成功时最多扣除目标所需 XP，超出部分保留。未配对则保留全部进度，最后再加一次实验 XP。',
            )}
          </p>
        </>
      )}
      {page === 'catacombs' && (
        <>
          <h3>Kismet Feather</h3>
          <p>
            {t(
              'Check the highest available chest first. Net profit is sale proceeds after fees minus the opening cost. Reroll only when the expected return after paying for one feather exceeds the value of keeping the offer. This applies even to a target drop or a guarantee. Ties keep the first offer.',
              '先看最高级可用宝箱。净利润为卖出实收减去开箱费。只有扣除羽毛费用后的重抽期望收益高于保留首抽的收益时才重抽。已出目标和保底时也按此判断，相等时保留首抽。',
            )}
          </p>
          <p>
            {t(
              'The first appearance of your target spends XP once, even if you skip the chest. In Long term, a reroll after a miss can still cost XP. Once the target appears, only the coin return and feather cost affect the reroll decision.',
              '选中物品首次出现就消耗 XP，即使不买箱也只扣这一次。首抽未出目标时，长期收益会考虑重抽命中可能消耗的 XP。首抽已出目标时，重抽只比较金币收益与羽毛成本。',
            )}
          </p>
          <p>
            {t(
              'The model uses the same odds and guarantee for both rolls. The cutoff accounts for unseen chests and the cost of a second chest key. The second offer permanently replaces the first. A feather is spent even if you buy nothing. Each run grants XP once.',
              '模型假设两抽使用相同的掉率和保底。门槛已考虑其他未查看的宝箱和第二箱钥匙成本。重抽会永久替换首抽结果，放弃购买也消耗羽毛。每次通关只结算一次 XP。',
            )}
          </p>
        </>
      )}
      <h3>
        {g.objective === 'long' ? t('Long-term profit', '长期利润') : t('Next action only', '仅本次行动')}
      </h3>
      {g.objective === 'long' ? (
        <>
          <p>
            {page === 'frozen-corpses'
              ? t(
                  'The solver compares the order, target and stopping point for every possible shaft. An opening earns its net loot plus the change in future rewards from the XP balance. Prices and modifiers stay fixed.',
                  '对每种可能的矿井组合比较开启顺序、目标和停止时机。开启收益等于本次净金币加上 XP 余额变化带来的后续收益。假设行情和加成不变。',
                )
              : plan?.average
                ? t(
                    'Repeated play optimizes average net coins per attempt at fixed prices. Each attempt starts with the XP left by the last one. The solver compares saving, selecting a target and any available purchases at each XP level.',
                    '持续刷取按固定价格下每次的长期平均净金币优化。上一次结余的 XP 带入下一次，每个进度分别比较留空、选择目标及可用的购买方案。',
                  )
                : t(
                    'Profit including XP is the net from this attempt plus the change in later rewards caused by earning or spending XP. Net now already includes the extra drops from your selection. The calculation considers as many attempts as you choose in Strategy settings, at today’s prices. Unspent XP is valued at the goal’s net guaranteed return per XP.',
                    '含 XP 收益等于本次净收益加上 XP 增减对后续收益的影响。本次净收益已经包含所选目标的掉落增益。计算使用当前价格和策略设置中选择的次数，期末剩余 XP 按满进度目标每 XP 的保底净收益估值。',
                  )}
          </p>
          {page === 'experimentation' && !plan?.average && (
            <p>
              {t(
                'Future experiments can also use feathers. The value of leftover XP is capped at the cost of buying that XP with feathers.',
                '后续每次实验都会重新判断羽毛用量。期末 XP 估值不超过用羽毛购买同等进度的成本。',
              )}
            </p>
          )}
          {plan && (
            <>
              {plan.average ? (
                <Stat
                  label={
                    page === 'frozen-corpses'
                      ? t('Long-run net coins per shaft, grid bounds', '每座矿井长期净金币的网格估计范围')
                      : t('Long-run net coins per attempt, grid bounds', '每次长期平均净金币的网格估计范围')
                  }
                >
                  {number(plan.average.low, 1)} – {number(plan.average.high, 1)}
                </Stat>
              ) : (
                <>
                  <Stat label={t('Opportunities incl. this one', '规划次数，含本次')}>{plan.horizon}</Stat>
                  <Stat label={t('Value of each unused XP at the end', '期末单位 XP 价值')}>
                    {number(plan.xpValue, 4)}
                  </Stat>
                </>
              )}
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
              'Each type can use a different target unless you preselect one for the chart. The model assumes the boost ends at the first target hit within a corpse. Each figure shows the profit from opening that type after key costs. In Long term it includes the effect of XP, with net coins shown underneath. The profit summary averages all encounters, counting each skip as zero. Choose a corpse to check its break-even key price.',
              '默认按类型选择目标，也可以为主图预选同一目标。模型假设单具内首次命中目标后，剩余抽取恢复基础权重。每具尸体下方显示扣除钥匙费用后的开启收益。长期模式下，大字计入 XP 价值变化，小字显示本次净金币。汇总收益按出现概率计算每遇到一具的平均值，跳过的计零。点击尸体可查看钥匙保本价。',
            )
          : page === 'catacombs'
            ? t(
                'Chest draws use the remaining quality budget. The model compares the best profitable chest and an optional second one, with independent offers. The selected odds curve uses 20 intervals below full progress.',
                '按剩余品质抽取物品。假设各箱独立，比较最赚钱的宝箱，并可购买第二箱。未满进度的目标概率曲线使用 20 个区间插值。',
              )
            : page === 'slayer'
              ? t(
                  'Eligible independent drops use your tier, unlock level and Magic Find. Set the Mote value in Modifiers under Quest costs to include Rift costs. Use the highest defeated tier to set the XP thresholds.',
                  '各掉落独立判定，计入阶级、解锁等级和 Magic Find。在加成设置的任务成本中填写 Mote 估值，即可计入 Rift 成本。所需 XP 取决于已击败的最高阶级。',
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
      <p className="sources">
        <External url={docHref('guide', g.lang)}>{t('Player guide', '玩家指南')}</External>
        <External url={activityGuideHref(page, g.lang)}>
          {route(page)} {t('guide', '指南')}
        </External>
        <External url={modelHref}>{t('Model notes', '模型说明（英文）')}</External>
      </p>
      <div className="sources">
        <External url={wiki + 'RNG_Meters'}>RNG Meters</External>
        <External url={wiki + routeNames[page].wiki}>{route(page)} Wiki</External>
        <External url="https://api.hypixel.net/">Hypixel API</External>
      </div>
    </Dialog>
  )
}

export function Overlays({ popup }: { popup: Popup }) {
  const { data, t } = useUI()
  if (popup === 'strategy-help') return <StrategyHelp />
  if (popup === 'strategy' || popup === 'modifiers') return <SettingsDialog initial={popup} />
  if (popup === 'costs') return <Costs />
  if (popup === 'market') return <Market />
  if (popup === 'method') return <Method />
  if (!data)
    return (
      <Dialog title={t('Calculating', '计算中')}>
        <Loading />
      </Dialog>
    )
  if (popup === 'why') return <Explanation />
  if (popup === 'profit') return <Profit />
  if (popup === 'encounters') return <EncounterBreakdown />
  if (popup === 'guide') return <Guide />
  if (popup === 'shaft') return <Mineshaft />
  return <ItemDetail id={popup.id} />
}
