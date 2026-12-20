# RNGenius interface checks

All images here are Chromium captures of the production build at the GitHub Pages project path. They use the bundled price snapshot with external requests disabled. The **Saved Prices** badge is intentional. Numbers illustrate the recorded settings and will change with market data.

## Frozen Corpses

![Desktop Frozen Corpses with the XP chart and settings visible](docs/qa/desktop.webp)

The 1536 × 960 capture shows **Buy → Order**, **Sell → Instant**, 625,000 stored XP, Pity 3 and Vanguard. Shattered Locket is at 25% of its requirement. Four aligned bars show the decision at each XP for each corpse. An opening may have negative immediate cash and still help the long-term plan. Select a body to see the key ceiling and the change in future XP value.

| View | What to check |
| --- | --- |
| [Chinese phone view at 390 × 844](docs/qa/mobile.webp) | The interface is Chinese. All game names stay in English. Vanguard reaches 100% and the gold cursor is halfway along the shared five-million-XP scale. |
| [All ranges](docs/qa/guide.webp) | The list includes both skipped and opened bodies. It marks the band containing stored XP. |
| [Plan a mineshaft](docs/qa/mineshaft.webp) | Three available corpses are evaluated starting from 2,499,500 XP. The first opening can unlock the full meter. |
| [Target ranking and market](docs/qa/market.webp) | Scrolling reveals ranking, probabilities, buy costs and net sale values together. The same trade controls and settings remain available. |

## Other activities

| Screenshot | Example |
| --- | --- |
| [Crystal Nucleus](docs/qa/nucleus.webp) | Chinese interface, order purchases and instant sales. Three intervals for Divan’s Alloy are visible at 0 XP. |
| [Catacombs](docs/qa/catacombs.webp) | F7, score 300, 76,000 XP. The notice links to drops without prices. |
| [Slayer](docs/qa/slayer.webp) | Revenant Horror at 157,000 XP. The enlarged first cycle shows the transition from Scythe Blade to Warden Heart and back. |
| [Experiments](docs/qa/experiments.webp) | Superpairs, Metaphysical, 333,333 XP. The marker is in a save interval. |

The five tabs share equal grid columns. At 1024 CSS pixels and above, the settings rail is visible and independently scrollable. At smaller widths the sliders button opens the same settings. The chart and ranking table fill the main column. Narrow screens use stacked prices under each item. Very short screens allow vertical scrolling so the controls keep their size.

The [die](public/art/die.svg) and [nine-slice frame](src/styles/frame.svg) use SVG paths. The [asset manifest](public/art/sources.txt) links the game screenshots, character renders and item icons. The [artwork script](scripts/artwork.mjs) records how the WebP files and icon atlas are built.

## Repeatable checks

```sh
npm ci
npm run verify
npm run check:guide
npm run check:chests
npx playwright install chromium
npm run test:ui
```

- The browser suite tests the five direct URLs at widths of 320, 390, 540, 768, 820, 1024, 1366, 1536 and 1920 CSS pixels. It checks tab dimensions, rail placement, horizontal overflow, keyboard and pointer previews, zoom, language, per-profile XP, preset undo and manual prices.
- Controlled Hypixel responses exercise all four independent trading combinations, incomplete auction scans, cancellation, missing key prices and manual repair. A legacy shared mode initializes both new controls on upgrade.
- The guide check compares chart intervals to full item rankings for 38 profiles. It probes the full scale, early XP, interval ends and midpoints. The release run checked 357,287 decisions. Agreement verifies the chart against the model. Consult the [model notes](README.md#model) for uncertain rates, grid resolution and market limitations.
- The chest check compares 2,828 rows across 152 Wiki columns. It separately reports 48 residual Undead Essence quantities that disagree with the published quality budget. The model conserves that budget.
