import { IconCoins, IconCheck } from '@tabler/icons-react'
import { useUI } from './context'
import { Field, Select, Dialog } from './components'
import { Group, Num, Switch, PerkField } from './SettingsControls'

export function Costs() {
  const { page, s, g, t, floor, change, show, close } = useUI()
  return (
    <Dialog
      wide
      title={t('Advanced strategy settings', '高级策略设置')}
      footer={
        <button className="action" type="button" onClick={close}>
          <IconCheck size={18} />
          {t('Done', '完成')}
        </button>
      }
    >
      {page === 'frozen-corpses' ? (
        <Group open icon="SKELETON_KEY" title={t('Keys & Forge', '钥匙与 Forge')}>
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
          <Num
            k="powder"
            digits={3}
            label={t('Coins per Glacite Powder', '每份 Glacite Powder 估值')}
            note={t('Personal value of non-tradable powder', '无法交易，按个人估值计入收益')}
          />
        </Group>
      ) : page === 'crystal-nucleus' ? (
        <>
          <Group open icon="JUNGLE_KEY" title={t('Crystal costs', 'Crystal 成本')}>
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
          <Group icon="HOTM" title={t('Powder values', 'Powder 估值')}>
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
      ) : page === 'catacombs' ? (
        <>
          <Group open icon="DUNGEON_CHEST_KEY" title={t('Chest rules & costs', '开箱规则与成本')}>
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
          <Group icon="ANVIL" title={t('Weapon & armor upgrades', '武器和盔甲升级')}>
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
        </>
      ) : page === 'experimentation' ? (
        <>
          <Group open icon="EXP_BOTTLE" title={t('Resets & XP costs', '重置与经验成本')}>
            {g.objective === 'long' && (
              <Switch
                k="allowAnankeLoss"
                label={t('Allow Ananke payback on later boards', '允许 Ananke 跨局回本')}
                note={t(
                  'By default, feathers must increase this board’s expected net coins. Enable to let future XP savings offset a loss now.',
                  '默认只在羽毛能提高本局预期净收益时使用。开启后，允许用结余 XP 在后续实验中节省的费用抵消本局亏损。',
                )}
              />
            )}
            {s.reset > 0 && (
              <>
                <Switch
                  k="bitsMarket"
                  label={t('Market value of Bits', 'Bits 按市场估值')}
                  note={t('One Kismet Feather per 1,350 Bits', '按 1,350 Bits 兑换 1 根 Kismet Feather 估值')}
                />
                {!s.bitsMarket && (
                  <Num k="pricePerBit" digits={2} label={t('Coins per Bit', '每个 Bit 估值')} />
                )}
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
                  note={t(
                    'Your total effective XP per bottle divided by base XP.',
                    '每瓶实际经验除以基础经验。',
                  )}
                />
              </>
            )}
          </Group>
          <Group icon="ANANKE_FEATHER" title={t('Reward rates', '奖励概率')}>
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
                'Enter an assumed rate. At zero, confirm below to model a known 0% chance.',
                '可填写假设概率。若要明确按 0% 计算，请打开下方开关。',
              )}
            />
            {!s.lowerUltra && (s.stake === 3 || s.stake === 4) && (
              <Switch
                k="assumeZeroUltra"
                label={t('Assume a 0% pool rate', '假设奖励池概率为 0%')}
                note={t(
                  'Off marks the rate as unknown. In both cases the calculation includes guarantees and any individual rates you set.',
                  '关闭时将概率标为未知。两种情况下都计算保底以及你单独填写的物品概率。',
                )}
              />
            )}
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
          </Group>
        </>
      ) : null}
      <Group icon="JUICE" title={t('Meter rules & top-ups', 'RNG Meter 规则与额外 XP')} open>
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
        {page === 'slayer' && (
          <Switch
            k="slayerOverflow"
            label={t('Keep boosted copies at full meter', '满进度时保留倍率溢出')}
            note={t(
              'Unconfirmed rule. At full XP the model guarantees at least one pack. By default it uses the natural expected count. Enable to simulate 3× that count, still spending XP only once.',
              '保底时是否保留倍率尚未证实。默认按自然期望份数计算，至少一份。开启后模拟三倍自然期望，仍至少一份且只扣一次 XP。',
            )}
          />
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
      </Group>
      <Group icon="COINS" title={t('Additional costs & income', '额外成本与收入')} open>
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
    </Dialog>
  )
}
