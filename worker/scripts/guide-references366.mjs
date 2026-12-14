// Offline compiler for the typed reference catalog. Never join recipe,
// spell, item or quest IDs without their corresponding namespace.
import fs from "node:fs";
import assert from "node:assert/strict";
import {extraAbilities} from "./guide-abilities366.mjs";
import {applyQuestEvidence} from "./guide-quests368.mjs";
import {enrichGear} from "./guide-gear367.mjs";
import {items} from "./guide-items364.mjs";
import {spells} from "./guide-spells364.mjs";
import {formulas,products} from "../public/static/university/handbook-craft360-data.js";
import {cellContext,numbers} from "../public/static/university/guide-context366.js";
import {namespace} from "../public/static/university/guide-tips364.js";
const read=url=>JSON.parse(fs.readFileSync(new URL(url,import.meta.url)));
const db=read("guide-evidence366.json");
const world=read("../public/static/university/handbook-world360.json");
const art=read("../public/static/wow/guide-icons366/index.json");
assert(db.build===art.build&&art.side===16&&art.tile===64&&art.quest===132049);
const distinct=a=>[...new Set(a.filter(Boolean))];
const label=(...a)=>distinct(a).join(" · ");
const key=text=>text?.toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
const changes={
  16814:"Wrath and Starfire cast faster. Wrath also costs less mana.",
  16821:"Moonfire gains damage and critical strike chance. Starfire can resist cast pushback when you take damage.",
  408258:"Cast Innervate on someone else to gain a share of its effect yourself.",
  16850:"Starfire has a chance to stun the target. This talent has two ranks."
};
function alias(entry,name){
  if(name&&entry.name!==name&&key(entry.name)!==key(name)&&!/[<>]|^(Item|Quest|Spell)( \d+)?$/.test(name)){
    entry.aliases=distinct([...(entry.aliases||[]),name]);
  }
}
// These base spells occur as numeric training prerequisites. Their
// dynamic strings depend on target state, spell rank or resource totals.
const baseSpell={
  20252:"Charges the target, dealing damage and stunning it.",
  18137:"Shadows retaliate against attackers without generating threat. There is a short delay between strikes.",
  13896:"An incoming spell burns the attacker’s mana and deals one Shadow damage per point burned.",
  1277324:"Trades health over time for mana. Spirit increases the mana gained.",
  1277331:"Deals Holy damage and briefly immobilizes a Humanoid. Generates very little threat.",
  1277462:"Wards an ally. A hit that drops them below the health threshold triggers a shield and healing over time.",
  5394:"Places a totem at your feet that periodically heals nearby group members.",
  1079:"Finishing move that deals damage over time. Combo points and attack power increase its damage.",
  414647:"Training entry for Lacerate. The current rank 1 spell (#1328617) applies a stacking bleed and generates high threat.",
  5215:"Enter stealth with reduced movement speed until cancelled."
};
function itemLevels(entry,rec){
  // Gear data can carry its old requirements in the title or body. A
  // zero minimum is not proof that the old equip gate is still enforced.
  const correct=line=>{
    if(rec.level)line=line.replace(/Item level \d+/g,"Item level "+rec.level);
    if(rec.min>0)return line.replace(/Check equip level · records differ \([^)]+\)|Requires level \d+/g,"Requires level "+rec.min);
    if(rec.min===0)return line.replace(/Requires level (\d+)/g,"Guide level $1");
    return line;
  };
  if(entry.subtitle)entry.subtitle=correct(entry.subtitle);
  entry.lines=entry.lines.map(correct);
}
function clientSpell(entry){
  const rec=db.spells[entry.id];
  if(rec?.effect&&!entry.lines.includes(rec.effect))entry.lines.unshift(rec.effect);
  if(rec?.rank&&/^Rank \d+$/.test(rec.rank)&&entry.kind!=="talent")entry.subtitle=label(entry.subtitle,rec.rank);
}
function train(entry){
  const from=db.talents[entry.scope+"/"+entry.name];
  if(entry.kind==="talent"){
    assert(from,"Unknown talent "+entry.name);
    const old=entry.name;
    entry.id=from.id;
    if(changes[from.id]){
      entry.name=from.name;
      alias(entry,old);
      entry.subtitle=entry.subtitle.replace(/\bRank \d+|\b\d+\/\d+/,from.maxRank+"/"+from.maxRank);
      entry.lines=[changes[from.id],from.name!==old&&"Earlier guide label · "+old,...entry.lines.filter(t=>t.startsWith("Requires "))].filter(Boolean);
    }
    entry.definition=from.definition;
  }else entry.id??=db.starting[entry.scope.split("/")[1]]?.[entry.name];
  assert(entry.id,"Missing game identity for "+entry.name);
  clientSpell(entry);
  return entry;
}
export function artwork(entry){
  const kind=namespace(entry);
  const file=kind==="quest"?art.quest:kind==="item"?db.items[entry.id]?.icon:
    (entry.definition?db.talents[entry.scope+"/"+(entry.aliases?.[0]||entry.name)]?.icon:null)||db.spells[entry.currentId||entry.id]?.icon;
  if(kind==="item")enrichGear(entry);
  delete entry.icon;
  if(kind==="spell"&&db.spells[entry.id]?.facts)entry.lines.push(db.spells[entry.id].facts);
  if(!file){
    // Only for explicit historical references, never infer a texture
    // from a class spell that happens to have the same name.
    entry.unavailable=true;
  }
  const slot=art.icons[file||134400];
  assert(Number.isSafeInteger(slot),"Missing FileDataID "+file+" for "+entry.name);
  entry.sprite=slot;
  // Resolve secondary labels before pruning the per-guide dictionary.
  // A quest in a class guide can reference loot only shown in its dungeon.
  entry.lines=distinct(entry.lines.map(text=>text
    .replace(/Teaching item[^#]*#(\d+)\b/g,(line,id)=>{
      const rec=db.items[id];
      if(rec?.deprecated)return "Retired teaching item #"+id;
      if(rec?.name&&line==="Teaching item #"+id)return "Teaching item · "+rec.name+" #"+id;
      return line;
    })
    .replace(/Unknown Reward #(\d+)\b/gi,(raw,id)=>db.items[id]?.name?db.items[id].name+" #"+id:raw)
    .replace(/\bitem (\d+)(?: #\1)?\b/gi,(raw,id)=>db.items[id]?.name?db.items[id].name+" #"+id:raw)));
  return entry;
}
export function walk(volume,visit){
  for(const s of volume.sections){
    for(const r of s.rows||[])r.forEach((cell,i)=>visit(String(cell),cellContext(s.columns,r,i),s));
    for(const text of s.steps||[])visit(text,{prose:true},s);
  }
}
function evidence(volumes){
  const seen={item:new Map(),spell:new Map(),quest:new Map()};
  for(const volume of volumes)walk(volume,(text,ctx,s)=>{
    for(const {kind,id,from} of numbers(text,ctx)){
      const row=ctx.row||[],col=ctx.col;
      const detail=seen[kind].get(id)||{sources:new Set(),names:new Set()};
      const {sources,names}=detail;
      const left=text.slice(0,from).replace(/\s*(?:·|\()\s*$/,"").trim();
      if(col==="Reference"||col==="Archived item"||col==="Spell and ID"||col==="Quest"||
        col==="Finished item"||col==="Scroll"||col==="Journal gear"||col==="Item"||col==="Reward"||col==="Raid gear")names.add(left);
      if(col==="ID"&&ctx.first==="Token")names.add(row[0]);
      if(kind==="item"&&["Return","Finish","Handoff"].includes(col)){
        const prize=left.split(/ · | \/ |, (?=\d+ × )/).at(-1).replace(/^\d+ × /,"");
        if(prize&&prize.length<85)names.add(prize);
        sources.add("Reward · "+row[0].split(" · Minimum")[0]);
      }
      if(col==="Item")sources.add(row[2]);
      if(col==="Archived item"){
        sources.add(label("Archived loot",row[1],row[2]));
        sources.add(row[5]&&"Recorded sources · "+row[5].split(" · ").slice(0,3).join(" · "));
      }
      if(col==="Reference")sources.add("Journal · "+row[0].replace(/^\d+\.\s*/,""));
      if(col==="Spell and ID"&&ctx.first==="Level")sources.add(label("Level "+row[0],row[2],row[3]));
      if(col==="Spell and ID"&&row[1]&&ctx.first==="Spell and ID")sources.add(label(s.title.split(" · ")[0],row[1]+" pulls","median "+row[2],"range "+row[3]));
      if(col==="Proficiency")names.add(left);
      if(col==="Scroll")sources.add(row.slice(1).join(" · "));
      seen[kind].set(id,detail);
    }
  });
  return seen;
}
function validName(s){
  return s&&!/[<>]|^(?:Quest|Item|Spell)(?: \d+)?$|\b(?:NYI|UNUSED|DEPRECATED)\b|\bMinimum \d|#\d/i.test(s);
}
// ForeverDungeonJournal/Systems/Tier1Quests.lua, GROUPS and TOKEN_QUESTS.
// A missing member of a triplet is not an invitation to interpolate an ID.
// Keep those cards local to their token row with the guide's actual facts.
const groups=["Warden","Sentinel","Harbinger"];
const tokenQuestIds={
  "The Eyes of the Spire":[98970,98974,98969],
  "The Weight of the World":[99004,98979,98981],
  "Heart of Flesh, Heart of Stone":[99020,99025],
  "The Path of Frost":[99042,99039,99036]
};
function tokenQuests(volumes){
  const entries=new Map();
  for(const v of volumes)for(const s of v.sections){
    if(s.columns?.join("|")!=="Slot|Bring|Quest|Dungeon")continue;
    for(const [slot,token,name,dungeon] of s.rows){
      const group=groups.findIndex(g=>token.endsWith(" of the "+g));
      assert(group>=0);
      const id=tokenQuestIds[name]?.[group];
      entries.set(token,{kind:"quest",name,id,token,subtitle:"Tier 1 · "+slot,
        lines:[token,dungeon,...(id?["Loren Ravenlock · Mount Hyjal (68.6, 47.6)"]:["No confirmed quest ID for this token."])]});
    }
  }
  return [...entries.values()];
}
export function catalogCards(volumes){
  const seen=evidence(volumes);
  const records=items().filter(x=>x.id);
  const inventory=new Map(records.filter(e=>e.kind!=="quest").map(e=>[e.id,e]));
  const quests=new Map(records.filter(e=>e.kind==="quest").map(e=>[e.id,e]));
  const classes=spells().map(train).concat(extraAbilities(db));
  for(const [id,description] of [
    [1277370,"Instantly heals a low-health ally and removes Weakened Soul. Cannot target yourself."],
    [1277455,"Confuses nearby enemies. Taking damage breaks the effect."]
  ]){
    const {name}=db.spells[id];
    classes.push({kind:"spell",scope:"class/priest",id,name,atTen:true,subtitle:"Priest · Level 10",lines:[description]});
  }
  for(const entry of classes){
    const prev=entry.name.replace(/[':]/g,"").replace(/-/g," ");
    if(prev!==entry.name)entry.aliases=distinct([...(entry.aliases||[]),prev]);
  }
  const recipes=new Map();
  for(const [trade,rows] of Object.entries(formulas))for(const row of rows){
    const [id,name,min,yellow,gray,book,cost]=row;
    if(!validName(name))continue;
    const product=products[id];
    const title=trade.replace(/(^|-)\w/g,s=>" "+s.at(-1).toUpperCase()).trim();
    const entry={name,id,kind:"recipe",entity:"spell",subtitle:label(title,min>1&&"Skill "+min),lines:distinct([
      product&&"Makes "+product[1]+" × "+product[2]+" #"+product[0],
      cost, yellow>0&&gray>=yellow&&"Yellow "+yellow+" · Gray "+gray,
      book&&"Teaching item · "+(db.items[book]?.name||world.items[book]?.name||"")+" #"+book])};
    if(entry.lines.length)recipes.set(id,entry);
    if(book&&!inventory.has(book)){
      inventory.set(book,{name:db.items[book]?.name||world.items[book]?.name||"Learn "+name,id:book,kind:"recipe",
        subtitle:entry.subtitle,lines:["Teaches · "+name+" #"+id,...entry.lines.filter(t=>!t.startsWith("Teaching item"))]});
    }
  }
  for(const [key,q] of Object.entries(db.quests))quests.set(+key,{kind:"quest",id:+key,...q});
  for(const [key,q] of Object.entries(world.quests)){
    if(quests.has(+key)||!validName(q.name))continue;
    const lines=distinct([q.zone,q.level>0&&"Quest level "+q.level,q.min>0&&"Requires level "+q.min]);
    if(lines.length)quests.set(+key,{kind:"quest",id:+key,name:q.name,lines});
  }
  for(const [id,{sources,names}] of seen.quest){
    if(quests.has(id))continue;
    const name=[...names].find(validName)||"Quest "+id;
    quests.set(id,{kind:"quest",id,name,numberOnly:true,lines:["The local quest record has no confirmed objective or turn-in."]});
  }
  applyQuestEvidence(quests,read("guide-observed368.json").quests);
  for(const [key,rec] of Object.entries(db.items)){
    const id=+key,q=world.items[key],h=seen.item.get(id);
    let entry=inventory.get(id);
    if(!entry){
      const name=rec.name||(validName(q?.name)&&q.name)||db.objectives[id]||[...h?.names||[]].find(validName);
      if(!name&&!h)continue;
      entry={id,kind:"item",name:name||"Item "+id,lines:[]};
      if(!name)entry.numberOnly=true;
      inventory.set(id,entry);
    }
    if(rec.deprecated){
      entry.lines=["Retired item · this is a historical reference only."];
      entry.subtitle="";
      entry.numberOnly=true;
    }
    if(rec.unreleased){
      entry.numberOnly=true;
      entry.lines=["Marked as not yet implemented in this client build."];
    }
    if(rec.name&&rec.name!==entry.name){
      const previous=entry.name;
      entry.name=rec.name;
      entry.aliases=distinct([...(entry.aliases||[]),previous]);
      entry.lines.push("Guide label · "+previous);
    }
    if(db.objectives[id]){
      const label=db.objectives[id];
      if(entry.name!==label)entry.aliases=distinct([...(entry.aliases||[]),label]);
      if(!entry.lines.length)entry.lines=["Quest objective · collect the quantity in your quest log."];
    }
    if(rec.quality!==undefined)entry.quality=rec.quality;
    if(!entry.subtitle)entry.subtitle=label((rec.min||q?.min)>0&&"Requires level "+(rec.min||q?.min),
      (rec.level||q?.level)>0&&"Item level "+(rec.level||q?.level));
    if(h){
      for(const name of h.names)if(validName(name)&&name!==entry.name&&
          (keyName(entry.name)===keyName(name)||["The Nicker","Diana's Pearl Necklace","Souvenier Sea Shell",
          "Nomad Trousers","Nomad Tunic","Pip's Skinner","Totem of Tides"].includes(name))){
        entry.aliases=distinct([...(entry.aliases||[]),name]);
      }
      if(!entry.lines.length)entry.lines.push(...[...h.sources].filter(Boolean).slice(0,3));
    }
    itemLevels(entry,rec);
    if(!entry.lines.length&&entry.subtitle){entry.lines.push(entry.subtitle);delete entry.subtitle;}
    if(!entry.lines.length)entry.lines.push("No additional requirements are recorded in the local item index.");
  }
  for(const entry of quests.values()){
    const q=world.quests[entry.id];
    if(q?.classes)entry.classes=q.classes;
    if(entry.id===167)entry.aliases=["Oh Brother..."];
    if(entry.id===4002)entry.aliases=["The Eastern Kingdoms"];
    if(q?.zone)entry.zone=q.zone;
    if(/^Quest #\d+$/.test(entry.name)){
      entry.name=entry.name.replace("#","");
      entry.numberOnly=true;
    }
  }
  const ranks=[];
  for(const [id,{names,sources}] of seen.spell){
    if(recipes.has(id))continue;
    const rec=db.spells[id];
    const reference=[...names].find(validName);
    const name=rec?.name||reference||"Spell "+id;
    const entry={id,name,kind:"spell",numberOnly:true,lines:[...sources].filter(Boolean).slice(0,4)};
    if(reference&&reference!==name)entry.aliases=[reference];
    clientSpell(entry);
    if(id===1310706){
      entry.name="Mutilate";
      entry.currentId=399956;
      entry.lines=["This prerequisite has been retired. The icon shown is for the current Mutilate talent, spell #399956."];
    }
    if(!entry.lines.length&&baseSpell[id])entry.lines.push(baseSpell[id]);
    if(!entry.lines.length&&[196,197,198,199,200,201,202,227,264,266,1180,2567,5011,15590].includes(id)){
      entry.lines.push("Weapon proficiency · "+name+". Check your class trainer for availability.");
    }
    if(!entry.lines.length)entry.lines.push("The current client has no fixed effect text for this reference.");
    ranks.push(entry);
  }
  for(const entry of [...inventory.values(),...classes,...recipes.values(),...ranks]){
    const observations=(namespace(entry)==="item"?seen.item:seen.spell).get(entry.id);
    if(!observations)continue;
    for(const name of observations.names)if(validName(name)&&name!==entry.name&&keyName(entry.name)===keyName(name)){
      entry.aliases=distinct([...(entry.aliases||[]),name]);
    }
  }
  return [...inventory.values(),...quests.values(),...recipes.values(),...classes,...ranks,...tokenQuests(volumes)].map(artwork);
}
const keyName=key;
