# RNGenius

A bilingual [Hypixel SkyBlock RNG Meter](https://hypixelskyblock.minecraft.wiki/w/RNG_Meters) calculator. Compare the expected net coins from targeting each item, saving progress and opening or skipping a Frozen Corpse. English is the default. Choose **EN → 简体中文** for the [Chinese interface](#中文使用说明).

[Open RNGenius](https://taxi-exhaust.github.io/RNGenius/) · [Calculation notes](#model) · [Data and sources](#references) · [Development](#development) · [Design QA](design-qa.md)

![Frozen Corpses with the four XP strategies and the Modifiers panel](docs/qa/desktop.webp)

## How to use it

1. Choose one of the five activities. Select the floor and pre-Paul score for Catacombs, or the boss and tier for Slayer. English is the default. Item, activity, perk and boss names stay in English in both languages so you can find them in game.
2. Set **Buy** and **Sell** independently to **Instant** or **Order**. For example, buy keys through a Bazaar order and sell loot instantly. The old shared mode initializes both settings on upgrade.
3. Read the **RNG Meter** bars from left to right. At zero input they already cover all selectable XP thresholds. Colored bands show what to select, when to leave the meter off and when to claim. Frozen Corpses adds an open/skip decision for each body.
4. Drag a bar or use the interval arrows to preview an XP range. A white line shows the preview. Use **Zoom here** to inspect small bands, **Full range** to return and **All ranges** to see a list. A gold line marks your actual progress. **Stored XP** is optional and can be updated after a run.
5. Adjust **Modifiers** in the right column or use the sliders button on narrower screens. **All on** and **All off** set recurring bonuses to their maximum or zero. They preserve XP, personal stats, costs, paid actions and price overrides. **Undo** restores your previous bonus mix during the current visit.
6. Click a profit estimate to inspect costs and drops. Scroll to [**Target ranking & market**](docs/qa/market.webp), or click the market status at the top. Filter or sort to compare chances, required XP, gain and both prices. Select a row to enter a custom price or XP requirement. **Prices & fees** shows data freshness and tax settings.

**Long term** compares expected profit over 32 opportunities by default and assigns a value to remaining XP. **Next action** maximizes expected cash from the current attempt.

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

The planning horizon can be 8, 32, 64 or 128 opportunities. Terminal XP is valued at the best attainable incremental full-meter return per XP. This assumes continued play, current prices and unchanged modifiers. The current action is evaluated at the actual XP. Future values use linear interpolation on an adaptive grid with a base budget of 8,192 intervals for corpses or 6,144 for other activities, plus extra points on both sides of guarantees. For a repeatable, non-skippable action, the solver checks when a guaranteed target can safely be claimed now instead of waiting for the same payout. The check uses a bound on the possible advantage of the other targets.

The chart shares that future value function. It spans zero to the largest eligible requirement or current XP, whichever is higher. It samples both the whole span and the first profitable goal, checks neighbors of guarantees and relevant grid transitions, and resolves detected changes to a single integer XP. Unusually narrow intervals can still escape sampling. Use the current recommendation for fractional XP or close decisions. Expected profit depends on the assumptions and actual trade fills.

For a **known mineshaft**, the order and hit branches are evaluated separately at each reachable XP using memoization. Only opportunities after leaving the shaft use the approximate continuation. With **Next action**, the known shaft is optimized as a complete visit and leftover XP is valued at zero. The *average shaft* numbers in **All ranges** instead apply the present recommendation to a random layout with the starting XP held constant.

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

Auction pages are large. Disable **Automatic BIN scans** on a metered connection. Use **Prices & fees** to refresh one feed at a time. A failed or partial scan keeps the previous complete snapshot. The lowest BIN is an asking price. The Auction House has no guaranteed instant-buyer quote, so Instant uses an editable 3% fast-sale discount. This and the 1,200 coin listing-duration fee are defaults. BIN fees, Derpy, Bazaar Flipper and better NPC sale values are accounted for. Listings can move, be upgraded, vary in liquidity or sell before the next scan.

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
npm run check:guide
npm run check:chests
npx playwright install chromium
npm run test:ui
```

The browser suite serves the build at `/RNGenius/` and uses controlled API fixtures. It checks the five deep links, both languages, nine viewport widths, the four trading combinations, interactive range previews, bonus presets, ranking, manual prices, missing costs, auction refresh failures and mineshaft planning. `check:guide` compares the displayed bands with independently probed full rankings across 38 configurations. It uses the same model and snapshot, so this check establishes internal agreement. Actual in-game outcomes remain probabilistic.

To refresh data, run these maintenance commands from the repository root with Python 3.10+, lxml and curl. They are separate from everyday builds. Source pages are cached in `.cache/`. Move the relevant cached files aside before re-importing changed pages.

```sh
python3 scripts/import_wiki.py
npm run check:chests
node scripts/artwork.mjs
npm run snapshot
npm run verify
```

Check item IDs, English names, Wiki aliases and icon mappings when items change. Review the diff before publishing. The importer validates table counts and pool weights. `check:chests` compares both reference quality columns for every chest. The release check covered 2,828 rows across 152 columns. Published residual Undead Essence quantities disagree with the remaining quality budget in 48 rows by up to 0.817 essence. The code conserves the published total quality and records those differences separately. All other differences were below 0.0004 percentage points.

## 中文使用说明

- 默认英文，右上角 **EN → 简体中文** 切换界面。玩法、物品、Boss、技能等专有名词保留英文，方便在游戏中查找。无需登录、玩家 UUID 或 API 密钥。设置和估价保存在本机浏览器。
- 选好玩法就能查看 **RNG Meter** 的完整策略条。拖动色带或点左右箭头，查看每段的目标、保留 XP 或领取建议。白线是预览，金线标出当前进度。用**局部放大**查看密集区间，点**全部区间**查看切换清单。**已存 XP** 可选，预览不会覆盖它。每个 Catacombs 楼层和 Slayer Boss 分别保存进度。
- **买入**与**卖出**分别选择**即时**或**挂单**，可自由组合。Bazaar 即时交易按对手方价格和订单深度估算。挂单买入按最高买单、挂单卖出按最低卖单估算，成交时间和数量有不确定性。Auction House 按最低 BIN 买入，即时卖出默认在最低 BIN 上折让 3%，可自行调整。
- 宽屏右侧直接显示**加成设置**，窄屏点击滑杆图标打开。**全部开启**或**全部关闭**会批量调整当前玩法的常规加成，保留玩家属性、已存 XP、付费选项及自定义估价。点**撤销**可以恢复本次批量操作前的配置。
- 向下滚动或点击顶部行情状态，查看**目标排行与市场行情**。同一行展示概率、所需 XP、策略增益、买入价和卖出实收。点击物品可改价、改门槛，部分玩法还可修改概率。**行情与税费**提供数据时间和手续费选项。
- **长期收益**默认考虑 32 次机会，以当前行情估算剩余 XP 的价值。**本次收益**只看本次期望净收益。0 XP 时所有目标的即时加成为零，排行按保底时每千 XP 额外收益排序。
- **Frozen Corpses** 的四个数字是开启后的预计净收益。长期建议另计保留 XP 的价值。点击对应角色查看收支与钥匙保本价。选择 **Mineshaft 开启规划**，填入剩余数量，比较先开哪具、选哪个目标、何时停手。还能分别预览命中和未命中后的分支。
- Bazaar 约每分钟刷新，Auction House 约每 10 分钟扫描，Election 约每 15 分钟更新。Auction House 可能消耗较多流量，可关闭自动扫描。若刷新失败则沿用完整缓存或内置快照。没有买家的物品按可用的 NPC 价、个人估值或零价计入，必要成本缺价时会提示补全。
- **模型边界**包括部分未公开的 Superpairs 概率、Vanguard 掉落 Dead Man’s Chestplate 的权重、Catacombs 重抽条件，以及规划期末 XP 的估值。近似概率带有 ≈ 标记。极短的切换区间可能被采样遗漏，接近边界时以实际进度计算为准。默认先结算掉落再加入当次 XP。实际利润还会受成交、耗时和个人操作影响。

## Attribution

Source code is licensed under [AGPL-3.0](LICENSE). The [asset manifest](public/art/sources.txt) links the individual Wiki file histories, credits and applicable license terms. Wiki contributions are CC BY-NC-SA 3.0 unless separately noted. Game assets remain the property of their respective owners. The [die logo](public/art/die.svg) and [panel border](src/styles/frame.svg) are drawn using SVG paths. All scene backgrounds, models and item icons come from the game images listed in the manifest. The display and interface fonts use the [Jersey 10](public/licenses/jersey-10.txt) and [Nunito Sans](public/licenses/nunito-sans.txt) licenses. [Third-party code notices](public/licenses/vendor.txt) cover React, Tabler Icons and fflate.

RNGenius is an independent fan calculator. Hypixel and Mojang have no affiliation with it.
