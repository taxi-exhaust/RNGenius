# RNGenius interface checks

These are Chromium screenshots of the production build served at the GitHub Pages project path. External requests were disabled so the captures share a reproducible snapshot. **Saved prices** identifies that snapshot. Current market prices and personal settings will change the recommendations.

## Frozen Corpses

![One shared strategy for Lapis, Umber, Tungsten and Vanguard, with the type selector above the encounter and separate settings on the right](docs/qa/desktop.webp)

The 1536 × 960 example uses **Buy → Order**, **Sell → Instant**, Pity 3 and 1,125,000 stored XP. The automatic target is Shattered Locket. Its meter is 45% full. The chart covers exactly 2,500,000 XP, with one marker and one plan for the four types.

- Through 2,475,765 XP, open Lapis and save XP.
- Starting at 2,475,766 XP, open Lapis and Tungsten. Extra progress can justify paying for a key even when the immediate cash estimate is negative.
- At 100%, claim Shattered Locket from Vanguard. Lapis can still earn coins without spending this target.

| View                                                    | What to check                                                                                                                                                                           |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Chinese phone view at 390 × 1016](docs/qa/mobile.webp) | Both trade modes are Instant. The 100% marker is at the right edge. All four intervals remain readable, including the short return to Lapis alone. Item and perk names stay in English. |
| [All ranges](docs/qa/guide.webp)                        | At 2,486,200 XP the list highlights a single interval, with the opening decisions for all four types together.                                                                          |
| [Plan a mineshaft](docs/qa/mineshaft.webp)              | One Lapis, one Umber and one Tungsten are available at 2,499,500 XP. The first opening can finish the meter.                                                                            |
| [Target ranking and market](docs/qa/market.webp)        | Scrolling reveals requirements, odds, gains, costs and sale quotes in the same table. Buy and Sell remain independent.                                                                  |

## Other activities

| Screenshot                              | Example                                                                                                                             |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| [Crystal Nucleus](docs/qa/nucleus.webp) | Mint, Chinese controls, 621,217 XP.                                                                                                 |
| [Catacombs](docs/qa/catacombs.webp)     | Violet, F7, score 300, 265,375 XP at 1366 × 768.                                                                                    |
| [Slayer](docs/qa/slayer.webp)           | Coral, Revenant Horror, 157,000 XP. The automatic plan temporarily selects Warden Heart before claiming Scythe Blade at 250,000 XP. |
| [Experiments](docs/qa/experiments.webp) | Gold, Superpairs, 333,333 XP.                                                                                                       |

Each activity has an equal-width navigation tab and a separate type selector. At widths of 1024 CSS pixels and above, the strategy and modifier panels share a scrollable right column. Smaller screens open them from two separate controls. The RNG Meter occupies its own row. Icons, labels, numeric XP and text actions keep each recommendation readable independently of color. The timeline supports keyboard, pointer and touch previews. Previewing a range leaves stored XP intact.

The [die](public/art/die.svg) is an SVG on a pixel grid. The stepped frames use CSS. The [asset manifest](public/art/sources.txt) links the in-game locations, character renders and icons. See the [artwork script](scripts/artwork.mjs) and [font script](scripts/pixel-fonts.py) for the bitmap sizes, grid alignment and font sources. Check captures at their native resolution. Browser zoom or fractional display scaling can resample pixels.

## Repeatable checks

```sh
npm ci
npm run verify
npm run check:guide
npm run check:chests
npx playwright install chromium
npm run test:ui
```

- The browser suite tests the five direct URLs at nine widths from 320 to 1920 CSS pixels. It checks tab dimensions, rail placement, horizontal overflow, keyboard and pointer previews, zoom, language, per-profile XP, preset undo, target changes, overfilled meters and manual prices.
- Controlled Hypixel responses cover all four trade combinations, interrupted auction scans, cancellation, missing costs and manual repair. A cached visit updates each enabled feed once. Advancing 90 minutes, switching activities, returning to the tab and reconnecting trigger no further requests.
- The [pixel checks](tests/pixels.mjs) sample English and Chinese labels at 1× and 2× and check foreground asset transparency for intermediate alpha values.
- The guide check compares chart intervals with full rankings across 46 profiles (346,035 decisions), including switches and guarantee boundaries. See the [model notes](README.md#model) for sampling limits and uncertain rates.
- The chest check compares 2,828 rows across 152 Wiki columns. It separately reports 48 residual Undead Essence quantities that disagree with the published quality budget. The model conserves that budget.
