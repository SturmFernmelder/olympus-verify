// .421. No draft action or recipient list survives a route/account change.
// Each write uses the exact event and account read into its preview.
const path="/api/community/raid-planning";
const present=s=>typeof s==="string"&&s.trim().length>0;
const person=p=>typeof p?.id==="string"&&/^[1-9]\d{16,19}$/.test(p.id)&&present(p.name);
const people=ps=>Array.isArray(ps)&&ps.every(person)&&new Set(ps.map(p=>p.id)).size===ps.length;
const label=p=>p.name===p.id?"Discord member "+p.id:p.name;
const labelCount=(n,word)=>n+" "+word+(n===1?"":"s");
const item=(h,name)=>h("img",{src:"/static/wow/pos-"+name+".png",alt:"",width:32,height:32});
export function mountCrew421(root,{event,account,api,h,live,now,format,server,onLeadChanged}) {
 if(!live()||!event.isRaid||!event.canManage||event.status!=="scheduled"||Date.parse(event.startsAt)<=now()*1000)return;
 let busy=false,viewer="",selected=null;
 const leadership=event.canDelegate===true;
 const invites=event.signupPaused!==true&&!event.title.startsWith("TEST ONLY ")&&
   (!event.signupClosesAt||Date.parse(event.signupClosesAt)>now()*1000);
 if(!leadership&&!invites)return;
 const status=h("p",{role:"status",class:"crew421-status"}),body=h("div",{class:"crew421-body"});
 const tool=h("section",{hidden:true,class:"crew421-tool",id:"crew421-controls"});
 function button(text,action,secondary=false,attrs={}) {
   return h("button",{type:"button",class:secondary?"btn small":"btn",text,...attrs,onclick:ev=>{
     if(!busy&&live()&&ev.currentTarget.isConnected&&!ev.currentTarget.disabled)action();
   }});
 }
 const row=(...els)=>h("div",{class:"btn-row"},...els);
 const hint=text=>h("p",{class:"muted small",text});
 const title=text=>h("h3",{text});
 const close=()=>{if(busy)return;tool.hidden=true;body.replaceChildren();status.textContent="";
   selected?.setAttribute("aria-expanded","false");selected?.focus();selected=null;viewer="";};
 const heading=h("div",{class:"crew421-heading"});
 tool.append(h("div",{class:"crew421-head"},heading,button("Close",close,true)),status,body);
 const makeTab=(name,icon,open)=>{
   const b=button(name,()=>{
     if(selected===b){close();return;}
     selected?.setAttribute("aria-expanded","false");
     selected=b;selected.setAttribute("aria-expanded","true");tool.hidden=false;
     heading.replaceChildren(title(name));viewer="";open();
   },true,{"aria-expanded":"false","aria-controls":tool.id});
   b.prepend(item(h,icon));return b;
 };
 const lead=leadership?makeTab("Leader & assistants","raid_leader",()=>team()):null;
 const past=invites?makeTab("Invite past raiders","recruitment",()=>sources()):null;
 root.replaceChildren(row(lead,past),tool);
 root.className="crew421";
 function errorText(e,fallback) {
   return ["past_invite_changed","past_invite_unavailable","invite_changed","invite_leader","invalid_planner_request","reload"].includes(e?.data?.error)&&present(e.data.message)
     ?e.data.message:fallback;
 }
 async function perform(message,fn,effect=""){
   if(busy||!live())return;
   busy=true;tool.setAttribute("aria-busy","true");body.replaceChildren();status.textContent=message;
   const locked=Array.from(root.querySelectorAll("button:not(:disabled)"));
   for(const control of locked)control.disabled=true;
   try{
     if(Date.parse(event.startsAt)<=now()*1000)throw Error();
     await fn();
   }catch(err){
     if(!live())return;
     const unknown=effect&&(!err?.status||err.status>=500);
     status.textContent=unknown?(effect==="send"?
       "Delivery is uncertain. Don’t resend. Check pending invitations and #raid-announcements first.":
       "We couldn’t confirm the change. Check current access before making another change."):
       errorText(err,"The raid, membership or your access may have changed. Check the current list before continuing.");
     body.replaceChildren(button(selected===lead?"Check current leadership":"Check current list",()=>selected===lead?team():sources(),true));
   }finally{
     busy=false;tool.removeAttribute("aria-busy");
     for(const control of locked)control.disabled=false;
   }
 }
 const request=async(data,read=false)=>{
   const result=read?await api("GET",path+"?view=leadership421&event="+encodeURIComponent(event.id),undefined,{live}):
    await api("POST",path,{...data,event:event.id,revision:event.revision,...(viewer?{viewer}:{})},{live});
   if(!live()||result?.account!==account||!present(result.viewer)||viewer&&result.viewer!==viewer||
      result.revision!==event.revision||(read||data.action==="assistants373"?result.eventId!==event.id:result.ok!==true))throw Error();
   viewer=result.viewer;return result;
 };
 function team(operation="list",target,version) {
   const review=operation==="review"||operation==="reviewLeader";
   const change=["grant","grantDate","setLeader","revoke"].includes(operation);
   return perform(change?"Updating raid access…":"Checking raid access…",async()=>{
     const v=await request({action:"assistants373",operation,target,version},operation==="list");
     if(!validTeam(v)||review&&(version!==v.version||!person(v.candidate)||v.candidate.id!==(target||v.creator.id))||
       (operation==="grant"||operation==="grantDate")&&!v.assistants.some(p=>p.id===target&&p.dateOnly===(operation==="grantDate"))||
       operation==="revoke"&&v.assistants.some(p=>p.id===target)||
       operation==="setLeader"&&(v.leader?.id||"")!==target)throw Error();
     status.textContent=change?({grant:v.anchor===event.id?"Assistant added to this raid and future repeats.":"Assistant added to this date. Check the newest repeat for future access.",grantDate:"Assistant added for this date.",setLeader:"Raid leader updated.",revoke:"Assistant removed."})[operation]:"";
     if(review)return reviewTeam(v,v.candidate,operation==="review"?"grantDate":"setLeader",target);
     drawTeam(v);
     if(operation==="setLeader")onLeadChanged?.(v.leader||v.creator);
   },change?"team":"");
 }
 function validTeam(v){
   return Number.isSafeInteger(v.version)&&v.version>=0&&(person(v.creator)||
     (!v.canSetLeader&&v.creator?.id===""&&v.creator.name==="Organizer"))&&(v.leader===null||person(v.leader))&&
     typeof v.canSetLeader==="boolean"&&people(v.assistants)&&v.assistants.length<=8;
 }
 const nameTag=p=>h("span",{class:"crew421-name"},h("strong",{text:label(p)}),
   p.id&&p.name!==p.id&&h("small",{class:"muted",text:"Discord ID "+p.id}));
 const scope=v=>v.anchor===event.id?
   "New appointments default to this raid only. Assistants marked ‘repeats’ also carry over when Olympus creates the next date. Existing dates keep their own teams.":
   "This change applies to this raid. Other scheduled dates stay unchanged.";
 function drawTeam(v){
   const limit=v.maxAssistants??(v.leader?7:8);
   const line=(role,p,icon,actions)=>h("div",{class:"crew421-person"},item(h,icon),
      h("div",null,h("small",{class:"crew421-role",text:role}),nameTag(p)),actions);
   const rows=[line(v.leader?"Organizer":"Organizer & raid leader",v.creator,"raid_leader",
     v.canSetLeader&&button(v.leader?"Change leader":"Choose leader",()=>findMember(v,true),true))];
   if(v.leader)rows.push(line("Raid leader",v.leader,"raid_leader",v.canSetLeader&&
      button("Lead it myself",()=>team("reviewLeader","",v.version),true)));
   body.replaceChildren(...rows,h("div",{class:"crew421-head"},title("Assistants · "+v.assistants.length+" / "+limit),
     v.assistants.length<limit?button("Add assistant",()=>findMember(v,false),true):null),
     ...v.assistants.map(p=>line(p.dateOnly===false&&v.anchor===event.id?"Raid assistant · repeats":"Raid assistant",p,"raid_assist",
        button("Remove",()=>reviewTeam(v,p,"revoke",p.id),true,{"aria-label":"Remove "+label(p)}))),
     hint("The organizer, leader and assistants can edit this raid. Only the organizer can change the leader. The organizer and leader can manage assistants."),
     hint(scope(v)));
 }
 function findMember(v,leader){
   const input=h("input",{type:"search",placeholder:"Discord name, character or ID",minlength:2,maxlength:80,autocomplete:"off",required:true});
   const results=h("div",{class:"crew421-list"});
   const submit=h("button",{class:"btn small",type:"submit",text:"Search"});
   const search=h("form",{class:"crew421-search",onsubmit:ev=>{
     ev.preventDefault();
     if(!live()||busy||!search.isConnected||!input.value.trim())return;
     perform("Checking current Forever members…",async()=>{
       const found=await request({action:"assistants373",operation:"search",version:v.version,query:input.value.trim(),leader});
       if(found.version!==v.version||!people(found.matches))throw Error();
       results.replaceChildren(...found.matches.map(p=>h("div",{class:"crew421-person"},item(h,leader?"raid_leader":"raid_assist"),
          nameTag(p),button("Review",()=>team(leader?"reviewLeader":"review",p.id,v.version),true,{"aria-label":"Review "+label(p)}))));
       status.textContent=found.matches.length?"":"No eligible matches. Try another name or Discord ID.";
       body.replaceChildren(search,results);
       input.focus();
     });
   }},h("label",null,leader?"Find a raid leader":"Find an assistant",input),submit,button("Back",()=>{status.textContent="";drawTeam(v);},true));
   input.addEventListener("input",()=>{results.replaceChildren();status.textContent="";});
   status.textContent="";body.replaceChildren(search,results);input.focus();
 }
 function reviewTeam(v,p,op,target){
   const set=op==="setLeader",remove=op==="revoke";
   const action=set?"Confirm leader":remove?"Remove assistant":"Grant access";
   const message=set?"The organizer keeps editing access. The selected leader can edit this raid and manage assistants.":
     remove?"This removes their assistant access. Any separate staff permissions remain in effect.":
     "This player can edit or cancel this raid, read private answers, manage signups, post announcements and record attendance. They cannot appoint other assistants.";
   const repeat=op==="grantDate"&&v.canSetLeader&&v.anchor===event.id?h("input",{type:"checkbox"}):null;
   const endsSeries=v.anchor===event.id&&v.assistants.some(x=>x.id===target&&x.dateOnly===false);
   body.replaceChildren(title(set?"Change raid leader?":remove?"Remove assistant?":"Add raid assistant?"),nameTag(p),
     h("p",{text:message}),hint(set?"This changes leadership for this date only. The former leader loses their assigned access. Independent staff permissions stay the same.":scope(v)),
     ...(repeat?[h("label",{class:"crew421-toggle"},repeat," Also grant access to future repeats as they are created")]:[]),
     ...(endsSeries?[hint("This will also stop their assistant access from carrying into future repeats.")]:[]),
     row(button("Cancel",()=>team(),true),button(action,()=>team(repeat?.checked?"grant":op,target,v.version))));
 }

 // .421. Choose the source raids first. No one is preselected, and changing
 // the source or signup option discards the old selection and preview.
 const attendee=p=>typeof p?.id==="string"&&/^[A-Za-z0-9_-]{22}$/.test(p.id)&&present(p.name)&&typeof p.attended==="boolean";
 const audience=ps=>Array.isArray(ps)&&ps.every(attendee)&&new Set(ps.map(p=>p.id)).size===ps.length;
 const invite=(op,fields={})=>request({action:"invite395",op,...fields});
 const clock=iso=>h("time",{datetime:iso,text:format(iso)+" · "+server(iso)});
 function sources(){
   return perform("Checking previous raids…",async()=>{
     const list=await invite("list");
     if(list.canInvitePast!==true||list.selfTestOnly){
       body.replaceChildren();status.textContent="Group invitations aren’t available for this raid.";return;
     }
     const v=await invite("past421");
     if(!Array.isArray(v.raids)||!v.raids.every(r=>/^[\w-]{22}$/.test(r.id)&&present(r.title)&&Number.isFinite(Date.parse(r.startsAt))&&
       Number.isSafeInteger(r.attendees)&&r.attendees>=0&&Number.isSafeInteger(r.signups)&&r.signups>=0))throw Error();
     if(!v.raids.length){status.textContent="No previous raids with eligible players were found.";return;}
     drawSources(v.raids,new Set(),false);
   });
 }
 function drawSources(raids,ids,include){
   status.textContent="";
   const list=h("div",{class:"crew421-list"});
   const toggle=h("input",{type:"checkbox",checked:include});
   const info=hint("Select up to 12 previous raids. Players with a reply or invitation for this date are skipped.");
   const next=button("Choose players",()=>{
     const fields={sources:[...ids],includeSignups:toggle.checked};
     perform("Checking previous rosters…",async()=>{
       const v=await invite("people421",fields);
       if(!audience(v.people)||!Number.isSafeInteger(v.limit)||v.limit<1||v.limit>40)throw Error();
       drawPeople(fields,v.people,v.limit,new Set(),()=>drawSources(raids,ids,fields.includeSignups));
     });
   });
   const heading=title("Previous raids");
   const update=()=>{
     const rows=[];
     for(const r of raids){
       const n=r.attendees+(toggle.checked?r.signups:0);
       if(!n)ids.delete(r.id);
       const input=h("input",{type:"checkbox",checked:ids.has(r.id),disabled:n===0||ids.size>=12&&!ids.has(r.id),
         "aria-label":r.title+" · "+format(r.startsAt)+" · "+r.id.slice(-5)});
       input.onchange=()=>{
         if(input.checked)ids.add(r.id);else ids.delete(r.id);
         update();list.querySelectorAll("input")[rows.indexOf(line)]?.focus({preventScroll:true});
       };
       const line=h("label",{class:"crew421-choice"},input,
         h("span",null,h("strong",{text:r.title}),clock(r.startsAt),h("small",{class:"muted",text:"Raid "+r.id.slice(-5)})),
         h("span",{class:"crew421-count",text:labelCount(r.attendees,"attendee")+(toggle.checked?" · "+r.signups+" extra":"")}));
       rows.push(line);
     }
     list.replaceChildren(...rows);
     heading.textContent="Previous raids · "+ids.size+" selected";
     next.disabled=ids.size===0;
   };
   toggle.onchange=update; update();
   body.replaceChildren(heading,info,
     h("label",{class:"crew421-toggle"},toggle," Include previous Yes and Tentative signups, including standby"),
     list,row(next));
 }
 function drawPeople(fields,players,limit,selected,back,filter=""){
   status.textContent="";
   const heading=title("Choose players");
   if(!players.length){body.replaceChildren(heading,hint("No eligible players remain for those dates."),button("Change raids",back,true));return;}
   const list=h("div",{class:"crew421-list"}),count=h("strong",{"aria-live":"polite"});
   const query=h("input",{type:"search",placeholder:"Find a player",value:filter,"aria-label":"Find a player"});
   const select=button("Select shown",()=>{for(const p of matches())if(selected.size<limit)selected.add(p.id);update();},true);
   const clear=button("Clear all",()=>{selected.clear();update();},true);
   const next=button("Preview invitations",()=>{
     const choice={...fields,users:[...selected]};
     perform("Checking selected players…",async()=>{
       const review=await invite("preview421",choice);
       if(!audience(review.people)||review.people.length!==selected.size||!review.people.every(p=>selected.has(p.id))||
          !present(review.token)||review.channel!=="#raid-announcements"||event.title!==review.title||
          Date.parse(review.startsAt)!==Date.parse(event.startsAt))throw Error();
       drawReview(review,choice,()=>drawPeople(fields,players,limit,selected,back,query.value));
     });
   });
   const matches=()=>players.filter(p=>p.name.toLowerCase().includes(query.value.trim().toLowerCase()));
   function update(){
     const shown=matches();
     const choices=shown.map(p=>{
       const cb=h("input",{type:"checkbox",checked:selected.has(p.id),"aria-label":label(p)});
       const line=h("label",{class:"crew421-choice"},cb,
          h("span",null,h("strong",{text:label(p)}),h("small",{text:"Ref "+p.id.slice(-5)})),
          h("span",{class:"crew421-count",text:p.attended?"Attended":"Signed up"}));
       cb.onchange=()=>{
         if(cb.checked)selected.add(p.id);else selected.delete(p.id);
         refresh();
       };
       return line;
     });
     function refresh(){
       const needed=shown.filter(p=>!selected.has(p.id)).length;
       for(const line of choices){const cb=line.querySelector("input");cb.disabled=selected.size>=limit&&!cb.checked;}
       next.disabled=clear.disabled=selected.size===0;
       select.disabled=!needed||selected.size>=limit;
       select.textContent=!select.disabled&&needed+selected.size>limit?"Select next "+(limit-selected.size):"Select shown";
       count.textContent=selected.size+" / "+limit+" selected · "+shown.length+" shown";
     }
     list.replaceChildren(...(shown.length?choices:[hint("No matching players.")]));
     refresh();
   }
   query.oninput=update;update();
   body.replaceChildren(heading,hint("Each person appears once, even if they joined multiple raids. Choose up to "+limit+
     " per batch. Filter the list to select a smaller group."),h("div",{class:"crew421-search"},query,select,clear),
     count,list,row(button("Change raids",back,true),next));
 }
 function drawReview(review,fields,back){
   const n=review.people.length;
   const confirm=button("Send "+labelCount(n,"invitation"),()=>perform("Sending invitations…",async()=>{
     const r=await invite("send421",{...fields,token:review.token});
     if(![r.sent,r.held,r.skipped].every(x=>Number.isSafeInteger(x)&&x>=0)||r.sent+r.held+r.skipped!==n)throw Error();
     status.textContent=r.sent+" sent · "+r.held+" unconfirmed · "+r.skipped+" skipped";
     body.replaceChildren(title("Invitation results"),
       hint(r.held?"Don’t resend unconfirmed mentions. Check Discord and pending invitations first.":
         "Players can reply on Olympus. No seats were assigned."),
       ...(r.skipped>0?[hint("Some players were no longer eligible when the invitations were sent.")]:[]),
       button("Check current list",()=>sources(),true));
   },"send"));
   status.textContent="";
   body.replaceChildren(title("Review "+labelCount(n,"invitation")),h("strong",{text:review.title}),clock(review.startsAt),
     h("p",{text:"Olympus will mention only the players below in one public post in "+review.channel+
       " and add an invitation to each player’s home page. Each person decides whether to apply. No seats will be assigned."}),
     h("ul",{class:"crew421-list crew421-recipients"},review.people.map(p=>h("li",null,h("strong",{text:label(p)}),
        h("small",{text:" · "+(p.attended?"Attended":"Signed up")+" · "+p.id.slice(-5)})))),
     row(button("Back to players",back,true),confirm));
 }
}
