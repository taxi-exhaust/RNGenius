# RNGenius instructions for coding agents

Applies to this repository. Read [the model reference](docs/ai/model.md) before changing calculations, prices or game data. Use [CONTRIBUTING.md](CONTRIBUTING.md) for setup, maintenance and release commands. Confirm assumptions against the relevant implementation and tests.

## Find the right layer

- [src/main.tsx](src/main.tsx) owns navigation, responsive layout, profile changes and dialogs. [src/ui](src/ui) renders recommendations, the timeline, prices and details. Keep calculation rules in [src/domain](src/domain) and quote handling in [src/market](src/market).
- [useCalculator.ts](src/ui/useCalculator.ts) submits a configuration and market snapshot to [worker.ts](src/domain/worker.ts). Both the worker and the main-thread fallback call [engine.run](src/domain/engine.ts). Keep its result structured-cloneable. Strip functions from new fields before posting a result. Preserve generation IDs and profile checks so stale jobs cannot replace a newer result.
- [calculate.ts](src/domain/calculate.ts) builds encounters and caches the latest dungeon distribution and strategy. If you add an input, check both cache keys. Invalidate affected calculations when the input changes. Retain reuse across cursor moves within the compiled range. Compute a known shaft only when requested.
- [strategy.ts](src/domain/strategy.ts) supplies the policy, exact-balance decision and sampled guide. Follow [model rules and regression cases](docs/ai/model.md#xp-and-returns) for XP, purchases and continuation values. [earnings.ts](src/domain/earnings.ts) reconciles the displayed totals. [intervals.ts](src/domain/intervals.ts) simplifies only the visible chart.
- [data.ts](src/domain/data.ts) defines the shapes of the imported tables and route order. Keep the route list, [UI names](src/ui/language.ts), [paths](src/ui/paths.ts) and [static entries](scripts/routes.mjs) in sync. The Experiments slug is `experimentation`. Preserve the relative Vite base, root and `/RNGenius/` hosting, and `catacombs/?floor=M4`.

## Preserve behavior

1. **Decisions.** Render the current action from `plan.phase`. A full meter or a populated `plan.selected` can still mean wait. Keep ordinary drop odds, target hits and expected quantities distinct. Exercise XP immediately below, at and above each new threshold, plus a miss, overfill and a missing price. Use fixed inputs for numerical tests.
2. **Saved state.** Start in [settings.ts](src/domain/settings.ts) for defaults, allowed values, bounds and migrations. [profiles.ts](src/domain/profiles.ts) separates shared preferences from per-meter state and per-strategy settings. Test a new save and an older one. Retain valid zeroes, fractional XP and independent buy/sell choices. Check [boosts.ts](src/domain/boosts.ts) for preset, undo and reset behavior.
3. **Storage scopes.** `rngenius.v1.` keys hold settings and location. Language, overrides and fees are global. A floor or boss has its own meter. Tiers of one boss and stakes of Superpairs share their respective XP and stats, with separate target, horizon and cost settings. Use `rateKey` for difficulty-specific odds. Keep storage optional when reads or writes fail.
4. **Market.** Preserve one online entry refresh per enabled feed and explicit refreshes in [useMarket.ts](src/market/useMarket.ts). Keep complete per-feed data under `rngenius.quotes.v2.` and Vincent rotation under `rngenius.vincent.v1`. Retain the bundled fallback and working offline calculations after the assets load. Public feeds need no player credentials. Test incomplete scans, stale responses, missing prices and manual overrides.
5. **UI.** Use strict TypeScript and the existing React components. Pair strings with `t(en, zh)`, including accessible names and validation errors. Keep English game names and item IDs stable. Check desktop, tablet and phone layouts, keyboard and touch, dialog focus, and reduced motion. Reuse the controls and CSS conventions in [src/styles](src/styles). Follow [.prettierrc.json](.prettierrc.json) for changed files.

## Data sources

Trace data changes to a source in [credits](docs/credits.md). Update the importer or generator and review its outputs. Keep manual simulations separate from confirmed automatic targets. Preserve attribution when replacing assets. Keep `src/data/icons.json`, WebP files and their hashes together. Avoid refreshing live prices, art or Wiki data during unrelated work.

## Documentation

### Choose the page by audience

- [README](README.md) introduces the calculator. Keep the start screen near the top, linked to the live calculator, then show a short worked example. Retain the activity links, credits and feedback links.
- The [player guide](docs/guide.md) covers shared controls and how to read results. The [activity guides](docs/activities.md) answer a specific question for each mode. Link directly to the activity and show the setting that changes the decision. Link back to shared instructions instead of repeating them.
- Put setup and release steps in [CONTRIBUTING](CONTRIBUTING.md), reproducible UI checks in [QA](docs/qa.md) and attribution in [credits](docs/credits.md). Preserve original license notices.
- Keep agent workflow here and formulas, assumptions, limits and solver invariants in the [model reference](docs/ai/model.md). These two agent references use English.

### Maintain bilingual illustrated guides

1. **Pair the pages.** English is the default for human readers. Update the matching `.zh-CN.md` file in the same change. Put reciprocal language links at the top. Match examples, caveats and destinations, using localized UI labels and the original game item names.
2. **Show the decision.** For player instructions, use a short question, an annotated screenshot and a brief caption explaining what to do. Retain the inputs needed to reproduce the result and any irreversible consequence. Distinguish estimates and unconfirmed mechanics from guaranteed outcomes.
3. **Capture the current UI.** Use the same profile, exact XP, target, strategy, perks and prices in both languages. For built-in prices, load the local build in a fresh Playwright context with external feeds blocked. After changing inputs, wait for `#meter[aria-busy=false]` and `document.fonts.ready`. Check the displayed recommendation and thresholds against the stated snapshot or fixture. Recapture affected examples when the UI or model changes.
4. **Make images readable.** Crop to the relevant controls and result. Use mint for inputs and gold for results. Pair color with localized labels or numbers. Keep controls, units and values visible. Save matched WebP files under [docs/qa](docs/qa), for example `activity-slayer.webp` and `activity-slayer.zh-CN.webp`. Give each image useful alt text and link instructional images to the full-size file.

## Verify the affected paths

Use Node.js 24 and `npm ci` in a fresh checkout. See [package.json](package.json) for the actual scripts.

| Change                            | Checks                                                                                                                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Documentation                     | Preview both languages on mobile and desktop. Check language switches, links, anchors, images and expandable sections. Run `npx prettier --check "*.md" "docs/**/*.md"`.      |
| Code or data                      | Add or update focused tests in [tests](tests). Run `npm run verify` for unit tests, type checking and the static build.                                                       |
| Strategy                          | Run `npm run check:guide`. Include `npm run check:corpses` for corpse or shared policy changes. These check internal agreement on fixed prices.                               |
| UI, routes, market or persistence | Run `npm run test:ui` against a fresh build. The suite uses Playwright Chromium and local API fixtures. Set `CHROMIUM` for an existing executable.                            |
| Imported chest data               | Generate `.cache/wiki-odds.json` with the [importer](scripts/import_wiki.py) before `npm run check:chests`. Review the generated diff and any residual Essence discrepancies. |

Report what changed, which checks ran and any remaining uncertainty. Keep build output and local caches out of the source branch.
