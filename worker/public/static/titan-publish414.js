// Owner-only publication (.414). Keep the plan and its receipts in this view.
// Only the signed preview can authorize a step.
const server=new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",weekday:"short",month:"short",
  day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
const roles={tank:"Tank",healer:"Healer",melee:"Melee",ranged:"Ranged"};
const dates={new:"To schedule",scheduled:"Scheduled",conflict:"Conflict"};
const players={ready:"Ready",held:"Held",sent:"Sent",self:"Website only",check:"Check delivery"};
const text=v=>typeof v==="string"&&v.trim().length>0;
const tone=state=>["held","check","conflict"].includes(state)?"tv409-warn":
  ["scheduled","sent"].includes(state)?"tv409-good":"tv409-summary";
const count=(n,noun)=>n+" "+noun+(n===1?"":"s");
const when=d=>server.formatRange(d.starts*1000,(d.starts+60*d.minutes)*1000);
const button=(h,label,onclick)=>h("button",{type:"button",class:"btn small",text:label,onclick});

function validPlan(p){
  return Array.isArray(p?.dates)&&p.dates.length>0&&p.dates.every(d=>text(d?.title)&&Number.isSafeInteger(d.starts)&&
    Number.isSafeInteger(d.minutes)&&d.minutes>0&&typeof d.weekly==="boolean"&&Number.isSafeInteger(d.size)&&text(d.operation))&&
    Array.isArray(p.players)&&p.players.every(a=>text(a?.name)&&text(a.sharedId)&&Number.isSafeInteger(a.updated)&&
      Array.isArray(a.picks)&&a.picks.length&&a.picks.every(r=>Array.isArray(r)&&r.length===3&&
        Number.isInteger(r[0])&&p.dates[r[0]]&&text(r[1])&&Object.hasOwn(roles,r[1])&&Number.isInteger(r[2])&&r[2]>0));
}

function review(h,plan,data,run){
  if(data?.ok!==true||!text(data.viewer)||!text(data.token)||
     !Array.isArray(data.dates)||data.dates.length!==plan.dates.length||
     !data.dates.every(d=>text(d?.state)&&Object.hasOwn(dates,d.state)&&typeof d.details==="string")||
     !Array.isArray(data.players)||data.players.length!==plan.players.length||
     !data.players.every(p=>text(p?.state)&&Object.hasOwn(players,p.state)&&typeof p.reason==="string"))throw Error();
  const indexes=(rows,...states)=>rows.flatMap(({state},i)=>states.includes(state)?[i]:[]);
  const pending=indexes(data.dates,"new"),blocked=indexes(data.dates,"conflict");
  const targets=indexes(data.players,"ready","self"),exceptions=indexes(data.players,"held","check");
  const sent=indexes(data.players,"sent"),mentions=indexes(data.players,"ready").length;
  const invitations=targets.reduce((n,i)=>n+plan.players[i].picks.length,0);
  const dateRows=plan.dates.map((d,i)=>{
    const {state,details}=data.dates[i];
    return h("li",null,
      h("div",null,h("strong",{text:d.title}),h("small",{text:when(d)}),
        h("small",{text:d.size+" players · "+d.minutes+" min · "+(d.weekly?"Weekly":"One time")})),
      h("div",null,h("strong",{class:tone(state),text:dates[state]}),h("small",{text:details})));
  });
  const list=(title,items,open=false)=>items.length?h("details",{open},
    h("summary",{text:title+" · "+items.length}),
    h("ul",{class:"tv414-list"},items.map(i=>{
      const {name,picks}=plan.players[i],{state,reason}=data.players[i];
      return h("li",null,h("div",null,h("strong",{text:name}),
        picks.map(([j,role,group])=>h("small",{text:plan.dates[j].title+" · "+server.format(plan.dates[j].starts*1000)+
          " · Group "+group+" · "+roles[role]}))),
        h("div",null,h("strong",{class:tone(state),text:players[state]}),h("small",{text:reason})));
    }))):null;
  const next=blocked.length?h("p",{class:"tv409-warn",text:"Resolve all calendar conflicts and preview again before publishing."}):
    pending.length?h("div",{class:"tv409-head"},
      h("strong",{text:"Step 1 · Schedule "+count(pending.length,"raid")+". Invitations require a separate approval."}),
      button(h,"Schedule raids",()=>run("schedule",pending))):
    targets.length?h("div",{class:"tv409-head"},
      h("strong",{text:"Step 2 · All dates scheduled. Invite "+count(targets.length,"player")+"."}),
      button(h,"Send grouped invitations",()=>run("invite",targets))):
    h("p",{class:exceptions.length?"tv409-warn":"tv409-good",
      text:exceptions.length?"No more eligible recipients. Review the exceptions below.":"All dates scheduled. No invitations left to send."});
  return h("div",{class:"tv414-stack"},
    h("div",{class:"tv409-head"},h("h4",{text:"Schedule · Chicago server time"}),
      h("span",{class:"muted",text:(plan.dates.length-pending.length-blocked.length)+" of "+plan.dates.length+" scheduled"})),
    h("ul",{class:"tv414-list"},dateRows),
    h("p",{class:"muted",text:"Scheduling creates calendar entries and queues Discord signup posts without mentions. Weekly raids repeat at the same Chicago time. Invitations cover only the listed dates."}),
    h("h4",{text:"Suggested groups · "+count(plan.players.length,"applicant")}),
    h("p",{text:count(invitations,"website invitation")+" remaining · "+count(mentions,"Discord mention")+
      " · "+sent.length+" sent · "+exceptions.length+" held or unconfirmed"}),
    list("Review exceptions",exceptions,true),list("Ready to invite",targets),list("Already sent",sent),
    h("p",{class:"muted",text:"Each eligible player gets one private website invitation per suggested date and one Discord mention covering all their dates. Your own invitations stay on the website. No DMs, role pings or server-wide mentions. Character names and suggested groups stay private."}),
    h("p",{text:"Invitations stay pending until each player replies. This never signs anyone up or reserves a seat."}),next);
}

export function publish414(h,api,active){
  let busy=false,paused=false;
  const file=h("input",{type:"file",accept:".json,application/json",autocomplete:"off",onchange:readFile});
  const source=h("textarea",{rows:3,autocomplete:"off",autocapitalize:"off",spellcheck:"false",
    placeholder:"Paste the private plan here",oninput:clear});
  const status=h("p",{role:"status",tabindex:"-1"});
  const preview=button(h,"Preview plan",()=>load());
  const pause=button(h,"Pause after current request",()=>{paused=pause.disabled=true;});
  const progress=h("progress",{"aria-label":"Requests completed"});
  pause.hidden=progress.hidden=true;
  const receipts=h("div"),report=h("div");
  const root=h("details",{class:"tv414"},h("summary",null,h("strong",{text:"Publish proposed raids"}),
    h("span",{class:"muted",text:" · Owner only"})),
    h("div",{class:"tv414-stack"},
      h("p",{text:"Preview dates and applicants without publishing. To resume, use the same plan. We’ll check what has already been scheduled or sent."}),
      h("label",null,"Load private plan",file),h("label",null,"Or paste the private plan (JSON)",source),
      h("div",{class:"btn-row"},preview,pause,progress),status,receipts,report));
  const live=()=>root.isConnected&&active();
  const request=(op,plan,extra={})=>api("POST","/api/community/raid-planning",{action:"titan414",op,plan,...extra},{live});
  function clear(){
    report.replaceChildren();
    receipts.replaceChildren();
    status.textContent="";
  }
  function lock(value){
    busy=file.disabled=preview.disabled=source.readOnly=value;
    report.inert=value;
  }
  async function readFile(){
    const selected=file.files?.[0];
    if(!live()||busy||!selected)return;
    file.value="";
    clear();
    source.value="";
    if(selected.size>1024*1024){status.textContent="Choose a JSON plan smaller than 1 MB.";return;}
    lock(true);
    try{
      const raw=await selected.text();
      if(!live())return;
      source.value=raw;
      status.textContent="Plan loaded locally. Choose Preview plan to check it.";
    }catch{
      status.textContent="Couldn’t read this file. Choose the JSON plan again or paste it below.";
    }finally{lock(false);}
  }
  async function load(previous=""){
    if(!live()||busy)return;
    report.replaceChildren();
    let plan;
    const original=source.value;
    try{plan=JSON.parse(original);if(!validPlan(plan))throw Error();}
    catch{
      status.textContent="Paste a private JSON plan with raid dates and applicant group suggestions.";
      source.focus();
      return;
    }
    lock(true);
    status.textContent=previous+"Checking dates and applicants…";
    try{
      const data=await request("preview",plan);
      if(!live()||source.value!==original)return;
      const panel=review(h,plan,data,(op,items)=>{
        if(!live()||busy||!panel.isConnected||source.value!==original)return;
        return apply(plan,data,op,items);
      });
      report.replaceChildren(panel);
      status.textContent=previous+"Preview updated. Review the schedule and recipients below.";
    }catch(error){
      if(!live())return;
      const message=error.status===403?"Check that you’re signed in as the owner.":
        error.status===429?"Wait before checking the plan again.":
        [400,409].includes(error.status)&&text(error.data?.message)?error.data.message:"Check the same plan again before continuing.";
      status.textContent=previous+"Preview unavailable. "+message;
    }finally{
      lock(false);
      if(live())status.focus();
    }
  }
  async function apply(plan,{viewer,token},op,items){
    lock(true);
    pause.hidden=progress.hidden=pause.disabled=paused=false;
    progress.max=items.length;
    progress.value=0;
    const scheduling=op==="schedule",rows=h("ul",{class:"tv414-list"});
    const summary=h("summary",{text:"Latest results"});
    receipts.replaceChildren(h("details",null,summary,rows));
    status.focus();
    let done=0,exceptions=0,stopped="";
    for(const index of items){
      if(!live())return;
      if(paused){stopped="Paused. ";break;}
      const label=scheduling?plan.dates[index].title+" · "+server.format(plan.dates[index].starts*1000):plan.players[index].name;
      status.textContent=(scheduling?"Scheduling ":"Inviting ")+(done+exceptions+1)+" of "+items.length+" · "+label;
      try{
        const result=await request(op,plan,{viewer,token,index});
        if(!live())return;
        if(result?.ok!==true||typeof result.message!=="string"||
           !(scheduling?result.state==="scheduled":["sent","held","check"].includes(result.state)))throw Error();
        if(["held","check"].includes(result.state))exceptions++;
        else done++;
        rows.append(h("li",null,h("strong",{text:label}),h("div",{class:tone(result.state)},
          (scheduling?dates:players)[result.state],h("small",{text:result.message}))));
        progress.value=done+exceptions;
      }catch(error){
        if(!live())return;
        exceptions++;
        stopped="Stopped at "+label+". ";
        const reason=[400,403,409].includes(error.status)&&text(error.data?.message)?error.data.message:
          error.status===429?"Request limit reached. Wait before resuming.":"Result unconfirmed. Check the saved status before resuming.";
        rows.append(h("li",null,h("strong",{text:label}),h("span",{class:"tv409-warn",text:reason})));
        break;
      }
    }
    summary.textContent="Latest results · "+done+" confirmed · "+count(exceptions,"exception");
    if(exceptions)summary.parentNode.open=true;
    pause.hidden=progress.hidden=true;
    lock(false);
    // Never retry a write automatically. A fresh read supplies the remaining
    // indexes, and only a new explicit approval can start another pass.
    await load(stopped+done+(scheduling?" scheduled":" sent")+" · "+count(exceptions,"exception")+". ");
  }
  return root;
}
