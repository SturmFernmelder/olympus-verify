# Forever raid integrations

Open a retained guild raid in Olympus Forever, then **Raid operations**. The website planner and private Discord tools use the same checks. Team-only dates stay outside these integrations.

## Forever calendar API

A current organizer can choose **Create my server key** or **Refresh my server key**, review the scope and confirm. Save the private bearer in a trusted client immediately. Opening the panel again displays its fingerprint and expiry. Losing the key requires rotation. **Revoke my server key** ends that grant. Administrator access does not reveal another person’s key.

Send `GET https://olympus.roachcouncil.com/api/raid-rsvps` with `Authorization: Bearer <private key>`. Never put this key in a URL, chat or screenshot. Each server key is personal and read-only. Rotation and revocation leave that organizer’s personal RSVP and calendar subscriptions alone. Signing out invalidates the grants. An active key expires in 30 days and each read checks the holder’s current organizer and guild access.

The JSON `raids` array covers the next 30 days of scheduled, unexpired guild events. A row has a holder-specific `uid`, `revision`, `startUtc`, `endUtc`, `updatedUtc`, `signupClosesUtc`, `rsvp` set to `scheduled`, `capacity`, `accepted` and `bench`. Seat counts include current eligible Yes replies at that start. A rescheduled event needs new replies. This feed omits titles, roster names, Discord IDs, notes and team-only events. More than 128 dates returns HTTP 503 to avoid a truncated schedule.

In **Calendar & API keys**, a player can choose **My calendar with adaptive raid alerts**. This calendar covers personal Yes and Tentative replies. On each fetch it checks the date’s alert settings, the player’s response, seat, raid role and any applicable Discord role. Calendar clients choose when to refresh and present reminders. Selecting a different calendar mode replaces the existing personal calendar key.

## Forever webhooks

Delivery stays off. Only the configured owner can prepare or reset the server setup, refresh its signing generation, or inspect its status. The offline test vector signs a fictitious snapshot using 32 zero bytes. Production rejects this test key. Exporting the vector makes no request.

When an approved HTTPS receiver is available, the deployer must configure `RAID_WEBHOOK_URL`, `RAID_WEBHOOK_SECRET` and `RAID_WEBHOOK_ENABLED` through the authorized secret and release process. The signing root is 32 random bytes represented as lowercase hexadecimal. Never enter an endpoint or key into Discord or a website form. The owner must review the exact deployment configuration, select **Set approved receiver** and confirm. Each original organizer must separately authorize their own **Signed raid webhook**.

Changing the endpoint or deployment signing root requires a new server setup. **Refresh signing generation** invalidates previous event approvals. Each organizer must review again to resume with a fresh event key. **Reset server webhooks** disables new deliveries until another owner setup and event review. A dispatch already underway may finish. Ambiguous deliveries remain held and require inspection.

A receiver derives the event key with HMAC-SHA256 over UTF-8 `olympus.raid.v1.<eventId>.<X-Olympus-Key-Id>` using the raw signing root. With that raw 32-byte result, authenticate the UTF-8 timestamp, period, delivery ID, period and exact request body. Compare `X-Olympus-Signature` with `v1=` followed by the unpadded base64url digest. Use `X-Olympus-Timestamp` and `Idempotency-Key` to enforce timestamp freshness and deduplicate deliveries. The offline vector intentionally uses a fixed historical timestamp. Never allow its root on a real receiver.

## SoftRes bridge

- Choose **MINE** and paste a SoftRes CSV headed `ItemId,Name,Class,Note,Plus`. Leave notes blank and Plus at zero. If the file contains several people, supply your exact verified character. Choose only one item for that character. Verify the class and item ID before confirming. A Yes reply and a declared class are required before the signup cutoff.
- An organizer can **LINK** a public SoftRes raid page after review. Enter `CLEAR` to disconnect. A shared link can be opened by the raid’s viewers. Keep organizer tokens and private URLs out.
- Organizers can select **Export accepted SoftRes CSV** or **Export to Gargul**. Only accepted, current, verified choices are included. Compare the file with **COMPARE** to identify differences. The comparison cannot award loot, import another person’s reserve or assign a seat.

The form accepts up to 4,000 characters. The bridge works through files and approved public links. It does not create remote raids or modify any external service. Confirm compatibility with a real organizer’s client separately.
