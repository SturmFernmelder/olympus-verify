// Run with node --test tests/titan_analysis400_test.mjs from worker/.
import test from "node:test";
import assert from "node:assert/strict";
import { analyze400, group400, edit400, lineup400, mountAnalysis400, targets402, guidance402 } from "../public/static/titan-analysis400.js";

const monday = "2026-12-21";
const full = "1".repeat(168);
const hours = (...ix) => Array.from({length:168}, (_, i) => Number(ix.includes(i))).join("");
const person = (id, role = "ranged", extra = {}) => ({
  id:String(id), name:"Player " + id, verified:true, guild:"Guild",
  role, cls:{ tank:"warrior", healer:"priest", melee:"rogue", ranged:"mage" }[role],
  spec:{tank:"protection",healer:"holy",melee:"combat",ranged:"frost"}[role],
  flex:[], history:[], sizes:[10,20,40], lead:[], zone:"America/Chicago", hours:full,
  notes:"Private note", standby:false, other:[], ...extra
});
const role = (slots, r) => slots.filter(s => s?.role === r).length;

test("explicit flex duty drives party and encounter range even when the saved spec differs", () => {
  const people = Array.from({length:8}, (_,i) => person(i,"healer"));
  people.push(person(9,"healer",{cls:"druid",spec:"restoration",flex:["ranged"]}));
  people.push(person(10,"melee",{cls:"shaman",spec:"elemental"}));
  const {fit} = analyze400(people, 40, monday, 3).top;
  assert.equal(fit.count.ranged,1);
  assert.equal(fit.report.parties.reduce((n,g)=>n+g.far,0),1);
  assert.equal(fit.report.parties.reduce((n,g)=>n+g.close,0),1);
  assert.equal(fit.report.tasks.find(t=>t.title==="Ranged damage").sources[0].cls,"druid");
});

test("10, 20 and 40 plans have separate interest, attendance and leadership", () => {
  const people = [
    person(1, "tank", { sizes:[10,20], lead:[10], history:[20] }),
    person(2, "healer", { sizes:[40], history:[10] }),
    person(3, "melee", { sizes:[], history:[10,20,40] })
  ];
  const original = structuredClone(people);
  for (const size of [10,20,40]) {
    const { top } = analyze400(people, size, monday, 4);
    assert.deepEqual(top.pool.map(p => p.id), [size === 40 ? "2" : "1"]);
    assert.equal(top.fit.prior, Number(size === 20));
    assert.equal(top.volunteers, Number(size === 10));
  }
  assert.deepEqual(original, people);
  assert.throws(() => analyze400([...people,people[0]], 20, monday, 1), /duplicate_person/);
  assert.throws(() => analyze400(people, 20, monday, 6), /invalid_duration/);
  assert.throws(() => analyze400(people, 15, monday, 1), /invalid_size/);
});

test("Chicago DST skips the nonexistent start, allows both folded hours and counts elapsed time", () => {
  const folded = analyze400([person(1, "tank", { hours:hours(145) })], 20, "2026-10-26", 1);
  assert.deepEqual(folded.days[6].map(w => w.start), [0,15,30,45,60].map(m => Date.parse("2026-11-01T06:00:00Z") / 1000 + m * 60));
  const gap = analyze400([person(1, "healer", { hours:hours(145,147) })], 20, "2026-03-02", 2);
  assert.equal(gap.days[6].length, 1);
  assert.equal(gap.top.start, Date.parse("2026-03-08T07:00:00Z") / 1000);
  assert.equal(analyze400([person(1,"melee",{hours:hours(146)})], 10, "2026-03-02", 1).top, undefined);
});

test("quarter-hour offsets, missing hours and cross-week 5 hour runs", () => {
  const nepal = person("n", "tank", { zone:"Asia/Kathmandu", hours:hours(12,13,14,15) });
  const central = person("c", "healer", { hours:hours(0,1,2,3,4) });
  const short = person("s", "ranged", { hours:hours(0,1,2,3) });
  const { top, skipped } = analyze400([nepal, central, short, person("x","tank",{zone:"Invalid/Name"})], 20, monday, 4);
  assert.equal(skipped, 1);
  assert.equal(top.start, Date.parse(monday + "T06:15:00Z") / 1000);
  assert.deepEqual(top.pool.map(p => p.id).sort(), ["c","n"]);
  const wrap = person("wrap", "ranged", { hours:hours(166,167,0,1,2) });
  const week = analyze400([wrap], 40, monday, 5);
  assert.equal(week.days.flat().length, 1);
  assert.equal(week.top.start, Date.parse("2026-12-28T04:00:00Z") / 1000);
});

test("available players and balanced coverage together determine the best slot", () => {
  const people = [
    person(1, "tank", { hours:hours(8,9) }), person(2, "healer", { hours:hours(8,9) }),
    ...[3,4,5].map(id => person(id, "ranged", { hours:hours(10,11) }))
  ];
  assert.equal(analyze400(people, 10, monday, 2).top.pool[0].id, "1");
  const tie = [person(1, "tank", { hours:hours(5) }), person(2, "tank", { hours:hours(6), lead:[10] })];
  assert.equal(analyze400(tie, 10, monday, 1).top.pool[0].id, "2");
});

test("overrides cover exactly the selected size with four whole nonnegative role counts", () => {
  assert.deepEqual(targets402(10), {tank:2,healer:2,melee:3,ranged:3});
  assert.deepEqual(targets402(20), {tank:2,healer:4,melee:7,ranged:7});
  assert.deepEqual(targets402(40), {tank:4,healer:8,melee:14,ranged:14});
  const custom = {tank:1,healer:2,melee:0,ranged:7};
  for (const bad of [null, [], {tank:1,healer:2,ranged:7}, {...custom,other:0},
      {...custom,tank:"1"}, {...custom,tank:-1,ranged:9}, {...custom,healer:1.5,melee:.5},
      {...custom,melee:1}, {...custom,healer:1}, {...custom,ranged:11}]) {
    assert.throws(() => analyze400([],10,monday,4,bad),/invalid_targets/);
    assert.throws(() => group400([],10,bad),/invalid_targets/);
  }
  assert.notStrictEqual(targets402(10,custom),custom);
});

test("custom targets change time ranking, exact damage mix and flex choices without duplicate seats", () => {
  const candidates = Array.from({length:6},(_,i) => person(i,i<3?"tank":"ranged",{hours:hours(i<3?8:10)}));
  assert.equal(analyze400(candidates,10,monday,1).top.pool[0].role,"tank");
  const custom = {tank:0,healer:0,melee:0,ranged:10};
  const {top} = analyze400(candidates,10,monday,1,custom);
  assert.equal(top.pool[0].role,"ranged");
  assert.equal(top.fit.report.rating,30);
  assert.deepEqual(top.fit.report.needs,["7 Ranged DPS"]);
  const pool = Array.from({length:10},(_,i) => person(i,"melee"));
  assert.equal(analyze400(pool,10,monday,4,custom).top.fit.report.rating,40);
  pool.push(...Array.from({length:10},(_,i) => person(i+10,"healer",{cls:"druid",spec:"restoration",flex:["ranged"]})));
  const full = analyze400(pool,10,monday,4,custom).top;
  assert.equal(full.fit.report.rating,100);
  assert.equal(role(full.suggested,"ranged"),10);
  const grouped = group400(pool.slice(-10),10,custom);
  assert.equal(role(grouped,"ranged"),10);
  assert.equal(new Set(grouped.map(s => s.person.id)).size,10);
});

test("missing builds use the actual role, roster, encounter tasks and available main specializations", () => {
  const mage = person(1,"ranged");
  const priest = person(2,"healer");
  const { suggested, fit } = analyze400([mage],20,monday,4).top;
  const { missing, suggestions } = guidance402(suggested,fit,[mage,priest]);
  assert.ok(!missing.includes("mage") && missing.includes("priest"));
  assert.equal(new Set(suggestions.map(o => o.cls)).size,suggestions.length);
  const holy=suggestions.find(o => o.cls==="priest");
  assert.equal(holy.role,"healer");
  assert.equal(holy.spec,"holy");
  assert.equal(holy.available,1);
  assert.ok(holy.reasons.includes("Magic dispels"));
  assert.equal(suggestions.filter(o => o.available).length,1);
  const warrior=suggestions.find(o => o.cls==="warrior");
  assert.equal(warrior.role,"melee");
  assert.deepEqual(suggestions.filter(o=>o.cls==="paladin"&&o.role==="tank").map(o=>o.spec),["protection"]);
  assert.ok(warrior.reasons.includes("Interrupts"));
  assert.ok(suggestions.find(o => o.cls==="hunter").reasons.includes("Trueshot Aura"));
});

test("the rarer tank seat earns its proper share of the rating and equally qualified classes get representation", () => {
  const flexible = person(1, "healer", { cls:"paladin", flex:["tank"] });
  const { top } = analyze400([flexible], 40, monday, 4);
  assert.equal(top.suggested[0].role, "tank");
  const ranged = Array.from({ length:11 }, (_, i) => person(i, "ranged"));
  ranged[10].cls = "warlock";
  ranged[10].name = "Zed";
  const short = analyze400(ranged, 10, monday, 4).top;
  assert.equal(short.fit.report.spread, 2);
  assert.equal(short.suggested.length, 10);
});

test("a chain of flex offers covers tanks and healers, with no penalties and no fabricated role", () => {
  const pool = [
    person(1, "healer", { flex:["tank"], cls:"paladin" }), person(2, "tank"),
    person(3, "melee", { flex:["healer"], cls:"shaman" }), person(4, "healer"),
    ...[5,6,7].map(i => person(i, "ranged")), ...[8,9,10].map(i => person(i, "melee")),
    person(11, "ranged", { history:[10], noShows:2 })
  ];
  const { top } = analyze400(pool, 10, monday, 4);
  assert.equal(top.fit.report.rating, 100);
  assert.equal(top.fit.prior, 1);
  assert.equal(top.suggested.find(s => s.person.id === "1").role, "tank");
  assert.equal(top.suggested.find(s => s.person.id === "3").role, "healer");
  const seats = group400(top.suggested.map(s => s.person), 10);
  assert.deepEqual(new Set(seats.map(s => s.person.id)), new Set(top.suggested.map(s => s.person.id)));
  for (const p of [seats.slice(0,5), seats.slice(5)]) {
    assert.equal(role(p,"tank"), 1);
    assert.equal(role(p,"healer"), 1);
    for (const s of p) assert.ok([s.person.role,...s.person.flex].includes(s.role));
  }
  assert.throws(() => group400(pool, 10), /invalid_selection/);
});

test("forty players fill eight groups without duplicates, partial squads and identical names are safe", () => {
  const people = Array.from({length:40}, (_, i) => person(i,
    i < 4 ? "tank" : i < 12 ? "healer" : i < 26 ? "ranged" : "melee", {name:"Same name"}));
  const seats = group400(people, 40);
  const text = lineup400(40,1800000000,4,{slots:seats},people);
  assert.equal(new Set(text.match(/Same name · Response \d+/g)).size,40);
  assert.equal(new Set(seats.map(s => s.person.id)).size, 40);
  for (let i = 0; i < 40; i += 5) assert.equal(role(seats.slice(i,i+5), "healer"), 1);
  const short = group400(people.slice(0,3), 20);
  assert.equal(short.filter(Boolean).length, 3);
  assert.equal(short.filter(s => s && !people.slice(0,3).includes(s.person)).length, 0);
  assert.throws(() => group400([people[0], people[0]], 10), /invalid_selection/);
  assert.throws(() => group400([person(1,"tank",{sizes:[40]})], 10), /invalid_selection/);
});

test("manual swaps, moves, substitutions and duty edits stay local and preserve the original draft", () => {
  const pool = [person("first", "healer", { flex:["tank"] }), person("second", "melee"), person("new")];
  const original = { slots:group400(pool.slice(0,2), 10), replacements:[] };
  const first = original.slots.findIndex(s => s?.person === pool[0]);
  const second = original.slots.findIndex(s => s?.person === pool[1]);
  const swap = edit400(original, {kind:"swap", index:first, to:second}, pool);
  const changed = edit400(swap, {kind:"duty", index:second, role:"tank"}, pool);
  assert.equal(changed.slots[second].person.id, "first");
  assert.equal(changed.slots[second].role, "tank");
  assert.throws(() => edit400(changed, {kind:"duty", index:second, role:"ranged"}, pool));
  for (const id of ["missing","first"]) assert.throws(() => edit400(changed, {kind:"replace", index:first, id}, pool));
  const update = edit400(changed, {kind:"replace", index:first, id:"new"}, pool);
  assert.equal(update.replacements.length, 1);
  assert.equal(update.replacements[0].from.id, "second");
  assert.equal(update.replacements[0].to.id, "new");
  assert.equal(original.replacements.length, 0);
  assert.equal(original.slots[first].person.id, "first");
  const copy = lineup400(10, Date.parse(monday + "T22:00:00Z") / 1000, 4, update);
  assert.match(copy, /Player new/);
  assert.doesNotMatch(copy, /second|Private note|history|Guild/);
  const vacancy = edit400(update, {kind:"remove", index:first}, pool);
  assert.equal(vacancy.slots[first], null);
  assert.equal(edit400(vacancy, {kind:"swap", index:second, to:first}, pool).slots[first].person.id, "first");
});

// Exercise the DOM contract with a small local tree. Native append coerces
// null to visible text, while the site's h helper deliberately omits it.
function h(tag, props, ...kids) {
  const children = [];
  const node = {
    tag, ...props, children,
    get firstChild() { return children[0]; },
    append(...items) { children.push(...items.map(k => k == null ? String(k) : k)); },
    addEventListener(type, fn) { this["on"+type] = fn; },
    replaceChildren(...items) { children.length = 0; this.append(...items); },
    get textContent() { return children.map(k => typeof k === "object" ? k.textContent : String(k)).join(""); },
    set textContent(v) { this.replaceChildren(v); }
  };
  if (props?.text) node.textContent = props.text;
  node.append(...kids.flat(9).filter(k => k != null && k !== false && k !== ""));
  return node;
}
const walk = el => typeof el !== "object" ? [] : [el,...el.children.flatMap(walk)];

test("zero responses and declined sizes leave an informative, inert directory", () => {
  const host = h("div");
  mountAnalysis400(host, { h, people:[] });
  assert.match(host.textContent, /All replies \(0\)/);
  assert.match(host.textContent, /No volunteers/);
  assert.ok(!host.textContent.includes("null"));
  host.replaceChildren();
  mountAnalysis400(host, { h, people:[person("no", "tank", { sizes:[], other:[10] })] });
  assert.match(host.textContent, /Barrow Deeps · Already in another raid/);
  assert.match(host.textContent, /Affiliation unknown/);
  assert.ok(!host.textContent.includes("Select suggested"));
});

test("the directory retains legacy answers but excludes an invalid main and any impossible flex from the planner", () => {
  const host = h("div");
  const people = [
    person(1,"tank",{cls:"mage",spec:"frost",other:[20],sizes:[10],otherTeams:{20:"olympus"}}),
    person(2,"ranged",{flex:["tank"],other:[40],sizes:[10],otherTeams:{40:"outside"}})
  ];
  const unchanged=structuredClone(people);
  mountAnalysis400(host,{h,people});
  assert.match(host.textContent,/All replies \(2\)/);
  assert.match(host.textContent,/1 excluded for a main role mismatch/);
  assert.match(host.textContent,/Already in another raid · OLYMPUS guild/);
  assert.match(host.textContent,/Already in another raid · Outside OLYMPUS/);
  assert.ok(!walk(host).some(el=>el["aria-label"]==="Select Player 1"));
  const pick = walk(host).find(el=>el["aria-label"]==="Select Player 2");
  pick.checked = true; pick.onchange();
  assert.ok(!walk(host).some(el=>el["aria-label"]==="Duty for Player 2"));
  assert.deepEqual(people,unchanged);
});

test("role goals validate before saving, preserve hand-picked seats and follow their own saved lineup", () => {
  const host=h("div"), people=[person(1,"tank",{flex:["melee"]}),person(2,"healer")];
  let saved;
  const store={
    list:()=>saved?[saved]:[],
    read:()=>({draft:saved?.draft}),
    save(key,draft){
      const [size,start,duration]=key.split("/").map(Number);
      saved={size,start,duration,draft,count:draft.slots.filter(Boolean).length};
      return {ok:true};
    }
  };
  const mount=()=>{host.replaceChildren();mountAnalysis400(host,{h,people,store});};
  const find=label=>walk(host).find(el=>el["aria-label"]===label||el.tag==="button"&&el.textContent===label);
  const set=(r,n)=>{const input=find(r+" target");input.value=String(n);input.oninput();};
  mount();
  const chosen=find("Select Player 1");
  chosen.checked=true;chosen.onchange();
  const original=saved.draft.slots;
  assert.deepEqual(saved.draft.targets,targets402(40));
  set("Tank","");
  assert.equal(find("Apply targets").disabled,true);
  assert.match(host.textContent,/whole number/);
  set("Tank",2);
  assert.match(host.textContent,/38 \/ 40 · Add 2/);
  find("Apply targets").onclick();
  assert.deepEqual(saved.draft.targets,targets402(40));
  set("Healer",10);
  assert.equal(find("Apply targets").disabled,false);
  find("Apply targets").onclick();
  const wanted={tank:2,healer:10,melee:14,ranged:14};
  assert.deepEqual(saved.draft.targets,wanted);
  assert.deepEqual(saved.draft.slots,original);
  assert.match(host.textContent,/Class & spec suggestions/);
  mount();
  assert.equal(find("Tank target").value,"2");
  assert.equal(find("Healer target").value,"10");
  assert.ok(find("Select Player 1").checked);
  assert.ok(!find("Select Player 2").checked);
  find("Use defaults").onclick();
  assert.equal(find("Healer target").value,"8");
  assert.deepEqual(saved.draft.targets,wanted);
  find("Apply targets").onclick();
  assert.deepEqual(saved.draft.targets,targets402(40));
  assert.deepEqual(saved.draft.slots,original);
});

test("draft UI compares voter hours, filters accented names, moves players, undoes replacements and stops on navigation", () => {
  const host = h("div");
  const people = [
    person("a","tank", { sizes:[10], name:"Ñò <em>First</em>", history:[10], flex:["melee"], accountLabel:"A" }),
    person("b","healer", { sizes:[10], name:"Second", zone:"Asia/Kathmandu", lead:[10], accountLabel:"B" }),
    person("c","melee", { sizes:[10], name:"Sub", accountLabel:"C" })
  ];
  const original = structuredClone(people);
  let active = true;
  mountAnalysis400(host, { h, people, live:() => active });
  const find = key => walk(host).find(el => el["aria-label"] === key || el.tag === "button" && el.textContent === key);
  const inside = cls => walk(host).find(el => el.class === cls);
  const lookup = find("Search all replies");
  lookup.value = "no first"; // The literal tag-like text is preserved.
  lookup.oninput();
  assert.match(inside("tva-list").textContent, /No replies match/);
  lookup.value = "no";
  lookup.oninput();
  assert.match(inside("tva-list").textContent, /Ñò <em>First<\/em>/);
  assert.ok(!walk(host).some(el => el.tag === "em"));
  lookup.value = "";
  lookup.oninput();
  const row = inside("tva-list").children[1];
  row.open = true; row.ontoggle();
  assert.match(row.textContent, /local/);
  assert.match(host.textContent, /Returning 10/);
  const pick = find("Select Second");
  pick.checked = true; pick.onchange();
  assert.match(inside("tva-board").textContent, /Willing to lead · Second/);
  assert.doesNotMatch(inside("tva-board").textContent, /null|undefined/);
  const replace = walk(host).find(el => el["aria-label"]?.startsWith("Replace Second"));
  replace.value = "c"; replace.onchange();
  assert.match(inside("tva-board").textContent, /Second → Sub/);
  find("Undo").onclick();
  assert.doesNotMatch(inside("tva-board").textContent, /Draft replacements/);
  find("Move").onclick();
  find("Move here").onclick();
  assert.match(host.textContent, /Seat change applied/);
  find("Select suggested").onclick();
  assert.match(host.textContent, /3 \/ 10 selected/);
  assert.deepEqual(people, original);
  const before = host.textContent;
  active = false;
  find("Undo").onclick();
  assert.equal(host.textContent, before);
});
