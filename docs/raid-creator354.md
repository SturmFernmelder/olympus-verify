# Raid creation and presentation in Forever

Open a guild raid you organize, then **Raid operations** on the website or through Discord’s `/raid hub`. A charter team uses its own calendar. The organizer needs current access whenever confirming a change.

## Schedule one raid

In Olympus Forever, open **/raid hub → Schedule a raid…**. Choose a zone from the list or select **Search zones…** and search for a city such as Chicago. Select the result, then **Use zone…**. **Save zone** also updates your personal raid preferences for a year. Changing this setting does not reschedule existing events.

Enter a local start such as `2027-01-08 8:00 PM` or `2027-01-08 20:00`. Check the named zone and the Discord timestamp in the private preview. **Change zone** keeps your wall time and other inputs. If a clock change repeats an hour, pick the earlier or later instant. If the clock skips that time, choose another time. **Confirm raid** adds the date to the calendar. Publication and reminders remain separate.

The direct **/raid schedule** and **/event create** shortcuts also preview local times with your default zone. Existing explicit-offset inputs keep their original behavior. A template or copied setup displays its own editable time zone before submission. For an hour that repeats, append `first` or `second` in that form. Each participant sees the raid through Discord’s local timestamps.

## Quick raid creator

Select **Quick raid creator**. Start blank, choose one of your ten private profiles, or choose a configured shared starter. Review a line such as

```text
2027-01-08 20:00 America/Chicago slot=pickup min=90 cap=20 roles=2/4/14 lead=30 | Temple | Bring elixirs
```

The numbers after `roles=` are tank, healer and damage targets. The last option closes signup 30 minutes early. Omit the slot to start blank. Use `slot=1` through `slot=10` for a saved profile. **Advanced templates** manages the shared progression, farm and pickup starters.

Confirm your latest preview within three minutes. If the source has changed, preview again. The new date starts with no signups, announcements or reminders. If the response was lost, check the calendar before trying again.

For a series, open **Recurring series** and set the local date, time zone and interval. On the website choose daily through every 24 days. In Discord enter `10d` for ten days or `2` for two weeks. A missing or ambiguous local time is skipped. Recheck recurring signup publication whenever changing the series.

## Organize the roster

Use **Roster categories** to preview and confirm a personal heading and up to 16 groups. Choose **Show class and spec keys** for supported spellings.

```text
Title = Progression crew
Front line = warrior/protection, paladin/protection, druid/feral-combat+tank
Clerics = priest/holy, paladin/holy
Support = role/healer
```

Use **Roster explorer** to filter and sort. The first match determines order. A player can count in multiple groups. Categories preserve the original class, specialization, role and seat. In **Raid card designer**, include `G` for category totals and choose **Add to my cards** to reuse one of eight layouts. Reopening a layout uses the selected raid’s current roster. Anonymous layout exports omit your group names and heading.

## Offer signup labels to players

1. Save a heading and named groups in **Roster categories** on an upcoming guild date you created. Review the saved labels for private information. Choose **Review sharing signup labels**, then **Share labels on this date**. This offers the heading, group names and mapped roles, classes and specs to guild participants on that one date. Drafts and layouts stay private. You can share the list with up to eight future dates.
2. A player opens **Raid operations → Signup by category** in Forever or the signed-in planner. Choose a group such as **Support** and inspect the standard healer role. Review and confirm your own first reply. Normal capacity and eligibility rules apply. This menu cannot replace an existing reply or grant a seat.
3. Reopen the category list with a current Yes or Tentative reply. Choose **Clerics** and the intended class and spec. Review the exact replacement before confirming. A class change clears your existing reserve and seat rules can recalculate your place. To change your combat role, use the usual signup controls first.
4. To remove the list from one date use **Review hiding signup labels**. Saving an edited category list stops sharing on all dates. Review and share it again on the intended dates. Editing an event also requires a fresh share. Existing replies and declarations remain.

The heading and labels apply inside this optional signup menu. The standard calendar and signup controls keep their names and canonical choices. Each participant can declare one class and specialization. This tool cannot create game classes, assign permissions or publish a Discord post.

## Publish one upcoming raids board

In **Upcoming raids board**, preview plain text or a gold, blue or green embed. Optionally show accepted Yes seats, sort the next eight published dates by title, or add an **Organizer templates** button. The button opens private creation controls after fresh organizer and original message checks. Only confirmed publication or update changes the single board in #raid-announcements. Signup posts stay in #raid-signups. A missing receipt requires checking the original message before resuming.

## Change the bot's appearance

Only the bot owner can open **Forever bot appearance**. The website crops a local PNG, JPEG or WebP into a square avatar or 5:2 banner. Review sends one compressed still frame. Confirm within two minutes. In Discord supply the same static, metadata-free WebP, up to 11,700 bytes, encoded as base64 in up to four fields. Use the signed confirmation with the identical bytes. This changes only the bot profile in Forever. If the readback is uncertain, inspect Discord before acknowledging it.
