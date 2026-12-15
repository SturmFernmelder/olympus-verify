import {numbers,cellContext,nameScope} from "./guide-context366.js";
// The compiler and browser share the same longest-name matcher. Numeric
// identifiers only disambiguate a matching name, never an unrelated ID.
const normalize=text=>text.toLowerCase().replace(/[’‘]/g,"'").replace(/[‑‐]/g,"-");
const words=/[\p{L}\p{N}]+(?:['’‘‑‐-][\p{L}\p{N}]+)*/gu;
const generic=/^(?:and|the|this|that|it|you|to|for|a|first|next|run|one|two|water|add|stop|chain|slow|food|hit|block|return|strength|light|experience|intellect|armor|agility|spirit|stamina|focus|damage|defense|energy|power|rage|haste|blood|shadow|frost|fire|arcane|holy|balance|discipline|marksman|level|attack|restoration|protection|arms|survival|fury|healing|combat|mana|health|gold|silver|copper|iron|cloth|leather|mail|plate|melee|healer|weapon|fishing|cooking|skinning|herbalism|mining|tailoring|engineering|alchemy|enchanting|first aid|blacksmithing|leatherworking)$/i;
// Capitalized modifiers can turn a name into an entirely different object.
// Allow common sentence openers, but never peel a smaller item out of a
// proper noun such as Major Healing Potion or a place like Dire Maul.
const actions=new Set(("a an the your each at if when while on use cast casting get learn before after apply take bring then visit open train compare turn save hold check start give pick clear leave run find equip put complete buy deliver finish choose read from have kill practice drop try make with for farm wait combine swap spend craft budget collect set grab hand test return go stop plan pull add refresh loot reserve accept target avoid press trade pair stack bind gather keep move mark recover reach unlock do what where without aim delay requires repeated sustained maintain fire build watch track fit trace search five coordinate work renew inspect eat locate time establish pack wear expect prioritize heal activate alternate place drink").split(" "));
function standalone(text,from,to,entry,field){
  if(!field&&entry.kind==="quest"&&(!entry.identified||!entry.name.includes(" ")))return false;
  const title=text.slice(from,to);
  if(title[0]!==entry.name[0]&&title[0]!==entry.name.replace(/^"/,"")[0]&&!entry.aliases?.some(a=>a[0]===title[0]))return false;
  const next=text.slice(to,to+65);
  if(/^\s+\p{Lu}/u.test(next))return false;
  const before=text.slice(Math.max(0,from-54),from);
  const prior=before.match(/([\p{Lu}][\p{L}’'-]*)\s+$/u)?.[1];
  if(prior&&!actions.has(prior.toLowerCase())&&!/^(?:Mentions|Begin|Map|Sustained|Long|Display)$/.test(prior)&&
    !(entry.encounter&&/[’']s$/.test(prior)))return false;
  if(title==="Blizzard"&&/^\s+(?:asks|gives|announced|reduced|only|has|publishes|or reviewed|frames|means)\b/i.test(next))return false;
  if(entry.kind==="quest"){
    if(normalize(title)!==normalize(entry.name).replace(/^"/,"")&&!entry.aliases?.some(a=>normalize(a)===normalize(title)))return false;
    if(/\b(?:defeat|kill|talk to|speak to|turn in to|from the body of)\s+$/i.test(before)||/^\s*·[^·]*\(\d+(?:\.\d+)?,/.test(next))return false;
    if(!field&&(/\bLook for .+ from $/.test(before)||!before&&/^ — /.test(next)))return false;
  }
  return true;
}
export const namespace=e=>e.entity||(e.kind==="recipe"?"item":e.kind==="talent"?"spell":e.kind);
function same(entry,kind){
  if(!kind)return true;
  if(kind==="pet")return entry.pet;
  if(kind==="racial")return entry.race;
  if(kind==="craft")return entry.kind==="recipe"&&namespace(entry)==="spell";
  if(kind==="talent")return entry.kind==="talent";
  return namespace(entry)===kind;
}
function choose(options,ctx){
  const turnIn=ctx.first==="Slot"&&ctx.col==="Quest"&&ctx.row;
  let selected=options.filter(e=>(!e.numberOnly||e.encounter&&ctx.prose)&&(turnIn?e.token===ctx.row[1]:!e.token));
  if(ctx.first==="Character"&&ctx.row)selected=selected.filter(e=>!e.race||e.race===ctx.row[0]);
  if(ctx.first==="Family"&&ctx.col==="Ability")selected=selected.filter(e=>e.pet);
  const levelTen=ctx.col==="Level 10 leads"||ctx.col==="Level 10 and quests";
  if(selected.some(e=>e.atTen)&&levelTen)selected=selected.filter(e=>e.atTen);
  else if(selected.some(e=>!e.atTen))selected=selected.filter(e=>!e.atTen);
  if(selected.length>1&&ctx.row&&selected.every(e=>e.kind==="quest")){
    const here=selected.filter(e=>e.zone&&ctx.row.some(c=>c===e.zone||String(c).endsWith(" in "+e.zone)));
    if(here.length)selected=here;
    if(selected.some(e=>e.classes)&&ctx.col==="Source")selected=selected.filter(e=>e.classes);
    const group=ctx.row[0];
    if(group==="Alliance"||group==="Horde"){
      const faction=selected.filter(e=>e.subtitle?.startsWith(group));
      if(faction.length)selected=faction;
    }
  }
  if(selected.length<2)return selected;
  const local=selected.filter(e=>e.identified);
  if(local.length)return local;
  return selected;
}
function combined(options){
  // A homonym is not a canonical ID. Show the actual choices, with each
  // identity and its own icon, rather than silently choosing by file order.
  return {name:options[0].name,kind:options[0].kind,variants:options};
}
// Writ, design and scroll tables shorten the label, e.g. "Imbue Lesser
// Flame" for "Scroll of Imbue Lesser Flame". Match only the name in that
// numbered field. Never publish these aliases throughout the dictionary,
// where they could replace a product, a spell or a different quest.
function numberedLabel(ctx,text,n){
  const c=ctx.col;
  if(c==="Scroll"||c==="Design and teaching item"||c==="Archived item"||
     c==="Writ and quest"&&n.kind==="quest"||c==="Quest"&&text.startsWith("<NYI>")){
    const label=text.slice(0,n.from).replace(/\s*(?:·\s*)?$/,"");
    if(!label.includes("#")&&label.length)return label.length;
  }
  return 0;
}
export function matcher(entries,collect=false){
  const buckets=new Map(),index=new Map();
  for(const e of entries){
    if(e.id){
      const token=namespace(e)+":"+e.id;
      if(!index.has(token))index.set(token,e);
    }
    for(const title of [e.name,...(e.aliases||[])]){
      if(!title||title.length<3)continue;
      const name=normalize(title).replace(/^"/,"");
      const first=name.match(words)?.[0];
      if(!first||!name.startsWith(first))continue;
      if(!buckets.has(first))buckets.set(first,new Map());
      const names=buckets.get(first);
      if(!names.has(name))names.set(name,[]);
      if(!names.get(name).includes(e))names.get(name).push(e);
    }
  }
  for(const [key,values] of buckets)buckets.set(key,[...values].sort((a,b)=>b[0].length-a[0].length));
  return function scan(text,emit,ctx={}){
    const input=normalize(text);
    if(input.length!==text.length)return;
    const numbered=numbers(text,ctx);
    const hits=[];
    let through=0;
    for(const m of input.matchAll(words)){
      if(m.index<through)continue;
      const choices=buckets.get(m[0]);
      if(!choices)continue;
      for(const [name,options] of choices){
        if(!input.startsWith(name,m.index))continue;
        const end=m.index+name.length;
        if(/[\p{L}\p{N}]/u.test(input[end]||""))continue;
        through=end;
        const suffix=input.slice(end,end+40);
        const id=suffix.match(/^\s*(?:[·(,]\s*)?(?:(?:spell|item|quest|talent)\s+)?#(\d+)\b/);
        const prior=text.slice(0,m.index);
        const intended=nameScope(ctx,prior,suffix);
        if(intended==="ignore"&&!id)break;
        const ref=id&&numbered.find(n=>n.from===end+id[0].indexOf("#"));
        if(ctx.kind==="ignore")break;
        let pool=options.filter(e=>!e.block);
        if(id){
          pool=pool.filter(e=>e.id===Number(id[1])&&same(e,ref?.kind||intended));
        }else{
          const direct=pool.filter(e=>same(e,intended));
          if(direct.length||intended)pool=direct;
          if(!intended){
            pool=pool.filter(e=>!e.race||ctx.prose&&(
              name.includes(" ")||text.includes(e.race)||e.homeRace||
              /^(?:eureka!|ruthless|plainsrunning|skysight|stoneform|shadowmeld|cannibalize)$/.test(name)
            )||ctx.row?.[0]?.endsWith(e.race));
            // Products and crafting actions share a name. Prefer the
            // finished item in ordinary prose, the spell in recipe fields.
            if(pool.some(e=>e.kind==="item"))pool=pool.filter(e=>!(e.kind==="recipe"&&e.entity==="spell"));
            if(pool.some(e=>(e.kind==="spell"||e.kind==="talent")&&!e.numberOnly))pool=pool.filter(e=>e.kind!=="recipe");
          }
          const hinted=ctx.col==="Token"?ctx.row[1]:ctx.col==="Recipe"&&ctx.first==="Design and teaching item"?ctx.row[2]:null;
          if(hinted&&/^#\d+$/.test(hinted))pool=pool.filter(e=>e.id===+hinted.slice(1));
          // Crafted gear can share the exact name and texture of a token
          // reward. Use the client's confirmed set only in token contexts.
          if(ctx.col==="Six pieces"||/^Corrupted .+ → $/.test(prior)){
            const rewards=pool.filter(e=>e.tier1);
            if(rewards.length)pool=rewards;
          }
          pool=choose(pool,ctx);
          if(!intended&&generic.test(name))break;
          if(pool.length>1&&pool.some(e=>e.race)&&pool.some(e=>!e.race))pool=pool.filter(e=>!e.race);
          const exactField=intended&&(ctx.kind||ctx.col)&&text[m.index]===text[m.index].toUpperCase();
          pool=pool.filter(e=>standalone(text,m.index,end,e,exactField));
        }
        if(pool.length>1){
          const exact=pool.filter(e=>e.name===text.slice(m.index,end));
          if(exact.length)pool=exact;
        }
        if(pool.length===1)hits.push([pool[0],m.index,end,!!id]);
        else if(!id&&pool.length>1&&pool.every(e=>e.identified||intended||e.race)&&pool.every(e=>e.id||e.kind==="talent"))hits.push([combined(pool),m.index,end,false]);
        else if(collect)emit(null,m.index,end,false);
        break;
      }
    }
    // Reference-only columns and later ranks may only print a number.
    for(const n of numbered){
      const entry=index.get(n.kind+":"+n.id);
      if(!entry)continue;
      const end=numberedLabel(ctx,text,n);
      if(end&&!hits.some(h=>h[1]<end))hits.push([entry,0,end,true]);
      if(!hits.some(h=>h[1]<n.to&&h[2]>n.from))hits.push([entry,n.from,n.to,true]);
    }
    if(numbered.length)hits.sort((a,b)=>a[1]-b[1]);
    for(const hit of hits)emit(...hit);
  };
}
import {runs} from "./guide-labels367.js";
import {attributes,cardRenderer,decorate,usable} from "./guide-cards367.js";

export function tooltips(book,entries,h,signal,intro,sheets){
  const tips=entries.filter(usable);
  if(!tips.length)throw Error("Guide details unavailable");
  const lookup=matcher([...tips,...entries.filter(e=>e.block&&typeof e.name==="string")]);
  const cards=new WeakMap(),render=cardRenderer(h,tips,sheets);
  const id="olympus-game-tip";
  const tip=h("aside",{class:"volTip",id,role:"tooltip",hidden:true});
  book.append(tip);
  let active=null,leave=0,pressed=null,shownAt=0,pinned=null;
  const samples=new WeakMap();
  function annotate(root){
    const grids=new WeakMap(),rows=new WeakMap();
    const pictures={prose:new Map(),table:new Map()};
    samples.set(root,pictures);
    const inTable=n=>{
      const cell=n.parentElement.closest("th,td"),row=cell?.parentElement,table=cell?.closest("table");
      if(!table?.tHead||!row?.cells)return {prose:true};
      if(!grids.has(table))grids.set(table,[...table.tHead.rows[0].cells].map(c=>c.textContent));
      if(!rows.has(row))rows.set(row,[...row.cells].map(c=>c.textContent));
      return cellContext(grids.get(table),rows.get(row),cell.cellIndex);
    };
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const nodes=[];
    while(walker.nextNode()){
      const n=walker.currentNode;
      if(n.length>=2&&!n.parentElement.closest("a,button,label,select,summary,h2,thead,abbr,code,pre,.bkNav,.volTerm,.volId,.volTip,.volSource"))nodes.push(n);
    }
    for(const n of nodes){
      const text=n.data;
      const context=inTable(n);
      const segments=runs(text,context,lookup);
      if(!segments.length)continue;
      const parts=[];
      for(const s of segments){
        if(typeof s==="string"){parts.push(s);continue;}
        const changed=s.raw!==s.text;
        const props={text:s.text,"data-original":changed?s.raw:null};
        if(!s.e){
          parts.push(h("span",{class:s.text?"volSource":"volId",...props,text:s.text||s.raw}));
          continue;
        }
        const e=s.e,first=e.variants?.[0]||e;
        const term=h("span",{...props,class:"volTerm",tabindex:0,...attributes(first),"data-record":e.id});
        decorate(term,e,sheets);
        cards.set(term,e);
        // Collect a small set while annotating. This avoids walking large
        // equipment and spell tables again after every guide load.
        const pool=context.prose?pictures.prose:pictures.table;
        if(pool.size<12&&e.id&&e.name&&!e.variants&&!pool.has(e.sprite)&&e.name.length<=64&&
           !/#\d+|^<|unidentified|untitled|^unknown /i.test(e.name))pool.set(e.sprite,e);
        parts.push(term);
        if(changed&&e.id)parts.push(h("span",{class:"volId","data-original":"",text:" #"+e.id}));
      }
      n.replaceWith(...parts);
    }
  }
  function dismiss(){
    clearTimeout(leave);
    active?.removeAttribute("aria-describedby");
    active=pinned=null;
    tip.hidden=true;
  }
  function show(term){
    const entry=cards.get(term);
    if(!entry||!term.isConnected)return;
    clearTimeout(leave);
    if(active===term)return;
    dismiss();
    active=term;
    shownAt=window.scrollY;
    active.setAttribute("aria-describedby",id);
    tip.replaceChildren(...render(entry));
    tip.hidden=false;
    place(term);
    tip.scrollTop=0;
  }
  function place(term){
    tip.style.left="8px";
    tip.style.top="8px";
    const rect=term.getBoundingClientRect(),max=document.documentElement.clientWidth;
    const below=innerHeight-rect.bottom-16,above=rect.top-16;
    const room=Math.max(above,below);
    tip.style.maxHeight=Math.max(64,Math.min(innerHeight-20,room))+"px";
    const height=tip.offsetHeight;
    const y=below>=height||below>=above?rect.bottom+7:rect.top-height-7;
    tip.style.top=Math.max(8,Math.min(innerHeight-height-8,y))+"px";
    tip.style.left=Math.max(8,Math.min(max-tip.offsetWidth-8,rect.left))+"px";
    shownAt=window.scrollY;
  }
  const on=(node,type,fn)=>{
    node.addEventListener(type,fn,{signal});
    if(intro&&node===book)intro.addEventListener(type,fn,{signal});
  };
  on(book,"pointerover",e=>{
    if(e.pointerType==="touch")return;
    if(tip.contains(e.target))clearTimeout(leave);
    if(cards.has(e.target))show(e.target);
  });
  on(book,"pointerout",e=>{
    if(e.pointerType==="touch"||!active||pinned)return;
    if(e.target===active||tip.contains(e.target)){
      clearTimeout(leave);
      leave=setTimeout(dismiss,180);
    }
  });
  on(book,"focusin",e=>{if(cards.has(e.target))show(e.target);});
  on(book,"focusout",e=>{if(active===e.target&&!tip.contains(e.relatedTarget))dismiss();});
  on(document,"pointerdown",e=>{
    pressed=active===e.target&&e.pointerType==="touch"?active:null;
    if(active&&!tip.contains(e.target)&&e.target!==active)dismiss();
  });
  on(book,"click",e=>{
    if(cards.has(e.target)){
      if(pressed===e.target)dismiss();
      else {show(e.target);pinned=e.target;}
    }
    pressed=null;
  });
  on(document,"keydown",e=>{if(!active)return;
    if(e.key==="Escape")dismiss();
    if(e.target===active&&["PageUp","PageDown"].includes(e.key)){
      e.preventDefault();tip.scrollBy(0,(e.key==="PageUp"?-1:1)*tip.clientHeight*.8);
    }});
  on(window,"scroll",()=>{
    if(!active||Math.abs(window.scrollY-shownAt)<=1)return;
    const r=active.getBoundingClientRect();
    if((pinned||document.activeElement===active)&&r.top>=0&&r.bottom<=innerHeight)place(active);
    else dismiss();
  });
  on(window,"resize",dismiss);
  on(book,"input",dismiss);
  signal?.addEventListener("abort",dismiss,{once:true});
  // Images never guess which spell, item, rank or quest a label means.
  // Pick unambiguous records from the rendered chapters, prioritizing
  // instructions over tables. Avoid filling a strip with ranks of one spell.
  function illustrate(batch,seen){
    const choices=[];
    const kinds={spell:"Spell",talent:"Talent",quest:"Quest",recipe:"Recipe",item:"Item"};
    for(const source of ["prose","table"]){
      for(const {node} of batch){
        for(const e of samples.get(node)[source].values()){
          if(seen.has(e.sprite))continue;
          const button=h("button",{class:"volPicture",type:"button",...attributes(e),"data-record":e.id},
            h("span",null,h("small",{text:kinds[e.kind]}),e.name));
          decorate(button,e,sheets);
          cards.set(button,e);
          choices.push(button);
          seen.add(e.sprite);
          if(choices.length===3)break;
        }
        if(choices.length===3)break;
      }
      if(choices.length===3)break;
    }
    if(!choices.length)return null;
    return h("div",{class:"volPlate",role:"group","aria-label":"Game details for "+batch[0].heading.textContent},choices);
  }
  return {annotate,illustrate};
}
