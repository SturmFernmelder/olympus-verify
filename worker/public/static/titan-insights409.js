// Private, disposable analysis. No draft object, browser persistence or poll
// editor crosses this boundary. All times come from the authorized read.
import { plan409, goals409 } from "./titan-plan409.js";
import { raidArt357 } from "./raid-art357.js";
import { raidClasses357 } from "./raid-ui357.js";

const titles={40:"Onyxia’s Lair",20:"Hyjal Summit",10:"Barrow Deeps"};
const roles={tank:"Tank",healer:"Healer",melee:"Melee",ranged:"Ranged"};
const sizes=[40,20,10], days=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const server="America/Chicago";
const clock=new Intl.DateTimeFormat("en-US",{timeZone:server,hour:"numeric",minute:"2-digit",timeZoneName:"short"});
const date=new Intl.DateTimeFormat("en-US",{timeZone:server,weekday:"short",month:"short",day:"numeric"});
const local=new Intl.DateTimeFormat("en-US",{weekday:"short",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
const dayTime=start=>date.format(start*1000)+" · "+clock.format(start*1000);
const prior=(p,size)=>p.history?.includes(size)||p.attendance?.[size]?.attended>0||p.evidence?.[size]>0||p.evidence?.archived?.[size]>0;
const pretty=s=>s.replace(/(^|-)([a-z])/g,(_,dash,c)=>(dash?" ":"")+c.toUpperCase());
const counts=slots=>Object.fromEntries(Object.keys(roles).map(r=>[r,slots.filter(s=>s?.role===r).length]));
const mix=n=>Object.entries(roles).map(([r,name])=>n[r]+" "+name.toLowerCase()).join(" · ");
const seats=run=>run.teams.flatMap(t=>t.slots).filter(Boolean);
const isReady=run=>run.teams.every(t=>t.slots.every(Boolean)&&(run.size===40||t.lead));
const button=(h,text,onclick)=>h("button",{class:"btn small",type:"button",text,onclick});
const span=(h,text,cls="muted")=>h("span",{class:cls,text});
const text=(h,s,cls="muted")=>h("p",{class:cls,text:s});

function player(h,p,size,role=p.role){
  const past=p.attendance?.[size], logs=p.evidence?.[size], earlier=p.evidence?.archived?.[size];
  const history=[past?.attended>0&&past.attended+" officer records",earlier&&earlier+" earlier",
    logs&&logs+" logged "+(logs===1?"day":"days"),
    size===20&&p.evidence?.pulls&&p.evidence.pulls+"/10 pulls on Dec 20"].filter(Boolean);
  return h("li",{class:"tv409-person"},
    raidClasses357.includes(p.cls)&&h("img",{width:26,height:26,src:"/static/wow/class-"+p.cls+".png",alt:""}),
    h("div",null,h("strong",{text:p.name}),
      h("small",{text:roles[role]+(role!==p.role?" (flex)":"")+" · "+pretty(p.spec)+" "+pretty(p.cls)}),
      prior(p,size)&&h("small",{class:"tv409-good",text:"★ Returning"+(history.length?" · "+history.join(" · "):"")}),
      p.lead?.includes(size)&&h("small",{class:"tv409-lead",text:"Volunteer lead"})));
}

// A reviewed log can match a manual poll entry even when there is no current
// membership link. Only the fenced analysis may identify which case applies.
function historyPanel(h,people,reviewId,previous){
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
      return h("li",{class:row===target?"tv410-target":""},
        h("div",null,h("strong",{text:p.name}),h("small",{text:[p.accountLabel,p.guild].filter(Boolean).join(" · ")}),
          !p.attendance&&span(h,"No member link","tv409-warn")),
        h("div",null,span(h,"Officer attendance"),
          h("strong",{text:official||(p.attendance?"No recent visits recorded":"Unavailable")}),
          earlier&&h("small",{text:"Earlier · "+earlier})),
        h("div",null,span(h,"Combat log days"),
          h("strong",{text:logs||"No matching logs",class:logs?"tv409-good":""}),
          logs&&recent>0&&h("small",{text:"Last · "+dayTime(recent)})));
    }));
    if(!visible.length)list.append(h("li",{text:"No applicants match this filter."}));
    list.scrollTop=0;
  }
  draw();
  return h("details",{class:"tv410-history",open:previous?.open??Boolean(reviewId)},
    summary,
    reviewId&&!target&&text(h,"The original reply changed or was withdrawn. Reload saved replies before reviewing it again.","tv409-warn"),
    h("div",{class:"tv409-head"},text(h,"Raid size × count · A player can appear in both sources."),filter),
    unlinked.length>0&&text(h,"Officer attendance requires a current member link. PRIME members can verify in #olympus-verify. Sister guild verification is pending. Missing records never count as a no-show."),
    list,
    text(h,"Fern’s Watcher checks completed encounters in supported raids for verified matches. Each raid day starts at 6 AM Chicago time. Reviewed December counts stay separate from officer marks. Participation summaries last up to 365 days while the poll reply is active."));
}

function lineup(h,run,showHistory){
  const {size,teams,alternates}=run;
  return h("div",{class:"tv409-layout"},
    text(h,dayTime(run.start)+" – "+clock.format((run.start+run.duration*3600)*1000)+" · "+run.duration+" h · "+run.pool.length+" available","tv409-time"),
    text(h,"Target per team · "+mix(goals409[size])+". Melee and ranged can trade damage seats."),
    teams.map(({lead,slots},i)=>{
      const n=counts(slots), need=goals409[size];
      const gaps=[[need.tank-n.tank,"tank"],[need.healer-n.healer,"healer"],[need.melee+need.ranged-n.melee-n.ranged,"DPS"]]
        .filter(([num])=>num>0).map(([num,r])=>num+" "+r+(r!=="DPS"&&num>1?"s":""));
      const chosen=slots.filter(Boolean);
      const ranged=chosen.filter(s=>s.role==="ranged"&&s.person.role==="ranged").length;
      return h("section",{class:"tv409-team"},
        h("h4",{text:(teams.length===2?"Team "+(i?"B":"A"):"Suggested lineup")+" · "+chosen.length+"/"+size}),
        text(h,mix(n)+(showHistory?" · "+chosen.filter(s=>prior(s.person,size)).length+" returning":""),"tv409-summary"),
        gaps.length>0&&text(h,"Recruit "+gaps.join(", ")+".","tv409-warn"),
        size!==40&&text(h,lead?"Suggested lead · "+lead.name:"Needs a volunteer lead",lead?"tv409-good":"tv409-warn"),
        size!==40&&ranged<(size===10?2:5)&&text(h,"Check ranged coverage and confirm flex roles before inviting.","tv409-warn"),
        h("div",{class:"tv409-groups"},Array.from({length:size/5},(_,g)=>
          h("div",null,h("h5",{text:"Group "+(g+1)}),
            h("ul",null,slots.slice(g*5,g*5+5).map(s=>s?player(h,s.person,size,s.role):h("li",{class:"tv409-empty",text:"Open place"})))))));
    }),
    [true,false].map(standby=>{
      const others=alternates.filter(p=>Boolean(p.standby)===standby);
      return others.length>0&&h("details",null,h("summary",{text:(standby?"Standby volunteers":"Other available players")+" ("+others.length+")"}),
        h("ul",{class:"tv409-groups"},others.map(p=>player(h,p,size))));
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

function compare(h,week,choose){
  return h("details",{class:"tv409-compare"},h("summary",{text:"Compare daily peaks and other durations"}),
    text(h,"Most people available for the entire run. Select a peak to inspect the groups. Alternatives can overlap other raids."),
    week.comparisons.map(({size,duration,days:peaks,best,skipped})=>
      h("div",{class:"tv409-row"},
        h("div",{class:"tv409-head"},h("strong",{text:titles[size]+" · "+duration+" h"}),
          best?button(h,"Inspect peak · "+best.pool.length+" at "+dayTime(best.start),()=>choose(best)):span(h,"No window")),
        h("div",{class:"tv409-days"},peaks.map((p,i)=>h("div",{class:p&&best?.start===p.start?"tv409-peak":""},
          span(h,days[i]),h("strong",{text:p?String(p.count):"—"}),p&&h("small",{text:clock.format(p.start*1000)})))),
        skipped>0&&text(h,skipped+" unreadable availability grids excluded.","tv409-warn"))));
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
  let disposed=false,busy=false,again=false,weekKey,size=20,peak=0,snapshot,stamp,options,importer;
  const live=()=>!disposed&&root.isConnected&&active();
  const request=payload=>api("POST","/api/community/raid-planning",{action:"titan404",viewer,...payload},{live});
  const status=h("p",{role:"status",class:"muted"});
  const refresh=button(h,"Refresh analysis",()=>void read());
  const body=h("div",{class:"tv409-body"});
  const tools=h("div");
  root.append(h("div",{class:"tv409-head"},h("h3",{text:"Raid analysis"}),refresh),status,
    text(h,"Private suggestions · Refreshes every minute while open. Your saved replies and Plan groups drafts stay separate."),body,tools);

  function paint(){
    const week=options.find(w=>w.monday===weekKey)||options[0];
    weekKey=week.monday;
    const tabs=h("div",{class:"btn-row","aria-label":"Analysis week",role:"group"});
    const focused=body.contains(document.activeElement)?document.activeElement?.dataset.action:null;
    for(const w of options){
      const tab=button(h,w.label,()=>{weekKey=w.monday;peak=0;paint();});
      tab.dataset.action="w"+w.monday;
      tab.setAttribute("aria-pressed",String(w===week));
      tabs.append(tab);
    }
    const people=snapshot.responses;
    const coverage=snapshot.canReadHistory?historyPanel(h,people,reviewId,body.querySelector(".tv410-history")):
      text(h,"Your current access does not include attendance details. The planner can still compare raid times and roles.","tv409-warn");
    const answered=people.filter(p=>week.regular||p.holidays?.[week.monday]);
    const available=answered.filter(p=>(week.regular?p.hours:p.holidays[week.monday]).includes("1"));
    const selected=week.choices.find(r=>r.size===size)||week.choices[0];
    const choice=peak?week.comparisons.find(c=>c.size===size&&c.duration===peak)?.best:null;
    const run=choice||selected;
    if(!choice)peak=0;
    if(run)size=run.size;
    const groups=h("section",{class:"tv409-detail",tabindex:"-1"});
    const compareOpen=body.querySelector(".tv409-compare")?.open;
    const pick=(r,isPeak)=>{
      size=r.size;peak=isPeak?r.duration:0;
      paint();
      body.querySelector(".tv409-detail")?.focus();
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
    if(run){
      const start=run.start*1000,end=start+run.duration*3600000;
      groups.append(h("h3",{text:titles[run.size]+(peak?" · Alternative peak":" · Proposed groups")}),
        text(h,"Your time · "+local.formatRange(start,end)),
        ...(peak&&selected?[button(h,"Back to proposed groups",()=>pick(selected,false))]:[]),
        lineup(h,run,snapshot.canReadHistory));
    }
    const peaks=compare(h,week,r=>pick(r,true));
    peaks.open=!!compareOpen;
    const weekStart=Date.parse(week.monday+"T12:00:00Z");
    body.replaceChildren(tabs,
      h("div",{class:"tv409-head"},h("strong",{text:(week.regular?"Regular pattern · ":"")+date.format(weekStart)+" – "+date.format(weekStart+6*86400000)}),
        span(h,available.length+" with hours · "+(answered.length-available.length)+" with no hours · "+(people.length-answered.length)+" unanswered")),
      text(h,"Chicago server time · Four hours per day maximum. Each player must be available for the full run. Two Barrow teams require two volunteer leads."),
      ...(snapshot.blocked===null?[text(h,"Calendar unavailable. Check for clashes before scheduling.","tv409-warn")]:[]),
      coverage,
      cards,peaks,groups,
      h("details",null,h("summary",{text:"How these groups are chosen"}),
        text(h,"The planner tests starts every 15 minutes. It balances full groups, lead coverage, organizers playing together and main roles. It only uses offered flex roles. The best raw turnout may leave a critical role open."),
        snapshot.canReadHistory&&text(h,"★ Returning means prior participation at the same raid size. Overlapping sources count once. Signups, boss checkboxes and spreadsheet intentions alone never count as attendance."),
        snapshot.canReadHistory&&text(h,"Poll changes, visible officer corrections and new Watcher reports refresh automatically. The December import is a fixed snapshot.")));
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
        data.responses=data.responses.map(p=>({...p,attendance:null,evidence:null,history:[]}));
      }
      const key=JSON.stringify([Math.ceil(data.now/900),data.responses,data.blocked,data.canReadHistory]);
      if(key!==stamp){
        options=plan409(data.responses,{now:data.now,blocked:data.blocked??[]});
        snapshot=data;
        paint();
        stamp=key;
      }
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
      body.replaceChildren();tools.replaceChildren();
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
    clearInterval(timer);
    document.removeEventListener("visibilitychange",visible);
  }
  document.addEventListener("visibilitychange",visible);
  void read();
  return close;
}
