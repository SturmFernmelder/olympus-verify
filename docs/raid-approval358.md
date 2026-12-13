# Raider approval notices

When a reviewer accepts a Raider application for a trial, Olympus posts one generic update for the applicant in **#olympus-notices** on Asmongold's Discord server. Only that Discord account is mentioned. The post contains no decision, character name, notes, reviewer identity, role, or team details. The bot never sends a DM.

## What applicants should do

1. Select **My next steps** in the notice or run `/verify-status` in Asmongold's server. Both give a private reply based on your own current account. Someone else clicking the same button gets only their own information.
2. Contact an officer privately or open a support ticket. Give your current character name, any former name, realm and current guild. Ask for an OLYMPUS PRIME invitation if you need one. If your Raider trial is active, ask the officer to confirm the Discord Trial role. No in-game rank change is required.
3. After a recorded Raider trial pass, ask the officer to confirm the Discord Raider role. If you see only an application decision, ask for your current trial status first. A historical Raid Leader applicant must confirm the appointment, team and schedule with High Council before requesting the Discord role.
4. In Olympus Forever, open `/raid hub` → **Raid teams** and choose your team. Check the charter for a seat offer and **Team calendar** for private invitations. For guild dates, sign up and select **My signup options** → **Mention me if attending** to opt in to channel reminder mentions. A reminder still depends on eligibility, the organizer's settings and Discord delivery.

## What reviewers should expect

An accepted Raider application, an active trial and a passed trial are separate records or decisions. Acceptance alone starts no trial record and reserves no seat. An officer must separately handle any invitation, appointment or role request. Trial starts and passes each trigger their own notice. Extensions and ended trials do not. Older outcomes remain available privately while current and retained. Deploying the update sends no retrospective messages.

The delegated Raider application route and the administrator status route both check for a successful transition from submitted or reviewing to accepted. The administrator route also covers single-choice historical NA and EU Raid Leader applications, including those saved before the regional split. New leadership applications remain closed under the appointment rules. Mixed choices, contradictory office selections, ordinary membership applications, rejections, edits to accepted applications and stale decisions cannot send approval instructions.

Staff can record a trial for any member. Discord gives role-specific guidance only for a retained trial started at or after the latest review and submission of a single accepted Raider application. Other trials show their status privately without directing the member to request a raid role. Once a trial expires, a retained application alone cannot establish current trial standing.

| Reviewer result | Meaning |
| --- | --- |
| `posted` | Discord acknowledged the notice and Olympus recorded its message ID. This does not prove the member read it. |
| `held` | The notice was suppressed, failed a check, or was refused. Direct the member to `/verify-status` or follow up privately. |
| `unknown` | Delivery could not be confirmed. Check the notices channel before following up. Do not resubmit the approval. |

The decision is saved independently of delivery. The Worker checks the configured guild and text channel, recipient membership, blocking roles, timeouts, account and privacy state, current decision and the shared notice rate limit. It claims a stable operation in the existing privacy message ledger before one Discord POST. A lost acknowledgement leaves that claim in place. There is no resend queue. The private button contains no account or decision key and uses the existing private interaction replay response.

The change leaves all raid schedules, reminder consent, signups, offers, seats and existing announcements untouched. Team membership changes and leadership transfers have separate controls in Forever. An approval notice cannot assign an event seat, create a mention subscription or grant access.

## Verification

From `worker`, run `node tests/prime_application_review_workerd.cjs`. The fixture uses Workerd and a real local D1 database with synthetic Discord responses. It covers the website and administrative decisions, simultaneous saves, refusals, private button and slash responses, trial start and pass, replay, and a missing Discord acknowledgement. It makes no live posts.
