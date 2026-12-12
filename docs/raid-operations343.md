# Running a Forever raid in Olympus

Open **/raid hub** in Olympus Forever and choose the guild raid, or open it on the [Olympus calendar](https://olympus.roachcouncil.com/#/community/calendar) and expand **Signup, roster and organizer tools**. Choose **Raid operations**. The date and signups are shared. Private team events use their charter’s own permissions.

## Move a response from Raid-Helper

1. The organizer opens **Bring my Raid-Helper RSVP**, enters the original Forever signup thread’s numeric event ID and reviews both titles, the UTC start and the counts. Confirm only the matching pair. This action does not send any messages.
2. Each raider opens the same tool on their own account. Check the displayed role or preference and select **Confirm my … RSVP**. Olympus rechecks the source immediately. An existing Olympus response, including a withdrawal, takes priority.
3. Use the ordinary roster controls to accept or bench raiders. A confirmed transfer records a preference only. Seat assignment, characters, loot and reminders never transfer implicitly. If the original thread is unavailable, the account has multiple entries or the preference is unsupported, use the normal signup. No name-based recovery is available.
4. **Disconnect this source** stops further transfers and preserves responses. The source is read through the [public event API](https://raid-helper.dev/documentation/api). No external roster is kept. A changed start invalidates the pairing. Confirmations do not edit Raid-Helper. Compare counts before freezing the old signup.

## Publish upcoming raids

Set up a weekly or fortnightly series first. In **Recurring signup posts**, choose the preceding Sunday at noon Chicago time or a day offset and Chicago time. Review and confirm the first planned post. This covers **new dates created after confirmation**. Use **Signup post** individually for dates that already exist. Never enable competing schedules for the same raid. A missing or ambiguous clock time is skipped. Changing or stopping the series cancels outstanding automatic posts without retracting a completed post.

**Upcoming raids board** previews a single shared message in **#raid-announcements**. It includes eligible published guild dates with confirmed forum receipts. Confirm only if the venue should receive it. Pausing replaces the board with a pause notice. Check the original Discord message ID in the recovery form after an uncertain result. Never create a substitute message to clear a hold.

The scheduler checks one due signup post per five-minute cycle. Stagger simultaneous publications. A post over 30 minutes late is held. For the two current Raid-Helper raids keep Olympus publication off until the organizer has closed the original intake.

## Run the roster

- **Instance lockouts** lets the organizer choose an instance and UTC reset. Use HYJAL for Mount Hyjal or BD for Barrows Deep. Review overlapping reset windows for Yes signups, including possible conflicts where the character is uncertain. These are planning warnings. Confirm actual saves in game.
- **Temporary role & voice** is for the original organizer within 24 hours of a guild raid. Confirm a dedicated role alone or a role with a private room. Assignment follows eligible accepted Yes seats for the current date, up to 40, in small batches. Check status before relying on access. Temporary access never replaces PRIME, division or staff roles. If an erased signup leaves an unmatched holder, check the named temporary role against accepted seats, remove only confirmed stale assignments and review seat sync again.
- Automatic cleanup starts 15 minutes after the end or when the event is cancelled or moved. A moderator must review changed permissions, foreign holders, reused roles, room messages and uncertain Discord results. Deleting a temporary voice room can disconnect callers. Move any continuing conversation before the cleanup time. The bot must already have full channel visibility. The workflow cannot grant itself permissions.
- **Advanced templates** offers 10, 20 and 40-player starting points and portable OLY1 text. Choose a shared slot, compare the proposed limits, questions and icons, and confirm. The preview expires after ten minutes. Applying a template changes future scheduling choices only.

## Loot, logs and calendars

**SoftRes & Warcraft Logs** accepts public raid and report URLs only. Never submit private reports, API keys or organizer links. In **Compare external roster**, paste a SoftRes CSV with the header `ItemId,Name,Class,Note,Plus` or paste one full character name per line from the report. Comparisons flag missing and ambiguous names without editing loot, attendance or identity records. These are organizer-directed imports. Olympus does not sign in to either provider or upload your roster.

For native reserves, sign up Yes, declare a class and choose **Reserves & Gargul**. Enter one item ID for a verified character. Editing reminder preferences or questionnaire answers keeps your choice. Withdrawing or switching class or character clears it. Clear a previous choice before replacing it. Organizers export accepted reserves and paste the entire unchanged block into Gargul’s **/gl sr** import. Join numbered parts without added spaces. If the export changed, discard all parts and start over. A reserve is a request, never a loot award.

Choose **My calendar** from the planner or raid hub to get the private seven-day .ics snapshot. Optional alarms are one day, one hour and 15 minutes before the raid. Import the file again after schedule changes.

## Before retiring the old schedules

Test with a separate organizer-owned raid. Confirm website and Discord agree on a signup, organizer decision, schedule change and withdrawal. Review a publication and its receipt, verify voice access and cleanup with consenting participants, compare the loot export in the installed addon and confirm attendance. For each old event, keep existing signups open until the organizer has checked any unmatched responses. Agree on one intake and one publisher for each future date before disabling the corresponding vendor schedule. Retain the originals until that decision. Removing an app or changing a paid subscription is a separate owner action.
