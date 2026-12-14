# Olympus Forever field guides

## Current member experience from .363

The directory now lists only Olympus classes and specializations, races, professions, dungeons and raids. Search a topic, open the walkthrough, then search its chapters and tables. Exercises, practice tests and the November calculator snapshot remain available in context. A legacy link with a direct match opens the same volume. Broad links go back to the guide shelf. Publisher entries, their section links and the previous standalone field guide browser are no longer member navigation.

Generate with `node worker/scripts/guide-volumes363.mjs --write --audit`. Omit `--write` to check determinism. Review the scope of unassigned records and inspect the affected topic before publishing. The CI entry point `worker/tests/field_guides358_browser.mjs` checks all original walkthroughs and invokes the unified browser scenario on two viewports. Keep independent measurements of source depth separate from the number of inputs included.

## Earlier releases and editorial reference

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

## Olympus handbooks in Build .360

Every one of the 3,920 records in the guides collection opens an English Olympus handbook above its original reference. Search the chapter list for a topic, a name or an ID. Matching rows in large tables come into view even if they were initially on another page. Show all clears the search. Mark read lasts for the current visit to the guide. There are no new writes.

The link identifies a publisher record. Articles about the same game task and alternate language listings can share one Olympus explanation. Some guides supply alternatives to rankings, custom builds or unreleased content where the files cannot support the original claim. Review the scope note and game credits before applying a recommendation. Old encounters and seasonal quest chains need an in-game availability check. Numbers of words, rows, chapters and references are useful for finding gaps. None establish the completeness of a third-party article or a current in-game test.

### Refresh factual evidence

Use an authorized local Forever client and the repository versions of the course and talent files. In the following commands ADDONS means the Forever Interface/AddOns directory. The scripts parse static data and do not execute addon code. Keep player directories, receipts and SavedVariables out of the catalog.

- Run `python scripts/university/handbook-world360.py ADDONS/ForeverAtlas --check` to compare the shipped quest, item, service, travel, book and Legacy records with the installed Atlas. Omit the flag only for a reviewed refresh. The projection uses the 1.60.1.70959 world catalog and the installed QuestieDB and Quest Completist data. Shared items can have several possible sources. A listed map pin is one lead.
- Run `python scripts/university/handbook-classes360.py ADDONS` to regenerate the class data, then review the diff. This combines local trainer, GearQuest and DungeonJournal facts with the site's Talents Forever data and Olympus presets. The reader credits the adapted talent data under CC BY 4.0.
- Run `python tools/handbook-craft360.py ADDONS/ForeverAtlas` to regenerate ingredient and yield records. Preserve the included MIT notice and check the numeric RecipeLedger version, currently 1.60.1.71091.
- Review encounter facts and equipment in the instances modules against AtlasInstanceData, AtlasNomadIndex and DungeonJournal. Keep historical item associations separate from confirmed current sources. Match client versions before changing mechanics, locations or titles.
- Run `node worker/tests/handbook360.mjs` to build all entries in memory, validate chapters and table cells, and exercise representative routes. An optional output path records measurements and limitations. Use the browser suite above to test signed-in layout, recovery, paging, progress and keyboard operation. The module data and reader load only when opening a guide. Existing source links and course addresses remain intact.

## Comparing the field guides in Build .361

A publisher URL is a reading reference. Measure the decisions available to a player at the appropriate level, profession rank, faction and activity. Check what to do first, how to choose between options, the cost of each route, evidence for the result, and what to do if it fails. Compare linked sources by task. Never award a pass from size, a shared name, a headline match or an unverified variant.

- Run `python scripts/university/handbook-steps361.py ADDONS/ForeverAtlas --check` to reproduce numeric objectives and reward joins. The reader checks both ID and title. Battleground triggers have their own directions. Choice rewards stay separate from other rewards.
- Inspect the two talent paths separately. The initial Mobalytics rank totals, when visible, are inputs to an independent Olympus ordering. An alternate tab may not have loaded. The offline test simulates both rank sequences, checks prerequisites and budgets, and exercises battleground levels and craft hand-ins. Gear comparisons use explicit assumptions, including set thresholds and encounter-dependent effects. A measured raid ranking would require comparable logs.
- Check materials against the recipe ledger and distinguish output from casts. When a rank is uncertain, retain the estimate label. Keep historical content, unverified encounters and conflicting numbers qualified. Never use an old map pin as evidence of an active unlock.
- In the reader, search for an objective or recipe inside a long table. Confirm the matching row loads and the checklist still works after reset. Example bookmarks are 875ca583ac00 for battlegrounds, a5ab00850b2b for Blacksmithing and 6e657927d2c5 for a Rogue comparison.

Article checks use transient public data. Retain only factual game observations, coverage measurements and source links. Do not publish publisher article bodies, personal files or the review workspace. Automated topic and name comparisons are leads for editorial review. They cannot certify that every decision, warning or variant was covered.

## Selected builds and raid observations in .362

Treat the selected Talents tab separately from leveling and gear. Compare its selected ID to the linked selector and the numbers in each rank cell to the calculator, including branch budgets, caps, prerequisite talents and the earlier points required per row. Keep a warning when the visible panel is inconsistent. The route order is an independent Olympus suggestion. The Druid panel differs in a cap for an unused Balance talent.

The local Forever 1.60.1 sample contains 34 raid attempts on seven encounters. For each spell, use only the earliest successful cast by the named boss per pull. Measure from encounter start, include kills and unsuccessful pulls, and omit pulls lacking that spell. Show the sample count, median and range rounded to tenths of a second. Never treat a cast success as the moment a warning appears. Do not commit logs, player identifiers or group rosters.

In the reader, related links reference exact chapter titles. Check destination titles and IDs against live book objects after changes. Where a book links to itself, clear any search that hides the target and preserve reading progress.
