# 数据来源与致谢

[English](credits.md) · 简体中文 · [首页](../README.zh-CN.md) · [玩家指南](guide.zh-CN.md)

[RNGenius](https://github.com/taxi-exhaust/RNGenius) 是 [taxi-exhaust](https://github.com/taxi-exhaust) 开发的非官方计算器，与 Hypixel 或 Mojang 无关联。感谢 Hypixel SkyBlock Wiki 的编辑、素材贡献者和记录掉落表、游戏机制与物品变动的玩家。

## 行情与加成

感谢 [SkyCofl](https://sky.coflnet.com/data) 通过[公开 API](https://sky.coflnet.com/wiki/api) 提供 Bazaar 和拍卖行的中位价。[「近期」](guide.zh-CN.md#核对行情)价格取自 [`/api/prices/change`](https://sky.coflnet.com/api/prices/change) 的 [`recent` 字段](https://github.com/Coflnet/SkyCrafts/blob/af81718b4c9deb38fd85c1cf30e8d0f43e283206/Services/PriceDropService.cs#L43-L99)。

SkyCofl 的[估价](https://github.com/Coflnet/SkyBackendForFrontend/blob/cf7e95aead2275a7a5b719e6b9b4b8278f8b5bff/Services/PricesService.cs#L24-L132)通常取最近 48 小时的中位数，Bazaar 按各时点买卖报价的中间价计算，拍卖行按成交单价计算。符合条件的拍卖行成交不足 3 笔时，统计范围扩大到最近 14 天。

浏览器从 [Hypixel API](https://api.hypixel.net/) 读取公开数据。[Bazaar](https://api.hypixel.net/v2/skyblock/bazaar) 提供订单，[Auction House](https://api.hypixel.net/v2/skyblock/auctions?page=0) 提供在售的一口价（BIN）物品，[Election](https://api.hypixel.net/v2/resources/skyblock/election) 提供市长和部长加成。[物品目录](https://api.hypixel.net/v2/resources/skyblock/items) 提供物品 ID 和 NPC 收购价。[Vincent 页面](https://hypixelskyblock.minecraft.wiki/w/Vincent)记录各个 SkyBlock 年份的染料轮换。

## 游戏机制与掉落表

下列社区 Wiki 页面介绍了计算器采用的主要规则。各个楼层和 Boss 的具体掉落表见[数据导入脚本](../scripts/import_wiki.py)。

- **进度与 XP** — [RNG Meters](https://hypixelskyblock.minecraft.wiki/w/RNG_Meters) · [RNG Meter Boosts](https://hypixelskyblock.minecraft.wiki/w/RNG_Meters#RNG_Meter_Boosts) · [Daemon Shard](https://hypixelskyblock.minecraft.wiki/w/Daemon_Shard) · [RNG Juice](https://hypixelskyblock.minecraft.wiki/w/RNG_Juice) · [Pity](https://hypixelskyblock.minecraft.wiki/w/Pity) · [SkyBlock Time](https://hypixelskyblock.minecraft.wiki/w/SkyBlock_Time)
- **Frozen Corpses** — [Frozen Corpse](https://hypixelskyblock.minecraft.wiki/w/Frozen_Corpse) · [Glacite Mineshafts](https://hypixelskyblock.minecraft.wiki/w/Glacite_Mineshafts) · [The Forge](https://hypixelskyblock.minecraft.wiki/w/The_Forge) · [Skeleton Key](https://hypixelskyblock.minecraft.wiki/w/Skeleton_Key) · [Umber Key](https://hypixelskyblock.minecraft.wiki/w/Umber_Key) · [Tungsten Key](https://hypixelskyblock.minecraft.wiki/w/Tungsten_Key)
- **Crystal Nucleus** — [Crystal Nucleus](https://hypixelskyblock.minecraft.wiki/w/Crystal_Nucleus) · [King Yolkar](https://hypixelskyblock.minecraft.wiki/w/King_Yolkar) · [Jungle Key](https://hypixelskyblock.minecraft.wiki/w/Jungle_Key) · [Precursor Apparatus](https://hypixelskyblock.minecraft.wiki/w/Precursor_Apparatus)
- **Catacombs** — [Kismet Feather](https://hypixelskyblock.minecraft.wiki/w/Kismet_Feather) · [Dungeon Reward Chest](https://hypixelskyblock.minecraft.wiki/w/Dungeon_Reward_Chest) · [F7](https://hypixelskyblock.minecraft.wiki/w/The_Catacombs_-_Floor_VII/Loot) · [M4](https://hypixelskyblock.minecraft.wiki/w/The_Catacombs_-_Floor_IV/Master_Mode_Loot) · [M5](https://hypixelskyblock.minecraft.wiki/w/The_Catacombs_-_Floor_V/Master_Mode_Loot)
- **Slayer** — [Slayer](https://hypixelskyblock.minecraft.wiki/w/Slayer) · [Magic Find](https://hypixelskyblock.minecraft.wiki/w/Magic_Find) · [Aatrox](https://hypixelskyblock.minecraft.wiki/w/Aatrox)
- **Superpairs** — [Experiments](https://hypixelskyblock.minecraft.wiki/w/Experiments) · [Ananke Feather](https://hypixelskyblock.minecraft.wiki/w/Ananke_Feather) · [Guardian Pet](https://hypixelskyblock.minecraft.wiki/w/Guardian_Pet) · [Enchanting Wisdom](https://hypixelskyblock.minecraft.wiki/w/Enchanting_Wisdom) · [Experience](https://hypixelskyblock.minecraft.wiki/w/Experience)
- **市场交易** — [Bazaar](https://hypixelskyblock.minecraft.wiki/w/Bazaar) · [Auction House](https://hypixelskyblock.minecraft.wiki/w/Auction_House) · [Derpy](https://hypixelskyblock.minecraft.wiki/w/Derpy)

[Hypixel 的 Magic Find 更新说明](https://hypixel.net/threads/hypixel-skyblock-0-27-3-magic-find-rework-accessory-bag-revamp-and-more.6169127/)介绍了多份掉落机制。该机制在 Slayer 满进度时如何生效仍待确认。[NotEnoughUpdates #2351](https://github.com/NotEnoughUpdates/NotEnoughUpdates-REPO/pull/2351) 记录了 M4 Spirit Mask 的早期数据，RNGenius 采用游戏内确认的 87,900 Dungeon Score 门槛。Frozen Corpses 的[固定行情测试](../tests/fixtures/corpse-prices.json)沿用了与 [Glacite Lab](https://github.com/exhaust-pipe/Glacite_Lab/tree/126d3b87c631164492c57e91f4b782ce7c7aefdb) 对照时的报价。

## 美术素材、字体与软件

- **游戏素材** — [素材清单](../public/art/sources.txt)列出了场景、角色和物品图像对应的 Wiki 文件页，可查阅上传历史、作者与许可条款，包括 [Village](https://hypixelskyblock.minecraft.wiki/w/File:Village_%280.24.2%29.png) 和 [Glacite Mineshafts](https://hypixelskyblock.minecraft.wiki/w/File:Glacite_Mineshafts.png)。部分图像经过缩放、转换为 WebP 或合并为图集。[骰子标志](../public/art/die.svg)在 16 × 16 网格上绘制。
- **素材版权** — 游戏图像归 Hypixel Inc.、Mojang Studios 和相应权利人所有。除文件另有说明外，[Wiki 社区贡献](https://hypixelskyblock.minecraft.wiki/w/Hypixel_SkyBlock_Wiki:Copyrights)采用 [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) 许可。
- **字体** — 英文正文使用 [Inter](../public/licenses/inter.txt)。标题字体 RNG Grid 由 [Jersey 10](../public/licenses/jersey-10.txt) 调整网格并更名而来。中文使用系统字体。仓库还保留了从 [GNU Unifont 16.0.04](../public/licenses/unifont.txt) 提取并更名的 RNG Han 字体子集。三种随附字体均采用 SIL Open Font License 1.1。
- **代码** — RNGenius 源代码采用 [AGPL-3.0-only](../LICENSE) 许可。[第三方许可声明](../public/licenses/vendor.txt)涵盖 React、React DOM、Scheduler、fflate 和 Tabler Icons。美术素材和字体各自保留原有许可。
