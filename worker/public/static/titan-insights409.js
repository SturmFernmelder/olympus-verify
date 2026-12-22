// Private, disposable analysis. No draft object, browser persistence or poll
// editor crosses this boundary. All times come from the authorized read.
import { plan409, goals409, preview415 } from "./titan-plan409.js";
import { raidArt357 } from "./raid-art357.js";
import { raidClasses357 } from "./raid-ui357.js";
import { applicants406 } from "./titan-applicants406.js";
import { publish414 } from "./titan-publish414.js";

const titles={40:"Onyxia’s Lair",20:"Hyjal Summit",10:"Barrow Deeps"};
const roles={tank:"Tank",healer:"Healer",melee:"Melee",ranged:"Ranged"};
const sizes=[40,20,10];
const server="America/Chicago";
const clock=new Intl.DateTimeFormat("en-US",{timeZone:server,hour:"numeric",minute:"2-digit",timeZoneName:"short"});
const date=new Intl.DateTimeFormat("en-US",{timeZone:server,weekday:"short",month:"short",day:"numeric"});
const local=new Intl.DateTimeFormat("en-US",{weekday:"short",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
const dayTime=start=>date.format(start*1000)+" · "+clock.format(start*1000);
const localTime=run=>"Your time · "+local.formatRange(run.start*1000,(run.start+run.duration*3600)*1000);
const runKey=run=>[run.size,run.duration,run.start].join("-");
const prior=(p,size)=>p.history?.includes(size)||p.attendance?.[size]?.attended>0||p.evidence?.[size]>0||p.evidence?.archived?.[size]>0;
const pretty=s=>s.replace(/(^|-)([a-z])/g,(_,dash,c)=>(dash?" ":"")+c.toUpperCase());
const counts=slots=>Object.fromEntries(Object.keys(roles).map(r=>[r,slots.filter(s=>s?.role===r).length]));
const mix=n=>Object.entries(roles).map(([r,name])=>n[r]+" "+name.toLowerCase()).join(" · ");
const seats=run=>run.teams.flatMap(t=>t.slots).filter(Boolean);
const isReady=run=>run.teams.every(t=>t.slots.every(Boolean)&&(run.size===40||t.lead));
const button=(h,text,onclick)=>h("button",{class:"btn small",type:"button",text,onclick});
const span=(h,text,cls="muted")=>h("span",{class:cls,text});
const text=(h,s,cls="muted")=>h("p",{class:cls,text:s});

function player(h,p,size,link,role=p.role){
  const past=p.attendance?.[size], logs=p.evidence?.[size], earlier=p.evidence?.archived?.[size];
  const history=[past?.attended>0&&past.attended+" officer records",earlier&&earlier+" earlier",
    logs&&logs+" logged "+(logs===1?"day":"days"),
    size===20&&p.evidence?.pulls&&p.evidence.pulls+"/10 pulls on Dec 20"].filter(Boolean);
  return h("li",{class:"tv409-person"},
    raidClasses357.includes(p.cls)&&h("img",{width:26,height:26,src:"/static/wow/class-"+p.cls+".png",alt:""}),
    h("div",null,link(p),
      h("small",{text:roles[role]+(role!==p.role?" (flex)":"")+" · "+pretty(p.spec)+" "+pretty(p.cls)}),
      prior(p,size)&&h("small",{class:"tv409-good",text:"★ Returning"+(history.length?" · "+history.join(" · "):"")}),
      p.lead?.includes(size)&&h("small",{class:"tv409-lead",text:"Volunteer lead"})));
}

// A reviewed log can match a manual poll entry even when there is no current
// membership link. Only the fenced analysis may identify which case applies.
function historyPanel(h,people,reviewId,previous,link,freshness){
  const bySize=get=>sizes.filter(s=>get(s)>0).map(s=>s+"p × "+get(s)).join(" · ");
  const rows=people.map(p=>({p,official:bySize(s=>p.attendance?.[s]?.attended),
    earlier:bySize(s=>p.evidence?.archived?.[s]),logs:bySize(s=>p.evidence?.[s])}));
  const unlinked=rows.filter(r=>!r.p.attendance);
  const hasRecord=r=>Boolean(r.official||r.earlier||r.logs);
  const target=reviewId&&rows.find(r=>r.p.sharedId===reviewId);
  const count=test=>rows.filter(test).length;
  const coverage=unlinked.length?unlinked.length+" without a current member link":rows.length?"All replies linked":"No replies yet";
  const summary=h("summary",null,h("strong",{text:"Raid history · "+coverage}),
    span(h,count(r=>r.official||r.earlier)+" with officer records · "+count(r=>r.logs)+" in logs · "+
      count(r=>!hasRecord(r))+" without visible evidence","tv409-summary"));
  const groups=[
    ["all","All applicants",()=>true],
    ["unlinked","No member link",r=>!r.p.attendance],
    ["logs","In combat logs",r=>Boolean(r.logs)],
    ["reports","Warcraft Logs",r=>!!r.p.sources411?.reports?.length],
    ["sheet","Comms’ sheet",r=>!!r.p.sources411?.sheet?.length],
    ["unknown","No visible evidence",r=>!hasRecord(r)]
  ];
  const selected=previous?.querySelector("select")?.value??(reviewId||!unlinked.length?"all":"unlinked");
  const filter=h("select",{"aria-label":"Raid history filter","data-action":"coverage",onchange:draw},
    groups.map(([value,label,test])=>h("option",{value,selected:value===selected,text:label+" ("+count(test)+")"})));
  const list=h("ul",{class:"tv410-list","aria-label":"Participation by applicant"});
  function draw(){
    const test=groups.find(([id])=>id===filter.value)[2];
    const visible=rows.filter(test).sort((a,b)=>Number(b===target)-Number(a===target)||a.p.name.localeCompare(b.p.name));
    list.replaceChildren(...visible.map(row=>{
      const {p,official,earlier,logs}=row;
      const recent=p.evidence?.recent;
      const sizesFor=key=>sizes.filter(n=>p.sources411?.[key]?.includes(n)).join("/");
      const reports=sizesFor("reports"),sheet=sizesFor("sheet");
      return h("li",{class:row===target?"tv410-target":""},
        h("div",null,link(p),h("small",{text:[p.accountLabel,p.guild].filter(Boolean).join(" · ")}),
          !p.attendance&&span(h,"No member link","tv409-warn")),
        h("div",null,span(h,"Officer attendance"),
          h("strong",{text:official||(p.attendance?"No recent visits recorded":"Unavailable")}),
          earlier&&h("small",{text:"Earlier · "+earlier})),
        h("div",null,span(h,"Combat log days"),
          h("strong",{text:logs||"No matching logs",class:logs?"tv409-good":""}),
          logs&&recent>0&&h("small",{text:"Last · "+date.format(recent*1000)}),
          reports&&h("small",{text:"Warcraft Logs · "+reports+" players"}),
          sheet&&h("small",{text:"Comms’ sheet · "+sheet+" players · Planning only"+(p.sources411.sheetDates?.length?" · "+p.sources411.sheetDates.join(", "):"")})));
    }));
    if(!visible.length)list.append(h("li",{text:"No applicants match this filter."}));
    list.scrollTop=0;
  }
  draw();
  return h("details",{class:"tv410-history",open:previous?.open??Boolean(reviewId)},
    summary,
    reviewId&&!target&&text(h,"The original reply changed or was withdrawn. Reload saved replies before reviewing it again.","tv409-warn"),
    h("div",{class:"tv409-head"},text(h,"Raid size × count · A player can appear in multiple sources."),filter),
    freshness&&text(h,freshness,"tv409-summary tv411-status"),
    text(h,"Comms’ checkmarks show interest. Only confirmed participation counts toward returning status."),
    unlinked.length>0&&text(h,"Officer attendance requires a current member link. PRIME members can verify in #olympus-verify. Sister guild verification is pending. Missing records never count as a no-show."),
    list,
    text(h,"Logs and attendance count once per player, raid size and raid day for planning. The day starts at 6 AM Chicago time. Source totals can overlap. Participation summaries last up to 365 days while the poll reply is active."));
}

function needs({tank,healer,dps}){
  return [[tank,"tank"],[healer,"healer"],[dps,"DPS"]].filter(([n])=>n>0)
    .map(([n,r])=>n+" "+r+(r!=="DPS"&&n>1?"s":"")).join(", ");
}

function lineup(h,run,showHistory,link){
  const {size,teams,alternates}=run;
  return h("div",{class:"tv409-layout"},
    text(h,dayTime(run.start)+" – "+clock.format((run.start+run.duration*3600)*1000)+" · "+run.duration+" h · "+run.pool.length+" available","tv409-time"),
    text(h,"Target per team · "+mix(goals409[size])+". Melee and ranged can trade damage seats."),
    teams.map(({lead,slots},i)=>{
      const n=counts(slots), need=goals409[size];
      const gaps=needs({tank:need.tank-n.tank,healer:need.healer-n.healer,dps:need.melee+need.ranged-n.melee-n.ranged});
      const chosen=slots.filter(Boolean);
      const ranged=chosen.filter(s=>s.role==="ranged"&&s.person.role==="ranged").length;
      return h("section",{class:"tv409-team"},
        h("h4",{text:(teams.length===2?"Team "+(i?"B":"A"):"Suggested lineup")+" · "+chosen.length+"/"+size}),
        text(h,mix(n)+(showHistory?" · "+chosen.filter(s=>prior(s.person,size)).length+" returning":""),"tv409-summary"),
        gaps&&text(h,"Recruit "+gaps+".","tv409-warn"),
        size!==40&&(lead?h("p",{class:"tv409-good"},"Suggested lead · ",link(lead)):text(h,"Needs a volunteer lead","tv409-warn")),
        size!==40&&ranged<(size===10?2:5)&&text(h,"Check ranged coverage and confirm flex roles before inviting.","tv409-warn"),
        h("div",{class:"tv409-groups"},Array.from({length:size/5},(_,g)=>
          h("div",null,h("h5",{text:"Group "+(g+1)}),
            h("ul",null,slots.slice(g*5,g*5+5).map(s=>s?player(h,s.person,size,link,s.role):h("li",{class:"tv409-empty",text:"Open place"})))))));
    }),
    [true,false].map(standby=>{
      const others=alternates.filter(p=>Boolean(p.standby)===standby);
      return others.length>0&&h("details",null,h("summary",{text:(standby?"Standby volunteers":"Other available players")+" ("+others.length+")"}),
        h("ul",{class:"tv409-groups"},others.map(p=>player(h,p,size,link))));
    }));
}

function card(h,size,run,open,selected,showHistory){
  const art=raidArt357(titles[size]), total=run?run.teams.length*size:size;
  const filled=run?seats(run):[],missing=total-filled.length;
  const action=button(h,"View groups",open);
  action.setAttribute("aria-pressed",String(selected));
  return h("div",{class:"tv-raid"+(selected?" tv409-current":"")},
    h("div",{class:"tv-band"},h("img",{src:art.backdrop,alt:""}),h("img",{src:art.icon,alt:"",width:36,height:36}),
      h("div",null,h("small",{text:(total>size?"2 × ":"")+size+" players"}),h("strong",{text:titles[size]}))),
    run?h("div",{class:"tv409-card"},
      span(h,isReady(run)?"Full composition":missing?"Short "+missing+" · recruit":"Lead needed",isReady(run)?"tv409-good":"tv409-warn"),
      h("strong",{text:dayTime(run.start)}),
      span(h,run.duration+" h · "+filled.length+"/"+total+" placed · "+run.pool.length+" available"),
      span(h,(showHistory?filled.filter(s=>prior(s.person,size)).length+" returning · ":"")+filled.filter(s=>s.role!==s.person.role).length+" flex"),
      action):text(h,"No separate window fits. Check daily peaks below."));
}

function pairedNight(h,{ony,hyjal,overlap,gaps,selected},inspect){
  const recruit=needs(gaps);
  const leg=run=>{
    const view=button(h,"View "+(run===ony?"Onyxia":"Hyjal"),()=>inspect(run));
    view.dataset.action="pair"+run.size;
    return h("div",null,h("strong",{text:clock.format(run.start*1000)+" · "+titles[run.size]}),
      span(h,seats(run).length+"/"+run.size+" placed · "+run.duration+" h"),view);
  };
  return h("section",{class:"tv411-night","aria-label":"Onyxia and Hyjal on one night"},
    h("div",{class:"tv409-head"},
      h("h4",{text:(selected?"Recommended":"Alternative")+" · Onyxia → Hyjal"}),
      span(h,date.format(ony.start*1000)+" · "+(ony.duration+hyjal.duration)+" h","tv409-summary")),
    h("div",{class:"tv411-legs"},leg(ony),leg(hyjal)),
    text(h,overlap+" placed in both groups · "+localTime({start:ony.start,duration:ony.duration+hyjal.duration}),"tv409-good"),
    recruit&&text(h,"Fill Onyxia with guild members or PUGs · "+recruit+".","tv409-warn"),
    !isReady(hyjal)&&text(h,"Hyjal still needs seats filled or a volunteer lead. Check its roster before scheduling.","tv409-warn"));
}

function windowCard(h,run,other,link,showHistory,choose,label,warning){
  const placed=seats(run),total=run.size*run.teams.length;
  const only=other&&run.pool.filter(p=>!other.has(p.id));
  const open=button(h,"View groups",()=>choose(run));
  open.setAttribute("aria-label","View "+titles[run.size]+" groups · "+dayTime(run.start)+" · "+run.duration+" h");
  open.dataset.action=(label?"preview":"inspect")+runKey(run);
  return h("div",{class:"tv411-window"},
    label&&span(h,label,"tv409-summary"),
    h("h4",{text:titles[run.size]+" · "+run.duration+" h"}),
    h("strong",{text:dayTime(run.start)+(label?" – "+clock.format((run.start+run.duration*3600)*1000):"")}),span(h,localTime(run)),
    warning&&text(h,warning,"tv409-warn"),
    text(h,run.pool.length+" available · "+placed.length+"/"+total+" placed"+
      (showHistory?" · "+placed.filter(s=>prior(s.person,run.size)).length+" returning":""),"tv409-summary"),
    text(h,mix(counts(placed))),
    !isReady(run)&&text(h,[placed.length<total&&(total-placed.length)+" open",run.size!==40&&run.teams.some(t=>!t.lead)&&"Lead needed"].filter(Boolean).join(" · "),"tv409-warn"),
    only?.length>0&&h("details",null,h("summary",{text:"Only available here ("+only.length+")"}),
      h("ul",null,only.map(p=>h("li",null,link(p))))),
    open);
}

// Keep only the selected window keys. Each new analysis resolves both
// rosters from the same authorized snapshot, including any withdrawals.
function compare(h,week,selected,choose,link,showHistory){
  const days=new Map();
  const result=h("section",{class:"tv411-comparison","aria-label":"Selected raid times"});
  const instruction=h("p",{role:"status",class:"tv409-summary"});
  const clear=button(h,"Clear comparison",()=>{
    const last=days.get(selected.at(-1));
    selected.length=0;
    draw();
    last?.cell.focus();
  });
  const monday=Date.parse(week.monday+"T12:00:00Z");
  function day(p,i,best){
    const label=date.format(monday+i*86400000);
    if(!p)return h("div",{class:"tv411-quiet"},span(h,label),span(h,"—"));
    const key=runKey(p.run),top=p.start===best?.start;
    const cell=h("button",{type:"button",class:top?"tv409-peak":"",
      "aria-label":titles[p.run.size]+" · "+p.run.duration+" h · "+dayTime(p.start)+" · "+p.count+" available"+(top?" · peak":""),
      "data-action":"date"+key,onclick:()=>{
        if(selected.includes(key))selected.splice(selected.indexOf(key),1);
        else {
          if(selected.length===2)selected.shift();
          selected.push(key);
        }
        draw();
        cell.focus({preventScroll:true});
        cell.scrollIntoView({block:"nearest"});
      }},
      span(h,label),h("strong",{text:p.count}),h("small",{text:clock.format(p.start*1000)}));
    days.set(key,{cell,run:p.run});
    return cell;
  }
  function draw(){
    for(const [key,{cell}] of days)cell.setAttribute("aria-pressed",String(selected.includes(key)));
    if(!selected.length){result.remove();return;}
    const [a,b]=selected.map(key=>days.get(key).run);
    const ids=run=>new Set(run.pool.map(p=>p.id));
    const first=ids(a),second=b&&ids(b);
    const shared=second&&a.pool.filter(p=>second.has(p.id)).length;
    instruction.textContent=b?shared+" available for both · "+(first.size-shared)+" only for the first · "+(second.size-shared)+" only for the second":
      "Choose another date to compare availability and group composition.";
    result.replaceChildren(h("div",{class:"tv409-head"},instruction,clear),
      h("div",{class:"tv411-legs"},windowCard(h,a,second,link,showHistory,choose),
        b&&windowCard(h,b,first,link,showHistory,choose)));
    days.get(selected.at(-1)).cell.closest(".tv409-row").append(result);
  }
  const panel=h("details",{class:"tv409-compare"},h("summary",{text:"Compare daily peaks and other durations"}),
    text(h,"Select up to two dates. A third replaces the oldest. Counts cover the entire run in Chicago time. Green marks peak turnout. Alternatives can overlap other raids."),
    week.comparisons.map(({size,duration,days:peaks,best,skipped})=>
      h("div",{class:"tv409-row"},
        h("div",{class:"tv409-head"},h("strong",{text:titles[size]+" · "+duration+" h"}),
          best?span(h,"Peak · "+best.pool.length+" available","tv409-good"):span(h,"No window")),
        h("div",{class:"tv409-days"},peaks.map((p,i)=>day(p,i,best))),
        skipped>0&&text(h,skipped+" unreadable availability grids excluded.","tv409-warn"))));
  for(let i=selected.length-1;i>=0;i--)if(!days.has(selected[i]))selected.splice(i,1);
  draw();
  return panel;
}

// The picker keeps coordinates only. Resolve even a pinned roster afresh
// from the current authorized week when replies or permissions change.
function tryTime415(h,week,state,link,showHistory){
  const monday=Date.parse(week.monday+"T12:00:00Z");
  const option=(value,text,disabled=false)=>h("option",{value,text,disabled});
  const field=(label,key)=>h("select",{"aria-label":label,"data-action":"custom-"+key,onchange:draw});
  const raid=field("Preview raid","raid"),day=field("Preview day","day");
  const duration=field("Preview duration","duration"),start=field("Preview start","start");
  const compareWith=field("Compare with","reference");
  const label=(name,control)=>h("label",null,name,control);
  const summary=h("p",{class:"tv409-summary",role:"status"});
  const cards=h("div",{class:"tv411-legs"});
  const groups=h("section",{class:"tv415-groups",tabindex:"-1"});
  const pin=button(h,"Pin this time",()=>{
    state.pin=state.pin?null:{size:state.size,start:state.start,duration:state.duration};
    state.inspect=null;
    draw();
  });
  pin.dataset.action="custom-pin";
  raid.append(...sizes.map(s=>option(s,titles[s]+" · "+s)));
  raid.value=state.size??20;
  compareWith.append(option("week","Weekly peak"),option("day","Daily peak"));
  compareWith.value=state.reference??"week";
  const rowFor=({size,duration})=>week.comparisons.find(c=>c.size===size&&c.duration===duration);
  function warning(run){
    if(run.conflict)return "Overlaps a calendar event. Comparison only.";
    if(run.conflict===null)return "Calendar unavailable. Check for conflicts.";
    const sameDay=week.choices.filter(r=>r.size!==run.size&&date.format(r.start*1000)===date.format(run.start*1000));
    const clash=sameDay.find(r=>run.start<r.start+r.duration*3600&&r.start<run.start+run.duration*3600);
    if(clash)return "Overlaps the proposed "+titles[clash.size]+" run.";
    if(sameDay.reduce((hours,r)=>hours+r.duration,run.duration)>4)return "Exceeds four hours with the other proposed raids that day.";
  }
  function draw(event){
    const changed=event?.target;
    const size=Number(raid.value);
    const rows=week.comparisons.filter(c=>c.size===size);
    const proposal=week.choices.find(r=>r.size===size);
    if(!changed||changed===raid){
      duration.replaceChildren(...rows.map(c=>option(c.duration,c.duration+" h")));
      duration.value=rows.find(c=>c.duration===state.duration)?.duration??proposal?.duration??rows[0].duration;
    }
    const row=rowFor({size,duration:Number(duration.value)});
    const initial=proposal?.duration===row.duration?proposal:row.best;
    const previous=state.start??initial?.start;
    const typical=row.times.find(t=>t.start===previous);
    const wantedDay=changed===day?Number(day.value):state.day??typical?.day;
    const available=new Set(row.times.map(t=>t.day));
    const index=available.has(wantedDay)?wantedDay:row.times[0]?.day;
    if(!changed||changed===raid||changed===duration){
      day.replaceChildren(...Array.from({length:7},(_,i)=>option(i,date.format(monday+i*86400000),!available.has(i))));
      day.disabled=index===undefined;
      if(!day.disabled)day.value=index;
    }
    const times=row.times.filter(t=>t.day===index);
    if(!changed||changed===day||changed===raid||changed===duration){
      // Preserve wall time on a different day. A fall-back date has two
      // distinct instants for 1 AM, identified by their zone abbreviation.
      const minute=state.minute??typical?.minute??19*60;
      const selected=times.find(t=>t.start===previous)??times.find(t=>t.minute>=minute)??times.at(-1);
      start.replaceChildren(...times.map(t=>option(t.start,clock.format(t.start*1000)+" · "+t.pool.length+
        (t.conflict?" · Conflict":""))));
      start.disabled=!selected;
      if(selected)start.value=selected.start;
    }
    const time=times.find(t=>t.start===Number(start.value));
    const run=preview415(row,time?.start);
    const pinned=state.pin&&preview415(rowFor(state.pin),state.pin.start);
    if(!pinned)state.pin=null;
    pin.textContent=pinned?"Unpin time":"Pin this time";
    pin.disabled=!pinned&&!run;
    compareWith.disabled=!!pinned||!run;
    Object.assign(state,{size,duration:row.duration,day:index,start:time?.start,minute:time?.minute,reference:compareWith.value});
    cards.replaceChildren();
    groups.replaceChildren();
    if(!run){
      state.inspect=null;
      summary.textContent="No future start fits before midnight. Try a shorter raid or another week.";
      return;
    }
    const daily=state.reference==="day";
    const reference=pinned||preview415(row,(daily?row.days[index]?.run:row.best)?.start);
    const name=pinned?"Pinned time":daily?"Daily peak":"Weekly peak";
    const other=reference&&runKey(reference)!==runKey(run)?reference:null;
    const ids=r=>new Set(r.pool.map(p=>p.id));
    const first=ids(run),second=other&&ids(other);
    const shared=other&&run.pool.filter(p=>second.has(p.id)).length;
    const note=other?shared+" available for both · "+(first.size-shared)+" only at your time · "+
      (second.size-shared)+" only at the "+name.toLowerCase():
      pinned?"Time pinned. Choose a second start to compare.":reference?"Your time is the "+name.toLowerCase()+".":
      "No available peak for this "+(daily?"day":"week")+".";
    summary.textContent=(other?"":run.pool.length+" available · ")+note+
      (row.skipped?" · "+row.skipped+" unreadable replies excluded.":"");
    function inspect(r,focus=true){
      state.inspect=r===run?"current":"reference";
      const close=button(h,"Close groups",()=>{
        state.inspect=null;
        groups.replaceChildren();
        cards.querySelector('[data-action="preview'+runKey(r)+'"]').focus();
      });
      close.dataset.action="custom-close";
      const notice=warning(r);
      groups.replaceChildren(h("div",{class:"tv409-head"},h("h4",{text:titles[r.size]+" · "+(r===run?"Your time":name)}),close),
        ...(notice?[text(h,notice,"tv409-warn")]:[]),lineup(h,r,showHistory,link));
      if(focus){
        groups.focus({preventScroll:true});
        groups.scrollIntoView({block:"start"});
      }
    }
    cards.append(windowCard(h,run,second,link,showHistory,inspect,"Your time",warning(run)));
    if(other)cards.append(windowCard(h,other,first,link,showHistory,inspect,name,warning(other)));
    if(state.inspect)inspect(state.inspect==="reference"&&other?other:run,false);
  }
  draw();
  return h("section",{class:"tv415","aria-label":"Try another time"},
    h("div",{class:"tv409-head"},h("h4",{text:"Try another time"}),span(h,"Preview only · No changes saved","tv409-good")),
    text(h,"Choose a Chicago start in 15-minute steps. Only upcoming runs that finish by midnight are shown."),
    h("div",{class:"tv415-fields"},label("Raid",raid),label("Day",day),label("Duration",duration),label("Start · available",start)),
    h("div",{class:"tv415-actions"},label("Compare with",compareWith),pin),
    summary,cards,groups);
}

// The optional import is a separate, explicit owner action. A refresh can
// only read. A failed or ambiguous write is never retried in the background.
function summaryImport(h,submit){
  const state=h("p",{role:"status"});
  const source=h("textarea",{rows:3,spellcheck:"false",maxlength:4096,"aria-label":"Reviewed participation summary"});
  const save=button(h,"Add log summary",async()=>{
    let rows;
    try { rows=JSON.parse(source.value);if(!Array.isArray(rows)||!rows.length)throw Error(); }
    catch{state.textContent="Paste a reviewed array of participation counts first.";return;}
    save.disabled=extend.disabled=true;
    state.textContent="Checking current applicants…";
    try{
      const result=await submit({mode:"importLogSummary",rows});
      if(!result?.ok||result.imported!==rows.length)throw Error();
      source.value="";
      state.textContent="Added "+result.imported+" participation summaries.";
    }catch{
      state.textContent="Import unconfirmed. Check the analysis before trying again. Existing summaries cannot be replaced.";
    }finally{save.disabled=extend.disabled=false;}
  });
  const extension=h("p",{role:"status"});
  const extend=button(h,"Extend active December summaries",async()=>{
    save.disabled=extend.disabled=true;
    extension.textContent="Checking current matches…";
    try{
      const result=await submit({mode:"extendLogSummary"});
      if(!result?.ok||!Number.isSafeInteger(result.extended)||result.extended<0)throw Error();
      extension.textContent="Extended "+result.extended+" summaries.";
    }catch{
      extension.textContent="Extension unconfirmed. Check active summaries before trying again.";
    }finally{save.disabled=extend.disabled=false;}
  });
  return h("details",{class:"tv409-import"},h("summary",{text:"Owner · December participation import"}),
    text(h,"Add reviewed December 2026 counts once per current applicant for up to 365 days while the reply is active. Each row needs the exact poll reference, then 10, 20 and 40-player raid counts and Dec 20 Hyjal pulls. Never paste names or raw logs. This leaves attendance and drafts unchanged."),
    source,save,state,
    text(h,"Extend the original 35-day summaries to at most 365 days for matching active replies. Expired records stay expired."),
    extend,extension);
}

export function insights409(root,{h,account,viewer,active,api,reviewId}){
  let disposed=false,busy=false,again=false,weekKey,size=20,peak,snapshot,stamp,options,importer,submission;
  let custom={};
  const dates=[];
  const live=()=>!disposed&&root.isConnected&&active();
  const request=payload=>api("POST","/api/community/raid-planning",{action:"titan404",viewer,...payload},{live});
  const status=h("p",{role:"status",class:"muted"});
  const refresh=button(h,"Refresh analysis",()=>void read());
  const body=h("div",{class:"tv409-body"});
  const publication=h("div",{hidden:true});
  const tools=h("div");
  root.append(h("div",{class:"tv409-head"},h("h3",{text:"Raid analysis"}),refresh),status,
    text(h,"Private suggestions · Refreshes every minute while open. Your saved replies and Plan groups drafts stay separate."),publication,body,tools);

  // Inspect the same response used for this suggestion, including replies
  // that arrived after the editable draft opened. Revoke stale dialogs.
  function observe(panel,person){
    submission={panel,person};
    panel.addEventListener("close",()=>{
      if(submission?.panel===panel)submission=null;
    },{once:true});
  }
  function checkSubmission(people=[]){
    if(!submission)return;
    const {panel,person}=submission;
    const current=people.find(p=>p.id===person.id);
    if(current&&JSON.stringify(current)===JSON.stringify(person))return;
    submission=null;
    panel.close();
    panel.remove();
  }

  function paint(){
    const week=options.find(w=>w.monday===weekKey)||options[0];
    if(weekKey!==week.monday){dates.length=0;peak=null;custom={};}
    weekKey=week.monday;
    const tabs=h("div",{class:"btn-row","aria-label":"Analysis week",role:"group"});
    const focused=body.contains(document.activeElement)?document.activeElement?.dataset.action:null;
    for(const w of options){
      const tab=button(h,w.label,()=>{
        if(weekKey!==w.monday){weekKey=w.monday;dates.length=0;peak=null;custom={};paint();}
      });
      tab.dataset.action="w"+w.monday;
      tab.setAttribute("aria-pressed",String(w===week));
      tabs.append(tab);
    }
    const people=snapshot.responses;
    const {link}=applicants406(h,people,live,null,observe);
    const coverage=snapshot.canReadHistory?historyPanel(h,people,reviewId,body.querySelector(".tv410-history"),link,snapshot.sourceStatus411):
      text(h,"Your current access does not include attendance details. The planner can still compare raid times and roles.","tv409-warn");
    const answered=people.filter(p=>week.regular||p.holidays?.[week.monday]);
    const available=answered.filter(p=>(week.regular?p.hours:p.holidays[week.monday]).includes("1"));
    const selected=week.choices.find(r=>r.size===size)||week.choices[0];
    const paired=week.pair&&[week.pair.ony,week.pair.hyjal];
    const choice=peak?.kind==="pair"?paired?.find(r=>runKey(r)===peak.key):
      peak&&week.comparisons.flatMap(c=>c.days).find(d=>d&&runKey(d.run)===peak.key)?.run;
    const run=choice||selected;
    if(!choice)peak=null;
    if(run)size=run.size;
    const groups=h("section",{class:"tv409-detail",tabindex:"-1"});
    const compareOpen=body.querySelector(".tv409-compare")?.open;
    const pick=(r,kind)=>{
      size=r.size;peak=kind?{key:runKey(r),kind}:null;
      paint();
      const detail=body.querySelector(".tv409-detail");
      detail.focus({preventScroll:true});
      detail.scrollIntoView({block:"start"});
    };
    const cards=h("div",{class:"tv-cards"},sizes.map(s=>{
      const proposal=week.choices.find(r=>r.size===s);
      const tile=card(h,s,proposal,()=>pick(proposal,false),!!proposal&&run===proposal,snapshot.canReadHistory);
      const inspect=tile.querySelector("button");
      if(inspect){
        inspect.dataset.action="s"+s;
        inspect.setAttribute("aria-label","View groups for "+titles[s]);
      }
      return tile;
    }));
    const peaks=compare(h,week,dates,r=>pick(r,"day"),link,snapshot.canReadHistory);
    peaks.open=!!compareOpen;
    if(run){
      const nav=h("div",{class:"btn-row"});
      if(peak?.kind==="day")nav.append(button(h,"Back to dates",()=>{
        peaks.open=true;
        peaks.querySelector('[data-action="date'+runKey(run)+'"]')?.focus();
      }));
      if(peak&&selected)nav.append(button(h,"Back to proposed groups",()=>pick(selected)));
      const label=peak?.kind==="pair"?"Paired alternative":peak?"Daily peak":"Proposed groups";
      groups.append(h("div",{class:"tv409-head"},h("h3",{text:titles[run.size]+" · "+label}),nav),
        text(h,localTime(run)),
        lineup(h,run,snapshot.canReadHistory,link));
    }
    const weekStart=Date.parse(week.monday+"T12:00:00Z");
    body.replaceChildren(tabs,
      h("div",{class:"tv409-head"},h("strong",{text:(week.regular?"Regular pattern · ":"")+date.format(weekStart)+" – "+date.format(weekStart+6*86400000)}),
        span(h,available.length+" with hours · "+(answered.length-available.length)+" with no hours · "+(people.length-answered.length)+" unanswered")),
      text(h,"Chicago server time · Four hours per day maximum. Each player must be available for the full run. Two Barrow teams require two volunteer leads."),
      ...(snapshot.blocked===null?[text(h,"Calendar unavailable. Check for clashes before scheduling.","tv409-warn")]:[]),
      coverage,
      ...(week.pair?[pairedNight(h,week.pair,r=>pick(r,week.pair.selected?null:"pair"))]:[]),
      cards,tryTime415(h,week,custom,link,snapshot.canReadHistory),peaks,groups,
      h("details",null,h("summary",{text:"How these groups are chosen"}),
        text(h,"The planner tests starts every 15 minutes. It balances full groups, lead coverage, organizers playing together and main roles. It only uses offered flex roles. The best raw turnout may leave a critical role open."),
        text(h,"When possible, start with one hour of Onyxia followed by three hours of Hyjal. The planner protects complete runs and smaller raid coverage before pairing. Players must opt into each raid separately."),
        snapshot.canReadHistory&&text(h,"★ Returning means prior participation at the same raid size. Overlapping sources count once. Signups, boss checkboxes and spreadsheet intentions alone never count as attendance."),
        snapshot.canReadHistory&&text(h,"Poll changes, visible officer corrections and new reports refresh automatically. The reviewed December import is a fixed snapshot.")));
    if(reviewId&&!snapshot.canReadHistory)reviewId=null;
    if(reviewId&&!stamp)coverage.querySelector("summary").focus();
    if(focused)Array.from(body.querySelectorAll("[data-action]")).find(e=>e.dataset.action===focused)?.focus({preventScroll:true});
  }
  async function read(){
    if(!live()){close();return;}
    if(document.hidden)return;
    if(busy){again=true;return;}
    busy=refresh.disabled=true;
    status.textContent="Checking replies, attendance and calendar…";
    try{
      const data=await request({mode:"analysis"});
      if(!live()||document.hidden)return;
      if(!data?.ok||data.account!==account||data.viewer!==viewer||data.organizer!==true||
         !Number.isSafeInteger(data.now)||!Array.isArray(data.responses)||
         !(data.blocked===null||(Array.isArray(data.blocked)&&data.blocked.every(b=>
            Number.isSafeInteger(b.start)&&Number.isSafeInteger(b.end)&&b.end>b.start))))throw Error();
      // Preserve open groups and keyboard focus when the inputs and the
      // next valid quarter-hour start are unchanged.
      if(data.canReadHistory!==true){
        data.canReadHistory=false;
        data.sourceStatus411=null;
        data.responses=data.responses.map(p=>({...p,attendance:null,evidence:null,history:[],sources411:null}));
      }
      const key=JSON.stringify([Math.ceil(data.now/900),data.responses,data.blocked,data.canReadHistory,!!data.sourceStatus411]);
      const freshnessLabel=body.querySelector(".tv411-status");
      if(freshnessLabel&&data.sourceStatus411)freshnessLabel.textContent=data.sourceStatus411;
      if(key!==stamp){
        checkSubmission(data.responses);
        options=plan409(data.responses,{now:data.now,blocked:data.blocked});
        snapshot=data;
        paint();
        stamp=key;
      }else snapshot.sourceStatus411=data.sourceStatus411;
      // Keep the private plan through automatic refreshes only while the
      // same owner can still access this analysis. Detaching stops its queue.
      publication.hidden=data.canImport!==true;
      if(publication.hidden)publication.replaceChildren();
      else if(!publication.firstChild)publication.append(publish414(h,api,live));
      if(data.canImport&&!importer){
        importer=summaryImport(h,async payload=>{
          if(!live())return;
          const result=await request(payload);
          if(live())void read();
          return result;
        });
        tools.replaceChildren(importer);
      }else if(!data.canImport){tools.replaceChildren();importer=null;}
      const n=data.responses.length;
      status.textContent=n+(n===1?" reply":" replies")+" · Checked "+dayTime(data.now);
    }catch{
      if(!live())return;
      checkSubmission();
      body.replaceChildren();tools.replaceChildren();publication.replaceChildren();publication.hidden=true;
      snapshot=options=stamp=importer=null;
      status.textContent="Analysis unavailable. Check your invited account and refresh analysis.";
    }finally{
      busy=refresh.disabled=false;
      if(again&&live()){again=false;void read();}
    }
  }
  function visible(){if(!document.hidden)void read();}
  const timer=setInterval(()=>void read(),60000);
  function close(){
    disposed=true;
    checkSubmission();
    clearInterval(timer);
    document.removeEventListener("visibilitychange",visible);
  }
  document.addEventListener("visibilitychange",visible);
  void read();
  return close;
}
