# Contributing to RNGenius

English · [简体中文](CONTRIBUTING.zh-CN.md) · [Home](README.md) · [Interface checks](docs/qa.md) · [Sources and credits](docs/credits.md)

## Report a problem

[Open an issue](https://github.com/taxi-exhaust/RNGenius/issues) with what you expected, what happened and how to repeat it. For a surprising recommendation, include the activity, floor or difficulty, exact XP, target, objective, perks, trade modes and any manual prices. A screenshot of **Why this plan?** and the feed times in **Prices & fees** helps. A floor link alone leaves those settings out.

For a missing or incorrect drop, include the in-game name, XP requirement and a menu screenshot or source link. For a layout bug, include the browser, language and screen size. Crop out personal details.

## Run locally

Use Node.js 24 (or Node.js 22 starting with 22.12), npm and a modern browser. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. The app includes loot data and a price snapshot. No API key or data import is needed. Stop the dev server with Ctrl+C.

## Check a change

| Change                                  | What to run                                                                                                                                                    |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Documentation                           | Check both languages, switch links, section links and images in Markdown preview. Run `npx prettier --check "*.md" "docs/**/*.md"`.                            |
| Application or data                     | `npm run verify` runs the unit tests, TypeScript checks, production build and route generation. Use `npm test` or `npm run typecheck` for a quicker iteration. |
| Strategy or XP ranges                   | `npm run check:guide` compares the chart with full rankings. `npm run check:corpses` checks both targeting modes and the possible opening combinations.        |
| Interface, navigation or saved settings | Build first with `npm run verify`, then run the browser checks below. Use the [manual checklist](docs/qa.md) for the relevant screens.                         |

The browser suite serves `dist/` under `/RNGenius/` with controlled API responses. It starts its own server. Install Playwright’s Chromium once if needed.

```sh
npx playwright install chromium
npm run test:ui
```

With a compatible Chromium already installed, use `CHROMIUM=/path/to/chromium npm run test:ui` instead. For manual testing, run `npm run preview` after building.

## Prepare a contribution

- **Documentation** — Keep [quick start](README.md), [common controls](docs/guide.md), [activity examples](docs/activities.md), credits and interface checks in their respective guides. Update the matching `.zh-CN.md` page with each change. Each language switch goes to the same guide in the other language.
- **Interface** — Update every [locale catalog](src/i18n). Keep in-game names searchable. Check a narrow phone and a wide screen in each language.
- **Calculations** — Add a reproducible case under [tests](tests). State which prices, perks and XP you used. If a rule is uncertain, provide the evidence and explain how the assumption affects the result.
- **Pull request** — Target `main`. Summarize the change and checks you ran. Include before and after screenshots for visible changes. The [agent instructions](AGENTS.md) link to the implementation and model reference.

## Translate the interface

[English](src/i18n/en.ts) defines the message keys and parameters. Use the same keys in [Simplified Chinese](src/i18n/zh-CN.ts) and every other catalog. Components read `t.boosts.allOn` or call a message like `t.board.collapse({ shown, total })`. Keep whole sentences together so translators can reorder values.

To add a language, copy the Chinese catalog structure, rename its export and keep the `typeof en` annotation. Import it in the [language registry](src/i18n/index.ts) and add one entry to `locales`. Its key is the saved preference ID. Use a unique BCP 47 tag for the page directory and HTML language. Set `docsSuffix` to an empty string and `preview` to `start.webp` to reuse the English guides and image until translations are available.

Run `npm run verify` and the browser suite. Check the language menu, a direct link to the new directory, and a reload after switching languages.

## Update data or artwork

Only run these maintenance steps when updating the corresponding inputs. They can overwrite tracked files. The [importer](scripts/import_wiki.py) needs Python 3.10+, lxml and curl. It reuses cached files in `.cache/`. Move aside the specific outdated files before refreshing.

1. Run `python3 scripts/import_wiki.py` to rebuild item and loot tables. Check item IDs, Wiki aliases, target eligibility and pool weights in the diff.
2. Run `npm run check:chests` after the import. It reads `.cache/wiki-odds.json`, which is absent on a fresh checkout. Review any discrepancies in both quality columns.
3. For art changes, run `node scripts/artwork.mjs` after the import. Check the icon map, images and [credits manifest](public/art/sources.txt) together.
4. To update fallback prices, run `npm run snapshot` with curl available. This downloads all auction pages. Recheck price-dependent examples.
5. Run `npm run verify` and the relevant checks above. Review generated changes before committing.

To rebuild the English display font after `npm ci`, install `fonttools[woff]` in your Python environment and run `python3 scripts/pixel-fonts.py`. Chinese uses system fonts.

## Publish a release

`npm run build` generates the home page and five activity pages in English under `dist/` and in Simplified Chinese under `dist/zh-CN/`. It also creates `dist/.nojekyll` and `dist/sitemap.xml`.

Serve `dist/` over HTTP. Relative asset paths work at both `/` and `/RNGenius/`. Canonical URLs and [sitemap entries](https://taxi-exhaust.github.io/RNGenius/sitemap.xml) always point to the production site at `https://taxi-exhaust.github.io/RNGenius/`.

The project uses **Settings → Pages → Deploy from a branch → gh-pages → /(root)**. For a site release, a maintainer with push access runs `npm run verify`, checks the build and publishes with `npx gh-pages -d dist --dotfiles`. The social previews use `docs/qa/start.webp` and `docs/qa/start.zh-CN.webp`. Rebuild and publish after replacing those images. Other documentation changes need no Pages deployment.
