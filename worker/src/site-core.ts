/**
 * What every part of the guild site shares (build .41): the signed-in user, the session cookie, the JSON and security
 * headers, avatars, the member search and the shape of an application. site.ts (pages and sign-in), site-api.ts
 * (members) and site-admin.ts (admins) all import from here and never from each other's internals.
 */
import type { Env } from "./env";
import { accessFailureDetail, charterAccessTrace } from './charter-access-log';
import { READ_UNAVAILABLE_CAUSES } from './log';
import { raidRead418 } from './raid-read418';
import {readOriginalSiteSession,assertOriginalSiteSessionRead,type OriginalSiteSession} from "./privacy-site-session-incarnation";
import { now } from "./db";
import { privacyGenerationLiteralFenceSql } from "./privacy-serving-authority";
import { DiscordError, rest } from "./discord";
import { currentPosition, LIMITS, raidFit, roleKeyOf } from "./site-data";
import { APPLICATION_OPENING_ANSWER_KEY, ORDINARY_DECLINE_ANSWER_KEY } from "./application-edit219";

export const siteHost = (env: Env) => (env.SITE_HOST ?? "").trim().toLowerCase();
/** Build .49: hosts the site used to live on (the hostname swap keeps them as 301s to SITE_HOST). */
export const siteLegacyHosts = (env: Env) =>
  new Set((env.SITE_LEGACY_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean));
export const siteAdmins = (env: Env) =>
  new Set((env.SITE_ADMINS ?? "").split(",").map((s) => s.trim()).filter((s) => /^\d{17,20}$/.test(s)));
export const isSiteAdmin = (env: Env, id: string) => siteAdmins(env).has(id);

export interface SiteUser {
  discord_id: string;
  privacyGeneration?: string|null;
  username: string | null;
  global_name: string | null;
  nick: string | null;
  avatar: string | null;
  account_created: number | null;
  server_joined: number | null;
  first_login: number;
  last_login: number;
  checked_at: number | null;
  in_server: number;
  session_version: number;
  /** Private native row incarnation; excluded from public DTOs. */
  account_incarnation: string;
  /** Internal original-read custody; public serializers omit this reference. */
  privacyOriginalSession?:OriginalSiteSession;
  denied: number;
  denied_reason: string | null;
  denied_at: number | null;
  denied_by: string | null;
}

export const SESSION_COOKIE = "__Host-olg";

export const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  // .112: images from this site only (the official game art and the crest); no embedded images. .114 (Viktor, 2 Oct 2026): one
  // exception, the signed-in member's own Discord picture in the top bar, from Discord's picture host and nowhere else (the
  // page's script accepts only an avatar address there, app.js ownAvatar)
  "img-src 'self' https://cdn.discordapp.com",
  "font-src 'self'",
  "connect-src 'self'",
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "manifest-src 'self'",
].join("; ");

export function securityHeaders(h: Headers, html = false) {
  if (html) h.set("Content-Security-Policy", CSP);
  h.set("X-Content-Type-Options", "nosniff");
  h.set("X-Frame-Options", "DENY");
  h.set("Referrer-Policy", "same-origin");
  h.set("Cross-Origin-Opener-Policy", "same-origin");
  h.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  h.set("Strict-Transport-Security", "max-age=31536000");
  // no-transform: Cloudflare's proxy then leaves the response alone. Without it, the zone's Web Analytics injects its
  // beacon script into every HTML page (seen live on 29 Sep): the CSP blocked it on the site's own pages, one console
  // error per load, and on the policy pages, which carry no CSP of their own until .42, it ran.
  h.set("Cache-Control", "no-store, no-transform");
  h.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet, noimageindex');
  return h;
}


export function apiJson(obj: unknown, status = 200, extra: Record<string, string> = {}): Response {
  const h = securityHeaders(new Headers({ "Content-Type": "application/json; charset=utf-8", ...extra }));
  return new Response(JSON.stringify(obj), { status, headers: h });
}

// ---------- sessions ----------

export function b64u(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function unb64u(str: string): Uint8Array {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  return Uint8Array.from(atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad), (c) => c.charCodeAt(0));
}

const keys = new Map<string, Promise<CryptoKey>>();
function macKey(secret: string, purpose: string): Promise<CryptoKey> {
  if (!secret) throw new Error("COOKIE_SECRET is not set \u2014 run: npx wrangler secret put COOKIE_SECRET");
  const id = purpose + "|" + secret;
  let k = keys.get(id);
  if (!k) {
    // A key per purpose: a state cookie can never pass as a session, even though both are signed with COOKIE_SECRET.
    k = crypto.subtle.importKey("raw", new TextEncoder().encode(`olympus-site/${purpose}|${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
    keys.set(id, k);
  }
  return k;
}

export async function sign(secret: string, purpose: string, data: string): Promise<string> {
  const sig = await crypto.subtle.sign("HMAC", await macKey(secret, purpose), new TextEncoder().encode(data));
  return b64u(new Uint8Array(sig));
}

/** crypto.subtle.verify compares in constant time. */
export async function verify(secret: string, purpose: string, data: string, mac: string): Promise<boolean> {
  try {
    return await crypto.subtle.verify("HMAC", await macKey(secret, purpose), unb64u(mac), new TextEncoder().encode(data));
  } catch {
    return false;
  }
}

export const clearCookie = (name: string) => `${name}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`;

export function cookie(request: Request, name: string): string {
  for (const part of (request.headers.get("Cookie") ?? "").split(/;\s*/)) {
    if (part.startsWith(name + "=")) return part.slice(name.length + 1);
  }
  return "";
}

export async function readSession(env:Env,request:Request):Promise<OriginalSiteSession|null>{return readOriginalSiteSession(env,request);}

/** Existing original-read witness only. Native row birth is compared, never adopted as a cookie. */
export function originalUserSession(user:SiteUser):OriginalSiteSession{
 const field=Object.getOwnPropertyDescriptor(user,'privacyOriginalSession');if(!field||!Object.hasOwn(field,'value'))throw Error('privacy_original_user_held');
 const s=field.value as OriginalSiteSession;assertOriginalSiteSessionRead(s);
 for(const [key,value]of [['discord_id',s.u],['session_version',s.v],['privacyGeneration',s.g],['account_incarnation',s.n]] as const){const d=Object.getOwnPropertyDescriptor(user,key);if(!d||!Object.hasOwn(d,'value')||d.value!==value)throw Error('privacy_original_user_held');}
 return s;
}
export type SessionCheck397 = { phase: 'session_proof' | 'session_select' | 'session_retry' };
/** The signed-in user, or null. A cookie from before the last sign-out (older version) no longer counts. */
export async function currentUser(env: Env, request: Request, gate?: 'page' | 'planner' | 'calendar', diagnostic?: SessionCheck397): Promise<SiteUser | null> {
  const trace = charterAccessTrace(request);
  const previousStage = trace?.stage;
  if (trace) trace.stage = 'session_proof';
  const s = await readSession(env, request);
  if (!s) return null;
  assertOriginalSiteSessionRead(s);
  if (trace) trace.stage = 'session_row';
  if (diagnostic) diagnostic.phase = 'session_select';
  const select = () => env.DB.prepare(`SELECT * FROM site_users WHERE discord_id = ?1 AND account_incarnation = ?2 AND session_version = ?3 AND ?4>CAST(strftime('%s','now') AS INTEGER) AND ${privacyGenerationLiteralFenceSql("discord_id",s.g)}`).bind(s.u,s.n,s.v,s.e).first<SiteUser>();
  let row: SiteUser | null | undefined;
  try {
    if (gate === 'planner' || gate === 'calendar') {
      let first = true;
      row = await raidRead418(() => {
        // Every attempt checks the original cookie and its expiry again.
        // The SQL also fences account birth, generation and session version.
        if (!first && diagnostic) diagnostic.phase = 'session_retry';
        first = false;
        assertOriginalSiteSessionRead(s);
        return select();
      }, 'session', request.signal);
    } else row = await select();
  }
  catch (error) {
    // Only repeat this initial SELECT. Even the weekly poll read uses an HTTP
    // POST. Never replay the handler, a membership refresh or a submitted body.
    if (!gate || request.signal.aborted) throw error;
    const detail = accessFailureDetail(error);
    if (!(READ_UNAVAILABLE_CAUSES as readonly string[]).includes(detail)
      && detail !== 'sqlite_busy' && detail !== 'sqlite_locked') throw error;
    await new Promise(resolve => setTimeout(resolve, 80));
    if (request.signal.aborted) throw error;
    assertOriginalSiteSessionRead(s);
    if (diagnostic) diagnostic.phase = 'session_retry';
    try { row = await select(); }
    finally {
      try { console.info('site session retry', gate, detail, row === undefined ? 'failed' : 'read'); } catch {}
    }
  }
  assertOriginalSiteSessionRead(s);
  if (!row || row.session_version !== s.v || row.account_incarnation !== s.n) return null;
  if (trace && previousStage) trace.stage = previousStage;
  return {...row,privacyGeneration:s.g,privacyOriginalSession:s};
}

/**
 * The account the member gate admitted for one request (Evergreen 12 Nov 2026, CL2-073). The gate (site-access.ts)
 * reads the signed-in row before the page is built, and the page used to read the same row again a few milliseconds
 * later. The gate leaves the row here only when its hourly Discord check did not run (so nothing rewrote the row), and
 * the page takes it once. Keyed by the Request object itself, so it can never reach another request; nothing outlives
 * the request.
 */
const gateUsers = new WeakMap<Request, SiteUser>();
export function rememberGateUser(request: Request, user: SiteUser): void { gateUsers.set(request, user); }
export function gateUser(request: Request): SiteUser | null {
  const user = gateUsers.get(request) ?? null;
  gateUsers.delete(request);
  return user;
}

/**
 * A state-changing request from this site's own page: the custom header plus a same-origin Origin. The header's value
 * is the page's version: "2" since .43. A page loaded before that still sends "1"; it is ours, but out of date.
 */
export const PAGE_VERSION = "2";
export function sameOrigin(request: Request): boolean {
  // Any page version counts as this site's own page here: an old one is then told to reload (409), not refused as a
  // stranger. A cross-site form cannot set this header at all, which is what the check is for.
  const v = request.headers.get("X-Olympus");
  if (!v || !/^\d{1,3}$/.test(v)) return false;
  const origin = request.headers.get("Origin");
  if (origin) return origin === new URL(request.url).origin;
  const site = request.headers.get("Sec-Fetch-Site");
  return !site || site === "same-origin";
}

export const clearSessionCookie = () => clearCookie(SESSION_COOKIE);

/** A Discord CDN URL for this avatar (server avatar when set), or Discord's default one. */
export function avatarUrl(env: Env, id: string, avatar: string | null | undefined): string {
  if (avatar && /^[gu]:(a_)?[0-9a-f]{32}$/.test(avatar)) {
    const hash = avatar.slice(2);
    return avatar.startsWith("g:")
      ? `https://cdn.discordapp.com/guilds/${env.SITE_GUILD_ID}/users/${id}/avatars/${hash}.png?size=64`
      : `https://cdn.discordapp.com/avatars/${id}/${hash}.png?size=64`;
  }
  let index = 0;
  try {
    index = Number((BigInt(id) >> 22n) % 6n);
  } catch {
    /* not a snowflake: first default */
  }
  return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
}

// ---------- applications, search, request plumbing ----------

export interface AppRow {
  char_key?: string | null;
  discord_id: string;
  position: string;
  class_lead: string | null;
  backup1?: string | null;  // .43: up to two backup choices, as role keys (site-data.ts choiceOf)
  backup2?: string | null;
  fallback: number;
  character: string | null;
  class: string | null;
  role: string | null;
  region: string | null;
  avail?: string | null;    // .43: the weekly grid, 168 UTC hours as hex (site-data.ts availBits)
  avail_tz?: string | null; // the time zone the applicant filled it in
  fit_na?: number | null;   // .43: NA and EU raid evenings a week, from the grid at save time (for the board's filter)
  fit_eu?: number | null;
  board_at?: number | null; // .43: when they agreed to their leadership application being on the voting board
  answers: string;
  status: string;
  admin_note: string | null;
  reviewed_by: string | null;
  reviewed_at: number | null;
  created_at: number;
  updated_at: number;
}

export const parseAnswers = (raw: string | null | undefined): Record<string, unknown> => {
  try {
    const v = JSON.parse(raw ?? "{}") as unknown;
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const answers = v as Record<string, unknown>;
    delete answers[ORDINARY_DECLINE_ANSWER_KEY];
    delete answers[APPLICATION_OPENING_ANSWER_KEY];
    return answers;
  } catch {
    return {}; // an unreadable row shows empty answers rather than failing the page
  }
};

/** The role keys an application names, first choice first: what the voting board lists it under. */
export function choicesOf(a: Pick<AppRow, "position" | "class_lead" | "region" | "backup1" | "backup2">): string[] {
  const first = roleKeyOf(currentPosition(a.position, a.region), a.class_lead);
  return [first, a.backup1, a.backup2].filter((x, i, all): x is string => !!x && all.indexOf(x) === i);
}

export function appOut(a: AppRow, withAdmin = false) {
  return {
    position: currentPosition(a.position, a.region),
    classLead: a.class_lead,
    backups: [a.backup1, a.backup2].filter((x): x is string => !!x),
    fallback: !!a.fallback,
    character: a.character,
    class: a.class,
    role: a.role,
    region: a.region,
    avail: a.avail ?? null,
    availTz: a.avail_tz ?? null,
    fit: raidFit(a.avail),
    boardAt: a.board_at ?? null,
    answers: parseAnswers(a.answers),
    status: a.status,
    createdAt: a.created_at,
    updatedAt: a.updated_at,
    ...(withAdmin ? { adminNote: a.admin_note, reviewedBy: a.reviewed_by, reviewedAt: a.reviewed_at } : {}),
  };
}

// ---------- the voting board, in SQL (site_applications a JOIN site_users u) ----------

/** An application's first choice as a role key (Class Lead carries its class). */
export const ROLE_OF_FIRST = "CASE WHEN a.position = 'class_lead' THEN 'class_lead:' || a.class_lead ELSE a.position END";
/**
 * On the board: open applications (submitted or under review) whose applicant agreed to the board (board_at: the .43
 * form asks; an application saved before the board existed was promised privacy, so it stays off until re-saved), of
 * accounts that are not denied and still in the server. `u` is the applicant's site_users alias.
 */
export const onBoardSql = (u = "u") => `a.status IN ('submitted','reviewing') AND a.board_at IS NOT NULL AND ${u}.denied = 0 AND ${u}.in_server = 1`;
export const ON_BOARD = onBoardSql("u");
/** Listed under the role bound at ?n: their first choice or either backup. */
export const UNDER_ROLE = (n: number) => `(${ROLE_OF_FIRST} = ?${n} OR a.backup1 = ?${n} OR a.backup2 = ?${n})`;
/** How many applications each role has on the board, as rows of {rk, n}. */
export const BOARD_COUNTS = `SELECT rk, COUNT(*) AS n FROM (
       SELECT ${ROLE_OF_FIRST} AS rk FROM site_applications a JOIN site_users u ON u.discord_id = a.discord_id WHERE ${ON_BOARD}
       UNION ALL SELECT a.backup1 FROM site_applications a JOIN site_users u ON u.discord_id = a.discord_id WHERE ${ON_BOARD} AND a.backup1 IS NOT NULL
       UNION ALL SELECT a.backup2 FROM site_applications a JOIN site_users u ON u.discord_id = a.discord_id WHERE ${ON_BOARD} AND a.backup2 IS NOT NULL
     ) GROUP BY rk`;

export interface Found {
  id: string;
  username: string;
  displayName: string | null;
  nick: string | null;
  avatar: string | null; // "g:hash" | "u:hash" | null
}

const searchCache = new Map<string, { at: number; found: Found[] }>();
const SEARCH_TTL = 300;

/** Small authenticated member projection shared by name and exact-ID lookups.
 * Invalid provider identities never become typed or invented website accounts. */
export function foundDiscordMember(raw: unknown, expectedId?: string): Found | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const m = raw as { user?: unknown; nick?: unknown; avatar?: unknown; pending?: unknown };
  if (!m.user || typeof m.user !== 'object' || Array.isArray(m.user)) return null;
  const u = m.user as { id?: unknown; username?: unknown; global_name?: unknown; avatar?: unknown; bot?: unknown };
  if (typeof u.id !== 'string' || !/^[0-9]{17,20}$/.test(u.id) || expectedId && u.id !== expectedId
    || typeof u.username !== 'string' || !u.username || u.username.length > 80 || /[\p{Cc}\p{Cs}]/u.test(u.username)
    || u.bot !== undefined && u.bot !== false || m.pending !== undefined && m.pending !== false) return null;
  const text = (v: unknown): string | null => typeof v === 'string' && v.length <= 128 && !/[\p{Cc}\p{Cs}]/u.test(v) ? v : null;
  const avatar = (v: unknown) => typeof v === 'string' && /^(?:a_)?[0-9a-f]{32}$/.test(v) ? v : null;
  const guildAvatar = avatar(m.avatar), userAvatar = avatar(u.avatar);
  return { id: u.id, username: u.username, displayName: text(u.global_name), nick: text(m.nick),
    avatar: guildAvatar ? `g:${guildAvatar}` : userAvatar ? `u:${userAvatar}` : null };
}

/** Discord's member search in SITE_GUILD_ID (names that START with the query), cached for five minutes. */
export async function searchMembers(env: Env, q: string): Promise<{ found: Found[]; limited?: boolean }> {
  const exactId = /^[0-9]{17,20}$/.test(q) ? q : /^<@!?([0-9]{17,20})>$/.exec(q)?.[1];
  const key = `${env.SITE_GUILD_ID}:${q.toLowerCase()}`;
  const hit = searchCache.get(key);
  if (!exactId && hit && now() - hit.at < SEARCH_TTL) return { found: hit.found };
  try {
    if (exactId) {
      try {
        const member = foundDiscordMember(await rest<unknown>(env, 'GET', `/guilds/${env.SITE_GUILD_ID}/members/${exactId}`, undefined, 1), exactId);
        return { found: member ? [member] : [] };
      } catch (e) {
        if (e instanceof DiscordError && e.status === 404) return { found: [] };
        throw e;
      }
    }
    const res = await rest<Array<{ user?: { id: string; username: string; global_name?: string | null; avatar?: string | null; bot?: boolean }; nick?: string | null; avatar?: string | null }>>(
      env,
      "GET",
      `/guilds/${env.SITE_GUILD_ID}/members/search?query=${encodeURIComponent(q)}&limit=25`,
      undefined,
      1, // no retry: a person is waiting, and they can type the name instead
    );
    if (!Array.isArray(res) || res.length > 25) throw Error('discord_member_search_unavailable');
    const found = res.map(m => foundDiscordMember(m)).filter((m): m is Found => m !== null);
    if (searchCache.size > 500) searchCache.clear();
    searchCache.set(key, { at: now(), found });
    return { found };
  } catch (e) {
    if (e instanceof DiscordError && e.status === 429) return { found: [], limited: true };
    throw e;
  }
}

export const labelOf = (f: { username: string | null; displayName: string | null; nick?: string | null }) => {
  const shown = f.nick || f.displayName || f.username || "";
  return (shown && f.username && shown.toLowerCase() !== f.username.toLowerCase() ? `${shown} (@${f.username})` : `@${f.username ?? shown}`).slice(0, LIMITS.label);
};

/**
 * .114 (Viktor, 2 Oct 2026: "show both their display name and username"): how a found member is SHOWN in a search: every
 * name that differs, the server nickname, the display name, then the @username, e.g. "Fern · Fernmelder (@fernmelder)".
 * Until .114 a nickname hid a different display name. Display only: labelOf stays the label a pick stores (votes,
 * friends and references keep the format they were saved with).
 */
export const shownName = (f: { username: string | null; displayName: string | null; nick?: string | null }) => {
  const user = f.username ?? "";
  const seen = new Set([user.toLowerCase()]);
  const names: string[] = [];
  for (const n of [f.nick, f.displayName]) {
    const v = (n ?? "").trim();
    if (v && !seen.has(v.toLowerCase())) {
      seen.add(v.toLowerCase());
      names.push(v);
    }
  }
  return (names.length ? `${names.join(" · ")} (@${user})` : `@${user}`).slice(0, 140);
};

/** A JSON object body, {} when empty, or null when it exceeds the original 64,000 UTF-16 units.
 * Enforce that limit while reading; a byte cap would reject previously accepted Unicode. */
export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  if (request.bodyUsed) throw new TypeError("Request body already consumed");
  let text = "";
  const reader = request.body?.getReader();
  if (reader) {
    try {
      const decoder = new TextDecoder(), prototype = Object.getPrototypeOf(Uint8Array.prototype);
      const getter = (key: string | symbol) => Object.getOwnPropertyDescriptor(prototype, key)!.get!;
      const tag = getter(Symbol.toStringTag), length = getter("byteLength"), start = getter("byteOffset"), buffer = getter("buffer");
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          const tail = decoder.decode();
          if (tail.length > 64_000 - text.length) return null;
          text += tail;
          break;
        }
        if (Reflect.apply(tag, value, []) !== "Uint8Array") throw new TypeError("Expected request bytes");
        const size = Reflect.apply(length, value, []), base = Reflect.apply(start, value, []), bytes = Reflect.apply(buffer, value, []);
        // Bound decoding too when a stream supplies one unusually large chunk.
        for (let offset = 0; offset < size; offset += 4096) {
          const part = decoder.decode(new Uint8Array(bytes, base + offset, Math.min(4096, size - offset)), { stream: true });
          if (part.length > 64_000 - text.length) {
            void reader.cancel().catch(() => undefined);
            return null;
          }
          text += part;
        }
      }
    } finally { reader.releaseLock(); }
  }
  if (!text.trim()) return {};
  try {
    const v = JSON.parse(text) as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export {rateLimited,consumeRateLimit280,consumeAddressRateLimit280,rateLimitHeaders280,type RateLimitResult280} from './soft-rate-limit280';

// How many applicants each role has on the board: the same for everyone, so an isolate keeps it for half a minute.
// Anything that moves an application on or off the board clears it (in the isolate that made the change).
export const boardCountCache: { value: { at: number; counts: Map<string, number> } | null } = { value: null };
export const forgetBoardCounts = () => { boardCountCache.value = null; };
