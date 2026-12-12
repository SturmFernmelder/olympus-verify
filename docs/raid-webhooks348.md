# Signed outgoing raid webhooks

Olympus can send an aggregate snapshot for one Olympus Forever guild raid to one receiver selected by the deployment owner. Each raid starts disconnected. A new occurrence has its own ID and needs its own approval. Private team dates, individual RSVPs, personal calendar keys and Discord webhooks are outside this service.

## Operator setup

Leave the feature off until the receiving service is ready to verify signatures, reject replay and safely store the latest snapshot. This feature requires no new database or Discord permissions.

| Worker setting | Requirement |
| --- | --- |
| `RAID_WEBHOOK_ENABLED` | Only the exact string `on` enables the receiver. Remove it or set it to `off` to stop new sends. |
| `RAID_WEBHOOK_URL` | One exact HTTPS URL on a controlled DNS host. Use the default TLS port and a canonical path, such as `https://hooks.example.org/raid`. Use no credentials, query, fragment, redirects or Discord endpoints. |
| `RAID_WEBHOOK_SECRET` | A dedicated random 32-byte key encoded as 64 lowercase hex characters. Generate and provision this through the secret stores of the Worker and receiver. Keep it independent of Discord, site and verification credentials. |

The receiver stays off if any of these settings is absent or invalid. Keep secrets out of source, ticket comments, screenshots, client forms and Discord. Treat the URL as configuration only. Authentication belongs in the signature. Use a separate key and destination for each environment.

When replacing a compromised key, turn sending off, invalidate the previous key at the receiver and provision a fresh shared secret on both sides. Enable sending again, then ask organizers to review each affected raid. Changing the URL or shared secret invalidates earlier consent. Switching off and on with the same configuration can leave an existing subscription intact if no background check ran while disabled. Use **Revoke webhook** to stop an individual subscription permanently.

## Organizer controls

1. Open the relevant Forever guild raid on the website or through `/raid hub` in Discord. Choose **Raid operations** and **Signed raid webhook**.
2. As the original organizer, choose **Enable for this raid**. Review the scope and confirm within three minutes. A preview sends nothing.
3. Return to the tool to see the next check and most recent delivery ID, time and acknowledgment. The background queue handles one due raid per turn, so delivery can take several minutes. Changes between checks coalesce into one current snapshot.
4. Choose **Rotate event key** to derive a new event signing key, **Review & resume** to approve the current receiver after a hold, or **Revoke webhook** to stop future checks. Confirm the selected action. An in-flight request can still arrive.

The Worker rechecks the organizer’s account, current server memberships, permissions, event and privacy state before sending. Removing organizer access cannot transfer the subscription. Unchanged snapshots are skipped, including after rotation or resumption. Acknowledged cancellation or end closes monitoring. Receipts normally expire within a day after the raid ends or earlier if the event retention period ends.

## Receiver contract

Handle an HTTPS POST with `Content-Type: application/json`. Capture the exact UTF-8 request bytes before parsing. The version 1 snapshot contains only these fields.

| Field | Value |
| --- | --- |
| `version`, `type` | Integer `1` and string `raid.snapshot` |
| `eventId`, `revision` | Opaque 22-character event ID and integer calendar revision |
| `status` | `scheduled`, `cancelled` or `ended` |
| `startsAt`, `endsAt`, `signupClosesAt` | Unix seconds in UTC. A paused signup uses the pause time. Treat zero as closed. |
| `capacity` | Integer or `null` for no fixed capacity |
| `accepted`, `bench` | Current eligible Yes signups for this start with the corresponding organizer decision |

Counts can change without a calendar revision change. Never key deduplication on the revision alone. The body excludes titles, names, Discord IDs, notes, credentials and links.

### Verification

1. Require exactly one value for each listed header. Read `X-Olympus-Timestamp` as decimal Unix seconds and enforce a short clock tolerance, for example five minutes on either side of receiver time. Both `X-Olympus-Key-Id` and `Idempotency-Key` must match `^[A-Za-z0-9_-]{22}$`.
2. Bound the body size before parsing. Validate `eventId` against the same 22-character pattern. Treat it as untrusted until the signature passes.
3. Compute the signature below using the root secret from your own secret store. All punctuation in the quoted strings is literal. The intermediate key is raw binary.
4. Require `X-Olympus-Signature` to equal the expected value in constant time. Reject unknown versions, unexpected field types, duplicate fields or invalid signatures before writing anything.
5. Atomically record the delivery ID and apply the snapshot. Retain seen IDs for at least the entire replay window. A repeated valid delivery ID with identical contents can return success without applying it twice. Reject conflicting contents. Ignore older revisions or timestamps that would replace newer state.

```text
root = hex_decode(RAID_WEBHOOK_SECRET)
kid = header("X-Olympus-Key-Id")
id = header("Idempotency-Key")
ts = header("X-Olympus-Timestamp")
key = HMAC_SHA256(root, UTF8("olympus.raid.v1." + eventId + "." + kid))
mac = HMAC_SHA256(key, UTF8(ts + "." + id + ".") || exactBodyBytes)
expected = "v1=" + base64url_without_padding(mac)
```

Here `||` concatenates bytes. The generation ID is public. Rotating it changes the derived key for subsequent dispatches. If the root key is compromised, replace it at both ends.

### Delivery and recovery

Return a 2xx response only after committing the snapshot or durably queuing it. Aim for a response within four seconds. Olympus ignores the response body and never follows redirects.

A persisted claim prevents concurrent sends of the same snapshot. A timeout, redirect, non-2xx response or crash can leave the outcome uncertain. Check the receiver’s delivery ledger against the displayed ID. Acknowledgment records transport success only. It cannot prove downstream processing. Olympus does not blindly replay uncertain snapshots. If still pending after investigation, revoke the subscription and review it again. Use a later changed snapshot to reconcile current state. No member is contacted by this workflow.
