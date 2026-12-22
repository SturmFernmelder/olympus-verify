// The planner receives an authorized snapshot. This view never requests
// another account, edits a draft, or stores a copy of an applicant's answers.
import { applicantSchedules406, usualMonday406 } from "./titan-schedules406.js";
import { holidays404, hours404 } from "./titan-week402.js";
import { weeklyIntervals402, weeklyRanges } from "./weekly-time394.js";
import { raidArt357 } from "./raid-art357.js";
import { raidClasses357 } from "./raid-ui357.js";
import { bosses404 } from "./titan-bosses404.js";

const roles={tank:"Tank",healer:"Healer",melee:"Melee DPS",ranged:"Ranged DPS"};
const sizes=[40,20,10];
const raids={40:"Onyxia’s Lair",20:"Hyjal Summit",10:"Barrow Deeps"};
const pretty=s=>s.replace(/(^|-)([a-z])/g,(_,dash,c)=>(dash?" ":"")+c.toUpperCase());
const fold=s=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().trim();
const server="America/Chicago";
const saved=new Intl.DateTimeFormat("en-US",{timeZone:server,month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
const date=new Intl.DateTimeFormat("en-US",{timeZone:server,month:"short",day:"numeric",year:"numeric"});
const total=(p,k)=>sizes.reduce((n,s)=>n+(p.attendance?.[s]?.[k]??0),0);
const joined=(p,s)=>p.attendance?.[s]?.attended>0||p.history.includes(s)||p.evidence?.[s]>0||p.evidence?.archived?.[s]>0;
const historyText=p=>p.attendance ? total(p,"attended")+" attended · "+total(p,"noShows")+" no-shows" : "Officer attendance unavailable";
const linkStatus=p=>p.verified?"Verified":p.linked?"Link needs review":"Entered manually";
const weekMask=(p,week)=>week==="usual"?p.hours:p.holidays?.[week];
const terms=values=>[...new Set(values)].sort().map(v=>[v,pretty(v)]);
const raidInterest=(p,size)=>p.sizes.includes(size)?"Yes":p.other.includes(size)?
  "Already in another team · "+({olympus:"OLYMPUS guild",outside:"Outside OLYMPUS"}[p.otherTeams?.[size]]??"Affiliation unanswered"):"No";

function raidHistory(h,p,size) {
  const row=p.attendance?.[size];
  if(!row)return null;
  const stat=(title,n,at)=>h("div",null,h("dt",{text:title}),h("dd",null,String(n),
    at?h("small",{text:"Last · "+date.format(at*1000)}):null));
  return h("dl",{class:"tv406-history"},
    row.responses!=null&&stat("RSVPs",row.responses),
    stat("Attended",row.attended,row.lastAttended),
    stat("No-shows",row.noShows,row.lastNoShow));
}

function raidCard(h,p,size){
  const art=raidArt357(raids[size]),clears=p.clears?.[size],interested=p.sizes.includes(size);
  const logs=p.evidence?.[size],earlier=p.evidence?.archived?.[size];
  return h("section",{class:"tv-raid tv406-raid"},
    h("div",{class:"tv-band"},h("img",{src:art.backdrop,alt:""}),h("img",{src:art.icon,width:36,height:36,alt:""}),
      h("div",null,h("strong",{text:raids[size]}),h("small",{text:size+" players"+(joined(p,size)?" · ★ Returning":"")}))),
    h("p",null,h("strong",{text:"Would join · "}),raidInterest(p,size)),
    size!==40&&h("p",null,h("strong",{text:"Would lead · "}),interested?(p.lead.includes(size)?"Yes":"No"):"Not applicable"),
    interested&&h("div",null,h("strong",{text:"Self-reported clears · "}),
      !Array.isArray(clears)?"Unanswered":!clears.length?"None yet":clears.length+" of "+bosses404[size].length,
      clears?.length?h("ul",null,clears.map(b=>h("li",{text:b}))):null,
      Array.isArray(clears)&&clears.length<bosses404[size].length&&h("details",null,
        h("summary",{text:"Not marked as cleared ("+(bosses404[size].length-clears.length)+")"}),
        h("ul",null,bosses404[size].filter(b=>!clears.includes(b)).map(b=>h("li",{text:b}))))),
    raidHistory(h,p,size),
    logs>0&&h("p",null,h("strong",{text:"Logged raid days · "}),String(logs)),
    earlier>0&&h("p",null,h("strong",{text:"Earlier attendance · "}),String(earlier)),
    p.sources411?.reports?.includes(size)&&h("p",{text:"Warcraft Logs · Participation confirmed"}),
    p.sources411?.sheet?.includes(size)&&h("p",{text:"Comms’ sheet · Planning only"}));
}

export function applicants406(h,answers,live,reviewHistory,observe){
  const byId=new Map(answers.map(p=>[p.id,p]));
  const names=new Map();
  for(const p of answers)names.set(p.name,(names.get(p.name)??0)+1);
  const titles=new Map(answers.map((p,i)=>[p.id,p.name+(names.get(p.name)>1?" · Response "+(i+1):"")]));
  const icon=(p,n)=>raidClasses357.includes(p.cls)&&h("img",{class:"rp-emblem",width:n,height:n,src:"/static/wow/class-"+p.cls+".png",alt:""});
  const text=(tag,value,cls)=>h(tag,{text:value,class:cls});
  const cell=(label,value)=>h("div",null,text("dt",label),text("dd",value));
  const fullName=p=>titles.get(p.id);
  function open(p,trigger) {
    if(!live()||!trigger.isConnected)return;
    const host=trigger.closest(".tv409")??trigger.closest(".tv400");
    if(!host||host.querySelector("dialog[open]"))return;
    const close=h("button",{type:"button",class:"btn small",text:"Close submission",autofocus:true,onclick:()=>panel.close()});
    const noShows=total(p,"noShows");
    const panel=h("dialog",{class:"tva-detail406","aria-label":"Submission for "+fullName(p),
      onclose:()=>{panel.remove();if(live()&&trigger.isConnected)trigger.focus({preventScroll:true});}},
      h("div",{class:"tv406-heading"},icon(p,42),h("div",null,text("h3",fullName(p)),
        text("small",[p.accountLabel,p.guild,linkStatus(p)].filter(Boolean).join(" · "))),close),
      h("div",{class:"tv406-body"},
        h("div",{class:"tv406-bar"},text("strong",historyText(p),noShows>=2?"tv406-warn":null),
          p.updated?text("small","Updated "+saved.format(p.updated*1000)):null),
        h("dl",{class:"tv406-facts"},
          cell("First name",p.first),cell("Last name",p.last),cell("Class",pretty(p.cls)),cell("Specialization",pretty(p.spec)),
          cell("Main role",roles[p.role]),cell("Flex roles",p.flex.map(r=>roles[r]).join(", ")||"None"),
          cell("Standby",p.standby?"Yes":"No"),cell("Character source",p.linked?"Linked character":"Manual entry")),
        h("div",{class:"tv406-notes"},text("strong","Applicant notes"),text("p",p.notes||"No notes submitted.")),
        text("h4","Raid choices and attendance"),
        text("p",(p.attendance?"Officer records cover the account across characters.":"Officer records are unavailable. Missing history never counts as a no-show.")+
          (reviewHistory?" Check Raid analysis for other evidence of participation.":" A raid can appear in multiple sources. Count it once."),"muted"),
        reviewHistory&&h("div",null,h("button",{class:"btn small",type:"button",text:"Review raid history",onclick:()=>{
          if(!live())return;
          panel.close();
          reviewHistory(p.sharedId);
        }})),
        h("div",{class:"tv406-cards"},sizes.map(size=>raidCard(h,p,size))),
        text("h4","Availability · "+p.zone),
        text("p","Each day follows the player’s local clock. Chicago server time appears below each interval.","muted"),
        applicantSchedules406(h,p)));
    host.append(panel);
    panel.showModal();
    panel.scrollTop=0;
    observe?.(panel,p);
  }
  // Resolve the original reply even when the suggested roster has removed
  // an obsolete flex choice. Similar display names never determine identity.
  function link(player,caption){
    const p=byId.get(player.id);
    if(!p)return text("span","Unavailable");
    return h("button",{type:"button",class:"tva-open406","aria-haspopup":"dialog",
      "aria-label":"View full submission for "+fullName(p),text:caption||fullName(p),
      onclick:e=>open(p,e.currentTarget)});
  }
  let mounted;
  function view(){
    if(mounted)return mounted;
    const main=h("section",{class:"tva-directory406","aria-label":"All applicants"});
    const controls=h("div",{class:"tv406-grid"}),list=h("div",{class:"tv406-results"});
    const tally=h("strong",{role:"status","aria-live":"polite"});
    const search=h("input",{type:"search","aria-label":"Search applicants",placeholder:"Character, Discord, guild, class or role",autocomplete:"off",oninput:draw});
    const pickers=[];
    const options=(any,items)=>[["",any],...items].map(([value,label])=>h("option",{value,text:label}));
    function filter(title,id,any,items,onchange){
      const el=h("select",{"aria-label":"Applicant "+id,onchange:()=>{onchange?.();draw();}},options(any,items));
      controls.append(h("label",null,title,el));pickers.push(el);return el;
    }
    function refreshSpecs(){
      const previous=spec.value;
      spec.replaceChildren(...options("All specs",terms(answers.filter(p=>!cls.value||p.cls===cls.value).map(p=>p.spec))));
      if([...spec.options].some(o=>o.value===previous))spec.value=previous;
    }
    const cls=filter("Class","class","All classes",terms(answers.map(p=>p.cls)),refreshSpecs);
    const spec=filter("Specialization","specialization","All specs",terms(answers.map(p=>p.spec)));
    const role=filter("Main or flex role","role","All roles",Object.entries(roles));
    const raid=filter("Would join","raid","Any answer",sizes.map(s=>[s,s+" · "+raids[s]]));
    const lead=filter("Would lead","leadership","Any answer",[["any","Can lead"],["20","Hyjal · 20"],["10","Barrow · 10"],["none","No offer"]]);
    const attendance=filter("Officer attendance","attendance","Any history",[["returning","Returning"],["noshow","Any no-show"],["repeat","2+ no-shows"],["unknown","Unavailable"]]);
    const week=filter("Schedule","week","Usual week",holidays404.map(w=>[w.monday,w.label]));
    week.options[0].value="usual";
    const availability=filter("Availability","availability","Any reply",[["available","Has hours"],["unavailable","Unavailable"],["unanswered","Unanswered"]]);
    const day=filter("Chicago day","day","Any day",["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"].map((n,i)=>[i,n]));
    const hour=filter("Chicago start","hour","Any time",Array.from({length:24},(_,i)=>[i,(i%12||12)+(i<12?" am":" pm")]));
    const sort=filter("Sort by","sort","Character",[["updated","Latest reply"],["attendance","Most attended"],["missed","Most no-shows"]]);
    const reset=h("button",{type:"button",class:"btn small",text:"Clear filters",onclick:()=>{
      for(const el of pickers)el.selectedIndex=0;
      refreshSpecs();search.value="";draw();search.focus();
    }});
    const calendar=new Map();
    function timeMatches(p){
      const mask=weekMask(p,week.value);
      if(availability.value==="unanswered"&&mask!=null)return false;
      if(availability.value==="unavailable"&&(!mask||mask.includes("1")))return false;
      if(availability.value==="available"&&!mask?.includes("1"))return false;
      if(!day.value&&!hour.value)return true;
      // Chicago can still be on Sunday when the applicant is already
      // answering for next Monday. Let the planner check adjacent weeks.
      const usual=week.value==="usual",monday=usual?usualMonday406():week.value;
      if(!calendar.has(monday))calendar.set(monday,{cells:weeklyIntervals402(server,monday),ranges:new Map()});
      const {cells,ranges}=calendar.get(monday);
      try{
        if(!ranges.has(p.id))ranges.set(p.id,weeklyRanges(usual?{zone:p.zone,hours:p.hours}:p,server,monday,!usual));
      }catch(error){if(error instanceof RangeError)return false;throw error;}
      return cells.some((intervals,i)=>(!day.value||Math.floor(i/24)===Number(day.value))&&(!hour.value||i%24===Number(hour.value))&&
        intervals.some(slot=>ranges.get(p.id).some(r=>hour.value?r.start<=slot.start&&r.end>=slot.end:r.start<slot.end&&r.end>slot.start)));
    }
    function eligible(p){
      const s=Number(raid.value),l=lead.value;
      if(cls.value&&cls.value!==p.cls||spec.value&&spec.value!==p.spec||s&&!p.sizes.includes(s))return false;
      if(role.value&&p.role!==role.value&&!p.flex.includes(role.value))return false;
      if(l==="any"?!p.lead.length:l==="none"?p.lead.length:l&&!p.lead.includes(Number(l)))return false;
      if(attendance.value==="returning"&&!(s?[s]:sizes).some(n=>joined(p,n)))return false;
      if(attendance.value==="unknown"&&p.attendance)return false;
      if(["noshow","repeat"].includes(attendance.value)&&total(p,"noShows")<(attendance.value==="repeat"?2:1))return false;
      const terms=fold([p.name,p.accountLabel,p.guild,pretty(p.cls),pretty(p.spec),roles[p.role],...p.flex.map(r=>roles[r])].join(" "));
      return fold(search.value).split(/\s+/).every(t=>terms.includes(t))&&timeMatches(p);
    }
    const alpha=(a,b)=>fullName(a).localeCompare(fullName(b),"en",{sensitivity:"base",numeric:true});
    function rank(p){
      if(sort.value==="updated")return p.updated||0;
      if(!sort.value)return 0;
      return p.attendance?total(p,sort.value==="missed"?"noShows":"attended"):-1;
    }
    function draw(){
      if(!live())return;
      const noHours=["unavailable","unanswered"].includes(availability.value);
      for(const field of [day,hour]){
        field.disabled=noHours;
        if(noHours)field.value="";
      }
      const visible=answers.filter(eligible).sort((a,b)=>rank(b)-rank(a)||alpha(a,b));
      tally.textContent=visible.length+" of "+answers.length+" applicants";
      list.replaceChildren(...visible.map(p=>{
        const leads=p.lead.map(s=>"Can lead "+s),previous=sizes.filter(n=>joined(p,n));
        const badges=[...leads,previous.length&&"★ Returning "+previous.join("/"),p.standby&&"Standby"].filter(Boolean);
        return h("article",{class:"tv406-row"},
          h("div",{class:"tv406-person"},icon(p,34),h("div",null,link(p),text("small",[p.accountLabel,p.guild].filter(Boolean).join(" · ")))),
          h("div",null,text("strong",pretty(p.spec)+" "+pretty(p.cls)),text("small",roles[p.role]+(p.flex.length?" · Flex "+p.flex.map(r=>roles[r]).join(", "):""))),
          h("div",null,text("strong",p.sizes.length?p.sizes.join(" / ")+" players":"No raids selected"),text("small",badges.join(" · ")||linkStatus(p))),
          h("div",null,text("strong",day.value||hour.value?"Available · Chicago":hours404(weekMask(p,week.value))),
            (day.value||hour.value)&&text("small","Local week · "+hours404(weekMask(p,week.value))),
            text("small",historyText(p),total(p,"noShows")>=2?"tv406-warn":null)));
      }));
      if(!visible.length)list.append(text("p",answers.length?"No matches. Try clearing a filter.":"No submissions yet.","muted"));
    }
    controls.append(reset);
    main.append(h("div",{class:"tv406-bar"},text("h3","Titan Vanguard applicants"),tally),
      h("label",{class:"tv406-search"},"Search applicants",search),controls,
      text("p","Choose a name to read the full submission. Availability reflects each local week. Chicago day and start filters include hours that cross week boundaries. A start requires the full hour. No-shows include all visible raid sizes.","muted"),list);
    draw();mounted=main;return main;
  }
  return {view,link};
}
