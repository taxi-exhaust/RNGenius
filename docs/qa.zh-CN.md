# 界面检查

[English](qa.md) · 简体中文 · [贡献指南](../CONTRIBUTING.zh-CN.md)

[Frozen Corpses](#frozen-corpses) · [Crystal Nucleus](#crystal-nucleus) · [Catacombs](#catacombs) · [Slayer](#slayer) · [Experiments](#experiments)

快速检查时，先试试页面跳转、调整 XP 和修改价格。若改动涉及某个玩法，再核对对应示例。部分截图来自早期版本，数值以本文列出的预期结果为准。

## 复现示例

1. 启动本地构建，使用全新的浏览器配置。打开页面前，先在开发者工具中屏蔽发往 `api.hypixel.net`、`sky.coflnet.com` 和 `hypixelskyblock.minecraft.wiki` 的请求，保留对本地服务的访问。
2. 除非步骤中另有说明，使用[内置行情](../src/data/snapshot.json)和默认设置。**已存行情**也可能来自浏览器缓存。使用全新配置可以避免旧报价、XP 和自定义价格干扰测试。
3. 每个玩法从默认配置开始。自定义价格会影响其他玩法，测试后请清空。也可运行[浏览器测试](../tests/browser.mjs)，用模拟的行情数据复查。

## 导航、布局与键盘

- 分别打开[桌面](qa/start.webp)和[手机](qa/start-mobile.webp)的玩法选择页，首次访问应显示英文。选择 Catacombs → M4，点击站点标志。浏览器后退应恢复 M4，前进应返回选择页，重新访问站点根目录应恢复 M4。直接打开 `catacombs/?floor=F7` 应选中 F7。让焦点落在 **?** 上并按回车，焦点应回到玩法选择区。
- 在 [1536 px](qa/workspace.webp) 宽的窗口中，从 Catacombs 向下滚动到行情表，顶栏和两侧面板应保持原位。在 [390 px](qa/mobile.webp) 宽的窗口中，检查五个标签是否等宽、长物品名和价格是否清晰、页面是否出现横向滚动条。切换为简体中文后刷新，控件应保持中文，游戏名称应保留英文。
- 窗口宽度达到 1024 px 时，右侧面板默认显示**加成设置**。在较窄的窗口中点[设置按钮](qa/guide-mobile.zh-CN.webp)，打开[设置面板](qa/settings.webp)。让焦点落在标签上，用左右方向键切换，按 Home 进入**加成设置**，按 End 进入[策略设置](qa/strategy.zh-CN.webp)。
- **价格设置**应始终位于两个标签上方。在桌面和手机上，价格设置标题栏和下方标签栏都应高 52 px，使用相同的字体，标题旁不显示适用范围。在较高的窗口中来回切换标签，下方面板应随当前设置项的多少收缩或伸长。降低窗口高度后，应能滚动到最后一项设置。
- 滚动到页面中部，依次打开[推荐依据](qa/reason.webp)和**计算方式**，按两次 Esc。弹窗应依次关闭，焦点逐次返回，页面保持原位。
- 横向移动鼠标，应只有背景移动。在**显示设置**中关闭背景视差并调整亮度，刷新后检查两项设置。先开启动画切换玩法，再启用系统的减少动态效果设置，此时动画和视差应暂停。[动效测试](../tests/motion.mjs)和[字体测试](../tests/pixels.mjs)分别检查时序和渲染。

## XP 与行情

1. 在 [Frozen Corpses](qa/desktop.webp) 中把 **Pity** 设为 3，在**已存 XP**中输入 `1125000.5`，刷新后小数应保留。在四条色带中的任意一条上拖动金线，再按方向键调整 1 XP。放大后检查金线是否仍对齐。
   要复现[密集图表](qa/dense.webp)，把 XP 调回 `1125000.5`，将 **Pity** 设为 10，选择**本次收益**，开启**主图预选同一目标**，把**丢弃短区间**设为 0%。检查四条色带上的金线是否仍对齐。
2. 分别点击策略卡、区间箭头和[全部区间](qa/guide.webp)中的一行。每次操作都应保存所选区间的起点 XP，并更新建议、收益和排行。仅点击**局部放大**应保留原 XP。
3. 点击行情时间，进入[目标排行与市场行情](qa/market.zh-CN.webp)。搜索排在前 10 名之外的物品。清空搜索后，用回车触发**显示全部**，焦点应移至第 11 项。排序后仍应显示全部结果，点击**收起**恢复前 10 项。
4. 搜索 Shattered Locket，将**买入价**设为 `12.5M`，按回车。使用默认税费和即时卖出时，**卖出实收**应更新为 `11.8M`（11,760,050 金币）。将**卖出实收**设为 `0`，按 Tab。输入负买价应出现错误提示，按 Esc 应恢复为 `12.5M`。清空**买入价**后，**卖出实收**应保持为 `0`。再恢复卖价并清空搜索。
5. 在**其他物品**中打开 [Suspicious Scrap](qa/ordinary.webp)，应能看到四个来源，且无法锁定为目标。**仅成本**表示只用于计算成本的物品。在 Experiments 中将 Grand Experience Bottle **未公布**的获得概率改为 27.5%，取消自定义后应恢复为**未公布**。

### 近期与实时价格

在桌面和手机上，等实时行情刷新完成后，进入「价格设置 → 物品价格」，切换「近期」和「实时」。加载近期价格时和加载完成后，顶部行情文字、时间和提示都应保持不变。分别用中英文确认近期价格的来源链接在两种模式下都位于「目标排行与市场行情」右下角，搜索无结果时也应显示。

将「买入」设为「挂单」，「卖出」设为「即时」。切换玩法、楼层、Boss 难度和 Superpairs 档位，再刷新页面，两项选择都应保留。检查后将买卖都恢复为「即时」。

以下检查使用[浏览器测试](../tests/browser.mjs)中的模拟行情和时钟。

1. 在 Frozen Corpses 中，「物品价格」应默认选中「近期」，Suspicious Scrap 的买入价应为 `150k`。切换到「实时」后，买入价应改变。刷新页面，Frozen Corpses 和 Crystal Nucleus 都应使用「实时」。
2. 回到 Frozen Corpses，选中「近期」。过 59 分钟后重新加载页面并点击「刷新价格」，实时行情应更新，近期价格请求仍应只有一次。满一小时后，确认再次手动刷新前没有新请求。
3. 再次刷新价格后，Suspicious Scrap 的买入价应为 `160k`。模拟行情没有提供 Shattered Locket 的近期价格，它的买入价应继续使用实时一口价 `600M`。

## Frozen Corpses

- 在**长期收益**下输入 2,486,200 XP，应只开 Lapis。[每具平均收益](qa/overview.webp)中跳过的尸体按零计。检查四张**开启收益**卡片。[Tungsten](qa/profit.webp) 本次约亏 65.3 万金币，XP 价值约增加 53.4 万金币。达到 2,500,000 XP 时，应建议从 Vanguard 领取 Shattered Locket。
- 选**本次收益**，输入 20,000 XP。打开[单次 Mineshaft 开启规划](qa/mineshaft.webp)，填入 Lapis、Umber 和 Tungsten 各一具。开启 Lapis 后，**已命中**分支应显示 500 XP，**未命中**应显示 20,500 XP。普通矿井最多四具，加入 Vanguard 后应仅剩一具 Vanguard。关闭规划后已存 XP 应仍为 20,000。
- 在**本次收益**下开启**主图预选同一目标**。输入 80,000 XP，将[丢弃短区间](qa/short-intervals.webp)从 0% 改为 2%。图上当前卡片的起点应变为 80,000 XP，实际操作仍为**领取 Refined Umber**，完整区间仍为 60,000–99,999 XP，收益保持不变。
- 在[**加成设置 → 已持有的 Crystal**](qa/crystals.zh-CN.webp)中选中 Onyx，计数应为 1/5。依次点击**全部开启**、**全部关闭**和**撤销**，计数应依次变为 5/5、0/5 和 1/5。

## Crystal Nucleus

在 Crystal Nucleus 的**策略设置 → Sapphire 水晶获取方式**中分别选两种材料。选择**最低成本**时，应采用 6 种 Automaton 零件和 Precursor Apparatus 中更便宜的方案。核对每次成本。

在[**加成设置 → 已持有的 Crystal**](qa/nucleus.webp) 中只选 Ruby，计数应为 1/2。点击**全部开启**应选中两项（2/2），**全部关闭**应清空选择（0/2），**撤销**应恢复为只选 Ruby（1/2）。点击**重置**应清空两项。在手机上重复检查。Sapphire 水晶获取方式和 Frozen Corpses 的水晶选择应保持不变。

选**本次收益**，将**丢弃短区间**设为 0%。**全部区间**的起点应为 0、1、8,000、20,000、35,000、450,000 和 1,000,000 XP。7,999 XP 时应建议选择 Divan Fragment，按一次右方向键后应建议领取。将阈值从 1.2% 调到 1.21%，图上的 20,000 XP 卡片应消失，8,000 XP 处的领取建议和全部七个原始区间应保留。

## Catacombs

评分设为 300。**Dungeon Chest Key** 默认开启，开关状态分楼层保存。

- **[M3](qa/catacombs.webp)** — 关闭钥匙，将 Kismet Feather 的**买入价**设为 `1B`。在 1 XP 时，当前应选 Recombobulator 3000，100% 目标为 First Master Star。测试后清空自定义买价。
- **[M4](qa/kismet.webp)** — 锁定 [Spirit Mask](qa/mask.webp)，选**本次收益**，输入 43,950 XP。检查 [Obsidian Chest](qa/chest.webp) 和[重抽区间](qa/kismet-ranges.webp)。在 39,145–87,899 XP 内，首抽净利润低于所示门槛时才使用 Kismet。43,950 XP 时，门槛应为 115,086.05 金币，目标命中率 1.72%，扣除羽毛支出后[每次通关平均多赚 23,890.21 金币](qa/kismet-profit.webp)。切到**长期收益**并考虑 32 次通关，应建议保留首抽。
- **[F5](qa/f5-profit.webp)** — 在 19,050 XP 时，Recombobulator 3000 的命中率应为 100%。出现目标即扣除 XP，即使不开箱也会扣除。本次通关仅增加一次 300 XP。
- **[M6](qa/m6-switch.zh-CN.webp)** — 加成选「全部关闭」，目标选「自动」，选「长期收益」并考虑 32 次通关。6,770 XP（100%）和 6,907 XP 均应选 Fourth Master Star。点「下一区间」应跳到 6,908 XP（102.04%）并建议选 Recombobulator 3000。核对「全部区间」。输入 7,070 XP 后，应按实际 XP 给出建议，不高亮任何区间。锁定 Recombobulator 3000 后，图表终点应恢复为 6,770 XP。
- **[M7](qa/m7.webp)** — 锁定 Wither Catalyst，选**本次收益**，输入 5,210 XP。即使首抽已命中，Bedrock Chest 的门槛也应为 652,644.11 金币。核对[总命中率 26.42%](qa/m7-profit.webp)。改为[锁定 Necron Dye 并输入 1,000,000 XP](qa/m7-guarantee.webp)，模型应按两抽均保底计算，只扣一次 XP。

## Slayer

选择 [Revenant Horror](qa/slayer.webp)，输入 250,000 XP。100% 基准是 Scythe Blade，当前仍应建议选择 Warden Heart。选中进度条并按 End，应跳到 253,660 XP（101.46%），建议**领取 Scythe Blade**。

在**加成设置 → 任务成本**下检查**任务折扣**，切换到 Riftstalker Bloodfiend 时应显示**每个 Mote 估值**。

在 **Aatrox 加成**中，将 Pathfinder 设为「开启」、Slashed Pricing 设为「关闭」、Slayer XP Buff 设为「自动」。点击「全部开启」和「全部关闭」后，三项选择都应保持不变。将 Slayer XP Buff 改为「开启」后点击「撤销」，它应保持开启。点击「重置」后，三项都应恢复为「自动」。

在 Revenant Horror 保存 88,880 XP。切换到 Voidgloom Seraph 的 Tier III，设为 263 XP、考虑 8 次。Tier IV 应显示同样的 263 XP，考虑次数仍为默认的 32 次。依次切回，核对保存的配置。

## Experiments

选 [Metaphysical](qa/experiments.webp)，每项检查前恢复默认设置。

- **XP** — 将 Enchanting Wisdom 设为 20，Guardian 等级、Pity 与配对额外基础经验设为零。概览和明细都应显示 +480。将 Pity 设为 10 后应为 +528，再将**其他技能经验加成**设为 30% 后应为 +686.4。
- **RNG Juice** — 在**高级策略设置**中添加一瓶 10,000 XP 的 RNG Juice。将金线拖到最左侧，金线应停在 10,000 XP，已存 XP 为零。将已存 XP 设为 190,000，刷新后总进度应为 200,000 XP。
- **Ananke** — 在**本次收益**下锁定 First Strike V。选中进度条，从 199,999 XP 按一次右方向键到 [200,000 XP](qa/ananke.webp)。建议用量应从零跳到两根，[收益明细应包含一笔 65.8M 的支出](qa/ananke-profit.webp)。刷新后 XP 仍为 200,000。将**丢弃短区间**调到 30.01%，图上用两根羽毛的卡片应消失，当前读数仍应建议用两根。恢复为 1%。350,000 XP 应建议用一根，500,000 XP 应建议不用。
- **跨局回本** — 锁定 First Strike V，选**长期收益**并考虑 32 局，配对成功率设为 100%。买卖都选**挂单**，Ananke 买入价设为 `30M`，书的卖出实收设为 `110M`。**允许 Ananke 跨局回本**默认开启，0 XP 时应建议用四根。关闭后，49,999 XP 应建议不用，50,000 XP 应建议用三根。刷新后开关应保持关闭，检查后清空两项自定义价格。
