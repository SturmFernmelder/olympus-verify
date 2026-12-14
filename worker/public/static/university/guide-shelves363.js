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
  return [theme?h("img",{class:"guideBackdrop359",src:theme.backdrop,alt:"",loading:"lazy"}):null,
    image?h("img",{class:"uni-icon",src:image,alt:"",width:40,height:40,loading:"lazy"}):icon({kind,id})];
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
export function hub(catalog,h,icon,user){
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
    return h("article",{class:"volCard guideArt359","data-course":course(t)},...art(t,h,icon),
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
  }
  input.oninput=sort.onchange=show;
  input.onkeydown=e=>{if(e.key==="Enter"&&out.querySelectorAll("a").length===1){e.preventDefault();out.querySelector("a").click();}};
  show();
  return [h("header",{class:"volTop"},h("h1",{text:"Forever guides"}),h("span",{class:"volCount"},count)),
    h("div",{class:"volBar"},h("label",null,"Search",input),h("label",null,"Sort by",sort),clear),
    h("nav",{class:"volTabs","aria-label":"Guide categories"},filters),out];
}

export function reader({catalog,t,volume,h,icon,practice=[],start,overview,tail}){
  if(volume.slug!==t.slug||!Array.isArray(volume.sections))throw Error("Invalid topic");
  const groups=new Map();
  const entries=[];
  for(const item of [...volume.sections,...practice]){
    const group=item.group;
    if(!groups.has(group))groups.set(group,[]);
    const node={item,group,title:item.title,search:fold([group,item.title,...(item.steps||[]),...(item.rows||[]).flat(),item.search||""].join(" "))};
    groups.get(group).push(node);
  }
  const sections=[...groups.keys()].sort((a,b)=>order.indexOf(a)-order.indexOf(b));
  for(const key of sections)entries.push(...groups.get(key));
  if(!entries.length)throw Error("Empty topic");
  const done=new Set();
  const query=h("input",{type:"search","aria-label":"Search within this guide",maxlength:96,placeholder:"Search this guide, including tables",autocomplete:"off"});
  const status=h("span",{role:"status",class:"small"});
  const menu=h("nav",{class:"volMenu","aria-label":"Guide sections"});
  const body=h("div",{class:"volPage"});
  const select=h("select",{"aria-label":"Jump to chapter",onchange:()=>choose(entries[Number(select.value)],true)});
  const head=h("h2",{tabindex:-1});
  const title=h("div",{class:"volPart"},head,select);
  const position=h("span",{class:"volKind"});
  const completed=h("input",{type:"checkbox",onchange:()=>{completed.checked?done.add(active):done.delete(active);progress();}});
  const checked=h("span",{class:"small"});
  function progress(){
    checked.textContent=done.size+" of "+entries.length+" chapters read";
    completed.checked=done.has(active);
  }
  const previous=h("button",{class:"btn small",type:"button",text:"Previous",onclick:()=>step(-1)});
  const next=h("button",{class:"btn",type:"button",text:"Next chapter",onclick:()=>step(1)});
  const footer=h("div",{class:"volFoot"},previous,h("label",null,completed," Mark read"),next);
  const main=h("article",{class:"volBody card"},position,title,body,footer);
  const none=h("p",{class:"card",text:"No matches in this guide. Clear the search or try a shorter name.",hidden:true});
  const jumplinks=h("div",{class:"volJump"});
  let active,found;
  function step(by){choose(found[found.indexOf(active)+by],true);}
  function choose(target,move=false){
    if(!target)return;
    active=target;
    const i=found.indexOf(active),part=found.filter(c=>c.group===active.group);
    const {item}=active;
    position.textContent=active.group+" · "+(i+1)+" of "+found.length;
    head.textContent=item.title;
    select.replaceChildren(h("option",{value:"",text:"Jump to chapter · "+(part.indexOf(active)+1)+" of "+part.length,disabled:true,selected:true}),
      ...part.map((c,n)=>h("option",{value:String(entries.indexOf(c)),text:(n+1)+". "+c.title})));
    select.hidden=part.length<2;
    previous.disabled=i<=0;
    next.disabled=i===found.length-1;
    if(!active.view){
      if(item.render)active.view=item.render();
      else{
        active.sheet=item.rows?.length?grid(item,h):null;
        active.view=h("div",null,item.steps.map(text=>h("p",{text})),active.sheet?.node);
      }
    }
    body.replaceChildren(active.view);
    active.sheet?.filter(query.value.trim());
    for(const b of menu.querySelectorAll(".volChapter")){
      if(b.dataset.section===active.group)b.setAttribute("aria-current","step");
      else b.removeAttribute("aria-current");
    }
    progress();
    if(move)focus(head);
  }
  function filter(prefer){
    const q=fold(query.value);
    found=entries.filter(x=>matches(x.search,q));
    menu.replaceChildren();
    for(const group of sections){
      const options=found.filter(x=>x.group===group);
      if(options.length)menu.append(h("button",{type:"button",class:"volChapter","data-section":group,onclick:()=>choose(options[0],true)},
        h("span",{text:group}),h("span",{"aria-hidden":"true",text:String(options.length)})));
    }
    status.textContent=q?found.length+" matching chapter"+(found.length===1?"":"s"):entries.length+" chapters";
    none.hidden=!!found.length;
    main.hidden=menu.hidden=!found.length;
    clear.disabled=!query.value;
    choose(found.includes(prefer)?prefer:found[0]);
  }
  const clear=h("button",{type:"button",class:"btn small",text:"Clear",onclick:()=>{query.value="";filter(active);query.focus();}});
  query.oninput=()=>filter();
  query.onkeydown=e=>{if(e.key==="Enter"&&found.length){e.preventDefault();focus(head);}};
  const initial=entries.find(c=>start&&c.item.id===start);
  filter(initial);
  const relatedClasses=related(catalog,t);
  if(relatedClasses.length)jumplinks.append(...relatedClasses.map(x=>h("a",{href:base+x.slug,text:x.title})));
  const limits=volume.limits.length?h("details",{class:"volNote"},h("summary",{text:"What still needs confirmation"}),
    h("ul",null,volume.limits.map(text=>h("li",{text})))):null;
  const intro=h("header",{class:"uni-head guideArt359","data-course":course(t)},...art(t,h,icon),
    h("div",null,h("span",{class:"volKind",text:kinds[t.kind]+"  ·  Forever 1.60.1"}),h("h1",{text:t.title}),h("p",{class:"uni-lead",text:t.summary}),
      t.kind==="class"?h("a",{class:"btn small",href:"#/talents/"+course(t).split("/")[1],text:"Talent calculator"}):null));
  const contents=h("div",{class:"volBook"},
    h("div",{class:"volBar volFind"},h("label",null,"Find a chapter, ability or item",query),clear,
      h("div",{class:"volCount"},status,checked)),
    h("div",{class:"volRead"},menu,main,none));
  return [intro,relatedClasses.length?jumplinks:null,overview,limits,contents,tail].flat().filter(Boolean);
}
