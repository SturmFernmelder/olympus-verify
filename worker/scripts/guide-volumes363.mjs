import {advice} from "../public/static/university/guide-language363.js";
// Compile member guides from Olympus-authored chapters and checked game data.
// Publisher pages are editorial inputs only. Nothing on the member path needs
// to download the directory or all 16 evidence files to read one topic.
import fs from "node:fs";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
import {fieldCatalog358 as walks} from "../public/static/field-guides358.js";
import {bookFor} from "../public/static/university/handbook360.js";
import {armory,equipment} from "../public/static/university/handbook-classes360-data.js";
import {instanceTopics,instanceSlug,instancePlan} from "../public/static/university/guide-instances363.js";
import {additionalRaces,tradeSlugs,tradePlan} from "../public/static/university/guide-trades363.js";
import {classPlan,currentClassStep} from "../public/static/university/guide-class363.js";

const folder=new URL("../public/static/university/",import.meta.url);
const read=f=>JSON.parse(fs.readFileSync(new URL(f+".json",folder),"utf8"));
const dir=new URL("volumes/",folder);
const index=read("index"),sources=read("library/guides");
const details=Object.assign({},...Array.from("0123456789abcdef",n=>read("library/details-"+n)));
const atlas=read("handbook-world360");
// Build .368: use the same client observations as the item cards before
// composing any current lookups. Crafted gear and token gear can share a name.
// The separate Classic archive retains its original levels.
const {items:observed}=JSON.parse(fs.readFileSync(new URL("guide-observed368.json",import.meta.url),"utf8"));
for(const [id,{name,ilvl,min,stats,speed,lines}] of Object.entries(observed)){
  const item=atlas.items[id];
  if(!item)continue;
  assert.equal(item.name,name,"Client item mismatch "+id);
  assert(Number.isInteger(ilvl)&&ilvl>0&&Number.isInteger(min)&&min>=0,"Invalid client levels "+id);
  Object.assign(item,{level:ilvl,min});
  for(const row of [equipment[id],armory[id]]){
    if(!row)continue;
    assert.equal(row[0],name,"Class equipment mismatch "+id);
    row[1]=min;
    // A fresh GearQuest import can reintroduce proc or rating conversions.
    // Rebuild these two weapons' fixed scores from the matching client IDs.
    if(id==="9379"||id==="18388"){
      const dps=stats.ITEM_MOD_DAMAGE_PER_SECOND_SHORT;
      const spd=Number(speed.match(/^Speed (\d+(?:\.\d+)?)$/)?.[1]);
      assert(Number.isFinite(dps)&&dps>0&&spd>0,"Invalid weapon data "+id);
      const fixed={dps:Number(dps.toFixed(2))};
      if(row===armory[id])fixed.spd=spd;
      if(id==="18388"){
        const hit=lines.find(s=>/^Equip: .*chance to hit with ranged weapons/i.test(s));
        const points=Number(hit?.match(/(\d+(?:\.\d+)?)%/)?.[1]);
        assert(points>0&&points<=100,"Missing ranged hit percentage "+id);
        fixed.rangedHit=points;
      }
      row[5]=fixed;
    }
  }
}
const topics=new Map(),aliases={},count={},files=new Map();
const key=t=>t.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f'’]/g,"").replace(/[^a-z0-9]+/g," ").trim();
const unique=list=>[...new Set(list.filter(Boolean))];
const supporting=new Set();
const bySlug=new Map(walks.map(w=>[w.slug,w]));
function register(topic){
  assert(/^(class|profession|race|dungeon|raid)\/[a-z-]+(?:\/[a-z-]+)?$/.test(topic.slug)&&!topics.has(topic.slug),topic.slug);
  const t={walks:[],keywords:[],...topic,kind:topic.slug.split("/")[0],inputs:[]};
  for(const slug of t.walks){
    const w=bySlug.get(slug);
    assert(w,slug);
    aliases[slug]??=t.slug;
    t.keywords.push(...w.tags);
  }
  topics.set(t.slug,t);
}
const career={
  tank:"Tank",healer:"Healer",melee:"Melee",caster:"Spell damage",ranged:"Ranged"
};
for(const entry of index.guides){
  if(!entry.file)continue;
  const data=read(entry.file.replace(/\.json$/,""));
  const slug=entry.kind+"/"+entry.id;
  const simple=walks.filter(w=>w.course===slug&&w.category!=="Classes");
  register({slug,title:entry.id==="skyborne"?"Skyborne":entry.name,summary:entry.id==="skyborne"?"Choose High Order or Windshaper, compare faction choices and start on Zephras Isle.":data.overview.lead,
    label:entry.kind==="class"?"Class overview":entry.type==="primary"?"Crafting":entry.type==="gathering"?"Gathering":entry.type==="secondary"?"Secondary profession":"Race",
    walks:simple.map(g=>g.slug)});
  for(const spec of entry.specs||[]){
    const title=spec.name+" "+entry.name;
    const sub=entry.id==="druid"&&spec.id==="feral-combat"?"feral druid":key(title);
    const list=walks.filter(g=>g.course===slug&&key(g.title).startsWith(sub));
    assert(list.length,title);
    register({slug:slug+"/"+spec.id,title,summary:list[0].summary,label:spec.roles.map(r=>career[r]||r).join(" · "),
      walks:list.map(g=>g.slug),keywords:[sub,...spec.roles]});
  }
}
for(const t of [...additionalRaces,...instanceTopics])register(t);
const classes=index.guides.filter(x=>x.kind==="class");
function classTargets(g){
  const c=classes.find(x=>x.name===g.character_class);
  if(!c)return [];
  const slug="class/"+c.id;
  const specs=(g.specialization||"").split(/\s*[|/]\s*/).map(s=>key(s.replace(/^Feral$/,"Feral Combat")));
  const matches=c.specs.filter(s=>specs.includes(key(s.name)));
  return matches.length?matches.map(s=>slug+"/"+s.id):[slug];
}
const starts=new Map(Object.entries({
  "Teldrassil":["night-elf"], "Dun Morogh":["dwarf","gnome"], "Elwynn Forest":["human"],
  "Tirisfal Glades":["undead"], "Mulgore":["tauren"], "Durotar":["orc","troll"], "Zephras Isle":["skyborne"]
}));
const trades=[...topics.keys()].filter(x=>x.startsWith("profession/"));
const races=[...topics.keys()].filter(x=>x.startsWith("race/"));
function sharedChapters(book){
  const first=book.sections[0]?.title||"";
  if(first.startsWith("Your first circuit in "))return (starts.get(first.slice("Your first circuit in ".length))||[]).map(x=>"race/"+x);
  if(first==="Undead in the field")return ["race/undead"];
  if(first==="Plan the two monastery wings")return ["dungeon/scarlet-monastery"];
  if(first==="Choose your starting point"&&book.sections.some(s=>s.title.includes("Mending Communications")))return ["raid/hyjal-summit"];
  if(first==="Racial toolkit")return races;
  if(["Pick a pair by the order you want to fill","Set up a camp with room to work","Check the trade camp before spending"].includes(first))return trades;
  return [];
}
const perSource=new Map();
for(const g of sources){
  const book=bookFor(g,details[g.id],atlas);
  const skill=classTargets(g);
  const path=new URL(g.url).pathname;
  const special=/lockpicking/.test(path)?"class/rogue":/comprehension/.test(path)?"class/mage":
    /guardians-of-hyjal-reputation/.test(path)?"raid/hyjal-summit":null;
  const where=unique([...(book.kind==="class"?skill:[]),...tradeSlugs(g),instanceSlug(g),special]);
  if(!where.length&&skill.length)where.push(...skill);
  const shared=!where.length;
  if(shared)where.push(...sharedChapters(book));
  // A generic world article is deliberately absent from the five shelves.
  // Keep the editorial data so existing records can still be rechecked.
  if(!where.length)continue;
  perSource.set(g.id,where);
  if(where.length===1||!shared)aliases[g.id]=where[0];
  for(const slug of where){
    assert(topics.has(slug),slug);
    const topic=topics.get(slug);
    if(!shared){topic.inputs.push({g,book}); continue;}
    // Retain shared instructions, but only the kits and offers of this trade
    // and the starter route for this race. Never combine unrelated itineraries.
    const sections=book.sections.filter(s=>{
      if(trades.includes(slug)&&/ (?:camp kits|offers)$/.test(s.title))return s.title.startsWith(topic.title+" ");
      if(races.includes(slug)&&s.title.includes(" • try the opening quests"))
        return starts.get(s.title.split(" • ")[0])?.includes(slug.slice(5));
      return true;
    });
    topic.inputs.push({g,book:{...book,sections}});

  }
}
// A class overview can have a mixture of chapters for all three roles.
// Put the specialist material in the same volume as its dedicated editions.
const branch=new Map(),classShared=new Map();
for(const entry of classes){
  const root="class/"+entry.id;
  const slots=entry.specs.map(s=>[s.name.replace("Feral Combat","Feral")+" "+entry.name,root+"/"+s.id]);
  branch.set(root,slots);
  for(const [,slug] of slots)classShared.set(slug,[]);
  for(const {book} of topics.get(root).inputs){
    for(const section of book.sections){
      const target=slots.find(([title])=>section.title.startsWith(title+" · "));
      if(target)classShared.get(target[1]).push(section);
    }
  }
}
function part(section,kind){
  const name=section.title;
  if(kind==="class"){
    if(/ · (healer|melee|tank|caster|ranged|damage|healing|bonus thresholds)$| · protect the set bonus/.test(name))return "Sets & tokens";
    if(/controls|mouseover|binding|interface|macros?|addon/i.test(name))return "Controls & macros";
    if(/ · (?:pre-raid|level 60) (?:upgrades|equipment|picks|acquisition|scoring|conditional)/i.test(name))return "Gear & rewards";
  }
  if(kind==="profession"&&/^Practice options/.test(name))return "Skill progression";
  if(kind==="raid"&&/crafts|supplies|^(?:Tailoring|Leatherworking|Alchemy|Engineering|Blacksmithing|Enchanting) · /.test(name))return "Raid preparation";
  if(kind==="raid"&&/compare (?:raid pieces|slots)/i.test(name))return "Gear & rewards";
  const title=key(section.title);
  if(section.columns?.includes("Before spending")||/compare with the olympus|reset path|talents|talent choices|points by level|tree points|builds?$|point budget|hybrid|trainer stops|talent split|transition from/.test(title))return "Talents & training";
  if(/macros?|interface|addon|bindings?|keybind/.test(title))return "Controls & macros";
  if(/battleground|pvp|honor|duel|arena/.test(title))return "PvP";
  if(/ingredient|craft or buy|consumable|enchants?|flask|elixirs?|potions?|food buff|supply|supplies|weapon oil/.test(title)&&kind==="class")return "Raid preparation";
  if(/level [2345]0|levels [12345]0|leveling|first ten levels/.test(title)&&kind==="class")return "Leveling";
  if(/tier 1|tier one|token|set bonus|armor [a-z]+ a standalone|battlegear/.test(title))return "Sets & tokens";
  if(/gear|equipment|loot|drops?|items?|acquisition|scoring|attributes|stat priorit|picks by slot|upgrade|conditional choices|sources around|compare two/.test(title))return "Gear & rewards";
  if(/quest|contacts?|attunement|named rewards|quest chain|unlock/.test(title))return "Quests";
  if(kind==="profession"){
    if(/trainer|teach|vendor|suppl|merchant|pattern/.test(title))return "Trainers & vendors";
    if(section.rows||/recipe|material|ingredient|craft|plans/.test(title))return "Recipes & materials";
    return "Skill progression";
  }
  if(kind==="dungeon"||kind==="raid"){
    if(/first successful casts/.test(title))return "Recorded timings";
    if(/route|before|where to begin|entrance|which wing|entry|level range|travel/.test(title))return "Route";
    return "Encounters";
  }
  if(kind==="race")return "Racials & choices";
  if(/spell|ability|abilities|train|rank|cost|race choices|before you/.test(title))return "Abilities";
  return "Combat";
}
// Merge identical prose and rows. Keep separate complete talent orders:
// two legal 31/8/12 grids need not contain the same invested ranks.
const talentPath=s=>/Before spending|Change in ranks|Points added|Rank after/.test((s.columns||[]).join("|"))||
  /^(?:Rebuild the visible|Reset path|Compare with the Olympus|Trainer visits for|Trainer stops)/i.test(s.title);
function readable(s){
  return s.replace("The initial talent panel on the linked Mobalytics page showed ","This alternative invests ")
    .replace("The publisher appendix describes the earlier directory entry. ","")
    .replace("The link selects the level 51–60 walkthrough. The talent panel stays on the level 1–30 option.","The early route uses a level 30 budget.")
    .replace("The selected tab controls the Horde leveling route. The talent panel stays on the level 1–40 dungeon option.","The Horde dungeon route uses a level 40 budget.")
    .replace("The link opened the default talent panel. Its selected tab did not match the requested option.","This loadout was recorded without a confirmed variant.")
    .replace("For a reset, follow the complete alternative order in the next chapter.","For a reset, use the full reset path for that tree.")
    .replace("The original publisher page now returns an archive notice.","This build uses an archive snapshot.")
    .replace("the publisher grid","an earlier allocation")
    .replace("this link","this allocation");
}
// Union the named loadouts for a talent. “Outside these presets” was true
// for one edition only and is misleading once another path spends a rank.
function reconcile(s){
  if(s.columns?.[3]==="Olympus allocations by level"){
    const byTalent=new Map();
    for(const row of s.rows){
      const id=JSON.stringify([...row.slice(0,3),row[4]]);
      if(!byTalent.has(id))byTalent.set(id,{row,uses:new Set()});
      const uses=byTalent.get(id).uses;
      for(const plan of row[3].split(" / "))if(plan!=="Outside these presets")uses.add(plan);
    }
    s.rows=Array.from(byTalent.values(),({row,uses})=>[...row.slice(0,3),[...uses].join(" / ")||"Outside these presets",row[4]]);
  }
  if(!s.rows&&s.steps.length>=8){
    // A long recipe or equipment list is easier to scan as a searchable
    // table. Keep every amount and exact item ID as part of the row.
    const gear=s.steps.filter(x=>x.includes(" — ")&&x.includes("(#"));
    const recipes=s.steps.filter(x=>/ · skill \d+/.test(x));
    const swaps=s.steps.filter(x=>x.includes(" · switching from "));
    const list=[gear,recipes,swaps].find(items=>items.length>=6&&items.length>=s.steps.length-4);
    if(list){
      const separator=list===gear?" — ":" · ";
      s.columns=list===recipes?["Recipe","Requirements and materials"]:["Slot",list===gear?"Choices and alternatives":"Change in recorded stats"];
      s.rows=list.map(x=>[x.slice(0,x.indexOf(separator)),x.slice(x.indexOf(separator)+separator.length)]);
      s.steps=s.steps.filter(x=>!list.includes(x));
    }
  }
  return s;
}
function compile(t){
  const converted=new Map(),seen=new Set(),limits=new Set(),serial=new Map();
  const [kind,cls,spec]=t.slug.split("/");
  const clean=s=>advice(currentClassStep(t.slug,readable(s)));
  function add(s,group,context=""){
    if(s.columns?.includes("Before spending")&&spec){
      const spent=new Map();
      for(const [lowHigh,tree] of s.rows){
        const [lo,hi=lo]=lowHigh.split("–").map(Number);
        spent.set(tree,(spent.get(tree)||0)+hi-lo+1);
      }
      const highest=[...spent].sort((a,b)=>b[1]-a[1])[0][0];
      const primary=spec==="feral-combat"?"feral":key(spec);
      if(!key(highest).startsWith(primary)){
        s={...s,title:s.title+" · "+highest+" alternative",steps:[
          "This comparison invests most heavily in "+highest+". Use it to understand a different role or leveling path. For "+t.title+", follow the walkthrough and its own point order.",
          ...s.steps.filter(text=>!text.startsWith("Pick this route"))]};
      }
    }
    const atomic=talentPath(s);
    const columns=s.columns||[];
    let title=s.title.replace(/^Rebuild the visible (.+) allocation$/,"Alternative build · $1");
    if(s.rows&&/scoring worksheet$/.test(title))title=title.replace(/(level \d+|pre-raid) scoring/,"equipment scoring");
    const signature=JSON.stringify([title,columns,atomic||title.endsWith("scoring worksheet")?s.rows:null,context]);
    let entry=converted.get(signature);
    if(!entry){
      entry={title,group,steps:[],...(s.rows?{columns,rows:[]}:{}),used:new Set()};
      converted.set(signature,entry);
    }
    for(const text of s.steps){
      if(text.startsWith("On 14 December 2026 the selected talent tab"))continue;
      const step=clean(text)
        .replace(/^The reference also mentions \d+ item IDs? in this candidate pool\. /,"")
        .replace("Example from the first scored row.","Worked example.")
        .replace(/^The directory lists \d+ Forever client entries and \d+ Classic entries here\. /,"")
        .replace(/^Before leaving an area, compare the turn-in with the next pickup\. When they coincide, finish the conversation and reopen the quest window\. Keep a travel option in reserve for /,"Plan your return to ").replace("Map #229 · 5 listed player slots","Map #229 · lower and upper routes share this map. The five listed slots describe the lower route. Check the upper raid group separately");
      const hash=atomic||s.rows?signature+step:step;
      if(!seen.has(hash)){
        entry.steps.push(step);
        seen.add(hash);
      }
    }
    for(const row of s.rows||[]){
      const cells=row.map(v=>typeof v==="string"?clean(v):v);
      if(columns[0]==="Raid gear"&&columns[4]==="Scope"&&cells[4]==="This encounter")cells[4]="Named encounter";
      const hash=JSON.stringify(cells);
      if(!entry.used.has(hash)){
        entry.rows.push(cells);
        entry.used.add(hash);
      }
    }
  }
  const extra=kind==="class"?classPlan(t.slug):kind==="profession"||kind==="race"?tradePlan(t.slug):instancePlan(t.slug);
  const first=kind==="class"||kind==="race";
  if(first)for(const s of extra)add(s,"Walkthrough");
  for(const slug of t.walks){
    const w=bySlug.get(slug);
    for(const section of w.sections){
      add(t.walks.length>1?{...section,title:w.title+" · "+section.title}:section,"Walkthrough");
    }
  }
  if(!first)for(const s of extra)add(s,"Walkthrough");
  const more=kind==="class"&&!spec?["compare-two-builds-or-equipment-sets","share-a-reproducible-build"]:
    kind==="profession"?["choose-and-level-your-professions","camping-with-your-party","merchants-favor-and-crate-orders"]:
    kind==="race"?["your-first-character-in-forever","navigate-quests-maps-and-database-records"]:
    kind==="raid"?["join-your-first-olympus-raid","read-a-combat-log-after-a-wipe","plan-gear-upgrades-without-chasing-a-single-list"]:[];
  for(const slug of more){
    supporting.add(slug);
    for(const s of bySlug.get(slug).sections)add(s,"Field notes");
  }
  const siblings=spec?classes.find(c=>c.id===cls).specs.filter(s=>s.id!==spec).map(s=>s.name.replace("Feral Combat","Feral")+" "+t.title.split(" ").at(-1)):[];
  const builds=new Map();
  for(const {book} of t.inputs){
    const wing=kind==="dungeon"&&t.walks.length>1&&!book.title.includes(" / ")?t.walks.map(x=>bySlug.get(x).title).find(name=>book.title.startsWith(name)):null;
    if(book.gap)limits.add(clean(book.gap));
    let context="";
    for(const s of book.sections){
      if(s.columns?.includes("Before spending")){
        const shape=JSON.stringify(s.rows);
        if(!builds.has(shape))builds.set(shape,builds.size+1);
        context="Build "+builds.get(shape);
      }else if(!s.title.startsWith("Compare with the Olympus"))context="";
      if(siblings.some(other=>s.title.startsWith(other+" · ")&&!s.title.includes(t.title)))continue;
      if(!spec&&branch.get(t.slug)?.some(([label])=>s.title.startsWith(label+" · ")))continue;
      if(s.title.includes("transition from")&&siblings.some(other=>[" raid "," pvp "].some(mode=>
        s.title.toLowerCase().startsWith(other.slice(0,other.lastIndexOf(" ")).toLowerCase()+mode))))continue;
      const item=context?{...s,title:s.title.startsWith("Rebuild the visible")?context+" · "+s.title.replace(/^Rebuild the visible (.+) allocation$/,"$1"):context+" · "+s.title}:wing&&!s.title.includes(wing)&&!s.rows?{...s,title:wing+" · "+s.title}:s;
      add(item,part(s,kind),context);
    }
  }
  for(const s of classShared.get(t.slug)||[])add(s,part(s,kind));
  const sections=[],tables=new Map(),tiers=new Map();
  for(const {used,...entry} of converted.values()){
    if(!entry.steps.length&&!entry.rows?.length)continue;
    reconcile(entry);
    const tier=entry.title.replace(/ · (?:level 60|pre-raid) /," · level 60 pre-raid ");
    if(tier!==entry.title){
      const match=JSON.stringify([entry.group,tier,entry.steps,entry.columns,entry.rows]);
      if(tiers.has(match)){tiers.get(match).title=tier;continue;}
      tiers.set(match,entry);
    }
    if(entry.rows?.length){
      const same=JSON.stringify([entry.columns,entry.rows]);
      const existing=tables.get(same);
      if(existing&&/^(?:While leveling|Plan a group run) · sources around level /.test(entry.title)&&
          existing.title.split(" · ").at(-1)===entry.title.split(" · ").at(-1)){
        existing.title="Group runs while leveling · "+entry.title.split(" · ").at(-1);
        existing.steps=unique([...existing.steps,...entry.steps]);
        continue;
      }
      if(existing&&existing.group===entry.group&&
        (/Olympus hybrid|scoring worksheet|talent choices|Reset path/.test(entry.title)||existing.title===entry.title)){
        existing.steps=unique([...existing.steps,...entry.steps]);
        continue;
      }
      tables.set(same,entry);
    }
    const n=(serial.get(entry.title)||0)+1;
    serial.set(entry.title,n);
    if(n>1)entry.title+=" · "+n;
    sections.push(entry);
  }
  // Present leveling milestones in player order, independently of the source order.
  const level=s=>Number(s.title.match(/level (\d+)/i)?.[1]||0);
  const stages=sections.filter(s=>s.group==="Leveling").sort((a,b)=>level(a)-level(b));
  return {slug:t.slug,limits:[...limits],sections:[...sections.filter(s=>s.group!=="Leveling"),...stages]};
}
for(const topic of topics.values()){
  const compiled=compile(topic);
  if(topic.slug==="raid/hyjal-summit"){
    const row=(id,tip)=>{
      const item=observed[id];
      return [item.name+" #"+id,String(item.min),tip];
    };
    compiled.sections.push({
      title:"Compare gear effects before a pull",group:"Gear & rewards",
      steps:["Use these examples to read your equipment. Check what stays active, what needs a hit and what you must activate yourself. These are comparison pieces from across the game."],
      columns:["Item","Required level","What to count"],
      rows:[
        row(5608,"Count 12 Stamina and up to 13 spell damage and healing."),
        row(9379,"A hit can grant 2% parry for 9 seconds. Leave this proc out of your standing avoidance."),
        row(19059,"The five points of resistance apply only to Shadow damage."),
        row(18388,"Count 1% hit for ranged attacks. Shatter deals triple damage only against the listed creature types."),
        row(18537,"Count 30 attack power, doubled against Mechanical units. The disarm requires activation and a melee hit."),
        row(21563,"Compare 1% critical strike and 5 magical resistance penetration separately."),
        row(266153,"Count up to 176 healing and 58 spell damage. The wisp can finish its heal early below 20% health.")
      ]
    });
    const crafted=Object.entries(observed).filter(([,item])=>item.lines.includes("Crafted"));
    compiled.sections.push({
      title:"Artisan’s Tier by class and set",group:"Gear & rewards",
      steps:["You can equip one Artisan’s Tier piece at a time. Check the set name and your current pieces before placing an order. A pattern teaches the recipe. Inspect the finished item below for its own stats and set bonuses."],
      columns:["Class","Set","Slot","Finished item"],
      rows:crafted.map(([id,item])=>{
        const set=item.lines.findIndex(line=>line.startsWith("(2) Set:"));
        assert(set>0&&item.lines.includes("Unique-Equipped: Artisan's Tier (1)"));
        return [item.lines.find(t=>t.startsWith("Classes: ")).slice(9),item.lines[set-1],item.slot,item.name+" #"+id];
      }).sort((a,b)=>a.join().localeCompare(b.join(),"en"))
    });
  }
  const file=topic.slug.replaceAll("/","-");
  assert(!files.has(file));
  assert(compiled.sections.length||index.guides.some(g=>g.kind+"/"+g.id===topic.slug),topic.slug);
  const names=new Set();
  assert(compiled.sections.some(s=>s.group==="Walkthrough"),topic.slug);
  for(const s of compiled.sections){
    // Current enUS QuestCache and the matching faction hand-ins. Apply
    // only to the cited quest, never to similarly named people or areas.
    if(s.columns?.includes("Quest"))for(const row of s.rows){
      const i=s.columns.indexOf("Quest");
      row[i]=row[i].replace("The Great Fras Siabi #5214","The Great Ezra Grimm #5214")
        .replace("Darkspear's Standard Care Package · #98914","Theramore Standard Care Package · #98914")
        .replace("Darkspear's Advanced Care Package · #98915","Theramore Advanced Care Package · #98915");
    }
    const tag=topic.slug+" "+s.title;
    assert(s.title&&!names.has(s.title)&&s.group&&(s.steps.length||s.rows?.length),tag);
    names.add(s.title);
    if(s.rows)assert(s.rows.every(row=>row.length===s.columns.length),tag);
    assert(!/https?:\/\//i.test(JSON.stringify(s)),tag);
  }
  files.set(file,compiled);
  count[topic.kind]=(count[topic.kind]||0)+1;
}
function save(file,value){
  const target=new URL(file+".json",dir);
  const body=JSON.stringify(value)+"\n";
  if(process.argv.includes("--write"))fs.writeFileSync(target,body);
  else assert(fs.existsSync(target)&&fs.readFileSync(target,"utf8")===body,"Regenerate "+fileURLToPath(target));
}
if(process.argv.includes("--write"))fs.mkdirSync(dir,{recursive:true});
for(const [file,value] of files)save(file,value);
const catalog=Array.from(topics.values(),({slug,title,summary,label,kind,keywords})=>({
  slug,title,summary,label:label||({race:"Race",dungeon:"Dungeon",raid:"Raid"})[kind],kind,keywords:unique(keywords)
}));
assert.equal(new Set(catalog.map(x=>key(x.title))).size,catalog.length);
assert(Object.values(aliases).every(x=>topics.has(x)));
assert(walks.every(w=>aliases[w.slug]||supporting.has(w.slug)),"Orphaned Olympus walkthrough");
save("catalog",catalog);
save("aliases",aliases);
if(process.argv.includes("--audit")){
  console.log("Not in these topics",Object.entries(Object.groupBy(sources.filter(g=>!perSource.has(g.id)),g=>g.character_class||g.content_type)).map(([k,v])=>[k,v.length]).sort((a,b)=>b[1]-a[1]).slice(0,25));
  console.log("Walkthroughs",walks.length-supporting.size,"dedicated,",supporting.size,"as shared field notes");
}
console.log("Guide volumes",count,"source rows routed",perSource.size,"of",sources.length);
