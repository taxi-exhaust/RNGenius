# RNGenius interface checks

These screenshots show the production build in Chromium under the GitHub Pages project path. Disabling external requests keeps the market snapshot the same across examples. **Saved prices** identifies that snapshot. Current prices and personal settings can change the recommendations.

## Frozen Corpses

![Four opening tracks with a shared target, stacked XP and coin estimates, and a separate settings column](docs/qa/desktop.webp)

The 1536 × 960 example uses **Buy → Order**, **Sell → Instant**, Pity 3 and 1,125,000 stored XP. The automatic target is Shattered Locket. Its meter is 45% full. Each track represents a different corpse type, and all four share one target and the same 2,500,000 XP scale.

- Through 2,475,765 XP, open Lapis and save XP.
- Starting at 2,475,766 XP (99.03%), open Lapis and Tungsten. Extra progress can justify paying for a key even when the immediate cash estimate is negative.
- At 100%, claim Shattered Locket from Vanguard. Lapis can still earn coins without spending this target.

Each card labels the XP and percentage where a strategy starts. The connector ends at that position, even when a group of cards has to spread out. Crowded labels alternate between rows above the tracks. Each vertical connector has a clear path past the other cards. The gold marker shows stored progress. Choose a card or drag across any track to preview an interval with the white marker. The estimate changes while your stored XP stays intact.

| View                                                    | What to check                                                                                                                                                                                |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Chinese phone view at 390 × 1072](docs/qa/mobile.webp) | Both trade modes are Instant. All four cards sit above the tracks, below the target and progress bar. The 100% marker carries a claim label on the Vanguard row. Game names stay in English. |
| [Chinese strategy settings](docs/qa/settings.webp)      | Buy and sell modes, target, planning horizon, eligible types and five Crystal locks are available together.                                                                                  |
| [Seven switching points](docs/qa/dense.webp)            | Seven decisions at 1078 × 785, with a balance above 100%, Pity 10 and 400,000 additional cost. Each card points to its XP even at the far right.                                             |
| [Average per encounter](docs/qa/overview.webp)          | At 2,486,200 XP, opening Lapis and Tungsten earns 859.72 XP per encounter on average. Skipped types add zero XP and zero coins.                                                              |
| [Tungsten breakdown in Chinese](docs/qa/profit.webp)    | For this example the key creates an immediate loss of about 653k coins. The extra 2,500 XP improves later earnings by an estimated 824k.                                                     |
| [All ranges](docs/qa/guide.webp)                        | At 2,486,200 XP the list highlights a single interval, with the opening decisions for all four types together. Each range gives XP and percentages.                                          |
| [Plan a mineshaft](docs/qa/mineshaft.webp)              | One Lapis, one Umber and one Tungsten are available at 2,499,500 XP. The first opening can finish the meter.                                                                                 |
| [Target ranking and market](docs/qa/market.webp)        | The Shattered Locket row shows a custom 560M net sale value. The buy quote remains automatic. Enter or Tab applies a number, Esc cancels and clearing the cell restores the feed.            |

**All on** and **All off** in Frozen Corpses include the five Crystal locks in **Strategy settings**. **Undo** restores the original selections. Crystal Nucleus has separate Ruby and Jasper locks and three paid Sapphire options. Profiles using the previous free option switch to the cheapest method.

## Other activities

| Screenshot                              | Example                                                                                                                                            |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Crystal Nucleus](docs/qa/nucleus.webp) | Mint, Chinese controls, Sapphire Crystal options and 621,217 XP.                                                                                   |
| [Catacombs](docs/qa/catacombs.webp)     | Gold, M3, score 300, 5,235 XP at 1366 × 768. Choose F or M before selecting a floor. The 0 XP and 1 XP cards occupy different rows above the axis. |
| [Slayer](docs/qa/slayer.webp)           | Coral, Revenant Horror, 157,000 XP. The automatic plan temporarily selects Warden Heart before claiming Scythe Blade at 250,000 XP.                |
| [Experiments](docs/qa/experiments.webp) | Violet, Metaphysical Superpairs, 333,333 XP. The left panel lists the stakes and daily reset costs.                                                |

The five tabs have equal widths. At 1024 CSS pixels and above, strategy and modifiers share a scrollable right column. Smaller screens open them from two buttons. The floor, boss and Superpairs choices stack above their earnings panel on phones. XP and net earnings share one column to the right of the scene. The RNG Meter panel starts with the target and XP progress bar, followed by strategy cards and the tracks. Icons and text distinguish actions independently of color.

The [die](public/art/die.svg) uses an SVG pixel grid and the stepped frames use CSS. The [asset manifest](public/art/sources.txt) links the in-game locations, character renders and icons. The [artwork script](scripts/artwork.mjs) retains smooth edges in the renders. Headings and prominent values use [grid-aligned type](scripts/pixel-fonts.py). Controls, prices and supporting text use Inter and system fonts. Check the display text at native resolution because fractional scaling can resample pixel fonts.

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

- The browser suite tests five direct URLs at nine widths from 320 to 1920 CSS pixels. It checks tab dimensions, rail placement, horizontal overflow, marker positions above the tracks, connector clearance, zoom, per-encounter averages, costs, Sapphire migration, languages, per-profile XP, preset undo, target changes, overfilled meters and inline prices.
- Controlled Hypixel responses cover all four trade combinations, interrupted auction scans, cancellation, missing costs and manual repair. A cached visit updates each enabled feed once. Advancing 90 minutes, switching activities, returning to the tab and reconnecting trigger no further requests.
- The [rendering checks](tests/pixels.mjs) sample English and Chinese headings at 1× and 2× and verify body fonts, asset dimensions and transparency.
- The guide check compares chart intervals with full rankings across 46 profiles (346,035 decisions). The [Frozen Corpses check](scripts/check-corpses.ts) holds future XP values fixed and enumerates 1,491,088 choices at 8,367 XP positions across 41 profiles. Both checks use the bundled snapshot. See the [model notes](README.md#model) for sampling limits and uncertain rates.
- The chest check compares 2,828 rows across 152 Wiki columns. It separately reports 48 residual Undead Essence quantities that disagree with the published quality budget. The model conserves that budget.
