// The compiler and browser share the same longest-name matcher. Numeric
// identifiers only disambiguate a matching name, never an unrelated ID.
const normalize=text=>text.toLowerCase().replace(/[’‘]/g,"'").replace(/[‑‐]/g,"-");
const words=/[\p{L}\p{N}]+(?:['’‘‑‐-][\p{L}\p{N}]+)*/gu;
const generic=/^(?:and|the|this|that|it|you|to|for|a|first|next|run|one|two|water|add|stop|chain|slow|food|hit|block|return|strength|light|experience|intellect|armor|agility|spirit|stamina|focus|damage|defense|energy|power|rage|haste|blood|shadow|frost|fire|arcane|holy|balance|discipline|marksman|level|attack|restoration|protection|arms|survival|fury|healing|combat|mana|health|gold|silver|copper|iron|cloth|leather|mail|plate|melee|healer|weapon|fishing|cooking|skinning|herbalism|mining|tailoring|engineering|alchemy|enchanting|first aid|blacksmithing|leatherworking)$/i;
// Capitalized modifiers can turn a name into an entirely different object.
// Allow common sentence openers, but never peel a smaller item out of a
// proper noun such as Major Healing Potion or a place like Dire Maul.
const actions=new Set(("a an the your each at if when while on use cast casting get learn before after apply take bring then visit open train compare turn save hold check start give pick clear leave run find equip put complete buy deliver finish choose read from have kill practice drop try make with for farm wait combine swap spend craft budget collect set grab hand test return go stop plan pull add refresh loot reserve accept target avoid press trade pair stack bind gather keep move mark recover reach unlock do what where without aim delay requires repeated sustained maintain fire build watch track fit trace search five coordinate work renew inspect eat locate time establish pack wear expect prioritize heal activate alternate place drink").split(" "));
function standalone(text,from,to,entry){
  if(entry.kind==="quest"&&(!entry.identified||!entry.name.includes(" ")))return false;
  const title=text.slice(from,to);
  if(title[0]!==entry.name[0])return false;
  const next=text.slice(to,to+65);
  if(/^\s+\p{Lu}/u.test(next))return false;
  const before=text.slice(Math.max(0,from-54),from);
  const prior=before.match(/([\p{Lu}][\p{L}’'-]*)\s+$/u)?.[1];
  if(prior&&!actions.has(prior.toLowerCase()))return false;
  if(entry.kind==="quest"){
    if(title.replace(/[’]/g,"'")!==entry.name.replace(/[’]/g,"'"))return false;
    if(/\b(?:defeat|kill|talk to|speak to|turn in to|from the body of)\s+$/i.test(before)||/^\s*·[^·]*\(\d+(?:\.\d+)?,/.test(next))return false;
  }
  return true;
}
export function matcher(entries,collect=false){
  const buckets=new Map();
  for(const e of entries){
    if(!e.name||e.name.length<3)continue;
    const name=normalize(e.name);
    const first=name.match(words)?.[0];
    if(!first||!name.startsWith(first))continue;
    if(!buckets.has(first))buckets.set(first,new Map());
    const names=buckets.get(first);
    if(!names.has(name))names.set(name,[]);
    names.get(name).push(e);
  }
  for(const [key,values] of buckets)buckets.set(key,[...values].sort((a,b)=>b[0].length-a[0].length));
  return function scan(text,emit){
    const input=normalize(text);
    if(input.length!==text.length)return;
    let through=0;
    for(const m of input.matchAll(words)){
      if(m.index<through)continue;
      const choices=buckets.get(m[0]);
      if(!choices)continue;
      for(const [name,options] of choices){
        if(!input.startsWith(name,m.index))continue;
        const end=m.index+name.length;
        if(/[\p{L}\p{N}]/u.test(input[end]||""))continue;
        const id=input.slice(end,end+22).match(/^\s*(?:[·(]\s*)?#(\d+)\b/);
        // Avoid treating ordinary prose as spells, especially short verbs.
        through=end;
        if(!id&&generic.test(name))break;
        let pool=options;
        if(id)pool=pool.filter(e=>e.id===Number(id[1]));
        if(pool.length>1){
          const exact=pool.filter(e=>e.name===text.slice(m.index,end));
          if(exact.length)pool=exact;
        }
        // Many one-word quests are also the name of a creature, zone or
        // material. Only annotate those with a recorded number.
        if(pool.length===1&&!pool[0].block&&(id||standalone(text,m.index,end,pool[0])))emit(pool[0],m.index,end,!!id);
        else if(collect)emit(null,m.index,end,false);
        break;
      }
    }
  };
}
const kinds={item:"Item",spell:"Spell",talent:"Talent",quest:"Quest",recipe:"Recipe"};
const symbols={item:"◆",spell:"✦",talent:"✧",quest:"!",recipe:"❖"};
export function tooltips(book,entries,h,signal){
  const tips=entries.filter(e=>Object.hasOwn(kinds,e.kind)&&typeof e.name==="string"&&Array.isArray(e.lines)&&e.lines.length);
  if(!tips.length)return {annotate(){}};
  const lookup=matcher([...tips,...entries.filter(e=>e.block&&typeof e.name==="string")]);
  const cards=new WeakMap();
  const id="olympus-game-tip";
  const tip=h("aside",{class:"volTip",id,role:"tooltip",hidden:true});
  book.append(tip);
  let active=null,leave=0,pressed=null,shownAt=0;
  const attr=e=>({"data-kind":e.kind,"data-quality":e.quality});
  function annotate(root){
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const nodes=[];
    while(walker.nextNode()){
      const n=walker.currentNode;
      if(n.length>=3&&!n.parentElement.closest("a,button,label,select,summary,fieldset,legend,h2,h3,h4,h5,thead,abbr,code,pre,.bkNav"))nodes.push(n);
    }
    for(const n of nodes){
      const text=n.data;
      let start=0;
      const parts=[];
      lookup(text,(e,from,to)=>{
        const term=h("span",{class:"volTerm",tabindex:0,...attr(e),text:text.slice(from,to)});
        cards.set(term,e);
        parts.push(text.slice(start,from),term);
        start=to;
      });
      if(parts.length)n.replaceWith(...parts,text.slice(start));
    }
  }
  function dismiss(){
    clearTimeout(leave);
    active?.removeAttribute("aria-describedby");
    active=null;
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
    const icon=entry.icon&&/^\/static\/wow\/[\w/-]+\.(?:png|jpg|webp)$/.test(entry.icon)
      ?h("img",{src:entry.icon,width:38,height:38,alt:""})
      :h("span",{class:"volEmblem","aria-hidden":"true",text:symbols[entry.kind]});
    const title=h("div",{class:"volTipTop",...attr(entry)},icon,
      h("div",null,h("strong",{text:entry.name}),h("small",{text:kinds[entry.kind]+(entry.id?" · #"+entry.id:"")})));
    const lines=entry.lines.map(text=>h("p",{text,class:/^(\+|Equip|Use:|Effect|Chance)/.test(text)?"volEffect":""}));
    if(entry.subtitle)lines.unshift(h("p",{text:entry.subtitle,class:"volDetail"}));
    tip.replaceChildren(title,...lines);
    tip.hidden=false;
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
    tip.scrollTop=0;
  }
  const on=(node,type,fn)=>node.addEventListener(type,fn,{signal});
  on(book,"pointerover",e=>{
    if(e.pointerType==="touch")return;
    if(tip.contains(e.target))clearTimeout(leave);
    if(cards.has(e.target))show(e.target);
  });
  on(book,"pointerout",e=>{
    if(e.pointerType==="touch"||!active)return;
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
      if(pressed===e.target)dismiss();else show(e.target);
    }
    pressed=null;
  });
  on(document,"keydown",e=>{if(e.key==="Escape"&&active)dismiss();});
  on(window,"scroll",()=>{if(active&&Math.abs(window.scrollY-shownAt)>1)dismiss();});
  on(window,"resize",dismiss);
  on(book,"input",dismiss);
  signal?.addEventListener("abort",dismiss,{once:true});
  return {annotate};
}
