# Run a Forever raid on Olympus

For a guild raid, open [Olympus raid planning](https://olympus.roachcouncil.com/#/community/raid-planner) and expand **Signup, roster and organizer tools → Raid operations**. In Olympus Forever use `/raid hub`, select a date and open **Raid operations → More tools**. Each organizer should use their own signed-in account. The website and Discord share the same calendar and responses.

## Set up the next raid

1. [Save a creation profile](raid-profiles349.md) for a reusable setup. Review the time zone, signup deadline, class targets and seating rules when creating a new date. A profile carries no signups.
2. Open **Series and signup status**. Compare the next calendar date, the planned publication time and actual posting receipts. Use **Recent dates** for the previous eight. A generated date alone does not mean a signup was posted.
3. Check the original Raid-Helper schedule before switching on **Recurring signup posts**. A matching title and time on another scheduled guild raid can hold generation. Resolve the conflict with the original organizer. A paired date blocks an Olympus signup post, and an Olympus publication claim blocks pairing. After a date moves, open **Bring my Raid-Helper RSVP** and choose **Disconnect this source** to release the previous pairing. This preserves replies. A separate future date still needs the organizer to check the original schedule.
4. Optionally [publish one native Discord event](raid-native349.md). This creates a visible listing in Forever. Interested raiders still need an Olympus RSVP.
5. [Set an archive deadline](raid-archive349.md) for the Olympus signup thread, or set a rule for future posts. Notices stay in **#raid-announcements**. Signups stay in **#raid-signups**.

## Exchange an RSVP file

Open **Import or export my RSVP**. Save your JSON on the website or copy it from Discord. For a first response, a local tool can change only `choice` to `tank`, `healer`, `melee`, `ranged`, `tentative`, `bench` or `absent`. Keep the other four values exactly as exported.

```json
{"format":"olympus-rsvp-v1","startUtc":"2027-01-09T02:00:00Z","revision":1,"reference":"example-only","choice":"healer"}
```

The reference belongs to one account and occurrence. Keep the file private. It contains no login credential. Import it on the same date and account, review the proposed response, then confirm within two minutes and before signup closes. A schedule or access change can invalidate a preview. Download a fresh copy if needed. A successful import creates one reply. The organizer decides seats. Use normal signup controls to change an existing response.

For an existing paired signup choose **Bring my Raid-Helper RSVP**. Only the matched Discord account can confirm its response. Never use a name match to assign that seat.

## Work with other tools

Use **Compare external roster** for a SoftRes CSV with header `ItemId,Name,Class,Note,Plus` and one record per line. Double-quote fields containing commas and double any embedded quotes. For Logs, provide a list of complete character names, one per line. Choose a local file on the website or paste text. Review ambiguous names with the raider. A comparison changes no attendance, points or signup. Use the existing Gargul export, calendar downloads and private subscription controls for outbound files. No external write endpoint, automatic upload or outbound webhook delivery is enabled by this release.

## Before retiring Raid-Helper

Keep the two original schedules running during acceptance. Use a separately labelled test series. Check a real generated date, its single published thread and receipt, the archive result and the following date. Check a native listing in Discord before relying on scheduled updates. Have a second consenting member confirm a transferred response, try the event role and withdraw before relying on multi-member behavior. Check actual file imports with the organizers’ clients. Only then agree on the final date and owner for switching off each old schedule. Keep the original attendance and signup records.
