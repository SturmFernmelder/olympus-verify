// Division II private poll, .400. All instants are Unix seconds. Weekly
// availability and same-size attendance are supplied by the organizer read.
import { openDrafts401 } from "./titan-drafts401.js";
import { weekMonday, weekShift, weeklyMap, weeklyRanges } from "./weekly-time394.js";
import { holidays404, hours404 } from "./titan-week402.js";
import { bosses404 } from "./titan-bosses404.js";
import { createDraft394, rateDraft394 } from "./raid-composition394.js";
import { raidArt357 } from "./raid-art357.js";
import { raidClasses357, raidSpecIcons357 } from "./raid-ui357.js";
import { flexFor402, rolesFor402 } from "./titan-roles402.js";

const raids = { 40: "Onyxia’s Lair", 20: "Hyjal Summit", 10: "Barrow Deeps" };
const encounters = { 40: "ONY", 20: "HYJAL", 10: "BD" };
const server = "America/Chicago";
const labels = { tank: "Tank", healer: "Healer", melee: "Melee DPS", ranged: "Ranged DPS" };
const roles = Object.keys(labels);
const broad = role => role === "melee" || role === "ranged" ? "damage" : role;
const indexInParty = i => "Group " + (Math.floor(i / 5) + 1) + " · " + (i % 5 + 1);
const isPrior = (p, size) => p.history.includes(size);
const volunteer = (p, size) => p.lead.includes(size);
const choices = p => [...new Set([p.role, ...p.flex])].filter(role => roles.includes(role));
const where = (p, size) => p.sizes.includes(size);
const labelTime = (start, duration, timeZone) => {
  const clock = new Intl.DateTimeFormat("en-US", { timeZone, weekday:"short", month:"short",
    day:"numeric", hour:"numeric", minute:"2-digit", timeZoneName:"short" });
  return clock.format(start * 1000) + " – " + clock.format((start + duration * 3600) * 1000);
};

export function targets402(size, input) {
  if (![10,20,40].includes(size)) throw new RangeError("invalid_size");
  if (input !== undefined) {
    if (!input || Array.isArray(input) || Object.keys(input).length !== roles.length ||
        !roles.every(r => Object.hasOwn(input, r) && Number.isInteger(input[r]) && input[r] >= 0 && input[r] <= size) ||
        roles.reduce((n,r) => n + input[r], 0) !== size) throw new RangeError("invalid_targets");
    return Object.fromEntries(roles.map(r => [r, input[r]]));
  }
  const { tank, healer, damage } = createDraft394({ capacity:size }).targets;
  const ranged = Math.ceil(damage / 2);
  return { tank, healer, melee:damage - ranged, ranged };
}

// Share the damage budget in proportion to the requested range split.
// The assignment and the score both use this denominator. A type with
// zero seats is never requested and contributes no points.
const budget = (targets, r) => broad(r) === "damage" ? targets.melee + targets.ranged : targets[r];
const needed = (role,n) => n + " " + (broad(role) === "damage" ? labels[role] : role + (n === 1 ? "" : "s"));

// Minimum-cost assignment with rectangular rows <= columns. A free player
// can be rearranged along a whole chain of flex choices to cover a shortage.
// Dummy columns represent empty seats, never additional people.
export function assignment(cost) {
  const n = cost.length, m = cost[0].length;
  const u = Array(n + 1).fill(0), v = Array(m + 1).fill(0);
  const taken = Array(m + 1).fill(0), prev = Array(m + 1).fill(0);
  for (let row = 1; row <= n; row++) {
    taken[0] = row;
    const slack = Array(m + 1).fill(Infinity), seen = Array(m + 1).fill(false);
    let col = 0;
    do {
      seen[col] = true;
      const i = taken[col];
      let delta = Infinity, next = 0;
      for (let j = 1; j <= m; j++) {
        if (seen[j]) continue;
        const d = cost[i - 1][j - 1] - u[i] - v[j];
        if (d < slack[j]) { slack[j] = d; prev[j] = col; }
        if (slack[j] < delta) { delta = slack[j]; next = j; }
      }
      for (let j = 0; j <= m; j++) {
        if (seen[j]) { u[taken[j]] += delta; v[j] -= delta; }
        else slack[j] -= delta;
      }
      col = next;
    } while (taken[col]);
    while (col) {
      taken[col] = taken[prev[col]];
      col = prev[col];
    }
  }
  const result = Array(n);
  for (let j = 1; j <= m; j++) if (taken[j]) result[taken[j] - 1] = j - 1;
  return result;
}

function recommend(pool, size, targets) {
  if (!pool.length) return [];
  const seats = roles.flatMap(role => Array(targets[role]).fill(role));
  const missed = role => 168000000 / budget(targets, role);
  const repeats = new Map();
  const duplicate = pool.map(p => {
    const key = p.cls + "/" + p.role;
    const count = repeats.get(key) ?? 0;
    repeats.set(key, count + 1);
    return Math.min(count, 40);
  });
  const map = new Map();
  for (const role of roles.filter(r => targets[r] > 0)) {
    const options = pool.map((p, i) => {
      const offered = choices(p);
      const duty = offered.includes(role) ? role : p.role;
      // Match the exact duty first. Returning players and lead volunteers
      // retain priority when two assignments offer equal coverage.
      const cost = (duty === role ? 0 : missed(role)) +
        (isPrior(p, size) ? 0 : 80) + (volunteer(p, size) ? 0 : 2) +
        (duty !== p.role ? 1 : 0) + duplicate[i] / 2048;
      return { duty, cost };
    });
    map.set(role, options);
  }
  const matrix = seats.map(role => Array.from({length:Math.max(pool.length, size)}, (_, i) =>
    map.get(role)[i]?.cost ?? missed(role)));
  const picks = assignment(matrix);
  return picks.flatMap((ix, i) => ix < pool.length ? [{ person:pool[ix], role:map.get(seats[i])[ix].duty }] : []);
}

function summarize(slots, size, targets) {
  const active = slots.filter(Boolean);
  const count = Object.fromEntries(roles.map(role => [role, active.filter(s => s.role === role).length]));
  const players = slots.map(s => s && { cls:s.person.cls, role:broad(s.role), distance:s.role,
    spec:s.role === s.person.role ? s.person.spec : "" });
  const rating = rateDraft394({ size, targets:{ tank:targets.tank, healer:targets.healer,
    damage:targets.melee + targets.ranged }, slots:players, encounter:encounters[size] });
  const leads = active.filter(s => volunteer(s.person, size));
  const prior = active.filter(s => isPrior(s.person, size)).length;
  const mix = roles.reduce((sum, r) => sum + Math.min(count[r], targets[r]), 0);
  const requested = roles.filter(r => targets[r] > 0);
  const weight = new Set(requested.map(broad)).size;
  const coverage = requested.reduce((n,r) => n + Math.min(count[r], targets[r]) / budget(targets, r), 0);
  rating.rating = mix === size ? 100 : Math.min(99, Math.round(40 * active.length / size + 60 * coverage / weight));
  rating.needs = requested.filter(r => targets[r] > count[r]).map(r => needed(r, targets[r] - count[r]));
  return { targets, count, report:rating, prior, leads, mix, filled:active.length };
}

// Cache identical pools. Time overlap is for the entire real window, down
// to the quarter hour, even if local clock changes or the week rolls over.
export function analyze400(people, size, monday, duration, goals, requireHoliday = false) {
  const targets = targets402(size, goals);
  if (!Number.isInteger(duration) || duration < 1 || duration > 5) throw new RangeError("invalid_duration");
  if (new Set(people.map(p => p.id)).size !== people.length) throw new RangeError("duplicate_person");
  const { slots, skipped } = weeklyMap(people, server, monday, size, duration, requireHoliday);
  const pools = new Map();
  const days = Array.from({length:7}, () => []);
  const dayAt = new Intl.DateTimeFormat("en-US", { weekday:"short", timeZone:server });
  const names = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  for (const {start, people:pool} of slots) {
    if (!pool.length) continue;
    const key = JSON.stringify(pool.map(p => p.id));
    if (!pools.has(key)) {
      const suggested = recommend(pool, size, targets);
      const fit = summarize(suggested, size, targets);
      const volunteers = pool.filter(p => volunteer(p, size)).length;
      pools.set(key, { pool, suggested, fit, volunteers });
    }
    const day = names.indexOf(dayAt.format(start * 1000));
    days[day].push({ start, day, ...pools.get(key) });
  }
  const compare = (a,b) => b.fit.report.rating - a.fit.report.rating || b.pool.length - a.pool.length ||
    b.fit.mix - a.fit.mix || Number(!!b.volunteers) - Number(!!a.volunteers) ||
    b.fit.prior - a.fit.prior || b.fit.report.planned - a.fit.report.planned ||
    b.fit.report.spread - a.fit.report.spread || a.start - b.start;
  const best = days.map(day => day.sort((a,b) => a.start - b.start).slice().sort(compare)[0]);
  return { days, best, top:best.filter(Boolean).sort(compare)[0], skipped, targets };
}

// Spread scarce roles and classes first. Prefer a healer per group and share
// melee support with melee. Keep incomplete groups close in size.
function partyCost(group, coverage) {
  const count = r => group.filter(s => s.role === r).length;
  const extra = r => Math.max(0, count(r) - 1);
  const duplicates = group.length - new Set(group.map(s => s.person.cls)).size;
  const melee = count("melee"), ranged = count("ranged");
  const support = group.some(s => s.person.cls === "shaman");
  const covered = coverage.filter(classes => group.some(s => classes.has(s.person.cls))).length;
  return 1000 * group.length ** 2 + 200 * extra("healer") + 100 * extra("tank") +
    20 * duplicates + 3 * (melee ** 2 + ranged ** 2) - (support ? 4 * melee : 0) - 10 * covered;
}

export function group400(selected, size, goals) {
  const targets = targets402(size, goals);
  if (selected.length > size || new Set(selected.map(p => p.id)).size !== selected.length ||
      selected.some(p => !where(p, size) || !roles.includes(p.role))) throw new RangeError("invalid_selection");
  const picks = recommend(selected, size, targets);
  const report = summarize(picks, size, targets).report;
  const coverage = report.utility.filter(u => report.tasks.some(t => t.title === u.title)).map(u => new Set(u.candidates));
  return arrangeParties400(picks, size, coverage);
}

// Group already assigned duties without another pass over the flex choices.
export function arrangeParties400(picks, size, coverage) {
  const groups = Array.from({length:size / 5}, () => []);
  const cost = group => partyCost(group, coverage);
  for (const s of picks) {
    const score = g => g.length >= 5 ? Infinity : cost([...g, s]) - cost(g);
    groups.reduce((a,b) => score(a) <= score(b) ? a : b).push(s);
  }
  // Every exchange must strictly improve the pair, so a later swap cannot
  // cycle back to an earlier solution. No unselected player can enter.
  for (let pass = 0; pass < 5; pass++) {
    let changed = false;
    for (const [i, a] of groups.entries()) {
      for (const b of groups.slice(i + 1)) {
        for (let x = 0; x < a.length; x++) for (let y = 0; y < b.length; y++) {
          const before = cost(a) + cost(b);
          [a[x],b[y]] = [b[y],a[x]];
          if (cost(a) + cost(b) < before) changed = true;
          else [a[x],b[y]] = [b[y],a[x]];
        }
      }
    }
    if (!changed) break;
  }
  return groups.flatMap(group => [...group, ...Array(5 - group.length).fill(null)]);
}

export function edit400(draft, edit, pool) {
  const { index } = edit, slots = draft.slots.slice(), replacements = draft.replacements.slice();
  const valid = i => Number.isInteger(i) && i >= 0 && i < slots.length;
  if (!valid(index)) throw new RangeError("invalid_seat");
  const old = slots[index];
  if (edit.kind === "swap" && valid(edit.to)) {
    [slots[index], slots[edit.to]] = [slots[edit.to], old];
  } else if (edit.kind === "duty" && old && choices(old.person).includes(edit.role)) {
    slots[index] = { ...old, role:edit.role };
  } else if (edit.kind === "remove" && old) {
    slots[index] = null;
  } else if (edit.kind === "replace") {
    const person = pool.find(p => p.id === edit.id && where(p, slots.length));
    if (!person || slots.some(s => s && s.person.id === edit.id)) throw new RangeError("unavailable_player");
    if (old) replacements.push({ from:old.person, to:person, group:Math.floor(index / 5) + 1 });
    slots[index] = { person, role:person.role };
  } else throw new RangeError("invalid_edit");
  return { ...draft, slots, replacements };
}

function responseLabel(people) {
  const sameName = new Map(), ordinal = new Map();
  people.forEach((p,i) => {
    sameName.set(p.name, (sameName.get(p.name) ?? 0) + 1);
    ordinal.set(p.id,i+1);
  });
  return p => p.name + (sameName.get(p.name)>1 ? " · Response " + ordinal.get(p.id) : "");
}

export function lineup400(size, start, duration, draft, people=draft.slots.filter(Boolean).map(s=>s.person)) {
  const name = responseLabel(people);
  return ["Division II · " + raids[size] + " (" + size + ") · Draft", labelTime(start, duration, server),
    ...draft.slots.flatMap((s, i) => [
      ...(i % 5 ? [] : ["", "Group " + (1 + Math.floor(i / 5))]),
      s ? name(s.person) + " · " + labels[s.role] : "Open"
    ])].join("\n");
}

const dateAt = new Intl.DateTimeFormat("en-US", { timeZone:server, weekday:"short", month:"short", day:"numeric" });
const timeAt = new Intl.DateTimeFormat("en-US", { timeZone:server, hour:"numeric", minute:"2-digit", timeZoneName:"short" });

const formatBuild = s => s.replace(/(^|-)([a-z])/g, (_, dash, first) => (dash ? " " : "") + first.toUpperCase());

const builds = Object.keys(raidSpecIcons357).flatMap(key => {
  const cls = key.split("-")[0], spec = key.slice(cls.length + 1);
  return rolesFor402(cls, spec).map(role => ({ cls, spec, role }));
});
const duties = new Map([["Tank rotation","tank"],["Healing teams","healer"],["Ranged damage","ranged"]]);
const validMain = p => rolesFor402(p.cls,p.spec).includes(p.role);
const validFlex = p => p.flex.filter(r => flexFor402(p.cls,p.role).includes(r));
const reviewRole = p => !validMain(p) ? "Main role needs review · excluded from planning" :
  validFlex(p).length !== p.flex.length ? "Unavailable flex ignored" : "";
const otherTeam = (p, size) => p.otherTeams?.[size] === "olympus" ? "OLYMPUS guild" :
  p.otherTeams?.[size] === "outside" ? "Outside OLYMPUS" : "Affiliation unknown";

// Reuse the encounter tasks and potential utility from the composition
// builder. A flex declaration alone cannot identify a player's second spec.
export function guidance402(slots, fit, pool) {
  const selected = new Set(slots.filter(Boolean).map(s => s.person.id));
  const present = new Set(slots.filter(Boolean).map(s => s.person.cls));
  const missing = raidClasses357.filter(c => !present.has(c));
  const open = pool.filter(p => !selected.has(p.id));
  const gaps = fit.report.tasks.filter(t => t.sources.length < t.minimum);
  const options = [];
  for (const {cls, spec, role} of builds) {
    const short = Math.max(0, fit.targets[role] - fit.count[role]);
    const covers = fit.report.utility.filter(u => Object.hasOwn(u.spells, cls) && (!u.spec || u.spec === spec));
    const tasks = gaps.filter(t => duties.get(t.title) === role || covers.some(u => t.title === u.title));
    const utility = covers.filter(u => !u.matches && !tasks.some(t => t.title === u.title))
      .sort((a,b) => Number(!!b.spec) - Number(!!a.spec));
    if (!short && !tasks.length && !utility.length) continue;
    const available = open.filter(p => p.cls === cls && p.spec === spec && p.role === role).length;
    if (!available && slots.some(s => s?.person.cls === cls && s.person.spec === spec && s.role === role)) continue;
    const score = 1000 * Number(!!short) + 100 * tasks.length + 50 * Number(!!available) +
      20 * Number(missing.includes(cls)) + 10 * Number(utility.some(u => u.spec)) + utility.length;
    const reasons = [
      ...(short ? [needed(role,short) + " needed"] : []),
      ...tasks.map(t => t.title), ...utility.map(u => u.spells[cls])
    ];
    options.push({ cls, spec, role, available, score, reasons:reasons.slice(0,3) });
  }
  // Highlight one alternative per short duty first, then other classes.
  // These examples never participate in player selection or assignment.
  options.sort((a,b) => b.score - a.score);
  const byClass = new Map();
  for (const role of roles) {
    if (fit.count[role] >= fit.targets[role]) continue;
    const choice = options.find(o => o.role === role && !byClass.has(o.cls));
    if (choice) byClass.set(choice.cls,choice);
  }
  for (const o of options) if (!byClass.has(o.cls)) byClass.set(o.cls,o);
  return { missing, suggestions:[...byClass.values()] };
}

function weeklyHours(h, person, monday, publicPoll) {
  let ranges;
  try {
    ranges = weeklyRanges(person, server, monday, publicPoll);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return h("p", { text:"Could not convert this time zone." });
  }
  if (!ranges.length) return h("p", { text:"No available hours selected." });
  return h("ul", { class:"tva-hours" }, ranges.map(({ start, end }) => h("li", null,
    h("strong", { text:labelTime(start, (end - start) / 3600, server) }),
    person.zone !== server && h("small", { text:labelTime(start, (end - start) / 3600, person.zone) + " local" }))));
}

export function mountAnalysis400(host, { h, people:answers, viewer, live = () => true, store = openDrafts401(viewer), publicPoll = false, directory406 = null }) {
  // Keep earlier replies intact in the directory. Only compatible offers
  // can contribute to a suggestion or return to a saved seat.
  const people = answers.filter(validMain).map(p => ({ ...p, flex:validFlex(p) }));
  const excluded = answers.length - people.length;
  const ignored = answers.filter(p => validMain(p) && validFlex(p).length !== p.flex.length).length;
  const root = h("section", { class:"tva400", "aria-label":"Titan Vanguard raid analysis" });
  const txt = (tag, text, cls) => h(tag, { class:cls, text });
  const hint = text => txt("p", text, "muted");
  const button = (text, act, props = {}) => h("button", { type:"button", class:"btn small",
    onclick:() => { if (live()) act(); }, ...props }, text);
  const picker = (title, options, value, change) => {
    const box = h("select", { "aria-label":title, onchange:() => { if (live()) change(box.value); } },
      options.map(([v, text]) => h("option", { value:String(v), selected:value === v, text })));
    return box;
  };
  const control = (title, ...args) => h("label", { class:"tva-control" }, title, picker(title, ...args));
  const sizes = [40,20,10];
  const week = weekMonday(server);
  const drafts = new Map(), messages = new Map();
  const preferences = new Map();
  const saved = h("div", { class:"tva-saved" });
  const keyOf = d => [d.size, d.start, d.duration].join("/");
  const latest = store.list()[0];
  let displayed="",receiptNode;
  store.subscribe?.((key,reopen)=>{
    if(!live())return;
    if(reopen){
      drafts.delete(key);
      messages.delete(key);
      if(displayed===key){redraw(Number(key.split("/")[1]));return;}
    }
    showSaved(displayed);
    if(receiptNode)receiptNode.textContent=stateLabel(displayed);
  });
  const counts = s => people.filter(p => where(p, s)).length;
  const holidays = publicPoll ? holidays404 : [];
  let monday = holidays.some(w => w.monday === week) ? week : weekShift(week, 1), duration = 4;
  let size = sizes.find(counts) ?? 40;
  let analysis;
  const name = responseLabel(answers);
  const playerName = p => directory406 ? directory406.link(p) : name(p);
  const icon = p => raidClasses357.includes(p.cls) &&
    h("img", { src:"/static/wow/class-" + p.cls + ".png", width:24, height:24, alt:p.cls, class:"rp-emblem" });
  const build = p => [formatBuild(p.cls), formatBuild(p.spec), labels[p.role], reviewRole(p)].filter(Boolean).join(" · ");
  const directory = h("details", { class:"tva-note" }, txt("summary", "All replies (" + answers.length + ")"));
  const search = h("input", { type:"search", "aria-label":"Search all replies", autocomplete:"off",
    placeholder:"Character, Discord, guild, class or role" });
  const list = h("div", { class:"tva-list" });
  const fold = s => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
  // Player answers describe boss experience only. Returning status continues
  // to come exclusively from recorded attendance of the same raid size.
  function experience(p,s){
    const cleared=p.clears?.[s];
    if(!Array.isArray(cleared))return "Self-reported clears · Unanswered";
    if(!cleared.length)return "Self-reported clears · None yet";
    return "Self-reported clears · "+cleared.length+" of "+bosses404[s].length+" · "+cleared.join(" • ");
  }
  function replyList() {
    if (!live()) return;
    const query = fold(search.value || "");
    const matches = answers.filter(p => fold([p.name,p.accountLabel,p.guild,build(p)].join(" ")).includes(query));
    list.replaceChildren();
    if (!matches.length) {
      list.append(hint(answers.length ? "No replies match this search." : "No replies yet."));
      return;
    }
    for (const p of matches) {
      const availability = h("div");
      const entry = h("details", { ontoggle:() => {
        if (live() && entry.open && !availability.firstChild) availability.append(weeklyHours(h, p, monday, publicPoll));
      } }, h("summary", null, icon(p), " ", name(p), " · ", build(p)),
        directory406?.link(p, "View full submission"),
        hint([p.accountLabel, p.guild, p.verified ? "Verified" : p.linked ? "Link needs review" : "Entered manually"].filter(Boolean).join(" · ")),
        h("ul", null, sizes.map(s => h("li", null, raids[s] + " · " +
          (where(p, s) ? "Interested" : p.other.includes(s) ? "Already in another raid · " + otherTeam(p,s) : "No") +
          (volunteer(p, s) ? " · Can lead" : "") + (isPrior(p, s) ? " · ★ Returning" : ""),
          publicPoll && where(p,s) && hint(experience(p,s))))),
        hint((p.flex.length ? "Flex · " + p.flex.map(r => labels[r]).join(", ") : "Main role only") +
          (p.standby ? " · Standby OK" : " · No standby")),
        publicPoll && hint(holidays.map(w => w.label + " · " + hours404(p.holidays?.[w.monday])).join(" / ")),
        p.notes && txt("p", p.notes), txt("h4", "Chicago week of " + monday + " · " + p.zone), availability);
      list.append(entry);
    }
  }
  search.addEventListener("input", replyList);
  directory.append(search, list);
  host.append(root);

  function openLineup(item) {
    size = item.size;
    duration = item.duration;
    monday = weekMonday(server, item.start);
    redraw(item.start);
  }

  function redraw(start) {
    if (!live()) return;
    analysis = analyze400(people, size, monday, duration, preferences.get(size), publicPoll);
    draw(start ? analysis.days.flat().find(w => w.start === start) : analysis.top, start);
  }

  function persist(key,draft) {
    const result = store.save(key, draft);
    messages.set(key, result.ok ? (store.note ? "" : "Saved on this browser · " + new Date().toLocaleTimeString()) : result.warning);
    showSaved(key);
  }

  function goalEditor(key, window) {
    const current = analysis.targets;
    const invalid = "Enter a whole number from 0 to " + size + " for each role.";
    const totals = h("span", { role:"status", class:"tva-message" });
    const inputs = Object.fromEntries(roles.map(r => [r,h("input", {
      type:"number", min:0, max:size, step:1, value:String(current[r]), inputmode:"numeric",
      "aria-label":labels[r] + " target", oninput:validate
    })]));
    const apply = button("Apply targets", () => {
      const next = validate();
      if (!next) return;
      preferences.set(size, next);
      if (window) {
        const draft = { ...drafts.get(key), targets:next };
        drafts.set(key,draft);
        persist(key,draft);
      }
      redraw(window?.start);
    });
    const reset = button("Use defaults", () => {
      const defaults = targets402(size);
      for (const r of roles) inputs[r].value = String(defaults[r]);
      validate();
    });
    function validate() {
      const values = roles.map(r => inputs[r].value.trim());
      apply.disabled = true;
      if (values.some(v => !/^\d+$/.test(v) || Number(v) > size)) {
        totals.textContent = invalid;
        return;
      }
      const used = values.reduce((sum,v) => sum + Number(v), 0);
      const count = used + " / " + size;
      if (used !== size) {
        totals.textContent = count + " · " + (used < size ? "Add " : "Remove ") + Math.abs(size - used);
        return;
      }
      const next = targets402(size, Object.fromEntries(roles.map((r,i) => [r,Number(values[i])])));
      const changed = roles.some(r => current[r] !== next[r]);
      totals.textContent = count + (changed ? " · Ready to apply" : " · In use");
      apply.disabled = !changed;
      return changed ? next : null;
    }
    validate();
    return h("fieldset", { class:"tva-targets" },
      txt("legend", "Role targets · " + size + " players"),
      h("div", { class:"tva-counts" }, roles.map(r => h("label", { class:"tva-control" }, labels[r], inputs[r]))),
      h("div", { class:"tva-row" }, apply, reset, totals),
      hint(window ? "Apply to recalculate times and suggestions. Your selected players, groups and duties stay in place." :
        "These targets apply to this size in this tab until a time is available."));
  }

  function suggestions(slots, fit, pool, expanded) {
    const { missing, suggestions:options } = guidance402(slots,fit,pool);
    if (!missing.length && !options.length) return hint("Every class is represented and the coverage checks have candidates.");
    return h("details", { class:"tva-note", open:expanded }, txt("summary", "Class & spec suggestions · " +
      (missing.length ? missing.length + (missing.length === 1 ? " missing class" : " missing classes") : "Check coverage")),
      missing.length ? hint("Classes absent · " + missing.map(formatBuild).join(", ")) : null,
      options.length ? h("ul", { class:"tva-options" }, options.map(o => h("li", null,
        h("div", { class:"tva-row" }, h("img", { src:raidSpecIcons357[o.cls + "-" + o.spec], width:24, height:24, alt:"", class:"rp-emblem" }),
          txt("strong", formatBuild(o.spec) + " " + formatBuild(o.cls))),
        txt("small", labels[o.role] + (o.available ? " · " + o.available + " available in main role" : " · Ask about flex or recruit")),
        txt("small", o.reasons.join(" · "), "muted")
      ))) : null,
      hint("Examples for missing roles, encounter jobs and utility. Confirm talents and spells with players before assigning a job."));
  }

  function stateLabel(key){
    return [store.note?.(key),messages.get(key),store.warning].filter(Boolean).join(" ");
  }
  function showSaved(key) {
    displayed=key;
    const state=store.options?.(key);
    const items = store.list();
    const selected = items.find(d => keyOf(d) === key);
    const row = h("div", { class:"tva-row" });
    const note = h("p", { role:"status", class:"tva-message" });
    if (items.length) {
      const options = items.map(d => [keyOf(d), (d.kind ? d.kind+" · " : "") + raids[d.size] + " · " +
        labelTime(d.start, d.duration, server) + " · " + d.count + "/" + d.size + " saved"]);
      row.append(control("Saved lineups", [["", "Open a draft…"], ...options], selected ? key : "", value => {
        const item = items.find(d => keyOf(d) === value);
        if (item) openLineup(item);
        else showSaved(key);
      }));
    }
    if(store.refresh)row.append(button("Check shared lineups",()=>store.refresh()));
    if(state?.local&&drafts.has(key))row.append(button("Share this draft",()=>persist(key,drafts.get(key))));
    if(state?.blocked){
      if(state.review&&drafts.has(key))row.append(button("Apply reviewed draft",()=>store.adopt(key,drafts.get(key))));
      if(state.retry)row.append(button("Retry my save",()=>store.retry(key)));
      if(state.canMerge)row.append(button("Merge separate edits",()=>store.merge(key)));
      row.append(button("Use shared version",()=>{
        row.replaceChildren(txt("strong","Discard your unsaved edits on this device and open the shared version?"),
          button("Confirm discard",()=>store.discard(key)),button("Cancel",()=>showSaved(key)));
      }));
    }
    if (selected&&!state?.blocked&&!state?.busy&&!state?.stale) {
      const forget = button("Forget lineup", () => {
        const confirm = button("Confirm forget", () => {
          const result = store.remove(key,state?.revision);
          if (!result.ok) { note.textContent = result.warning; return; }
          if(store.options?.(key).busy){showSaved(key);return;}
          drafts.delete(key);
          messages.delete(key);
          redraw(analysis.days.flat().some(w => w.start === selected.start) ? selected.start : undefined);
        });
        row.replaceChildren(txt("strong", state&&!state.local?"Clear this lineup for all three planners? This leaves real signups unchanged.":"Forget this saved lineup on this browser?"), confirm,
          button("Cancel", () => showSaved(key)));
      });
      row.append(forget);
    }
    note.textContent=stateLabel(key)||(state?"Edits save to Olympus for all three planners. Suggestions leave the lineup unchanged until you select them.":"Drafts save automatically on this browser. Opening a suggestion leaves your lineup unchanged.");
    saved.replaceChildren(row,note);
    if(state?.raced){
      const seat=s=>{
        if(!s)return "Open";
        const player=people.find(p=>p.sharedId===s[0]);
        return [player ? playerName(player) : "Unavailable"," · ",labels[s[1]]];
      };
      const details=h("details",{class:"tva-note",open:true},txt("summary","Compare your changes with Olympus"));
      if(!state.current||!state.pending)details.append(hint(state.current?"Your request to clear the lineup did not apply.":"The shared lineup was cleared."));
      else{
        const differences=[];
        state.current.slots.forEach((s,i)=>{
          if(JSON.stringify(s)!==JSON.stringify(state.pending.slots[i]))
            differences.push(h("li",null,indexInParty(i)+" · Yours — ",seat(state.pending.slots[i])," · Shared — ",seat(s)));
        });
        for(const r of roles)if(state.current.targets[r]!==state.pending.targets[r])
          differences.push(txt("li",labels[r]+" target · Yours "+state.pending.targets[r]+" · Shared "+state.current.targets[r]));
        if(JSON.stringify(state.current.replacements)!==JSON.stringify(state.pending.replacements))
          differences.push(txt("li","The replacement histories differ."));
        details.append(h("ul",null,differences),hint(state.canMerge?"Separate edits can be merged safely.":"Copy your lineup before discarding changes. Reapply conflicting edits after reviewing the shared version."));
      }
      saved.append(details);
    }
  }

  function draw(window, requestedStart) {
    if (!live()) return;
    receiptNode=null;
    const activeStart = window?.start ?? requestedStart;
    const key = activeStart ? keyOf({size, start:activeStart, duration}) : "";
    if (window && !drafts.has(key)) {
      const result = store.read(key, window.pool);
      const restored=result.draft ?? { slots:Array(size).fill(null), replacements:[] };
      restored.targets??=targets402(size,preferences.get(size));
      drafts.set(key,restored);
      messages.set(key, result.warning || (result.draft && !store.note ? "Restored from this browser. Check the lineup before using it." : ""));
    }
    // A saved window can override the last preference for this size. Keep
    // the exact start open when its recomputed best time moves elsewhere.
    const goals = targets402(size, drafts.get(key)?.targets ?? (key ? store.targets?.(key) : undefined) ?? preferences.get(size));
    if (roles.some(r => goals[r] !== analysis.targets[r])) {
      analysis = analyze400(people, size, monday, duration, goals, publicPoll);
      if (window) window = analysis.days.flat().find(w => w.start === activeStart);
    }
    const weeks = Array.from({length:9}, (_, i) => weekShift(week, i));
    if (!weeks.includes(monday)) weeks.unshift(monday);
    const weekChoices = weeks.map(day => {
      const holiday = holidays.find(w => w.monday === day);
      const when = day === week ? " · This week" : day === weekShift(week,1) ? " · Next week" : "";
      return [day, day + (holiday ? " · " + holiday.label : publicPoll ? " · Usual week" : "") + when];
    });
    const relevant = people.filter(p => where(p,size));
    const holidaySummary = holidays.map(w => {
      const masks = relevant.map(p => p.holidays?.[w.monday]).filter(Boolean);
      const available = masks.filter(mask => mask.includes("1")).length;
      return button([txt("strong",w.label), txt("small",w.dates),
        txt("span",available+" with hours · "+(masks.length-available)+" unavailable"),
        txt("small",(relevant.length-masks.length)+" unanswered")],
        () => { monday=w.monday; redraw(); }, {class:"tva-day","aria-pressed":String(w.monday===monday)});
    });
    const raidTabs = h("div", { class:"tva-raids" }, sizes.map(s => {
      const choice = button([h("img", { src:raidArt357(raids[s]).icon, alt:"", width:34, height:34 }),
        h("span", null, txt("strong", raids[s]), txt("small", s + " players · " + counts(s) + " interested"))],
        () => { size = s; redraw(); }, { class:"tva-tab", "aria-pressed":String(s === size) });
      return choice;
    }));
    replyList();
    root.replaceChildren(
      directory,
      (excluded || ignored) ? h("p", { class:"tva-short" },
        excluded ? excluded + " excluded for a main role mismatch. " : "",
        ignored ? ignored + " with unsupported flex roles ignored. " : "",
        "Open All replies and ask the flagged players to update My reply.") : "",
      saved,
      txt("h3", "Find a raid time"),
      raidTabs,
      publicPoll && h("div", {class:"tva-raids"}, holidaySummary),
      publicPoll && hint("Counts cover people interested in this raid. Holiday hours follow each player’s local dates. An unanswered holiday contributes no hours. Times below show the full run in Chicago, including any hours that cross a local week boundary."),
      h("div", { class:"tva-row" },
        control("Week of Monday", weekChoices, monday, v => { monday = v; redraw(); }),
        control("Duration", [1,2,3,4,5].map(n => [n,n === 1 ? "1 hour" : n + " hours"]), duration, v => { duration = Number(v); redraw(); }),
        txt("span", "Server time · Chicago", "muted")),
      goalEditor(key, window),
      h("details", { class:"tva-note" }, txt("summary", "How times and players are ranked"),
        hint("Each day shows the strongest quarter-hour start. Every player must be available for the whole run in their own time zone. Choose a week to account for daylight saving."),
        hint("Filled seats earn up to 40 points. Requested tank, healer and damage roles split 60 points equally. Melee and ranged split the damage points in proportion to your targets. Ties favor more available players, role coverage, lead interest, returning players and class coverage."),
        hint("Only recorded attendance in a raid of the same size earns a returning marker. Suggested groups use offered roles and spread healing and class support. A draft never changes attendance, seats, permissions or signups.")));
    if (analysis.skipped) root.append(hint(analysis.skipped + " responses could not be converted. Check browser time-zone support."));
    if (!window) {
      showSaved(key);
      if (requestedStart) {
        root.append(hint("Nobody is currently available for the full saved time. The draft stays saved until you forget it or it expires."));
        if (analysis.top) root.append(button("Show best available time", () => draw(analysis.top)));
        return;
      }
      root.append(hint(counts(size) ? "No one covers a whole run at this duration. Try fewer hours." :
        "No volunteers for this raid yet. The first response will give you a time to compare."));
      return;
    }
    const dayGrid = h("div", { class:"tva-days" }, analysis.best.map((candidate, day) => {
      if(day===window.day)candidate=window;
      const date = dateAt.format(Date.parse(monday + "T12:00:00Z") + day * 86400000);
      if (!candidate) return h("div", { class:"tva-empty" }, date, txt("small", "No overlap"));
      return button([
        txt("small", date),
        txt("strong", timeAt.format(candidate.start * 1000)),
        txt("span", candidate.pool.length + " available"),
        txt("small", candidate === analysis.top ? "★ Best fit" : "Fit " + candidate.fit.report.rating + "/100")
      ], () => draw(candidate), { class:"tva-day", "aria-pressed":String(day === window.day) });
    }));
    const { pool, suggested, fit, start, volunteers } = window;
    const slots = analysis.days[window.day].map(w => [w.start, timeAt.format(w.start * 1000) +
      " · " + w.pool.length + " available · " + w.fit.report.rating + "/100"]);
    const roleTiles = (fit) => h("div", { class:"tva-counts" }, roles.map(r =>
      h("div", null, txt("small", labels[r]), txt("strong", fit.count[r] + " / " + fit.targets[r],
        fit.count[r] < fit.targets[r] ? "tva-short" : "tva-met"))));
    const leader = size === 40 ? "40-player lead assigned separately" :
      volunteers ? volunteers + " willing to lead" : "Lead needed";
    root.append(dayGrid, h("div", { class:"tva-row" },
      control("Available starts", slots, start, v => draw(analysis.days[window.day].find(w => w.start === Number(v)))),
      txt("strong", labelTime(start, duration, server))),
      h("div", { class:"tva-summary" },
        txt("strong", "Suggested lineup · " + fit.report.rating + "/100 fit"),
        txt("p", pool.length + " available · " + fit.filled + " of " + size + " seats · " + fit.prior +
          " returning in suggestion · " + leader), roleTiles(fit), suggestions(suggested,fit,pool,false)));

    showSaved(key);
    let draft = drafts.get(key), moving = null;
    const controls = h("div", { class:"tva-row" });
    const candidates = h("div", { class:"tva-pool" });
    const board = h("div", { class:"tva-board" });
    const status = h("p", { role:"status", class:"tva-message" });
    const history = [];
    const checked = new Map();
    function change(next, message) {
      if (history.length === 25) history.shift();
      history.push(draft);
      show(next, message);
    }
    function edit(action, message) { change(edit400(draft, action, pool), message); }
    const selectSuggested = button("Select suggested", () => {
      change({ ...draft, slots:group400(suggested.map(s => s.person), size, goals) }, "Suggested groups ready. You can swap or replace players.");
    });
    const arrange = button("Balance selected", () => change({ ...draft,
      slots:group400(draft.slots.filter(Boolean).map(s => s.person), size, goals) }, "Groups and roles rebalanced for your selection."));
    const undo = button("Undo", () => show(history.pop(), "Last change undone."));
    const count = txt("strong", "");
    controls.append(count, selectSuggested, arrange, undo);
    const suggestedIds = new Set(suggested.map(s => s.person.id));
    for (const p of pool) {
      const input = h("input", { type:"checkbox", "aria-label":"Select " + name(p), onchange:() => {
        if (!live()) return;
        if (input.checked) edit({ kind:"replace", index:draft.slots.indexOf(null), id:p.id }, name(p) + " added in their main role.");
        else edit({ kind:"remove", index:draft.slots.findIndex(s => s?.person.id === p.id) }, name(p) + " removed from this draft.");
      } });
      checked.set(p.id, input);
      const badge = (text, cls) => txt("span", text, "tva-badge " + cls);
      candidates.append(h(directory406 ? "div" : "label", { class:"tva-person" }, input, icon(p), h("span", null,
        h("strong", null, playerName(p)), txt("small", [p.guild, p.verified ? "Verified" : p.linked ? "Link needs review" : "Entered manually"].filter(Boolean).join(" · ")),
        txt("small", build(p)),
        publicPoll && txt("small", experience(p,size)),
        p.flex.length ? txt("small", "Flex · " + p.flex.map(r => labels[r]).join(", ")) : null,
        txt("small", labelTime(start, duration, p.zone) + " · " + p.zone),
        p.notes && txt("small", p.notes),
        h("span", { class:"tva-tags" }, isPrior(p, size) && badge("★ Returning " + size, "tva-gold"),
          volunteer(p, size) && badge("Can lead", "tva-met"), p.standby && badge("Standby OK", ""),
          suggestedIds.has(p.id) && badge("Suggested", "")))));
    }
    const receipt = h("p", { role:"status", class:"tva-message" });
    receiptNode=receipt;
    root.append(txt("h3", "Choose players"), hint("Select players or start with the suggestion. Each start time and duration has its own draft."),
      controls, candidates, status, receipt, board);

    function show(next, message) {
      if (!live()) return;
      draft = message ? { ...next, targets:goals } : next;
      drafts.set(key, draft);
      if (message) persist(key,draft);
      receipt.textContent = stateLabel(key);
      moving = null;
      const taken = new Set(draft.slots.filter(Boolean).map(s => s.person.id));
      const reserve = pool.filter(p => !taken.has(p.id));
      count.textContent = taken.size + " / " + size + " selected";
      for (const [id, box] of checked) {
        box.checked = taken.has(id);
        box.disabled = taken.size >= size && !box.checked;
      }
      arrange.disabled = !taken.size;
      undo.disabled = !history.length;
      status.textContent = message;
      renderBoard(reserve);
    }
    function renderBoard(reserve) {
      const empty = i => "Empty seat " + (i % 5 + 1);
      const move = i => {
        if (moving === null) {
          moving = i;
          status.textContent = "Choose a seat to move or swap " + name(draft.slots[i].person) + ".";
          renderBoard(reserve);
        } else if (moving === i) {
          moving = null;
          status.textContent = "Move canceled.";
          renderBoard(reserve);
        } else edit({ kind:"swap", index:moving, to:i }, "Seat change applied to this draft.");
      };
      function seat(s, i) {
        const title = s ? name(s.person) : empty(i);
        const canMove = moving !== null;
        const roleChoice = s && choices(s.person).length > 1 ?
          picker("Duty for " + title, choices(s.person).map(r => [r, labels[r]]), s.role,
            role => edit({ kind:"duty", index:i, role }, "Role updated for " + title + ".")) :
          s && txt("span", labels[s.role]);
        const replacement = reserve.length && !canMove ? picker((s ? "Replace " : "Fill ") + title + " · " + indexInParty(i),
          [["",s ? "Replace…" : "Add…"], ...reserve.map(p => [p.id, name(p) + " · " + labels[p.role]])], "",
          id => { if (id) edit({ kind:"replace", index:i, id }, s ? "Draft replacement recorded. Attendance untouched." : "Seat filled."); }) : null;
        return h("div", { class:"tva-seat" },
          h("div", { class:"tva-row" }, s && icon(s.person), h("strong", null, s ? playerName(s.person) : title)),
          h("div", { class:"tva-row" }, roleChoice, replacement,
            (s || canMove) && button(moving === i ? "Cancel" : canMove ? (s ? "Swap" : "Move here") : "Move",
              () => move(i), { "aria-label":(canMove ? moving === i ? "Cancel move" : "Choose destination" : "Move") +
                " · " + indexInParty(i) + " · " + title })));
      }
      const score = summarize(draft.slots, size, goals);
      const report = score.report;
      const output = h("div");
      const copy = button("Copy lineup", async () => {
        const text = lineup400(size, start, duration, draft, people);
        try {
          await navigator.clipboard.writeText(text);
          if (live()) output.replaceChildren(txt("p", "Draft copied with character names and roles."));
        } catch {
          if (!live()) return;
          const field = h("textarea", { readonly:true, rows:8, value:text, "aria-label":"Draft text" });
          output.replaceChildren(hint("Copy the selected draft text."), field);
          field.select();
        }
      }, { disabled:!score.filled });
      board.replaceChildren(txt("h3", "Arrange five-player groups"));
      if (!score.filled) {
        board.append(hint("Choose players above. Balance selected uses only those players and their offered roles."));
      } else {
        const gaps = report.tasks.filter(t => t.sources.length < t.minimum);
        board.append(h("div", { class:"tva-review" },
          h("div", { class:"tva-row" }, txt("strong", report.rating + "/100 fit · " + score.prior +
            " returning · " + report.spread + " classes"), copy), output,
          roleTiles(score),
          size !== 40 ? h("p", null, score.leads.length ?
            ["Willing to lead · ", ...score.leads.flatMap((s,i) => [i ? ", " : "", playerName(s.person)])] : "No lead volunteer selected.") : null,
          hint(report.needs.length ? "Still needed · " + report.needs.join(", ") : "All basic role targets met."),
          suggestions(draft.slots,score,pool,true),
          gaps.length ? h("details", { class:"tva-note", open:true }, txt("summary", "Check encounter coverage"),
            h("ul", null, gaps.map(t => txt("li", t.title + " · " + t.text))),
            hint("Check actual abilities with players. Class and specialization only suggest potential coverage.")) : null,
          h("div", { class:"tva-groups" }, report.parties.map((party, g) =>
            h("section", null, txt("h4", "Group " + (g + 1)), draft.slots.slice(g * 5, g * 5 + 5).map((s, i) => seat(s, g * 5 + i)),
              party.advice.map(note => txt("small", note, "muted")))))));
      }
      if (draft.replacements.length) board.append(txt("h4", "Draft replacements"),
        h("ul", null, draft.replacements.map(r => h("li", null, "Group " + r.group + " · ", playerName(r.from), " → ", playerName(r.to)))));
      board.append(hint("A replacement doesn’t imply a no-show. Record attendance on the actual raid after checking who joined."),
        h("a", { href:"#/community/raid-attendance", text:"Attendance & no-shows" }));
    }
    show(draft, "");
  }
  if (latest) openLineup(latest);
  else redraw();
}
