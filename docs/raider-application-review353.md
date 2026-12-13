# Scoped PRIME Raider application review

Owner direction, 12 December 2026: Ztriplex may review Raider applications without becoming a Site Administrator. This candidate adds that separate permission; publishing source alone does not activate it on the live website.

## Reviewer experience

After the reviewed Worker is deployed, Ztriplex can use **Guilds → Review raider applications**, or [the Raider review queue](https://olympus.roachcouncil.com/#/raider-applications). The existing Site Administrator refusal page also offers that link to an eligible reviewer.

The queue includes submitted or reviewing applications whose primary and sole role choice is Raider. It includes the retained historical Core Raider intent (`office_25`). Applications containing a backup role, class-lead choice, a different target office, invalid answers, or an inconsistent track stay with Site Administrators. The site's decision applies to the entire application, so a delegated Raider decision must not also decide a Member or leadership request. The queue explains this limitation.

The reviewer can read the applicant's normal recruitment answers and choose **Accept for trial** or **Decline**. The applicant sees the existing private application outcome. The action preserves staff notes and records the actor and website source in the existing audit. It does not expose private staff notes, third-party reference identifiers, leadership-only answers or talent-build attachments to the delegated reviewer. No new notes editor is added.

Acceptance records an application outcome. An authorized officer applies actual Trial or Raider ranks separately. No applicant has been accepted or declined as part of this change, and no Discord or in-game rank is assigned by the review action.

## Permission boundary

- The nonsecret Worker setting `SITE_RAIDER_REVIEWERS` contains the owner-approved Discord account `207680002987130880`. Names and leadership-directory appointments do not authorize access.
- `SITE_ADMINS` is unchanged. The new permission leaves `isAdmin` false and cannot enter any `/api/admin/*` route or the existing Member-review workflow.
- The server selects the fixed Raider scope from `/api/raider-applications`; clients cannot select another review lane. The boot capability is a navigation hint only.
- Every read and decision requires the original signed site session, a current site account and a fresh matching Discord member read in the site's configured guild. Bot accounts, pending members, blocking roles, active or malformed timeouts, site suspensions, privacy holds and unavailable membership are refused.
- The original session and account generation remain bound across the external member read. SQL reads and decisions also recheck the reviewer's site membership and rejection markers, so a member departure during that read cannot permit a later decision.
- Self-review is unavailable. The application, applicant incarnation, privacy generation and reviewed content revision must still match at the update. A stale edit, account recreation or repeated terminal decision fails without a second outcome.
- Decisions retain the same-origin and current-page checks. Opening the queue, reading a detail or changing routes cannot submit a decision.

## Verification and rollout

Targeted commands from `worker/`:

```sh
node tests/prime_application_review_workerd.cjs
node tests/raider_application_frontend_test.cjs
npm run qualify
```

The Workerd/D1 fixture covers both existing Member review and the new Raider route with a synthetic 1,000-member data set and a GET-only Discord mock. The page fixture executes the current SPA and signed Worker API against Native SQLite; it checks navigation, admin refusal, direct-route refusal, the untrusted boot hint, explicit submission and detached controls. These checks are local evidence, not a live Ztriplex sign-in or visual browser acceptance check.

Local candidate results: 54 scoped Workerd/D1 checks and 12 frontend checks passed. The bounded baseline qualification passed typecheck, Workerd and ban stages in 59.93 seconds with no retry or live provider call. An independent Codex security subagent also ran the scoped Workerd checks, typecheck and syntax/diff checks; this is peer evidence, not a Claude countersignature or a production release sign-off. Shipping-commit CI, full release acceptance, the fresh production backup and live reviewer validation remain separate.

No schema migration, new dependency, bot command registration or Discord permission change is required. Build `.353` reserves the next number after the separate `.352` raid-confirmation candidate; refresh against the actual release head before integration. Follow the repository's exact-commit qualification and deployment workflow, including the fresh production backup and actual CI checks. Verify that the deployed nonsecret configuration includes the reviewer setting while `SITE_ADMINS` remains unchanged.

Live acceptance should use Ztriplex's own sign-in to confirm the reviewer link, queue and retained Site Administrator refusal. Do not submit a decision on a real applicant merely to test access. A signed-out request must still be refused. If the permission is withdrawn, remove the exact ID from `SITE_RAIDER_REVIEWERS` through the normal authorized deployment workflow. Existing application outcomes and audit records remain intact. Returning to an earlier build hides the reviewer route; it must not be represented as reversing prior application decisions.
