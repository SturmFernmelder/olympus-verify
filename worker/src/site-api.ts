import { portalAuthority370 } from './portal-authority370';
import {consumeRateLimit280,rateLimitHeaders280} from './soft-rate-limit280';
import { APPLICATION_SPECS_219 } from './application-specs219';
import { primeReviewWebsite, raiderReviewWebsite } from './prime-application-review';
import {captureBetaRoleDispatch,type BetaRoleDispatch} from './beta-reset-policy';
import {assertOriginalSiteSessionRead,type OriginalSiteSession} from './privacy-site-session-incarnation';
import { requestServingErasure, erasureRequestStatus, privacyBoundSiteEnv,readErasureProof } from './privacy-serving-authority';
/**
 * The guild site's API for signed-in members (build .41; .43 adds the voting board, backup choices and the weekly
 * availability grid, and drops "Delete my data": staff delete on request, from the admin page; .45 adds roles chosen
 * without a public vote and the professions answer). Admin calls are passed on to site-admin.ts.
 *
 * Every write re-reads the settings (open/closed switches), refuses a permanently denied account, and at most once an
 * hour asks Discord whether the person is still in SITE_GUILD_ID. Nothing here ever returns anyone's vote but the
 * caller's own, and no count of votes of any kind.
 */
import { errorRef } from "./log";
import { APPLICATION_EDIT_FIELDS_219, APPLICATION_OPENING_ANSWER_KEY, applicationEditToken219, applicationEditValues219, matchesApplicationEditToken219, openApplication219, storedApplicationOpening } from './application-edit219';
import type { Env } from "./env";
import type { RulesetSnapshot } from "./ruleset-profile";
import { audit, now } from "./db";
import { DiscordError, rest } from "./discord";
import { guildSeats, memberSeats } from "./guild-seats";
import { apiJson, appOut, avatarUrl, BOARD_COUNTS, boardCountCache, choicesOf, currentUser, readSession, forgetBoardCounts, isSiteAdmin, labelOf, ON_BOARD, PAGE_VERSION, parseAnswers, rateLimited, readJson, ROLE_OF_FIRST, sameOrigin, searchMembers, shownName, sign, UNDER_ROLE, verify, type AppRow, type Found, type SiteUser } from "./site-core";
import { raidSessionScope418 } from './raid-read418';
import {
  AVAIL_HEX,
  availBits,
  ballotOf,
  fitFromBits,
  BALLOTS,
  BOARD_ANSWERS,
  choiceOf,
  CLASS_KEY_SET,
  cleanText,
  cleanTimeZone,
  currentPosition,
  HOUR_KEYS,
  isAppointed,
  recordedAppointmentKey283,
  isLeadership,
  isNoVote,
  LIMITS,
  loadSettings,
  loadSiteState,
  parseCharacterName,
  parseLink,
  parsePick,
  POSITION_KEYS,
  PROFESSIONS,
  professionOf,
  QUESTIONS,
  raidFit,
  REGION_KEYS,
  ROLE_KEYS,
  roleKeyOf,
  roleLabel,
  SITE_STATE_SQL,
  siteStateFrom,
  VOICE_KEYS,
  type Pick,
  type SiteSettings,
} from "./site-data";
import { NAME_ENTRY_CLOSED_AT } from "./site-data";
import { releaseReserved } from "./site-queue";
import { handleAttendedBetaWindow } from "./site-beta-window";
import { handleAdmin } from "./site-admin";
async function handleSiteVerification242(...args:Parameters<typeof import('./verification242').handleSiteVerification242>){return (await import('./verification242')).handleSiteVerification242(...args);}
import {membershipDecisionOrigin,authenticateMembershipDecision,assertMembershipDecisionOrigin,MembershipDecisionHeld,MembershipDecisionForbidden} from "./privacy-rejection-decision";
import { handleCommunity } from "./community-routes";
import { exportMyData } from "./site-export";
import { handlePrivacyIntake } from "./community-privacy-intake";
import { admittedRead, admittedReadAs, admittedCommunityRead, communityReadRefusal, communityContext, FENCE_REFUSED, refusal } from "./community-context";
import { qualifiedLeadershipPage } from "./site-leadership";
import { newsPage, handleTownCrierEditor } from "./site-news";
import { handleTownCrierWebhook } from "./site-news-webhook";
import { loadResourceUpdates, resourcePublicCache } from "./site-resources";
import { appointedIdentitiesPage, appointmentAccountId, appointmentAccountStatuses, searchAppointmentMembers, canUseStreamShield, canEditTownCrier } from './site-appointed-identities';
import { applicationTalentBuilds, sharedApplicationTalentBuilds, talentBuildAttachment, unchangedHistoricalTalentBuild } from './talent-build-attachment';
import { validateApplicationIntent199, storedApplicationIntentDto199, applicationRoleKeys199, reservedApplication201 } from './application-track199';

export const DENIED_TEXT =
  "Your registration with Olympus has been permanently denied. Joke and abusive applications are not reconsidered.";
const MEMBER_RECHECK = 3600;
const APPLICATION_EDITOR_PURPOSE = 'application-editor/v1';
const applicationEditorValue = (user: SiteUser) =>
  JSON.stringify([user.discord_id, user.account_incarnation, user.session_version, user.privacyGeneration ?? null]);
const generalAppointmentLabel = (value: string | undefined) => !value || appointmentAccountId(value) ? 'Appointed member' : value;

/** General settings disclose closed offices, not member-only account associations.
 * Admin settings retain their exact editing values; the fresh admitted identity
 * reader is the only general member surface that publishes an association.
 */
export function generalSettingsDto(settings: SiteSettings): SiteSettings {
  return { ...settings, appointed: Object.fromEntries(Object.entries(settings.appointed)
    .filter(([key]) => !key.includes(':publication:'))
    .map(([key, value]) => [key, generalAppointmentLabel(value)])) };
}

/** Public publisher data for the existing signed-in site audience. Guild News's
 * switch and roster proof do not authorize these public headlines. Both reads
 * retain the original session, account birth/generation and site standing fence;
 * no character, guild notice, leadership or member payload is read here. */
export async function resourceUpdatesPage(request: Request, env: Env): Promise<Response> {
  const first = await readSession(env, request);
  const rateLimitAt100280=(first)?consumeRateLimit280(`resources:${first.u}`,20,60):null;
  if (rateLimitAt100280?.limited) return apiJson({ error: "slow_down" }, 429,rateLimitHeaders280(rateLimitAt100280));
  const admit = async (): Promise<Response | null> => {
    const session = await readSession(env, request);
    if (!session) return apiJson({ error: "signed_out", message: "You are signed out. Sign in with Discord again." }, 401);
    assertOriginalSiteSessionRead(session);
    const subject = Object.freeze({ discordId: session.u, sessionVersion: session.v,
      expiresAt: session.e, privacyGeneration: session.g, accountIncarnation: session.n, originalSession: session });
    const out = await admittedReadAs(env, subject, "applicantWrite", [env.DB.prepare("SELECT 1 AS public_updates")]);
    if (out === FENCE_REFUSED) {
      // Only this account's original session/standing is needed to explain a
      // refusal. The generic community refusal also reads private guild facts.
      const user = await currentUser(env, request);
      if (!user) return apiJson({ error: "signed_out", message: "You are signed out. Sign in with Discord again." }, 401);
      if (user.denied) return apiJson({ error: "denied", message: "Your registration with Olympus has been permanently denied." }, 403);
      if (!user.in_server) return apiJson({ error: "not_member", message: "You are no longer in Asmongold's Discord server. Rejoin it, then sign in again." }, 403);
      return apiJson({ error: "conflict", message: "Your account state changed. Reload and try again." }, 409);
    }
    return null;
  };
  const before = await admit();
  if (before) return before;
  const updates = await loadResourceUpdates({ enabled: true, cache: resourcePublicCache() });
  const after = await admit();
  return after ?? apiJson(updates);
}

export async function handleApi(request: Request, env: Env, path: string, waitUntil: (work: () => Promise<unknown>) => void,originalDispatch?:BetaRoleDispatch): Promise<Response> {
  const roleDispatch=originalDispatch??captureBetaRoleDispatch(env);
  const m = request.method;
  if (path === '/api/admin/qr/beta-window') return handleAttendedBetaWindow(request, env);
  if (path.startsWith('/api/qr/')) return (await import('./qr-phase1-route')).handleQrApi(request, env,roleDispatch);
  // Evergreen 12 Nov 2026 (CL2-072/CL2-249): the settings only. The page reads its catalogue from the boot, so repeating
  // about 570 KB of it here made a settings refresh after a write-in conflict download the whole catalogue again.
  if (m === "GET" && path === "/api/public") { const state = await loadSiteState(env); return apiJson({ settings: generalSettingsDto(state.settings), now: now() }); }
  // .82: the private request intake needs no session: the requester holds a case id and code (community-privacy-intake.ts)
  if (path === "/api/privacy/config" || path === "/api/privacy/requests" || path.startsWith("/api/privacy/requests/")) return handlePrivacyIntake(request, env, path);
  if(m==='POST' && path==='/api/me/erasure'){
    const body=await readJson(request),operationId=typeof body?.operationId==='string'?body.operationId:'';
    const response=await requestServingErasure(env,request,operationId);
    if(response.status===202)waitUntil(()=>(async()=>{if(env.PRIVACY_ERASURE_ATTEMPT_DISCIPLINE!==undefined&&env.PRIVACY_ERASURE_ATTEMPT_DISCIPLINE!=='false'){const {continueSiteServingErasure}=await import('./privacy-serving-jobs');await continueSiteServingErasure(env,operationId);return;}const proof=await readErasureProof(env,operationId);if(proof){const {continueServingErasure}=await import('./privacy-serving-erase');await continueServingErasure(env,proof);}})().catch(e=>console.error('privacy erasure continuation failed',errorRef(e))));
    return response;
  }
  if(m==='POST' && path==='/api/me/erasure/status'){if(!sameOrigin(request)||request.headers.get('X-Olympus')!==PAGE_VERSION)return apiJson({error:'bad_origin'},403);const body=await readJson(request);const status=await erasureRequestStatus(env,request,typeof body?.operationId==='string'?body.operationId:'',typeof body?.statusToken==='string'?body.statusToken:undefined);return status?apiJson(status):apiJson({error:'not_found'},404);}
  const decisionOrigin=membershipDecisionOrigin(request);
  let decisionAuth:Awaited<ReturnType<typeof authenticateMembershipDecision>>=null;
  try{if(decisionOrigin)decisionAuth=await authenticateMembershipDecision(decisionOrigin,env);}catch(e){if(e instanceof MembershipDecisionForbidden)return apiJson({error:'forbidden',message:'This action requires a site administrator.'},403);if(e instanceof MembershipDecisionHeld)return apiJson({error:e.code},409);throw e;}
  const user = decisionOrigin ? decisionAuth?.user ?? null : await currentUser(env, request, raidSessionScope418(path));
  if (!user) return apiJson({ error: "signed_out", message: "You are signed out. Sign in with Discord again." }, 401);
  if (m !== "GET" && m !== "HEAD" && !sameOrigin(request)) return apiJson({ error: "bad_origin", message: "Refused: that request did not come from this page." }, 403);
  const originalSession=decisionOrigin?decisionAuth?.session??null:await readSession(env,request);if(!originalSession)return apiJson({error:'signed_out'},401);
  const userRead=user.privacyOriginalSession; if(!userRead)return apiJson({error:'signed_out'},401);assertOriginalSiteSessionRead(userRead);assertOriginalSiteSessionRead(originalSession);
  if(JSON.stringify(userRead)!==JSON.stringify(originalSession)||user.account_incarnation!==originalSession.n)return apiJson({error:'signed_out'},401);
  env=privacyBoundSiteEnv(env,originalSession);
  const admin = isSiteAdmin(env, user.discord_id);
  if (path === "/api/me/verification") {
    if (m !== "GET" && request.headers.get("X-Olympus") !== PAGE_VERSION) return apiJson({error:"page_outdated",message:"Reload this page before verifying."},409);
    const subject=Object.freeze({discordId:originalSession.u,sessionVersion:originalSession.v,expiresAt:originalSession.e,
      privacyGeneration:originalSession.g,accountIncarnation:originalSession.n,originalSession});
    const admitWrite=async():Promise<Response|null>=>{
      // Own-account admission deliberately requires no linked character, guild
      // role or addon. Keep this original session/birth/generation across awaits.
      const facts=await admittedReadAs(env,subject,'authenticatedIdentity',[
        env.DB.prepare('SELECT denied,in_server,checked_at FROM site_users WHERE discord_id=?1').bind(subject.discordId),
      ]);
      if(facts===FENCE_REFUSED)return apiJson({error:'signed_out',message:'Your sign-in changed. Sign in with Discord again.'},401);
      const rows=facts[0]?.results as {denied:number;in_server:number;checked_at:number|null}[]|undefined;
      if(!rows||rows.length!==1)return apiJson({error:'account_changed',message:'Your account state changed. Reload before verifying.'},409);
      const standing=rows[0]!;
      if(standing.denied!==0)return apiJson({error:'denied',message:DENIED_TEXT},403);
      const gone=await stillMember(env,{...user,...standing});if(gone)return gone;
      const current=await admittedReadAs(env,subject,'applicantWrite',[]);
      return current===FENCE_REFUSED?apiJson({error:'account_changed',message:'Your account state changed. Reload before verifying.'},409):null;
    };
    return handleSiteVerification242(request, env, {id:user.discord_id}, (_label, work) => waitUntil(work),admitWrite);
  }
  if (path === '/api/prime-applications') {
    if (user.denied || !user.in_server) return apiJson({error:'forbidden'},403);
    return primeReviewWebsite(request,env,user.discord_id);
  }
  if (path === '/api/raider-applications') {
    if (user.denied || !user.in_server) return apiJson({error:'forbidden'},403);
    return raiderReviewWebsite(request,env,user.discord_id);
  }
  if (path.startsWith("/api/admin/")) {
    if (!admin) return apiJson({ error: "forbidden" }, 403);
    try{if(decisionOrigin)assertMembershipDecisionOrigin(decisionOrigin,env);return await handleAdmin(request, env, path, user, waitUntil,decisionOrigin??undefined,roleDispatch);}catch(e){if(e instanceof MembershipDecisionHeld)return apiJson({error:e.code},409);throw e;}
  }
  // .56: the community modules (consolidation batches 1-8) apply their own write fence (community-context.ts).
  if (path.startsWith("/api/community/")) return handleCommunity(request, env, path);
  if (m === "GET" && path === "/api/me") return apiJson(new URL(request.url).search === '?view=seats' ? await meSeatsData(env, user) : await meData(env, user));
  if (m === "GET" && path === "/api/me/export") return exportMyData(request, env, user); // .71: the member's own copy
  if (m === "GET" && path === "/api/search") return search(env, user, new URL(request.url), admin);
  if (m === "GET" && path === "/api/leadership") return qualifiedLeadershipPage(request, env); // .114: the I-X directory, confirmed members only
  if (m === 'GET' && path === '/api/appointed-identities') return appointedIdentitiesPage(request, env);
  if (m === "GET" && path === "/api/news") return newsPage(request, env); // .115: News (site-news.ts), confirmed members, behind settings.newsOn
  if (m === "GET" && path === "/api/news/editor") return handleTownCrierEditor(request, env, [], user, {});
  if (m === "GET" && path === "/api/news/editor/webhook/preview") return handleTownCrierWebhook(request,env,['preview'],user,{});
  if (m === "GET" && path === "/api/news/editor/webhook/retained") return handleTownCrierWebhook(request,env,['retained'],user,{});
  if (m === "GET" && path === "/api/resource-updates") return resourceUpdatesPage(request, env);
  if (m === "GET" && (path === "/api/board" || path.startsWith("/api/board/"))) {
    // The board shows other members' applications, so it is for members in good standing only: not denied, still in
    // Asmongold's server (checked with Discord at most hourly, as for a save), and not read by a script at speed.
    if (user.denied) return apiJson({ error: "denied", message: DENIED_TEXT }, 403);
    const rateLimitAt193280=consumeRateLimit280(`r:${user.discord_id}`,90,60);
    if (rateLimitAt193280.limited) return apiJson({ error: "slow_down", message: "Too many pages in one minute. Wait a moment, then carry on." }, 429,rateLimitHeaders280(rateLimitAt193280));
    const gone = await stillMember(env, user);
    if (gone) return gone;
    if (!(await portalAuthority370(env,user.discord_id)).officer) return apiJson({error:"forbidden"},403);
    let role = "";
    try {
      role = path === "/api/board" ? "" : decodeURIComponent(path.slice("/api/board/".length));
    } catch {
      return apiJson({ error: "not_found", message: "There is no such role." }, 404);
    }
    return role ? boardRole(env, user, role, new URL(request.url).searchParams) : boardSummary(env, user);
  }

  // Everything below changes something.
  if (user.denied) return apiJson({ error: "denied", message: DENIED_TEXT }, 403);
  // A page loaded before .43 would save an application without the grid, and write-ins with the old roles (its full
  // list replaces the new one): it is told to reload instead.
  if (request.headers.get("X-Olympus") !== PAGE_VERSION) {
    return apiJson({ error: "reload", message: "The site has been updated since this page was opened. Reload the page, then try again." }, 409);
  }
  const applicationWrite = path === '/api/application' && (m === 'PUT' || m === 'DELETE');
  const editorProof = applicationWrite ? request.headers.get('X-Olympus-Application-Editor') : null;
  // Require the original view proof on browser writes, including older open tabs.
  // Callers without fetch metadata can still use the session-authenticated API directly.
  if (applicationWrite && (editorProof !== null || request.headers.has('Sec-Fetch-Site')) &&
    (!editorProof || !/^[A-Za-z0-9_-]{43}$/.test(editorProof) ||
      !await verify(env.COOKIE_SECRET, APPLICATION_EDITOR_PURPOSE, applicationEditorValue(user), editorProof))) {
    return apiJson({ error: 'application_editor_changed', message: 'This form belongs to a different sign-in. Open the application again under the account you want to use.' }, 409);
  }
  // Board votes come one click at a time, so they get a roomier limit of their own.
  const vote = m === "PUT" && path === "/api/board/vote";
  const rateLimitAt223280=consumeRateLimit280(`${vote ? "b" : "w"}:${user.discord_id}`,vote ? 120 : 30,60);
  if (rateLimitAt223280.limited) {
    return apiJson({ error: "slow_down", message: vote ? "Too many votes in one minute. Wait a moment, then carry on." : "Too many saves in one minute. Wait a moment, then try again." }, 429,rateLimitHeaders280(rateLimitAt223280));
  }
  const body = await readJson(request);
  if (body === null) return apiJson({ error: "bad_request", message: "That request could not be read." }, 400);
  const gone = await stillMember(env, user);
  if (gone) return gone;
  if (m === "POST" && ["/api/news/editor", "/api/news/editor/update", "/api/news/editor/delete"].includes(path)) {
    const sub = path.slice("/api/news/editor".length).replace(/^\//, "");
    return handleTownCrierEditor(request, env, sub ? [sub] : [], user, body);
  }
  if(m==='POST'&&['/api/news/editor/webhook/publish','/api/news/editor/webhook/revoke','/api/news/editor/webhook/reconcile'].includes(path))return handleTownCrierWebhook(request,env,[path.slice('/api/news/editor/webhook/'.length)],user,body);
  if (m === "PUT" && path === "/api/application") return saveApplication(env, user, body);
  if (m === "DELETE" && path === "/api/application") return withdrawApplication(env, user, editorProof === null ? undefined : body.editToken ?? null);
  if ((vote || (m === "PUT" && path === "/api/votes")) && !(await portalAuthority370(env,user.discord_id)).officer) return apiJson({error:"forbidden"},403);
  if (m === "PUT" && path === "/api/votes") return saveVotes(env, user, body);
  if (vote) return saveBoardVote(env, user, body);
  if (m === "PUT" && path === "/api/friends") return saveFriends(env, user, body);
  if (m === "PUT" && path === "/api/reserved") return saveReserved(env, user, body);
  return apiJson({ error: "not_found" }, 404);
}

// ---------- reading ----------

export function publicUser(env: Env, u: SiteUser, admin: boolean) {
  return {
    id: u.discord_id,
    username: u.username,
    displayName: u.global_name,
    nick: u.nick,
    avatarUrl: avatarUrl(env, u.discord_id, u.avatar),
    accountCreated: u.account_created,
    serverJoined: u.server_joined,
    isAdmin: admin,
  };
}

/**
 * What a member sees of a reserved name. Whether it was approved is the admin's private list, so "claimed" and
 * "approved" both read "saved". A queued name follows its invite: "queued" only while that invite is still live, "in
 * the guild" once it was accepted, and "ended" when it ended without them (declined, cancelled, gave up), which also
 * lets them take the name off their list again.
 */
export function shownReserved(status: string, queueStatus: string | null): "saved" | "queued" | "in_guild" | "ended" {
  if (status === "in_guild") return "in_guild";
  if (status !== "queued") return "saved";
  if (queueStatus === "queued" || queueStatus === "written" || queueStatus === "invited") return "queued";
  return queueStatus === "joined" ? "in_guild" : "ended";
}
type ReservedRow = { id: number; name: string; name_key: string; status: string; queueStatus: string | null };
const myReservedStatement = (env: Env, id: string) =>
  env.DB.prepare(
    `SELECT r.id, r.name, r.name_key, r.status, q.status AS queueStatus
       FROM site_reserved r LEFT JOIN invite_queue q ON q.id = r.queue_id
      WHERE r.owner_id = ?1 AND r.status <> 'released' ORDER BY r.id`,
  )
    .bind(id);
const myReserved = (env: Env, id: string) => myReservedStatement(env, id).all<ReservedRow>();
const reservedOut = (rows: ReservedRow[]) => rows.map((r) => ({ id: r.id, name: r.name, status: shownReserved(r.status, r.queueStatus) }));

/** A role members vote on and write people in for: neither appointed nor chosen without a public vote. */
const boardOpenFor = (s: SiteSettings, key: string) => !isAppointed(s, key) && !isNoVote(s, key);

/** Same original authenticated /api/me entry; no new session cache or raw-DB route. */
export async function meSeatsData(env: Env, user: SiteUser) {
  const seatInfo = user.denied ? null : await guildSeats(env, now(), user.discord_id);
  return { signedIn: true, now: now(), user: { id: user.discord_id }, denied: !!user.denied,
    seats: seatInfo && memberSeats(env, seatInfo.seats),
    myQueue: seatInfo && seatInfo.seats.full ? seatInfo.places.map(({ name, position }) => ({ name, position })) : [] };
}

/** The account's own data for the boot and /api/me. The page's catalogue (meta) is no longer part of it: since
 * Evergreen 12 Nov 2026 (CL2-072) it rides in the page's boot data only (site.ts), because no page code reads it from
 * /api/me. */
export async function meData(env: Env, user: SiteUser, settings?: SiteSettings, ruleset?: RulesetSnapshot) {
  return (await meDataWithState(env, user, settings, ruleset)).dto;
}

/** The same answer as meData, for the configured (old Floor) serving wrapper only (owner ruling of 14 Nov 2026, "Fix it
 * now"). That wrapper admits the account's reads only as dfca7a2 issued them: one at a time, in one fixed order, each
 * with its original method (privacy-serving-site-me.ts groups()). It refuses a batch of more than three statements and
 * a second read while one is running, so the shared batch of meDataWithState held every full /api/me there. Native
 * serving, the ordinary /api/me route and the page boot never call this. */
export async function meDataInOriginalOrder(env: Env, user: SiteUser) {
  return (await meDataWithState(env, user, undefined, undefined, true)).dto;
}

type MeSeatInfo = Awaited<ReturnType<typeof guildSeats>> | null;
/** dfca7a2's reading order: settings, application (first), votes, friends, reserved, nominated-for, board votes, the
 * seat batch, the two office authority reads one after the other (each may repeat its own read once after its crypto),
 * the editor proof, and the rename hold (first). Entry i of the answer holds the rows of `reads[i]`, so the caller
 * reads them exactly as it reads the batch. */
async function meReadsInOriginalOrder(env: Env, user: SiteUser, reads: D1PreparedStatement[]): Promise<[Array<{ results: unknown[] }>, MeSeatInfo, boolean, boolean, string | undefined]> {
  const id = user.discord_id;
  const all = async (i: number) => ({ results: (await reads[i].all()).results as unknown[] });
  const first = async (i: number) => { const row = await reads[i].first(); return { results: row ? [row as unknown] : [] }; };
  const out: Array<{ results: unknown[] }> = [];
  if (reads.length > 7) out[7] = await all(7);
  out[0] = await first(0);
  for (const i of [1, 2, 3, 4, 5]) out[i] = await all(i);
  const seatInfo = user.denied ? null : await guildSeats(env, now(), id);
  const streamShield = user.denied ? false : await canUseStreamShield(env, id);
  const townCrier = user.denied ? false : await canEditTownCrier(env, id);
  const editorProof = user.denied ? undefined : await sign(env.COOKIE_SECRET, APPLICATION_EDITOR_PURPOSE, applicationEditorValue(user));
  out[6] = await first(6);
  return [out, seatInfo, streamShield, townCrier, editorProof];
}

/** The same reading as meData, plus the resolved settings and ruleset it used, so the boot can describe the same state.
 * Evergreen 12 Nov 2026 (CL2-073): the account's own rows (and the settings, when the caller has none) are read in ONE
 * batch instead of eight sequential round trips; the seat state, the two office authority reads and the editor proof
 * run beside it. Every read is unchanged in its SQL and in what it binds; only the waiting is shared. The office
 * authority reads (site-appointed-identities.ts) keep their own captured predicates and are not merged into the batch. */
export async function meDataWithState(env: Env, user: SiteUser, settings?: SiteSettings, ruleset?: RulesetSnapshot, originalOrder = false) {
  const id = user.discord_id;
  const roleRead = !user.denied && user.in_server === 1 ? portalAuthority370(env,id) : null;
  const known = settings && ruleset ? { settings, ruleset } : null;
  const reads = [
    env.DB.prepare("SELECT * FROM site_applications WHERE discord_id = ?1").bind(id),
    env.DB.prepare(
      "SELECT ballot, slot, nominee_kind AS kind, nominee_key AS key, nominee_label AS label, reason FROM site_votes WHERE voter_id = ?1 ORDER BY ballot, slot",
    ).bind(id),
    env.DB.prepare(
      "SELECT friend_kind AS kind, friend_key AS key, friend_label AS label, note FROM site_friends WHERE owner_id = ?1 ORDER BY created_at, friend_label",
    ).bind(id),
    myReservedStatement(env, id),
    // The roles other members wrote this account in for (roles only: never who, never how many). The Home page tells
    // them, so someone put forward for a role can apply for it and be on the voting board.
    env.DB.prepare(
      `SELECT DISTINCT v.ballot FROM site_votes v JOIN site_users u ON u.discord_id = v.voter_id AND u.denied = 0
      WHERE v.nominee_kind = 'discord' AND v.nominee_key = ?1 AND v.voter_id <> ?1`,
    ).bind(id),
    // Votes on an appointed role's board, or on a role now chosen without a public vote, no longer count as "voted on":
    // that board is closed.
    env.DB.prepare(MY_BOARD_VOTES).bind(id),
    // .114: a rename Blizzard required asks the member to apply again; the same read as rename-review.ts openRenameHold.
    env.DB.prepare("SELECT old_name, new_name, decided_at FROM rename_holds WHERE discord_id = ?1 AND state = 'reapply' ORDER BY decided_at DESC LIMIT 1").bind(id),
    ...(known ? [] : [env.DB.prepare(SITE_STATE_SQL)]),
  ];
  // .115 (item B): one guarded batch; the viewer's own rows only; times rounded to the hour (guild-seats.ts memberSeats).
  // A denied account gets neither. The signed-out boot and /api/public carry no seat state.
  // originalOrder: the configured serving wrapper's sequence (meReadsInOriginalOrder above); everything else batches.
  const [results, seatInfo, streamShield, townCrier, editorProof] = originalOrder ? await meReadsInOriginalOrder(env, user, reads) : await Promise.all([
    env.DB.batch(reads),
    user.denied ? null : guildSeats(env, now(), id),
    user.denied ? false : canUseStreamShield(env, id),
    user.denied ? false : canEditTownCrier(env, id),
    user.denied ? undefined : sign(env.COOKIE_SECRET, APPLICATION_EDITOR_PURPOSE, applicationEditorValue(user)),
  ]);
  const rows = <T,>(i: number) => (results[i]?.results ?? []) as T[];
  const state = known ?? await siteStateFrom(env, rows<{ key: string; value: string }>(7));
  const s = state.settings;
  const app = rows<AppRow>(0)[0] ?? null;
  const board = rows<{ rk: string; n: number }>(5);
  const boardVotes = board.filter((r) => boardOpenFor(s, r.rk)).reduce((n, r) => n + r.n, 0);
  const hold = rows<{ old_name: string; new_name: string; decided_at: number }>(6)[0] ?? null;
  const admin = isSiteAdmin(env, id);
  const portal = await roleRead;
  const dto = {
    signedIn: true,
    inServer: user.in_server === 1,
    now: now(),
    user: { ...publicUser(env, user, admin),
      canUseStreamShield: !user.denied && streamShield,
      canVote: !!portal?.officer,
      canEditTownCrier: !user.denied && (townCrier || !!portal?.council) },
    denied: !!user.denied,
    deniedText: user.denied ? DENIED_TEXT : undefined,
    settings: generalSettingsDto(s),
    applicationEditorProof: editorProof,
    application: app ? await ownApplicationOut219(app) : null,
    votes: rows<{ ballot: string; slot: number; kind: string; key: string; label: string; reason: string | null }>(1),
    boardVotes,
    nominatedFor: user.denied ? [] : rows<{ ballot: string }>(4).map((r) => r.ballot).filter((b) => ballotOf(b) && boardOpenFor(s, b)),
    friends: rows<{ kind: string; key: string; label: string; note: string | null }>(2),
    reserved: reservedOut(rows<ReservedRow>(3)),
    reapply: hold ? { from: hold.old_name, to: hold.new_name, decidedAt: hold.decided_at } : null,
    seats: seatInfo && memberSeats(env, seatInfo.seats),
    myQueue: seatInfo && seatInfo.seats.full ? seatInfo.places.map(({ name, position }) => ({ name, position })) : [],
  };
  return { dto, settings: s, ruleset: state.ruleset };
}

// ---------- the application ----------

async function ownApplicationOut219(a: AppRow) {
  return { ...appOut(a), editToken: await applicationEditToken219(a) };
}

type Fail = { error: string; field: string; message: string };
const fail = (field: string, message: string): Fail => ({ error: "invalid", field, message });
const bad = (f: Fail) => apiJson(f, 400);
function applicationEditWhere219(firstParam: number, prefix = ''): string {
  return APPLICATION_EDIT_FIELDS_219.map((key, index) => {
    const column = prefix + key;
    // Staff status transitions between the two open states are independent of applicant edits.
    const value = key === 'status' ? `CASE WHEN ${column} = 'reviewing' THEN 'submitted' ELSE ${column} END` : column;
    return `${value} IS ?${firstParam + index}`;
  }).join(' AND ');
}

export interface ValidApp {
  position: string;
  class_lead: string | null;
  backup1: string | null;
  backup2: string | null;
  fallback: number;
  character: string | null;
  char_key: string | null;
  class: string;
  role: string;
  region: string;
  avail: string;
  avail_tz: string | null;
  fit_na: number;
  fit_eu: number;
  board: boolean; // an application naming a voted leadership role, whose applicant agreed to the board (required for those)
  answers: string; // JSON
}

export function validateApplication(body: Record<string, unknown>, selfId: string, appointed: Record<string, string> = {}, noVote: readonly string[] = [], siteHost = "olympus.roachcouncil.com", previousTalentBuild?: string, previousTalentBuilds?: unknown): Fail | ValidApp {
  const taken = (key: string) => isAppointed({ appointed }, key);
  const region = String(body.region ?? "");
  // A page opened before the NA/EU split may still send the old Raid Leader or Raid Assist; the region decides.
  const position = currentPosition(String(body.position ?? ""), region);
  if (!POSITION_KEYS.has(position)) return fail("position", "Choose what you are applying for.");
  let classLead: string | null = null;
  if (position === "class_lead") {
    classLead = String(body.classLead ?? "");
    if (!CLASS_KEY_SET.has(classLead)) return fail("classLead", "Choose the class you would lead.");
  }
  const first = roleKeyOf(position, classLead);
  if (taken(first)) {
    return position === "class_lead"
      ? fail("classLead", `${roleLabel(first)} has been appointed (${generalAppointmentLabel(appointed[recordedAppointmentKey283({appointed},first)??first])}): choose another class.`)
      : fail("position", `${roleLabel(first)} has been appointed (${generalAppointmentLabel(appointed[recordedAppointmentKey283({appointed},first)??first])}): choose another first choice.`);
  }

  // Up to two backups, in order: roles they would also take if the first choice goes to someone else.
  const rawBackups = Array.isArray(body.backups) ? body.backups.map((b) => String(b ?? "")).filter(Boolean) : [];
  if (rawBackups.length > LIMITS.backups) return fail("backups", `At most ${LIMITS.backups} backup choices.`);
  const backups: string[] = [];
  for (const key of rawBackups) {
    const c = choiceOf(key);
    if (!c) return fail("backups", "One of the backup choices does not exist.");
    if (key === first) return fail("backups", "A backup choice is the same as your first choice.");
    if (backups.includes(key)) return fail("backups", "The two backup choices are the same.");
    if (taken(key)) return fail("backups", `${c.label} has been appointed (${generalAppointmentLabel(appointed[recordedAppointmentKey283({appointed},key)??key])}): choose another backup, or none.`);
    backups.push(key);
  }
  // Any leadership choice brings the leadership questions; only one that is voted on brings the board (.45: a role
  // chosen without a public vote has no board, so an application naming only such roles stays with the leadership).
  const rawAnswers199 = body.answers && typeof body.answers === 'object' && !Array.isArray(body.answers) ? body.answers as Record<string, unknown> : {};
  const intent199 = validateApplicationIntent199(Object.hasOwn(body, 'applicationTrack') ? body.applicationTrack : rawAnswers199.applicationTrack, Object.hasOwn(body, 'targetOffice') ? body.targetOffice : rawAnswers199.targetOffice, taken);
  if (intent199 && 'error' in intent199) return intent199;
  const officeLeadership199 = intent199?.applicationTrack === 'officer' || intent199?.applicationTrack === 'high_council';
  if (officeLeadership199 && !applicationRoleKeys199(intent199.targetOffice).includes(first)) return fail('targetOffice', 'Your selected office must match the role being submitted for review.');
  if (officeLeadership199 && !isLeadership(position)) return fail('position', 'Choose a leadership review role for your Council or Officer office request.');
  if (intent199 && !officeLeadership199 && position !== (intent199.applicationTrack === 'raider' ? 'raider' : 'member')) return fail('position', 'Non-office tracks must match their membership or Raider application choice.');
  const leading = officeLeadership199 || isLeadership(position) || backups.some((k) => choiceOf(k)?.leadership);
  const voted = [first, ...backups].some((k) => choiceOf(k)?.leadership && !isNoVote({ noVote }, k));

  const name = parseCharacterName(body.character);
  if ("error" in name) return fail("firstName", name.error);
  const character = name.name, charKey = name.key;
  const cls = String(body.class ?? "");
  if (!CLASS_KEY_SET.has(cls) && cls !== "undecided") return fail("class", "Choose the class you plan to play, or “undecided”.");
  const role = String(body.role ?? "");
  if (!ROLE_KEYS.has(role)) return fail("role", "Choose the role you plan to play.");
  if (!REGION_KEYS.has(region)) return fail("region", "Choose where you play from.");

  // When they can play: the grid, as 168 UTC hours. At least one block of three hours.
  const avail = String(body.avail ?? "").toLowerCase();
  const bits = AVAIL_HEX.test(avail) ? availBits(avail) : null;
  if (!bits) return fail("avail", "Mark the times you can play on the grid.");
  if (bits.filter(Boolean).length < 3) return fail("avail", "Mark at least one block of time you can usually play.");
  const availTz = cleanTimeZone(body.availTz);
  if (!availTz) return fail('availTz', 'Choose the time zone for your weekly availability.');

  const raw = (body.answers ?? {}) as Record<string, unknown>;
  const answers: Record<string, unknown> = {};
  const level = raw.characterLevel;
  if (typeof level !== 'number' || !Number.isInteger(level) || level < 1 || level > 60) return fail('characterLevel', 'Enter a character level from 1 to 60.');
  // .372. Leading is a preference on a regular membership application. Older forms only sent raidInterest.
  if (typeof raw.raidInterest !== 'boolean' || typeof raw.raidPings !== 'boolean' ||
      raw.raidLeading !== undefined && typeof raw.raidLeading !== 'boolean' ||
      (raw.raidPings || raw.raidLeading) && !raw.raidInterest)
    return fail('raidInterest', 'Choose membership only, membership and raiding, or membership and raid leading. Raid alerts are optional.');
  answers.characterLevel = level;
  answers.raidInterest = raw.raidInterest;
  answers.raidLeading = raw.raidLeading === true;
  answers.raidPings = raw.raidPings;
  if (intent199) {
    answers.applicationTrack = intent199.applicationTrack;
    answers.targetOffice = intent199.targetOffice;
  }
  for (const q of QUESTIONS) {
    if (q.leadership && !leading) continue;
    if (q.key === "talentBuild") {
      const build = talentBuildAttachment(raw.talentBuild, siteHost);
      // An unchanged stored historical attachment is opaque evidence. It must not block an
      // unrelated application edit, and is never revalidated as a current calculator build.
      // previousTalentBuild comes only from the original own application read below.
      const retained = !build ? unchangedHistoricalTalentBuild(raw.talentBuild, previousTalentBuild, cls) : null;
      if (retained) { answers.talentBuild = retained; continue; }
      if (!build || build.className && build.className !== body.class) return fail("talentBuild", "Attach a valid current calculator build for your selected class, or leave the field empty.");
      if (build.code) answers.talentBuild = build.code;
      continue;
    }
    if (q.key === "logs") {
      const link = parseLink(raw.logs);
      if (typeof link !== "string") return fail("logs", link.error);
      if (link) answers.logs = link;
      continue;
    }
    const text = cleanText(raw[q.key], q.max, q.long);
    const min = q.long ? 10 : 2;
    if (q.required && Array.from(text).length < min) {
      return fail(q.key, q.long ? `“${q.label}” needs an answer (at least ${min} characters).` : `“${q.label}” needs an answer.`);
    }
    if (text) answers[q.key] = text;
  }
  // .197: only declared application characters, never an inferred verified roster or profile.
  // The previous collection comes exclusively from this account's admitted application read.
  const talentBuilds = applicationTalentBuilds(raw.talentBuilds, { character, className: cls, siteHost, previous: previousTalentBuilds }, parseCharacterName);
  if (!talentBuilds) return fail("talentBuilds", "Use at most three named application characters with distinct names and current level30/60 builds matching each class. Retain an older code only unchanged on its original character.");
  if (talentBuilds.characters.length) answers.talentBuilds = talentBuilds;
  if (raw.specialization !== undefined && raw.specialization !== "") {
    if (typeof raw.specialization !== "string" || !APPLICATION_SPECS_219[cls]?.some(spec => spec.key === raw.specialization)) return fail("specialization", "Choose a specialization for your selected class, or leave it undecided.");
    answers.specialization = raw.specialization;
  }
  if (leading) {
    const hours = String(raw.hours ?? "");
    if (!HOUR_KEYS.has(hours)) return fail("hours", "Say how many hours a week you can give the role.");
    answers.hours = hours;
  }
  const voice = String(raw.voice ?? "");
  if (!VOICE_KEYS.has(voice)) return fail("voice", "Say whether you can use voice chat.");
  answers.voice = voice;

  // The professions they plan to take on their main (optional): Forever's own, at most two primary ones.
  const profIn = raw.professions === undefined || raw.professions === null ? [] : raw.professions;
  if (!Array.isArray(profIn) || profIn.length > PROFESSIONS.length) return fail("professions", "Those professions could not be read. Choose them again.");
  const profs = new Set<string>();
  for (const k of profIn) {
    const p = professionOf(String(k ?? ""));
    if (!p) return fail("professions", "One of those professions is not in Forever. Choose them again.");
    profs.add(p.key);
  }
  if (PROFESSIONS.filter((p) => p.kind === "primary" && profs.has(p.key)).length > LIMITS.primaryProfessions) {
    return fail("professions", `At most ${LIMITS.primaryProfessions} primary professions: that is all one character can learn. Cooking, First Aid and Fishing come on top.`);
  }
  if (profs.size) answers.professions = PROFESSIONS.filter((p) => profs.has(p.key)).map((p) => p.key);

  const refsIn = Array.isArray(raw.references) ? raw.references : [];
  if (refsIn.length > LIMITS.references) return fail("references", `At most ${LIMITS.references} references.`);
  const refs: Pick[] = [];
  for (const r of refsIn) {
    const p = parsePick(r);
    if ("error" in p) return fail("references", p.error);
    if (p.kind === "discord" && p.key === selfId) return fail("references", "You cannot be your own reference.");
    if (!refs.some((x) => x.kind === p.kind && x.key === p.key)) refs.push(p);
  }
  if (refs.length) answers.references = refs;
  // Voted leadership roles put their applications on the board, and the form asks for that in so many words.
  if (voted && body.board !== true) return fail("board", "A leadership role you chose is voted on: tick the box to agree to your application being shown on the voting board (or keep it ticked) and save again, or choose only roles that are not voted on.");
  if (body.ack !== true) return fail("ack", "Tick the box to confirm you have read the warning about joke and abusive applications.");
  // Portrait publication is a separate, optional current request choice. A prior
  // board_at or a client answers field cannot supply this server-managed flag.
  if (body.boardPortrait !== undefined && typeof body.boardPortrait !== "boolean") return fail("boardPortrait", "Choose whether to show your Discord profile picture, then save again.");
  answers.boardPortraitOptIn = voted && body.board === true && body.boardPortrait === true;
  if (body.boardTalentBuilds !== undefined && typeof body.boardTalentBuilds !== "boolean") return fail("boardTalentBuilds", "Choose separately whether to share the named character builds on the voting board.");
  const shareTalentBuilds = voted && body.board === true && body.boardTalentBuilds === true;
  if (shareTalentBuilds && !sharedApplicationTalentBuilds(talentBuilds, true, { character, className: cls, siteHost }, parseCharacterName).length) return fail("talentBuilds", "Only current level30/60 character builds can be shared. Replace retained historical codes or leave build sharing unchecked.");
  answers.boardTalentBuildsOptIn = shareTalentBuilds;
  if (body.boardApplicationIntent !== undefined && typeof body.boardApplicationIntent !== 'boolean') return fail('boardApplicationIntent', 'Confirm whether your application track and target office may appear on the voting board.');
  answers.boardApplicationIntentOptIn = !!intent199 && voted && body.board === true && body.boardApplicationIntent === true;
  answers.ackAt = now();
  const fit = fitFromBits(bits);

  return {
    position,
    class_lead: classLead,
    backup1: backups[0] ?? null,
    backup2: backups[1] ?? null,
    fallback: body.fallback === false ? 0 : 1,
    character,
    char_key: charKey,
    class: cls,
    role,
    region,
    avail,
    avail_tz: availTz,
    fit_na: fit.na,
    fit_eu: fit.eu,
    board: voted,
    answers: JSON.stringify(answers),
  };
}

// The signed-in applicant may control future alerts after acceptance. Only
// these two fields can change. Preserve the exact decision and review dates.
async function saveRaidAlerts370(env:Env,user:{discord_id:string},body:Record<string,unknown>) {
  if (body.raidAlertsOnly !== true || typeof body.raidPings !== 'boolean' || Object.keys(body).sort().join(',') !== 'editToken,raidAlertsOnly,raidPings')
    return bad(fail('raidPings','Change only your raid notification preference.'));
  const current = () => env.DB.prepare('SELECT * FROM site_applications WHERE discord_id=?1').bind(user.discord_id).first<AppRow>();
  const stale = () => apiJson({error:'application_changed',message:'Open your application again to check the current alert setting.'},409);
  const a = await current();
  if (!a || a.status !== 'accepted' || !await matchesApplicationEditToken219(a,body.editToken)) return stale();
  if (parseAnswers(a.answers).raidPings === body.raidPings) return apiJson({ok:true,application:await ownApplicationOut219(a)});
  const result = await env.DB.prepare(
    "UPDATE site_applications SET answers = json_set(answers, '$.raidPings',json(?4),'$.raidPingsAt',CASE WHEN ?4='true' THEN unixepoch() END) " +
    "WHERE discord_id=?1 AND answers=?2 AND updated_at=?3 AND status='accepted' AND json_valid(answers) AND json_type(answers)='object' " +
    "AND NOT EXISTS (SELECT 1 FROM json_each(site_applications.answers) WHERE key IN ('raidPings','raidPingsAt') GROUP BY key HAVING COUNT(*)>1)"
  ).bind(user.discord_id,a.answers,a.updated_at,JSON.stringify(body.raidPings)).run();
  if (result.meta.changes!==1) return stale();
  const row=await current();
  if (!row || row.status!=='accepted' || parseAnswers(row.answers).raidPings!==body.raidPings) return stale();
  return apiJson({ok:true,application:await ownApplicationOut219(row)});
}

export interface ApplicationWriteReceipt {
  commit(statement: D1PreparedStatement, audit: 'site.application_submitted' | 'site.application_updated' | 'site.application_withdrawn'): Promise<D1Result>;
}
export async function saveApplication(env: Env, user: {discord_id:string}, body: Record<string, unknown>, receipt?: ApplicationWriteReceipt): Promise<Response> {
  if (!receipt && Object.hasOwn(body, 'raidAlertsOnly')) return saveRaidAlerts370(env,user,body);
  if (Object.hasOwn(body, 'consentOnly')) return withdrawApplicationBoardConsent(env, user, body);
  const s = await loadSettings(env);
  const existing = await env.DB.prepare("SELECT * FROM site_applications WHERE discord_id = ?1").bind(user.discord_id).first<AppRow>();
  const editingOpen = openApplication219(existing);
  if (!s.applicationsOpen && !editingOpen) return apiJson({ error: "closed", message: "New applications and resubmissions are closed. Existing Submitted or Under review applications can still be edited." }, 403);
  if (existing && (existing.status === "accepted" || existing.status === "declined")) {
    return apiJson({ error: "decided", message: "Your application has already been decided, so it can no longer be changed." }, 409);
  }
  const previousAnswers = existing ? parseAnswers(existing.answers) : {};
  const sentAnswers199 = body.answers && typeof body.answers === 'object' && !Array.isArray(body.answers) ? body.answers as Record<string, unknown> : {};
  // .370. Raiding is a preference on a regular Member application. Old
  // tabs, role links and forged form bodies cannot reopen other tracks.
  if (body.position !== 'member' || body.applicationTrack !== 'member' || body.targetOffice != null ||
      body.classLead != null || body.backups != null && (!Array.isArray(body.backups) || body.backups.length) ||
      sentAnswers199.applicationTrack != null && sentAnswers199.applicationTrack !== 'member' || sentAnswers199.targetOffice != null ||
      body.board === true) return apiJson({error:'membership_only',field:'raidInterest',
        message:'Apply for regular membership. You can also indicate interest in joining or leading raids.'},403);
  const retainedChoices = editingOpen && existing ? choicesOf(existing) : [];
  // A pre-.219 tab must reload before editing an existing record. An absent
  // token cannot prove which answers the applicant actually opened.
  if (existing && !Object.hasOwn(body,'editToken')) return apiJson({error:'stale_application',message:'Reload your application before editing it. Your saved answers remain unchanged.'},409);
  if (Object.hasOwn(body, 'editToken') && (existing ? !await matchesApplicationEditToken219(existing, body.editToken) : body.editToken !== null)) {
    return apiJson({ error: 'stale_application', message: 'Your application changed since this editor opened. Reload it before saving so another edit is not overwritten.' }, 409);
  }
  if (editingOpen && previousAnswers.raidLeading === true && !Object.hasOwn(sentAnswers199, 'raidLeading'))
    return apiJson({error:'stale_application',message:'Reopen the application to review your raid leading choice before saving.'},409);

  const validationAppointed = { ...s.appointed };
  for (const [key,value] of Object.entries(s.appointed)) {
    if (retainedChoices.some(choice => isAppointed({appointed:{[key]:value}},choice))) delete validationAppointed[key];
  }
  if (editingOpen && typeof previousAnswers.targetOffice === 'string') delete validationAppointed[previousAnswers.targetOffice];
  const validationBody = { ...body, answers: { ...sentAnswers199 } };
  // Filled retained seats are not on the current voting board. The editor
  // must never invent new publication consent just to correct private answers.
  const validationNoVote = [...new Set([...s.noVote, ...retainedChoices.filter(key => isAppointed(s,key))])];
  const storedTalent = previousAnswers.talentBuild;
  const a = validateApplication(validationBody, user.discord_id, validationAppointed, validationNoVote, env.SITE_HOST, typeof storedTalent === "string" ? storedTalent : undefined, previousAnswers.talentBuilds);
  // A page opened before a role was put to the vote hid the board box: the list it lacked comes back with the refusal,
  // so the page can show the box and the applicant tick it, without losing what they typed.
  if ("error" in a) return a.field === "board" ? apiJson({ ...a, noVote: s.noVote }, 400) : bad(a);
  const answers = JSON.parse(a.answers) as {
    applicationTrack?: string;
    targetOffice?: string | null;
    references?: Pick[];
    professions?: string[];
    [APPLICATION_OPENING_ANSWER_KEY]?: string;
  };
  if (a.position !== 'member' || a.backup1 || a.backup2 || answers.applicationTrack !== 'member' || answers.targetOffice != null)
    return apiJson({error:'membership_only',message:'Apply for regular membership only.'},403);
  let changed = false;
  if (answers.references?.length) {
    answers.references = await trustedLabels(env, answers.references);
    changed = true;
  }
  // A page from before .45 sends no professions at all (the form always sends a list, empty or not): keep the stored ones.
  const sent = (body.answers ?? {}) as Record<string, unknown>;
  if (sent.raidPings === true) {
    // A newly opted-in account never receives older dates. Keep the first
    // consent timestamp through unrelated edits in the same application.
    const since = previousAnswers.raidPingsAt;
    (answers as Record<string, unknown>).raidPingsAt = editingOpen && previousAnswers.raidPings === true &&
      typeof since === 'number' && Number.isSafeInteger(since) && since > 0 ? since : now();
    changed = true;
  }
  if (!existing && receipt) {
    answers[APPLICATION_OPENING_ANSWER_KEY] = crypto.randomUUID();
    changed = true;
  }
  const kept = existing && sent.professions === undefined ? parseAnswers(existing.answers).professions : undefined;
  if (Array.isArray(kept) && kept.length) {
    answers.professions = PROFESSIONS.filter((p) => kept.includes(p.key)).map((p) => p.key);
    changed = true;
  }
  if (existing) {
    // A reopened application is a new edit lifetime, even with identical answers in the same second.
    const opening = existing.status === 'withdrawn' ? crypto.randomUUID() : storedApplicationOpening(existing.answers);
    if (opening) {
      answers[APPLICATION_OPENING_ANSWER_KEY] = opening;
      changed = true;
    }
  }
  if (changed) a.answers = JSON.stringify(answers);
  const t = now();
  const expectedValues = existing ? applicationEditValues219(existing) : APPLICATION_EDIT_FIELDS_219.map(() => null);
  const original = `((?40=1 AND EXISTS(SELECT 1 FROM site_applications WHERE discord_id=?1 AND ${applicationEditWhere219(21)})) OR (?40=0 AND NOT EXISTS(SELECT 1 FROM site_applications WHERE discord_id=?1)))`;
  // Master QA, 28 Oct 2026: a settings pause can commit during the awaited
  // reference lookup. Admit both inserts and edits against the live switches
  // in this statement, preserving the settings parser's exact boolean rules.
  // board_at keeps the first time they agreed; an application with no voted leadership role left has nothing on the board.
  const statement = env.DB.prepare(
    `INSERT INTO site_applications (discord_id, position, class_lead, backup1, backup2, fallback, character, char_key, class, role, region, avail, avail_tz, fit_na, fit_eu, board_at, answers, status, created_at, updated_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, CASE WHEN ?16 = 1 THEN ?18 END, ?17, 'submitted', ?18, ?18
     WHERE ${original} AND (EXISTS(SELECT 1 FROM site_applications WHERE discord_id=?1 AND status IN('submitted','reviewing')) OR COALESCE((SELECT value FROM site_settings WHERE key='applicationsOpen'), '1') IN ('1', 'true'))
       AND (?19 <> 'patron' OR (SELECT value FROM site_settings WHERE key='royalWritsOn') = '1' OR ?20=1)
     ON CONFLICT(discord_id) DO UPDATE SET position = ?2, class_lead = ?3, backup1 = ?4, backup2 = ?5, fallback = ?6, character = ?7, char_key = ?8,
       class = ?9, role = ?10, region = ?11, avail = ?12, avail_tz = ?13, fit_na = ?14, fit_eu = ?15,
       board_at = CASE WHEN ?16 = 1 THEN COALESCE(site_applications.board_at, ?18) END, answers = ?17, updated_at = ?18,
       status = CASE WHEN site_applications.status = 'withdrawn' THEN 'submitted' ELSE site_applications.status END
     WHERE site_applications.status NOT IN ('accepted','declined') AND ${existing ? applicationEditWhere219(21, 'site_applications.') : '0'}`,
  )
    .bind(user.discord_id, a.position, a.class_lead, a.backup1, a.backup2, a.fallback, a.character, a.char_key, a.class, a.role, a.region, a.avail, a.avail_tz, a.fit_na, a.fit_eu, a.board ? 1 : 0, a.answers, t, answers.applicationTrack ?? '', 0, ...expectedValues, existing ? 1 : 0);
  const saved = receipt ? await receipt.commit(statement,existing ? 'site.application_updated' : 'site.application_submitted') : await statement.run();
  // .114 (Codex, log 19:56 UTC): a decision that landed while this save was being prepared (the read above, the reference
  // labels) wins: the decided application is not overwritten with answers nobody reviewed, and the member is told so.
  // A rename hold's approval relies on the accepted application being the one the member submitted (rename-review.ts).
  if (!saved.meta.changes) {
    const current = await env.DB.prepare(`SELECT
      (SELECT status FROM site_applications WHERE discord_id=?1) AS status,
      COALESCE((SELECT value FROM site_settings WHERE key='applicationsOpen'), '1') AS applications_open,
      (SELECT value FROM site_settings WHERE key='royalWritsOn') AS royal_writs_on`).bind(user.discord_id)
      .first<{ status: string | null; applications_open: string; royal_writs_on: string | null }>();
    if (current?.status === 'accepted' || current?.status === 'declined') return apiJson({ error: "decided", message: "Your application has already been decided, so it can no longer be changed." }, 409);
    if (editingOpen) return apiJson({ error: 'application_changed', message: 'Your saved application changed while this edit was pending. Reload it before saving again; your original submission and review history remain intact.' }, 409);
    if (current && !['1', 'true'].includes(current.applications_open)) return apiJson({ error: "closed", message: "Applications are closed right now. Your existing application is unchanged." }, 403);

    return apiJson({ error: 'application_changed', message: 'Application availability changed while this save was pending. Nothing was saved. Reload the page before editing again.' }, 409);
  }
  forgetBoardCounts(); // this isolate's cached board counts: the applicant sees their own change at once
  if (receipt) return apiJson({ ok: true });
  await audit(env, user.discord_id, existing ? "site.application_updated" : "site.application_submitted", undefined, { position: a.position, backups: [a.backup1, a.backup2].filter(Boolean) });
  const row = await env.DB.prepare("SELECT * FROM site_applications WHERE discord_id = ?1").bind(user.discord_id).first<AppRow>();
  return apiJson({ ok: true, application: row ? await ownApplicationOut219(row) : null });
}

/** Master QA, 29 Oct 2026: a reserved historical application may stop sharing
 * without resubmitting its role or rewriting the answers leadership reviewed.
 * The original authenticated, incarnation-bound write route supplies env/user.
 * Only this explicit envelope can bypass ordinary application edit admission. */
async function withdrawApplicationBoardConsent(env: Env, user: {discord_id:string}, body: Record<string, unknown>): Promise<Response> {
  const choices = [
    ['boardPortrait', 'boardPortraitOptIn'],
    ['boardTalentBuilds', 'boardTalentBuildsOptIn'],
    ['boardApplicationIntent', 'boardApplicationIntentOptIn'],
  ] as const;
  const selected = choices.filter(([field]) => Object.hasOwn(body, field));
  if (body.consentOnly !== true || !selected.length
    || Object.keys(body).some(key => key !== 'consentOnly' && !choices.some(([field]) => field === key))
    || selected.some(([field]) => body[field] !== false)) {
    return bad(fail('consentOnly', 'Withdraw sharing with only the selected sharing choices set to false. No application edits can be included.'));
  }
  const existing = await env.DB.prepare('SELECT * FROM site_applications WHERE discord_id = ?1').bind(user.discord_id).first<AppRow>();
  if (!existing) return apiJson({ error: 'not_found', message: 'There is no application whose sharing can be withdrawn.' }, 404);
  let answers: Record<string, unknown>;
  try {
    const value: unknown = JSON.parse(existing.answers);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    answers = value as Record<string, unknown>;
  } catch {
    return apiJson({ error: 'application_changed', message: 'The stored application could not be read. Nothing was changed; ask leadership to review it.' }, 409);
  }
  const withdrawn = selected.filter(([, stored]) => answers[stored] === true);
  // Repeated withdrawal neither changes the application time nor creates a new
  // audit event. Missing/legacy flags never imply permission to publish.
  if (!withdrawn.length) return apiJson({ ok: true, application: await ownApplicationOut219(existing) });
  // Only these closed source paths enter SQL. JSON1 changes their booleans in
  // the original text; JavaScript number conversion must not rewrite private
  // historical values elsewhere in the answers. Duplicate consent keys are
  // ambiguous between JSON1 and the reader, so that row remains unchanged.
  const changes = withdrawn.map(([, stored]) => "'$." + stored + "', json('false')").join(', ');
  const saved = await env.DB.prepare(
    'UPDATE site_applications SET answers = json_set(answers, ' + changes + '), updated_at = ?2 '
    + 'WHERE discord_id = ?1 AND answers = ?3 AND updated_at = ?4 AND status = ?5 AND board_at IS ?6 '
    + "AND NOT EXISTS (SELECT 1 FROM json_each(site_applications.answers) WHERE key IN ('boardPortraitOptIn','boardTalentBuildsOptIn','boardApplicationIntentOptIn') GROUP BY key HAVING COUNT(*) > 1)",
  ).bind(user.discord_id, now(), existing.answers, existing.updated_at, existing.status, existing.board_at).run();
  if (!saved.meta.changes) {
    return apiJson({ error: 'application_changed', message: 'Your application changed while sharing was being withdrawn. Reload it and try again.' }, 409);
  }
  forgetBoardCounts();
  await audit(env, user.discord_id, 'site.application_board_consent_withdrawn', undefined, {
    portrait: selected.some(([field]) => field === 'boardPortrait'),
    talentBuilds: selected.some(([field]) => field === 'boardTalentBuilds'),
    applicationIntent: selected.some(([field]) => field === 'boardApplicationIntent'),
  });
  const row = await env.DB.prepare('SELECT * FROM site_applications WHERE discord_id = ?1').bind(user.discord_id).first<AppRow>();
  return apiJson({ ok: true, application: row ? await ownApplicationOut219(row) : null });
}

export async function withdrawApplication(env: Env, user: {discord_id:string}, editToken?: unknown, receipt?: ApplicationWriteReceipt): Promise<Response> {
  let expected: ReturnType<typeof applicationEditValues219> | null = null;
  const changed = () => apiJson({ error: 'application_changed', message: 'Your saved application changed. Reopen it before choosing to withdraw.' }, 409);
  if (editToken !== undefined) {
    const current = await env.DB.prepare("SELECT * FROM site_applications WHERE discord_id = ?1").bind(user.discord_id).first<AppRow>();
    if (!current || !openApplication219(current) || !await matchesApplicationEditToken219(current, editToken)) return changed();
    expected = applicationEditValues219(current);
  }
  const statement = env.DB.prepare(
    "UPDATE site_applications SET status = 'withdrawn', updated_at = ?2 WHERE discord_id = ?1 AND status IN ('submitted','reviewing')" +
      (expected ? ' AND ' + applicationEditWhere219(3) : ''),
  )
    .bind(user.discord_id, now(), ...(expected ?? []));
  const r = receipt ? await receipt.commit(statement,'site.application_withdrawn') : await statement.run();
  if (!r.meta.changes) return expected ? changed() : apiJson({ error: "nothing", message: "There is no open application to withdraw." }, 409);
  forgetBoardCounts();
  if (receipt) return apiJson({ ok: true });
  await audit(env, user.discord_id, "site.application_withdrawn");
  const row = await env.DB.prepare("SELECT * FROM site_applications WHERE discord_id = ?1").bind(user.discord_id).first<AppRow>();
  return apiJson({ ok: true, application: row ? await ownApplicationOut219(row) : null });
}

/**
 * The label on a Discord pick comes from the voter's page, so it could say anything. For accounts that have signed in
 * here, the names Discord gave the site replace it; for the rest the tallies show the Discord id beside the label.
 */
async function trustedLabels<T extends Pick>(env: Env, picks: T[]): Promise<T[]> {
  const ids = [...new Set(picks.filter((p) => p.kind === "discord").map((p) => p.key))];
  if (!ids.length) return picks;
  const known = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 90) {
    const chunk = ids.slice(i, i + 90);
    const rows = await env.DB.prepare(`SELECT discord_id, username, global_name, nick FROM site_users WHERE discord_id IN (${chunk.map((_, j) => `?${j + 1}`).join(",")})`)
      .bind(...chunk)
      .all<{ discord_id: string; username: string | null; global_name: string | null; nick: string | null }>();
    for (const r of rows.results) if (r.username) known.set(r.discord_id, labelOf({ username: r.username, displayName: r.global_name, nick: r.nick }));
  }
  return picks.map((p) => (p.kind === "discord" && known.has(p.key) ? { ...p, label: known.get(p.key)! } : p));
}

// ---------- the voting board ----------

const BOARD_PAGE = 20;

/** A small, fast, deterministic hash (FNV-1a). */
function fnv(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * This member's votes on applications that are on the board now, per role (a vote on someone who has since left the
 * board is kept, and counts again if they come back, but it is not "voted on" here). `?1` is the voter.
 */
const MY_BOARD_VOTES = `SELECT v.role_key AS rk, COUNT(*) AS n FROM site_board_votes v
       JOIN site_applications a ON a.discord_id = v.candidate_id
       JOIN site_users u ON u.discord_id = v.candidate_id
      WHERE v.voter_id = ?1 AND ${ON_BOARD} AND (${ROLE_OF_FIRST} = v.role_key OR a.backup1 = v.role_key OR a.backup2 = v.role_key)
      GROUP BY v.role_key`;


/**
 * How many applicants each role has on the board, and how many of them this member has voted on. A role that is
 * appointed or chosen without a public vote shows none: it has no board, and how many applied for it is the
 * leadership's business.
 */
async function boardSummary(env: Env, user: SiteUser): Promise<Response> {
  const settings = await loadSettings(env);
  let cached = boardCountCache.value;
  if (!cached || now() - cached.at >= 30) {
    const rows = await env.DB.prepare(BOARD_COUNTS).all<{ rk: string; n: number }>();
    cached = boardCountCache.value = { at: now(), counts: new Map(rows.results.map((r) => [r.rk, r.n])) };
  }
  const mine = await env.DB.prepare(MY_BOARD_VOTES).bind(user.discord_id).all<{ rk: string; n: number }>();
  const v = new Map(mine.results.map((r) => [r.rk, r.n]));
  // A voter who is on the board themself cannot vote on their own application: "votable" leaves them out, so their
  // "voted on 4 of 24" can reach the end.
  const own = await env.DB.prepare(
    `SELECT a.position, a.class_lead, a.region, a.backup1, a.backup2 FROM site_applications a JOIN site_users u ON u.discord_id = a.discord_id WHERE a.discord_id = ?1 AND ${ON_BOARD}`,
  )
    .bind(user.discord_id)
    .first<{ position: string; class_lead: string | null; region: string | null; backup1: string | null; backup2: string | null }>();
  const self = new Set(own ? choicesOf(own) : []);
  return apiJson({
    roles: BALLOTS.map((b) => {
      if (!boardOpenFor(settings, b.key)) return { key: b.key, applicants: 0, votable: 0, voted: 0 };
      const applicants = cached!.counts.get(b.key) ?? 0;
      return { key: b.key, applicants, votable: Math.max(0, applicants - (self.has(b.key) ? 1 : 0)), voted: v.get(b.key) ?? 0 };
    }),
  });
}

/**
 * One role's applicants, 20 a page, in an order of their own for every voter: the last six digits of the applicant's
 * id through a+b*x mod a prime, with a and b from a hash of voter and role. That is a shuffle SQLite can sort and page by
 * itself: stable when the page is reloaded, different for every voter, so nobody is first for everyone. Filters: class,
 * raid evenings (NA or EU, three or more, stored at save time), and "not voted on yet". Answers are read for the page
 * being shown only.
 */
async function boardRole(env: Env, user: SiteUser, roleKey: string, q: URLSearchParams): Promise<Response> {
  const ballot = ballotOf(roleKey);
  if (!ballot) return apiJson({ error: "not_found", message: "There is no such role." }, 404);
  const settings = await loadSettings(env);
  if (isAppointed(settings, ballot.key)) return appointedRole(ballot.key, settings);
  if (isNoVote(settings, ballot.key)) return noVoteRole(ballot.key);
  const me = user.discord_id;
  const cls = q.get("class") ?? "";
  const fitWanted = q.get("fit") ?? "";
  const todo = q.get("todo") === "1";
  const offset = Math.max(0, Math.min(Number.parseInt(q.get("offset") ?? "0", 10) || 0, 1_000_000));
  // Every query binds exactly the values it names: ?1 is always the role.
  const base = `FROM site_applications a JOIN site_users u ON u.discord_id = a.discord_id WHERE ${ON_BOARD} AND ${UNDER_ROLE(1)}`;
  const myVoteSql = (k: number) => `SELECT v.vote FROM site_board_votes v WHERE v.voter_id = ?${k} AND v.candidate_id = a.discord_id AND v.role_key = ?1`;
  const args: unknown[] = [ballot.key];
  const filters: string[] = [];
  if (cls && CLASS_KEY_SET.has(cls)) {
    args.push(cls);
    filters.push(`a.class = ?${args.length}`);
  }
  if (fitWanted === "na") filters.push("a.fit_na >= 3");
  if (fitWanted === "eu") filters.push("a.fit_eu >= 3");
  let meAt = 0;
  if (todo) {
    args.push(me);
    meAt = args.length;
    filters.push(`a.discord_id <> ?${meAt} AND NOT EXISTS (${myVoteSql(meAt)})`);
  }
  const where = filters.length ? ` AND ${filters.join(" AND ")}` : "";
  const totals = await env.DB.prepare(
    `SELECT COUNT(*) AS total, SUM(CASE WHEN a.discord_id = ?2 THEN 1 ELSE 0 END) AS self, SUM(CASE WHEN EXISTS (${myVoteSql(2)}) THEN 1 ELSE 0 END) AS voted ${base}`,
  )
    .bind(ballot.key, me)
    .first<{ total: number; self: number | null; voted: number | null }>();
  const matching = where
    ? ((await env.DB.prepare(`SELECT COUNT(*) AS n ${base}${where}`).bind(...args).first<{ n: number }>())?.n ?? 0)
    : (totals?.total ?? 0);
  const seed = fnv(`${me}|${ballot.key}`);
  const mul = 1 + (seed % 1_000_002); // 1 .. P-1
  const add = fnv(`${ballot.key}|${me}`) % 1_000_003;
  const pageArgs = [...args];
  if (!meAt) {
    pageArgs.push(me);
    meAt = pageArgs.length;
  }
  const k = pageArgs.length;
  const rows = await env.DB.prepare(
    `SELECT a.discord_id, a.position, a.class_lead, a.backup1, a.backup2, a.character, a.class, a.role, a.region, a.avail, a.answers,
            u.username, u.global_name, u.nick, u.avatar, (${myVoteSql(meAt)}) AS myVote
       ${base}${where}
      ORDER BY ((CAST(substr(a.discord_id, -6) AS INTEGER) * ?${k + 1} + ?${k + 2}) % 1000003), a.discord_id
      LIMIT ${BOARD_PAGE} OFFSET ?${k + 3}`,
  )
    .bind(...pageArgs, mul, add, offset)
    .all<Record<string, unknown>>();
  return apiJson({
    role: { key: ballot.key, label: ballot.label },
    votingOpen: settings.votingOpen,
    total: totals?.total ?? 0,
    votable: (totals?.total ?? 0) - (totals?.self ?? 0), // everyone here but the voter themself
    matching,
    voted: totals?.voted ?? 0,
    offset,
    pageSize: BOARD_PAGE,
    candidates: rows.results.map((r) => {
      const id = String(r.discord_id);
      const answers = parseAnswers(r.answers as string | undefined);
      const choice = choicesOf({ position: String(r.position), class_lead: (r.class_lead as string) ?? null, region: (r.region as string) ?? null, backup1: (r.backup1 as string) ?? null, backup2: (r.backup2 as string) ?? null }).indexOf(ballot.key) + 1;
      return {
        id,
        label: labelOf({ username: (r.username as string) ?? null, displayName: (r.global_name as string) ?? null, nick: (r.nick as string) ?? null }),
        avatarUrl: answers.boardPortraitOptIn === true ? avatarUrl(env, id, (r.avatar as string) ?? null) : null,
        class: r.class ?? null,
        role: r.role ?? null,
        region: r.region ?? null,
        fit: raidFit(r.avail as string | null),
        choice, // 1 = their first choice, 2 or 3 = a backup
        // Only the written answers the application form says are shown here; logs, references and notes stay private.
        answers: Object.fromEntries(BOARD_ANSWERS.filter((k) => typeof answers[k] === "string").map((k) => [k, answers[k]])),
        applicationIntent: answers.boardApplicationIntentOptIn === true ? storedApplicationIntentDto199(answers) : null,
        talentBuilds: sharedApplicationTalentBuilds(answers.talentBuilds, answers.boardTalentBuildsOptIn, { character: typeof r.character === "string" ? r.character : null, className: typeof r.class === "string" ? r.class : "", siteHost: env.SITE_HOST }, parseCharacterName),
        myVote: Number(r.myVote ?? 0),
        self: id === me,
      };
    }),
  });
}

/** Keep the conflict and closed role public without disclosing a private account association. */
const appointedRole = (key: string, s: SiteSettings) => {
  const sourceKey = recordedAppointmentKey283(s,key);
  const appointed = generalAppointmentLabel(sourceKey ? s.appointed[sourceKey] : undefined);
  return apiJson({ error: "appointed", appointed, message: `${roleLabel(key)} has been appointed (${appointed}): there is no vote for it.` }, 409);
};
/** The answer for a role chosen without a public vote: it takes applications, but there is no board to show or vote on. */
const noVoteRole = (key: string) =>
  apiJson({ error: "no_vote", message: `${roleLabel(key)} is chosen by the guild's leadership without a public vote: there is no voting board for it.` }, 409);

async function saveBoardVote(env: Env, user: SiteUser, body: Record<string, unknown>): Promise<Response> {
  const s = await loadSettings(env);
  if (!s.votingOpen) return apiJson({ error: "closed", message: "Voting is closed right now." }, 403);
  const ballot = ballotOf(String(body.role ?? ""));
  const candidate = String(body.candidate ?? "");
  const vote = Number(body.vote);
  if (!ballot || !/^\d{17,20}$/.test(candidate) || ![1, -1, 0].includes(vote)) return apiJson({ error: "bad_request", message: "That vote could not be read." }, 400);
  if (candidate === user.discord_id) return apiJson({ error: "self", message: "You cannot vote on your own application." }, 400);
  if (vote !== 0 && isAppointed(s, ballot.key)) return appointedRole(ballot.key, s);
  if (vote !== 0 && isNoVote(s, ballot.key)) return noVoteRole(ballot.key);
  if (vote === 0) {
    // Taking a vote back always works, even when the applicant has left the board since.
    await env.DB.prepare("DELETE FROM site_board_votes WHERE voter_id = ?1 AND candidate_id = ?2 AND role_key = ?3").bind(user.discord_id, candidate, ballot.key).run();
    return apiJson({ ok: true, vote });
  }
  const on = await env.DB.prepare(
    `SELECT 1 AS ok FROM site_applications a JOIN site_users u ON u.discord_id = a.discord_id WHERE a.discord_id = ?2 AND ${ON_BOARD} AND ${UNDER_ROLE(1)}`,
  )
    .bind(ballot.key, candidate)
    .first<{ ok: number }>();
  if (!on) return apiJson({ error: "gone", message: "That application is no longer on the board for this role." }, 409);
  await env.DB.prepare(
    `INSERT INTO site_board_votes (voter_id, candidate_id, role_key, vote, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?5)
     ON CONFLICT(voter_id, candidate_id, role_key) DO UPDATE SET vote = ?4, updated_at = ?5`,
  )
    .bind(user.discord_id, candidate, ballot.key, vote, now())
    .run();
  return apiJson({ ok: true, vote });
}

// ---------- write-in nominations ----------

export function validateVotes(input: unknown, selfId: string): Fail | Array<Pick & { ballot: string; slot: number; reason: string | null }> {
  if (!Array.isArray(input)) return fail("votes", "Nothing to save.");
  const maxSlots = BALLOTS.reduce((n, b) => n + b.seats, 0);
  if (input.length > maxSlots) return fail("votes", "Too many picks.");
  const out: Array<Pick & { ballot: string; slot: number; reason: string | null }> = [];
  for (const raw of input) {
    const v = (raw ?? {}) as Record<string, unknown>;
    // A page opened before the NA/EU split may still send the old single Raid Leader ballot.
    const ballot = ballotOf(v.ballot === "raid_leader" ? "raid_leader_na" : String(v.ballot ?? ""));
    if (!ballot) return fail("votes", "One of those roles does not exist.");
    const slot = Number(v.slot);
    if (!Number.isInteger(slot) || slot < 1 || slot > ballot.seats) return fail(ballot.key, `${ballot.label}: pick slot out of range.`);
    const p = parsePick(v);
    if ("error" in p) return fail(`${ballot.key}:${slot}`, `${ballot.label}: ${p.error}`);
    if (p.kind === "discord" && p.key === selfId) return fail(`${ballot.key}:${slot}`, `${ballot.label}: you cannot nominate yourself.`);
    if (out.some((o) => o.ballot === ballot.key && o.slot === slot)) return fail(`${ballot.key}:${slot}`, `${ballot.label}: two picks in one slot.`);
    if (out.some((o) => o.ballot === ballot.key && o.kind === p.kind && o.key === p.key)) {
      return fail(`${ballot.key}:${slot}`, `${ballot.label}: you picked ${p.label} twice.`);
    }
    out.push({ ...p, ballot: ballot.key, slot, reason: cleanText(v.reason, LIMITS.reason) || null });
  }
  return out;
}

async function saveVotes(env: Env, user: SiteUser, body: Record<string, unknown>): Promise<Response> {
  const s = await loadSettings(env);
  if (!s.votingOpen) return apiJson({ error: "closed", message: "Voting is closed right now." }, 403);
  const checked = validateVotes(body.votes, user.discord_id);
  if (!Array.isArray(checked)) return bad(checked);
  // An appointed role, or one chosen without a public vote, takes no write-ins: what a member had written in for it
  // stays as it was (and counts again if the role is opened to the vote), and whatever the page sends for it is
  // ignored. Everything else is replaced as a whole.
  const frozen = BALLOTS.map((b) => b.key).filter((k) => !boardOpenFor(s, k));
  const v = await trustedLabels(env, checked.filter((x) => !frozen.includes(x.ballot)));
  const t = now();
  await env.DB.batch([
    frozen.length
      ? env.DB.prepare(`DELETE FROM site_votes WHERE voter_id = ?1 AND ballot NOT IN (${frozen.map((_, i) => `?${i + 2}`).join(", ")})`).bind(user.discord_id, ...frozen)
      : env.DB.prepare("DELETE FROM site_votes WHERE voter_id = ?1").bind(user.discord_id),
    ...v.map((x) =>
      env.DB.prepare(
        "INSERT INTO site_votes (voter_id, ballot, slot, nominee_kind, nominee_key, nominee_label, reason, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8)",
      ).bind(user.discord_id, x.ballot, x.slot, x.kind, x.key, x.label, x.reason, t),
    ),
  ]);
  await audit(env, user.discord_id, "site.votes_saved", undefined, { picks: v.length });
  const saved = await env.DB.prepare(
    "SELECT ballot, slot, nominee_kind AS kind, nominee_key AS key, nominee_label AS label, reason FROM site_votes WHERE voter_id = ?1 ORDER BY ballot, slot",
  )
    .bind(user.discord_id)
    .all<{ ballot: string; slot: number; kind: string; key: string; label: string; reason: string | null }>();
  return apiJson({ ok: true, votes: saved.results });
}

// ---------- friends ----------

export function validateFriends(input: unknown, selfId: string): Fail | Array<Pick & { note: string | null }> {
  if (!Array.isArray(input)) return fail("friends", "Nothing to save.");
  if (input.length > LIMITS.friends) return fail("friends", `At most ${LIMITS.friends} friends.`);
  const out: Array<Pick & { note: string | null }> = [];
  for (const raw of input) {
    const p = parsePick(raw);
    if ("error" in p) return fail("friends", p.error);
    if (p.kind === "discord" && p.key === selfId) return fail("friends", "You are already on your own list.");
    if (out.some((o) => o.kind === p.kind && o.key === p.key)) continue;
    out.push({ ...p, note: cleanText((raw as { note?: unknown }).note, LIMITS.friendNote) || null });
  }
  return out;
}

async function saveFriends(env: Env, user: SiteUser, body: Record<string, unknown>): Promise<Response> {
  const checked = validateFriends(body.friends, user.discord_id);
  if (!Array.isArray(checked)) return bad(checked);
  const v = await trustedLabels(env, checked);
  const t = now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM site_friends WHERE owner_id = ?1").bind(user.discord_id),
    ...v.map((f, i) =>
      env.DB.prepare(
        "INSERT INTO site_friends (owner_id, friend_kind, friend_key, friend_label, note, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
      ).bind(user.discord_id, f.kind, f.key, f.label, f.note, t + i), // + i keeps the order they were listed in
    ),
  ]);
  await audit(env, user.discord_id, "site.friends_saved", undefined, { friends: v.length });
  return apiJson({ ok: true, friends: v.map((f) => ({ kind: f.kind, key: f.key, label: f.label, note: f.note })) });
}

// ---------- reserved names ----------

async function saveReserved(env: Env, user: SiteUser, body: Record<string, unknown>): Promise<Response> {
  const s = await loadSettings(env);
  // Owner ruling of 13 Nov 2026 (CL2-175): once Blizzard's reservation has ended (site-data.ts NAME_ENTRY_CLOSED_AT) the
  // stored namesOpen switch no longer matters. A save may only remove the member's own names; one that adds or changes
  // a name is refused below, before anything is written. Removing one's own names is never blocked.
  const entryClosed = now() >= NAME_ENTRY_CLOSED_AT;
  if (!entryClosed && (!s.namesOpen || now() < s.namesOpenAt)) {
    return apiJson({ error: "closed", message: "Reserved names can be entered once Blizzard's name reservation opens." }, 403);
  }
  const input = Array.isArray(body.names) ? body.names : null;
  if (!input) return bad(fail("names", "Nothing to save."));
  const wanted: Array<{ name: string; key: string }> = [];
  for (const raw of input) {
    if (!cleanText(raw, 40)) continue; // an empty box
    const c = parseCharacterName(raw);
    if ("error" in c) return bad(fail("names", c.error));
    if (!wanted.some((w) => w.key === c.key)) wanted.push(c);
  }
  if (wanted.length > LIMITS.reserved) return bad(fail("names", `At most ${LIMITS.reserved} names: that is how many Blizzard lets one account reserve.`));

  const current = await myReserved(env, user.discord_id);
  if (entryClosed && wanted.some((w) => !current.results.some((r) => r.name_key === w.key))) {
    return apiJson({ error: "names_closed", field: "names", message: "Reserved-name entry closed when Blizzard's name reservation ended on 3 November 2026, so names can no longer be added or changed. You can still remove names from your list." }, 403);
  }
  const keep = new Set(wanted.map((w) => w.key));
  // Only a live invite holds a name on the list; one that ended can come off like any other.
  const locked = current.results.filter((r) => shownReserved(r.status, r.queueStatus) === "queued" && !keep.has(r.name_key));
  if (locked.length) {
    return apiJson({ error: "locked", field: "names", message: `${locked.map((r) => r.name).join(", ")} is already in the invite queue, so it stays on your list. Ask an officer if it should come off.` }, 409);
  }
  const drop = current.results.filter((r) => !keep.has(r.name_key)).map((r) => r.id);
  if (drop.length) await releaseReserved(env, { ids: drop }, user.discord_id);
  const have = new Set(current.results.map((r) => r.name_key));
  const add = wanted.filter((w) => !have.has(w.key));
  const t = now();
  if (add.length) {
    await env.DB.batch(
      add.map((w) =>
        env.DB.prepare("INSERT INTO site_reserved (owner_id, name, name_key, status, created_at) VALUES (?1, ?2, ?3, 'claimed', ?4)").bind(user.discord_id, w.name, w.key, t),
      ),
    );
  }
  // Counts only: the audit log outlives a deletion, so it carries no names.
  if (add.length || drop.length) await audit(env, user.discord_id, "site.reserved_saved", undefined, { added: add.length, removed: drop.length });
  const rows = await myReserved(env, user.discord_id);
  return apiJson({ ok: true, reserved: reservedOut(rows.results) });
}

// ---------- member search ----------

async function search(env: Env, user: SiteUser, url: URL, admin: boolean): Promise<Response> {
  const q = cleanText(url.searchParams.get("q"), 32).replace(/^@/, "");
  if (Array.from(q).length < 2) return apiJson({ results: [] });
  const rateLimitAt1116280=consumeRateLimit280(`s:${user.discord_id}`,40,60);
  if (rateLimitAt1116280.limited) return apiJson({ error: "slow_down", message: "Searching too fast. Wait a few seconds.", results: [] }, 429,rateLimitHeaders280(rateLimitAt1116280));
  if (!/^\d{17,20}$/.test(env.SITE_GUILD_ID ?? "") || !env.DISCORD_BOT_TOKEN) return apiJson({ results: [], unavailable: true });
  const appointment = admin && url.searchParams.get('purpose') === 'appointment';
  let out: { found: Found[]; limited?: boolean };
  try {
    out = appointment ? await searchAppointmentMembers(env, q) : await searchMembers(env, q);
  } catch (e) {
    console.error("site search", errorRef(e));
    return apiJson({ results: [], unavailable: true });
  }
  const ids = out.found.map((f) => f.id);
  const appointmentStatuses = appointment ? await appointmentAccountStatuses(env, ids) : null;
  const onSite = new Set<string>();
  const linked = new Set<string>();
  if (admin && ids.length) {
    const marks = ids.map((_, i) => `?${i + 1}`).join(",");
    const a = await env.DB.prepare(`SELECT discord_id FROM site_users WHERE discord_id IN (${marks})`).bind(...ids).all<{ discord_id: string }>();
    for (const r of a.results) onSite.add(r.discord_id);
    if (admin) {
      const b = await env.DB.prepare(`SELECT DISTINCT discord_id FROM characters WHERE status NOT IN ('unbound','denied') AND discord_id IN (${marks})`)
        .bind(...ids)
        .all<{ discord_id: string }>();
      for (const r of b.results) linked.add(r.discord_id);
    }
  }
  return apiJson({
    limited: out.limited || undefined,
    siteProfilesVisible: admin,
    results: out.found.map((f) => ({
      id: f.id,
      username: f.username,
      displayName: f.displayName,
      nick: f.nick,
      label: labelOf(f),
      shown: shownName(f), // .114: every differing name, for the result row; the label above is what a pick stores
      avatarUrl: avatarUrl(env, f.id, f.avatar),
      ...(admin ? { onSite: onSite.has(f.id) } : {}),
      self: f.id === user.discord_id,
      ...(admin ? { linked: linked.has(f.id) } : {}),
      ...(appointmentStatuses ? { appointmentStatus: appointmentStatuses.get(f.id) ?? 'unavailable' } : {}),
    })),
  });
}

// ---------- membership, deletion, plumbing ----------

/** Whether this account's hourly Discord membership check is due (or its stored check time is not believable). */
export function membershipRecheckDue(user: { checked_at: number | null }): boolean {
  const checked = user.checked_at ?? 0;
  return !(checked > 0 && checked <= now() && now() - checked < MEMBER_RECHECK);
}

/**
 * Single-flight for the hourly check (Evergreen 12 Nov 2026, CL2-077). One page load sends the document, app.js,
 * app.css and the member-only images and modules, and each of them passes the member gate; when the hour is up every one of them used to ask Discord and
 * write site_users. Now the requests of one session in this isolate share one Discord read and one write. The outcome
 * is kept briefly after it settles, for requests that read the account row before the write committed. Fail closed is
 * unchanged: an unavailable answer is shared for a few seconds only, never turned into access, and a caller that waits
 * longer than the Discord timeout allows stops waiting and is held (a shared promise can outlive the request that
 * started it, for example when that client goes away).
 */
type MemberCheck = "member" | "not_member" | "unavailable";
const MEMBER_CHECK_SHARE_S: Record<MemberCheck, number> = { member: 30, not_member: 30, unavailable: 5 };
const MEMBER_CHECK_WAIT_MS = 10_000; // credentialFetch gives up after 8 s; the D1 write then needs a moment more
export type MemberDiagnostic397 = { reason?: 'config' | 'timeout' | 'discord_read' | 'discord_limited' | 'discord_denied' | 'membership_write' };
type MemberCheckFlight = MemberDiagnostic397 & { at: number; settled: number | null; result: MemberCheck | null; outcome: Promise<MemberCheck> };
const memberChecks = new Map<string, MemberCheckFlight>();
const memberCheckKey = (user: SiteUser) =>
  JSON.stringify([user.discord_id, user.account_incarnation, user.session_version, user.privacyGeneration ?? null]);

/** At most hourly before protected delivery or a save. A due check fails closed. */
export async function stillMember(env: Env, user: SiteUser, diagnostic?: MemberDiagnostic397): Promise<Response | null> {
  if (user.in_server !== 1) return notMember();
  if (!membershipRecheckDue(user)) return null;
  if (!env.DISCORD_BOT_TOKEN || !/^\d{17,20}$/.test(env.SITE_GUILD_ID ?? "")) {
    if (diagnostic) diagnostic.reason = 'config';
    return apiJson({ error: 'membership_unavailable', message: 'Discord membership must be confirmed before protected access. Please try again shortly.' }, 503);
  }
  const key = memberCheckKey(user);
  // The expiry test is synchronous (no await between reading the entry and replacing it), so two requests that both
  // see an expired share cannot each start a flight or delete the other's newer one (Stage 2 review, 12 Nov 2026).
  let entry = memberChecks.get(key);
  if (entry && entry.settled !== null && entry.result !== null
    && (now() - entry.settled >= MEMBER_CHECK_SHARE_S[entry.result] || entry.settled > now())) {
    memberChecks.delete(key);
    entry = undefined;
  }
  if (!entry) {
    if (memberChecks.size > 2000) for (const [k, v] of memberChecks) if (v.settled !== null) memberChecks.delete(k);
    const created: MemberCheckFlight = { at: now(), settled: null, result: null, outcome: Promise.resolve("unavailable") };
    created.outcome = checkMembership(env, user, created).then(
      (outcome) => { created.result = outcome; created.settled = now(); return outcome; },
      (error) => { if (memberChecks.get(key) === created) memberChecks.delete(key); throw error; },
    );
    memberChecks.set(key, created);
    entry = created;
  }
  const shared = entry;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const outcome = await Promise.race([
    shared.outcome,
    new Promise<"timeout">((resolve) => { timer = setTimeout(() => resolve("timeout"), MEMBER_CHECK_WAIT_MS); }),
  ]).finally(() => { if (timer !== undefined) clearTimeout(timer); });
  if (outcome === "timeout") {
    if (diagnostic) diagnostic.reason = 'timeout';
    if (memberChecks.get(key) === shared && shared.settled === null) memberChecks.delete(key);
    return membershipUnavailable();
  }
  if (diagnostic && outcome === 'unavailable') diagnostic.reason = shared.reason ?? 'discord_read';
  return outcome === "member" ? null : outcome === "not_member" ? notMember() : membershipUnavailable();
}

/** The Discord read and its write, exactly as before the single-flight; the outcome, not a Response, is shared. */
async function checkMembership(env: Env, user: SiteUser, diagnostic: MemberDiagnostic397): Promise<MemberCheck> {
  let writing = false;
  try {
    const m = await rest<{ nick?: string | null; avatar?: string | null; pending?: boolean }>(env, "GET", `/guilds/${env.SITE_GUILD_ID}/members/${user.discord_id}`, undefined, 1);
    writing = true;
    if (m.pending) {
      await env.DB.prepare("UPDATE site_users SET in_server = 0, checked_at = ?2, session_version = session_version + 1 WHERE discord_id = ?1").bind(user.discord_id, now()).run();
      return "not_member";
    }
    await env.DB.prepare(
      "UPDATE site_users SET nick = ?2, avatar = CASE WHEN ?3 IS NOT NULL THEN ?3 WHEN avatar LIKE 'g:%' THEN NULL ELSE avatar END, in_server = 1, checked_at = ?4 WHERE discord_id = ?1",
    )
      .bind(user.discord_id, m.nick ?? null, m.avatar ? `g:${m.avatar}` : null, now())
      .run();
    return "member";
  } catch (e) {
    if (e instanceof DiscordError && e.status === 404) {
      const at = now();
      await env.DB.batch([
        env.DB.prepare("INSERT INTO audit(ts,actor,action,subject,details) SELECT ?1,?2,?3,NULL,NULL").bind(at, user.discord_id, "site.left_server"),
        env.DB.prepare("UPDATE site_users SET in_server = 0, checked_at = ?2, session_version = session_version + 1 WHERE discord_id = ?1").bind(user.discord_id, at),
      ]);
      return "not_member";
    }
    diagnostic.reason = writing ? 'membership_write'
      : e instanceof DiscordError && e.status === 429 ? 'discord_limited'
      : e instanceof DiscordError && (e.status === 401 || e.status === 403) ? 'discord_denied' : 'discord_read';
    return "unavailable";
  }
}

const membershipUnavailable = () =>
  apiJson({ error: 'membership_unavailable', message: 'Discord membership could not be confirmed. Protected access is held; please try again shortly.' }, 503);

const notMember = () =>
  apiJson({ error: "not_member", message: "Current membership of Asmongold's Discord server is required for protected access. Rejoin and complete screening, then sign in again." }, 403);
