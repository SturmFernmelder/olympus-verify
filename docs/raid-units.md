# Named raid units

Named units provide seven views of one forty-player raid charter. The charter keeps one canonical roster and its existing calendar. The labels describe the layout of that charter; they do not identify a charter as an official guild team.

## Roster layout

| Unit | Primary roster groups | Capacity | Parent |
|---|---|---:|---|
| Main | Groups 1–8 and primary members not yet assigned a group | 40 | Charter |
| A | Groups 1–4 | 20 | Main |
| B | Groups 5–8 | 20 | Main |
| A1 | Groups 1–2 | 10 | A |
| A2 | Groups 3–4 | 10 | A |
| B1 | Groups 5–6 | 10 | B |
| B2 | Groups 7–8 | 10 | B |

Each numbered group contains up to five primary members under the existing roster rules. A manager assigns a member to one numbered group; the larger and smaller unit views follow that assignment. An unassigned primary stays visible in Main. Reserves stay in the parent roster.

The unit layout is available only while the charter capacity is 40. Changing capacity away from 40 hides these views and refuses unit-plan writes. Stored plans remain dormant; returning to 40 restores the layout with current eligibility checked again. This structural condition grants no official-team status.

Only current, verified primary members appear in a unit roster. Existing verification holds continue to reserve the member's place in the parent roster.

## Leaders, contacts and plans

The charter leader and existing team officers manage the roster, contacts and calendar. Each unit can name a leader contact and a different backup contact from its current eligible primary members. These contact labels grant no software or Discord permissions.

Moving a contact out of the unit or removing their roster place clears the affected designation. Moving the person back later does not restore the old designation automatically.

A unit can store a regular schedule, an optional IANA time zone and preparation notes. Schedule text is limited to 240 characters and preparation to 500. A blank time zone uses the charter's time zone when preparing a new event. Leave unknown contacts and schedules blank until leadership confirms them.

Saving a plan does not create calendar events. To publish a run, open the unit calendar, review the invitation groups and capacity, and enter the actual title, date and time. The normal calendar controls handle signups, responses, attendance and the existing planner tools.

## Shared calendars

Main starts with a whole-team invitation, which includes accepted primary members and reserves. A smaller unit starts with its numbered groups selected and its 20- or 10-player capacity. The manager reviews these choices before submitting the event.

Unit calendars show the visible events that overlap the unit's groups, including whole-team raids. Event invitations still determine who may respond. Pagination comes from the shared parent calendar, so a page can contain no matching unit events while a later page has relevant events.

The charter route is `#/community/raid-teams/<team-id>`. Unit calendars use `#/community/raid-teams/<team-id>/calendar/unit/<key>`, where the key is `main`, `a`, `b`, `a1`, `a2`, `b1` or `b2`.

## Discord assignments

The website feature does not assign Discord roles. For the OLYMPUS PRIME server arrangement, a confirmed raider carries the Main Raid role, one 20-player role and one 10-player role. Staff should keep those membership labels aligned with the confirmed website group assignment.

## Privacy and concurrent changes

Unit contacts and plans require admitted access to the charter roster. They are stored in the bounded `raid-unit341:` settings namespace and excluded from common settings reads. Every write checks current manager authority, the charter revision and the unit revision.

An account copy includes the owner's charter plans and the member's own contact designations without including another person's contact identifiers. Registered account erasure removes owned charter plans and clears the departing subject's contact references before the associated charter and seat records are removed.

An uncertain save remains held for an identical retry or an exact current-record check. Reload current access when authority or membership has changed; do not turn an unknown result into an assumed success.

## Release qualification and rollback

The .341 implementation is under review in [PR #219](https://github.com/SturmFernmelder/olympus-verify/pull/219). This document describes the candidate behavior and does not establish that it is serving in production. Use the current PR checks and exact deployed-commit receipt to determine release status.

Follow [Permanent release qualification](release-qualification.md). The candidate adds actual Worker/D1 cases to the existing qualification path and unit scenarios to the awaited desktop/mobile browser harness. Source review alone is not a runtime pass.

Before deployment, Root must complete the reviewed-commit checks, fresh private production backup and local integrity/foreign-key/catalogue verification, the authorized exact-commit deployment, and the existing serving-version, public-route, cron and protected readbacks. The historical deployment checklist and the existing shared task log still require their normal append; a separate document does not waive those gates.

No schema migration is required. Once unit metadata has been stored, reverting to an older Worker that lacks the new cleanup and account-copy projections is not a qualified rollback. Retain compatible privacy handling or separately review the treatment of those records before reverting. A code rollback must not silently strand private metadata outside account erasure and export.
