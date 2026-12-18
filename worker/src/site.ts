import {privacyAccountIncarnation,privacyAccountIncarnationLiteralFenceSql,privacyGenerationLiteralFenceSql,privacyBoundSiteEnv} from './privacy-serving-authority';
import type { RulesetSnapshot } from './ruleset-profile';
import {assertOriginalSiteSessionRead,type OriginalSiteSession} from './privacy-site-session-incarnation';
import { admittedPrivacyOAuthWrite, admittedPrivacySubjectWrite, readPrivacySubject, type PrivacySubject } from './privacy-serving-authority';
import {captureSiteOAuthAccount,confirmSiteOAuthNoLocalAccount,dispatchSiteOAuthProfile,siteOAuthCallbackInput,assertSiteOAuthCallbackCustody,verifySiteOAuthState,signSiteOAuthCookie,type SiteOAuthOrigin} from './privacy-serving-site-oauth';
import {RecoveryFloorHeld} from './privacy-recovery-floor';
/**
 * The Olympus guild site (build .41, 29 Sep 2026; .43, 30 Sep: the game's own art, the voting board): registration,
 * applications, votes, friends and reserved names, at SITE_HOST (guild.roachcouncil.com).
 *
 *   GET  /                  the page (its data rides in a JSON block, so a visit is one Worker request)
 *   GET  /auth/login        -> Discord (identify guilds.members.read)
 *   GET  /auth/callback     Discord sends people back here; only members of SITE_GUILD_ID get a session
 *   POST /auth/logout
 *   /api/*                  site-api.ts (members) and site-admin.ts (SITE_ADMINS only)
 *   /legal/privacy, /legal/terms  the public canonical policies, independent of sign-in (policies.ts; answered in index.ts before this)
 * The stylesheet, script, images and fonts are static assets (worker/public/static); since .51 index.ts hands them to
 * the assets binding on this host only (run_worker_first), so the host check covers them.
 *
 * Security, in one place:
 *   - The session is an HMAC-signed cookie (__Host- prefix: this host only, HTTPS only, never readable by the page)
 *     holding the Discord id, an expiry and a version. Signing out bumps site_users.session_version, which kills every
 *     older cookie. The Discord access token is used during sign-in and then dropped; nothing of it is stored.
 *   - Every state-changing call needs the page's own X-Olympus header and a same-origin Origin. A form or script on
 *     another site can send neither, and the cookie is SameSite=Lax on top.
 *   - The page's CSP allows scripts, styles and images from this origin only (.112), no frames; .114: plus Discord's picture host for
 *     the member's own picture in the top bar (site-core.ts CSP, app.js ownAvatar). The script
 *     renders everything people typed with textContent, never as HTML.
 *   - Tallies never leave site-admin.ts, which answers SITE_ADMINS only (checked on every call).
 */
import type { Env } from "./env";
import {captureBetaRoleDispatch,type BetaRoleDispatch} from './beta-reset-policy';
import { audit, now } from "./db";
import { API, credentialFetch } from "./discord";
import { recordNames } from "./names";
import { policyResponse } from "./policies";
import { memberLegalNavigation } from "./member-legal-navigation";
import { handlePolicyForms } from "./policy-forms";
import { policyHeaders } from "./policy-render";
import { rulesetMeta, snowflakeTime, staticMeta } from "./site-data";
import { handleApi, meDataWithState } from "./site-api";
import { apiJson, b64u, clearCookie, cookie, currentUser, gateUser, originalUserSession, rateLimited, readSession, sameOrigin, securityHeaders, sign, verify, SESSION_COOKIE } from "./site-core";
import {consumeAddressRateLimit280,rateLimitHeaders280} from './soft-rate-limit280';
import { rankPlannerFragmentPage } from "./site-ranks";
import { attendedBetaWindowPage } from "./site-beta-window";
import { communityContext, contextDto } from "./community-context";
import { links389 } from "./raid-linked-config389";
import { siteSignInWithMedia } from './site-access';
import { memberDocument, type DocumentText } from './member-transport';
import { olympusSocialMetadata } from './site-brand';
import { siteEntryReturn, siteLoginLocation, siteLoginReturn, siteReturnFromVerifiedState, siteReturnLocation } from './site-return';

export { siteHost } from "./site-core";

const STATE_COOKIE = "__Host-olg_state";
const SCOPES = "identify guilds.members.read";
/** .90 (P-17): sign-in starts and callbacks one client address may make in a minute (in memory, per isolate: a first filter). */
const AUTH_PER_MINUTE = 20;

/** The site's own routes. Returns null for anything else, which index.ts then answers (or 404s on this host). */
export async function handleSite(
  request: Request,
  env: Env,
  path: string,
  schemaReady: boolean,
  build: string,
  waitUntil: (work: () => Promise<unknown>) => void,
  siteOAuthOrigin?:SiteOAuthOrigin,
  originalDispatch?:BetaRoleDispatch,
): Promise<Response | null> {
  const roleDispatch=originalDispatch??captureBetaRoleDispatch(env);
  if(path==="/auth/callback"){
    if(!siteOAuthOrigin)return apiJson({error:'privacy_held'},409,{'Set-Cookie':clearCookie(STATE_COOKIE)});
    try{const original=siteOAuthCallbackInput(siteOAuthOrigin,request,env);request=original.request;env=original.env;}catch(e){if(!(e instanceof RecoveryFloorHeld))throw e;return apiJson({error:'privacy_held'},409,{'Set-Cookie':clearCookie(STATE_COOKIE)});}
  }
  const url = new URL(request.url);
  // Cloudflare serves the custom domain over HTTPS; a plain-HTTP request only reaches here if nothing upgraded it.
  if (url.protocol === "http:" && url.hostname !== "localhost") {
    url.protocol = "https:";
    const headers = policyHeaders(); headers.set("Location", url.toString());
    return new Response(null, { status: 301, headers });
  }
  if (path === '/admin/qr/beta-window') return attendedBetaWindowPage(request, env, schemaReady);
  const privacyForms = await handlePolicyForms(request, env, path, schemaReady);
  if(path==='/auth/callback'){try{assertSiteOAuthCallbackCustody(siteOAuthOrigin!);}catch(e){if(!(e instanceof RecoveryFloorHeld))throw e;return apiJson({error:'privacy_held'},409,{'Set-Cookie':clearCookie(STATE_COOKIE)});}}
  if (privacyForms) return privacyForms;
  // .90 (P-17): the sign-in routes are the site's unauthenticated entry points that do work (a state cookie, a token exchange):
  // limited per client address, in memory (approximate per isolate; a first filter in front of the zone's own rules)
  if (path === "/auth/login" || path === "/auth/callback") {
    const limit=await consumeAddressRateLimit280('auth:'+path,request.headers.get('CF-Connecting-IP')??'',AUTH_PER_MINUTE,60);
    if(path==='/auth/callback')try{assertSiteOAuthCallbackCustody(siteOAuthOrigin!);}catch(e){if(!(e instanceof RecoveryFloorHeld))throw e;return apiJson({error:'privacy_held'},409,{'Set-Cookie':clearCookie(STATE_COOKIE)});}
    if(limit.limited)return new Response("Too many sign-in attempts from your network in the last minute. Wait a moment, then try again.", {
      status: 429,
      headers: securityHeaders(new Headers({ "Content-Type": "text/plain; charset=utf-8", ...rateLimitHeaders280(limit) })),
    });
  }
  const m = request.method;
  if ((m === "GET" || m === "HEAD") && (path === "/" || path === "/index.html")) {
    if (!schemaReady) return page(env, request, build, { flash: { kind: "updating" } }, 503);
    const returnTo = siteEntryReturn(url);
    // An event can be opened from a bookmark or from another fragment on the
    // same page. A redirect here would discard the latter's actual target.
    if (returnTo && /^community\/calendar\/[\w-]{22}$/.test(returnTo))
      return page(env, request, build, {calendarEntry: returnTo});
    if (returnTo) return new Response(null, { status: 303, headers: securityHeaders(new Headers({ Location: siteReturnLocation(returnTo) })) });
    return page(env, request, build);
  }
  if (m === "GET" && path === "/auth/login") return login(env, url, url.searchParams.get("consent") === "1");
  if (m === "GET" && path === "/auth/callback") {
    if (!schemaReady) return page(env, request, build, { flash: { kind: "updating" } }, 503);
    try{return await callback(env,request,url,build,waitUntil,siteOAuthOrigin);}catch(e){if(!(e instanceof RecoveryFloorHeld))throw e;return apiJson({error:'privacy_held'},409,{'Set-Cookie':clearCookie(STATE_COOKIE)});}
  }
  if (m === "POST" && path === "/auth/logout") return logout(env, request);
  if (path === "/admin/ranks/fragment") return rankPlannerFragmentPage(request, env, schemaReady);
  if (path === "/admin/ranks") {
    const admitted = await rankPlannerFragmentPage(request, env, schemaReady);
    if (!admitted.ok) return admitted;
    const headers = new Headers(admitted.headers); headers.set("Location", "/#/admin/ranks");
    return new Response(null, {status:303, headers});
  }
  const navigation = await memberLegalNavigation(request, env, path); if (navigation) return navigation;
  const policy = policyResponse(request, path); // public fallback; normally answered in index.ts already
  if (policy) return policy;
  if (m === "GET" && path === "/robots.txt") {
    return new Response("User-agent: *\nDisallow: /api/\nDisallow: /auth/\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  if (path.startsWith("/api/")) {
    if (!schemaReady) return apiJson({ error: "updating", message: "The site is updating its database. Try again in a minute." }, 503);
    return handleApi(request, env, path, waitUntil,roleDispatch);
  }
  return null;
}

/** JSON that is safe inside a <script> block: nothing in it can close the element or start a comment. */
export function scriptJson(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

/**
 * The boot JSON with the page's catalogue as its "meta" key (Evergreen 12 Nov 2026, CL2-072). The page reads the
 * catalogue from here and nowhere else, so this is its one copy per page load. Its persona-independent part is
 * serialized and escaped once per isolate (about 7 ms of CPU per load before); only the ruleset head and the account's
 * own data are serialized per request. JSON.parse of the result equals the boot with meta: meta(ruleset).
 */
let staticMetaScript: string | null = null;
export function bootScriptJson(boot: Record<string, unknown>, ruleset: RulesetSnapshot): string {
  staticMetaScript ??= scriptJson(staticMeta()).slice(1, -1);
  const head = scriptJson(rulesetMeta(ruleset)).slice(0, -1);
  const metaJson = staticMetaScript ? `${head},${staticMetaScript}}` : `${head}}`;
  const { meta: _replaced, ...rest } = boot;
  const body = scriptJson(rest);
  return body === "{}" ? `{"meta":${metaJson}}` : `{"meta":${metaJson},${body.slice(1)}`;
}

async function page(env: Env, request: Request, build: string, extra: Record<string, unknown> = {}, status = 200, cookies: string[] = []): Promise<Response> {
  let boot: Record<string, unknown>, ruleset: RulesetSnapshot;
  let communityRead: Promise<ReturnType<typeof contextDto> | null> = Promise.resolve(null);
  try {
    // Evergreen 12 Nov 2026 (CL2-073): the member gate already read this account for this very request; that row is
    // reused unless the gate's hourly Discord check rewrote it (site-access.ts, site-core.ts gateUser).
    const user = gateUser(request) ?? await currentUser(env, request);
    if (!user || user.in_server !== 1 || user.denied) {
      const flash = extra.flash as { kind?: string } | undefined;
      return siteSignInWithMedia(request, env, status, flash?.kind ?? (user?.denied ? 'denied' : user && user.in_server !== 1 ? 'not_member' : undefined), cookies);
    }
    // .93: the community flags and the viewer's capabilities, so the page draws its navigation from what the Worker
    // admits. Read beside the account's data rather than after it; a failure still only hides the community pages.
    // .catch after .then, so a throw in contextDto also hides the community pages, as the base's try/catch did.
    communityRead = communityContext(env, request, { guildRoleRead: true }).then(contextDto).catch(() => null);
    // The account's own reads carry the session fence inside their batch (as /api/me does), so a reused gate row
    // cannot stand in for a session that ended in between.
    const own = await meDataWithState(privacyBoundSiteEnv(env, originalUserSession(user)), user);
    boot = own.dto; ruleset = own.ruleset;
  } catch {
    // No database (the schema check failed): the page still loads and says so, rather than a Worker error.
    return siteSignInWithMedia(request, env, 503, 'updating', cookies);
  }
  const community = await communityRead; // null without a database: the page hides the community pages and says so
  boot ={ ...boot, ...extra, build, joinUrl: joinUrl(env), community,
    // Stop optional planner reads once both original signup dates have started.
    raidLegacyUntil: Math.max(0, ...Object.values(links389).filter(e=>e.signup).map(e=>e.starts)),
    qrVerification: { enabled: env.QR_PHASE1_ENABLED === "true" } };
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Olympus \u2014 Guild Registration</title>
${olympusSocialMetadata()}
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0b0a08">
<link rel="icon" href="/static/olympus-icon.png" type="image/png">
<link rel="preload" href="/static/wow/friz-quadrata.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/static/wow/morpheus.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/static/app.css?v=${encodeURIComponent(build)}">
<link rel="stylesheet" href="/static/wow-cursor.css?v=${encodeURIComponent(build)}">
<script type="application/json" id="boot">${bootScriptJson(boot, ruleset)}</script>
<script src="/static/app.js?v=${encodeURIComponent(build)}" defer></script>
</head>
<body>
<div id="app"><main class="boot-fallback"><h1>Olympus</h1><p>Loading\u2026</p><noscript><p>This page needs JavaScript. Everything it does is on this site; its crest, interface images and fonts load from this site.</p></noscript></main></div>
</body>
</html>`;
  const h = securityHeaders(new Headers({ "Content-Type": "text/html; charset=utf-8" }), true);
  for (const c of cookies) h.append("Set-Cookie", c);
  return memberDocument(request, html, status, h, pageText(extra)); // CL2-076: gzip by the Worker, no-transform kept
}

/** The flash kinds page()'s callers write as literals. A kind outside this list is treated as text from the request. */
const FIXED_FLASH_KINDS: ReadonlySet<string> = new Set(['updating', 'not_configured', 'cancelled', 'discord_error', 'expired', 'busy', 'privacy_held']);
/** Whether page() may compress (member-transport.ts DocumentText; independent review of CL2-076, 13 Nov 2026). page()
 * reads only the session cookie, the method and Accept-Encoding from the request; anything else a caller takes from
 * the request reaches the page through `extra`. So the page counts as fixed only when `extra` is empty or is a flash
 * of a listed kind with no detail. Any detail (the callback's ?error= text, Discord's status codes, a setting's
 * name) and any other key make the page 'from-request', which is sent uncompressed. A change that writes request
 * text into the page any other way must pass 'from-request' to memberDocument. */
export function pageText(extra: Record<string, unknown>): DocumentText {
  const keys = Object.keys(extra);
  if (keys.length === 0) return 'fixed';
  const flash = extra.flash as Record<string, unknown> | undefined;
  if (keys.length !== 1 || keys[0] !== 'flash' || !flash || typeof flash !== 'object') return 'from-request';
  const fixed = typeof flash.kind === 'string' && FIXED_FLASH_KINDS.has(flash.kind) &&
    Object.keys(flash).every(k => k === 'kind' || (k === 'detail' && flash.detail === undefined));
  return fixed ? 'fixed' : 'from-request';
}

const joinUrl = (env: Env) => {
  const u = (env.SITE_JOIN_URL ?? "").trim();
  return /^https:\/\/(discord\.gg|discord\.com)\//.test(u) ? u : "";
};

// ---------- sign-in ----------

function missingConfig(env: Env): string {
  if (!env.COOKIE_SECRET) return "COOKIE_SECRET";
  if (!env.DISCORD_CLIENT_SECRET) return "DISCORD_CLIENT_SECRET";
  if (!env.DISCORD_APP_ID) return "DISCORD_APP_ID";
  if (!/^\d{17,20}$/.test(env.SITE_GUILD_ID ?? "")) return "SITE_GUILD_ID";
  return "";
}

async function login(env: Env, url: URL, consent = false): Promise<Response> {
  const missing = missingConfig(env);
  if (missing) return simple(`Sign-in is not set up yet: the Worker has no ${missing}.`, 503);
  // The last character records which prompt this attempt used, so the callback can retry once with "consent".
  const returnTo = siteLoginReturn(url);
  const state = b64u(new TextEncoder().encode(JSON.stringify({random:b64u(crypto.getRandomValues(new Uint8Array(18))),issuedAt:now(), ...(returnTo ? { returnTo } : {})}))) + (consent ? "c" : "n");
  const mac = await sign(env.COOKIE_SECRET, "state", state);
  const to = new URL("https://discord.com/oauth2/authorize");
  to.searchParams.set("client_id", env.DISCORD_APP_ID);
  to.searchParams.set("redirect_uri", `${url.origin}/auth/callback`);
  to.searchParams.set("response_type", "code");
  to.searchParams.set("scope", SCOPES);
  to.searchParams.set("state", state);
  // Someone who has already allowed this goes straight back; a first visit still shows Discord's consent screen. If
  // Discord ever answers "none" with an error instead, the callback starts over once with "consent".
  to.searchParams.set("prompt", consent ? "consent" : "none");
  const h = securityHeaders(new Headers({ Location: to.toString() }));
  h.append("Set-Cookie", `${STATE_COOKIE}=${state}.${mac}; Max-Age=600; Path=/; HttpOnly; Secure; SameSite=Lax`);
  return new Response(null, { status: 302, headers: h });
}

interface DiscordMember {
  user?: { id: string; username: string; global_name?: string | null; avatar?: string | null };
  nick?: string | null;
  avatar?: string | null;
  joined_at?: string;
  pending?: boolean;
}

async function callback(env: Env, request: Request, url: URL, build: string, waitUntil: (work: () => Promise<unknown>) => void,oauthOrigin?:SiteOAuthOrigin): Promise<Response> {
  if(!oauthOrigin)return apiJson({error:'privacy_held'},503);
  const original=oauthOrigin;
  const step=async<T>(work:()=>Promise<T>):Promise<T>=>{assertSiteOAuthCallbackCustody(original);const value=await work();assertSiteOAuthCallbackCustody(original);return value;};
  const clear = [clearCookie(STATE_COOKIE)];
  const flash = (kind: string, status = 400, detail?: string) => page(env, request, build, { flash: { kind, detail } }, status, clear);
  const missing = missingConfig(env);
  if (missing) return flash("not_configured", 503, missing);
  const state = url.searchParams.get("state") ?? "";
  const [cState, cMac] = cookie(request, STATE_COOKIE).split(".");
  const stateOk = !!state && cState === state && !!cMac && (await step(()=>verifySiteOAuthState(original,state,cMac)));
  const error = url.searchParams.get("error");
  if (error) {
    // The person pressed Cancel: say so. Anything else on a silent (prompt=none) attempt: once more, with consent.
    if (error !== "access_denied" && stateOk && state.endsWith("n")) {
      const h = securityHeaders(new Headers({ Location: siteLoginLocation(siteReturnFromVerifiedState(state, now()), true) }));
      h.append("Set-Cookie", clear[0]);
      return new Response(null, { status: 302, headers: h });
    }
    return flash(error === "access_denied" ? "cancelled" : "discord_error", 200, error === "access_denied" ? undefined : error.slice(0, 40));
  }
  const code = url.searchParams.get("code") ?? "";
  if (!code || !stateOk) return flash("expired");

  const tokenRes = await step(()=>credentialFetch(`${API}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.DISCORD_APP_ID,
      client_secret: env.DISCORD_CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      redirect_uri: `${url.origin}/auth/callback`,
    }),
  }));
  if (!tokenRes.ok) {
    await step(()=>audit(env, "site", "site.login_failed", undefined, { step: "token", status: tokenRes.status }));
    return flash("discord_error", 502, `token ${tokenRes.status}`);
  }
  const token = (await step(()=>tokenRes.json())) as { access_token?: string };
  if (!token.access_token) return flash("discord_error", 502, "no token");
  const auth = { Authorization: `Bearer ${token.access_token}` };

  const meRes = await step(()=>credentialFetch(`${API}/users/@me`, { headers: auth }));
  if (!meRes.ok) return flash("discord_error", 502, `user ${meRes.status}`);
  const me = (await step(()=>meRes.json())) as { id: string; username: string; global_name?: string | null; avatar?: string | null; bot?: boolean };
  if (!/^\d{17,20}$/.test(me.id ?? "") || me.bot) return flash("discord_error", 502, "user");

  const privacyCapture = await step(()=>readPrivacySubject(env,me.id));
  let privacyIssuedAt:number|null=null;
  try { const encoded=state.slice(0,-1);const parsed=JSON.parse(atob(encoded.replace(/-/g,'+').replace(/_/g,'/')));if(Number.isSafeInteger(parsed.issuedAt)&&parsed.issuedAt>0)privacyIssuedAt=parsed.issuedAt; } catch { /* old states cannot re-create a retired subject */ }

  // Preserve the original authenticated me/G-or-absence before the awaited member lookup.
  if(!oauthOrigin)return flash('privacy_held',409);
  try{captureSiteOAuthAccount(oauthOrigin,me,privacyCapture,privacyIssuedAt);}catch{return flash('privacy_held',409);}

  // The one thing this site needs to know about someone's servers: are they in this one. guilds.members.read answers
  // for this server only, with 404 for "not a member".
  const memRes = await step(()=>credentialFetch(`${API}/users/@me/guilds/${env.SITE_GUILD_ID}/member`, { headers: auth }));
  const membershipRefusal = async (kind: 'not_member'|'pending', exact: boolean) => {
    const render = (status: number, reason: string) => siteSignInWithMedia(request, env, status, reason, [...clear, clearCookie(SESSION_COOKIE)]);
    try {
      if (exact && (!privacyCapture || privacyCapture.state === 'retired')
          && await step(()=>confirmSiteOAuthNoLocalAccount(original))) {
        return await step(()=>render(403, kind));
      }
      await step(()=>admittedPrivacySubjectWrite(env, me.id, privacyCapture, [env.DB.prepare('UPDATE site_users SET in_server=0,checked_at=?2,session_version=session_version+1 WHERE discord_id=?1').bind(me.id, now())]));
    } catch { return render(503, 'privacy_held'); }
    if (kind === 'not_member') await step(()=>audit(env, 'site', "site.login_not_member"));
    return render(403, kind);
  };
  if (memRes.status === 404) return membershipRefusal('not_member', true);
  if (memRes.status === 429) return flash("busy", 429);
  if (!memRes.ok) {
    await step(()=>audit(env, 'site', "site.login_failed", undefined, { step: "member", status: memRes.status }));
    return flash("discord_error", 502, `member ${memRes.status}`);
  }
  const member = (await step(()=>memRes.json())) as DiscordMember;
  // Membership screening not finished (the server's rules not accepted yet): not a member in any useful sense.
  if (member.pending) return membershipRefusal('pending', member.pending === true);

  const t = now();
  const avatar = member.avatar ? `g:${member.avatar}` : me.avatar ? `u:${me.avatar}` : null;
  const joined = member.joined_at ? Math.floor(Date.parse(member.joined_at) / 1000) : null;
  // A new row starts its session version at a random number, not at 1: someone who deleted their data and signs up
  // again must not bring a cookie from before the delete back to life (one from the same second, too).
  const firstVersion = 2 + (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0);
  const privacyWrite = Object.freeze({sql:
    `INSERT INTO site_users (discord_id, username, global_name, nick, avatar, account_created, server_joined, first_login, last_login, checked_at, in_server, session_version)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, ?8, 1, ?9)
     ON CONFLICT(discord_id) DO UPDATE SET username = ?2, global_name = ?3, nick = ?4, avatar = ?5, account_created = ?6,
       server_joined = ?7, last_login = ?8, checked_at = ?8, in_server = 1
     RETURNING session_version, account_incarnation`,
  binds:Object.freeze([me.id, me.username.slice(0, 64), me.global_name?.slice(0, 64) ?? null, member.nick?.slice(0, 64) ?? null, avatar,
      snowflakeTime(me.id), Number.isFinite(joined) ? joined : null, t, firstVersion])});
  let nativeReply:Awaited<ReturnType<typeof dispatchSiteOAuthProfile>>,admittedSubject:PrivacySubject;
  try { nativeReply=await step(()=>dispatchSiteOAuthProfile(original,privacyWrite));admittedSubject=nativeReply.privacySubject; } catch { return flash('privacy_held',409); }
  waitUntil(()=>recordNames(env, me,false,admittedSubject).catch(() => {}));
  try { await step(()=>admittedPrivacySubjectWrite(env,me.id,admittedSubject,[env.DB.prepare('INSERT INTO audit(ts,actor,action)VALUES(?1,?2,?3)').bind(t,me.id,'site.login')])); } catch { return flash('privacy_held',409); }
  const h = securityHeaders(new Headers({ Location: siteReturnLocation(siteReturnFromVerifiedState(state, now())) }));
  h.append("Set-Cookie", clear[0]);
  try{h.append("Set-Cookie",await step(()=>signSiteOAuthCookie(original,nativeReply)));}catch{return flash('privacy_held',409);}
  return new Response(null, { status: 303, headers: h });
}

async function logout(env: Env, request: Request): Promise<Response> {
  if (!sameOrigin(request)) return apiJson({ error: "bad_origin" }, 403);
  const s = await readSession(env, request);
  if (s) {
    assertOriginalSiteSessionRead(s);await env.DB.prepare(`UPDATE site_users SET session_version = session_version + 1 WHERE discord_id = ?1 AND session_version = ?2 AND account_incarnation = ?3 AND ${privacyGenerationLiteralFenceSql('discord_id',s.g)} AND ${s.e}>CAST(strftime('%s','now') AS INTEGER)`).bind(s.u,s.v,s.n).run();assertOriginalSiteSessionRead(s);
  }
  return apiJson({ ok: true }, 200, { "Set-Cookie": clearCookie(SESSION_COOKIE) });
}


function simple(text: string, status: number): Response {
  const h = securityHeaders(new Headers({ "Content-Type": "text/plain; charset=utf-8" }));
  return new Response(text, { status, headers: h });
}
