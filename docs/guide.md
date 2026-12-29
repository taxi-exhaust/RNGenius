# Player guide

English · [简体中文](guide.zh-CN.md) · [Home](../README.md) · [Open RNGenius](https://taxi-exhaust.github.io/RNGenius/) · [Activity guides](activities.md)

[Set up a run](#set-up-a-run) · [Read the result](#read-the-result) · [Find the next switch](#find-the-next-switch) · [Compare items](#compare-items) · [Check prices](#check-prices) · [Saved settings](#saved-settings)

## Set up a run

Pick an activity, such as [Catacombs M3](https://taxi-exhaust.github.io/RNGenius/catacombs/?floor=M3). Enter your score and the XP from `/rngmeter`, check **Modifiers** and leave the target on **Auto** to compare drops.

[![Catacombs M3 with a run score of 300, 1,200 Stored XP and Auto set to plan for 32 runs.](qa/m3-setup.webp)](qa/m3-setup.webp)

In **Strategy settings**, choose **Next action** for one run or **Long term** if you’ll keep playing. The M3 and M6 examples use 32 runs, built-in prices and **Strategy switch cost** set to **0%**.

On a phone, tap the sliders beside the gear to open **Settings**. When you switch between **Modifiers** and **Strategy settings**, the panel shrinks or grows to fit the selected tab. If it fills the screen, scroll inside it to reach the remaining controls.

**All on**, **All off** and **Undo** leave your mayor perk choices unchanged. Check those perks separately when comparing runs.

<details>
<summary>Phone settings (expand for a screenshot)</summary>

<a href="qa/guide-mobile.webp"><img src="qa/guide-mobile.webp" width="414" alt="Tap the sliders beside the gear. Price settings appear above the Modifiers and Strategy settings tabs." /></a>

</details>

## Read the result

Follow **Recommended now** in game. To save XP, clear any selected RNG target and leave it empty. You keep your stored XP and can still get ordinary drops.

[![Select Recombobulator 3000. Net now is about 755k coins and XP adds 93.9k in future value, for a total of roughly 849k.](qa/guide-advice.webp)](qa/guide-advice.webp)

The estimated net profit for this run is **755k coins**. Including the future value of XP brings the total to **849k**. Tap the total for details.

## Find the next switch

The gold line marks your XP. Pick Recombobulator 3000 at **1,200 XP**. Switch to First Master Star at **2,408 XP**, then clear the RNG target at **6,648 XP** to save XP.

[![M3 timeline showing the switch at 2,408 XP, saving XP from 6,648 and the First Master Star guarantee at 11,850.](qa/m3-switch.webp)](qa/m3-switch.webp)

Preview with **Zoom here** or **All ranges**. **Selecting a range or dragging the marker saves a new XP balance.** Short intervals can be hidden, so follow **Recommended now**.

### How can I switch less often?

In **Strategy settings**, raise **Strategy switch cost** to favor simpler plans. RNGenius estimates plan profit by weighting each range’s return in proportion to the XP it spans. The first and last ranges are free. Each middle range counts as one switch and costs **1%** of the original profit by default.

For example, five switches reduce a 100-coin plan to **95** for comparison. A **97**-coin plan with no switches wins. The cost affects recommendations without adding a fee to **Net now**.

Try **1%** in the M3 example. At 1,200 XP, the calculator now recommends First Master Star, saving you the switch at 2,408 XP. Set **0%** to ignore switching costs. **Discard short intervals** only changes the chart.

### What if I reach 100% and the recommendation stays the same?

In **Auto**, 100% marks the item with the highest guaranteed return per XP. If another action still pays more, look past the dashed line for the next recommended guarantee. Enter your actual **Stored XP** even if it exceeds the last card.

[![M6 with all modifiers off. At 6,770 XP the meter reads 100% and recommends Fourth Master Star. The last card recommends Recombobulator 3000 at 6,908 XP.](qa/m6-switch.webp)](qa/m6-switch.webp)

With the bundled prices and a 32-run plan, keep Fourth Master Star at **6,770 XP**. Switch to Recombobulator 3000 at **6,908 XP (102.04%)**. Prices and settings can move the switch.

## Compare items

Tap the price indicator at the top right to open the ranking. The arrow beside it refreshes prices. The indicator shows the market refresh status and Bazaar timestamp, even when you use **Recent** prices.

<a href="qa/guide-toolbar.webp"><img src="qa/guide-toolbar.webp" width="414" alt="Saved prices opens the ranking. The circular arrow requests fresh prices." /></a>

Check **Plan gain**. Here, targeting Recombobulator 3000 adds **35.9k** in expected value over saving XP. A negative number favors saving.

[![The Item column opens details. Plan gain shows +35.9k for Recombobulator 3000, +18.4k for First Master Star and −16.6k for Adaptive Chestplate.](qa/guide-ranking.webp)](qa/guide-ranking.webp)

Tap an item and choose **Set as meter target** to compare just that item with saving XP.

## Check prices

### Should I use Recent or Live prices?

In [**Price settings**](qa/strategy.webp) above the tabs, choose a source for **Item prices**. Set **Buy** and **Sell** independently. The example uses **Live** prices to buy instantly and sell by order. All activities, floors, boss tiers and Superpairs stakes share these three choices.

<a href="qa/guide-price-mode.webp"><img src="qa/guide-price-mode.webp" width="414" alt="In Price settings, choose Live for Item prices, Instant for Buy and Order for Sell." /></a>

- **Recent** (default) uses median prices, usually from the last 48 hours. Bazaar buys and sales use the same price before tax. Auction House sales still include fees and any instant sale discount.
- **Live** uses the latest available Bazaar orders and Auction House BIN listings. Choose it to see how the current spread and available quantities affect profit.

If an item has no recent price, the calculator uses its live quote or falls back to saved or built-in prices. Both modes compare NPC prices when enabled. Check **Missing prices** for costs without quotes or drops valued at zero.

Opening the calculator or pressing **Refresh prices** updates live quotes. For one hour, reloading the page or pressing **Refresh prices** reuses the same recent prices. The calculator won’t refresh them automatically when the hour ends.

In either mode, the link at the bottom right of [**Target ranking & market**](qa/market.webp) opens the source of recent prices.

### How do I set my own price?

In the ranking, enter a **Buy** price and press Enter. Try `10M` for Recombobulator 3000. With a 1.25% Bazaar tax, **Net sell** updates to `9.88M`. For auction items, the calculator uses your buy price as the BIN and applies your selling fees and any instant sale discount. It also checks NPC offers when enabled.

[![Entering 10M under Buy for Recombobulator 3000 automatically sets Net sell to 9.88M after tax.](qa/guide-price.webp)](qa/guide-price.webp)

To keep a fixed amount after fees, edit **Net sell** directly. This value takes priority, even at `0`. **Clear Net sell or tap its arrow** to recalculate from your custom buy price. Clear **Buy** as well to restore market prices. Custom prices persist across activities and reloads.

## Saved settings

Your browser saves XP locally by floor or boss. Tiers of one boss share XP, as do Superpairs stakes. An [M4 link](https://taxi-exhaust.github.io/RNGenius/catacombs/?floor=M4) shares only the floor.

**Update XP manually after each run** and clear any RNG Juice you used. If you add Juice in the calculator, enter your balance before using it.

[Data sources and credits](credits.md) · [Report a problem](../CONTRIBUTING.md#report-a-problem)
