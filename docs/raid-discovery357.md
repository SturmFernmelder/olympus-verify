# Finding and reading a raid in Olympus Forever

13 December 2026 · Local Build .357 candidate · Based on .356 at `c1e3eb1c`

**The main improvement is knowing which raid needs you and whether you have a seat.** The planner separates a member's answer, the raid's role targets and the officer's decision. Raid-Helper still makes it easier to scan a whole week by title. The Olympus grid shows counts and the adjacent agenda shows full names.

## Website comparison

| Task | Raid-Helper | Olympus .356 | Olympus .357 candidate |
| --- | --- | --- | --- |
| Find the next raid | The [Forever calendar](https://raid-helper.xyz/calendar/1578862258392408185) puts color, titles and times on days. Tiles truncate long names. | The [planner](https://olympus.roachcouncil.com/#/community/raid-planner) showed older and cancelled cards first. At 1,270 × 1,215 in Edge the December 18 title was about 3,278 CSS pixels down the document. | Active events come first. A side-by-side calendar and agenda fit desktop widths. Phones start with a compact calendar and filter summary. History and cancelled dates remain available. |
| Find a group | The event view supports classes. The calendar inspected had no visible text search. | Four broad agenda choices. The previous external link reached the development site and failed in this session. | Search the loaded month by name, organizer, local date, time, group or size. Combine filters and sorting. The transition link uses the official calendar when enabled. |
| Decide whether to sign up | [Barrows Deep](https://raid-helper.xyz/event/1580752989419864275) distinguishes Bench from Tentative. Officers confirm places in the original thread. | A paragraph combined Yes replies with decisions and capacity. | The signup bar measures Yes replies. Only an accepted Yes at the current start counts as confirmed. Earlier replies, accepted tentatives and the officer waitlist have separate labels. A full group can still be missing a healer. |
| Review a roster | The event shows class and response groups. | The primary filter was officer decision. | Search loaded member and character names with accent folding. Combine reply, role, decision and sort. A warning identifies an incomplete page set. Filtering preserves unsaved officer selections. |
| Find an operation | The [command directory](https://raid-helper.dev/documentation/commands/) has categories and a search box. | Organizers browsed long button groups. | Search permitted tools by name, category or task. Try bench, logs, calendar or DKP. Completing a suggestion narrows the list. Opening a tool requires a separate action. |

The scroll position describes one signed-in session with a specific set of raids. The local regression checks assert that the next active card comes before earlier and cancelled dates on both screen widths.

## Discord command and output comparison

See the [command inventory](raid-helper-command-matrix.md) for the wider catalog, its observation dates and the differences in access.

| Task | Raid-Helper surface | Olympus interaction and result |
| --- | --- | --- |
| Find a date | Event overview and signup card | Choose the optional `find` field on `/raid hub`. Try `Fri Hyjal`, `B1`, `Dec 19` or `10-man`. Suggestions include Central time and size. Submitted text also opens dated choices. Selecting a date leaves the RSVP unchanged. |
| Compare dates | Server overview and event cards | `/raid list` and the hub show start times, signup space, confirmed seats and private answer status. The list states which raid the buttons affect. |
| Check a seat | Original event lists by player choice | `/raid roster` groups each page by confirmation, accepted tentative, officer waitlist, pending decision, decline, earlier start and absence. The header counts across pages. A Bench request by itself establishes neither a waitlist position nor a seat. |
| Read a signup post | Public event embed and schedule | Newly reviewed live cards label current requests, confirmed roles, officer waitlist and cutoff. Private answers stay private. Previously approved cards, the original forum starter and weekly publication payloads retain their format. |
| Check a role | Class categories on the event | Discord search matches a planned role target. The website calculates a shortfall against confirmed roles. Combine this with **Open signups** to look for space. A role target alone gives no guarantee of a seat. |

Discord returns up to 25 choices. Search ranks a 500-date window with additional exact-ID and literal-title lookup. Private charter dates and preparation notes stay out of results. Discord renders timestamps in the viewer's zone. Plain picker labels use Central time. Website dates use the browser's zone. Website search terms stay local to the loaded view.

## Evidence and limits

- The live comparison used the signed-in planner, Raid-Helper calendar, event view and command directory. The December 13 shared log records the .356 private hub and original Discord thread reviews. This comparison sent no new command or post.
- TypeScript and bounded qualification passed, including 382 baseline local Workerd/D1 checks. The separate raid planner runtime group passed 894 checks. These fixtures simulate provider responses.
- Chromium passed 256 checks at 1,440 px and the same 256 at 390 px. Fixtures use the planner, event and signup renderers with synthetic data. Cases cover date and size collisions, ordering, keyboard navigation, mobile controls, role shortages, stale reads, officer access and draft retention.
- After release, check live Discord wrapping, picker behavior and mobile tap targets. A genuine organizer and second participant still need to test the same event. The comparison covers common flows. It does not establish every vendor command or a universal design preference.
- Preserve the December 13 handoff. The two original recurring templates were paused and Olympus was scheduled. Leave the December 18 and 19 transfers and original threads intact. Keep the December 20, December 27 and January 3 publication checks separate from this visual review.
