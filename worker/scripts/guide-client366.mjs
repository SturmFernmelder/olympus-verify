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
for(const id of [1277370,1277455])wanted.spell.add(id);
function references(t,ctx){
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
  if(/^deprecated\b/i.test(rec?.name||"")){
    Object.assign(row,{name:rec.name,min:rec.min,level:rec.level,quality:rec.quality,deprecated:true});
  }else if(id===260826&&rec?.name==="Gnomish Weather Machine NYI"){
    Object.assign(row,{name:rec.name,min:rec.min,level:rec.level,quality:rec.quality,unreleased:true});
  }else if(rec?.name&&!/[<>]|(?:^|\s)(?:NYI|UNUSED|DEPRECATED)\b/i.test(rec.name)){
    Object.assign(row,{name:rec.name,min:rec.min,level:rec.level,quality:rec.quality});
  }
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
