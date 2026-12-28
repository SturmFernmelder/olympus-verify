import {raidArt357} from "./raid-art357.js";
const path="/api/community/raid-planning";
const pendingKey="olympus.raidPlanner.pendingSchedule";
const outcomeNames=["present","late","left_early","absent","excused","unknown"];
// These are the two original Forever threads, never arbitrary provider URLs.
const threads391=new Map([["rW5OoYQFUuI77e8u_TOOFQ","1580752485042233465"],["wgDtefn8l4WV1-sFnCa7fA","1580752989419864275"]]);
function original391(id){
 const thread=threads391.get(id);
 return thread?"https://discord.com/channels/1578862258392408185/"+thread+"/"+thread:null;
}
function originalLink391(url){
 const a=node("a","Original signup post","btn");a.href=url;a.rel="noopener noreferrer";a.target="_blank";return a;
}

function node(tag,text,cls){
 const el=document.createElement(tag);
 if(text!==undefined)el.textContent=String(text);
 if(cls)el.className=cls;
 return el;
}
function button(text,act){
 const b=node("button",text,"btn");b.type="button";b.addEventListener("click",act);return b;
}
function field(label,value="",kind="text",limit){
 const box=node("label",undefined,"field"),c=node(kind==="textarea"?"textarea":"input");
 if(kind!=="textarea")c.type=kind;
 c.value=value??"";if(limit)c.maxLength=limit;
 box.append(node("span",label),c);return {box,c};
}
function select(label,choices,value){
 const box=node("label",undefined,"field"),c=node("select");
 const fill=options=>{c.replaceChildren();for(const [key,name] of options){const o=node("option",name);o.value=key;c.append(o);}};
 fill(choices);if(value!==undefined)c.value=value;
 box.append(node("span",label),c);return {box,c,fill};
}
function form(box,label,fields,run){
 const f=node("form",undefined,"stack"),save=node("button",label,"btn");save.type="submit";
 f.dataset.raidForm=(box.querySelector(":scope > summary")?.textContent||"")+"/"+label;
 f.append(...fields.map(v=>v.box),save);f.addEventListener("submit",event=>{
   event.preventDefault();for(const prior of document.querySelectorAll("form[data-raid-submitted]"))prior.removeAttribute("data-raid-submitted");
   f.dataset.raidSubmitted="true";run();
 });box.append(f);
}
// Chromium can wrap the canvas frame in VP8X plus a color profile.
// Keep only the single, opaque VP8 payload produced by our canvas.
function opaqueWebP354(uri){
 if(!uri.startsWith("data:image/webp;base64,"))throw Error();
 const bytes=atob(uri.slice(23)),word=p=>bytes.charCodeAt(p)+256*bytes.charCodeAt(p+1)+65536*bytes.charCodeAt(p+2)+16777216*bytes.charCodeAt(p+3);
 if(bytes.slice(0,4)!=="RIFF"||bytes.slice(8,12)!=="WEBP")throw Error();
 for(let i=12;i+8<=bytes.length;){
   const len=word(i+4),end=i+8+len+(len%2);
   if(end>bytes.length)throw Error();
   if(bytes.slice(i,i+4)==="VP8 "){
     const size=4+end-i;
     return btoa("RIFF"+String.fromCharCode(size&255,(size>>8)&255,(size>>16)&255,(size>>24)&255)+"WEBP"+bytes.slice(i,end));
   }
   i=end;
 }
 throw Error();
}
function heading(box,title){box.append(node("h3",title));}

// Discord resolves timestamps in the reader’s local zone. Keep the original
// syntax in the export while updating only the visible countdown in the page.
function operationLines345(box,lines,current,card=false){
 const addText=(p,text)=>{
   if(!card){p.append(text);return;}
   let from=0;
   for(const m of text.matchAll(/\*\*([^*]{1,64})\*\*/g)){
     p.append(text.slice(from,m.index),node("strong",m[1]));from=m.index+m[0].length;
   }
   p.append(text.slice(from));
 };
 const relative=new Intl.RelativeTimeFormat(undefined,{numeric:"always"});
 const clocks=[];
 for(const line of lines){
   const p=node("p");let offset=0;
   for(const m of line.matchAll(/<t:(\d{1,12})(?::([tTdDfFR]))?>/g)){
     addText(p,line.slice(offset,m.index));offset=m.index+m[0].length;
     const ms=Number(m[1])*1000,date=new Date(ms),time=node("time");
     time.dateTime=date.toISOString();
     if(m[2]==="R")clocks.push({time,ms});
     else if(card && m[2]==="t")time.textContent=date.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"});
     else time.textContent=date.toLocaleString();
     p.append(time);
   }
   addText(p,line.slice(offset));box.append(p);
 }
 function tick(){
   if(!current()||!clocks[0].time.isConnected)return;
   const now=Date.now();
   let delay=15000;
   for(const {time,ms} of clocks){
     const seconds=(ms-now)/1000,n=Math.abs(seconds);
     const [unit,factor]=n>=86400?["day",86400]:n>=3600?["hour",3600]:n>=60?["minute",60]:["second",1];
     if(n<90)delay=1000;
     const value=relative.format(Math.round(seconds/factor),unit);
     if(time.textContent!==value)time.textContent=value;
   }
   setTimeout(tick,delay);
 }
 if(clocks.length)tick();
}
// Decorate only the recognized display lines. Keep new wording and errors
// readable, and leave all authority and mutation tokens on the server.
function bossLines357(box,lines,current) {
 const resultStyle={"Planned":"planned","In progress":"active","Defeated":"down","Skipped":"skipped"};
 for(const text of lines){
   const total=/^(\d+) \/ (\d+) defeated$/.exec(text);
   const row=/^(\d+)\. (.+?) · (Planned|In progress|Defeated|Skipped)(?: · <t:(\d{1,12}):f>)?$/.exec(text);
   if(total&&Number(total[2])>0){
     const bar=node("progress",undefined,"rp-boss-meter");
     bar.max=Number(total[2]);bar.value=Number(total[1]);bar.setAttribute("aria-label",text);
     box.append(node("strong",text,"rp-boss-count"),bar);
   }else if(row){
     const entry=node("div",undefined,"rp-encounter");
     entry.dataset.result=resultStyle[row[3]];
     entry.append(node("span",row[1],"rp-order"),node("strong",row[2]),node("span",row[3],"rp-result"));
     if(row[4]){
       const date=new Date(Number(row[4])*1000);
       const time=node("time",date.toLocaleString(undefined,{dateStyle:"short",timeStyle:"short"}));
       time.dateTime=date.toISOString();
       entry.append(time);
     }
     box.append(entry);
   }else operationLines345(box,[text],current);
 }
}
const cap=s=>s.replace(/(^|[ _-])([a-z])/g,(_,p,c)=>(p?" ":"")+c.toUpperCase());
const errText=e=>e?.body?.message||e?.data?.message||"Refresh the current raid to check your access and the saved result.";
const parsePage=n=>Number.isSafeInteger(n)&&n>0?n:1;
function localMinute(d){
 const two=n=>String(n).padStart(2,"0");
 return d.getFullYear()+"-"+two(d.getMonth()+1)+"-"+two(d.getDate())+"T"+two(d.getHours())+":"+two(d.getMinutes());
}
function previousSunday(starts){
 const date=new Date(starts*1000);
 // Calendar arithmetic keeps noon local across a DST change. A Sunday raid uses the Sunday a week earlier.
 date.setDate(date.getDate()-(date.getDay()||7));date.setHours(12,0,0,0);
 return localMinute(date);
}

// Tool names come from the current signed-in view. Search never fetches a tool,
// keeps a previous viewer's list or executes a suggested action.
const operationHints357={
 transfer:"raidhelper migration import signup confirmation",exchange:"save file json",
 reference:"favorites shortcuts watch bookmark",groups:"checklist supplies summons voice",
 inbox:"welcome messages",access:"eligibility permissions",timers:"countdown pull",
 lockouts:"saved instances resets",bosses:"progression encounters kills defeated resets lockout",links:"wcl reports",softres:"soft reserve loot csv",
 reserves:"soft reserve loot",itemlookup:"loot wowhead",draw:"roll lottery",
 prefs:"notifications",feeds:"ical ics subscribe sync",invites:"invitation",
 myrole:"opt in",absence:"unavailable away",labels:"sign up role",
 review:"attendance seat assignments standby bench waitlist wait list moved",
 explorer:"filter players class spec role search roster bench waitlist",
 unsigned:"no response missing rsvp",compare:"import csv logs softres",
 clients:"validate import logs gargul calendar csv",history:"export attendance",
 rooms:"voice channel",dkp:"points ledger correction",seatcleanup:"clear roster",
 datecleanup:"restore cancel dates",stats:"history statistics",
 desks:"channel shortcuts",notes:"instructions message",readiness:"permissions checklist",
 rollover:"recurring schedule history",posts:"repeat weekly publish forum",
 native:"calendar listing",archive:"forum close",board:"schedule overview",
 layout:"embed design",mirror:"embed preview",profiles:"templates",profilefile:"templates json",
 presets:"import setup",vocabulary:"labels",quick:"schedule create event",
 reminders:"notification",desksadmin:"channel shortcuts",grouproles:"assistant manager",
 transition:"raidhelper migration cutover",brand:"branding avatar banner",
 settings:"server settings",notices:"reminders",settingsfile:"import export json"
};
const normalizeTool357=s=>s.normalize("NFKD").toLowerCase().replace(/\p{M}/gu,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
let finderId357=0;
function operationDirectory357(body,sections,tools,open){
 const byKey=new Map(tools.map(t=>[t.key,t]));
 const choices=sections.flatMap(([group,keys])=>keys.filter(key=>byKey.has(key)).map(key=>{
   const {label,commands=[]}=byKey.get(key),name=normalizeTool357(label);
   return {key,label,group,name,search:name+" "+(operationHints357[key]||"")+" "+normalizeTool357(commands.join(" "))};
 }));
 const groups=[...new Set(choices.map(c=>c.group))];
 const root=node("div",undefined,"raid-tools357"),bar=node("div",undefined,"raid-tool-filters"),
   search=field("Find a raid tool","","search",80),
   category=select("Category",[["","All categories"],...groups.map(g=>[g,g])]),
   reset=button("Reset filters",()=>{category.c.value="";search.c.value="";filter();search.c.focus();}),
   count=node("p",undefined,"muted small"),results=node("div",undefined,"raid-tool-results");
 const input=search.c,list=node("div",undefined,"raid-tool-matches");
 input.autocomplete="off";input.spellcheck=false;
 input.placeholder="Search tools or commands like /timer overview";
 list.id="raid-suggestions-"+(++finderId357);list.setAttribute("role","listbox");
 list.setAttribute("aria-label","Suggested tool names");
 input.setAttribute("role","combobox");input.setAttribute("aria-autocomplete","list");
 input.setAttribute("aria-controls",list.id);
 count.setAttribute("role","status");count.setAttribute("aria-atomic","true");
 const holder=node("div",undefined,"raid-tool-search");holder.append(search.box,list);
 bar.append(holder,category.box,reset);
 root.append(bar,count,results);body.append(root);
 let selected=-1;
 function close(){
   list.hidden=true;list.replaceChildren();selected=-1;
   input.setAttribute("aria-expanded","false");input.removeAttribute("aria-activedescendant");
 }
 function complete(option){
   if(!option.isConnected)return;
   input.value=option.textContent;input.focus();filter(false);
 }
 function filter(suggest=true){
   close();results.replaceChildren();
   const query=normalizeTool357(input.value.replace(/^\s*\/raid\s+/i,"")),tokens=query.split(" ");
   const matches=choices.filter(item=>(!category.c.value||category.c.value===item.group)&&tokens.every(t=>item.search.includes(t)));
   const rank=item=>byKey.get(item.key)?.commands?.slice(0,byKey.get(item.key).primary||0).some(c=>normalizeTool357(c)===query)?-2:byKey.get(item.key)?.commands?.some(c=>normalizeTool357(c)===query)?-1:item.name===query?0:item.name.startsWith(query)?1:item.name.includes(query)?2:3;
   matches.sort((a,b)=>rank(a)-rank(b));
   if(suggest&&query&&matches.length&&matches[0].name!==query&&document.activeElement===input){
     for(const item of matches.slice(0,4)){
       const option=node("div",item.label);
       option.id=list.id+"-"+list.childElementCount;
       option.setAttribute("role","option");option.setAttribute("aria-selected","false");
       option.addEventListener("pointerdown",e=>e.preventDefault());
       option.addEventListener("click",()=>complete(option));
       list.append(option);
     }
     list.hidden=false;input.setAttribute("aria-expanded","true");
   }
   count.textContent=matches.length?matches.length+(matches.length===1?" tool":" tools")+" available":
     "No matching tools. Try a shorter name or reset the filters.";
   for(const group of new Set(matches.map(item=>item.group))){
     const row=node("div",undefined,"raid-tool-grid");
     for(const item of matches.filter(item=>item.group===group)){
       const link=button(item.label,()=>{if(link.isConnected)open(item.key);});
       row.append(link);
     }
     results.append(node("h4",group),row);
   }
 }
 input.addEventListener("input",()=>filter());
 input.addEventListener("blur",close);
 input.addEventListener("keydown",e=>{
   if(e.isComposing||e.ctrlKey||e.metaKey)return;
   if(e.key==="Escape"&&!list.hidden){e.preventDefault();close();return;}
   if(e.key==="Enter"&&(selected>=0||list.childElementCount===1)){
     e.preventDefault();complete(list.children[Math.max(0,selected)]);return;
   }
   if(e.key!=="ArrowUp"&&e.key!=="ArrowDown")return;
   if(list.hidden)filter();
   const n=list.childElementCount;if(!n)return;
   e.preventDefault();
   if(selected>=0)list.children[selected].setAttribute("aria-selected","false");
   selected=e.key==="ArrowDown"?(selected+1)%n:selected<=0?n-1:selected-1;
   const option=list.children[selected];
   option.setAttribute("aria-selected","true");input.setAttribute("aria-activedescendant",option.id);
   option.scrollIntoView({block:"nearest"});
 });
 category.c.addEventListener("change",()=>filter(false));
 filter();input.focus();
}

export function mountGuildPlanning340(container,{api,eventId,canDelegate=false,live=()=>true,onCreateReady,onCalendarMode,onSignupWindowChanged,transferViewer}){
 const details=node("details",undefined,"panel"),summary=node("summary",transferViewer?"My Raid-Helper RSVP":eventId?"Signup, roster and organizer tools":"Guild raid templates and points");
 const status=node("p","","muted small"),navigation=node("div",undefined,"btn-row"),body=node("div",undefined,"stack");
 status.setAttribute("role","status");details.append(summary,status,navigation,body);container.append(details);
 let seq=0,busy=false,started=false,current=null,mode=eventId?"signup":"templates",lastPage=1,lastRound=0;
 let draftKey=null,preparingSchedule=false,uncertainDraft=null,viewer=null,initialPresets=null,focusCreate=false;
 let handoffRead=0;
 const active=n=>live()&&details.isConnected&&n===seq;
 // Keep the exact request under review in the page. A blocking browser
 // prompt could outlive the tab or leave the organizer unsure if it saved.
 function reviewChange(title,description,commit,apply){
  if(busy||!active(seq)||body.querySelector("dialog"))return;
  const opened=seq,account=viewer,dialog=node("dialog"),row=node("div",undefined,"btn-row");
  const back=button("Go back",()=>dialog.close()),submit=button(commit,()=>{
   if(!dialog.open)return;
   dialog.close();
   if(active(opened)&&!busy&&viewer===account&&details.open)apply();
  });
  dialog.setAttribute("aria-label",title);
  row.append(back,submit);
  dialog.append(node("h2",title),node("p",description),row);
  dialog.addEventListener("close",()=>dialog.remove(),{once:true});
  body.append(dialog);dialog.showModal();back.focus();
 }
 function action(label,view){navigation.append(button(label,()=>load(view)));}
 function connected391(){
   return !!original391(eventId)&&!!viewer&&current?.viewer===viewer&&current.eventId===eventId&&
     current.handoff===true&&(current.signupOpen===true||!transferViewer&&current.manager===true&&current.handoffManager===true)&&
     current.tools?.some(t=>t.key==="transfer");
 }
 function nav(){
   navigation.replaceChildren();
   if(transferViewer)return;
   if(eventId){action("My signup","signup");
    if(connected391()){
      const opened=seq;
      navigation.append(button(current.handoffManager?"Raid-Helper roster":"My Raid-Helper RSVP",()=>{
        if(active(opened)&&details.open&&connected391())operations("transfer");
      }));
    }
    action("Raid rolls","rolls");action("Raid points","points");
    if(current?.manager){action("Roster notes","roster");action("Signup answers","responses");action("Recurring series","series");}
    if(mayDelegate())navigation.append(button("Raid assistants",()=>assistants()));
    if(current?.viewer===viewer&&current?.tools?.some(t=>t.key==="fill394"))
      navigation.append(button("Find raid fill-ins",()=>operations("fill394")));
    if(current?.tools?.length&&current.viewer===viewer)navigation.append(button("Raid operations",()=>operations()));
    if(current?.canForum&&current.viewer===viewer)navigation.append(button("Signup post",()=>forum()));}
   else action("Signup templates","templates");
   action("My points history","wallet");
 }
 const read=(view,extra={})=>api("GET",path+"?"+new URLSearchParams({view,...(eventId?{event:eventId}:{}),...extra}),undefined,{live});
 function reopen391(){
   ++seq;current=null;viewer=null;uncertainDraft=null;draftKey=null;nav();
   status.textContent="Your account or access changed. Open your signup again to check your access.";
   body.replaceChildren(button("Check current access",()=>load("signup")));
 }
 // Fetch the comparison separately so a failed provider read never blocks
 // the signup or writes an RSVP. Drop private rows when the tools close.
 function showHandoff391(){
   if(!connected391()||!current.manager||!current.handoffManager)return;
   const panel=node("section",undefined,"panel stack"),contents=node("div");
   panel.dataset.handoff="preview";panel.setAttribute("aria-label","Private Raid-Helper comparison");
   heading(panel,"Raid-Helper roster");panel.append(contents);body.prepend(panel);
   const opened=seq,account=viewer,source=current;
   const visible=()=>active(opened)&&details.open&&panel.isConnected&&!busy&&current===source&&viewer===account;
   async function compare(page=1){
     if(!visible())return;
     const attempt=++handoffRead,valid=()=>attempt===handoffRead&&visible();
     contents.replaceChildren(node("p","Comparing with the original signup…","muted small"));
     try{
       const v=await read("handoff",{revision:String(source.revision),page:String(page)});
       if(!valid())return;
       if(v?.viewer!==account){reopen391();return;}
       if(v.eventId!==eventId||v.revision!==source.revision||v.original!==original391(eventId)||v.page!==page||
          !Array.isArray(v.lines)||!v.lines.length||!v.lines.every(line=>typeof line==="string"))throw Error();
       const row=node("div",undefined,"btn-row"),list=node("ul");
       contents.replaceChildren();
       for(const line of v.lines){
         if(/^(?:#\d+ · )?(Tank|Healer|Melee|Ranged|Tentative|Bench|Absent|Unknown) · /.test(line))list.append(node("li",line));
         else contents.append(node("p",line,line.startsWith("Private handoff · ")?"":"muted small"));
       }
       if(list.childElementCount)contents.append(list);
       if(page>1)row.append(button("Previous 10",()=>{if(valid())compare(page-1);}));
       if(v.next===page+1&&page<50)row.append(button("Next 10",()=>{if(valid())compare(page+1);}));
       row.append(button("Refresh comparison",()=>{if(valid())compare(page);}),originalLink391(v.original));
       contents.append(row);
     }catch(e){
       if(!valid())return;
       if(e?.status===401||e?.status===403){reopen391();return;}
       contents.replaceChildren(node("p","Comparison unavailable. Check the original post before assigning seats. Your Olympus signup is unchanged."),
         button("Retry comparison",()=>{if(valid())compare();}),
         button("Review existing holds",()=>{if(valid()&&connected391())operations("transfer");}));
     }
   }
   compare();
 }
 async function load(view=mode,page=1,round=0){
  if(busy||!live())return;const n=++seq;mode=view;lastPage=page;lastRound=round;
  body.replaceChildren();status.textContent="Loading…";nav();
  try{const pending=view==="templates"?initialPresets:null;if(pending)initialPresets=null;
   const v=await (pending||read(view,{page:String(page),round:String(round)}));if(!active(n))return;
   if(transferViewer&&transferViewer!==v.viewer){reopen391();return;}
   if(eventId&&viewer&&viewer!==v.viewer&&view!=="signup"){reopen391();return;}
   viewer=v.viewer;
   // The member pressed Review. Recheck this account and the current date
   // before opening the same preview as the planner's transfer button.
   if(transferViewer&&view==="signup"){
     current=v;
     if(!details.open)return;
     if(!connected391()){status.textContent="This transfer is no longer available. Check your calendar.";return;}
     return operations("transfer");
   }
   status.textContent="";render(view,v,page,round);
   if(uncertainDraft?.viewer!==viewer)uncertainDraft=null;
   if(uncertainDraft?.mode===view&&Object.keys(uncertainDraft.values).length){
    const d=uncertainDraft;uncertainDraft=null;body.prepend(button("Restore my unsent form values",()=>{
     for(const c of body.querySelectorAll("form input,form textarea,form select")){
      const label=c.closest("label")?.querySelector("span")?.textContent;
      if(c.form?.dataset.raidForm===d.form&&label&&Object.hasOwn(d.values,label)){c.value=d.values[label];if(c.tagName==="SELECT")c.dispatchEvent(new Event("change"));}
     }
     status.textContent="Your draft is restored. Review the current record before saving.";
    }));
   }
  }catch(e){if(active(n)){current=null;if(!eventId)onCreateReady?.(null);nav();status.textContent=errText(e);body.append(button("Check current access",()=>load(view,page,round)));}}
 }
 async function write(data,view=mode,after,onError){
  if(busy||!live())return;
  busy=true;const n=++seq;
  body.querySelector('[data-handoff="preview"]')?.remove();
  for(const control of details.querySelectorAll("button,input,textarea,select"))control.disabled=true;
  status.textContent=data.action==="assistants373"&&["list","review"].includes(data.operation)?"Checking raid assistants…":
    data.action==="operation343"?"Checking raid operations…":data.action==="forumPreview"?"Checking the signup post…":"Saving…";
  try{
   const v=await api("POST",path,{...data,viewer,...(eventId?{event:eventId}:{})},{live});
   if(!active(n))return;
   busy=false;if(after){await after(v);return;}
   await load(view,lastPage,lastRound);
   if(active(seq)&&status.textContent==="")status.textContent=v.applied===false?"No new entry was recorded. Review the current ledger.":"Saved.";
  }catch(e){
   if(!active(n))return;
   busy=false;
   if(e?.status===409&&e.data?.error==="reload"){
    status.textContent="A newer planner is available. Your unsent fields are still here. Copy anything you need before refreshing.";
    navigation.replaceChildren(button("Refresh page",()=>location.reload()));
    for(const c of body.querySelectorAll("input,textarea,select"))c.disabled=false;
    return;
   }
   const denied=e?.status===401||e?.status===403;
   if(denied){current=null;viewer=null;draftKey=null;if(!eventId)onCreateReady?.(null);uncertainDraft=null;body.replaceChildren();nav();status.textContent=errText(e);return;}
   const remembered={};
   const submitted=body.querySelector("form[data-raid-submitted]");
   if(submitted)for(const c of submitted.querySelectorAll("input,select,textarea")){
    const name=c.closest("label")?.querySelector("span")?.textContent;if(name)remembered[name]=c.value;
   }
   uncertainDraft={mode,viewer,form:submitted?.dataset.raidForm,values:remembered};
   body.replaceChildren();nav();status.textContent=errText(e);
   if(onError)onError();else body.append(button("Check the saved result",()=>load(view,lastPage,lastRound)));
  }finally{busy=false;}
 }
 function mayDelegate(){
   return canDelegate===true&&current?.manager===true&&current.eventId===eventId&&current.viewer===viewer;
 }
 // .373: Resolve a Forever member on the server. The site's general name
 // search covers a different Discord server and cannot establish this identity.
 function assistants(operation="list",target,version){
   if(busy||!live()||!mayDelegate())return;
   const revision=current.revision,lookup=operation==="review";
   const identity=p=>typeof p?.id==="string"&&/^[1-9][0-9]{16,19}$/.test(p.id)&&typeof p.name==="string";
   const label=p=>(p.name&&p.name!==p.id?p.name:"Discord member")+" ("+p.id+")";
   const readback=()=>body.append(button("Check current assistants",()=>assistants()));
   return write({action:"assistants373",operation,revision,...(target?{target,version}:{})},"signup",v=>{
     nav();body.replaceChildren();
     if(!Number.isSafeInteger(v?.version)||v.version<0||!Array.isArray(v.assistants)||v.assistants.length>8||!v.assistants.every(identity)||
        (lookup&&(!identity(v.candidate)||v.candidate.id!==target||v.version!==version||!v.candidate.name||
          v.assistants.length===8||v.assistants.some(p=>p.id===target)))||
        (operation==="grant"&&!v.assistants.some(p=>p.id===target))||
        (operation==="revoke"&&v.assistants.some(p=>p.id===target))){
       status.textContent="Could not confirm the current access list. Check it before making changes.";
       readback();return;
     }
     const loaded=seq,list=v.assistants;
     const scope=(v.anchor===eventId?"This is the current source for future repeats. When Olympus creates the next date, that date takes over as the source.":"This list applies to this date only. For future repeats, change the latest date in the series.")+" Existing dates keep their own lists.";
     const rights="Assistants can edit or cancel this raid, read private signup notes and answers, manage seats, post announcements and record attendance. Only you can change this list. You remain the owner.";
     const title=node("h3","Raid assistants · "+list.length+" of 8");
     title.tabIndex=-1;
     body.append(title,node("p",rights),node("p",scope,"muted small"));
     status.textContent=operation==="grant"?"Assistant added.":operation==="revoke"?"Assistant removed.":"";
     if(v.anchor&&v.anchor!==eventId&&/^[A-Za-z0-9_-]{22}$/.test(v.anchor)){
       const link=node("a","Manage the date used for future repeats");
       link.href="#/community/calendar/"+v.anchor;body.append(link);
     }
     for(const person of list){
       const row=node("div",undefined,"btn-row");
       const revoke=button("Remove access",()=>{
         if(active(loaded))reviewChange("Remove raid assistant?",label(person)+". "+scope,"Confirm removal",
           ()=>assistants("revoke",person.id,v.version));
       });
       revoke.setAttribute("aria-label","Remove access for "+label(person));
       row.append(node("span",label(person)),revoke);body.append(row);
     }
     if(!list.length)body.append(node("p","You haven’t added any assistants yet."));
     if(list.length<8){
       const id=field("Discord user ID",lookup?target:"");
       id.c.required=true;id.c.inputMode="numeric";id.c.autocomplete="off";id.c.pattern="[1-9][0-9]{16,19}";
       id.c.title="Use a Discord user ID with 17 to 20 digits.";
       body.append(node("p","In Olympus Forever, right-click the member and choose Copy User ID. If it’s missing, enable Developer Mode in Discord’s Advanced settings. Review the account before granting access.","muted small"));
       form(body,"Review assistant",[id],()=>{
         if(active(loaded))assistants("review",id.c.value.trim(),v.version);
       });
     }
     if(details.open)title.focus();
     if(lookup&&details.open)reviewChange("Grant raid access to "+label(v.candidate)+"?",rights+" "+scope,
       "Grant access",()=>assistants("grant",target,v.version));
   },readback);
 }
 function operations(key,value="view",fields={}){
   if(busy||!live()||!current?.revision||current.viewer!==viewer)return;
   const tools=current.tools;
   if(!key){
     ++seq;nav();body.replaceChildren();status.textContent="";heading(body,"Raid operations");
     body.append(node("p","Choose a tool to see this raid’s details. Series and server settings can affect other dates.","muted small"));
     const sections=[
       ["Your raid",["access","inbox","reference","groups","transfer","exchange","timers","lockouts","bosses","links","softres","reserves","draw","prefs","feeds","invites","itemlookup","myrole","absence","labels"]],
       ["Roster and attendance",["review","explorer","unsigned","compare","clients","history","rooms","dkp","seatcleanup","datecleanup","stats"]],
       ["Planning and publication",["fill394","desks","notes","readiness","rollover","posts","native","archive","board","layout","profiles","profilefile","presets","webhook","vocabulary","quick","advanced","mirror","reminders"]],
       ["Server settings",["desksadmin","grouproles","transition","brand","settings","notices","settingsfile","serverapi","serverhooks"]]
     ];
     const grouped=new Set(sections.flatMap(([,keys])=>keys));
     sections.push(["Other tools",tools.filter(t=>!grouped.has(t.key)).map(t=>t.key)]);
     const opened=seq;
     operationDirectory357(body,sections,tools,k=>{
       if(active(opened)&&details.open&&current?.tools===tools)operations(k);
     });
     return;
   }
   const fromDirectory=body.querySelector(".raid-tools357");
   return write({action:"operation343",tool:key,value,fields,revision:current.revision},"signup",v=>{
     nav();body.replaceChildren();status.textContent="";
     if(key==="transfer"){
       const title=node("h3");title.dataset.handoff="transfer";body.append(title);
       if(!details.open)return;
       title.textContent=v.title;
     }else heading(body,v.title);
     if(fromDirectory&&details.open&&document.activeElement===document.body){
       const title=body.firstElementChild;title.tabIndex=-1;title.focus();
     }
     const loaded=seq;
     if(key==="bosses")bossLines357(body,v.lines,()=>active(loaded));
     else operationLines345(body,v.lines,()=>active(loaded));
     if((key==="layout"||key==="board"||key==="mirror")&&v.card&&Number.isInteger(v.card.color)&&v.card.color>=0&&v.card.color<=0xffffff){
       const card=node("section",undefined,"panel stack");
       card.setAttribute("aria-label","Raid card preview");
       card.style.borderLeft="5px solid #"+v.card.color.toString(16).padStart(6,"0");
       if(v.card.thumbnail){
         const img=node("img",undefined,"rp-thumbnail");
         img.src=raidArt357(v.card.title).icon;img.alt="";card.append(img);
       }
       if(v.card.author)card.append(node("strong","Olympus Forever","rp-brand"));
       card.append(node("h4",v.card.title));
       body.append(card);
       operationLines345(card,v.card.lines,()=>active(loaded),true);
     }
     const row=node("div",undefined,"btn-row");
     for(const link of v.links||[]){
       if(key==="transfer"){
         if(connected391()&&current.handoffManager&&link.url===original391(eventId))row.append(originalLink391(link.url));
         continue;
       }
       const native=key==="native"&&/^https:\/\/discord\.com\/events\/1578862258392408185\/[1-9]\d{16,19}$/.test(link.url);
       const archived=key==="archive"&&/^https:\/\/discord\.com\/channels\/1578862258392408185\/([1-9]\d{16,19})\/\1$/.test(link.url);
       const item=key==="itemlookup"&&/^https:\/\/www\.wowhead\.com\/forever\/item=[1-9]\d{0,6}$/.test(link.url);
       const desk=key==="desks"&&/^https:\/\/discord\.com\/channels\/1578862258392408185\/[1-9]\d{16,19}$/.test(link.url);
       const planner=key==="inbox"&&link.url===location.origin+"/?to=community%2Fraid-planner";
       const date=key==="reference"&&link.url.startsWith(location.origin+"/?to=community%2Fcalendar%2F")&&/^[\w-]{22}$/.test(link.url.slice((location.origin+"/?to=community%2Fcalendar%2F").length));
       if(!desk&&!planner&&!date&&!native&&!item&&!archived&&!/^https:\/\/(?:softres\.it\/raid|www\.warcraftlogs\.com\/reports)\/[A-Za-z0-9]+$/.test(link.url))continue;
       const a=node("a",link.label,"btn");a.href=link.url;a.rel="noopener noreferrer";a.target="_blank";row.append(a);
     }
     for(const shortcut of v.shortcuts||[]){
       const target=tools.find(t=>t.key===shortcut.key);
       if(target)row.append(button(target.label,()=>operations(target.key)));
     }
     for(const item of v.actions||[])row.append(button(item.label,()=>operations(key,item.value)));
     if(row.childElementCount)body.append(row);
     if(key==="brand"&&v.definition){
       if(v.copy&&fields.webp&&/^(avatar|banner):\d{10}:[\w-]{43}$/.test(v.copy)){
         const target=v.copy.split(":")[0];
         body.append(button("Confirm new Forever "+target,()=>{
           if(active(loaded))operations(key,"form",{...fields,choice:v.copy});
         }));
       }else if(!v.copy){
         // Re-encode to one bounded frame. Never upload the original or put a
         // data URI into a live image element. Submit the same bytes twice.
         const kind=select("Change",[["avatar","Server avatar"],["banner","Server banner"]],"avatar");
         const file=field("Local PNG, JPEG or WebP · 4 MB maximum","","file"),canvas=node("canvas");
         file.c.accept="image/png,image/jpeg,image/webp";canvas.hidden=true;
         const info=node("p","Choose an image to preview a centered crop.","muted small");
         info.setAttribute("role","status");
         let encoded="",nonce=0;
         const preview=button("Review image",()=>{
           if(!encoded||!active(loaded))return;
           operations(key,"form",{choice:kind.c.value,webp:encoded.slice(0,3900),b:encoded.slice(3900,7800),
             c:encoded.slice(7800,11700),d:encoded.slice(11700)});
         });
         preview.disabled=true;
         const prepare=async()=>{
           const id=++nonce,f=file.c.files[0],avatar=kind.c.value==="avatar";
           preview.disabled=true;canvas.hidden=true;encoded="";
           if(!f)return;
           info.textContent="Preparing the image on this device…";
           let image;
           try{
             if(!["image/png","image/jpeg","image/webp"].includes(f.type)||!f.size||f.size>4194304)throw Error();
             image=await createImageBitmap(f);
             if(id!==nonce||!active(loaded))return;
             if(image.width*image.height>16000000)throw Error();
             for(const h of [256,192,128,96]){
               canvas.width=avatar?h:h*5/2;canvas.height=h;
               const scale=Math.max(canvas.width/image.width,h/image.height),w=canvas.width/scale,y=h/scale;
               canvas.getContext("2d",{alpha:false}).drawImage(image,(image.width-w)/2,(image.height-y)/2,w,y,0,0,canvas.width,h);
               for(const quality of [.9,.72,.55,.36]){
                 const uri=canvas.toDataURL("image/webp",quality);
                 const frame=opaqueWebP354(uri);
                 if(frame.length>15600)continue;
                 encoded=frame;
                 canvas.style.maxWidth="100%";canvas.style.height="auto";canvas.hidden=false;
                 info.textContent="Centered crop · "+canvas.width+" × "+h+". Review sends this compressed copy to Olympus for a two-minute confirmation.";
                 preview.disabled=false;return;
               }
             }
             throw Error();
           }catch{
             if(id===nonce&&active(loaded))info.textContent="Use a smaller still image and a browser that can export WebP.";
           }finally{image?.close();}
         };
         file.c.addEventListener("change",prepare);kind.c.addEventListener("change",prepare);
         body.append(kind.box,file.box,canvas,info,preview);
       }
     }
     if(v.copy&&key!=="brand"){
       const secret=key==="feeds"||key==="serverapi";
       const output=field(secret?"Private key · shown once":"Export",v.copy,"textarea");output.c.readOnly=true;output.c.rows=secret?3:6;
       if(secret){
         output.c.autocomplete="off";output.c.spellcheck=false;
         v.copy="";
         const expires=Date.now()+60000;
         const checkAge=()=>{if(Date.now()>=expires)hide();};
         const hide=()=>{
           output.c.value="";output.c.disabled=true;
           window.removeEventListener("pagehide",hide);
           document.removeEventListener("visibilitychange",checkAge);
           window.removeEventListener("hashchange",hide);
         };
         window.addEventListener("pagehide",hide);
         document.addEventListener("visibilitychange",checkAge);
         window.addEventListener("hashchange",hide);
         body.append(node("p","Store this privately. Anyone with the key can read its feed. It clears here after one minute.","muted small"),button("Hide now",hide));
         setTimeout(hide,60000);
       }
       body.append(output.box,button(secret?"Select private key":"Select export",()=>{output.c.focus();output.c.select();}));
       const download=key==="explorer"&&v.copy.startsWith("[")?["Download this roster page (.json)","olympus-roster-page.json","application/json"]:
         key==="explorer"?["Download this roster page (.csv)","olympus-roster-page.csv","text/csv"]:
         key==="settingsfile"?["Download Forever defaults (.json)","olympus-forever-defaults.json","application/json"]:
         (key==="reserves"||key==="softres")&&v.copy.startsWith("ItemId,")?["Download reserves (.csv)","olympus-reserves.csv","text/csv"]:
         key==="serverhooks"?["Download setup (.json)","olympus-webhook-setup.json","application/json"]:
         key==="webhook"?["Download snapshot (.json)","olympus-raid-snapshot.json","application/json"]:
         key==="history"?["Download this page (.csv)","olympus-raid-history.csv","text/csv"]:
         key==="review"&&v.copy.startsWith("Roster_label,")?["Download this review page (.csv)","olympus-raid-review-page.csv","text/csv"]:
         key==="review"?["Download review totals (.csv)","olympus-raid-review.csv","text/csv"]:
         key==="profilefile"?["Download raid profile (.json)","olympus-raid-profile.json","application/json"]:
         (key==="clients"||key==="timers")&&v.copy.startsWith("BEGIN:VCALENDAR")?["Download this date (.ics)","olympus-raid.ics","text/calendar"]:
         key==="clients"?["Download comparison (.csv)","olympus-raid-comparison.csv","text/csv"]:
         (key==="reserves"||key==="softres")?["Download reserves (.txt)","olympus-reserves.txt","text/plain"]:
         key==="exchange"?["Download RSVP (.json)","olympus-rsvp.json","application/json"]:
         key==="presets"&&v.copy.startsWith("{")?["Download template (.json)","olympus-template.json","application/json"]:
         key==="presets"?["Download template (.txt)","olympus-template.txt","text/plain"]:null;
       if(download)body.append(button(download[0],()=>{
         if(!active(loaded)||!output.c.isConnected)return;
         const link=node("a"),url=URL.createObjectURL(new Blob([v.copy],{type:download[2]+";charset=utf-8"}));
         link.download=download[1];link.href=url;
         try{link.click();}finally{setTimeout(()=>URL.revokeObjectURL(url),30000);}
       }));
     }
     const def=v.definition;
     if(def&&key!=="brand"){
       const input=def.fields.map(([id,label,limit,required])=>{
         const f=field(label,"",limit>100?"textarea":"text",limit);
         f.c.required=required;f.c.autocomplete="off";return {...f,id};
       });
       if(["exchange","compare","presets","clients","profilefile","settingsfile","reserves","softres","itemlookup"].includes(key)){
         const uploader=node("label",undefined,"stack"),picker=node("input"),feedback=node("p","","muted small");
         picker.type="file";picker.accept=key==="presets"?".json,.txt":key==="softres"?".csv,.txt":key==="itemlookup"||key==="reserves"?".csv,.txt":key==="settingsfile"?".json":key==="clients"?".csv,.json,.txt,.ics":key==="profilefile"?".json":key==="exchange"?".json":key==="compare"?".csv,.txt":".txt";
         const label=key==="softres"?"Load SoftRes or Gargul (.csv or .txt)":key==="reserves"?"Load my SoftRes choices (.csv)":key==="itemlookup"?"Load item names (.csv or .txt)":key==="settingsfile"?"Load Forever defaults (.json)":key==="profilefile"?"Load raid profile (.json)":key==="clients"?"Load SoftRes, Gargul, Warcraft Logs or calendar file":
           key==="exchange"?"Load my RSVP (.json)":key==="compare"?"Load SoftRes CSV or Warcraft Logs names":"Load Olympus template (.txt or .json)";
         feedback.setAttribute("role","status");
         uploader.append(node("span",label),picker);body.append(uploader,feedback);
         const fields=input.filter(item=>item.c.tagName==="TEXTAREA"&&(key==="reserves"?item.id==="item":key==="itemlookup"?item.id==="file":true));
         const clear=()=>fields.forEach(({c})=>{c.value="";});
         let attempt=0;
         picker.addEventListener("change",async()=>{
           const file=picker.files?.[0],id=++attempt;
           if(!file)return;
           clear();
           if(!fields.length||file.size>12000){feedback.textContent="Choose a smaller file or paste the complete entries below.";return;}
           try{
             const text=new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer()).replace(/\r\n?/g,"\n").trim();
             if(attempt!==id||!active(loaded)||!picker.isConnected)return;
             if(!text||text.includes("\0"))throw Error();
             const parts=[""];
             for(const line of text.split("\n")){
               const i=parts.length-1,next=parts[i]?parts[i]+"\n"+line:line;
               if(next.length<=fields[i].c.maxLength)parts[i]=next;
               else if(parts[i]&&fields[i+1]&&line.length<=fields[i+1].c.maxLength)parts.push(line);
               else throw Error();
             }
             parts.forEach((text,i)=>{fields[i].c.value=text;});
             if(key==="compare")input.find(x=>x.id==="format").c.value=text.split("\n")[0].replaceAll('"',"")==="ItemId,Name,Class,Note,Plus"?"SOFTRES":"LOGS";
             feedback.textContent="Loaded locally. Check the fields below before continuing.";
           }catch{
             if(attempt===id&&active(loaded)){clear();feedback.textContent="The complete file did not fit or was unreadable. Use UTF-8 and check each field’s limit.";}
           }
         });
       }
       form(body,def.title,input,()=>operations(key,"form",Object.fromEntries(input.map(({id,c})=>[id,c.value]))));
     }
     const footer=node("div",undefined,"btn-row");
     footer.append(button("Refresh this tool",()=>operations(key)));
     if(!transferViewer)footer.append(button("All raid operations",()=>operations()));
     body.append(footer);
   },()=>body.append(button("Check this tool again",()=>operations(key)),button("Refresh raid",()=>load("signup"))));
 }
 function sub(title){const b=node("details",undefined,"stack");b.append(node("summary",title));body.append(b);return b;}
 function forum(request={action:"forumPreview"}){
  if(!current?.canForum||current.viewer!==viewer)return;
  const {revision,starts,signupCutoff,closed,signupOpen}=current;
  const review=request.action==="forumPreview"&&request.due!==undefined;
  const latest=60*Math.floor(Math.min(starts-300,signupCutoff-1)/60);
  const ready=()=>latest>=Math.floor(Date.now()/1000)+300&&!closed&&signupOpen!==false;
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
  const stamp=at=>new Date(at*1000).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"})+
    " ("+zone+") · "+new Date(at*1000).toISOString().slice(0,16).replace("T"," ")+" UTC";
  const retry=()=>body.append(button("Check signup post status",()=>forum()),button("Refresh raid",()=>load("signup")));
  return write({...request,revision},"signup",v=>{
   body.replaceChildren();nav();
   const messages={
    none:review?"Preview only. Confirm below to schedule one new thread.":request.action==="forumCancel"?"Scheduled post cancelled. The raid is unchanged.":"No signup post scheduled.",
    queued:"Scheduled for this raid only. Check back here for the result.",
    stale:"This schedule is no longer valid. Cancel it and review this raid again before scheduling.",
    claimed:"Posting is in progress. Check the status again before taking any action.",
    posted:"Posted to Forever’s #raid-signups forum.",
    refused:"Publication was refused. Check the forum permissions with a moderator.",
    unknown:"Delivery is uncertain. Check #raid-signups with a moderator before making another post."
   };
   if(!v||!Object.hasOwn(messages,v.state)||typeof v.name!=="string"||typeof v.content!=="string"||
      (["none","queued","stale"].includes(v.state)&&!/^[-_a-zA-Z0-9]{43}$/.test(v.token))||
      (v.due!==undefined&&!Number.isSafeInteger(v.due))||request.action==="forumSchedule"&&v.state==="none"||
      (review&&v.state==="none"&&(v.due!==request.due||!v.name||!v.content))){
     status.textContent="Could not confirm the result. Check the saved status before taking another action.";retry();return;
   }
   status.textContent=v.refreshing?"Update pending. Olympus checks the original signup post every five minutes. Use /raid hub while it catches up. Your signup stays on the calendar.":messages[v.state];
   heading(body,"Forever · #raid-signups");
   body.append(node("p","Raid starts "+stamp(starts)));
   const due=review&&v.state==="none"?request.due:v.due;
   if(due)body.append(node("strong","Post time "+stamp(due)));
   if(v.name&&v.content&&["queued","none"].includes(v.state))body.append(node("pre",v.name+"\n"+v.content,"pre-wrap"));
   if(v.state==="posted"&&/^https:\/\/discord\.com\/channels\/1578862258392408185\/\d{17,20}(\/\d{17,20})?$/.test(v.url)){
    const link=node("a","Open signup post","btn");link.href=v.url;link.rel="noopener noreferrer";link.target="_blank";body.append(link);
   }
   if(v.state==="queued"||v.state==="stale"){
    body.append(button("Cancel scheduled post",()=>{
     reviewChange("Cancel the scheduled signup post?",(v.name||"This date")+" · The raid and its signups will stay.",
       "Confirm post cancellation",()=>forum({action:"forumCancel",token:v.token}));
    }));
   }
   if(v.state==="none"&&v.paired){
     status.textContent="Raid-Helper owns this signup. Use Bring my Raid-Helper RSVP for personal confirmation.";
   }else if(v.state==="none"&&ready()){
    body.append(node("p","Olympus checks every five minutes. Leave five minutes from now and another five before the raid. Post before signups close. Check for a Raid-Helper post to avoid duplicates. Only this date will be scheduled.","muted small"));
    if(review){
     body.append(button("Confirm one signup post",()=>{
      if(due<Math.floor(Date.now()/1000)+300){status.textContent="That post time is now less than five minutes away. Choose Change post time to preview a later slot.";return;}
      forum({action:"forumSchedule",due,token:v.token});
     }),button("Change post time",()=>forum()));
    }else{
     const when=field("Post time in "+zone,"","datetime-local");when.c.required=true;
     body.append(button("Use previous Sunday at noon",()=>{when.c.value=previousSunday(starts);when.c.focus();}));
     form(body,"Preview signup post",[when],()=>{
      const date=new Date(when.c.value),time=date.getTime()/1000;
      if(!Number.isFinite(time)||localMinute(date)!==when.c.value||time<Math.floor(Date.now()/1000)+300||time>starts-300||time>=signupCutoff){
       status.textContent="Choose a valid local time at least five minutes from now. The latest available minute is "+stamp(latest)+".";
       when.c.focus();return;
      }
      forum({action:"forumPreview",due:time});
     });
    }
   }else if(v.state==="none")body.append(node("p","Posting needs open signups and five minutes on either side of the chosen time."));
   if(v.state!=="none")body.append(button("Check signup post status",()=>forum()));
  },retry);
 }
 function more(v,view,page,round=0){
  if(page!==1)body.append(button("First page",()=>load(view,1,round)));
  if(v.next)body.append(button("Next page",()=>load(view,parsePage(v.next),round)));
 }
 async function recover(op,onAbsent){
  if(busy||!live())return;
  const n=++seq;body.replaceChildren();status.textContent="Checking the original scheduling request…";
  try{
   const r=await read("operation",{operation:op});if(!active(n))return;
   if(r.viewer!==viewer){draftKey=null;uncertainDraft=null;status.textContent="Your signed-in account changed. Reopen the planner.";return;}
   if(r.event){
    try{sessionStorage.removeItem(draftKey);}catch{}
    status.textContent="Scheduled.";const l=node("a",r.event.title,"btn");l.href="#/community/calendar/"+encodeURIComponent(r.event.id);body.append(l,button(eventId?"Back to source raid":"Back to templates",()=>load(eventId?"signup":"templates")));return;
   }
   status.textContent="No retained raid was found for this scheduling request. Use the same request to submit your intended raid.";
   if(onAbsent)body.append(button("Use my revised details for this request",onAbsent));
   body.append(button(eventId?"Back to source raid":"Return to the templates",()=>load(eventId?"signup":"templates")));
  }catch(e){if(active(n)){status.textContent=errText(e);body.append(button("Check original request",()=>recover(op)));}}
 }
 function scheduleButton(box,slot){
  const name=field("Raid title",slot?.copy?.title||"","text",80),when=field("Start in your local time","","datetime-local"),notes=field("Preparation notes","","textarea",500);
  const minutes=field("Duration in minutes",120,"number"),places=field("Total places (1–100)","","number");
  minutes.c.min="15";minutes.c.max="720";minutes.c.required=true;places.c.min="1";places.c.max="100";
  name.c.required=true;when.c.required=true;places.c.required=true;notes.c.required=true;
  if(!slot)box.append(node("p","Total places sets the roster size. More players can sign up and you choose who receives an offer.","muted small"));
  box.append(node("p","Public raids open one thread in #raid-signups, create a Discord Event and notify @everyone once in #raid-announcements. Your Discord name and notes will be visible. Tests and pilots skip public posts.","muted small"));
  form(box,slot?"Schedule raid":"Create raid",slot?[name,when,notes]:[name,when,minutes,places,notes],async()=>{
   const date=new Date(when.c.value);if(!Number.isFinite(date.getTime())||busy||preparingSchedule)return;
   preparingSchedule=true;
   const data={...(slot?.copy?{action:"copySetup",event:eventId,revision:slot.revision}:slot?{action:"schedule",slot:slot.slot,revision:slot.revision}:{action:"scheduleBasic",minutes:Number(minutes.c.value),capacity:places.c.value===""?null:Number(places.c.value)}),
    title:name.c.value,starts:date.toISOString().replace(/\.\d{3}Z$/,"Z"),details:notes.c.value};
   try{
    const key=draftKey;if(!key)throw Error();
    const raw=sessionStorage.getItem(key),prior=raw?JSON.parse(raw):null;
    const op=prior?.operation||crypto.randomUUID();
    if(!prior)sessionStorage.setItem(key,JSON.stringify({operation:op,hash:null}));
    const buffer=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(op+JSON.stringify(data)));
    if(key!==draftKey||!live())return;
    const hash=Array.from(new Uint8Array(buffer),b=>b.toString(16).padStart(2,"0")).join("");
    const send=()=>{
      try{sessionStorage.setItem(key,JSON.stringify({operation:op,hash}));}catch{status.textContent="Allow session storage to preserve the original scheduling request.";return;}
      write({...data,operation:op},eventId?"signup":"templates",()=>recover(op),()=>body.append(button("Check original request",()=>recover(op))));
    };
    if(prior&&prior.hash!==hash){
      status.textContent="These details differ from your pending request. Check whether the original raid was scheduled.";
      body.prepend(button("Check original before changing details",()=>recover(op,send)));return;
    }
    send();
   }catch{status.textContent="Enable session storage to keep this scheduling request safe across reloads.";}
   finally{preparingSchedule=false;}
  });
 }
 function templates(v){
  onCalendarMode?.(v.calendarMode);
  nav();if(!v.organizer){onCreateReady?.(null);body.append(node("p","Scheduling and signup templates are available to current raid organizers."));return;}
  draftKey=pendingKey+"."+v.viewer;
  try{const raw=sessionStorage.getItem(draftKey),op=raw&&JSON.parse(raw).operation;if(op)body.append(button("Check my last scheduling request",()=>recover(op)));}catch{}
  const basic=sub("Schedule a guild raid");basic.dataset.createRaid="true";scheduleButton(basic,null);
  if(focusCreate){basic.open=true;basic.querySelector("input")?.focus();focusCreate=false;}
  if(onCreateReady)onCreateReady(openCreate);
  for(const slot of v.slots){
   const s=slot.settings||{},p=s.seatPolicy,formData=s.signupForm||{},roles=s.roleTargets||{};
   const b=sub(cap(slot.slot)),duration=field("Duration in minutes",s.minutes??120,"number"),capacity=field("Total capacity (blank for unlimited)",s.capacity??"","number"),
    fields=["tank","healer","damage"].map(k=>field(cap(k)+" places",roles[k]??0,"number")),
    limits=field("Automatic seat limits",p?(p.limits.length?p.limits.map(x=>(x.kind==="role"?"role/":"")+x.key+"="+x.max).join("\n"):"CAPACITY ONLY"):"OFF","textarea",500),
    questions=field("Optional questions, one per line",(formData.questions||[]).join("\n"),"textarea",137),
    emoji=field("RSVP emoji, one choice=emoji per line",Object.entries(formData.emoji||{}).map(([k,x])=>k+"="+x).join("\n"),"textarea",500);
   limits.c.setAttribute("aria-description","Use OFF, CAPACITY ONLY, or one limit per line such as role/healer=3 or priest/holy=1.");
   b.append(node("p","Use OFF to choose seats yourself and keep signups open beyond roster size. For automatic seating, use CAPACITY ONLY or limits such as role/healer=3 and priest/holy=1. Existing raids retain their saved settings.","muted small"));
   form(b,"Save template",[duration,capacity,...fields,limits,questions,emoji],()=>write({action:"template",slot:slot.slot,revision:slot.revision,
    minutes:Number(duration.c.value),capacity:capacity.c.value===""?null:Number(capacity.c.value),tank:Number(fields[0].c.value),healer:Number(fields[1].c.value),damage:Number(fields[2].c.value),rules:limits.c.value,questions:questions.c.value,emoji:emoji.c.value}));
   if(slot.settings){heading(b,"Schedule from this template");scheduleButton(b,slot);}
  }
 }
 function signup(v){
  current=v;nav();
  showHandoff391();
  if(v.copy){
   draftKey=pendingKey+"."+v.viewer;
   const copy=sub("Copy raid setup");
   copy.append(node("p",v.copy.minutes+" minutes · "+(v.copy.capacity?v.copy.capacity+" roster seats":"no roster limit")+
    ". Keeps role targets, seat rules, questions and emoji. Choose a new start. The new raid starts without signups, reminders or a custom deadline. A public date gets a Discord event and one @everyone notice."));
   try{const raw=sessionStorage.getItem(draftKey),op=raw&&JSON.parse(raw).operation;if(op)copy.append(button("Check my last scheduling request",()=>recover(op)));}catch{}
   scheduleButton(copy,v);
  }
  if(!v.closed){
   const deadline=v.signupDeadline??v.signupCutoff;
   const state=v.signupPaused?"An organizer closed signups.":v.signupOpen===false?"The signup deadline has passed.":"Signups are open.";
   body.append(node("p",state+" Scheduled deadline: "+new Date(deadline*1000).toLocaleString()+"."));
   if(v.manager&&v.canChangeWindow){
    body.append(button(v.signupPaused?"Reopen signups":"Close signups now",()=>write({
     action:v.signupPaused?"reopenSignup":"closeSignup",revision:v.revision
    },"signup",onSignupWindowChanged?()=>onSignupWindowChanged():undefined)));
    body.append(node("p","Only this raid changes. Signups stay on the roster and participants can still withdraw. An armed reminder is cancelled. Update any published announcement after the change.","muted small"));
   }
  }
  if(v.targets.length){heading(body,"Requested composition");for(const t of v.targets){const n=v.assigned.filter(r=>r.cls===t.cls&&(!t.spec||r.spec===t.spec)).reduce((sum,r)=>sum+r.n,0);body.append(node("p",cap(t.cls)+(t.spec?" · "+cap(t.spec):"")+" · "+n+" of "+t.seats+" seats filled"));}}
  if(v.own){const o=v.own,base={revision:v.revision,signupRevision:o.signupRevision,detailRevision:o.detailRevision};
   const required=o.status==="yes"||o.status==="tentative";
   const b=sub("My class, specialization and organizer note"),cls=select("Class",[["",required?"Choose class…":"Undeclared"],...Object.keys(v.classes).map(k=>[k,cap(k)])],o.cls),
    spec=select("Specialization",[]);
   cls.c.required=spec.c.required=required;
   const specs=()=>spec.fill([["",required?"Choose specialization…":"Undeclared"],...(v.classes[cls.c.value]||[]).map(s=>[s.key,s.label])]);specs();spec.c.value=o.spec;cls.c.addEventListener("change",specs);
   b.append(node("p","Forever raid cards show your declared class or your selected verified character’s class. Hiding your name on this date hides your class too. Specialization and organizer notes stay off the cards.","muted small"));
   form(b,"Save class and specialization",[cls,spec],()=>write({...base,action:"class",cls:cls.c.value,spec:spec.c.value}));
   const note=field("Private note for this raid’s organizers",o.note,"textarea",180);form(b,"Save organizer note",[note],()=>write({...base,action:"note",note:note.c.value.trim()}));
   if(v.questions.length){const answers=sub("My private signup answers"),fields=v.questions.map(q=>field(q,o.answers.find(r=>r.question===q)?.answer||"","text",160));
    if(required)for(const {c} of fields){
     c.required=true;
     c.addEventListener("input",()=>c.setCustomValidity(c.value.trim()?"":"Answer this question to keep your signup complete."));
    }
    form(answers,"Save answers",fields,()=>write({...base,action:"answers",answerRevision:o.answerRevision,answers:fields.map(f=>f.c.value.trim())}));}
  }else if(!v.closed&&v.signupOpen!==false)body.append(node("p","RSVP to this occurrence to enter your class, specialization or signup answers."));
  if(v.manager&&!v.closed){
   const b=sub("Composition and signup deadline"),targets=field("Class or specialization targets",v.targets.map(t=>t.cls+(t.spec?"/"+t.spec:"")+"="+t.seats).join("\n"),"textarea",600);
   b.append(node("p","Enter one target per line, such as priest/holy=2. Clear the field to remove targets.","muted small"));
   form(b,"Save targets",[targets],()=>write({action:"targets",revision:v.revision,targets:targets.c.value.trim()||"clear"}));
   const lead=field("Close signups this many minutes before the raid",(v.starts-(v.signupDeadline??v.signupCutoff))/60,"number");
   form(b,"Save signup deadline",[lead],()=>write({action:"deadline",revision:v.revision,minutes:Number(lead.c.value)},"signup",onSignupWindowChanged?()=>onSignupWindowChanged():undefined));
  }
  if(v.manager&&v.labels){const b=sub("Attendance labels"),fs=outcomeNames.map((s,i)=>field(cap(s),v.labels[i],"text",24));
   form(b,"Save attendance labels",fs,()=>write({action:"labels",revision:v.revision,labels:fs.map((f,i)=>outcomeNames[i]+"="+f.c.value).join("\n")}));}
  if(!body.childNodes.length)body.append(node("p","There are no signup changes available for this occurrence."));
 }
 function render(view,v,page,round){
  if(view==="templates"){templates(v);return;}
  if(view==="signup"){signup(v);return;}
  if(view==="series"){const s=v.series,b=sub("Recurring schedule"),days=Math.round((s?.weeks||1)*7),
    cadence=n=>n===1?"Daily":n===7?"Weekly":n===14?"Every two weeks":"Every "+n+" days";
   b.open=true;const zone=field("IANA time zone",s?.zone||Intl.DateTimeFormat().resolvedOptions().timeZone),wall=field("Next date and time in that zone",s?.wall||"","datetime-local"),
    repeat=select("Repeat",Array.from({length:24},(_,i)=>[String(i+1),cadence(i+1)]),String(days));wall.c.required=true;
   if(s)b.append(node("p","Series status: "+s.status+". Saving a new rule stops automatic signup posts. Re-enable them in Recurring signup posts."));
   form(b,"Save recurring schedule",[zone,wall,repeat],()=>write({action:"series",revision:v.revision,seriesRevision:s?.revision||0,zone:zone.c.value,wall:wall.c.value,days:Number(repeat.c.value)}));
   if(s)b.append(button("Stop future dates",()=>reviewChange("Stop this recurring schedule?",
     cadence(days)+" · "+s.wall.replace("T"," ")+" · "+s.zone+
     ". Existing dates and signups stay on the calendar. No more dates will be created by this schedule.",
     "Confirm stop",()=>write({action:"stopSeries",revision:v.revision,seriesRevision:s.revision}))));
   else b.append(node("p","No recurring schedule is active for this raid."));
   return;
  }
  if(view==="roster"||view==="responses"){
   if(view==="roster")showHandoff391();
   for(const x of v.rows){heading(body,x.name);if(view==="roster")body.append(node("p",[x.class_name,x.spec,x.decision,x.note].filter(Boolean).join(" · ")||"No declaration"));
    else for(const p of x.answers)body.append(node("p",p.question+" — "+p.answer));}
   if(!v.rows.length)body.append(node("p",view==="roster"?"No current signups on this page.":"No private answers on this page."));more(v,view,page);return;
  }
  if(view==="rolls"||view==="results"){
   const rev=current?.revision;if(!rev){body.append(button("Open current raid",()=>load("signup")));return;}
   if(view==="results"){for(const r of v.rows)body.append(node("p",r.label+" · "+r.result+" · "+r.receipt));
    if(!v.rows.length)body.append(node("p","No rolls recorded for this round."));more(v,view,page,round);return;}
   body.append(node("p",v.opened?"Round "+v.opened+(v.opened===v.closed?" is closed.":" is open."):"No roll round has opened."));
   if(v.own)body.append(node("p","Your roll: "+v.own.result+" · "+v.own.receipt));
   const act=(action,round)=>write({action,round,revision:rev},"rolls");
   if(v.live&&v.manager&&v.opened===v.closed&&v.opened<20)body.append(button("Open next round",()=>act("openRoll",v.opened+1)));
   if(v.live&&v.manager&&v.opened>v.closed)body.append(button("Close round",()=>act("closeRoll",v.opened)));
   if(v.live&&v.seated&&v.opened>v.closed&&!v.own)body.append(button("Roll d100",()=>act("draw",v.opened)));
   if(v.manager&&v.opened){const picker=select("Round",Array.from({length:v.opened},(_,i)=>[String(i+1),"Round "+(i+1)]),String(v.opened));
    form(body,"See private results",[picker],()=>load("results",1,Number(picker.c.value)));}return;
  }
  if(view==="wallet"||view==="ledger"){
   if(view==="wallet")heading(body,v.balance+" virtual raid points");
   for(const t of v.rows){const row=node("div",undefined,"stack");row.append(node("p",[t.name,new Date(t.at*1000).toLocaleDateString(),t.kind,t.amount+" points",t.lot?"lot "+t.lot:"",t.receipt].filter(Boolean).join(" · ")));
    if(t.canReverse)row.append(button("Review reversal",()=>{reviewChange("Reverse this entry?",t.name+" · "+t.kind+" · "+Math.abs(t.amount)+" points · "+t.receipt,
     "Confirm reversal",()=>write({action:"reverse",revision:current.revision,receipt:t.receipt},"ledger"));}));body.append(row);}
   if(!v.rows.length)body.append(node("p","There are no ledger entries on this page."));more(v,view,page);return;
  }
  if(view==="recipients"){
   if(v.rows.length){const target=select("Accepted attendee",v.rows.map(x=>[x.ref,x.name])),amount=field("Points to award",1,"number");
    form(body,"Review attendance award",[target,amount],()=>{const data={action:"award",revision:current.revision,ref:target.c.value,page,amount:Number(amount.c.value)};
     reviewChange("Award attendance points?",data.amount+" virtual points for "+target.c.selectedOptions[0].textContent,"Confirm award",()=>write(data,"ledger"));});}
   else body.append(node("p","No accepted attendees with officer-recorded attendance on this page."));more(v,view,page);return;
  }
  if(view==="points"){
   if(!current){body.append(button("Open current raid",()=>load("signup")));return;}
   body.append(node("p",v.active?"Attendance awards have opened personal spending for this raid.":"No active attendance award for this raid."));
   if(v.active&&v.accepted){const amount=field("Virtual points",1,"number"),lot=field("Loot lot number",1,"number");
    form(body,"Review points spend",[amount,lot],()=>{const data={action:"spend",revision:current.revision,amount:Number(amount.c.value),lot:Number(lot.c.value)};
     reviewChange("Spend your points?",data.amount+" points on lot "+data.lot,"Confirm spend",()=>write(data,"wallet"));});}
   if(current.manager){body.append(button("Attendance awards",()=>load("recipients")),button("Organizer ledger",()=>load("ledger")));}return;
  }
 }
 function openCreate(){
  if(eventId||!live())return;
  focusCreate=true;details.open=true;
  const basic=body.querySelector("details[data-create-raid]");
  if(mode==="templates"&&basic){basic.open=true;basic.querySelector("input")?.focus();focusCreate=false;return;}
  if(started)load("templates");
 }
 if(!eventId&&onCreateReady){
  initialPresets=read("templates");
  initialPresets.then(v=>{if(live()){onCalendarMode?.(v.calendarMode);onCreateReady(v.organizer?openCreate:null);}},()=>{initialPresets=null;if(live())onCreateReady(null);});
 }
 details.addEventListener("toggle",()=>{
   if(transferViewer){
     if(!details.open){if(!busy)++seq;body.replaceChildren();}
     else if(!busy)load("signup");
     return;
   }
   if(details.open&&!started){started=true;load(mode);return;}
   const preview=body.querySelector('[data-handoff="preview"]');
   if(!details.open){++handoffRead;preview?.replaceChildren();}
   else if(preview){preview.remove();showHandoff391();}
   const transfer=body.querySelector('[data-handoff="transfer"]');
   if(transfer&&!details.open){transfer.textContent="";body.replaceChildren(transfer);}
   else if(transfer&&!busy)load("signup");
 });
 if(transferViewer&&original391(eventId))details.open=true;
 return details;
}
