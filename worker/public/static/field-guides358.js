// Read-only member renderer. Search text and checklist state stay in this document.
import {guideClasses358} from "./guide-classes358.js";
import {guideInstances358} from "./guide-instances358.js";
import {fieldPractice358} from "./field-practice358.js";
import {fieldSources358} from "./field-sources358.js";
import {guideArt359} from "./raid-art357.js";

import {specNotes359} from "./guide-specs359.js";
import {tradeNotes359} from "./guide-trades359.js";
import {expeditionNotes359} from "./guide-expeditions359.js";
import {preparationNotes359} from "./guide-preparation359.js";

const additions = {...specNotes359,...tradeNotes359,...expeditionNotes359,...preparationNotes359};
const base="#/guides";
const clean=s=>s.normalize("NFKD").replace(/[\u0300-\u036f’']/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const classes="druid hunter mage paladin priest rogue shaman warlock warrior".split(" ");
const trades="alchemy blacksmithing enchanting engineering herbalism leatherworking mining skinning tailoring cooking fishing first-aid".split(" ");
export const fieldCatalog358=[...guideClasses358,...guideInstances358,...fieldPractice358].map(original=>{
  const g = {...original,sections:[...original.sections,...additions[original.title]]};
  const slug=clean(g.title).replace(/ /g,"-");
  const key=clean(g.title);
  const cls=classes.find(s=>key.split(" ").includes(s));
  const prof=trades.find(s=>key.startsWith(s.replace("-"," ")));
  const image=g.category==="Classes"&&cls?"/static/wow/class-"+cls+".png":
    prof?"/static/wow/prof-"+prof.replace("-","_")+".png":
    g.category==="Professions"?"/static/wow/pos-professions.png":
    g.category==="Preparation"?"/static/wow/pos-leveling.png":guideArt359(g.title).icon;
  const course=cls?"class/"+cls:prof?"profession/"+prof:null;
  const names=clean([g.title,...g.tags].join(" "));
  return {...g,slug,image,course,names,body:clean([names,g.summary,...g.sections.flatMap(s=>[s.title,...s.steps])].join(" "))};
});
export function instanceBackground(g,h) {
  return ["Dungeons","Raids"].includes(g.category)
    ? h("img",{class:"guideBackdrop359",src:guideArt359(g.title).backdrop,alt:"",loading:"lazy"}) : null;
}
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
    link(base,"All guides"),link("#/guides/exams","Mastery exams"),link("#/talents","Talent calculator"),
    link("#/guides/tools/buffs","Buffs"),link("#/guides/tools/attunements","Attunements"),
    link("#/community/raid-planner","Raid planner"),link(base+"/read/sources","Source directory"));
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
    if(!g){append("Guide unavailable",h("p",{text:"Choose a guide from the guide library."}),link(base,"Browse all guides","btn"));return;}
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
    append(g.title,h("div",{class:"fgHeading guideArt359","data-course":g.course},
      instanceBackground(g,h),badge(g),h("div",null,h("div",{class:"fgLabel",text:g.category+" · "+date}),h("p",{text:g.summary}))),
      g.course?link("#/guides/"+g.course,"Open the related course","btn"):null,
      h("div",{class:"fgLayout"},h("aside",null,h("h3",{text:"In this guide"}),jump,progress,
        h("p",{class:"small muted",text:"Checks reset when you leave. They do not affect course grades, raid progress or attendance."})),chapters),
      h("h3",{text:"References & next steps"}),
      g.category==="Classes"
        ? h("p",{class:"small muted"},"Talent examples use the 10 November snapshot of build 1.60.1.70755, adapted from ",
            ext({name:"Talents Forever",url:"https://talentsforever.com/"})," by Chris Baldwin under ",
            ext({name:"CC BY 4.0",url:"https://creativecommons.org/licenses/by/4.0/"}),". Confirm each tooltip in your current client.")
        : h("p",{class:"small muted",text:g.category==="Professions"
          ? "Recipe examples use Forever 1.60.1.71139 data from Mastercraft 2.4.2. Verify the recipe and required skill in your profession window."
          : g.category==="Preparation"
            ? "Quest, item and recipe examples draw on Forever Atlas 1.36.1 and Mastercraft 2.4.2. Check your character’s own progression."
            : "Route notes draw on DungeonJournal 3.0.8 and Forever Atlas 1.36.1. Map pins mark approaches. Check your own quest log."}),
      h("p",{class:"small muted",text:"The added exercises are Olympus practice suggestions. No live playtest is claimed."}),h("ul",{class:"fgSources"},srcs.map(a=>h("li",null,a))),
      h("p",{class:"small muted",text:"Use your current spellbook and encounter notes if a patch changes these instructions. Olympus channels set the assignments and loot rules."}),
      link(base,"Browse all guides","btn"));
    return;
  }
  append("Forever guides",link(base,"Browse all guides","btn"));
}
