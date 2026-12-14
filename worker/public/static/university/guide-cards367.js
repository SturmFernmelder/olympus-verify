import {label} from "./guide-labels367.js";

const types={item:"Item",spell:"Spell",talent:"Talent",quest:"Quest",recipe:"Recipe"};
const qualities=["Poor","Common","Uncommon","Rare","Epic","Legendary","Artifact","Heirloom"];
const sheet=slot=>"/static/wow/guide-icons366/"+Math.floor(slot/256)+".webp";
export const usable=e=>e&&Object.hasOwn(types,e.kind)&&typeof e.name==="string"&&
  Number.isSafeInteger(e.sprite)&&e.sprite>=0&&Array.isArray(e.lines)&&e.lines.length;
export const attributes=e=>({"data-kind":e.kind,"data-quality":e.quality});

// A single inline sprite per term, including a full named fallback for what
// used to be an isolated number. Equal names need not have equal icons.
export function decorate(term,entry,sheets){
  const choices=entry.variants||[entry],first=choices[0];
  const other=choices.find(e=>e.sprite!==first.sprite);
  if(other){
    term.classList.add("volChoices");
    term.style.setProperty("--vol-other",sheets(other.sprite));
    term.style.setProperty("--vol-pos2",(other.sprite%16)*100/15+"% "+(Math.floor(other.sprite/16)%16)*100/15+"%");
  }
  const slot=first.sprite;
  term.style.setProperty("--vol-art",sheets(slot));
  term.style.setProperty("--vol-pos",(slot%16)*100/15+"% "+(Math.floor(slot/16)%16)*100/15+"%");
}
function image(h,e,sheets){
  const slot=e.sprite;
  const img=h("img",sheets?{alt:""}:{src:sheet(slot),alt:""});
  if(sheets)sheets(slot,img);
  img.style.left=-(slot%16)*100+"%";
  img.style.top=-(Math.floor(slot/16)%16)*100+"%";
  return h("span",{class:"volGameIcon","aria-hidden":"true"},img);
}

// Related ranks are distinct even when names, and sometimes textures, match.
// Resolve secondary references only in their known type, not by number alone.
export function cardRenderer(h,entries,sheets){
  const index=new Map();
  for(const e of entries)if(e.id)index.set((e.entity||(e.kind==="talent"?"spell":e.kind==="recipe"?"item":e.kind))+e.id,e);
  function clean(line,e){
    // Never guess an item's identity from a quest or monster with the same ID.
    // Keep related technical references in the optional inspection view.
    if(/^Later ranks · #/.test(line)){
      const n=line.match(/#\d+/g).length;
      return n===1?"1 later rank":n+" later ranks";
    }
    return line.replace(/ · Spell #\d+\b/g,"").replace(/ · No extra gate listed$/,"")
      .replace(/\s*\(#[0-9]+\)/g,"")
      .replace(/(?:,\s*spell #\d+)(?=\.$)/,"")
      .replace(/\s*#(\d+)\b/g,(whole,id,offset,source)=>{
        const before=source.slice(0,offset);
        if(/Secret Note$/i.test(before))return whole;
        if(/^(?:Retired t|T)eaching item$/.test(before)){
          const recipe=index.get("item"+id);
          return recipe?" · "+label(recipe):before.startsWith("Retired")?"":" required";
        }
        if(/^Level \d+ · /.test(source)&&/ ·$|,$|talent$/.test(before)){
          const prior=index.get("spell"+id);
          return " "+(prior?label(prior)+(prior.subtitle?.match(/Rank \d+/)?.[0]?" ("+prior.subtitle.match(/Rank \d+/)[0]+")":""):"prerequisite");
        }
        if(/^(Previous|Next|Earlier|Check next) ·/.test(source)&&/ ·$|,$| or$/.test(before)){
          const linked=index.get("quest"+id);
          return " "+(linked?label(linked):"Untitled quest");
        }
        return "";
      }).replace(/ · (?=· |$)/g," ").replace(/ ·$/,"").replace(/\s+([,.)])/g,"$1").trim();
  }
  function contents(e){
    const gear=e.gear;
    const name=label(e);
    const kind=e.kind==="recipe"?(e.entity==="spell"?"Crafting spell":"Teaching item"):types[e.kind];
    const rank=e.subtitle?.match(/\bRank \d+(?:\/\d+)?/)?.[0];
    const tag=gear?qualities[e.quality]:e.kind==="quest"?"Quest":rank||kind;
    const head=h("div",{class:"volTipTop",...attributes(e),"data-record":e.id},
      image(h,e,sheets),h("div",null,h("strong",{text:name}),
        h("small",null,tag||kind,e.id?h("span",{class:"volId",text:" · #"+e.id}):null)));
    const body=[],notes=[],seen=new Set();
    function line(t,cls="",right=""){
      if(!t||seen.has(t))return;
      seen.add(t);
      body.push(h("p",{class:cls+(right?" volPair":"")},t,right?h("span",{text:right}):null));
    }
    const info=e.subtitle||"";
    const facts=e.lines.find(l=>l.startsWith("Base · "));
    if(gear){
      if(gear.level>0)line("Item Level "+gear.level,"volGold");
      if(gear.crafted)line("Crafted","volGold");
      line(gear.bind);
      line(gear.unique);
      line(gear.slot||gear.type,"",gear.slot&&gear.type);
      const stats=gear.stats||[];
      for(const stat of stats)if(!/^Equip:|^Use:|^Chance on hit:/i.test(stat)){
        line(stat,"",/ Damage$/i.test(stat)?gear.speed:"");
      }
      if(gear.speed&&!stats.some(t=>/ Damage$/i.test(t)))line(gear.speed);
      if(gear.classes)line("Classes: "+gear.classes);
      if(gear.min>0)line("Requires Level "+gear.min);
      const supplemental=info.split(" · ").filter(t=>t&&!/^(?:Item level|Requires level)/i.test(t)&&
        !(gear.slot&&/Item level|Requires level/i.test(info)&&t===info.split(" · ")[0]&&!/^Guide level/.test(t)));
      for(const t of supplemental)line(clean(t,e),"volDetail");
      for(const stat of stats)if(/^Equip:|^Use:|^Chance on hit:/i.test(stat))line(stat,"volEffect");
      if(gear.set){
        line(gear.set[0],"volGold");
        for(const bonus of gear.set.slice(1))line(bonus,"volDetail");
      }
    }else if(info){
      for(const t of info.split(" · ").filter(x=>x!==rank)){
        if(/^Item level /i.test(t))line(t,"volGold");
        else if(/^Requires level/i.test(t))line(t);
      }
      const other=info.split(" · ").filter(x=>x!==rank&&!/^(?:Item level|Requires level) \d+$/i.test(x)).join(" · ");
      if(other)line(clean(other,e),"volDetail");
    }
    const ability=["talent","spell"].includes(e.kind)||e.entity==="spell";
    const timing=ability&&e.lines.find(t=>/^(?:\d+%? (?:of base mana|Mana|Rage|Energy)|\d+ yd range|Instant|Melee range|[\d.]+ sec cast)(?: ·|$)/i.test(t));
    if(ability){
      const costs=(timing||facts?.slice(7)||"").split(" · ").filter(Boolean);
      const take=re=>{const at=costs.findIndex(x=>re.test(x));return at<0?"":costs.splice(at,1)[0];};
      const cost=take(/Mana|Energy|Rage|Focus/i),range=take(/range/i);
      const cast=take(/instant|cast|channel/i),cd=take(/cooldown/i);
      line(cost||range,"",cost?range:"");
      line(cast||cd,"",cast?cd:"");
      for(const t of costs)line(t);
    }
    for(const t of e.lines){
      if(t===timing||t===facts&&ability&&!timing)continue;
      const s=clean(t,e);
      if(!s||gear&&(/^(?:Requires level|Item level) \d+(?: · (?:Item level|Requires level) \d+)?$/i.test(s)||s===info))continue;
      if(/^(?:Equip:|Use:|Chance on hit:)/i.test(s))line(s,"volEffect");
      else if(/^(?:Requires |Classes:|Makes |Teaches )/i.test(s))line(s);
      else if(/^(?:Trainer listings|Related talents|Base · |Guide label|Later ranks|L\d+ · |Used in |Journal · )/.test(s)||
        (gear&&!/^(?:Retired |Marked as )/.test(s)))notes.push(s);
      else line(s,/^(?:Start|Turn in|Earlier|Check next) ·/.test(s)?"":"volGold");
    }
    if(/^(Untitled|Unidentified)/.test(name))line("The name is unavailable in this build.","volDetail");
    for(const t of notes)line(t,"volNoteLine");
    const refs=[...new Set([info,...e.lines].flatMap(t=>t.match(/(?<!Secret Note )#\d+\b/gi)||[]))];
    if(refs.length)line("Related IDs · "+refs.join(", "),"volId volNoteLine");
    return h("section",{class:"volCardBody"},head,...body);
  }
  return entry=>(entry.variants||[entry]).map(contents);
}
