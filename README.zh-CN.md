# RNGenius

[English](README.md) · 简体中文

**[打开计算器](https://taxi-exhaust.github.io/RNGenius/)** · [玩家指南](docs/guide.zh-CN.md) · [各玩法指南](docs/activities.zh-CN.md)

在 Hypixel SkyBlock 里，RNG Meter 现在选哪件物品最划算？要不要先留空攒 XP？RNGenius 会根据你的进度、加成和市场行情比较各个选择的预期净收益，并标出何时切换目标。

## 开始下一局前

1. **选择玩法**。从下表进入计算器，点右上角 **EN → 简体中文**。在游戏里用 `/rngmeter` 查看进度，填入**已存 XP**，再到**加成设置**核对属性和加成。手机上点顶部的滑杆图标打开**设置**。
2. **选择策略**。在**策略设置**中保留**自动**，让计算器比较所有可选物品。准备连续刷就选**长期收益**，只关心这一局就选**本次收益**。
3. **按当前建议操作**。在游戏里选中推荐物品。如果建议保留 XP，就把目标留空。打完后，按游戏里的实际余额更新 XP。

| 进入玩法                                                                    | 想解决的问题                                                                 |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [Frozen Corpses](https://taxi-exhaust.github.io/RNGenius/frozen-corpses/)   | [先开哪具尸体，哪些可以跳过？](docs/activities.zh-CN.md#frozen-corpses)      |
| [Crystal Nucleus](https://taxi-exhaust.github.io/RNGenius/crystal-nucleus/) | [跑一轮的材料要花多少钱？](docs/activities.zh-CN.md#crystal-nucleus)         |
| [Catacombs](https://taxi-exhaust.github.io/RNGenius/catacombs/)             | [保留首抽，还是用 Kismet Feather 重抽？](docs/activities.zh-CN.md#catacombs) |
| [Slayer](https://taxi-exhaust.github.io/RNGenius/slayer/)                   | [按我的等级和 Boss 难度，可以选哪些掉落？](docs/activities.zh-CN.md#slayer)  |
| [Experiments](https://taxi-exhaust.github.io/RNGenius/experimentation/)     | [买几根 Ananke Feather 划算？](docs/activities.zh-CN.md#experiments)         |

## 进度条和当前建议显示不同物品，该选哪个？

看**当前建议**。下图的 [M3 示例](https://taxi-exhaust.github.io/RNGenius/catacombs/?floor=M3)使用 300 分、内置行情和默认的 32 次通关计划。已有 1,200 XP 时，这局先选 **Recombobulator 3000**。**First Master Star** 的保底门槛决定了进度条的 100% 刻度。图中建议到 2,408 XP 再换成它。行情和设置变化后，切换点也可能改变。

![M3 当前建议和 XP 分段图，显示何时从 Recombobulator 3000 切换到 First Master Star](docs/qa/m3.zh-CN.png)

修改输入后，计算器会立即重新计算。进入网站时会更新一次行情，之后需要手动点**刷新**。收益是估算值，花钱前建议先[核对报价、查看收益明细](docs/guide.zh-CN.md)。

无需登录或提供 API 密钥。XP 和设置保存在本机浏览器中。选目标、买卖物品都需要你在游戏里操作。

## 致谢与反馈

由 [taxi-exhaust](https://github.com/taxi-exhaust) 开发，数据来自 [Hypixel API](https://api.hypixel.net/) 和 [Hypixel SkyBlock Wiki 社区](https://hypixelskyblock.minecraft.wiki/w/RNG_Meters)。本项目为玩家自制工具，与 Hypixel 或 Mojang 无关联。

[数据来源与致谢](docs/credits.zh-CN.md) · [代码许可（AGPL-3.0-only）](LICENSE) · [反馈问题](https://github.com/taxi-exhaust/RNGenius/issues) · [参与贡献](CONTRIBUTING.zh-CN.md)
