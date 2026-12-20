# RNGenius

A bilingual [Hypixel SkyBlock RNG Meter](https://hypixelskyblock.minecraft.wiki/w/RNG_Meters) calculator. Compare the expected net coins from targeting each item, saving progress and opening or skipping a Frozen Corpse. English is the default. Choose **EN → 简体中文** for the [Chinese interface](#中文使用说明).

[Open RNGenius](https://taxi-exhaust.github.io/RNGenius/) · [Calculation notes](#model) · [Data and sources](#references) · [Development](#development) · [Design QA](design-qa.md)

![Frozen Corpses calculator with real Bazaar and Auction House data](docs/qa/online.jpg)

## How to use it

1. Choose an activity. For Catacombs, choose a floor and enter the score before Paul. For Slayer, choose a boss and tier. Enter your **Stored XP** from the game.
2. Select **Instant** or **Orders**. Open the market indicator to check data ages, fees and personal prices. A custom quote is a final amount per item, including zero.
3. In **Modifiers**, enter your unlocks, bonuses and costs. Check the optimization objective. The default compares expected profit over 32 opportunities and assigns a value to remaining XP. **Next action** maximizes expected cash from the current attempt.
4. Click a profit estimate to inspect costs and drops. Open **Target Ranking → All** for the full list and select an item to edit its XP threshold or net price. **Strategy by XP** estimates switching points. Update the stored XP after playing.

| Activity | Scope | Decisions and modifiers |
| --- | --- | --- |
| [Frozen Corpses](https://taxi-exhaust.github.io/RNGenius/frozen-corpses/) | Lapis, Umber, Tungsten, Vanguard | Open or skip, per-key ceiling, market or forge, crystal locks, Resourceful, corpse milestones, extra rolls, powder and Fairy frequency |
| [Crystal Nucleus](https://taxi-exhaust.github.io/RNGenius/crystal-nucleus/) | 17 targets | Seven guaranteed Fine Gemstones, 14–20 regular rolls, bonus roll sources, crystal locks, Sapphire and Amethyst acquisition choices, eggs, compasses and passes |
| [Catacombs](https://taxi-exhaust.github.io/RNGenius/catacombs/) | F1–F7 and M1–M7, 76 chest tables | Rank, class milestone, boss completion, quality, chest price, stars and upgrades, optional second chest and Kismet reroll |
| [Slayer](https://taxi-exhaust.github.io/RNGenius/slayer/) | All six bosses, tier III to each maximum | Unlock level, highest tier cleared, Magic Find, Hunting Fortune, quest discounts, Aatrox, miniboss tokens, Bits and Motes |
| [Experiments](https://taxi-exhaust.github.io/RNGenius/experimentation/) | All six Superpairs stakes, 58 meter targets | Wisdom, skill XP, Guardian rarity and level, Enderman VIII, match rate, XP bottles, daily resets, Bits and Ananke Feathers |

For Frozen Corpses, choose **Plan a mineshaft** and enter the bodies still available. The planner tries every order and target for up to four bodies or a single Vanguard. It can stop early. Use **Hit** and **Miss** on a step to preview later decisions. The preview leaves stored XP untouched. The four numbers in the main scene show net cash *if opened*. Long-term recommendations also account for retained XP, so an opening with negative immediate profit can be worthwhile.

The site uses no player ID or API key. It places no trades. Settings, item overrides and price caches stay in local browser storage. Each boss and floor has a separate profile. Drop-rate overrides for Slayer and Superpairs are scoped to the current tier or stakes. **Reset modifiers** keeps stored XP and global trading settings.

## Model

### What is optimized

For a target with cost `C` and stored experience `x`, the selected drop rate or weight is multiplied by `1 + 2 × min(x / C, 1)`. At the threshold the next eligible roll is guaranteed. A target hit spends `min(x, C)` and any other drop leaves the stored experience alone. We credit the current action’s XP after the roll. Pity here means the Daemon Shard attribute, which adds 1% meter XP per level. [RNG Juice](https://hypixelskyblock.minecraft.wiki/w/RNG_Juice) and the [Ananke Feather](https://hypixelskyblock.minecraft.wiki/w/Ananke_Feather) add progress directly, without Pity. A purchased feather is charged once.

For each eligible action, let `cash` be the expected sale proceeds after all costs, `p` the probability of at least one target hit, `a` the awarded XP and `V` the expected value of subsequent opportunities. The solver compares

```text
cash + p × V(max(0, x − C) + a) + (1 − p) × V(x + a)
```

against an empty meter selection and, for corpses, skipping without spending a key or earning XP. Future opportunities are weighted by their frequency. **Plan gain** measures the advantage of selecting the item compared with keeping the meter off for that attempt. At zero XP the immediate boost is zero for all items. The ranking instead shows the incremental value at guarantee per 1,000 XP, adjusted for the unprofitable key cost of an otherwise skipped corpse.

The finite horizon can be set to 8, 32, 64 or 128 opportunities. Terminal XP is valued at the best attainable incremental full-meter return per XP. This assumes continued play, current prices and unchanged modifiers. The first XP input is evaluated directly. Later values use a linear grid with up to 8,192 intervals for corpses and 4,096 for other activities. The switching guide scans 320 steps and both sides of each guarantee, then refines detected changes to one XP. Very narrow intervals can be missed. Recheck the main decision near a boundary. This is a model of expected value, with no promise of profit or an infinite-horizon optimum.

For a **known mineshaft**, the order and hit branches are evaluated separately at each reachable XP using memoization. Only opportunities after leaving the shaft use the approximate continuation. With **Next action**, the known shaft is optimized as a complete visit and leftover XP is valued at zero. The *average shaft* numbers in Strategy by XP instead apply the present recommendation to a random layout with the starting XP held constant.

### Activity assumptions

- **Corpses and Nucleus.** Matching stack sizes receive the weight increase together, and the denominator changes on every draw. Rolls are uniform over the published integer ranges, with independent extra rolls. `1 − E[(1 − p)^N]` is the probability of at least one hit. Expected quantities are calculated separately. Dyes can replace a normal roll. A full meter replaces one normal roll by default. Switch **Extra roll at full meter** if modeling an additional reward. Mark already-held crystals as locked to remove them from the pool.
- **Frozen Corpses.** A non-Fairy shaft averages 2.5 bodies plus the extra corpse chance. Types are weighted 50%, 25%, 25%. A Fairy has one Vanguard. The Fairy weight depends on the mined block and Vanguard Seeker, or you can enter your own rate. The Wiki does not publish the Vanguard weight for Dead Man’s Chestplate. Its default random weight is zero, with the full guarantee available as an assumption. Milestone awards already received belong in Stored XP. One-off awards are not recurring income.
- **Key costs.** Direct purchase is the default. Forge mode compares buying a Bejeweled Handle with forging from three Glacite Jewels. It uses 192 Enchanted Umber or Tungsten for the matching key. Skeleton Keys require HotM X to forge and use a Perfect Plate, compared with making it from the three constituent plates. Set the opportunity cost of a forge slot, Quick Forge, Cole and Kinetic. Resourceful reduces expected consumption. Key ceilings hold future prices fixed.
- **Nucleus costs.** Compare an Apparatus with the six robot parts. Pick the least expensive egg. Odawa can exchange 100 Sludge Juice for a Jungle Key. HotM X converts the completion award into powder, with an assumed equal split between the two powder types. Set your personal powder values if desired.
- **Catacombs.** The model computes the distribution of each available chest by remaining quality and items already rolled. Wither Essence can repeat. Leftover quality becomes Undead Essence. It includes fixed drops, the mutually exclusive M7 shards, dye rolls, chest opening costs and incremental item-specific charges. The optimizer takes the most profitable positive offer and can buy a second if its profit covers the key. Chest offers are assumed independent. The RNG target is applied to the highest accessible chest for an eligible run. By default a hit spends XP when that chest is claimed. You can model spending on appearance instead. For equipment premiums the model uses average upgrades. Edit the values to reflect your market.
- **Dungeon approximations.** The partial-meter chest curve uses 20 intervals with a separate exact guarantee. Paths below probability `10⁻¹⁵` stop branching. Optional Kismet rerolls use a conservative rule, one reroll of a nonpositive top chest when its unconditional incremental value exceeds a feather. Standalone chest values cannot be added together. The Wiki’s M5 Wood overview lists quality 140 while the floor table lists 135. The calculator defaults to 135 and exposes both. See the [verification notes](#verification).
- **Slayer.** Token drops have no meter target. Other drops use their listed mean amount, applicable unlocks, Magic Find capped at 500, shard quantity bonuses and dye rotation. Multiple copies and the probability of at least one drop are separate. The guarantee uses the best published base rate among defeated tiers, with distinct Vampire and dye rules. Keep Pathfinder out of the entered Magic Find if the perk is enabled. Motes and Bits have no automatic exchange rate for boss profit. Enter a personal coin value.
- **Experiments.** Meter XP is 0.1% of the adjusted Superpairs Enchanting XP. XP bottles are valued using experience points from level zero, either prorated or rounded up per cost. Add your actual average extra XP and bottle collections. Repeated resets include level and Bits costs. Match rate is the conditional probability of claiming a displayed pair. A guaranteed appearance still requires collection. Feathers add 150,000 XP each to this meter only.
- **Unpublished Superpairs rates.** The Metaphysical ultra-rare pool starts at the documented 1% divided across 35 rewards. The numeric rates for Supreme and Transcendent are unspecified and start at zero. Standard books (5.618% each), Titanic bottles (1.1236%) and the Legendary Guardian (0.027%) are editable working estimates. The UI marks uncertain rates with **≈**. The model values tracked entries by marginal appearance and collection rates. It does not simulate card layout, click order, competing pairs, puzzles or the value of every possible untracked reward. Use **Additional income** for other loot. Check the rates before relying on absolute profit.

### Prices and availability

The client reads [Hypixel’s public API](https://api.hypixel.net/) directly. No credentials or third-party price aggregator are required. A timestamped snapshot is included for first render. Live prices replace it after a successful refresh. Each feed has its own update time.

| Feed | Visible-tab cadence | How it is used |
| --- | --- | --- |
| [Bazaar](https://api.hypixel.net/v2/skyblock/bazaar) | 60 seconds | Instant buys consume the cheapest asks and instant sells consume the highest bids. Orders use the best bid for a purchase and the best ask for a sale. Order fills are uncertain. |
| [Auction House](https://api.hypixel.net/v2/skyblock/auctions?page=0) | 10 minutes | Scan every page with bounded concurrency. Identify active BINs, normalize stacks, exclude recognized upgrades and keep the lowest matching unit price. |
| [Election](https://api.hypixel.net/v2/resources/skyblock/election) | 15 minutes | Apply relevant mayor and minister perks. Overrides can force each perk on or off. |
| [Vincent](https://hypixelskyblock.minecraft.wiki/w/Vincent) | Once cached per SkyBlock year | Match the current dye rotation from public Wiki data. If unavailable, Auto uses 1×. Select 1×, 2× or 3× manually. |

Auction pages are large. Disable **Automatic BIN scans** on a metered connection. The market dialog can refresh one feed at a time. A failed or partial scan keeps the previous complete snapshot. The lowest BIN is an asking price. The Auction House has no guaranteed instant-buyer quote, so Instant uses an editable 3% fast-sale discount. This and the 1,200 coin listing-duration fee are defaults. BIN fees, Derpy, Bazaar Flipper and better NPC sale values are accounted for. Listings can move, be upgraded, vary in liquidity or sell before the next scan.

An unavailable sale is valued at zero unless an NPC or personal value applies. Missing or insufficient buy liquidity for a required cost blocks the affected calculation. Enter a manual price to restore it. Optional expenditures such as a second chest are skipped when unaffordable. The model keeps prices constant over its planning horizon. Additional costs and income can represent consumables, travel time or opportunity costs.

## References

- [RNG Meters](https://hypixelskyblock.minecraft.wiki/w/RNG_Meters), [Daemon Shard](https://hypixelskyblock.minecraft.wiki/w/Daemon_Shard), [RNG Juice](https://hypixelskyblock.minecraft.wiki/w/RNG_Juice), [Pity](https://hypixelskyblock.minecraft.wiki/w/Pity) and [SkyBlock Time](https://hypixelskyblock.minecraft.wiki/w/SkyBlock_Time)
- [Frozen Corpse](https://hypixelskyblock.minecraft.wiki/w/Frozen_Corpse), [Glacite Mineshafts](https://hypixelskyblock.minecraft.wiki/w/Glacite_Mineshafts), [The Forge](https://hypixelskyblock.minecraft.wiki/w/The_Forge), [Skeleton Key](https://hypixelskyblock.minecraft.wiki/w/Skeleton_Key), [Umber Key](https://hypixelskyblock.minecraft.wiki/w/Umber_Key) and [Tungsten Key](https://hypixelskyblock.minecraft.wiki/w/Tungsten_Key)
- [Crystal Nucleus](https://hypixelskyblock.minecraft.wiki/w/Crystal_Nucleus), [King Yolkar](https://hypixelskyblock.minecraft.wiki/w/King_Yolkar), [Jungle Key](https://hypixelskyblock.minecraft.wiki/w/Jungle_Key) and [Precursor Apparatus](https://hypixelskyblock.minecraft.wiki/w/Precursor_Apparatus)
- [Dungeon Reward Chest](https://hypixelskyblock.minecraft.wiki/w/Dungeon_Reward_Chest) and 14 floor loot pages, including [F7](https://hypixelskyblock.minecraft.wiki/w/The_Catacombs_-_Floor_VII/Loot) and [M5](https://hypixelskyblock.minecraft.wiki/w/The_Catacombs_-_Floor_V/Master_Mode_Loot)
- [Slayer](https://hypixelskyblock.minecraft.wiki/w/Slayer), the six boss tables in [the importer](scripts/import_wiki.py), [Magic Find](https://hypixelskyblock.minecraft.wiki/w/Magic_Find) and [Aatrox](https://hypixelskyblock.minecraft.wiki/w/Aatrox)
- [Experiments](https://hypixelskyblock.minecraft.wiki/w/Experiments), [Guardian Pet](https://hypixelskyblock.minecraft.wiki/w/Guardian_Pet), [Enchanting Wisdom](https://hypixelskyblock.minecraft.wiki/w/Enchanting_Wisdom) and [Experience](https://hypixelskyblock.minecraft.wiki/w/Experience)
- [Bazaar](https://hypixelskyblock.minecraft.wiki/w/Bazaar), [Auction House](https://hypixelskyblock.minecraft.wiki/w/Auction_House), [Derpy](https://hypixelskyblock.minecraft.wiki/w/Derpy) and [item identifiers and NPC prices](https://api.hypixel.net/v2/resources/skyblock/items)

## Development

Use Node.js 22.12+ or 24, npm and a modern browser. This is a static React/TypeScript site. Calculations run locally in a Web Worker with an in-page fallback. Built-in data and fonts allow the site to render without the external APIs after the static assets load.

```sh
npm ci
npm run dev
npm run verify
npm run preview
```

`npm run build` emits `dist/index.html` and five physical subdirectories. Serve `dist` over HTTP. Relative paths support both the domain root and `/RNGenius/`. The **gh-pages** branch contains the static distribution. For branch publishing use **Settings → Pages → Deploy from a branch → gh-pages → /(root)**. To publish a subsequent build with a write-enabled Git remote, run `npm run verify` and `npx gh-pages -d dist --dotfiles`. The source branch does not contain a scheduled deployment or any credential.

### Verification

`npm run verify` runs the model and market tests, TypeScript checks, and the production build. Exercise the built application with Chromium using either an installed Playwright browser or `CHROMIUM=/path/to/chromium npm run test:ui`.

```sh
npx playwright install chromium
npm run test:ui
```

The browser suite serves the build at `/RNGenius/` and uses controlled API fixtures. It covers the five deep links, English and Chinese, narrow screens, order modes, progression, manual prices, missing costs, failed auction refreshes and the mineshaft planner. It does not place live trades.

To refresh data, run these maintenance commands from the repository root with Python 3.10+, lxml and curl. They are separate from everyday builds. Source pages are cached in `.cache/`. Move the relevant cached files aside before re-importing changed pages.

```sh
python3 scripts/import_wiki.py
npm run check:chests
node scripts/artwork.mjs
npm run snapshot
npm run verify
```

Check item IDs, Wiki aliases, icon mappings and `src/data/zh.json` when items change. Review the diff before publishing. The importer validates table counts and pool weights. `check:chests` compares both reference quality columns for every chest. The release check covered 2,828 rows across 152 columns. Published residual Undead Essence quantities disagree with the remaining quality budget in 48 rows by up to 0.817 essence. The code conserves the published total quality and records those differences separately. All other differences were below 0.0004 percentage points.

## 中文使用说明

- 默认英文，右上角 **EN → 简体中文** 可切换。无需登录、玩家 UUID 或 API 密钥。设置和估价仅保存在本机浏览器。
- 选择玩法，填写游戏中的**已存 XP**。地下城每个楼层、讨伐每个首领分别保存进度。附魔实验按档位选择可用目标。切换交易模式和调整加成都会重新计算。
- **即时买卖**按卖单买入、按买单卖出并检查深度。**挂单**按当前最优买单买入、最优卖单卖出，成交时间和数量有不确定性。拍卖行没有可直接成交的买盘，默认按最低一口价折让 3% 估计快速出售，可自调。市场面板里可以查看各来源的时间、费用、手动净价和缓存状态。
- **长期收益**默认考虑 32 次机会，以当前行情估算剩余经验的价值。**本次收益**只看当前期望净金币。零进度时各物品没有即时加成，排行按保底时每千 XP 额外收益排序。分段策略标明预计切换点，靠近边界时以实际输入的进度为准。
- **冰冻尸体**的四个数字是开启后的预计净收益。长期建议另计保留 XP 的价值。点击尸体查看收支与钥匙保本价，选择**矿井开启规划**，填入未开的数量，便能比较先开哪具、选哪个目标、何时停手。可预览提前命中后的分支，已存 XP 不会被模拟结果覆盖。
- 集市约每分钟刷新，拍卖行约每 10 分钟扫描，选举约每 15 分钟更新。拍卖行可能消耗较多流量，可关闭自动扫描。若刷新失败则沿用完整缓存或内置快照。没有买家的物品按可用的 NPC 价、个人估值或零价计入，必要成本缺价时会提示补全。
- **模型边界**包括部分未公开的超级配对概率、先锋尸体掉落亡者胸甲的权重、地下城重抽条件，以及规划期末经验的估值。近似概率带有 ≈ 标记。掉率、保底门槛、售价、买入成本和多种加成都可手动修正。默认假设先结算掉落再加入当次 XP。实际利润还会受成交、耗时和个人操作影响。

## Attribution

Source code is licensed under [AGPL-3.0](LICENSE). The [asset manifest](public/art/sources.txt) links the individual Wiki file histories, credits and applicable license terms. Wiki contributions are CC BY-NC-SA 3.0 unless separately noted. Game assets remain the property of their respective owners. The logo and pixel border were generated for this project. The display and interface fonts use the [Jersey 10](public/licenses/jersey-10.txt) and [Nunito Sans](public/licenses/nunito-sans.txt) licenses. [Third-party code notices](public/licenses/vendor.txt) cover React, Tabler Icons and fflate.

RNGenius is an independent fan calculator. Hypixel and Mojang have no affiliation with it.
