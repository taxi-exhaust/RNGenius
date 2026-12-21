# RNGenius

A bilingual [Hypixel SkyBlock RNG Meter](https://hypixelskyblock.minecraft.wiki/w/RNG_Meters) calculator. Compare the expected net coins from targeting each item, saving progress and opening or skipping a Frozen Corpse. English is the default. Choose **EN → 简体中文** for the [Chinese interface](#中文使用说明).

[Open RNGenius](https://taxi-exhaust.github.io/RNGenius/) · [Jump to M4](https://taxi-exhaust.github.io/RNGenius/catacombs/?floor=M4) · [Drop chances](#reading-drop-chances) · [Calculation notes](#model) · [Data and sources](#references) · [Development](#development) · [Design QA](design-qa.md)

![RNGenius activity picker above the SkyBlock Village square](docs/qa/start.webp)

## How to use it

On your first visit, choose one of the five activities. Click **RNGenius** or **?** in the calculator to return to the start screen. Opening the site again resumes the last activity on this browser. Direct links still open the requested activity and floor.

Use the gear in the header to open **Display settings**. **Scene brightness** adjusts the entire background from 60% to 200% in steps of 5%. With **Background parallax** on, only the scenery moves. The panels, controls and game models stay fixed. You can toggle **Animations** separately. The browser remembers these choices across activities. A system preference for reduced motion pauses both effects.

1. Use the tabs to switch activities. On [wide screens](docs/qa/workspace.webp), activity controls stay on the left as you scroll. For Catacombs, choose **F · Normal** or **M · Master**, a floor and a pre-Paul score. For Slayer, choose a boss and tier. For Experiments, select your Superpairs stakes. Enter your **Stored XP** in the **RNG Meter** header, including any fractional XP. Each Catacombs floor and Slayer boss has its own balance.
2. Start with **Modifiers** in the right panel. On a phone, tap the sliders icon for [**Settings**](docs/qa/settings.webp) in the header to open the same two tabs. Set your stats and perks here. For Slayer, adjust quest discounts or the value of Motes under **Quest costs** on this tab.
3. Switch to [**Strategy settings**](docs/qa/strategy.webp). Choose **Auto** to compare eligible items or pin a target. Both modes can recommend leaving the meter empty, even when full. Under **Long term**, select a number of attempts or **Repeated play**. Choose **Next action** to maximize immediate coins. Set **Buy** and **Sell** independently to **Instant** or **Order**. Open **Advanced strategy settings** at the bottom for corpse key costs, chest discounts, consumables, top-ups and extra income.
4. Follow **Recommended now** for your next attempt. You may need to leave the meter empty, select an item or claim a guarantee. For example, with one chest, no reroll and **Discard short intervals** at 0%, [M3 at 1 XP](docs/qa/catacombs.webp) can recommend Recombobulator 3000 while First Master Star remains the **100% goal**. Select the item name for its odds and prices.
5. Open [**Why this plan?**](docs/qa/reason.webp) on the scene to see how your XP, prices and costs affect the choice. On phones the profit summary follows the meter. Click the profit total for a [breakdown](docs/qa/overview.webp). **Net now** includes the selected target’s expected extra drops, minus costs. **Profit incl. XP** adds the expected change in later rewards when you gain XP or spend it on a hit.
6. Read the strategy cards above the colored tracks in **RNG Meter**. The gold line with a downward triangle marks your progress from zero to the full XP requirement of your goal. On Frozen Corpses, one line spans all four tracks. Drag the line or click anywhere on a track to set XP. With the slider focused, use the arrow keys to adjust by 1 XP.
7. Select a strategy card, use the interval arrows or pick a row in **All ranges** to jump to a visible interval. **Each change saves your XP** and updates the recommendation, profit and ranking. To inspect the switching points without changing your balance, use **Zoom here** or read the XP and percentage limits in **All ranges**.
8. Click the price timestamp to reach [**Target ranking & market**](docs/qa/market.webp). The table shows the first 10 results after applying your search, filters and sort order to the full list. Use **Show all** below the table to see every match and **Collapse** to return to the first 10. The table marks the current selection, 100% goal and pinned items separately. Expand **How to read this table** for the ranking and odds definitions. Click any item to pin a target or change the XP requirement. **Prices & fees** shows each feed’s timestamp and the selling rules. The site refreshes prices on entry and whenever you press the refresh icon.

**Discard short intervals** simplifies chart cards, tracks and arrows. Its default is 1% of the meter. Use 0% to see every detected switch. Each profile saves its threshold from 0–100% with up to two decimals. **Recommended now**, the cursor readout, **All ranges**, profits and the mineshaft planner keep the original decisions at every setting.

**Stored XP and RNG Juice.** Enter your balance before any manually added RNG Juice. The gold line includes that Juice and stops at the XP it provides when dragged to the left. For example, set one bottle of RNG Juice at 10,000 XP in Experiments. Moving the meter to 200,000 XP saves 190,000 XP. Automatic Ananke Feather suggestions leave both the saved balance and the gold line unchanged.

**Edit prices in the table.** Enter a final unit cost in **Buy** or the proceeds after fees in **Net sell**. Type a number or use K, M, B and T suffixes, such as 12.5M. Press Enter or Tab, or leave the field to apply. Esc cancels an edit. Zero is a valid price. Clear the field or click its reset arrow to restore that side’s automatic quote. Overrides follow the item across activities and trade modes.

**Strategy settings** includes a **Guide** for the active profile. Choose the Frozen Corpse types you are willing to open. Under **Crystals you hold**, select each Crystal directly to remove it from the drop pool. Select it again after using it. Crystal Nucleus tracks Ruby and Jasper independently. Its **Sapphire Crystal source** menu compares the cost of six robot parts with one Precursor Apparatus. Choose **Lowest cost** to use the cheaper option or pick either source yourself. Every run includes the displayed cost. Old profiles with a free source retain their XP and use **Lowest cost**.

**All on** and **All off** set recurring bonuses to maximum or zero. On Frozen Corpses they also set or clear all five entries in **Crystals you hold**. This leaves Crystal Nucleus unchanged. Player stats, XP, prices, target and paid actions stay as entered. **Undo** restores your previous bonus mix during the current visit. **Reset** restores the modifier defaults for this profile.

**Long term** estimates average net coins per generated mineshaft for Frozen Corpses. Other activities use **Plan for** to choose how far ahead to look. **Next action** maximizes expected net coins from the current attempt, with no added value for future XP. In the single Mineshaft planner the attempt covers the whole visit.

| Activity                                                                    | Scope                                       | Decisions and modifiers                                                                                                                                        |
| --------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Frozen Corpses](https://taxi-exhaust.github.io/RNGenius/frozen-corpses/)   | Lapis, Umber, Tungsten, Vanguard            | Open or skip, per-key ceiling, market or forge, held Crystals, Resourceful, corpse milestones, extra rolls, powder and Fairy frequency                         |
| [Crystal Nucleus](https://taxi-exhaust.github.io/RNGenius/crystal-nucleus/) | 17 targets                                  | Seven guaranteed Fine Gemstones, 14–20 regular rolls, bonus roll sources, held Crystals, Sapphire and Amethyst acquisition choices, eggs, compasses and passes |
| [Catacombs](https://taxi-exhaust.github.io/RNGenius/catacombs/)             | F1–F7 and M1–M7, 76 chest tables            | Rank, class milestone, boss completion, quality, chest price, stars and upgrades, optional second chest and automatic Kismet reroll                            |
| [Slayer](https://taxi-exhaust.github.io/RNGenius/slayer/)                   | All six bosses, tier III to each maximum    | Unlock level, highest tier cleared, Magic Find, Hunting Fortune, quest discounts, Aatrox, miniboss tokens, Bits and Motes                                      |
| [Experiments](https://taxi-exhaust.github.io/RNGenius/experimentation/)     | All six Superpairs stakes, 58 meter targets | Wisdom, skill XP, Guardian rarity and level, Enderman VIII, match rate, XP bottles, daily resets, Bits and Ananke Feather recommendations                      |

**Frozen Corpses share one XP bank.** By default, choose a target according to the type you see. **Preselect one target for the chart** compares single presets for all four types. The ranking always compares these presets. The single Mineshaft planner can still adapt to the contents of your shaft. Pinning restricts the chart and planner to that item, banking XP and skipping. In Auto the guarantee with the highest net return per XP sets the scale. Other actions remain available at and beyond 100%.

Below **RNG Meter**, the four **Profit if opened** cards show what you would earn by opening each type, even when the recommendation says **Skip**. In **Long term**, the headline includes XP and the smaller number shows net coins now. [The summary](docs/qa/overview.webp) averages new XP and profit per corpse encountered. It weights each type by how often it appears and counts every skip as zero. Click a corpse for its [key cost, break-even price and XP calculation](docs/qa/profit.webp). When progress is worth more than a shortfall on the key, a long-term plan can recommend opening at an immediate loss.

If you know which bodies are present, choose [**Plan a single Mineshaft**](docs/qa/mineshaft.webp) and enter the remaining counts. The planner tries every order and target for up to four bodies or a single Vanguard. It can stop early. Use **Hit** and **Miss** on a step to preview later decisions. The preview leaves stored XP untouched.

**Catacombs chest decisions**

1. **Dungeon Chest Key** is on by default in **Strategy settings**. Keep it on to consider buying a second chest when its net profit covers the key. Turn it off to limit purchases to one chest. Profiles with the old reroll toggle start with the key enabled. Each floor remembers subsequent changes.
2. Check the highest available chest first. When a strategy card says **Kismet below cutoff**, compare the first offer’s net profit (sale proceeds after fees minus the opening cost) with the condition shown in **RNG Meter** at your XP. A [**Kismet Feather**](https://hypixelskyblock.minecraft.wiki/w/Kismet_Feather) can pay off with no target selected, with the target already in the chest or at a full meter. In **Long term**, use the separate condition for a first roll containing the target when the meter shows one.
3. Reroll only when the expected return after the feather cost is **strictly higher** than the value of keeping the first offer. Keep the offer on a tie. The calculator assumes the same drop odds and guarantee apply to the replacement roll. Below 100%, rerolling can cost you a target you already saw.
4. You can reroll one unopened chest once per run. Rerolling replaces the original loot permanently and consumes a feather even if you pass on the new offer. You can adjust its buy price in the market table.
5. Open the profit breakdown and find **Kismet Feather · Automatic reroll**. It compares the plan with keeping every first roll. The average cost per run is the feather price times the reroll chance. The gains already include that cost and count toward the displayed profit.

The first appearance of the selected item in the highest eligible chest spends meter XP. A reroll cannot refund that XP or spend it a second time. Buy the combination of chests with the highest positive net profit after opening costs and any key cost. In the [F5 example at 19,050 XP](docs/qa/f5-profit.webp), score 300 and a 32-run horizon, the bundled prices without mayor perks favor selecting Recombobulator 3000. Its guaranteed appearance spends 19,050 XP even if you leave the chest unopened. The run adds 300 XP.

**[M4 example](docs/qa/kismet.webp).** Use the bundled prices, a score of 300 and the default key setting. Pin Spirit Mask and choose **Next action**. The meter recommends a conditional reroll at [39,145–87,899 XP](docs/qa/kismet-ranges.webp). At 43,950 XP, reroll the Obsidian Chest if its first offer’s net profit is below 115,086.05 coins. After feather costs this [adds an estimated 23,890.21 coins per run](docs/qa/kismet-profit.webp). Switch to **Long term** over 32 runs at the same XP and the plan keeps the first roll.

**[M7 example](docs/qa/m7.webp).** At score 300 with the bundled prices and key enabled, pin Wither Catalyst and choose **Next action**. Set **Discard short intervals** to 0% to see both the empty-meter and targeted intervals. At 5,210 XP, reroll a Bedrock Chest below 652,644.11 coins of net profit, even if it contains Wither Catalyst. The [breakdown](docs/qa/m7-profit.webp) estimates that 0.21% of all runs replace a first roll containing the target. Those runs count as hits. The overall meter hit rate is 26.42%. For a [full-meter example](docs/qa/m7-guarantee.webp), pin Necron Dye at 1,000,000 XP. The dye is guaranteed on both rolls under this model. Other loot can still change.

**Experiments and Ananke Feathers**

Open **Modifiers → XP per Superpairs board** to set **Other skill XP boosts**. The default is 0%. For a temporary +30% event, enter 30 while it runs and return the field to 0 afterward. Check **RNG XP gained** in the overview or **New RNG Meter XP** in the profit breakdown. With 20 Enchanting Wisdom, no extra pair XP and no other bonuses, Metaphysical’s 400,000 base XP gives +480 meter XP. At Pity 10, it gives +528.

1. Read the strategy card at your current XP before starting Superpairs. **Ananke × 2** means use two [Ananke Feathers](https://hypixelskyblock.minecraft.wiki/w/Ananke_Feather) before the attempt. **No Ananke** means use none. Each feather adds 150,000 meter XP directly, without a Pity bonus or a reroll. Reaching the selected item’s XP requirement guarantees the pair appears. You still have to match it.
2. **Auto** compares every available target and feather count together before each attempt. The item with the highest net guarantee value per XP sets the chart’s **100% goal**. Even at that mark, a different item can pay more. To plan for a specific item, pin it.
3. In **Long term**, **Strategy settings → Allow Ananke payback on later boards** is on by default and saved per stake. At 30M per feather and 110M net for First Strike V, spending 120M at 0 XP can pay off over several experiments. Turn the switch off to require higher expected net coins on this board. With a 100% match rate, three feathers at 50,000 XP can still pay for themselves. **Next action** always considers the current board alone.
4. The buy price is editable in the market table. If the price is missing, the plan uses zero feathers. Edit the odds under **Advanced strategy settings → Reward rates**. Each row in the ranking shows its own best Ananke quantity and deducts its cost. Under **Next action** at 200,000 XP on Metaphysical, the bundled prices favor two feathers for First Strike V and none for Protection VI.
5. To reproduce the [200,000 XP example](docs/qa/ananke.webp), choose **Metaphysical**, pin **First Strike V** and select **Next action**. With the bundled prices, a feather costs 32,900,000 coins. At 200,000 XP, two feathers reach 500,000 XP for 65,800,000 coins. At 350,000 XP, use one. At 500,000 XP, use none. The [profit breakdown](docs/qa/ananke-profit.webp) includes the purchase cost. After playing, clear any Juice already used and enter your actual remaining XP.

The site uses no player ID or API key. It places no trades. Settings, item overrides and price caches stay in local browser storage. Older global buy, sell and objective settings become the initial values for each independent strategy. Floors and bosses have their own XP. Tiers of one boss share stored XP and player stats, as do Superpairs stakes. Drop-rate overrides for Slayer and Superpairs follow the current tier or stakes. Language, quotes, manual prices and fees apply across the site. **Reset modifiers** keeps stored XP and the current trade settings.

## Reading drop chances

The [market table](docs/qa/mask.webp) has two sortable probability columns. **Drop chance** is the chance of at least one copy with no target and your current modifiers. **Meter hit** measures the chance of a hit if you select that item at the displayed XP. Use **Other items** to see ordinary rewards. **Cost only** marks a supply or a price reference that cannot drop in this setup. Click an item to inspect its sources. The profit breakdown shows the chance next to the average quantity, which can exceed one.

- **Catacombs** combines independent first rolls across the available chests using `1 − ∏(1 − p)`. [Chest details](docs/qa/chest.webp) compare each chest before and after selection. The meter affects the highest eligible chest. The hit column counts the target appearing in that chest on either roll. It includes targets replaced by Kismet or left unpurchased.
- **Frozen Corpses** weights the [individual opening probabilities](docs/qa/ordinary.webp) by encounter frequency. Natural odds assume you open every type. Meter hits account for the optimal skips and your exclusions.
- **Crystal Nucleus** includes fixed rewards, so Fine Gemstones have a 100% chance even when a random roll adds extra copies. **Slayer** rates are per kill. **Experiments** rates are per collection attempt and include matching. Item details also show the chance a pair appears before matching.
- **Unknown** marks an unpublished rate. Enter observed XP bottle collection odds in the item dialog and average bottle counts under Modifiers. A stack size alone cannot determine a probability. **≈** marks estimates. A temporarily unavailable target retains its known XP without entering the active ranking.

### Target checks

The December 20, 2026 review covers 299 Catacombs floor targets across 76 chests, 104 Slayer boss targets, 58 Experiments targets, 26 Frozen Corpses targets and 17 Crystal Nucleus targets. The same item can count on multiple floors or bosses. Unlocks, stakes and available chests restrict the active list.

- [M4 Spirit Mask](https://hypixelskyblock.minecraft.wiki/w/Spirit_Mask) is selectable at **87,900 Dungeon Score**, confirmed from the in-game menu. [NEU's original record](https://github.com/NotEnoughUpdates/NotEnoughUpdates-REPO/pull/2351) predates the February 26 drop-rate change. The [Obsidian Chest](https://hypixelskyblock.minecraft.wiki/w/The_Catacombs_-_Floor_IV/Master_Mode_Loot) has total weight 293. The confirmed Spirit Mask and Second Master Star scores agree with that total. The importer recalculates the 20 M4 rows that still used 292 with `floor(300 × 293 / weight)`. Item-level overrides take priority.
- [Wither Shard](https://hypixelskyblock.minecraft.wiki/w/Wither_Shard) can appear in F7 Bedrock and M7 Obsidian. It is absent from the in-game F7 menu, so it only contributes ordinary drops and weight.
- [Giant Killer VII](https://hypixelskyblock.minecraft.wiki/w/Giant_Killer_Enchantment) joined M6 Bedrock on December 7, after the published meter list. Its eligibility is unverified. It contributes normal drops, and **Auto** excludes it from target decisions. You can manually simulate it at an estimated 81,540 Dungeon Score or enter a custom threshold. Its separate Superpairs target is unaffected.

The [importer](scripts/import_wiki.py) checks the highest chest against each floor’s target list in both directions. New unexplained differences require review. The [drop tests](tests/drops.test.ts) exercise all five activities, lower-chest rewards, fixed stacks, unavailable targets, exclusions and overrides.

## Model

### What is optimized

Let `x` be the XP on the gold line, including any manual [RNG Juice](https://hypixelskyblock.minecraft.wiki/w/RNG_Juice). Let `y` be the XP just before the roll. In Experiments, `y = x + 150,000 × n` for `n` Ananke Feathers. Elsewhere `y = x`. For a target costing `C` XP, the selected drop rate or weight is multiplied by `1 + 2 × min(y / C, 1)`. At the threshold the next eligible roll is guaranteed. A target hit spends `min(y, C)`. A miss keeps `y`, including any feather XP. The current attempt’s XP is added once afterward. Pity, the Daemon Shard attribute, adds 1% meter XP per level to earned XP. Juice and feathers receive no Pity bonus.

For each eligible action, let `cash` be the expected sale proceeds after all costs, `p` the probability of at least one target hit, `a` the awarded XP and `V` the expected value of subsequent opportunities. The solver compares

```text
cash + p × V(max(0, y − C) + a) + (1 − p) × V(y + a)
```

against leaving the meter unselected. The latter keeps the earned XP without risking a reset. **Plan gain** compares each target with that baseline. At zero XP before the roll, the meter adds no drop chance. Ranking then uses net incremental value per 1,000 XP at the guarantee, including the shortfall on an otherwise unprofitable key.

**Reading the earnings panel.** The current target can differ from the 100% goal. To reproduce the [M3 example at 1 XP](docs/qa/catacombs.webp), use the bundled prices, set **Discard short intervals** to 0%, disable **Dungeon Chest Key** and price Kismet Feather at 1B to rule out rerolls. The plan can select Recombobulator 3000 while First Master Star sets the meter scale. Clear the price override afterward. To isolate the effect of this attempt, the panel subtracts the value of keeping the existing XP balance for later attempts.

```text
Net now          = expected sale proceeds − costs, including any feather purchases
XP value change  = p × V(max(0, y − C) + a) + (1 − p) × V(y + a) − V(x)
Profit incl. XP  = net now + XP value change
```

This counts the selected drop once and excludes the starting balance. Spending progress on a guarantee can make the XP term negative. With bundled Instant prices at 2,486,200 XP and no bonuses, opening Tungsten costs about 652,669 coins more than its expected loot. Its XP adds about 533,557 coins of future value. The resulting loss of about 119,112 coins favors skipping.

**Frozen Corpses policy.** For the main chart, let Q(i,t) be the expected net coins plus the continuation value after opening type i with target t. Include the choice to leave the meter off. Weights w(i) are per encounter. A skipped, disabled or unpriced body contributes only the unchanged value of the XP bank.

```text
Choose after observing the type    Σᵢ w(i) × max(V(x), max over t of Q(i,t))
Preselect one target               max over t of Σᵢ w(i) × max(V(x), Q(i,t))
```

The [long-term solver](src/domain/shaftPolicy.ts) maximizes net coins per generated shaft. Let F(S,x) be the best value with inventory S and balance x. Leaving gives V(x). Opening a body adds its net payout and the expected value of the smaller inventory, with separate XP balances for hits and misses. The solver optimizes each layout before weighting by its spawn probability. An empty or skipped shaft still counts. The resulting equation is **average + V(x) = E[F(S,x)]**. The chart compares individual openings using this continuation. Enter the full inventory in the planner to account for the other bodies in the same visit.

Policy iteration propagates hit and miss probabilities to the exit XP and solves a damped linear system for the change in relative value. After each improvement, the minimum and maximum of E[F(S,x)] − V(x) bound the average on the grid. The solver keeps the narrowest range across up to 32 corrections and flags a range wider than one coin. Individual actions near switching points can still change with grid spacing. Typical Shattered Locket settings use a 5,000 XP step with additional points at guarantees and reset balances. The grid covers two reference cycles plus a buffer, extending to higher thresholds with wider steps. Continuation values above its upper bound use the last grid value. Hit and miss XP in the current shaft retain actual overfill.

**Other activities.** The 100% mark is set by the best net guarantee value per XP, or by the pinned item. Auto compares all eligible items and saving XP at every step, including at and above 100%. Pinning limits that comparison to the item and saving. The solver uses the actual XP after each hit or miss. **Next action** puts no value on retained progress.

**Long term** offers 8, 32 (default), 64 or 128 attempts including this one. Remaining XP at the end uses the scale item’s net guarantee value per XP, subject to the Experiments cap below. Prices and modifiers stay fixed.

**Repeated play** optimizes average net coins per attempt at fixed prices and settings. The [solver](src/domain/repeatPolicy.ts) finds the average `g` and relative value of stored XP `h` by policy iteration on a grid.

```text
g + h(x) = max over actions of E[net coins + h(next XP)]
```

Every attempt can choose a new target and purchase plan. The solver uses the earned XP spacing for up to 1,800 steps on the main scale, adds points around guarantees and feather thresholds and extends the grid past all targets with wider spacing. Values beyond its last point use that endpoint. The range in **How it works** comes from the smallest and largest one-step gains on this grid. If the spread exceeds one coin after 28 updates, the app shows a warning. The range excludes uncertainty in prices, game rules and interpolation. At the bundled prices without mayor perks, pinning Divan’s Alloy and earning 1,000 XP per run gives a first reachable switch to saving at 544,000 XP.

**How chart simplification works.** Each original interval spans the XP from its start to the next switch. Divide that length by the full meter XP and discard the interval only if the result is strictly below the threshold. The 100% action stays fixed and takes no share of discarded XP. If every earlier interval is too short, keep the longest one, taking the earliest in a tie.

Split each continuous gap equally between its surviving neighbors. The left strategy gets the extra XP for an odd length. At the start of the meter, extend the first surviving strategy back to zero. At the end, extend the last one up to the 100% boundary.

Merging a short range changes only its visual representation. In Experiments, adjacent cards for the same action, target and feather count then share a single label. The cursor and **All ranges** retain the original ranges. Ananke quantities, Kismet decisions, drop odds and earnings use the exact input XP.

With bundled Instant prices, the default long-term Frozen Corpses strategy opens Lapis and skips Tungsten at 2,486,200 XP at both 0% and 1%. In **Next action** with **Preselect one target for the chart** enabled, a 2% chart threshold splits the short 60,000–99,999 XP range at 80,000 XP. The exact recommendation at 80,000 XP still claims Refined Umber for an estimated 2,337,193 net coins per encounter.

The [fixed-price test](tests/shaft-policy.test.ts) uses the [same net quotes](tests/fixtures/corpse-prices.json) as the comparison with [Glacite Lab](https://github.com/exhaust-pipe/Glacite_Lab/tree/126d3b87c631164492c57e91f4b782ce7c7aefdb), max bonuses, held crystals, 8.6% Fairy and a dye multiplier of 1. The grid estimate is about 1,042,850 net coins per shaft. With only Vanguard remaining, the plan skips at 2,450,000 and 2,499,500 XP, then claims Shattered Locket at 2,500,000 XP.

The solver evaluates current XP directly. For later values it interpolates on an adaptive grid with a base budget of 6,144 for fixed-length plans, plus extra points on both sides of guarantees. The chart shares that future value function and covers one cycle from zero to the required XP. It probes the range, thresholds and relevant grid transitions, then resolves detected changes to a single integer XP. Very narrow intervals can escape sampling. Enter exact XP near a boundary or when you have fractional progress.

For a **known mineshaft**, the order and hit branches are evaluated at each reachable XP using memoization. Only opportunities after leaving the shaft use the approximate continuation. With **Next action**, the known shaft is optimized as a complete visit and leftover XP is valued at zero. In **Long term**, the known shaft’s total includes the expected change in the value of the XP bank at exit. The step estimates use the same value function and average over hit and miss branches. **All ranges** reports expected profit and new XP per random encounter at the displayed progress.

### Activity assumptions

- **Corpses and Nucleus.** Matching stack sizes receive the weight increase together, and the denominator changes on every draw. Rolls are uniform over the published integer ranges, with independent extra rolls. `1 − E[(1 − p)^N]` is the probability of at least one hit. Expected quantities are calculated separately. Dyes can replace a normal roll. A full meter replaces one normal roll by default. Switch **Extra roll at full meter** if modeling an additional reward. Mark already-held crystals as locked to remove them from the pool.
- **Frozen Corpses.** A non-Fairy shaft averages 2.5 bodies plus the extra corpse chance. Types are weighted 50%, 25%, 25%. A Fairy has one Vanguard. The Fairy weight depends on the mined block and Vanguard Seeker, or you can enter your own rate. The Wiki does not publish the Vanguard weight for Dead Man’s Chestplate. Its default random weight is zero, with the full guarantee available as an assumption. Milestone awards already received belong in Stored XP. One-off awards are not recurring income. The model assumes a target hit ends its boost within that body. For per-draw hit probability p > 0 and random roll count N, the expected number of boosted draws is (1 − E[(1 − p)^N]) / p. Later draws use ordinary weights. Crystal Nucleus continues to boost all draws.
- **Key costs.** Direct purchase is the default. Forge mode compares buying a Bejeweled Handle with forging from three Glacite Jewels. It uses 192 Enchanted Umber or Tungsten for the matching key. Skeleton Keys require HotM X to forge and use a Perfect Plate, compared with making it from the three constituent plates. Set the opportunity cost of a forge slot, Quick Forge, Cole and Kinetic. Resourceful reduces expected consumption. Key ceilings hold future prices fixed.
- **Nucleus costs.** Charge the lower of the Precursor Apparatus and all six robot parts unless a specific method is selected. Pick the least expensive egg. Odawa can exchange 100 Sludge Juice for a Jungle Key. HotM X converts the completion award into powder, with an assumed equal split between the two powder types. Set your personal powder values if desired.
- **Catacombs.** The model computes the distribution of each available chest by remaining quality and items already rolled. Wither Essence can repeat. Leftover quality becomes Undead Essence. It includes fixed drops, the mutually exclusive M7 shards, dye rolls, chest opening costs and incremental item-specific charges. The optimizer chooses purchases by net coins, taking the best positive offer and a second if its profit covers the key. Chest offers are assumed independent. The RNG target is applied to the highest accessible chest for an eligible run. For equipment premiums the model uses average upgrades. Edit the values to reflect your market.
- **Kismet Feather model.** The calculator considers one reroll of the highest available chest. It values the other chests as unseen, independent offers, allowing for the current key setting. If you already know their contents, your best choice may differ. The replacement uses the same score, drop odds, target and guarantee. At 100%, the target is guaranteed again and the rest of the loot can change. If the feather price is unavailable, the plan keeps the original offer.
- **Reroll profit.** The [calculator](src/domain/kismet.ts) compares the first offer’s contribution to the best purchase plan with the expected contribution of a fresh roll after paying for the feather. A tie favors keeping the original. **Long term** accounts for the expected cost of spending XP when choosing a target and when rerolling a miss. After a first hit, keeping and replacing the offer leave the same XP balance, so the comparison uses coins alone.
- **Meter hit.** Let `p` be the probability of seeing the selected item on one roll of the highest eligible chest. Let `r_m` be the share of all runs where the first roll misses and you reroll. The hit probability is `p + r_m × p`. A target seen on both rolls counts once. The run grants new XP once after the rolls.
- **Dungeon approximations.** The partial-meter chest curve uses 20 intervals with a separate exact guarantee. Paths below probability `10⁻¹⁵` stop branching. Standalone chest values cannot be added together. The Wiki’s M5 Wood overview lists quality 140 while the floor table lists 135. The calculator defaults to 135 and exposes both. See the [verification notes](#verification).
- **Slayer.** Token drops have no meter target. Other drops use their listed mean amount, applicable unlocks, Magic Find capped at 500, shard quantity bonuses and dye rotation. Multiple copies and the probability of at least one drop are separate. The guarantee uses the best published base rate among defeated tiers, with distinct Vampire and dye rules. [Magic Find can give multiple packs](https://hypixel.net/threads/hypixel-skyblock-0-27-3-magic-find-rework-accessory-bag-revamp-and-more.6169127/). The full-meter interaction remains unconfirmed. For natural mean pack count `q` after modifiers, the default guarantee uses `max(1, q)`. **Keep boosted copies at full meter** simulates `max(1, 3q)`. Both spend XP once. Keep Pathfinder out of the entered Magic Find if the perk is enabled. Motes and Bits have no automatic exchange rate for boss profit. Enter a personal coin value.
- **Unknown Superpairs rates.** Supreme and Transcendent have no published numeric ultra-rare pool rate in the data used here. Until you enter a rate, the estimate excludes unquantified natural appearances, includes guarantees and honors individual overrides. The warning flags this assumption. **Assume a 0% pool rate** makes zero explicit.
- **Superpairs inputs.** Enter only the extra XP from matched pairs before bonuses in **Base XP from pairs**. Leave out preliminary minigames and the fixed completion reward already included for your stakes. If you enter a Guardian level, subtract its contribution from **Enchanting Wisdom**. The calculator adds 0.3 Wisdom per Guardian level.
- **Experiments XP.** Following the [community Wiki](https://hypixelskyblock.minecraft.wiki/w/RNG_Meters#RNG_Meter_Boosts), RNGenius estimates `skill XP = (fixed Superpairs XP + base XP from pairs) × (1 + total Wisdom / 100) × (1 + other skill XP boosts / 100 + Derpy bonus)`. Derpy adds 0.5 when active. Then `RNG Meter XP = skill XP / 1,000 × (1 + Pity level / 100)`. The figures are estimates. In-game rounding is unverified.
- **Other effects.** Mythic Guardian’s Lucky Seven raises ultra-rare book odds. Derpy quadruples applicable sales taxes.
- **Experiments costs and matching.** XP bottles are valued using experience points from level zero, either prorated or rounded up per cost. Add your actual average extra XP and bottle collections. Repeated resets include level and Bits costs. Match rate is the conditional probability of claiming a displayed pair. A guaranteed appearance still requires collection.
- **Ananke Feather count.** With **Auto**, the solver checks every whole count from zero up to the fewest feathers needed to reach the highest XP requirement among eligible targets. Pinning an item limits this search to its own XP requirement. The model assumes consecutive uses are possible. The built-in requirements need at most 17 feathers from zero XP. Custom requirements can take the search up to 100 feathers per attempt, the previous input limit. The actual in-game limit is unverified. Each feather costs its buy price. If two plans have the same total return and payback on later boards is off, the larger immediate coin gain wins. Remaining ties favor fewer feathers.
- **Ananke purchase rule.** Multiply the increase over the natural appearance rate by the match rate and the net sale price, then subtract the feather cost. With payback on later boards disabled, this result must exceed the best return without feathers at the original balance. Shared loot and fixed expenses cancel. This check applies to each future board. To keep switches stable, the solver aligns the XP thresholds for different feather counts and matches. Fixed-length plans also trace thresholds back by each board’s XP credit. For irregular custom requirements, the grid prioritizes direct thresholds, then combinations of successive matches. If the direct thresholds exceed the sampling budget, the solver uses its general grid. The tie check on future value allows a relative error of 10⁻⁸ of the immediate coin difference, capped at one coin. It never relaxes the current-board purchase rule.
- **Ananke Feather value.** **Next action** maximizes this attempt’s expected net coins after all costs. **Long term** also optimizes purchases at each future XP balance. For fixed-length plans with a buy price, the final XP value per point is `min(net guarantee value per XP, feather price / 150,000)`. This prevents the solver from buying progress simply to hold it at an inflated value when the planning period ends.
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
- [Kismet Feather](https://hypixelskyblock.minecraft.wiki/w/Kismet_Feather), [Dungeon Reward Chest](https://hypixelskyblock.minecraft.wiki/w/Dungeon_Reward_Chest) and 14 floor loot pages, including [F7](https://hypixelskyblock.minecraft.wiki/w/The_Catacombs_-_Floor_VII/Loot) and [M5](https://hypixelskyblock.minecraft.wiki/w/The_Catacombs_-_Floor_V/Master_Mode_Loot)
- [Slayer](https://hypixelskyblock.minecraft.wiki/w/Slayer), the six boss tables in [the importer](scripts/import_wiki.py), [Magic Find](https://hypixelskyblock.minecraft.wiki/w/Magic_Find) and [Aatrox](https://hypixelskyblock.minecraft.wiki/w/Aatrox)
- [Experiments](https://hypixelskyblock.minecraft.wiki/w/Experiments), [Ananke Feather](https://hypixelskyblock.minecraft.wiki/w/Ananke_Feather), [Guardian Pet](https://hypixelskyblock.minecraft.wiki/w/Guardian_Pet), [Enchanting Wisdom](https://hypixelskyblock.minecraft.wiki/w/Enchanting_Wisdom) and [Experience](https://hypixelskyblock.minecraft.wiki/w/Experience)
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

The browser suite serves the build at `/RNGenius/` and uses controlled API fixtures. It checks the five deep links, both languages, nine viewport widths, display preferences, reduced motion, first visits, returning to the picker, activity and floor restoration, pinned controls, all four trading combinations, XP entry and saved track changes, ranking expansion, marker positions and connector clearance above the tracks, XP-adjusted profit, Ananke Feather recommendations, independent strategy profiles and legacy migration, Sapphire source costs, zoom, bonus presets, editable prices, missing costs, auction refresh failures and mineshaft planning. It checks that a visit triggers no background refreshes, samples display fonts at 1× and 2× and verifies the body font and artwork. `check:guide` compares the displayed intervals with full rankings across 68 configurations. Both calculations use the same model and snapshot, so this check establishes internal agreement. `check:corpses` checks both the best action per visible type and all 16 opening subsets for each permitted preset at sampled XP values and every displayed boundary, including full progress. Actual in-game outcomes remain probabilistic.

To refresh data, run these maintenance commands from the repository root with Python 3.10+, lxml and curl. They are separate from everyday builds. Source pages are cached in `.cache/`. Move the relevant cached files aside before re-importing changed pages.

```sh
python3 scripts/import_wiki.py
npm run check:chests
node scripts/artwork.mjs
npm run snapshot
npm run verify
```

English headings and prominent values use the bundled Grid pixel font. Chinese text uses the system sans-serif font, including in mixed-language headings. To rebuild Grid, install `fonttools[woff]` and run `python3 scripts/pixel-fonts.py` after `npm ci`. Check the narrow mobile layout in both languages.

Check item IDs, English names, Wiki aliases and icon mappings when items change. Review the diff before publishing. The importer validates table counts and pool weights. `check:chests` compares both reference quality columns for every chest. The release check covered 2,828 rows across 152 columns. Published residual Undead Essence quantities disagree with the remaining quality budget in 48 rows by up to 0.817 essence. The code conserves the published total quality and records those differences separately. All other differences were below 0.0004 percentage points.

## 中文使用说明

点击顶栏齿轮打开**显示设置**。**场景亮度**可在 60% 至 200% 之间调节，每档 5%，整张背景同步变化。开启**背景视差**后，移动鼠标时只有背景移动，面板、操作控件和游戏模型保持固定。**切换动画**可单独开关。浏览器会为所有玩法保存这些偏好。系统启用“减少动态效果”时，两项动效均会暂停。

### 选择玩法和策略

1. 首次打开首页时，从[开始界面](docs/qa/start-mobile.webp)选择玩法。点击详情页的 **RNGenius** 或 **?** 可返回。再次打开首页会恢复上次的玩法。直接打开玩法或楼层链接时，以链接为准。默认英文，右上角 **EN → 简体中文** 切换界面。玩法、物品、Boss、技能等专有名词保留英文，方便在游戏中查找。无需登录、玩家 UUID 或 API 密钥。设置和估价保存在本机浏览器。
2. Catacombs 先选 **F · Normal** 或 **M · Master**，再选楼层并填写不含 Paul 加分的评分。Slayer 选择 Boss 和 Tier，Superpairs 选择档位。在 **RNG Meter** 标题栏输入**已存 XP**，支持小数。
3. [宽屏](docs/qa/workspace.webp)左侧可选楼层、Boss 或实验档位，右侧是设置面板。滚动查看行情时，两侧面板保持在原位。手机点顶栏的滑杆图标打开[**设置**](docs/qa/settings.webp)。默认显示**加成设置**，可调整属性和加成。Slayer 的任务折扣或 Mote 估值在此页的**任务成本**中调整。
4. 切到面板顶部的[**策略设置**](docs/qa/strategy.webp)，选择目标、优化方式、考虑次数和买卖方式。底部的**高级策略设置**可调整尸体钥匙成本、宝箱折扣、消耗品、额外 XP 和收入。
5. 按**当前建议**操作。现在选的物品和**满进度目标**可能不同。例如 [M3 的 1 XP 示例](docs/qa/catacombs.webp)只开一箱且不重抽，**丢弃短区间**设为 0%，建议本次选择 Recombobulator 3000，保底目标仍是 First Master Star。点击场景中的[推荐依据](docs/qa/reason.webp)，可以看到当前选择如何影响净金币、后续收益和保底进度。

策略按玩法、楼层、Boss 与 Tier、Superpairs 档位独立保存，包含买入、卖出、目标、优化方式、考虑次数和成本。旧版共用的买卖方式及优化目标会作为初始值。同一个 Boss 的不同 Tier 共用已存 XP 和个人属性，Superpairs 各档位也共用一份游戏进度和个人属性。语言、行情、手动报价与税费全站共用。

### 掉率与目标

- [直达 M4](https://taxi-exhaust.github.io/RNGenius/catacombs/?floor=M4) 可以选择 **Spirit Mask**，保底需要 **87,900 Dungeon Score**。根据游戏内数值和当前总权重 293，已按公式更新 M4 仍沿用旧权重的 20 项门槛。F7 的 Wither Shard 只计入普通掉落。M6 的 Giant Killer VII 已确认会掉落，能否设为 RNG Meter 目标尚待核实，仅可手动模拟，预计门槛为 81,540，不参与自动推荐。
- [自然掉率](docs/qa/mask.webp)指未选目标、保留当前加成时至少获得一件或在宝箱看到一次的概率。[目标命中](docs/qa/chest.webp)按显示的 XP 选中该物品，计入开箱、重抽或跳过的策略。Catacombs 自然掉率合并各可用宝箱第一次出现的概率，点击物品可看各箱明细。目标命中看最高级可用宝箱两抽中是否出现过目标，与是否买箱无关。Frozen Corpses 按出现频率加权，假设全部开启，点击物品可看[每种尸体的掉率](docs/qa/ordinary.webp)。固定奖励和额外随机份数合并显示。
- 「仅成本」表示当前设置只用它计算成本。「未公布」表示缺少可靠概率。可在物品详情中填写普通 Experience Bottle 和 Grand Experience Bottle 的实测获得概率，收益仍按加成设置中的平均瓶数计算。

### 进度与分段策略

- **RNG Meter** 从 0 XP 到满进度，100% 对应进度条基准物品的 XP 门槛。自动模式按每 XP 的保底净价值选择基准。所有玩法在达到或超过 100% 时仍比较全部合法目标与留空。锁定后只比较该目标与留空，保底收益为负时可以继续保留 XP。命中时扣除的 XP 不超过目标门槛，溢出部分保留。
- **长期收益 → 考虑次数**可选 8、32（默认）、64、128 次，也可选**持续刷取**。固定次数包含本次，期末按基准物品每 XP 保底净收益估值。**本次收益**只看当前净金币。Frozen Corpses 始终按整座矿井计算长期平均收益。
- **持续刷取**按固定行情和加成下每次的平均净金币优化。每次可重新选择目标和购买方案，结余 XP 带入下一次。求解器在 XP 网格上迭代策略，计算 `平均净收益 + 当前进度价值 = 各操作中最大的期望（本次净金币 + 下次进度价值）`。以无市长加成的内置行情为例，锁定 Divan’s Alloy，每轮增加 1,000 XP，从零开始首次应留空的可达进度是 544,000 XP。
- **计算方式**中的平均收益范围只反映当前网格上的求解误差。主区间最多采用 1,800 个等距步长，在保底和羽毛临界点附近加密，远端逐渐放宽，超出网格时沿用末点估值。更新 28 次后若范围仍超过 1 金币，页面提示临界决策可能变化。掉率、价格和插值误差另计。
- 分段策略直接显示在 **RNG Meter** 内。手机端的收益汇总放在进度条下方。目标和进度数值下方是切换点和色带。每个切换点标有 XP 和百分比，密集时分排交错显示，沿连线向下就能找到切换位置。色带下方标出对应操作。用**局部放大**查看密集区间，点**全部区间**查看完整的切换清单。
- **丢弃短区间**只简化图表，默认阈值为进度条的 **1%**。各配置单独保存 0–100% 的比例，最多两位小数。设为 **0%** 可在图上显示全部切换点。
- 用每个原始区间起点到下个切换点的 XP 差值除以满进度所需 XP，结果严格小于阈值才丢弃该段。100% 的操作独立保留，不分摊被丢弃的 XP。若满进度前的区间全部过短，则保留最长的一段，同长取最早的一段。
- 图表将连续短区间平分给左右相邻的保留区间，奇数时左侧多分 1 XP。合并后相邻的实验策略若目标、操作和羽毛用量都相同，图表只显示一张卡。首尾只向相邻一侧合并。策略卡、色带和区间箭头按简化边界显示。**当前建议、光标读数、全部 XP 区间、收益、掉率和单次矿井规划**始终按原始策略计算。Ananke 用量与 Kismet 条件也保持不变。
- 使用内置即时行情、零加成和长期模式时，2,486,200 XP 只开 Lapis。Tungsten 当次预期亏损约 652,669 金币，新增 XP 预计值约 533,557 金币，合计仍亏约 119,112 金币。
- 在**本次收益**模式勾选**主图预选同一目标**，阈值设为 2% 后，图表把 60,000–99,999 XP 这段从 80,000 XP 平分。此时输入 80,000 XP，实际建议仍为领取 Refined Umber，每具预期净收益约 2,337,193 金币。
- 用[固定行情](tests/fixtures/corpse-prices.json)、满加成、持有五颗水晶、Fairy 8.6%、染料倍率 1 复算，长期每座矿井平均净收益约 1,042,850 金币。Vanguard 在 2,450,000 和 2,499,500 XP 均跳过，到 2,500,000 XP 领取 Shattered Locket。
- 金色竖线顶端的倒三角标出当前进度。Frozen Corpses 的四条色带共用一条竖线。拖动竖线或点按任意一条色带即可调整 XP，选中滑块后按方向键每次调整 1 XP。**每次调整都会保存 XP**，并按实际进度更新建议、收益和排行。每个 Catacombs 楼层和 Slayer Boss 分别保存进度。
- **已存 XP** 填写手动添加 RNG Juice 前的余额。金线位置已包含这些 Juice 的 XP，向左拖动时最低只能到 Juice 提供的数值。例如在 Experiments 中添加一瓶 10,000 XP 的 RNG Juice，将进度拖到 200,000 XP 时，已存 XP 为 190,000。自动推荐的 Ananke Feather 用量不会改变已存 XP 或金线位置。

### Catacombs 开箱与重抽

- **策略设置**中的 **Dungeon Chest Key** 默认开启，第二个宝箱的净利润足以覆盖钥匙成本时才考虑购买。关闭后最多购买一个宝箱。带有旧版重抽开关的配置首次载入时会启用钥匙，此后的选择分楼层保存。
- 先看最高级的可用宝箱。策略卡显示「低于门槛才用 Kismet」时，用首抽物品的卖出实收减去开箱费用，得到首抽净利润，再对照 **RNG Meter** 在当前 XP 下给出的条件。未选目标、首抽已出目标或进度已满时，都可能值得使用 [Kismet Feather](https://hypixelskyblock.minecraft.wiki/w/Kismet_Feather)。**长期收益**模式下，如果页面另列了首抽已出目标时的条件，看到目标后就按这一条判断。
- 只有重抽扣除羽毛费用后的期望收益**严格高于**保留首抽的收益时才重抽。收益相同或缺少羽毛报价时保留首抽。可在行情表里补充羽毛买入价。模型假设重抽同一箱时沿用原评分、掉率、目标和保底状态。满进度重抽仍会出现保底目标，其他掉落可能变化。未满进度时，重抽可能失去首抽已出现的目标。
- 每次通关只能重抽一次，且必须选择尚未开启的宝箱。重抽后无法恢复原掉落，即使放弃购买也会消耗羽毛。模型只考虑重抽最高级箱，假设其他宝箱尚未查看且掉落相互独立。买箱时按净金币比较不买、开一箱与支付钥匙后开两箱的收益。如果已知道其他箱子的掉落，实际选择可能不同。
- 保留首抽的价值取决于它比其他开箱方案多赚多少。模型从重抽同一箱的期望增益中扣除羽毛价格，再与保留首抽的价值比较，算出首抽净利润门槛。**长期收益**在选择目标以及首抽未命中、考虑重抽时，计入消耗 XP 对后续收益的影响。首抽已命中时，保留和重抽的剩余 XP 相同，只需比较金币收益。
- 选中物品在最高级可用宝箱中首次出现时就消耗 XP。重抽替换目标或放弃购买都不会返还 XP，两抽都出现也只扣一次。以[内置行情下的 F5](docs/qa/f5-profit.webp) 为例，无市长加成、评分 300、19,050 XP、规划 32 次时，建议选中 Recombobulator 3000。目标保底出现，即使不买箱也消耗 19,050 XP。结算时再加本次通关的 300 XP。
- 设 `p` 为单抽出现目标的概率，`r_m` 为所有通关中首抽未出目标且重抽的比例。合计命中率为 `p + r_m × p`。每次通关只发放一次新增 XP。
- 打开收益明细，在 **Kismet Feather · 自动重抽** 中查看重抽概率和收益增量。每次通关平均羽毛支出等于羽毛单价乘以重抽概率。收益增量以始终保留首抽为基准，已扣除该支出，且已计入总收益。

以[内置行情下的 M4](docs/qa/kismet.webp) 为例，评分 300，开启钥匙，锁定 Spirit Mask，选择**本次收益**。在 [39,145–87,899 XP](docs/qa/kismet-ranges.webp) 之间可以有条件地重抽。以 43,950 XP 为例，Obsidian Chest 的首抽净利润低于 115,086.05 金币时才用羽毛。扣除羽毛费用后，预计[每次通关平均多赚 23,890.21 金币](docs/qa/kismet-profit.webp)。切到考虑 32 次通关的**长期收益**，同样的 XP 下建议保留首抽。

以[内置行情下的 M7](docs/qa/m7.webp) 为例，评分 300，开启钥匙，锁定 Wither Catalyst，选择**本次收益**。将**丢弃短区间**设为 0%，可同时看到「保留 XP」和「选择 Wither Catalyst」两种分段。5,210 XP 时，Bedrock Chest 首抽净利润低于 652,644.11 金币就值得重抽，即使已经出了 Wither Catalyst。[收益明细](docs/qa/m7-profit.webp)显示，在所有通关中，约有 0.21% 会重抽已出目标的首箱。这些通关仍算命中，总命中率为 26.42%。另一个例子是 [1,000,000 XP 的 Necron Dye](docs/qa/m7-guarantee.webp)，模型按两抽都保底计算，其他掉落仍会变化。

### Slayer 的保底份数

[Magic Find 改版说明](https://hypixel.net/threads/hypixel-skyblock-0-27-3-magic-find-rework-accessory-bag-revamp-and-more.6169127/)确认溢出概率可带来多份掉落。保底时是否仍保留满倍率尚未证实。设加成后的自然期望份数为 `q`，默认沿用 `max(1, q)`。在**高级策略设置 → RNG Meter 规则与额外 XP**中开启**满进度时保留倍率溢出**，可模拟 `max(1, 3q)`。两种假设的命中率最高均为 100%，只扣一次 XP。

### Experiments 与 Ananke Feather

- 在**加成设置 → 每次 Superpairs 经验**中调整**其他技能经验加成**，默认值为 0%。临时活动提供 30% 加成时手动填 30，活动结束后改回 0。可在概览的**新增 RNG XP** 或收益明细的**本次新增 RNG Meter XP** 查看结果。Metaphysical 自带 400,000 基础 XP。Enchanting Wisdom 为 20，没有额外配对 XP 和其他加成时，进度为 +480 XP。Pity 调到 10 级后为 +528 XP。
- **配对额外基础经验**只填 Superpairs 配对奖励加成前的 XP，不计前置小游戏。各档固定完成奖励已自动计入，无需再填 Metaphysical 的 400,000 XP。填写 Guardian 等级后，计算器会按每级 0.3 点加入 Wisdom，填写 **Enchanting Wisdom** 时请先扣除这部分。
- 参考[社区 Wiki](https://hypixelskyblock.minecraft.wiki/w/RNG_Meters#RNG_Meter_Boosts)，`附魔技能 XP = (该档 Superpairs 固定 XP + 配对额外基础经验) × (1 + 总 Wisdom ÷ 100) × (1 + 其他技能经验加成百分数 ÷ 100 + Derpy 加成)`，Derpy 生效时加 0.5。再算 `RNG Meter XP = 附魔技能 XP ÷ 1,000 × (1 + Pity 等级 ÷ 100)`。结果为估算值，游戏内取整方式尚未核实。
- Mythic Guardian 的 Lucky Seven 会提高 Ultra-Rare 书籍的出现概率，Derpy 会将适用的销售税乘以 4。
- Supreme 和 Transcendent 的 Ultra-Rare 奖励池缺少可靠的数值。默认标为未知，建议暂不计入未填写概率的自然出现，仍计算保底并采用逐项填写的概率。可在**高级策略设置 → 奖励概率**填写估计值，或开启**假设奖励池概率为 0%**。
- 排行中的命中率和净收益按每个目标各自的最优羽毛用量计算。例如使用内置行情，在 Metaphysical 的 200,000 XP、**本次收益**模式下，First Strike V 用两根，Protection VI 不用羽毛。
- 开始 Superpairs 前，查看当前 XP 所在的策略卡。「Ananke × 2」表示本局开始前连续使用两根 [Ananke Feather](https://hypixelskyblock.minecraft.wiki/w/Ananke_Feather)，「不用 Ananke」表示本局不使用。每根直接增加 150,000 XP，不受 Pity 加成，也不会重抽。达到所选物品的 XP 门槛只保证目标出现，仍需成功配对。
- **自动**模式每局同时比较所有可选物品和羽毛用量。每 XP 保底净价值最高的物品决定图表的 100% 刻度。到达该刻度时，另一件物品仍可能更划算。
- 自动模式从 0 根逐根比较，直到足以补满当前可选物品中 XP 门槛最高的一件。锁定物品时，只算到补满该物品所需的最少根数。按内置门槛，从 0 XP 开始最多需要 17 根。自定义门槛时每局最多计算 100 根，沿用旧页面的计算上限，游戏内实际限制尚未核实。
- **长期收益**下，**策略设置**中的**允许 Ananke 跨局回本**默认开启，按档位独立保存。开启时，后续实验节省的羽毛费用可以抵消本局亏损。关闭时，只有买羽毛后本局预期净收益高于不用羽毛的最佳方案才会推荐购买，未来每局也遵守这一条件。**本次收益**始终只比较当前一局。
- 例如，First Strike V 实收 110M、Ananke 单价 30M、配对率 100% 时，0 XP 需要 4 根，花费 120M。允许跨局回本时，结余的 100,000 XP 可能让这笔支出划算。关闭后，0 XP 时不用羽毛，50,000 XP 时可用 3 根、花费 90M 补满。推荐显示本局净收益变化，明细另列计入后续 XP 的收益变化。
- 每根按买入价计费，缺少买入价时不用。关闭跨局回本后，如果长期收益相同，优先选择本局净收益更高的方案。若仍相同，优先少用羽毛。可在行情表中调整价格。**高级策略设置**中的**奖励概率**可调整掉率，旧版保存的羽毛数量会被忽略。
- 以内置行情为例，选择 **Metaphysical**，锁定 **First Strike V**，选择**本次收益**。羽毛单价为 32,900,000 金币。[200,000 XP 时建议用两根](docs/qa/ananke.webp)，花费 65,800,000 金币，把进度补到 500,000 XP。350,000 XP 时用一根，500,000 XP 时不用。[收益明细](docs/qa/ananke-profit.webp)已扣除羽毛费用。本局结束后将用过的 RNG Juice 数量清零，再按实际剩余进度更新已存 XP。
- 成功配对目标时最多扣除该目标所需的 XP，超出部分保留。未命中时保留全部进度，包括羽毛提供的 XP。最后再加一次本局获得的 XP。
- **本次收益**只比较这局扣除成本后的预计净金币。**长期收益**还会根据未来每局的进度重新选择羽毛用量。固定次数且有买入价时，期末每点 XP 按 `min(保底净价值 ÷ 所需 XP, 羽毛单价 ÷ 150,000)` 估值，避免为了提高期末估值而囤积 XP。

### 加成、行情与收益

- 在**策略设置**中选择允许开启的 Frozen Corpse 类型。在**已持有的 Crystal**一栏直接点选已有的 Crystal，用掉后再点一次取消。Crystal Nucleus 可单独勾选 Ruby Crystal 和 Jasper Crystal。**Sapphire 水晶获取方式**可选最低成本、六种 Automaton 零件或 Precursor Apparatus，每次按下拉栏下方显示的方式扣费。旧配置的免费选项自动切换为最低成本，保留原有 XP。
- **买入**与**卖出**分别选择**即时**或**挂单**，可自由组合。Bazaar 即时交易按对手方价格和订单深度估算。挂单买入按最高买单、挂单卖出按最低卖单估算，成交时间和数量有不确定性。Auction House 按最低 BIN 买入，即时卖出默认在最低 BIN 上折让 3%，可自行调整。
- **全部开启**或**全部关闭**会批量调整当前玩法的常规加成，保留玩家属性、已存 XP、付费选项及自定义估价。在 Frozen Corpses 中也会同时勾选或取消五种 Crystal，已持有的 Crystal 会从掉落池移除。Crystal Nucleus 单独保存。点**撤销**可恢复批量操作前的配置。
- 向下滚动或点击顶部行情状态，查看**目标排行与市场行情**。搜索、筛选和排序对完整列表生效，默认显示结果中的前 10 项。点击表格下方的**显示全部**查看所有匹配项，再点**收起**回到前 10 项。表中分别标出当前选择、保底目标与锁定状态。展开**如何看表**可查看收益和概率的计算口径。
- 直接在**买入价**或**卖出实收**单元格输入最终单价，支持 12.5M 等写法。回车、Tab 或移开焦点即可生效，Esc 取消。填 0 表示零价，清空或点恢复按钮可单独恢复这一侧的自动报价。自定义卖出实收不会重复扣税。点击物品可改门槛，部分玩法还可修改概率。
- **长期收益**在 Frozen Corpses 中按每座生成矿井的平均净金币优化。先对每种矿井组合比较开启顺序、目标、命中和未命中后的行动以及何时离开，再按生成概率加权。整座跳过也计入平均值。其他玩法沿用**考虑次数**。选择**本次收益**时仅计算当前这具或已输入的整座矿井，离开后的 XP 估值为零。
- **Frozen Corpses** 四类共用已存 XP，默认根据遇到的类型分别选目标。勾选**主图预选同一目标**后，主图会比较单一预选目标下的 16 种开启组合。排行按单一预选目标比较。手动锁定后，主图和单次矿井规划均只比较该目标、攒 XP 和跳过。模型假设单具内首次命中目标后，剩余抽数恢复普通权重。
- 推荐全部开启时，策略写作**开启全部尸体**。**RNG Meter** 面板下方的四张**开启收益**卡片分别估算开启每种尸体能赚多少，包含建议跳过的类型。长期模式的大字包含 XP 价值变化，小字显示当次净金币。[每具平均收益](docs/qa/overview.webp)按各类型出现概率计算每遇到一具尸体的平均新增 XP 和收益，跳过计零。点击对应角色查看[收支、XP 变化与钥匙保本价](docs/qa/profit.webp)。
- 如果已经知道当前矿井里有哪些尸体，点[**单次 Mineshaft 开启规划**](docs/qa/mineshaft.webp)，填入剩余数量，比较先开哪具、选哪个目标、何时停手。还能分别预览命中和未命中后的分支，已存 XP 保持不变。
- 进入网站时读取一次 Bazaar、Auction House 和 Election，之后仅手动刷新。切换玩法、恢复联网或切回浏览器标签页都不会触发请求。Auction House 需要扫描全部分页，可关闭**包含 Auction House**来节省流量。若刷新失败则沿用完整缓存或内置快照。没有买家的物品按可用的 NPC 价、个人估值或零价计入，必要成本缺价时会提示补全。
- **模型边界**包括部分未公开的 Superpairs 概率、Vanguard 掉落 Dead Man’s Chestplate 的权重、Catacombs 重抽条件，单具首次命中后的权重以及其他玩法的期末 XP 估值。近似概率带有 ≈ 标记。矿井长期收益采用网格策略迭代，计算方式中给出的上下界只约束网格平均收益。极短的切换区间可能被采样遗漏，接近边界时以实际进度计算为准。默认先结算掉落再加入当次 XP。实际利润还会受成交、耗时和个人操作影响。

## Attribution

Source code is licensed under [AGPL-3.0](LICENSE). The [asset manifest](public/art/sources.txt) links the individual Wiki file histories, credits and applicable license terms. Wiki contributions are CC BY-NC-SA 3.0 unless separately noted. Game assets remain the property of their respective owners. The [die logo](public/art/die.svg) uses a 16 × 16 SVG grid. The Frozen Corpses scene uses the [in-game mine screenshot](public/art/mine.webp). The start screen uses an [in-game view of the Village](public/art/start.webp) from the [SkyBlock Wiki](https://hypixelskyblock.minecraft.wiki/w/File:Village_%280.24.2%29.png). The activity scenes, models and item icons come from the game images listed in the manifest.

English body text uses [Inter](public/licenses/inter.txt). Grid, the pixel font for English headings, is a renamed and grid-aligned derivative of [Jersey 10](public/licenses/jersey-10.txt). The repository retains Han, a renamed subset of [GNU Unifont 16.0.04](public/licenses/unifont.txt). The page uses system fonts for Chinese. Inter, Grid and Han use the SIL Open Font License. [Third-party code notices](public/licenses/vendor.txt) cover React, Tabler Icons and fflate.
