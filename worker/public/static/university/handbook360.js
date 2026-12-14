// The reader shares the existing guide route. Navigation, filters and checkmarks
// are scoped to this view. No member identity or progress leaves the page.
import {grid} from "./guide-grid363.js";
import {assemble} from "./handbook-world360.js";
import * as classes from "./handbook-classes360.js";
import * as craft from "./handbook-craft360.js";
import * as instances from "./handbook-instances360.js";
import * as settings from "./handbook-settings360.js";
import * as practice from "./handbook-practice360.js";
import * as collect from "./handbook-collect360.js";
import * as launch from "./handbook-launch360.js";

import {fieldSteps} from "./handbook-steps361.js";
import {relatedChapters} from "./handbook-related362.js";
const experts = {...classes,...craft,...instances,...practice,...settings,...collect,...launch};
export function bookFor(g,d,db) {
  const book=assemble(g,{games:d?.games||[],facts:d?.facts||[]},db,experts);
  return book && fieldSteps(g,d,db,book);
}
const fold = v=>String(v).normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f'’]/g,"");
const go = node=>{node.focus({preventScroll:true});node.scrollIntoView({block:"start"});};
const label = (s,i)=> (i+1)+". "+s.title;

function relatedNav(source,book,chapters,reset,h) {
  const rows=[];
  for(const {id,chapter,guide} of relatedChapters(source)){
    if(id===source){
      // Reuse chapter navigation even if the current search hid the match.
      const i=book.sections.findIndex(s=>s.title===chapter);
      if(i<0)continue;
      const {jump,node}=chapters[i];
      rows.push(h("li",{class:"bkNav"},h("button",{class:"btn small",type:"button",text:chapter,
        "aria-label":chapter+" · jump within this guide",
        onclick:()=>{if(node.hidden)reset();jump.click();}})));
    }else{
      rows.push(h("li",null,h("a",{href:"#/guides/source/guides/"+id,text:guide,
        "aria-label":guide+" · open guide and search for "+chapter}),
        h("p",{class:"small",text:"In that guide, search for “"+chapter+"”."})));
    }
  }
  return rows.length?h("nav",{class:"libAppendix","aria-label":"Related chapters"},
    h("h3",{text:"Related chapters"}),h("ul",null,rows)):null;
}

export function renderBook(g,detail,db,h,external) {
  const book=bookFor(g,detail,db);
  if(!book?.sections.length)throw Error("Missing handbook chapter");
  const count=h("span",{role:"status",class:"small"});
  const index=h("nav",{class:"bkIndex","aria-label":"Olympus chapters",tabindex:-1});
  const positions=h("div",{class:"bkLinks"});
  const checkboxes=[];
  const find=h("input",{type:"search",placeholder:"Find a chapter, item or place…","aria-label":"Search within this guide",maxlength:90,autocomplete:"off"});
  function reset(){find.value="";filter();}
  const clear=h("button",{class:"btn small",type:"button",text:"Show all",onclick:()=>{reset();find.focus();}});
  const checked=h("span",{class:"small",role:"status"});
  function update(){checked.textContent=checkboxes.filter(n=>n.checked).length+" of "+checkboxes.length+" chapters read on this visit";}
  const chapters=book.sections.map((s,i)=>{
    const head=h("h3",{tabindex:-1,text:label(s,i)});
    const box=h("input",{type:"checkbox",onchange:update});
    checkboxes.push(box);
    const sheet=s.rows?.length?grid(s,h):null;
    const node=h("section",{class:"bkChapter"},head,s.steps.map(text=>h("p",{text})),
      sheet?.node,
      h("div",{class:"bkFoot"},h("label",null,box," Mark read"),
        h("button",{type:"button",text:"Back to chapters",onclick:()=>go(index)})));
    const jump=h("button",{type:"button",text:label(s,i),onclick:()=>go(head)});
    const key=fold([s.title,...s.steps,...(s.rows||[]).flat()].join(" "));
    return {node,jump,key,sheet};
  });
  function filter(){
    const words=fold(find.value).trim().split(/\s+/);
    let n=0;
    for(const c of chapters) {
      const visible=words.every(w=>c.key.includes(w));
      c.node.hidden=c.jump.hidden=!visible;
      if(visible){n++;c.sheet?.filter(find.value);}
    }
    count.textContent=n?n+" of "+chapters.length+" chapters":"No match. Try a shorter term or show all chapters.";
  }
  update();filter();find.oninput=filter;
  positions.append(...chapters.map(c=>c.jump));
  index.append(h("div",{class:"bkNav"},find,clear,count),positions,checked);
  const info=book.basis.map(t=>h("li",null,t.startsWith("https://")?external(h,t):t));
  if(book.talents||book.kind==="class"||book.kind==="equipment")info.push(h("li",null,"Talent data adapted from ",
    h("a",{href:"https://talentsforever.com/",target:"_blank",rel:"noopener noreferrer",text:"Talents Forever"})," under ",
    h("a",{href:"https://creativecommons.org/licenses/by/4.0/",target:"_blank",rel:"noopener noreferrer",text:"CC BY 4.0"}),"."));
  return h("article",{class:"bkBook"},h("h2",{text:book.title}),
    book.gap?h("p",{class:"libCaution",text:book.gap}):null,
    h("p",{class:"small muted",text:"Olympus • Forever 1.60.1 • "+book.sections.length+" chapters. Based on game records and reference research. No separate in-game test for this edition."}),
    relatedNav(g.id,book,chapters,reset,h),index,chapters.map(c=>c.node),h("details",{class:"libAppendix"},h("summary",{text:"Game data and credits"}),h("ul",null,info),
      h("p",{text:"Source dates and version labels below belong to the linked reference. Local snapshots can differ from your current client. Olympus channels set raid assignments and loot rules."})));
}
