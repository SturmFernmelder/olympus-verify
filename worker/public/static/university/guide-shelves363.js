import {guideArtwork,spriteSheets} from "./guide-load369.js";
import {usable} from "./guide-cards367.js";
export {guideResources} from "./guide-load369.js";
export const validDetails=cards=>Array.isArray(cards)&&cards.some(usable)&&
  cards.every(e=>usable(e)||(e?.block&&typeof e.name==="string"));

import {tooltips} from "./guide-tips364.js";
// Signed-in guide directory. Only Olympus topics are routable. One request for
// the shelf, one compact volume per guide, no publisher browsing in the client.
import {guideArt359} from "../raid-art357.js";
import {grid,fold} from "./guide-grid363.js";
const base="#/guides/";
const kinds={class:"Classes",race:"Races",profession:"Professions",dungeon:"Dungeons",raid:"Raids"};
const order=["Walkthrough","Leveling","Abilities","Talents & training","Combat","Controls & macros","PvP","Route","Encounters","Recorded timings","Racials & choices","Skill progression","Trainers & vendors","Recipes & materials","Quests","Gear & rewards","Sets & tokens","Raid preparation","Field notes","Practice"];
const prefs=new WeakMap();
const matches=(candidate,q)=>q.split(" ").every(word=>candidate.includes(word));
const nameSort=new Intl.Collator("en",{sensitivity:"base",numeric:true}).compare;
const focus=node=>{node.focus({preventScroll:true});node.scrollIntoView({block:"start"});};
const spec=t=>t.slug.split("/").length===3;
const course=t=>t.slug.split("/").slice(0,2).join("/");
const icons={orc:"ability_racial_bloodrage",troll:"racial_troll_berserk",undead:"ability_racial_cannibalize",tauren:"spell_nature_earthbindtotem"};
function art(t,h,icon){
  const instance=["dungeon","raid"].includes(t.kind);
  // The shared raid artwork uses separate Lower and Upper labels. Preserve
  // a Spire landscape on the combined guide without altering raid matching.
  const theme=instance?guideArt359(t.slug==="dungeon/blackrock-spire"?"Upper Blackrock Spire":t.title):null;
  const [kind,id]=t.slug.split("/");
  const image=theme?.icon||(icons[id]?"/static/wow/talents/icon-"+icons[id]+".jpg":null);
  return [theme?h("img",{class:"guideBackdrop359","data-art":theme.backdrop,alt:"",loading:"lazy"}):null,
    image?h("img",{class:"uni-icon","data-art":image,alt:"",width:40,height:40,loading:"lazy"}):icon({kind,id},true)];
}
const synonyms={hpal:"holy paladin",hpala:"holy paladin",pally:"paladin",pala:"paladin",paldin:"paladin",disc:"discipline",ret:"retribution",prot:"protection",resto:"restoration",ele:"elemental",bm:"beast mastery",dps:"damage",spec:"specialization"};
function query(text){return fold(text).split(" ").map(w=>synonyms[w]||w).join(" ");}
function searchable(t){
  return fold([t.title,kinds[t.kind],t.label,...t.keywords,t.summary,
    spec(t)?"specialization leveling talents builds rotation gear consumables enchants bis macros abilities stats":"",/Melee|Spell|Ranged/.test(t.label)?"damage":""].join(" "));
}
export function results(catalog,term,category,sort){
  const q=query(term);
  const all=catalog.filter(t=>!category||t.kind===category);
  let list=all.filter(t=>q?matches(searchable(t),q):!spec(t));
  if(q&&list.some(t=>fold(t.title)===q))list=list.filter(t=>fold(t.title)===q||
    (t.kind==="class"&&fold(t.title).endsWith(" "+q)&&course(t)==="class/"+q));
  const score=t=>fold(t.title)===q?0:fold(t.title).startsWith(q)?1:matches(fold(t.title),q)?2:3;
  return list.sort((a,b)=>(sort==="match"?score(a)-score(b):0)||nameSort(a.title,b.title)*(sort==="desc"?-1:1));
}
function related(catalog,t){
  return catalog.filter(x=>x.kind==="class"&&course(x)===course(t)&&x.slug!==t.slug);
}
export function hub(catalog,h,icon,user,resources,signal){
  const watchArt=guideArtwork(resources,signal);
  const state=prefs.get(user)||{term:"",category:"",sort:"match"};
  if(user)prefs.set(user,state);
  const input=h("input",{type:"search","aria-label":"Search Forever guides",placeholder:"Holy Paladin, Blacksmithing, Bandalar…",maxlength:90,autocomplete:"off",value:state.term});
  const sort=h("select",{"aria-label":"Sort guides"},[["match","Best match"],["asc","Title A–Z"],["desc","Title Z–A"]].map(([value,text])=>h("option",{value,text,selected:value===state.sort})));
  const out=h("div",{class:"volRows"}),count=h("span",{role:"status","aria-live":"polite"});
  const filters=[["","All guides"],...Object.entries(kinds)].map(([id,text])=>h("button",{type:"button","data-kind":id,text,onclick:()=>{state.category=id;show();}}));
  function reset(){
    input.value=state.category="";
    sort.value="match";show();input.focus();
  }
  const clear=h("button",{type:"button",class:"btn small",text:"Clear",onclick:reset});
  function card(t){
    const nested=t.kind==="class"&&!spec(t)&&!state.term?related(catalog,t):[];
    return h("article",{class:"volCard guideArt359 volIllustrated","data-course":course(t)},...art(t,h,icon),
      h("div",{class:"volText"},h("span",{class:"volKind",text:t.label}),
        h("h3",null,h("a",{href:base+t.slug,text:t.title})),
        nested.length?h("div",{class:"volSpecs"},nested.map(s=>h("a",{href:base+s.slug,"aria-label":s.title,text:s.title.slice(0,-t.title.length-1)}))):null));
  }
  function show(){
    state.term=input.value.trim();state.sort=sort.value;
    const list=results(catalog,state.term,state.category,state.sort);
    for(const b of filters)b.setAttribute("aria-pressed",String(b.dataset.kind===state.category));
    clear.disabled=!state.term&&!state.category&&state.sort==="match";
    const group=!state.term&&state.sort==="match";
    const total=state.term?list.length:list.reduce((n,t)=>n+1+(t.kind==="class"?related(catalog,t).length:0),0);
    count.textContent=total+" guide"+(total===1?"":"s");
    out.replaceChildren();
    if(!list.length)out.append(h("p",{class:"card",text:"No guides match. Try a different name or select All guides."}));
    for(const [k,label] of group?Object.entries(kinds):[["","Results"]]){
      const rows=list.filter(t=>!k||t.kind===k);
      if(rows.length)out.append(h("section",{class:"volGroup"},h("h2",{text:label}),h("div",{class:"volShelf"},rows.map(card))));
    }
    watchArt(out.querySelectorAll(".volCard"));
  }
  input.oninput=sort.onchange=show;
  input.onkeydown=e=>{if(e.key==="Enter"&&out.querySelectorAll("a").length===1){e.preventDefault();out.querySelector("a").click();}};
  show();
  return [h("header",{class:"volTop"},h("h1",{text:"Forever guides"}),h("span",{class:"volCount"},count)),
    h("div",{class:"volBar"},h("label",null,"Search",input),h("label",null,"Sort by",sort),clear),
    h("nav",{class:"volTabs","aria-label":"Guide categories"},filters),out];
}

export function reader({catalog,t,volume,h,icon,practice=[],start,overview,tail,initialTips,pending,loadTips,resources,practiceContext,signal}){
  const tips=initialTips.cards||[];
  if(volume.slug!==t.slug||!Array.isArray(volume.sections))throw Error("Invalid topic");
  const groups=new Map(),plates=[];
  const entries=[];
  const jump=h("select",{"aria-label":"Jump to section"});
  const top=h("h1",{tabindex:-1,text:t.title});
  const query=h("input",{type:"search","aria-label":"Search within this guide",maxlength:96,placeholder:"Search this guide",autocomplete:"off"});
  const status=h("span",{role:"status",class:"volCount"});
  const clear=h("button",{type:"button",class:"btn small",text:"Clear",disabled:true,onclick:()=>{query.value="";filter();query.focus();}});
  const back=h("button",{type:"button",class:"btn small",text:"Back to top",onclick:()=>{
    top.focus({preventScroll:true});
    window.scrollTo(0,0);
  }});
  const toolbar=h("nav",{class:"volMenu","aria-label":"Guide navigation"},
    h("div",{class:"volFind"},query,clear),jump,back);
  const intro=h("header",{class:"uni-head guideArt359 volIllustrated","data-course":course(t)},...art(t,h,icon),
    h("div",null,h("span",{class:"volKind",text:kinds[t.kind]+"  ·  Forever 1.60.1"}),top,h("p",{class:"uni-lead",text:t.summary}),
      t.kind==="class"?h("a",{class:"btn small",href:"#/talents/"+course(t).split("/")[1],text:"Talent calculator"}):null));
  const relatedClasses=related(catalog,t);
  const links=relatedClasses.length?h("div",{class:"volJump"},relatedClasses.map(x=>h("a",{href:base+x.slug,text:x.title}))):null;
  const hints=h("span",{class:"volHint",text:"Hover, focus or tap a name for details."});
  const ids=h("input",{type:"checkbox"});
  const switcher=h("label",{class:"volIds"},ids,"Show game IDs");
  const limits=volume.limits.length?h("aside",{class:"volLimits"},h("h3",{text:"What still needs confirmation"}),
    volume.limits.map(text=>h("p",{text}))):null;
  const reference=overview||limits?h("div",{class:"volReference"},overview,limits):null;
  const retryText=h("span",{role:"status",text:"Loading game details…"});
  const retry=h("button",{type:"button",class:"btn small",text:"Retry game details",disabled:true,hidden:true});
  const warning=h("div",{class:"volRetry",hidden:!!tips.length},retryText,retry);
  const book=h("div",{class:"volBook","data-guide":t.kind},toolbar,h("div",{class:"volMeta"},status,hints,switcher),warning);
  hints.hidden=switcher.hidden=!tips.length;
  ids.onchange=()=>{for(const root of [book,intro])root.classList.toggle("volShowIds",ids.checked);};
  // The site header wraps independently of the guide (officer menus,
  // zoom and narrow screens). Keep the search bar below its actual edge.
  const header=document.querySelector(".topbar");
  function position(){
    if(!book.isConnected)return;
    const fixed=header&&getComputedStyle(header).position==="sticky";
    const inset=fixed?Math.ceil(header.getBoundingClientRect().height):0;
    book.style.setProperty("--vol-inset",inset+"px");
    book.style.setProperty("--vol-clearance",(inset+toolbar.offsetHeight+18)+"px");
  }
  const resize=new ResizeObserver(position);
  if(header)resize.observe(header);
  resize.observe(toolbar);
  signal?.addEventListener("abort",()=>resize.disconnect(),{once:true});
  const empty=h("p",{role:"status",class:"card",hidden:true,text:"No matching sections. Clear the search or try a shorter name."});
  const ordered=[...volume.sections,...practice].sort((a,b)=>order.indexOf(a.group)-order.indexOf(b.group));
  if(t.kind==="class"&&spec(t))intro.dataset.spec=t.slug.slice(6).replace("/","-");
  guideArtwork(resources,signal,book)([intro]);
  const sheets=spriteSheets(resources,book,intro);
  function bind(cards){
    const details=tooltips(book,cards,h,signal,intro,sheets);
    details.annotate(intro.querySelector(".uni-lead"));
    for(const entry of entries){
      details.annotate(entry.node);
      entry.sheet?.indexLabels();
      if(entry.sheet&&(query.value||entry.applied!==undefined))entry.sheet.filter(query.value,true);
      const labels=[...entry.node.querySelectorAll(".volTerm[data-original]")].map(n=>n.textContent);
      if(labels.length)entry.search+=" "+fold(labels.join(" "));
    }
    if(reference){
      details.annotate(reference);
      groups.get("Game data & notes").text+=" "+fold(reference.textContent);
    }
    // Keep every chapter in place. The illustration strips sample only
    // resolved records in the following chapters and reuse the tooltip atlas.
    for(const group of groups.values()){
      const seen=new Set();
      for(let i=0;i<group.entries.length;i+=6){
        const batch=group.entries.slice(i,i+6);
        const plate=details.illustrate(batch,seen);
        if(!plate)continue;
        group.node.insertBefore(plate,batch[0].node);
        plates.push(plate);
      }
    }
    if(practiceContext)practiceContext.annotate=details.annotate;
    hints.hidden=switcher.hidden=false;
    warning.hidden=true;
  }
  let waiting=false,done=false;
  const loading="Loading game details…";
  function receive({cards,error}){
    if(signal.aborted||done)return;
    waiting=false;
    if(cards){
      done=true;
      bind(cards);
      filter();
      return;
    }
    const denied=error?.status===401||error?.status===403;
    const wake=resources.recover("details",error,resume);
    retryText.textContent=denied?"Sign in with a current server membership to see game details.":
      wake?"Game details are delayed. Keep reading while we check again.":"Game details are unavailable. You can keep reading.";
    retry.disabled=retry.hidden=denied;
    if(denied)done=true;
  }
  function resume(){
    if(done||waiting||signal.aborted||!book.isConnected)return;
    retry.disabled=retry.hidden=waiting=true;
    retryText.textContent=loading;
    loadTips().then(receive);
  }
  retry.onclick=resume;
  for(const item of ordered){
    let group=groups.get(item.group);
    if(!group){
      const head=h("h2",{tabindex:-1,text:item.group});
      const node=h("section",{class:"volSection"},h("div",{class:"volBanner"},head));
      group={name:item.group,head,node,entries:[]};
      groups.set(item.group,group);
      book.append(node);
    }
    const sheet=item.rows?.length?grid(item,h):null;
    const body=h("div",{class:"volPage"});
    if(item.render)body.append(item.render());
    else{
      body.append(h("h3",{text:item.title,tabindex:-1}));
      for(const text of item.steps)body.append(h("p",{text}));
      if(sheet)body.append(sheet.node);
    }
    const node=h("section",{class:"volChapter"},body);
    const entry={node,heading:body.querySelector("h3"),sheet,
      search:fold([item.group,item.title,...(item.steps||[]),...(item.rows||[]).flat(),...(item.columns||[]),item.search||"",item.render?body.textContent:""].join(" "))};
    group.node.append(node);
    group.entries.push(entry);
    entries.push(entry);
    if(start&&item.id===start)entry.heading.dataset.bookmark="current";
  }
  if(!entries.length)throw Error("Empty topic");
  if(reference){
    const head=h("h2",{tabindex:-1,text:"Game data & notes"});
    const node=h("section",{class:"volSection"},h("div",{class:"volBanner"},head),reference);
    groups.set("Game data & notes",{name:"Game data & notes",head,node,entries:[],text:fold("Game data & notes "+reference.textContent)});
    book.append(node);
  }
  book.append(empty);
  if(tips.length)bind(tips);
  else{
    waiting=true;
    retryText.textContent="Loading game details automatically. You can keep reading.";
    pending.then(receive);
  }
  function filter(){
    const q=fold(query.value);
    for(const plate of plates)plate.hidden=!!q;
    let total=0,first=null;
    const options=[h("option",{value:"",selected:true,disabled:true,text:"Jump to section"})];
    for(const group of groups.values()){
      let count=0;
      for(const entry of group.entries){
        const show=!q||matches(entry.search,q);
        entry.node.hidden=!show;
        if(!show)continue;
        if(!first)first=entry.heading;
        count++;
        if(entry.sheet&&entry.applied!==q){
          if(q||entry.applied!==undefined)entry.sheet.filter(query.value);
          entry.applied=q;
        }
      }
      total+=count;
      group.node.hidden=!count&&!(group.text&&(!q||matches(group.text,q)));
      if(!group.node.hidden){
        first??=group.head;
        options.push(h("option",{value:group.name,text:group.name+(count?" ("+count+")":"")}));
      }
    }
    jump.replaceChildren(...options);
    jump.disabled=!first;
    empty.hidden=!!first;
    clear.disabled=!query.value;
    status.textContent=q?total+" of "+entries.length+" chapters"+(reference&&!reference.parentElement.hidden?" + notes":""):entries.length+" chapters";
    return first;
  }
  jump.onchange=()=>{
    const dest=groups.get(jump.value);
    if(dest)focus(dest.head);
    jump.selectedIndex=0;
  };
  query.oninput=()=>{
    filter();
    if(book.getBoundingClientRect().top<0)book.scrollIntoView({block:"start"});
  };
  query.onkeydown=e=>{
    if(e.key==="Enter"){
      e.preventDefault();
      const first=filter();
      if(first)focus(first);
    }
  };
  filter();
  return [intro,links,book,tail].flat().filter(Boolean);
}
