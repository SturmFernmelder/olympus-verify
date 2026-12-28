# Moving from Raid-Helper to Olympus

On the [Forever calendar](https://olympus.roachcouncil.com/#/community/raid-planner), open a guild date and choose **Signup, roster and organizer tools → Raid operations**. In Olympus Forever, use **/raid hub → date → Raid operations**. **My raid access** is available on each Discord tools page. All controls check current access again. Team-only dates retain their separate access rules.

The .355 inventory counted 94 workflows ready for pilots. The other 29 actions are listed below. Each set and each reset counts separately. These alternatives preserve the approved boundaries. They do not change the 29 original commands into identical implementations.

## Run a raid from either surface

Use **Schedule a raid** in the website planner or in Discord’s `/raid hub`. Review the time, length, details, capacity, leader and destination. A public raid uses one calendar date. Its signup thread, native event and announcement refer to that same date. Keep private previews private. Check the existing receipt before responding to a delivery problem.

A player can apply on either surface. Yes and Tentative require a two-part character name, class, specialization, role and each organizer question. An invitation or application alone does not confirm a place. Leader and automatic offers appear in the applicant’s private inbox. Eligible visible applicants are also mentioned in the raid thread. Hidden signups stay private. Confirm or decline before the displayed deadline using either surface. Complete any missing details on an older application before confirming. An expired offer moves to standby. An absence, withdrawal or privacy change never requires a new application.

## 26 policy differences

| Original command | Actions | Olympus workflow | Boundary |
| --- | ---: | --- | --- |
| `/mirrorkey set`, `/mirrorkey show` | 2 | **Raid links & my lists** lets an organizer generate, inspect, rotate or revoke a Forever shortcut. Members can find the original date by shortcut. | A locator identifies a guild date. Access is checked again. No cross-server mirroring or bearer credential. |
| `/move` | 1 | Move a saved date among Watch, Plan and Favorites. Up to 24 private dates. The owner can also move a workspace shortcut to another approved room. | The original signup, replies and seats stay together. No Discord thread is moved or cloned. |
| `/settings archive_channel set` and `reset` | 2 | Archive workspace opens raid history, attendance review and thread archival. | Archiving a thread remains a separate action. |
| `/settings dkp_channel set` and `reset` | 2 | Points workspace opens the ledger, adjustments and attendance review. | Balances stay private. |
| `/settings leader_channel set` and `reset` | 2 | Leadership workspace opens the roster, preparation, readiness and event notes. | No leadership rights are granted. |
| `/settings logging_channel set` and `reset` | 2 | Activity log workspace opens attendance, history, series receipts and readiness. | Reports stay in signed-in views and private replies. |
| `/settings notification_channel set` and `reset` | 2 | Notifications workspace opens reminders, signup publication, notes and live cards. | Original public destinations remain **#raid-signups** and **#raid-announcements**. |
| `/settings raider_roles set` and `reset` | 2 | Designated raiders can mark consumables, food and repair supplies ready. | No change to membership, RSVPs or seats. |
| `/settings assistant_role set` and `reset` | 2 | Assistants can also coordinate summons and voice checks and reopen work. | No officer data or permissions. |
| `/settings manager_role set` and `reset` | 2 | Managers can also prioritize preparation, coordinate interrupts and cooldowns, sign off and reopen. | No scheduling, publishing, attendance or admin delegation. |
| `/settings permission_groups` | 1 | **My raid permissions & prep** shows current group matches and the shared checklist for the selected guild date. | Existing organizers can coordinate directly. Changes to the date invalidate old task controls. |
| `/signed message`, `/unsigned message` | 2 | In **Welcome & RSVP notes** the organizer sets instructions for current Yes or Tentative responses and separate text for people without a reply. | Opt-in and fetched on request. Withdrawals and earlier-time replies get neither audience-specific note. |
| `/usersettings creationdm` | 1 | In **My raid inbox**, organizers choose the private Discord creation form or the signed-in planner. | No direct messages. |
| `/welcome_message set`, `reset`, `show` | 3 | The creator of a future guild raid can preview, save, view and clear its welcome text. | Opt-in, per date. No automated outreach on server join. |

### Set up rooms, groups and notes

1. As the owner, open **Forever workspace rooms**. Pick the key `archive`, `dkp`, `leader`, `logging` or `notification` and paste an existing Forever text or announcement channel ID. Review the room before saving. In that room, open Raid operations from a date to see the relevant tools first. **Raid workspaces** always offers the private tasks. A reset removes that shortcut. No messages, reports, role grants or permission overwrites are sent to the room.
2. In **Forever permission groups**, browse eligible roles. Enter up to six IDs per group without overlaps. Blank keeps a list and `off` clears it. Preview and confirm. The default is no delegated groups. Never use event or managed roles. A role change takes effect at the next check.
3. In **Welcome & RSVP notes**, enter up to 240 characters per audience. Use plain raid instructions without names or private details. Preview and apply. Reset a field to clear it. A member opens **My raid inbox**, opts in and reads the current date. An edit to the date retires the notes. Members can opt out. Creation and inbox preferences expire after a year. No message receipt is implied.

## Three vendor actions

| Command | Raid-Helper function recorded in .355 | Olympus alternative |
| --- | --- | --- |
| `/mypremium` | Personal subscription status | **My raid access** shows account and event access. There is no Olympus paid tier. |
| `/premium` | Server license management | **Raid-Helper transition** manages Olympus integration mode. Only the vendor can administer a paid entitlement. |
| `/verify` | Provider activation or license verification | **Check raid readiness** checks Discord permissions and publication state. Olympus character verification stays separate. |

## A controlled transition

1. Start in **Parallel calendars**. Both current schedules, the paid entitlement and real signups stay intact. Review **Series and signup status** and **Check raid readiness**. A configured series count is not proof of publication.
2. With the organizers, test the full workflow on a separate date. Include a consenting participant who confirms their own import, changes a reply, checks role access, reads the right note and withdraws. Verify attendance, resource cleanup, rollover and real client imports. Do not substitute a fixture or Fern-only test for this.
3. The owner can review **Existing transfers only** to stop new pairings. Leave existing connections available until each raider has had the opportunity to confirm. Check any moved or unavailable sources using the original forum thread. A disconnect preserves responses and removes the link for that date.
4. Agree on the last original occurrence and the first replacement. Stop the old publisher separately before allowing a replacement to publish the same date. Check that exactly one thread appears and verify the attendance record. The report reads Olympus data. It cannot detect a running vendor schedule.
5. **Olympus only** requires zero ongoing or upcoming paired dates and a fresh owner confirmation. It hides the external calendar and turns off imports. Reopen the planner and hub. To reverse, step back to **Existing transfers only** and then **Parallel calendars**. These switches never alter the paid subscription, stop either scheduler or uninstall a bot.
