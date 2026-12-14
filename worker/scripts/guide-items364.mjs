// Build-time joins of the Forever Atlas, GearQuest, dungeon journal and
// RecipeLedger projections. A spell, its teaching item and the crafted product
// have different IDs. Names alone are unsafe for joining repeated quest steps.
import {readFileSync} from "node:fs";
import {equipment, armory} from "../public/static/university/handbook-classes360-data.js";
import {formulas, products} from "../public/static/university/handbook-craft360-data.js";
import {wingGear, raidGear, rewards} from "../public/static/university/handbook-instances360-equipment.js";

const world = JSON.parse(readFileSync(new URL("../public/static/university/handbook-world360.json", import.meta.url), "utf8"));
const classes = {Warrior:1, Paladin:2, Hunter:4, Rogue:8, Priest:16, Shaman:64, Mage:128, Warlock:256, Druid:1024};
const trades = {129:"First Aid", 164:"Blacksmithing", 165:"Leatherworking", 171:"Alchemy", 182:"Herbalism", 185:"Cooking",
  186:"Mining", 197:"Tailoring", 202:"Engineering", 333:"Enchanting", 356:"Fishing", 393:"Skinning"};
const attributes = {
  sta:"Stamina", str:"Strength", agi:"Agility", int:"Intellect", spi:"Spirit", armor:"armor", defense:"Defense",
  dps:"weapon DPS", spd:"sec per swing", hit:"hit", crit:"crit", dodge:"dodge", parry:"parry", blockValue:"block value",
  ap:"attack power", rap:"ranged attack power", expertise:"expertise", sp:"spell power", damageDone:"spell damage",
  heal:"healing", mp5:"mana per 5 sec", spellPen:"spell penetration", spFire:"Fire power", spShadow:"Shadow power",
  spFrost:"Frost power", spNature:"Nature power", spHoly:"Holy power", spArcane:"Arcane power"
};
const access = {vendor:"Vendor", world:"Drop lead", rare:"Rare", npc:"Encounter", questName:"Quest"};
const rank = {5:"Friendly", 6:"Honored", 7:"Revered", 8:"Exalted"};
const listed = name => name && !/[<>]|\b(?:NYI|UNUSED|DEPRECATED)\b/.test(name);
const distinct = lines => [...new Set(lines.filter(Boolean))];
const join = parts => distinct(parts).join(" · ");
const ref = id => (listed(world.quests[id]?.name) ? world.quests[id].name+" " : "")+"#"+id;

function quest(id, q, rewards) {
  const restrictions = Object.keys(classes).filter(k=>classes[k] & q.classes);
  const trade = q.trade && trades[q.trade[0]];
  const subtitle = join([q.side==="A"?"Alliance":q.side==="H"?"Horde":"", q.min>0 && "Level "+q.min+"+",
    q.level>0 && "Quest level "+q.level, q.zone]);
  const prior = q.prior||[];
  const earlier = prior.length>5
    ? (q.group?"Requires all ":"Choose the matching branch from ")+prior.length+" leads · "+prior.slice(0,3).map(ref).join(", ")+"…"
    : prior.map(ref).join(q.group?" and ":" or ");
  const lines = [
    join([restrictions.join(" / "), trade && trade+" "+q.trade[1], q.restricted && "Restricted offer"]),
    q.start && "Start · "+q.start,
    ...(q.objectives||[]).map(x=>"Objective · "+x.replace(/^<TXT>/,"").replace(" Quest Doodad","").replace(" ← ", " · possible source ")),
    q.end && (q.start===q.end ? "Return to the quest giver" : "Turn in · "+q.end),
    earlier && "Earlier · "+earlier,
    q.next && world.quests[q.next] && "Check next · "+ref(q.next)
  ];
  if(rewards) for(const type of ["Choice","Listed"]){
    const options = distinct(rewards.filter(row=>row[4]===type).map(r=>r[2]+" #"+r[3]));
    if(options.length)lines.push((type==="Choice"?"Reward choices":"Listed rewards")+" · "+options.join(", "));
  }
  return {kind:"quest",id,name:q.name,subtitle,lines:distinct(lines)};
}

function leads(q){
  return [["vendor","Vendor"],["drop","Drop lead"],["reward","Quest"],["find","Search"]]
    .filter(([key])=>q[key]?.length).map(([key,label])=>label+" · "+q[key][0]);
}

function recipe(trade, row, conflict){
  const [spell, name, min, yellow, gray, book, cost, , favor, rep] = row;
  const specialty = trade==="first-aid" ? "First Aid" : trade[0].toUpperCase()+trade.slice(1);
  const heading = join([specialty+(min>1?" "+min:""), "Spell #"+spell]);
  const difficulty = yellow>0 && gray>=yellow && "Yellow "+yellow+" · Gray "+gray;
  const offer = favor && join([favor+" Merchant’s Favor",rank[rep]]);
  const check = conflict && (min>1?"Also listed at "+conflict:"Listed skill "+conflict)+". Check your profession window.";
  const product = products[spell];
  const makes = product && "Makes "+product[1]+" × "+product[2]+" #"+product[0];
  const learn = book && (world.items[book]?.name || "Teaching item")+" #"+book;
  const icon = "/static/wow/prof-"+trade.replace("-","_")+".png";
  return {name, icon, heading, book, product,
    lines:distinct([check, cost, difficulty, offer, makes]),
    craft:distinct([join([heading,difficulty]),check,cost,join([learn,offer])])};
}

export function items(){
  const byId = new Map(), extra = new Map(), loot = new Map(), prizes = new Map(), conflicts = new Map();
  function item(id, name) {
    id = Number(id);
    if(!byId.has(id))byId.set(id,{kind:"item", id, name, lines:[]});
    return byId.get(id);
  }
  for(const [id,q] of Object.entries(world.items)){
    const out = item(id,q.name);
    out.subtitle = join([q.bag && "Bag",q.min>0 && "Requires level "+q.min,q.level>0 && "Item level "+q.level]);
  }
  for(const [id,[name,min,type,npc,zone,stats,,more]] of Object.entries({...equipment,...armory})){
    const out = item(id,name), record = world.items[id];
    // Prefer the current gear label. Never pick one of two different wear
    // requirements silently. Item level is separate from the equip level.
    out.name = name;
    const minimum = min || record?.min;
    const disputed = min && record?.min && min!==record.min;
    out.subtitle = join([!disputed && minimum>0 && "Requires level "+minimum, record?.level>0 && "Item level "+record.level]);
    if(disputed)out.lines.push("Check equip level · records differ ("+min+" or "+record.min+")");
    const values = Object.entries(stats).filter(([key])=>attributes[key]).map(([key,value])=>value+" "+attributes[key]);
    if(values.length)out.lines.push(values.join(", "));
    if(access[type] && npc)out.lines.push(join([access[type],npc,zone,more?.reals && more.reals+" Tarnished Undermine Reals"]));
    if(type==="profession" && more){
      if(more[5]?.gearQuestSkill)conflicts.set(more[2],more[5].gearQuestSkill);
      if(products[more[2]]?.[0]!==out.id){
        out.lines.push(join([more[0]+" "+more[1],"Spell #"+more[2],more[4] && "Teaching item #"+more[4]]));
        out.lines.push(more[3].map(([n,label])=>n+" × "+label).join(", "));
      }
    }
  }
  function encounter(id,name,slot,quality,source){
    const out = item(id,name);
    if(!loot.has(out.id))loot.set(out.id,{slots:new Set(),quality:new Set(),sources:new Set()});
    const record = loot.get(out.id);
    record.slots.add(slot);
    record.quality.add(quality);
    record.sources.add(source);
  }
  for(const [place,rows] of Object.entries(wingGear)){
    for(const [boss,,name,id,slot,quality] of rows)encounter(id,name,slot,quality,join([boss,place]));
  }
  for(const [boss,rows] of Object.entries(raidGear)){
    for(const [name,id,slot,quality] of rows)encounter(id,name,slot,quality,boss);
  }
  for(const [id,record] of loot){
    const out=byId.get(id);
    if(record.quality.size===1)out.quality=[...record.quality][0];
    if(record.slots.size===1)out.subtitle=join([[...record.slots][0],out.subtitle]);
    const from = [...record.sources].map(x=>"Encounter · "+x);
    // A wing-specific journal entry subsumes the same boss and dungeon.
    const entries = from.slice(0,3);
    out.lines=out.lines.filter(line=>!entries.some(entry=>entry.startsWith(line+": ")));
    out.lines.push(...entries);
  }
  for(const rows of Object.values(rewards)){
    for(const row of rows){
      const [title,qid,name,id,mode] = row;
      item(id,name).lines.push(join([mode==="Choice"?"Quest choice":"Quest reward",title+" #"+qid]));
      if(!prizes.has(qid))prizes.set(qid,[]);
      prizes.get(qid).push(row);
    }
  }
  const materialUses = new Map();
  for(const [trade,rows] of Object.entries(formulas))for(const row of rows){
    const [spell,label,,,,book,cost] = row;
    if(!listed(label)||!listed(cost)||(products[spell] && !listed(products[spell][2]))){
      if(book)byId.delete(book);
      continue;
    }
    for(const part of cost.split(", ")){
      const [,qty,material] = part.match(/^(\d+) × (.+)$/)||[];
      if(!material)continue;
      if(!materialUses.has(material))materialUses.set(material,[]);
      materialUses.get(material).push(label+" ("+qty+" per craft)");
    }
    const r = recipe(trade,row,conflicts.get(row[0]));
    if(r.product){
      const [id,,name] = r.product;
      item(id,name).lines.push(...r.craft);
    }
    if(r.book && world.items[r.book]){
      const out = item(r.book);
      out.kind="recipe";
      out.icon=r.icon;
      out.subtitle=r.heading;
      out.lines.push(...r.lines);
    }
    // Spells without a resolved product and named conversions (e.g. Smelt
    // Gold) need their own lookup. A spell number must not shadow an item ID.
    if(!r.product || r.name!==byId.get(r.product[0]).name){
      const key = r.name;
      if(!extra.has(key))extra.set(key,{kind:"recipe",name:key,icon:r.icon,lines:[]});
      extra.get(key).lines.push(...r.craft,...r.lines.filter(x=>x.startsWith("Makes ")));
    }
  }
  const names = new Set(), ambiguous = new Set();
  for(const {name} of byId.values()){
    if(names.has(name))ambiguous.add(name);
    names.add(name);
  }
  const result = [];
  for(const out of byId.values()){
    if(!listed(out.name))continue;
    const q = world.items[out.id];
    if(q && (out.kind==="recipe"||!out.lines.length))out.lines.push(...leads(q));
    const uses = !ambiguous.has(out.name) && materialUses.get(out.name);
    if(uses && out.lines.length<4)out.lines.push("Used in · "+distinct(uses).slice(0,2).join(" · "));
    if(!out.lines.length && q?.min>0 && q.level>0){
      out.subtitle = "Item level "+q.level;
      out.lines.push("Requires level "+q.min);
    }
    out.lines=distinct(out.lines);
    if(out.lines.length)result.push(out);
  }
  for(const r of extra.values()){
    r.lines=distinct(r.lines);
    result.push(r);
  }
  for(const [key,q] of Object.entries(world.quests))if(listed(q.name)){
    const entry = quest(Number(key),q,prizes.get(Number(key)));
    if(entry.lines.length)result.push(entry);
  }
  return result;
}
