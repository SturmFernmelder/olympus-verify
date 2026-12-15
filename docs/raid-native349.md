# Show a raid in Forever’s Discord Events list

Use this for a guild raid you created. On Discord, open **/raid hub**, choose the occurrence, then **Raid operations → More tools → Discord Scheduled Event**. On the [website](https://olympus.roachcouncil.com/#/community/raid-planner) open the same raid and choose **Raid operations → Discord Scheduled Event**.

1. Choose **Preview Discord event** on an upcoming, unpaired guild date. Private charter dates and dates already connected to Raid-Helper are excluded. Check the title, start in UTC, duration, location and signup instructions. Everyone in Forever can see this listing. Keep private information out of the title.
2. Choose **Confirm publishing in Forever** within three minutes. Check **Open Discord event** after the bot confirms the same listing in Discord. This single occurrence uses the existing Olympus calendar. The operation leaves both weekly schedules, forum posts and notices alone.
3. Raiders open **/raid hub → Open event by ID** using the ID in the event description to submit an RSVP. Discord’s **Interested** is a reminder choice only. It never grants a seat or role. Discord may notify interested users. Olympus sends no DMs.

The scheduler checks one changed listing per pass. Edits to the public raid title, time or duration update that same upcoming listing. Keep links, mentions and private information out of the title. Olympus leaves private notes and signup details out of the listing. Changes to the creator’s account or access, conflicting listings, or an unsafe title can pause automatic edits. Resolve the issue and choose **Review update and resume** to continue.

A cancelled Olympus occurrence closes the linked listing while authority remains current. To end only the Discord listing choose **Review cancellation in Discord** or **Review ending the active event**, then **Confirm ending in Discord**. This is final for the listing. The Olympus date and its responses remain unchanged.

## When Discord accepts a change

Olympus checks the exact event again after each successful write. If that read is temporarily unavailable or still shows the approved previous version, the scheduler can make one more read on a later pass. Wait for that result before intervening. This applies only after a complete matching Discord success response. A missing write response, failed second check or conflicting listing still needs manual inspection. No confirmation attempt can send an edit or create an event.

## When a check stops

- Check the original listing before retrying. A matching title and start, an existing raid reference or a full Events list can prevent publication.
- An uncertain delivery blocks repeat creation. Use **Read back original Discord event**. After an interrupted request, allow up to three minutes for that choice to appear. Recovery checks the bot’s identity, event marker, type, title, location and times. Review again to resume automatic updates. If the original is missing or was edited directly, ask a moderator to compare the original Discord record and audit log. Do not create a duplicate.
- The bot needs guild-level **Create Events** for new listings. It checks for moderator holds and never changes its own permissions. Discord [starts and ends external events automatically](https://docs.discord.com/developers/resources/guild-scheduled-event#guild-scheduled-event-status-update-automation) and [documents the permission requirements](https://docs.discord.com/developers/resources/guild-scheduled-event#permissions-for-events-with-entity_type-external).
