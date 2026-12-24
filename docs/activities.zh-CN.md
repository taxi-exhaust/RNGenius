# RNGenius 各玩法指南

[English](activities.md) · 简体中文 · [首页](../README.zh-CN.md) · [玩家指南](guide.zh-CN.md)

[Frozen Corpses](#frozen-corpses) · [Crystal Nucleus](#crystal-nucleus) · [Catacombs](#catacombs) · [Slayer](#slayer) · [Experiments](#experiments)

下文示例使用计算器内置的行情。部分截图中的收益数字来自旧版估算。花钱之前，请先按自己的 XP、加成和当前价格重新计算。

## Frozen Corpses

[打开 Frozen Corpses](https://taxi-exhaust.github.io/RNGenius/frozen-corpses/) · [查看四条色带](qa/desktop.webp)

**这具尸体值得用钥匙吗？** Lapis、Umber、Tungsten、Vanguard 共用一份 XP。遇到哪种尸体，就看对应的色带。

1. 在**策略设置**中勾选可以开启的尸体类型。在**已持有的 Crystal** 中选中已有的水晶，把它们移出掉落池。用掉后记得取消勾选。
2. 在**高级策略设置 → 钥匙与 Forge → 钥匙来源**中选择获取钥匙的方式。点对应的尸体可查看[钥匙保本价](qa/profit.webp)。选择**长期收益**时，即使掉落的价值低于钥匙价格，算上新增 XP 也可能值得开启。
3. 先看建议再决定是否开启。即使建议**跳过**，**开启收益**也会显示开了能赚多少。计算每具平均收益时，跳过的尸体按零收益计入。

**已经进矿井了？** 打开[**单次 Mineshaft 开启规划**](qa/mineshaft.webp)，填入剩余数量，按推荐顺序开启。普通矿井最多四具，Fairy 矿井只有一具 Vanguard。出现分支时，点**已命中**或**未命中**可以预览下一步，不会修改已存 XP。

例如，填入 2,499,500 XP，Lapis、Umber 和 Tungsten 各一具，选择**长期收益**，其他设置保持默认。建议先留空目标，开 Lapis 将 XP 补到 2,500,000，再跳过 Umber 和 Tungsten。

勾选**主图预选同一目标**后，四条色带共用一个目标，单次矿井规划仍可切换目标。锁定物品后，两处都只考虑该物品、保留 XP 或跳过。

## Crystal Nucleus

[打开 Crystal Nucleus](https://taxi-exhaust.github.io/RNGenius/crystal-nucleus/) · [查看成本设置](qa/nucleus.webp)

**跑一轮要花多少钱？** 在**策略设置 → Sapphire 水晶获取方式**中选择**最低成本**，计算器会比较六种 Automaton 零件的总价和一个 Precursor Apparatus 的价格，每轮按较低的价格扣费。习惯用其中一种方式，也可以直接指定。

- 在**高级策略设置 → Crystal 成本**中计入 Jungle Key、Goblin Egg 和 Wishing Compass 的消耗。通行费按完成次数分摊，例如一张通行证跑四轮，每轮就填票价的四分之一。
- Ruby 和 Jasper 水晶的持有情况与 Frozen Corpses 分开保存。在**加成设置**中填入额外抽取次数和概率。七种必得的 Fine Gemstone 已计入收益，即使掉率显示 100%，额外抽取仍可能增加数量。

## Catacombs

[打开 Catacombs](https://taxi-exhaust.github.io/RNGenius/catacombs/) · [直达 M4](https://taxi-exhaust.github.io/RNGenius/catacombs/?floor=M4)

**该用 Kismet Feather 重抽吗？** 选择楼层，在**本轮评分**里填入不含 Paul 加分的分数。到**加成设置**中核对**通关成功**和**达到 Class Milestone II**。在**策略设置**中开启 **Dungeon Chest Key** 后，计算器会在第二箱的利润足够支付钥匙成本时考虑购买第二箱。

1. 先看最高级的可用宝箱。计算器假设你还没看其他箱子的掉落。
2. 用掉落物品的卖出实收减去开箱费，得到首抽净利润。按实际 XP 查看 **RNG Meter** 下方的重抽门槛。如果列出两种条件，首抽看到所选目标时就用**已出目标**这一条。
3. 首抽净利润**低于**门槛才重抽。每次通关最多重抽一次，且必须选尚未开启的宝箱。恰好相等时保留首抽。门槛已经考虑了羽毛成本。

**[M4 示例](qa/kismet.webp)**　评分 300，开启钥匙，锁定 Spirit Mask，已有 43,950 XP。选择**本次收益**时，Obsidian Chest 的门槛为 115,086.05 金币。净赚 10 万就重抽，净赚 12 万就保留。改为规划 32 次通关的**长期收益**，这个例子中会建议保留首抽。

**重抽后无法恢复首抽掉落。** 即使最后不买箱，羽毛也会消耗。计算器假设两抽的掉率和保底条件相同。所选目标在最高级可用宝箱中首次出现时就会扣除 XP，两抽都出现也只扣一次。放弃购买或重抽后失去目标，都不会退还 XP。

## Slayer

[打开 Slayer](https://taxi-exhaust.github.io/RNGenius/slayer/) · [查看 Revenant Horror 配置](qa/slayer.webp)

**找不到想选的目标？** 先选正在刷的 Boss 和 Tier，再到**加成设置 → Slayer 设置**核对两项。**Slayer 等级**决定已解锁的掉落，**已击败的最高阶级**影响保底所需 XP。例如 Warden Heart 需要打 Tier V 的 Revenant Horror，且 Slayer 等级达到 VII。同一 Boss 的不同 Tier 共用 XP。

- 填写 **Magic Find** 时先扣除 Pathfinder。该加成生效时，计算器会自动加 40，总值上限为 500。**Hunting Fortune** 影响 Shard 数量。
- 在**加成设置 → 任务成本**中设置任务折扣，或填写**每个 Mote 估值**，将 Rift 任务费用和销售收入折算成金币。Booster Cookie 仍有可获得的 Bits 额度时，才计入这部分收入。
- **高级策略设置**里的**满进度时保留倍率溢出**可模拟保底时额外获得多份掉落的情况。这条规则尚未证实，使用默认估计时保持关闭即可。

## Experiments

[打开 Experiments](https://taxi-exhaust.github.io/RNGenius/experimentation/) · [查看 Superpairs 配置](qa/experiments.webp)

**该用几根 Ananke Feather？** 选择 Superpairs 档位和**当日重置**费用，再填写目标牌出现时你的**配对成功率**。保底只保证出现，仍需成功配对才能拿到奖励。

1. 在**加成设置 → 每次 Superpairs 经验**里，如果填了 Guardian 等级，输入 **Enchanting Wisdom** 时就先扣除 Guardian 加成。**配对额外基础经验**只填配对奖励加成前的 XP。档位固定奖励已自动计入，前置小游戏的 XP 不用填。
2. 按使用 RNG Juice 后、使用羽毛前的 XP 查看**当前建议**。**Ananke × 2** 表示开局前使用两根羽毛，每根增加 150,000 XP，不受 Pity 加成。点击羽毛价格可修改报价。缺少报价时，计算器不会建议购买。
3. **长期收益**默认开启**允许 Ananke 跨局回本**。关掉后，只有能提高本局预期净收益才会建议购买。**本次收益**始终只看这一局。

**[First Strike V 示例](qa/ananke.webp)**　选择 Metaphysical 和**本次收益**，设配对成功率为 100%，锁定 First Strike V。用两根羽毛可将 XP 从 200,000 补到 500,000。每根 32.9M，[收益明细](qa/ananke-profit.webp)已扣除 65.8M。若从 350,000 XP 开始，只用一根。已有 500,000 XP 时不用羽毛。

Supreme 和 Transcendent 的 Ultra-Rare 奖励池概率未知。默认估计仍计入保底和你逐项填写的概率。要计入池中其他物品的自然掉落，可以在**高级策略设置 → 奖励概率**填写自己的估计值。
