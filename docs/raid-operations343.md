# Running a Forever raid in Olympus

Open **/raid hub** in Olympus Forever and choose the guild raid, or open it on the [Olympus calendar](https://olympus.roachcouncil.com/#/community/calendar) and expand **Signup, roster and organizer tools**. Choose **Raid operations**. The date and signups are shared. Private team events use their charter’s own permissions.

See [the .348 controls](raid-operations348.md) for subscription keys, temporary role opt-in, roster searches, private card design, DKP corrections and settings.

## Run a raid from either surface

- **Raid timers** accepts a date such as `2026-12-18 19:00` with `America/Chicago`, or a duration such as `+15m`. Use UTC if the clock changes make a local time ambiguous. Copy a Discord timestamp to share the time in each reader’s zone. The original organizer can choose **Save** or **Replace** for Invites, Ready check, Pull, Break, Resume or Loot. Review a removal before confirming it. Editing the event clears the timers. They expire at raid end and never send a reminder.
- **Dice & seat draw** accepts `2d6+3`, `4d6kh3` (keep the highest three) or `2d20kl1` (keep the lowest). Rolls are private. For an organizer draw, review the accepted Yes roster first. Choose up to ten winners from at most 100 eligible seats and confirm once. The result is locked for that start time. A changed eligible roster can hide the result. Check the receipt before acting. No seats, points or loot change.
- **Raid history & CSV** groups eight of your completed guild raids per page, latest first. Use **Download this page (.csv)** on the website or copy the export in Discord. Times in the file are UTC. Role counts reflect accepted Yes seats. Recorded attendance includes walk-ins, including late arrivals and early departures. An unrecorded seat stays separate from an absence. Reopen the report if a page expires.

## Check the date before posting

In Build .344 the organizer can open **Check raid readiness** on either surface. This reads the current event, delivery receipts and Discord permissions. It never posts, assigns roles or enables automatic delivery.

| What you see | What to do |
| --- | --- |
| A Raid-Helper pairing | Check **Bring my Raid-Helper RSVP** first. A pairing records the intended source. Opening the transfer tool checks whether the original thread is still available. |
| A queued or posted signup | Open **Signup post** and verify the scheduled time or the original thread. Check the series separately. A recurring calendar entry can have automatic posts turned off. |
| An unconfirmed delivery or old receipt | Check the original thread, announcement or board with a moderator. Avoid creating a replacement while the result is uncertain. |
| A channel or access warning | Check the named channel’s permissions and whether the forum requires tags. Stop if the bot is quarantined. Ask a Forever moderator to review the audit log. |
| A temporary access receipt | Open **Temporary role & voice** to compare actual assignments and cleanup status. A successful server permission check alone cannot confirm a seat or a room. |

Use **Check again** after resolving a warning. Olympus checks authority again before acting. The original organizer controls the signup post, recurring rule and temporary room.

## Move a response from Raid-Helper

1. The organizer opens **Bring my Raid-Helper RSVP**, enters the original Forever signup thread’s numeric event ID and reviews both titles, the UTC start and the counts. Confirm only the matching pair. This action does not send any messages.
2. Each raider opens the same tool on their own account. Check the displayed role or preference and select **Confirm my … RSVP**. Olympus rechecks the source immediately. An existing Olympus response, including a withdrawal, takes priority.
3. Use the ordinary roster controls to accept or bench raiders. A confirmed transfer records a preference only. Seat assignment, characters, loot and reminders never transfer implicitly. If the original thread is unavailable, the account has multiple entries or the preference is unsupported, use the normal signup. No name-based recovery is available.
4. **Disconnect this source** stops further transfers and preserves responses. The source is read through the [public event API](https://raid-helper.dev/documentation/api). No external roster is kept. A changed start invalidates the pairing. Confirmations do not edit Raid-Helper. Compare counts before freezing the old signup.

While signups are open, organizers can reopen **Bring my Raid-Helper RSVP** to compare the linked event. The comparison shows counts only. Among unique supported responses it separates locally eligible accounts still awaiting confirmation, existing Olympus replies including **No**, and accounts whose local eligibility could not be confirmed. Each raider still needs current Discord access and an available signup option. A pending count does not reserve seats.

Check duplicate and unsupported **rows** separately. Every row for a duplicated Discord ID is held. Review replies made before a time change and clear Yes/No or role differences. The comparison cannot resolve tentative replies or distinguish melee from ranged damage. Keep the member’s Olympus choice unless they change it themselves.

## Find missing replies between Olympus raids

Open the **upcoming date that needs replies** and select **Missing replies**. Choose one of the six nearest dates or select **Compare another raid** and enter the other Olympus event ID from **/raid list**. Both must be scheduled guild raids you created. Private charter dates are excluded.

Olympus starts with eligible accepted Yes seats for the other raid’s current start. Only people with **no reply** on the upcoming date appear by display name, 20 per page. A No or a reply before a time change still counts as a reply. Review earlier answers on the roster. Refresh the comparison if the roster changes or the three-minute paging window expires. Nobody is contacted or signed up.

## Publish upcoming raids

Set up a weekly or fortnightly series first. In **Recurring signup posts**, choose the preceding Sunday at noon Chicago time or a day offset and Chicago time. Review and confirm the first planned post. This covers **new dates created after confirmation**. Use **Signup post** individually for dates that already exist. Never enable competing schedules for the same raid. A missing or ambiguous clock time is skipped. Changing or stopping the series cancels outstanding automatic posts without retracting a completed post.

**Upcoming raids board** previews a single shared message in **#raid-announcements**. It includes eligible published guild dates with confirmed forum receipts. Confirm only if the venue should receive it. Pausing replaces the board with a pause notice. Check the original Discord message ID in the recovery form after an uncertain result. Never create a substitute message to clear a hold.

The scheduler checks one due signup post per five-minute cycle. Stagger simultaneous publications. A post over 30 minutes late is held. For the two current Raid-Helper raids keep Olympus publication off until the organizer has closed the original intake.

## Run the roster

- **Decide a seat** on the website under **Signups, assignments & waitlist**. Select **Roster decision** on the correct member’s row and choose **Save**. In Discord use **Assignments & waitlist → Choose a signed-up member → Set this signup’s officer decision**. If a save is unclear, refresh and check the current decision before submitting again.
- **Instance lockouts** lets the organizer choose an instance and UTC reset. Use HYJAL for Mount Hyjal or BD for Barrows Deep. Review overlapping reset windows for Yes signups, including possible conflicts where the character is uncertain. These are planning warnings. Confirm actual saves in game.
- **Temporary role & voice** is for the original organizer within 24 hours of a guild raid. Confirm a dedicated role alone or a role with a private room. Assignment follows eligible accepted Yes seats for the current date, up to 40, in small batches. Check status before relying on access. Temporary access never replaces PRIME, division or staff roles. If an erased signup leaves an unmatched holder, check the named temporary role against accepted seats, remove only confirmed stale assignments and review seat sync again.
- Automatic cleanup starts 15 minutes after the end or when the event is cancelled or moved. A moderator must review changed permissions, foreign holders, reused roles, room messages and uncertain Discord results. Deleting a temporary voice room can disconnect callers. Move any continuing conversation before the cleanup time. The bot must already have full channel visibility. The workflow cannot grant itself permissions.
- **Advanced templates** offers 10, 20 and 40-player starting points and portable OLY1 text. Choose a shared slot, compare the proposed limits, questions and icons, and confirm. The preview expires after ten minutes. Applying a template changes future scheduling choices only.

If an accepted seat is waiting, **Check my access** reads the organizer’s own current standing on both servers. An expired timeout no longer holds the seat. Current restrictions, unknown dates and missing membership still block access. The last batch count can cover up to four seats. It does not identify a person or promise an assignment. A current accepted Yes signup is still required. This private check makes no changes.

Wick adds a Quarantine restriction to new Forever rooms. Olympus recognizes the exact six denials for inviting, viewing, messaging, creating public and private threads and sending in threads. Leave that protection in place. Another role, any extra allowance or a changed restriction stops assignment and cleanup for review.

If a temporary assignment stops, reopen **Temporary role & voice**. Follow the displayed check for the organizer, member, original seat, role, room or receipt. For a temporary Discord read failure after setup, Olympus can schedule up to two further checks, each after about 90 seconds or at expiry if sooner. If the screen says a check is scheduled, wait for that result. A failed read never authorizes repeating an uncertain Discord write. For an unresolved hold, have a moderator inspect the original resources and audit log before using **Review seat sync** or **Review early cleanup**. Move callers out before confirming cleanup.

## Loot, logs and calendars

**SoftRes & Warcraft Logs** accepts public raid and report URLs only. Never submit private reports, API keys or organizer links. In **Compare external roster**, paste a SoftRes CSV with the header `ItemId,Name,Class,Note,Plus` or paste one full character name per line from the report. Comparisons flag missing and ambiguous names without editing loot, attendance or identity records. These are organizer-directed imports. Olympus does not sign in to either provider or upload your roster.

For native reserves, sign up Yes, declare a class and choose **Reserves & Gargul**. Enter one item ID for a verified character. Editing reminder preferences or questionnaire answers keeps your choice. Withdrawing or switching class or character clears it. Clear a previous choice before replacing it. Organizers export accepted reserves and paste the entire unchanged block into Gargul’s **/gl sr** import. Join numbered parts without added spaces. Verify every item in your client before importing, because one unknown ID can clear the list. The export requests hidden reserves. Check Gargul’s announcement and !sr settings, preserve existing plus-ones and keep the block private. If the export changed, discard all parts and start over. A reserve is a request, never a loot award.

Choose **My calendar** from the raid hub or open **Availability and raid preparation → My calendar** in the [planner](https://olympus.roachcouncil.com/#/community/raid-planner) to get the private seven-day .ics snapshot. Optional alarms are one day, one hour and 15 minutes before the raid. Import the file again after schedule changes.

## Before retiring the old schedules

The December 12 pilot confirmed a website seat decision after the route correction and one scheduled forum delivery without mentions. A single post does not establish that future dates will publish automatically.

1. Test a new date with consenting participants. Check a second account’s private confirmation, a full role, bench release, withdrawal, schedule changes and attendance on both surfaces.
2. Observe a newly generated date post once at its approved time. Compare the forum receipt with the thread and verify board updates.
3. Check the temporary role and room with an accepted member and an excluded participant. Confirm that a lost seat removes access and cleanup removes only this raid’s resources.
4. Check a real reserve in Gargul and an event with alarms in a calendar client. Compare authorized SoftRes and Logs inputs with the final roster.
5. Review unmatched responses for each original event. Keep both existing schedules active until organizers agree on one intake and one publisher for each future date. Keep the original records available for recovery. Removing an app or changing a subscription requires a separate owner decision.
