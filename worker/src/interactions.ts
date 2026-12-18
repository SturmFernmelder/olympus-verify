/** Slash commands and message components. Discord calls POST /interactions (HTTP interactions, no gateway). */
import { membershipSettlementEnabled } from './membership-role-transition';
import { errorRef } from './log';
import { globalServingMode } from './privacy-global-serving-origin';
import { callBudget, revokeForBan } from './roles';
import {captureBetaRoleDispatch,betaRoleDispatchHeld,betaSourceEpochState,type BetaRoleDispatch} from './beta-reset-policy';
import type { Env } from "./env";
import { approvalSteps358 } from "./raid-approval358";
import { readPrivacySubject, privacyBoundSubjectEnv,privacyActorAlreadyBound,pendingPrivacyCapture } from './privacy-serving-authority';
import { audit, getCharacter, getMember, likeArg, linksNotBefore, now, openPendingFor, openTicketFor, type PendingRow } from "./db";
import { banApproverRoles, officerRankNames, officerRoles, staffChannel } from "./env";
import { codeFor, dayBucket, normalizeCharacter, randomNonce, ticketFor } from "./codes";
import { autocomplete, banMember, DiscordError, editMessage, explainDiscordError, fitContent, focusedOption, hasAnyRole, type Interaction, EPHEMERAL, json, logLine, modalField, option, postMessage, removeRole, reply, rest, subcommand, updateMessage, userOf } from "./discord";
import { SNAPSHOT_WRITE_GRACE_S, syncFromLatest } from "./roster";
import { explainRefusal } from "./ingest";
import { guildSeats, seatsStaffLine, seatsText } from "./guild-seats";
import { approvePending, denyPending } from "./review";
import { GUIDE_ANOTHER, GUIDE_FIELD, GUIDE_MODAL, GUIDE_STATUS, GUIDE_VERIFY, guideMessage, usesLegacyInviteQueue, verifyModal, visitorChat } from "./guide";
import { activeRulesetSnapshot } from "./ruleset-profile";
import { FLAGSHIP_GUILD_NAME } from "./guild-affiliation229";
import { unverifiedReport } from "./unverified";
import { restoreMemberRole, restoreNote } from "./restore";
import { relayStatus, ticketsReady, whisperInstructions } from "./relays";
import { accountInfo, accountText, ownerOfCharacter } from "./lookup";
import { BNET_TTL_S, bnetFresh, everLinked } from "./bnet-retention";
import { bnetLoginOn } from "./bnet-switch";
import { openRenameHold, reapplyText } from "./rename-review";
import { captureLaneConfig, FRESH_AUDIT, laneClock, LEGACY_BAN_ALLOWANCE, type LaneCapture } from "./full-release-roles";
import { appendLinkBlock } from "./link"; // .186: the Olympus Link code, last in the two code replies; off, the very same string
import { isNicknameInteraction233,handleNicknameInteraction233 } from './member-nickname233';
import { isForeverNickname392 } from './forever-discord';
import { handleForeverNickname392 } from './forever-nickname392';
import type {RoleRequestReceipt280} from './role-reconcile242';
async function requestRoleReconciliation242(...args:Parameters<typeof import('./role-reconcile242').requestRoleReconciliation242>){if(currentNativeVerification242(args[0]))return (await import('./role-reconcile242')).requestRoleReconciliation242(...args);}
async function kickRoleWork242(...args:Parameters<typeof import('./role-reconcile242').kickRoleWork242>){if(currentNativeVerification242(args[0]))return (await import('./role-reconcile242')).kickRoleWork242(...args);}
import {captureLaunchVerification} from './launch-verification227';
import {captureCanonicalRankConfig233} from './canonical-ranks233';
import {captureNativeRankConfig232,historicalNativeRankPolicy232} from './native-rank-reconciliation232';
import {recognizedMembershipAnchor232} from './roster-verification275';
import {NEUTRAL_IDENTITY_PURPOSE280} from './consumed-identity280';
function currentNativeVerification242(env:Env):boolean{const capture=captureLaunchVerification(env);return capture.mode==='members-only'&&capture.scope!==null&&capture.current();}
/** A member-facing hint only. Reuse the writer's anchor classifier to name an
 * unresolved character before a more recently verified alt. No capability or
 * mutation follows from this read; the fresh whisper still proves control. */
async function linkedProofRefreshTarget285(env:Env,subject:string):Promise<{name:string}|null>{
 const canonical=captureCanonicalRankConfig233(env),native=captureNativeRankConfig232(env);
 const policy=canonical.mode==='enabled'?JSON.stringify(historicalNativeRankPolicy232()):native.raw??'null';
 return env.DB.prepare(`SELECT c.name FROM characters c LEFT JOIN privacy_subjects p ON p.subject_id=c.discord_id
 WHERE c.discord_id=?1 AND c.status IN('member','verified','queued') AND (c.status='member' OR c.verified_at IS NOT NULL AND c.guid IS NOT NULL)
 ORDER BY CASE WHEN c.verified_at IS NULL OR c.verified_at<c.bound_at OR NOT EXISTS(SELECT 1 FROM role_settlements a
 WHERE (${recognizedMembershipAnchor232('?2','?3','?4')}) AND (c.source IN('whisper','mail') OR a.purpose='${NEUTRAL_IDENTITY_PURPOSE280}')) THEN 0 ELSE 1 END,
 c.verified_at,c.name_key LIMIT 1`).bind(subject,policy,canonical.mode==='enabled'?canonical.raw:'null',linksNotBefore(env)).first<{name:string}>();
}
/** Informational previous-result hint only: no identity, role or re-link authority. */
async function originalIdentityHint280(env:Env,subject:string):Promise<boolean>{
 if(!/^[1-9][0-9]{16,19}$/.test(subject))return false;
 const row=await env.DB.prepare(`SELECT a.action,a.ts,a.details,p.generation,p.state FROM audit a
  LEFT JOIN privacy_subjects p ON p.subject_id=a.subject WHERE a.actor='system' AND a.subject=?1
  AND a.action IN('role.request242_finished','role.native232_attempt') ORDER BY a.id DESC LIMIT 1`)
  .bind(subject).first<{action:string;ts:number;details:string|null;generation:string|null;state:string|null}>();
 if(!row||row.action!=='role.request242_finished'||row.state!==null&&row.state!=='active'||!Number.isSafeInteger(row.ts)||row.ts<1||row.ts>now()||typeof row.details!=='string'||row.details.length>4096)return false;
 let value:unknown;try{value=JSON.parse(row.details);}catch{return false;}
 if(!value||typeof value!=='object'||Array.isArray(value))return false;const v=value as Record<string,unknown>;
 return v.schema==='role-request280-v1'&&Object.hasOwn(v,'generation')&&v.generation===row.generation&&Number.isSafeInteger(v.requestId)&&Number(v.requestId)>0
  &&v.state==='held'&&v.reason==='native232_original_identity_or_source_held';
}
const ORIGINAL_IDENTITY_HINT280='Your last check could not confirm the earlier proof that this character is yours, or could not confirm the current guild roster. Ask an officer to refresh the guild data. If access is still held, press **Refresh character proof** in Discord and send the new code from **the same character**. Different live character after beta? Choose **Verify another character**; your beta history stays. Missing character proofs are not filled in automatically.';
const REFRESH_PROOF285='guide:refresh-proof';
// All Discord entry points that can issue a private ticket or a named character code.
// A duplicate interaction must keep its claim without disclosing the original response.
export function isVerificationCodeRequest(i: Interaction): boolean {
  if (i.type === 2) return i.data?.name === 'verify';
  const id = i.data?.custom_id;
  if (i.type === 5) return id === GUIDE_MODAL;
  return i.type === 3 && (id === GUIDE_VERIFY || id === GUIDE_ANOTHER || id === REFRESH_PROOF285);
}
const originalIdentityReply285=(content:string,offer:boolean,steps='')=>reply(content,{
  ...(offer?{components:[{type:1,components:[{type:2,style:1,custom_id:REFRESH_PROOF285,label:'Refresh character proof'}]}]}:{}),
  ...(steps?{embeds:[{title:'My next steps',description:steps}]}:{})
});
const ORIGINAL_IDENTITY_TOOLS_HELD280='This link needs a new request code to prove the character is still yours, but the officers\' addon and Watcher have not yet confirmed support for request codes. Ask an officer to update and sync them, then press **Refresh character proof** in Discord and send the code from this same character. Your link is kept; no new code or role was given.';

/** Revision 4: registers deferred work past the reply (index.ts deferOriginalServing). Absent in tests and direct callers. */
type Defer = (label: string, work: () => Promise<unknown>) => void;
export type VerificationIssueOutcome280=Readonly<{reconciliation?:RoleRequestReceipt280;refusal?:Readonly<{kind:'active_named_cap';retryAfterSeconds:number}>}>;
// Per-original-response bookkeeping only. No browser field or mutable global
// Boolean can claim that another request created durable reconciliation work.
const issueOutcomes280=new WeakMap<Response,VerificationIssueOutcome280>();
const issueReply280=(response:Response,outcome:VerificationIssueOutcome280)=>{issueOutcomes280.set(response,Object.freeze(outcome));return response;};
export function verificationIssueOutcome280(response:Response):VerificationIssueOutcome280|null{return issueOutcomes280.get(response)??null;}
function wakeIssued280(env:Env,response:Response,defer?:Defer){if(verificationIssueOutcome280(response)?.reconciliation?.kind==='created')defer?.('interaction_roles242',()=>kickRoleWork242(env,'requests'));}
export function roleRequestText280(receipt:RoleRequestReceipt280):string{
 switch(receipt.kind){
  case 'created':return 'One guarded check of your existing links has been queued. It can finish on hold if the trusted roster or current access cannot be confirmed; use **My status** or **/verify-status** for the result.';
  case 'already_pending':return 'A check of your existing links is already waiting. No duplicate check was created. A fresh officer sync or the scheduled recovery can service it; use **My status** or **/verify-status** for the result.';
  case 'held':return 'The check is on hold. No new check was queued. Use **My status** or **/verify-status** to review your current access.';
  case 'unknown':return 'The request outcome could not be confirmed. No extra wake was sent. Check **My status** or **/verify-status** before submitting again; an existing queued check may still be waiting.';
 }
}
/** Revision 4 (A6): the fresh-role wording, only with a configured capture whose lane is open now (from epochStart); before
 * that, and in every unconfigured call, the .160 text. Grants for the verify and guide texts, removals for unbind. */
const freshGrantText = (lane?: LaneCapture) => !!lane && laneClock(lane, now()).grants;
const freshRemovalText = (lane?: LaneCapture) => !!lane && laneClock(lane, now()).fresh;

/** The pinned guide is one of the bot's own messages, so no human account can edit it from the Discord UI — only
 *  the author can, and the author is the bot. Reposting leaves the stale pinned copy behind, so this finds the
 *  pinned guide and PATCHes it in place: same message, same pin, same position, new text. */
async function refreshPinnedGuide(env: Env, channel: string, lane?: LaneCapture): Promise<{ edited: string } | { error: string }> {
  const me = await rest<{ id: string }>(env, "GET", "/users/@me");
  // Discord deprecated GET /channels/{id}/pins in favour of the paginated /messages/pins, which returns
  // {items:[{message}]} rather than a bare array. Try the current shape, fall back to the old one.
  let pins: Array<{ id: string; author?: { id: string }; embeds?: unknown[] }> = [];
  try {
    const paged = await rest<{ items?: Array<{ message: { id: string; author?: { id: string }; embeds?: unknown[] } }> }>(
      env, "GET", `/channels/${channel}/messages/pins`);
    pins = (paged.items ?? []).map((p) => p.message);
  } catch {
    pins = await rest<Array<{ id: string; author?: { id: string }; embeds?: unknown[] }>>(env, "GET", `/channels/${channel}/pins`);
  }
  const mine = pins.filter((m) => m.author?.id === me.id && (m.embeds?.length ?? 0) > 0);
  if (mine.length === 0) return { error: "no pinned message from this bot in that channel" };
  if (mine.length > 1) return { error: `${mine.length} pinned bot messages in that channel — unpin the old ones so there is only one guide to edit` };
  const snapshot = await activeRulesetSnapshot(env); // item 7: a held identity edits nothing
  if (!snapshot.profile) return { error: `the game identity is held (${snapshot.held}); no guide was edited` };
  await editMessage(env, channel, mine[0].id, guideMessage(env, snapshot.profile, freshGrantText(lane), await usesLegacyInviteQueue(env)));
  return { edited: mine[0].id };
}

const PENDING_TTL = 24 * 3600; // one code per character per day, plus the boundary tolerance in codes.ts
// A request code is accepted on its issue day and the next (codes.ts), so a nonce is not handed out again for 48 hours.
const NONCE_REUSE_AFTER = 48 * 3600;
/** Source-authored SQL data, never account admission or proof authority. The
 * authenticated caller's original Native subject/generation fence still owns
 * execution. Keeping this statement shared permits a stale-read race test. */
export const TICKET_REQUEST280_INSERT_SQL=`INSERT INTO pending (discord_id, name_key, name, created_at, expires_at, nonce)
 SELECT ?1, '', '', ?2, ?3, ?4
 WHERE NOT EXISTS (SELECT 1 FROM pending WHERE nonce=?4 AND created_at>?5)
 AND NOT EXISTS (SELECT 1 FROM pending WHERE discord_id=?1 AND nonce IS NOT NULL AND consumed_at IS NULL AND expires_at>CAST(strftime('%s','now') AS INTEGER))`;
// Forever uses two-part names; allow one space and apostrophes, and accented letters (EU realms) via Unicode classes.
const NAME_RE = /^\p{L}[\p{L}' ]{1,30}$/u;
const NATIVE_NAME_RE242 = /^\p{L}[\p{L}' ]{1,31}$/u;
export function normalizeVerificationName242(env:Env,input:string):string|null{
 if(typeof input!=='string')return null;
 const capture=captureLaunchVerification(env);
 if(capture.mode==='legacy'&&capture.current()){const raw=input.trim();return NAME_RE.test(raw)?raw:null;}
 if(capture.mode!=='members-only'||!capture.scope||!capture.current()||/[\u0000-\u001f\u007f]/.test(input))return null;
 const raw=input.trim().replace(/\s+/g,' '),forever=/forever|camwow/i.test(capture.scope.realm);
 return NATIVE_NAME_RE242.test(raw)&&(!forever||raw.split(' ').length>=2)?raw:null;
}
const BAN_REASON_MAX = 400; // .210: the reason appears in the reply and the staff card, both inside Discord's 2,000 characters
export const USER_MENU_LOOKUP = "Olympus linked characters"; // user context-menu command (right-click a member → Apps)

export async function handleInteraction(env: Env, i: Interaction, defer?: Defer,originalDispatch?:BetaRoleDispatch): Promise<Response> {
  const roleDispatch=originalDispatch??captureBetaRoleDispatch(env);
  const lane = captureLaneConfig(env); // Revision 4 (A1): before any await; passed on, never re-read
  if (i.type === 1) return json({ type: 1 }); // PING
  if (isForeverNickname392(i)) return handleForeverNickname392(env,i,defer);
  // .58: every admitted interaction names the configured guild; one without a guild_id (a DM, a user-installed context)
  // used to pass this guard and could open a code request (Codex's probe, 1 Oct 01:35 UTC).
  if (i.guild_id !== env.GUILD_ID) return reply("This bot only serves Olympus.");
  const actor=userOf(i)?.id;
  if(actor&&/^\d{17,20}$/.test(actor)&&!privacyActorAlreadyBound(env,actor))env=privacyBoundSubjectEnv(env,actor,await readPrivacySubject(env,actor));
  if(isNicknameInteraction233(i))return handleNicknameInteraction233(env,i,defer);

  if (i.type === 2) {
    if (i.data?.type === 2) return cmdUserMenu(env, i);
    switch (i.data?.name) {
      case "verify": {
        // With a character: a code bound to that name (the original path). Without one: a request code, and the
        // character is whichever one whispers it (27 Sep). The option is optional once scripts/register.mjs has run.
        const character = (option<string>(i, "character") ?? "").trim();
        const response=await (character ? issueCode(env,i,character,lane,roleDispatch) : issueTicket(env,i,lane));
        wakeIssued280(env,response,defer);return response;
      }
      case "verify-status":
      case "olympus-status":
        return cmdStatus(env, i,roleDispatch);
      case "olympus-privacy":
      case "olympus-unlink": {
        const host = env.SITE_HOST;
        if (!host || !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(host)) return reply("The account-controls website is not configured. Ask High Council for the current privacy page.");
        const base = `https://${host}`;
        return reply(i.data.name === "olympus-privacy"
          ? `Open the [privacy account connection](${base}/privacy/access) to authenticate with Discord and see your export and erasure options. [Privacy policy](${base}/legal/privacy). This command copies or erases nothing.`
          : `Open the [privacy account connection](${base}/privacy/access) to review account-removal options. For a linked game character, ask authorized High Council to use the guarded unbind workflow. Remove an optional Discord connection in Discord Settings → Connections. This command unlinks or erases nothing.`);
      }
      case "olympus-admin":
        return cmdAdmin(env, i, lane, defer,roleDispatch);
    }
    return reply("Unknown command.");
  }
  if (i.type === 4) return handleAutocomplete(env, i);
  if (i.type === 3) return handleComponent(env,i,lane,roleDispatch,defer);
  if (i.type === 5) {
    // modal submit — the "Verify a character" button in the pinned guide
    if (i.data?.custom_id === GUIDE_MODAL) {const response=await issueCode(env,i,modalField(i,GUIDE_FIELD)??'',lane,roleDispatch);wakeIssued280(env,response,defer);return response;}
    return reply("Unknown form.");
  }
  return reply("Unsupported interaction.");
}

// ---------- /verify <character>: a code bound to that character (the guide's button issues request codes below) ----------
async function issueCode(env: Env, i: Interaction, input: string, lane?: LaneCapture,roleDispatch:BetaRoleDispatch=captureBetaRoleDispatch(env)): Promise<Response> {
 return requestCharacterCode242(env,userOf(i),input,lane,roleDispatch,i.member?.roles);
}

/** Shared authenticated Discord/web service. The caller supplies a real authenticated account, never a fabricated interaction. */
export async function requestCharacterCode242(env:Env,user:{id:string;username?:string;global_name?:string|null},input:string,lane?:LaneCapture,roleDispatch:BetaRoleDispatch=captureBetaRoleDispatch(env),roles?:string[]):Promise<Response>{
  const raw=normalizeVerificationName242(env,input);
  if(!raw)return reply(currentNativeVerification242(env)?"Enter your full in-game name as **First Last**, with a space between the two names.":"Give the character name exactly as it appears in game (letters only; two-part names with one space).");

  // Battle.net is not required. The bnet login only ever requested scope=openid, so it proved "this Discord
  // account holds BattleTag X" and nothing about who controls the character — the in-game whisper is the actual
  // proof of control. getMember is null for a first-time applicant, so `banned` is read optionally here.
  const member = await getMember(env, user.id);
  if (member?.banned) return reply("This account cannot verify. Contact High Council if you think that is a mistake.");

  const nameKey = normalizeCharacter(raw);
  const existing = await getCharacter(env, nameKey);
  if (existing && existing.discord_id !== user.id && existing.status !== "unbound") {
    await audit(env, user.id, "verify.refused_bound", raw, { boundTo: existing.discord_id });
    return reply(
      `**${raw}** is already linked to another Discord account. If that character is yours, ask an Olympus officer — the bot never re-links a name on its own.`,
    );
  }
  if (currentNativeVerification242(env) && existing && existing.discord_id === user.id && ['member','verified','queued'].includes(existing.status) && existing.verified_at) {
    // Ownership is already recorded; the latest roster can update rank immediately.
    // The queue carries no identity authority: the original Native issuer rechecks it.
    const originalHeld=await originalIdentityHint280(env,user.id);
    if(originalHeld&&!await ticketsReady(env))return reply(ORIGINAL_IDENTITY_TOOLS_HELD280);
    const reconciliation=await requestRoleReconciliation242(env,user.id,'existing_verified_request')??Object.freeze({kind:'held' as const});
    return issueReply280(originalIdentityReply285(`**${existing.name}** is already linked to your account. ${roleRequestText280(reconciliation)} ${originalHeld?ORIGINAL_IDENTITY_HINT280:'No new code or whisper is needed to request this check. The in-game Watcher list is a dated snapshot and can lag behind.'}`,originalHeld),{reconciliation});
  }
  if (captureLaunchVerification(env).mode==='legacy' && existing && existing.discord_id === user.id && existing.status === "member") {
    const note = restoreNote(await restoreMemberRole(env, user.id, roles, "verify",roleDispatch));
    if (freshGrantText(lane)) return reply(`**${existing.name}** is already linked to your account. For the guild roles, press **Get my code** in the guide and whisper the code from your highest-ranked character in the guild.${note ? `\n${note}` : ""}`);
    return reply(`**${existing.name}** is already verified and in the guild.${note ? `\n${note}` : ""}`);
  }

  // One open request per character name at a time (first come, first served, 24 h).
  let open = await openPendingFor(env, nameKey);
  if (open && open.discord_id !== user.id) return reply(await heldElsewhere(env, raw));
  // SEN-01: one timestamp opens the request and dates its code, so the reply cannot show the next day's code.
  let opened = open?.created_at ?? now();
  let expiresAt = open?.expires_at ?? opened + PENDING_TTL;
  if (!open) {
    // SEN-01 follow-up (30 Oct 2026): the check and the insert are one statement (D1 runs statements one at a time), so two
    // accounts cannot both open the name. A name takes one character-code request a UTC day: once one from this day has
    // ended, nobody opens another before 00:00 UTC, its own account included (it was shown this same code, so a whisper of
    // it would claim the new one), except an account whose live link to the character was verified since (it proved it is
    // the one whispering; an unbound or denied link proves nothing). Nor does an account take a name back the day an
    // officer closed its live request: a release always, an unbind unless it was that account's link.
    const ins = await env.DB.prepare(
      `INSERT INTO pending (discord_id, name_key, name, created_at, expires_at)
       SELECT ?1, ?2, ?3, ?4, ?5
        WHERE NOT EXISTS (SELECT 1 FROM pending WHERE name_key = ?2 AND consumed_at IS NULL AND expires_at > ?4)
          AND (SELECT COUNT(*) FROM (SELECT 1 FROM pending WHERE discord_id=?1 AND nonce IS NULL AND consumed_at IS NULL AND expires_at>CAST(strftime('%s','now') AS INTEGER) LIMIT 3))<3
          AND NOT EXISTS (SELECT 1 FROM pending p WHERE p.name_key = ?2 AND p.nonce IS NULL
                           AND ((p.created_at >= ?6
                                 AND NOT EXISTS (SELECT 1 FROM characters c WHERE c.name_key = ?2 AND c.discord_id = ?1
                                                   AND c.status IN ('verified', 'queued', 'member') AND c.verified_at >= p.created_at))
                             OR (p.discord_id = ?1 AND p.consumed_at >= ?6 AND p.expires_at > p.consumed_at
                                 AND (p.consumed_source = 'release'
                                   OR (p.consumed_source = 'unbind' AND NOT EXISTS (SELECT 1 FROM characters c WHERE c.name_key = ?2 AND c.discord_id = ?1))))))`,
    )
      .bind(user.id, nameKey, raw, opened, expiresAt, opened - (opened % 86_400))
      .run();
    if(ins.success!==true||!ins.meta||!Number.isSafeInteger(ins.meta.changes)||ins.meta.changes<0||ins.meta.changes>1)throw Error('verification280_request_outcome_unknown');
    if (ins.meta.changes) await audit(env, user.id, "verify.requested", raw);
    else {
      // Another press got there first, or the name is closed for today: whoever holds it now decides the answer.
      open = await openPendingFor(env, nameKey);
      if (!open) {
        const active=await env.DB.prepare("SELECT expires_at FROM pending WHERE discord_id=?1 AND nonce IS NULL AND consumed_at IS NULL AND expires_at>CAST(strftime('%s','now') AS INTEGER) ORDER BY expires_at LIMIT 3").bind(user.id).all<{expires_at:number}>();
        if(active.results.length===3){const retryAfterSeconds=Math.max(1,Math.ceil(active.results[0]!.expires_at-now()));return issueReply280(reply('You already have at least **3 active character requests**. Finish an existing request or wait for one to expire before opening another name. You can still use the name-free request-code option in **Verify another character**.'),{refusal:Object.freeze({kind:'active_named_cap',retryAfterSeconds})});}
        return reply(await takenToday(env, raw, opened));
      }
      if (open.discord_id !== user.id) return reply(await heldElsewhere(env, raw));
      opened = open.created_at;
      expiresAt = open.expires_at;
    }
  }
  // SEN-01: the code of the day this request opened (ingest.ts accepts only that day's and the next), not today's.
  const code = await codeFor(env.VERIFY_SECRET, raw, dayBucket(new Date(opened * 1000)));
  return reply(await appendLinkBlock(env, user,
    [
      `Your code for **${raw}**: \`${code}\`  (valid until <t:${expiresAt}:f>)`,
      ``,
      ...whisperInstructions(env, code, expiresAt!, await relayStatus(env), raw),
      env.ROLE_GUILD_MEMBER
        ? `Use **My status** to check your verification progress. Follow the current instructions, or ask High Council if access is on hold.`
        : `Your guild invite is queued as soon as the code is confirmed${env.ADMISSION_MODE === "review" ? " and High Council approves" : ""} \u2014 already in the guild? Then your Discord account is linked to the character on the spot.`,
      `Your guild must have an approved server-recorded Olympus identity. A typed guild name or a roster name alone never links an account.`,
    ].join("\n")),
  );
}

/**
 * SEN-01 (30 Oct 2026): the answer while another account's open request holds the name. No expiry time and no "whisper the
 * code": a character code names only the character and the day, so whispering it would link the character to that other
 * account. A request code names the account, but Get my code hands one out only while ticketsReady; otherwise it asks for
 * this name again.
 */
async function heldElsewhere(env: Env, raw: string): Promise<string> {
  const route = (await ticketsReady(env))
    ? "press **Get my code** in the guide and whisper the request code it gives you from the character, or ask High Council"
    : "ask High Council, or try again later: a request lasts at most 24 hours";
  return `A verification for **${raw}** is already in progress from another account. If the character is yours, ${route}.`;
}

/** SEN-01 follow-up: the answer while a request that ended today keeps the name closed to /verify until 00:00 UTC. */
async function takenToday(env: Env, raw: string, t: number): Promise<string> {
  const route = (await ticketsReady(env))
    ? "press **Get my code** in the guide now and whisper the request code it gives you from the character"
    : "run `/verify` again then";
  return `**${raw}** cannot get a new \`/verify\` request until 00:00 UTC (<t:${t - (t % 86_400) + 86_400}:R>), because an earlier request for it ended today. If the character is yours, ${route}.`;
}

/**
 * The guide's Verify button, and /verify with no character: a request code (a "ticket", see codes.ts). Nothing to type
 * in Discord, and no name to get wrong: the character linked is whichever one whispers the code, which the game server
 * vouches for. Pressing it again while the code is unused shows the same code rather than minting another.
 *
 * Deliberately not reserving anything: the old name-first flow let anyone hold a name they did not own for 24 hours
 * ("already in progress from another account"). A ticket holds nothing until a character whispers it. The cost is
 * that a leaked code could be whispered from the wrong character; the link then shows that character to its owner
 * in /verify-status, and an officer unbinds it.
 */
async function issueTicket(env: Env, i: Interaction, lane?: LaneCapture,newCharacter=false,refreshProof=false): Promise<Response> {
  const user = userOf(i);
  const member = await getMember(env, user.id);
  if (member?.banned) return reply("This account cannot verify. Contact High Council if you think that is a mistake.");
  const native=currentNativeVerification242(env);
  const linked=native&&(!newCharacter||refreshProof)?await linkedProofRefreshTarget285(env,user.id):null;
  if(refreshProof&&!linked)return reply('No existing linked character is available to refresh. Press **Get my code** in the pinned guide to verify a character.');
  if(native&&!newCharacter){
    if(linked){const originalHeld=await originalIdentityHint280(env,user.id);if(originalHeld&&!await ticketsReady(env))return reply(ORIGINAL_IDENTITY_TOOLS_HELD280);const reconciliation=await requestRoleReconciliation242(env,user.id,'existing_verified_button')??Object.freeze({kind:'held' as const});return issueReply280(originalIdentityReply285(`**${linked.name}** is already linked. ${roleRequestText280(reconciliation)} ${originalHeld?ORIGINAL_IDENTITY_HINT280:'No new whisper is needed to request this check. The in-game Watcher list is a dated snapshot and can lag behind. To link a different character, press **Verify another character**.'}`,originalHeld),{reconciliation});}
  }

  // Until an officer's addon and watcher that understand request codes have checked in (relays.ts), a request code
  // would be refused in game ("not valid") and dropped by the watcher, so the button asks for the character instead,
  // exactly as it did before 27 Sep. This is what makes the rollout order not matter.
  if (!(await ticketsReady(env))) return refreshProof?reply(ORIGINAL_IDENTITY_TOOLS_HELD280):json(verifyModal(env));

  let row: PendingRow | null = await openTicketFor(env, user.id);
  for (let tries = 0; tries < 20 && !row; tries++) {
    const nonce = randomNonce();
    const t = now();
    // A nonce is handed out again only after every earlier code made from it has stopped passing anywhere (the issue
    // day and the next, so at most 48 hours; postVerify also insists on the exact code a request showed). The check
    // and the insert are one statement, so two presses racing for the same nonce cannot both get it: D1 runs
    // statements one at a time.
    const ins = await env.DB.prepare(TICKET_REQUEST280_INSERT_SQL)
      .bind(user.id, t, t + PENDING_TTL, nonce, t - NONCE_REUSE_AFTER)
      .run();
    if(ins.success!==true||!ins.meta||!Number.isSafeInteger(ins.meta.changes)||ins.meta.changes<0||ins.meta.changes>1)throw Error('verification280_ticket_outcome_unknown');
    if (!ins.meta.changes) {row=await openTicketFor(env,user.id);if(row)break;continue;}
    row = { id: Number(ins.meta.last_row_id), discord_id: user.id, name_key: "", name: "", created_at: t, expires_at: t + PENDING_TTL, consumed_at: null, nonce };
    await audit(env, user.id, "verify.ticket_issued", undefined, { expiresAt: row.expires_at });
  }
  if (!row) return reply("Could not issue a code just now \u2014 please try again in a minute.");
  // The mac is over the issue day; the addon accepts that day and the next, which covers the whole 24-hour lifetime.
  const code = await ticketFor(env.VERIFY_SECRET, row.nonce!, dayBucket(new Date(row.created_at * 1000)));
  return reply(await appendLinkBlock(env, user,
    [
      `Your code: \`${code}\`  (valid until <t:${row.expires_at}:f>)`,
      ``,
      ...whisperInstructions(env, code, row.expires_at, await relayStatus(env, { tickets: true }),refreshProof?linked!.name:undefined),
      refreshProof?`To refresh your existing proof, send this code from **${linked!.name}**, the same character already linked to your account. Requesting a code retains your existing links and grants no role.`:`The character that sends it is the one linked to your Discord account. Another character later? Press the button again once this one is confirmed.`,
      env.ROLE_GUILD_MEMBER
        ? `Use **My status** to check your verification progress. Follow the current instructions, or ask High Council if access is on hold.`
        : `Your guild invite is queued as soon as the code is confirmed${env.ADMISSION_MODE === "review" ? " and High Council approves" : ""}.`,
      `Your guild must have an approved server-recorded Olympus identity. A typed guild name or a roster name alone never links an account.`,
    ].join("\n")),
  );
}

// ---------- /verify-status ----------
async function cmdStatus(env: Env, i: Interaction,roleDispatch:BetaRoleDispatch=captureBetaRoleDispatch(env)): Promise<Response> {
  const user = userOf(i);
  const member = await getMember(env, user.id);
  const chars = await env.DB.prepare("SELECT name, status, verified_at, member_since, bound_at FROM characters WHERE discord_id = ?1 ORDER BY bound_at")
    .bind(user.id)
    .all<{ name: string; status: string; verified_at: number | null; member_since: number | null; bound_at: number }>();
  const pend = await env.DB.prepare("SELECT name, expires_at FROM pending WHERE discord_id = ?1 AND consumed_at IS NULL AND expires_at > ?2")
    .bind(user.id, now())
    .all<{ name: string; expires_at: number }>();
  // .115 (item B): whether Olympus I has room, and this account's own places in line, in one guarded batch (guild-seats.ts;
  // never throws: a failure is "unknown" and the reply simply has no full-guild paragraph).
  const { seats, places } = await guildSeats(env, now(), user.id);
  // Battle.net is optional now, so its absence is not worth a line; showing it when present keeps the older
  // links meaningful for anyone who already did it.
  const lines: string[] = [];
  // /verify-status and the guide's "My status" button are where people look when their access has gone missing.
  const restored = restoreNote(await restoreMemberRole(env, user.id, i.member?.roles, "status",roleDispatch));
  if (restored) lines.push(restored);
  const originalHeld=currentNativeVerification242(env)&&await originalIdentityHint280(env,user.id);
  if(originalHeld)lines.push(ORIGINAL_IDENTITY_HINT280);
  // .114: a rename Blizzard required (rename-review.ts): the account applies again, and this is where the member reads why
  const hold = await openRenameHold(env, user.id);
  if (hold) lines.push(reapplyText(hold));
  // .115 (item B): the full-guild paragraph, early so it survives the 1890 cut, and only for an account that is waiting
  // on an invite (a character queued or verified, or an open code). Ephemeral like every reply here; no notice, no DM.
  const waitingHere = chars.results.some((c) => c.status === "queued" || c.status === "verified") || pend.results.length > 0;
  if (seats.full && waitingHere) lines.push(seatsText(env, seats));
  // .48: a link is shown only while it is fresh (29 days from the last Battle.net login); the cron purges it after that.
  // .114: and only while Battle.net sign-in is switched on (bnet-switch.ts): while it is off the bot says nothing about
  // keeping a link (Viktor, 2 Oct 2026: no Battle.net retention text until there is a Battle.net login worth having).
  const bnetOn = await bnetLoginOn(env);
  if (bnetOn && member?.battletag && bnetFresh(member.linked_at)) {
    lines.push(`Battle.net: linked (${member.battletag}) \u2014 optional; kept until <t:${(member.linked_at ?? 0) + BNET_TTL_S}:d> unless you link again`);
  }
  // .50: builds before this one also copied the BattleTag into Discord's own record of the connection, where no purge
  // of ours reaches it. Everyone who ever linked is told how it goes away; nobody else needs the line. .114: while the
  // switch is off, linking again is no remedy, so the line names the one that is left.
  if (await everLinked(env, user.id)) {
    lines.push(bnetOn
      ? "Discord's own record of this connection may still carry your BattleTag from an earlier link; linking again replaces it, and removing the connection in Discord's settings (Connections) clears it."
      : "Discord's own record of your earlier Battle.net link for this bot may still carry your BattleTag; removing the connection in Discord's settings (Connections) clears it.");
  }
  // While the guild is at its cap an invite simply cannot go out, and saying "queued" forever reads as broken.
  // Telling someone they are twelfth in line is the difference between waiting and being ignored.
  // The same argument covers every other refusal, and harder: a full guild clears on its own, but someone still in
  // another guild waits forever, and this is the only place they can find out why. The addon whispers them as it
  // happens, which reaches whoever is online at that moment; DMs are barred while the app is flagged. A slash
  // command reaches everyone, so the reason is read off the queue row rather than guessed at from the status.
  const full = seats.full; // .115: the latest-snapshot seat state (guild-seats.ts), not only the last refusal
  const qrows = await env.DB.prepare(
    "SELECT name_key, status AS qstatus, last_reason, attempts FROM invite_queue " +
      "WHERE discord_id = ?1 AND status IN ('queued','written','invited','expired','declined') ORDER BY id DESC",
  )
    .bind(user.id)
    .all<{ name_key: string; qstatus: string; last_reason: string | null; attempts: number | null }>();
  const latest = new Map<string, { qstatus: string; last_reason: string | null; attempts: number | null }>();
  for (const r of qrows.results) if (!latest.has(r.name_key)) latest.set(r.name_key, r); // id DESC: first seen is newest
  // Somebody with four characters stuck behind the same guild does not need the same paragraph four times, and the
  // reply has a 2000-character ceiling that the roster command already found the hard way.
  const explained = new Set<string>();
  const why = (code: string | null): string => {
    const c = code || "other";
    if (explained.has(c)) return "same reason as above";
    explained.add(c);
    return explainRefusal(c);
  };
  for (const c of chars.results) {
    const q = latest.get(normalizeCharacter(c.name));
    let extra = "";
    if (q?.qstatus === "expired") {
      extra =
        ` \u2014 **we stopped retrying** after ${q.attempts ?? 0} refused invites: ${why(q.last_reason)}. ` +
        `Run \`/verify ${c.name}\` once that is sorted and you go straight back in the queue`;
    } else if (q && q.last_reason && q.last_reason !== "guild_full" && q.last_reason !== "other") {
      extra = ` \u2014 ${why(q.last_reason)}`;
    } else if ((full || (q?.last_reason === "guild_full" && seats.state !== "open")) && (c.status === "queued" || c.status === "verified")) {
      // .115: the place comes from this account's own rows (guild-seats.ts), never from another account's row that
      // happens to carry the same name. A refusal for space on the queue row says "full" only while the seat state does
      // not say open (review of 3 Oct 2026): a later trusted roster with free seats outranks an old refusal.
      const pos = places.find((p) => p.nameKey === normalizeCharacter(c.name))?.position ?? 0;
      extra = pos > 0
        ? ` \u2014 the guild is currently **full**; you are **#${pos}** in line for a seat`
        : " \u2014 the guild is currently **full**, so the invite waits for a seat";
    } else if (q?.last_reason === "guild_full" && (c.status === "queued" || c.status === "verified")) {
      extra = " \u2014 the last invite was refused for lack of space; seats have opened since, so the next invite goes out in queue order";
    }
    // Record birth is historical metadata, never a claim about today's proof,
    // owner or access. A fresh proof may retain these original pre-launch clocks.
    const prelaunch=currentNativeVerification242(env)&&Number.isSafeInteger(c.bound_at)&&c.bound_at>0&&c.bound_at<linksNotBefore(env);
    lines.push(
      `\u2022 ${c.name}: ${prelaunch?'pre-launch link record (retained history; not confirmation of current access)':c.status === "left_pending" ? "in the guild (pending a roster re-check)" : c.status}${c.member_since ? ` since <t:${c.member_since}:d>` : ""}${extra}`,
    );
  }
  for (const p of pend.results) {
    lines.push(
      p.name
        ? `• ${p.name}: code issued, waiting for the in-game whisper (expires <t:${p.expires_at}:R>)`
        : `• a code for any of your characters: issued, waiting for the in-game whisper (expires <t:${p.expires_at}:R>)`,
    );
  }
  if (chars.results.length === 0 && pend.results.length === 0) lines.push("No characters yet \u2014 press **Get my code** in the pinned guide, or run `/verify`.");
  // Discord rejects an interaction response over 2000 characters and the client reports it as "did not respond in
  // time", which sends you hunting for a timeout that was never there. Once was enough.
  const body = lines.join("\n");
  // Keep the original verification text budget intact. Slash responses are not
  // ledgered like clicks on the legacy guide button.
  const steps=i.type===2?await approvalSteps358(env,i):'';
  return originalIdentityReply285(body.length > 1900 ? body.slice(0, 1890) + "\u2026" : body,originalHeld,steps);
}

// ---------- who is who (officers): Discord account ↔ BattleTag ↔ characters ----------
interface CharSummary {
  name: string;
  status: string;
  verified_at: number | null;
  member_since: number | null;
  left_at: number | null;
  source: string | null;
}

function describeStatus(c: CharSummary): string {
  switch (c.status) {
    case "member":
      return `in the guild${c.member_since ? ` since <t:${c.member_since}:d>` : ""}`;
    case "verified":
      return `verified${c.verified_at ? ` <t:${c.verified_at}:d>` : ""}, not on the roster yet`;
    case "queued":
      return "invite queued";
    case "left":
      return `left the guild${c.left_at ? ` <t:${c.left_at}:d>` : ""}`;
    case "left_pending":
      return "missing from the last roster export \u2014 the role goes if the next one agrees";
    case "denied":
      return "application denied";
    case "unbound":
      return "unbound";
    default:
      return c.status;
  }
}

/** One account, everything the bot knows: BattleTag, ban flag, every character ever bound, open codes. */
async function describeUser(env: Env, userId: string): Promise<{ text: string; inGuild: string[] }> {
  const m = await getMember(env, userId);
  const chars = await env.DB.prepare(
    "SELECT name, status, verified_at, member_since, left_at, source FROM characters WHERE discord_id = ?1 ORDER BY bound_at",
  )
    .bind(userId)
    .all<CharSummary>();
  const pend = await env.DB.prepare("SELECT name, expires_at FROM pending WHERE discord_id = ?1 AND consumed_at IS NULL AND expires_at > ?2")
    .bind(userId, now())
    .all<{ name: string; expires_at: number }>();
  // .50: this text goes into the ban card and the staff log, persistent Discord messages that no purge of ours
  // reaches (Codex's second review, 1 Oct 00:05 UTC), so the tag itself is never written here: a fresh link is
  // reported as linked with the day it goes, a stale one (not yet purged) as not linked. The officer lookups, which
  // answer ephemerally, still show a fresh tag.
  const fresh = !!m?.battletag && bnetFresh(m.linked_at);
  // .114: while Battle.net sign-in is switched off, "not linked" is not worth a line; a still-fresh earlier link is shown until it expires
  const bnetOn = await bnetLoginOn(env);
  const bnetPart = fresh ? ` — Battle.net: linked (until <t:${(m!.linked_at ?? 0) + BNET_TTL_S}:d>)` : bnetOn ? " — Battle.net: not linked" : "";
  const lines = [
    `<@${userId}>${bnetPart}` +
      (m?.banned ? ` — **banned from verifying**${m.ban_reason ? ` (${m.ban_reason})` : ""}` : ""),
  ];
  for (const c of chars.results) lines.push(`• **${c.name}** — ${describeStatus(c)}`);
  for (const p of pend.results) lines.push(`• ${p.name || "(any character)"} — code issued, not whispered yet (expires <t:${p.expires_at}:R>)`);
  if (chars.results.length === 0 && pend.results.length === 0) lines.push("No characters linked.");
  const inGuild = chars.results.filter((c) => c.status === "member").map((c) => c.name);
  return { text: lines.join("\n"), inGuild };
}

/** Right-click a member → Apps → "Olympus linked characters". Same answer as /olympus-admin lookup user:. */
async function cmdUserMenu(env: Env, i: Interaction): Promise<Response> {
  if (i.data?.name !== USER_MENU_LOOKUP) return reply("Unknown command.");
  if (!hasAnyRole(i, officerRoles(env))) return reply("Only current Olympus staff authorized for this command can use it.");
  const target = i.data?.target_id;
  if (!target) return reply("No member selected.");
  // Build .41: the same answer as /olympus-lookup in Asmongold's server, guild-site entries included (lookup.ts).
  return reply(accountText(await accountInfo(env, target)));
}

// ---------- /olympus-admin ... (Officer / Moderator / Guild Leader) ----------
/** Discord requires the first response within three seconds. The existing
 * authenticated Defer retains original entry/Native custody; effects are an
 * unstarted thunk, guarded even if registration calls it and then throws. */
async function deferredAdminReply(env: Env, i: Interaction, defer: Defer | undefined, label: 'interaction_admin_ban' | 'interaction_admin_sync', work: () => Promise<Response>): Promise<Response> {
  if (!defer) return work(); // Existing direct callers retain their inline contract.
  // The configured global gate joins its children before releasing HTTP. An
  // inert ACK constructor is not qualified there, so do not start these effects.
  if (globalServingMode(env) === 'configured') {
    return reply('The command is held by the current deployment’s safety mode. No ban or sync was started. Ask the operator to review the deployment.');
  }
  const app = env.DISCORD_APP_ID, token = i.token;
  if (!app || typeof token !== 'string' || !token) return reply('The command could not be deferred. Nothing was started.');
  let registered = false;
  try {
    defer(label, () => Promise.resolve().then(async () => {
      if (!registered) return;
      let content: string;
      try {
        await env.DB.prepare('SELECT 1 AS admin_actor_current').first();
        const response = await work();
        const result = await response.json() as { type?: unknown; data?: { content?: unknown } };
        content = result.type === 4 && typeof result.data?.content === 'string'
          ? result.data.content : 'The command finished without a confirmed summary. Inspect current state before running a new command.';
      } catch (error) {
        console.error('admin deferred work failed', errorRef(error));
        content = 'The command stopped before its summary was confirmed. Some changes may already have completed. Inspect current state before running a new command.';
      }
      try {
        // Recheck the original actor before publishing a delayed private result.
        await env.DB.prepare('SELECT 1 AS admin_actor_current').first();
        await rest(env, 'PATCH', '/webhooks/' + app + '/' + encodeURIComponent(token) + '/messages/@original', { content, allowed_mentions: { parse: [] } });
      } catch (error) {
        // A lost edit is not permission to repeat a ban/sync or renew its token.
        console.error('admin deferred response unavailable', errorRef(error));
      }
    }));
    registered = true;
  } catch (error) {
    console.error('admin deferred registration refused', errorRef(error));
    return reply('The command could not be deferred. Nothing was started.');
  }
  return json({ type: 5, data: { flags: EPHEMERAL } });
}

function adminBanFailure(error: unknown): string {
  const ref = errorRef(error);
  if (error instanceof DiscordError && error.status === 401) return `${ref}: Discord rejected the bot token; ask the operator to review the token.`;
  if (error instanceof DiscordError && error.status === 403) return `${ref}: review the bot's permissions, channel access and role hierarchy.`;
  return `${ref}; the provider outcome is unconfirmed. Inspect current state before another command.`;
}

/** The ban's own Discord request ceiling: ROLE_CALL_BUDGET (default 40) capped so the reply edit, the staff card and the
 * log line still fit under the 50-subrequest limit (12 Nov 2026). */
const BAN_RANK_COMMAND_REQUESTS = 44;
const BAN_RANK_REASONS: Record<string, string> = {
  bot_missing_manage_roles: "the bot lacks Manage Roles",
  role_managed_by_integration: "an integration manages this role",
  role_above_bot: "the role sits at or above the bot's highest role",
  role_identity_changed: "the role's name or permissions no longer match the Olympus rank list",
  role_has_permissions: "this retired rank role carries permissions",
  beta_dispatch_mode_held: "held by the beta dispatch mode",
  earlier_role_change_unresolved: "an earlier change to this role has an unconfirmed result",
  role_change_in_progress: "another change to this role is in progress",
  removal_cause_withdrawn: "the ban was lifted or replaced before the removal was sent",
  never_dispatched: "the removal was stopped before it was sent",
  refused_403: "Discord refused the removal (403)",
  refused_404: "Discord reported the member or the role as missing (404)",
  rate_limited_429: "Discord rate-limited the removal; the role sweep can try again when its banned rotation reaches this account",
  provider_refused_manual: "Discord returned a confirmed 403/404 refusal; that original removal is not repeated automatically",
  ban_rank1112_provider_refused_manual: "Discord returned a confirmed 403/404 refusal; that original removal is not repeated automatically",
  managed_rank_cooldown: "Discord's recorded wait deadline is still active; normal rank-role changes wait for it",
  ban_rank1112_managed_rank_cooldown: "Discord's recorded wait deadline is still active; normal rank-role changes wait for it",
  delete_outcome_unknown: "Discord's answer could not confirm the removal",
  confirmation_unknown: "the confirming member read failed",
  effect_not_confirmed: "the role was still present after Discord accepted the removal",
  receipt_unknown: "the result could not be recorded",
  interrupted_after_ack: "Discord accepted the removal, but the command stopped before confirming it",
  visit_interrupted: "the command stopped before this removal was sent",
};
const BAN_RANK_HOLDS: Record<string, string> = {
  ban_rank1112_configuration_held: "the Olympus rank configuration is not active",
  ban_rank1112_venue_held: "the role-settlement service is not enabled",
  ban_rank1112_original_capture_required: "the account's privacy state was not captured",
  ban_rank1112_ban_event_required: "the ban record could not be read",
  subject_held: "the account is not in an active privacy state",
  original_removal_generation_changed: "the account changed while the command ran",
  removal_cause_withdrawn: "the ban was lifted or replaced while the command ran",
  role_request_budget: "no Discord request budget was left",
  bot_identity: "the bot's identity did not match",
  role_inventory: "Discord's role data could not be read",
  bot_inventory: "Discord's role data could not be read",
  target_inventory_unknown: "the member holds a role missing from the server's role list",
  ban_rank1112_inventory_or_currentness_held: "Discord's role or member data could not be read",
  managed_rank_cooldown: "Discord's recorded wait deadline is still active; normal rank-role changes wait for it",
  managed_rank_pacing_held: "the recorded rank-role wait data could not be confirmed; ask the operator to review it",
};
/** Past this length the role list gives way to counts, so the reply, the staff card and the log line all stay inside
 * Discord's 2,000 characters next to a 400-character reason and the member summary (repair round, 12 Nov 2026). */
const BAN_RANK_NOTE_MAX = 900;
/** Successor (12 Nov 2026): the role sweep's banned lane runs about every 30 minutes and removes one rank role per run,
 * so n deferred roles take about n half-hours through the sweep alone (18 roles: about nine hours). Repair round (13 Nov
 * 2026): that is this account alone; each run visits one banned account and the others share the rotation. */
function sweepPace1112(n: number): string {
  const minutes = n * 30;
  return minutes < 60 ? "about 30 minutes" : minutes === 60 ? "about an hour" : `about ${Number.isInteger(minutes / 60) ? minutes / 60 : (minutes / 60).toFixed(1)} hours`;
}
/** Successor (12 Nov 2026): a role whose removal got no answer stays blocked for this member, unban included, until an
 * attended resolution exists; the reply says so instead of implying the bot will finish it. */
const BAN_RANK_UNKNOWN_HOLD = "Nothing is sent again for these roles, and the bot will not add or remove them for this member, even after an unban, until an attended resolution exists. Check the member in Discord and remove by hand any of these roles still there.";
/** Repair round (13 Nov 2026): a role held by an earlier unresolved change was on the member at this command's read and
 * no removal is sent for it, so the ban takes full effect only once staff remove it by hand. */
const BAN_RANK_EARLIER_HOLD = "No removal is sent for these roles: remove them in Discord by hand for the ban to take full effect. The bot will not add or remove them for this member, even after an unban, until an attended resolution exists.";
/** Repair round (13 Nov 2026): the deferred line names what actually stopped the command. */
const BAN_RANK_DEFERRED_CAUSE: Record<string, string> = {
  unconfirmed: "The command stopped after a removal got no confirmed answer.",
  rate_limit: "Discord asked the command to wait (rate limit), so it stopped.",
  budget: "The command ran out of Discord requests before it reached them.",
  one_per_visit: "A sweep visit removes one rank role at a time.",
};
/** Repair round (13 Nov 2026): the sweep visits one banned account per run and the others share that rotation, so the
 * estimate holds for this account alone. */
function sweepDeferredNote1112(n: number): string {
  return `The role sweep is only a safety net: each run, about every 30 minutes, visits one banned account and removes at most one rank role, and other banned accounts share that rotation. For this account alone ${n === 1 ? "this role takes" : `these ${n} roles take`} ${sweepPace1112(n)}; it takes longer while other banned accounts wait ahead of it.`;
}
/** Staff-facing summary: every role removed, held, unknown or left for the sweep, and why (owner ruling, 12 Nov 2026).
 * Roles that share a reason are listed together, so the reason text appears once. */
function banRankNote1112(r: import("./role-settlements").BanRankOutcome1112): string {
  const role = (id: string) => `<@&${id}>`;
  const grouped = (xs: readonly { role: string; reason: string }[]) => {
    const by = new Map<string, string[]>();
    for (const x of xs) { const why = BAN_RANK_REASONS[x.reason] ?? "held"; by.set(why, [...(by.get(why) ?? []), role(x.role)]); }
    return [...by].map(([why, roles]) => `${roles.join(", ")} (${why})`).join("; ");
  };
  if (r.inServer === false) return "\nNot in the Discord server, so no rank role was removed.";
  const lines: string[] = [];
  if (r.removed.length) lines.push(`Rank roles removed (confirmed absent): ${r.removed.map(role).join(", ")}.`);
  if (r.held.length) lines.push(`Rank roles not removed: ${grouped(r.held)}.${r.held.some((x) => !["removal_cause_withdrawn", "rate_limited_429", "managed_rank_cooldown", "ban_rank1112_managed_rank_cooldown"].includes(x.reason)) ? " Remove them in Discord by hand if they must go now." : ""}`);
  const earlier = r.unknown.filter((x) => x.reason === "earlier_role_change_unresolved"), own = r.unknown.filter((x) => x.reason !== "earlier_role_change_unresolved");
  if (own.length) lines.push(`Rank roles with an unconfirmed result: ${grouped(own)}. ${BAN_RANK_UNKNOWN_HOLD}`);
  if (earlier.length) lines.push(`Rank roles still on the member: ${grouped(earlier)}. ${BAN_RANK_EARLIER_HOLD}`);
  // Successor (12 Nov 2026): the command removes every role it can at once; the sweep is only the safety net.
  if (r.deferred.length) {
    const causes = (["unconfirmed", "rate_limit", "budget", "one_per_visit"] as const).filter((c) => r.deferredBy.includes(c)).map((c) => BAN_RANK_DEFERRED_CAUSE[c]);
    lines.push(`Rank roles left for the role sweep: ${r.deferred.map(role).join(", ")}. ${causes.length ? causes.join(" ") + " " : ""}${sweepDeferredNote1112(r.deferred.length)}`);
  }
  if (r.raced) lines.push("The ban was lifted while a removal was in flight. Removed roles are not given back automatically.");
  if (!lines.length) {
    if (r.reason === "no_rank_role_present") lines.push("They held no Olympus rank role.");
    else lines.push(`Rank-role removal is held: ${BAN_RANK_HOLDS[r.reason] ?? "the check did not complete"}. ${r.dispatched ? "A removal was already sent" : "No rank role was removed"}; check the member's roles in Discord.`);
  }
  const note = "\n" + lines.join("\n");
  if (note.length <= BAN_RANK_NOTE_MAX) return note;
  // Repair round (13 Nov 2026): the summary keeps the hand-removal instruction and the shared-rotation caveat.
  const earlierCount = r.unknown.filter((x) => x.reason === "earlier_role_change_unresolved").length;
  return `\nRank roles: ${r.removed.length} removed (confirmed absent), ${r.held.length} not removed, ${r.unknown.length} with an unconfirmed result, ${r.deferred.length} left for the role sweep (one banned account and at most one role per run, about every 30 minutes${r.deferred.length ? `; for this account alone ${sweepPace1112(r.deferred.length)}, longer while other banned accounts wait` : ""}).${earlierCount ? ` ${earlierCount} of the unconfirmed roles are still on the member and get no removal: remove them in Discord by hand for the ban to take full effect.` : ""}${r.unknown.length ? " The bot will not add or remove the unconfirmed roles for this member, even after an unban, until an attended resolution exists." : ""} Check the member's roles in Discord for the details.`;
}

/** Round 4 item 8 (13 Nov 2026): why a rank role stays blocked after an unban. "inflight": the change's claim window is
 * still open, so it may yet land; "unconfirmed": its original effect is not known, including closed GET-only history. `ban` is true when the change is the ban's own
 * removal (canonical_ban_remove_v1, desired 0); false for any other purpose (a grant, a migration, another removal). */
type UnbanBlock1112 = import("./role-settlements").BanRankPhysicalBlock1112;
/** Read the existing physical barrier's descriptions; the DTO cannot clear a fence or authorize any role effect. */
async function unbanBlockedRanks1112(env: Env, subject: string): Promise<readonly UnbanBlock1112[] | null> {
  return (await import("./role-settlements")).readBanRankPhysicalBlocks1112(env, subject);
}
/** Round 4 item 8 (13 Nov 2026): the unban reply's blocked-role text, one sentence per cause. */
function unbanBlockedText1112(target: string, blocked: readonly UnbanBlock1112[]): string {
  const list = (xs: readonly UnbanBlock1112[]) => xs.map((x) => `<@&${x.role}>`).join(", ");
  const these = (xs: readonly UnbanBlock1112[]) => xs.length === 1 ? "this role" : "these roles";
  const them = (xs: readonly UnbanBlock1112[]) => xs.length === 1 ? "it" : "them";
  const group = (kind: UnbanBlock1112["kind"], ban: boolean) => blocked.filter((x) => x.kind === kind && x.ban === ban);
  const parts: string[] = [`<@${target}> can verify again. ${blocked.length === 1 ? "One Olympus rank role stays" : `${blocked.length} Olympus rank roles stay`} blocked for them: ${list(blocked)}.`];
  const banLost = group("unconfirmed", true), otherLost = group("unconfirmed", false), banLive = group("inflight", true), otherLive = group("inflight", false);
  const many = [banLost, otherLost, banLive, otherLive].filter((g) => g.length).length > 1;
  const named = (xs: readonly UnbanBlock1112[]) => many ? list(xs) : these(xs);
  if (banLost.length) parts.push(`An earlier ban removal of ${named(banLost)} got no confirmed answer, so the bot will not add or remove ${them(banLost)} for this member until an attended resolution exists.`);
  if (otherLost.length) parts.push(`An earlier change to ${named(otherLost)} outside the ban got no confirmed answer, so the bot will not add or remove ${them(otherLost)} for this member until an attended resolution exists.`);
  if (banLive.length) parts.push(`The ban's removal of ${named(banLive)} was still in flight when the ban was lifted and may still take effect; the bot will not add or remove ${them(banLive)} for this member until ${banLive.length === 1 ? "its" : "their"} outcome is known. Check the member's roles in Discord afterwards.`);
  if (otherLive.length) parts.push(`Another change to ${named(otherLive)} was still in flight at the unban; the bot will not add or remove ${them(otherLive)} for this member until ${otherLive.length === 1 ? "its" : "their"} outcome is known.`);
  return parts.join(" ");
}

async function runAdminBan(env: Env, actor: string, target: string, reason: string, lane: LaneCapture | undefined, defer: Defer | undefined, roleDispatch: BetaRoleDispatch, removalDispatch: BetaRoleDispatch['capture'], targetCapture: Awaited<ReturnType<typeof readPrivacySubject>> | undefined): Promise<Response> {
  await env.DB.prepare(
    "INSERT INTO members (discord_id, banned, ban_reason) VALUES (?1, 1, ?2) ON CONFLICT(discord_id) DO UPDATE SET banned = 1, ban_reason = ?2",
  )
    .bind(target, reason)
    .run();
  // .48: a ban binds this Discord account and the characters bound to it; the BattleTag is purged 29 days after
  // its last login like everyone's and nothing derived from it is kept (bnet-retention.ts).
  await env.DB.prepare("UPDATE invite_queue SET status = 'cancelled' WHERE discord_id = ?1 AND status IN ('queued','written')").bind(target).run();
  // Their open codes die with the ban, so one whispered afterwards links nothing (postVerify checks the ban too).
  await env.DB.prepare("UPDATE pending SET consumed_at = ?2, consumed_source = 'banned' WHERE discord_id = ?1 AND consumed_at IS NULL").bind(target, now()).run();
  await audit(env, actor, "admin.ban", target, { reason });

  // Take the Discord access away now — a ban that leaves the guild channels open is not a ban.
  // With ROLE_GUILD_MEMBER unset there is no member role to take away, and saying "could not remove" on every
  // ban would be noise about a role that no longer exists.
  let roleNote = "";
  if (captureCanonicalRankConfig233(env).present) {
    // Owner ruling, 12 Nov 2026: a ban removes the member's Olympus rank role immediately, whether the bot or a staff
    // member granted it. One source-owned writer covers all 18 fixed rank IDs (the shared Member role included), so the
    // old Guild Member remover is not also run against the same role.
    let outcome: import("./role-settlements").BanRankOutcome1112 | undefined;
    try {
      const event = await env.DB.prepare("SELECT MAX(id) AS id FROM audit WHERE action = 'admin.ban' AND subject = ?1").bind(target).first<{ id: number | null }>();
      const central = await import("./role-settlements");
      const budget = callBudget(env);
      budget.limit = Math.min(budget.limit, BAN_RANK_COMMAND_REQUESTS);
      outcome = await central.removeBanRankRoles1112(env, target, { kind: "command", banEvent: event?.id ?? 0 }, targetCapture === undefined ? undefined : targetCapture?.subjectGeneration ?? null, budget, roleDispatch);
      roleNote = banRankNote1112(outcome);
    } catch (e) {
      roleNote = `\n⚠️ Rank-role removal stopped before its result was confirmed: ${adminBanFailure(e)}`;
      await audit(env, "system", "role.remove_failed", target, { error: errorRef(e) }).catch(() => {});
    }
    // Repair round, 12 Nov 2026: the audit is written after the note, so its failure never replaces the real result.
    if (outcome) await audit(env, "system", "role.ban_rank1112", target, { source: "interaction:ban", state: outcome.state, reason: outcome.reason, removed: outcome.removed.length, held: outcome.held.length, unknown: outcome.unknown.length, deferred: outcome.deferred.length, raced: outcome.raced, requests: outcome.requests, dispatched: outcome.dispatched, observed: outcome.observed }).catch(() => {});
  } else if (env.ROLE_GUILD_MEMBER) {
    try {
      if(betaRoleDispatchHeld(env,roleDispatch,env.GUILD_ID,env.ROLE_GUILD_MEMBER)
        &&(betaSourceEpochState(roleDispatch.env,removalDispatch).mode!=='active'||!membershipSettlementEnabled(env))){
        // v1 or any other present/changed mode: no DELETE is sent; the hold is recorded and told to staff as a hold.
        roleNote="\nGuild Member removal is held by the beta dispatch mode; nothing was sent to Discord.";
        await audit(env, "system", "role.remove_held", target, { reason: "beta_dispatch_mode_held", source: "interaction:ban" });
      }else if(membershipSettlementEnabled(env)){
        const removed=await revokeForBan(env,target,env.ROLE_GUILD_MEMBER,"interaction:ban",undefined,{subjectGeneration:targetCapture?.subjectGeneration??null},removalDispatch,roleDispatch);
        roleNote=removed?"\nGuild Member absence confirmed.":"\nGuild Member removal is held or unconfirmed; no blind retry.";
      }else{await removeRole(env, target, env.ROLE_GUILD_MEMBER, `olympus-verify: banned by ${actor}`);roleNote = "\nGuild Member removed.";}
    } catch (e) {
      roleNote = `\n\u26a0\ufe0f Could not remove Guild Member: ${adminBanFailure(e)}`;
      await audit(env, "system", "role.remove_failed", target, { error: errorRef(e) });
    }
  }
  // Revision 4 (A3): configured mode with the fresh or staff lane open. The fresh roles and the staff roles in the bot's ban
  // custody are removed by one deferral after this reply, on what the legacy removal above leaves of ROLE_CALL_BUDGET; a
  // refused registration is audited and the cause rotation covers the account at the next pass. The note is the same.
  if (lane?.configured && defer) {
    const clock = laneClock(lane, now());
    if (clock.fresh || clock.staff) {
      const parent = { ...callBudget(env), limit: Math.max(0, lane.callLimit - LEGACY_BAN_ALLOWANCE) };
      try {
        defer("fresh_roles_ban", () => import("./full-release-pass").then((m) => m.settleLaneBan(env, target, lane, parent)));
      } catch {
        await audit(env, "system", FRESH_AUDIT.failed, "ban", { error: "registration_refused" }).catch(() => {});
      }
      roleNote += "\nNew guild roles: removal runs right after this reply (or at the next role pass).";
    }
  }

  // A deferred summary cannot borrow private details from a replacement
  // target generation. This adds no authority to the ban safety write.
  let who: { text: string; inGuild: string[] };
  try {
    const summaryEnv = targetCapture === undefined ? env : privacyBoundSubjectEnv(env, target, targetCapture);
    who = await describeUser(summaryEnv, target);
  } catch {
    await env.DB.prepare('SELECT 1 AS admin_actor_current').first();
    who = { text: 'Private account details are unavailable for the original target generation.', inGuild: [] };
  }
  const inGame = who.inGuild.length
    ? `\n**Still in the guild in game:** ${who.inGuild.join(", ")} \u2014 remove them there (/gkick); the next roster export then reconciles.`
    : "";

  // The Discord ban itself is irreversible and wider than this command's audience, so it is a separate,
  // deliberate click by a narrower set of people, recorded where staff will see it.
  const channel = staffChannel(env);
  let cardNote = "";
  if (channel) {
    try {
      // .55: the Discord-ban button needs the bot to hold Ban Members, a separate approval (tracker D03); until
      // BAN_BUTTON_ENABLED is on, the card lists the account and says what a Guild Leader can do by hand.
      const button = env.BAN_BUTTON_ENABLED === "true";
      await postMessage(env, channel, {
        // Repair round, 12 Nov 2026: fitted like reply(), so a long role note never stops the card from posting.
        content: fitContent(`\u{1F528} **Verification ban** \u2014 <@${target}> banned from verifying by <@${actor}>${reason ? ` \u2014 ${reason}` : ""}.${roleNote}\n${who.text}${inGame}${button ? "" : `\nA Discord ban, if wanted, is a <@&${env.ROLE_GUILD_LEADER}> decision made in the server settings; the bot does not hold Ban Members here.`}`),
        components: button
          ? [
              {
                type: 1,
                components: [
                  { type: 2, style: 4, label: "Ban from Discord", custom_id: `ban:discord:${target}` },
                  { type: 2, style: 2, label: "Leave it", custom_id: "ban:dismiss" },
                ],
              },
            ]
          : [],
        allowed_mentions: { parse: [] },
      });
      cardNote = button
        ? `\nA card with the **Ban from Discord** button is in <#${channel}> \u2014 only <@&${env.ROLE_GUILD_LEADER}> can press it.`
        : `\nA card is in <#${channel}>; a Discord ban, if wanted, is a <@&${env.ROLE_GUILD_LEADER}> decision made by hand (the bot does not hold Ban Members).`;
    } catch (e) {
      cardNote = `\n\u26a0\ufe0f Could not post the ban card: ${adminBanFailure(e)}`;
    }
  }
  await logLine(env, `\u{1F528} ban: <@${target}> banned from verifying by <@${actor}>${reason ? ` \u2014 ${reason}` : ""}.${roleNote}\n${who.text}${inGame}`);
  return reply(
    `<@${target}> marked banned for verification: this Discord account cannot verify or link again, and the characters bound to it stay bound.${roleNote}\n${who.text}${inGame}${cardNote}`,
  );
}

async function runAdminSync(env: Env, actor: string, roleDispatch: BetaRoleDispatch): Promise<Response> {
  const out = await syncFromLatest(env,roleDispatch);
  if (!out) return reply("No roster export has been received yet, so there is nothing to sync from.");
  if ("refused" in out) {
    // .115 (Codex's review of f975, 3 Oct 2026, 13:15 UTC, finding 1): refused before any link, character or role
    // change (roster.ts SyncRefused), never vouched for, and audited with the counts only.
    await audit(env, actor, "admin.sync_refused", String(out.snapshot), { reason: out.refused, memberCount: out.memberCount, stored: out.stored });
    return reply(
      out.refused === "writing"
        ? `Nothing applied: roster snapshot #${out.snapshot} is still being written${out.firstReceivedAt ? ` (it arrived <t:${out.firstReceivedAt}:R>)` : ""}, ` +
            "so it cannot say yet who is in the guild. No role or link was changed. Run sync again in a few minutes."
        : // Review of 3 Oct 2026: the snapshot number, not "a newer export": an identical export first only marks a row
          // from before .115 unfinished (it keeps its number and moves its export time), and the export after that is
          // written in full as a new snapshot, so the time alone would send the officer back to the same refusal.
          `Nothing applied: roster snapshot #${out.snapshot} stores ${out.stored} of the ${out.memberCount} members its export listed, so it cannot say who left. ` +
            `No role or link was changed. The addon's next exports write the roster again in full as a new snapshot (an identical export may first only mark #${out.snapshot} unfinished); ` +
            `run sync once \`/olympus-admin roster\` shows a snapshot newer than #${out.snapshot}.`,
    );
  }
  // .115 (item B): an officer applying the export also vouches for it as the seat count (roster.ts keeps a large
  // shrink distrusted until a person says so; this is the house's own remedy). A pre-.115 row counts only when
  // its member rows are all there; a row still being written (complete 0) is left alone until SNAPSHOT_WRITE_GRACE_S
  // has passed, and then (review of 3 Oct 2026) counts like a pre-.115 row, once every member row is there. Codex's
  // review of f975 (3 Oct 2026, 13:15 UTC, finding 2): a complete but distrusted row is vouched for only on the same
  // count, so a member count larger than the rows stored can never become a trusted seat count; first_received_at is
  // read as seatsFrom reads it (NULL as 0).
  const vouched = await env.DB.prepare(
    `UPDATE roster_snapshots SET trusted = 1, complete = 1
      WHERE id = ?1 AND (SELECT COUNT(*) FROM roster_members WHERE snapshot_id = ?1) = member_count
        AND ((complete = 1 AND trusted = 0) OR complete IS NULL
             OR (complete = 0 AND COALESCE(first_received_at, 0) <= ?2 - ${SNAPSHOT_WRITE_GRACE_S}))`,
  )
    .bind(out.snapshot, now())
    .run();
  const trustedSet = (vouched.meta?.changes ?? 0) > 0;
  await audit(env, actor, "admin.sync", String(out.snapshot), { promoted: out.promoted.length, stripped: out.stripped.length, released: out.released.length, renamed: out.renamed.length, deferred: out.deferred, trustedSet });
  const body =
    `Re-applied roster snapshot #${out.snapshot}.\n` +
    (trustedSet ? "This export now counts for the seat count.\n" : "") +
    `Granted (${out.promoted.length}): ${out.promoted.join(", ") || "\u2014"}\n` +
    `Removed (${out.stripped.length}): ${out.stripped.join(", ") || "\u2014"}` +
    (out.renamed.length ? `\nRenamed, link kept (${out.renamed.length}): ${out.renamed.join(", ")}` : "") +
    (out.released.length ? `\nLinks released \u2014 not the character that was linked (${out.released.length}): ${out.released.join(", ")}` : "") +
    (out.held ? `\nLeft for High Council (${out.held}): characters that appear to have swapped names \u2014 see the server log.` : "") +
    // .115, third review round (Codex, 3 Oct 2026 16:48 UTC, finding A): one sync applies only what fits in its
    // invocation's statement budget (roster.ts syncFromLatest); a repeat applies only what is still due
    (out.deferred ? `\nNot applied yet (${out.deferred}): more than one sync can change in one go. Run sync again to apply the rest.` : "");
  return reply(body.length > 1900 ? body.slice(0, 1890) + "\u2026" : body);
}

async function cmdAdmin(env: Env, i: Interaction, lane?: LaneCapture, defer?: Defer,roleDispatch:BetaRoleDispatch=captureBetaRoleDispatch(env)): Promise<Response> {
  if (!hasAnyRole(i, officerRoles(env))) return reply("Only current Olympus staff authorized for this command can use it.");
  const actor = userOf(i).id;
  switch (subcommand(i)) {
    case "release":
    case "unbind": {
      const raw = option<string>(i, "character") ?? "";
      const key = normalizeCharacter(raw);
      const row = await getCharacter(env, key);
      if (subcommand(i) === "release" && row && row.status !== "unbound") return reply("That character already has a binding. Request release cannot unlink it; use the explicit unbind workflow after reviewing the current owner.");
      // SEN-01 follow-up (30 Oct 2026): a name with no live binding (never linked, or unbound) can still be held by an open
      // request. Closing it is the officers' lever short of a ban; the reply names the holder, who cannot take the name back
      // before 00:00 UTC (issueCode). A blank name (open request codes carry an empty name_key) closes nothing; an unbound
      // name with nothing open is a no-op for release; explicit unbind stays separate.
      const held = key && (!row || row.status === "unbound") ? await openPendingFor(env, key) : null;
      if (held) {
        // Keep the original target generation with the officer through every continuation.
        const capture = pendingPrivacyCapture(held), releaseEnv = privacyBoundSubjectEnv(env, held.discord_id, capture);
        const t = now(), until = `00:00 UTC (<t:${t - (t % 86_400) + 86_400}:R>)`;
        const closed = await releaseEnv.DB.prepare("UPDATE pending SET consumed_at = ?2, consumed_source = 'release' WHERE id = ?1 AND consumed_at IS NULL AND expires_at > ?2").bind(held.id, t).run();
        if (!closed.meta.changes) return reply(`The open verification request for **${held.name}** ended just now; look the name up again.`);
        // Unbinding an unbound name again used to cancel an invite its old link had waiting; a release does that too.
        if (row) await releaseEnv.DB.prepare("UPDATE invite_queue SET status = 'cancelled' WHERE name_key = ?1 AND status IN ('queued','written')").bind(key).run();
        await audit(releaseEnv, actor, "admin.release", held.name, { holder: held.discord_id, request: held.id }, { subject: held.discord_id, capture });
        // Other accounts wait for 00:00 UTC as well only if that request was opened today (its code was shown today).
        const when = held.created_at >= t - (t % 86_400)
          ? `\`/verify\` for this name stays closed to every account until ${until}`
          : `other accounts can open a \`/verify\` request for this name now, <@${held.discord_id}> only from ${until}`;
        const ticket = (await ticketsReady(releaseEnv)) ? "; the owner's request code (**Get my code**) works at once" : "";
        await releaseEnv.DB.prepare('SELECT 1 AS admin_release_target_current').first();
        return reply(`No binding for **${held.name}**; the open verification request from <@${held.discord_id}> is closed, and ${when}${ticket}.`);
      }
      if (subcommand(i) === "release") return reply("No open verification request for this character. Nothing was unlinked.");
      if (!row) return reply(`No binding for **${raw}**.`);
      await env.DB.batch([
        env.DB.prepare("UPDATE characters SET status = 'unbound', left_at = ?2, guid = NULL WHERE name_key = ?1").bind(key, now()),
        env.DB.prepare("UPDATE pending SET consumed_at = ?2, consumed_source = 'unbind' WHERE name_key = ?1 AND consumed_at IS NULL").bind(key, now()),
        env.DB.prepare("UPDATE invite_queue SET status = 'cancelled' WHERE name_key = ?1 AND status IN ('queued','written')").bind(key),
      ]);
      await audit(env, actor, "admin.unbind", row.name, { was: row.discord_id });
      const verificationRecovery217 = "For verification, **Get my code** uses a request code while those are available. A same-day character-code request can keep by-name `/verify` closed until 00:00 UTC.";
      // Revision 4 (A6): with the fresh lane open, the departure pass removes the fresh roles once no live character is left.
      if (freshRemovalText(lane)) return reply(`**${row.name}** unbound from <@${row.discord_id}>. ${verificationRecovery217} The guild roles are removed automatically if no other character of this account is still in the guild.`);
      return reply(`**${row.name}** unbound from <@${row.discord_id}>. ${verificationRecovery217} The Guild Member role is left as it is; remove it in Discord by hand if they should lose it.`); // .114: roster exports manage bound characters only, so nothing takes the role away later
    }
    case "ban": {
      // Item 15: the beta dispatch mode is captured here, before this case's first await, and decides the role removal
      // below on the fixed beta guild and its twelve fixed roles. Absent and unchanged keeps the original path exactly.
      const removalDispatch=roleDispatch.capture;
      // Signed HTTP authenticates Discord's payload bytes, not this runtime cast.
      // Keep malformed values away from capture, registration and safety writes.
      const target = option<unknown>(i, "user");
      if (typeof target !== 'string' || !/^[1-9]\d{16,19}$/.test(target) || BigInt(target) > 18446744073709551615n) return reply('Choose a valid Discord member for the verification ban. Nothing was changed.');
      const suppliedReason = option<unknown>(i, "reason");
      if (suppliedReason !== undefined && typeof suppliedReason !== 'string') return reply('Give the ban reason as text, or leave it empty. Nothing was changed.');
      const reason = suppliedReason ?? "";
      // .210: the reason is shown twice (reply and staff card); a longer one pushed both past Discord's 2,000 characters.
      if (reason.length > BAN_REASON_MAX) return reply(`Keep the reason to ${BAN_REASON_MAX} characters or fewer. Nothing was changed.`);
      const targetCapture=membershipSettlementEnabled(env)?await readPrivacySubject(env,target):undefined;
      return deferredAdminReply(env, i, defer, "interaction_admin_ban", () => runAdminBan(env, actor, target, reason, lane, defer, roleDispatch, removalDispatch, targetCapture));
    }
    case "unban": {
      const target = option<string>(i, "user") ?? "";
      await env.DB.prepare("UPDATE members SET banned = 0, ban_reason = NULL WHERE discord_id = ?1").bind(target).run();
      await audit(env, actor, "admin.unban", target);
      // Repair round (13 Nov 2026): a rank role whose ban removal got no confirmed answer stays blocked for this member
      // after the unban (the same unresolved rows that fence every writer); the reply says which, instead of implying none.
      // Round 4 item 8 (13 Nov 2026): every rank role an unresolved row of ANY purpose holds back is named, and a change
      // still in flight at this moment is called in flight, not unconfirmed.
      const blocked = await unbanBlockedRanks1112(env, target);
      const diagnostics = await import('./access-check242');
      let known:import('./access-check242').ManualRankRefusalRow280[]|null=null;
      try{known=(await diagnostics.manualRankRefusalStatement280(env,target).all<import('./access-check242').ManualRankRefusalRow280>()).results;}catch{/* Refused diagnostics never imply no outstanding history. */}
      if (blocked === null || known === null) return reply(`<@${target}> can verify again. The bot could not read all outstanding role changes and known provider refusals; check the member's roles in Discord before granting one by hand.`);
      const refused=diagnostics.manualRankRefusalText280(known),base=blocked.length?unbanBlockedText1112(target,blocked):`<@${target}> can verify again.`;
      let text=base+(refused?'\n'+refused:'');
      if(text.length>1950){
        const group=(kind:UnbanBlock1112['kind'])=>blocked.filter(row=>row.kind===kind).map(row=>`<@&${row.role}>`).join(', ');
        const unknown=group('unconfirmed'),live=group('inflight');
        text=`<@${target}> can verify again.`+(unknown?`\nUnconfirmed original changes still block: ${unknown}. No replay or clearance; attended resolution is required.`:'')+(live?`\nOriginal changes still in flight block: ${live}. Their outcome must be known first.`:'')+(refused?'\n'+refused:'');
      }
      return reply(text);
    }
    case "queue": {
      const q = await env.DB.prepare(
        "SELECT name, discord_id, status, created_at, claimed_by, priority FROM invite_queue WHERE status IN ('queued','written','invited') ORDER BY priority DESC, id",
      ).all<{ name: string; discord_id: string; status: string; created_at: number; claimed_by: string | null; priority: number | null }>();
      // .115 (item B): the reply starts with whether Olympus I has room (exact times: staff only) and how many wait. An
      // invited row has had its invite and waits on the player, so it is not counted (review of 3 Oct 2026): the count is
      // the admin overview's and the guild-full notice's, queued and written only.
      const seatLine = seatsStaffLine((await guildSeats(env)).seats, q.results.filter((r) => r.status !== "invited").length);
      if (q.results.length === 0) return reply(`${seatLine}\nInvite queue is empty.`);
      // claimed_by matters once a second officer runs the addon: it says whose client is going to send each invite.
      // Build .41: reserved names from the guild site go first and are marked; the reply is capped like /roster's,
      // because a long queue would pass Discord's 2000-character limit and read as a timeout.
      const lines = q.results.map(
        (r) =>
          `\u2022 ${r.priority ? "\u2b50 " : ""}${r.name} (<@${r.discord_id}>) \u2014 ${r.status}, <t:${r.created_at}:R>${r.claimed_by ? ` \u2014 with **${r.claimed_by}**` : ""}`,
      );
      let body = "";
      let shown = 0;
      const budget = 1850 - seatLine.length - 1; // the seat line goes in front, so the list gets what is left
      for (const l of lines) {
        if (body.length + l.length + 1 > budget) break;
        body += (body ? "\n" : "") + l;
        shown++;
      }
      if (shown < lines.length) body += `\n\u2026 and ${lines.length - shown} more (${lines.length} in all).`;
      if (q.results.some((r) => r.priority)) body += "\n\u2b50 = reserved name from the guild site (top of the queue).";
      return reply(`${seatLine}\n${body}`);
    }
    case "roster": {
      const s = await env.DB.prepare("SELECT id, exported_at, received_at, source, member_count FROM roster_snapshots ORDER BY id DESC LIMIT 1")
        .first<{ id: number; exported_at: number; received_at: number; source: string; member_count: number }>();
      if (!s) return reply("No roster export received yet.");
      // Same definition the addon's removal panel uses (unverified.ts), so the numbers here and in game always agree.
      const rep = await unverifiedReport(env);

      // The rank names are listed because OFFICER_RANK_NAMES must match them exactly, and a guild can rename any
      // rank — this makes that setting checkable from Discord rather than guessed.
      const ranks = await env.DB.prepare(
        "SELECT rank, rank_index, COUNT(*) AS n FROM roster_members WHERE snapshot_id = ?1 AND rank IS NOT NULL AND rank <> '' GROUP BY rank, rank_index ORDER BY rank_index",
      )
        .bind(s.id)
        .all<{ rank: string; rank_index: number | null; n: number }>();
      const configured = officerRankNames(env);
      const rankLine = ranks.results.length
        ? `Ranks in game: ${ranks.results.map((r) => `${r.rank}${r.rank_index === null ? "" : ` [${r.rank_index}]`} \u00d7${r.n}`).join(", ")}\n`
        : "";
      const matches = ranks.results.some((r) => configured.includes(r.rank.trim().toLowerCase()));
      const rankNote = configured.length
        ? `\nOFFICER_RANK_NAMES = ${configured.join(", ")}${matches ? " \u2014 matches the roster." : " \u2014 **matches no rank on the roster**, so the officer-rank report never fires."}`
        : "\nOFFICER_RANK_NAMES is unset, so the officer-rank report is off.";
      // Discord rejects an interaction response whose content exceeds 2000 characters, and the client then shows
      // "The application didn't respond in time" — which looks like a timeout and is not one. In a 1,000-member guild
      // the unlinked list is routinely hundreds of names, i.e. many thousands of characters, so it is capped here and
      // the count carries the real information.
      const t = now();
      const officerRanks = new Set(configured);
      const byRank = rep.ranks
        .filter((r) => r.unverified > 0)
        .map((r) => `${r.rank ?? "?"} ${r.unverified}/${r.total}${r.rank && officerRanks.has(r.rank.trim().toLowerCase()) ? " (protected)" : ""}`)
        .join(" \u00b7 ");
      const removable = rep.members.filter((m) => m.eligibleAt !== null && m.eligibleAt <= t && !m.pending);
      const waiting = rep.members.map((m) => m.eligibleAt).filter((e): e is number => e !== null && e > t);
      const pendingN = rep.members.filter((m) => m.pending).length;
      const SHOWN = 20;
      const names = rep.members.map((m) => m.name);
      const unlinkedLine = rep.members.length
        ? `Not verified (${rep.members.length}): ${byRank}.\n` +
          (rep.firstSeenAvailable
            ? `Removable in game now: ${removable.length}` +
              (waiting.length ? ` \u2014 ${waiting.length} more from <t:${Math.min(...waiting)}:f> (grace ${rep.graceDays}d, counted from first seen or <t:${rep.verifyOpenSince}:d>, whichever is later)` : "") +
              (pendingN ? ` \u2014 ${pendingN} hold a live /verify code and are never offered` : "") +
              ".\n" +
              (rep.openTickets
                ? `${rep.openTickets} request code${rep.openTickets === 1 ? " is" : "s are"} issued and not whispered yet; a request code names no character until it is, so its holder may be in this list.\n`
                : "")
            : "\u26a0\ufe0f First-seen dates are missing, so nobody is offered for removal. Apply migrations/2026-09-25-first-seen.sql.\n") +
          `${names.slice(0, SHOWN).join(", ")}` +
          (names.length > SHOWN ? `, \u2026 and ${names.length - SHOWN} more` : "")
        : "Not verified: none \u2014 every character on the roster is linked.";
      // .115 (item B): the same seat line as the queue's, read from the latest snapshot like "Last roster" below.
      const seatLine = seatsStaffLine((await guildSeats(env)).seats);
      const body =
        `${seatLine}\n` +
        // the snapshot number since the review of 3 Oct 2026: the sync's "incomplete" refusal names the snapshot to wait past
        `Last roster: ${s.member_count} members (snapshot #${s.id}), exported <t:${s.exported_at}:R> (${s.source}), received <t:${s.received_at}:R>.\n` +
        rankLine +
        unlinkedLine +
        rankNote;
      // Belt and braces: the rank line grows with the number of distinct ranks, so clamp the whole thing too.
      return reply(body.length > 1900 ? body.slice(0, 1890) + "\u2026" : body);
    }
    case "lookup": {
      // either a member (→ BattleTag + every character they linked) or a character name (→ its owner, then the same)
      const userId = option<string>(i, "user");
      if (userId) return reply(accountText(await accountInfo(env, userId)));
      const raw = option<string>(i, "character") ?? "";
      if (!raw) return reply("Pick a member or give a character name.");
      const row = await getCharacter(env, normalizeCharacter(raw));
      if (!row) {
        // Not linked; maybe someone entered it as a reserved name on the guild site (build .41).
        const owner = await ownerOfCharacter(env, raw);
        if (!owner) return reply(`No record for **${raw}**.`);
        const text = `${owner.how}\n${accountText(await accountInfo(env, owner.id))}`;
        return reply(text.length > 1990 ? text.slice(0, 1985) + "\u2026" : text);
      }
      const text =
        `**${row.name}** — bound <t:${row.bound_at}:f>${row.verified_at ? `, verified <t:${row.verified_at}:f> via ${row.source}` : ""}, status ${row.status}. Owner:\n` +
        accountText(await accountInfo(env, row.discord_id));
      return reply(text.length > 1990 ? text.slice(0, 1985) + "\u2026" : text);
    }
    case "role-sync":
    case "sync": {
      return deferredAdminReply(env, i, defer, "interaction_admin_sync", () => runAdminSync(env, actor, roleDispatch));
    }
    case "refresh-guide": {
      // Editing beats reposting: the pin, the position and the message link all survive, and no stale copy is left.
      const channel = option<string>(i, "channel") ?? i.channel_id ?? "";
      if (!channel) return reply("Pick a channel.");
      const publicationChannels=(await import('./intros')).parseChannels(env.INTROS_CHANNELS);
      if(channel===publicationChannels['join-olympus'])return reply('This guide is managed by the staff ruleset publication operation. Inspect or reconcile it there; no legacy edit was sent.');
      try {
        const out = await refreshPinnedGuide(env, channel, lane);
        if ("error" in out) return reply(`Nothing edited in <#${channel}> \u2014 ${out.error}. Use \`post-guide\` to place a fresh one, then pin it.`);
        await audit(env, actor, "admin.refresh_guide", channel, { message: out.edited });
        return reply(`Pinned guide in <#${channel}> updated in place \u2014 same message, still pinned.`);
      } catch (e) {
        return reply(`Could not edit the guide in <#${channel}>: ${explainDiscordError(e)}`);
      }
    }
    case "post-guide": {
      // the pinned how-to with buttons — into the channel given, else the one the command was typed in
      const channel = option<string>(i, "channel") ?? i.channel_id ?? "";
      if (!channel) return reply("Pick a channel.");
      const publicationChannels=(await import('./intros')).parseChannels(env.INTROS_CHANNELS);
      if(channel===publicationChannels['join-olympus'])return reply('This guide is managed by the staff ruleset publication operation. Inspect or reconcile it there; no second guide was posted.');
      try {
        const snapshot = await activeRulesetSnapshot(env); // item 7: a held identity posts nothing
        if (!snapshot.profile) return reply(`The game identity is held (${snapshot.held}); no guide was posted.`);
        const msg = await postMessage(env, channel, guideMessage(env, snapshot.profile, freshGrantText(lane), await usesLegacyInviteQueue(env)));
        await audit(env, actor, "admin.post_guide", channel, { message: msg.id });
        return reply(`Guide posted in <#${channel}>. Pin it from the message menu; after a later redeploy use \`refresh-guide\` to update it in place rather than posting a second copy.`);
      } catch (e) {
        const why = explainDiscordError(e);
        const hint = e instanceof DiscordError && e.status === 403
          ? "\nThe bot's role needs View Channel, Send Messages and Embed Links there (channel \u2192 Permissions \u2192 add the Olympus Verify role)."
          : "";
        return reply(`Could not post in <#${channel}>: ${why}${hint}`);
      }
    }
  }
  return reply("Unknown admin subcommand.");
}

// ---------- buttons: the pinned guide (anyone) and the review card (officers) ----------
async function handleComponent(env: Env, i: Interaction, lane?: LaneCapture,roleDispatch:BetaRoleDispatch=captureBetaRoleDispatch(env),defer?:Defer): Promise<Response> {
  const id = i.data?.custom_id ?? "";
  // One click, no typing: a request code whose character is decided by who whispers it (27 Sep). The modal that asked
  // for the name is still answered below, for anyone who had it open across the deploy.
  if(id===GUIDE_VERIFY){const response=await issueTicket(env,i,lane);wakeIssued280(env,response,defer);return response;}
  if(id===GUIDE_ANOTHER&&currentNativeVerification242(env))return issueTicket(env,i,lane,true);
  if(id===REFRESH_PROOF285&&currentNativeVerification242(env))return issueTicket(env,i,lane,true,true);
  if (id === GUIDE_STATUS) return cmdStatus(env, i,roleDispatch);
  const [ns, action, arg] = id.split(":");

  if (ns === "raid") { // owner item 3, stage 1 (14 Oct 2026): the sign-up buttons under a raid announcement
    const { handleRaidComponent } = await import("./community-event-buttons");
    return handleRaidComponent(env, i);
  }

  if (ns === "ban") {
    if (action === "dismiss") {
      if (!hasAnyRole(i, officerRoles(env))) return reply("Only current Olympus staff authorized for this command can use it.");
      return updateMessage({ content: `${i.message ? "" : ""}Left as it is by <@${userOf(i).id}> \u2014 no Discord ban.`, components: [] });
    }
    if (action !== "discord" || !arg) return reply("Unknown component.");
    // Deliberately narrower than the officer gate: a Discord ban is irreversible from here and hides the account's
    // history, so it is a Guild Leader decision rather than anything an officer can do on their own.
    if (!hasAnyRole(i, banApproverRoles(env))) {
      return reply(`Only <@&${env.ROLE_GUILD_LEADER}> can ban from Discord. An officer can mark someone banned from verifying with \`/olympus-admin ban\`.`);
    }
    if (env.BAN_BUTTON_ENABLED !== "true") return reply("The Discord-ban button is switched off in this server (the bot does not hold Ban Members). Ban from the server settings if you decide to."); // .55
    const who = await describeUser(env, arg);
    try {
      await banMember(env, arg, `olympus-verify: banned by ${userOf(i).id}`);
    } catch (e) {
      const msg = String(e);
      const hint = msg.includes("50013") || msg.includes("Missing Permissions")
        ? " The bot's role needs **Ban Members**, and it must sit above the target's highest role (Server Settings \u2192 Roles \u2192 Olympus Verify)."
        : "";
      await audit(env, userOf(i).id, "admin.discord_ban_failed", arg, { error: msg.slice(0, 200) });
      return reply(`Could not ban <@${arg}>: ${msg.slice(0, 250)}${hint}`);
    }
    await audit(env, userOf(i).id, "admin.discord_ban", arg);
    await logLine(env, `\u{1F6AB} Discord ban: <@${arg}> banned by <@${userOf(i).id}>.${who.inGuild.length ? ` Still in the guild in game: ${who.inGuild.join(", ")} \u2014 /gkick them.` : ""}`);
    return updateMessage({
      content: `\u{1F6AB} <@${arg}> has been **banned from this Discord** by <@${userOf(i).id}>.${who.inGuild.length ? `\nStill in the guild in game: ${who.inGuild.join(", ")} \u2014 remove them with /gkick.` : ""}`,
      components: [],
    });
  }

  if (ns !== "review") return reply("Unknown component.");
  if (!hasAnyRole(i, officerRoles(env))) return reply("Only current Olympus staff authorized for this command can use it.");
  const actor = userOf(i).id;
  const result = action === "approve" ? await approvePending(env, Number(arg), actor) : await denyPending(env, Number(arg), actor);
  if (!result.ok) return reply(result.message);
  return updateMessage({ content: result.message, components: [] });
}

/**
 * Autocomplete for /verify <character>: offer names from the newest roster export. Typing a character name exactly
 * as it appears in game is the step people get wrong most often, and the roster is the only authoritative spelling
 * we hold. Names already bound to someone else are left out — they cannot be verified anyway.
 */
async function handleAutocomplete(env: Env, i: Interaction): Promise<Response> {
  const f = focusedOption(i);
  if (!f || f.name !== "character") return autocomplete([]);
  const q = normalizeCharacter(f.value);
  const rows = await env.DB.prepare(
    `SELECT rm.name AS name, c.discord_id AS owner
       FROM roster_members rm
       LEFT JOIN characters c ON c.name_key = rm.name_key AND c.status IN ('member','verified','queued')
      WHERE rm.snapshot_id = (SELECT id FROM roster_snapshots ORDER BY id DESC LIMIT 1)
        AND (?1 = '' OR rm.name_key LIKE ?2 ESCAPE '\\')
      ORDER BY rm.name
      LIMIT 50`,
  )
    .bind(q, likeArg(q))
    .all<{ name: string; owner: string | null }>();
  const me = userOf(i).id;
  const choices = rows.results
    .filter((r) => !r.owner || r.owner === me)
    .map((r) => ({ name: r.name, value: r.name }));
  return autocomplete(choices);
}
