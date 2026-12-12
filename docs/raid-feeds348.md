# Subscribe to your private raid dates

In Olympus Forever, open `/raid hub` and choose a guild raid. On the [Olympus calendar](https://olympus.roachcouncil.com/#/community/calendar), open a guild raid and expand **Signup, roster and organizer tools**. On either surface select **Raid operations → Calendar & API keys**.

Your keys cover your own upcoming guild RSVPs across raids. Even an organizer sees only their own dates through these feeds. Each key grants read access to anyone who holds it. Keep both keys private, including the entire calendar address.

## Connect a calendar

1. Choose **Create Calendar key**, then **Confirm create**. Copy the full HTTPS address from the private result. On the website use **Select private key** and copy it within one minute.
2. In a trusted calendar app, choose **Subscribe by URL** or **From URL**, paste the address and choose a private calendar. A file import is a snapshot and will not refresh.
3. Compare a known Yes or Tentative date to your Olympus RSVP. Your calendar app controls its own refresh schedule. Use Olympus to check late changes, assignments and cancellations.

The calendar service you choose can store the whole address and the dates. Avoid public calendars, forwarded links, screenshots, browser history and shared clipboards. Choose **Hide now** on the website once you have saved the key.

## Connect a read-only client

Choose **Create RSVP API key**, then **Confirm create**. Save the key in your client's secret store. Use HTTPS GET with the following request shape. Replace the placeholder privately.

```http
GET /api/raid-rsvps HTTP/1.1
Host: olympus.roachcouncil.com
Authorization: Bearer <your-private-api-key>
```

Keep the key out of URLs, source code, command history, diagnostics and client logs. The API accepts the bearer header only. The calendar uses its own subscription URL. Neither key can change a signup, allocate a seat, post to Discord or access the other feed.

## Know what the app receives

- Both feeds return scheduled guild dates starting in the next 30 days where your current RSVP is **Yes** or **Tentative**. The response can be empty. An RSVP alone does not establish a roster seat.
- A private team date, another member's signup, an old reply to a rescheduled date, a withdrawn response, a cancelled raid and a past date are excluded. An old date can remain visible in a client until it refreshes.
- Calendar entries use UTC, an opaque identifier, a private classification and a generic summary such as **Olympus raid (Tentative)**. The JSON object contains a `raids` array. Each entry has `uid`, `startUtc`, `endUtc`, `updatedUtc` and `rsvp` (`yes` or `tentative`). Event titles, notes, character names, Discord identifiers and attendee lists stay out of the feed.
- More than 128 matching dates triggers a temporary refusal to prevent an incomplete calendar from replacing a complete one. A client should preserve its last successful snapshot on an error and mark it stale. On HTTP 503, respect `Retry-After` if supplied and retry later. On HTTP 404, check the exact address, current membership and key status before replacing the key.

## Rotate, revoke or migrate

**If there is no accessible raid**, sign in to the Olympus website and sign out while connected. A successful server sign-out advances your account version, immediately invalidating **both** feeds and other web sessions. Closing a tab or clearing cookies locally cannot revoke access. If the sign-out request failed, sign in again and repeat it. Check that a client using an old key gets HTTP 404. A client may keep copies of earlier dates.

Return to **Calendar & API keys** to see each key's status and UTC expiry. Each key lasts 30 days from issuance. Loading the feed does not extend it. Existing keys cannot be displayed again.

- **Rotate** the affected key before expiry, if you lose it, or if a copy may have leaked. Confirm the replacement and update the address or secret in every trusted client using that feed. The previous key stops working immediately. Replacing one feed leaves the other alone.
- **Revoke** a key you no longer use and confirm the action. Remove the subscription and cached data from the external client too. Revocation prevents future reads and cannot recall downloaded copies.
- Each new key uses 256 random bits. Olympus stores a SHA-256 digest and a server-side signature bound to the account, site, scope and expiry. Signed create, rotate and revoke confirmations expire after two minutes. Each read checks the original account, current Discord access in Olympus Forever and Asmongold, verification and privacy status. An account or security change can invalidate a key early. Account erasure clears these credentials.
- For a Raid-Helper transfer, first [review the paired event](raid-operations343.md) and confirm your own RSVP in Olympus. Subscribe separately and compare dates and time zones after your calendar refreshes. A subscription does not import replies, move seats, migrate schedules or disable Raid-Helper. Organizers should keep existing schedules in place until the replacement dates, replies and publication have been checked.
