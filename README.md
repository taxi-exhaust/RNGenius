# RNGenius

A bilingual [Hypixel SkyBlock RNG Meter](https://hypixelskyblock.minecraft.wiki/w/RNG_Meters) calculator. Compare the expected net coins from targeting each item, saving progress and opening or skipping a Frozen Corpse. English is the default. Choose **EN → 简体中文** for the [Chinese interface](#中文使用说明).

[Open RNGenius](https://taxi-exhaust.github.io/RNGenius/) · [Calculation notes](#model) · [Data and sources](#references) · [Development](#development) · [Design QA](design-qa.md)

![Frozen Corpses with a shared target, progress and strategy cards above four opening tracks, and strategy settings on the right](docs/qa/desktop.webp)

## How to use it

1. Choose an activity. Read the RNG XP and net profit estimates in the right column of the scene. For Catacombs, choose **F · Normal** or **M · Master**, then a floor and a pre-Paul score. For Slayer, choose a boss and tier. For Experiments, select your Superpairs stakes. Each boss and floor remembers its own XP. Game names stay in English in both languages.
2. In [**Strategy settings**](docs/qa/settings.webp), set **Buy** and **Sell** independently to **Instant** or **Order**. You can buy keys through a Bazaar order and sell loot instantly. The site updates prices once on entry. Use **Refresh** to request new prices.
3. Use **Auto** for the highest estimated net guarantee value per XP or pick a **Meter target**. **Costs & rules** contains keys, paid rerolls, consumables, top-ups and extra income. Adjust personal stats and perks in **Modifiers**. On narrow screens use the two buttons above the activity tabs.
4. Read **RNG Meter** from 0% to the selected target’s 100% threshold. For example, Shattered Locket ends at 2,500,000 XP even though Frostbitten Dye requires 5,000,000. The chart works with no XP input. The target and progress bar appear first. Each card below them shows an action, XP and percentage. Follow its line down to where the action starts on the chart. Crowded cards use staggered rows above the tracks. **Save XP** means leave the meter unselected for this roll.
5. Drag the preview marker, use the arrows or select a card. The earnings and ranking update for that XP, while the gold marker stays at your saved position. Press **Esc** on the slider or choose **End preview** to return. **Zoom here** expands a small interval. **All ranges** lists each detected interval with its XP and percentage limits.
6. Choose **Breakdown** for the recommendation and the amounts behind it. Income uses selling prices after fees. Subtract costs for the expected net coins. The effect of gaining or spending XP on future attempts appears separately. Scroll to [**Target ranking & market**](docs/qa/market.webp), or click the top price timestamp. Sort by item, requirement, chance, gain or price. Click an item to pin a target or change the XP requirement. **Prices & fees** shows each feed’s timestamp and the selling rules.

**Edit prices in the table.** Enter a final unit cost in **Buy** or the proceeds after fees in **Net sell**. Type a number or use K, M, B and T suffixes, such as 12.5M. Press Enter or Tab, or leave the field to apply. Esc cancels an edit. Zero is a valid price. Clear the field or click its reset arrow to restore that side’s automatic quote. Overrides follow the item across activities and trade modes.

**Strategy settings** also controls which Frozen Corpses to consider and which Crystals to lock. For Crystal Nucleus, choose **Lowest cost**, **Robot parts** or **Precursor Apparatus** for Sapphire Crystal. Every run includes the selected cost. Profiles with the previous free option now use **Lowest cost** and retain their saved XP. Ruby Crystal and Jasper Crystal have independent locks.

**All on** and **All off** set recurring bonuses to maximum or zero. On Frozen Corpses they also toggle all five switches in **Crystal locking**. A locked Crystal leaves the drop pool. Crystal Nucleus keeps its own locks. Player stats, XP, prices, target and paid actions stay as entered. **Undo** restores your previous bonus mix during the current visit. **Reset** restores the modifier defaults for this profile.

**Long term** compares expected profit over 32 opportunities by default and assigns a value to remaining XP. **Next action** maximizes expected cash from the current attempt.

| Activity                                                                    | Scope                                       | Decisions and modifiers                                                                                                                                        |
| --------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Frozen Corpses](https://taxi-exhaust.github.io/RNGenius/frozen-corpses/)   | Lapis, Umber, Tungsten, Vanguard            | Open or skip, per-key ceiling, market or forge, crystal locks, Resourceful, corpse milestones, extra rolls, powder and Fairy frequency                         |
| [Crystal Nucleus](https://taxi-exhaust.github.io/RNGenius/crystal-nucleus/) | 17 targets                                  | Seven guaranteed Fine Gemstones, 14–20 regular rolls, bonus roll sources, crystal locks, Sapphire and Amethyst acquisition choices, eggs, compasses and passes |
| [Catacombs](https://taxi-exhaust.github.io/RNGenius/catacombs/)             | F1–F7 and M1–M7, 76 chest tables            | Rank, class milestone, boss completion, quality, chest price, stars and upgrades, optional second chest and Kismet reroll                                      |
| [Slayer](https://taxi-exhaust.github.io/RNGenius/slayer/)                   | All six bosses, tier III to each maximum    | Unlock level, highest tier cleared, Magic Find, Hunting Fortune, quest discounts, Aatrox, miniboss tokens, Bits and Motes                                      |
| [Experiments](https://taxi-exhaust.github.io/RNGenius/experimentation/)     | All six Superpairs stakes, 58 meter targets | Wisdom, skill XP, Guardian rarity and level, Enderman VIII, match rate, XP bottles, daily resets, Bits and Ananke Feathers                                     |

**Frozen Corpses share one XP bank and one target.** The four tracks show when to open Lapis, Umber, Tungsten and Vanguard along that same XP axis. Cards above the tracks mark each detected decision change. **Open all corpses** covers all four types. On very short intervals the current action appears beside the cursor. Claim the target from an eligible type. At 100% on Shattered Locket, Lapis can still earn coins and XP, while Vanguard provides the claim. If no eligible key pays for itself at a pinned threshold, the display marks the meter ready and recommends skipping the claim. Enter a personal sale value for untradeable rewards you want to collect.

If you know which bodies are present, choose **Plan a mineshaft** and enter the bodies still available. The planner tries every order and target for up to four bodies or a single Vanguard. It can stop early. Use **Hit** and **Miss** on a step to preview later decisions. The preview leaves stored XP untouched. The four numbers in the scene show net cash _if opened_. [The summary](docs/qa/overview.webp) averages new XP and net coins per corpse encountered. It weights each type by how often it appears and counts every skip as zero. Click a corpse for its [key cost, break-even price and XP calculation](docs/qa/profit.webp). When progress is worth more than a shortfall on the key, a long-term plan can recommend opening at an immediate loss.

The site uses no player ID or API key. It places no trades. Settings, item overrides and price caches stay in local browser storage. Each boss and floor has a separate profile. Drop-rate overrides for Slayer and Superpairs are scoped to the current tier or stakes. **Reset modifiers** keeps stored XP and global trading settings.

## Model

### What is optimized

For a target with cost `C` and stored experience `x`, the selected drop rate or weight is multiplied by `1 + 2 × min(x / C, 1)`. At the threshold the next eligible roll is guaranteed. A target hit spends `min(x, C)` and any other drop leaves the stored experience alone. We credit the current action’s XP after the roll. Pity here means the Daemon Shard attribute, which adds 1% meter XP per level. [RNG Juice](https://hypixelskyblock.minecraft.wiki/w/RNG_Juice) and the [Ananke Feather](https://hypixelskyblock.minecraft.wiki/w/Ananke_Feather) add progress directly, without Pity. A purchased feather is charged once.

For each eligible action, let `cash` be the expected sale proceeds after all costs, `p` the probability of at least one target hit, `a` the awarded XP and `V` the expected value of subsequent opportunities. The solver compares

```text
cash + p × V(max(0, x − C) + a) + (1 − p) × V(x + a)
```

against leaving the meter unselected. The latter keeps the earned XP without risking a reset. **Plan gain** compares each target with that baseline. At zero XP all selection bonuses are zero. Ranking then uses net incremental value per 1,000 XP at the guarantee, including the shortfall on an otherwise unprofitable key.

**Joint Frozen Corpses strategy.** For a single shared target `t` and each type `i`, write `Q(i,t)` for the expression above. If the pool does not contain `t`, opening gives normal loot and XP without consuming the meter. Skipping gives `V(x)`. For normalized encounter frequencies `w(i)`, the solver maximizes

```text
max over t of Σᵢ w(i) × max(V(x), Q(i,t))
```

over eligible targets and leaving the meter off. At any fixed target the four opening decisions are independent, so their combined maximum checks the same possibilities as all 16 opening subsets. One target is chosen for the whole sum. Excluded types and missing key prices force a skip. The ranking’s probability is per encounter, accounting for skipped types. Select a row to see the individual pool odds.

The horizon can be 8, 32, 64 or 128 opportunities. Terminal XP is valued at the selected cycle’s net guarantee value per XP. Auto chooses the best available rate and allows temporary selections before the threshold. Pinning restricts the plan to that item and saving XP. At 100% the plan retains the target for an eligible claim. Unspent overflow survives. **Next action** gives no terminal value to saved XP. The estimates assume current prices and unchanged modifiers. Actual sale proceeds depend on trade fills.

The solver evaluates current XP directly. For later values it interpolates on an adaptive grid with a base budget of 8,192 intervals for corpses or 6,144 for other activities, plus extra points on both sides of guarantees. The chart shares that future value function and covers one cycle from zero to the required XP. It probes the range, thresholds and relevant grid transitions, then resolves detected changes to a single integer XP. Very narrow intervals can escape sampling. Enter exact XP near a boundary or when you have fractional progress.

For a **known mineshaft**, the order and hit branches are evaluated at each reachable XP using memoization. Only opportunities after leaving the shaft use the approximate continuation. With **Next action**, the known shaft is optimized as a complete visit and leftover XP is valued at zero. **All ranges** reports expected cash and new XP per random encounter at the displayed progress.

### Activity assumptions

- **Corpses and Nucleus.** Matching stack sizes receive the weight increase together, and the denominator changes on every draw. Rolls are uniform over the published integer ranges, with independent extra rolls. `1 − E[(1 − p)^N]` is the probability of at least one hit. Expected quantities are calculated separately. Dyes can replace a normal roll. A full meter replaces one normal roll by default. Switch **Extra roll at full meter** if modeling an additional reward. Mark already-held crystals as locked to remove them from the pool.
- **Frozen Corpses.** A non-Fairy shaft averages 2.5 bodies plus the extra corpse chance. Types are weighted 50%, 25%, 25%. A Fairy has one Vanguard. The Fairy weight depends on the mined block and Vanguard Seeker, or you can enter your own rate. The Wiki does not publish the Vanguard weight for Dead Man’s Chestplate. Its default random weight is zero, with the full guarantee available as an assumption. Milestone awards already received belong in Stored XP. One-off awards are not recurring income.
- **Key costs.** Direct purchase is the default. Forge mode compares buying a Bejeweled Handle with forging from three Glacite Jewels. It uses 192 Enchanted Umber or Tungsten for the matching key. Skeleton Keys require HotM X to forge and use a Perfect Plate, compared with making it from the three constituent plates. Set the opportunity cost of a forge slot, Quick Forge, Cole and Kinetic. Resourceful reduces expected consumption. Key ceilings hold future prices fixed.
- **Nucleus costs.** Charge the lower of the Precursor Apparatus and all six robot parts unless a specific method is selected. Pick the least expensive egg. Odawa can exchange 100 Sludge Juice for a Jungle Key. HotM X converts the completion award into powder, with an assumed equal split between the two powder types. Set your personal powder values if desired.
- **Catacombs.** The model computes the distribution of each available chest by remaining quality and items already rolled. Wither Essence can repeat. Leftover quality becomes Undead Essence. It includes fixed drops, the mutually exclusive M7 shards, dye rolls, chest opening costs and incremental item-specific charges. The optimizer takes the most profitable positive offer and can buy a second if its profit covers the key. Chest offers are assumed independent. The RNG target is applied to the highest accessible chest for an eligible run. By default a hit spends XP when that chest is claimed. You can model spending on appearance instead. For equipment premiums the model uses average upgrades. Edit the values to reflect your market.
- **Dungeon approximations.** The partial-meter chest curve uses 20 intervals with a separate exact guarantee. Paths below probability `10⁻¹⁵` stop branching. Optional Kismet rerolls use a conservative rule, one reroll of a nonpositive top chest when its unconditional incremental value exceeds a feather. Standalone chest values cannot be added together. The Wiki’s M5 Wood overview lists quality 140 while the floor table lists 135. The calculator defaults to 135 and exposes both. See the [verification notes](#verification).
- **Slayer.** Token drops have no meter target. Other drops use their listed mean amount, applicable unlocks, Magic Find capped at 500, shard quantity bonuses and dye rotation. Multiple copies and the probability of at least one drop are separate. The guarantee uses the best published base rate among defeated tiers, with distinct Vampire and dye rules. Keep Pathfinder out of the entered Magic Find if the perk is enabled. Motes and Bits have no automatic exchange rate for boss profit. Enter a personal coin value.
- **Experiments.** Meter XP is 0.1% of the adjusted Superpairs Enchanting XP. XP bottles are valued using experience points from level zero, either prorated or rounded up per cost. Add your actual average extra XP and bottle collections. Repeated resets include level and Bits costs. Match rate is the conditional probability of claiming a displayed pair. A guaranteed appearance still requires collection. Feathers add 150,000 XP each to this meter only.
- **Unpublished Superpairs rates.** The Metaphysical ultra-rare pool starts at the documented 1% divided across 35 rewards. The numeric rates for Supreme and Transcendent are unspecified and start at zero. Standard books (5.618% each), Titanic bottles (1.1236%) and the Legendary Guardian (0.027%) are editable working estimates. The UI marks uncertain rates with **≈**. The model values tracked entries by marginal appearance and collection rates. It does not simulate card layout, click order, competing pairs, puzzles or the value of every possible untracked reward. Use **Additional income** for other loot. Check the rates before relying on absolute profit.

### Prices and availability

The client reads [Hypixel’s public API](https://api.hypixel.net/) directly. No credentials or third-party price aggregator are required. A timestamped snapshot is included for first render. Live prices replace it after a successful refresh. Each feed has its own update time. An online page load starts one refresh. Switching activities, leaving the tab open, returning to it and reconnecting cause no additional price requests. A full reload starts a new visit.

| Feed                                                                 | When requested                      | How it is used                                                                                                                                                                    |
| -------------------------------------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Bazaar](https://api.hypixel.net/v2/skyblock/bazaar)                 | Entry or manual refresh             | Instant buys consume the cheapest asks and instant sells consume the highest bids. Orders use the best bid for a purchase and the best ask for a sale. Order fills are uncertain. |
| [Auction House](https://api.hypixel.net/v2/skyblock/auctions?page=0) | Entry or manual refresh if included | Scan every page with bounded concurrency. Identify active BINs, normalize stacks, exclude recognized upgrades and keep the lowest matching unit price.                            |
| [Election](https://api.hypixel.net/v2/resources/skyblock/election)   | Entry or manual refresh             | Apply relevant mayor and minister perks. Overrides can force each perk on or off.                                                                                                 |
| [Vincent](https://hypixelskyblock.minecraft.wiki/w/Vincent)          | Once cached per SkyBlock year       | Match the current dye rotation from public Wiki data. If unavailable, Auto uses 1×. Select 1×, 2× or 3× manually.                                                                 |

Auction pages are large. Turn off **Include Auction House** on a metered connection. Use **Prices & fees** to refresh one feed at a time. A failed or partial scan keeps the previous complete snapshot. The lowest BIN is an asking price. The Auction House has no guaranteed instant-buyer quote, so Instant uses an editable 3% fast-sale discount. This and the 1,200 coin listing-duration fee are defaults. BIN fees, Derpy, Bazaar Flipper and better NPC sale values are accounted for. Listings can move, be upgraded, vary in liquidity or sell before the next scan.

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
npm run check:corpses
npm run check:chests
npx playwright install chromium
npm run test:ui
```

The browser suite serves the build at `/RNGenius/` and uses controlled API fixtures. It checks the five deep links, both languages, nine viewport widths, all four trading combinations, marker positions and connector clearance above the tracks, per-encounter profit, Sapphire migration, zoom, bonus presets, editable prices, missing costs, auction refresh failures and mineshaft planning. It checks that a visit triggers no background refreshes, samples display fonts at 1× and 2× and verifies the body font and artwork. `check:guide` compares the displayed intervals with full rankings across 46 configurations. Both calculations use the same model and snapshot, so this check establishes internal agreement. `check:corpses` separately tries all 16 opening subsets for each permitted target at sampled XP values and every displayed boundary. Actual in-game outcomes remain probabilistic.

To refresh data, run these maintenance commands from the repository root with Python 3.10+, lxml and curl. They are separate from everyday builds. Source pages are cached in `.cache/`. Move the relevant cached files aside before re-importing changed pages.

```sh
python3 scripts/import_wiki.py
npm run check:chests
node scripts/artwork.mjs
npm run snapshot
npm run verify
```

The fonts ship with the static site. After editing Chinese labels, run `python3 scripts/pixel-fonts.py` with FontTools and Brotli (`python3 -m pip install 'fonttools[woff]'`) to update the Han subset. Check the display headings at 100% browser zoom. Fractional scaling can resample pixel fonts. The game images use normal browser scaling.

Check item IDs, English names, Wiki aliases and icon mappings when items change. Review the diff before publishing. The importer validates table counts and pool weights. `check:chests` compares both reference quality columns for every chest. The release check covered 2,828 rows across 152 columns. Published residual Undead Essence quantities disagree with the remaining quality budget in 48 rows by up to 0.817 essence. The code conserves the published total quality and records those differences separately. All other differences were below 0.0004 percentage points.

## 中文使用说明

- 默认英文，右上角 **EN → 简体中文** 切换界面。玩法、物品、Boss、技能等专有名词保留英文，方便在游戏中查找。无需登录、玩家 UUID 或 API 密钥。设置和估价保存在本机浏览器。
- 收益区右侧从上到下显示 RNG XP 与净收益。Catacombs 先选 **F · Normal** 或 **M · Master**，再选楼层。在[策略设置](docs/qa/settings.webp)中选择目标、规划长度、买入和卖出方式。Frozen Corpses 在这里选择可开启的尸体类型和锁定的 Crystal。Crystal Nucleus 在这里选择 Sapphire Crystal 的获取方式，并可单独锁定 Ruby Crystal 和 Jasper Crystal。每轮都计入 Sapphire Crystal 获取成本。旧配置的免费选项自动切换为最低成本，保留原有 XP。打开**成本与规则**设置钥匙、重抽、消耗品和额外收入。**加成设置**管理个人属性与技能。窄屏通过对应按钮打开这两组设置。
- **RNG Meter** 从 0% 画到当前目标的 100%。自动模式按每 XP 的保底净价值选择目标，途中可临时切换。锁定后只比较所选物品与保留 XP。满进度时优先领取目标，超过门槛的 XP 会保留。
- 目标物品和 XP 进度条位于顶部。每个切换点都标有 XP 和百分比，密集时在色带上方分排交错显示，沿连线向下就能找到切换位置。点策略卡、拖动进度线或按左右箭头预览，金线标出已存 XP，白线标出预览位置。用**局部放大**查看密集区间，点**全部区间**查看切换清单。**已存 XP** 可选，预览不会覆盖它。每个 Catacombs 楼层和 Slayer Boss 分别保存进度。
- **买入**与**卖出**分别选择**即时**或**挂单**，可自由组合。Bazaar 即时交易按对手方价格和订单深度估算。挂单买入按最高买单、挂单卖出按最低卖单估算，成交时间和数量有不确定性。Auction House 按最低 BIN 买入，即时卖出默认在最低 BIN 上折让 3%，可自行调整。
- **全部开启**或**全部关闭**会批量调整当前玩法的常规加成，保留玩家属性、已存 XP、付费选项及自定义估价。在 Frozen Corpses 中也会同时锁定或解锁五种 Crystal，锁定后对应物品会从掉落池移除。Crystal Nucleus 单独保存。点**撤销**可恢复批量操作前的配置。
- 向下滚动或点击顶部行情状态，查看**目标排行与市场行情**。直接在**买入价**或**卖出实收**单元格输入最终单价，支持 12.5M 等写法。回车、Tab 或移开焦点即可生效，Esc 取消。填 0 表示零价，清空或点恢复按钮可单独恢复这一侧的自动报价。自定义卖出实收不会重复扣税。点击物品可改门槛，部分玩法还可修改概率。
- **长期收益**默认考虑 32 次机会，以当前行情估算剩余 XP 的价值。**本次收益**只看本次期望净收益。0 XP 时所有目标的即时加成为零，排行按保底时每千 XP 额外收益排序。
- **Frozen Corpses** 分四条色带展示 Lapis、Umber、Tungsten、Vanguard 的开启建议，共用一个物品目标和同一份 XP。每段同时比较四种尸体的 16 种开启组合。极短区间的当前动作会标在进度线旁。满进度后需在能掉落目标的类型上领取。当前估值不足以覆盖钥匙成本时会提示暂缓领取。可以为不可交易物品设置个人估值。
- 推荐全部开启时，策略写作**开启全部尸体**。四个角色下方分别显示开启后的预计净收益。[右侧汇总](docs/qa/overview.webp)按各类型出现概率计算每遇到一具尸体的平均新增 XP 和净收益，跳过计零。点击对应角色查看[收支、XP 变化与钥匙保本价](docs/qa/profit.webp)。长期收益会单独估算进度对后续收益的影响。选择 **Mineshaft 开启规划**，填入剩余数量，比较先开哪具、选哪个目标、何时停手。还能分别预览命中和未命中后的分支。
- 进入网站时读取一次 Bazaar、Auction House 和 Election，之后仅手动刷新。切换玩法、恢复联网或切回浏览器标签页都不会触发请求。Auction House 需要扫描全部分页，可关闭**包含 Auction House**来节省流量。若刷新失败则沿用完整缓存或内置快照。没有买家的物品按可用的 NPC 价、个人估值或零价计入，必要成本缺价时会提示补全。
- **模型边界**包括部分未公开的 Superpairs 概率、Vanguard 掉落 Dead Man’s Chestplate 的权重、Catacombs 重抽条件，以及规划期末 XP 的估值。近似概率带有 ≈ 标记。极短的切换区间可能被采样遗漏，接近边界时以实际进度计算为准。默认先结算掉落再加入当次 XP。实际利润还会受成交、耗时和个人操作影响。

## Attribution

Source code is licensed under [AGPL-3.0](LICENSE). The [asset manifest](public/art/sources.txt) links the individual Wiki file histories, credits and applicable license terms. Wiki contributions are CC BY-NC-SA 3.0 unless separately noted. Game assets remain the property of their respective owners. The [die logo](public/art/die.svg) uses a 32 × 32 SVG grid. [CSS](src/styles/base.css) draws the stepped borders. All backgrounds, models and item icons come from the game images listed in the manifest.

Body text uses [Inter](public/licenses/inter.txt) and system fonts for Chinese. Headings and prominent values use a renamed and grid-aligned derivative of [Jersey 10](public/licenses/jersey-10.txt) and a renamed Chinese subset of [GNU Unifont 16.0.04](public/licenses/unifont.txt). These fonts use the SIL Open Font License. [Third-party code notices](public/licenses/vendor.txt) cover React, Tabler Icons and fflate.
