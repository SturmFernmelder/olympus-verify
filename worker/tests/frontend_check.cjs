// .116: the current app runs against the real Worker and SQLite, with a minimal DOM for current community/staff UI.
// Saved data/request fragments exercise actual replacement navigation. Current private forms are exercised as
// script-free HTTP: genuine issued credentials/cookies/HMAC tokens, read/reply replay and tuple-bound refusals.
// Removed requester-SPA Retry/Discard/concurrent-view button oracles are explicitly retired in the candidate coverage map;
// unrelated staff, community, art, consent and account tests remain. No provider or native D1 qualification.
// Run from the worker folder: node tests/frontend_check.cjs
const fs = require("fs"), path = require("path"), ts = require("typescript"), vm = require("vm");
const { DatabaseSync } = require("node:sqlite");
const root = path.join(__dirname, "..");
const entry = require('./helpers/privacy129_fixture.cjs');

// ---------- a minimal DOM: what app.js uses, nothing more ----------
class Event {
  constructor(type, init = {}) { this.type = type; this.bubbles = !!init.bubbles; this.key = init.key; this.defaultPrevented = false; this.target = null; this.currentTarget = null; this._stop = false; this.returnValue = true; }
  preventDefault() { this.defaultPrevented = true; }
  stopPropagation() { this._stop = true; }
}
class Node {
  constructor() { this.childNodes = []; this.parentNode = null; this.listeners = {}; }
  appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = this; this.childNodes.push(c); return c; }
  append(...nodes) { for (const c of nodes) this.appendChild(typeof c === "string" ? new Text(c) : c); } // ParentNode.append, as a browser has it (our 4c7b542 uses it)
  insertBefore(c, ref) { if (!ref) return this.appendChild(c); if (c.parentNode) c.parentNode.removeChild(c); const i = this.childNodes.indexOf(ref); c.parentNode = this; this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, c); return c; }
  removeChild(c) { const i = this.childNodes.indexOf(c); if (i >= 0) this.childNodes.splice(i, 1); c.parentNode = null; return c; }
  replaceWith(n) { if (!this.parentNode) return; this.parentNode.insertBefore(n, this); this.parentNode.removeChild(this); }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  contains(n) { for (let x = n; x; x = x.parentNode) if (x === this) return true; return false; }
  get firstChild() { return this.childNodes[0] || null; }
  get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n.tagName === "#DOCUMENT"; }
  get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
  get children() { return this.childNodes.filter((n) => n instanceof Element); }
  get parentElement() { return this.parentNode instanceof Element ? this.parentNode : null; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  removeEventListener(t, f) { this.listeners[t] = (this.listeners[t] || []).filter((x) => x !== f); }
  dispatchEvent(ev) {
    if (!ev.target) ev.target = this;
    for (let n = this; n; n = n.parentNode) {
      ev.currentTarget = n;
      for (const f of [...(n.listeners[ev.type] || [])]) f.call(n, ev);
      if (!ev.bubbles || ev._stop) break;
    }
    return !ev.defaultPrevented;
  }
}
class Text extends Node {
  constructor(t) { super(); this.data = String(t); }
  get nodeType() { return 3; }
  get textContent() { return this.data; }
  set textContent(v) { this.data = String(v); }
}
const walk = (n, f) => { for (const c of n.childNodes) { f(c); walk(c, f); } };
function parseCompound(s) {
  const out = { tag: null, id: null, classes: [], attrs: [] };
  const re = /^([a-zA-Z][\w-]*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:=(?:"([^"]*)"|([^\]\s"\']+)))?\]/g;
  let m, i = 0;
  while (i < s.length && (m = re.exec(s.slice(i)))) {
    if (m[1]) out.tag = m[1].toUpperCase(); else if (m[2]) out.id = m[2]; else if (m[3]) out.classes.push(m[3]); else out.attrs.push([m[4], m[5] === undefined && m[6] === undefined ? null : (m[5] ?? m[6]).replace(/\\(.)/g, "$1")]);
    i += m[0].length; re.lastIndex = 0;
  }
  return out;
}
class Element extends Node {
  replaceChildren(...children) {
    for (const old of [...this.childNodes]) this.removeChild(old);
    for (const child of children) this.appendChild(child instanceof Node ? child : new Text(String(child)));
  }
  constructor(tag) {
    super();
    this.tagName = tag.toUpperCase(); this.attributes = {}; this.style = {}; this._value = ""; this.checked = false; this.selected = false; this.disabled = false; this.hidden = false; this.open = false;
    const el = this;
    this.dataset = new Proxy({}, { set(t, k, v) { t[k] = String(v); el.attributes["data-" + String(k).replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())] = String(v); return true; }, get(t, k) { if (k in t) return t[k]; const a = el.attributes["data-" + String(k).replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())]; return a === undefined ? undefined : String(a); }, deleteProperty(t, k) { const deleted = Reflect.deleteProperty(t, k); if (deleted) delete el.attributes["data-" + String(k).replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())]; return deleted; } }); // data-* attributes, as a browser does (set through the proxy or as an attribute)
  }
  get nodeType() { return this.tagName === "#DOCUMENT" ? 9 : 1; }
  get id() { return this.attributes.id || ""; }
  set id(v) { this.attributes.id = String(v); }
  get className() { return this.attributes.class || ""; }
  set className(v) { this.attributes.class = String(v); }
  get options() { return this.tagName === "SELECT" ? this.querySelectorAll("option") : undefined; }
  get value() { if (this.tagName === "SELECT") { const opts = this.querySelectorAll("option"); const sel = opts.find((o) => o.selected) || opts.find((o) => o._value === this._value); return sel ? sel._value : (opts[0] ? opts[0]._value : ""); } return this._value; }
  set value(v) { this._value = String(v); if (this.tagName === "SELECT") for (const o of this.querySelectorAll("option")) o.selected = o._value === String(v); }
  get classList() {
    const el = this, list = () => el.className.split(/\s+/).filter(Boolean);
    return {
      add: (...c) => { const l = list(); for (const x of c) if (!l.includes(x)) l.push(x); el.className = l.join(" "); },
      remove: (...c) => { el.className = list().filter((x) => !c.includes(x)).join(" "); },
      toggle: (c, force) => { const l = list(); const has = l.includes(c); const on = force === undefined ? !has : !!force; if (on && !has) l.push(c); if (!on && has) l.splice(l.indexOf(c), 1); el.className = l.join(" "); return on; },
      contains: (c) => list().includes(c),
    };
  }
  setAttribute(k, v) { this.attributes[k] = String(v); if (k === "value") this._value = String(v); if (k === "id") this.attributes.id = String(v); }
  getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; }
  hasAttribute(k) { return k in this.attributes; }
  removeAttribute(k) { delete this.attributes[k]; }
  get textContent() { return this.childNodes.map((n) => n.textContent).join(""); }
  set textContent(v) { this.childNodes = []; if (v !== "" && v !== null && v !== undefined) this.appendChild(new Text(v)); }
  matches(sel) {
    return sel.split(",").some((alt) => {
      const parts = (alt.trim().match(/(?:\[[^\]]*\]|[^\s[])+/g) || []).map(parseCompound); // compounds split on spaces outside brackets
      const matchOne = (el, c) => el instanceof Element && (!c.tag || el.tagName === c.tag) && (!c.id || el.id === c.id) && c.classes.every((k) => el.classList.contains(k)) && c.attrs.every(([a, v]) => (v === null ? el.hasAttribute(a) : el.getAttribute(a) === v));
      if (!matchOne(this, parts[parts.length - 1])) return false;
      let anc = this.parentNode;
      for (let i = parts.length - 2; i >= 0; i--) { while (anc && !matchOne(anc, parts[i])) anc = anc.parentNode; if (!anc) return false; anc = anc.parentNode; }
      return true;
    });
  }
  closest(sel) { for (let n = this; n instanceof Element; n = n.parentNode) if (n.matches(sel)) return n; return null; }
  querySelectorAll(sel) { const out = []; walk(this, (n) => { if (n instanceof Element && n.matches(sel)) out.push(n); }); return out; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  click() {
    const ev = new Event("click", { bubbles: true });
    this.dispatchEvent(ev);
    // as a browser does: a submit button's click submits its form (a button without a type submits too)
    if (!ev.defaultPrevented && !this.disabled && this.tagName === "BUTTON" && (this.getAttribute("type") || "submit") === "submit") {
      const form = this.closest("form");
      if (form) form.dispatchEvent(new Event("submit", { bubbles: true }));
    }
  }
  focus() { this.focusCalls = (this.focusCalls || 0) + 1; let doc = this; while (doc.parentNode) doc = doc.parentNode; doc.activeElement = this; } blur() {} select() {} scrollIntoView() {}
  getBoundingClientRect() { return { top: 0, left: 0, width: 0, height: 0, bottom: 0, right: 0 }; }
  showModal() { this.open = true; }
  close() { this.open = false; this.dispatchEvent(new Event("close")); }
}
function makeWindow(bootJson) {
  const document = new Element("#document");
  const html = document.appendChild(new Element("html"));
  const head = html.appendChild(new Element("head"));
  const body = html.appendChild(new Element("body"));
  const bootEl = body.appendChild(new Element("script")); bootEl.setAttribute("id", "boot"); bootEl.textContent = bootJson;
  const app = body.appendChild(new Element("div")); app.setAttribute("id", "app");
  document.body = body;
  document.head = head;
  document.documentElement = html;
  document.createElement = (t) => new Element(t);
  document.createTextNode = (t) => new Text(t);
  document.getElementById = (id) => html.querySelector(`#${id}`);
  document.fonts = undefined;
  const window = new Node();
  window.scrollY = 0; window.scrollTo = () => {};
  let hash = "";
  const location = {
    get hash() { return hash; },
    set hash(v) { const next = v && !String(v).startsWith("#") ? "#" + v : String(v || ""); if (next === hash) return; hash = next; setTimeout(() => window.dispatchEvent(new Event("hashchange")), 0); },
    get href() { return "https://guild.example/" + hash; },
    set href(v) { location.navigated = v; },
    replace(v) { location.navigated = v; location.replaced = true; },
    reload() { location.reloaded = true; },
    navigated: null, reloaded: false,
  };
  const history = { replaceState: (_s, _t, url) => { if (typeof url === "string" && url.startsWith("#")) hash = url; } };
  const store = new Map();
  const sessionStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  return { document, window, location, history, sessionStorage, app };
}

// ---------- the real Worker behind fetch (the house harness) ----------
const HOOKS = { afterBatch: null }; // Existing races run only between complete Native transactions, before the next payload read.
function d1(db) {
  let batches = 0;
  // Existing races identify the real business mutation by its SQL, so added
  // authentication/control batches cannot move a race before that commit.
  return entry.originalNativePort(db, {
    afterBatch: async plan => { await HOOKS.afterBatch?.(++batches, plan.map(s => s.statement)); },
  });
}
const db = new DatabaseSync(":memory:");
db.exec("PRAGMA foreign_keys = ON");
entry.installCurrentEntryEpoch(db);
const transpile = (file) => ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
let originalTestFetch = async (url) => { throw new Error("no network in tests: " + url); };
// Keep the original global transport slot stable for the real provider custody checks.
globalThis.fetch = (...args) => originalTestFetch(...args);
const stubs = {}, cache = {};
function load(name) {
  if (name === 'node:async_hooks') return require(name);
  // The same pure ES module serves both the browser and the raid hub.
  if (name === '../public/static/raid-utilities341.js' || name === '../public/static/raid-art357.js' || name === '../public/static/titan-roles402.js' || name === '../public/static/titan-bosses404.js' || name === '../public/static/weekly-time394.js') return require(name);
  const key = name.replace(/^\.\.\//, "./");
  if (stubs[key]) return stubs[key];
  const file = path.join(root, "src", name.replace(/^\.\//, "").replace(/^\.\.\//, "") + ".ts");
  const rel = path.relative(path.join(root, "src"), file).replace(/\\/g, "/");
  if (cache[rel]) return cache[rel].exports;
  const mod = { exports: {} };
  cache[rel] = mod;
  const dir = path.dirname(rel);
  new Function("module", "exports", "require", transpile(file))(mod, mod.exports, (p) => load(dir === "." ? p : p.startsWith("../") ? p.slice(3).replace(/^/, "./") : "./" + dir + "/" + p.replace(/^\.\//, "")));
  return mod.exports;
}
const realDiscord = (() => { const m = { exports: {} }; new Function("module", "exports", "require", transpile(path.join(root, "src", "discord.ts")))(m, m.exports, (p) => load(p)); return m.exports; })();
Object.assign(stubs, {
  "./discord": { ...realDiscord, json: (body, status = 200) => ({ status, body, json: async () => body }), reply: (c) => ({ status: 200, body: { type: 4, data: { content: c } } }), verifyInteraction: async () => true, logLine: async () => {}, postMessage: async () => ({ id: "1" }), staffNotice: async () => {}, addRole: async () => {}, removeRole: async () => {}, guildMember: async () => ({ roles: [] }), setNickname: async () => {}, rest: async () => { throw new Error("no REST in tests"); }, explainDiscordError: (e) => String(e) },
  "./dm": { notify: async () => {}, noticeBatch: () => ({ items: [] }), flushNotices: async () => {} },
  "./review": { onVerified: async () => {} },
});
const siteCore = load("./site-core"), indexMod = load("./index");
const MEMBER = "300000000000000003", OTHER = "300000000000000004", DENIED = "300000000000000005", STAFF = "472099715253796864";
// The genuine Worker gates static requests; ASSETS serves only these actual candidate files after admission.
const governanceAssets = { fetch: async (request) => {
  const pathname = new URL(request.url).pathname;
  const files = { "/static/governance/reconciled-book.md": "reconciled-book.md", "/static/governance/organization.json": "organization.json", "/static/governance/olympus-governance-r6.pdf": "olympus-governance-r6.pdf", "/static/governance/olympus-governance-r6.zip": "olympus-governance-r6.zip" };
  for (const name of ["olympus-guide-r6", "olympus-adoption-checklist-r6", "olympus-templates-r6", "olympus-release-preparation"]) files["/static/governance/" + name + ".pdf"] = name + ".pdf";
  if (!Object.hasOwn(files, pathname)) return new Response("Not found", { status: 404 });
  return new Response(fs.readFileSync(path.join(root, "public", "static", "governance", files[pathname])), { headers: { "Content-Type": pathname.endsWith(".pdf") ? "application/pdf" : pathname.endsWith(".zip") ? "application/zip" : pathname.endsWith(".json") ? "application/json" : "text/plain; charset=utf-8" } });
} };
const env = (over = {}) => entry.currentEntryEnvironment({ DB: d1(db), COOKIE_SECRET: "cookie-secret-for-tests-only-0123456789", VERIFY_SECRET: "verify-secret-for-tests", WATCHER_TOKEN: "watcher-token-for-tests-only-0123456789", GUILD_ID: "1549537348516188200", DISCORD_APP_ID: "1550176895671341076", DISCORD_CLIENT_SECRET: "client-secret", DISCORD_PUBLIC_KEY: "00", PUBLIC_BASE_URL: "https://verify.example", SITE_HOST: "guild.example", SITE_GUILD_ID: "236932545793490944", SITE_ADMINS: STAFF, ROLE_OFFICER: "1549581672272625734", ROLE_GUILD_MEMBER: "1549581282227265566", ADMISSION_MODE: "auto", OFFICER_CHARACTERS: "Fern Melder", ROSTER_MIN_MEMBERS: "0", ROSTER_MAX_SHRINK_PCT: "10", CHANNEL_SERVER_LOG: "", CHANNEL_NOTICES: "", CHANNEL_MOD_ALERTS: "", CHANNEL_RECRUITMENT_REVIEW: "", ROLE_MODERATOR: "", ROLE_GUILD_LEADER: "", ROLE_GUILD_MASTER: "", ROLE_RAID_LEADER: "", COMMUNITY_FEATURES: "directory,crafting,privacy_intake,events,attendance,trials,contributions,departures,restrictions", COMMUNITY_ORGANIZERS: OTHER, CONTRIBUTIONS_MODE: "ledger", CONTRIBUTIONS_RETENTION_DAYS: "400", PRIVACY_INTAKE_ENABLED: "true", PRIVACY_INTAKE_MONITORED: "true", PRIVACY_INTAKE_RETENTION_DAYS: "90", ...over });
const ctx = { waitUntil: () => {} };
let ok = 0, n = 0;
const check = (name, cond, ...why) => { n++; if (cond) ok++; else if (why.length) console.log("   ", ...why); console.log((cond ? "PASS " : "FAIL ") + name); };
const now = Math.floor(Date.now() / 1000);
function directEnv(over = {}) {
  const e = env(over);
  return { ...e, DB: load('./privacy-write-admission').createPrivacyWriteAdmissionDatabase(e.DB, 'writer', 'canonical', entry.ENTRY_EPOCH) };
}
async function fixtureRun(sql, ...params) {
  // A separate source-admitted fixture writer never shares an in-flight Native transaction.
  const e = env({ DB: entry.originalNativePort(db) });
  const admitted = load('./privacy-write-admission').createPrivacyWriteAdmissionDatabase(e.DB, 'writer', 'canonical', entry.ENTRY_EPOCH);
  const result = await admitted.prepare(sql).bind(...params).run();
  return { changes: result.meta.changes, lastInsertRowid: result.meta.last_row_id };
}
async function fixtureRows(sql, rows) {
  const admitted = directEnv({ DB: entry.originalNativePort(db) }).DB;
  // Preserve the existing seed order within bounded source-admitted transactions.
  for (let i = 0; i < rows.length; i += 100) await admitted.batch(rows.slice(i, i + 100).map(values => admitted.prepare(sql).bind(...values)));
}
const siteUser = async (id, over = {}) => {
  const row = { username: "u" + id.slice(-2), global_name: null, nick: null, in_server: 1, denied: 0, session_version: 1, first_login: now, last_login: now, ...over };
  (await fixtureRun("INSERT INTO site_users (discord_id, username, global_name, nick, first_login, last_login, in_server, denied, session_version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",id, row.username, row.global_name, row.nick, row.first_login, row.last_login, row.in_server, row.denied, row.session_version));
};
const character = async (id, name, guid) => {
  (await fixtureRun("INSERT INTO members (discord_id) VALUES (?) ON CONFLICT(discord_id) DO NOTHING",id));
  (await fixtureRun("INSERT INTO characters (name_key, name, discord_id, status, bound_at, guid, member_since) VALUES (?, ?, ?, 'member', ?, ?, ?)",name.toLowerCase().split("-")[0], name, id, now - 86400, guid, now - 86400));
};
const originalCookies = new Map();
const cookieFor = async (id) => {
  // Issue once during explicit fixture setup; later requests retain the original
  // session and cannot refresh revoked membership or incarnation facts.
  if (!originalCookies.has(id)) originalCookies.set(id, await entry.issueOriginalEntryCookie(name => load('./' + name), db, env(), id));
  return originalCookies.get(id).cookie;
};
const one = (sql, ...p) => db.prepare(sql).get(...p);
const settle = () => new Promise((r) => setTimeout(r, 0));
async function waitFor(pred, what, ms = 2000) {
  const until = Date.now() + ms;
  while (Date.now() < until) { if (pred()) return true; await new Promise((r) => setTimeout(r, 5)); }
  console.log("    timed out waiting for", what);
  return false;
}
const APP_JS = fs.readFileSync(path.join(root, "public", "static", "app.js"), "utf8");
/** GET / as the existing identity; execute app.js only when the real HTML actually includes its boot. */
async function openPage(who, over = {}, { clockNow, bootTransform } = {}) {
  // .126: fixed DST form fixtures set both page Date.now and its boot clock; the real Worker's clock stays unchanged.
  let pageClockNow = clockNow;
  const PageDate = clockNow === undefined ? Date : class extends Date { static now() { return typeof pageClockNow === "function" ? pageClockNow() : pageClockNow; } };
  const cookie = who ? await cookieFor(who) : null;
  const headers = cookie ? { Cookie: cookie } : {};
  const res = await indexMod.default.fetch(new Request("https://guild.example/", { headers }), env({ ASSETS: governanceAssets, ...over }), ctx);
  const html = await res.text();
  const m = html.match(/<script type="application\/json" id="boot">([\s\S]*?)<\/script>/);
  if (!m) return { response: res, cookie, html, boot: null, app: null };
  const boot = JSON.parse(m[1]);
  if (clockNow !== undefined) boot.now = Math.floor((typeof clockNow === "function" ? clockNow() : clockNow) / 1000); // app.js otherwise cancels PageDate.now through server skew
  if (bootTransform) bootTransform(boot); // test-only malformed boot fixture; no production hook
  const w = makeWindow(JSON.stringify(boot));
  const sandbox = {
    document: w.document, window: w.window, location: w.location, history: w.history, sessionStorage: w.sessionStorage, navigator: { clipboard: { writeText: async () => {} } },
    Node, Element, Text, Event, CSS: { escape: (value) => { if (!/^[a-zA-Z0-9_:-]+$/.test(String(value))) throw Error("unsupported CSS identifier in fixture"); return String(value).replace(/:/g, "\\:"); } }, Intl, Date: PageDate, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Map, Set, Promise, Error, TypeError, Uint8Array, TextDecoder, TextEncoder, AbortController, URL, URLSearchParams, Blob, crypto: globalThis.crypto, btoa, atob, encodeURIComponent, decodeURIComponent, setTimeout, clearTimeout, setInterval, clearInterval, console, parseInt, parseFloat, isNaN, isFinite, Symbol,
    __drop: null, // .100: when set, the real answer to a matching request is thrown away after the Worker handled it (a lost answer)
    __delay: null, // .102: when set, a matching request waits this many milliseconds before the Worker sees it (a slow reply)
    __garble: null, // .104: when set, the Worker's answer to a matching request is replaced by an unreadable 200 page
    __answer: null, // .107: when set and it returns a value, the Worker's answer to a matching request is replaced by that value as a 200 JSON body (a readable but wrong receipt)
    __intercept: null, // RT16 fixture only: an owned gate or early Response before the real Worker; default null.
    __before: null, // .107: when set and true, a matching request fails before the Worker sees it (never sent)
    __hold: null, // .110: when set and it returns a number, the Worker's completed answer to a matching request is held that many ms before the page sees it
    fetch: async (pathname, init = {}) => {
      if (sandbox.__intercept) { const early = await sandbox.__intercept(pathname, init); if (early instanceof Response) return early; }
      const ms = sandbox.__delay ? sandbox.__delay(pathname, init) : 0;
      if (ms) await new Promise((r) => setTimeout(r, ms));
      if (sandbox.__before && sandbox.__before(pathname, init)) throw new TypeError("the network dropped the request"); // .107: before the Worker
      const h2 = { Origin: "https://guild.example", ...(init.headers || {}) };
      if (cookie && init.credentials !== "omit") h2.Cookie = cookie;
      const r = await indexMod.default.fetch(new Request("https://guild.example" + pathname, { method: init.method || "GET", headers: h2, body: init.body }), env({ ASSETS: governanceAssets, ...over }), ctx);
      if (sandbox.__drop && sandbox.__drop(pathname, init)) throw new TypeError("the network dropped the answer");
      if (sandbox.__garble && sandbox.__garble(pathname, init)) return new Response("<!doctype html><title>an edge page</title>", { status: 200, headers: { "Content-Type": "text/html" } }); // .104: a 2xx the browser cannot read, after the Worker handled it
      { const ms2 = sandbox.__hold ? sandbox.__hold(pathname, init) : 0; if (ms2) await new Promise((res) => setTimeout(res, ms2)); } // .110: the answer is complete; the page sees it later
      if (sandbox.__answer) { const sub = sandbox.__answer(pathname, init); if (sub instanceof Response) return sub; if (sub !== null && sub !== undefined) return new Response(JSON.stringify(sub), { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } }); } // .107: a readable but wrong 200, after the Worker handled it
      return r;
    },
  };
  sandbox.globalThis = sandbox; sandbox.self = sandbox;
  // RC-272 (our 925a505, 12 Nov 2026): the Community section row now schedules its sideways scroll with
  // requestAnimationFrame, which every browser has; the minimal window gets it as one later frame.
  sandbox.requestAnimationFrame = (callback) => setTimeout(() => callback(Date.now()), 0);
  sandbox.cancelAnimationFrame = (handle) => clearTimeout(handle);
  vm.runInNewContext(APP_JS, sandbox, { filename: "app.js" });
  await settle();
  return { ...w, response: res, cookie, boot, html, go: async (hash) => { w.location.hash = hash; await settle(); await settle(); }, drop: (fn) => { sandbox.__drop = fn; }, delay: (fn) => { sandbox.__delay = fn; }, garble: (fn) => { sandbox.__garble = fn; }, answer: (fn) => { sandbox.__answer = fn; }, before: (fn) => { sandbox.__before = fn; }, intercept: (fn) => { sandbox.__intercept = fn; }, hold: (fn) => { sandbox.__hold = fn; }, clock: clockNow === undefined ? null : (value) => { if (!Number.isSafeInteger(value)) throw new Error("invalid page fixture clock"); pageClockNow = value; } };
}
// .116: current script-free policy forms, through the real Worker and genuine cookies/tokens.
// This is a finite HTML field reader for these server templates, not a DOM or transport replacement.
const POLICY_CLIENTS = Object.freeze({ contact: "192.0.2.116", reconcile: "192.0.2.117", bound: "192.0.2.118", twoCase: "192.0.2.119", account: "192.0.2.120" });
const policyHTML = async (pathname, { method = "GET", fields, cookie, who, over = {}, headers = {}, client = "contact" } = {}) => {
  if (!Object.prototype.hasOwnProperty.call(POLICY_CLIENTS, client)) throw new Error("unissued policy fixture client");
  const h = new Headers(headers);
  h.set("CF-Connecting-IP", POLICY_CLIENTS[client]);
  const session = who ? await cookieFor(who) : "";
  if (cookie || session) h.set("Cookie", [cookie, session].filter(Boolean).join("; "));
  if (method === "POST") {
    h.set("Origin", "https://guild.example");
    h.set("Content-Type", "application/x-www-form-urlencoded");
  }
  const response = await indexMod.default.fetch(new Request("https://guild.example" + pathname, { method, headers: h, ...(fields ? { body: new URLSearchParams(fields).toString() } : {}) }), env(over), ctx);
  return { response, client, text: await response.text(), cookie: response.headers.get("Set-Cookie")?.split(";")[0] || cookie || "" };
};
const policyFields = (page, action, { collection = "actions", mode } = {}) => {
  if (!["actions", "event_changes", "contribution_decisions"].includes(collection) || (mode !== undefined && !["history", "download"].includes(mode))) throw new Error("unissued policy form selector");
  if (action !== "/privacy/account/export" && (collection !== "actions" || mode !== undefined)) throw new Error("dataset selector requires the account export path");
  const forms = Array.from(page.text.matchAll(/<form method="post" action="([^"]+)">([\s\S]*?)<\/form>/g)).filter(m => m[1] === action).map(m => {
    const fields = Object.create(null);
    for (const field of m[2].matchAll(/<input type="hidden" name="([^"]+)" value="([^"]*)">/g)) {
      if (Object.hasOwn(fields, field[1]) || !/^[A-Za-z0-9_.:-]+$/.test(field[2])) throw new Error("unexpected policy hidden field");
      fields[field[1]] = field[2];
    }
    if (action === "/privacy/account/export") {
      const dataset = fields.collection ?? "actions", control = dataset === "contribution_decisions" ? "contributionDecisions" : dataset === "event_changes" ? "eventChanges" : "actions";
      const names = Array.from(m[2].matchAll(/<input\b[^>]*\bname="([^"]+)"[^>]*>/g), field => field[1]);
      if (!["actions", "event_changes", "contribution_decisions"].includes(dataset) || names.filter(name => name === control).length !== 1 || ["actions","eventChanges","contributionDecisions"].some(other => other !== control && names.includes(other)) || (fields.mode !== undefined && !["history", "download"].includes(fields.mode))) throw new Error("unexpected account dataset form");
      if (dataset !== collection || (mode !== undefined && fields.mode !== mode)) return null;
    }
    return fields;
  }).filter(fields => fields !== null);
  if (forms.length !== 1) throw new Error("one actual policy form required: " + action);
  return forms[0];
};
const policyPost = (page, action, fields = {}, options = {}) => {
  const { form, ...transport } = options;
  return policyHTML(action, { method: "POST", cookie: page.cookie, client: page.client, fields: { ...policyFields(page, action, form), ...fields }, ...transport });
};

const policyCase = async (c, over = {}, client = c.client || "contact") => {
  const page = await policyHTML("/privacy/case", { over, client });
  return policyPost(page, "/privacy/case", { caseId: c.caseId, caseCode: c.caseCode }, { over });
};
const policyReply = async (c, text, client = c.client || "contact") => {
  const page = await policyCase(c, {}, client);
  return { page, fields: { ...policyFields(page, "/privacy/case/reply"), text } };
};
const submitPolicyReply = (r) => policyHTML("/privacy/case/reply", { method: "POST", cookie: r.page.cookie, client: r.page.client, fields: r.fields });
const createPolicyCase = async (details, kind = "access", client = "contact") => {
  const page = await policyHTML("/privacy/contact", { client }), fields = policyFields(page, "/privacy/contact");
  const receipt = await policyPost(page, "/privacy/contact", { kind, details, subjectHint: "", characterHint: "" });
  return { caseId: fields.caseId, caseCode: fields.caseCode, client, status: receipt.response.status, page, receipt };
};
const scriptFreePolicy = (page) => /script-src 'none'/.test(page.response.headers.get("Content-Security-Policy") || "") && !/<script\b|\son[a-z]+\s*=/i.test(page.text);


const texts = (root, sel) => root.querySelectorAll(sel).map((e) => e.textContent.trim());
const byText = (root, sel, text) => root.querySelectorAll(sel).find((e) => e.textContent.trim() === text) || null;
const fire = (el, type) => el.dispatchEvent(new Event(type, { bubbles: true }));

(async () => {
  await siteUser(MEMBER, { global_name: "Mia" }); await character(MEMBER, "Mia One", "Player-1-0001"); await siteUser(OTHER, { global_name: "Oz" }); await character(OTHER, "Oz Two", "Player-1-0002"); await siteUser(DENIED, { global_name: "Dan", denied: 1 }); await siteUser(STAFF, { global_name: "Vik" });

  console.log("\n== the shell: signed out ==");
  const anonymous = await openPage(null);
  {
    const title = "Contribute to the guild bank";
    const receipts = 'a[href="#/community/dues"]';
    check("the Discord sign-in gate omits the contribution prompt and receipts",
      !anonymous.html.includes(title) && !/mail[^<]*gold[^<]*Fern Melder/i.test(anonymous.html)
        && !anonymous.html.includes("#/community/dues"));
    const signedOut = await openPage(MEMBER, {}, { bootTransform: boot => { boot.signedIn = false; } });
    const fallback = signedOut.app.querySelector("main");
    check("the signed-out JavaScript home omits the contribution prompt and receipts",
      fallback.textContent.includes("Sign in with Discord") && !fallback.textContent.includes(title) && !fallback.querySelector(receipts));

    const headings = page => page.app.querySelector("main").querySelectorAll("h1,h2,h3,h4").filter(node => node.textContent === title);
    const memberHeadings = headings(await openPage(MEMBER));
    const card = memberHeadings[0]?.parentElement;
    const mail = card?.querySelector("p");
    check("the signed-in home displays one heading and voluntary mail instructions without a disclosure control",
      memberHeadings.length === 1 && mail?.textContent.includes("voluntary") && mail.textContent.includes("Fern Melder")
        && !mail.closest("details,summary,[hidden]") && !card.querySelector("summary,[aria-expanded]"));
    check("an eligible signed-in member can open contribution receipts", card?.querySelector(receipts)?.textContent.includes("receipts"));
    for (const [group, flag] of [["features", "contributions"], ["capabilities", "applicantWrite"]]) {
      const page = await openPage(MEMBER, {}, { bootTransform: boot => { boot.community[group][flag] = false; } });
      const items = headings(page);
      const item = items[0]?.parentElement;
      check("mail instructions remain visible without a receipts link when "+flag+" is off",
        items.length === 1 && item.textContent.includes("Fern Melder") && !item.querySelector(receipts));
    }
  }
  check(".154 anonymous root is the actual script-free sign-in gate with no app boot or source", anonymous.response.status === 200 && anonymous.boot === null && anonymous.app === null && anonymous.html.includes('href="/auth/login"') && /script-src 'none'/.test(anonymous.response.headers.get("Content-Security-Policy") || "") && !/<script\b|\/static\/app\.(?:js|css)|id="boot"/i.test(anonymous.html));
  check(".167 anonymous entry omits policy navigation, without guild navigation or payload", !anonymous.html.includes('href="/privacy"') && !anonymous.html.includes('href="/terms"') && !anonymous.html.includes('href="/legal/privacy"') && !anonymous.html.includes('href="/legal/terms"') && !/#\/(?:roles|governance|organization|community)|"appointed"|"community"|"settings"/.test(anonymous.html));
  const publicPrivacy = await policyHTML("/legal/privacy"), publicTerms = await policyHTML("/legal/terms");
  check(".196 canonical public policies remain script-free branded readers without default legal navigation", [publicPrivacy, publicTerms].every(p => p.response.status === 200 && scriptFreePolicy(p) && p.text.includes('<main id="policy-content"') && p.text.includes('class="brand"') && p.text.includes('src="/static/olympus-icon.png"') && !p.text.includes('<img src="/static/wow/icon-shield.png"') && p.text.includes('href="/static/policies.css"') && p.text.includes('href="/static/wow-cursor.css"') && p.text.includes('aria-label="On this page"') && !/<nav\b[^>]*aria-label="Policies"|<footer\b|class="footer-links"/.test(p.text) && !p.response.headers.has('Set-Cookie')));
  const oldPrivacy = await policyHTML("/privacy"), oldTerms = await policyHTML("/terms");
  check("retired root policy addresses are empty 410 responses without redirects, sign-in fallback or private payload", oldPrivacy.response.status === 410 && !oldPrivacy.response.headers.has("Location") && oldTerms.response.status === 410 && !oldTerms.response.headers.has("Location") && oldPrivacy.text === "" && oldTerms.text === "" && !oldPrivacy.response.headers.has("Set-Cookie") && !oldTerms.response.headers.has("Set-Cookie"));
  {
    // .210 QA: an application track page reuses the board shell, so it must reset the scroll itself.
    const track210 = await openPage(MEMBER);
    const scrolls210 = [], top210 = () => scrolls210.some(([x, y]) => x === 0 && y === 0);
    track210.window.scrollTo = (...args) => { scrolls210.push(args); };
    await track210.go("#/vote/officer");
    await waitFor(() => track210.app.textContent.includes("No historical applications are listed for this role"), ".210 board read before a track switch");
    scrolls210.length = 0;
    await track210.go("#/vote/raid_leader_na");
    const ballotKeeps210 = !top210();
    scrolls210.length = 0;
    await track210.go("#/vote/member/new");
    await waitFor(() => !!track210.app.querySelector("main")?.dataset.applicationTrack199, ".210 member application track page");
    const enterTop210 = top210();
    scrolls210.length = 0;
    await track210.go("#/vote");
    await waitFor(() => track210.location.hash === "#/vote" && top210(), ".210 back on the board at the top", 8000);
    check(".210 a ballot switch keeps the board's scroll, while entering or leaving an application track page starts at the top", ballotKeeps210 && enterTop210 && top210());
    await track210.go("#/apply");
    await waitFor(() => !!track210.app.querySelector("#f-class"), ".210 application form");
    const req210 = id => track210.app.querySelector("#" + id)?.getAttribute("aria-required");
    check(".210 required application fields announce it (aria-required), optional ones do not", ["f-class", "f-role", "f-region", "f-voice"].every(id => req210(id) === "true") && req210("f-character") === null && req210("f-logs") === null);
  }
  {
    // .210 QA: a mid-session 401 signs the page out; the Staff menu and the Stream Shield toggle must go with it.
    const out210 = await openPage(STAFF);
    const header210 = () => out210.app.querySelector("header")?.textContent || "";
    // Owner directive, 12 Nov 2026: the Staff menu is the Admin menu.
    const before210 = /Admin/.test(header210()) && !!out210.app.querySelector(".stream-shield-toggle");
    out210.answer(pathname => pathname.startsWith("/api/admin/") ? new Response('{"error":"signed_out"}', { status: 401, headers: { "Content-Type": "application/json" } }) : null);
    await out210.go("#/admin");
    await waitFor(() => !/Admin/.test(header210()), ".210 the signed-out header after a 401", 8000);
    check(".210 after a mid-session 401 the header drops the Admin menu and the Stream Shield toggle", before210 && !/Admin/.test(header210()) && !out210.app.querySelector(".stream-shield-toggle"));
    check("CC074 current API 401 replaces the document with the canonical gate and leaves an asset-free transition",
      out210.location.replaced && out210.location.navigated === '/?entry=session-ended' && !!out210.app.querySelector('[data-session-ending]')
      && !out210.app.querySelector('img, header, nav') && !out210.app.textContent.includes('Something went wrong'));
    const expiredEntry = await indexMod.default.fetch(new Request('https://guild.example/?entry=session-ended'), env({ ASSETS: governanceAssets }), ctx);
    const entryHtml = await expiredEntry.text();
    check("CC074 the real Worker serves the normal script-free portal with one finite session-ended message",
      expiredEntry.status === 200 && entryHtml.includes('Enter Olympus') && entryHtml.includes('Your session ended. Sign in with Discord again.')
      && !/<script\b|id="boot"/i.test(entryHtml) && !entryHtml.includes('entry=session-ended'));
    const tool210 = await openPage(MEMBER);
    let confirmations210 = 0;
    tool210.intercept(async pathname => {
      if (pathname !== '/api/me') return;
      confirmations210++;
      return new Response('{"error":"signed_out"}', { status: 401 });
    });
    await tool210.go('#/talents');
    const deniedScript = tool210.document.querySelector('script[src="/static/talents/calculator.js"]');
    deniedScript?.dispatchEvent(new Event('error'));
    await waitFor(() => tool210.location.replaced, 'CC074 current tool session confirmation', 4000);
    check("CC074 a failed protected script only returns to the gate after the current session is checked",
      !!deniedScript && confirmations210 === 1 && tool210.location.navigated === '/?entry=session-ended'
      && !tool210.app.textContent.includes('Something went wrong'));
    const admittedTool = await openPage(MEMBER);
    let admittedChecks = 0;
    admittedTool.before(pathname => { if (pathname === '/api/me') admittedChecks++; return false; });
    await admittedTool.go('#/talents');
    admittedTool.document.querySelector('script[src="/static/talents/calculator.js"]')?.dispatchEvent(new Event('error'));
    const showsLoadError = await waitFor(() => admittedTool.app.textContent.includes('The tool could not be loaded.'), 'CC074 admitted tool remains a load failure', 8000);
    check("CC074 an admitted session with a failed asset keeps its site shell and can reopen the tool",
      showsLoadError && admittedChecks === 1 && !admittedTool.location.replaced && !!byText(admittedTool.app,'button','Sign out'));
    const staleTool = await openPage(MEMBER);
    let staleChecks = 0;
    staleTool.before(pathname => { if (pathname === '/api/me') staleChecks++; return false; });
    await staleTool.go('#/talents');
    const staleScript = staleTool.document.querySelector('script[src="/static/talents/calculator.js"]');
    await staleTool.go('#/roles');
    staleScript?.dispatchEvent(new Event('error'));
    await settle(); await settle();
    check("CC074 a failed asset on a departed view cannot check or change the newer session",
      !!staleScript && staleChecks === 0 && !staleTool.location.replaced && !!byText(staleTool.app,'button','Sign out'));
    const slowTool = await openPage(MEMBER);
    let releaseAssetCheck, assetCheckSignal;
    const heldAssetCheck = new Promise(resolve => { releaseAssetCheck = resolve; });
    slowTool.intercept(async (pathname, init) => {
      if (pathname !== '/api/me') return;
      assetCheckSignal = init.signal;
      return heldAssetCheck;
    });
    await slowTool.go('#/talents');
    slowTool.document.querySelector('script[src="/static/talents/calculator.js"]')?.dispatchEvent(new Event('error'));
    const boundedLoadFailure = await waitFor(() => slowTool.app.textContent.includes('The tool could not be loaded.'), 'CC074 a stalled confirmation shows the original load error', 8000);
    releaseAssetCheck(new Response('{"error":"signed_out"}', { status: 401 }));
    await settle(); await settle();
    check("CC074 a stalled confirmation is bounded and its late reply cannot sign out the tab",
      boundedLoadFailure && assetCheckSignal?.aborted === true && !slowTool.location.replaced && !!byText(slowTool.app,'button','Sign out'));
    const departedTool = await openPage(OTHER);
    await fixtureRun("UPDATE site_users SET in_server=0 WHERE discord_id=?", OTHER);
    try {
      await departedTool.go('#/talents');
      departedTool.document.querySelector('script[src="/static/talents/calculator.js"]')?.dispatchEvent(new Event('error'));
      const returned = await waitFor(() => departedTool.location.replaced, 'CC074 departed identity returns to the portal', 8000);
      const departedGate = await indexMod.default.fetch(new Request('https://guild.example/?entry=session-ended', { headers: { Cookie: departedTool.cookie } }), env({ ASSETS: governanceAssets }), ctx);
      const departedHtml = await departedGate.text();
      check("CC074 departed membership returns to the existing account-help gate after a failed asset",
        returned && departedGate.status === 200 && departedHtml.includes('Join the Asmongold Discord server')
        && departedHtml.includes('href="/privacy/access"') && !/<script\b|id="boot"/i.test(departedHtml));
    } finally { await fixtureRun("UPDATE site_users SET in_server=1 WHERE discord_id=?", OTHER); }
  }
  {
    // .210 QA: a second navigation while "Leave without saving?" is open must not stack a second confirmation.
    const leave210 = await openPage(MEMBER);
    await leave210.go("#/apply");
    await waitFor(() => !!leave210.app.querySelector("#f-experience"), ".210 application form for the leave guard");
    const experience210 = leave210.app.querySelector("#f-experience");
    experience210.value = "QA unsaved answer"; experience210.dispatchEvent(new Event("input", { bubbles: true }));
    leave210.location.hash = "#/vote"; await new Promise(resolve => setTimeout(resolve, 50));
    leave210.location.hash = "#/roles"; await new Promise(resolve => setTimeout(resolve, 50));
    await waitFor(() => leave210.document.body.querySelectorAll("dialog").length > 0, ".210 the leave confirmation");
    const dialogs210 = leave210.document.body.querySelectorAll("dialog").length;
    check(".210 a second navigation while the leave confirmation is open does not stack another", dialogs210 === 1 && leave210.location.hash === "#/apply", String(dialogs210) + " " + leave210.location.hash);
  }
  let page = await openPage(MEMBER);
  {
    const fast = await openPage(MEMBER);
    const header = fast.app.querySelector("header"), footer = fast.app.querySelector("footer");
    await fast.go("#/vote/officer");
    await waitFor(() => fast.app.textContent.includes("No historical applications are listed for this role"), ".167 first board read");
    const boardMain = fast.app.querySelector("main"), roleNav = fast.app.querySelector("nav.role-list"), roleChooser = fast.app.querySelector("select.role-pick"), boardHelp = fast.app.querySelector("details.voting-help");
    boardHelp.open = true;
    let summaryReads = 0, roleReads = 0;
    fast.before((pathname) => { if (pathname === "/api/board") summaryReads++; if (pathname.startsWith("/api/board/")) roleReads++; return false; });
    fast.hold((pathname) => pathname.startsWith("/api/board/") ? 140 : 0);
    await fast.go("#/vote/raid_leader_na");
    check(".167 role navigation renders controls immediately while its fresh role read is pending", !!fast.app.querySelector('.role-item[aria-current="page"]') && fast.app.textContent.includes("Checking applications…") && !fast.app.textContent.includes("No historical applications are listed for this role"));
    check(".177 role changes retain the mounted help/sidebar/chooser and replace private role content while waiting", fast.app.querySelector("main") === boardMain && fast.app.querySelector("nav.role-list") === roleNav && fast.app.querySelector("select.role-pick") === roleChooser && fast.app.querySelector("details.voting-help") === boardHelp && boardHelp.open && fast.app.querySelector(".board-results").getAttribute("aria-busy") === "true" && roleChooser.value === "raid_leader_na");
    await waitFor(() => fast.app.textContent.includes("No historical applications are listed for this role"), ".167 selected role fresh answer");
    check(".167 role switching reuses only summary counts and still reads the selected role afresh", summaryReads === 0 && roleReads === 1);
    check(".177 selected role's settled answer ends its accessible pending state", fast.app.querySelector(".board-results").getAttribute("aria-busy") === "false");
    check(".167 header/avatar/footer nodes stay mounted across routes", fast.app.querySelector("header") === header && fast.app.querySelector("footer") === footer && fast.app.querySelector('nav.nav a[aria-current="page"]').textContent === "Vote");
    await fast.go("#/vote/raid_leader_eu");
    await fast.go("#/roles");
    await new Promise(resolve => setTimeout(resolve, 180));
    check(".167 a late board read cannot replace another page or its navigation", fast.app.querySelector("header") === header && fast.app.querySelector('nav.nav a[aria-current="page"]').textContent === "Roles" && !fast.app.textContent.includes("No historical applications are listed for this role") && !fast.app.textContent.includes("Something went wrong"));
    const cursor = byText(fast.app, "button", "Game cursor");
    cursor.click();
    check(".167 cursor preference is keyboard-operable, tab-local and has a native opt-out", cursor.getAttribute("aria-pressed") === "false" && fast.document.documentElement.getAttribute("data-game-cursor") === "off" && fast.sessionStorage.getItem("olympus.gameCursor") === "off");
    await fast.go("#/");
    check(".167 cursor opt-out survives navigation without an account or settings write", byText(fast.app, "button", "Game cursor").getAttribute("aria-pressed") === "false");
    const named = await openPage(MEMBER, {}, { bootTransform: b => { b.user.nick = "Guild nickname"; b.user.displayName = "Discord display"; b.user.username = "discord.username"; } });
    check(".167 current Discord nickname and username are formatted without an inferred identity", named.app.querySelector(".who .name").textContent === "Guild nickname (discord.username)" && named.app.querySelector(".welcome").textContent.includes("Welcome, Guild nickname (discord.username)"));
  }
  {
    console.log("\n== .177: section titles, keyboard picker and bounded partial-read recovery ==");
    const recoveredBoard = await openPage(MEMBER);
    recoveredBoard.answer(pathname => pathname === "/api/board" ? new Response('{"error":"site_forbidden"}', { status: 403, headers: { "Content-Type": "application/json" } }) : null);
    recoveredBoard.hold(pathname => pathname.startsWith("/api/board/") ? 100 : 0);
    await recoveredBoard.go("#/vote/officer");
    await waitFor(() => recoveredBoard.app.querySelector(".role-pick")?.disabled, ".177 actual summary refusal");
    const refusedPicker = recoveredBoard.app.querySelector(".role-pick");
    check(".177 a current summary403 keeps original form and navigation refusal controls disabled", refusedPicker.disabled && recoveredBoard.app.querySelector(".board-results").getAttribute("aria-busy") === "false");
    recoveredBoard.answer(null); recoveredBoard.hold(null);
    await recoveredBoard.go(recoveredBoard.app.querySelector('a[href="#/vote/raid_leader_na"]').getAttribute("href"));
    await waitFor(() => recoveredBoard.app.textContent.includes("No historical applications are listed for this role"), ".177 admitted replacement role");
    check(".177 sidebar navigation plus a fresh admitted role200 restores only the persistent mobile navigation chooser", recoveredBoard.app.querySelector(".role-pick") === refusedPicker && !refusedPicker.disabled && refusedPicker.value === "raid_leader_na" && recoveredBoard.app.querySelector(".board-results").getAttribute("aria-busy") === "false");
    const titled = await openPage(STAFF);
    const titleCases = [["#/", "Home — Olympus"], ["#/roles", "Roles — Olympus"], ["#/vote/officer", "Officer · Vote — Olympus"], ["#/community/directory", "Community · Discord member list — Olympus"], ["#/admin/settings", "Admin · Settings — Olympus"], ["#/admin/community/claims", "Admin · Character claims — Olympus"], ["#/guide/officer", "Officer guide — Olympus"], ["#/talents/mage", "Mage talents — Olympus"], ["#/updates", "Game updates — Olympus"]];
    for (const [hash, title] of titleCases) { await titled.go(hash); check(".177 section title: " + hash, titled.document.title === title, titled.document.title); }
    let titleBuild, titleOptions;
    // Title/lifecycle-only fixture: the real renderer's focused suites exercise these dependencies.
    const titleAnalysis = { mount: () => ({ update() {}, destroy() {} }) }, titleGuides = { revision: "title-fixture", records: [], sources: [] };
    titled.window.OlympusTalentAnalysis = titleAnalysis; titled.window.OlympusTalentGuides = titleGuides;
    titled.window.OlympusTalents = { mount: (_box, options) => { titleOptions = options; titleBuild = options.onBuildChange; return { destroy() {} }; } };
    await titled.go("#/talents/warrior");
    await waitFor(() => typeof titleBuild === "function", ".177 actual talent title callback");
    check(".185 talent title fixture receives both admitted tool dependencies before its real route callback", titleOptions?.analysis === titleAnalysis && titleOptions?.guideBuilds === titleGuides);
    titleBuild({ className: "druid", build: "" });
    check(".177 talent class changes update title through the real tool callback without a reload", titled.document.title === "Druid talents — Olympus" && titled.location.hash === "#/talents/druid/");
    await titled.go("#/roles"); titleBuild({ className: "mage", build: "" });
    check(".177 a disposed talent tool cannot rename a later page", titled.document.title === "Roles — Olympus");

    const staff = await openPage(STAFF), requests = [];
    staff.before((pathname, init) => { requests.push([pathname, init.method]); return false; });
    let unavailable = true;
    staff.answer(pathname => pathname.startsWith("/api/admin/availability?") && unavailable ? new Response(JSON.stringify({ error: "site_access_unavailable" }), { status: 503, headers: { "Content-Type": "application/json" } }) : null);
    await staff.go("#/admin");
    await waitFor(() => !!byText(staff.app, "button", "Try reading availability again"), ".177 availability refusal");
    const classChoices = staff.app.querySelector('select[aria-label="Which applications"]').querySelectorAll("option").map(option => option.value).filter(key => key.startsWith("class_lead:"));
    const alphabeticalClassKeys = ["druid", "hunter", "mage", "paladin", "priest", "rogue", "shaman", "warlock", "warrior"].map(key => "class_lead:" + key);
    check("the admin availability picker displays all nine Class Leads alphabetically with original keys", JSON.stringify(classChoices) === JSON.stringify(alphabeticalClassKeys));
    const retry = byText(staff.app, "button", "Try reading availability again"), reads = () => requests.filter(([p]) => p.startsWith("/api/admin/availability?"));
    check(".177 a partial availability503 keeps overview and explains the access check without an automatic retry", !!byText(staff.app, "h2", "Applications by first choice") && staff.app.textContent.includes("Your current access could not be checked") && !staff.app.textContent.includes("Request failed (503)") && reads().length === 1);
    unavailable = false; retry.click(); retry.click();
    await waitFor(() => !!staff.app.querySelector("table.heat"), ".177 deliberate fresh availability read");
    check(".177 the retry issues one current GET, recovers in place and never writes", reads().length === 2 && reads().every(([, method]) => method === "GET") && requests.every(([, method]) => method === "GET"));
    const firstChoice = staff.app.querySelector('a[aria-label="Open Officer applications"]');
    check(".177 first-choice summaries expose native named links within the original headed table", !!firstChoice && firstChoice.getAttribute("href") === "#/admin/applications" && !!firstChoice.closest("td") && !!byText(firstChoice.closest("table"), "th", "First choice"));
    firstChoice.click(); await staff.go(firstChoice.getAttribute("href"));
    await waitFor(() => requests.some(([p]) => p.startsWith("/api/admin/applications?")), ".177 first-choice filter");
    const query = requests.filter(([p]) => p.startsWith("/api/admin/applications?")).at(-1)[0];
    check(".177 native first-choice activation retains exact position and clears unrelated filters", query.includes("position=officer") && !/[?&](?:profession|q|status|offset)=/.test(query), query);
    await staff.go("#/admin");
    await waitFor(() => !!staff.app.querySelector("table.heat"), ".177 overview revisit");
    unavailable = true;
    fire(staff.app.querySelector('select[aria-label="Which applications"]'), "change");
    await waitFor(() => !!byText(staff.app, "button", "Try reading availability again"), ".177 another explicit refusal");
    const detachedRetry = byText(staff.app, "button", "Try reading availability again");
    await staff.go("#/roles"); const beforeDetached = reads().length; detachedRetry.click(); await settle();
    check(".177 detached availability recovery cannot read or replace another route", reads().length === beforeDetached && staff.document.title === "Roles — Olympus" && !staff.app.querySelector("table.heat"));

    await staff.go("#/admin/settings");
    await waitFor(() => !!staff.app.querySelector(".picker") && !!staff.app.querySelector("#lead-gm-0"), ".177 appointment search");
    staff.answer(pathname => pathname.startsWith("/api/search?purpose=appointment") ? { siteProfilesVisible: true, results: [{ id: OTHER, label: "On site", shown: "On site", onSite: true, appointmentStatus: "eligible" }, { id: "123456789012345678", label: "Discord only", shown: "Discord only", onSite: false, appointmentStatus: "eligible" }] } : null);
    const input = staff.app.querySelector('.picker input[role="combobox"]'), picker = input.closest(".picker"), checkbox = picker.querySelector('.list-tools input[type="checkbox"]');
    input.value = "fixture"; input.focus(); fire(input, "input");
    await waitFor(() => picker.querySelectorAll('[role="option"]').length === 2, ".177 picker results");
    checkbox.focus(); input.dispatchEvent(new Event("focusout", { bubbles: true }));
    await new Promise(resolve => setTimeout(resolve, 150));
    check(".177 profile filter is a native tabbable checkbox and moving focus into it retains the popup", checkbox.getAttribute("tabindex") === null && !picker.querySelector(".list").hidden && input.getAttribute("aria-expanded") === "true");
    checkbox.checked = true; fire(checkbox, "change");
    check(".177 native checkbox change filters existing results without replacing focus or issuing a save", picker.querySelectorAll('[role="option"]').length === 1 && picker.textContent.includes("On site") && !picker.textContent.includes("Discord only") && staff.document.activeElement === checkbox && !staff.app.querySelector("#lead-names-ok").checked); // CL2-014: appointed roles have their own page; Settings keeps the leadership lists and their tick
    checkbox.dispatchEvent(new Event("keydown", { key: "Escape", bubbles: true }));
    check(".177 Escape closes the keyboard filter popup and returns to its search", picker.querySelector(".list").hidden && staff.document.activeElement === input && input.getAttribute("aria-expanded") === "false");
    input.dispatchEvent(new Event("keydown", { key: "ArrowDown", bubbles: true }));
    await waitFor(() => !picker.querySelector(".list").hidden && picker.querySelectorAll('[role="option"]').length === 1, ".177 explicit picker reopen");
    const next = staff.app.querySelector("#lead-gm-0"); next.focus(); input.dispatchEvent(new Event("focusout", { bubbles: true }));
    await new Promise(resolve => setTimeout(resolve, 150));
    check(".177 leaving the picker closes it without trapping focus or confirming publication", picker.querySelector(".list").hidden && staff.document.activeElement === next && requests.every(([, method]) => method === "GET"));
    const searchesBeforeLeaving = requests.filter(([path]) => path.startsWith("/api/search?")).length;
    input.focus(); input.value = "Leaving before debounce"; fire(input, "input");
    next.focus(); input.dispatchEvent(new Event("focusout", { bubbles: true }));
    await new Promise(resolve => setTimeout(resolve, 500));
    check(".177 leaving before the queued lookup cancels its debounce without a late request or popup reopen", requests.filter(([path]) => path.startsWith("/api/search?")).length === searchesBeforeLeaving && picker.querySelector(".list").hidden && staff.document.activeElement === next);
    // CL2-014 (our a6f591d, 12 Nov 2026): the appointed-role pickers and #appointed-names-ok moved to Admin -> Appointed roles,
    // so the .177 filter-change check is repeated there, on an appointed-role picker and against that page's own consent box.
    const ap177 = await openPage(STAFF), ap177Requests = [];
    ap177.before((pathname, init) => { ap177Requests.push([pathname, (init && init.method) || "GET"]); return false; });
    await ap177.go("#/admin/appointments");
    await waitFor(() => !!ap177.app.querySelector("#appointed-names-ok") && !!ap177.app.querySelector('.appointed-row .picker input[role="combobox"]'), ".177 Appointed roles picker");
    ap177.answer(pathname => pathname.startsWith("/api/search?purpose=appointment") ? { siteProfilesVisible: true, results: [{ id: OTHER, label: "On site", shown: "On site", onSite: true, appointmentStatus: "eligible" }, { id: "123456789012345678", label: "Discord only", shown: "Discord only", onSite: false, appointmentStatus: "eligible" }] } : null);
    const apInput177 = ap177.app.querySelector('.appointed-row .picker input[role="combobox"]'), apPicker177 = apInput177.closest(".picker"), apFilter177 = apPicker177.querySelector('.list-tools input[type="checkbox"]');
    apInput177.value = "fixture"; apInput177.focus(); fire(apInput177, "input");
    await waitFor(() => apPicker177.querySelectorAll('[role="option"]').length === 2, ".177 Appointed roles picker results");
    apFilter177.focus(); apInput177.dispatchEvent(new Event("focusout", { bubbles: true }));
    await new Promise(resolve => setTimeout(resolve, 150));
    apFilter177.checked = true; fire(apFilter177, "change");
    check(".177 (Appointed roles) native checkbox change filters existing results without replacing focus, ticking the page's consent box or issuing a save", apPicker177.querySelectorAll('[role="option"]').length === 1 && apPicker177.textContent.includes("On site") && !apPicker177.textContent.includes("Discord only") && ap177.document.activeElement === apFilter177 && !apPicker177.querySelector(".list").hidden && !ap177.app.querySelector("#appointed-names-ok").checked && ap177Requests.length > 0 && ap177Requests.every(([, method]) => method === "GET"));
    const formatting = APP_JS.slice(APP_JS.indexOf("  const DT ="), APP_JS.indexOf("  const M ="));
    const relative = new Function("nowSec", formatting + "\nreturn ago;")(() => 2000000000);
    check(".177 real relative-date formatter uses singular day and preserves adjacent time bands", relative(2000000000 - 86400) === "1 day ago" && relative(2000000000 - 2 * 86400) === "2 days ago" && relative(2000000000 - 60) === "1 min ago" && relative(2000000000 - 3600) === "1 h ago");
  }
  {
    // An empty id list means every approved name to the server, so the four "selected" reserved-name actions must refuse
    // an empty selection in the page; only "Queue every approved name now" sends [] on purpose, after its own question.
    const t = Math.floor(Date.now() / 1000);
    for (const name of ["Uxone", "Uxtwo"]) await fixtureRun("INSERT INTO site_reserved (owner_id, name, name_key, status, created_at, approved_by, approved_at) VALUES (?, ?, ?, 'approved', ?, ?, ?)", MEMBER, name, name.toLowerCase(), t - 60, STAFF, t - 30);
    const queued = () => one("SELECT COUNT(*) AS n FROM invite_queue").n, queuedBefore = queued();
    const queueBefore = JSON.stringify(db.prepare("SELECT * FROM invite_queue ORDER BY id").all());
    if (one("SELECT 1 FROM invite_queue WHERE name_key IN ('uxone', 'uxtwo')")) throw new Error("reserved-name fixture requires unused queue names");
    const names = await openPage(STAFF), posts = [];
    let queueResponses = 0;
    names.hold(pathname => { if (pathname === "/api/admin/reserved/queue") queueResponses++; return 0; });
    names.before((pathname, init) => { if (pathname.startsWith("/api/admin/reserved/")) posts.push([pathname, init.body]); return false; });
    await names.go("#/admin/names");
    await waitFor(() => !!byText(names.app, "button", "Queue selected now") && !!names.app.querySelector('input[aria-label="Select Uxone"]'), "reserved names with two approved rows");
    for (const label of ["Approve selected", "Unapprove selected", "Release selected", "Queue selected now"]) { byText(names.app, "button", label).click(); await settle(); await settle(); }
    check("reserved names: the four selected-name actions with nothing ticked send nothing, ask nothing and say to tick a name first", posts.length === 0 && !names.document.querySelector("dialog") && queued() === queuedBefore && names.document.body.textContent.includes("Tick at least one name in the list first. Nothing was changed."), JSON.stringify(posts));
    names.answer(pathname => pathname === "/api/admin/reserved/queue" ? new Response(JSON.stringify({ queued: 1, bumped: 0, inGuild: 0 }), { status: 200, headers: { "Content-Type": "application/json" } }) : null);
    const box = names.app.querySelector('input[aria-label="Select Uxone"]'); box.checked = true; fire(box, "change");
    byText(names.app, "button", "Queue selected now").click(); await settle();
    const anyway = names.document.querySelector("dialog") && byText(names.document.querySelector("dialog"), "button", "Queue anyway"); if (anyway) { anyway.click(); await settle(); }
    await waitFor(() => posts.length === 1 && queueResponses === 1, "the completed ticked queue request");
    check("reserved names: a ticked name is still queued by itself", posts.length === 1 && posts[0][0] === "/api/admin/reserved/queue" && JSON.stringify(JSON.parse(posts[0][1]).ids) === JSON.stringify([one("SELECT id FROM site_reserved WHERE name_key = 'uxone'").id]), JSON.stringify(posts));
    await waitFor(() => !!byText(names.app, "button", "Queue every approved name now") && !names.document.querySelector("dialog"), "the redrawn reserved names");
    byText(names.app, "button", "Queue every approved name now").click(); await settle();
    const askAll = names.document.querySelector("dialog"), okAll = askAll && (byText(askAll, "button", "Queue them") || byText(askAll, "button", "Queue anyway"));
    if (okAll) { okAll.click(); await settle(); }
    await waitFor(() => (posts.length === 2 && queueResponses === 2) || !okAll, "the completed deliberate queue-all request");
    check("reserved names: 'Queue every approved name now' still asks first and sends the deliberate empty list", !!okAll && posts.length === 2 && JSON.stringify(JSON.parse(posts[1][1]).ids) === "[]", JSON.stringify(posts));
    if (queueResponses !== 2) throw new Error("reserved-name fixture queue requests did not complete");
    await settle(); await settle();
    names.answer(null); names.before(null); names.hold(null);
    // answer() replaces the receipt after the real Worker: its queue writes must not leak into the later seat cases.
    await fixtureRun("DELETE FROM invite_queue WHERE discord_id = ? AND approved_by = 'site' AND name_key IN ('uxone', 'uxtwo') AND id IN (SELECT queue_id FROM site_reserved WHERE owner_id = ? AND name_key IN ('uxone', 'uxtwo'))", MEMBER, MEMBER);
    await fixtureRun("DELETE FROM site_reserved WHERE name_key IN ('uxone', 'uxtwo')");
    if (JSON.stringify(db.prepare("SELECT * FROM invite_queue ORDER BY id").all()) !== queueBefore) throw new Error("reserved-name fixture did not restore the prior invite queue");
  }
  {
    const pointer = `<@${OTHER}>`;
    const associated = await openPage(MEMBER, {}, { bootTransform: boot => { boot.settings.appointed = { treasurer: "Appointed member" }; } });
    const identity = { role: "treasurer", appointment: pointer, displayName: "Associated display", username: "associated.user", characters: [{ name: "Private Verified Fixture", status: "member", verifiedAt: new Date(now * 1000).toISOString() }], charactersTruncated: false };
    const selectedOfficeRequests197 = []; associated.before(pathname => { if (pathname.startsWith("/api/appointed-identities")) selectedOfficeRequests197.push(pathname); return false; });
    associated.answer(pathname => (pathname === "/api/appointed-identities" || pathname === "/api/appointed-identities?role=treasurer") ? { scope: "qualified_community_readers", revision:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',nextCursor:null,complete:true, identities: [identity] } : null);
    await associated.go("#/roles");
    await waitFor(() => associated.app.textContent.includes("Private Verified Fixture"), ".167 explicit appointment UI projection");
    check(".167 masked general settings still display the fresh admitted appointment identity and verified characters", associated.app.querySelector('[data-role-family203="treasurer"] .role-primary203').textContent.includes("Associated display (associated.user)") && associated.app.textContent.includes("Verified characters: Private Verified Fixture") && !associated.app.textContent.includes(pointer));
    check(".197 the single visible Treasurer record uses its exact closed-office selector", selectedOfficeRequests197.length === 1 && selectedOfficeRequests197[0] === "/api/appointed-identities?role=treasurer");
    associated.answer(pathname => (pathname === "/api/appointed-identities" || pathname === "/api/appointed-identities?role=treasurer") ? { scope: "qualified_community_readers", revision:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',nextCursor:null,complete:true, identities: [{ ...identity, role: "co_gm", characters: [{ ...identity.characters[0], name: "UNAPPOINTED_OFFICE_CHARACTER" }] }, { ...identity, role: "officer", characters: [{ ...identity.characters[0], name: "UNSUPPORTED_OFFICE_CHARACTER" }] }] } : null);
    await associated.go("#/"); await associated.go("#/roles");
    await new Promise(resolve => setTimeout(resolve, 50));
    check(".167 unsupported or currently unappointed office data cannot decorate another appointment", !associated.app.textContent.includes("UNAPPOINTED_OFFICE_CHARACTER") && !associated.app.textContent.includes("UNSUPPORTED_OFFICE_CHARACTER") && associated.app.querySelector('[data-role-family203="treasurer"] .role-primary203').textContent.includes("Filled by appointment"));
    associated.answer(pathname => (pathname === "/api/appointed-identities" || pathname === "/api/appointed-identities?role=treasurer") ? { scope: "qualified_community_readers", revision:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',nextCursor:null,complete:true, identities: [] } : null);
    await associated.go("#/"); await associated.go("#/roles");
    await new Promise(resolve => setTimeout(resolve, 50));
    check(".167 an unavailable admitted identity leaves the generic closed appointment without cached private names", associated.app.querySelector('[data-role-family203="treasurer"] .role-primary203').textContent.includes("Filled by appointment") && !associated.app.textContent.includes("Private Verified Fixture") && !associated.app.textContent.includes("Associated display"));
    associated.answer(pathname => (pathname === "/api/appointed-identities" || pathname === "/api/appointed-identities?role=treasurer") ? { scope: "qualified_community_readers", revision:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',nextCursor:null,complete:true, identities: [identity] } : null);
    associated.hold(pathname => (pathname === "/api/appointed-identities" || pathname === "/api/appointed-identities?role=treasurer") ? 120 : 0);
    await associated.go("#/"); await associated.go("#/roles"); await associated.go("#/");
    await new Promise(resolve => setTimeout(resolve, 160));
    check(".167 departed appointment reads expose no character names on another page", !associated.app.textContent.includes("Private Verified Fixture"));
  }
  {
    const profile = load("./ruleset-profile"), expected = profile.rulesetLabel();
    check("public-beta identity in actual member Worker boot and home agrees with shared module", JSON.stringify(page.boot.meta.ruleset) === JSON.stringify(profile.currentRulesetProfile()) && page.app.querySelector('[data-ruleset-identity="current"]').textContent === expected);
    const memberProfile = await openPage(MEMBER);
    check("signed-in home uses the same beta profile without claiming a release switch", memberProfile.app.querySelector('[data-ruleset-identity="current"]').textContent === expected && !byText(memberProfile.app, "button", "Switch to full release"));
    const hostile = [null, [], {}, { ...profile.currentRulesetProfile(), phase: "full_release", realm: "Synthetic Future Realm" }, { ...profile.currentRulesetProfile(), realm: "Wrong Beta Realm" }, { ...profile.currentRulesetProfile(), realm: "</script><img src=x onerror=alert(1)>" }, { ...profile.currentRulesetProfile(), revision: "unsupported-revision" }, { ...profile.currentRulesetProfile(), faction: "Horde" }, { ...profile.currentRulesetProfile(), realm: 12 }, { ...profile.currentRulesetProfile(), secret: "SYNTHETIC_PRIVATE_SENTINEL" }];
    for (const [i, bad] of hostile.entries()) {
      const malformed = await openPage(MEMBER, {}, { bootTransform: (boot) => { boot.meta.ruleset = bad; } });
      check(`malformed/future ruleset boot ${i + 1} refuses display without HTML or private sentinel`, malformed.app.querySelector('[data-ruleset-identity="current"]').textContent === "Game identity unavailable" && !malformed.app.textContent.includes("SYNTHETIC_PRIVATE_SENTINEL") && !malformed.app.querySelector('img[src="x"]') && !malformed.app.textContent.includes("Synthetic Future Realm"));
    }
    const missing = await openPage(MEMBER, {}, { bootTransform: (boot) => { delete boot.meta.ruleset; } });
    check("missing old-version boot has an explicit unavailable identity instead of an invented default", missing.app.querySelector('[data-ruleset-identity="current"]').textContent === "Game identity unavailable");
  }
  check("member boot carries only its own community subject and current capabilities", page.boot.community.subject.discordId === MEMBER && page.boot.community.features.directory === true && page.boot.community.capabilities.applicantWrite === true);
  check("signed-in member has Roles, Governance and Organization navigation and Sign out", ["Roles", "Governance", "Organization"].every((label) => texts(page.app, "nav.nav a").includes(label)) && !!byText(page.app, "button", "Sign out"));
  // .117 (owner request): omit the public footer links; direct policies and contact routes remain available.
  check("(.117) member footer has no policy, account or contact link row", !page.app.querySelector(".footer-links") && !texts(page.app.querySelector("footer"), "a").includes("Private request"));
  check("the footer names the game artwork as Blizzard's and the fonts as their owners' (.92)", page.app.querySelector("footer").textContent.includes("International Typeface Corporation") && page.app.querySelector("footer").textContent.includes("respective owners"));
  // Use supported ordinary anchor reads: the fixture intentionally has no *= selector operator.
  const footerHasNoPolicyTargets197 = (node) => node.querySelectorAll("a").every((link) => {
    try {
      const target = new URL((link.getAttribute("href") || "").trim(), "https://guild.example/");
      return !/^\/(?:legal\/)?(?:privacy|terms)(?:\.html)?(?:\/|$)/i.test(target.pathname) && !/^#\/(?:legal\/)?(?:privacy|terms)(?:[/?#]|$)/i.test(target.hash);
    } catch { return false; }
  });
  const footerAttribution228 = page.app.querySelector("footer").textContent;
  check(".197 attribution ends at the licence notice and footer contains no Terms/Privacy link", footerAttribution228.endsWith("The site's code licence does not cover the artwork, icons or fonts.") && !footerAttribution228.includes("See the Terms of Service.") && footerHasNoPolicyTargets197(page.app.querySelector("footer")));
  check(".228 footer credits the approved stills separately from the optional game-client render", footerAttribution228.includes("default login backgrounds are custom AI-generated stills") && footerAttribution228.includes("optional portal animation is a guild render"));
  check(".197 footer policy-target check rejects old and current legal routes while accepting the actual brand anchor", ["/legal/privacy", "/legal/terms", "#/legal/privacy", "#/legal/terms", "/privacy", "/terms", "privacy.html", "./terms.html", "https://guild.example/legal/privacy?view=1"].every((href) => {
    const detached = page.document.createElement("footer"), link = page.document.createElement("a");
    link.setAttribute("href", href); detached.appendChild(link);
    return !footerHasNoPolicyTargets197(detached);
  }) && footerHasNoPolicyTargets197(page.app.querySelector("footer")));
  await page.go("#/data");
  check("saved Your data fragment uses the actual replacement navigation to account controls", page.location.navigated === "/privacy/account" && page.location.replaced === true);
  const anonymousAccount = await policyHTML("/privacy/account");
  check("signed-out account controls are script-free, explain the current session requirement and link the private inbox", anonymousAccount.response.status === 200 && scriptFreePolicy(anonymousAccount) && anonymousAccount.text.includes("Account data controls") && anonymousAccount.text.includes("no current site session") && anonymousAccount.text.includes('href="/privacy/contact"') && !anonymousAccount.text.includes('action="/privacy/account/export"'));
  await page.go("#/request");
  check("saved private-request fragment redirects to the canonical contact form", page.location.navigated === "/privacy/contact" && page.location.replaced === true);
  const contact = await policyHTML("/privacy/contact"), contactFields = policyFields(contact, "/privacy/contact");
  check("the real contact form needs no sign-in, has bounded message fields and pre-issued credentials, and executes no script", contact.response.status === 200 && scriptFreePolicy(contact) && contact.text.includes("Save these before submitting") && contact.text.includes('name="details" required maxlength="2000"') && /^[A-Za-z0-9_-]{22}$/.test(contactFields.caseId) && /^[A-Za-z0-9_-]{43}$/.test(contactFields.caseCode));
  check("case credentials are private body fields, with a genuine secure HttpOnly Strict nonce cookie and no address query", contact.cookie.startsWith("__Host-olg_privacy_form=") && /Secure; HttpOnly; SameSite=Strict/.test(contact.response.headers.get("Set-Cookie") || "") && contact.text.includes('action="/privacy/contact"') && !/action="[^"]*\?/.test(contact.text));

  console.log("\n== the current script-free private form, end to end ==");
  const values = [contactFields.caseId, contactFields.caseCode], originalCase = { caseId: values[0], caseCode: values[1] };
  const createFields = { ...contactFields, kind: "deletion", details: "Please delete what you hold about me. I lost my Discord account.", subjectHint: "", characterHint: "" };
  const receipt = await policyHTML("/privacy/contact", { method: "POST", cookie: contact.cookie, fields: createFields });
  check("the real form receipt identifies the saved case and inactivity deadline without claiming an account action", receipt.response.status === 201 && scriptFreePolicy(receipt) && receipt.text.includes(values[0]) && receipt.text.includes("Inactivity deadline") && receipt.text.includes("No account was exported, erased or granted access"));
  const stored = one("SELECT case_id, kind, status FROM community_privacy_cases WHERE case_id = ?", values[0]);
  check("the Worker stores the case number and only the code hash", !!stored && stored.kind === "deletion" && !one("SELECT 1 FROM community_privacy_cases WHERE code_hash = ?", values[1]));
  const caseRead = await policyCase(originalCase);
  check("saved case credentials read its real private conversation and deadline", caseRead.response.status === 200 && scriptFreePolicy(caseRead) && caseRead.text.includes(values[0]) && caseRead.text.includes("received") && caseRead.text.includes("I lost my Discord account") && caseRead.text.includes("Inactivity deadline"));
  const firstReply = await policyReply(originalCase, "I also used the name Mia Two."), replyReceipt = await submitPolicyReply(firstReply);
  check("a genuine case-bound reply writes one message and rereads the conversation", replyReceipt.response.status === 200 && replyReceipt.text.includes("I also used the name Mia Two.") && one("SELECT COUNT(*) AS k FROM community_privacy_messages WHERE case_id = ?", values[0]).k === 2);
  const wrongCode = await policyCase({ caseId: values[0], caseCode: "x".repeat(43) }), missingCase = await policyCase({ caseId: "Q".repeat(22), caseCode: "x".repeat(43) });
  check("wrong code and missing case share the actual unavailable response, exposing no conversation", wrongCode.response.status === 404 && missingCase.response.status === 404 && wrongCode.text.includes("missing, expired or the code is incorrect") && missingCase.text.includes("missing, expired or the code is incorrect") && !wrongCode.text.includes("I lost my Discord account"));
  const off = await openPage(MEMBER, { COMMUNITY_FEATURES: "directory" });
  await off.go("#/request");
  const offContact = await policyHTML("/privacy/contact", { over: { COMMUNITY_FEATURES: "directory" } }), offRead = await policyHTML("/privacy/case", { over: { COMMUNITY_FEATURES: "directory" } });
  check("intake feature off drops the canonical footer link; contact refuses while the read-form route remains available", off.location.navigated === "/privacy/contact" && !off.app.querySelector('.footer-links a[href="/privacy/contact"]') && offContact.response.status === 503 && !offContact.text.includes('action="/privacy/contact"') && offRead.response.status === 200 && offRead.text.includes('action="/privacy/case"'));
  const pausedContact = await policyHTML("/privacy/contact", { over: { PRIVACY_INTAKE_ENABLED: "false" } }), pausedRead = await policyCase(originalCase, { PRIVACY_INTAKE_ENABLED: "false" });
  check("paused new intake honestly refuses contact and preserves actual existing-case read access", pausedContact.response.status === 503 && pausedContact.text.includes("New requests are paused") && pausedRead.response.status === 200 && pausedRead.text.includes(values[0]));



  console.log("\n== the shell: a confirmed member, the directory and the profile editor ==");
  page = await openPage(MEMBER);
  check("a confirmed member sees the admitted Community hub and its directory dropdown, and the boot says confirmedGuildData", !!page.app.querySelector('nav.nav a[href="#/community"]') && page.app.querySelectorAll("details.nav-group").some(group => group.querySelector("summary").textContent === "Community" && group.querySelector('a[href="#/community/directory"]')) && page.boot.community.capabilities.confirmedGuildData === true);
  await page.go("#/community");
  await waitFor(() => !!byText(page.app, "h2", "Discord member list"), "the overview");
  check("the overview keeps directory, profile and member badge, without a footer link row or old Your-data card", !!byText(page.app, "h2", "Discord member list") && !!byText(page.app, "h2", "My profile") && !byText(page.app, "h2", "Your data") && page.app.textContent.includes("confirmed guild member") && !page.app.querySelector(".footer-links"));
  await page.go("#/community/directory");
  // CL2-134 (our a6f591d/1e8baa4, 12 Nov 2026): crafting offers live in the Workshop only, so the directory's button names Member profiles alone.
  check(".196 default member directory leaves optional guild profiles closed until requested, and has no crafting panel", !!byText(page.app, "h2", "Discord member list") && !!byText(page.app, "button", "Show Member profiles") && !byText(page.app, "button", "Show Member profiles and crafting offers") && !byText(page.app, "h2", "Crafting offers"));
  byText(page.app, "button", "Show Member profiles").click();
  await waitFor(() => page.app.textContent.includes("No profiles are listed yet"), "the empty directory");
  check("Member profiles identifies the separate opt-in list and invites the member to list themselves", !!byText(page.app, "h2", "Member profiles") && page.app.textContent.includes("No profiles are listed yet"));
  await page.go("#/community/profile");
  await waitFor(() => !!byText(page.app, "button", "Save"), "the profile form");
  let form = byText(page.app, "button", "Save").closest("form");
  // CL2-138 (our d84a780 and a6f591d): professions follow Classic 1.12 (two primary plus three secondary, skill 0 to 300), so the label states that rule instead of "up to 4".
  check("the profile form: the consent box unticked, the who-sees-this notice, the limits in the labels", !form.querySelector('input[type="checkbox"]').checked && form.textContent.includes("Who sees this") && form.textContent.includes("two primary plus Cooking, Fishing and First Aid; skill up to 300") && form.textContent.includes("up to 10") && form.textContent.includes("up to 50"));
  form.querySelector('input[type="checkbox"]').checked = true; fire(form.querySelector('input[type="checkbox"]'), "change");
  const mainInput = form.querySelector('input[placeholder="First Last"]');
  mainInput.value = "Mia One"; fire(mainInput, "input");
  byText(form, "button", "Add a profession").click();
  let row = form.querySelector('.row[data-kind="profession"]');
  row.children[0].value = "alchemy"; row.children[1].value = "300";
  byText(form, "button", "Add an alt").click();
  form.querySelector('.row[data-kind="alt"] input').value = "Mia Three";
  byText(form, "button", "Add an offer").click();
  row = form.querySelector('.row[data-kind="craft"]');
  row.children[0].value = "alchemy"; row.children[1].value = "Flask of the Titans";
  byText(form, "button", "Save").click();
  await waitFor(() => !!one("SELECT 1 FROM community_profiles WHERE discord_id = ? AND listed = 1", MEMBER), "the saved profile");
  const saved = one("SELECT listed, main_name, main_source, raid_role FROM community_profiles WHERE discord_id = ?", MEMBER);
  check("Save goes through PUT /api/community/profile: listed, the main confirmed by the keeper's own binding, the profession, the alt and the offer stored", !!saved && saved.listed === 1 && saved.main_name === "Mia One" && saved.main_source === "keeper" && one("SELECT skill FROM community_professions WHERE discord_id = ?", MEMBER).skill === 300 && one("SELECT name, proof FROM community_alt_claims WHERE discord_id = ?", MEMBER).proof === "self" && one("SELECT recipe_name FROM community_craft_offers WHERE discord_id = ?", MEMBER).recipe_name === "Flask of the Titans", JSON.stringify(saved));
  await waitFor(() => page.app.textContent.includes("listed") && !!byText(page.app, "span", "confirmed"), "the redrawn form");
  check("  the form is redrawn from the saved profile: listed badge, the main marked confirmed", !!byText(page.app, "span", "Shown in Member profiles") && !!byText(page.app, "span", "confirmed"));
  const other = await openPage(OTHER);
  await other.go("#/community/directory");
  byText(other.app, "button", "Show Member profiles").click();
  await waitFor(() => !!byText(other.app, "h3", "Mia"), "the listed member");
  const card = byText(other.app, "h3", "Mia").closest(".card");
  check("another confirmed member sees the listed profile: display name, the main with the confirmed badge, the alt as claimed, the profession with its skill, the offer; never a Discord id", !!card && card.textContent.includes("Mia One") && !!byText(card, "span", "confirmed") && card.textContent.includes("Mia Three") && !!byText(card, "span", "claimed") && card.textContent.includes("Alchemy") && card.textContent.includes("300") && card.textContent.includes("Flask of the Titans") && !other.app.textContent.includes(MEMBER));
  // CL2-134: the opened directory links to the Workshop instead of embedding a second crafting search; the search is the Workshop's.
  const workshopLink134 = byText(other.app, "a", "Open the Crafters & Artisans Workshop");
  check("CL2-134 the opened directory has no Crafting offers panel and points to the Crafters & Artisans Workshop", !byText(other.app, "h2", "Crafting offers") && !other.app.querySelector('input[type="search"][aria-label="Recipe"]') && !!workshopLink134 && workshopLink134.getAttribute("href") === "#/community/workshop" && !!byText(other.app, "h2", "Member profiles"));
  await other.go("#/community/workshop");
  await waitFor(() => !!byText(other.app, "h2", "Crafting offers"), "the Workshop crafting search");
  const craft = byText(other.app, "h2", "Crafting offers").closest("section");
  craft.querySelector('input[type="search"]').value = "flask";
  byText(craft, "button", "Search").click();
  await waitFor(() => !!byText(craft, "h3", "Flask of the Titans") && craft.textContent.includes("Mia · Alchemy"), "the search result");
  check("the crafting search finds the offer by recipe text, naming the crafter by display name", !!byText(craft, "h3", "Flask of the Titans") && craft.querySelectorAll(".card.craft").length === 1 && craft.textContent.includes("Mia · Alchemy · self-reported skill 300"));

  console.log("\n== slice 2 (.96): the calendar with answers and attendance, the own trial, the own dues ==");
  const apiAs = async (who, method, pathname, body, over = {}) => {
    const headers = { Cookie: await cookieFor(who), Origin: "https://guild.example", "X-Olympus": "2", "Content-Type": "application/json" };
    const res = await indexMod.default.fetch(new Request("https://guild.example" + pathname, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env(over), ctx);
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };
  const token22 = () => { const a = new Uint8Array(16); crypto.getRandomValues(a); return Buffer.from(a).toString("base64url"); };
  const isoAt = (s) => new Date(s * 1000).toISOString();
  const DAY = 86400;
  let r = await apiAs(OTHER, "POST", "/api/community/events", { opId: token22(), title: "Molten Core", details: "Bring flasks.", startsAt: isoAt(now + 3 * DAY), durationMin: 180, capacity: 40, roleTargets: { tank: 2, healer: 8, damage: 30 } });
  check("(fixture) the organizer schedules an event through the real API", r.status === 200 && !!r.body.event && r.body.event.title === "Molten Core", r.status, JSON.stringify(r.body).slice(0, 200));
  const EVENT = r.body.event.id;
  r = await apiAs(OTHER, "POST", "/api/community/events", { opId: token22(), title: "Raid night", startsAt: isoAt(now + 2 * DAY), durationMin: 120 });
  const PAST = r.body.event.id;
  (await fixtureRun("UPDATE community_events SET starts_at = ?, ends_at = ? WHERE id = ?",now - 2 * DAY, now - 2 * DAY + 7200, PAST));
  (await fixtureRun("INSERT INTO community_event_attendance (event_id, discord_id, state, source, reason_code, recorded_by, recorded_at) VALUES (?, ?, 'present', 'officer', 'late', ?, ?)",PAST, MEMBER, OTHER, now - DAY));
  r = await apiAs(OTHER, "POST", "/api/community/events", { opId: token22(), title: "Cancelled run", startsAt: isoAt(now + 5 * DAY), durationMin: 60 });
  const GONE = r.body.event.id;
  r = await apiAs(OTHER, "POST", "/api/community/events/cancel", { eventId: GONE, revision: 1 });
  check("(fixture) a second event is cancelled by its organizer", r.status === 200, r.status, JSON.stringify(r.body).slice(0, 160));
  r = await apiAs(STAFF, "POST", "/api/admin/community/trials", { opId: token22(), discordId: MEMBER, reviewDueAt: isoAt(now + 30 * DAY) });
  check("(fixture) a trial for the member", r.status === 200, r.status, JSON.stringify(r.body).slice(0, 160));
  const MONDAY = (() => { const d = new Date((now - 15 * DAY) * 1000); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return Math.floor(d.getTime() / 1000); })();
  r = await apiAs(STAFF, "POST", "/api/admin/community/contributions", { action: "obligation", discordId: MEMBER, periodStart: isoAt(MONDAY) });
  check("(fixture) a due week for the member", r.status === 200 && r.body.result && r.body.result.id, r.status, JSON.stringify(r.body).slice(0, 160));
  const WEEK_ID = r.body.result && r.body.result.id;
  r = await apiAs(STAFF, "POST", "/api/admin/community/contributions", { action: "evidence", periodStart: isoAt(MONDAY), state: "complete" });
  check("(fixture) the officers attest that week's records", r.status === 200, r.status, JSON.stringify(r.body).slice(0, 160));

  const m2 = await openPage(MEMBER);
  await m2.go("#/community");
  await waitFor(() => !!byText(m2.app, "h2", "Calendar"), "the overview with the new cards");
  check("the overview adds Calendar, My trial and My dues cards, and the tabs", !!byText(m2.app, "h2", "Calendar") && !!byText(m2.app, "h2", "My trial") && !!byText(m2.app, "h2", "My dues") && !!byText(m2.app, "a", "My dues"));
  await m2.go("#/community/calendar");
  await waitFor(() => !!byText(m2.app, "a", "Molten Core") && m2.app.textContent.includes("Raid night"), "the calendar and the attendance record");
  const evCard = byText(m2.app, "a", "Molten Core").closest(".card");
  check("the calendar lists the event with its organizer by display name, the places and the wanted roles; the cancelled one is marked; the past one is not in the window", !!evCard && evCard.textContent.includes("Oz") && evCard.textContent.includes("0 yes of 40 places") && evCard.textContent.includes("2 tanks, 8 healers, 30 damage") && !!byText(m2.app, "span", "cancelled") && !byText(evCard.parentNode, "a", "Raid night"), evCard ? evCard.textContent.slice(0, 300) : "no card");
  check("  my attendance record shows the recorded event as present, arrived late", m2.app.textContent.includes("present (arrived late)") && !!byText(m2.app, "h2", "My attendance"));
  await m2.go(`#/community/calendar/${EVENT}`);
  await waitFor(() => !!byText(m2.app, "button", "Answer"), "the event page");
  let rsvp = byText(m2.app, "button", "Answer").closest("form");
  check("the event page: the answer form with status, character and role, and nobody answered yet", rsvp.querySelectorAll("select").length === 2 && !!rsvp.querySelector('input[placeholder="First Last"]') && m2.app.textContent.includes("Nobody has answered yet"));
  rsvp.querySelectorAll("select")[0].value = "yes";
  rsvp.querySelector('input[placeholder="First Last"]').value = "Mia One";
  rsvp.querySelectorAll("select")[1].value = "healer";
  byText(rsvp, "button", "Answer").click();
  await waitFor(() => !!one("SELECT 1 FROM community_event_signups WHERE event_id = ? AND discord_id = ? AND status = 'yes'", EVENT, MEMBER), "the stored answer");
  const signup = one("SELECT status, character_name, raid_role, revision FROM community_event_signups WHERE event_id = ? AND discord_id = ?", EVENT, MEMBER);
  check("Answer goes through PUT /api/community/events/rsvp: yes, the character and the raid role stored", !!signup && signup.status === "yes" && signup.character_name === "Mia One" && signup.raid_role === "healer", JSON.stringify(signup));
  await waitFor(() => !!byText(m2.app, "span", "you: Yes"), "the redrawn event");
  check("  the page redraws from the Worker: the badge, the count, the signups list with the member by display name, character and role", !!byText(m2.app, "span", "you: Yes") && m2.app.textContent.includes("1 yes of 40 places") && !!byText(m2.app, "td", "Mia") && !!byText(m2.app, "td", "Mia One") && m2.app.textContent.includes("Healer"), m2.app.textContent.slice(0, 200));
  (await fixtureRun("UPDATE community_event_signups SET revision = revision + 1 WHERE event_id = ? AND discord_id = ?",EVENT, MEMBER));
  rsvp = byText(m2.app, "button", "Change my answer").closest("form");
  rsvp.querySelectorAll("select")[0].value = "tentative";
  byText(rsvp, "button", "Change my answer").click();
  await waitFor(() => m2.app.textContent.includes("out of date"), "the stale refusal");
  check("a change with a stale revision is refused in words and the event redrawn from the Worker's fresh state; the stored answer stands", m2.app.textContent.includes("out of date") && one("SELECT status FROM community_event_signups WHERE event_id = ? AND discord_id = ?", EVENT, MEMBER).status === "yes" && !!byText(m2.app, "span", "you: Yes"));
  await m2.go(`#/community/calendar/${GONE}`);
  await waitFor(() => m2.app.textContent.includes("answers are closed"), "the cancelled event page");
  check("a cancelled event: the badge, answers closed, the form disabled", !!byText(m2.app, "span", "cancelled") && m2.app.textContent.includes("answers are closed") && m2.app.querySelector('button[type="submit"]').disabled === true);
  await m2.go(`#/community/calendar/${"Q".repeat(22)}`);
  await waitFor(() => m2.app.textContent.includes("no such event"), "the missing event page");
  check("an unknown event id says so", m2.app.textContent.includes("no such event"));

  // ---------- stage 2 (15 Oct 2026, Codex finding 4): the roster control's receipt discipline ----------
  (await fixtureRun("UPDATE community_event_signups SET status = 'yes' WHERE event_id = ? AND discord_id = ?",EVENT, MEMBER));
  const o2 = await openPage(OTHER);
  await o2.go(`#/community/calendar/${EVENT}`);
  await waitFor(() => !!byText(o2.app, "button", "Save") && !!o2.app.querySelector("table.data select"), "the organizer's roster controls");
  const rosterPick = () => o2.app.querySelector("table.data select"), rosterSave = () => byText(o2.app, "button", "Save"), seen = () => o2.document.body.textContent;
  const decided = () => one("SELECT decision, decision_revision AS revision FROM community_event_signups WHERE event_id = ? AND discord_id = ?", EVENT, MEMBER);
  const lostBars = () => (seen().match(/Roster answer lost/g) || []).length;
  check("the organizer's Who answered table carries a Roster column with a decision select and Save per row; members see no control", !!byText(o2.app, "th", "Roster") && rosterPick().value === "" && !m2.app.querySelector("table.data select"));
  rosterPick().value = "accepted"; rosterSave().click();
  await waitFor(() => seen().includes("Roster: accepted"), "the acknowledged acceptance");
  check("a Save with the closed receipt (ok, the sent decision, revision + 1) is acknowledged in words; the row stays, the select keeps the decision", decided().decision === "accepted" && decided().revision === 1 && rosterPick().value === "accepted" && !rosterSave().disabled);
  let bars = lostBars();
  o2.answer((p) => p === "/api/community/events/decide" ? {} : null);
  rosterPick().value = "bench"; rosterSave().click();
  await waitFor(() => lostBars() > bars, "the lost-answer receipt for a readable but empty 2xx");
  check("a readable 2xx without the receipt (`{}`) is a lost answer: the list is re-read from the Worker and shows the stored decision (bench, revision 2); it never says nothing changed", !seen().includes("Nothing was decided") && decided().decision === "bench" && decided().revision === 2 && rosterPick().value === "bench");
  bars = lostBars();
  o2.answer((p) => p === "/api/community/events/decide" ? { results: [{ ref: "X".repeat(22), result: "ok", decision: "declined", revision: 3 }] } : null);
  rosterPick().value = "declined"; rosterSave().click();
  await waitFor(() => lostBars() > bars, "the lost-answer receipt for a wrong-ref receipt");
  check("a receipt for another ref is not this command's acknowledgement: lost answer, re-read, the stored decision shown (declined, revision 3)", decided().decision === "declined" && decided().revision === 3 && rosterPick().value === "declined");
  o2.answer(null); bars = lostBars();
  o2.drop((p) => p === "/api/community/events/decide");
  rosterPick().value = "accepted"; rosterSave().click();
  await waitFor(() => lostBars() > bars, "the lost-answer receipt for a dropped reply");
  check("a dropped reply (the Worker committed, the page never saw it) re-reads: accepted at revision 4 is shown, nothing resubmitted", decided().decision === "accepted" && decided().revision === 4 && rosterPick().value === "accepted");
  o2.drop(null); bars = lostBars();
  o2.garble((p) => p === "/api/community/events/decide");
  rosterPick().value = "bench"; rosterSave().click();
  await waitFor(() => lostBars() > bars, "the lost-answer receipt for an unreadable reply");
  check("an unreadable 200 is a lost answer too: re-read shows bench at revision 5", decided().decision === "bench" && decided().revision === 5 && rosterPick().value === "bench");
  o2.garble(null);
  (await fixtureRun("UPDATE community_event_signups SET decision_revision = decision_revision + 1 WHERE event_id = ? AND discord_id = ?",EVENT, MEMBER));
  rosterPick().value = "accepted"; rosterSave().click();
  await waitFor(() => seen().includes("Not decided."), "the definite refusal receipt");
  check("a definite refusal (stale revision after another write) says why and re-reads: the select shows the Worker's state", seen().includes("Not decided.") && decided().decision === "bench" && rosterPick().value === "bench");

  // ---------- F4a/F4b (Codex, 15 Oct 04:11): exact receipts; replies bound to the view; sequenced readbacks; truthful readback status ----------
  const memberRef = one("SELECT ref FROM community_refs WHERE discord_id = ?", MEMBER).ref;
  rosterPick().value = ""; rosterSave().click();
  await waitFor(() => seen().includes("Decision cleared."), "the acknowledged clear");
  check("a clear of a decided row is acknowledged by the changed receipt (no decision at revision + 1)", decided().decision === null && decided().revision === 7 && rosterPick().value === "" && !rosterSave().disabled);
  bars = lostBars(); rosterPick().value = ""; rosterSave().click();
  await waitFor(() => seen().includes("No decision to clear."), "the acknowledged no-op clear");
  check("F4a: a clear of an undecided row is the Worker's valid no-op receipt (no decision, unchanged revision): acknowledged in words, never a lost answer", lostBars() === bars && decided().revision === 7 && decided().decision === null && !rosterSave().disabled);
  // F4a coverage (Codex, 05:10): the falsy decisions ride on a genuine clear — where the old `(r.decision || null)` would have taken false/""/0 for null — and the wrong revision is derived from the dispatch-time revision
  for (const [label, fake] of [["decision false on a clear", { decision: false }], ["decision empty string on a clear", { decision: "" }], ["decision 0 on a clear", { decision: 0 }], ["revision + 2", { decision: "accepted", revisionOffset: 2 }], ["revision as text", { decision: "accepted", revisionText: true }]]) {
    const clearing = !(typeof fake.decision === "string" && fake.decision);
    if (clearing) { rosterPick().value = "bench"; rosterSave().click(); await waitFor(() => decided().decision === "bench" && rosterPick().value === "bench" && !rosterSave().disabled, "a decided row to clear"); } // the row is decided (by the Worker and in the control), so the clear is a real command
    bars = lostBars(); const before = decided().revision, revision = fake.revisionText ? String(before + 1) : before + (fake.revisionOffset || 1);
    o2.answer((p) => p === "/api/community/events/decide" ? { results: [{ ref: memberRef, result: "ok", decision: fake.decision, revision }] } : null);
    rosterPick().value = clearing ? "" : "accepted"; rosterSave().click();
    await waitFor(() => lostBars() > bars, `the lost-answer receipt for a malformed receipt (${label})`);
    const expected = clearing ? null : "accepted";
    check(`F4a: a receipt with ${label} is not an acknowledgement: lost answer, re-read, the Worker's state shown (${expected === null ? "cleared" : "accepted"} at ${before + 1})`, decided().decision === expected && decided().revision === before + 1 && rosterPick().value === (expected || "") && !rosterSave().disabled);
  }
  o2.answer(null);
  // F4b: a second row with a control; two overlapping commands whose readbacks come back in reverse order
  const startsAt = one("SELECT starts_at FROM community_events WHERE id = ?", EVENT).starts_at, SECOND = "310000000000000006"; // an id no other case in this fixture seeds
  await siteUser(SECOND, { global_name: "Sol" }); await character(SECOND, "Sol Six", "Player-1-0006");
  (await fixtureRun("INSERT INTO community_refs(discord_id, ref, created_at) VALUES(?, ?, ?)", SECOND, "R".repeat(22), startsAt - 100));
  (await fixtureRun("INSERT INTO community_event_signups(event_id, discord_id, status, revision, rsvp_starts_at, updated_at) VALUES(?, ?, 'yes', 1, ?, ?)", EVENT, SECOND, startsAt, startsAt - 100));
  await o2.go("#/community/calendar"); await o2.go(`#/community/calendar/${EVENT}`); // leave and return: the same hash would not redraw
  const picks = () => [...o2.app.querySelectorAll("table.data select")], saves = () => [...o2.app.querySelectorAll("table.data button")].filter((b) => b.textContent.trim() === "Save"), rows = () => o2.app.querySelectorAll("table.data tbody tr").length;
  await waitFor(() => picks().length === 2 && saves().length === 2, "two rows with roster controls");
  check("fixture: two rows with roster controls", rows() === 2);
  (await fixtureRun("UPDATE community_event_signups SET decision_revision = decision_revision + 1 WHERE event_id = ?", EVENT)); // both commands below are definite refusals (stale)
  const realRosterReply = (pathname, init) => indexMod.default.fetch(new Request("https://guild.example" + pathname, {
    method: init.method || "GET", headers: { Origin: "https://guild.example", ...(init.headers || {}), Cookie: o2.cookie }, body: init.body,
  }), env({ ASSETS: governanceAssets }), ctx);
  let releaseFirstReadback, readbacks = 0;
  const firstReadback = new Promise(resolve => { releaseFirstReadback = resolve; });
  o2.intercept(async (pathname, init) => {
    if (!pathname.startsWith("/api/community/event?id=")) return;
    const reply = await realRosterReply(pathname, init);
    if (++readbacks === 1) await firstReadback;
    return reply;
  });
  picks()[0].value = "accepted"; saves()[0].click();
  const firstReadbackHeld = await waitFor(() => readbacks === 1, "the first completed roster readback waits at the gate", 8000);
  picks()[1].value = "bench"; saves()[1].click();
  const newerReadbackPainted = await waitFor(() => readbacks === 2 && seen().includes("Not decided."), "the newer roster readback paints first", 8000);
  releaseFirstReadback();
  await settle(); await settle();
  check("F4b: two overlapping row commands with reversed readbacks: the late readback is discarded, the list holds each row once and the latest readback's state", firstReadbackHeld && newerReadbackPainted && rows() === 2 && picks().length === 2 && JSON.stringify(picks().map((p) => p.value).sort()) === JSON.stringify(db.prepare("SELECT COALESCE(decision, '') AS d FROM community_event_signups WHERE event_id = ? ORDER BY d").all(EVENT).map((r) => r.d)) && (seen().match(/Not decided\./g) || []).length === 1, JSON.stringify([rows(), picks().map((p) => p.value), (seen().match(/Not decided\./g) || []).length, readbacks]));
  o2.intercept(null);
  // a failed readback says so, never that the list was re-read
  (await fixtureRun("UPDATE community_event_signups SET decision_revision = decision_revision + 1 WHERE event_id = ?", EVENT));
  o2.before((p) => p.startsWith("/api/community/event?id="));
  picks()[0].value = "accepted"; saves()[0].click();
  await waitFor(() => seen().includes("could not be re-read"), "the truthful failed-readback receipt");
  check("F4b: when the readback after a refusal fails, the page says the list could not be re-read, never that it was", seen().includes("could not be re-read") && !seen().includes("was re-read"));
  o2.before(null);
  // a reply that arrives after the page moved on changes nothing on the new view; the Worker's state stands
  await o2.go("#/community/calendar"); await o2.go(`#/community/calendar/${EVENT}`); await waitFor(() => picks().length === 2 && saves().length === 2, "reload with two rows");
  o2.hold((p) => p === "/api/community/events/decide" ? 300 : 0);
  picks()[0].value = "declined"; saves()[0].click();
  await o2.go("#/community/calendar"); // leave while the Worker's answer is held
  await new Promise((resolve) => setTimeout(resolve, 600));
  check("F4b: a reply held until after the page moved on changes nothing on the new view (no toast, no receipt bar, no roster controls), while the Worker's decision stands", !o2.app.querySelector("table.data select") && !seen().includes("Roster: declined") && !seen().includes("Roster answer lost") && one("SELECT COUNT(*) AS n FROM community_event_signups WHERE event_id = ? AND decision = 'declined'", EVENT).n === 1);
  o2.hold(null);
  const counts2 = () => o2.app.textContent;

  // ---------- F4b.1/F4b.2 (Codex's independent v4 review, 15 Oct 05:10): replaced rows and pagination share the view's ownership; no shell effect from a departed operation ----------
  const status401 = () => new Response('{"error":"signed_out"}', { status: 401, headers: { "Content-Type": "application/json" } });
  const status409 = () => new Response('{"error":"reload","message":"The site has been updated."}', { status: 409, headers: { "Content-Type": "application/json" } });
  const reload2 = async () => { await o2.go("#/community/calendar"); await o2.go(`#/community/calendar/${EVENT}`); await waitFor(() => picks().length === 2 && saves().length === 2, "the event page with two rows"); };
  const dbDecisions = () => db.prepare("SELECT discord_id, decision FROM community_event_signups WHERE event_id = ? ORDER BY discord_id").all(EVENT).map((r) => r.decision || "");
  const acceptedCount = () => db.prepare("SELECT COUNT(*) AS n FROM community_event_signups WHERE event_id = ? AND decision = 'accepted'").get(EVENT).n;
  // F4b.2 (a): an older successful command whose reply is held while the rows are replaced and the replacement row is acknowledged anew
  await reload2();
  let releaseOlderReply, ownsOlderCommand = false, olderReplyHeld = false;
  const olderReplyGate = new Promise(resolve => { releaseOlderReply = resolve; });
  o2.intercept(async (pathname, init) => {
    if (pathname !== "/api/community/events/decide" || ownsOlderCommand) return;
    ownsOlderCommand = true;
    const reply = await realRosterReply(pathname, init);
    olderReplyHeld = true;
    await olderReplyGate;
    return reply;
  });
  picks()[0].value = "declined"; saves()[0].click();
  const commandReplyHeld = await waitFor(() => olderReplyHeld, "the Worker reply waiting at the explicit gate", 8000);
  check("fixture: row 0's command is committed by the Worker while its reply is held", commandReplyHeld && dbDecisions().includes("declined"));
  (await fixtureRun("UPDATE community_event_signups SET decision_revision = decision_revision + 1 WHERE event_id = ? AND decision IS NULL", EVENT)); // row 1's next command is stale
  picks()[1].value = "bench"; saves()[1].click();
  await waitFor(() => seen().includes("Not decided."), "row 1's refusal and the readback that replaces the rows", 8000);
  const fresh0 = picks().findIndex((p) => p.value === "declined");
  check("fixture: the readback replaced the rows and shows row 0's committed decision", picks().length === 2 && fresh0 >= 0);
  picks()[fresh0].value = "bench"; saves()[fresh0].click();
  const newerReplyPainted = await waitFor(() => dbDecisions().filter((d) => d === "bench").length === 1 && seen().includes("Roster: on the bench."), "the replacement row's newer acknowledgement", 8000);
  releaseOlderReply();
  await settle(); await settle();
  check("F4b.2: the older command's reply, arriving after the rows were replaced and the replacement row acknowledged, says nothing and changes nothing (no 'declined' toast, the newest decision shown, the counts current)", newerReplyPainted && !seen().includes("Roster: declined.") && picks()[fresh0].value === "bench" && !dbDecisions().includes("declined") && counts2().includes(`${acceptedCount()} accepted`));
  o2.intercept(null);
  // F4b.2 (b): a pagination response held across a readback that replaced the table is discarded; the cursor stays the readback's
  const extra = Array.from({ length: 100 }, (_, i) => "31000000000000" + String(100 + i));
  for (const who of extra) { await siteUser(who, { global_name: "Page " + who.slice(-3) }); await character(who, "Page " + who.slice(-3), "Player-9-" + who.slice(-4)); }
  await fixtureRows("INSERT INTO community_refs(discord_id, ref, created_at) VALUES(?, ?, ?)", extra.map((who, i) => [who, "P".repeat(19) + String(100 + i), startsAt - 50]));
  await fixtureRows("INSERT INTO community_event_signups(event_id, discord_id, status, revision, rsvp_starts_at, updated_at) VALUES(?, ?, 'yes', 1, ?, ?)", extra.map((who, i) => [EVENT, who, startsAt, startsAt - 50 + i]));
  const showMore = () => byText(o2.app, "button", "Show more");
  await o2.go("#/community/calendar"); await o2.go(`#/community/calendar/${EVENT}`);
  await waitFor(() => rows() === 100 && !!showMore() && !showMore().hidden, "the first page of 100 rows with Show more");
  o2.hold((p) => p.includes("cursor=") ? 400 : 0);
  showMore().click(); // page 2 held
  await new Promise((resolve) => setTimeout(resolve, 30));
  (await fixtureRun("UPDATE community_event_signups SET decision_revision = decision_revision + 1 WHERE event_id = ?", EVENT));
  picks()[0].value = "accepted"; saves()[0].click(); // a refusal: its readback replaces the first page (not held)
  await waitFor(() => seen().includes("Not decided."), "the readback during the held page");
  await new Promise((resolve) => setTimeout(resolve, 600)); // the held page arrives now
  check("F4b.2: a page response held across a readback that replaced the table is discarded: 100 rows, no stale append", rows() === 100);
  o2.hold(null);
  showMore().click();
  await waitFor(() => rows() === 102, "the second page appended from the readback's cursor");
  check("F4b.2: the cursor stayed the readback's: Show more appends the second page once (102 rows) and then hides", rows() === 102 && showMore().hidden);
  // F4b.1 (b): a 401 held until after the page moved on changes nothing on the new view
  const o3 = await openPage(OTHER); await o3.go(`#/community/calendar/${EVENT}`);
  const picks3 = () => [...o3.app.querySelectorAll("table.data select")], saves3 = () => [...o3.app.querySelectorAll("table.data button")].filter((b) => b.textContent.trim() === "Save");
  await waitFor(() => picks3().length >= 2 && saves3().length >= 2, "a fresh organizer page");
  const signedIn3 = () => !!byText(o3.app, "button", "Sign out"), said3 = (t) => o3.document.body.textContent.includes(t);
  o3.hold((p) => p === "/api/community/events/decide" ? 300 : 0); o3.answer((p) => p === "/api/community/events/decide" ? status401() : null);
  picks3()[0].value = "declined"; saves3()[0].click();
  await o3.go("#/community/calendar"); await new Promise((resolve) => setTimeout(resolve, 600));
  check("F4b.1: a 401 held until after the page moved on signs nothing out, toasts nothing and redraws nothing", signedIn3() && !said3("You were signed out") && !o3.document.body.querySelector(".reload-bar"));
  o3.hold(null); o3.answer(null);
  // F4b.1 (c): a reload reply held until after the page moved on, answering a departed readback, shows no reload notice
  await o3.go(`#/community/calendar/${EVENT}`); await waitFor(() => picks3().length >= 2 && saves3().length >= 2, "the organizer page again");
  (await fixtureRun("UPDATE community_event_signups SET decision_revision = decision_revision + 1 WHERE event_id = ?", EVENT)); // the next command is a definite refusal, so a readback follows
  o3.hold((p) => p.startsWith("/api/community/event?id=") ? 300 : 0); o3.answer((p) => p.startsWith("/api/community/event?id=") ? status409() : null);
  picks3()[0].value = "accepted"; saves3()[0].click();
  await new Promise((resolve) => setTimeout(resolve, 100)); // the refusal is back; its readback is held
  await o3.go("#/community/calendar"); await new Promise((resolve) => setTimeout(resolve, 600));
  check("F4b.1: a reload reply held until after the page moved on shows no reload notice, no toast and no receipt bar", signedIn3() && !o3.document.body.querySelector(".reload-bar") && !said3("Roster answer lost") && !said3("Not decided."));
  o3.hold(null); o3.answer(null);
  // F4b.1 (a): a 401 to a current roster command still signs the shell out (the ordinary behaviour is kept)
  await o3.go(`#/community/calendar/${EVENT}`); await waitFor(() => picks3().length >= 2 && saves3().length >= 2, "the organizer page a third time");
  o3.answer((p) => p === "/api/community/events/decide" ? status401() : null);
  picks3()[0].value = "accepted"; saves3()[0].click();
  await waitFor(() => said3("You were signed out"), "the ordinary sign-out on a current 401");
  check("F4b.1: a 401 to a current roster command still signs the shell out (ordinary behaviour kept)", said3("You were signed out") && !signedIn3());
  o3.answer(null);

  // ---------- F4b.1 follow-up (Codex Root's v5 review, 15 Oct 05:30): the context refresh after a current 403 carries the row's ownership ----------
  const contextReal = await (await indexMod.default.fetch(new Request("https://guild.example/api/community/context", { headers: { Cookie: await cookieFor(OTHER), Origin: "https://guild.example", "X-Olympus": "2" } }), env({ ASSETS: governanceAssets }), ctx)).json();
  const contextChanged = { ...contextReal, features: { ...contextReal.features, events: false } }; // a context whose adoption is visible: the Calendar tab goes
  const status403 = () => new Response('{"error":"not_organizer"}', { status: 403, headers: { "Content-Type": "application/json" } });
  const calendarTab = () => !!byText(o2.app, "a", "Calendar");
  const reloadEvent = async () => { await o2.go("#/community/calendar"); await o2.go(`#/community/calendar/${EVENT}`); await waitFor(() => picks().length >= 2 && saves().length >= 2 && calendarTab(), "the event page with controls and the Calendar tab"); };
  // (a) a changed context reply held until after the page moved on: nothing adopted, nothing redrawn
  await reloadEvent();
  let fakeContexts = 1, heldContexts = 1;
  o2.answer((p) => p === "/api/community/events/decide" ? status403() : (p === "/api/community/context" && fakeContexts-- > 0 ? contextChanged : null));
  o2.hold((p) => p === "/api/community/context" && heldContexts-- > 0 ? 300 : 0);
  picks()[0].value = "accepted"; saves()[0].click();
  await waitFor(() => fakeContexts === 0 || heldContexts === 0, "the refused command's context refresh in flight", 1500);
  await o2.go("#/community/calendar"); await new Promise((resolve) => setTimeout(resolve, 600));
  check("F4b.1 follow-up: a changed context reply held until after the page moved on adopts nothing and redraws nothing (the Calendar tab stays, still signed in, no reload notice)", calendarTab() && !!byText(o2.app, "button", "Sign out") && !o2.document.body.querySelector(".reload-bar"));
  o2.answer(null); o2.hold(null);
  // (b) the same after a readback replaced the rows: the controls stay, nothing adopted
  await reloadEvent();
  const originalPickers = picks();
  let releaseContext, contextHeld = false, contextDelivered = false, refusals = 0;
  const contextGate = new Promise(resolve => { releaseContext = resolve; });
  o2.answer((p) => p === "/api/community/events/decide" && refusals++ === 0 ? status403() : null);
  o2.intercept(async (pathname, init) => {
    if (pathname !== "/api/community/context" || contextHeld) return;
    const response = await realRosterReply(pathname, init);
    if (!response.ok) return response;
    contextHeld = true;
    await contextGate;
    contextDelivered = true;
    return Response.json(contextChanged);
  });
  picks()[0].value = "accepted"; saves()[0].click(); // the refused command starts the held context refresh
  const staleContextHeld = await waitFor(() => contextHeld, "the held context refresh", 8000);
  (await fixtureRun("UPDATE community_event_signups SET decision_revision = decision_revision + 1 WHERE event_id = ?", EVENT));
  picks()[1].value = "bench"; saves()[1].click(); // a definite refusal: its readback replaces the rows
  const contextRowsReplaced = await waitFor(() => {
    const currentPickers = picks();
    return currentPickers.length === originalPickers.length && currentPickers[1] !== originalPickers[1]
      && seen().includes("Not decided.");
  }, "the readback that replaces the rows", 8000);
  releaseContext();
  await settle(); await settle();
  check("F4b.1 follow-up: a changed context reply arriving after the rows were replaced adopts nothing: the controls stay and the Calendar tab stays", staleContextHeld && contextRowsReplaced && contextDelivered && calendarTab() && picks().length >= 2 && saves().length >= 2);
  o2.answer(null); o2.intercept(null);
  // (c) the positive: a current refresh adopts the changed context and redraws
  await reloadEvent();
  fakeContexts = 1;
  o2.answer((p) => p === "/api/community/events/decide" ? status403() : (p === "/api/community/context" && fakeContexts-- > 0 ? contextChanged : null));
  picks()[0].value = "accepted"; saves()[0].click();
  await waitFor(() => !calendarTab(), "the current refresh adopting the changed context");
  check("F4b.1 follow-up: a current refusal's context refresh still adopts a changed context and redraws (the Calendar tab goes)", !calendarTab() && !!byText(o2.app, "button", "Sign out"));
  o2.answer(null);
  // ---------- .186 (m1): an unchanged context refresh keeps the context object, so identity owners such as the Army reader stay current ----------
  {
    const army186 = await openPage(MEMBER), mounts186 = [];
    army186.window.OlympusGuildQRProtocol = {};
    army186.window.OlympusSanitizedExport = {}; // Loading prerequisite only; this existing check observes mount/disposal ownership, not sanitizer behavior.
    army186.window.OlympusArmyReader = { mount(box, options) { const call = { options, destroyed: 0 }; mounts186.push(call); return { destroy() { call.destroyed++; } }; } };
    const bootContext186 = army186.boot.community, refusedProfile186 = () => new Response('{"error":"community_disabled"}', { status: 403, headers: { "Content-Type": "application/json" } });
    let contextAnswers186 = 0, contextReply186 = null, heldProfiles186 = 0, contextReads186 = 0;
    // A context reply built by this check records when the page has read its body; what the page does after that is promise jobs only.
    const contextResponse186 = (reply) => { const response = new Response(JSON.stringify(reply), { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } }), text = response.text.bind(response); response.text = async () => { const body = await text(); contextReads186++; return body; }; return response; };
    army186.answer((p) => { if (p === "/api/community/context") { contextAnswers186++; return contextReply186 === null ? null : contextResponse186(contextReply186); } return p === "/api/community/profile" ? refusedProfile186() : null; });
    army186.hold((p) => p === "/api/community/profile" && heldProfiles186-- > 0 ? 300 : 0);
    const armyCalendar186 = () => !!byText(army186.app, "a", "Calendar");
    // A refused profile read answered after the page moved on to Army reaches the ungated refreshCommunity() while the reader is mounted.
    const staleRefusal186 = async (reply) => {
      contextReply186 = reply; heldProfiles186 = 1; const before = contextAnswers186, reads = contextReads186;
      await army186.go("#/community/profile"); await army186.go("#/community/army");
      await waitFor(() => mounts186.length > 0 && mounts186.at(-1).destroyed === 0 && mounts186.at(-1).options.isCurrent(), "the mounted Army reader");
      const mounted = mounts186.at(-1), count = mounts186.length;
      await waitFor(() => contextAnswers186 === before + 1, "the stale refusal's context refresh", 1500);
      // Settle on an observable point rather than a wall-clock sleep: a built reply must have been read by the page, and then full
      // event-loop turns drain the remaining promise jobs of refreshCommunity, so the negative checks below cannot run early.
      if (reply !== null) await waitFor(() => contextReads186 === reads + 1, "the page reading the context reply", 1500);
      for (let turn = 0; turn < 10; turn++) await settle();
      return { mounted, count };
    };
    const real186 = await staleRefusal186(null);
    check(".186 an unchanged context refresh keeps the community object: the mounted Army reader stays current and nothing is redrawn", contextAnswers186 === 1 && real186.mounted.options.isCurrent() && real186.mounted.destroyed === 0 && mounts186.length === real186.count && armyCalendar186() && !!army186.app.querySelector("[data-army-qr-review]"));
    const later186 = await staleRefusal186({ ...bootContext186, now: bootContext186.now + 7 });
    check(".186 a context equal apart from its server read time is unchanged too: the same reader stays current, no redraw", contextAnswers186 === 2 && later186.mounted.options.isCurrent() && later186.mounted.destroyed === 0 && mounts186.length === later186.count && armyCalendar186());
    const subject186 = await staleRefusal186({ ...bootContext186, subject: { discordId: "999999999999999999" } });
    await waitFor(() => mounts186.length === subject186.count + 1, "the redraw after a changed subject");
    check(".186 a context that changes only its subject is adopted and redrawn once: the old reader is disposed and one new current reader mounts", contextAnswers186 === 3 && !subject186.mounted.options.isCurrent() && subject186.mounted.destroyed === 1 && mounts186.length === subject186.count + 1 && mounts186.at(-1).options.isCurrent() && mounts186.at(-1).destroyed === 0 && armyCalendar186());
    const changed186 = await staleRefusal186({ ...bootContext186, features: { ...bootContext186.features, events: false } });
    await waitFor(() => mounts186.length === changed186.count + 1, "the redraw after a changed context");
    check(".186 a changed context is still adopted and redrawn once: the old reader is disposed, one new current reader mounts and the Calendar tab goes", contextAnswers186 === 4 && !changed186.mounted.options.isCurrent() && changed186.mounted.destroyed === 1 && mounts186.length === changed186.count + 1 && mounts186.at(-1).options.isCurrent() && !armyCalendar186());
    army186.answer(null); army186.hold(null);
  }
  await m2.go("#/community/trial");
  await waitFor(() => !!byText(m2.app, "span", "active"), "the trial page");
  check("the member's own trial: active, the start, the review date, what a trial is", !!byText(m2.app, "span", "active") && m2.app.textContent.includes("Review due") && m2.app.textContent.includes("Nothing on this page changes a role"));
  await m2.go("#/community/dues");
  await waitFor(() => !!byText(m2.app, "button", "Acknowledge"), "the dues page");
  check("the dues page: the due week with its stage and the acknowledge button, the policy in words, the mail reference, no payments yet", m2.app.textContent.includes("due; a notice may be given") && m2.app.textContent.includes("Weekly dues of 1g") && !!m2.app.querySelector("code.case-value") && m2.app.textContent.includes("No payments have been recorded") && m2.app.textContent.includes("records complete"));
  byText(m2.app, "button", "Acknowledge").click();
  await waitFor(() => !!one("SELECT 1 FROM community_contribution_obligations WHERE id = ? AND acknowledged_at IS NOT NULL", WEEK_ID), "the acknowledgement");
  check("Acknowledge goes through POST /api/community/contributions/acknowledge: the dated contact fact and its journal row stored", !!one("SELECT 1 FROM community_contribution_obligations WHERE id = ? AND acknowledged_at IS NOT NULL", WEEK_ID) && !!one("SELECT 1 FROM community_contribution_decisions WHERE obligation_id = ? AND action = 'contact_acknowledged'", WEEK_ID));
  await waitFor(() => m2.app.textContent.includes("acknowledged ") && !byText(m2.app, "button", "Acknowledge"), "the redrawn ledger");
  check("  the row redraws from the returned ledger: acknowledged with its date, the stage acknowledged, no button left", m2.app.textContent.includes("acknowledged ") && !byText(m2.app, "button", "Acknowledge"));
  const noLedger = await openPage(MEMBER, { CONTRIBUTIONS_MODE: "off" });
  await noLedger.go("#/community/dues");
  await waitFor(() => !!byText(noLedger.app, "span", "read-only"), "the ledger off");
  check("with the ledger mode off the dues page is read-only: the badge, the notice, the recorded week still shown, no button (the Worker answers the ledger read-only, not a refusal)", !!byText(noLedger.app, "span", "read-only") && noLedger.app.textContent.includes("acknowledgements are off") && noLedger.app.textContent.includes("acknowledged ") && !byText(noLedger.app, "button", "Acknowledge"), noLedger.app.textContent.slice(0, 300));
  const noCal = await openPage(MEMBER, { COMMUNITY_FEATURES: "directory" });
  await noCal.go("#/community/calendar");
  await settle(); await settle();
  check("with events off: no Calendar card or tab, and the calendar address says it is not switched on", !byText(noCal.app, "a", "Calendar") && noCal.app.textContent.includes("not switched on"));

  console.log("\n== slice 3 (.98): the organizer's event pages and the staff pages ==");
  // the organizer (OTHER, listed in COMMUNITY_ORGANIZERS with a confirmed character)
  const org = await openPage(OTHER);
  await org.go("#/community/calendar");
  await waitFor(() => !!byText(org.app, "a", "Schedule an event"), "the organizer's calendar");
  check("an organizer sees Schedule an event on the calendar", !!byText(org.app, "a", "Schedule an event"));
  await org.go("#/community/calendar/new");
  await waitFor(() => !!byText(org.app, "button", "Schedule"), "the event form");
  let evForm = byText(org.app, "button", "Schedule").closest("form");
  const eventTitleControl = evForm.querySelector('#f-ev-title');
  const eventDurationControl = evForm.querySelector('#f-ev-duration');
  byText(evForm, "button", "Schedule").click();
  check("CC065 empty event title focuses and describes the invalid field",
    org.document.activeElement === eventTitleControl && eventTitleControl.getAttribute('aria-invalid') === 'true'
    && eventTitleControl.getAttribute('aria-describedby').includes('err-ev-title') && !evForm.querySelector('#err-ev-title').hidden);
  const startLocal = (() => { const d = new Date((now + 4 * DAY) * 1000); const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; })();
  eventTitleControl.value = "Onyxia";
  evForm.querySelector("textarea").value = "Cloaks on.";
  evForm.querySelector('input[type="datetime-local"]').value = startLocal;
  eventDurationControl.value = "1";
  byText(evForm, "button", "Schedule").click();
  await waitFor(() => eventDurationControl.getAttribute('aria-invalid') === 'true', "the Worker duration refusal and focus");
  check("CC065 the real duration refusal moves focus, clears the old error and preserves the unsent draft",
    org.document.activeElement === eventDurationControl && !evForm.querySelector('#err-ev-duration').hidden
    && eventTitleControl.getAttribute('aria-invalid') === 'false' && evForm.querySelector('#err-ev-title').hidden
    && eventTitleControl.value === 'Onyxia' && evForm.querySelector('textarea').value === 'Cloaks on.'
    && !one("SELECT 1 FROM community_events WHERE title = 'Onyxia'"));
  eventDurationControl.value = "90";
  evForm.querySelectorAll('input[type="number"]')[1].value = "40";
  evForm.querySelector('input[data-role="tank"]').value = "2";
  byText(evForm, "button", "Schedule").click();
  await waitFor(() => !!one("SELECT 1 FROM community_events WHERE title = 'Onyxia'"), "the scheduled event");
  const ony = one("SELECT id, details, duration_min, capacity, role_targets, created_by, revision FROM community_events WHERE title = 'Onyxia'");
  check("Schedule goes through POST /api/community/events: the row with details, duration, capacity, the wanted roles and the organizer as creator", !!ony && ony.details === "Cloaks on." && ony.duration_min === 90 && ony.capacity === 40 && JSON.parse(ony.role_targets).tank === 2 && ony.created_by === OTHER, JSON.stringify(ony));
  await waitFor(() => org.location.hash === `#/community/calendar/${ony.id}` && !!byText(org.app, "a", "Edit"), "the new event's page with organizer links");
  check("  the page moves to the new event, which shows Edit and Attendance to its organizer", !!byText(org.app, "a", "Edit") && !!byText(org.app, "a", "Attendance") && !!byText(org.app, "span", "you organize this"));
  await org.go(`#/community/calendar/${ony.id}/edit`);
  await waitFor(() => !!byText(org.app, "button", "Save changes"), "the edit form");
  evForm = byText(org.app, "button", "Save changes").closest("form");
  evForm.querySelector('input[type="text"]').value = "Onyxia (40)";
  byText(evForm, "button", "Save changes").click();
  await waitFor(() => one("SELECT title FROM community_events WHERE id = ?", ony.id).title === "Onyxia (40)", "the renamed event");
  check("Save changes goes through POST /api/community/events/update with the revision: the title changed, the revision advanced", one("SELECT title, revision FROM community_events WHERE id = ?", ony.id).revision === ony.revision + 1);
  (await fixtureRun("UPDATE community_events SET revision = revision + 1 WHERE id = ?",ony.id));
  evForm = byText(org.app, "button", "Save changes").closest("form");
  evForm.querySelector('input[type="text"]').value = "Onyxia (stale)";
  byText(evForm, "button", "Save changes").click();
  await waitFor(() => org.app.textContent.includes("changed since this page loaded") || org.app.textContent.includes("out of date"), "the stale refusal");
  check("  a stale revision is refused in words and the form redrawn from the Worker's fresh event; nothing changed", (org.app.textContent.includes("changed since this page loaded") || org.app.textContent.includes("out of date")) && one("SELECT title FROM community_events WHERE id = ?", ony.id).title === "Onyxia (40)");
  await org.go(`#/community/calendar/${PAST}/attendance`);
  await waitFor(() => !!byText(org.app, "td", "Mia"), "the attendance list");
  let attRow = byText(org.app, "td", "Mia").closest("tr");
  check("the attendance page lists the recorded member with the stored state and note", !!attRow && attRow.textContent.includes("recorded") && !!byText(attRow, "button", "Change") && attRow.querySelectorAll("select").length === 2);
  attRow.querySelectorAll("select")[0].value = "absent";
  byText(attRow, "button", "Change").click();
  await waitFor(() => one("SELECT state FROM community_event_attendance WHERE event_id = ? AND discord_id = ?", PAST, MEMBER).state === "absent", "the changed attendance");
  const att = one("SELECT state, reason_code, revision, recorded_by FROM community_event_attendance WHERE event_id = ? AND discord_id = ?", PAST, MEMBER);
  check("Change goes through POST /api/community/attendance/record with the row's revision: absent, no note, the revision advanced, the organizer as recorder", att.state === "absent" && att.reason_code === null && att.revision === 2 && att.recorded_by === OTHER, JSON.stringify(att));
  await org.go(`#/community/calendar/${EVENT}/attendance`);
  await waitFor(() => org.app.textContent.includes("once the event has started"), "the not-started notice");
  check("attendance for an event that has not started: the notice, the controls disabled", org.app.textContent.includes("once the event has started") && !!org.app.querySelector("tbody select") && org.app.querySelector("tbody select").disabled === true);
  const notOrg = await openPage(MEMBER);
  await notOrg.go("#/community/calendar/new");
  // Owner ruling of 13 Nov 2026 (our 9fe27b8): the create page asks the calendar list for canCreate before it refuses, and the refusal names who may schedule.
  await waitFor(() => !!byText(notOrg.app, "h2", "Schedule an event"), "the scheduling page's answer");
  check("a member who is not an organizer gets the organizer notice on the scheduling page", notOrg.app.textContent.includes("Scheduling events is for officers (the Leader, the High Council, Officers and Raid Leaders), guild organizers and site administrators.") && !notOrg.app.querySelector("form") && !byText(notOrg.app, "button", "Schedule"));

  // the staff pages (STAFF is SITE_ADMINS; no character, so a staff member, not an organizer)
  const adm = await openPage(STAFF);
  await adm.go("#/admin/community");
  await waitFor(() => !!byText(adm.app, "h2", "Officer digest"), "the digest page");
  check("Admin → Community: the digest state (off, no channel), the counts with the trial due and the claim waiting", !!byText(adm.app, "span", "switched off") && adm.app.textContent.includes("character claims to review") && !!byText(adm.app, "h2", "Coverage report"));
  byText(adm.app, "button", "Read the coverage report").click();
  await waitFor(() => adm.app.textContent.includes("No roster export yet"), "the coverage answer");
  check("  the coverage report with no export says so (the Worker's unavailableReason), with its limitations", adm.app.textContent.includes("No roster export yet") && adm.app.querySelectorAll("ul li").length >= 4);
  await adm.go("#/admin/community/trials");
  await waitFor(() => !!byText(adm.app, "button", "Extend"), "the trials page");
  const trialRow = byText(adm.app, "button", "Extend").closest("tr");
  check("the trials page lists the member's active trial with its dates", trialRow.textContent.includes("Mia") && trialRow.textContent.includes(MEMBER) && !!byText(trialRow, "span", "active"));
  const dueBefore = one("SELECT review_due_at, revision FROM community_trials WHERE discord_id = ?", MEMBER);
  byText(trialRow, "button", "Extend").click();
  await waitFor(() => one("SELECT review_due_at FROM community_trials WHERE discord_id = ?", MEMBER).review_due_at > dueBefore.review_due_at, "the extended trial");
  const trialAfter = one("SELECT review_due_at, status, revision FROM community_trials WHERE discord_id = ?", MEMBER);
  check("Extend goes through POST /api/admin/community/trials/update with the revision: extended, the review date moved, the revision advanced", trialAfter.status === "extended" && trialAfter.review_due_at > dueBefore.review_due_at && trialAfter.revision === dueBefore.revision + 1, JSON.stringify(trialAfter));
  await waitFor(() => !!byText(adm.app, "span", "extended"), "the redrawn trial list");
  check("  the list redraws with the new status", !!byText(adm.app, "span", "extended"));
  // a departure item, seeded as the intake writes it
  const DEP = "D".repeat(22);
  (await fixtureRun("INSERT INTO community_departure_reviews (id, discord_id, character_key, character_name, proof_key, kind, observed_at, status, created_at, revision, retain_until) VALUES (?, ?, 'oz two', 'Oz Two', 'oz', 'left', ?, 'open', ?, 1, ?)",DEP, OTHER, now - 3600, now - 3000, now + 30 * DAY));
  await adm.go("#/admin/community/departures");
  await waitFor(() => !!byText(adm.app, "button", "Acknowledge"), "the departures page");
  const depRow = byText(adm.app, "button", "Acknowledge").closest("tr");
  check("the departures page lists the open item with the character, what happened and the member", depRow.textContent.includes("Oz Two") && depRow.textContent.includes("left the guild") && !!byText(depRow, "button", "Open a restriction case"));
  byText(depRow, "button", "Acknowledge").click();
  await waitFor(() => one("SELECT status FROM community_departure_reviews WHERE id = ?", DEP).status === "acknowledged", "the acknowledged item");
  check("Acknowledge goes through POST /api/admin/community/departures/update: acknowledged, reviewed by the admin", one("SELECT status, reviewed_by FROM community_departure_reviews WHERE id = ?", DEP).reviewed_by === STAFF);
  byText(adm.app, "button", "Read the return review").click();
  await waitFor(() => adm.app.textContent.includes("Nobody with an active case") || adm.app.textContent.includes("Generated"), "the return review");
  check("  the return review reads (nobody has returned under an active case yet)", adm.app.textContent.includes("Nobody with an active case"));
  await adm.go("#/admin/community/cases");
  await waitFor(() => !!byText(adm.app, "button", "Open a case"), "the cases page");
  let caseForm = byText(adm.app, "button", "Open a case").closest("form");
  caseForm.querySelector('input[type="text"]').value = MEMBER;
  byText(caseForm, "button", "Open a case").click();
  await waitFor(() => !!byText(adm.document.body, "button", "Open the case"), "the confirmation dialog");
  check("  opening a case asks for confirmation first (a dialog naming the member and the category)", byText(adm.document.body, "button", "Open the case").closest("dialog").textContent.includes(MEMBER));
  byText(adm.document.body, "button", "Open the case").click();
  await waitFor(() => !!one("SELECT 1 FROM community_restriction_cases WHERE discord_id = ?", MEMBER), "the opened case");
  const cs = one("SELECT id, category, set_by, review_at, expires_at FROM community_restriction_cases WHERE discord_id = ?", MEMBER);
  check("Open a case goes through POST /api/admin/community/restrictions (action create) after the confirmation: a conduct removal case with the default dates, set by the admin", !!cs && cs.category === "conduct_removal" && cs.set_by === STAFF && cs.review_at > now + 170 * DAY && cs.expires_at > now + 360 * DAY, JSON.stringify(cs));
  await waitFor(() => !!byText(adm.app, "button", "Watch the member's characters"), "the case card");
  byText(adm.app, "button", "Watch the member's characters").click();
  await waitFor(() => !!one("SELECT 1 FROM community_restriction_characters WHERE case_id = ?", cs.id), "the watch-list");
  check("  Watch the member's characters adds the keeper-bound character to the case's watch-list by its proof", one("SELECT character_name, guid FROM community_restriction_characters WHERE case_id = ?", cs.id).character_name === "Mia One");
  await waitFor(() => adm.app.textContent.includes("Mia One (pinned by GUID") , "the redrawn case");
  check("  the card redraws with the watched character pinned by GUID and the Remove button", adm.app.textContent.includes("pinned by GUID") && !!byText(adm.app, "button", "Remove"));
  await adm.go("#/admin/community/ledger");
  await waitFor(() => !!byText(adm.app, "button", "Read the ledger"), "the ledger page");
  adm.app.querySelector('input[placeholder="Discord user ID"]').value = MEMBER;
  byText(adm.app, "button", "Read the ledger").click();
  await waitFor(() => !!byText(adm.app, "button", "Set state"), "the member's ledger");
  check("the staff ledger shows the member's week with its id, the acknowledgement and the actions", adm.app.textContent.includes("acknowledged") && adm.app.textContent.includes(`(#${WEEK_ID})`) && !!byText(adm.app, "button", "Record the payment") && !!byText(adm.app, "span", "ledger open"));
  adm.app.querySelector('input[placeholder="source id"]').value = "mail-ui-1";
  adm.app.querySelector('input[placeholder="copper"]').value = "10000";
  byText(adm.app, "button", "Record the payment").click();
  await waitFor(() => !!one("SELECT 1 FROM community_contribution_receipts WHERE source_id = 'mail-ui-1'"), "the recorded payment");
  const rcpt = one("SELECT amount_copper, matched_discord_id, observer_discord_id, status FROM community_contribution_receipts WHERE source_id = 'mail-ui-1'");
  check("Record the payment goes through the staff action: matched to the member, observed by the admin, 1g", rcpt.amount_copper === 10000 && rcpt.matched_discord_id === MEMBER && rcpt.observer_discord_id === STAFF && rcpt.status === "matched", JSON.stringify(rcpt));
  await waitFor(() => adm.app.textContent.includes("mail-ui-1"), "the redrawn ledger with the payment");
  byText(adm.app, "button", "Allocate credit").click();
  await waitFor(() => !!one("SELECT 1 FROM community_contribution_allocation_events WHERE obligation_id = ? AND amount_copper = 10000", WEEK_ID), "the allocation");
  check("  Allocate credit pays the week from the payment; the ledger redraws paid", !!one("SELECT 1 FROM community_contribution_allocation_events WHERE obligation_id = ? AND amount_copper = 10000", WEEK_ID));
  await waitFor(() => adm.app.textContent.includes("open · paid"), "the paid week");
  check("  the week shows as paid", adm.app.textContent.includes("open · paid"));
  await adm.go("#/admin/community/inbox");
  await waitFor(() => !!byText(adm.app, "button", "Open"), "the inbox");
  check("the private inbox lists the open case from the public form with its kind and the requester's last message", adm.app.textContent.includes("requester wrote last") && adm.app.textContent.includes("deletion"));
  byText(adm.app, "button", "Open").click();
  await waitFor(() => !!byText(adm.app, "button", "Update the case"), "the case detail");
  check("  the case detail shows the conversation and the warning about ownership", adm.app.querySelectorAll(".card.message").length >= 1 && adm.app.textContent.includes("proves nothing about who owns an account"));
  adm.app.querySelectorAll("select").find((sel) => sel.querySelectorAll("option").some((o) => o.value === "in_review")).value = "in_review";
  adm.app.querySelector("textarea").value = "We are looking into it.";
  byText(adm.app, "button", "Update the case").click();
  await waitFor(() => !!one("SELECT 1 FROM community_privacy_messages WHERE author = 'staff' AND text = 'We are looking into it.'"), "the staff reply");
  const pcase = one("SELECT c.status FROM community_privacy_cases c JOIN community_privacy_messages m ON m.case_id = c.case_id WHERE m.text = 'We are looking into it.'");
  check("Update the case goes through POST /api/admin/community/privacy-requests/update: the status in review and the staff reply stored", pcase && pcase.status === "in_review");
  await adm.go("#/admin/community/claims");
  await waitFor(() => !!byText(adm.app, "button", "Confirm"), "the claims page");
  const claimRow = byText(adm.app, "button", "Confirm").closest("tr");
  check("the claims page lists the member's claimed alt", claimRow.textContent.includes("Mia Three") && claimRow.textContent.includes("alt (claimed)"));
  byText(claimRow, "button", "Confirm").click();
  await waitFor(() => one("SELECT status FROM community_alt_claims WHERE name = 'Mia Three'").status === "officer_confirmed", "the confirmed claim");
  check("Confirm goes through POST /api/admin/community/directory/alt: officer_confirmed, reviewed by the admin", one("SELECT status, reviewed_by FROM community_alt_claims WHERE name = 'Mia Three'").reviewed_by === STAFF);
  await waitFor(() => adm.app.textContent.includes("0 claims waiting"), "the redrawn claims");
  check("  the list redraws with nothing waiting", adm.app.textContent.includes("0 claims waiting"));
  const notAdmin = await openPage(MEMBER);
  await notAdmin.go("#/admin/community/ledger");
  await settle(); await settle();
  check("a member who is not a site admin never reaches the admin pages (the home page instead)", !byText(notAdmin.app, "h2", "Community") && !notAdmin.app.textContent.includes("Contribution ledger"));

  console.log("\n== .100: the eight .93 repairs (Codex, 09:23) ==");
  const APP_CSS = fs.readFileSync(path.join(root, "public", "static", "app.css"), "utf8");
  // The removed requester SPA no longer has Retry/Discard buttons. Reconcile a lost form answer by a genuine read.
  const heldFormReply = await policyReply(originalCase, "Did this arrive?", "reconcile");
  const msgsBefore = one("SELECT COUNT(*) AS k FROM community_privacy_messages WHERE case_id = ?", values[0]).k;
  const deliberatelyUnseenReply = await submitPolicyReply(heldFormReply); // actual response retained; simulate that the user did not receive it
  check("a submitted reply whose answer is not used is stored once, without any fabricated rollback", deliberatelyUnseenReply.response.status === 200 && one("SELECT COUNT(*) AS k FROM community_privacy_messages WHERE case_id = ?", values[0]).k === msgsBefore + 1);
  const sameFormReplay = await submitPolicyReply(heldFormReply), afterLostRead = await policyCase(originalCase, {}, "reconcile");
  check("resubmitting the exact original form replays one message and the real case read reconciles the lost answer", sameFormReplay.response.status === 200 && afterLostRead.text.includes("Did this arrive?") && one("SELECT COUNT(*) AS k FROM community_privacy_messages WHERE case_id = ?", values[0]).k === msgsBefore + 1);
  check("case access and submission uncertainty are explicitly distinguished from account authority", afterLostRead.text.includes("does not verify an account or authorise deletion") && contact.text.includes("not an automatic export or deletion"));
  (await fixtureRun("DELETE FROM community_privacy_messages WHERE case_id = ?",values[0]));
  (await fixtureRun("DELETE FROM community_privacy_cases WHERE case_id = ?",values[0]));
  const unavailableRead = await policyCase(originalCase, {}, "reconcile");
  check("a fresh read after case removal is unavailable and contains no old conversation", unavailableRead.response.status === 404 && unavailableRead.text.includes("missing, expired or the code is incorrect") && !unavailableRead.text.includes("Did this arrive?"));

  const pf = await openPage(MEMBER);
  await pf.go("#/community/profile");
  await waitFor(() => !!byText(pf.app, "button", "Save"), "the profile form");
  let pform = byText(pf.app, "button", "Save").closest("form");
  check("F8: the profession and offer selects have accessible names, the removals name what they remove", !!pform.querySelector('select[aria-label="Profession"]') && !!pform.querySelector('select[aria-label="Offer profession"]') && !!pform.querySelector('button[aria-label="Remove this profession"]') && !!pform.querySelector('button[aria-label="Remove this alt"]'));
  (await fixtureRun("UPDATE community_profiles SET revision = revision + 1 WHERE discord_id = ?",MEMBER));
  pform.querySelectorAll("select")[0].value = "tank";
  byText(pform, "button", "Save").click();
  await waitFor(() => pf.app.textContent.includes("changed elsewhere"), "the stale notice");
  check("F4: a stale revision (409 with the current profile) is explained with the current version; the draft is kept in the form; nothing saved", pf.app.textContent.includes("changed elsewhere") && pform.querySelectorAll("select")[0].value === "tank" && one("SELECT raid_role FROM community_profiles WHERE discord_id = ?", MEMBER).raid_role !== "tank" && !!byText(pf.app, "button", "Reload and discard my draft"));
  byText(pform, "button", "Save").click();
  await waitFor(() => one("SELECT raid_role FROM community_profiles WHERE discord_id = ?", MEMBER).raid_role === "tank", "the deliberate save");
  check("  Save again applies the draft over the current version deliberately", one("SELECT raid_role FROM community_profiles WHERE discord_id = ?", MEMBER).raid_role === "tank");
  const accessRefreshRequests = [];
  pf.before((pathname) => { if (pathname === "/api/community/directory" || pathname === "/api/community/context") accessRefreshRequests.push(pathname); return false; });
  (await fixtureRun("UPDATE site_users SET denied = 1 WHERE discord_id = ?",MEMBER));
  await pf.go("#/community/directory");
  byText(pf.app, "button", "Show Member profiles").click(); // CL2-134: the button names Member profiles only
  await waitFor(() => pf.app.textContent.includes("no longer have access"), "the fresh shell");
  check("F5: a 403 re-reads the context once and the shell follows it: the Community tab gone, the page says the access ended", pf.app.textContent.includes("no longer have access") && !texts(pf.app, "nav.nav a").includes("Community") && accessRefreshRequests.filter((pathname) => pathname === "/api/community/directory").length === 1 && accessRefreshRequests.filter((pathname) => pathname === "/api/community/context").length === 1);
  pf.before(null);
  (await fixtureRun("UPDATE site_users SET denied = 0 WHERE discord_id = ?",MEMBER));
  check("F6: a crafting continuation is bound to the query that produced it (a changed filter restarts the search)", /cursorFor/.test(APP_JS) && APP_JS.includes("The filters changed; the search starts again"));
  check("F7: the themed field style covers password and date inputs; long headings and case values wrap on narrow screens", APP_CSS.includes('input[type="password"]') && APP_CSS.includes('input[type="date"]') && /\.plaque h2[^}]*overflow-wrap: anywhere/.test(APP_CSS) && /\.case-value[^}]*overflow-wrap: anywhere/.test(APP_CSS));

  console.log("\n== .101: every control of the organizer and staff pages has an accessible name ==");
  // a control is named by an enclosing <label>, a <label for=> pointing at its id (fieldBox), or an aria-label
  const unnamed = (root) => root.querySelectorAll("select, input, textarea").filter((el) => !el.closest("label") && !el.getAttribute("aria-label") && !(el.getAttribute("id") && root.querySelector(`label[for="${el.getAttribute("id")}"]`)) && el.getAttribute("type") !== "hidden" && el.getAttribute("aria-hidden") !== "true").map((el) => `${el.tagName}:${el.getAttribute("placeholder") || el.className || "?"}`);
  const adm3 = await openPage(STAFF);
  const pages = [["#/admin/community/trials", "Extend"], ["#/admin/community/departures", "Read the return review"], ["#/admin/community/cases", "Open a case"], ["#/admin/community/inbox", "Private requests"], ["#/admin/community/claims", "Character claims"]];
  for (const [hash, marker] of pages) {
    await adm3.go(hash);
    await waitFor(() => adm3.app.textContent.includes(marker), hash);
    check(`${hash}: no select, input or textarea without a label or an accessible name`, unnamed(adm3.app).length === 0, JSON.stringify(unnamed(adm3.app)));
  }
  await adm3.go("#/admin/community/ledger");
  await waitFor(() => !!byText(adm3.app, "button", "Read the ledger"), "the ledger page");
  adm3.app.querySelector('input[placeholder="Discord user ID"]').value = MEMBER;
  byText(adm3.app, "button", "Read the ledger").click();
  await waitFor(() => !!byText(adm3.app, "button", "Set state"), "the member's ledger");
  check("#/admin/community/ledger with a member loaded: every per-row control named", unnamed(adm3.app).length === 0, JSON.stringify(unnamed(adm3.app)));
  await org.go(`#/community/calendar/${PAST}/attendance`);
  await waitFor(() => !!byText(org.app, "td", "Mia"), "the attendance list");
  check("the attendance page: the per-row state and note selects named", unnamed(org.app).length === 0, JSON.stringify(unnamed(org.app)));

  console.log("\n== .102: the three .96 repairs (Codex, 10:00) ==");
  const cal = await openPage(MEMBER);
  await cal.go("#/community/calendar");
  await waitFor(() => !!byText(cal.app, "a", "Molten Core"), "the calendar");
  const rangeNow = cal.app.querySelector(".plaque .btn-row span").textContent;
  const calendarMore102 = byText(byText(cal.app, "h2", "Calendar").closest("section"), "button", "Show more");
  let slowed = false, completedCalendar102 = 0;
  cal.delay((p) => { if (!slowed && p.startsWith("/api/community/events?from=")) { slowed = true; return 150; } return 0; });
  cal.hold((p) => { if (p.startsWith("/api/community/events?from=")) completedCalendar102++; return 0; });
  try {
    byText(cal.app, "button", "Earlier").click(); // a slow reply for the earlier window…
    await settle();
    byText(cal.app, "button", "Later").click(); // …then back to the current window before it arrives
    const settledCalendar102 = await waitFor(() => completedCalendar102 === 2 && !calendarMore102.disabled, "both original calendar replies and current window settlement");
    await settle(); await settle();
    check("F96-1: a reply for a window the viewer has left is discarded: the current window's rows once each, its range shown, no stale status", settledCalendar102 && completedCalendar102 === 2 && cal.app.querySelectorAll("a").filter((a) => a.textContent === "Molten Core").length === 1 && cal.app.querySelector(".plaque .btn-row span").textContent === rangeNow && !cal.app.textContent.includes("Nothing is scheduled in this window"), JSON.stringify(texts(cal.app, ".card h3 a")));
  } finally { cal.delay(null); cal.hold(null); }
  const MONDAY2 = MONDAY - 7 * DAY;
  r = await apiAs(STAFF, "POST", "/api/admin/community/contributions", { action: "obligation", discordId: MEMBER, periodStart: isoAt(MONDAY2) });
  const WEEK2_ID = r.body.result && r.body.result.id;
  r = await apiAs(STAFF, "POST", "/api/admin/community/contributions", { action: "evidence", periodStart: isoAt(MONDAY2), state: "complete" });
  check("(fixture) a second due week with complete records for the member", r.status === 200 && !!WEEK2_ID);
  const dues2 = await openPage(MEMBER);
  await dues2.go("#/community/dues");
  await waitFor(() => !!byText(dues2.app, "button", "Acknowledge"), "the dues page with a week to acknowledge");
  HOOKS.afterBatch = async (_i, sqls) => { if (sqls.some(sql => /UPDATE community_contribution_obligations SET acknowledged_at\s*=/.test(sql))) { HOOKS.afterBatch = null; await fixtureRun("UPDATE site_users SET denied = 1 WHERE discord_id = ?", MEMBER); } }; // after the actual acknowledgement commits, before the Worker's re-read
  byText(dues2.app, "button", "Acknowledge").click();
  const bodyOf2 = () => dues2.document.body;
  await waitFor(() => bodyOf2().textContent.includes("Recorded."), "the durable receipt");
  check("F96-2: the acknowledgement committed and the member denied before the re-read: the Worker answers recorded with the ledger withheld; the page keeps a durable receipt outside the page view", bodyOf2().textContent.includes("Recorded.") && bodyOf2().textContent.includes("could not be re-read") && !!one("SELECT 1 FROM community_contribution_obligations WHERE id = ? AND acknowledged_at IS NOT NULL", WEEK2_ID) && HOOKS.afterBatch === null, bodyOf2().textContent.slice(0, 300));
  await waitFor(() => !byText(dues2.app, "h2", "Weeks"), "the private payload cleared");
  check("  the private weeks and payments are gone (the fresh read was refused and the shell redrawn for the changed context); the receipt bar stays until dismissed", !byText(dues2.app, "h2", "Weeks") && !!bodyOf2().querySelector(".receipt-bar") && !!byText(bodyOf2(), "button", "Dismiss"));
  byText(bodyOf2(), "button", "Dismiss").click();
  check("  Dismiss removes the receipt deliberately", !bodyOf2().querySelector(".receipt-bar"));
  (await fixtureRun("UPDATE site_users SET denied = 0 WHERE discord_id = ?",MEMBER));
  check("F96-3: the stylesheet lets frames, cards and grid children shrink, wraps the plaque controls and bounds tables to their wrapper on narrow screens", /\.frame, \.card, \.stack, \.grid > \*[^{]*\{ min-width: 0; \}/.test(APP_CSS) && APP_CSS.includes(".plaque .btn-row { flex-wrap: wrap; min-width: 0; }") && APP_CSS.includes(".table-wrap { max-width: 100%; }") && /@media \(max-width: 480px\) \{\s*\.plaque \{ flex-direction: column/.test(APP_CSS));

  console.log("\n== .103: the lost-answer rule for every id-keyed operation ==");
  const org2 = await openPage(OTHER);
  await org2.go("#/community/calendar/new");
  await waitFor(() => !!byText(org2.app, "button", "Schedule"), "the event form");
  let f3 = byText(org2.app, "button", "Schedule").closest("form");
  f3.querySelector('input[type="text"]').value = "Blackwing Lair";
  f3.querySelector('input[type="datetime-local"]').value = startLocal;
  org2.drop((p) => p === "/api/community/events");
  byText(f3, "button", "Schedule").click();
  await waitFor(() => !!byText(org2.app, "button", "Retry the same"), "the lost-answer notice");
  check("scheduling an event whose answer was lost: the notice with Retry the same and Check, the form locked, the Worker stored it once", !!byText(org2.app, "button", "Retry the same") && !!byText(org2.app, "button", "Check whether it was stored") && f3.querySelector('input[type="text"]').disabled === true && one("SELECT COUNT(*) AS k FROM community_events WHERE title = 'Blackwing Lair'").k === 1);
  org2.drop(null);
  byText(org2.app, "button", "Retry the same").click();
  await waitFor(() => org2.location.hash.startsWith("#/community/calendar/") && !org2.location.hash.endsWith("/new"), "the event page after the replay");
  const bwl = one("SELECT id FROM community_events WHERE title = 'Blackwing Lair'");
  check("  Retry the same is answered with the original event (one row), and the page moves to it", one("SELECT COUNT(*) AS k FROM community_events WHERE title = 'Blackwing Lair'").k === 1 && org2.location.hash === `#/community/calendar/${bwl.id}`);
  // a private case for the inbox (the slice-1 case is gone), sent as nobody through the real form route
  const pc = await createPolicyCase("What do you hold about me?", "access", "bound");
  check("(fixture) a new private case through the genuine current contact form", pc.status === 201 && scriptFreePolicy(pc.receipt) && !!one("SELECT 1 FROM community_privacy_cases WHERE case_id = ?", pc.caseId), pc.status, pc.receipt.text.slice(0, 120));
  const adm4 = await openPage(STAFF);
  await adm4.go("#/admin/community/inbox");
  await waitFor(() => !!byText(adm4.app, "button", "Open"), "the inbox");
  byText(adm4.app, "button", "Open").click();
  await waitFor(() => !!byText(adm4.app, "button", "Update the case"), "the case detail");
  adm4.app.querySelectorAll("select").find((sel) => sel.querySelectorAll("option").some((o) => o.value === "in_review")).value = "in_review";
  adm4.app.querySelector("textarea").value = "Received; we are checking.";
  adm4.drop((p) => p === "/api/admin/community/privacy-requests/update");
  byText(adm4.app, "button", "Update the case").click();
  await waitFor(() => !!byText(adm4.app, "button", "Retry the same"), "the lost-answer notice");
  check("updating a private case whose answer was lost: the notice (retry only: a status-only update leaves nothing to check for), the controls locked, the Worker applied it once", !!byText(adm4.app, "button", "Retry the same") && !byText(adm4.app, "button", "Check whether it was stored") && adm4.app.querySelector("textarea").disabled === true && one("SELECT COUNT(*) AS k FROM community_privacy_messages WHERE case_id = ? AND author = 'staff'", pc.caseId).k === 1);
  adm4.drop(null);
  byText(adm4.app, "button", "Retry the same").click();
  await waitFor(() => !byText(adm4.app, "button", "Retry the same") && !!byText(adm4.app, "button", "Update the case"), "the case redrawn");
  check("  Retry the same is answered with the original result: one staff message, the status in review", one("SELECT COUNT(*) AS k FROM community_privacy_messages WHERE case_id = ? AND author = 'staff'", pc.caseId).k === 1 && one("SELECT status FROM community_privacy_cases WHERE case_id = ?", pc.caseId).status === "in_review");

  console.log("\n== .104: the three .100 repairs (Codex, 10:37) ==");
  const boundReply = await policyReply(pc, "Garbled answer?", "bound"), before3 = one("SELECT COUNT(*) AS k FROM community_privacy_messages WHERE case_id = ?", pc.caseId).k;
  const actualGarbledSourceReply = await submitPolicyReply(boundReply); // test transport may discard a response; no source result is overwritten
  check("an unread response cannot imply rollback: the real reply is stored once", actualGarbledSourceReply.response.status === 200 && one("SELECT COUNT(*) AS k FROM community_privacy_messages WHERE case_id = ?", pc.caseId).k === before3 + 1);
  const boundReplyRead = await policyCase(pc, {}, "bound");
  check("a genuine read reconciles the original reply under its own case and never manufactures a new write", boundReplyRead.response.status === 200 && boundReplyRead.text.includes("Garbled answer?") && one("SELECT COUNT(*) AS k FROM community_privacy_messages WHERE case_id = ?", pc.caseId).k === before3 + 1);
  const beforeForeignReply = one("SELECT COUNT(*) AS k FROM community_privacy_messages").k;
  const foreignReply = await policyHTML("/privacy/case/reply", { method: "POST", cookie: boundReply.page.cookie, client: "bound", fields: { ...boundReply.fields, caseId: "Q".repeat(22), caseCode: "x".repeat(43) } });
  check("a genuine reply token cannot migrate to another case tuple", foreignReply.response.status === 403 && foreignReply.text.includes("form_expired") && one("SELECT COUNT(*) AS k FROM community_privacy_messages").k === beforeForeignReply);
  const boundReplay = await submitPolicyReply(boundReply);
  check("the original tuple and message id still replay exactly once after a failed foreign attempt", boundReplay.response.status === 200 && one("SELECT COUNT(*) AS k FROM community_privacy_messages WHERE case_id = ?", pc.caseId).k === before3 + 1);

  // F100-3: a late crafting reply under a new query
  // CL2-134 (our a6f591d, 12 Nov 2026): the only crafting search is the Workshop's, which opens with a recipe browse and sends browse=1&mode=recipes with every search.
  const cr = await openPage(MEMBER);
  await cr.go("#/community/workshop");
  await waitFor(() => !!byText(cr.app, "h2", "Crafting offers"), "the crafting panel");
  const craft3 = byText(cr.app, "h2", "Crafting offers").closest("section");
  const craftingMore104 = byText(craft3, "button", "Show more");
  await waitFor(() => !craftingMore104.disabled && craft3.textContent.includes("Member opt-ins only"), "the Workshop's opening browse");
  let slow3 = false, completedCrafting104 = 0;
  cr.delay((p) => { if (!slow3 && p === "/api/community/crafting?browse=1&mode=recipes&q=flask") { slow3 = true; return 150; } return 0; });
  cr.hold((p) => { if (p === "/api/community/crafting?browse=1&mode=recipes&q=flask" || p === "/api/community/crafting?browse=1&mode=recipes&q=zzzz") completedCrafting104++; return 0; });
  try {
    craft3.querySelector('input[type="search"]').value = "flask";
    byText(craft3, "button", "Search").click();
    await settle();
    craft3.querySelector('input[type="search"]').value = "zzzz";
    byText(craft3, "button", "Search").click();
    const settledCrafting104 = await waitFor(() => completedCrafting104 === 2 && !craftingMore104.disabled, "both original crafting replies and current search settlement");
    await settle(); await settle();
    check("F100-3: a reply to a superseded crafting search is discarded: no card from the old query under the new one, the new status shown", settledCrafting104 && completedCrafting104 === 2 && craft3.querySelectorAll(".card.craft").length === 0 && craft3.textContent.includes("No offer matches"), JSON.stringify(texts(craft3, ".card.craft h3")));
  } finally { cr.delay(null); cr.hold(null); }

  console.log("\n== .105: two inherited wordings (Codex, 10:48) ==");
  check(".196 application consent separates the optional Discord portrait from original board consent and class art", APP_JS.includes("They see your Discord display name and class icon") && APP_JS.includes("Your Discord picture is shown only if you choose the separate optional box below.") && APP_JS.includes("Also show my Discord profile picture on the voting board (optional).") && APP_JS.includes("Earlier board consent did not include a Discord picture.") && !APP_JS.includes("Discord display name and profile picture alongside your class icon") && !APP_JS.includes("never your Discord picture") && !APP_JS.includes("They see your Discord name and picture"));
  check("the admin CSV text names the six core record families and says what is not in them", APP_JS.includes("six core record families: applications, board votes, write-ins, friends, reserved names and accounts") && !APP_JS.includes("Spreadsheet files (CSV) of everything the site holds"));

  console.log("\n== .106: Codex's five .98 repair items (11:26) ==");
  // (1) The attendance INSERT and result payload share one Native transaction.
  // A target denial after that commit cannot change its captured row; the next
  // actual attendance read must omit the newly denied member.
  const org6 = await openPage(OTHER);
  await org6.go(`#/community/calendar/${PAST}/attendance`);
  await waitFor(() => !!byText(org6.app, "td", "Mia"), "the attendance list");
  let attRow6 = byText(org6.app, "td", "Mia").closest("tr");
  const stateSel6 = attRow6.querySelectorAll("select")[0];
  check("(3) the attendance select: the blank choice reads 'not recorded', the explicit state 'unknown' reads 'unknown' (two different labels)", stateSel6.querySelectorAll("option").some((o) => o._value === "" && o.textContent === "not recorded") && stateSel6.querySelectorAll("option").some((o) => o._value === "unknown" && o.textContent === "unknown") && APP_JS.includes('unknown: "unknown" }'));
  const revBefore6 = one("SELECT revision FROM community_event_attendance WHERE event_id = ? AND discord_id = ?", PAST, MEMBER).revision;
  HOOKS.afterBatch = async (_i, sqls) => { if (sqls.some(sql => /INSERT INTO community_event_attendance/.test(sql))) { HOOKS.afterBatch = null; await fixtureRun("UPDATE site_users SET denied = 1 WHERE discord_id = ?", MEMBER); } };
  stateSel6.value = "excused";
  byText(attRow6, "button", "Change").click();
  await waitFor(() => one("SELECT state FROM community_event_attendance WHERE event_id = ? AND discord_id = ?", PAST, MEMBER).state === "excused" && HOOKS.afterBatch === null && !byText(attRow6, "button", "Change").disabled, "the atomic attendance receipt");
  const att6 = one("SELECT state, revision FROM community_event_attendance WHERE event_id = ? AND discord_id = ?", PAST, MEMBER);
  check("(1) the committed attendance and its original payload are captured atomically before a later target denial", att6.state === "excused" && att6.revision === revBefore6 + 1 && HOOKS.afterBatch === null && !!byText(org6.app, "td", "Mia") && one("SELECT denied FROM site_users WHERE discord_id = ?", MEMBER).denied === 1 && !org6.document.body.querySelector(".receipt-bar"), org6.app.textContent.slice(0, 200));
  await org6.go("#/community/calendar");
  await org6.go(`#/community/calendar/${PAST}/attendance`);
  await waitFor(() => org6.app.textContent.includes("Nobody has answered or been recorded yet."), "the newly denied target omitted on a fresh read");
  check("  the next real attendance read withholds the denied member's name, answer and state while the committed record stands", !byText(org6.app, "td", "Mia") && !org6.app.querySelector("tbody tr") && org6.app.textContent.includes("Nobody has answered or been recorded yet.") && one("SELECT state, revision FROM community_event_attendance WHERE event_id = ? AND discord_id = ?", PAST, MEMBER).revision === att6.revision, org6.app.textContent.slice(0, 200));
  (await fixtureRun("UPDATE site_users SET denied = 0 WHERE discord_id = ?",MEMBER));

  // (4) the organizer's stale edit reads as an organizer's refusal, never as RSVP guidance
  await org6.go(`#/community/calendar/${ony.id}/edit`);
  await waitFor(() => !!byText(org6.app, "button", "Save changes"), "the edit form");
  (await fixtureRun("UPDATE community_events SET revision = revision + 1 WHERE id = ?",ony.id));
  let evForm6 = byText(org6.app, "button", "Save changes").closest("form");
  evForm6.querySelector('input[type="text"]').value = "Onyxia (stale again)";
  byText(evForm6, "button", "Save changes").click();
  await waitFor(() => org6.app.textContent.includes("changed since this page loaded"), "the stale refusal");
  check("(4) a stale edit is explained in the organizer's words (another organizer edited or cancelled it; apply the change again) and not with the member's 'answer again'", org6.app.textContent.includes("another organizer edited or cancelled it") && org6.app.textContent.includes("apply your change again") && !org6.app.textContent.includes("answer again") && one("SELECT title FROM community_events WHERE id = ?", ony.id).title !== "Onyxia (stale again)");

  // (5) a late reply to a trial filter the staff member has left writes no row
  const adm6 = await openPage(STAFF);
  await adm6.go("#/admin/community/trials");
  await waitFor(() => !!byText(adm6.app, "button", "Extend"), "the trials page");
  const filter6 = adm6.app.querySelectorAll("select").find((sel) => sel.querySelectorAll("option").some((o) => o._value === "extended"));
  let slow6 = false;
  adm6.delay((p) => { if (!slow6 && p.includes("/api/admin/community/trials?status=extended")) { slow6 = true; return 150; } return 0; });
  filter6.value = "extended"; fire(filter6, "change"); // the slow filter (Mia's trial is extended)…
  await settle();
  filter6.value = "passed"; fire(filter6, "change"); // …then another before it answers (nothing is passed)
  await new Promise((r) => setTimeout(r, 400));
  check("(5) the trials list discards the late reply of a filter that was left: no row from it, the current filter's empty status, Show more hidden", !adm6.app.querySelector("tbody tr") && adm6.app.textContent.includes("No trial matches.") && byText(adm6.app, "button", "Show more").hidden === true, adm6.app.querySelectorAll("tbody tr").length);
  adm6.delay(null);
  check("  the same guard is on every staff list loader (trials, departures, cases, claims): four generation checks", (APP_JS.slice(APP_JS.indexOf("async function adminTrials")).match(/if \(gen !== generation\) return;/g) || []).length >= 8);

  // (2) a committed staff ledger write whose re-read was refused keeps a durable, dismissible receipt outside the cleared view
  await adm6.go("#/admin/community/ledger");
  await waitFor(() => !!byText(adm6.app, "button", "Read the ledger"), "the ledger page");
  adm6.app.querySelector('input[placeholder="Discord user ID"]').value = MEMBER;
  byText(adm6.app, "button", "Read the ledger").click();
  await waitFor(() => !!byText(adm6.app, "button", "Set state"), "the member's ledger");
  adm6.app.querySelector('input[placeholder="source id"]').value = "mail-ui-6";
  adm6.app.querySelector('input[placeholder="copper"]').value = "5000";
  HOOKS.afterBatch = async (i, sqls) => { if (sqls.some((q) => /INSERT INTO community_contribution_receipts/.test(q))) { HOOKS.afterBatch = null; (await fixtureRun("UPDATE site_users SET session_version = 2 WHERE discord_id = ?",STAFF)); } }; // the write commits; the staff reader's session no longer admits the re-read
  byText(adm6.app, "button", "Record the payment").click();
  await waitFor(() => !!adm6.document.body.querySelector(".receipt-bar"), "the durable staff receipt");
  const bar6b = adm6.document.body.querySelector(".receipt-bar");
  const rcpt6 = one("SELECT amount_copper, matched_discord_id FROM community_contribution_receipts WHERE source_id = 'mail-ui-6'");
  check("(2) the payment committed (5000c to the member) and the re-read was refused: a durable receipt outside the view names the recorded action and why the ledger is not shown, with Dismiss and no undo", !!rcpt6 && rcpt6.amount_copper === 5000 && rcpt6.matched_discord_id === MEMBER && HOOKS.afterBatch === null && !!bar6b && bar6b.textContent.includes("Payment recorded.") && bar6b.textContent.includes("could not be re-read") && !!byText(bar6b, "button", "Dismiss") && !byText(bar6b, "button", "Undo"), bar6b && bar6b.textContent.slice(0, 240));
  await waitFor(() => !byText(adm6.app, "button", "Set state"), "the protected ledger cleared");
  check("  the protected weeks and payments are cleared from the view (the fresh read is refused), the receipt stays until dismissed", !byText(adm6.app, "button", "Set state") && !adm6.app.textContent.includes("mail-ui-6") && !!adm6.document.body.querySelector(".receipt-bar"));
  byText(bar6b, "button", "Dismiss").click();
  check("  Dismiss removes it deliberately", !adm6.document.body.querySelector(".receipt-bar"));
  (await fixtureRun("UPDATE site_users SET session_version = 1 WHERE discord_id = ?",STAFF));

  console.log("\n== .107: Codex's five .104 groups (11:32) ==");
  const newCase = async (details) => createPolicyCase(details, "access", "twoCase");
  const caseA = await newCase("Case A for the .107 checks."), caseB = await newCase("Case B for the .107 checks.");
  check("(fixture) two private cases are genuinely issued and submitted through the current script-free public form", caseA.status === 201 && caseB.status === 201 && caseA.caseId !== caseB.caseId && caseA.caseCode !== caseB.caseCode);
  const msgs = (c) => one("SELECT COUNT(*) AS k FROM community_privacy_messages WHERE case_id = ?", c.caseId).k;
  const sameWordsA1 = await policyReply(caseA, "Same words."), sameWordsA1Receipt = await submitPolicyReply(sameWordsA1);
  check("a first case A reply is a real form submission, identified by its issued message id", sameWordsA1Receipt.response.status === 200 && msgs(caseA) === 2);
  const sameWordsA2 = await policyReply(caseA, "Same words.");
  check("equal text in a fresh genuine reply form receives a distinct operation id before submission", sameWordsA2.fields.messageId !== sameWordsA1.fields.messageId && msgs(caseA) === 2);
  const sameWordsA2Receipt = await submitPolicyReply(sameWordsA2);
  check("submitting equal words under the second id stores a separate message", sameWordsA2Receipt.response.status === 200 && msgs(caseA) === 3);
  const unseenA = await policyReply(caseA, "Lost in A."), unseenAReceipt = await submitPolicyReply(unseenA);
  check("case A's submitted reply retains its original response and is stored once before reconciliation", unseenAReceipt.response.status === 200 && msgs(caseA) === 4);
  const caseBRead = await policyCase(caseB), caseARead = await policyCase(caseA);
  check("independent script-free reads name their actual tuple and never merge A's thread into B", caseBRead.response.status === 200 && caseBRead.text.includes(caseB.caseId) && !caseBRead.text.includes("Lost in A.") && caseARead.text.includes("Lost in A."));
  const rejectedMoveToB = await policyHTML("/privacy/case/reply", { method: "POST", cookie: unseenA.page.cookie, client: "twoCase", fields: { ...unseenA.fields, caseId: caseB.caseId, caseCode: caseB.caseCode } });
  check("an original A token refuses migration to B before any B message is written", rejectedMoveToB.response.status === 403 && msgs(caseA) === 4 && msgs(caseB) === 1);
  const ownB = await policyReply(caseB, "Hello from B."), ownBReceipt = await submitPolicyReply(ownB);
  check("B's own separately issued reply is admitted without changing A's custody or rows", ownBReceipt.response.status === 200 && ownBReceipt.text.includes(caseB.caseId) && msgs(caseB) === 2 && msgs(caseA) === 4);
  const genuineAReplay = await submitPolicyReply(unseenA);
  check("A's original form remains replayable exactly once after B's independent operation", genuineAReplay.response.status === 200 && msgs(caseA) === 4 && msgs(caseB) === 2);
  const notSeenCreate = await createPolicyCase("Check me before you trust me.", "access", "twoCase");
  const exactCreateReplay = await policyHTML("/privacy/contact", { method: "POST", cookie: notSeenCreate.page.cookie, client: "twoCase", fields: { ...policyFields(notSeenCreate.page, "/privacy/contact"), kind: "access", details: "Check me before you trust me.", subjectHint: "", characterHint: "" } });
  const genuineStoredRead = await policyCase(notSeenCreate);
  check("pre-issued create credentials reconcile an unused response and exact resubmission never duplicates the case/message", notSeenCreate.status === 201 && exactCreateReplay.response.status === 200 && genuineStoredRead.response.status === 200 && genuineStoredRead.text.includes(notSeenCreate.caseId) && one("SELECT COUNT(*) AS k FROM community_privacy_messages WHERE case_id = ?", notSeenCreate.caseId).k === 1);
  check("script-free case pages expose no client retry/draft/concurrency state and preserve strict CSP", scriptFreePolicy(genuineStoredRead) && !genuineStoredRead.text.includes("<script") && !genuineStoredRead.text.includes("Retry the same reply"));

  // group 1b: the keyed staff creates: an empty object or an array is no receipt; the frozen operation and Retry stay
  const adm7 = await openPage(STAFF);
  await adm7.go("#/admin/community/trials");
  await waitFor(() => !!byText(adm7.app, "button", "Open a trial"), "the trials page");
  adm7.app.querySelector('input[placeholder="Discord user ID"]').value = OTHER;
  adm7.drop((p) => p === "/api/admin/community/trials");
  byText(adm7.app, "button", "Open a trial").click();
  await waitFor(() => !!byText(adm7.app, "button", "Retry the same"), "the trial's lost-answer notice");
  adm7.drop(null);
  adm7.answer((p, init) => (p === "/api/admin/community/trials" && init.method === "POST" ? {} : null));
  byText(adm7.app, "button", "Retry the same").click();
  await new Promise((r) => setTimeout(r, 150));
  check("(1) a trial creation retried into an empty-object 200: no success, the notice and Retry stay, the form stays locked (the Worker holds the one trial)", !!byText(adm7.app, "button", "Retry the same") && adm7.app.querySelector('input[placeholder="Discord user ID"]').disabled === true && one("SELECT COUNT(*) AS k FROM community_trials WHERE discord_id = ?", OTHER).k === 1);
  adm7.answer((p, init) => (p === "/api/admin/community/trials" && init.method === "POST" ? [] : null));
  byText(adm7.app, "button", "Retry the same").click();
  await new Promise((r) => setTimeout(r, 150));
  check("  an array 200 is no receipt either", !!byText(adm7.app, "button", "Retry the same"));
  adm7.answer(null);
  byText(adm7.app, "button", "Retry the same").click();
  await waitFor(() => !byText(adm7.app, "button", "Retry the same") && adm7.app.textContent.includes("Oz"), "the real replay");
  check("  the real retry is answered with the original trial (one row) and the form unlocks", one("SELECT COUNT(*) AS k FROM community_trials WHERE discord_id = ?", OTHER).k === 1 && adm7.app.querySelector('input[placeholder="Discord user ID"]').disabled === false);
  await adm7.go("#/admin/community/cases");
  await waitFor(() => !!byText(adm7.app, "button", "Open a case"), "the cases page");
  const caseForm7 = byText(adm7.app, "button", "Open a case").closest("form");
  caseForm7.querySelector('input[type="text"]').value = DENIED;
  adm7.drop((p, init) => p === "/api/admin/community/restrictions" && init.method === "POST");
  byText(caseForm7, "button", "Open a case").click();
  await waitFor(() => !!byText(adm7.document.body, "button", "Open the case"), "the confirmation dialog");
  byText(adm7.document.body, "button", "Open the case").click();
  await waitFor(() => !!byText(adm7.app, "button", "Retry the same"), "the case's lost-answer notice");
  adm7.drop(null);
  adm7.answer((p, init) => (p === "/api/admin/community/restrictions" && init.method === "POST" ? [] : null));
  byText(adm7.app, "button", "Retry the same").click();
  await new Promise((r) => setTimeout(r, 150));
  check("(1) a restriction case retried into an array 200: no success, the notice and Retry stay (the Worker holds the one case)", !!byText(adm7.app, "button", "Retry the same") && one("SELECT COUNT(*) AS k FROM community_restriction_cases WHERE discord_id = ?", DENIED).k === 1);
  adm7.answer(null);
  byText(adm7.app, "button", "Retry the same").click();
  await waitFor(() => !byText(adm7.app, "button", "Retry the same"), "the real replay");
  check("  the real retry is answered with the original case (one row)", one("SELECT COUNT(*) AS k FROM community_restriction_cases WHERE discord_id = ?", DENIED).k === 1);
  check("  the event creation and the staff case update validate their identity too (the event's id is the form's operation; the status applied is the one asked for)", APP_JS.includes("out.event.id !== payload.opId") && APP_JS.includes("out.status !== payload.status"));
  // group 5: the crafting generation advances before the empty-query return
  // CL2-134 (our a6f591d, 12 Nov 2026): the directory's crafting panel is gone; the Workshop is the only crafting search, and there an
  // empty recipe box browses every listing (browse=1&mode=recipes) instead of asking what to type. The guarded property stays: a slow
  // earlier search's late reply writes nothing under the newer one, so no listing appears twice.
  // The group-5 branch itself (the generation advances before `if (!filters) return`) is dead code on this build: the only
  // mount is craftingPanel(true), whose filters always carry browse=1, so that return cannot be reached and has no test here.
  const cr7 = await openPage(OTHER);
  await cr7.go("#/community/workshop");
  await waitFor(() => !!byText(cr7.app, "h2", "Crafting offers"), "the Workshop");
  const craft7 = byText(cr7.app, "h2", "Crafting offers").closest("section");
  await waitFor(() => !byText(craft7, "button", "Show more").disabled && craft7.textContent.includes("Member opt-ins only"), "the Workshop's opening browse");
  let slow7 = false;
  cr7.delay((p) => { if (!slow7 && p === "/api/community/crafting?browse=1&mode=recipes&q=flask") { slow7 = true; return 150; } return 0; });
  craft7.querySelector('input[type="search"]').value = "flask";
  byText(craft7, "button", "Search").click(); // slow…
  await settle();
  craft7.querySelector('input[type="search"]').value = "";
  byText(craft7, "button", "Search").click(); // …then an empty query before it answers
  await new Promise((r) => setTimeout(r, 400));
  const cards7 = craft7.querySelectorAll(".card.craft").map((card) => card.textContent);
  check("(5) an emptied recipe box (a browse) after a slow search: the late reply writes no card, the browse lists every listing once, Show more hidden", slow7 && cards7.length > 0 && cards7.some((t) => t.includes("Flask of the Titans")) && new Set(cards7).size === cards7.length && craft7.textContent.includes("Member opt-ins only. Listings are not a live recipe scan.") && !craft7.textContent.includes("Type a recipe name or choose a profession") && byText(craft7, "button", "Show more").hidden === true, JSON.stringify(texts(craft7, ".card.craft h3")));
  cr7.delay(null);

  console.log("\n== .108: Codex's .105 handoff as refined at 12:11 (six items) and the receipt siblings ==");
  const U6 = "300000000000000006", U7 = "300000000000000007", U8 = "300000000000000008";
  await siteUser(U6, { global_name: "Pia" }); await siteUser(U7, { global_name: "Quin" }); await siteUser(U8, { global_name: "Rex" });
  const adm8 = await openPage(STAFF);
  // the completed id lifecycle, trials: two trials from one page visit
  await adm8.go("#/admin/community/trials");
  await waitFor(() => !!byText(adm8.app, "button", "Open a trial"), "the trials page");
  const tWho = () => adm8.app.querySelector('input[placeholder="Discord user ID"]');
  tWho().value = U6; byText(adm8.app, "button", "Open a trial").click();
  await waitFor(() => !!one("SELECT 1 FROM community_trials WHERE discord_id = ?", U6) && tWho().value === "", "the first trial");
  tWho().value = U7; byText(adm8.app, "button", "Open a trial").click();
  await waitFor(() => !!one("SELECT 1 FROM community_trials WHERE discord_id = ?", U7) || adm8.app.textContent.includes("already opened under"), "the second trial");
  const t6 = one("SELECT id FROM community_trials WHERE discord_id = ?", U6), t7 = one("SELECT id FROM community_trials WHERE discord_id = ?", U7);
  check("(lifecycle) a second trial opened from the same page visit is stored under a fresh id (the completed operation's id is retired after its receipt): two trials, two ids, no conflict", !!t6 && !!t7 && t6.id !== t7.id && !adm8.app.textContent.includes("already opened under"));
  check("  a trial op_conflict on a staff page reads as a trial, never as an event", APP_JS.includes('op_conflict: "A different trial was already opened under this form'));
  // the partial page: 100 open trials due sooner fill the first page; a lost trial lands on the second
  const seeded = [];
  for (let i = 0; i < 100; i++) {
    const uid = "4" + String(i).padStart(17, "0"), tid = "S" + String(i).padStart(21, "0");
    await siteUser(uid, { global_name: `Seed ${i}` });
    (await fixtureRun("INSERT INTO community_trials (id, op_id, op_hash, discord_id, sponsor_discord_id, started_at, review_due_at, status, created_by, created_at, updated_at, incarnation, revision, retain_until) VALUES (?, ?, NULL, ?, NULL, ?, ?, 'active', ?, ?, ?, ?, 1, ?)",tid, tid, uid, now - 100, now + DAY, STAFF, now, now, "inc-" + i, now + 90 * DAY));
    seeded.push([uid, tid]);
  }
  tWho().value = U8;
  adm8.drop((p, init) => p === "/api/admin/community/trials" && init.method === "POST");
  byText(adm8.app, "button", "Open a trial").click();
  await waitFor(() => !!byText(adm8.app, "button", "Check whether it was stored"), "the trial's lost-answer notice");
  adm8.drop(null);
  check("(fixture) the lost trial is stored, behind 100 open trials that are due sooner", !!one("SELECT 1 FROM community_trials WHERE discord_id = ?", U8) && one("SELECT COUNT(*) AS k FROM community_trials WHERE status IN ('active', 'extended')").k > 100);
  adm8.before((p) => p.startsWith("/api/admin/community/trials?cursor="));
  byText(adm8.app, "button", "Check whether it was stored").click();
  await new Promise((r) => setTimeout(r, 200));
  check("(partial page) a first page without the trial whose continuation cannot be read proves nothing: the outcome stays unknown, Retry and Check stay, the form stays locked", !!byText(adm8.app, "button", "Retry the same") && !!byText(adm8.app, "button", "Check whether it was stored") && tWho().disabled === true);
  adm8.before(null);
  byText(adm8.app, "button", "Check whether it was stored").click();
  await waitFor(() => !byText(adm8.app, "button", "Retry the same"), "the stored trial found on the second page");
  check("  the check follows the continuation and finds the trial on the second page: stored, the form unlocked and cleared", tWho().disabled === false && tWho().value === "" && adm8.document.body.textContent.includes("It was stored."));
  for (const [uid, tid] of seeded) { (await fixtureRun("DELETE FROM community_trials WHERE id = ?",tid)); (await fixtureRun("DELETE FROM site_users WHERE discord_id = ?",uid)); }
  // the completed id lifecycle, restriction cases: two cases from one page visit
  await adm8.go("#/admin/community/cases");
  await waitFor(() => !!byText(adm8.app, "button", "Open a case"), "the cases page");
  const caseForm8 = () => byText(adm8.app, "button", "Open a case").closest("form");
  const openCaseFor = async (uid) => {
    caseForm8().querySelector('input[type="text"]').value = uid;
    byText(caseForm8(), "button", "Open a case").click();
    await waitFor(() => !!byText(adm8.document.body, "button", "Open the case"), "the confirmation dialog");
    byText(adm8.document.body, "button", "Open the case").click();
    await waitFor(() => !!one("SELECT 1 FROM community_restriction_cases WHERE discord_id = ?", uid) || adm8.app.textContent.includes("already holds that id"), `the case for ${uid.slice(-2)}`);
  };
  await openCaseFor(U6);
  await waitFor(() => caseForm8().querySelector('input[type="text"]').value === "", "the cleared form");
  await openCaseFor(U7);
  const c6 = one("SELECT id FROM community_restriction_cases WHERE discord_id = ?", U6), c7 = one("SELECT id FROM community_restriction_cases WHERE discord_id = ?", U7);
  check("(lifecycle) a second restriction case opened from the same page visit is stored under a fresh id: two cases, two ids, no conflict", !!c6 && !!c7 && c6.id !== c7.id && !adm8.app.textContent.includes("already holds that id"));
  // a restriction action whose 200 is not a receipt for its case: reconciled by re-reading, applied once
  await waitFor(() => adm8.app.querySelectorAll(".card").some((c) => c.textContent.includes(`${U6} · case`) && !!byText(c, "button", "Review: continue")), "U6's case card");
  const rev6 = one("SELECT revision FROM community_restriction_cases WHERE discord_id = ?", U6).revision;
  adm8.answer((p, init) => (p === "/api/admin/community/restrictions" && init.method === "POST" && String(init.body).includes('"review"') ? {} : null));
  byText(adm8.app.querySelectorAll(".card").find((c) => c.textContent.includes(`${U6} · case`)), "button", "Review: continue").click();
  await waitFor(() => adm8.document.body.textContent.includes("The answer was lost, so the list was re-read"), "the re-read after an unreadable action answer");
  adm8.answer(null);
  check("(receipt siblings) a restriction action answered with an object that is not its case's receipt is an unknown outcome: no success toast, the list re-read, the Worker applied it once", one("SELECT revision FROM community_restriction_cases WHERE discord_id = ?", U6).revision === rev6 + 1 && !adm8.document.body.textContent.includes("Continued;"));
  check("  the other sibling receipts check their identity: the claims decision names its claim, the trial and departure updates their record, the organizer check its event", APP_JS.includes("out.claim.ref !== e.ref") && APP_JS.includes("out.trial.id !== t.id") && APP_JS.includes("out.departure.id !== d.id") && APP_JS.includes("d.event.id === opId") && (APP_JS.match(/out\.case\.caseId !== payload\.caseId/g) || []).length >= 1);
  // the inbox: the selected detail and the refreshed list
  const in8 = await openPage(STAFF);
  await in8.go("#/admin/community/inbox");
  const cardFor = (c) => in8.app.querySelectorAll(".card").find((x) => x.querySelector("h3") && x.querySelector("h3").textContent.endsWith(c.caseId));
  await waitFor(() => !!cardFor(caseA) && !!cardFor(caseB), "the inbox with both cases");
  const caseFrames = () => in8.app.querySelectorAll("h2").filter((x) => x.textContent.startsWith("Case ")).map((x) => x.textContent);
  let slowA = false;
  in8.delay((p) => { if (!slowA && p.includes(`/privacy-requests/case?caseId=${caseA.caseId}`)) { slowA = true; return 150; } return 0; });
  byText(cardFor(caseA), "button", "Open").click(); // A, slow…
  await settle();
  byText(cardFor(caseB), "button", "Open").click(); // …then B
  await new Promise((r) => setTimeout(r, 400));
  check("(inbox detail) the late detail of the case opened first is discarded: only case B's detail is shown, with one update form", JSON.stringify(caseFrames()) === JSON.stringify([`Case ${caseB.caseId}`]) && in8.app.querySelectorAll("button").filter((b) => b.textContent === "Update the case").length === 1, JSON.stringify(caseFrames()));
  let slowA2 = false;
  in8.delay((p) => { if (!slowA2 && p.includes(`/privacy-requests/case?caseId=${caseA.caseId}`)) { slowA2 = true; return 150; } return 0; });
  byText(cardFor(caseA), "button", "Open").click(); // A, slow…
  await settle();
  const stateSel8 = in8.app.querySelectorAll("select").find((x) => x.querySelectorAll("option").some((o) => o._value === "closed"));
  stateSel8.value = "closed"; fire(stateSel8, "change"); // …then the closed list
  await new Promise((r) => setTimeout(r, 400));
  check("(inbox list) a refreshed list (closed) retires the case detail still being read: no case detail repopulates under it", caseFrames().length === 0, JSON.stringify(caseFrames()));
  in8.delay(null);
  // The filter stays mounted across list reads. Await the actual Closed
  // response before reopening it, rather than treating the elapsed late-detail
  // delay alone as proof that list navigation has completed.
  const closedState8 = () => in8.app.querySelector('select[aria-label="Case list filter"]');
  if (!await waitFor(() => !!closedState8() && closedState8().isConnected && closedState8().value === "closed" && in8.app.textContent.includes("No closed case."), "the completed closed list")) throw Error("the closed list did not reach its terminal response");
  const currentStateSel8 = closedState8();
  currentStateSel8.value = "open"; fire(currentStateSel8, "change");
  await waitFor(() => !!cardFor(caseA) && !!cardFor(caseB), "the open list again");
  // (self-review, same function) the staff inbox's waiting update stays with its case
  byText(cardFor(caseB), "button", "Open").click();
  await waitFor(() => caseFrames().includes(`Case ${caseB.caseId}`), "case B's detail");
  const staffB = () => one("SELECT COUNT(*) AS k FROM community_privacy_messages WHERE case_id = ? AND author = 'staff'", caseB.caseId).k;
  const staffB0 = staffB();
  in8.app.querySelector("textarea").value = "Held for B.";
  in8.drop((p) => p === "/api/admin/community/privacy-requests/update");
  byText(in8.app, "button", "Update the case").click();
  await waitFor(() => !!byText(in8.app, "button", "Retry the same"), "B's lost-answer notice");
  in8.drop(null);
  byText(cardFor(caseA), "button", "Open").click();
  await waitFor(() => caseFrames().includes(`Case ${caseA.caseId}`), "case A's detail");
  check("(self-review) opening another case keeps B's waiting update: A's detail names it as held for case B", in8.app.textContent.includes(`An update to case ${caseB.caseId} is still waiting`));
  in8.app.querySelector("textarea").value = "Should not go.";
  byText(in8.app, "button", "Update the case").click();
  await settle(); await settle();
  check("  an update to A while B's waits is refused in words; nothing is written to A", in8.document.body.textContent.includes("Nothing was sent for this case.") && one("SELECT COUNT(*) AS k FROM community_privacy_messages WHERE case_id = ? AND text = 'Should not go.'", caseA.caseId).k === 0);
  byText(cardFor(caseB), "button", "Open").click();
  await waitFor(() => caseFrames().includes(`Case ${caseB.caseId}`) && !!byText(in8.app, "button", "Retry the same"), "B restored with its waiting update");
  check("  re-opening B restores the same locked operation (its text, Retry the same)", in8.app.querySelector("textarea").value === "Held for B." && in8.app.querySelector("textarea").disabled === true);
  byText(in8.app, "button", "Retry the same").click();
  await waitFor(() => !byText(in8.app, "button", "Retry the same"), "the retried update");
  check("  Retry the same is answered with the original result: the reply stored once", staffB() === staffB0 + 1 && one("SELECT COUNT(*) AS k FROM community_privacy_messages WHERE case_id = ? AND text = 'Held for B.'", caseB.caseId).k === 1);
  // the ledger: the late read of a member the page has left
  const led8 = await openPage(STAFF);
  await led8.go("#/admin/community/ledger");
  await waitFor(() => !!byText(led8.app, "button", "Read the ledger"), "the ledger page");
  const ledWho = led8.app.querySelector('input[placeholder="Discord user ID"]');
  let slowL = false;
  led8.delay((p) => { if (!slowL && p.includes(`/api/admin/community/contributions?discordId=${MEMBER}`)) { slowL = true; return 150; } return 0; });
  ledWho.value = MEMBER; byText(led8.app, "button", "Read the ledger").click(); // MEMBER, slow…
  await settle();
  ledWho.value = OTHER; byText(led8.app, "button", "Read the ledger").click(); // …then OTHER (no weeks)
  await new Promise((r) => setTimeout(r, 400));
  check("(ledger) the late read of the member the page has left is discarded: the view shows OTHER's empty ledger, never MEMBER's weeks under OTHER's name", led8.app.textContent.includes("No week recorded.") && !led8.app.textContent.includes(`(#${WEEK_ID})`));
  led8.delay(null);
  check("  the ledger's actions carry the member the view was drawn for, never the mutable input", APP_JS.includes("const drawLedger = (sub) => {") && APP_JS.includes("drawnFor = sub;") && APP_JS.includes("matchedDiscordId: sub"));
  // the organizer: a committed event whose re-read is withheld is a valid receipt; a lost change re-reads
  const org8 = await openPage(OTHER);
  await org8.go("#/community/calendar/new");
  await waitFor(() => !!byText(org8.app, "button", "Schedule"), "the event form");
  const f8 = byText(org8.app, "button", "Schedule").closest("form");
  f8.querySelector('input[type="text"]').value = "ZG run";
  f8.querySelector('input[type="datetime-local"]').value = startLocal;
  HOOKS.afterBatch = async (i, sqls) => { if (sqls.some((q) => /INSERT INTO community_events/.test(q))) { HOOKS.afterBatch = null; (await fixtureRun("UPDATE site_users SET session_version = 2 WHERE discord_id = ?",OTHER)); } };
  byText(f8, "button", "Schedule").click();
  await waitFor(() => !!org8.document.body.querySelector(".receipt-bar"), "the withheld receipt");
  const bar8 = org8.document.body.querySelector(".receipt-bar");
  check("(withheld receipt) a committed event whose re-read is withheld (event null, hydration refused) is a receipt, not a lost answer: one row, the receipt says it is stored, the form spent, no Retry", one("SELECT COUNT(*) AS k FROM community_events WHERE title = 'ZG run'").k === 1 && HOOKS.afterBatch === null && !!bar8 && bar8.textContent.includes("The event was stored") && !byText(org8.app, "button", "Retry the same") && !!byText(org8.app, "a", "Open the event") && f8.querySelector('input[type="text"]').disabled === true);
  (await fixtureRun("UPDATE site_users SET session_version = 1 WHERE discord_id = ?",OTHER));
  const org8b = await openPage(OTHER);
  await org8b.go(`#/community/calendar/${ony.id}/edit`);
  await waitFor(() => !!byText(org8b.app, "button", "Save changes"), "the edit form");
  const e8 = byText(org8b.app, "button", "Save changes").closest("form");
  e8.querySelector('input[type="text"]').value = "Onyxia (lost answer)";
  org8b.drop((p) => p === "/api/community/events/update");
  byText(e8, "button", "Save changes").click();
  await waitFor(() => org8b.app.textContent.includes("The answer was lost, so the event was re-read"), "the re-read after the lost answer");
  org8b.drop(null);
  const onyNow = one("SELECT title, revision FROM community_events WHERE id = ?", ony.id);
  check("(organizer receipts) a lost answer to an event change re-reads the event and says so: the change stored once, the form redrawn from the fresh event (its new revision), the message shown", onyNow.title === "Onyxia (lost answer)" && org8b.app.textContent.includes("The answer was lost, so the event was re-read") && org8b.app.textContent.includes(`Revision ${onyNow.revision}.`) && byText(org8b.app, "button", "Save changes").closest("form").querySelector('input[type="text"]').value === "Onyxia (lost answer)");

  console.log("\n== .109: Codex's acknowledgement item (12:25) and the rest of my self-review ==");
  const acknowledgementA = await policyCase(caseA), acknowledgementB = await policyCase(caseB);
  check("each current form response names its own case, while stored B replies remain confined to B", acknowledgementA.text.includes(caseA.caseId) && !acknowledgementA.text.includes("Hello from B.") && acknowledgementB.text.includes(caseB.caseId) && acknowledgementB.text.includes("Hello from B."));

  // names: a dialog by its heading; the trials member field by its visible label; the inbox filter without an empty choice
  const adm9 = await openPage(STAFF);
  await adm9.go("#/admin/community/cases");
  await waitFor(() => !!byText(adm9.app, "button", "Open a case"), "the cases page");
  const cf9 = byText(adm9.app, "button", "Open a case").closest("form");
  cf9.querySelector('input[type="text"]').value = U8;
  byText(cf9, "button", "Open a case").click();
  await waitFor(() => !!adm9.document.body.querySelector("dialog"), "the confirmation dialog");
  const dlg9 = adm9.document.body.querySelector("dialog"), h9 = dlg9.querySelector("h2");
  check("(self-review, names) a dialog is named by its own heading (aria-labelledby)", !!h9 && !!h9.id && dlg9.getAttribute("aria-labelledby") === h9.id);
  byText(dlg9, "button", "Cancel").click();
  await adm9.go("#/admin/community/trials");
  await waitFor(() => !!byText(adm9.app, "button", "Open a trial"), "the trials page");
  const who9 = adm9.app.querySelector('input[placeholder="Discord user ID"]');
  const lab9 = who9 && adm9.app.querySelector(`label[for="${who9.id}"]`);
  check("(self-review, names) the trials form's member field is named by its visible label, Member, and by nothing else", !!who9 && !who9.hasAttribute("aria-label") && !!lab9 && lab9.textContent.includes("Member"));
  who9.value = MEMBER;
  byText(adm9.app, "button", "Open a trial").click();
  await waitFor(() => adm9.app.textContent.includes("already has an open trial"), "the refusal in words");
  check("(self-review, wording) opening a trial for a member with an open one is refused in words, not as a bare status", adm9.app.textContent.includes("This member already has an open trial. Extend or conclude it instead.") && !adm9.app.textContent.includes("Request failed"));
  check("  the other staff refusals a normal path reaches have words: an erased account, a case gone, the watch-list's five refusals, a vanished claim or profile", ["account_deleted", "case_not_found", "renewal_required", "too_many_characters", "no_period", "character_not_found", "binding_changed", "claim_not_found", "profile_not_found"].every((k) => APP_JS.slice(APP_JS.indexOf("const ADMIN_COMMUNITY_ERRORS = {"), APP_JS.indexOf("const explainAdmin")).includes(`\n    ${k}: "`)));
  await adm9.go("#/admin/community/inbox");
  await waitFor(() => adm9.app.querySelectorAll("select").some((x) => x.querySelectorAll("option").some((o) => o._value === "closed")), "the inbox");
  const st9 = adm9.app.querySelectorAll("select").find((x) => x.querySelectorAll("option").some((o) => o._value === "closed"));
  check("(self-review, names) the inbox filter offers open and closed only: no empty choice to submit", st9.querySelectorAll("option").map((o) => o._value).join(",") === "open,closed");
  // the member's profile editor: a duplicate is refused in words
  const pf9 = await openPage(MEMBER);
  await pf9.go("#/community/profile");
  await waitFor(() => !!byText(pf9.app, "button", "Save"), "the profile form");
  const pform9 = byText(pf9.app, "button", "Save").closest("form");
  const alt9 = pform9.querySelector('.row[data-kind="alt"] input');
  alt9.value = "Mia One"; fire(alt9, "input"); // the main again, as an alt
  byText(pform9, "button", "Save").click();
  await waitFor(() => pf9.app.textContent.includes("or is also your main"), "the refusal in words");
  check("(self-review, wording) the profile editor words a duplicate (the main listed as an alt) instead of a bare status", pf9.app.textContent.includes("An alt is listed twice, is not a valid") && !pf9.app.textContent.includes("Request failed"));
  // the ledger: no impossible option; a lost payment keeps what was sent and the same payment replays
  const led9 = await openPage(STAFF);
  await led9.go("#/admin/community/ledger");
  await waitFor(() => !!byText(led9.app, "button", "Read the ledger"), "the ledger page");
  led9.app.querySelector('input[placeholder="Discord user ID"]').value = MEMBER;
  byText(led9.app, "button", "Read the ledger").click();
  await waitFor(() => !!byText(led9.app, "button", "Record the payment"), "MEMBER's ledger");
  const rs9 = led9.app.querySelectorAll("select").find((x) => x.querySelectorAll("option").some((o) => o._value === "matched"));
  check("(self-review) the payment form offers matched, disputed and rejected only: the ledger refuses an unmatched payment with a member, and this form always names the member", !!rs9 && rs9.querySelectorAll("option").map((o) => o._value).join(",") === "matched,disputed,rejected");
  led9.app.querySelector('input[placeholder="source id"]').value = "mail-ui-9";
  led9.app.querySelector('input[placeholder="copper"]').value = "2500";
  led9.drop((p, init) => p === "/api/admin/community/contributions" && init.method === "POST");
  byText(led9.app, "button", "Record the payment").click();
  await waitFor(() => led9.document.body.textContent.includes("The answer was lost, so the ledger was re-read") && !!led9.app.querySelector('input[placeholder="source id"]'), "the re-read ledger after the lost answer");
  led9.drop(null);
  await waitFor(() => led9.app.querySelector('input[placeholder="source id"]').value === "mail-ui-9", "the kept draft");
  check("(self-review) a payment whose answer was lost: the ledger is re-read and says so, the form keeps what was sent (source id, amount), the Worker holds it once", led9.document.body.textContent.includes("The answer was lost, so the ledger was re-read") && led9.app.querySelector('input[placeholder="source id"]').value === "mail-ui-9" && led9.app.querySelector('input[placeholder="copper"]').value === "2500" && one("SELECT COUNT(*) AS k FROM community_contribution_receipts WHERE source_id = 'mail-ui-9'").k === 1);
  byText(led9.app, "button", "Record the payment").click();
  await waitFor(() => !!led9.app.querySelector('input[placeholder="source id"]') && led9.app.querySelector('input[placeholder="source id"]').value === "", "the cleared form after the replay");
  check("  sending the same payment again is answered as the stored one (one row) and the form clears", one("SELECT COUNT(*) AS k FROM community_contribution_receipts WHERE source_id = 'mail-ui-9'").k === 1 && led9.app.querySelector('input[placeholder="source id"]').value === "");
  // the new-event form: unsaved while the lost answer waits; Check answers absent; the resend stores it once
  const org9 = await openPage(OTHER);
  await org9.go("#/community/calendar/new");
  await waitFor(() => !!byText(org9.app, "button", "Schedule"), "the event form");
  const f9 = byText(org9.app, "button", "Schedule").closest("form");
  f9.querySelector('input[type="text"]').value = "Absent check"; fire(f9.querySelector('input[type="text"]'), "input");
  f9.querySelector('input[type="datetime-local"]').value = startLocal;
  org9.before((p, init) => p === "/api/community/events" && init.method === "POST");
  byText(f9, "button", "Schedule").click();
  await waitFor(() => !!byText(org9.app, "button", "Check whether it was stored"), "the lost-answer notice");
  check("(self-review) while a lost answer waits, the event form stays marked unsaved (the leave guard holds)", !!byText(f9, "span", "unsaved") && byText(f9, "span", "unsaved").hidden === false);
  org9.before(null);
  byText(org9.app, "button", "Check whether it was stored").click();
  await waitFor(() => f9.querySelector('input[type="text"]').disabled === false, "the form unlocked after the check");
  check("(coverage) Check answers absent when nothing was stored: the form unlocks with what was typed; nothing stored", f9.querySelector('input[type="text"]').value === "Absent check" && one("SELECT COUNT(*) AS k FROM community_events WHERE title = 'Absent check'").k === 0);
  byText(f9, "button", "Schedule").click();
  await waitFor(() => org9.location.hash.startsWith("#/community/calendar/") && !org9.location.hash.endsWith("/new"), "the stored event's page");
  const absent9 = one("SELECT id FROM community_events WHERE title = 'Absent check'");
  check("  sending again stores it once and moves to it, with no leave prompt", one("SELECT COUNT(*) AS k FROM community_events WHERE title = 'Absent check'").k === 1 && org9.location.hash === `#/community/calendar/${absent9.id}` && !org9.document.body.querySelector("dialog"));
  // attendance: a row changed meanwhile
  await org9.go(`#/community/calendar/${PAST}/attendance`);
  await waitFor(() => !!byText(org9.app, "td", "Mia"), "the attendance list");
  (await fixtureRun("UPDATE community_event_attendance SET revision = revision + 1 WHERE event_id = ? AND discord_id = ?",PAST, MEMBER));
  const before9 = one("SELECT state, revision FROM community_event_attendance WHERE event_id = ? AND discord_id = ?", PAST, MEMBER);
  const row9 = byText(org9.app, "td", "Mia").closest("tr");
  row9.querySelectorAll("select")[0].value = before9.state === "present" ? "absent" : "present";
  byText(row9, "button", "Change").click();
  await waitFor(() => org9.document.body.textContent.includes("This row changed meanwhile"), "the stale refusal");
  const after9 = one("SELECT state, revision FROM community_event_attendance WHERE event_id = ? AND discord_id = ?", PAST, MEMBER);
  check("(coverage) attendance: a row changed meanwhile is refused as stale and the list re-read; nothing written", after9.state === before9.state && after9.revision === before9.revision);
  // layout
  check("(self-review, layout) the receipt bar and the reload notice stack instead of covering each other; a card head wraps on a narrow screen", APP_JS.includes("function stackBars()") && (APP_JS.match(/stackBars\(\)/g) || []).length >= 5 && APP_CSS.includes(".card-head { flex-wrap: wrap; min-width: 0; }"));

  console.log("\n== .110: Codex's draft-state item (12:57) ==");
  const led10 = await openPage(STAFF);
  await led10.go("#/admin/community/ledger");
  await waitFor(() => !!byText(led10.app, "button", "Read the ledger"), "the ledger page");
  const ledWho10 = () => led10.app.querySelector('input[placeholder="Discord user ID"]');
  ledWho10().value = MEMBER; byText(led10.app, "button", "Read the ledger").click();
  await waitFor(() => !!byText(led10.app, "button", "Record the payment") && led10.app.textContent.includes(`(#${WEEK_ID})`), "MEMBER's ledger");
  led10.app.querySelector('input[placeholder="source id"]').value = "mail-a-10";
  led10.app.querySelector('input[placeholder="copper"]').value = "1000";
  let held10 = false;
  led10.hold((p, init) => { if (!held10 && p === "/api/admin/community/contributions" && init.method === "POST") { held10 = true; return 300; } return 0; });
  byText(led10.app, "button", "Record the payment").click(); // A's payment: the Worker completes it, the page sees the answer 300 ms later
  await waitFor(() => !!one("SELECT 1 FROM community_contribution_receipts WHERE source_id = 'mail-a-10'"), "A's payment stored");
  ledWho10().value = OTHER; byText(led10.app, "button", "Read the ledger").click(); // meanwhile the page moves to B…
  await waitFor(() => !!byText(led10.app, "button", "Record the payment") && led10.app.textContent.includes("No week recorded."), "OTHER's ledger");
  const srcB = led10.app.querySelector('input[placeholder="source id"]');
  srcB.value = "mail-b-draft"; fire(srcB, "input"); // …and B's form is typed into
  await new Promise((r) => setTimeout(r, 450)); // A's held answer arrives
  led10.hold(null);
  byText(led10.app, "button", "Read the ledger").click(); // B redrawn
  await waitFor(() => !!byText(led10.app, "button", "Record the payment") && led10.app.textContent.includes("No week recorded."), "OTHER's ledger again");
  check("(Codex 12:57) a ledger action's late answer for member A never clears the drafts of member B the page moved to: B's typed source id survives B's redraw; A's payment is stored once", led10.app.querySelector('input[placeholder="source id"]').value === "mail-b-draft" && one("SELECT COUNT(*) AS k FROM community_contribution_receipts WHERE source_id = 'mail-a-10'").k === 1 && one("SELECT COUNT(*) AS k FROM community_contribution_receipts WHERE source_id = 'mail-b-draft'").k === 0);

  console.log("\n== .112: the official-assets audit (Viktor: official World of Warcraft assets only, the crest the one exception) ==");
  {
    const RANKS_JS = fs.readFileSync(path.join(root, "public", "static", "rank-planner", "app.js"), "utf8");
    const RANKS_TS = fs.readFileSync(path.join(root, "src", "site-ranks.ts"), "utf8");
    const CORE_TS = fs.readFileSync(path.join(root, "src", "site-core.ts"), "utf8");
    const glyphs = (txt) => [...txt.matchAll(/["'`>]\s*([\u2190-\u21ff\u2300-\u27bf\u00d7\u2022\u2605\u2606\u2713\u2714\u2717\u2718])\s*[<"'`]/g)].map((m) => m[1]);
    check("(audit) no pictograph is the whole face of a control or a badge: the page script, the rank planner script and its page carry none", glyphs(APP_JS).length === 0 && glyphs(RANKS_JS).length === 0 && glyphs(RANKS_TS).length === 0, JSON.stringify([glyphs(APP_JS), glyphs(RANKS_JS), glyphs(RANKS_TS)]));
    check("  the rank planner's remove and close buttons wear the client's close button; its move buttons say Up and Down", RANKS_JS.includes("button('', 'close-button remove'") && RANKS_JS.includes("[['Up', -1, 'up'], ['Down', 1, 'down']]") && RANKS_TS.includes('class=\\"close-button\\" aria-label=\\"Close rank review\\"') && fs.readFileSync(path.join(root, "public", "static", "rank-planner", "styles.css"), "utf8").includes('url("/static/wow/close-up.png")'));
    check("  the site's CSP takes images from this site and, since .114, Discord's picture host only (no data:, no other host)", CORE_TS.includes(`"img-src 'self' https://cdn.discordapp.com"`) && !CORE_TS.includes("img-src 'self' data:"));
    // behaviour: a typed friend and the picker's add-by-name row show the official scroll icon; an image from another host is never set
    const typedPage = await openPage(MEMBER);
    await typedPage.go("#/");
    await waitFor(() => !!typedPage.app.querySelector("h2"), "the member's home");
    const own = typedPage.app.querySelector(".who img");
    const welcomeAvatar = typedPage.app.querySelector(".welcome img");
    const imgs = typedPage.document.body.querySelectorAll("img").filter((im) => im !== own && im !== welcomeAvatar); // Own picture only; other members keep game icons.
    check("  every image the member's home draws comes from this site: the official wow/ set or the crest (the top bar's own picture aside)", imgs.length > 0 && imgs.every((im) => /^\/static\/(wow\/[a-z0-9_-]+\.(png|jpg)|olympus-icon\.png)$/.test(im.getAttribute("src") || "")), JSON.stringify(imgs.map((im) => im.getAttribute("src")).filter((x) => !/^\/static\//.test(x || ""))));
    check("  the image helper refuses another host for an img (the typed-name icon is the official scroll)", APP_JS.includes('k === "src" ? /^\\/(?!\\/)/.test(s)') && APP_JS.includes('src: art("icon-names"), alt: "", width: "32"') && !APP_JS.includes('text: "✎"'));
  }

  console.log("\n== .114: the owner's requests (2 Oct 2026) ==");
  {
    const p114 = await openPage(MEMBER);
    await p114.go("#/");
    await waitFor(() => !!p114.app.querySelector(".who img"), "the top bar");
    const own = p114.app.querySelector(".who img");
    const avatar = p114.boot.user && p114.boot.user.avatarUrl;
    check("(.114) the top bar shows the member's own Discord picture: the address the Worker gave, on Discord's picture host", /^https:\/\/cdn\.discordapp\.com\//.test(avatar || "") && own.getAttribute("src") === avatar, avatar, own && own.getAttribute("src"));
    own.dispatchEvent(new Event("error"));
    check("  a picture that fails to load falls back to the official Member icon", own.getAttribute("src") === "/static/wow/pos-member.png");
    const welcome = p114.app.querySelector(".welcome img");
    check("(.167) the welcome panel uses the same restricted own Discord avatar as the header", welcome.getAttribute("src") === avatar && welcome.getAttribute("referrerpolicy") === "no-referrer");
    welcome.dispatchEvent(new Event("error"));
    check("(.167) a failed welcome avatar falls back to the game icon too", welcome.getAttribute("src") === "/static/wow/pos-member.png");
    check("(.167) the signed-in footer omits the redundant avatar explanation", !p114.app.querySelector("footer").textContent.includes("your own Discord picture") && !p114.app.querySelector(".footer-links"));
    const AV = new Function("return " + APP_JS.match(/const DISCORD_AVATAR = (\/.*\/);/)[1])();
    const good = ["https://cdn.discordapp.com/avatars/300000000000000003/0123456789abcdef0123456789abcdef.png?size=64", "https://cdn.discordapp.com/avatars/300000000000000003/a_0123456789abcdef0123456789abcdef.png?size=64", "https://cdn.discordapp.com/guilds/236932545793490944/users/300000000000000003/avatars/0123456789abcdef0123456789abcdef.png?size=64", "https://cdn.discordapp.com/embed/avatars/3.png"];
    const bad = ["https://evil.example/avatars/300000000000000003/0123456789abcdef0123456789abcdef.png?size=64", "http://cdn.discordapp.com/embed/avatars/3.png", "https://cdn.discordapp.com/attachments/1/2/x.png", "https://cdn.discordapp.com/embed/avatars/9.png", "https://cdn.discordapp.com.evil.example/embed/avatars/3.png", "//cdn.discordapp.com/embed/avatars/3.png", "https://cdn.discordapp.com/avatars/300000000000000003/0123456789abcdef0123456789abcdef.png?size=64&x=1"];
    check("  the picture rule admits only Discord's avatar addresses (profile, server, default) and nothing else", good.every((u) => AV.test(u)) && bad.every((u) => !AV.test(u)));
    check(".196 applicants, account rows and recommendation portraits use the closed Discord helper while class art remains alongside", APP_JS.includes('discordAvatar(c, { class: "avatar"') && APP_JS.includes('const userCell = (u) => h("span", { class: "nowrap" }, discordAvatar(u,') && APP_JS.includes('c.class ? clsLabel(c.class) : null') && !APP_JS.includes('c.class ? h("span", null, icon("class-" + c.class') && APP_JS.includes('it.typed ? h("img", { class: "typed-icon", src: art("icon-names"), alt: "" }) : discordAvatar(it)') && APP_JS.includes('function ownAvatar(user) { return discordAvatar(user); }'));
    const avatarSource = APP_JS.slice(APP_JS.indexOf("  function discordAvatar("), APP_JS.indexOf("  function ownAvatar("));
    const avatarRenderer = new Function("h", "art", "DISCORD_AVATAR", avatarSource + "\nreturn discordAvatar;")((tag, attrs) => { const image = new Element(tag); for (const [key, value] of Object.entries(attrs)) image.setAttribute(key, value); return image; }, () => "/static/wow/pos-member.png", AV);
    const safePortrait = avatarRenderer({avatarUrl:good[0]}), rejectedPortrait = avatarRenderer({avatarUrl:bad[0]}), absentPortrait = avatarRenderer({});
    check(".196 actual portrait helper sets only the closed CDN address with no-referrer and local fallbacks", safePortrait.getAttribute("src") === good[0] && [safePortrait,rejectedPortrait,absentPortrait].every(image => image.getAttribute("referrerpolicy") === "no-referrer") && [rejectedPortrait,absentPortrait].every(image => image.getAttribute("src") === "/static/wow/pos-member.png"));
    safePortrait.dispatchEvent(new Event("error"));
    check(".196 a failed allowed portrait returns to its local fallback", safePortrait.getAttribute("src") === "/static/wow/pos-member.png");

    // the I-X leadership directory
    await p114.go("#/community/leadership");
    await waitFor(() => !!byText(p114.app, "h2", "Leadership of the Olympus guilds"), "the leadership page");
    check("(.114/.197) Community → Leadership for a confirmed member: ten guilds, all seats empty, and the Council's link", texts(p114.app, ".leadership-card h3").length === 10 && texts(p114.app, ".leadership-card h3")[0] === "OLYMPUS PRIME" && texts(p114.app, ".leadership-card h3")[9] === "Olympus X" && p114.app.querySelectorAll(".leadership-card").every(card=>card.querySelectorAll("dd")[0].textContent==="Not listed"&&card.querySelectorAll("dd")[1].textContent==="None listed") && !!p114.app.querySelector('a[href="https://discord.com/channels/236932545793490944/1555636857621188669"]'));
    check("  the Community tabs offer it, and legacy labels are unverified while a listing grants nothing", texts(p114.app, 'nav[aria-label="Community sections"] a').includes("Leadership") && p114.app.textContent.includes("Legacy typed labels remain explicitly unverified") && p114.app.textContent.includes("A directory listing grants no powers on the website, bot, Discord or in game."));
    const unconf114 = await openPage(STAFF, { SITE_ADMINS: "" });
    await unconf114.go("#/community/leadership");
    await settle();
    check(".176 an ordinary account without roster or configured role proof gets the standing notice, not leadership", !unconf114.boot.user.isAdmin && !unconf114.boot.community.capabilities.communityRead && unconf114.app.textContent.includes("Guild Member role") && !byText(unconf114.app, "h2", "Leadership of the Olympus guilds"));

    // Admin → Settings: dormant Battle.net stays hidden; the directory editor and original beta-reset guards remain.
    const adm = await openPage(STAFF);
    await adm.go("#/admin/settings");
    await waitFor(() => !!adm.app.querySelector("#lead-gm-0") && !!byText(adm.app, "button", "Refresh reset status"), "the .114 settings blocks");
    // CL2-014 (our a6f591d, 12 Nov 2026): Appointed roles have their own page (#/admin/appointments) with its own Save and
    // consent boxes; Settings keeps the no-vote controls and the leadership directory. The same checks now read both pages.
    const admAp = await openPage(STAFF);
    await admAp.go("#/admin/appointments");
    await waitFor(() => !!admAp.app.querySelector("#appointed-names-ok") && !!admAp.app.querySelector(".appointed-row"), "Admin → Appointed roles");
    const sortedClassKeys = ["druid", "hunter", "mage", "paladin", "priest", "rogue", "shaman", "warlock", "warrior"];
    const appointmentClassKeys = admAp.app.querySelectorAll(".appointed-row").map(row => row.getAttribute("data-appointment-field203")).filter(key => key.startsWith("class_lead:")).map(key => key.slice("class_lead:".length));
    const quietClassLabels = adm.app.querySelectorAll(".quiet-row input").map(input => input.getAttribute("aria-label")).filter(label => label.includes(" Class Lead:")).map(label => label.split(" ")[0].toLowerCase());
    check("admin class appointments and no-vote controls keep all nine keys in alphabetical display order", JSON.stringify(appointmentClassKeys) === JSON.stringify(sortedClassKeys) && JSON.stringify(quietClassLabels) === JSON.stringify(sortedClassKeys));
    const dormantBnet = await indexMod.default.fetch(new Request("https://guild.example/api/admin/bnet-switch", {headers:{Cookie:adm.cookie}}), env(), ctx), dormantBnetState = await dormantBnet.json();
    check(".196 dormant Battle.net collection is actually OFF and exposes no enable control in Admin", dormantBnet.status === 200 && dormantBnetState.effective === false && !adm.app.querySelector("#bnet-switch") && !adm.app.textContent.includes("Request future enablement") && !byText(adm.app, "h2", "Battle.net sign-in"));
    const namesOk = admAp.app.querySelector("#appointed-names-ok"), leadOk = adm.app.querySelector("#lead-names-ok");
    check("(.115) both name editors carry an unticked consent box and say how to remove a name on request", !!namesOk && namesOk.checked === false && !!leadOk && leadOk.checked === false && !adm.app.querySelector("#appointed-names-ok") && !!byText(adm.app, "a", "Admin → Appointed roles") &&
      admAp.app.textContent.includes("Each person I name has agreed to be named on the signed-in guild site and in account settings. A valid existing account session can still view settings after leaving the server or being denied.") && !admAp.app.textContent.includes("Appointed names are public on the open web") && !adm.app.textContent.includes("Appointed names are public on the open web") && adm.app.textContent.includes("Each person listed here agreed to be listed. Guild members and site administrators can read the directory.") &&
      admAp.app.textContent.includes("type Name withheld to keep an anonymous appointment marker, or clear the display record. Reserved applications remain closed in either case.") && admAp.app.textContent.includes("Clearing the holder can restore historical board visibility, but Leader, High Council and Officer Corps applications remain closed."));
    adm.app.querySelector("#lead-gm-0").value = "Fern Melder";
    adm.app.querySelector("#lead-off-0").value = "Ana\nBo";
    byText(adm.app, "button", "Save the directory").click();
    await waitFor(() => adm.document.body.textContent.includes("Confirm that each person you list agreed to be listed."), "the consent refusal");
    check("  (.115) without the tick the directory save is refused, shown in words, and nothing is stored", !one("SELECT 1 FROM site_settings WHERE key = 'leadership'"));
    leadOk.checked = true;
    byText(adm.app, "button", "Save the directory").click();
    await waitFor(() => !!one("SELECT 1 FROM site_settings WHERE key = 'leadership'") && leadOk.checked === false, "the acknowledged directory save");
    const savedDirectory197 = JSON.parse(one("SELECT value FROM site_settings WHERE key = 'leadership'").value), saved=savedDirectory197.guilds;
    check("  the directory editor saves the Guild Master and officers in the versioned display envelope, without inventing account proofs", savedDirectory197.schema==="olympus-leadership-v1" && Object.keys(savedDirectory197.publications).length===0 && saved[0].gm === "Fern Melder" && saved[0].officers.join(",") === "Ana,Bo" && saved.length === 10);
    check("  (.115) the save carried the tick (the log records it, with a count and no names), and the box is cleared for the next save", (() => { const d = JSON.parse(one("SELECT details FROM audit WHERE action = 'site.leadership' ORDER BY id DESC LIMIT 1").details); return d.namesConfirmed === true && d.names === 3; })() && leadOk.checked === false);
    await p114.go("#/community"); // the same address again would not re-render
    await p114.go("#/community/leadership");
    await waitFor(() => p114.app.textContent.includes("Fern Melder"), "the listing on the member's page");
    const savedOfficers197=p114.app.querySelectorAll(".leadership-card")[0].querySelectorAll("dd")[1];
    check("  and a confirmed member sees both officers as staff-entered, unverified labels", savedOfficers197.children.length===2 && savedOfficers197.textContent.includes("Ana") && savedOfficers197.textContent.includes("Bo") && savedOfficers197.textContent.includes("staff-entered / unverified"));
    const savedResetDirectory = one("SELECT value FROM site_settings WHERE key='leadership'").value;
    const savedResetAppointments = one("SELECT value FROM site_settings WHERE key='appointed'");
    check("  reset preview fixes the owner cutoff and preserves leadership and appointments", adm.app.textContent.includes("22 October 2026, 17:00 UTC (noon CDT)") && adm.app.textContent.includes("website appointments and the leadership directory stay") && !byText(adm.app,"button","Reset guild leadership") && !adm.app.querySelector("#beta-closed-at"));
    check("  reset distinguishes discovery, known removals, and awaiting a new source", adm.app.textContent.includes("Known progress is not the full server total") && adm.app.textContent.includes("old beta verification cannot grant") && adm.app.textContent.includes("not permanent completion"));
    check("  mismatched legacy fixture configuration cannot arm fixed public scope", byText(adm.app,"button","Arm member and rank reset").disabled === true);
    const legacyReset = await apiAs(STAFF,"POST","/api/admin/beta-reset",{confirm:"RESET",closedAt:now-60});
    check("  retired wipe endpoint refuses while preserving exact appointments and directory", legacyReset.status===410 && one("SELECT value FROM site_settings WHERE key='leadership'").value===savedResetDirectory && JSON.stringify(one("SELECT value FROM site_settings WHERE key='appointed'"))===JSON.stringify(savedResetAppointments));
    const oldRefreshReset = byText(adm.app,"button","Refresh reset status"), oldArmReset = byText(adm.app,"button","Arm member and rank reset");
    let detachedResetRequests=0;adm.before(path=>{if(path.startsWith("/api/admin/beta-role-reset"))detachedResetRequests++;return false;});
    await adm.go("#/roles");oldRefreshReset.click();oldArmReset.click();await settle();
    check("  detached reset controls issue no requests",detachedResetRequests===0);adm.before(null);

    // Admin → Renames
    (await fixtureRun("INSERT INTO audit (ts, actor, action, subject, details) VALUES (?, 'system', 'roster.renamed', 'Oz Three', ?)",now - 600, JSON.stringify({ from: "Oz Two", discordId: OTHER, guid: "Player-1-0002" })));
    (await fixtureRun("UPDATE characters SET name_key = 'oz three', name = 'Oz Three' WHERE discord_id = ? AND name = 'Oz Two'",OTHER));
    await adm.go("#/admin/renames");
    await waitFor(() => !!byText(adm.app, "button", "Blizzard required this rename"), "the renames list");
    check("(.114) Admin → Renames lists the roster's rename with the account and a button, nobody waiting yet", adm.app.textContent.includes("Oz Two") && adm.app.textContent.includes("Oz Three") && adm.app.textContent.includes("Nobody is waiting."));
    byText(adm.app, "button", "Blizzard required this rename").click();
    await waitFor(() => !!adm.document.body.querySelector("dialog input"), "the REAPPLY confirmation");
    const dlgN = adm.document.body.querySelector("dialog"), inN = dlgN.querySelector("input");
    check("  marking asks for the typed word and says an ordinary rename needs nothing", dlgN.textContent.includes("Type REAPPLY to confirm") && dlgN.textContent.includes("an ordinary rename keeps the link"));
    inN.value = "REAPPLY"; fire(inN, "input");
    byText(dlgN, "button", "Ask them to apply again").click();
    await waitFor(() => !!one("SELECT 1 FROM rename_holds WHERE discord_id = ? AND state = 'reapply'", OTHER), "the hold");
    await waitFor(() => !!byText(adm.app, "button", "New application approved"), "the waiting list");
    check("  the member appears under 'Members applying again' and the character is unbound", !!byText(adm.app, "button", "New application approved") && one("SELECT status FROM characters WHERE discord_id = ? AND name = 'Oz Three'", OTHER).status === "unbound");
    const oz = await openPage(OTHER);
    await oz.go("#/");
    await waitFor(() => !!oz.app.querySelector("h1"), "OTHER's home");
    check("  the member's Home says to apply again, with both names", oz.app.textContent.includes("Apply again.") && oz.app.textContent.includes("Oz Two") && oz.app.textContent.includes("Oz Three") && !!oz.app.querySelector('a[href="#/apply"]'));
    byText(adm.app, "button", "New application approved").click();
    await waitFor(() => !!adm.document.body.querySelector("dialog"), "the approve confirmation");
    byText(adm.document.body.querySelector("dialog"), "button", "Approve").click();
    await waitFor(() => !adm.document.body.querySelector("dialog") && !!byText(adm.app, "button", "New application approved"), "the list after the refused approval");
    check("  approving before the new application and the fresh verification is refused: the hold stays open (Codex 19:17)", !!one("SELECT 1 FROM rename_holds WHERE discord_id = ? AND state = 'reapply'", OTHER));
    byText(adm.app, "button", "Withdraw the decision").click();
    await waitFor(() => !!adm.document.body.querySelector("dialog"), "the withdraw confirmation");
    byText(adm.document.body.querySelector("dialog"), "button", "Withdraw").click();
    await waitFor(() => !!one("SELECT 1 FROM rename_holds WHERE discord_id = ? AND state = 'cancelled'", OTHER), "the withdrawal");
    check("  withdrawing a mistaken decision closes the hold", !one("SELECT 1 FROM rename_holds WHERE discord_id = ? AND state = 'reapply'", OTHER));
    (await fixtureRun("UPDATE characters SET status = 'member', guid = 'Player-1-0002' WHERE discord_id = ? AND name = 'Oz Three'",OTHER)); // the later checks need OTHER confirmed again
  }

  console.log("\n== .115: OLYMPUS PRIME's seats, News and the role copy (Viktor's items A, B and D, 2 Oct 2026) ==");
  {
    const NEWBIE = "300000000000000115", READER = "300000000000000116";
    await siteUser(NEWBIE, { global_name: "Nia" }); // signed in, no roster-confirmed character
    await siteUser(READER, { global_name: "Rae" }); await character(READER, "Rae Five", "Player-1-0007");
    const VISITORS = { CHANNEL_VISITOR_CHAT: "1554265065509756989" };
    const nowS = () => Math.floor(Date.now() / 1000);
    const frameOf = (pg, title) => { const t = byText(pg.app, "h2", title); return t ? t.closest("section") : null; };
    const seatBox = (pg) => pg.app.querySelectorAll(".notice-box").find((b) => b.textContent.includes("Latest officer report: the OLYMPUS PRIME roster export") || b.textContent.includes("Latest invite report: an OLYMPUS PRIME invite was refused")) || null;
    const home = async (who, over) => { const pg = await openPage(who, over); await pg.go("#/"); await waitFor(() => !!pg.app.querySelector("h1") && !pg.app.textContent.includes("Checking the latest OLYMPUS PRIME officer report"), "the home page and refreshed seat information"); return pg; };

    // ---- B: the seat state (a complete, trusted export of 1000 an hour ago; MEMBER's second character waits in the queue)
    const snap = Number((await fixtureRun("INSERT INTO roster_snapshots (exported_at, received_at, source, member_count, content_hash, trusted, complete, first_received_at) VALUES (?, ?, 'addon', 1000, 'fe115', 1, 1, ?)",now - 3600, now - 3600, now - 3600)).lastInsertRowid);
    const queueRow = Number((await fixtureRun("INSERT INTO invite_queue (name_key, name, discord_id, status, created_at) VALUES ('mia alt', 'Mia Alt', ?, 'queued', ?)",MEMBER, now - 7200)).lastInsertRowid);
    const queued = await home(MEMBER, VISITORS);
    const qb = seatBox(queued);
    check("(.115) a confirmed member with a character in the invite queue: Home says OLYMPUS PRIME is full, gives their own place and links the visitors channel", !!qb && qb.textContent.includes("Mia Alt is #1 in line for a seat.") && qb.textContent.includes("A recorded queue position is not admission approval or a promised seat") && qb.textContent.includes("Officers check current verification rules and space before an invite") && qb.textContent.includes("A full guild costs no invite attempt; the bot removes nobody") && !!qb.querySelector('a[href="https://discord.com/channels/1549537348516188200/1554265065509756989"]') && !!qb.querySelector('img[src="/static/wow/icon-clock.png"]'), qb && qb.textContent);
    check("  the boot carries the member's own places and the member view of the seats (the hour only, no reason or exact time)", JSON.stringify(queued.boot.myQueue) === JSON.stringify([{ name: "Mia Alt", position: 1 }]) && queued.boot.seats.asOf % 3600 === 0 && !("reason" in queued.boot.seats) && !("rosterAt" in queued.boot.seats));
    const newbie = await home(NEWBIE);
    const nb = seatBox(newbie);
    check("  an account without a confirmed character and no queue rows: the export's hour and count, verifying still works; without the channel id the channel name is plain text", !!nb && nb.textContent.includes("Latest officer report: the OLYMPUS PRIME roster export of about") && nb.textContent.includes("counts 1000 of 1000 members") && nb.textContent.includes("Use #olympus-verify for the current verification requirements") && !nb.textContent.includes("puts you in the invite queue") && nb.textContent.includes("#olympus-visitors in Asmongold's Discord") && !nb.querySelector("a"), nb && nb.textContent);
    await newbie.go("#/apply");
    await waitFor(() => !!newbie.app.querySelector("h2") && !!seatBox(newbie), "the Apply page and refreshed seat information");
    check("  the Apply page shows the same notice above everything else", !!seatBox(newbie) && seatBox(newbie).textContent.includes("counts 1000 of 1000 members") && newbie.app.querySelector("main").firstChild.textContent.includes("Latest officer report: the OLYMPUS PRIME roster export"));
    check("  a confirmed member without queue rows sees no seat notice", !seatBox(await home(OTHER)));
    const adm5 = await openPage(STAFF);
    const overviewLine = async () => {
      await adm5.go("#/admin/lookup");
      await adm5.go("#/admin");
      await waitFor(() => !!adm5.app.querySelector("#overview-seats"), "the overview's seat line");
      return adm5.app.querySelector("#overview-seats").textContent;
    };
    let line = await overviewLine();
    check("  Admin overview: one staff line above the tiles, full by the roster export, with the count and the queue", line.startsWith("OLYMPUS PRIME: full, 1000 of 1000 on the latest roster export of ") && line.endsWith(" · 1 waiting in the invite queue.") && adm5.app.querySelector("#overview-seats").className === "muted small", line);
    (await fixtureRun("UPDATE roster_snapshots SET member_count = 995 WHERE id = ?",snap));
    line = await overviewLine();
    check("  open: the free seats", line.startsWith("5 seats free on OLYMPUS PRIME (995 of 1000, latest roster export of "), line);
    check("  while there is room nobody sees the notice", !seatBox(await home(NEWBIE)));
    (await fixtureRun("UPDATE roster_snapshots SET exported_at = ?, received_at = ? WHERE id = ?",now - 7200, now - 7200, snap));
    const refusal = Number((await fixtureRun("INSERT INTO audit (ts, actor, action, subject, details) VALUES (?, 'watcher', 'guild.full', 'Nia Six', '{}')",now - 600)).lastInsertRowid);
    line = await overviewLine();
    check("  full by an invite refused for space after that export", line.startsWith("OLYMPUS PRIME: full (an invite was refused for space "), line);
    const rb = seatBox(await home(NEWBIE));
    check("  the member's notice gives the refusal and no count", !!rb && rb.textContent.includes("Latest invite report: an OLYMPUS PRIME invite was refused for lack of space (about ") && !rb.textContent.includes("of 1000"), rb && rb.textContent);
    (await fixtureRun("UPDATE roster_snapshots SET trusted = 0 WHERE id = ?",snap));
    (await fixtureRun("DELETE FROM audit WHERE id = ?",refusal));
    line = await overviewLine();
    check("  unknown: the reason in words", line.startsWith("OLYMPUS PRIME room: unknown (the latest export is not trusted: run /olympus-admin sync if the guild really shrank)"), line);
    (await fixtureRun("UPDATE roster_snapshots SET trusted = NULL, complete = 0, first_received_at = ? WHERE id = ?",now - 3600, snap));
    line = await overviewLine();
    check("  left unfinished (still complete 0 an hour after it arrived; review of 3 Oct 2026): the reason in words", line.startsWith("OLYMPUS PRIME room: unknown (the latest export was left unfinished; the addon's next export writes it again)"), line);
    (await fixtureRun("UPDATE roster_snapshots SET complete = 1 WHERE id = ?",snap));
    (await fixtureRun("UPDATE roster_snapshots SET trusted = 1, member_count = 1000, exported_at = ?, received_at = ? WHERE id = ?",now - 3600, now - 3600, snap)); // full again for News

    // ---- A: News, off until an administrator switches it on
    const calls = [];
    const off5 = await openPage(MEMBER);
    off5.delay((p) => { calls.push(p); return 0; });
    await off5.go("#/community");
    await waitFor(() => !!byText(off5.app, "h2", "Leadership"), "the community overview");
    check("(.115) News is off by default: no News tab and no News card for a confirmed member", !texts(off5.app, 'nav[aria-label="Community sections"] a').includes("Town Crier") && !byText(off5.app, "h2", "Town Crier"));
    await off5.go("#/community/news");
    await settle();
    check("  the legacy News link opens the canonical off state without reading the Worker", off5.location.hash === "#/news" && off5.app.textContent.includes("Town Crier dispatches are switched off.") && !calls.some((p) => p.startsWith("/api/news")));
    const adm6 = await openPage(STAFF);
    await adm6.go("#/admin/news");
    await waitFor(() => !!byText(adm6.app, "h2", "New notice"), "Admin → News");
    check("  Admin → News while off: the tab, the switch's state, that nothing can be posted, the form locked", texts(adm6.app, 'nav[aria-label="Admin sections"] a').includes("News") && adm6.app.textContent.includes("News is switched off (Admin → Settings); notices cannot be posted while it is off.") && byText(adm6.app, "button", "Post notice").disabled === true && adm6.app.querySelector("#f-news-title").disabled === true);
    await adm6.go("#/admin/settings");
    await waitFor(() => !!adm6.app.querySelector("#news-on"), "the News switch");
    check("  Admin → Settings has the Town Crier switch beside the others, unticked", adm6.app.querySelector("#news-on").checked === false && adm6.app.textContent.includes("Town Crier: guild members and site administrators can read the dispatches"));
    adm6.app.querySelector("#news-on").checked = true;
    byText(adm6.app, "button", "Save settings").click();
    await waitFor(() => (one("SELECT value FROM site_settings WHERE key = 'newsOn'") || {}).value === "1", "the switch saved");
    check("  ticking it and saving stores newsOn '1'; the log records the switch", JSON.parse(one("SELECT details FROM audit WHERE action = 'site.settings' ORDER BY id DESC LIMIT 1").details).newsOn === "1");
    // ---- C: a typed name needs the consent tick (review of 3 Oct 2026: the page's refusal and the box cleared after a save)
    const appointedNow = () => (one("SELECT value FROM site_settings WHERE key = 'appointed'") || {}).value || "";
    // CL2-014 (our a6f591d, 12 Nov 2026): typed appointed names are saved on Admin → Appointed roles with "Save appointed roles".
    await adm6.go("#/admin/appointments");
    await waitFor(() => !!adm6.app.querySelector("#appointed-names-ok") && !!byText(adm6.app, "button", "Save appointed roles"), "Admin → Appointed roles");
    const apInput = adm6.app.querySelectorAll('input[placeholder="Open"]')[0];
    const apBefore = appointedNow();
    apInput.value = "Tess Appointee";
    byText(adm6.app, "button", "Save appointed roles").click();
    await waitFor(() => adm6.document.body.textContent.includes("Confirm that each person you name agreed to be named."), "the confirm_names refusal");
    check("(.115) an appointed name saved without the consent tick: the Worker's 400 confirm_names is shown in words and nothing is stored", adm6.document.body.textContent.includes("Confirm that each person you name agreed to be named. Appointed names appear on the signed-in guild site and in signed-in account settings; an existing valid account session can still read those settings after server departure or denial.") && !adm6.document.body.textContent.includes("Appointed names are public on the open web") && appointedNow() === apBefore && !appointedNow().includes("Tess Appointee") && adm6.app.querySelector("#appointed-names-ok").checked === false);
    adm6.app.querySelector("#appointed-names-ok").checked = true;
    byText(adm6.app, "button", "Save appointed roles").click();
    await waitFor(() => appointedNow().includes("Tess Appointee") && adm6.app.querySelector("#appointed-names-ok").checked === false, "the saved name and the cleared box");
    const apAudit = JSON.parse(one("SELECT details FROM audit WHERE action = 'site.settings' ORDER BY id DESC LIMIT 1").details);
    check("  with the tick it saves, the box is unticked again for the next save, and the log keeps a count and the tick, never the name", appointedNow().includes("Tess Appointee") && adm6.app.querySelector("#appointed-names-ok").checked === false && apAudit.appointedNames >= 1 && apAudit.namesConfirmed === true && !JSON.stringify(apAudit).includes("Tess"));
    apInput.value = "";
    byText(adm6.app, "button", "Save appointed roles").click();
    await waitFor(() => !appointedNow().includes("Tess Appointee"), "the name cleared again");
    check("  clearing the name again needs no tick", !appointedNow().includes("Tess Appointee"));
    const unc = await openPage(NEWBIE);
    const ucalls = [];
    unc.delay((p) => { ucalls.push(p); return 0; });
    await unc.go("#/community/news");
    await settle();
    check(".176 an account without roster or role read authority gets the standing notice and no News request", !unc.boot.community.capabilities.communityRead && unc.app.textContent.includes("Guild Member role") && !ucalls.some((p) => p.startsWith("/api/news")));
    const EV = "news115upcomingEventAA";
    (await fixtureRun("INSERT INTO community_events (id, op_id, title, starts_at, duration_min, ends_at, created_by, created_at, updated_at, retain_until) VALUES (?, ?, ?, ?, 120, ?, ?, ?, ?, ?)",EV, EV, "Zul'Gurub", now + 900, now + 900 + 7200, OTHER, now, now, now + 900 + 7200 + 30 * 86400));
    const news = await openPage(MEMBER);
    await news.go("#/community");
    await waitFor(() => !!byText(news.app, "h2", "Town Crier"), "the News card");
    const card = byText(news.app, "h2", "Town Crier").closest("a");
    check("  switched on: the News tab and the overview card with the official launch icon", texts(news.app, 'nav[aria-label="Community sections"] a').includes("Town Crier") && card.getAttribute("href") === "#/news" && !!card.querySelector('img[src="/static/wow/icon-launch.png"]'));
    await news.go("#/community/news");
    await waitFor(() => !!byText(news.app, "h2", "Notices"), "the News page");
    check("  the News page: no notices yet; OLYMPUS PRIME full by the export of about the hour; no figures yet; the directory link; the later announced beta shutdown plan and the launch", frameOf(news, "Notices").textContent.includes("No notices right now.") && frameOf(news, "OLYMPUS PRIME").textContent.includes("OLYMPUS PRIME is full: the officers' roster export of about") && frameOf(news, "OLYMPUS PRIME").textContent.includes("counts 1000 of 1000 members") && frameOf(news, "The guild in figures").textContent.includes("No figures yet") && !!frameOf(news, "Leadership directory").querySelector('a[href="#/community/leadership"]') && /October/.test(frameOf(news, "Forever milestones").textContent) && frameOf(news, "Forever milestones").textContent.includes("23") && frameOf(news, "Forever milestones").textContent.includes("scheduled the final beta shutdown") && frameOf(news, "Forever milestones").textContent.includes("actual server closure was not observed") && !!frameOf(news, "Forever milestones").querySelector('a[href="https://us.forums.blizzard.com/en/wow/t/heads-up-wow-forever-stress-test-on-october-21/2387920"]') && (Date.now() < 1793833200000 ? !!frameOf(news, "Forever milestones").querySelector('.launch-notice218 [role="timer"]') : Date.now() < 1796889600000 ? !!frameOf(news, "Forever milestones").querySelector('.launch-notice218') && frameOf(news, "Forever milestones").textContent.includes("Barrow Deeps, Hyjal Summit and Onyxia’s Lair open on 9 December 2026") && !frameOf(news, "Forever milestones").querySelector('[role="timer"]') : !frameOf(news, "Forever milestones").querySelector('.launch-notice218')));
    const rel = load("./site-news").RELEASE_NOTES[0];
    check(".222 ordinary members cannot see Site updates or its release-note payload", !frameOf(news,"Site updates")&&!news.app.textContent.includes(rel.lines[0]));
    const owner222=STAFF; // Existing synthetic owner fixture; never recreate its account.
    const ownerNews222=await openPage(owner222);await ownerNews222.go('#/community/news');await waitFor(()=>!!frameOf(ownerNews222,'Site updates'),'owner-only release notes');
    check('.222 the owner sees the exact current release note',texts(frameOf(ownerNews222,'Site updates'),'li').includes(rel.lines[0])&&frameOf(ownerNews222,'Site updates').textContent.includes('build '+rel.build));
    const want = db.prepare("SELECT id FROM community_events WHERE status = 'scheduled' AND starts_at > ? AND starts_at < ? ORDER BY starts_at, id LIMIT 5").all(nowS(), nowS() + 14 * 86400).map((r) => `#/community/calendar/${r.id}`);
    const upcoming = frameOf(news, "Coming up");
    check("  Coming up: the next scheduled events in 14 days, each a link to its calendar page, title and time only", !!upcoming && upcoming.querySelectorAll("a").map((a) => a.getAttribute("href")).join() === want.join() && want[0] === `#/community/calendar/${EV}` && upcoming.textContent.includes("Zul'Gurub · ") && upcoming.textContent.includes("120 minutes"), want);
    const noEv = await openPage(MEMBER, { COMMUNITY_FEATURES: "directory" });
    await noEv.go("#/community/news");
    await waitFor(() => !!byText(noEv.app, "h2", "Notices"), "News without the calendar");
    check("  with the events feature off there is no Coming up frame", !frameOf(noEv, "Coming up") && !!frameOf(noEv, "Notices"));
    const lateOff = await openPage(MEMBER);
    (await fixtureRun("UPDATE site_settings SET value = '0' WHERE key = 'newsOn'")); // switched off after the page loaded
    await lateOff.go("#/community/news");
    await waitFor(() => lateOff.app.textContent.includes("The News page is switched off."), "the news_off refusal");
    check("  switched off after the page loaded: the Worker's 404 news_off is said in words and nothing is shown", lateOff.app.textContent.includes("The News page is switched off.") && !frameOf(lateOff, "Notices"));
    (await fixtureRun("UPDATE site_settings SET value = '1' WHERE key = 'newsOn'"));
    // review of 3 Oct 2026: the member's other seat words, an empty calendar window and a directory never changed
    const newsFrameText = async (title) => { const pg = await openPage(MEMBER); await pg.go("#/community/news"); await waitFor(() => !!byText(pg.app, "h2", "Notices"), "News"); const f = frameOf(pg, title); return f ? f.textContent : ""; };
    (await fixtureRun("UPDATE roster_snapshots SET member_count = 995 WHERE id = ?",snap));
    let seatWords = await newsFrameText("OLYMPUS PRIME");
    check("(.115) News, OLYMPUS PRIME open: the free seats and the export's hour and count", seatWords.includes("OLYMPUS PRIME has 5 free seats: the officers' roster export of about") && seatWords.includes("counts 995 of 1000 members."), seatWords);
    (await fixtureRun("UPDATE roster_snapshots SET trusted = 0 WHERE id = ?",snap));
    seatWords = await newsFrameText("OLYMPUS PRIME");
    check("  not trusted: 'not known right now', no count", seatWords.includes("Whether OLYMPUS PRIME has room is not known right now") && !seatWords.includes("of 1000"), seatWords);
    (await fixtureRun("UPDATE roster_snapshots SET trusted = 1, exported_at = ?, received_at = ? WHERE id = ?",now - 7200, now - 7200, snap));
    const newsRefusal = Number((await fixtureRun("INSERT INTO audit (ts, actor, action, subject, details) VALUES (?, 'watcher', 'guild.full', 'Nia Six', '{}')",nowS() - 600)).lastInsertRowid);
    seatWords = await newsFrameText("OLYMPUS PRIME");
    check("  an invite refused for space after that export: full by the refusal, with its hour and no count", seatWords.includes("OLYMPUS PRIME is full: the last invite was refused for lack of space (about ") && !seatWords.includes("of 1000"), seatWords);
    (await fixtureRun("DELETE FROM audit WHERE id = ?",newsRefusal));
    (await fixtureRun("UPDATE roster_snapshots SET member_count = 1000, exported_at = ?, received_at = ? WHERE id = ?",now - 3600, now - 3600, snap));
    const soon = db.prepare("SELECT id FROM community_events WHERE status = 'scheduled' AND starts_at > ? AND starts_at < ?").all(nowS() - 60, nowS() + 15 * 86400).map((r) => r.id);
    for (const id of soon) (await fixtureRun("UPDATE community_events SET status = 'cancelled' WHERE id = ?",id));
    const leadRow = one("SELECT key FROM site_settings WHERE key = 'leadership'");
    if (leadRow) (await fixtureRun("UPDATE site_settings SET key = 'leadership-kept-aside' WHERE key = 'leadership'"));
    const emptyNews = await openPage(MEMBER);
    await emptyNews.go("#/community/news");
    await waitFor(() => !!byText(emptyNews.app, "h2", "Notices"), "News with nothing coming up");
    check("  no scheduled event in the next 14 days: 'No events in the next 14 days.'; a directory never saved: 'Not changed yet.' and the link", frameOf(emptyNews, "Coming up").textContent.includes("No events in the next 14 days.") && frameOf(emptyNews, "Leadership directory").textContent.includes("Not changed yet.") && !!frameOf(emptyNews, "Leadership directory").querySelector('a[href="#/community/leadership"]'));
    for (const id of soon) (await fixtureRun("UPDATE community_events SET status = 'scheduled' WHERE id = ?",id));
    if (leadRow) (await fixtureRun("UPDATE site_settings SET key = 'leadership' WHERE key = 'leadership-kept-aside'"));

    // the administrators' notices
    const issuedOf = (id) => Buffer.from(String(id).slice(0, 8), "base64url").readUIntBE(0, 6); // Codex's finding 5 (3 Oct 2026): the id's first eight characters are the time the Worker handed it out
    const newsOpened = nowS();
    await adm6.go("#/admin/news");
    await waitFor(() => !!byText(adm6.app, "button", "Post notice") && byText(adm6.app, "button", "Post notice").disabled === false, "the unlocked form");
    const fill = (t, b, d) => { adm6.app.querySelector("#f-news-title").value = t; adm6.app.querySelector("#f-news-body").value = b; if (d) adm6.app.querySelector("#f-news-days").value = String(d); };
    const count = (title) => one("SELECT COUNT(*) AS k FROM site_news_notices WHERE title = ?", title).k;
    const listed = (title) => { const t = byText(adm6.app, "h3", title); return t ? t.closest(".card") : null; };
    const dialogOf = () => adm6.document.body.querySelector("dialog");
    const kvOf = (root, label) => { const dt = root.querySelectorAll("dt").find((x) => x.textContent === label); if (!dt) return null; const kids = dt.parentNode.children; return kids[kids.indexOf(dt) + 1].textContent; };
    check("  the form: title, text, Show for (30 days by default), and the line not to name members", adm6.app.querySelector("#f-news-days").value === "30" && byText(adm6.app, "h2", "New notice").closest("section").textContent.includes("Write for the whole guild; do not name members. A notice is deleted when its time is up, at most 90 days after posting."));
    fill("Raid night moves", "First line\nsecond line\n\n<img src=x onerror=alert(1)>", 7);
    byText(adm6.app, "button", "Post notice").click();
    await waitFor(() => !!listed("Raid night moves"), "the posted notice listed");
    const n1 = one("SELECT id, body, revision, retain_until - created_at AS life FROM site_news_notices WHERE title = 'Raid night moves'");
    check("  Post notice stores it through POST /api/admin/news: the text as typed, shown for 7 days; the list shows it and the form is fresh", !!n1 && n1.body === "First line\nsecond line\n\n<img src=x onerror=alert(1)>" && n1.life === 7 * 86400 && n1.revision === 1 && adm6.app.querySelector("#f-news-title").value === "" && !!byText(listed("Raid night moves"), "button", "Edit") && !!byText(listed("Raid night moves"), "button", "Delete"));
    check("  (.115, Codex's finding 5) the page posts under the id the Worker handed out when Admin → News opened: its time is that moment's", !!n1 && issuedOf(n1.id) >= newsOpened && issuedOf(n1.id) <= nowS(), n1 && issuedOf(n1.id), newsOpened);
    await news.go("#/community");
    await news.go("#/community/news");
    await waitFor(() => !!byText(news.app, "h3", "Raid night moves"), "the notice on News");
    const nCard = byText(news.app, "h3", "Raid night moves").closest(".card");
    check("  a confirmed member reads it: two paragraphs, the single line break kept, the markup as plain text, no image made", nCard.querySelectorAll("p").length === 3 && nCard.querySelectorAll("br").length === 1 && nCard.textContent.includes("<img src=x onerror=alert(1)>") && nCard.textContent.includes("Posted ") && frameOf(news, "Notices").querySelectorAll("img").length === 0);
    byText(listed("Raid night moves"), "button", "Edit").click();
    check("  Edit fills the form with the notice and its period", byText(adm6.app, "h2", "Change a notice") && adm6.app.querySelector("#f-news-title").value === "Raid night moves" && adm6.app.querySelector("#f-news-days").value === "7" && !!byText(adm6.app, "button", "Save changes") && !!byText(adm6.app, "button", "Cancel editing"));
    adm6.app.querySelector("#f-news-title").value = "Raid night moved";
    byText(adm6.app, "button", "Save changes").click();
    await waitFor(() => !!dialogOf(), "the save confirmation");
    check("  Save changes asks first, naming the time it will be shown until", dialogOf().textContent.includes("Save the changes to this notice?") && dialogOf().textContent.includes("counted from when it was first posted"));
    byText(dialogOf(), "button", "Save changes").click();
    await waitFor(() => !!listed("Raid night moved"), "the changed notice listed");
    const n1b = one("SELECT revision, retain_until - created_at AS life FROM site_news_notices WHERE id = ?", n1.id);
    check("  then POST /api/admin/news/update with the revision: revision 2, the period kept", n1b.revision === 2 && n1b.life === 7 * 86400 && listed("Raid night moved").textContent.includes("revision 2"));
    byText(listed("Raid night moved"), "button", "Edit").click();
    (await fixtureRun("UPDATE site_news_notices SET revision = revision + 1 WHERE id = ?",n1.id)); // another administrator changed it meanwhile
    adm6.app.querySelector("#f-news-body").value = "Changed text";
    byText(adm6.app, "button", "Save changes").click();
    await waitFor(() => !!dialogOf(), "the save confirmation");
    byText(dialogOf(), "button", "Save changes").click();
    await waitFor(() => adm6.app.textContent.includes("Someone changed this notice first"), "the stale refusal");
    check("  a stale revision is refused in words (409 stale_revision), the list reloaded, the other change intact", adm6.app.textContent.includes("Someone changed this notice first: reload it. The list below has been reloaded.") && one("SELECT body FROM site_news_notices WHERE id = ?", n1.id).body !== "Changed text" && listed("Raid night moved").textContent.includes("revision 3"));
    (await fixtureRun("UPDATE site_news_notices SET created_at = created_at - 3 * 86400, updated_at = updated_at - 3 * 86400 WHERE id = ?",n1.id)); // posted three days ago
    byText(listed("Raid night moved"), "button", "Edit").click();
    adm6.app.querySelector("#f-news-days").value = "1";
    byText(adm6.app, "button", "Save changes").click();
    await waitFor(() => !!dialogOf(), "the save confirmation");
    byText(dialogOf(), "button", "Save changes").click();
    await waitFor(() => adm6.app.textContent.includes("That period has already passed"), "the period refusal");
    check("  a period that has already passed since posting is refused in words (400 period_passed); nothing changed", adm6.app.querySelectorAll('[role="alert"]').some((e) => !e.hidden && e.textContent.includes("That period has already passed since the notice was posted.")) && one("SELECT revision FROM site_news_notices WHERE id = ?", n1.id).revision === 3);
    byText(adm6.app, "button", "Cancel editing").click();
    await waitFor(() => !!byText(adm6.app, "h2", "New notice"), "the fresh form");
    fill("x".repeat(81), "Too long a title", 3);
    byText(adm6.app, "button", "Post notice").click();
    await waitFor(() => adm6.app.textContent.includes("The title needs 1 to 80 characters."), "the title refusal");
    check("  an 81-character title is refused in words (400), nothing cut and nothing stored", count("x".repeat(81)) === 0 && count("x".repeat(80)) === 0 && adm6.app.querySelector("#f-news-title").disabled === false);
    fill("Delete me", "Soon gone", 3);
    byText(adm6.app, "button", "Post notice").click();
    await waitFor(() => !!listed("Delete me"), "the second notice");
    const del = one("SELECT id FROM site_news_notices WHERE title = 'Delete me'");
    byText(listed("Delete me"), "button", "Delete").click();
    await waitFor(() => !!dialogOf(), "the delete confirmation");
    check("  Delete asks first and states the real boundary (Codex's finding 5, 3 Oct 2026): a page opened earlier cannot post it again, a page posts only within 30 days of being opened, the id is kept 120 days from its first posting", dialogOf().textContent.includes("Delete this notice?") && dialogOf().textContent.includes("A page opened earlier cannot post it again: a page posts only within 30 days of being opened, and this notice's id is kept for 120 days from its first posting.") && !dialogOf().textContent.includes("cannot come back") && load("./site-news").NEWS_LIMITS.opIssueMaxAgeS === 30 * 86400 && load("./site-news").NEWS_LIMITS.opsKeepS === 120 * 86400);
    byText(dialogOf(), "button", "Delete").click();
    await waitFor(() => !listed("Delete me"), "the deletion");
    check("  then POST /api/admin/news/delete: the notice is gone, its operation record stays as the tombstone", count("Delete me") === 0 && !!one("SELECT 1 FROM site_news_ops WHERE id = ?", del.id));
    (await fixtureRun("UPDATE site_news_notices SET retain_until = ? WHERE id = ?",nowS() - 1, n1.id)); // its time is up; the cron has not run
    await adm6.go("#/admin/settings");
    await adm6.go("#/admin/news");
    await waitFor(() => !!byText(adm6.app, "h2", "New notice"), "Admin → News again");
    check("  a notice past its time leaves the list at once and is counted as awaiting the cleanup", !listed("Raid night moved") && kvOf(frameOf(adm6, "News"), "Past their time, awaiting the cleanup") === "1");

    // lost answers: the operation is frozen; Retry the same or Check, never a second notice
    fill("Lost answer", "Body", 3);
    adm6.drop((p, init) => p === "/api/admin/news" && init.method === "POST");
    byText(adm6.app, "button", "Post notice").click();
    await waitFor(() => !!byText(adm6.app, "button", "Retry the same"), "the lost-answer notice");
    check("  a lost answer to Post notice: Retry the same and Check, the form locked, the Worker stored it once", !!byText(adm6.app, "button", "Check whether it was stored") && adm6.app.querySelector("#f-news-title").disabled === true && count("Lost answer") === 1);
    adm6.drop(null);
    byText(adm6.app, "button", "Check whether it was stored").click();
    await waitFor(() => !byText(adm6.app, "button", "Retry the same") && !!listed("Lost answer"), "the check");
    check("  Check whether it was stored reports it, and the page moves on with one row", adm6.document.body.textContent.includes("It was stored.") && count("Lost answer") === 1);
    fill("Retried", "Body", 3);
    adm6.drop((p, init) => p === "/api/admin/news" && init.method === "POST");
    byText(adm6.app, "button", "Post notice").click();
    await waitFor(() => !!byText(adm6.app, "button", "Retry the same"), "the second lost answer");
    adm6.drop(null);
    byText(adm6.app, "button", "Retry the same").click();
    await waitFor(() => !byText(adm6.app, "button", "Retry the same") && !!listed("Retried"), "the retry");
    check("  Retry the same is answered with the stored notice (a replay), never a second one", adm6.document.body.textContent.includes("This notice was already posted from this page.") && count("Retried") === 1);
    fill("Gone meanwhile", "Body", 3);
    adm6.drop((p, init) => p === "/api/admin/news" && init.method === "POST");
    byText(adm6.app, "button", "Post notice").click();
    await waitFor(() => !!byText(adm6.app, "button", "Retry the same"), "the third lost answer");
    adm6.drop(null);
    (await fixtureRun("DELETE FROM site_news_notices WHERE title = 'Gone meanwhile'")); // another administrator deleted it; its operation record stays
    byText(adm6.app, "button", "Check whether it was stored").click();
    await waitFor(() => adm6.document.body.textContent.includes("No live notice is shown under this form's id"), "the deleted notice absent from the live list");
    check("  a deleted notice absent from the live list proves no historical absence: the exact retry and locked payload stay", !!byText(adm6.app, "button", "Retry the same") && adm6.app.querySelector("#f-news-title").disabled === true && adm6.app.querySelector("#f-news-title").value === "Gone meanwhile" && !adm6.document.body.textContent.includes("Nothing was stored under this form's id"));
    byText(adm6.app, "button", "Retry the same").click();
    await waitFor(() => adm6.app.textContent.includes("it is not posted again"), "the deleted refusal");
    check("  a retry after the notice was deleted is refused in words (409 deleted) and posts nothing; a fresh form follows", adm6.app.textContent.includes("That notice was deleted or its time ran out; it is not posted again.") && count("Gone meanwhile") === 0 && adm6.app.querySelector("#f-news-title").value === "" && !byText(adm6.app, "button", "Retry the same"));
    fill("Conflicted", "Body", 3);
    adm6.drop((p, init) => p === "/api/admin/news" && init.method === "POST");
    byText(adm6.app, "button", "Post notice").click();
    await waitFor(() => !!byText(adm6.app, "button", "Retry the same"), "the fourth lost answer");
    adm6.drop(null);
    (await fixtureRun("UPDATE site_news_notices SET op_hash = 'another' WHERE title = 'Conflicted'")); // the id now holds a different notice
    byText(adm6.app, "button", "Retry the same").click();
    await waitFor(() => adm6.app.textContent.includes("A different notice was already posted under this operation"), "the conflict refusal");
    check("  a retry whose id holds a different notice is refused in words (409 op_conflict); still one row", count("Conflicted") === 1);
    // review of 3 Oct 2026: the change and delete paths when an answer is lost or refused, a create lost BEFORE the Worker,
    // and a retry after the notice's time ran out; from a second administrator's page, so the first one's write limit (20 a
    // minute, on the real clock here) is left for the checks below
    const ADMIN2 = "472099715253796866";
    await siteUser(ADMIN2, { global_name: "Ada" });
    const adm7 = await openPage(ADMIN2, { SITE_ADMINS: `${STAFF},${ADMIN2}` });
    const listed7 = (title) => { const t = byText(adm7.app, "h3", title); return t ? t.closest(".card") : null; };
    const dialog7 = () => adm7.document.body.querySelector("dialog");
    const fill7 = (t, b, d) => { adm7.app.querySelector("#f-news-title").value = t; adm7.app.querySelector("#f-news-body").value = b; if (d) adm7.app.querySelector("#f-news-days").value = String(d); };
    const reopenNews = async () => { await adm7.go("#/admin/settings"); await adm7.go("#/admin/news"); await waitFor(() => !!byText(adm7.app, "h2", "New notice"), "Admin → News again"); };
    const confirmSave = async () => { byText(adm7.app, "button", "Save changes").click(); await waitFor(() => !!dialog7(), "the save confirmation"); byText(dialog7(), "button", "Save changes").click(); };
    await reopenNews();
    byText(listed7("Retried"), "button", "Edit").click();
    adm7.app.querySelector("#f-news-body").value = "Retried, then changed";
    adm7.drop((p) => p === "/api/admin/news/update");
    await confirmSave();
    await waitFor(() => adm7.app.textContent.includes("The answer was lost, so the notices were re-read"), "the lost change");
    adm7.drop(null);
    const retried = one("SELECT revision, body FROM site_news_notices WHERE title = 'Retried'");
    check("  a lost answer to Save changes: the notices are re-read, the page says to check before changing again, the form is fresh; the Worker saved it once", retried.revision === 2 && retried.body === "Retried, then changed" && listed7("Retried").textContent.includes("revision 2") && adm7.app.querySelector("#f-news-title").value === "" && !!byText(adm7.app, "h2", "New notice"));
    await reopenNews();
    byText(listed7("Retried"), "button", "Delete").click();
    await waitFor(() => !!dialog7(), "the delete confirmation");
    adm7.drop((p) => p === "/api/admin/news/delete");
    byText(dialog7(), "button", "Delete").click();
    await waitFor(() => adm7.app.textContent.includes("The answer was lost, so the notices were re-read") && !listed7("Retried"), "the lost delete");
    adm7.drop(null);
    check("  a lost answer to Delete: the same words, and the re-read list shows it gone (the Worker deleted it once)", count("Retried") === 0);
    await reopenNews();
    (await fixtureRun("UPDATE site_news_notices SET revision = revision + 1 WHERE title = 'Lost answer'")); // another administrator changed it
    byText(listed7("Lost answer"), "button", "Delete").click();
    await waitFor(() => !!dialog7(), "the delete confirmation");
    byText(dialog7(), "button", "Delete").click();
    await waitFor(() => adm7.app.textContent.includes("Someone changed this notice first: reload it. The list below has been reloaded."), "the refused delete");
    check("  a refused delete (409 stale_revision) is said in words, the list reloaded with the current revision, the notice kept", count("Lost answer") === 1 && listed7("Lost answer").textContent.includes("revision 2"));
    byText(listed7("Lost answer"), "button", "Edit").click();
    (await fixtureRun("DELETE FROM site_news_notices WHERE title = 'Lost answer'")); // another administrator deleted it meanwhile
    adm7.app.querySelector("#f-news-body").value = "Too late";
    await confirmSave();
    await waitFor(() => adm7.app.textContent.includes("That notice no longer exists. The list below has been reloaded."), "the not_found refusal");
    check("  saving a notice deleted meanwhile (404 not_found) is said in words and the list reloaded without it", !listed7("Lost answer") && count("Lost answer") === 0);
    fill7("Never sent", "Body", 3);
    adm7.before((p, init) => p === "/api/admin/news" && init.method === "POST");
    byText(adm7.app, "button", "Post notice").click();
    await waitFor(() => !!byText(adm7.app, "button", "Retry the same"), "the create lost before the Worker");
    adm7.before(null);
    byText(adm7.app, "button", "Check whether it was stored").click();
    await waitFor(() => adm7.document.body.textContent.includes("No live notice is shown under this form's id"), "the live-list check without historical proof");
    check("  a create lost before it reached the Worker: the live-list check preserves uncertainty and the locked exact retry", count("Never sent") === 0 && !!byText(adm7.app, "button", "Retry the same") && adm7.app.querySelector("#f-news-title").disabled === true && adm7.app.querySelector("#f-news-title").value === "Never sent");
    byText(adm7.app, "button", "Retry the same").click();
    await waitFor(() => !!listed7("Never sent"), "the notice sent again");
    check("  sent again from the same form, it is posted once", count("Never sent") === 1);
    fill7("Expiring", "Body", 1);
    adm7.drop((p, init) => p === "/api/admin/news" && init.method === "POST");
    byText(adm7.app, "button", "Post notice").click();
    await waitFor(() => !!byText(adm7.app, "button", "Retry the same"), "the lost answer before the expiry");
    adm7.drop(null);
    (await fixtureRun("UPDATE site_news_notices SET created_at = created_at - 86400, updated_at = updated_at - 86400, retain_until = ? WHERE title = 'Expiring'",nowS() - 1)); // its time ran out before the retry
    byText(adm7.app, "button", "Retry the same").click();
    await waitFor(() => adm7.app.textContent.includes("That notice's time is up; it is no longer shown."), "the expired refusal");
    check("  a retry after the notice's time ran out is refused in words (409 expired): the page reloads for a new notice and nothing is posted again", adm7.app.textContent.includes("The page has been reloaded for a new notice.") && count("Expiring") === 1 && adm7.app.querySelector("#f-news-title").value === "" && !byText(adm7.app, "button", "Retry the same"));
    // Codex's finding 5 (3 Oct 2026): a form whose id the Worker handed out 31 days ago. The request is rewritten on its way
    // to the Worker into exactly what such a page sends (its id's time 31 days back); the Worker stores nothing and the
    // page starts again with a fresh id.
    fill7("From an old form", "Body", 3);
    const oldStamp = (() => { const b = Buffer.alloc(6); b.writeUIntBE(nowS() - 31 * 86400, 0, 6); return b.toString("base64url"); })();
    let sentId = null;
    adm7.before((p, init) => { if (p === "/api/admin/news" && init.method === "POST") { const b = JSON.parse(init.body); b.id = oldStamp + b.id.slice(8); sentId = b.id; init.body = JSON.stringify(b); } return false; });
    byText(adm7.app, "button", "Post notice").click();
    await waitFor(() => adm7.app.textContent.includes("This form can no longer post"), "the stale_page refusal");
    adm7.before(null);
    check("  (.115) a form older than 30 days is refused in words (409 stale_page): nothing stored under its id, and the page reloads for a new notice", adm7.app.textContent.includes("This form can no longer post: a form posts only within 30 days of being opened. Nothing was posted. The page has been reloaded for a new notice.") && !!sentId && count("From an old form") === 0 && !one("SELECT 1 FROM site_news_ops WHERE id = ?", sentId) && adm7.app.querySelector("#f-news-title").value === "" && !byText(adm7.app, "button", "Retry the same"));
    fill7("From the fresh form", "Body", 3);
    byText(adm7.app, "button", "Post notice").click();
    await waitFor(() => !!listed7("From the fresh form"), "the post from the reloaded form");
    const freshRow = one("SELECT id FROM site_news_notices WHERE title = 'From the fresh form'");
    check("  the reloaded form posts once, under a new id handed out just now", count("From the fresh form") === 1 && !!freshRow && freshRow.id.slice(8) !== sentId.slice(8) && nowS() - issuedOf(freshRow.id) <= 5 && issuedOf(freshRow.id) <= nowS());
    const filler = [];
    for (let i = one("SELECT COUNT(*) AS k FROM site_news_notices WHERE retain_until > ?", nowS()).k; i < 20; i++) {
      const id = `filler${i}`.padEnd(22, "x");
      filler.push(id);
      (await fixtureRun("INSERT INTO site_news_notices (id, op_hash, title, body, revision, created_at, updated_at, retain_until) VALUES (?, 'h', ?, 'b', 1, ?, ?, ?)",id, `Filler ${i}`, now, now, now + 86400));
    }
    fill("One too many", "Body", 3);
    byText(adm6.app, "button", "Post notice").click();
    await waitFor(() => adm6.app.textContent.includes("At most 20 notices can be shown at once"), "the too_many refusal");
    check("  a 21st live notice is refused in words (409 too_many); nothing stored", count("One too many") === 0);
    for (const id of filler) (await fixtureRun("DELETE FROM site_news_notices WHERE id = ?",id));

    // the figures, the countdown's end, a lapsed standing and the read limit
    const figures = async (roster, since) => (await fixtureRun("INSERT INTO site_settings (key, value, updated_at, updated_by) VALUES ('newsFigures', ?, ?, NULL) ON CONFLICT(key) DO UPDATE SET value = excluded.value",JSON.stringify({ v: 1, asOf: now - 600, latestId: snap, dayBaseId: null, weekBaseId: null, countingSince: since, roster, applications: { day: { firstSaved: "few", decided: 0 }, week: { firstSaved: 6, decided: "few" } } }), now));
    await figures({ day: null, week: null }, now - 5000);
    const fig1 = await openPage(MEMBER);
    await fig1.go("#/community/news");
    await waitFor(() => !!byText(fig1.app, "h2", "The guild in figures"), "the figures");
    const fBox = frameOf(fig1, "The guild in figures");
    check("  the figures before a day of roster history: 'Not enough roster history yet; counting began', applications with 'fewer than 5' for 1 to 4", fBox.textContent.includes("Not enough roster history yet; counting began") && kvOf(fBox, "Last day") === "fewer than 5" && fBox.textContent.includes("New applications (first saved)") && fBox.textContent.includes("Decisions saved") && fBox.querySelectorAll("dd").map((x) => x.textContent).join() === "fewer than 5,6,0,fewer than 5" && ((m) => !!m && fBox.textContent.split(m[1]).length === 2)(/Counted (.+?); refreshed/.exec(fBox.querySelector("[data-source-strip]")?.textContent || ""))); // 13 Nov 2026: the time is stated once, in the source strip
    await figures({ day: { joined: 2, left: 1 }, week: null }, now - 90000);
    const fig2 = await openPage(MEMBER);
    await fig2.go("#/community/news");
    await waitFor(() => !!byText(fig2.app, "h2", "The guild in figures"), "the figures again");
    check("  with a day of history: joined and left for the last day; the week says it has not enough history yet", kvOf(frameOf(fig2, "The guild in figures"), "Last day") === "2 joined, 1 left" && kvOf(frameOf(fig2, "The guild in figures"), "Last 7 days") === "not enough history yet");
    const launchRow = one("SELECT value FROM site_settings WHERE key = 'launchAt'");
    (await fixtureRun("INSERT INTO site_settings (key, value, updated_at, updated_by) VALUES ('launchAt', ?, ?, NULL) ON CONFLICT(key) DO UPDATE SET value = excluded.value",String(now - 60), now));
    const live5 = await openPage(MEMBER, {}, { clockNow: 1793836800000 });
    await live5.go("#/community/news");
    await waitFor(() => !!byText(live5.app, "h2", "Forever milestones"), "the Forever milestones");
    const announcedRoad218=frameOf(live5, "Forever milestones");
    check("  one hour after the announced global launch News states the announcement passed and directs readers to service notices without claiming observed service", announcedRoad218.textContent.includes("Barrow Deeps, Hyjal Summit and Onyxia’s Lair open on 9 December 2026") && announcedRoad218.textContent.includes("Check Blizzard for the opening time")&&!announcedRoad218.querySelector('[role="timer"]')&&!announcedRoad218.textContent.includes("Live now"));
    // .218: the official launch announcement must not silently inherit the editable guild admission date.
    for (const [label, clock, arrived] of [["one hour before", 1793829600000, false], ["one hour after", 1793836800000, true]]) {
      const launch218 = await openPage(MEMBER, {}, { clockNow: clock, bootTransform(boot) { boot.settings.launchAt = 1793919600; } });
      await launch218.go("#/apply");
      const announcement218 = launch218.app.querySelector('.launch-notice218');
      check(".218 " + label + " official launch uses4Nov even if guild schedule is5Nov", !!announcement218 && announcement218.textContent.includes(arrived ? "9 December · first Forever raids" : "4 November 2026 · 23:00 UTC")
        && (arrived ? announcement218.textContent.includes("Check Blizzard for the opening time") && !announcement218.querySelector('[role="timer"]')
          : Array.from(announcement218.querySelector('[role="timer"]')?.querySelectorAll('.num') || [], node => node.textContent).join(':') === '0:01:00:00'));
    }
    if (launchRow) (await fixtureRun("UPDATE site_settings SET value = ? WHERE key = 'launchAt'",launchRow.value)); else (await fixtureRun("DELETE FROM site_settings WHERE key = 'launchAt'"));
    const lapse = await openPage(READER);
    (await fixtureRun("UPDATE characters SET status = 'unbound' WHERE discord_id = ?",READER)); // the roster no longer confirms the character after the page loaded
    await lapse.go("#/community/news");
    await waitFor(() => lapse.app.textContent.includes("Guild Member role"), "the standing notice after the refusal");
    check("  a confirmation lost after the page loaded: the 403 re-reads the community context and the page shows the standing notice, no News", lapse.app.textContent.includes("Guild Member role") && !byText(lapse.app, "h2", "Notices"));
    (await fixtureRun("UPDATE characters SET status = 'member' WHERE discord_id = ?",READER));
    const readerCookie = await cookieFor(READER);
    for (let i = 0; i < 30; i++) await indexMod.default.fetch(new Request("https://guild.example/api/news", { headers: { Cookie: readerCookie, Origin: "https://guild.example", "X-Olympus": "2" } }), env(), ctx);
    const slow = await openPage(READER);
    await slow.go("#/community/news");
    await waitFor(() => slow.app.textContent.includes("Too many pages in one minute"), "the read limit");
    check("  too many reads in a minute (429) are said in words", slow.app.textContent.includes("Too many pages in one minute. Wait a moment, then carry on.") && !byText(slow.app, "h2", "Notices"));

    // .201 current guides retain the same ten-rank association and clear
    // authority boundary while rendering the fuller individual responsibilities.
    const roles5 = await openPage(MEMBER);
    await roles5.go("#/roles");
    await waitFor(() => !!roles5.app.querySelector('[data-role-family203="treasurer"] .role-primary203'), "the Roles page");
    const guideKeys201=["co_gm","officer","treasurer","raider","class_lead:mage","loot_council","professions","pvp_leader","raid_assist_na","raid_assist_eu"];
    const commonBoundary218='This is a descriptive website guide. A title or application changes no game rank, Discord role, bank limit, signing authority or addon permission; actual access requires its separate authorized process.';
  // Fixed literal oracle, not expectations rebuilt from the rendered family cards.
  const fullBoundarySeal218=require('./role_boundaries218_seal.cjs');
  const fullBoundarySeal218Rows=Object.entries(roles5.boot.meta.roleGuides201).filter(([key])=>roles5.boot.meta.roleDirectory203.keyToFamily[key]&&fullBoundarySeal218.specificKeys.includes(key)).map(([key,guide])=>[key,typeof guide?.boundaries==='string'?guide.boundaries.replaceAll(commonBoundary218,'').trim():'']).filter(([,text])=>text).sort(([a],[b])=>a<b?-1:a>b?1:0);
  check('.218 exactly40 source-specific boundary keys remain sealed', fullBoundarySeal218.specificKeys.length===40 && fullBoundarySeal218Rows.length===40 && JSON.stringify(fullBoundarySeal218Rows.map(([key])=>key))===JSON.stringify(fullBoundarySeal218.specificKeys));
  check('.218 every one of40 exact role-specific boundary texts remains sealed', require('node:crypto').createHash('sha256').update(JSON.stringify(fullBoundarySeal218Rows)).digest('hex')===fullBoundarySeal218.specificTextSHA256);
  // CL2-037 (our 4c7b542, 12 Nov 2026): a family card states each boundary once, on the first record that carries it. The one
  // declared case of a later record relying on that statement is guild_master, whose boundary is stated on office_43 before it
  // in the Leader card. Only that pair may use the earlier record, and the list of placements that do is pinned below.
  const boundaryAlias218 = { guild_master: "office_43" }, boundaryAliasUsed218 = [];
  for(const [key,familyKey,nodeKey] of fullBoundarySeal218.placements){
    const specific=roles5.boot.meta.roleGuides201[key]?.boundaries.replaceAll(commonBoundary218,'').trim();
    const card=roles5.app.querySelector('[data-role-family203="'+familyKey+'"]'),own=card?.querySelector('[data-role-key201="'+nodeKey+'"]') || card?.querySelector('.role-primary203');
    const cardText218 = card?.textContent || '', ownAt218 = own ? cardText218.indexOf(own.textContent) : -1;
    const alias218 = Object.hasOwn(boundaryAlias218, key) && card ? card.querySelector('[data-role-key201="'+boundaryAlias218[key]+'"]') : null;
    const onAlias218 = !!own && !own.textContent.includes(specific) && !!alias218 && alias218 !== own && !!specific && alias218.textContent.includes(specific) && ownAt218 >= 0 && cardText218.indexOf(alias218.textContent) < ownAt218;
    if (onAlias218) boundaryAliasUsed218.push(key);
    check('.218 '+key+' keeps its sealed boundary in its own declared source scope', !!specific && roles5.boot.meta.roleDirectory203.keyToFamily[key]===familyKey && !!own && cardText218.split(specific).length === 2 && (own.textContent.includes(specific) || onAlias218));
  }
  check('.218 CL2-037 exactly one placement (guild_master) relies on the boundary stated on its declared earlier record (office_43)', JSON.stringify(boundaryAliasUsed218) === '["guild_master"]', JSON.stringify(boundaryAliasUsed218));

    const allFacts201=guideKeys201.every(key=>{
      const familyKey=roles5.boot.meta.roleDirectory203.keyToFamily[key], card=roles5.app.querySelector('[data-role-family203="'+familyKey+'"]'),guide=roles5.boot.meta.roleGuides201[key];
      const specificBoundary=guide?.boundaries.replaceAll(commonBoundary218,'').trim();
      return !!card&&!!guide&&card.textContent.includes(guide.definition)&&guide.responsibilities.every(text=>card.textContent.includes(text))&&guide.expectations.every(text=>card.textContent.includes(text))&&(!['co_gm','officer','treasurer'].includes(key)||!!specificBoundary)&&(!specificBoundary||card.textContent.includes(specificBoundary))&&guide.boundaries.includes('A title or application changes no game rank');
    });
    // CL2-045 (our 7d62b9c): /#/roles states the no-access rule once, in one box, in these words; the guides' shared sentence is not repeated.
    const scopeRule1112 = "A title, listing or application grants no access, promotion or appointment and changes no game rank, Discord role, bank limit, signing authority or addon permission. Each of those has its own authorized process.";
    check(".201 Roles retains the exact ten-rank bridge and no native grant across its detailed individual guides",allFacts201&&roles5.app.querySelectorAll('.role-scope218').length===1&&roles5.app.querySelector('.role-scope218').textContent===scopeRule1112&&!roles5.app.textContent.includes(commonBoundary218)&&roles5.boot.meta.appointments.find(row=>row.key==='officer').nativeSlot===2&&roles5.app.querySelector('[data-role-family203="officer"]').textContent.includes('Rank 3 Officer')&&roles5.boot.meta.appointments.find(row=>row.key==='treasurer').nativeSlot===1&&roles5.app.textContent.includes("Co-Guild Master and Treasurer are appointments, not extra native ranks")&&roles5.app.textContent.includes("Technical & Historical Profile Notes")&&roles5.app.querySelectorAll('[data-native-slot]').length===10);

    (await fixtureRun("DELETE FROM invite_queue WHERE id = ?",queueRow));
    (await fixtureRun("DELETE FROM roster_snapshots WHERE id = ?",snap));
    (await fixtureRun("DELETE FROM community_events WHERE id = ?",EV));
  }

  console.log("\n== Admin → Audit log (the owner's request of 7 Oct 2026, item 5) ==");
  {
    // sixty rows newer than anything above: the newest by the staff account, with a detail longer than the table shows
    const t0 = Math.floor(Date.now() / 1000), long = JSON.stringify({ reason: "AUDIT-PRIVATE-REASON", ticket: "AUDIT-PRIVATE-TICKET" });
    const rowsA = [];
    for (let i = 0; i < 60; i++) rowsA.push(Number((await fixtureRun("INSERT INTO audit (ts, actor, action, subject, details) VALUES (?, ?, 'role.restored', ?, ?)",t0 - 60 + i, i === 59 ? STAFF : "system", MEMBER, i === 59 ? long : null)).lastInsertRowid));
    const aud = await openPage(STAFF);
    const asked = [];
    aud.before((p) => { if (p.startsWith("/api/admin/audit-log")) asked.push(p); return false; });
    await aud.go("#/admin/audit");
    await waitFor(() => !!aud.app.querySelector("tr[data-audit-id]"), "the audit log table");
    const tab = aud.app.querySelectorAll('nav[aria-label="Admin sections"] a').find((a) => a.textContent === "Audit log");
    check("Admin → Audit log: the tab is among the admin sections and marked as the current one", !!tab && tab.getAttribute("href") === "#/admin/audit" && tab.getAttribute("aria-current") === "page");
    const famSel = aud.app.querySelector("#audit-family"), winSel = aud.app.querySelector("#audit-window");
    check("  the filters: family (All, then the families the code writes), actor (its hint names auto), subject, window (the last 7 days by default) and Show", !!famSel && texts(famSel, "option")[0] === "All" && ["role", "roster", "site", "notice", "note", "staff_notice"].every((f) => texts(famSel, "option").includes(f)) && !!aud.app.querySelector("#audit-actor") && (aud.app.querySelector("#audit-actor").getAttribute("placeholder") || "").split(", ").includes("auto") &&!!aud.app.querySelector("#audit-subject") && !!winSel && winSel.value === "7d" && texts(winSel, "option").length === 4 && !!byText(aud.app, "button", "Show"), texts(famSel || aud.app, "option"));
    check("  the first request asks for the newest page of the last 7 days", asked[0] === "/api/admin/audit-log?window=7d", asked);
    const cells = (id) => { const tr = aud.app.querySelector(`tr[data-audit-id="${id}"]`); return tr ? tr.children : []; };
    const c = cells(rowsA[59]);
    check("  a row: exact time, actor name and ID, action and subject name; private historical detail withheld",
      c.length === 5 && c[0].getAttribute("title") === "just now" && c[0].textContent.length > 10 && c[1].textContent === "Vik (@u64)" + STAFF && c[2].textContent === "role.restored" &&
      c[3].textContent === "Mia (@u03)" && c[3].getAttribute("title") === MEMBER && c[4].textContent.includes("details withheld") &&
      !aud.app.textContent.includes("AUDIT-PRIVATE") && !!c[4].querySelector("details.audit-detail") && !c[4].querySelector("details.audit-detail").open,
      [...c].map((x) => x.textContent.slice(0, 80)));
    check("  a system actor stays as written", cells(rowsA[58])[1] && cells(rowsA[58])[1].textContent === "system");
    check("  the page lists fifty, Newest is off on the newest page, Older is on", aud.app.querySelectorAll("tr[data-audit-id]").length === 50 && byText(aud.app, "button", "Newest").disabled === true && byText(aud.app, "button", "Older").disabled === false);
    byText(aud.app, "button", "Older").click();
    await waitFor(() => asked.length >= 2 && !aud.app.querySelector(`tr[data-audit-id="${rowsA[59]}"]`) && !!aud.app.querySelector("tr[data-audit-id]"), "the older page");
    check("  Older asks with the reply's cursor, the last id shown, and the same filters", asked[1] === `/api/admin/audit-log?window=7d&before=${rowsA[10]}` && !!aud.app.querySelector(`tr[data-audit-id="${rowsA[9]}"]`) && !aud.app.querySelector(`tr[data-audit-id="${rowsA[10]}"]`), asked);
    byText(aud.app, "button", "Newest").click();
    await waitFor(() => asked.length >= 3 && !!aud.app.querySelector(`tr[data-audit-id="${rowsA[59]}"]`), "the newest page again");
    check("  Newest starts again at the newest entry", asked[2] === "/api/admin/audit-log?window=7d", asked);
    // a stretch the Worker searched without a match, older entries left: the page names the stretch and keeps Older
    aud.answer((p) => (p.startsWith("/api/admin/audit-log") ? { entries: [], next: 5, scanned: { lo: 5, hi: 2004 }, exhausted: false, window: "7d", limit: 50 } : null));
    aud.app.querySelector("#audit-actor").value = "watcher";
    aud.app.querySelector("#audit-family").value = "rank";
    byText(aud.app, "button", "Show").click();
    await waitFor(() => asked.length >= 4 && !aud.app.querySelector("tr[data-audit-id]"), "the empty stretch");
    check("  Show sends the filters; an empty stretch says which entries were searched and that Older keeps looking, never that there are none", asked[3] === "/api/admin/audit-log?family=rank&actor=watcher&window=7d" && aud.app.querySelector("#audit-status").textContent === "No matching entries between #5 and #2004; Older keeps looking further back." && byText(aud.app, "button", "Older").disabled === false, asked[3], aud.app.querySelector("#audit-status") && aud.app.querySelector("#audit-status").textContent);
    // Codex's review (7 Oct 19:58 UTC): below the window's earliest-stamped id the Worker keeps searching, and says so
    aud.answer((p) => (p.startsWith("/api/admin/audit-log") ? { entries: [], next: 5, scanned: { lo: 5, hi: 2004 }, exhausted: false, likelyEnd: true, window: "7d", limit: 50 } : null));
    byText(aud.app, "button", "Show").click();
    await waitFor(() => asked.length >= 5 && /unlikely/.test((aud.app.querySelector("#audit-status") || {}).textContent || ""), "the likely-end stretch");
    check("  past the window's earliest-stamped entry, the page says more are unlikely and still offers Older for any entry stamped out of order", aud.app.querySelector("#audit-status").textContent === "No matching entries between #5 and #2004. The rest of the log was stamped before this window, so more are unlikely; Older still checks it, for any entry stamped out of order." && byText(aud.app, "button", "Older").disabled === false);
    // stored text that looks like markup stays text: the subject and the details are never parsed
    const hostile = '<img src=x onerror="alert(1)"><b>bold</b>';
    aud.answer((p) => (p.startsWith("/api/admin/audit-log") ? { entries: [{ id: 999999, ts: t0, actor: "system", actorName: null, action: "site.hostile", subject: hostile, subjectName: null, details: { label: hostile }, detailsWithheld: false, subjectWithheld: false }], next: null, scanned: { lo: 1, hi: 999999 }, exhausted: true, likelyEnd: true, window: "7d", limit: 50 } : null));
    byText(aud.app, "button", "Show").click();
    await waitFor(() => !!aud.app.querySelector('tr[data-audit-id="999999"]'), "the hostile row");
    const hc = cells(999999);
    check("  stored text that looks like markup is shown as text: no element is made from a subject or a detail", hc.length === 5 && hc[3].textContent === hostile && hc[4].textContent.includes(hostile) && hc[3].querySelectorAll("img").length === 0 && hc[4].querySelectorAll("img").length === 0 && hc[4].querySelectorAll("b").length === 0, [...hc].map((x) => x.textContent.slice(0, 60)));
    aud.answer(null);
    // Codex's review of 48ddfbb2 (7 Oct 2026, 20:34 UTC): a slower answer to an earlier Show must never replace a newer one,
    // whether it arrives as a success or as a failure
    const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
    const viewIs = (actorBox) => aud.app.querySelector("#audit-actor") && aud.app.querySelector("#audit-actor").value === actorBox;
    const showActor = (who) => { aud.app.querySelector("#audit-family").value = ""; aud.app.querySelector("#audit-actor").value = who; byText(aud.app, "button", "Show").click(); };
    let heldOnce = false;
    aud.hold((p) => (!heldOnce && p.includes("actor=watcher") ? ((heldOnce = true), 300) : 0));
    showActor("watcher");
    await sleep(20);
    showActor("system");
    await waitFor(() => viewIs("system") && !!aud.app.querySelector("tr[data-audit-id]"), "the newer filter's page");
    await sleep(400); // the held answer to the older Show arrives now
    const whoCells = aud.app.querySelectorAll("tr[data-audit-id]").map((tr) => tr.children[1].textContent);
    check("  a late answer to an earlier Show is dropped: the newer filter's boxes and rows stay on the page", heldOnce && viewIs("system") && whoCells.length > 0 && whoCells.every((t) => t === "system"), whoCells.slice(0, 3));
    aud.hold(null);
    let failedOnce = false;
    aud.delay((p) => (!failedOnce && p.includes("actor=watcher") ? 300 : 0));
    aud.before((p) => (!failedOnce && p.includes("actor=watcher") ? ((failedOnce = true), true) : false));
    showActor("watcher");
    await sleep(20);
    showActor("system");
    await waitFor(() => viewIs("system") && !!aud.app.querySelector("tr[data-audit-id]"), "the newer filter's page again");
    await sleep(400); // the older Show's failure arrives now
    check("  a late failure of an earlier Show is dropped too: no error line, the newer page stays", failedOnce && viewIs("system") && !!aud.app.querySelector("tr[data-audit-id]") && !/could not be read/.test(aud.app.textContent));
    aud.delay(null);
    aud.before(null);
    let routeHeld = false;
    aud.hold((p) => (!routeHeld && p.startsWith("/api/admin/audit-log") ? ((routeHeld = true), 200) : 0));
    byText(aud.app, "button", "Show").click();
    await sleep(20);
    await aud.go("#/admin");
    await settle();
    await sleep(300);
    check("  an audit answer arriving after navigation cannot replace the current admin overview", routeHeld && !!byText(aud.app, "button", "Show recent activity") && !aud.app.querySelector("tr[data-audit-id]"));
    aud.hold(null);
    const legacyMarker = "OVERVIEW-PRIVATE-AUDIT-MARKER";
    const legacyId = Number((await fixtureRun("INSERT INTO audit(ts,actor,action,subject,details) VALUES(?,?,'site.denied',?,?)",t0, STAFF, MEMBER, JSON.stringify({ released: 2, reason: legacyMarker, ticket: legacyMarker, code: legacyMarker, error: legacyMarker }))).lastInsertRowid);
    const recentButton = byText(aud.app, "button", "Show recent activity");
    recentButton.click();
    await waitFor(() => aud.app.textContent.includes('"released":2'), "the safe recent activity summary");
    check("  Overview's actual recent activity renders the safe summary and withholding with no historical private marker", aud.app.textContent.includes("details withheld") && !aud.app.textContent.includes(legacyMarker) && recentButton.disabled === false);
    aud.before(p => p === "/api/admin/audit");
    recentButton.click();
    await waitFor(() => recentButton.disabled === false, "the refused recent activity read");
    check("  a failed recent activity read shows an error and permits another attempt", aud.app.textContent.includes("The site could not be reached.") && recentButton.disabled === false);
    aud.before(null);
    recentButton.click();
    await waitFor(() => aud.app.textContent.includes('"released":2'), "the recent activity retry");
    check("  the same recent activity control can be retried after a failure", recentButton.disabled === false && !aud.app.textContent.includes(legacyMarker));
    (await fixtureRun("DELETE FROM audit WHERE id = ?",legacyId));
    for (const id of rowsA) (await fixtureRun("DELETE FROM audit WHERE id = ?",id));
  }

  console.log("\n== standing and identity ==");
  const unconfirmed = await openPage(STAFF, { SITE_ADMINS: "" });
  await unconfirmed.go("#/community/directory");
  await settle();
  check(".176 a signed-in ordinary account without roster or role proof gets the standing notice instead of the directory", !unconfirmed.boot.user.isAdmin && !unconfirmed.boot.community.capabilities.communityRead && unconfirmed.app.textContent.includes("Guild Member role") && !byText(unconfirmed.app, "h2", "Discord member list") && !byText(unconfirmed.app, "h2", "Member profiles"));
  const denied = await openPage(DENIED);
  check(".154 denied identity receives no app boot while account controls remain separately reachable", denied.boot === null && denied.app === null && denied.html.includes('href="/auth/login"') && !denied.html.includes("/static/app.js"));
  const deniedControls = await policyHTML("/privacy/account", { who: DENIED, client: "account" });
  check("a denied existing session receives its genuine copy form and private inbox link without a guild access grant", deniedControls.response.status === 200 && scriptFreePolicy(deniedControls) && deniedControls.text.includes('action="/privacy/account/export"') && deniedControls.text.includes("including when the account is denied") && deniedControls.text.includes('href="/privacy/contact"'));
  const deniedCopy = await policyPost(deniedControls, "/privacy/account/export", { actions: "" }, { who: DENIED, client: "account" });
  check("the denied account's genuine purpose-bound form retrieves only its curated copy", deniedCopy.response.status === 200 && /application\/json/.test(deniedCopy.response.headers.get("Content-Type") || "") && deniedCopy.text.includes(DENIED));

  // .119: both actual account forms, genuine dataset-bound CSRF and one unchanged signed session.
  {
    const EVENT_OWNER = "300000000000000099", EXPORT = "/privacy/account/export", EVENT_FORM = { collection: "event_changes" };
    await siteUser(EVENT_OWNER);
    const expected = [], seedChanges = [], changeSQL = "INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?,?,?,?,?)", insertChange = (...values) => fixtureRun(changeSQL, ...values);
    for (let i = 0; i < 1001; i++) {
      const eventId = "T" + String(i).padStart(21, "0"), at = now + Math.floor(i / 700), action = i === 0 ? "created" : i === 1000 ? "cancelled" : "updated", changedFieldNames = action === "updated" ? ["title", "capacity"] : [];
      seedChanges.push([eventId, action, EVENT_OWNER, at, JSON.stringify(changedFieldNames)], ["X" + String(i).padStart(21, "0"), "updated", OTHER, at, '["details"]']);
      expected.push({ eventId, action, at: new Date(at * 1000).toISOString(), changedFieldNames });
    }
    await fixtureRows(changeSQL, seedChanges);
    const eventSession = await cookieFor(EVENT_OWNER), eventControls = await policyHTML("/privacy/account", { cookie: eventSession, client: "account" });
    const formCookieFor = page => [eventSession, page.cookie].filter(Boolean).join("; ");
    const actionFields = policyFields(eventControls, EXPORT), eventFields = policyFields(eventControls, EXPORT, EVENT_FORM);
    const copyAudits = () => Number(one("SELECT COUNT(*) AS n FROM audit WHERE actor=? AND subject=? AND action='site.copy_exported'", EVENT_OWNER, EVENT_OWNER).n);
    const items = page => Array.from(page.text.matchAll(/<li>([\s\S]*?)<\/li>/g), row => row[1]);
    const expectedItems = rows => rows.map(row => `${row.at} · ${row.eventId} · ${row.action} · ${row.changedFieldNames.join(", ") || "no changed field names"}`);
    check(".119 the real account page has separate action/event forms and genuinely distinct dataset-bound CSRF", eventControls.response.status === 200 && scriptFreePolicy(eventControls) && actionFields.collection === undefined && eventFields.collection === "event_changes" && actionFields.csrf !== eventFields.csrf && !Object.hasOwn(actionFields, "eventChanges") && !Object.hasOwn(eventFields, "actions"));
    const actualActionForm = Array.from(eventControls.text.matchAll(/<form method="post" action="\/privacy\/account\/export">([\s\S]*?)<\/form>/g)).find(form => /<input\b[^>]*\bname="actions"/.test(form[1]))[0];
    let duplicateRefused = false;
    try { policyFields({ ...eventControls, text: eventControls.text + actualActionForm }, EXPORT); } catch (error) { duplicateRefused = error instanceof Error && error.message === "one actual policy form required: " + EXPORT; }
    check(".119 the helper refuses two matching actual forms instead of choosing the first", duplicateRefused);
    const beforeRefusals = copyAudits();
    const wrongDatasetCsrf = await policyPost(eventControls, EXPORT, { csrf: actionFields.csrf, eventChanges: "", mode: "history" }, { form: EVENT_FORM, cookie: formCookieFor(eventControls) });
    const wrongDatasetField = await policyPost(eventControls, EXPORT, { eventChanges: "", actions: "", mode: "history" }, { form: EVENT_FORM, cookie: formCookieFor(eventControls) });
    check(".119 real event POST refuses action CSRF and even an empty mismatched action field without a copy audit", wrongDatasetCsrf.response.status === 403 && wrongDatasetField.response.status === 400 && wrongDatasetField.text.includes("invalid_form") && copyAudits() === beforeRefusals);
    const firstEvent = await policyPost(eventControls, EXPORT, { eventChanges: "", mode: "history" }, { form: EVENT_FORM, cookie: formCookieFor(eventControls) });
    const currentEventFields = policyFields(firstEvent, EXPORT, { collection: "event_changes", mode: "download" }), nextEventFields = policyFields(firstEvent, EXPORT, { collection: "event_changes", mode: "history" });
    check(".119 genuine event-history HTML shows exactly the first thousand actor-owned rows in tie/insertion order", firstEvent.response.status === 200 && scriptFreePolicy(firstEvent) && JSON.stringify(items(firstEvent)) === JSON.stringify(expectedItems(expected.slice(0, 1000))) && firstEvent.text.includes("1000 of 1001 included records reached; 1 remain") && !firstEvent.text.includes("X" + "0".repeat(21)));
    let unselectedModesRefused = false;
    try { policyFields(firstEvent, EXPORT, EVENT_FORM); } catch (error) { unselectedModesRefused = error instanceof Error && error.message === "one actual policy form required: " + EXPORT; }
    const visible = Array.from(firstEvent.text.matchAll(/<textarea readonly rows="2" spellcheck="false" autocomplete="off">([^<]+)<\/textarea>/g), field => field[1]);
    check(".119 Current and Next require distinct actual modes and retain their private readonly POST continuations", unselectedModesRefused && currentEventFields.mode === "download" && nextEventFields.mode === "history" && currentEventFields.eventChanges !== nextEventFields.eventChanges && JSON.stringify(visible) === JSON.stringify([currentEventFields.eventChanges, nextEventFields.eventChanges]) && !firstEvent.text.includes("?eventChanges="));
    await insertChange("Y".repeat(22), "updated", EVENT_OWNER, now - 9000, '["title"]');
    await insertChange("Z".repeat(22), "updated", EVENT_OWNER, now + 9000, '["details"]');
    (await fixtureRun("UPDATE site_users SET nick=? WHERE discord_id=?","Fresh event-copy nickname", EVENT_OWNER));
    const currentEventCopy = await policyPost(firstEvent, EXPORT, {}, { form: { collection: "event_changes", mode: "download" }, cookie: formCookieFor(firstEvent) }), currentBody = JSON.parse(currentEventCopy.text), currentPage = currentBody.eventChanges;
    check(".119 the actual Current form downloads the same event page with fresh account data and only the bounded own projection", currentEventCopy.response.status === 200 && /application\/json/.test(currentEventCopy.response.headers.get("Content-Type") || "") && currentBody.account.discordId === EVENT_OWNER && currentBody.account.nickname === "Fresh event-copy nickname" && currentBody.coverage.kind === "curated_partial" && currentBody.coverage.completeErasure === false && currentPage.currentCursor === currentEventFields.eventChanges && currentPage.nextCursor === nextEventFields.eventChanges && currentPage.capture.count === 1001 && currentPage.capture.delivered === 1000 && currentPage.capture.remaining === 1 && currentPage.capture.complete === false && JSON.stringify(currentPage.entries) === JSON.stringify(expected.slice(0, 1000)) && currentPage.entries.every(row => Object.keys(row).sort().join(",") === "action,at,changedFieldNames,eventId"));
    const nextEvent = await policyPost(firstEvent, EXPORT, {}, { form: { collection: "event_changes", mode: "history" }, cookie: formCookieFor(firstEvent) });
    const lastEventFields = policyFields(nextEvent, EXPORT, { collection: "event_changes", mode: "download" });
    check(".119 the actual Next form finishes only the retained own range and excludes later/backdated/foreign changes", nextEvent.response.status === 200 && scriptFreePolicy(nextEvent) && JSON.stringify(items(nextEvent)) === JSON.stringify(expectedItems(expected.slice(1000))) && nextEvent.text.includes("1001 of 1001 included records reached; 0 remain") && nextEvent.text.includes("The included retained event-change range has been traversed") && !nextEvent.text.includes('name="mode" value="history"') && !nextEvent.text.includes("Y".repeat(22)) && !nextEvent.text.includes("Z".repeat(22)) && !nextEvent.text.includes("X" + "0".repeat(21)));
    const finalEventCopy = await policyPost(nextEvent, EXPORT, {}, { form: { collection: "event_changes", mode: "download" }, cookie: formCookieFor(nextEvent) }), finalPage = JSON.parse(finalEventCopy.text).eventChanges;
    check(".119 the final Current form confirms one final projected row and captured-range completion within four genuine copy reads", finalEventCopy.response.status === 200 && finalPage.currentCursor === lastEventFields.eventChanges && finalPage.nextCursor === null && finalPage.capture.count === 1001 && finalPage.capture.delivered === 1001 && finalPage.capture.remaining === 0 && finalPage.capture.complete === true && finalPage.capture.at === currentPage.capture.at && JSON.stringify(finalPage.entries) === JSON.stringify(expected.slice(1000)) && copyAudits() === beforeRefusals + 4);
    const crossedEventCursor = await policyPost(eventControls, EXPORT, { actions: currentEventFields.eventChanges }, { cookie: formCookieFor(eventControls) });
    check(".119 an actual action form cannot authenticate the event cursor or create a fifth successful copy audit", crossedEventCursor.response.status === 400 && JSON.parse(crossedEventCursor.text).error === "invalid_cursor" && copyAudits() === beforeRefusals + 4);
  }

  // .120: the third actual form, current/next POST and the same signed site's identity; no quota reset.
  {
    const OWNER="300000000000000096", EXPORT="/privacy/account/export", FORM={collection:"contribution_decisions"};
    await siteUser(OWNER);
    const expected=[],seedDecisions=[],decisionSQL="INSERT INTO community_contribution_decisions(guild_scope,discord_id,obligation_id,action,actor,member_revision,nonce,at,retain_until) VALUES(?,?,?,?,?,?,?,?,?)",insert=(...values)=>fixtureRun(decisionSQL,...values),deadline=now+86400;
    for(let i=0;i<1001;i++){
      const at=now+Math.floor(i/700),action=i%2?"state_disputed":"contact_acknowledged",kind=i%3,subject=kind===2?OTHER:OWNER,actor=kind===0?"member:"+OWNER:kind===1?"user:"+OWNER:"staff:"+OWNER,relation=kind<2?"both":"actor";
      seedDecisions.push(["Olympus-I",subject,77,action,actor,9,"hidden-nonce",at,deadline],["foreign",OTHER,78,"state_open","member:"+OTHER,9,"foreign",at,deadline]);expected.push({action,at:new Date(at*1000).toISOString(),guildScope:"Olympus-I",retainUntil:new Date(deadline*1000).toISOString(),relation});
    }
    seedDecisions.push(["unknown-alias",OTHER,79,"state_open","user:"+OWNER+"0",9,"hidden-alias",now,deadline],["expired",OWNER,79,"state_open","member:"+OWNER,9,"expired",now,now-1]);
    await fixtureRows(decisionSQL, seedDecisions);
    const session=await cookieFor(OWNER),controls=await policyHTML("/privacy/account",{cookie:session,client:"account"}),join=page=>[session,page.cookie].filter(Boolean).join("; ");
    const action=policyFields(controls,EXPORT),event=policyFields(controls,EXPORT,{collection:"event_changes"}),decision=policyFields(controls,EXPORT,FORM),copies=()=>db.prepare("SELECT actor,subject,details FROM audit WHERE actor=? AND action='site.copy_exported' ORDER BY id").all(OWNER);
    check(".120 real three-form page separates datasets, body controls and genuine CSRF",controls.response.status===200 && scriptFreePolicy(controls) && decision.collection==="contribution_decisions" && new Set([action.csrf,event.csrf,decision.csrf]).size===3 && !Object.hasOwn(decision,"actions") && !Object.hasOwn(decision,"eventChanges"));
    const before=copies().length,wrong=await policyPost(controls,EXPORT,{csrf:action.csrf,contributionDecisions:"",mode:"history"},{form:FORM,cookie:join(controls)}),paired=await policyPost(controls,EXPORT,{contributionDecisions:"",eventChanges:"",mode:"history"},{form:FORM,cookie:join(controls)});
    check(".120 real third form cannot borrow action CSRF or pair another dataset's empty field",wrong.response.status===403 && paired.response.status===400 && paired.text.includes("invalid_form") && copies().length===before);
    const first=await policyPost(controls,EXPORT,{contributionDecisions:"",mode:"history"},{form:FORM,cookie:join(controls)}),current=policyFields(first,EXPORT,{...FORM,mode:"download"}),next=policyFields(first,EXPORT,{...FORM,mode:"history"});
    const items=page=>Array.from(page.text.matchAll(/<li>([\s\S]*?)<\/li>/g),row=>row[1]),project=rs=>rs.map(row=>`${row.at} · ${row.action} · ${row.relation}`);
    const visible=Array.from(first.text.matchAll(/<textarea readonly rows="2" spellcheck="false" autocomplete="off">([^<]+)<\/textarea>/g),row=>row[1]);
    check(".120 real contribution view is ordered/minimal and has readonly Current/Next body-only controls",first.response.status===200 && scriptFreePolicy(first) && JSON.stringify(items(first))===JSON.stringify(project(expected.slice(0,1000))) && JSON.stringify(visible)===JSON.stringify([current.contributionDecisions,next.contributionDecisions]) && first.text.includes("1000 of 1001 included records reached; 1 remain") && !first.text.includes("hidden-nonce") && !first.text.includes("Olympus-I") && ![OTHER,"hidden-alias","unknown-alias"].some(token=>first.text.includes(token)) && !first.text.includes("?contributionDecisions="));
    await insert("later",OWNER,99,"state_open","member:"+OWNER,9,"later",now-9000,deadline);await insert("later",OWNER,99,"state_open","member:"+OWNER,9,"later",now+9000,deadline);(await fixtureRun("UPDATE site_users SET nick=? WHERE discord_id=?","Fresh decision-copy nickname",OWNER));
    const copy=await policyPost(first,EXPORT,{}, {form:{...FORM,mode:"download"},cookie:join(first)}),body=JSON.parse(copy.text),page=body.contributionDecisions;
    check(".120 actual Current JSON keeps captured decisions and freshly reads other sections",copy.response.status===200 && body.account.discordId===OWNER && body.account.nickname==="Fresh decision-copy nickname" && body.actions.capture.kind==="retained_action_range" && body.eventChanges.capture.kind==="retained_event_change_range" && page.currentCursor===current.contributionDecisions && page.nextCursor===next.contributionDecisions && page.capture.count===1001 && JSON.stringify(page.entries)===JSON.stringify(expected.slice(0,1000)) && page.entries.every(row=>Object.keys(row).sort().join(",")==="action,at,guildScope,relation,retainUntil"&&row.guildScope==="Olympus-I"&&row.retainUntil===new Date(deadline*1000).toISOString()) && ![OTHER,"hidden-nonce","hidden-alias","unknown-alias"].some(token=>JSON.stringify(page.entries).includes(token)));
    const last=await policyPost(first,EXPORT,{}, {form:{...FORM,mode:"history"},cookie:join(first)}),lastFields=policyFields(last,EXPORT,{...FORM,mode:"download"}),lastCopy=await policyPost(last,EXPORT,{}, {form:{...FORM,mode:"download"},cookie:join(last)}),lastBody=JSON.parse(lastCopy.text),final=lastBody.contributionDecisions;
    check(".120 genuine Next/final Current completes only captured own decisions with four details-null self audits",last.response.status===200 && scriptFreePolicy(last) && JSON.stringify(items(last))===JSON.stringify(project(expected.slice(1000))) && lastCopy.response.status===200 && final.currentCursor===lastFields.contributionDecisions && final.nextCursor===null && final.capture.count===1001 && final.capture.delivered===1001 && final.capture.complete===true && final.capture.at===page.capture.at && JSON.stringify(final.entries)===JSON.stringify(expected.slice(1000)) && final.entries.every(row=>Object.keys(row).sort().join(",")==="action,at,guildScope,relation,retainUntil"&&row.guildScope==="Olympus-I"&&row.retainUntil===new Date(deadline*1000).toISOString()) && ![OTHER,"hidden-nonce","hidden-alias","unknown-alias"].some(token=>JSON.stringify(final.entries).includes(token)) && copies().length===before+4 && copies().every(row=>row.actor===OWNER && row.subject===OWNER && row.details===null));
    const crossed=await policyPost(controls,EXPORT,{actions:current.contributionDecisions},{cookie:join(controls)});
    check(".120 actual action form refuses contribution token before a fifth copy audit",crossed.response.status===400 && JSON.parse(crossed.text).error==="invalid_cursor" && copies().length===before+4);
  }

  const deniedCommunity = await indexMod.default.fetch(new Request("https://guild.example/api/community/directory", { headers: { Cookie: denied.cookie } }), env(), ctx);
  check("  but the real community API stays denied without guild payload", deniedCommunity.status === 403 && (await deniedCommunity.json()).error === "denied");
  const nothing = await openPage(MEMBER, { COMMUNITY_FEATURES: "" });
  check("with every legacy Community flag off: one eligible Army hub, no private Community or private-request link", !!nothing.app.querySelector('nav.nav a[href="#/community"]') && !nothing.app.querySelector('nav.nav a[href="#/community/directory"]') && !nothing.app.querySelector('.footer-links a[href="/privacy/contact"]'));
  await nothing.go("#/community/directory");
  await settle();
  check("  and the disabled legacy Community page still says it is not switched on", nothing.app.textContent.includes("not switched on yet"));
  check("the page script writes no markup: every text goes through textContent (no innerHTML, outerHTML or insertAdjacentHTML assignment anywhere)", !/\.innerHTML\s*[=+]|\.outerHTML\s*=|insertAdjacentHTML/.test(APP_JS));


  console.log("\n== .126: actual event forms at clock changes and real Worker recovery ==");
  {
    const savedTZ = process.env.TZ, CLOCK_ORG = "126000000000000001";
    await siteUser(CLOCK_ORG); await character(CLOCK_ORG, "Clock Organizer", "Player-clock-126");
    const eventConfig = { COMMUNITY_ORGANIZERS: CLOCK_ORG, COMMUNITY_FEATURES: "directory,events" };
    const fixedClock = Date.parse("2026-10-01T12:00:00Z");
    const earlier = Date.parse("2026-11-01T05:30:00Z") / 1000, later = Date.parse("2026-11-01T06:30:00Z") / 1000;
    const iso = s => new Date(s * 1000).toISOString();
    const future = days => Math.ceil((now + days * DAY) / 60) * 60;
    const change = (control, value, input = false) => {
      control.value = value;
      if (input) control.dispatchEvent(new Event("input", { bubbles: true }));
      control.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const controls = form => ({ start: form.querySelector('input[type="datetime-local"]'), mode: form.querySelectorAll("select")[0], occurrence: form.querySelector('select[data-event-occurrence="true"]') });
    const newForm = async title => {
      const page = await openPage(CLOCK_ORG, eventConfig, { clockNow: fixedClock });
      await page.go("#/community/calendar/new");
      await waitFor(() => !!byText(page.app, "button", "Schedule"), ".126 new-event form");
      const form = byText(page.app, "button", "Schedule").closest("form");
      form.querySelector('input[type="text"]').value = title;
      return { page, form, ...controls(form) };
    };
    const captureBefore = fixture => {
      const sent = [];
      fixture.page.before((pathname, init) => {
        if (pathname !== "/api/community/events" && pathname !== "/api/community/events/update") return false;
        sent.push({ pathname, raw: init.body, body: JSON.parse(init.body) });
        return true; // fixed DST dates exercise the proposed real-form POST, not current366-day backend admission
      });
      return sent;
    };
    const submit = f => byText(f.form, "button", "Schedule").click();
    const setUTC = (f, s) => { change(f.mode, "utc"); change(f.start, iso(s).slice(0, 16), true); };
    const unlocked = f => !f.start.disabled && !f.mode.disabled && !f.occurrence.disabled && !byText(f.form, "button", "Schedule").disabled;
    try {
      process.env.TZ = "America/New_York";
      check(".126 fixture uses the actual New York Date/Intl zone", Intl.DateTimeFormat().resolvedOptions().timeZone === "America/New_York");
      const invalid = await newForm("126 invalid Gregorian date"), invalidSent = captureBefore(invalid);
      change(invalid.start, "2027-02-29T12:00", true); submit(invalid); await settle();
      check(".126 the permissive DOM fixture's invalid leap date is refused before any POST", invalidSent.length === 0 && invalid.form.textContent.includes("Enter a valid date and time") && !invalid.start.disabled);
      const gap = await newForm("126 spring gap"), gapSent = captureBefore(gap);
      change(gap.start, "2026-03-08T02:30", true); submit(gap); await settle();
      check(".126 a spring gap explains the nonexistent time and sends no request", gapSent.length === 0 && gap.form.textContent.includes("does not exist") && !gap.start.disabled);
      change(gap.mode, "utc"); change(gap.start, "2026-03-08T07:30", true); submit(gap);
      await waitFor(() => gapSent.length === 1, ".126 gap UTC proposal");
      check(".126 UTC gives an exact fallback after a rejected local gap", gapSent.length === 1 && gapSent[0].body.startsAt === "2026-03-08T07:30:00.000Z");

      const first = await newForm("126 earlier hour"), firstSent = captureBefore(first);
      change(first.start, "2026-11-01T01:30", true); submit(first); await settle();
      check(".126 a repeated hour offers both UTC instants and requires a choice", firstSent.length === 0 && first.occurrence.querySelectorAll("option").filter(o => o.value !== "").map(o => Number(o.value)).join() === [earlier, later].join() && first.form.textContent.includes("Choose which occurrence"));
      change(first.occurrence, String(earlier)); submit(first);
      await waitFor(() => firstSent.length === 1, ".126 earlier proposal");
      check(".126 earlier repeated-hour choice reaches the actual proposed POST", firstSent.length === 1 && firstSent[0].body.startsAt === "2026-11-01T05:30:00.000Z");
      const second = await newForm("126 later hour"), secondSent = captureBefore(second);
      change(second.start, "2026-11-01T01:30", true); change(second.occurrence, String(later)); submit(second);
      await waitFor(() => secondSent.length === 1, ".126 later proposal");
      check(".126 later repeated-hour choice reaches a distinct proposed POST", secondSent.length === 1 && secondSent[0].body.startsAt === "2026-11-01T06:30:00.000Z");

      const switched = await newForm("126 mode roundtrip"), switchedSent = captureBefore(switched);
      change(switched.start, "2026-11-01T01:30", true); change(switched.occurrence, String(earlier));
      change(switched.mode, "utc");
      check(".126 local-to-UTC displays the chosen instant", switched.start.value === "2026-11-01T05:30");
      change(switched.mode, "local"); submit(switched);
      await waitFor(() => switchedSent.length === 1, ".126 fold mode roundtrip");
      check(".126 switching back to local retains the known fold occurrence", switchedSent.length === 1 && switchedSent[0].body.startsAt === "2026-11-01T05:30:00.000Z");

      const changed = await newForm("126 invalidated choice"), changedSent = captureBefore(changed);
      change(changed.start, "2026-11-01T01:30", true); change(changed.occurrence, String(earlier));
      change(changed.start, "2026-11-01T01:45", true); submit(changed); await settle();
      check(".126 wall-time input invalidates the earlier occurrence choice", changedSent.length === 0 && changed.occurrence.value === "" && changed.form.textContent.includes("Choose which occurrence"));
      change(changed.occurrence, String(earlier + 15 * 60));
      process.env.TZ = "America/Chicago"; submit(changed); await settle();
      check(".126 browser-zone change refuses local reinterpretation", changedSent.length === 0 && changed.form.textContent.includes("time zone changed"));
      process.env.TZ = "America/New_York";

      const originalSecond = future(4) + 37;
      const seed = await apiAs(CLOCK_ORG, "POST", "/api/community/events", { opId: token22(), title: "126 seconds original", startsAt: iso(originalSecond), durationMin: 90 }, eventConfig);
      check(".126 real Worker fixture stores a future UTC start with nonzero seconds", seed.status === 200 && one("SELECT starts_at FROM community_events WHERE id=?", seed.body.event && seed.body.event.id)?.starts_at === originalSecond);
      const clockEvent = seed.body.event;
      const edit = await openPage(CLOCK_ORG, eventConfig);
      await edit.go(`#/community/calendar/${clockEvent.id}/edit`);
      await waitFor(() => !!byText(edit.app, "button", "Save changes"), ".126 real seconds edit");
      let editForm = byText(edit.app, "button", "Save changes").closest("form"), editTimes = controls(editForm), editPosts = [];
      edit.before((pathname, init) => { if (pathname === "/api/community/events/update") editPosts.push(JSON.parse(init.body)); return false; });
      change(editTimes.mode, "utc"); change(editTimes.mode, "local");
      editForm.querySelector('input[type="text"]').value = "126 seconds title only";
      byText(editForm, "button", "Save changes").click();
      await waitFor(() => one("SELECT title FROM community_events WHERE id=?", clockEvent.id)?.title === "126 seconds title only", ".126 Worker title-only edit");
      check(".126 an unchanged time through both modes omits startsAt and preserves exact stored seconds/end", editPosts.length === 1 && !Object.hasOwn(editPosts[0], "startsAt") && one("SELECT starts_at,ends_at FROM community_events WHERE id=?", clockEvent.id).starts_at === originalSecond && one("SELECT ends_at FROM community_events WHERE id=?", clockEvent.id).ends_at === originalSecond + 90 * 60);
      await waitFor(() => !!byText(edit.app, "button", "Save changes") && byText(edit.app, "button", "Save changes").closest("form") !== editForm, ".126 saved edit redraw");
      editForm = byText(edit.app, "button", "Save changes").closest("form"); editTimes = controls(editForm);
      const beforeNoop = editPosts.length;
      byText(editForm, "button", "Save changes").click(); await settle(); await settle();
      check(".126 no-op edit sends no update and leaves Save/time/selects usable", editPosts.length === beforeNoop && !byText(editForm, "button", "Save changes").disabled && !editTimes.start.disabled && !editTimes.mode.disabled && !editTimes.occurrence.disabled);
      editForm.querySelector('input[type="text"]').value = "126 after no-op";
      byText(editForm, "button", "Save changes").click();
      await waitFor(() => one("SELECT title FROM community_events WHERE id=?", clockEvent.id)?.title === "126 after no-op", ".126 after-noop edit");
      check(".126 the same no-op form can perform a later genuine Worker edit", one("SELECT title,starts_at FROM community_events WHERE id=?", clockEvent.id).title === "126 after no-op" && one("SELECT starts_at FROM community_events WHERE id=?", clockEvent.id).starts_at === originalSecond);

      // A genuine DTO supplies shape/custody; the fixed start/clock are only before-send form fixtures.
      const foldEdit = async () => {
        const page = await openPage(CLOCK_ORG, eventConfig, { clockNow: fixedClock });
        page.answer((pathname, init) => pathname === `/api/community/event?id=${clockEvent.id}` && (init.method || "GET") === "GET" ? { event: { ...clockEvent, title: "126 fold original", startsAt: "2026-11-01T06:30:37.000Z", canManage: true } } : undefined);
        await page.go(`#/community/calendar/${clockEvent.id}/edit`);
        await waitFor(() => !!byText(page.app, "button", "Save changes"), ".126 fixed later-fold edit");
        const form = byText(page.app, "button", "Save changes").closest("form");
        return { page, form, ...controls(form) };
      };
      const kept = await foldEdit(), keptSent = captureBefore(kept);
      kept.form.querySelector('input[type="text"]').value = "126 folded title only";
      byText(kept.form, "button", "Save changes").click();
      await waitFor(() => keptSent.length === 1, ".126 unchanged fold proposal");
      check(".126 unchanged later-fold edit omits startsAt, preserving original UTC/nonzero seconds", keptSent.length === 1 && !Object.hasOwn(keptSent[0].body, "startsAt") && kept.occurrence.value === String(later));
      const moved = await foldEdit(), movedSent = captureBefore(moved);
      change(moved.occurrence, String(earlier)); change(moved.mode, "utc"); change(moved.mode, "local");
      moved.form.querySelector('input[type="text"]').value = "126 folded earlier chosen";
      byText(moved.form, "button", "Save changes").click();
      await waitFor(() => movedSent.length === 1, ".126 changed fold mode proposal");
      check(".126 chosen earlier edit survives mode switching instead of reverting to original later", movedSent.length === 1 && movedSent[0].body.startsAt === "2026-11-01T05:30:00.000Z");

      const pending = await newForm("126 frozen retry"), pendingSent = captureBefore(pending);
      setUTC(pending, future(5)); submit(pending);
      await waitFor(() => !!byText(pending.page.app, "button", "Retry the same"), ".126 frozen create");
      check(".126 uncertain create freezes start and both time selects", pending.start.disabled && pending.mode.disabled && pending.occurrence.disabled);
      process.env.TZ = "America/Chicago";
      byText(pending.page.app, "button", "Retry the same").click();
      await waitFor(() => pendingSent.length === 2, ".126 exact frozen retry");
      check(".126 retry preserves byte-identical operation/start across browser-zone change", pendingSent.length === 2 && pendingSent[0].raw === pendingSent[1].raw);
      process.env.TZ = "America/New_York";

      const recovered = await newForm("126 known retry refusal"), recoverySent = [];
      let dropBefore = true;
      recovered.page.before((pathname, init) => { if (pathname !== "/api/community/events") return false; recoverySent.push(JSON.parse(init.body)); return dropBefore; });
      setUTC(recovered, future(6)); submit(recovered);
      await waitFor(() => !!byText(recovered.page.app, "button", "Retry the same"), ".126 lost create before refusal");
      dropBefore = false; eventConfig.COMMUNITY_ORGANIZERS = "";
      byText(recovered.page.app, "button", "Retry the same").click();
      await waitFor(() => !byText(recovered.page.app, "button", "Retry the same") && !recovered.start.disabled, ".126 known Worker refusal unlock");
      check(".126 known retry refusal unlocks all time controls and Schedule, writes nothing", unlocked(recovered) && !one("SELECT 1 FROM community_events WHERE id=?", recoverySent[0].opId));
      eventConfig.COMMUNITY_ORGANIZERS = CLOCK_ORG;
      const recoveredStart = future(6) + 3600;
      change(recovered.start, iso(recoveredStart).slice(0, 16), true); submit(recovered);
      await waitFor(() => !!one("SELECT 1 FROM community_events WHERE id=?", recoverySent[0].opId), ".126 recovered create");
      check(".126 after known refusal edited time reaches a genuine Worker create", one("SELECT starts_at FROM community_events WHERE id=?", recoverySent[0].opId)?.starts_at === recoveredStart && recoverySent.at(-1).startsAt === iso(recoveredStart));

      const absent = await newForm("126 confirmed absent"), absentSent = [];
      let failAbsent = true;
      absent.page.before((pathname, init) => { if (pathname !== "/api/community/events") return false; absentSent.push(JSON.parse(init.body)); return failAbsent; });
      setUTC(absent, future(7)); submit(absent);
      await waitFor(() => !!byText(absent.page.app, "button", "Check whether it was stored"), ".126 lost create absence check");
      byText(absent.page.app, "button", "Check whether it was stored").click();
      await waitFor(() => !absent.start.disabled, ".126 real Worker404 recovery");
      check(".126 genuine event-not-found releases every time control", unlocked(absent));
      failAbsent = false;
      const afterAbsence = future(7) + 3600;
      change(absent.start, iso(afterAbsence).slice(0, 16), true); submit(absent);
      await waitFor(() => !!one("SELECT 1 FROM community_events WHERE id=?", absentSent[0].opId), ".126 after-absence create");
      check(".126 after confirmed absence helper recomputes edited UTC for the Worker", one("SELECT starts_at FROM community_events WHERE id=?", absentSent[0].opId)?.starts_at === afterAbsence);

      const refused = await newForm("126 known initial refusal");
      setUTC(refused, future(8)); refused.form.querySelectorAll('input[type="number"]')[0].value = "14"; submit(refused);
      await waitFor(() => !byText(refused.form, "button", "Schedule").disabled && refused.form.textContent.includes("15"), ".126 invalid-duration refusal");
      check(".126 initial known validation refusal unlocks all time controls", unlocked(refused) && !one("SELECT 1 FROM community_events WHERE title='126 known initial refusal'"));
    } finally {
      if (savedTZ === undefined) delete process.env.TZ; else process.env.TZ = savedTZ;
    }
  }

  // .154: admitted member app -> actual Worker -> current R7 reader and historical R6 downloads.
  {
    const p = await openPage(MEMBER), requests = [];
    p.before((pathname, init) => { requests.push({ pathname, method: init.method || "GET", credentials: init.credentials }); return false; });
    await p.go("#/governance");
    await waitFor(() => !!p.app.querySelector('[data-chapter="reading-and-adopting-this-book"]'), ".154 current member book");
    const chapters = p.app.querySelectorAll("details.governance-chapter");
    check(".222 governance is current: no dated trading editorial aside or archive promotion", !p.app.querySelector("#trading-portfolio208") && !p.app.querySelector(".governance-archive") && !p.app.textContent.includes("Owner direction recorded 28 October 2026"));
    const treasuryQuicklink209 = p.app.querySelector('.governance-quicklinks a[href="#/treasury-plan"]');
    // .218 (owner, 31 Oct 2026): officers and above only. This page is an ordinary MEMBER, so the quick link is absent;
    // This checks ordinary-member omission. The server gate is covered separately; this check does not claim a rendered admitted-officer label.
    check(".218 an ordinary member's governance quick links omit the officer-only Treasury plan", treasuryQuicklink209 === null && APP_JS.includes('treasuryPlanAllowed218() ? h("a", { class: "btn", href: "#/treasury-plan", text: "Treasury programme & 90-day plan" }) : null,'));
    const quicklinkRules209 = [...APP_CSS.matchAll(/\.governance-quicklinks\s+\.btn\s*\{([^}]+)\}/g)];
    const quicklinkDeclarations209 = new Map((quicklinkRules209[0]?.[1] || "").split(";").map(declaration => declaration.trim()).filter(Boolean).map(declaration => declaration.split(/:\s*/, 2)));
    check(".209 governance quick-link buttons shrink and wrap complete labels within the reading column", quicklinkRules209.length === 1 && quicklinkDeclarations209.size === 4 && quicklinkDeclarations209.get("max-width") === "100%" && quicklinkDeclarations209.get("min-width") === "0" && quicklinkDeclarations209.get("white-space") === "normal" && quicklinkDeclarations209.get("overflow-wrap") === "anywhere");
    check(".209 the trading-link fix remains scoped and preserves the ordinary button layout", /\.btn\s*\{[^}]*white-space:\s*nowrap\s*;/.test(APP_CSS) && /\*\s*\{\s*box-sizing:\s*border-box\s*;\s*\}/.test(APP_CSS));
    check(".198 member can read all20 R7 chapters including five statutory/RP Titles and Royal Codex with original adoption and no issued appointments", chapters.length === 20 && chapters.some(c => c.querySelector("summary").textContent.includes("Royal Codex")) && ["title-i-the-sovereign-royal-decrees", "title-ii-the-high-council-co-guild-master-privy-court", "title-iii-the-imperial-treasury-guild-bank-tithe-ledger", "title-iv-the-grand-alliance-concordat", "title-v-the-guild-workshop-artisans-charter-and-the-heralds-accord"].every(id => chapters.some(c => c.getAttribute("data-chapter") === id && c.textContent.includes("Section ")) && p.app.querySelector(`a[href="#/governance/${id}"]`)) && p.app.textContent.includes("Edition R7 • adopted 13 October 2026, with later owner decisions") && p.app.textContent.includes("Adoption issues no individual appointment or named signature") && p.app.textContent.includes("changes no native rank, bank limit or platform permission"), p.app.textContent.slice(0, 1600));
    check(".154 reading, adoption, appointment and operational entry links point at real chapters", ["reading-and-adopting-this-book", "adoption-and-office-registers", "3-letters-patent-and-warrants", "operational-charter-the-work-of-olympus"].every((id) => chapters.some((c) => c.getAttribute("data-chapter") === id) && p.app.querySelector(`a[href="#/governance/${id}"]`)));
    check(".222 current R7 source remains available while the historical download panel is retired", (()=>{const link=byText(p.app,'a','Download current R7 source');return link?.getAttribute('href')==='/static/governance/reconciled-book.md'&&link.getAttribute('download')==='Olympus Governance R7.md'&&!p.app.querySelector('.governance-archive')&&!p.app.querySelector('a[href="/static/governance/olympus-governance-r6.pdf"]');})());
    for (const [assetPath, contentType] of [["/static/governance/olympus-governance-r6.pdf", "application/pdf"], ["/static/governance/olympus-governance-r6.zip", "application/zip"], ...["olympus-guide-r6", "olympus-adoption-checklist-r6", "olympus-templates-r6", "olympus-release-preparation"].map((name) => ["/static/governance/" + name + ".pdf", "application/pdf"])]) {
      const unsigned = await indexMod.default.fetch(new Request("https://guild.example" + assetPath), env({ ASSETS: governanceAssets }), ctx);
      check("unsigned Worker denies private historical download: " + assetPath, unsigned.status === 401 && /no-store/.test(unsigned.headers.get("Cache-Control") || "") && (await unsigned.json()).error === "discord_sign_in_required");
      const assetResponse = await indexMod.default.fetch(new Request("https://guild.example" + assetPath, { headers: { Cookie: p.cookie } }), env({ ASSETS: governanceAssets }), ctx);
      check("member Worker serves exact historical bytes privately: " + assetPath, assetResponse.status === 200 && assetResponse.headers.get("Content-Type") === contentType && assetResponse.headers.get("Cache-Control") === "private, no-store, no-transform" && assetResponse.headers.get("Vary") === "Cookie" && Buffer.from(await assetResponse.arrayBuffer()).equals(fs.readFileSync(path.join(root, "public", assetPath))));
    }
    check(".128 complete book includes statute, bylaws, all20 ordinances, letters and all3 safe tables", p.app.textContent.includes("Article S12a") && p.app.textContent.includes("ORD 20 Pilot and expansion") && p.app.textContent.includes("Independent auditor warrant") && p.app.querySelectorAll("table.governance-table").length === 3);
    check(".128 OVERVIEW is a genuine chart link rather than an exposed placeholder", !p.app.textContent.includes("[[OVERVIEW]]") && !!p.app.querySelector('a[href="#/organization"]'));
    byText(p.app, "button", "Expand all chapters").click();
    check(".128 Expand all chapters opens every native details container", chapters.every((c) => c.open && c.querySelector("summary")));
    byText(p.app, "button", "Collapse all chapters").click();
    check(".128 Collapse all chapters closes every native details container", chapters.every((c) => !c.open));
    const search = p.app.querySelector("#governance-search"); search.value = "Independent auditor warrant"; search.dispatchEvent(new Event("input"));
    check(".128 whole-book search reveals the matching complete appointment chapter", chapters.filter((c) => !c.hidden).length === 1 && chapters.find((c) => !c.hidden).getAttribute("data-chapter") === "3-letters-patent-and-warrants" && chapters.find((c) => !c.hidden).open);
    byText(p.app, "button", "Clear search").click();
    check(".128 clearing search restores all full chapters", chapters.every((c) => !c.hidden));
    for (const [id, query] of [
      ["title-i-the-sovereign-royal-decrees", "Verification checks the exact bytes"],
      ["title-ii-the-high-council-co-guild-master-privy-court", "balance of probabilities"],
      ["title-iii-the-imperial-treasury-guild-bank-tithe-ledger", "Benefactor of Olympus — 500 gold"],
      ["title-iv-the-grand-alliance-concordat", "The October Beta census of 1,000/1,000 and 247 queued"],
      ["title-v-the-guild-workshop-artisans-charter-and-the-heralds-accord", "A received invitation, accepted group and completed arrival"]
    ]) {
      search.value = query; search.dispatchEvent(new Event("input"));
      const matches = chapters.filter(c => !c.hidden);
      check(".198 rendered new-Title search preserves the complete matching source chapter: " + id, matches.length === 1 && matches[0].getAttribute("data-chapter") === id && matches[0].open && matches[0].textContent.includes(query) && p.app.querySelectorAll("mark.governance-search-match").map(mark => mark.textContent).join("") === query);
    }
    byText(p.app, "button", "Clear search").click();
    check(".198 clearing five new statutory searches restores all20 full chapters", chapters.length === 20 && chapters.every(c => !c.hidden));
    await p.go("#/governance/adoption-and-office-registers");
    await waitFor(() => !!p.app.querySelector('[data-chapter="adoption-and-office-registers"]'), ".128 adoption deep link");
    check(".128 deep navigation selects and opens adoption with real previous/next links", p.app.querySelector('[data-chapter="adoption-and-office-registers"]').open && !!p.app.querySelector('a[href="#/governance/daily-news-template"]') && !!p.app.querySelector('a[href="#/governance/source-and-decision-register"]'));
    // Retired: the R6 recursive details graph and its old data-organization-branch selectors no longer exist.
    // Do not import a substitute module in this miniDOM. Actual SVG layout and current-model search,
    // pan/zoom, list view, keyboard and pointer interaction require Root's separate real-browser check.
    check(".218 an ordinary member no longer discovers the officer-only treasury plan, and the Royal Writs switch stays off", !p.app.querySelector('a[href="#/treasury-plan"]') && !p.app.querySelector('[data-royal-writ-page="governance"]'));
    check(".207 treasury planning route retains the current-session/view fence and no bank writer", APP_JS.includes('ROUTES["treasury-plan"] = async (main, parts) => {') && APP_JS.includes('await import("/static/treasury-plan207.js")') && APP_JS.includes('currentRoute() === route && S.signedIn && !S.denied') && APP_JS.includes('if (!current()) return;\n      const dispose = renderTreasuryPlan207(main, { h, add, clear, posIcon, parts, scrollToSection, isCurrent: current,\n        officeLabel: key => offices199().find(office => office.key === key)?.label });') && !/PUBLIC_ROUTES = new Set\([^\n]*treasury-plan/.test(APP_JS));
    const organizationSource = fs.readFileSync(path.join(root, "public/static/organization-view.js"), "utf8");
    const modelResponse = await indexMod.default.fetch(new Request("https://guild.example/static/governance/organization.json", { headers: { Cookie: p.cookie } }), env({ ASSETS: governanceAssets }), ctx);
    const model = await modelResponse.json(), nodes = new Map(model.nodes.map((node) => [node.id, node]));
    check(".154 source wires the actual SVG organization module after the genuine model", (() => {
      const start = '  ROUTES.organization = async (main, parts) => {', end = '\n  // ---------------------------------------------------------------- home';
      if (APP_JS.split(start).length !== 2) return false;
      const first = APP_JS.indexOf(start), last = APP_JS.indexOf(end, first);
      if (last <= first) return false;
      // CL2-042/CL2-043 (our 4c7b542): the route reads the model together with its stylesheet, so the first paint has the wide shell.
      const route = APP_JS.slice(first, last), model = 'const [data] = await Promise.all([governanceModel(), styled]);\n    if (!current()) return;';
      const modules = 'const [{ renderOrganization }, { renderAllianceOverview205 }] = await Promise.all([\n      import("/static/organization-view.js"),\n      import("/static/organization-overview205.js")\n    ]);';
      return route.split(model).length === 2 && route.split(modules).length === 2 && route.indexOf(model) < route.indexOf(modules)
        && route.split('import("/static/organization-view.js")').length === 2 && route.split('import("/static/organization-overview205.js")').length === 2
        && route.includes('const current = () => app.contains(main) && main.dataset.viewRequest === view && S.user === user && S.settings === settings && COM() === context && currentRoute() === route;')
        && route.split('if (!current()) return;').length === 3 && route.includes(modules + '\n    if (!current()) return;\n    const currentData201 = {...data, terms:data.terms.map(term => {')
        && route.includes('renderOrganization(main, currentData201, { h, add, clear, posIcon, parts, scrollToSection,')
        && route.includes('applicationEligible:row.applicationEligible,reservedSeat201:row.reservedSeat201,acquisition:row.acquisition') && route.includes('officeAvailability: Object.fromEntries')
        && organizationSource.includes("export function renderOrganization(main, data, ui)") && organizationSource.includes("document.createElementNS(NS, tag)") && organizationSource.includes('const NS = "http://www.w3.org/2000/svg"');
    })());
    check(".205 the same guarded organization route supplies the wide overview and full detailed guides", (() => {
      const start = '  ROUTES.organization = async (main, parts) => {', end = '\n  // ---------------------------------------------------------------- home';
      if (APP_JS.split(start).length !== 2) return false;
      const first = APP_JS.indexOf(start), last = APP_JS.indexOf(end, first);
      if (last <= first) return false;
      // CL2-042/CL2-043 (our 4c7b542): the route reads the model together with its stylesheet, so the first paint has the wide shell.
      const route = APP_JS.slice(first, last), model = 'const [data] = await Promise.all([governanceModel(), styled]);\n    if (!current()) return;';
      const modules = 'const [{ renderOrganization }, { renderAllianceOverview205 }] = await Promise.all([\n      import("/static/organization-view.js"),\n      import("/static/organization-overview205.js")\n    ]);';
      return route.split(model).length === 2 && route.split(modules).length === 2 && route.indexOf(model) < route.indexOf(modules)
        && route.split('import("/static/organization-view.js")').length === 2 && route.split('import("/static/organization-overview205.js")').length === 2
        && route.includes('const current = () => app.contains(main) && main.dataset.viewRequest === view && S.user === user && S.settings === settings && COM() === context && currentRoute() === route;')
        && route.split('if (!current()) return;').length === 3 && route.includes(modules + '\n    if (!current()) return;\n    const currentData201 =')
        && route.includes('allianceOverview205:renderAllianceOverview205') && route.includes('roleGuides201:M().roleGuides201')
        && organizationSource.includes('ui.allianceOverview205?.(data, ui, id =>') && organizationSource.includes('h("summary", { text: "Organization chart · reporting & coordination lines" })') && !organizationSource.includes('Explore exact reporting & coordination lines'); // our 4c7b542 (CL2-041): the chart's drawer is named once
    })());
    let privateModelChecks208;
    check(".208 actual private model keeps a unique linked graph and reserved Trading and Council portfolios", (() => {
      const terms = new Map(model.terms.map(term => [term.officeKey, term]));
      const appointments = new Map(model.appointments.map(office => [office.key, office]));
      const seats = model.councilComposition.currentSeats;
      const chapterIds = new Set(chapters.map(chapter => chapter.getAttribute("data-chapter")));
      const validParentChain = node => {
        const seen = new Set([node.id]);
        let parent = node.parent;
        while (parent !== null) {
          if (!nodes.has(parent) || seen.has(parent)) return false;
          seen.add(parent); parent = nodes.get(parent).parent;
        }
        return true;
      };
      // Current references, not an inverse of earlier graphs or a historical array-size seal.
      const linkedGraph = nodes.size === model.nodes.length && model.nodes.every(node =>
        typeof node.id === "string" && node.id.length > 0 && validParentChain(node)
        && Array.isArray(node.coordinates) && new Set(node.coordinates).size === node.coordinates.length
        && node.coordinates.every(id => nodes.has(id)));
      const linkedCatalogues = terms.size === model.terms.length && new Set(model.terms.map(term => term.label)).size === model.terms.length
        && model.terms.every(term => nodes.has(term.nodeId))
        && new Set(model.officeMandates.map(office => JSON.stringify([office.nodeId, office.title]))).size === model.officeMandates.length
        && model.officeMandates.every(office => nodes.has(office.nodeId) && typeof office.title === "string" && office.title.trim().length > 0)
        && appointments.size === model.appointments.length && new Set(seats.map(seat => seat.id)).size === seats.length
        && seats.every(seat => nodes.has(seat.nodeId) && Array.isArray(seat.officeKeys)
          && seat.officeKeys.length > 0 && seat.officeKeys.every(key => terms.has(key)));
      const portfolios = [
        ["office_96", "trading", "council", "head-trading", "Lord High Factor · Minister of Trading & Markets"],
        ["office_99", "security", "council", "internal-security", "Lord High Inquisitor · Minister of Internal Security"],
        ["office_100", "concordat", "council", "concordat", "Lord High Legate · Minister of the Grand Concordat"],
        ["office_101", "justiciar", "founder", "head-justice", "Lord High Justiciar · Minister of Justice & The Privy Court"],
        ["office_102", "propaganda", "council", "propaganda", "Lord High Herald · Minister of Propaganda"],
        ["office_103", "systems-heraldry", "council", "systems-heraldry", "Systems & Heraldry"]
      ];
      const reservedPortfolios = portfolios.every(([key, nodeId, parent, seatId, label]) => {
        const term = terms.get(key), office = appointments.get(key), node = nodes.get(nodeId);
        const matchingSeats = seats.filter(seat => Array.isArray(seat.officeKeys) && seat.officeKeys.includes(key));
        const mandate = model.officeMandates.find(row => row.nodeId === nodeId);
        return term?.label === label && term.nodeId === nodeId && term.tier === "high_council"
          && office?.label === label && office.termOrdinal === term.ordinal && office.tier === "high_council"
          && [term, office].every(row => row.nativeSlot === 1 && row.applicationEligible === false
            && row.mappingApplies === false && Array.isArray(row.applicationRoleKeys) && row.applicationRoleKeys.length === 0)
          && node?.parent === parent && node.relation === "accountability" && chapterIds.has(node.chapter)
          && matchingSeats.length === 1 && matchingSeats[0].id === seatId && matchingSeats[0].nodeId === nodeId && matchingSeats[0].label === label
          && mandate?.title === label && [mandate.duty, mandate.output, mandate.boundary].every(value => typeof value === "string" && value.length > 0);
      });
      // Keep the current model-to-served-book integrity contract, without embedding another historical digest.
      const book = fs.readFileSync(path.join(root, "public/static/governance/reconciled-book.md"));
      const bookMatches = model.book.path === "/static/governance/reconciled-book.md" && model.book.bytes === book.length
        && /^[a-f0-9]{64}$/.test(model.book.sha256)
        && require("node:crypto").createHash("sha256").update(book).digest("hex") === model.book.sha256;
      // Failure detail carries only booleans/counts; shared department nodes are not mandate identities.
      privateModelChecks208 = {
        privateResponse: modelResponse.status === 200 && modelResponse.headers.get("Cache-Control") === "private, no-store",
        modelHeader: model.schema === "olympus-public-organization-v1" && model.revision === "R7" && model.draft === false && model.ratified === true,
        noIssuedAuthority: model.appointmentsIssued === false && model.councilComposition.eligibleSeatIssued === false && model.councilComposition.permissionsApplied === false,
        nativeRankContract: model.nativeRanks.length === 10, linkedGraph, linkedCatalogues, reservedPortfolios, bookMatches,
        counts: { nodes: model.nodes.length, mandates: model.officeMandates.length,
          mandateNodes: new Set(model.officeMandates.map(office => office.nodeId)).size,
          mandateIdentities: new Set(model.officeMandates.map(office => JSON.stringify([office.nodeId, office.title]))).size }
      };
      return modelResponse.status === 200 && modelResponse.headers.get("Cache-Control") === "private, no-store"
        && model.schema === "olympus-public-organization-v1" && model.revision === "R7" && model.draft === false && model.ratified === true
        && model.appointmentsIssued === false && model.councilComposition.eligibleSeatIssued === false && model.councilComposition.permissionsApplied === false
        && model.nativeRanks.length === 10 && linkedGraph && linkedCatalogues && reservedPortfolios && bookMatches;
    })(), privateModelChecks208);
    check(".154 actual model keeps hierarchy, independent review and the five liaison remits", nodes.get("council").parent === "founder" && nodes.get("council").relation === "accountability" && nodes.get("war").parent === "council" && nodes.get("officers").parent === "guilds" && nodes.get("justice").relation === "independence" && nodes.get("auditor").relation === "independence" && model.nodes.filter((node) => node.parent === "emissaries").length === 5 && nodes.get("emissary-heraldry").coordinates.includes("propaganda"));
    const marshal = model.terms.find((term) => term.label === "Marshall");
    check(".154 actual model keeps I-X unappointed and Marshall as a bounded event alias, not a native slot", model.guildPlaceholders.length === 10 && model.guildPlaceholders.every((guild) => guild.state === "Unappointed placeholder") && marshal.classification === "local" && marshal.nodeId === "tactical" && marshal.note.includes("Marshal is the book") && nodes.get(marshal.nodeId).kind === "event assignments" && nodes.get(marshal.nodeId).limits.includes("event command is separately assigned and gives no general guild or bank authority") && !model.nativeRanks.some((rank) => rank.name === "Marshall"));
    check(".154 member reader makes only its fixed credentialed book GET, no directory API or write", requests.length === 1 && requests[0].pathname === "/static/governance/reconciled-book.md" && requests[0].method === "GET" && requests[0].credentials === "same-origin");
    const unsignedDirectory = await indexMod.default.fetch(new Request("https://guild.example/api/community/leadership"), env(), ctx);
    check(".154 unsigned actual-name directory stays denied before guild payload", unsignedDirectory.status === 401 && (await unsignedDirectory.json()).error === "signed_out");

    const denied = await openPage(DENIED);
    check(".154 denied identity receives no governance app boot", denied.boot === null && denied.app === null && !denied.html.includes("/static/app.js"));
    const deniedModel = await indexMod.default.fetch(new Request("https://guild.example/static/governance/organization.json", { headers: { Cookie: denied.cookie } }), env({ ASSETS: governanceAssets }), ctx);
    check(".154 denied identity cannot download the private organization model", deniedModel.status === 403 && (await deniedModel.json()).error === "denied");

    const malformed = await openPage(MEMBER);
    malformed.answer((pathname) => pathname === "/static/governance/organization.json" ? { schema: "bad" } : null);
    await malformed.go("#/organization");
    malformed.document.getElementById("organization-view-style")?.dispatchEvent(new Event("load")); // our 4c7b542: the model is read together with the stylesheet
    await waitFor(() => malformed.app.textContent.includes("unexpected shape"), ".128 bad model refusal");
    check(".154 invalid model refuses before the dynamic SVG import or any organization rendering", !malformed.app.querySelector(".org-workspace") && malformed.app.textContent.includes("unexpected shape"));
    check(".154 organization source uses text DOM nodes for model titles and no HTML injection sink", organizationSource.includes('h("h2", { text: nodeTitle218(n) })') && organizationSource.includes('h("strong", { text: nodeTitle218(node) })') && !/innerHTML|outerHTML|insertAdjacentHTML/.test(organizationSource));
    const alteredBytes = fs.readFileSync(path.join(root, "public/static/governance/reconciled-book.md")); alteredBytes[0] = 33;
    const altered = await openPage(MEMBER, { ASSETS: { fetch: async () => new Response(alteredBytes) } });
    await altered.go("#/governance"); await waitFor(() => altered.app.textContent.includes("does not match the reviewed text"), ".128 source hash refusal");
    check(".128 same-size altered book is refused before presenting any chapter", !altered.app.querySelector(".governance-chapter") && altered.app.textContent.includes("does not match the reviewed text"));
    const missing = await openPage(MEMBER); missing.before((pathname) => pathname === "/static/governance/reconciled-book.md");
    await missing.go("#/governance"); await waitFor(() => missing.app.textContent.includes("Something went wrong"), ".128 missing book refusal");
    check(".128 failed public fetch is visible without a partial book or false acceptance", missing.app.textContent.includes("Something went wrong") && !missing.app.querySelector(".governance-chapter"));
    const slow = await openPage(MEMBER); slow.delay((pathname) => pathname === "/static/governance/reconciled-book.md" ? 60 : 0);
    await slow.go("#/governance"); await slow.go("#/roles"); await new Promise((r) => setTimeout(r, 100));
    // CL2-197/CL2-310 (our 4c7b542): the Roles page shows the ten-rank ladder once, with this sentence, instead of the older heading.
    check(".128 delayed public reply cannot append its book to a newer route", !slow.app.querySelector(".governance-chapter") && slow.document.title === "Roles — Olympus" && slow.app.querySelectorAll("[data-native-slot]").length === 10 && slow.app.textContent.includes("Slots are the game's zero-based rank positions; the in-game name for slot 0 is Guild Master."));
  }
  console.log("\n== .130 organizer announcements: real Worker/SQLite, synthetic Discord only ==");
  {
    const ORG = "300000000000000093", CHANNEL = "300000000000000094", BOT = "1550176895671341076", GUILD = "236932545793490944";
    await siteUser(ORG, { global_name: "Announcement Organizer" }); await character(ORG, "UI Organizer", "ui-organizer-guid");
    const over = { COMMUNITY_ORGANIZERS: ORG, DISCORD_BOT_TOKEN: "synthetic-announcement-only", INTROS_GUILD_ID: GUILD, INTROS_CHANNELS: `raid-signups=${CHANNEL}`, EVENT_DISCORD_DELIVERY: "on" };
    const originalFetch = originalTestFetch, effects = [], messages = new Map(); let nextMessage = 1, loseProviderAnswer = false, loseRemoveAnswer = false;
    originalTestFetch = async (input, init = {}) => {
      const request = input instanceof Request ? input : null, u = new URL(request ? request.url : input), method = request ? request.method : init.method || "GET";
      if (u.origin !== "https://discord.com" || !u.pathname.startsWith("/api/v10/")) throw new Error("no external network in announcement fixtures");
      if (u.pathname === "/api/v10/users/@me") return Response.json({ id: BOT, bot: true });
      if (u.pathname === `/api/v10/channels/${CHANNEL}`) return Response.json({ id: CHANNEL, guild_id: GUILD, type: 0 });
      if (u.pathname.startsWith(`/api/v10/guilds/${GUILD}/members/`)) return Response.json({ user: { id: u.pathname.split("/").at(-1) }, roles: [] });
      if (u.pathname === `/api/v10/channels/${CHANNEL}/messages` && method === "POST") {
        const b = JSON.parse(request ? await request.text() : init.body), id = String(490000000000000000n + BigInt(nextMessage++));
        const m = { id, channel_id: CHANNEL, author: { id: BOT, bot: true }, type: 0, content: b.content, nonce: b.nonce, embeds: [], attachments: [], components: b.components ?? [] };
        messages.set(id, m); effects.push({ method, id, body: b });
        if (loseProviderAnswer) throw new TypeError("synthetic lost provider answer after durable effect");
        return Response.json(m);
      }
      const messageId = u.pathname.match(new RegExp(`^/api/v10/channels/${CHANNEL}/messages/(\\d+)$`))?.[1], m = messages.get(messageId);
      if (messageId && method === "GET") return m ? Response.json(m) : new Response(null, { status: 404 });
      if (messageId && method === "DELETE") { effects.push({ method, id: messageId }); messages.delete(messageId); if (loseRemoveAnswer) throw new TypeError("synthetic lost delete answer"); return new Response(null, { status: 204 }); }
      if (messageId && method === "PATCH" && m) { const b = JSON.parse(request ? await request.text() : init.body); effects.push({ method, id: messageId, body: b }); m.content = b.content; return Response.json(m); }
      throw new Error("unexpected synthetic Discord request");
    };
    const create = async (title) => {
      const r = await apiAs(ORG, "POST", "/api/community/events", { opId: token22(), title, details: "PRIVATE_SIGNUP_DETAILS", startsAt: isoAt(now + 3 * DAY), durationMin: 120 }, over);
      if (r.status !== 200 || !r.body.event) throw new Error("announcement fixture could not be created");
      return r.body.event.id;
    };
    const route = (id) => `#/community/calendar/${id}/discord`;
    const loaded = async (p) => waitFor(() => !!byText(p.app, "button", "Refresh announcement status") && !byText(p.app, "button", "Refresh announcement status").disabled, "announcement status");
    const posts = () => effects.filter((e) => e.method === "POST").length;
    try {
      const id = await create("Raid <script>alert(1)</script>");
      const p = await openPage(ORG, over); await p.go(`#/community/calendar/${id}`); await waitFor(() => !!byText(p.app, "a", "Discord announcement"), "organizer announcement link");
      check(".130 only event managers receive the Discord announcement link", !!byText(p.app, "a", "Discord announcement"));
      const member = await openPage(MEMBER, over); let forbiddenReads = 0;
      member.before((pathname) => { if (pathname.startsWith("/api/community/events/discord")) forbiddenReads++; return false; });
      await member.go(route(id));
      // Owner ruling of 13 Nov 2026 (our 9fe27b8, CL2-016): the page first asks the event read whether this viewer manages it, and the refusal names who may.
      await waitFor(() => member.app.textContent.includes("can manage its announcement"), "the member's announcement refusal");
      check(".130 a member opening the organizer route receives no announcement data or controls", member.app.textContent.includes("Only the event's organizer, the High Council, the War Heads or a site administrator can manage its announcement.") && forbiddenReads === 0 && !byText(member.app, "button", "Publish announcement") && !byText(member.app, "button", "Remove announcement"));
      await p.go(route(id)); await loaded(p);
      check(".130 preview renders safe title text without script markup or private event details", p.app.querySelector("pre").textContent.includes("script") && !p.app.querySelector("script") && !p.app.querySelector("pre").textContent.includes("PRIVATE_SIGNUP_DETAILS") && !byText(p.app, "button", "Publish announcement").disabled);
      const readable = p.app.querySelector("[data-announcement-preview]");
      const eventPath = "community/calendar/" + id;
      const calendarUrl = "https://guild.example/?to=" + encodeURIComponent(eventPath);
      check(".130 primary preview shows readable local time and title without Discord markup", readable.textContent.includes("Raid <script>alert(1)</script>") && readable.textContent.includes("Duration: 120 minutes") && !readable.textContent.includes("<t:") && !readable.textContent.includes("**") && readable.querySelector("a")?.getAttribute("href") === calendarUrl);
      const exactMessageDetail = p.app.querySelector("main.shell pre.details").closest("details");
      const previewPath = `/api/community/events/discord?eventId=${id}`;
      const livePreview = (await apiAs(ORG, "GET", previewPath, undefined, over)).body;
      check(".130 collapsed exact-message detail preserves the complete frozen payload", exactMessageDetail.querySelector("pre").textContent === livePreview.payload.content && !exactMessageDetail.hasAttribute("open"));
      const variant = await openPage(ORG, over);
      await variant.go(route(id)); await loaded(variant);
      const showLinkVariant = async (url) => {
        const content = livePreview.payload.content.replace(calendarUrl, url);
        variant.answer(pathname => pathname === previewPath ? { ...livePreview, payload: { ...livePreview.payload, content } } : null);
        byText(variant.app, "button", "Refresh announcement status").click(); await loaded(variant);
        const panel = variant.app.querySelector("[data-announcement-preview]");
        return { panel, content, exact: variant.app.querySelector("pre").textContent };
      };
      const historicalUrl = "https://guild.example/#/" + eventPath;
      const historical = await showLinkVariant(historicalUrl);
      check(".130 the exact historical fragment remains readable with its raw text intact", historical.panel.querySelector("a")?.getAttribute("href") === historicalUrl && !historical.panel.textContent.includes("<t:") && historical.exact === historical.content);
      const wrongId = (id[0] === "A" ? "B" : "A") + id.slice(1);
      const disallowed = [
        calendarUrl.replace("guild.example", "outside.example"),
        calendarUrl.replace(id, wrongId),
        calendarUrl + "&to=vote",
        historicalUrl + "/edit",
      ];
      let allPlain = true;
      for (const url of disallowed) {
        const rejected = await showLinkVariant(url);
        allPlain = allPlain && !rejected.panel.querySelector("a") && rejected.panel.textContent === rejected.content && rejected.exact === rejected.content;
      }
      check(".130 foreign, wrong-event, duplicate-return and historical subpath variants render only as exact text", allPlain);
      const href = readable.querySelector("a")?.getAttribute("href");
      const landing = href ? await indexMod.default.fetch(new Request(href, { headers: { Cookie: p.cookie } }), env(over), ctx) : null;
      const destination = landing?.headers.get("Location");
      if (landing?.status === 303 && destination === "/#/" + eventPath) {
        await variant.go(new URL(destination, href).hash);
        await waitFor(() => !!byText(variant.app, "a", "Discord announcement"), "event opened from the preview");
      }
      check(".130 the preview link returns an admitted organizer to the original event", landing?.status === 303 && destination === "/#/" + eventPath && variant.app.textContent.includes("Raid <script>alert(1)</script>") && !!byText(variant.app, "a", "Discord announcement"));
      p.drop((pathname, init) => pathname.endsWith("/discord/publish") && init.method === "POST");
      byText(p.app, "button", "Publish announcement").click();
      await waitFor(() => p.app.textContent.includes("published and matches"), "lost browser answer reconciles durable publication");
      check(".130 lost browser reply resolves through a durable read without reposting", posts() === 1 && byText(p.app, "button", "Update announcement").disabled && messages.size === 1);
      check(".130 genuine emitted announcement disables mentions and excludes private detail", effects[0].body.allowed_mentions.parse.length === 0 && !effects[0].body.content.includes("PRIVATE_SIGNUP_DETAILS"));
      p.drop(null); byText(p.app, "button", "Remove announcement").click();
      await waitFor(() => p.app.textContent.includes("announcement was removed"), "known announcement removal");
      check(".130 explicit removal deletes only the known announcement and reconciles its receipt", messages.size === 0 && effects.filter((e) => e.method === "DELETE").length === 1);

      const unknownId = await create("Unknown reply raid"), u = await openPage(ORG, over); await u.go(route(unknownId)); await loaded(u);
      loseProviderAnswer = true; byText(u.app, "button", "Publish announcement").click();
      await waitFor(() => u.app.textContent.includes("outcome is unresolved"), "held provider effect"); loseProviderAnswer = false;
      const unknownMessageId = [...messages.keys()][0];
      check(".130 a lost provider reply leaves the second real message held, with publish disabled", posts() === 2 && byText(u.app, "button", "Publish announcement").disabled && one("SELECT state FROM community_event_deliveries WHERE event_id=?", unknownId).state === "unknown");
      await u.go("#/community/calendar"); await u.go(route(unknownId)); await loaded(u);
      check(".130 navigation preserves the unresolved operation and never creates a duplicate", u.app.textContent.includes("outcome is unresolved") && byText(u.app, "button", "Publish announcement").disabled && posts() === 2);
      const input = u.app.querySelector("#f-event-discord-message"); input.value = `https://discord.com/channels/${GUILD}/${CHANNEL}/${unknownMessageId}`;
      byText(u.app, "button", "Check existing message").click(); await waitFor(() => u.app.textContent.includes("published and matches"), "exact message reconciliation");
      check(".130 copied message link reconciles exact bot custody without posting another message", posts() === 2 && !byText(u.app, "button", "Remove announcement").disabled && byText(u.app, "button", "Update announcement").disabled);

      const absentId = await create("Uncertain before worker"), a = await openPage(ORG, over); await a.go(route(absentId)); await loaded(a);
      a.before((pathname, init) => pathname.endsWith("/discord/publish") && init.method === "POST"); byText(a.app, "button", "Publish announcement").click();
      await waitFor(() => a.app.textContent.includes("outcome is unresolved"), "absent read hold");
      check(".130 absent durable row after transport uncertainty does not unlock a blind retry", posts() === 2 && !one("SELECT 1 FROM community_event_deliveries WHERE event_id=?", absentId) && byText(a.app, "button", "Publish announcement").disabled);
      a.before(null); await a.go("#/community/calendar"); await a.go(route(absentId)); await loaded(a);
      check(".130 tab-local uncertainty marker survives route replacement when the read is empty", byText(a.app, "button", "Publish announcement").disabled && a.sessionStorage.getItem("olympus.eventDelivery." + absentId));
      const reload = await openPage(ORG, over); reload.sessionStorage.setItem("olympus.eventDelivery." + absentId, a.sessionStorage.getItem("olympus.eventDelivery." + absentId));
      await reload.go(route(absentId)); await loaded(reload);
      check(".130 a fresh page retaining the same tab marker still refuses an absent-row retry", reload.app.textContent.includes("outcome is unresolved") && byText(reload.app, "button", "Publish announcement").disabled && posts() === 2);

      const off = await openPage(ORG, { ...over, EVENT_DISCORD_DELIVERY: "" }); await off.go(route(unknownId)); await loaded(off);
      check(".130 feature OFF disables publication but keeps guarded known-message removal", off.app.textContent.includes("switched off") && byText(off.app, "button", "Update announcement").disabled && !byText(off.app, "button", "Remove announcement").disabled);
      const closedId = await create("Closed custody" ); (await fixtureRun("UPDATE community_events SET publication_closed=1 WHERE id=?",closedId));
      const closed = await openPage(ORG, over); await closed.go(route(closedId)); await loaded(closed);
      check(".130 expired custody closure is visible and cannot be republished", closed.app.textContent.includes("Publication is closed") && byText(closed.app, "button", "Publish announcement").disabled && posts() === 2);
      const malformed = await openPage(ORG, over); malformed.answer((pathname) => pathname.startsWith("/api/community/events/discord?") ? { eventId: id, revision: 1, enabled: true, canPublish: true, publicationClosed: false, payload: { content: "wrong", allowed_mentions: { parse: ["everyone"] } }, payloadHash: "a".repeat(64), delivery: null } : null);
      await malformed.go(route(id)); await loaded(malformed);
      check(".130 malformed preview cannot enable publication or inject an unreviewed mention policy", byText(malformed.app, "button", "Publish announcement").disabled && !malformed.app.querySelector("pre").textContent && posts() === 2);
      const actual = (await apiAs(ORG, "GET", `/api/community/events/discord?eventId=${unknownId}`, undefined, over)).body;
      for (const name of ["payloadHash", "operationId", "messageUrl"]) {
        const bad = JSON.parse(JSON.stringify(actual));
        if (name === "payloadHash") bad.payloadHash = [bad.payloadHash]; else bad.delivery[name] = [bad.delivery[name]];
        const typed = await openPage(ORG, over); typed.answer((pathname) => pathname.startsWith("/api/community/events/discord?") ? bad : null);
        await typed.go(route(unknownId)); await loaded(typed);
        check(`.130 array-coerced ${name} is refused before showing custody or enabling any write`, byText(typed.app, "button", "Publish announcement").disabled && byText(typed.app, "button", "Remove announcement").disabled && !byText(typed.app, "a", "Open Discord announcement"));
      }
      const detachedId = await create("Detached controls"), detached = await openPage(ORG, over); await detached.go(route(detachedId)); await loaded(detached);
      const oldPublish = byText(detached.app, "button", "Publish announcement"), oldRefresh = byText(detached.app, "button", "Refresh announcement status");
      let detachedRequests = 0; detached.before((pathname) => { if (pathname.startsWith("/api/community/events/discord")) detachedRequests++; return false; });
      await detached.go("#/roles"); oldPublish.click(); oldRefresh.click(); await settle(); await settle();
      check(".130 retained controls from a detached route issue neither a write nor a refresh", detachedRequests === 0 && posts() === 2 && !one("SELECT 1 FROM community_event_deliveries WHERE event_id=?", detachedId));

      loseRemoveAnswer = true; byText(u.app, "button", "Remove announcement").click();
      await waitFor(() => u.app.textContent.includes("outcome is unresolved"), "uncertain known deletion"); loseRemoveAnswer = false;
      check(".130 unknown removal keeps exact known custody and offers guarded removal, never publication", !byText(u.app, "button", "Remove announcement").disabled && byText(u.app, "button", "Publish announcement").disabled && !messages.has(unknownMessageId));
      byText(u.app, "button", "Remove announcement").click(); await waitFor(() => u.app.textContent.includes("announcement was removed"), "already absent removal reconciliation");
      check(".130 retry of unknown known-pointer deletion proves absence without a second DELETE effect", effects.filter((e) => e.method === "DELETE").length === 2 && posts() === 2 && one("SELECT state FROM community_event_deliveries WHERE event_id=?", unknownId).state === "removed");
      const replayId = await create("Two-tab removal"), first = await openPage(ORG, over), second = await openPage(ORG, over);
      await first.go(route(replayId)); await loaded(first); byText(first.app, "button", "Publish announcement").click();
      await waitFor(() => first.app.textContent.includes("published and matches"), "two-tab publication");
      await second.go(route(replayId)); await loaded(second);
      byText(first.app, "button", "Remove announcement").click(); await waitFor(() => first.app.textContent.includes("announcement was removed"), "first-tab removal");
      const deletesBeforeReplay = effects.filter((e) => e.method === "DELETE").length;
      byText(second.app, "button", "Remove announcement").click(); await waitFor(() => second.app.textContent.includes("announcement was removed"), "stale-tab removal replay");
      check(".130 stale second-tab removal resolves from durable removed custody without another DELETE", effects.filter((e) => e.method === "DELETE").length === deletesBeforeReplay && !second.sessionStorage.getItem("olympus.eventDelivery." + replayId) && !byText(second.app, "button", "Publish announcement").disabled && byText(second.app, "button", "Remove announcement").disabled);

      const reminderOver = { ...over, EVENT_DISCORD_REMINDERS: "on" };
      const reminderLoaded = (page) => waitFor(() => !!byText(page.app,"button","Refresh reminder status") && !byText(page.app,"button","Refresh reminder status").disabled, "reminder status");
      const reminderId = await create("Reminder <script>unsafe()</script>");
      await apiAs(ORG,"POST","/api/community/events/update",{eventId:reminderId,revision:1,startsAt:isoAt(Math.floor(Date.now()/1000)+1800)},reminderOver);
      const rem = await openPage(ORG,reminderOver);await rem.go(route(reminderId));await reminderLoaded(rem);
      check(".134 reminder starts unticked and disabled until separate consent", !rem.app.querySelector("#event-reminder-consent").checked && byText(rem.app,"button","Enable one reminder").disabled && !one("SELECT 1 FROM community_event_reminders WHERE event_id=?",reminderId));
      const remPanel = rem.app.querySelector("[data-event-reminder]");
      // our a6f591d (Evergreen 12 Nov 2026 copy): the scheduler runs every 15 minutes, and the reminder says so.
      check(".134 reminder explains approximate scheduler delivery and displays safe exact public content",remPanel.textContent.includes("the 15-minute scheduler sends it at its next run") && !remPanel.textContent.includes("half-hour scheduler") && remPanel.querySelector("pre").textContent.includes("script") && !remPanel.querySelector("script") && !remPanel.textContent.includes("PRIVATE_SIGNUP_DETAILS"));
      const beforeReminderPost = posts();rem.drop((pathname,init)=>pathname==="/api/community/events/reminder" && init.method==="POST");
      rem.app.querySelector("#event-reminder-consent").checked=true;fire(rem.app.querySelector("#event-reminder-consent"),"change");byText(rem.app,"button","Enable one reminder").click();
      await waitFor(()=>rem.app.textContent.includes("One reminder is armed"),"lost consent browser response");
      check(".134 lost consent reply resolves exact durable row without sending or renewing consent automatically",one("SELECT state FROM community_event_reminders WHERE event_id=?",reminderId).state==="armed" && posts()===beforeReminderPost && !rem.app.querySelector("#event-reminder-consent").checked);
      rem.drop(null);loseProviderAnswer=true;await load("./community-event-reminders").runEventReminders(directEnv(reminderOver));loseProviderAnswer=false;
      byText(rem.app,"button","Refresh reminder status").click();await waitFor(()=>rem.app.textContent.includes("Delivery is unresolved"),"unknown reminder readback");
      check(".134 unknown reminder cannot enable a resend and retains reconciliation controls",byText(rem.app,"button","Enable one reminder").disabled && !byText(rem.app,"button","Check existing reminder").disabled && posts()===beforeReminderPost+1);
      const remMessage=[...messages.values()].find((m)=>m.content.startsWith("**Raid reminder**"));
      await rem.go("#/community/calendar");await rem.go(route(reminderId));await reminderLoaded(rem);
      rem.app.querySelector("#f-event-reminder-message").value=`https://discord.com/channels/${GUILD}/${CHANNEL}/${remMessage.id}`;
      byText(rem.app,"button","Check existing reminder").click();
      // The POST draws its result before action() awaits a follow-up status GET.
      // Wait for that GET to finish enabling controls, retaining the same assertions.
      await waitFor(()=>rem.app.textContent.includes("The reminder was delivered") && !!byText(rem.app,"a","Open Discord reminder") && !byText(rem.app,"button","Remove reminder").disabled,"reminder reconciliation and completed refresh");
      check(".134 reloaded page uses server operation ID to reconcile exact nonce without a new POST",posts()===beforeReminderPost+1 && !!byText(rem.app,"a","Open Discord reminder") && !byText(rem.app,"button","Remove reminder").disabled);
      const remOff=await openPage(ORG,{...reminderOver,EVENT_DISCORD_REMINDERS:"",EVENT_DISCORD_DELIVERY:""});await remOff.go(route(reminderId));await reminderLoaded(remOff);
      check(".134 global OFF disables consent while keeping known-pointer removal",byText(remOff.app,"button","Enable one reminder").disabled && !byText(remOff.app,"button","Remove reminder").disabled);
      byText(remOff.app,"button","Remove reminder").click();await waitFor(()=>remOff.app.textContent.includes("The reminder was removed"),"reminder removal");
      check(".134 explicit removal with OFF never posts and deletes only known reminder",!messages.has(remMessage.id) && posts()===beforeReminderPost+1);
      const expiryId=await create("Expired reminder"), old=now-1;
      await apiAs(ORG,"POST","/api/community/events/reminder",{eventId:expiryId,revision:1,enabled:true},reminderOver);
      (await fixtureRun("UPDATE community_event_reminders SET retain_until=? WHERE event_id=?",old,expiryId));
      const expired=await openPage(ORG,reminderOver);await expired.go(route(expiryId));await reminderLoaded(expired);
      check(".134 expired unswept custody shows closure and cannot arm invisible consent",expired.app.textContent.includes("Reminder custody expired") && byText(expired.app,"button","Enable one reminder").disabled);
      const actualReminder=(await apiAs(ORG,"GET",`/api/community/events/reminder?eventId=${reminderId}`,undefined,reminderOver)).body;
      for(const field of ["operationId","messageUrl"]) {
        const bad=JSON.parse(JSON.stringify(actualReminder));bad.reminder[field]=[field==="messageUrl"?`https://discord.com/channels/${GUILD}/${CHANNEL}/${remMessage.id}`:bad.reminder[field]];
        const malformedReminder=await openPage(ORG,reminderOver);malformedReminder.answer((pathname)=>pathname.startsWith("/api/community/events/reminder?")?bad:null);
        await malformedReminder.go(route(reminderId));await reminderLoaded(malformedReminder);
        check(`.134 array-coerced reminder ${field} cannot expose custody or enable effects`,byText(malformedReminder.app,"button","Enable one reminder").disabled && byText(malformedReminder.app,"button","Remove reminder").disabled && !byText(malformedReminder.app,"a","Open Discord reminder"));
      }
      const oldArm=byText(rem.app,"button","Enable one reminder"),oldRefreshReminder=byText(rem.app,"button","Refresh reminder status");let detachedReminderReads=0;
      rem.before((pathname)=>{if(pathname.startsWith("/api/community/events/reminder"))detachedReminderReads++;return false});await rem.go("#/roles");oldArm.click();oldRefreshReminder.click();await settle();
      check(".134 detached reminder controls cannot write or refresh another route",detachedReminderReads===0 && posts()===beforeReminderPost+1);
    } finally { originalTestFetch = originalFetch; }
  }
  console.log("\n== beta reset: bounded frontend response and lifecycle regressions ==");
  {
    // The existing answer hook substitutes transport payloads AFTER the actual Worker
    // has handled each request. These are UI contract tests, not forged backend authority:
    // synthetic form MACs cannot arm the Worker; beta_reset_route_test.cjs covers real MACs.
    const endpoint = "/api/admin/beta-role-reset", cutoff = 1792688400, pageNow = cutoff - 600;
    const roles = ["1552077551839617104","1558657538960916490","1557496182966587453","1557495772453281853","1557496796949909575","1557496812196208640","1557498239656136764","1557498252994285568","1557498673926242385","1557498969310101576","1557499139099590747","1557499286965719050"];
    const snapshot = () => ({ cutoff, epoch: "olympus-beta-2026-10-22", roleIds: [...roles], phase: "before_cutoff", canArm: true, policyArmed: false, removalsActive: false,
      discovery: { currentPassScanned: 0, completedPasses: 0 }, removals: { pending: 0, held: 0, unknown: 0, settledOperations: 0, unresolvedGrantCustody: 0, unresolvedOtherRoleCustody: 0 },
      form: { expiresAt: pageNow + 240, formNonce: "a".repeat(32), token: "A".repeat(43) } });
    const successfulReply = () => ({ ok: true, policyArmed: true, removalsEnabled: false, cutoff, roleIds: [...roles] });
    const clone = value => JSON.parse(JSON.stringify(value));
    const savedPolicy = one("SELECT value FROM site_settings WHERE key='betaResetPolicyV1'");
    const savedAppointments = one("SELECT value FROM site_settings WHERE key='appointed'");
    const savedDirectory = one("SELECT value FROM site_settings WHERE key='leadership'");
    const fixture = async ({ mutate = () => {}, reply, clock = pageNow } = {}) => {
      const preview = snapshot(); mutate(preview);
      const page = await openPage(STAFF, {}, { clockNow: clock * 1000 }), requests = [];
      page.before((pathname, init) => { if (pathname.startsWith(endpoint)) requests.push({ pathname, method: init.method || "GET", body: init.body }); return false; });
      page.answer((pathname, init) => pathname === endpoint ? clone(preview) : pathname === endpoint + "/arm" && init.method === "POST" && reply !== undefined ? clone(reply) : null);
      await page.go("#/admin/settings");
      if (!await waitFor(() => !!byText(page.app, "h2", "Beta member and rank reset"), "the beta reset fixture")) throw new Error("beta reset fixture did not render");
      const arm = byText(page.app, "button", "Arm member and rank reset"), refresh = byText(page.app, "button", "Refresh reset status");
      return { page, preview, requests, arm, refresh, posts: () => requests.filter(r => r.method === "POST"), reads: () => requests.filter(r => r.method === "GET") };
    };
    const quiet = async () => { await settle(); await settle(); };
    const confirm = async f => {
      f.arm.click();
      if (!await waitFor(() => !!byText(f.page.document.body, "button", "Arm reset"), "the reset confirmation")) throw new Error("reset confirmation did not open");
      return byText(f.page.document.body, "button", "Arm reset");
    };
    for (const [label, mutate] of [
      ["wrong cutoff", s => { s.cutoff++; }],
      ["wrong epoch", s => { s.epoch += "-replacement"; }],
      ["missing reset role", s => { s.roleIds.pop(); }],
      ["reordered reset roles", s => { [s.roleIds[0], s.roleIds[1]] = [s.roleIds[1], s.roleIds[0]]; }],
      ["array-coerced role ID", s => { s.roleIds[0] = [s.roleIds[0]]; }],
      ["string arm permission", s => { s.canArm = "true"; }],
      ["string active flag", s => { s.removalsActive = "false"; }],
      ["unknown phase", s => { s.phase = "completed"; }],
      ["negative count", s => { s.removals.pending = -1; }],
      ["unsafe count", s => { s.discovery.currentPassScanned = Number.MAX_SAFE_INTEGER + 1; }],
      ["missing earlier-grant count", s => { delete s.removals.unresolvedGrantCustody; }],
    ]) {
      const f = await fixture({ mutate });
      if (f.arm) f.arm.click(); await quiet();
      check("beta reset malformed preview: " + label + " exposes no action", f.page.app.textContent.includes("The reset preview could not be verified") && !f.arm && !f.refresh && f.posts().length === 0 && !f.page.document.body.querySelector("dialog"));
    }
    for (const [label, mutate, clock] of [
      ["missing form", s => { delete s.form; }],
      ["extra form field", s => { s.form.roleIds = [...roles]; }],
      ["expired form", s => { s.form.expiresAt = pageNow; }],
      ["string expiry", s => { s.form.expiresAt = String(s.form.expiresAt); }],
      ["expiry beyond five minutes", s => { s.form.expiresAt = pageNow + 301; }],
      ["expiry beyond cutoff", s => { s.form.expiresAt = cutoff + 1; }, cutoff - 60],
      ["malformed nonce", s => { s.form.formNonce = "a".repeat(31); }],
      ["array-coerced nonce", s => { s.form.formNonce = [s.form.formNonce]; }],
      ["noncanonical token", s => { s.form.token = "A".repeat(42) + "B"; }],
      ["array-coerced token", s => { s.form.token = [s.form.token]; }],
      ["owner cannot arm", s => { s.canArm = false; }],
    ]) {
      const f = await fixture({ mutate, ...(clock === undefined ? {} : { clock }) });
      if (f.arm) f.arm.click(); await quiet();
      check("beta reset closed form: " + label + " cannot open confirmation or POST", !!f.arm && f.arm.disabled && !!f.refresh && f.posts().length === 0 && !f.page.document.body.querySelector("dialog"));
    }
    for (const [label, detach] of [
      ["entire document subtree detached", f => f.page.app.remove()],
      ["route changed before repaint", f => f.page.history.replaceState(null, "", "#/roles")],
    ]) {
      const f = await fixture(), before = f.requests.length;
      detach(f); f.arm.click(); f.refresh.click(); await quiet();
      check("beta reset " + label + ": retained controls stay inert", f.requests.length === before && !f.page.document.body.querySelector("dialog"));
    }
    {
      const f = await fixture(); await confirm(f);
      const before = f.requests.length; f.arm.click(); f.refresh.click(); await quiet();
      check("beta reset confirmation suppresses duplicate clicks and refresh", f.page.document.body.querySelectorAll("dialog").length === 1 && f.requests.length === before && f.arm.disabled);
      byText(f.page.document.body.querySelector("dialog"), "button", "Cancel").click(); await quiet();
      check("beta reset cancellation restores the current valid control without a POST", !f.page.document.body.querySelector("dialog") && !f.arm.disabled && f.posts().length === 0);
    }
    for (const [label, race] of [
      ["form expires during confirmation", f => f.page.clock(f.preview.form.expiresAt * 1000)],
      ["route changes during confirmation", f => f.page.history.replaceState(null, "", "#/roles")],
      ["settings document detaches during confirmation", f => f.page.app.remove()],
    ]) {
      const f = await fixture(), accept = await confirm(f), before = f.requests.length;
      race(f); accept.click(); await quiet();
      check("beta reset " + label + " prevents POST and follow-up refresh", f.requests.length === before && f.posts().length === 0 && !f.page.document.body.querySelector("dialog"));
    }
    for (const [label, reply] of [
      ["empty object", {}],
      ["array", []],
      ["unarmed receipt", { ...successfulReply(), policyArmed: false }],
      ["string removal flag", { ...successfulReply(), removalsEnabled: "false" }],
      ["wrong cutoff", { ...successfulReply(), cutoff: cutoff + 1 }],
      ["wrong role scope", { ...successfulReply(), roleIds: roles.slice(1) }],
    ]) {
      const f = await fixture({ reply }), accept = await confirm(f); accept.click();
      await waitFor(() => f.reads().length === 2 && f.page.document.body.textContent.includes("The arming outcome is unconfirmed"), "the rejected reset receipt and status reread");
      check("beta reset malformed 200: " + label + " never announces armed", f.posts().length === 1 && f.reads().length === 2 && f.page.document.body.textContent.includes("The arming outcome is unconfirmed") && !f.page.document.body.textContent.includes("Reset policy armed.") && !f.page.document.body.querySelector(".toast.good"));
    }
    {
      const f = await fixture({ reply: successfulReply() }), accept = await confirm(f); accept.click();
      await waitFor(() => f.reads().length === 2 && f.page.document.body.textContent.includes("Reset policy armed."), "the valid reset transport receipt");
      check("beta reset exact success receipt sends only the captured form once then rereads status", f.posts().length === 1 && f.reads().length === 2 && JSON.stringify(JSON.parse(f.posts()[0].body)) === JSON.stringify({ form: f.preview.form }) && !!f.page.document.body.querySelector(".toast.good"));
    }
    check("beta reset frontend response fixtures preserve policy, website appointments and leadership", JSON.stringify(one("SELECT value FROM site_settings WHERE key='betaResetPolicyV1'")) === JSON.stringify(savedPolicy) && JSON.stringify(one("SELECT value FROM site_settings WHERE key='appointed'")) === JSON.stringify(savedAppointments) && JSON.stringify(one("SELECT value FROM site_settings WHERE key='leadership'")) === JSON.stringify(savedDirectory));
  }
  // Optional census UI: existing real-Worker/DOM family, no new loader or authentication issuer.
  {
    console.log("\n== private unsigned census preview ==");
    const censusWho = "300000000000090001", censusPath = "/api/community/census/preview", censusConfig = { COMMUNITY_FEATURES: "directory,census" };
    await siteUser(censusWho, { global_name: "Census reader" }); await character(censusWho, "Census Reader", "Player-9-90001");
    const observedAt = now - 8 * 86400, row = { name: "<img src=x onerror=alert(1)> Guild", reportedCharacters: 12, receivedAt: observedAt - 60, fresh: true, counted: true, online: 3 };
    const snapshot = { format: "olympus-census-v1", addonVersion: "fixture-1", realmGroup: "Synthetic Realm", faction: "Horde", observedAt, source: "community-observation", membershipProof: false, guilds: [row] };
    const raw = "\n  " + JSON.stringify(snapshot, null, 2) + "\n";
    const receipt = (data = snapshot) => ({ format: "olympus-census-preview-v1", persisted: false, sourceVerified: false, membershipProof: false, receiptNow: now, snapshot: data, atReceipt: { receiptNow: now, snapshotAgeSeconds: now - data.observedAt, guilds: data.guilds.map(g => ({ name: g.name, ageSeconds: now - g.receivedAt, fresh: now - g.receivedAt <= 900, counted: now - g.receivedAt <= 86400, retained: now - g.receivedAt <= 604800 })) } });
    const page = async options => { const p = await openPage(censusWho, censusConfig, options); await p.go("#/community/census"); return p; };
    const input = p => p.app.querySelector("#census-json"), results = p => p.app.querySelector('[data-census-results="true"]'), form = p => p.app.querySelector('[data-census-form="true"]');
    const send = (p, value = raw) => { input(p).value = value; fire(input(p), "input"); fire(form(p), "submit"); };
    const accepted = p => p.app.textContent.includes("Preview accepted for this page only");
    const cleared = p => input(p)?.value === "" && results(p)?.textContent === "";
    const noFeature = await openPage(censusWho, { COMMUNITY_FEATURES: "directory" }); await noFeature.go("#/community/census");
    check("census feature OFF hides navigation and refuses the page", !input(noFeature) && !byText(noFeature.app, "a", "Census preview"));
    const unconfirmed = "300000000000090002"; await siteUser(unconfirmed);
    const noStanding = await openPage(unconfirmed, censusConfig); await noStanding.go("#/community/census");
    check("census requires confirmed member capability before exposing input", !input(noStanding) && !byText(noStanding.app, "a", "Census preview"));

    let pageNow = Date.now(); const p = await page({ clockNow: () => pageNow }), sent = [], storage = [];
    for (const name of ["getItem", "setItem", "removeItem"]) { const original = p.sessionStorage[name]; p.sessionStorage[name] = (...args) => { storage.push([name, ...args]); return original(...args); }; }
    p.before((pathname, init) => { if (pathname === censusPath) sent.push(init); return false; });
    check("census input and status have accessible labels and explicit controls", p.app.querySelector('label[for="census-json"]')?.textContent === "Census JSON export" && !!byText(p.app, "button", "Validate and preview") && !!byText(p.app, "button", "Clear") && !!p.app.querySelector('[role="status"]'));
    send(p); await waitFor(() => accepted(p), "historical census preview");
    check("census raw transport preserves whitespace and lexical JSON with exact headers and credentials", sent.length === 1 && sent[0].body === raw && sent[0].method === "POST" && sent[0].credentials === "same-origin" && sent[0].headers["X-Olympus"] === "2" && sent[0].headers["Content-Type"] === "application/json" && sent[0].signal instanceof AbortSignal);
    check("census renders unsigned historical data as text with separate export and receipt freshness", accepted(p) && results(p).textContent.includes(row.name) && !p.app.querySelector('img[src="x"]') && results(p).textContent.includes("historical beyond seven days") && results(p).textContent.includes("Online at export") && results(p).textContent.includes("UTC") && !results(p).textContent.includes("online now"));
    check("census does not store raw text or preview data in session storage", storage.length === 0);
    pageNow += 900001; fire(form(p), "submit");
    check("census fixed visible lifetime clears before another interaction without refreshing", cleared(p) && sent.length === 1 && p.app.textContent.includes("expired and was cleared"));
    input(p).value = "\ud800"; fire(input(p), "input"); fire(form(p), "submit");
    input(p).value = "é".repeat(163841); fire(input(p), "input"); fire(form(p), "submit");
    check("census rejects lone UTF16 and multibyte overflow before fetch", sent.length === 1 && p.app.textContent.includes("Nothing was sent"));
    byText(p.app, "button", "Clear").click(); check("census Clear removes both typed input and results", cleared(p));

    const many = { ...snapshot, guilds: Array.from({ length: 300 }, (_, i) => ({ ...row, name: "Synthetic guild " + i })) }, full = await page();
    send(full, JSON.stringify(many)); await waitFor(() => accepted(full), "300 guild census preview");
    check("census preserves all 300 accepted rows without population aggregation", results(full).querySelectorAll("tbody tr").length === 300 && results(full).textContent.includes("300 guild observations") && !results(full).textContent.includes("3600"));
    full.document.hidden = true; full.document.visibilityState = "hidden"; full.document.dispatchEvent(new Event("visibilitychange"));
    check("census visibility loss clears all raw and preview state", cleared(full));
    full.document.hidden = false; full.document.visibilityState = "visible"; full.document.dispatchEvent(new Event("visibilitychange"));
    input(full).value = raw; full.window.dispatchEvent(new Event("pagehide"));
    check("census pagehide and resumed page retain no prior export", cleared(full));

    const invalid = await page(), rawDuplicate = raw.replace('"format": "olympus-census-v1"', '"format": "olympus-census-v1", "format": "olympus-census-v1"'); let duplicateSent;
    invalid.before((pathname, init) => { if (pathname === censusPath) duplicateSent = init.body; return false; }); send(invalid, rawDuplicate);
    await waitFor(() => invalid.app.textContent.includes("No rows were accepted"), "duplicate-key refusal");
    check("census duplicate keys reach the real strict validator unchanged and yield no partial preview", duplicateSent === rawDuplicate && cleared(invalid) && invalid.app.textContent.includes("No rows were accepted"));
    for (const [name, mutate] of [
      ["source authority", d => { d.sourceVerified = true; }],
      ["row identity", d => { d.atReceipt.guilds[0].name = "different"; }],
      ["receipt clock", d => { d.atReceipt.receiptNow++; }],
    ]) {
      const bad = await page(), response = receipt(); mutate(response); bad.answer(pathname => pathname === censusPath ? response : null); send(bad);
      await waitFor(() => bad.app.textContent.includes("answer could not be verified"), "closed census " + name);
      check("census readable malformed " + name + " response never becomes a preview", cleared(bad) && bad.app.textContent.includes("answer could not be verified"));
    }
    const wide = await page(); let cancelledWide = false;
    wide.answer(pathname => pathname === censusPath ? new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(524289)); }, cancel() { cancelledWide = true; } }), { status: 200 }) : null);
    send(wide); await waitFor(() => wide.app.textContent.includes("answer could not be verified"), "bounded census response"); await settle();
    check("census response ceiling is enforced on actual chunks and cancels the reader", cancelledWide && cleared(wide) && wide.app.textContent.includes("answer could not be verified"));

    const edited = await page(); let heldEdit = 0, editSignal;
    edited.hold((pathname, init) => { if (pathname !== censusPath) return 0; heldEdit++; editSignal = init.signal; return 100; }); send(edited);
    await waitFor(() => heldEdit === 1, "held census input answer"); input(edited).value = "different input"; fire(input(edited), "input"); await new Promise(resolve => setTimeout(resolve, 130));
    check("census changed input aborts and discards a completed delayed answer", editSignal.aborted && input(edited).value === "different input" && results(edited).textContent === "" && !accepted(edited));
    const departed = await page(); let heldRoute = 0, routeSignal;
    departed.hold((pathname, init) => { if (pathname !== censusPath) return 0; heldRoute++; routeSignal = init.signal; return 100; });
    departed.answer(pathname => pathname === censusPath ? new Response('{"error":"signed_out"}', { status: 401, headers: { "Content-Type": "application/json" } }) : null); send(departed);
    await waitFor(() => heldRoute === 1, "held stale census 401"); const detachedInput = input(departed), detachedResults = results(departed); await departed.go("#/roles"); await new Promise(resolve => setTimeout(resolve, 130));
    check("census route disposal clears before await and stale401 cannot sign out or toast another route", routeSignal.aborted && detachedInput.value === "" && detachedResults.textContent === "" && !!byText(departed.app, "button", "Sign out") && !departed.document.body.textContent.includes("You were signed out"));
    const staleStanding = await page(); let heldStanding = 0, staleReloads = 0;
    staleStanding.location.reload = () => { staleReloads++; };
    staleStanding.hold(pathname => { if (pathname !== censusPath) return 0; heldStanding++; return 100; });
    staleStanding.answer(pathname => pathname === censusPath ? new Response('{"error":"guild_access_changed"}', { status: 403, headers: { "Content-Type": "application/json" } }) : null); send(staleStanding);
    await waitFor(() => heldStanding === 1, "held stale census 403"); await staleStanding.go("#/roles"); await new Promise(resolve => setTimeout(resolve, 130));
    check("census obsolete standing refusal cannot reload a later route", staleReloads === 0 && !!byText(staleStanding.app, "button", "Sign out") && !staleStanding.document.body.textContent.includes("Your access changed"));
    const stopped = await page(); let heldClear = 0, clearSignal;
    stopped.hold((pathname, init) => { if (pathname !== censusPath) return 0; heldClear++; clearSignal = init.signal; return 100; }); send(stopped);
    await waitFor(() => heldClear === 1, "held census Clear"); byText(stopped.app, "button", "Clear").click(); await new Promise(resolve => setTimeout(resolve, 130));
    check("census Clear aborts an outstanding original attempt without repaint", clearSignal.aborted && cleared(stopped) && !accepted(stopped));
    const refused = await page(); let contexts = 0, reloads = 0;
    refused.location.reload = () => { reloads++; throw new Error("synthetic reload blocked"); };
    refused.before(pathname => { if (pathname === "/api/community/context") contexts++; return false; });
    refused.answer(pathname => pathname === censusPath ? new Response('{"error":"guild_access_changed"}', { status: 403, headers: { "Content-Type": "application/json" } }) : null); send(refused);
    await waitFor(() => reloads === 1, "census standing reload");
    check("census current standing refusal clears before reload and retains a fixed message if blocked", cleared(refused) && reloads === 1 && contexts === 0 && byText(refused.app, "button", "Validate and preview").disabled && refused.app.textContent.includes("Reload to check your access again"));
    let heldDeadline = 0, deadlineAnswered = false; const deadline = await page();
    deadline.hold(pathname => { if (pathname !== censusPath) return 0; heldDeadline++; return 16000; });
    deadline.answer(pathname => { if (pathname === censusPath) deadlineAnswered = true; return null; }); send(deadline);
    await waitFor(() => heldDeadline === 1, "held census deadline");
    await waitFor(() => deadline.app.textContent.includes("cancelled or timed out"), "original real census deadline", 15500);
    check("census fixed original attempt deadline terminates while fetch still ignores abort", !deadlineAnswered && cleared(deadline) && !accepted(deadline));
    await waitFor(() => deadlineAnswered, "late census answer after deadline", 2500); await settle();
    check("census delayed answer after the original deadline never returns a preview", cleared(deadline) && !accepted(deadline));
    const limited = await page(); let limitAttempts = 0;
    limited.before(pathname => { if (pathname === censusPath) limitAttempts++; return false; });
    limited.answer(pathname => pathname === censusPath ? new Response('{"error":"slow_down"}', { status: 429, headers: { "Content-Type": "application/json" } }) : null); send(limited);
    await waitFor(() => limited.app.textContent.includes("Wait a minute before submitting again"), "census limited refusal");
    check("census current429 clears without an automatic retry", cleared(limited) && limitAttempts === 1 && !accepted(limited));
    const signingOut = await page(); let heldLogout = 0, logoutSignal;
    signingOut.hold((pathname, init) => { if (pathname !== censusPath) return 0; heldLogout++; logoutSignal = init.signal; return 100; }); send(signingOut);
    await waitFor(() => heldLogout === 1, "held census logout"); const logoutInput = input(signingOut); byText(signingOut.app, "button", "Sign out").click();
    check("census sign-out clears and aborts synchronously before the logout await", logoutSignal.aborted && logoutInput.value === "");
    await new Promise(resolve => setTimeout(resolve, 130)); check("census late answer after sign-out never returns private rows", !accepted(signingOut) && results(signingOut).textContent === "");
  }

  {
    // .210 QA (RT-16): every membership decision the admin page sent answered 409 original_membership_decision_held: the
    // Worker admits one only with a single-use target prepared for that account, route and action, and the page sent none.
    const APP210 = "300000000000000210", DEL210 = "300000000000000211";
    for (const id of [APP210, DEL210]) {
      await siteUser(id);
      await fixtureRun("INSERT INTO site_applications (discord_id, position, answers, status, created_at, updated_at) VALUES (?, 'member', '{}', 'submitted', ?, ?)", id, now - 3600, now - 3600);
    }
    const app210 = () => one("SELECT status, admin_note FROM site_applications WHERE discord_id = ?", APP210);
    const denied210 = () => one("SELECT denied FROM site_users WHERE discord_id = ?", APP210).denied;
    const adm210 = await openPage(STAFF);
    const sent210 = [];
    adm210.before((pathname, init) => { if (/^\/api\/admin\/(users|applications)\/30000000000000021/.test(pathname)) sent210.push([init.method || "GET", pathname, (init.headers || {})["X-Olympus-Decision-Action"] || "", typeof (init.headers || {})["X-Olympus-Decision-Target"] === "string"]); return false; });
    const dialog210 = () => adm210.document.body.querySelector("dialog");
    await adm210.go(`#/admin/applications/${APP210}`);
    await waitFor(() => !!byText(adm210.app, "button", "Save note"), ".210 the application page");
    const note210 = adm210.app.querySelector("textarea"); if (note210) note210.value = "Checked by the QA lane";
    byText(adm210.app, "button", "Save note")?.click();
    await waitFor(() => app210().admin_note === "Checked by the QA lane", ".210 the saved note");
    check(".210 Save note is admitted: the page prepares the decision target, then sends the status with it (business decision)",
      app210().admin_note === "Checked by the QA lane" && app210().status === "submitted"
      && sent210.some(([m, p]) => m === "GET" && p === `/api/admin/users/${APP210}/decision-target?route=status&decisionAction=business_only`)
      && sent210.some(([m, p, action, target]) => m === "POST" && p === `/api/admin/applications/${APP210}/status` && action === "business_only" && target),
      JSON.stringify(sent210), JSON.stringify(app210()));
    await waitFor(() => !!byText(adm210.app, "button", "Accept"), ".210 the redrawn application");
    byText(adm210.app, "button", "Accept")?.click();
    await waitFor(() => app210().status === "accepted", ".210 the accepted application");
    check(".210 Accept on the admin page records the decision", app210().status === "accepted", JSON.stringify(app210()));
    await waitFor(() => !!byText(adm210.app, "button", "Deny permanently"), ".210 the deny control");
    byText(adm210.app, "button", "Deny permanently")?.click();
    await waitFor(() => !!dialog210() && !!dialog210().querySelector("textarea"), ".210 the deny prompt");
    if (dialog210()?.querySelector("textarea")) { dialog210().querySelector("textarea").value = "QA check"; byText(dialog210(), "button", "Deny permanently")?.click(); }
    await waitFor(() => denied210() === 1, ".210 the denial");
    check("Deny permanently records its explicit rejection and prevents a business-only downgrade",
      denied210() === 1 && one("SELECT source FROM privacy_rejection_decisions").source === "explicit_membership_deny"
      && sent210.some(([m, p, action, target]) => m === "POST" && p === `/api/admin/users/${APP210}/deny` && action === "membership_rejection_v1" && target));
    await waitFor(() => !!byText(adm210.app, "button", "Lift the denial"), ".210 the lift control");
    const wasDenied210 = denied210() === 1;
    byText(adm210.app, "button", "Lift the denial")?.click();
    await waitFor(() => !!dialog210() && !!byText(dialog210(), "button", "Lift it"), ".210 the lift confirmation");
    if (dialog210()) byText(dialog210(), "button", "Lift it")?.click();
    await waitFor(() => denied210() === 0, ".210 the lifted denial");
    check("Lift the denial clears the recorded rejection through explicit reconsideration",
      wasDenied210 && denied210() === 0 && !one("SELECT 1 FROM privacy_rejection_decisions")
      && sent210.some(([m, p, action, target]) => m === "POST" && p === `/api/admin/users/${APP210}/undeny` && action === "membership_reconsideration_v1" && target));
    await adm210.go(`#/admin/applications/${DEL210}`);
    await waitFor(() => !!byText(adm210.app, "button", "Delete their site data"), ".210 the second application page");
    byText(adm210.app, "button", "Delete their site data")?.click();
    await waitFor(() => !!dialog210() && !!dialog210().querySelector("input[type=text]"), ".210 the delete confirmation");
    const typed210 = dialog210()?.querySelector("input[type=text]");
    byText(dialog210(), "button", "Delete their data")?.click();
    check('.217 disabled typed confirmation cannot dispatch a delete even on a synthetic click', !!one("SELECT 1 AS k FROM site_applications WHERE discord_id = ?", DEL210) && !sent210.some(([m,p]) => m === 'POST' && p.endsWith('/delete')));
    if (typed210) { typed210.value = "DELETE"; typed210.dispatchEvent(new Event("input", { bubbles: true })); byText(dialog210(), "button", "Delete their data")?.click(); }
    await waitFor(() => !one("SELECT 1 AS k FROM site_applications WHERE discord_id = ?", DEL210), ".210 the deleted site data");
    check(".210 Delete their site data on the admin page is admitted as a partial delete and removes the application",
      !one("SELECT 1 AS k FROM site_applications WHERE discord_id = ?", DEL210)
      && sent210.some(([m, p, action, target]) => m === "POST" && p === `/api/admin/users/${DEL210}/delete` && action === "partial_delete" && target),
      JSON.stringify(sent210.filter(([, p]) => p.includes(DEL210))));
  }

  {
    // RT16 successor proposal: actual UI + Native Worker unless explicitly labelled early-response transport fixture.
    // Optional synthetic browser clock only. Tokens are never read/decoded by these UI assertions.
    let next210 = 220;
    const seed210 = async () => {
      const id = "300000000000000" + String(next210++);
      await siteUser(id);
      await fixtureRun("INSERT INTO site_applications (discord_id, position, answers, status, admin_note, created_at, updated_at) VALUES (?, 'member', '{}', 'submitted', 'Original reviewed note', ?, ?)", id, now - 3600, now - 3600);
      return id;
    };
    const status210 = id => one("SELECT status, admin_note, updated_at, reviewed_at FROM site_applications WHERE discord_id = ?", id);
    const preparations210 = rows => rows.filter(r => r.method === "GET" && r.path.includes("/decision-target?"));
    const posts210 = rows => rows.filter(r => r.method === "POST");
    const open210 = async (id, intercept = null, clockNow) => {
      const p = await openPage(STAFF, {}, { clockNow }), rows = [];
      p.intercept(async (pathname, init) => {
        if (pathname.startsWith("/api/admin/")) rows.push({ path: pathname, method: init.method || "GET", target: typeof init.headers?.["X-Olympus-Decision-Target"] === "string" });
        return intercept ? await intercept(pathname, init) : null;
      });
      await p.go(`#/admin/applications/${id}`);
      return { p, rows };
    };
    const ready210 = async p => await waitFor(() => !!byText(p.app, "button", "Save note"), "RT16 prepared actual application controls", 8000);
    const refused210 = async p => await waitFor(() => p.app.textContent.includes("The decision result could not be confirmed."), "RT16 spent refused application view", 8000);
    // CL2-129 (our a6f591d, 12 Nov 2026): when the same actor and target account still match and only the application moved,
    // the Worker refuses before any write with review_changed, and the page says so instead of "could not be confirmed".
    const changed129 = "No decision was saved: this account or application changed after you opened it. Reload it and review the current record.";
    const refusedChanged210 = async p => await waitFor(() => p.app.textContent.includes(changed129), "RT16 CL2-129 review-changed refusal", 8000);
    const saysChanged210 = p => p.app.textContent.includes(changed129) && !p.app.textContent.includes("The decision result could not be confirmed.");

    {
      const id = await seed210();
      const key = await load("./privacy-serving-authority").privacySubjectKey(env(), id);
      await fixtureRun("UPDATE site_users SET denied=1, denied_at=?, denied_reason='Local legacy denial fixture' WHERE discord_id=?", now - 5, id);
      await fixtureRun("UPDATE site_applications SET rejection_subject_key=?, rejection_scope='pure_member_including_fallback0', rejection_window_expired=1 WHERE discord_id=?", key, id);
      const holdCopy = "Lifting this denial is on hold. Staff need to verify the original decision.";
      const finishedReview = ({ p }) => waitFor(() => !!byText(p.app, "button", "Save note") || p.app.textContent.includes("Application could not be opened"), "C09 review preparation", 8000);
      const deniedState = () => JSON.stringify(one("SELECT denied, denied_at, denied_reason FROM site_users WHERE discord_id=?", id));
      const before = deniedState();
      const held = await open210(id); await finishedReview(held);
      check("C09 an unavailable Lift keeps the denied account review and its other controls available",
        held.p.app.textContent.includes(holdCopy) && held.p.app.textContent.includes("Local legacy denial fixture")
        && !!byText(held.p.app, "button", "Save note") && !!byText(held.p.app, "button", "Delete their site data")
        && !byText(held.p.app, "button", "Lift the denial") && preparations210(held.rows).length === 4
        && held.rows.some(r => r.path === "/api/admin/applications/" + id) && posts210(held.rows).length === 0 && deniedState() === before);

      const cleanId = await seed210();
      await fixtureRun("UPDATE site_users SET denied=1, denied_at=? WHERE discord_id=?", now - 5, cleanId);
      const clean = await open210(cleanId); await finishedReview(clean);
      check("C09 an available legacy Lift still shows the original action", !!byText(clean.p.app, "button", "Lift the denial")
        && !clean.p.app.textContent.includes(holdCopy) && preparations210(clean.rows).length === 4 && posts210(clean.rows).length === 0);

      const staffCookie = await cookieFor(STAFF);
      for (const malformed of ["wrong unavailable action", "false availability with an issued token"]) {
        const broken = await open210(cleanId, async (path, init) => {
          if (!path.includes("decision-target?route=undeny")) return null;
          const response = await indexMod.default.fetch(new Request("https://guild.example" + path, {
            headers: { ...init.headers, Cookie: staffCookie, Origin: "https://guild.example" },
          }), env(), ctx);
          if (response.status !== 200) throw Error("C09 ordinary Lift fixture preparation failed");
          const actual = await response.json();
          const body = malformed === "wrong unavailable action"
            ? { decisionAvailable: false, decisionAction: "membership_reconsideration_v1", targetToken: null, preparedAt: null, expiresAt: null, reviewKey: null }
            : { ...actual, decisionAvailable: false };
          return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
        });
        await finishedReview(broken);
        check("C09 malformed Lift preparation is held as a review failure (" + malformed + ")",
          broken.p.app.textContent.includes("Application could not be opened") && !broken.p.app.textContent.includes(holdCopy)
          && !byText(broken.p.app, "button", "Lift the denial") && !byText(broken.p.app, "button", "Save note")
          && !broken.rows.some(r => r.path === "/api/admin/applications/" + cleanId) && posts210(broken.rows).length === 0);
      }
    }

    {
      const id = await seed210(), start = Date.now();
      const { p, rows } = await open210(id, null, start); await ready210(p);
      const announced = /Decision window [0-5]:\d{2}/.test(p.app.textContent);
      p.app.querySelector("textarea").value = "Unsaved note after expiry";
      p.clock(start + 310000);
      const recheck = await waitFor(() => !!byText(p.app, "button", "Reload to decide"), "RT16 original deadline disables decisions", 3000);
      const save = byText(p.app, "button", "Save note");
      const disabled = save.disabled;
      save.click();
      byText(p.app, "button", "Reload to decide")?.click();
      p.clock(start);
      await ready210(p);
      check("RT16 original deadline blocks stale dispatch and manual refresh keeps the unsaved note", announced && recheck && disabled
        && preparations210(rows).length === 8 && posts210(rows).length === 0
        && p.app.querySelector("textarea").value === "Unsaved note after expiry"
        && p.app.textContent.includes("Your unsaved note was kept.")
        && status210(id).admin_note === "Original reviewed note");
    }

    { const id = await seed210(), { p, rows } = await open210(id); await ready210(p);
      const detail = rows.findIndex(r => r.path === `/api/admin/applications/${id}`);
      check("RT16 all four route/action preparations precede the displayed detail GET", detail === 4 && preparations210(rows).length === 4 && ["status", "deny", "undeny", "delete"].every((route, i) => rows[i]?.path === `/api/admin/users/${id}/decision-target?route=${route}&decisionAction=${route === "delete" ? "partial_delete" : "business_only"}${route === "deny" || route === "undeny" ? "&decisionPolicy=permanent_denial" : ""}`));
      await fixtureRun("UPDATE site_applications SET status = 'reviewing', admin_note = 'Separate reviewed state', updated_at = updated_at + 1 WHERE discord_id = ?", id);
      byText(p.app, "button", "Save note")?.click(); const worded129 = await refusedChanged210(p);
      const first = posts210(rows).length; byText(p.app, "button", "Save note")?.click(); await settle();
      check("RT16 stale covered application proof refuses the old note/status without renewed tokens", worded129 && saysChanged210(p) && status210(id).status === "reviewing" && status210(id).admin_note === "Separate reviewed state" && first === 1 && posts210(rows).length === 1 && preparations210(rows).length === 4);
    }

    { const id = await seed210(), { p, rows } = await open210(id); await ready210(p);
      p.app.querySelector("textarea").value = "Unsent note for the earlier account";
      byText(p.app, "button", "Delete their site data")?.click();
      await waitFor(() => !!p.document.body.querySelector("dialog input[type=text]"), "RT16 old incarnation delete confirmation");
      const oldBirth = one("SELECT account_incarnation FROM site_users WHERE discord_id = ?", id).account_incarnation;
      await fixtureRun("DELETE FROM site_applications WHERE discord_id = ?", id);
      await fixtureRun("DELETE FROM site_users WHERE discord_id = ?", id);
      await siteUser(id, { global_name: "Replacement account" });
      await fixtureRun("INSERT INTO site_applications (discord_id, position, answers, status, admin_note, created_at, updated_at) VALUES (?, 'member', '{}', 'submitted', 'Replacement remains', ?, ?)", id, now, now);
      const replacementBirth = one("SELECT account_incarnation FROM site_users WHERE discord_id = ?", id).account_incarnation;
      const dialog = p.document.body.querySelector("dialog"), typed = dialog?.querySelector("input[type=text]");
      if (typed) { typed.value = "DELETE"; fire(typed, "input"); byText(dialog, "button", "Delete their data")?.click(); }
      await refused210(p);
      check("RT16 an old confirmed delete cannot silently rebase onto a recreated account", oldBirth !== replacementBirth && one("SELECT account_incarnation FROM site_users WHERE discord_id = ?", id)?.account_incarnation === replacementBirth && status210(id)?.admin_note === "Replacement remains" && posts210(rows).length === 1 && preparations210(rows).length === 4);
      byText(p.app, "button", "Reload application")?.click(); await ready210(p);
      check("RT16 manual refresh keeps the replacement account's own note", p.app.querySelector("textarea")?.value === "Replacement remains"
        && p.app.textContent.includes("This view shows the current record.") && posts210(rows).length === 1 && preparations210(rows).length === 8);
    }

    { const id = await seed210(); let replaced = false;
      const { p, rows } = await open210(id, async pathname => {
        if (!replaced && pathname === `/api/admin/applications/${id}`) {
          replaced = true; await fixtureRun("DELETE FROM site_applications WHERE discord_id = ?", id);
          await fixtureRun("INSERT INTO site_applications (discord_id, position, answers, status, admin_note, created_at, updated_at) VALUES (?, 'member', '{}', 'reviewing', 'New displayed application', ?, ?)", id, now, now);
        } return null;
      }); await ready210(p);
      const displayed = p.app.querySelector("textarea")?.value;
      byText(p.app, "button", "Save note")?.click(); const worded129 = await refusedChanged210(p);
      check("RT16 application replacement between preparation and final detail fails closed for covered proof fields", worded129 && saysChanged210(p) && replaced && displayed === "New displayed application" && status210(id).status === "reviewing" && status210(id).admin_note === "New displayed application" && posts210(rows).length === 1 && preparations210(rows).length === 4);
    }

    {
      const id = await seed210();
      let replaceBeforeDetail = false;
      const { p, rows } = await open210(id, async pathname => {
        if (replaceBeforeDetail && pathname === `/api/admin/applications/${id}`) {
          replaceBeforeDetail = false;
          await fixtureRun("DELETE FROM site_applications WHERE discord_id = ?", id);
          await fixtureRun("DELETE FROM site_users WHERE discord_id = ?", id);
          await siteUser(id, { global_name: "Replacement at detail read" });
          await fixtureRun("INSERT INTO site_applications (discord_id, position, answers, status, admin_note, created_at, updated_at) VALUES (?, 'member', '{}', 'submitted', 'New birth stored note', ?, ?)", id, now, now);
        }
        return null;
      });
      await ready210(p);
      p.app.querySelector("textarea").value = "Original account unsaved draft";
      replaceBeforeDetail = true;
      byText(p.app, "button", "Reload application")?.click();
      const blocked = await waitFor(() => !!byText(p.app, "button", "Open the current account"), "RT16 detail birth mismatch", 8000);
      const hidden = !p.app.querySelector("textarea") && !byText(p.app, "button", "Save note") && preparations210(rows).length === 8;
      byText(p.app, "button", "Open the current account")?.click();
      await ready210(p);
      check("RT16 a birth change between the last preparation and detail exposes no draft or decision controls until a fresh review", blocked && hidden
        && p.app.querySelector("textarea")?.value === "New birth stored note" && status210(id).admin_note === "New birth stored note"
        && preparations210(rows).length === 12 && posts210(rows).length === 0);
    }

    for (const interruption of ["navigation", "session-revocation", "sign-out"]) {
      const id = await seed210(); let release, entered = false, responseCompleted = false;
      const gate = new Promise(resolve => { release = resolve; });
      const { p, rows } = await open210(id, async pathname => {
        if (!entered && pathname.includes("/decision-target?")) { entered = true; await gate; }
        if (interruption === "sign-out" && pathname === "/auth/logout") return new Response(null, { status: 204 });
        return null;
      });
      // Existing transport hook observes completion of the actual Native request, not private client state.
      p.hold(pathname => { if (pathname.includes("/decision-target?")) responseCompleted = true; return 0; });
      const reached = await waitFor(() => entered, `RT16 held preparation before ${interruption}`);
      let genuineRevocation = true;
      try {
        if (interruption === "navigation") await p.go("#/admin");
        else if (interruption === "session-revocation") {
          const originalVersion = one("SELECT session_version FROM site_users WHERE discord_id = ?", STAFF).session_version;
          await fixtureRun("UPDATE site_users SET session_version = 2 WHERE discord_id = ?", STAFF);
          genuineRevocation = originalVersion === 1 && one("SELECT session_version FROM site_users WHERE discord_id = ?", STAFF).session_version === 2;
        } else byText(p.app, "button", "Sign out")?.click();
        release();
        const completed = await waitFor(() => responseCompleted, `RT16 actual preparation response completed after ${interruption}`, 8000);
        let signedOut = true;
        if (interruption === "session-revocation") signedOut = await waitFor(() => p.document.body.textContent.includes("You were signed out. Sign in with Discord again."), "RT16 actual Native 401 adopted as signed out before fixture restore", 8000);
        await settle(); await settle();
        check(`RT16 ${interruption} invalidates the original preparing view before details or a write`, reached && completed && genuineRevocation && signedOut && preparations210(rows).length === 1 && !rows.some(r => r.path === `/api/admin/applications/${id}`) && posts210(rows).length === 0 && !byText(p.app, "button", "Save note") && status210(id).admin_note === "Original reviewed note");
        if (!completed || !signedOut) throw new Error("RT16 original preparation did not reach its required observed outcome");
      } finally {
        release();
        // Existing original cookie is retained, not reissued; cleanup follows the observed 401, never a 100ms guess.
        if (interruption === "session-revocation") await fixtureRun("UPDATE site_users SET session_version = 1 WHERE discord_id = ?", STAFF);
      }
    }

    { const id = await seed210(); let release, entered = false;
      const gate = new Promise(resolve => { release = resolve; });
      const { p, rows } = await open210(id, async (pathname, init) => {
        if (!entered && init.method === "POST") { entered = true; await gate; } return null;
      }); await ready210(p);
      const save = byText(p.app, "button", "Save note"), deny = byText(p.app, "button", "Deny permanently");
      p.app.querySelector("textarea").value = "One pending action";
      save?.click(); save?.click(); deny?.click();
      await waitFor(() => entered, "RT16 owned pending POST");
      const once = posts210(rows).length === 1 && preparations210(rows).length === 4 && !p.document.body.querySelector("dialog") && save.disabled && deny.disabled;
      release(); await waitFor(() => status210(id).admin_note === "One pending action", "RT16 acknowledged single write");
      check("RT16 duplicate clicks and another decision while pending dispatch exactly one write", once && status210(id).admin_note === "One pending action");
    }

    { const id = await seed210(), { p, rows } = await open210(id); await ready210(p);
      byText(p.app, "button", "Deny permanently")?.click();
      await waitFor(() => !!p.document.body.querySelector("dialog"), "RT16 cancel prompt");
      const dialog = p.document.body.querySelector("dialog"); byText(dialog, "button", "Cancel")?.click();
      await waitFor(() => !p.document.body.querySelector("dialog"), "RT16 canceled prompt removed"); await settle();
      check("RT16 cancel sends no write and does not silently renew prepared targets", posts210(rows).length === 0 && preparations210(rows).length === 4 && !byText(p.app, "button", "Save note")?.disabled && one("SELECT denied FROM site_users WHERE discord_id = ?", id).denied === 0);
    }

    { const id = await seed210(); let refused = false;
      const { p, rows } = await open210(id, async (pathname, init) => {
        // Explicit transport fixture for an expired/refused answer; real token expiry is exercised by the Native backend suite.
        if (init.method === "POST") { refused = true; return new Response(JSON.stringify({ error: "original_membership_decision_held" }), { status: 409, headers: { "Content-Type": "application/json" } }); }
        return null;
      }); await ready210(p); const save = byText(p.app, "button", "Save note"); save?.click(); await refused210(p); save?.click(); await settle();
      check("RT16 an expired/refused 409 fixture spends the UI view with no automatic preparation or retry", refused && posts210(rows).length === 1 && preparations210(rows).length === 4 && save.disabled && status210(id).admin_note === "Original reviewed note");
    }

    { const id = await seed210(), { p, rows } = await open210(id); await ready210(p);
      p.drop((pathname, init) => pathname === `/api/admin/applications/${id}/status` && init.method === "POST");
      p.app.querySelector("textarea").value = "Landed but answer lost";
      const save = byText(p.app, "button", "Save note"); save?.click(); await refused210(p); save?.click(); await settle();
      check("RT16 a real landed write with lost answer is not resubmitted or automatically re-prepared", status210(id).admin_note === "Landed but answer lost" && posts210(rows).length === 1 && preparations210(rows).length === 4 && save.disabled);
      p.drop(null); byText(p.app, "button", "Reload application")?.click(); await ready210(p);
      check("RT16 explicit reload creates a fresh reviewed view after an unknown result", p.app.querySelector("textarea")?.value === "Landed but answer lost" && preparations210(rows).length === 8 && posts210(rows).length === 1 && !byText(p.app, "button", "Save note")?.disabled);
    }

    { const id = await seed210(); let changed = false;
      const { p, rows } = await open210(id, async pathname => {
        if (!changed && pathname.includes("/decision-target?route=deny&")) { changed = true; await fixtureRun("UPDATE site_applications SET status = 'reviewing', updated_at = updated_at + 1 WHERE discord_id = ?", id); } return null;
      }); await ready210(p); byText(p.app, "button", "Save note")?.click(); const worded129 = await refusedChanged210(p);
      check("RT16 mixed-state route preparations never refresh an earlier stale route at click time", worded129 && saysChanged210(p) && changed && status210(id).status === "reviewing" && posts210(rows).length === 1 && preparations210(rows).length === 4);
    }

    for (const action of ["status", "delete"]) {
      const id = await seed210();
      const { p, rows } = await open210(id, async (pathname, init) => init.method === "POST" ? new Response(JSON.stringify({ user: { id: OTHER, denied: false }, application: { status: "submitted" }, ok: false }), { status: 200, headers: { "Content-Type": "application/json" } }) : null);
      await ready210(p);
      if (action === "status") byText(p.app, "button", "Save note")?.click();
      else {
        byText(p.app, "button", "Delete their site data")?.click();
        await waitFor(() => !!p.document.body.querySelector("dialog input[type=text]"), "RT16 malformed delete receipt confirmation");
        const dialog = p.document.body.querySelector("dialog"), typed = dialog?.querySelector("input[type=text]");
        if (typed) { typed.value = "DELETE"; fire(typed, "input"); byText(dialog, "button", "Delete their data")?.click(); }
      }
      await refused210(p);
      check(`RT16 readable wrong 2xx ${action} receipt fixture cannot announce success or renew authority`, posts210(rows).length === 1 && preparations210(rows).length === 4 && status210(id).admin_note === "Original reviewed note" && p.location.hash === `#/admin/applications/${id}` && byText(p.app, "button", "Save note")?.disabled);
    }

    { const id = await seed210(), { p, rows } = await open210(id); await ready210(p);
      byText(p.app, "button", "Deny permanently")?.click();
      await waitFor(() => !!p.document.body.querySelector("dialog textarea"), "RT16 pending modal before navigation");
      const dialog = p.document.body.querySelector("dialog"); await p.go("#/admin");
      if (dialog?.querySelector("textarea")) { dialog.querySelector("textarea").value = "A late old-view confirmation"; byText(dialog, "button", "Deny permanently")?.click(); }
      await new Promise(resolve => setTimeout(resolve, 100));
      check("RT16 navigation before an old confirmation resolves prevents its write and late UI effects", posts210(rows).length === 0 && preparations210(rows).length === 4 && one("SELECT denied FROM site_users WHERE discord_id = ?", id).denied === 0 && p.location.hash === "#/admin");
    }

    { const id = await seed210(), { p, rows } = await open210(id); await ready210(p);
      p.hold((pathname, init) => pathname === `/api/admin/applications/${id}/status` && init.method === "POST" ? 150 : 0);
      p.app.querySelector("textarea").value = "Already dispatched before leaving"; byText(p.app, "button", "Save note")?.click();
      await waitFor(() => status210(id).admin_note === "Already dispatched before leaving", "RT16 actual landed write before held answer");
      await p.go("#/admin"); await new Promise(resolve => setTimeout(resolve, 200));
      check("RT16 a dispatched write may land but its late answer cannot toast, redraw, navigate or prepare a replacement view", status210(id).admin_note === "Already dispatched before leaving" && posts210(rows).length === 1 && preparations210(rows).length === 4 && rows.filter(r => r.path === `/api/admin/applications/${id}`).length === 1 && p.location.hash === "#/admin" && !p.document.body.textContent.includes("Marked submitted."));
    }
  }

  console.log("\n== .217 owned admin reads and accessible confirmations ==");
  {
    const p = await openPage(STAFF);
    await p.go('#/admin/votes');
    await waitFor(() => p.app.querySelector('input[type="checkbox"]'), 'admin vote filters');
    const originalFilter = p.app.querySelector('input[type="checkbox"]');
    let release, boardRead = 0;
    const older = new Promise(resolve => { release = resolve; });
    p.intercept(async pathname => {
      if (pathname.startsWith('/api/admin/board?')) {
        const n = ++boardRead; if (n === 1) await older;
        return new Response(JSON.stringify({roles:[{key:'member',label:n === 1 ? 'Older held tally' : 'Newer settled tally',top:[],applicants:0,voters:0}]}));
      }
      if (pathname.startsWith('/api/admin/votes?')) return new Response(JSON.stringify({ballots:[]}));
    });
    originalFilter.checked = true; fire(originalFilter, 'change');
    originalFilter.checked = false; fire(originalFilter, 'change');
    await waitFor(() => p.app.textContent.includes('Newer settled tally'), 'newer admin tally');
    release(); await new Promise(resolve => setTimeout(resolve, 40));
    check('.217 late older vote-list read cannot overwrite the latest filter result', boardRead === 2 && p.app.textContent.includes('Newer settled tally') && !p.app.textContent.includes('Older held tally'));
    p.intercept(pathname => pathname.startsWith('/api/admin/') ? new Response('{}',{status:503}) : undefined);
    fire(p.app.querySelector('input[type="checkbox"]'), 'change');
    await waitFor(() => p.app.textContent.includes('Refresh this view'), 'owned admin read error');
    check('.217 current admin read failures expose an attended refresh without an unhandled rejection', p.app.querySelector('[role="alert"]')?.textContent.includes('could not be loaded'));
    p.intercept(null); byText(p.app, 'button', 'Refresh this view').click();
    await waitFor(() => p.app.querySelector('input[type="checkbox"]'), 'manual tally refresh');
    check('.217 manual refresh performs a fresh current read', !p.app.textContent.includes('Refresh this view'));
    for (const hash of ['#/admin/votes/raid_leader_na', '#/admin/names']) {
      p.intercept(pathname => pathname.startsWith('/api/admin/') ? new Response('{}',{status:503}) : undefined);
      await p.go(hash); await waitFor(() => p.app.textContent.includes('Refresh this view'), 'role/name failure');
      check('.217 ' + hash + ' has a visible read failure and manual refresh', !!p.app.querySelector('[role="alert"]'));
      p.intercept(null); byText(p.app, 'button', 'Refresh this view').click();
      await waitFor(() => !p.app.textContent.includes('Refresh this view') && !p.app.textContent.includes('Loading…'), 'role/name refresh');
    }
    await p.go('#/admin/names');
    byText(p.app, 'button', 'Queue every approved name now')?.click();
    await waitFor(() => !!p.document.body.querySelector('dialog'), 'safe confirmation');
    const dialog = p.document.body.querySelector('dialog'), description = p.document.getElementById(dialog.getAttribute('aria-describedby'));
    check('.217 confirmation consequence is associated and Cancel has initial focus', !!description?.textContent && p.document.activeElement === byText(dialog,'button','Cancel'));
    byText(dialog,'button','Cancel').click();
  }
  {
    const plain = new Element('input'); plain.setAttribute('type','checkbox');
    check('.217 fixture uses the real unquoted CSS type selector semantics', !plain.matches('input[type=text]') && plain.matches('input[type=checkbox]'));
    const p = await openPage(STAFF); await p.go('#/admin/news');
    await waitFor(() => !!p.app.querySelector('[data-field="news-title"]'), 'news field help');
    const field = p.app.querySelector('[data-field="news-title"]'), input = field.querySelector('input');
    check('.217 ordinary form help and error text are both associated with their control', input.getAttribute('aria-describedby').split(' ').length === 2 && input.getAttribute('aria-describedby').split(' ').every(id => !!p.document.getElementById(id)) && input.getAttribute('aria-invalid') === 'false');
    const fresh = '300000000000000217'; await siteUser(fresh);
    const member = await openPage(fresh); await member.go('#/apply');
    const ackBox = member.app.querySelector('[data-field="ack"]'), ack = ackBox?.querySelector('input');
    fire(member.app.querySelector('form'), 'submit');
    await waitFor(() => ack?.getAttribute('aria-invalid') === 'true', 'application error state');
    check('.217 actual application validation marks its associated control invalid', ack?.getAttribute('aria-invalid') === 'true');
    ack.checked = true;
    member.intercept((pathname,init) => pathname === '/api/application' && init.method === 'PUT' ? new Response(JSON.stringify({error:'invalid',field:'class',message:'Choose a class.'}),{status:400}) : undefined);
    fire(member.app.querySelector('form'), 'submit');
    await waitFor(() => member.app.querySelector('[data-field="class"]')?.classList.contains('invalid'), 'next application field error');
    check('.217 replacing an error clears the previous aria-invalid state', ack.getAttribute('aria-invalid') === 'false' && member.app.querySelector('[data-field="class"] select')?.getAttribute('aria-invalid') === 'true');
  }

  console.log(`\n${ok}/${n} passed`);
  process.exit(ok === n ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
