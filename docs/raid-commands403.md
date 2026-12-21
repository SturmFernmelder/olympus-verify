# Raid operations · Build .403

Open the raid on the Olympus website and choose **Raid operations**. Type the familiar command in **Find a raid tool**. In Discord, use **/raid hub** in Olympus Forever, select a raid and choose **Raid operations → Find a raid command**. Search opens tools available to your account on that date. It does not execute a command. These are search aliases, so typing them into Discord itself can still invoke another bot.

The table follows the 51 narrower commands in the December comparison. It describes the Olympus workflows and their limits. It is not a live acceptance record.

| Search | Open | What to do |
|---|---|---|
| `/add` | Invite & copy signups | Select a player for a private invitation. The player confirms. No one can enter an RSVP on someone else’s behalf. |
| `/advanced reset` | Advanced raid settings | Return an individual setting to its inherited default or review a full reset. |
| `/advanced set` | Advanced raid settings | Change alerts, response rules or specialization preferences and review the effective setting. |
| `/advanced show` | Advanced raid settings | Check overrides against inherited values before editing. |
| `/apikey refresh` | Forever calendar API | Rotate the organizer key. Select the planning option for additional role counts. |
| `/apikey show` | Forever calendar API | Check scope, fingerprint and expiry. A secret displays only at issue. Replace a lost key. |
| `/calendarkey show` | Calendar & API keys | Choose personal itinerary for your role and seat status. Rotate to change scope. |
| `/copy signups` | Invite & copy signups | Copy up to 100 eligible invitations from accepted, Yes, bench, tentative, pending or all eligible rows. Existing replies are skipped. |
| `/createv2` | Quick raid creator | Start from a 10, 20 or 40-player OLY2 form. Review local time, cutoff, targets and role counts. |
| `/custom classes` | Roster categories | Group canonical classes under a custom category. Start with the class preset. |
| `/custom export` | Advanced templates | Download an Olympus template as OLY1 or its JSON envelope, without live seats. |
| `/custom import` | Advanced templates | Validate and review an Olympus template. Convert vendor files to Olympus format first. |
| `/custom names` | Roster categories | Give a category a crew name. Character and Discord identities stay unchanged. |
| `/custom role` | Roster categories | Map a category to a canonical role. Players can choose a mapped category on their own signup. |
| `/custom specs` | Roster categories | Group eligible specialties under aliases and use declared backup preferences. |
| `/custom title` | Roster categories | Name the category set from the same reviewed editor. |
| `/delete` | Date cleanup & recovery | Review cancellation of a date or a batch. Preserve replies and audit history. This action does not hard-delete records. |
| `/dkp reset` | DKP adjustments | An administrator can review the complete season snapshot before resetting balances. Corrections retain a ledger and reversal controls. |
| `/embed create` | Live raid card | Preview compact, progress or recruiting layouts with the organizer’s chosen sections. |
| `/embed edit` | Live raid card | Review edits to the existing Olympus card. Leave vendor-owned posts alone. |
| `/embed show` | Raid card designer | Inspect the layout, capacity and seat widgets before publication. |
| `/eventcreator create` | Upcoming raids board | Add a private organizer setup launcher to the approved board. Choose progression, farm or pickup. |
| `/eventcreator edit` | Upcoming raids board | Change launchers independently without modifying current dates. |
| `/export` | Roster explorer | Export only the roster page you reviewed in CSV or JSON. Raid history also exports attendance. |
| `/item` | Item & reserve lookup | Try a name, item ID, slot, level or quality such as Epic Bow. Use a link or file for items outside the Forever index. |
| `/mirror` | Live raid card | Link a single Forever announcement card to the original signup thread and optional website roster. All replies use one date. |
| `/ping` | Raid service response times | Measure current calendar database and Discord REST round trips. The Worker does not run a gateway connection. |
| `/reactionrole buttons` | My temporary role | An accepted player can explicitly request or withdraw temporary access. |
| `/reactionrole dropdown` | My temporary role | Use the private action selector for the same temporary access choices. |
| `/reactionrole reactions` | My temporary role | Use the original signup reaction where enabled. A private choice takes precedence. |
| `/reactionrole reset` | Temporary role & voice | An organizer reviews a reset of private opt-ins. Permanent Discord roles stay untouched. |
| `/recover event` | Date cleanup & recovery | Review restoration of an eligible cancelled date. Expired and protected paired dates stay blocked. |
| `/recover reactions` | My temporary role | Review the original reaction and restore a current opt-in or follow the reaction again. |
| `/reminders` | Raid reminders | Review timed reminders with the inherited audience or role setting. No DMs. |
| `/remove` | Release seats | Review an individual release or a selection. The player’s underlying reply remains. |
| `/rollgenerator` | Dice & seat draw | Use separate organizer draws on one date. A saved draw is immutable. |
| `/settings language set` | My raid preferences | Select the language of dates, RSVP labels and 20 common menu controls. English command aliases remain searchable. |
| `/settings lockouts` | Instance lockouts | Set a weekly UTC reset such as Tue 15:00. Compare your Raid Info duration with MY ONY on a configured date. |
| `/settings notification_roles reset` | Raid notification defaults | Return role targeting to the inherited policy. Owner settings stay owner-only. |
| `/settings notification_roles set` | Raid notification defaults | Choose a supported audience for raid reminders. The existing destination and mention checks still apply. |
| `/settings notification_settings reset` | Raid notification defaults | Reset individual timing or audience overrides. |
| `/settings notification_settings set` | Raid notification defaults | Choose a reminder policy and review the resulting times. |
| `/settings remove_reactions set` | My temporary role | Save your own choice and clear your own check mark. No bulk deletion of other members’ reactions. |
| `/softres` | SoftRes bridge | COMPARE a CSV or Gargul export. MINE reviews one item for an exact verified character. LINK accepts a public SoftRes raid URL. No external write. |
| `/sort` | Roster explorer | Sort eligible rows by name, reply or custom group order. Review the resulting page before exporting. |
| `/timer create` | Raid timers | Preview a personal timestamp, shared milestone or preset. Import approved pre-raid times as silent countdowns. |
| `/timer delete` | Raid timers | Review removal of one milestone or a clear of the set. Previously downloaded files stay with their recipients. |
| `/timer overview` | Raid timers | View this date or all upcoming guild timers. Download a personal calendar and refresh it after changes. |
| `/unsigned list` | Missing replies | Compare an approved role against current replies. A failed Discord read holds the report. |
| `/usersettings apikey refresh` | Calendar & API keys | Choose the RSVP client option to rotate into the first-reply template format. |
| `/usersettings apikey show` | Calendar & API keys | Check personal grant status, expiry and scope. Only the signed-in player can submit a proposed first reply. |

## Before removing the other bot

1. Read both calendars and the original signups. Match event IDs, reply order, waitlist, accepted seats, group assignments and attendance. Keep unresolved source replies protected. Do not use import counts as evidence of individual consent.
2. Have organizers review recurring publication and archive behavior, role and room cleanup, client file round trips and a multi-player signup and withdrawal on an isolated date. Do not run a reset, cancellation or mass invitation on a real roster as a test.
3. Verify all teams that use the other bot can keep their dates and history. Only then schedule a separate removal decision. These controls never uninstall a bot, transfer a license or shut down another team's schedules.
