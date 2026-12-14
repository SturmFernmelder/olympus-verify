# Olympus Forever field guides

Open [Forever guides](https://olympus.roachcouncil.com/#/guides) for the courses, exams, preparation tools, 89 Olympus walkthroughs and the third-party reference catalog. Old bookmarks to the field index and its individual pages open the unified hub and matching readers. Each promotion, application, exam or RSVP remains independent of a guide checklist.

## December 13 library update in Build .359

Search by class, role, spec, item, patch, author or mechanic. Use the collection menu for articles, other languages or game records. Click Filter results to narrow the selection, then choose a sort order. Search and paging survive a trip to a guide within the same member page. No search text goes to the server. Existing exam progress uses the same local storage as before.

The primary directory has 28,831 entries across eleven sources. Its 3,920 guide records include different builds, editions and community listings. Entries preserve author, build, dates and testing conditions where recorded. Section links point to the original publisher. A listing alone cannot establish what an author tested. The 82,470 Warcraft DB sitemap entries form a separate collection with 287 overlapping source URLs. Its records are pointers, not independently verified guides. Do not count all collections as distinct articles.

All previous Olympus chapters and walkthroughs remain. New exercises use [local talent evidence](guide-specs359.md), [trade data](guide-trades359.md) and [expedition references](guide-expeditions359.md). The nine preparation guides also draw on Forever Atlas 1.36.1 KeyQuests.lua, ReadinessData.lua and AtlasQuestIndex.lua and Mastercraft 2.4.2 RecipeData.lua. Check the current client before relying on a particular requirement. Meeting points and practice exercises are proposals. Only Olympus channels set guild assignments or loot rules.

From the checkout root, run `python scripts/university/build-library.py <Forever-Guide-Library> --check` against the privately maintained metadata directory. Omit `--check` to regenerate after reviewing source and edition details. Run `node worker/tests/guide_library359.mjs <Forever-Guide-Library>` to check original and expanded guide sections and compare rendered record words to the six Markdown exports including the original access checks. Without the export path this checks packaged data and reader links only. Source article bodies, personal files and private access logs are excluded. The existing signed-in static route serves all assets.

## Updating the edition

- Use publisher information for release dates and hotfixes. Compare versioned Forever references before importing a mechanic from a different edition. Identify preparation advice separately from an observed or documented mechanic.
- Link primary material and current walkthroughs on the relevant page. Keep uncertain details visible. For the last three Barrow Deeps encounters, the unlock guide does not establish a complete set of fight mechanics.
- Add original summaries and actionable steps to the relevant static data module. Check title-derived addresses for collisions and keep existing addresses stable. Use HTTPS sources and existing local artwork.
- Run `node tests/field_guides358_browser.mjs` in `worker` with a local Chromium browser. It checks the catalog and the real router and guide layout with a synthetic signed-in member at desktop and narrow mobile widths. Live client play and changes to external pages require independent confirmation.

This is a curated reference for guild play. The library does not mirror third-party pages, proprietary source code or databases. It has no write access to team membership, event publication, seats or reminder subscriptions.
