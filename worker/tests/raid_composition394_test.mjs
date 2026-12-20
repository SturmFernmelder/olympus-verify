// Run with node --test tests/raid_composition394_test.mjs from worker/.
import test from "node:test";
import assert from "node:assert/strict";
import { createDraft394, rateDraft394, formationCode397, parseFormation397, proposeGroups397 } from "../public/static/raid-composition394.js";
import { raidClasses357, raidSpecIcons357 } from "../public/static/raid-ui357.js";

const firm = { status:"yes", decision:"accepted" };
test("explicit raid targets and grouped seats precede placeholders, unsaved decisions and earlier replies", () => {
  const roleTargets = { tank:1, healer:1, damage:5 };
  const rows = [
    { ...firm, displayName:"Unassigned", signupClass:"hidden", signupSpec:"frost", ref:"omit" },
    ...Array.from({ length:5 }, (_, i) => ({ ...firm, character:"Mage " + i, groupNumber:1, raidRole:"damage", signupClass:"mage", signupSpec:"frost" })),
    { ...firm, status:"tentative" }, { ...firm, offer:{} }, { ...firm, decision:"bench" }, { ...firm, changedSinceRsvp:true },
    { ...firm, decision:"declined" }, { ...firm, status:"no" }
  ];
  const source = structuredClone(rows);
  const draft = createDraft394({ capacity:10, roleTargets }, rows);
  assert.deepEqual(draft.targets, roleTargets);
  assert.equal(draft.slots[0].name, "Mage 0");
  assert.deepEqual(draft.slots[5], { name:"Unassigned", cls:"", spec:"", role:"", originalGroup:null });
  assert.equal(draft.slots[0].spec, "frost");
  const result = rateDraft394(draft);
  assert.equal(result.total, 6);
  assert.equal(result.rating, 44);
  assert.equal(result.unknown, 1);
  assert.equal(result.undecided, 1);
  assert.deepEqual(result.needs, ["1 tank", "1 healer"]);
  assert.equal(result.utility.find(u => u.title === "Curse removal").matches, 5);
  draft.slots[0].name = "New name";
  draft.targets.damage = 0;
  assert.deepEqual(rows, source);
  assert.equal(roleTargets.damage, 5);
});

test("a full damage lineup cannot earn credit for tanks or healing, and no hidden classes are inferred", () => {
  for (const [size,tank,healer] of [[10,2,2],[20,2,4],[40,4,8]]) {
    const draft = createDraft394({ capacity:size });
    assert.equal(rateDraft394(draft).rating, 0);
    assert.deepEqual(draft.targets, { tank, healer, damage:size - tank - healer });
    draft.slots.fill({ role:"damage", cls:"" });
    assert.equal(rateDraft394(draft).rating, 60);
    draft.slots.fill({ role:"tank", cls:"" }, 0, tank);
    draft.slots.fill({ role:"healer", cls:"" }, tank, tank + healer);
    const rated = rateDraft394(draft);
    assert.equal(rated.rating, 100);
    assert.equal(rated.total, size);
    assert.equal(rated.unknown, size);
    assert.ok(rated.utility.every(u => u.matches === 0));
  }
});

test("unlimited and partial groups, overflow and all-flexible scoring use only the selected seats", () => {
  const seats = Array.from({ length:42 }, () => ({ ...firm, raidRole:"healer" }));
  const draft = createDraft394({ capacity:null }, seats);
  assert.equal(draft.slots.filter(Boolean).length, 42);
  assert.equal(rateDraft394(draft).count.healer, 40);
  const smaller = createDraft394({ capacity:12 }, seats.slice(0,6));
  smaller.targets = { tank:0, healer:0, damage:0 };
  assert.equal(rateDraft394(smaller).rating, 50);
  assert.deepEqual(rateDraft394(smaller).needs, []);
});

test("portable formations preserve all Forever specs, positions and roles without identity fields", () => {
  const plan=createDraft394({capacity:40});
  const builds=Object.keys(raidSpecIcons357);
  builds.forEach((build,i)=>{
    const cls=raidClasses357.find(c=>build.startsWith(c+"-"));
    plan.slots[i]={name:"Personal name",ref:"private-ref",originalGroup:2,cls,spec:build.slice(cls.length+1),
      role:["tank","healer","damage"][i%3]};
  });
  plan.slots[38]={name:"Hidden"};
  const code=formationCode397(plan);
  const restored=parseFormation397("https://olympus.roachcouncil.com/#/community/raid-composition/"+code);
  assert.ok(restored);
  assert.equal(restored.size,40);
  assert.equal(formationCode397(restored),code);
  builds.forEach((build,i)=>{
    const {cls,spec,role}=plan.slots[i];
    assert.deepEqual(restored.slots[i],{cls,spec,role});
  });
  assert.deepEqual(restored.slots[38],{cls:"",spec:"",role:""});
  assert.equal(restored.slots[39],null);
  assert.doesNotMatch(JSON.stringify(restored),/Hidden|Personal name|private-ref|originalGroup/);
  for (const bad of [null,{},1,"OC1_","OC1_ABA","OC1_000",code+"!",code+"?ref=x","OC1_"+"---".repeat(101),
    "https://elsewhere.invalid/#/community/raid-composition/"+code]) assert.equal(parseFormation397(bad),null);
});

test("saved formations can place exact declared builds but reject partial or ambiguous matches", ()=>{
  const rows=["frost","fire"].map((signupSpec,i)=>({...firm,signupClass:"mage",signupSpec,raidRole:"damage",groupNumber:i+1}));
  const links=new WeakMap(),size=10;
  const plan=createDraft394({capacity:size},rows,links);
  [plan.slots[0],plan.slots[5]]=[plan.slots[5],plan.slots[0]];
  assert.deepEqual(proposeGroups397(plan,rows,links,size),{groups:[2,1],matched:0});
  const incoming=parseFormation397(formationCode397(plan));
  for (const p of incoming.slots) if (p) p.imported=true;
  assert.deepEqual(proposeGroups397(incoming,rows,links,size),{groups:[2,1],matched:2});
  assert.ok(proposeGroups397(incoming,rows,links,20).error);
  rows[1].signupSpec="frost";
  incoming.slots[0].spec="frost";
  assert.ok(proposeGroups397(incoming,rows,links,size).error);
  incoming.slots[1]=incoming.slots[5];incoming.slots[5]=null;
  assert.deepEqual(proposeGroups397(incoming,rows,links,size).groups,[1,1]);
  delete rows[1].signupClass;
  assert.ok(proposeGroups397(incoming,rows,links,size).error);
  plan.slots[5]=null;
  assert.ok(proposeGroups397(plan,rows,links,size).error);
});

test("encounter reviews separate potential class and talent sources from seat fit", ()=>{
  const plan=createDraft394({capacity:10});
  plan.encounter="HYJAL";
  plan.slots[0]={cls:"druid",spec:"balance",role:"damage"};
  plan.slots[1]={cls:"hunter",spec:"survival",role:"damage"};
  plan.slots[2]={cls:"warrior",spec:"arms",role:"damage"};
  plan.slots[3]={cls:"rogue",spec:"combat",role:"damage"};
  plan.slots[5]={cls:"shaman",spec:"restoration",role:"healer"};
  plan.slots[6]={cls:"paladin",spec:"holy",role:"healer"};
  const a=rateDraft394(plan);
  assert.equal(a.planned,4);
  assert.equal(a.tasks.find(x=>x.title==="Disease removal").sources.length,2);
  assert.ok(a.parties[0].advice.some(text=>text.includes("Windfury")));
  assert.equal(a.utility.find(x=>x.title==="Ranged attack power").matches,0);
  plan.slots[0].spec="feral-combat";
  plan.slots[1].spec="marksmanship";
  plan.encounter="BD";
  const b=rateDraft394(plan);
  assert.equal(b.possible,a.possible+2);
  assert.equal(b.rating,a.rating);
  assert.equal(b.tasks.find(x=>x.title==="Tank rotation").sources.length,0);
  assert.equal(b.parties[0].close,3);
  plan.encounter="ONY";
  assert.equal(rateDraft394(plan).tasks.find(x=>x.title==="Ranged damage").sources.length,1);
});
