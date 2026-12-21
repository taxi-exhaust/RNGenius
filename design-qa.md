# RNGenius interface checks

These screenshots show the production build in Chromium. The browser suite also checks the GitHub Pages project path. Disabling external requests keeps the market snapshot the same across examples. **Saved prices** identifies that snapshot. Current prices and personal settings can change the recommendations. [中文界面检查](#中文界面检查)

Use **Discard short intervals** at 0% to reproduce the original profit and opening examples unless a different threshold is specified. New profiles start at 1%.

## Activity selection and navigation

Start with a clean browser profile. Check the [desktop picker](docs/qa/start.webp) and [Chinese phone picker](docs/qa/start-mobile.webp). Choose Catacombs, select M4 and click the logo. Back should restore M4, Forward should show the picker, and reopening the site root should resume M4. A link to F7 should open F7. Repeat with **?** and with the keyboard.

In the [wide calculator](docs/qa/workspace.webp), scroll down to the market. At 1260 CSS pixels and above, the activity options and settings stay in place on either side of the calculator. The leading edge of the scrolling content disappears before it reaches the tabs. Check that the header stays transparent.

With motion enabled, hover over a choice. It should lift slightly and keep its color. Select Catacombs and watch the title and game icons move while the Village screenshot fades into the dungeon. Each new panel should open from a single edge. The theme color fills the space before the contents appear.

Switch from Catacombs to Frozen Corpses. The floor picker closes behind a gold block. The **RNG Meter** body rolls up to the title, the title moves to its new position, then the new strategy unfolds below it. On a phone the title includes the second row with the saved XP input. Check the same sequence when changing floors. Scroll deep into the market and change activities. Only panels visible before or after the switch should animate, and the table must stay below the toolbar.

Switch from **Modifiers** to **Strategy settings**. A solid mask follows the selection to the right, fully covers the controls and reveals the new settings. The mask fills the panel halfway through the slider’s 320 ms travel and clears it just as the slider stops. Switch back and verify the opposite direction. Repeat in the phone dialog, reverse direction mid-animation and check keyboard navigation. Select another interval in the meter and watch the colored left edge expand across its card. With reduced motion, changes should be immediate.

The remaining screenshots document specific calculation examples from the previous layout.

## Frozen Corpses

![The Frozen Corpses recommendation, four tracks sharing one gold XP marker, opening estimates, and the Modifiers tab](docs/qa/desktop.webp)

The 1536 px desktop example opens on **Modifiers**. It uses **Buy → Order**, **Sell → Instant**, Pity 3, 1,125,000 stored XP, **Discard short intervals** at 0% and no held Crystals. The automatic target is Shattered Locket. Its meter is 45% full. Each track represents a different corpse type, and all four share one target and the same 2,500,000 XP scale.

- Through 2,475,765 XP, open Lapis and save XP.
- Starting at 2,475,766 XP (99.03%), open Lapis and Tungsten. Extra progress can justify paying for a key even when the immediate cash estimate is negative.
- At 100%, claim Shattered Locket from Vanguard. Lapis can still earn coins without spending this target.

In **RNG Meter**, check that each strategy card shows its starting XP and percentage. Follow each connector to the corresponding position on the tracks. Crowded cards use staggered rows to keep the connectors clear. Each band has its own caption underneath.

Enter **1,125,000.5** in **Stored XP** in the **RNG Meter** header. Check that the input keeps the decimal. Select the 2,475,766 XP card and verify the recommendation now includes Tungsten. Click any track or drag the gold line to change XP. A single line should extend above and below the tracks, with a downward triangle at the top. Check the same alignment after **Zoom here** and in a single-track activity.

Use the interval arrows and select a row in [**All ranges**](docs/qa/guide.webp). Check that the input, gold line, recommendation, profits and ranking follow the new XP. Reload to verify the balance persists. There should be no separate preview panel or second slider. The four **Profit if opened** cards below the meter show the return from opening each type, including those marked **Skip**. Check that switching between **Hit** and **Miss** in **Plan a single Mineshaft** leaves stored XP unchanged.

| View                                                          | What to check                                                                                                                                                                             |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Chinese phone view at 390 px](docs/qa/mobile.webp)           | Both trade modes are Instant. At 1%, the cards and **All ranges** show only 0% and 100%. At 100%, Vanguard carries the claim label. Game names stay in English.                           |
| [Desktop strategy settings in Chinese](docs/qa/strategy.webp) | With 1,125,000 XP, Pity 0 and both trades set to Instant, Onyx is selected in **Crystals you hold**. All five choices are visible. A plan for 32 includes this encounter and the next 31. |
| [Phone strategy settings in Chinese](docs/qa/settings.webp)   | Tap **Settings** and switch to **Strategy settings**. Check the same Onyx selection and the 1/5 count. Tap Onyx again and check that the count becomes 0/5.                               |
| [Seven switching points](docs/qa/dense.webp)                  | Seven decisions at 1078 px with the threshold at 0%, a balance above 100%, Pity 10 and 400,000 additional cost. Each card points to its XP even at the far right.                         |
| [Average per encounter](docs/qa/overview.webp)                | At 0% and 2,486,200 XP the average is 859.72 new XP. The cash estimate is −46.3k. Including XP brings the estimate to +237k per encounter. Skips count as zero.                           |
| [Tungsten breakdown in Chinese](docs/qa/profit.webp)          | At 0% and 2,486,200 XP the key creates an immediate loss of about 653k coins. The extra 2,500 XP improves later earnings by an estimated 824k. The displayed profit is +172k.             |
| [All ranges](docs/qa/guide.webp)                              | At 2,486,200 XP and the default 1% threshold, the first row covers 0–2,499,999 XP and is highlighted. Open Lapis and skip Tungsten.                                                       |
| [Plan a single Mineshaft](docs/qa/mineshaft.webp)             | One Lapis, one Umber and one Tungsten are available at 2,499,500 XP. The first opening can finish the meter. Each step separates coins from XP value.                                     |
| [Target ranking and market](docs/qa/market.webp)              | The Shattered Locket row shows a custom 560M net sale value. The buy quote remains automatic. Enter or Tab applies a number, Esc cancels and clearing the cell restores the feed.         |

**All on** and **All off** in Frozen Corpses include all five entries in **Crystals you hold**. **Undo** restores the original selections. Crystal Nucleus has separate Ruby and Jasper selections and a Sapphire source menu with automatic or manual cost selection. Profiles using the previous free option switch to the cheapest method.

## Other activities

| Screenshot                              | Example                                                                                                                                               |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Crystal Nucleus](docs/qa/nucleus.webp) | Mint, 621,217 XP and Chinese controls. The Sapphire Crystal source menu shows the selected materials and their cost.                                  |
| [Catacombs](docs/qa/catacombs.webp)     | Gold, M3, score 300 at 1366 px. At 1 XP with the key off and Kismet priced at 1B, select Recombobulator 3000 now. First Master Star is the 100% goal. |
| [Slayer](docs/qa/slayer.webp)           | Coral, Revenant Horror, 157,000 XP. The automatic plan temporarily selects Warden Heart before claiming Scythe Blade at 250,000 XP.                   |
| [Experiments](docs/qa/experiments.webp) | Violet, Metaphysical Superpairs, 333,333 XP. The left panel lists the stakes and daily reset costs.                                                   |

## Navigation and settings

Switch activities and Slayer bosses. Check that the selected block moves to the correct tab and the full-screen scene changes. Click the game model to see loot details. In Frozen Corpses, verify that the Lapis model at 0 XP changes to Vanguard at the guarantee in the example above. Each model should open the corresponding drops. Move the mouse from edge to edge. Only the background should move. Check that the panels, text, models and XP tracks stay in place.

With a visible page scrollbar, scroll partway down the calculator. Select **Why this plan?**, open **How it works** inside it, then close both dialogs. The tabs, side panels, background and page scroll position should stay fixed. The mask should travel up to the top accent line, then travel down from the line on dismissal. The background dims and brightens over the same 210 ms as the dialog. Check that Escape returns focus to the trigger.

On the picker and in the calculator, open **Language** and **Display settings**. Each dropdown should expand downward from its button and retract upward in 160 ms.

Open **Display settings** with the gear. Turn off **Background parallax** while keeping **Animations** on. Switch activities again and check that only the transitions play. Move **Scene brightness** from 60% to 200% and check that each background brightens evenly across the screen, including on mobile. Press Escape and reload to check persistence. Enable reduced motion at the system level to pause both effects, then disable it to restore your saved choices.

Check that the five activity tabs have equal widths, including on phones. On desktop they share the title bar with the site name, return button, prices and language controls. Verify that hovering or focusing the question mark shows no tooltip. Click it or press Enter to return to the picker. Verify that **Stored XP** stays accessible in the **RNG Meter** header and that the narrow layout stacks the floor, boss and Superpairs controls above the recommendation.

At 1024 CSS pixels and above, the right panel opens on **Modifiers**. On smaller screens the **Settings** button with the sliders icon opens a dialog with the same two tabs. Check the following in both layouts.

1. Select **Strategy settings** at the top. With keyboard focus on a tab, press the left or right arrow to switch tabs. Home selects **Modifiers** and End selects **Strategy settings**.
2. On Frozen Corpses, toggle each Crystal directly. The count should update immediately. Open **Advanced strategy settings** at the bottom of the strategy tab to change the key source. Close the dialog and check that the selected tab and Crystal choices are intact.
3. On Slayer, find **Quest costs** under **Modifiers**. Check **Quest discount** on Revenant Horror and **Coins per Mote** on Riftstalker Bloodfiend.

The Frozen Corpses scene uses the original [mine screenshot](public/art/mine.webp). The [die](public/art/die.svg) uses an SVG pixel grid. The [asset manifest](public/art/sources.txt) links the in-game locations, character renders and icons. The [artwork script](scripts/artwork.mjs) retains smooth edges in the renders. At native resolution, check that English headings keep the [Grid](scripts/pixel-fonts.py) pixel font in both languages. Chinese characters should use the system sans-serif font, including in headings with English terms. Controls, prices and supporting text use Inter and system fonts. Verify that long names wrap, numbers stay legible and the selected activity is clear.

## Discard short intervals

1. Start a fresh Frozen Corpses profile with bundled Instant prices. **Discard short intervals** below **Plan for** should default to 1%. Check that cards, [**All ranges**](docs/qa/guide.webp) and arrows use only 0 and 2,500,000 XP. The first strategy covers the entire meter up to the Vanguard claim. At 2,486,200 XP, check that the first row is highlighted and only Lapis is recommended. Set 0% to restore the switches at 2,479,224 and 2,499,427 XP. At the same XP, open both Lapis and Tungsten and check that average profit updates.
2. In Crystal Nucleus, select **Next action**. With the bundled prices and a 1,000,000 XP goal, 0% gives starts at 0, 1, 8,000, 20,000, 35,000, 450,000 and 1,000,000 XP. At 1% and 1.2%, select Divan Fragment from 0 XP. Check the actual drop chance at 7,999 XP and claim only from 8,000 XP. At 1.21%, the original 12,000 XP interval is too short, so the strategy from 20,000 XP extends back to zero.
3. Return to Frozen Corpses and reload to check its 0% setting persists. Choose **Next action**, enter 80,000 XP, set 2% and [zoom in](docs/qa/short-intervals.webp). The 60,000–99,999 XP interval (1.6%) splits evenly between 1–59,999 XP and 100,000–149,999 XP (exactly 2%). At 79,999 XP, select Refined Umber and open only Lapis. At 80,000 XP, select Umber Key and open Lapis, Umber and Tungsten. Check for a guarantee only from 100,000 XP.
4. Verify that every original interval is measured independently. Split each continuous gap once, giving the left strategy the extra XP for odd lengths. Extend the nearest remaining strategy across either end, keeping the 100% action separate. If all earlier intervals are too short, keep the longest, choosing the earliest in a tie. The tracks should have no gaps or stripes.
5. Check the current target, corpse choices, Ananke count and permission to use Kismet against the extended strategy. Verify drop odds, reroll conditions and profit at the actual XP. The model for future XP value should stay the same.

## Catacombs chests

1. Open a fresh floor. Check that **Dungeon Chest Key** is enabled in **Strategy settings**. Turn it off, visit another floor and return. Confirm the choice persists. **Spend meter on claim** stays under **Advanced strategy settings**. Kismet Feather has no manual toggle.
2. On M7, use score 300, Boss Luck 10, 15,000 XP and the key enabled. Set the Kismet Feather buy price to 1B and record the profit. Then set it to 1 coin. Check that the advice for the Bedrock Chest agrees across the **RNG Meter**, strategy cards, **All ranges** and breakdown. Each interval should say **Kismet below cutoff** or **No Kismet**.
3. At 100%, check that the replacement roll keeps the same guarantee. Compare the expected returns for keeping and replacing a first offer containing the target. Reroll only for a strict improvement after feather cost. In **Long term**, check the separate condition for a first roll containing the target whenever spending XP changes the decision. A tie should keep the original offer.
4. Return to 15,000 XP and compare the profit with the 1B example. It should be higher at 1 coin. In **Kismet Feather · Automatic reroll**, check that average feather cost equals price times reroll chance. Count the feather expense once. Check that the run awards XP once and consumes meter XP at most once. Clear the override afterward.
5. Toggle **Spend meter on claim** and check the [hit probabilities](README.md#activity-assumptions). When enabled, subtract first-roll targets that would have been purchased but were discarded and include targets purchased after any reroll. When disabled, count a target seen on either roll once, including a target discarded on the first roll.

## Experiments XP

The [community Wiki](https://hypixelskyblock.minecraft.wiki/w/RNG_Meters#RNG_Meter_Boosts) includes Enchanting XP modifiers in meter progress. These checks use estimated values and make no assumption about in-game rounding.

1. Choose **Metaphysical** and turn off Derpy. Under **Modifiers → XP per Superpairs board**, set Guardian level and **Base XP from pairs** to 0. Check that **Other skill XP boosts** defaults to 0%. Set Pity to 0 and **Enchanting Wisdom** to 20. Both **RNG XP gained** in the overview and **New RNG Meter XP** in the profit breakdown should show +480. Raise Pity to 10 and check for +528.
2. Keep Pity at 10 and Guardian at 0. Enter 78 Wisdom and 612,000 **Base XP from pairs**, excluding preliminary minigames and the fixed reward. At 0% extra skill XP both readings should show +1,981.5. Enter 30 in **Other skill XP boosts** for the temporary +30% event and check for +2,575.94. Reset the field to 0 after the event and verify +1,981.5 returns.
3. Set Guardian level to 100 and reduce the Wisdom input to 48. Meter XP should stay at +1,981.5. Enabling Mythic Guardian should raise ultra-rare book odds through Lucky Seven. Enabling Derpy should raise meter XP and quadruple applicable sales taxes. Restore the defaults afterward.

## Experiments and Ananke Feathers

1. Choose **Metaphysical**, **First Strike V** and **Next action**. Use the bundled prices and default modifiers. Open **Advanced strategy settings** and confirm **Reward rates** has no feather quantity field. Loading a profile with the old quantity should leave XP and costs unaffected.
2. Enter 199,999 XP. The plan should say **No Ananke**. Press the right arrow on the meter once to reach [200,000 XP](docs/qa/ananke.webp). Check for **Ananke × 2** on the active card, current readout and **All ranges** row. The proposed boost is 300,000 XP. The gold line and **Stored XP** should stay at 200,000 after reloading.
3. In the [profit breakdown](docs/qa/ananke-profit.webp), check for one charge of 65,800,000 coins for two feathers at 32,900,000 each. Override the buy price at 1B. Verify the count falls to zero and the profit changes. Clear the override to restore the previous count and profit.
4. Select the 350,000 XP card. The recommendation should be **Ananke × 1**. Focus the meter and press End to reach 500,000 XP and check for **No Ananke**. The target still requires a successful match. A failed match keeps the boosted progress, and the attempt awards XP once.
5. Switch to **Grand**, choose **Auto** and **Next action**, enter 0 XP and set the Ananke Feather buy price to 1M. With the other prices and modifiers at their defaults, check for **Ananke × 1** and **Protection VI**. The meter should still read 0 XP. Clear the override afterward.
6. In **Auto**, verify the chart ends at the item with the highest net guarantee value per XP. At 100%, the solver should still compare all eligible items, including those with higher XP requirements. Pin an item and confirm the search stops at the fewest feathers needed to fill its own meter.

## Target ranking and market

1. Open a list with more than 10 items. Check that the first 10 are visible. Search for a lower-ranked item and confirm it appears. Sorting and filtering also apply to the entire list. If 10 or fewer items match, the table needs no expansion button.
2. Clear the search and select **Show all** below the table. The count should match the full list. Sorting keeps the table expanded. **Collapse** restores the first 10 rows. Changing the activity, floor, filter or search term starts a new list with at most 10 rows.
3. Focus **Show all** and press Enter or Space. Verify that focus moves to item 11.

## Checking item odds

- [M4 at 43,950 Dungeon Score](docs/qa/mask.webp) has 22 active targets. With the bundled prices and default quality, Spirit Mask has a 0.526% natural chance and a 1.05% first-roll chance when targeted. Compare **Meter hit** under both XP rules after enabling **Next action**. With the key enabled and Spirit Mask pinned, the [M4 example](docs/qa/kismet.webp) uses a cutoff of 115,086.05 coins. Its 100% threshold is 87,900. Open [M4](https://taxi-exhaust.github.io/RNGenius/catacombs/?floor=M4) and choose **Spirit Mask** to try it with current quotes.
- [Obsidian Chest in Chinese](docs/qa/chest.webp) shows the first roll before and after selection. Changing the sale value can change the purchase decision. It leaves the raw chest odds unchanged.
- [Suspicious Scrap on a phone](docs/qa/ordinary.webp) has no meter threshold. Its 36.59% chance across random encounters is a weighted average. Opening Lapis yields a 12.70% chance, Umber and Tungsten each yield 60.48%, and Vanguard yields 36.65%.
- The [probability tests](tests/drops.test.ts) check all 76 chests, every supported Slayer tier and all six stakes. Wither Shard is an ordinary F7 reward. The unverified M6 Giant Killer VII simulation has no effect on automatic recommendations.

## Reading the estimate

1. **Recommended now** gives the action at the displayed XP. The hit chance belongs to the current selection. The meter always uses the goal’s full XP requirement. In Experiments, set one RNG Juice at 10,000 XP. Drag to the left edge and check that the marker stops at 10,000 XP and **Stored XP** reads zero. Enter 190,000 and verify a total of 200,000 XP after reloading. Reset the Juice count to zero.
2. **Long term** shows the net coins for this attempt with any target bonus underneath. That bonus is already included. The total adds the estimated effect of earning or spending XP. Select **Next action** to see base net plus the target bonus with no continuation value.
3. [Why this plan?](docs/qa/reason.webp) explains a cash loss on Tungsten at 2,486,200 XP with **Discard short intervals** at 0%. Check the decision against the individual breakdown and the total against the average per encounter.
4. Changing the activity, floor, boss tier or Superpairs stakes restores the saved strategy and cost inputs for that profile. **Guide** describes the scope and the selected number of attempts. Boss tiers and Superpairs stakes with a common meter keep their shared XP. Manual quotes, fees and language apply across activities.

## 中文界面检查

首次打开首页时，检查[桌面](docs/qa/start.webp)和[手机](docs/qa/start-mobile.webp)的玩法选择条。进入 Catacombs，选 M4，点击标题或问号返回，再打开首页应恢复 M4。通过 F7 链接进入时应打开 F7。悬停在玩法上时，选项应轻微上移，底色保持原样。问号悬停时无提示，点击后返回开始界面。切换玩法时，检查背景渐变和图标移位。从 Catacombs 切换到 Frozen Corpses 时，楼层选项先被金色色块覆盖，再从一侧收起。RNG Meter 向上收至标题，标题移动到新位置后，新策略向下展开。手机上标题和已存 XP 输入框应同时保留。滚动到行情表底部再切换，确认只有切换前后可见的面板参与动画。加成切换到策略时，主题色蒙版向右滑，盖住旧内容再揭开新内容。切回加成时向左滑。滑块行程过半时蒙版应铺满面板，320 毫秒后滑块和蒙版同时停下。打开高级策略设置，蒙版向上滑至顶部色线，关闭时从色线向下滑出。背景同步变暗和恢复，开关各用 210 毫秒。按 Esc 后，焦点应回到打开弹窗的按钮。页面滚动后，先打开**推荐依据**，再点弹窗里的**计算方式**。依次关闭两个弹窗，确认标签栏、两侧面板、背景及滚动位置均保持不变。在开始页和详情页分别打开显示设置和语言菜单，确认菜单从按钮下方向下展开、向上收回，开合各用 160 毫秒。点击分段策略，确认左侧色线向右铺满卡片。打开[宽屏布局](docs/qa/workspace.webp)滚动到行情表，确认两侧面板保持原位，正文在接触标签前淡出，顶栏背景保持透明。

新配置的**丢弃短区间**默认为 1%。复现原始收益与开启示例时，除非另有标注，请设为 0%。

1. 在 [Frozen Corpses 桌面示例](docs/qa/desktop.webp)中，确认顶栏五个玩法标签等宽，场景使用游戏内矿井截图。切换语言后，检查标题中的英文字母是否保留 Grid 像素字体，中文是否使用系统无衬线字体，长物品名能否完整显示。
2. 桌面右侧面板默认显示**加成设置**。手机点顶栏滑杆图标打开**设置**，也先显示这一页。点齿轮单独调整**显示设置**，检查切换玩法或刷新后亮度和动效偏好能否保留。切到**策略设置**，对照[桌面](docs/qa/strategy.webp)和[手机](docs/qa/settings.webp)示例，确认五个 Crystal 可直接点选，选中 Onyx 后显示 1/5。打开底部的**高级策略设置**调整钥匙来源。切换到 Slayer 后，在**加成设置**中检查**任务成本**。
3. 按桌面示例设置，买入选挂单、卖出选即时，Pity 设为 3，**丢弃短区间**设为 0%。在 **RNG Meter** 标题栏的**已存 XP**中输入 1,125,000.5，确认小数保留。点 2,475,766 XP 的策略卡，确认建议从仅开启 Lapis 变为开启 Lapis 和 Tungsten。
4. 点按任意色带，或拖动顶端带倒三角的金色竖线。检查一条金线是否贯穿四轨，上下两端都伸出色带。局部放大后以及切到单轨玩法时，检查标记是否仍与 XP 对齐。点击区间箭头或**全部区间**中的一行，核对输入框、金线位置、建议、收益和排行是否同步更新。刷新后进度应保留，底部没有单独的预览区或第二个滑块。
5. 在 Experiments 中手动添加一瓶 10,000 XP 的 RNG Juice。将金线拖到最左端，确认进度为 10,000 XP，已存 XP 为 0。输入 190,000 后刷新，确认进度为 200,000 XP。检查后将 RNG Juice 用量改回 0。
6. 在整个 **RNG Meter** 面板下方查看四种尸体的**开启收益**。用[单次 Mineshaft 开启规划](docs/qa/mineshaft.webp)比较开启顺序，切换命中和未命中分支后核对已存 XP 保持不变。
7. 在[目标排行与市场行情](docs/qa/market.webp)确认默认只显示前 10 项。搜索第 10 名之后的物品，并对完整列表筛选和排序。结果不超过 10 项时，底部不显示展开按钮。超过 10 项时点击**显示全部**，切换排序后仍应显示全部结果。点击**收起**回到前 10 项。用回车或空格展开时，检查焦点是否移到第 11 行物品。

### 丢弃短区间检查

1. 使用内置即时行情和新的 Frozen Corpses 配置。**考虑次数**下方的**丢弃短区间**应默认为 1%。策略卡、[**全部区间**](docs/qa/guide.webp)和箭头只保留 0 和 2,500,000 XP 两个起点。首段延伸到 Vanguard 保底前。输入 2,486,200 XP，确认列表首行高亮且只开 Lapis。改为 0% 后，检查 2,479,224 和 2,499,427 XP 两个切换点恢复，同一进度下建议开启 Lapis 和 Tungsten，每具平均收益同步更新。
2. 切到 Crystal Nucleus，选择**本次收益**。内置行情下满进度为 1,000,000 XP。设为 0% 时，起点依次为 0、1、8,000、20,000、35,000、450,000 和 1,000,000 XP。阈值为 1% 或 1.2% 时，从 0 XP 就选择 Divan Fragment。检查 7,999 XP 时的实际掉率，到 8,000 XP 才能领取保底。改为 1.21% 后，原长 12,000 XP 的区间被丢弃，原先 20,000 XP 的策略延伸到 0 XP。
3. 切回 Frozen Corpses 刷新，确认保留 0%。选择**本次收益**，输入 80,000 XP，阈值设为 2%，点击[局部放大](docs/qa/short-intervals.webp)。60,000–99,999 XP 只占 1.6%，应平分给 1–59,999 XP 和 100,000–149,999 XP 两段。右段恰好占 2%，应保留。79,999 XP 时选择 Refined Umber，只开 Lapis。80,000 XP 时改选 Umber Key，开启 Lapis、Umber 和 Tungsten。到 100,000 XP 才能领取保底。
4. 核对各段按原始长度独立判断。连续丢弃的区间按整个空档平分，奇数时左侧多分 1 XP。开头沿用右侧策略，末尾沿用左侧策略，100% 操作独立保留。若其余区间全部过短，只保留最长的一段，同长取最早的一段。色带应连续且无斜纹。
5. 核对当前目标、尸体开启组合、Ananke 用量和是否允许使用 Kismet 与延伸后的策略一致。确认掉率、重抽条件和收益按实际 XP 重算，未来 XP 的估值方法不变。

### Catacombs 检查

1. 在还没配置过的 Catacombs 楼层，确认**策略设置**里的 **Dungeon Chest Key** 默认开启。关闭后切换楼层再返回，确认开关保持关闭。**领取后才消耗 RNG Meter XP** 仍位于**高级策略设置**中，两处均无 Kismet Feather 开关。
2. 在 M7 设评分 300、Boss Luck 10、15,000 XP，启用钥匙。将 Kismet Feather 买入价设为 1B，记下收益，再把买入价改为 1 金币。核对 **RNG Meter**、策略卡、**全部区间**与明细中针对 Bedrock Chest 的建议。每段应显示「低于门槛才用 Kismet」或「不用 Kismet」。
3. 到达 100% 后，检查重抽是否沿用同一保底。即使首抽已出目标，也要比较重抽与保留的期望收益。只有扣除羽毛费用后严格更高才重抽，相等时保留首抽。选择**长期收益**后，如果消耗 XP 会改变决定，检查当前进度下是否单列了首抽已出目标时的条件。
4. 回到 15,000 XP，确认 1 金币时的预计利润更高。对照收益明细，核对平均羽毛支出等于单价乘以重抽概率，羽毛费用只计一次，进度最多扣一次，每次通关只发放一次 XP。清空手动报价。
5. 分别检查两种 [XP 扣除规则](README.md#catacombs-开箱与重抽)下的目标命中率。开启**领取后才消耗 RNG Meter XP** 时，扣除因重抽而放弃的原本会领取的目标，再计入重抽后买到的目标。关闭时，两次抽取任一次出现目标就计一次命中，包括首抽出现后被重抽替换的目标。

### Experiments XP 检查

[社区 Wiki](https://hypixelskyblock.minecraft.wiki/w/RNG_Meters#RNG_Meter_Boosts) 将附魔 XP 加成计入进度。以下数值为估算，不预设游戏内取整方式。

1. 选择 **Metaphysical**，关闭 Derpy。在**加成设置 → 每次 Superpairs 经验**中将 Guardian 等级和**配对额外基础经验**设为 0，确认**其他技能经验加成**默认为 0%。将 Pity 设为 0，**Enchanting Wisdom** 设为 20。概览的**新增 RNG XP** 和收益明细的**本次新增 RNG Meter XP** 都应显示 +480。将 Pity 调到 10 级，两处都应显示 +528。
2. 保持 Pity 10 级、Guardian 0 级。Wisdom 填 78，**配对额外基础经验**填 612,000，排除前置小游戏与固定奖励。**其他技能经验加成**为 0% 时，两处都应显示 +1,981.5。临时活动提供 30% 加成时手动填 30，核对两处均为 +2,575.94。活动结束后改回 0，确认恢复到 +1,981.5。
3. 将 Guardian 等级调到 100，Wisdom 输入值减到 48。进度 XP 应保持 +1,981.5。开启 Mythic Guardian 后，Lucky Seven 应提高 Ultra-Rare 书籍的出现概率。启用 Derpy 后，进度 XP 应增加，适用的销售税应变为 4 倍。检查后恢复默认设置。

### Experiments 与 Ananke Feather 检查

1. 使用内置行情和默认加成，选择 **Metaphysical**，锁定 **First Strike V**，选择**本次收益**。确认**高级策略设置**中的**奖励概率**没有羽毛数量输入框。加载旧配置后，原先填写的数量不应影响 XP 或成本。
2. 输入 199,999 XP，确认显示「不用 Ananke」。选中进度条后按一次右方向键，来到 [200,000 XP](docs/qa/ananke.webp)。当前策略卡、进度读数和**全部区间**的对应行都应标有「Ananke × 2」。预计实验前增加 300,000 XP，刷新后金线和已存 XP 仍为 200,000。
3. 在[收益明细](docs/qa/ananke-profit.webp)核对羽毛单价为 32,900,000 金币，两根共扣 65,800,000 金币，只扣一次。将买入价改为 1B 后应显示「不用 Ananke」，收益随之变化。清空手动报价后检查用量和收益是否恢复。
4. 点 350,000 XP 的策略卡，确认显示「Ananke × 1」。选中进度条后按 End 到 500,000 XP，确认显示「不用 Ananke」。保底目标仍须配对，未配对成功时保留羽毛增加的 XP，最后只加一次本局 XP。
5. 切到 **Grand**，选择**自动**和**本次收益**，输入 0 XP，将 Ananke Feather 买入价改为 1M。其他价格和加成保持默认，确认建议使用「Ananke × 1」并选择 **Protection VI**。进度条仍应显示 0 XP。检查后清空手动报价。
6. 自动模式下，核对图表的 100% 刻度是否由每 XP 保底净价值最高的物品决定。到达 100% 时仍应比较全部可选物品，包括 XP 门槛更高的物品。锁定后检查羽毛用量是否只比较到补满该物品所需的最少根数。

## Repeatable checks

```sh
npm ci
npm run verify
npm run check:guide
npm run check:corpses
npm run check:chests
npx playwright install chromium
npm run test:ui
```

- The browser suite tests five direct URLs at nine widths from 320 to 1920 CSS pixels. It checks equal activity tab widths, settings tabs and keyboard navigation, Crystal selection, panel placement, horizontal overflow, marker positions above the tracks, shared slider alignment, ranking expansion, connector clearance, zoom, per-encounter averages, costs, Sapphire migration, languages, per-profile strategy and XP, preset undo, target changes, overfilled meters, automatic Ananke advice and inline prices.
- [Earnings tests](tests/earnings.test.ts) reconcile the profit panel, key choices, XP resets, one-off expenses, missing prices and mineshaft branches. [Profile tests](tests/profiles.test.ts) cover legacy settings, separate floors, tiers and stakes.
- Controlled Hypixel responses cover all four trade combinations, interrupted auction scans, cancellation, missing costs and manual repair. A cached visit updates each enabled feed once. Advancing 90 minutes, switching activities, returning to the tab and reconnecting trigger no further requests.
- The [rendering checks](tests/pixels.mjs) sample English and Chinese headings at 1× and 2× and verify body fonts, asset dimensions and transparency.
- The guide check compares unfiltered strategy intervals with full rankings across 52 profiles. The [Frozen Corpses check](scripts/check-corpses.ts) holds future XP values fixed and enumerates 1,491,088 choices at 8,367 XP positions across 41 profiles. Both checks use the bundled snapshot. See the [model notes](README.md#model) for sampling limits and uncertain rates.
- The chest check compares 2,828 rows across 152 Wiki columns. It separately reports 48 residual Undead Essence quantities that disagree with the published quality budget. The model conserves that budget.
