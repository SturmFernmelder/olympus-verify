// Rebuild the small, reviewed game evidence projection from local client
// exports. Input lives outside the repository. No client profile or network.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {items} from "./guide-items364.mjs";
import {spells} from "./guide-spells364.mjs";
import {formulas,products} from "../public/static/university/handbook-craft360-data.js";
import {cellContext,numbers} from "../public/static/university/guide-context366.js";
const dir=process.argv[2];
assert(dir&&path.isAbsolute(dir),"Supply the absolute directory with the item and spell exports.");
const file=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const raw=s=>file(path.join(dir,s+".json"));
const site=s=>file(new URL("../public/static/university/"+s+".json",import.meta.url));
const itemIcons=raw("items/item-icons"),info=raw("items/item-data"),quests=raw("items/quests");
const types=raw("items/item-types"),gear=raw("items/gearquest");
const spellInfo=raw("spells/spells"),start=raw("spells/starting"),talents=raw("spells/talents");
const racials=raw("spells/racials"),pets=raw("spells/pets");
for(const source of ["item-hotfix","item-corroborated","item-conflicts"]){
  for(const [id,facts] of Object.entries(raw("items/"+source))){
    if(info[id]){
      assert.equal(info[id].name,facts.name);
      assert.equal(info[id].quality,facts.quality);
      assert.equal(info[id].level,facts.level);
    }
    info[id]=facts;
  }
}
// Local C_Spell readback on 1.60.1.71346 for encounter rows not readable
// in the offline archive. No player or session fields are collected.
const observed=file(new URL("guide-observed366.json",import.meta.url));
const fixed=raw("spells/spell-facts");
for(const [id,row] of Object.entries(observed)){
  assert(!spellInfo[id]?.icon||spellInfo[id].icon===row.icon);
  spellInfo[id]={...spellInfo[id],...row};
}
const world=site("handbook-world360");
const data={build:"1.60.1.71346",items:{},quests,spells:{},talents:{},starting:start,racials,pets};
const wanted={item:new Set(),spell:new Set(),quest:new Set()};
const models=[...items(),...spells()];
for(const e of models){
  if(e.id)wanted[e.kind==="recipe"?"item":e.kind==="talent"?"spell":e.kind].add(e.id);
}
for(const id of Object.keys(world.items))wanted.item.add(Number(id));
for(const rows of Object.values(formulas))for(const [id,,,,,book] of rows){
  wanted.spell.add(id);
  if(book)wanted.item.add(book);
  if(products[id])wanted.item.add(products[id][0]);
}
const known=new Set();
for(const t of Object.values(talents)){
  const key=t.scope+"/"+t.guideName;
  assert(!known.has(key)&&t.id&&t.icon&&t.definition);
  known.add(key);
  data.talents[key]={id:t.id,name:t.name,icon:t.icon,definition:t.definition,maxRank:t.maxRank};
  wanted.spell.add(t.id);
}
for(const table of Object.values(start))for(const id of Object.values(table))wanted.spell.add(id);
for(const race of Object.values(racials))for(const group of Object.values(race))for(const r of group){
  assert(spellInfo[r.id]?.icon===r.icon);
  wanted.spell.add(r.id);
}
for(const ids of Object.values(pets))for(const id of ids)wanted.spell.add(id);
// The guide's Collect rows give names, not item IDs. Match ItemSparse
// exactly. Preserve all candidates with the same name, including class sets.
const byName=new Map();
for(const [id,row] of Object.entries(info)){
  if(!row.name||!itemIcons[id])continue;
  const key=row.name.replace(/’/g,"'");
  if(!byName.has(key))byName.set(key,[]);
  byName.get(key).push(+id);
}
const objectives=data.objectives={};
const atlasNames={"Comar's Heart":[6313],"Stormwind Seasoning Herbs":[2665],
  "Ornate Mithril Shoulder":[7928],"Elixir of Lion's Strength":[2454]};
// These three schematics have a confirmed Item FileDataID, but the current
// client has no ItemSparse row. ForeverAtlas AtlasQuestIndex and AtlasLoot
// SkillData_Engineering agree on these item labels.
const schematics={
  238786:"Schematic: Tinker: Teleport",
  238787:"Schematic: Tinker: Nitro Boosts",
  238788:"Schematic: Tinker: Magnetic Displacement"
};
// SETS3 in ForeverDungeonJournal/Systems/TierSets.lua. The crafted pieces
// have different IDs despite sharing their names and some of their icons.
const tier1=new Set([
  280904,280903,280902,280899,280901,280900,280910,280909,280908,280905,280907,280906,
  280930,280929,280928,280925,280927,280926,280936,280935,280934,280931,280933,280932,
  280937,280942,280941,280938,280940,280939,280898,280897,280896,280893,280895,280894,
  280877,280876,280879,280875,280872,280878,280918,280917,280912,280913,280915,280914,
  280924,280923,280919,280920,280922,280921,280951,280944,280950,280949,280947,280945,
  280957,280956,280955,280952,280954,280953,280963,280962,280961,280958,280960,280959,
  280455,280454,280450,280451,280453,280452,280887,280882,280883,280888,280886,280889,
  280977,280976,280974,280965,280971,280967,280986,280987,280988,280991,280989,280990,
  280998,280999,281000,281003,281001,281002,280992,280993,280994,280997,280995,280996
]);
assert.equal(tier1.size,108);
for(const id of tier1)wanted.item.add(id);
// Material names also occur outside the learnt-recipe tables. Never infer an
// ID from a partial match. The matcher can present multiple exact alternatives.
for(const title of ["Elemental Flux","Small Obsidian Shard","Large Obsidian Shard","Morrowgrain",
  "Naga Scale","Bottle of Dalaran Noir","Swollen Venom Sac","Flagon of Dwarven Honeymead",
  "Massive Mojo","Razor Arrow","Yellow Dye","Pink Dye"]){
  assert(byName.has(title),"Unknown component "+title);
  for(const id of byName.get(title))wanted.item.add(id);
}
for(const id of [1277370,1277455])wanted.spell.add(id);
function references(t,ctx){
  if(["Objectives","Objective leads","Objective and route"].includes(ctx.col)){
    for(const m of String(t).matchAll(/(?:^| · | • )([^·•←]+?) ← /g)){
      const title=m[1].trim().replace(/[’‘]/g,"'");
      const ids=byName.get(title)||atlasNames[title];
      assert(ids,"Unknown objective item "+title);
      for(const id of ids){objectives[id]=title;wanted.item.add(id);}
    }
  }
  if(typeof t==="string"&&t.includes("Collect "))for(const m of t.matchAll(/(?:^|• | · )Collect (.+?) × \d+/g)){
    const title=m[1].replace(/’/g,"'");
    const ids=byName.get(title)||atlasNames[title];
    assert(ids,"Unknown objective item "+title);
    for(const id of ids){objectives[id]=title;wanted.item.add(id);}
  }
  for(const ref of numbers(String(t),ctx))wanted[ref.kind].add(ref.id);
}
for(const topic of site("volumes/catalog")){
  const volume=site("volumes/"+topic.slug.replaceAll("/","-"));
  for(const s of volume.sections){
    for(const r of s.rows||[])r.forEach((cell,i)=>references(cell,cellContext(s.columns,r,i)));
    for(const t of s.steps||[])references(t,{prose:true});
  }
}
for(const id of wanted.item){
  if(!itemIcons[id])continue;
  const rec=info[id];
  const row=data.items[id]={icon:itemIcons[id]};
  if(tier1.has(id))row.tier1=true;
  if(/^deprecated\b/i.test(rec?.name||"")){
    Object.assign(row,{name:rec.name,min:rec.min,level:rec.level,quality:rec.quality,deprecated:true});
  }else if(id===260826&&rec?.name==="Gnomish Weather Machine NYI"){
    Object.assign(row,{name:rec.name,min:rec.min,level:rec.level,quality:rec.quality,unreleased:true});
  }else if(rec?.name&&!/[<>]|(?:^|\s)(?:NYI|UNUSED|DEPRECATED)\b/i.test(rec.name)){
    Object.assign(row,{name:rec.name,min:rec.min,level:rec.level,quality:rec.quality});
  }else if(!rec&&schematics[id]){
    row.name=schematics[id];
  }
  if(types[id]){
    const [category,subtype,slot]=types[id];
    if(rec)assert.equal(rec.slot,slot,"Inventory type mismatch "+id);
    row.type=[category,subtype,slot];
    if(rec?.bind)row.bind=rec.bind;
    if(rec?.delay&&category===2)row.delay=rec.delay;
    if(rec?.bag)row.bag=rec.bag;
    if(rec?.classes>0&&(rec.classes&1503)!==1503)row.classes=rec.classes;
    if(rec?.skill)row.skill=[rec.skill,rec.rank];
    if(gear[id]&&slot&&[2,4].includes(category)){
      const {ilvl,spd,...values}=gear[id];
      // Stat rows have an independent origin. Reject stale equipment levels
      // and swing times rather than mixing two versions of the same item.
      // The stat index also has three suspect proc or rating conversions:
      // parry 20 on 9379/18537 and crit 11 on 18388. These are not verified
      // permanent percentages. Withhold those records pending a native read.
      if(![9379,18537,18388].includes(id)&&ilvl===row.level&&(!spd||Math.round(spd*1000)===row.delay)){
        if(Object.keys(values).length)row.stats=values;
      }else row.statsConflict=true;
    }
  }
}
// The running client can load items absent from local DB2, and distinguishes
// conditional effects from permanent bonuses. Resolve by ID, never by name.
const clientRead=file(new URL("guide-observed368.json",import.meta.url));
assert(clientRead.build===data.build&&clientRead.locale==="enUS");
const pending=Object.keys(data.items).filter(id=>data.items[id].statsConflict);
assert(!itemIcons[266153]&&!info[266153]&&wanted.item.has(266153),"Review the current Taldramir record");
assert.deepEqual(Object.keys(clientRead.items).sort(),[...pending,"266153"].sort());
for(const [id,r] of Object.entries(clientRead.items)){
  if(id==="266153"){
    assert(r.name==="Taldramir, the Whispering Wood"&&r.texture===7957679&&r.slot==="Two-Hand"&&r.type==="Staff");
    data.items[id]={name:r.name,icon:r.texture,quality:r.quality,level:r.ilvl,min:r.min,
      bind:1,type:[2,10,17],delay:3000,classes:1104};
  }
  const row=data.items[id];
  assert.deepEqual([row.name,row.level,row.min,row.quality,row.icon,...row.type.slice(0,2)],
    [r.name,r.ilvl,r.min,r.quality,r.texture,r.class,r.subclass],"Review observed equipment "+id);
  assert(r.lines.includes("Requires Level "+row.min)&&r.lines.length>=4,"Incomplete client card "+id);
  assert(r.lines.every(t=>t.trim()&&!/[|<>]|collected this appearance|\(\d+\/\d+\)/i.test(t)),"Unexpected display data "+id);
  assert.equal(r.speed,row.delay?"Speed "+(row.delay/1000).toFixed(2):undefined);
  row.observed=true;
  delete row.statsConflict;
}
for(const id of wanted.spell){
  const rec=spellInfo[id];
  if(!rec){
    assert.equal(id,1310706,"Missing spell "+id);
    continue;
  }
  const {name,icon,rank}=rec;
  const row=data.spells[id]={name,icon,rank};
  if(fixed[id]?.lines?.[0])row.facts=fixed[id].lines[0];
  // Raw substitution variables require live level, target and modifier
  // state. Only fixed client text is eligible for a verbatim effect line.
  const effect=rec.raw?.replace(/\s+/g," ").trim();
  if(effect&&!/[$|<>{}%][a-zA-Z$\d@{<(/]|[$<>{}|]/.test(effect)&&effect.length<=360)row.effect=effect;
}
assert.equal(data.items[18510].icon,133753);
assert.equal(data.spells[19750].icon,135907);
assert.equal(Object.keys(data.talents).length,467);
const output=new URL("guide-evidence366.json",import.meta.url);
const text=JSON.stringify(data)+"\n";
if(process.argv.includes("--write"))fs.writeFileSync(output,text);
else assert(fs.readFileSync(output,"utf8")===text,"Regenerate game evidence");
const icons=[...new Set([132049,134400,...Object.values(data.items).map(e=>e.icon),...Object.values(data.spells).map(e=>e.icon),...Object.values(data.talents).map(e=>e.icon)].filter(Boolean))].sort((a,b)=>a-b);
if(process.argv.includes("--write"))fs.writeFileSync(path.join(dir,"art/ids.json"),JSON.stringify(icons));
console.log({icons:icons.length,items:Object.keys(data.items).length,spells:Object.keys(data.spells).length,quests:wanted.quest.size,
  noItemIcon:[...wanted.item].filter(id=>!data.items[id]?.icon).slice(0,25),noSpellIcon:[...wanted.spell].filter(id=>!data.spells[id]?.icon).length});
