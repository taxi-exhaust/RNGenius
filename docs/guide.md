# Player guide

English · [简体中文](guide.zh-CN.md) · [Home](../README.md) · [Open RNGenius](https://taxi-exhaust.github.io/RNGenius/) · [Activity guides](activities.md)

[Set up a run](#set-up-a-run) · [Read the result](#read-the-result) · [Find the next switch](#find-the-next-switch) · [Compare items](#compare-items) · [Check prices](#check-prices) · [Saved settings](#saved-settings)

## Set up a run

Pick an activity, such as [Catacombs M3](https://taxi-exhaust.github.io/RNGenius/catacombs/?floor=M3). Enter your score and the XP from `/rngmeter`, check **Modifiers** and leave the target on **Auto** to compare drops.

[![Catacombs M3 with a run score of 300, 1,200 Stored XP and Auto set to plan for 32 runs.](qa/m3-setup.webp)](qa/m3-setup.webp)

Choose **Next action** for one run or **Long term** if you’ll keep playing. This example uses 32 runs and built-in prices.

**All on**, **All off** and **Undo** leave your mayor perk choices unchanged. Check those perks separately when comparing runs.

<details>
<summary>Phone settings (expand for a screenshot)</summary>

<a href="qa/guide-mobile.webp"><img src="qa/guide-mobile.webp" width="414" alt="The sliders beside the gear open Settings. Switch between Modifiers and Strategy settings." /></a>

</details>

## Read the result

Follow **Recommended now** in game. If it says to save XP, leave the target empty. You can still get ordinary drops.

[![Select Recombobulator 3000. Net now is about 755k coins and XP adds 93.9k in future value, for a total of roughly 849k.](qa/guide-advice.webp)](qa/guide-advice.webp)

The estimated net profit for this run is **755k coins**. Including the future value of XP brings the total to **849k**. Tap the total for details.

## Find the next switch

The gold line marks your XP. Here, pick Recombobulator 3000 at **1,200 XP**. Switch to First Master Star at **2,408 XP**, well before 100%.

[![M3 timeline showing the switch at 2,408 XP, saving XP from 6,648 and the First Master Star guarantee at 11,850.](qa/m3-switch.webp)](qa/m3-switch.webp)

Preview with **Zoom here** or **All ranges**. **Selecting a range or dragging the marker saves a new XP balance.** Short intervals can be hidden, so follow **Recommended now**.

### What if I reach 100% and the recommendation stays the same?

In **Auto**, 100% marks the item with the highest guaranteed return per XP. If another action still pays more, look past the dashed line for the next recommended guarantee. Enter your actual **Stored XP** even if it exceeds the last card.

[![M6 with all modifiers off. At 6,770 XP the meter reads 100% and recommends Fourth Master Star. The last card recommends Recombobulator 3000 at 6,908 XP.](qa/m6-switch.webp)](qa/m6-switch.webp)

With the bundled prices and a 32-run plan, keep Fourth Master Star at **6,770 XP**. Switch to Recombobulator 3000 at **6,908 XP (102.04%)**. Prices and settings can move the switch.

## Compare items

Tap the price indicator at the top right to open the ranking. The arrow beside it refreshes prices.

<a href="qa/guide-toolbar.webp"><img src="qa/guide-toolbar.webp" width="414" alt="Saved prices opens the ranking. The circular arrow requests fresh prices." /></a>

Check **Plan gain**. Here, targeting Recombobulator 3000 adds **35.9k** in expected value over saving XP. A negative number favors saving.

[![The Item column opens details. Plan gain shows +35.9k for Recombobulator 3000, +18.4k for First Master Star and −16.6k for Adaptive Chestplate.](qa/guide-ranking.webp)](qa/guide-ranking.webp)

Tap an item and choose **Set as meter target** to compare just that item with saving XP.

## Check prices

### Should I use Recent or Live prices?

Open **Strategy settings → Item prices**. The example below switches M3 to **Live**. Each activity, floor, boss tier or Superpairs stake saves its own choice.

<a href="qa/guide-price-mode.webp"><img src="qa/guide-price-mode.webp" width="414" alt="Open Strategy settings for M3, then select Live beside Recent in the Item prices row." /></a>

- **Recent** (default) uses median prices, usually from the last 48 hours. Bazaar buys and sales use the same price before tax. Auction House sales still include fees and any instant sale discount.
- **Live** uses the latest available Bazaar orders and Auction House BIN listings. Choose it to see how the current spread and available quantities affect profit.

If an item has no recent price, the calculator uses its live quote or falls back to saved or built-in prices. Both modes compare NPC prices when enabled. Check **Missing prices** for costs without quotes or drops valued at zero.

Opening the calculator or pressing **Refresh prices** updates live quotes. For one hour, reloading the page or pressing **Refresh prices** reuses the same recent prices. The calculator won’t refresh them automatically when the hour ends.

### How do I set my own price?

[![A custom Net sell price of 10M for Recombobulator 3000. The arrow beside the price restores the automatic quote.](qa/guide-price.webp)](qa/guide-price.webp)

Enter your final **Buy** cost or proceeds after fees under **Net sell** (here, `10M`). Press Enter. Manual prices take priority in both modes and stay across activities and refreshes.

**Clear the field or tap the arrow to restore the quote.** Typing `0` sets the price to zero.

## Saved settings

Your browser saves XP locally by floor or boss. Tiers of one boss share XP, as do Superpairs stakes. An [M4 link](https://taxi-exhaust.github.io/RNGenius/catacombs/?floor=M4) shares only the floor.

**Update XP manually after each run** and clear any RNG Juice you used. If you add Juice in the calculator, enter your balance before using it.

[Data sources and credits](credits.md) · [Report a problem](../CONTRIBUTING.md#report-a-problem)
