import {deleteCancelled398, deleteControls398} from './calendar-delete398';
import {availableEventId398} from './event-tombstone398';
import { overview399, signupWarnings399 } from './raid-attendance399';
import {ownRecordedConfig339} from './raid-attendance-copy339';
import { attendanceFence397, reviewAttendance397, staleImport397 } from './attendance-import397';
import { finishedRaid398, markedNoShow398, noShowColumns398, noShowFence398, noShowReceipt398, type ConfirmedSeat398 } from './raid-no-show398';
import {reserveKey343,retireReserve343} from './raid-reserve-intent343';
import {consumeRateLimit280,rateLimitHeaders280} from './soft-rate-limit280';
import { eventParticipantSql226, eventParticipantNameSql226 } from './guild-event-owner226';
import { prepareRaidMeta381, presentRaidMeta381, raidMetaHistory381, raidMetaStatement381 } from './raid-meta381';
import {siteChoice382,visibilityEnabled382,visibilityStatement382,webVisibility382} from './raid-visibility382';
import {cutoffSql332} from './raid-signup-deadline332';
import { creatorKind394, creatorKindSql394 } from "./creator-edit394";
import { portalAuthority370 } from "./portal-authority370";
import { FOREVER_RAID_CHANNEL, validForeverInstall, foreverRaidMode } from "./forever-discord";
import {registerServingPrivacyFamilies} from './privacy-business-catalog';
import { attendanceUnlocked219, rsvpPreferenceSql219 } from './guild-calendar-metadata219';
import { APPLICATION_SPECS_219 } from './application-specs219';
import {attendingIntentSql335,automaticSeatSql335,captureWithdrawnHold335,forgetAutomaticSeat335,guildSeatStatements335,pruneSeatRecords335,recordAttending335,restoreWithdrawnHold335,seatPolicySql335} from './raid-seat-policy335';
/**
 * .59 (1 Oct 2026): the guild calendar with sign-ups, capacity and attendance, consolidation batch 3 of Codex's adapter
 * map, ported from Olympus Forever's src/events.ts and src/attendance.ts (frozen candidate manifest 296db2c8…; the CS-5
 * v2 bytes, manifest 7bdf8c34…, for the attendance write's own-result pairing) onto the .56 door.
 *
 * Organizers (SITE_ADMINS, or COMMUNITY_ORGANIZERS; confirmed guild members either way) create, edit and cancel events
 * and record attendance; since the owner's ruling of 13 Nov 2026 (CL2-016) a current officer also edits, cancels and
 * takes attendance for the events they created (`manager` below); confirmed guild members answer yes, tentative or no with a character and a raid role. Every
 * write returns {event}: the full event with the viewer's own answer and the counts.
 *
 * Who counts: only answers whose owners qualify at the time of the read or write (community-context.ts qualifiesSql, in
 * the statement), so counts equal the sign-ups a client can page through, and a member who is denied, banned, gone from
 * the server or off the roster stops holding a place at once; their stored answer is kept (it counts again if they
 * qualify again) until the event's retention or their erasure.
 *
 * Capacity is atomic: an RSVP is ONE statement whose own predicate counts the 'yes' answers that hold a place, so two
 * members racing for the last place cannot both get it (D1 runs each statement alone). A capacity LOWERED below the
 * places held is refused (capacity_below_signups); renaming, moving or raising never is.
 *
 * The calendar is bounded where it grows (HL-1): at most `scanLimit` distinct members may have an answer or an
 * attendance row across all events; a write that would add one more is refused (calendar_full) inside its own statement.
 * Reads that list or count fail closed past the bound (events_too_large) instead of showing part of the answers.
 *
 * Cursors carry the event's revision, the sign-up and attendance generations (bumped in the same batch as every write
 * that changes a list) and the digest of the whole visible order, so a page after any change is cursor_stale, never a
 * skipped or repeated row. Creator display is separate from eligibility for a seat or control of an event.
 *
 * Attendance (CS-5): an organizer records entries by member ref after the event started; the upsert's own RETURNING
 * rows are the answer for this request, and a row another write replaced since is marked `superseded`. Missing means
 * unknown, never absent; attendance never feeds roles, eligibility or any penalty.
 *
 * Seconds everywhere (db.ts now()); ISO-8601 at the boundary (community-time.ts). Retention: an event, its answers,
 * attendance and history go 30 days after it ends (a cancellation brings that forward); erasure removes a member's
 * answers and attendance and anonymizes them as creator or recorder.
 */
import type { Env } from "./env";
import { raidTeamOccurrenceVisible316 } from './raid-teams316';
import { projectOwnEventCopy } from "./privacy-account-coverage";
import {creatorVisible386} from './event-creator386';
import {autoScope384,noTransfer384} from './event-scope384';
import { PrivacySiteRequestHeld, privacySubjectKey } from "./privacy-serving-authority";
import { audit, now } from "./db";
import { apiJson, b64u, PAGE_VERSION, rateLimited, readJson, type SiteUser } from "./site-core";
import { admitted, admittedRead, admittedCommunityRead, communityReadRefusal, communityContext, DB_NOW, fenceSql, FENCE_REFUSED, qualifiesSql, randomToken, refusal, registerCommunityData, type CommunityContext } from "./community-context";
import { queueMove416, movedRaid416 as rescheduledRaid416 } from './raid-move-queue416';
import { refAfterSignup } from "./community-refs";
import { validateName } from "./community-names";
import { isoToSeconds, secondsToIso } from "./community-time";
import { RAID_ROLES, scanLimit, type RaidRole, orderDigest, encodeCursor, cursorParts } from "./community-directory";
import { eventDeliveryChanged, deliveryCloseDue410, eventDeliveryExpiry, eventDeliveryOwnerErase, eventRolesNow, eventWarHeadNow, WAR_HEAD_OFFICES, type WarHeadProof } from "./community-event-delivery";
import { assistant373, assistantSql373 } from "./raid-assistants373";
import {queueApproval417} from './raid-approval-queue417';
import {storedApplication417} from './raid-application417';
import { offerFrom374, offerJournal374, offerSql374 } from "./raid-offers374";
import { currentGroups376, groupStatements376, placements376 } from "./raid-groups376";
import { eventReminderChanged, reminderCloseDue410, eventReminderExpiry, eventReminderMentionErase, eventReminderOwnerErase } from "./community-event-reminders";
import { applicationFields417, applicationWrites417, readApplication417, questions417, values417, type Application417 } from './raid-application417';
import { formSql338 } from './raid-signup-form-data338';
import { archiveParticipation410, dueEvents410 } from "./raid-archive410";

/*
 * .67 (Codex's independent calendar review on .59, 1 Oct 02:50 UTC; four grouped repairs and two contract decisions):
 *  1. The attendance result's payload is read INSIDE the write's batch and requalifies every target: a member who no
 *     longer qualifies at that instant has no private entry in the result (an `invalid` or `stale_revision` row carries
 *     `entry: null`; a committed row whose member cannot be shown is `ok` with `entry: null` and `withheld`), while the
 *     request's own RETURNING rows, their `revision = input + 1` and the `superseded` pairing are kept.
 *  2. Every read (list, detail, attendance list, own history, and the hydration after a write) runs behind the reader
 *     admission boundary (`admittedRead`): the reader's live row, session version, cookie expiry and guild standing are
 *     re-stated in the same batch as the payload; a viewer denied, signed out, banned, departed or expired in between
 *     receives a fresh refusal, never the payload.
 *  3. The list cursor (version 2) carries the digest of the whole visible window's order (start, id), so an event moved
 *     across a page boundary makes the old cursor `cursor_stale` instead of repeating or dropping a row.
 *  4. The list honours the configured read bound exactly as the detail does: the window itself and the qualifying
 *     answers behind the page's counts are counted up to the bound and `events_too_large` refuses past it; no partial
 *     total is ever shown.
 *  Decisions: whatever closes when an event starts (RSVP, update, cancel) or opens then (recording attendance) is judged
 *  by the DATABASE clock inside the first statement, and the refusal texts come from the same clock; a request held
 *  across the start is refused. And an event's response is one snapshot: the organizer's name, the counts and the
 *  viewer's own rows are read in one batch at one instant; the name is the creator's as they qualified at that instant,
 *  never claimed fresher than the rest of the payload.
 */
export const EVENT_RETENTION_S = 30 * 86400;
export const EVENT_LIMITS = { titleMax: 80, detailsMax: 500, durationMin: 15, durationMax: 720, capacityMax: 100, windowDays: 62, horizonDays: 366, pageSize: 100 } as const;
export const ORGANIZER_PLACEHOLDER = "Guild organizer";
const ID = /^[A-Za-z0-9_-]{22}$/;
const HEX32 = /^[0-9a-f]{32}$/;
export const RSVP_STATUSES = ["yes", "tentative", "no"] as const;
export type RsvpStatus = (typeof RSVP_STATUSES)[number];
export const ATTENDANCE_STATES = ["present", "absent", "excused", "unknown"] as const;
type AttendanceState = (typeof ATTENDANCE_STATES)[number];
const ATTENDANCE_REASONS = ["late", "left_early"] as const;
type ReasonCode = (typeof ATTENDANCE_REASONS)[number];
const ATTENDANCE_MAX_ENTRIES = 100;
const UNSAFE_TEXT = /[\p{Cc}\u202A-\u202E\u2066-\u2069\uFEFF]|\p{Cs}/u;
const UNSAFE_MULTILINE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069\uFEFF]|\p{Cs}/u;
const DISPLAY = "COALESCE(NULLIF(TRIM(u.global_name),''), NULLIF(TRIM(u.nick),''), u.username, '')";
// On leader-selected guild raids a Yes expresses interest. Only a roster
// decision reserves a seat. Team dates and explicit automatic policies keep
// their own limits. Use the same predicate on reads and the guarded write.
const raid376=(alias:string)=>`(${alias}.op_id=${alias}.id OR ${alias}.op_id GLOB 'series336:*')`;
const interest376=(alias:string)=>`(${raid376(alias)} AND ${seatPolicySql335(alias+'.id')} IS NULL)`;
const eventColumns = () => `${raid376('e')} AS raid, ${interest376('e')} AS open_interest, e.id, e.title, e.details, e.starts_at, ${cutoffSql332()} signup_cutoff, e.duration_min, e.ends_at, e.capacity, e.role_targets, e.status, e.revision, e.signup_generation, e.attendance_generation, e.created_by,
  CASE WHEN ${creatorVisible386('e')} THEN (SELECT ${DISPLAY} FROM site_users u WHERE u.discord_id=e.created_by) END AS creator_name,
  (e.op_id='community370:'||e.id) AS community,
  (SELECT account_incarnation FROM site_users WHERE discord_id=e.created_by) AS creator_birth,
  (SELECT session_version FROM site_users WHERE discord_id=e.created_by) AS creator_version,
  (SELECT generation FROM privacy_subjects WHERE subject_id=e.created_by) AS creator_generation,
  CASE WHEN ${autoScope384} AND ${noTransfer384} THEN
    (SELECT value FROM site_settings WHERE key='raid-native349:'||e.id) END AS native_raw`;
/** The 'yes' answers to `eventExpr` whose owners qualify at the moment of the statement. */
// Both an outstanding offer and a confirmed decision consume roster space.
// On other events, Yes still occupies signup space as it did before .376.
const placesHeld = (env: Env, eventExpr: string) => `(SELECT COUNT(*) FROM community_event_signups o
  JOIN community_events held374 ON held374.id=o.event_id WHERE o.event_id = ${eventExpr}
  AND (CASE WHEN ${interest376('held374')} THEN o.decision='accepted'
       ELSE (o.status='yes' OR (${offerSql374("o","held374.starts_at")})) END) AND ${eventParticipantSql226(env,"o.discord_id")})`;
import {legacyPlaces392,withdrawLegacy392,retimeLegacy392} from './raid-legacy392';
/** Stage 2: the qualifying accepted sign-ups also hold places (Codex finding 2): the capacity cannot go below them. */
const acceptedHeld = (env: Env, eventExpr: string,except?:string) => `((SELECT COUNT(*) FROM community_event_signups a WHERE a.event_id = ${eventExpr} AND a.decision = 'accepted' AND ${eventParticipantSql226(env,"a.discord_id")})+${legacyPlaces392(eventExpr,except)})`;
const inCalendar = (idExpr: string) => `(EXISTS (SELECT 1 FROM community_event_signups cs WHERE cs.discord_id = ${idExpr}) OR EXISTS (SELECT 1 FROM community_event_attendance ca WHERE ca.discord_id = ${idExpr}))`;
const calendarMembers = (limitExpr: string) => `(SELECT COUNT(*) FROM (SELECT discord_id FROM community_event_signups UNION SELECT discord_id FROM community_event_attendance LIMIT ${limitExpr}))`;
/** True when the distinct ids of the JSON array `newcomersExpr` not yet in the calendar still fit under `limitExpr`. */
export const calendarRoom = (newcomersExpr: string, limitExpr: string) => {
  const joining = `(SELECT COUNT(*) FROM json_each(${newcomersExpr}) nj WHERE NOT ${inCalendar("nj.value")})`;
  return `(${joining} = 0 OR ${calendarMembers(limitExpr)} + ${joining} <= ${limitExpr})`;
};

class Bad extends Error {
  constructor(public code: string, public status = 400) {
    super(code);
  }
}
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const safeInt = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v);
const text = (v: unknown, max = 256): v is string => typeof v === "string" && v.length <= max;
const onlyKeys = (body: Record<string, unknown>, allowed: readonly string[]) => {
  for (const k of Object.keys(body)) if (!allowed.includes(k)) throw new Bad("invalid_request");
};
const idOf = (raw: unknown, code = "invalid_event_id"): string => {
  if (typeof raw !== "string" || !ID.test(raw)) throw new Bad(code);
  return raw;
};
const revisionOf = (raw: unknown, min: number): number => {
  if (!safeInt(raw) || raw < min) throw new Bad("invalid_revision");
  return raw;
};
function plainText(raw: unknown, min: number, max: number, code: string, multiline = false): string {
  if (typeof raw !== "string" || raw.length > max * 4) throw new Bad(code);
  const normalized = raw.normalize("NFC");
  const t = (multiline ? normalized.replace(/\r\n?/g, "\n") : normalized).trim();
  if ([...t].length < min || t.length > max || (multiline ? UNSAFE_MULTILINE : UNSAFE_TEXT).test(t)) throw new Bad(code);
  return t;
}
export function timeOf(raw: unknown, code: string): number {
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(raw)) throw new Bad(code);
  let s: number;
  try {
    s = isoToSeconds(raw, "exact");
  } catch {
    throw new Bad(code);
  }
  const canonical = raw.length === 20 ? `${raw.slice(0, 19)}.000Z` : raw;
  if (secondsToIso(s) !== canonical) throw new Bad(code); // an impossible date (2026-02-30) rolled over
  return s;
}
interface RoleTargets { tank: number; healer: number; damage: number }
function roleTargetsOf(raw: unknown): RoleTargets | null {
  if (raw === null) return null;
  if (!isRecord(raw) || Object.keys(raw).some((k) => !(RAID_ROLES as readonly string[]).includes(k))) throw new Bad("invalid_role_targets");
  const out: RoleTargets = { tank: 0, healer: 0, damage: 0 };
  for (const r of RAID_ROLES) {
    const v = raw[r] ?? 0;
    if (!safeInt(v) || v < 0 || v > EVENT_LIMITS.capacityMax) throw new Bad("invalid_role_targets");
    out[r] = v;
  }
  return out;
}
const roleTargetsText = (t: RoleTargets | null) => (t ? JSON.stringify({ tank: t.tank, healer: t.healer, damage: t.damage }) : null);
interface EventValues { title: string; details: string; startsAt: number; durationMin: number; capacity: number | null; roleTargets: RoleTargets | null }
/** CL2-139 (Evergreen 12 Nov 2026): with places set, the wanted roles together cannot ask for more people than fit. */
function assertTargetsFit(v: Pick<EventValues, "capacity" | "roleTargets">): void {
  const t = v.roleTargets;
  if (v.capacity !== null && t && t.tank + t.healer + t.damage > v.capacity) throw new Bad("role_targets_over_capacity");
}
const EVENT_FIELDS = ["title", "details", "startsAt", "durationMin", "capacity", "roleTargets"] as const;
type EventField = (typeof EVENT_FIELDS)[number];
export function parseField(field: EventField, raw: unknown, at: number): EventValues[EventField] {
  switch (field) {
    case "title":
      return plainText(raw, 1, EVENT_LIMITS.titleMax, "invalid_title");
    case "details":
      return plainText(raw, 0, EVENT_LIMITS.detailsMax, "invalid_details", true);
    case "startsAt": {
      const s = timeOf(raw, "invalid_starts_at");
      if (s <= at - 86400 || s > at + EVENT_LIMITS.horizonDays * 86400) throw new Bad("invalid_starts_at");
      return s;
    }
    case "durationMin":
      if (!safeInt(raw) || raw < EVENT_LIMITS.durationMin || raw > EVENT_LIMITS.durationMax) throw new Bad("invalid_duration_min");
      return raw;
    case "capacity":
      if (raw === null) return null;
      if (!safeInt(raw) || raw < 1 || raw > EVENT_LIMITS.capacityMax) throw new Bad("invalid_capacity");
      return raw;
    case "roleTargets":
      return roleTargetsOf(raw);
  }
}

// ---------- shapes ----------
type EventRow = { signup_form?:string|null; raid:number; open_interest:number; signup_cutoff:number; id: string; title: string; details: string; starts_at: number; duration_min: number; ends_at: number; capacity: number | null; role_targets: string | null; status: "scheduled" | "cancelled"; revision: number; signup_generation: number; attendance_generation: number; created_by: string | null; creator_name: string | null;
  community:number; creator_birth:string|null; creator_version:number|null; creator_generation:string|null;
  native_raw:string|null; discordEventUrl?:string; creatorVisible?:boolean };

// A public community date can be scheduled by a Council member without a
// PRIME character. Never use this display flag for delegation or attendance.
// Check opaque denial keys once per page. Keep receipt bodies and IDs private.
async function calendarDetails386(env:Env,rows:EventRow[]){
  const actors=[...new Set(rows.map(e=>e.created_by).filter((id):id is string=>!!id&&/^\d{17,20}$/.test(id)))];
  if(!actors.length)return;
  const keys=new Map(await Promise.all(actors.map(async id=>[id,await privacySubjectKey(env,id)] as const)));
  const denied=await env.DB.prepare(`SELECT subject_key FROM privacy_denial_markers WHERE retain_until>unixepoch()
    AND subject_key IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify([...keys.values()])).all<{subject_key:string}>();
  const blocked=new Set(denied.results.map(x=>x.subject_key));
  await Promise.all(rows.map(async e=>{
    const key=e.created_by&&keys.get(e.created_by);
    if(!key||blocked.has(key))return;
    if(e.native_raw&&e.creator_name){
      const link=await (await import('./raid-native349')).calendarLink386(env,e);
      if(link)e.discordEventUrl=link;
    }
    e.creatorVisible=!!e.creator_name&&!/[\p{Cc}\p{Cf}<>]|\d{17}|#\d{4,}/u.test(e.creator_name);
  }));
}
type MineRow = { signup_class?:string|null; signup_spec?:string|null; signup_preference?:string|null; details_revision?:number; signup_answers?:string|null; event_id: string; status: RsvpStatus; character_name: string | null; raid_role: RaidRole | null; revision: number; rsvp_starts_at: number; remind_mention: number; decision: Decision | null };
type OwnAttendance = { event_id: string; state: string; source: string; reason_code: string | null; recorded_at: number };
/** Stage 2 (15 Oct 2026): the organizer's roster decision, kept on the sign-up row with its own monotonic revision. `accepted` holds one of the event's places; bench and declined never do. */
export const ROSTER_DECISIONS = ["accepted", "bench", "declined"] as const;
export type Decision = (typeof ROSTER_DECISIONS)[number];
type AcceptedRow = { event_id: string; n: number };
const DECISION_MAX_ENTRIES = 25; // each decision and any corresponding offer receipt execute in order in one admitted batch
const MINE_SELECT = "SELECT s.event_id, s.status, s.character_name, s.raid_role, s.revision, s.rsvp_starts_at, s.remind_mention, s.decision FROM community_event_signups s";
const MY_RAID_ANSWER = `SELECT s.event_id,s.status,s.character_name,s.raid_role,s.revision,s.rsvp_starts_at,s.remind_mention,s.decision,
  d.class_name signup_class,d.spec signup_spec,COALESCE(d.revision,0) details_revision,${rsvpPreferenceSql219('s',true)} signup_preference,
  q.answers_json signup_answers FROM community_event_signups s
  LEFT JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id
  LEFT JOIN raid_signup_answers338 q ON q.event_id=s.event_id AND q.discord_id=s.discord_id AND q.starts_at=s.rsvp_starts_at`;
// The signup cap and accepted decisions include older replies. As in the Discord
// view, only an accepted Yes for this start time counts as confirmed (.357).
type CurrentRoster = { confirmed: number; provisional: number; waitlisted: number; earlier: number };
const rosterTotals = `SELECT s.event_id,s.status,s.raid_role,COUNT(*) AS n,
  COUNT(*) FILTER(WHERE s.rsvp_starts_at=cal.starts_at) AS current_n,
  COUNT(*) FILTER(WHERE s.rsvp_starts_at=cal.starts_at AND s.status='yes' AND s.decision='accepted') AS confirmed,
  COUNT(*) FILTER(WHERE s.rsvp_starts_at=cal.starts_at AND s.status='tentative' AND s.decision='accepted') AS provisional,
  COUNT(*) FILTER(WHERE s.rsvp_starts_at=cal.starts_at AND s.status IN ('yes','tentative') AND s.decision='bench') AS waitlisted,
  COUNT(*) FILTER(WHERE s.rsvp_starts_at IS NOT cal.starts_at AND s.status<>'no') AS earlier
  FROM community_event_signups s JOIN community_events cal ON cal.id=s.event_id`;
// The calendar displays only answers for this start. Keep all saved totals for cap and seat accounting.
// A previous No also needs a fresh reply, so this display total includes all three statuses.
type ReplyCounts = Record<RsvpStatus, number> & { byRole: Record<RaidRole, number> };
type Counts = CurrentRoster & ReplyCounts & {
  currentReplies: ReplyCounts & { earlier: number };
  accepted: number;
  confirmedByRole: Record<RaidRole, number>;
};
const tally = (rows: Omit<CountRow,"event_id">[], accepted = 0): Counts => {
  const c: Counts = { yes: 0, tentative: 0, no: 0, accepted, confirmed:0, provisional:0, waitlisted:0, earlier:0,
    currentReplies: { yes: 0, tentative: 0, no: 0, earlier: 0, byRole: { tank: 0, healer: 0, damage: 0 } },
    byRole: { tank: 0, healer: 0, damage: 0 }, confirmedByRole:{ tank:0, healer:0, damage:0 } };
  for (const r of rows) {
    c[r.status] += r.n;
    c.currentReplies[r.status] += r.current_n;
    c.currentReplies.earlier += r.n - r.current_n;
    if (r.status === "yes" && r.raid_role) c.currentReplies.byRole[r.raid_role] += r.current_n;
    c.confirmed += r.confirmed;
    c.provisional += r.provisional;
    c.waitlisted += r.waitlisted;
    c.earlier += r.earlier;
    if (r.raid_role) c.confirmedByRole[r.raid_role] += r.confirmed;
    if (r.status === "yes" && r.raid_role) c.byRole[r.raid_role] += r.n;
  }
  return c;
};
/**
 * Who manages which event (CL2-016, owner, 13 Nov 2026; widened by the owner's ruling of 13 Nov 2026, about 12:15 UTC:
 * "Officers may create, edit, reschedule, update RSVP/roster notes, and cancel/archive their own calendar events (and
 * manage RSVPs on their own events), while only High Council / Admin / War Heads can modify or delete another
 * officer's event."; "Raid Leaders (Rank 5 / Slot 4) count as officers for calendar event creation and management.").
 *   `officer`  a current officer (eventRolesNow: the unchanged CL2-016 predicate, Raid Leaders included, Officer Alts
 *              not) who is not an organizer: creates events, and manages only the events it created.
 *   `senior`   may act on ANY event: a site admin (as before), a High Council role holder (native slots 0 and 1, proved
 *              by the same fresh Discord read) or a War Head (a published office_94/97/98 appointment, `warHead`, whose
 *              proof is repeated inside the committing statement). Nothing outside the calendar opens.
 *   `roleSenior` the senior part the statements cannot re-prove (admin or role), bound as the statements' flag.
 * Every non-admin fact needs a roster-confirmed account; a provider failure is false. The calendar has no archive
 * operation: cancelling is the removal, and a past event leaves by its retention (no new state).
 */
interface Viewer { scheduleRaid?: boolean; scheduleEvent?: boolean; id: string; organizer: boolean; staff: boolean; officer: boolean; senior: boolean; roleSenior: boolean; anyOfficer: boolean; warHead: WarHeadProof | null; assistantEvent?: string }
const viewerOf = (ctx: CommunityContext): Viewer => {
  const staff = ctx.capabilities.communityStaff, admin = staff && ctx.capabilities.organizer; // an admin manages with a roster-confirmed account, as before
  return { id: ctx.subject!.discordId, organizer: ctx.capabilities.organizer, staff, officer: false, senior: admin, roleSenior: admin, anyOfficer: false, warHead: null };
};
/** One fresh Discord read per request at most: every check of one request asks the same held answer. */
const rolesHeld = new WeakMap<CommunityContext, ReturnType<typeof eventRolesNow>>();
const rolesOnce = (env: Env, ctx: CommunityContext) => {
  let held = rolesHeld.get(ctx);
  if (!held) { held = eventRolesNow(env, ctx); rolesHeld.set(ctx, held); }
  return held;
};
const withRoles = (v: Viewer, roles: Awaited<ReturnType<typeof eventRolesNow>>): Viewer =>
  ({ ...v, scheduleRaid: roles.scheduleRaid, scheduleEvent: roles.scheduleEvent, officer: roles.officer && !v.organizer, anyOfficer: roles.officer, senior: v.senior || roles.council, roleSenior: v.roleSenior || roles.council });
/** Display facts the server already holds without a provider call (round 5), read in the reader's own admitted batch:
 * whether the published appointments name the viewer for a War Head office, and whether the newest complete, trusted
 * roster export ranks a roster-confirmed character of theirs in an officer slot (0, 1, 2 or 4) or a High Council slot
 * (0 or 1). They only decide which controls the page shows; every write proves the role again, fresh. */
type Hint = { warHead: boolean; officer: boolean; council: boolean };
// A function, not a constant: the delivery module's list is read at call time (the two modules import each other's graph).
const warHeadHint = () => `EXISTS(SELECT 1 FROM site_settings hs, json_each(CASE WHEN json_valid(hs.value) AND json_type(hs.value)='object' THEN hs.value ELSE '{}' END) ha
  WHERE hs.key='appointed' AND ha.key IN (${WAR_HEAD_OFFICES.map((k) => `'${k}'`).join(",")}) AND ha.type='text' AND ha.value='<@'||?1||'>')`;
const rosterSlot = (slots: string) => `EXISTS(SELECT 1 FROM characters hc JOIN roster_snapshots hr ON hr.id=(SELECT MAX(id) FROM roster_snapshots) AND hr.complete=1 AND hr.trusted=1
  JOIN roster_members hm ON hm.snapshot_id=hr.id AND hm.name_key=hc.name_key AND (hc.guid IS NULL OR hm.guid IS NULL OR hm.guid=hc.guid)
  WHERE hc.discord_id=?1 AND hc.status='member' AND hm.rank_index IN (${slots}))`;
const hintStatement = (env: Env, me: string) => env.DB.prepare(`SELECT ${warHeadHint()} AS war_head, ${rosterSlot("0,1,2,4")} AS officer, ${rosterSlot("0,1")} AS council`).bind(me);
const hintOf = (out: D1Result | undefined): Hint => {
  const r = out?.results?.[0] as { war_head?: number; officer?: number; council?: number } | undefined;
  return { warHead: r?.war_head === 1, officer: r?.officer === 1, council: r?.council === 1 };
};
/** The viewer a read shows: the officer fact costs a Discord read, so a reader asks for it only when a shown event is
 * their own and nothing else already lets them manage it (CL2-016, unchanged); a senior's controls on other events
 * follow the hint. A fresh answer, when this request has one, replaces the hint. */
async function shownViewer(env: Env, ctx: CommunityContext, creators: readonly (string | null)[], hint: Hint | null): Promise<Viewer> {
  const v = viewerOf(ctx);
  if (v.senior) return v;
  const hinted = !!hint && (hint.warHead || hint.council);
  if (!v.organizer && creators.includes(v.id)) {
    const shown = ctx.capabilities.confirmedGuildData ? withRoles(v, await rolesOnce(env, ctx))
      : (await schedulingAuthority370(env, ctx)).creator;
    return { ...shown, senior: shown.senior || !!hint?.warHead };
  }
  return { ...v, senior: hinted };
}
const canCreateShown = (v: Viewer, hint: Hint | null) => v.organizer || v.anyOfficer || (!!hint && hint.officer);

/** .370: scheduling a date does not grant access to private signups, attendance,
 * event delivery, points, templates, or another organizer's dates. Only the
 * existing verified organizer path can use those separate permissions. */
export async function schedulingAuthority370(env: Env, ctx: CommunityContext) {
  const roster = ctx.capabilities.confirmedGuildData, subject = ctx.subject!;
  const creator = viewerOf(ctx);
  // This is a form binding only. Each write rechecks live Discord authority.
  const viewer = b64u(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(
    JSON.stringify(["calendar-form370", subject.discordId, subject.accountIncarnation, subject.sessionVersion, subject.privacyGeneration])
  )))).slice(0, 22);
  if (creator.organizer) return { event: true, raid: true, roster, viewer, creator };
  // The existing confirmed-member read already checks both Discord servers.
  // Reuse that answer so one request cannot combine conflicting role snapshots.
  if (roster) {
    const roles = await rolesOnce(env, ctx);
    return { event: roles.scheduleEvent, raid: roles.scheduleRaid, roster, viewer, creator: withRoles(creator, roles) };
  }
  const role = validForeverInstall(env) && env.FOREVER_RAID_CHANNEL_ID === FOREVER_RAID_CHANNEL
    ? await portalAuthority370(env, subject.discordId) : null;
  const event = !!role?.officer || !!role?.council;
  const raid = event || !!role?.raidLeader;
  return { event, raid, roster, viewer, creator: { ...creator, scheduleRaid: raid, scheduleEvent: event } };
}
type Act = "manage" | "attendance";
/** The write's authority for one event (round 5), proved fresh at the write: a site admin and a listed organizer on its
 * own events need no provider call (as before); for another event a War Head proof (database only) is tried first; then
 * one fresh Discord read gives the officer and High Council facts. A listed organizer still records attendance on any event. */
async function authorityFor(env: Env, ctx: CommunityContext, createdBy: string | null, act: Act, eventId?: string): Promise<Viewer> {
  const v = viewerOf(ctx), own = createdBy !== null && createdBy === v.id;
  if (v.senior || (v.organizer && (own || act === "attendance"))) return v;
  if (own) { // the creator: the officer read first (as before); a War Head who lost the role still manages
    const r = withRoles(v, await rolesOnce(env, ctx));
    if (r.officer || r.senior) return r;
    const warHead = await eventWarHeadNow(env, ctx);
    return warHead ? { ...r, senior: true, warHead } : r;
  }
  const warHead = await eventWarHeadNow(env, ctx);
  if (warHead) return { ...v, senior: true, warHead };
  // .373: an assistant's proof is tied to one raid. Never turn it into an officer or senior flag.
  if (createdBy && eventId && await assistant373(env, v.id, eventId)) return { ...v, assistantEvent: eventId };
  return withRoles(v, await rolesOnce(env, ctx));
}
// .394: the current permission to schedule this kind of date lets the
// creator edit its fields. It is never a proof for other organizer actions.
const creatorEdit = (v: Viewer, row: { created_by: string | null; raid: number; community: number }) =>
  row.created_by === v.id && creatorKind394(v, row.raid, row.community);
const mayManage = (v: Viewer, createdBy: string | null, act: Act, eventId?: string) => v.senior || (act === "attendance" && v.organizer) ||
  (createdBy !== null && ((createdBy === v.id && (v.organizer || v.officer)) || (eventId !== undefined && v.assistantEvent === eventId)));
/** The statements' own fence for another officer's event: `?flag = 1` for an admin or a High Council role holder (the
 * role cannot be re-read in SQL), OR the War Head's published-appointment condition at parameters `first`… */
const appointmentSql = (v: Viewer, first: number): { sql: string; values: readonly string[] } => {
  // Parameter 1 is always the actual date being read or written, including every seat decision.
  if (v.assistantEvent) return { sql: `(${assistantSql373("?1", "?" + first)})`, values: [v.id] };
  if (!v.warHead) return { sql: "0", values: [] };
  const c = v.warHead.condition(first);
  return { sql: `(${c.sql})`, values: c.values };
};
const roleFlag = (v: Viewer) => (v.roleSenior ? 1 : 0);
/** After a refused write by a War Head: when the appointment is no longer published (the statement's own condition
 * failed), the refusal says so as a role refusal instead of a lost race. Null when the proof still holds. */
async function withdrawnAppointment(env: Env, ctx: CommunityContext, v: Viewer, createdBy: string | null, extra: () => Promise<Record<string, unknown>>, act: Act = "manage"): Promise<Response | null> {
  if (v.assistantEvent && !await assistant373(env, v.id, v.assistantEvent)) return notManager();
  if (!v.warHead || (await eventWarHeadNow(env, ctx))) return null;
  const without = { ...v, senior: v.roleSenior, warHead: null };
  return mayManage(without, createdBy, act) ? null : notYours(without, createdBy, await extra());
}
// Refusals say whose event it is and who can change it, by role and without names. Each route keeps the error code and
// status it already had (edit and cancel 409 with the event, attendance 403, the roster 403 not_organizer), so existing
// clients read them as before; the sentence is what is new.
const MANAGERS = "the High Council, the War Heads or a site administrator";
const notManager = () => apiJson({ error: "not_organizer", message: "Only the event organizer, assigned raid assistants, High Council, War Heads and site administrators can manage this event." }, 403);
const notCreator = () => apiJson({ error: "not_organizer", message: "Scheduling events is for officers (the Leader, the High Council, Officers and Raid Leaders), guild organizers and site administrators." }, 403);
const notYours = (v: Viewer, createdBy: string | null, extra: Record<string, unknown> = {}, status = 403, error = "not_event_organizer") => !(v.organizer || v.anyOfficer) ? notManager()
  : apiJson({ error, message: createdBy === null ? `The organizer of this event is no longer on record. Only ${MANAGERS} can change it.` : `This event belongs to another organizer. Only that organizer, assigned raid assistants, ${MANAGERS} can change it.`, ...extra }, status);
/** A missing event: a caller with no calendar authority at all is refused for its role first, as before, so a
 * non-manager learns nothing about which ids exist; a manager is told the event is not found. */
async function notFound(env: Env, ctx: CommunityContext, act: Act): Promise<Response> {
  const v = await authorityFor(env, ctx, null, act);
  return v.organizer || v.anyOfficer || v.senior ? apiJson({ error: "event_not_found" }, 404) : notManager();
}
function eventShape(e: EventRow, counts: Counts, mine: MineRow | undefined, viewer: Viewer, creatorQualifies: boolean, own?: OwnAttendance) {
  return {
    id: e.id,
    title: e.title,
    details: e.details,
    startsAt: secondsToIso(e.starts_at),
    signupClosesAt: secondsToIso(e.signup_cutoff),
    durationMin: e.duration_min,
    capacity: e.capacity,
    isRaid: e.raid===1, openInterest: e.open_interest===1,
    ...(e.raid===1 && e.signup_form!==undefined ? {signupQuestions:questions417(e.signup_form)} : {}),
    roleTargets: e.role_targets ? (JSON.parse(e.role_targets) as RoleTargets) : null,
    status: e.status,
    revision: e.revision,
    signupGeneration: e.signup_generation,
    organizer: { displayName: e.creatorVisible && e.creator_name && (creatorQualifies || e.community===1 || e.discordEventUrl) ? e.creator_name : ORGANIZER_PLACEHOLDER },
    ...(e.discordEventUrl?{discordEventUrl:e.discordEventUrl}:{}),
    counts,
    mine: mine ? {
      ...(e.raid===1 && e.signup_form!==undefined ? {
        signupClass:mine.signup_class, signupSpec:mine.signup_spec, signupDetailsRevision:mine.details_revision,
        signupPreference:['tank','healer','melee','ranged'].includes(mine.signup_preference??'')?mine.signup_preference:null,
        signupAnswers:values417(e.signup_form,mine.rsvp_starts_at===e.starts_at?mine.signup_answers:null),
      } : {}),
      status: mine.status, character: mine.character_name, raidRole: mine.raid_role, revision: mine.revision, changedSinceRsvp: mine.rsvp_starts_at !== e.starts_at, remindMention: mine.remind_mention === 1, decision: mine.decision ?? null } : null,
    myAttendance: own ? { state: own.state, source: own.source, reasonCode: own.reason_code, recordedAt: secondsToIso(own.recorded_at) } : null,
    canEdit: e.status === "scheduled" && e.starts_at > now() && (creatorEdit(viewer, e) || viewer.assistantEvent === e.id),
    canManage: mayManage(viewer, e.created_by, "manage", e.id),
  };
}
const QUAL_CREATOR = `(e.created_by IS NOT NULL AND ${qualifiesSql("e.created_by")}) AS creator_ok`;

type CountRow = CurrentRoster & { event_id: string; status: RsvpStatus; raid_role: RaidRole | null; n: number; current_n: number };
type EventDto = ReturnType<typeof eventShape>;
/** Events (already read, in their order) with counts over qualifying answers, the viewer's own answer and attendance, all from one batch. */
const shapeFrom = (rows: (EventRow & { creator_ok: number })[], countRows: CountRow[], mineRows: MineRow[], ownRows: OwnAttendance[], viewer: Viewer, acceptedRows: AcceptedRow[] = []): EventDto[] =>
  rows.map((e) => eventShape(e, tally(countRows.filter((r) => r.event_id === e.id), acceptedRows.find((a) => a.event_id === e.id)?.n ?? 0), mineRows.find((m) => m.event_id === e.id), viewer, e.creator_ok === 1, ownRows.find((a) => a.event_id === e.id)));
/**
 * One event as the viewer may read it now: one fenced batch (.67). `hydration` says why `event` is null although the
 * event may exist: the reader's admission did not hold at the payload, or the answers behind the counts exceed the bound.
 */
async function readEvent(env: Env, ctx: CommunityContext, id: string, known?: Viewer): Promise<{ event: EventDto | null; hydration?: "refused" | "too_large" }> {
  const viewer = viewerOf(ctx); // round 5: a write passes the viewer it proved (`known`), so its hydration reads Discord no second time
  const limit = scanLimit(env);
  const out = await admittedRead(env, ctx, "confirmedGuildData", [
    env.DB.prepare(`SELECT ${eventColumns()}, ${QUAL_CREATOR}, ${formSql338('e.id')} signup_form FROM community_events e WHERE e.id = ?1 AND e.op_id NOT LIKE 'team316:%'`).bind(id),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM (SELECT 1 FROM community_event_signups s WHERE s.event_id = ?1 AND ${eventParticipantSql226(env,"s.discord_id")} LIMIT ?2)`).bind(id, limit + 1),
    env.DB.prepare(`${rosterTotals} WHERE s.event_id = ?1 AND ${eventParticipantSql226(env,"s.discord_id")} GROUP BY s.event_id, s.status, s.raid_role`).bind(id),
    env.DB.prepare(`${MY_RAID_ANSWER} WHERE s.event_id = ?1 AND s.discord_id = ?2`).bind(id, viewer.id),
    env.DB.prepare("SELECT event_id, state, source, reason_code, recorded_at FROM community_event_attendance WHERE event_id = ?1 AND discord_id = ?2").bind(id, viewer.id),
    env.DB.prepare(`SELECT s.event_id, COUNT(*) AS n FROM community_event_signups s WHERE s.event_id = ?1 AND s.decision = 'accepted' AND ${eventParticipantSql226(env,"s.discord_id")} GROUP BY s.event_id`).bind(id),
    ...(known ? [] : [hintStatement(env, viewer.id)]),
  ]);
  if (out === FENCE_REFUSED) return { event: null, hydration: "refused" };
  const [ev, pre, counts, mine, own, accepted, hint] = out;
  const e = (ev!.results as (EventRow & { creator_ok: number })[])[0];
  if (!e) return { event: null };
  if (((pre!.results[0] as { n: number } | undefined)?.n ?? 0) > limit) return { event: null, hydration: "too_large" };
  await calendarDetails386(env,[e]);
  return { event: shapeFrom([e], counts!.results as CountRow[], mine!.results as MineRow[], ctx.features.has("attendance") ? (own!.results as OwnAttendance[]) : [], known ?? (await shownViewer(env, ctx, [e.created_by], hintOf(hint))), accepted!.results as AcceptedRow[])[0] ?? null };
}
const loadEvent = async (env: Env, ctx: CommunityContext, id: string, known?: Viewer): Promise<EventDto | null> => (await readEvent(env, ctx, id, known)).event;
/** Only after a returned mutation batch: preserve its acknowledgement without a newly refused event payload. */
async function readEventAfterWrite(env:Env,ctx:CommunityContext,id:string,known?:Viewer):Promise<{event:EventDto|null;hydration?:'refused'|'too_large'}>{
 try{return await readEvent(env,ctx,id,known);}catch(error){
  if(error instanceof PrivacySiteRequestHeld)return {event:null,hydration:'refused'};
  throw error;
 }
}

const featureOff = () => apiJson({ error: "feature_disabled", message: "This part of the site is not switched on." }, 503);
const notOrganizer = () => apiJson({ error: "not_organizer", message: "Only guild organizers can do that." }, 403);
const needPage = (request: Request) => (request.headers.get("X-Olympus") !== PAGE_VERSION ? apiJson({ error: "reload", message: "The site has been updated since this page was opened. Reload the page, then try again." }, 409) : null);
async function gate(request: Request, env: Env, ctx: CommunityContext, feature: "events" | "attendance", organizer = false): Promise<Response | null> {
  if (!ctx.features.has(feature)) return featureOff();
  if (!ctx.capabilities.confirmedGuildData) return refusal(env, request, "confirmedGuildData");
  if (organizer && !ctx.capabilities.organizer) return notOrganizer();
  return null;
}
/** After a refused write: whether the caller still manages events by fresh facts, so the refusal can give the event's own reason. */
const stillManages = async (env: Env, request: Request, viewer: Viewer): Promise<boolean> => {
  const fresh = await communityContext(env, request);
  return fresh.capabilities.organizer || ((viewer.officer || viewer.senior || !!viewer.assistantEvent) && fresh.capabilities.confirmedGuildData);
};
async function bodyOf(request: Request, keys: readonly string[]): Promise<Record<string, unknown>> {
  const body = await readJson(request);
  if (body === null) throw new Bad("bad_request");
  onlyKeys(body, keys);
  return body;
}
const bad = (e: unknown): Response | null => (e instanceof Bad ? apiJson({ error: e.code }, e.status) : null);

// ---------- reads ----------
/** GET /api/community/events[?from=&to=&cursor=] → {from, to, events, nextCursor} */
export async function listEvents(request: Request, env: Env, ctx: CommunityContext): Promise<Response> {
  const no = !ctx.features.has("events") ? featureOff() : ctx.capabilities.communityRead ? null : await communityReadRefusal(env, request);
  if (no) return no;
  try {
    const url = new URL(request.url);
    const rawFrom = url.searchParams.get("from"), rawTo = url.searchParams.get("to");
    const parts = cursorParts(url.searchParams.get("cursor"));
    if (parts === "invalid") throw new Bad("invalid_cursor");
    const t = now();
    let from = t, to = t + 31 * 86400;
    if (rawFrom !== null || rawTo !== null) {
      from = timeOf(rawFrom, "invalid_window");
      to = timeOf(rawTo, "invalid_window");
    }
    let after: { digest: string; startsAt: number; id: string } | null = null;
    if (parts) {
      if (parts.length === 6 && parts[0] === 1 && parts[1] === "events") throw new Bad("cursor_stale", 409); // a .59 cursor: no order digest
      const [version, kind, cFrom, cTo, digest, startsAt, id] = parts;
      if (parts.length !== 7 || version !== 2 || kind !== "events" || !safeInt(cFrom) || !safeInt(cTo) || !text(digest, 32) || !HEX32.test(digest) || !safeInt(startsAt) || !text(id) || !ID.test(id)) throw new Bad("invalid_cursor");
      if (rawFrom === null && rawTo === null) {
        from = cFrom;
        to = cTo;
      } else if (cFrom !== from || cTo !== to) throw new Bad("invalid_cursor");
      after = { digest, startsAt, id };
    }
    if (to <= from || to - from > EVENT_LIMITS.windowDays * 86400) throw new Bad("invalid_window");
    const rateLimitAt300280=consumeRateLimit280(`ce:${ctx.subject!.discordId}`,90,60);
    if (rateLimitAt300280.limited) return apiJson({ error: "slow_down", message: "Too many pages in one minute. Wait a moment, then carry on." }, 429,rateLimitHeaders280(rateLimitAt300280));
    const viewer = viewerOf(ctx);
    const limit = scanLimit(env);
    // .67: one fenced batch. The whole window (bounded) gives the order digest the cursor carries; the page is selected in
    // SQL from the same window; the answers behind the page's counts are counted up to the bound before they are tallied.
    const pageSql = `SELECT e.id FROM community_events e WHERE e.op_id NOT LIKE 'team316:%' AND e.ends_at > ?1 AND e.starts_at < ?2 AND (?3 = 0 OR e.starts_at > ?4 OR (e.starts_at = ?4 AND e.id > ?5)) ORDER BY e.starts_at, e.id LIMIT ?6`;
    const pageParams = [from, to, after ? 1 : 0, after?.startsAt ?? 0, after?.id ?? "", EVENT_LIMITS.pageSize + 1];
    const out = await admittedCommunityRead(env, ctx, [
      env.DB.prepare("SELECT e.starts_at, e.id FROM community_events e WHERE e.op_id NOT LIKE 'team316:%' AND e.ends_at > ?1 AND e.starts_at < ?2 ORDER BY e.starts_at, e.id LIMIT ?3").bind(from, to, limit + 1),
      env.DB.prepare(`SELECT ${eventColumns()}, ${QUAL_CREATOR} FROM community_events e WHERE e.id IN (${pageSql}) ORDER BY e.starts_at, e.id`).bind(...pageParams),
      env.DB.prepare(`SELECT COUNT(*) AS n FROM (SELECT 1 FROM community_event_signups s WHERE s.event_id IN (${pageSql}) AND ${eventParticipantSql226(env,"s.discord_id")} LIMIT ?7)`).bind(...pageParams, limit + 1),
      env.DB.prepare(`${rosterTotals} WHERE s.event_id IN (${pageSql}) AND ${eventParticipantSql226(env,"s.discord_id")} GROUP BY s.event_id, s.status, s.raid_role`).bind(...pageParams),
      env.DB.prepare(`${MINE_SELECT} WHERE s.discord_id = ?7 AND s.event_id IN (${pageSql})`).bind(...pageParams, viewer.id),
      env.DB.prepare(`SELECT event_id, state, source, reason_code, recorded_at FROM community_event_attendance WHERE discord_id = ?7 AND event_id IN (${pageSql})`).bind(...pageParams, viewer.id),
      env.DB.prepare(`SELECT s.event_id, COUNT(*) AS n FROM community_event_signups s WHERE s.event_id IN (${pageSql}) AND s.decision = 'accepted' AND ${eventParticipantSql226(env,"s.discord_id")} GROUP BY s.event_id`).bind(...pageParams),
      hintStatement(env, viewer.id), // round 5: which controls to show, without a provider call
    ]);
    if (out === FENCE_REFUSED) return communityReadRefusal(env, request);
    const [win, evs, pre, counts, mine, own, accepted, hintRow] = out;
    const windowRows = win!.results as { starts_at: number; id: string }[];
    if (windowRows.length > limit || ((pre!.results[0] as { n: number } | undefined)?.n ?? 0) > limit) return apiJson({ error: "events_too_large" }, 503);
    const digest = await orderDigest(windowRows.map((r) => [r.starts_at, r.id]));
    if (after && after.digest !== digest) return apiJson({ error: "cursor_stale" }, 409);
    const rows = evs!.results as (EventRow & { creator_ok: number })[];
    const page = rows.slice(0, EVENT_LIMITS.pageSize);
    const last = page.at(-1);
    const hint = hintOf(hintRow), shown = await shownViewer(env, ctx, page.map((e) => e.created_by), hint);
    await calendarDetails386(env,page);
    const events = shapeFrom(page, counts!.results as CountRow[], mine!.results as MineRow[], ctx.features.has("attendance") ? (own!.results as OwnAttendance[]) : [], shown, accepted!.results as AcceptedRow[]);
    // round 5: `canCreate` shows the scheduling form; the create write proves the officer role again
    return apiJson({ from: secondsToIso(from), to: secondsToIso(to), events, canCreate: ctx.capabilities.confirmedGuildData && canCreateShown(shown, hint), nextCursor: rows.length > EVENT_LIMITS.pageSize && last ? encodeCursor([2, "events", from, to, digest, last.starts_at, last.id]) : null });
  } catch (e) {
    return bad(e) ?? Promise.reject(e);
  }
}

const RANK: Record<RsvpStatus, number> = { yes: 0, tentative: 1, no: 2 };
const fold = (s: string) => s.replace(/[A-Z]/g, (c) => c.toLowerCase());
type OrderKey = [number, string, string];
const cmp = (a: OrderKey, b: OrderKey) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0) || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0);
async function tie(eventId: string, discordId: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`olympus-signup-order-v1|${eventId}|${discordId}`));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

/** GET /api/community/event?id=[&cursor=] → {event, signups, nextCursor}: sign-ups of qualifying members, by status then name. */
export async function getEvent(request: Request, env: Env, ctx: CommunityContext): Promise<Response> {
  const no = !ctx.features.has("events") ? featureOff() : ctx.capabilities.communityRead ? null : await communityReadRefusal(env, request);
  if (no) return no;
  try {
    const url = new URL(request.url);
    const id = idOf(url.searchParams.get("id"));
    const parts = cursorParts(url.searchParams.get("cursor"));
    if (parts === "invalid") throw new Bad("invalid_cursor");
    let after: { revision: number; generation: number; digest: string; key: OrderKey } | null = null;
    if (parts) {
      const [version, kind, eventId, revision, generation, digest, rank, name, t] = parts;
      if (parts.length !== 9 || version !== 1 || kind !== "signups" || eventId !== id || !safeInt(revision) || !safeInt(generation) || !text(digest, 32) || !HEX32.test(digest) || !safeInt(rank) || rank < 0 || rank > 2 || !text(name, 512) || !text(t, 32) || !HEX32.test(t)) throw new Bad("invalid_cursor");
      after = { revision, generation, digest, key: [rank, name, t] };
    }
    const viewer = viewerOf(ctx);
    const limit = scanLimit(env);
    const out = await admittedCommunityRead(env, ctx, [
      // .373: recheck the assignment inside the same read as the private roster.
      env.DB.prepare(`SELECT ${eventColumns()}, ${QUAL_CREATOR}, ${formSql338('e.id')} signup_form,
        ((${assistantSql373("?1", "?2")}) AND ${qualifiesSql("?2")}) AS assistant_ok
        FROM community_events e WHERE e.id = ?1 AND e.op_id NOT LIKE 'team316:%'`).bind(id, viewer.id),
      env.DB.prepare(
        `WITH ${currentGroups376(env)}
         SELECT g.party, g.discord_id IS NOT NULL AS seated, s.discord_id, s.status, s.character_name, s.raid_role, s.updated_at, s.rsvp_starts_at, ${eventParticipantNameSql226(env,'u','')} AS display_name, (SELECT r.ref FROM community_refs r WHERE r.discord_id = s.discord_id) AS ref, s.decision, s.decision_revision,
           d.class_name, d.spec, s.decided_at, (${offerSql374("s", "s.rsvp_starts_at")}) AS offer_pending
         FROM community_event_signups s JOIN site_users u ON u.discord_id = s.discord_id
         LEFT JOIN groups376 g ON g.discord_id=s.discord_id
         LEFT JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id AND s.status IN ('yes','tentative')
         WHERE s.event_id = ?1 AND ${eventParticipantSql226(env,"s.discord_id")} LIMIT ?2`,
      ).bind(id, limit + 1),
      env.DB.prepare(`${MY_RAID_ANSWER} WHERE s.event_id = ?1 AND s.discord_id = ?2`).bind(id, viewer.id),
      env.DB.prepare("SELECT event_id, state, source, reason_code, recorded_at FROM community_event_attendance WHERE event_id = ?1 AND discord_id = ?2").bind(id, viewer.id),
      hintStatement(env, viewer.id), // round 5
      raidMetaStatement381(env, id),
      ...(ctx.capabilities.confirmedGuildData&&visibilityEnabled382(env)?[visibilityStatement382(env,id,viewer.id)]:[]),
    ]);
    if (out === FENCE_REFUSED) return communityReadRefusal(env, request); // .67: the reader's admission at the payload
    const [ev, signups, mine, own, hintRow] = out;
    const e = (ev!.results as (EventRow & { creator_ok: number; raid: number; assistant_ok: number })[])[0];
    if (!e) return apiJson({ error: "event_not_found" }, 404);
    if (after && (after.revision !== e.revision || after.generation !== e.signup_generation)) return apiJson({ error: "cursor_stale" }, 409);
    type SignupRow = { discord_id: string; status: RsvpStatus; character_name: string | null; raid_role: RaidRole | null; updated_at: number; rsvp_starts_at: number; display_name: string; ref: string | null; decision: Decision | null; decision_revision: number; class_name: string | null; spec: string | null };
    const all = signups!.results as (SignupRow & { offer_pending: number; decided_at: number | null; seated: number; party: number | null })[];
    const offer = (r: typeof all[number] | undefined) => e.raid === 1 && e.status === "scheduled" && r && r.rsvp_starts_at === e.starts_at
      ? offerFrom374(r.offer_pending, r.decided_at, e.starts_at, r.decision_revision) : null;
    if (all.length > limit) return apiJson({ error: "events_too_large" }, 503);
    const counts = tally(all.map((r) => {
      const current = r.rsvp_starts_at === e.starts_at;
      return { status:r.status, raid_role:r.raid_role, n:1, current_n:Number(current),
        confirmed:Number(current && r.status==="yes" && r.decision==="accepted"),
        provisional:Number(current && r.status==="tentative" && r.decision==="accepted"),
        waitlisted:Number(current && r.status!=="no" && r.decision==="bench"),
        earlier:Number(!current && r.status!=="no") };
    }), all.filter((r) => r.decision === "accepted").length);
    const ordered = (await Promise.all(all.map(async (r) => ({ r, key: [RANK[r.status], fold(r.display_name), await tie(id, r.discord_id)] as OrderKey })))).sort((a, b) => cmp(a.key, b.key));
    const digest = await orderDigest(ordered.map((x) => x.key));
    if (after && after.digest !== digest) return apiJson({ error: "cursor_stale" }, 409);
    const remaining = after ? ordered.filter((x) => cmp(x.key, after!.key) > 0) : ordered;
    const page = remaining.slice(0, EVENT_LIMITS.pageSize);
    const last = page.at(-1);
    // Round 5: the sign-up refs (what a roster decision names) go to an organizer as before, and to a viewer PROVED to
    // manage this event: the creator officer (the read CL2-016 already makes for an own event), a War Head (database
    // proof, tried only when the hint names the viewer) or a High Council role holder (one Discord read, made only when
    // the hint says High Council: a member without such a hint costs no provider call, as before).
    const hint = hintOf(hintRow);
    let shown = await shownViewer(env, ctx, [e.created_by], hint);
    const ownEvent = e.created_by !== null && e.created_by === viewer.id;
    // Listed organizers receive refs for attendance on any event, but only
    // manage their own. A display hint never proves cross-event authority.
    let proved = shown.roleSenior || (ownEvent && (viewer.organizer || shown.officer));
    if (!proved && hint.warHead) { const warHead = await eventWarHeadNow(env, ctx); if (warHead) { shown = { ...shown, senior: true, warHead }; proved = true; } else shown = { ...shown, senior: shown.roleSenior || hint.council }; }
    if (!proved && hint.council) { shown = withRoles({ ...shown, senior: viewer.senior }, await rolesOnce(env, ctx)); proved = shown.roleSenior; } // a fresh answer replaces the hint
    if (!proved && !ownEvent && e.created_by && e.assistant_ok === 1 && ctx.capabilities.confirmedGuildData && await assistant373(env, viewer.id, e.id)) {
      shown = { ...shown, assistantEvent: e.id };
      proved = true;
    }
    const refs = viewer.organizer || proved;
    await calendarDetails386(env,[e]);
    // .421: a selected lead has assistant appointments on this one date.
    // Reuse the current grant and Forever standing check in the card read.
    const raidMeta = e.raid === 1 ? await presentRaidMeta381(env, out[5]?.results[0] as Record<string, unknown>|undefined, viewer.id, false, proved, e.creatorVisible===true) : null;
    const canDelegate = proved && (ownEvent || raidMeta?.leaderId === viewer.id) && e.creator_ok === 1 &&
      ctx.capabilities.confirmedGuildData && e.raid === 1 && e.status === "scheduled";
    const event = { ...eventShape(e, counts, (mine!.results as MineRow[])[0], shown, e.creator_ok === 1, ctx.features.has("attendance") ? (own!.results as OwnAttendance[])[0] : undefined),
      ...(e.status==="cancelled" ? await deleteControls398(env,ctx,e) : {}),
      ...(raidMeta ? { raidMeta } : {}),
      ...(e.raid===1&&out[6]?{cardVisibility:await webVisibility382(env,ctx,out[6].results[0])}:{}),
      canEditGroups: proved && mayManage(shown, e.created_by, "manage", e.id) && ctx.capabilities.confirmedGuildData &&
        e.created_by !== null && e.raid === 1 && e.status === "scheduled" && e.starts_at > now(),
      canDelegate, isRaid: e.raid === 1, myOffer: await (async () => {
        const mine = offer(all.find(r => r.discord_id === viewer.id));
        return mine && {...mine, needsApplication: !await storedApplication417(env,id,viewer.id)};
      })() };
    // .357: show a declared build only to its owner or the manager of this
    // specific upcoming raid. A ref alone is not management authority.
    const declared = (r: SignupRow) => {
      const cls = r.class_name;
      if (!cls || !Object.hasOwn(APPLICATION_SPECS_219, cls) || r.status === "no" ||
          e.status !== "scheduled" || e.starts_at <= now() || e.starts_at !== r.rsvp_starts_at ||
          (viewer.id !== r.discord_id && !(event.canManage && proved))) return {};
      const spec = APPLICATION_SPECS_219[cls]!.find(v => v.key === r.spec);
      return { signupClass:cls, ...(spec ? { signupSpec:spec.key } : {}) };
    };
    // The assistant grant applies only to this date. Independently prove
    // any rights on the assistant's own earlier raids for the history read.
    const warnings = event.canEditGroups && event.canManage && ctx.features.has('attendance')
      ? await signupWarnings399(env,ctx,shown.assistantEvent && !viewer.organizer
        ? withRoles(shown,await rolesOnce(env,ctx)) : shown,e) : new Map<string,number>();
    if (warnings===FENCE_REFUSED) return refusal(env,request,'confirmedGuildData');
    const signup = ({ r }: typeof ordered[number]) => ({
      ...(warnings.has(r.discord_id) ? { repeatNoShows:warnings.get(r.discord_id) } : {}),
      ...declared(r), groupNumber: r.party, offer: viewer.id === r.discord_id || (event.canManage && proved) ? offer(r) : null,
      ...(refs ? { ref: r.ref, decisionRevision: r.decision_revision } : {}),
      displayName: r.display_name, status: r.status, character: r.character_name, raidRole: r.raid_role,
      updatedAt: secondsToIso(r.updated_at), changedSinceRsvp: r.rsvp_starts_at !== e.starts_at, decision: r.decision ?? null,
    });
    return apiJson({
      event, signups: page.map(signup),
      // Pages of expressions of interest can outnumber the actual raid. Keep
      // the complete confirmed layout on one snapshot with the same privacy.
      groupSeats: ordered.filter(({ r }) => r.seated === 1).map(signup),
      nextCursor: remaining.length > EVENT_LIMITS.pageSize && last ? encodeCursor([1, "signups", id, e.revision, e.signup_generation, digest, ...last.key]) : null,
    });
  } catch (e) {
    return bad(e) ?? Promise.reject(e);
  }
}

// ---------- RSVP ----------
/**
 * Owner item 3, stage 1 (14 Oct 2026): the RSVP write as ONE builder shared by the website (`rsvp`) and the Discord
 * buttons (community-event-buttons.ts). The first statement is the admitted one: the event is open, the answer's own
 * revision matches (or `anyRevision`, for a button, which states the member's answer now rather than editing a known
 * one), the event revision matches when `eventRevision` is given (a button carries the revision it was posted for),
 * capacity and calendar room are judged in the statement, and `fence` is the caller's admission predicate (the site's
 * session fence at ?2/?3/?14, or the Discord member fence at ?2). Every later statement requires the nonce.
 */
export interface RsvpWrite { application?:Application417; importPreference?:string; teamScope?: string; eventId: string; me: string; status: RsvpStatus; character: { name: string; key: string } | null; raidRole: RaidRole | null; keepChar: boolean; keepRole: boolean; revision: number; anyRevision: boolean; eventRevision: number; nonce: string; newRef: string; at: number; limit: number; fence: string; sessionVersion: number; expiresAt: number; remindMention: 0 | 1 | null }
export function rsvpStatements(env: Env, w: RsvpWrite & {reserveKey?:string}): D1PreparedStatement[] {
  const app = w.application;
  // Every channel uses this gate, including stale buttons and date imports.
  // Tie the questions and class revision to the admitted statement.
  const proof=w.importPreference?'?19':'?18';
  const applicationGate=w.teamScope||w.status==='no'||!app&&!foreverRaidMode(env)?'':app ? `AND ${raid376('e')}
      AND ${formSql338('e.id')} IS json_extract(${proof},'$.form')
      AND COALESCE((SELECT revision FROM raid_signup_details333 WHERE event_id=e.id AND discord_id=?2),0)=json_extract(${proof},'$.revision')`
    :`AND NOT ${raid376('e')}`;
  const classChange=app?`OR NOT EXISTS(SELECT 1 FROM raid_signup_details333 d417 WHERE d417.event_id=?1 AND d417.discord_id=?2
     AND d417.class_name=json_extract(${proof},'$.cls') AND d417.spec=json_extract(${proof},'$.spec'))`:'';
  // A same-start yes reserves its place through a temporary verification or subgroup hold.
  // Answer changes and actual team departure release it. Moving the raid requires a fresh confirmation.
  const currentStart = w.teamScope ? " AND o.rsvp_starts_at=e.starts_at" : "";
  const heldPlaces = w.teamScope ? `(SELECT COUNT(*) FROM community_event_signups o WHERE o.event_id=e.id AND o.status='yes'${currentStart})` : placesHeld(env,"?1");
  // .374: only the member's explicit confirmation can turn a current offer into a confirmed seat.
  // A changed start retires the original decision on the next application, never confirming it.
  const offerGuard = w.teamScope || w.status === "no" ? "" : `AND NOT EXISTS (
    SELECT 1 FROM community_event_signups pending374 WHERE pending374.event_id=e.id AND pending374.discord_id=?2
      AND (${offerSql374("pending374","e.starts_at")}))`;
  const movedOffer = w.teamScope || w.status === "no" ? "0" : `(community_event_signups.rsvp_starts_at<>excluded.rsvp_starts_at
    AND (${offerSql374("community_event_signups","community_event_signups.rsvp_starts_at")}))`;
  // On automatic dates, clearing to NULL would let the regular policy turn
  // the obsolete offer straight into a confirmed seat in this same batch.
  const reoffer = w.teamScope || w.status === "no" ? "0" : `(${movedOffer} AND ${seatPolicySql335('?1')} IS NOT NULL)`;
  // A repeat of the same signup keeps its assigned seat, including when an
  // organizer has since overridden a class limit for a different member.
  const changedAuto=w.teamScope?'0':`(excluded.status='yes' AND community_event_signups.decision='accepted' AND
    (community_event_signups.rsvp_starts_at IS NOT excluded.rsvp_starts_at OR (?11=0 AND community_event_signups.raid_role IS NOT excluded.raid_role) OR
     (?10=0 AND community_event_signups.character_key IS NOT excluded.character_key) ${classChange}) AND ${automaticSeatSql335('community_event_signups')})`;
  const hold=w.teamScope||w.status!=='no'?'0':`community_event_signups.decision IN('bench','declined') AND community_event_signups.rsvp_starts_at IS excluded.rsvp_starts_at AND
    ${seatPolicySql335('?1')} IS NOT NULL AND NOT ${automaticSeatSql335('community_event_signups')}`;
  // ?1 event, ?2 me, ?3 version (fence), ?4 status, ?5 name, ?6 key, ?7 role, ?8 now, ?9 revision, ?10 keepChar, ?11 keepRole, ?12 nonce, ?13 limit, ?14 expiry (fence), ?15 anyRevision, ?16 eventRevision (0 = any), ?17 remindMention (NULL = keep)
  return [
    env.DB.prepare(
      `INSERT INTO community_event_signups (event_id, discord_id, status, character_name, character_key, raid_role, revision, rsvp_starts_at, updated_at, write_nonce, remind_mention)
       SELECT e.id, ?2, ?4, ?5, ?6, ?7, 1, e.starts_at, ?8, ?12, COALESCE(?17, 0) FROM community_events e
       WHERE e.id = ?1 AND e.status = 'scheduled' AND e.starts_at > ${DB_NOW} AND (?16 = 0 OR e.revision = ?16)
         AND ${w.teamScope ? "e.op_id='team316:'||e.id" : "e.op_id NOT LIKE 'team316:%'"}
         AND (?4='no' OR ${cutoffSql332()} > ${DB_NOW})
         ${offerGuard} ${applicationGate}
         AND (?15 = 1 OR ?9 = 0 OR EXISTS (SELECT 1 FROM community_event_signups o WHERE o.event_id = ?1 AND o.discord_id = ?2 AND o.revision = ?9))
         AND (?4 <> 'yes' OR e.capacity IS NULL OR ${w.teamScope?'0':interest376('e')} OR EXISTS (SELECT 1 FROM community_event_signups o WHERE o.event_id = ?1 AND o.discord_id = ?2 AND o.status = 'yes'${currentStart}) OR ${heldPlaces} < e.capacity
              OR ${w.importPreference?'0':seatPolicySql335('e.id')+' IS NOT NULL'})
         AND ${calendarRoom("json_array(?2)", "?13")}
         AND ${w.fence}
       ON CONFLICT(event_id, discord_id) DO UPDATE SET
         status = CASE WHEN ${reoffer} OR (excluded.status='yes' AND community_event_signups.decision IN('bench','declined') AND ${w.teamScope?'0':seatPolicySql335('?1')+' IS NOT NULL'}) THEN 'tentative' ELSE excluded.status END,
         character_name = CASE WHEN ?10 = 1 THEN community_event_signups.character_name ELSE excluded.character_name END,
         character_key = CASE WHEN ?10 = 1 THEN community_event_signups.character_key ELSE excluded.character_key END,
         raid_role = CASE WHEN ?11 = 1 THEN community_event_signups.raid_role ELSE excluded.raid_role END,
         remind_mention = CASE WHEN ?17 IS NULL THEN community_event_signups.remind_mention ELSE ?17 END,
         decision = CASE WHEN ${reoffer} THEN 'bench' WHEN (excluded.status = 'no' AND NOT (${hold})) OR ${changedAuto} OR ${movedOffer} THEN NULL ELSE community_event_signups.decision END,
         decided_by = CASE WHEN excluded.status = 'no' OR ${movedOffer} THEN NULL ELSE community_event_signups.decided_by END,
         decided_at = CASE WHEN (excluded.status = 'no' AND NOT (${hold})) OR ${movedOffer} THEN NULL ELSE community_event_signups.decided_at END,
         decision_revision = CASE WHEN (excluded.status = 'no' AND (community_event_signups.status <> 'no' OR community_event_signups.decision IS NOT NULL)) OR ${movedOffer} THEN community_event_signups.decision_revision + 1 ELSE community_event_signups.decision_revision END,
         revision = community_event_signups.revision + 1, rsvp_starts_at = excluded.rsvp_starts_at, updated_at = excluded.updated_at, write_nonce = excluded.write_nonce
       WHERE ?15 = 1 OR community_event_signups.revision = ?9 RETURNING write_nonce AS confirmed_nonce`,
    ).bind(w.eventId, w.me, w.sessionVersion, w.status, w.character?.name ?? null, w.character?.key ?? null, w.raidRole, w.at, w.revision, w.keepChar ? 1 : 0, w.keepRole ? 1 : 0, w.nonce, w.limit, w.expiresAt, w.anyRevision ? 1 : 0, w.eventRevision, w.remindMention, ...(w.importPreference ? [w.importPreference] : []), ...(w.teamScope ? [w.teamScope] : []),
      ...(app?[JSON.stringify({form:app.form,revision:app.detailsRevision,cls:app.cls,spec:app.spec})]:[])),
    ...(app?applicationWrites417(env,w.eventId,w.me,w.nonce,app):[]),
    ...(w.teamScope||w.importPreference?[]:w.status==='no'?[...captureWithdrawnHold335(env,w.eventId,w.me,w.nonce),forgetAutomaticSeat335(env,w.eventId,w.me,w.nonce)]:
      [restoreWithdrawnHold335(env,w.eventId,w.me,w.nonce),...guildSeatStatements335(env,w.eventId,w.me,w.nonce,w.status)]),
    ...(!w.teamScope&&w.status==='yes'?[recordAttending335(env,w.eventId,w.me,w.nonce)]:[]),
    ...(!w.teamScope?[pruneSeatRecords335(env,w.eventId,w.me,w.nonce)]:[]),
    ...(!w.teamScope&&!w.importPreference?[retireReserve343(env,w.eventId,w.me,w.nonce,w.reserveKey)]:[]),
    ...(!w.teamScope&&w.status==='no'?withdrawLegacy392(env,w.eventId,w.me,w.nonce):[]),
    env.DB.prepare("UPDATE community_events SET signup_generation = signup_generation + 1 WHERE id = ?1 AND EXISTS (SELECT 1 FROM community_event_signups WHERE event_id = ?1 AND discord_id = ?2 AND write_nonce = ?3)").bind(w.eventId, w.me, w.nonce),
    refAfterSignup(env, w.eventId, w.me, w.nonce, w.newRef, w.at),
    env.DB.prepare("INSERT INTO audit (ts, actor, action, subject, details) SELECT ?3, ?2, 'community.rsvp', ?1, NULL WHERE EXISTS (SELECT 1 FROM community_event_signups WHERE event_id = ?1 AND discord_id = ?2 AND write_nonce = ?4)").bind(w.eventId, w.me, w.at, w.nonce),
  ];
}
export type RsvpState = { raid:number; moved: number; offer_pending: number; status: string; revision: number; started: number; deadline_passed:number; capacity: number | null; yes: number; mine_revision: number | null; mine_status: string | null; in_calendar: number; calendar_room: number };
/** Why an RSVP write did not land, from fresh facts in one statement: the same questions the write asked. */
export const rsvpRefusalState = (env: Env, eventId: string, me: string, limit: number) => env.DB.prepare(
  `SELECT e.status, e.revision, ${raid376("e")} AS raid, ${rescheduledRaid416} AS moved, (e.starts_at <= ${DB_NOW}) AS started, (${cutoffSql332()} <= ${DB_NOW}) AS deadline_passed, CASE WHEN ${interest376('e')} THEN NULL ELSE e.capacity END AS capacity, ${placesHeld(env, "e.id")} AS yes,
          (SELECT revision FROM community_event_signups o WHERE o.event_id = e.id AND o.discord_id = ?2) AS mine_revision,
          (SELECT status FROM community_event_signups o WHERE o.event_id = e.id AND o.discord_id = ?2) AS mine_status,
          EXISTS(SELECT 1 FROM community_event_signups pending374 WHERE pending374.event_id=e.id AND pending374.discord_id=?2
            AND (${offerSql374("pending374","e.starts_at")})) AS offer_pending,
          ${inCalendar("?2")} AS in_calendar, ${calendarRoom("json_array(?2)", "?3")} AS calendar_room
   FROM community_events e WHERE e.id = ?1 AND e.op_id NOT LIKE 'team316:%'`,
).bind(eventId, me, limit).first<RsvpState>();
const missingApplication417=()=>apiJson({error:'raid_application_required',
  message:'Enter your in-game first and last name, role, class, specialization and every raid answer.'},400);
/** PUT /api/community/events/rsvp {eventId, status, character?, raidRole?, revision} → {event} */
export async function rsvp(request: Request, env: Env, ctx: CommunityContext): Promise<Response> {
  const no = await gate(request, env, ctx, "events");
  if (no) return no;
  const reload = needPage(request);
  if (reload) return reload;
  const me = ctx.subject!.discordId;
  const rateLimitAt448280=consumeRateLimit280(`cr:${me}`,30,60);
  if (rateLimitAt448280.limited) return apiJson({ error: "slow_down", message: "Too many answers in one minute. Wait a moment, then try again." }, 429,rateLimitHeaders280(rateLimitAt448280));
  try {
    const body = await bodyOf(request, ["eventId", "status", "character", "raidRole", "revision", "remindMention", "cardChoice", "cardStamp", "eventRevision", ...applicationFields417]);
    const eventId = idOf(body.eventId);
    const revision = revisionOf(body.revision, 0);
    const choice=body.cardChoice, eventRevision=choice===undefined&&body.eventRevision===undefined?0:revisionOf(body.eventRevision,1);
    const staleCard=()=>apiJson({error:"stale_card_choice",message:"Your raid or sharing choice changed. Review the current signup before sharing."},409);
    if(choice==="show"||choice==="hide"){
      // Sharing alone must not record a new RSVP, consume an offer, or change reminders.
      if(["status","character","raidRole","remindMention",...applicationFields417].some(k=>Object.hasOwn(body,k)))throw new Bad("invalid_status");
      const saved=await siteChoice382(env,ctx,eventId,eventRevision,revision,body.cardStamp,choice,"");
      return saved&&"shown" in saved?apiJson({shown:saved.shown}):staleCard();
    }
    if(choice!==undefined&&choice!=="signup"&&choice!=="signupHidden"||choice===undefined&&"cardStamp" in body||
       choice==="signup"&&body.status==="no")throw new Bad("invalid_status");
    if (!(RSVP_STATUSES as readonly unknown[]).includes(body.status)) throw new Bad("invalid_status");
    const status = body.status as RsvpStatus;
    let character: { name: string; key: string } | null = null;
    if (body.character !== undefined && body.character !== null) {
      const v = validateName(isRecord(body.character) ? body.character.name : body.character);
      if (!v.ok) throw new Bad("invalid_character");
      character = { name: v.name, key: v.key };
    }
    if (body.raidRole !== undefined && body.raidRole !== null && !(RAID_ROLES as readonly unknown[]).includes(body.raidRole)) throw new Bad("invalid_raid_role");
    const raidRole = (body.raidRole ?? null) as RaidRole | null;
    // stage 2: the reminder-mention choice; absent or null keeps the stored choice
    let remindMention: 0 | 1 | null = null;
    if (body.remindMention !== undefined && body.remindMention !== null) {
      if (body.remindMention !== true && body.remindMention !== false) throw new Bad("invalid_remind_mention");
      remindMention = body.remindMention ? 1 : 0;
    }
    let application:Application417|undefined;
    if(status!=='no'&&applicationFields417.some(k=>Object.hasOwn(body,k))){
      const source=await admittedRead(env,ctx,'confirmedGuildData',[
        env.DB.prepare(`SELECT ${formSql338('e.id')} signup_form FROM community_events e WHERE e.id=?1 AND ${raid376('e')}`).bind(eventId)
      ]);
      if(source===FENCE_REFUSED)return refusal(env,request,'confirmedGuildData');
      const row=source[0]?.results[0] as {signup_form:string|null}|undefined;
      if(!row)throw new Bad("invalid_status");
      application=readApplication417({...body,character:character?.name},row.signup_form)??undefined;
      if(!application||!eventRevision)return missingApplication417();
    }
    const t = now();
    const nonce = randomToken(), newRef = randomToken();
    const limit = scanLimit(env);
    const share=choice?await siteChoice382(env,ctx,eventId,eventRevision,revision,body.cardStamp,choice,nonce):null;
    if(choice&&!share?.grant)return staleCard();
    // .416: an old tab cannot silently answer a new raid time. Legacy
    // forms remain usable for dates which have never moved.
    const clockFence = eventRevision ? "" : " AND NOT " + rescheduledRaid416;
    const writes = rsvpStatements(env, {
      application,reserveKey:body.character===undefined?undefined:await reserveKey343(env,eventId,me,character?.key??null),
      eventId, me, status, character, raidRole, keepChar: body.character === undefined, keepRole: body.raidRole === undefined, revision, anyRevision: false, eventRevision, nonce, newRef, at: t, limit, remindMention,
      fence: fenceSql("confirmedGuildData", 2, 3, 14, ctx.subject!.privacyGeneration, ctx.subject!.accountIncarnation)+clockFence+(share?.fence??""), sessionVersion: ctx.subject!.sessionVersion, expiresAt: ctx.subject!.expiresAt,
    });
    if(share?.grant)writes.push(share.grant);
    const out = await admitted(env,ctx,writes);
    if (out !== FENCE_REFUSED) return apiJson(await readEventAfterWrite(env, ctx, eventId));
    const state = await rsvpRefusalState(env, eventId, me, limit);
    if (!state) return apiJson({ error: "event_not_found" }, 404);
    const event = await loadEvent(env, ctx, eventId);
    if (state.status === "cancelled") return apiJson({ error: "event_cancelled", event }, 410);
    if (state.started === 1) return apiJson({ error: "event_started", event }, 409); // .67: the database clock, like the statement
    if (status !== "no" && state.deadline_passed) return apiJson({error:"signup_deadline_passed", event},409);
    if (share&&state.revision!==eventRevision)return staleCard();
    if (eventRevision ? eventRevision!==state.revision : state.moved)
      return apiJson({error:"stale_revision", event, message:"The raid changed. Check the new time before answering."},409);
    if ((state.mine_revision ?? 0) !== revision) return apiJson({ error: "stale_revision", event }, 409);
    if (status !== "no" && state.offer_pending) return apiJson({ error: "seat_offer_pending", event,
      message: "Review your seat offer on this raid to confirm it or withdraw." }, 409);
    if (status!=='no'&&state.raid&&foreverRaidMode(env)&&!application) return missingApplication417();
    const wantsPlace = status === "yes" && state.capacity !== null && state.mine_status !== "yes";
    if (wantsPlace && state.yes >= state.capacity!) return apiJson({ error: "event_full", event }, 409);
    if (state.in_calendar !== 1 && state.calendar_room !== 1) return apiJson({ error: "calendar_full", event }, 409);
    if (application&&state.raid) return apiJson({error:'stale_revision',event,message:'Your raid details changed. Review the current signup and try again.'},409);
    const fresh = await communityContext(env, request);
    if ((wantsPlace || state.in_calendar !== 1) && fresh.capabilities.confirmedGuildData) return apiJson({ error: wantsPlace ? "event_full" : "calendar_full", event }, 409);
    return refusal(env, request, "confirmedGuildData");
  } catch (e) {
    return bad(e) ?? Promise.reject(e);
  }
}

// ---------- organizer writes ----------
export const historyStatement = (env: Env, eventId: string, action: "created" | "updated" | "cancelled", actor: string, at: number, fields: string[], nonce: string) =>
  env.DB.prepare("INSERT INTO community_event_changes (event_id, action, actor, at, fields) SELECT ?1, ?6, ?2, ?3, ?4 WHERE EXISTS (SELECT 1 FROM community_events WHERE id = ?1 AND nonce = ?5)").bind(eventId, actor, at, JSON.stringify(fields), nonce, action);
export async function opHash(v: EventValues, card: readonly (string | null)[] = []): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(["event-create-v1", v.title, v.details, v.startsAt, v.durationMin, v.capacity, roleTargetsText(v.roleTargets), ...card])));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** POST /api/community/events {opId, title, details?, startsAt, durationMin, capacity?, roleTargets?} → {event}; the id IS the opId. */
export async function createEvent(request: Request, env: Env, ctx: CommunityContext): Promise<Response> {
  if (!ctx.features.has("events")) return featureOff();
  if (!ctx.subject || !ctx.capabilities.applicantWrite || ctx.facts.banned) return refusal(env, request, "confirmedGuildData");
  const reload = needPage(request);
  if (reload) return reload;
  try {
    const body = await bodyOf(request, ["opId", "kind", "viewer", "leaderId", "channelId", "postId", ...EVENT_FIELDS]);
    const scoped = body.kind === "event" || body.kind === "raid";
    if (!scoped && (body.kind !== undefined || body.viewer !== undefined)) return apiJson({ error: "invalid_request" }, 400);
    if (!scoped && !ctx.capabilities.confirmedGuildData) return refusal(env, request, "confirmedGuildData");
    const id = idOf(body.opId, "invalid_op_id");
    const t = now();
    const v: EventValues = {
      title: parseField("title", body.title, t) as string,
      details: body.details === undefined ? "" : (parseField("details", body.details, t) as string),
      startsAt: parseField("startsAt", body.startsAt, t) as number,
      durationMin: parseField("durationMin", body.durationMin, t) as number,
      capacity: body.capacity === undefined ? null : (parseField("capacity", body.capacity, t) as number | null),
      roleTargets: body.roleTargets === undefined ? null : (parseField("roleTargets", body.roleTargets, t) as RoleTargets | null),
    };
    assertTargetsFit(v);
    const permission = await schedulingAuthority370(env, ctx), creator = permission.creator;
    if (scoped && body.viewer !== permission.viewer) return apiJson({ error: "account_changed", message: "Reopen the scheduling form with your current account." }, 409);
    if (scoped ? !(body.kind === "raid" ? permission.raid : permission.event) : !(creator.organizer || creator.anyOfficer)) return notCreator();
    const cap = permission.roster ? "confirmedGuildData" : "applicantWrite";
    const operation = body.kind === "event" ? "community370:" + id : id;
    const hasPicker = ['leaderId','channelId','postId'].some(k=>Object.hasOwn(body,k));
    if (hasPicker && body.kind!=='raid') return apiJson({ error: "invalid_request" },400);
    if (body.leaderId && !permission.roster) return apiJson({ error:"schedule_access", message:"A verified guild organizer must add a second leader." },403);
    let meta;
    try { meta=body.kind==='raid'?await prepareRaidMeta381(env,ctx.subject!.discordId,body,'Web planner',id):null; }
    catch { return apiJson({error:'invalid_raid_choices',message:'Check the current leader and channel choices before scheduling.'},400); }
    const hash = await opHash(v,meta?.key);
    const endsAt = v.startsAt + v.durationMin * 60;
    const me = ctx.subject!.discordId, nonce = randomToken();
    let forum:D1PreparedStatement[]=[];
    if (meta) {
      const {calendarForum417,ForumInput342,publicRaid417}=await import('./raid-forum342');
      if(publicRaid417(v.title,meta.postId)&&(!v.details.trim()||!v.capacity))
        return apiJson({error:'invalid_raid_setup',field:!v.details.trim()?'details':'capacity',message:'Enter public raid details and the number of roster seats.'},400);
      try {
        forum=await calendarForum417(env,{id,title:v.title,starts_at:v.startsAt,duration_min:v.durationMin,revision:1,
          actor:me,birth:ctx.subject!.accountIncarnation,generation:ctx.subject!.privacyGeneration,
          version:ctx.subject!.sessionVersion,retain:endsAt+EVENT_RETENTION_S},nonce,meta.postId);
      } catch(err) {
        if(err instanceof ForumInput342)return apiJson({error:'invalid_raid_setup',message:err.message},400);
        throw err;
      }
    }
    // ?1 id, ?2 me, ?3 version
    const out = await admitted(env, ctx, [
      env.DB.prepare(
        `INSERT INTO community_events (id, op_id, op_hash, title, details, starts_at, duration_min, ends_at, capacity, role_targets, status, created_by, revision, nonce, created_at, updated_at, retain_until)
         SELECT ?1, ?16, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, 'scheduled', ?2, 1, ?12, ?13, ?13, ?14 WHERE ${fenceSql(cap, 2, 3, 15,ctx.subject!.privacyGeneration,ctx.subject!.accountIncarnation)}
         AND ${availableEventId398("?1")} AND NOT EXISTS(SELECT 1 FROM members WHERE discord_id=?2 AND banned=1) ${meta?.guard(17)??""}
         ON CONFLICT DO NOTHING`,
      ).bind(id, me, ctx.subject!.sessionVersion, hash, v.title, v.details, v.startsAt, v.durationMin, endsAt, v.capacity, roleTargetsText(v.roleTargets), nonce, t, endsAt + EVENT_RETENTION_S, ctx.subject!.expiresAt, operation, ...(meta?.leaderId?[meta.leaderId]:[])),
      historyStatement(env, id, "created", me, t, [], nonce),
      ...(meta?raidMetaHistory381(env,id,me,t,nonce,meta):[]),
      ...forum,
      env.DB.prepare("INSERT INTO audit (ts, actor, action, subject, details) SELECT ?2, ?3, 'community.event_created', ?1, NULL WHERE EXISTS (SELECT 1 FROM community_events WHERE id = ?1 AND nonce = ?4)").bind(id, t, me, nonce),
    ]);
    if (out !== FENCE_REFUSED) return apiJson(permission.roster ? await readEventAfterWrite(env, ctx, id, creator) : { scheduledId: id });
    const lookup = await admittedRead(env, ctx, cap, [
      env.DB.prepare("SELECT created_by, op_id, op_hash FROM community_events WHERE id=?1 AND NOT EXISTS(SELECT 1 FROM members WHERE discord_id=?2 AND banned=1)").bind(id, me),
      env.DB.prepare(`SELECT 1 WHERE NOT ${availableEventId398("?1")}`).bind(id),
    ]);
    if (lookup === FENCE_REFUSED) return refusal(env, request, cap);
    const existing = lookup[0]!.results[0] as { created_by: string | null; op_id: string; op_hash: string | null } | undefined;
    if (lookup[1]!.results.length || (existing && (existing.created_by !== me || existing.op_hash !== hash || existing.op_id !== operation))) return apiJson({ error: "op_conflict" }, 409);
    if (scoped && existing) return apiJson({ scheduledId: id, replay: true });
    const fresh = existing ? await communityContext(env, request) : null;
    if (existing && fresh && (fresh.capabilities.organizer || (creator.anyOfficer && fresh.capabilities.confirmedGuildData))) return apiJson({ ...(await readEvent(env, ctx, id, creator)), replay: true });
    return refusal(env, request, "confirmedGuildData");
  } catch (e) {
    return bad(e) ?? Promise.reject(e);
  }
}

// Signup target edits and capacity edits share the event revision. Keep the aggregate on the same guarded target record.
const compositionSeats333 = `(SELECT COALESCE(MAX(CASE WHEN typeof(json_extract(c.fields,'$[2]'))='integer' THEN json_extract(c.fields,'$[2]') ELSE 101 END),0)
  FROM community_event_changes c WHERE c.event_id=community_events.id AND json_extract(c.fields,'$[0]')='compositionTargets333')`;
type Stored = { raid: number; community: number; id: string; title: string; details: string; starts_at: number; duration_min: number; capacity: number | null; role_targets: string | null; status: string; revision: number; created_by: string | null; created_at: number; yes: number; accepted: number; started: number; compositionSeats: number };
const stored = (env: Env, id: string) => env.DB.prepare(`SELECT ${raid376('community_events')} AS raid, (op_id='community370:'||id) AS community, id, title, details, starts_at, duration_min, capacity, role_targets, status, revision, created_by, created_at, ${placesHeld(env, "community_events.id")} AS yes, ${acceptedHeld(env, "community_events.id")} AS accepted, ${compositionSeats333} AS compositionSeats, (starts_at <= ${DB_NOW}) AS started FROM community_events WHERE id = ?1 AND op_id NOT LIKE 'team316:%'`).bind(id).first<Stored>();
async function organizerRefusal(env: Env, ctx: CommunityContext, row: Stored | null, viewer: Viewer, revision: number, at: number, editing = false): Promise<Response | null> {
  if (!row) return apiJson({ error: "event_not_found" }, 404);
  const event = () => ctx.capabilities.confirmedGuildData ? loadEvent(env, ctx, row.id, viewer) : null;
  // Round 5: another officer's event, or one whose creator is erased, is for the senior managers only (403, never a retry).
  if (!(editing && creatorEdit(viewer, row)) && !mayManage(viewer, row.created_by, "manage", row.id)) return viewer.organizer || viewer.anyOfficer ? notYours(viewer, row.created_by, { event: await event() }, 409) : notManager();
  if (row.status === "cancelled") return apiJson({ error: "event_cancelled", event: await event() }, 410);
  if (row.started === 1) return apiJson({ error: "event_started", event: await event() }, 409); // .67: the database clock, like the statement
  if (row.revision !== revision) return apiJson({ error: "stale_revision", event: await event() }, 409);
  return null;
}

/** POST /api/community/events/update {eventId, revision, ...fields} → {event} */
export async function updateEvent(request: Request, env: Env, ctx: CommunityContext): Promise<Response> {
  if (!ctx.features.has("events")) return featureOff();
  if (!ctx.subject || !ctx.capabilities.applicantWrite || ctx.facts.banned) return notManager();
  const reload = needPage(request);
  if (reload) return reload;
  try {
    const body = await bodyOf(request, ["eventId", "revision", "viewer", ...EVENT_FIELDS]);
    const eventId = idOf(body.eventId);
    const revision = revisionOf(body.revision, 1);
    const t = now();
    const given = EVENT_FIELDS.filter((f) => body[f] !== undefined);
    if (given.length === 0) throw new Bad("invalid_request");
    const parsed = new Map(given.map((f) => [f, parseField(f, body[f], t)]));
    const roster = ctx.capabilities.confirmedGuildData;
    const scoped = !roster || body.viewer !== undefined ? await schedulingAuthority370(env, ctx) : null;
    if (scoped && (!scoped.raid || body.viewer !== scoped.viewer)) return notManager();
    const row = await stored(env, eventId);
    if (!row) return scoped ? notManager() : notFound(env, ctx, "manage");
    const viewer = scoped?.creator ?? await authorityFor(env, ctx, row.created_by, "manage", eventId);
    if (scoped && !creatorEdit(viewer, row)) return notManager();
    const refused = await organizerRefusal(env, ctx, row, viewer, revision, t, true);
    if (refused) return refused;
    const current: EventValues = { title: row!.title, details: row!.details, startsAt: row!.starts_at, durationMin: row!.duration_min, capacity: row!.capacity, roleTargets: row!.role_targets ? (JSON.parse(row!.role_targets) as RoleTargets) : null };
    const next: EventValues = { ...current, ...(Object.fromEntries(parsed) as Partial<EventValues>) };
    // The accepted horizon belongs to the original creation, so repeated edits cannot keep the parent disposition forever.
    if (next.startsAt > row!.created_at + EVENT_LIMITS.horizonDays * 86400) throw new Bad("invalid_starts_at");
    const changed = EVENT_FIELDS.filter((f) => (f === "roleTargets" ? roleTargetsText(next.roleTargets) !== roleTargetsText(current.roleTargets) : next[f] !== current[f]));
    // A scheduler without roster access receives only a receipt. The planner
    // re-reads the creator form under the current role, never the member view.
    if (changed.length === 0) return apiJson({ ...(scoped ? { scheduledId: eventId } : await readEvent(env, ctx, eventId, viewer)), unchanged: true });
    // Only an edit of the places or the wanted roles is judged, so an older event stays editable for its other fields.
    if (changed.includes("capacity") || changed.includes("roleTargets")) assertTargetsFit(next);
    const lowers = next.capacity !== null && (current.capacity === null || next.capacity < current.capacity);
    const belowHeld = (held: number) => lowers && next.capacity !== null && next.capacity < held;
    const capacityRefusal = async () => apiJson({ error: "capacity_below_signups", event: scoped ? null : await loadEvent(env, ctx, eventId, viewer) }, 409);
    const acceptedRefusal = async () => apiJson({ error: "capacity_below_accepted", event: scoped ? null : await loadEvent(env, ctx, eventId, viewer) }, 409); // stage 2
    if (belowHeld(row!.yes)) return capacityRefusal();
    if (belowHeld(row!.accepted)) return acceptedRefusal();
    if (belowHeld(row!.compositionSeats)) throw new Bad("composition_targets_over_capacity");
    const endsAt = next.startsAt + next.durationMin * 60;
    const me = ctx.subject!.discordId, nonce = randomToken(), war = appointmentSql(viewer, 17);
    const editor = scoped || !mayManage(viewer, row.created_by, "manage", eventId)
      ? `created_by = ?3 AND ${creatorKindSql394(viewer, "community_events")} AND retain_until > ${DB_NOW}
         AND NOT EXISTS(SELECT 1 FROM members WHERE discord_id=?3 AND banned=1)`
      : `(created_by = ?3 OR ?15 = 1 OR ${war.sql})`;
    // ?1 id, ?2 revision, ?3 me, ?4 version, ?5.. values, ?15 admin or High Council role, ?16 expiry, ?17.. a War Head's appointment proof
    const out = await admitted(env, ctx, [
      env.DB.prepare(
        `UPDATE community_events SET title = ?5, details = ?6, starts_at = ?7, duration_min = ?8, ends_at = ?9, capacity = ?10, role_targets = ?11, retain_until = ?12, revision = revision + 1, nonce = ?13, updated_at = ?14
         WHERE id = ?1 AND op_id NOT LIKE 'team316:%' AND revision = ?2 AND status = 'scheduled' AND starts_at > ${DB_NOW} AND ?7 > ${DB_NOW} AND ?7 <= created_at + ${EVENT_LIMITS.horizonDays * 86400} AND ${editor}
           AND (?10 IS NULL OR (capacity IS NOT NULL AND ?10 >= capacity) OR (?10 >= ${placesHeld(env, "community_events.id")} AND ?10 >= ${acceptedHeld(env, "community_events.id")} AND ?10 >= ${compositionSeats333}))
           AND ${fenceSql(roster ? "confirmedGuildData" : "applicantWrite", 3, 4, 16,ctx.subject!.privacyGeneration,ctx.subject!.accountIncarnation)}`,
      ).bind(eventId, revision, me, ctx.subject!.sessionVersion, next.title, next.details, next.startsAt, next.durationMin, endsAt, next.capacity, roleTargetsText(next.roleTargets), endsAt + EVENT_RETENTION_S, nonce, t, roleFlag(viewer), ctx.subject!.expiresAt, ...war.values),
      ...retimeLegacy392(env,eventId,nonce),
      ...(changed.includes("startsAt") ? queueMove416(env,eventId,nonce,current.startsAt,me) : []),
      eventDeliveryChanged(env, eventId, nonce),
      eventReminderChanged(env, eventId, nonce),
      historyStatement(env, eventId, "updated", me, t, changed, nonce),
      env.DB.prepare("INSERT INTO audit (ts, actor, action, subject, details) SELECT ?2, ?3, 'community.event_updated', ?1, ?5 WHERE EXISTS (SELECT 1 FROM community_events WHERE id = ?1 AND nonce = ?4)").bind(eventId, t, me, nonce, JSON.stringify({ fields: changed })),
    ]);
    if (out !== FENCE_REFUSED) return apiJson(scoped ? { scheduledId: eventId } : await readEventAfterWrite(env, ctx, eventId, viewer));
    if (scoped) return apiJson({ error: "stale_revision" }, 409);
    const withdrawn = await withdrawnAppointment(env, ctx, viewer, row!.created_by, async () => ({ event: await loadEvent(env, ctx, eventId) }));
    if (withdrawn) return withdrawn;
    const after = await stored(env, eventId);
    const refusedAfter = await organizerRefusal(env, ctx, after, viewer, revision, t, true);
    if (refusedAfter) return refusedAfter;
    if (next.startsAt > after!.created_at + EVENT_LIMITS.horizonDays * 86400) throw new Bad("invalid_starts_at");
    if (belowHeld(after!.yes)) return capacityRefusal();
    if (belowHeld(after!.accepted)) return acceptedRefusal();
    if (belowHeld(after!.compositionSeats)) throw new Bad("composition_targets_over_capacity");
    if (lowers && (await stillManages(env, request, viewer))) return capacityRefusal();
    return refusal(env, request, "confirmedGuildData");
  } catch (e) {
    return bad(e) ?? Promise.reject(e);
  }
}

/** POST /api/community/events/cancel {eventId, revision} → {event} */
export async function cancelEvent(request: Request, env: Env, ctx: CommunityContext): Promise<Response> {
  const no = await gate(request, env, ctx, "events");
  if (no) return no;
  const reload = needPage(request);
  if (reload) return reload;
  try {
    const body = await bodyOf(request, ["eventId", "revision", "action", "proof", "confirm"]);
    const eventId = idOf(body.eventId);
    const revision = revisionOf(body.revision, 1);
    if (body.action === "deleteCancelled") {
      if (body.confirm !== "DELETE" || typeof body.proof !== "string" || new URL(request.url).search) throw new Bad("invalid_request");
      return await deleteCancelled398(env,ctx,eventId,revision,body.proof);
    }
    onlyKeys(body, ["eventId","revision"]);
    const t = now();
    const row = await stored(env, eventId);
    if (!row) return notFound(env, ctx, "manage");
    const viewer = await authorityFor(env, ctx, row.created_by, "manage", eventId); // round 5
    const refused = await organizerRefusal(env, ctx, row, viewer, revision, t);
    if (refused) return refused;
    const me = ctx.subject!.discordId, nonce = randomToken(), war = appointmentSql(viewer, 10);
    const out = await admitted(env, ctx, [
      env.DB.prepare(
        `UPDATE community_events SET status = 'cancelled', revision = revision + 1, nonce = ?5, updated_at = ?6, retain_until = MIN(retain_until, ?7)
         WHERE id = ?1 AND op_id NOT LIKE 'team316:%' AND revision = ?2 AND status = 'scheduled' AND starts_at > ${DB_NOW} AND (created_by = ?3 OR ?8 = 1 OR ${war.sql}) AND ${fenceSql("confirmedGuildData", 3, 4, 9,ctx.subject!.privacyGeneration,ctx.subject!.accountIncarnation)}`,
      ).bind(eventId, revision, me, ctx.subject!.sessionVersion, nonce, t, t + EVENT_RETENTION_S, roleFlag(viewer), ctx.subject!.expiresAt, ...war.values),
      eventDeliveryChanged(env, eventId, nonce, true),
      eventReminderChanged(env, eventId, nonce),
      historyStatement(env, eventId, "cancelled", me, t, [], nonce),
      env.DB.prepare("INSERT INTO audit (ts, actor, action, subject, details) SELECT ?2, ?3, 'community.event_cancelled', ?1, NULL WHERE EXISTS (SELECT 1 FROM community_events WHERE id = ?1 AND nonce = ?4)").bind(eventId, t, me, nonce),
    ]);
    if (out !== FENCE_REFUSED) return apiJson(await readEventAfterWrite(env, ctx, eventId, viewer));
    const withdrawn = await withdrawnAppointment(env, ctx, viewer, row!.created_by, async () => ({ event: await loadEvent(env, ctx, eventId) }));
    if (withdrawn) return withdrawn;
    return (await organizerRefusal(env, ctx, await stored(env, eventId), viewer, revision, t)) ?? refusal(env, request, "confirmedGuildData");
  } catch (e) {
    return bad(e) ?? Promise.reject(e);
  }
}

// ---------- attendance ----------
export async function attendanceOverview399(request: Request, env: Env, ctx: CommunityContext) {
  const no = await gate(request,env,ctx,'attendance');
  if (no) return no;
  if (!ctx.features.has('events')) return featureOff();
  const viewer = viewerOf(ctx);
  return overview399(request,env,ctx,viewer.organizer ? viewer : withRoles(viewer,await rolesOnce(env,ctx)));
}
type UnionRow = { discord_id: string; ref: string; display_name: string | null; rsvp: RsvpStatus | null; state: AttendanceState | null; source: string | null; reason_code: ReasonCode | null; recorded_at: number | null; revision: number | null; write_nonce: string | null };
const staffRow = (r: UnionRow) => ({ ref: r.ref, displayName: r.display_name, rsvp: r.rsvp, attendance: r.state ? { state: r.state, source: r.source, reasonCode: r.reason_code, recordedAt: secondsToIso(r.recorded_at!), revision: r.revision } : null });
const currentOccurrenceStart226 = '(SELECT e.starts_at FROM community_events e WHERE e.id=?1 AND e.starts_at<=unixepoch())';
export const unionSql226 = (env: Env, currentOccurrenceOnly=false, historyScope?:string) => `SELECT m.discord_id, r.ref, ${eventParticipantNameSql226(env,'u','')} AS display_name, s.status AS rsvp, a.state, a.source, a.reason_code, a.recorded_at, a.revision, a.write_nonce
  ${historyScope ? noShowColumns398(historyScope) : ''}
  FROM (SELECT discord_id FROM community_event_signups WHERE event_id = ?1 UNION SELECT discord_id FROM community_event_attendance WHERE event_id = ?1 ${currentOccurrenceOnly?'AND recorded_at>='+currentOccurrenceStart226:''}) m
  JOIN community_refs r ON r.discord_id = m.discord_id
  JOIN site_users u ON u.discord_id = m.discord_id
  LEFT JOIN community_event_signups s ON s.event_id = ?1 AND s.discord_id = m.discord_id
  LEFT JOIN community_event_attendance a ON a.event_id = ?1 AND a.discord_id = m.discord_id ${currentOccurrenceOnly?'AND a.recorded_at>='+currentOccurrenceStart226:''}
  WHERE ${eventParticipantSql226(env,"m.discord_id")}`;

/** GET /api/community/event/attendance?id=[&cursor=] → {event, attendance, nextCursor, signupGeneration, attendanceGeneration} (organizers) */
export async function attendanceList(request: Request, env: Env, ctx: CommunityContext): Promise<Response> {
  const no = await gate(request, env, ctx, "attendance");
  if (no) return no;
  try {
    const url = new URL(request.url);
    const id = idOf(url.searchParams.get("id"));
    const parts = cursorParts(url.searchParams.get("cursor"));
    if (parts === "invalid") throw new Bad("invalid_cursor");
    let after: { signups: number; attendance: number; digest: string; key: [string, string] } | null = null;
    if (parts) {
      const [version, kind, eventId, signups, attendance, digest, name, ref] = parts;
      if (parts.length !== 8 || version !== 1 || kind !== "attendance" || eventId !== id || !safeInt(signups) || !safeInt(attendance) || !text(digest, 32) || !HEX32.test(digest) || !text(name, 512) || !text(ref) || !ID.test(ref)) throw new Bad("invalid_cursor");
      after = { signups, attendance, digest, key: [name, ref] };
    }
    // Round 5: the authority is proved for THIS event before its list is read (one creator read), and checked again
    // against the creator the payload batch read.
    const pre = await env.DB.prepare("SELECT created_by FROM community_events WHERE id = ?1 AND op_id NOT LIKE 'team316:%'").bind(id).first<{ created_by: string | null }>();
    if (!pre) return notFound(env, ctx, "attendance");
    const viewer = await authorityFor(env, ctx, pre.created_by, "attendance", id);
    if (!mayManage(viewer, pre.created_by, "attendance", id)) return notYours(viewer, pre.created_by);
    const limit = scanLimit(env);
    // Round 5 follow-up (13 Nov 2026): a War Head's appointment condition is read in the same batch as the list it
    // discloses (?2..?4), so an appointment withdrawn after the proof and before this read withholds the list.
    const war = appointmentSql(viewer, 2);
    const history = viewer.warHead ? appointmentSql(viewer, 4) : { sql: viewer.organizer || viewer.roleSenior ? '1' : '0', values: [] };
    const out = await admittedRead(env, ctx, "confirmedGuildData", [
      env.DB.prepare(`SELECT ${eventColumns()}, ${QUAL_CREATOR}, (${war.sql}) AS war_ok, (${finishedRaid398}) AS finished,
        (${attendanceUnlocked219('e.id')}) AS unlocked FROM community_events e WHERE e.id = ?1 AND e.op_id NOT LIKE 'team316:%'`).bind(id, ...war.values),
      env.DB.prepare(`${rosterTotals} WHERE s.event_id = ?1 AND ${eventParticipantSql226(env,"s.discord_id")} GROUP BY s.event_id,s.status,s.raid_role`).bind(id),
      env.DB.prepare(`${unionSql226(env,false,history.sql)} LIMIT ?2`).bind(id, limit + 1, viewer.officer ? viewer.id : null, ...history.values),
      env.DB.prepare(`${MINE_SELECT} WHERE s.event_id = ?1 AND s.discord_id = ?2`).bind(id, viewer.id),
      env.DB.prepare("SELECT event_id, state, source, reason_code, recorded_at FROM community_event_attendance WHERE event_id = ?1 AND discord_id = ?2").bind(id, viewer.id),
    ]);
    if (out === FENCE_REFUSED) return refusal(env, request, "confirmedGuildData"); // .67
    const [ev, counts, union, mine, own] = out;
    const e = (ev!.results as (EventRow & { creator_ok: number; war_ok: number; finished: number; unlocked: number })[])[0];
    if (!e) return apiJson({ error: "event_not_found" }, 404);
    const proved = (viewer.warHead || viewer.assistantEvent) && e.war_ok !== 1 ? { ...viewer, senior: viewer.roleSenior, warHead: null, assistantEvent: undefined } : viewer;
    if (!mayManage(proved, e.created_by, "attendance", id)) return notYours(proved, e.created_by); // CL2-016, round 5: another officer's event is for the senior managers
    if (after && (after.signups !== e.signup_generation || after.attendance !== e.attendance_generation)) return apiJson({ error: "cursor_stale" }, 409);
    const rows = union!.results as (UnionRow & { signup_revision: number|null; decision_revision: number|null; decision: Decision|null; rsvp_starts_at: number|null; no_shows: string })[];
    if (rows.length > limit) return apiJson({ error: "events_too_large" }, 503);
    const ordered = rows.filter((r) => r.display_name !== null).map((r) => ({ r, key: [fold(r.display_name!), r.ref] as [string, string] })).sort((a, b) => (a.key[0] < b.key[0] ? -1 : a.key[0] > b.key[0] ? 1 : a.key[1] < b.key[1] ? -1 : a.key[1] > b.key[1] ? 1 : 0));
    const digest = await orderDigest(ordered.map((x) => x.key));
    if (after && after.digest !== digest) return apiJson({ error: "cursor_stale" }, 409);
    const remaining = after ? ordered.filter((x) => x.key[0] > after!.key[0] || (x.key[0] === after!.key[0] && x.key[1] > after!.key[1])) : ordered;
    const page = remaining.slice(0, EVENT_LIMITS.pageSize);
    const last = page.at(-1);
    await calendarDetails386(env,[e]);
    return apiJson({
      event: eventShape(e, tally(counts!.results as CountRow[]), (mine!.results as MineRow[])[0], viewer, e.creator_ok === 1, (own!.results as OwnAttendance[])[0]),
      attendanceLocked: e.unlocked !== 1,
      attendance: page.map(({ r }) => {
        const h = JSON.parse(r.no_shows) as { count: number; other: number|null; here: number|null };
        const seat = e.finished === 1 && e.unlocked === 1 && r.rsvp === 'yes' && r.decision === 'accepted' &&
          r.rsvp_starts_at === e.starts_at && r.signup_revision !== null && r.decision_revision !== null
          ? { eventRevision:e.revision, signupRevision:r.signup_revision, decisionRevision:r.decision_revision } : null;
        return { ...staffRow(r), noShowSeat:seat, noShow:h.here===1, noShowCount:h.count, lastOtherNoShowAt:h.other ? secondsToIso(h.other) : null };
      }),
      nextCursor: remaining.length > EVENT_LIMITS.pageSize && last ? encodeCursor([1, "attendance", id, e.signup_generation, e.attendance_generation, digest, ...last.key]) : null,
      signupGeneration: e.signup_generation,
      attendanceGeneration: e.attendance_generation,
    });
  } catch (e) {
    return bad(e) ?? Promise.reject(e);
  }
}

interface Entry { ref: string; value: { state: AttendanceState; reasonCode: ReasonCode | null; revision: number; noShow?: ConfirmedSeat398 } | null }
function parseEntries(raw: unknown): Entry[] {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > ATTENDANCE_MAX_ENTRIES) throw new Bad("invalid_entries");
  const seen = new Set<string>();
  return raw.map((item) => {
    if (!isRecord(item) || !text(item.ref) || !ID.test(item.ref) || seen.has(item.ref) || Object.keys(item).some((k) => !["ref", "state", "reasonCode", "revision", "seat"].includes(k))) throw new Bad("invalid_entries");
    seen.add(item.ref);
    const state = item.state, reason = item.reasonCode ?? null, revision = item.revision;
    if (state === 'no_show') {
      const seat = item.seat;
      if (raw.length !== 1 || reason !== null || !safeInt(revision) || revision < 0 || !isRecord(seat) || Object.keys(seat).length !== 3 ||
          !safeInt(seat.eventRevision) || seat.eventRevision < 1 || !safeInt(seat.signupRevision) || seat.signupRevision < 1 ||
          !safeInt(seat.decisionRevision) || seat.decisionRevision < 0) throw new Bad('invalid_entries');
      return { ref: item.ref, value: { state:'absent', reasonCode:null, revision,
        noShow: { eventRevision:seat.eventRevision, signupRevision:seat.signupRevision, decisionRevision:seat.decisionRevision } } };
    }
    if ('seat' in item) throw new Bad('invalid_entries');
    const ok = (ATTENDANCE_STATES as readonly unknown[]).includes(state) && (reason === null || ((ATTENDANCE_REASONS as readonly unknown[]).includes(reason) && state === "present")) && safeInt(revision) && revision >= 0;
    return { ref: item.ref, value: ok ? { state: state as AttendanceState, reasonCode: reason as ReasonCode | null, revision: revision as number } : null };
  });
}
type Result = { ref: string; result: "ok" | "invalid" | "unknown_member" | "stale_revision"; entry: ReturnType<typeof staffRow> | null; superseded?: true; withheld?: "target_unqualified" };

/** POST /api/community/attendance/record {eventId, entries:[{ref, state, reasonCode?, revision}]} → {event, results} (organizers, after the start). */
export async function recordAttendance(request: Request, env: Env, ctx: CommunityContext): Promise<Response> {
  const no = await gate(request, env, ctx, "attendance");
  if (no) return no;
  const reload = needPage(request);
  if (reload) return reload;
  try {
    const body = await bodyOf(request, ["eventId", "entries", "attendanceCsv", "evidence", "approval"]);
    const eventId = idOf(body.eventId);
    const importing = body.attendanceCsv !== undefined;
    if (!importing && (body.evidence !== undefined || body.approval !== undefined)) throw new Bad("bad_request");
    let entries: Entry[] = importing ? [] : parseEntries(body.entries);
    let imported: { fence: string; source: string; guid: boolean } | undefined;
    const t = now();
    const me = ctx.subject!.discordId;
    let viewer = viewerOf(ctx), creator: string | null = null;
    const refuse = async (prove = false): Promise<Response | null> => {
      const s = await env.DB.prepare(`SELECT status, created_by, (starts_at > ${DB_NOW}) AS pending FROM community_events WHERE id = ?1 AND op_id NOT LIKE 'team316:%'`).bind(eventId).first<{ status: string; created_by: string | null; pending: number }>();
      if (!s) return prove ? notFound(env, ctx, "attendance") : apiJson({ error: "event_not_found" }, 404);
      if (prove) { viewer = await authorityFor(env, ctx, s.created_by, "attendance", eventId); creator = s.created_by; } // round 5: proved for this event
      if (!mayManage(viewer, s.created_by, "attendance", eventId)) return notYours(viewer, s.created_by); // CL2-016, round 5
      if (s.status === "cancelled") return apiJson({ error: "event_cancelled", event: await loadEvent(env, ctx, eventId, viewer) }, 410);
      if (s.pending === 1) return apiJson({ error: "event_not_started", event: await loadEvent(env, ctx, eventId, viewer) }, 409); // .67: the database clock
      return null;
    };
    if (importing) {
      const denied = await refuse(true);
      if (denied) return denied;
      const appointment = viewer.warHead || viewer.assistantEvent ? appointmentSql(viewer, 3) : { sql: "1", values: [] };
      const result = await reviewAttendance397(request, env, ctx, eventId, body, creator, appointment);
      if (result instanceof Response) return result;
      entries = result.entries;
      imported = result;
    }
    // who each ref names, and whether the organizer may address them: an answer or a row on this event, or a listed profile; qualifying now.
    // Round 5 follow-up 2 (13 Nov 2026): read BEFORE the authority, which it does not depend on, so the Discord role read
    // in refuse(true) is the last await before the admitted batch (nothing from it is disclosed unless the batch admits).
    const targets = await env.DB.prepare(
      `SELECT r.ref, r.discord_id FROM community_refs r WHERE r.ref IN (SELECT value FROM json_each(?1))
         AND (EXISTS (SELECT 1 FROM community_event_signups s WHERE s.event_id = ?2 AND s.discord_id = r.discord_id)
              OR EXISTS (SELECT 1 FROM community_event_attendance a WHERE a.event_id = ?2 AND a.discord_id = r.discord_id)
              OR EXISTS (SELECT 1 FROM community_profiles p WHERE p.discord_id = r.discord_id AND p.listed = 1))
         AND ${eventParticipantSql226(env,"r.discord_id")}`,
    ).bind(JSON.stringify(entries.map((x) => x.ref)), eventId).all<{ ref: string; discord_id: string }>();
    const refused = await refuse(true);
    if (refused) return refused;
    const idOfRef = new Map(targets.results.map((x) => [x.ref, x.discord_id]));
    const writes = entries.filter((x) => x.value !== null && idOfRef.has(x.ref));
    if (imported && writes.length !== entries.length) return staleImport397();
    const payload = JSON.stringify(writes.map((x) => [idOfRef.get(x.ref)!, x.value!.state, x.value!.reasonCode, x.value!.revision, x.ref]));
    const creating = [...new Set(writes.filter((x) => x.value!.revision === 0).map((x) => idOfRef.get(x.ref)!))];
    const mark = writes[0]?.value?.noShow;
    const proof = mark ? JSON.stringify({ ...mark, ref:writes[0]!.ref, member:idOfRef.get(writes[0]!.ref) }) : imported?.fence;
    const nonce = randomToken(), war = appointmentSql(viewer, proof ? 11 : 10);
    const limit = scanLimit(env);
    const ADMITTED = "EXISTS (SELECT 1 FROM community_events WHERE id = ?1 AND attendance_nonce = ?2)";
    const member = "json_extract(j.value, '$[0]')";
    const statements: D1PreparedStatement[] = [
      // the admitted first statement: the event is open for recording, the calendar has room for every member this may add, the organizer still qualifies
      env.DB.prepare(`UPDATE community_events SET attendance_nonce = ?2 WHERE id = ?1 AND op_id NOT LIKE 'team316:%' AND ${attendanceUnlocked219('community_events.id')} AND status = 'scheduled' AND starts_at <= ${DB_NOW} AND ?3 = ?3 AND ${calendarRoom("?4", "?5")} AND (?9 = 1 OR created_by = ?6 OR ${war.sql}) AND ${fenceSql("confirmedGuildData", 6, 7, 8,ctx.subject!.privacyGeneration,ctx.subject!.accountIncarnation)}
        ${imported ? attendanceFence397(env, imported.guid) : mark ? noShowFence398(env) : ""}`).bind(eventId, nonce, t, JSON.stringify(creating), limit, me, ctx.subject!.sessionVersion, ctx.subject!.expiresAt, viewer.organizer || viewer.roleSenior ? 1 : 0, ...(proof ? [proof] : []), ...war.values),
    ];
    if (writes.length > 0) {
      statements.push(
        env.DB.prepare(
          `INSERT INTO community_event_attendance (event_id, discord_id, state, source, reason_code, recorded_by, recorded_at, revision, write_nonce)
           SELECT ?1, ${member}, json_extract(j.value, '$[1]'), 'officer', json_extract(j.value, '$[2]'), ?3, ?4, json_extract(j.value, '$[3]') + 1, ?2
           FROM json_each(?5) j
           WHERE ${ADMITTED}
             AND (json_extract(j.value, '$[3]') = 0 OR EXISTS (SELECT 1 FROM community_event_attendance x WHERE x.event_id = ?1 AND x.discord_id = ${member} AND x.revision = json_extract(j.value, '$[3]')))
             AND EXISTS (SELECT 1 FROM community_refs mr WHERE mr.discord_id = ${member} AND mr.ref = json_extract(j.value, '$[4]'))
             AND (EXISTS (SELECT 1 FROM community_event_signups rs WHERE rs.event_id = ?1 AND rs.discord_id = ${member}) OR EXISTS (SELECT 1 FROM community_event_attendance ra WHERE ra.event_id = ?1 AND ra.discord_id = ${member}) OR EXISTS (SELECT 1 FROM community_profiles rp WHERE rp.discord_id = ${member} AND rp.listed = 1))
             AND ${eventParticipantSql226(env,member)}
           ON CONFLICT(event_id, discord_id) DO UPDATE SET state = excluded.state, source = excluded.source, reason_code = excluded.reason_code, recorded_by = excluded.recorded_by, recorded_at = excluded.recorded_at, revision = excluded.revision, write_nonce = excluded.write_nonce
           WHERE community_event_attendance.revision + 1 = excluded.revision
           RETURNING discord_id, state, source, reason_code, recorded_at, revision`,
        ).bind(eventId, nonce, me, t, payload),
      );
    }
    if (mark) statements.push(noShowReceipt398(env,eventId,nonce));
    statements.push(
      env.DB.prepare("UPDATE community_events SET attendance_generation = attendance_generation + 1 WHERE id = ?1 AND attendance_nonce = ?2 AND EXISTS (SELECT 1 FROM community_event_attendance WHERE event_id = ?1 AND write_nonce = ?2)").bind(eventId, nonce),
      env.DB.prepare("INSERT INTO audit (ts, actor, action, subject, details) SELECT ?3, ?4, 'community.attendance_recorded', ?1, ?5 WHERE EXISTS (SELECT 1 FROM community_events WHERE id = ?1 AND attendance_nonce = ?2)").bind(eventId, nonce, t, me, JSON.stringify({ entries: writes.length, ...(imported ? { evidence: imported.source } : {}) })),
      // .67: the result's payload, read in the same batch (one instant) and requalifying every target: a member who no
      // longer qualifies has no row here, so nothing private of theirs enters an invalid, stale or committed result
      env.DB.prepare(
        `SELECT r.discord_id, r.ref, ${eventParticipantNameSql226(env,'u','')} AS display_name, s.status AS rsvp, a.state, a.source, a.reason_code, a.recorded_at, a.revision, a.write_nonce
         FROM community_refs r JOIN site_users u ON u.discord_id = r.discord_id
         LEFT JOIN community_event_signups s ON s.event_id = ?1 AND s.discord_id = r.discord_id
         LEFT JOIN community_event_attendance a ON a.event_id = ?1 AND a.discord_id = r.discord_id
         WHERE r.discord_id IN (SELECT value FROM json_each(?2)) AND ${eventParticipantSql226(env,"r.discord_id")}`,
      ).bind(eventId, JSON.stringify([...idOfRef.values()])),
    );
    const out = await admitted(env, ctx, statements);
    if (out === FENCE_REFUSED) {
      const withdrawn = await withdrawnAppointment(env, ctx, viewer, creator, async () => ({}), "attendance");
      if (withdrawn) return withdrawn;
      const r2 = await refuse();
      if (r2) return r2;
      if (imported) return staleImport397();
      if (mark) return apiJson({ error:'no_show_changed' },409);
      const room = await env.DB.prepare(`SELECT (SELECT COUNT(*) FROM json_each(?1) nj WHERE NOT ${inCalendar("nj.value")}) AS joining, ${calendarRoom("?1", "?2")} AS room`).bind(JSON.stringify(creating), limit).first<{ joining: number; room: number }>();
      if ((room?.joining ?? 0) > 0 && (room?.room !== 1 || (await stillManages(env, request, viewer)))) return apiJson({ error: "calendar_full", event: await loadEvent(env, ctx, eventId, viewer) }, 409);
      return refusal(env, request, "confirmedGuildData");
    }
    type Written = { discord_id: string; state: AttendanceState; source: string; reason_code: ReasonCode | null; recorded_at: number; revision: number };
    const written = new Map(writes.length > 0 ? (out[1]!.results as Written[]).map((w) => [w.discord_id, w]) : []);
    const current = new Map((out[out.length - 1]!.results as UnionRow[]).map((r) => [r.ref, r]));
    const results: Result[] = [];
    for (const x of entries) {
      if (!idOfRef.has(x.ref)) {
        results.push({ ref: x.ref, result: x.value === null ? "invalid" : "unknown_member", entry: null });
        continue;
      }
      const row = current.get(x.ref); // absent when the member no longer qualified at the payload (.67)
      const entry = row && row.display_name !== null ? staffRow(row) : null;
      const mine = written.get(idOfRef.get(x.ref)!);
      if (x.value === null) results.push({ ref: x.ref, result: "invalid", entry });
      else if (mine) {
        // CS-5 v2: this request's own committed row, exactly revision + 1; marked superseded when another write replaced it since
        if (mine.revision !== x.value.revision + 1) results.push({ ref: x.ref, result: "stale_revision", entry });
        else if (!row) results.push({ ref: x.ref, result: "ok", entry: null, withheld: "target_unqualified" }); // committed, but nothing private of a member who no longer qualifies
        else results.push({ ref: x.ref, result: "ok", entry: row.display_name !== null ? staffRow({ ...row, ...mine }) : null, ...(row.write_nonce === nonce ? {} : { superseded: true as const }) });
      } else if (!row) results.push({ ref: x.ref, result: "unknown_member", entry: null });
      else if ((row.revision ?? 0) !== x.value.revision) results.push({ ref: x.ref, result: "stale_revision", entry });
      else results.push({ ref: x.ref, result: "unknown_member", entry: null });
    }
    return apiJson({ ...(await readEvent(env, ctx, eventId, viewer)), results });
  } catch (e) {
    return bad(e) ?? Promise.reject(e);
  }
}

/** GET /api/community/attendance/me[?cursor=] → {entries, nextCursor}: the member's own rows, newest event first. */
export async function myAttendance(request: Request, env: Env, ctx: CommunityContext): Promise<Response> {
  const no = !ctx.features.has("attendance") ? featureOff() : ctx.capabilities.communityRead ? null : await communityReadRefusal(env, request);
  if (no) return no;
  try {
    const parts = cursorParts(new URL(request.url).searchParams.get("cursor"));
    if (parts === "invalid") throw new Bad("invalid_cursor");
    // Keep the old (start DESC, event ID ASC) ordering across page versions.
    // A v2 cursor resolves its own attendance row on the server, including for a retained private raid.
    let after: { startsAt: number; key: string | number; version: 1 | 2 } | null = null;
    if (parts) {
      const [version, kind, startsAt, key] = parts;
      if (parts.length !== 4 || kind !== "attendance-me" || !safeInt(startsAt)) throw new Bad("invalid_cursor");
      if (version === 1 && text(key) && ID.test(key)) after = { startsAt, key, version };
      else if (version === 2 && safeInt(key) && key > 0) after = { startsAt, key, version };
      else throw new Bad("invalid_cursor");
    }
    const subject=ctx.subject!;
    const authorizedTeam=ctx.features.has('events') && ctx.capabilities.confirmedGuildData;
    const lookup = `SELECT anchor.event_id FROM community_event_attendance anchor
      JOIN community_events ae ON ae.id=anchor.event_id WHERE anchor.discord_id=?1 AND ae.starts_at=?3
      AND ${after?.version===1?'anchor.event_id':'anchor.rowid'}=?4`;
    const boundary = [subject.discordId,after ? 1 : 0,after?.startsAt ?? 0,after?.key ?? 0] as const;
    const statements = [env.DB.prepare(
        `SELECT e.id, a.rowid AS attendance_key, e.op_id LIKE 'team316:%' AS private_team, x.team_id, COALESCE(x.title,e.title) AS title,
            e.starts_at, a.state, a.source, a.reason_code, a.recorded_at, (${markedNoShow398}) AS no_show
         FROM community_event_attendance a JOIN community_events e ON e.id=a.event_id
         LEFT JOIN raid_team_events316 x ON x.event_id=e.id AND e.op_id='team316:'||e.id
           AND ?6=1 AND e.retain_until>${DB_NOW} AND ${fenceSql('confirmedGuildData',1,7,8,subject.privacyGeneration,subject.accountIncarnation)}
           AND ${raidTeamOccurrenceVisible316('e.id','x.team_id','?1')}
         WHERE a.discord_id = ?1 AND (?2 = 0 OR e.starts_at < ?3 OR (e.starts_at = ?3 AND e.id > (${lookup})))
         ORDER BY e.starts_at DESC, e.id LIMIT ?5`,
      ).bind(...boundary,EVENT_LIMITS.pageSize+1,authorizedTeam?1:0,subject.sessionVersion,subject.expiresAt)];
    if(after) statements.push(env.DB.prepare(`SELECT EXISTS(${lookup}) AS valid WHERE ?2=1`).bind(...boundary));
    const out = await admittedCommunityRead(env,ctx,statements);
    if (out === FENCE_REFUSED) return communityReadRefusal(env, request);
    const anchor = out[1]?.results[0] as { valid: number } | undefined;
    if (after && anchor?.valid !== 1) throw new Bad("cursor_stale", 409);
    const rows = { results: out[0]!.results as { id: string; attendance_key: number; private_team: number; team_id: string|null; title: string; starts_at: number; state: string; source: string; reason_code: string | null; recorded_at: number; no_show: number }[] };
    const page = rows.results.slice(0, EVENT_LIMITS.pageSize);
    const last = page.at(-1);
    return apiJson({
      entries: page.map((r) => ({ event: {
        ...(r.private_team ? {id:r.team_id ? r.id : null, teamId:r.team_id} : {id:r.id}),
        title:r.private_team && !r.team_id ? 'Private team raid (retained attendance)' : r.title, startsAt:secondsToIso(r.starts_at),
      }, state: r.state, source: r.source, reasonCode: r.reason_code, recordedAt: secondsToIso(r.recorded_at), ...(r.no_show===1 ? {noShow:true} : {}) })),
      nextCursor: rows.results.length > EVENT_LIMITS.pageSize && last ? encodeCursor([2, "attendance-me", last.starts_at, last.attendance_key]) : null,
    });
  } catch (e) {
    return bad(e) ?? Promise.reject(e);
  }
}

// ---------- stage 2 (15 Oct 2026): the organizer's roster decisions, kept on the sign-up row ----------
type DecisionEntry = { ref: string; value: { decision: Decision | null; revision: number } | null };
function parseDecisionEntries(raw: unknown): DecisionEntry[] {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > DECISION_MAX_ENTRIES) throw new Bad("invalid_entries");
  const seen = new Set<string>();
  return raw.map((item) => {
    if (!isRecord(item) || !text(item.ref) || !ID.test(item.ref) || seen.has(item.ref) || Object.keys(item).some((k) => !["ref", "decision", "revision"].includes(k))) throw new Bad("invalid_entries");
    seen.add(item.ref);
    const decision = item.decision ?? null, revision = item.revision;
    const ok = (decision === null || (ROSTER_DECISIONS as readonly unknown[]).includes(decision)) && safeInt(revision) && revision >= 0;
    return { ref: item.ref, value: ok ? { decision: decision as Decision | null, revision: revision as number } : null };
  });
}
type DecisionRow = { discord_id: string; ref: string; display_name: string | null; rsvp: RsvpStatus | null; decision: Decision | null; revision: number | null; decided_at: number | null; moved: number };
/** Web and Discord provide their own admitted actor, target, and event fences.
 * The decision itself has one capacity rule and one revision compare-and-set. */
export function rosterDecisionSql(env:Env, clear:boolean, target:string, open:string, fence:string):string {
  const change=clear ? 'decision=NULL, decided_by=NULL, decided_at=NULL' : 'decision=?4, decided_by=?5, decided_at=?6';
  const answer=clear ? 'decision IS NOT NULL' : "(?4<>'accepted' OR status IN ('yes','tentative'))";
  // .374: a leader cannot turn an earlier date's RSVP into a seat or
  // re-open an existing acceptance. A new tentative applicant takes an
  // additional place. A Yes already occupied one and trades it for the hold.
  const capacity=clear ? '' : `AND (?4<>'accepted' OR e.capacity IS NULL OR community_event_signups.decision='accepted' OR ${acceptedHeld(env,"e.id","community_event_signups.discord_id")}<e.capacity)
    AND (?4<>'accepted' OR NOT (e.op_id=e.id OR e.op_id GLOB 'series336:*')
      OR (community_event_signups.rsvp_starts_at=e.starts_at AND community_event_signups.decision IS NOT 'accepted'
        AND (e.capacity IS NULL OR ${interest376('e')} OR community_event_signups.status='yes' OR ${placesHeld(env,"e.id")}<e.capacity)))`;
  const disposition=clear?'':`, status=CASE WHEN ?4 IN('bench','declined') AND status='yes' AND ${seatPolicySql335('?1')} IS NOT NULL THEN 'tentative'
    WHEN ?4='accepted' AND EXISTS(SELECT 1 FROM community_events raid374 WHERE raid374.id=?1 AND (raid374.op_id=raid374.id OR raid374.op_id GLOB 'series336:*')) THEN 'tentative'
    WHEN ?4='accepted' AND status='tentative' AND ${attendingIntentSql335('community_event_signups')} THEN 'yes' ELSE status END`;
  return `UPDATE community_event_signups SET ${change}${disposition}, decision_revision=decision_revision+1
    WHERE event_id=?1 AND ${target} AND decision_revision=?7 AND ${answer}
    AND EXISTS(SELECT 1 FROM community_events e WHERE e.id=?1 AND e.op_id NOT LIKE 'team316:%' AND ${open} ${capacity}) AND ${fence}
    RETURNING discord_id, decision, decision_revision AS revision, decided_at`;
}
type DecisionResult = { ref: string; result: "ok" | "invalid" | "unknown_member" | "stale_revision" | "not_signed_up" | "full"; decision: Decision | null; revision: number; displayName?: string | null; withheld?: "target_unqualified" };
/**
 * POST /api/community/events/decide {eventId, entries:[{ref, decision|null, revision}]} → {event, results}: the organizer
 * who manages the event (its creator, or staff) decides who is on the roster, before the start. One admitted batch:
 * the first statement moves the sign-up generation under the organizer's fence (pages of the list restart), then one
 * statement per entry so the capacity rule counts each acceptance against the ones already there: `accepted` lands only
 * while the accepted members who still qualify are fewer than the capacity (no capacity: unlimited) and only for a
 * member whose answer is yes or tentative; `bench` and `declined` never hold a place; `null` clears. Every write is a
 * compare-and-set on the sign-up row's own `decision_revision` (0 = never decided), which only ever moves forward: the
 * row persists through a clear and through the member's `no`, so no revision is reused. The member's `no` moves the revision
 * whenever it withdraws a yes/tentative answer or clears a decision (a repeated `no` moves nothing), so every organizer command
 * loaded before the withdrawal is stale, decided row or not; a clear of an undecided row is a no-op at the unchanged revision. The results requalify every
 * target in the same batch, as attendance does.
 */
export async function decideRoster(request: Request, env: Env, ctx: CommunityContext): Promise<Response> {
  const no = await gate(request, env, ctx, "events");
  if (no) return no;
  const reload = needPage(request);
  if (reload) return reload;
  try {
    const body = await bodyOf(request, ["eventId", "entries", "groups", "revision", "signupGeneration"]);
    const eventId = idOf(body.eventId);
    const placement = Object.hasOwn(body, "groups");
    onlyKeys(body, placement ? ["eventId", "revision", "signupGeneration", "groups"] : ["eventId", "entries"]);
    const entries = placement ? [] : parseDecisionEntries(body.entries);
    const t = now();
    const s = ctx.subject!, me = s.discordId;
    // Round 5: the creator officer decides its own event's roster ("manage RSVPs on their own events"); the senior
    // managers decide any event's; an organizer as before (its own events; a site admin every event).
    let viewer = viewerOf(ctx), creator: string | null = null;
    const refuse = async (prove = false): Promise<Response | null> => {
      const e = await env.DB.prepare(`SELECT status, created_by, (starts_at <= ${DB_NOW}) AS started FROM community_events WHERE id = ?1 AND op_id NOT LIKE 'team316:%'`).bind(eventId).first<{ status: string; created_by: string | null; started: number }>();
      if (!e) return prove ? notFound(env, ctx, "manage") : apiJson({ error: "event_not_found" }, 404);
      if (prove) { viewer = await authorityFor(env, ctx, e.created_by, "manage", eventId); creator = e.created_by; }
      if (!mayManage(viewer, e.created_by, "manage", eventId)) return notYours(viewer, e.created_by, {}, 403, "not_organizer");
      if (e.status === "cancelled") return apiJson({ error: "event_cancelled", event: await loadEvent(env, ctx, eventId, viewer) }, 410);
      if (e.started === 1) return apiJson({ error: "event_started", event: await loadEvent(env, ctx, eventId, viewer) }, 409);
      return null;
    };
    const refused = await refuse(true);
    if (refused) return refused;
    const nonce = randomToken(), staff = roleFlag(viewer), war = appointmentSql(viewer, 11);
    // ?8 admin or High Council role, ?11.. a War Head's appointment proof (repeated in every statement that writes)
    const open = `e.status = 'scheduled' AND e.starts_at > ${DB_NOW} AND (e.created_by = ?5 OR ?8 = 1 OR ${war.sql})`;
    const fence = fenceSql("confirmedGuildData", 5, 9, 10, s.privacyGeneration, s.accountIncarnation);
    if (placement) {
      const groups = placements376(body.groups);
      if (!groups) throw new Bad("invalid_groups");
      const saved = await admitted(env, ctx, groupStatements376(env, open, fence, {
        eventId, nonce, revision: revisionOf(body.revision, 1), entries: groups, actor: me, at: t,
        generation: revisionOf(body.signupGeneration, 0), staff, session: s.sessionVersion, expires: s.expiresAt, proof: war.values,
      }));
      if (saved !== FENCE_REFUSED) return apiJson({ saved: true });
      const withdrawn = await withdrawnAppointment(env, ctx, viewer, creator, async () => ({}));
      if (withdrawn) return withdrawn;
      return apiJson({ error: "group_conflict", message: "Check the latest roster and group sizes. Only confirmed seats can be grouped." }, 409);
    }
    const target = `discord_id = (SELECT r.discord_id FROM community_refs r WHERE r.ref = ?3 AND ${eventParticipantSql226(env,"r.discord_id")})`;
    const bind = (ref: string, decision: Decision | null, revision: number) => [eventId, nonce, ref, decision, me, t, revision, staff, s.sessionVersion, s.expiresAt, ...war.values] as const;
    const detailsAt = 11 + war.values.length;
    const statements: D1PreparedStatement[] = [
      // the admitted first statement: the event is open and this organizer manages it; the list's pages restart
      env.DB.prepare(`UPDATE community_events AS e SET signup_generation = signup_generation + 1 WHERE e.id = ?1 AND e.op_id NOT LIKE 'team316:%' AND ${open} AND ${fence}`).bind(...bind("", null, 0)),
    ];
    const valid = entries.filter((x) => x.value !== null);
    for (const x of valid) {
      const v = x.value!;
      statements.push(env.DB.prepare(rosterDecisionSql(env,v.decision===null,target,open,fence)).bind(...bind(x.ref,v.decision,v.revision)));
      if (v.decision === "accepted") statements.push(offerJournal374(env,eventId,me,t,{ref:x.ref},v.revision),queueApproval417(env,eventId));
    }
    statements.push(
      env.DB.prepare(`INSERT INTO audit (ts, actor, action, subject, details) SELECT ?6, ?5, 'community.roster_decided', ?1, ?${detailsAt} FROM community_events e WHERE e.id = ?1 AND e.op_id NOT LIKE 'team316:%' AND ${open} AND ${fence}`)
        .bind(...bind("", null, 0), JSON.stringify({ entries: valid.length })),
      // the result's payload, read in the same batch and requalifying every target: a member who no longer qualifies has no row here
      env.DB.prepare(
        `SELECT r.discord_id, r.ref, ${eventParticipantNameSql226(env,'u','')} AS display_name, s.status AS rsvp, s.decision, s.decision_revision AS revision, s.decided_at,
           EXISTS(SELECT 1 FROM community_events e WHERE e.id=?1 AND (e.op_id=e.id OR e.op_id GLOB 'series336:*') AND e.starts_at<>s.rsvp_starts_at) AS moved
         FROM community_refs r JOIN site_users u ON u.discord_id = r.discord_id
         LEFT JOIN community_event_signups s ON s.event_id = ?1 AND s.discord_id = r.discord_id
         WHERE r.ref IN (SELECT value FROM json_each(?2)) AND ${eventParticipantSql226(env,"r.discord_id")}`,
      ).bind(eventId, JSON.stringify(entries.map((x) => x.ref))),
    );
    const out = await admitted(env, ctx, statements);
    if (out === FENCE_REFUSED) {
      const withdrawn = await withdrawnAppointment(env, ctx, viewer, creator, async () => ({}));
      if (withdrawn) return withdrawn;
      const r2 = await refuse();
      if (r2) return r2;
      return refusal(env, request, "confirmedGuildData");
    }
    const current = new Map((out[out.length - 1]!.results as DecisionRow[]).map((r) => [r.ref, r]));
    const results: DecisionResult[] = [];
    let i = 1;
    for (const x of entries) {
      if (x.value === null) { results.push({ ref: x.ref, result: "invalid", decision: null, revision: 0 }); continue; }
      const wrote = (out[i++]!.results[0] as { discord_id: string; decision: Decision | null; revision: number } | undefined) ?? null;
      if (x.value.decision === "accepted") i+=2; // adjacent journal and notification, including both no-ops on a refusal
      const row = current.get(x.ref) ?? null; // absent when the member no longer qualified at the payload
      if (wrote) {
        if (!row) results.push({ ref: x.ref, result: "ok", decision: x.value.decision, revision: x.value.revision + 1, withheld: "target_unqualified" });
        else results.push({ ref: x.ref, result: "ok", decision: row.decision, revision: row.revision ?? 0, displayName: row.display_name });
        continue;
      }
      if (!row) { results.push({ ref: x.ref, result: "unknown_member", decision: null, revision: 0 }); continue; }
      if (row.rsvp === null) { results.push({ ref: x.ref, result: "not_signed_up", decision: null, revision: 0, displayName: row.display_name }); continue; }
      const stale = (row.revision ?? 0) !== x.value.revision;
      if (stale) results.push({ ref: x.ref, result: "stale_revision", decision: row.decision, revision: row.revision ?? 0, displayName: row.display_name });
      else if (x.value.decision === null) results.push({ ref: x.ref, result: "ok", decision: null, revision: row.revision ?? 0, displayName: row.display_name }); // a clear of an undecided row at its revision is a no-op receipt
      else if (x.value.decision === "accepted" && (row.moved || !(row.rsvp === "yes" || row.rsvp === "tentative"))) results.push({ ref: x.ref, result: "not_signed_up", decision: row.decision, revision: row.revision ?? 0, displayName: row.display_name });
      else if (x.value.decision === "accepted" && row.decision === "accepted") results.push({ ref: x.ref, result: "ok", decision: row.decision, revision: row.revision ?? 0, displayName: row.display_name });
      else if (x.value.decision === "accepted") results.push({ ref: x.ref, result: "full", decision: row.decision, revision: row.revision ?? 0, displayName: row.display_name });
      else results.push({ ref: x.ref, result: "stale_revision", decision: row.decision, revision: row.revision ?? 0, displayName: row.display_name });
    }
    return apiJson({ ...(await readEvent(env, ctx, eventId, viewer)), results });
  } catch (e) {
    return bad(e) ?? Promise.reject(e);
  }
}

/** Own retained event-change statements only. Construction executes nothing and grants no authority. */
export function ownEventChangeStatements(env: Env, actor: string, position: { high: number; seen: number; ts: number; id: number } | null): D1PreparedStatement[] {
  const bounded = position ? 1 : 0, after = position && position.seen > 0 ? 1 : 0;
  return [
    env.DB.prepare("SELECT COALESCE(MAX(id),0) AS high_water, COUNT(*) AS total_count, COALESCE(SUM(CASE WHEN ?4=0 OR at>?5 OR (at=?5 AND id>?6) THEN 1 ELSE 0 END),0) AS remaining_count FROM community_event_changes WHERE actor=?1 AND (?2=0 OR id<=?3)").bind(actor, bounded, position?.high ?? 0, after, position?.ts ?? 0, position?.id ?? 0),
    env.DB.prepare("SELECT id,event_id,action,at,fields FROM community_event_changes WHERE actor=?1 AND id<=CASE WHEN ?2=1 THEN ?3 ELSE (SELECT COALESCE(MAX(id),0) FROM community_event_changes WHERE actor=?1) END AND (?4=0 OR at>?5 OR (at=?5 AND id>?6)) ORDER BY at,id LIMIT 1001").bind(actor, bounded, position?.high ?? 0, after, position?.ts ?? 0, position?.id ?? 0),
  ];
}

// ---------- retention, erasure, export ----------
/** Cron step: events past their retention deadline go with their answers, attendance and history; bounded per run. */
export async function sweepCommunityEvents(env: Env, at = now(), limit = 100): Promise<number> {
  const due = dueEvents410;
  // Close each kind of parent only under its own existing predicate before
  // disposing either child. This reserves one statement for the archive.
  const [, delivery, reminder, , , , , ev] = await env.DB.batch([
    env.DB.prepare(`UPDATE community_events SET
      publication_closed=CASE WHEN id IN (${deliveryCloseDue410}) THEN 1 ELSE publication_closed END,
      reminder_closed=CASE WHEN id IN (${reminderCloseDue410}) THEN 1 ELSE reminder_closed END
      WHERE (publication_closed=0 AND id IN (${deliveryCloseDue410}))
         OR (reminder_closed=0 AND id IN (${reminderCloseDue410}))`).bind(at,limit),
    eventDeliveryExpiry(env, at, limit),
    eventReminderExpiry(env, at, limit),
    archiveParticipation410(env,at,limit),
    env.DB.prepare(`DELETE FROM community_event_signups WHERE event_id IN (${due})`).bind(at, limit),
    env.DB.prepare(`DELETE FROM community_event_attendance WHERE event_id IN (${due})`).bind(at, limit),
    env.DB.prepare(`DELETE FROM community_event_changes WHERE event_id IN (${due})`).bind(at, limit),
    env.DB.prepare(`DELETE FROM community_events WHERE id IN (${due})`).bind(at, limit),
  ]);
  const n = ev?.meta?.changes ?? 0;
  const disposed = [...delivery!.results, ...reminder!.results];
  const incomplete = disposed.reduce<number>((sum, row) => sum + ((row as { incomplete?: number }).incomplete === 1 ? 1 : 0), 0);
  if (n || disposed.length) await audit(env, "cron", "community.events_expired", undefined, { deleted: n, discordUnresolved: incomplete });
  return n;
}

registerServingPrivacyFamilies('events',[
  {table:'raid_signup_details333',columns:'event_id,discord_id,class_name,spec,note,revision'},
  {table:'raid_signup_answers338',columns:'event_id,discord_id,starts_at,answers_json,revision'},
]);
registerCommunityData(
  "events",
  (env, id) => [
    eventDeliveryOwnerErase(env, id), // before created_by is anonymized: copied publication text and provider-removal debt
    eventReminderOwnerErase(env, id), // likewise, before a different consenting organizer's creator link is erased
    // the generations move first, so a page read before the erase cannot be continued
    env.DB.prepare("UPDATE community_events SET signup_generation = signup_generation + 1 WHERE id IN (SELECT event_id FROM community_event_signups WHERE discord_id = ?1)").bind(id),
    env.DB.prepare("UPDATE community_events SET attendance_generation = attendance_generation + 1 WHERE id IN (SELECT event_id FROM community_event_attendance WHERE discord_id = ?1)").bind(id),
    env.DB.prepare("DELETE FROM community_event_signups WHERE discord_id = ?1").bind(id),
    env.DB.prepare("DELETE FROM community_event_attendance WHERE discord_id = ?1").bind(id),
    env.DB.prepare("UPDATE community_event_attendance SET recorded_by = NULL WHERE recorded_by = ?1").bind(id),
    // stage 2: the decisions this account made stay without the decider (own decisions go with the own sign-up rows above); a reminder that mentioned this account forgets the id and is marked for removal
    env.DB.prepare("UPDATE community_event_signups SET decided_by = NULL WHERE decided_by = ?1").bind(id),
    eventReminderMentionErase(env, id),
    // Strip operational seat decisions in the existing anonymization statement,
    // so a retained history entry cannot reveal the erased member's former hold.
    env.DB.prepare(`UPDATE community_event_changes SET actor=NULL,fields=CASE WHEN json_valid(fields)
      AND json_extract(fields,'$[0]') IN('autoSeat335','guildSeatHold335','guildSeatIntent335','teamSeat335','teamWait335','participantRoll337','attendanceTags339','seriesTemplate336','seriesMember336','teamSeriesTemplate338','teamSeriesMember338','seriesEnrollment336','reserve343','seriesPublication343','raidAssistant373','raidOffer374','raidNoShow398','raidGroup376','raidLead381','raidCard381','raidVisibility382') THEN '[]' ELSE fields END
      WHERE actor=?1 OR (event_id IN(SELECT id FROM community_events WHERE created_by=?1) AND actor IS NULL
      AND CASE WHEN json_valid(fields) THEN json_extract(fields,'$[0]') END IN('seriesTemplate336','seriesMember336','teamSeriesTemplate338','teamSeriesMember338'))`).bind(id),
    env.DB.prepare("UPDATE community_events SET created_by = NULL WHERE created_by = ?1").bind(id),
  ],
  (env, id) => ({
    // .74: a plan, run in the copy's one admitted batch
    statements: [
      env.DB.prepare(`SELECT s.event_id, e.title, e.starts_at, s.status, s.character_name, s.raid_role, s.rsvp_starts_at, s.updated_at, s.remind_mention, s.decision, s.decided_at, ${rsvpPreferenceSql219()} AS preference219,d.class_name AS signup_class,d.spec AS signup_spec,d.note AS organizer_note,a.answers_json AS signup_answers FROM community_event_signups s LEFT JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id LEFT JOIN community_events e ON e.id = s.event_id LEFT JOIN raid_signup_answers338 a ON a.event_id=s.event_id AND a.discord_id=s.discord_id AND a.starts_at=s.rsvp_starts_at AND a.starts_at=e.starts_at AND s.status<>'no' WHERE s.discord_id = ?1 ORDER BY e.starts_at`).bind(id), // stage 2: + the reminder-mention choice and the organizer's decision for this sign-up (the decider withheld)
      env.DB.prepare("SELECT id, title, starts_at, status,created_at,updated_at,ends_at,duration_min,capacity,CASE WHEN role_targets IS NULL THEN NULL ELSE CASE WHEN typeof(role_targets)='text' AND length(role_targets) BETWEEN 1 AND 128 AND length(CAST(role_targets AS BLOB))<=512 AND instr(role_targets,char(0))=0 THEN role_targets ELSE json_extract('privacy_event_copy_text_refused','$') END END AS role_targets,retain_until FROM community_events WHERE created_by = ?1 ORDER BY starts_at").bind(id),
      env.DB.prepare(`SELECT a.event_id, e.title, e.starts_at, a.state, a.source, a.reason_code, a.recorded_at, ${ownRecordedConfig339} AS attendance_config FROM community_event_attendance a LEFT JOIN community_events e ON e.id = a.event_id WHERE a.discord_id = ?1 ORDER BY e.starts_at`).bind(id),
    ],
    shape: ([signups, created, attendance]) => {
      const iso = (r: Record<string, unknown>, k: string) => (typeof r[k] === "number" ? secondsToIso(r[k] as number) : null);
      return {
        signups: (signups!.results as Record<string, unknown>[]).map((r) => projectOwnEventCopy('signups',r)),
        created: (created!.results as Record<string, unknown>[]).map((r) => projectOwnEventCopy('created',r)),
        attendance: (attendance!.results as Record<string, unknown>[]).map((r) => projectOwnEventCopy('attendance',r)),
      };
    },
  }),
);
