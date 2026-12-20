// Live roster identity stays in the mounted view. Saved and shared formations
// use an allowlisted alphabet, never names, signup refs or calendar metadata.
import { raidArt357 } from "./raid-art357.js";
import { raidClasses357 as classes, raidSpecIcons357 as icons, raidSkin357 } from "./raid-ui357.js";

const roles = { tank: "Tank", healer: "Healer", damage: "Damage" };
const keys = Object.keys(roles);
const label = key => key.replace(/(^|-)([a-z])/g, (_, dash, c) => (dash ? " " : "") + c.toUpperCase());
const party = i => Math.floor(i / 5) + 1;
const sumTargets = t => t.tank + t.healer + t.damage;
const classPath = cls => "/static/wow/class-" + cls + ".png";
const rolePath = key => "/static/wow/role-" + (key === "damage" ? "dps" : key) + ".png";
// Cross-check against static/university/tooltips/class-*.json. These are
// possible sources, never claims that a player trained or selected a spell.
const checks = [
  ["Interrupts", {rogue:"Kick",warrior:"Pummel",mage:"Counterspell",shaman:"Earth Shock"}],
  ["Magic dispels", {priest:"Dispel Magic",paladin:"Cleanse"}],
  ["Curse removal", {mage:"Remove Lesser Curse",druid:"Remove Curse"}],
  ["Crowd control", {mage:"Polymorph",hunter:"Freezing Trap",rogue:"Sap",warlock:"Banish"}],
  ["Disease removal", {paladin:"Cleanse",priest:"Cure Disease",shaman:"Cure Disease"}],
  ["Slows", {hunter:"Concussive Shot",mage:"Frostbolt",warrior:"Hamstring"}],
  ["Combat resurrection", {druid:"Rebirth"}],
  ["Stamina", {priest:"Power Word: Fortitude"}, "Buffs"],
  ["Intellect", {mage:"Arcane Intellect"}, "Buffs"],
  ["Wild mark", {druid:"Mark of the Wild"}, "Buffs"],
  ["Blessings", {paladin:"Blessing of Kings"}, "Buffs"],
  ["Melee support", {warrior:"Battle Shout",shaman:"Windfury Totem"}, "Buffs"],
  ["Critical strikes", {druid:"Leader of the Pack"}, "Buffs", "feral-combat"],
  ["Ranged attack power", {hunter:"Trueshot Aura"}, "Buffs", "marksmanship"],
  ["Armor reduction", {warrior:"Sunder Armor",rogue:"Expose Armor",druid:"Faerie Fire"}, "Debuffs"],
  ["Elemental curse", {warlock:"Curse of the Elements"}, "Debuffs"]
];

// The three Forever walkthroughs in static/university/volumes/raid-*.json.
// These are review prompts. They do not prescribe a roster or an encounter DPS.
const encounters = {
  raid:["General", [["Interrupts","Set a primary interrupt and a backup."],
    ["Magic dispels","Assign a dispeller for each side of the pull."],
    ["Crowd control","Agree which adds can be controlled before marking targets."]]],
  HYJAL:["Hyjal Summit", [["Magic dispels","Bandalar · Clear Entangling Roots so marked players can separate."],
    ["Interrupts","Kathris · Rotate interrupts on Shriek and name a backup."],
    ["Disease removal","Ancient of Decay · Remove Mycosis once the player reaches spent ground."],
    ["Healing teams","Old Gloomlurker · Keep a healer on the tank and send another with the add team."]]],
  BD:["The Barrow Deeps", [["Tank rotation","Chillhowl · Coordinate the Bitter Cold swap with both tanks."],
    ["Ranged damage","Elder Tangleclaw · Cover totems and water prisons from both sides."],
    ["Slows","Khalith · Assign a slow and a backup while the tank holds Arrax."]]],
  ONY:["Onyxia’s Lair", [["Tank rotation","Ground · Designate a backup tank and separate the whelp teams."],
    ["Ranged damage","Flight · Keep ranged damage on Onyxia while the ground team controls adds."],
    ["Healing teams","Landing · Assign tank healing and check fear protection before Bellowing Roar."]]]
};
// A private poll draft has an explicit duty, including flex swaps. Keep the
// original build inference for shared plans, which only encode "damage".
const ranged = p => p.role === "damage" && (p.distance ? p.distance === "ranged" : ["hunter","mage","priest","warlock"].includes(p.cls) ||
  p.cls === "druid" && p.spec === "balance" || p.cls === "shaman" && p.spec === "elemental");
const melee = p => p.role === "damage" && (p.distance ? p.distance === "melee" : ["warrior","rogue","paladin"].includes(p.cls) ||
  p.cls === "druid" && p.spec === "feral-combat" || p.cls === "shaman" && p.spec === "enhancement");

// OC1 freezes a tiny codebook independent of UI sort order. Three letters per
// position encode class, specialization and role. A dash triplet is a vacancy.
const book = {
  warrior:"arms fury protection", paladin:"holy protection retribution", hunter:"beast-mastery marksmanship survival",
  rogue:"assassination combat subtlety", priest:"discipline holy shadow", shaman:"elemental enhancement restoration",
  mage:"arcane fire frost", warlock:"affliction demonology destruction", druid:"balance feral-combat restoration"
};
const specList = cls => cls && Object.hasOwn(book,cls) ? book[cls].split(" ") : [];
const codeURL = "https://olympus.roachcouncil.com/#/community/raid-composition/";
const storageKey = "olympus.raid.formations.v1";
const encode = (list,v) => String.fromCharCode(66 + list.indexOf(v));
const decode = (list,c) => list[c.charCodeAt(0) - 66] || "";
const seatCode = p => !p ? "---" : encode(Object.keys(book),p.cls) + encode(specList(p.cls),p.spec) + encode(keys,p.role);
export function formationCode397({slots,size}) {
  return "OC1_" + slots.slice(0,size).map(seatCode).join("");
}
export function parseFormation397(input) {
  if (typeof input !== "string") return null;
  const code = input.startsWith(codeURL) ? input.slice(codeURL.length) : input;
  if (!/^OC1_(?:---|[A-J][A-D][A-D]){1,100}$/.test(code)) return null;
  const size = (code.length-4)/3;
  const draft = createDraft394({capacity:size});
  for (let i=0; i<size; i++) {
    const token = code.slice(4+i*3,7+i*3);
    if (token === "---") continue;
    const cls = decode(Object.keys(book),token[0]);
    const slot = {cls,spec:decode(specList(cls),token[1]),role:decode(keys,token[2])};
    if (seatCode(slot) !== token) return null;
    draft.slots[i] = slot;
  }
  return draft;
}

// No matching by display name, order or partial class. A template with
// identical builds split across parties must be resolved by the organizer.
export function proposeGroups397(draft, seats, links, size) {
  if (draft.size !== size) return {error:"Match the draft size to the raid before reviewing groups."};
  const assigned = new Map(), available = new Map();
  for (const [i,p] of draft.slots.slice(0,size).entries()) {
    if (!p) continue;
    const source = links.get(p);
    if (source) assigned.set(source,party(i));
    else if (p.imported && p.cls && p.role && p.spec) {
      const key = seatCode(p);
      if (!available.has(key)) available.set(key,[]);
      available.get(key).push(party(i));
    }
  }
  const missing = seats.filter(s => !assigned.has(s));
  for (const s of missing) {
    const key = seatCode({cls:s.signupClass,spec:s.signupSpec,role:s.raidRole});
    const options = available.get(key);
    if (!options || new Set(options).size !== 1 || options.length < 1)
      return {error:"Every confirmed raider needs a clear match. Reset the draft to restore names, then move players by hand."};
    assigned.set(s,options.pop());
  }
  return {groups:seats.map(s=>assigned.get(s)), matched:missing.length};
}

function targetsFor(size, event) {
  const t = event?.roleTargets;
  if (t && keys.every(k => Number.isInteger(t[k]) && t[k] >= 0) && sumTargets(t) > 0 && sumTargets(t) <= size)
    return { targets: { tank: t.tank, healer: t.healer, damage: t.damage }, source: "Raid targets" };
  const tank = Math.min(size, size === 10 ? 2 : Math.ceil(size / 10));
  const healer = Math.min(size - tank, Math.ceil(size / 5));
  return { targets: { tank, healer, damage: size - tank - healer }, source: "Suggested targets" };
}

export function createDraft394(event, groupSeats = [], links) {
  const size = Number.isInteger(event?.capacity) && event.capacity > 0 && event.capacity <= 100 ? event.capacity : 40;
  const slots = Array(Math.max(40, size, groupSeats.length)).fill(null);
  const loose = [];
  for (const s of groupSeats) {
    if (s.status !== "yes" || s.decision !== "accepted" || s.changedSinceRsvp || s.offer) continue;
    const cls = classes.includes(s.signupClass) ? s.signupClass : "";
    const spec = cls && Object.hasOwn(icons, cls + "-" + s.signupSpec) ? s.signupSpec : "";
    const player = { name: s.character || s.displayName || "Unnamed raider", cls, spec,
      role: Object.hasOwn(roles, s.raidRole) ? s.raidRole : "", originalGroup: s.groupNumber ?? null };
    links?.set(player,s);
    const index = slots.findIndex((slot, i) => !slot && i < size && party(i) === s.groupNumber);
    if (index < 0) loose.push(player);
    else slots[index] = player;
  }
  // Place ungrouped players only after reserving every assigned position.
  for (const player of loose) slots[slots.indexOf(null)] = player;
  return { size, slots, ...targetsFor(size, event) };
}

export function rateDraft394({ size, slots, targets, encounter = "raid" }) {
  const active = slots.slice(0, size).filter(Boolean);
  const count = Object.fromEntries(keys.map(k => [k, active.filter(p => p.role === k).length]));
  const requested = keys.filter(k => targets[k]);
  const fit = requested.reduce((sum, k) => sum + Math.min(1, count[k] / targets[k]), 0) / (requested.length || 1);
  const fill = active.length / size;
  // Each requested role has equal weight. Extra damage cannot cover missing tanks.
  const raw = requested.length ? 40 * fill + 60 * fit : 100 * fill;
  const rating = raw < 100 ? Math.min(99, Math.round(raw)) : 100;
  const needs = requested.filter(k => targets[k] > count[k]).map(k =>
    (targets[k] - count[k]) + " " + roles[k].toLowerCase() + (k !== "damage" && targets[k] - count[k] > 1 ? "s" : ""));
  const unknown = active.filter(p => !p.cls).length;
  const utility = checks.map(([title, spells, category="Utility",spec]) => {
    const sources = active.filter(p => Object.hasOwn(spells,p.cls) && (!spec || p.spec === spec));
    return {title, spells, category, spec, sources, candidates:[...new Set(sources.map(p=>p.cls))],
      examples:Object.keys(spells), matches:sources.length};
  });
  const potential = {
    "Tank rotation":active.filter(p=>p.role === "tank"),
    "Healing teams":active.filter(p=>p.role === "healer"),
    "Ranged damage":active.filter(ranged)
  };
  const tasks = encounters[encounter][1].map(([title,text])=>{
    const sources = potential[title] ?? utility.find(x=>x.title===title).sources;
    const minimum = ["Tank rotation","Healing teams","Interrupts","Slows"].includes(title) ? 2 : 1;
    return {title,text,sources,minimum};
  });
  const parties = Array.from({length:Math.ceil(size/5)},(_,i)=>{
    const players = slots.slice(i*5,Math.min(size,i*5+5)).filter(Boolean);
    const close = players.filter(melee).length, far = players.filter(ranged).length;
    const healers = players.filter(p=>p.role==="healer").length;
    const shaman = players.some(p=>p.cls==="shaman");
    const advice = [];
    if (players.length && !healers && count.healer) advice.push("Assign cross-group healing.");
    if (close && shaman) advice.push("Confirm Windfury Totem with this group.");
    if (close>=2 && !shaman && active.some(p=>p.cls==="shaman"))
      advice.push("Consider moving a Shaman here for Windfury.");
    if (far && encounter==="ONY") advice.push("Assign a flight target caller.");
    if (players.length && !players.some(p=>Object.hasOwn(utility[0].spells,p.cls)) && utility[0].matches)
      advice.push("Name an interrupt backup from another group.");
    return {close,far,healers,advice};
  });
  const spread = new Set(active.map(p=>p.cls).filter(Boolean)).size;
  return { count, rating, needs, unknown, utility, total: active.length, undecided: active.filter(p => !p.role).length,
    tasks, parties, spread, builds:active.filter(p=>p.spec).length,
    possible:utility.filter(x=>x.matches).length, planned:tasks.filter(x=>x.sources.length>=x.minimum).length };
}

export function mountRaidComposition394(host, { h, event, groupSeats = [], groupEditor, sharedCode, live = () => true }) {
  const links = new WeakMap();
  const art = raidArt357(event?.title);
  const initial = createDraft394(event, groupSeats, links);
  initial.encounter = Object.hasOwn(encounters,art.key) ? art.key : "raid";
  let draft = initial;
  const history = [];
  const root = h("section", { class:"comp394", "aria-label":"Raid composition draft" });
  const status = h("p", { class:"cp-status", role:"status" });
  const toolbar = h("div", { class:"cp-row" });
  const dashboard = h("div", { class:"cp-dashboard" });
  const help = h("details", { class:"cp-help" }, h("summary", { text:"How the rating works" }),
    h("p", { text:"Filled seats earn 40 points in proportion to raid size. The other 60 are split equally among requested roles. Each earns its share in proportion to its target, up to 100%. With no targets, only filled seats count." }),
    h("p", { text:"Plan fit measures seats and roles. Toolkit coverage counts categories with a possible provider. Encounter coverage checks the jobs below for candidates, including backup where indicated. These separate checks cannot predict damage or a clear." }),
    h("p", { text:"Olympus uses Forever’s class tooltips and raid walkthroughs. A talent tree suggests options but cannot prove ranks, gear, pets or cooldown availability. Confirm assignments before pulling. Mixed damage builds without a known range are left out of melee and ranged counts." }));
  const board = h("div", { class:"cp-grid" });
  const overflow = h("div");
  const image = (src, size = 23) => h("img", { src, alt:"", width:size, height:size, class:"rp-emblem" });
  const button = (text, onclick, props = {}) => h("button", { type:"button", text, onclick, ...props });
  const option = (v, selected, text = String(v)) => h("option", { text, value:String(v), selected:v === selected });
  const name = p => p.name || (p.cls ? label(p.cls) : roles[p.role]) || "Raider";
  const library = h("details", {class:"cp-help cp-library"});
  const review = h("div", {class:"cp-review"});
  let detailOpen = false;
  const sizes = new Set([10,20,40,initial.size]);

  function change(next, message, focus) {
    if (history.length >= 20) history.shift();
    history.push(draft);
    draft = next;
    draw(message, focus);
  }
  function loadBuild(input, counts) {
    const plan = parseFormation397(input);
    if (!plan) {
      status.textContent = "That formation isn’t valid. Paste the complete Olympus link or OC1 code.";
      return;
    }
    sizes.add(plan.size);
    plan.encounter = draft.encounter;
    Object.assign(plan,targetsFor(plan.size,plan.size===initial.size ? event : null));
    if (counts) {
      plan.targets = Object.fromEntries(keys.map((key,i)=>[key,counts[i]]));
      plan.source = "Saved targets";
    }
    for (const p of plan.slots) if (p) p.imported = true;
    change(plan,"Anonymous formation loaded. Undo restores the previous draft.","Draft size");
  }
  function drawLibrary() {
    const code = formationCode397(draft);
    const message = h("p",{role:"status",class:"cp-status"});
    const input = h("input",{type:"text",maxlength:400,autocomplete:"off",spellcheck:"false",
      "aria-label":"Olympus link or formation code",placeholder:"Paste an Olympus link or OC1 code"});
    const saved = h("div",{class:"cp-saved"});
    function read() {
      const data = JSON.parse(localStorage.getItem(storageKey)||"[]");
      if (!Array.isArray(data)) return [];
      return data.slice(0,6).flatMap(item=>{
        const plan = parseFormation397(item?.code);
        const t = item?.targets;
        if (!plan || !Array.isArray(t) || t.length!==3 || t.some(x=>!Number.isInteger(x)||x<0) ||
          t[0]+t[1]+t[2]>plan.size) return [];
        return [{code:formationCode397(plan), targets:t}];
      });
    }
    function list() {
      try {
        saved.replaceChildren(...read().map((item,i)=>{
          const plan = parseFormation397(item.code), info = rateDraft394(plan);
          return h("div",{class:"cp-row"},h("span",{text:"Plan "+(i+1)+" · "+info.total+"/"+plan.size+
            " · "+info.count.tank+" tank · "+info.count.healer+" healer · "+info.count.damage+" damage"}),
            button("Load",()=>loadBuild(item.code,item.targets),{"aria-label":"Load plan "+(i+1)}),
            button("Forget",()=>{
              try {
                const items = read();
                if (JSON.stringify(items[i])!==JSON.stringify(item)) {
                  list(); message.textContent = "Saved plans changed. Check the current list."; return;
                }
                items.splice(i,1);
                localStorage.setItem(storageKey,JSON.stringify(items));
                list(); message.textContent = "Removed from this browser.";
              } catch { message.textContent = "This browser couldn’t remove the plan."; }
            },{"aria-label":"Forget plan "+(i+1)}));
        }));
      } catch { message.textContent = "Local storage is unavailable. You can still copy a link."; }
    }
    function save() {
      try {
        const items = read().filter(item=>item.code!==code);
        if (items.length>=6) {
          message.textContent = "All six slots are full. Forget an old plan before saving another."; return;
        }
        items.unshift({code,targets:keys.map(k=>draft.targets[k])});
        localStorage.setItem(storageKey,JSON.stringify(items));
        list(); message.textContent = "Formation and role targets saved in this browser.";
      } catch { message.textContent = "Couldn’t save on this device. Copy a link to keep your formation."; }
    }
    async function copy(value) {
      try {
        await navigator.clipboard.writeText(value);
        message.textContent = "Copied. The formation contains only class, specialization and role by slot.";
      } catch {
        input.value = value; input.focus(); input.select();
        message.textContent = "Copy the selected text manually.";
      }
    }
    library.replaceChildren(h("summary",{text:"Save, import & share"}),
      h("p",{text:"Keep up to six formations on this device. Anyone using this browser can load them. Local saves include your role targets."}),
      h("p",{text:"Links and codes share class, specialization and role in each active slot. Names, accounts, raid details and overflow stay out. A link opens an editable copy."}),
      h("div",{class:"cp-row"},button("Save on device",save),button("Copy link",()=>copy(codeURL+code)),
        button("Copy code",()=>copy(code))),
      h("div",{class:"cp-row"},input,button("Import formation",()=>{
        if (!parseFormation397(input.value.trim())) {
          message.textContent = "Paste a complete Olympus link or OC1 code."; input.focus(); return;
        }
        loadBuild(input.value.trim());
      })),message,saved);
    list();
  }
  function reviewMoves() {
    if (!groupEditor || !live()) return;
    const proposal = proposeGroups397(draft,groupSeats,links,initial.size);
    const ready = proposal.error ? proposal : groupEditor(proposal.groups);
    if (ready.error) {
      review.replaceChildren(h("p",{role:"status",text:ready.error})); return;
    }
    const model = draft;
    const cancel = button("Cancel",()=>{review.replaceChildren(); reviewButton.focus();});
    const confirm = button("Confirm group moves",()=>{
      if (model!==draft || !live() || !confirm.isConnected || confirm.disabled) return;
      confirm.disabled=true;
      if (!ready.confirm()) {
        review.replaceChildren(h("p",{role:"status",text:"The board changed. Review the roster again."})); return;
      }
      reviewButton.disabled=true;
      review.replaceChildren(h("p",{role:"status",text:"Saving group assignments…"}));
    },{class:"btn small"});
    review.replaceChildren(h("h4",{text:"Review "+ready.moves.length+" group "+(ready.moves.length===1?"move":"moves")}),
      h("p",{text:"Only these confirmed raiders will move. Their roles, seats and replies stay unchanged. Save your anonymous formation first if you want to keep it."}),
      proposal.matched ? h("p",{text:"Matched "+proposal.matched+" confirmed raiders by class, specialization and role. Check each name carefully."}) : "",
      h("ul",null,ready.moves.map(m=>h("li",null,h("b",{text:m.name})," · "+(m.from?"G"+m.from:"Ungrouped")+" → G"+m.to))),
      h("div",{class:"cp-row"},confirm,cancel));
    cancel.focus();
  }
  const reviewButton = button("Review group moves",reviewMoves);
  function edit(i) {
    const current = draft.slots[i];
    const player = { ...current };
    const title = i >= draft.size ? "Outside the draft" : "Group " + party(i) + " · Seat " + (i % 5 + 1);
    const dialog = h("dialog", { class:"cp-edit", "aria-label":title });
    const field = h("input", { type:"text", value:player.name || "", maxlength:"80", autocomplete:"off", placeholder:"Optional name" });
    const roleTiles = h("div", { class:"cp-choices", role:"group", "aria-label":"Draft role" });
    const classTiles = h("div", { class:"cp-choices", role:"group", "aria-label":"Draft class" });
    const specTiles = h("div", { class:"cp-choices", role:"group", "aria-label":"Draft specialization" });
    const commit = button(current ? "Update draft" : "Add to draft", () => {
      const slots = draft.slots.slice();
      player.name = field.value.trim();
      if (current && links.has(current) && player.name === current.name) links.set(player,links.get(current));
      if (player.imported && (player.name || seatCode(player)!==seatCode(current))) delete player.imported;
      slots[i] = player;
      dialog.close();
      change({ ...draft, slots }, name(player) + (current ? " updated." : " added to " + title + "."), i);
    }, { class:"btn small" });
    function choices(box, key, options, path) {
      box.replaceChildren(...options.map(k => {
        const selected = player[key] === k;
        return h("button", { type:"button", "data-choice":k, "aria-pressed":String(selected),
          "data-raider-class":key === "cls" ? k : null, onclick:() => {
            player[key] = selected ? "" : k;
            if (key === "cls") player.spec = "";
            paint();
            box.children[options.indexOf(k)].focus({ preventScroll:true });
          } }, image(path(k)), label(k));
      }));
    }
    function paint() {
      choices(roleTiles, "role", keys, rolePath);
      choices(classTiles, "cls", classes, classPath);
      const prefix = player.cls + "-";
      const specs = Object.keys(icons).filter(k => k.startsWith(prefix)).map(k => k.slice(prefix.length));
      choices(specTiles, "spec", specs, k => icons[prefix + k]);
      commit.disabled = !current && !player.role && !player.cls;
    }
    const tools = h("div", { class:"cp-row" }, commit, button("Cancel", () => dialog.close()));
    if (current) {
      const destination = h("select", { "aria-label":"Move or swap with" },
        draft.slots.slice(0, draft.size).map((p, n) => i === n ? null :
          option(n, -1, "G" + party(n) + " · " + (n % 5 + 1) + " · " + (p ? name(p) : "Empty"))));
      tools.append(button("Remove", () => {
        const slots = draft.slots.slice();
        slots[i] = null;
        dialog.close();
        change({ ...draft, slots }, name(current) + " removed from this draft.", Math.min(i, draft.size - 1));
      }));
      if (destination.options.length) tools.append(h("div", { class:"cp-move" }, destination,
        button("Move / swap", () => {
          const slots = draft.slots.slice(), n = Number(destination.value);
          [slots[i], slots[n]] = [slots[n], slots[i]];
          dialog.close();
          change({ ...draft, slots }, name(current) + " moved to group " + party(n) + ".", n);
        })));
    }
    dialog.append(h("h3", { text:title }), h("label", null, "Draft name", field),
      h("p", { text:"Select a role or class. Choose it again to clear it." }), roleTiles, classTiles, specTiles, tools);
    dialog.addEventListener("close", () => dialog.remove(), { once:true });
    paint();
    root.append(dialog);
    dialog.showModal();
  }

  function seat(p, i) {
    const title = i < draft.size ? "Group " + party(i) + " seat " + (i % 5 + 1) : "Outside draft";
    if (!p) return button("+  Add raider", () => edit(i), { class:"cp-seat cp-empty", "aria-label":title + " · Add raider", "data-slot":i });
    const detail = [p.spec && label(p.spec), p.cls ? label(p.cls) : "Class unknown", roles[p.role] || "Role open"].filter(Boolean).join(" · ");
    const original = p.originalGroup === null ? "Ungrouped" : p.originalGroup ? "G" + p.originalGroup : "Draft";
    return h("button", { type:"button", class:"cp-seat", "data-slot":i, "data-raider-class":p.cls || null,
      "aria-label":title + " · " + name(p) + " · " + detail + " · Edit", onclick:() => edit(i) },
      image(p.cls ? classPath(p.cls) : "/static/wow/pos-member.png", 28),
      h("span", null, h("b", { text:name(p) }), h("small", { text:detail })),
      h("span", { class:"cp-tag" }, p.role && image(rolePath(p.role), 18),
        original !== "G" + party(i) && h("small", { text:original })));
  }

  function draw(message = "", focus) {
    const { size, slots, targets } = draft;
    const { count, rating, needs, unknown, utility, total, undecided, spread, builds, tasks, planned, possible, parties } = rateDraft394(draft);
    review.replaceChildren();
    drawLibrary();
    const sizePicker = h("select", { "aria-label":"Draft size", onchange:() => {
      const n = Number(sizePicker.value);
      const slots = draft.slots.slice();
      while (slots.length<n) slots.push(null);
      change({ ...draft, slots, size:n, ...(n === initial.size ? targetsFor(n, event) : targetsFor(n)) },
        "Size and target counts updated.", "Draft size");
    } }, [...sizes].sort((a,b)=>a-b).map(n => option(n, size, n + " players")));
    const encounter = h("select",{"aria-label":"Encounter checklist",onchange:()=>
      change({...draft,encounter:encounter.value},"Encounter checklist changed.","Encounter checklist")},
      Object.entries(encounters).map(([key,[title]])=>option(key,draft.encounter,title)));
    toolbar.replaceChildren(sizePicker, encounter, button("Undo", () => {
      draft = history.pop();
      draw("Last change undone.", "Draft size");
    }, { disabled:!history.length }), button("Reset draft", () => change(initial, "Original draft restored.", "Draft size"),
      { disabled:draft === initial }));
    if (groupEditor) toolbar.append(reviewButton);
    const bars = keys.map(k => {
      const title = roles[k] + " target", room = size - sumTargets(targets) + targets[k];
      const picker = h("select", { "aria-label":title, onchange:() => change({ ...draft,
        source:"Custom targets", targets:{ ...targets, [k]:Number(picker.value) } }, "Targets changed.", title) },
        Array.from({ length:room + 1 }, (_, n) => option(n, targets[k])));
      return h("div", { class:"rp-slot rp-slot-" + k }, image(rolePath(k), 21),
        h("span", { text:roles[k] }), h("label", null, count[k] + " / ", picker),
        h("progress", { "aria-label":roles[k] + " in draft", value:String(Math.min(count[k], targets[k])), max:String(targets[k] || 1) }));
    });
    const heading = h("div", { class:"cp-heading" },
      h("div", null, h("h3", { text:event?.title || "Build a raid" }),
        h("span", { text:total + " / " + size + " seats · " + draft.source })),
      h("div", { class:"cp-rating" }, "Plan fit", h("b", { text:rating + " / 100" })));
    heading.prepend(raidSkin357(h, heading, event ? art : raidArt357(encounters[draft.encounter][0])));
    const flex = size - sumTargets(targets);
    const need = needs.length ? (total === size ? "Rebalance for " : "Still needed · ") + needs.join(", ") :
      total < size ? "Fill " + (size - total) + " flexible " + (size - total === 1 ? "seat." : "seats.") : "All seats filled and role targets met.";
    const stat = (title,value)=>h("div",null,h("span",{text:title}),h("b",{text:value}));
    const toolkit = h("details",{class:"cp-help cp-tools",open:detailOpen},
      h("summary",{text:"Buffs, debuffs & utility · "+possible+" of "+utility.length+" with possible coverage"}),
      h("p",{text:"Some abilities are situational or share a debuff slot. Confirm builds and ask who can cover each job."}),
      ["Buffs","Debuffs","Utility"].map(kind=>h("section",null,h("h4",{text:kind}),
        h("div",{class:"cp-utility"},utility.filter(u=>u.category===kind).map(u=>{
          const options = u.matches ? u.candidates : u.examples;
          return h("div",{"data-match":String(!!u.matches)},h("b",{text:u.title+" · "+u.matches}),
            options.map(cls=>h("span",{class:"cp-spell"},image(classPath(cls),18),h("span",null,
              (u.spec?label(u.spec)+" ":"")+label(cls)+" · "+u.spells[cls]))));
        })))));
    toolkit.addEventListener("toggle",()=>{if(toolkit.isConnected) detailOpen=toolkit.open;});
    const taskCards = tasks.map(t=>{
      const missing = t.minimum-t.sources.length;
      const names = t.sources.slice(0,3).map(name).join(", ")+(t.sources.length>3 ? " +"+(t.sources.length-3) : "");
      const suggestions = utility.find(u=>u.title===t.title)?.examples.map(label).join(" / ");
      return h("div",{"data-match":String(missing<=0)},
        h("b",{text:t.title+" · "+(missing<=0?"Review":missing===1&&t.sources.length?"Find backup":"Check coverage")}),
        h("span",{text:t.text}),h("small",{text:names ? "Ask "+names : suggestions ? "Consider "+suggestions : "Review roles with the team."}));
    });
    dashboard.replaceChildren(heading, h("div", { class:"rp-slots" }, bars),
      h("p", { class:"cp-hint", text:flex + " flexible seats. Lower one target to raise another." }),
      h("p", { class:"cp-needs", text:need + (undecided ? " · " + undecided + " with no role" : "") }),
      h("div",{class:"cp-stats"},stat("Classes",spread+" / "+classes.length),stat("Specs known",builds+" / "+total),
        stat("Melee / ranged",parties.reduce((n,g)=>n+g.close,0)+" / "+parties.reduce((n,g)=>n+g.far,0)),
        stat("Jobs with candidates",planned+" / "+tasks.length)),
      h("div",{class:"cp-utility cp-tasks"},taskCards),
      h("p", { class:"cp-hint", text:(unknown ? unknown + " with class unknown. " : "") +
        "Confirm utility with the players. Class alone cannot guarantee coverage." }),toolkit);
    board.replaceChildren(...Array.from({ length:Math.ceil(size / 5) }, (_, g) => {
      const start = g * 5, members = slots.slice(start, Math.min(start + 5, size));
      return h("section", { class:"cp-party" },
        h("h4", null, "Group " + (g + 1), h("small", { text:members.filter(Boolean).length + " / " + members.length })),
        members.map((p, n) => seat(p, start + n)),
        members.some(Boolean) && h("div",{class:"cp-mix"},
          h("b",{text:parties[g].healers+" healer · "+parties[g].close+" melee · "+parties[g].far+" ranged"}),
          parties[g].advice.map(text=>h("span",{text}))));
    }));
    const outside = slots.flatMap((p, i) => p && i >= size ? [seat(p, i)] : []);
    overflow.replaceChildren();
    if (outside.length) overflow.append(h("p", { text:"Outside this size · " + outside.length + " excluded from the score. Move them in or increase the size." }),
      h("div", { class:"cp-grid" }, outside));
    status.textContent = message && message + " Rating " + rating + " of 100. " + need;
    if (focus !== undefined) root.querySelector(typeof focus === "number" ? '[data-slot="' + focus + '"]' : '[aria-label="' + focus + '"]')?.focus();
  }
  root.append(h("p", { class:"cp-note", text:(event ? "Based on confirmed seats. Ungrouped raiders fill open slots here. " : "") +
    (groupEditor ? "Review and confirm group moves to apply them. Signups and seat decisions stay unchanged." :
      "Draft only. Save a formation to reuse it after refreshing.") }),
    toolbar, review, library, status, dashboard, help, h("p", { text:"Select a seat to add, edit, move or swap a raider." }), board, overflow);
  host.replaceChildren(root);
  draw();
  if (sharedCode!==undefined) loadBuild(sharedCode);
}
