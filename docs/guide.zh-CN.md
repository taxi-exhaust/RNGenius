# 玩家指南

[English](guide.md) · 简体中文 · [首页](../README.zh-CN.md) · [打开 RNGenius](https://taxi-exhaust.github.io/RNGenius/zh-CN/) · [各玩法指南](activities.zh-CN.md)

[开始计算](#开始计算) · [看懂结果](#看懂结果) · [何时换目标](#何时换目标) · [比较物品](#比较物品) · [核对行情](#核对行情) · [保存设置](#保存设置)

## 开始计算

以 [Catacombs M3](https://taxi-exhaust.github.io/RNGenius/zh-CN/catacombs/?floor=M3) 为例。填入评分和 `/rngmeter` 显示的 XP，核对「加成设置」。目标选「自动」来比较物品。

[![Catacombs 选 M3，本轮评分填 300，已存 XP 填 1,200。右侧选择自动、长期收益和 32 次通关。](qa/m3-setup.zh-CN.webp)](qa/m3-setup.zh-CN.webp)

在「策略设置」中，只刷这局选「本次收益」，继续刷选「长期收益」。示例按内置行情规划接下来的 32 局。

手机上点齿轮旁的滑杆打开「设置」。在「加成设置」和「策略设置」之间切换时，面板会随当前设置项的多少收缩或伸长。面板占满屏幕后，在面板内滚动即可看到其余选项。

「全部开启」「全部关闭」和「撤销」都不会改变市长加成选项。比较不同配置时，请单独核对市长加成。

<details>
<summary>手机设置入口（展开看图）</summary>

<a href="qa/guide-mobile.zh-CN.webp"><img src="qa/guide-mobile.zh-CN.webp" width="414" alt="点齿轮旁的滑杆打开设置。「价格设置」位于「加成设置」和「策略设置」两个标签上方。" /></a>

</details>

## 看懂结果

在游戏里按「当前建议」选目标。如果建议保留 XP，就把目标留空，仍然有机会获得普通掉落。

[![当前选 Recombobulator 3000。本次净收益约 75.5 万金币，加上 XP 的未来价值约 9.4 万，合计约 84.9 万。](qa/guide-advice.zh-CN.webp)](qa/guide-advice.zh-CN.webp)

这局预计净赚 **75.5 万金币**。算上 XP 的未来价值，合计约 **84.9 万**。点总额可看明细。

## 何时换目标

金线标出当前 XP。图中 **1,200 XP** 选 Recombobulator 3000，到 **2,408 XP** 就换 First Master Star，无需等到 100%。

[![M3 分段图。2,408 XP 换目标，6,648 XP 开始留空攒 XP，11,850 XP 保底出现 First Master Star。](qa/m3-switch.zh-CN.webp)](qa/m3-switch.zh-CN.webp)

点「局部放大」或打开「全部区间」可预览。**点选区间或拖动金线会改写已存 XP**。图表可能隐藏短区间，以「当前建议」为准。

### 已经 100% 了，为什么还建议选原来的物品？

「自动」模式以每 XP 保底净收益最高的物品为 100% 基准。如果此时其他选择仍更划算，可以看虚线右侧的下一次保底建议。即使超过最后一张卡片的数值，也请按实际进度填写「已存 XP」。

[![M6 关闭全部加成。6,770 XP 时进度为 100%，仍建议选 Fourth Master Star。最后一张卡片建议在 6,908 XP 时选 Recombobulator 3000。](qa/m6-switch.zh-CN.webp)](qa/m6-switch.zh-CN.webp)

按内置行情计算 32 次通关的收益，**6,770 XP** 时继续选 Fourth Master Star，到 **6,908 XP（102.04%）** 再换 Recombobulator 3000。行情和设置变化时，切换点也会变化。

## 比较物品

点右上角的行情按钮打开排行，旁边的刷新按钮可更新报价。无论「物品价格」选「近期」还是「实时」，顶部都显示行情刷新状态和 Bazaar 行情时间。

<a href="qa/guide-toolbar.zh-CN.webp"><img src="qa/guide-toolbar.zh-CN.webp" width="414" alt="右上角的已存行情按钮打开排行，圆形箭头刷新行情。" /></a>

看「策略增益」。图中选 Recombobulator 3000 比留空预计多赚 **3.59 万**。负数表示留空更划算。

[![点物品名查看详情。三件物品的策略增益依次为 +35.9k、+18.4k 和 −16.6k。](qa/guide-ranking.zh-CN.webp)](qa/guide-ranking.zh-CN.webp)

点物品名，再选「设为 RNG Meter 目标」，就能单独比较选它和留空的收益。

## 核对行情

### 选「近期」还是「实时」？

在「加成设置」和「策略设置」上方的[「价格设置」](qa/strategy.zh-CN.webp)中，先选「物品价格」来源，再分别设置买入和卖出方式。下图使用「实时」行情，即时买入、挂单卖出。所有玩法、楼层、Boss 难度和 Superpairs 档位共用这三项设置。

<a href="qa/guide-price-mode.zh-CN.webp"><img src="qa/guide-price-mode.zh-CN.webp" width="414" alt="在「价格设置」中，「物品价格」选「实时」，「买入」选「即时」，「卖出」选「挂单」。" /></a>

- **近期**（默认）使用中位价，通常取最近 48 小时的数据。Bazaar 买卖使用同一税前单价。拍卖行卖出时仍按设置扣除手续费和快速出售折让。
- **实时**使用最新可用的 Bazaar 订单和拍卖行一口价（BIN）。想看当前买卖差价和挂单量对收益的影响，可切换到此模式。

某件物品缺少近期价格时，会改用该物品的实时行情。实时行情也不可用时，再用已存或内置行情。开启 NPC 收购价比较后，两种模式都会考虑卖给 NPC。用「缺失报价」检查缺少的成本或按零价计算的掉落。

打开计算器或点击「刷新价格」都会更新实时行情。获取近期价格后的一小时内，刷新页面或手动刷新都会沿用这份报价。满一小时后不会自动刷新。

两种模式下都可以点[「目标排行与市场行情」](qa/market.zh-CN.webp)右下角的链接，查看近期价格的数据来源。

### 如何手动修改报价？

在排行里修改「买入价」并按回车。例如，把 Recombobulator 3000 的买入价改为 `10M`，按 1.25% 的 Bazaar 税率计算，「卖出实收」会自动更新为 `9.88M`。拍卖行物品会以手填买价作为一口价，按设置扣除手续费和快速出售折让。开启 NPC 比价后，还会比较卖给 NPC 的收益。

[![把 Recombobulator 3000 的买入价改为 10M，扣税后的卖出实收自动更新为 9.88M。](qa/guide-price.zh-CN.webp)](qa/guide-price.zh-CN.webp)

想固定扣费后到手的金额，可以直接修改「卖出实收」。手填的实收优先，即使填 `0` 也会保留。**清空「卖出实收」或点回转箭头**，实收就会重新按手填买价计算。再清空「买入价」即可恢复行情。手动报价全站通用，刷新后仍保留。

## 保存设置

XP 保存在本机浏览器中。不同楼层、不同 Boss 分开保存。同一 Boss 的各 Tier 共用 XP，Superpairs 各档位也共用 XP。[M4 链接](https://taxi-exhaust.github.io/RNGenius/zh-CN/catacombs/?floor=M4)只分享楼层。

**每局结束后手动更新 XP**，把用过的 RNG Juice 数量清零。若在计算器里添加 Juice，已存 XP 填使用前的余额。

[数据来源与致谢](credits.zh-CN.md) · [反馈问题](../CONTRIBUTING.zh-CN.md#反馈问题)
