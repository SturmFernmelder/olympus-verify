// Independent numeric observations. A source mention alone is never a recommendation.
import {tactics} from "./handbook-tactics361.js";
import {stops} from "./handbook-steps361-data.js";
import {rankIndex} from "./handbook-classes360-data.js";
import {formulas,products} from "./handbook-craft360-data.js";

const norm = s=>String(s).normalize("NFKD").toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
const price=n=>[n>=10000&&Math.floor(n/10000)+"g",n%10000>=100&&Math.floor(n/100)%100+"s",(n%100||!n)&&(n%100)+"c"].filter(Boolean).join(" ");
const reward=([name,id,n])=>(n===1?"":n+" × ")+name+" #"+id;
const actions={kill:"Objective credit for",object:"Interact with",item:"Collect"};
// The NPC identities behind battleground triggers are never attack targets.
// These are the objectives and brackets keyed by both local quest indexes.
const battleground={
  7081:"Assault a graveyard",7082:"Assault a graveyard",7101:"Capture a tower",7102:"Destroy the banner",
  7122:"Capture a mine",7124:"Capture a mine",
  ...Object.fromEntries([8105,8120,8166,8167,8168,8169,8170,8171].map(id=>[
    id,"Assault the mine, lumber mill, blacksmith and "+([8105,8166,8167,8168].includes(id)?"farm":"stable")+". Check for credit on each assault before rotating."
  ]))
};
const maxBracket={8166:49,8167:39,8168:29,8169:49,8170:39,8171:29};
const filler=new Set(["—","Follow the current objective text","Check quest log","See quest log","Read the active assignment"]);
function augmentTable(s,db) {
  const q=s.columns?.findIndex(v=>v==="Quest"||v==="Assignment")??-1;
  if(q<0)return s;
  const objective=s.columns.findIndex(v=>["Objective and route","Objectives","Target lead","Objective leads"].includes(v));
  const end=s.columns.findIndex(v=>["Finish","Return","Turn in","Handoff"].includes(v));
  if(objective<0||end<0)return s;
  let added=false,offers=false;
  const rows=s.rows.map(row=>{
    const m=String(row[q]).match(/#(\d+)\b/);
    if(!m||!db.quests[m[1]])return row;
    const label=norm(String(row[q]).split("#")[0]);
    if(label!==norm(db.quests[m[1]].name))return row;
    if(battleground[m[1]]) {
      const next=row.slice();
      next[objective]=battleground[m[1]];
      if(maxBracket[m[1]])next[q]+=" · Maximum level "+maxBracket[m[1]];
      added=true;
      return next;
    }
    if(!stops[m[1]])return row;
    const [objectives,choices,other]=stops[m[1]];
    const next=row.slice();
    const checks=objectives.filter(([,name])=>!name.includes("Credit Marker")).map(([action,name,n])=>actions[action]+" "+name+" × "+n);
    if(checks.length) {
      const path=row[objective];
      const leads=path.split(" • ").filter(lead=>!filler.has(lead)&&!objectives.some(([,name])=>norm(name)===norm(lead)));
      next[objective]=[...checks,...leads].join(" • ");
      added=true;
    }
    if(choices.length||other.length) {
      const rewards=[choices.length?"Choice pool · "+choices.map(reward).join(" / "):"",
        other.length?"Reward · "+other.map(reward).join(", "):""].filter(Boolean);
      next[end]=[row[end],...rewards].join(" • ");
      added=offers=true;
    }
    return next;
  });
  if(!added)return s;
  return {...s,rows,steps:[...s.steps,offers?
    "Before the hand-in, compare the choice pool with what you already wear. A slash separates alternatives. Your offer can have more choices or a different reward. Check your own objective tracker before leaving the area.":
    "Check each counter separately. If a quest needs an item, look for it in your bags and check the objective after looting. A group kill can give different progress to different players."]};
}

function studyRanks(g,refs) {
  const cls=(g.character_class||"").toLowerCase();
  const all=Object.hasOwn(rankIndex,cls)?rankIndex[cls]:null;
  if(!all||!refs.spell.size)return;
  const names=new Set([...refs.spell.values()].map(norm));
  const exact=new Set(all.filter(([,id])=>refs.spell.has(id)).map(x=>x[2]));
  const series=new Map();
  for(const [level,id,name,cost,gate] of all) {
    if(!name||(!exact.has(name)&&!names.has(norm(name))))continue;
    if(!series.has(name))series.set(name,[]);
    series.get(name).push({level,id,cost,gate});
  }
  const rows=[];
  for(const [name,list] of series) {
    const upgraded=list.sort((a,b)=>a.level-b.level||a.id-b.id);
    const byId=new Map(upgraded.map(r=>[r.id,r]));
    // Only pair directly dependent ranks. Sharing a name need not imply a chain.
    for(const r of upgraded){
      const tied=[...r.gate.matchAll(/(?:^|, )#(\d+)(?=, |$)/g)].map(m=>byId.get(+m[1])).filter(x=>x&&x.level<r.level);
      if(tied.length!==1)continue;
      const prior=tied[0];
      rows.push([name,"Level "+prior.level+" · #"+prior.id+" · "+price(prior.cost),
        "Level "+r.level+" · #"+r.id+" · "+price(r.cost),price(prior.cost+r.cost),r.gate]);
    }
  }
  if(!rows.length)return;
  rows.sort((a,b)=>parseInt(a[2].slice(6))-parseInt(b[2].slice(6))||a[0].localeCompare(b[0]));
  const [name,prev,next,total]=rows[0];
  return {title:"Which rank should I buy next?",steps:[
    "Find the ability in your spellbook, enable the lower ranks and match the earlier rank before travelling. The pairs cover abilities mentioned in this reference with a direct trainer prerequisite. A later rank can depend on a talent or another requirement.",
    "For "+name+", the earlier offer is "+prev+". The next is "+next+". Reserve "+total+" if you need both at list price. Subtract any rank you already know. This covers the pair only. A character starting from scratch may need other ranks first.",
    "After training, inspect the action bar and any rank-specific macros. Compare the cost and effect on the same target before replacing an intentionally low-cost version. For an interrupt, check whether the upgrade changes the lockout or only its damage."
  ],columns:["Ability","Earlier rank","Next rank","Both offers","Prerequisite"],rows};
}

const recipes=new Map(), byProduct=new Map();
for(const [trade,entries] of Object.entries(formulas))for(const row of entries){
  const [id]=row;
  if(recipes.has(id))continue;
  const record={trade,row};
  recipes.set(id,record);
  const output=products[id]?.[0];
  if(!output)continue;
  if(!byProduct.has(output))byProduct.set(output,[]);
  byProduct.get(output).push(record);
}
function workshop(refs){
  if(!refs.item.size&&!refs.spell.size)return;
  const rows=[], seen=new Set();
  const offers=[...[...refs.spell.keys()].map(id=>recipes.get(id)).filter(Boolean),
    ...[...refs.item.keys()].flatMap(id=>byProduct.get(id)||[])];
  for(const {trade,row} of offers){
    const [id,name,min,,,book,bill]=row;
    const output=products[id];
    if(!bill||!output?.[0]||seen.has(id))continue;

    if(!/^\d+ × /.test(bill))continue;
    seen.add(id);
    rows.push([output[2]+" #"+output[0],trade.replaceAll("-"," ")+(min>1?" · "+min:"")+" · "+name+" #"+id,
      bill,bill.replace(/(\d+) × /g,(_,n)=>(Number(n)*5)+" × "),book?"Teaching item #"+book:"Ask a trainer or check the profession journal"]);
  }
  if(!rows.length)return;
  rows.sort((a,b)=>a[1].localeCompare(b[1])||a[0].localeCompare(b[0]));
  const [output,,one,five]=rows[0];
  return {title:"Craft or buy the supplies?",steps:[
    "For "+output+", compare the price of one craft ("+one+") with the market cost of the actual yield. Five crafts take "+five+". Check the profession window for how many finished items each cast gives. Multiple recipes can produce the same item.",
    "For a group order, divide the quantity you still need by the lowest confirmed yield and round up. Multiply the one-cast column by that many crafts. Subtract bank stock, check the teaching item and ask your crafter about cooldowns before buying ingredients.",
    "These are recipes associated by spell or finished item ID. The profession field includes the skill when recorded above one. A missing field leaves the unlock requirement open."
  ],columns:["Finished item","Trade and spell","One craft","Five crafts","Learn it"],rows};
}

export function fieldSteps(g,detail,db,book) {
  const refs={item:new Map(),spell:new Map()};
  for(const [t,id,name] of detail?.games||[])if(Object.hasOwn(refs,t))refs[t].set(Number(id),name);
  for(const [name,t,id] of g.matches||[])if(Object.hasOwn(refs,t))refs[t].set(Number(id),name);
  const sections=book.sections.map(s=>augmentTable(s,db)),basis=book.basis.slice();
  if(sections.some((s,i)=>s!==book.sections[i]))basis.push("Objective counts and reward cross-checks · Forever Atlas, QuestieDB 1.1.6 and nom4d Database 1.2.0. The installed databases can omit alternatives and event objectives.");
  if(book.kind==="class"){
    const training=tactics(g,book);
    if(training.length) {
      sections.push(...training);
      basis.push("Training and starter skills · What’s Training? 11.4.11 via Forever Atlas. Compare active racials with your current tooltip.");
      if(training.length>1)basis.push("https://www.method.gg/wow-forever/all-new-racial-abilities-in-world-of-warcraft-forever");
    }
    const ranks=studyRanks(g,refs);
    if(ranks){sections.push(ranks);basis.push("Training pairs · What’s Training? 11.4.11 via Forever Atlas. Costs are before discounts.");}
  }
  if(["class","instance","equipment","world","collection"].includes(book.kind)){
    const craft=workshop(refs);
    if(craft){sections.push(craft);basis.push("Recipe and yield relationships · RecipeLedger 1.60.1.71091 via Forever Atlas with the December 8 material update. The five-craft quantities are Olympus calculations.","https://mobalytics.gg/wow-forever/guides/crafting-cost-changes");}
  }
  return {...book,sections,basis:[...new Set(basis)]};
}
