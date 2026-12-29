# Calculator model for AI maintainers

[Agent instructions](../../AGENTS.md) · [XP and returns](#xp-and-returns) · [Planning](#planning) · [Activities](#activities) · [Prices](#prices) · [Data checks](#data-checks) · [Regression examples](#regression-examples)

These rules describe the implementation and its assumptions. Recheck the relevant source, data and tests when game mechanics or quotes change.

## XP and returns

[calculate.ts](../../src/domain/calculate.ts) builds one `Encounter` per activity or one per corpse type. [strategy.ts](../../src/domain/strategy.ts) uses `Goal.eval(progress, resetDelta)` to return the probability of at least one hit and the expected **incremental** cash relative to an unselected meter. Use coins, raw XP and probabilities in [0, 1] internally. Convert percentage inputs once.

For stored XP plus manual Juice `x`, let `y = x + 150000 × n` for `n` Ananke Feathers in Experiments. Elsewhere `y = x`. Let `C` be the active requirement, `a` the earned XP, `p` the hit probability and `V` the continuation value. Below the guarantee, boost the target weight or rate by `1 + 2 × clamp(y / C, 0, 1)`. At or above it, apply the activity's guarantee rule. A hit spends up to one requirement, even if several copies appear.

```text
hitXP    = max(0, y − C) + a
missXP   = y + a
cash     = ordinary loot − expenses + Goal.eval gain − Ananke purchase
progress = p × V(hitXP) + (1 − p) × V(missXP) − V(x)
total    = cash + progress
```

- Credit the attempt once **after** resolving the hit. Pity multiplies earned XP by `1 + level / 100`. Juice and Ananke XP receive no bonus. Keep fractional XP and overfill throughout.
- [earnings.ts](../../src/domain/earnings.ts) reports `Decision.cash` as Net now and `Decision.value` as Profit incl. XP. The selected ranking row already deducts Ananke costs in `Ranked.gain`. Never add the reward or charge the purchase twice. Compute differences before adding large balances. Plan gain compares the action to the best no-target baseline at the original balance.
- [drops.ts](../../src/domain/drops.ts) keeps expected quantities separate from probabilities. Sum quantities across duplicate sources. A guaranteed stack makes the combined chance 1. Keep unknown rates distinct from zero and estimated rates. An unavailable target can retain its known XP without entering the active goals.

## Planning

`cycleFor` chooses an available pin or the highest full-meter value per XP, breaking rate ties by full gain. For a skippable opening add `min(0, loot − cost)` to full gain before dividing by full hit chance and requirement. Floor the rate at zero. Exclude disabled, zero-weight and unpriced encounters. The cycle sets the 100% scale. Reconsider eligible actions and saving at every XP, even past that mark. A valid pin still permits saving and skipping. Rankings order by plan gain, then rate, full gain and item ID.

| Objective                                                   | Continuation                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next action                                                 | Zero. A known mineshaft counts as one complete visit.                                                                                                                                                                                                                                                         |
| Fixed length                                                | 8, 32 (default), 64 or 128 attempts including this one. Backward induction stores values minus the linear terminal valuation `x × rate`. Cap the Experiments rate at the feather buy price divided by 150,000 when quoted. The single-encounter grid has a base budget of 6,144 steps plus threshold samples. |
| [Repeated play](../../src/domain/repeatPolicy.ts)           | Solve `g + V(x) = max E[cash + V(nextXP)]` per attempt. Start with spacing `max(earned XP, scale / 1800)`, add guarantee and feather thresholds, then widen the tail. Allow up to 28 policy corrections.                                                                                                      |
| [Long-term Frozen Corpses](../../src/domain/shaftPolicy.ts) | Optimize per generated shaft regardless of the saved horizon. Cover two reference cycles plus a buffer, add earned balances and thresholds, and widen the tail for large requirements. Allow up to 32 corrections.                                                                                            |

Hold prices and modifiers fixed. Both average-reward solvers use damped linear solves, interpolate continuation values and use the final grid value beyond the endpoint. Keep the narrowest range of **undamped** one-step residuals with its matching value function. Mark a spread over one coin as unconverged. The bounds cover the grid average only. They exclude interpolation, model and market uncertainty.

### Current XP and chart ranges

`optimize` evaluates the actual balance directly. `forecast` uses the same evaluator and continuation. `guide.scale` marks 100% and `guide.limit` is the last displayed XP. If Auto prefers another action at 100% and the cycle has positive value, look for the first recommended guarantee beyond the scale. A claim on one corpse lane counts. Stop the search at the larger of two cycles and the highest eligible requirement, capped at 10¹² XP. Keep the original endpoint for pins and when no claim is found. Always use actual XP for advice beyond the chart.

For delayed guarantees, refine the continuation near the balances before and after a claim. Use a denser grid within the solver budget, preserving reachable steps where possible and widening the tail for distant requirements. Cache this policy across the search range. A manual balance beyond it can need a wider grid. Rebuild the regular grid on return. See the [five-activity tests and M6 backward induction](../../tests/overflow.test.ts).

Probe thresholds and grid transitions, sample consecutive XP just past 100%, then widen the spacing and bisect detected changes to integer XP. Sampling can miss very short intervals. A Kismet cutoff can vary within a phase.

[switchCost.ts](../../src/domain/switchCost.ts) compares whole XP plans before chart simplification. A configured cost of zero preserves the unconstrained policy. With a positive cost (default 1%), use the original XP boundaries, eligible single targets, saving, and the guide's observed corpse combinations and feather doses. Keep the final action and delayed guarantee. Score a candidate using the same encounter weights, net cash and XP continuation as the current decision. Estimate its mean across the inclusive XP range with up to 32 equally spaced midpoint samples per original interval, weighted by interval length. Require a consistent action at both ends and the samples. This estimates a plan over the XP axis, without simulating how often a player visits each balance.

For each ending action and number of changes, keep the highest gross profit. Merge consecutive identical actions. For `n` resulting ranges, charge `max(0, n − 2)` switches. Subtract the configured percentage of the absolute gross profit per switch, capping the total deduction at 100%. Prefer fewer switches on a tie. Re-evaluate the winning selection at the actual balance and keep the original policy beyond the chart. The penalty ranks plans only. Current earnings, item advantages, the long-run reference and known-shaft search keep their in-game valuations. See [switch cost tests](../../tests/switch-cost.test.ts).

[intervals.ts](../../src/domain/intervals.ts) simplifies the chart only. Measure each original length up to the next start against the 100% scale. Discard only when `100 × length / scale < discardPercent`. Preserve the action at 100% and the exact endpoint, even for a one-XP claim. If all earlier ranges are short, retain the longest one, breaking ties by earliest start. Split each interior gap once, giving the odd XP to the left. Extend the nearest surviving strategy over edge gaps. Merge adjacent equivalent Superpairs actions with the same target and feather count.

Keep the raw guide for All ranges. Never derive current advice, prices, odds, earnings or shaft decisions from simplified cards. See [chart tests](../../tests/chart.test.ts) and [timeline tests](../../tests/timeline.test.ts).

## Activities

### Frozen Corpses and Crystal Nucleus

[pools.ts](../../src/domain/pools.ts) removes held crystals and groups all stack sizes by ID. With total weight `W`, item weight `w`, boost `b` and dye probability `d`, a non-dye target's partial-meter probability per draw is `q = (1 − d) × b × w / (W + (b − 1) × w)`. The roll count `N` combines a uniform integer range with independent bonus rolls. The chance of at least one hit is `1 − E[(1 − q)^N]`. A guarantee replaces one ordinary roll unless the extra-roll option is enabled.

- **Corpses** assume the boost ends on the first hit. For positive `q`, the expected boosted draw count is the hit probability divided by `q`. Later rolls use ordinary weights. Dead Man’s Chestplate has unpublished Vanguard weight, defaulting to zero with a modeled guarantee. Exclude one-time milestones from recurring earnings.
- **Keys** use market cost by default. Forge mode compares a Bejeweled Handle against three Glacite Jewels, then uses 192 Enchanted Umber or Tungsten or a Perfect Plate. Compare the plate to its three ingredients. Skeleton Key forging needs HotM X. Apply Quick Forge and Cole before subtracting Kinetic seconds per job, price slot time, then apply Resourceful to expected key use.
- **Nucleus** keeps the boost for all draws, starts at 14–20 rolls and awards seven fixed Fine Gemstones. Charge six robot parts or one Precursor Apparatus each run, defaulting to the cheaper total. If buying eggs, price the cheapest one. When Odawa is enabled, compare the Jungle Key with 100 Sludge Juice. HotM X assumes equal chances of the two powder types.

### Three different Frozen Corpses calculations

1. **Chart and ranking.** With normalized encounter weights `wᵢ`, let `Q(i,t)` be the XP-adjusted return of opening type `i` with target `t`, including an unselected option. Choosing after seeing the type gives `Σᵢ wᵢ max(0, maxₜ Q(i,t))`. The ranking and shared preset compare `maxₜ Σᵢ wᵢ max(0, Q(i,t))`, equivalent to considering all 16 opening subsets per preset. Skipped and unavailable types contribute zero and stay in the denominator. Natural odds assume every type opens.
2. **Generated shafts.** A Fairy contains one Vanguard. Otherwise spawn two bodies, add a third with 50% probability and roll independently for a bonus body. Draw Lapis, Umber and Tungsten at 50%, 25% and 25%. For each inventory `S`, maximize `F(S,x)` over leaving at `V(x)` and all available openings followed by the smaller inventory at hit or miss XP. Average **after** solving each layout, including empty shafts, so `g + V(x) = E[F(S,x)]`.
3. **[Known inventory](../../src/domain/mineshaft.ts).** Memoize remaining counts and reachable XP for up to four normal bodies or a single Vanguard. Allow stopping at every step. Only the continuation after leaving needs grid interpolation. Subtract the starting bank to report the visit's incremental value. Shared chart preselection leaves this search adaptive. A pin restricts it.

### Catacombs

[dungeons.ts](../../src/domain/dungeons.ts) determines availability from score including Paul, completion, class milestone and floor exceptions. Meter XP requires a qualifying completion. Credit 70% of score at 270–299 and full score from 300, then apply Pity. Only the highest available chest can use the meter. Combine natural first-roll odds over independent chests as `1 − ∏(1 − pᵢ)`.

Build a graph keyed by remaining quality and nonrepeatable items. Wither Essence can repeat. Assign leftover quality to Undead Essence. Include fixed loot, exclusive M7 shard variants, dyes, average upgrade premiums and discounted opening and item charges. Stop branching at node mass ≤ 10⁻¹⁵. Interpolate weighted draws across 20 partial-meter intervals with a separate forced-first-draw guarantee. M5 Wood defaults to the floor table's 135 quality, with the overview's 140 available.

Buy the best positive offer and take a second only when its profit covers the key. Treat disabled second purchases as having infinite key cost. For first-offer profit `X`, [Kismet](../../src/domain/kismet.ts) compares the marginal value `E[max(0, X − T)]` with that of a fresh roll less the feather price. For the other unseen, independent offers, `T = min(best, max(key cost, second best))` using nonnegative profits. Keep the original on ties or when the feather price is missing. Reroll the top chest at most once using the same odds and guarantee.

- After a miss, include `p × (V(hitXP) − V(missXP))` in the reroll margin, where `p` is the one-roll appearance probability. After a hit only cash changes.
- The first appearance spends XP even if replaced or never purchased. With `r` the **unconditional** probability of a miss followed by a reroll, meter hit chance is `p + r × p`. Charge the feather on every retry. The no-target baseline already optimizes rerolls. See [Kismet tests](../../tests/kismet.test.ts).

### Slayer

[independent.ts](../../src/domain/independent.ts) filters level locks and excludes guaranteed tokens from targets. Derive XP from the best published base probability through the highest defeated or selected tier. Use `floor(500 / best)` and 25,000,000 XP for dyes. Vampire uses `floor(225 / best)` and 500,000 XP for its dye. Explicit requirement overrides win.

Cap Magic Find including Pathfinder at 500. Hunting Fortune modifies shard quantity. Keep [expected pack counts](https://hypixel.net/threads/hypixel-skyblock-0-27-3-magic-find-rework-accessory-bag-revamp-and-more.6169127/) separate from the hit probability capped at one. For modified natural mean `q`, the default guarantee gives `max(1, q)` packs. The alternative gives `max(1, 3q)`. This interaction remains unconfirmed. Both debit XP once. Value Motes and Slayer Bits using personal coin rates.

### Experiments

Use `experimentXP` in [independent.ts](../../src/domain/independent.ts). Exclude preliminary games. Apply Guardian Wisdom once. In-game rounding remains unverified.

```text
skillXP = (completionXP + basePairXP) × (1 + (wisdom + 0.3 × guardianLevel) / 100)
          × (1 + skillXPBoostPercent / 100 + DerpyBonus)
meterXP = skillXP / 1000 × (1 + pityLevel / 100)
```

Derpy adds 0.5 to the skill multiplier. Price level costs from zero, optionally rounding bottles up per expense. Include reset levels and Bits. A guarantee forces a pair to appear. Only a successful match spends XP. Model marginal collection rates, without simulating board layout or click order.

Metaphysical starts with a 1% ultra-rare pool divided across 35 rewards before Mythic Guardian and Enderman VIII bonuses. Supreme and Transcendent default to unknown. Exclude unquantified natural appearances while retaining guarantees, explicit zero and individual overrides. Ordinary books (5.618%), Titanic bottles (1.1236%) and Legendary Guardian (0.027%) use editable estimates. Entered average bottle collections already include matching.

[ananke.ts](../../src/domain/ananke.ts) optimizes integer purchases jointly with the target on each board. Search from zero up to the first count filling the largest eligible requirement, or the pin's requirement. The built-in maximum from zero is 17. Custom requirements cap the search at 100. Consecutive use is an assumption. Missing quotes disable purchases. Rank each target with its own quantity.

Next action always tests immediate cash. Long-term payback is enabled by default. With it off, a purchase must beat the best eligible no-purchase **cash** gain at the original XP by more than `1e-5` on each board. For near-ties in total return, prefer more immediate cash, then fewer feathers. The tie tolerance `clamp(abs(cash difference) × 1e-8, 1e-5, 1)` never relaxes the cash test. Align samples on both sides of purchase thresholds and trace back earned XP for finite plans. Prioritize direct thresholds before combinations of debits, falling back to the general grid if needed. See [Ananke tests](../../tests/ananke.test.ts).

## Prices

- [useMarket.ts](../../src/market/useMarket.ts) starts live prices from validated per-feed caches or the bundled snapshot. Refresh enabled live feeds once on online entry and on explicit requests. Preserve the latest complete live feed on failures, cancellation or stale responses. [Rotation](../../src/market/rotation.ts) accompanies elections, caches validated Vincent data by SkyBlock year and falls back to 1× when unknown.
- Save **Item prices** (default **Recent**), **Buy** and **Sell** globally. Keep the two trade modes independent. On entering Recent or refreshing all prices in that mode, reuse the separate cache of [recent prices](../credits.md#prices-and-perks) for one hour from download. Do not poll. Read only positive finite `recent` values from `/api/prices/change` by exact item ID. Missing or invalid values and unavailable data fall back to the corresponding Live quote per item.
- For a Recent match, multiply the same Bazaar unit price by quantity for both sides, independent of order depth and trade mode. Apply the usual sales tax. For Auction House items, substitute the recent unit price for the BIN before applying the instant sale discount and fees. Keep NPC comparisons and final manual overrides in both modes.
- [api.ts](../../src/market/api.ts) reads Bazaar `buy_summary` as ascending asks and `sell_summary` as descending bids. Instant trades consume depth. Orders use the best bid for buying and ask for selling. Scan all auction pages with up to three workers after page zero. Deduplicate active BINs, reject recognized upgrades, normalize stacks and keep the lowest unit price and oldest page timestamp.
- [pricing.ts](../../src/market/pricing.ts) defaults to a 3% fast-sale discount for instant BIN sales and a 1,200-coin duration fee. Apply Derpy to Bazaar sales tax and BIN collection fees. Compare after-tax sale proceeds with enabled NPC values, including partial fills.
- In both price modes, use a manual **Buy** as the unit cost and as the pre-tax Bazaar price or auction BIN for automatic sales, even without a feed quote. Apply the usual discount, fees and NPC comparison. A manual **Net sell** is final, including zero. Clearing it resumes automatic pricing from the manual buy price or, if absent, the selected feed.
- Missing or partial market buys yield `Infinity`. Block affected required costs and omit unavailable optional purchases. Unsold units without another valuation earn zero. See [market tests](../../tests/market.test.ts).

## Data checks

[The importer](../../scripts/import_wiki.py) reconciles each highest chest with its meter list in both directions. Review unexplained differences against the in-game menu. The current [loot tables](../../src/data/loot.json) contain 299 automatic floor targets across 76 chests, 104 non-token targets counted by boss, 58 Experiments, 26 Frozen Corpses and 17 Nucleus targets. IDs may repeat across floors or bosses.

- M4 [Spirit Mask](https://hypixelskyblock.minecraft.wiki/w/Spirit_Mask) uses 87,900 Dungeon Score, confirmed in game. [NEU #2351](https://github.com/NotEnoughUpdates/NotEnoughUpdates-REPO/pull/2351) predates the rate correction. Recalculate rows matching the old 292 total with `floor(300 × 293 / weight)`. Check Second Master Star at 10,987.
- [Wither Shard](https://hypixelskyblock.minecraft.wiki/w/Wither_Shard) retains ordinary loot and weight in F7 Bedrock and M7 Obsidian. Exclude it from meter targets. M6 [Giant Killer VII](https://hypixelskyblock.minecraft.wiki/w/Giant_Killer_Enchantment) remains a manual simulation at 81,540 until eligibility is confirmed. Its Superpairs entry is independent. See [drop tests](../../tests/drops.test.ts).
- [Chest verification](../../scripts/check-chests.ts) checks quality conservation independently of published residual Essence. The previous comparison covered 2,828 rows in 152 columns and separated 48 inconsistent Undead Essence rows with a maximum gap of 0.817 essence. Other discrepancies were below 0.0004 percentage points. Recompute after data updates.

## Regression examples

Use the [bundled snapshot](../../src/data/snapshot.json) without external feeds or cached quotes, default Instant trades and 1× dyes unless a fixture specifies otherwise. Use 0% switch cost for the unconstrained examples below. Recheck numerical examples when refreshing prices.

- [Earnings](../../tests/earnings.test.ts) — M3 at 1 XP selects Recombobulator 3000 while First Master Star sets the scale. At 2,486,200 XP, Tungsten gives about −652,669 coins now plus 533,557 in XP value. Skip it.
- [Charts](../../tests/chart.test.ts) — Next action with shared corpse preselection and a 2% threshold still claims Refined Umber at 80,000 XP for about 2,337,193 coins per encounter.
- [Shaft policy](../../tests/shaft-policy.test.ts) — use the [fixed net quotes](../../tests/fixtures/corpse-prices.json) from the [Glacite Lab comparison](https://github.com/exhaust-pipe/Glacite_Lab/tree/126d3b87c631164492c57e91f4b782ce7c7aefdb), max bonuses, held crystals and 8.6% Fairy. Expect about 1,042,851 coins per generated shaft. Skip a lone Vanguard at 2,450,000 and 2,499,500 XP. Claim Shattered Locket at 2,500,000 XP.
- [Repeated play](../../tests/other-policy.test.ts) — with no mayor perks and Divan’s Alloy pinned, target at 543,000 XP and save at 544,000 XP.
- [Dungeons](../../tests/dungeons.test.ts) — pin Spirit Mask on M4 at 43,950 XP. Next action gives a cutoff near 115,086.05 coins. The 32-run plan keeps the first roll. On M7 at 5,210 XP, pin Wither Catalyst in Next action for a 652,644.11 cutoff and a 26.42% hit rate.
- [Superpairs](../../tests/activities.test.ts) — on Metaphysical in Next action, First Strike V uses two feathers at 200,000 XP, one at 350,000 and none at 500,000. At 200,000 XP the two cost 65,800,000 coins.
