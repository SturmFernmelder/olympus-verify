/* Olympus guild site: the page script (build .46). Plain JavaScript, no libraries, nothing loaded from elsewhere.
   Everything a person typed is put on the page with textContent (the h() helper below); there is no innerHTML.
   The Worker validates every save again, so nothing here is trusted. */
(() => {
  "use strict";

  const BOOT = (() => {
    try { return JSON.parse(document.getElementById("boot").textContent || "{}"); } catch { return {}; }
  })();
  const S = Object.assign({ signedIn: false, meta: null, settings: null }, BOOT);
  let decisionActorRevision = 0; // Invalidate a prepared admin view before sign-out transport.
  const skew = BOOT.now ? BOOT.now * 1000 - Date.now() : 0; // the server's clock drives every countdown
  const nowMs = () => Date.now() + skew;
  const nowSec = () => Math.floor(nowMs() / 1000);
  const app = document.getElementById("app");
  let timers = [];
  let disposeTool = null;
  let navigationGuard = null;
  let disposeGovernancePrint = null;
  let disposeOrganization = null;
  let disposeSeatsNotice = null;
  let disposeArmyCapacity = null;
  const appointmentReaders = new Set(); // View disposers only; never a cross-route identity cache.
  let appointmentPendingRead = null; // Same-view in-flight collection only; no resolved identity cache.
  const dirtyKeys = new Set(); // forms on the page with unsaved changes
  const PICK_KEY = "olympus.pick"; // sessionStorage: the role "Sign in to apply" was pressed for (see the end)
  let gameCursor = true;
  try { gameCursor = sessionStorage.getItem("olympus.gameCursor") !== "off"; } catch { /* A blocked preference store keeps native CSS fallbacks. */ }
  document.documentElement.setAttribute("data-game-cursor", gameCursor ? "on" : "off");

  // ---------------------------------------------------------------- DOM
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === "class") el.className = v;
        else if (k === "text") el.textContent = v;
        else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
        else if (k === "value") el.value = v;
        else if (k === "checked") el.checked = !!v;
        else if (k === "selected") el.selected = !!v;
        else if (k === "disabled") el.disabled = !!v;
        else if (k === "hidden") el.hidden = !!v;
        else if (k === "href" || k === "src") {
          const s = String(v);
          // Links point here, at a fragment, or at https. .112: images load from this site only (the official game art and
          // the crest), never from another host: an img src must be a root-relative path.
          if (k === "src" ? /^\/(?!\/)/.test(s) : /^(#|\/(?!\/)|https:\/\/)/.test(s)) el.setAttribute(k, s);
        } else el.setAttribute(k, v === true ? "" : String(v));
      }
    }
    add(el, kids);
    return el;
  }
  function add(el, kids) {
    for (const k of Array.isArray(kids) ? kids.flat(9) : [kids]) {
      if (k === null || k === undefined || k === false || k === "") continue;
      el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
    }
    return el;
  }
  const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

  // ---------------------------------------------------------------- the game's art
  const art = (name) => `/static/wow/${name}.png`;
  const icon = (name, cls = "", alt = "") => h("img", { class: "ico" + (cls ? " " + cls : ""), src: art(name), alt, width: "32", height: "32" });
  const classIcon = (key, cls = "s") => (M().classes.some((c) => c.key === key) ? icon("class-" + key, cls) : null);
  const roleIcon = (key) => h("img", { class: "role-ico", src: art("role-" + ({ tank: "tank", healer: "healer", dps: "dps" }[key] || "flex")), alt: "", width: "24", height: "24" });
  /** Display official client imagery for an account; identity/session/API avatar data is unchanged. */
  const accountArt = (person = {}) => {
    const key = person.class || person.classKey || person.mainClass;
    return art(M().classes.some((c) => c.key === key) ? "class-" + key : "pos-member");
  };
  const discordIdentity = (person = {}) => {
    const display = person.nick || person.displayName || person.username || "";
    return person.username && person.username.trim().toLowerCase() !== display.trim().toLowerCase() ? `${display} (${person.username})` : display;
  };
  // Owner directive, 23 Oct 2026: authenticated applicant, directory and account-search portraits use the
  // same closed Discord CDN guard as one's own chrome. Keep class art beside applicant portraits and never
  // accept an arbitrary image host. Missing, failed or unrecognised pictures retain the local fallback.
  // .114 (Viktor, 2 Oct 2026): the original exception to "images from this site only": the signed-in member's own Discord picture
  // in their own header and welcome panel. Only an avatar address on Discord's picture host passes (the Worker's avatarUrl: a profile picture, a
  // server picture or Discord's default one; the page's CSP allows that host and no other). Anything else, or a picture that
  // fails to load, shows the official Member icon. Set with setAttribute here on purpose: h() keeps its root-relative rule for
  // other image attributes on the site; recommendation results now use the same closed CDN guard.
  const DISCORD_AVATAR = /^https:\/\/cdn\.discordapp\.com\/(?:avatars\/\d{17,20}\/(?:a_)?[0-9a-f]{32}\.png\?size=64|guilds\/\d{17,20}\/users\/\d{17,20}\/avatars\/(?:a_)?[0-9a-f]{32}\.png\?size=64|embed\/avatars\/[0-5]\.png)$/;
  function discordAvatar(user, attributes = {}) {
    const fallback = art("pos-member");
    const img = h("img", { ...attributes, src: fallback, alt: "", referrerpolicy: "no-referrer", title: "Discord portrait unavailable or not shared" });
    const url = user && typeof user.avatarUrl === "string" ? user.avatarUrl : "";
    if (DISCORD_AVATAR.test(url)) {
      img.addEventListener("error", () => { if (img.getAttribute("src") !== fallback) img.setAttribute("src", fallback); });
      img.setAttribute("src", url);
      img.removeAttribute("title");
    }
    return img;
  }
  function ownAvatar(user) { return discordAvatar(user); }
  /** The icon for a position or role key: Class Lead shows its class, NA and EU raid roles share one. */
  function posIcon(key, cls = "") {
    if (key.startsWith("class_lead:")) return M().classes.some((c) => c.key === key.slice(11)) ? icon("class-" + key.slice(11), cls) : icon("pos-unknown", cls);
    const office = (M().appointments || []).find(item => item.key === key);
    if (office && /^office_[0-9]{2,3}$/.test(key)) return icon("pos-" + (office.tier === "leader" ? "guild_master" : office.tier === "high_council" ? "co_gm" : office.tier === "officer_corps" ? "officer" : "community"), cls);
    if (office && /^rank_[a-z_]+$/.test(key)) { const rank = key.slice(5); return icon("pos-" + ({guild_master:"guild_master",high_council:"co_gm",treasurer:"treasurer",officer:"officer",officer_alt:"officer",raid_leader:"raid_leader",veteran:"raider",raider:"raider",member:"member",alt:"member",initiate:"member"}[rank] || "unknown"), cls); }
    const base = key.replace(/_(na|eu)$/, "");
    return icon("pos-" + (["co_gm", "guild_master", "officer", "raid_leader", "raid_assist", "class_lead", "recruitment", "community", "leveling", "pvp_leader", "liaison", "loot_council", "treasurer", "professions", "moderator", "raider", "pvp_team", "member"].includes(base) ? base : "unknown"), cls);
  }

  // ---------------------------------------------------------------- formatting
  const DT = (opts) => new Intl.DateTimeFormat(undefined, opts);
  const serverDate394 = new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",weekday:"short",month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
  const serverLabel394 = t => "Server · " + serverDate394.format(new Date(t*1000));
  const fmtDateTime = (t) => (t ? DT({ weekday: "short", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(t * 1000)) : "—");
  const fmtDay = (t) => (t ? DT({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(t * 1000)) : "—");
  const fmtShort = (t) => (t ? DT({ day: "numeric", month: "short", year: "numeric" }).format(new Date(t * 1000)) : "—");
  // .210: a date-only value is stored as 00:00 UTC; shown in the viewer's zone it read a day early across the Americas.
  const fmtDayUtc = (t) => (t ? DT({ weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(t * 1000)) : "—");
  const fmtShortUtc = (t) => (t ? DT({ day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(t * 1000)) : "—");
  const fmtPacific = (t, withTime = true) =>
    new Intl.DateTimeFormat("en-US", Object.assign({ timeZone: "America/Los_Angeles", weekday: "short", month: "short", day: "numeric" }, withTime ? { hour: "numeric", minute: "2-digit", timeZoneName: "short" } : {})).format(new Date(t * 1000));
  function ago(t) {
    if (!t) return "never";
    const d = nowSec() - t;
    if (d < 60) return "just now";
    if (d < 3600) return Math.floor(d / 60) + " min ago";
    if (d < 86400) return Math.floor(d / 3600) + " h ago";
    if (d < 86400 * 60) return plural(Math.floor(d / 86400), "day") + " ago";
    return fmtShort(t);
  }
  const days = (t) => (t ? Math.floor((nowSec() - t) / 86400) : null);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;
  const listText = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
  const M = () => S.meta || { positions: [], classes: [], roles: [], regions: [], hours: [], voice: [], questions: [], professions: [], ballots: [], limits: {}, avail: { reference: 0, prime: { na: [], eu: [], min: 3 } } };

  // .199: one statutory bridge, served by the same catalogue as server validation.
  const ranks199 = () => M().rankHierarchy || [];
  const tracks199 = () => M().applicationTracks || [];
  const offices199 = () => M().appointments || [];
  const office199 = key => offices199().find(row => row.key === key);
  const track199 = id => tracks199().find(row => row.id === id);
  // .200: presentation and new Patron requests are paused unless an admin explicitly enables them.
  const royalWritsVisible200 = () => S.settings?.royalWritsOn === true;
  // CL2-126 (Evergreen 12 Nov 2026): the ordinary scheduled jobs run on wrangler.toml's "*/15 * * * *" cron; copy that
  // names the interval reads it from here. (The every-minute cron serves only the attended reset minute.)
  const SCHEDULER_MINUTES = 15;
  // Membership-form adapters never turn separate artisan offices into one seat.
  const applicationLeadershipSeat199 = row => (row?.historicalApplicationEligible === true || !!row?.applicationEligible) && ["officer", "high_council"].includes(row.applicationTrack);
  const applicationSeatKeys199 = key => { const row = office199(key); return applicationLeadershipSeat199(row) ? row.applicationRoleKeys || [] : []; };
  const applicationParent199 = key => offices199().find(row => /^office_\d{2,3}$/.test(row.key) && applicationLeadershipSeat199(row) && (row.applicationRoleKeys || []).includes(key));
  function displayHolder(key) {
    const assignments = S.settings?.appointed || {};
    const read = k => Object.prototype.hasOwnProperty.call(assignments, k) ? assignments[k] : "";
    const parent = applicationParent199(key), keys = applicationSeatKeys199(key);
    const value = read(key) || (parent && parent.key !== key ? read(parent.key) : "") || (keys.length && !keys.includes(key) && keys.every(k => read(k)) ? (keys.length === 1 ? read(keys[0]) : "All related seats filled") : "") || (key === "treasurer" ? read("office_86") : key === "office_86" ? read("treasurer") : key === "co_gm" ? read("office_19") : key === "office_19" ? read("co_gm") : "");
    if (!value) return "";
    if (!S.signedIn || S.denied || !communityReader()) return "Filled; identity unavailable";
    if (appointmentPointer(value)) return "Appointed member";
    return typeof value === "string" && value.length <= 40 && !/[\u0000-\u001f\u007f<>]/.test(value) && !/^[0-9]{17,20}$/.test(value.trim()) ? value : "Name withheld";
  }
  const nativeRankDisplayName = (slot, name) => slot === 0 ? "Leader (Guild Master)" : name;
  const guildDisplayName229 = name => typeof name === 'string' && /^Olympus(?: I| PRIME)?$/i.test(name) ? 'OLYMPUS PRIME' : name;
  // Evergreen 12 Nov 2026 (CL2-310, CL2-197): rank and slot appear once, in this badge, as "Rank 8 Member · Slot 7 · Title IV";
  // the tier is already the section heading.
  const rankSlotText1112 = row => `Rank ${row.nativeRankOrdinal} ${nativeRankDisplayName(row.nativeSlot, row.nativeRankName)} · Slot ${row.nativeSlot}`;
  function officeBadge199(row) {
    return row?.nativeRankOrdinal ? h("span", { class: "badge rank-office199", text: `${rankSlotText1112(row)} · Title ${(row.codexTitles || []).join(" / ")}` }) : null;
  }
  // Evergreen 12 Nov 2026 (CL2-034, CL2-036): the directory serves the directive's six catalogue groups in page order and one
  // eligibility value per family, computed from the Worker's own application checks. Every role surface reads them here.
  const ELIGIBILITY_LABELS_1112 = Object.freeze({ open_application: "Applications accepted", reserved_seat: "Reserved leadership seat", appointed: "Appointed",
    activity: "Optional activity", standing: "Standing", gold_writ: "Gold Writ" });
  function catalogGroups1112(directory) {
    const groups = directory?.groups;
    if (!Array.isArray(groups) || groups.length !== 6) return null;
    const byKey = new Map(directory.families.map(family => [family.key, family]));
    const sections = groups.map(group => ({ key: group.key, label: group.label, families: (group.familyKeys || []).map(key => byKey.get(key)).filter(Boolean) }));
    return sections.reduce((n, group) => n + group.families.length, 0) === directory.families.length ? sections : null;
  }
  const familyOf1112 = (directory, key) => directory?.families.find(family => family.key === directory.keyToFamily[key] || family.key === key) || null;
  const familyEligibility1112 = family => {
    if (family?.eligibility === "open_application") {
      if (family.key !== "member") return "Officer review";
      if (S.settings?.applicationsOpen === false) return "Applications closed";
    }
    return ELIGIBILITY_LABELS_1112[family?.eligibility] || ELIGIBILITY_LABELS_1112.standing;
  };
  // Evergreen 12 Nov 2026 (CL2-035): one See-also strip for a role key, used on role cards, Rosetta rows, chart panels and vote plaques.
  // Each link lands on its own target: the role card, the chart office, the governing Title, the Rosetta row, the rank planner
  // slot (site admins), the vote board and the application track.
  function seeAlso1112({ family = null, officeKey = "", nodeId = "", titles = [], slot = null, ballotKey = "", intent = null, omit = [] } = {}) {
    const skip = new Set(omit), links = [];
    if (family && !skip.has("role")) links.push(h("a", { href: "#/roles/" + encodeURIComponent(family.key), text: "Role guide" }));
    if ((officeKey || nodeId) && !skip.has("organization")) links.push(h("a", { href: "#/organization/" + encodeURIComponent(officeKey || nodeId), text: "Organization chart" }));
    for (const title of titles) if (governanceTitleRoutes228[title]) links.push(titleLink228(title));
    if (Number.isInteger(slot) && !skip.has("rosetta")) links.push(h("a", { href: "#/roles/rosetta-rank-" + (slot + 1), text: "Rosetta Stone · Rank " + (slot + 1) }));
    if (Number.isInteger(slot) && !skip.has("planner")) { const planner = rankPlannerLink228(slot); if (planner) links.push(planner); }
    if (S.user?.canVote && ballotKey && !skip.has("vote")) links.push(h("a", { href: "#/vote/" + encodeURIComponent(ballotKey), text: "Vote board" }));
    if (intent?.applicationTrack === "member" && !skip.has("apply")) links.push(h("a", { href: "#/apply", text: "Apply for membership" }));
    // The strip is a row of standalone links, so each gets a 44 px target (app.css is outside this lane; CSSOM styles pass the CSP).
    for (const link of links) targetSize1112(link);
    return links.length ? h("div", { class: "role-reference-links228 role-see-also1112", role: "group", "aria-label": "See also" }, h("span", { class: "small muted", text: "See also:" }), ...links) : null;
  }
  function targetSize1112(el) { el.style.display = "inline-flex"; el.style.alignItems = "center"; el.style.minHeight = "44px"; return el; }
  // A short in-page jump list. Buttons scroll without changing the route, so the hash router is not re-entered.
  // INT-GOV-1 (CL2-100, 12 Nov 2026): a page's one contents list is a nav landmark; a list repeated per chapter or card
  // passes groupLabel and becomes a labelled group, so screen readers keep one landmark per page.
  function jumpList1112(items, groupLabel) {
    const shown = items.filter(item => item && item.target);
    if (shown.length < 3) return null;
    return h(groupLabel ? "div" : "nav", { class: "governance-quicklinks page-jump-list1112", ...(groupLabel ? { role: "group" } : {}), "aria-label": groupLabel || "On this page" }, h("span", { class: "small muted", text: "On this page:" }),
      ...shown.map(item => targetSize1112(h("button", { type: "button", class: "btn small", text: item.label, onclick: () => {
        for (let node = item.target; node; node = node.parentElement) if (node.tagName === "DETAILS") node.open = true;
        if (!item.target.hasAttribute("tabindex")) item.target.setAttribute("tabindex", "-1");
        scrollToSection(item.target); item.target.focus({ preventScroll: true });
      } }))));
  }
  function applicationBadges199(intent) {
    const t = track199(intent?.applicationTrack), o = office199(intent?.targetOffice);
    if (!t || (intent.targetOffice && (!o || o.applicationTrack !== t.id))) return null;
    const role = o?.key || { member: "member", raider: "raider", artisan: "artisan", officer: "officer", high_council: "high_council", patron: "tithe" }[t.id];
    return h("div", { class: "role-tags application-intent199", "data-application-track": t.id }, h("span", { class: "badge blue", text: t.label }), o ? h("span", { class: "badge", "data-target-office": o.key, text: o.applicationLabel || o.label }) : null,
      o?.councilSeat ? h("span", {class:"small muted application-reporting218", text:o.ministry + " · Council portfolio: " + o.councilSeat}) : null,
      role ? h("a", { class: "role-guide-link1112", href: "#/roles/" + encodeURIComponent(role), text: "Role guide" }) : null);
  }
  function goldBanner199() {
    const policy = M().royalWritPolicy || {};
    return noticeBox("info", "pos-treasurer", h("p", { class: "gold-policy199", text: policy.banner || "100% World of Warcraft: Forever in-game gold only, via in-game mail or trade to Fern Melder. Zero real-world money, USD, Twitch subscriptions or crypto. All addons remain free. Blizzard policy, officer review and Discord Trust & Safety rules apply." }));
  }
  function writsPanel199(page, { checklist = false, keys = null } = {}) {
    if (!royalWritsVisible200()) return null;
    const policy = M().royalWritPolicy || {}, rows = (M().royalWrits || []).filter(row => keys ? keys.includes(row.key) : ["roles", "governance", "community/workshop", "vote", "news", "admin"].includes(page) || (row.pages || []).includes(page));
    const ordinary = rows.filter(row => !row.activation), proposals = rows.filter(row => row.activation);
    // CL2-291 (owner ruling, 13 Nov 2026): a paused statutory proposal shows its status verbatim and only a proposed price.
    const price = row => row.goldMin === 0 && row.goldMax === 0 ? (row.status ? "No price set" : "In-game gold quote required") : (row.status ? "Proposed price: " : "") + `${row.goldMin}${row.goldMax === row.goldMin ? "" : "–" + row.goldMax}g`;
    const card = row => h("article", { class: "card writ199", "data-writ-key": row.key, ...(row.activation ? {"data-writ-activation": row.activation} : {}) },
      // The status is a wrapping line, not a one-line badge, so the long label fits a 320 px card.
      h("h3", { text: row.label }), row.status ? h("p", { class: "small" }, "Status: ", h("strong", { "data-writ-status": "paused", text: row.status })) : row.activation ? h("span", {class:"badge",text:"Proposal · not active"}) : null,
      h("p", null, h("strong", { text: price(row) }), " · ", row.term),
      h("p", { text: row.outcome }), h("p", { class: "muted small", text: row.limits }));
    return h("section", { class: "royal-writs199", "data-royal-writ-page": page }, goldBanner199(),
      h("details", { class: "card", open: checklist }, h("summary", { text: checklist ? "Stockades Appeals & Royal Pardons — operator reference" : "Schedule of Royal Writs, Indulgences & Guild Services" }),
        h("p", { class: "muted small", text: policy.review }),
        h("p", { class: "muted small royal-policy218", text: policy.compliance }),
        ordinary.length ? h("div", { class: "roles-grid" }, ordinary.map(card)) : null,
        proposals.length ? h("details", {class:"royal-proposals218"}, h("summary", {text:"Proposals · not active"}),
          h("p", {class:"muted small",text:"These entries remain disabled and contribute zero forecast revenue. The display switch does not approve or activate them."}),
          h("div", {class:"roles-grid"}, proposals.map(card))) : null,
        h("p", { class: "muted small", text: policy.dispatch }), h("p", { class: "muted small", text: policy.consent }),
        checklist ? h("div", { class: "stockades-checklist199" }, h("h3", { text: "Manual case checklist" }), h("p", { text: policy.stockadesStatus }), h("ol", null, (M().stockadesChecklist || []).map(step => h("li", { text: typeof step === "string" ? step : step.text || step.label || step.action })))) : null,
        h("a", { href: "#/governance", text: "Read Titles II–V and the governing review procedure" })));
  }
  function hierarchyPanel199() {
    const directory = roleDirectory203();
    return frame("Olympus ranks", h("a", { class: "btn small", href: "#/roles/rosetta-stone", text: "Open the Rosetta Stone" }),
      h("a", { class: "btn small", href: "#/organization/alliance-overview", text: "Explore the Alliance organization" }),
      h("p", { text: "Leader and High Council govern; the Officer Corps administers; members and specialists build the guild. Co-Guild Master and Treasurer are appointments, not extra native ranks." }),
      directory ? h("ol", { class: "role-ranks203" }, directory.ranks.map(rank => {
        const source = offices199().find(row => row.group === "native" && row.nativeSlot === rank.nativeSlot);
        return h("li", null, h("a", { href: "#/roles/" + encodeURIComponent(rank.familyKey), "data-rank-family203": rank.familyKey, "data-native-slot": String(rank.nativeSlot) },
          posIcon(source?.key || familyPrimary203(directory,rank.familyKey),"s"), h("span", { class: "role-rank-number203", text: String(rank.nativeRankOrdinal) }), h("span", { text: nativeRankDisplayName(rank.nativeSlot, rank.label) }),
          // CL2-197: the game slot sits in the one ladder instead of a second "technical metadata" list.
          h("small", { class: "role-rank-slot1112", text: "Slot " + rank.nativeSlot })));
      })) : h("p", { class: "muted", text: "The linked rank directory is unavailable. No rank or appointment has been changed." }),
      directory ? h("p", { class: "small muted", text: "Slots are the game's zero-based rank positions; the in-game name for slot 0 is Guild Master." }) : null);
  }
  const governanceTitleRoutes228 = Object.freeze({
    I: "title-i-the-sovereign-royal-decrees",
    II: "title-ii-the-high-council-co-guild-master-privy-court",
    III: "title-iii-the-imperial-treasury-guild-bank-tithe-ledger",
    IV: "title-iv-the-grand-alliance-concordat",
    V: "title-v-the-guild-workshop-artisans-charter-and-the-heralds-accord"
  });
  const councilFamilyOrder228 = directory => new Map(["leader", ...directory.councilOrder].map((key, index) => [key, index]));
  const compareCouncilFamilies228 = order => (a, b) => (order.get(a.key) ?? order.size) - (order.get(b.key) ?? order.size);
  const titleLink228 = title => h("a", { href: "#/governance/" + governanceTitleRoutes228[title], text: "Title " + title });
  const rankPlannerLink228 = slot => S.user?.isAdmin === true
    ? h("a", { href: "#/admin/ranks/" + (slot + 1), text: "Rank planner · Rank " + (slot + 1) }) : null;
  // CL2-035: role cards and their drawers use the shared See-also strip (organization, Titles, Rosetta row, planner, vote).
  function roleReferenceLinks228(office, fallback, ballotKey, family = null) {
    return seeAlso1112({ officeKey: office?.key || fallback, titles: office?.codexTitles || ["IV"], slot: Number.isInteger(office?.nativeSlot) ? office.nativeSlot : null, ballotKey, family, omit: ["role"] });
  }
  // Evergreen 12 Nov 2026 (CL2-046, CL2-199): the access column follows the .233 one-role-per-rank model served from
  // CANONICAL_RANKS233; each role family appears once per rank, in catalogue order, with its other titles inline.
  function rosettaPanel199(open = false) {
    const directory = roleDirectory203(), discord = M().rankDiscordRoles1112;
    const rankRoles = Array.isArray(discord?.ranks) && discord.ranks.length === 10 ? discord.ranks : null;
    const headings = ["In-Game Rank Number & Name", "Tier & Statutory Codex Title", "Organization Department & Branch Offices", "Discord Role & Portal Access", "How to Attain It"];
    const familyOrder = new Map((directory?.families || []).map((family, index) => [family.key, index]));
    const targetSlot = target => Number.isInteger(office199(target.targetOffice)?.nativeSlot) ? office199(target.targetOffice).nativeSlot : null;
    return h("details", { class: "card rosetta199", id: "role-rosetta-stone", tabindex: "-1", open }, h("summary", { text: "Olympus Role & Rank Rosetta Stone" }),
      h("p", { text: "Each in-game rank, the offices associated with it, its Discord role and how to reach it. The office register has 103 offices and 139 assignment keys; with Guild Member, Raider and PvP Team, the role directory groups those 142 records into " + (directory?.families.length || "its") + " role families. A listing or an application grants no office, rank, Discord role or access." }),
      h("table", { class: "rosetta-table199" }, h("thead", null, h("tr", null, headings.map(text => h("th", { scope: "col", text })))), h("tbody", null, ranks199().map(rank => {
        const rows = offices199().filter(row => row.nativeSlot === rank.nativeSlot), tiers = [...new Set(rows.map(row => row.tierLabel))], titleOrder = ["I", "II", "III", "IV", "V"], titles = [...new Set(rows.flatMap(row => row.codexTitles || []))].sort((a,b) => titleOrder.indexOf(a) - titleOrder.indexOf(b));
        const familyKey = directory?.ranks[rank.nativeSlot]?.familyKey;
        const rankLabel = "Rank " + rank.nativeRankOrdinal + " " + nativeRankDisplayName(rank.nativeSlot, rank.name);
        const byFamily = new Map();
        for (const row of rows) {
          const key = directory?.keyToFamily[row.key] || row.key;
          if (!byFamily.has(key)) byFamily.set(key, []);
          byFamily.get(key).push(row);
        }
        const familyRows = [...byFamily.entries()].sort((a, b) => (familyOrder.get(a[0]) ?? 1e3) - (familyOrder.get(b[0]) ?? 1e3));
        const role = rankRoles?.[rank.nativeSlot];
        const opens = (directory?.families || []).flatMap(family => (family.applicationTargets || []).filter(target => (target.targetOffice ? targetSlot(target) : family.nativeSlot) === rank.nativeSlot)
          .map(target => ({ family, target })));
        const cells = [h("div", { class: "role-reference-links228" },
          familyKey ? h("a", { href: "#/roles/" + encodeURIComponent(familyKey), text: rankLabel }) : h("strong", { text: rankLabel }),
          h("small", { text: "Slot " + rank.nativeSlot }), rankPlannerLink228(rank.nativeSlot)), h("div", null, tiers.join(" / "),
          h("div", { class: "role-reference-links228" }, ...titles.map(titleLink228))),
          h("details", null, h("summary", { text: `${familyRows.length} role families · ${rows.length} office keys` }), h("ul", null, familyRows.map(([key, own]) => {
            const family = directory?.families.find(item => item.key === key);
            const label = family?.label || own[0].applicationLabel || own[0].label;
            // RC-199 (round 3, 12 Nov 2026): one family heading per rank, and under it every stored key keeps its own labelled
            // register link with its department and reporting line, as the live build listed them per key (Codex's narrowing).
            return h("li", { "data-rosetta-family1112": key }, family ? h("a", { href: "#/roles/" + encodeURIComponent(family.key), text: label }) : h("strong", { text: label }),
              h("ul", null, own.map(row => { const reporting = roleReporting218(row, family, {includeMinistry:false});
                return h("li", { "data-rosetta-key1112": row.key }, h("a", { href: "#/organization/" + encodeURIComponent(row.key), text: row.applicationLabel || row.label }),
                  // Round 4 (13 Nov 2026): the scope is its own span so phones can put it under the 44 px link.
                  h("span", { class: "rosetta-key-scope1112" }, h("span", { class: "rosetta-sep1112", "aria-hidden": "true", text: " · " }), row.ministry || row.department, reporting ? " · " + reporting : "")); })));
          }))),
          h("p", { class: "rosetta-access1112" }, role ? h("strong", { text: role.roleName }) : h("span", { class: "muted", text: "Discord role unavailable" }),
            role?.granted === "verified_alt" ? " · given from the verified-alt record, not from the in-game rank." : role ? " · follows this rank on the verified roster." : "",
            role?.treasuryPlan ? h("span", { class: "small", text: " Opens the officer Treasury plan." }) : null),
          h("p", null, opens.some(({target}) => target.applicationTrack === "member")
            ? h("a", {href:"#/apply",text:"Apply for membership"})
            : rank.nativeSlot < 5 ? "Reserved appointment." : "Through officer review.")];
        return h("tr", { "data-rank-crosswalk": String(rank.nativeRankOrdinal), id: "rosetta-rank-" + rank.nativeRankOrdinal, tabindex: "-1" }, cells.map((cell, i) => h("td", { "data-column": headings[i] }, cell)));
      }))),
      h("p", { class: "small muted rosetta-note1112", text: "One Discord role per rank. The officer Treasury plan opens for Ranks 1–5, read from the latest verified roster or the matching Discord rank role, for published Co-Guild Master and Treasurer appointments, and for site admins. "
        + (discord?.branchRoles?.length ? "Branch Guild Masters and branch officers have their own roles: " + discord.branchRoles.join(" and ") + ". " : "")
        + "Cosmetic Tithe tiers and the Broadcaster / Stream Shield choice are separate from rank." }));
  }
  function officeTierPanels199() {
    return [["leader", "Leader & Royal Appointments"], ["high_council", "High Council Roles"], ["officer_corps", "Officer Corps Roles"], ["member_specialist", "Member & Specialist Roles"]].map(([tier, label]) => frame(label, null,
      h("div", { class: "roles-grid" }, offices199().filter(row => row.tier === tier).map(row => {
        const holder = displayHolder(row.key), available = row.applicationEligible && !row.reservedSeat201 && !holder && S.settings?.applicationsOpen !== false;
        return h("article", { class: "card office-seat199", "data-office-key": row.key }, h("h3", { text: row.applicationLabel || row.label }), officeBadge199(row),
          h("p", { class: "muted small", text: row.department }), holder ? h("p", null, appointmentLabelNode(row.key, holder, false, true)) : h("p", { class: "muted small", text: "No appointment recorded here; availability requires current leadership review." }),
          row.aliasOf ? h("p", { class: "muted small", text: `Assignment alias of ${row.aliasOf}; no additional native-rank slot.` }) : null,
          row.reservedSeat201 ? h("p", { class: "reserved-explanation201", text: "Reserved appointment — applications are not accepted, including when no holder is recorded." }) : available && row.applicationTrack === "member" ? h("a", { class: "btn small", href: "#/apply", text: "Apply for membership" }) : null);
      }))));
  }
  // Owner decision, 26 Oct 2026: browse the whole directory; leadership seats are reserved.
  const reservedKey201 = key => {
    const row = office199(key), position = positionOf(key);
    return !!row?.reservedSeat201 || ["leader", "high_council", "officer_corps"].includes(row?.tier)
      || !!position?.reservedSeat201 || position?.group === "leadership" || String(key || "").startsWith("class_lead:");
  };
  const reservedIntent201 = intent => !!intent && (["officer", "high_council"].includes(intent.applicationTrack) || reservedKey201(intent.targetOffice));
  const reservedNotice201 = "Leader, High Council and Officer Corps seats are reserved appointments. You cannot apply for them, including when no holder is listed.";
  const familyPrimary203 = (directory, key) => directory.families.find(family => family.key === key)?.primaryKey || "member";
  // .203 groups presentation only: original application, appointment and history keys stay exact.
  function roleDirectory203() {
    const directory = M().roleDirectory203, guides = M().roleGuides201 || {};
    if (!directory || directory.version !== 1 || directory.sourceKeyCount !== 142 || !Array.isArray(directory.councilOrder) || directory.councilOrder.length !== 13 || !Array.isArray(directory.families)
      || !directory.families.length || !Array.isArray(directory.ranks) || directory.ranks.length !== 10
      || !directory.keyToFamily || typeof directory.keyToFamily !== "object") return null;
    const registry = M().appointments;
    if (!Array.isArray(registry) || registry.length !== 139) return null;
    const registeredKeys = registry.map(row => row?.key);
    if (new Set(registeredKeys).size !== 139 || registeredKeys.some(key => typeof key !== "string"
      || ["member", "raider", "pvp_team"].includes(key) || !Object.prototype.hasOwnProperty.call(directory.keyToFamily, key))) return null;
    const keys = [], familyKeys = new Set();
    for (const family of directory.families) {
      if (!family || typeof family.key !== "string" || !/^[a-z][a-z0-9_]{0,79}$/.test(family.key) || familyKeys.has(family.key)
        || typeof family.label !== "string" || !family.label || !["role", "activity", "status", "institution"].includes(family.kind)
        || !["leader", "high_council", "officer_corps", "member_specialist"].includes(family.tier)
        || !Array.isArray(family.sourceKeys) || !family.sourceKeys.includes(family.primaryKey) || !Array.isArray(family.alternateTitles)
        || family.alternateTitles.some(title => typeof title !== "string") || !Array.isArray(family.variants)
        || family.variants.some(variant => !variant || typeof variant.key !== "string" || typeof variant.label !== "string"
          || !["region", "class", "subrole", "historical"].includes(variant.kind)
          || variant.presentation !== undefined && !["alias","native","historical","office","region","class"].includes(variant.presentation))) return null;
      familyKeys.add(family.key);
      for (const key of family.sourceKeys) {
        if (typeof key !== "string" || !guides[key] || directory.keyToFamily[key] !== family.key) return null;
        keys.push(key);
      }
      const variants = family.variants.map(variant => variant?.key);
      if (variants.length !== family.sourceKeys.length - 1 || new Set(variants).size !== variants.length
        || family.sourceKeys.some(key => key !== family.primaryKey && !variants.includes(key))) return null;
    }
    if (keys.length !== directory.sourceKeyCount || new Set(keys).size !== keys.length
      || Object.keys(directory.keyToFamily).length !== keys.length
      || new Set(directory.councilOrder).size !== directory.councilOrder.length
      || directory.councilOrder.some(key => !directory.families.some(family => family.key === key && family.tier === "high_council" && family.kind === "role"))
      || directory.ranks.some((rank, slot) => rank.nativeSlot !== slot || rank.nativeRankOrdinal !== slot + 1
        || typeof rank.label !== "string" || !familyKeys.has(rank.familyKey))) return null;
    return directory;
  }
  const standingNotice218 = "This label records current guild standing, rather than an open position. Ask the responsible officer to review a change in status.";
  const standingIntro218 = "These labels record a member’s current guild standing; they are not open positions. Ask the responsible officer to review a change in status.";
  const roleDepartment218 = office => office?.department === "Ten native rank slots" ? "In-game rank reference" : office?.department;
  // Evergreen 12 Nov 2026 (CL2-037, CL2-188): a family card states each boundary, bullet and fact once. `seen` collects the
  // boundaries already shown on the card; `omitItems` and `omitFacts` drop text the card already carries.
  function guideBody201(guide, fallback, { notesOnly = false, includeEligibility = false, includeDefinition = true, seen = null, omitItems = null, omitFacts = false } = {}) {
    if (!guide) return fallback ? roleInfo(fallback) : h("p", {class:"muted",text:"The detailed guide is unavailable. Ask leadership for the current remit before taking on this duty."});
    const keep = rows => (rows || []).filter(text => !omitItems?.has(text));
    const list = rows => h("ul", null, keep(rows).map(text => h("li", {text})));
    let boundary = guide.boundaries?.replaceAll("This is a descriptive website guide. A title or application changes no game rank, Discord role, bank limit, signing authority or addon permission; actual access requires its separate authorized process.", "").trim();
    if (boundary && seen) { if (seen.has(boundary)) boundary = ""; else seen.add(boundary); }
    const notes = [boundary ? h("p", {class:"small",text:boundary}) : null,
      includeEligibility && guide.eligibilityNote && guide.eligibilityNote !== standingNotice218 && guide.eligibility !== "reserved" ? h("p", {class:"small muted",text:guide.eligibilityNote}) : null];
    if (notesOnly) return h("div", {class:"role-scope-notes218"}, ...notes);
    return h("div", {class:"parchment role-info role-guide201"},
      includeDefinition ? h("p", {class:"about",text:guide.definition}) : null,
      // A role guide sits under its role's H2 (Vote, Roles, dialogs), so its parts are H3s styled as small caps.
      keep(guide.responsibilities).length ? [h("h3", {class:"role-subhead",text:"Responsibilities"}), list(guide.responsibilities)] : null,
      keep(guide.expectations).length ? [h("h3", {class:"role-subhead",text:"Expectations"}), list(guide.expectations)] : null,
      omitFacts ? null : h("dl", {class:"role-facts"}, h("dt", {text:"Time & commitment"}), h("dd", {text:guide.commitment}),
        h("dt", {text:"Works with"}), h("dd", {text:guide.worksWith})),
      ...notes);
  }
  function canonicalFamilyGuide219(family, guides, seen = null) {
    return guideBody201(guides[family.primaryKey],positionOf(family.primaryKey),{seen});
  }
  /** Bullets and facts every regional or class assignment of a family shares, so the card states them once (CL2-037). */
  function sharedVariantGuide1112(family, guides, presentation) {
    const own = family.variants.filter(variant => variant.presentation === presentation).map(variant => guides[variant.key]).filter(Boolean);
    if (own.length < 2) return null;
    const common = field => (own[0][field] || []).filter(text => own.every(guide => (guide[field] || []).includes(text)));
    const same = field => own.every(guide => guide[field] === own[0][field]) ? own[0][field] : "";
    return { responsibilities: common("responsibilities"), expectations: common("expectations"), commitment: same("commitment"), worksWith: same("worksWith") };
  }
  function roleReporting218(office, family, {includeMinistry = true} = {}) {
    if (!office?.councilSeat || ["leader","high_council"].includes(family?.tier) && family?.kind === "role" && family.label === office.councilSeat) return "";
    if (family?.kind === "institution") return "Related Council portfolio: " + office.councilSeat;
    return (includeMinistry && office.ministry && office.ministry !== office.department ? office.ministry + " · " : "") + "Council portfolio: " + office.councilSeat;
  }
  function roleStanding218(family, guides, key) {
    const note = guides[key]?.eligibilityNote;
    if (!family || !note || note === standingNotice218 || note === guides[family.primaryKey]?.eligibilityNote) return "";
    const peers = family.variants.filter(variant => ["alias","native","historical"].includes(variant.presentation) && guides[variant.key]?.eligibilityNote === note);
    // Keep a distinct standing rule once, with its native rank when an alias carries the same text.
    const owner = peers.find(variant => variant.presentation === "native") || peers[0];
    return owner?.key === key ? note : "";
  }
  // Keep the historical catalog intact. Only the Guild Member entry opens a current application.
  function familyApplicationChoice201(family) {
    const reserved = family.eligibility ? family.eligibility === "reserved_seat" : ["leader","high_council","officer_corps"].includes(family.tier) || family.sourceKeys.some(reservedKey201);
    const targets = Array.isArray(family.applicationTargets) ? family.applicationTargets : family.application && family.kind === "role" ? [family.application] : [];
    const intent = !reserved && family.key === "member" ? targets.find(t => t.applicationTrack === "member" && !t.targetOffice) || null : null;
    return { reserved, intent };
  }
  function applicationRoleDirectory201(onChoose = null, initial = {}, options = {}) {
    const directory = roleDirectory203(), guides = M().roleGuides201 || {}, sections = [], entries = [];
    if (!directory) {
      const unavailable = frame("Explore Olympus roles, ranks and titles", null,
        h("p", {class:"muted",text:"The role-family directory is unavailable. Your saved application, original choices and appointment records have not changed. Please try again later or ask leadership for the current role guide."}));
      unavailable.id = "application-directory201";
      unavailable.classList.add("application-directory201");
      unavailable.setAttribute("data-role-directory-unavailable203", "true");
      return unavailable;
    }
    const admissionClosed219 = S.settings?.applicationsOpen === false && !["submitted","reviewing"].includes(S.application?.status);
    const currentKey = initial.targetOffice || ({member:"member",raider:"raider",artisan:"office_07"}[initial.applicationTrack] || "");
    const currentFamily = directory.keyToFamily[currentKey] || (directory.families.some(family => family.key === currentKey) ? currentKey : "");
    const search = h("input", {type:"search",id:"application-role-search201",maxlength:"160",placeholder:"Find a role, rank or title…","aria-label":"Search all roles, ranks and titles"});
    const count = h("p", {class:"small muted","aria-live":"polite"});
    // CL2-034, CL2-214: sections and their order come from the directory's catalogue groups.
    const catalogue = catalogGroups1112(directory) || [];
    const councilOrder = councilFamilyOrder228(directory);
    const ballotKeys = new Set(M().ballots.map(ballot => ballot.key));
    const sourceLabel = key => directory.families.find(family => family.primaryKey === key && family.kind === "institution")?.label
      || office199(key)?.applicationLabel || office199(key)?.label || positionOf(key)?.label || guides[key]?.label || key;
    const ownHolder = key => {
      const assignments = S.settings?.appointed || {};
      if (!Object.prototype.hasOwnProperty.call(assignments,key) || !assignments[key]) return null;
      const value = assignments[key];
      const text = !S.signedIn || S.denied || !communityReader() ? "Filled; identity unavailable" : appointmentPointer(value) ? "Appointed member"
        : typeof value !== "string" || value.length > 40 || /[\u0000-\u001f\u007f<>]/.test(value) || /^[0-9]{17,20}$/.test(value.trim()) ? "Name withheld" : value;
      return h("div", {class:"role-holder203","data-appointment-scope203":key,"data-office-assignment":key},
        h("p", {class:"small"}, h("strong", {text:sourceLabel(key) + " — "}), appointmentLabelNode(key,text,false,true)),
        options.showCharacters === true && S.signedIn && !S.denied && communityReader() ? h("div", {"data-appointment-characters":key}) : null);
    };
    for (const { key: id, label, families } of catalogue) {
      if (!families.length) continue;
      const grid = h("div", {class:"role-directory-grid201 role-family-grid203"});
      const section = h("details", {class:"role-section201","data-role-section201":id,open:id === "members" || families.some(family => family.key === currentFamily)},
        h("summary", null, h("span", {text:label}), h("span", {class:"badge muted",text:String(families.length)})),
        id === "council" ? h("p", {class:"small muted",text:"The Guild Master chairs the Council. The Co-Guild Master and twelve numbered portfolios have separate appointments. Collective institutions retain their own guides below."}) : null,
        id === "members" ? h("p", {class:"role-standing-scope218 small muted",text:"Apply for regular membership and choose whether you want to raid. For a change in guild standing, ask an officer to review your record."}) : null, grid);
      section.open = id === "members" || families.some(family => family.key === currentFamily);
      for (const family of families) {
        const row = office199(family.primaryKey), { reserved, intent } = familyApplicationChoice201(family);
        const chosen = family.key === currentFamily;
        const badge = familyEligibility1112(family);
        // CL2-037, CL2-188: every bullet, fact and boundary appears once on the card. The primary guide comes first; what
        // all regional (or all class) assignments share is stated once beside it; each drawer keeps only what is its own.
        const seen = new Set(), primaryGuide = guides[family.primaryKey];
        const listed = family.variants.filter(variant => !["alias","native","historical"].includes(variant.presentation));
        // A purely regional family (Regional Raid Leader, Raid Assist) states the duty sheet its NA and EU seats share once.
        // RC-037 (round 3, 12 Nov 2026): the family guide's own lines stay unless the regional sheet has them verbatim; only
        // exact matches are de-duplicated (Codex: the general guides carry duties no regional sheet repeats).
        const regionalSheet = listed.length > 1 && listed.every(variant => variant.presentation === "region") ? sharedVariantGuide1112(family, guides, "region") : null;
        const regionalFamily = !!regionalSheet, regionalItems = new Set(regionalSheet ? [...regionalSheet.responsibilities, ...regionalSheet.expectations] : []);
        const primaryItems = [...(primaryGuide?.responsibilities || []), ...(primaryGuide?.expectations || [])];
        const primaryOwnItems = primaryItems.filter(text => !regionalItems.has(text));
        const shownItems = new Set(regionalFamily ? primaryOwnItems : primaryItems);
        const sharedBlocks = ["region","class"].map(presentation => {
          const shared = sharedVariantGuide1112(family, guides, presentation);
          if (!shared) return null;
          const resp = shared.responsibilities.filter(text => !shownItems.has(text)), exp = shared.expectations.filter(text => !shownItems.has(text));
          for (const text of [...shared.responsibilities, ...shared.expectations]) shownItems.add(text);
          const facts = shared.commitment && shared.worksWith;
          if (!resp.length && !exp.length && !facts) return null;
          const merged = presentation === "region" && regionalFamily && !primaryOwnItems.length;
          return { presentation, facts, node: h("section", {class:"role-shared1112" + (merged ? " parchment role-info role-guide201" : ""),"data-role-shared1112":presentation},
            merged ? null : h("h4", {text:presentation === "region" ? "Shared by every regional assignment" : "Shared by every class assignment"}),
            resp.length ? [merged ? h("h4", {text:"Responsibilities"}) : null, h("ul", null, resp.map(text => h("li", {text})))] : null,
            exp.length ? [h(merged ? "h4" : "h5", {text:"Expectations"}), h("ul", null, exp.map(text => h("li", {text})))] : null,
            facts ? h("dl", {class:"role-facts"}, h("dt", {text:"Time & commitment"}), h("dd", {text:shared.commitment}), h("dt", {text:"Works with"}), h("dd", {text:shared.worksWith})) : null) };
        }).filter(Boolean);
        const sharedFacts = new Set(sharedBlocks.filter(block => block.facts).map(block => block.presentation));
        const primaryNode = regionalFamily ? guideBody201(primaryGuide, positionOf(family.primaryKey), {seen, omitItems:regionalItems, omitFacts:sharedFacts.has("region")})
          : canonicalFamilyGuide219(family, guides, seen);
        const variants = [...listed.filter(variant => !["region","class"].includes(variant.presentation)), ...listed.filter(variant => ["region","class"].includes(variant.presentation))].map(variant => {
          const source = office199(variant.key), native = source?.group === "native";
          const presentation = variant.presentation || (["region","class"].includes(variant.kind) ? variant.kind : native ? "native" : "office");
          const metadata = ["alias","native","historical"].includes(presentation);
          const reporting = roleReporting218(source,family), primaryReporting = roleReporting218(row,family);
          const differentBadge = source && !metadata && (!row || source.tier !== row.tier || source.nativeSlot !== row.nativeSlot || String(source.codexTitles) !== String(row.codexTitles));
          const ownBoundary = guides[variant.key]?.boundaries !== guides[family.primaryKey]?.boundaries;
          const disclosure = h("details", {class:"role-variant203",id:"role-"+variant.key,"data-role-key201":variant.key,"data-role-variant-kind203":variant.kind,open:variant.key === currentKey},
            h("summary", {text:variant.label}),
            h("div", {class:"role-variant-body203","data-role-scope218":presentation},
              (metadata && native || differentBadge) ? officeBadge199(source) : null,

              !metadata && source?.department && source.department !== row?.department ? h("p", {class:"small muted",text:source.department}) : null,
              !metadata && reporting && reporting !== primaryReporting ? h("p", {class:"role-reporting218",text:reporting}) : null,
              metadata && roleStanding218(family,guides,variant.key) ? h("p", {class:"small role-standing218",text:roleStanding218(family,guides,variant.key)}) : null,
              !metadata ? (() => { const node = guideBody201(guides[variant.key],positionOf(variant.key),{seen,omitItems:new Set(shownItems),omitFacts:sharedFacts.has(presentation)});
                  for (const text of [...(guides[variant.key]?.responsibilities || []), ...(guides[variant.key]?.expectations || [])]) shownItems.add(text); return node; })()
                : ownBoundary ? guideBody201(guides[variant.key],positionOf(variant.key), {notesOnly:true,includeEligibility:false,seen}) : null,
              roleReferenceLinks228(source, row?.key || "council"), ownHolder(variant.key)));
          disclosure.open = variant.key === currentKey;
          return {variant,presentation,disclosure};
        });
        const variantGroups = [
          ["offices","Separate offices & remits",["office"]],
          ["specialisms","Regional & class duties",["region","class"]]
        ].map(([groupKey,title,kinds]) => {
          const own = variants.filter(item => kinds.includes(item.presentation));
          if (!own.length) return null;
          const group = h("details", {class:"role-variants203","data-role-variant-group218":groupKey,open:groupKey === "offices" || own.some(item => item.variant.key === currentKey)},
            h("summary", {text:title}),
            ...own.map(item => item.disclosure));
          group.open = groupKey === "offices" || own.some(item => item.variant.key === currentKey);
          return group;
        });
        const variantHint = h("p", {class:"small role-search-match203",hidden:true});
        const iconKey = ({artisan:"professions",raid_leader:"raid_leader",raid_assist:"raid_assist",class_leadership:"class_lead",treasurer:"treasurer",main_raid:"raid_leader",main_pvp:"pvp_leader",internal_security:"moderator",head_justice:"moderator",concordat_director:"guild_master"})[family.key]
          || family.sourceKeys.find(key => !!positionOf(key)) || family.primaryKey;
        const detail = h("details", {class:"role-entry201 role-family203" + (chosen ? " chosen" : ""),id:"role-family-"+family.key,"data-role-family203":family.key,"data-role-kind203":family.kind,open:chosen},
          h("summary", null, posIcon(iconKey,"s"), h("span", {class:"role-entry-name201",text:family.label}),
             h("span", {class:"badge"+(reserved ? " reserved-seat201" : " blue"),text:badge}),
             councilOrder.get(family.key) >= 2 ? h("span", {class:"badge muted",text:"Portfolio " + (councilOrder.get(family.key) - 1)}) : null,
             family.kind !== "institution" ? officeBadge199(row?.nativeRankOrdinal ? row : family.sourceKeys.map(office199).find(source => source?.nativeRankOrdinal)) : null),
          h("div", {class:"role-entry-body201"},

            variantHint,
            h("section", {class:"role-primary203",id:"role-"+family.primaryKey,"data-role-key201":family.primaryKey},
              row?.department ? h("p", {class:"small muted",text:roleDepartment218(row)}) : null,
              roleReporting218(row,family) ? h("p", {class:"role-reporting218",text:roleReporting218(row,family)}) : null,
              primaryNode, ...sharedBlocks.map(block => block.node), roleReferenceLinks228(row || family.sourceKeys.map(office199).find(Boolean), "activity",
                family.sourceKeys.find(key => ballotKeys.has(key)), family), ownHolder(family.primaryKey),
              ...family.variants.filter(variant => ["alias","native","historical"].includes(variant.presentation)).map(variant => ownHolder(variant.key))),
            intent && onChoose ? h("button", {type:"button",class:"btn small","data-apply-role201":intent.targetOffice || family.primaryKey,"data-family-apply203":family.key,disabled:!!appointedTo(intent.targetOffice || family.primaryKey) || admissionClosed219,
              text:appointedTo(intent.targetOffice || family.primaryKey) ? "Appointment recorded" : admissionClosed219 ? "Applications closed" : intent.targetOffice && !family.application ? "Apply as " + (office199(intent.targetOffice)?.applicationLabel || family.label) : "Apply for this role",
              onclick:() => onChoose({applicationTrack:intent.applicationTrack,targetOffice:intent.targetOffice})}) : null,
            family.kind === "activity" && family.sourceKeys.includes("pvp_team") && onChoose ? h("button", {type:"button",class:"btn small","data-activity-member203":family.key,disabled:!!appointedTo("member") || admissionClosed219,
              text:appointedTo("member") ? "Member appointment recorded" : "Choose Member and mention PvP interests",onclick:() => onChoose({applicationTrack:"member",targetOffice:null})}) : null,
            ...variantGroups));
        detail.open = chosen;
        add(grid,detail);
        const labels = [family.label,...family.alternateTitles,...family.sourceKeys.filter(key => office199(key)?.group !== "native").map(sourceLabel)].map(text => text.toLowerCase());
        const contexts = family.sourceKeys.map(key => office199(key)?.department).filter(Boolean);
        entries.push({detail,section,grid,family,variantHint,labels,index:[...labels,...family.variants.map(variant => variant.label),...contexts].join(" ").toLowerCase(),
          variants:family.variants.map(variant => ({label:variant.label,key:variant.key,index:[variant.label,sourceLabel(variant.key)].join(" ").toLowerCase()}))});
      }
      if (id === "royal" && royalWritsVisible200() && onChoose) add(section, h("details", {class:"role-section201","data-patron-role-chooser":"true"},
        h("summary", {text:"Royal Patron & Flagship charter requests"}), h("p", {text:track199("patron")?.description || "Voluntary charter requests require review."}),
        h("button", {type:"button",class:"btn small",text:"Review the Patron application",disabled:admissionClosed219,onclick:() => onChoose({applicationTrack:"patron",targetOffice:null})})));
      sections.push(section);
    }
    const searchWords221 = text => String(text).normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    const matchesText203 = (text,value) => {
      const terms = searchWords221(value), words = searchWords221(text);
      return terms.length > 0 && terms.every(term => term.length <= 2 ? words.includes(term) : words.some(word => word.includes(term)));
    };
    function filter() {
      const value = search.value.trim().toLowerCase(); let matches = 0;
      for (const entry of entries) {
        const show = !value || matchesText203(entry.index,value); entry.detail.hidden = !show; if (show) matches++;
        const variantMatches = value ? entry.variants.filter(variant => matchesText203(variant.index,value)) : [];
        const nameMatch = value && entry.labels.some(label => matchesText203(label,value));
        entry.variantHint.textContent = variantMatches.length ? "Matching detail: " + variantMatches.map(variant => variant.label).join(" · ")
          : value && show && !nameMatch ? "Matches the department context. The role itself remains " + entry.family.label + "." : "";
        entry.variantHint.hidden = !entry.variantHint.textContent;
      }
      for (const section of sections) {
        const own = entries.filter(entry => entry.section === section);
        if (!own.length) { section.hidden = !!value; continue; }
        section.hidden = !own.some(entry => !entry.detail.hidden);
      }
      count.textContent = value ? `${matches} matching role families. Matching regional, class and rank details remain inside their family. Open a section to read them.`
        : `${entries.length} role families covering ${directory.sourceKeyCount} role, rank and title records. Regional duties, class portfolios and aliases stay with their role.`;
    }
    // .202: directory browsing changes no application answers, even inside Apply.
    search.addEventListener("input",event => { event.stopPropagation(); filter(); });
    search.addEventListener("change",event => event.stopPropagation());
    search.addEventListener("keydown",event => { if (event.key === "Enter") event.preventDefault(); });
    filter();
    const chooser = frame("Explore Olympus roles, ranks and titles", h("a", {href:"#/roles/rosetta-stone",text:"Role & Rank Rosetta Stone"}),
      h("p", {text:"Find your place in Olympus. Each role brings its duties, expectations and working relationships into one guide. Regional and class assignments keep their own detailed commitments."}),
      // Evergreen 12 Nov 2026 (CL2-045): the page's scope rule is stated once, in one box.
      noticeBox("info","pos-officer",h("p",{text:"Applications are for guild membership. You can include your raid interest. "+reservedNotice201}),
        h("p",{class:"role-scope218 small",text:"A title, listing or application grants no access, promotion or appointment and changes no game rank, Discord role, bank limit, signing authority or addon permission. Each of those has its own authorized process."})),
      h("label", {class:"field"},h("span", {class:"lab",text:"Find a role"}),search),count,
      // CL2-063: a jump list to the six catalogue groups.
      jumpList1112(sections.map(section => ({ label: section.querySelector("summary > span")?.textContent, target: section }))),
      h("div",{class:"role-sections203"},...sections));
    chooser.id = "application-directory201"; chooser.classList.add("application-directory201");
    chooser.setAttribute("data-role-directory-version", "203");
    if (currentKey) chooser.setAttribute("data-initial-role203", currentKey);
    return chooser;
  }
  function applicationTrackChooser228(targetOffice = "", showReservedNotice = true, headingLevel = "h2") {
    const directory = roleDirectory203();
    const closed = S.settings?.applicationsOpen === false && !["submitted","reviewing"].includes(S.application?.status);
    const guide = (key, text) => h("a", {href:"#/roles"+(key ? "/"+encodeURIComponent(key) : ""),target:"_blank",rel:"noopener",text});
    const choice = (label, intent, holderKey, attrs) => {
      const unavailable = holderKey && appointedTo(holderKey) ? "Appointment recorded" : closed ? "Applications closed" : "";
      return unavailable ? h("span", {class:"muted small",text:label+" · "+unavailable})
        : h("a", {class:"btn small",href:`#/vote/${intent.applicationTrack}/${encodeURIComponent(intent.targetOffice || "new")}`,text:label,...attrs});
    };
    const ordinary = directory?.families.flatMap(family => {
      const { intent } = familyApplicationChoice201(family);
      // CL2-035/036: a track named after its accepted target (Core Raider) links to that office's chart entry too.
      const label = intent?.targetOffice && !family.application ? office199(intent.targetOffice)?.applicationLabel || family.label : family.label;
      if (intent) return [h("li", null, choice(label,intent,intent.targetOffice || family.primaryKey,{"data-family-apply203":family.key}), " · ", guide(family.key,family.label+" guide"),
        " · ", h("a", {href:"#/organization/" + encodeURIComponent(intent.targetOffice || family.sourceKeys.find(key => office199(key)) || family.primaryKey), text:"Organization chart"}))];
      if (family.kind === "activity" && family.sourceKeys.includes("pvp_team")) return [h("li", null,
        choice("Choose Member and mention PvP interests",{applicationTrack:"member"},"member",{"data-activity-member203":family.key}), " · ", guide(family.key,"PvP activity guide"))];
      return [];
    });
    const patron = directory && royalWritsVisible200() ? h("div", {"data-patron-role-chooser":"true"},
      h("p", null, choice("Review the Patron application",{applicationTrack:"patron"},null,{}), " · ", guide("tithe","Gold Writ guide")),
      h("p", {class:"muted small",text:track199("patron")?.description || "Voluntary charter requests require review."})) : null;
    // CL2-099 (12 Nov 2026): inside the application form's "Your first choice" section the chooser's title is an H3.
    const chooser = frame(h(headingLevel, { text: "Application tracks" }), null,
      showReservedNotice ? h("p", {class:"muted small",text:reservedNotice201}) : null,
      directory && Object.prototype.hasOwnProperty.call(directory.keyToFamily,targetOffice) ? h("p", {class:"small"}, guide(targetOffice,"Guide for the original role (opens in a new tab)")) : null,
      ordinary?.length ? h("ul", null, ordinary) : h("p", {class:"muted",text:"The current application tracks are unavailable."}), patron,
      h("p", {class:"small"}, guide("","Search the Roles directory (opens in a new tab)")));
    chooser.id = "application-track-chooser228";
    return chooser;
  }
  // The boot carries the RESOLVED identity (item 7, 14 Oct 2026): the exact public beta, or an activated full-release profile
  // whose opaque revision has the server's shape. A held identity, or anything else, renders as unavailable; boot data never
  // selects a phase on its own.
  function identityOf(p) {
    const keys = ["schema", "revision", "phase", "game", "guild", "realm", "ruleset", "faction"];
    if (!p || typeof p !== "object" || Array.isArray(p) || Object.keys(p).length !== keys.length
      || !keys.every((k) => Object.prototype.hasOwnProperty.call(p, k) && typeof p[k] === "string")
      || p.schema !== "olympus-ruleset-profile-v1" || !["beta", "public_direction", "full_release"].includes(p.phase)
      || p.game !== "World of Warcraft: Forever" || p.guild !== "Olympus" || !["Normal", "PvE", "PvP", "Roleplaying", "Roleplay-PvP", "Hardcore"].includes(p.ruleset) || !["Alliance", "Horde"].includes(p.faction)
      || !/^[\p{L}\p{N} .:'()-]{1,80}$/u.test(p.realm) || p.realm !== p.realm.trim() || p.realm !== p.realm.normalize("NFC")
      || (p.phase === "beta" && (p.revision !== "forever-beta-pvp2-v1" || p.realm !== "Classic Beta PvP 2" || p.ruleset !== "PvP" || p.faction !== "Alliance"))
      || (p.phase === "public_direction" && (p.revision !== "forever-public-pve-alliance-20261023-v1" || !["Realmless (ruleset-based)", "Realm not announced"].includes(p.realm) || p.ruleset !== "PvE" || p.faction !== "Alliance"))
      || (p.phase === "full_release" && !/^forever-release-[a-z0-9][a-z0-9.-]{0,31}$/.test(p.revision))) return "Game identity unavailable";
    // .204: display-only translation of the exact legacy direction; no stored identity or game setup changes.
    return p.phase === "public_direction" ? `${p.game} · PVE (Blizzard's Normal ruleset) - Alliance · public guild direction · Realmless (ruleset-based)` : `${p.game} · ${p.phase === "beta" ? "Beta" : "Full release"} · ${p.realm} · ${p.ruleset} · ${p.faction}`;
  }
  function rulesetIdentity() { return M().rulesetHeld ? "Game identity unavailable" : identityOf(M().ruleset); }
  // .93: the community context from the boot (community-context.ts contextDto): flags for everyone, capabilities for the viewer
  const COM = () => S.community || { subject: null, capabilities: {}, features: {} };
  const feat = (f) => !!COM().features[f];
  const can = (c) => !!COM().capabilities[c];
  // .176: viewing Community does not confer roster confirmation or any write capability.
  const communityReader = () => can("communityRead") || can("confirmedGuildData");
  const anyCommunity = () => Object.values(COM().features).some(Boolean);
  const byKey = (list, key) => list.find((x) => x.key === key);
  const labelOf = (list, key, fallback) => (byKey(list, key) || {}).label || fallback || key || "—";
  const byDisplayLabel = (a, b) => a.label.localeCompare(b.label, "en");
  const byClassDisplayLabel = (a, b) => {
    const aClass = a.group === "class", bClass = b.group === "class";
    return aClass && bClass ? byDisplayLabel(a, b) : Number(aClass) - Number(bClass);
  };
  const classColor = (key) => (byKey(M().classes, key) || {}).color || "";
  /** A role key as people read it: a position, or "Class Lead (Mage)". */
  function roleName(key) {
    if (!key) return "—";
    if (key.startsWith("class_lead:")) return `Class Lead (${labelOf(M().classes, key.slice(11))})`;
    if (key === "raid_leader" || key === "raid_assist") return labelOf(M().positions, key + "_na").replace("(NA raids)", "(before the NA/EU split)");
    return labelOf(M().positions, key);
  }
  const firstChoiceKey = (a) => (a.position === "class_lead" && a.classLead ? `class_lead:${a.classLead}` : a.position);
  const choicesOf = (a) => (a ? [firstChoiceKey(a), ...(a.backups || [])] : []);
  /** Leadership roles (Class Lead included): the ones with a voting board, unless appointed or chosen without a public vote. */
  const isLeadershipKey = (k) => k.startsWith("class_lead:") || (byKey(M().positions, k) || {}).group === "leadership";
  /** Who holds a role filled by appointment (Admin → Settings), or "": such a role takes no applications, votes or write-ins. */
  const appointmentPointer = (value) => typeof value === "string" && /^<@[0-9]{17,20}>$/.test(value);
  const appointedTo = (key) => {
    const a = S.settings?.appointed || {}, read = k => Object.prototype.hasOwnProperty.call(a, k) ? a[k] : "";
    const parent = applicationParent199(key), keys = applicationSeatKeys199(key);
    const value = read(key) || (parent && parent.key !== key ? read(parent.key) : "") || (keys.length && !keys.includes(key) && keys.every(k => read(k)) ? (keys.length === 1 ? read(keys[0]) : "All related seats filled") : "") || (key === "treasurer" ? read("office_86") : key === "office_86" ? read("treasurer") : key === "co_gm" ? read("office_19") : key === "office_19" ? read("co_gm") : "");
    return appointmentPointer(value) ? "Appointed member" : value;
  };
  const appointmentLabel = (holder) => holder === "Appointed member" ? "Filled by appointment" : `Appointed: ${holder}`;
  const sentenceEnd = (text) => /[.!?]$/.test(text) ? text : text + ".";
  const appointmentLabelText = (holder, bare, sentence) => { const text = bare ? holder : appointmentLabel(holder); return sentence ? sentenceEnd(text) : text; };
  function appointmentSourceKey199(key) {
    const a = S.settings?.appointed || {}, has = k => Object.prototype.hasOwnProperty.call(a,k);
    if (has(key)) return key;
    const parent = applicationParent199(key);
    if (parent && has(parent.key)) return parent.key;
    const children = applicationSeatKeys199(key);
    if (children.length === 1 && has(children[0])) return children[0];
    if (key === "office_86" && has("treasurer")) return "treasurer";
    if (key === "treasurer" && has("office_86")) return "office_86";
    if (key === "office_19" && has("co_gm")) return "co_gm";
    if (key === "co_gm" && has("office_19")) return "office_19";
    return key;
  }
  const appointmentLabelNode = (key, holder = appointedTo(key), bare = false, sentence = false) => h("span", { "data-appointment-label": appointmentSourceKey199(key), "data-appointment-bare": bare ? "true" : "false", "data-appointment-sentence": sentence ? "true" : "false", text: appointmentLabelText(holder, bare, sentence) });
  /** An appointed holder is projected only through the current qualified identity path. */
  const appointedText = (keys) => [...keys.flatMap((key, i) => [i ? i === keys.length - 1 ? " and " : ", " : "", appointmentLabelNode(key, appointedTo(key), true), i ? " " : " has been appointed ", roleName(key)]), `, so ${keys.length === 1 ? "the role is" : "those roles are"} no longer open to applications or votes.`];
  /** The complete website display catalogue; it never applies a native rank or publishes a raw account pointer. */
  function officeAssignmentPanel() {
    const offices = M().appointments;
    const groups = [["native", "Native-rank display records"], ["leadership", "Leadership display records"], ["class", "Class display records"], ["office", "Extended offices and display aliases"]];
    const valid = Array.isArray(offices) && offices.length > 0 && offices.length <= 139 && new Set(offices.map(office => office?.key)).size === offices.length && offices.every(office =>
      office && typeof office.key === "string" && /^[a-z][a-z0-9_:]{0,79}$/.test(office.key) && typeof office.label === "string" && office.label.length > 0 && office.label.length <= 160 && groups.some(([group]) => group === office.group));
    if (!valid) return frame("Office and rank display records", null, h("p", { class: "muted", text: "The display catalogue is unavailable. No holder identities were loaded." }));
    if (!S.signedIn || S.denied || !communityReader()) return frame("Office and rank display records", null, h("p", { class: "muted", text: "A qualified current guild reader can view the separately consented website holder records." }));
    const assignments = (S.settings && S.settings.appointed) || {};
    const displayHolder = key => {
      if (!Object.prototype.hasOwnProperty.call(assignments, key) || assignments[key] === "") return "";
      const value = assignments[key];
      if (appointmentPointer(value)) return "Appointed member";
      // Old staff-confirmed display text remains text; malformed/ID-like legacy values cannot become a disclosure.
      if (typeof value !== "string" || value.length > 40 || /[\u0000-\u001f\u007f<>]/.test(value) || /^[0-9]{17,20}$/.test(value.trim())) return "Name withheld";
      return value;
    };
    const panel = frame("Office and rank display records", null,
      h("p", { text: "All supported website office, class and native-rank display records are listed here. An unfilled record is not an appointment. Display aliases do not add an eleventh native rank." }),
      h("p", { class: "muted small", text: "Current account names and verified characters appear only through the separately admitted publication reader. Name withheld and unavailable identities remain opaque. Staff-confirmed plain text is not current account or character proof. These display records do not assign in-game or Discord ranks, bank access, votes or signing authority; the separately disclosed Broadcaster and Lead Correspondent website actions keep their own checks." }),
      groups.map(([group, title]) => {
        const rows = offices.filter(office => office.group === group);
        return !rows.length ? null : h("details", { class: "mt", open: group === "native" },
          h("summary", { text: `${title} (${rows.length})` }),
          h("div", { class: "roles-grid mt-s" }, rows.map(office => {
            const holder = displayHolder(office.key);
            return h("article", { class: "card", "data-office-assignment": office.key },
              h("h3", null, posIcon(office.key, "s"), h("span", { text: office.label })), officeBadge199(office),
              holder ? h("p", null, appointmentLabelNode(office.key, holder, false, true)) : h("p", { class: "muted", text: "No website appointment recorded." }),
              holder ? h("div", { "data-appointment-characters": office.key }) : null,
              office.aliasOf ? h("p", { class: "muted small", text: "Display alias; does not create another native-rank slot or transfer an appointment automatically." }) : null);
          })));
      }));
    panel.setAttribute("data-office-assignment-catalogue", "true");
    return panel;
  }
  /** Fresh, qualified-reader projection for this mounted view only. The server's
   * separate site/Discord publication proofs remain the only identity authority. */
  function hydrateAppointmentNames(root, ownsView = () => root.isConnected) {
    const labels = [...root.querySelectorAll("[data-appointment-label]")], titles = [...root.querySelectorAll("[data-appointment-title]")], characterSlots = [...root.querySelectorAll("[data-appointment-characters]")];
    if (!labels.length && !titles.length) return () => {};
    const user = S.user, settings = S.settings, context = COM(), route = currentRoute();
    const offices = M().appointments;
    if (!Array.isArray(offices) || offices.length < 1 || offices.length > 139 || offices.some(office => !office || typeof office.key !== "string")) return () => {};
    const appointmentKeys = new Set(offices.map(office => office.key));
    if (appointmentKeys.size !== offices.length) return () => {};
    const referencedKeys = new Set([...labels.map(node => node.getAttribute("data-appointment-label")), ...titles.map(node => node.getAttribute("data-appointment-title"))].filter(key => appointmentKeys.has(key) && Object.prototype.hasOwnProperty.call(settings?.appointed || {}, key)));
    const requestedRole = referencedKeys.size === 1 ? [...referencedKeys][0] : null;
    const originals = labels.map(node => [node, node.textContent]), originalTitles = titles.map(node => [node, node.getAttribute("title")]);
    let disposed = false, generation = 0, hidden = !!document.hidden;
    const owned = () => !disposed && ownsView() && S.signedIn && !S.denied && S.user === user && S.settings === settings && COM() === context && currentRoute() === route && communityReader();
    const live = () => owned() && !document.hidden;
    const clearProjection = () => {
      for (const [node, text] of originals) node.textContent = text;
      for (const [node, title] of originalTitles) { if (title === null) node.removeAttribute("title"); else node.setAttribute("title", title); }
      for (const node of characterSlots) clear(node);
    };
    const dispose = () => {
      if (disposed) return; disposed = true; generation++; clearProjection();
      document.removeEventListener("visibilitychange", onVisibility); window.removeEventListener("pagehide", dispose); appointmentReaders.delete(dispose);
    };
    const onVisibility = () => {
      const nextHidden = !!document.hidden;
      if (hidden === nextHidden) return;
      hidden = nextHidden;
      if (hidden) { appointmentPendingRead = null; generation++; clearProjection(); }
      else if (owned()) read();
      else dispose();
    };
    const read = async () => {
      if (!live()) return;
      const requestedGeneration = ++generation, current = () => requestedGeneration === generation && live();
      const seen = new Set(), people = [], pageSize = 32, maxPages = requestedRole === null ? Math.ceil(appointmentKeys.size / pageSize) : 1;
      let after = null, revision = null, complete = false;
      clearProjection();
      try {
        const pendingMatches = appointmentPendingRead && appointmentPendingRead.ownerCurrent() && appointmentPendingRead.user===user && appointmentPendingRead.settings===settings && appointmentPendingRead.context===context && appointmentPendingRead.route===route && appointmentPendingRead.appointments===JSON.stringify(settings?.appointed || {}) && (appointmentPendingRead.role===null || appointmentPendingRead.role===requestedRole);
        let shared = pendingMatches ? appointmentPendingRead : null;
        if(!shared){
          shared={user,settings,context,route,appointments:JSON.stringify(settings?.appointed || {}),role:requestedRole,ownerCurrent:current,promise:null};
          shared.promise=(async()=>{
        for (let page = 0; page < maxPages; page++) {
          const path = '/api/appointed-identities' + (requestedRole !== null ? '?' + qs({ role: requestedRole }) : after === null ? '' : '?' + qs({ after, revision }));
          const data = await api('GET', path, undefined, { live: current });
          if (!current()) return;
          if (data?.scope !== 'qualified_community_readers' || !Array.isArray(data.identities) || data.identities.length > (requestedRole === null ? pageSize : 1) ||
              requestedRole !== null && (!data.complete || data.nextCursor !== null) ||
              !/^[A-Za-z0-9_-]{43}$/.test(data.revision || '') || revision !== null && data.revision !== revision ||
              typeof data.complete !== 'boolean' || data.complete !== (data.nextCursor === null) ||
              data.nextCursor !== null && (!appointmentKeys.has(data.nextCursor) || after !== null && data.nextCursor <= after)) throw Error('appointment_page_unconfirmed');
          for (const person of data.identities) {
            if (!person || !appointmentKeys.has(person.role) || requestedRole !== null && person.role !== requestedRole || !Object.prototype.hasOwnProperty.call(settings?.appointed || {}, person.role) || seen.has(person.role) ||
                after !== null && person.role <= after || data.nextCursor !== null && person.role > data.nextCursor ||
                !appointmentPointer(person.appointment) || typeof person.displayName !== 'string' || typeof person.username !== 'string' ||
                !Array.isArray(person.characters) || person.characters.length > 50 || person.characters.some(c => !c || typeof c.name !== 'string' || !['verified', 'queued', 'member'].includes(c.status) || typeof c.verifiedAt !== 'string')) throw Error('appointment_page_unconfirmed');
            seen.add(person.role); people.push(person);
          }
          revision = data.revision; after = data.nextCursor; complete = data.complete;
          if (complete) break;
        }
        if (!current()) return;
        if (!complete || people.length > appointmentKeys.size) throw Error('appointment_page_unconfirmed');
            return people;
          })();
          appointmentPendingRead=shared;
        }
        let qualifiedPeople;
        try{qualifiedPeople=await shared.promise;}finally{if(appointmentPendingRead===shared)appointmentPendingRead=null;}
        if(!current() || !Array.isArray(qualifiedPeople))return;
        for (const person of qualifiedPeople) {
          const name = discordIdentity(person);
          for (const node of labels) if (node.getAttribute("data-appointment-label") === person.role) node.textContent = appointmentLabelText(name, node.getAttribute("data-appointment-bare") === "true", node.getAttribute("data-appointment-sentence") === "true");
          for (const node of titles) if (node.getAttribute("data-appointment-title") === person.role) node.setAttribute("title", appointmentLabel(name));
          for (const node of characterSlots) if (node.getAttribute("data-appointment-characters") === person.role) {
            clear(node); add(node, h("p", { class: "muted small", text: person.characters.length ? `Verified characters: ${person.characters.map(c => c.name).join(", ")}${person.charactersTruncated ? " (first 50)" : ""}.` : "No current verified characters are available." }));
          }
        }
      } catch (error) {
        // No partial/mixed collection survives an admission, cursor, rate or
        // transport refusal. Visibility does not automatically retry a failure.
        if (current()) dispose();
      }
    };
    appointmentReaders.add(dispose); document.addEventListener("visibilitychange", onVisibility); window.addEventListener("pagehide", dispose);
    if (!owned()) dispose();
    else if (!hidden) read();
    return dispose;
  }
  const tick = () => h("img", { class: "tick", src: art("ready"), alt: "", width: "16", height: "16" });
  /**
   * A role that takes applications but is chosen by the guild's leadership without a public vote (.45, Admin → Settings):
   * no voting board and no write-ins. Appointed comes first: an appointed role is closed altogether.
   */
  const noVoteFor = (key) => {
    const quiet = S.settings?.noVote || [], parent = applicationParent199(key);
    return !appointedTo(key) && (quiet.includes(key) || !!parent && quiet.includes(parent.key));
  };
  /** A leadership role members vote on: what puts an application on the voting board. */
  const votedKey = (k) => isLeadershipKey(k) && !appointedTo(k) && !noVoteFor(k);
  /** The game's party-leader crown: the mark of a role the leadership chooses itself. */
  const crown = (alt = "") => h("img", { class: "tick", src: art("leader"), alt, width: "16", height: "16" });
  const NO_VOTE_TEXT = "No public vote: the guild's leadership reads the applications and chooses.";

  // ---------------------------------------------------------------- what each role involves (.44)
  /** A position from the page's list, for a position or role key ("class_lead:mage" is the Class Lead). */
  const positionOf = (key) => byKey(M().positions, String(key || "").startsWith("class_lead:") ? "class_lead" : key);
  /** Who holds a position by appointment, as its card shows it: Class Lead only once every class is appointed. */
  const holderOf = (p) => (p.key === "class_lead" ? (M().classes.length && M().classes.every((c) => appointedTo(`class_lead:${c.key}`)) ? "every class" : "") : appointedTo(p.key));
  /** A position chosen without a public vote, as its card shows it: Class Lead only when no open class is voted on. */
  const noVoteOf = (p) => (p.key === "class_lead"
    ? M().classes.some((c) => noVoteFor(`class_lead:${c.key}`)) && M().classes.every((c) => appointedTo(`class_lead:${c.key}`) || noVoteFor(`class_lead:${c.key}`))
    : noVoteFor(p.key));
  /**
   * A role's description on the quest parchment: what it is, how long it takes, who it works with, what it comes with in
   * game (.46: the guild rank and the Olympus addon's title), its responsibilities and what the guild expects. The Roles
   * page, a choice's Details on the application form and the voting board show it.
   */
  function roleInfo(p, { about = true } = {}) {
    const canonical = p && M().roleGuides201?.[p.key];
    if (canonical) return guideBody201(canonical,p,{includeDefinition:about});
    const info = p && p.info;
    if (!info) return null;
    const list = (items) => h("ul", null, (items || []).map((t) => h("li", { text: t })));
    return h("div", { class: "parchment role-info" },
      about ? h("p", { class: "about", text: info.about }) : null,
      h("dl", { class: "role-facts" },
        h("dt", { text: "Time" }), h("dd", { text: info.time }),
        info.works ? [h("dt", { text: "Works with" }), h("dd", { text: info.works })] : null,
        info.game ? [h("dt", { text: "In game" }), h("dd", { text: info.game })] : null),
      h("h3", { class: "role-subhead", text: "Responsibilities" }), list(info.duties),
      h("h3", { class: "role-subhead", text: "Expectations" }), list(info.expect));
  }
  /** A role's description in a dialog; with onChoose it also offers to make the role the first choice. */
  function roleDialog(p, { onChoose = null, current = false } = {}) {
    if (!p) return;
    const holder = holderOf(p);
    const id = "rd" + Math.random().toString(36).slice(2, 8);
    const close = h("button", { class: "btn", type: "button", text: "Close" });
    const choose = onChoose && !reservedKey201(p.key) && !holder && !current ? h("button", { class: "btn", type: "button", text: "Choose as my first choice" }) : null;
    const d = dialog(h("div", { class: "role-dialog" },
      h("h2", { id }, posIcon(p.key, "s"), " ", p.label),
      holder ? h("p", { class: "appointed-line" }, tick(), h("span", null, appointmentLabelNode(p.key, holder, false, true), " This role takes no applications.")) : null,
      reservedKey201(p.key) ? h("p", {class:"reserved-explanation201",text:reservedNotice201}) : !holder && noVoteOf(p) ? h("p", { class: "novote-line" }, crown(), NO_VOTE_TEXT) : null,
      current ? h("p", { class: "appointed-line" }, tick(), "Your first choice.") : null,
      roleInfo(p),
      h("div", { class: "btn-row mt" }, choose, close)));
    d.setAttribute("aria-labelledby", id);
    close.addEventListener("click", () => d.close());
    if (choose) choose.addEventListener("click", () => { d.close(); onChoose(); });
    const dispose = hydrateAppointmentNames(d, () => d.open && d.isConnected);
    d.addEventListener("close", dispose);
    return d;
  }

  function clsLabel(key) {
    if (key === "undecided") return h("span", { class: "cls muted", text: "Class undecided" });
    const c = byKey(M().classes, key);
    if (!c) return null;
    const s = h("span", { class: "cls" }, classIcon(key), c.label);
    s.style.color = c.color;
    return s;
  }

  // ---------------------------------------------------------------- API
  class ApiError extends Error {
    constructor(status, data) {
      super((data && data.message) || (data && data.error === "site_access_unavailable" ? "Your current access could not be checked. Please wait a moment and try again." : `Request failed (${status}).`));
      this.status = status;
      this.data = data || {};
    }
  }
  // This page's version, sent with every call. The Worker refuses saves from a page older than itself (a page opened
  // before an update would send an old shape), so it must match PAGE_VERSION in src/site-core.ts.
  const PAGE_VERSION = "2";
  const WRITE_ANSWER_LOST = "The answer did not arrive, so it is not known whether this took effect. Reload the page and check before you repeat it.";
  const READ_UNAVAILABLE = "The site could not read its data for a moment. Please try again.";
  let boardSummaryRead = null; // Session-memory counts only, never candidate records or write authority.
  const SESSION_ENDED_ENTRY = "/?entry=session-ended";
  let endingSiteSession = false;
  function endSiteSession() {
    if (endingSiteSession) return;
    endingSiteSession = true;
    decisionActorRevision++;
    S.signedIn = false;
    toast("You were signed out. Sign in with Discord again.", "bad");
    dirtyKeys.clear();
    render();
    try { location.replace(SESSION_ENDED_ENTRY); } catch { /* The transition keeps a direct link if navigation is blocked. */ }
  }
  // `options.live`: the view-liveness of the operation (F4b.1, 15 Oct 2026). When it is given and false at reply time, the shell is
  // left alone (no sign-out, toast, render or reload notice from an operation whose view is gone); the error is still thrown.
  async function api(method, path, body, options = {}) {
    if (method !== "GET") boardSummaryRead = null; // A lost write answer must invalidate the read cache too.
    const init = { method, headers: { "X-Olympus": PAGE_VERSION, ...(options.headers || {}) }, credentials: "same-origin" };
    if (options.signal) init.signal = options.signal;
    if (options.keepalive === true) init.keepalive = true;
    if (body !== undefined) {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }
    let res;
    try {
      res = await fetch(path, init);
    } catch {
      // Round 4 item 1 (13 Nov 2026): a failed fetch can be an answer lost after the Worker acted, so only a read invites a
      // retry. For a write the message wins over every caller's fallback in explain() and err.message, so none can undo it.
      if (method === "GET" || method === "HEAD") throw new ApiError(0, { message: "The site could not be reached. Check your connection and try again." });
      throw new ApiError(0, { message: WRITE_ANSWER_LOST });
    }
    let data = null;
    let raw = null, bodyReadFailed = false;
    try { raw = await res.text(); } catch { bodyReadFailed = true; }
    if (raw) { try { data = JSON.parse(raw); } catch { data = null; } }
    // .104 (F100-1): a 2xx whose body is present but not readable JSON is an UNKNOWN outcome, never a success: the caller treats it as
    // a lost answer (nothing cleared, renumbered or re-sent on its own). An empty 2xx body (204) stays null for the endpoints that mean it.
    if (res.ok && raw && data === null) throw new ApiError(res.status, { error: "unreadable_answer" });
    const current = typeof options.live !== "function" || options.live();
    if (current && res.status === 503 && path.split("?",1)[0] === "/api/community/raid-planning") {
      const ref = res.headers.get("X-Olympus-Check");
      if (ref && /^[a-f0-9]{8}$/.test(ref)) toast("Access check interrupted. Give an officer this reference if it continues — " + ref, "bad");
    }
    if (res.status === 401) {
      boardSummaryRead = null;
      if (current) endSiteSession();
      throw new ApiError(401, data);
    }
    if (res.status === 409 && data && data.error === "reload") {
      // The site was updated while this page was open: nothing was saved. Offer the reload rather than a dead end.
      if (current) reloadNotice(data.message);
      throw new ApiError(409, Object.assign({}, data, { message: "Nothing was saved: reload the page first (your typing is still on this page)." }));
    }
    // sync503 (14 Nov 2026): read_unavailable is the Worker's answer to a GET or HEAD whose read failed for a storage reason.
    // The page owns its sentence, so every caller that shows the answer's message shows exactly it. Any other method never
    // reads as retryable: the message is dropped and the caller's own wording for an unknown outcome applies.
    if (!res.ok && data && data.error === "read_unavailable") data = method === "GET" || method === "HEAD" ? { error: data.error, message: READ_UNAVAILABLE } : { error: data.error };
    if (!res.ok || bodyReadFailed) { const error = new ApiError(res.status, bodyReadFailed ? { error: "unreadable_answer" } : data); if(res.status===429){const seconds=Number(res.headers.get("Retry-After"));error.retryAfterSeconds=Number.isFinite(seconds)&&seconds>0?Math.min(900,Math.ceil(seconds)):60;} throw error; }
    return data;
  }
  // Optional census previews keep their raw lexical JSON and never use api() reserialization.
  const CENSUS_INPUT_BYTES = 327680, CENSUS_RESPONSE_BYTES = 524288, CENSUS_ATTEMPT_MS = 15000, CENSUS_VISIBLE_MS = 900000;
  let disposeCensusPreview = null;
  function censusBytes(value, limit) {
    if (typeof value !== "string" || value.length > limit) return false;
    for (let i = 0; i < value.length; i++) {
      const c = value.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff) { const next = value.charCodeAt(++i); if (!(next >= 0xdc00 && next <= 0xdfff)) return false; }
      else if (c >= 0xdc00 && c <= 0xdfff) return false;
    }
    return new TextEncoder().encode(value).byteLength <= limit;
  }
  function censusReceipt(value) {
    const keys = (v, expected) => !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === expected.length && Object.keys(v).every(key => expected.includes(key));
    const integer = (v, max = 253402300799) => Number.isSafeInteger(v) && v >= 0 && v <= max;
    const text = (v, max) => typeof v === "string" && v.length > 0 && !/[\x00-\x1f\x7f]/.test(v) && censusBytes(v, max);
    if (!keys(value, ["format", "persisted", "sourceVerified", "membershipProof", "receiptNow", "snapshot", "atReceipt"]) || value.format !== "olympus-census-preview-v1" || value.persisted !== false || value.sourceVerified !== false || value.membershipProof !== false || !integer(value.receiptNow)) return false;
    const s = value.snapshot, a = value.atReceipt;
    if (!keys(s, ["format", "addonVersion", "realmGroup", "faction", "observedAt", "source", "membershipProof", "guilds"]) || s.format !== "olympus-census-v1" || s.source !== "community-observation" || s.membershipProof !== false || !text(s.addonVersion, 32) || !text(s.realmGroup, 128) || !["Alliance", "Horde"].includes(s.faction) || !integer(s.observedAt, value.receiptNow) || !Array.isArray(s.guilds) || s.guilds.length > 300) return false;
    if (!keys(a, ["receiptNow", "snapshotAgeSeconds", "guilds"]) || a.receiptNow !== value.receiptNow || a.snapshotAgeSeconds !== value.receiptNow - s.observedAt || !Array.isArray(a.guilds) || a.guilds.length !== s.guilds.length) return false;
    const names = new Set();
    return s.guilds.every((row, i) => {
      if (!row || !text(row.name, 128) || !integer(row.reportedCharacters, 1000) || !integer(row.receivedAt, s.observedAt)) return false;
      const folded = row.name.replace(/[A-Z]/g, c => c.toLowerCase()), age = s.observedAt - row.receivedAt, receiptAge = value.receiptNow - row.receivedAt, fresh = age <= 900, counted = age <= 86400;
      if (names.has(folded) || age > 604800 || row.fresh !== fresh || row.counted !== counted || !keys(row, fresh ? ["name", "reportedCharacters", "receivedAt", "fresh", "counted", "online"] : ["name", "reportedCharacters", "receivedAt", "fresh", "counted"]) || fresh && !integer(row.online, row.reportedCharacters)) return false;
      names.add(folded);
      const received = a.guilds[i];
      return keys(received, ["name", "ageSeconds", "fresh", "counted", "retained"]) && received.name === row.name && received.ageSeconds === receiptAge && received.fresh === (receiptAge <= 900) && received.counted === (receiptAge <= 86400) && received.retained === (receiptAge <= 604800);
    });
  }
  async function censusRawPreview(raw, controller, current, started, deadline) {
    const cancelled = () => new ApiError(0, { error: "preview_cancelled" });
    const ensure = () => { const t = Date.now(); if (controller.signal.aborted || t < started || t >= deadline || !current()) throw cancelled(); };
    let reader = null, rejectAbort = null, finished = false;
    try {
      ensure();
      const interrupted = new Promise((_, reject) => { rejectAbort = () => reject(cancelled()); controller.signal.addEventListener("abort", rejectAbort, { once: true }); });
      interrupted.catch(() => {}); // also handled if fetch throws synchronously before the race is installed
      const pending = Promise.resolve(fetch("/api/community/census/preview", { method: "POST", credentials: "same-origin", headers: { "X-Olympus": PAGE_VERSION, "Content-Type": "application/json" }, body: raw, signal: controller.signal })).then(response => {
        try { ensure(); } catch (error) {
          try { Promise.resolve(response.body?.cancel()).catch(() => {}); } catch { /* a late response has no adoption authority */ }
          throw error;
        }
        return response;
      });
      const response = await Promise.race([pending, interrupted]);
      ensure();
      if (!response.body || typeof response.body.getReader !== "function") throw new ApiError(response.status, { error: "unreadable_answer" });
      reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
      let size = 0, answer = "";
      for (;;) {
        ensure();
        const packet = await Promise.race([reader.read(), interrupted]);
        ensure();
        if (!packet || typeof packet.done !== "boolean") throw new ApiError(response.status, { error: "unreadable_answer" });
        if (packet.done) { finished = true; answer += decoder.decode(); break; }
        if (!(packet.value instanceof Uint8Array) || packet.value.byteLength > CENSUS_RESPONSE_BYTES - size) throw new ApiError(response.status, { error: "unreadable_answer" });
        size += packet.value.byteLength;
        answer += decoder.decode(packet.value, { stream: true });
      }
      ensure();
      let value;
      try { value = JSON.parse(answer); } catch { throw new ApiError(response.status, { error: "unreadable_answer" }); }
      if (!response.ok) throw new ApiError(response.status, { error: typeof value?.error === "string" ? value.error : "preview_failed" });
      if (!censusReceipt(value)) throw new ApiError(response.status, { error: "unreadable_answer" });
      return value;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(0, { error: controller.signal.aborted ? "preview_cancelled" : "preview_failed" });
    } finally {
      if (rejectAbort) controller.signal.removeEventListener("abort", rejectAbort);
      if (!finished) controller.abort();
      if (reader) {
        if (!finished) { try { Promise.resolve(reader.cancel()).catch(() => {}); } catch { /* no response adoption */ } }
        try { reader.releaseLock(); } catch { /* pending cancellation retains no preview authority */ }
      }
    }
  }
  function censusFailure(error) {
    const messages = {
      invalid_census: "This export is not valid census JSON. No rows were accepted.",
      body_too_large: "The export exceeds 320 KiB. Paste a smaller addon export.",
      slow_down: "The preview is busy. Wait a minute before submitting again.",
      body_timeout: "The upload did not finish in time. No preview was accepted.",
      reload: "The site changed. Reload before starting a new preview.",
      not_found: "Census preview is not switched on.",
      guild_unconfirmed: "Your guild membership is not currently confirmed.",
      guild_access_changed: "Your access changed. The preview was cleared.",
      signed_out: "You were signed out. Sign in again before a new preview.",
      preview_cancelled: "The preview was cancelled or timed out. Nothing is displayed.",
      unreadable_answer: "The answer could not be verified. No preview was accepted."
    };
    return messages[codeOf(error)] || "The preview could not be completed. No data is displayed; submit again only when you choose.";
  }

  let reloadShown = false;
  function reloadNotice(message) {
    if (reloadShown) return;
    reloadShown = true;
    const bar = h("div", { class: "notice reload-bar" }, noticeBox("warn", "icon-warning",
      h("p", { text: message || "The site has been updated since this page was opened." }),
      h("p", { class: "small", text: "Copy anything long you typed first: reloading starts the page again." }),
      h("div", { class: "btn-row" }, h("button", { class: "btn small", type: "button", text: "Reload now", onclick: () => { dirtyKeys.clear(); location.reload(); } }))));
    document.body.appendChild(bar);
    stackBars();
  }
  /** .210: the top bar's height while it is pinned; on a phone it scrolls away (app.css) and covers nothing. */
  function pinnedBarHeight() {
    const bar = document.querySelector(".topbar");
    if (!bar) return 0;
    const position = typeof getComputedStyle === "function" ? getComputedStyle(bar).position : "sticky";
    return position === "sticky" || position === "fixed" ? bar.getBoundingClientRect().height : 0;
  }
  let disposeFocusInsets = null;
  function observeFocusInsets() {
    const style = document.documentElement.style;
    if (!style?.setProperty || typeof getComputedStyle !== "function") return;
    disposeFocusInsets?.();
    const bar = app.querySelector(".topbar"), main = app.querySelector("main.shell");
    let savebars = new Set(main?.querySelectorAll(".savebar"));
    const viewport = window.visualViewport;
    const update = () => {
      const top = pinnedBarHeight();
      const stickyLimit = Math.max(0, (viewport?.height ?? window.innerHeight) - top) / 2;
      const bottom = Math.max(0, ...Array.from(savebars, node => {
        const height = node.getBoundingClientRect().height;
        let rules = getComputedStyle(node);
        const inFlow = node.classList.contains("savebar-in-flow");
        if (inFlow || rules.position === "sticky") {
          const oversized = height > stickyLimit;
          if (oversized !== inFlow) {
            node.classList.toggle("savebar-in-flow", oversized);
            rules = getComputedStyle(node);
          }
        }
        return height && (rules.position === "sticky" || rules.position === "fixed") ? height + (parseFloat(rules.bottom) || 0) : 0;
      }));
      style.setProperty("--olympus-focus-top", `${top ? Math.ceil(top) + 12 : 0}px`);
      style.setProperty("--olympus-focus-bottom", `${bottom ? Math.ceil(bottom) + 12 : 0}px`);
    };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    if (bar) observer?.observe(bar);
    for (const savebar of savebars) observer?.observe(savebar);
    const changes = main && typeof MutationObserver === "function" ? new MutationObserver(() => {
      const next = new Set(main.querySelectorAll(".savebar"));
      if (next.size === savebars.size && [...next].every(savebar => savebars.has(savebar))) return;
      for (const savebar of savebars) if (!next.has(savebar)) observer?.unobserve(savebar);
      for (const savebar of next) if (!savebars.has(savebar)) observer?.observe(savebar);
      savebars = next;
      update();
    }) : null;
    changes?.observe(main, { childList: true, subtree: true });
    window.addEventListener("resize", update);
    viewport?.addEventListener("resize", update);
    disposeFocusInsets = () => {
      changes?.disconnect();
      observer?.disconnect();
      window.removeEventListener("resize", update);
      viewport?.removeEventListener("resize", update);
    };
    update();
  }
  /** .109: the reload notice and the receipt bar both sit over the page under the top bar; when both show they stack (in document order) instead of covering each other. */
  function stackBars() {
    let y = pinnedBarHeight() + 8;
    for (const b of document.querySelectorAll(".reload-bar, .receipt-bar")) { if (b.style) b.style.top = `${y}px`; y += b.getBoundingClientRect().height + 8; }
  }

  // ---------------------------------------------------------------- toasts and dialogs
  const toastBox = h("div", { class: "toasts", role: "status", "aria-live": "polite" });
  document.body.appendChild(toastBox);
  // CL2-280 (12 Nov 2026): the stack lets taps through around its toasts (CSS), each toast can be dismissed, a message
  // already showing is renewed instead of repeated, and at most three stay unless errors fill the stack (RC-280 below).
  function toast(msg, kind = "") {
    const text = String(msg);
    for (const old of [...toastBox.children]) if (old.dataset.message === text && old.dataset.kind === kind) dropToast(old);
    const t = h("div", { class: "toast " + kind, "data-message": text, "data-kind": kind }, h("span", { text }),
      h("button", { class: "toast-x", type: "button", "aria-label": "Dismiss message", title: "Dismiss", onclick: () => dropToast(t) }));
    toastBox.appendChild(t);
    // RC-280 (round 3, 12 Nov 2026): the cap never cuts an error short of its 9 s. The oldest non-error toast goes first;
    // when only errors are left to drop, the stack grows.
    while (toastBox.children.length > 3) {
      const old = [...toastBox.children].find(x => x !== t && x.dataset.kind !== "bad");
      if (!old) break;
      dropToast(old);
    }
    t.dataset.timer = String(setTimeout(() => dropToast(t), kind === "bad" ? 9000 : 4500));
  }
  // CL2-280 / CL2-097 follow-up (12 Nov 2026): toasts live outside #app, so the focus memory does not see them. A toast
  // that holds focus when it is dismissed or times out hands focus back to the last control in the page (or to main).
  function dropToast(t) {
    if (!t) return;
    clearTimeout(Number(t.dataset.timer));
    const hadFocus = t.contains(document.activeElement);
    t.remove();
    if (!hadFocus) return;
    const back = lastFocus && lastFocus.isConnected ? lastFocus : app.querySelector("main");
    if (!back) return;
    if (back.tagName === "MAIN" && !back.hasAttribute("tabindex")) back.setAttribute("tabindex", "-1");
    back.focus({ preventScroll: true });
  }
  // CL2-097 (12 Nov 2026): keyboard focus survives re-renders. When the focused control is replaced (a save re-renders
  // its panel, a dialog closes over a page that changed), focus moves to the control's re-rendered twin, else to the
  // page heading, instead of falling to the document body. A deliberate blur (a click on empty page) clears the memory.
  let lastFocus = null;
  const focusSignature = new WeakMap();
  const signatureOf = el => [el.tagName, el.id || "", el.getAttribute("name") || "", el.getAttribute("href") || "", el.getAttribute("aria-label") || "",
    el.closest?.("[data-field]")?.getAttribute("data-field") || "", (el.textContent || "").trim().slice(0, 80), location.hash];
  document.addEventListener("focusin", event => {
    const el = event.target;
    if (!(el instanceof Element) || el === document.body || !app.contains(el) && !el.closest("dialog")) return;
    lastFocus = el;
    focusSignature.set(el, signatureOf(el));
  });
  document.addEventListener("focusout", event => {
    const el = event.target;
    if (event.relatedTarget) return;
    setTimeout(() => { if (lastFocus === el && el.isConnected && (!document.activeElement || document.activeElement === document.body)) lastFocus = null; }, 0);
  });
  // RC-097 (round 3, 12 Nov 2026): a flow that detaches the focused control and puts it back itself (the Treasury plan's
  // suspend-and-reverify) holds it here, so the global restore cannot move focus first and defeat the flow's own restore,
  // as it did after CL2-097. The returned release lets the global restore act once the flow gives the node up.
  const focusHeld = new WeakSet();
  function holdFocus(el) {
    if (!(el instanceof Element)) return () => {};
    focusHeld.add(el);
    return () => { focusHeld.delete(el); queueMicrotask(() => { if (lastFocus === el && !el.isConnected) restoreFocus(); }); };
  }
  function restoreFocus() {
    const lost = lastFocus;
    if (!lost || lost.isConnected || focusHeld.has(lost) || document.activeElement && document.activeElement !== document.body) return;
    lastFocus = null;
    const sig = focusSignature.get(lost);
    const usable = el => el.isConnected && !el.disabled && !el.closest("[hidden], [inert]") && el.getClientRects().length > 0;
    let twin = null;
    if (sig) {
      const [tag, id, name, href, label, field, text, hash] = sig;
      const pool = hash !== location.hash ? [] : [...app.querySelectorAll(tag.toLowerCase())].filter(usable);
      twin = (id && pool.find(el => el.id === id))
        || pool.find(el => (el.getAttribute("name") || "") === name && (el.getAttribute("href") || "") === href && (el.getAttribute("aria-label") || "") === label
          && (el.closest("[data-field]")?.getAttribute("data-field") || "") === field && (el.textContent || "").trim().slice(0, 80) === text && (name || href || label || field || text));
    }
    const page = app.querySelector("main");
    const target = twin || page?.querySelector("h1") || page;
    if (!target) return;
    if (!twin && !target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  }
  // CL2-104 (12 Nov 2026): a data table without a caption or label is named by the heading above it in its section,
  // and its header cells get a scope. Tables that already carry a name are left as their view made them.
  let tableSeq = 0;
  function labelTables() {
    for (const table of app.querySelectorAll("table:not([data-a11y-table])")) {
      table.setAttribute("data-a11y-table", "");
      for (const th of table.querySelectorAll("thead th:not([scope])")) th.setAttribute("scope", "col");
      for (const th of table.querySelectorAll("tbody th:not([scope])")) th.setAttribute("scope", "row");
      if (table.querySelector(":scope > caption") || table.hasAttribute("aria-label") || table.hasAttribute("aria-labelledby")) continue;
      const scope = table.closest("section, .frame, details, dialog") || table.closest("main");
      if (!scope) continue;
      const before = [...scope.querySelectorAll("h1, h2, h3, h4, summary")].filter(node => !table.contains(node) && node.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING);
      const heading = before.at(-1);
      if (!heading || !heading.textContent.trim()) continue;
      if (!heading.id) heading.id = `table-heading-${++tableSeq}`;
      table.setAttribute("aria-labelledby", heading.id);
    }
  }
  let tablePass = false;
  if (typeof MutationObserver === "function") new MutationObserver(() => {
    if (lastFocus && !lastFocus.isConnected) restoreFocus();
    if (!tablePass) { tablePass = true; Promise.resolve().then(() => { tablePass = false; labelTables(); }); }
  }).observe(document.body, { childList: true, subtree: true });

  let dialogSeq = 0;
  function dialog(content, { wide = false, description = null, initialFocus = null } = {}) {
    const d = h("dialog", { class: wide ? "wide" : "" });
    const opener = document.activeElement instanceof Element && document.activeElement !== document.body ? document.activeElement : null;
    add(d, [h("button", { class: "x", type: "button", "aria-label": "Close", title: "Close", onclick: () => d.close() }), content]);
    // .109: the dialog is named by its own heading
    const head = content && content.querySelector ? content.querySelector("h2, h3") : null;
    if (head) { if (!head.id) head.id = `dialog-title-${++dialogSeq}`; d.setAttribute("aria-labelledby", head.id); }
    if (description) { if (!description.id) description.id = `dialog-description-${++dialogSeq}`; d.setAttribute("aria-describedby", description.id); }
    // CL2-097: closing returns focus to the opener, or to its twin if the page re-rendered meanwhile.
    d.addEventListener("close", () => {
      if (opener && (!lastFocus || d.contains(lastFocus))) lastFocus = opener;
      d.remove();
      if (opener?.isConnected && (!document.activeElement || document.activeElement === document.body)) opener.focus({ preventScroll: true });
      else restoreFocus();
    });
    if (streamShield) { toast("Stream Shield is on. Turn it off to open private dialogs; no action was confirmed."); setTimeout(() => d.dispatchEvent(new Event("close")), 0); return d; }
    document.body.appendChild(d);
    d.showModal();
    if (initialFocus) initialFocus.focus();
    return d;
  }
  function confirmBox(title, body, okText, { danger = false, typeToConfirm = "", extra = null } = {}) {
    return new Promise((resolve) => {
      const input = typeToConfirm ? h("input", { type: "text", "aria-label": `Type ${typeToConfirm} to confirm`, autocomplete: "off" }) : null;
      const ok = h("button", { class: "btn" + (danger ? " danger" : ""), type: "button", text: okText });
      const cancel = h("button", { class: "btn", type: "button", text: "Cancel" });
      if (input) {
        ok.disabled = true;
        input.addEventListener("input", () => { ok.disabled = input.value.trim() !== typeToConfirm; });
      }
      let done = false;
      const description = h("p", { text: body });
      const d = dialog(h("div", null, h("h2", { text: title }), description, extra, input ? h("label", { class: "field" }, h("span", { class: "lab", text: `Type ${typeToConfirm} to confirm` }), input) : null, h("div", { class: "btn-row" }, ok, cancel)), { description, initialFocus: cancel });
      ok.addEventListener("click", () => { if (ok.disabled || (input && input.value.trim() !== typeToConfirm)) return; done = true; d.close(); resolve(true); });
      cancel.addEventListener("click", () => d.close());
      d.addEventListener("close", () => { if (!done) resolve(false); });
    });
  }
  function promptBox(title, body, label, okText, { max = 300, danger = false } = {}) {
    return new Promise((resolve) => {
      const input = h("textarea", { maxlength: String(max), rows: "3" });
      const ok = h("button", { class: "btn" + (danger ? " danger" : ""), type: "button", text: okText });
      const cancel = h("button", { class: "btn", type: "button", text: "Cancel" });
      const description = h("p", { text: body });
      let done = false;
      const d = dialog(h("div", null, h("h2", { text: title }), description, h("label", { class: "field" }, h("span", { class: "lab", text: label }), input), h("div", { class: "btn-row" }, ok, cancel)), { description, initialFocus: danger ? cancel : input });
      cancel.addEventListener("click", () => d.close());
      ok.addEventListener("click", () => { done = true; d.close(); resolve(input.value); });
      d.addEventListener("close", () => { if (!done) resolve(null); });
    });
  }
  function pageHeading218(main) {
    if (!main || !app.contains(main)) return;
    const headings = [...main.querySelectorAll("h1")];
    const authored = headings.filter(node => !node.classList.contains("page-heading218"));
    const promoted = headings.filter(node => node.classList.contains("page-heading218"));
    if (authored.length) {
      for (const node of promoted) node.replaceWith(h("h2", {text:node.textContent,id:node.id || null}));
      // CL2-099 (12 Nov 2026): one H1 per view. A later authored H1 (an admin tool under the Admin heading) becomes an H2
      // that keeps its attributes and content.
      for (const node of authored.slice(1)) {
        const twin = document.createElement("h2");
        const names = typeof node.getAttributeNames === "function" ? node.getAttributeNames() : Object.keys(node.attributes || {});
        for (const name of names) twin.setAttribute(name, node.getAttribute(name));
        while (node.firstChild) twin.appendChild(node.firstChild);
        node.replaceWith(twin);
      }
      return;
    }
    if (promoted.length) return;
    const first = main.querySelector(".frame .plaque h2");
    if (first) first.replaceWith(h("h1", {class:"page-heading218",text:first.textContent,id:first.id || null})); // the id may name a table (CL2-104)
  }
  /** A frame with its title on the header plaque. */
  const frame = (title, aside, ...body) => {
    const section = h("section", { class: "frame" }, h("div", { class: "plaque" }, typeof title === "string" ? h("h2", { text: title }) : title, aside || null), ...body);
    // Delayed frames and embedded workspaces share one heading after attachment.
    Promise.resolve().then(() => pageHeading218(section.closest("main")));
    return section;
  };
  const noticeBox = (kind, iconName, ...body) => h("div", { class: "notice-box " + kind }, iconName ? icon(iconName, "l") : null, h("div", null, ...body));

  // ---------------------------------------------------------------- countdowns
  function countdown(target, { onDone, doneText = "Open now" } = {}) {
    const box = h("div", { class: "count", role: "timer" });
    const nums = {};
    for (const [k, lab] of [["d", "Days"], ["h", "Hours"], ["m", "Minutes"], ["s", "Seconds"]]) {
      nums[k] = h("span", { class: "num", text: "0" });
      box.appendChild(h("div", { class: "unit" }, nums[k], h("span", { class: "lab", text: lab })));
    }
    let fired = false;
    const tick = () => {
      const left = Math.max(0, Math.floor(target - nowMs() / 1000));
      if (left <= 0) {
        clear(box).appendChild(h("div", { class: "unit" }, h("span", { class: "num", text: doneText })));
        if (!fired) { fired = true; if (onDone) setTimeout(onDone, 50); }
        return false;
      }
      nums.d.textContent = String(Math.floor(left / 86400));
      nums.h.textContent = String(Math.floor((left % 86400) / 3600)).padStart(2, "0");
      nums.m.textContent = String(Math.floor((left % 3600) / 60)).padStart(2, "0");
      nums.s.textContent = String(left % 60).padStart(2, "0");
      return true;
    };
    if (tick()) {
      const id = setInterval(() => { if (!tick()) clearInterval(id); }, 1000);
      timers.push(id);
    }
    return box;
  }

  // ---------------------------------------------------------------- the weekly grid
  // The saved 168 UTC hours use a fixed reference week. Recover the applicant's original wall-clock
  // hours first, then project a dated week for the viewer. Never resave the viewer's projection.
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const myZone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; } })();
  function zoneOffset(tz) {
    // Minutes to add to UTC for local time in `tz`, in the reference week.
    const at = new Date((M().avail.reference || 1794398400) * 1000);
    try {
      const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(at).map((p) => [p.type, p.value]));
      return Math.round((Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute) - at.getTime()) / 60000);
    } catch {
      return 0;
    }
  }
  const zoneOk = (tz) => {
    if (typeof tz !== "string" || !/^[a-z][a-z0-9_+-]{0,30}(?:\/[a-z0-9_+-]{1,30}){0,2}$/i.test(tz)) return false;
    try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
  };
  const mod = (n, m) => ((n % m) + m) % m;
  const utcHour = (localHour, off) => mod(Math.floor((localHour * 60 - off) / 60), 168);
  function bitsFromHex(hex) {
    const out = new Array(168).fill(0);
    if (!/^[0-9a-f]{42}$/.test(hex || "")) return out;
    for (let i = 0; i < 42; i++) { const v = parseInt(hex[i], 16); out[i * 4] = (v >> 3) & 1; out[i * 4 + 1] = (v >> 2) & 1; out[i * 4 + 2] = (v >> 1) & 1; out[i * 4 + 3] = v & 1; }
    return out;
  }
  function hexFromBits(bits) {
    let s = "";
    for (let i = 0; i < 168; i += 4) s += ((bits[i] ? 8 : 0) | (bits[i + 1] ? 4 : 0) | (bits[i + 2] ? 2 : 0) | (bits[i + 3] ? 1 : 0)).toString(16);
    return s;
  }
  function localWeek(bits, tz) {
    const off = zoneOffset(tz);
    return bits.map((_, i) => !!bits[utcHour(i, off)]);
  }
  function blocksFromBits(bits, tz) {
    const hours = localWeek(bits, tz);
    // Discord accepts hourly ranges. Editing another answer must not round them to three-hour blocks.
    const span = hours.every((on, i) => on === hours[i - i % 3]) ? 3 : 1;
    return DAYS.map((_, d) => Array.from({ length: 24 / span }, (_, b) => hours[d * 24 + b * span]));
  }
  function bitsFromBlocks(blocks, tz) {
    const off = zoneOffset(tz), span = 24 / blocks[0].length;
    const bits = new Array(168).fill(0);
    blocks.forEach((row, d) => row.forEach((on, b) => { if (on) for (let i = 0; i < span; i++) bits[utcHour(d * 24 + b * span + i, off)] = 1; }));
    return bits;
  }
  // .372: the canonical reference week preserves each applicant's *local* hours. Sample real
  // instants for the chosen viewer week to respect both clocks, skipped hours and repeated hours.
  // A quarter hour covers the current IANA offsets, including Newfoundland and Kathmandu.
  function scheduleWeek(a, viewer, compare, week, now = Date.now()) {
    const day = 1440, monday = 4 * day; // 5 January 1970
    const clocks = new Map();
    function clock(zone) {
      if (!clocks.has(zone)) {
        const fmt = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric",
          month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
        clocks.set(zone, minute => {
          const p = Object.fromEntries(fmt.formatToParts(minute * 60000).map(v => [v.type, v.value]));
          return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) / 60000;
        });
      }
      return clocks.get(zone);
    }
    function schedule(row) {
      const zone = zoneOk(row.availTz) ? row.availTz : "UTC";
      const on = localWeek(bitsFromHex(row.avail), zone);
      return { at: clock(zone), on: local => on[mod(Math.floor((local - monday) / 60), 168)] };
    }
    const here = clock(viewer), source = schedule(a), mine = compare && schedule(compare);
    const today = here(Math.floor(now / 60000));
    const start = today - mod(today - monday, day * 7) + week * day * 7;
    const end = start + day * 7, ranges = [];
    const localOffsets = new Set(), sourceOffsets = new Set();
    let sharedMinutes = 0;
    for (let t = start - 14 * 60; t < end + 14 * 60; t += 15) {
      const local = here(t);
      if (local < start || local >= end) continue;
      const original = source.at(t);
      localOffsets.add(local - t);
      sourceOffsets.add(original - t);
      if (!source.on(original)) continue;
      const overlap = !!mine && mine.on(mine.at(t));
      if (overlap) sharedMinutes += 15;
      const prev = ranges.at(-1);
      // Break on midnight in either zone, a clock change, a gap or a change in shared hours.
      if (prev && prev.t + prev.length === t && prev.local + prev.length === local &&
          prev.original + prev.length === original && local % day && original % day && prev.overlap === overlap)
        prev.length += 15;
      else ranges.push({t, local, original, overlap, length:15});
    }
    return { start, end, ranges, sharedMinutes, viewerChange: localOffsets.size > 1, sourceChange: sourceOffsets.size > 1 };
  }
  function availabilityPanel(a, viewer = myZone, compare = false) {
    if (!/^[0-9a-f]{42}$/.test(a.avail || "")) return null;
    const mine = compare && ["submitted","reviewing","accepted"].includes(S.application?.status) &&
      /^[0-9a-f]{42}$/.test(S.application.avail || "") ? S.application : null;
    if (!zoneOk(viewer)) viewer = "UTC";
    const source = zoneOk(a.availTz) ? a.availTz : null;
    const dayLabel = new Intl.DateTimeFormat("en-US", {timeZone:"UTC", weekday:"short", month:"short", day:"numeric"});
    const date = minute => dayLabel.format(minute * 60000);
    const hhmm = minutes => String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0");
    const slot = (minute, row, shifted) => {
      const start = mod(minute, 1440), offset = minute - row.t;
      const suffix = shifted ? " UTC" + (offset < 0 ? "−" : "+") + hhmm(Math.abs(offset)) : "";
      return h("div", null, h("span", {text:date(minute)}), h("b", {text:hhmm(start) + "–" + hhmm(start + row.length) + suffix}));
    };
    const weeks = h("select", {"aria-label":"Availability week"},
      h("option", {value:"0",text:"This week"}), h("option", {value:"1",text:"Next week"}));
    const view = h("div", {"aria-live":"polite"});
    function draw() {
      const data = scheduleWeek(a, viewer, mine, weeks.value === "1" ? 1 : 0);
      const heading = (name, zone) => h("div", null, h("strong", {text:name}), h("span", {text:zone.replace(/_/g, " ")}));
      const lines = h("div", {class:"availability-slots372"},
        h("div", {class:"availability-pair372"}, heading("Your time", viewer), heading(source ? "Entered time" : "Saved time", source || "UTC")));
      for (const row of data.ranges) {
        add(lines, h("div", {class:"availability-pair372" + (row.overlap ? " shared" : "")},
          slot(row.local, row, data.viewerChange), slot(row.original, row, data.sourceChange),
          row.overlap && h("small", {text:"Also in your schedule"})));
      }
      const dates = date(data.start) + " – " + date(data.end - 1);
      const comparison = mine ? " · " + plural(data.sharedMinutes / 60, "hour") + " in common with your saved application" : "";
      clear(view);
      add(view, [h("p", {class:"small", text:dates + comparison}),
        data.ranges.length ? lines : h("p", {text:"No hours marked for this week."}),
        !source && h("p", {class:"muted small", text:"This earlier application has no usable time zone. Its saved hours use UTC."}),
        (data.sourceChange || data.viewerChange) && h("p", {class:"muted small", text:"The clocks change this week. UTC offsets distinguish the time ranges."})]);
    }
    // A saved application can be expanded inside the editor. Browsing weeks must not dirty that draft.
    weeks.addEventListener("input", e => e.stopPropagation());
    weeks.addEventListener("change", e => { e.stopPropagation(); draw(); });
    draw();
    return h("section", {class:"availability372"},
      h("div", {class:"btn-row"}, icon("icon-clock"), h("h3", {text:"Weekly availability"}), weeks), view);
  }
  function reviewAnswers(review) {
    const panel = availabilityPanel(review, myZone, true);
    const details = h("dl", {class:"reviewAnswers370"});
    for (const field of review.fields) {
      if (panel && field.label === "Weekly availability") continue;
      add(details, [h("dt", {text:field.label}), h("dd", {text:field.value})]);
    }
    return [details, panel];
  }
  /** Raid evenings: the same count the Worker makes (its windows come in meta.avail.prime). */
  function fitOf(bits) {
    const p = M().avail.prime;
    const count = (ev) => ev.filter((hours) => hours.filter((x) => bits[x]).length >= p.min).length;
    return { na: count(p.na || []), eu: count(p.eu || []) };
  }
  function fitView(fit, { compact = false } = {}) {
    if (!fit) return h("span", { class: "fit muted", text: "No times given" });
    if (compact) return h("span", { class: "fit-compact", title: "Raid evenings a week this person can make (at least three of the five evening hours)" }, "NA ", h("b", { text: String(fit.na) }), " · EU ", h("b", { text: String(fit.eu) }));
    const pips = (n) => h("span", { class: "pips", "aria-hidden": "true" }, Array.from({ length: 7 }, (_, i) => h("i", { class: i < n ? "on" : "" })));
    return h("span", { class: "fit", title: "Raid evenings a week this person can make (at least three of the five evening hours)" },
      h("span", null, "NA ", h("b", { text: `${fit.na}/7` }), pips(fit.na)),
      h("span", null, "EU ", h("b", { text: `${fit.eu}/7` }), pips(fit.eu)));
  }
  /** The grid itself. With onChange it can be edited (click or drag across blocks); without, it only shows. */
  let painting = null; // true or false while a drag across the grid is marking or clearing blocks
  window.addEventListener("pointerup", () => { painting = null; });
  window.addEventListener("pointercancel", () => { painting = null; });
  function availGrid(blocks, { onChange, label = "When you can play" } = {}) {
    const table = h("table", { class: "grid-avail" + (onChange ? "" : " readonly"), "aria-label": label });
    const head = h("tr", null, h("th", { class: "t", scope: "col", text: "" }), DAYS.map((d, i) => h("th", { scope: "col", title: DAY_NAMES[i], text: d })));
    const body = h("tbody");
    const set = (btn, d, b, on) => {
      if (blocks[d][b] === on) return;
      blocks[d][b] = on;
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      if (onChange) onChange();
    };
    const span = 24 / blocks[0].length;
    const blockLabel = (b) => `${String(b * span).padStart(2, "0")}\u2013${String((b + 1) * span).padStart(2, "0")}`;
    for (let b = 0; b < blocks[0].length; b++) {
      const tr = h("tr", null, h("th", { class: "t", scope: "row", text: blockLabel(b) }));
      for (let d = 0; d < 7; d++) {
        const btn = h("button", { type: "button", "aria-pressed": blocks[d][b] ? "true" : "false", "aria-label": `${DAY_NAMES[d]} ${blockLabel(b)}`, title: `${DAY_NAMES[d]} ${blockLabel(b)}`, tabindex: onChange ? "0" : "-1" });
        if (onChange) {
          btn.addEventListener("pointerdown", (e) => { e.preventDefault(); painting = !blocks[d][b]; set(btn, d, b, painting); });
          btn.addEventListener("pointerenter", () => { if (painting !== null) set(btn, d, b, painting); });
          btn.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); set(btn, d, b, !blocks[d][b]); } });
        }
        tr.appendChild(h("td", null, btn));
      }
      body.appendChild(tr);
    }
    add(table, [h("thead", null, head), body]);
    return h("div", { class: "avail-wrap" }, table);
  }
  const zoneName = (tz) => {
    const off = zoneOffset(tz);
    const sign = off < 0 ? "−" : "+";
    const a = Math.abs(off);
    return `${tz.replace(/_/g, " ")} (UTC${sign}${Math.floor(a / 60)}${a % 60 ? ":" + String(a % 60).padStart(2, "0") : ""} in November)`;
  };
  const LATAM = /^America\/(Mexico_City|Monterrey|Merida|Cancun|Tijuana|Chihuahua|Hermosillo|Mazatlan|Bogota|Lima|Santiago|Argentina\/.*|Buenos_Aires|Sao_Paulo|Caracas|La_Paz|Montevideo|Asuncion|Guayaquil|Panama|Costa_Rica|Guatemala|El_Salvador|Tegucigalpa|Managua|Havana|Santo_Domingo|Belem|Fortaleza|Recife|Manaus|Bahia|Cuiaba|Campo_Grande|Porto_Velho|Rio_Branco|Maceio|Araguaina|Belize|Paramaribo|Cayenne)$/;
  function regionFromZone(tz) {
    if (/^Europe\//.test(tz) || /^Atlantic\/(Reykjavik|Canary|Madeira|Faroe|Azores)$/.test(tz)) return "eu";
    if (/^(Australia\/|Pacific\/(Auckland|Chatham|Fiji))/.test(tz)) return "oce";
    if (/^Asia\//.test(tz)) return "asia";
    if (LATAM.test(tz)) return "latam";
    if (/^(America\/|Pacific\/Honolulu|US\/|Canada\/)/.test(tz)) {
      const off = zoneOffset(tz);
      return off <= -480 ? "na_west" : off === -420 ? "na_mountain" : off === -360 ? "na_central" : "na_east";
    }
    return "";
  }

  // ---------------------------------------------------------------- people: pick from Discord or type a name
  const TYPED_RE = /^[\p{L}\p{N}][\p{L}\p{N} '._-]*$/u;
  function typedProblem(s) {
    if ([...s].length < 2) return "Type at least two characters.";
    if ([...s].length > 40) return "At most 40 characters.";
    if (/[<>@#]|https?:|www\.|discord\.gg|\.com\b/i.test(s)) return "Just the name, please: no links, mentions or tags.";
    if (!TYPED_RE.test(s)) return "Letters, digits, spaces, apostrophes, dots, dashes and underscores only.";
    return "";
  }
  function avatarEl(p) {
    if (p.kind === "discord") return discordAvatar(p, { width: "32", height: "32", loading: "lazy" });
    return h("img", { class: "typed-icon", src: art("icon-names"), alt: "", width: "32", height: "32" }); // .112: a typed name shows the official scroll icon (INV_Scroll_03), not a letter badge
  }
  function personRow(p, { onRemove, extra, note } = {}) {
    return h("div", { class: "person" },
      avatarEl(p),
      h("div", { class: "nm" },
        h("b", { text: p.label }),
        h("small", { text: p.kind === "name" ? "typed by hand (not picked from Discord)" : "Discord member" }),
        note || null),
      extra || null,
      onRemove ? h("button", { class: "x", type: "button", title: "Remove", "aria-label": `Remove ${p.label}`, onclick: onRemove }) : null);
  }
  // Answers already fetched on this page, by query, for five minutes: the same letters are never asked for twice.
  const searchCache = new Map();
  async function searchPeople(q, appointmentOnly = false, live) {
    // Appointment standing is a current admin hint. Do not reuse the ordinary five-minute name cache.
    if (appointmentOnly) return api("GET", "/api/search?purpose=appointment&q=" + encodeURIComponent(q), undefined, { live });
    const key = q.toLowerCase();
    const hit = searchCache.get(key);
    if (hit && Date.now() - hit.at < 300000) return hit.res;
    const res = await api("GET", "/api/search?q=" + encodeURIComponent(q), undefined, { live });
    if (!res.limited && !res.unavailable) searchCache.set(key, { at: Date.now(), res });
    return res;
  }

  /** A search box over Asmongold's Discord (via the Worker) with a "type the name instead" fallback. */
  function picker({ placeholder = "Search Discord by name…", onPick, allowTyped = true, allowSelf = false, appointmentOnly = false, exclude = () => false, label = "Find someone", isCurrent = () => true }) {
    const id = "pk" + Math.random().toString(36).slice(2, 8);
    const input = h("input", { type: "search", id, placeholder, autocomplete: "off", spellcheck: "false", role: "combobox", "aria-expanded": "false", "aria-controls": id + "-list", "aria-autocomplete": "list" });
    const onlySite = h("input", { type: "checkbox" });
    // Keep the native checkbox in the tab order. The popup stays open while focus
    // moves inside this picker, rather than hiding its filter when the input blurs.
    const tools = h("label", { class: "list-tools" }, onlySite, h("span", { text: "Only people with a current site profile" }));
    onlySite.addEventListener("change", () => { if (last) build(last.res, last.q); });
    const rowsBox = h("div", { role: "listbox", id: id + "-list" });
    const list = h("div", { class: "list", hidden: true }, tools, rowsBox);
    const root = h("div", { class: "picker" }, h("label", { class: "sr", for: id, text: label }), input, list);
    let items = [];
    let active = -1;
    let timer = 0;
    let seq = 0;
    let last = null;
    // CL2-258 (Codex 59fd954, 12 Nov 2026): only an administrator's search says who has a site profile, and it says so
    // with siteProfilesVisible: true. Any other reply (a member's, an empty or an unavailable one) gets no filter and no badge.
    // Round 3 (second review, 13 Nov 2026): the "verified in game" badge follows the same rule as the site-profile badge.
    let profiles = false;
    const selectable = it => (allowSelf || !it.self) && !exclude(it) && (!appointmentOnly || it.appointmentStatus === "eligible");
    const appointmentHint = it => it.appointmentStatus === "eligible" ? "Discord membership confirmed. No website sign-in is required; Save checks again."
      : "Currently unavailable for publication. Check current Discord membership and account standing, then search again.";
    const close = () => { clearTimeout(timer); timer = 0; seq++; list.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); active = -1; };
    const open = () => { list.hidden = false; input.setAttribute("aria-expanded", "true"); };
    // Hiding the filter while it has focus would drop focus to the page and close the list; focus returns to the search box.
    const showTools = on => { if (!on && document.activeElement === onlySite) input.focus(); tools.hidden = !on; };
    const state = (msg, withTools = false) => { showTools(withTools && profiles); clear(rowsBox).appendChild(h("div", { class: "state", text: msg })); open(); };
    function draw(notes = []) {
      clear(rowsBox);
      showTools(!!(profiles && last && (last.res.results || []).length));
      items.forEach((it, i) => {
        const disabled = !selectable(it);
        const row = h("div", { class: "row", role: "option", "aria-selected": i === active ? "true" : "false", "aria-disabled": disabled ? "true" : "false", id: `${id}-o${i}` },
          it.typed ? h("img", { class: "typed-icon", src: art("icon-names"), alt: "" }) : discordAvatar(it), // Only authenticated Discord lookup results may use this bounded avatar.
          h("div", { class: "nm" }, h("div", { text: it.typed ? `Add “${it.label}” by name` : it.shown || it.label }), it.typed ? h("div", { class: "sub", text: "For someone who is not on Discord, or could not be found" }) : appointmentOnly ? h("div", { class: "sub", text: appointmentHint(it) }) : null),
          it.self ? h("span", { class: "badge muted", text: "you" }) : null,
          !it.typed && it.onSite ? h("span", { class: "badge", text: "site profile" }) : null,
          !it.typed && it.linked ? h("span", { class: "badge green", text: "verified in game" }) : null,
          disabled && !it.self ? h("span", { class: "badge muted", text: appointmentOnly && it.appointmentStatus !== "eligible" ? "unavailable" : "added" }) : null);
        row.addEventListener("mousedown", (e) => { e.preventDefault(); choose(i); });
        rowsBox.appendChild(row);
      });
      for (const n of notes) rowsBox.appendChild(h("div", { class: "state", text: n }));
      if (active >= 0) input.setAttribute("aria-activedescendant", `${id}-o${active}`);
      open();
    }
    function build(res, q) {
      if (!res || typeof res !== "object") res = { results: [], unavailable: true };
      // The filter is hidden and cleared before the results are filtered, so a box ticked on an earlier reply cannot empty this list.
      profiles = res.siteProfilesVisible === true;
      if (!profiles) { showTools(false); onlySite.checked = false; }
      items = (res.results || [])
        .filter((r) => !onlySite.checked || r.onSite)
        .map((r) => ({ kind: "discord", key: r.id, label: r.label, shown: r.shown, avatarUrl: r.avatarUrl, self: r.self, onSite: profiles && r.onSite === true, linked: profiles && r.linked === true, appointmentStatus: r.appointmentStatus })); // .114: shown = every differing name; label = what a pick stores
      const problem = typedProblem(q);
      if (allowTyped && !problem) items.push({ kind: "name", key: q.toLowerCase().replace(/\s+/g, " "), label: q.replace(/\s+/g, " "), typed: true });
      active = items.findIndex(selectable);
      const notes = [];
      if (res.limited) notes.push("Discord is limiting searches right now; results may be missing. Try again in a few seconds.");
      if (res.unavailable) notes.push(allowTyped ? "Discord search is unavailable right now. You can still add the name by hand." : "Discord search is unavailable right now. Try again shortly.");
      if (!items.length) return state(notes[0] || (profiles && onlySite.checked && (res.results || []).length ? "None of these accounts has a current site profile." : allowTyped ? problem || "Nobody found." : "Nobody found."), (res.results || []).length > 0);
      draw(notes);
    }
    async function run() {
      if (!isCurrent()) { close(); return; }
      const q = input.value.trim().replace(/^@/, "");
      if ([...q].length < 2) { close(); return; }
      const my = ++seq;
      state("Searching…");
      let res;
      try { res = await searchPeople(q, appointmentOnly, isCurrent); } catch (e) { res = { results: [], unavailable: e.status !== 429, limited: e.status === 429 }; }
      if (my !== seq || !isCurrent()) return;
      last = { res, q };
      build(res, q);
    }
    function choose(i) {
      if (!isCurrent()) { close(); return; }
      const it = items[i];
      if (!it || !selectable(it)) return;
      onPick({ kind: it.kind, key: it.key, label: it.label, avatarUrl: it.avatarUrl || null });
      input.value = "";
      items = [];
      last = null;
      close();
      input.focus();
    }
    input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 450); });
    input.addEventListener("keydown", (e) => {
      if (list.hidden && e.key === "ArrowDown") { run(); return; }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!items.length) return;
        const step = e.key === "ArrowDown" ? 1 : -1;
        let i = active;
        for (let n = 0; n < items.length; n++) {
          i = (i + step + items.length) % items.length;
          if (selectable(items[i])) break;
        }
        active = selectable(items[i]) ? i : -1;
        draw();
      } else if (e.key === "Enter") {
        if (!list.hidden && active >= 0) { e.preventDefault(); choose(active); }
      } else if (e.key === "Escape") close();
    });
    root.addEventListener("focusout", () => setTimeout(() => { if (!root.contains(document.activeElement)) close(); }, 120));
    root.addEventListener("keydown", e => { if (e.key === "Escape" && e.target === onlySite) { close(); input.focus(); } });
    return root;
  }

  // ---------------------------------------------------------------- page chrome
  const signInIcon = () => icon("pos-community", "discord-mark");
  const signInButton = (big = true) => h("a", { class: "btn" + (big ? " big" : " small"), href: "/auth/login" }, signInIcon(), "Sign in with Discord");
  // .111: the Olympus crest (the guild's own logo, as on guild.roachcouncil.com) is the website's one exception to the official game art (Viktor, 1 Oct 2026)
  const brand = () => h("a", { class: "brand", href: "#/" }, h("img", { src: "/static/olympus-icon.png", alt: "", width: "44", height: "44" }), h("span", null, h("b", { text: "Olympus" }), h("small", { text: "FOREVER" })));

  // .170: ordinary navigation disclosures, not ARIA application menus. Only one
  // is open; fine-mouse hover has a small bridge, while tap and keyboard stay explicit.
  let navCloseTimer = 0;
  const cancelNavClose = () => { clearTimeout(navCloseTimer); navCloseTimer = 0; };
  function closeNavMenus(except = null) {
    cancelNavClose();
    for (const menu of app.querySelectorAll("nav.nav details.nav-group")) {
      if (menu === except) continue;
      menu.removeAttribute("open");
      menu.querySelector("summary").setAttribute("aria-expanded", "false");
    }
  }
  function openNavMenu(menu, open) {
    if (open) closeNavMenus(menu);
    if (open) menu.setAttribute("open", "");
    else menu.removeAttribute("open");
    menu.querySelector("summary").setAttribute("aria-expanded", String(open));
    // CL2-321 (12 Nov 2026): a long menu on a short screen scrolls inside itself instead of running off the bottom.
    const list = menu.querySelector(".nav-menu");
    if (open && list?.style && typeof window.innerHeight === "number") {
      list.style.maxHeight = "";
      const top = list.getBoundingClientRect().top;
      if (top + list.scrollHeight > window.innerHeight - 8) list.style.maxHeight = `${Math.max(160, Math.floor(window.innerHeight - top - 8))}px`;
    }
  }
  const fineNavMouse = event => event.pointerType === "mouse" && typeof window.matchMedia === "function" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  document.addEventListener("click", event => {
    if (!(event.target instanceof Element) || !event.target.closest("nav.nav details.nav-group")) closeNavMenus();
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    const open = app.querySelector("nav.nav details.nav-group[open]");
    if (!open) return;
    event.preventDefault();
    closeNavMenus();
    open.querySelector("summary").focus();
  });
  /** Whether a header link names the current page. CL2-215 (12 Nov 2026): an Admin menu link stands for its whole admin group. */
  function navCurrent(href, route) {
    const [head, sub = ""] = route.split("/");
    if (href === "#/") return head === "";
    const admin = /^#\/admin(?:\/([^/]+))?$/.exec(href);
    if (admin && head === "admin") {
      const groups = adminGroups();
      const at = Math.max(0, groups.findIndex(([, rows]) => rows.some(([key]) => key === sub)));
      return (admin[1] || "") === groups[at][1][0][0];
    }
    return href.startsWith("#/") && (route === href.slice(2) || route.startsWith(href.slice(2) + "/"));
  }
  function topbar(route) {
    const nav = h("nav", { class: "nav", "aria-label": "Sections" });
    const link = ([href, text]) => h("a", { class: "btn small", href, text, "aria-current": navCurrent(href, route) ? "page" : false });
    const group = (label, links) => {
      const id = "nav-menu-" + label.toLowerCase();
      const summary = h("summary", { class: "btn small", text: label, "aria-expanded": "false", "aria-controls": id });
      const list = h("div", { class: "nav-menu", id }, links.map(link));
      const menu = h("details", { class: "nav-group", name: "olympus-sections" }, summary, list);
      let pointerInside = false;
      summary.addEventListener("click", event => { event.preventDefault(); openNavMenu(menu, pointerInside && event.detail > 0 ? true : !menu.hasAttribute("open")); });
      summary.addEventListener("keydown", event => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault(); openNavMenu(menu, true);
        const targets = menu.querySelectorAll(".nav-menu a");
        const target = event.key === "ArrowUp" ? targets[targets.length - 1] : targets[0];
        if (target) target.focus();
      });
      // CL2-101 (12 Nov 2026): inside an open menu the arrow keys, Home and End move between its links (Escape is handled
      // for every menu at the document); Tab still leaves the menu in page order.
      list.addEventListener("keydown", event => {
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
        const targets = [...list.querySelectorAll("a")];
        if (!targets.length) return;
        const at = targets.indexOf(document.activeElement);
        const next = event.key === "Home" ? 0 : event.key === "End" ? targets.length - 1
          : event.key === "ArrowDown" ? (at + 1) % targets.length : (at <= 0 ? targets.length : at) - 1;
        event.preventDefault();
        targets[next].focus();
      });
      menu.addEventListener("toggle", () => {
        if (menu.hasAttribute("open")) openNavMenu(menu, true);
        else summary.setAttribute("aria-expanded", "false");
      });
      menu.addEventListener("pointerenter", event => {
        if (!fineNavMouse(event)) return;
        pointerInside = true; openNavMenu(menu, true);
      });
      menu.addEventListener("pointerleave", event => {
        if (!fineNavMouse(event)) return;
        pointerInside = false;
        if (!menu.hasAttribute("open")) return;
        cancelNavClose();
        navCloseTimer = setTimeout(() => {
          navCloseTimer = 0;
          const focused = document.activeElement;
          if (!pointerInside && !(focused && focused !== summary && menu.contains(focused))) openNavMenu(menu, false);
        }, 180);
      });
      menu.addEventListener("focusin", event => { cancelNavClose(); if (event.target !== summary) openNavMenu(menu, true); });
      menu.addEventListener("focusout", event => { if (!pointerInside && event.relatedTarget && !menu.contains(event.relatedTarget)) openNavMenu(menu, false); });
      menu.addEventListener("click", event => {
        if (event.defaultPrevented || event.button && event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !event.target.closest || !event.target.closest("a")) return;
        cancelNavClose(); navCloseTimer = setTimeout(() => { navCloseTimer = 0; openNavMenu(menu, false); }, 0);
      });
      return menu;
    };
    if (S.signedIn && !S.denied) {
      add(nav, [["#/", "Home"], ["#/apply", "Apply"], ...(S.user?.canVote ? [["#/vote", "Vote"]] : [])].map(link));
      if (can("confirmedGuildData") && feat("events")) add(nav,h("a", {
        id:"seat-offers417",class:"btn small inv417-link",hidden:true,href:"#/community/raid-planner","aria-live":"polite"
      }));
      if (can("applicantWrite")) {
        add(nav, group("Community", visibleCommunitySections().map(({ href, label }) => [href, label])));
      }
      const resources = [["#/guides", "Forever guides"], ["#/talents", "Talent calculator"], ["#/addons", "Addons"], ["#/updates", "Game updates"]];
      if (S.qrVerification && S.qrVerification.enabled === true) resources.push(["/static/qr-phase1.html", "Verify in game"]);
      add(nav, group("Resources", resources));
    }
    // .210: a mid-session 401 signs the page out, and the staff menu and Stream Shield go with it.
    // CL2-215: the former one-link Staff menu is the Admin menu, one link per admin group (its first page).
    if (S.signedIn && !S.denied && S.user && S.user.isAdmin) add(nav, group("Admin", adminGroups().map(([label, rows]) => ["#/admin" + (rows[0][0] ? "/" + rows[0][0] : ""), label])));
    let shield = null;
    if (S.signedIn && !S.denied && S.user && (S.user.isAdmin || S.user.canUseStreamShield === true)) {
      // Owner .198: compact, named icon control; the preference remains presentation-only.
      shield = h("button", { class: "btn small stream-shield-toggle", type: "button", "aria-label": "Stream Shield", "aria-pressed": String(streamShield), title: "Stream Shield" }, icon("icon-shield"));
      shield.addEventListener("click", () => {
        streamShield = !streamShield;
        try { sessionStorage.setItem("olympus.streamShield", streamShield ? "on" : "off"); } catch { /* Presentation still changes for this page. */ }
        if (streamShield) { const dialogs = [...document.querySelectorAll("dialog")].filter(open => open.open); for (const open of dialogs) open.close(); if (dialogs.length) toast("Stream Shield closed the private dialog. No pending action was confirmed."); }
        document.documentElement.setAttribute("data-stream-shield", streamShield ? "on" : "off");
        shield.setAttribute("aria-pressed", String(streamShield));
      });
    }
    const who = S.signedIn && S.user
      ? h("div", { class: "who" },
          ownAvatar(S.user), // .114: the member's own Discord picture (header only)
          h("span", { class: "name", text: discordIdentity(S.user), title: discordIdentity(S.user) }),
          h("button", { class: "btn small", type: "button", text: "Sign out", onclick: signOut }))
      : h("div", { class: "who" }, signInButton(false));
    const actions = h("div", { class: "topbar-actions" }, shield, who);
    return h("header", { class: "topbar" }, h("div", { class: "topbar-in" }, brand(), ...(stackedHeader() ? [actions, nav] : [nav, actions])));
  }
  // CL2-102 follow-up (12 Nov 2026): at 1000 px and below the actions share the brand's row and the menu takes the row
  // under them (app.css), so the actions also come before the menu in the DOM. Wider, the menu sits between them. Moving
  // the node keeps the tab order equal to what is seen without a CSS order, and keeps the phone header at two rows.
  const stackedHeaderQuery = typeof matchMedia === "function" ? matchMedia("(max-width: 1000px)") : null;
  const stackedHeader = () => !!(stackedHeaderQuery && stackedHeaderQuery.matches);
  function placeTopbarActions() {
    for (const bar of document.querySelectorAll(".topbar-in")) {
      const nav = bar.querySelector(":scope > .nav"), actions = bar.querySelector(":scope > .topbar-actions");
      if (!nav || !actions) continue;
      if (stackedHeader()) { if (actions.nextElementSibling !== nav) bar.insertBefore(actions, nav); }
      else if (nav.nextElementSibling !== actions) bar.insertBefore(nav, actions);
    }
  }
  if (stackedHeaderQuery && typeof stackedHeaderQuery.addEventListener === "function") stackedHeaderQuery.addEventListener("change", placeTopbarActions);
  function footer() {
    const cursor = h("button", { class: "btn small", type: "button", text: "Game cursor", "aria-pressed": String(gameCursor), title: "Use the World of Warcraft cursor with a mouse" });
    cursor.addEventListener("click", () => {
      gameCursor = !gameCursor;
      document.documentElement.setAttribute("data-game-cursor", gameCursor ? "on" : "off");
      cursor.setAttribute("aria-pressed", String(gameCursor));
      try { sessionStorage.setItem("olympus.gameCursor", gameCursor ? "on" : "off"); } catch { /* The preference still works for this page. */ }
    });
    return h("footer", { class: "footer" },
      h("div", { class: "footer-in" },
        h("div", null, brand(), cursor),
        h("div", null,
          h("p", null, "A free, fan-made, non-commercial site for Olympus, a player guild in World of Warcraft: Forever. Not affiliated with or endorsed by Blizzard Entertainment or Discord."),
          h("p", null, "World of Warcraft, Warcraft and Blizzard Entertainment are trademarks or registered trademarks of Blizzard Entertainment, Inc. in the U.S. and/or other countries. The Olympus crest is the guild's own logo. The default login backgrounds are custom AI-generated stills made for Olympus. The optional portal animation is a guild render of the World of Warcraft Classic Era client model and textures. The game interface artwork and icons come from the World of Warcraft game client and are the property of Blizzard Entertainment, Inc. The two interface fonts come from the same client and keep their embedded notices (Friz Quadrata: International Typeface Corporation, 1997; Morpheus: Kiwi Media/Design, Eric Oehler, 1996). The fonts remain their respective owners' property. The site's code licence does not cover the artwork, icons or fonts."))));
  }
  async function signOut() {
    if (disposeCensusPreview) disposeCensusPreview();
    if (dirtyKeys.size && !(await confirmBox("Leave without saving?", "You have changes that are not saved yet.", "Sign out anyway"))) return;
    decisionActorRevision++;
    if (disposeArmyCapacity) disposeArmyCapacity(); // Clear dated capacity before logout transport; preserve publisher custody.
    const original = S.user;
    try {
      const result = await api("POST", "/auth/logout");
      if (result?.ok === true && S.user === original) publishTreasurySignout218();
    } catch { /* Preserve the existing local sign-out navigation on an unconfirmed reply. */ }
    location.href = "/";
  }

  const FLASH = {
    not_member: ["You are not in Asmongold's Discord server", "Only members of Asmongold's Discord server can register. Join it, then sign in again."],
    pending: ["Finish joining Asmongold's server first", "You are in the server but have not accepted its rules yet (membership screening). Accept them in Discord, then sign in again."],
    cancelled: ["Sign-in cancelled", "Nothing was saved. Sign in again whenever you are ready."],
    expired: ["That sign-in expired", "The link was already used or took too long. Start again with the button below."],
    discord_error: ["Discord did not answer as expected", "Try again in a moment. If it keeps happening, tell an officer."],
    busy: ["Discord is busy", "Discord is limiting sign-ins right now. Wait a minute, then try again."],
    not_configured: ["Sign-in is not set up yet", "The site is missing a setting on the server. Tell an officer."],
    updating: ["The site is updating", "Try again in a minute."],
  };
  function flashBox() {
    const f = S.flash;
    if (!f || !FLASH[f.kind]) return null;
    const [title, body] = FLASH[f.kind];
    return frame(title, null,
      h("p", { text: body }),
      f.kind === "not_member" && S.joinUrl ? h("p", null, h("a", { class: "btn", href: S.joinUrl, rel: "noopener", target: "_blank", text: "Join Asmongold's Discord" })) : null,
      f.detail ? h("p", { class: "faint tiny", text: `Detail: ${f.detail}` }) : null);
  }

  // ---------------------------------------------------------------- router
  const ROUTES = {};
  const OLD = { nominate: "vote", friends: "", names: "", me: "" }; // pages merged in .43: names and friends are on Home
  // Only a table's own keys are routes: "#/constructor" or "#/toString" is an unknown page, not Object's machinery.
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  /** An address part, decoded; a malformed one (say "%E0") is simply no match. */
  const dec = (x) => { try { return decodeURIComponent(x); } catch { return ""; } };
  function currentRoute() { return (location.hash || "#/").replace(/^#\/?/, ""); }
  const pageTitle = label => { document.title = `${label} — Olympus`; };
  // Titles identify the section, never a private account, event or case from an address.
  function routeTitle(route) {
    const [head, sub, detail, action] = route.split("/");
    const staff = { "": "Overview", applications: detail ? "Application details" : "Applications", votes: "Votes", names: "Reserved names", "launch-operations": "Launch operations & MOTD", friends: "Friends", lookup: "Lookup", settings: "Settings", appointments: "Appointed roles", ranks: "Rank planner", "role-audit": "Discord role audit", "verification-recovery": "Stored verification", treasury: "Treasury", "donation-ledger": "Donation ledger", "approved-guilds": "Signed guild list", renames: "Renames", news: "News", audit: "Audit log", "ruleset-publication": "Ruleset publication", "directory-visibility": "Discord member list preferences", community: "Community" };
    const staffCommunity = { trials: "Trials", departures: "Departures", cases: "Restriction cases", ledger: "Contribution ledger", inbox: "Private requests", claims: "Character claims" };
    if (head === "admin") return `Admin · ${sub === "community" && own(staffCommunity, detail) ? staffCommunity[detail] : own(staff, sub || "") ? staff[sub || ""] : "Overview"}`;
    if (head === "community") {
      if (sub === "raid-attendance") return "Community · Raid attendance";
      const eventActions = { edit: "Edit event", attendance: "Attendance", discord: "Discord announcement" };
      const event = sub === "calendar" && detail ? (detail === "new" ? "New event" : own(eventActions, action) ? eventActions[action] : "Event details") : "";
      return `Community · ${event || communitySection(sub || "")?.label || "Not here"}`;
    }
    if (head === "talents") { const cls = M().classes.find(c => c.key === dec(sub || "warrior")); return cls ? `${cls.label} talents` : "Talents"; }
    if (head === "guild-rosters") return "Guild rosters";
    if (head === "prime-applications") return "PRIME membership applications";
    if (head === "raider-applications") return "PRIME raider applications";
    if (head === "resources") return "Forever guides";
    if (head === "guides") return guideTitle218(sub, detail);
    if (head === "vote") { const ballot = M().ballots.find(b => b.key === dec(sub || "")); return ballot ? `${ballot.label} · Vote` : "Vote"; }
    if (head === "roles" && sub) { const role = M().positions.find(p => p.key === dec(sub)); if (role) return `${role.label} · Roles`; }
    if (head === "guide") return sub === "officer" ? "Officer guide" : "Member guide";
    if (head === "legal") return sub === "privacy" ? "Privacy Policy" : sub === "terms" ? "Terms of Service" : "Legal";
    if (head === "news") return communitySection("news").label;
    if (head === "army") return sub === "report" ? "Army reporter" : communitySection("army").label;
    return ({ "": "Home", apply: "Apply", vote: "Vote", roles: "Roles", governance: "Governance", organization: "Organization", "treasury-plan": "Treasury plan", addons: "Addons", verify: "Verify my character", updates: "Game updates", data: "Account data", request: "Private request" })[head] || "Home";
  }
  // The fragment drives navigation. Mirror only the bare event route so a
  // copied address has a server-readable destination even outside the app.
  const calendarEntry393 = /^community\/calendar\/[A-Za-z0-9_-]{22}$/;
  function syncCalendarAddress393(route, entry) {
    if (!S.signedIn || S.denied || location.pathname !== "/") return;
    const current = location.search;
    const fromServer = typeof entry === "string" && calendarEntry393.test(entry);
    if (!fromServer && current && !/^\?to=community(?:%2F|\/)calendar(?:%2F|\/)[\w-]{22}$/i.test(current)) return;
    const restore = !location.hash && fromServer;
    if (restore) route = entry;
    const query = calendarEntry393.test(route) ? "?to=" + encodeURIComponent(route) : "";
    if (restore || query !== current) {
      history.replaceState(history.state, "", "/" + query + (restore ? "#/" + route : location.hash));
    }
  }
  syncCalendarAddress393(currentRoute(), BOOT.calendarEntry);
  let lastHash = location.hash;
  let ignoreHash = false;
  let leavePending = false; // .210: one "Leave without saving?" at a time; a second navigation while it is open is dropped
  document.addEventListener("click", event => {
    if (!S.signedIn || S.denied || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button && event.button !== 0) return;
    const anchor = event.target instanceof Element ? event.target.closest("a") : null;
    if (!anchor || !app.contains(anchor) || anchor.getAttribute("target") === "_blank") return;
    const href = anchor.getAttribute("href");
    const legal = /^\/legal\/(privacy|terms)$/.exec(href || "") || /^https:\/\/olympus\.roachcouncil\.com\/legal\/(privacy|terms)$/.exec(href || "");
    if (legal) { event.preventDefault(); location.hash = "#/legal/" + legal[1]; }
  });
  window.addEventListener("hashchange", async () => {
    if (disposeCensusPreview) disposeCensusPreview();
    if (ignoreHash) { ignoreHash = false; return; }
    if ((navigationGuard && !navigationGuard.canLeave() || window.OlympusArmyReportTool?.isNavigationHeld()) && currentRoute() !== "army/report") {
      ignoreHash = true; location.hash = lastHash;
      toast("The Army publication is awaiting an answer. Check its original outcome before leaving this workspace.", "bad");
      return;
    }
    if (dirtyKeys.size) {
      const target = location.hash;
      ignoreHash = true;
      location.hash = lastHash;
      if (leavePending) return;
      leavePending = true;
      let leave = false;
      try { leave = await confirmBox("Leave without saving?", "You have changes on this page that are not saved yet.", "Leave anyway"); } finally { leavePending = false; }
      if (!leave) return;
      dirtyKeys.clear();
      ignoreHash = true;
      location.hash = target;
    }
    // .210: a page chosen by a link (a navigation menu item above all) moves keyboard and screen-reader focus to the new
    // page; the link itself is gone or hidden. Form controls that navigate (choosers) keep their focus.
    const fromLink = !!document.activeElement && document.activeElement.tagName === "A";
    lastHash = location.hash;
    render();
    if (fromLink) { const page = app.querySelector("main"); if (page) { page.setAttribute("tabindex", "-1"); page.focus({ preventScroll: true }); } }
  });
  window.addEventListener("beforeunload", (e) => { if (dirtyKeys.size || navigationGuard && !navigationGuard.canLeave() || window.OlympusArmyReportTool?.isNavigationHeld()) { e.preventDefault(); e.returnValue = ""; } });
  // "#/names" and "#/friends" are sections of Home. Clicked on Home itself, they only scroll there: no new page, so
  // nothing typed elsewhere on Home is lost or questioned. From any other page the router takes them (old links too).
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target instanceof Element ? e.target.closest('a[href="#/names"], a[href="#/friends"]') : null;
    const section = link && document.getElementById(link.getAttribute("href").slice(2));
    if (!section) return;
    e.preventDefault();
    jumpToSection(section, true);
  });
  // CL2-299 (12 Nov 2026): scripted scrolling honours the reduced-motion preference, as the CSS transitions do.
  const scrollBehavior = () => (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
  /** Scrolls so `el` starts just below the sticky top bar (which would otherwise cover its heading). */
  function scrollToSection(el, smooth = false) {
    const top = el.getBoundingClientRect().top + window.scrollY - pinnedBarHeight() - 12;
    window.scrollTo({ top: Math.max(0, top), behavior: smooth ? scrollBehavior() : "auto" });
  }
  function jumpToSection(section, smooth = false) {
    if (!section) return;
    const destination = section.querySelector("h2, h3") || section;
    destination.setAttribute("tabindex", "-1");
    destination.focus({ preventScroll: true });
    scrollToSection(section, smooth);
  }
  const setDirty = (key, on, el) => { if (on) dirtyKeys.add(key); else dirtyKeys.delete(key); if (el) el.hidden = !on; };

  let chromeKey = "";
  let streamShield = false;
  try { streamShield = S.signedIn && !S.denied && !!S.user && (S.user.isAdmin || S.user.canUseStreamShield === true) && sessionStorage.getItem("olympus.streamShield") === "on"; } catch { /* The current page still has an attended toggle. */ }
  document.documentElement.setAttribute("data-stream-shield", streamShield ? "on" : "off");
  function render() {
    if (!S.signedIn || S.denied || !S.user || !(S.user.isAdmin || S.user.canUseStreamShield === true)) {
      streamShield = false;
      document.documentElement.setAttribute("data-stream-shield", "off");
    }
    closeNavMenus();
    if (disposeSeatsNotice) disposeSeatsNotice();
    appointmentPendingRead = null;
    for (const dispose of [...appointmentReaders]) dispose();
    if (disposeTool) disposeTool();
    if (disposeGovernancePrint) disposeGovernancePrint();
    if (disposeOrganization) { disposeOrganization(); disposeOrganization = null; }
    if (disposeCensusPreview) disposeCensusPreview();
    for (const t of timers) clearInterval(t);
    timers = [];
    dirtyKeys.clear();
    if (endingSiteSession) {
      clear(app);
      app.appendChild(h("main", { class: "shell", "data-session-ending": "true" },
        h("p", { role: "status", text: "Opening the Olympus sign-in page." }),
        h("a", { href: SESSION_ENDED_ENTRY, text: "Return to sign-in" })));
      observeFocusInsets();
      return;
    }
    let route = currentRoute();
    // Keep existing bookmarks without maintaining a second directory.
    if (/^guides\/field(?:\/|$)/.test(route)) {
      const tail = route.slice("guides/field".length).replace(/^\//, "");
      route = tail ? "guides/read/" + tail : "guides";
      history.replaceState(null, "", "#/" + route);
      lastHash = location.hash;
    }
    // Old application and reviewer bookmarks do not grant access.
    if (/^raider-applications(?:\/|$)/.test(route) || /^vote\/(?:member|raider|artisan|patron|officer|high_council)\/(?:new|office_\d+)$/.test(route)) {
      route = route.startsWith("raider-applications") ? route.replace("raider-applications","vote/raider") : "apply";
      history.replaceState(null, "", "#/" + route);
      lastHash = location.hash;
    }
    const first = route.split("/")[0];
    let scrollTo = "";
    const legacyNews = route === "community/news" || route === "community/news/";
    if (legacyNews || own(OLD, first)) {
      route = legacyNews ? "news" : OLD[first];
      if (first === "names" || first === "friends") scrollTo = first;
      history.replaceState(null, "", "#/" + route);
      lastHash = location.hash;
    }
    const [head] = route.split("/");
    syncCalendarAddress393(route);
    // Keep the loaded avatar and navigation mounted between routes. Rebuild when identity or admission changes.
    const nextChromeKey = JSON.stringify([S.signedIn, S.denied, S.user, COM().features, anyCommunity(), can("applicantWrite"), can("armyRead"), can("confirmedGuildData"), communityReader(), S.qrVerification, S.settings && S.settings.newsOn, S.settings && S.settings.notice]);
    const previousMain = app.querySelector("main.shell");
    const reuseChrome = chromeKey === nextChromeKey && previousMain;
    if (!reuseChrome) {
      clear(app);
      // CL2-102 (12 Nov 2026): the first stop on every page skips the header. Its target is focused directly: "#main" is
      // not a route, so the hash router must never see it.
      app.appendChild(h("a", { class: "skip-link", href: "#main", text: "Skip to content", onclick: event => {
        event.preventDefault();
        const page = app.querySelector("main");
        if (page) { page.setAttribute("tabindex", "-1"); page.focus(); page.scrollIntoView?.({ block: "start" }); }
      } }));
      app.appendChild(topbar(route));
      app.appendChild(h("div", { class: "stream-shield-curtain", role: "status", text: "Stream Shield is on. Private guild content is hidden in this window. Use the header toggle to show it again." }));
      if (S.settings && S.settings.notice) app.appendChild(h("div", { class: "notice" }, noticeBox("info", "icon-apply", h("p", { text: S.settings.notice }))));
      chromeKey = nextChromeKey;
    } else {
      for (const link of app.querySelectorAll("nav.nav a")) {
        if (navCurrent(link.getAttribute("href") || "", route)) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      }
    }
    const keepBoard = false; // Each officer selection gets a fresh, account-bound view.
    const main = keepBoard ? previousMain : h("main", { class: "shell", id: "main", tabindex: "-1" });
    // Only a ballot switch keeps the board's scroll; entering or leaving an application track page starts at the top.
    const trackSwitch = keepBoard && (route.split("/").length > 2 || !!main.dataset.applicationTrack199);
    main.dataset.routeHead = head;
    if (reuseChrome && !keepBoard) previousMain.replaceWith(main);
    else if (!reuseChrome) app.appendChild(main);
    let view = own(ROUTES, head) ? ROUTES[head] : ROUTES[""];
    if (!S.signedIn) { if (!PUBLIC_ROUTES.has(head)) view = ROUTES[""]; } // client fallback only; the server requires current membership for this shell and Roles data
    else if (S.denied) view = IDENTITY_ROUTES.has(head) ? ROUTES[head] : deniedView;
    // CL2-271 (12 Nov 2026): a signed-in non-administrator who opens an admin address is told so, instead of getting Home
    // under the admin URL. The Worker refuses every admin read and write on its own; this is the page's explanation.
    if (head === "vote" && !S.user?.canVote && !S.denied) view = ROUTES[""];
    if (head === "admin" && !(S.user && S.user.isAdmin)) view = S.signedIn && !S.denied ? adminOnlyView : ROUTES[""];
    // CL2-105: an unknown address says so above the Home page it falls back to.
    const unknownHead = S.signedIn && !S.denied && head !== "" && !own(ROUTES, head);
    pageTitle(view === deniedView ? "Access restricted" : view === adminOnlyView ? "Site administrators only" : view === ROUTES[""] ? "Home" : routeTitle(route));
    if (unknownHead) main.appendChild(addressNotice("There is no page at this address, so Home is shown instead. Check the link, or choose a section from the menu."));
    const viewRequest = String(Number(main.dataset.viewRequest || 0) + 1);
    main.dataset.viewRequest = viewRequest;
    // Home and the planner already read the private inbox. A sign-in through
    // another page gets the count once, without polling unrelated pages.
    if (!reuseChrome && view!==ROUTES[""] && !/^community\/raid-planner(?:\/|$)/.test(route))
      refreshOfferIndicator417();
    try {
      const out = view(main, route.split("/").slice(1));
      const names = () => { if (main.parentNode === app && main.dataset.viewRequest === viewRequest) { pageHeading218(main); hydrateAppointmentNames(main, () => main.parentNode === app && main.dataset.viewRequest === viewRequest); } };
      if (out && typeof out.then === "function") out.then(() => {
        names();
        if (main.parentNode === app && main.dataset.viewRequest === viewRequest) observeFocusInsets();
      }).catch(error => { if (main.dataset.viewRequest === viewRequest) showError(main)(error); });
      else names();
    } catch (e) {
      showError(main)(e);
    }
    if (!reuseChrome) app.appendChild(footer());
    observeFocusInsets();
    const target = scrollTo && document.getElementById(scrollTo);
    if (target) scrollToSection(target);
    else if (!keepBoard || trackSwitch) window.scrollTo(0, 0);
  }
  const showError = (main) => async (e) => {
    const request = main.dataset.viewRequest;
    const live = () => main.parentNode === app && main.dataset.viewRequest === request;
    if (e && e.status === 401 || !live()) return;
    if (e?.memberAsset) {
      const controller = new AbortController();
      let timer;
      const checking = () => !controller.signal.aborted && live();
      try {
        const account = await Promise.race([
          api("GET", "/api/me", undefined, { live: checking, signal: controller.signal }),
          new Promise(resolve => { timer = setTimeout(() => { controller.abort(); resolve(null); }, 5000); }),
        ]);
        if (checking() && (account?.signedIn === false || account?.denied === true || account?.inServer === false)) endSiteSession();
      } catch { /* A current 401 already returned to sign-in. Other failures retain the original load error. */ }
      finally { clearTimeout(timer); }
      if (!live()) return;
    }
    main.appendChild(frame("Something went wrong", null, h("p", { text: (e && e.message) || String(e) })));
  };

  // Tools are original, same-origin renderers. Script promises hold no account data;
  // route disposal ends their observers/requests before another view can use the shell.
  const toolScripts = new Map();
  // UX-LOAD-001 (Codex Stage 1, fixed 12 Nov 2026): an optional module may pass a deadline (ms). A script that neither loads nor fails
  // by then is given up: its listeners and element are removed, its cache entry is dropped and the next request for it uses a fresh
  // address (?retry=n), because a new element with the same address can join the stalled request instead of making a new one. If the
  // abandoned request still completes later, the module defines its global and the next visit uses it. The guide reader also
  // uses this deadline for its bounded recovery. Other required scripts keep no deadline.
  const toolScriptRetries = new Map();
  const OPTIONAL_SCRIPT_DEADLINE_MS = 8000;
  async function loadMemberScript(namespace, file, deadlineMs = 0) {
    if (window[namespace]) return;
    if (!toolScripts.has(namespace)) { let pending = null; pending = new Promise((resolve, reject) => {
      const retry = toolScriptRetries.get(namespace) || 0;
      const script = h("script", { src: retry ? `${file}?retry=${retry}` : file });
      let timer = 0;
      const settle = (failure) => {
        clearTimeout(timer); script.removeEventListener("load", loaded); script.removeEventListener("error", failed);
        if (!failure) { resolve(); return; }
        script.remove(); toolScriptRetries.set(namespace, retry + 1);
        if (toolScripts.get(namespace) === pending) toolScripts.delete(namespace);
        reject(Object.assign(new Error("The tool could not be loaded. Try opening it again."), { memberAsset: true }, failure));
      };
      const loaded = () => settle(null), failed = () => settle({ loadError: true });
      script.addEventListener("load", loaded);
      script.addEventListener("error", failed);
      if (deadlineMs > 0) timer = setTimeout(() => settle({ timedOut: true }), deadlineMs);
      document.head.appendChild(script);
    }); toolScripts.set(namespace, pending); }
    await toolScripts.get(namespace);
  }
  const toolStyles = new Map(); // namespace -> a promise that settles once that tool's stylesheet loaded or failed
  function memberToolStyle(namespace, stylesheet) {
    if (toolStyles.has(namespace)) return toolStyles.get(namespace);
    let link = document.querySelector(`link[data-olympus-tool="${namespace}"]`);
    if (link && link.sheet) return Promise.resolve();
    if (!link) link = h("link", { rel: "stylesheet", href: stylesheet, "data-olympus-tool": namespace });
    const fresh = !link.parentNode;
    const ready = !("sheet" in link) ? Promise.resolve() : new Promise((resolve, reject) => { // a document without CSSOM cannot wait
      const guide = namespace === "OlympusUniversity";
      const done = () => { clearTimeout(timer); resolve(); };
      const failed = () => {
        clearTimeout(timer);
        link.removeEventListener("error", failed);
        toolStyles.delete(namespace);
        link.remove();
        if (guide) reject(Object.assign(new Error("Guide styles could not be loaded. Try opening the guide again."), { memberAsset: true }));
        else resolve(); // Other tools still open unstyled on a stylesheet error.
      };
      const timer = setTimeout(guide ? failed : done, 4000);
      link.addEventListener("load", done);
      link.addEventListener("error", failed);
    });
    if (fresh) document.head.appendChild(link);
    toolStyles.set(namespace, ready);
    return ready;
  }
  async function memberTool(main, namespace, file, stylesheet, options) {
    const live = () => main.parentNode === app;
    const box = h("div", { class: "member-tool" }, h("p", { role: "status", class: "muted", text: "Opening tool…" }));
    add(main, box);
    // Evergreen 12 Nov 2026 (CL2-075): the tool mounts only after its stylesheet has loaded (or failed, or 4 s passed),
    // so its first render is already in its final layout; the script loads at the same time.
    if (namespace === "OlympusUniversity") {
      await Promise.all([
        guideAsset(live, retry => memberToolStyle(namespace, stylesheet + (retry ? "?retry=" + retry : ""))),
        guideAsset(live, () => loadMemberScript(namespace, file, OPTIONAL_SCRIPT_DEADLINE_MS)),
      ]);
    } else await Promise.all([memberToolStyle(namespace, stylesheet), loadMemberScript(namespace, file)]);
    if (!live()) return;
    const settings = typeof options === "function" ? await options() : options;
    if (!live()) return;
    clear(box);
    const instance = await window[namespace].mount(box, settings);
    if (!live()) { if (instance && instance.destroy) instance.destroy(); return; }
    disposeTool = () => { if (instance && instance.destroy) instance.destroy(); disposeTool = null; };
  }
  ROUTES.talents = (main, parts) => memberTool(main, "OlympusTalents", "/static/talents/calculator.js", "/static/talents/calculator.css", async () => {
    // .186: both modules are optional. allSettled lets a failed load leave the calculator working without that feature, and the
    // calculator names what is missing. Any module whose global is still absent (a load error, or a script that loaded but threw or
    // never defined it) loses its cache entry, so the next visit requests it again. UX-LOAD-001 (12 Nov 2026): a script that never
    // answers no longer holds the route: after OPTIONAL_SCRIPT_DEADLINE_MS it counts as unavailable, the calculator opens and names it
    // ("could not be loaded. Reopen the calculator to try again."), and reopening asks for it again at a fresh address.
    const optional = [["analysis", "OlympusTalentAnalysis", "/static/talents/analysis.js"], ["guideBuilds", "OlympusTalentGuides", "/static/talents/guide-builds179.js"]];
    await Promise.allSettled(optional.map(([, namespace, file]) => loadMemberScript(namespace, file, OPTIONAL_SCRIPT_DEADLINE_MS)));
    const unavailable = optional.filter(([, namespace]) => !window[namespace]);
    for (const [, namespace] of unavailable) toolScripts.delete(namespace);
    return {
      analysis: window.OlympusTalentAnalysis, guideBuilds: window.OlympusTalentGuides, unavailable: unavailable.map(([key]) => key),
      // .189 (prepared as .186): the level-60 sheet is optional and independent; it loads only when its section is opened, never on
      // route entry. It follows the same settled rule as the pair above: a load error, or a script that loaded without defining its
      // global, resolves to undefined (the calculator names the sheet unavailable inside its section) and loses its cache entry, so
      // the next opening requests stats60.js again. UX-LOAD-001 (12 Nov 2026): a script that never answers is given up after the same
      // deadline, so the section says the sheet could not be loaded instead of "Opening…" for good.
      loadStats60: () => Promise.allSettled([loadMemberScript("OlympusTalentStats60", "/static/talents/stats60.js", OPTIONAL_SCRIPT_DEADLINE_MS)]).then(() => {
        if (!window.OlympusTalentStats60) toolScripts.delete("OlympusTalentStats60");
        return window.OlympusTalentStats60;
      }),
      className: dec(parts[0] || "warrior"), build: dec(parts[1] || ""),
      // CL2-088 (12 Nov 2026): the calculator's own "Attach to my application" uses the guide presets' pending-attachment path.
      canAttach: talentAttachAllowed218(), attachReason: TALENT_ATTACH_CLOSED218, onAttach: attachTalentBuild218,
      onBuildChange: value => {
        if (main.parentNode !== app) return;
        history.replaceState(null, "", "#/talents/" + encodeURIComponent(value.className) + "/" + encodeURIComponent(value.build));
        lastHash = location.hash;
        pageTitle(routeTitle(currentRoute()));
      },
    };
  });
  const resourcesView = view => main => {
    return memberTool(main, "OlympusResources", "/static/resources169.js", "/static/resources169.css", { view,
      onRefused: status => { if (main.parentNode !== app) return; if (status === 401) endSiteSession(); else if (status === 403 || status === 503) refreshCommunity(); },
    });
  };
  ROUTES.legal = async (main, parts) => {
    const kind = parts[0];
    if (parts.length !== 1 || !["privacy", "terms"].includes(kind)) { add(main, frame("Legal", null, h("p", {text:"There is no such legal document."}))); return; }
    const owner = S.user, route = currentRoute(); let disposed = false, instance = null;
    const live = () => !disposed && S.user === owner && S.signedIn && !S.denied && currentRoute() === route && main.parentNode === app;
    const dispose = () => { disposed = true; instance?.destroy(); if (disposeTool === dispose) disposeTool = null; };
    disposeTool = dispose;
    const box = h("div", {class:"legal-view196"}); add(main, box);
    await loadMemberScript("OlympusLegalView", "/static/legal-view196.js"); if (!live()) return;
    instance = window.OlympusLegalView.mount(box, {kind, isCurrent:live});
    if (!live()) instance.destroy();
  };
  ROUTES.addons = resourcesView("addons");
  // Original source bookmarks converge on one Olympus topic. Do not
  // navigate away if this signed-in view was closed while the map loaded.
  ROUTES.guides = async (main, parts) => {
    const [kind, key, id] = parts;
    if (kind === "tools") return guidesView218(main, parts);
    if (!["source", "read", "library"].includes(kind)) return universityView(main, parts);
    const user = S.user, route = currentRoute();
    let next = "";
    const alias = kind === "source" && key === "guides" && parts.length === 3 && /^[a-f0-9]{12}$/.test(id)
      ? id : kind === "read" && parts.length === 2 && /^[a-z0-9-]+$/.test(key) ? key : null;
    if (alias) {
      add(main, h("p", {role:"status", text:"Finding your guide…"}));
      try {
        const response = await fetch("/static/university/volumes/aliases.json", { credentials:"same-origin", redirect:"error", cache:"no-store" });
        if (!response.ok) throw Error("Guide index unavailable");
        const map = await response.json();
        if (own(map, alias) && /^(class|profession|race|dungeon|raid)\/[a-z-]+(?:\/[a-z-]+)?$/.test(map[alias])) next = "/" + map[alias];
      } catch { /* The directory also lets the reader search by topic. */ }
    }
    if (S.signedIn && S.user === user && currentRoute() === route && main.isConnected)
      location.replace("#/guides" + next);
  };
  ROUTES.resources = (main, parts) => parts.length ? add(main, frame("Forever guides", null, h("p", { text: "There is no such page." }), h("a", { class: "btn", href: "#/guides", text: "Forever guides" }))) : universityView(main, []);
  ROUTES.updates = resourcesView("updates");
  // .218 Olympus guides and tools (guides218.js renders them). "Attach to my application" only carries a build into the open
  // application form for the applicant to check and save; it never saves, never ticks a consent and never changes board sharing.
  const GUIDE_TOOLS218 = { attunements: "Attunements & pre-raid checklist", buffs: "World buffs & consumables", "raid-structure": "Raid team structure & leadership", changes: "What changed in Forever" };
  let talentAttachment218 = null;
  // Evergreen Stage 2 (owner ruling, 12 Nov 2026): codes made on an archived talent revision stay readable. The calculator
  // opens them read-only from talents/archive/; keep this list equal to ARCHIVES in talents/calculator.js.
  const TALENT_ARCHIVES218 = Object.freeze({ "260cf99b52db": "16 October beta data" });
  const TALENT_ATTACH_CLOSED218 = "Applications are closed right now, so a build cannot be attached.";
  const talentAttachAllowed218 = () => S.settings?.applicationsOpen !== false || ["submitted","reviewing"].includes(S.application?.status);
  const attachTalentBuild218 = build => { talentAttachment218 = { classId: build.classId, level: build.level, code: build.code, label: build.label, at: Date.now() }; location.hash = "#/apply"; };
  // The five Alliance races the guides name (university/index.json); a race without a written guide says so on its page.
  const GUIDE_RACES218 = { dwarf: "Dwarf", gnome: "Gnome", human: "Human", "night-elf": "Night Elf", skyborne: "Skyborne" };
  function guideTitle218(kind, key) {
    const k = dec(key || ""), hub = "Guides";
    if (!kind) return "Forever guides";
    if (kind === "read" || kind === "source") return "Forever guides";
    if (["library","dungeon","raid"].includes(kind)) return "Forever guides";
    if (kind === "class") { const cls = (M().classes || []).find(c => c.key === k); return cls ? `${cls.label} guide · ${hub}` : hub; }
    if (kind === "race" && own(GUIDE_RACES218, k)) return `${GUIDE_RACES218[k]} guide · ${hub}`;
    if (kind === "profession") { const p = (M().professions || []).find(x => x.key === k || x.key === k.replace("-", "_")); return p ? `${p.label} guide · ${hub}` : hub; }
    if (kind === "exam") return `Mastery exam · ${hub}`;
    if (kind === "exams") return `Mastery exams · ${hub}`;
    if (kind === "tools" && own(GUIDE_TOOLS218, k)) return `${GUIDE_TOOLS218[k]} · ${hub}`;
    return hub;
  }
  // A failed module stays failed at that URL for the life of this document.
  // Use a fresh address for the entire bundled graph. Keep the successful
  // address for subsequent visits, including its in-memory search preferences.
  let readerAttempt = 0;
  async function guideReader() {
    const attempt = readerAttempt;
    const file = "/static/university/guide-reader369.js" + (attempt ? "?retry=" + attempt : "");
    let timer;
    try {
      return await Promise.race([
        import(file),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new TypeError()), OPTIONAL_SCRIPT_DEADLINE_MS); }),
      ]);
    } catch (error) {
      if (readerAttempt === attempt) readerAttempt++;
      if (!(error instanceof TypeError)) throw error;
      throw Object.assign(new Error("The guide reader could not be loaded. Try opening the guide again."), { memberAsset: true });
    } finally { clearTimeout(timer); }
  }
  // .369: stagger fresh protected requests after a brief storage overload.
  // Never retry a validation, render or mount, or restart a route the user left.
  async function guideAsset(live, load) {
    const delays = [500, 1250];
    for (let attempt = 0; ; attempt++) {
      try { return await load(attempt); }
      catch (error) {
        if (!error?.memberAsset || attempt >= delays.length || !live()) throw error;
        await new Promise(resolve => setTimeout(resolve, delays[attempt] + Math.floor(Math.random() * 150)));
        if (!live()) throw error;
      }
    }
  }
  function universityView(main, parts) {
    const live = () => main.parentNode === app;
    return memberTool(main, "OlympusUniversity", "/static/university/university.js", "/static/university/university.css", async () => {
      // The page refuses any course file that fails the shared rules, so the rules load before the first mount.
      const [library] = await Promise.all([
        guideAsset(live, guideReader),
        guideAsset(live, () => loadMemberScript("OlympusUniversityRules", "/static/university/validate.js", OPTIONAL_SCRIPT_DEADLINE_MS)),
      ]);
      return { library, h, user:S.user, parts: parts.map(dec), talentRevision: M().talentSnapshotRevision, canAttach: talentAttachAllowed218(), attachReason: TALENT_ATTACH_CLOSED218, onAttach: attachTalentBuild218 };
    });
  }
  function guidesView218(main, parts) {
    const [kind, first] = parts.map(dec);
    const view = kind === "tools" && first && parts.length === 2 ? "tool" : null;
    if (!view) { add(main, frame("Guides", null, h("p", { text: "There is no such tool." }), h("a", { class: "btn", href: "#/guides", text: "Forever guides" }))); return; }
    return memberTool(main, "OlympusGuides", "/static/guides218.js", "/static/guides218.css", {
      view, tool: first, talentRevision: M().talentSnapshotRevision,
    });
  }
  function applyTalentAttachment218({ talentRows, cls, box, touch }) {
    const pending = talentAttachment218; talentAttachment218 = null;
    if (!pending || Date.now() - pending.at > 5 * 60 * 1000 || !app.contains(box) || !talentRows[0]) return;
    const say = text => { const note = h("p", { class: "notice", role: "status", text }), anchor = box.childNodes[1]; if (anchor) box.insertBefore(note, anchor); else box.appendChild(note); };
    const match = /^ot1\.([a-f0-9]{12})\.([a-z]+)\.(30|60)\.([0-9]+)$/.exec(pending.code || ""), wanted = M().classes.find(c => c.key === pending.classId);
    if (!match || match[1] !== M().talentSnapshotRevision || match[2] !== pending.classId || Number(match[3]) !== pending.level || !wanted) { say("That build belongs to another talent snapshot, so it was not attached."); return; }
    if (cls.value && cls.value !== "undecided" && cls.value !== pending.classId) {
      const chosen = M().classes.find(c => c.key === cls.value);
      say(`That build is for a ${wanted.label}, but this application is for a ${chosen ? chosen.label : cls.value}. Nothing was changed.`); return;
    }
    let classNote = "";
    if (!cls.value || cls.value === "undecided") { cls.value = pending.classId; cls.dispatchEvent(new Event("change")); classNote = ` Your class is now ${wanted.label}.`; }
    const field = pending.level === 30 ? talentRows[0].at30 : talentRows[0].at60;
    field.value = pending.code; touch();
    say(`Attached "${pending.label}" as your level ${pending.level} talent build.${classNote} Review it against the current in-game talents. Check the form, tick the confirmation and save when ready. Nothing has been sent yet.`);
    field.focus();
  }
  ROUTES.guide = (main, parts) => {
    const officer = parts[0] === "officer";
    const steps = officer ? [
      ["Review PRIME membership applications", "Moderators and guild officers can read a Member application and record an accept or decline decision. The applicant sees the same decision on the website and in Discord.", "#/prime-applications", "Open PRIME application queue"],
      ["Review the current charter", "Use Governance and Organization to distinguish appointments, Council eligibility, native game ranks and actual site permissions. The Co-GM composition direction does not itself issue a warrant or grant a new vote.", "#/governance", "Open governance"],
      ...(S.user?.canVote ? [["Review an application fairly", "Read the applicant's answers and current role choices. Follow the recorded decision and reasons; a recommendation or board vote is not an invitation or permission grant.", "#/vote", "Open voting board"]] : []),
      ["Verify in game", "Use the guild's verification workflow and the current officer-exported roster. A Discord nickname, third-party census or talent plan does not establish character ownership or membership.", "#/roles", "Review role responsibilities"],
      ["Keep information current", "Use source dates on guild figures and roster records. Correct a reported error through the normal officer process. Do not turn a stale export or an unsigned Census preview into a membership decision.", "#/community", "Open community hub"],
      ["Respect access and privacy", "An action works only through controls your account is allowed to use. Check consent before naming an officeholder, keep other members' private information private, and remember that an appointment does not change site access by itself.", "#/guide/member", "Read member guidance"],
    ] : [
      // Evergreen 12 Nov 2026 (CL2-040): concrete steps, merged with the Member Quick Guide (Royal Codex RC8).
      ["Sign in with Discord", "Sign in with the Discord account you use in Asmongold's server and complete that server's membership screening. If the site cannot confirm your membership, it says why; fix that in Discord and sign in again.", "#/", "Go to the home page"],
      ["Read the guild rules", "The Guild Statute sets out your rights and duties and how complaints and appeals work. Membership is free. In-game contributions are voluntary and confer no raid or rank priority.", "#/governance/the-guild-statute-of-olympus", "Read the Guild Statute"],
      ["Explore guild roles", "Read about each role’s duties. You can tell us about your raid interest on the regular membership application.", "#/roles", "Explore roles"],
      ["Apply", "Answer the questions accurately and give the hours you can really play. Your application, any board vote and the in-game invite are separate steps, and officers send the invite in game. You can withdraw your application from its page, which also removes it from the voting board.", "#/apply", "Open my application"],
      ["Link your character", "In Discord, open #⚡olympus-verify and choose Get my code, or type /verify. Send the line it shows from the character you want linked: an officer's addon checks it, and the next roster export confirms your membership. Type /verify-status to see your progress, and keep your code private.", "#/verify", "Verify my character"],
      ["Get ready to play", "Plan your build in the talent calculator and read the class and profession guides. Each guide says whether its advice was tested on Forever, comes from Classic or is still provisional." + (Date.now() / 1000 < FOREVER_SCHEDULE.raidDayEndAt ? ` The first raids open on ${FOREVER_SCHEDULE.firstRaids}.` : ""), "#/guides", "Open the guides"],
      ["Choose what others see", "The role-holder directory lists eligible members by default, and you can opt out. Extra profile details and Workshop crafting offers appear only if you add them.", "#/community", "Open Community"],
      ["Manage your data", "Download your data or erase your account from My account. Erasure runs automatically; the privacy policy explains which backup copies age out later. If a record about you is wrong, ask the responsible officer to correct it.", "/privacy/account", "Open my account"],
    ];
    add(main, frame(officer ? "Officer Operational Guide" : "Member guide", h("a", { class: "btn small", href: officer ? "#/guide/member" : "#/guide/officer", text: officer ? "Member guide" : "Officer guide" }),
      h("p", { class: "muted small", text: officer ? "The canonical Officer Operational Guide: practical steps drawn from the current charter and site workflows. Royal Codex RC9 records its underlying mandate and safeguards; current server permissions and decisions govern every action." : "These steps follow the current guild rules, including the Member Quick Guide in Royal Codex RC8. Current permissions and server decisions take precedence over this summary." }),
      h("div", { class: "guide-steps" }, steps.map(([title, text, href, label], index) => h("section", { class: "card" }, h("h2", { text: `${index + 1}. ${title}` }), h("p", { text }), h("a", { href, text: label })))),
      officer && S.user && S.user.isAdmin ? h("p", null, h("a", { class: "btn", href: "#/admin", text: "Open Admin" })) : null));
  };

  // ---------------------------------------------------------------- current R7 governance and organization (.154)
  // Fixed public assets only: this reader never asks a member/leadership API for identities or permissions.
  const GOVERNANCE_BOOK = "/static/governance/reconciled-book.md";
  const GOVERNANCE_MODEL = "/static/governance/organization.json";
  // The current R7 book, model and reader pins are published together by build-governance-titles.cjs.
  const GOVERNANCE_SHA256 = "fad73a980a01b6f7e0744511bea97e13760f79283821a640d3b7e236bb0ac13d";
  const GOVERNANCE_BYTES = 265313;
  let governanceBookPromise = null, governanceModelPromise = null;
  async function publicGovernanceBytes(path, cap) {
    const res = await fetch(path, { credentials: "same-origin", redirect: "error" });
    if (!res.ok) throw Object.assign(new Error("The public governance file could not be read. Reload this page to try again."), { memberAsset: res.status === 401 || res.status === 403 });
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (!bytes.length || bytes.length > cap) throw new Error("The public governance file has an unexpected size.");
    return bytes;
  }
  function governanceBook() {
    if (!governanceBookPromise) governanceBookPromise = (async () => {
      const bytes = await publicGovernanceBytes(GOVERNANCE_BOOK, 524288);
      if (bytes.length !== GOVERNANCE_BYTES) throw new Error("The R7 book has an unexpected size.");
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (b) => b.toString(16).padStart(2, "0")).join("");
      if (digest !== GOVERNANCE_SHA256) throw new Error("The R7 book does not match the reviewed text.");
      return parseGovernanceBook(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    })().catch((e) => { governanceBookPromise = null; throw e; });
    return governanceBookPromise;
  }
  function governanceModel() {
    if (!governanceModelPromise) governanceModelPromise = (async () => {
      const bytes = await publicGovernanceBytes(GOVERNANCE_MODEL, 524288);
      const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      if (data.schema !== "olympus-public-organization-v1" || data.revision !== "R7" || data.draft !== false || data.ratified !== true || data.appointmentsIssued !== false ||
          !data.book || data.book.path !== GOVERNANCE_BOOK || data.book.bytes !== GOVERNANCE_BYTES || data.book.sha256 !== GOVERNANCE_SHA256 ||
          !Array.isArray(data.nodes) || data.nodes.length > 64 || !Array.isArray(data.terms) || data.terms.length !== 103 ||
          !Array.isArray(data.nativeRanks) || data.nativeRanks.length !== 10 || !Array.isArray(data.guildPlaceholders) || data.guildPlaceholders.length !== 10 ||
          !Array.isArray(data.termGroups) || data.directoryRoute !== "#/community/leadership") throw new Error("The organization model has an unexpected shape.");
      const ids = new Set(data.nodes.map((n) => n.id));
      if (ids.size !== data.nodes.length || data.nodes.some((n) => !/^[a-z][a-z0-9-]*$/.test(n.id) || (n.parent !== null && !ids.has(n.parent)) ||
          !own(data.legend, n.relation) || !Array.isArray(n.coordinates) || n.coordinates.some((id) => !ids.has(id)) ||
          // CL2-039 (13 Nov 2026): a second authority a node reports to must be another existing node.
          (n.alsoReportsTo !== undefined && (!Array.isArray(n.alsoReportsTo) || n.alsoReportsTo.some((id) => !ids.has(id) || id === n.id || id === n.parent)))) ||
          data.terms.some((t, i) => t.ordinal !== i + 1 || typeof t.label !== "string" || !ids.has(t.nodeId)) || new Set(data.terms.map((t) => t.label)).size !== 103) throw new Error("The organization model has an invalid relation.");
      // A corrupt static file must not turn recursive rendering into a loop.
      for (const n of data.nodes) {
        const seen = new Set(); let current = n;
        while (current) { if (seen.has(current.id)) throw new Error("The organization model contains a cycle."); seen.add(current.id); current = data.nodes.find((p) => p.id === current.parent); }
      }
      return data;
    })().catch((e) => { governanceModelPromise = null; throw e; });
    return governanceModelPromise;
  }
  const governanceSlug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  function parseGovernanceBook(text) {
    const chapters = [], used = new Set(); let chapter = null;
    for (const line of text.split(/\r?\n/)) {
      const heading = /^# (.+)$/.exec(line);
      if (heading) {
        const stem = governanceSlug(heading[1]); let id = stem, n = 2;
        while (used.has(id)) id = stem + "-" + n++;
        used.add(id); chapter = { id, title: heading[1], lines: [] }; chapters.push(chapter);
      } else if (chapter) chapter.lines.push(line);
    }
    if (!chapters.length || chapters[0].title !== "Reading and Adopting This Book") throw new Error("The R7 book has no reading guide.");
    return { chapters, text };
  }
  // A small Markdown reader: text nodes plus emphasis/code and HTTPS or internal fragment links; never arbitrary HTML.
  function governanceInline(text) {
    return String(text).split(/(\[[^\]\n]+\]\((?:#\/[^\s()<>"']+|https:\/\/[^\s()<>"']+|\/static\/governance\/council-portfolios228\.md)\)|\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean).map((part) => {
      const link = /^\[([^\]\n]+)\]\((#\/[^\s()<>"']+|https:\/\/[^\s()<>"']+|\/static\/governance\/council-portfolios228\.md)\)$/.exec(part);
      if (link) return h("a", {href:link[2],text:link[1],...(link[2].startsWith("https:") ? {target:"_blank",rel:"noopener noreferrer"} : {})});
      if (part.startsWith("**") && part.endsWith("**")) return h("strong", {text:part.slice(2,-2)});
      if (part.startsWith("`") && part.endsWith("`")) return h("code", {text:part.slice(1,-1)});
      return document.createTextNode(part);
    });
  }
  function governanceBlocks(chapter) {
    const lines = chapter.lines;
    const out = [], usedKeys = new Set(); let i = 0;
    const special = (line) => !line.trim() || /^(#{2,6} |\|.*\||[-*] |\d+[.)] |---+$)/.test(line) || line.trim() === "[[OVERVIEW]]";
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      if (line.trim() === "[[OVERVIEW]]") {
        out.push(h("div", { class: "governance-overview" }, posIcon("guild_master"), h("div", null,
          h("h3", { text: "Explore the organization" }), h("p", { text: "Open reporting lines, inspect an office’s remit and explore the offices and groups in the interactive chart." }),
          h("a", { class: "btn", href: "#/organization", text: "Open the interactive organization chart" })))); i++; continue;
      }
      const heading = /^(#{2,6}) (.+)$/.exec(line);
      if (heading) {
        const article = /^Article ([IVXS0-9.a-z]+)(?= )/.exec(heading[2]);
        const key = article ? "article-" + article[1].toLowerCase().replaceAll(".", "-") : "";
        // CL2-063: every section heading gets a stable id too, so the chapter's jump list and a deep link can land on it.
        let sectionKey = key || (heading[1].length < 4 ? "section-" + governanceSlug(heading[2]).slice(0, 60) : "");
        if (sectionKey && usedKeys.has(sectionKey)) { let n = 2; while (usedKeys.has(sectionKey + "-" + n)) n++; sectionKey += "-" + n; }
        if (sectionKey) usedKeys.add(sectionKey);
        const id = sectionKey ? "governance-" + chapter.id + "-" + sectionKey : null;
        out.push(h(heading[1].length < 4 ? "h3" : "h4", { id, tabindex: id ? "-1" : null, "data-heading-level": String(heading[1].length) }, governanceInline(heading[2])));
        if (key) out.push(h("div", { class: "governance-article-links228" }, // CL2-100: one per article, so not a landmark
          h("a", { href: "#/governance/" + chapter.id + "/" + key, text: "Link to this article" }),
          h("a", { href: "#/governance/" + chapter.id, text: "Chapter references" })));
        i++; continue;
      }
      if (/^---+$/.test(line.trim())) { out.push(h("hr")); i++; continue; }
      if (/^\|.*\|$/.test(line)) {
        const rows = [];
        while (i < lines.length && /^\|.*\|$/.test(lines[i])) {
          const cells = lines[i++].slice(1, -1).split("|").map((s) => s.trim());
          if (!cells.every((s) => /^:?-{3,}:?$/.test(s))) rows.push(cells);
        }
        const tableHead = h("thead", null, h("tr", null, (rows[0] || []).map((cell) => h("th", { scope: "col" }, governanceInline(cell)))));
        const tableBody = h("tbody", null, rows.slice(1).map((row) => h("tr", null, row.map((cell) => h("td", null, governanceInline(cell))))));
        out.push(h("div", { class: "table-wrap" }, h("table", { class: "governance-table" }, tableHead, tableBody))); continue;
      }
      const list = /^([-*] |\d+[.)] )/.exec(line);
      if (list) {
        const ordered = /^\d/.test(list[0]), items = [];
        while (i < lines.length && (ordered ? /^\d+[.)] / : /^[-*] /).test(lines[i])) items.push(h("li", null, governanceInline(lines[i++].replace(/^([-*] |\d+[.)] )/, ""))));
        out.push(h(ordered ? "ol" : "ul", null, items)); continue;
      }
      const paragraph = [line]; i++;
      while (i < lines.length && !special(lines[i])) paragraph.push(lines[i++]);
      out.push(h("p", null, governanceInline(paragraph.join(" "))));
    }
    return out;
  }
  function governanceDraftNotice() {
    // Evergreen 12 Nov 2026 (CL2-044): the edition is still R7; later owner decisions are dated in the register.
    return h("details", { class: "governance-draft" }, h("summary", null, h("strong", { text: "Edition R7 • adopted 13 October 2026, with later owner decisions" }), " — scope of adoption"),
      h("p", null, "Each later decision is listed with its date in the ", h("a", { href: "#/governance/source-and-decision-register", text: "Source and Decision Register" }), "."),
      h("p", { text: "Adopted by the authorized guild administration. Adoption issues no individual appointment or named signature and changes no native rank, bank limit or platform permission. Dated archives retain their historical status; actual appointments and implementation are separately recorded." }));
  }
  ROUTES.governance = async (main, parts) => {
    const loading = h("p", { role: "status", text: "Opening the R7 governance book…" }); add(main, loading);
    const book = await governanceBook();
    if (!app.contains(main)) return;
    clear(main);
    const chapters = book.chapters, details = new Map(), searchBlocks = new Map(), toc = new Map();
    const target = dec(parts[0] || ""), selected = chapters.findIndex((c) => c.id === target);
    let index = selected < 0 ? 0 : selected;
    const search = h("input", { type: "search", id: "governance-search", placeholder: "Search the whole book", "aria-label": "Search the whole governance book", maxlength: "160" });
    const result = h("p", { class: "small muted", role: "status", "aria-live": "polite" });
    const matchStatus = h("p", { class: "small", role: "status", "aria-live": "polite", "aria-atomic": "true" });
    const matchPrev = h("button", { class: "btn small", type: "button", text: "Previous match", disabled: true, onclick: () => moveMatch(-1) });
    const matchNext = h("button", { class: "btn small", type: "button", text: "Next match", disabled: true, onclick: () => moveMatch(1) });
    const matchNav = h("nav", { class: "governance-match-nav", "aria-label": "Search matches", hidden: true },
      h("div", { class: "governance-match-heading" }, matchStatus,
        h("button", { class: "btn small", type: "button", text: "Edit search", onclick: () => { search.focus({ preventScroll: true }); scrollToSection(search); } })),
      h("div", { class: "governance-match-buttons" }, matchPrev, matchNext));
    const highlightWindowSize = 200;
    // revealPending: typing selects match 1 without scrolling the page, so the
    // first Next (button or Enter) reveals that match instead of skipping it.
    let matches = [], activeMatch = -1, replacements = [], renderedMatches = [], revealPending = false;
    const prev = h("a", { class: "btn small", text: "Previous chapter" }), next = h("a", { class: "btn small", text: "Next chapter" });
    const current = h("span", { class: "small" });
    let printState = null;
    // Browser-menu/Ctrl+P printing must carry the same full current text and
    // adoption qualifications as the page's Print button, only for this live view.
    function preparePrint() {
      if (main.parentNode !== app || currentRoute().split("/")[0] !== "governance") return;
      const scope = main.querySelector("details.governance-draft");
      // The page button prepares before the browser emits beforeprint. Keep the
      // first snapshot, so that second preparation cannot overwrite the reader.
      if (!printState) printState = { chapters: [...details.values()].map(section => ({ section, hidden: section.hidden, open: section.open })), scope, scopeOpen: scope && scope.open };
      for (const section of details.values()) { section.hidden = false; section.open = true; }
      if (scope) scope.open = true;
    }
    function restorePrint() {
      if (!printState) return;
      const saved = printState; printState = null;
      for (const { section, hidden, open } of saved.chapters) { section.hidden = hidden; section.open = open; }
      if (saved.scope) saved.scope.open = saved.scopeOpen;
    }
    function selection(i, focus = false, open = true) {
      index = i; const chapter = chapters[index];
      if (main.parentNode === app) pageTitle(`${chapter.title} · Governance`);
      if (open) details.get(chapter.id).open = true;
      current.textContent = `${index + 1} / ${chapters.length} • ${chapter.title}`;
      prev.hidden = index === 0; next.hidden = index === chapters.length - 1;
      if (index > 0) prev.setAttribute("href", "#/governance/" + chapters[index - 1].id);
      if (index < chapters.length - 1) next.setAttribute("href", "#/governance/" + chapters[index + 1].id);
      for (const [id, link] of toc) { if (id === chapter.id) link.setAttribute("aria-current", "location"); else link.removeAttribute("aria-current"); }
      if (focus) { const summary = details.get(chapter.id).querySelector("summary"); summary.focus(); scrollToSection(details.get(chapter.id)); }
    }
    const chapterNodes = chapters.map((chapter, i) => {
      const summary = h("summary", { onclick: () => selection(i, false, false), "data-chapter-summary": chapter.id }, h("h2", { text: chapter.title }));
      // The hash-verified book fixes these instrument chapters at these ordinals.
      const executionFields = (i === 2 || i === 3 || ["adoption-and-office-registers","daily-news-template"].includes(chapter.id))
        ? h("p", { class: "governance-instrument-note", role: "note", text: "About the blank fields: ceremonial and reusable instruments retain their unexecuted signature, witness and register fields. The adopted book does not supply an individual's signature or issue an appointment. A blank field is not a completed record." }) : null;
      const blocks = governanceBlocks(chapter);
      const title = Object.keys(governanceTitleRoutes228).find(key => governanceTitleRoutes228[key] === chapter.id);
      const referenceNodes = { I: "founder", II: "council", III: "treasury", IV: "guilds", V: "artisanry" };
      const directory = roleDirectory203();
      const related = title && directory ? directory.families.filter(family =>
        family.sourceKeys.some(key => office199(key)?.codexTitles.includes(title))).sort(compareCouncilFamilies228(councilFamilyOrder228(directory))) : [];
      const references = h("div", { class: "role-reference-links228" }, // CL2-100: one per chapter, so not a landmark
        h("a", { href: "#/organization/" + (referenceNodes[title] || "alliance-overview"), text: "Organization" }),
        h("a", { href: "#/roles/rosetta-stone", text: "Rank crosswalk" }),
        related.length ? h("details", null, h("summary", { text: "Roles referenced by Title " + title }),
          h("ul", null, related.map(family => h("li", null,
            h("a", { href: "#/roles/" + encodeURIComponent(family.key), text: family.label }))))) : null);
      // CL2-063: chapters with four or more sections open with an "On this page" list.
      const sectionHeadings = blocks.filter(node => node.tagName === "H3" && node.id && node.getAttribute("data-heading-level") === "2");
      const jump = sectionHeadings.length >= 4 ? jumpList1112(sectionHeadings.map(node => ({ label: node.textContent, target: node })), "Sections of " + chapter.title) : null;
      const content = h("div", { class: "governance-prose" }, references, jump, executionFields, blocks);
      const section = h("details", { class: "governance-chapter", id: "chapter-" + chapter.id, "data-chapter": chapter.id }, summary, content);
      // Search rendered book text, including phrases spanning strong/code, without
      // counting generated notes, chart invitations or duplicate contents links.
      const prose = [];
      function collectBlocks(node) {
        if (node.className === "governance-overview" || node.className === "governance-article-links228") return;
        if (["P", "H3", "H4", "LI", "TH", "TD"].includes(node.tagName)) { prose.push(node); return; }
        for (const child of node.children) collectBlocks(child);
      }
      blocks.forEach(collectBlocks);
      details.set(chapter.id, section); searchBlocks.set(chapter.id, [summary.querySelector("h2"), ...prose]);
      return section;
    });
    const tocList = chapters.map((chapter) => { const link = h("a", { href: "#/governance/" + chapter.id, text: chapter.title }); const item = h("li", null, link); toc.set(chapter.id, link); return item; });
    function selectMatch(i, scroll = false, reveal = false) {
      if (activeMatch >= 0) for (const mark of matches[activeMatch].marks) mark.removeAttribute("aria-current");
      activeMatch = i;
      const match = matches[i];
      matchPrev.disabled = matchNext.disabled = !match;
      if (!match) { matchStatus.textContent = "No matches"; return; }
      if (!match.marks.length) renderMatchWindow(i);
      for (const mark of match.marks) mark.setAttribute("aria-current", "true");
      // The first Next after typing reveals the match already announced. Distinct
      // wording makes the atomic live region speak again on that key press.
      matchStatus.textContent = `${reveal ? "Showing match" : "Match"} ${i + 1} of ${matches.length} · ${match.chapter.title}`;
      if (scroll) {
        selection(chapters.indexOf(match.chapter));
        // Native overflow containers (notably tables) reveal their match too.
        // A block rewritten by another script after indexing may yield no mark.
        const mark = match.marks[0];
        if (!mark) return;
        mark.scrollIntoView({ block: "center", inline: "nearest", behavior: "auto" });
        const bar = document.querySelector(".topbar");
        const top = bar ? bar.getBoundingClientRect().bottom : 0;
        if (mark.getBoundingClientRect().top < top + 16) window.scrollTo({ top: Math.max(0, window.scrollY + mark.getBoundingClientRect().top - top - 16), behavior: "auto" });
      }
    }
    function moveMatch(delta) {
      if (!matches.length) return;
      // The first Next after typing shows the selected match 1; Previous still
      // steps back from it, wrapping to the last match.
      const reveal = revealPending && delta > 0;
      revealPending = false;
      selectMatch(reveal ? activeMatch : (activeMatch + delta + matches.length) % matches.length, true, reveal);
    }
    function restoreHighlights() {
      // Snapshot and reset first: another script (a page translator, say) may
      // have replaced an inserted node, and a stale list must not make every
      // later search throw. Restore original nodes rather than innerHTML,
      // preserving inline markup, only where the insertion is still intact.
      const pending = replacements, painted = renderedMatches;
      replacements = []; renderedMatches = [];
      for (const match of painted) match.marks = [];
      for (const { parent, node, inserted } of pending) {
        try {
          if (!node.parentNode && inserted.length && inserted.every(item => item.parentNode === parent)) {
            parent.insertBefore(node, inserted[0]);
            for (const item of inserted) parent.removeChild(item);
          }
        } catch (error) { /* one rewritten block must not stop the others */ }
      }
      // A rewritten entry keeps its new text where it is. Unwrap every search mark
      // still in the page, its children kept in place: a mark the list still holds
      // and one another script copied (a deep clone of an ancestor, say), which the
      // list never held. No stale highlight remains, and the next search cannot nest.
      for (const mark of main.querySelectorAll("mark.governance-search-match")) {
        const host = mark.parentNode;
        for (const child of [...mark.childNodes]) host.insertBefore(child, mark);
        host.removeChild(mark);
      }
    }
    function renderMatchWindow(i) {
      restoreHighlights();
      const start = Math.max(0, Math.min(matches.length - highlightWindowSize, i - Math.floor(highlightWindowSize / 2)));
      renderedMatches = matches.slice(start, start + highlightWindowSize);
      const blocks = new Map();
      for (const match of renderedMatches) {
        if (!blocks.has(match.block)) blocks.set(match.block, []);
        blocks.get(match.block).push(match);
      }
      for (const [block, ranges] of blocks) highlightBlock(block, ranges);
    }
    function searchPattern(query) {
      // Literal words: any whitespace run in the query matches any run in the
      // source, since the browser collapses the book's repeated spaces on screen.
      const words = query.trim().split(/\s+/).map(word => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      return new RegExp(words.join("\\s+"), "giu");
    }
    function indexBlock(block, pattern, chapter) {
      // Count every occurrence without creating a DOM node for every result.
      // A common one-letter query must remain navigable on a mobile device.
      for (const hit of block.textContent.matchAll(pattern)) matches.push({ chapter, block, start: hit.index, end: hit.index + hit[0].length, marks: [], ordinal: matches.length });
    }
    function highlightBlock(block, ranges) {
      const nodes = [];
      function textNodes(node) {
        if (node.nodeType === 3) nodes.push(node);
        else for (const child of node.childNodes) textNodes(child);
      }
      textNodes(block);
      let offset = 0;
      for (const node of nodes) {
        const original = node.textContent, end = offset + original.length;
        const overlaps = ranges.filter(range => range.start < end && range.end > offset);
        if (overlaps.length) {
          const parent = node.parentNode, inserted = []; let cursor = 0;
          const insert = item => { parent.insertBefore(item, node); inserted.push(item); };
          for (const range of overlaps) {
            const start = Math.max(0, range.start - offset), stop = Math.min(original.length, range.end - offset);
            if (start > cursor) insert(document.createTextNode(original.slice(cursor, start)));
            const mark = h("mark", { class: "governance-search-match", "data-governance-match": range.ordinal, text: original.slice(start, stop) });
            insert(mark); range.marks.push(mark); cursor = stop;
          }
          if (cursor < original.length) insert(document.createTextNode(original.slice(cursor)));
          parent.removeChild(node); replacements.push({ parent, node, inserted });
        }
        offset = end;
      }
    }
    function filter() {
      restoreHighlights(); matches = []; activeMatch = -1;
      const query = search.value.trim().toLowerCase(), pattern = query ? searchPattern(search.value) : null; let count = 0;
      for (const chapter of chapters) {
        const before = matches.length;
        if (query) for (const block of searchBlocks.get(chapter.id)) indexBlock(block, pattern, chapter);
        const found = !query || matches.length > before;
        const section = details.get(chapter.id); section.hidden = !found; toc.get(chapter.id).parentNode.hidden = !found;
        if (query) section.open = found;
        if (found) count++;
      }
      result.textContent = query ? `${count} of ${chapters.length} chapters match “${search.value.trim()}”.` : `The complete book • ${chapters.length} chapters. Select a chapter or search its full text.`;
      if (matches.length > highlightWindowSize) result.textContent += ` Showing up to ${highlightWindowSize} highlights at a time; match navigation reaches every result.`;
      matchNav.hidden = !query;
      main.classList.toggle("governance-searching", !!query);
      selectMatch(matches.length ? 0 : -1);
      revealPending = matches.length > 0;
    }
    search.addEventListener("input", filter);
    // Enter moves to the next match and Shift+Enter to the previous one, as the
    // match buttons do; focus stays in the field so typing can continue.
    search.addEventListener("keydown", event => {
      // An IME commit (isComposing, or keyCode 229 in Safari) is not a search command.
      if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      moveMatch(event.shiftKey ? -1 : 1);
    });
    add(main, [h("section", { class: "governance-hero" }, posIcon("guild_master"), h("div", null,
      h("h1", { text: "The Governance of Olympus" }), h("p", { text: "The guild code covers sovereign decrees, Council and Court procedure, Treasury stewardship, the Grand Alliance Concordat, and the Artisans' and Heralds' accords." }))), governanceDraftNotice(),
      // Evergreen 12 Nov 2026 (CL2-045): the reserved-seat rule is stated once, in the book's reading guide.
      noticeBox("info", "pos-officer", h("p", null, "The adopted book keeps its constitutional and historical procedures. Current eligibility and the duties of every office are in the ", h("a", { href: "#/roles", text: "complete role directory" }), ".")),
      h("nav", { class: "governance-quicklinks", "aria-label": "Start reading" },
        h("a", { class: "btn", href: "#/governance/reading-and-adopting-this-book", text: "Start here" }),
        h("a", { class: "btn", href: "#/governance/adoption-and-office-registers", text: "Adoption checklist" }),
        h("a", { class: "btn", href: "#/governance/3-letters-patent-and-warrants", text: "Appointment templates" }),
        h("a", { class: "btn", href: "#/organization", text: "Interactive organization" }),
        h("a", { class: "btn", href: "#/roles/rosetta-stone", text: "Role & Rank Rosetta Stone" }),
        h("a", { class: "btn", href: "#/governance/operational-charter-the-work-of-olympus", text: "Operational charter" }),
        h("a", { class: "btn", href: "#/governance/title-i-the-sovereign-royal-decrees", text: "Title I · Sovereign" }),
        h("a", { class: "btn", href: "#/governance/title-ii-the-high-council-co-guild-master-privy-court", text: "Title II · Council & Court" }),
        h("a", { class: "btn", href: "#/governance/title-iii-the-imperial-treasury-guild-bank-tithe-ledger", text: "Title III · Treasury" }),
        treasuryPlanAllowed218() ? h("a", { class: "btn", href: "#/treasury-plan", text: "Treasury programme & 90-day plan" }) : null,
        h("a", { class: "btn", href: "#/governance/title-iv-the-grand-alliance-concordat", text: "Title IV · Grand Alliance" }),
        h("a", { class: "btn", href: "#/governance/title-v-the-guild-workshop-artisans-charter-and-the-heralds-accord", text: "Title V · Artisans & Heralds" }),
        h("button", { class: "btn small", type: "button", text: "Print current R7 book", onclick: () => { preparePrint(); window.print(); } }),
        h("a", { class: "btn small", href: GOVERNANCE_BOOK, download: "Olympus Governance R7.md", text: "Download current R7 source" })),
      h("div", { class: "governance-controls" }, h("label", { for: "governance-search", text: "Find a rule or office" }), search,
        h("button", { class: "btn small", type: "button", text: "Clear search", onclick: () => { search.value = ""; filter(); } }),
        h("button", { class: "btn small", type: "button", text: "Expand all chapters", onclick: () => { for (const section of details.values()) if (!section.hidden) section.open = true; } }),
        h("button", { class: "btn small", type: "button", text: "Collapse all chapters", onclick: () => { for (const section of details.values()) section.open = false; } }), result),
      h("div", { class: "governance-layout" }, h("aside", { class: "governance-toc" }, h("nav", { "aria-label": "Book chapters" }, h("h2", { text: "Contents" }), h("ol", null, tocList))),
        h("div", { class: "governance-reader" }, h("nav", { class: "governance-page-nav", "aria-label": "Chapter navigation" }, prev, current, next), chapterNodes)), matchNav]);
    add(main, royalWritsVisible200() ? writsPanel199("governance") : h("p", {class:"muted small writs-paused200",text:"Royal Writs and new Patron applications are currently paused. The constitutional book and its downloads retain the adopted policy text for reference; they are not an offer of an available service."}));
    selection(index); filter();
    if (selected >= 0) {
      const article = parts[1] && document.getElementById("governance-" + chapters[index].id + "-" + dec(parts[1]));
      selection(index, !article);
      if (article) { article.focus({ preventScroll: true }); scrollToSection(article); }
    }
    window.addEventListener("beforeprint", preparePrint);
    window.addEventListener("afterprint", restorePrint);
    disposeGovernancePrint = () => { restorePrint(); window.removeEventListener("beforeprint", preparePrint); window.removeEventListener("afterprint", restorePrint); disposeGovernancePrint = null; };
  };
  // The Treasury source is public. The website bounds the lifetime of its officer presentation.
  ROUTES["treasury-plan"] = async (main, parts) => {
    const user = S.user, settings = S.settings, route = currentRoute(), view = main.dataset.viewRequest;
    const revision = decisionActorRevision, generation = treasuryGeneration218;
    let disposed = false, pending = false, finished = false, mounted = false, timer = null, disposePlan = null, suspendedPlan = null;
    const active = () => !disposed && app.contains(main) && main.dataset.viewRequest === view && S.user === user && S.settings === settings && currentRoute() === route && S.signedIn && !S.denied && decisionActorRevision === revision;
    const current = () => active() && generation === treasuryGeneration218 && !treasurySignoutHeld218();
    const removePlan = () => {
      clearTimeout(timer);
      timer = null;
      const cleanup = disposePlan;
      disposePlan = null;
      suspendedPlan?.release();
      suspendedPlan = null;
      mounted = false;
      clear(main);
      cleanup?.();
    };
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      document.removeEventListener("visibilitychange", checkExpiry);
      window.removeEventListener("pageshow", pageRestored);
      if (disposeTool === dispose) disposeTool = null;
      if (treasuryView218 === dismiss) treasuryView218 = null;
      removePlan();
    };
    const dismiss = () => {
      const show = active();
      dispose();
      if (show) add(main, treasurySignedOutNotice218());
    };
    const waiting = () => add(main, h("p", { role: "status", text: "Opening the treasury programme…" }));
    const refuse = () => { finished = true; clear(main); add(main, treasuryRefusal218(treasuryAnswer218 && treasuryAnswer218.user === S.user && !treasuryAnswer218.canRead ? treasuryAnswer218.admits : null)); };
    const verifyAccess = () => refreshTreasuryAccess218({ fresh: true, live: current });
    const arm = () => {
      clearTimeout(timer);
      const answer = treasuryCached218();
      if (answer?.canRead) timer = setTimeout(checkExpiry, Math.max(0, answer.at + TREASURY_ACCESS_TTL218 - Date.now()));
    };
    const mountPlan = renderTreasuryPlan207 => {
      if (!current()) return;
      const dispose = renderTreasuryPlan207(main, { h, add, clear, posIcon, parts, scrollToSection, isCurrent: current,
        officeLabel: key => offices199().find(office => office.key === key)?.label });
      disposePlan = typeof dispose === "function" ? dispose : null;
      mounted = true;
      arm();
    };
    const loadPlan = async (renew = false) => {
      if (!current() || pending || finished) return;
      pending = true;
      if (renew) {
        // At expiry, detach the presentation until a fresh answer confirms this view.
        clearTimeout(timer);
        timer = null;
        const focus = main.contains(document.activeElement) ? document.activeElement : null;
        suspendedPlan = { nodes: [...main.childNodes], focus, release: holdFocus(focus), x: window.scrollX, y: window.scrollY };
        clear(main);
      } else removePlan();
      waiting();
      const waitingX = window.scrollX, waitingY = window.scrollY;
      try {
        if (!treasuryPlanAllowed218() && !await verifyAccess()) {
          if (current()) { removePlan(); refuse(); }
          return;
        }
        if (!current()) return;
        if (suspendedPlan) {
          if (!treasuryPlanAllowed218()) throw new ApiError(0, { error: "access_unconfirmed" });
          const { nodes, focus, release, x, y } = suspendedPlan;
          suspendedPlan = null;
          const restoreScroll = Number.isFinite(y) && window.scrollX === waitingX && window.scrollY === waitingY;
          clear(main);
          add(main, nodes);
          if (restoreScroll) window.scrollTo(x, y);
          if (focus && document.activeElement === document.body) focus.focus({ preventScroll: true });
          release();
          arm();
          return;
        }
        const { renderTreasuryPlan207, treasuryPlanStyle207 } = await import("/static/treasury-plan207.js");
        // Evergreen 12 Nov 2026 (CL2-075): first paint waits for the plan's stylesheet (never rejects, at most 4 s).
        if (typeof treasuryPlanStyle207 === "function") await treasuryPlanStyle207();
        if (!current()) return;
        // A held module import can outlive the grant that started it.
        if (!treasuryPlanAllowed218() && !await verifyAccess()) { if (current()) refuse(); return; }
        if (!current()) return;
        if (!treasuryPlanAllowed218()) throw new ApiError(0, { error: "access_unconfirmed" });
        mountPlan(renderTreasuryPlan207);
      } catch (error) {
        if (!current()) return;
        finished = true;
        removePlan();
        add(main, treasuryUnavailable218(error, current));
      } finally { pending = false; }
    };
    function checkExpiry() {
      if (!current() || pending || finished) return;
      if (mounted && treasuryPlanAllowed218()) { arm(); return; }
      if (!document.hidden) void loadPlan(mounted);
      else if (mounted) { removePlan(); waiting(); }
    }
    function pageRestored(event) {
      // A bfcached tab may have missed a sign-out message while frozen.
      if (event.persisted && current() && !finished) {
        treasuryGeneration218++;
        treasuryAnswer218 = null;
        treasuryCheck218 = null;
        dispose();
        void ROUTES["treasury-plan"](main, parts);
      } else checkExpiry();
    }
    if (treasurySignoutHeld218()) { add(main, treasurySignedOutNotice218()); return; }
    disposeTool = dispose;
    treasuryView218 = dismiss;
    document.addEventListener("visibilitychange", checkExpiry);
    window.addEventListener("pageshow", pageRestored);
    return loadPlan();
  };
  // CL2-283 (Evergreen 12 Nov 2026): a revoked grant must not keep the plan open in a tab for 15 minutes; the server still
  // re-checks every file request, and one access read a minute is cheap.
  const TREASURY_ACCESS_TTL218 = 60 * 1000;
  let treasuryCheck218 = null, treasuryGeneration218 = 0, treasuryView218 = null, treasurySignedOut218 = null;
  const bootTreasuryUser218 = S.signedIn && !S.denied ? S.user : null;
  let treasuryAnswer218 = bootTreasuryUser218 && (bootTreasuryUser218.isAdmin === true || bootTreasuryUser218.canReadTreasuryPlan === true)
    ? { user: bootTreasuryUser218, id: bootTreasuryUser218.id, revision: decisionActorRevision, generation: treasuryGeneration218, canRead: true, at: Date.now() }
    : null;
  function treasurySignoutHeld218() {
    return treasurySignedOut218?.user === S.user && treasurySignedOut218?.id === S.user?.id && treasurySignedOut218?.revision === decisionActorRevision;
  }
  function treasurySignedOutNotice218() {
    return frame("Treasury programme", null, h("p", { role: "status", text: "Treasury access was cleared after sign-out. Sign in again to check your current officer access." }));
  }
  function invalidateTreasurySignout218() {
    treasuryGeneration218++;
    treasurySignedOut218 = { user: S.user, id: S.user?.id, revision: decisionActorRevision };
    treasuryAnswer218 = null;
    treasuryCheck218 = null;
    treasuryView218?.();
  }
  let treasurySignoutChannel218 = null;
  try {
    if (typeof window.BroadcastChannel === "function") {
      treasurySignoutChannel218 = new window.BroadcastChannel("olympus-treasury-presentation-v1");
      treasurySignoutChannel218.addEventListener("message", event => {
        if (event.data === "signed-out") invalidateTreasurySignout218();
      });
    }
  } catch { /* The presentation expiry still applies if cross-tab messaging is unavailable. */ }
  function publishTreasurySignout218() {
    invalidateTreasurySignout218();
    try { treasurySignoutChannel218?.postMessage("signed-out"); } catch { /* A failed notice does not extend the cache. */ }
  }
  function treasuryCached218() {
    const answer = treasuryAnswer218, age = answer && Date.now() - answer.at;
    return answer && answer.user === S.user && answer.id === S.user?.id && answer.revision === decisionActorRevision
      && answer.generation === treasuryGeneration218 && age >= 0 && age < TREASURY_ACCESS_TTL218 ? answer : null;
  }
  function treasuryPlanAllowed218() {
    return !!(S.signedIn && !S.denied && S.user && !treasurySignoutHeld218()
      && (S.user.isAdmin === true || S.user.canReadTreasuryPlan === true) && treasuryCached218()?.canRead);
  }

  function treasuryRefusal218(admits) {
    // Round 3 (12 Nov 2026): the badge must not claim officers when the gate's description below names no officer path
    // (treasuryGateDescription writes a roster "rank" clause and a "Discord" role clause only when those paths admit).
    const officers = !admits || /\brank\b|\bDiscord\b/.test(admits);
    return frame("Treasury programme", h("span", { class: "badge", text: officers ? "Officers and above" : "Appointments and administrators" }),
      // CL2-286/287 (Evergreen 12 Nov 2026): the owner's gate (31 Oct 2026, "either source"), stated once; the Royal Writs
      // sentence follows the royalWritsOn switch instead of promising a schedule the switch hides.
      // REV-SITEA-3 (12 Nov 2026): the sentence is the Worker's own description of the gate under its current configuration
      // (site-treasury-access.ts treasuryGateDescription), so it never names a Discord role the gate does not admit. An
      // answer without it (an older Worker) gets the general rule only.
      h("p", { text: admits || "The treasury programme and financial model are open to officers and above, the holders of the published Co-Guild Master and Lord High Treasurer seats, and site administrators." }),
      h("p", { class: "muted", text: royalWritsVisible200() ? "Royal Writs and Patron tiers stay public on Roles and Governance." : "The Royal Writs schedule and new Patron applications are paused." }),
      h("div", { class: "btn-row" }, h("a", { class: "btn", href: "#/roles", text: "Roles" }), h("a", { class: "btn", href: "#/governance", text: "Governance" })));
  }
  function treasuryUnavailable218(error, current) {
    const seconds = error && error.status === 429 ? error.retryAfterSeconds : null;
    const wait = Number.isFinite(seconds) && seconds > 0 ? Math.min(900, Math.ceil(seconds)) : 60;
    return frame("Treasury plan temporarily unavailable", null,
      h("p", { role: "status", text: error && error.status === 429
        ? "Too many Treasury checks were made. Wait at least " + wait + " seconds, then reload this page."
        : "The Treasury plan could not be loaded. Check your connection, then reload this page. If you have opened the plan repeatedly, wait a minute before reloading." }),
      h("p", { class: "muted small", text: "Nothing is being retried automatically. Reloading checks access again; this message does not confirm or deny your officer role." }),
      h("div", { class: "btn-row" }, h("button", { class: "btn", type: "button", text: "Reload Treasury plan", onclick: () => { if (current()) location.reload(); } }), h("a", { class: "btn", href: "#/roles", text: "Roles" })));
  }
  async function refreshTreasuryAccess218({ fresh = false, live = () => true } = {}) {
    if (!S.signedIn || S.denied || !S.user || treasurySignoutHeld218()) return false;
    const user = S.user, id = user.id, revision = decisionActorRevision, generation = treasuryGeneration218;
    const current = () => S.signedIn && !S.denied && S.user === user && S.user.id === id
      && decisionActorRevision === revision && treasuryGeneration218 === generation && !treasurySignoutHeld218();
    const cached = treasuryCached218();
    const fromCache = !fresh && cached && (!cached.canRead || treasuryPlanAllowed218());
    let answer = cached;
    if (!fromCache) {
      let check = treasuryCheck218;
      if (!check || check.user !== user || check.id !== id || check.revision !== revision || check.generation !== generation) {
        const at = Date.now();
        check = { user, id, revision, generation, readers: new Set(), promise: null };
        check.promise = api("GET", "/api/treasury-plan/access", undefined, { live: () => current() && [...check.readers].some(read => read()) })
          .then(data => {
            if (!data || data.format !== "olympus-treasury-access-v1" || typeof data.canRead !== "boolean") throw new ApiError(200, { error: "unreadable_answer" });
            // REV-SITEA-3: a refusal carries the gate's own description (site-treasury-access.ts treasuryGateDescription).
            const admits = !data.canRead && typeof data.admits === "string" && data.admits.length <= 600 ? data.admits : null;
            return { user, id, revision, generation, canRead: data.canRead, admits, at };
          })
          .finally(() => { if (treasuryCheck218 === check) treasuryCheck218 = null; });
        treasuryCheck218 = check;
      }
      const reader = () => live();
      check.readers.add(reader);
      try { answer = await check.promise; } finally { check.readers.delete(reader); }
    }
    if (!current() || !live()) return false;
    const age = Date.now() - answer.at;
    if (age < 0 || age >= TREASURY_ACCESS_TTL218) throw new ApiError(0, { error: "access_unconfirmed" });
    const allowed = answer.canRead;
    treasuryAnswer218 = answer;
    // Keep the identity object captured by unrelated active readers.
    if ((user.canReadTreasuryPlan === true) !== allowed) user.canReadTreasuryPlan = allowed;
    return allowed;
  }

  ROUTES.organization = async (main, parts) => {
    const user = S.user, settings = S.settings, context = COM(), route = currentRoute(), view = main.dataset.viewRequest;
    const current = () => app.contains(main) && main.dataset.viewRequest === view && S.user === user && S.settings === settings && COM() === context && currentRoute() === route;
    // Evergreen 12 Nov 2026 (layout shift, sweep-bolt-palette#04): the page's stylesheet widens the shell, so it is loaded
    // before the first render, and the placeholder reserves the viewport until the module draws.
    // The page's wide shell (organization-view.css: .shell:has(.org-alliance)) is applied before the first paint; this main
    // element is created for this route, so the width does not leak to other pages.
    main.style.maxWidth = "1480px";
    const placeholder = h("p", { role: "status", class: "org-loading1112", text: "Opening the organization…" });
    placeholder.style.minHeight = "100vh";
    add(main, placeholder);
    let sheet = document.getElementById("organization-view-style");
    if (!sheet) { sheet = document.createElement("link"); sheet.id = "organization-view-style"; sheet.rel = "stylesheet"; sheet.href = "/static/organization-view.css"; document.head.append(sheet); }
    const styled = sheet.sheet ? Promise.resolve() : new Promise(resolve => { sheet.addEventListener("load", resolve, { once: true }); sheet.addEventListener("error", resolve, { once: true }); setTimeout(resolve, 4000); });
    const [data] = await Promise.all([governanceModel(), styled]);
    if (!current()) return;
    // .214: independent renderers load together; the overview's context import no longer waits for the main renderer.
    const [{ renderOrganization }, { renderAllianceOverview205 }] = await Promise.all([
      import("/static/organization-view.js"),
      import("/static/organization-overview205.js")
    ]);
    if (!current()) return;
    const currentData201 = {...data, terms:data.terms.map(term => {
      const row = office199(term.officeKey);
      return row ? {...term,applicationEligible:row.applicationEligible,reservedSeat201:row.reservedSeat201,acquisition:row.acquisition} : term;
    })};
    disposeOrganization = renderOrganization(main, currentData201, { h, add, clear, posIcon, parts, scrollToSection,
      roleGuides201:M().roleGuides201, officeFor219:office199, reservedNotice201, standingIntro218,
      allianceOverview205:renderAllianceOverview205,
      roleDirectory203:M().roleDirectory203,
      eligibilityLabel:familyEligibility1112, jumpList:jumpList1112, titleRoutes:governanceTitleRoutes228,
      officeAvailability: Object.fromEntries(offices199().map(row => [row.key, reservedKey201(row.key) || S.settings?.applicationsOpen === false || displayHolder(row.key) ? false : true])) });
    add(main, writsPanel199("organization"));
  };

  // ---------------------------------------------------------------- home
  function statusText(st) {
    return { submitted: "Submitted", reviewing: "Under review", accepted: "Accepted", declined: "Not accepted", withdrawn: "Withdrawn" }[st] || st;
  }
  /** When a countdown ends, the page is drawn again to show what opened, unless something typed is not saved yet. */
  function refreshWhenClean() {
    if (!dirtyKeys.size) return render();
    toast("The countdown has ended. Save your changes, then reload the page to see what opened.");
  }
  // Evergreen Stage 2, 4 Nov 2026: Blizzard's announced Forever schedule in one place, so Home, Apply and News change
  // together and the bot's /launch (site-data.ts FOREVER_SCHEDULE) agrees. The global launch is 4 November 2026 at
  // 23:00 UTC, also the default guild invite time (settings.launchAt), which stays the guild's own editable schedule.
  // The first raids are dated 9 December 2026, so their notice lasts until that day ends in PST,
  // the guild's westernmost region (10 December, 08:00 UTC), and then retires.
  const FOREVER_SCHEDULE = Object.freeze({ launchAt: 1793833200, firstRaids: "9 December 2026", raidDayEndAt: 1796889600 });
  // Owner ruling of 13 Nov 2026 (CL2-175), "Close it": the same instant as site-data.ts NAME_ENTRY_CLOSED_AT, the end of
  // 3 November 2026 in UTC, when Blizzard's name reservation had ended. From then the Worker refuses new or changed names
  // whatever the stored namesOpen switch says, so the page never offers entry and Home no longer announces it.
  const NAME_ENTRY_CLOSED_AT = 1793750400;
  const namesEntryClosed = () => nowSec() >= NAME_ENTRY_CLOSED_AT;
  function datesPanel() {
    const s = S.settings;
    if (!s) return launchNotice218();
    const namesOpen = s.namesOpen === true && nowSec() >= s.namesOpenAt && !namesEntryClosed();
    const namesSoon = s.namesOpen === true && nowSec() < s.namesOpenAt && !namesEntryClosed();
    const inviteTimeReached = nowSec() >= s.launchAt;
    // The launch notice above already counts down to the global launch; a guild invite time set to that same instant
    // gets no second countdown.
    const atLaunch = s.launchAt === FOREVER_SCHEDULE.launchAt;
    return h("div", {class:"launch-and-admission218"}, launchNotice218(), frame("Olympus website & guild admission", null,
      h("div", { class: namesEntryClosed() ? "grid" : "grid two" },
        namesEntryClosed() ? null : h("div", { class: "date-card" },
          icon("icon-names", "l"),
          h("div", null,
            h("h3", { text: namesOpen ? "Website name entry is open" : namesSoon ? "Website name entry opens soon" : "Reserved-name list" }),
            namesOpen ? h("p", null, "List the names you reserved in game ", S.signedIn ? h("a", { href: "#/names", text: "on your reserved-name list" }) : "after signing in", ".")
              : namesSoon ? h("p", { text: `It opens ${fmtDateTime(s.namesOpenAt)} (${fmtPacific(s.namesOpenAt)}).` }) : null)),
        h("div", { class: "date-card" },
          icon("icon-launch", "l"),
          h("div", null,
            h("h3", { text: inviteTimeReached ? "The guild’s planned invite date has arrived" : atLaunch ? "Guild invites are planned from the global launch" : "Guild invites are planned from" }),
            inviteTimeReached || atLaunch ? null : countdown(s.launchAt, { onDone: refreshWhenClean }),
            h("p", { class: "muted small", text: `${fmtDateTime(s.launchAt)} (${fmtPacific(s.launchAt)}). ${atLaunch ? "Olympus set its own invite schedule to the global launch time." : "This is Olympus’s own invite schedule, separate from Blizzard’s global launch."} It guarantees neither service availability, an invite nor a free seat.` }))))));
  }
  const warningBox = () => noticeBox("warn", "icon-warning", h("p", null, h("strong", { text: "Joke, troll or abusive applications are permanently denied." }), " That covers the account's votes, nominations and reserved names too, and it is not reconsidered."));
  // .115 (Viktor's item B, 2 Oct 2026): whether OLYMPUS PRIME has room, as the Worker judges it (guild-seats.ts memberSeats: the latest
  // complete and trusted roster export, or an invite just refused for space; the time rounded down to the hour). Shown only while
  // the guild is full, and only to someone it concerns: an account with characters waiting in the invite queue (its own places,
  // never anyone else's) or one without a roster-confirmed character. It promises nothing the bot does not do, and changes nothing.
  const VISITORS_URL = /^https:\/\/discord\.com\/channels\/[0-9]{17,20}\/[0-9]{17,20}$/; // the Worker's visitorsUrl; anything else is plain text
  function visitorsLine(seats) {
    const url = seats && typeof seats.visitorsUrl === "string" && VISITORS_URL.test(seats.visitorsUrl) ? seats.visitorsUrl : "";
    return h("p", null, "Olympus 2 and the later Olympus guilds are welcome in ",
      url ? h("a", { href: url, rel: "noopener", target: "_blank", text: "#olympus-visitors" }) : "#olympus-visitors",
      " in Asmongold's Discord; this flow verifies the main Olympus guild.");
  }
  function seatsNotice(main) {
    // Seat reports are informational, not admission or Army observations. Never keep a boot-time full banner alive.
    const user = S.user, route = currentRoute(), view = main.dataset.viewRequest;
    const box = h("div", { class: "mt seats-notice", "aria-live": "polite" }, h("p", { class: "muted small", role: "status", text: "Checking the latest OLYMPUS PRIME officer report…" }));
    let disposed = false, generation = 0, expiryTimer = null, clockTimer = null;
    const live = () => !disposed && main.parentNode === app && main.dataset.viewRequest === view && currentRoute() === route && S.signedIn && !S.denied && S.user === user && !document.hidden;
    const forget = () => { S.seats = null; S.myQueue = []; };
    const stopTimers = () => { if (expiryTimer !== null) clearTimeout(expiryTimer); if (clockTimer !== null) clearInterval(clockTimer); expiryTimer = clockTimer = null; };
    const dispose = () => {
      if (disposed) return; disposed = true; generation++; stopTimers();
      document.removeEventListener("visibilitychange", onVisibility); window.removeEventListener("pagehide", dispose);
      clear(box); box.hidden = true;
      if (disposeSeatsNotice === dispose) { forget(); disposeSeatsNotice = null; }
    };
    const onVisibility = () => {
      if (disposed) return;
      if (document.hidden) { generation++; stopTimers(); forget(); clear(box); box.hidden = true; }
      else if (live()) refresh();
    };
    disposeSeatsNotice = dispose; forget();
    document.addEventListener("visibilitychange", onVisibility); window.addEventListener("pagehide", dispose);
    const unavailable = () => { dispose(); box.hidden = false; add(box, h("p", { class: "muted small", role: "status", text: "Current seat information could not be checked. Reopen Home or Apply to try again." })); };
    function refresh() {
      if (!live()) return;
      const requestGeneration = ++generation, requestLive = () => live() && generation === requestGeneration;
      stopTimers(); forget(); clear(box); box.hidden = false;
      add(box, h("p", { class: "muted small", role: "status", text: "Checking the latest OLYMPUS PRIME officer report…" }));
      api("GET", "/api/me?view=seats", undefined, { live: requestLive }).then(data => {
        if (!requestLive()) return;
        if (!data || data.signedIn !== true || data.denied !== false || !data.user || data.user.id !== user.id || !Number.isSafeInteger(data.now)) throw new Error("seat reader refused");
        // Only these two fields are refreshed. Never replace account, settings, capabilities, application or form state.
        const s = data.seats, queue = data.myQueue;
        if (!s || s.state !== "full") { clear(box); box.hidden = true; return; }
        const lifetime = s.source === "roster" ? 48 * 3600 : s.source === "refused_invite" ? 6 * 3600 : 0;
        if (!lifetime || !Number.isSafeInteger(s.asOf) || s.asOf <= 0 || s.asOf > data.now || !Array.isArray(queue) || !queue.every(q => q && typeof q.name === "string" && q.name.length <= 80 && Number.isSafeInteger(q.position) && q.position > 0) || (s.source === "roster" && (!Number.isSafeInteger(s.members) || !Number.isSafeInteger(s.cap) || s.cap < 900 || s.cap > 1000 || s.members < s.cap))) throw new Error("invalid seat report");
        // asOf is rounded DOWN to an hour, so this expires up to an hour before the server's original 48h/6h limit.
        const expiresAt = s.asOf + lifetime, remaining = expiresAt - Math.max(data.now, nowSec());
        if (remaining <= 0 || !(queue.length || !can("confirmedGuildData"))) { clear(box); box.hidden = true; return; }
        S.seats = s; S.myQueue = queue;
        const when = `about ${fmtDateTime(s.asOf)}`;
        const report = s.source === "roster"
          ? `Latest officer report: the OLYMPUS PRIME roster export of ${when} counts ${s.members} of ${s.cap} members.`
          : `Latest invite report: an OLYMPUS PRIME invite was refused for lack of space (${when}).`;
        const body = [h("p", null, h("strong", { text: report })),
          ...queue.map(q => h("p", { text: `${q.name} is #${q.position} in line for a seat.` })),
          h("p", { text: queue.length ? "A recorded queue position is not admission approval or a promised seat. Officers check current verification rules and space before an invite. A full guild costs no invite attempt; the bot removes nobody to make room." : "Use #olympus-verify for the current verification requirements. Verification does not promise an invite. This dated report does not promise the current number of free seats." })];
        clear(box); add(box, noticeBox("warn", "icon-clock", body, visitorsLine(s)));
        const expire = () => { if (!requestLive()) return; forget(); clear(box); box.hidden = true; stopTimers(); };
        expiryTimer = setTimeout(expire, remaining * 1000);
        clockTimer = setInterval(() => { if (nowSec() >= expiresAt) expire(); }, 1000);
      }).catch(() => { if (requestLive()) unavailable(); });
    }
    refresh();
    return box;
  }

  ROUTES["prime-applications"] = (main, parts) => applicationReviews(main, parts, false);
  function approvalNotice358(result) {
    if (result?.notice === "posted") return " Discord posted the private-update prompt in #olympus-notices. Notification settings determine who sees it.";
    if (result?.notice === "held") return " Discord notice held. Review the current character and follow up privately.";
    if (result?.notice === "unknown") return " Delivery unconfirmed. Check #olympus-notices before following up. Do not submit again.";
    return "";
  }
  function nextSteps358(a) {
    const ask = "Contact an officer privately or open a support ticket with your current character, former name if changed, realm and guild. Ask for a PRIME invite if needed.";
    const leader = ["raid_leader","raid_leader_na","raid_leader_eu"].includes(a.position);
    if (leader || a.position === "raider") {
      // Match the private Discord guidance, including appOut's regional
      // projection for applications saved before the Raid Leader split.
      const position = a.position === "raid_leader" ? (a.region === "eu" ? "raid_leader_eu" : "raid_leader_na") : a.position;
      const track = a.answers?.applicationTrack, office = a.answers?.targetOffice;
      const matching = leader
        ? (track === undefined || track === "officer") && (office == null || office === "office_74" || office === position)
        : (track === undefined || track === "raider") && (office == null || (track === "raider" && office === "office_25"));
      // Empty answers may be a historical form or an unreadable record.
      if (!Object.keys(a.answers || {}).length || a.backups?.length || a.classLead != null || !matching)
        return "Your application was accepted. Confirm the approved position with an officer. " + ask + " Use /verify-status in Asmongold for private next steps.";
      return (leader ? "Your Raid Leader application was accepted. Confirm your appointment, team and schedule with High Council before requesting the Discord Raid Leader role. "
        : "Your Raider application was accepted for a trial. Ask an officer to confirm the current trial status and Discord role. Your seat is confirmed separately. ")
        + ask + " Use /verify-status in Asmongold for private next steps. In Olympus Forever, use /raid hub to choose a date, then My signup options to opt in to reminders.";
    }
    return "Your guild application was accepted. The guild's leadership will be in touch in Discord.";
  }

  async function applicationReviews(main, parts, raider) {
    const id = parts[0], actor = S.user?.id, route = currentRoute();
    const live = () => main.isConnected && S.signedIn && !S.denied && S.user?.id === actor && currentRoute() === route;
    const routeHead = raider ? "raider-applications" : "prime-applications";
    const path = "/api/" + routeHead;
    const content = h("div"), feedback = h("p", {role:"status", text:"Loading applications…"});
    add(main, frame(raider ? "PRIME raider applications" : "PRIME membership applications", id && h("a", {class:"btn small", href:"#/" + routeHead, text:"Back to queue"}),
      raider && h("p", {text:"Review Raider applicants for a trial. Accepting records the application decision; an authorized officer applies Trial or Raider ranks separately. Keep feedback and outcomes private. Applications with other role choices remain with site administrators."}), feedback, content));
    const name = a => a.character || "Character name unavailable";
    const statusLabel = s => ({submitted:"Submitted", reviewing:"Under review", accepted:"Accepted", declined:"Declined"})[s] || s;
    const report = e => { if (live()) feedback.textContent = explain(e, "The application could not be loaded."); };

    async function loadPage(after) {
      const data = await api("GET", path + (after ? "?after=" + encodeURIComponent(after) : ""), undefined, {live});
      if (!live()) return;
      const previous = content.querySelector("[data-next]");
      if (previous) previous.remove();
      feedback.textContent = data.items.length || after ? "Choose an application to read it and record a decision." : raider ? "No PRIME raider applications are waiting for review." : "No PRIME membership applications are waiting for review.";
      for (const row of data.items) add(content, h("p", null, h("a", {href:"#/" + routeHead + "/" + row.id, text:name(row)}),
        row.level ? " · Level " + row.level : "", row.raidLeading ? " · Raid leading" : row.raidInterest ? " · Raiding" : "", " · " + statusLabel(row.status)));
      if (data.next) {
        const more = h("button", {class:"btn", type:"button", "data-next":"1", text:"Show more", onclick:async () => {
          more.disabled = true;
          try { await loadPage(data.next); } catch(e) { more.disabled = false; report(e); }
        }});
        add(content, more);
      }
    }

    if (!id) {
      try { await loadPage(""); } catch(e) { report(e); }
      return;
    }
    try {
      const review = await api("GET", path + "?applicant=" + encodeURIComponent(id), undefined, {live});
      if (!live()) return;
      feedback.textContent = statusLabel(review.status);
      add(content, [h("h3", {text:name(review)}), review.level && h("p", {text:"Level " + review.level})]);
      add(content, reviewAnswers(review));
      if (!["submitted","reviewing"].includes(review.status)) return;
      const actions = h("div", {class:"btn-row"});
      for (const [decision, label] of [["accepted",raider ? "Accept for trial" : "Accept"],["declined","Decline"]]) {
        add(actions, h("button", {class:"btn", type:"button", text:label, onclick:async () => {
          if (!live()) return;
          for (const button of actions.querySelectorAll("button")) button.disabled = true;
          try {
            const result = await api("PUT", path, {applicant:id, revision:review.revision, status:decision}, {live});
            if (!live()) return;
            if (result?.id !== id || result.status !== decision) throw new Error("Reopen the application to check the recorded decision.");
            actions.remove();
            feedback.textContent = statusLabel(result.status) + approvalNotice358(result);
          } catch(e) {
            if (!live()) return;
            actions.remove();
            report(e);
            add(content, h("button", {class:"btn", type:"button", text:"Read current application", onclick:() => render()}));
          }
        }}));
      }
      add(content, actions);
    } catch(e) { report(e); }
  };

  ROUTES["guild-rosters"] = function guildRosters(main) {
    const guild = h("select", { "aria-label": "Guild" });
    const search = h("input", { type: "search", maxlength: 80, placeholder: "Character name", "aria-label": "Search characters" });
    const detail = h("input", { type: "checkbox" });
    const rank = h("select", { "aria-label": "Guild rank" }, h("option", { value: "", text: "All ranks" }));
    const className = h("select", { "aria-label": "Character class" }, h("option", {value: "", text: "All classes"}),
      M().classes.filter(c => c.key !== "undecided").map(c => h("option", { value: c.key.toUpperCase(), text: c.label })));
    const classField = h("label", {class:"field", hidden:true}, h("span", {class:"lab", text:"Class"}), className);
    const sort = h("select", { "aria-label": "Sort characters" });
    function sortChoices(officer) {
      const current = sort.value;
      clear(sort);
      for (const [key, label] of [["name", "Name A–Z"], ["reverse", "Name Z–A"], ["rank", "Guild rank"],
        ...(officer ? [["level", "Highest level"], ["away", "Longest away"]] : [])]) {
        add(sort, h("option", { value:key, text:label, selected:current === key }));
      }
      if (!sort.value) sort.value = "name";
    }
    sortChoices(false);
    const output = h("div", { "aria-live": "polite" });
    const reset = h("button", { class:"btn small", type:"button", text:"Clear filters", onclick: () => {
      search.value = rank.value = className.value = ""; sort.value = "name"; go(1);
    }});
    const away = seconds => {
      if (!Number.isSafeInteger(seconds) || seconds < 0) return "Unknown";
      if (!seconds) return "No time reported";
      const days = Math.floor(seconds / 86400), hours = Math.floor(seconds % 86400 / 3600);
      return (days ? days + "d " : "") + hours + "h";
    };
    const controls = h("form", { class: "filters" },
      h("label", { class: "field" }, h("span", { class: "lab", text: "Guild" }), guild),
      h("label", { class: "field" }, h("span", { class: "lab", text: "Find a character" }), search),
      h("label", { class: "field" }, h("span", { class: "lab", text: "Rank" }), rank),
      classField, h("label", { class: "field" }, h("span", { class: "lab", text: "Sort by" }), sort),
      h("button", { class: "btn", type: "submit", text: "Search" }), reset,
      h("label", null, detail, " Officer details"));
    let page = 1, sequence = 0;

    async function load() {
      const current = ++sequence;
      const selected = guild.value || "OLYMPUS PRIME";
      const term = search.value.trim();
      const params = new URLSearchParams({ guild: selected, search: term, page: String(page) });
      const selectedRank = rank.value;
      if (selectedRank) params.set("rank", selectedRank);
      if (sort.value) params.set("sort", sort.value);
      if (detail.checked) {
        params.set("detail", "officer");
        if (className.value) params.set("class", className.value);
      }
      // Don't leave counts from an earlier roster visible while the new read is in flight.
      clear(rank);
      if (selectedRank) add(rank, h("option", { value:selectedRank, text:selectedRank, selected:true }));
      rank.disabled = true;
      clear(output);
      add(output, h("p", { text: "Loading roster…" }));
      try {
        const data = await api("GET", "/api/community/guild-rosters?" + params);
        if (current !== sequence || !main.isConnected) return;
        const sources = new Map((data.sources || []).map(source => [source.guild, source.status]));
        const sourceLabels = { available: "Roster available", "awaiting-roster": "Awaiting roster", "pending-source": "Source pending" };
        clear(guild);
        for (const name of data.guilds) {
          const state = sourceLabels[sources.get(name)];
          guild.appendChild(h("option", { value: name, text: state ? name + " · " + state : name }));
        }
        guild.value = selected;
        clear(output);
        if (detail.checked && !data.officer) {
          detail.checked = false;
          add(output, h("p", { text: "Officer details require a current officer role." }));
        }
        const roster = data.roster;
        sortChoices(data.officer);
        classField.hidden = !data.officer || !roster;
        if (classField.hidden) className.value = "";
        clear(rank);
        add(rank, h("option", {value:"", text:"All ranks"}));
        if (!roster) {
          if (sources.get(selected) === "pending-source") {
            add(output, h("p", { text: selected + " is waiting for an approved roster source." }));
            if (data.officer) add(output, h("p", { text: "To publish this roster, the guild owner must confirm its exact in-game guild and realm, approve a signing observer and register their public key. The site then needs support for checking that observer’s signature on a complete roster export." }));
          } else {
            add(output, h("p", { text: "A complete, trusted roster for this guild is unavailable." }));
          }
          return;
        }
        const ranks = roster.ranks || [];
        const total = ranks.reduce((sum, row) => sum + row.count, 0);
        for (const entry of ranks) if (entry.rank) add(rank,
          h("option", {value:entry.rank, text:entry.rank + " (" + entry.count + ")", selected:selectedRank === entry.rank}));
        if (selectedRank && !ranks.some(row => row.rank === selectedRank))
          add(rank, h("option", {value:selectedRank, text:selectedRank + " (0)", selected:true}));
        rank.disabled = false;
        add(output, h("p", {class:"small muted", text: roster.realm + " · Roster observed " + fmtDateTime(roster.asOf) +
          " · " + roster.matched + " of " + total + " listed characters"}));
        if (data.officer) add(output, h("p", {class:"small", text:
          "Away time is approximate at export. Zero may mean online, under an hour away or unavailable. First seen tracks the name and may predate a rejoin. Verification needs a roster under an hour old."}));
        if (roster.members.length) {
          const columns = data.officer ? ["Character", "Guild rank", "Class", "Level", "Verification", "Away at export", "Name first seen"] : ["Character", "Guild rank"];
          const state = {verified:"Verified", pending:"Pending", unknown:"Unknown", unverified:"Unverified"};
          const rows = roster.members.map(member => {
            const values = [member.name, member.rank];
            if (data.officer) values.push(clsLabel((member.class || "").toLowerCase()) || member.class, member.level,
              state[member.verification] || "Unknown", away(member.awaySeconds), fmtShort(member.firstSeen));
            return h("tr", null, ...values.map((value, index) => h("td", null,
              h("span", {class:"organizer-cell-label", "aria-hidden":"true", "data-label":columns[index]}), value ?? "Unknown")));
          });
          add(output, h("div", { class: "table-wrap" }, h("table", { class: "data organizer-action-table", "aria-label": selected + " roster" },
            h("thead", null, h("tr", null, ...columns.map(text => h("th", { scope: "col", text })))),
            h("tbody", null, ...rows))));
        } else {
          add(output, h("p", { text: term || selectedRank || className.value ? "No matching characters." : "No characters to display." }));
        }
        add(output, h("div", { class: "btn-row" },
          h("button", { class: "btn small", disabled: page === 1, text: "Previous", onclick: () => go(page - 1) }),
          h("span", { text: "Page " + page + " of " + Math.max(1, Math.ceil(roster.matched / roster.pageSize)) }),
          h("button", { class: "btn small", disabled: !roster.more, text: "Next", onclick: () => go(page + 1) })));
      } catch (error) {
        if (current === sequence && main.isConnected) {
          clear(output);
          add(output, readFailureBox(error, "The roster could not be read.", load));
        }
      }
    }
    function go(index) {
      page = index;
      load();
    }
    controls.addEventListener("submit", event => { event.preventDefault(); go(1); });
    guild.addEventListener("change", () => { rank.value = className.value = ""; go(1); });
    for (const field of [rank, className, sort]) field.addEventListener("change", () => go(1));
    detail.addEventListener("change", () => go(1));
    add(main, frame("Guild rosters", null, controls, output));
    load();
  };

  function contributionCard() {
    return h("section", { class: "card" },
      h("div", { class: "card-head" }, icon("pos-treasurer"), h("h2", { text: "Contribute to the guild bank" })),
      h("p", null, "Gifts are voluntary. Mail any amount of gold in game to ", h("strong", { text: "Fern Melder" }), ". Contributions have no effect on membership, promotions or raid places."),
      S.signedIn && feat("contributions") && can("applicantWrite") ? h("a", {class:"btn",href:"#/community/dues",text:"View my reference and receipts"}) : null);
  }

  // The optional provider check runs beside the page, never in sign-in or the
  // calendar read. Nothing about the reply goes in a URL or browser storage.
  function raidReminder392() {
    const user=S.user, id=user?.id, context=COM(), route=currentRoute(), revision=decisionActorRevision;
    if (!S.signedIn || S.denied || !id || id!==context.subject?.discordId || !feat("events") ||
        !can("confirmedGuildData") || !(nowSec()<BOOT.raidLegacyUntil)) return null;
    const panel=h("section",{class:"frame mt raidReminder392",hidden:true,"aria-label":"Your Raid-Helper replies"});
    const live=()=>panel.isConnected && S.signedIn && !S.denied && S.user===user && S.user.id===id &&
      decisionActorRevision===revision && currentRoute()===route && COM()===context && can("confirmedGuildData") && feat("events");
    api("GET","/api/community/raid-planner/tools?view=pending",undefined,{live}).then(({account,viewer,pending})=>{
      if (!live() || account!==id || !/^[\w-]{22}$/.test(viewer) || !Array.isArray(pending) ||
          !pending.length || pending.length>2 || nowSec()>=BOOT.raidLegacyUntil) return;
      const rows=pending.map(e=>{
        const when=fmtDateTime(e.startsAt), tools=h("div"), preference=h("span",{text:e.choice});
        const open=h("button",{type:"button",class:"btn",text:"Review my reply","aria-label":"Review my reply for "+e.title+", "+when});
        open.addEventListener("click",async()=>{
          if (!live() || open.disabled) return;
          open.disabled=true;
          try {
            const {mountGuildPlanning340}=await import("/static/raid-planning340.js");
            if (!live()) return;
            const details=mountGuildPlanning340(tools,{api,live,eventId:e.id,transferViewer:viewer});
            open.remove(); preference.remove();
            details.querySelector("summary").focus();
          } catch {
            if (live()) { open.disabled=false; open.textContent="Retry review"; }
          }
        });
        return h("div",{class:"panel"},h("div",{class:"btn-row"},h("strong",{text:e.title}),h("span",{text:when}),preference,open),tools);
      });
      add(panel,[h("h2",{text:"Your Raid-Helper replies"}),
        h("p",{text:"Review and confirm each reply to add it to Olympus. Raid leaders offer seats separately."}),rows]);
      panel.hidden=false;
    }).catch(()=>{}); // An unavailable check says nothing about the member's RSVP.
    return panel;
  }

  // Only a count belongs in the shared navigation. Never cache an offer or
  // give a link the ability to confirm a seat without the raider's review.
  function offerIndicator417(offers) {
    const link=document.getElementById("seat-offers417");
    if(!link)return;
    const pending=offers.filter(o=>(o.deadline===0 || o.deadline>nowSec()) && sec(o.startsAt)>nowSec());
    link.hidden=!pending.length;
    link.textContent=pending.length?plural(pending.length,"seat offer"):"";
    link.setAttribute("href",currentRoute()==="community/raid-planner"?"#/":"#/community/raid-planner");
  }
  function refreshOfferIndicator417() {
    const link=document.getElementById("seat-offers417");
    const user=S.user, context=COM(), revision=decisionActorRevision, route=currentRoute();
    const live=()=>link?.isConnected && S.signedIn && !S.denied && S.user===user && COM()===context &&
      context.subject?.discordId===user?.id && revision===decisionActorRevision && currentRoute()===route &&
      can("confirmedGuildData") && feat("events");
    if(!live())return;
    link.hidden=true;
    api("POST","/api/community/raid-planning",{action:"invite395",op:"inbox"},{live}).then(data=>{
      if(live()&&data?.ok===true&&data.account===user.id&&Array.isArray(data.offers))offerIndicator417(data.offers);
    }).catch(()=>{}); // The inbox and the event page offer their own retry controls.
  }

  // Invitation replies belong to this signed-in member and this exact view.
  // A leader opens the separate send form from a single raid's roster.
  function raidInvites395(event) {
    const user = S.user, account = user?.id, context = COM(), route = currentRoute(), revision = decisionActorRevision;
    const eligible = () => S.signedIn && !S.denied && account && context.subject?.discordId === account &&
      can("confirmedGuildData") && feat("events");
    if (!eligible() || (event && (!event.isRaid || !event.canManage || event.status !== "scheduled" ||
        sec(event.startsAt) <= nowSec()))) return null;
    const content = h("div");
    const host = event
      ? h("details", {class:"inv395 inv395-management"}, h("summary", {text:"Invite a raider · Pending invitations"}), content)
      : h("section", {class:"inv395 frame mt", hidden:true, "aria-label":"Your raid offers and invitations"}, content);
    const live = () => host.isConnected && S.user === user && user.id === account && revision === decisionActorRevision &&
      currentRoute() === route && COM() === context && eligible();
    const load = async () => {
      if (!live()) return;
      content.textContent = "Checking raid invitations…";
      try {
        const {mountRaidInvites395} = await import("/static/raid-invites395.js");
        if (live()) mountRaidInvites395(host, content, {h, api, live, account, event, picker, eventHref, nowSec,
          notify:offerIndicator417, watch:refresh=>{
            timers.push(setInterval(()=>{ if(live()&&!document.hidden)refresh(); },60000));
          },
          format:iso => fmtDateTime(sec(iso)), server:iso => serverLabel394(sec(iso)), uncertain});
      } catch {
        if (!live()) return;
        host.hidden = false;
        content.replaceChildren(h("button", {class:"btn small",type:"button",text:"Check invitations again",onclick:load}));
      }
    };
    if (event) host.addEventListener("toggle", () => { if (host.open && !content.firstChild) void load(); });
    else Promise.resolve().then(load);
    return host;
  }

  ROUTES[""] = function home(main) {
    const flash = flashBox();
    if (S.signedIn) add(main, h("p", { class: "muted small", "data-ruleset-identity": "current", text: rulesetIdentity() }));
    if (!S.signedIn) {
      add(main, [
        h("section", { class: "frame" },
          h("div", { class: "hero" },
            h("img", { class: "art", src: "/static/wow/molten-core.jpg", alt: "Molten Core, from the game's loading screen", width: "500", height: "284" }),
            h("div", null,
              h("div", { class: "title", text: "Olympus" }),
              h("div", { class: "tag" }, h("span", { text: "Asmongold's guild" }), h("span", { "data-ruleset-identity": "current", text: rulesetIdentity() })),
              h("p", { class: "lead", text: "Apply to OLYMPUS PRIME, explore the Forever guides and find a raid." }),
              signInButton(true),
              h("p", { class: "muted small", text: "Sign in with your Asmongold Discord membership. Olympus checks relevant Discord roles for guild and organizer tools." })))),
        flash, warningBox(),
      ]);
      return;
    }
    const a = S.application;
    const raids = h("div", { class:"homeDates370", role:"status", text:"Checking upcoming raids…" });
    const guild = communitySection("news").visible() && h("div", { class:"homeGuildNews372" }, h("p", { role:"status", text:"Checking guild announcements…" }));
    const news = h("div", { class:"homeHeadlines370", role:"status", text:"Checking the latest game updates…" });
    const actor = S.user, live = () => main.isConnected && S.user === actor && S.signedIn && !S.denied;
    add(main, [
      h("section", { class: "welcome mt" }, ownAvatar(actor), h("h1", { text: `Welcome, ${discordIdentity(actor)}` })),
      flash,
      raidInvites395(),
      raidReminder392(),
      h("div", { class: "grid two mt homePriorities372" },
        h("section",{class:"card homeApplication370"},
          h("div", {class:"card-head"}, icon("icon-apply"), h("h2", {text:"Application"})),
          h("div", {class:"homeStatus372"}, h("span",{class:"status "+(a?.status || "pending"),text:a ? statusText(a.status) : "Not started"}),
            a?.updatedAt && h("span",{class:"muted small", text:"Updated "+ago(a.updatedAt)})),
          S.reapply && noticeBox("warn","icon-warning",h("p",{text:"Your character was renamed. Apply again with the current name and verify it in Discord."})),
          a?.status==="accepted" && a.answers?.raidInterest && h("p",{text:"Guild application approved. Sign up for each raid separately and confirm any seat the leader offers."}),
          h("a",{class:"btn",href:"#/apply",text:a ? "View application" : "Apply to PRIME"})),
        contributionCard()),
      h("section",{class:"frame mt","data-addon-promotion":"olympus-guild"},
        h("div",{class:"plaque"},h("h2",{text:"Olympus in game"}),h("a",{class:"btn small",href:"#/addons",text:"Browse addons"})),
        h("p",null,h("a",{href:"https://www.curseforge.com/wow/addons/olympus-guild",target:"_blank",rel:"noopener noreferrer",text:"Get Olympus Guild"})," to explore the community in game.")),
      feat("events") && h("section", {class:"frame mt homePlanner370"},
        h("div",{class:"plaque"},h("h2",{text:"Raid planner"}),h("a",{class:"btn small",href:"#/community/raid-planner",text:"Open raid planner"})),
        h("p",{text:"Find a raid, check open roster places or plan your next run in Olympus Forever."}),
        can("armyRead") && weeklyInvite394(),
        raids),
      guild && h("section",{class:"frame mt"},
        h("div",{class:"plaque"},h("h2",{text:"Guild news"}),h("a",{class:"btn small",href:"#/news",text:"All guild news"})),
        guild),
      h("section",{class:"frame mt"},
        h("div",{class:"plaque"},h("h2",{text:"World of Warcraft news"}),h("a",{class:"btn small",href:"#/updates",text:"All game updates"})),
        news),
    ]);
    if (feat("events")) {
      const showDates = async () => {
        try {
          const data = await api("GET","/api/community/raid-schedule?limit=3",undefined,{live});
          if (!live()) return;
          const next = data.raids.filter(r=>Date.parse(r.startsAt)>nowMs()).sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt)).slice(0,3);
          if (!next.length) { raids.textContent = "No upcoming raids are scheduled."; return; }
          const format = new Intl.DateTimeFormat(undefined,{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
          raids.replaceChildren(...next.map(r=>h("a",{class:"homeRaid370",href:"#/community/raid-planner/"+encodeURIComponent(r.id)},
            h("time",{dateTime:r.startsAt,text:format.format(new Date(r.startsAt))+" · "+serverLabel394(sec(r.startsAt))}),
            h("strong",{text:r.title}),
            h("span",{text:Date.parse(r.signupClosesAt)<=nowMs() ? "Signups closed" : r.openInterest ? "Signups open · leader selects seats" : r.openPlaces==null ? "View signup" : r.openPlaces===0 ? "No open places" : plural(r.openPlaces,"open place")}))));
        } catch {
          if (live()) raids.replaceChildren(h("span",{text:"Raid times are unavailable right now. "}),h("button",{type:"button",class:"btn small",text:"Check again",onclick:showDates}));
        }
      };
      void showDates();
    }
    if (guild) void homeAnnouncements372(guild, () => live() && communitySection("news").visible());
    void homeNews370(news,live);
  };
  async function homeAnnouncements372(box, live) {
    // Only published announcements belong on Home. Private figures and staff controls stay on their own pages.
    try {
      const { notices } = await api("GET", "/api/news?view=announcements", undefined, { live });
      if (!live()) return;
      const at = nowSec();
      const latest = notices.filter(n => Number.isSafeInteger(n.until) && n.until > at && Number.isSafeInteger(n.postedAt) && n.postedAt <= at)
        .sort((a, b) => b.postedAt - a.postedAt).slice(0, 3);
      if (!latest.length) { box.textContent = "No current guild announcements."; return; }
      box.replaceChildren(...latest.map(n => h("details", null,
        h("summary", null, n.title, h("span", { class:"muted small", text:fmtDateTime(n.postedAt) })),
        noticeText(n.body))));
    } catch {
      if (live()) box.replaceChildren(h("span", { text:"Guild news is unavailable right now. " }),
        h("button", { class:"btn small", type:"button", text:"Check again", onclick:() => {
          if (!live()) return;
          box.textContent = "Checking guild announcements…";
          void homeAnnouncements372(box, live);
        } }));
    }
  }
  async function homeNews370(box,live) {
    const articles = new Map();
    const insert = (item,publisher,stale=false) => {
      const key = item.title.replace(/\s*[—-]\s*World of Warcraft\s*—\s*Blizzard News$/i,"").toLowerCase().trim();
      if (!articles.has(key) || articles.get(key).publishedAt < item.publishedAt) articles.set(key,{...item,publisher,stale});
    };
    insert({title:"WoW: Forever Hotfixes - December 14, 2026",url:"https://news.blizzard.com/en-us/article/24315281",publishedAt:Date.UTC(2026,11,14)/1000},"Blizzard");
    try {
      const data=await api("GET","/api/resource-updates",undefined,{live});
      for(const src of data.sources) for(const item of src.items) {
        if(!Number.isSafeInteger(item.publishedAt)||item.publishedAt>nowSec()||!/^https:\/\/(?:www\.wowhead\.com|us\.forums\.blizzard\.com|news\.blizzard\.com)\//.test(item.url)) continue;
        insert(item,src.publisher,src.status!=="fresh");
      }
    } catch { /* The dated Blizzard link remains available when a publisher is offline. */ }
    if(!live())return;
    box.replaceChildren(...[...articles.values()].sort((a,b)=>b.publishedAt-a.publishedAt).slice(0,4).map(x=>
      h("article",null,h("span",{class:"muted small",text:new Date(x.publishedAt*1000).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"})+" · "+x.publisher+(x.stale?" · Last saved":"")}),
        h("a",{href:x.url,target:"_blank",rel:"noopener noreferrer",text:x.title}))));
  }
  /** CL2-105 (12 Nov 2026): an announced note that the address was not understood and what is shown instead. */
  const addressNotice = text => h("div", { class: "address-notice", role: "status" }, noticeBox("info", "icon-warning", h("p", { text })));
  /** CL2-271 (12 Nov 2026): the framed refusal for admin addresses opened by an account that is not a site administrator. */
  function adminOnlyView(main) {
    add(main, h("section", { class: "frame" }, h("div", { class: "plaque" }, h("h1", { text: "Site administrators only" })),
      h("p", { text: "This part of the site is for the site's administrators. Your account is signed in but is not a site administrator, so nothing here is shown and nothing can be changed." }),
      S.user?.canVote && h("p", null, h("a", { class: "btn", href: "#/vote", text: "Review applications" })),
      h("p", null, h("a", { class: "btn", href: "#/", text: "Back to Home" }))));
  }
  function deniedView(main) {
    add(main, frame("Registration denied", null,
      h("p", { text: S.deniedText || "Your registration with Olympus has been permanently denied." }),
      h("p", { class: "muted", text: "If you want what this site holds about you removed, ask an Olympus officer, or contact the privacy inbox for manually reviewed help." }),
      h("p", null, h("a", { href: "/privacy/account", text: "Account data controls" }), ": download your curated copy or contact the privacy inbox.")));
  }

  // ---------- reserved names (on Home) ----------
  const NAME_PART = /^\p{L}{2,12}$/u;
  function nameProblem(s) {
    const t = s.trim().replace(/\s+/g, " ");
    if (!t) return "";
    const parts = t.split(" ");
    if (parts.length !== 2) return "Two parts, a first and a last name, like Fern Melder.";
    if (!parts.every((p) => NAME_PART.test(p))) return "This guild form accepts 2 to 12 letters per part, with no digits or symbols; check the game's current naming rules separately.";
    return "";
  }
  function namesPanel() {
    const meta = M();
    const s = S.settings || {};
    const closed = namesEntryClosed();
    const open = s.namesOpen && nowSec() >= s.namesOpenAt && !closed;
    const saved = S.reserved || [];
    // Evergreen Stage 2, 4 Nov 2026: during the .227 launch verification officers invite in game and the Worker holds the
    // website queue (site-queue.ts), so a queued name is not described as waiting in it. An older boot without the
    // setting keeps the website-queue wording.
    const inGame = s.reservedQueueOnSite === false;
    const SHOWN = { saved: ["Saved", ""], queued: inGame ? ["Officers invite in game", "green"] : ["In the invite queue", "green"], in_guild: ["In the guild", "blue"], ended: ["Invite ended", "muted"] };
    const badgeOf = (r) => h("span", { class: "badge " + (SHOWN[r.status] || SHOWN.saved)[1], text: (SHOWN[r.status] || SHOWN.saved)[0] });
    // Blizzard's reservation closed on 3 November, so it is told in the past tense, and the panel says once, here, that
    // the list reserves nothing.
    const intro = h("div", { class: "parchment" },
      h("h3", { text: "What happens to them" }),
      h("p", { text: closed
        ? "Blizzard's early name reservation ran from 27 October to 3 November 2026. Name entry on this site closed when it ended. Names you recorded before then stay on your list so leadership can match them to you."
        : "Blizzard's early name reservation ran from 27 October to 3 November 2026. If you reserved names, list them here so leadership can match them to you." }),
      h("p", { text: inGame
        ? "Leadership keeps this list private and records who was promised a seat. Officers invite in game. The website queue is paused. Be online on that character."
        : "Leadership keeps this list private and decides who has been promised a seat. From the guild’s invite date, approved names go to the top of the invite queue, and an officer sends each invite by hand, so be online on that character." }),
      h("p", { text: "This list doesn't reserve names or link characters. To link your Discord account, whisper your verification code to an officer in game." }));
    const section = h("section", { class: "frame", id: "names" }, h("div", { class: "plaque" }, h("h2", { text: "Your reserved names" })));
    if (closed) {
      // CL2-175 (owner ruling of 13 Nov 2026): the recorded names stay visible, and a member can still remove their own;
      // a name in a live invite stays, as before, until an officer takes it off.
      const remove = (r) => {
        const button = targetSize1112(h("button", { type: "button", class: "btn small", text: "Remove", "aria-label": `Remove ${r.name} from your list` }));
        button.addEventListener("click", async () => {
          if (!await confirmBox(`Remove ${r.name}?`, "It comes off your reserved-name list. Entry has closed, so it cannot be added again.", "Remove", { danger: true })) return;
          button.disabled = true;
          try {
            const out = await api("PUT", "/api/reserved", { names: saved.filter((x) => x !== r).map((x) => x.name) });
            S.reserved = out.reserved;
            toast(`${r.name} removed from your list.`, "good");
            section.replaceWith(namesPanel());
            const count = document.getElementById("names-count");
            // Round 3 (12 Nov 2026, CL2-175 leftovers): an empty list reads "No names recorded.", not "0 names saved".
            if (count) count.textContent = S.reserved.length ? plural(S.reserved.length, "name") + " saved" : "None";
            if (count && !S.reserved.length && count.nextElementSibling) count.nextElementSibling.textContent = "No names recorded.";
          } catch (err) { toast(err.message, "bad"); button.disabled = false; }
        });
        return button;
      };
      add(section, [
        intro,
        h("div", { class: "rule" }),
        saved.length
          ? h("div", { class: "stack" }, saved.map((r) => h("div", { class: "person" }, h("div", { class: "nm" }, h("b", { text: r.name })), badgeOf(r), r.status === "queued" ? null : remove(r))))
          : h("p", { class: "muted", text: "You did not record any names." }),
      ]);
      return section;
    }
    if (!open) {
      add(section, [
        intro,
        h("div", { class: "rule" }),
        h("p", { class: "muted", text: s.namesOpen ? "Name entry on this site opens " + fmtDateTime(s.namesOpenAt) + "." : "Entering names is closed right now." }),
        saved.length ? h("div", { class: "stack" }, saved.map((r) => h("div", { class: "person" }, h("div", { class: "nm" }, h("b", { text: r.name })), badgeOf(r)))) : null,
      ]);
      return section;
    }
    const unsaved = h("span", { class: "dirty", hidden: true, text: "Unsaved changes" });
    const inputs = [];
    const rows = h("div", { class: "stack" });
    for (let i = 0; i < meta.limits.reserved; i++) {
      const r = saved[i];
      const input = h("input", { type: "text", maxlength: "30", placeholder: "First Last", value: r ? r.name : "", autocomplete: "off", spellcheck: "false", disabled: r && r.status === "queued", "aria-label": `Reserved name ${i + 1}` });
      const err = h("span", { class: "err", hidden: true });
      input.addEventListener("input", () => { setDirty("names", true, unsaved); const p = nameProblem(input.value); err.textContent = p; err.hidden = !p; });
      inputs.push(input);
      const hint = !r ? null
        : r.status === "queued" ? (inGame ? "Locked while officers handle invitations in game." : "Already in the invite queue, so it cannot be changed here.")
        : r.status === "ended" ? "The invite for this name ended without you joining (declined, or no answer after several tries). Ask an officer if you still want it, or remove it."
        : null;
      rows.appendChild(h("div", { class: "field" }, h("div", { class: "inline" }, input, h("span", { class: "badge-slot" }, r ? badgeOf(r) : null)), err, hint ? h("span", { class: "hint", text: hint }) : null));
    }
    const save = h("button", { class: "btn", type: "button", text: "Save names" });
    save.addEventListener("click", async () => {
      const values = inputs.map((x) => x.value);
      const bad = values.map(nameProblem).find(Boolean);
      if (bad) return toast(bad, "bad");
      save.disabled = true;
      try {
        const out = await api("PUT", "/api/reserved", { names: values });
        S.reserved = out.reserved;
        setDirty("names", false, unsaved);
        toast("Reserved names saved.", "good");
        // Only this section is drawn again (with the saved names and their badges): the friends list beside it may
        // have unsaved changes of its own.
        section.replaceWith(namesPanel());
        const count = document.getElementById("names-count");
        if (count) count.textContent = `${S.reserved.length} of ${meta.limits.reserved}`;
      } catch (err) { toast(err.message, "bad"); } finally { save.disabled = false; }
    });
    add(section, [
      intro,
      h("div", { class: "rule" }),
      rows,
      h("div", { class: "btn-row" }, save, h("span", { class: "muted small", text: `Up to ${meta.limits.reserved}, each a first and last name of 2–12 letters. Leave a box empty to remove a name.` }), unsaved),
    ]);
    return section;
  }

  // ---------- friends (on Home) ----------
  function friendsPanel() {
    const meta = M();
    const list = (S.friends || []).map((f) => Object.assign({}, f, { note: f.note || "" }));
    const unsaved = h("span", { class: "dirty", hidden: true, text: "Unsaved changes" });
    const stack = h("div", { class: "stack" });
    const count = h("span", { class: "muted small" });
    const pk = picker({
      label: "Add a friend",
      onPick: (p) => { if (list.length < meta.limits.friends && !list.some((f) => f.kind === p.kind && f.key === p.key)) list.push(Object.assign({ note: "" }, p)); draw(); setDirty("friends", true, unsaved); },
      exclude: (it) => list.some((f) => f.kind === it.kind && f.key === it.key),
    });
    function draw() {
      clear(stack);
      if (!list.length) stack.appendChild(h("p", { class: "muted", text: "Nobody on your list yet." }));
      list.forEach((f, i) => {
        const note = h("input", { type: "text", maxlength: String(meta.limits.friendNote), placeholder: "Note: how you know them, their character…", value: f.note, "aria-label": `Note about ${f.label}` });
        note.addEventListener("input", () => { f.note = note.value; setDirty("friends", true, unsaved); });
        stack.appendChild(personRow(f, { note, onRemove: () => { list.splice(i, 1); draw(); setDirty("friends", true, unsaved); } }));
      });
      pk.hidden = list.length >= meta.limits.friends;
      count.textContent = `${list.length} of ${meta.limits.friends}`;
    }
    const save = h("button", { class: "btn", type: "button", text: "Save friends" });
    save.addEventListener("click", async () => {
      save.disabled = true;
      try {
        const out = await api("PUT", "/api/friends", { friends: list.map((f) => ({ kind: f.kind, key: f.key, label: f.label, note: f.note })) });
        S.friends = out.friends;
        setDirty("friends", false, unsaved);
        toast("Friends saved.", "good");
      } catch (err) { toast(err.message, "bad"); } finally { save.disabled = false; }
    });
    draw();
    return h("section", { class: "frame", id: "friends" },
      h("div", { class: "plaque" }, h("h2", { text: "Friends joining with you" })),
      h("p", { text: "The people you want to play alongside: pick them from Asmongold's Discord, or type their name if they are not on Discord. The leadership sees who asked to be placed together; it is a request, not a promised invite." }),
      h("p", { class: "muted small", text: "Your friends still register themselves: whoever wants a place signs in here too, or links their character in game." }),
      stack, h("div", { class: "field mt-s" }, pk),
      h("div", { class: "btn-row" }, save, count, unsaved));
  }

  // ---------------------------------------------------------------- apply
  function fieldBox(key, labelText, control, { hint, required, counter, hintBelow = false } = {}) {
    const err = h("span", { class: "err", hidden: true, id: `err-${key}` });
    const hintEl = hint ? h("span", { class: "hint" + (hintBelow ? " below" : ""), id: `hint-${key}`, text: hint }) : null;
    const box = h("div", { class: "field", "data-field": key },
      h("label", { class: "lab", for: `f-${key}` }, labelText, required ? h("span", { class: "req", "aria-hidden": "true", text: "*" }) : null),
      hintBelow ? null : hintEl,
      control, hintBelow ? hintEl : null, counter || null, err);
    if (!control.id) control.id = `f-${key}`;
    box.querySelector("label").setAttribute("for", control.id);
    control.setAttribute("aria-describedby", [hintEl && hintEl.id, `err-${key}`].filter(Boolean).join(" "));
    control.setAttribute("aria-invalid", "false");
    // .210: the visible asterisk is hidden from assistive technology, so state the requirement there too (no native popup).
    if (required) control.setAttribute("aria-required", "true");
    return box;
  }
  function withCounter(el, max) {
    const c = h("div", { class: "counter", text: `0 / ${max}` });
    const upd = () => { c.textContent = `${[...el.value].length} / ${max}`; };
    el.addEventListener("input", upd);
    setTimeout(upd, 0);
    return c;
  }
  function selectOf(list, value, { placeholder = "Choose…", extra = [] } = {}) {
    // .109: `placeholder: null` for a select that must always hold a value (no empty choice to submit)
    return h("select", null, placeholder === null ? null : h("option", { value: "", text: placeholder }), [...list, ...extra].map((o) => h("option", { value: o.key, text: o.label, selected: o.key === value })));
  }
  const gatheringProfessionKeys = new Set(["herbalism", "mining", "skinning"]);
  const secondaryProfessionKeys = new Set(["cooking", "first_aid", "fishing"]);
  function professionDisplayGroups(list) {
    const groups = [
      { key: "crafting", label: "Primary Crafting", items: [] },
      { key: "gathering", label: "Gathering", items: [] },
      { key: "secondary", label: "Secondary", items: [] },
    ];
    for (const p of [...list].sort(byDisplayLabel)) {
      const group = p.kind === "secondary" || secondaryProfessionKeys.has(p.key) ? 2 : gatheringProfessionKeys.has(p.key) ? 1 : 0;
      groups[group].items.push(p);
    }
    return groups.filter(group => group.items.length);
  }
  function professionSelect(list, value, placeholder, props = null) {
    return h("select", props, h("option", { value: "", text: placeholder }),
      professionDisplayGroups(list).map(({ label, items }) => h("optgroup", { label },
        items.map(p => h("option", { value: p.key, text: p.label, selected: p.key === value })))));
  }
  function showFieldError(form, field, message) {
    const ownError = box => [...box.children].find(child => child.classList.contains("err"));
    for (const f of form.querySelectorAll(".invalid")) { f.classList.remove("invalid"); const control = f.querySelector("input, select, textarea, button"); if (control) control.setAttribute("aria-invalid", "false"); const e = ownError(f); if (e) { e.hidden = true; e.textContent = ""; } }
    if (!message) return;
    const box = field && form.querySelector(`[data-field="${CSS.escape(field)}"]`);
    if (box) {
      box.classList.add("invalid");
      const e = ownError(box);
      if (e) { e.textContent = message; e.hidden = false; }
      box.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
      const c = box.querySelector("input, select, textarea, button");
      if (c) { c.setAttribute("aria-invalid", "true"); c.focus({ preventScroll: true }); }
    }
    toast(message, "bad");
  }
  /** Every role an application can name as a backup: the positions (Class Lead per class), plain Member left out. */
  function backupSelect(value) {
    const meta = M();
    // An appointed role cannot be a backup: its option is greyed, and a stored one comes off (the form says why).
    const opt = (key, label) => { const who = appointedTo(key); return h("option", { value: key, text: who ? `${label} (appointed)` : label, selected: key === value && !who, disabled: !!who }); };
    return h("select", null,
      h("option", { value: "", text: "No backup" }),
      h("optgroup", { label: "Membership" }, meta.positions.filter((p) => p.group === "membership" && p.key !== "member" && !reservedKey201(p.key)).map((p) => opt(p.key, p.label))));
  }

  function applicationWriteOptions(proof, live) {
    if (typeof proof !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(proof)) {
      throw new ApiError(409, { message: "Open the application again to confirm your current sign-in." });
    }
    return { live, headers: { "X-Olympus-Application-Editor": proof } };
  }

  // Readonly applications retain an independent, remove-only privacy action.
  function applicationBoardPrivacy210(application) {
    if (!application) return null;
    const answers = application.answers || {};
    const fields = [
      ["boardPortrait", "boardPortraitOptIn", "Remove my Discord profile picture from the voting board"],
      ["boardTalentBuilds", "boardTalentBuildsOptIn", "Remove my declared characters and talent builds from the voting board"],
      ["boardApplicationIntent", "boardApplicationIntentOptIn", "Remove my application track and chosen office from the voting board"],
    ].filter(([, key]) => answers[key] === true);
    if (!fields.length) return null;
    const owner = S.user, editorProof = S.applicationEditorProof;
    let busy = false;
    const controls = fields.map(([flag, key, label]) => ({ flag, key, label, input: h("input", { type: "checkbox" }) }));
    const save = h("button", { class: "btn small", type: "button", text: "Apply privacy changes", disabled: true });
    const status = h("p", { class: "small", role: "status", "aria-live": "polite" });
    const panel = h("section", { class: "board-privacy210", "aria-label": "Voting-board privacy" },
      h("h3", { text: "Voting-board privacy" }),
      h("p", { text: "You can stop sharing optional board details without changing or withdrawing your application. Select the details to remove; this action cannot turn sharing on." }),
      controls.map(({ input, label }) => h("label", { class: "check" }, input, h("span", { text: label }))),
      h("div", { class: "btn-row" }, save), status);
    const sync = () => {
      controls.forEach(({ input }) => { input.disabled = busy; });
      // aria-disabled has the shared disabled styling while preserving keyboard focus during the request.
      save.disabled = !busy && !controls.some(({ input }) => input.checked);
      save.setAttribute("aria-disabled", String(busy || save.disabled));
      save.textContent = busy ? "Saving privacy changes…" : "Apply privacy changes";
    };
    controls.forEach(({ input }) => input.addEventListener("change", sync));
    save.addEventListener("click", async () => {
      if (busy) return;
      const selected = controls.filter(({ input }) => input.checked);
      if (!selected.length) return;
      if (dirtyKeys.size && !(await confirmBox("Apply privacy changes and reload?", "Your unsaved application draft will be discarded. The saved application stays on record with the selected sharing removed.", "Apply privacy changes"))) return;
      if (S.user !== owner || !panel.isConnected) return;
      const body = { consentOnly: true };
      selected.forEach(({ flag }) => { body[flag] = false; });
      busy = true; sync(); status.textContent = "Saving privacy changes…";
      try {
        const out = await api("PUT", "/api/application", body, applicationWriteOptions(editorProof, () => S.user === owner && panel.isConnected));
        if (!out?.application || selected.some(({ key }) => out.application.answers?.[key] !== false)) throw Error("privacy_unconfirmed");
        if (S.user !== owner) return;
        if (S.application === application) S.application = out.application;
        if (panel.isConnected) { toast("Voting-board privacy changes saved.", "good"); render(); }
      } catch {
        if (panel.isConnected && S.user === owner) status.textContent = "Privacy changes could not be confirmed. Reload your application and check its sharing settings before trying again.";
      } finally { busy = false; sync(); }
    });
    sync();
    return panel;
  }

  function launchApplicationCopy218(applicationEditable) {
    // Evergreen Stage 2, 4 Nov 2026: the reservation window has closed, so nobody is asked to claim names, and the one
    // statement that the names list reserves nothing lives on the list itself.
    const instruction = applicationEditable ? "Record your Main and declared Alts in this application. " : "Record your Main and declared Alts on your guild application when applications are open. ";
    return h("p", {class:"launch-application-copy218"}, instruction,
      !applicationEditable ? h("a", {href:"#/apply",text:"View your guild application"}) : null, !applicationEditable ? " · " : null, h("a", {href:"#/names",text:"View your reserved-name list"}), ".");
  }
  /** Blizzard's next Forever milestone only, independent of the editable guild admission schedule (FOREVER_SCHEDULE):
   * the launch countdown, then the first raids, then nothing once 9 December has ended in PST. */
  function launchNotice218({applicationEditable = false} = {}) {
    const t = nowSec();
    if (t >= FOREVER_SCHEDULE.raidDayEndAt) return null;
    const live = t >= FOREVER_SCHEDULE.launchAt;
    return h("aside", {class:"launch-notice218", "aria-label":live ? "Forever raid schedule" : "Forever global launch"},
      h("p", {class:"launch-notice-title218"}, h("strong", {text:live ? "9 December · first Forever raids" : "November 4 · Forever global launch"})),
      live ? h("p", {text:`Barrow Deeps, Hyjal Summit and Onyxia’s Lair open on ${FOREVER_SCHEDULE.firstRaids}. Check Blizzard for the opening time.`}) : countdown(FOREVER_SCHEDULE.launchAt, {onDone:refreshWhenClean}),
      live ? h("p", null,h("a", {href:"https://news.blizzard.com/en-us/article/24315820/world-of-warcraft-forever-now-live",target:"_blank",rel:"noopener noreferrer",text:"Blizzard’s launch and raid update"})) : h("p", {text:"4 November 2026 · 23:00 UTC · 3:00 PM PST."}),
      launchApplicationCopy218(applicationEditable));
  }
  const raidAlertCopy370 = "Mention me in #olympus-notices when new guild raid signups are published. I can turn this off here at any time.";
  function raidApplicationSteps374() {
    return h("p", null, "Application approval covers eligibility only. Choose a date in the ",
      h("a", {href:"#/community/raid-planner", text:"raid planner"}), " and sign up. If the raid leader offers you a seat, open that date and choose Confirm my seat before the deadline.");
  }
  function applicationAlerts370(application, proof, live) {
    const control = h("input",{type:"checkbox",checked:application.answers?.raidPings === true});
    const save = h("button",{type:"button",class:"btn small",text:"Save raid alerts"});
    const feedback = h("p",{role:"status",class:"small"});
    const panel = h("section",{class:"card"},h("h3",{text:"Raid alerts"}),
      h("label",{class:"check field"},control,h("span",{text:raidAlertCopy370})),save,feedback);
    const active = () => live() && panel.isConnected && application === S.application;
    save.addEventListener("click",async () => {
      if (!active() || save.disabled) return;
      control.disabled = save.disabled = true;
      feedback.textContent = "Saving…";
      try {
        const out = await api("PUT","/api/application",{raidAlertsOnly:true,raidPings:control.checked,editToken:application.editToken},applicationWriteOptions(proof,active));
        if (!active()) return;
        if (out?.application?.answers?.raidPings !== control.checked || out.application.status !== "accepted") throw Error();
        S.application = out.application;
        render();
        toast(control.checked ? "New raid alerts are on." : "New raid alerts are off.","good");
      } catch {
        if (active()) feedback.textContent = "We couldn’t confirm this change. Reopen your application to check the saved setting.";
      }
    });
    return panel;
  }

  ROUTES.apply = function apply(main) {
    const meta = M();
    const a = S.application;
    const editorOwner = S.user, editorProof = S.applicationEditorProof, editorHash = location.hash;
    const liveApplication = () => main.isConnected && !endingSiteSession && S.signedIn && !S.denied &&
      S.user === editorOwner && S.applicationEditorProof === editorProof && location.hash === editorHash;
    let editToken = a?.editToken ?? null;
    const s = S.settings || {};
    const locked = a && (a.status === "accepted" || a.status === "declined");
    const editingOpen219 = !!a && ["submitted","reviewing"].includes(a.status);
    const status = a ? h("span", { class: "aside" }, "Status: ", h("span", { class: "status " + a.status, text: statusText(a.status) }), ` · updated ${ago(a.updatedAt)}`) : null;
    add(main, seatsNotice(main)); // Above every branch, including a closed or decided application; refreshes only dated seat information.
    S.applicationIntent199 = null;
    S.pick = "";
    if (locked) {
      add(main, frame("Your application", status,
        h("p", { text: a.status === "accepted" ? nextSteps358(a) : "Your application was not accepted this time. It can no longer be changed." }),
        a.status === "accepted" && (a.answers?.raidInterest || /^raid/.test(a.position)) && raidApplicationSteps374(),
        applicationSummary(a), applicationBoardPrivacy210(a), a.status === "accepted" ? applicationAlerts370(a, editorProof, liveApplication) : null));
      return;
    }
    if (!s.applicationsOpen && !a) {
      add(main, frame("Your application", status, h("p", { text: "Applications are closed right now." })));
      return;
    }
    const ans = (a && a.answers) || {};
    // An older choice is never silently rewritten as ordinary membership.
    const legacy = !!a && (a.position !== "member" || a.backups?.length || a.classLead || ans.targetOffice ||
      (ans.applicationTrack && ans.applicationTrack !== "member"));
    const replaceLegacy = h("input", { type: "checkbox" });
    const form = h("form", { novalidate: true });
    const liveEditor = () => form.isConnected && liveApplication();
    const unsaved = h("span", { class: "dirty", hidden: true, text: "Unsaved changes" });
    const touch = () => setDirty("apply", true, unsaved);
    form.addEventListener("input", touch);
    form.addEventListener("change", touch);

    const displayClasses = [...meta.classes].sort(byDisplayLabel);
    const first = h("input", { type:"text", autocomplete:"off", spellcheck:"false", required:true, value:a?.character?.split(" ")[0] || "", placeholder:"Fern" });
    const last = h("input", { type:"text", autocomplete:"off", spellcheck:"false", required:true, value:a?.character?.split(" ")[1] || "", placeholder:"Melder" });
    const fullName = () => [first,last].map(el=>el.value.trim().normalize("NFC")).join(" ").trim();
    const characterLevel = h("input", { type:"number", required:true, min:"1", max:"60", step:"1", value:ans.characterLevel == null ? "" : String(ans.characterLevel) });
    const guildOnly = h("input", {type:"radio", name:"membership", required:true, checked:ans.raidInterest === false});
    const raids = h("input", {type:"radio", name:"membership", required:true, checked:ans.raidInterest === true && ans.raidLeading !== true});
    const leading = h("input", {type:"radio", name:"membership", required:true, checked:ans.raidInterest === true && ans.raidLeading === true});
    const raidPings = h("input", {type:"checkbox", checked:editingOpen219 && ans.raidInterest === true && ans.raidPings === true});
    const choice = (radio,iconKey,title,detail) => h("label", {class:"option"}, icon(iconKey), radio, h("b",{text:title}),h("span",{text:detail}));
    const guildCard = choice(guildOnly, "pos-member", "Guild membership only", "Join for the community, leveling, dungeons or professions.");
    const raidCard = choice(raids, "pos-raider", "Guild membership and raiding", "Join raids as a player. Sign up for each date in the raid planner.");
    const leadCard = choice(leading, "pos-raid_leader", "Guild membership and raid leading", "Help organize a team, plan raid times and lead the group through encounters.");
    const pingBox = h("div",null,raidApplicationSteps374(),h("label",{class:"check field"},raidPings,h("span",{text:raidAlertCopy370})));
    function syncInterest() {
      guildCard.classList.toggle("on",guildOnly.checked);
      raidCard.classList.toggle("on",raids.checked);
      leadCard.classList.toggle("on",leading.checked);
      pingBox.hidden = raidPings.disabled = !raids.checked && !leading.checked;
      if (raidPings.disabled) raidPings.checked = false;
    }
    for (const box of [guildOnly, raids, leading]) box.addEventListener("change",syncInterest);
    syncInterest();
    const cls = selectOf(displayClasses, a ? a.class : "", { extra: [{ key: "undecided", label: "Undecided" }] });
    const role = selectOf(meta.roles, a ? a.role : "");
    const specialization = selectOf(meta.applicationSpecs219?.[cls.value] || [], ans.specialization || "", {placeholder:"Undecided / flexible"});
    cls.addEventListener("change", () => {clear(specialization); add(specialization,[h("option",{value:"",text:"Undecided / flexible"}),...(meta.applicationSpecs219?.[cls.value] || []).map(spec => h("option",{value:spec.key,text:spec.label}))]);touch();});
    // .197: declared application characters and their optional 30/60 builds, separate from verified roster identity.
    const talentRows = [], talentList = h("div", {class:"stack"}), talentAdd = h("button", {type:"button",class:"btn small",text:"Add declared alt build"});
    let talentRowSequence = 0;
    const addTalentRow = (stored = {}, primary = false) => {
      if (talentRows.length >= 3) return;
      const id = ++talentRowSequence;
      const name = h("input", {type:"text",maxlength:"40",value:primary ? fullName() : stored.character || "",readonly:primary});
      const classPick = selectOf(displayClasses, primary ? cls.value : stored.class || "", {placeholder:"Choose class…"}); classPick.disabled = primary;
      const at30 = h("textarea", {rows:"2",maxlength:"768",value:stored.build30 || "",spellcheck:"false",autocomplete:"off"});
      const at60 = h("textarea", {rows:"2",maxlength:"768",value:stored.build60 || "",spellcheck:"false",autocomplete:"off"});
      const row = {id,name,classPick,at30,at60,primary};
      const remove = h("button", {type:"button",class:"btn small",text:primary ? "Clear main builds" : "Remove declared alt"});
      row.node = h("fieldset", {class:"card talent-application-character"}, h("legend", {text:primary ? "Main application character" : "Declared alt (self-reported)"}),
        fieldBox("talent-name-"+id,"Character name",name),fieldBox("talent-class-"+id,"Class",classPick),
        fieldBox("talent-30-"+id,"Level 30 build code (optional)",at30),fieldBox("talent-60-"+id,"Level 60 build code (optional)",at60),remove);
      remove.addEventListener("click", () => { if(primary){at30.value=at60.value="";}else{talentRows.splice(talentRows.indexOf(row),1);row.node.remove();talentAdd.disabled=false;} touch(); });
      for(const control of [name,classPick,at30,at60]) control.addEventListener("input",touch);
      talentRows.push(row);talentList.appendChild(row.node);talentAdd.disabled=talentRows.length>=3;
    };
    const savedTalentCharacters = ans.talentBuilds && ans.talentBuilds.version === 1 && Array.isArray(ans.talentBuilds.characters) ? ans.talentBuilds.characters.slice(0,3) : [];
    addTalentRow(savedTalentCharacters[0],true);for(const saved of savedTalentCharacters.slice(1)) addTalentRow(saved);
    talentAdd.addEventListener("click", () => {addTalentRow();touch();});
    const syncPrimaryBuild = () => {talentRows[0].name.value=fullName();talentRows[0].classPick.value=cls.value;};
    for (const input of [first,last]) input.addEventListener("input",syncPrimaryBuild);
    const parkedBuildNotice = h("p", {class:"notice", role:"status", hidden:true});
    const talentBuildBox = h("section", {class:"field", "data-field":"talentBuilds"},h("h2",{text:"Character talent builds (optional)"}),
      h("p",{class:"muted small",text:"Attach level 30 and level 60 builds from the current talent calculator for your main and up to two declared alts. These names are self-reported application details, not roster verification. Your attachments are private to leadership."}),
      h("a",{href:"#/talents",target:"_blank",rel:"noopener",text:"Open the talent calculator"}),parkedBuildNotice,talentList,talentAdd,
      h("span",{class:"err",hidden:true}));
    setTimeout(() => applyTalentAttachment218({ talentRows, cls, box: talentBuildBox, touch }), 0); // .218: a guide's pending "Attach to my application"

    // A retained schedule with no usable time zone was recorded in UTC. Don't relabel it with the editor's zone.
    let zone = zoneOk(a?.availTz) ? a.availTz : (a?.avail || !zoneOk(myZone) ? "UTC" : myZone);
    const region = selectOf(meta.regions, a ? a.region : regionFromZone(zone));
    // The professions they plan to take on their main (.45, optional): the game's icons as toggles, two primary at most.
    const professions = meta.professions || [];
    const primaryMax = meta.limits.primaryProfessions || 2;
    const profs = new Set((Array.isArray(ans.professions) ? ans.professions : []).filter((k) => byKey(professions, k)));
    const profButtons = [];
    const primaryWord = ({ 1: "one", 2: "two", 3: "three" })[primaryMax] || String(primaryMax);
    const profCount = h("span", { class: "muted small", id: "prof-count", "aria-live": "polite" });
    const primariesChosen = () => professions.filter((p) => p.kind === "primary" && profs.has(p.key)).length;
    // A primary profession past the limit stays in the tab order (aria-disabled, not disabled) and says why when pressed.
    const drawProfs = () => {
      const full = primariesChosen() >= primaryMax;
      for (const [p, b] of profButtons) {
        const on = profs.has(p.key);
        b.setAttribute("aria-pressed", on ? "true" : "false");
        b.setAttribute("aria-disabled", !on && p.kind === "primary" && full ? "true" : "false");
      }
      const text = `${primariesChosen()} of ${primaryMax} chosen`;
      if (profCount.textContent !== text) profCount.textContent = text; // aria-live: said again only when it changes
    };
    let blockedAt = 0;
    const profButton = (p) => {
      const b = h("button", { class: "prof", type: "button", "aria-pressed": "false", "aria-describedby": p.kind === "primary" ? "prof-count" : null },
        h("img", { src: art(p.icon), alt: "", width: "28", height: "28" }), h("span", { text: p.label }),
        h("img", { class: "tick on-mark", src: art("ready"), alt: "", width: "16", height: "16" }));
      b.addEventListener("click", () => {
        if (profs.has(p.key)) profs.delete(p.key);
        else if (p.kind === "primary" && primariesChosen() >= primaryMax) {
          if (Date.now() - blockedAt > 4000) toast(`A character learns at most ${primaryWord} primary professions: take one off first.`, "bad");
          blockedAt = Date.now();
          return;
        }
        else profs.add(p.key);
        drawProfs();
        touch();
      });
      profButtons.push([p, b]);
      return b;
    };
    const profField = professions.length
      ? h("fieldset", { class: "field", "data-field": "professions" },
          h("legend", { class: "lab", text: "Professions you plan to take (optional)" }),
          h("span", { class: "hint", text: `On your main character: up to ${primaryWord} primary professions across crafting and gathering, plus any of Cooking, First Aid and Fishing. The Profession Coordinator plans the guild's crafting with this; only the guild's leadership sees it.` }),
          professionDisplayGroups(professions).map(({ key, label, items }) => [
            h("div", { class: "prof-group" }, h("span", { class: "prof-kind", id: "prof-" + key, text: label }), key === "crafting" ? profCount : null),
            h("div", { class: "profs", role: "group", "aria-labelledby": "prof-" + key }, items.map(profButton)),
          ]),
          h("span", { class: "err", hidden: true }))
      : null;
    drawProfs();

    // 4. when you can play
    const blocks = blocksFromBits(bitsFromHex(a && a.avail), zone);
    const span = 24 / blocks[0].length;
    const fitBox = h("div");
    const showFit = () => clear(fitBox).appendChild(fitView(fitOf(bitsFromBlocks(blocks, zone))));
    const onGrid = () => { showFit(); touch(); };
    const gridBox = h("div");
    const drawGrid = () => { clear(gridBox).appendChild(availGrid(blocks, { onChange: onGrid })); showFit(); };
    let zones = [];
    try { zones = Intl.supportedValuesOf("timeZone"); } catch {
      zones = ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Phoenix",
        "America/Toronto", "America/Sao_Paulo", "Europe/London", "Europe/Paris", "Europe/Berlin", "Asia/Kolkata",
        "Asia/Tokyo", "Australia/Sydney", "Pacific/Auckland"].filter(zoneOk);
    }
    zones = [...new Set([zone, ...(zoneOk(myZone) ? [myZone] : []), "UTC", ...zones])];
    const zoneSel = h("select", { required:true }, zones.map((z) => h("option", { value: z, text: z.replace(/_/g, " "), selected: z === zone })));
    const gridZone = () => `Your schedule follows ${zone.replace(/_/g, " ")}. If you change time zone, the selected local hours stay the same.`;
    const zoneText = h("span", { class: "hint", text: gridZone() });
    zoneSel.addEventListener("change", () => {
      // The blocks stay where they are on the grid (the same local evenings), now meaning that zone's hours.
      zone = zoneSel.value;
      zoneText.textContent = gridZone();
      showFit();
      if (!region.value) region.value = regionFromZone(zone);
    });
    const quick = (text, fn) => h("button", { class: "btn small", type: "button", text, onclick: () => { fn(); drawGrid(); touch(); } });
    const setAll = (pred) => blocks.forEach((day, d) => day.forEach((_, b) => { if (pred(d, b * span)) day[b] = true; }));
    const availField = h("div", { class: "field", "data-field": "avail" },
      h("span", { class: "lab" }, "When can you usually play?", h("span", { class: "req", "aria-hidden": "true", text: "*" })),
      h("span", { class: "hint", text: `Tap or drag across the ${span === 1 ? "one-hour" : "three-hour"} blocks when you usually play. Choose at least three hours in total.` }),
      zoneText,
      gridBox,
      h("div", { class: "avail-tools" },
        quick("Every evening", () => setAll((d, hour) => hour >= 18)),
        quick("Weekend days", () => setAll((d, hour) => d >= 5 && hour >= 9)),
        quick("Clear", () => blocks.forEach(day => day.fill(false)))),
      h("div", { class: "avail-tools" }, h("span", { class: "muted small", text: "Estimated raid evenings per week" }), fitBox),
      h("span", { class: "hint", text: "NA raid evenings: about 7 pm to midnight Eastern (4 to 9 pm Pacific). EU raid evenings: about 7 pm to midnight Central European (6 to 11 pm UK)." }),
      h("span", { class: "err", hidden: true }));
    drawGrid();

    const q = Object.fromEntries(meta.questions.map((x) => [x.key, x]));
    const textFor = (key, opts = {}) => {
      const def = q[key];
      const el = def.long ? h("textarea", { maxlength: String(def.max), rows: "5" }) : h("input", { type: key === "logs" ? "url" : "text", maxlength: String(def.max), value: ans[key] || "", placeholder: key === "logs" ? "https://" : "" });
      if (def.long) el.value = ans[key] || "";
      return fieldBox(key, def.label, el, Object.assign({ hint: def.hint, required: def.required, counter: def.long ? withCounter(el, def.max) : null }, opts));
    };
    const legacyBuildField = textFor("talentBuild", { hintBelow: true });
    const legacyBuildInput = legacyBuildField.querySelector("input");
    const mainBuildInputs = [talentRows[0].at30, talentRows[0].at60, legacyBuildInput];
    const parkedBuilds = new Map(); // This mounted editor owns these values.
    let buildClass = cls.value;
    cls.addEventListener("change", () => {
      syncPrimaryBuild();
      if (buildClass === cls.value) return;
      const restored = parkedBuilds.get(cls.value);
      if ((buildClass && buildClass !== "undecided") || restored) {
        const old = mainBuildInputs.map(input => input.value);
        if (old.some(Boolean)) parkedBuilds.set(buildClass, old);
        mainBuildInputs.forEach((input, index) => { input.value = restored?.[index] || ""; });
        parkedBuilds.delete(cls.value);
      }
      buildClass = cls.value;
      const labels = [...parkedBuilds.keys()].map(key => byKey(displayClasses, key)?.label || (key === "undecided" ? "Undecided" : "Choose…"));
      parkedBuildNotice.hidden = !labels.length;
      parkedBuildNotice.textContent = labels.length ? `Builds for ${labels.join(", ")} are kept in this editor. Switch back to restore them before leaving.` : "";
    });
    const buildLinkPrefix = new URL(location.href).origin + "/#/talents/";
    const wrongBuildClass = (value, selectedClass) => {
      if (value.length > 512 || !byKey(displayClasses, selectedClass)) return false;
      const raw = value.trim();
      const link = raw.startsWith(buildLinkPrefix) ? /^([a-z]+)\/([^/]+)$/.exec(raw.slice(buildLinkPrefix.length)) : null;
      const code = link ? link[2] : raw;
      const match = code.length <= 256 && /^ot1\.[a-f0-9]{12}\.([a-z]+)\.(?:[1-5][0-9]|60)\.[0-5]+$/.exec(code);
      // Recognize the class spelling only. The Worker validates the actual build.
      return match && byKey(displayClasses, match[1]) && (!link || link[1] === match[1]) && match[1] !== selectedClass;
    };
    const voice = selectOf(meta.voice, ans.voice || "");
    const refs = (ans.references || []).slice();
    const refList = h("div", { class: "stack" });
    const drawRefs = () => {
      clear(refList);
      refs.forEach((p, i) => refList.appendChild(personRow(p, { onRemove: () => { refs.splice(i, 1); drawRefs(); touch(); } })));
      refPicker.hidden = refs.length >= meta.limits.references;
    };
    const refPicker = picker({
      label: "Add a reference",
      onPick: (p) => { if (!refs.some((r) => r.kind === p.kind && r.key === p.key)) refs.push(p); drawRefs(); touch(); },
      exclude: (it) => refs.some((r) => r.kind === it.kind && r.key === it.key),
    });
    const ack = h("input", { type: "checkbox", checked: false });
    const submit = h("button", { class: "btn big", type: "submit", text: a ? "Save changes" : "Submit application" });
    // The card is named by its heading only once the heading exists (a hidden card has none to point at).
    const recovery = h("section", { class: "card", hidden: true });
    function showApplicationConflict() {
      const message = h("p", { role: "status", text: "Your draft is still in this form. Check the saved application before trying to save again." });
      const review = h("button", { class: "btn small", type: "button", text: "Check the saved application", onclick: async () => {
        if (!liveEditor() || review.disabled) return;
        review.disabled = true;
        clear(current);
        message.textContent = "Checking your saved application…";
        try {
          const data = await api("GET", "/api/me", undefined, { live: liveEditor });
          if (!liveEditor()) return;
          if (data?.user?.id !== editorOwner?.id || data.denied || !editorProof || data.applicationEditorProof !== editorProof) {
            message.textContent = "The original account could not be confirmed. The draft is still here.";
            return;
          }
          const fresh = data.application;
          const editable = fresh && !legacy && fresh.position === "member" && !fresh.backups?.length && !fresh.answers?.targetOffice && (!fresh.answers?.applicationTrack || fresh.answers.applicationTrack === "member") && ["submitted", "reviewing"].includes(fresh.status) && /^[a-f0-9]{64}$/.test(fresh.editToken);
          message.textContent = editable
            ? "Compare the saved answers with your draft. Keeping the draft prepares a separate save. Review your sharing choices again before submitting."
            : "The saved application is no longer open for editing. Your draft is still here.";
          const saved = fresh ? h("details", { open: true },
            h("summary", { text: `Saved application · ${statusText(fresh.status)}` }),
            applicationSummary(fresh)) : null;
          const discard = h("button", { class: "btn small", type: "button", text: "Discard draft and open saved application", onclick: () => {
            if (!liveEditor()) return;
            S.application = fresh;
            S.applicationIntent199 = null;
            render();
          } });
          const keep = editable ? h("button", { class: "btn small", type: "button", text: "Keep my draft for the next save", onclick: () => {
            if (!liveEditor()) return;
            editToken = fresh.editToken;
            for (const check of [ack, replaceLegacy, raidPings]) check.checked = false;
            recovery.hidden = true;
            clear(recovery);
            submit.disabled = false;
            touch();
            ack.focus();
          } }) : null;
          add(current, [saved, h("div", { class: "btn-row" }, keep, discard)]);
        } catch (err) {
          if (liveEditor()) message.textContent = err.message + " Your draft is still here. Try checking again.";
        } finally {
          if (liveEditor()) review.disabled = false;
        }
      } });
      const current = h("div");
      clear(recovery);
      add(recovery, [h("h3", { id: "application-recovery-heading", text: "Your saved application changed" }), message, review, current]);
      recovery.setAttribute("aria-labelledby", "application-recovery-heading");
      recovery.hidden = false;
      touch();
      jumpToSection(recovery);
    }
    add(form, [
      h("nav", { class: "btn-row application-sections", "aria-label": "Application sections" }, [["application-choices", "Membership"], ["application-about", "Character"], ["application-availability", "When you play"], ["application-submit", "Review and submit"]].map(([id, text]) =>
        h("button", { class: "btn small", type: "button", text, onclick: () => jumpToSection(document.getElementById(id)) }))),
      legacy ? h("div", {class:"field", "data-field":"replaceLegacy"},
        h("details", null, h("summary",{text:"View your original application"}),applicationSummary(a)),
        h("label",{class:"check"},replaceLegacy,h("span",{text:"Replace my previous role choices and any board listing with a regular membership application when I save."})),h("span",{class:"err",hidden:true})) : null,
      h("fieldset",{class:"field",id:"application-choices","data-field":"raidInterest"},
        h("legend", { class:"lab", text:"How would you like to participate? *" }),
        h("div",{class:"options"},guildCard,raidCard,leadCard),pingBox,h("span",{class:"err",hidden:true})),
      h("div", { class: "section-title", id: "application-about" }, icon("icon-heal"), h("h2", { text: "Your character" })),
      h("p",{class:"hint",text:"Use the name shown in game. Each part must contain 2 to 12 letters. Accents are welcome."}),
      h("div", { class: "grid two" },
        fieldBox("firstName", "First name", first, {required:true}),
        fieldBox("lastName", "Last name", last, {required:true}),
        fieldBox("characterLevel", "Current level (1–60)", characterLevel, {required:true}),
        fieldBox("class", "Class", cls, { required: true }),
        fieldBox("specialization", "Specialization (self-reported, optional)", specialization),
        fieldBox("role", "Role", role, { required: true }),
        fieldBox("region", "Where you play from", region, { required: true }),
        fieldBox("availTz", "Time zone", zoneSel, { required: true, hintBelow: true,
          hint: "Choose a city that follows your clock. Reviewers see your hours in their own time zone." })),
      profField,
      h("div", { class: "rule" }),
      h("div", { class: "section-title", id: "application-availability" }, icon("icon-clock"), h("h2", { text: "When you play" })),
      availField,
      h("div", { class: "rule" }),
      h("div", { class: "section-title" }, icon("icon-names"), h("h2", { text: "In your own words" })),
      textFor("experience"),
      textFor("why"),
      h("div", { class: "rule" }),
      h("div", { class: "section-title" }, icon("icon-pvp"), h("h2", { text: "Extras" })),
      h("div", { class: "grid two" }, textFor("logs", { hintBelow: true }), fieldBox("voice", "Can you use voice chat in raids?", voice, { required: true })),
      legacyBuildField,
      talentBuildBox,
      h("div", { class: "field", "data-field": "references" },
        h("span", { class: "lab", text: "References (optional)" }),
        h("span", { class: "hint", text: `Up to ${meta.limits.references} people in the community who can vouch for you.` }),
        refList, h("div", { class: "mt-s" }, refPicker), h("span", { class: "err", hidden: true })),
      textFor("extra"),
      h("div", { class: "rule" }),
      h("div", { class: "field", "data-field": "ack" },
        noticeBox("warn", "icon-warning",
          h("p", null, h("strong", { text: "Read this before you submit. " }), "Joke, troll or abusive applications are permanently denied, and the denial covers everything this account does here: its votes, nominations and reserved names. It is not reconsidered. So is registering several accounts to vote more than once."),
          h("label", { class: "check" }, ack, h("span", { text: "I understand, and everything above is true." }))),
        h("span", { class: "err", hidden: true })),
      recovery,
      h("div", { class: "savebar apply-savebar", id: "application-submit" }, h("div", { class: "btn-row" }, submit, h("button", { class: "btn small", type: "button", text: "Back to membership", onclick: () => jumpToSection(document.getElementById("application-choices")) })), unsaved),
      a && (a.status === "submitted" || a.status === "reviewing")
        ? h("div", { class: "btn-row mt" }, h("button", { class: "btn small", type: "button", text: "Withdraw my application", onclick: withdraw }), h("span", { class: "muted small", text: a.boardAt ? "It comes off the voting board; you can apply again while applications are open." : "You can apply again while applications are open." }))
        : null,
    ]);
    drawRefs();
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!liveEditor() || submit.disabled) return;
      showFieldError(form, null, "");
      if (legacy && !replaceLegacy.checked) return showFieldError(form,"replaceLegacy","Confirm you want to replace your previous application choices.");
      if (!guildOnly.checked && !raids.checked && !leading.checked) return showFieldError(form,"raidInterest","Choose membership only, raiding or raid leading.");
      if (!zoneSel.value || zoneSel.value !== zone || !zoneOk(zone)) return showFieldError(form,"availTz","Select the time zone for your weekly schedule.");
      for (const [key, input] of [["firstName",first],["lastName",last]]) {
        if (!/^\p{L}{2,12}$/u.test(input.value.trim().normalize("NFC"))) return showFieldError(form,key,"Enter 2 to 12 letters in this part of the name.");
      }
      if (!Number.isInteger(Number(characterLevel.value)) || Number(characterLevel.value) < 1 || Number(characterLevel.value) > 60)
        return showFieldError(form,"characterLevel","Enter your current character level from 1 to 60.");
      if (!ack.checked) return showFieldError(form, "ack", "Tick the box to confirm you read the warning.");
      const mismatch = "This build names another class. Use a build for the selected class.";
      if (wrongBuildClass(legacyBuildInput.value, cls.value)) return showFieldError(form, "talentBuild", mismatch);
      for (const row of talentRows) {
        const selectedClass = row.primary ? cls.value : row.classPick.value;
        if (wrongBuildClass(row.at30.value, selectedClass)) return showFieldError(form, `talent-30-${row.id}`, mismatch);
        if (wrongBuildClass(row.at60.value, selectedClass)) return showFieldError(form, `talent-60-${row.id}`, mismatch);
      }
      const answers = {};
      for (const def of meta.questions) {
        const box = form.querySelector(`[data-field="${def.key}"]`);
        const el = box && box.querySelector("input, textarea");
        if (el && !box.closest("[hidden]")) answers[def.key] = el.value;
      }
      answers.raidInterest = raids.checked || leading.checked;
      answers.raidLeading = leading.checked;
      answers.raidPings = answers.raidInterest && raidPings.checked;
      answers.characterLevel = characterLevel.value === "" ? null : Number(characterLevel.value);
      answers.voice = voice.value;
      const filledTalentRows = talentRows.filter(row => row.at30.value.trim() || row.at60.value.trim() || !row.primary && row.name.value.trim());
      if (filledTalentRows.length && !filledTalentRows[0].primary) filledTalentRows.unshift(talentRows[0]);
      answers.specialization = specialization.value;
      answers.talentBuilds = {version:1,characters:filledTalentRows.map(row => ({character:row.primary ? fullName() : row.name.value,class:row.primary ? cls.value : row.classPick.value,build30:row.at30.value.trim(),build60:row.at60.value.trim()}))};
      answers.references = refs.map((r) => ({ kind: r.kind, key: r.key, label: r.label }));
      answers.professions = professions.filter((p) => profs.has(p.key)).map((p) => p.key);
      const body = {editToken,position:"member",applicationTrack:"member",targetOffice:null,classLead:null,backups:[],
        character:fullName(),class:cls.value,role:role.value,region:region.value,avail:hexFromBits(bitsFromBlocks(blocks,zone)),
        availTz:zone,fallback:editingOpen219 && !legacy ? !!a.fallback : false,board:false,answers,ack:true};
      submit.disabled = true;
      try {
        const out = await api("PUT", "/api/application", body, applicationWriteOptions(editorProof, liveEditor));
        if (!liveEditor()) return;
        if (!out?.application) throw new ApiError(200, { error: "unreadable_answer" });
        S.application = out.application;
        S.applicationIntent199 = null;
        setDirty("apply", false, unsaved);
        toast(a ? "Application updated." : "Application submitted. Good luck!", "good");
        render();
      } catch (err) {
        if (!liveEditor()) return;
        if (err.status === 409 && ["stale_application", "application_changed"].includes(codeOf(err))) {
          showApplicationConflict();
          return;
        }
        showFieldError(form, err.data && err.data.field, err.message);
      } finally {
        if (liveEditor()) submit.disabled = !recovery.hidden;
      }
    });
    async function withdraw() {
      if (!liveApplication() || !(await confirmBox("Withdraw your application?", `It stays on record as withdrawn${a && a.boardAt ? " and comes off the voting board" : ""}. You can apply again later while applications are open.`, "Withdraw")) || !liveApplication()) return;
      try {
        const out = await api("DELETE", "/api/application", { editToken }, applicationWriteOptions(editorProof, liveApplication));
        if (!liveApplication()) return;
        if (out?.application?.status !== "withdrawn") throw new ApiError(200, { message: "The withdrawal could not be confirmed. Check your saved application before trying again." });
        S.application = out.application;
        toast("Application withdrawn.");
        render();
      } catch (err) { if (liveApplication()) toast(err.message, "bad"); }
    }
    add(main, frame("Apply to OLYMPUS PRIME", status,
      h("p", {text:"Apply for regular guild membership and tell us how you’d like to play. Raid seats and leadership roles need separate approval."}),
      h("p", {class:"muted small",text:"Required fields are marked *. When a reviewer changes your status, Olympus will mention you in Discord. Sign in here for the result."}),
      editingOpen219 && !s.applicationsOpen ? h("p",{text:"New applications are paused. You can still edit your current application."}) : null,
      legacy ? applicationBoardPrivacy210(a) : null,
      form));
  };
  /** Professions with their icons, as a line: "Alchemy, Herbalism, Cooking". */
  const profList = (list) => h("span", { class: "prof-list" }, list.map((p, i) => [i ? ", " : null, h("span", { class: "prof-tag" }, h("img", { src: art(p.icon), alt: "", width: "20", height: "20" }), p.label)]));
  /** The application as a reader sees it: the admin page, and your own once it is decided. */
  function applicationSummary(a, { zone = myZone, compare = false } = {}) {
    const meta = M();
    const ans = a.answers || {};
    const dl = h("dl", { class: "kv" });
    const row = (k, v) => { if (v) add(dl, [h("dt", { text: k }), h("dd", null, v)]); };
    row("First choice", h("span", null, posIcon(firstChoiceKey(a), "s"), " ", roleName(firstChoiceKey(a))));
    (a.backups || []).forEach((k, i) => row(i ? "Third choice" : "Second choice", h("span", null, posIcon(k, "s"), " ", roleName(k))));
    row("Otherwise", a.fallback ? "Still wants a place as a member" : "");
    row("Main character", a.character);
    row("Character level", ans.characterLevel ? String(ans.characterLevel) : "");
    row("Raiding", ans.raidInterest === true ? (ans.raidLeading === true ? "Interested in leading raids" : "Interested in raiding") : ans.raidInterest === false ? "Guild membership only" : "");
    if (typeof ans.raidPings === "boolean") row("New raid alerts", ans.raidPings === true ? "On" : "Off");
    row("Class", clsLabel(a.class));
    row("Specialization", meta.applicationSpecs219?.[a.class]?.find(spec => spec.key === ans.specialization)?.label || "");
    row("Role", h("span", { class: "cls" }, roleIcon(a.role), " ", labelOf(meta.roles, a.role)));
    row("From", labelOf(meta.regions, a.region));
    const profs = (Array.isArray(ans.professions) ? ans.professions : []).map((k) => byKey(meta.professions || [], k)).filter(Boolean);
    row("Professions", profs.length ? profList(profs) : "");
    row("Voice", labelOf(meta.voice, ans.voice));
    row("Hours a week", ans.hours ? labelOf(meta.hours, ans.hours) : "");
    const out = h("div", null, applicationBadges199(ans), dl);
    if (a.avail) {
      add(out, [
        availabilityPanel(a, zone, compare),
        h("p", null, fitView(a.fit || fitOf(bitsFromHex(a.avail)))),
      ]);
    }
    const paper = h("div", { class: "parchment answers" });
    if (ans.availability) add(paper, [h("h4", { text: "When can you play? (before the grid)" }), h("div", { class: "text", text: ans.availability })]);
    for (const q of meta.questions) {
      if (!ans[q.key]) continue;
      if (q.key === "talentBuild") {
        const code = String(ans[q.key]);
        const match = /^ot1\.([a-f0-9]{12})\.(warrior|paladin|hunter|rogue|priest|shaman|mage|warlock|druid)\.(?:[1-5][0-9]|60)\.[0-5]+$/.exec(code);
        const currentBuild = match && match[1] === meta.talentSnapshotRevision && match[2] === a.class;
        const archivedBuild = match && own(TALENT_ARCHIVES218, match[1]) && match[2] === a.class;
        add(paper, [h("h4", { text: q.label }), currentBuild ? h("a", { href: `#/talents/${match[2]}/${encodeURIComponent(code)}`, text: "Open the attached talent build" })
          : archivedBuild ? h("a", { href: `#/talents/${match[2]}/${encodeURIComponent(code)}`, text: `Open the attached build (${TALENT_ARCHIVES218[match[1]]}, read-only)` })
          : h("p", { class: "muted small", text: "This attachment is unavailable in the current calculator." })]);
        continue;
      }
      add(paper, [h("h4", { text: q.label }), h("div", { class: "text", text: ans[q.key] })]);
    }
    const declaredBuilds = ans.talentBuilds && ans.talentBuilds.version === 1 && Array.isArray(ans.talentBuilds.characters) ? ans.talentBuilds.characters.slice(0,3).flatMap(item => [30,60].filter(level => item["build"+level]).map(level => ({character:item.character,class:item.class,level,code:item["build"+level]}))) : [];
    const declaredCharacters219 = ans.talentBuilds?.version === 1 && Array.isArray(ans.talentBuilds.characters) ? ans.talentBuilds.characters.slice(0,3) : [];
    if(declaredCharacters219.length) add(paper,[h("h4",{text:"Declared Main and Alts"}),h("ul",null,declaredCharacters219.map((item,index)=>h("li",{text:(index ? "Alt: " : "Main: ")+String(item.character || "")+" — "+(item.class === "undecided" ? "Undecided" : labelOf(meta.classes,item.class))+(!item.build30 && !item.build60 ? "; no talent build attached" : "")}))),h("p",{class:"muted small",text:"Self-reported application characters; this is not proof of ownership or roster membership."})]);
    if(declaredBuilds.length) add(paper,[h("h4",{text:"Declared character talent builds"}),talentBuildLinks(declaredBuilds),h("p",{class:"muted small",text:ans.boardTalentBuildsOptIn === true ? "Separate board sharing was selected; the board shows only currently valid attachments while its consent remains active." : "Private application attachments; not shared on the voting board."})]);
    if (paper.firstChild) { paper.classList.add("mt"); out.appendChild(paper); }
    if ((ans.references || []).length) add(out, [h("h3", { class: "mt", text: "References" }), h("div", { class: "stack" }, ans.references.map((p) => personRow(p)))]);
    return out;
  }

  function talentBuildLinks(items) {
    return h("ul", {class:"talent-build-links"}, items.slice(0,6).map(item => {
      const code = typeof item.code === "string" ? item.code : "", match = /^ot1\.([a-f0-9]{12})\.(warrior|paladin|hunter|rogue|priest|shaman|mage|warlock|druid)\.(30|60)\.[0-5]+$/.exec(code);
      const current = match && match[1] === M().talentSnapshotRevision && match[2] === item.class && Number(match[3]) === item.level;
      const archived = match && own(TALENT_ARCHIVES218, match[1]) && match[2] === item.class && Number(match[3]) === item.level;
      return h("li",null,h("span",{text:String(item.character || "Declared character")+" · "+labelOf(M().classes || [],item.class)+" · level "+item.level+" — "}),current ? h("a",{href:`#/talents/${match[2]}/${encodeURIComponent(code)}`,text:"Open build"}) : archived ? h("a",{href:`#/talents/${match[2]}/${encodeURIComponent(code)}`,text:`Open archived build (${TALENT_ARCHIVES218[match[1]]})`}) : h("span",{class:"muted",text:"Unavailable in the current calculator"}));
    }));
  }

  // PRIME membership, raid interest and retained Raider applications share
  // one inbox. Votes are reversible, a decision requires separate confirmation.
  ROUTES.vote = async function vote(main,parts) {
    if (!S.user?.canVote) return;
    const actor=S.user, route=currentRoute(), rev=decisionActorRevision;
    const live=()=>main.isConnected && actor===S.user && !S.denied && S.signedIn && rev===decisionActorRevision && currentRoute()===route;
    const [lane,id]=parts;
    const item=id && /^\d{17,20}$/.test(id) && ["member","raider"].includes(lane);
    const path="/api/raider-applications?board=1"+(item?"&lane="+lane+"&applicant="+id:"");
    const feedback=h("p",{role:"status",class:"muted",text:"Checking officer access…"}), content=h("div");
    add(main,frame("Application review",item && h("a",{href:"#/vote",class:"btn small",text:"All applications"}),feedback,content));
    const fail=e=>{
      if(!live())return;
      content.replaceChildren();
      feedback.textContent=explain(e,"Reopen the queue to check the current application.");
      add(content,h("button",{type:"button",class:"btn small",text:"Check current access",onclick:()=>render()}));
    };
    const label=r=>r.character || "Character name unavailable";
    if(!item) {
      const rows=h("div",{class:"inbox370"}), list=[];
      const filter=h("select",{"aria-label":"Application type"},["All applications","Guild only","Interested in raids","Earlier Raider applications","Interested in raid leading"].map((v,i)=>h("option",{value:String(i),text:v})));
      const query=h("input",{type:"search","aria-label":"Filter loaded applications",placeholder:"Character or class"});
      const more=h("button",{type:"button",class:"btn small",text:"Show more",hidden:true});
      function draw() {
        const term=query.value.trim().toLowerCase();
        const visible=list.filter(x=>[true,!x.raiding,!!x.raiding,x.lane==="raider",x.raidLeading===true][Number(filter.value)] &&
          [x.character,x.class].some(v=>!term||String(v||"").toLowerCase().includes(term)));
        feedback.textContent=list.length ? `${visible.length} of ${list.length} loaded · Vote or record a final decision. Keep applications private.` : "No applications awaiting your review.";
        rows.replaceChildren(...visible.map(r=>h("a",{class:"reviewRow370",href:"#/vote/"+r.lane+"/"+r.id},
          h("strong",{text:label(r)}),h("span",{text:[r.level?"Level "+r.level:"",labelOf(M().classes||[],r.class)].filter(Boolean).join(" · ")}),
          h("span",{class:"badge",text:r.lane==="raider"?"Raider trial":r.raidLeading?"Guild + raid leading":r.raiding?"Guild + raids":"Membership"}),
          h("span",{text:r.status==="reviewing"?"Under review":"Submitted"}))));
      }
      async function load(after) {
        more.disabled=true;
        try {
          const data=await api("GET",path+(after?"&after="+encodeURIComponent(after):""),undefined,{live});
          if(!live())return;
          list.push(...data.items);
          more.hidden=!data.next;
          more.onclick=()=>load(data.next);
          more.disabled=false;
          draw();
        } catch(e){fail(e);}
      }
      query.oninput=filter.onchange=draw;
      add(content,[h("div",{class:"btn-row"},query,filter),rows,more]);
      await load("");
      return;
    }
    try {
      const r=await api("GET",path,undefined,{live});
      if(!live())return;
      feedback.textContent=lane==="raider"?"Raider trial application":"PRIME membership application";
      const details=reviewAnswers(r);
      const tally=h("p",{role:"status"}), ballots=h("div",{class:"btn-row"}), action=h("div",{class:"btn-row"});
      let pending=false;
      const lock=busy=>{pending=busy;for(const b of content.querySelectorAll("button"))b.disabled=busy;};
      const save=async fields=>api("PUT",path,{applicant:id,revision:r.revision,...fields},{live,headers:{"X-Olympus-Reviewer":actor.id}});
      function showVotes({tally:t,votingOpen}) {
        tally.textContent=`${t.support} support · ${t.oppose} oppose · ${t.mine===1?"You support":t.mine===-1?"You oppose":"You have not voted"}`;
        ballots.replaceChildren();
        if(!votingOpen){add(ballots,h("span",{text:"Voting is paused."}));return;}
        for(const [vote,text] of [[1,"Support"],[-1,"Oppose"],[0,"Clear my vote"]]){
          if(vote===0&&!t.mine)continue;
          add(ballots,h("button",{class:"btn small",type:"button",text,"aria-pressed":String(vote===t.mine),onclick:async()=>{
            if(!live()||pending||t.mine===vote)return;
            lock(true);
            try {const result=await save({vote});if(live()){lock(false);showVotes(result);}}
            catch(e){fail(e);}
          }}));
        }
      }
      for(const [status,text] of [["accepted",lane==="raider"?"Accept for trial":"Accept"],["declined","Decline"]]){
        add(action,h("button",{class:"btn",type:"button",text,onclick:async()=>{
          if(!live()||pending)return;
          if(!await confirmBox(text+" "+label(r)+"?","This records the final decision and sends an application update in Discord. It does not assign a guild rank.",text,{danger:status==="declined"})||!live()||pending)return;
          lock(true);
          try {
            const result=await save({status});
            if(!live())return;
            if(result.id!==id||result.status!==status)throw Error("Recheck the decision.");
            content.replaceChildren(h("a",{href:"#/vote",class:"btn",text:"Review next application"}));
            feedback.textContent=statusText(status)+approvalNotice358(result);
          } catch(e){fail(e);}
        }}));
      }
      add(content,[h("h2",{text:label(r)}),r.level&&h("p",{text:"Level "+r.level}),details,
        h("h3",{text:"Officer vote"}),tally,ballots,h("h3",{class:"mt",text:"Final decision"}),
        h("p",{class:"muted small",text:"Voting leaves the application open. A final decision closes it for all reviewers."}),action]);
      showVotes(r);
    }catch(e){fail(e);}
  };

  // ---------------------------------------------------------------- roles: what each one involves (.44; member-site gate since .154)
  ROUTES.roles = function roles(main, parts) {
    const want = dec(parts[0] || "");
    const target = want === "class_lead" ? offices199().find(row => row.group === "class")?.key || want : want;
    const directory = applicationRoleDirectory201(null, {targetOffice:target}, {showCharacters:true});
    const rosettaRow = /^rosetta-rank-(?:[1-9]|10)$/.test(target); // CL2-035: a Rosetta row is a link target
    add(main, [hierarchyPanel199(), rosettaPanel199(target === "rosetta-stone" || rosettaRow), directory, writsPanel199("roles"),
      h("details", {class:"card technical-profile199"}, h("summary", {text:"Technical & Historical Profile Notes"}),
        h("p", {class:"muted small",text:"The ten-rank guide is the current website classification. Historical beta-five, signing profiles, applications and ballots remain separate records. Reserved seats do not become open because a name is absent. Original scoped records remain searchable through their canonical family; grouping does not combine appointments or permissions. Publication installs no addon, activates no Link service, and applies no game rank or permission."}))]);
    if (target) {
      const node = document.getElementById(target === "rosetta-stone" ? "role-rosetta-stone" : rosettaRow ? target : "role-"+target) || document.getElementById("role-family-"+(M().roleDirectory203?.keyToFamily[target] || target));
      if (node) setTimeout(() => { scrollToSection(node); node.setAttribute("tabindex","-1"); node.focus({preventScroll:true}); },0);
      else if (!(M().positions || []).some(p => p.key === target) && !offices199().some(row => row.key === target) && !(M().roleDirectory203?.families || []).some(f => f.key === target)) main.prepend(addressNotice("No role matches this address, so the whole Roles page is shown. Search the directory below for the role you want.")); // CL2-105
    }
  };

  // ---------------------------------------------------------------- admin (SITE_ADMINS only; the Worker checks every call)
  const A = {
    votes: { minAccountDays: 0, minServerDays: 0, includeDenied: false, includeLeft: false, onlyApplicants: false },
    apps: { position: "", backups: true, profession: "", status: "open", q: "", offset: 0, sort: "new" },
    names: { status: "active", q: "", contested: false, applicants: "", offset: 0 },
    audit: { family: "", actor: "", subject: "", window: "7d", before: 0 },
    heat: "",
  };
  const qs = (o) => Object.entries(o).filter(([, v]) => v !== "" && v !== false && v !== 0 && v !== null && v !== undefined).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v === true ? "1" : v)}`).join("&");
  // Capture at replacement time, not before the GET: a user who closed the
  // filters or moved focus while waiting must not have that choice reversed.
  function adminFilterState(body, initialOpen) {
    const panel = body.querySelector("details.admin-filter-panel"), active = document.activeElement;
    const field = panel && panel.open && panel.contains(active) ? active : null;
    return { open: panel ? panel.open : initialOpen, id: field && field.id,
      value: field && field.tagName === "INPUT" && ["text", "search"].includes(field.getAttribute("type")) ? field.value : null,
      start: field && Number.isInteger(field.selectionStart) ? field.selectionStart : null,
      end: field && Number.isInteger(field.selectionEnd) ? field.selectionEnd : null,
      direction: field && field.selectionDirection };
  }
  function restoreAdminFilterFocus(body, saved) {
    if (!saved.open || !saved.id) return;
    const field = body.querySelector("#" + saved.id);
    if (!field) return;
    if (saved.value !== null) field.value = saved.value;
    field.focus({ preventScroll: true });
    if (saved.start !== null && saved.end !== null && typeof field.setSelectionRange === "function") field.setSelectionRange(saved.start, saved.end, saved.direction || "none");
  }
  const userCell = (u) => h("span", { class: "nowrap" }, discordAvatar(u, { class: "av", width: "32", height: "32", loading: "lazy" }), discordIdentity(u) || u.label || u.id, u.denied ? h("span", { class: "badge red", text: " denied" }) : null, u.inServer === false ? h("span", { class: "badge muted", text: " left" }) : null);
  const ageText = (t) => (t ? `${plural(days(t), "day")} (${fmtShort(t)})` : "unknown");
  const splitBar = (yes, no) => {
    const t = yes + no || 1;
    const bar = h("div", { class: "split", title: `${yes} for, ${no} against` }, h("i", { class: "y" }), h("i", { class: "n" }));
    bar.children[0].style.width = `${(yes / t) * 100}%`;
    bar.children[1].style.width = `${(no / t) * 100}%`;
    return bar;
  };

  /** The five admin groups; the header's Admin menu (CL2-215) and the in-page section links share them.
   *  CL2-014 (Evergreen 12 Nov 2026): the directive's five groups, each panel filed where its work is. Appointed roles
   *  has its own page, launch operations sit with operations, and the member Calendar is linked from Operations. */
  function adminGroups() {
    return [
      ["Applications & Roster", [["", "Overview"], ["applications", "Applications"], ["votes", "Votes"], ["names", "Reserved names"], ["friends", "Friends"], ["lookup", "Lookup"], ["renames", "Renames"], ["directory-visibility", "Discord member list preferences"]]],
      ["Governance, Ranks & Appointments", [["appointments", "Appointed roles"], ["ranks", "Rank planner"], ["role-audit", "Discord role audit"], ["verification-recovery", "Stored verification"], ["approved-guilds", "Signed guild list"]]],
      ["Imperial Treasury & Stockades", [["treasury", "Treasury"], ["donation-ledger", "Donation ledger"]]],
      ["News, Calendar & Operations", [["news", "News"], ...(feat("events") ? [["#/community/calendar", "Calendar"], ...(communityReader() ? [["#/community/raid-planner", "Raid planner"]] : []), ...(can("confirmedGuildData") ? [["#/community/raid-teams", "Raid teams"]] : [])] : []), ["launch-operations", "Launch operations & MOTD"], ...(anyCommunity() ? [["community", "Community"]] : [])]],
      ["System Settings & Compliance", [["settings", "Settings"], ["audit", "Audit log"], ["ruleset-publication", "Ruleset publication"]]]
    ];
  }
  function adminTabs(sub) {
    const groups = adminGroups();
    if (S.user?.id === "472099715253796864") groups.at(-1)[1].push(["/admin/qr/beta-window", "Named beta verification"]);
    const choices = groups.map(([label, rows]) => [label, rows.map(([key, text]) => [/^[/#]/.test(key) ? key : "#/admin" + (key ? "/" + key : ""), text, sub === key])]);
    const select = h("select", { id: "admin-section-select", "aria-label": "Admin section" }, choices.map(([label, rows]) =>
      h("optgroup", { label }, rows.map(([href, text, selected]) => h("option", { value: href, text, selected })))));
    select.addEventListener("change", () => { location.href = select.value; });
    return h("div", { class: "admin-section-nav" }, h("label", { class: "admin-section-picker", for: "admin-section-select" }, "Admin section", select),
      h("nav", { class: "admin-section-links", "aria-label": "Admin sections" }, choices.map(([label, rows]) =>
        h("section", { class: "admin-section-group228" }, h("h2", { text: label }),
          h("div", { class: "btn-row" }, rows.map(([href, text, selected]) => h("a", { class: "btn small", href, text, "aria-current": selected ? "page" : false })))))));
  }
  ROUTES.admin = async function admin(main, parts) {
    const sub = parts[0] || "";
    add(main, frame(h("h1", { text: "Admin" }), h("span", { class: "badge warn", text: "Visible to site admins only" }), adminTabs(sub))); // CL2-099: the section's H1 comes first
    // CL2-014: Overview opens with the roster figures; the Treasury frames belong to Imperial Treasury only.
    if (sub === "treasury") add(main, writsPanel199("admin", {checklist:true}));
    if (sub === "treasury") add(main, frame("Treasury programme · officer operating plan", null,
      h("p", { text: "The shared plan contains the 30-day pilot, 90-day stretch target, long-term roadmap and financial assumptions. It is a planning reference, not a live bank balance, payment instruction or authority to change existing controls." }),
      h("a", { class: "btn", href: "#/treasury-plan", text: "Open the treasury programme & financial model" })));
    const body = h("div");
    main.appendChild(body);
    body.appendChild(h("p", { class: "muted", role: "status", text: "Loading…" })); // CL2-103: announced
    const views = {
      "": adminOverview,
      applications: parts[1] ? (b) => adminApplication(b, parts[1]) : adminApplications,
      votes: parts[1] ? (b) => adminRole(b, dec(parts[1])) : adminVotes,
      names: adminNames,
      'launch-operations': adminLaunchOperations229,
      friends: adminFriends,
      lookup: (b) => adminLookup(b, dec(parts[1] || "")),
      settings: adminSettings,
      appointments: adminAppointments, // CL2-014: its own page and its own Save
      treasury: adminTreasury,
      "donation-ledger": adminDonationLedger242,
      "directory-visibility": adminDirectoryVisibility,
      'approved-guilds': adminApprovedGuilds,
      'role-audit': adminRoleAudit283,
      'verification-recovery': adminLateProof285,
      ranks: (b) => adminRankPlanner(b, dec(parts[1] || "")),
      renames: adminRenames, // .114
      news: (b) => adminNews(b), // .115
      audit: adminAudit, // .125: the safe projection of the dated staff log
      'ruleset-publication': adminRulesetPublication,
      community: (b) => adminCommunity(b, parts.slice(1)), // .98
    };
    await (own(views, sub) ? views[sub] : adminOverview)(body);
  };

  /** Fixed server-authored fragments only. The response has already passed its own live authority check. */
  async function authoredFragment(path, selector, controller) {
    if (!["/admin/ranks/fragment", "/army/report/fragment"].includes(path)) throw Error("Unknown guild workspace.");
    const response = await fetch(path, {method:"GET", credentials:"same-origin", cache:"no-store", redirect:"error", signal:controller.signal, headers:{Accept:"text/html"}});
    if (!response.ok) throw new ApiError(response.status, {error:response.status === 401 ? "signed_out" : "forbidden"});
    if (!/^text\/html\b/i.test(response.headers.get("Content-Type") || "")) throw Error("The workspace response is unavailable.");
    const text = await response.text();
    if (text.length > 150000) throw Error("The workspace response is too large.");
    const parsed = new DOMParser().parseFromString(text, "text/html");
    if (parsed.querySelector("script,style,link,iframe,object,embed,base,meta") || parsed.body.children.length !== 1) throw Error("The workspace markup is unavailable.");
    const node = parsed.body.firstElementChild;
    if (!node || !node.matches(selector)) throw Error("The workspace markup is unavailable.");
    for (const element of [node, ...node.querySelectorAll("*")]) for (const attribute of [...element.attributes]) {
      if (/^on/i.test(attribute.name) || attribute.name === "srcdoc" || /^(?:href|src|action|formaction)$/i.test(attribute.name) && /^\s*(?:javascript|data|vbscript):/i.test(attribute.value)) throw Error("The workspace markup is unavailable.");
    }
    return document.importNode(node, true);
  }
  async function adminRankPlanner(body, rankAnchor = "") {
    const owner = S.user, context = COM(), route = currentRoute(), controller = new AbortController();
    let instance = null, disposed = false;
    const live = () => !disposed && S.user === owner && owner && owner.isAdmin && COM() === context && currentRoute() === route && app.contains(body);
    const dispose = () => { if (disposed) return; disposed = true; controller.abort(); instance?.destroy(); if (disposeTool === dispose) disposeTool = null; };
    disposeTool = dispose;
    clear(body); add(body, h("p", {role:"status", text:"Opening the rank planner…"}));
    try {
      const node = await authoredFragment("/admin/ranks/fragment", ".olympus-rank-planner[data-olympus-rank-planner]", controller);
      if (!live()) return;
      if (node.getAttribute("data-draft-owner") !== owner.id) throw Error("The rank planner belongs to a different account. Reload to check your session.");
      if (!document.querySelector('link[data-olympus-tool="OlympusRankPlanner"]')) document.head.appendChild(h("link", {rel:"stylesheet", href:"/static/rank-planner/styles.css", "data-olympus-tool":"OlympusRankPlanner"}));
      await loadMemberScript("OlympusStaffRankCatalogue", "/static/rank-planner/catalogue.js"); if (!live()) return;
      await loadMemberScript("OlympusStaffRankPlanner", "/static/rank-planner/model.js"); if (!live()) return;
      await loadMemberScript("OlympusRankPlanner", "/static/rank-planner/app.js"); if (!live()) return;
      clear(body); add(body, node);
      instance = window.OlympusRankPlanner.mount(node, {owner:owner.id, isCurrent:live});
      if (!live()) instance?.destroy();
      // Evergreen 12 Nov 2026 (CL2-196): #/admin/ranks/<rank> lands on that rank in the embedded planner, whose ids carry its prefix.
      const slotRow = /^(?:[1-9]|10)$/.test(rankAnchor) ? node.querySelector("#rank-planner-current-rank-" + rankAnchor) : null;
      if (slotRow) { slotRow.setAttribute("tabindex", "-1"); scrollToSection(slotRow); slotRow.focus({ preventScroll: true }); }
    } catch (error) { if (live()) { clear(body); add(body, noticeBox("warn", "icon-warning", h("p", {text:explain(error,"The rank planner could not be opened.")}))); } }
  }

  async function adminRoleAudit283(body) {
    const owner = S.user, route = currentRoute(); let disposed = false, instance = null;
    const live = () => !disposed && S.signedIn && !S.denied && S.user === owner && owner?.isAdmin && currentRoute() === route && app.contains(body);
    const dispose = () => { if (disposed) return; disposed = true; instance?.destroy(); if (disposeTool === dispose) disposeTool = null; };
    disposeTool = dispose;
    clear(body); add(body, h("p", {role:"status", text:"Opening the private role audit…"}));
    try {
      await loadMemberScript("mountRoleAudit283", "/static/role-audit283.js"); if (!live()) return;
      clear(body);
      const privateApi = async (...args) => { if (!live()) throw Error("This role audit is no longer open. Reopen it to continue."); const result = await api(...args); if (!live()) throw Error("The original role audit session changed."); return result; };
      instance = window.mountRoleAudit283(body, {api:privateApi}); if (!live()) instance?.destroy();
    } catch (error) { if (live()) { clear(body); add(body, errorLine(explain(error,"The private role audit could not be opened."))); } }
  }

  async function adminLateProof285(body) {
    const owner = S.user, route = currentRoute(); let disposed = false, instance = null;
    const live = () => !disposed && S.signedIn && !S.denied && S.user === owner && owner?.isAdmin && currentRoute() === route && app.contains(body);
    const dispose = () => { if (disposed) return; disposed = true; instance?.destroy(); if (disposeTool === dispose) disposeTool = null; };
    disposeTool = dispose;
    clear(body); add(body, h("p", {role:"status", text:"Opening private verification recovery…"}));
    try {
      await loadMemberScript("mountLateProof285", "/static/late-proof285.js"); if (!live()) return;
      clear(body);
      const privateApi = async (...args) => { if (!live()) throw Error("This private recovery page is no longer open."); const result = await api(...args); if (!live()) throw Error("You left this page or your sign-in changed while it was loading. Open Stored verification again."); return result; };
      instance = window.mountLateProof285(body, {api:privateApi}); if (!live()) instance?.destroy();
    } catch (error) { if (live()) { clear(body); add(body, errorLine(explain(error,"Private verification recovery could not be opened."))); } }
  }

  async function adminApprovedGuilds(body) {
    const owner = S.user, route = currentRoute(); let disposed = false, instance = null;
    const live = () => !disposed && S.signedIn && !S.denied && S.user === owner && owner?.isAdmin && currentRoute() === route && app.contains(body);
    const dispose = () => { if (disposed) return; disposed = true; instance?.destroy(); if (disposeTool === dispose) disposeTool = null; };
    disposeTool = dispose;
    const host = h("div"); clear(body); add(body, frame("Author-signed approved guild list", null, host));
    try { await loadMemberScript("OlympusApprovedGuildHelper", "/static/approved-guild-helper196.js"); if (!live()) return;
      instance = window.OlympusApprovedGuildHelper.mount(host, {isCurrent:live}); if (!live()) instance?.destroy();
    } catch (error) { if (live()) { clear(host); add(host, errorLine(explain(error,"The local signed-list helper could not be opened."))); } }
  }

  // ---------- overview ----------
  // .115 (item B): the staff's seat line, worded like the bot's (guild-seats.ts seatsStaffLine and its reasons), with exact times
  const SEAT_REASONS = {
    none: "no roster export has arrived yet",
    writing: "the latest export is still being written",
    stuck: "the latest export was left unfinished; the addon's next export writes it again",
    unchecked: "the latest export has not been checked yet; the next export from the addon, or /olympus-admin sync, checks it",
    distrusted: "the latest export is not trusted: run /olympus-admin sync if the guild really shrank",
    before_links: "the latest roster export predates the configured verification cutoff. A new qualifying export is needed",
    stale: "the latest export is more than 48 hours old",
    error: "the seat state could not be read",
  };
  function seatsStaffText(s, waiting) {
    let line;
    if (!s) line = `OLYMPUS PRIME room: unknown (${SEAT_REASONS.error})`;
    else if (s.full && s.source === "roster") line = `OLYMPUS PRIME: full, ${s.members} of ${s.cap} on the latest roster export of ${fmtDateTime(s.rosterAt)}`;
    else if (s.full) line = `OLYMPUS PRIME: full (an invite was refused for space ${fmtDateTime(s.refusedAt)})`;
    else if (s.state === "open") line = `${plural(s.free, "seat")} free on OLYMPUS PRIME (${s.members} of ${s.cap}, latest roster export of ${fmtDateTime(s.rosterAt)})`;
    else line = `OLYMPUS PRIME room: unknown (${SEAT_REASONS[s.reason] || SEAT_REASONS.error})`;
    return `${line} · ${waiting} waiting in the invite queue.`;
  }
  async function adminLaunchOperations229(body) {
    const owner = S.user, route = currentRoute(), pages = new Map();
    let busy = false, scanning = false, sequence = 0, model = null, expiryTimer = null, retryAt = 0, nextCursor = null, lastOffset = -1, endedOn = null;
    const live = () => S.user === owner && S.signedIn && !S.denied && S.user?.isAdmin && currentRoute() === route && app.contains(body);
    const monotonic = () => typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
    const status = h('p', {role:'status', 'aria-live':'polite', text:'Reading current launch evidence…'}), output = h('div', {class:'stack mt'});
    const refresh = h('button', {type:'button', class:'btn', text:'Refresh first page', onclick:() => {scanning=false; load(null);}});
    const scan = h('button', {type:'button',class:'btn',text:'Scan entire roster',onclick:() => {scanning=true; load(null);}});
    const stop = h('button', {type:'button',class:'btn',text:'Stop scan',disabled:true,onclick:() => {scanning=false;stop.disabled=true;status.textContent=busy?'Stopping after the current bounded page; no further page will be read.':'Scan stopped. Unscanned and stale evidence stays held.';}});
    const MORE234 = 'Load next 20 role checks', INTRO234 = 'Read-only discovery for up to 1,000 roster members. Scan follows at most 50 bounded pages when you ask. Each page has its own short role-evidence window: discovery complete does not mean every recommendation is still actionable. The addon rechecks GUID, guild, realm, rank and permission before each hardware action.';
    const more = h('button', {type:'button', class:'btn', text:MORE234, hidden:true, onclick:() => nextCursor && load(nextCursor,lastOffset+20)});
    const intro = h('p', {text:INTRO234});
    // Item 6 (13 Nov 2026, Codex's reading of the reader): a rank-held v235 page names its roster page in the view's own
    // words (launch-discovery235.js rosterPage); every other page, and a cleared view, keeps the v234 words.
    const wording = words => {intro.textContent=words?.intro||INTRO234;more.textContent=words?.more||MORE234;};
    const dispose = () => {if(expiryTimer)clearTimeout(expiryTimer);expiryTimer=null;sequence++;scanning=false;model=null;pages.clear();clear(output);if(disposeTool===dispose)disposeTool=null;};
    disposeTool = dispose;
    body.setAttribute('data-launch234',''); // v234 rank view (owner ladder 12 Nov 2026): /static/launch-operations234.js
    clear(body); add(body, [h('h1', {text:'Launch operations & MOTD'}),
      intro,
      h('div', {class:'btn-row'}, refresh, scan, stop, more), status, output]);
    const identity = d => JSON.stringify([d.snapshotId,d.snapshotAt,d.guild,d.canonicalGuild,d.realm,d.scopeHash,d.scan?.id,d.scan?.startedAt,d.scan?.expiresAt]);
    // Round 5 (13 Nov 2026, Codex's discovery contract CONTRACT-01): the family a reply declares picks its reader. Only
    // officer-operations-v235 has its own (/static/launch-discovery235.js, loaded once a reply declares it); every other
    // reply, v234 or unknown, goes to the unchanged v234 view and its refusals.
    const DISCOVERY235 = 'officer-operations-v235', launchView235 = d => d && typeof d === 'object' && d.protocol === DISCOVERY235 && window.OlympusDiscovery235 ? window.OlympusDiscovery235 : window.OlympusLaunch234;
    function copyControl(text, label, area, id) {
      return h('button', {id,type:'button',class:'btn small',text:label,onclick:async() => {
        if(!live()||!output.contains(area))return;
        try {const clipboard=window.navigator?.clipboard||navigator.clipboard;if(!clipboard||typeof clipboard.writeText!=='function')throw Error('clipboard_unavailable');await clipboard.writeText(text);if(live()&&output.contains(area))status.textContent=label==='Copy MOTD'?'MOTD copied.':'Expanded bulletin copied.';}
        catch {if(live()&&output.contains(area)){area.focus();if(typeof area.select==='function')area.select();status.textContent='Copy is unavailable here. Select the read-only text and copy it manually.';}}
      }});
    }
    function draw(d) {
      const focused=output.contains(document.activeElement)?document.activeElement.id:null, clock=monotonic(), scanExpired=!!d.scan?.expiresAt&&nowSec()>=d.scan.expiresAt, L234=launchView235(d), ui234={h,frame}, words=L234.rosterPage?.(d)||null;
      clear(output);wording(words);if(expiryTimer)clearTimeout(expiryTimer);expiryTimer=null;
      if(endedOn===d&&L234.scanEndedNotice)add(output,L234.scanEndedNotice(ui234)); // review of 13 Nov 2026: a held later page ends a v235 scan
      const short=h('textarea',{id:'launch-motd229',rows:'2',value:d.motd.short}),bulletin=h('textarea',{id:'launch-bulletin229',rows:'8',value:d.motd.bulletin});
      short.readOnly=true;bulletin.readOnly=true;short.setAttribute('readonly','');bulletin.setAttribute('readonly','');
      add(output,frame('Guild message of the day',h('span',{class:'badge',text:d.motd.bytes+'/128 bytes'}),
        h('label',{for:'launch-motd229',text:'MOTD · at most 128 ASCII characters and bytes'}),short,copyControl(d.motd.short,'Copy MOTD',short,'launch-copy-motd229'),
        h('label',{for:'launch-bulletin229',text:'Expanded officer bulletin'}),bulletin,copyControl(d.motd.bulletin,'Copy expanded bulletin',bulletin,'launch-copy-bulletin229')));
      const examined=[...pages.values()].reduce((sum,p)=>sum+p.dto.entitlements.scanned,0),total=d.entitlements.total,complete=pages.size>0&&examined===total&&!nextCursor;
      let fresh=0,stale=0;for(const p of pages.values()){if(p.deadline>clock&&!scanExpired)fresh+=p.dto.promotions.length;else stale+=p.dto.promotions.length;}
      add(output,frame('Discovery and current eligibility',null,
        h('p',{text:L234.scopeLine?.(d)||(d.guild?d.canonicalGuild+' · native “'+d.guild+'” · '+d.realm+' · snapshot '+d.snapshotId+' at '+fmtDateTime(d.snapshotAt):'Native flagship scope is not confirmed.')}),
        h('p',{role:'status','data-launch-progress229':'',text:L234.progressLine?.(d,{complete,examined,total})||((complete?'Discovery complete':'Discovery partial')+': '+examined+' of '+total+' role-evidence rows examined; '+Math.max(0,total-examined)+' unscanned. '+fresh+' currently eligible recommendations; '+stale+' stale advisory recommendations. Unknown reads stay held.')}),
        h('p',{class:'muted small',text:scanExpired?'The original scan/native snapshot window expired. Start a new scan.':d.scan?.expiresAt?(words?words.scan(fmtDateTime(d.scan.expiresAt)):'Scan witness expires '+fmtDateTime(d.scan.expiresAt)+'. Recheck an examined page to refresh only its role evidence.'):'No confirmed native scan.'}),
        L234.holdList(d.heldReasons||[],ui234,d)));
      add(output,L234.rankFrame(d,ui234));
      const table=(head,rows)=>h('div',{class:'table-wrap'},h('table',null,h('thead',null,h('tr',null,head.map(text=>h('th',{scope:'col',text})))),h('tbody',null,rows)));
      const inviteRows=[...pages.values()].flatMap(p=>p.dto.invites.map(r=>({r,current:p.deadline>clock&&!scanExpired&&nowSec()<r.expiresAt})));
      add(output,frame('Unguilded Knight+ invite queue',h('span',{class:'badge',text:String(inviteRows.filter(x=>x.current).length)}),
        h('p',{text:'An invite requires explicit current native unguilded evidence and the same character identity. Use Next Officer Action in-game; unknown evidence stays held.'}),
        L234.inviteTable(inviteRows,fmtDateTime,ui234)));
      for(const [offset,p] of [...pages].sort((a,b)=>a[0]-b[0])){
        const eligible=p.deadline>clock&&!scanExpired,pw=L234.rosterPage?.(p.dto)||null,recheck=h('button',{id:'launch-recheck229-'+offset,type:'button',class:'btn small',text:'Recheck this page',disabled:busy||scanExpired||!p.dto.pageCursor,onclick:()=>{scanning=false;load(p.dto.pageCursor,offset);}});
        add(output,frame('Examined page '+(offset/20+1),h('span',{class:'badge',text:pw?pw.badge(eligible):eligible?'Role evidence current':'Stale advisory'}),
          h('p',{text:pw?pw.page(p.dto.entitlements,fmtDateTime(p.dto.expiresAt),eligible,!scanExpired):'Role evidence expires '+fmtDateTime(p.dto.expiresAt)+'. Each rank step needs its own attended click or key press in the addon.'}),recheck,
          L234.promotionGroups(p.dto,eligible,ui234)));
      }
      const risks=[...pages.values()].flatMap(p=>p.dto.riskBuffer),held=[...pages.values()].flatMap(p=>p.dto.held);
      add(output,frame('Initiate space buffer · review only',h('span',{class:'badge',text:String(risks.length)}),
        h('p',{text:'Longest measured offline, then lowest measured level first. Unknown values stay unknown. This is dated native-snapshot advice. Removal requires an attended native review.'}),
        table(['Character','Level','Last online'],risks.sort((a,b)=>(b.lastOnlineDays??-1)-(a.lastOnlineDays??-1)||(a.level??Infinity)-(b.level??Infinity)||a.name.localeCompare(b.name)).map(r=>h('tr',null,h('td',{text:r.name}),h('td',{text:r.level??'Unknown'}),h('td',{text:r.lastOnlineDays===null?'Unknown':Math.round(r.lastOnlineDays*10)/10+' days'}))))));
      if(held.length)add(output,frame('Held evidence',null,table(['Character','Reason'],held.map(r=>h('tr',null,h('td',{text:r.name}),h('td',{text:L234.rowHoldText(r.reason)}))))));
      const remaining=[...pages.values()].map(p=>p.deadline-clock).filter(n=>n>0);for(const {r,current}of inviteRows)if(current)remaining.push((r.expiresAt-nowSec())*1000);if(d.scan?.expiresAt&&!scanExpired)remaining.push((d.scan.expiresAt-nowSec())*1000);
      if(remaining.length)expiryTimer=setTimeout(()=>{if(live()&&model){draw(model);status.textContent=words?words.expired:'A role-evidence window expired. Stale advisory rows require an explicit page recheck; no read or action was retried.';}},Math.max(1,Math.min(...remaining)));
      if(focused){const field=document.getElementById(focused);if(field)field.focus({preventScroll:true});}
    }
    async function load(cursor,expectedOffset=0) { // round 5 build: where the link points (v235 checks each page starts there)
      if(!live()||busy)return;
      if(nowSec()<retryAt){scanning=false;status.textContent='Discord asked for a pause. Retry after '+fmtDateTime(retryAt)+'. No read was sent.';return;}
      busy=true;refresh.disabled=true;scan.disabled=true;more.disabled=true;stop.disabled=!scanning;
      const serial=++sequence,started=monotonic(),focused=output.contains(document.activeElement)?document.activeElement.id:null,current=()=>live()&&serial===sequence;
      if(!cursor){model=null;pages.clear();nextCursor=null;lastOffset=-1;clear(output);if(expiryTimer)clearTimeout(expiryTimer);}
      status.textContent=cursor&&model&&launchView235(model).rosterPage?.(model)?.reading||'Reading at most 20 current Discord role records…';
      try {
        await loadMemberScript('OlympusLaunch234','/static/launch-operations234.js');if(!current())return;
        const d=await api('GET','/api/admin/launch-operations'+(cursor?'?cursor='+encodeURIComponent(cursor):''),undefined,{live:current});
        if(!current())return;
        if(d&&typeof d==='object'&&d.protocol===DISCOVERY235){await loadMemberScript('OlympusDiscovery235','/static/launch-discovery235.js');if(!current())return;}
        const view=launchView235(d);
        // A continued page must keep the family of the page it continues (a v234 scan never continues as v235, or back).
        if(cursor&&model&&(model.protocol===DISCOVERY235)!==(d?.protocol===DISCOVERY235))throw Error('launch_family_changed');
        const verdict234=view.assess(d,cursor&&model?model:null,expectedOffset);
        if(!verdict234.ok){model=null;scanning=false;pages.clear();nextCursor=null;if(expiryTimer)clearTimeout(expiryTimer);expiryTimer=null;clear(output);more.hidden=true;wording(null);add(output,view.heldNotice(verdict234,{h,frame}));status.textContent='Recommendations held. This reply was not shown and nothing was sent.';return;}
        // Round 5 item 2: a next-page link gets the continuation link's shape check (its family's bound) before any request is built from it.
        if(d.nextCursor!==null&&!view.pageCursorShape(d.nextCursor))throw Error('launch_next_cursor_unconfirmed');
        if(!d||d.protocol!==view.PROTOCOL||!['ready','partial','held'].includes(d.status)||!d.motd||typeof d.motd.short!=='string'||d.motd.short.length>128||!/^[\x20-\x7e]+$/.test(d.motd.short)
          ||!Array.isArray(d.promotions)||!Array.isArray(d.riskBuffer)||!Array.isArray(d.held)||!Array.isArray(d.invites)||d.invites.length>3||d.promotions.length>1000||d.riskBuffer.length>1000||d.held.length>1000
          ||d.status==='held'&&(d.promotions.length||d.riskBuffer.length||d.invites.length)||!Number.isSafeInteger(d.fetchedAt)||!Number.isSafeInteger(d.expiresAt)
          ||d.actions?.automatic!==false||d.actions?.roleGrants!==false||d.actions?.removals!==false||cursor&&model&&verdict234.scanEnded!==true&&identity(model)!==identity(d))throw Error('launch_response_unconfirmed');
        // Review of 13 Nov 2026 (finding 1): the v235 reader admits a held later page as the end of its scan (it has no scan to compare); a v234 scan is unchanged.
        endedOn=verdict234.scanEnded===true?d:null;
        if(d.status==='held'){pages.clear();nextCursor=null;scanning=false;}
        else {
          const e=d.entitlements;
          if(!d.scan||!/^[a-f0-9]{32}$/.test(d.scan.id)||!Number.isSafeInteger(d.scan.startedAt)||!Number.isSafeInteger(d.scan.expiresAt)||d.scan.expiresAt>d.scan.startedAt+600||d.scan.expiresAt>d.snapshotAt+600
            ||!e||!Number.isInteger(e.offset)||e.offset<0||e.offset>=1000||e.offset%20!==0||!Number.isInteger(e.scanned)||e.scanned<0||e.scanned>20||!Number.isInteger(e.total)||e.total<0||e.total>1000||!view.pageCursorShape(d.pageCursor))throw Error('launch_page_unconfirmed'); // round 4 (13 Nov 2026): the reader's 4,096 bound and alphabet; round 5: 8,192 for the v235 family only
          for(const r of d.promotions)if(!window.OlympusLaunch234.promotionShape(r))throw Error('launch_target_unconfirmed');
          const inviteIds=new Set(),inviteProofs=new Set();
          // Round 3 (13 Nov 2026): the module admits exactly the two evidence sources the backend projects, each by its own shape.
          for(const r of d.invites){if(e.offset!==0||!window.OlympusLaunch234.inviteShape(r,d)||inviteIds.has(r.queueId)||inviteProofs.has(r.proofId))throw Error('launch_invite_unconfirmed');inviteIds.add(r.queueId);inviteProofs.add(r.proofId);}
          const others=new Set([...pages].filter(([offset])=>offset!==e.offset).flatMap(([,p])=>[...p.dto.promotions,...p.dto.riskBuffer,...p.dto.held].map(r=>r.guid))),seen=new Set();
          for(const r of [...d.promotions,...d.riskBuffer,...d.held]){if(others.has(r.guid)||seen.has(r.guid))throw Error('launch_duplicate_identity');seen.add(r.guid);}
          const remaining=Math.max(0,Math.min(60000,(d.expiresAt-d.fetchedAt)*1000)-(monotonic()-started)-1000);
          pages.set(e.offset,{dto:d,deadline:monotonic()+remaining});
          if(e.offset>=lastOffset){nextCursor=d.nextCursor;lastOffset=e.offset;}
        }
        model=d;retryAt=d.entitlements.retryAfterSeconds?nowSec()+d.entitlements.retryAfterSeconds:0;if(retryAt)scanning=false;
        draw(d);more.hidden=!nextCursor||!!retryAt;status.textContent=endedOn===d?view.SCAN_ENDED_STATUS:d.status==='held'?'Recommendations held; copy-only guidance remains available.':scanning?'Scan progressing through bounded pages; Stop prevents the next page.':view.rosterPage?.(d)?.done||'Read complete. Discovery and current action eligibility are shown separately.';
      } catch(error){if(current()){const family=model?model.protocol:DISCOVERY235;model=null;scanning=false;pages.clear();nextCursor=null;clear(output);more.hidden=true;wording(null);status.textContent='Current launch evidence could not be confirmed. Refresh deliberately; no replacement or action was sent.';
        // Round 5 build (13 Nov 2026, codex-reviews-r5/discovery235.md section 5): on the v235 route a page link the server
        // no longer accepts means "start again from the first page", said plainly. A v234 scan keeps its message.
        if(family===DISCOVERY235&&(error?.status===400||error?.status===409)&&/^[a-z_]{1,64}$/.test(codeOf(error))){try{await loadMemberScript('OlympusDiscovery235','/static/launch-discovery235.js');}catch{}
          const restart=current()&&window.OlympusDiscovery235?window.OlympusDiscovery235.restartCode(error):null;if(restart){add(output,window.OlympusDiscovery235.restartNotice(restart,{h,frame}));status.textContent=window.OlympusDiscovery235.restartText(restart);}}}}
      finally{if(current()){busy=false;refresh.disabled=false;scan.disabled=false;more.disabled=false;stop.disabled=!scanning;for(const button of output.querySelectorAll('button[id]'))if(button.id.startsWith('launch-recheck229-'))button.disabled=!!model?.scan?.expiresAt&&nowSec()>=model.scan.expiresAt;const field=focused&&document.getElementById(focused);if(field&&!field.disabled)field.focus({preventScroll:true});}}
      if(current()&&scanning&&nextCursor&&pages.size<50)await load(nextCursor,lastOffset+20);
      else if(current()){scanning=false;stop.disabled=true;}
    }
    await load(null);
  }
  async function adminOverview(body) {
    const owner = S.user, route = currentRoute();
    const overviewLive = () => S.user === owner && S.signedIn && !S.denied && S.user?.isAdmin && currentRoute() === route && app.contains(body);
    const o = await api("GET", "/api/admin/overview", undefined, { live: overviewLive });
    if (!overviewLive()) return;
    S.settings = o.settings;
    const c = o.counts || {};
    const byStatus = {};
    const byPos = {};
    for (const r of o.applications) {
      byStatus[r.status] = (byStatus[r.status] || 0) + r.n;
      (byPos[r.position] = byPos[r.position] || {})[r.status] = r.n;
    }
    const totalApps = Object.values(byStatus).reduce((x, y) => x + y, 0);
    const res = Object.fromEntries(o.reserved.map((r) => [r.status, r.n]));
    const tile = (ic, title, big, sub) => h("div", { class: "card" }, h("div", { class: "card-head" }, icon(ic), h("h3", { text: title })), h("div", { class: "big", text: String(big) }), sub ? h("p", { class: "muted small", text: sub }) : null);
    const statuses = ["submitted", "reviewing", "accepted", "declined", "withdrawn"];
    const posTable = h("table", { class: "data" },
      h("thead", null, h("tr", null, h("th", { text: "First choice" }), statuses.map((s) => h("th", { class: "num", text: statusText(s) })), h("th", { class: "num", text: "All" }))),
      h("tbody", null, M().positions.map((p) => {
        const row = byPos[p.key] || {};
        const all = statuses.reduce((n, s) => n + (row[s] || 0), 0);
        const pick = () => { Object.assign(A.apps, { position: p.key, profession: "", q: "", status: "", offset: 0 }); };
        const tr = h("tr", { class: "clickable" }, h("td", null, h("a", { class: "summary-role-open", href: "#/admin/applications", onclick: pick, "aria-label": `Open ${p.label} applications` }, posIcon(p.key, "s"), " ", p.label)), statuses.map((s) => h("td", { class: "num", text: String(row[s] || 0) })), h("td", { class: "num", text: String(all) }));
        tr.addEventListener("click", e => { if (e.target instanceof Element && e.target.closest("a")) return; pick(); location.hash = "#/admin/applications"; });
        return tr;
      })));
    const exportLink = (kind, text) => {
      const b = h("button", { class: "btn small", type: "button", text });
      b.addEventListener("click", () => downloadCsv(kind, b, text));
      return b;
    };
    const activity = h("div");
    const showActivity = h("button", { class: "btn small", type: "button", text: "Show recent activity" });
    showActivity.addEventListener("click", async () => {
      showActivity.disabled = true;
      try {
        const a = await api("GET", "/api/admin/audit");
        clear(activity).appendChild(h("div", { class: "table-wrap" }, h("table", { class: "data" },
          h("thead", null, h("tr", null, h("th", { text: "When" }), h("th", { text: "Who" }), h("th", { text: "What" }), h("th", { text: "Detail" }))),
          h("tbody", null, a.audit.map((r) => h("tr", null, h("td", { class: "nowrap", text: ago(r.ts) }), h("td", { text: r.actor }), h("td", { text: r.action.replace(/^site\./, "") }), h("td", { class: "small wrap", text: [r.subject, r.details].filter(Boolean).join(" ").slice(0, 160) })))))));
      } catch (err) {
        clear(activity).appendChild(errorLine(explain(err, "Recent activity could not be read.")));
      } finally {
        showActivity.disabled = false;
      }
    });
    // .45: who plans to take which profession (open applications, denied accounts left out); a row lists them.
    const profCount = Object.fromEntries((o.professions || []).map((r) => [r.profession, r.n]));
    const profMax = Math.max(1, ...Object.values(profCount));
    const profTable = h("table", { class: "data" },
      h("thead", null, h("tr", null, h("th", { text: "Profession" }), h("th", { class: "num", text: "Applicants" }), h("th", { text: "" }))),
      h("tbody", null, professionDisplayGroups(M().professions || []).flatMap(group => group.items).map((p) => {
        const n = profCount[p.key] || 0;
        const bar = h("div", { class: "bar" }, h("i"));
        bar.firstChild.style.width = `${Math.round((n / profMax) * 100)}%`;
        const pick = () => { Object.assign(A.apps, { position: "", profession: p.key, status: "open", q: "", offset: 0 }); };
        const tr = h("tr", { class: "clickable" },
          h("td", null, h("a", { class: "prof-tag", href: "#/admin/applications", onclick: pick }, h("img", { src: art(p.icon), alt: "", width: "20", height: "20" }), p.label), p.kind === "secondary" ? h("span", { class: "faint small", text: " (secondary)" }) : null),
          h("td", { class: "num", text: String(n) }),
          h("td", null, bar));
        tr.addEventListener("click", (e) => { if (e.target instanceof Element && e.target.closest("a")) return; pick(); location.hash = "#/admin/applications"; });
        return tr;
      })));
    const heatBox = h("div");
    const heatRole = h("select", { class: "narrow-select", "aria-label": "Which applications" }, h("option", { value: "", text: "Every open application" }), [...M().ballots].sort(byClassDisplayLabel).map((b) => h("option", { value: b.key, text: b.label, selected: A.heat === b.key })));
    heatRole.addEventListener("change", () => { A.heat = heatRole.value; drawHeat(heatBox); });
    clear(body);
    add(body, [
      h("p", { class: "muted small", id: "overview-seats", text: seatsStaffText(o.seats, (o.queue && o.queue.waiting) || 0) }), // .115 (item B)
      h("section", { class: "grid four" },
        tile("pos-member", "Signed up", c.users || 0, `${c.left || 0} left the server · ${c.denied || 0} denied`),
        tile("icon-apply", "Applications", totalApps, `${(byStatus.submitted || 0) + (byStatus.reviewing || 0)} open · ${byStatus.accepted || 0} accepted`),
        tile("icon-vote", "Voters", c.boardVoters || 0, `${c.boardVotes || 0} board votes · ${c.votes || 0} write-ins from ${plural(c.voters || 0, "person", "people")}`),
        tile("icon-names", "Reserved names", (res.claimed || 0) + (res.approved || 0) + (res.queued || 0) + (res.in_guild || 0), `${res.approved || 0} approved · ${res.queued || 0} queued · ${o.queue.reserved || 0} of ${o.queue.waiting || 0} waiting invites`)),
      frame("Applications by first choice", null, h("p", { class: "muted small", text: "Open a role to see that list. Denied accounts are counted here under their application status." }), h("div", { class: "table-wrap" }, posTable)),
      frame("Professions", null, h("p", { class: "muted small", text: "What the open applications plan to take on their main (optional on the form, so not everyone answered). Denied accounts are left out. Click a row to list those applications." }), h("div", { class: "table-wrap" }, profTable)),
      frame("When the applicants play", null,
        h("p", { class: "muted small", text: `Open applications, hour by hour, in your time zone (${zoneName(myZone)}). Brighter = more people online.` }),
        h("div", { class: "filters" }, h("label", { class: "field" }, h("span", { class: "sr", text: "Which applications" }), heatRole)),
        heatBox),
      frame("Downloads", null,
        h("p", { class: "muted small", text: "Spreadsheet files (CSV) of the site's six core record families: applications, board votes, write-ins, friends, reserved names and accounts. They contain people's answers and Discord ids: keep them private. The community modules, a member's curated copy (Account data controls) and the private request cases are not in these files; they have their own pages and routes." }), // .105: what the six files are, not "everything"
        h("div", { class: "btn-row" }, exportLink("applications", "Applications"), exportLink("board", "Board votes"), exportLink("votes", "Write-ins"), exportLink("friends", "Friends"), exportLink("reserved", "Reserved names"), exportLink("users", "Accounts"))),
      frame("Recent activity", null, showActivity, activity),
    ]);
    await drawHeat(heatBox);
  }
  async function drawHeat(box) {
    const role = A.heat, user = S.user, request = String(Number(box.dataset.heatRequest || 0) + 1);
    box.dataset.heatRequest = request;
    const live = () => box.isConnected && box.dataset.heatRequest === request && A.heat === role && S.user === user && S.signedIn && !S.denied;
    clear(box).appendChild(h("p", { class: "muted small", role: "status", text: "Reading availability…" }));
    let d;
    try { d = await api("GET", "/api/admin/availability?" + qs({ role }), undefined, { live }); }
    catch (error) {
      if (!live()) return;
      clear(box).appendChild(errorLine(explain(error, "Availability could not be read.")));
      // This is a user-invoked read only. It asks the server to admit the account
      // again; it never retries a save, reuses a private answer or loops on failure.
      if (error.status !== 401 && error.status !== 403) box.appendChild(h("button", { class: "btn small", type: "button", text: "Try reading availability again", onclick: () => { if (live()) drawHeat(box); } }));
      return;
    }
    if (!live()) return;
    const off = zoneOffset(myZone);
    const local = (dd, hh) => d.hours[utcHour(dd * 24 + hh, off)];
    const max = Math.max(1, ...d.hours);
    const hh2 = (x) => String(x).padStart(2, "0");
    const table = h("table", { class: "heat" },
      h("thead", null, h("tr", null, h("th", { text: "" }), Array.from({ length: 24 }, (_, hh) => h("th", { text: hh2(hh) })))),
      h("tbody", null, DAYS.map((day, dd) => h("tr", null,
        h("th", { scope: "row", title: DAY_NAMES[dd], text: day }),
        Array.from({ length: 24 }, (_, hh) => {
          const n = local(dd, hh);
          const td = h("td", { title: `${DAY_NAMES[dd]} ${hh2(hh)}:00–${hh2(hh + 1)}:00: ${n} of ${d.applications}`, text: n ? String(n) : "" });
          const f = n / max;
          td.style.background = n ? `rgba(255, ${Math.round(150 + 59 * f)}, 0, ${0.15 + 0.85 * f})` : "rgba(0, 0, 0, 0.45)";
          if (f < 0.45) td.style.color = "#e8dcc0";
          return td;
        })))));
    clear(box);
    add(box, [
      h("p", { class: "small" }, `${plural(d.applications, "application")}. Can make at least three raid evenings a week: `, h("b", { text: `NA ${d.fits.na}` }), " · ", h("b", { text: `EU ${d.fits.eu}` }), "."),
      h("div", { class: "avail-wrap" }, table),
    ]);
  }

  // ---------- CSV downloads ----------
  // The Worker hands the rows over a page at a time; the file is put together here. A cell starting with = + - @ (or a
  // tab or CR) gets a leading quote, so a spreadsheet shows it as text instead of running it as a formula.
  function csvCell(v) {
    let s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }
  async function downloadCsv(kind, button, label) {
    button.disabled = true;
    const lines = [];
    let offset = 0;
    let columns = null;
    try {
      for (;;) {
        const page = await api("GET", `/api/admin/export/${kind}?offset=${offset}`);
        if (!columns) { columns = page.columns; lines.push(columns.map(csvCell).join(",")); }
        for (const r of page.rows) lines.push(r.map(csvCell).join(","));
        button.textContent = `${label}: ${lines.length - 1} rows…`;
        if (page.next === null || page.next === undefined) break;
        offset = page.next;
      }
      const blob = new Blob(["\uFEFF" + lines.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); // a blob: link made here, so it bypasses h()'s link filter on purpose
      a.download = `olympus-${kind}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      toast(`${label}: ${lines.length - 1} rows downloaded.`, "good");
    } catch (err) {
      toast(err.message, "bad");
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  }

  // ---------- settings ----------
  const pad2 = (n) => String(n).padStart(2, "0");
  const toLocalInput = (t) => { const d = new Date(t * 1000); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  const fromLocalInput = (v) => { const t = new Date(v).getTime(); return Number.isFinite(t) ? Math.floor(t / 1000) : null; };
  async function adminSettings(body) {
    const owner = S.user, route = currentRoute();
    const settingsLive = () => S.user === owner && S.signedIn && !S.denied && S.user?.isAdmin && currentRoute() === route && app.contains(body);
    const o = await api("GET", "/api/admin/overview", undefined, { live: settingsLive });
    if (!settingsLive()) return;
    const s = o.settings;
    const namesAt = h("input", { type: "datetime-local", value: toLocalInput(s.namesOpenAt) });
    const namesPt = h("span", { class: "hint" });
    const launchAt = h("input", { type: "datetime-local", value: toLocalInput(s.launchAt) });
    const launchPt = h("span", { class: "hint" });
    const sync = () => {
      const a = fromLocalInput(namesAt.value), b = fromLocalInput(launchAt.value);
      namesPt.textContent = a ? `That is ${fmtPacific(a)} (your time: ${fmtDateTime(a)}).` : "";
      launchPt.textContent = b ? `That is ${fmtPacific(b)} (your time: ${fmtDateTime(b)}).` : "";
    };
    namesAt.addEventListener("input", sync);
    launchAt.addEventListener("input", sync);
    sync();
    const box = (checked, text, hint) => { const i = h("input", { type: "checkbox", checked }); return [i, h("label", { class: "check field" }, i, h("span", null, text, hint ? h("span", { class: "hint", text: hint }) : null))]; };
    const [confirmed, confirmedRow] = box(s.namesTimeConfirmed, "Reservation hour marked confirmed (legacy)", "Retained with the earlier reservation record. The current Blizzard announcement is shown separately; website entry and guild invite scheduling use their own settings below.");
    // CL2-175 (owner ruling of 13 Nov 2026): after Blizzard's reservation the Worker refuses new names whatever this says.
    const [namesOpen, namesOpenRow] = box(s.namesOpen, "People may enter reserved names (from the time above)", namesEntryClosed() ? "This switch no longer opens entry: the site has refused new or changed names since Blizzard's name reservation ended on 3 November 2026." : undefined);
    const [autoQueue, autoQueueRow] = box(s.autoQueue, "From the guild invite date, automatically queue approved reserved names", s.reservedQueueOnSite === false
      ? "The website queue is paused. Officers invite in game."
      : `Checked every ${SCHEDULER_MINUTES} minutes. Off: use Queue on the Reserved names tab when you are ready.`);
    const [appsOpen, appsOpenRow] = box(s.applicationsOpen, "Applications are open");
    const [votingOpen, votingOpenRow] = box(s.votingOpen, "Voting is open (the board and write-in nominations)");
    // .115 (Viktor's item A, 2 Oct 2026): the members' News page is off until an administrator switches it on here (site-news.ts)
    const [newsBox, newsRow] = box(!!s.newsOn, "News for signed-in site members", "Off: the page is hidden, no notice can be posted or changed and the figures stop; notices already posted keep their time and can still be deleted under Admin → News.");
    newsBox.id = "news-on";
    const [loginAnimation, loginAnimationRow] = box(s.loginAnimation === true, "Use the optional animated login background", "Off by default: keeps the previously approved still image. On: uses the existing client-model render, not publisher video; reduced-motion and data-saving fallbacks still apply.");
    loginAnimation.id = "login-animation";
    const [royalWrits, royalWritsRow] = box(s.royalWritsOn === true, "Show the Schedule of Royal Writs, Indulgences & Guild Services", "Off by default: hides the schedule across the site and pauses new Patron-track applications. Existing applications, receipts and constitutional reference text are preserved. Turning this on does not enable payments, Discord role dispatch, Olympus Link or any other provider action.");
    royalWrits.id = "royal-writs-on";
    const notice = h("input", { type: "text", maxlength: "300", value: s.notice || "", placeholder: "Shown at the top of every page (optional)" });
    const quietWas = new Set(s.noVote || []);
    const quiet = M().ballots.map((b) => [b, h("input", { type: "checkbox", checked: quietWas.has(b.key), "aria-label": `${b.label}: no public vote` })]);
    const quietGrid = (group) => h("div", { class: "appointed-grid" }, quiet.filter(([b]) => b.group === group).sort(([a], [b]) => byClassDisplayLabel(a, b)).map(([b, input]) =>
      h("label", { class: "check field quiet-row" }, input, h("span", { class: "small" }, posIcon(b.key, "s"), " ", b.label))));
    const settingsValues = () => ({
      namesOpenAt: fromLocalInput(namesAt.value), launchAt: fromLocalInput(launchAt.value), namesTimeConfirmed: confirmed.checked,
      namesOpen: namesOpen.checked, autoQueue: autoQueue.checked, applicationsOpen: appsOpen.checked, votingOpen: votingOpen.checked,
      newsOn: newsBox.checked, loginAnimation: loginAnimation.checked === true, royalWritsOn: royalWrits.checked === true,
      notice: notice.value, noVote: quiet.filter(([, input]) => input.checked).map(([bb]) => bb.key),
    });
    let savedSettings = settingsValues();
    const save = h("button", { class: "btn", type: "button", text: "Save settings" });
    save.addEventListener("click", async () => {
      if (!settingsLive()) return;
      const nextSettings = settingsValues();
      if (!nextSettings.namesOpenAt || !nextSettings.launchAt) return toast("Both times are needed.", "bad");
      const changes = Object.fromEntries(Object.entries(nextSettings).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(savedSettings[key])));
      save.disabled = true;
      try {
        const out = await api("PUT", "/api/admin/settings", changes, { live: settingsLive });
        if (!settingsLive()) return;
        S.settings = out.settings;
        savedSettings = nextSettings;
        toast("Settings saved.", "good");
      } catch (err) {
        if (!settingsLive()) return;
        toast(err.message, "bad");
      } finally { save.disabled = false; }
    });
    clear(body);
    add(body, frame("Settings", null,
      h("label", {class:"field"}, h("span", {class:"lab", text:"Public server ruleset"}),
        h("input", {id:"public-ruleset", type:"text", value:M().ruleset?.phase === "public_direction" ? "PVE - Alliance" : rulesetIdentity(), readonly:true})),
      h("p", {class:"muted small"}, "The announced default is PvE · Alliance. Public copy does not activate native roles or change launch guards. ", h("a", {href:"#/admin/ruleset-publication", text:"Review ruleset publication"})),
      h("div", { class: "grid two" },
        h("label", { class: "field" }, h("span", { class: "lab", text: "Website name entry threshold" }), namesAt, namesPt),
        h("label", { class: "field" }, h("span", { class: "lab", text: "Guild invite scheduling threshold" }), launchAt, launchPt)),
      h("p", { class: "muted small", text: "Times are entered in your own time zone; the line under each shows the Pacific time Blizzard announces in." }),
      confirmedRow, namesOpenRow, autoQueueRow, appsOpenRow, votingOpenRow, newsRow, loginAnimationRow, royalWritsRow,
      h("label", { class: "field" }, h("span", { class: "lab", text: "Notice" }), notice),
      h("p", { class: "muted small" }, "Appointed holders have their own page: ", h("a", { href: "#/admin/appointments", text: "Admin → Appointed roles" }), "."),
      h("div", { class: "rule" }),
      h("h3", { text: "Roles without a public vote" }),
      h("p", { class: "muted small", text: "These controls govern visibility and voting on historical records; they do not reopen reserved applications. Leader, High Council and Officer Corps seats remain appointment-only, with no first-choice or backup applications. Existing applications, votes, nominations and their original consent restrictions are preserved. A ticked role has no public board or write-ins; any retained application stays with leadership. Changing this setting never appoints a holder or supplies new publication consent." }),
      h("div", { class: "group-label", text: "Leadership" }), quietGrid("leadership"),
      h("div", { class: "group-label", text: "Class leads" }), quietGrid("class"),
      h("div", { class: "btn-row mt" }, save)));
    // The server independently admits the current application owner/session/standing.
    if (S.user?.id === "472099715253796864") {
      const registrationNote = h("p", { class: "muted small", text: "Add the optional member profile command to this server. Existing commands are preserved." });
      let registrationKnown = false, registrationHeld = false;
      const runRegistration = async method => {
        if (!settingsLive()) return;
        if (method === "POST") registrationHeld = true;
        registerProfile.disabled = true; checkProfile.disabled = true;
        try {
          const result = await api(method, "/api/admin/discord/profile-command", method === "POST" ? { confirm: true } : undefined, { live: settingsLive });
          if (!settingsLive()) return;
          registrationKnown = result.registered === true;
          registrationNote.textContent = registrationKnown ? (result.otherCommandsPreserved === true
            ? "/olympus-profile is registered and its definition was checked. The before/after comparison confirmed other commands were preserved."
            : "/olympus-profile is registered and its current definition was checked.")
            : registrationHeld ? "The command is absent and an earlier attempt needs review. Nothing was sent again."
            : "The command is absent. Register adds only /olympus-profile if no earlier attempt needs review.";
        } catch (err) {
          if (!settingsLive()) return;
          registrationNote.textContent = err.message;
        } finally {
          if (settingsLive()) { checkProfile.disabled = false; registerProfile.disabled = registrationKnown || registrationHeld; }
        }
      };
      const registerProfile = h("button", { class: "btn", text: "Register /olympus-profile", onclick() { runRegistration("POST"); } });
      const checkProfile = h("button", { class: "btn secondary", text: "Check registration", onclick() { runRegistration("GET"); } });
      add(body, frame("Discord profile command", null, registrationNote, h("div", { class: "btn-row" }, registerProfile, checkProfile)));
    }
    const intents = o.discordIntentOperations;
    if (intents && intents.applicationId === "1550176895671341076") add(body, frame("Discord member access & annual renewal", null,
      kv([["Application", intents.applicationId], ["Support request", "#" + intents.supportTicket], ["Required intent", intents.requiredIntent], ["Renewal review before", intents.reviewBefore], ["Responsible owner", "Application owner / guild administrators"]]),
      h("p", { text: intents.permittedUse }),
      h("p", { class: "muted small", text: "Server Members was observed enabled after a portal reload on 23 October 2026. This operational record is not a live entitlement check. Presence, message content, a Gateway connection and a persistent member mirror are not required. Reapply annually and review before 23 October 2027." }),
      h("a", { class: "btn small", href: "https://discord.com/developers/applications/1550176895671341076/bot", target: "_blank", rel: "noopener noreferrer", text: "Review application intent settings" })));
    const bnetPanel = await bnetSwitchFrame(settingsLive);
    if (!settingsLive()) return;
    const leadershipPanel = await leadershipFrame(settingsLive);
    if (!settingsLive()) return;
    add(body, [bnetPanel, leadershipPanel, await betaResetFrame(body)]); // .114
  }
  /** CL2-014 (Evergreen 12 Nov 2026): Appointed roles moved out of Settings onto their own page with their own Save. The
   * PUT carries only the appointment map and the two consent ticks, as the Settings save sent them before. */
  async function adminAppointments(body) {
    const owner = S.user, route = currentRoute();
    const appointmentsLive = () => S.user === owner && S.signedIn && !S.denied && S.user?.isAdmin && currentRoute() === route && app.contains(body);
    const o = await api("GET", "/api/admin/overview", undefined, { live: appointmentsLive });
    if (!appointmentsLive()) return;
    const s = o.settings;
    const box = (checked, text, hint) => { const i = h("input", { type: "checkbox", checked }); return [i, h("label", { class: "check field" }, i, h("span", null, text, hint ? h("span", { class: "hint", text: hint }) : null))]; };
    const was = s.appointed || {};
    // The Treasury gate also admits the older records co_gm and treasurer of the same two seats (TREASURY_APPOINTMENT_SEATS
    // in site-treasury-access.ts); the label says so, because saving a holder there opens the plan for that holder. The
    // historical rank_treasurer record opens nothing, as on dfca7a2 (14 Nov 2026), and keeps its plain alias label.
    const TREASURY_SEAT_ALIASES1112 = ["co_gm", "treasurer"];
    const appointmentKind = office => {
      if (office.key === "office_19" || office.key === "office_86") return "Treasury-plan access seat"; // CL2-091 (owner ruling, 13 Nov 2026)
      if (office.group === "native") return `Native rank display · Rank ${office.nativeRankOrdinal}`;
      if (TREASURY_SEAT_ALIASES1112.includes(office.key)) return (office.group === "leadership" ? "Leadership display alias" : "Historical display alias") + " · opens the Treasury plan";
      if (office.aliasOf) return office.group === "leadership" ? "Leadership display alias" : "Historical display alias";
      if (office.group === "class") return "Class lead appointment";
      return office.group === "office" ? "Office record" : "Leadership appointment";
    };
    const appointmentTitle = office => `${office.label} — ${appointmentKind(office)} (${office.key})`;
    // CL2-015 (Evergreen 12 Nov 2026): the field keeps the stored value (a <@id> pointer or a typed name), and a holder line
    // beside it says who that is. Website accounts come from the staff-only overview answer (the same names and avatar
    // every admin list shows); a pointer without a website profile can be checked with the existing exact-ID search.
    const accounts = new Map((Array.isArray(o.appointedAccounts) ? o.appointedAccounts : []).filter(a => a && typeof a.id === "string").map(a => [a.id, a]));
    const picked = new Map(), holderChips = new Map();
    const pointerId = value => appointmentPointer(value) ? value.slice(2, -1) : null;
    const lookUpHolder = async (key, id, button) => {
      button.disabled = true;
      try {
        const res = await api("GET", "/api/search?purpose=appointment&q=" + encodeURIComponent(`<@${id}>`), undefined, { live: appointmentsLive });
        if (!appointmentsLive()) return;
        const found = (res && Array.isArray(res.results) ? res.results : []).find(r => r && r.id === id);
        if (found) { accounts.set(id, found); drawHolder(key, `<@${id}>`); }
        else { button.disabled = false; button.textContent = res && res.unavailable ? "Discord search unavailable; try again" : "Not found in the Discord server"; }
      } catch (err) { if (appointmentsLive()) { button.disabled = false; button.textContent = "Look-up failed; try again"; } }
    };
    function drawHolder(key, value) {
      const chip = holderChips.get(key);
      if (!chip) return;
      clear(chip);
      const id = pointerId(value);
      if (!value) { add(chip, h("span", { class: "muted", text: "No holder recorded." })); return; }
      if (!id) { add(chip, [h("img", { class: "av", src: art("icon-names"), alt: "", width: "24", height: "24" }), h("span", { text: value === "Name withheld" ? "Name withheld (anonymous marker)" : `${value} (typed name, no Discord account)` })]); return; }
      const person = picked.get(key) || accounts.get(id);
      if (person) { add(chip, [discordAvatar(person, { class: "av", width: "24", height: "24", loading: "lazy" }), h("span", { text: discordIdentity(person) || person.shown || person.label || id }), h("span", { class: "faint", text: ` · ${id}` })]); return; }
      const look = h("button", { class: "btn small", type: "button", text: "Look up this Discord account" });
      look.addEventListener("click", () => { if (appointmentsLive()) lookUpHolder(key, id, look); });
      add(chip, [discordAvatar(null, { class: "av", width: "24", height: "24" }), h("span", { text: `Discord account ${id} (no website profile)` }), look]);
    }
    for (const office of (M().appointments || M().ballots)) holderChips.set(office.key, h("p", { class: "appointed-holder small", "data-appointed-holder": office.key, "aria-live": "polite" }));
    const appointed = (M().appointments || M().ballots).map((b) => [b, h("input", { id: `appointed-holder-${b.key}`, type: "text", maxlength: "40", value: Object.prototype.hasOwnProperty.call(was, b.key) ? was[b.key] : "", placeholder: "Open", autocomplete: "off", "aria-label": `${appointmentTitle(b)}: appointed to`, "aria-describedby": `appointed-status-${b.key}` })]);
    const associationStatus = new Map(appointed.map(([office]) => [office.key, h("span", { id: `appointed-status-${office.key}`, class: "hint", role: "status", "data-appointment-status": office.key })]));
    for (const [b, input] of appointed) {
      const status = associationStatus.get(b.key);
      if (!status) continue;
      const edit = () => { status.textContent = appointmentPointer(input.value.trim()) ? "Use account search to check current association eligibility. Save checks the selected account again." : ""; drawHolder(b.key, input.value.trim()); };
      input.addEventListener("input", () => { picked.delete(b.key); edit(); }); edit();
    }
    const appointedRow = ([b, input]) =>
      h("div", { class: "field appointed-row", "data-appointment-field203": b.key }, h("label", { for: input.id }, h("span", { class: "lab small" }, posIcon(b.key, "s"), h("span", { text: appointmentTitle(b) }), officeBadge199(b)), input), holderChips.get(b.key),
        b.councilSeat ? h("p", {class:"small muted role-reporting218",text:b.ministry + " · Council portfolio: " + b.councilSeat}) : null,
        picker({ label: `${appointmentTitle(b)}: associate Discord account`, placeholder: "Search Discord by name or user ID…", allowTyped: false, allowSelf: true, appointmentOnly: true,
          onPick: person => { input.value = `<@${person.key}>`; picked.set(b.key, { id: person.key, label: person.label, shown: person.shown, avatarUrl: person.avatarUrl }); drawHolder(b.key, input.value); namesOk.checked = false; characterPublication.checked = false; associationStatus.get(b.key).textContent = `${person.label}: eligible for association at the last check. Save checks again; review both consent boxes.`; } }),
        associationStatus.get(b.key));
    const displayedAppointments = [...appointed].sort(([a], [b]) => byClassDisplayLabel(a, b));
    const appointedGrid = group => h("div", { class: "appointed-grid" }, displayedAppointments.filter(([b]) => b.group === group).map(appointedRow));
    const appointmentDirectory203 = roleDirectory203();
    // Evergreen 12 Nov 2026 (CL2-034): the admin appointment families sit under the same six catalogue groups as /#/roles.
    const appointmentCatalogue1112 = catalogGroups1112(appointmentDirectory203);
    const appointmentFamily203 = family => {
      const rows = displayedAppointments.filter(([office]) => family.sourceKeys.includes(office.key));
      return rows.length ? h("details", {class:"appointment-family203", "data-appointment-family203":family.key},
        h("summary", null,h("span",{text:family.label}),h("span",{class:"badge muted",text:`${rows.length} separate display ${rows.length === 1 ? "record" : "records"}`})),
        h("div",{class:"appointed-grid"},rows.map(appointedRow))) : null;
    };
    const appointmentControls203 = appointmentDirectory203 ? (appointmentCatalogue1112
      ? appointmentCatalogue1112.map(group => h("section", {"data-catalog-group":group.key}, h("h3", {class:"group-label",text:group.label}), group.families.map(appointmentFamily203)))
      : [...appointmentDirectory203.families].sort(compareCouncilFamilies228(councilFamilyOrder228(appointmentDirectory203))).map(appointmentFamily203)) : [h("p",{class:"muted small",text:"Family grouping is unavailable. The original scoped controls below remain unchanged."}),
      h("div",{class:"group-label",text:"Leadership"}),appointedGrid("leadership"),h("div",{class:"group-label",text:"Class leads"}),appointedGrid("class"),
      h("details",{class:"mt"},h("summary",{text:"Ten native rank display assignments"}),appointedGrid("native")),
      h("details",{class:"mt"},h("summary",{text:"All 103 extended offices and historical aliases"}),appointedGrid("office"))];
    // .115 (Viktor's item C, 2 Oct 2026): a name is typed only after that person agreed; the Worker refuses a new or changed
    // name without this tick (400 confirm_names, shown in words). Each save asks again: the box is cleared after it.
    const [namesOk, namesOkRow] = box(false, "Each person I name has agreed to be named on the signed-in guild site and in account settings. A valid existing account session can still view settings after leaving the server or being denied.");
    namesOk.id = "appointed-names-ok";
    const [characterPublication, characterPublicationRow] = box(false, "Each associated officeholder agreed to show their Discord name, username and current verified characters to guild members and site administrators", "This includes verified characters not listed in the directory. An account without a current website profile publishes its Discord name only. A current Broadcaster association permits Stream Shield; a current Lead Correspondent association permits Town Crier editing. These actions require their separate account and privacy checks. Other display associations grant no action authority; none changes native ranks, Discord roles, bank access or signing authority.");
    characterPublication.id = "appointed-characters-ok";
    // CL2-122: a refusal is shown beside the box it concerns, and focus moves to that box.
    const namesOkError = h("p", { class: "err small", id: "appointed-names-ok-error", role: "alert", hidden: true });
    const characterPublicationError = h("p", { class: "err small", id: "appointed-characters-ok-error", role: "alert", hidden: true });
    namesOk.setAttribute("aria-describedby", namesOkError.id); characterPublication.setAttribute("aria-describedby", characterPublicationError.id);
    const clearConsentErrors = () => { for (const node of [namesOkError, characterPublicationError]) { node.hidden = true; node.textContent = ""; } };
    const appointmentValues = () => Object.fromEntries(appointed.map(([office, input]) => [office.key, input.value.trim()]).filter(([, who]) => who));
    let savedAppointments = JSON.stringify(appointmentValues());
    const save = h("button", { class: "btn", type: "button", text: "Save appointed roles" });
    save.addEventListener("click", async () => {
      if (!appointmentsLive()) return;
      clearConsentErrors();
      const nextAppointments = appointmentValues();
      const appointmentSnapshot = JSON.stringify(nextAppointments);
      if (appointmentSnapshot === savedAppointments && !characterPublication.checked) { toast("Nothing changed."); return; }
      save.disabled = true;
      try {
        const out = await api("PUT", "/api/admin/settings", { appointed: nextAppointments, namesConfirmed: namesOk.checked, appointedCharactersConfirmed: characterPublication.checked }, { live: appointmentsLive });
        if (!appointmentsLive()) return;
        S.settings = out.settings;
        savedAppointments = appointmentSnapshot;
        namesOk.checked = false;
        characterPublication.checked = false;
        toast("Appointed roles saved.", "good");
      } catch (err) {
        if (!appointmentsLive()) return;
        const code = err.data && err.data.error;
        const role = code === "appointed_account_unavailable" && err.data.role;
        if (code === "confirm_names" || code === "confirm_appointed_characters") {
          const [field, line] = code === "confirm_names" ? [namesOk, namesOkError] : [characterPublication, characterPublicationError];
          line.textContent = err.message; line.hidden = false; field.focus();
          return;
        }
        if (associationStatus.has(role)) {
          associationStatus.get(role).textContent = err.message;
          characterPublication.checked = false;
          appointed.find(([bb]) => bb.key === role)[1].focus();
          return;
        }
        toast(err.message, "bad");
      } finally { save.disabled = false; }
    });
    clear(body);
    add(body, frame("Appointed roles", null,
      h("p", { class: "muted small", text: "A role with a name here has an appointment display record. Its historical voting board and write-ins close while the appointment is recorded; prior votes and nominations are preserved. Clearing the holder can restore historical board visibility, but Leader, High Council and Officer Corps applications remain closed. An empty field is not an application vacancy." }),
      h("p", { class: "muted small", text: "Every office and rank below has a Discord name or exact user ID selector. Search and Save check current server membership and account standing. A website sign-in, character link or roster confirmation is not required to associate a current Discord member. These website records do not change Discord roles, native ranks, bank access or signing authority. Existing ballot roles remain closed while appointed; extended offices are separate records." }),
      h("p", { class: "muted small", text: "The Co-Guild Master seat (office_19) and the Lord High Treasurer seat (office_86) open the officer Treasury plan. The older records of the same two seats (co_gm and treasurer) open it too. A holder recorded on any of these four with a current published Discord account association qualifies. No other appointment record opens it. That includes the historical Treasurer rank record (rank_treasurer)." }),
      h("p", { class: "muted small appointment-scope228", text: "Separate offices, aliases, regions, classes and ranks each keep their own display record." }),
      appointmentControls203,
      namesOkRow, namesOkError,
      characterPublicationRow, characterPublicationError,
      h("p", { class: "muted small", text: "To remove a name on request, type Name withheld to keep an anonymous appointment marker, or clear the display record. Reserved applications remain closed in either case." }),
      h("div", { class: "btn-row mt" }, save)));
  }
  const kv = (pairs) => h("dl", { class: "kv" }, pairs.map(([k, v]) => [h("dt", { text: k }), h("dd", { text: v })]));
  /** .114: the Battle.net sign-in switch (the Worker's bnet-switch.ts). It cannot be switched on before the policy describes the login. */
  async function bnetSwitchFrame(settingsCurrent) {
    const owner = S.user, route = currentRoute();
    const current = () => settingsCurrent() && S.user === owner && S.signedIn && !S.denied && S.user?.isAdmin && currentRoute() === route;
    let st;
    try { st = await api("GET", "/api/admin/bnet-switch", undefined, { live: current }); } catch (e) { return current() ? frame("Battle.net sign-in", null, h("p", { class: "err small", text: explain(e, "The switch could not be read.") })) : null; }
    if (!current()) return null;
    if (!st.effective) {
      if (st.enableRequested !== true) return null;
      const status = h("p", { class: "small", role: "status", text: "A future enable request is recorded. Collection stays OFF in this release." });
      const withdraw = h("button", { class: "btn small", type: "button", text: "Withdraw recorded request" });
      const panel = frame("Battle.net request", h("span", { class: "badge muted", text: "collection off" }), status, withdraw);
      const live = () => current() && app.contains(panel);
      withdraw.addEventListener("click", async () => {
        if (!live() || withdraw.disabled) return;
        withdraw.disabled = true;
        try { const out = await api("PUT", "/api/admin/bnet-switch", { on: false }, { live }); if (out?.ok !== true || out.state?.enableRequested !== false || out.state?.effective !== false) throw new ApiError(200, { error: "unreadable_answer" }); if (live()) status.textContent = "The recorded request was withdrawn. Collection remains OFF."; }
        catch (error) { if (live()) { status.textContent = explain(error, "Withdrawal is unconfirmed; read the current status before acting again."); withdraw.disabled = false; } }
      });
      return panel;
    } // No dormant enable control is exposed.
    const reason = "Enable records a request only. Collection stays OFF until a reviewed same-version ON policy, suitable Forever API and recovery plan are released.";
    const locked = false; // a switch that is somehow on can always be turned off
    const box = h("input", { type: "checkbox", checked: st.enableRequested, disabled: locked, id: "bnet-switch" });
    const save = h("button", { class: "btn small", type: "button", text: "Save", disabled: locked });
    save.addEventListener("click", async () => {
      if (!current()) return;
      const on = box.checked;
      if (on && !(await confirmBox("Request future Battle.net enablement?", "This records an enable request only. It cannot turn collection on in the current OFF release.", "Record request", { typeToConfirm: "ENABLE" }))) { box.checked = st.enableRequested; return; }
      save.disabled = true;
      try {
        await api("PUT", "/api/admin/bnet-switch", on ? { on, confirm: "ENABLE" } : { on }, { live: current });
        if (!current()) return;
        st.enableRequested = on;
        toast(on ? "Enable request recorded; collection remains off." : "Battle.net sign-in paused.", "good");
      } catch (err) { if (current()) { box.checked = st.enableRequested; toast(explain(err), "bad"); } } finally { save.disabled = locked; }
    });
    return frame("Battle.net sign-in", h("span", { class: "badge " + (st.effective ? "green" : "muted"), text: st.effective ? "on" : "off" }),
      h("p", { class: "muted small", text: "The optional connector stays in its released OFF profile. Pausing is immediate; a reviewed policy release is needed to change the static OFF/ON profile. Legacy-data cleanup continues while off. Local unlink is separate from removing a connection in Discord." }),
      kv([["Client credentials", st.configured ? "present" : "missing"], ["Privacy policy describes it", st.policyReady ? "yes" : "no"], ["Last changed", st.changedAt ? fmtDateTime(st.changedAt) : "never"]]),
      h("label", { class: "check field", for: "bnet-switch" }, box, h("span", null, "Request future enablement (uncheck to pause)", reason ? h("span", { class: "hint", text: reason }) : null)),
      h("div", { class: "btn-row" }, save));
  }
  /** .114: the Olympus I-X leadership directory (the Worker's site-leadership.ts). Names only; a listing grants nothing. */
  async function leadershipFrame(settingsCurrent = () => true) {
    const owner = S.user, route = currentRoute();
    const current = () => settingsCurrent() && S.user === owner && S.signedIn && !S.denied && !!S.user?.isAdmin && currentRoute() === route;
    let data;
    try { data = await api("GET", "/api/admin/leadership", undefined, { live: current }); }
    catch (e) { return current() ? frame("OLYMPUS PRIME / Olympus II–X leadership", null, h("p", { class: "err small", text: explain(e, "The directory could not be read.") })) : null; }
    if (!current()) return null;
    if (!data || !Array.isArray(data.guilds) || data.guilds.length !== 10 || data.guilds.some(g => !g || typeof g.name !== "string" || typeof g.gm !== "string" || !Array.isArray(g.officers) || g.officers.length > 12 || g.officers.some(name => typeof name !== "string"))) return frame("OLYMPUS PRIME / Olympus II–X leadership", null, h("p", { class: "err small", text: "The directory answer could not be read. No names were changed." }));
    const rows = data.guilds.map((g, i) => ({
      g,
      gm: h("input", { type: "text", maxlength: "40", value: g.gm, placeholder: "Not listed", autocomplete: "off", id: `lead-gm-${i}`, "aria-label": `${guildDisplayName229(g.name)}: Guild Master` }),
      officers: h("textarea", { rows: "3", maxlength: "600", value: g.officers.join("\n"), id: `lead-off-${i}`, "aria-label": `${guildDisplayName229(g.name)}: officers, one per line` }),
    }));
    // .197: exact account pointers use separate publication consent and a session-bound row revision; typed labels remain unverified.
    const namesOk = h("input", { type: "checkbox", id: "lead-names-ok" });
    const identitiesOk = h("input", {type:"checkbox",id:"lead-identities-ok"});
    const save = h("button", { class: "btn", type: "button", text: "Save the directory" });
    let panel = null, busy = false;
    const live = () => current() && !!panel && app.contains(panel);
    const sync = () => { if (panel) for (const input of panel.querySelectorAll("input, textarea, button")) input.disabled = busy; };
    const invalidate = () => { namesOk.checked = identitiesOk.checked = false; };
    const selectedName = person => {
      if (!person || person.kind !== "discord" || typeof person.key !== "string" || !/^[1-9][0-9]{16,19}$/.test(person.key)) return null;
      return `<@${person.key}>`;
    };
    const chooseName = (row, officer) => picker({ label: `${guildDisplayName229(row.g.name)}: ${officer ? "associate officer account" : "associate Guild Master account"}`, placeholder: "Find a Discord display name…", allowTyped: false, allowSelf: true, appointmentOnly: true, isCurrent: () => live() && !busy,
      onPick: person => {
        if (!live() || busy) return;
        const name = selectedName(person);
        if (!name) { toast("That result has no eligible account reference. Use a current qualified Discord result, or enter an agreed legacy label.", "bad"); return; }
        if (officer) {
          const names = row.officers.value.split("\n").map(value => value.trim()).filter(Boolean);
          if (names.includes(name)) { invalidate(); return; }
          if (names.length >= 12) { toast("This guild already lists twelve officers. Remove a name before adding another.", "bad"); return; }
          row.officers.value = [...names, name].join("\n");
        } else row.gm.value = name;
        invalidate();
      } });
    for (const row of rows) { row.gm.addEventListener("input", invalidate); row.officers.addEventListener("input", invalidate); }
    save.addEventListener("click", async () => {
      if (!live() || busy) return;
      const sent = { guilds: rows.map(r => ({ gm: r.gm.value.trim(), officers: r.officers.value.split("\n").map(x => x.trim()).filter(Boolean) })), namesConfirmed: namesOk.checked, expectedRevision:data.revision,leadershipIdentitiesConfirmed:identitiesOk.checked };
      busy = true; sync();
      try {
        const out = await api("PUT", "/api/admin/leadership", sent, { live });
        if (!live()) return;
        if (!out || out.ok !== true || !Array.isArray(out.guilds) || out.guilds.length !== 10) throw new ApiError(200, { error: "unreadable_answer" });
        data = out; namesOk.checked = identitiesOk.checked = false;
        toast("Directory saved. Account associations are rechecked when members read them.", "good");
      } catch (err) { if (live()) toast(explain(err), "bad"); }
      finally { busy = false; if (live()) sync(); }
    });
    panel = frame("OLYMPUS PRIME / Olympus II–X leadership", null,
      h("p", { class: "muted small", text: "The Guild Master and officers of each Olympus guild, as guild members and site administrators see them under Community → Leadership. Separate from the OLYMPUS PRIME staff channels and from the appointed roles above. A listing is a record only: it gives no powers in the bot, on this site or in Discord (the Council roles in Discord are given by hand). Up to twelve officers per guild, one per line." }),
      h("p", { class: "muted small", text: "Discord search associates an eligible account with this exact guild and seat. Saving and later display recheck its current account and standing. A typed name remains a staff-entered, unverified label. Neither form proves a game character or grants any permission." }),
      h("div", { class: "grid two" }, rows.map(r => h("div", { class: "card" },
        h("h3", { text: guildDisplayName229(r.g.name) }),
        h("label", { class: "field" }, h("span", { class: "lab", text: "Guild Master" }), r.gm), chooseName(r, false),
        h("label", { class: "field" }, h("span", { class: "lab", text: "Officers" }), r.officers), chooseName(r, true)))),
      h("label", { class: "check field", for: "lead-names-ok" }, namesOk, h("span", { text: "Each person listed here agreed to be listed. Guild members and site administrators can read the directory." })),
      h("label",{class:"check field",for:"lead-identities-ok"},identitiesOk,h("span",{text:"Each associated account holder agreed to publication of their current Discord label in this exact guild and seat. This listing gives no authority."})),
      h("p", { class: "muted small", text: "To remove a name on request, clear it or type Name withheld in its place." }),
      h("div", { class: "btn-row mt" }, save));
    return panel;
  }
  /** Fixed owner-approved member/rank reset. Only a fresh private preview can arm its immutable policy. */
  async function betaResetFrame(settingsBody) {
    let st;
    try { st = await api("GET", "/api/admin/beta-role-reset"); } catch (e) { return frame("Beta member and rank reset", null, h("p", { class: "err small", text: explain(e, "The reset status could not be read.") })); }
    const roleIds = ["1552077551839617104","1558657538960916490","1557496182966587453","1557495772453281853","1557496796949909575","1557496812196208640","1557498239656136764","1557498252994285568","1557498673926242385","1557498969310101576","1557499139099590747","1557499286965719050"];
    const exactRoles = ids => Array.isArray(ids) && ids.length === roleIds.length && ids.every((id,i) => id === roleIds[i]);
    const states = { before_cutoff: "Before the cutoff", inactive: "Removals inactive", discovering: "Discovering assignments", draining: "Removing known assignments", held: "Needs review", awaiting_new_source: "Awaiting new source", retired_awaiting_drain: "Policy retired; unresolved work retained" };
    if (st && st.inventoryKnown === false && st.phase === "held" && st.cutoff === 1792688400 && st.epoch === "olympus-beta-2026-10-22" && exactRoles(st.roleIds) &&
      st.canArm === false && st.canRetire === false && st.removalsActive === false && st.finalCompletion === false && st.roleReuseReady === false && st.discovery && st.removals &&
      [st.discovery.currentPassScanned,st.discovery.completedPasses,st.removals.pending,st.removals.held,st.removals.unknown,st.removals.settledOperations].every(v => v === null) &&
      [st.removals.unresolvedGrantCustody,st.removals.unresolvedOtherRoleCustody].every(n => Number.isSafeInteger(n) && n >= 0)) {
      const refreshHeld = h("button", { class: "btn small", type: "button", text: "Refresh reset status" });
      const heldPanel = frame("Beta member and rank reset", h("span", { class: "badge", text: "Needs review" }),
        h("p", { text: "Reset progress is unavailable: configuration or policy reads may be unavailable, or the retained policy may be malformed or not yet applicable. Existing work is held; unavailable counts do not mean there is no unresolved work." }),
        h("p", { text: "Cutoff: 22 October 2026, 17:00 UTC (noon CDT). This is the start of the reset, not an instant finish." }),
        h("p", { class: "muted small", text: "After the cutoff, old beta verification cannot grant these roles, even while removals are inactive. A reviewed full-release source and fresh verification are required before reusing them." }),
        h("p", { text: "Scope: both Guild Member roles and all ten Olympus Rank roles, including empty roles. Manual leadership, Council, Developer, server moderators, website appointments and the leadership directory stay." }),
        h("p", { class: "muted small", text: "Known progress is not the full server total. A clean pass means awaiting the new source, not permanent completion." }),
        kv([["Unresolved earlier grants", String(st.removals.unresolvedGrantCustody)], ["Unresolved role removal custody", String(st.removals.unresolvedOtherRoleCustody)]]),
        h("p", { class: "muted small", text: "Arming and retirement are unavailable. Refresh status or have an owner review the retained policy. Role reuse remains held." }),
        h("div", { class: "btn-row" }, h("button", { class: "btn", type: "button", text: "Arm member and rank reset", disabled: true }), h("button", { class: "btn small", type: "button", text: "Retire reset policy", disabled: true }), refreshHeld));
      refreshHeld.addEventListener("click", () => { if (document.body.contains(heldPanel) && settingsBody.contains(heldPanel) && currentRoute() === "admin/settings" && S.signedIn && !S.denied && S.user?.isAdmin) adminSettings(settingsBody); });
      return heldPanel;
    }
    const valid = st && typeof st === "object" && st.cutoff === 1792688400 && st.epoch === "olympus-beta-2026-10-22" && Object.hasOwn(states, st.phase) &&
      exactRoles(st.roleIds) && [st.canArm,st.policyArmed,st.removalsActive].every(v => typeof v === "boolean") &&
      st.discovery && st.removals && (st.discoveryKnown === false ? st.discovery.currentPassScanned === null && st.discovery.completedPasses === null : [st.discovery.currentPassScanned,st.discovery.completedPasses].every(n => Number.isSafeInteger(n) && n >= 0)) &&
      [st.removals.pending, st.removals.held, st.removals.unknown, st.removals.settledOperations,st.removals.unresolvedGrantCustody,st.removals.unresolvedOtherRoleCustody].every(n => Number.isSafeInteger(n) && n >= 0);
    if (!valid) return frame("Beta member and rank reset", null, h("p", { class: "err", text: "The reset preview could not be verified. Refresh the page before continuing." }));
    const f = st.form, validForm = f && typeof f === "object" && Object.keys(f).sort().join(',') === "expiresAt,formNonce,token" &&
      Number.isSafeInteger(f.expiresAt) && f.expiresAt > nowSec() && f.expiresAt <= nowSec()+300 && f.expiresAt <= st.cutoff &&
      typeof f.formNonce === "string" && /^[0-9a-f]{32}$/.test(f.formNonce) && typeof f.token === "string" && /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(f.token);
    const arm = h("button", { class: "btn", type: "button", text: "Arm member and rank reset", disabled: !st.canArm || !validForm });
    const refresh = h("button", { class: "btn small", type: "button", text: "Refresh reset status" });
    const retention = st.retention, rf = st.retentionForm;
    const retentionValid = retention && retention.cutoff === st.cutoff && typeof retention.confirmed === "boolean" && typeof retention.canConfirm === "boolean" && retention.removalCompletion === false &&
      ["absent","held","legacy","cutoff_anchor"].includes(retention.evidence) && (retention.confirmedCutoff === null || Number.isSafeInteger(retention.confirmedCutoff) && retention.confirmedCutoff > 0) && retention.confirmed === (retention.confirmedCutoff !== null) &&
      (["legacy","cutoff_anchor"].includes(retention.evidence) === retention.confirmed) && (retention.evidence !== "cutoff_anchor" || retention.confirmedCutoff === st.cutoff) &&
      (!retention.canConfirm || nowSec() >= st.cutoff && (retention.evidence === "absent" || retention.evidence === "legacy" && retention.confirmedCutoff === st.cutoff));
    const retentionFormValid = rf && Object.keys(rf).sort().join(',') === "expiresAt,formNonce,token" && Number.isSafeInteger(rf.expiresAt) && rf.expiresAt > nowSec() && rf.expiresAt <= nowSec()+300 &&
      typeof rf.formNonce === "string" && /^[0-9a-f]{32}$/.test(rf.formNonce) && typeof rf.token === "string" && /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(rf.token);
    const confirmCutoff = h("button", { class: "btn small", type: "button", text: "Confirm cutoff for retention", disabled: !retentionValid || !retention.canConfirm || !retentionFormValid });
    const tf = st.retireForm, retirementValid = typeof st.policyRetired === "boolean" && typeof st.canRetire === "boolean" &&
      (st.policyRetired ? st.phase === "retired_awaiting_drain" && !st.policyArmed && !st.removalsActive && !st.canArm && !st.canRetire && Number.isSafeInteger(st.retiredAt) && st.retiredAt >= st.cutoff && st.retiredAt <= nowSec()+5 : st.retiredAt === null && st.phase !== "retired_awaiting_drain") && st.finalCompletion === false && st.roleReuseReady === false;
    const retireFormValid = retirementValid && st.canRetire && st.policyArmed && !st.policyRetired && nowSec() >= st.cutoff && tf &&
      Object.keys(tf).sort().join(',') === "expiresAt,formNonce,token" && Number.isSafeInteger(tf.expiresAt) && tf.expiresAt > nowSec() && tf.expiresAt <= nowSec()+300 &&
      typeof tf.formNonce === "string" && /^[0-9a-f]{32}$/.test(tf.formNonce) && typeof tf.token === "string" && /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(tf.token);
    const retire = h("button", { class: "btn small danger", type: "button", text: "Retire reset policy", disabled: !retireFormValid });
    let panel, busy = false;
    const attached = () => panel && document.body.contains(panel) && settingsBody.contains(panel) && currentRoute() === "admin/settings" && S.signedIn && !S.denied && S.user?.isAdmin;
    refresh.addEventListener("click", () => { if (attached() && !busy) adminSettings(settingsBody); });
    arm.addEventListener("click", async () => {
      if (!attached() || busy || arm.disabled || !validForm || f.expiresAt <= nowSec()) return;
      busy = true; arm.disabled = true;
      const accepted = await confirmBox("Arm the member and rank reset?", "At 22 October 2026, 17:00 UTC (noon CDT), the reset will remove the two Guild Member roles and all ten Olympus Rank roles when removals are active. Manual leadership, Council, Developer, moderators and website appointments stay. Discovery and removals take time.", "Arm reset");
      if (!attached()) return;
      if (f.expiresAt <= nowSec()) { busy = false; return; }
      if (!accepted) { busy = false; arm.disabled = false; return; }
      try {
        const out = await api("POST", "/api/admin/beta-role-reset/arm", { form: f });
        if (!out || out.ok !== true || out.policyArmed !== true || typeof out.removalsEnabled !== "boolean" || out.cutoff !== st.cutoff || !exactRoles(out.roleIds)) throw new Error("The arming outcome is unconfirmed. Refresh status before any further action.");
        if (attached()) toast("Reset policy armed. Check the removal state below.", "good");
      }
      catch (err) { if (attached()) toast(explain(err, "The arming outcome is unconfirmed. Refresh status before any further action."), "bad"); }
      if (attached()) adminSettings(settingsBody);
    });
    confirmCutoff.addEventListener("click", async () => {
      if (!attached() || busy || confirmCutoff.disabled || !retentionFormValid || rf.expiresAt <= nowSec()) return;
      busy = true; confirmCutoff.disabled = true;
      const accepted = await confirmBox("Confirm that the beta cutoff has passed?", "This records the 22 October 2026, 17:00 UTC cutoff for the retention clocks of beta requests and first-seen records. It does not confirm role removals are complete, enable removals, or change appointments.", "Confirm cutoff");
      if (!attached()) return;
      if (rf.expiresAt <= nowSec()) { busy = false; return; }
      if (!accepted) { busy = false; confirmCutoff.disabled = false; return; }
      try {
        const out = await api("POST", "/api/admin/beta-role-reset/confirm-cutoff", { form: rf });
        if (!out || out.ok !== true || out.cutoff !== st.cutoff || out.removalCompletion !== false || !Number.isSafeInteger(out.confirmedAt) || out.confirmedAt < st.cutoff || out.confirmedAt > nowSec()+5) throw new Error("The cutoff confirmation is unconfirmed. Refresh status before continuing.");
        if (attached()) toast("Cutoff recorded for retention. Role removal status is separate.", "good");
      } catch (err) { if (attached()) toast(explain(err, "The cutoff confirmation is unconfirmed. Refresh status before continuing."), "bad"); }
      if (attached()) adminSettings(settingsBody);
    });
    retire.addEventListener("click", async () => {
      if (!attached() || busy || retire.disabled || !retireFormValid || tf.expiresAt <= nowSec()) return;
      busy = true; retire.disabled = true;
      const accepted = await confirmBox("Retire this reset policy permanently?", "This stops new reset scans and removal admissions. A removal that already passed its final check may still complete. Unresolved work remains recorded; retirement does not certify a drain or make these roles ready for reuse. This policy cannot be rearmed.", "Retire policy", { danger: true, typeToConfirm: "RETIRE" });
      if (!attached()) return;
      if (tf.expiresAt <= nowSec()) { busy = false; return; }
      if (!accepted) { busy = false; retire.disabled = false; return; }
      try {
        const out = await api("POST", "/api/admin/beta-role-reset/retire", { confirm: "RETIRE", form: tf });
        if (!out || out.ok !== true || out.policyRetired !== true || out.cutoff !== st.cutoff || out.phase !== "retired_awaiting_drain" || out.finalCompletion !== false || out.roleReuseReady !== false || !Number.isSafeInteger(out.retiredAt) || out.retiredAt < st.cutoff || out.retiredAt > nowSec()+5) throw new Error("The retirement outcome is unconfirmed. Refresh status before continuing.");
        if (attached()) toast("Reset policy retired. Unresolved work remains; role reuse is still held.", "good");
      } catch (err) { if (attached()) toast(explain(err, "The retirement outcome is unconfirmed. Refresh status before continuing."), "bad"); }
      if (attached()) adminSettings(settingsBody);
    });
    const d = st.discovery, r = st.removals;
    panel = frame("Beta member and rank reset", h("span", { class: "badge", text: states[st.phase] }),
      h("p", { text: "Cutoff: 22 October 2026, 17:00 UTC (noon CDT). This is the start of the reset, not an instant finish." }),
      h("p", { class: "muted small", text: "After the cutoff, old beta verification cannot grant these roles, even while removals are inactive. A reviewed full-release source and fresh verification are required before reusing them." }),
      h("p", { text: "Scope: both Guild Member roles and all ten Olympus Rank roles, including empty roles. Manual leadership, Council, Developer, server moderators, website appointments and the leadership directory stay." }),
      kv([["Policy", retirementValid && st.policyRetired ? "Retired permanently" : st.policyArmed ? "Armed" : "Not armed"], ["Removals", st.removalsActive ? "Active" : "Inactive"], ["Discovery", st.discoveryKnown === false ? "Unavailable; retained scan needs review" : `${d.currentPassScanned} members scanned in this pass; ${d.completedPasses} complete passes`], ["Known removals", `${r.pending} pending; ${r.held} held; ${r.unknown} unresolved`], ["Unresolved earlier grants", String(r.unresolvedGrantCustody)], ["Other unresolved role removals", String(r.unresolvedOtherRoleCustody)], ["Settled operations", String(r.settledOperations)]]),
      h("p", { class: "muted small", text: "Discovery reads up to 1,000 server members per minute. Each minute handles up to six role assignments. A 100,000-member server needs about 100 minutes for one full scan. Known progress is not the full server total. Later assignments are discovered on repeated passes." }),
      h("p", { class: "muted small", text: "A clean pass means awaiting the new source, not permanent completion. Removal stays inactive until the reviewed release enables it." }),
      h("p", { class: "muted small", text: "After the cutoff, an owner can permanently retire the policy to stop new reset work. Already admitted removals may still finish. Retained progress and unresolved work do not prove a drain; a separate reviewed source is still required for role reuse." }),
      h("p", { class: "muted small", text: retentionValid && retention.confirmed ? "The retention cutoff is recorded. This does not certify that role removals are complete." : "After the cutoff, an owner must separately confirm it for retention clocks. Original record dates remain preserved; confirmation does not change roles or appointments." }),
      h("details", {}, h("summary", { text: "Exact twelve role IDs" }), h("ul", {}, ...st.roleIds.map(id => h("li", { text: id })))),
      h("div", { class: "btn-row" }, arm, refresh, confirmCutoff, retire));
    return panel;
  }

  // ---------- renames (.114) ----------
  async function adminRenames(body) {
    const data = await api("GET", "/api/admin/renames");
    const who = (r) => r.displayName || (r.username ? "@" + r.username : r.discordId);
    const STATE = { reapply: "applying again", approved: "approved", cancelled: "withdrawn" };
    const mark = (r) => async () => {
      if (!(await confirmBox(`Mark ${r.from} → ${r.to} as required by Blizzard?`, "The character is unbound, the account's site application is set back to withdrawn, its Guild Member role is removed and held unless another of their characters is in the guild, and the member is told privately to apply again and to verify the renamed character again. Only do this for a rename Blizzard required: an ordinary rename keeps the link and needs nothing.", "Ask them to apply again", { danger: true, typeToConfirm: "REAPPLY" }))) return;
      try {
        const out = await api("POST", "/api/admin/renames/forced", { auditId: r.auditId, confirm: "REAPPLY" });
        toast(out.role === "failed" ? "Marked. The Guild Member role could not be removed: remove it by hand in Discord." : "Marked: the member applies again.", out.role === "failed" ? "bad" : "good");
      } catch (err) { toast(explain(err), "bad"); }
      adminRenames(body);
    };
    const close = (hold, what) => async () => {
      const approve = what === "approve";
      if (!(await confirmBox(approve ? "Approve the new application?" : "Withdraw the decision?", approve ? "The hold on Guild Member ends. The role comes back through the roster once the renamed character is verified again and in the guild." : "The hold ends. The character stays unbound and is verified again with a new code; the application stays withdrawn until the member saves it.", approve ? "Approve" : "Withdraw"))) return;
      try { await api("POST", `/api/admin/renames/${hold.id}/${what}`); toast("Done.", "good"); } catch (err) { toast(explain(err), "bad"); }
      adminRenames(body);
    };
    const holdsTable = h("div", { class: "table-wrap" }, h("table", { class: "data" },
      h("thead", null, h("tr", null, ["Marked", "Rename", "Discord account", ""].map((t) => h("th", { text: t })))),
      h("tbody", null, data.openHolds.map((hh) => h("tr", null,
        h("td", { text: fmtShort(hh.decidedAt) }), h("td", { text: `${hh.from} → ${hh.to}` }), h("td", { text: hh.discordId }),
        h("td", null, h("div", { class: "btn-row" },
          h("button", { class: "btn small", type: "button", text: "New application approved", onclick: close(hh, "approve") }),
          h("button", { class: "btn small", type: "button", text: "Withdraw the decision", onclick: close(hh, "cancel") }))))))));
    const renamesTable = h("div", { class: "table-wrap" }, h("table", { class: "data" },
      h("thead", null, h("tr", null, ["Seen", "Old name", "New name", "Account", ""].map((t) => h("th", { text: t })))),
      h("tbody", null, data.renames.map((r) => h("tr", null,
        h("td", { text: fmtShort(r.at) }), h("td", { text: r.from }), h("td", { text: r.to }), h("td", { text: who(r) }),
        h("td", null, r.hold
          ? h("span", { class: "badge " + (r.hold.state === "reapply" ? "warn" : "muted"), text: STATE[r.hold.state] || r.hold.state })
          : h("button", { class: "btn small danger", type: "button", text: "Blizzard required this rename", onclick: mark(r) })))))));
    clear(body);
    add(body, [
      frame("Members applying again", null,
        h("p", { class: "muted small", text: "Accounts asked to apply again after a rename Blizzard required. Unless another of their characters is in the guild, their Guild Member role is held. Approve once the member has submitted the application again, you accepted it (Applications tab) and the character was verified again in game; or withdraw a mistaken decision." }),
        data.openHolds.length ? holdsTable : h("p", { class: "muted small", text: "Nobody is waiting." })),
      frame("Renames on the roster", null,
        h("p", { class: "muted small", text: "Characters the officers' roster shows under a new name: the same character, followed by its in-game identifier, from the last 120 days. An ordinary rename keeps the link and needs nothing. The roster cannot tell why a character was renamed, so mark only a rename Blizzard required: that member applies again, with a new application and a fresh in-game verification." }),
        data.renames.length ? renamesTable : h("p", { class: "muted small", text: "No renames recorded." })),
    ]);
  }

  const AUDIT_FAMILIES = ["site", "role", "roles", "verify", "roster", "invite", "community", "admin", "link", "notice", "note", "staff_notice", "guild", "review", "rename", "rank", "queue", "nick", "intros", "bnet"];
  const AUDIT_WINDOWS = [["1d", "Last day"], ["7d", "Last 7 days"], ["30d", "Last 30 days"], ["all", "All time"]];
  // Codex's review of the candidate (7 Oct 2026, 20:34 UTC): a slower answer to an earlier Show, Older, Newest or visit must
  // never replace a newer one. Every read takes the next number; an answer, or a failure, whose number is no longer the
  // latest is dropped, and each read keeps the filters it was sent with rather than reading A.audit again after its await.
  let auditReads = 0;
  // CL2-128 (Evergreen 12 Nov 2026): the settings row's approved fields in words. Switches are stored as "1"/"0".
  const SETTINGS_AUDIT_WORDS = { appointedNames: "Appointed holders", namesConfirmed: "Naming agreement confirmed", appointedCharactersConfirmed: "Publication agreement confirmed",
    notice: "Site notice set", namesTimeConfirmed: "Reservation hour confirmed", namesOpen: "Reserved-name entry", autoQueue: "Automatic reserved-name queue",
    applicationsOpen: "Applications", votingOpen: "Voting", newsOn: "Town Crier", loginAnimation: "Animated login background", royalWritsOn: "Royal Writs schedule" };
  const auditDetailText = (action, key, value) => {
    if (action !== "site.settings" || !own(SETTINGS_AUDIT_WORDS, key)) return key + ": " + String(value);
    const shown = value === "1" ? "on" : value === "0" ? "off" : value === true ? "yes" : value === false ? "no" : String(value);
    return SETTINGS_AUDIT_WORDS[key] + ": " + shown;
  };
  async function adminAudit(body) {
    const f = A.audit;
    const read = ++auditReads;
    const sent = { family: f.family, actor: f.actor, subject: f.subject, window: f.window, before: f.before };
    const family = h("select", { id: "audit-family" }, h("option", { value: "", text: "All" }), AUDIT_FAMILIES.map((k) => h("option", { value: k, text: k, selected: f.family === k })));
    const actor = h("input", { type: "text", id: "audit-actor", value: f.actor, placeholder: "Discord ID, or watcher, system, cron, site, auto", autocomplete: "off", spellcheck: "false" });
    const subject = h("input", { type: "text", id: "audit-subject", value: f.subject, placeholder: "Exact subject", maxlength: "80", autocomplete: "off", spellcheck: "false" });
    const win = h("select", { id: "audit-window" }, AUDIT_WINDOWS.map(([k, t]) => h("option", { value: k, text: t, selected: f.window === k })));
    const show = h("button", { class: "btn small", id: "audit-show", type: "button", text: "Show" });
    // Show reads the boxes and starts at the newest entry; Older and Newest keep the filters this page was read with
    const showNew = () => { Object.assign(f, { family: family.value, actor: actor.value.trim(), subject: subject.value.trim(), window: win.value, before: 0 }); adminAudit(body); };
    const page = (before) => { f.before = before; adminAudit(body); };
    show.addEventListener("click", showNew);
    for (const box of [actor, subject]) box.addEventListener("keydown", (e) => { if (e.key === "Enter") showNew(); });
    const filterSummary = [AUDIT_WINDOWS.find(([key]) => key === sent.window)?.[1], sent.family ? "Family: " + sent.family : "All families", sent.actor ? "Actor: " + sent.actor : "", sent.subject ? "Subject: " + sent.subject : ""].filter(Boolean).join(" · ");
    const filters = h("details", { class: "admin-filter-panel" }, h("summary", { text: "Filter the audit log — " + filterSummary }), h("div", { class: "filters" },
      h("label", { class: "field" }, h("span", { class: "lab small", text: "Family" }), family),
      h("label", { class: "field" }, h("span", { class: "lab small", text: "Actor" }), actor),
      h("label", { class: "field" }, h("span", { class: "lab small", text: "Subject" }), subject),
      h("label", { class: "field" }, h("span", { class: "lab small", text: "Window" }), win),
      show));
    const intro = h("details", { class: "audit-help" }, h("summary", { text: "About the log and its read limits" }), h("p", { class: "muted small", text: "What the bot, the officers' roster, the role writer and this site recorded in the dated log, newest first: who acted, what they did and to whom. The entries carry Discord IDs, so this page is for site admins only; reading it is not recorded. Only approved summaries are shown; private details and unrecognized records are withheld. Each request searches up to 2,000 record IDs back, so a rare filter can take Older more than once." }));
    let d;
    try {
      d = await api("GET", "/api/admin/audit-log?" + qs(sent));
    } catch (err) {
      if (read !== auditReads || currentRoute() !== "admin/audit" || !S.signedIn || S.denied || !(S.user && S.user.isAdmin)) return; // a newer read owns the page now
      const filterState = adminFilterState(body, !!(sent.family || sent.actor || sent.subject || sent.window !== "7d")); filters.open = filterState.open;
      clear(body);
      add(body, frame("Audit log", null, intro, filters, errorLine(explain(err, "The audit log could not be read."))));
      restoreAdminFilterFocus(body, filterState);
      return;
    }
    if (read !== auditReads || currentRoute() !== "admin/audit" || !S.signedIn || S.denied || !(S.user && S.user.isAdmin)) return; // a newer read owns the page now
    const entries = Array.isArray(d.entries) ? d.entries : [];
    const who = (id, name) => (name ? [h("span", { text: name }), h("br"), h("span", { class: "faint small", text: id })] : h("span", { text: id }));
    const detail = (r) => {
      const summary = r.details && typeof r.details === "object" && !Array.isArray(r.details)
        ? Object.entries(r.details).map(([key, value]) => auditDetailText(r.action, key, value)).join("; ") : "";
      return summary || r.detailsWithheld ? h("details", { class: "audit-detail" }, h("summary", { text: "View details" }), h("div", null,
        summary ? h("span", { text: summary }) : null,
        r.detailsWithheld ? h("span", { class: "faint small", text: (summary ? " · " : "") + "Private or unrecognized details withheld" }) : null)) : h("span", { text: "—" });
    };
    const table = h("div", null, h("p", { class: "table-scroll-hint small muted", text: "Scroll sideways to see every column." }), h("div", { class: "table-wrap" }, h("table", { class: "data admin-audit" },
      h("thead", null, h("tr", null, ["When", "Who", "What", "Subject", "Detail"].map((t) => h("th", { text: t })))),
      h("tbody", null, entries.map((r) => h("tr", { "data-audit-id": String(r.id) },
        h("td", { class: "audit-time", title: ago(r.ts) }, (() => { const stamp = new Date(r.ts * 1000).toISOString(); return h("time", { datetime: stamp, title: fmtDateTime(r.ts) + " · " + ago(r.ts) }, stamp.slice(0, 10), h("br"), stamp.slice(11, 19) + " UTC"); })()),
        h("td", null, who(r.actor, r.actorName)),
        h("td", { text: r.action }),
        h("td", r.subjectName ? { title: r.subject } : null, r.subjectName ? h("span", { text: r.subjectName }) : h("span", { text: r.subject || (r.subjectWithheld ? "Withheld" : "—") })),
        (() => { const td = h("td", { class: "small wrap" }, detail(r)); td.style.overflowWrap = "anywhere"; return td; })()))))));
    const span = d.scanned ? `#${d.scanned.lo} and #${d.scanned.hi}` : "";
    const status = entries.length
      ? `${plural(entries.length, "entry", "entries")}, newest first${d.exhausted ? ", to the start of this window." : "."}`
      : d.exhausted || !span
        ? (sent.before ? "No older matching entries in this window." : "No matching entries in this window.")
        : d.likelyEnd
          ? `No matching entries between ${span}. The rest of the log was stamped before this window, so more are unlikely; Older still checks it, for any entry stamped out of order.`
          : `No matching entries between ${span}; Older keeps looking further back.`;
    const filterState = adminFilterState(body, !!(sent.family || sent.actor || sent.subject || sent.window !== "7d")); filters.open = filterState.open;
    // .175: remember the still-focused pager only after the read; a reader who moved away keeps their focus.
    const pagerFocus = body.contains(document.activeElement) && ["audit-page-newest", "audit-page-older"].includes(document.activeElement.id) ? document.activeElement.id : "";
    clear(body);
    add(body, frame("Audit log", null, intro, filters,
      entries.length ? table : null,
      h("div", { class: "pager" },
        h("span", { class: "muted small", id: "audit-status", role: "status", "aria-live": "polite", text: status }),
        h("div", { class: "btn-row" },
          h("button", { class: "btn small", id: "audit-page-newest", type: "button", text: "Newest", disabled: !sent.before, onclick: () => page(0) }),
          h("button", { class: "btn small", id: "audit-page-older", type: "button", text: "Older", disabled: !Number.isInteger(d.next), onclick: () => page(d.next) })))));
    restoreAdminFilterFocus(body, filterState);
    if (pagerFocus) {
      const preferred = body.querySelector("#" + pagerFocus);
      const alternate = body.querySelector(pagerFocus === "audit-page-older" ? "#audit-page-newest" : "#audit-page-older");
      const target = preferred && !preferred.disabled ? preferred : alternate && !alternate.disabled ? alternate : null;
      // The replacement page may be much taller; normal focus scrolls its pager into view when needed.
      if (target) target.focus();
    }
  }

  async function adminDonationLedger242(body) {
    const owner = S.user, route = currentRoute();
    const search = h("input", {type:"search",maxlength:"120",placeholder:"Donor, GUID, item or note","aria-label":"Search donations"});
    const button = h("button", {type:"submit",class:"btn small",text:"Search"});
    const status = h("p", {role:"status","aria-live":"polite"});
    const rows = h("div", {class:"stack"});
    const more = h("button", {type:"button",class:"btn small",text:"Load more",hidden:true});
    const form = h("form", {class:"btn-row"},search,button);
    const panel = h("div", {class:"stack"},h("h2", {text:"Donation observations"}),
      h("p", {class:"small muted",text:"Trade and mail receipts show observed transfers. A resource or coin whisper is an unconfirmed report. These records do not automatically award tithe credit."}),form,status,rows,more);
    clear(body); add(body,panel);
    const live = () => S.user === owner && owner?.isAdmin && S.signedIn && !S.denied && currentRoute() === route && app.contains(panel);
    // Owner ruling 12 Nov 2026: the one-time receipt-note cleanup, for the owner account only (/static/note-redaction280.js).
    if (owner?.isAdmin && owner.id === "472099715253796864") { const cleanup = h("div", {class:"stack"}); body.insertBefore(cleanup, panel);
      loadMemberScript("OlympusNoteRedaction280", "/static/note-redaction280.js").then(() => { if (live()) window.OlympusNoteRedaction280.mount(cleanup, {h, api, user:owner, live:() => live() && app.contains(cleanup), now:nowSec, fmtDateTime, storage:() => sessionStorage}); }, () => { if (live()) add(cleanup, noticeBox("warn","icon-warning",h("p", {text:"The receipt-note cleanup could not be opened. Reload the page to try again."}))); }); }
    let cursor = "", busy = false, revision = 0;
    const load = async append => {
      if (!live() || busy) return;
      busy = true; button.disabled = more.disabled = true;
      const version = ++revision;
      if (!append) { cursor = ""; clear(rows); }
      status.textContent = "Loading donation records…";
      try {
        const data = await api("GET", "/api/admin/treasury/ledger?" + qs({q:search.value.trim(),cursor}));
        if (!live() || version !== revision) return;
        if (!Array.isArray(data.rows)) throw Error("Donation records are unavailable.");
        for (const row of data.rows) add(rows,h("div", {class:"card"},
          h("h3", {text:row.donor || "Unknown donor"}),
          h("p", {class:"small muted",text:[row.source,row.status,row.at ? fmtDateTime(row.at) : "",row.donorGuid].filter(Boolean).join(" · ")}),
          h("p", {text:`${Number(row.copper || 0) / 10000}g${Array.isArray(row.items) && row.items.length ? " · " + row.items.map(item => `${item.count} × ${item.name || item.id}`).join(", ") : ""}`}),
          row.note ? h("p", {text:row.note}) : null));
        cursor = typeof data.nextCursor === "string" ? data.nextCursor : "";
        more.hidden = !cursor;
        status.textContent = data.rows.length ? "Donation records loaded." : "No matching donation records.";
      } catch (error) { if (live()) status.textContent = explain(error,"Donation records could not be loaded."); }
      finally { busy = false; if (live()) button.disabled = more.disabled = false; }
    };
    form.addEventListener("submit",event => {event.preventDefault(); load(false);});
    more.addEventListener("click",() => load(true));
    await load(false);
  }
  async function adminTreasury(body) {
    const owner = S.user, path = "/api/admin/treasury/", markerKey = "olympus.treasuryAttempt";
    let target = "", targetLabel = "", targetGeneration = 0, busy = false, preview = null, spent = null, storageHeld = false;
    const panel = h("div", { class: "stack" }), notice = h("p", { role: "status", "aria-live": "polite", class: "small muted" });
    const live = () => S.user === owner && owner?.isAdmin && S.signedIn && !S.denied && currentRoute() === "admin/treasury" && document.body.contains(panel);
    const reference = h("input", { id: "treasury-reference", type: "text", maxlength: "60", autocomplete: "off" });
    const amount = h("input", { id: "treasury-gold", type: "number", min: "0.0001", max: "214748.3647", step: "0.0001" });
    const observed = h("input", { id: "treasury-observed", type: "datetime-local" });
    const mail = h("input", { id: "treasury-mail", type: "text", maxlength: "40", autocomplete: "off", placeholder: "TITHE- reference from the ledger" });
    const selected = h("p", { class: "small", text: "Choose a current Olympus member." });
    const targetReference = h("button", { type: "button", class: "btn small", text: "Read member's TITHE reference" });
    const evidence = h("input", { id: "treasury-gold-verified", type: "checkbox" });
    const consent = h("input", { id: "treasury-recognition", type: "checkbox" });
    const decline = h("input", { id: "treasury-decline-recognition", type: "checkbox" });
    const record = h("button", { type: "button", class: "btn", text: "Record verified extra gold" });
    const review = h("button", { type: "button", class: "btn", text: "Preview cosmetic role changes" });
    const changes = h("div", { class: "stack" });
    const operation = h("input", { id: "treasury-operation", type: "text", maxlength: "32", autocomplete: "off", placeholder: "Original operation ID" });
    const status = h("button", { type: "button", class: "btn small", text: "Read original operation status" });
    try { const raw = sessionStorage.getItem(markerKey); if (raw) { const v = JSON.parse(raw); if (!v || v.owner !== owner?.id || !/^[0-9a-f]{32}$/.test(v.operationId)) throw Error("unreadable original attempt"); spent = v.operationId; operation.value = spent; } }
    catch { storageHeld = true; notice.textContent = "The original attempt marker could not be read. Role dispatch is held; inspect the original operation before making another change."; }
    const currentRecognition = () => consent.checked && !decline.checked ? true : decline.checked && !consent.checked ? false : null;
    const sync = () => { consent.disabled = decline.disabled = busy || !!spent || storageHeld; targetReference.disabled = busy || !target; record.disabled = busy || !target || !evidence.checked || !!spent || storageHeld; review.disabled = busy || !target || currentRecognition() === null || !!spent || storageHeld; status.disabled = busy || !/^[0-9a-f]{32}$/.test(operation.value.trim()); };
    const field = (text, input) => h("label", { class: "field" }, h("span", { class: "lab small", text }), input);
    add(panel, frame("Treasury · cosmetic recognition", null,
      h("p", { text: royalWritsVisible200() ? "The 90-day recognition tiers are Tithe Payer (25g), Patron of the Treasury (100g), Benefactor of Olympus (500g), Arch-Financier of Olympus (1,000g), and Hand of the Imperial Treasury (2,500g). The two Apex titles are ceremonial. Discord colour eligibility caps at Benefactor of Olympus and requires separate reviewed confirmation. Recognition grants no channel access, votes, office or immunity." : "The Royal Writs schedule and new Patron applications are paused. Existing receipt and operation records remain available for staff review. Discord dispatch has its own gate." }),
      h("p", { class: "muted small", text: "Only eligible voluntary gifts count. A TITHE- reference identifies a ledger account; it does not prove that gold was received. Verify the in-game mail before recording a receipt. Each role change requires its own reviewed confirmation." }),
      picker({ label: "Treasury member", placeholder: "Search Discord by name or user ID…", allowTyped: false, allowSelf: true, appointmentOnly: true, isCurrent: () => live() && !busy, onPick: person => { target = person.key; targetLabel = person.label; targetGeneration++; selected.textContent = person.label + " · " + person.key; mail.value = ""; preview = null; clear(changes); notice.textContent = ""; evidence.checked = false; consent.checked = false; decline.checked = false; sync(); } }), selected, targetReference,
      field("Immutable receipt reference", reference), field("Additional gold received", amount), field("Received at (your local time)", observed), field("Member's TITHE- reference", mail),
      h("label", null, evidence, " I verified this additional gold in the in-game mail; it was a voluntary gift."), record,
      h("label", null, consent, " The member agreed to this cosmetic recognition."),
      h("label", null, decline, " The member declined public recognition. Preview removal only; keep their gold credit."), review, notice, changes,
      field("Original role operation", operation), status));
    clear(body); add(body, panel);
    evidence.addEventListener("change", sync); operation.addEventListener("input", sync);
    const recognitionChanged = (selected, other) => { if (selected.checked) other.checked = false; targetGeneration++; preview = null; clear(changes); notice.textContent = ""; sync(); };
    consent.addEventListener("change", () => recognitionChanged(consent, decline));
    decline.addEventListener("change", () => recognitionChanged(decline, consent));
    targetReference.addEventListener("click", async () => {
      if (!live() || targetReference.disabled) return; const originalTarget = target, generation = targetGeneration; busy = true; sync();
      try { const d = await api("POST", path + "target", { discordId: originalTarget }, { live }); if (live() && generation === targetGeneration && target === originalTarget) { if (d?.discordId !== originalTarget || typeof d.recipient !== "string" || !d.recipient || typeof d.mailReference !== "string" || !/^TITHE-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(d.mailReference)) throw Error("Unreadable target reference"); mail.value = d.mailReference; notice.textContent = "Mail the additional in-game gold to " + d.recipient + " using this TITHE reference. Verify the actual receipt before recording it."; } }
      catch (e) { if (live() && generation === targetGeneration) notice.textContent = e?.status === 503 && codeOf(e) === "treasury_unconfigured" ? "Treasury is not configured. This member's TITHE reference could not be read. Ask a site administrator to check the Treasury setup." : explain(e, "The current member's reference could not be read."); }
      finally { busy = false; if (live()) sync(); }
    });
    const drawPreview = (d, originalTarget, originalLabel, generation) => {
      clear(changes);
      add(changes, h("p", { class: "small", text: "Member: " + originalLabel + " · " + originalTarget + ". Qualifying extra gold: " + d.qualifyingGold + "g · season ends " + fmtDateTime(d.seasonEndsAt) + " · preview expires " + fmtDateTime(d.expiresAt) + "." }));
      if (d.recognitionConsent && typeof d.tierLabel === "string" && d.tierLabel) {
        add(changes, h("p", { text: "Highest qualified seasonal tier: " + d.tierLabel + "." }));
        if (d.ceremonial === true) add(changes, h("p", { class: "small", text: "Apex recognition is ceremonial and requires attended review. The highest eligible Discord colour is Benefactor of Olympus." }));
      }
      if (d.recognitionConsent === false) add(changes, h("p", { text: "Removal-only decline of recognition. The recorded extra-gold credit is kept. An unresolved original role attempt remains held." }));
      if (!d.dispatchEnabled) add(changes, h("p", { class: "muted small", text: "New role dispatch is disabled in the server configuration." }));
      if (!d.changes.length) add(changes, h("p", { text: "No cosmetic role change is needed." }));
      const removals = d.changes.some(c => c.desired === 0);
      for (const c of d.changes) {
        const checked = h("input", { type: "checkbox" });
        const button = h("button", { type: "button", class: "btn small", text: (c.desired ? "Grant " : "Remove ") + c.label, disabled: true });
        checked.addEventListener("change", () => { button.disabled = busy || !!spent || storageHeld || !checked.checked || !d.dispatchEnabled || (c.desired === 1 && removals); });
        button.addEventListener("click", async () => {
          if (!live() || busy || spent || storageHeld || button.disabled || preview !== d || generation !== targetGeneration || target !== originalTarget || d.expiresAt <= nowSec()) return;
          try { sessionStorage.setItem(markerKey, JSON.stringify({ owner: owner.id, operationId: c.operationId })); }
          catch { storageHeld = true; notice.textContent = "The original attempt could not be retained. No role command was sent."; sync(); return; }
          spent = c.operationId; operation.value = spent; busy = true; button.disabled = true; sync();
          try { const out = await api("POST", path + "confirm", { token: d.token, operationId: c.operationId, confirmed: true }, { live }); if (live()) notice.textContent = out.state === "settled" ? "The original role operation for " + originalLabel + " · " + originalTarget + " settled. Read its status before preparing another change." : "The original role operation for " + originalLabel + " · " + originalTarget + " is held or unknown. Read its status; do not send it again."; }
          catch { if (live()) notice.textContent = "The original role operation is unconfirmed. Read its status; do not send it again."; }
          finally { busy = false; if (live()) { clear(changes); preview = null; sync(); } }
        });
        add(changes, h("div", { class: "field" }, h("p", { text: (c.desired ? "Grant " : "Remove ") + c.label + " · role " + c.roleId }), h("label", null, checked, " I reviewed this exact cosmetic change."), button,
          c.desired === 1 && removals ? h("p", { class: "small muted", text: "Remove the previous tier first, read its settled status, then request a fresh preview." }) : null));
      }
    };
    record.addEventListener("click", async () => {
      if (!live() || record.disabled) return;
      const gold = Number(amount.value), copper = Math.round(gold * 10000), at = fromLocalInput(observed.value), ref = reference.value.trim();
      if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,59}$/.test(ref) || !amount.value || !Number.isFinite(gold) || !Number.isSafeInteger(copper) || copper < 1 || copper > 2147483647 || Math.abs(gold * 10000 - copper) > 0.000001 || !at) { notice.textContent = "Enter the receipt reference, exact gold amount and receipt time."; return; }
      const originalTarget = target, generation = targetGeneration;
      busy = true; sync();
      try { const out = await api("POST", path + "record", { reference: ref, discordId: originalTarget, amountCopper: copper, observedAt: at, mailReference: mail.value.trim(), verifiedAdditionalGold: true }, { live }); if (live() && generation === targetGeneration) { notice.textContent = out.recorded ? "Verified extra gold recorded" + (out.replay ? " (the identical original receipt)." : ".") : "Receipt outcome unconfirmed; preserve the same reference and amount."; evidence.checked = false; clear(changes); preview = null; } }
      catch (e) { if (live() && generation === targetGeneration) notice.textContent = explain(e, "The receipt outcome is unconfirmed. Preserve its exact original reference and amount; do not create another receipt for the same gold."); }
      finally { busy = false; if (live()) sync(); }
    });
    review.addEventListener("click", async () => {
      if (!live() || review.disabled) return; const recognitionConsent = currentRecognition(); if (recognitionConsent === null) return; const originalTarget = target, originalLabel = targetLabel, generation = targetGeneration; busy = true; sync(); clear(changes); preview = null;
      try { const d = await api("POST", path + "preview", { discordId: originalTarget, recognitionConsent }, { live }); if (!live() || generation !== targetGeneration || target !== originalTarget) return;
        if (!d || d.recognitionConsent !== recognitionConsent || d.recognitionMode !== (recognitionConsent ? "recognize" : "decline") || typeof d.token !== "string" || !Number.isSafeInteger(d.expiresAt) || d.expiresAt <= nowSec() || !Number.isSafeInteger(d.seasonEndsAt) || typeof d.qualifyingGold !== "number" || !Number.isFinite(d.qualifyingGold) || typeof d.dispatchEnabled !== "boolean" || !Array.isArray(d.changes) || d.changes.length > 3 || d.recognitionConsent === false && d.changes.some(c => c?.desired !== 0) || d.changes.some(c => !c || !/^[0-9a-f]{32}$/.test(c.operationId) || !/^[0-9]{17,20}$/.test(c.roleId) || ![0, 1].includes(c.desired) || typeof c.label !== "string")) throw Error("Unreadable preview");
        preview = d; notice.textContent = "Preview only. No role command was sent."; drawPreview(d, originalTarget, originalLabel, generation);
      } catch (e) { if (live() && generation === targetGeneration) notice.textContent = explain(e, "The cosmetic preview is unavailable."); }
      finally { busy = false; if (live()) sync(); }
    });
    status.addEventListener("click", async () => {
      if (!live() || status.disabled) return; busy = true; sync(); const id = operation.value.trim();
      try { const d = await api("POST", path + "status", { operationId: id }, { live }); if (!live()) return; const o = d?.operation;
        notice.textContent = o ? "Original operation: " + o.state + " · " + o.reason + " · attempts " + o.attempts + "." : "No recorded operation was returned. This does not establish that an unconfirmed provider command did not apply.";
        // Only a fresh persisted original status can prove nonapplication. The confirm
        // reply alone may outlive a failed receipt; unknown/spent custody stays held.
        const definiteNoSend = o?.state === "held" && o.attempts === 1 && Number.isSafeInteger(o.checked_at) && o.checked_at > 0 && o.checked_at <= nowSec() && ["treasury_pre_dispatch_refused", "treasury_provider_definite_refusal"].includes(o.reason);
        if (o?.id === spent && (o.state === "settled" || definiteNoSend)) { sessionStorage.removeItem(markerKey); spent = null; preview = null; clear(changes); consent.checked = false; decline.checked = false; if (definiteNoSend) notice.textContent += " The original stored receipt records definitive nonapplication. A new change still requires a fresh preview and explicit confirmation; the old operation is never replayed."; }
      } catch (e) { if (live()) notice.textContent = explain(e, "The original status could not be read; no role command was sent."); }
      finally { busy = false; if (live()) sync(); }
    });
    sync();
  }

  async function adminDirectoryVisibility(body) {
    const owner = S.user, route = currentRoute(), panel = h("div", { class: "stack" }); let busy = false, selectedTarget = "", generation = 0, confirmedPreference = "", restoreAllowed = false;
    const live = () => S.user === owner && owner?.isAdmin && S.signedIn && !S.denied && currentRoute() === route && app.contains(panel);
    const target = h("input", {type:"text", inputmode:"numeric", maxlength:"20", autocomplete:"off", id:"attended-directory-id"});
    const listed = h("input", {type:"checkbox", id:"attended-directory-listed"}), confirmed = h("input", {type:"checkbox", id:"attended-directory-confirmed"});
    const read = h("button", {type:"button", class:"btn small", text:"Read this member’s preference"}), save = h("button", {type:"button", class:"btn", text:"Save requested listing preference", disabled:true});
    const notice = h("p", {class:"muted small", role:"status"});
    const preferenceKey = () => JSON.stringify([selectedTarget, listed.checked]);
    const invalidateConfirmation = () => { confirmed.checked = false; confirmedPreference = ""; };
    const sync = () => { read.disabled = target.disabled = listed.disabled = confirmed.disabled = busy; listed.disabled = confirmed.disabled = busy || !restoreAllowed; save.disabled = busy || !restoreAllowed || !selectedTarget || selectedTarget !== target.value.trim() || !confirmed.checked || confirmedPreference !== preferenceKey(); };
    target.addEventListener("input", () => { generation++; selectedTarget = ""; restoreAllowed = false; invalidateConfirmation(); notice.textContent = "Read the exact member ID before changing it."; sync(); });
    listed.addEventListener("change", () => { generation++; invalidateConfirmation(); sync(); });
    confirmed.addEventListener("change", () => { confirmedPreference = confirmed.checked ? preferenceKey() : ""; sync(); });
    read.addEventListener("click", async () => {
      const id = target.value.trim(); if (!live() || busy || !/^[1-9][0-9]{16,19}$/.test(id)) return;
      const requestedGeneration = ++generation, current = () => live() && generation === requestedGeneration && target.value.trim() === id;
      busy = true; selectedTarget = ""; invalidateConfirmation(); sync();
      try { const d = await api("POST", "/api/admin/discord-directory/status", {discordId:id}, {live:current}); if (!current()) return; if (d?.discordId !== id || typeof d.listed !== "boolean") throw Error("Unreadable directory preference"); invalidateConfirmation(); selectedTarget = id; listed.checked = d.listed; restoreAllowed = d.restoreAllowed === true; notice.textContent = (d.listed ? "The eligible row can appear in the Discord member list. " : "The whole row is hidden from the Discord member list. ") + "Preference origin: " + String(d.visibilityOrigin || "unconfirmed") + ". " + (restoreAllowed ? "" : "Only this member can change their self-service preference. ") + (d.erasureNotice || ""); }
      catch (error) { if (current()) notice.textContent = explain(error,"The preference could not be confirmed; no change was sent."); }
      finally { busy = false; if (live()) sync(); }
    });
    save.addEventListener("click", async () => {
      const id = selectedTarget, requested = listed.checked; if (!live() || save.disabled || id !== target.value.trim() || confirmedPreference !== preferenceKey()) return;
      const requestedGeneration = ++generation, current = () => live() && generation === requestedGeneration && target.value.trim() === id;
      busy = true; sync();
      try { const d = await api("POST", "/api/admin/discord-directory/visibility", {discordId:id,listed:requested,requestConfirmed:true}, {live:current}); if (!current()) return; if (d?.discordId !== id || d.listed !== requested) throw Error("Preference outcome unconfirmed"); notice.textContent = d.listed ? "Default eligibility restored at this member’s request." : "The member’s whole row is hidden from the Discord member list."; }
      catch (error) { if (current()) notice.textContent = explain(error,"Outcome unconfirmed. Read the same member’s preference before any further change."); }
      finally { busy = false; selectedTarget = ""; invalidateConfirmation(); if (live()) sync(); }
    });
    clear(body); add(body, panel); add(panel, frame("Attended Discord member list preference", null,
      h("p", {text:"Use only for a person’s explicit listing request, including Olympus role holders who never registered on this website. This control hides or restores the entire Discord member list row at the person’s request. Members retain control of their self-service preferences."}),
      fieldBox("attended-directory-id", "Exact Discord account ID supplied by the requester", target), read,
      h("label", null, listed, " Show the eligible row in the Discord member list"), h("label", null, confirmed, " I verified this exact account holder requested this preference"), save, notice));
  }

  // Explicit publication: request-driven steps, durable original operations, no future selector or automatic sends.
  async function adminRulesetPublication(body) {
    const owner = S.user, route = currentRoute();
    const path = "/api/admin/ruleset-publication", key = "olympus.rulesetSelection";
    const token = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{22}$/.test(v);
    const id = (v) => typeof v === "string" && /^[0-9]{17,20}$/.test(v);
    const obj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
    const revisionValid = (v) => typeof v === "string" && /^[a-z0-9][a-z0-9._-]{0,63}$/.test(v);
    const states = ["unselected", "pending", "claimed", "unknown", "known", "applied", "refused", "held"];
    const targets = ["guide", "olympus-info", "guild-announcements"];
    const formValid = (v) => obj(v) && token(v.operationId) && Number.isSafeInteger(v.expectedRevision) && v.expectedRevision >= 0 && Number.isSafeInteger(v.expiresAt) && v.expiresAt > nowSec() && typeof v.token === "string" && /^[A-Za-z0-9_-]{43}$/.test(v.token);
    const operationValid = (v) => obj(v) && token(v.publicationId) && targets.includes(v.target) && Number.isSafeInteger(v.revision) && v.revision > 0 && ["claimed", "unknown"].includes(v.state) && ["create", "edit", "pin"].includes(v.stage) && id(v.channelId) && (v.messageId === null || id(v.messageId));
    // v2: the authenticated staff status is authoritative for this page; a shape-valid current profile replaces a stale boot copy (a lost switch answer) instead of being refused.
    const profileValid = (v) => obj(v) && identityOf(v) !== "Game identity unavailable";
    let current = null, busy = false, pending = null, storageFailed = false;
    try { const raw = sessionStorage.getItem(key); if (raw) { pending = JSON.parse(raw); if (!obj(pending) || !revisionValid(pending.profileRevision) || !formValid(pending.form)) throw Error("unconfirmed original selection"); } }
    catch { storageFailed = true; }
    const panel = h("div", { class: "stack" }); clear(body); add(body, panel);
    const live = () => document.body.contains(panel) && currentRoute() === route && route === "admin/ruleset-publication" && S.user === owner && S.signedIn && !S.denied && S.user?.isAdmin;
    const notice = h("p", { class: "muted small", role: "status", "aria-live": "polite" });
    const review = h("input", { type: "checkbox", id: "ruleset-publication-reviewed" });
    const select = h("button", { class: "btn", type: "button", text: "Record current PvE Alliance plan" });
    const refresh = h("button", { class: "btn small", type: "button", text: "Refresh publication status" });
    const rows = h("div", { class: "stack" }), blockers = h("div", { class: "stack" }), switchBox = h("div", { class: "stack" });
    const historicalPending = () => !!pending && revisionValid(pending.profileRevision) && !!current && profileValid(current.currentProfile) && pending.profileRevision !== current.currentProfile.revision;
    add(panel, frame("Ruleset publication", null,
      h("p", { text: "Review the approved current PvE Alliance copy and destinations below. Recording the plan sends nothing. Each Apply next step sends at most one post, edit or pin; inspect its status before continuing. No future profile or automatic publication is available." }),
      h("p", { class: "muted small", text: "Guide wording remains owner-approved. Erasing a publishing account removes its authorization metadata; the independent guild guide and original message custody remain. An unknown outcome is checked without sending again." }),
      notice, h("label", null, review, " I reviewed these approved payloads and destinations."), h("div", { class: "btn-row" }, select, refresh), switchBox, blockers, rows));
    const buttons = () => {
      select.textContent = historicalPending() ? "Original selection needs review" : pending ? "Retry original selection" : (M().ruleset?.phase === "full_release" ? "Record current release plan" : "Record current PvE Alliance plan");
      select.disabled = busy || storageFailed || !current || !profileValid(current.currentProfile) || historicalPending() || (!pending && (!review.checked || !formValid(current.form)));
      refresh.disabled = busy; review.disabled = busy;
      for (const b of rows.querySelectorAll("button")) b.disabled = busy || !current || b.dataset.allowed !== "yes" || (historicalPending() && b.dataset.effect === "yes");
      for (const b of blockers.querySelectorAll("button")) b.disabled = busy || !current;
    };
    const messageId = (text, channel) => { const v = text.trim(); if (id(v)) return v; const m = /^https:\/\/discord\.com\/channels\/[0-9]{17,20}\/([0-9]{17,20})\/([0-9]{17,20})$/.exec(v); return m && m[1] === channel ? m[2] : null; };
    const action = async (kind, operation, input) => {
      if (busy || !current || !live() || (kind === "publish" && (historicalPending() || current.selected?.profileRevision !== current.currentProfile?.revision))) return;
      const payload = { publicationId: operation.publicationId, target: operation.target };
      if (kind === "reconcile") { const pointer = messageId(input.value || operation.messageId || "", operation.channelId); if (!pointer) { notice.textContent = "Enter the bot's message ID or its link in the displayed destination."; return; } payload.messageId = pointer; }
      busy = true; buttons();
      try { const r = await api("POST", path + "/" + kind, payload, { live }); if (!obj(r) || !["applied", "known", "held", "unknown", "refused", "known_response_unrecorded"].includes(r.state)) throw new ApiError(200, { error: "unreadable_answer" }); }
      catch { if (live()) notice.textContent = "The operation is unconfirmed. Refresh its original status or check the existing message; do not create another copy."; }
      finally { busy = false; }
      if (live()) await load();
    };
    const operationControls = (operation, canApply) => {
      const pointer = h("input", { type: "text", autocomplete: "off", "aria-label": "Message ID for " + operation.target, placeholder: "Existing bot message ID or link", value: operation.messageId || "" });
      const apply = h("button", { class: "btn small", type: "button", text: "Apply next step", "data-allowed": canApply ? "yes" : "no", "data-effect": "yes", onclick: () => { if (!apply.disabled) action("publish", operation); } });
      const check = h("button", { class: "btn small", type: "button", text: "Check existing message", "data-allowed": ["claimed", "unknown", "held"].includes(operation.state) ? "yes" : "no", onclick: () => { if (!check.disabled) action("reconcile", operation, pointer); } });
      return [h("div", { class: "btn-row" }, apply, check), pointer];
    };
    // Item 7 (14 Oct 2026): the owner-only identity switch. Booleans from the staff status; one confirmed click posts to the
    // Worker, which does everything in one batch or nothing. The page never holds or shows the future identity before activation.
    const switchValid = (v) => obj(v) && ["beta", "full_release"].includes(v.mode) && (v.held === null || typeof v.held === "string") && typeof v.futureProfileConfigured === "boolean" && typeof v.ownerEligibilityQualified === "boolean" && typeof v.projectionSyncQualified === "boolean" && typeof v.activateAvailable === "boolean" && typeof v.returnAvailable === "boolean";
    const drawSwitch = (sw) => {
      clear(switchBox);
      const confirm = h("input", { type: "checkbox", id: "ruleset-switch-confirmed" });
      const activate = h("button", { class: "btn small", type: "button", text: "Activate the full-release identity" });
      const revert = h("button", { class: "btn small", type: "button", text: "Return to the current PvE Alliance identity" });
      const sync = () => { activate.disabled = busy || historicalPending() || !confirm.checked || !sw.activateAvailable; revert.disabled = busy || historicalPending() || !confirm.checked || !sw.returnAvailable; };
      const flip = async (kind) => {
        if (busy || !current || !live() || historicalPending() || !confirm.checked) return;
        busy = true; buttons(); sync();
        try {
          const r = await api("POST", path + "/" + kind, { form: current.form, confirm: true }, { live });
          if (!live()) return;
          if (!obj(r) || !["beta", "full_release"].includes(r.mode) || !obj(r.profile)) throw new ApiError(200, { error: "unreadable_answer" });
          if (S.meta) { S.meta.ruleset = r.profile; S.meta.rulesetHeld = null; }
          notice.textContent = kind === "activate" ? "Full-release identity activated and its publication selected. Apply each target below." : "Current PvE Alliance identity restored and its publication selected. Apply each target below.";
        } catch (e) { if (live()) notice.textContent = "The switch was refused or unconfirmed (" + ((e && e.data && e.data.error) || "unconfirmed") + "). Nothing was published; refresh the status."; }
        finally { busy = false; }
        if (live()) await load();
      };
      activate.addEventListener("click", () => { if (!activate.disabled) flip("activate"); });
      revert.addEventListener("click", () => { if (!revert.disabled) flip("deactivate"); });
      confirm.addEventListener("change", sync);
      add(switchBox, frame("Game identity switch", h("span", { class: "badge", text: sw.held ? "held: " + sw.held : sw.mode === "full_release" ? "full release" : "PvE Alliance" }),
        h("p", { class: "small", text: "Mode " + sw.mode + (sw.revision ? " · revision " + sw.revision : "") + " · future profile configured: " + (sw.futureProfileConfigured ? "yes" : "no") + " · you may switch: " + (sw.ownerEligibilityQualified ? "yes" : "no") + " · publications settled: " + (sw.projectionSyncQualified ? "yes" : "no") }),
        h("p", { class: "muted small", text: "The future identity is read from a private server value the owner sets on the day; it is shown nowhere before activation. The switch records the identity and selects its publication in one step; the three Discord messages still change only through Apply next step." }),
        h("label", null, confirm, " I confirm the owner's condition is met and I intend to switch now."), h("div", { class: "btn-row" }, activate, revert)));
      sync();
    };
    const draw = (d) => {
      if (obj(d) && switchValid(d.rulesetSwitch) && d.rulesetSwitch.held) {
        current = d; clear(rows); clear(blockers); review.checked = false;
        if (S.meta) { S.meta.ruleset = null; S.meta.rulesetHeld = d.rulesetSwitch.held; }
        notice.textContent = "The game identity is held (" + d.rulesetSwitch.held + "). Restore the configured future profile or explicitly return to the current PvE Alliance identity; nothing can be published meanwhile. Stored selection custody is retained; a Return is available only when the server qualifies it.";
        drawSwitch(d.rulesetSwitch); buttons(); return;
      }
      if (!obj(d) || !switchValid(d.rulesetSwitch) || !profileValid(d.currentProfile) || d.futureSwitchAvailable !== false || d.automaticPublication !== false || !formValid(d.form) || !Array.isArray(d.targets) || d.targets.length !== 3 || !Array.isArray(d.blockingOperations) || d.blockingOperations.length > 3 || !d.blockingOperations.every(operationValid) ||
        !(d.selected === null || obj(d.selected) && token(d.selected.publicationId) && Number.isSafeInteger(d.selected.revision) && d.selected.revision > 0 && revisionValid(d.selected.profileRevision)) ||
        d.targets.some((t,i) => !obj(t) || t.target !== targets[i] || !id(t.channelId) || t.parentId !== t.channelId || !states.includes(t.state) || !(t.stage === null || ["pending", "create", "edit", "pin"].includes(t.stage)) || !(t.messageId === null || id(t.messageId)) || !obj(t.payload) || !Array.isArray(t.payload.embeds) || !obj(t.payload.allowed_mentions) || !Array.isArray(t.payload.allowed_mentions.parse) || t.payload.allowed_mentions.parse.length !== 0 || JSON.stringify(t.payload).length > 16000)) throw new ApiError(200, { error: "unreadable_answer" });
      if (S.meta && (M().rulesetHeld || !obj(M().ruleset) || M().ruleset.revision !== d.currentProfile.revision)) { S.meta.ruleset = d.currentProfile; S.meta.rulesetHeld = null; } // reconcile a lost switch answer through the authenticated status
      current = d; drawSwitch(d.rulesetSwitch);
      const selectedCurrent = d.selected?.profileRevision === d.currentProfile.revision, historical = !!d.selected && !selectedCurrent;
      if (pending && selectedCurrent && pending.profileRevision === d.currentProfile.revision && d.selected?.publicationId === pending.form.operationId) { sessionStorage.removeItem(key); pending = null; }
      review.checked = false; clear(rows); clear(blockers);
      notice.textContent = historicalPending() ? "Original selection for " + pending.profileRevision + " is retained and unconfirmed. The current profile differs; recording or applying a plan is blocked. Use an attended original-status check." : storageFailed ? "Original operation storage is unavailable or expired. Publication is held; use an attended status check." : pending ? "An original selection is unconfirmed. Retry that exact selection or refresh its status." : historical ? "Historical selection revision " + d.selected.revision + " · " + d.selected.profileRevision + ". The previews show current source " + d.currentProfile.revision + "; review and record its new plan before applying. Original message custody remains separate." : d.selected ? "Selected revision " + d.selected.revision + " · " + d.currentProfile.revision : "No publication revision selected. " + d.currentProfile.realm + " · " + d.currentProfile.ruleset + " · " + d.currentProfile.faction;
      for (const b of d.blockingOperations) {
        const input = h("input", { type: "text", "aria-label": "Held message ID for " + b.target, placeholder: "Original bot message ID or link", value: b.messageId || "" });
        add(blockers, frame("Original held operation: " + b.target, null, h("p", { text: "Revision " + b.revision + " · " + b.publicationId + " · " + b.state + " · channel " + b.channelId }), input,
          h("button", { class: "btn small", type: "button", text: "Check original held message", onclick: () => action("reconcile", b, input) })));
      }
      for (const t of d.targets) {
        const operation = { ...t, publicationId: d.selected?.publicationId }, blocked = d.blockingOperations.some(b => b.target === t.target);
        add(rows, frame(t.target, h("span", { class: "badge", text: historical ? "Historical state: " + t.state : t.state }), h("p", { class: "small", text: "Destination channel " + t.channelId + (d.selected ? " · operation " + d.selected.publicationId : "") }),
          h("details", null, h("summary", { text: historical ? "Current source preview · historical state is separate" : "Exact approved Discord payload" }), h("pre", { class: "details ruleset-payload-preview", text: JSON.stringify(t.payload, null, 2) })),
          t.messageId ? h("p", { text: (historical ? "Historical message " : "Known message ") + t.messageId }) : null,
          operationControls(operation, selectedCurrent && !blocked && ["pending", "known", "refused"].includes(t.state))));
      }
      buttons();
    };
    const load = async () => {
      if (busy || !live()) return; busy = true; buttons();
      try { const d = await api("GET", path, undefined, { live }); if (live()) draw(d); }
      catch { if (live()) { current = null; clear(rows); clear(blockers); notice.textContent = "Publication status is unavailable or unqualified. No action is enabled."; } }
      finally { busy = false; if (live()) buttons(); }
    };
    select.addEventListener("click", async () => {
      if (select.disabled || busy || !current || !live()) return;
      const exact = pending || { profileRevision: current.currentProfile.revision, form: current.form };
      try { sessionStorage.setItem(key, JSON.stringify(exact)); pending = exact; } catch { storageFailed = true; buttons(); notice.textContent = "The original selection could not be preserved. Nothing was sent."; return; }
      busy = true; buttons();
      try { const r = await api("POST", path + "/select", exact, { live }); if (!live()) return; if (!obj(r) || r.publicationId !== exact.form.operationId || !Number.isSafeInteger(r.revision)) throw new ApiError(200, { error: "unreadable_answer" }); sessionStorage.removeItem(key); pending = null; }
      catch { if (live()) notice.textContent = "The original selection remains unconfirmed. Refresh or retry only that exact operation."; }
      finally { busy = false; }
      if (live()) await load();
    });
    review.addEventListener("change", buttons); refresh.addEventListener("click", load); buttons(); await load();
  }

  // ---------- news (.115) ----------
  /**
   * .115 (Viktor's item A, 2 Oct 2026): the administrators' notices for Community → News (the Worker's site-news.ts). Plain
   * text for the whole guild, shown 1 to 90 days and then deleted; the switch itself is in Settings. A new notice is an
   * operation with an id this page made once: its lost answer freezes the exact payload and offers only "retry the same" or a
   * check (.100/.103), and the Worker never posts a deleted or expired notice again. A change or a deletion carries the
   * notice's revision, so a repeat after a lost answer is refused, never doubled; the page then re-reads the list.
   */
  const NEWS_LOST_CHANGE = "The answer was lost, so the notices were re-read: check the notice before changing it again (a repeated change with the old revision is refused, never doubled).";
  function newsWebhookControls(notice, retainedOnly = false) {
    const owner=S.user, route=currentRoute(), path="/api/news/editor/webhook/";
    let busy=false, snapshot=null, attempted=false;
    const root=h("div",{class:"stack mt-s news-webhook196"}), content=h("div",{class:"stack"}), state=h("p",{class:"small muted",role:"status","aria-live":"polite"});
    const read=h("button",{type:"button",class:"btn small",text:retainedOnly?"Review retained Discord cross-post":"Review optional Discord cross-post"});
    const live=()=>S.user===owner&&S.signedIn&&!S.denied&&currentRoute()===route&&app.contains(root);
    const draw=d=>{
      clear(content); snapshot=d;
      const destination=v=>v&&typeof v.guild==="string"&&typeof v.channel==="string"&&/^\d{17,20}$/.test(v.guild)&&/^\d{17,20}$/.test(v.channel);
      const revision=v=>Number.isSafeInteger(v)&&v>0;
      const payload=d?.payload, payloadValid=payload&&Array.isArray(payload.embeds)&&payload.embeds.length===1&&typeof payload.embeds[0].title==="string"&&typeof payload.embeds[0].description==="string"&&Array.isArray(payload.allowed_mentions?.parse)&&payload.allowed_mentions.parse.length===0;
      if(!d||d.id!==notice.id||d.revision!==notice.revision||typeof d.canPublish!=="boolean"||typeof d.enabled!=="boolean"||typeof d.cleanupOnly!=="boolean"||typeof d.removalPending!=="boolean"||!["not_published","claimed","unknown","known","cleaning","removed","refused"].includes(d.state)||!(d.destination===null||destination(d.destination))||!(d.cleanupRevision===null&&d.cleanupDestination===null||revision(d.cleanupRevision)&&destination(d.cleanupDestination))||!(payload===null||payloadValid)||d.canPublish&&(!d.enabled||d.cleanupOnly||!destination(d.destination)||!payloadValid||typeof d.confirmation!=="string"||!Number.isSafeInteger(d.expiresAt)||d.expiresAt<=nowSec()))throw Error("Unreadable cross-post preview");
      add(content,h("p",{class:"small",text:(d.destination?"Fixed Discord destination: server "+d.destination.guild+" · channel "+d.destination.channel+". ":"")+"Outcome: "+d.state+(d.removalPending?" · removal pending":"")+"."}));
      if(payloadValid)add(content,h("details",null,h("summary",{text:"Current saved notice · revision "+notice.revision}),h("h4",{text:payload.embeds[0].title}),h("p",{class:"prewrap small",text:payload.embeds[0].description})));
      if(d.cleanupRevision!==null)add(content,h("p",{class:"small",text:"Original cross-post revision "+d.cleanupRevision+" · removal destination: server "+d.cleanupDestination.guild+" · channel "+d.cleanupDestination.channel+"."}));
      add(content,h("p",{class:"small muted",text:d.cleanupOnly||retainedOnly?"This view permits original-copy cleanup only. It authorizes no new send.":"No mentions are sent. Publishing is optional and sends one copy of this saved revision. An unknown send remains spent; editing requires old-copy cleanup and a new explicit preview."}));
      const confirm=h("input",{type:"checkbox"}),publish=h("button",{type:"button",class:"btn small",text:"Publish this exact Discord cross-post",disabled:true});
      confirm.addEventListener("change",()=>{publish.disabled=busy||attempted||!confirm.checked||!d.enabled||!d.canPublish||typeof d.confirmation!=="string"||!Number.isSafeInteger(d.expiresAt)||d.expiresAt<=nowSec();});
      publish.addEventListener("click",async()=>{
        if(!live()||retainedOnly||busy||publish.disabled||snapshot!==d||d.expiresAt<=nowSec())return;
        attempted=true;busy=true;publish.disabled=true;read.disabled=true;
        try{const out=await api("POST",path+"publish",{confirmation:d.confirmation,confirm:true},{live});if(live())state.textContent="Original cross-post outcome: "+String(out.state||"unconfirmed")+". Review its status before another action.";}
        catch(error){if(live()){
          const code=codeOf(error),outcome=error?.data?.state;
          if(outcome==="refused")state.textContent="Discord refused this send. This revision remains spent; review its original status and edit the notice before a new publication.";
          else if(outcome==="known")state.textContent="A Discord copy was recorded but was not accepted as current. Removal was requested; review the original cleanup state.";
          else if(["explicit_confirmation_required","news_webhook_confirmation_invalid","news_webhook_confirmation_spent_or_changed","news_webhook_destination_unconfirmed","news_webhook_claim_refused","slow_down"].includes(code))state.textContent="This request was refused before a new send. Review the original status or open a fresh preview; any earlier uncertain copy remains held.";
          else state.textContent="The original send is unconfirmed and must not be repeated. Review the original status; an absent pointer does not prove no message was sent.";
        }}
        finally{busy=false;if(live()){read.disabled=false;clear(content);snapshot=null;}}
      });
      if(!retainedOnly&&d.canPublish&&!attempted)add(content,[h("label",null,confirm," I reviewed this saved notice and exact destination."),publish]);
      const removeConfirmed=h("input",{type:"checkbox"}),remove=h("button",{type:"button",class:"btn small",text:"Request cross-post removal",disabled:true});
      removeConfirmed.addEventListener("change",()=>{remove.disabled=busy||!removeConfirmed.checked;});
      const removal=async sub=>{
        if(!live()||busy||snapshot!==d||!revision(d.cleanupRevision)||!destination(d.cleanupDestination))return;busy=true;read.disabled=true;remove.disabled=true;
        try{const out=await api("POST",path+sub,{id:notice.id,revision:d.cleanupRevision},{live});if(live())state.textContent="Original cleanup state: "+String(out.state||"unconfirmed")+". Unknown outcomes remain held; no copy is resent.";}
        catch{if(live())state.textContent="Cleanup is unconfirmed. Review the original state; no copy was resent.";}
        finally{busy=false;if(live()){read.disabled=false;clear(content);snapshot=null;}}
      };
      remove.addEventListener("click",()=>{if(!remove.disabled)removal("revoke");});
      if(d.cleanupRevision!==null&&!["not_published","removed","refused"].includes(d.state))add(content,[h("label",null,removeConfirmed," I intend to remove the original Discord cross-post."),remove]);
      if(d.removalPending&&d.cleanupRevision!==null)add(content,h("button",{type:"button",class:"btn small",text:"Continue requested removal",onclick:()=>removal("reconcile")}));
    };
    read.addEventListener("click",async()=>{
      if(!live()||busy)return;busy=true;read.disabled=true;clear(content);snapshot=null;
      try{const d=await api("GET",path+"preview?id="+encodeURIComponent(notice.id)+"&revision="+notice.revision,undefined,{live});if(live()){draw(d);state.textContent="Preview and original status only. No cross-post was sent.";}}
      catch(error){if(live())state.textContent=explain(error,"Optional cross-posting is unavailable. No message was sent.");}
      finally{busy=false;if(live())read.disabled=false;}
    });
    add(root,[read,state,content]);return root;
  }
  function retainedNewsWebhookControls() {
    const owner=S.user,route=currentRoute(),root=h("div",{class:"stack news-webhook-retained196"}),list=h("div",{class:"stack"});
    const status=h("p",{class:"small muted",role:"status","aria-live":"polite",text:"Read original Discord cross-post custody, including notices no longer shown. No message is sent by this read."});
    const read=h("button",{type:"button",class:"btn small",text:"Read retained cross-posts"}),next=h("button",{type:"button",class:"btn small",text:"Next retained cross-posts",disabled:true});
    let busy=false,cursor=null,invalidTotal=0;
    const live=()=>S.user===owner&&S.signedIn&&!S.denied&&currentRoute()===route&&app.contains(root);
    const validId=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{22}$/.test(v);
    const load=async after=>{
      if(!live()||busy)return;busy=true;read.disabled=true;next.disabled=true;clear(list);
      try{
        const d=await api("GET","/api/news/editor/webhook/retained"+(after?"?after="+encodeURIComponent(after):""),undefined,{live});
        if(!live())return;
        const destination=v=>v&&typeof v.guild==="string"&&typeof v.channel==="string"&&/^\d{17,20}$/.test(v.guild)&&/^\d{17,20}$/.test(v.channel);
        if(!d||d.readOnly!==true||d.limit!==50||!Array.isArray(d.records)||d.records.length>50||d.returnedCount!==d.records.length||!Number.isSafeInteger(d.inspectedCount)||d.inspectedCount<d.records.length||d.inspectedCount>50||!Number.isSafeInteger(d.invalidCount)||d.invalidCount<0||d.invalidCount>d.inspectedCount||typeof d.complete!=="boolean"||typeof d.exhausted!=="boolean"||typeof d.truncated!=="boolean"||!(d.nextCursor===null||validId(d.nextCursor))||d.exhausted!==(d.nextCursor===null)||d.complete!==(d.exhausted&&d.invalidCount===0)||d.truncated!==!d.exhausted||after&&d.nextCursor!==null&&d.nextCursor<=after||new Set(d.records.map(x=>x?.id)).size!==d.records.length||d.records.some(x=>!x||!validId(x.id)||after&&x.id<=after||!Number.isSafeInteger(x.cleanupRevision)||x.cleanupRevision<1||!destination(x.cleanupDestination)||!["claimed","unknown","known","cleaning"].includes(x.state)||typeof x.removalPending!=="boolean"||typeof x.uncertain!=="boolean"))throw Error("Unreadable retained cross-post list");
        invalidTotal=(after?invalidTotal:0)+d.invalidCount;
        cursor=d.nextCursor;
        for(const n of d.records)add(list,h("div",{class:"card"},h("h3",{text:"Original cross-post · "+n.id}),h("p",{class:"small",text:"Revision "+n.cleanupRevision+" · "+n.state+(n.removalPending?" · removal pending":"")+" · server "+n.cleanupDestination.guild+" · channel "+n.cleanupDestination.channel}),newsWebhookControls({id:n.id,revision:n.cleanupRevision},true)));
        status.textContent=d.records.length+" original cross-posts on this page. "+(d.exhausted?"End of this traversal.":"More retained entries remain; use Next.")+(invalidTotal?" "+invalidTotal+" unreadable entries were refused during this traversal; it is incomplete and requires attended review.":"")+" This is current retained custody, not complete publication history.";
      }catch(e){if(live()){cursor=null;status.textContent=explain(e,"Retained cross-posts could not be read. No message was sent.");}}
      finally{busy=false;if(live()){read.disabled=false;next.disabled=cursor===null;}}
    };
    read.addEventListener("click",()=>load(null));next.addEventListener("click",()=>{if(cursor!==null)load(cursor);});
    add(root,[status,h("div",{class:"btn-row"},read,next),list]);return root;
  }
  async function adminNews(body, message = "", endpoint = "/api/admin/news") {
    let d;
    try {
      d = await api("GET", endpoint);
    } catch (e) {
      clear(body);
      add(body, frame("News", null, h("p", { class: "err small", role: "alert", text: explain(e, "The notices could not be read.") })));
      if (e && (e.status === 403 || e.status === 503)) refreshCommunity();
      return;
    }
    const limits = d.limits || {};
    const dayList = Array.isArray(limits.days) ? limits.days : [1, 3, 7, 14, 30, 60, 90];
    const notices = Array.isArray(d.notices) ? d.notices : [];
    const opId = d.opId; // fixed for this page's new notice: a retry after a lost answer replays the same creation. The Worker hands it out with its time in it and takes it for 30 days (Codex's finding 5, 3 Oct 2026)
    let frozen = null; // .103: the exact payload whose answer was lost
    let editing = null; // the notice being changed, or null for a new one
    const title = h("input", { type: "text", maxlength: String(limits.titleMax || 80), autocomplete: "off" });
    const text = h("textarea", { rows: "6", maxlength: String(limits.bodyMax || 2000) });
    const daysSel = h("select", null, dayList.map((n) => h("option", { value: String(n), text: plural(n, "day"), selected: n === (limits.defaultDays || 30) })));
    const formTitle = h("h2", { text: "New notice" });
    const submit = h("button", { class: "btn", type: "button", text: d.canAnnounceForever ? "Post and notify @everyone" : "Post notice" });
    const stopEdit = h("button", { class: "btn small", type: "button", text: "Cancel editing", hidden: true });
    const editStatus = h("div", { class: "muted small", role: "status", "data-news-edit-status": "true" });
    const err = errorLine(""); err.hidden = true;
    err.setAttribute("tabindex", "-1");
    const form = h("div");
    const pending = h("div");
    // Item 29: an attended writing aid only; it cannot replace a draft or change a pending operation.
    const brief = h("button", { class: "btn small", type: "button", text: "Start a Daily Brief" });
    let locked = false;
    const updateBrief = () => { brief.disabled = locked || !d.newsOn || !!editing || !!frozen || title.value !== "" || text.value !== ""; };
    const touched = () => { setDirty("admin-news", true); updateBrief(); };
    title.addEventListener("input", touched);
    text.addEventListener("input", touched);
    brief.addEventListener("click", () => {
      updateBrief();
      if (brief.disabled) return;
      title.value = "Daily Brief — " + new Date(nowMs()).toISOString().slice(0, 10) + " (UTC)";
      text.value = "Summary\n[The main update in your own words.]\n\nGuild updates\n[Confirmed decisions and practical details.]\n\nComing up\n[Event, date, time and time zone.]\n\nSources\n[Original source, date and full URL for each report.]\n\nCorrections\n[Any correction to an earlier brief, or None.]";
      touched();
      text.focus();
      text.setSelectionRange?.(0, 0);
      text.scrollTop = 0;
    });
    const lock = (on) => { locked = on; for (const el of [title, text, daysSel, submit, stopEdit]) el.disabled = on || !d.newsOn; updateBrief(); };
    const clearFormError = () => {
      err.hidden = true;
      err.textContent = "";
      showFieldError(form, null);
    };
    const fail = (ex, fallback) => {
      if (currentEditor()) {
        const message = explain(ex, fallback), field = ex?.data?.field;
        if (ex?.status === 400 && codeOf(ex) === "invalid" && ["title", "body", "days"].includes(field)) {
          showFieldError(form, `news-${field}`, message);
        } else {
          err.textContent = message;
          err.hidden = false;
          err.focus();
        }
      }
      if (ex && (ex.status === 403 || ex.status === 503)) refreshCommunity();
    };
    const again = (note) => { setDirty("admin-news", false); return adminNews(body, note, endpoint); };
    const send = async (payload) => {
      const out = await api("POST", endpoint, payload);
      if (!out || !out.notice || out.notice.id !== payload.id) throw new ApiError(200, { error: "unreadable_answer" }); // the answer is THIS operation's notice before anything is shown as posted
      const status=!payload.announceForever ? "Saved on the website." : out.replay ? "Already saved. Check #announcements for the original delivery. No repeat ping was sent." :
        out.discord==="pinged" ? "Posted on the website and notified @everyone in Olympus Forever." :
        out.discord==="posted" ? "Posted on the website and in Discord, but Discord did not confirm the @everyone mention." :
        out.discord==="held" ? "Posted on the website. Discord could not publish to #announcements. Check the bot’s channel access." :
        "Saved on the website. Check #announcements before following up. Delivery could not be confirmed.";
      toast(status,out.discord==="pinged"?"good":"warn");
      await again(out.discord==="pinged"?"":status);
    };
    const refusedCreate = async (ex) => {
      // this page's operation is spent (its notice was deleted or ran out, another notice holds the id, or the id is too old to
      // post): a fresh page gets a fresh id, and the old text is not left in the form to be posted again by a second click
      if (["deleted", "expired", "op_conflict", "stale_page"].includes(codeOf(ex))) { await again(`${explain(ex)} The page has been reloaded for a new notice.`); return; }
      lock(false);
      fail(ex, "The notice could not be posted.");
    };
    const create = async () => {
      if (!currentEditor() || locked || frozen || !d.newsOn) return;
      const payload = { id: opId, title: title.value.trim(), body: text.value, days: Number(daysSel.value), ...(d.canAnnounceForever?{announceForever:true}:{}) };
      if (!payload.title || !payload.body.trim()) { fail(new Error(), "Enter a headline and the announcement text."); return; }
      if (d.canAnnounceForever && !await confirmBox("Notify @everyone in Olympus Forever?", "Post “"+payload.title+"” on the website and send its headline and link to #announcements. The Discord headline will stay there after the website notice expires.", "Post and notify") || !currentEditor() || locked || frozen || editing) return;
      lock(true);
      try { await send(payload); } catch (ex) {
        if (!uncertain(ex)) { await refusedCreate(ex); return; }
        frozen = payload;
        lostAnswer({ pending, lock, what: "The notice",
          unprovenMessage: "No live notice is shown under this form's id. It may never have been stored, or it may have been deleted or expired. Retry the same operation to check its status.",
          retry: async () => { try { await send(frozen); return "done"; } catch (ex2) { if (uncertain(ex2)) return "lost"; frozen = null; clear(pending); await refusedCreate(ex2); return "done"; } },
          check: async () => {
            try {
              const l = await api("GET", endpoint);
              if (l && Array.isArray(l.notices) && l.notices.some((x) => x.id === opId)) { toast("Saved on the site. Check #announcements before following up.", "warn"); await again(); return "found"; }
              // This list contains live notices only. Absence does not prove that the operation was never stored:
              // its deleted/expired notice may still have a tombstone. Keep the frozen operation and its retry.
              return "unproven";
            } catch { return "lost"; }
          } });
      }
    };
    const change = async () => {
      const n = editing, days = Number(daysSel.value);
      if (!(await confirmBox("Save the changes to this notice?", `"${title.value.trim() || n.title}" changes on News at once. It is shown until ${fmtDay(n.postedAt + days * 86400)}, counted from when it was first posted.`, "Save changes"))) return;
      lock(true);
      try {
        const out = await api("POST", endpoint + "/update", { id: n.id, revision: n.revision, title: title.value.trim(), body: text.value, days });
        if (!out || !out.notice || out.notice.id !== n.id) throw new ApiError(200, { error: "unreadable_answer" });
        toast("Saved.", "good");
        await again();
      } catch (ex) {
        if (uncertain(ex)) { await again(NEWS_LOST_CHANGE); return; }
        if (codeOf(ex) === "stale_revision" || codeOf(ex) === "not_found") { await again(`${explain(ex)} The list below has been reloaded.`); return; }
        lock(false);
        fail(ex, "The notice could not be changed.");
      }
    };
    const remove = (n) => async () => {
      if (!(await confirmBox("Delete this notice?", `"${n.title}" disappears from News at once. A page opened earlier cannot post it again: a page posts only within 30 days of being opened, and this notice's id is kept for 120 days from its first posting.`, "Delete", { danger: true }))) return;
      try {
        await api("POST", endpoint + "/delete", { id: n.id, revision: n.revision });
        toast("Deleted.", "good");
        await again();
      } catch (ex) {
        await again(uncertain(ex) ? NEWS_LOST_CHANGE : `${explain(ex, "The notice could not be deleted.")} The list below has been reloaded.`);
        if (ex && (ex.status === 403 || ex.status === 503)) refreshCommunity();
      }
    };
    const originalEditor = S.user, originalRevision = decisionActorRevision;
    const currentEditor = () => app.contains(body) && S.user === originalEditor && decisionActorRevision === originalRevision;
    const edit = (n) => async () => {
      if (locked || frozen || !d.newsOn || !currentEditor() || !app.contains(title)) return;
      if (dirtyKeys.has("admin-news") && !(await confirmBox("Replace this unsaved draft?", `Open “${n.title}” for editing?`, "Replace draft"))) return;
      if (locked || frozen || !currentEditor() || !app.contains(title)) return;
      editing = n;
      formTitle.textContent = "Change a notice";
      title.value = n.title;
      text.value = n.body;
      const was = Math.round((n.until - n.postedAt) / 86400);
      daysSel.value = String(dayList.includes(was) ? was : limits.defaultDays || 30);
      submit.textContent = "Save changes";
      stopEdit.hidden = false;
      clearFormError();
      setDirty("admin-news", false);
      editStatus.textContent = `Editing ${n.title}.`;
      updateBrief();
      title.focus({ preventScroll: true });
      scrollToSection(title);
    };
    submit.addEventListener("click", () => { if (frozen) return; clearFormError(); return editing ? change() : create(); });
    stopEdit.addEventListener("click", async () => {
      const id = editing?.id;
      if (!id || !currentEditor()) return;
      await again();
      if (currentEditor()) body.querySelector(`[data-news-edit-id="${CSS.escape(id)}"]`)?.focus();
    });
    lock(false);
    const list = notices.map((n) => h("div", { class: "card" },
      h("h3", { text: n.title }),
      h("p", { class: "small", text: n.body.length > 200 ? `${n.body.slice(0, 200)}…` : n.body }),
      h("p", { class: "muted small", text: `Posted ${fmtDateTime(n.postedAt)}${n.editedAt ? ` · changed ${fmtDateTime(n.editedAt)}` : ""} · shown until ${fmtDateTime(n.until)} · revision ${n.revision}` }),
      h("div", { class: "btn-row" },
        h("button", { class: "btn small", type: "button", text: "Edit", "data-news-edit-id": n.id, disabled: !d.newsOn, onclick: edit(n) }),
        h("button", { class: "btn small danger", type: "button", text: "Delete", onclick: remove(n) })), d.canUseWebhook ? newsWebhookControls(n) : null));
    add(form, [
      fieldBox("news-title", "Title", title, { required: true, hint: `Up to ${limits.titleMax || 80} characters.` }),
      fieldBox("news-body", "Text", text, { required: true, hint: `Up to ${limits.bodyMax || 2000} characters. A blank line starts a new paragraph.` }),
      fieldBox("news-days", "Show for", daysSel),
      h("div", { class: "savebar" }, err, h("div", { class: "btn-row" }, submit, stopEdit)), pending,
    ]);
    clear(body);
    add(body, [
      message ? noticeBox("warn", "icon-warning", h("p", { text: message })) : null,
      frame("News", h("span", { class: "badge " + (d.newsOn ? "green" : "muted"), text: d.newsOn ? "on" : "off" }),
        h("p", { class: "muted small", text: "Signed-in server members can read new announcements. Guild notices and activity figures stay in the member view. Staff can change availability in Admin → Settings." }),
        d.newsOn ? null : noticeBox("info", "icon-clock", h("p", { text: "News is switched off (Admin → Settings); notices cannot be posted while it is off." })),
        kv([["Shown now", `${notices.length} of ${limits.liveMax || 20}`], ["Past their time, awaiting the cleanup", String(d.awaitingCleanup || 0)], ["Operation records kept (120 days each)", String(d.operationRecords || 0)]])),
      frame("Notices shown now", null, list.length ? list : h("p", { class: "muted small", text: "No notice is shown right now." })),
      d.canUseWebhook ? frame("Retained Discord cross-posts", null, retainedNewsWebhookControls()) : null,
      frame(formTitle, null,
        editStatus,
        h("p", { class: "muted small", text: !d.canAnnounceForever ? "This office can post a guild notice on the website." : "New posts are visible to all signed-in members and notify @everyone in Olympus Forever’s #announcements. Only the headline and a link go to Discord. Keep personal details out. Edits and deletions affect the website only." }),
        h("div", { class: "btn-row" }, brief),
        h("p", { class: "muted small", text: "The Daily Brief starter fills a blank new notice. Replace its prompts with your own text and check dates and sources before posting." }),
        form),
    ]);
  }

  // ---------- applications ----------
  const applicationListReads = new WeakMap();
  async function adminApplications(body) {
    const f = A.apps;
    const sent = { ...f }, read = {};
    applicationListReads.set(body, read);
    const data = await api("GET", "/api/admin/applications?" + qs({ position: sent.position, backups: sent.position ? sent.backups : false, profession: sent.profession, status: sent.status, q: sent.q, offset: sent.offset, sort: sent.sort === "old" ? "old" : "" }));
    if (applicationListReads.get(body) !== read || !app.contains(body)) return;
    const position = h("select", { id: "application-filter-position" }, h("option", { value: "", text: "All positions" }), M().positions.map((p) => h("option", { value: p.key, text: p.label, selected: sent.position === p.key })));
    const profession = professionSelect(M().professions || [], sent.profession, "Any profession", { id: "application-filter-profession" });
    const withBackups = h("input", { id: "application-filter-backups", type: "checkbox", checked: sent.backups });
    const status = h("select", { id: "application-filter-status" }, [["open", "Open (not decided yet)"], ["", "All"], ["submitted", "Submitted"], ["reviewing", "Under review"], ["accepted", "Accepted"], ["declined", "Not accepted"], ["withdrawn", "Withdrawn"], ["denied", "Denied accounts"]].map(([k, t]) => h("option", { value: k, text: t, selected: sent.status === k })));
    const search = h("input", { id: "application-filter-search", type: "search", value: sent.q, placeholder: "Name or character" });
    const sort = h("select", { id: "application-filter-sort" }, h("option", { value: "new", text: "Recently updated", selected: sent.sort !== "old" }), h("option", { value: "old", text: "Oldest first", selected: sent.sort === "old" }));
    const apply = () => { f.position = position.value; f.backups = withBackups.checked; f.profession = profession.value; f.status = status.value; f.q = search.value.trim(); f.sort = sort.value; f.offset = 0; adminApplications(body); };
    position.addEventListener("change", apply);
    profession.addEventListener("change", apply);
    withBackups.addEventListener("change", apply);
    status.addEventListener("change", apply);
    sort.addEventListener("change", apply);
    search.addEventListener("keydown", (e) => { if (e.key === "Enter") apply(); });
    const rows = data.items.map((it) => {
      const tr = h("tr", { class: "clickable" },
        h("td", { class: "wrap" }, h("a", { class: "application-open", href: `#/admin/applications/${it.user.id}`, title: "Open application" }, userCell(it.user))),
        h("td", { class: "wrap" }, applicationBadges199(it.answers), h("span", { class: "nowrap" }, posIcon(firstChoiceKey(it), "s"), " ", roleName(firstChoiceKey(it))), (it.backups || []).length ? h("div", { class: "faint small", text: "then " + it.backups.map(roleName).join(", ") }) : null),
        h("td", null, it.class ? clsLabel(it.class) : null, h("div", { class: "small muted" }, roleIcon(it.role), " ", labelOf(M().roles, it.role))),
        h("td", null, fitView(it.fit, { compact: true })),
        h("td", null, h("span", { class: "status " + (it.user.denied ? "denied" : it.status), text: it.user.denied ? "Denied" : statusText(it.status) })),
        h("td", { class: "nowrap", text: it.user.accountCreated ? plural(days(it.user.accountCreated), "day") : "Unknown" }),
        h("td", { class: "nowrap", text: it.user.serverJoined ? plural(days(it.user.serverJoined), "day") : "Unknown" }),
        h("td", { class: "nowrap", text: ago(it.updatedAt) }));
      tr.addEventListener("click", (event) => { if (event.target instanceof Element && event.target.closest("a")) return; location.hash = `#/admin/applications/${it.user.id}`; });
      return tr;
    });
    const pager = h("div", { class: "pager" },
      h("span", { class: "muted small", text: data.total ? `${data.offset + 1}–${data.offset + data.items.length} of ${data.total}` : "Nothing matches." }),
      h("div", { class: "btn-row" },
        h("button", { class: "btn small", type: "button", text: "Previous", disabled: data.offset === 0, onclick: () => { f.offset = Math.max(0, f.offset - data.pageSize); adminApplications(body); } }),
        h("button", { class: "btn small", type: "button", text: "Next", disabled: data.offset + data.items.length >= data.total, onclick: () => { f.offset += data.pageSize; adminApplications(body); } })));
    const filterSummary = [sent.position ? roleName(sent.position) + (sent.backups ? " (including backups)" : " (first choice)") : "", sent.profession ? labelOf(M().professions || [], sent.profession) : "", sent.status === "open" ? "Open applications" : sent.status ? statusText(sent.status) : "All statuses", sent.q ? "Search: “" + sent.q + "”" : "", sent.sort === "old" ? "Oldest first" : "Recently updated"].filter(Boolean).join(" · ");
    const filterState = adminFilterState(body, !!(sent.position || sent.profession || sent.q || sent.status !== "open" || sent.sort === "old"));
    const filters = h("details", { class: "admin-filter-panel" }, h("summary", { text: "Filter and sort applications — " + filterSummary }), h("div", { class: "filters" },
        h("label", { class: "field" }, h("span", { class: "lab small", text: "Position" }), position),
        h("label", { class: "field" }, h("span", { class: "lab small", text: "Profession" }), profession),
        h("label", { class: "field" }, h("span", { class: "lab small", text: "Status" }), status),
        h("label", { class: "field" }, h("span", { class: "lab small", text: "Search (Enter)" }), search),
        h("label", { class: "field narrow" }, h("span", { class: "lab small", text: "Order" }), sort),
        h("label", { class: "check", hidden: !sent.position }, withBackups, h("span", { class: "small", text: "Backup choices count too" }))));
    filters.open = filterState.open;
    clear(body);
    add(body, frame("Applications", null, filters,
      h("p", { class: "table-scroll-hint small muted", text: "Scroll sideways to see every column." }),
      h("div", { class: "table-wrap" }, h("table", { class: "data admin-applications" },
        h("thead", null, h("tr", null, ["Applicant", "Applied for", "Class · role", "Raid evenings", "Status", "Account age", "In the server", "Updated"].map((t) => h("th", { text: t })))),
        h("tbody", null, rows))),
      pager));
    restoreAdminFilterFocus(body, filterState);
  }

  const applicationDecisionReads = new WeakMap();
  async function adminApplication(body, id, draft = null) {
    const read = {}, actor = S.user, actorState = JSON.stringify(actor), actorRevision = decisionActorRevision, route = currentRoute();
    applicationDecisionReads.set(body, read);
    const live = () => applicationDecisionReads.get(body) === read && app.contains(body) && currentRoute() === route
      && S.signedIn && !S.denied && S.user === actor && actor?.isAdmin && JSON.stringify(actor) === actorState && decisionActorRevision === actorRevision;
    // Tokens precede the displayed detail. A stale view never prepares a replacement target at click time.
    const targets = new Map();
    const reviewTime = () => globalThis.performance?.now?.() ?? Date.now();
    clear(body); add(body, h("p", { role: "status", text: "Opening the application…" }));
    let d, reviewKey;
    try {
      for (const targetRoute of ["status", "deny", "undeny", "delete"]) {
        if (!live()) return;
        const action = targetRoute === "delete" ? "partial_delete" : "business_only";
        const permanentDenial = targetRoute === "deny" || targetRoute === "undeny";
        const policy = permanentDenial ? "&decisionPolicy=permanent_denial" : "";
        const requestedAt = reviewTime();
        const prepared = await api("GET", `/api/admin/users/${encodeURIComponent(id)}/decision-target?route=${targetRoute}&decisionAction=${action}${policy}`, undefined, { live });
        if (!live()) return;
        if (targetRoute === "deny" && prepared?.decisionAvailable === false && prepared.targetToken === null) continue;
        const lift = targetRoute === "undeny";
        if (lift && prepared?.decisionAvailable === false && prepared.decisionAction === "business_only"
          && prepared.targetToken === null && prepared.preparedAt === null && prepared.expiresAt === null && prepared.reviewKey === null) continue;
        const allowed = targetRoute === "deny" ? ["membership_rejection_v1"]
          : targetRoute === "undeny" ? ["business_only", "membership_reconsideration_v1"] : [action];
        if (!prepared || (lift && prepared.decisionAvailable !== true) || typeof prepared.targetToken !== "string" || !prepared.targetToken || prepared.targetToken.length > 8192
          || !Number.isSafeInteger(prepared.preparedAt) || prepared.preparedAt <= 0 || !Number.isSafeInteger(prepared.expiresAt)
          || prepared.expiresAt <= prepared.preparedAt || prepared.expiresAt - prepared.preparedAt > 300
          || typeof prepared.reviewKey !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(prepared.reviewKey)) throw new ApiError(409, { message: "The decision could not be prepared. Reload the application and review it again." });
        if (!allowed.includes(prepared.decisionAction)) throw new ApiError(409, { message: "The prepared decision did not match this action. Reload the application and review it again." });
        if (reviewKey && prepared.reviewKey !== reviewKey) throw new ApiError(409, { error: "review_changed" });
        reviewKey = prepared.reviewKey;
        // Start before transport and round the D1 seconds down conservatively.
        const deadline = requestedAt + (prepared.expiresAt - prepared.preparedAt - 1) * 1000;
        targets.set(targetRoute, Object.freeze({ token: prepared.targetToken, action: prepared.decisionAction, deadline }));
      }
      d = await api("GET", `/api/admin/applications/${encodeURIComponent(id)}`, undefined, { live });
      if (!live()) return;
      if (!d || d.user?.id !== id || !d.account) throw new ApiError(409, { message: "The application answer did not match this account. Reload it before deciding." });
      if (d.reviewKey !== reviewKey) throw new ApiError(409, { error: "review_changed" });
    }
    catch (err) {
      if (!live() || err && err.status === 401) return;
      const held = err && err.status === 409 && codeOf(err) === "original_membership_decision_held";
      const changed = err && err.status === 409 && codeOf(err) === "review_changed";
      clear(body);
      add(body, frame(held ? "Application decision held" : "Application could not be opened", h("a", { class: "btn small", href: "#/admin/applications", text: "Back to all applications" }),
        noticeBox("warn", "icon-warning", h("p", { text: held
          ? "The original membership decision for this account could not be safely confirmed. No data or access was changed. Ask a site administrator to investigate. Reopening alone may not resolve this hold."
          : changed ? "The account changed while you opened the review. Open the current record before deciding."
          : "This application could not be loaded. Return to the list and try again." })),
        // sync503 (14 Nov 2026): a failed read offers Try again, never for a held decision. A click reloads the view once; nothing repeats by itself.
        changed || draft ? h("button", { class: "btn small", type: "button", text: changed ? "Open the current account" : "Retry and keep my note", onclick: () => { if (live()) adminApplication(body, id, changed ? null : draft); } })
          : held ? null : readRetryButton(err, () => { if (live()) adminApplication(body, id); })));
      return;
    }
    if (!live()) return;
    const u = d.user;
    const a = d.application;
    const acct = d.account;
    const note = h("textarea", { rows: "3", maxlength: "1000" });
    const savedNote = a?.adminNote || "";
    const keptDraft = !!a && draft?.reviewKey === reviewKey;
    if (a) note.value = keptDraft ? draft.text : savedNote;
    let pending = false, spent = false;
    const deadline = Math.min(...Array.from(targets.values(), target => target.deadline));
    const decisionWindow = h("p", { class: "small muted" });
    const decisionNotice = h("p", { class: "small muted", role: "status",
      text: keptDraft ? "Your unsaved note was kept. Review it against this refreshed application before saving."
        : draft ? "The original account or application is unavailable. This view shows the current record." : "" });
    const controls = [];
    const reload = h("button", { type: "button", class: "btn small", text: "Reload application",
      onclick: () => { if (live() && !pending) adminApplication(body, id, a && note.value !== savedNote ? { reviewKey, text: note.value } : null); } });
    const sync = () => {
      const left = Math.max(0, Math.ceil((deadline - reviewTime()) / 1000));
      const unavailable = !live() || pending;
      for (const control of controls) control.disabled = unavailable || spent || left === 0;
      note.disabled = unavailable;
      reload.disabled = unavailable;
      reload.textContent = left === 0 && !spent ? "Reload to decide" : "Reload application";
      decisionWindow.textContent = spent ? "" : left === 0 ? "Decision window ended."
        : `Decision window ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
      return live() && !spent && left > 0;
    };
    const decide = async (targetRoute, makeBody, success) => {
      if (!live() || pending || spent || reviewTime() >= deadline) { sync(); return; }
      pending = true; sync(); // Own the dialog as well as the write; a second click cannot open another.
      try {
        const payload = await makeBody();
        if (payload === null || !live()) return;
        if (reviewTime() >= deadline) {
          decisionNotice.textContent = "The review expired before you sent a decision. Reload the application to review it again.";
          return;
        }
        const target = targets.get(targetRoute);
        if (!target) throw new ApiError(409, { message: "Reload the application and review it again." });
        // Once dispatched, neither a lost answer nor a refusal renews any authority on this old view.
        spent = true; targets.clear(); sync();
        const path = targetRoute === "status" ? `/api/admin/applications/${encodeURIComponent(id)}/status` : `/api/admin/users/${encodeURIComponent(id)}/${targetRoute}`;
        const result = await api("POST", path, payload, { live, headers: { "X-Olympus-Decision-Target": target.token, "X-Olympus-Decision-Action": target.action } });
        if (!live()) return;
        const confirmed = targetRoute === "delete" ? result?.ok === true : result?.user?.id === id
          && (targetRoute === "status" ? result.application?.status === payload.status : result.user.denied === (targetRoute === "deny"));
        if (!confirmed) throw new ApiError(409, { message: "The decision answer did not match this account and action. Reload the application before another decision." });
        success(result); // An acknowledged success may start a fresh, visibly loading review. Never retry this write.
      } catch (err) {
        if (!live()) return;
        const refused = codeOf(err);
        decisionNotice.textContent = refused === "reload" ? "Reload the site to open the latest decision screen."
          : refused === "target_expired" ? "This review expired. Reload the application to review it again."
          // CL2-129: review_changed is refused before any write (privacy-rejection-decision.ts prepareMembershipDecision).
          : refused === "review_changed" ? "No decision was saved: this account or application changed after you opened it. Reload it and review the current record."
          : spent ? "The decision result could not be confirmed. Reload the application and review the current account before deciding again."
          : "No decision was sent. Review the application before trying again.";
      } finally { pending = false; sync(); }
    };
    const setStatus = status => decide("status", async () => ({ status, note: note.value }), result => {
      toast(`Marked ${statusText(status).toLowerCase()}.` + approvalNotice358(result), "good"); adminApplication(body, id);
    });
    const denyBtn = u.denied
      ? targets.has("undeny")
        ? h("button", { class: "btn", type: "button", text: "Lift the denial", onclick: () => decide("undeny", async () =>
            await confirmBox("Lift the denial?", "They can use the site again. Reserved names released by the denial stay released.", "Lift it") ? undefined : null,
            () => { toast("Denial lifted."); adminApplication(body, id); }) })
        : h("p", { class: "small muted", text: "Lifting this denial is on hold. Staff need to verify the original decision." })
      : !targets.has("deny") ? h("p", { class: "small muted", text: "A permanent denial for this account requires an attended membership review." })
      : h("button", { class: "btn danger", type: "button", text: "Deny permanently", onclick: () => decide("deny", async () => {
          const reason = await promptBox("Deny permanently", "For joke, troll or abusive applications. They are signed out, cannot save anything again, their votes stop counting, their application leaves the board, and their reserved names are released.", "Reason (only site admins see it; an officer's lookup shows only that the account was denied)", "Deny permanently", { danger: true });
          return reason === null ? null : { reason };
        }, () => { toast("Denied."); adminApplication(body, id); }) });
    const deleteBtn = h("button", { class: "btn danger", type: "button", text: "Delete their site data", onclick: () => decide("delete", async () => {
      const mentions = h("input", { type: "checkbox", checked: true });
      const extra = h("label", { class: "check field" }, mentions, h("span", null, "Also remove other members' write-ins, friends-list entries and references that name this account", h("span", { class: "hint", text: "Their Discord name, with any reason or note written about them. Leave it ticked for a request to be forgotten." })));
      return await confirmBox("Delete everything the site holds about this account?", "For a request to be forgotten. Their application, votes, write-ins, friends list and reserved names are removed, votes others cast on their application too, and they are signed out. Names already in the invite queue are taken out of it. A permanent denial is kept (only the id and the decision). This cannot be undone.", "Delete their data", { danger: true, typeToConfirm: "DELETE", extra }) ? { mentions: mentions.checked } : null;
    }, () => { toast("Their site data is deleted.", "good"); location.hash = "#/admin/applications"; }) });
    const list = (items, fn, empty) => (items && items.length ? h("div", { class: "stack" }, items.map(fn)) : h("p", { class: "muted small", text: empty }));
    // A role without a public vote has no board: listed only with votes from before it was taken off the vote.
    const boardRows = (d.board || []).filter((b) => !noVoteFor(b.role) || b.yes || b.no);
    clear(body);
    add(body, [
      h("p", null, h("a", { href: "#/admin/applications", text: "Back to all applications" })),
      frame(h("h2", null, discordAvatar(u, { class: "av", width: "32", height: "32" }), discordIdentity(u) || u.label),
        h("span", null, u.denied ? h("span", { class: "badge red", text: "Denied" }) : a ? h("span", { class: "status " + a.status, text: statusText(a.status) }) : h("span", { class: "badge muted", text: "No application" })),
        h("dl", { class: "kv" },
          h("dt", { text: "Discord id" }), h("dd", { text: u.id }),
          h("dt", { text: "Account age" }), h("dd", { text: ageText(u.accountCreated) }),
          h("dt", { text: "In Asmongold's server" }), h("dd", { text: u.inServer ? ageText(u.serverJoined) : "left the server" }),
          u.denied ? h("dt", { text: "Denied because" }) : null, u.denied ? h("dd", { text: u.deniedReason || "(no reason given)" }) : null,
          h("dt", { text: "Linked characters" }), h("dd", { text: acct.characters.length ? acct.characters.map((c) => `${c.name} (${c.status})`).join(", ") : "none" }),
          // CL2-121 (Evergreen 12 Nov 2026): when it was sent, last changed and last decided. A decision sets reviewed_at
          // only (privacy-rejection-decision.ts), so a later updated_at means the applicant changed it after the review.
          a ? [h("dt", { text: "Submitted" }), h("dd", { text: Number.isFinite(a.createdAt) ? fmtDateTime(a.createdAt) : "Unknown" }),
            h("dt", { text: "Last changed" }), h("dd", null, Number.isFinite(a.updatedAt) ? fmtDateTime(a.updatedAt) : "Unknown",
              Number.isFinite(a.reviewedAt) && Number.isFinite(a.updatedAt) && a.updatedAt > a.reviewedAt ? [" ", h("span", { class: "badge warn", text: "changed since the last review" })] : null),
            h("dt", { text: "Reviewed" }), h("dd", { text: Number.isFinite(a.reviewedAt) ? fmtDateTime(a.reviewedAt) : "Not reviewed yet" })] : null,
          acct.member && acct.member.banned ? h("dt", { text: "Bot" }) : null, acct.member && acct.member.banned ? h("dd", { text: `banned from verifying${acct.member.banReason ? ": " + acct.member.banReason : ""}` }) : null),
        h("div", { class: "rule" }),
        a ? applicationSummary(a, {compare:id !== S.user?.id}) : h("p", { class: "muted", text: "Signed in, no application." }),
        h("div", { class: "rule" }),
        h("label", { class: "field" }, h("span", { class: "lab", text: "Admin note (private)" }), note),
        h("div", { class: "btn-row" },
          a ? h("button", { class: "btn", type: "button", text: "Under review", onclick: () => setStatus("reviewing") }) : null,
          a ? h("button", { class: "btn", type: "button", text: "Accept", onclick: () => setStatus("accepted") }) : null,
          a ? h("button", { class: "btn", type: "button", text: "Not accepted", onclick: () => setStatus("declined") }) : null,
          a && a.status !== "submitted" ? h("button", { class: "btn", type: "button", text: "Back to submitted", onclick: () => setStatus("submitted") }) : null,
          a ? h("button", { class: "btn", type: "button", text: "Save note", onclick: () => setStatus(a.status) }) : null),
        h("div", { class: "rule" }),
        h("div", { class: "btn-row" }, denyBtn, deleteBtn), decisionWindow, decisionNotice, reload),
      frame("Previous leadership ballots", h("span", { class: "aside", text: `They voted on ${plural(d.boardVotesCast || 0, "applicant")}` }),
        boardRows.length
          ? h("div", null, h("p", { class: "table-scroll-hint small muted", text: "Scroll sideways to see every voting column." }), h("div", { class: "table-wrap" }, h("table", { class: "data admin-application-board" },
              h("thead", null, h("tr", null, h("th", { text: "Role" }), h("th", { text: "Their choice" }), h("th", { class: "num", text: "For" }), h("th", { class: "num", text: "Against" }), h("th", { text: "" }))),
              h("tbody", null, boardRows.map((b) => {
                const tr = h("tr", { class: "clickable" },
                  h("td", null, h("a", { class: "admin-board-role", href: `#/admin/votes/${encodeURIComponent(b.role)}`, "aria-label": `Open ${b.label} voting details` }, posIcon(b.role, "s"), h("span", { class: "admin-board-role-label", text: b.label }), noVoteFor(b.role) ? h("span", { class: "badge muted", text: "no public vote" }) : null)),
                  h("td", { text: b.choice === 1 ? "First" : b.choice === 2 ? "Second" : b.choice === 3 ? "Third" : "no longer chosen" }),
                  h("td", { class: "num yes", text: String(b.yes) }), h("td", { class: "num no", text: String(b.no) }),
                  h("td", null, splitBar(b.yes, b.no)));
                tr.addEventListener("click", (event) => { if (event.target instanceof Element && event.target.closest("a")) return; location.hash = `#/admin/votes/${encodeURIComponent(b.role)}`; });
                return tr;
              })))))
          : h("p", { class: "muted small", text: a && choicesOf(a).some(noVoteFor) ? "Not on the board: the leadership roles chosen have no public vote." : "No previous leadership ballot. Current membership votes appear under Vote." }),
        a && !a.boardAt && (a.status === "submitted" || a.status === "reviewing") && choicesOf(a).some(votedKey)
          ? h("p", { class: "muted small", text: "Their application is not on the board: they have not agreed to it (it was saved before the board covered one of its roles)." }) : null,
        h("p", { class: "muted small", text: "Counts from voters who are not denied and still in the server." })),
      h("section", { class: "grid two" },
        frame("Their friends list", null, list(d.friends, (p) => personRow(p, { note: p.note ? h("small", { text: " — " + p.note }) : null }), "Nobody listed.")),
        frame("Listed as a friend by", null, list(d.listedBy, (p) => h("div", { class: "person" }, h("div", { class: "nm" }, h("a", { href: `#/admin/applications/${p.id}`, text: p.label }), p.note ? h("small", { text: " — " + p.note }) : null)), "Nobody."))),
      h("section", { class: "grid two" },
        frame("Written in for", null, list(d.nominated, (n) => h("div", { class: "person" }, h("div", { class: "nm" }, h("a", { href: `#/admin/votes/${encodeURIComponent(n.ballot)}`, text: n.label })), h("span", { class: "badge", text: plural(n.n, "write-in") })), "No write-ins (counting accounts that are not denied).")),
        frame("Their own write-ins", null, list(d.votesCast, (v) => h("div", { class: "person" }, h("div", { class: "nm" }, h("b", { text: v.label }), h("small", { text: `${roleName(v.ballot)}${v.slot > 1 ? `, choice ${v.slot}` : ""}${v.reason ? " — " + v.reason : ""}` }))), "None."))),
      frame("Reserved names", null, list(acct.site.reserved, (r) => h("div", { class: "person" }, h("div", { class: "nm" }, h("b", { text: r.name })), h("span", { class: "badge", text: r.status })), "None entered.")),
    ]);
    controls.push(...Array.from(body.querySelectorAll("button")).filter(button => button !== reload));
    if (sync()) {
      const clock = setInterval(() => { if (!sync()) clearInterval(clock); }, 1000);
      timers.push(clock);
    }
  }

  // ---------- votes: the board and write-ins, per role ----------
  function voteFilters(onChange) {
    const f = A.votes;
    const num = (key, label) => {
      const i = h("input", { type: "number", min: "0", max: "3650", step: "1", value: String(f[key] || 0) });
      i.addEventListener("change", () => { f[key] = Math.max(0, parseInt(i.value, 10) || 0); onChange(); });
      return h("label", { class: "field narrow" }, h("span", { class: "lab small", text: label }), i);
    };
    const chk = (key, label) => {
      const i = h("input", { type: "checkbox", checked: f[key] });
      i.addEventListener("change", () => { f[key] = i.checked; onChange(); });
      return h("label", { class: "check" }, i, h("span", { class: "small", text: label }));
    };
    return h("div", null,
      h("div", { class: "filters" }, num("minAccountDays", "Account at least (days)"), num("minServerDays", "In the server at least (days)")),
      h("div", { class: "btn-row" }, chk("includeDenied", "Count denied accounts"), chk("includeLeft", "Count people who left the server"), chk("onlyApplicants", "Only voters who applied")));
  }
  const adminListReads = new WeakMap();
  function adminListRead(body, retry) {
    const read = {}, owner = S.user, route = currentRoute();
    adminListReads.set(body, read);
    const live = () => adminListReads.get(body) === read && app.contains(body) && S.signedIn && !S.denied && S.user === owner && owner?.isAdmin && currentRoute() === route;
    return { live, failed() { if (!live()) return; clear(body); add(body, noticeBox("bad", null, h("p", { role: "alert", text: "This admin view could not be loaded. Refresh it to check the current results." }), h("button", { class: "btn", type: "button", text: "Refresh this view", onclick: retry }))); } };
  }
  async function adminVotes(body) {
    const sent = { ...A.votes }, read = adminListRead(body, () => adminVotes(body));
    try {
    const [board, writeIn] = await Promise.all([api("GET", "/api/admin/board?" + qs(sent), undefined, { live: read.live }), api("GET", "/api/admin/votes?" + qs(sent), undefined, { live: read.live })]);
    if (!read.live()) return;
    const wi = Object.fromEntries(writeIn.ballots.map((b) => [b.key, b]));
    const card = (b) => {
      const w = wi[b.key] || { top: [], voters: 0 };
      const quiet = noVoteFor(b.key);
      return h("a", { class: "card", href: `#/admin/votes/${encodeURIComponent(b.key)}` },
        h("div", { class: "card-head" }, posIcon(b.key), h("h3", { text: b.label })),
        // A role without a public vote has no board: how many are "on" it would only count those who agreed for other roles.
        quiet ? null : h("p", { class: "muted small", text: `${plural(b.applicants, "applicant")} on the board · ${plural(b.voters, "voter")}` }),
        appointedTo(b.key) ? h("p", { class: "small appointed-line" }, tick(), appointmentLabelNode(b.key)) : null,
        quiet ? h("p", { class: "small novote-line" }, crown(), "No public vote: its applicants are on the Applications tab") : null,
        b.top.length ? h("div", { class: "tally-top" }, b.top.map((t) => h("div", null, h("span", { text: t.label }), h("span", { class: "nowrap" }, h("span", { class: "yes", text: `+${t.yes}` }), " ", h("span", { class: "no", text: `−${t.no}` }))))) : null, // CL2-120: one page-level empty state below, not one per card
        w.top.length ? h("p", { class: "faint small mt-s", text: `Written in most: ${w.top.map((t) => `${t.label} (${t.votes})`).join(", ")}` }) : null);
    };
    clear(body);
    add(body, frame("Votes", null,
      h("p", { class: "muted small", text: "The voting board (for and against each applicant, per role) and the write-in nominations. Counts use the filters below: new accounts and people who joined the server recently can be set aside, which is how a wave of throwaway accounts shows up." }),
      voteFilters(() => adminVotes(body)),
      h("div", { class: "rule" }),
      board.roles.some((b) => b.top.length) ? null : h("p", { class: "muted", role: "status", text: "No board votes have been cast yet with these filters. Each role below shows its applicants and write-ins." }),
      h("div", { class: "grid three" }, board.roles.filter((b) => !b.key.startsWith("class_lead:")).map(card)),
      h("div", { class: "group-label", text: "Class leads" }),
      h("div", { class: "grid three" }, board.roles.filter((b) => b.key.startsWith("class_lead:")).sort(byDisplayLabel).map(card))));
    } catch { read.failed(); }
  }
  async function adminRole(body, role) {
    const sent = { ...A.votes }, read = adminListRead(body, () => adminRole(body, role));
    try {
    const [data, wi] = await Promise.all([api("GET", "/api/admin/board?" + qs(Object.assign({ role }, sent)), undefined, { live: read.live }), api("GET", "/api/admin/votes?" + qs(Object.assign({ ballot: role }, sent)), undefined, { live: read.live })]);
    if (!read.live()) return;
    // Without a public vote there is no board: only votes cast before it was taken off the vote are worth listing.
    const quiet = noVoteFor(role);
    const shown = quiet ? data.candidates.filter((c) => c.yes || c.no) : data.candidates;
    const boardRows = shown.map((c, i) => {
      const tr = h("tr", { class: "clickable" },
        h("td", { class: "num", text: String(i + 1) }),
        h("td", null, h("button", { class: "row-detail-open", type: "button", "aria-label": `Show votes for ${c.label}: ${data.role.label}`, onclick: () => showBoardVoters(data.role, c) }, discordAvatar(c, { class: "av", width: "32", height: "32" }), c.label), " ",
          c.denied ? h("span", { class: "badge red", text: "denied" }) : !c.onBoard ? h("span", { class: "badge muted", text: c.status ? `off the board: ${statusText(c.status).toLowerCase()}` : "off the board" }) : null),
        h("td", { text: c.choice === 1 ? "First" : c.choice === 2 ? "Second" : c.choice === 3 ? "Third" : "—" }),
        h("td", null, c.class ? clsLabel(c.class) : null),
        h("td", null, fitView(c.fit, { compact: true })),
        h("td", { class: "num yes", text: String(c.yes) }),
        h("td", { class: "num no", text: String(c.no) }),
        h("td", { class: "num", text: (c.yes - c.no > 0 ? "+" : "") + String(c.yes - c.no) }),
        h("td", null, splitBar(c.yes, c.no)));
      tr.addEventListener("click", (event) => { if (event.target instanceof Element && event.target.closest("a, button")) return; showBoardVoters(data.role, c); });
      return tr;
    });
    const max = wi.nominees && wi.nominees.length ? wi.nominees[0].votes : 1;
    const wiRows = (wi.nominees || []).map((n, i) => {
      const bar = h("div", { class: "bar" }, (() => { const x = h("i"); x.style.width = `${Math.round((n.votes / max) * 100)}%`; return x; })());
      const tr = h("tr", { class: "clickable" },
        h("td", { class: "num", text: String(i + 1) }),
        h("td", null,
          h("button", { class: "row-detail-open", type: "button", "aria-label": `Show write-ins for ${n.label}: ${wi.ballot.label}`, onclick: () => showVoters(wi.ballot, n) }, discordAvatar(n, { class: "av", width: "32", height: "32" }), n.label), " ",
          n.kind === "name" ? h("span", { class: "badge muted", text: "typed name" }) : n.signedUp ? h("span", { class: "badge", text: "signed up" }) : null, " ",
          // Not signed up here: the label is what voters' pages sent, so the id (and a lookup) is the check.
          n.kind === "discord" && !n.signedUp ? h("a", { class: "id", href: `#/admin/lookup/${n.key}`, title: "Look this account up", text: n.key, onclick: (e) => e.stopPropagation() }) : null, " ",
          n.appliedFor ? h("span", { class: "badge green", text: "applied: " + roleName(n.appliedFor) }) : null),
        h("td", { class: "num", text: String(n.votes) }),
        h("td", { class: "num", text: String(n.first) }),
        h("td", null, bar));
      tr.addEventListener("click", (event) => { if (event.target instanceof Element && event.target.closest("a, button")) return; showVoters(wi.ballot, n); });
      return tr;
    });
    clear(body);
    add(body, [
      h("p", null, h("a", { href: "#/admin/votes", text: "Back to all roles" })),
      frame(h("h2", null, posIcon(role, "s"), " ", data.role.label), h("span", { class: "aside", text: `${plural(data.voters, "voter")} on the board` }),
        appointedTo(role) ? noticeBox("ok", "icon-shield", h("p", null, h("strong", null, appointmentLabelNode(role, appointedTo(role), false, true), " "), "Members cannot choose this role, vote on it or write anyone in for it. The counts below are from before; they count again if you open the role in Settings.")) : null,
        noVoteFor(role) ? noticeBox("info", "icon-shield", h("p", null, h("strong", { text: "No public vote. " }), reservedKey201(role) ? "This reserved seat takes no new applications. Historical applicants remain on the " : "Members can apply for this role but cannot vote on it or write anyone in. Its applicants are on the ",
          h("a", { href: "#/admin/applications", text: "Applications tab", onclick: () => { Object.assign(A.apps, { position: role.startsWith("class_lead:") ? "class_lead" : role, backups: true, profession: "", status: "open", q: "", offset: 0 }); } }),
          ". Any counts below are from before; they count again if you untick the role in Settings.")) : null,
        voteFilters(() => adminRole(body, role)),
        h("div", { class: "rule" }),
        h("h3", { text: "The board" }),
        shown.length
          ? h("div", { class: "table-wrap" }, h("table", { class: "data" },
              h("thead", null, h("tr", null, h("th", { class: "num", text: "#" }), h("th", { text: "Applicant" }), h("th", { text: "Choice" }), h("th", { text: "Class" }), h("th", { text: "Raid evenings" }), h("th", { class: "num", text: "For" }), h("th", { class: "num", text: "Against" }), h("th", { class: "num", text: "Balance" }), h("th", { text: "" }))),
              h("tbody", null, boardRows)))
          : h("p", { class: "muted", text: quiet ? "No board votes from before it was taken off the vote." : "Nobody on the board for this role, and no votes with these filters." }),
        h("p", { class: "muted small", text: "Select an applicant to see who voted how. Applicants who left the board (withdrawn, decided, denied) stay listed with the votes they had." }),
        h("div", { class: "rule" }),
        h("h3", { text: "Write-in nominations" }),
        wiRows.length
          ? h("div", { class: "table-wrap" }, h("table", { class: "data" },
              h("thead", null, h("tr", null, h("th", { class: "num", text: "#" }), h("th", { text: "Written in" }), h("th", { class: "num", text: "Write-ins" }), h("th", { class: "num", text: "First choice" }), h("th", { text: "" }))),
              h("tbody", null, wiRows)))
          : h("p", { class: "muted", text: "No write-ins with these filters." }),
        h("p", { class: "muted small", text: "Select someone to see who wrote them in. A person typed by hand and the same person picked from Discord are counted separately." })),
    ]);
    } catch { read.failed(); }
  }
  async function showBoardVoters(role, c) {
    const data = await api("GET", "/api/admin/board/voters?" + qs(Object.assign({ role: role.key, candidate: c.id }, A.votes)));
    dialog(h("div", null,
      h("h2", { text: `${c.label}: ${role.label}` }),
      h("p", { class: "small" }, h("span", { class: "yes", text: `${c.yes} for` }), " · ", h("span", { class: "no", text: `${c.no} against` })),
      h("div", { class: "table-wrap" }, h("table", { class: "data" },
        h("thead", null, h("tr", null, ["Voter", "Vote", "Account age", "In the server", "When"].map((t) => h("th", { text: t })))),
        h("tbody", null, data.voters.map((v) => h("tr", null,
          h("td", null, h("a", { href: `#/admin/applications/${v.id}`, onclick: () => { const d = document.querySelector("dialog"); if (d) d.close(); } }, userCell(v))),
          h("td", { class: v.vote > 0 ? "yes" : "no", text: v.vote > 0 ? "For" : "Against" }),
          h("td", { class: "nowrap", text: v.accountCreated ? plural(days(v.accountCreated), "day") : "Unknown" }),
          h("td", { class: "nowrap", text: v.serverJoined ? plural(days(v.serverJoined), "day") : "Unknown" }),
          h("td", { class: "nowrap", text: ago(v.votedAt) }))))))), { wide: true });
  }
  async function showVoters(ballot, n) {
    const data = await api("GET", "/api/admin/votes/voters?" + qs(Object.assign({ ballot: ballot.key, kind: n.kind, key: n.key }, A.votes)));
    dialog(h("div", null,
      h("h2", { text: `${n.label}: ${ballot.label}` }),
      h("div", { class: "table-wrap" }, h("table", { class: "data" },
        h("thead", null, h("tr", null, ["Voter", "Choice", "Account age", "In the server", "Why"].map((t) => h("th", { text: t })))),
        h("tbody", null, data.voters.map((v) => h("tr", null,
          h("td", null, h("a", { href: `#/admin/applications/${v.id}`, onclick: () => { const d = document.querySelector("dialog"); if (d) d.close(); } }, userCell(v))),
          h("td", { class: "num", text: String(v.slot) }),
          h("td", { class: "nowrap", text: v.accountCreated ? plural(days(v.accountCreated), "day") : "Unknown" }),
          h("td", { class: "nowrap", text: v.serverJoined ? plural(days(v.serverJoined), "day") : "Unknown" }),
          h("td", { class: "small wrap", text: v.reason || "" }))))))), { wide: true });
  }

  // ---------- reserved names ----------
  async function adminNames(body) {
    const f = A.names;
    const sent = { ...f }, read = adminListRead(body, () => adminNames(body));
    try {
    const data = await api("GET", "/api/admin/reserved?" + qs(sent), undefined, { live: read.live });
    if (!read.live()) return;
    const s = S.settings || {};
    const selected = new Set();
    // Evergreen Stage 2, 4 Nov 2026: true on either side of the launch. During launch verification officers invite in
    // game and the Worker holds the queue (site-queue.ts), so the Queue buttons are paused and the copy says so.
    const inGame = s.reservedQueueOnSite === false;
    const status = h("select", null, [["active", "All but released"], ["claimed", "Entered, not approved"], ["approved", "Approved, not yet queued"], ["queued", "In the invite queue"], ["in_guild", "Already in the guild"], ["released", "Released"], ["all", "Everything"]].map(([k, t]) => h("option", { value: k, text: t, selected: f.status === k })));
    const search = h("input", { type: "search", value: f.q, placeholder: "Name or Discord name" });
    const contested = h("input", { type: "checkbox", checked: f.contested });
    const accepted = h("input", { type: "checkbox", checked: f.applicants === "accepted" });
    const apply = () => { f.status = status.value; f.q = search.value.trim(); f.contested = contested.checked; f.applicants = accepted.checked ? "accepted" : ""; f.offset = 0; adminNames(body); };
    status.addEventListener("change", apply);
    contested.addEventListener("change", apply);
    accepted.addEventListener("change", apply);
    search.addEventListener("keydown", (e) => { if (e.key === "Enter") apply(); });
    // The server reads an empty id list as every approved name (site-admin.ts), so a "selected" action is never sent
    // empty: each redraw clears the ticks. Only "Queue every approved name now" sends [] on purpose, after its own question.
    const act = async (action, ids, confirmText, chosen = false) => {
      if (chosen && !ids.length) { toast("Tick at least one name in the list first. Nothing was changed.", "bad"); return; }
      if (confirmText && !(await confirmBox(confirmText[0], confirmText[1], confirmText[2]))) return;
      try {
        const out = await api("POST", `/api/admin/reserved/${action}`, { ids });
        if (action === "queue") {
          const summary = `Queued ${out.queued}, moved to the front ${out.bumped}, already in the guild ${out.inGuild}${out.contested ? `, contested (skipped) ${out.contested}` : ""}${out.blocked ? `, banned owner (skipped) ${out.blocked}` : ""}.`;
          if (out.held === true) {
            const completed = out.queued || out.bumped || out.inGuild;
            const paused = "The website queue is paused. Officers invite in game.";
            toast(completed ? `${summary} ${paused}` : `${paused} Nothing was queued.`, "bad");
          } else toast(summary + (out.more ? " More names are waiting. Press Queue again." : ""), "good");
        } else toast(`${out.changed} changed.`, "good");
        adminNames(body);
      } catch (err) { toast(err.message, "bad"); }
    };
    const beforeLaunch = nowSec() < (s.launchAt || 0);
    const queueWarn = beforeLaunch ? ["Queue before the guild invite threshold?", "This is earlier than the guild's configured invite scheduling threshold. Check actual service availability, approved character names and current capacity: unavailable characters or clients can consume failed invite attempts. Automatic queueing follows the configured threshold only when its separate switch is on.", "Queue anyway"] : null;
    const bulk = h("div", { class: "btn-row" },
      h("button", { class: "btn small", type: "button", text: "Approve selected", onclick: () => act("approve", [...selected], null, true) }),
      h("button", { class: "btn small", type: "button", text: "Unapprove selected", onclick: () => act("unapprove", [...selected], null, true) }),
      h("button", { class: "btn small danger", type: "button", text: "Release selected", onclick: () => act("release", [...selected], ["Release these names?", "They come off the list; queued ones the site added leave the invite queue.", "Release"], true) }),
      h("button", { class: "btn small", type: "button", text: "Queue selected now", disabled: inGame, onclick: () => act("queue", [...selected], queueWarn, true) }),
      h("button", { class: "btn small", type: "button", text: "Queue every approved name now", disabled: inGame, onclick: () => act("queue", [], queueWarn || ["Queue every approved name?", "They go to the top of the invite queue.", "Queue them"]) }));
    const all = h("input", { type: "checkbox", "aria-label": "Select all on this page" });
    const boxes = [];
    all.addEventListener("change", () => { for (const b of boxes) { b.checked = all.checked; b.dispatchEvent(new Event("change")); } });
    const QS = { queued: "waiting", written: "in the officer's list", invited: "invited", joined: "joined", cancelled: "cancelled", expired: "gave up", declined: "declined" };
    const rows = data.items.map((r) => {
      const cb = h("input", { type: "checkbox", "aria-label": `Select ${r.name}` });
      cb.addEventListener("change", () => { if (cb.checked) selected.add(r.id); else selected.delete(r.id); });
      boxes.push(cb);
      return h("tr", null,
        h("td", null, cb),
        h("td", null, h("b", { text: r.name }), r.contested ? h("span", { class: "badge warn", text: ` also entered by ${plural(r.contested, "other account")}` }) : null),
        h("td", null, h("a", { href: `#/admin/applications/${r.owner.id}` }, userCell(r.owner))),
        h("td", { text: r.application ? `${roleName(r.application.position)} · ${statusText(r.application.status)}` : "—" }),
        h("td", null, h("span", { class: "badge " + ({ approved: "green", queued: "blue", in_guild: "blue", released: "muted" }[r.status] || ""), text: r.status.replace("_", " ") })),
        h("td", { class: "small", text: r.queueStatus ? QS[r.queueStatus] || r.queueStatus : "" }),
        h("td", { class: "nowrap small", text: fmtShort(r.createdAt) }));
    });
    clear(body);
    add(body, frame("Reserved names", null,
      h("p", { class: "muted small" }, inGame ? "Officers invite in game. The website queue is paused. Approve names to record who was promised a seat. The player still whispers their code to link Discord." : `Approved names go to the top of the invite queue ${s.autoQueue ? "automatically from the guild invite date" : "when you press Queue (automatic queueing is off in Settings)"}: ${s.launchAt ? fmtDateTime(s.launchAt) : "—"}. An officer still sends each invite, and the player still whispers their code to link Discord. A name entered by more than one account is not queued while more than one of those claims is approved. A queued name whose invite ended without them joining can be approved again and queued again.`),
      h("div", { class: "filters" },
        h("label", { class: "field" }, h("span", { class: "lab small", text: "Status" }), status),
        h("label", { class: "field" }, h("span", { class: "lab small", text: "Search (Enter)" }), search)),
      h("div", { class: "btn-row" }, h("label", { class: "check" }, contested, h("span", { class: "small", text: "Only names entered by more than one account" })), h("label", { class: "check" }, accepted, h("span", { class: "small", text: "Only people whose application was accepted" }))),
      h("div", { class: "rule" }),
      bulk,
      h("div", { class: "table-wrap mt-s" }, h("table", { class: "data" },
        h("thead", null, h("tr", null, h("th", null, all), ["Name", "Entered by", "Application", "Status", "Queue", "Entered"].map((t) => h("th", { text: t })))),
        h("tbody", null, rows))),
      h("div", { class: "pager" },
        h("span", { class: "muted small", text: data.total ? `${data.offset + 1}–${data.offset + data.items.length} of ${data.total}` : "Nothing matches." }),
        h("div", { class: "btn-row" },
          h("button", { class: "btn small", type: "button", text: "Previous", disabled: data.offset === 0, onclick: () => { f.offset = Math.max(0, f.offset - data.pageSize); adminNames(body); } }),
          h("button", { class: "btn small", type: "button", text: "Next", disabled: data.offset + data.items.length >= data.total, onclick: () => { f.offset += data.pageSize; adminNames(body); } })))));
    } catch { read.failed(); }
  }

  // ---------- friends ----------
  async function adminFriends(body, q = "") {
    const data = await api("GET", "/api/admin/friends?" + qs({ q }));
    const search = h("input", { type: "search", value: q, placeholder: "Friend's name" });
    search.addEventListener("keydown", (e) => { if (e.key === "Enter") adminFriends(body, search.value.trim()); });
    clear(body);
    add(body, frame("Friends lists", null,
      h("p", { class: "muted small", text: "Who people asked to play alongside, most requested first. “Signed up” means that friend has signed in here too." }),
      h("div", { class: "filters" }, h("label", { class: "field" }, h("span", { class: "lab small", text: "Search (Enter)" }), search)),
      h("div", { class: "table-wrap" }, h("table", { class: "data" },
        h("thead", null, h("tr", null, h("th", { text: "Friend" }), h("th", { class: "num", text: "Listed by" }), h("th", { text: "Listed by whom" }))),
        h("tbody", null, data.friends.map((f) => h("tr", null,
          h("td", null, f.kind === "discord" && f.signedUp ? h("a", { href: `#/admin/applications/${f.key}`, text: f.label }) : h("span", { text: f.label }), " ", f.kind === "name" ? h("span", { class: "badge muted", text: "typed name" }) : f.signedUp ? h("span", { class: "badge", text: "signed up" }) : null),
          h("td", { class: "num", text: String(f.n) }),
          h("td", { class: "small wrap", text: f.owners }))))))));
  }

  // ---------- lookup ----------
  async function adminLookup(body, q = "") {
    const search = h("input", { type: "search", value: q, placeholder: "Discord name, character name (First Last) or Discord id" });
    const go = h("button", { class: "btn", type: "button", text: "Look up" });
    const out = h("div");
    const run = async () => {
      const text = search.value.trim();
      if ([...text].length < 2) return;
      clear(out).appendChild(h("p", { class: "muted", text: "Looking…" }));
      let data;
      try { data = await api("GET", "/api/admin/lookup?" + qs({ q: text })); } catch (err) { clear(out).appendChild(noticeBox("warn", null, h("p", { text: err.message }))); return; }
      clear(out);
      if (data.account) { out.appendChild(accountPanel(data.account)); return; }
      const resultLink = (id, label, row) => h("a", { class: "lookup-result", href: `#/admin/lookup/${encodeURIComponent(id)}`, "aria-label": `Look up ${label}` }, row);
      const section = (title, items, fn) => frame(title, null, items.length ? h("div", { class: "stack" }, items.map(fn)) : h("p", { class: "muted small", text: "Nothing." }));
      add(out, [
        data.limited ? noticeBox("warn", null, h("p", { text: "Discord rate-limited the search; try again in a few seconds." })) : null,
        h("div", { class: "grid three" },
          section("In Asmongold's Discord", data.discord, (m) => resultLink(m.id, m.label, personRow({ kind: "discord", key: m.id, label: m.label, avatarUrl: m.avatarUrl }))),
          section("Characters", data.characters, (c) => resultLink(c.id, c.name, h("div", { class: "person" }, h("div", { class: "nm" }, h("b", { text: c.name }), h("small", { text: c.status.startsWith("reserved:") ? `reserved name (${c.status.slice(9)})` : `linked (${c.status})` }))))),
          section("Signed up here", data.site, (u) => resultLink(u.id, u.shown || u.label, personRow({ kind: "discord", key: u.id, label: u.shown || u.label /* .114: every differing name */, avatarUrl: u.avatarUrl })))),
      ]);
    };
    go.addEventListener("click", run);
    search.addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });
    clear(body);
    add(body, frame("Lookup", null,
      h("p", { class: "muted small", text: "Anyone in Asmongold's Discord, or a character: which characters an account has linked in game, and what it did on this site. Officers get the same answer in Discord with /olympus-lookup or by right-clicking a member → Apps → Olympus linked characters." }),
      h("div", { class: "filters" }, h("label", { class: "field" }, h("span", { class: "sr", text: "Search" }), search), go),
      out));
    if (q) run();
  }
  const CHAR_STATUS = { member: "member link record", verified: "verification record", queued: "invite-queue record", left: "departure record", left_pending: "missing-roster record", denied: "denial record", unbound: "unbound link record" };
  function accountPanel(a) {
    const n = a.names;
    const s = a.site;
    const label = n.username ? `@${n.username}${n.displayName && n.displayName !== n.username ? ` (${n.displayName})` : ""}` : a.id;
    const appText = s.application ? `applied for ${roleName(s.application.position === "class_lead" && s.application.classLead ? `class_lead:${s.application.classLead}` : s.application.position)}${(s.application.backups || []).length ? `, then ${s.application.backups.map(roleName).join(", ")}` : ""} (${statusText(s.application.status)})` : "no application";
    const named = [s.writtenIn ? `written in ${plural(s.writtenIn, "time")}` : "", s.listedBy ? `on ${plural(s.listedBy, "friends list")}` : "", s.referencedBy ? `a reference in ${plural(s.referencedBy, "application")}` : ""].filter(Boolean);
    // A missing current profile does not prove historical sign-ins; other members may still name the account.
    const forget = !s.signedUp && named.length
      ? h("div", { class: "btn-row mt" }, h("button", { class: "btn small danger", type: "button", text: "Remove these mentions", onclick: async (e) => {
          const panel = e.currentTarget.closest(".frame");
          if (!(await confirmBox("Remove every mention of this account?", "For a request to be forgotten from someone with no current site profile: other members' write-ins, friends-list entries and references that name this account are deleted, with any reason or note written about them. This cannot be undone.", "Remove them", { danger: true }))) return;
          try {
            await api("POST", `/api/admin/users/${a.id}/mentions`);
            toast("Mentions removed.", "good");
          } catch (err) { toast(err.message, "bad"); }
          // Drawn again either way: a 409 may mean a current profile appeared while the action was pending.
          try { panel.replaceWith(accountPanel(await api("GET", `/api/admin/account/${a.id}`))); } catch { /* the toast said enough */ }
        } }))
      : null;
    return frame(label, s.signedUp ? h("a", { class: "btn small", href: `#/admin/applications/${a.id}`, text: "Open on this site" }) : h("span", { class: "badge muted", text: "no current site profile" }),
      h("dl", { class: "kv" },
        h("dt", { text: "Discord id" }), h("dd", { text: a.id }),
        h("dt", { text: "Account created" }), h("dd", { text: fmtDay(a.accountCreated) }),
        n.nick ? h("dt", { text: "Nickname in Asmongold's server" }) : null, n.nick ? h("dd", { text: n.nick }) : null,
        h("dt", { text: "Linked character records" }), h("dd", null,
          a.characters.length ? h("div", { class: "stack" }, a.characters.map((c) => h("div", null, h("b", { text: c.name }), ` — ${CHAR_STATUS[c.status] || `stored status: ${c.status}`}${c.memberSince ? `; membership date on record: ${fmtShort(c.memberSince)}` : ""}`))) : "none",
          h("p", { class: "muted small", text: "Retained link history. This lookup does not confirm current guild membership or Discord access." })),
        a.queue.length ? h("dt", { text: "Invite queue" }) : null, a.queue.length ? h("dd", { text: a.queue.map((q) => `${q.name} (${q.status}${q.priority ? ", reserved name" : ""})`).join(", ") }) : null,
        a.openCodes.length ? h("dt", { text: "Open codes" }) : null, a.openCodes.length ? h("dd", { text: a.openCodes.map((p) => p.name || "(any character)").join(", ") }) : null,
        a.member && a.member.battletag ? h("dt", { text: "Battle.net" }) : null, a.member && a.member.battletag ? h("dd", { text: a.member.battletag }) : null,
        a.member && a.member.banned ? h("dt", { text: "Bot" }) : null, a.member && a.member.banned ? h("dd", { text: "banned from verifying" + (a.member.banReason ? `: ${a.member.banReason}` : "") }) : null,
        h("dt", { text: "On this site" }), h("dd", { text: s.signedUp ? [appText, s.reserved.length ? `reserved: ${s.reserved.map((r) => r.name).join(", ")}` : "", `${plural(s.friends, "friend")} listed`, s.listedBy ? `listed by ${s.listedBy}` : "", s.writtenIn ? `written in ${plural(s.writtenIn, "time")}` : "", `${plural(s.votesCast, "write-in")} made`, s.denied ? "DENIED" : "", s.inServer ? "" : "left the server"].filter(Boolean).join(" · ") : ["no current site profile", named.length ? `named by others: ${named.join(", ")}` : "", "Historical sign-ins are not established by this lookup."].filter(Boolean).join(" · ") })),
      forget);
  }

  // ---------------------------------------------------------------- community (.93, .96, .98, .100, .101, .102, .103, .104, .105, .106, .107, .108, .109, .110, .111, .112): the shell, saved account/contact redirects, the directory
  // Every community call is the real keeper API (community-routes.ts); capabilities and flags come from the boot's
  // `community` (community-context.ts contextDto) and are re-read after a refusal. Nothing here changes a role or a
  // membership: the pages show what the Worker admits and say so when it does not.
  const PROFESSION_LABELS = { alchemy: "Alchemy", blacksmithing: "Blacksmithing", enchanting: "Enchanting", engineering: "Engineering", herbalism: "Herbalism", leatherworking: "Leatherworking", mining: "Mining", skinning: "Skinning", tailoring: "Tailoring", cooking: "Cooking", fishing: "Fishing", first_aid: "First Aid" };
  const COMMUNITY_PROFESSIONS = Object.entries(PROFESSION_LABELS).map(([key, label]) => ({ key, label }));
  const RAID_ROLE_LABELS = { tank: "Tank", healer: "Healer", damage: "Damage" };
  const raidPreferences417 = {tank:"Tank",healer:"Healer",melee:"Melee DPS",ranged:"Ranged DPS"};
  const raidRole417 = preference => preference==="melee"||preference==="ranged"?"damage":preference;
  const profLabel = (k) => PROFESSION_LABELS[k] || k;
  const profIcon = (k) => h("img", { class: "ico s", src: art("prof-" + k), alt: "", width: "20", height: "20" });
  const rrIcon = (k) => h("img", { class: "role-ico", src: art("role-" + (k === "damage" ? "dps" : k)), alt: "", width: "20", height: "20" });
  const COMMUNITY_ERRORS = {
    feature_disabled: "This part of the site is not switched on.",
    guild_unconfirmed: "This is for members whose character the officers' roster export has confirmed. Verify a character first; the roster then confirms it.",
    community_unconfirmed: "Sign in with the linked Discord account that has the Guild Member role, or confirm a character through the current roster. Site administrators can also view the Community.",
    denied: "Your registration with Olympus has been permanently denied.",
    not_member: "You are no longer in Asmongold's Discord server. Rejoin it, then sign in again.",
    signed_out: "You are signed out. Sign in with Discord again.",
    conflict: "Someone else saved this first, or the page is out of date. Reload and try again.",
    cursor_stale: "The list changed while you were reading it; it starts again from the top.",
    directory_too_large: "The directory is too large to show safely right now. Tell an officer.",
    directory_full: "There is no room in Member profiles. Your details were saved and your profile stays hidden.",
    name_conflict: "One of these names belongs to another account's verified character, or clashes with one. Nothing was saved; check the names.",
    slow_down: "Too many requests in one minute. Wait a moment, then try again.",
    invalid_q: "Type at least two characters of a recipe name.",
    invalid_q_long: "A recipe name is at most 60 characters. Shorten the search.", // CL2-145
    invalid_query: "Type a recipe name or choose a profession.",
    invalid_request: "Something in the form is not valid.",
    intake_unavailable: "The privacy inbox is not accepting new cases right now.",
    intake_busy: "The form is busy: too many new cases in the last hour. Try again later.",
    case_not_found: "No case with that number and code. Check both; a case past its deadline is gone too.",
    case_closed: "This case is closed; nothing more can be added to it.",
    message_conflict: "That message was already sent with different text. Reload and try again.",
    message_limit: "This case has reached its message limit.",
    case_conflict: "A different case already holds this number. If you just sent this request and the answer was lost, check it with your number and code under Open an existing case; otherwise reload the page for a fresh number.",
    rate_limited: "Too many requests from your network in one minute. Wait, then try again.",
    body_too_large: "That is too long for one message.",
    invalid_text: "That text has characters the form does not accept.",
    // .109: the profile editor's refusals, in words
    invalid_main: "The main character's name is not a valid \"First Last\", or it is also listed as one of your alts.",
    invalid_alts: "An alt is listed twice, is not a valid \"First Last\", or is also your main.",
    invalid_professions: "A profession is listed twice, more than two primary professions are listed, or a skill is outside 0 to 300.", // CL2-138
    invalid_crafts: "An offer is listed twice, or its recipe name is too short, too long or has characters the form does not accept.",
    invalid_listed: "The listing choice could not be read; reload the page.",
    // .96: the calendar, the trial and the dues
    event_not_found: "There is no such event, or it was removed.",
    event_cancelled: "This event was cancelled; answers are closed.",
    event_started: "This event has started; answers are closed.",
    stale_revision: "Your answer is out of date: the event or your answer changed since this page loaded. The page now shows the current state; answer again if you still want to.",
    signup_deadline_passed: "Signups have closed. You can still withdraw before the raid starts.",
    event_full: "Every place is taken. You can still answer tentative or no.",
    calendar_full: "The calendar has no room for another member right now. Tell an organizer.",
    events_too_large: "This event has more answers than the page can show safely right now. Tell an organizer.",
    invalid_character: "Give the character as \"First Last\", or leave it empty.",
    invalid_raid_role: "Choose tank, healer or damage, or leave it empty.",
    invalid_status: "Choose yes, tentative or no.",
    contributions_disabled: "The contribution ledger is not switched on.",
    contribution_overflow: "An amount in this ledger is outside the range the site represents exactly; an officer must repair it before it can be shown.",
    past_retention: "That week is past its retention period; nothing can be recorded on it any more.",
    not_organizer: "Only guild organizers can do that.",
    unreadable_answer: "The answer could not be read, so the outcome is unknown.",
  };
  const codeOf = (e) => (e && e.data && e.data.error) || (e && e.code) || "";
  const uncertain = (ex) => !!ex && (ex.status === 0 || codeOf(ex) === "unreadable_answer" || ex.status >= 500);
  // CL2-017 (Evergreen 12 Nov 2026): an answer without a message or a known code used to read "Request failed (500)." and
  // hid the page's own fallback. explain() serves writes too, where a bare 5xx leaves the outcome unknown and the caller's
  // fallback says how to check it, so explain() now returns that fallback alone and never invites a retry. Only the read
  // helpers below (readFailureBox/readFailureLine, GET reads with a Try again button) add what the status means.
  const bareApiFailure = (e) => e instanceof ApiError && !(e.data && e.data.message) && e.message === `Request failed (${e.status}).`;
  /** Words for a bare failure with no fallback from the caller: neutral, since the call may have been a write. */
  const neutralStatusWords = (e) => e.status === 429 ? COMMUNITY_ERRORS.slow_down
    : e.status >= 500 ? "The site had a problem answering, so the outcome is not known. Check the current state before acting again."
    : e.status === 404 ? "The site could not find it; it may have been removed."
    : e.status === 403 ? "Your account cannot do this right now. Reload the page to check your current access."
    : e.status === 401 ? "You are signed out. Sign in again to continue."
    : "The site did not accept the request. Reload the page to see the current state.";
  /** Words for a failed read, after the read's own fallback. A read changes nothing, so a retry is safe. */
  const readStatusWords = (e) => e.status >= 500 ? "The site had a problem answering. Try again in a moment."
    : e.status === 403 ? "Your account cannot open this right now. Reload the page to check your current access."
    : neutralStatusWords(e);
  const explain = (e, fallback) => (e && e.data && e.data.message) || COMMUNITY_ERRORS[codeOf(e)]
    || (bareApiFailure(e) ? fallback || neutralStatusWords(e) : (e && e.message) || fallback || "Something went wrong.");
  /** CL2-017: explain() for a GET read: a bare failure gives the read's fallback plus what the status means. */
  const explainRead = (e, fallback) => bareApiFailure(e) && !COMMUNITY_ERRORS[codeOf(e)] ? [fallback, readStatusWords(e)].filter(Boolean).join(" ") : explain(e, fallback);
  /** CL2-017: a read that failed for a reason a second attempt can cure offers "Try again"; a refusal of access does not. */
  const retryableRead = (e) => !e || !(e.status === 401 || e.status === 403 || e.status === 404 || (e.status === 409 && codeOf(e) === "reload") || ["contributions_disabled", "feature_disabled", "not_member", "denied"].includes(codeOf(e)));
  function readRetryButton(e, retry) {
    if (typeof retry !== "function" || !retryableRead(e)) return null;
    const button = h("button", { class: "btn small read-retry", type: "button", text: "Try again" });
    button.addEventListener("click", () => { if (!button.isConnected || button.disabled) return; button.disabled = true; retry(); });
    return button;
  }
  const readFailureBox = (e, fallback, retry) => noticeBox(codeOf(e) === "contributions_disabled" ? "info" : "warn", codeOf(e) === "contributions_disabled" ? "icon-clock" : "icon-warning",
    h("p", { text: explainRead(e, fallback) }), readRetryButton(e, retry));
  /** A status line keeps its words and gains the button after them. */
  const readFailureLine = (status, e, fallback, retry) => { status.textContent = explainRead(e, fallback); const button = readRetryButton(e, retry); if (button) status.append(" ", button); };
  const PUBLIC_ROUTES = new Set(["request", "data"]); // only privacy identity redirects survive sign-out
  const IDENTITY_ROUTES = new Set(["data", "request"]); // pages a denied or departed identity may still use
  /** Fetch the community context again (after a refusal or a sign-in), so the shell reflects what the Worker admits now. */
  // `options.live` (F4b.1 follow-up, 15 Oct 2026): the ownership of the operation that asked for the refresh. The generic api() effects are gated by it,
  // and after the awaited context returns nothing is adopted and nothing is redrawn unless the operation still owns its view. Callers without it behave as before.
  async function refreshCommunity(options = {}) {
    const live = typeof options.live === "function" ? options.live : null, current = () => !live || live();
    try {
      const fresh = await api("GET", "/api/community/context", undefined, live ? { live } : {});
      if (!current()) return; // the operation's view is gone or its rows were replaced: the context it asked for is not its to adopt
      // .186: a context JSON-equal to the current one (ignoring `now`, the server's read time, which every reply changes and the page never reads)
      // keeps the existing object, so the three owners that check COM() === context (appointment-name hydration, the Army reader and the
      // census preview) stay current. Nothing is adopted or redrawn.
      if (S.community && JSON.stringify({ ...S.community, now: null }) === JSON.stringify({ ...fresh, now: null })) return;
      // A different subject, capabilities or features redraws once, so those owners are rebuilt for the new context instead of ending quietly.
      const changed = JSON.stringify([COM().subject, COM().capabilities, COM().features]) !== JSON.stringify([fresh.subject, fresh.capabilities, fresh.features]);
      S.community = fresh;
      if (changed) render(); // .100 (F5): the shell and the page follow what the Worker admits NOW, once; an unchanged context redraws nothing, so a refusal cannot loop
    } catch (ex) {
      if (!current()) return;
      // The delivery gate also refuses context once membership ends. A confirmed refusal may only remove UI access;
      // retaining the old boot here would leave member navigation and forms visible until a full reload.
      if (ex && ex.status === 403 && ["denied", "not_member"].includes(codeOf(ex))) {
        const previous = COM();
        const capabilities = { ...previous.capabilities, applicantWrite: false, armyRead: false, confirmedGuildData: false, communityRead: false, communityStaff: false, organizer: false };
        const changed = JSON.stringify(previous.capabilities) !== JSON.stringify(capabilities);
        S.community = { ...previous, capabilities };
        if (changed) render();
      }
    }
  }
  const b64url = (bytes) => { const a = new Uint8Array(bytes); crypto.getRandomValues(a); let s = ""; for (const b of a) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const errorLine = (text) => h("p", { class: "err small", role: "alert", text });

  // .116 (6 Oct 2026): account controls belong to the bottom policy surface; retain saved fragment compatibility.
  ROUTES.data = function data() { location.replace("/privacy/account"); };

  // Saved request links continue to the policy contact surface.
  ROUTES.request = async function request() { location.replace("/privacy/contact"); };

  // ---------- the community pages ----------
  const newsOn = () => !!(S.settings && S.settings.newsOn); // .115: SiteSettings.newsOn, off unless an administrator switched it on
  // CL2-271 (12 Nov 2026): a section is listed only when this account's capabilities can open it (the route's own checks),
  // not merely when the feature is switched on. My profile stays listed: its page explains how to qualify.
  const COMMUNITY_SECTIONS = [
    { key: "", label: "Overview", href: "#/community", visible: () => anyCommunity() || can("armyRead") },
    { key: "rosters", label: "Guild rosters", href: "#/guild-rosters", visible: () => can("applicantWrite"), icon: "icon-friends",
      description: "Find a character, browse ranks and compare guild rosters." },
    { key: "profile", label: "My profile", href: "#/community/profile", visible: () => feat("directory"), icon: "pos-member",
      description: "Choose whether to show your detailed profile in Member profiles and share any Workshop offers you add. The Discord member list has its own visibility control." },
    { key: "trial", label: "My trial", href: "#/community/trial", visible: () => feat("trials") && can("applicantWrite"), icon: "icon-shield",
      description: "Your trial period as the officers recorded it: the review date and the outcome." },
    { key: "dues", label: "My contributions", href: "#/community/dues", visible: () => feat("contributions") && can("applicantWrite"), icon: "pos-treasurer",
      description: "Your voluntary in-game contributions, receipts and mail reference." },
    { key: "directory", label: "Discord member list", href: "#/community/directory", visible: () => feat("directory") && communityReader(), icon: "pos-community",
      description: "Current holders of an Olympus membership or rank role in Discord. Shows names, portraits and permitted public roles, plus verified characters for eligible website accounts." },
    { key: "workshop", label: "Crafters & Artisans", href: "#/community/workshop", visible: () => feat("crafting") && communityReader(), icon: "pos-professions",
      description: "Search members' rare-recipe and profession offers, and list your own crafts through My profile." },
    { key: "raid-planner", label: "Raid planner", href: "#/community/raid-planner", visible: () => feat("events") && can("armyRead"), icon: "icon-clock",
      description: "Browse Olympus Forever raid dates and open places. Verified guild members can sign up." },
    { key: "titan-vanguard-poll", label: "Titan Vanguard poll", href: "#/community/titan-vanguard-poll", visible: () => feat("events") && can("armyRead"), icon: "pos-raider",
      description: "Choose Division II raids, your usual hours and separate Christmas and New Year’s availability." },
    { key: "raid-availability", label: "Weekly availability", href: "#/community/raid-availability", visible: () => feat("events") && can("armyRead"), icon: "pos-raider",
      description: "Tell raid organizers which hours work for you each week for 40, 20 and 10 players." },
    { key: "raid-teams", label: "Raid teams", href: "#/community/raid-teams", visible: () => feat("events") && can("confirmedGuildData"), icon: "pos-raider",
      description: "Find a standing raid team, recruit raiders and manage your team's roster and schedule." },
    { key: "calendar", label: "Calendar", href: "#/community/calendar", visible: () => feat("events") && communityReader(), icon: "icon-clock",
      description: () => `Guild events, your answers${feat("attendance") ? " and what the organizers recorded afterwards" : ""}. For guild members and site administrators.` },
    { key: "leadership", label: "Leadership", href: "#/community/leadership", visible: () => anyCommunity() && communityReader(), icon: "pos-guild_master",
      description: "The Guild Master and officers of each Olympus guild, I to X. For guild members and site administrators." },
    { key: "news", label: "News", href: "#/news", visible: () => newsOn() && can("applicantWrite"), icon: "icon-launch",
      description: "Read guild announcements and see what’s coming up in Olympus." },
    { key: "army", label: "Army", href: "#/community/army", visible: () => can("armyRead"), icon: "icon-friends",
      description: "Read guild snapshots shared for signed-in Olympus members by authorized reporters. These unverified figures count characters, not people." },
    { key: "census", label: "Census preview", href: "#/community/census", visible: () => feat("census") && can("confirmedGuildData"), icon: "icon-friends",
      description: "Paste an optional addon export to inspect unsigned guild observations. Private preview only; nothing is saved." },
  ];
  const visibleCommunitySections = () => COMMUNITY_SECTIONS.filter(section => !["trial","leadership","army","census"].includes(section.key) && section.visible());
  const communitySection = key => COMMUNITY_SECTIONS.find(section => section.key === key);
  // RC-272 (round 3, 12 Nov 2026): on a phone the current section can start off-screen in the scrolling row, so the row
  // is scrolled sideways until its link is fully visible. Only the row's own scrollLeft moves: the page never jumps.
  // Round 4 item 5 (13 Nov 2026): shared by the member and the admin Community rows.
  function scrollCurrentTabIntoRow(nav) {
    requestAnimationFrame(() => {
      const current = nav.isConnected && nav.scrollWidth > nav.clientWidth ? nav.querySelector('[aria-current="page"]') : null;
      if (!current) return;
      const row = nav.getBoundingClientRect(), link = current.getBoundingClientRect(), pad = 4;
      if (link.left < row.left + pad) nav.scrollLeft -= row.left + pad - link.left;
      else if (link.right > row.right - pad) nav.scrollLeft += link.right - (row.right - pad);
    });
  }
  // CL2-272 (12 Nov 2026): below 768 px the sections are one scrolling row (CSS), not a stack of wrapped rows.
  function communityTabs(sub) {
    const nav = h("nav", { class: "btn-row", "aria-label": "Community sections" }, visibleCommunitySections().map(({ key, href, label }) =>
      h("a", { class: "btn small", href, text: label, "aria-current": sub === key ? "page" : false })));
    scrollCurrentTabIntoRow(nav);
    return h("div", { class: "community-tabs" }, nav,
      // The scroll hint is for sighted phone users only; it is not tied to the nav, so it is never announced where it is hidden.
      h("p", { class: "community-scroll-hint", id: "community-scroll-hint", text: "Scroll sideways for more Community sections." }));
  }
  const sourceStrip = (source, freshness) => h("div", { class: "source-strip", "data-source-strip": true },
    h("span", { class: "badge", text: source }), h("span", { class: "small muted", text: freshness }));
  function standingNotice() {
    const c = COM().capabilities;
    if (!c.applicantWrite) return noticeBox("warn", "icon-warning", h("p", { text: `You no longer have access to the community pages: ${c.authenticatedIdentity ? "your account is not a member in good standing here (departed from the server, denied, or signed in elsewhere since this page loaded)" : "you are signed out"}. Reload the page to see your current state.` })); // .100 (F5)
    return noticeBox("info", "icon-shield", h("p", { text: COMMUNITY_ERRORS.community_unconfirmed }),
      h("p", { text: "Community viewing is available to site administrators and current guild members. Sign in with the linked Discord account that has the Guild Member role, or confirm a character through the current roster." }),
      h("details", { class: "membership-help" }, h("summary", { text: "How to confirm your character" }),
        h("ol", null,
          h("li", { text: "In Discord, open #⚡olympus-verify and choose Get my code, or use /verify. Follow the bot's current instructions." }),
          h("li", { text: "Send the displayed verification line from the character you want linked. The officer's checked addon verifies that character; the current roster export must then confirm its guild membership." }),
          h("li", { text: "Use My status or /verify-status in the bot to check progress. High Council can use /olympus check to inspect a blocker and refresh the verified rank. Keep the code private." })),
        h("a", { class: "btn small", href: "#/verify", text: "Verify my character" }),
        h("a", { href: "#/guide/member", text: "Read the member guide" })),
      h("p", { class: "muted small", text: "Until access is confirmed the community pages show nothing of other members, and nothing you enter here is listed." }));
  }
  const memberActionNotice = () => noticeBox("info", "icon-shield", h("p", { text: "You can view the Community. Updating a member profile, responding to an event or using the Census preview still requires a verified character on the current guild roster." }), h("a", { href: "#/guide/member", text: "Read the member guide" }));
  // Owner's .242 request: the same private First Last verification entry on the site.
  ROUTES.verify = async function verifyCharacter242(main) {
    if (!S.signedIn || S.denied || !can("applicantWrite")) { add(main, standingNotice()); return; }
    const owner = S.user, route = currentRoute();
    const name = h("input", {type:"text",maxlength:"40",placeholder:"First Last",autocomplete:"off",spellcheck:"false"});
    const result = h("div", {role:"status","aria-live":"polite"});
    const submit = h("button", {class:"btn",type:"submit",text:"Get my code / refresh my verified role"});
    const form = h("form", {class:"stack"}, fieldBox("verify-character242", "Character name", name,
      {required:true,hint:"Use your character's first and last name, for example Fern Melder."}), submit, result);
    const host = frame("Verify my character", null,
      h("p", {text:"An existing verified character can refresh its role from a fresh trusted roster immediately. A new character must first prove ownership with the displayed private code."}), form);
    add(main, host);
    const live = () => S.user === owner && S.signedIn && !S.denied && currentRoute() === route && app.contains(host);
    form.addEventListener("submit", async event => {
      event.preventDefault(); if (!live() || submit.disabled) return;
      clear(result);
      const character = name.value.trim().replace(/\s+/g," ");
      if (character.split(" ").length < 2) {
        add(result, h("p", {class:"err",text:"Enter both your character's first and last name, for example Fern Melder."})); name.focus(); return;
      }
      submit.disabled = true;
      try {
        const data = await api("POST", "/api/me/verification", {character});
        if (!live()) return;
        add(result, h("pre", {class:"small",text:data.message || data.content || "Your verification request was received."}));
        if (typeof data.code === "string") add(result, h("p", {class:"small",text:"Whisper this private code from that character to Fern Melder:"}), h("code", {text:data.code}));
      } catch (error) {
        // RC-017 (round 3, 12 Nov 2026): since CL2-017 a bare failure shows this fallback, and a lost answer may already have
        // issued a code, so it asks for a status check before a second request instead of inviting a retry.
        // Round 4 item 4 (13 Nov 2026): each case says what happened. A lost answer, an unreadable one and any 5xx leave the
        // outcome unknown; a refusal the Worker answered (4xx) keeps its own words, and one without a message says so.
        // Round 4 review (13 Nov 2026): every 5xx counts, with or without a code: the Worker's own {error:"internal"} (500) and
        // {error:"original_serving_held"} (503) prove nothing about whether a code was issued. A 4xx's `content` is its reason.
        const statusCheck = " Check My status or /verify-status in Discord before asking again, or ask High Council to use /olympus check.";
        const worded = error && error.data && [error.data.message, error.data.content].find(text => typeof text === "string" && text.trim());
        const said = error && error.status === 0 ? "The answer did not arrive, so it is not known whether a code was issued." + statusCheck
          : codeOf(error) === "unreadable_answer" ? "The answer could not be read, so it is not known whether a code was issued." + statusCheck
          : error && error.status >= 500 ? "The site had a problem answering, so it is not known whether a code was issued." + statusCheck
          : worded ? worded
          : codeOf(error) === "account_held" ? "Your account cannot request a code right now, so none was issued. Ask High Council to use /olympus check."
          : explain(error, "The site refused the request without giving a reason." + statusCheck);
        if (live()) add(result, h("p", {class:"err",text:said}));
      } finally { if (live()) submit.disabled = false; }
    });
  };
  ROUTES.army = async function army(main, parts) {
    if (!can("armyRead") || !S.signedIn || S.denied) { add(main, standingNotice()); return; }
    if (!parts.length) { add(main, h("h1", { class: "page-title", text: "Army" })); return communityArmyReview(main, true); } // CL2-095 (12 Nov 2026): the page is named Army
    if (parts.length !== 1 || parts[0] !== "report") { add(main, frame("Army", null, h("p", {text:"There is no such Army workspace."}))); return; }
    if (!S.user?.isAdmin) { add(main, frame("Army reporter", null, h("p", {text:"Publishing a snapshot requires current site administrator authority."}))); return; }
    return armyReporterWorkspace(main);
  };
  async function armyReporterWorkspace(body) {
    const owner = S.user, context = COM(), route = currentRoute(), controller = new AbortController();
    let instance = null, disposed = false;
    const ownCurrent = () => S.user === owner && owner && owner.isAdmin && S.signedIn && !S.denied && COM() === context && can("armyRead");
    const live = () => !disposed && ownCurrent() && currentRoute() === route && app.contains(body);
    const dispose = () => { if (disposed) return; disposed = true; capacity.destroy(); controller.abort(); instance?.destroy(); if (navigationGuard === instance) navigationGuard = null; if (disposeTool === dispose) disposeTool = null; };
    const capacity = armyCapacityPanel(live);
    disposeTool = dispose;
    add(body, [capacity.element, h("p", {role:"status", text:"Opening the Army reporter…"})]);
    try {
      const node = await authoredFragment("/army/report/fragment", ".army-site[data-army-reporter-fragment]", controller); if (!live()) return;
      if (!document.querySelector('link[data-olympus-tool="OlympusArmyReader"]')) document.head.appendChild(h("link", {rel:"stylesheet", href:"/static/army-live/army.css", "data-olympus-tool":"OlympusArmyReader"}));
      for (const [namespace, file] of [["OlympusGuildQRProtocol","protocol.js"],["OlympusSanitizedExport","sanitized-export.js"],["OlympusArmyReader","army.js"],["OlympusArmyReportTool","report.js"],["OlympusArmyLocalImportTool","savedvariables-import.js"]]) {
        await loadMemberScript(namespace, "/static/army-live/" + file); if (!live()) return;
      }
      clear(body); add(body, [capacity.element, node]);
      instance = window.OlympusArmyReportTool.mount(node, {owner, isCurrent:live, isOwnerCurrent:ownCurrent});
      navigationGuard = instance;
      window.OlympusArmyLocalImportTool.mount(node, {report:instance, isCurrent:live});
      if (!live()) dispose();
    } catch (error) { if (live()) { clear(body); add(body, [capacity.element, frame("Army reporter", null, noticeBox("warn", "icon-warning", h("p", {text:explain(error,"The reporter could not be opened.")})))]); } }
  }
  ROUTES.news = async function townCrier(main, parts) {
    if (!S.signedIn || S.denied || !can("applicantWrite")) { add(main, standingNotice()); return; }
    const editing = parts[0] === "edit";
    add(main, writsPanel199("news"));
    add(main, frame(communitySection("news").label, null,
      h("p", { text: "Announcements from High Council and the Olympus news team." }),
      h("div", { class: "btn-row" }, h("a", { class: "btn small", href: "#/news", text: "Read dispatches" }),
        S.user && S.user.canEditTownCrier ? h("a", { class: "btn small", href: "#/news/edit", text: "Edit dispatches" }) : null)));
    const body = h("div", { class: "stack mt" }); main.appendChild(body);
    if (editing) {
      if (!S.user || !S.user.canEditTownCrier) { add(body, noticeBox("warn", "icon-shield", h("p", { text: "Editing requires High Council, the Lead Correspondent appointment or site administrator access." }))); return; }
      return adminNews(body, "", "/api/news/editor");
    }
    if (parts.length) { add(body, h("p", { text: "There is no such Town Crier page." })); return; }
    if (!newsOn()) { add(body, h("p", { text: "Town Crier dispatches are switched off." })); return; }
    return communityNews(body);
  };
  function weeklyInvite394() {
    return h("a",{class:"week394-invite",href:"#/community/raid-availability"},
      h("img",{src:"/static/wow/pos-raid_leader.png",alt:"",width:36,height:36}),
      h("span",null,h("strong",{text:"When can you raid?"})," Choose weekly hours in your time zone for 40-, 20- or 10-player raids.",
        h("small",{class:"muted",style:"display:block",text:"Only officers and organizers see individual schedules. You can update yours anytime without signing up for a raid."})),
      h("span",{class:"btn small",text:"Weekly availability"}));
  }
  ROUTES.community = async function community(main, parts) {
    const sub = parts[0] || "";
    if (!anyCommunity() && sub !== "army" && !(sub === "" && can("armyRead"))) {
      add(main, frame("Community", null, noticeBox("info", "icon-clock", h("p", { text: "The community pages are not switched on yet." }))));
      return;
    }
    const titanPoll = sub === "titan-vanguard" || sub === "titan-vanguard-poll";
    const basicReader = (titanPoll || sub === "raid-availability" || sub === "raid-composition" || sub === "army" || sub === "raid-planner" || (sub === "calendar" && (parts[1] === "new" || parts[2] === "edit")) || sub === "") && can("armyRead");
    const accessLabel = !communityReader() ? basicReader ? "Signed-in Olympus member" : "Membership check needed" : S.user && S.user.isAdmin ? "Site administrator" : can("confirmedGuildData") ? "confirmed guild member" : "Guild Member role";
    add(main, frame("Community", h("span", { class: "badge " + (communityReader() || basicReader ? "green" : "muted"), text: accessLabel }), communityTabs(sub)));
    const body = h("div", { class: "stack mt" });
    main.appendChild(body);
    if (sub === "") return communityOverview(body);
    if (!can("applicantWrite")) { add(body, standingNotice()); return; }
    if ((sub === "raid-availability" || titanPoll) && feat("events") && can("armyRead")) {
      const user = S.user, context = COM(), route = currentRoute(), revision = decisionActorRevision;
      const live = () => S.signedIn && !S.denied && S.user === user && COM() === context &&
        revision === decisionActorRevision && currentRoute() === route && body.isConnected && can("armyRead") && feat("events");
      try {
        if (titanPoll) {
          const {mountTitan400} = await import("/static/titan400.js");
          if (live()) await mountTitan400(body,{h,api,live,account:user.id,publicPoll:sub==="titan-vanguard-poll"});
          return;
        }
        const {mountWeekly394} = await import("/static/weekly-availability394.js");
        if (live()) await mountWeekly394(body, { h, api, live, account:user.id });
      } catch (err) {
        if (live()) add(body, readFailureBox(err, "Weekly availability could not open.", () => render()));
      }
      return;
    }
    if (sub === "raid-composition" && feat("events") && can("armyRead")) {
      const user = S.user, context = COM(), route = currentRoute();
      const live = () => S.signedIn && S.user === user && COM() === context && currentRoute() === route && body.isConnected;
      if (parts.length > 2 || (parts.length === 2 && !/^[a-zA-Z0-9_-]{1,400}$/.test(parts[1]))) {
        add(body, noticeBox("info", "icon-shield", h("p", {text:"This composition link is invalid. Ask the organizer for a new link."})));
        return;
      }
      const draft = h("div", {class:"stack"});
      add(body, frame("Raid composition", h("a", {class:"btn small", href:"#/community/raid-planner", text:"Raid planner"}), draft));
      try {
        const {mountRaidComposition394} = await import("/static/raid-composition394.js");
        if (live()) mountRaidComposition394(draft, {h, sharedCode:parts[1], live});
      } catch (err) {
        if (live()) add(body, readFailureBox(err, "The composition could not open.", () => render()));
      }
      return;
    }
    if (sub === "raid-division" && feat("events") && parts.length === 1) {
      if (!can("confirmedGuildData")) {
        add(body,noticeBox("info","icon-shield",h("p",{text:"Verify your guild membership first. The Forever server owner and approved 40-player Raid Leaders can manage divisions."})));
        return;
      }
      const user = S.user, context = COM(), route = currentRoute(), revision = decisionActorRevision;
      const live = () => S.signedIn && !S.denied && S.user === user && COM() === context &&
        revision === decisionActorRevision && currentRoute() === route && body.isConnected && can("confirmedGuildData") && feat("events");
      try {
        const {mountDivision394} = await import("/static/raid-division394.js");
        if (live()) await mountDivision394(body, { h, api, live, account:user.id });
      } catch (err) {
        if (live()) add(body, readFailureBox(err, "Discord division could not open.", () => render()));
      }
      return;
    }
    if (sub === "raid-planner" && feat("events") && can("armyRead")) {
      if (!parts[1]) add(body,weeklyInvite394());
      add(body,raidInvites395());
      add(body,raidReminder392());
      const user = S.user, context = COM(), route = currentRoute();
      const live = () => S.signedIn && S.user === user && COM() === context && currentRoute() === route && body.isConnected;
      try {
        const { renderRaidPlanner } = await import("/static/raid-planner.js");
        if (live()) await renderRaidPlanner(body, { h, api, live, discordEventLink, readFailureLine, canUseTools: can("confirmedGuildData"),
          attendanceEnabled: feat("attendance"), scheduleOnly: !communityReader(), focusRaid: parts[1] });
      } catch (err) {
        if (live()) add(body, readFailureBox(err, "The raid planner could not open.", () => render()));
      }
      return;
    }
    if (sub === "calendar" && parts[1] && parts[2] === "edit" && feat("events") && can("armyRead")) {
      body.classList.add("calendar-view");
      return organizerEditEvent(body, parts[1]);
    }
    if (sub === "calendar" && parts[1] === "new" && feat("events") && can("armyRead")) {
      body.classList.add("calendar-view");
      return organizerNewEvent(body, parts[2] === "raid");
    }
    // .96: the own trial and the own dues are the account's (applicantWrite), not a confirmed character's: the API's rule
    if (sub === "trial" && feat("trials")) return communityTrial(body);
    if (sub === "dues" && feat("contributions")) return communityDues(body);
    // .181: aggregate Army reads use ordinary account standing; all other Community gates remain below.
    if (sub === "army") { if (!can("armyRead")) { add(body, noticeBox("warn", "icon-warning", h("p", { text: "Army access is not available for this account’s current standing. Reload the page to check your current access." }))); return; } return communityArmyReview(body); }
    if (!communityReader()) { add(body, standingNotice()); return; }
    if (sub === "raid-attendance" && parts.length === 1 && feat("events") && feat("attendance")) {
      if (!can("confirmedGuildData")) { add(body, memberActionNotice()); return; }
      return raidAttendanceOverview399(body);
    }
    if (sub === "leadership") return communityLeadership(body); // .114
    if (sub === "census" && feat("census")) { if (!can("confirmedGuildData")) { add(body, memberActionNotice()); return; } return communityCensus(body); }
    if (sub === "directory" && feat("directory")) return communityDirectory(body);
    if (sub === "workshop" && feat("crafting")) {
      add(body, [frame("Crafters & Artisans Workshop", h("a", { class: "btn small", href: "#/community/profile", text: "List my recipes" }),
        h("p", { text: "Find members offering rare recipes, consumables and specialist crafts. Search by recipe or profession, then arrange materials and payment directly with the crafter." }),
        h("p", { class: "muted small", text: "Use My profile to list your professions and any recipes you wish to offer. Unticking the box hides your detailed profile and Workshop offers. The Discord member list has a separate visibility control. You can remove individual offers in My profile. Recipe ownership, rarity and skill are self-reported; confirm them before trading." })), writsPanel199("community/workshop"), craftingPanel(true)]); return;
    }
    if (sub === "profile" && feat("directory")) { if (!can("confirmedGuildData")) { add(body, memberActionNotice()); return; } return communityProfile(body); }
    if (sub === "raid-teams" && feat("events")) {
      if (!can("confirmedGuildData")) { add(body, memberActionNotice()); return; }
      const user = S.user, route = currentRoute();
      const live = () => S.signedIn && S.user === user && currentRoute() === route && body.isConnected;
      try {
        const { renderRaidTeams } = await import("/static/raid-teams.js");
        if (live()) return renderRaidTeams(body, parts.slice(1), { h, frame, api, live, explain, refreshCommunity, owner:user, applicationSpecs: M().applicationSpecs219 });
      } catch (err) {
        if (live()) add(body, readFailureBox(err, "Raid teams could not be opened.", () => render()));
      }
      return;
    }
    if (sub === "calendar" && feat("events")) {
      if (!parts[1]) add(body,raidReminder392());
      if (body && body.classList) body.classList.add("calendar-view"); // round 5: the calendar pages' phone target sizes (app.css, community .96 block)
      // .98: the organizer's pages live beside the member's (the Worker decides who may write; the page shows the refusal)
      if (parts[1] && parts[2] === "attendance" && feat("attendance")) return organizerAttendance(body, parts[1]);
      if (parts[1] && parts[2] === "discord") return organizerEventDiscord(body, parts[1]);
      return parts[1] ? communityEvent(body, parts[1], parts[2] === "roster") : communityCalendar(body);
    }
    add(body, frame("Not here", null, h("p", { text: "There is no such community page, or it is not switched on." })));
  };
  async function communityOverview(body) {
    const cards = visibleCommunitySections().filter(section => section.icon).map(({ href, label, icon: cardIcon, description }) =>
      h("a", { class: "card", href },
        // The overview cards sit directly under the Community H1, so they are H2s styled as card titles.
        h("div", { class: "card-head" }, icon(cardIcon), h("h2", { class: "card-title", text: label })),
        h("p", { class: "muted small", text: typeof description === "function" ? description() : description })));
    add(body, [communityReader() ? null : standingNotice(), h("section", { class: "grid three" }, cards)]);
  }
  // A fresh memberSeats read is separate from volunteer Army observations and
  // boot state. Only Olympus I has an authoritative feed; no other branch is inferred.
  function armyCapacityPanel(isCurrent) {
    if (disposeArmyCapacity) disposeArmyCapacity();
    const user = S.user, route = currentRoute(), context = COM();
    const box = h("section", { class: "frame army-capacity196", "data-army-capacity": "current", "aria-label": "Olympus guild capacity" });
    let disposed = false, generation = 0, expiryTimer = null, clockTimer = null;
    const owned = () => !disposed && isCurrent() && S.signedIn && !S.denied && S.user === user && COM() === context && currentRoute() === route;
    const live = () => owned() && !document.hidden;
    const stop = () => { clearTimeout(expiryTimer); clearInterval(clockTimer); expiryTimer = clockTimer = null; };
    const labels = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
    const unknown = text => h("div", { class: "army-capacity-unavailable", text });
    const announcement = h("p", { class: "small", role: "status", "aria-live": "polite" });
    const refreshButton = h("button", { type: "button", class: "btn small", text: "Refresh capacity evidence" });
    refreshButton.addEventListener("click", () => { if (live()) refresh(); });
    let first = null;
    const draw = () => {
      clear(box); box.hidden = false;
      const rows = labels.map((name, index) => {
        const row = h("article", { class: "card", "data-army-capacity-guild": name }, h("h3", { text: guildDisplayName229("Olympus " + name) }));
        if (!index) first = row;
        else add(row, [unknown("Capacity unavailable"), h("p", { class: "muted small", text: "No trusted capacity feed is connected for this branch. Its size, available places and admission state are unknown." })]);
        return row;
      });
      add(box, [h("div", { class: "plaque" }, h("h2", { text: "OLYMPUS PRIME / Olympus II–X capacity" }), refreshButton), announcement,
        h("p", { class: "muted small", text: "Dated officer evidence is informational. It is separate from the unverified community snapshots below and never guarantees an invite or a place now." }),
        h("div", { class: "grid two army-capacity-grid" }, rows),
        h("p", { class: "small" }, "Alt placement: ask the current ", h("a", { href: "#/community/leadership", text: "guild officers and leadership" }), ". There is no automatic Alt routing or dedicated Alt guild established by this panel.")]);
    };
    const unavailable = text => { announcement.textContent = text || "Current capacity unavailable"; if (!first) return; clear(first); add(first, [h("h3", { text: "OLYMPUS PRIME" }), unknown(text || "Current capacity unavailable"), h("p", { class: "muted small", text: "A fresh checked officer roster or recent refused-invite report is needed. No count or free-place estimate is inferred." })]); };
    function refresh() {
      if (!live()) return;
      const refocus = document.activeElement === refreshButton;
      stop(); draw(); if (refocus) refreshButton.focus(); unavailable("Checking current officer evidence…");
      const request = ++generation, requestLive = () => live() && generation === request;
      api("GET", "/api/me?view=seats", undefined, { live: requestLive }).then(data => {
        if (!requestLive()) return;
        if (!data || data.signedIn !== true || data.denied !== false || data.user?.id !== user.id || !Number.isSafeInteger(data.now) || data.now <= 0) throw Error("Capacity reader refused");
        const seat = data.seats;
        if (!seat || seat.state === "unknown") { unavailable(); return; }
        // memberSeats currently labels an open checked roster with source:null;
        // its nonnull rounded evidence time and consistent counts identify that DTO.
        const roster = (seat.state === "full" && seat.source === "roster") || (seat.state === "open" && seat.source === null);
        const refused = seat.state === "full" && seat.source === "refused_invite";
        if ((!roster && !refused) || !Number.isSafeInteger(seat.asOf) || seat.asOf <= 0 || seat.asOf % 3600 !== 0 || seat.asOf > data.now) throw Error("Invalid dated capacity evidence");
        if (roster && (!Number.isSafeInteger(seat.cap) || seat.cap < 900 || seat.cap > 1000 || !Number.isSafeInteger(seat.members) || seat.members < 0 || seat.members > 1000 || !Number.isSafeInteger(seat.free) || seat.free !== Math.max(0, seat.cap - seat.members) || (seat.state === "open" ? seat.members >= seat.cap : seat.members < seat.cap))) throw Error("Invalid checked roster counts");
        // asOf is already rounded down by the server. Expire conservatively at
        // that hour plus the original48h roster /6h refusal window, not receipt time.
        const expiresAt = seat.asOf + (roster ? 48 : 6) * 3600, remaining = expiresAt - Math.max(data.now, nowSec());
        if (remaining <= 0) { unavailable("Officer evidence is out of date"); return; }
        clear(first); add(first, [h("h3", { text: "OLYMPUS PRIME" }),
          h("time", { class: "small", "data-army-capacity-evidence": "current", datetime: new Date(seat.asOf * 1000).toISOString(), text: "Evidence time: about " + fmtDateTime(seat.asOf) })]);
        if (roster) add(first, [
          h("p", { text: "Checked officer roster: " + seat.members + " of " + seat.cap + " members." }),
          h("meter", { class: "army-capacity-meter", min: "0", max: String(seat.cap), value: String(Math.min(seat.members, seat.cap)), "aria-label": "OLYMPUS PRIME recorded roster occupancy", text: seat.members + " of " + seat.cap }),
          h("p", { class: "muted small", text: seat.state === "full" ? "Full in this roster report. This dated evidence is not a promise of the present guild state." : "Below the configured limit in this roster report. This does not reserve or promise a place." })]);
        else add(first, [h("p", { text: "A recent OLYMPUS PRIME invite was refused for lack of space." }), h("p", { class: "muted small", text: "This refusal supplies no roster count or capacity meter. It does not establish the current number of available places." })]);
        announcement.textContent = roster ? "OLYMPUS PRIME checked roster: " + seat.members + " of " + seat.cap + " members. Dated evidence, not a present capacity guarantee." : "A recent OLYMPUS PRIME invite was refused for lack of space; no roster count is available.";
        const expire = () => { if (!requestLive()) return; stop(); unavailable("Officer evidence is out of date"); };
        expiryTimer = setTimeout(expire, remaining * 1000);
        clockTimer = setInterval(() => { if (nowSec() >= expiresAt) expire(); }, 1000);
      }).catch(() => { if (requestLive()) unavailable(); });
    }
    const visibility = () => {
      if (document.hidden) { generation++; stop(); clear(box); box.hidden = true; first = null; }
      else if (owned()) refresh();
    };
    const destroy = () => { if (disposed) return; disposed = true; generation++; stop(); document.removeEventListener("visibilitychange", visibility); window.removeEventListener("pagehide", destroy); clear(box); box.hidden = true; first = null; if (disposeArmyCapacity === destroy) disposeArmyCapacity = null; };
    disposeArmyCapacity = destroy;
    document.addEventListener("visibilitychange", visibility); window.addEventListener("pagehide", destroy);
    refresh();
    return { element: box, destroy };
  }

  // Owner .198: immutable aggregate history stays separate from current branch capacity.
  function betaEpochArchiveCard() {
    return h("details", { class: "frame mt beta-epoch-archive", "data-beta-epoch-archive": "october-2026" },
      h("summary", null, icon("icon-clock"), h("strong", { text: "Beta Veterans / Founding Epoch" }), h("span", { class: "badge", text: "October 2026 archive" })),
      h("div", { class: "beta-epoch-archive-body" },
        h("p", { text: "Before the Grand Alliance's new muster, Olympus filled its October Beta roster. This founding milestone belongs to the guild's history." }),
        h("dl", { class: "beta-epoch-figures" }, h("dt", { text: "Archived Beta roster" }), h("dd", { text: "1000/1000 characters" }), h("dt", { text: "Archived queue" }), h("dd", { text: "247 queued" })),
        h("p", { class: "muted small", text: "Historical aggregate snapshot, not a live census or a count of unique people. It identifies no former member and grants no veteran status, verification or invitation priority. Current Olympus I–X capacity is reported separately; an unavailable live feed remains unavailable." }),
        h("a", { class: "btn small", href: "#/governance", text: "Read the Grand Alliance Concordat" })));
  }
  // .183: read-only snapshots stay in this shell; attended reporting retains its separate capture policy.
  async function communityArmyReview(body, standalone = false) {
    add(body, writsPanel199("army"));
    const user = S.user, context = COM(), route = currentRoute(); let instance = null, disposed = false;
    const live = () => !disposed && app.contains(body) && S.user === user && COM() === context && currentRoute() === route && can("armyRead");
    const capacity = armyCapacityPanel(live);
    const dispose = () => { if (disposed) return; disposed = true; capacity.destroy(); if (instance && instance.destroy) instance.destroy(); if (disposeTool === dispose) disposeTool = null; };
    disposeTool = dispose;
    const reader = h("div", { class: "army-reader" }, h("p", { role: "status", class: "muted", text: "Opening Army snapshots…" }));
    add(body, [capacity.element, betaEpochArchiveCard(), h("section", { class: "stack", "data-army-qr-review": "public-reader" },
      frame(standalone ? "Published snapshots" : "Army", sourceStrip("Unverified community observations", "Reported characters, not unique people"),
        h("a", { class: "btn small", href: "#/organization/alliance-overview", text: "Explore OLYMPUS PRIME / Olympus II–X roles & organization" }),
        h("p", { text: "The Army page shows aggregate guild snapshots that authorized reporters deliberately reviewed and published for signed-in Olympus members." }),
        h("p", { class: "small" }, h("a", { href: "https://www.curseforge.com/wow/addons/olympus-guild", target: "_blank", rel: "noopener noreferrer", text: "Olympus Guild on CurseForge" }), " · Website reporting is available only when enabled by site administrators."),
        S.user && S.user.isAdmin ? h("a", { class: "btn small", href: "#/army/report", text: "Report a guild snapshot" }) : null,
        h("p", { class: "muted small", text: "Missing guilds are unavailable, not zero. Volunteer observations do not establish game origin, membership or complete guild coverage. Reporting uses the unified Olympus Guild addon and a separate attended page with current server admission. Publishing the addon does not enable website reporting." }), reader))]);
    const load = async (namespace, file) => {
      if (window[namespace]) return;
      if (!toolScripts.has(namespace)) toolScripts.set(namespace, new Promise((resolve, reject) => {
        const script = h("script", { src: file });
        script.addEventListener("load", resolve);
        script.addEventListener("error", () => { toolScripts.delete(namespace); reject(new Error("The Army reader could not be loaded. Open this section again to retry.")); });
        document.head.appendChild(script);
      }));
      await toolScripts.get(namespace);
      if (!window[namespace]) throw new Error("The Army reader is unavailable.");
    };
    try {
      if (!document.querySelector('link[data-olympus-tool="OlympusArmyReader"]')) document.head.appendChild(h("link", { rel: "stylesheet", href: "/static/army-live/army.css", "data-olympus-tool": "OlympusArmyReader" }));
      await load("OlympusGuildQRProtocol", "/static/army-live/protocol.js"); if (!live()) return;
      await load("OlympusSanitizedExport", "/static/army-live/sanitized-export.js"); if (!live()) return;
      await load("OlympusArmyReader", "/static/army-live/army.js"); if (!live()) return;
      clear(reader); instance = await window.OlympusArmyReader.mount(reader, { isCurrent: live });
      if (!live() && instance && instance.destroy) instance.destroy();
    } catch (error) { if (live()) { clear(reader); add(reader, h("p", { role: "status", class: "muted", text: error.message || "Army snapshots could not be opened." })); } }
  }

  function communityCensus(body) {
    const subject = COM().subject, user = S.user, context = COM(), route = currentRoute();
    let sequence = 0, disposed = false, controller = null, attemptTimer = null, lifetimeTimer = null, expires = 0, lastClock = Date.now(), receipt = null;
    const input = h("textarea", { id: "census-json", rows: "10", maxlength: String(CENSUS_INPUT_BYTES), autocomplete: "off", spellcheck: "false", "aria-describedby": "census-input-help" });
    const submit = h("button", { type: "submit", class: "btn primary", text: "Validate and preview" });
    const clearButton = h("button", { type: "button", class: "btn", text: "Clear" });
    const status = h("p", { role: "status", "aria-live": "polite", class: "small", text: "Paste an optional addon export to start a private preview." });
    const output = h("div", { "data-census-results": "true", class: "stack" });
    const form = h("form", { "data-census-form": "true" }, h("label", { for: "census-json", text: "Census JSON export" }), input,
      h("p", { id: "census-input-help", class: "small muted", text: "Paste up to 320 KiB. This page does not read files or your clipboard automatically. Nothing here proves membership, ownership or guild capacity." }),
      h("div", { class: "btn-row" }, submit, clearButton));
    const hidden = () => document.hidden === true || document.visibilityState === "hidden";
    const reset = (message, emptyInput = true) => {
      sequence++;
      if (controller) controller.abort();
      controller = null;
      clearTimeout(attemptTimer); clearTimeout(lifetimeTimer); attemptTimer = lifetimeTimer = null;
      expires = 0; receipt = null; clear(output);
      if (emptyInput) input.value = "";
      submit.disabled = disposed;
      status.textContent = message;
    };
    const present = () => !disposed && S.signedIn && !S.denied && S.user === user && COM() === context && COM().subject === subject && can("confirmedGuildData") && feat("census") && currentRoute() === route && app.contains(body) && !hidden();
    const live = () => {
      const now = Date.now();
      if (now < lastClock || expires && now >= expires) { reset("The preview expired and was cleared."); lastClock = now; return false; }
      lastClock = now;
      return present();
    };
    const onVisibility = () => { if (hidden()) reset("The preview was cleared when the page was hidden."); else { live(); reset("Paste an export to start a new private preview."); } };
    const onPageHide = () => reset("The preview was cleared when you left the page.");
    const dispose = () => {
      if (disposed) return;
      disposed = true; reset("The preview was cleared.");
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      if (disposeCensusPreview === dispose) disposeCensusPreview = null;
    };
    disposeCensusPreview = dispose;
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    input.addEventListener("input", () => { if (live()) reset("Input changed. Validate again to display a preview.", false); else reset("The previous preview was cleared."); });
    clearButton.addEventListener("click", () => reset("Input and preview cleared."));
    const utc = seconds => new Date(seconds * 1000).toISOString().replace("T", " ").replace(".000Z", " UTC");
    const draw = data => {
      const s = data.snapshot;
      add(output, frame("Private census preview", null,
        sourceStrip("Unsigned addon export", `Observed ${utc(s.observedAt)} · received ${utc(data.receiptNow)} · ${data.atReceipt.snapshotAgeSeconds} seconds old at receipt`),
        h("p", { text: `${s.guilds.length} guild observations. Counts describe reported characters; they are not a unique-player population.` }),
        kv([["Claimed addon version", s.addonVersion], ["Claimed realm group", s.realmGroup], ["Claimed faction", s.faction], ["Export observed at", utc(s.observedAt)], ["Authenticated server receipt", utc(data.receiptNow)], ["Export age at receipt", `${data.atReceipt.snapshotAgeSeconds} seconds`]]),
        h("p", { class: "small muted", text: "Guild receipt times come from the upstream client. Online at export is historical, never an online-now count. Rows older than seven days at receipt remain visible here as history; no server retention is implied." }),
        h("div", { class: "table-wrap" }, h("table", { class: "data", "aria-label": "Unsigned guild observations" },
          h("thead", null, h("tr", null, ["Guild", "Reported characters", "Upstream local receipt (UTC)", "Age at server receipt", "At export", "At server receipt", "Online at export"].map(t => h("th", { scope: "col", text: t })))),
          h("tbody", null, s.guilds.map((row, i) => {
            const age = data.atReceipt.guilds[i];
            return h("tr", null, h("th", { scope: "row", text: row.name }), h("td", { text: String(row.reportedCharacters) }), h("td", { text: utc(row.receivedAt) }), h("td", { text: `${age.ageSeconds} seconds` }),
              h("td", { text: `${row.fresh ? "Fresh" : "Not fresh"}; ${row.counted ? "counted" : "not counted"}` }),
              h("td", { text: `${age.fresh ? "Fresh" : "Not fresh"}; ${age.counted ? "counted" : "not counted"}; ${age.retained ? "within seven days" : "historical beyond seven days"}` }),
              h("td", { text: row.fresh ? `${row.online} at ${utc(s.observedAt)}` : "Not reported" }));
          }))))));
    };
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (!live() || controller) return;
      reset("Checking the export…", false);
      const raw = input.value;
      if (!raw || !censusBytes(raw, CENSUS_INPUT_BYTES)) { status.textContent = "Paste valid Unicode text within 320 KiB. Nothing was sent."; return; }
      const token = sequence, owned = new AbortController(), started = Date.now(), deadline = started + CENSUS_ATTEMPT_MS;
      controller = owned; submit.disabled = true;
      const current = () => token === sequence && controller === owned && input.value === raw && live();
      attemptTimer = setTimeout(() => owned.abort(), CENSUS_ATTEMPT_MS);
      try {
        const data = await censusRawPreview(raw, owned, current, started, deadline);
        if (!current()) return;
        receipt = data; expires = started + CENSUS_VISIBLE_MS;
        draw(receipt); status.textContent = "Preview accepted for this page only. It is not saved and clears within 15 minutes.";
        lifetimeTimer = setTimeout(() => { if (!disposed && sequence === token) reset("The preview expired and was cleared."); }, Math.max(0, expires - Date.now()));
      } catch (error) {
        if (!current()) return;
        const message = censusFailure(error);
        reset(message);
        if (error.status === 401) {
          // Only the still-current original attempt may affect the signed-in shell.
          dispose(); endSiteSession();
        } else if (error.status === 403) {
          dispose(); status.textContent = "Your access changed. The preview was cleared. Reload to check your access again.";
          try { location.reload(); } catch { /* keep the cleared refusal visible if reload is blocked */ }
        } else if (codeOf(error) === "reload") reloadNotice();
      } finally {
        if (controller === owned) { controller = null; clearTimeout(attemptTimer); attemptTimer = null; submit.disabled = disposed; }
      }
    });
    add(body, frame("Census preview", null,
      sourceStrip("Community observation", "Freshness unknown until an export is validated; no live population or membership proof"),
      h("p", { class: "notice", text: "Unsigned community observations — private preview, not saved" }),
      h("p", { text: "The export and its labels are submitted claims. Signing in and validation do not verify them. Clear the preview when finished; hiding or leaving this page clears it too." }), form, status, output));
  }

  /** .114: the leadership of every Olympus guild, as the site's administrators list it. A record only: it grants nothing. */
  async function communityLeadership(body) {
    const owner=S.user, context=COM(), route=currentRoute();
    const live=()=>S.user===owner && COM()===context && S.signedIn && !S.denied && currentRoute()===route && app.contains(body) && document.hidden!==true;
    let data, revision=null, after=null;const identities=[];
    try {
      for(let page=0;page<5;page++) {
        const next=await api("GET","/api/leadership"+(after ? `?after=${encodeURIComponent(after)}&revision=${encodeURIComponent(revision)}` : ""),undefined,{live});
        if(!live()) return;
        if(!next || !Array.isArray(next.guilds) || next.guilds.length!==10 || !Array.isArray(next.identities) || next.identities.length>32 || typeof next.revision!=="string" || !/^[A-Za-z0-9_-]{43}$/.test(next.revision) || (revision && next.revision!==revision) || typeof next.complete!=="boolean") throw Error("The leadership view changed or could not be checked. Refresh to read it again.");
        revision=next.revision;data=next;identities.push(...next.identities);
        if(next.complete){after=null;break;}
        if(typeof next.nextCursor!=="string" || !/^guild_(?:0[1-9]|10)_(?:gm|officer_(?:0[1-9]|1[0-2]))$/.test(next.nextCursor) || next.nextCursor===after) throw Error("The leadership continuation could not be read.");
        after=next.nextCursor;
      }
      if(after || !live()) {if(!live())return;throw Error("The leadership view is incomplete. Refresh to read it again.");}
      const guilds=data.guilds.map(g=>({name:g.name,gm:g.gm,officers:[...g.officers]}));
      const qualified=new Set();
      for(const item of identities){
        if(!item || !Number.isInteger(item.branch) || item.branch<1 || item.branch>10 || typeof item.label!=="string" || item.label.length>120 || !["gm","officer"].includes(item.position))throw Error("The leadership association could not be read.");
        const g=guilds[item.branch-1];if(item.position==="gm"){g.gm=item.label;qualified.add(item.branch+":gm");}
        else if(Number.isInteger(item.officerIndex)&&item.officerIndex>=0&&item.officerIndex<g.officers.length){g.officers[item.officerIndex]=item.label;qualified.add(item.branch+":"+item.officerIndex);}
      }
      const label=(value,key)=>h("span",null,value || "Not listed",value ? h("span",{class:"badge muted",text:qualified.has(key)?"current account association":"staff-entered / unverified"}):null);
      add(body,frame("Leadership of the Olympus guilds",null,
        h("p",{class:"muted small",text:"Current account associations are checked for this exact guild and seat. Legacy typed labels remain explicitly unverified. A directory listing grants no powers on the website, bot, Discord or in game."}),
        h("div",{class:"grid two"},guilds.map((g,i)=>h("div",{class:"card leadership-card"},h("div",{class:"card-head"},icon("pos-guild_master"),h("h3",{text:guildDisplayName229(g.name)})),
          h("dl",{class:"kv"},h("dt",{text:"Guild Master"}),h("dd",null,label(g.gm,(i+1)+":gm")),h("dt",{text:"Officers"}),h("dd",null,g.officers.length?g.officers.map((name,j)=>h("div",null,label(name,(i+1)+":"+j))):"None listed"))))),
        data.councilUrl ? h("p",{class:"muted small"},"Council access is given separately in Discord. ",h("a",{href:data.councilUrl,rel:"noopener",target:"_blank",text:"Olympus I–X Council"})):null));
    } catch(e){if(!live())return;if(e?.status===403)refreshCommunity();add(body,readFailureBox(e,"The leadership directory could not be read.",()=>{if(!live())return;clear(body);communityLeadership(body);}));}
  }
  /**
   * .115 (Viktor's item A, 2 Oct 2026): News for confirmed members while an administrator has it switched on (the Worker's
   * site-news.ts). Counts and times only, never a member's name; a notice is the administrators' plain text, put on the page
   * through text nodes (a blank line starts a paragraph, a single line break stays one).
   */
  const isoDay = (iso) => { const t = Date.parse(`${iso}T00:00:00Z`); return Number.isFinite(t) ? new Intl.DateTimeFormat(undefined, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(t)) : String(iso || ""); };
  const fewer = (v) => (v === "few" ? "fewer than 5" : String(v)); // the Worker never sends a count from 1 to 4: it could point at a person
  const noticeText = (body) => String(body || "").split(/\n[ \t]*\n/).filter((p) => p.trim()).map((p) => h("p", null, p.split("\n").map((line, i) => [i ? h("br") : null, line])));
  /** The seat state as members read it (guild-seats.ts memberSeats: the hour of the deciding evidence, never a reason or an exact time). */
  function memberSeatsText(s) {
    const when = s && s.asOf ? `about ${fmtDateTime(s.asOf)}` : "";
    if (s && s.state === "full" && s.source === "roster") return `OLYMPUS PRIME is full: the officers' roster export of ${when} counts ${s.members} of ${s.cap} members.`;
    if (s && s.state === "full") return `OLYMPUS PRIME is full: the last invite was refused for lack of space (${when}).`;
    if (s && s.state === "open") return `OLYMPUS PRIME has ${plural(s.free, "free seat")}: the officers' roster export of ${when} counts ${s.members} of ${s.cap} members.`;
    return "Whether OLYMPUS PRIME has room is not known right now: the officers' latest roster export does not give a current, checked count.";
  }
  async function communityNews(body) {
    let d;
    try {
      d = await api("GET", communityReader() ? "/api/news" : "/api/news?view=announcements");
    } catch (e) {
      if (e && (e.status === 403 || e.status === 503)) refreshCommunity(); // .100 (F5): the shell follows what the Worker admits now
      add(body, readFailureBox(e, "The Town Crier could not be read.", () => { if (!body.isConnected) return; clear(body); communityNews(body); }));
      return;
    }
    const notices = Array.isArray(d.notices) ? d.notices : [];
    const query = h("input", { type: "search", maxlength: "160", autocomplete: "off", placeholder: "Title or text" });
    const windowSel = selectOf([{ key: "all", label: "All current notices" }, { key: "1", label: "Last 24 hours" }, { key: "7", label: "Last 7 days" }, { key: "30", label: "Last 30 days" }], "all", { placeholder: null });
    const results = h("div", { class: "stack", "data-news-notices": true });
    const resultCount = h("p", { class: "muted small", role: "status", "aria-live": "polite", "aria-atomic": "true" });
    const reset = h("button", { class: "btn small", type: "button", text: "Clear filters" });
    const filterNotices = () => {
      const at = nowSec(), term = query.value.trim().toLowerCase();
      const active = notices.filter((n) => Number.isFinite(n.until) && n.until > at);
      const since = windowSel.value === "all" ? null : at - Number(windowSel.value) * 86400;
      const shown = active.filter((n) => (since === null || (Number.isFinite(n.postedAt) && n.postedAt >= since && n.postedAt <= at)) && (!term || `${n.title}\n${n.body}`.toLowerCase().includes(term)));
      clear(results);
      add(results, shown.length ? shown.map((n) => h("div", { class: "card" },
        h("h3", { text: n.title }), noticeText(n.body),
        h("p", { class: "muted small", text: `Posted ${fmtDateTime(n.postedAt)}${n.editedAt ? ` · changed ${fmtDateTime(n.editedAt)}` : ""} · shown until ${fmtDay(n.until)}` })))
        : h("p", { class: "muted", text: active.length ? "No notices match these filters. Try another search or clear the filters." : "No notices right now." }));
      resultCount.textContent = `Showing ${shown.length} of ${active.length} current notices.`;
      reset.disabled = query.value === "" && windowSel.value === "all";
    };
    query.addEventListener("input", filterNotices);
    windowSel.addEventListener("change", filterNotices);
    reset.addEventListener("click", () => { query.value = ""; windowSel.value = "all"; filterNotices(); query.focus(); });
    filterNotices();
    if (!communityReader() || !("figures" in d)) {
      add(body,frame("Current announcements",null,h("div",{class:"filters"},fieldBox("news-search","Search notices",query),fieldBox("news-window","Posted",windowSel),reset),resultCount,results));
      return;
    }
    const f = d.figures;
    const moved = (w) => (w ? `${w.joined} joined, ${w.left} left` : "not enough history yet");
    const pair = (w) => [["Last day", w.day], ["Last 7 days", w.week]];
    const figures = !f
      ? h("p", { class: "muted", text: "No figures yet: they are counted from the officers' roster exports every few hours while News is on." })
      : [
          f.roster.day || f.roster.week
            ? kv(pair(f.roster).map(([k, w]) => [k, moved(w)]))
            : h("p", { text: `Not enough roster history yet; ${f.countingSince ? `counting began ${fmtDay(f.countingSince)}` : "counting begins with the next checked roster export"}.` }),
          h("h4", { text: "New applications (first saved)" }),
          kv(pair({ day: f.applications.day.firstSaved, week: f.applications.week.firstSaved }).map(([k, v]) => [k, fewer(v)])),
          h("h4", { text: "Decisions saved" }),
          kv(pair({ day: f.applications.day.decided, week: f.applications.week.decided }).map(([k, v]) => [k, fewer(v)])),
          h("p", { class: "muted small", text: `Joined and left compare complete, checked roster exports, so a rename counts as one of each. Applications count the accounts whose application was first saved in that time, and the decisions (accepted or declined) last saved in it.` }),
        ];
    const launchAt = d.beta && d.beta.launchAt; // Olympus invite scheduling only; never Blizzard’s global launch.
    add(body, [
      frame("Notices", null,
        sourceStrip("Olympus news team", "Dates belong to each notice"),
        // CL2-141 (Evergreen 12 Nov 2026): notices come from the administrators and the Lead Correspondent (office_50).
        h("p", { class: "muted small" }, "From High Council, site administrators and the Lead Correspondent", appointedTo("office_50") ? [" (", appointmentLabelNode("office_50", appointedTo("office_50"), true), ")"] : null, ", for the whole guild. Each notice is shown for a set time and then deleted."),
        h("div", { class: "filters" }, fieldBox("news-search", "Search notices", query), fieldBox("news-window", "Posted", windowSel), reset),
        h("p", { class: "muted small", text: "Search title and text in current notices. Time filters use the original posting time; older notices may already have expired." }),
        resultCount, results),
      frame("OLYMPUS PRIME", null, sourceStrip("Officer roster / invite evidence", d.seats && d.seats.asOf ? `Evidence time: about ${fmtDateTime(d.seats.asOf)}` : "No current checked evidence"), h("p", { text: memberSeatsText(d.seats) })),
      frame("The guild in figures", null, sourceStrip("Checked roster exports and site records", f ? `Counted ${fmtDateTime(f.asOf)}; refreshed every few hours while News is on` : "No figures snapshot available"), figures),
      frame("The Herald's desk", null,
        h("p", { text: "Guild dispatches, game news and practical references, with sources kept visible." }),
        h("ul", null,
          h("li", null, h("a", { href: "https://www.curseforge.com/wow/addons/olympus-guild", target: "_blank", rel: "noopener noreferrer", text: "Olympus Guild — census and federation AddOn" })),
          h("li", null, h("a", { href: "#/governance", text: "Guild law, the Heraldry office and daily dispatch procedure" }))),
        h("p", { class: "muted small", text: "External reporting is separate from official guild decisions. Open the original source for its current article, date and corrections." })),
      Array.isArray(d.events)
        ? frame("Coming up", null, d.events.length
            ? h("ul", null, d.events.map((e) => h("li", null, h("a", { href: eventHref(e.id), text: e.title }), ` · ${fmtDateTime(e.startsAt)} · ${plural(e.durationMin, "minute")}`)))
            : h("p", { class: "muted", text: "No events in the next 14 days." }))
        : null,
      frame("Leadership directory", null, h("p", null,
        d.leadership && d.leadership.updatedAt ? `Last changed ${fmtDay(d.leadership.updatedAt)}. ` : "Not changed yet. ",
        h("a", { href: "#/guild-rosters", text: "Open guild rosters" }))),
      // Evergreen Stage 2, 4 Nov 2026: every line here holds on either side of the launch. The notice moves from the
      // launch countdown to the first raids and retires after 9 December; the guild's own invite date is a plain label.
      frame("Forever milestones", null,
        d.beta && d.beta.scheduleStatus === "announced-plan-not-observed" && Number.isSafeInteger(d.beta.announcedClosureAt)
          ? h("p", null, `Blizzard's 20 October update scheduled the final beta shutdown for ${fmtDateTime(d.beta.announcedClosureAt)} (${fmtPacific(d.beta.announcedClosureAt)}). `,
              h("a", {href:"https://us.forums.blizzard.com/en/wow/t/heads-up-wow-forever-stress-test-on-october-21/2387920",target:"_blank",rel:"noopener noreferrer",text:"Announced plan"}), "; actual server closure was not observed by this site.")
          : h("p", {class:"muted",text:"The latest announced beta shutdown schedule is unavailable here; check Blizzard's original update. No actual closure time is inferred."}),
        launchNotice218(),
        launchAt ? h("p", {class:"small muted guild-invite-plan218",text:`Olympus’s own invite date: ${fmtDateTime(launchAt)} (${fmtPacific(launchAt)}). This is the guild’s schedule, separate from Blizzard’s global launch; it guarantees no invite or free seat.`}) : null),
      Array.isArray(d.releases) && d.releases.length
        ? frame("Site updates", null, d.releases.map((r) => h("div", null,
            h("h3", { text: `${isoDay(r.date)} (build ${r.build})` }),
            h("ul", null, (r.lines || []).map((l) => h("li", { text: l }))))))
        : null,
    ]);
    // Codex's /static/activity280.js (13 Nov 2026) redraws the same admitted figures as one table in place of the
    // day and week lists; the lists stay when the script cannot load or the renderer declines the figures. Its section is
    // inserted as it is: the renderer now starts with an h3 under the frame's h2 (Codex f5ad5a1), so the page no longer rewrites it.
    if (f) loadMemberScript("OlympusActivity280", "/static/activity280.js").then(() => { const lists = figures.slice(f.roster.day || f.roster.week ? 0 : 1, 5), chart = window.OlympusActivity280.render(f, fmtDateTime);
      if (!chart || !lists[0].isConnected) return; lists[0].replaceWith(chart); for (const n of lists.slice(1)) n.remove(); }).catch(() => {});
  }
  const proofBadge = (source) => (source === "keeper" ? h("span", { class: "badge green", text: "confirmed" }) : h("span", { class: "badge muted", text: "self-labelled" }));
  const altBadge = (a) => (a.status === "officer_confirmed" ? h("span", { class: "badge green", text: "officer-confirmed" }) : a.proof === "keeper" ? h("span", { class: "badge green", text: "confirmed" }) : a.status === "rejected" ? h("span", { class: "badge red", text: "rejected" }) : h("span", { class: "badge muted", text: "claimed" }));
  function memberCard(m) {
    return h("div", { class: "card member" },
      h("div", { class: "card-head" }, h("img", { class: "ico", src: art("pos-member"), alt: "", width: "32", height: "32" }), h("h3", { text: m.displayName || "(no name)" }), m.raidRole ? h("span", { class: "badge" }, rrIcon(m.raidRole.value), " ", RAID_ROLE_LABELS[m.raidRole.value] || m.raidRole.value) : null),
      h("dl", { class: "kv" },
        m.main ? [h("dt", { text: "Main" }), h("dd", null, m.main.name, " ", proofBadge(m.main.source))] : null,
        m.alts && m.alts.length ? [h("dt", { text: "Alts" }), h("dd", null, m.alts.map((a, i) => [i ? ", " : null, a.name, " ", altBadge(a)]))] : null,
        m.professions && m.professions.length ? [h("dt", { text: "Professions" }), h("dd", null, h("span", { class: "prof-list" }, m.professions.map((p, i) => [i ? ", " : null, h("span", { class: "prof-tag" }, profIcon(p.name), profLabel(p.name), p.skill !== null && p.skill !== undefined ? ` ${p.skill}` : "")])))] : null,
        m.crafts && m.crafts.length ? [h("dt", { text: "Crafts" }), h("dd", { text: `${plural(m.crafts.length, "offer")}: ${m.crafts.slice(0, 8).map((c) => c.recipe).join(", ")}${m.crafts.length > 8 ? ", …" : ""}` })] : null));
  }
  async function communityDirectory(body) {
    const user = S.user, context = COM(), route = currentRoute();
    let cursor = null, busy = false, disposed = false, expiryTimer = null, scanTimer = null, continuous = false, retryDelay = 1750, rateRetries = 0;
    const shown = new Set();
    const list = h("div", { class: "grid two", "data-discord-directory": "members" });
    const status = h("p", { class: "muted small", role: "status", "aria-live": "polite", text: "Reading Discord members…" });
    const more = h("button", { class: "btn small", type: "button", text: "Show more members", hidden: true });
    const refresh = h("button", { class: "btn small", type: "button", text: "Refresh directory" });
    const scanAll = h("button", { class: "btn small", type: "button", text: "Load all eligible Olympus members", hidden: true });
    const announce = message => {if(status.textContent !== message)status.textContent=message;};
    const stopScan = () => { continuous = false; clearTimeout(scanTimer); scanTimer = null; scanAll.textContent = "Load all eligible Olympus members"; };
    const live = () => !disposed && S.user === user && COM() === context && S.signedIn && !S.denied && currentRoute() === route && app.contains(body) && document.hidden !== true;
    const clearMembers = message => { stopScan(); clear(list); shown.clear(); cursor = null; more.hidden = scanAll.hidden = true; if (message) status.textContent = message; };
    const dispose = () => { disposed = true; clearTimeout(expiryTimer); clearMembers(); document.removeEventListener("visibilitychange", visibility); if (disposeTool === dispose) disposeTool = null; };
    const visibility = () => { if (document.hidden) { clearTimeout(expiryTimer); clearMembers("The directory was cleared while this page was hidden. Refresh to read it again."); } };
    document.addEventListener("visibilitychange", visibility);
    disposeTool = dispose;
    const load = async restart => {
      if (busy || !live()) return;
      busy = true; more.disabled = refresh.disabled = true;
      if (restart) clearMembers("Reading Discord members…");
      const originalCursor = cursor;
      try {
        const data = await api("GET", "/api/community/discord-directory" + (originalCursor ? `?cursor=${encodeURIComponent(originalCursor)}` : ""));
        if (!live()) return;
        if (!data || data.source !== "discord_members" || !Array.isArray(data.members) || data.members.length > 100 || typeof data.complete !== "boolean" || !(data.nextCursor === null || typeof data.nextCursor === "string" && data.nextCursor.length <= 8192) || !Number.isFinite(Date.parse(data.generatedAt))) throw new Error("The directory response could not be read.");
        for (const member of data.members) {
          if (!member || typeof member.ref !== "string" || shown.has(member.ref)) continue;
          shown.add(member.ref);
          const roles = Array.isArray(member.roles) ? member.roles.filter(role => typeof role === "string") : [];
          const characters = Array.isArray(member.verifiedCharacters) ? member.verifiedCharacters.filter(character => character && typeof character.name === "string") : [];
          list.appendChild(h("article", { class: "card member" },
            h("div", { class: "card-head" }, discordAvatar(member, { class: "av", width: "40", height: "40", loading: "lazy" }), h("h3", { text: discordIdentity(member) || member.label || "Discord member" })),
            roles.length ? h("p", { class: "small" }, roles.map(role => h("span", { class: "badge", text: role }))) : h("p", { class: "muted small", text: "No public Olympus role listed" }),
            characters.length ? h("ul", { class: "small" }, characters.map(character => h("li", { text: character.name + " · verified character" }))) : h("p", { class: "muted small", text: "No verified character published through a website account" }),
            member.charactersTruncated ? h("p", { class: "muted small", text: "Additional characters are not included on this page." }) : null));
        }
        cursor = data.nextCursor; more.hidden = scanAll.hidden = !cursor; retryDelay=1750;rateRetries=0;
        status.textContent = `${plural(shown.size, "Discord member")} shown · checked ${new Date(data.generatedAt).toLocaleString()}. ${data.complete ? "End of this traversal." : "More pages are available."} Discord membership can change while you browse; this is not an atomic roster snapshot.`;
        clearTimeout(expiryTimer);
        const expires = data.traversal && Date.parse(data.traversal.expiresAt);
        expiryTimer = setTimeout(() => clearMembers("This directory view expired. Refresh to read current membership."), Number.isFinite(expires) ? Math.max(0, Math.min(expires - Date.now(), 15 * 60000)) : 5 * 60000);
      } catch (error) {
        if (!live()) return;
        if (error && (error.status === 401 || error.status === 403 || ["cursor_stale", "cursor_expired", "invalid_cursor"].includes(codeOf(error)))) clearMembers();
        if(error?.status===429 && continuous && ++rateRetries<=3){retryDelay=Math.max(1750,Math.min(900000,(error.retryAfterSeconds || 60)*1000));announce("Discord asked this directory to wait. Loading will resume after its retry delay; the existing view is not a complete roster.");}
        else {stopScan();announce(explain(error, "Discord members are unavailable. No empty or complete roster is inferred."));}
      } finally {
        busy = false; if (!disposed) more.disabled = refresh.disabled = false;
        if (continuous && cursor && live()) {
          scanAll.textContent = "Pause loading remaining members";
          scanTimer = setTimeout(() => { scanTimer = null; if (continuous && live()) load(false); }, retryDelay);
        } else if (!cursor) stopScan();
      }
    };
    more.addEventListener("click", () => { stopScan(); load(false); }); refresh.addEventListener("click", () => load(true));
    scanAll.addEventListener("click", () => { if (!live()) return; if (continuous) stopScan(); else if (cursor) { continuous = true; scanAll.textContent = "Pause loading remaining members"; load(false); } });
    const profiles = h("div", { class: "stack" });
    const showProfiles = h("button", { class: "btn small", type: "button", text: "Show Member profiles" }); // CL2-134: crafting offers are in the Workshop
    const ownVisibility = h("div", {class:"stack", "data-directory-visibility":"own"});
    showProfiles.addEventListener("click", async () => { if (!live()) return; showProfiles.disabled = true; try { await communityProfileDirectory(profiles); } finally { if (live()) showProfiles.hidden = true; } });
    add(body, frame("Discord member list", h("a", { class: "btn small", href: "#/community/profile", text: "My profile" }),
      h("p", { class: "muted small", text: "Current holders of an Olympus membership or rank role, read a page at a time. Other members of the Asmongold Discord server are not listed. Eligible members are listed by default. Use the control below to hide your whole row. Member profiles use a separate opt-in. Roles do not prove character membership. Verified characters are shown only for existing website accounts that pass current verification and privacy checks." }),
      ownVisibility, status, list, h("div", { class: "btn-row" }, refresh, more, scanAll), showProfiles, profiles));
    const loadOwnVisibility = async () => {
      try {
        const state = await api("GET", "/api/community/discord-directory/visibility"); if (!live()) return;
        if (!state || typeof state.listed !== "boolean") throw Error("Your directory preference could not be read.");
        clear(ownVisibility);
        const listed = h("input", {type:"checkbox", checked:state.listed, id:"discord-directory-listed"});
        const save = h("button", {type:"button", class:"btn small", text:"Save my listing preference"});
        const note = h("p", {class:"muted small", role:"status", text:state.listed ? "Your row can appear in the Discord member list while you are eligible." : "Your whole row is hidden from the Discord member list."});
        const erasureNote = h("p",{class:"muted small",text:state.erasureNotice || "Account erasure deletes this preference. An eligible Discord account may then appear in the directory; a fresh attended opt-out can hide it again."});
        save.addEventListener("click", async () => {
          if (!live() || save.disabled) return; save.disabled = true;
          try {
            const out = await api("PUT", "/api/community/discord-directory/visibility", {listed:listed.checked}); if (!live()) return;
            if (!out || typeof out.listed !== "boolean") throw Error("The preference outcome is unconfirmed. Reopen the directory before acting again.");
            listed.checked = out.listed; note.textContent = out.listed ? "Your row can appear in the Discord member list while you are eligible." : "Your whole row is hidden from the Discord member list. Earlier reader copies cannot be recalled.";
            await load(true);
          } catch (error) { if (live()) note.textContent = explain(error,"The preference outcome is unconfirmed. Reopen the directory to read it before acting again."); }
          finally { if (live()) save.disabled = false; }
        });
        add(ownVisibility, [h("label", {class:"check"}, listed, " Show my whole row in the Discord member list when I hold an Olympus membership or rank role"), note, erasureNote, save]);
      } catch (error) { if (live()) { clear(ownVisibility); add(ownVisibility, h("p", {class:"muted small", text:explain(error,"Your Discord member list preference is unavailable.")})); } }
    };
    loadOwnVisibility();
    await load(true);
  }
  async function communityProfileDirectory(body) {
    const list = h("div", { class: "stack" });
    const more = h("button", { class: "btn small", type: "button", text: "Show more", hidden: true });
    const status = h("p", { class: "muted small", role: "status", text: "Loading…" }); // CL2-103: announced
    let cursor = null;
    const load = async (restart) => {
      if (restart) { clear(list); cursor = null; }
      more.disabled = true;
      try {
        const data = await api("GET", "/api/community/directory" + (cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""));
        for (const m of data.members) list.appendChild(memberCard(m));
        cursor = data.nextCursor;
        more.hidden = !cursor;
        status.textContent = data.counts.listed ? `${plural(data.counts.listed, "listed profile")}${list.firstChild ? "" : "; none to show"}` : can("confirmedGuildData") ? "No profiles are listed yet. To list yours, open My profile and tick the box." : "No profiles are listed yet.";
      } catch (e) {
        if (codeOf(e) === "cursor_stale") { toast(COMMUNITY_ERRORS.cursor_stale); return load(true); }
        readFailureLine(status, e, "Member profiles could not be read.", () => load(!cursor));
        if (e && (e.status === 403 || e.status === 503)) refreshCommunity();
      } finally { more.disabled = false; }
    };
    more.addEventListener("click", () => load(false));
    add(body, [
      frame("Member profiles", h("a", { class: "btn small", href: "#/community/profile", text: "My profile" }),
        sourceStrip("Member opt-in profiles", "Profile and roster verification times are not supplied here; this is not a live roster"),
        h("p", { class: "muted small", text: "Detailed profiles published by members who opted in. Qualified Community readers see their display names. A name marked confirmed is one the officers' roster export has confirmed on that account; the rest are labels members gave themselves." }),
        status, list, h("div", { class: "btn-row" }, more)),
      // CL2-134 (Evergreen 12 Nov 2026): crafting offers live in the Workshop only.
      feat("crafting") ? h("p", { class: "muted small" }, "Looking for a crafter? ", h("a", { href: "#/community/workshop", text: "Open the Crafters & Artisans Workshop" }), ".") : null,
    ]);
    await load(true);
  }
  function workshopCard(row) {
    const target = row.commission?.mode === "manual_in_game" && row.commission.source === "keeper" && typeof row.commission.character === "string" ? row.commission.character : null;
    const request = target ? `Hello ${target}, I found your Olympus Workshop listing. Could we arrange ${row.recipe || profLabel(row.profession)}? Please confirm materials, price/tip and timing before we trade.` : "";
    return h("article", { class: "card craft" },
      h("div", { class: "card-head" }, profIcon(row.profession), h("h3", { text: row.recipe || profLabel(row.profession) })),
      h("p", { class: "muted small", text: `${row.crafter.displayName || "A listed member"} · ${profLabel(row.profession)} · ${row.skill === null ? "skill not supplied" : "self-reported skill " + row.skill}` }),
      h("p", { class: "muted small", text: `Listing updated ${fmtShort(Math.floor(Date.parse(row.updatedAt) / 1000))}` }),
      h("p", { class: "small", text: row.recipe === null ? "Member-supplied profession listing." : "Member-supplied recipe; ownership and rarity are not verified by the website." }),
      target ? h("details", { class: "workshop-commission" }, h("summary", { text: `Arrange a commission with ${target}` }),
        h("p", { class: "small", text: "This main currently matches the keeper's membership proof. Contact them in game and agree the craft yourself. Nothing is sent by this website." }),
        h("label", { class: "field" }, h("span", { class: "lab small", text: "Request text to copy and edit" }), h("textarea", { readonly: true, rows: "5", value: request, "aria-label": "Commission request text" })))
        : h("p", { class: "small", text: "No currently proven in-game contact on this listing." }));
  }
  function craftingPanel(workshop = false) {
    const q = h("input", { type: "search", maxlength: "60", placeholder: "a recipe name (two letters or more)", "aria-label": "Recipe" });
    const prof = professionSelect(COMMUNITY_PROFESSIONS, "", "Any profession");
    const mode = selectOf([{ key: "recipes", label: "Recipes & commissions" }, { key: "professions", label: "Profession directory" }], "recipes", { placeholder: null }); // CL2-146: no empty choice
    const results = h("div", { class: "stack" });
    const status = h("p", { class: "muted small" });
    const more = h("button", { class: "btn small", type: "button", text: "Show more", hidden: true });
    let cursor = null;
    let cursorFor = "", generation = 0; // .100 (F6): the query the continuation cursor belongs to; .104 (F100-3): a reply to a superseded search is discarded
    const filtersNow = () => [workshop ? `browse=1&mode=${mode.value === "professions" ? "professions" : "recipes"}` : "", !q.disabled && q.value.trim() ? `q=${encodeURIComponent(q.value.trim())}` : "", prof.value ? `profession=${encodeURIComponent(prof.value)}` : ""].filter(Boolean).join("&");
    const search = async (restart) => {
      const filters = filtersNow();
      if (!restart && cursor && filters !== cursorFor) { toast("The filters changed; the search starts again."); return search(true); } // never an old cursor under new filters
      if (restart) { clear(results); cursor = null; }
      const gen = ++generation; // .107 (group 5): advanced BEFORE the empty-query return too: a late reply to an earlier search writes nothing after the filters were emptied
      if (!filters) { status.textContent = COMMUNITY_ERRORS.invalid_query; if (restart) { cursorFor = ""; more.hidden = true; } more.disabled = false; return; }
      const params = [filters, cursor ? `cursor=${encodeURIComponent(cursor)}` : ""].filter(Boolean);
      more.disabled = true;
      try {
        const data = await api("GET", `/api/community/crafting?${params.join("&")}`);
        if (gen !== generation) return; // a newer search (or continuation) replaced this one: its cards belong to a query that is gone
        if (workshop && (!data.workshop || data.workshop.version !== 1 || data.workshop.mode !== mode.value || !Array.isArray(data.results))) throw new ApiError(200, { error: "unreadable_answer" });
        cursorFor = filters;
        for (const r of data.results) results.appendChild(workshop ? workshopCard(r) : h("div", { class: "card craft" }, h("div", { class: "card-head" }, profIcon(r.profession), h("h3", { text: r.recipe })), h("p", { class: "muted small", text: `${profLabel(r.profession)} · offered by ${r.crafter.displayName || "a member"} · updated ${fmtShort(Math.floor(Date.parse(r.updatedAt) / 1000))}` })));
        cursor = data.nextCursor;
        more.hidden = !cursor;
        status.textContent = results.firstChild ? (workshop ? "Member opt-ins only. Listings are not a live recipe scan." : "") : workshop && mode.value === "professions" ? "No profession listing matches." : "No offer matches.";
      } catch (e) {
        if (gen !== generation) return;
        if (codeOf(e) === "cursor_stale") { toast(COMMUNITY_ERRORS.cursor_stale); return search(true); }
        status.textContent = explain(e, "The search could not run.");
      } finally { if (gen === generation) more.disabled = false; }
    };
    more.addEventListener("click", () => search(false));
    const form = h("form", { class: "filters", novalidate: true }, workshop ? fieldBox("craft-mode", "Browse", mode) : null, fieldBox("craft-q", "Recipe", q), fieldBox("craft-prof", "Profession", prof), h("div", { class: "btn-row" }, h("button", { class: "btn small", type: "submit", text: "Search" })));
    form.addEventListener("submit", (e) => { e.preventDefault(); search(true); });
    if (workshop) {
      mode.addEventListener("change", () => { q.disabled = mode.value === "professions"; if (q.disabled) q.value = ""; search(true); });
      search(true);
    }
    return frame("Crafting offers", null, h("p", { class: "muted small", text: "What listed members say they can make. Self-reported; arrange the materials and the tip with the crafter." }), form, status, results, h("div", { class: "btn-row" }, more));
  }
  // the profile editor
  async function communityProfile(body) {
    const holder = h("div", { class: "stack" });
    add(body, holder);
    let data;
    try {
      data = await api("GET", "/api/community/profile");
    } catch (e) {
      add(holder, frame("My profile", null, readFailureBox(e, "Your profile could not be read.", () => { if (!body.isConnected) return; clear(body); communityProfile(body); })));
      if (e && (e.status === 403 || e.status === 503)) refreshCommunity();
      return;
    }
    const redraw = (fresh) => { clear(holder); holder.appendChild(profileForm(fresh.profile, fresh.limits || data.limits, redraw)); };
    holder.appendChild(profileForm(data.profile, data.limits, redraw));
  }
  function profileForm(p, limits, redraw) {
    const owner = S.user, route = currentRoute(), actor = decisionActorRevision;
    const listed = h("input", { type: "checkbox", checked: p.listed });
    const main = h("input", { type: "text", maxlength: String(limits.nameMax), value: p.main ? p.main.name : "", placeholder: "First Last" });
    const raidRole = selectOf(Object.keys(RAID_ROLE_LABELS).map((k) => ({ key: k, label: RAID_ROLE_LABELS[k] })), p.raidRole ? p.raidRole.value : "", { placeholder: "No raid role" });
    const describe = (control, field) => { control.setAttribute("aria-describedby", "err-profile-" + field); return control; };
    const group = (field, ...content) => h("div", { class: "field", "data-field": field }, content,
      h("span", { class: "err", id: "err-profile-" + field, hidden: true }));
    const rows = (items, make, max, addLabel, what = "row") => {
      const box = h("div", { class: "stack rows" });
      const addBtn = h("button", { class: "btn small", type: "button", text: addLabel });
      const put = (item) => {
        const row = h("div", { class: "btn-row row" });
        add(row, [make(item, row), h("button", { class: "btn small", type: "button", text: "Remove", "aria-label": `Remove this ${what}`, onclick: () => { row.remove(); addBtn.hidden = box.children.length >= max; markDirty(); } })]);
        box.appendChild(row);
        addBtn.hidden = box.children.length >= max;
      };
      for (const it of items) put(it);
      addBtn.addEventListener("click", () => { put(null); markDirty(); });
      addBtn.hidden = box.children.length >= max;
      return { box, addBtn };
    };
    const professions = rows(p.professions, (it, row) => {
      row.dataset.kind = "profession";
      return [describe(professionSelect(COMMUNITY_PROFESSIONS, it ? it.name : "", "Profession…", { "aria-label": "Profession" }), "professions"),
        describe(h("input", { type: "number", min: "0", max: String(limits.skillMax), value: it && it.skill !== null && it.skill !== undefined ? String(it.skill) : "", placeholder: "skill", "aria-label": "Skill level" }), "professions")];
    }, limits.maxProfessions, "Add a profession", "profession");
    const alts = rows(p.alts, (it, row) => {
      row.dataset.kind = "alt";
      return [describe(h("input", { type: "text", maxlength: String(limits.nameMax), value: it ? it.name : "", placeholder: "First Last", "aria-label": "Alt name" }), "alts"), it ? altBadge(it) : null];
    }, limits.maxAlts, "Add an alt", "alt");
    const crafts = feat("crafting") ? rows(p.crafts, (it, row) => {
      row.dataset.kind = "craft";
      return [describe(professionSelect(COMMUNITY_PROFESSIONS, it ? it.profession : "", "Profession…", { "aria-label": "Offer profession" }), "crafts"),
        describe(h("input", { type: "text", maxlength: String(limits.recipeMax), value: it ? it.recipe : "", placeholder: "recipe", "aria-label": "Recipe" }), "crafts")];
    }, limits.maxCrafts, "Add an offer", "offer") : null;
    const err = errorLine(""); err.hidden = true; err.setAttribute("tabindex", "-1");
    const notice = h("div", { role: "status", tabindex: "-1", hidden: true });
    const save = h("button", { class: "btn", type: "submit", text: "Save" });
    const dirtyMark = h("span", { class: "badge warn", text: "unsaved", hidden: true });
    function markDirty() { setDirty("community-profile", true, dirtyMark); }
    const form = h("form", { class: "stack", novalidate: true },
      noticeBox("info", "icon-friends",
        h("p", null, h("strong", { text: "Who sees this?" }), " Qualified Community readers, including guild members and site administrators, see your display name and a random reference. Your Discord ID stays private. Officers may confirm or reject a claimed alt."),
        h("p", null, `Your detailed profile${crafts ? " and Workshop offers" : ""} appear while the box is ticked and you stay roster-confirmed. Unticking it keeps your saved details in My profile.`),
        h("p", null, "Your whole row in the Discord member list has a separate control. ", h("a", { href: "#/community/directory", text: "Manage my Discord member list visibility" })),
        h("p", { text: "Your recruitment application has its own voting-board choices, including a separate choice for your picture." })),
      group("listed", h("label", { class: "check" }, describe(listed, "listed"), " Show my detailed profile in Member profiles")),
      fieldBox("main", "Main character", main, { hint: `${limits.nameMin}–${limits.nameMax} letters, as "First Last". It is marked confirmed when it matches a character verified on your account; a name verified on another account is refused.` }),
      p.main ? h("p", { class: "small" }, "Saved main: ", h("b", { text: p.main.name }), " ", proofBadge(p.main.source)) : null,
      fieldBox("raid-role", "Raid role", raidRole),
      group("professions", h("span", { class: "lab", text: `Professions (two primary plus Cooking, Fishing and First Aid; skill up to ${limits.skillMax} if you like)` }), professions.box, professions.addBtn),
      group("alts", h("span", { class: "lab", text: `Alts you claim (up to ${limits.maxAlts}; labels until an officer confirms them)` }), alts.box, alts.addBtn),
      crafts ? group("crafts", h("span", { class: "lab", text: `Crafting offers (up to ${limits.maxCrafts}; each recipe once)` }), crafts.box, crafts.addBtn) : null,
      h("div", { class: "savebar" }, h("div", { class: "stack" }, h("div", { class: "btn-row" }, save, dirtyMark), notice, err)));
    const live = () => S.user === owner && decisionActorRevision === actor && S.signedIn && !S.denied && currentRoute() === route && app.contains(form);
    form.addEventListener("input", markDirty);
    form.addEventListener("change", markDirty);
    const fieldNames = { listed: "listed", main: "main", raidRole: "raid-role", "raid-role": "raid-role", professions: "professions", alts: "alts", crafts: "crafts" };
    const refusalFields = { invalid_listed: "listed", invalid_main: "main", invalid_raid_role: "raid-role", invalid_professions: "professions", invalid_alts: "alts", invalid_crafts: "crafts" };
    const namedError = box => [...box.children].find(node => node.classList.contains("err"));
    const controlFor = box => box?.querySelector("input, select, textarea");
    const refusalField = (error) => {
      const field = error.data?.field, code = codeOf(error);
      if (typeof field === "string" && Object.hasOwn(fieldNames, field)) return fieldNames[field];
      if (Object.hasOwn(refusalFields, code)) return refusalFields[code];
      if (code === "name_conflict" && Array.isArray(error.data?.names)) {
        const normalize = name => name.normalize("NFC").replace(/\s+/gu, " ").trim().replace(/[A-Z]/g, letter => letter.toLowerCase());
        const names = new Set(error.data.names.filter(name => typeof name === "string").map(normalize));
        if (names.has(normalize(main.value))) return "main";
        if ([...alts.box.children].some(row => names.has(normalize(row.children[0].value)))) return "alts";
      }
    };
    function clearRefusal() {
      const box = form.querySelector(".invalid");
      if (box) {
        box.classList.remove("invalid");
        controlFor(box)?.setAttribute("aria-invalid", "false");
        const message = namedError(box);
        message.hidden = true; message.textContent = "";
      }
      err.hidden = true; err.textContent = "";
      notice.hidden = true; clear(notice);
    }
    function showSaveError(message, field) {
      const box = field && form.querySelector(`[data-field="${field}"]`);
      if (controlFor(box)) {
        namedError(box).setAttribute("role", "alert");
        showFieldError(form, field, message);
      } else {
        err.textContent = message; err.hidden = false; err.focus({ preventScroll: true });
      }
    }
    function showNotice(content) {
      clear(notice); notice.appendChild(content); notice.hidden = false; notice.focus({ preventScroll: true });
    }
    function showCurrentProfile(fresh, explanation) {
      p.revision = fresh.revision;
      showNotice(noticeBox("warn", "icon-warning",
        h("p", null, h("strong", { text: explanation }), " Nothing was saved. Your draft is kept in this form. The current version has ", h("b", { text: fresh.main ? fresh.main.name : "no main" }), `, is ${fresh.listed ? "shown in Member profiles" : "hidden from Member profiles"}, and has ${plural((fresh.alts || []).length, "alt")} and ${plural((fresh.professions || []).length, "profession")}. Save again to apply your draft over it, or discard the draft and see the current version.`),
        h("div", { class: "btn-row" }, h("button", { class: "btn small", type: "button", text: "Reload and discard my draft", onclick: () => { if (live()) { setDirty("community-profile", false, dirtyMark); redraw({ profile: fresh, limits }); } } }))));
    }
    const collect = () => {
      const body = { revision: p.revision, listed: listed.checked, main: main.value.trim() ? main.value.trim() : null, raidRole: raidRole.value || null };
      body.professions = [...professions.box.children].map((row) => { const [sel, skill] = row.children; return { name: sel.value, skill: skill.value === "" ? null : Number(skill.value) }; }).filter((x) => x.name);
      body.alts = [...alts.box.children].map((row) => row.children[0].value.trim()).filter(Boolean);
      if (crafts) body.crafts = [...crafts.box.children].map((row) => { const [sel, recipe] = row.children; return { profession: sel.value, recipe: recipe.value.trim() }; }).filter((x) => x.profession && x.recipe);
      return body;
    };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!live()) return;
      clearRefusal();
      save.disabled = true;
      try {
        const out = await api("PUT", "/api/community/profile", collect(), { live });
        if (!live()) return;
        if (!out || !out.profile) throw new ApiError(200, { error: "unreadable_answer" }); // .104 (F100-1): no receipt, nothing marked saved
        setDirty("community-profile", false, dirtyMark);
        toast(out.unchanged ? "Nothing had changed." : "Saved.", "good");
        redraw({ profile: out.profile, limits }, limits, redraw);
      } catch (ex) {
        if (!live()) return;
        const code = codeOf(ex);
        if (code === "directory_full" && ex.data && ex.data.saved && ex.data.profile) {
          setDirty("community-profile", false, dirtyMark);
          toast("Saved. Your detailed profile stays hidden from Member profiles.", "");
          redraw({ profile: ex.data.profile, limits }, limits, redraw);
          return;
        }
        if (uncertain(ex)) {
          // .104 (F100-1): the answer was lost: re-read the current version; the draft stays in the form and the next Save applies it over whatever is current
          try {
            const fresh = await api("GET", "/api/community/profile", undefined, { live });
            if (!live()) return;
            p.revision = fresh.profile.revision;
            showNotice(noticeBox("warn", "icon-warning", h("p", null, h("strong", { text: "The answer was lost. " }), "Your profile was re-read: the current version is ", h("b", { text: fresh.profile.main ? fresh.profile.main.name : "no main" }), `, ${fresh.profile.listed ? "shown in Member profiles" : "hidden from Member profiles"}. Your draft is kept in this form; if the current version already shows it, nothing more is needed; otherwise Save again applies it.`)));
          } catch { if (live()) showSaveError("The answer was lost and the profile could not be re-read. Your draft is kept in this form. Reload the page to see the current version."); }
          return;
        }
        if (code === "stale_revision" && ex.data && ex.data.profile) {
          // .100 (F4): the Worker answered with the current row; the draft stays in the form, the next Save applies it over that version deliberately
          showCurrentProfile(ex.data.profile, "Your profile changed elsewhere since this page loaded.");
          return;
        }
        if (code === "conflict") {
          try {
            const fresh = await api("GET", "/api/community/profile", undefined, { live });
            if (live()) showCurrentProfile(fresh.profile, "The officers' record of one of these character names changed while you were saving.");
          } catch { if (live()) showSaveError("The character record changed while you were saving. Your draft is kept in this form. Reload the page to see the current version."); }
          return;
        }
        showSaveError(explain(ex, "The profile could not be saved."), refusalField(ex));
        if (ex && (ex.status === 403 || ex.status === 503)) refreshCommunity({ live });
      } finally {
        if (live()) save.disabled = false;
      }
    });
    return frame("My profile", h("span", { class: "badge " + (p.listed ? "green" : "muted"), text: p.listed ? "Shown in Member profiles" : "Hidden from Member profiles" }), form);
  }

  // ---------------------------------------------------------------- community (.96): the calendar with answers and own attendance, the own trial, the own dues
  // The member surfaces of the calendar (community-events.ts), the trial (community-trials.ts) and the contribution
  // ledger (community-contributions-api.ts), read and written through the real API only; every refusal is shown in words
  // with the fresh state the Worker returns; nothing here changes a role, a rank or a membership.
  const RSVP_LABELS = { yes: "Yes", tentative: "Tentative", no: "No" };
  const DECISION_WORDS = { accepted: "accepted", bench: "on the bench", declined: "declined" }; // stage 2 (15 Oct 2026): the organizer's roster decision
  const EVIDENCE_WORDS = { complete: "records complete", partial: "records partial", stale: "records out of date", unavailable: "records not attested" };
  const SOURCE_WORDS = { officer_manual: "entered by an officer", mail: "in-game mail", bank_log: "guild bank log" };
  const ATTENDANCE_WORDS = { present: "present", absent: "absent", excused: "excused", unknown: "unknown" }; // .106: an explicit "unknown" is a record; the blank choice reads "not recorded"
  const REASON_WORDS = { late: "arrived late", left_early: "left early" };
  const TRIAL_WORDS = { active: "active", extended: "extended", passed: "passed", ended: "ended" };
  const TRIAL_REASONS = { review_passed: "the review passed", withdrew: "you withdrew", inactive: "inactivity", staff_decision: "an officer's decision" };
  const ACK_WORDS = { stale: "The ledger changed since this page loaded; it has been reloaded.", already_recorded: "That was already acknowledged.", not_applicable: "That week does not call for an acknowledgement right now.", facts_stale: "The week's records changed; the page has been reloaded." };
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const TRIAL_ABOUT = "A trial is the officers' review period for a new member: they look at activity and conduct by the review date and record the outcome here. Nothing on this page changes a role or a rank by itself; an officer does that in the game and in Discord. A concluded trial stays visible for thirty days.";
  const sec = (iso) => (iso ? Math.floor(Date.parse(iso) / 1000) : 0);
  const isoOf = (s) => new Date(s * 1000).toISOString();
  /** Copper as the game shows it: 12345 → "1g 23s 45c", zero parts left out. */
  function gold(copper) {
    const c = Math.max(0, Math.floor(Number(copper) || 0));
    const g = Math.floor(c / 10000), s = Math.floor((c % 10000) / 100), cp = c % 100;
    const parts = [];
    if (g) parts.push(`${g}g`);
    if (s) parts.push(`${s}s`);
    if (cp || !parts.length) parts.push(`${cp}c`);
    return parts.join(" ");
  }
  const eventHref = (id) => `#/community/calendar/${encodeURIComponent(id)}`;
  const offerExpired374 = offer => offer.expired || (offer.deadline > 0 && offer.deadline <= nowSec());
  const seatDeadline374 = offer => offer.deadline > 0 ? fmtDateTime(offer.deadline) : "Held until the leader releases it";
  function seatState374(e) {
    if (!e.mine || e.mine.changedSinceRsvp || e.mine.status === "no" || e.status !== "scheduled") return "";
    if (e.myOffer) return offerExpired374(e.myOffer) ? "Offer expired · moving to standby" : "Seat offered · waiting for your confirmation";
    if (e.mine.decision === "accepted") return e.mine.status === "yes" ? "Seat confirmed" : "Accepted tentative";
    return DECISION_WORDS[e.mine.decision] || (e.isRaid ? "Waiting for the raid leader" : "");
  }
  // ---------- the calendar ----------
  function copyEventLink393(e) {
    if (e.scheduleOnly || e.status !== "scheduled" || typeof e.id !== "string" ||
        !/^[A-Za-z0-9_-]{22}$/.test(e.id) || sec(e.startsAt) + e.durationMin * 60 <= nowSec()) return null;
    const href = location.origin + "/?to=" + encodeURIComponent("community/calendar/" + e.id);
    const status = h("span", {role:"status"});
    const copy = h("button", {class:"btn small", type:"button", text:"Copy event link",
      title:"Share the Olympus date. Members still sign in to see the roster.",
      onclick:async () => {
        try {
          await navigator.clipboard.writeText(href);
          status.textContent = "Event link copied.";
        } catch {
          const input = h("input", {type:"text", value:href, readonly:true, "aria-label":"Event link"});
          clear(status);
          add(status, ["Copy this link ", input]);
          input.focus();
          input.select();
        }
      }});
    return [copy, status];
  }
  function discordEventLink(e) {
    // A scheduled event is separate from a raid's announcement channel and from an Olympus RSVP.
    const href = e.discordEventUrl;
    if (e.scheduleOnly || e.status !== "scheduled" || sec(e.startsAt) + e.durationMin * 60 <= nowSec() ||
        typeof href !== "string" || !/^https:\/\/discord\.com\/events\/1578862258392408185\/[1-9]\d{16,19}$/.test(href)) return null;
    return h("a", { class: "btn small event-discord", href, target: "_blank", rel: "noopener noreferrer",
      title: "Opens the Discord event in a new tab. Your Olympus RSVP is separate." }, signInIcon(), "Follow in Discord");
  }
  const eventAccent = symbol => h("span", { class: "event-accent", "aria-hidden": "true", "data-symbol": symbol });
  function eventDetails(e) {
    if (!e.details) return null;
    const plain = () => h("p", { class: "details", text: e.details });
    if (e.isRaid || !e.details.includes("\n")) return plain();
    // Decorate recognizable activities only. Keep the organizer's words, line breaks and own emoji intact.
    const lines = e.details.split("\n");
    const symbols = lines.map(line => {
      if (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(line)) return "";
      if (/\btransmog(?:rification)?\b/i.test(line)) return "🎭";
      if (/\b(?:pvp|duels?|battlegrounds?)\b/i.test(line)) return "⚔️";
      if (/\b(?:simon says|mini[- ]?games?|trivia)\b/i.test(line)) return "🎮";
      if (/\b(?:anacronos|dragons?|world boss)\b/i.test(line)) return "🐉";
      return "";
    });
    if (!symbols.some(Boolean)) return plain();
    return h("p", { class: "details event-itinerary" }, lines.map((line, i) => [
      i ? "\n" : "", h("span", { class: "event-line" }, symbols[i] && eventAccent(symbols[i]), h("span", { text: line })),
    ]));
  }
  function raidFacts381(e) {
    const m = e.raidMeta || {}, guild = "https://discord.com/channels/1578862258392408185/";
    const discord = (path, id, label) => /^[1-9]\d{16,19}$/.test(id || "") && label
      ? h("a", { href: path + id, target: "_blank", rel: "noopener noreferrer", text: label }) : label;
    const person = (id, label) => discord("https://discord.com/users/", id, label);
    const pair = (label, value) => h("div", null, h("dt", { text:label }), h("dd", null, value));
    return [
      h("dl", { class:"rc-facts381" },
        pair("Created by", person(m.creatorId, m.creator || e.organizer.displayName)),
        pair("Raid leader", person(m.leaderId, m.leader) || (e.raidMeta ? "Unavailable" : e.organizer.displayName)),
        pair("Meeting room", discord(guild, m.channelId, m.channel) || "Unassigned"),
        pair("Discord destination", discord(guild, m.postId, m.post) || "Unrecorded"),
        pair("Created in", m.source || "Unrecorded")),
      h("nav", { class:"rc-links381", "aria-label":"Raid links" },
        h("a", { href:eventHref(e.id) + "/roster", text:"Roster & groups" }),
        h("a", { href:"#/community/raid-planner/" + encodeURIComponent(e.id), text:"Raid planner" }),
        h("a", { href:guild + (/^[1-9]\d{16,19}$/.test(m.postId || "") ? m.postId : "1578862259348832438"),
          target:"_blank", rel:"noopener noreferrer", text:"Open Discord channel ↗" })),
    ];
  }
  function eventCard(e, link) {
    const replies = e.counts.currentReplies ?? e.counts;
    const start = sec(e.startsAt);
    const follow = discordEventLink(e);
    const moved = e.mine?.changedSinceRsvp && e.isRaid;
    const open = e.status === "scheduled" && start > nowSec() && sec(e.signupClosesAt) > nowSec();
    const moveNote = moved ? open ? "The raid moved. RSVP again for this time, even if your answer is the same." :
      "Your reply was for the previous raid time." : "The start time changed. Check your answer.";
    const mine = e.mine ? h("span", { class: "badge " + (moved ? "warn" : e.mine.status === "yes" ? "green" : e.mine.status === "no" ? "muted" : "warn"), text: (moved ? "Previous reply · " : "you: ") + (RSVP_LABELS[e.mine.status] || e.mine.status) }) : null;
    const head = h("div", { class: "card-head" }, icon("icon-clock"), h("h3", null, link ? h("a", { href: eventHref(e.id), text: e.title }) : e.title),
      e.status === "cancelled" ? h("span", { class: "badge red", text: "cancelled" }) : null, mine, e.canManage ? h("span", { class: "badge", text: "you organize this" }) : null, link && follow);
    const kv = h("dl", { class: "kv" },
      h("dt", { text: "When" }), h("dd", { text: `${fmtDateTime(start)} · ${serverLabel394(start)} · ${plural(e.durationMin, "minute")}` }),
      e.signupClosesAt && e.signupClosesAt !== e.startsAt ? [h("dt", { text: "Signup deadline" }), h("dd", { text: fmtDateTime(sec(e.signupClosesAt)) })] : null,
      h("dt", null, eventAccent("👤"), "Created by"), h("dd", { text: e.organizer.displayName }),
      h("dt", { text: "Answers" }), h("dd", { text: `${replies.yes} yes${!e.openInterest && e.capacity ? ` of ${e.capacity} places` : ""}, ${replies.tentative} tentative, ${replies.no} no · ${e.counts.accepted || 0} accepted${e.capacity ? ` of ${e.capacity}` : ""} · tanks ${replies.byRole.tank}, healers ${replies.byRole.healer}, damage ${replies.byRole.damage}${replies.earlier ? ` · ${replies.earlier} before time change` : ""}` }),
      e.status === "scheduled" && start > nowSec() ? [h("dt", { text: "Open places" }), h("dd", { text: e.capacity === null ? "No fixed capacity" :
        (e.openInterest ? "Leader selects seats" : plural(Math.max(0, e.capacity - e.counts.yes), "signup place")) + " · " + plural(Math.max(0, e.capacity - (e.counts.accepted || 0)), "unassigned roster place") })] : null,
      seatState374(e) ? [h("dt", { text: "Roster" }), h("dd", { text: seatState374(e) })] : null,
      e.roleTargets ? [h("dt", { text: "Wanted" }), h("dd", { text: `${e.roleTargets.tank} tanks, ${e.roleTargets.healer} healers, ${e.roleTargets.damage} damage` })] : null,
      e.mine && e.mine.changedSinceRsvp ? [h("dt", { text: "Note" }), h("dd", { text: moveNote })] : null,
      e.myAttendance ? [h("dt", { text: "Attendance" }), h("dd", { text: `${ATTENDANCE_WORDS[e.myAttendance.state] || e.myAttendance.state}${e.myAttendance.reasonCode ? ` (${REASON_WORDS[e.myAttendance.reasonCode] || e.myAttendance.reasonCode})` : ""}, recorded ${fmtShort(sec(e.myAttendance.recordedAt))}` })] : null);
    if (!link) {
      const c = e.counts;
      const stat = (label, value) => h("div", null, h("span",{text:label}), h("strong",{text:String(value)}));
      const time = e.isRaid ? fmtDateTime(start) + " – " + DT({ hour:"numeric", minute:"2-digit", timeZoneName:"short" }).format(new Date((start+e.durationMin*60)*1000))
        + " · " + (e.durationMin % 60 === 0 ? plural(e.durationMin / 60, "hour") : plural(e.durationMin, "minute"))
        : fmtDateTime(start)+" · "+plural(e.durationMin,"minute");
      const overview=h("section",{class:e.isRaid?"rp-overview rc-card381":"rp-overview","aria-label":"Event summary"},
        h("div",{class:"rp-meta"},h("strong",null,!e.isRaid && eventAccent("🗓️"), h("time",{datetime:e.startsAt,text:time}),h("small",{class:"block muted",text:serverLabel394(start)})),
          h("span",{text:e.status==="cancelled"?"Cancelled":open?"Signups open":"Signups closed",class:"rp-phase"+(open?" rp-open":"")})),
        e.isRaid ? raidFacts381(e) : h("div",{class:"rp-host event-creator"},eventAccent("👤"),"Created by ",h("strong",{text:e.organizer.displayName})),
        e.signupClosesAt && e.signupClosesAt!==e.startsAt && h("div",{class:"rp-host",text:"Signup deadline "+fmtDateTime(sec(e.signupClosesAt))}),
        h("div", { class: "event-follow" }, follow, copyEventLink393(e),
          follow && h("span", { text: "Following in Discord doesn’t sign you up on Olympus." })),
        !e.isRaid && eventDetails(e),
        h("div",{class:"rp-stats"},stat(e.openInterest?"Available":"Yes replies",replies.yes),stat("Tentative",replies.tentative),stat(e.openInterest?"Unavailable":"No replies",replies.no),
          stat(c.confirmed==null?"Accepted":"Confirmed",String(c.confirmed??c.accepted??0)+(e.capacity?" / "+e.capacity:""))),
        c.waitlisted!=null && h("div",{class:"rp-numbers"},h("span",{text:c.waitlisted+" on officer waitlist"}),
          h("span",{text:c.provisional+(e.openInterest?" provisional seats":" accepted tentative")}),h("span",{text:replies.earlier+" before time change"})),
        h("div",{class:"rp-role-strip"},c.confirmedByRole?"Confirmed by role":"Yes by role",Object.entries(RAID_ROLE_LABELS).map(([key,label])=>
          h("span",null,rrIcon(key),label+" "+(c.confirmedByRole||replies.byRole)[key]+(e.roleTargets?" / "+e.roleTargets[key]:"")))),
        open && e.openInterest ? h("p",{class:"rg-interest"},
          e.capacity==null?null:h("strong",{text:plural(Math.max(0,e.capacity-(c.accepted||0)),"unassigned seat")+" · "}),
          "Your signup tells the raid leader you’re available. Leaders choose the roster regardless of signup order. Confirm your seat when you receive an offer.") :
        open && h("p",{text:(e.capacity===null?"No fixed capacity.":
          plural(Math.max(0,e.capacity-c.yes),"signup place")+" left · "+plural(Math.max(0,e.capacity-(c.accepted||0)),"unassigned seat")+".")+
          (e.isRaid?" Your RSVP records availability. Confirm an offered seat here before its deadline.":" Your RSVP records availability.")}),
        mine && h("div",{class:"rp-own"},mine,seatState374(e)?" "+seatState374(e):"",
          e.mine.changedSinceRsvp?" · "+moveNote:""),
        e.myAttendance && h("p",{class:"rp-response","data-answer":e.myAttendance.state,text:"Your attendance · "+(ATTENDANCE_WORDS[e.myAttendance.state]||e.myAttendance.state)+
          (e.myAttendance.reasonCode?" ("+(REASON_WORDS[e.myAttendance.reasonCode]||e.myAttendance.reasonCode)+")":"")+" · "+fmtShort(sec(e.myAttendance.recordedAt))}),
        e.isRaid && eventDetails(e));
      import("/static/raid-ui357.js").then(ui=>ui.eventArt357(h,overview,e)).catch(()=>{ /* Keep the complete text view. */ });
      return overview;
    }
    return h("div", { class: "card event" }, head, eventDetails(e), kv);
  }
  const attendanceLink399 = () => h("a", { class:"btn small", href:"#/community/raid-attendance", text:"Attendance & no-shows" });
  // A Symbol cannot be mistaken for a calendar ID or a participant reference.
  const practiceRaid400 = Symbol("practice");
  async function raidAttendanceOverview399(body) {
    const user = S.user, context = COM(), route = currentRoute(), revision = decisionActorRevision;
    const live = () => S.signedIn && !S.denied && S.user === user && COM() === context && context.subject?.discordId === user?.id &&
      currentRoute() === route && decisionActorRevision === revision && body.isConnected && can("confirmedGuildData") && feat("events") && feat("attendance");
    const reload = h("button", {type:"button", class:"btn small", text:"Refresh", onclick:load});
    const host = h("div", {class:"history399"});
    add(body,frame("Raid attendance & no-shows",h("div",{class:"btn-row"},
      h("a",{class:"btn small",href:"#/community/raid-planner",text:"Raid planner"}),
      h("a",{class:"btn small",href:"#/community/calendar",text:"Calendar"}),reload),host));
    async function load() {
      if (!live() || reload.disabled) return;
      reload.disabled = true;
      host.replaceChildren(h("p",{role:"status",text:"Reading raid attendance…"}));
      try {
        const {mountAttendance399} = await import("/static/attendance-overview399.js");
        if (!live()) return;
        const sample = await mountAttendance399(host, { h, api, live, eventHref, serverLabel394, fmtShort });
        if (!live() || !can("communityStaff") || sample?.repeatNoShows !== 2) return;
        const preview = h("div");
        const toggle = h("button",{class:"btn small",type:"button","aria-expanded":"false",text:"Practice repeat no-show warning",onclick:()=>{
          if (!live() || !can("communityStaff")) return;
          const open = !preview.firstChild;
          toggle.setAttribute("aria-expanded",String(open));
          toggle.textContent = open ? "Close practice raid" : "Practice repeat no-show warning";
          if (!open) return preview.replaceChildren();
          preview.append(signupsPanel(practiceRaid400,[{...sample,status:"yes",ref:practiceRaid400}],null,{
            canManage:true,isRaid:true,status:"scheduled",startsAt:new Date((nowSec()+3600)*1000).toISOString(),
            counts:{yes:1,tentative:0,no:0},capacity:20
          }));
        }});
        host.prepend(toggle,preview);
      } catch (err) {
        if (!live()) return;
        host.replaceChildren(readFailureBox(err,"Could not load the full attendance history.",load));
        if (err?.status === 403 || err?.status === 503) refreshCommunity({live});
      } finally {
        if (live()) reload.disabled = false;
      }
    }
    await load();
  }
  async function communityCalendar(body) {
    const DAY = 86400;
    let from = nowSec(), to = from + 31 * DAY;
    const list = h("div", { class: "stack" });
    const status = h("p", { class: "muted small", role: "status", text: "Loading…" }); // CL2-103: announced
    const more = h("button", { class: "btn small", type: "button", text: "Show more", hidden: true });
    const range = h("span", { class: "muted small" });
    let cursor = null, generation = 0; // .102 (F96-1): every load is bound to the window it asked for; a reply to a window the viewer has left is discarded
    // Calendar round 5 (owner ruling, 13 Nov 2026): officers schedule events too. The list answers canCreate; the create write proves the role again.
    const scheduleLink = h("a", { class: "btn small", href: "#/community/calendar/new", text: "Schedule an event", hidden: true });
    const scheduleRaid = h("a", { class: "btn small", href: "#/community/calendar/new/raid", text: "Schedule a raid", hidden: true });
    api("GET", "/api/community/raid-schedule?access=1", undefined, {live: () => body.isConnected}).then(access => {
      if (!body.isConnected) return;
      scheduleLink.hidden = !access.canScheduleEvent;
      scheduleRaid.hidden = !access.canScheduleRaid;
      if (feat("attendance") && can("confirmedGuildData") && access.canReviewAttendance === true) scheduleRaid.after(attendanceLink399());
    }).catch(() => {});
    const load = async (restart) => {
      const gen = ++generation;
      const win = { from, to };
      if (restart) { clear(list); cursor = null; }
      more.disabled = true;
      range.textContent = `${fmtShort(win.from)} – ${fmtShort(win.to)}`;
      try {
        const params = cursor ? `cursor=${encodeURIComponent(cursor)}` : `from=${encodeURIComponent(isoOf(win.from))}&to=${encodeURIComponent(isoOf(win.to))}`;
        const data = await api("GET", `/api/community/events?${params}`);
        if (gen !== generation) return; // Earlier or Later was pressed meanwhile: these rows belong to the window that was left
        for (const e of data.events) list.appendChild(eventCard(e, true));
        cursor = data.nextCursor;
        more.hidden = !cursor;
        status.textContent = list.firstChild ? "" : "Nothing is scheduled in this window.";
      } catch (e) {
        if (gen !== generation) return;
        if (codeOf(e) === "cursor_stale") { toast(COMMUNITY_ERRORS.cursor_stale); return load(true); }
        readFailureLine(status, e, "The calendar could not be read.", () => load(!cursor));
        if (e && (e.status === 403 || e.status === 503)) refreshCommunity();
      } finally { if (gen === generation) more.disabled = false; }
    };
    more.addEventListener("click", () => load(false));
    const shift = (d) => { from += d; to += d; load(true); };
    const showWindow = (past) => { const at = nowSec(); from = past ? at - 31 * DAY : at; to = past ? at : at + 31 * DAY; load(true); };
    add(body, frame("Calendar", h("div", { class: "btn-row" }, can("confirmedGuildData") && h("a", { class: "btn small", href: "#/community/raid-teams", text: "Raid teams" }), h("button", { class: "btn small", type: "button", text: "Upcoming events", onclick: () => showWindow(false) }), h("button", { class: "btn small", type: "button", text: "Recent history", onclick: () => showWindow(true) }), h("button", { class: "btn small", type: "button", text: "Earlier", onclick: () => shift(-31 * DAY) }), range, h("button", { class: "btn small", type: "button", text: "Later", onclick: () => shift(31 * DAY) }), scheduleLink, scheduleRaid),
      h("p", { class: "muted small", text: "Guild events as the organizers scheduled them, with the answers of confirmed members. Open an event to answer. Times are shown in your own time zone." }),
      status, list, h("div", { class: "btn-row" }, more)));
    if (feat("attendance")) add(body, myAttendancePanel());
    load(true);
  }
  function myAttendancePanel() {
    const tbody = h("tbody");
    const table = h("div", { class: "table-wrap", hidden: true }, h("table", { class: "data" }, h("thead", null, h("tr", null, h("th", { text: "Event" }), h("th", { text: "When" }), h("th", { text: "Recorded" }))), tbody));
    const status = h("p", { class: "muted small", role: "status", text: "Loading…" }); // CL2-103: announced
    const more = h("button", { class: "btn small", type: "button", text: "Show more", hidden: true });
    let cursor = null;
    const load = async (restart) => {
      if (restart) { clear(tbody); cursor = null; }
      more.disabled = true;
      try {
        const data = await api("GET", "/api/community/attendance/me" + (cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""));
        const hasTeamEntry = data.entries.some(a => Object.hasOwn(a.event, "teamId"));
        const teamLabel = hasTeamEntry ? (await import("/static/raid-teams.js")).personalTeamAttendanceLabel : null;
        for (const a of data.entries) {
          const event = a.event;
          const label = teamLabel && Object.hasOwn(event, "teamId") ? teamLabel(h, event) : h("a", { href: eventHref(event.id), text: event.title });
          const reason = a.reasonCode ? ` (${REASON_WORDS[a.reasonCode] || a.reasonCode})` : "";
          tbody.appendChild(h("tr", null, h("td", { class: "wrap" }, label),
            h("td", { text: fmtDateTime(sec(event.startsAt))+" · "+serverLabel394(sec(event.startsAt)) }),
            h("td", null,h("span",{class:"rp-response","data-answer":a.state,text:(a.noShow ? "No-show" : ATTENDANCE_WORDS[a.state]||a.state)+reason})," · "+fmtShort(sec(a.recordedAt)))));
        }
        cursor = data.nextCursor;
        more.hidden = !cursor;
        table.hidden = !tbody.firstChild;
        status.textContent = tbody.firstChild ? "" : "No attendance has been recorded for you yet.";
      } catch (e) {
        if (codeOf(e) === "cursor_stale") { toast(COMMUNITY_ERRORS.cursor_stale); return load(true); }
        readFailureLine(status, e, "Your attendance record could not be read.", () => load(!cursor));
      } finally { more.disabled = false; }
    };
    more.addEventListener("click", () => load(false));
    load(true);
    return frame("My attendance", null, h("p", { class: "muted small", text: "What the organizers recorded about you after each event. Only you and the organizers see it; it is informational and changes no role." }), status, table, h("div", { class: "btn-row" }, more));
  }
  // A detail read, never a possibly filtered roster or a calendar summary, authorizes one review.
  // Keep its proof in this closure. The Worker rechecks the session and every dependency at the write.
  function cancelledListingControl398(id, data, reload, onDeleted) {
    const event = data.event, user = S.user, account = user?.id, context = COM(), actor = decisionActorRevision;
    const { revision, deleteProof, title, startsAt, durationMin } = event;
    const start = sec(startsAt), end = start + durationMin * 60;
    const eligible = () => S.signedIn && !S.denied && account && S.user === user && user.id === account &&
      user.isAdmin === true && decisionActorRevision === actor && COM() === context && context.subject?.discordId === account &&
      feat("events") && can("communityStaff") && can("confirmedGuildData") && currentRoute() === "community/calendar/" + id &&
      /^[\w-]{22}$/.test(id) && event.id === id && event.status === "cancelled" && event.canDeleteCancelled === true &&
      typeof deleteProof === "string" && deleteProof.length > 0 && event.deleteProof === deleteProof &&
      Number.isSafeInteger(revision) && revision > 0 && event.revision === revision && title && event.title === title &&
      Number.isSafeInteger(durationMin) && durationMin > 0 && event.durationMin === durationMin &&
      start > 0 && end < nowSec() && event.startsAt === startsAt && !event.mine && !event.myAttendance && !event.myOffer &&
      data.signups?.length === 0 && !data.nextCursor && !data.groupSeats?.length &&
      ["yes","no","tentative","accepted"].every(k => event.counts?.[k] === 0);
    if (!eligible()) return null;
    const open = h("button", { type: "button", class: "btn danger", text: "Delete cancelled listing" });
    const status = h("p", { role: "status", class: "small", text: "Only site administrators can permanently remove this empty listing." });
    const panel = h("section", { class: "panel delete-listing398", "aria-label": "Calendar administration" }, status, open);
    const live = () => panel.isConnected && app.contains(panel) && eligible();
    let used = false, reviewing = false;
    function requireRead(message) {
      open.remove();
      status.textContent = message;
      const read = h("button", { class: "btn", type: "button", text: "Check current listing", onclick: () => {
        if (read.disabled || !live()) return;
        read.disabled = true;
        reload();
      } });
      panel.appendChild(read);
      read.focus();
    }
    open.addEventListener("click", () => {
      if (used || reviewing || !live()) return;
      reviewing = true;
      const titleNode = h("h2", { tabindex: "-1", text: "Delete cancelled listing?" });
      const warning = h("p", { class: "delete-warning398", text: "Deletion is permanent. You cannot restore this listing. Check the event ID and both times before continuing." });
      const input = h("input", { type: "text", autocomplete: "off", spellcheck: "false" });
      const cancel = h("button", { type: "button", class: "btn", text: "Cancel" });
      const confirm = h("button", { type: "button", class: "btn danger", text: "Delete permanently", disabled: true });
      const details = [
        ["Event ID", h("code", { text: id })], ["Status", "Cancelled"],
        ["Starts", serverDate394.format(new Date(start * 1000))], ["Ends", serverDate394.format(new Date(end * 1000))],
        ["Duration", durationMin + " minutes"], ["Signups", "0 records"], ["Attendance", "0 records"]
      ];
      const d = dialog(h("div", { class: "delete-review398" }, titleNode, warning,
        h("h3", { text: title }), h("p", { class: "muted small", text: "Server time · America/Chicago" }),
        h("dl", { class: "kv" }, details.map(([label, value]) => [h("dt", { text: label }), h("dd", null, value)])),
        h("label", { class: "field" }, h("span", { class: "lab", text: "Type DELETE to confirm" }), input),
        h("div", { class: "btn-row" }, cancel, confirm)), { description: warning, initialFocus: titleNode });
      // Keep the warning and event visible above the fold in a scrolling review.
      if (d.open && d.scrollHeight <= d.clientHeight) cancel.focus();
      const stop = () => { if (d.open) d.close(); };
      const observer = new MutationObserver(() => { if (!live()) stop(); });
      observer.observe(app, { childList: true, subtree: true });
      window.addEventListener("hashchange", stop);
      window.addEventListener("pagehide", stop);
      d.addEventListener("close", () => {
        reviewing = false;
        observer.disconnect();
        window.removeEventListener("hashchange", stop);
        window.removeEventListener("pagehide", stop);
      }, { once: true });
      cancel.addEventListener("click", stop);
      input.addEventListener("input", () => { confirm.disabled = used || input.value !== "DELETE" || !live(); });
      confirm.addEventListener("click", async () => {
        if (!d.open || !d.isConnected || used || confirm.disabled || input.value !== "DELETE") return;
        if (!live()) { stop(); return; }
        used = true;
        confirm.disabled = open.disabled = true;
        stop();
        status.textContent = "Deleting cancelled listing…";
        try {
          const result = await api("POST", "/api/community/events/cancel",
            { action: "deleteCancelled", eventId: id, revision, confirm: "DELETE", proof: deleteProof }, { live });
          if (!live()) return;
          if (result?.deleted === true && result.eventId === id) { onDeleted(); return; }
        } catch (err) {
          if (!live()) return;
          if (!uncertain(err)) {
            const reason = codeOf(err);
            requireRead(reason === "revision_conflict" ? "The listing changed. Check the current listing and review the new details." :
              reason === "deletion_held" ? "This listing changed or has protected records. Check its current status." :
              reason === "event_not_found" ? "This listing no longer exists. Check the calendar for current events." :
              reason === "admin_required" ? "A current roster-confirmed administrator account is required. Check your access." :
              "Deletion was refused. Check the current listing and your access before starting another review.");
            return;
          }
        }
        requireRead("Deletion could not be confirmed. Check the current listing to see whether it was removed. Nothing will be sent again automatically.");
      });
    });
    return panel;
  }

  async function communityEvent(body, id, openRoster = false) {
    const holder = h("div", { class: "stack" });
    add(body, holder);
    const back = () => h("div",{class:"btn-row"},h("a", { class: "btn small", href: "#/community/raid-planner", text: "Raid planner" }),
      h("a",{class:"btn small",href:"#/community/calendar",text:"Calendar"}));
    const fail = (e) => {
      clear(holder);
      holder.appendChild(frame("Event", back(), readFailureBox(e, "The event could not be read.", () => { if (!body.isConnected) return; clear(body); communityEvent(body, id, openRoster); })));
      if (e && (e.status === 403 || e.status === 503)) refreshCommunity();
    };
    const draw = (data, message) => {
      clear(holder);
      const e = data.event;
      if (!e) { holder.appendChild(frame("Event", back(), noticeBox("warn", "icon-warning", h("p", { text: data.hydration === "too_large" ? COMMUNITY_ERRORS.events_too_large : "This event could not be read right now." })))); return; }
      if (message) holder.appendChild(noticeBox("warn", "icon-warning", h("p", { text: message })));
      let card = eventCard(e, false);
      const eventTitle = h("h2",{text:e.title});
      holder.appendChild(frame(eventTitle, h("div", { class: "btn-row" }, back(),
        e.canManage || e.canEdit ? h("a", { class: "btn small", href: `${eventHref(e.id)}/edit`, text: "Edit" }) : null,
        e.canManage ? [feat("attendance") ? h("a", { class: "btn small", href: `${eventHref(e.id)}/attendance`, text: "Attendance" }) : null, h("a", { class: "btn small", href: `${eventHref(e.id)}/discord`, text: "Discord announcement" })] : null), card));
      // .421. Open leadership and invitation tools directly above the RSVP.
      // Fetch names only on demand. A change of account or date retires the preview.
      let currentRaid=e,crew=null;
      if(e.isRaid&&e.canManage&&can("confirmedGuildData")&&e.status==="scheduled"&&sec(e.startsAt)>nowSec()){
        const user=S.user,context=COM(),route=currentRoute(),decision=decisionActorRevision;
        const root=h("div");crew=root;holder.appendChild(root);
        const live=()=>root.isConnected&&S.signedIn&&!S.denied&&user===S.user&&context===COM()&&
          decisionActorRevision===decision&&currentRoute()===route&&can("confirmedGuildData")&&context?.subject?.discordId===user.id;
        const mount=async()=>{
          try{
            const {mountCrew421}=await import("/static/raid-crew421.js");
            if(live())mountCrew421(root,{h,api,live,event:e,account:user.id,now:nowSec,
              format:iso=>fmtDateTime(sec(iso)),server:iso=>serverLabel394(sec(iso)),
              onLeadChanged:p=>{
                if(!live()||!card.isConnected)return;
                currentRaid={...currentRaid,raidMeta:{...currentRaid.raidMeta,leader:p.name,leaderId:p.id}};
                const fresh=eventCard(currentRaid,false);card.replaceWith(fresh);card=fresh;
              }});
          }catch(err){if(live())root.replaceChildren(readFailureBox(err,"Raid management could not open.",mount));}
        };
        void mount();
      }
      const deletion = cancelledListingControl398(id, data, reload, () => {
        // Calendar and history ranges, like the planner, read fresh data on entry.
        clear(holder);
        toast("Cancelled listing permanently deleted.", "good");
        location.replace("#/community/calendar");
      });
      if (deletion) holder.appendChild(deletion);
      const mayAnswer=can("confirmedGuildData");
      let reply=mayAnswer?rsvpForm(e,reload):memberActionNotice(), lastOffer=e.myOffer;
      holder.appendChild(reply);
      // BROWSER-03 (Codex Stage 1, fixed 12 Nov 2026): a roster decision changes the accepted count, so the panel hands every newer
      // authoritative event it reads to the header card too. Only the card (no controls inside) is replaced: the answer form, its draft
      // and the focus stay as they are, and nothing is sent again.
      const showEvent = (next) => {
        if (!card.isConnected) return;
        deletion?.remove();
        currentRaid=next;
        if(crew&&(!next.canManage||next.revision!==e.revision||next.canDelegate!==e.canDelegate||next.status!=="scheduled"))crew.remove();
        const fresh = eventCard(next, false);
        eventTitle.textContent=next.title; card.replaceWith(fresh); card = fresh;
        // The organizer can be a raider, too. Only replace their reply form when their own offer changes.
        if(mayAnswer&&Object.hasOwn(next,"myOffer")&&
            (lastOffer?.revision!==next.myOffer?.revision||lastOffer?.expired!==next.myOffer?.expired)){
          const revised=rsvpForm(next,reload);
          reply.replaceWith(revised);reply=revised;lastOffer=next.myOffer;
        }
      };
      const roster = signupsPanel(id, data.signups || [], data.nextCursor || null, e, showEvent, data.groupSeats);
      roster.id = "event-signups";
      holder.appendChild(roster);
      if (can("confirmedGuildData")) {
        const user = S.user, context = COM(), route = currentRoute(), panel = h("div", { class: "stack" });
        holder.appendChild(panel);
        const live = () => S.signedIn && S.user === user && COM() === context && currentRoute() === route && panel.isConnected;
        import("/static/raid-planner.js").then(({ plannerSections }) => {
          if (live()) plannerSections(panel, { h, api, live, eventId: id, scope: "guild", canManage: e.canManage, canDelegate: !crew && e.canDelegate === true, onSignupWindowChanged: reload,
            attendanceEnabled: feat("attendance") && sec(e.startsAt) <= nowSec() });
        }).catch(err => { if (live()) panel.appendChild(readFailureBox(err, "Raid planning tools could not open.", () => render())); });
      }
      if (openRoster) {
        openRoster = false;
        roster.setAttribute("tabindex", "-1");
        roster.focus();
      }
    };
    const reload = async (message) => {
      try { draw(await api("GET", `/api/community/event?id=${encodeURIComponent(id)}`), message); } catch (e) { fail(e); }
    };
    await reload();
  }
  // .130: explicit organizer publication. A lost answer survives navigation/reload as a tab-local operation marker;
  // an absent read is never permission to resend. The Worker owns every destination, authority and custody check.
  async function organizerEventDiscord(body, id) {
    // CL2-016 (owner ruling, 13 Nov 2026, "Officers: own events"): an officer who created the event manages its announcement.
    // The page asks the Worker whether this viewer manages the event (canManage); the Worker decides every request again.
    let manages = can("organizer");
    if (!manages && can("confirmedGuildData")) { try { const d = await api("GET", `/api/community/event?id=${encodeURIComponent(id)}`); manages = !!(d && d.event && d.event.id === id && d.event.canManage === true); } catch { manages = false; } }
    if (!manages) { add(body, frame("Discord announcement", null, h("p", { text: "Only the organizer, assigned raid assistants, High Council, War Heads or a site administrator can manage this announcement." }))); return; }
    const key = "olympus.eventDelivery." + id;
    const opPattern = /^[A-Za-z0-9_-]{22}$/;
    const messagePattern = /^https:\/\/discord\.com\/channels\/[0-9]{17,20}\/[0-9]{17,20}\/([0-9]{17,20})$/;
    const states = ["claimed", "posted", "refused", "unknown", "removed"];
    const object = (v) => !!v && typeof v === "object" && !Array.isArray(v);
    const validDelivery = (v) => v === null || (object(v) && states.includes(v.state) && Number.isSafeInteger(v.revision) && v.revision > 0 && typeof v.stale === "boolean" && typeof v.removalPending === "boolean" && typeof v.operationId === "string" && opPattern.test(v.operationId) && (v.messageUrl === null || (typeof v.messageUrl === "string" && messagePattern.test(v.messageUrl))) && typeof v.retainUntil === "string" && Number.isFinite(Date.parse(v.retainUntil)));
    let pending = null, storageUnavailable = false;
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) { const v = JSON.parse(raw); if (!object(v) || typeof v.opId !== "string" || !opPattern.test(v.opId) || !["publish", "remove", "reconcile"].includes(v.kind)) throw new Error("unknown operation"); pending = v; }
    } catch { storageUnavailable = true; }
    const remember = (v) => { try { sessionStorage.setItem(key, JSON.stringify(v)); pending = v; return true; } catch { storageUnavailable = true; return false; } };
    const forget = () => { try { sessionStorage.removeItem(key); pending = null; } catch { storageUnavailable = true; } };
    const panel = h("div", { class: "stack" }); add(body, panel);
    let current = null, busy = false, sequence = 0;
    const live = () => document.body.contains(panel);
    const status = h("p", { class: "muted small", role: "status", "aria-live": "polite" });
    const preview = h("div", { class: "stack", "data-announcement-preview": "" });
    const exactText = h("pre", { class: "details pre-wrap" }); // CL2-123: style-src 'self' blocks inline styles
    const exactDetails = h("details", {}, h("summary", { text: "Exact Discord message text" }), exactText);
    const showPreview = (content) => {
      clear(preview); exactText.textContent = content || ""; exactDetails.hidden = !content;
      if (!content) { preview.appendChild(h("p", { text: "An announcement preview is unavailable." })); return; }
      const lines = content.split("\n"), title = lines[0] && /^\*\*(.*)\*\*$/.exec(lines[0]);
      const forever = lines.length === 3 && /^<t:([0-9]{1,12}):F> · <t:\1:R> · ([0-9]{1,3}) minutes$/.exec(lines[1]);
      if (title && forever && Number(forever[1]) > 0 && Number.isFinite(new Date(Number(forever[1])*1000).getTime())) {
        const name = title[1].replace(/\\([\\`*_{}\[\]()<>#|~])/g, "$1");
        const box = h("section", { class:"rp-overview", "aria-label":"Announcement preview" },
          h("div", { class:"rp-meta" }, h("strong", { text:name })),
          h("p", { text:fmtDateTime(Number(forever[1]))+" · "+forever[2]+" minutes" }),
          h("p", { text:lines[2] }));
        add(preview, [box, h("p", {class:"muted small",text:"Discord displays this time in each reader’s local zone."})]);
        import("/static/raid-ui357.js").then(ui=>ui.eventArt357(h,box,{title:name})).catch(()=>{ /* Plain text remains visible. */ });
        return;
      }
      const when = lines[1] && /^<t:([0-9]{1,12}):F> · <t:\1:R>$/.exec(lines[1]);
      const duration = lines[2] && /^Duration: ([0-9]+) minutes$/.exec(lines[2]);
      const calendarRoute = "community/calendar/" + id, origin = new URL(location.href).origin;
      const calendar = id.length === 22 && opPattern.test(id) && origin.startsWith("https://")
        ? [origin + "/?to=" + encodeURIComponent(calendarRoute), origin + "/#/" + calendarRoute]
          .find(href => lines[3] === `[Sign up on the Olympus calendar](${href})`)
        : null;
      const seconds = when && Number(when[1]);
      if (lines.length !== 5 || !title || !when || !duration || !calendar || !Number.isSafeInteger(seconds) || !Number.isFinite(new Date(seconds * 1000).getTime())) {
        preview.appendChild(h("p", { text: content })); return;
      }
      add(preview, [h("strong", { text: title[1].replace(/\\([\\`*_{}\[\]()<>#|~])/g, "$1") }),
        h("p", { text: fmtDateTime(seconds) }), h("p", { text: lines[2] }),
        h("a", { href: calendar, text: "Sign up on the Olympus calendar" }), h("p", { text: lines[4] }),
        h("p", { class: "muted small", text: "Time is shown in your browser's time zone. Discord shows each reader their local time." })]);
    };
    const publish = h("button", { class: "btn", type: "button", text: "Publish announcement" });
    const remove = h("button", { class: "btn small", type: "button", text: "Remove announcement" });
    const refresh = h("button", { class: "btn small", type: "button", text: "Refresh announcement status" });
    const message = h("input", { type: "text", autocomplete: "off", placeholder: "Discord message link or message ID" });
    const reconcile = h("button", { class: "btn small", type: "button", text: "Check existing message" });
    const link = h("div", { class: "btn-row" });
    add(panel, frame("Discord announcement", h("a", { class: "btn small", href: eventHref(id), text: "Back to event" }),
      h("p", { text: "Olympus automatically announces new public dates once in Forever. Check #raid-announcements for raids and #announcements for guild events. Use this preview for older manual raid posts." }), status, preview, exactDetails, link,
      h("div", { class: "btn-row" }, publish, remove, refresh),
      fieldBox("event-discord-message", "Find an announcement after a lost answer", message, { hint: "In the raid announcement channel, copy the bot’s message link and check it here." }), reconcile));
    const buttons = () => {
      const d = current && current.delivery, held = d && ["claimed", "unknown"].includes(d.state);
      publish.textContent = d && d.state === "posted" ? "Update announcement" : "Publish announcement";
      publish.disabled = busy || storageUnavailable || !!pending || !current || !current.canPublish || !!held || !!(d && d.removalPending) || !!(d && d.state === "posted" && !d.stale);
      remove.disabled = busy || storageUnavailable || !!(pending && (!d || pending.opId !== d.operationId)) || !d || !d.messageUrl || d.state === "claimed" || d.state === "removed";
      reconcile.disabled = busy || storageUnavailable || !d || !held || !!(pending && pending.opId !== d.operationId);
      refresh.disabled = busy; message.disabled = busy || reconcile.disabled;
    };
    const draw = (data) => {
      if (!object(data) || data.eventId !== id || !Number.isSafeInteger(data.revision) || data.revision < 1 || typeof data.enabled !== "boolean" || typeof data.canPublish !== "boolean" || typeof data.publicationClosed !== "boolean" || !validDelivery(data.delivery) ||
        !(data.payload === null ? data.payloadHash === null : object(data.payload) && typeof data.payload.content === "string" && data.payload.content.length <= 1024 && object(data.payload.allowed_mentions) && Array.isArray(data.payload.allowed_mentions.parse) && data.payload.allowed_mentions.parse.length === 0 && typeof data.payloadHash === "string" && /^[0-9a-f]{64}$/.test(data.payloadHash)) ||
        (data.canPublish && (!data.enabled || !data.payload || data.publicationClosed))) throw new ApiError(200, { error: "unreadable_answer" });
      current = data;
      const d = data.delivery;
      if (pending && (data.publicationClosed || (pending.kind === "publish" && d && d.state === "posted" && !d.stale && !d.removalPending) || (pending.kind === "remove" && d && d.state === "removed") || (d && d.operationId === pending.opId && ["posted", "removed", "refused"].includes(d.state) && !(d.state === "posted" && d.removalPending)))) forget();
      showPreview(data.payload && data.payload.content);
      clear(link); if (d && d.messageUrl) link.appendChild(h("a", { class: "btn small", href: d.messageUrl, target: "_blank", rel: "noopener noreferrer", text: "Open Discord announcement" }));
      status.textContent = storageUnavailable ? "This tab cannot preserve operation status. Publication is held; use a browser tab with session storage available." :
        data.automaticNotice ? "Olympus handles this announcement automatically. Check Discord for delivery before following up." :
        data.publicationClosed ? "Publication is closed for this event because an earlier announcement could not be safely resolved within its retention period. It cannot be posted again." :
        pending || (d && ["claimed", "unknown"].includes(d.state)) ? "The outcome is unresolved. Refresh status or check the existing Discord message; do not post another announcement." :
        d && d.removalPending ? "Removal is pending. Check the existing message before completing removal." :
        !data.enabled ? "Discord announcements are switched off. A known existing announcement can still be removed." :
        d && d.state === "posted" ? (d.stale ? "Olympus checks for changes to published Forever announcements every five minutes. Check status here or preview an update now." : "The announcement is published and matches this event revision.") :
        d && d.state === "removed" ? "The announcement was removed." : d && d.state === "refused" ? "Discord refused the previous attempt. Review the preview before trying again." :
        data.canPublish ? "Ready to publish the preview." : "This event is not currently eligible for publication.";
      buttons();
    };
    const load = async () => {
      if (busy || !live()) return;
      const n = ++sequence; busy = true; buttons();
      try { const data = await api("GET", `/api/community/events/discord?eventId=${encodeURIComponent(id)}`); if (n === sequence && live()) draw(data); }
      catch (ex) { current = null; clear(preview); exactText.textContent = ""; exactDetails.hidden = true; clear(link); status.textContent = explain(ex, "Announcement status could not be read. Check the existing operation before publishing again."); }
      finally { if (n === sequence) { busy = false; buttons(); } }
    };
    const action = async (kind) => {
      if (busy || !current || !live()) return;
      buttons(); const button = kind === "publish" ? publish : kind === "remove" ? remove : reconcile; if (button.disabled) return;
      const d = current.delivery, opId = kind === "reconcile" ? d.operationId : b64url(16);
      const payload = kind === "publish" ? { eventId: id, revision: current.revision, opId, payloadHash: current.payloadHash } : { eventId: id, opId };
      if (kind === "reconcile") {
        const text = message.value.trim(), match = messagePattern.exec(text);
        const messageId = match ? match[1] : text;
        if (!/^[0-9]{17,20}$/.test(messageId)) { status.textContent = "Enter a Discord message link or its numeric message ID."; return; }
        payload.messageId = messageId;
      }
      if (!remember({ kind, opId })) { buttons(); status.textContent = "The browser could not preserve this operation. Nothing was sent."; return; }
      busy = true; buttons();
      try {
        const result = await api("POST", `/api/community/events/discord/${kind}`, payload);
        if (!object(result) || result.eventId !== id || !Number.isSafeInteger(result.revision) || result.revision < 1 || !validDelivery(result.delivery) || !result.delivery || result.delivery.operationId !== opId ||
          (kind === "remove" ? result.delivery.state !== "removed" : result.delivery.state !== "posted" || result.delivery.removalPending)) throw new ApiError(200, { error: "unreadable_answer" });
        forget(); message.value = "";
      } catch (ex) {
        // These are definite pre-effect refusals. Every other answer remains bound to its operation until a durable read proves it.
        // Round 5 follow-up (13 Nov 2026): the Worker answers feature_disabled and delivery_not_configured with 503 before
        // any effect, and the shared uncertain() counts every coded 5xx as unknown. So a DECODED answer (the Worker's own
        // JSON, not a lost or unreadable one) whose code is in this list is a refusal whatever its status; any other coded
        // 5xx, an unreadable answer and a network failure stay unknown.
        const decoded = ex instanceof ApiError && ex.status > 0 && !!ex.data && typeof ex.data.error === "string" && ex.data.error !== "unreadable_answer";
        const refused = decoded && ["feature_disabled", "delivery_not_configured", "preview_changed", "stale_revision", "publication_closed", "event_not_scheduled", "event_creation_horizon", "not_organizer", "membership_unconfirmed", "delivery_destination_unqualified", "delivery_destination_changed", "delivery_custody_unqualified", "delivery_not_held"].includes(ex.data.error);
        if (refused) forget();
        status.textContent = refused ? explain(ex, ex.data.error === "delivery_not_configured" ? "Discord announcements are not set up on this site. Nothing was sent." : "The announcement could not be completed.") : uncertain(ex) ? "The answer was lost. Check status or the existing message before taking any further action." : explain(ex, "The announcement could not be completed.");
      } finally { busy = false; buttons(); }
      await load();
    };
    publish.addEventListener("click", () => action("publish")); remove.addEventListener("click", () => action("remove")); reconcile.addEventListener("click", () => action("reconcile")); refresh.addEventListener("click", load);
    buttons(); await load();
    // CL2-016: the opt-in Discord reminder is not part of the ruling and stays with organizers, so an officer is not shown it.
    if (can("organizer")) await organizerEventReminder(panel, id);
  }
  async function organizerEventReminder(body, id) {
    const panel = h("div", { class: "stack", "data-event-reminder": "" }); add(body, panel);
    const choice = h("input", { type: "checkbox", id: "event-reminder-consent" });
    const arm = h("button", { class: "btn small", type: "button", text: "Enable one reminder" });
    const stop = h("button", { class: "btn small", type: "button", text: "Stop reminder" });
    const refresh = h("button", { class: "btn small", type: "button", text: "Refresh reminder status" });
    const message = h("input", { type: "text", placeholder: "Reminder message ID or Discord link", autocomplete: "off" });
    const check = h("button", { class: "btn small", type: "button", text: "Check existing reminder" });
    const remove = h("button", { class: "btn small", type: "button", text: "Remove reminder" });
    const status = h("p", { role: "status", "aria-live": "polite", class: "small" });
    const preview = h("pre", { class: "details pre-wrap" }); // CL2-123
    const link = h("div", { class: "btn-row" });
    add(panel, frame("Optional raid reminder", null,
      h("p", { text: `Opt in separately for one reminder in #raid-announcements on Olympus Forever with this event's title, time and calendar link. Attendees choose whether to receive a mention. It becomes due sixty minutes before the start; the ${SCHEDULER_MINUTES}-minute scheduler sends it at its next run. Outages or a busy queue can delay or prevent delivery; nothing is sent after the event starts.` }),
      status, preview, h("label", { class: "check field", for: "event-reminder-consent" }, choice, "I want one reminder for this event revision"),
      h("div", { class: "btn-row" }, arm, stop, refresh), link,
      fieldBox("event-reminder-message", "Find a reminder after a lost answer", message), h("div", { class: "btn-row" }, check, remove)));
    const states = ["armed", "claimed", "posted", "refused", "unknown", "cancelled", "removed"];
    const pattern = /^https:\/\/discord\.com\/channels\/[0-9]{17,20}\/[0-9]{17,20}\/([0-9]{17,20})$/;
    let current = null, busy = false;
    const live = () => document.body.contains(panel);
    const buttons = () => {
      const r = current && current.reminder;
      choice.disabled = busy || !current || !current.canArm;
      arm.disabled = choice.disabled || !choice.checked;
      stop.disabled = busy || !r || !["armed", "claimed", "unknown", "posted"].includes(r.state);
      check.disabled = busy || !r || !["claimed", "unknown"].includes(r.state);
      remove.disabled = busy || !r || !r.messageUrl || r.state === "removed";
      message.disabled = check.disabled; refresh.disabled = busy;
    };
    const draw = (v) => {
      const r = v && v.reminder;
      if (!v || v.eventId !== id || !Number.isSafeInteger(v.revision) || v.revision < 1 || typeof v.enabled !== "boolean" || typeof v.closed !== "boolean" || typeof v.canArm !== "boolean" ||
        (r !== null && (!r || typeof r.state !== "string" || !states.includes(r.state) || !Number.isSafeInteger(r.revision) || r.revision < 1 || typeof r.stale !== "boolean" || typeof r.removalPending !== "boolean" || typeof r.operationId !== "string" || !/^[A-Za-z0-9_-]{22}$/.test(r.operationId) ||
          !(r.messageUrl === null || (typeof r.messageUrl === "string" && pattern.test(r.messageUrl))) || typeof r.dueAt !== "string" || !Number.isFinite(Date.parse(r.dueAt)) || typeof r.retainUntil !== "string" || !Number.isFinite(Date.parse(r.retainUntil)))) ||
        !(v.payload === null || (v.payload && typeof v.payload.content === "string" && v.payload.content.length <= 1024 && v.payload.allowed_mentions && Array.isArray(v.payload.allowed_mentions.parse) && v.payload.allowed_mentions.parse.length === 0)) || (v.canArm && (!v.enabled || v.closed || !v.payload || (r && (!["armed", "cancelled", "refused"].includes(r.state) || r.messageUrl || r.removalPending))))) throw new ApiError(200, { error: "unreadable_answer" });
      current = v; choice.checked = false; preview.textContent = v.payload ? v.payload.content : "Preview unavailable."; clear(link);
      if (r && r.messageUrl) link.appendChild(h("a", { href: r.messageUrl, target: "_blank", rel: "noopener noreferrer", text: "Open Discord reminder" }));
      status.textContent = r && ["claimed", "unknown"].includes(r.state) ? "Delivery is unresolved. Check the existing message; no automatic resend will occur." :
        r && r.removalPending ? "The stored reminder needs removal. Local cleanup does not delete a Discord message." :
        v.closed ? "Reminder custody expired. This event cannot send another reminder." : r && r.state === "armed" ? "One reminder is armed for this revision. Editing the event cancels this consent." :
        r && r.state === "posted" ? "The reminder was delivered." : r && r.state === "removed" ? "The reminder was removed." : !v.enabled ? "Automatic reminders are switched off." : r ? "Reminder state: " + r.state + "." : "No reminder is enabled.";
    };
    const load = async () => {
      if (busy || !live()) return; busy = true; buttons();
      try { const v = await api("GET", `/api/community/events/reminder?eventId=${encodeURIComponent(id)}`); if (live()) draw(v); }
      catch (ex) { current = null; preview.textContent = ""; clear(link); status.textContent = explain(ex, "Reminder status could not be verified. Nothing will be resent automatically."); }
      finally { busy = false; buttons(); }
    };
    const action = async (kind) => {
      if (busy || !current || !live()) return; buttons();
      const control = { arm, stop, check, remove }[kind]; if (control.disabled) return;
      const r = current.reminder;
      const payload = kind === "arm" || kind === "stop" ? { eventId: id, revision: current.revision, enabled: kind === "arm" } : { eventId: id, opId: r.operationId };
      if (kind === "check") { const value = message.value.trim(), match = pattern.exec(value); payload.messageId = match ? match[1] : value; if (!/^[0-9]{17,20}$/.test(payload.messageId)) { status.textContent = "Enter a numeric message ID or Discord message link."; return; } }
      busy = true; buttons();
      try { const v = await api("POST", "/api/community/events/reminder" + (kind === "check" ? "/reconcile" : kind === "remove" ? "/remove" : ""), payload); if (live()) draw(v); }
      catch (ex) { current = null; status.textContent = uncertain(ex) ? "The answer was lost. Refresh status before another action; do not resend a reminder." : explain(ex, "Reminder action was not confirmed."); }
      finally { busy = false; buttons(); }
      await load();
    };
    choice.addEventListener("change", buttons); arm.addEventListener("click", () => action("arm")); stop.addEventListener("click", () => action("stop")); check.addEventListener("click", () => action("check")); remove.addEventListener("click", () => action("remove")); refresh.addEventListener("click", load);
    buttons(); await load();
  }
  // Keep the same questionnaire for a signup and an older seat offer missing
  // details. Changing an existing offer's assigned role requires a new offer.
  function raidApplication417(e, confirming = false) {
    const mine = e.mine || {}, locked = confirming && !!mine.raidRole;
    const choices = M().applicationSpecs219 || {};
    const field = (id, label, control, hint) => fieldBox(id, label, control, { required:true, hint });
    const name = h("input", {type:"text", value:mine.character || "", placeholder:"First Last", autocomplete:"off"});
    const roles = Object.entries(raidPreferences417).filter(([key]) => !locked || raidRole417(key)===mine.raidRole);
    const role = selectOf(roles.map(([key,label]) => ({key,label})), roles.length===1?roles[0][0]:mine.signupPreference||mine.raidRole, {placeholder:"Choose role…"});
    const cls = selectOf(M().classes.filter(c => Object.hasOwn(choices,c.key)).sort(byDisplayLabel),
      mine.signupClass, {placeholder:"Choose class…"});
    const spec = h("select");
    const fillSpecs = () => {
      const current = cls.value === mine.signupClass ? mine.signupSpec : "";
      spec.replaceChildren(h("option", {value:"",text:cls.value ? "Choose specialization…" : "Choose a class first"}),
        ...(choices[cls.value] || []).map(s => h("option",{value:s.key, text:s.label, selected:s.key === current})));
      spec.disabled = !cls.value;
    };
    fillSpecs();
    cls.addEventListener("change", fillSpecs);
    const questions = e.signupQuestions || [];
    const answers = questions.map((q,i) => h("input", {type:"text",maxlength:160,value:mine.signupAnswers?.[i] || ""}));
    const fields = h("div",{class:"raid-application417"},
      field("rsvp-character","In-game character",name,"Enter first and last name as they appear in game."),
      field("rsvp-role","Raid role",role,locked ? "Ask the leader to change the role on this offer." : null),
      field("rsvp-class","Class",cls), field("rsvp-spec","Specialization",spec),
      questions.length ? h("div",{class:"raid-questions417"},
        h("strong",{text:"Questions from the raid leader"}),
        h("p",{class:"muted small",text:"Only you and the raid organizers see these answers."}),
        questions.map((q,i) => field("rsvp-question-"+i,q,answers[i],"Up to 160 characters."))) : null);
    const controls = [name,role,cls,spec,...answers];
    function feedback(control,message="") {
      const error=control.closest(".field").querySelector(".err");
      error.setAttribute("role","alert");
      error.textContent=message;error.hidden=!message;
      control.setAttribute("aria-invalid",String(!!message));
    }
    for (const control of controls) control.addEventListener("input",() => feedback(control));
    function active(on) {
      fields.hidden=!on;
      for (const control of controls) {
        control.required=on;
        control.disabled=!on || (roles.length===1 && control===role) || (control===spec && !cls.value) ||
          (confirming && ((control===name && !!mine.character?.trim().includes(" ")) ||
            (control===cls && !!mine.signupClass && !!cls.value) ||
            (control===spec && !!mine.signupSpec && !!spec.value)));
      }
    }
    active(true);
    function read() {
      const reject = (control,message) => {
        feedback(control,message);control.focus();
        return null;
      };
      const character=name.value.normalize("NFC").trim().replace(/\s+/gu," ");
      if(character.length>40 || !/^\p{L}+(?:['-]\p{L}+)* \p{L}+(?:['-]\p{L}+)*$/u.test(character))
        return reject(name,"Enter your character’s first and last name, separated by a space. Use up to 40 characters.");
      if(!role.value)return reject(role,"Choose the role you can play.");
      if(!cls.value)return reject(cls,"Choose your character’s class.");
      if(!spec.value)return reject(spec,"Choose a specialization for this class.");
      const signupAnswers=answers.map(c=>c.value.trim());
      const missing=signupAnswers.findIndex(value=>!value || value.length>160 || /[\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069\uFEFF]/u.test(value));
      if(missing>=0)return reject(answers[missing],"Answer this question in 1 to 160 characters on one line.");
      return {character,raidRole:raidRole417(role.value),signupPreference:role.value,signupClass:cls.value,signupSpec:spec.value,signupAnswers,
        signupDetailsRevision:mine.signupDetailsRevision ?? 0};
    }
    return { fields, role, active, read };
  }
  // .374: a seat offer has a separate decision revision. A new RSVP must
  // never substitute for confirming the specific offer the member reviewed.
  function seatOffer374(e, reload) {
    const offer=e.myOffer, path="/api/community/raid-planning", user=S.user, context=S.community, route=currentRoute();
    const application=offer.needsApplication ? raidApplication417(e,true) : null;
    const note=h("p",{role:"status","aria-live":"polite",text:"Checking your signup…"});
    const actions=h("div",{class:"btn-row"});
    const box=frame("Your raid seat",null,
      h("p",null,h("strong",{text:e.title})," · "+fmtDateTime(sec(e.startsAt)),
        e.mine.character?" · "+e.mine.character:"",e.mine.raidRole?" · "+(RAID_ROLE_LABELS[e.mine.raidRole]||e.mine.raidRole):""),
      h("p",null,h("strong",{text:offer.deadline>0?(offerExpired374(offer)?"Deadline passed · ":"Confirm by "):""}),seatDeadline374(offer)),
      note, application && application.fields, actions);
    const live=()=>box.isConnected&&S.signedIn&&S.user===user&&S.community===context&&currentRoute()===route;
    let busy=false,viewer=null;
    const refresh=h("button",{class:"btn small",type:"button",text:"Check my seat",onclick:()=>{
      if(!live()||busy)return;
      busy=true;refresh.disabled=true;reload();
    }});
    function check(text){
      busy=false;viewer=null;
      note.textContent=text;actions.replaceChildren(refresh);
    }
    const confirm=h("button",{class:"btn",type:"button",text:"Confirm my seat",disabled:true,onclick:()=>save(true)});
    const withdraw=h("button",{class:"btn small",type:"button",text:"Decline and withdraw",onclick:async()=>{
      if(!live()||busy)return;
      if(await confirmBox("Withdraw from this raid?",e.title+" · "+fmtDateTime(sec(e.startsAt))+". This releases your place and changes your answer to No.","Confirm withdrawal"))await save(false);
    }});
    function expired(){
      return offerExpired374(offer)||sec(e.startsAt)<=nowSec();
    }
    function show(){
      const late=expired();
      application?.active(!late);
      confirm.disabled=late||!viewer;
      actions.replaceChildren(...(late?[]:[confirm]),withdraw);
      note.textContent=late?"The confirmation window closed. Check your standby status or ask the raid leader for a new offer.":
        "Your application was approved. "+(application?"Complete your raid details below and confirm your seat. ":"Confirm your seat to join. ")+
        (offer.deadline>0?"If you miss the deadline, you move to standby.":"Decline to free the seat.");
      if(late)actions.prepend(refresh);
    }
    async function save(accept){
      if(busy||!live())return;
      if(accept&&(!viewer||expired())){show();return;}
      const details=accept&&application?application.read():{};
      if(!details)return;
      busy=true;actions.replaceChildren();
      note.textContent=accept?"Confirming your seat…":"Withdrawing your signup…";
      try {
        const result=accept?await api("POST",path,{action:"confirmSeat374",viewer,event:e.id,revision:e.revision,offerRevision:offer.revision,
          ...(application ? {signupRevision:e.mine.revision,...details} : {})},{live}):
          await api("PUT","/api/community/events/rsvp",{eventId:e.id,revision:e.mine.revision,eventRevision:e.revision,status:"no",remindMention:false},{live});
        if(!live())return;
        if(accept?result?.confirmed!==true:result?.event?.mine?.status!=="no"||result.event.id!==e.id)throw new ApiError(200,{error:"unreadable_answer"});
        toast(accept?"Seat confirmed.":"Signup withdrawn.","good");
        refreshOfferIndicator417();
        await reload();
      }catch(err){
        if(!live())return;
        if(codeOf(err)==="stale_revision")await reload("The raid or your answer changed. Review the current start time and seat before trying again.");
        else if(err?.status===503){
          // .418. A busy proof read can affect both the POST and its immediate
          // calendar readback. Space them apart and never resubmit the answer.
          note.textContent="Olympus is busy. Checking your current seat…";
          await new Promise(resolve=>setTimeout(resolve,650+Math.floor(Math.random()*200)));
          if(live())await reload("Your reply could not be confirmed. Check your current seat below before taking any further action.");
        }else if(uncertain(err))await reload("The reply was lost. Check your current seat below before taking any further action.");
        else check(explain(err,"This offer may have changed. Check your seat again."));
      }
    }
    Promise.resolve().then(async()=>{
      if(!live())return;
      if(expired()){show();return;}
      try{
        const data=await api("GET",path+"?view=signup&event="+encodeURIComponent(e.id),undefined,{live});
        if(!live())return;
        if(!data?.viewer||data.eventId!==e.id||data.revision!==e.revision||data.closed||
          (data.own&&data.own.signupRevision!==e.mine.revision))return check("The raid or your signup changed. Check your seat again.");
        viewer=data.viewer;show();
        const until=Math.min(sec(e.startsAt),offer.deadline||Infinity)-nowSec();
        if(until>0&&until<2147483)timers.push(setTimeout(()=>{if(live()&&viewer&&!busy)show();},until*1000+30));
      }catch(err){if(live())check(explainRead(err,"Your seat could not be checked."));}
    });
    return box;
  }
  const sharingNotice382 = "By default, readers of this raid’s signup and announcement cards in Olympus Forever see your Discord name, role, class, seat status and assigned group. We use your declared class or your selected verified character’s class. If you’re offered a seat, Olympus also mentions you in the signup thread. Hide your name to count only toward your role and receive the offer privately on Olympus. Your choice stays with this date when you change your answer.";
  function sharingControl382(e, reload) {
    const choice=e.cardVisibility;
    if(!e.isRaid||!choice?.canToggle||!e.mine)return null;
    const user=S.user,route=currentRoute(), shown=choice.shown;
    const button=h("button",{type:"button",class:"btn small",text:shown?"Hide me from card":"Show me on card"});
    const live=()=>S.signedIn&&user===S.user&&route===currentRoute()&&button.isConnected;
    const status=h("span",{role:"status",class:"muted small",text:shown?"Visible on this raid’s cards":"Hidden on this raid’s cards"});
    button.addEventListener("click",async()=>{
      if(button.disabled||!live())return;
      button.disabled=true;
      status.textContent="Saving card preference…";
      try{
        const out=await api("PUT","/api/community/events/rsvp",{eventId:e.id,revision:e.mine.revision,eventRevision:e.revision,
          cardChoice:shown?"hide":"show",cardStamp:choice.stamp},{live});
        if(!live())return;
        if(out?.shown!==!shown)throw new ApiError(200,{error:"unreadable_answer"});
        toast(shown?"Sharing off. Your signup is unchanged.":"Sharing on. Your signup is unchanged.","good");
        await reload();
      }catch(ex){
        if(live())await reload("Check the current card preference below before trying again. Your answer was not changed by this action.");
      }
    });
    return h("div",{class:"stack"},h("div",{class:"btn-row"},button,status),
      h("p",{class:"muted small",text:sharingNotice382+" Cards refresh periodically. Your seat and one-hour reminder setting stay unchanged."}));
  }
  function rsvpForm(e, reload) {
    const user=S.user, route=currentRoute(), revision=decisionActorRevision;
    const closed = e.status === "cancelled" || sec(e.startsAt) <= nowSec();
    const sharing=sharingControl382(e,reload);
    if(!closed&&e.myOffer&&e.mine?.status==="tentative"&&e.mine.decision==="accepted"&&!e.mine.changedSinceRsvp){
      const offer=seatOffer374(e,reload);
      return sharing?h("div",{class:"stack"},offer,frame("Discord signup card",null,sharing)):offer;
    }
    const late = !closed && e.signupClosesAt && sec(e.signupClosesAt) <= nowSec();
    const status = selectOf((late ? ["no"] : Object.keys(RSVP_LABELS)).map((k) => ({ key: k, label: RSVP_LABELS[k] })), late ? "no" : e.mine ? e.mine.status : "", { placeholder: "Choose…" });
    const application = e.isRaid && !closed && !late ? raidApplication417(e) : null;
    const character = !application && h("input", { type: "text", value: e.mine?.character || "", placeholder: "First Last" });
    const raidRole = application?.role || selectOf(Object.entries(RAID_ROLE_LABELS).map(([key,label]) => ({key,label})), e.mine?.raidRole, { placeholder: "No raid role" });
    const remind = h("input", { type: "checkbox", checked: !!(e.mine && e.mine.remindMention) }); // stage 2
    const hide=e.isRaid&&e.cardVisibility&&!closed&&!late?h("input",{type:"checkbox",checked:e.cardVisibility.hidden===true,autocomplete:"off"}):null;
    const syncSharing=()=>{
      application?.active(status.value!=="no");
      if(e.isRaid)remind.disabled=closed||late||status.value==="no";
      if(!hide)return;
      // A No can opt out of a future mention, but cannot undo an existing Hide.
      hide.disabled=status.value==="no"&&e.cardVisibility.hidden===true;
      if(hide.disabled)hide.checked=true;
    };
    status.addEventListener("change",syncSharing);syncSharing();
    const err = errorLine(""); err.hidden = true;
    const moved = e.isRaid && e.mine?.changedSinceRsvp;
    const save = h("button", { class: "btn", type: "submit", text: moved && !closed && !late ? "RSVP for the new time" : e.mine ? "Change my answer" : "Answer" });
    // A role shortcut fills the existing answer. Only the explicit submit writes an RSVP.
    const shortcuts = e.isRaid && !closed && !late && h("div", { class:"rc-pick381", role:"group", "aria-label":"Set availability and role" });
    if (shortcuts) {
      const buttons = Object.keys(raidPreferences417).map(key => h("button", {
        type:"button", class:"btn small", "data-role":key,
        onclick:() => { status.value = "yes"; raidRole.value = key; raidRole.dispatchEvent(new Event("input")); reflect(); syncSharing(); },
      }, rrIcon(raidRole417(key)), "Yes · " + raidPreferences417[key]));
      const reflect = () => buttons.forEach(b => b.setAttribute("aria-pressed", String(status.value === "yes" && raidRole.value === b.dataset.role)));
      status.addEventListener("change", reflect);
      raidRole.addEventListener("change", reflect);
      add(shortcuts, [buttons, h("span",{ class:"muted small", text:"Choose a role, then save your answer below." })]);
      reflect();
    }
    const form = h("form", { class: e.isRaid ? "stack rc-reply381" : "stack", novalidate: true }, shortcuts,
      closed ? noticeBox("info", "icon-clock", h("p", { text: e.status === "cancelled" ? COMMUNITY_ERRORS.event_cancelled : COMMUNITY_ERRORS.event_started })) : null,
      late ? noticeBox("info", "icon-clock", h("p", { text: COMMUNITY_ERRORS.signup_deadline_passed })) : null,
      fieldBox("rsvp-status", "Your answer", status, { required: true }),
      application ? application.fields : [
        fieldBox("rsvp-character", "Character (optional)", character, { hint: "Which character you bring, as \"First Last\". Leave it empty to clear it." }),
        fieldBox("rsvp-role", "Raid role (optional)", raidRole)],
      fieldBox("rsvp-remind", "Mention me in the one-hour Discord reminder", remind, { hint: "If the organizer sends this reminder and you answered Yes, others can see your Discord mention." }),
      e.isRaid && !closed && !late && h("p", { class:"muted small", text:"No means you can’t make this time. If a public raid moves, Olympus may mention you in #raid-announcements to ask for a new RSVP, even after a No. The message omits your answer. Hide your name on the card to skip the mention." }),
      hide?fieldBox("rsvp-sharing","Hide me on Discord cards for this raid",hide,{hint:sharing?
        "Save your answer to apply this choice. A No keeps any existing Hide setting.":sharingNotice382}):null,
      h("p", { class: "muted small", text: "Your answer is shown to guild members and site administrators by your display name. " +
        (e.isRaid ? "Yes or Tentative submits your application. If approved, confirm your seat on Olympus or in Discord. Olympus shows the offer on Home and in the raid planner. You’ll also be mentioned in the raid thread if your name is visible on the card. Choose No to withdraw." : "The organizers may record attendance afterwards.") }),
      err, h("div", { class: "btn-row savebar static" }, save));
    if (late) { character.disabled = true; raidRole.disabled = true; remind.disabled = true; }
    if (closed) { status.disabled = true; character.disabled = true; raidRole.disabled = true; remind.disabled = true; save.disabled = true; }
    const live=()=>form.isConnected && S.signedIn && S.user===user && revision===decisionActorRevision && currentRoute()===route;
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if(save.disabled||!live())return;
      err.hidden = true;
      if (!status.value) { err.textContent = COMMUNITY_ERRORS.invalid_status; err.hidden = false; return; }
      const details = !e.isRaid ? {character:character.value.trim() || null,raidRole:raidRole.value || null}
        : status.value === "no" ? {} : application?.read();
      if(!details)return;
      save.disabled = true;
      const payload = { eventId:e.id, status:status.value, revision:e.mine?.revision || 0, ...details,
        remindMention:!remind.disabled && remind.checked };
      // A form left open across a reschedule cannot answer for the new time (.416).
      if(e.isRaid)payload.eventRevision=e.revision;
      if(hide&&(hide.checked||status.value!=="no"&&e.cardVisibility.hidden===true))
        Object.assign(payload,{cardChoice:hide.checked?"signupHidden":"signup",cardStamp:e.cardVisibility.stamp});
      try {
        const out = await api("PUT", "/api/community/events/rsvp", payload, {live});
        if(!live())return;
        if (eventWithheld(out)) { receiptBar("Answer saved. ", `Your answer was stored, but the event cannot be shown to you right now (${HYDRATION_WORDS[out.hydration]}). The answer stands.`); await reload(); return; } // .108: a valid withheld receipt
        if (!out || !out.event || out.event.id !== payload.eventId) throw new ApiError(200, { error: "unreadable_answer" }); // .104 (F100-1); .107 (group 1): the answer is for THIS event
        toast("Answer saved.", "good");
        await reload();
      } catch (ex) {
        if(!live())return;
        const code = codeOf(ex);
        if(code==="stale_card_choice"||e.isRaid&&code==="stale_revision"){await reload("Your raid, reply or sharing choice changed. Check the current start time and your answer before submitting again.");return;}
        if (uncertain(ex)) { await reload("The answer was lost, so the event was re-read: check your answer below before sending it again."); return; } // .104: reconcile, never resend on its own
        if (ex && ex.data && ex.data.event && ["stale_revision", "seat_offer_pending", "event_full", "calendar_full", "event_started", "event_cancelled", "signup_deadline_passed"].includes(code)) { await reload(explain(ex, "Your answer could not be saved.")); return; }
        err.textContent = explain(ex, "Your answer could not be saved.");
        err.hidden = false;
        save.disabled = false;
        if (ex && (ex.status === 403 || ex.status === 503)) refreshCommunity();
      }
    });
    return frame("Your answer", e.mine ? h("span", { class: moved ? "badge warn" : "badge green", text: (moved ? "Previous reply · " : "answered ") + (RSVP_LABELS[e.mine.status] || e.mine.status) }) : null, sharing,form);
  }
  function organizerActionTable(columns, tbody, { stacked = true, hidden = false } = {}) {
    tbody.setAttribute("role", "rowgroup");
    return h("div", { class: "table-wrap", hidden }, h("table", { class: stacked ? "data organizer-action-table" : "data", role: "table" },
      h("thead", { role: "rowgroup" }, h("tr", { role: "row" }, columns.map(text => h("th", { scope: "col", role: "columnheader", text })))), tbody));
  }
  function organizerActionRow(columns, cells, stacked = true) {
    if (stacked) cells.forEach((cell, index) => {
      cell.setAttribute("role", "cell");
      cell.insertBefore(h("span", { class: "organizer-cell-label", "aria-hidden": "true", "data-label": columns[index] }), cell.firstChild);
    });
    return h("tr", { role: "row" }, cells);
  }
  function signupsPanel(id, firstPage, firstCursor, e, onEvent, groupSeats) {
    const practice = id === practiceRaid400;
    const columns = ["Member", "Answer", "Character", "Role", "Roster"];
    const tbody = h("tbody");
    const byRow = new WeakMap();
    // .399: use only the private, Worker-qualified count for this signup. Ordinary absences never qualify.
    const reviewing = e.isRaid && e.canManage && e.status === "scheduled" && can("confirmedGuildData") && feat("attendance") && sec(e.startsAt) > nowSec();
    const repeat = s => reviewing && s.ref && !s.changedSinceRsvp && (s.status === "yes" || s.status === "tentative") &&
      Number.isSafeInteger(s.repeatNoShows) && s.repeatNoShows >= 2;
    const decisionFilter = selectOf([{ key: "all", label: "All signups" }, { key: "undecided", label: "Awaiting assignment" },
      { key: "accepted", label: "All accepted" }, { key:"confirmed",label:"Confirmed seats" },
      ...(e.isRaid&&e.canManage?[{key:"pending",label:"Awaiting confirmation"},{key:"flagged",label:"Follow up"},{key:"expired",label:"Expired offers"}]:[]),
      ...(reviewing ? [{key:"repeat",label:"Repeat no-shows (2+)"}] : []),
      { key: "bench", label: "Officer waitlist" }, { key: "declined", label: "Declined" }], "all", {placeholder:null});
    decisionFilter.setAttribute("aria-label", "Filter roster by officer decision");
    const table = organizerActionTable(columns, tbody, { stacked: true, hidden: true });
    const choices = list => selectOf(list.map(([key,label])=>({key,label})),"all",{placeholder:null});
    const role = choices([["all","All roles"],...Object.entries(RAID_ROLE_LABELS),["unset","Unspecified"]]);
    const answer = choices([["all","Any reply"],...Object.entries(RSVP_LABELS),["earlier","Before time change"]]);
    const order = choices([["all","Original order"],["displayName","Member A–Z"],["character","Character A–Z"],["raidRole","Raid role"]]);
    const names = h("datalist",{id:"signup-names"});
    const find = h("input",{type:"search",placeholder:"Member or character",maxlength:"90",list:names.id,autocomplete:"off"});
    const labeled=(title,control)=>h("label",null,h("span",{text:title}),control);
    const summary=h("p",{class:"muted small",role:"status"});
    const reset=h("button",{type:"button",text:"Reset filters"});
    const controls=h("div",{class:"rp-roster"},labeled("Search roster",find),labeled("Reply",answer),labeled("Role",role),
      labeled("Officer decision",decisionFilter),labeled("Sort by",order),reset);
    const fold = value => String(value || "").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().trim();
    let selectedClasses=new Set(),paintBuilds=null;
    const sequence=new WeakMap();
    let nextRow=0;
    const status = h("p", { class: "muted small" });
    const more = h("button", { class: "btn small", type: "button", text: "Show more", hidden: true });
    let cursor = firstCursor;
    const subtitle = ({counts:c}) => c.confirmed==null ? `${c.yes} yes · ${c.tentative} tentative · ${c.no} no · ${c.accepted || 0} accepted`
      : `${c.confirmed} confirmed · ${c.provisional} accepted tentative · ${c.waitlisted} waitlisted · ${(c.currentReplies ?? c).earlier} before time change`;
    const counts = h("span", { class: "muted small", text: subtitle(e) });
    // stage 2 (15 Oct 2026): the roster column. Everyone sees the decision; the organizer who manages the event decides per row through
    // POST /api/community/events/decide (the Worker enforces the capacity: accepted first, bench and declined never hold a place). A command
    // is acknowledged only by one of the Worker's two exact outcomes for this ref: the sent decision at revision + 1, or — for a clear sent
    // against a row that was undecided when the command was built — no decision at the unchanged revision. Any other readable 2xx, an
    // unreadable or lost answer re-reads the list and says the answer was lost (the decision may be stored); a definite refusal says why and
    // re-reads; nothing is resubmitted. Every reply is bound to this view (route, account, this table still on the page): a reply that arrives
    // after the page moved on changes nothing; readbacks are sequenced and only the latest replaces the list; a failed readback says so (F4a/F4b, 15 Oct 04:11).
    const REFUSED_WORDS = { full: "No place left: raise the capacity, or bench or decline someone first.", not_signed_up: "Only a member who answered yes or tentative can be accepted.", stale_revision: "This row changed meanwhile.", unknown_member: "That member no longer qualifies to be shown; nothing was decided.", invalid: "That decision was not understood; nothing was decided." };
    // the view as this table was drawn: route, signed-in state, account, the context's subject, capabilities and features (by value), and the table still on the page
    const fingerprint = () => JSON.stringify([currentRoute(), !!S.signedIn, S.user ? S.user.id : null, COM().subject ? COM().subject.discordId : null, COM().capabilities, COM().features]);
    const view = fingerprint();
    const attached = () => { for (let n = tbody; n; n = n.parentNode) if (n === document) return true; return false; };
    const alive = () => attached() && fingerprint() === view;
    // readSeq: the latest list read owns the table; generation: moves whenever the rows are replaced, so a command built from a replaced row is obsolete (F4b.2)
    let readSeq = 0, generation = 0;
    // BROWSER-03 (12 Nov 2026): the counts here and in the event header come from one authoritative event at a time. Every roster
    // decision and every answer moves the event's signupGeneration, and an edit moves its revision; both only grow, so an event read
    // later never has a smaller pair. Replies can arrive out of order (two Saves in flight, a decide reply after a re-read), so an
    // event older than the one shown is dropped instead of putting an old count back. A decide receipt without a readable event
    // re-reads the counts (recount) rather than leaving the header stale; nothing is ever sent again.
    const orderOf = (ev) => [ev.signupGeneration, ev.revision].every(Number.isSafeInteger) ? [ev.signupGeneration, ev.revision] : null;
    let shownAt = orderOf(e) || [-1, -1], countSeq = 0;
    // Keep the complete group board independent from the filtered or paginated
    // signup rows. A stale snapshot can never authorize a second group change.
    const board=!practice&&e.isRaid&&e.status==="scheduled"?h("div",{class:"rg-board",tabindex:"-1"}):null;
    // .394: keep the simulation outside the live group editor and retire it with its snapshot.
    const composition=board&&h("div");
    const groupReceipt=h("p",{class:"rg-receipt",role:"status"});
    board?.addEventListener("change",()=>{groupReceipt.textContent="";});
    let boardGeneration=0;
    function holdBoard(text){
      if(!board)return;
      boardGeneration++;
      composition.replaceChildren();
      board.replaceChildren(h("p",{text}),h("button",{type:"button",class:"rp-btn",text:"Refresh roster",onclick:()=>{
        if(alive())reread("Roster refresh. ","");
      }}));
    }
    async function refreshBoard(event,seats){
      if(!board)return;
      const version=++boardGeneration;
      composition.replaceChildren();
      const live=()=>alive()&&version===boardGeneration;
      if(!event||event.id!==id||!Array.isArray(seats))return holdBoard("Raid groups could not be loaded.");
      try{
        const {renderRaidGroups376}=await import("/static/raid-groups376.js");
        if(!live())return;
        const groupEditor=renderRaidGroups376(h,board,event,seats,async changes=>{
          if(!live())return;
          const payload={eventId:id,revision:event.revision,signupGeneration:event.signupGeneration,groups:changes};
          let message;
          try{
            const result=await api("POST","/api/community/events/decide",payload,{live});
            message=result?.saved===true?"Groups saved.":"Save unconfirmed. Check the current groups before making another change.";
          }catch(ex){
            message=uncertain(ex)?"The reply was lost. Check the current groups before making another change.":
              ex?.status===409?"The roster changed. Review the current groups and try again.":
              explain(ex,"Groups could not be saved.");
          }
          if(!live())return;
          groupReceipt.textContent=message;
          await reread("Raid groups. ",message);
        });
        const draft=h("div");
        const builder=h("details",{class:"comp394-open"},h("summary",{text:"Raid composition builder · Preview confirmed seats"}),draft);
        async function openDraft(){
          if(!live()||!builder.open||draft.firstChild)return;
          draft.textContent="Opening draft…";
          try{
            const {mountRaidComposition394}=await import("/static/raid-composition394.js");
            if(live())mountRaidComposition394(draft,{h,event,groupSeats:seats,groupEditor,live});
          }catch{
            if(live())draft.replaceChildren(h("button",{type:"button",class:"btn small",text:"Retry composition builder",onclick:()=>{
              draft.replaceChildren();openDraft();
            }}));
          }
        }
        builder.addEventListener("toggle",openDraft);
        composition.replaceChildren(builder);
      }catch{if(live())holdBoard("Raid groups could not be displayed.");}
    }
    const showEvent = (ev) => {
      const at = ev && ev.id === id && ev.counts ? orderOf(ev) : null;
      if (!at || !alive() || at[0] < shownAt[0] || at[1] < shownAt[1]) return !!at && alive();
      if(at[0]!==shownAt[0]||at[1]!==shownAt[1])holdBoard("The roster changed. Refresh to check the groups.");
      shownAt = at; counts.textContent = subtitle(ev);
      if (typeof onEvent === "function") onEvent(ev);
      return true;
    };
    const recount = async () => {
      const my = ++countSeq, live = () => my === countSeq && alive(); // only the latest count read may speak; it never replaces rows
      let data = null;
      try { data = await fetchPage(null, live); } catch { data = null; }
      if (live() && !showEvent(data && data.event)) status.textContent = "The answer counts could not be re-read. Reload the page to see the current counts.";
    };
    const reread = async (lead, text) => {
      const my = ++readSeq, live = () => my === readSeq && alive();
      let data = null, failure = null;
      try { data = await fetchPage(null, live); } catch (again) { failure = again; }
      if (!live()) return; // an obsolete readback (a newer one is in flight) or a departed view: nothing is replaced, nothing is said
      if (data) {
        generation++; clear(tbody); put(data.signups); cursor = data.nextCursor; finish(); showEvent(data.event);
        if(data.event?.signupGeneration===shownAt[0]&&data.event?.revision===shownAt[1])refreshBoard(data.event,data.groupSeats);
        else holdBoard("The roster changed during the refresh. Check it again.");
        receiptBar(lead, `${text} The list was re-read from the Worker.`);
      }
      else { holdBoard("Current groups could not be checked."); status.textContent = explain(failure, "The list could not be re-read."); receiptBar(lead, `${text} The list could not be re-read; reload the page before deciding again.`); }
    };
    const firmSeat=s=>s.status==="yes"&&s.decision==="accepted"&&!s.changedSinceRsvp&&!s.offer;
    const rosterCell = (s) => {
      const state=h("span"), limit=h("p",{class:"muted small"});
      const showState=()=>{
        const prior=s.changedSinceRsvp, firm=firmSeat(s), offer=s.offer;
        state.className="rp-decision"+(s.status==="no"?"":prior||offer?" rp-before":firm?" rp-firm":s.decision==="bench"?" rp-wait":"");
        state.textContent=s.status==="no"?"Unavailable":prior?(s.decision?"Previously "+DECISION_WORDS[s.decision]:"Earlier reply"):
          offer?(offerExpired374(offer)?"Expired · moving to standby":offer.flagged&&e.canManage?"Follow up · awaiting confirmation":"Awaiting confirmation"):
          firm?(s.groupNumber?"Confirmed · Group "+s.groupNumber:"Confirmed"):s.decision==="accepted"?"Accepted tentative":s.decision==="bench"?"Waitlisted":s.decision==="declined"?"Declined":"Awaiting decision";
        limit.textContent=offer?(offer.deadline>0?"Deadline · ":"")+seatDeadline374(offer):"";
      };
      showState();
      if (!(e.canManage && s.ref)) return h("td", null, state,limit);
      const pick = selectOf([{ key: "accepted", label:e.isRaid?"Offer seat":"Accepted" }, { key: "bench", label: "Standby" }, { key: "declined", label: "Declined" }], s.decision || "", { placeholder: "no decision" });
      pick.setAttribute("aria-label", "Roster decision");
      const saveBtn = h("button", { class: "btn small", type: "button", text: "Save" });
      const sampleHistory = practice && h("p",{class:"muted small",hidden:true,text:"Sample raids · Hyjal Summit and Barrow Deeps · One no-show each."});
      const warning = repeat(s) && h(practice?"button":"a",{class:"repeat399",
        ...(practice?{type:"button","aria-expanded":"false",onclick:event=>{
          sampleHistory.hidden = !sampleHistory.hidden;
          event.currentTarget.setAttribute("aria-expanded",String(!sampleHistory.hidden));
        }}:{href:"#/community/raid-attendance"}),
        text:`Repeat no-show · ${s.repeatNoShows} prior raids · Review history`});
      if (warning) {
        warning.id = "repeat399-" + nextRow;
        pick.setAttribute("aria-describedby",warning.id);
      }
      const decisionCell = () => h("td", null, state,limit,warning,sampleHistory,h("div",{class:"rp-decide"},pick,saveBtn));
      if (practice) {
        pick.disabled = saveBtn.disabled = true;
        return decisionCell(); // No write handlers on sample controls.
      }
      const preventReoffer=()=>{saveBtn.disabled=!!e.isRaid&&pick.value==="accepted"&&s.decision==="accepted";};
      pick.addEventListener("change",preventReoffer);preventReoffer();
      const born = generation, owned = () => alive() && born === generation; // this row's controls: the view alive and the rows not replaced since they were drawn
      saveBtn.addEventListener("click", async () => {
        const contextRead = readSeq; // A newer authoritative roster read supersedes this command's context refresh immediately.
        const sent = { ref: s.ref, decision: pick.value || null, revision: s.decisionRevision || 0 }, prior = typeof s.decision === "string" ? s.decision : null; // the row as this command sees it
        saveBtn.disabled = true; pick.disabled = true;
        const settle = () => { if (owned()) { pick.disabled = false; preventReoffer(); } };
        try {
          const out = await api("POST", "/api/community/events/decide", { eventId: id, entries: [sent] }, { live: owned });
          if (!owned()) { showEvent(out && out.event); return; } // the page moved on, or the rows were replaced, while the Worker answered: the Worker's state stands and the current rows show it; nothing is said here (BROWSER-03: a newer event still updates the counts while this view is alive)
          const r = out && Array.isArray(out.results) ? out.results.find((x) => x && typeof x === "object" && x.ref === sent.ref) : null;
          const acknowledged = !!r && (r.result === "ok" || Object.prototype.hasOwnProperty.call(REFUSED_WORDS, r.result)) && Number.isInteger(r.revision);
          if (!acknowledged) throw new ApiError(200, { error: "unreadable_answer" }); // .104 (F100-1): no closed receipt is a lost answer, never "nothing changed"
          if (r.result === "ok") {
            const changed = r.decision === sent.decision && r.revision === sent.revision + 1; // exact typed equality: one of the three words, or null
            const noop = sent.decision === null && prior === null && r.decision === null && r.revision === sent.revision; // a clear of an undecided row: the Worker stores nothing and says so at the unchanged revision
            if (!(changed || noop)) throw new ApiError(200, { error: "unreadable_answer" }); // any other receipt does not acknowledge this command
            if(e.isRaid&&(r.decision==="accepted"||s.offer||prior==="accepted")){
              await reread("Decision saved. ",r.decision==="accepted"?"Check the member’s confirmation status and deadline.":"The prior seat has been released.");return;
            }
            s.decision = r.decision; s.decisionRevision = r.revision; s.offer=null;
            showState();
            toast(noop ? "No decision to clear." : r.decision ? `Roster: ${DECISION_WORDS[r.decision] || r.decision}.` : "Decision cleared.", "good");
            if (board) { await reread("Roster. ", "Decision recorded."); return; }
            if (!showEvent(out.event)) recount(); // BROWSER-03: a receipt whose event is missing or unreadable re-reads the counts
            settle(); finish();
            return;
          }
          await reread("Not decided. ", REFUSED_WORDS[r.result]);
        } catch (ex) {
          if (!owned()) return; // a failure reported after the page moved on, or after the rows were replaced, changes nothing here
          if (uncertain(ex)) { await reread("Roster answer lost. ", "The decision may have been stored. Check the row before deciding again."); return; }
          toast(explain(ex, "Nothing was decided."), "bad"); settle();
          if (ex && (ex.status === 403 || ex.status === 503)) refreshCommunity({ live: () => owned() && contextRead === readSeq }); // A pending newer reread owns the table before its response replaces the rows.
        }
      });
      return decisionCell();
    };
    const put = (rows) => {
      for (const s of rows) {
        const tr = organizerActionRow(columns, [
        h("td", { text: s.displayName || "(no name)" }),
        h("td", null, h("span",{class:"rp-response","data-answer":s.changedSinceRsvp?"earlier":s.status,text:RSVP_LABELS[s.status] || s.status}), s.changedSinceRsvp ? [" ", h("span", { class: "badge warn", text: "before the time changed" })] : null),
        h("td", { text: s.character || "—" }),
        h("td", null, s.raidRole ? [rrIcon(s.raidRole), " ", RAID_ROLE_LABELS[s.raidRole] || s.raidRole] : "—"),
        rosterCell(s),
        ], true);
        sequence.set(tr,nextRow++);
        byRow.set(tr, s);
        tbody.appendChild(tr);
      }
    };
    const finish = () => {
      const choice = decisionFilter.value || "all", tokens=fold(find.value).split(/\s+/).filter(Boolean);
      const rows = Array.from(tbody.childNodes), ranked = rows.slice(), suggestions=new Set();
      const sortKey=order.value;
      const compare=(a,b)=>sequence.get(a)-sequence.get(b);
      ranked.sort((a,b)=>sortKey==="all"?compare(a,b):
        fold(byRow.get(a)[sortKey]).localeCompare(fold(byRow.get(b)[sortKey]))||compare(a,b));
      // Preserve the original controls, their outstanding writes and any unsaved choices.
      if(ranked.some((tr,i)=>tr!==rows[i]))for(const tr of ranked)tbody.appendChild(tr);
      let shown = 0;
      for (const tr of ranked) {
        const signup = byRow.get(tr);
        const words=fold([signup.displayName,signup.character,signup.signupClass,signup.signupSpec?.replaceAll("-"," ")].filter(Boolean).join(" "));
        const matches=choice==="all"||choice==="confirmed"&&firmSeat(signup)||
          choice==="pending"&&signup.offer&&!offerExpired374(signup.offer)||
          choice==="flagged"&&signup.offer?.flagged&&!offerExpired374(signup.offer)||
          choice==="expired"&&signup.offer&&offerExpired374(signup.offer)||
          choice==="repeat"&&repeat(signup)||
          signup.status!=="no"&&choice===(signup.decision||"undecided");
        tr.hidden = !matches ||
          (selectedClasses.size>0&&!selectedClasses.has(signup.signupClass||"unknown")) ||
          (answer.value!=="all" && (answer.value==="earlier"?!signup.changedSinceRsvp:answer.value!==signup.status)) ||
          (role.value!=="all" && role.value!==(signup.raidRole||"unset")) || !tokens.every(t=>words.includes(t));
        if(!tr.hidden){
          shown++;
          for(const text of [signup.displayName,signup.character])if(text && suggestions.size<20 && tokens.every(t=>fold(text).includes(t)))suggestions.add(text);
        }
      }
      clear(names);
      for(const value of suggestions)names.appendChild(h("option",{value}));
      more.hidden = !cursor;
      table.hidden = shown === 0;
      if(paintBuilds)paintBuilds();
      summary.textContent = !rows.length&&!cursor?"Nobody has answered yet.":
        (shown?shown+" of "+rows.length+" signups shown.":"No matching signups.")+(cursor?" Only loaded rows are searched. Show more to include the next page.":"");
    };
    for(const c of [decisionFilter,role,answer,order])c.addEventListener("change",finish);
    find.addEventListener("input",finish);
    reset.addEventListener("click",()=>{find.value="";answer.value=role.value=decisionFilter.value=order.value="all";finish();find.focus();});
    const fetchPage = async (c, live) => api("GET", `/api/community/event?id=${encodeURIComponent(id)}${c ? `&cursor=${encodeURIComponent(c)}` : ""}`, undefined, live ? { live } : {});
    put(firstPage); finish();
    if (practice) {
      const sample = frame("PRACTICE · Hyjal Summit 20",
        h("p",{text:"Private preview with two sample no-shows. Decisions are disabled. The sample is excluded from attendance and raid totals."}),
        table);
      sample.classList.add("rp-signups");
      return sample;
    }
    more.addEventListener("click", async () => {
      more.disabled = true;
      const my = readSeq, live = () => my === readSeq && alive(); // a list read that replaces the table while this page is in flight makes the page obsolete (F4b.2)
      try {
        const data = await fetchPage(cursor, live);
        if (!live()) return; // the table was replaced meanwhile: this page and its cursor belong to the old rows
        put(data.signups); cursor = data.nextCursor; finish();
      } catch (ex) {
        if (!live()) return;
        if (codeOf(ex) === "cursor_stale") {
          toast(COMMUNITY_ERRORS.cursor_stale);
          const again = ++readSeq, still = () => again === readSeq && alive();
          try {
            const data = await fetchPage(null, still);
            if (!still()) return;
            generation++; clear(tbody); put(data.signups); cursor = data.nextCursor; finish(); showEvent(data.event);
            if(data.event?.signupGeneration===shownAt[0]&&data.event?.revision===shownAt[1])refreshBoard(data.event,data.groupSeats);
          } catch (again2) { if (still()) status.textContent = explain(again2, "The list could not be read."); }
          return;
        }
        status.textContent = explain(ex, "The list could not be read.");
      } finally { if (alive()) more.disabled = false; }
    });
    const panel=frame(e.openInterest?"Signups & seat offers":"Signups, assignments & waitlist", counts,
      e.openInterest&&e.status==="scheduled"&&sec(e.startsAt)>nowSec()&&h("p",{text:"Eligible raiders can sign up even when interest exceeds the roster size. Leaders choose who receives an offer. Only confirmed raiders appear in groups."}),
      e.isRaid&&e.canManage&&e.status==="scheduled"&&sec(e.startsAt)>nowSec()&&h("p",{class:"muted small",
        text:"Offer a seat to ask the raider to confirm. Check outstanding offers 48 hours before the raid. Unconfirmed offers move to standby 24 hours before the start. Later offers allow two hours to respond, up to the start time."}),
      controls, names, summary, status, table, h("div", { class: "btn-row" }, more));
    panel.classList.add("rp-signups");
    import("/static/raid-ui357.js").then(ui=>{
      paintBuilds=ui.paintRoster357(h,panel,controls,
        ()=>Array.from(tbody.rows,tr=>[tr,byRow.get(tr)]),set=>{selectedClasses=set;},finish);
    }).catch(()=>{ /* Retain all standard filters even if optional art cannot load. */ });
    if(!board)return panel;
    refreshBoard(e,groupSeats);
    const jump=h("button",{type:"button",class:"btn small",text:"Jump to signups",onclick:()=>find.focus()});
    return h("div",{class:"stack"},frame("Raid groups",jump,raidInvites395(e),composition,groupReceipt,board),panel);
  }
  // ---------- the own trial ----------
  async function communityTrial(body) {
    try {
      const data = await api("GET", "/api/community/trial/me");
      const t = data.trial;
      if (!t) { add(body, frame("My trial", null, h("p", { text: "No trial is recorded for you." }), h("p", { class: "muted small", text: TRIAL_ABOUT }))); return; }
      const open = t.status === "active" || t.status === "extended";
      add(body, frame("My trial", h("span", { class: "badge " + (t.status === "passed" ? "green" : open ? "warn" : "muted"), text: TRIAL_WORDS[t.status] || t.status }),
        h("dl", { class: "kv" },
          h("dt", { text: "Started" }), h("dd", { text: fmtDay(sec(t.startedAt)) }),
          h("dt", { text: open ? "Review due" : "Review was due" }), h("dd", { text: fmtDayUtc(sec(t.reviewDueAt)) }),
          t.outcome ? [h("dt", { text: "Outcome" }), h("dd", { text: `${TRIAL_WORDS[t.status] || t.status}${t.reason ? ` (${TRIAL_REASONS[t.reason] || t.reason})` : ""}` })] : null,
          h("dt", { text: "Last change" }), h("dd", { text: fmtDateTime(sec(t.updatedAt)) })),
        h("p", { class: "muted small", text: TRIAL_ABOUT })));
    } catch (e) {
      add(body, frame("My trial", null, readFailureBox(e, "Your trial could not be read.", () => { if (!body.isConnected) return; clear(body); communityTrial(body); })));
      if (e && (e.status === 403 || e.status === 503)) refreshCommunity();
    }
  }
  // ---------- the own dues ----------
  async function communityDues(body) {
    const holder = h("div", { class: "stack dues" });
    add(body, holder);
    const reload = async () => {
      try {
        const data = await api("GET", "/api/community/contributions/me");
        if (holder.isConnected) draw(data);
      } catch (e) {
        clear(holder);
        holder.appendChild(frame("My contributions", null, readFailureBox(e, "Your receipts could not be read.", reload)));
      }
    };
    function draw(data) {
      clear(holder);
      const L = data.ledger, M = data.mailReference || {};
      const receipts = h("tbody");
      for (const r of L.receipts) receipts.appendChild(h("tr", null, h("td", { text: fmtShort(sec(r.observedAt)) }), h("td", { text: SOURCE_WORDS[r.source] || r.source }), h("td", { class: "num", text: gold(r.amountCopper) }), h("td", { class: "num", text: gold(r.allocatedCopper) }), h("td", { class: "num", text: gold(r.unallocatedCopper) }), h("td", { text: r.voidedAt ? `voided ${fmtShort(sec(r.voidedAt))}` : r.status })));
      add(holder, [
        frame("My contributions", null,
          h("p", null, "To contribute voluntarily, mail any amount of in-game gold to ", h("strong", {text:"Fern Melder"}), "."),
          M.reference ? h("p", null, "For a matched receipt, put ", h("code", {text:M.reference}), " in the mail subject.") : null,
          L.complete ? null : noticeBox("warn", "icon-warning", h("p", {text:"Some receipts are unavailable. Contact an officer for help."}))),
        L.obligations?.length ? h("details", { class: "card" },
          h("summary", { text: "Historical ledger entries" }),
          h("ul", null, ...L.obligations.map(row => h("li", { text:
            fmtShort(sec(row.periodStart)) + " · Recorded " + gold(row.amountCopper) + " · Paid " + gold(row.paidCopper)
          })))) : null,
        frame("Payments", L.unallocatedCopper ? h("span", { class: "badge green", text: `credit ${gold(L.unallocatedCopper)}` }) : null,
          h("p", { class: "muted small", text: "In-game transfers an officer matched to you, including any historical allocations and remaining credit." }),
          L.receipts.length ? h("div", { class: "table-wrap" }, h("table", { class: "data" }, h("thead", null, h("tr", null, h("th", { text: "Seen" }), h("th", { text: "Source" }), h("th", { class: "num", text: "Amount" }), h("th", { class: "num", text: "Applied" }), h("th", { class: "num", text: "Credit" }), h("th", { text: "Status" }))), receipts)) : h("p", { text: "No payments have been recorded for you yet." })),
      ]);
    }
    await reload();
  }

  // ---------------------------------------------------------------- community (.98): the organizer's event pages
  // Scheduling, editing, cancelling and attendance (community-events.ts, organizers only: SITE_ADMINS or COMMUNITY_ORGANIZERS
  // with a confirmed character). Every write carries the event's revision; every refusal is shown in words with the fresh
  // event the Worker returns. Recording attendance never touches a role; a member who no longer qualifies is "withheld".
  const EVENT_LIMITS = { titleMax: 80, detailsMax: 500, durationMin: 15, durationMax: 720, capacityMax: 100 };
  /** .101: an accessible name on a control that has no visible label of its own (a filter, a per-row select). */
  const named = (el, label) => { el.setAttribute("aria-label", label); return el; };
  /**
   * .103 (the F1 rule of .100 for every operation keyed by an id the form made once): the answer to a write was lost, so
   * the outcome is unknown. The caller froze the exact payload; this locks the form and offers the only two ways out:
   * retry THOSE bytes (the Worker answers a stored operation with its original result, never doubling) or check whether
   * it was stored. `retry()` and `check()` answer "done" | "lost" | "found" | "absent" | "unproven";
   * an unproven absence keeps the frozen operation locked. Nothing is edited or re-sent on its own.
   */
  /** Why a committed write's re-read showed nothing: the Worker's `withheld` codes, in words. */
  const WITHHELD_WORDS = {
    reader_refused: "your standing could not be confirmed at that instant",
    contribution_overflow: "an amount in it is outside the range the site shows exactly",
    target_unqualified: "that member no longer qualifies to be shown",
  };
  /** .108: an event route's committed answer whose re-read was withheld (`event: null` with a `hydration` reason) is a valid receipt, never a lost answer. */
  const HYDRATION_WORDS = { refused: "your standing could not be confirmed at that instant", too_large: "it has more answers than the page can show safely" };
  const eventWithheld = (out) => !!out && typeof out === "object" && out.event === null && Object.prototype.hasOwnProperty.call(HYDRATION_WORDS, out.hydration);
  /** .108: a property the answer itself carries (an array, a string or null carries none). */
  const owns = (o, k) => !!o && typeof o === "object" && !Array.isArray(o) && Object.prototype.hasOwnProperty.call(o, k);
  /**
   * .102 (F96-2), shared since .106: a committed result's receipt lives OUTSIDE the page view (a bar on the document, like the
   * reload notice): a later refused read clears the private view, a changed context redraws the page, and the receipt stays
   * until Dismiss or a navigation. It offers no undo and states only what the Worker answered.
   */
  function receiptBar(lead, text) {
    for (const old of document.querySelectorAll(".receipt-bar")) old.remove();
    // CL2-103 (12 Nov 2026): the outcome is announced to screen readers.
    const bar = h("div", { class: "notice receipt-bar", role: "status", "aria-atomic": "true" }, noticeBox("info", "icon-shield",
      h("p", null, h("strong", { text: lead }), text),
      h("div", { class: "btn-row" }, h("button", { class: "btn small", type: "button", text: "Dismiss", onclick: () => { bar.remove(); stackBars(); } }))));
    document.body.appendChild(bar);
    stackBars();
    window.addEventListener("hashchange", () => { bar.remove(); stackBars(); }, { once: true }); // a deliberate navigation ends it; a redraw of the same page does not
  }
  function lostAnswer({ pending, lock, retry, check, what, unprovenMessage }) {
    clear(pending);
    lock(true);
    const retryBtn = h("button", { class: "btn small", type: "button", text: "Retry the same" });
    retryBtn.addEventListener("click", async () => {
      retryBtn.disabled = true;
      const r = await retry();
      if (r === "lost") { toast("The answer was lost again. Try once more, or check whether it was stored.", "bad"); retryBtn.disabled = false; }
    });
    const checkBtn = check ? h("button", { class: "btn small", type: "button", text: "Check whether it was stored" }) : null;
    if (checkBtn) checkBtn.addEventListener("click", async () => {
      checkBtn.disabled = true;
      const r = await check();
      if (r === "absent") { clear(pending); lock(false); toast("Nothing was stored under this form's id; you may change it and send again."); }
      else if (r === "unproven") { toast(unprovenMessage || "The current list does not establish whether this operation was stored. Retry the same operation to check its status."); checkBtn.disabled = false; }
      else if (r === "lost") { toast("The check did not answer.", "bad"); checkBtn.disabled = false; }
    });
    pending.appendChild(noticeBox("warn", "icon-warning",
      h("p", null, h("strong", { text: "The answer was lost. " }), `${what} may have been stored. Nothing is changed, made anew or sent again on its own: retry the SAME operation (a stored one is answered with its original result, never doubled)${check ? ", or check first whether it was stored" : ""}.`),
      h("div", { class: "btn-row" }, retryBtn, checkBtn)));
  }
  const ATTENDANCE_STATES = ["present", "absent", "excused", "unknown"];
  const ORGANIZER_ERRORS = {
    not_organizer: "Only the event organizer, assigned raid assistants, High Council, War Heads and site administrators can manage this event.",
    not_event_organizer: "This event belongs to another organizer. Only that organizer, assigned raid assistants, High Council, War Heads or a site administrator can change it.",
    not_creator: "Scheduling events is for officers (the Leader, the High Council, Officers and Raid Leaders), guild organizers and site administrators.",
    capacity_below_signups: "The capacity cannot go below the places already taken. Lower it after the answers change.", capacity_below_accepted: "The capacity cannot go below the members already accepted on the roster. Bench or decline someone first.",
    op_conflict: "A different event was already created from this form. Reload the page to start a new one.",
    invalid_title: "Give the event a title of 1 to 80 characters, without control or text-direction characters.", // CL2-135
    invalid_details: "The details are too long (up to 500 characters) or contain characters the form does not accept.",
    invalid_starts_at: "Choose a start no more than a day in the past and within the next year.",
    invalid_duration_min: "The duration is 15 minutes to 12 hours.",
    invalid_capacity: "The capacity is 1 to 100 places, or empty for no limit.",
    invalid_role_targets: "Each wanted role is 0 to 100.",
    composition_targets_over_capacity: "Reduce the class and spec targets in Discord under Signup details & targets, or raise the event capacity.",
    role_targets_over_capacity: "The wanted roles add up to more than the event's places. Lower them or raise the places.", // CL2-139
    invalid_entries: "The attendance entries are not valid.",
    event_not_started: "Attendance can be recorded once the event has started.",
    invalid_op_id: "The form's operation id is not valid; reload the page.",
  };
  // .106: the organizer's own wording for a stale edit or cancel (the shared code keeps the member's RSVP wording in COMMUNITY_ERRORS)
  const ORGANIZER_STALE = "This event changed since this page loaded: another organizer edited or cancelled it, or its answers moved on. The form now shows the current event; apply your change again if it still fits.";
  for (const [k, v] of Object.entries(ORGANIZER_ERRORS)) if (!(k in COMMUNITY_ERRORS)) COMMUNITY_ERRORS[k] = v; // the member wording of a shared code stays
  const localDT = (sec) => { const d = new Date(sec * 1000); const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
  const fromLocalDT = (v) => { const t = Date.parse(v); return Number.isFinite(t) ? Math.floor(t / 1000) : null; };
  // Keep the two editors in sync. Only flag a single, explicit English
  // date outside the event in every time zone (UTC−12 through UTC+14).
  function writtenDate388(text, start, end) {
    const dates = [...text.matchAll(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?[ \t]+(0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?\b(?:,?[ \t]+(20\d{2})\b)?/gi)];
    if (dates.length !== 1) return "";
    const m = dates[0], after = text.slice((m.index ?? 0) + m[0].length);
    // Skip ranges, clock times and raid sizes such as “Jan 10-man”.
    if (/^(?:[:./]\d|%|[ \t]*(?:[-–—/]|to\b|through\b)[ \t]*(?:man\b|\d{1,2}\b(?!:|\s*[ap]m\b)))/i.test(after)) return "";
    const month = "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(m[1].slice(0,3).toLowerCase()) / 3;
    for (let day = Math.floor((start - 12*3600)/86400); day <= Math.floor((end + 14*3600)/86400); day++) {
      const d = new Date(day * 86400000);
      if (d.getUTCMonth() === month && d.getUTCDate() === Number(m[2]) && (!m[3] || d.getUTCFullYear() === Number(m[3]))) return "";
    }
    return m[0];
  }
  /** .126: calendar edits must preserve the saved instant, including the second occurrence of a repeated hour. */
  function eventStartControl(initial, raid = false) {
    const original = initial ? sec(initial.startsAt) : null;
    const readZone = () => { try { return DT().resolvedOptions().timeZone || null; } catch { return null; } };
    const zone = readZone();
    const utcInput = (t) => isoOf(t).slice(0, 16);
    const start = h("input", { type: "datetime-local", value: original === null ? localDT(Math.ceil((nowSec() + 86400) / 1800) * 1800) : localDT(original), required: true });
    const mode = selectOf([{ key: "local", label: zone ? `Your time zone (${zone})` : "Your time zone" }, { key: "utc", label: "UTC" }], "local", { placeholder: null });
    const day = raid && h("input", { type:"date", value:start.value.slice(0,10), required:true });
    const clock = raid && h("input", { type:"time", value:start.value.slice(11), required:true });
    const search = raid && h("input", { type:"search", placeholder:"e.g. Chicago or London", autocomplete:"off" });
    const matching = raid && h("span", { class:"hint", role:"status" });
    if (raid) {
      let zones;
      try { zones = Intl.supportedValuesOf("timeZone"); }
      catch { zones = ["America/Chicago","America/Denver","America/Los_Angeles","America/New_York","Asia/Kolkata","Asia/Tokyo","Australia/Sydney","Europe/Berlin","Europe/London"]; }
      const normalize = s => s.replaceAll("_"," ").toLowerCase();
      const filterZones = () => {
        const q = normalize(search.value.trim()), selected = mode.value;
        const results = zones.filter(z => z !== "UTC" && normalize(z).includes(q));
        const keep = selected !== "local" && selected !== "utc" && !results.includes(selected);
        clear(mode);
        add(mode, [h("option",{value:"local",text:zone ? "Your time zone ("+zone+")" : "Your time zone"}),
          h("option",{value:"utc",text:"UTC"}),
          (keep ? [selected,...results] : results).map(z=>h("option",{value:z,text:z.replaceAll("_"," ")}))]);
        mode.value = selected;
        matching.textContent = !q ? "" : results.length ? plural(results.length, "matching zone") + " · Choose below" : "No matching city. Your zone is unchanged.";
      };
      search.addEventListener("input",filterZones);
      search.addEventListener("keydown",ev=>{ if(ev.key === "Enter"){ ev.preventDefault(); mode.focus(); } });
      filterZones();
    }
    function inZone(t, name) {
      if (name === "local") return localDT(t);
      if (name === "utc") return utcInput(t);
      const formatter = new Intl.DateTimeFormat("en-CA", { timeZone:name, calendar:"gregory", numberingSystem:"latn", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hourCycle:"h23" });
      const z = Object.fromEntries(formatter.formatToParts(new Date(t*1000)).map(x=>[x.type,x.value]));
      return z.year+"-"+z.month+"-"+z.day+"T"+z.hour+":"+z.minute;
    }
    const occurrence = h("select", { "aria-label": "Clock change occurrence", "data-event-occurrence": "true" });
    const choices = fieldBox("ev-occurrence", "Clock change occurrence", occurrence);
    choices.hidden = true;
    const preview = h("p", { class: "muted small", "aria-live": "polite" });
    let cache = null, priorMode = "local", error = "", known = null, selected = null;
    const inputKey = () => `${mode.value}|${start.value}|${readZone()}`;
    const parts = (value) => {
      const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
      if (!m) return null;
      const [year, month, day, hour, minute] = m.slice(1).map(Number);
      const d = new Date(0); d.setUTCFullYear(year, month - 1, day); d.setUTCHours(hour, minute, 0, 0);
      return d.getUTCFullYear() === year && d.getUTCMonth() + 1 === month && d.getUTCDate() === day && d.getUTCHours() === hour && d.getUTCMinutes() === minute ? { year, month, day, hour, minute, wall: d.getTime() } : null;
    };
    const sameLocal = (d, p) => d.getFullYear() === p.year && d.getMonth() + 1 === p.month && d.getDate() === p.day && d.getHours() === p.hour && d.getMinutes() === p.minute && d.getSeconds() === 0;
    const label = t => "Your time · " + fmtDateTime(t) + " · " + serverLabel394(t) + " · " + isoOf(t).replace(".000Z", " UTC");
    function refresh() {
      if (start.disabled) return cache;
      const key = inputKey();
      if (cache && cache.key === key) return cache;
      error = ""; choices.hidden = true; clear(occurrence);
      cache = { key, values: [] };
      const p = parts(start.value);
      if (!p) { error = "Enter a valid date and time."; preview.textContent = error; return cache; }
      if (mode.value === "utc") cache.values = [Math.floor(p.wall / 1000)];
      else if (mode.value !== "local") {
        // Sample offsets on either side of a transition. Only instants that project back
        // to this exact wall time may be submitted, including both sides of a fold.
        try {
          const wall = p.wall / 1000, z = mode.value;
          const offsets = new Set([wall-36*3600,wall,wall+36*3600].map(t=>Date.parse(inZone(t,z)+":00Z")/1000-t));
          cache.values = Array.from(offsets, offset=>wall-offset)
            .filter(t=>Number.isSafeInteger(t) && inZone(t,z) === start.value).sort((a,b)=>a-b);
          if (!cache.values.length) error = "This time does not exist in "+z+". Choose another time.";
        } catch { error = "This time zone could not be read. Choose UTC."; cache.values = []; }
      }
      else if (!zone || readZone() !== zone) error = "Your browser's time zone changed or could not be read. Reopen this form, or choose UTC.";
      else {
        // A bounded contemporary-calendar search, using Date fields in the loop and Intl only on its matches.
        // Unsupported offsets or Date/Intl disagreement are refused; UTC remains an unambiguous input path.
        const parsed = new Date(start.value);
        if (!Number.isFinite(parsed.getTime()) || Math.abs(parsed.getTime() - p.wall) > 26 * 3600000) error = "This local time could not be determined. Choose UTC.";
        else try {
          const formatter = new Intl.DateTimeFormat("en-CA", { timeZone: zone, calendar: "gregory", numberingSystem: "latn", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
          for (let i = -1560; i <= 1560; i++) {
            const d = new Date(p.wall + i * 60000);
            if (!sameLocal(d, p)) continue;
            const shown = Object.fromEntries(formatter.formatToParts(d).map((x) => [x.type, x.value]));
            if (Number(shown.year) !== p.year || Number(shown.month) !== p.month || Number(shown.day) !== p.day || Number(shown.hour) !== p.hour || Number(shown.minute) !== p.minute || Number(shown.second) !== 0) { error = "This local time could not be determined. Choose UTC."; cache.values = []; break; }
            cache.values.push(Math.floor(d.getTime() / 1000));
          }
          if (!error && cache.values.length === 0) error = "This local time does not exist because the clocks change. Choose another time, or enter the time in UTC.";
        } catch { error = "This local time could not be determined. Choose UTC."; cache.values = []; }
      }
      if (cache.values.length > 1) {
        choices.hidden = false;
        add(occurrence, [h("option", { value: "", text: "Choose an occurrence" }), ...cache.values.map((t, i) => h("option", { value: String(t), text: `${i === 0 ? "Earlier" : i === cache.values.length - 1 ? "Later" : "Middle"}: ${label(t)}` }))]);
        if (known && known.key === key && cache.values.includes(Math.floor(known.seconds / 60) * 60)) occurrence.value = String(Math.floor(known.seconds / 60) * 60);
        else if (original !== null && cache.values.includes(Math.floor(original / 60) * 60)) occurrence.value = String(Math.floor(original / 60) * 60);
      }
      preview.textContent = error || (cache.values.length > 1 ? "The clocks change at this time. Choose the occurrence you intend." : label(cache.values[0]));
      return cache;
    }
    function value() {
      selected = null;
      const state = refresh();
      if (error || !state || state.values.length === 0) return null;
      let t = state.values[0];
      if (state.values.length > 1) {
        if (!state.values.includes(Number(occurrence.value)) || occurrence.value === "") { error = "Choose which occurrence of this time you intend."; preview.textContent = error; return null; }
        t = Number(occurrence.value);
      }
      // The input has minute precision; an unchanged edit retains the original seconds and UTC offset.
      if (known && known.key === state.key && Math.floor(known.seconds / 60) * 60 === t) t = known.seconds;
      else if (original !== null && Math.floor(original / 60) * 60 === t) t = original;
      preview.textContent = label(t);
      selected = t;
      return t;
    }
    for (const input of raid ? [day, clock] : [start]) {
      const update = () => {
        if (raid) start.value = day.value && clock.value ? day.value+"T"+clock.value : "";
        cache = null; known = null; selected = null; choices.hidden = true;
      };
      input.addEventListener("input", () => { update(); preview.textContent = "Check the start time before saving."; });
      input.addEventListener("change", () => { update(); value(); });
    }
    occurrence.addEventListener("change", () => { error = ""; value(); });
    mode.addEventListener("change", () => {
      const next = mode.value; mode.value = priorMode;
      const t = value(); mode.value = next; priorMode = next;
      if (t !== null) start.value = inZone(t, next);
      if (raid) { day.value = start.value.slice(0,10); clock.value = start.value.slice(11); }
      known = t === null ? null : { key: inputKey(), seconds: t };
      cache = null; value();
    });
    value();
    const zoneField = fieldBox("ev-time-zone", "Time zone", mode,
      raid ? {hint:"Switching zones converts the displayed date and time.",hintBelow:true} : {});
    const fields = raid ? [
      fieldBox("ev-zone-search", "Find a time zone", search, {counter:matching}),
      zoneField,
      fieldBox("ev-start", "Raid date", day, {required:true}),
      fieldBox("ev-time", "Start time", clock, {required:true}),
      choices, preview,
    ] : [zoneField, fieldBox("ev-start", "Starts", start, { required: true }), choices, preview];
    return { start, fields, value, selected: () => selected, error: () => error,
      errorField: () => choices.hidden ? (raid && day.value ? "ev-time" : "ev-start") : "ev-occurrence",
      freeze: (on) => { start.disabled = on; mode.disabled = on; occurrence.disabled = on;
        if (raid) { day.disabled = on; clock.disabled = on; search.disabled = on; } } };
  }
  function raidMetaControls381() {
    const user = S.user, route = currentRoute();
    const query = h("input", { type:"search", placeholder:"Discord name or ID", maxlength:"80", autocomplete:"off" });
    const leader = selectOf([], "", { placeholder:"Organizer (you)" });
    const channel = selectOf([], "", { placeholder:"No meeting room" });
    const post = selectOf([], "", { placeholder:"#raid-signups (default)" });
    const staff = h("p", { class:"muted small" });
    const feedback = h("p", { class:"muted small", role:"status" });
    const find = h("button", { class:"btn small", type:"button", text:"Find leader" });
    const searchBox = h("div",{class:"rc-search381"},fieldBox("ev-leader-query","Find a raid leader",query),find);
    const leaderBox = fieldBox("ev-leader","Raid leader",leader,{hint:"An eligible raid leader can manage this date with you. You keep your organizer access.",hintBelow:true});
    let generation = 0;
    function fill(select, rows, fallback) {
      // Keep any explicit choice even when filtering by a different name.
      const selected = select.value, selectedText = select.selectedOptions[0]?.textContent;
      const options = new Map();
      for (const row of rows) if (/^[1-9]\d{16,19}$/.test(row.id) && row.name) {
        options.set(row.id, row.name + " · " + row.id.slice(-6));
      }
      const count = options.size;
      if (select === leader && selected && selectedText && !options.has(selected)) options.set(selected, selectedText);
      clear(select);
      add(select, [h("option", { value:"", text:fallback }),
        Array.from(options, ([value,text])=>h("option",{value,text}))]);
      if (selected && !options.has(selected)) add(select, h("option",{value:selected,disabled:true,text:"Unavailable · choose another"}));
      select.value = selected;
      return count;
    }
    async function lookup(q) {
      const seq = ++generation;
      const live = () => seq === generation && S.signedIn && user === S.user && route === currentRoute() && leader.isConnected;
      if (!live()) return;
      feedback.textContent = "Checking available leaders and channels…";
      try {
        const data = await api("GET", "/api/community/raid-schedule?raidOptions=1&q=" + encodeURIComponent(q), undefined, {live});
        if (!live()) return;
        if (!Array.isArray(data?.leaders) || !Array.isArray(data.channels) || !Array.isArray(data.posts)) throw Error("Incomplete choices");
        const mayAppoint = data.canDelegate !== false;
        searchBox.hidden = leaderBox.hidden = !mayAppoint;
        if (!mayAppoint) { query.value = ""; leader.value = ""; }
        const count = fill(leader, mayAppoint ? data.leaders : [], "Organizer (you)");
        fill(channel, data.channels, "No meeting room");
        fill(post, data.posts, "#raid-signups (default)");
        clear(staff);
        if (data.posts.some(p=>p.id === "1581033163721805924")) add(staff, ["For a private staff preview, open /raid hub in ",
          h("a", { href:"https://discord.com/channels/1578862258392408185/1581033163721805924", text:"#raid-leads", target:"_blank", rel:"noopener noreferrer" }),
          ". Keep personal information out of the preview."]);
        feedback.textContent = !mayAppoint ? "Only organizers can appoint a co-host. You can still choose the meeting room and Discord destination."
          : q ? count ? plural(count, "matching leader") + ". Choose a name in Raid leader." : "No matches. Try a different Discord name or ID." : "";
      } catch {
        if (live()) {
          clear(staff);
          feedback.textContent = "Couldn’t read the available choices. Try Find leader again or schedule with the defaults.";
        }
      }
    }
    find.addEventListener("click",()=>{
      const q = query.value.trim();
      if (q.length === 1) { feedback.textContent = "Enter at least two characters or a Discord ID."; return; }
      lookup(q);
    });
    query.addEventListener("keydown", ev=>{ if (ev.key === "Enter") { ev.preventDefault(); find.click(); } });
    // Wait until the new form is attached. Searching never schedules a raid.
    Promise.resolve().then(()=>lookup(""));
    return {
      fields:[
        searchBox,
        feedback,
        leaderBox,
        fieldBox("ev-channel","Meeting room",channel),
        fieldBox("ev-post","Discord destination",post,{hint:"Public raids get one thread in #raid-signups, one Discord Event and one @everyone notice in #raid-announcements. Choose #raid-leads for a staff preview without public posts.",hintBelow:true}),
        staff,
      ],
      values:()=>({leaderId:leader.value, channelId:channel.value, postId:post.value}),
      unavailable:()=>[channel,post].find(el=>el.selectedOptions[0]?.disabled)?.id.slice(2),
      freeze:on=>{ for (const el of [query,find,leader,channel,post]) el.disabled = on; },
    };
  }
  /** The event form (new or edit). `initial` is the event or null; `onSave(values)` returns a promise of the saved event. */
  function eventForm(initial, onSave, { cancelEvent = null, raid = initial?.isRaid } = {}) {
    const title = h("input", { type: "text", maxlength: String(EVENT_LIMITS.titleMax), value: initial ? initial.title : "", required: true });
    const details = h("textarea", { rows: "4", maxlength: String(EVENT_LIMITS.detailsMax) });
    details.value = initial ? initial.details : "";
    const time = eventStartControl(initial, raid);
    const meta = raid && !initial ? raidMetaControls381() : null;
    const duration = h("input", { type: "number", min: String(EVENT_LIMITS.durationMin), max: String(EVENT_LIMITS.durationMax), value: String(initial ? initial.durationMin : 180) });
    const capacity = h("input", { type: "number", min: "1", max: String(EVENT_LIMITS.capacityMax), value: initial && initial.capacity ? String(initial.capacity) : "", placeholder: meta ? "1–100" : "no limit" });
    if (meta) details.required = capacity.required = duration.required = true;
    const targets = ["tank", "healer", "damage"].map((r) => h("input", { type: "number", min: "0", max: String(EVENT_LIMITS.capacityMax), value: initial && initial.roleTargets ? String(initial.roleTargets[r]) : "", placeholder: "0", "aria-label": `${RAID_ROLE_LABELS[r]} wanted`, "data-role": r }));
    const err = errorLine(""); err.hidden = true;
    err.setAttribute("tabindex", "-1");
    const targetFields = targets.map(control => {
      const key = `ev-${control.dataset.role}`;
      control.setAttribute("aria-describedby", `err-${key}`);
      control.setAttribute("aria-invalid", "false");
      return h("div", { class: "field", "data-field": key }, h("label", { class: "inline" }, rrIcon(control.dataset.role), " " + RAID_ROLE_LABELS[control.dataset.role], control),
        h("span", { class: "err", hidden: true, id: `err-${key}` }));
    });
    const save = h("button", { class: "btn", type: "submit", text: initial ? "Save changes" : raid ? "Review raid" : "Schedule" });
    const dirtyMark = h("span", { class: "badge warn", text: "unsaved", hidden: true });
    const reminder = h("p", { role:"status", class:"small", "data-date-check":"true" });
    const warning = noticeBox("warn", "icon-warning", reminder);
    const form = h("form", { class: raid ? "stack rc-fields381" : "stack", novalidate: true },
      h("p", { class: "muted small", text: "For public dates, everyone in Olympus Forever can see the creator’s Discord display name and full details in Discord Events, announcements and signup posts. Announcements may also show the creator’s username. After publication, anyone with the event link can preview its title, date, time and duration. Keep private information out of the title and details." }),
      fieldBox("ev-title", "Title", title, { required: true, hint: `Up to ${EVENT_LIMITS.titleMax} characters.` }),
      fieldBox("ev-details", "Details", details, { required: !!meta, hint: "Describe the meeting point and what to bring in up to " + EVENT_LIMITS.detailsMax + " characters." }),
      meta?.fields,
      time.fields,
      fieldBox("ev-duration", "Duration (minutes)", duration, { required: !!meta, hint: "15 minutes to 12 hours." }),
      warning,
      fieldBox("ev-capacity", raid ? "Roster seats" : "Places", capacity, { required: !!meta, hint: raid ? "Set the roster size. More players can sign up and the organizer decides who receives a seat offer." : "How many yes answers take a place. Leave blank for no limit." }),
      h("div", { class: "field" }, h("span", { class: "lab", text: "Wanted roles (optional)" }), h("div", { class: "btn-row rc-targets381" }, targetFields)),
      h("div", { class: "savebar static" }, err, h("div", { class: "btn-row" }, save, dirtyMark, cancelEvent ? h("button", { class: "btn small danger", type: "button", text: "Cancel this event", onclick: cancelEvent }) : null)));
    const fields = new Map([
      ["title", "ev-title"], ["invalid_title", "ev-title"], ["details", "ev-details"], ["invalid_details", "ev-details"],
      ["startsAt", "ev-start"], ["invalid_starts_at", "ev-start"], ["durationMin", "ev-duration"], ["invalid_duration_min", "ev-duration"],
      ["capacity", "ev-capacity"], ["invalid_capacity", "ev-capacity"], ["capacity_below_accepted", "ev-capacity"], ["role_targets_over_capacity", "ev-capacity"], ["composition_targets_over_capacity", "ev-capacity"],
      ["leaderId","ev-leader"], ["channelId","ev-channel"], ["postId","ev-post"],
    ]);
    const report = (field, message) => {
      if (field) return showFieldError(form, field, message);
      err.textContent = message;
      err.hidden = false;
      err.focus();
    };
    function reviewDate() {
      const start = time.selected(), minutes = Number(duration.value);
      const valid = start !== null && Number.isInteger(minutes) && minutes >= EVENT_LIMITS.durationMin && minutes <= EVENT_LIMITS.durationMax;
      const end = start + minutes*60;
      const conflict = valid && (writtenDate388(title.value, start, end) || writtenDate388(details.value, start, end));
      const moved = valid && initial && (start !== sec(initial.startsAt) || minutes !== initial.durationMin);
      const message = [conflict && ("“" + conflict + "” falls outside the scheduled date. Check the date before saving."),
        moved && raid && start !== sec(initial.startsAt) && "Changing the start keeps all replies. For public raids, Olympus mentions previous Yes, Tentative and No respondents, including standby, in #raid-announcements to ask for a new RSVP. The post omits their answers and skips hidden signups and players declined by officers.",
        moved && "Check any times in the title and details. They stay as written."].filter(Boolean).join(" ");
      if (reminder.textContent !== message) reminder.textContent = message;
      warning.hidden = !message;
    }
    form.addEventListener("input", reviewDate);
    form.addEventListener("change", reviewDate);
    reviewDate();
    const markDirty = () => setDirty("community-event", true, dirtyMark);
    form.addEventListener("input", markDirty);
    form.addEventListener("change", markDirty);
    const collect = () => {
      const t = time.value();
      const v = { title: title.value.trim(), details: details.value.trim(), startsAt: t === null ? "" : isoOf(t), durationMin: Number(duration.value) };
      v.capacity = capacity.value.trim() === "" ? null : Number(capacity.value);
      const any = targets.some((x) => x.value.trim() !== "");
      v.roleTargets = any ? Object.fromEntries(targets.map((x) => [x.dataset.role, x.value.trim() === "" ? 0 : Number(x.value)])) : null;
      if (meta) Object.assign(v,meta.values());
      return v;
    };
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      err.hidden = true;
      showFieldError(form, null);
      const v = collect();
      if (!v.title) return report("ev-title", ORGANIZER_ERRORS.invalid_title);
      if (meta && !v.details) return report("ev-details", "Describe the raid and where to meet.");
      if (!v.startsAt) return report(time.errorField(), time.error() || ORGANIZER_ERRORS.invalid_starts_at);
      if (meta && !duration.validity.valid) return report("ev-duration", "Enter a duration of 15 to 720 whole minutes.");
      if (meta && !capacity.validity.valid) return report("ev-capacity", "Enter between 1 and 100 roster seats.");
      const unavailable = meta?.unavailable();
      if (unavailable) return report(unavailable, "Choose an available channel before scheduling.");
      // CL2-139: the server judges places against wanted roles only on a new event or when either changes
      // (community-events.ts), so an older event whose roles already exceed its places stays editable for its other fields.
      const rolesText = (t) => t ? targets.map((x) => String(t[x.dataset.role])).join(",") : "none";
      const placesOrRolesChanged = !initial || v.capacity !== (initial.capacity || null) || rolesText(v.roleTargets) !== rolesText(initial.roleTargets);
      if (placesOrRolesChanged && Number.isInteger(v.capacity) && v.roleTargets && Object.values(v.roleTargets).every(Number.isInteger)
        && Object.values(v.roleTargets).reduce((a, b) => a + b, 0) > v.capacity) return report("ev-capacity", ORGANIZER_ERRORS.role_targets_over_capacity);
      save.disabled = true;
      time.freeze(true); meta?.freeze(true);
      try {
        if (meta) {
          const staff = v.postId === "1581033163721805924";
          const rehearsal = /(?:^|[^a-z0-9])(?:test|pilot)(?:$|[^a-z0-9])|staff preview/i.test(v.title);
          const publication = staff || rehearsal
            ? "This " + (staff ? "staff preview" : "test or pilot") + " will appear on the Olympus calendar without an automatic Discord post or listing."
            : "Olympus will open one thread in #raid-signups, create a Discord Event and notify @everyone once in #raid-announcements. The thread and website share one roster.";
          const selected = key => form.querySelector("#f-ev-"+key)?.selectedOptions[0]?.textContent;
          const start = sec(v.startsAt);
          const extra = h("div", { class:"stack" },
            h("strong", { text:v.title }),
            h("p", { text:fmtDateTime(start)+" · "+serverLabel394(start)+" · "+plural(v.durationMin,"minute") }),
            h("p", { text:[plural(v.capacity,"seat"), selected("leader"), selected("channel"), selected("post")].filter(Boolean).join(" · ") }),
            v.roleTargets && h("p", { text:targets.map(x=>RAID_ROLE_LABELS[x.dataset.role]+" "+v.roleTargets[x.dataset.role]).join(" · ") }),
            h("p", { class:"pre", text:v.details }));
          if (!await confirmBox("Review your raid", publication, "Confirm raid", { extra }) || !form.isConnected) {
            save.disabled = false; time.freeze(false); meta.freeze(false); return;
          }
        }
        const r = await onSave(v);
        if (r === "unchanged") { save.disabled = false; time.freeze(false); meta?.freeze(false); }
        if (r !== "pending") setDirty("community-event", false, dirtyMark); // .109: "pending" = a lost answer waits; the form stays unsaved and the leave guard holds
      } catch (ex) {
        if (!form.isConnected) return;
        save.disabled = false;
        time.freeze(false); meta?.freeze(false);
        const code = codeOf(ex);
        const badRole = code === "invalid_role_targets" && targets.find(control => {
          const value = Number(control.value);
          return !Number.isInteger(value) || value < 0 || value > EVENT_LIMITS.capacityMax;
        });
        const field = fields.get(ex?.data?.field) || fields.get(code) || (badRole && `ev-${badRole.dataset.role}`);
        report(field, explain(ex, "The event could not be saved."));
        if (ex && (ex.status === 403 || ex.status === 503)) refreshCommunity();
      }
    });
    return form;
  }
  async function organizerNewEvent(body, raid) {
    const title = raid ? "Schedule a raid" : "Schedule an event";
    const user = S.user, route = currentRoute();
    const live = () => body.isConnected && S.signedIn && S.user === user && currentRoute() === route;
    let access;
    try { access = await api("GET", "/api/community/raid-schedule?access=1", undefined, {live}); }
    catch (err) { if (live()) add(body, readFailureBox(err, "Scheduling access could not be confirmed.", () => render())); return; }
    if (!live()) return;
    if (!access?.viewer || !(raid ? access.canScheduleRaid : access.canScheduleEvent)) {
      add(body, frame(title, null, noticeBox("info", "icon-shield", h("p", { text: "Check your current organizer role in Discord, then reopen the planner." }),
        h("a", {href:"#/community/raid-planner",text:"Raid planner"}))));
      return;
    }
    const opId = b64url(16); // fixed for this form: a retry after a lost answer replays the same creation (the event's id is this id)
    const destination = payload => {
      if (!can("confirmedGuildData")) return eventHref(opId) + "/edit";
      return eventHref(opId);
    };
    const pending = h("div");
    let frozen = null; // .103: the exact payload whose answer was lost
    const schedule = async (payload) => {
      const out = await api("POST", "/api/community/events", payload, {live});
      if (!live()) return;
      if (eventWithheld(out)) { // .108: a valid withheld receipt: the event (its id IS this form's operation) is stored but cannot be shown now; the form is spent
        frozen = payload; clear(pending); lock(true); setDirty("community-event", false); // .109: stored; leaving the spent form asks nothing
        pending.appendChild(noticeBox("info", "icon-shield", h("p", { text: "This form's event is stored. It cannot be shown to you right now; open it from the calendar later." }), h("div", { class: "btn-row" }, h("a", { class: "btn small", href: eventHref(payload.opId), text: "Open the event" }))));
        receiptBar("Scheduled. ", `The event was stored, but it cannot be shown to you right now (${HYDRATION_WORDS[out.hydration]}). It stands; a retry from this form would be answered, never doubled.`);
        return;
      }
      if (out?.scheduledId !== payload.opId && out?.event?.id !== payload.opId) throw new ApiError(200, { error: "unreadable_answer" });
      toast(out.replay ? "This event was already scheduled from this form." : "Scheduled.", "good");
      setDirty("community-event", false); // .109: stored; the navigation asks nothing
      location.hash = destination(payload);
    };
    let form;
    const lock = (on) => { for (const el of form.querySelectorAll("input, textarea, select, button")) el.disabled = on; };
    form = eventForm(null, async (v) => {
      if (frozen || !live()) return; // an unresolved lost answer: only the two buttons act
      const payload = { opId, viewer: access.viewer, kind: raid ? "raid" : "event", title: v.title, details: v.details, startsAt: v.startsAt, durationMin: v.durationMin };
      if (v.capacity !== null) payload.capacity = v.capacity;
      if (v.roleTargets) payload.roleTargets = v.roleTargets;
      if (raid && v.leaderId) payload.leaderId = v.leaderId;
      if (raid && v.channelId) payload.channelId = v.channelId;
      if (raid && v.postId) payload.postId = v.postId;
      try { await schedule(payload); } catch (ex) {
        if (!uncertain(ex)) throw ex;
        frozen = payload;
        lostAnswer({ pending, lock, what: "The event",
          retry: async () => { try { await schedule(frozen); return "done"; } catch (ex2) { if (uncertain(ex2)) return "lost"; frozen = null; clear(pending); lock(false); toast(explain(ex2, "The event could not be scheduled."), "bad"); return "done"; } },
          check: async () => {
            try {
              const d = await api("GET", "/api/community/raid-schedule?receipt=" + encodeURIComponent(opId), undefined, {live});
              if (!live() || typeof d?.stored !== "boolean") return "lost";
              if (d.stored) { toast("It was stored.", "good"); setDirty("community-event", false); location.hash = destination(frozen); return "found"; }
              frozen = null; return "absent";
            } catch { return "lost"; }
          } });
        return "pending"; // .109: the form stays marked unsaved while the lost answer waits
      }
    }, {raid});
    add(body, frame(title, h("a", { class: "btn small", href: "#/community/raid-planner", text: "Raid planner" }),
      h("p", { class: "muted small", text: raid
        ? "Schedule once for Olympus and Discord. Both share the same signup list. Review the date and posting details before confirming."
        : "Schedule adds this date to the guild calendar and Discord Events. Olympus will post the title, time and details to #announcements with @everyone once. For raid signups, use Schedule a raid." }), form, pending));
  }
  async function organizerEditEvent(body, id) {
    const scoped = !can("confirmedGuildData");
    const read = (scoped ? "/api/community/raid-schedule?edit=" : "/api/community/event?id=") + encodeURIComponent(id);
    const back = () => h("a", {class:"btn small", href:scoped ? "#/community/raid-planner" : eventHref(id), text:scoped ? "Raid planner" : "Back to the event"});
    const holder = h("div", { class: "stack" });
    add(body, holder);
    const draw = (data, message) => {
      clear(holder);
      const e = data.event;
      if (!e) { holder.appendChild(frame("Edit event", null, noticeBox("warn", "icon-warning", h("p", { text: "This event could not be read." })))); return; }
      if (!e.canManage && !e.canEdit) { holder.appendChild(frame(e.title, back(), noticeBox("info", "icon-shield", h("p", { text: ORGANIZER_ERRORS.not_event_organizer })))); return; }
      if (message) holder.appendChild(noticeBox("warn", "icon-warning", h("p", { text: message })));
      const closed = e.status === "cancelled" || sec(e.startsAt) <= nowSec();
      const refused = async (ex, fallback) => {
        const code = codeOf(ex);
        if (ex && ex.data && ex.data.event && ["stale_revision", "event_started", "event_cancelled", "not_event_organizer", "capacity_below_signups"].includes(code)) { draw({ event: ex.data.event }, code === "stale_revision" ? ORGANIZER_STALE : explain(ex, fallback)); return true; } // .106: the organizer's wording for a stale edit/cancel
        return false;
      };
      // .108: a lost answer to a change or a cancellation re-reads the event and says so; a repeat with the old revision is refused, never doubled
      const LOST_EDIT = "The answer was lost, so the event was re-read: check it before changing it again (a repeated change with the old revision is refused, never doubled).";
      const reread = async (message) => {
        try { const d = await api("GET", read); if (!d || !d.event || d.event.id !== e.id) throw new ApiError(200, { error: "unreadable_answer" }); draw(d, message); }
        catch (ex2) { clear(holder); holder.appendChild(frame("Edit event", back(), noticeBox("warn", "icon-warning", h("p", { text: `${message} ${explain(ex2, "The event could not be re-read.")}` })))); }
      };
      const form = eventForm(e, async (v) => {
        const payload = { eventId: e.id, revision: e.revision };
        for (const k of ["title", "details", "startsAt", "durationMin", "capacity", "roleTargets"]) {
          const before = k === "startsAt" ? e.startsAt : e[k];
          if (JSON.stringify(v[k]) !== JSON.stringify(before)) payload[k] = v[k];
        }
        if (Object.keys(payload).length === 2) { toast("Nothing changed."); return "unchanged"; }
        try {
          if (scoped) payload.viewer = e.viewer;
          const out = await api("POST", "/api/community/events/update", payload);
          if (scoped) {
            if (out?.scheduledId !== e.id) throw new ApiError(200, {error:"unreadable_answer"});
            toast(out.unchanged ? "Nothing changed." : "Saved.", "good");
            await reread("");
            return;
          }
          if (eventWithheld(out)) { receiptBar("Saved. ", `The change was stored, but the event cannot be shown to you right now (${HYDRATION_WORDS[out.hydration]}). It stands.`); draw({ event: null }); return; } // .108: a valid withheld receipt
          if (!out || !out.event || out.event.id !== e.id) throw new ApiError(200, { error: "unreadable_answer" }); // .108: the answer is THIS event before anything is shown as saved
          toast(out.unchanged ? "Nothing changed." : "Saved.", "good");
          draw(out);
        } catch (ex) { if (uncertain(ex)) { await reread(LOST_EDIT); return; } if (scoped && codeOf(ex) === "stale_revision") { await reread(ORGANIZER_STALE); return; } if (!(await refused(ex, "The event could not be changed."))) throw ex; }
      }, {
        cancelEvent: closed || !e.canManage ? null : async () => {
          if (!(await confirmBox("Cancel this event?", `"${e.title}" stays in the calendar marked cancelled; answers close. This cannot be undone.`, "Cancel the event", { danger: true }))) return;
          try {
            const out = await api("POST", "/api/community/events/cancel", { eventId: e.id, revision: e.revision });
            if (eventWithheld(out)) { receiptBar("Cancelled. ", `The cancellation was stored, but the event cannot be shown to you right now (${HYDRATION_WORDS[out.hydration]}). It stands.`); draw({ event: null }); return; } // .108: a valid withheld receipt
            if (!out || !out.event || out.event.id !== e.id) throw new ApiError(200, { error: "unreadable_answer" }); // .108: the answer is THIS event
            toast("Cancelled.", "good");
            draw(out);
          } catch (ex) { if (uncertain(ex)) { await reread(LOST_EDIT); return; } if (!(await refused(ex, "The event could not be cancelled."))) toast(explain(ex, "The event could not be cancelled."), "bad"); }
        },
      });
      if (closed) { for (const el of form.querySelectorAll("input, textarea, select, button")) el.disabled = true; }
      holder.appendChild(frame(`Edit: ${e.title}`, h("div", { class: "btn-row" }, back(), e.canManage && feat("attendance") ? h("a", { class: "btn small", href: `${eventHref(e.id)}/attendance`, text: "Attendance" }) : null),
        closed ? noticeBox("info", "icon-clock", h("p", { text: e.status === "cancelled" ? "This event is cancelled; it cannot be changed." : "This event has started; it cannot be changed any more." })) : null,
        h("p", { class: "muted small", text: `Revision ${e.revision}. Members who answered see a note when the start moves.` }), form));
    };
    try { draw(await api("GET", read)); } catch (e) { clear(holder); holder.appendChild(frame("Edit event", back(), readFailureBox(e, "The event could not be read.", () => { if (!body.isConnected) return; clear(body); organizerEditEvent(body, id); }))); }
  }
  async function organizerAttendance(body, id) {
    const holder = h("div", { class: "stack" });
    add(body, holder);
    let cursor = null;
    const rows = new Map(); // ref → row element
    const draw = async (message) => {
      clear(holder);
      rows.clear();
      let data;
      try {
        data = await api("GET", `/api/community/event/attendance?id=${encodeURIComponent(id)}`);
      } catch (e) {
        holder.appendChild(frame("Attendance", h("a", { class: "btn small", href: eventHref(id), text: "Back" }), readFailureBox(e, "The attendance list could not be read.", () => { if (holder.isConnected) draw(message); })));
        if (e && (e.status === 403 || e.status === 503)) refreshCommunity();
        return;
      }
      const e = data.event;
      cursor = data.nextCursor;
      const started = e && sec(e.startsAt) <= nowSec() && e.status !== "cancelled";
      const writable = started && !data.attendanceLocked;
      if (message) holder.appendChild(noticeBox("warn", "icon-warning", h("p", { text: message })));
      const columns = ["Member", "Answer", "Attendance", "Note", "Action"];
      const tbody = h("tbody");
      const status = h("p", { class: "muted small" });
      const importArea = h("div");
      const progress = h("span", {class:"small",role:"status"});
      const followup = named(selectOf([
        {key:"all",label:"Everyone"}, {key:"open",label:"Unrecorded or unknown"},
        {key:"missed",label:"No-shows on this date"}, {key:"history",label:"Any no-shows"}, {key:"repeat",label:"Repeat no-shows (2+)"},
        {key:"seats",label:"Confirmed seats to check"}
      ],"all",{placeholder:null}), "Filter attendance");
      const updateProgress = () => {
        let present = 0, pending = 0, missed = 0, visible = 0;
        for (const tr of rows.values()) {
          const open = !tr.dataset.mark || tr.dataset.mark === "unknown";
          if (open) pending++;
          if (tr.dataset.mark === "present") present++;
          if (tr.dataset.mark === "no_show") missed++;
          tr.hidden = (followup.value === "open" && !open) || (followup.value === "missed" && tr.dataset.mark !== "no_show")
            || (followup.value === "history" && +tr.dataset.missed < 1) || (followup.value === "repeat" && +tr.dataset.missed < 2)
            || (followup.value === "seats" && (!open || tr.dataset.confirmed !== "yes"));
          if (!tr.hidden) visible++;
        }
        progress.textContent = `${visible} of ${rows.size} loaded · ${present} present · ${missed} no-show${missed===1?"":"s"} · ${pending} to review${cursor ? " · More names available below" : ""}`;
      };
      followup.addEventListener("change", updateProgress);
      const more = h("button", { class: "btn small", type: "button", text: "Show more", hidden: !cursor });
      const row = (a) => {
        const choices = ATTENDANCE_STATES.map((k) => ({ key: k, label: ATTENDANCE_WORDS[k] }));
        if (a.noShowSeat || a.noShow) choices.push({ key:"no_show", label:"No-show" });
        const state = named(selectOf(choices, a.noShow ? "no_show" : a.attendance?.state || "", { placeholder: "not recorded" }), "Attendance state");
        state.classList.add("rp-attendance-state");
        const reason = named(selectOf([{ key: "late", label: REASON_WORDS.late }, { key: "left_early", label: REASON_WORDS.left_early }], a.attendance && a.attendance.reasonCode ? a.attendance.reasonCode : "", { placeholder: "no note" }), "Attendance note");
        const saveBtn = h("button", { class: "btn small", type: "button", text: a.attendance ? "Change" : "Record" });
        const note = h("span", { class: "muted small", text: a.attendance ? `recorded ${fmtShort(sec(a.attendance.recordedAt))}` : "" });
        const history = h("div", {class:"rp-no-show-history small"});
        const otherMisses = Math.max(0, (a.noShowCount || 0) - (a.noShow ? 1 : 0));
        const tr = organizerActionRow(columns, [
          h("td", null, a.displayName || "(no name)", history),
          h("td", null,h("span",{class:"rp-response","data-answer":a.rsvp||"unknown",text:a.rsvp ? RSVP_LABELS[a.rsvp] || a.rsvp : "—"})),
          h("td", null, state), h("td", null, reason), h("td", null, saveBtn, " ", note),
        ]);
        const showRecord = () => {
          tr.dataset.confirmed = a.noShowSeat ? "yes" : "no";
          tr.dataset.mark = a.noShow ? "no_show" : a.attendance?.state || "";
          const total = otherMisses + (a.noShow ? 1 : 0);
          tr.dataset.missed = String(total);
          clear(history);
          if (total) history.appendChild(h("span",{class:"rp-response","data-answer":total>1?"absent":"tentative",text:`${total} no-show${total===1?"":"s"}`}));
          if (a.lastOtherNoShowAt) history.appendChild(h("span",{class:"muted",text:`Last on another date · ${fmtShort(sec(a.lastOtherNoShowAt))}`}));
        };
        showRecord();
        const enable = () => {
          state.disabled = !writable;
          reason.disabled = !writable || state.value !== "present";
          saveBtn.disabled = !writable;
        };
        state.addEventListener("change", enable);
        enable();
        saveBtn.addEventListener("click", async () => {
          if (!state.value) { toast(ORGANIZER_ERRORS.invalid_entries, "bad"); return; }
          saveBtn.disabled = state.disabled = reason.disabled = true;
          const entry = { ref: a.ref, state: state.value, reasonCode: state.value === "present" && reason.value ? reason.value : null, revision: a.attendance ? a.attendance.revision : 0 };
          if (entry.state === "no_show") entry.seat = a.noShowSeat;
          try {
            const out = await api("POST", "/api/community/attendance/record", { eventId: id, entries: [entry] });
            if (!out || !Array.isArray(out.results)) throw new ApiError(200, { error: "unreadable_answer" }); // .104 (F100-1)
            const r = out.results.find((x) => x.ref === a.ref) || {};
            if (r.result === "ok" && r.entry) {
              if (r.superseded) { await draw("A newer record replaced your change. Review the current attendance."); return; }
              toast("Recorded.", "good");
              a.attendance = r.entry.attendance;
              a.noShow = entry.state === "no_show";
              if (!a.attendance.reasonCode) reason.value = "";
              showRecord();
              note.textContent = `recorded ${fmtShort(sec(a.attendance.recordedAt))}`;
              saveBtn.textContent = "Change";
            }
            // .106 (Codex's .98 review, item 1): the write stands, but the Worker withheld the member's details: their row (name,
            // answer, state, note) leaves the page; the receipt of the organizer's own write stays, outside the list and without them
            else if (r.result === "ok" && !r.entry && r.withheld === "target_unqualified") { withhold(a.ref); receiptBar("Recorded. ", `Your attendance record was stored; ${WITHHELD_WORDS.target_unqualified}, so their row is withheld. The record stands; a retry would be answered, never doubled.`); }
            else if (r.result === "ok" && !r.entry) { withhold(a.ref); receiptBar("Recorded. ", "Your attendance record was stored, but the Worker could not show the row; it is withheld. The record stands."); }
            else if (r.result === "stale_revision") { toast("This row changed meanwhile; the list is reloaded.", "bad"); await draw(); return; }
            else if (r.result === "unknown_member") { withhold(a.ref); toast("Nothing recorded: that member no longer qualifies to be shown, so their row is withheld.", "bad"); }
            else toast(ORGANIZER_ERRORS.invalid_entries, "bad");
          } catch (ex) {
            const code = codeOf(ex);
            if (uncertain(ex)) { await draw("The answer was lost; the list was re-read to show what was recorded."); return; } // .104: reconcile by re-reading
            if (code === "no_show_changed") { await draw("The raid, seat or access changed. Review the refreshed list before recording a no-show."); return; }
            if (ex && ex.data && ex.data.event && ["event_not_started", "event_cancelled", "calendar_full"].includes(code)) { await draw(explain(ex, "Nothing was recorded.")); return; }
            toast(explain(ex, "Nothing was recorded."), "bad");
            if (ex && (ex.status === 403 || ex.status === 503)) refreshCommunity();
          } finally { enable(); if (tr.isConnected) updateProgress(); }
        });
        rows.set(a.ref, tr);
        return tr;
      };
      const put = (list) => { for (const a of list) tbody.appendChild(row(a)); status.textContent = tbody.firstChild ? "" : "Nobody has answered or been recorded yet."; };
      const withhold = (ref) => { const tr = rows.get(ref); if (tr) tr.remove(); rows.delete(ref); if (!tbody.firstChild) status.textContent = "No member who can be shown is on this list."; }; // .106: a protected row leaves the page
      put(data.attendance || []);
      updateProgress();
      more.addEventListener("click", async () => {
        more.disabled = true;
        try { const next = await api("GET", `/api/community/event/attendance?id=${encodeURIComponent(id)}&cursor=${encodeURIComponent(cursor)}`); put(next.attendance || []); cursor = next.nextCursor; more.hidden = !cursor; }
        catch (ex) { if (codeOf(ex) === "cursor_stale") { toast(COMMUNITY_ERRORS.cursor_stale); await draw(); return; } status.textContent = explain(ex, "The list could not be read."); }
        finally { more.disabled = false; updateProgress(); }
      });
      holder.appendChild(frame(`Attendance: ${e ? e.title : "event"}`, h("div", { class: "btn-row" }, h("a", { class: "btn small", href: eventHref(id), text: "Back to the event" }), e?.isRaid && sec(e.startsAt) + e.durationMin * 60 <= nowSec() && attendanceLink399(), e && e.canManage ? h("a", { class: "btn small", href: `${eventHref(id)}/edit`, text: "Edit" }) : null),
        e && !started ? noticeBox("info", "icon-clock", h("p", { text: e.status === "cancelled" ? "This event is cancelled; nothing is recorded." : ORGANIZER_ERRORS.event_not_started })) : null,
        data.attendanceLocked ? noticeBox("info", "icon-clock", h("p", {text:"Attendance is locked. You can still review these records."})) : null,
        h("p", { class: "muted small", text: "Attendance is informational. It never changes a role, rank or seat." }),
        e?.isRaid ? h("p",{class:"muted small",text:"After the raid ends, choose No-show for a confirmed player who missed it without notice. Choose Excused if they let you know. Change a record to correct the count. Totals include only retained raids you can manage."}) : null,
        e?.isRaid && started && h("p",{class:"muted small",text:"Did someone fill in? Check the original confirmed seat first. Record the missed seat only after verifying the absence, then choose Everyone and mark the replacement Present separately. A substitution alone never counts as a no-show."}),
        importArea, h("div",{class:"btn-row"},h("label",null,"Show ",followup),progress),
        status, organizerActionTable(columns, tbody), h("div", { class: "btn-row" }, more)));
      if (writable && e.isRaid && sec(e.startsAt) + e.durationMin * 60 <= nowSec()) {
        try {
          const {mountAttendance397} = await import("/static/attendance-import397.js");
          if (importArea.isConnected) mountAttendance397({host:importArea,h,api,event:e,start:sec(e.startsAt),draw,table:organizerActionTable,row:organizerActionRow,fmt:fmtShort});
        } catch { importArea.textContent = "Import unavailable. You can still review one person at a time."; }
      }
    };
    await draw();
  }

  // ---------------------------------------------------------------- admin → Community (.98): the staff surfaces
  // SITE_ADMINS only (the Worker checks every call through site-admin.ts); each page reads and writes the real
  // /api/admin/community/* routes, carries the revision the Worker gave, and shows every refusal in words with the fresh
  // state the Worker returns. Nothing here grants or removes a Discord role; a restriction case is a record.
  const ADMIN_COMMUNITY_ERRORS = {
    stale: "This record changed since the page loaded; it has been reloaded.",
    stale_revision: "This record changed since the page loaded; it has been reloaded.",
    own_record: "You cannot act on your own record.",
    case_resolved: "This case is resolved; nothing more can be recorded on it.",
    case_conflict: "A different case already holds that id. Reload and try again.",
    not_applicable: "That action does not apply to the case as it is now.",
    trial_concluded: "This trial is concluded; it cannot be changed.",
    departure_reviewed: "This departure item was already reviewed.",
    restrictions_disabled: "Restriction cases are not switched on, so no case can be opened from here.",
    invalid_review_date: "The review date must be in the future and within the allowed period.",
    invalid_expiry: "The expiry must be after the review date and within the allowed period.",
    invalid_review_due_at: "The review date must be in the future and within 90 days.",
    invalid_discord_id: "That is not a Discord user ID.",
    invalid_sponsor_discord_id: "The sponsor must be a different Discord user ID.",
    invalid_outcome: "Choose passed or ended.",
    invalid_reason: "Choose a reason that fits the outcome.",
    invalid_period: "The week must be a Monday at 00:00 UTC, given as a date.",
    invalid_amount: "The amount is 1 copper to 2,147,483,647 copper.",
    invalid_observed_at: "Give the date the payment was seen.",
    invalid_receipt: "The payment's source, source id or status is not valid.",
    receipt_conflict: "A different payment already carries that source id.",
    contribution_limit: "The ledger's limit for this member or week is reached.",
    policy_conflict: "The policy version in force differs from the stored one; an officer must review the configuration.",
    ledger_inconsistent: "This ledger is inconsistent and refused until repaired.",
    op_conflict: "A different trial was already opened under this form's id. Reload the page to open another.", // .108: the only staff route that answers op_conflict is the trial creation
    // .109: the staff refusals a normal path reaches, in words (the shared member wording of a code stays the member's)
    trial_open_exists: "This member already has an open trial. Extend or conclude it instead.",
    account_deleted: "That account was erased; nothing can be opened for it.",
    case_not_found: "No such case, or it is past its lifetime.",
    renewal_required: "This case's watch period has ended: renew the watch-list with a reason before adding characters.",
    too_many_characters: "This case's watch-list is full.",
    no_period: "Nothing to renew yet: the first watched character opens the watch period.",
    character_not_found: "That character is no longer on this case's watch-list; the case was re-read.",
    binding_changed: "The verified record of that character changed meanwhile (owner, name or character identifier); the case was re-read. Check it and try again.",
    claim_not_found: "That claim is gone (the member changed or removed it); the list was re-read.",
    profile_not_found: "That member's profile is gone; the list was re-read.",
    operation_conflict: "A different staff operation already used this id. Reload and try again.",
    operation_limit: "This case has reached its limit of staff operations.",
    invalid_ref: "That member reference is not valid.",
    invalid_key: "That character name is not valid.",
    invalid_decision: "Choose confirm or reject.",
    not_found: "No such record, or it is past its lifetime.",
  };
  for (const [k, v] of Object.entries(ADMIN_COMMUNITY_ERRORS)) if (!(k in COMMUNITY_ERRORS)) COMMUNITY_ERRORS[k] = v; // the member wording of a shared code stays
  /** The staff wording first (the same code reads differently to a member), then the shared one. */
  const explainAdmin = (ex, fallback) => (ex && ex.data && ex.data.message) || ADMIN_COMMUNITY_ERRORS[codeOf(ex)] || explain(ex, fallback);
  /** .108: a revision-keyed staff action whose answer was lost is reconciled by re-reading; a repeat with the old revision is refused, never doubled. */
  const LOST_REREAD = "The answer was lost, so the list was re-read to show what was recorded. Check it before acting again: a repeated action with the old revision is refused, never doubled.";
  /** .109 (self-review): the ledger's own lost-answer words: the forms keep what was sent. */
  const LOST_LEDGER = "The answer was lost, so the ledger was re-read. If what you sent is not shown, send it again: the form kept it, a stored payment or week is answered, never doubled, and an action with the old revision is refused.";
  const CATEGORY_WORDS = { ban: "ban", conduct_removal: "conduct removal", tithe_removal: "historical contribution case" };
  const CATEGORY_DEFAULT_DAYS = { conduct_removal: { review: 180, expiry: 365 }, tithe_removal: { review: 90, expiry: 180 }, ban: { review: 365, expiry: null } };
  const RENEWAL_WORDS = { ongoing_risk: "ongoing risk", appeal_pending: "appeal pending", repeat_return: "repeat return" };
  const INTAKE_STATUS_WORDS = { received: "received", in_review: "in review", needs_verification: "needs verification", completed: "completed", declined: "declined" };
  const INTAKE_KIND_WORDS = { access: "access", deletion: "deletion", correction: "correction", objection: "objection", other: "other" };
  const DEPARTURE_WORDS = { left: "left the guild", removed: "removed from the guild", unknown: "left (how is unknown)" };
  const SNOWFLAKE_RE = /^\d{17,20}$/;
  const dateInput = (sec) => (sec ? new Date(sec * 1000).toISOString().slice(0, 10) : "");
  const dayIso = (v) => { const t = Date.parse(`${v}T00:00:00Z`); return Number.isFinite(t) ? new Date(t).toISOString() : ""; };
  const ynBadge = (on, yes, no) => h("span", { class: "badge " + (on ? "green" : "muted"), text: on ? yes : no });
  const acted = (ex, fallback) => { toast(explainAdmin(ex, fallback), "bad"); if (ex && (ex.status === 403 || ex.status === 503)) refreshCommunity(); };
  function adminCommunityTabs(sub) {
    const tabs = [["", "Digest & coverage"]];
    if (feat("trials")) tabs.push(["trials", "Trials"]);
    if (feat("departures")) tabs.push(["departures", "Departures"]);
    if (feat("restrictions")) tabs.push(["cases", "Cases"]);
    if (feat("contributions")) tabs.push(["ledger", "Ledger"]);
    if (feat("privacy_intake")) tabs.push(["inbox", "Private inbox"]);
    if (feat("directory")) tabs.push(["claims", "Character claims"]);
    const nav = h("nav", { class: "btn-row", "aria-label": "Community admin sections", "aria-describedby": "community-admin-scroll-hint" }, tabs.map(([k, t]) => h("a", { class: "btn small", href: "#/admin/community" + (k ? "/" + k : ""), text: t, "aria-current": sub === k ? "page" : false })));
    scrollCurrentTabIntoRow(nav); // Round 4 item 5 (13 Nov 2026): the current tab is scrolled into view on phones, as on the member row.
    return h("div", { class: "community-admin-nav" }, nav,
      h("p", { class: "community-admin-scroll-hint", id: "community-admin-scroll-hint", text: "Scroll for more Community sections." }));
  }
  async function adminCommunity(body, parts) {
    const sub = parts[0] || "";
    clear(body);
    add(body, frame("Community", h("span", { class: "badge warn", text: "staff records; no role changes" }), adminCommunityTabs(sub)));
    const area = h("div", { class: "stack mt" });
    body.appendChild(area);
    if (!anyCommunity()) { add(area, noticeBox("info", "icon-clock", h("p", { text: "The community pages are not switched on." }))); return; }
    const views = { "": adminDigest, trials: adminTrials, departures: adminDepartures, cases: adminCases, ledger: adminLedger, inbox: adminInbox, claims: adminClaims };
    const gate = { trials: "trials", departures: "departures", cases: "restrictions", ledger: "contributions", inbox: "privacy_intake", claims: "directory" };
    if (!own(views, sub) || (gate[sub] && !feat(gate[sub]))) { add(area, frame("Not here", null, h("p", { text: "There is no such page, or it is not switched on." }))); return; }
    await views[sub](area);
  }
  // ---------- the digest and the coverage report ----------
  const DIGEST_COUNT_WORDS = { invitesWaiting: "invites queued or written", trialsDue: "trial reviews due", departuresOpen: "departure items open", casesReviewDue: "cases due for review", privateRequestsOpen: "private requests open", claimsToReview: "character claims to review" };
  async function adminDigest(area) {
    const holder = h("div", { class: "stack" });
    add(area, holder);
    const draw = async () => {
      clear(holder);
      let d;
      try { d = await api("GET", "/api/admin/community/digest"); } catch (e) { holder.appendChild(frame("Officer digest", null, noticeBox("warn", "icon-warning", h("p", { text: explainAdmin(e, "The digest state could not be read.") })))); return; }
      const st = d.state || {};
      const resume = h("button", { class: "btn small", type: "button", text: "Resume tomorrow's digest", hidden: !st.halted });
      resume.addEventListener("click", async () => {
        if (!(await confirmBox("Resume the digest?", "Only after you have checked the channel yourself (and removed a duplicate by hand if one was posted). Today is given up; tomorrow posts again.", "Resume"))) return;
        resume.disabled = true;
        try { const out = await api("POST", "/api/admin/community/digest/resume", {}); toast(out.resumed ? "Resumed; tomorrow posts again." : out.reason === "not_halted" ? "The digest was not halted." : "Someone else resumed it already."); await draw(); }
        catch (ex) { acted(ex, "The digest could not be resumed."); resume.disabled = false; }
      });
      holder.appendChild(frame("Officer digest", h("div", { class: "btn-row" }, ynBadge(d.enabled, "switched on", "switched off"), ynBadge(d.channelConfigured, "channel configured", "no channel")),
        h("p", { class: "muted small", text: `Posted once a day after ${String(d.postsAfterUtcHour).padStart(2, "0")}:00 UTC to the staff channel: counts only, no names, no ids. Three attempts a day at most; a post whose outcome could not be read halts the digest until an administrator resumes it.` }),
        h("dl", { class: "kv" },
          h("dt", { text: "Today" }), h("dd", { text: st.day ? `${st.day}: ${st.outcome || "—"} after ${plural(st.attempts || 0, "attempt")}${st.postedDay ? `; a post of ${st.postedDay} is tracked` : ""}${st.waitingUntil ? `; retrying at ${fmtDateTime(sec(st.waitingUntil))}` : ""}` : "nothing recorded yet" }),
          h("dt", { text: "Halted" }), h("dd", null, st.halted ? h("span", { class: "badge red", text: "halted" }) : h("span", { class: "badge green", text: "no" }), " ", resume),
          h("dt", { text: "Discord message preview" }), h("dd", { class: "small digest-preview", text: String(d.preview || "").replace(/^\*\*(Officer digest:)\*\*/, "$1") })),
        h("div", { class: "table-wrap" }, h("table", { class: "data" }, h("thead", null, h("tr", null, h("th", { text: "Waiting for an officer" }), h("th", { class: "num", text: "Count" }))),
          h("tbody", null, Object.keys(DIGEST_COUNT_WORDS).map((k) => h("tr", null, h("td", { text: DIGEST_COUNT_WORDS[k] }), h("td", { class: "num", text: d.counts && d.counts[k] !== null && d.counts[k] !== undefined ? String(d.counts[k]) : "off" }))))))));
      const covBox = h("div", { class: "stack" });
      const covBtn = h("button", { class: "btn small", type: "button", text: "Read the coverage report" });
      covBtn.addEventListener("click", async () => {
        covBtn.disabled = true;
        clear(covBox);
        try {
          const c = await api("GET", "/api/admin/community/coverage");
          add(covBox, [h("p", { class: "muted small", text: c.explanation }), h("ul", { class: "small" }, (c.limitations || []).map((l) => h("li", { text: l }))),
            h("p", { class: "small", text: c.snapshot ? `Latest export: ${fmtDateTime(sec(c.snapshot.exportedAt))}, received ${fmtDateTime(sec(c.snapshot.receivedAt))}, ${plural(c.snapshot.memberCount, "member")} (${c.snapshot.rowsPresent} rows present). Generated ${fmtDateTime(sec(c.generatedAt))}.` : `No roster export is stored. Generated ${fmtDateTime(sec(c.generatedAt))}.` })]);
          if (c.unavailableReason) add(covBox, noticeBox("warn", "icon-warning", h("p", { text: ({ no_export: "No roster export yet: nothing to compare.", stale: "The latest export is older than seven days; the report would mislead, so it is withheld.", too_large: "The roster is larger than the report can show safely.", count_mismatch: "The export's rows do not match its member count; the report is withheld." })[c.unavailableReason] || c.unavailableReason })));
          else {
            const cv = c.coverage;
            add(covBox, [h("p", { class: "small", text: `${plural(cv.rosterRows, "roster row")}, ${cv.boundRows} bound to a Discord account, ${plural(cv.distinctPeople, "distinct person", "distinct people")}.` }),
              h("div", { class: "table-wrap" }, h("table", { class: "data" }, h("thead", null, h("tr", null, h("th", { text: "Class" }), h("th", { class: "num", text: "Characters" }))), h("tbody", null, Object.entries(cv.totals).map(([k, n]) => h("tr", null, h("td", { text: k.replaceAll("_", " ") }), h("td", { class: "num", text: String(n) })))))),
              h("div", { class: "table-wrap" }, h("table", { class: "data" }, h("thead", null, h("tr", null, h("th", { text: "Character" }), h("th", { text: "Rank" }), h("th", { text: "Game class" }), h("th", { text: "Last online" }), h("th", { text: "Discord" }), h("th", { text: "Coverage" }))),
                h("tbody", null, cv.entries.map((r) => h("tr", null, h("td", { text: r.name }), h("td", { text: r.rank || "—" }), h("td", { text: r.gameClass || "—" }), h("td", { text: r.lastOnline ? fmtShort(sec(r.lastOnline)) : "—" }), h("td", { class: "small", text: r.discordId || "—" }), h("td", { text: r.class.replaceAll("_", " ") }))))))]);
          }
        } catch (ex) { add(covBox, noticeBox("warn", "icon-warning", h("p", { text: explainAdmin(ex, "The report could not be read.") }))); }
        finally { covBtn.disabled = false; }
      });
      holder.appendChild(frame("Coverage report", covBtn, h("p", { class: "muted small", text: "The latest roster export next to what the bot and the site hold: who is bound, who is not in the server, who is denied or restricted. Cached facts, not proof of ownership and not a role census. Read on demand; nothing is stored." }), covBox));
    };
    await draw();
  }
  // ---------- trials ----------
  async function adminTrials(area) {
    const holder = h("div", { class: "stack" });
    add(area, holder);
    const filter = named(selectOf([{ key: "active", label: "active" }, { key: "extended", label: "extended" }, { key: "passed", label: "passed" }, { key: "ended", label: "ended" }], "", { placeholder: "Every status" }), "Trial status filter");
    const tbody = h("tbody");
    const status = h("p", { class: "muted small" });
    const more = h("button", { class: "btn small", type: "button", text: "Show more", hidden: true });
    let cursor = null, generation = 0; // .106 (Codex's .98 review, item 5): every load is bound to the filter and continuation it asked for; a late reply to one the staff member has left writes no row, cursor or status
    const load = async (restart) => {
      const gen = ++generation;
      if (restart) { clear(tbody); cursor = null; }
      more.disabled = true;
      try {
        const q = [filter.value ? `status=${encodeURIComponent(filter.value)}` : "", cursor ? `cursor=${encodeURIComponent(cursor)}` : ""].filter(Boolean).join("&");
        const data = await api("GET", `/api/admin/community/trials${q ? `?${q}` : ""}`);
        if (gen !== generation) return; // superseded: these rows belong to a filter or page that is gone
        for (const t of data.trials) tbody.appendChild(trialRow(t));
        cursor = data.nextCursor; more.hidden = !cursor;
        status.textContent = tbody.firstChild ? "" : "No trial matches.";
      } catch (e) { if (gen !== generation) return; if (codeOf(e) === "cursor_stale") { toast(COMMUNITY_ERRORS.cursor_stale); return load(true); } status.textContent = explainAdmin(e, "The trials could not be read."); }
      finally { if (gen === generation) more.disabled = false; }
    };
    const trialRow = (t) => {
      const open = t.status === "active" || t.status === "extended";
      const actions = h("div", { class: "btn-row" });
      if (open) {
        const due = h("input", { type: "date", value: dateInput(sec(t.reviewDueAt) + 14 * 86400), "aria-label": "New review date" });
        const extend = h("button", { class: "btn small", type: "button", text: "Extend" });
        extend.addEventListener("click", async () => {
          extend.disabled = true;
          try { const out = await api("POST", "/api/admin/community/trials/update", { id: t.id, revision: t.revision, action: "extend", reviewDueAt: dayIso(due.value) }); if (!out || !out.trial || out.trial.id !== t.id) throw new ApiError(200, { error: "unreadable_answer" }); /* .108: the receipt names THIS trial */ toast("Extended.", "good"); await load(true); }
          catch (ex) { if (uncertain(ex)) { toast(LOST_REREAD, "bad"); await load(true); return; } acted(ex, "The trial could not be extended."); if (ex && ex.data && ex.data.trial) await load(true); }
          finally { extend.disabled = false; }
        });
        const outcome = named(selectOf([{ key: "passed", label: "passed" }, { key: "ended", label: "ended" }], "", { placeholder: "Conclude as…" }), "Conclude as");
        const reason = named(selectOf([{ key: "review_passed", label: "the review passed" }, { key: "withdrew", label: "withdrew" }, { key: "inactive", label: "inactive" }, { key: "staff_decision", label: "staff decision" }], "", { placeholder: "Reason…" }), "Reason for the outcome");
        const conclude = h("button", { class: "btn small", type: "button", text: "Conclude" });
        conclude.addEventListener("click", async () => {
          if (!outcome.value || !reason.value) { toast(ADMIN_COMMUNITY_ERRORS.invalid_outcome, "bad"); return; }
          conclude.disabled = true;
          try { const out = await api("POST", "/api/admin/community/trials/update", { id: t.id, revision: t.revision, action: "conclude", outcome: outcome.value, reason: reason.value }); if (!out || !out.trial || out.trial.id !== t.id) throw new ApiError(200, { error: "unreadable_answer" }); /* .108: the receipt names THIS trial */ toast("Concluded." + approvalNotice358(out), "good"); await load(true); }
          catch (ex) { if (uncertain(ex)) { toast(LOST_REREAD, "bad"); await load(true); return; } acted(ex, "The trial could not be concluded."); if (ex && ex.data && ex.data.trial) await load(true); }
          finally { conclude.disabled = false; }
        });
        add(actions, [due, extend, outcome, reason, conclude]);
      }
      return h("tr", null, h("td", null, h("b", { text: t.displayName || "(no name)" }), h("span", { class: "muted small", text: ` ${t.discordId}` })), h("td", null, h("span", { class: "badge " + (t.status === "passed" ? "green" : open ? "warn" : "muted"), text: TRIAL_WORDS[t.status] || t.status }), t.reason ? h("span", { class: "muted small", text: ` ${TRIAL_REASONS[t.reason] || t.reason}` }) : null), h("td", { text: fmtShort(sec(t.startedAt)) }), h("td", { text: fmtShortUtc(sec(t.reviewDueAt)) }), h("td", { text: t.sponsorDiscordId || "—" }), h("td", null, actions));
    };
    filter.addEventListener("change", () => load(true));
    more.addEventListener("click", () => load(false));
    // a new trial
    let opId = b64url(16); // .108 (Codex 12:04): retired after a valid receipt or a stored reconciliation; an unknown outcome keeps it (and its frozen body) exactly
    const who = h("input", { type: "text", placeholder: "Discord user ID", inputmode: "numeric" }); // .109: named by its visible label (Member), not by a second name
    const sponsor = h("input", { type: "text", placeholder: "Sponsor's Discord user ID (optional)", inputmode: "numeric" });
    const dueAt = h("input", { type: "date", value: dateInput(nowSec() + 30 * 86400) });
    const err = errorLine(""); err.hidden = true;
    const form = h("form", { class: "filters", novalidate: true }, fieldBox("tr-who", "Member", who, { required: true }), fieldBox("tr-due", "Review due", dueAt, { required: true }), fieldBox("tr-sponsor", "Sponsor", sponsor), h("div", { class: "btn-row" }, h("button", { class: "btn small", type: "submit", text: "Open a trial" })));
    const pending = h("div");
    let frozen = null; // .103: the exact payload whose answer was lost
    const lock = (on) => { for (const el of form.querySelectorAll("input, button")) el.disabled = on; };
    const open = async (payload) => { const out = await api("POST", "/api/admin/community/trials", payload); if (!out || !out.trial || out.trial.id !== payload.opId) throw new ApiError(200, { error: "unreadable_answer" }); /* .107 (group 1): the trial IS this form's operation; an empty object or an array is no receipt */ toast(out.replay ? "That trial was already opened from this form." : "Trial opened." + approvalNotice358(out), "good"); opId = b64url(16); /* .108: the completed operation is retired; the next creation gets a fresh id */ frozen = null; clear(pending); lock(false); who.value = ""; sponsor.value = ""; await load(true); };
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault(); err.hidden = true;
      if (frozen) return;
      if (!SNOWFLAKE_RE.test(who.value.trim())) { err.textContent = ADMIN_COMMUNITY_ERRORS.invalid_discord_id; err.hidden = false; return; }
      const payload = { opId, discordId: who.value.trim(), reviewDueAt: dayIso(dueAt.value) };
      if (sponsor.value.trim()) payload.sponsorDiscordId = sponsor.value.trim();
      try { await open(payload); } catch (ex) {
        if (!uncertain(ex)) { err.textContent = explainAdmin(ex, "The trial could not be opened."); err.hidden = false; return; }
        frozen = payload;
        lostAnswer({ pending, lock, what: "The trial",
          retry: async () => { try { await open(frozen); return "done"; } catch (ex2) { if (uncertain(ex2)) return "lost"; frozen = null; clear(pending); lock(false); err.textContent = explainAdmin(ex2, "The trial could not be opened."); err.hidden = false; return "done"; } },
          // .108 (Codex 12:04): only the complete list proves absence: every page is followed through its continuation; a list that cannot be read to its end leaves the outcome unknown (Retry stays)
          check: async () => {
            const id = frozen.opId;
            try {
              let next = null;
              for (let page = 0; page < 50; page++) {
                const d = await api("GET", `/api/admin/community/trials${next ? `?cursor=${encodeURIComponent(next)}` : ""}`);
                if (!d || !Array.isArray(d.trials)) return "lost";
                if (d.trials.some((t) => t.id === id)) { toast("It was stored.", "good"); opId = b64url(16); frozen = null; clear(pending); lock(false); who.value = ""; sponsor.value = ""; await load(true); return "found"; }
                if (!d.nextCursor) { frozen = null; return "absent"; }
                next = d.nextCursor;
              }
              return "lost";
            } catch { return "lost"; }
          } });
      }
    });
    add(holder, [
      frame("Trials", h("div", { class: "btn-row" }, filter),
        h("p", { class: "muted small", text: "The officers' review periods for new members. Open trials come first, review-due first. Concluding records the outcome; it changes no rank." }),
        status, h("div", { class: "table-wrap" }, h("table", { class: "data" }, h("thead", null, h("tr", null, h("th", { text: "Member" }), h("th", { text: "Status" }), h("th", { text: "Started" }), h("th", { text: "Review due" }), h("th", { text: "Sponsor" }), h("th", { text: "" }))), tbody)), h("div", { class: "btn-row" }, more)),
      frame("Open a trial", null, form, err, pending),
    ]);
    load(true);
  }
  // ---------- departures and the return review ----------
  async function adminDepartures(area) {
    const holder = h("div", { class: "stack" });
    add(area, holder);
    const filter = named(selectOf([{ key: "open", label: "open" }, { key: "acknowledged", label: "acknowledged" }, { key: "restriction_opened", label: "restriction opened" }], "open", { placeholder: "Every status" }), "Departure status filter");
    const tbody = h("tbody");
    const status = h("p", { class: "muted small" });
    const more = h("button", { class: "btn small", type: "button", text: "Show more", hidden: true });
    let cursor = null, generation = 0; // .106: as the trials list: a late reply to a filter or page that was left is discarded
    const load = async (restart) => {
      const gen = ++generation;
      if (restart) { clear(tbody); cursor = null; }
      more.disabled = true;
      try {
        const q = [filter.value ? `status=${encodeURIComponent(filter.value)}` : "", cursor ? `cursor=${encodeURIComponent(cursor)}` : ""].filter(Boolean).join("&");
        const data = await api("GET", `/api/admin/community/departures${q ? `?${q}` : ""}`);
        if (gen !== generation) return;
        for (const d of data.departures) tbody.appendChild(departureRow(d));
        cursor = data.nextCursor; more.hidden = !cursor;
        status.textContent = tbody.firstChild ? "" : "No departure item matches.";
      } catch (e) { if (gen !== generation) return; if (codeOf(e) === "cursor_stale") { toast(COMMUNITY_ERRORS.cursor_stale); return load(true); } status.textContent = explainAdmin(e, "The departures could not be read."); }
      finally { if (gen === generation) more.disabled = false; }
    };
    const departureRow = (d) => {
      const actions = h("div", { class: "btn-row" });
      if (d.status === "open") {
        const ack = h("button", { class: "btn small", type: "button", text: "Acknowledge" });
        ack.addEventListener("click", async () => {
          ack.disabled = true;
          try { const out = await api("POST", "/api/admin/community/departures/update", { id: d.id, revision: d.revision, action: "acknowledge" }); if (!owns(out, "departure") || (out.departure !== null && (!out.departure || out.departure.id !== d.id))) throw new ApiError(200, { error: "unreadable_answer" }); /* .108: the receipt is THIS item's */ toast("Acknowledged.", "good"); await load(true); }
          catch (ex) { if (uncertain(ex)) { toast(LOST_REREAD, "bad"); await load(true); return; } acted(ex, "The item could not be acknowledged."); if (ex && ex.data && ex.data.departure) await load(true); }
          finally { ack.disabled = false; }
        });
        add(actions, ack);
        if (feat("restrictions")) {
          const cat = named(selectOf(Object.keys(CATEGORY_WORDS).filter(k => k !== "tithe_removal").map((k) => ({ key: k, label: CATEGORY_WORDS[k] })), "", { placeholder: "Open a case as…" }), "Case category");
          const openCase = h("button", { class: "btn small danger", type: "button", text: "Open a restriction case" });
          openCase.addEventListener("click", async () => {
            if (!cat.value) { toast("Choose the case's category first.", "bad"); return; }
            if (!(await confirmBox("Open a restriction case?", `A ${CATEGORY_WORDS[cat.value]} case about ${d.displayName || d.discordId} with the default review and expiry dates. It is a record for the officers; it grants or removes no role.`, "Open the case", { danger: true }))) return;
            openCase.disabled = true;
            try { const out = await api("POST", "/api/admin/community/departures/update", { id: d.id, revision: d.revision, action: "open_restriction", category: cat.value }); if (!owns(out, "departure") || (out.departure !== null && (!out.departure || out.departure.id !== d.id)) || typeof out.restrictionCaseId !== "string") throw new ApiError(200, { error: "unreadable_answer" }); /* .108: the receipt is THIS item's, with the case it opened */ toast(`Case opened (${out.restrictionCaseId}).`, "good"); await load(true); }
            catch (ex) { if (uncertain(ex)) { toast(LOST_REREAD, "bad"); await load(true); return; } acted(ex, "The case could not be opened."); if (ex && ex.data && ex.data.departure) await load(true); }
            finally { openCase.disabled = false; }
          });
          add(actions, [cat, openCase]);
        }
      }
      return h("tr", null, h("td", null, h("b", { text: d.displayName || "(no name)" }), h("span", { class: "muted small", text: ` ${d.discordId}` })), h("td", { text: d.characterName }), h("td", { text: DEPARTURE_WORDS[d.kind] || d.kind }), h("td", { text: fmtDateTime(sec(d.observedAt)) }), h("td", null, h("span", { class: "badge " + (d.status === "open" ? "warn" : "muted"), text: d.status.replaceAll("_", " ") }), d.restrictionCaseId ? h("span", { class: "muted small", text: ` case ${d.restrictionCaseId}` }) : null, d.reviewedAt ? h("span", { class: "muted small", text: ` · ${fmtShort(sec(d.reviewedAt))}` }) : null), h("td", null, actions));
    };
    filter.addEventListener("change", () => load(true));
    more.addEventListener("click", () => load(false));
    const review = h("div", { class: "stack" });
    const reviewBtn = h("button", { class: "btn small", type: "button", text: "Read the return review" });
    reviewBtn.addEventListener("click", async () => {
      reviewBtn.disabled = true; clear(review);
      try {
        const r = await api("GET", "/api/admin/community/return-review");
        add(review, [h("p", { class: "muted small", text: r.explanation }), h("p", { class: "small", text: `Generated ${fmtDateTime(sec(r.generatedAt))}; watch-list ${r.watchList}${r.truncated ? "; the list is truncated" : ""}.` })]);
        if (!r.members.length) add(review, h("p", { text: "Nobody with an active case has signed in here since it was set." }));
        for (const m of r.members) add(review, h("div", { class: "card" }, h("div", { class: "card-head" }, h("h3", { text: m.displayName || "(no name)" }), h("span", { class: "muted small", text: `${m.discordId} · last sign-in ${fmtDateTime(sec(m.lastLoginAt))}` })),
          h("ul", { class: "small" }, m.reasons.map((x) => h("li", { text: x.kind === "restriction" ? `${CATEGORY_WORDS[x.category] || x.category} case ${x.caseId}, set ${fmtShort(sec(x.setAt))}, review ${fmtShort(sec(x.reviewAt))}${x.reviewDue ? " (due)" : ""}, appeal ${x.appealStatus}` : `watched character ${x.characterName} (by ${x.by}) on case ${x.caseId}, watched ${fmtShort(sec(x.watchedAt))}, review ${fmtShort(sec(x.reviewAt))}` })))));
      } catch (ex) { add(review, noticeBox("warn", "icon-warning", h("p", { text: explainAdmin(ex, "The return review could not be read.") }))); }
      finally { reviewBtn.disabled = false; }
    });
    add(holder, [
      frame("Departures", h("div", { class: "btn-row" }, filter),
        h("p", { class: "muted small", text: "Roster-confirmed characters that left or were removed, as the roster export showed. Acknowledge what needs nothing; open a restriction case where the officers decided one. Neither touches a Discord role." }),
        status, h("div", { class: "table-wrap" }, h("table", { class: "data" }, h("thead", null, h("tr", null, h("th", { text: "Member" }), h("th", { text: "Character" }), h("th", { text: "What" }), h("th", { text: "Observed" }), h("th", { text: "Status" }), h("th", { text: "" }))), tbody)), h("div", { class: "btn-row" }, more)),
      feat("restrictions") ? frame("Return review", reviewBtn, h("p", { class: "muted small", text: "Members with an active case who signed in here after it was set, and other accounts that signed in after a watched character. Dated evidence only; read on demand." }), review) : null,
    ]);
    load(true);
  }
  // ---------- restriction cases ----------
  async function adminCases(area) {
    const holder = h("div", { class: "stack" });
    add(area, holder);
    const who = h("input", { type: "text", placeholder: "Discord user ID (optional)", inputmode: "numeric", "aria-label": "Member filter (Discord user ID)" });
    const list = h("div", { class: "stack" });
    const status = h("p", { class: "muted small" });
    const more = h("button", { class: "btn small", type: "button", text: "Show more", hidden: true });
    let cursor = null, generation = 0; // .106: as the trials list
    const load = async (restart) => {
      const gen = ++generation;
      if (restart) { clear(list); cursor = null; }
      more.disabled = true;
      try {
        const q = [who.value.trim() ? `discordId=${encodeURIComponent(who.value.trim())}` : "", cursor ? `cursor=${encodeURIComponent(cursor)}` : ""].filter(Boolean).join("&");
        const data = await api("GET", `/api/admin/community/restrictions${q ? `?${q}` : ""}`);
        if (gen !== generation) return;
        for (const c of data.cases) list.appendChild(caseCard(c));
        cursor = data.nextCursor; more.hidden = !cursor;
        status.textContent = list.firstChild ? "" : "No case matches.";
      } catch (e) { if (gen !== generation) return; if (codeOf(e) === "cursor_stale") { toast(COMMUNITY_ERRORS.cursor_stale); return load(true); } status.textContent = explainAdmin(e, "The cases could not be read."); }
      finally { if (gen === generation) more.disabled = false; }
    };
    const act = async (payload, done) => {
      try { const out = await api("POST", "/api/admin/community/restrictions", payload); if (!out || out.ok !== true || !out.case || out.case.caseId !== payload.caseId) throw new ApiError(200, { error: "unreadable_answer" }); /* .108: the receipt names THIS case */ toast(done, "good"); await load(true); }
      catch (ex) { if (uncertain(ex)) { toast(LOST_REREAD, "bad"); await load(true); return; } acted(ex, "The case could not be changed."); if (ex && ((ex.data && ex.data.case) || ex.status === 404)) await load(true); } // .109: a case gone (404) re-reads the list too
    };
    const caseCard = (c) => {
      const base = { caseId: c.caseId, expectedRevision: c.revision };
      const actions = h("div", { class: "btn-row" });
      if (c.active) {
        if (c.returnToken && !c.acknowledgedAt && c.category !== "ban") actions.appendChild(h("button", { class: "btn small", type: "button", text: "Acknowledge the return", onclick: () => act({ action: "acknowledge", ...base, returnToken: c.returnToken }, "Return acknowledged.") }));
        const next = h("input", { type: "date", value: dateInput(nowSec() + 90 * 86400), "aria-label": "Next review date" });
        actions.appendChild(next);
        actions.appendChild(h("button", { class: "btn small", type: "button", text: "Review: continue", onclick: () => act({ action: "review", ...base, outcome: "continued", nextReviewAt: dayIso(next.value) }, "Continued; the next review date set.") }));
        actions.appendChild(h("button", { class: "btn small", type: "button", text: "Review: lift", onclick: async () => { if (await confirmBox("Lift this case?", "The case is resolved as lifted and kept thirty days; its watch-list is dropped.", "Lift")) act({ action: "review", ...base, outcome: "lifted" }, "Lifted."); } }));
        if (c.appealStatus === "none" || c.appealStatus === "upheld") actions.appendChild(h("button", { class: "btn small", type: "button", text: "Appeal requested", onclick: () => act({ action: "appeal", ...base, appealStatus: "requested" }, "Appeal recorded.") }));
        if (c.appealStatus === "requested") {
          actions.appendChild(h("button", { class: "btn small", type: "button", text: "Appeal upheld", onclick: () => act({ action: "appeal", ...base, appealStatus: "upheld" }, "Appeal upheld.") }));
          actions.appendChild(h("button", { class: "btn small", type: "button", text: "Appeal overturned", onclick: async () => { if (await confirmBox("Overturn on appeal?", "The case is resolved as overturned and kept thirty days.", "Overturn")) act({ action: "appeal", ...base, appealStatus: "overturned" }, "Overturned."); } }));
        }
        actions.appendChild(h("button", { class: "btn small", type: "button", text: "Watch the member's characters", title: "Adds the member's roster-bound characters from their verified record to this case's watch-list", onclick: () => act({ action: "add_characters", ...base }, "Characters added to the watch-list.") }));
        if (c.characters.length) {
          const reason = named(selectOf(Object.keys(RENEWAL_WORDS).map((k) => ({ key: k, label: RENEWAL_WORDS[k] })), "", { placeholder: "Renewal reason…" }), "Renewal reason");
          actions.appendChild(reason);
          actions.appendChild(h("button", { class: "btn small", type: "button", text: "Renew the watch-list", onclick: () => { if (!reason.value) { toast(ADMIN_COMMUNITY_ERRORS.invalid_reason, "bad"); return; } act({ action: "renew_characters", ...base, reason: reason.value }, "Watch-list renewed."); } }));
        }
      }
      const watch = c.characters.length ? h("ul", { class: "small" }, c.characters.map((w) => h("li", null, `${w.name} (${w.proof.guidPinned ? "pinned by GUID" : "by name"}; watched ${fmtShort(sec(w.addedAt))}, review ${fmtShort(sec(w.reviewAt))}, until ${fmtShort(sec(w.expiresAt))}${w.renewalReason ? `; renewed: ${RENEWAL_WORDS[w.renewalReason] || w.renewalReason}` : ""}) `, c.active ? h("button", { class: "btn small", type: "button", text: "Remove", onclick: () => act({ action: "remove_character", ...base, key: w.key }, "Removed from the watch-list.") }) : null))) : null;
      return h("div", { class: "card" + (c.active ? "" : " muted-card") },
        h("div", { class: "card-head" }, h("h3", { text: c.displayName || "(no name)" }), h("span", { class: "badge " + (c.active ? (c.reviewDue ? "warn" : "red") : "muted"), text: c.active ? (c.reviewDue ? "review due" : "active") : "resolved" }), h("span", { class: "badge", text: CATEGORY_WORDS[c.category] || c.category }), c.appealStatus !== "none" ? h("span", { class: "badge warn", text: `appeal ${c.appealStatus}` }) : null),
        h("dl", { class: "kv" },
          h("dt", { text: "Member" }), h("dd", { class: "small", text: `${c.discordId} · case ${c.caseId}` }),
          h("dt", { text: "Set" }), h("dd", { text: `${fmtShort(sec(c.setAt))}${c.setBy ? ` by ${c.setBy}` : ""}` }),
          h("dt", { text: "Review" }), h("dd", { text: `${fmtShortUtc(sec(c.reviewAt))}${c.reviewOutcome ? ` (${c.reviewOutcome} ${c.reviewedAt ? fmtShort(sec(c.reviewedAt)) : ""})` : ""}` }),
          h("dt", { text: "Expires" }), h("dd", { text: c.expiresAt ? fmtShortUtc(sec(c.expiresAt)) : "never (ban)" }),
          c.returnedAt ? [h("dt", { text: "Returned" }), h("dd", { text: `signed in here ${fmtDateTime(sec(c.returnedAt))}${c.acknowledgedAt ? `; acknowledged ${fmtShort(sec(c.acknowledgedAt))}` : "; not yet acknowledged"}` })] : null,
          c.resolvedAt ? [h("dt", { text: "Resolved" }), h("dd", { text: fmtShort(sec(c.resolvedAt)) })] : null,
          h("dt", { text: "Watch-list" }), h("dd", null, watch || "none", c.charactersRenewalRequired ? h("span", { class: "badge warn", text: "renewal required" }) : null, c.charactersRetainUntil ? h("span", { class: "muted small", text: ` kept until ${fmtShort(sec(c.charactersRetainUntil))}` }) : null)),
        actions);
    };
    who.addEventListener("change", () => load(true));
    more.addEventListener("click", () => load(false));
    // a new case
    let caseId = b64url(16); // .108 (Codex 12:04): retired after a valid receipt or a stored reconciliation; an unknown outcome keeps it (and its frozen body) exactly
    const member = h("input", { type: "text", placeholder: "Discord user ID", inputmode: "numeric" });
    const cat = selectOf(Object.keys(CATEGORY_WORDS).filter(k => k !== "tithe_removal").map((k) => ({ key: k, label: CATEGORY_WORDS[k] })), "conduct_removal", { placeholder: "Category…" });
    const reviewAt = h("input", { type: "date" });
    const expiresAt = h("input", { type: "date" });
    const presets = () => { const d = CATEGORY_DEFAULT_DAYS[cat.value]; if (!d) return; reviewAt.value = dateInput(nowSec() + d.review * 86400); expiresAt.value = d.expiry === null ? "" : dateInput(nowSec() + d.expiry * 86400); };
    presets();
    cat.addEventListener("change", presets);
    const err = errorLine(""); err.hidden = true;
    const form = h("form", { class: "filters", novalidate: true }, fieldBox("cs-who", "Member", member, { required: true }), fieldBox("cs-cat", "Category", cat), fieldBox("cs-review", "Review", reviewAt), fieldBox("cs-exp", "Expires", expiresAt, { hint: "empty for a ban" }), h("div", { class: "btn-row" }, h("button", { class: "btn small danger", type: "submit", text: "Open a case" })));
    const pending = h("div");
    let frozen = null; // .103: the exact payload whose answer was lost
    const lock = (on) => { for (const el of form.querySelectorAll("input, select, button")) el.disabled = on; };
    const openCase = async (payload) => { const out = await api("POST", "/api/admin/community/restrictions", payload); if (!out || !out.case || out.case.caseId !== payload.caseId) throw new ApiError(200, { error: "unreadable_answer" }); /* .107 (group 1): the case IS this form's; an empty object or an array is no receipt */ toast(out.replay ? "That case was already opened from this form." : "Case opened.", "good"); caseId = b64url(16); /* .108: the completed operation is retired; the next creation gets a fresh id */ frozen = null; clear(pending); lock(false); member.value = ""; await load(true); };
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault(); err.hidden = true;
      if (!SNOWFLAKE_RE.test(member.value.trim())) { err.textContent = ADMIN_COMMUNITY_ERRORS.invalid_discord_id; err.hidden = false; return; }
      if (frozen) return;
      if (!(await confirmBox("Open a restriction case?", `A ${CATEGORY_WORDS[cat.value]} case about ${member.value.trim()}. A record for the officers: it grants or removes no role; the member is told nothing by this software.`, "Open the case", { danger: true }))) return;
      const payload = { action: "create", caseId, discordId: member.value.trim(), category: cat.value, reviewAt: dayIso(reviewAt.value), expiresAt: expiresAt.value ? dayIso(expiresAt.value) : null };
      try { await openCase(payload); } catch (ex) {
        if (!uncertain(ex)) { err.textContent = explainAdmin(ex, "The case could not be opened."); err.hidden = false; return; }
        frozen = payload;
        lostAnswer({ pending, lock, what: "The case",
          retry: async () => { try { await openCase(frozen); return "done"; } catch (ex2) { if (uncertain(ex2)) return "lost"; frozen = null; clear(pending); lock(false); err.textContent = explainAdmin(ex2, "The case could not be opened."); err.hidden = false; return "done"; } },
          // .108: only the member's complete list proves absence (every page through its continuation); otherwise the outcome stays unknown
          check: async () => {
            const id = frozen.caseId, who0 = frozen.discordId;
            try {
              let next = null;
              for (let page = 0; page < 50; page++) {
                const d = await api("GET", `/api/admin/community/restrictions?discordId=${encodeURIComponent(who0)}${next ? `&cursor=${encodeURIComponent(next)}` : ""}`);
                if (!d || !Array.isArray(d.cases)) return "lost";
                if (d.cases.some((c) => c.caseId === id)) { toast("It was stored.", "good"); caseId = b64url(16); frozen = null; clear(pending); lock(false); member.value = ""; await load(true); return "found"; }
                if (!d.nextCursor) { frozen = null; return "absent"; }
                next = d.nextCursor;
              }
              return "lost";
            } catch { return "lost"; }
          } });
      }
    });
    add(holder, [
      frame("Restriction cases", h("div", { class: "btn-row" }, who, h("button", { class: "btn small", type: "button", text: "Filter", onclick: () => load(true) })),
        h("p", { class: "muted small", text: "Records of bans and removals with their review and expiry dates, appeals and watched characters. A case is evidence for the officers; it never changes a role by itself." }),
        status, list, h("div", { class: "btn-row" }, more)),
      frame("Open a case", null, form, err, pending),
    ]);
    load(true);
  }
  // ---------- the ledger (staff) ----------
  async function adminLedger(area) {
    const holder = h("div", { class: "stack" });
    add(area, holder);
    const who = h("input", { type: "text", placeholder: "Discord user ID", inputmode: "numeric", "aria-label": "Discord user ID" });
    const view = h("div", { class: "stack" });
    // .108 (Codex 12:04): every read and every action is bound to the member and the read it was made for: a late answer for a
    // member the page has left never fills the view, `current` or the actions (the ledger read does not echo the member)
    let current = null, subject = "", ledgerGen = 0, drawnFor = "";
    let drafts = { for: "" }; // .109 (self-review): the three forms' values for the member drawn, kept across redraws
    const load = async () => {
      const gen = ++ledgerGen, sub = subject;
      clear(view);
      if (!SNOWFLAKE_RE.test(sub)) { view.appendChild(h("p", { class: "muted small", text: "Enter a member's Discord user ID to read their ledger." })); return; }
      try { const d = await api("GET", `/api/admin/community/contributions?discordId=${encodeURIComponent(sub)}`); if (gen !== ledgerGen) return; current = d; drawLedger(sub); }
      catch (e) { if (gen !== ledgerGen) return; view.appendChild(noticeBox("warn", "icon-warning", h("p", { text: explainAdmin(e, "The ledger could not be read.") }))); }
    };
    const action = async (payload, done, clears = null) => {
      const gen = ledgerGen; // .108: the read this action was made from
      const draftsFor0 = drawnFor; // .110 (Codex 12:57): the member whose forms this action came from
      try {
        const out = await api("POST", "/api/admin/community/contributions", payload);
        const st = typeof out.result === "object" && out.result ? out.result.status || (out.result.created === false ? "replay" : out.result.created === true ? "created" : "") : "";
        toast(out.ok ? done : `Nothing changed: ${st || "refused"}.`, out.ok ? "good" : "");
        if (out.ok && clears && drafts.for === draftsFor0) for (const k of clears) delete drafts[k]; // .109: a recorded form starts empty; a refused one keeps what was typed. .110: only that member's drafts: if the page has moved to another member, the drafts there are theirs and stay
        // .106 (Codex's .98 review, item 2): the write stands and the ledger could not be re-read: the private view is cleared by
        // the reload below (a refused read shows nothing), while the acknowledgement lives on the document, dismissible, with
        // no undo and no state the Worker did not answer
        if (out.ledger === null && out.withheld) { receiptBar(out.ok ? `${done} ` : "Nothing changed. ", `${out.ok ? `The action was recorded (${st || "done"})` : `The ledger answered ${st || "refused"}`}. The ledger could not be re-read afterwards (${WITHHELD_WORDS[out.withheld] || out.withheld}), so its weeks and payments are not shown; what was recorded stands.`); if (gen === ledgerGen) await load(); return; }
        if (gen !== ledgerGen) return; // .108: the page has moved to another member (or a newer read): this answer's ledger is not drawn there
        if (out.ledger) { current = Object.assign({}, current, { ledger: out.ledger }); drawLedger(drawnFor); } else await load();
      } catch (ex) { if (uncertain(ex)) toast(LOST_LEDGER, "bad"); else acted(ex, "The action was refused."); if (gen === ledgerGen) await load(); } // .109: the forms keep what was sent
    };
    const drawLedger = (sub) => {
      drawnFor = sub; // .108: the member this view and its actions belong to
      clear(view);
      const L = current.ledger, rev = L.revision;
      const weeks = h("tbody");
      for (const o of L.obligations) {
        const acts = h("div", { class: "btn-row" });
        const state = named(selectOf(["open", "exempt", "disputed", "resolved"].map((k) => ({ key: k, label: k })), o.state, { placeholder: null }), "Week state");
        acts.appendChild(state);
        acts.appendChild(h("button", { class: "btn small", type: "button", text: "Set state", onclick: () => action({ action: "state", discordId: sub, obligationId: o.id, state: state.value, expectedRevision: rev }, "State set.") }));
        weeks.appendChild(h("tr", null, h("td", { text: `${fmtShortUtc(sec(o.periodStart))} (#${o.id})` }), h("td", { class: "num", text: gold(o.amountCopper) }), h("td", { class: "num", text: gold(o.paidCopper) }), h("td", { class: "wrap" }, o.state, h("span", { class: "muted small", text: ` · ${EVIDENCE_WORDS[o.evidence] || o.evidence}${o.eligible ? "" : " · recorded new-member exemption"}` })), h("td", { class: "wrap small", text: [o.acknowledgedAt && `ack ${fmtShort(sec(o.acknowledgedAt))}`, o.officerContactAt && `officer ${fmtShort(sec(o.officerContactAt))}`, o.finalNoticeAt && `final ${fmtShort(sec(o.finalNoticeAt))}`, o.finalAcknowledgedAt && `final ack ${fmtShort(sec(o.finalAcknowledgedAt))}`, o.finalOfficerContactAt && `final officer ${fmtShort(sec(o.finalOfficerContactAt))}`].filter(Boolean).join(" · ") || "—" }), h("td", null, acts)));
      }
      const receipts = h("tbody");
      for (const r of L.receipts) {
        const acts = h("div", { class: "btn-row" });
        if (!r.voidedAt && r.id) {
          acts.appendChild(h("button", { class: "btn small danger", type: "button", text: "Void", onclick: async () => { if (await confirmBox("Void this payment?", "Its allocations are reversed, the weeks' contact facts cleared, and it can never pay again.", "Void", { danger: true })) action({ action: "void", discordId: sub, receiptId: r.id, expectedRevision: rev }, "Voided."); } }));
          const week = named(selectOf(L.obligations.map((o) => ({ key: String(o.id), label: `${fmtShortUtc(sec(o.periodStart))} (#${o.id})` })), "", { placeholder: "Reverse from week…" }), "Week to reverse from");
          acts.appendChild(week);
          acts.appendChild(h("button", { class: "btn small", type: "button", text: "Reverse", onclick: () => { if (!week.value) { toast("Choose the week.", "bad"); return; } action({ action: "reverse", discordId: sub, receiptId: r.id, obligationId: Number(week.value), expectedRevision: rev }, "Reversed."); } }));
        }
        receipts.appendChild(h("tr", null, h("td", { text: fmtShort(sec(r.observedAt)) }), h("td", { class: "wrap small", text: `${SOURCE_WORDS[r.source] || r.source}${r.sourceId ? ` · ${r.sourceId}` : ""}${r.payerName ? ` · ${r.payerName}` : ""}${r.recordedBy ? ` · by ${r.recordedBy}` : ""}` }), h("td", { class: "num", text: gold(r.amountCopper) }), h("td", { class: "num", text: gold(r.allocatedCopper) }), h("td", { class: "num", text: gold(r.unallocatedCopper) }), h("td", { text: r.voidedAt ? `voided ${fmtShort(sec(r.voidedAt))}` : r.status }), h("td", null, acts)));
      }
      // new week, new receipt, evidence, allocate
      const src = selectOf(Object.keys(SOURCE_WORDS).map((k) => ({ key: k, label: SOURCE_WORDS[k] })), "officer_manual", { placeholder: null });
      const srcId = h("input", { type: "text", placeholder: "source id" });
      const payer = h("input", { type: "text", placeholder: "payer name as written (optional)" });
      const amount = h("input", { type: "number", min: "1", placeholder: "copper" });
      const seen = h("input", { type: "datetime-local", value: localDT(nowSec()) });
      const rstatus = selectOf(["matched", "disputed", "rejected"].map((k) => ({ key: k, label: k })), "matched", { placeholder: null }); // .109: a payment in a member's ledger is matched to them; the ledger refuses "unmatched" with a member
      const evWeek = h("input", { type: "date" });
      const evState = selectOf(["complete", "partial", "stale", "unavailable"].map((k) => ({ key: k, label: EVIDENCE_WORDS[k] })), "complete", { placeholder: null });
      // .109 (self-review): what is typed into the three forms survives a redraw of this member's ledger, and what was SENT is kept
      // when its answer is lost, so the same values can be sent again (a stored payment or week is answered, never doubled)
      if (drafts.for !== sub) drafts = { for: sub };
      const keep = (key, el, prop = "value") => { if (drafts[key] !== undefined) el[prop] = drafts[key]; const save = () => { drafts[key] = el[prop]; }; el.addEventListener("input", save); el.addEventListener("change", save); };
      keep("src", src); keep("srcId", srcId); keep("payer", payer); keep("amount", amount); keep("seen", seen); keep("rstatus", rstatus); keep("evWeek", evWeek); keep("evState", evState);
      const snap = (rows) => { for (const [k, el, prop] of rows) drafts[k] = el[prop || "value"]; };
      add(view, [
        h("div", { class: "btn-row" }, ynBadge(current.writable, "ledger open", "read-only"), h("span", { class: "muted small", text: `revision ${rev || "—"} · mail reference ${typeof current.mailReference === "string" ? current.mailReference : (current.mailReference && current.mailReference.reference) || "—"}${L.complete ? "" : " · INCOMPLETE: a record is withheld"}` })),
        frame("Historical ledger entries", h("button", { class: "btn small", type: "button", text: "Allocate credit", onclick: () => action({ action: "allocate", discordId: sub }, "Allocated.") }),
          L.obligations.length ? h("div", { class: "table-wrap" }, h("table", { class: "data" }, h("thead", null, h("tr", null, h("th", { text: "Week" }), h("th", { class: "num", text: "Recorded amount" }), h("th", { class: "num", text: "Paid" }), h("th", { text: "Record state" }), h("th", { text: "Contacts" }), h("th", { text: "" }))), weeks)) : h("p", { text: "No historical entries." })),

        frame("Payments", L.unallocatedCopper ? h("span", { class: "badge green", text: `credit ${gold(L.unallocatedCopper)}` }) : null,
          L.receipts.length ? h("div", { class: "table-wrap" }, h("table", { class: "data" }, h("thead", null, h("tr", null, h("th", { text: "Seen" }), h("th", { text: "Source" }), h("th", { class: "num", text: "Amount" }), h("th", { class: "num", text: "Applied" }), h("th", { class: "num", text: "Credit" }), h("th", { text: "Status" }), h("th", { text: "" }))), receipts)) : h("p", { text: "No payment recorded." }),
          h("div", { class: "filters" }, fieldBox("lg-src", "Source", src), fieldBox("lg-srcid", "Source id", srcId, { required: true }), fieldBox("lg-payer", "Payer", payer), fieldBox("lg-amount", "Amount (copper)", amount, { required: true }), fieldBox("lg-seen", "Seen", seen), fieldBox("lg-status", "Status", rstatus),
            h("button", { class: "btn small", type: "button", text: "Record the payment", onclick: () => { const t = fromLocalDT(seen.value); if (!srcId.value.trim() || !amount.value || t === null) { toast(ADMIN_COMMUNITY_ERRORS.invalid_receipt, "bad"); return; } snap([["src", src], ["srcId", srcId], ["payer", payer], ["amount", amount], ["seen", seen], ["rstatus", rstatus]]); action({ action: "receipt", source: src.value, sourceId: srcId.value.trim(), payerName: payer.value.trim() || null, amountCopper: Number(amount.value), observedAt: isoOf(t), matchedDiscordId: sub, status: rstatus.value }, "Payment recorded.", ["src", "srcId", "payer", "amount", "seen", "rstatus"]); } }))),
        frame("Evidence", null, h("p", { class: "muted small", text: "Record how complete the transfer evidence is for the selected week." }),
          h("div", { class: "filters" }, fieldBox("lg-evweek", "Week (its Monday)", evWeek), fieldBox("lg-evstate", "Records", evState), h("button", { class: "btn small", type: "button", text: "Attest", onclick: () => { if (!evWeek.value) { toast(ADMIN_COMMUNITY_ERRORS.invalid_period, "bad"); return; } snap([["evWeek", evWeek], ["evState", evState]]); action({ action: "evidence", periodStart: dayIso(evWeek.value), state: evState.value }, "Attested.", ["evWeek", "evState"]); } }))),
      ]);
    };
    const go = h("button", { class: "btn small", type: "button", text: "Read the ledger" });
    const open = () => { subject = who.value.trim(); load(); };
    go.addEventListener("click", open);
    who.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); open(); } });
    add(holder, [frame("Contribution ledger", h("div", { class: "btn-row" }, who, go), h("p", { class: "muted small", text: "Review voluntary gifts and historical ledger entries for one member. Membership, promotions and raid places are independent of contributions." }), view)]);
    load();
  }
  // ---------- the private inbox ----------
  async function adminInbox(area) {
    const holder = h("div", { class: "stack" });
    add(area, holder);
    const state = named(selectOf([{ key: "open", label: "open" }, { key: "closed", label: "closed" }], "open", { placeholder: null }), "Case list filter");
    const list = h("div", { class: "stack" });
    const detail = h("div", { class: "stack" });
    const status = h("p", { class: "muted small" });
    // .108 (Codex 12:04): the list and the open case are each bound to the selection they were read for, and a refreshed list
    // retires a case detail still being read; (self-review, F1) ONE update whose answer was lost is kept for ITS case, in memory,
    // across a refreshed list and a re-opened case, and is never sent for another case
    let listGen = 0, detailGen = 0, waiting = null; // waiting: { caseId, payload }
    const heldBox = () => {
      if (!waiting) return null;
      const box = noticeBox("warn", "icon-warning", h("p", { text: `An update to case ${waiting.caseId} is still waiting for a lost answer. It stays with that case and is sent for no other: open that case again to retry it, or discard it.` }),
        h("div", { class: "btn-row" }, h("button", { class: "btn small", type: "button", text: "Discard that update", onclick: () => { waiting = null; box.remove(); } })));
      return box;
    };
    const load = async () => {
      const gen = ++listGen;
      ++detailGen; // a case detail still being read belongs to the list that is being replaced
      clear(list); clear(detail);
      { const held = heldBox(); if (held) detail.appendChild(held); }
      try {
        const d = await api("GET", `/api/admin/community/privacy-requests?state=${encodeURIComponent(state.value)}`);
        if (gen !== listGen) return; // a newer list replaced this one
        if (!d || !Array.isArray(d.cases)) throw new ApiError(200, { error: "unreadable_answer" });
        status.textContent = `${d.intakeOpen ? "The form accepts new cases." : "New cases are paused."}${d.truncated ? " The list is truncated." : ""}`;
        if (!d.cases.length) list.appendChild(h("p", { text: `No ${state.value} case.` }));
        for (const c of d.cases) {
          const openBtn = h("button", { class: "btn small", type: "button", text: "Open" });
          openBtn.addEventListener("click", () => openCase(c.caseId));
          list.appendChild(h("div", { class: "card" }, h("div", { class: "card-head" }, h("h3", { text: `${INTAKE_KIND_WORDS[c.kind] || c.kind} · ${c.caseId}` }), h("span", { class: "badge " + (c.status === "completed" || c.status === "declined" ? "muted" : "warn"), text: INTAKE_STATUS_WORDS[c.status] || c.status }), c.lastFrom === "requester" ? h("span", { class: "badge green", text: "requester wrote last" }) : null),
            h("p", { class: "small", text: `${c.subjectHint ? `who: ${c.subjectHint}; ` : ""}${c.characterHint ? `character: ${c.characterHint}; ` : ""}${plural(c.messageCount, "message")}; received ${fmtDateTime(sec(c.createdAt))}; last change ${fmtShort(sec(c.updatedAt))}; suggested review by ${fmtShort(sec(c.suggestedReviewBy))}; kept until ${fmtShort(sec(c.retentionDeadline))}` }), h("div", { class: "btn-row" }, openBtn)));
        }
      } catch (e) { if (gen !== listGen) return; status.textContent = explainAdmin(e, "The inbox could not be read."); }
    };
    const openCase = async (caseId) => {
      const gen = ++detailGen;
      clear(detail);
      try {
        const c = await api("GET", `/api/admin/community/privacy-requests/case?caseId=${encodeURIComponent(caseId)}`);
        if (gen !== detailGen) return; // .108: another case was opened, or the list refreshed, meanwhile: this detail is not shown
        if (!c || c.caseId !== caseId || !Array.isArray(c.messages)) throw new ApiError(200, { error: "unreadable_answer" });
        const mine = waiting && waiting.caseId === caseId ? waiting : null; // (self-review) this case's waiting update, restored below
        let opId = mine ? mine.payload.messageId : b64url(16); // one staff operation per form: a retry replays, never doubles
        const newStatus = selectOf(Object.keys(INTAKE_STATUS_WORDS).map((k) => ({ key: k, label: INTAKE_STATUS_WORDS[k] })), mine ? mine.payload.status : c.status, { placeholder: null });
        const reply = h("textarea", { rows: "4", maxlength: "2000", placeholder: "A reply the requester reads with their code (optional)" });
        if (mine && mine.payload.reply) reply.value = mine.payload.reply;
        const send = h("button", { class: "btn small", type: "button", text: "Update the case" });
        const pending = h("div");
        let frozen = mine ? mine.payload : null; // .103: the exact payload whose answer was lost
        const lock = (on) => { newStatus.disabled = on; reply.disabled = on; send.disabled = on; };
        const settle = () => { if (waiting && waiting.payload.messageId === opId) waiting = null; }; // (self-review) clears only this operation
        const update = async (payload) => { const out = await api("POST", "/api/admin/community/privacy-requests/update", payload); if (!out || out.ok !== true || out.status !== payload.status) throw new ApiError(200, { error: "unreadable_answer" }); /* .107 (group 1): the status applied is the one asked for */ settle(); toast(out.replay ? "That operation was already applied." : out.replied ? "Status set and reply sent." : "Status set.", "good"); await load(); await openCase(caseId); };
        // no check here: a status-only operation leaves no message to look for; the retry is answered with the original result when it was stored
        const showLost = () => {
          lostAnswer({ pending, lock, what: "The update", check: null,
            retry: async () => { try { await update(frozen); return "done"; } catch (ex2) { if (uncertain(ex2)) return "lost"; frozen = null; settle(); clear(pending); lock(false); acted(ex2, "The case could not be updated."); return "done"; } } });
          pending.appendChild(h("div", { class: "btn-row" }, h("button", { class: "btn small", type: "button", text: "Discard this update", onclick: () => { frozen = null; settle(); clear(pending); lock(false); opId = b64url(16); } })));
        };
        send.addEventListener("click", async () => {
          if (frozen) return;
          if (waiting && waiting.caseId !== caseId) { toast(`An update to case ${waiting.caseId} is still waiting for a lost answer: retry or discard it first. Nothing was sent for this case.`, "bad"); return; } // (self-review) one waiting update at a time
          send.disabled = true;
          const payload = { caseId, messageId: opId, status: newStatus.value };
          if (reply.value.trim()) payload.reply = reply.value.trim();
          try { await update(payload); } catch (ex) {
            if (!uncertain(ex)) { acted(ex, "The case could not be updated."); send.disabled = false; return; }
            frozen = payload; waiting = { caseId, payload };
            showLost();
          }
        });
        if (!mine) { const held = heldBox(); if (held) detail.appendChild(held); }
        add(detail, frame(`Case ${c.caseId}`, h("span", { class: "badge", text: INTAKE_STATUS_WORDS[c.status] || c.status }),
          h("p", { class: "small", text: `${INTAKE_KIND_WORDS[c.kind] || c.kind} request${c.subjectHint ? ` · who: ${c.subjectHint}` : ""}${c.characterHint ? ` · character: ${c.characterHint}` : ""} · received ${fmtDateTime(sec(c.createdAt))}${c.closedAt ? ` · closed ${fmtShort(sec(c.closedAt))}` : ""} · kept ${c.retentionDays} days (until ${fmtShort(sec(c.retentionDeadline))})` }),
          h("p", { class: "muted small", text: "A case proves nothing about who owns an account: verify that in the conversation before acting through the site's tools. Replies are read by whoever holds the case code." }),
          h("div", { class: "stack" }, c.messages.map((m) => h("div", { class: "card message" + (m.from === "staff" ? " staff" : "") }, h("div", { class: "card-head" }, h("h3", { text: m.from === "staff" ? "Staff" : "Requester" }), h("span", { class: "muted small", text: fmtDateTime(sec(m.at)) })), h("p", { text: m.text })))),
          c.closedAt ? h("p", { class: "muted small", text: "This case is closed; a status change may still be recorded, no reply is sent." }) : null,
          h("div", { class: "filters" }, fieldBox("pi-status", "Status", newStatus), fieldBox("pi-reply", "Reply", reply), send), pending));
        if (mine) showLost(); // (self-review) the re-opened case restores its waiting update as the same locked operation
      } catch (e) { if (gen !== detailGen) return; add(detail, noticeBox("warn", "icon-warning", h("p", { text: explainAdmin(e, "The case could not be read.") }))); }
    };
    state.addEventListener("change", load);
    add(holder, [frame("Private requests", h("div", { class: "btn-row" }, state), h("p", { class: "muted small", text: "Requests sent without Discord, keyed by case number. Only the status and your replies are written here; a request by itself exports, deletes or changes nothing." }), status, list), detail]);
    load();
  }
  // ---------- directory: character claims ----------
  async function adminClaims(area) {
    const holder = h("div", { class: "stack" });
    add(area, holder);
    const tbody = h("tbody");
    const status = h("p", { class: "muted small" });
    const more = h("button", { class: "btn small", type: "button", text: "Show more", hidden: true });
    let cursor = null, generation = 0; // .106: as the trials list
    const load = async (restart) => {
      const gen = ++generation;
      if (restart) { clear(tbody); cursor = null; }
      more.disabled = true;
      try {
        const d = await api("GET", `/api/admin/community/directory${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`);
        if (gen !== generation) return;
        for (const e of d.entries) {
          const acts = h("div", { class: "btn-row" });
          if (e.kind === "alt" && e.status === "claimed") {
            for (const [decision, label] of [["confirm", "Confirm"], ["reject", "Reject"]]) {
              const b = h("button", { class: "btn small" + (decision === "reject" ? " danger" : ""), type: "button", text: label });
              b.addEventListener("click", async () => { b.disabled = true; try { const out = await api("POST", "/api/admin/community/directory/alt", { ref: e.ref, key: e.key, decision, revision: e.revision }); if (!out || !out.claim || out.claim.ref !== e.ref || out.claim.key !== e.key) throw new ApiError(200, { error: "unreadable_answer" }); /* .108: the receipt names THIS claim */ toast(decision === "confirm" ? "Confirmed." : "Rejected.", "good"); await load(true); } catch (ex) { if (uncertain(ex)) { toast(LOST_REREAD, "bad"); await load(true); return; } acted(ex, "The decision could not be recorded."); if (ex && (ex.status === 409 || ex.status === 404)) await load(true); b.disabled = false; } });
              acts.appendChild(b);
            }
          }
          tbody.appendChild(h("tr", null, h("td", { text: e.displayName || "(no name)" }), h("td", { text: e.name }), h("td", { text: e.kind === "alt" ? `alt (${e.status})` : `main (${e.proof === "keeper" ? "confirmed" : "self-labelled"})` }), h("td", null, e.conflict ? h("span", { class: "badge red", text: "claimed by more than one account" }) : h("span", { class: "muted small", text: "—" })), h("td", { text: fmtShort(sec(e.at)) }), h("td", null, acts)));
        }
        cursor = d.nextCursor; more.hidden = !cursor;
        status.textContent = `${plural(d.counts.pendingClaims, "claim")} waiting · ${plural(d.counts.conflictKeys, "name")} claimed by more than one account${tbody.firstChild ? "" : " · nothing to review"}`;
      } catch (e) { if (gen !== generation) return; if (codeOf(e) === "cursor_stale") { toast(COMMUNITY_ERRORS.cursor_stale); return load(true); } status.textContent = explainAdmin(e, "The claims could not be read."); }
      finally { if (gen === generation) more.disabled = false; }
    };
    more.addEventListener("click", () => load(false));
    add(holder, frame("Character claims", null, h("p", { class: "muted small", text: "Alts members claimed in their profiles, waiting for an officer, and names claimed by more than one account. Confirming only marks the label officer-confirmed in the directory. It does not establish verified character ownership or change any role." }), status, h("div", { class: "table-wrap" }, h("table", { class: "data" }, h("thead", null, h("tr", null, h("th", { text: "Member" }), h("th", { text: "Character" }), h("th", { text: "Claim" }), h("th", { text: "Conflict" }), h("th", { text: "Since" }), h("th", { text: "" }))), tbody)), h("div", { class: "btn-row" }, more)));
    load(true);
  }

  // "Sign in to apply" on the Roles page: after the Discord sign-in the site opens at "/", so the role that was chosen
  // waits in this tab's sessionStorage and the application opens with it.
  try {
    const remembered = sessionStorage.getItem(PICK_KEY);
    if (remembered !== null) sessionStorage.removeItem(PICK_KEY);
    if (remembered && S.signedIn && !S.denied) {
      S.pick = remembered;
      history.replaceState(null, "", "#/apply");
      lastHash = location.hash; // what "Leave without saving?" returns to
    }
  } catch { /* storage off: the Home page it is */ }
  render();
})();
