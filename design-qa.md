# RNGenius interface checks

These screenshots show the production build in Chromium under the GitHub Pages project path. Disabling external requests keeps the market snapshot the same across examples. **Saved prices** identifies that snapshot. Current prices and personal settings can change the recommendations.

## Frozen Corpses

![Four opening tracks with a shared target, a strategy-specific profit estimate, and a separate settings column](docs/qa/desktop.webp)

The 1536 × 960 example uses **Buy → Order**, **Sell → Instant**, Pity 3 and 1,125,000 stored XP. The automatic target is Shattered Locket. Its meter is 45% full. Each track represents a different corpse type, and all four share one target and the same 2,500,000 XP scale.

- Through 2,475,765 XP, open Lapis and save XP.
- Starting at 2,475,766 XP (99.03%), open Lapis and Tungsten. Extra progress can justify paying for a key even when the immediate cash estimate is negative.
- At 100%, claim Shattered Locket from Vanguard. Lapis can still earn coins without spending this target.

Each card labels the XP and percentage where a strategy starts. The connector ends at that position, even when a group of cards has to spread out. Crowded labels alternate between rows above the tracks. Each vertical connector has a clear path past the other cards. Each band has its own caption underneath. The gold slider sets the current XP for all four tracks. Reload the page to check that the choice persists. Choose a card or drag across any track to preview an interval with the white marker. The estimate changes while your stored XP stays intact.

| View                                                    | What to check                                                                                                                                                                                |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Chinese phone view at 390 × 1192](docs/qa/mobile.webp) | Both trade modes are Instant. All four cards sit above the tracks, below the target and progress bar. The 100% marker carries a claim label on the Vanguard row. Game names stay in English. |
| [Chinese strategy settings](docs/qa/settings.webp)      | The profile is Frozen Corpses. The open dropdown shows Onyx selected out of five Crystals. Plan for 32 counts the current encounter and the next 31.                                         |
| [Seven switching points](docs/qa/dense.webp)            | Seven decisions at 1078 × 785, with a balance above 100%, Pity 10 and 400,000 additional cost. Each card points to its XP even at the far right.                                             |
| [Average per encounter](docs/qa/overview.webp)          | At 2,486,200 XP the average is 859.72 new XP. The cash estimate is −46.3k. Including XP brings the estimate to +237k per encounter. Skips count as zero.                                     |
| [Tungsten breakdown in Chinese](docs/qa/profit.webp)    | For this example the key creates an immediate loss of about 653k coins. The extra 2,500 XP improves later earnings by an estimated 824k. The displayed profit is +172k.                      |
| [All ranges](docs/qa/guide.webp)                        | At 2,486,200 XP the list highlights a single interval, with the opening decisions for all four types together. Each range gives XP and percentages.                                          |
| [Plan a mineshaft](docs/qa/mineshaft.webp)              | One Lapis, one Umber and one Tungsten are available at 2,499,500 XP. The first opening can finish the meter. Each step separates coins from XP value.                                        |
| [Target ranking and market](docs/qa/market.webp)        | The Shattered Locket row shows a custom 560M net sale value. The buy quote remains automatic. Enter or Tab applies a number, Esc cancels and clearing the cell restores the feed.            |

**All on** and **All off** in Frozen Corpses include all five entries in **Crystals you hold**. **Undo** restores the original selections. Crystal Nucleus has separate Ruby and Jasper selections and a Sapphire source menu with automatic or manual cost selection. Profiles using the previous free option switch to the cheapest method.

## Other activities

| Screenshot                              | Example                                                                                                                                                          |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Crystal Nucleus](docs/qa/nucleus.webp) | Mint, 621,217 XP and Chinese controls. The Sapphire Crystal source menu shows the selected materials and their cost.                                             |
| [Catacombs](docs/qa/catacombs.webp)     | Gold, M3, score 300 at 1366 × 768. At 1 XP, select Recombobulator 3000 now. First Master Star remains the 100% goal. The 0 and 1 XP cards occupy different rows. |
| [Slayer](docs/qa/slayer.webp)           | Coral, Revenant Horror, 157,000 XP. The automatic plan temporarily selects Warden Heart before claiming Scythe Blade at 250,000 XP.                              |
| [Experiments](docs/qa/experiments.webp) | Violet, Metaphysical Superpairs, 333,333 XP. The left panel lists the stakes and daily reset costs.                                                              |

The five equal tabs share the desktop title bar with the site name, help, prices and language controls. Hover over the question mark, focus it or tap it to see the site introduction. The Buy and Sell rows use matching controls with independent selections. At 1024 CSS pixels and above, strategy and modifiers share a scrollable right column. Smaller screens open them from two buttons. The floor, boss and Superpairs choices stack above their earnings panel on phones. In a two-column layout those choices use about 35% of the top row. The scene and profit panel share the rest. The active selection, chance, new XP, net coins and profit including XP appear in a column on the right of the scene. The RNG Meter panel starts with the target and XP progress bar, followed by strategy cards and the tracks. Icons and text distinguish actions independently of color.

The [die](public/art/die.svg) uses an SVG pixel grid and the stepped frames use CSS. The [asset manifest](public/art/sources.txt) links the in-game locations, character renders and icons. The [artwork script](scripts/artwork.mjs) retains smooth edges in the renders. Headings and prominent values use [grid-aligned type](scripts/pixel-fonts.py). Controls, prices and supporting text use Inter and system fonts. Check the display text at native resolution because fractional scaling can resample pixel fonts.

## Checking item odds

- [M4 at 43,950 Dungeon Score](docs/qa/mask.webp) has 22 active targets. With the bundled prices and default quality, Spirit Mask shows a 0.526% natural chance and 1.05% for the targeted roll. Its 100% threshold is 87,900. Open [M4](https://taxi-exhaust.github.io/RNGenius/catacombs/?floor=M4) and choose **Spirit Mask** to try it with current quotes.
- [Obsidian Chest in Chinese](docs/qa/chest.webp) shows the first roll before and after selection. Changing the sale value can change the purchase decision. It leaves the raw chest odds unchanged.
- [Suspicious Scrap on a phone](docs/qa/ordinary.webp) has no meter threshold. Its 36.59% chance across random encounters is a weighted average. Opening Lapis yields a 12.70% chance, Umber and Tungsten each yield 60.48%, and Vanguard yields 36.65%.
- The [probability tests](tests/drops.test.ts) check all 76 chests, every supported Slayer tier and all six stakes. Wither Shard is an ordinary F7 reward. The unverified M6 Giant Killer VII simulation has no effect on automatic recommendations.

## Reading the estimate

1. **Select now** and **Claim now** indicate the current action. The adjacent percentage is the current hit chance. With no selection, the label shows the goal to save for. The meter always uses the goal’s full XP requirement.
2. **Long term** shows the net coins for this attempt with the target bonus indented underneath. That bonus is already included. The total adds the estimated effect of earning or spending XP. Select **Next action** to see base net plus the target bonus with no continuation value.
3. Changing the activity, floor, boss tier or Superpairs stakes restores the saved strategy and cost inputs for that profile. **Guide** describes the scope and the selected number of attempts. Boss tiers and Superpairs stakes with a common meter keep their shared XP. Manual quotes, fees and language apply across activities.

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

- The browser suite tests five direct URLs at nine widths from 320 to 1920 CSS pixels. It checks tab dimensions, rail placement, horizontal overflow, marker positions above the tracks, connector clearance, zoom, per-encounter averages, costs, Sapphire migration, languages, per-profile strategy and XP, preset undo, target changes, overfilled meters and inline prices.
- [Earnings tests](tests/earnings.test.ts) reconcile the profit panel, key choices, XP resets, one-off expenses, missing prices and mineshaft branches. [Profile tests](tests/profiles.test.ts) cover legacy settings, separate floors, tiers and stakes.
- Controlled Hypixel responses cover all four trade combinations, interrupted auction scans, cancellation, missing costs and manual repair. A cached visit updates each enabled feed once. Advancing 90 minutes, switching activities, returning to the tab and reconnecting trigger no further requests.
- The [rendering checks](tests/pixels.mjs) sample English and Chinese headings at 1× and 2× and verify body fonts, asset dimensions and transparency.
- The guide check compares chart intervals with full rankings across 46 profiles (346,035 decisions). The [Frozen Corpses check](scripts/check-corpses.ts) holds future XP values fixed and enumerates 1,491,088 choices at 8,367 XP positions across 41 profiles. Both checks use the bundled snapshot. See the [model notes](README.md#model) for sampling limits and uncertain rates.
- The chest check compares 2,828 rows across 152 Wiki columns. It separately reports 48 residual Undead Essence quantities that disagree with the published quality budget. The model conserves that budget.
