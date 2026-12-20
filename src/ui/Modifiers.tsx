import { type ReactNode, createContext, useContext } from 'react'
import {
  IconRotateClockwise,
  IconChevronDown,
  IconCoins,
  IconCheck,
  IconAdjustmentsHorizontal,
  IconArrowBackUp,
  IconPlus,
  IconMinus,
} from '@tabler/icons-react'
import { bonusPreset, previousBonuses } from '../domain/boosts'
import { loot, roman } from '../domain/data'
import { fairChance, frozenCrystals, nucleusCrystals } from '../domain/pools'
import { enabled, type Settings, type Perk } from '../domain/settings'
import { useUI } from './context'
import { dyeEffect } from '../market/rotation'
import { Field, Toggle, Select, Numeric, Dialog, Sprite } from './components'
import { chance } from './language'

type Key<T> = { [P in keyof Settings]: Settings[P] extends T ? P : never }[keyof Settings]
const Inline = createContext(false)
function Group({ title, children, open = false }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="group" open={useContext(Inline) || open}>
      <summary>
        {title}
        <IconChevronDown size="1.1em" />
      </summary>
      <div>{children}</div>
    </details>
  )
}
type Control = { label: string; note?: ReactNode }
function Num({
  k,
  label,
  note,
  max = 1e10,
  min = 0,
  digits = 0,
  unit,
}: { k: Key<number>; max?: number; min?: number; digits?: number; unit?: string } & Control) {
  const { s, change } = useUI()
  return (
    <Field label={label} note={note}>
      <span className="numbox">
        <Numeric
          label={label}
          min={min}
          max={max}
          value={s[k]}
          onChange={(v) => change({ [k]: v })}
          digits={digits}
        />
        {unit && <span>{unit}</span>}
      </span>
    </Field>
  )
}
function Switch({ k, label, note }: { k: Key<boolean> } & Control) {
  const { s, change } = useUI()
  return (
    <Field label={label} note={note}>
      <Toggle label={label} checked={s[k]} onChange={(v) => change({ [k]: v })} />
    </Field>
  )
}
export function PerkSelect({
  label,
  perk,
  value,
  onChange,
}: {
  label: string
  perk: string
  value: Perk
  onChange: (newValue: Perk) => void
}) {
  const {
    t,
    feeds: { market },
  } = useUI()
  const on = t('On', '开启'),
    off = t('Off', '关闭')
  const auto = t('Auto', '自动') + ' · ' + (enabled(market, 'auto', perk) ? on : off)
  return (
    <Select
      value={value}
      label={label}
      options={[
        ['auto', auto],
        ['on', on],
        ['off', off],
      ]}
      onChange={onChange}
    />
  )
}
function PerkField({ k, perk, label, note }: { k: Key<Perk>; perk: string } & Control) {
  const { s, change } = useUI()
  return (
    <Field label={label} note={note}>
      <PerkSelect label={label} perk={perk} value={s[k]} onChange={(v) => change({ [k]: v })} />
    </Field>
  )
}
function Locks({ ids }: { ids: string[] }) {
  const { t, item, s, change } = useUI()
  return (
    <Group title={t('Crystal locking', '锁定 Crystal') + ' · ' + s.locks.length + '/' + ids.length}>
      <p className="note">
        {t(
          'Turn on crystals you already hold to remove them from the roll pool.',
          '勾选已经持有的 Crystal，在掉落池中移除它们，并重新分配权重。',
        )}
      </p>
      {ids.map((id) => (
        <Field
          key={id}
          label={
            <span className="item-label">
              <Sprite id={id} />
              {item(id)}
            </span>
          }
        >
          <Toggle
            label={item(id)}
            checked={s.locks.includes(id)}
            onChange={(v) => change({ locks: v ? [...s.locks, id] : s.locks.filter((k) => k !== id) })}
          />
        </Field>
      ))}
    </Group>
  )
}
function Frozen() {
  const { s, t, change } = useUI()
  return (
    <>
      <Group open title={t('Corpse rewards & keys', 'Frozen Corpses 奖励与钥匙')}>
        <Num
          k="milestone"
          label="Frozen Corpse milestone"
          max={7}
          note={t(
            'II & V give more corpses. III & VI add loot rolls. Include any one-time awards in stored XP.',
            'II、V 增加尸体数量，III、VI 增加额外抽取概率。请将已领取的一次性经验计入已存 XP。',
          )}
        />
        <Num
          k="departed"
          label="Gifts from the Departed"
          max={100}
          note={t('HotM level · +0.2% extra roll per level', 'HotM 等级 · 每级 +0.2% 额外抽取概率')}
        />
        <Num
          k="resourceful"
          max={5}
          unit="%"
          label="Resourceful"
          note={t('Beryl’s perk · chance to keep the key', 'Beryl 商店升级 · 不消耗钥匙的概率')}
        />
        <Field
          label={t('Key source', '钥匙来源')}
          note={t(
            'Forge assumes unlocked recipes. Skeleton Keys require HotM 10, otherwise use market prices.',
            '使用 Forge 时假设已解锁配方。HotM 未到 10 级时，Skeleton Key 仍按市场价计算。',
          )}
        >
          <Select
            label={t('Key source', '钥匙来源')}
            value={s.keySource}
            options={[
              ['market', t('Market', '市场直购')],
              ['cheapest', t('Lowest cost', '最低成本')],
              ['forge', 'Forge'],
            ]}
            onChange={(keySource) => change({ keySource })}
          />
        </Field>
        {s.keySource !== 'market' && (
          <>
            <Num
              k="forgeHour"
              label={t('Coins per forge slot-hour', '每个 Forge 槽的时薪')}
              note={t('Profit forgone while this slot is occupied.', '用 Forge 做钥匙放弃的其他收益。')}
            />
            <Num
              k="forgeReduction"
              max={100}
              digits={2}
              unit="%"
              label="Quick Forge"
              note={t('Time reduction before Cole.', '未计 Cole 加成的耗时减免。')}
            />
            <PerkField
              k="moltenForge"
              perk="Molten Forge"
              label="Cole · Molten Forge"
              note={t('25% shorter forge time for new jobs.', '新 Forge 任务再缩短 25% 耗时。')}
            />
            <Num
              k="kinetic"
              max={1800}
              digits={1}
              label={t('Kinetic seconds saved', 'Kinetic 节约的秒数')}
              note={t(
                'Average seconds per job after percentage reductions.',
                '每个 Forge 任务的平均减免秒数，在比例扣减后应用。',
              )}
            />
          </>
        )}
        <Switch
          k="blueCheese"
          label="Blue Cheese Goblin Omelette"
          note={t('+1 level to unlocked HotM perks', '已解锁的 HotM 技能等级 +1')}
        />
        <Switch
          k="hotm10"
          label="Heart of the Mountain 10"
          note={t('Includes converted Glacite Powder', '计入转换所得的 Glacite Powder')}
        />
        <Num
          k="powder"
          digits={3}
          label={t('Coins per Glacite Powder', '每份 Glacite Powder 估值')}
          note={t('Personal value of non-tradable powder', '无法交易，按个人估值计入收益')}
        />
      </Group>
      <Locks ids={frozenCrystals} />
      <Group title={t('Mineshaft encounters', 'Mineshaft 出现概率')}>
        <Num
          k="deadChest"
          max={50}
          label="Dead Man’s Chest"
          note={t('HotM level · +0.5% extra corpse per level', 'HotM 等级 · 每级增加 0.5% 额外尸体概率')}
        />
        <Num
          k="seeker"
          max={50}
          label="Vanguard Seeker"
          note={t('HotM level · +1% Fairy weight per level', 'HotM 等级 · 每级增加 1% Fairy Mineshaft 权重')}
        />
        <Switch
          k="matchingBlock"
          label={t('Matching final block', '最后一块矿石匹配 Mineshaft')}
          note={t('+650 weight for a non-Fairy layout', '对应的非 Fairy Mineshaft 权重 +650')}
        />
        <Switch
          k="customFairy"
          label={t('Custom Fairy frequency', '自设 Fairy Mineshaft 概率')}
          note={t('Modeled frequency', '模型概率') + ' · ' + chance(fairChance({ ...s, customFairy: false }))}
        />
        {s.customFairy && (
          <Num k="fairy" max={100} digits={4} unit="%" label={t('Fairy frequency', 'Fairy Mineshaft 概率')} />
        )}
        <Num
          k="vanguardWeight"
          max={1e6}
          digits={2}
          label={t('Vanguard chestplate weight', 'Vanguard 的 Dead Man’s Chestplate 权重')}
          note={t(
            'Dead Man’s Chestplate has no confirmed Vanguard weight. Zero excludes random rolls.',
            'Wiki 未确认 Vanguard 掉落 Dead Man’s Chestplate 的权重。设为 0 时不计自然掉落。',
          )}
        />
      </Group>
    </>
  )
}
function Echoes() {
  const { t } = useUI()
  return (
    <>
      <Num
        k="echo"
        max={10}
        label="Echo of Boxes"
        note={t('Amplifies the Box attribute by 2% per level', '每级增强 Box 属性 2%')}
      />
      <Num
        k="echoEcho"
        max={10}
        label="Echo of Echoes"
        note={t('Amplifies Echo of Boxes by 5% per level', '每级增强 Echo of Boxes 5%')}
      />
    </>
  )
}
function Nucleus() {
  const { t, s } = useUI()
  return (
    <>
      <Group open title={t('Nucleus loot rolls', 'Crystal Nucleus 抽取次数')}>
        <Switch
          k="minersBlessing"
          label="Miner’s Blessing"
          note={t('HotM · one extra roll', 'HotM 技能 · 额外抽取一次')}
        />
        <Switch
          k="highRoller"
          label="High Roller"
          note={t('Gemma · one extra roll', 'Gemma 升级 · 额外抽取一次')}
        />
        <Num
          k="mole"
          max={100}
          unit="%"
          label="Mole · Nucleic Veins"
          note={t('Chance of an extra roll', '额外抽取一次的概率')}
        />
        <Num
          k="biggerBox"
          max={10}
          label="Bigger Box"
          note={t('+5% extra roll chance per level', '每级增加 5% 额外抽取概率')}
        />
        <Echoes />
      </Group>
      <Locks ids={nucleusCrystals} />
      <Group title={t('Crystal costs', 'Crystal 成本')}>
        <Switch k="jungleKey" label={t('Buy a Jungle Key', '购买 Jungle Key')} />
        {s.jungleKey && (
          <Switch
            k="odawa"
            label={t('Trade with Odawa', '与 Odawa 交易')}
            note={t(
              'Use 100 Sludge Juice if cheaper than a Jungle Key.',
              '若更便宜，使用 100 份 Sludge Juice 兑换 Jungle Key。',
            )}
          />
        )}
        <Switch
          k="egg"
          label={t('Buy a Goblin Egg', '购买 Goblin Egg')}
          note={t('Uses the cheapest color', '选择当前最便宜的颜色')}
        />
        <Num
          k="compasses"
          label={t('Wishing Compasses per run', '每次消耗的 Wishing Compass')}
          digits={2}
          max={100}
          note={t('Use a fractional amount for shared charges.', '分摊消耗次数时可以填小数。')}
        />
        <Num
          k="passCost"
          label={t('Pass cost per run', '每次分摊通行费')}
          note={t(
            'Divide your Crystal Hollows entry cost by runs per pass.',
            'Crystal Hollows 通行费除以每张通行证的完成次数。',
          )}
        />
      </Group>
      <Group title={t('Powder values', 'Powder 估值')}>
        <Switch
          k="hotm10"
          label="Heart of the Mountain 10"
          note={t(
            '2,000–7,000 powder instead of 800 HotM XP. The two types are assumed equally likely.',
            'HotM XP 奖励改为 2,000–7,000 Powder，假设两种 Powder 等概率。',
          )}
        />
        {s.hotm10 && (
          <>
            <Num
              k="gemstonePowder"
              digits={3}
              label={t('Coins per Gemstone Powder', '每份 Gemstone Powder 估值')}
            />
            <Num
              k="mithrilPowder"
              digits={3}
              label={t('Coins per Mithril Powder', '每份 Mithril Powder 估值')}
            />
          </>
        )}
      </Group>
    </>
  )
}
function Slayer() {
  const { s, boss, t, change } = useUI()
  const vamp = boss === 4
  const tiers = loot.slayers[boss].tiers.length
  return (
    <>
      <Group open title={t('Slayer profile', 'Slayer 设置')}>
        <Num
          k="level"
          max={vamp ? 5 : 9}
          label={t('Slayer level', 'Slayer 等级')}
          note={t('Locked items are excluded from the drop pool.', '排除未达到解锁等级的物品。')}
        />
        <Field
          label={t('Highest tier defeated', '已击败的最高阶级')}
          note={t('Determines the XP requirement for each drop.', '影响各目标所需的 RNG Meter XP。')}
        >
          <Select
            label={t('Highest tier defeated', '已击败的最高阶级')}
            value={s.highest}
            options={Array.from({ length: tiers - s.tier + 1 }, (_, i) => [i + s.tier, roman[i + s.tier]])}
            onChange={(highest) => change({ highest })}
          />
        </Field>
        <Num
          k="magicFind"
          max={500}
          digits={1}
          label="Magic Find"
          note={t(
            'Enter your total against this boss, excluding Pathfinder. Capped at 500.',
            '输入对该 Boss 生效的 Magic Find，不含 Pathfinder，上限 500。',
          )}
        />
        <Num
          k="huntingFortune"
          max={10000}
          digits={1}
          label="Hunting Fortune"
          note={t('Bonus shard quantity', '增加 Shard 数量')}
        />
        {vamp ? (
          <Num
            k="pricePerMote"
            digits={5}
            label={t('Coins per Mote', '每个 Mote 估值')}
            note={t(
              'Values Rift quest fees and Mote sales. Default keeps Motes separate.',
              '用于折算 Rift 任务费用和 Motes 收入。默认单独列出 Motes。',
            )}
          />
        ) : (
          <Field
            label={t('Quest discount', '任务折扣')}
            note={t(
              'Level VII in the first three Slayers or the Brewery project.',
              '前三类 Slayer 均达 VII 级或完成 Brewery 项目。',
            )}
          >
            <Select
              label={t('Quest discount', '任务折扣')}
              value={s.questDiscount}
              options={[
                [0, t('None', '无')],
                [4, 'Slayer VII · 4%'],
                [5, 'Brewery · 5%'],
              ]}
              onChange={(questDiscount) => change({ questDiscount })}
            />
          </Field>
        )}
        <Num
          k="bonusMobs"
          max={50}
          digits={2}
          label={t('Bonus token minibosses', '额外掉落 Token 的 Miniboss')}
          note={t(
            'Average kills with Bonus Slayer Tokens unlocked · +3 each',
            '解锁 Bonus Slayer Tokens 后的平均击杀数 · 每只 +3',
          )}
        />
        <Switch
          k="bitsEligible"
          label={t('Booster Cookie Bits', 'Booster Cookie 的 Bits 收入')}
          note={t(
            'Apply only when you have Bits available to earn.',
            '仅当 Booster Cookie 仍有可获得的 Bits 额度时开启。',
          )}
        />
        {s.bitsEligible && <Num k="pricePerBit" digits={2} label={t('Coins per Bit', '每个 Bit 估值')} />}
      </Group>
      <Group title={t('Aatrox perks', 'Aatrox 加成')}>
        <PerkField
          k="pathfinder"
          perk="Pathfinder"
          label="Pathfinder"
          note={t('+40 Magic Find on bosses', '对 Boss 增加 40 Magic Find')}
        />
        <PerkField
          k="halfFee"
          perk="SLASHED Pricing"
          label="Slashed Pricing"
          note={t('Half-price quests', 'Slayer 任务五折')}
        />
        <PerkField
          k="slayerXP"
          perk="Slayer XP Buff"
          label="Slayer XP Buff"
          note={t('+25% Slayer XP', 'Slayer XP 增加 25%')}
        />
      </Group>
    </>
  )
}

function Dungeons() {
  const { s, change, t, floor } = useUI()
  return (
    <>
      <Group open title={t('Reward quality', '奖励品质')}>
        <Switch k="completed" label={t('Boss defeated', '通关成功')} />
        {!s.completed && floor === 'M7' && (
          <Switch
            k="witherKing"
            label={t('Reached the Wither King', '已到 Wither King 阶段')}
            note={t(
              'Failed M7 runs that reach this phase have up to Obsidian.',
              'M7 到达该阶段后失败仍可获得最高 Obsidian Chest。',
            )}
          />
        )}
        <Switch
          k="classMilestone"
          label={t('Class milestone II reached', '达到 Class Milestone II')}
          note={t('Required to open reward chests.', '打开奖励宝箱的条件。')}
        />
        {floor === 'M5' && (
          <Field
            label={t('M5 Wood quality', 'M5 Wood Chest 品质')}
            note={t('Floor table and overview differ.', '楼层专页与总表不同。')}
          >
            <Select
              label={t('M5 Wood quality', 'M5 Wood Chest 品质')}
              value={s.m5Wood}
              options={[
                [135, t('135 · Floor table', '135 · 专页')],
                [140, t('140 · Overview', '140 · 总表')],
              ]}
              onChange={(m5Wood) => change({ m5Wood })}
            />
          </Field>
        )}
        <p className="note">
          {t(
            'Enter the score before Paul above. Rank S grants 70% as meter XP, S+ grants 100%.',
            '上方填写不含 Paul 加分的分数。S 折算 70% 为 RNG Meter XP，S+ 折算 100%。',
          )}
        </p>
        <Field label={t('Treasure accessory', 'Treasure 饰品')}>
          <Select
            label={t('Treasure accessory', 'Treasure 饰品')}
            value={s.treasure}
            options={[
              [0, t('None', '无')],
              [1, 'Talisman +1%'],
              [2, 'Ring +2%'],
              [3, 'Artifact +3%'],
            ]}
            onChange={(treasure) => change({ treasure })}
          />
        </Field>
        <Field label="Boss Luck">
          <Select
            label="Boss Luck"
            value={s.bossLuck}
            options={[0, 1, 3, 5, 10].map((v) => [v, '+' + v])}
            onChange={(bossLuck) => change({ bossLuck })}
          />
        </Field>
        <Num k="catBox" max={10} label="Catacombs Box" />
        <Echoes />
        <Switch
          k="doubleQuality"
          label={t('Apply quality bonuses twice', '品质加成计算两次')}
          note={t(
            'Matches the effective roll quality documented by the Wiki.',
            '采用 Wiki 记录的实际抽取品质计算方式。',
          )}
        />
      </Group>
      <Group title={t('Chests & rerolls', '开箱与重抽')}>
        <Switch
          k="secondChest"
          label="Dungeon Chest Key"
          note={t(
            'Buy a second chest only when it covers the cost of the key.',
            '仅当第二箱的利润能覆盖钥匙成本时开启。',
          )}
        />
        <Switch
          k="rollKismet"
          label="Kismet Feather"
          note={t(
            'Reroll a nonpositive top chest once if the expected gain covers a feather.',
            '最高级箱收益不为正且重抽期望足以支付羽毛时，重抽一次。',
          )}
        />
        <Switch
          k="claimOnly"
          label={t('Spend meter on claim', '领取后才消耗 RNG Meter XP')}
          note={t(
            'Turn off to model losing progress when the target appears.',
            '关闭后，目标一旦出现就消耗进度。',
          )}
        />
        <Num
          k="extraDiscount"
          max={100}
          unit="%"
          digits={2}
          label={t('Other chest discounts', '其他宝箱折扣')}
        />
        <Num
          k="salvageEssence"
          label="Catacombs Gobbler"
          note={t(
            'Undead Essence equivalent salvaged per run. Adds 10% to chest loot.',
            '每次回收的物品折合 Undead Essence 数量。其 10% 计入宝箱。',
          )}
        />
      </Group>
      <Group title={t('Weapon & armor upgrades', '武器和盔甲升级')}>
        <p className="note">
          {t(
            'Enter the extra coins you expect to receive on sale. The model weights these by upgrade probability.',
            '输入升级装备出售时多得到的净金币，模型会按升级概率折算。',
          )}
        </p>
        <Num
          k="starPrice"
          label={t('Premium per star', '每颗星溢价')}
          note={
            floor[0] === 'M'
              ? t('Master Mode · 0.84 stars on average', 'Master Mode · 平均 0.84 星')
              : t('Normal · 0.42 stars on average', 'Normal Mode · 平均 0.42 星')
          }
        />
        <Num
          k="rarityPremium"
          label={t('Rarity upgrade premium', '稀有度升级溢价')}
          note={t('1% chance on eligible equipment', '适用装备的概率为 1%')}
        />
        <Num
          k="enchantPremium"
          label={t('Growth VI / Protection VI premium', 'Growth VI / Protection VI 溢价')}
          note={t('1% each on armor', '盔甲各有 1% 概率')}
        />
        <Num
          k="gearBonus"
          label={t('Other average equipment premium', '其他装备平均溢价')}
          note={t('Per eligible weapon or armor drop.', '每件适用武器或盔甲的额外净收益。')}
        />
      </Group>
      <Group title={t('Paul perks', 'Paul 加成')}>
        <PerkField k="ezpz" perk="EZPZ" label="EZPZ" note={t('+10 Dungeon Score', 'Dungeon Score +10')} />
        <PerkField
          k="marauder"
          perk="Marauder"
          label="Marauder"
          note={t('20% cheaper reward chests', '奖励箱费用降低 20%')}
        />
      </Group>
    </>
  )
}
function Experiments() {
  const { s, t, change } = useUI()
  return (
    <>
      <Group open title={t('Superpairs rewards', 'Superpairs 奖励')}>
        <Num
          k="guardian"
          max={100}
          label={t('Guardian level · Epic or higher', 'Guardian 等级 · Epic 及以上')}
          note={t(
            'Up to +30 Enchanting Wisdom. Enter 0 without this pet.',
            '最多增加 30 Enchanting Wisdom，未使用时填 0。',
          )}
        />
        {s.guardian > 0 && (
          <Switch
            k="guardianMythic"
            label="Mythic Guardian"
            note={t('Up to +7% relative ultra-rare book chance', 'Ultra-Rare Book 的出现概率相对提高至多 7%')}
          />
        )}
        <Switch
          k="endermanVIII"
          label="Enderman Slayer VIII"
          note={t('+15% relative chance for ultra-rare rewards', 'Ultra-Rare 奖励概率相对增加 15%')}
        />
        <Num
          k="match"
          max={100}
          unit="%"
          digits={1}
          label={t('Pair collection rate', '配对成功率')}
          note={t(
            'Chance to match an available pair before running out of clicks.',
            '次数耗尽前找齐指定配对的概率。',
          )}
        />
        <Num
          k="pairXP"
          label={t('Extra Enchanting XP', '额外 Enchanting XP')}
          note={t('Average XP from matched pairs before multipliers.', '配对奖励提供的额外基础经验均值。')}
        />
        {s.stake <= 1 && (
          <Num
            k="normalBottles"
            label={t('Normal bottles collected', '获得的 Experience Bottle')}
            max={500}
            digits={2}
            note={t('Average number collected per experiment.', '每次实验实际获取的平均个数。')}
          />
        )}
        {s.stake >= 1 && (
          <Num
            k="grandBottles"
            label={t('Grand bottles collected', '获得的 Grand Experience Bottle')}
            max={500}
            digits={2}
            note={t('Average number collected per experiment.', '每次实验实际获取的平均个数。')}
          />
        )}
        <Num
          k="wisdom"
          max={10000}
          digits={1}
          label="Enchanting Wisdom"
          note={t('Exclude the Guardian bonus.', '不含上方 Guardian 加成。')}
        />
        <Num
          k="skillXP"
          max={10000}
          unit="%"
          digits={2}
          label={t('Other skill XP boosts', '其他 Skill XP 加成')}
          note={t('Derpy is applied separately in Market.', 'Derpy 的加成在行情设置中单独计算。')}
        />
      </Group>
      <Group title={t('Resets & XP costs', '重置与经验成本')}>
        <Field label={t('Daily reset', '当日重置')}>
          <Select
            label={t('Daily reset', '当日重置')}
            value={s.reset}
            options={[
              [0, t('Free run', '首次免费')],
              [1, t('1st · 150 Bits', '第 1 次 · 150 Bits')],
              [2, t('2nd · 300 Bits', '第 2 次 · 300 Bits')],
              [3, t('3rd · 500 Bits', '第 3 次 · 500 Bits')],
            ]}
            onChange={(reset) => change({ reset })}
          />
        </Field>
        {s.reset > 0 && (
          <>
            <Switch
              k="bitsMarket"
              label={t('Market value of Bits', 'Bits 按市场估值')}
              note={t('One Kismet Feather per 1,350 Bits', '按 1,350 Bits 兑换 1 根 Kismet Feather 估值')}
            />
            {!s.bitsMarket && <Num k="pricePerBit" digits={2} label={t('Coins per Bit', '每个 Bit 估值')} />}
          </>
        )}
        <Switch
          k="buyXP"
          label={t('Buy XP bottles', '购买 Experience Bottle')}
          note={t('Calculate each level requirement from level zero.', '各项等级消耗单独从 0 级起算。')}
        />
        {s.buyXP && (
          <>
            <Field label={t('Bottle type', 'Experience Bottle 类型')}>
              <Select
                label={t('Bottle type', 'Experience Bottle 类型')}
                value={s.xpBottle}
                options={[
                  ['auto', t('Lowest cost', '最低成本')],
                  ['normal', 'Normal'],
                  ['grand', 'Grand'],
                  ['titanic', 'Titanic'],
                  ['colossal', 'Colossal'],
                ]}
                onChange={(xpBottle) => change({ xpBottle })}
              />
            </Field>
            <Switch
              k="wholeBottles"
              label={t('Round up to whole bottles', '用量向上取整')}
              note={t(
                'Off amortizes spare XP. On discards unused points for each cost.',
                '默认摊销多余经验。开启后每项消耗均不保留剩余经验。',
              )}
            />
            <Num
              k="bottleMultiplier"
              min={0.01}
              max={100}
              unit="×"
              digits={2}
              label={t('Bottle XP multiplier', 'Experience Bottle 倍率')}
              note={t('Your total effective XP per bottle divided by base XP.', '每瓶实际经验除以基础经验。')}
            />
          </>
        )}
      </Group>
      <Group title={t('Reward rates & feathers', '奖励概率与 Ananke Feather')}>
        <Num
          k="ultra"
          max={100}
          unit="%"
          digits={5}
          label={t('Metaphysical rare pool', 'Metaphysical 的 Ultra-Rare 奖励池')}
          note={t('Shared equally between ultra-rare items.', '由各 Ultra-Rare 物品均分。')}
        />
        <Num
          k="lowerUltra"
          max={100}
          unit="%"
          digits={5}
          label={t('Supreme and Transcendent', 'Supreme 和 Transcendent 的 Ultra-Rare 池')}
          note={t(
            'No published numeric rate. Zero excludes random appearances.',
            '未公布准确概率，设为 0 时不计自然出现。',
          )}
        />
        <Num
          k="ordinary"
          max={100}
          unit="%"
          digits={5}
          label={t('Standard book estimate', '普通书籍概率估计')}
          note={t(
            'Per item. Edit individual rates from Target Ranking.',
            '每种物品的概率。可从目标排行逐个修正。',
          )}
        />
        <Num
          k="feathers"
          max={100}
          label={t('Ananke Feathers', 'Ananke Feather 数量')}
          note={t(
            'Adds 150,000 XP each. Charged once at the buy price.',
            '每根增加 150,000 XP，按买入价一次性扣费。',
          )}
        />
      </Group>
    </>
  )
}

function Pity() {
  const { s, t, change } = useUI()
  return (
    <Field
      label="Pity"
      note={t('Daemon Shard · +1% meter XP per level.', 'Daemon Shard · 每级 +1% RNG Meter XP。')}
    >
      <span className="stepper">
        <button
          type="button"
          aria-label={t('Decrease Pity', '降低 Pity')}
          disabled={s.pity <= 0}
          onClick={() => change({ pity: s.pity - 1 })}
        >
          <IconMinus />
        </button>
        <Numeric
          value={s.pity}
          label={t('Pity level', 'Pity 等级')}
          max={10}
          onChange={(pity) => change({ pity })}
        />
        <button
          type="button"
          aria-label={t('Increase Pity', '增加 Pity')}
          disabled={s.pity >= 10}
          onClick={() => change({ pity: s.pity + 1 })}
        >
          <IconPlus />
        </button>
      </span>
    </Field>
  )
}

function ModifierFields() {
  const { g, s, page, t, change, global, show, feeds, item, boss, floor } = useUI()
  const { dye, known, year, rate } = dyeEffect(feeds.market, page, boss, floor, s)
  return (
    <>
      <Field
        label={t('Optimize for', '优化目标')}
        note={t('Long term values XP carried into future runs.', '长期策略会考虑留给后续使用的 XP 价值。')}
      >
        <Select
          label={t('Optimize for', '优化目标')}
          value={g.objective}
          options={[
            ['long', t('Long term', '长期收益')],
            ['next', t('Next action', '本次收益')],
          ]}
          onChange={(objective) => global({ objective })}
        />
      </Field>
      <Pity />
      {page === 'frozen-corpses' ? (
        <Frozen />
      ) : page === 'slayer' ? (
        <Slayer />
      ) : page === 'experimentation' ? (
        <Experiments />
      ) : page === 'catacombs' ? (
        <Dungeons />
      ) : (
        <Nucleus />
      )}
      <Group title={t('Meter & other effects', 'RNG Meter 和其他效果')}>
        <Num
          k="juice"
          max={100}
          label={t('RNG Juice to use', 'RNG Juice 用量')}
          note={
            t('Owned, one-time bonus', '消耗库存，一次性增加进度') +
            ' · +' +
            s.juiceXP.toLocaleString('en-US') +
            t(' XP per bottle', ' XP / 瓶')
          }
        />
        {s.juice > 0 && <Num k="juiceXP" label={t('XP per Juice', '每瓶 RNG Juice 增加的 XP')} />}
        {g.objective === 'long' && (
          <Field
            label={t('Planning horizon', '规划长度')}
            note={t('Number of future opportunities, including this one.', '预估将遇到的机会次数，含本次。')}
          >
            <Select
              label={t('Planning horizon', '规划长度')}
              options={[8, 32, 64, 128].map((v) => [v, String(v)])}
              value={s.planLength}
              onChange={(planLength) => change({ planLength })}
            />
          </Field>
        )}
        {(page === 'frozen-corpses' || page === 'crystal-nucleus') && (
          <Switch
            k="bonusGuarantee"
            label={t('Extra roll at full meter', 'RNG Meter 满时额外抽取一次')}
            note={t(
              'Off assumes a guaranteed reward replaces a normal roll.',
              '关闭时，假设必得的物品替代一次正常抽取。',
            )}
          />
        )}
        {dye && (
          <Field
            label={t('Vincent’s dye rotation', 'Vincent 的 Dye 轮换')}
            note={
              item(dye) +
              ' · ' +
              (known
                ? t('Wiki, Year ', 'Wiki，第 ') + year + t('', ' 年')
                : t('Current year unavailable. Auto assumes 1×.', '当年度数据缺失，自动模式按 1 倍计。'))
            }
          >
            <Select
              label={t('Dye multiplier', 'Dye 概率倍率')}
              value={s.autoDye ? 0 : s.dye}
              options={[
                [0, t('Auto', '自动') + ' · ' + rate + '×'],
                [1, '1×'],
                [2, '2×'],
                [3, '3×'],
              ]}
              onChange={(v) => change({ autoDye: v === 0, dye: v || 1 })}
            />
          </Field>
        )}
        <Num
          k="extraCost"
          label={t('Additional cost', '每次额外成本')}
          note={t('Coins per action, including consumables or time.', '按单次计算，可计入消耗品或时间成本。')}
        />
        <Num
          k="extraLoot"
          label={t('Additional income', '每次额外收入')}
          note={t('Coins per action from unlisted rewards.', '其他未列出的奖励折算为金币。')}
        />
      </Group>
      <button className="link-row" type="button" onClick={() => show('market')}>
        <IconCoins />
        {t('Market prices, taxes & fees', '市场价格、税费与手续费')}
      </button>
    </>
  )
}

export function Modifiers({ inline = false }: { inline?: boolean }) {
  const { page, boss, s, t, change, reset, close, presetBackup: backup, rememberPreset } = useUI()
  const on = bonusPreset(page, boss, true)
  const off = bonusPreset(page, boss, false)
  const apply = (patch: Partial<Settings>) => {
    // Keep the original setup when comparing on, off and back to on.
    if (!backup) rememberPreset(previousBonuses(s, patch))
    change(patch)
  }
  const active = (patch: Partial<Settings>) =>
    Object.entries(patch).every(([key, v]) => s[key as keyof Settings] === v)
  const title = t('Modifiers', '加成设置')
  const shortcuts = (
    <div className="presets">
      <div role="group" aria-label={t('Bonus presets', '加成预设')}>
        <button type="button" aria-pressed={active(on)} onClick={() => apply(on)}>
          {t('All on', '全部开启')}
        </button>
        <button type="button" aria-pressed={active(off)} onClick={() => apply(off)}>
          {t('All off', '全部关闭')}
        </button>
        <button
          type="button"
          disabled={!backup}
          onClick={() => {
            if (backup) change(backup)
            rememberPreset()
          }}
        >
          <IconArrowBackUp />
          {t('Undo', '撤销')}
        </button>
      </div>
      <p className="note">
        {t(
          'Max or zero perk levels. Personal stats and costs stay as entered.',
          '加成等级设为最高或归零，个人属性与成本输入保持不变。',
        )}
      </p>
    </div>
  )
  const resetButton = (
    <button
      className="text-button reset"
      type="button"
      onClick={() => {
        reset()
        rememberPreset()
      }}
      title={t('Keep stored XP and market settings', '保留已存 XP 和市场设置')}
      aria-label={t('Reset modifiers', '重置加成')}
    >
      <IconRotateClockwise size={17} />
      {t('Reset', '重置')}
    </button>
  )
  if (inline)
    return (
      <aside className="frame panel mod-panel" aria-label={title}>
        <header className="panel-header">
          <h2 className="pixel">
            <IconAdjustmentsHorizontal />
            {title}
          </h2>
          {resetButton}
        </header>
        {shortcuts}
        <div
          className="modifier-scroll"
          tabIndex={0}
          role="region"
          aria-label={t('Activity settings', '玩法设置')}
        >
          <Inline.Provider value>
            <ModifierFields />
          </Inline.Provider>
        </div>
      </aside>
    )
  return (
    <Dialog
      title={title}
      footer={
        <>
          {resetButton}
          <button className="action" type="button" onClick={close}>
            <IconCheck size={18} />
            {t('Done', '完成')}
          </button>
        </>
      }
    >
      {shortcuts}
      <ModifierFields />
    </Dialog>
  )
}
