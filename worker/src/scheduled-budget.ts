/**
 * The scheduled invocation's D1 statement budget, in one place (.115; Codex's finding of 3 Oct 2026 13:26 UTC and his
 * review115/scheduled-query-budget.md).
 *
 * Our conservative accounting charges EVERY attempted SQL statement, including each statement of a `DB.batch`.
 * Cloudflare documents 1,000 queries per invocation on Paid and 50 on Free, but its batch guidance does not prove the
 * aggregate metering rule. One cron tick is ONE invocation: index.ts `scheduled()` awaits
 * `ensureSchema` and hands every job below to `ctx.waitUntil`, which is not a separate invocation, so all of them share
 * the one limit. Before .115 the weekly obligation opener alone could issue 1 + 6 x 200 = 1,201 statements and the
 * profile cleanup 604, so a large backlog could exhaust the limit and fail whatever ran last.
 *
 * Each workload that grows with the data is capped per run here, and every capped job continues deterministically on the
 * next run (the proposed cron runs every 15 minutes):
 * - the role sweep's accounts (restore.ts): its promotion watermark and rotation cursor, as before;
 * - the Discord-name refresh (names.ts): the stalest names first, a refreshed row moves to the back;
 * - the expired directory profiles (community-directory.ts): oldest departure first, an erased profile is gone;
 * - the week's obligations (community-contributions.ts): Discord id order among the accounts without this week's row, a
 *   created row drops out of the scan; an id the opener would skip is excluded in the scan itself, so it never holds a slot.
 *
 * `SCHEDULED_BUDGET` gives every job's worst case in statements with every community feature on, every conditional audit
 * written and every failure path that still dispatches a statement charged in our model, even one D1 refuses.
 * The release target is `SCHEDULED_STATEMENT_TARGET`; a new scheduled job, column or raised cap changes this table first.
 * The joined source has separate ordinary and installed-admission envelopes. Installation is an attended operation,
 * outside cron; the installed-admission schedule reserves 700 of the 700-statement release target.
 * `tests/scheduled_budget_test.cjs` runs the real `scheduled()` over a D1 that counts each batched statement, with every
 * capped workload past its cap, cold and warm schema, and holds each job and the whole run to these numbers; the role
 * sweep's per-account costs are measured exactly there (review of 3 Oct 2026), since its line is a bound the run's Discord
 * call budget never lets it reach.
 *
 * This is an admission model, not a measured provider aggregate count. The .115 deploy gate rechecks Cloudflare's limits,
 * because the earlier task log overstated what the batch documentation establishes, and because
 * the house's 18 September history (a thousand-row export in batches on the Free plan's 50) suggested a batch might
 * count once. If a batch counted once, this table would remain a deliberately conservative bound. We use the model for every
 * invocation, not only the cron's: /ingest/roster writes an export's member rows through json_each, a statement per 50
 * members, so a changed full-guild export stays at or below roster.ts ROSTER_INGEST_STATEMENTS_FULL_GUILD
 * (guild_seats_test), and its member effects (promotions, departures, an officer's D: note) go through a durable worklist
 * applied in admitted slices, counted against ROSTER_INGEST_STATEMENTS below (roster-effects.ts; Codex, 3 Oct 2026
 * 16:48 UTC, finding A: a full roster of members who had all just verified needed about 4,000 attempts in one go).
 *
 * Not the entry module, so its scalar exports are fine (index.ts exports functions only: .51).
 */

import {originalRecoveryClockMilliseconds} from './privacy-recovery-original-clock';
declare const originalRosterScheduleBrand:unique symbol;
export type OriginalRosterSchedule=Readonly<{[originalRosterScheduleBrand]:true}>;
type RosterSchedule={createdAt:number;last:number;phase:'news'|'roster';rosterEffectsStatements:56|87;newsEnabled:boolean};
const rosterSchedules=new WeakMap<OriginalRosterSchedule,RosterSchedule>();
const rosterScheduleHeld=():never=>{throw Error('original_roster_schedule_held');};
/** Scheduling custody only; no account, generation, role, deletion, epoch or provider authority. */
export function captureOriginalRosterSchedule():OriginalRosterSchedule{
 const ms=originalRecoveryClockMilliseconds(),createdAt=Math.floor(ms/1000);if(!Number.isSafeInteger(createdAt)||createdAt<1)return rosterScheduleHeld();
 const newsEnabled=Math.floor(createdAt/900)%2===0,cap=Object.freeze({}) as OriginalRosterSchedule;
 rosterSchedules.set(cap,{createdAt,last:ms,phase:newsEnabled?'news':'roster',rosterEffectsStatements:newsEnabled?56:87,newsEnabled});return cap;
}
export function originalRosterScheduleFacts(cap:OriginalRosterSchedule):Readonly<{createdAt:number;phase:'news'|'roster';rosterEffectsStatements:56|87;newsEnabled:boolean}>{
 const s=rosterSchedules.get(cap),ms=originalRecoveryClockMilliseconds();if(!s||ms<s.last||ms<s.createdAt*1000||ms>=(s.createdAt+300)*1000)return rosterScheduleHeld();s.last=ms;
 return Object.freeze({createdAt:s.createdAt,phase:s.phase,rosterEffectsStatements:s.rosterEffectsStatements,newsEnabled:s.newsEnabled});
}

/** Documented Paid query allowance; our admission model conservatively charges each attempted batch statement. */
export const D1_STATEMENTS_PER_INVOCATION = 1000;
/** The whole scheduled run's worst case stays at or below this (the .115 acceptance target, task log 3 Oct 2026 13:36 UTC). */
export const SCHEDULED_STATEMENT_TARGET = 700;

/** Per-run caps the jobs read from here. */
export const SCHEDULED_CAPS = {
  // Separate signed Forever invocations. Each holds its own member cursor or ordered audit cursors.
  foreverAccessPageSize: 250,
  foreverAccessMemberChecks: 4,
  foreverNewBans: 1,
  /** restore.ts: accounts one Guild Member sweep may check; ROLE_SWEEP_PER_RUN is clamped to it (configured 10; the clamp was 50). */
  roleSweepAccounts: 1,
  /** restore.ts BANNED_PER_RUN: banned or held accounts the sweep re-checks (unchanged; the test checks the two agree). */
  roleSweepBanned: 1,
  /** names.ts: linked members whose Discord names one run re-reads; NAMES_PER_RUN is clamped to it (configured 5; unchanged). */
  namesPerRun: 1,
  /** community-directory.ts: profiles thirty days departed that one run erases (was 100); the rest go in the next runs. */
  profilesPerRun: 1,
  /** Two openings per 15-minute tick retain the prior four-per-30-minute weekly throughput (1,344 slots/week). */
  obligationsPerRun: 2,
  /** 250 reserved names per cron tick; attended queueReserved retains four rounds. */
  autoQueueRounds: 1,
  /**
   * roster.ts continueRosterEffects: the statement attempts one cron run may spend on the roster's pending member effects
   * (Codex, 3 Oct 2026 16:48 UTC, finding A). Each item is admitted at its kind's worst case before it starts
   * (roster-effects.ts EFFECT_WORST), so this is the job's bound; the ingest that made the worklist, and every later
   * export, apply larger slices in their own invocations.
   */
  rosterEffectsStatements: 56,
} as const;

const C = SCHEDULED_CAPS;

/**
 * Ban lane, repair round (12 Nov 2026): the most physical D1 statements one banned-account visit of the role sweep may
 * spend with the canonical ranks selected (removeBanRankRoles1112 at its one-DELETE maximum path, or the GET-only
 * observeBanRankDebt1112 after an unban), admission controls included. tests/evergreen1112_ban_workerd_test.cjs
 * measures every visit path on genuine Workerd/D1 and holds each to it; 50 leaves one admitted write group for the
 * branches the fixture does not reach. This path needs the admitted runtime venue (captureRuntimeVenue230: write
 * admission on, recorded-live layout), so it is charged in ADMISSION_SCHEDULED_BUDGET's role slice, never in the
 * ordinary table's legacy 12. Successor (12 Nov 2026): with the canonical ranks selected this visit runs only in the
 * role sweep's "ban" lane (roleSweepLane1112), never after the member walk in the same run, so the role slice holds
 * either the walk (117/118 measured, below) or one banned visit plus the sweep's common reads and receipt. The exact
 * whole-schedule measurement of both lanes is Codex's.
 */
export const BAN_RANK1112_SWEEP_VISIT_STATEMENTS = 50;

/** The two role-sweep lanes in canonical mode (restore.ts sweepMemberRoles). */
export type RoleSweepLane1112 = "ordinary" | "ban";
/**
 * Ban lane successor (12 Nov 2026, the plan agreed with Codex): the lane a canonical role sweep runs, from the schedule's
 * captured quarter-hour phase (originalRosterScheduleFacts(...).phase, read once before any await). The news phase runs
 * the ordinary member and promotion walk, the roster phase the banned rotation, so with the 15-minute cron each lane gets
 * one opportunity about every 30 minutes. Pure: a scheduling fact only, never account, role or dispatch authority. The
 * callers in index.ts use it so the branch runs end to end; Codex owns that wiring (and any cursor merge between
 * concurrent callers) and may replace it.
 */
export function roleSweepLane1112(phase: "news" | "roster"): RoleSweepLane1112 {
  return phase === "news" ? "ordinary" : "ban";
}

/**
 * Worst case per job, in statements, in the order scheduled() starts them. `rule` says what is counted. The fixed costs
 * are read from the source: a job whose statements change changes its line here.
 */
/**
 * The schema check's worst case: 5 column probes + 5 ALTERs, 7 single CREATEs, the site batch (99 tables and indexes + 2
 * legacy updates; the roster effects' two tables since the third .115 review round), the column batch failing (16
 * attempted), then 14 probes + 14 ALTERs + 2 indexes, the two publication/reminder closure probes/ALTERs, the marker read + the 3-statement rewrite. Every invocation that
 * reaches D1 may pay it once (a fresh isolate), so the allowances below are measured from it.
 */
const SCHEMA_WORST = 10 + 7 + 103 + 16 + 28 + 2 + 4 + 4 + 19 + 8 + 4 + 1;

export const SCHEDULED_BUDGET: ReadonlyArray<{ job: string; worst: number; rule: string }> = [
  {
    job: "ensureSchema",
    worst: SCHEMA_WORST,
    rule: "cold206 when every column reports missing and the audit rewrite is pending; current cold162, pending rewrite165, warm0; includes the two admission-control statements but never trigger installation",
  },
  { job: "sweepInviteQueue", worst: 4, rule: "two updates, the queue.swept audit, the staff_notice.failed audit when the notice cannot be posted" },
  {
    job: "sweepMemberRoles",
    // 6 reads before the accounts, the banned selection, the budget audit, the sweep audit, the sweep_failed audit;
    // per account at most 4 ban/hold reads and 3 audit attempts (the failure path; the success path is 5); per banned or
    // held account 2 reads and 2 audit attempts. scheduled_budget_test measures 7, 5 and 4 exactly (review of 3 Oct 2026);
    // the call budget (at most 50 requests) stops a failure run at 11 accounts, so 20 is the account cap's bound
    worst: 10 + (40 + 35) * C.roleSweepAccounts + 12 * C.roleSweepBanned,
    rule: "10 fixed + central generation/membership envelope40 plus bounded rank continuation35 per account +12 per banned/held account (legacy Guild Member path; the canonical ban visit runs only under write admission, see BAN_RANK1112_SWEEP_VISIT_STATEMENTS); actual joined max-path gate required",
  },
  {
    job: "continueRosterEffects",
    worst: C.rosterEffectsStatements,
    rule: "the newest run's pending items, each admitted at its kind's worst case before it starts (roster-effects.ts), with the selection, the end-of-slice batch, a failure's audit and the notices' read",
  },
  { job: "refreshNames", worst: 1 + C.namesPerRun, rule: "one selection + one update per account (at most namesPerRun)" },
  { job: "autoQueueReserved", worst: 1 + 1 + C.autoQueueRounds * (1 + 5) + 1, rule: "the settings, the held count, admitted rounds of a selection and a 5-statement batch, the audit" },
  { job: "purgeSeenInteractions", worst: 1, rule: "one delete" },
  { job: "purgeBattleNetData", worst: 4 + 1, rule: "a 4-statement batch + the audit" },
  { job: "sweepRenameHolds", worst: 1, rule: "one delete" },
  { job: "sweepCommunityProfiles", worst: 2 + 1 + 6 * C.profilesPerRun + 1, rule: "the departure batch (2), the selection, a 6-statement erase per profile (at most profilesPerRun), the audit" },
  { job: "sweepCommunityEvents", worst: 8 + 1, rule: "one combined publication/reminder closure, two custody disposals, one positive attendance archive, four deletes, then one audit" },
  { job: "runEventReminders", worst: 7, rule: "one due selection, attempted-candidate rotation, original captured generation and complete-row claim/final proof, response-only custody settlement and conditional audit; one candidate, no automatic resend" },
  { job: "sweepCommunityTrials", worst: 2 + 1, rule: "a 2-statement batch + the audit" },
  { job: "sweepCommunityRestrictions", worst: 4 + 1, rule: "a 4-statement batch + the audit" },
  { job: "departureIntake", worst: 1 + 10 + 1 + 1 + 1, rule: "the stored position, at most 10 scan pages (DEPARTURE_LIMITS.intakePages), the position write, the insert, the audit" },
  { job: "sweepCommunityDepartures", worst: 2 + 1, rule: "a 2-statement batch + the audit" },
  { job: "openWeeklyObligations", worst: 1 + 2 + 4 * C.obligationsPerRun, rule: "the scan, the policy once per run (2), per account the insert batch (2) and its read-back (2), at most obligationsPerRun" },
  { job: "sweepCommunityContributions", worst: 11, rule: "one 11-statement batch" },
  { job: "sweepCommunityPrivacy", worst: 3, rule: "one 3-statement batch" },
  { job: "newsCron", worst: 4 + 1 + 1 + 4 + 5 + 1, rule: "the cleanup batch (4) + its audit, the settings read when the cleanup failed, the ids batch (4), the counts batch (4 anti-joins + 1), the compare-and-set" },
  { job: "runOfficerDigest", worst: 1 + 1 + 2 + 7 + 1 + 2, rule: "the state, the lease, one cleanup write with its audit, the 7 counts, the frozen intent, the settle with its audit" },
  {job:'runServingErasureJob',worst:155,rule:'one oldest current job including native inactive-account admission, up to2 expired role debts GET-only, two message pages of5, catalog plus atomic serving erase including typed legacy grouped-audit and shared-publication actor projection; completed-account message cleanup shares this envelope'},
  {job:'sweepServingRetention',worst:21,rule:'scheduled original entry-tick alternates21 general payloads and at most12 beta payloads (6 B1 + 2 short credentials + 3 reset lifecycle + 1 activation attribution); both phases every30min, credentials every15min; beta lifecycle4 always runs in its original phase even with feature flags OFF; receipt expiry uses only a known spare5 physical statements within the same installed25 slice, never a new job;4 installed controls keep max25; full manual legacy batch27 outside cron'},
  {job:'sweepRejectionExpiry',worst:7,rule:'one original fixed-clock Native marker expiry group; includes proof read, payload and four admission controls in the installed branch'},
];

/** The sum of the table: the whole scheduled invocation's worst case. */
export const SCHEDULED_WORST_CASE = SCHEDULED_BUDGET.reduce((n, j) => n + j.worst, 0);

/** Explicit installed-admission branch, selected only by the exact true flag (current production profile ON).
 * Every native writer group includes four control statements. Current schema is one proven read;
 * missing schema/markers hold; the legacy 402-statement installation cannot construct this next profile and is held.
 * The roster retains its whole 56 envelope; central roles reserve120 despite measured117/118 paths.
 * Epoch reads carry one additional original-epoch/native-schema proof per read group. Independent facts share
 * that proof without refreshing authority. Membership/rank phases retain durable unfinished work; roster effects
 * defer to a later fresh role sweep. Departures scan two persisted pages; expired role debt rotates one original
 * tuple by a consumed visit audit, without rewriting its state or clocks. Proposed installed erasure196
 * includes the early custody read/recheck and a four-statement reserve above the previously attempted190+2;
 * ordinary erasure155 and original-clock expiry7 require fresh measurement. Weekly openings are two per15-minute
 * tick: two reads + six policy/admission statements + eight per opening =24, retaining1,344 openings/week.
 * These are proposed source-only envelopes requiring a new exact-source native measurement, not a deploy/reopen, provider-meter or transition approval.
 */
export const ADMISSION_SCHEDULED_BUDGET:ReadonlyArray<{job:string;worst:number}>=Object.freeze([
 // Cosmetic expiry shares only an observed unused64 within the same original120
 // role slice and8 remaining HTTP attempts; ordinary membership always runs first.
 // Saturated/failed/unobserved slices defer cosmetic cleanup without a new effect.
 {job:'ensureSchema',worst:1},{job:'sweepInviteQueue',worst:20},{job:'sweepMemberRoles',worst:120},
 {job:'continueRosterEffects',worst:C.rosterEffectsStatements},{job:'refreshNames',worst:7},
 {job:'autoQueueReserved',worst:19},{job:'purgeSeenInteractions',worst:5},{job:'purgeBattleNetData',worst:13},
 // .410 keeps eight payloads and a conditional audit, each batch with four controls.
 {job:'sweepRenameHolds',worst:5},{job:'sweepCommunityProfiles',worst:23},{job:'sweepCommunityEvents',worst:17},
 {job:'runEventReminders',worst:21},{job:'sweepCommunityTrials',worst:11},{job:'sweepCommunityRestrictions',worst:13},
 {job:'departureIntake',worst:21},{job:'sweepCommunityDepartures',worst:11},{job:'openWeeklyObligations',worst:24},
 // Expired webhook metadata uses only an observed spare5 in this same News31
 // phase; original News cleanup/counts run first. Unknown external custody stays held.
 {job:'sweepCommunityContributions',worst:15},{job:'sweepCommunityPrivacy',worst:7},{job:'newsCron',worst:31},
 {job:'runOfficerDigest',worst:32},{job:'runServingErasureJob',worst:196},{job:'sweepServingRetention',worst:25},{job:'sweepRejectionExpiry',worst:7},
]);
export const ADMISSION_SCHEDULED_WORST_CASE=ADMISSION_SCHEDULED_BUDGET.reduce((n,j)=>n+j.worst,0);
/** Alternate quarter-hour phase transfers exactly the unchanged News31 envelope to roster56+31; both sum700.
 * News retains its original3h Native CAS; cleanup runs every30min. Roles/weekly slots/erasure196 keep every15min.
 * One promote/note or one original notice phase can run each tick; a departure requires the extended phase.
 * Pending work keeps its original row/G; no removal300 intent is created while a news-phase departure is held. */
export const ROSTER_EXTENDED_ADMISSION_SCHEDULED_BUDGET:ReadonlyArray<{job:string;worst:number}>=Object.freeze(ADMISSION_SCHEDULED_BUDGET.map(row=>Object.freeze({...row,worst:row.job==='continueRosterEffects'?87:row.job==='newsCron'?0:row.worst})));
export const ROSTER_EXTENDED_ADMISSION_SCHEDULED_WORST_CASE=ROSTER_EXTENDED_ADMISSION_SCHEDULED_BUDGET.reduce((n,j)=>n+j.worst,0);
export function admissionScheduledBudget(cap:OriginalRosterSchedule):ReadonlyArray<{job:string;worst:number}>{return originalRosterScheduleFacts(cap).newsEnabled?ADMISSION_SCHEDULED_BUDGET:ROSTER_EXTENDED_ADMISSION_SCHEDULED_BUDGET;}

/** Private epoch2 adds a native proof to every read group. The unchanged700 envelope is not transferred.
 * .161: qualified for the ordinary 15-minute schedule only after the exact-tree whole-Native measurement of this source at the same
 * 700 bound (both layouts and roster/news phases). Production CPU, memory and cadence still need the post-deploy tick readback.
 * The reset minute keeps its own false qualifier (beta-reset.ts). */
export const EPOCH2_SCHEDULE_QUALIFIED=true as const;

/** .238: independent canonical-only minute, never added to the ordinary700 table.
 * Root promotes the guard after exact local scheduled-controller/Native proof;
 * production still requires the complete source and live release gates. */
export const CANONICAL_RANK_SCHEDULE_QUALIFIED=true as const;
export const CANONICAL_RANK_PASS_STATEMENTS=748; // .242: 13 open + up to 4*180 admitted subjects +15 close
export const CANONICAL_RANK_PREFLIGHT_STATEMENTS=2; // one original Native metadata read
export const CANONICAL_RANK_CHILD_STATEMENTS=CANONICAL_RANK_PREFLIGHT_STATEMENTS+CANONICAL_RANK_PASS_STATEMENTS;
export const CANONICAL_RANK_SCHEDULE_HTTP=50;
export const CANONICAL_RANK_SCHEDULED_BUDGET:ReadonlyArray<{job:string;worst:number}>=Object.freeze([
 {job:'ensureSchema',worst:1},{job:'runCanonicalRankPass',worst:CANONICAL_RANK_CHILD_STATEMENTS},
]);
export const CANONICAL_RANK_SCHEDULED_WORST_CASE=CANONICAL_RANK_SCHEDULED_BUDGET.reduce((sum,row)=>sum+row.worst,0);

/**
 * .115, third review round (Codex, 3 Oct 2026 16:48 UTC, finding A): the other invocations that apply roster effects hold
 * themselves to the same target, counting every statement attempt they make (roster-effects.ts countStatements) and
 * admitting each effect at its worst case before it starts. /ingest/roster: the target less a cold schema check, the one
 * other thing that invocation sends to D1 (the watcher's bearer is checked without it).
 */
export const ROSTER_INGEST_STATEMENTS = SCHEDULED_STATEMENT_TARGET - SCHEMA_WORST;
/**
 * /olympus-admin sync (roster.ts syncFromLatest): the target less a cold schema check and 20 for the interaction's own
 * statements around it (its ledger row and a re-read, the stored answer, the Discord names, the vouch and its audit: 6).
 */
export const ROSTER_SYNC_STATEMENTS = SCHEDULED_STATEMENT_TARGET - SCHEMA_WORST - 20;
