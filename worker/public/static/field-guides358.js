// Read-only member renderer. Search text and checklist state stay in this document.
import {guideClasses358} from "./guide-classes358.js";
import {guideInstances358} from "./guide-instances358.js";
import {fieldPractice358} from "./field-practice358.js";
import {fieldSources358} from "./field-sources358.js";
import {raidArt357} from "./raid-art357.js";

const base="#/guides/field";
const clean=s=>s.normalize("NFKD").replace(/[\u0300-\u036f’']/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const categories=["Preparation","Classes","Professions","Dungeons","Raids"];
const classes="druid hunter mage paladin priest rogue shaman warlock warrior".split(" ");
const trades="alchemy blacksmithing enchanting engineering herbalism leatherworking mining skinning tailoring cooking fishing first-aid".split(" ");
export const fieldCatalog358=[...guideClasses358,...guideInstances358,...fieldPractice358].map(g=>{
  const slug=clean(g.title).replace(/ /g,"-");
  const key=clean(g.title);
  const cls=classes.find(s=>key.split(" ").includes(s));
  const prof=trades.find(s=>key.startsWith(s.replace("-"," ")));
  const image=g.category==="Classes"&&cls?"/static/wow/class-"+cls+".png":
    g.category==="Professions"?"/static/wow/pos-professions.png":
    g.category==="Preparation"?"/static/wow/pos-leveling.png":raidArt357(g.title).icon;
  const course=cls?"class/"+cls:prof?"profession/"+prof:null;
  const names=clean([g.title,...g.tags].join(" "));
  return {...g,slug,image,course,names,body:clean([names,g.summary,...g.sections.flatMap(s=>[s.title,...s.steps])].join(" "))};
});
export function fieldMatches358(query,category) {
  const q=clean(query), words=q.split(" ").filter(Boolean);
  return fieldCatalog358.filter(g=>(category==="All"||g.category===category)&&words.every(w=>g.body.includes(w)))
    .sort((a,b)=>Number(b.names.includes(q))-Number(a.names.includes(q)));
}
export function renderFieldGuides358(main,parts,{h,frame}) {
  const page=h("div",{class:"fg358"});
  const link=(href,text,cls)=>h("a",{href,text,class:cls});
  const ext=src=>h("a",{href:src.url,target:"_blank",rel:"noopener noreferrer",text:src.name});
  const badge=g=>h("img",{src:g.image,alt:"",width:42,height:42,loading:"lazy"});
  const nav=h("nav",{class:"fgLinks","aria-label":"Related Olympus tools"},
    link(base,"Field guides"),link("#/guides","Courses & exams"),link("#/talents","Talent calculator"),
    link("#/guides/tools/buffs","Buffs"),link("#/guides/tools/attunements","Attunements"),
    link("#/community/raid-planner","Raid planner"),link(base+"/sources","Source directory"));
  const date="Reviewed 13 December 2026";
  const append=(name,...children)=>{page.append(frame(name,null,nav,...children));main.append(page);};
  if(parts.length===1&&parts[0]==="sources"){
    append("Source directory",
      h("p",{text:date+" · These 17 references cover different parts of Forever. Preview only means little or no article text was available. Link only means the site could not be reviewed here."}),
      h("p",{class:"muted",text:"The Forever Era and WCLBox displayed build 1.60.1.71346. Check your own build and current patch notes. Simulator output, Classic data and community observations have different limits."}),
      h("div",{class:"fgGrid"},fieldSources358.map(src=>h("article",{class:"fgCard"},
        h("span",{class:"fgLabel",text:src.scope}),h("h3",null,ext(src)),h("p",{text:src.task})))));
    return;
  }
  if(parts.length) {
    const g=parts.length===1&&fieldCatalog358.find(it=>it.slug===parts[0]);
    if(!g){append("Guide unavailable",h("p",{text:"Choose a guide from the field guide index."}),link(base,"Browse field guides","btn"));return;}
    const chapters=h("div",{class:"fgChapters"});
    const jump=h("nav",{"aria-label":"Guide sections",class:"fgJump"});
    const progress=h("span",{role:"status"});
    const done=[];
    const refresh=()=>{progress.textContent=done.filter(b=>b.checked).length+" of "+done.length+" sections reviewed";};
    for(const [i,s] of g.sections.entries()) {
      const title=h("h3",{text:s.title,tabindex:"-1"});
      const mark=h("input",{type:"checkbox",onchange:refresh});
      done.push(mark);
      const group=h("section",{class:"fgSection"},title,h("ol",null,s.steps.map(t=>h("li",{text:t}))),
        h("label",null,mark," Reviewed · "+s.title));
      jump.append(h("button",{type:"button",text:(i+1)+". "+s.title,onclick:()=>{title.focus({preventScroll:true});title.scrollIntoView({block:"start"});}}));
      chapters.append(group);
    }
    refresh();
    const srcs=g.title==="Join your first Olympus raid" ? [link("#/apply","Your application"),link("#/community/raid-teams","Olympus raid teams")] : g.sources.map(ext);
    append(g.title,h("div",{class:"fgHeading"},badge(g),h("div",null,h("div",{class:"fgLabel",text:g.category+" · "+date}),h("p",{text:g.summary}))),
      g.course?link("#/guides/"+g.course,"Open the related course","btn"):null,
      h("div",{class:"fgLayout"},h("aside",null,h("h3",{text:"In this guide"}),jump,progress,
        h("p",{class:"small muted",text:"Checks reset when you leave. They do not affect course grades, raid progress or attendance."})),chapters),
      h("h3",{text:"References & next steps"}),h("ul",{class:"fgSources"},srcs.map(a=>h("li",null,a))),
      h("p",{class:"small muted",text:"Use your current spellbook and encounter notes if a patch changes these instructions. Olympus channels set the assignments and loot rules."}),
      link(base,"Browse all guides","btn"));
    return;
  }
  const input=h("input",{type:"search","aria-label":"Search field guides",placeholder:"Try Holy Paladin, Mining, Hyjal or a boss…",maxlength:90,list:"fieldTopics358",autocomplete:"off"});
  const choices=h("datalist",{id:"fieldTopics358"},fieldCatalog358.map(g=>h("option",{value:g.title})));
  const summary=h("div",{role:"status",class:"small fgCount"});
  const tabs=h("div",{class:"fgTabs",role:"group","aria-label":"Guide categories"});
  const list=h("div",{class:"fgGrid"});
  let category="All";
  const buttons=new Map();
  function paint() {
    for(const [cat,btn] of buttons)btn.setAttribute("aria-pressed",String(category===cat));
    const rows=fieldMatches358(input.value,category);
    summary.textContent=rows.length+" of "+fieldCatalog358.length+" guides shown";
    list.replaceChildren(...rows.map(g=>h("article",{class:"fgCard"},
      h("div",{class:"fgHeading"},badge(g),h("div",null,h("span",{class:"fgLabel",text:g.category}),h("h3",null,link(base+"/"+g.slug,g.title)))),
      h("p",{text:g.summary}),h("span",{class:"small muted",text:g.sections.length+" sections · "+g.tags.slice(0,3).join(" · ")}))));
    if(!rows.length)list.append(h("p",{text:"No matching guides. Try a shorter term or reset the filters."}));
  }
  for(const cat of ["All",...categories]){
    const count=cat==="All"?fieldCatalog358.length:fieldCatalog358.filter(g=>g.category===cat).length;
    const btn=h("button",{class:"btn",type:"button",text:cat+" ("+count+")",onclick:()=>{category=cat;paint();}});
    buttons.set(cat,btn);tabs.append(btn);
  }
  input.addEventListener("input",paint);
  const reset=h("button",{class:"btn",type:"button",text:"Reset filters",onclick:()=>{category="All";input.value="";paint();input.focus();}});
  const featured=h("div",{class:"fgFeatured"},h("span",{class:"fgLabel",text:"Raid preparation"}),
    link(base+"/hyjal-summit","Hyjal Summit"),link(base+"/the-barrow-deeps","The Barrow Deeps"),
    link(base+"/onyxias-lair","Onyxia’s Lair"),link(base+"/join-your-first-olympus-raid","Your first Olympus raid"));
  paint();
  append("Forever field guides",h("p",{class:"muted",text:date+" · Practical walkthroughs and checklists. Open Courses & exams for graded lessons."}),featured,
    h("div",{class:"fgSearch"},input,choices,reset),tabs,summary,list);
}
