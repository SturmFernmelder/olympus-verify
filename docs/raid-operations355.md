# Forever raid workflows

On the signed-in [Olympus calendar](https://olympus.roachcouncil.com/#/community/calendar), select a guild date and open **Signup, roster and organizer tools → Raid operations**. In Olympus Forever use **/raid hub**, select that date and choose **Raid operations**. Use **More tools** to page through the private controls. Your permissions and the date determine which actions are available.

The following table maps the last 21 actions to their Olympus counterparts. Each row describes the specific workflow and its limits. Keep both weekly Raid-Helper schedules in place during acceptance. Test public posts only on a separate authorized date.

| Raid-Helper action | Where to go in Olympus | What to check |
| --- | --- | --- |
| /advanced show | Advanced raid settings | Compare effective event settings and shared defaults. |
| /advanced set | Review raid overrides | Preview a date-specific language, roles, trigger, alerts and maximum number of specs. |
| /advanced reset | Review reset | Restore one field or all five. Editing this date never changes other dates. |
| /apikey show | Forever calendar API | Check your organizer key fingerprint and expiry. A private bearer is visible once, at issuance. |
| /apikey refresh | Forever calendar API | Confirm rotation, then use the replacement in your client. Access is read-only and checked on each fetch. |
| /custom specs | Roster categories and Signup by category | Select a primary spec and up to two alternatives within the date's limit. Alternate specs do not consume seats. |
| /embed create | Live raid card | Review title, counts, color, order and signup controls, then publish one event card. |
| /embed edit | Apply preview to this card | Change the design of the same Olympus-owned announcement. |
| /mirror | Live raid card | Connect the original forum signup and the announcement. Both use the same response ledger. Check counts after the next scheduled refresh. |
| /recover reactions | My temporary role | An accepted raider who lost a ✅ can explicitly restore their own temporary request. No other user can assert that choice for them. |
| /reminders | Raid reminders | Review up to four lead times. Check delivery status or stop pending notices. Existing one-hour consent is independent. |
| /rollgenerator | Dice & seat draw → Roll privately | Enter `voice 2` as an organizer to preview a two-person draw from accepted Yes seats in your current voice channel. Confirm after everyone joins. |
| /settings language set | Forever raid defaults, Advanced raid settings or My raid preferences | Use one of 13 languages for RSVP choices, signup help and absence controls. Officer tools remain in English. |
| /settings notification_roles set | Raid notification defaults | Set the eligible follow-up roles. A date can narrow the approved set. No role grants or mass mentions. |
| /settings notification_settings set | Advanced raid settings and Calendar & API keys | Choose a trigger and lead times. Participants opt into adaptive calendar alarms. |
| /settings remove_reactions set | My temporary role | Choose **Save my current choice and clear my ✅** to commit your preference and remove your reaction automatically. Other people's reactions stay intact. |
| /softres | SoftRes bridge | Import one personal reservation with review, compare roster files, link a public raid, or export SoftRes and Gargul data. Third-party writes remain off. |
| /sort | Upcoming raids board and Live raid card | Change date order on the board or role order in a card. Existing Discord messages keep their original positions. |
| /webhooks set | Forever webhooks | Review the fixed deployment receiver or prepare the setup offline. Each event also needs approval. |
| /webhooks reset | Forever webhooks | Invalidate authorizations and leave delivery off. |
| /webhooks refresh-key | Forever webhooks | Rotate the signing generation. Existing approvals require another review. Use the offline test vector to verify a client. |

See [raid preferences](raid-preferences355.md), [cards and reminders](raid-cards355.md) and [integrations](raid-integrations355.md) for limits and examples.

## Temporary roles and draws

Only an accepted Yes seat for the current start can opt in. In reaction mode use ✅ on the original signup or make a private choice. A saved private choice takes priority until the resource mode changes. To withdraw it, return to **My temporary role**. A failed reaction cleanup does not undo a saved choice. Check the original post before removing a remaining ✅ yourself. No one can recreate a deleted reaction on another person's behalf.

Voice draws check the organizer and eligible seats in Olympus Forever on preview and again on confirmation. A changed pool, an unreadable voice state or an expired confirmation requires a new preview. The one-draw limit per start is shared with regular seat draws. The receipt stores the drawn seat positions and a count, without a voice channel ID or list of listeners. A changed roster hides the names. No loot, seats or points change.

## Message cleanup

Each approved public post has a separate delivery record. If Discord does not confirm delivery, use the original message ID to check it. Do not publish another copy. When the organizer requests erasure or the date expires, known posts enter the existing Discord cleanup process. Delivery and deletion outcomes that cannot be verified stay open for moderator review.

## Retirement decision

Use a separate guild date to test the organizer and participant flows. A successful single-account preview does not establish multi-member acceptance. Before stopping any real schedule, have a consenting raider confirm a transfer, exercise a temporary role, withdraw and verify the final roster and access. Check imported files with the actual clients used by organizers. Run one complete raid through attendance and archival. Agree on a cutover date and verify that each future raid has exactly one publisher. Keep subscription and webhook credentials out of screenshots, exports and shared logs.
