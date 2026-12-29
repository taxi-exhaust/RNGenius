# Interface checks

English · [简体中文](qa.zh-CN.md) · [Contributor guide](../CONTRIBUTING.md)

[Frozen Corpses](#frozen-corpses) · [Crystal Nucleus](#crystal-nucleus) · [Catacombs](#catacombs) · [Slayer](#slayer) · [Experiments](#experiments)

For a quick check, try navigation, change XP, then edit a price. For a change to an activity, also run its examples below. Some screenshots show earlier layouts. Use the expected results here for the numbers.

## Reproduce the examples

1. Start the local build in a fresh browser profile. Before opening the site, block requests to `api.hypixel.net`, `sky.coflnet.com` and `hypixelskyblock.minecraft.wiki` in browser developer tools. Leave the local server reachable.
2. Use the [bundled prices](../src/data/snapshot.json) and default settings unless a step says otherwise. For the activity examples, set **Strategy switch cost** to **0%** in each profile. **Saved prices** can also mean cached data. A fresh profile avoids old quotes, XP and overrides.
3. Start each activity with a fresh configuration. Clear any manual prices afterward. They apply across activities. The [browser suite](../tests/browser.mjs) also exercises these features with controlled feeds.

## Navigation, layout and keyboard

- Open the [desktop picker](qa/start.webp) and [phone picker](qa/start-mobile.webp). English should appear first. Choose Catacombs → M4, then click the logo. Back restores M4, Forward returns to the picker and a fresh visit to the root resumes M4. Opening `catacombs/?floor=F7` should select F7. Press Enter on **?** and check that focus returns to the activity picker.
- At [1536 px](qa/workspace.webp), scroll Catacombs down to the market. The header and both side panels should stay in place. At [390 px](qa/mobile.webp), check all five equal-width tabs, long item names, readable prices and no horizontal page scroll. Switch to Chinese and reload. Controls should stay translated and game names should remain in English.
- At 1024 px and above, the right panel opens on **Modifiers**. On smaller screens, tap the [Settings button](qa/guide-mobile.webp) to open the [settings panel](qa/settings.webp). Focus a tab and use the arrow keys to switch. Home selects **Modifiers** and End selects [Strategy settings](qa/strategy.webp).
- **Price settings** should stay above both tabs. On desktop and phone, its title bar and the tab bar should both be 52 px tall and use the same font. Check that the title has no scope label. Switch tabs on a tall screen and watch the lower panel shrink or grow to fit the active tab. Shorten the window and check that you can scroll to the last setting.
- Scroll partway down, open [Why this plan?](qa/reason.webp) → **How it works** and press Escape twice. Each dialog should close in order and restore focus without moving the page.
- Move the pointer across the scene. Only the background should move. In **Display settings**, disable parallax and change brightness. Reload and verify both settings. Switch activities with animations enabled, then with reduced motion enabled at system level. Transitions and parallax should pause with reduced motion. The [motion](../tests/motion.mjs) and [font checks](../tests/pixels.mjs) cover timing and rendering.

## XP and market

1. On [Frozen Corpses](qa/desktop.webp), set **Pity** to 3 and enter `1125000.5` in **Stored XP**. Check the decimal after reloading. Drag the gold line on any of the four tracks, then press an arrow key for a 1 XP change. Check alignment after zooming.
   To reproduce the [dense chart](qa/dense.webp), return to `1125000.5` XP, set **Pity** to 10 and choose **Next action**. Enable **Preselect one target for the chart** and set **Discard short intervals** to 0%. Check that the line still aligns across all four tracks.
2. Use a strategy card, an interval arrow and a row in [All ranges](qa/guide.webp). Each should save the chosen start XP and update the recommendation, profit and ranking. **Zoom here** alone should preserve XP.
3. Click the price timestamp to reach [Target ranking & market](qa/market.webp). Search for an item outside the first 10. Clear the search and use Enter on **Show all**. Focus should move to item 11. Sorting keeps the list expanded. **Collapse** restores 10 rows.
4. Search for Shattered Locket. Set **Buy** to `12.5M` with Enter. With default fees and instant sales, **Net sell** should update to `11.8M` (11,760,050 coins). Set **Net sell** to `0` with Tab. A negative buy price should trigger validation. Escape should restore `12.5M`. Clear **Buy** and verify that **Net sell** stays at `0`. Restore the sale quote and clear the search.
5. Under **Other items**, open [Suspicious Scrap](qa/ordinary.webp). Check four sources and no option to pin it. **Cost only** marks a supply. For Grand Experience Bottle in Experiments, override **Unknown** collection odds with 27.5%, then remove the override and check that **Unknown** returns.

### Strategy switch cost

On a fresh M3 profile, check that **Strategy switch cost** appears above **Discard short intervals** and defaults to **1%**. At 1,200 XP with a score of 300 and a 32-run plan, expect First Master Star. Set the cost to **0%** and reload. Expect Recombobulator 3000. A fresh M4 profile should still show **1%**.

Return to M3 and verify **0%**. At 6,648 XP, both **All ranges** and the chart should say to clear the RNG target and save XP. Select that range and check that **Stored XP** reads 6,648.

### Recent and live prices

On desktop and phone, wait for the live feeds to finish updating, then switch **Price settings → Item prices** between **Recent** and **Live**. The toolbar label, timestamp and tooltip should stay the same while recent prices load and after they arrive. In both languages, check that the recent price source link stays at the bottom right of **Target ranking & market** in both modes, even when a search returns no items.

Set **Buy** to **Order** and **Sell** to **Instant**. Switch activities, floors, boss tiers and Superpairs stakes, then reload. Both choices should persist. Restore **Instant** on both sides.

Use the [browser suite’s simulated feeds and clock](../tests/browser.mjs) for these checks.

1. On Frozen Corpses, **Item prices** should default to **Recent**. Check that Suspicious Scrap costs `150k`. Switch to **Live** and verify that the price changes. Reload. Both Frozen Corpses and Crystal Nucleus should use **Live**.
2. Return to Frozen Corpses and select **Recent**. After 59 minutes, reload and press **Refresh prices**. The live feeds should refresh, without another request for recent prices. After an hour, check that no request starts until you refresh again.
3. After that refresh, Suspicious Scrap should cost `160k`. Shattered Locket has no recent quote in the fixture, so its buy price should still match the live BIN of `600M`.

## Frozen Corpses

- At 2,486,200 XP in **Long term**, only Lapis should open. The [per-encounter average](qa/overview.webp) counts skips as zero. Check all four **Profit if opened** cards. [Tungsten](qa/profit.webp) loses about 653k coins now and gains about 534k in XP value. At 2,500,000 XP, claim Shattered Locket from Vanguard.
- Select **Next action** at 20,000 XP. Open [Plan a single Mineshaft](qa/mineshaft.webp) and enter one each of Lapis, Umber and Tungsten. After Lapis, **Hit** should show 500 XP and **Miss** 20,500 XP. A normal shaft allows four bodies. Adding Vanguard replaces them with one Vanguard. Close the planner and confirm 20,000 stored XP.
- In **Next action**, enable **Preselect one target for the chart**. At 80,000 XP change [Discard short intervals](qa/short-intervals.webp) from 0% to 2%. The visible card should start at 80,000. The exact action stays **Claim Refined Umber**, the full range stays 60,000–99,999 and profit stays unchanged.
- Under [**Modifiers → Crystals you hold**](qa/crystals.webp), choose Onyx and check 1/5. Try **All on**, **All off** and **Undo**. The count should reach 5/5, then 0/5, then return to 1/5.

## Crystal Nucleus

In Crystal Nucleus, compare both **Sapphire Crystal source** options under **Strategy settings**. **Lowest cost** should pick the cheaper of six robot parts and a Precursor Apparatus. Check the cost per run.

Under [**Modifiers → Crystals you hold**](qa/nucleus.webp), select only Ruby and check 1/2. **All on** should select both Crystals (2/2), **All off** should clear them (0/2) and **Undo** should restore just Ruby (1/2). **Reset** should clear both. Repeat on a phone. The Sapphire source and Frozen Corpses selections should stay unchanged.

Choose **Next action**. Set **Discard short intervals** to 0%. **All ranges** should start at 0, 1, 8,000, 20,000, 35,000, 450,000 and 1,000,000 XP. At 7,999 XP select Divan Fragment. One step to the right should claim it. Change the threshold from 1.2% to 1.21%. The 20,000 XP card should disappear while the claim at 8,000 XP and all seven exact ranges remain.

## Catacombs

Use score 300. **Dungeon Chest Key** starts on and saves separately for each floor.

- **[M3](qa/catacombs.webp)** — Turn off the key and set Kismet Feather **Buy** to `1B`. At 1 XP, check Recombobulator 3000 now and First Master Star as the 100% goal. Clear the override.
- **[M4](qa/kismet.webp)** — Pin [Spirit Mask](qa/mask.webp) and choose **Next action** at 43,950 XP. Check the [Obsidian Chest](qa/chest.webp) and [reroll intervals](qa/kismet-ranges.webp). Kismet applies from 39,145 to 87,899 XP when the first offer falls below the displayed cutoff. At 43,950 XP expect 115,086.05 coins, a 1.72% hit rate and [23,890.21 extra coins per run](qa/kismet-profit.webp) after feather cost. Switch to **Long term** over 32 runs and keep the first offer.
- **[F5](qa/f5-profit.webp)** — At 19,050 XP, Recombobulator 3000 should show a 100% hit rate. Its appearance spends XP even if the chest stays closed. The run adds 300 XP once.
- **[M6](qa/m6-switch.webp)** — Choose **All off**, **Auto** and **Long term** over 32 runs. At 6,770 XP (100%) and 6,907 XP, expect Fourth Master Star. **Next interval** should select Recombobulator 3000 at 6,908 XP (102.04%). Check **All ranges**. Enter 7,070 XP and verify the recommendation uses that balance, with no highlighted range. Pinning Recombobulator 3000 should restore the 6,770 XP endpoint.
- **[M7](qa/m7.webp)** — Pin Wither Catalyst in **Next action** at 5,210 XP. The Bedrock cutoff should be 652,644.11 coins even on a first hit. Check [26.42% total hits](qa/m7-profit.webp). Pin [Necron Dye at 1,000,000 XP](qa/m7-guarantee.webp). Both rolls guarantee the dye and the model spends XP once.

## Slayer

On [Revenant Horror](qa/slayer.webp), enter 250,000 XP. Scythe Blade sets the 100% mark, but the recommendation should still be Warden Heart. Focus the meter and press End. At 253,660 XP (101.46%), the recommendation should change to **Claim Scythe Blade**.

Look for **Quest discount** under **Modifiers → Quest costs**. Riftstalker Bloodfiend should have **Coins per Mote** there.

Under **Aatrox perks**, set Pathfinder to **On**, Slashed Pricing to **Off** and Slayer XP Buff to **Auto**. **All on** and **All off** should preserve all three choices. Change Slayer XP Buff to **On** and click **Undo**. It should stay **On**. **Reset** should restore all three to **Auto**.

Save 88,880 XP on Revenant Horror. On Voidgloom Seraph Tier III, set 263 XP and plan for 8 attempts. Tier IV should show 263 XP and its own default of 32 attempts. Switch back to verify both saved profiles.

## Experiments

Use [Metaphysical](qa/experiments.webp) and restore defaults between checks, keeping **Strategy switch cost** at **0%**.

- **XP** — Set Enchanting Wisdom to 20 with Guardian level, Pity and extra pair XP at zero. Check +480 in both the summary and breakdown. Set Pity to 10 for +528, then **Other skill XP boosts** to 30% for +686.4.
- **RNG Juice** — Add one 10,000 XP bottle in **Advanced strategy settings**. Drag fully left. The marker should stop at 10,000 with zero stored. Enter 190,000 stored XP and reload to see 200,000 total.
- **Ananke** — Pin First Strike V in **Next action**. Press the right arrow from 199,999 XP to [200,000 XP](qa/ananke.webp). The count should jump from zero to two, with [one charge of 65.8M](qa/ananke-profit.webp). After reload, XP should still read 200,000. Raise **Discard short intervals** to 30.01%. The chart hides the two-feather card, but the readout should still recommend two. Restore 1%. Expect one feather at 350,000 and none at 500,000.
- **Payback** — Pin First Strike V in **Long term** over 32 boards with 100% matching. Use **Order** on both sides, a `30M` Ananke buy price and `110M` net sale for the book. With **Allow Ananke payback on later boards** on by default, expect four feathers at 0 XP. Turn it off. Expect none at 49,999 XP and three at 50,000. Reload to verify the switch stays off, then clear both overrides.
