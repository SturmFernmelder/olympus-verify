import { eventParticipantSql226 } from './guild-event-owner226';
import { discordCommandOwner225, DISCORD_BOT_OWNER_225 } from './discord-command-owner225';
import { organizerMarkersSql219, organizerMarker219 } from './guild-calendar-metadata219';
import { guildOrganizerMemberNow219 } from './guild-command-authority219';
/** Owner task 3 (10 Oct 2026): one explicitly opted reminder, due sixty minutes before the event.
 * The quarter-hour cron sends at its next eligible tick, not at a promised exact minute. A lost send is held.
 * Consent is durable, but execution rechecks today's account/organizer/member facts; it never fabricates a session.
 */
import type { Env } from "./env";
import { projectOwnReminderCopy } from './privacy-account-coverage';
import { apiJson, isSiteAdmin, PAGE_VERSION, sameOrigin } from "./site-core";
import { admitted, admittedRead, DB_NOW, fenceSql, FENCE_REFUSED, organizerIds, communityFeatures, qualifiesSql, randomToken, refusal, registerCommunityData, type CommunityContext } from "./community-context";
import { privacyAccountIncarnation, privacyAccountIncarnationLiteralFenceSql, privacyGenerationLiteralFenceSql, privacyProviderCustodyDatabase, privacySubjectWritableSql } from "./privacy-serving-authority";
import { registerServingPrivacyFamilies } from './privacy-business-catalog';
import { eventAdoptedCustody, type EventCustodyProof, contentOf, destination, discord, eventDiscordMemberPresent, exactContent, knownRefusal, ownMessage, qualifyDestination,raidReceiptVenue330 } from "./community-event-delivery";
import { secondsToIso } from "./community-time";

const ID = /^[A-Za-z0-9_-]{22}$/;
interface Event { id: string; title: string; starts_at: number; duration_min: number; status: string; revision: number; created_at: number; retain_until: number; publication_closed: number; reminder_closed: number }
interface Reminder {
  event_id: string; event_revision: number; starts_at: number; actor: string | null; consent_version: number | null; consent_account_incarnation: string | null;
  guild_id: string; channel_id: string; host: string; op_id: string; claim_nonce: string | null;
  organizer_marker?: string; state: "armed" | "claimed" | "posted" | "refused" | "unknown" | "cancelled" | "removed";
  message_id: string | null; frozen_content: string | null; cleanup_requested: number; retain_until: number; mention_ids: string | null;
  created_at: number; updated_at: number; last_attempt_at: number; expired?: number; privacy_generation?: string | null;
}
const enabled = (env: Env) => env.EVENT_DISCORD_REMINDERS === "on" && env.EVENT_DISCORD_DELIVERY === "on" && communityFeatures(env).has("events");
const organizers = (env: Env) => {
  const staff = (env.SITE_ADMINS ?? "").split(",").map((v) => v.trim()).filter((v) => /^[0-9]{17,20}$/.test(v));
  return JSON.stringify({ organizers: [...new Set([...organizerIds(env), ...staff])], staff });
};
// Deliberately independent of cookie expiry: revocation/session-version change still invalidates stored consent.
// This matches communityContext's organizer policy (keeper confirmation/ban and configured organizer), with an extra
// live guild-presence proof. Discord role changes are not a second authorization system for this calendar action.
const authority = `EXISTS(SELECT 1 FROM site_users u WHERE u.discord_id=r.actor AND u.session_version=r.consent_version AND r.consent_account_incarnation IS NOT NULL AND typeof(r.consent_account_incarnation)='text' AND length(r.consent_account_incarnation)=32 AND length(CAST(r.consent_account_incarnation AS BLOB))=32 AND instr(r.consent_account_incarnation,char(0))=0 AND r.consent_account_incarnation NOT GLOB '*[^0-9a-f]*' AND u.account_incarnation=r.consent_account_incarnation AND u.denied=0 AND u.in_server=1)
  AND (EXISTS(SELECT 1 FROM characters c WHERE c.discord_id=r.actor AND c.status='member') OR (r.actor='${DISCORD_BOT_OWNER_225}' AND r.actor=json_extract(?2,'$.ownerActor225') AND r.actor=json_extract(?2,'$.roleActor')))
  AND NOT EXISTS(SELECT 1 FROM members m WHERE m.discord_id=r.actor AND m.banned=1)
  AND (CASE WHEN json_array_length(${organizerMarkersSql219()})>0 THEN COALESCE(r.actor=json_extract(?2,'$.roleActor'),0) ELSE r.actor IN(SELECT value FROM json_each(?2,'$.organizers')) AND EXISTS(SELECT 1 FROM community_events e WHERE e.op_id NOT LIKE 'team316:%' AND e.id=r.event_id AND (e.created_by=r.actor OR r.actor IN(SELECT value FROM json_each(?2,'$.staff')))) END)`;
const current = `r.cleanup_requested=0 AND r.retain_until>${DB_NOW} AND EXISTS(SELECT 1 FROM community_events e WHERE e.op_id NOT LIKE 'team316:%' AND e.id=r.event_id
  AND e.reminder_closed=0 AND e.revision=r.event_revision AND e.starts_at=r.starts_at AND e.status='scheduled'
  AND e.starts_at>${DB_NOW} AND e.starts_at<=${DB_NOW}+3600 AND e.starts_at<=e.created_at+366*86400 AND e.retain_until>${DB_NOW})`;
const description = (e: Event, env: Env) => { const d = destination(env); return d ? `**Raid reminder**\n${contentOf(e, d)}` : null; };
/** Stage 2 (15 Oct 2026): the members a reminder mentions. Chosen inside the custody claim from the sign-ups that say yes, asked for
 * it (remind_mention) and still qualify at that instant; at most 50, the earliest answers first; stored in mention_ids so the
 * posted text can be reproduced exactly and so an erasure can forget the id. The posted content is the frozen text plus one line. */
export const MENTION_CAP = 50;
/** An erased member's place in a stored mention list: the position is kept so the posted text stays identifiable, the id is not. */
export const MENTION_PLACEHOLDER = "0";
/** Codex finding (15 Oct 2026, 04:05): a member whose erasure has been admitted keeps the standing rows until the role cleanup (privacy
 * subject 'retiring', serving job 'waiting_role'), so the guild qualification alone would still select them. A recipient's standing is the
 * guild qualification plus the existing privacy-subject policy: no subject row (legacy) or an active one; retiring and retired never. Used at
 * the claim and in every re-check, so an admission after the claim invalidates it like any other withdrawal. */
const recipientStandingSql = (env: Env, expr: string) => `${eventParticipantSql226(env,expr)} AND ${privacySubjectWritableSql(expr)}`;
/** Built at call time, not at module load: the standing predicate reaches privacy-serving-authority, which the module graph initialises after this file. */
// Server defaults can only narrow an existing individual opt-in. Check at
// claim and final consent so an intervening restriction stops a pending post.
const mentionRule348=(env:Env)=>!env.FOREVER_RAID_CHANNEL_ID?'1':`(CASE COALESCE((SELECT
  CASE WHEN updated_by IS NULL THEN COALESCE(json_extract(value,'$.mentions'),'consent') ELSE 'none' END
  FROM site_settings WHERE key='raid-defaults348:forever'),'consent')
  WHEN 'consent' THEN 1 WHEN 'accepted' THEN s.decision='accepted'
  ELSE 0 END AND s.rsvp_starts_at=(SELECT starts_at FROM community_events WHERE id=s.event_id))`;
export const mentionListSql = (env: Env) => `(SELECT json_group_array(discord_id) FROM (SELECT s.discord_id FROM community_event_signups s WHERE s.event_id = r.event_id AND s.status = 'yes' AND s.remind_mention = 1 AND ${mentionRule348(env)} AND ${recipientStandingSql(env, "s.discord_id")} ORDER BY s.updated_at, s.discord_id LIMIT ${MENTION_CAP}))`;
/** Finding 1 (Codex, 15 Oct 03:10): every selected recipient must still say yes, still ask for the mention and still stand (guild qualification and
 * privacy-subject policy), at the proof and at the settlement; a placeholder left by an erasure never qualifies. `p` is the reminder row's prefix. */
const recipientsConsentSql = (env: Env, p: string) => `NOT EXISTS (SELECT 1 FROM json_each(${p}mention_ids) m WHERE NOT EXISTS (SELECT 1 FROM community_event_signups s WHERE s.event_id = ${p}event_id AND s.discord_id = m.value AND s.status = 'yes' AND s.remind_mention = 1 AND ${mentionRule348(env)} AND ${recipientStandingSql(env, "s.discord_id")}))`;
export function mentionIdsOf(stored: unknown): string[] {
  if (stored === null || stored === undefined) return [];
  if (typeof stored !== "string") throw Error("reminder_mentions_held");
  let parsed: unknown; try { parsed = JSON.parse(stored); } catch { throw Error("reminder_mentions_held"); }
  if (!Array.isArray(parsed) || parsed.length > MENTION_CAP || parsed.some((v) => typeof v !== "string" || !(v === MENTION_PLACEHOLDER || /^[0-9]{17,20}$/.test(v)))) throw Error("reminder_mentions_held");
  return parsed as string[];
}
/** The text a reminder posts: the frozen text, then one line of mentions. Never called with a placeholder (the claim chooses fresh ids). */
export const reminderContent = (frozen: string | null, ids: string[]): string | null => (frozen === null ? null : ids.length ? `${frozen}\n${ids.map((id) => `<@${id}>`).join(" ")}` : frozen);
/** Whether a provider message is this reminder's: exact text and no embeds/attachments; where an erasure left a placeholder, any one mention token stands at that position. */
export function reminderContentMatches(m: { content?: unknown; embeds?: unknown; attachments?: unknown }, frozen: string | null, ids: string[]): boolean {
  if (frozen === null || typeof m.content !== "string" || !Array.isArray(m.embeds) || m.embeds.length !== 0 || !Array.isArray(m.attachments) || m.attachments.length !== 0) return false;
  if (!ids.includes(MENTION_PLACEHOLDER)) return m.content === reminderContent(frozen, ids);
  const head = `${frozen}\n`;
  if (!m.content.startsWith(head)) return false;
  const tokens = m.content.slice(head.length).split(" ");
  return tokens.length === ids.length && tokens.every((tok, i) => (ids[i] === MENTION_PLACEHOLDER ? /^<@[0-9]{17,20}>$/.test(tok) : tok === `<@${ids[i]}>`));
}
/** Erasure: a reminder that mentioned this account replaces the id with the placeholder (the vector keeps its shape, so the posted text
 * stays identifiable for reconcile and removal) and, when a message may exist, is marked for removal; nothing is re-sent. */
export function eventReminderMentionErase(env: Env, who: string): D1PreparedStatement {
  return env.DB.prepare(`UPDATE community_event_reminders SET mention_ids=(SELECT json_group_array(CASE WHEN value=?1 THEN '${MENTION_PLACEHOLDER}' ELSE value END) FROM json_each(community_event_reminders.mention_ids)),
    cleanup_requested=CASE WHEN message_id IS NOT NULL OR state IN('claimed','unknown','posted') THEN 1 ELSE cleanup_requested END,updated_at=${DB_NOW}
    WHERE mention_ids IS NOT NULL AND EXISTS(SELECT 1 FROM json_each(community_event_reminders.mention_ids) WHERE value=?1)`).bind(who);
}
async function gate(request: Request, env: Env, ctx: CommunityContext, write = false) {
  if (!ctx.subject || !ctx.capabilities.confirmedGuildData) return refusal(env, request, "confirmedGuildData");
  if (!ctx.capabilities.organizer) return apiJson({ error: "not_organizer" }, 403);
  if (write && (!sameOrigin(request) || request.headers.get("X-Olympus") !== PAGE_VERSION)) return apiJson({ error: "reload" }, 409);
  return null;
}
async function read(env: Env, ctx: CommunityContext, eventId: string) {
  const s = ctx.subject!;
  const out = await admittedRead(env, ctx, "confirmedGuildData", [
    env.DB.prepare(`SELECT * FROM community_events WHERE id=?1 AND op_id NOT LIKE 'team316:%' AND (created_by=?2 OR ?3=1) AND retain_until>${DB_NOW}`).bind(eventId, s.discordId, isSiteAdmin(env, s.discordId) ? 1 : 0),
    env.DB.prepare(`SELECT *,retain_until<=${DB_NOW} AS expired FROM community_event_reminders WHERE event_id=?1
      AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND op_id NOT LIKE 'team316:%' AND (created_by=?2 OR ?3=1) AND retain_until>${DB_NOW})`).bind(eventId, s.discordId, isSiteAdmin(env, s.discordId) ? 1 : 0),
  ]);
  if (out === FENCE_REFUSED) return out;
  const event = out[0]!.results[0] as unknown as Event | undefined;
  return event ? { event, row: (out[1]!.results[0] as unknown as Reminder | undefined) ?? null } : null;
}
async function answer(request: Request, env: Env, ctx: CommunityContext, eventId: string, error?: string) {
  const out = await read(env, ctx, eventId);
  if (out === FENCE_REFUSED) return refusal(env, request, "confirmedGuildData");
  if (!out) return apiJson({ error: "event_not_found" }, 404);
  const e = out.event, r = out.row, content = description(e, env);
  return apiJson({ eventId, revision: e.revision, enabled: enabled(env), closed: e.reminder_closed === 1 || r?.expired === 1,
    canArm: enabled(env) && !!content && e.reminder_closed === 0 && r?.expired !== 1 && e.status === "scheduled" && e.starts_at > Date.now()/1000 && (!r || ["armed", "cancelled", "refused"].includes(r.state)) && !r?.message_id && r?.cleanup_requested !== 1,
    payload: content ? { content, allowed_mentions: { parse: [] } } : null,
    reminder: r ? { state: r.state, revision: r.event_revision, stale: r.event_revision !== e.revision, operationId: r.op_id,
      removalPending: r.cleanup_requested === 1, dueAt: secondsToIso(r.starts_at-3600), retainUntil: secondsToIso(r.retain_until),
      messageUrl: r.message_id ? `https://discord.com/channels/${r.guild_id}/${r.channel_id}/${r.message_id}` : null } : null,
    ...(error ? { error } : {}) }, error ? 409 : 200);
}
async function body(request: Request, keys: string[]): Promise<Record<string, unknown> | null> {
  const reader = request.body?.getReader(); if (!reader) return null;
  let text = "", bytes = 0; const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false });
  try { while (true) { const n = await reader.read(); if (n.done) break; bytes += n.value.length; if (bytes > 4096) { await reader.cancel(); return null; } text += decoder.decode(n.value, { stream: true }); } text += decoder.decode();
    const v = JSON.parse(text); return v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).every((k) => keys.includes(k)) ? v : null;
  } catch { return null; } finally { reader.releaseLock(); }
}
export async function eventReminderStatus(request: Request, env: Env, ctx: CommunityContext) {
  const no = await gate(request, env, ctx); if (no) return no;
  const eventId = new URL(request.url).searchParams.get("eventId");
  return eventId && ID.test(eventId) ? answer(request, env, ctx, eventId) : apiJson({ error: "invalid_event_id" }, 400);
}
export async function eventReminderConsent(request: Request, env: Env, ctx: CommunityContext) {
  const no = await gate(request, env, ctx, true); if (no) return no;
  const v = await body(request, ["eventId", "revision", "enabled"]);
  if (!v || typeof v.eventId !== "string" || !ID.test(v.eventId) || !Number.isSafeInteger(v.revision) || (v.revision as number) < 1 || typeof v.enabled !== "boolean") return apiJson({ error: "invalid_request" }, 400);
  const out = await read(env, ctx, v.eventId);
  if (out === FENCE_REFUSED) return refusal(env, request, "confirmedGuildData");
  if (!out) return apiJson({ error: "event_not_found" }, 404);
  if (out.event.revision !== v.revision) return answer(request, env, ctx, v.eventId, "stale_revision");
  if (v.enabled && out.row?.expired === 1) return answer(request, env, ctx, v.eventId, "reminder_expired");
  const s = ctx.subject!, staff = isSiteAdmin(env, s.discordId) ? 1 : 0;
  privacyAccountIncarnation(s.accountIncarnation);
  const managed = `EXISTS(SELECT 1 FROM community_events e WHERE e.op_id NOT LIKE 'team316:%' AND e.id=?1 AND e.revision=?5 AND (e.created_by=?2 OR ?6=1) AND e.retain_until>${DB_NOW}) AND ${fenceSql("confirmedGuildData", 2, 3, 4,ctx.subject!.privacyGeneration,ctx.subject!.accountIncarnation)}`;
  let stmt: D1PreparedStatement;
  if (v.enabled) {
    const d = destination(env), content = description(out.event, env);
    if (!enabled(env) || !d || !content) return apiJson({ error: "feature_disabled" }, 503);
    stmt = env.DB.prepare(`INSERT INTO community_event_reminders(event_id,event_revision,starts_at,actor,consent_version,consent_account_incarnation,guild_id,channel_id,host,op_id,state,frozen_content,created_at,updated_at,last_attempt_at,retain_until)
      SELECT e.id,e.revision,e.starts_at,?2,?3,'${s.accountIncarnation}',?7,?8,?9,?10,'armed',?11,${DB_NOW},${DB_NOW},0,e.retain_until FROM community_events e
      WHERE e.id=?1 AND e.op_id NOT LIKE 'team316:%' AND e.reminder_closed=0 AND e.status='scheduled' AND e.starts_at>${DB_NOW} AND e.starts_at<=e.created_at+366*86400 AND ${managed}
      ON CONFLICT(event_id) DO UPDATE SET event_revision=excluded.event_revision,starts_at=excluded.starts_at,actor=excluded.actor,consent_version=excluded.consent_version,consent_account_incarnation=excluded.consent_account_incarnation,
        guild_id=excluded.guild_id,channel_id=excluded.channel_id,host=excluded.host,op_id=excluded.op_id,state='armed',frozen_content=excluded.frozen_content,claim_nonce=NULL,mention_ids=NULL,
        updated_at=${DB_NOW},last_attempt_at=0,retain_until=MIN(community_event_reminders.retain_until,excluded.retain_until)
      WHERE community_event_reminders.retain_until>${DB_NOW} AND community_event_reminders.state IN('armed','cancelled','refused') AND community_event_reminders.message_id IS NULL AND community_event_reminders.cleanup_requested=0`)
      .bind(v.eventId, s.discordId, s.sessionVersion, s.expiresAt, v.revision, staff, d.guild, d.channel, d.host, randomToken(), content);
  } else stmt = env.DB.prepare(`UPDATE community_event_reminders SET state=CASE WHEN state IN('claimed','unknown') THEN 'unknown' WHEN state='posted' THEN state ELSE 'cancelled' END,
    cleanup_requested=CASE WHEN message_id IS NOT NULL OR state IN('claimed','unknown') THEN 1 ELSE cleanup_requested END,updated_at=${DB_NOW} WHERE event_id=?1 AND ${managed}`)
    .bind(v.eventId, s.discordId, s.sessionVersion, s.expiresAt, v.revision, staff);
  const result = await admitted(env, ctx, [stmt, env.DB.prepare(`INSERT INTO audit(ts,actor,action,subject,details) SELECT ${DB_NOW},?1,'community.event_reminder_consent',?2,?3 WHERE changes()=1`).bind(s.discordId, v.eventId, JSON.stringify({ enabled: v.enabled }))]);
  return answer(request, env, ctx, v.eventId, result === FENCE_REFUSED ? "reminder_not_changed" : undefined);
}

/** The original Native row is copied before any rotation/provider await. NULL legacy consent never authorizes a new POST. */
function originalReminderRow(row:Reminder):Readonly<Reminder>{
  const keys=['event_id','event_revision','starts_at','actor','consent_version','consent_account_incarnation','guild_id','channel_id','host','op_id','claim_nonce','state','message_id','frozen_content','mention_ids','cleanup_requested','retain_until','created_at','updated_at','last_attempt_at','privacy_generation','organizer_marker'] as const;
  const copy:Record<string,unknown>={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(row,k);if(!d||!Object.hasOwn(d,'value')||d.get||d.set)throw Error('reminder_original_row_held');copy[k]=d.value;}
  if(copy.consent_account_incarnation!==null)privacyAccountIncarnation(copy.consent_account_incarnation);
  if(copy.privacy_generation!==null&&(typeof copy.privacy_generation!=='string'||copy.privacy_generation.length!==32||Array.from(copy.privacy_generation).some(c=>!('0123456789abcdef'.includes(c)))))throw Error('reminder_original_row_held');
  return Object.freeze(copy) as unknown as Readonly<Reminder>;
}
/** One due candidate per invocation; failed prerequisites rotate by last_attempt_at. Unknown sends never enter this scan. */
export async function runEventReminders(env: Env, selected219?:Readonly<{eventId:string;opId:string}>): Promise<number> {
  if(selected219 && (!ID.test(selected219.eventId)||!ID.test(selected219.opId)))return 0;
  if (!enabled(env)) return 0;
  const d = destination(env); if (!d) return 0;
  const nativeRow = await env.DB.prepare(`SELECT r.*,(SELECT generation FROM privacy_subjects WHERE subject_id=r.actor) AS privacy_generation,${organizerMarkersSql219()} AS organizer_marker FROM community_event_reminders r WHERE r.state='armed' AND r.consent_account_incarnation IS NOT NULL AND ${current} AND (?1 IS NULL OR (r.event_id=?1 AND r.op_id=?2)) ORDER BY r.last_attempt_at,r.starts_at,r.event_id LIMIT 1`).bind(selected219?.eventId??null,selected219?.opId??null).first<Reminder>();
  if (!nativeRow) return 0;
  const r=originalReminderRow(nativeRow);if(r.consent_account_incarnation===null)return 0;
  const originalNonce=privacyAccountIncarnation(r.consent_account_incarnation);
  const roleMode219=organizerMarker219(r.organizer_marker,r.actor,r.op_id);
  if(roleMode219===null)return 0;
  const ownerMode225=roleMode219 && r.actor!==null && discordCommandOwner225(env,r.actor,env.FOREVER_RAID_CHANNEL_ID!==undefined?env.GUILD_ID:d.guild);
  const rotated = await env.DB.prepare(`UPDATE community_event_reminders SET last_attempt_at=${DB_NOW} WHERE event_id=?1 AND state='armed' AND op_id=?2 RETURNING last_attempt_at`)
    .bind(r.event_id, r.op_id).first<{ last_attempt_at: number }>();
  if (!rotated) return 0;
  if (!r.actor || r.guild_id !== d.guild || r.channel_id !== d.channel || r.host !== d.host || !r.frozen_content) return 0;
  const bot = await qualifyDestination(env, d);
  if (!bot || !(roleMode219 ? await guildOrganizerMemberNow219(env,r.actor,d.guild) : await eventDiscordMemberPresent(env, r.actor, d.guild))) return 0;
  const nonce = randomToken(), ids = JSON.stringify({...JSON.parse(organizers(env)),marker219:r.organizer_marker,...(roleMode219?{roleActor:r.actor}:{}),...(ownerMode225?{ownerActor225:r.actor}:{})});
  // Consume the selected consent, not a replacement row or a newly active generation after HTTP awaits.
  // All stored fields stay exact except this invocation's rotation timestamp and claimed state/nonce/time.
  const selected = `${privacyAccountIncarnationLiteralFenceSql('r.consent_account_incarnation',originalNonce)} AND r.op_id=?4 AND r.actor IS ?5 AND r.consent_version IS ?6 AND r.event_revision=?7 AND r.starts_at=?8
    AND r.guild_id=?9 AND r.channel_id=?10 AND r.host=?11 AND r.message_id IS ?12 AND r.frozen_content IS ?13
    AND r.cleanup_requested=?14 AND r.retain_until=?15 AND r.created_at=?16 AND r.last_attempt_at=?17 AND r.updated_at=?18
    AND ${privacyGenerationLiteralFenceSql("r.actor", r.privacy_generation ?? null)} AND ${organizerMarkersSql219()} IS json_extract(?2,'$.marker219')`;
  const selectedValues = (updatedAt: number) => [r.event_id, ids, nonce, r.op_id, r.actor, r.consent_version,
    r.event_revision, r.starts_at, r.guild_id, r.channel_id, r.host, r.message_id, r.frozen_content,
    r.cleanup_requested, r.retain_until, r.created_at, rotated.last_attempt_at, updatedAt];
  const claim = await env.DB.prepare(`UPDATE community_event_reminders AS r SET state='claimed',claim_nonce=?3,updated_at=${DB_NOW},mention_ids=${mentionListSql(env)}
    WHERE event_id=?1 AND state='armed' AND claim_nonce IS ?19 AND ${selected} AND ${current} AND ${authority} RETURNING updated_at, mention_ids`)
    .bind(...selectedValues(r.updated_at), r.claim_nonce).first<{ updated_at: number; mention_ids: string | null }>();
  if (!claim) return 0;
  const mentions = mentionIdsOf(claim.mention_ids), content = reminderContent(r.frozen_content, mentions)!;
  const prePostRoles219=(!roleMode219 || await guildOrganizerMemberNow219(env,r.actor,d.guild)) && (!ownerMode225 || discordCommandOwner225(env,r.actor,env.FOREVER_RAID_CHANNEL_ID!==undefined?env.GUILD_ID:d.guild));
  // Reconsume the same selected row and generation after claim; no fresh authority is adopted before POST.
  const proof = await env.DB.prepare(`SELECT 1 AS ok FROM community_event_reminders r WHERE event_id=?1 AND state='claimed'
    AND claim_nonce=?3 AND r.mention_ids IS ?19 AND ${recipientsConsentSql(env, "r.")} AND ${selected} AND ${current} AND ${authority}`).bind(...selectedValues(claim.updated_at), claim.mention_ids).first<{ ok: number }>();
  if (!prePostRoles219 || !proof || !enabled(env) || JSON.stringify(destination(env)) !== JSON.stringify(d)) {
    await env.DB.prepare(`UPDATE community_event_reminders SET state='cancelled',updated_at=${DB_NOW} WHERE event_id=?1 AND claim_nonce=?2 AND state='claimed'`).bind(r.event_id, nonce).run(); return 0;
  }
  let state = "unknown", pointer: string | null = null;
  try {
    const sent = await discord(env, "POST", `/channels/${d.channel}/messages`, { content, allowed_mentions: mentions.length ? { parse: [], users: mentions } : { parse: [] }, nonce, enforce_nonce: true });
    if (knownRefusal(sent.status)) state = "refused";
    else if (sent.status >= 200 && sent.status < 300 && ownMessage(sent.value, d, bot)) {
      pointer = sent.value.id; if (exactContent(sent.value, content)) state = "posted";
    }
  } catch { /* unknown transport/redirect/abort/body result stays held; no automatic resend */ }
  const postRoles219=(!roleMode219 || await guildOrganizerMemberNow219(env,r.actor,d.guild).catch(()=>false)) && (!ownerMode225 || discordCommandOwner225(env,r.actor,env.FOREVER_RAID_CHANNEL_ID!==undefined?env.GUILD_ID:d.guild));
  const settlementIds219=postRoles219?ids:JSON.stringify({...JSON.parse(ids),roleActor:null});
  const db = privacyProviderCustodyDatabase(env), custody: EventCustodyProof = {
    eventId: r.event_id, revision: r.event_revision, startsAt: r.starts_at, opId: r.op_id, nonce,
    guild: r.guild_id, channel: r.channel_id, pointer: r.message_id, retainUntil: r.retain_until };
  const originalAuthority = `${privacyAccountIncarnationLiteralFenceSql('r.consent_account_incarnation',originalNonce)} AND (${authority}) AND r.actor=?14 AND r.consent_version=?15 AND ${privacyGenerationLiteralFenceSql("r.actor", r.privacy_generation ?? null)} AND ${organizerMarkersSql219()} IS json_extract(?2,'$.marker219')`;
  // A partial account deletion clears consent while the POST is in flight. Keep
  // its known pointer under the original operation tuple; authority below still
  // classifies it as unknown with cleanup required, never as a delivered reminder.
  const settled=await db.batch<{state:'posted'|'refused'|'unknown'}>([
    db.prepare(`UPDATE community_event_reminders AS r SET message_id=COALESCE(?4,message_id),state=CASE WHEN ?3='posted' AND (${current}) AND (${originalAuthority}) AND r.mention_ids IS ?16 AND ${recipientsConsentSql(env, "r.")} THEN 'posted' WHEN ?3='posted' THEN 'unknown' ELSE ?3 END,
      cleanup_requested=CASE WHEN ?4 IS NOT NULL AND NOT((${current}) AND (${originalAuthority}) AND r.mention_ids IS ?16 AND ${recipientsConsentSql(env, "r.")}) THEN 1 ELSE cleanup_requested END,
      updated_at=${DB_NOW} WHERE event_id=?1 AND claim_nonce=?5 AND op_id=?6 AND guild_id=?7 AND channel_id=?8 AND host=?9
        AND event_revision=?10 AND starts_at=?11 AND retain_until<=?12 AND (message_id IS ?13 OR message_id=?4) AND state IN('claimed','unknown') RETURNING state`)
      .bind(r.event_id, settlementIds219, state, pointer, nonce, r.op_id, r.guild_id, r.channel_id, r.host, r.event_revision, r.starts_at, r.retain_until, r.message_id, r.actor, r.consent_version, claim.mention_ids),
    db.prepare(`INSERT INTO audit(ts,actor,action,subject,details) SELECT ${DB_NOW},'cron','community.event_reminder_delivery',?1,?2 WHERE changes()=1`).bind(r.event_id, JSON.stringify({ result: state })),
    eventAdoptedCustody(db, "event_reminder", custody, state as "posted" | "refused" | "unknown", pointer),
  ]);
  return state==='posted'&&settled[0]?.results.length===1&&settled[0]?.results[0]?.state==='posted'?1:0;
}

/** Qualified GET/DELETE result settlement only; neither starts nor renews an effect. */
async function settleReminderMessage(env: Env, ctx: CommunityContext, r: Reminder, nonce: string,
  state: "posted" | "unknown" | "removed", messageId: string) {
  const s = ctx.subject!, staff = isSiteAdmin(env, s.discordId) ? 1 : 0;
  const db = privacyProviderCustodyDatabase(env), custody: EventCustodyProof = {
    eventId: r.event_id, revision: r.event_revision, startsAt: r.starts_at, opId: r.op_id, nonce,
    guild: r.guild_id, channel: r.channel_id, pointer: r.message_id, retainUntil: r.retain_until };
  const stillCurrent = `cleanup_requested=0 AND ${recipientsConsentSql(env, "community_event_reminders.")} AND EXISTS(SELECT 1 FROM community_events e WHERE e.op_id NOT LIKE 'team316:%' AND e.id=?1 AND e.reminder_closed=0
    AND e.revision=?8 AND e.starts_at=?9 AND e.status='scheduled' AND e.starts_at>${DB_NOW} AND e.retain_until>${DB_NOW}
    AND (e.created_by=?11 OR ?14=1)) AND ${fenceSql("confirmedGuildData", 11, 12, 13,ctx.subject!.privacyGeneration,ctx.subject!.accountIncarnation)}`;
  await db.batch([
    db.prepare(`UPDATE community_event_reminders SET message_id=CASE WHEN ?3='removed' THEN NULL ELSE ?4 END,
      state=CASE WHEN ?3='posted' AND NOT(${stillCurrent}) THEN 'unknown' ELSE ?3 END,
      frozen_content=CASE WHEN ?3='removed' THEN NULL ELSE frozen_content END,mention_ids=CASE WHEN ?3='removed' THEN NULL ELSE mention_ids END,
      cleanup_requested=CASE WHEN ?3='removed' THEN 0 WHEN ?3='posted' AND NOT(${stillCurrent}) THEN 1 ELSE cleanup_requested END,updated_at=${DB_NOW}
      WHERE event_id=?1 AND claim_nonce=?2 AND op_id=?5 AND guild_id=?6 AND channel_id=?7 AND event_revision=?8 AND starts_at=?9
        AND retain_until<=?10 AND host=?15 AND (message_id IS ?16 OR message_id=?4) AND state IN('claimed','unknown')`)
      .bind(r.event_id, nonce, state, messageId, r.op_id, r.guild_id, r.channel_id, r.event_revision, r.starts_at, r.retain_until,
        s.discordId, s.sessionVersion, s.expiresAt, staff, r.host, r.message_id),
    eventAdoptedCustody(db, "event_reminder", custody, state as "posted" | "unknown" | "removed", messageId),
  ]);
}

export async function eventReminderMessage(request: Request, env: Env, ctx: CommunityContext, remove = false) {
  const no = await gate(request, env, ctx, true); if (no) return no;
  const v = await body(request, remove ? ["eventId", "opId"] : ["eventId", "opId", "messageId"]);
  if (!v || typeof v.eventId !== "string" || !ID.test(v.eventId) || typeof v.opId !== "string" || !ID.test(v.opId) || (!remove && (typeof v.messageId !== "string" || !/^[0-9]{17,20}$/.test(v.messageId)))) return apiJson({ error: "invalid_request" }, 400);
  const out = await read(env, ctx, v.eventId);
  if (out === FENCE_REFUSED) return refusal(env, request, "confirmedGuildData");
  if (!out) return apiJson({ error: "event_not_found" }, 404);
  const r = out.row;
  if (!r || r.op_id !== v.opId || !r.claim_nonce || (remove ? !r.message_id : !["claimed", "unknown"].includes(r.state))) return answer(request, env, ctx, v.eventId, "reminder_custody_unqualified");
  if (!remove && r.message_id && r.message_id !== v.messageId) return answer(request, env, ctx, v.eventId, "reminder_custody_unqualified");
  const d = { guild: r.guild_id, channel: r.channel_id, host: r.host };
  if (!raidReceiptVenue330(env,d)) return answer(request, env, ctx, v.eventId, "reminder_destination_changed");
  const bot = await qualifyDestination(env, d); if (!bot || !(await eventDiscordMemberPresent(env, ctx.subject!.discordId, d.guild))) return answer(request, env, ctx, v.eventId, "reminder_destination_unqualified");
  const messageId = remove ? r.message_id! : v.messageId as string;
  const found = await discord(env, "GET", `/channels/${d.channel}/messages/${messageId}`);
  if (!(remove && found.status === 404) && (found.status !== 200 || !ownMessage(found.value, d, bot) || found.value.id !== messageId || (!remove && (!reminderContentMatches(found.value, r.frozen_content, mentionIdsOf(r.mention_ids)) || (!r.message_id && found.value.nonce !== r.claim_nonce))))) return answer(request, env, ctx, v.eventId, "reminder_custody_unqualified");
  if (!remove) {
    // The original admitted read and exact provider GET already proved this claim's custody.
    // A replacement session cannot authorize another effect; late recording still preserves the pointer.
    await settleReminderMessage(env, ctx, r, r.claim_nonce, "posted", messageId);
    return answer(request, env, ctx, r.event_id);
  }
  const s = ctx.subject!, staff = isSiteAdmin(env, s.discordId) ? 1 : 0, nonce = randomToken();
  const claim = await admitted(env, ctx, [env.DB.prepare(`UPDATE community_event_reminders SET claim_nonce=?5,state='claimed',message_id=COALESCE(message_id,?9),updated_at=${DB_NOW} WHERE event_id=?1 AND claim_nonce=?6 AND op_id=?7 AND state IN('claimed','unknown','posted')
    AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND op_id NOT LIKE 'team316:%' AND (created_by=?2 OR ?8=1) AND retain_until>${DB_NOW}) AND ${fenceSql("confirmedGuildData", 2, 3, 4,ctx.subject!.privacyGeneration,ctx.subject!.accountIncarnation)}`)
    .bind(r.event_id, s.discordId, s.sessionVersion, s.expiresAt, nonce, r.claim_nonce, r.op_id, staff, messageId)]);
  if (claim === FENCE_REFUSED) return answer(request, env, ctx, r.event_id, "reminder_not_changed");
  const proof = await admittedRead(env, ctx, "confirmedGuildData", [env.DB.prepare(`SELECT 1 AS ok FROM community_event_reminders WHERE event_id=?1 AND claim_nonce=?2 AND state='claimed' AND retain_until>${DB_NOW}
    AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND op_id NOT LIKE 'team316:%' AND (created_by=?3 OR ?4=1) AND retain_until>${DB_NOW})`).bind(r.event_id, nonce, s.discordId, staff)]);
  if (proof === FENCE_REFUSED || !proof[0]!.results.length) return answer(request, env, ctx, r.event_id, "reminder_held");
  let state = "posted";
  if (remove) {
    state = "unknown";
    try { if (found.status === 404) state = "removed"; else { const deleted = await discord(env, "DELETE", `/channels/${d.channel}/messages/${messageId}`); if (deleted.status === 204 || deleted.status === 404) state = "removed"; } } catch { /* preserve deletion debt */ }
  }
  await settleReminderMessage(env, ctx, { ...r, message_id: messageId }, nonce, state as "posted" | "unknown" | "removed", messageId);
  return answer(request, env, ctx, r.event_id);
}

export function eventReminderChanged(env: Env, eventId: string, eventNonce: string): D1PreparedStatement {
  return env.DB.prepare(`UPDATE community_event_reminders SET state=CASE WHEN state IN('claimed','unknown') THEN 'unknown' WHEN state='armed' THEN 'cancelled' ELSE state END,
    cleanup_requested=CASE WHEN message_id IS NOT NULL OR state IN('claimed','unknown') THEN 1 ELSE cleanup_requested END,
    retain_until=MIN(retain_until,(SELECT retain_until FROM community_events WHERE id=?1)),updated_at=${DB_NOW} WHERE event_id=?1 AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND nonce=?2)`).bind(eventId, eventNonce);
}
const expired = "event_id IN(SELECT event_id FROM community_event_reminders WHERE retain_until<=?1 ORDER BY retain_until,event_id LIMIT ?2) OR event_id IN(SELECT id FROM community_events WHERE retain_until<=?1 ORDER BY retain_until,id LIMIT ?2)";
export function eventReminderCloseExpired(env: Env, at: number, limit: number): D1PreparedStatement {
  // Every original consent deadline is final, including consent that never produced a message.
  return env.DB.prepare(`UPDATE community_events SET reminder_closed=1 WHERE reminder_closed=0 AND id IN(SELECT event_id FROM community_event_reminders WHERE (${expired}))`).bind(at, limit);
}
export function eventReminderExpiry(env: Env, at: number, limit: number): D1PreparedStatement {
  return env.DB.prepare(`DELETE FROM community_event_reminders WHERE ${expired}
    RETURNING CASE WHEN message_id IS NOT NULL OR state IN('claimed','unknown','posted') THEN 1 ELSE 0 END AS incomplete`).bind(at, limit);
}
export function eventReminderOwnerErase(env: Env, who: string): D1PreparedStatement {
  return env.DB.prepare(`UPDATE community_event_reminders SET actor=NULL,consent_version=NULL,consent_account_incarnation=NULL,frozen_content=NULL,cleanup_requested=1,
    state=CASE WHEN state IN('claimed','unknown') THEN 'unknown' WHEN state='armed' THEN 'cancelled' ELSE state END,updated_at=${DB_NOW}
    WHERE event_id IN(SELECT id FROM community_events WHERE created_by=?1)`).bind(who);
}
registerCommunityData("event_reminders", (env, who) => [env.DB.prepare(`UPDATE community_event_reminders SET actor=NULL,consent_version=NULL,consent_account_incarnation=NULL,frozen_content=NULL,cleanup_requested=1,
  state=CASE WHEN state IN('claimed','unknown') THEN 'unknown' WHEN state='armed' THEN 'cancelled' ELSE state END,updated_at=${DB_NOW}
  WHERE actor=?1`).bind(who)],
  (env, who) => ({ statements: [env.DB.prepare("SELECT CASE WHEN instr(event_id,char(0))>0 THEN json_extract('privacy_copy_unconfirmed','$') ELSE event_id END AS event_id,event_revision,CASE WHEN instr(state,char(0))>0 THEN json_extract('privacy_copy_unconfirmed','$') ELSE state END AS state,starts_at,created_at,updated_at,last_attempt_at,cleanup_requested,retain_until FROM community_event_reminders WHERE actor=?1 ORDER BY event_id").bind(who)],
    shape: ([rows]) => ({ reminders: (rows!.results as Record<string,unknown>[]).map(projectOwnReminderCopy) }) }));
registerServingPrivacyFamilies('event_reminders',[
  {table:'community_event_reminders',columns:'event_id,event_revision,starts_at,actor,consent_version,consent_account_incarnation,guild_id,channel_id,host,op_id,claim_nonce,state,message_id,frozen_content,cleanup_requested,created_at,updated_at,last_attempt_at,retain_until,mention_ids'},
  {table:'community_events',columns:'id,op_id,op_hash,title,details,starts_at,duration_min,ends_at,capacity,role_targets,status,created_by,revision,signup_generation,attendance_generation,nonce,attendance_nonce,publication_closed,reminder_closed,created_at,updated_at,retain_until'},
]);
