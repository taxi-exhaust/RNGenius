# Documentation guide for AI maintainers

[Agent instructions](../../AGENTS.md) · [Calculator model](model.md)

## Choose the page by audience

| Page                                                                        | What belongs here                                                                                                                                                                                                        |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [README](../../README.md)                                                   | Introduce the calculator. Keep the start screen near the top and link it to the live calculator. Follow it with a short worked example. Retain the activity links, credits and feedback links.                           |
| [Player guide](../guide.md)                                                 | Explain shared controls and how to read recommendations, XP ranges and prices.                                                                                                                                           |
| [Activity guides](../activities.md)                                         | Answer a specific player question for each mode. Link directly to the activity and show the setting that changes the decision. Link back to the player guide for shared steps.                                           |
| [Contributor guide](../../CONTRIBUTING.md) and [interface checks](../qa.md) | Put setup and release steps in the contributor guide. Keep reproducible UI checks and their expected results in the interface checklist.                                                                                 |
| [Credits](../credits.md)                                                    | Give each source a link and a short description of its contribution. Preserve license notices. Keep implementation details in the model reference. Other pages can link to the credits.                                  |
| [AGENTS.md](../../AGENTS.md) and [docs/ai](./)                              | Keep general workflow and pointers in AGENTS.md. Keep detailed documentation guidance here and formulas, assumptions, limits and solver invariants in the [model reference](model.md). Use English for agent references. |

## Maintain bilingual illustrated guides

English is the default for human readers. Update the matching `.zh-CN.md` page in the same change. Put reciprocal language links at the top. Match examples, caveats and destinations across languages. Use localized UI labels and the original game item names.

For player instructions, use a short question, an embedded annotated screenshot and a brief caption explaining what to do. Retain the inputs needed to reproduce the result and any irreversible consequence. Distinguish estimates and unconfirmed mechanics from guaranteed outcomes.

## Capture the current UI

1. Use the same profile, exact XP, target, strategy, perks and prices in both languages. For built-in prices, load the local build in a fresh Playwright context with external feeds blocked.
2. After changing inputs, wait for `#meter[aria-busy=false]` and `document.fonts.ready`. Check the displayed recommendation and thresholds against the stated snapshot or fixture. Recapture affected examples when the UI or model changes.
3. Crop to the relevant controls and result. Use mint for inputs and gold for results. Pair color with localized labels or numbers. Keep controls, units and values visible.
4. Save matched WebP files under [docs/qa](../qa), for example [activity-slayer.webp](../qa/activity-slayer.webp) and [activity-slayer.zh-CN.webp](../qa/activity-slayer.zh-CN.webp). Give each image useful alt text and link instructional images to the full-size file.

## Verify the change

- Preview affected human pages in both languages at phone and desktop widths. Check that each language switch opens the matching page.
- Check relative paths, section anchors, images, full-size links and expandable sections. Verify that captions and callouts match the visible controls and results.
- When moving a guide or renaming an activity heading, check the [calculator links](../../src/ui/paths.ts) and [browser tests](../../tests/browser.mjs) in both languages. The `experimentation` route links to `#experiments`.
- From the repository root, run `npx prettier --check "*.md" "docs/**/*.md"` and `git diff --check`.
