# RNGenius design QA

Reviewed on 20 December 2026. Scope is the static production build, served both at the domain root and under the GitHub project prefix `/RNGenius/`. The user chose Product Design concept three and allowed practical changes to it.

## Visual evidence

[Selected concept](docs/qa/reference.webp) and [production render](docs/qa/desktop.webp) were compared together. Each source is 1536 × 1024 pixels. The desktop browser used 1536 × 1024 CSS pixels with device scale factor 1. The source raster was mapped 1:1, with no browser chrome, zoom or simulated bezel. Both pictures in the following comparison were scaled by the same factor.

![Concept on the left and browser render on the right](docs/qa/comparison.jpg)

The comparison state uses English, Frozen Corpses, Instant, 625,000 stored XP, Pity 3 and Vanguard, with dialogs closed. The selected item is at 25%. The production screenshot exercises the saved-price fallback using the shipped snapshot. Figures in the original artwork are illustrative. A [separate cloud Chrome capture](docs/qa/online.jpg) shows live prices and the default zero-progress state at 1165 × 949 full-page pixels. No credentials were used.

![RNG Meter crop at native pixel density for the source and build](docs/qa/meter.jpg)

The focused comparison uses the same 750 × 339 pixel rectangle in both images. It confirms the item, XP control and stepper are in the same relative positions, and that four of sixteen meter segments are full. The added corpse picker is intentional.

## Findings and retest history

| Priority | Observed issue and impact | Correction and retest |
| --- | --- | --- |
| P2, resolved | In the [first desktop pass](docs/qa/earlier.jpg), the narrow background floor made models appear suspended. Some controls sat low against the border. | Moved the mineshaft focal point down to 77%, tuned the lighting, art size and input padding. The right side of the earlier comparison shows the second pass. The [current full view](docs/qa/comparison.jpg) keeps all four models and both panels visible. |
| P1, resolved | Replacing a previously formatted XP value could move the selection and append digits, incorrectly making a guarantee appear ready. | Preserve selection on focus. The browser test replaces 625,000 with 2,500,000, verifies the exact saved value and changes the threshold to 3,000,000 to verify 83%. See the [full-meter state](docs/qa/mobile.webp). |
| P1, resolved | A style shared with the keyboard navigation link hid rows for skipped bodies. This could leave an empty policy section. | Isolated the skip-link style and added an assertion for normal flow. Compare the [broken policy](docs/qa/before-fixes.jpg) with the [retested guide](docs/qa/guide.webp). |
| P2, resolved | A ten-digit number was clipped at 320 CSS pixels, making stored XP ambiguous. | The XP field takes its own row for long values. Compare [before](docs/qa/before-fixes.jpg) with the [320 px retest](docs/qa/narrow.jpg). |
| P2, resolved | History navigation requested the favicon below an activity directory, producing a 404. | Resolve the icon from the project root. Retested all direct paths plus Back and Forward. No missing assets remained. |

Earlier screen comparisons used seeded API fixtures and a test clock. They demonstrate layout only. See [production with live API data](docs/qa/online.jpg) for the online state.

## Fidelity review

- **Typography.** Matched the square display forms with local Jersey 10, weight 400. Brand size is 57.76 px with 0.038 em spacing. The activity title is 62.4 px at 0.92 line height. The gold item title uses 55.68 px at 0.93. Nunito Sans Variable gives small labels, tabular figures and rankings stronger strokes, with weight 830 on ranking rows. Antialiasing and tight display spacing preserve legibility against shadows. PingFang SC, Microsoft YaHei and system sans-serif cover Simplified Chinese. Long ranking labels wrap to two lines with the full item detail available on activation.
- **Layout.** The 57 px toolbar, five tabs at y=74, 518 px arena at y=145 and 330 px panels at y=664 match the source hierarchy. Left and right cards use 1.04 and 1 fractional grid tracks with a 16.8 px gap. The stepped frames, short shadows, 8 px ranking radii and panel padding keep aligned rows. At phone widths four bodies become a 2 × 2 grid above stacked meter and ranking sections. All five activities remain accessible.
- **Palette.** The dark plum surface uses `#180b22` and `#1e0f29`, near-white text `#fcf4ff`, gold `#ffd36d`, profit `#91f5c2` and loss `#ff9298`. The screenshot fades behind the controls and meter. Labels, plus/minus signs and opening verbs reinforce color cues.
- **Images.** The die and stepped frame are raster assets created for this project. The Minecraft scene, individual bodies, drops, bosses and chest artwork are credited Wiki renders. Actual Vanguard armor and the in-game Shattered Locket differ from the mock props. Their silhouettes, transparency edges, slot scale and compression were reviewed at native density. UI controls use Tabler Icons. Source and license records are in [the art manifest](public/art/sources.txt).
- **Copy.** The five real activity names replace illustrative tabs. The toolbar indicates data freshness. The ranking distinguishes per-XP value at zero, expected cash gain and the gain after spending progress. [Chinese mobile](docs/qa/mobile.webp) was checked at 390 × 844 CSS pixels in Orders with 2,500,000 XP. The 390 × 1357 image includes content below the fold. [Mineshaft order](docs/qa/mineshaft.webp) and [policy ranges](docs/qa/guide.webp) use dedicated overlays so the initial view stays compact.

## Implementation checklist

- [x] Compare full desktop views, inspect the meter at native size, correct the first pass and rerender.
- [x] Run production browser checks on 320, 390, 540, 768, 820, 1024, 1150, 1366 and 1536 CSS pixel widths across the test suite. Open every subpage directly under the project prefix.
- [x] Exercise keyboard dismissal, nested dialogs, order modes, individual overrides, taxes, price search, language, Pity, full and partial XP, independent boss and floor profiles, modifiers, target filtering, mineshaft planning, dungeon rerolls and Superpairs resets or charges.
- [x] Test missing buy quotes, an incomplete auction page and scan cancellation against controlled responses. The clean Chromium run reported no unexpected HTTP, console or page errors.
- [x] Inspect the compiled site in shared Chrome. Bazaar, Auction House and Election each showed Updated. Checked Instant and Orders, the Vanguard switch, Mandarin labels and two mineshaft compositions. The shared profile logged browser-extension metadata warnings unrelated to the site. No application errors appeared.

## Open questions and follow-up polish

Product Design’s separate local relay check remains **blocked**. The requested development hostname `terminal.local:4173` returned “No approved upstream IPv4 address” in the shared browser, and `sites-preview` reported a relay readiness timeout. The production build was independently opened, captured and operated in cloud Chrome. The visual comparison and automated interaction checks above use the production distribution. A command-line Chromium environment without the external certificate chain was used for controlled responses and offline fallback tests only.

No open P0, P1 or P2 product findings. A remaining P3 check is native iOS Safari typography and the Chinese system font fallback on physical Android hardware.

final result: passed
