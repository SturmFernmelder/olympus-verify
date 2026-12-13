# Schedule from a creation profile

A Forever organizer can keep ten private setups and reuse them on both Discord and the [Olympus planner](https://olympus.roachcouncil.com/#/community/raid-planner). Start from a guild raid you created. Private team raids and cancelled events are excluded.

- **Discord** — Run `/raid hub`, open your raid, then choose **Raid operations → More tools → Creation profiles**.
- **Website** — Open your raid and expand **Signup, roster and organizer tools → Raid operations → Planning and publication → Creation profiles**.

## Save or replace a setup

1. Choose **Save or schedule from profile**. Enter a profile number from 1 to 10 and a private name, such as **Friday farm**. Leave **Schedule** blank.
2. Check the proposed title and optionally supply a replacement and fresh guild notes. The old raid’s notes are excluded. Use public text without links, mentions or credentials.
3. Review the duration, capacity, role and class targets, automatic seating or manual assignment rules, signup questions, icons and deadline. Choose **Save profile** or **Replace profile** for the intended number. Replacing a slot leaves existing raids intact.

The numbered list belongs to you. Open a profile to inspect it, or choose **Review deletion** and then **Delete this profile**. Profiles expire one year after saving. Your latest save or scheduling preview lasts up to three minutes. A newer preview in either client replaces it. Private setups and drafts are included in your account copy and cleared on account erasure.

## Share a setup with another organizer

1. Open **Raid operations → Import or export a raid profile** in the same section as **Creation profiles**. Choose **Export** for the saved slot. On the website, download the JSON file. In Discord, copy just the JSON from the private reply.
2. Review the title, guild notes and signup questions. Remove anything private before sharing the file yourself. The export omits your private slot name and number, organizer, start date, event and account IDs, participants, answers, permissions, reminders and post destinations. Each downloaded copy stays with its holder, including after account erasure.
3. The receiving organizer opens the same tool on one of their own guild raids. Choose a slot from 1 to 10, supply a new private name, then load the file on the website or paste the JSON into Discord. Choose **Preview profile import**.
4. Review the complete setup and any existing profile named for replacement. Confirm **Save profile** or **Replace profile**. Imported profiles are independent. Later edits stay in that organizer’s account. Return to **Creation profiles** to schedule a date.

The file format is `olympus-raid-profile-v1`. A UTF-8 file must fit the 3,900-character form. Duration and signup lead time use whole minutes. A lead of zero closes signups at the start. Class and specialization goals use entries such as `priest/holy=2`. Automatic seating limits travel with the setup. Unicode icons travel as text. Custom icons use their Forever name and animation flag. If an icon is missing, ambiguous or restricted, choose an available icon or use Unicode before sharing. A raw Discord emoji ID cannot be imported.

## Schedule one date

1. From any of your retained, uncancelled guild raids, return to **Creation profiles**. Enter the saved number, leave the name blank, and enter a future time such as `2027-01-08 20:00 America/Chicago` or `2027-01-09 02:00 UTC`. Choose an unambiguous time within a year with the signup deadline still ahead.
2. Leave the title and notes blank to keep the defaults. Enter replacements for this date only or put `-` in the notes field to clear the notes.
3. Check the displayed UTC start and signup cutoff. Choose **Create this guild raid**. Find it on the calendar or use **Open event by ID** in `/raid hub`. If the response is lost, check `/raid list` before trying again. Each profile number can create one raid per start time. Another scheduled guild event with the same title at the same start also blocks a duplicate.

The new raid starts without participants, answers, assignments, points, access grants, manual signup pauses or recurrence. Calendar creation sends no invitation, announcement, reminder or signup post. Review those actions separately on the new event.
