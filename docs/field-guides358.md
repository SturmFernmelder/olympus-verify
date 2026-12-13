# Olympus Forever field guides

Open [Field guides](https://olympus.roachcouncil.com/#/guides/field) from the existing Guides section. Choose a category and search by class, role, profession, instance, mechanic or task. Open a result to jump between sections, check preparation steps and follow the sources. Progress and search text stay in the page. They do not change course credit, a raid application or an RSVP.

The first edition contains 89 original guides. It covers the nine classes with separate Bear and Cat guidance, twelve professions, additional trade and preparation topics, 35 dungeon or wing entries, and the three opening raids. Existing University lessons, exams, planners and tools are still available. The seventeen-reference directory distinguishes sites that were readable from previews and links only.

## Updating the edition

- Use publisher information for release dates and hotfixes. Compare versioned Forever references before importing a mechanic from a different edition. Identify preparation advice separately from an observed or documented mechanic.
- Link primary material and current walkthroughs on the relevant page. Keep uncertain details visible. For the last three Barrow Deeps encounters, the unlock guide does not establish a complete set of fight mechanics.
- Add original summaries and actionable steps to the relevant static data module. Check title-derived addresses for collisions and keep existing addresses stable. Use HTTPS sources and existing local artwork.
- Run `node tests/field_guides358_browser.mjs` in `worker` with a local Chromium browser. It checks the catalog and the real router and guide layout with a synthetic signed-in member at desktop and narrow mobile widths. Live client play and changes to external pages require independent confirmation.

This is a curated reference for guild play. The library does not mirror third-party pages, proprietary source code or databases. It has no write access to team membership, event publication, seats or reminder subscriptions.
