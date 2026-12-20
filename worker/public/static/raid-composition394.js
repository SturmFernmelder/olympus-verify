// This view owns only copies of the visible fields on confirmed seats. No
// signup refs, seat editor, persistence or network access belong in a draft.
import { raidArt357 } from "./raid-art357.js";
import { raidClasses357 as classes, raidSpecIcons357 as icons, raidSkin357 } from "./raid-ui357.js";

const roles = { tank: "Tank", healer: "Healer", damage: "Damage" };
const keys = Object.keys(roles);
const label = key => key.replace(/(^|-)([a-z])/g, (_, dash, c) => (dash ? " " : "") + c.toUpperCase());
const party = i => Math.floor(i / 5) + 1;
const sumTargets = t => t.tank + t.healer + t.damage;
const classPath = cls => "/static/wow/class-" + cls + ".png";
const rolePath = key => "/static/wow/role-" + (key === "damage" ? "dps" : key) + ".png";
// Prompts to ask the player, never claims that a particular spell is trained.
const checks = [
  ["Interrupts", ["rogue", "warrior", "mage", "shaman"]],
  ["Magic dispels", ["priest", "paladin"]],
  ["Curse removal", ["mage", "druid"]],
  ["Crowd control", ["mage", "hunter", "rogue", "warlock"]]
];

function targetsFor(size, event) {
  const t = event?.roleTargets;
  if (t && keys.every(k => Number.isInteger(t[k]) && t[k] >= 0) && sumTargets(t) > 0 && sumTargets(t) <= size)
    return { targets: { tank: t.tank, healer: t.healer, damage: t.damage }, source: "Raid targets" };
  const tank = Math.min(size, size === 10 ? 2 : Math.ceil(size / 10));
  const healer = Math.min(size - tank, Math.ceil(size / 5));
  return { targets: { tank, healer, damage: size - tank - healer }, source: "Suggested targets" };
}

export function createDraft394(event, groupSeats = []) {
  const size = Number.isInteger(event?.capacity) && event.capacity > 0 && event.capacity <= 100 ? event.capacity : 40;
  const slots = Array(Math.max(40, size, groupSeats.length)).fill(null);
  const loose = [];
  for (const s of groupSeats) {
    if (s.status !== "yes" || s.decision !== "accepted" || s.changedSinceRsvp || s.offer) continue;
    const cls = classes.includes(s.signupClass) ? s.signupClass : "";
    const spec = cls && Object.hasOwn(icons, cls + "-" + s.signupSpec) ? s.signupSpec : "";
    const player = { name: s.character || s.displayName || "Unnamed raider", cls, spec,
      role: Object.hasOwn(roles, s.raidRole) ? s.raidRole : "", originalGroup: s.groupNumber ?? null };
    const index = slots.findIndex((slot, i) => !slot && i < size && party(i) === s.groupNumber);
    if (index < 0) loose.push(player);
    else slots[index] = player;
  }
  // Place ungrouped players only after reserving every assigned position.
  for (const player of loose) slots[slots.indexOf(null)] = player;
  return { size, slots, ...targetsFor(size, event) };
}

export function rateDraft394({ size, slots, targets }) {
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
  const utility = checks.map(([title, examples]) => ({ title, examples,
    candidates: examples.filter(cls => active.some(p => p.cls === cls)),
    matches: active.filter(p => examples.includes(p.cls)).length }));
  return { count, rating, needs, unknown, utility, total: active.length, undecided: active.filter(p => !p.role).length };
}

export function mountRaidComposition394(host, { h, event, groupSeats }) {
  const initial = createDraft394(event, groupSeats);
  let draft = initial;
  const history = [];
  const art = raidArt357(event?.title);
  const root = h("section", { class:"comp394", "aria-label":"Raid composition draft" });
  const status = h("p", { class:"cp-status", role:"status" });
  const toolbar = h("div", { class:"cp-row" });
  const dashboard = h("div", { class:"cp-dashboard" });
  const help = h("details", { class:"cp-help" }, h("summary", { text:"How the rating works" }),
    h("p", { text:"Filled seats earn 40 points in proportion to raid size. The other 60 are split equally among requested roles. Each earns its share in proportion to its target, up to 100%. With no targets, only filled seats count." }),
    h("p", { text:"This measures the draft against your plan. Class, specialization, gear and player skill have no effect on the score. Utility suggestions are examples to check with raiders." }));
  const board = h("div", { class:"cp-grid" });
  const overflow = h("div");
  const image = (src, size = 23) => h("img", { src, alt:"", width:size, height:size, class:"rp-emblem" });
  const button = (text, onclick, props = {}) => h("button", { type:"button", text, onclick, ...props });
  const option = (v, selected, text = String(v)) => h("option", { text, value:String(v), selected:v === selected });
  const name = p => p.name || (p.cls ? label(p.cls) : roles[p.role]) || "Raider";
  const sizes = [...new Set([10, 20, 40, initial.size])].sort((a,b) => a - b);

  function change(next, message, focus) {
    if (history.length >= 20) history.shift();
    history.push(draft);
    draft = next;
    draw(message, focus);
  }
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
    const { count, rating, needs, unknown, utility, total, undecided } = rateDraft394(draft);
    const sizePicker = h("select", { "aria-label":"Draft size", onchange:() => {
      const n = Number(sizePicker.value);
      change({ ...draft, size:n, ...(n === initial.size ? targetsFor(n, event) : targetsFor(n)) },
        "Size and target counts updated.", "Draft size");
    } }, sizes.map(n => option(n, size, n + " players")));
    toolbar.replaceChildren(sizePicker, button("Undo", () => {
      draft = history.pop();
      draw("Last change undone.", "Draft size");
    }, { disabled:!history.length }), button("Reset draft", () => change(initial, "Original draft restored.", "Draft size"),
      { disabled:draft === initial }));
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
      h("div", { class:"cp-rating" }, "Rating", h("b", { text:rating + " / 100" })));
    heading.prepend(raidSkin357(h, heading, art));
    const flex = size - sumTargets(targets);
    const need = needs.length ? (total === size ? "Rebalance for " : "Still needed · ") + needs.join(", ") :
      total < size ? "Fill " + (size - total) + " flexible " + (size - total === 1 ? "seat." : "seats.") : "All seats filled and role targets met.";
    dashboard.replaceChildren(heading, h("div", { class:"rp-slots" }, bars),
      h("p", { class:"cp-hint", text:flex + " flexible seats. Lower one target to raise another." }),
      h("p", { class:"cp-needs", text:need + (undecided ? " · " + undecided + " with no role" : "") }),
      h("div", { class:"cp-utility" }, utility.map(({ title, matches, candidates, examples }) =>
        h("div", { "data-match":String(!!matches) }, h("b", { text:title }),
          h("span", { text:matches ? "Check with " + candidates.map(label).join(" / ") + " (" + matches + ")" :
            (unknown ? "Ask about " : "Consider ") + examples.map(label).join(" / ") })))),
      h("p", { class:"cp-hint", text:(unknown ? unknown + " with class unknown. " : "") +
        "Confirm utility with the players. Class alone cannot guarantee coverage." }));
    board.replaceChildren(...Array.from({ length:Math.ceil(size / 5) }, (_, g) => {
      const start = g * 5, members = slots.slice(start, Math.min(start + 5, size));
      return h("section", { class:"cp-party" },
        h("h4", null, "Group " + (g + 1), h("small", { text:members.filter(Boolean).length + " / " + members.length })),
        members.map((p, n) => seat(p, start + n)));
    }));
    const outside = slots.flatMap((p, i) => p && i >= size ? [seat(p, i)] : []);
    overflow.replaceChildren();
    if (outside.length) overflow.append(h("p", { text:"Outside this size · " + outside.length + " excluded from the score. Move them in or increase the size." }),
      h("div", { class:"cp-grid" }, outside));
    status.textContent = message && message + " Rating " + rating + " of 100. " + need;
    if (focus !== undefined) root.querySelector(typeof focus === "number" ? '[data-slot="' + focus + '"]' : '[aria-label="' + focus + '"]')?.focus();
  }
  root.append(h("p", { class:"cp-note", text:(event ? "Based on confirmed seats. Ungrouped raiders fill open slots here. " : "") +
    "Draft only. Changes disappear on refresh and never affect live seats or signups." }),
    toolbar, dashboard, help, h("p", { text:"Select a seat to add, edit, move or swap a raider." }), status, board, overflow);
  host.replaceChildren(root);
  draw();
}
