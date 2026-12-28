# RNGenius | SkyBlock RNG Calculator

[English](README.md) · 简体中文 | **[打开计算器](https://taxi-exhaust.github.io/RNGenius/zh-CN/)** · [玩家指南](docs/guide.zh-CN.md) · [各玩法指南](docs/activities.zh-CN.md)

在 Hypixel SkyBlock 里，RNG Meter 现在选什么最划算，什么时候该换目标或留空攒 XP？RNGenius 根据 Bazaar 和 Auction House 的行情比较各个目标的预期净收益。调整已存 XP 和加成时，推荐策略会实时更新。

[![打开 RNGenius，从开始页的五张卡片中选择玩法](docs/qa/start.zh-CN.webp)](https://taxi-exhaust.github.io/RNGenius/zh-CN/)

[Frozen Corpses](https://taxi-exhaust.github.io/RNGenius/zh-CN/frozen-corpses/) · [Crystal Nucleus](https://taxi-exhaust.github.io/RNGenius/zh-CN/crystal-nucleus/) · [Catacombs](https://taxi-exhaust.github.io/RNGenius/zh-CN/catacombs/) · [Slayer](https://taxi-exhaust.github.io/RNGenius/zh-CN/slayer/) · [Experiments](https://taxi-exhaust.github.io/RNGenius/zh-CN/experimentation/)

## 以 Catacombs M3 为例

打开 [M3](https://taxi-exhaust.github.io/RNGenius/zh-CN/catacombs/?floor=M3)，填入本轮评分和游戏里 `/rngmeter` 显示的 XP，保留「自动」即可比较各个目标的收益。

[![M3 设置图。左侧选 M3，评分填 300。中间的已存 XP 填 1,200。右侧策略选自动、长期收益和 32 次通关。](docs/qa/m3-setup.zh-CN.webp)](docs/qa/m3-setup.zh-CN.webp)

[这个例子](docs/qa/m3.zh-CN.png)中，1,200 XP 时选 **Recombobulator 3000**，到 2,408 XP 换成 **First Master Star**。

[![黄色标记指向当前目标，绿色框标出 2,408 XP 时要切换的物品。到 6,648 XP 后，留空攒 XP。](docs/qa/m3-switch.zh-CN.webp)](docs/qa/m3-switch.zh-CN.webp)

图中使用内置行情。RNGenius 默认使用 [SkyCofl](https://sky.coflnet.com/data) 提供的「近期」价格。把[「物品价格」](docs/guide.zh-CN.md#核对行情)切换到「实时」，就能按当前行情比较收益。在游戏里选目标前先看「当前建议」。

无需登录或提供 API 密钥，XP 和设置保存在本机浏览器中。点击网站右上角的语言菜单可切换至英文。

## 致谢与反馈

由 [taxi-exhaust](https://github.com/taxi-exhaust) 开发，数据来自 [Hypixel API](https://api.hypixel.net/)、[SkyCofl](https://sky.coflnet.com/data) 和 [Hypixel SkyBlock Wiki 社区](https://hypixelskyblock.minecraft.wiki/w/RNG_Meters)。本项目为玩家自制工具，与 Hypixel 或 Mojang 无关联。

[数据来源与致谢](docs/credits.zh-CN.md) · [代码许可（AGPL-3.0-only）](LICENSE) · [反馈问题](https://github.com/taxi-exhaust/RNGenius/issues) · [参与贡献](CONTRIBUTING.zh-CN.md)
