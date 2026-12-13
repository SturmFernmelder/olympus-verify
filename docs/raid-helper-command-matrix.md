# Raid-Helper replacement inventory

13 December 2026 · Olympus Forever · Through Build .356 · [Original .340 inventory at 57af1b9a](https://github.com/SturmFernmelder/olympus-verify/tree/57af1b9a8d93f8d16e7d333e9757ca7a60e09171)

**Preserve the December 13 handoff.** Both weekly Raid-Helper templates were paused before Olympus publication was scheduled. The December 18 and 19 original threads remain the source for the existing commitments. Check the [planner and command comparison](raid-discovery357.md) for the local .357 candidate. The counts and tables below preserve the .340 survey. For current behavior, apply the newer entries here first.

## Build .356 · 13 December 2026

[The 29 remaining actions and the organizer handoff](raid-operations356.md) list the 26 policy differences and three vendor-owned license actions individually. The 94 previous workflows remain available for pilots. Olympus now offers private room workspaces, scoped preparation roles, personal lists, opt-in notes, an access check and a reversible transition. A workspace does not relocate a Discord thread or send reports to the new room. No vendor license is changed. Keep the original schedules until the organizers complete acceptance and agree on the last date for each publisher.

## Build .355 · 13 December 2026

The [Forever workflow guide](raid-operations355.md) maps the last 21 partial actions to the shared planner and Discord controls. The 123-action inventory now has **94 workflows for pilot testing under the approved settings**, **26 policy restrictions** and **3 provider-specific actions**. This count describes what organizers can test. It does not measure exact vendor parity, successful use with real participants, or readiness to uninstall Raid-Helper.

## Build .354 · 12 December 2026

The same 123 actions include **73 workflows ready for a pilot**, **21 partial equivalents**, **26 restricted by Olympus policy** and **3 vendor actions**. The 40 newly testable paths are compared against the original work a raider or organizer needs to do. Neither a menu entry nor a fixture proves acceptance in a live group. The earlier tables remain a dated inventory.

Open a Forever raid on the calendar, then **Signup, roster and organizer tools → Raid operations**, or use **/raid hub** in Olympus Forever. See [creation and presentation](raid-creator354.md) and [responses, audits and client files](raid-roster354.md). Each member confirms their own imported signup. Leave the two existing publisher schedules enabled and keep the existing responses until organizers agree on the transition.

- **Review & transfer defaults** shows shared display, signup thread, reminder, absence and archive settings. An owner may transfer the nine display, thread and notification defaults in an Olympus version 1 JSON file. Review the exact changes before applying them. Reset all nine together or review individual alert and role resets under **Raid notification defaults**. The private Discord signup choices follow the selected date language. Organizer controls still use English.
- **My temporary role** requests or withdraws access for the selected raid when the creator chose private opt-in. Only an accepted Yes seat can opt in. The next seat check reconciles the role. Approving a role does not reserve a seat. A reaction-based event still uses its original signup post.
- **Calendar & API keys** can expose a private schedule, alarm calendar or limited guild times. Keep keys private. Use the offline snapshot under **Signed raid webhook** for client preparation. Delivery stays off.

### Remaining differences

The remaining 21 command comparisons cover advanced reset, set and show, two shared API key operations, multi-spec definitions, two general embed operations, full mirrors, recovery of deleted reactions, repeated channel reminders, voice-only draws, full localization, notification roles, notification settings, automatic removal of reactions, direct SoftRes writes, physical message sorting and three webhook administration actions. Some would expand current access, move data outside Olympus or contact other members. The approved scope keeps Forever destinations fixed, personal responses private, calendar keys read only, external delivery disabled and automated roles temporary.

Before discontinuing Raid-Helper, test one organizer-led raid with consenting participants, including an actual client import, roster decisions, a withdrawal and cleanup. Check existing RSVPs against Discord IDs and preserve individual confirmation. No member decision, real schedule cutover or change of the paid entitlement is part of this build.

## Changes in Build .350

The [organizer guide](raid-operations350.md) maps the shared tools to scheduling and closing a raid. The working inventory counts 33 equivalents ready for pilot, 61 partial, 26 restricted by Olympus policy and three provider-specific actions. It covers the same 123 actions. This is a workflow comparison. It does not certify that every command ran in production.

- `/custom import` and `/custom show` now cover interactive inspection, preview and confirmed import of an Olympus raid setup with the existing class, question and emoji validator. A Raid-Helper file still needs translation into the [Olympus format](raid-profiles349.md).
- `/export` has historical aggregate CSV plus date and filtered page reports for the original organizer. The [review](raid-review350.md) distinguishes old answers, walk-ins, absences, overlapping seats and undecided requests. It excludes private notes and account IDs. The server-wide attendance comparison remains partial.
- [Client exchange](raid-clients350.md) compares files and exports a UTC date. Connected accounts, vendor writes and automatic awarding from file contents stay out of scope. Do not treat an import preview as proof of identity, attendance or membership.

## Changes in Build .349

[Forever organizer guide](raid-operations349.md) covers reusable profiles, native Discord events, timed archival, series receipts and confirmed file exchange. The current comparison has 30 actions available for pilot testing, 64 partial equivalents, 26 restricted by Olympus policy and three vendor-specific actions. Availability for testing does not certify live parity. Reusable profiles move creation setups into pilot scope. Native event publication, archive rules and imports still differ in scope from the vendor controls.

## Changes in Build .348

[Forever raid controls](raid-operations348.md) describes personal calendar subscriptions and read-only API keys, event DKP adjustments, private raid card presets, organizer roster filters, reaction opt-in to temporary event roles, scoped profile presets, date preferences and reminder defaults. Signed outgoing webhook delivery stays off. Routing stays fixed to #raid-signups and #raid-announcements. The existing verified organizer rules still apply. These scoped equivalents leave the vendor’s commercial and installation controls with Raid-Helper.

## Changes in Build .345

| Raid-Helper workflow | Olympus Forever and website | Scope |
| --- | --- | --- |
| Timer creation, overview and timestamps | **Raid timers** previews seven Discord formats, saves six shared milestones with replace and remove controls, and shows a live countdown. | The creator manages the raid’s timers. Private arbitrary time previews require no post. No background pings. |
| Roll and roll generator | **Dice & seat draw** has private dice expressions and one confirmed, recorded draw per start from eligible accepted seats. | The original d100 rounds remain available. A seat draw never assigns loot or access. Voice membership draws remain outside this tool. |
| Statistics and export | **Raid history & CSV** pages through an organizer’s own completed guild dates. The website downloads the current page and Discord provides the CSV to copy. | Counts exclude pending erasures and unqualified records. No member list, permanent archive or private team data. |

## Changes in Build .344

Open the guild event on the [Olympus calendar](https://olympus.roachcouncil.com/#/community/calendar) or in **/raid hub** in Forever. Choose **Raid operations**. These controls use the same event and signup records on both surfaces. See the [organizer guide](raid-operations343.md) for the steps and hold procedures.

| Raid-Helper workflow | Olympus through .344 | Remaining limit or acceptance check |
| --- | --- | --- |
| `/permissioncheck`, `/ping` | [Check raid readiness](../worker/src/raid-readiness344.ts) checks Forever access, the signup forum, announcement channel, delivery records and configured automation privately. | Run **Check again** after a moderator resolves a warning. This does not measure round-trip latency, grant permissions or guarantee delivery. |
| `/unsigned list`, `/unsigned message` | [Missing replies](../worker/src/raid-unsigned344.ts) compares accepted Yes seats from another scheduled guild raid you created with an upcoming date you also own. A withdrawal still counts as a reply. | Private list, 20 per page. No server-wide invite list, automatic signup, targeted messages or private charter rosters. |
| `/copy signups`, roster migration | [Bring my Raid-Helper RSVP](../worker/src/raid-import343.ts) compares the paired source with Olympus. Organizers see counts of outstanding confirmations, previous replies, uncertain eligibility and held rows. | Each raider confirms their own response by Discord ID. No automatic seats. Test with a second account, a changed preference and an existing withdrawal. |
| Temporary roles and voice | [Temporary role & voice](../worker/src/raid-resources343.ts) supports up to 40 eligible accepted Yes seats. Transient read failures after setup can schedule two further checks. | Check an actual seat gain and loss and cleanup after cancellation or expiry. Resolve uncertain writes against the original Discord resources before retrying. |
| `/schedule`, `/overview server` | **Signup post** schedules one date. **Recurring signup posts** covers newly generated weekly or fortnightly dates. **Upcoming raids board** maintains a shared announcement. | Verify a newly generated date posts once and the same board updates. Avoid publishing a second signup for a paired event. |
| `/custom import`, `/custom export`, `/settings lockouts` | **Advanced templates** imports and exports Olympus OLY1 presets. **Instance lockouts** compares organizer-entered reset windows. | Vendor templates require translation. Confirm actual instance saves in game. |
| `/softres`, client exchange | Compare a SoftRes CSV or Warcraft Logs character list privately. Export accepted reserves to Gargul and personal calendar snapshots with optional alarms. | Test the files in the intended clients. There is no continuous calendar subscription or automatic write to those providers. |

## Changes in Build .343

- A guild event’s **Raid operations** menu in the planner and **/raid hub** shares one set of permissions and records.
- Organizers can authorize recurring signup posts, maintain one upcoming board, check instance reset conflicts, review a temporary role and optional voice room, and import or export shared signup presets.
- Participants can bring a response from an exact matching Forever forum event. Olympus asks each matching Discord account to confirm. Existing responses take priority. A transfer cannot assign a seat.
- Native item reserves export to Gargul. Organizers can share public SoftRes and Warcraft Logs pages and compare a SoftRes CSV or Logs character list privately. The private seven-day calendar export and alerts remain available.

[Organizer acceptance](raid-helper-comparison.md#organizer-acceptance) still applies. These controls do not transfer provider history, administrative credentials, payments, cross-server mirrors or direct messages. No vendor subscription change is part of a code release.

## Changes in Build .342

For a new guild event you organize, open **Signup post** in the planner or the event’s private **/raid hub** controls. Choose a future time and preview it. Confirm to authorize one post to **#raid-signups**. The site uses local time, with a shortcut for the preceding Sunday at noon. Discord asks for UTC. Leave at least five minutes on both sides, before signup closes. Notices remain in **#raid-announcements**. The time can be cancelled without cancelling the raid.

The five-minute scheduler checks current authority and event revision before posting. A held result needs a forum check. Do not republish a claimed or uncertain post. The new controls schedule one occurrence at a time. Automatic repeating posts and changes to Raid-Helper’s existing schedules are outside this feature.

## Changes in Build .341

The inventory below is the .340 baseline. These additions supersede the matching baseline rows.

| Workflow | Olympus Forever Discord | Olympus website |
| --- | --- | --- |
| Close and reopen | Open a guild raid, then its signup controls | Open the event, then Signup, roster and organizer tools |
| Copy event settings | Composition and history → Copy raid setup | Open Copy raid setup on the source guild event |
| Private reminders | My calendar (.ics) → choose one lead time or all three | My calendar → choose alerts, then download the file |
| Time and dice | Private tools in /raid hub | Open the raid planner’s private tools |
| PRIME divisions | Open the main charter under Raid teams | Mount Olympus rosters → choose a 40, 20 or 10-player group |

Closing a guild raid keeps the roster and permits withdrawal. Reopening requires a future signup deadline. A copied setup starts with no participants, announcements, points, attendance or custom deadline. The calendar can request alerts at one day, one hour and fifteen minutes. A calendar application must import and honor these alerts. This is a snapshot. Download it again when dates change. Time tools produce shareable Discord timestamps. The countdown sends nothing when it expires. A private dice result cannot replace a recorded raid roll.

The signed-in Raid-Helper server selector displayed **Olympus Forever · Premium server** on December 12. The scheduled events, custom template editor and attendance views opened. Existing PRIME events stayed with their organizers. The Discord role inventory and voice search both matched all seven names. The dedicated roles had no holders at inspection. Roster placement on the website never grants a Discord role. Only currently authorized members can receive a matching voice link.

## Forever command picker and live checks

On 12 December 2026, Fern’s Edge session showed 122 distinct commands in 48 families under Raid-Helper in the private raid-leads channel. Of the 91 documented actions below, 90 matched. A direct search for `/item` found no Raid-Helper command there. Discord can filter commands by account and channel. Browsing an entry does not exercise it.

- `/premium` reported **Lifetime** on Olympus Forever. There is no need to redeem or move a code.
- `/schedule` showed two weekly posts in **#raid-signups**, Mount Hyjal for B and Barrows Deep for B1. Both remain with Raid-Helper. Do not start parallel recurring posts for the same dates.
- `/permissioncheck` confirmed all required permissions in **#raid-announcements**. It reported missing posting and viewing permissions in **#prime-raid-leads**, a private coordination room. Keep its access restricted. Premium does not override channel permissions.
- The channel directory showed one 40, two 20s and four 10s under **Division I — Mount Olympus**. The 40-player calendar includes whole-team bookings and explicit selections of all eight groups. Smaller calendars use only their exact group selections.

These 32 additional installed actions extend the public command baseline.

| Installed actions | Olympus coverage and outstanding work |
| --- | --- |
| `/createv2`, `/custom names` | The planner and native creation form cover the event. Arbitrary class and role aliases remain open. |
| `/mydkp`, `/settings lockouts`, `/softres` | Compare the personal points ledger with the organizer’s policy. Lockout management and SoftRes integration remain open. |
| `/permissioncheck`, `/ping`, `/premium` | Olympus checks permissions during operations. A user-facing health diagnostic remains open. Paid entitlement belongs to Raid-Helper. |
| `/reactionrole reset`, `/timer delete` | Olympus uses RSVP controls and private countdown timestamps. It does not maintain reaction-role posts or a persistent timer registry. |
| `/settings … reset` for archive_channel, assistant_role, date_format, dkp_channel, leader_channel, logging_channel, manager_role, notification_channel, notification_roles, notification_settings and raider_roles | Eleven server-default resets. Olympus uses fixed authority and scoped calendar settings. A reset should preview the affected future events and preserve existing commitments. |
| `/apikey` show and refresh, `/calendarkey` show, refresh and delete, `/mirrorkey` set and show, `/webhooks` set, show, reset and refresh-key | Eleven integration controls. Olympus exports a private calendar file. Subscription feeds, mirrors and webhook administration require separate access and revocation controls. No credentials were retrieved or rotated. |

## Evidence and scope

I compared the [public command index](https://raid-helper.dev/documentation/commands/), [introduction](https://raid-helper.dev/documentation/intro/), [guides](https://raid-helper.dev/documentation/guides/), [advanced options](https://raid-helper.dev/documentation/advanced/), [reference](https://raid-helper.dev/documentation/reference/), [API](https://raid-helper.dev/documentation/api/) and [premium catalog](https://raid-helper.dev/premium/) with the following Olympus sources at the linked revision.

- Discord entry points and authority live in [command definitions](../worker/src/guild-command-definitions228.ts), [Forever registration](../worker/src/forever-raid-registration.ts), [raid hub](../worker/src/raid-hub222.ts), [organizer actions](../worker/src/raid-extra330.ts) and [private team controls](../worker/src/raid-team-discord330.ts).
- Website controls live in [calendar](../worker/public/static/app.js), [planner](../worker/public/static/raid-planner.js), [planning forms](../worker/public/static/raid-planning340.js), [downloads](../worker/public/static/raid-planner-tools340.js), [team pages](../worker/public/static/raid-teams.js), [authorization](../worker/src/raid-web-authority340.ts) and [writes](../worker/src/raid-web-planning340.ts).
- The shared rules cover [seats](../worker/src/raid-seat-policy335.ts), [signup details](../worker/src/raid-signup-details333.ts), [questions](../worker/src/raid-signup-questions338.ts), [guild schedules](../worker/src/raid-series336.ts), [team dates](../worker/src/raid-team-calendar316.ts), [polls](../worker/src/raid-availability331.ts), [messages](../worker/src/raid-notice330.ts), [reminders](../worker/src/community-event-reminders.ts), [rolls](../worker/src/raid-rolls337.ts), [points](../worker/src/raid-points339.ts), [attendance](../worker/src/raid-attendance-labels339.ts) and [exports](../worker/src/raid-exports331.ts).

The provider's public web app served `app.f3434118a_27.js`. Its linked command catalog listed **39 families and 91 distinct actions**, counting each leaf once. The other indexes exposed **95 advanced options, 12 paid benefits and 23 API operations**. These are document counts. Any command referenced only in prose, such as `/mirrorkey` in the mirror instructions, falls outside the 91 indexed actions. The live command checks above cover only the stated results. No real signup was made.

Each cell describes the nearest source-backed behavior. **Gap** means no equivalent control was identified. **Policy** means the current Forever-only or no-DM rules limit the provider workflow. **Vendor** means Raid-Helper manages the setting. The final column identifies what an organizer still needs to compare or decide. The first column names Raid-Helper commands. Olympus uses **/raid hub** and **/event** in Forever and the [Olympus raid planner](https://olympus.roachcouncil.com/?to=community%2Fraid-planner) on the web.

## General utilities

9 families · 21 actions

| Raid-Helper | Olympus Discord | Olympus website | Remaining difference or acceptance check |
| --- | --- | --- | --- |
| `/welcome_message set` | Policy | Gap | Use a public onboarding post if needed. No automated welcome DM. |
| `/welcome_message reset` | Policy | Gap | No welcome-DM configuration to clear. |
| `/welcome_message show` | Policy | Gap | No welcome-DM preview. |
| `/embed create` | Preview and publish a raid notice | Preview and publish a raid notice | General embed composer and selectable destination. |
| `/embed edit` | Update an owned raid notice | Update an owned raid notice | Edit an arbitrary embed separately from its event. |
| `/embed show` | Preview an event notice | Preview an event notice | Saved, reusable embed gallery. |
| `/reactionrole reactions` | Gap | Gap | No self-assigned Discord roles via reactions. |
| `/reactionrole buttons` | RSVP buttons | Signup form | RSVP roles are event preferences. They confer no Discord access. |
| `/reactionrole dropdown` | Role selection for signups | Signup form | Only allow independent cosmetic roles if explicitly approved. |
| `/timer create` | Gap | Gap | Standalone countdown creation. |
| `/timer overview` | Gap | Gap | Manage and retire active timers. |
| `/timestamp` | Localized event times | Localized calendar | Copy a standalone Discord timestamp for any date. |
| `/item` | Preparation search | Preparation search | Full searchable equipment database beyond 24 guide entries. |
| `/roll` | Event d100 draw | Event d100 draw | Free-standing rolls with configurable upper bound. |
| `/rollgenerator` | Organizer rounds and receipts | Organizer rounds and receipts | Custom limits, time windows, visibility, bulk draws and voice membership. |
| `/dkp show` | Personal raid points | Personal raid points | Server-wide leaderboard and authorized accounts report. |
| `/dkp reset` | Individual reversals | Individual reversals | Bulk reset would need a reviewed and auditable adjustment. |
| `/dkp add` | Attendance award | Attendance award | General credit or debit outside a qualified event and loot lot. |
| `/dkp set` | Gap | Gap | Explicitly reviewed balance correction with a reason. |
| `/dkp split` | Gap | Gap | Split a fixed pot across a reviewed group with rounding rules. |
| `/dkp multiply` | Gap | Gap | Preview and reverse a scaled adjustment. |

## Event management

16 families · 21 actions

| Raid-Helper | Olympus Discord | Olympus website | Remaining difference or acceptance check |
| --- | --- | --- | --- |
| `/create` | Organizer modal | Schedule a raid | Test one real organizer-created event. Olympus keeps the dialog in the server. |
| `/quickcreate` | Named presets | Named presets | One-line creation with all provider arguments. |
| `/edit event` | Edit guild or private occurrence | Edit occurrence | Verify cross-surface edits and stale-write rejection. |
| `/edit schedule` | Recurring series editor | Recurring series editor | Separate scheduling of publication and event time. |
| `/close` | Signup deadline | Signup deadline | Explicit immediate intake lock while retaining organizer edits. |
| `/open` | Change deadline | Change deadline | Explicit reopen and readback of manually closed intake. |
| `/add` | Participant RSVP or team invitation | Participant RSVP or team invitation | Record an invitation. Preserve attendee consent before confirming a place. |
| `/remove` | Withdrawal and seat decisions | Withdrawal and seat decisions | Reviewed organizer removal by stable signup ID and bulk conflict handling. |
| `/move` | Gap | Gap | Move a post to another authorized channel with a recovery trail. |
| `/sort` | Chronological discovery | Calendar ordering | Reorder actual Discord messages in a selected channel. |
| `/copy event` | Organizer tools → Copy raid setup by event ID | Presets and recurring dates | Provide a draft directly from the source event on both surfaces. |
| `/copy signups` | Gap | Gap | Offer invitations to a reviewed previous roster. Require new consent. |
| `/recover event` | Reconcile a notice receipt | Reconcile notices and scheduling requests | Recover a deleted occurrence or post, with original roster identity. |
| `/recover reactions` | Component signups | Shared signup ledger | No reaction-based signup state to restore. Test reposting controls from the ledger. |
| `/delete` | Cancel occurrence or withdraw own notice | Cancel occurrence | Bulk channel deletion and hard erasure are separate operations. |
| `/signed list` | Event roster and bench | Event roster and bench | Compare categories, invited members and organizer-only data. |
| `/signed message` | Opted-in channel reminder | Manage channel reminder | Custom audience and message preview. No direct messages. |
| `/unsigned list` | Gap | Gap | Compare authorized invitees with existing signups. Exclude uninvited private members. |
| `/unsigned message` | Policy | Gap | Consider opt-in channel reminders after the audience comparison. |
| `/attendance` | Outcome labels, recording and totals | Attendance and label editor | Tagged server statistics across retained events and exclusions. |
| `/export` | Copy single-event CSV or personal iCalendar | Download single-event CSV or personal iCalendar | Historical multi-event export with the same authority and privacy checks. |

## Paid controls

11 families · 23 actions

| Raid-Helper | Olympus Discord | Olympus website | Remaining difference or acceptance check |
| --- | --- | --- | --- |
| `/verify` | Vendor | Vendor | Inspect Forever entitlement. Avoid confusing Raid-Helper activation with Olympus membership verification. |
| `/mypremium` | Vendor | Vendor | Keep subscription credentials and redemption codes private. |
| `/quickcreate_from_profile` | Shared presets | Shared presets | Reusable personal profiles with per-event overrides. |
| `/reminders` | Channel reminder and mention consent | Manage a channel reminder | Personal timing and multiple reminders under the no-DM rule. |
| `/avatar edit` | Gap | Gap | Approved server-specific bot avatar upload. |
| `/avatar reset` | Gap | Gap | Restore the original avatar after a custom upload. |
| `/banner edit` | Gap | Gap | Approved server-specific bot banner upload. |
| `/banner reset` | Gap | Gap | Restore the original banner. |
| `/schedule` | My recurring series | Series on event | Global schedule management, delayed publication and exceptions. |
| `/mirror` | One official destination | One official destination | Same-server synchronized posts and retirement. Cross-server copies fall outside Forever. |
| `/custom title` | Named presets and emoji | Named presets and emoji | Template-specific heading and emblem. |
| `/custom classes` | Nine WoW classes | Nine WoW classes | Arbitrary class definitions, ordering and icons. |
| `/custom specs` | Three specs per class | Three specs per class | Template-specific choices and multiple specs per participant. |
| `/custom role` | Fixed combat roles and caps | Fixed combat roles and caps | Configurable class, spec and role relationships. |
| `/custom show` | Inspect preset | Inspect preset | Review a complete portable template including icons and constraints. |
| `/custom export` | Gap | Gap | Versioned template file without participant data. |
| `/custom import` | Gap | Gap | Validate and preview a template before saving. |
| `/custom remove` | Edit preset values | Edit preset values | Remove one custom definition while preserving prior occurrences. |
| `/custom reset` | Edit preset values | Edit preset values | Restore template defaults with an explicit change preview. |
| `/overview server` | Upcoming list | Calendar and month view | Persistent, self-updating Discord board. |
| `/overview personal` | Personal calendar export | My signups and calendar | Continuously refreshed private overview across user-selected dates. |
| `/eventcreator create` | Organizer tools | Schedule from template | Publish an authorized profile selector in Discord. |
| `/eventcreator edit` | Edit presets | Edit presets | Change the posted selector and revalidate every click. |

## Settings

3 families · 26 actions

| Raid-Helper | Olympus Discord | Olympus website | Remaining difference or acceptance check |
| --- | --- | --- | --- |
| `/settings show` | Individual controls | Individual controls | Consolidated server defaults and effective permissions. |
| `/settings templates` | Three shared guild presets | Three shared guild presets | Control the enabled template catalog and organizer access. |
| `/settings language set` | Gap | Gap | Server language selection and localized command flows. |
| `/settings timezone set` | Recurrence time zone | Local input and recurrence time zone | Server-wide default and timezone precedence. |
| `/settings permission_groups` | Fixed authority checks | Fixed authority checks | Configurable delegated capabilities by role. |
| `/settings manager_role set` | Organizer and team manager checks | Organizer and team manager checks | Owner-reviewed role mapping with least privilege. |
| `/settings assistant_role set` | Gap | Gap | Delegable, time-limited assistance without full organizer rights. |
| `/settings raider_roles set` | Current membership and invitations | Current membership and invitations | Additional role-based audience defaults with no private team leakage. |
| `/settings leader_channel set` | Configured publisher | Configured publisher | Private leader-destination selector. |
| `/settings logging_channel set` | Event history | Event history | Independent, configurable audit channel. |
| `/settings notification_channel set` | Configured raid channel | Configured raid channel | Select an authorized channel for each reminder class. |
| `/settings notification_roles set` | Individual consent | Event reminder controls | Role-specific targeting without broad unsolicited mentions. |
| `/settings notification_settings set` | Fixed reminder timing | Fixed reminder timing | Notification triggers and timing per event or role. |
| `/settings dkp_channel set` | Personal and organizer views | Personal and organizer views | Optional scoped points log destination. |
| `/settings archive_channel set` | History | Past events | Archive original posts to a chosen destination. |
| `/settings archive_time set` | Fixed retention | Fixed retention | Archive delay and retry safeguards. |
| `/settings remove_reactions set` | Component controls | Forms | Reaction cleanup applies only to a reaction-based interface. |
| `/settings date_format set` | Discord local display | Browser local display | Organization-specific formatting preference. |
| `/advanced show` | Preset and event details | Preset and event details | Effective server and event settings side by side. |
| `/advanced set` | Selected event controls | Selected event controls | Map the remaining settings in the inventory below. |
| `/advanced reset` | Per-field edits | Per-field edits | Scoped reset with preview of inherited changes. |
| `/usersettings timezone set` | Discord localization | Browser localization | Saved personal override for planning across zones. |
| `/usersettings timezone reset` | Gap | Gap | Clear a personal override and redisplay in local time. |
| `/usersettings apikey show` | Vendor | Vendor | Separate scoped Olympus integrations need consent and access controls. |
| `/usersettings apikey refresh` | Vendor | Vendor | Credential rotation and revocation only if an integration is approved. |
| `/usersettings creationdm` | Policy | Policy | Use an ephemeral creation form or signed-in website. |

## Premium and dashboard

The [premium page](https://raid-helper.dev/premium/) lists these twelve benefits. The [dashboard](https://raid-helper.xyz/dashboard/) and [Forever calendar](https://raid-helper.dev/calendar/1578862258392408185) are separate surfaces. A public calendar link, installed bot and green Olympus tests do not establish paid activation. Match the **Olympus Forever** server ID `1578862258392408185` to a current paid entitlement in a signed-in account. Record only the server, status and applicable expiry or lifetime indication. Avoid redeeming or moving another server's license as a test.

| Paid feature | Olympus .340 | Acceptance needed before replacing that workflow |
| --- | --- | --- |
| Avatar customization | Gap | Change and restore the approved bot image for this server. |
| Discord Scheduled Events | Web calendar and bot messages | Create, reschedule and cancel the same native Discord event exactly once. |
| Temporary roles | Gap | Limit recipients and lifetime. Never grant guild membership through raid signup. |
| Custom templates | Three guild presets with composition and questions | Round-trip all class, spec, icon, seat, deadline and question choices. |
| Recurrence | Rolling weekly or fortnightly guild dates and bounded team series | Confirm delayed posting, exception dates, daylight-saving behavior and organizer loss. |
| Mirrors | One owned notice shared with the site | Keep two authorized Forever messages synchronized after edits, signups and cancellation. |
| Event logs | In-app event history | Deliver changes to an authorized staff log with replay-safe receipts. |
| Archives | Retained event history and CSV | Archive once at the selected time, including safe retry after an ambiguous response. |
| Live overview | On-demand calendar and hub | Maintain a pinned board as event membership and schedule change. |
| Reminders | One channel reminder with optional mentions | Opt-in lead times, cancellation and duplicate protection. Preserve the no-DM policy. |
| Form profiles | Shared presets and event questions | Save a personal creation profile and reuse it from a Discord selector. |
| Composition synchronization | Shared Olympus seats, group assignments and targets | Round-trip an external composition with conflicting edits, bench and alt changes. |

### Web app routes

The [public app](https://raid-helper.dev/) supplied a client-side route index. This is a map of named views and their nearest equivalents. It excludes private server data, checkout confirmation, terms, privacy, error and redirect screens. The site's robots and sitemap URLs returned the application shell during this check.

| Public route family | Olympus equivalent and gap |
| --- | --- |
| `/dashboard/`, `/upcoming/`, `/schedule/`, `/closed/` | Planner, upcoming list, recurring dates and history. A consolidated series and archive console remains open. |
| `/event/:raidId`, `/create/`, `/calendar/:serverId`, keyed calendar | Guild and invited-team event pages, date filters, creation, seven-day personal iCalendar. Persistent revocable feeds and keyed sharing remain open. |
| `/raidplan/`, `/raidplan/:hash` | Verified seats, targets and team groups. Shared plan links, import and external sync remain open. |
| `/settings/`, `/customtemplates/`, `/embed/` | Organizer presets, server-side authority and notice preview. Missing general settings, template exchange and embed editors. |
| `/Tools/`, `/rollgenerator/:id`, `/attendance/` | Event rolls, preparation search, attendance and individual exports. Missing flexible draws and bulk reporting. |
| `/appchannel` with overview, event, attendance, scheduled and create views | Discord commands and interactive messages. No equivalent embedded Discord activity established. |

### Advanced settings

The [advanced index](https://raid-helper.dev/documentation/advanced/) provides the setting names below. Grouping uses functional purpose. An overlapping Olympus control can have different authority, defaults and limits. No direct property import is implied.

| Area | Provider keys | Olympus boundary |
| --- | --- | --- |
| Timing and capacity | `duration`, `deadline`, `limit`, `lock_at_limit`, `lower_limit` | Duration, deadline and capacity exist. Threshold and automatic lock policies differ. |
| Signup behavior | `limit_per_user`, `specs_per_signup`, `show_extra_specs`, `allow_duplicate`, `preserve_order`, `apply_unregister`, `apply_specreset`, `spec_saving`, `alt_names`, `defaults_pre_req` | One verified character choice and scoped declaration. No arbitrary duplicates or extra specs. |
| Seats and eligibility | `bench_overflow`, `queue_bench`, `attendance`, `lockout`, `allowed_roles`, `banned_roles`, `opt_out` | Bench, attendance, invitations and conflict checks exist. Instance lockouts and configurable role lists remain open. |
| Message layout | `horizontal_mode`, `font_style`, `show_on_overview`, `show_title`, `show_info`, `show_leader`, `show_counter`, `show_roles`, `show_content`, `show_classes`, `show_emotes`, `show_numbering`, `show_allowed`, `show_footer`, `date_variant`, `12h_format`, `info_variant`, `show_countdown`, `bold_all`, `open_layout`, `hide_comp` | Fixed views, localized time, roster totals and targets. No full display switchboard. |
| Icons | `bench_emote`, `late_emote`, `tentative_emote`, `absence_emote`, `leader_emote`, `signups1_emote`, `signups2_emote`, `date1_emote`, `date2_emote`, `time1_emote`, `time2_emote`, `countdown1_emote`, `countdown2_emote`, `specreset_emote`, `unregister_emote` | Preset emoji cover selected labels. Fine-grained replacements remain open. |
| Messages and reminders | `mention_mode`, `event_type`, `reminder`, `notes_enabled`, `response`, `disable_reason`, `mentions`, `use_nicknames` | Event notices, opt-in reminders and private notes. More triggers and presentation options remain open. |
| Discord lifecycle | `vacuum`, `pin_message`, `deletion`, `create_discordevent`, `only_discordevent`, `create_thread`, `delete_thread`, `thread_logging`, `voice_channel`, `temp_voicechannel`, `temp_role`, `temp_time`, `tr_include`, `disable_archiving`, `forum_tags` | One configured publication destination. Additional permission-scoped lifecycles remain open. |
| Assets and copy | `color`, `image`, `header_image`, `thumbnail`, `text_1`, `text_2` | Fixed styling and preparation text. No general asset editor. |
| Polls | `poll_add`, `poll_add_req`, `tp_deletion`, `tp_profile`, `tp_win_min` | Two to ten proposed dates per poll. Organizers confirm a winning slot manually. |
| Points | `dkp_amount`, `dkp_delay`, `dkp_include` | Authorized manual attendance awards, spending and reversal. No scheduled automatic payout. |

The [command options](https://raid-helper.dev/documentation/commands/) also matter. For quick creation, compare template, title, description, leader, co-leaders, destination, date and time, image, color, advanced overrides, mentions, announcement, opt-out and SoftRes. For a roll room, compare title, description, maximum result, per-user attempts, participant limit, displayed results, visibility of names, duration, delay, bulk mode, duplicates, allowed roles and voice presence. Event d100 receipts cover only part of that workflow.

### Developer API inventory

The [developer reference](https://raid-helper.dev/documentation/api/) distinguishes server authorization, user authorization and webhooks from these 23 operation panels. The identifiers below name documentation panels. They are neither Olympus routes nor evidence of integration access.

| Reference panels | Closest Olympus capability | Gap |
| --- | --- | --- |
| `get-event`, `get-events`, `get-scheduledevents`, `post-event`, `patch-event`, `delete-event` | Guild and team calendars, organizer writes | External, scoped client access and schedule transfer. |
| `post-signup`, `patch-signup`, `delete-signup` | Participant changes with revision checks | Authorized importer with explicit identity, privacy and consent rules. |
| `post-mirror`, `delete-mirror`, `post-embed` | Official event message | Authorized destinations, mirror sync and lifecycle. |
| `get-dkp`, `patch-dkp`, `get-attendance` | Points ledger and occurrence attendance | Audited exchange with external definitions and corrections. |
| `get-rollgenerator`, `post-rollgenerator` | Event-specific rounds | Separate draw service and profile import. |
| `get-comp`, `patch-comp`, `patch-compslot`, `delete-compslot`, `post-compannouncement` | Scoped roster and team assignments | Portable compositions, placement conflicts and publication. |
| `get-userevents` | My signups and seven-day calendar | Revocable personal feed with no exposure of other users. |

## Retirement decision

1. **Run the [live acceptance checks](raid-operations343.md#before-retiring-the-old-schedules).** Include consenting participants, a new recurring date, board updates, role and room cleanup, and actual external clients. Keep the pilot separate from December 18 and 19.
2. **Reconcile each paired event.** Compare outstanding confirmations, held rows, withdrawals and changed replies. A low outstanding count alone cannot establish a complete roster. Preserve original records and resolve discrepancies with participants.
3. **Review the remaining differences.** Record which workflows still require a solution, including native Discord Scheduled Events, custom branding, administrative integrations, timers and archives. Respect the Forever-only and no-DM rules.
4. **Agree on the handoff with the owner and organizers.** Select one publisher and one intake for each future date. Verify rollback before stopping the old schedules. Keep subscription and app removal decisions separate.
