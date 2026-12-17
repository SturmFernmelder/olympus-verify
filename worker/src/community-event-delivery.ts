/**
 * Explicit organizer publication of an existing calendar event (owner task 3/9, 10 Oct 2026).
 * A durable claim precedes each Discord effect. A lost response is held, never treated as permission to post again.
 * This is publication only: it registers no command, scheduler, reminder, role writer or new authority capability.
 */
import {eventNoticeFree384} from './event-notice-key384';
import {foreverRaidMode, validForeverInstall, OLYMPUS_FOREVER_ID, FOREVER_RAID_CHANNEL} from './forever-discord';
import type { Env } from "./env";
import { projectOwnPublicationCopy } from './privacy-account-coverage';
import { now } from "./db";
import { API, credentialFetch } from "./discord";
import { apiJson, isSiteAdmin, PAGE_VERSION, sameOrigin } from "./site-core";
import { communityFeatures, DB_NOW, fenceSql, FENCE_REFUSED, organizerIds, randomToken, refusal, registerCommunityData } from "./community-context";
import { teamWrite as admitted, teamRead as admittedRead, originalRaidControl330, type RaidTeamContext } from "./raid-team-authority330";
import { secondsToIso } from "./community-time";
import { privacyAccountIncarnationLiteralFenceSql, privacyProviderCustodyDatabase } from "./privacy-serving-authority";
import { siteMemberLink } from "./site-return";
import { assistant373, assistantSql373 } from "./raid-assistants373";

const ID = /^[A-Za-z0-9_-]{22}$/;
const SNOWFLAKE = /^[0-9]{17,20}$/;
const BODY_LIMIT = 4096;
const DISCORD_BODY_LIMIT = 32768;
const START_HORIZON_S = 366 * 86400; // accepted event creation clock; an edit must not move this boundary forward
const RESULTS = ["published", "reconciled", "removed", "admission_changed", "discord_refused", "outcome_unknown", "delivery_mismatch"] as const;
const safeResult = (v: unknown) => typeof v === "string" && /^published382:\d{1,16}\.\d{1,19}:[\w-]{43}$/.test(v) ? "published"
  : typeof v === "string" && (RESULTS as readonly string[]).includes(v) ? v : null;
type State = "claimed" | "posted" | "refused" | "unknown" | "removed";
export interface Destination { guild: string; channel: string; host: string }
interface EventRow { automatic_notice?:number; id: string; title: string; starts_at: number; duration_min: number; status: string; revision: number; created_at: number; retain_until: number; publication_closed: number; created_by?: string | null }
interface Delivery {
  event_id: string; purpose: "publication"; event_revision: number; starts_at: number; guild_id: string; channel_id: string;
  message_id: string | null; frozen_content: string | null; payload_hash: string | null; op_id: string; claim_nonce: string;
  state: State; cleanup_requested: number; actor: string | null; actor_account_incarnation: string | null; session_version: number | null; session_expires: number | null;
  created_at: number; updated_at: number; retain_until: number; result_code: string | null;
}
interface Message { id: string; channel_id: string; author: { id: string; bot: boolean }; content: string; nonce?: string; webhook_id?: unknown; type: number; embeds: unknown[]; attachments: unknown[]; components?: unknown; mention_everyone?: unknown; mention_roles?: unknown; mentions?: unknown }
class Bad extends Error { constructor(public code: string, public status = 400) { super(code); } }
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const id = (v: unknown, code = "invalid_event_id") => { if (typeof v !== "string" || !ID.test(v)) throw new Bad(code); return v; };
const revision = (v: unknown) => { if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 1) throw new Bad("invalid_revision"); return v; };
const bad = (e: unknown) => e instanceof Bad ? apiJson({ error: e.code }, e.status) : null;

/** No client-supplied destination or bot-host URL enters the frozen announcement. Ambiguous mappings refuse. */
export function sourceDestination(env: Env): Destination | null {
  const guild = env.SITE_GUILD_ID ?? "", host = (env.SITE_HOST ?? "").toLowerCase();
  const maps = (env.INTROS_CHANNELS ?? "").split(",").map((v) => v.split("=").map((s) => s.trim())).filter(([k]) => k === "raid-signups");
  if (!SNOWFLAKE.test(guild) || env.INTROS_GUILD_ID !== guild || maps.length !== 1 || maps[0]!.length !== 2 || !SNOWFLAKE.test(maps[0]![1]!)) return null;
  if (!/^(?=.{1,253}$)[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}$/.test(host)) return null;
  try { if (new URL(`https://${host}`).host !== host) return null; } catch { return null; }
  return { guild, channel: maps[0]![1]!, host };
}
/** During the Forever cutover, missing or malformed destination evidence holds all raid publication. */
export function destination(env: Env): Destination | null {
  const source=sourceDestination(env);
  if (!foreverRaidMode(env)) return source;
  const channel=env.FOREVER_RAID_CHANNEL_ID;
  return source && validForeverInstall(env) && channel === FOREVER_RAID_CHANNEL
    ? {guild: OLYMPUS_FOREVER_ID, channel, host: source.host} : null;
}
const enabled = (env: Env) => env.EVENT_DISCORD_DELIVERY === "on" && communityFeatures(env).has("events");
const sameDestination = (a: Destination, b: Destination | null) => !!b && a.guild === b.guild && a.channel === b.channel && a.host === b.host;
/** Read/delete an existing Olympus receipt at its original venue. All sends use destination(). */
export function raidReceiptVenue330(env:Env,d:Destination):boolean {
  if(!foreverRaidMode(env))return env.SITE_GUILD_ID===d.guild;
  return validForeverInstall(env) && (sameDestination(d,destination(env))||sameDestination(d,sourceDestination(env)));
}
function priorVenueBlocks(row:Delivery|null,d:Destination):boolean {
  if(!row||row.guild_id===d.guild&&row.channel_id===d.channel)return false;
  // A definite pre-send/provider refusal with no message also proves there is nothing to transfer.
  return row.cleanup_requested!==0||row.message_id!==null||!(row.state==='removed'||
    row.state==='refused'&&(row.result_code==='admission_changed'||row.result_code==='discord_refused'));
}
const organizer = (env: Env, ctx: RaidTeamContext) => !!ctx.subject && (isSiteAdmin(env, ctx.subject.discordId) || organizerIds(env).has(ctx.subject.discordId));
/**
 * CL2-016 (owner ruling, 13 Nov 2026, "Officers: own events"): an officer can edit, take attendance for and cancel the
 * events they created; admins keep control of every event. "Officer" is the predicate the calendar's Discord side
 * already uses (guild-command-authority219.ts guildOrganizerMemberNow219: a fresh Discord member read for the officer,
 * leadership, council and raid-leader roles or a site admin), never a new definition. It is a role fact only: the
 * caller still needs a roster-confirmed account, and every statement that changes an event keeps `created_by = me`
 * unless the caller is a site admin, so another officer's event stays admin-only. A provider failure refuses.
 * Dynamic import: the authority module imports this one.
 */
export async function eventOfficerNow(env: Env, ctx: RaidTeamContext): Promise<boolean> {
  return (await eventRolesNow(env, ctx)).officer;
}
/**
 * Calendar round 5 (owner ruling, 13 Nov 2026, about 12:15 UTC): "Officers may create, edit, reschedule, update
 * RSVP/roster notes, and cancel/archive their own calendar events (and manage RSVPs on their own events), while only
 * High Council / Admin / War Heads can modify or delete another officer's event." The officer and High Council facts
 * come from ONE fresh Discord member read (guild-command-authority219.ts guildCalendarRolesNow219: `officer` is the
 * unchanged CL2-016 predicate, `council` is slots 0 and 1 of the same role set). Both need a roster-confirmed account;
 * a provider failure is false for both, so it refuses. Dynamic import: the authority module imports this one.
 */
export async function eventRolesNow(env: Env, ctx: RaidTeamContext): Promise<import("./guild-command-authority219").CalendarPermissions370> {
  const none = Object.freeze({ officer: false, council: false, scheduleEvent: false, scheduleRaid: false });
  const d = destination(env);
  if (!ctx.subject || !ctx.capabilities.confirmedGuildData || !d) return none;
  try {
    const { guildCalendarRolesNow219 } = await import("./guild-command-authority219");
    return await guildCalendarRolesNow219(env, ctx.subject.discordId, d.guild);
  } catch { return none; }
}
/** Round 5: the War Heads, as the role directory defines them (site-role-directory203.ts): office_94 (War Head, the
 * historical shared office), office_97 (Lord High Marshal of PvE) and office_98 (Lord High Marshal of PvP). */
export const WAR_HEAD_OFFICES = Object.freeze(["office_94", "office_97", "office_98"] as const);
/** A War Head's proof for one request: the holder of a currently published appointment to one of the three offices,
 * captured exactly as the Treasury gate captures its seats (site-appointed-identities.ts capturePublishedOfficeAuthority,
 * database and signature checks only, no provider call). `condition` repeats the proof inside the committing statement:
 * the published map unchanged since the capture and the account still active, so a withdrawn appointment refuses at
 * the write itself. Null without a roster-confirmed account or on any failure. */
export interface WarHeadProof { condition: (firstParameter: number) => { sql: string; values: readonly string[] } }
export async function eventWarHeadNow(env: Env, ctx: RaidTeamContext): Promise<WarHeadProof | null> {
  if (!ctx.subject || !ctx.capabilities.confirmedGuildData) return null;
  return eventWarHeadForAccount(env,ctx.subject.discordId);
}
export async function eventWarHeadForAccount(env: Env, account: string): Promise<WarHeadProof | null> {
  try {
    const { capturePublishedOfficeAuthority, publishedOfficeAuthorityCondition } = await import("./site-appointed-identities");
    const authority = await capturePublishedOfficeAuthority(env, account, WAR_HEAD_OFFICES);
    if (!authority) return null;
    return Object.freeze({ condition: (first: number) => publishedOfficeAuthorityCondition(authority, first) });
  } catch { return null; }
}
/** The announcement's manager: a site admin or listed organizer, or (CL2-016) a current officer, held per request so
 * one request reads Discord once for its checks; beforeSend reads it again just before the Discord effect. Round 5:
 * a senior manager (a site admin, a High Council role holder or a War Head) manages the announcement of any event.
 *   `senior`  the part of seniority SQL cannot re-prove, bound as the statements' flag: a site admin (configuration, as
 *             before this round) or a High Council role holder (a fresh Discord role read; a role is not in the database).
 *   `warHead` a War Head's captured appointment proof. Its condition is repeated inside every statement that admits the
 *             War Head on an event that is not its own (round 5 follow-up, 13 Nov 2026, Codex Root's finding on 3158b82:
 *             the proof used to be reduced to the flag, so a withdrawal after the capture was not seen at the write). */
type DeliveryAuthority = Readonly<{ manages: boolean; senior: boolean; warHead: WarHeadProof | null; assistantId?: string }>;
// .373: never reuse an assistant check on another raid, even under the same session.
const managers = new WeakMap<RaidTeamContext, Map<string, Promise<DeliveryAuthority>>>();
const organizerOwn = new WeakMap<RaidTeamContext, Map<string, Promise<boolean>>>();
async function authorityNow(env: Env, ctx: RaidTeamContext, eventId: string): Promise<DeliveryAuthority> {
  if (ctx.subject && isSiteAdmin(env, ctx.subject.discordId)) return { manages: true, senior: true, warHead: null };
  const warHead = await eventWarHeadNow(env, ctx);
  if (warHead) return { manages: true, senior: false, warHead };
  if (ctx.subject && await assistant373(env, ctx.subject.discordId, eventId))
    return { manages: true, senior: false, warHead: null, assistantId: ctx.subject.discordId };
  const roles = await eventRolesNow(env, ctx);
  return { manages: organizer(env, ctx) || roles.officer || roles.council, senior: roles.council, warHead: null };
}
/** A listed organizer manages its own announcements without a provider call, as before; whether it may also act on
 * another officer's event is proved only when the event is not its own (one creator read, then the full proof).
 * A fresh proof replaces the held one, so the statements after beforeSend (settle, the answer) use the newest proof. */
async function deliveryAuthority(env: Env, ctx: RaidTeamContext, eventId: string, fresh = false): Promise<DeliveryAuthority> {
  if (ctx.subject && isSiteAdmin(env, ctx.subject.discordId)) return { manages: true, senior: true, warHead: null };
  if (organizer(env, ctx)) {
    let byEvent = organizerOwn.get(ctx);
    if (!byEvent) { byEvent = new Map(); organizerOwn.set(ctx, byEvent); }
    let own = byEvent.get(eventId);
    if (!own) {
      own = env.DB.prepare("SELECT created_by FROM community_events WHERE id=?1 AND op_id NOT LIKE 'team316:%'").bind(eventId).first<{ created_by: string | null }>().then((row) => !!row && row.created_by !== null && row.created_by === ctx.subject!.discordId);
      byEvent.set(eventId, own);
    }
    if (await own) return { manages: true, senior: false, warHead: null }; // the statements still fence created_by = me
  }
  let byEvent = managers.get(ctx);
  if (!byEvent) { byEvent = new Map(); managers.set(ctx, byEvent); }
  let held = fresh ? undefined : byEvent.get(eventId);
  if (!held) { held = authorityNow(env, ctx, eventId); byEvent.set(eventId, held); }
  return held;
}
/** The authority a claim binds (round 5 follow-up 2). A War Head's condition is inside the claim and a site admin is
 * configuration, so the held proof stands for them. A High Council role holder acting on an event that is not its own
 * is admitted only by its `senior` flag, which comes from a Discord read made several provider awaits earlier; it is
 * read again here, immediately before the claim (one provider call, on that path only), so a role removed in the
 * meantime claims nothing and another officer's delivery row is left as it was. beforeSend still reads it once more
 * just before the effect. A holder of both a War Head appointment and the High Council role is proved as a War Head
 * only (authorityNow reads no role for a War Head): if the appointment is withdrawn mid-request the statement refuses
 * although the role would admit it. That fails closed; asking again starts a new request with a new proof. */
async function claimAuthority(env: Env, ctx: RaidTeamContext, e: EventRow): Promise<DeliveryAuthority> {
  const held = await deliveryAuthority(env, ctx, e.id);
  const me = ctx.subject!.discordId;
  if (held.assistantId) return deliveryAuthority(env, ctx, e.id, true);
  if (!held.senior || held.warHead || isSiteAdmin(env, me) || (e.created_by != null && e.created_by === me)) return held;
  return deliveryAuthority(env, ctx, e.id, true);
}
/** The senior half of a statement's `created_by = me OR …` fence: `?flag = 1` (admin or High Council role), OR the War
 * Head's own published-appointment condition at parameters `first`, `first + 1` and `first + 2`, bound with its values
 * (as community-events.ts does with v.warHead and site-treasury-access.ts with its seats). Without a War Head proof the
 * condition is absent and no parameter is added. */
function seniorFence(a: DeliveryAuthority, flagParameter: number, first: number): { sql: string; flag: 0 | 1; values: readonly string[] } {
  const flag = a.senior ? 1 : 0;
  // Event ID is ?1 in every statement, including the pre-send check and custody settlement.
  if (a.assistantId) return { sql: `(?${flagParameter}=1 OR (${assistantSql373("?1", "?" + first)}))`, flag: 0, values: [a.assistantId] };
  if (!a.warHead) return { sql: `?${flagParameter}=1`, flag, values: [] };
  const c = a.warHead.condition(first);
  return { sql: `(?${flagParameter}=1 OR (${c.sql}))`, flag, values: c.values };
}
// Refusals say whose event it is and who can change it, by role and without names (round 5, as community-events.ts).
const MANAGERS = "the High Council, the War Heads or a site administrator";
const notYours = (erased: boolean | null) => erased === null
  ? apiJson({ error: "not_organizer", message: "Only authorized organizers and assigned raid assistants may manage this announcement." }, 403)
  : apiJson({ error: "not_event_organizer", message: erased
  ? `The organizer of this event is no longer on record. Only ${MANAGERS} can change its announcement.`
  : `This event belongs to another organizer. Only that organizer, ${MANAGERS} can change its announcement.` }, 403);
type NotYours = { notYours: true; erased: boolean | null };
const isNotYours = (v: unknown): v is NotYours => record(v) && v.notYours === true;
async function gate(request: Request, env: Env, ctx: RaidTeamContext, write = false): Promise<Response | null> {
  if (!ctx.subject || !ctx.capabilities.confirmedGuildData) return refusal(env, request, "confirmedGuildData");
  // The page-version and origin refusal comes before the role read (review of 142e84f, 13 Nov 2026): since 8ddec47
  // read() proves authority after parsing the event ID and before returning any event or delivery data.
  if ("actor" in ctx && !await originalRaidControl330(env,ctx)) return apiJson({error:"expired_raid_control"},409);
  if (write && !("actor" in ctx) && (request.headers.get("X-Olympus") !== PAGE_VERSION || !sameOrigin(request))) return apiJson({ error: "reload" }, 409);
  return null;
}
async function readJsonBounded(response: Response, limit: number): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new Bad("invalid_request");
  const chunks: Uint8Array[] = []; let length = 0;
  try {
    while (true) {
      const next = await reader.read(); if (next.done) break;
      length += next.value.length;
      if (length > limit) { await reader.cancel(); throw new Bad("invalid_request"); }
      chunks.push(next.value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes));
}
async function bodyOf(request: Request, keys: string[]): Promise<Record<string, unknown>> {
  let value: unknown;
  try { value = await readJsonBounded(new Response(request.body), BODY_LIMIT); } catch { throw new Bad("invalid_request"); }
  if (!record(value) || Object.keys(value).some((k) => !keys.includes(k))) throw new Bad("invalid_request");
  return value;
}
const escapeTitle = (text: string) => text.replace(/[\\`*_{}\[\]()<>#|~]/g, "\\$&");
export function contentOf(e: Pick<EventRow, "id" | "title" | "starts_at" | "duration_min">, d: Destination): string {
  if(d.guild===OLYMPUS_FOREVER_ID)return `**${escapeTitle(e.title)}**\n<t:${e.starts_at}:F> · <t:${e.starts_at}:R> · ${e.duration_min} minutes\nUse the signup buttons here or open /raid hub to choose a role and view the roster.`;
  const signupUrl = siteMemberLink(d.host, `community/calendar/${e.id}`);
  return `**${escapeTitle(e.title)}**\n<t:${e.starts_at}:F> · <t:${e.starts_at}:R>\nDuration: ${e.duration_min} minutes\n[Sign up on the Olympus calendar](${signupUrl})\nUse /raid or the calendar to choose a role or preference. Bench is a request, not a roster decision. The organizer confirms the raid roster.`;
}
/** Owner item 3, stage 1 (14 Oct 2026): the sign-up buttons under the announcement. Deterministic from the event id, the
 * event revision and the site host, so a stored delivery row reproduces them exactly; the revision in each custom_id
 * makes a button from an earlier revision refuse in words (community-event-buttons.ts). */
export const RAID_BUTTONS = [["yes", "Sign up", 3], ["tentative", "Tentative", 2], ["no", "Can't make it", 2]] as const;
export type Button = { type: 2; style: number; label: string; custom_id?: string; url?: string };
export type ActionRow = { type: 1; components: Button[] };
export function componentsOf(eventId: string, revision: number, host: string, legacyFragment = false, discordOnly = false): ActionRow[] {
  const route = `community/calendar/${eventId}`;
  const url = legacyFragment ? `https://${host}/#/${route}` : siteMemberLink(host, route);
  return [{ type: 1, components: [
    ...RAID_BUTTONS.map(([status, label, style]): Button => ({ type: 2, style, label, custom_id: `raid:rsvp:${eventId}:${revision}:${status}` })),
    { type: 2, style: 2, label: "Remind me", custom_id: `raid:remind:${eventId}:${revision}` }, // stage 2: toggles the reminder mention of an existing sign-up
    ...(discordOnly ? [] : [{ type: 2 as const, style: 5, label: "Open on the site", url }]),
  ] }];
}
export interface Payload { content: string; components: ActionRow[]; allowed_mentions: { parse: [] } }
/** A closed receipt must still prove which title the public board can display. */
export function closedAnnouncement375(e: Pick<EventRow, "title" | "starts_at" | "duration_min">): Payload {
  return {
    content: `**${escapeTitle(e.title)}**\n**Signups closed** · <t:${e.starts_at}:F> · ${e.duration_min} minutes\nOpen /raid hub for the current calendar.`,
    components: [], allowed_mentions: { parse: [] },
  };
}
export const payloadOf = (e: EventRow, d: Destination): Payload => ({ content: contentOf(e, d), components: componentsOf(e.id, e.revision, d.host, false, d.guild===OLYMPUS_FOREVER_ID), allowed_mentions: { parse: [] } });
/** The hash binds the text, the buttons and the (constant) allowed_mentions; the frozen row stores the text, the buttons are recomputed from its revision. */
export const hashOf = async (p: Payload) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify({ content: p.content, components: p.components, allowed_mentions: p.allowed_mentions }))))].map((b) => b.toString(16).padStart(2, "0")).join("");
// The updater keeps the last acknowledged receipt until Discord proves the
// replacement. Prevent an interactive publisher from racing that one PATCH.
export function refreshIdle375(prefix:''|'d.'|'community_event_deliveries.') {
  return `(${prefix}result_code IS NULL OR ${prefix}result_code NOT GLOB 'refresh375:*' OR ${prefix}updated_at<=unixepoch()-90)`;
}
function summary(row: Delivery | null, e: EventRow) {
  return row ? { state: row.state, revision: row.event_revision, stale: row.event_revision !== e.revision, removalPending: row.cleanup_requested === 1, operationId: ID.test(row.op_id) ? row.op_id : null,
    messageUrl: row.message_id ? `https://discord.com/channels/${row.guild_id}/${row.channel_id}/${row.message_id}` : null,
    retainUntil: secondsToIso(row.retain_until), result: safeResult(row.result_code) } : null;
}
/** One admitted read, with event-management authority inside the payload SQL as well as the original session probe.
 * Round 5: a senior manager reads any event's announcement; a War Head's appointment condition is in both statements.
 * An event that exists but is not the caller's to manage (or no longer is) answers whose it is (one more statement,
 * on that path only). */
async function read(env: Env, ctx: RaidTeamContext, eventId: string): Promise<{ event: EventRow; delivery: Delivery | null } | typeof FENCE_REFUSED | NotYours | null> {
  const me = ctx.subject!.discordId;
  const authority = await deliveryAuthority(env, ctx, eventId);
  if (authority.manages) {
    const f = seniorFence(authority, 3, 4);
    const managed = `(created_by = ?2 OR ${f.sql}) AND retain_until > ${DB_NOW}`;
    const out = await admittedRead(env, ctx, "confirmedGuildData", [
      env.DB.prepare(`SELECT id,title,starts_at,duration_min,status,revision,created_at,retain_until,publication_closed,created_by,NOT ${eventNoticeFree384('community_events.id')} AS automatic_notice FROM community_events WHERE id=?1 AND op_id NOT LIKE 'team316:%' AND ${managed}`).bind(eventId, me, f.flag, ...f.values),
      env.DB.prepare(`SELECT * FROM community_event_deliveries WHERE event_id=?1 AND purpose='publication' AND retain_until>${DB_NOW}
        AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND op_id NOT LIKE 'team316:%' AND ${managed})`).bind(eventId, me, f.flag, ...f.values),
    ]);
    if (out === FENCE_REFUSED) return out;
    const event = out[0]!.results[0] as unknown as EventRow | undefined;
    if (event) return { event, delivery: (out[1]!.results[0] as unknown as Delivery | undefined) ?? null };
  } else return { notYours: true, erased: null }; // A non-manager learns nothing about the event, including whether it exists.
  const row = await env.DB.prepare(`SELECT created_by FROM community_events WHERE id=?1 AND op_id NOT LIKE 'team316:%' AND retain_until>${DB_NOW}`).bind(eventId).first<{ created_by: string | null }>();
  if (row && row.created_by !== me) return { notYours: true, erased: row.created_by === null };
  return null;
}
/** `effect`: this request reached Discord (a POST, PATCH, GET-then-DELETE was attempted and settled). If the caller no
 * longer manages the event by then, the pre-effect role refusal would read as "nothing happened", so the answer is
 * held instead, without event details (round 5 follow-up 2). The page keeps the operation for any held answer. */
async function answer(request: Request, env: Env, ctx: RaidTeamContext, eventId: string, extra: Record<string, unknown> = {}, status = 200, outcome = false, effect = outcome): Promise<Response> {
  const out = await read(env, ctx, eventId);
  if (effect && (out === FENCE_REFUSED || isNotYours(out))) return apiJson({ error: "delivery_held", message: `This request reached Discord and its result is recorded, but you no longer manage this event's announcement. Its organizer, ${MANAGERS} can check it.` }, 409);
  if (out === FENCE_REFUSED) return refusal(env, request, "confirmedGuildData");
  if (isNotYours(out)) return notYours(out.erased);
  if (!out) return apiJson({ error: "event_not_found" }, 404);
  const held = outcome && out.delivery && ["claimed", "unknown", "refused"].includes(out.delivery.state);
  return apiJson({ eventId, revision: out.event.revision, delivery: summary(out.delivery, out.event), ...extra,
    ...(held ? { error: out.delivery!.state === "refused" ? "delivery_refused" : "delivery_held" } : {}) }, held ? 409 : status);
}

/** GET preview is the exact safe content a publish must bind with payloadHash; member/sign-up DTOs never enter it. */
export async function eventDeliveryPreview(request: Request, env: Env, ctx: RaidTeamContext): Promise<Response> {
  const no = await gate(request, env, ctx); if (no) return no;
  try {
    const eventId = id(new URL(request.url).searchParams.get("eventId"));
    const out = await read(env, ctx, eventId);
    if (out === FENCE_REFUSED) return refusal(env, request, "confirmedGuildData");
    if (isNotYours(out)) return notYours(out.erased);
    if (!out) return apiJson({ error: "event_not_found" }, 404);
    const d = destination(env), payload = d ? payloadOf(out.event, d) : null;
    const payloadHash = payload ? await hashOf(payload) : null;
    // Hashing yields: a final original-session read refuses revocation or an intervening event revision.
    const current = await read(env, ctx, eventId);
    if (current === FENCE_REFUSED) return refusal(env, request, "confirmedGuildData");
    if (isNotYours(current)) return notYours(current.erased);
    if (!current) return apiJson({ error: "event_not_found" }, 404);
    if (current.event.revision !== out.event.revision || (d ? !sameDestination(d, destination(env)) : destination(env) !== null)) return apiJson({ error: "stale_revision" }, 409);
    return apiJson({ eventId, revision: current.event.revision, enabled: enabled(env), payload,
      payloadHash, publicationClosed: current.event.publication_closed === 1, publicationBlock: current.event.publication_closed === 1 ? "publication_closed" : null,
      previousVenueHeld:!!d && priorVenueBlocks(current.delivery,d),
      automaticNotice: !!current.event.automatic_notice,
      canPublish: !current.event.automatic_notice && !!d && !!payload && !priorVenueBlocks(current.delivery,d) && enabled(env) && current.event.publication_closed === 0 && current.event.status === "scheduled" && current.event.starts_at > now() && current.event.starts_at <= current.event.created_at + START_HORIZON_S && current.delivery?.cleanup_requested !== 1,
      delivery: summary(current.delivery, current.event) });
  } catch (e) { return bad(e) ?? Promise.reject(e); }
}

/** Exactly one bounded credential-bearing request. Error bodies, tokens and provider text are neither stored nor returned. */
export async function discord(env: Env, method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<{ status: number; value: unknown }> {
  const response = await credentialFetch(API + path, { method, headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), ...(signal?{signal}:{}) });
  // Only the explicit Discord unknown-voice-state code means absent. A
  // route, permission or generic 404 cannot silently shrink a draw pool.
  if(method==='GET'&&response.status===404&&path.startsWith('/guilds/'+OLYMPUS_FOREVER_ID+'/voice-states/')){
    try{
      const body=await readJsonBounded(response,2048) as {code?:number};
      return {status:404,value:body?.code===10065?10065:null};
    }catch{return {status:404,value:null};}
  }
  if (response.status === 204 || !response.ok) { await response.body?.cancel(); return { status: response.status, value: null }; }
  // The complete guild role list and announcement channel overwrites can exceed a message-sized response.
  const metadata = method === 'GET' && (path === '/guilds/' + OLYMPUS_FOREVER_ID || path === '/guilds/' + OLYMPUS_FOREVER_ID + '/channels' ||
    path === '/guilds/' + OLYMPUS_FOREVER_ID + '/scheduled-events' || path === '/channels/' + FOREVER_RAID_CHANNEL);
  try { return { status: response.status, value: await readJsonBounded(response, metadata ? 1024 * 1024 : DISCORD_BODY_LIMIT) }; }
  catch { return { status: response.status, value: null }; }
}
export async function qualifyDestination(env: Env, d: Destination): Promise<string | null> {
  const app = env.DISCORD_APP_ID?.trim();
  if (!app || !SNOWFLAKE.test(app)) return null;
  try {
    const channel = await discord(env, "GET", `/channels/${d.channel}`);
    if (channel.status !== 200 || !record(channel.value) || channel.value.id !== d.channel || channel.value.guild_id !== d.guild) return null;
    const foreverAnnouncement = validForeverInstall(env) && d.guild === OLYMPUS_FOREVER_ID && d.channel === FOREVER_RAID_CHANNEL && channel.value.type === 5;
    if (channel.value.type !== 0 && !foreverAnnouncement) return null;
    const self = await discord(env, "GET", "/users/@me");
    if (self.status !== 200 || !record(self.value) || self.value.id !== app || self.value.bot !== true) return null;
    return self.value.id;
  } catch { return null; }
}
/** Membership failure/outage is HOLD, never an inferred departure or an authorization grant. */
async function memberPresent(env: Env, ctx: RaidTeamContext, guild: string): Promise<boolean> {
  return eventDiscordMemberPresent(env, ctx.subject!.discordId, guild);
}
export async function eventDiscordMemberPresent(env: Env, actor: string, guild: string): Promise<boolean> {
  try {
    const result = await discord(env, "GET", `/guilds/${guild}/members/${actor}`);
    return result.status === 200 && record(result.value) && record(result.value.user) && result.value.user.id === actor;
  } catch { return false; }
}
export function ownMessage(v: unknown, d: Destination, bot: string): v is Message {
  return record(v) && typeof v.id === "string" && SNOWFLAKE.test(v.id) && v.channel_id === d.channel && record(v.author) && v.author.id === bot && v.author.bot === true && v.webhook_id == null && v.type === 0;
}
export const exactContent = (m: Message, content: string | null) => content !== null && m.content === content && Array.isArray(m.embeds) && m.embeds.length === 0 && Array.isArray(m.attachments) && m.attachments.length === 0;
/** Enabled interactive semantics and exact authored content only (Codex raid reviews v1 and v2): a disabled button is not
 * the payload; the only provider-added field tolerated is Discord's autogenerated component `id`. An `emoji` is authored
 * content and a `sku_id` is premium content, so a button carrying either is not the payload. */
const BUTTON_ECHO_KEYS = new Set(["type", "style", "label", "custom_id", "url", "disabled", "id"]);
const sameButton = (a: unknown, b: Button) => record(a) && a.type === 2 && a.style === b.style && a.label === b.label && (a.disabled === undefined || a.disabled === false) && Object.keys(a).every((k) => BUTTON_ECHO_KEYS.has(k))
  && (b.custom_id === undefined ? a.custom_id === undefined : a.custom_id === b.custom_id) && (b.url === undefined ? a.url === undefined : a.url === b.url);
export function exactComponents(m: Message, rows: ActionRow[]): boolean {
  const got = Array.isArray(m.components) ? m.components : [];
  return got.length === rows.length && got.every((row, i) => record(row) && row.type === 1 && Array.isArray(row.components) && row.components.length === rows[i]!.components.length && row.components.every((c, j) => sameButton(c, rows[i]!.components[j]!)));
}
/** The announcement: the exact text, the exact buttons, and none of what a Message can carry that the payload did not
 * (embeds, attachments, mentions). A Message object has no allowed_mentions; the hash binds that, this compares the rest. */
export const exactPayload = (m: Message, content: string | null, rows: ActionRow[]) => exactContent(m, content) && exactComponents(m, rows)
  && m.mention_everyone !== true && (!Array.isArray(m.mention_roles) || m.mention_roles.length === 0) && (!Array.isArray(m.mentions) || m.mentions.length === 0);
export const knownRefusal = (status: number) => [400, 401, 403, 404, 405, 413, 415, 422, 429].includes(status);

/** Captured before the provider await; never refreshed from a replacement account or operation. */
export interface EventCustodyProof {
  eventId: string; revision: number; startsAt: number; opId: string; nonce: string;
  guild: string; channel: string; pointer: string | null; retainUntil: number;
}
/** Update only exact erasure-adopted event/operation/claim custody. Legacy purpose:op rows remain held.
 * No new subject/content record or renewed deadline is created. Already cleaning/removed custody
 * cannot be overwritten by a late response; a different known pointer also refuses.
 */
export function eventAdoptedCustody(db: D1Database, purpose: "event_publication" | "event_reminder", p: EventCustodyProof,
  result: "posted" | "refused" | "unknown" | "removed", pointer: string | null,
  applied: { sql: string; values: readonly unknown[] } | null = null): D1PreparedStatement {
  // `applied` (parameters from ?8): an extra condition that must hold, used where the custody may be written only when
  // the statement before it in the same batch was admitted (the reconcile settle, round 5 follow-up 2).
  return db.prepare(`UPDATE privacy_provider_messages SET
    message_id=CASE WHEN ?3='removed' THEN NULL ELSE COALESCE(?4,message_id) END,
    state=CASE WHEN ?3='removed' THEN 'removed' WHEN ?4 IS NOT NULL THEN 'known'
      WHEN ?3='refused' AND message_id IS NULL THEN 'refused' ELSE state END,updated_at=${DB_NOW}
    WHERE operation_id=?1 AND purpose=?2 AND channel_id=?5 AND retain_until<=?6
      AND state IN('claimed','unknown','known') AND (message_id IS NULL OR message_id=?4 OR message_id IS ?7)${applied ? ` AND ${applied.sql}` : ""}`)
    .bind(`${purpose}:${p.eventId}:${p.opId}:${p.nonce}`, purpose, result, pointer, p.channel, p.retainUntil, p.pointer, ...(applied?.values ?? []));
}
/** Response-only custody uses the native database; admission, dispatch and response disclosure stay fenced.
 * Two kinds of settlement (round 5 follow-up 2, 13 Nov 2026, the independent review of 9b4331a):
 *   - Publish and remove (`fenced` false): bookkeeping of THIS request's own claim. Neither statement is fenced by the
 *     caller's authority in its WHERE. The first is keyed by the claim this request made (its fresh nonce, operation,
 *     destination, revision) and always records what Discord acknowledged (the message id, a refusal, a removal); the
 *     caller's current authority, the War Head's appointment condition included (at ?17..?19), only decides whether a
 *     send counts as `posted` or is held as `unknown` with its removal requested. The second (eventAdoptedCustody) is
 *     keyed by the operation alone. So an acknowledged effect is always recorded, and a send whose sender stopped
 *     qualifying before it was recorded is held, never shown as current.
 *   - Reconcile (`fenced` set): this request made no claim and caused no effect; it is keyed by the EXISTING row's
 *     nonce and operation, which may be another officer's. So the management fence is in the UPDATE's own WHERE
 *     (`created_by = me OR <senior fence>`, the War Head's condition at ?17..?19 bound with its values; "managed" only
 *     when the caller's fresh proof in eventDeliveryReconcile still manages the event), and the custody statement runs
 *     only when that UPDATE applied (a guard on the row it just wrote). One exception keeps the privacy custody: a row
 *     that is already held for removal (cleanup_requested=1, set by an erasure, a cancellation or an earlier held
 *     send) records an exactly proved pointer whoever proved it, because that only adds the message id its removal
 *     needs and changes no management state (it stays unknown, removal requested). A caller who no longer manages the
 *     event writes nothing to a row that is not held for removal. */
async function settle(env: Env, ctx: RaidTeamContext, p: EventCustodyProof, result: "posted" | "refused" | "unknown" | "removed", code: string, pointer: string | null = null, fenced: "managed" | "custodyOnly" | null = null) {
  const me = ctx.subject!.discordId, senior = seniorFence(await deliveryAuthority(env, ctx, p.eventId), 9, 17), db = privacyProviderCustodyDatabase(env);
  const stillCurrent = `actor=?5 AND ${privacyAccountIncarnationLiteralFenceSql('actor_account_incarnation',ctx.subject!.accountIncarnation)} AND session_version=?6 AND session_expires=?7 AND cleanup_requested=0
    AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND op_id NOT LIKE 'team316:%' AND publication_closed=0 AND revision=?8 AND starts_at=?15 AND status='scheduled' AND starts_at>${DB_NOW} AND starts_at<=created_at+${START_HORIZON_S} AND retain_until>${DB_NOW} AND (created_by=?5 OR ${senior.sql}))
    AND ${fenceSql("confirmedGuildData", 5, 6, 7,ctx.subject!.privacyGeneration,ctx.subject!.accountIncarnation)}`;
  const fence = fenced ? `
        AND (cleanup_requested=1 OR ${fenced === "managed" ? `EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND op_id NOT LIKE 'team316:%' AND retain_until>${DB_NOW} AND (created_by=?5 OR ${senior.sql}))` : "0"})` : "";
  // The row the fenced UPDATE writes: this operation and nonce, the reconciled pointer and code. If an earlier reconcile
  // already wrote exactly this, the custody statement repeats an identical write.
  const applied = fenced ? { sql: `EXISTS(SELECT 1 FROM community_event_deliveries WHERE event_id=?8 AND purpose='publication' AND claim_nonce=?9 AND op_id=?10 AND message_id=?4 AND result_code=?11)`,
    values: [p.eventId, p.nonce, p.opId, code] } : null;
  await db.batch([
    db.prepare(`UPDATE community_event_deliveries SET message_id=CASE WHEN ?3='removed' THEN NULL ELSE COALESCE(?10,message_id) END,
      state=CASE WHEN ?3='posted' THEN CASE WHEN state IN('claimed','unknown') AND ${stillCurrent} THEN 'posted' ELSE 'unknown' END ELSE ?3 END,
      frozen_content=CASE WHEN ?3='removed' THEN NULL ELSE frozen_content END, payload_hash=CASE WHEN ?3='removed' THEN NULL ELSE payload_hash END,
      cleanup_requested=CASE WHEN ?3='removed' THEN 0 WHEN ?10 IS NOT NULL AND NOT(${stillCurrent}) THEN 1 ELSE cleanup_requested END,
      updated_at=${DB_NOW}, result_code=?4
      WHERE event_id=?1 AND purpose='publication' AND claim_nonce=?2 AND op_id=?11 AND guild_id=?12 AND channel_id=?13
        AND event_revision=?8 AND starts_at=?15 AND retain_until<=?16 AND (message_id IS ?14 OR message_id=?10) AND state IN('claimed','unknown')${fence}`)
      .bind(p.eventId, p.nonce, result, code, me, ctx.subject!.sessionVersion, ctx.subject!.expiresAt, p.revision, senior.flag, pointer,
        p.opId, p.guild, p.channel, p.pointer, p.startsAt, p.retainUntil, ...senior.values),
    eventAdoptedCustody(db, "event_publication", p, result, pointer, applied),
  ]);
}
/** The final guard, after the claim and immediately before the Discord effect. The authority is proved again here
 * (round 5) and the new proof replaces the held one for the rest of the request:
 *   - a War Head's appointment is captured again and its condition is repeated inside this statement (?10..?12), so a
 *     withdrawal at any moment up to this statement refuses here and no POST, PATCH or DELETE follows;
 *   - a High Council member's role is a Discord role, which no SQL statement can re-read. The strongest available proof
 *     is the fresh provider read made here, after the claim, with only this one database read between it and the
 *     effect; a provider failure refuses. The statement binds the outcome of that read as its flag (?7). On another
 *     officer's event the claim itself was admitted by a read made immediately before it (claimAuthority), so the
 *     claim can rewrite another officer's row only if the role is removed during that one claim statement.
 *   - a site admin is configuration and keeps the flag, as before this round. */
async function beforeSend(env: Env, ctx: RaidTeamContext, e: EventRow, nonce: string, d: Destination, remove = false): Promise<boolean> {
  const authority = await deliveryAuthority(env, ctx, e.id, true);
  if (("actor" in ctx && !await originalRaidControl330(env,ctx)) || !authority.manages || (remove?!raidReceiptVenue330(env,d):(!enabled(env) || !sameDestination(d,destination(env))))) return false;
  const s = ctx.subject!, senior = seniorFence(authority, 7, 10);
  const active = remove ? "" : `AND publication_closed=0 AND revision=?5 AND status='scheduled' AND starts_at>${DB_NOW} AND starts_at<=created_at+${START_HORIZON_S}`;
  const proof = await env.DB.prepare(`SELECT (${fenceSql("confirmedGuildData", 2, 3, 4,ctx.subject!.privacyGeneration,ctx.subject!.accountIncarnation)}) AS ok FROM community_event_deliveries d
    WHERE event_id=?1 AND purpose='publication' AND claim_nonce=?6 AND state='claimed' AND actor=?2 AND ${privacyAccountIncarnationLiteralFenceSql('d.actor_account_incarnation',s.accountIncarnation)} AND session_version=?3 AND session_expires=?4 AND retain_until>${DB_NOW}
    AND guild_id=?8 AND channel_id=?9 AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND op_id NOT LIKE 'team316:%' AND (created_by=?2 OR ${senior.sql}) AND retain_until>${DB_NOW} ${active})`)
    .bind(e.id, s.discordId, s.sessionVersion, s.expiresAt, e.revision, nonce, senior.flag, d.guild, d.channel, ...senior.values).first<{ ok: number }>();
  return proof?.ok === 1;
}

/** POST publication {eventId,revision,opId,payloadHash}; only a definite refused send can be explicitly retried. */
export async function eventDeliveryPublish(request: Request, env: Env, ctx: RaidTeamContext): Promise<Response> {
  const no = await gate(request, env, ctx, true); if (no) return no;
  if (!enabled(env)) return apiJson({ error: "feature_disabled" }, 503);
  const d = destination(env); if (!d) return apiJson({ error: "delivery_not_configured" }, 503);
  try {
    const body = await bodyOf(request, ["eventId", "revision", "opId", "payloadHash"]), eventId = id(body.eventId), rev = revision(body.revision), op = id(body.opId, "invalid_op_id");
    if (typeof body.payloadHash !== "string" || !/^[0-9a-f]{64}$/.test(body.payloadHash)) throw new Bad("invalid_payload_hash");
    const out = await read(env, ctx, eventId);
    if (out === FENCE_REFUSED) return refusal(env, request, "confirmedGuildData");
    if (isNotYours(out)) return notYours(out.erased);
    if (!out) return apiJson({ error: "event_not_found" }, 404);
    const e = out.event, old = out.delivery, payload = payloadOf(e, d), content = payload.content, hash = await hashOf(payload);
    if (e.publication_closed !== 0) return answer(request, env, ctx, eventId, { error: "publication_closed" }, 409);
    if (e.revision !== rev) return answer(request, env, ctx, eventId, { error: "stale_revision" }, 409);
    if (e.status !== "scheduled" || e.starts_at <= now()) return answer(request, env, ctx, eventId, { error: "event_not_scheduled" }, 409);
    if (e.starts_at > e.created_at + START_HORIZON_S) return answer(request, env, ctx, eventId, { error: "event_creation_horizon" }, 409);
    if (hash !== body.payloadHash) throw new Bad("preview_changed", 409);
    if (old?.cleanup_requested === 1) return answer(request, env, ctx, eventId, { error: "removal_pending" }, 409);
    if (old && (["claimed", "unknown"].includes(old.state) || old.result_code?.startsWith("refresh375:"))) return answer(request, env, ctx, eventId, { error: "delivery_held" }, 409);
    if (priorVenueBlocks(old,d)) return answer(request,env,ctx,eventId,{error:"previous_venue_held",message:"Review the original announcement and remove its confirmed message before publishing in the new venue."},409);
    if (old?.op_id === op && old.payload_hash !== hash) throw new Bad("op_conflict", 409);
    if (old?.state === "posted" && old.payload_hash === hash) return answer(request, env, ctx, eventId, { replay: true });
    // The automatic editor records both signed representations before PATCH.
    // Never let a manual replace discard the old roster proof on a refusal.
    if (old?.result_code?.startsWith("published382:")) return answer(request, env, ctx, eventId,
      { error: "delivery_held", message: "This card refreshes automatically. Edit the raid on the calendar to update its announcement." }, 409);
    if (old?.message_id && (old.guild_id !== d.guild || old.channel_id !== d.channel)) throw new Bad("delivery_destination_changed", 409);
    const bot = await qualifyDestination(env, d);
    if (!bot) return answer(request, env, ctx, eventId, { error: "delivery_destination_unqualified" }, 409);
    if (!(await memberPresent(env, ctx, d.guild))) return answer(request, env, ctx, eventId, { error: "membership_unconfirmed" }, 409);
    if (old?.message_id) {
      const message = await discord(env, "GET", `/channels/${d.channel}/messages/${old.message_id}`);
      if (message.status !== 200 || !ownMessage(message.value, d, bot) || message.value.id !== old.message_id) return answer(request, env, ctx, eventId, { error: "delivery_custody_unqualified" }, 409);
      if (d.guild === OLYMPUS_FOREVER_ID && (!Array.isArray(message.value.embeds) || message.value.embeds.length))
        return answer(request, env, ctx, eventId, { error: "delivery_custody_unqualified" }, 409);
    }
    const s = ctx.subject!, nonce = randomToken(), senior = seniorFence(await claimAuthority(env, ctx, e), 7, 19); // ?19..?21: a War Head's appointment
    privacyAccountIncarnationLiteralFenceSql('actor_account_incarnation',s.accountIncarnation);
    const custody: EventCustodyProof = { eventId, revision: e.revision, startsAt: e.starts_at, opId: op, nonce,
      guild: d.guild, channel: d.channel, pointer: old?.state === "removed" ? null : old?.message_id ?? null,
      retainUntil: Math.min(old?.retain_until ?? e.retain_until, e.retain_until) };
    const claimed = await admitted(env, ctx, [env.DB.prepare(`INSERT INTO community_event_deliveries
      (event_id,purpose,event_revision,starts_at,guild_id,channel_id,message_id,frozen_content,payload_hash,op_id,claim_nonce,state,cleanup_requested,actor,actor_account_incarnation,session_version,session_expires,created_at,updated_at,retain_until,result_code)
      SELECT id,'publication',revision,starts_at,?8,?9,?10,?11,?12,?13,?14,'claimed',0,?2,'${s.accountIncarnation}',?3,?4,${DB_NOW},${DB_NOW},retain_until,NULL FROM community_events
      WHERE id=?1 AND op_id NOT LIKE 'team316:%' AND publication_closed=0 AND revision=?5 AND status='scheduled' AND starts_at>${DB_NOW} AND starts_at<=created_at+${START_HORIZON_S} AND retain_until>${DB_NOW} AND (created_by=?2 OR ${senior.sql})
      AND ${eventNoticeFree384('community_events.id')}
      AND title=?15 AND starts_at=?16 AND duration_min=?17 AND ${fenceSql("confirmedGuildData", 2, 3, 4,ctx.subject!.privacyGeneration,ctx.subject!.accountIncarnation)}
      ON CONFLICT(event_id,purpose) DO UPDATE SET event_revision=excluded.event_revision,starts_at=excluded.starts_at,guild_id=excluded.guild_id,channel_id=excluded.channel_id,
        message_id=excluded.message_id,frozen_content=excluded.frozen_content,payload_hash=excluded.payload_hash,op_id=excluded.op_id,claim_nonce=excluded.claim_nonce,state='claimed',
        actor=excluded.actor,actor_account_incarnation=excluded.actor_account_incarnation,session_version=excluded.session_version,session_expires=excluded.session_expires,updated_at=excluded.updated_at,retain_until=MIN(community_event_deliveries.retain_until,excluded.retain_until),result_code=NULL
      WHERE community_event_deliveries.claim_nonce=?6 AND community_event_deliveries.state IN('posted','refused','removed') AND community_event_deliveries.cleanup_requested=0
        AND ${refreshIdle375('community_event_deliveries.')} AND community_event_deliveries.result_code IS ?18
        AND ((community_event_deliveries.guild_id=excluded.guild_id AND community_event_deliveries.channel_id=excluded.channel_id)
          OR (community_event_deliveries.message_id IS NULL AND (community_event_deliveries.state='removed' OR (community_event_deliveries.state='refused'
              AND community_event_deliveries.result_code IN('admission_changed','discord_refused')))))`)
      .bind(eventId, s.discordId, s.sessionVersion, s.expiresAt, rev, old?.claim_nonce ?? "", senior.flag, d.guild, d.channel, old?.state === "removed" ? null : old?.message_id ?? null, content, hash, op, nonce, e.title, e.starts_at, e.duration_min, old?.result_code ?? null, ...senior.values)]);
    if (claimed === FENCE_REFUSED) return answer(request, env, ctx, eventId, { error: "delivery_not_claimed" }, 409);
    if (!(await beforeSend(env, ctx, e, nonce, d))) {
      await settle(env, ctx, custody, "refused", "admission_changed");
      return answer(request, env, ctx, eventId, { error: "delivery_not_sent" }, 409);
    }
    let result: "posted" | "refused" | "unknown" = "unknown", code = "outcome_unknown", pointer: string | null = null;
    try {
      const target = old?.state === "removed" ? null : old?.message_id ?? null;
      const response = await discord(env, target ? "PATCH" : "POST", `/channels/${d.channel}/messages${target ? `/${target}` : ""}`,
        { content, components: payload.components, allowed_mentions: { parse: [] }, attachments: [], ...(target ? {} : { nonce, enforce_nonce: true }) });
      if (knownRefusal(response.status)) { result = "refused"; code = "discord_refused"; }
      else if (response.status >= 200 && response.status < 300 && ownMessage(response.value, d, bot)) {
        if (!target || response.value.id === target) pointer = response.value.id;
        if (pointer && exactPayload(response.value, content, payload.components)) { result = "posted"; code = "published"; }
        else if (pointer && exactContent(response.value, content)) code = "delivery_mismatch"; // right text, different buttons: held, never posted
      }
    } catch { /* transport/abort/redirect/unreadable outcome stays held; no retry */ }
    await settle(env, ctx, custody, result, code, pointer);
    return answer(request, env, ctx, eventId, {}, result === "unknown" ? 409 : 200, true);
  } catch (e) { return bad(e) ?? Promise.reject(e); }
}

/** Reconciliation accepts only an exact known pointer, or the unknown create's stored nonce AND exact frozen content. */
export async function eventDeliveryReconcile(request: Request, env: Env, ctx: RaidTeamContext): Promise<Response> {
  const no = await gate(request, env, ctx, true); if (no) return no;
  try {
    const body = await bodyOf(request, ["eventId", "opId", "messageId"]), eventId = id(body.eventId), op = id(body.opId, "invalid_op_id");
    if (typeof body.messageId !== "string" || !SNOWFLAKE.test(body.messageId)) throw new Bad("invalid_message_id");
    const out = await read(env, ctx, eventId);
    if (out === FENCE_REFUSED) return refusal(env, request, "confirmedGuildData");
    if (isNotYours(out)) return notYours(out.erased);
    if (!out) return apiJson({ error: "event_not_found" }, 404);
    const row = out.delivery;
    if (!row || row.op_id !== op || !["claimed", "unknown"].includes(row.state)) return answer(request, env, ctx, eventId, { error: "delivery_not_held" }, 409);
    if (row.message_id && row.message_id !== body.messageId) throw new Bad("delivery_custody_unqualified", 409);
    const d = { guild: row.guild_id, channel: row.channel_id, host: (env.SITE_HOST ?? "").toLowerCase() };
    if (!raidReceiptVenue330(env,d)) throw new Bad("delivery_destination_changed",409);
    const bot = await qualifyDestination(env, d); if (!bot) throw new Bad("delivery_destination_unqualified", 409);
    if (!(await memberPresent(env, ctx, d.guild))) throw new Bad("membership_unconfirmed", 409);
    const response = await discord(env, "GET", `/channels/${d.channel}/messages/${body.messageId}`);
    if (response.status !== 200 || !ownMessage(response.value, d, bot) || response.value.id !== body.messageId
      || (!row.message_id && response.value.nonce !== row.claim_nonce)) throw new Bad("delivery_custody_unqualified", 409);
    // Reconstruct the buttons using the row's revision and current host. The full stored hash selects the exact
    // current or historical link before the observed message is compared.
    const content = row.frozen_content;
    if (content === null || row.payload_hash === null) throw new Bad("delivery_custody_unqualified", 409);
    const matchesStoredHash = async (components: ActionRow[]) => await hashOf({ content, components, allowed_mentions: { parse: [] } }) === row.payload_hash;
    let components = componentsOf(eventId, row.event_revision, d.host, false, d.guild===OLYMPUS_FOREVER_ID);
    if (!(await matchesStoredHash(components))) {
      components = componentsOf(eventId, row.event_revision, d.host, true);
      if (!(await matchesStoredHash(components))) throw new Bad("delivery_custody_unqualified", 409);
    }
    if (!exactPayload(response.value, content, components)) throw new Bad(exactContent(response.value, content) ? "delivery_mismatch" : "delivery_custody_unqualified", 409);
    const custody: EventCustodyProof = { eventId, revision: row.event_revision, startsAt: row.starts_at, opId: row.op_id,
      nonce: row.claim_nonce, guild: row.guild_id, channel: row.channel_id, pointer: row.message_id, retainUntil: row.retain_until };
    // Round 5 follow-up 2: four provider awaits sit between read() and this write, and the row may be another officer's.
    // The authority is proved again here, with no await between it and the fenced settle: a War Head's appointment is
    // captured again (database only; its condition is also inside the statement), a High Council or officer role is a
    // fresh Discord read (one provider call, on this path only).
    // Without management only a row already held for removal takes the proved pointer (see settle).
    const fresh = await deliveryAuthority(env, ctx, eventId, true);
    await settle(env, ctx, custody, "posted", "reconciled", body.messageId, fresh.manages ? "managed" : "custodyOnly");
    return answer(request, env, ctx, eventId, {}, 200, true, false); // no effect was caused: a refusal here is a plain refusal
  } catch (e) { return bad(e) ?? Promise.reject(e); }
}

/** Explicit removal remains available with publication OFF. It never guesses a pointer or deletes a non-bot message. */
export async function eventDeliveryRemove(request: Request, env: Env, ctx: RaidTeamContext, expected?:{op:string;messageId:string}): Promise<Response> {
  const no = await gate(request, env, ctx, true); if (no) return no;
  try {
    const body = await bodyOf(request, ["eventId", "opId"]), eventId = id(body.eventId), op = id(body.opId, "invalid_op_id");
    const out = await read(env, ctx, eventId);
    if (out === FENCE_REFUSED) return refusal(env, request, "confirmedGuildData");
    if (isNotYours(out)) return notYours(out.erased);
    if (!out) return apiJson({ error: "event_not_found" }, 404);
    const row = out.delivery;
    if (!row || row.state === "removed") return answer(request, env, ctx, eventId, { replay: true });
    if (expected && (row.op_id!==expected.op || row.message_id!==expected.messageId)) throw new Bad("delivery_receipt_changed",409);
    if (!row.message_id) return answer(request, env, ctx, eventId, { error: "delivery_held" }, 409);
    const d = { guild: row.guild_id, channel: row.channel_id, host: (env.SITE_HOST ?? "").toLowerCase() };
    if (!raidReceiptVenue330(env,d)) throw new Bad("delivery_destination_changed",409);
    const bot = await qualifyDestination(env, d); if (!bot) throw new Bad("delivery_destination_unqualified", 409);
    if (!(await memberPresent(env, ctx, d.guild))) throw new Bad("membership_unconfirmed", 409);
    const message = await discord(env, "GET", `/channels/${d.channel}/messages/${row.message_id}`);
    if (message.status !== 404 && (message.status !== 200 || !ownMessage(message.value, d, bot) || message.value.id !== row.message_id)) throw new Bad("delivery_custody_unqualified", 409);
    const s = ctx.subject!, nonce = randomToken(), senior = seniorFence(await claimAuthority(env, ctx, out.event), 9, 10); // ?10..?12: a War Head's appointment
    privacyAccountIncarnationLiteralFenceSql('actor_account_incarnation',s.accountIncarnation);
    const custody: EventCustodyProof = { eventId, revision: row.event_revision, startsAt: row.starts_at, opId: op,
      nonce, guild: row.guild_id, channel: row.channel_id, pointer: row.message_id, retainUntil: row.retain_until };
    const claim = await admitted(env, ctx, [env.DB.prepare(`UPDATE community_event_deliveries SET state='claimed',cleanup_requested=1,claim_nonce=?5,op_id=?6,actor=?2,actor_account_incarnation='${s.accountIncarnation}',session_version=?3,session_expires=?4,updated_at=${DB_NOW}
      WHERE event_id=?1 AND purpose='publication' AND claim_nonce=?7 AND message_id=?8 AND state IN('posted','refused','unknown') AND retain_until>${DB_NOW}
      AND ${refreshIdle375('')}
      AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND op_id NOT LIKE 'team316:%' AND (created_by=?2 OR ${senior.sql}) AND retain_until>${DB_NOW}) AND ${fenceSql("confirmedGuildData", 2, 3, 4,ctx.subject!.privacyGeneration,ctx.subject!.accountIncarnation)}`)
      .bind(eventId, s.discordId, s.sessionVersion, s.expiresAt, nonce, op, row.claim_nonce, row.message_id, senior.flag, ...senior.values)]);
    if (claim === FENCE_REFUSED) return answer(request, env, ctx, eventId, { error: "delivery_not_claimed" }, 409);
    if (!(await beforeSend(env, ctx, out.event, nonce, d, true))) {
      await settle(env, ctx, custody, "unknown", "admission_changed", row.message_id);
      return answer(request, env, ctx, eventId, { error: "delivery_not_sent" }, 409);
    }
    let result: "removed" | "unknown" = message.status === 404 ? "removed" : "unknown";
    if (message.status !== 404) { try { const response = await discord(env, "DELETE", `/channels/${d.channel}/messages/${row.message_id}`); if (response.status === 204 || response.status === 404) result = "removed"; } catch { /* unknown removal stays held */ } }
    await settle(env, ctx, custody, result, result === "removed" ? "removed" : "outcome_unknown", row.message_id);
    return answer(request, env, ctx, eventId, {}, result === "unknown" ? 409 : 200, true);
  } catch (e) { return bad(e) ?? Promise.reject(e); }
}

/** Calendar update/cancel hooks execute in the parent's admitted transaction, after its nonce-bearing first write. */
export function eventDeliveryChanged(env: Env, eventId: string, eventNonce: string, cancelled = false): D1PreparedStatement {
  return env.DB.prepare(`UPDATE community_event_deliveries SET retain_until=MIN(retain_until,(SELECT retain_until FROM community_events WHERE id=?1)),
    state=CASE WHEN state='claimed' THEN 'unknown' ELSE state END, cleanup_requested=CASE WHEN ?3=1 THEN 1 ELSE cleanup_requested END,updated_at=${DB_NOW}
    WHERE event_id=?1 AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND nonce=?2)`).bind(eventId, eventNonce, cancelled ? 1 : 0);
}
/** Erasure removes the only copied event text and actor evidence, preserving only finite known/unknown deletion custody. */
export function eventDeliveryOwnerErase(env: Env, owner: string): D1PreparedStatement {
  return env.DB.prepare(`UPDATE community_event_deliveries SET frozen_content=NULL,payload_hash=NULL,actor=NULL,actor_account_incarnation=NULL,session_version=NULL,session_expires=NULL,
    result_code=CASE WHEN result_code GLOB 'refresh375:*' OR result_code GLOB 'published382:*' THEN NULL ELSE result_code END,
    cleanup_requested=1,state=CASE WHEN state='claimed' THEN 'unknown' ELSE state END,updated_at=${DB_NOW}
    WHERE event_id IN(SELECT id FROM community_events WHERE created_by=?1)`).bind(owner);
}
/** Expiry disposes local metadata at the parent's deadline. RETURNING counts unresolved external custody, never claims provider deletion. */
const EXPIRED_DELIVERIES = "event_id IN(SELECT event_id FROM community_event_deliveries WHERE retain_until<=?1 ORDER BY retain_until,event_id LIMIT ?2) OR event_id IN(SELECT id FROM community_events WHERE retain_until<=?1 ORDER BY retain_until,id LIMIT ?2)";
/** Runs before local disposal in the same transaction; a finite parent flag prevents later duplicate creation. */
export function eventDeliveryCloseExpired(env: Env, at: number, limit: number): D1PreparedStatement {
  return env.DB.prepare(`UPDATE community_events SET publication_closed=1 WHERE publication_closed=0 AND id IN(SELECT event_id FROM community_event_deliveries
    WHERE (${EXPIRED_DELIVERIES}) AND (message_id IS NOT NULL OR state IN('claimed','unknown')))` ).bind(at, limit);
}
export function eventDeliveryExpiry(env: Env, at: number, limit: number): D1PreparedStatement {
  return env.DB.prepare(`DELETE FROM community_event_deliveries WHERE ${EXPIRED_DELIVERIES}
    RETURNING CASE WHEN message_id IS NOT NULL OR state IN('claimed','unknown') THEN 1 ELSE 0 END AS incomplete`).bind(at, limit);
}

registerCommunityData("event_delivery", (env, who) => [env.DB.prepare(`UPDATE community_event_deliveries SET actor=NULL,actor_account_incarnation=NULL,session_version=NULL,session_expires=NULL,frozen_content=NULL,payload_hash=NULL,
  result_code=CASE WHEN result_code GLOB 'refresh375:*' OR result_code GLOB 'published382:*' THEN NULL ELSE result_code END,
  cleanup_requested=1,state=CASE WHEN state='claimed' THEN 'unknown' ELSE state END,updated_at=${DB_NOW} WHERE actor=?1`).bind(who)],
  (env, who) => ({ statements: [env.DB.prepare("SELECT CASE WHEN instr(event_id,char(0))>0 THEN json_extract('privacy_copy_unconfirmed','$') ELSE event_id END AS event_id,CASE WHEN instr(purpose,char(0))>0 THEN json_extract('privacy_copy_unconfirmed','$') ELSE purpose END AS purpose,event_revision,starts_at,CASE WHEN instr(state,char(0))>0 THEN json_extract('privacy_copy_unconfirmed','$') ELSE state END AS state,cleanup_requested,created_at,updated_at,retain_until,CASE WHEN instr(result_code,char(0))>0 THEN json_extract('privacy_copy_unconfirmed','$') ELSE result_code END AS result_code FROM community_event_deliveries WHERE actor=?1 ORDER BY event_id").bind(who)],
    shape: ([rows]) => ({ publications: (rows!.results as Record<string,unknown>[]).map(projectOwnPublicationCopy) }) }));
