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

## Data and documentation

- Trace data changes to a source in [credits](docs/credits.md). Update the importer or generator and review its outputs. Keep manual simulations separate from confirmed automatic targets. Preserve attribution when replacing assets. Keep `src/data/icons.json`, WebP files and their hashes together. Avoid refreshing live prices, art or Wiki data during unrelated work.
- Human guides default to English. For every human Markdown page, update its matching `.zh-CN.md` page and add reciprocal links near the top. Keep the same examples, caveats, destinations and UI terms in both languages. Reserve [README.md](README.md) for player onboarding. Put shared controls in [guide.md](docs/guide.md), activity-specific choices in [activities.md](docs/activities.md), and reproducible interface checks in [qa.md](docs/qa.md).
- Keep agent workflow here and formulas, limits and solver invariants in [docs/ai/model.md](docs/ai/model.md). These agent references use English. Keep original license notices intact. Verify numerical examples against the stated snapshot or fixture. Distinguish assumptions from confirmed mechanics.

## Verify the affected paths

Use Node.js 24 and `npm ci` in a fresh checkout. See [package.json](package.json) for the actual scripts.

| Change                            | Checks                                                                                                                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Documentation                     | Preview both languages. Check links, anchors, images and switch destinations. Run `npx prettier --check "*.md" "docs/**/*.md"`.                                               |
| Code or data                      | Add or update focused tests in [tests](tests). Run `npm run verify` for unit tests, type checking and the static build.                                                       |
| Strategy                          | Run `npm run check:guide`. Include `npm run check:corpses` for corpse or shared policy changes. These check internal agreement on fixed prices.                               |
| UI, routes, market or persistence | Run `npm run test:ui` against a fresh build. The suite uses Playwright Chromium and local API fixtures. Set `CHROMIUM` for an existing executable.                            |
| Imported chest data               | Generate `.cache/wiki-odds.json` with the [importer](scripts/import_wiki.py) before `npm run check:chests`. Review the generated diff and any residual Essence discrepancies. |

Report what changed, which checks ran and any remaining uncertainty. Keep build output and local caches out of the source branch.
