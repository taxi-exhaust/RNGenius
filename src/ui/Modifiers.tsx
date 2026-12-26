import { Group, HeldCrystals, Num, Switch, PerkField, Inline } from './SettingsControls'
import { IconRotateClockwise, IconArrowBackUp, IconPlus, IconMinus } from '@tabler/icons-react'
import { bonusPreset, previousBonuses } from '../domain/boosts'
import { loot, roman } from '../domain/data'
import { fairChance, frozenCrystals } from '../domain/pools'
import { type Settings } from '../domain/settings'
import { useUI } from './context'
import { dyeEffect } from '../market/rotation'
import { Field, Select, Numeric, Sprite } from './components'
import { chance, number } from './language'

function Frozen() {
  const { s, t } = useUI()
  return (
    <>
      <HeldCrystals ids={frozenCrystals} />
      <Group open icon="FROZEN" title={t('Corpse rewards', 'Frozen Corpses 奖励')}>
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
      </Group>
      <Group icon="PICKAXE" title={t('Mineshaft encounters', 'Mineshaft 出现概率')}>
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
  const { t } = useUI()
  return (
    <>
      <Group open icon="CRYSTAL" title={t('Nucleus loot rolls', 'Crystal Nucleus 抽取次数')}>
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
    </>
  )
}
function Slayer() {
  const { s, boss, t, change } = useUI()
  const vamp = boss === 4
  const tiers = loot.slayers[boss].tiers.length
  return (
    <>
      <Group open icon="SWORD" title={t('Slayer profile', 'Slayer 设置')}>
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
      </Group>
      <Group open icon="SLAYER" title={t('Quest costs', '任务成本')}>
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
        {s.bitsEligible && <Num k="pricePerBit" digits={2} label={t('Coins per Bit', '每个 Bit 估值')} />}
      </Group>
      <Group icon="AATROX" title={t('Aatrox perks', 'Aatrox 加成')}>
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
      <Group open icon="TREASURE" title={t('Reward quality', '奖励品质')}>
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
      <Group icon="PAUL" title={t('Paul perks', 'Paul 加成')}>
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
  const { s, t } = useUI()
  return (
    <>
      <Group open icon="EXPERIMENTATION" title={t('XP per Superpairs board', '每次 Superpairs 经验')}>
        <Num
          k="wisdom"
          max={10000}
          digits={1}
          label="Enchanting Wisdom"
          note={t(
            'Boosts Enchanting XP before conversion. Exclude Guardian.',
            '先加成附魔技能经验，再折算进度。这里请扣除 Guardian 加成。',
          )}
        />
        <Num
          k="guardian"
          max={100}
          label={t('Guardian level · Epic or higher', 'Guardian 等级 · Epic 及以上')}
          note={t(
            'Adds ' +
              number(s.guardian * 0.3) +
              ' Wisdom. Total Wisdom ' +
              number(s.wisdom + s.guardian * 0.3) +
              '.',
            '提供 ' +
              number(s.guardian * 0.3) +
              ' 点 Wisdom，合计 ' +
              number(s.wisdom + s.guardian * 0.3) +
              ' 点。',
          )}
        />
        <Num
          k="skillXP"
          max={10000}
          unit="%"
          digits={2}
          label={t('Other skill XP boosts', '其他技能经验加成')}
          note={t(
            'For temporary bonuses, such as an event that boosts all XP. Leave at 0% otherwise. Derpy is counted separately.',
            '例如限时活动的全经验加成。无额外加成时填 0%，Derpy 单独计算。',
          )}
        />
        <Num
          k="pairXP"
          label={t('Base XP from pairs', '配对额外基础经验')}
          note={t(
            'Enter the average Pairs reward before boosts. Exclude Stakes and add-on games.',
            '填 Pairs 一项的加成前均值。已计入档位奖励（Stakes），请勿加入前置小游戏经验。',
          )}
        />
      </Group>
      <Group open icon="PET_GUARDIAN_LEGENDARY" title={t('Superpairs rewards', 'Superpairs 奖励')}>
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
      </Group>
    </>
  )
}

function Pity() {
  const { s, t, change } = useUI()
  return (
    <Field
      label={
        <span className="item-label">
          <Sprite id="PITY" size={32} />
          Pity
        </span>
      }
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
  const { page, s, t, change, feeds, item, boss, floor } = useUI()
  const { dye, known, year, rate } = dyeEffect(feeds.market, page, boss, floor, s)
  return (
    <>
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
      {dye && (
        <Group icon={dye} title={t('Dye rotation', 'Dye 轮换')}>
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
        </Group>
      )}
    </>
  )
}
export function Modifiers() {
  const { page, boss, s, t, change, reset, presetBackup: backup, rememberPreset } = useUI()
  const on = bonusPreset(page, boss, true)
  const off = bonusPreset(page, boss, false)
  const apply = (patch: Partial<Settings>) => {
    // Keep the original setup when comparing on, off and back to on.
    if (!backup) rememberPreset(previousBonuses(s, patch))
    change(patch)
  }
  const active = (patch: Partial<Settings>) =>
    Object.entries(patch).every(([key, v]) => {
      if (key === 'locks' && patch.locks)
        return s.locks.length === patch.locks.length && patch.locks.every((id) => s.locks.includes(id))
      return s[key as keyof Settings] === v
    })
  const shortcuts = (
    <div
      className="presets"
      title={
        page === 'frozen-corpses'
          ? t(
              'Also selects or clears all five held Crystals. Mayor perks stay unchanged. Undo restores your original choices.',
              '同时勾选或清空五种已持有的 Crystal。市长加成保持不变。撤销可恢复原来的选择。',
            )
          : t(
              'Max or zero perk levels. Mayor perks, personal stats and costs stay as entered.',
              '加成等级设为最高或归零，市长加成、个人属性与成本输入保持不变。',
            )
      }
    >
      <div role="group" aria-label={t('Bonus presets', '加成预设')}>
        <button className="plain-btn" type="button" aria-pressed={active(on)} onClick={() => apply(on)}>
          <span className="crisp">{t('All on', '全部开启')}</span>
        </button>
        <button className="plain-btn" type="button" aria-pressed={active(off)} onClick={() => apply(off)}>
          <span className="crisp">{t('All off', '全部关闭')}</span>
        </button>
        <button
          className="plain-btn"
          type="button"
          disabled={!backup}
          onClick={() => {
            if (backup) change(backup)
            rememberPreset()
          }}
        >
          <IconArrowBackUp />
          <span className="crisp">{t('Undo', '撤销')}</span>
        </button>
        <button
          className="plain-btn reset"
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
      </div>
    </div>
  )
  return (
    <>
      {shortcuts}
      <div className="modifier-scroll">
        <Inline.Provider value>
          <ModifierFields />
        </Inline.Provider>
      </div>
    </>
  )
}
