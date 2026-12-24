# Player guide

English · [简体中文](guide.zh-CN.md) · [Home](../README.md) · [Open RNGenius](https://taxi-exhaust.github.io/RNGenius/) · [Activity guides](activities.md)

[Set up a run](#set-up-a-run) · [Read the result](#read-the-result) · [Find the next switch](#find-the-next-switch) · [Compare items](#compare-items) · [Check prices](#check-prices) · [Saved settings](#saved-settings)

## Set up a run

1. Choose an activity. For Catacombs, Slayer or Experiments, select your floor, boss and tier, or Superpairs stakes first. Use the tabs to switch activities. Click **RNGenius** or **?** to return to the picker.
2. Enter your meter balance in **Stored XP**, including fractional XP. If you add RNG Juice under **Advanced strategy settings**, enter the balance **before** that Juice. The gold marker includes it. For example, 190,000 stored XP plus 10,000 Juice XP puts the marker at 200,000. Suggested Ananke Feathers leave it there.
3. Set your stats and perks in **Modifiers**. Use the [right panel](qa/workspace.webp) on a wide screen or the [Settings button](qa/settings.webp) on a small one. The gear opens **Display settings** for brightness, animations and parallax.
4. Open [**Strategy settings**](qa/strategy.webp). Leave **Meter target** on **Auto** or pin one item to compare it with saving XP. Adjust buying and selling separately. Use **Guide** for help with this activity, or **Advanced strategy settings** for costs, extra income and XP.

To compare bonus settings, use the presets. **All on** and **All off** adjust recurring bonuses. In Frozen Corpses they also select or clear all five held crystals. **Undo** restores your previous mix during this visit. **Reset** returns modifiers to their defaults and keeps your XP, target and trade modes.

## Read the result

Start with **Recommended now**. A hit spends stored XP up to the item’s requirement. You keep any excess, then earn this attempt’s XP. Leaving the meter empty protects your balance and still allows ordinary drops. This can pay off even at 100%. If a target is missing, check your unlocks and the [activity guide](activities.md).

| Your goal                     | Setting                       | What counts                                                                                                        |
| ----------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Make the most coins this time | **Next action**               | Expected sale proceeds minus costs for this attempt. In the single Mineshaft planner, this covers the whole visit. |
| Play a few more runs          | **Long term → Plan for**      | 8, 32, 64 or 128 attempts including this one. The default is 32. Leftover XP still has value.                      |
| Keep farming                  | **Long term → Repeated play** | Average net coins per attempt if prices and perks stay the same.                                                   |

[Frozen Corpses](activities.md#frozen-corpses) always optimizes **Long term** per generated mineshaft. Its summary averages profit per corpse you encounter, counting skips as zero.

Open **Why this plan?** to see how the choice compares with saving. Select the profit total for the breakdown. In the [M3 example](qa/m3.png), **Net now** is about 755k coins per run after costs, including the target bonus. Gaining or spending XP changes the value of future runs by about +94k. That gives **Profit incl. XP** of about 849k. Only the first amount estimates this run’s coins. Your actual drops will vary.

## Find the next switch

**The gold line marks your XP.** The **100% goal** or **Meter scale** sets the end of the chart. Auto uses the best guaranteed net return per XP for that scale. Another item can pay more at your balance, even above 100%.

- **To look ahead without changing XP**, use **Zoom here** or open **All ranges** and read the boundaries. Near a switch, enter your exact XP. The chart can miss very short ranges.
- **To change and save XP**, drag the marker, tap the track, choose a strategy card, use an interval arrow or select a row in **All ranges**. With the marker focused, an arrow key moves it by 1 XP.
- **If a card disagrees with the advice**, follow **Recommended now**. **Discard short intervals** hides ranges shorter than 1% of the meter by default. Set it to 0% to see every detected switch. The setting leaves advice, profit and **All ranges** unchanged.

After playing, clear any Juice already used and enter your actual remaining XP. The calculator cannot read your game balance.

## Compare items

Select the price timestamp to reach [**Target ranking & market**](qa/market.webp). Search by item name or ID. Filters and sorting apply to the entire list. The table starts with ten matches. Click **Show all** for the rest. Click an item to inspect sources, pin an eligible target or correct its XP requirement.

| Column                            | How to read it                                                                                                                                                                      |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Drop chance**                   | Chance of at least one copy without targeting, with your current bonuses. A stack of three still counts as one occurrence.                                                          |
| **Meter hit**                     | Chance of a hit if you select this item at the displayed XP. In Catacombs, seeing it in the highest eligible chest counts even if you pass. In Superpairs, you must match the pair. |
| **Plan gain** or **Added profit** | Gain over leaving the meter empty. A negative value favors saving XP. **Plan gain** includes the effect on future rewards.                                                          |
| **Per 1k XP**                     | At zero XP before the roll, compare what each guarantee is worth per 1,000 XP.                                                                                                      |

In Frozen Corpses, **Drop chance** assumes you open every corpse, while **Meter hit** accounts for skips and excluded types. In Superpairs, each row uses its own recommended Ananke Feather count and your chance of matching the pair.

**≈** marks an estimate. **Unknown** means a rate is unpublished. **Cost only** marks a supply or reference price. Check [activity-specific assumptions](activities.md) before relying on the totals.

## Check prices

The calculator requests market and election data once when you open the site online. Press **Refresh** to update again. Switching activities or returning to the tab keeps existing prices. Open **Prices & fees** for individual timestamps and refresh buttons. If a request fails, that feed keeps its last complete data or the bundled snapshot. Turn off **Include Auction House** to save data.

- **Bazaar** — **Instant** uses available offers at each price. **Order** buys at the highest bid or sells at the lowest ask. An order may take time to fill.
- **Auction House** — The lowest BIN is an asking price. **Instant** sales assume a 3% discount by default. Adjust it and fees in **Prices & fees**.
- **Missing prices** — A missing required cost can block a recommendation. Unpriced drops contribute zero unless an NPC or personal value applies. Use the **Missing prices** filter to review them.

To replace a quote, enter the final unit cost under **Buy** or the amount you keep **after fees** under **Net sell**. Try `12.5M`. Press Enter or Tab to apply, or Esc to cancel. **Zero is a real price.** Clear the cell or click the reset arrow to restore that side’s automatic quote.

## Saved settings

- Each Catacombs floor and Slayer boss has its own XP balance. Tiers of one boss share XP and player stats. All Superpairs stakes also share XP and stats. Each tier or stake keeps its own strategy.
- Language, display preferences, quotes, fees and manual prices apply across activities. A manual price stays in effect after a refresh.
- The browser saves these choices locally and resumes your last activity. Clearing site data removes them. A link such as [M4](https://taxi-exhaust.github.io/RNGenius/catacombs/?floor=M4) opens that floor without sharing your XP, target or prices.

[Data sources and credits](credits.md) · [Report a problem](../CONTRIBUTING.md#report-a-problem)
