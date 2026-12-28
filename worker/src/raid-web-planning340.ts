import {readApplication417} from './raid-application417';
import {confirmSeat374} from './raid-offers374';
import {manageAssistants373} from './raid-assistants373';
import {transitionMode356} from './raid-transition356';
import type {Env} from './env';
import type {CommunityContext} from './community-context';
import {browserEventId340,captureWebRaidPlanner340,webPlannerScope340} from './raid-web-authority340';
import {apiJson,PAGE_VERSION,readJson,sameOrigin} from './site-core';
import {type GuildActor219,guildActorBatch219,currentGuildActor219,guildStaffNow219} from './guild-command-authority219';
import {readCalendar219,type CalendarEvent219} from './guild-calendar219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {APPLICATION_SPECS_219} from './application-specs219';
import {change333,own333,saveTargets333,assignedClasses333,targets333,officer333} from './raid-signup-details333';
import {setGuildSignupDeadline332,setGuildSignupPause341} from './raid-event-edit330';
import {eventForm338,ownAnswers338,answersForForm338,organizerAnswers338,writeAnswers338} from './raid-signup-answers338';
import {configureSeries336,seriesView336} from './raid-series336';
import {eventRolls337,type RollAction337} from './raid-rolls337';
import {attendanceLabels339} from './raid-attendance-label-data339';
import {saveAttendanceLabels339} from './raid-attendance-labels339';
import {checkedSeatPolicy335} from './raid-seat-policy335';
import {changePreset340,websitePresets340,integer340,string340,PlannerInput340,type PlannerBody340} from './raid-web-presets340';
import {webEventPoints340,webWallet340,writeWebPoints340} from './raid-web-points340';
import {now} from './db';
import {forumOperation342,forumEnabled342,ForumInput342} from './raid-forum342';

import {hints403,equivalents403} from './raid-finder403';
import {localized403} from './raid-locale403';
import {effective348} from './raid-preferences348';
import {operations343,available356} from './raid-ops343';
import {OpsInput343} from './raid-ops-types343';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import {links389} from './raid-linked-config389';
import {handoffRaw391,paired391,pairedDate391} from './raid-handoff391';
import {weeklyAvailability394} from './raid-weekly394';
const conflict=()=>apiJson({error:'raid_changed',message:'Refresh these controls to check the current raid and your access before trying again.'},409);
const reads=['leadership421','templates','operation','signup','handoff','roster','responses','series','rolls','results','wallet','points','ledger','recipients'];
const edits=['confirmSeat374','assistants373','operation343','template','schedule','scheduleBasic','copySetup','class','note','answers','targets','deadline','closeSignup','reopenSignup','series','stopSeries','openRoll','closeRoll','draw','labels','award','spend','reverse','forumPreview','forumSchedule','forumCancel'];
async function eventRead(env:Env,a:GuildActor219,id:unknown){
 if(typeof id!=='string'||!/^[A-Za-z0-9_-]{22}$/.test(id))throw new PlannerInput340('Choose a current guild calendar event.');
 return (await readCalendar219(env,a,id))[0];
}
// The signup view only checks the local pairing. A slow or unavailable
// provider must never block ordinary signup controls or populate a cache.
async function activeHandoff391(env:Env,e:CalendarEvent219){
 const link=links389[e.id];
 if(!link?.signup||e.status!=='scheduled'||e.starts_at<=now()||
    link.starts!==e.starts_at||link.ends!==e.starts_at+60*e.duration_min)return null;
 const proof=await env.DB.prepare(`SELECT ${handoffRaw391} proof FROM community_events
   WHERE id=?1 AND revision=?2 AND status='scheduled' AND starts_at>unixepoch() AND retain_until>unixepoch()`)
   .bind(e.id,e.revision).first<string>('proof');
 if(!proof||!paired391(proof,link.signup,e.starts_at))return null;
 return {proof,original:'https://discord.com/channels/'+OLYMPUS_FOREVER_ID+'/'+link.signup+'/'+link.signup};
}
async function previewHandoff391(env:Env,a:GuildActor219,e:CalendarEvent219,page:number){
 const pair=await activeHandoff391(env,e);
 if(!pair||page>50||!await retainedRaidOrganizer331(env,a,e,6))return null;
 // No browser-supplied tool, operation, token or fields. Only a successful
 // private comparison produces the exact link. Never return write controls.
 const result=await operations343(env,a,e,'transfer',page===1?'view':'page:'+page,{});
 if(!result.links?.some(link=>link.url===pair.original)||
    (await activeHandoff391(env,e))?.proof!==pair.proof)return null;
 return {eventId:e.id,revision:e.revision,lines:result.lines,original:pair.original,page,
   next:result.actions?.some(x=>x.value==='page:'+(page+1))?page+1:null};
}
async function currentEvent340(env:Env,a:GuildActor219,e:CalendarEvent219,view:string,page:number,round:number){
 if(view==='leadership421'){
   const team=await manageAssistants373(env,a,e,{operation:'list'});
   return team?{...team,account:a.id,eventId:e.id,revision:e.revision}:null;
 }
 if(view==='signup'){
   const manager=await retainedRaidOrganizer331(env,a,e,6,true),staff=!!manager,form=eventForm338(e);
   const [mine,details,targets,assigned]=await Promise.all([ownAnswers338(env,a,e),own333(env,a,e),targets333(env,a,e),assignedClasses333(env,a,e)]);
   const copy=await guildStaffNow219(env,a)?{title:e.title,minutes:e.duration_min,capacity:e.capacity}:null;
   const {lang}=await effective348(env,a,e).catch(()=>({lang:'en'}));
   const tools=(await available356(env,a,staff,manager?.delegated?undefined:e)).map(({key,label})=>({
     key,label:localized403(key,lang,label),commands:hints403(key),primary:equivalents403[key]?.length??0
   }));
   const reviewHolds=staff&&!manager?.delegated;
   const handoff=(e.signup_cutoff>now()||reviewHolds)&&tools.some(t=>t.key==='transfer')&&
      (reviewHolds&&e.status==='scheduled'?await pairedDate391(env,e.id,e.starts_at,true).catch(()=>false):!!await activeHandoff391(env,e).catch(()=>null));
   return {eventId:e.id,revision:e.revision,copy,starts:e.starts_at,signupCutoff:e.signup_cutoff,closed:e.status!=='scheduled'||e.starts_at<=now(),
     signupPaused:e.signup_paused_at!=null,signupDeadline:e.signup_deadline,signupOpen:e.status==='scheduled'&&e.starts_at>now()&&e.signup_cutoff>now(),
     canChangeWindow:staff&&e.status==='scheduled'&&e.starts_at>now()&&(e.signup_deadline??0)>now()&&e.signup_paused_at!==0,
     canForum:staff&&e.own===1&&forumEnabled342(env),
     tools,handoff,handoffManager:handoff&&staff&&!manager?.delegated,
     manager:staff,classes:APPLICATION_SPECS_219,targets,assigned,policy:e.seat_policy?checkedSeatPolicy335(JSON.parse(e.seat_policy)):null,
     questions:form?.questions??[],own:mine&&details?{status:details.status,signupRevision:mine.signup_revision,detailRevision:details.details_revision,answerRevision:mine.answer_revision,
       cls:details.class_name??'',spec:details.spec??'',note:details.note??'',answers:form?answersForForm338(form,mine.answers_json):[]}:null,
     labels:staff&&e.attendance_editable?attendanceLabels339(e.attendance_labels):null};
 }
 if(view==='roster'||view==='responses'){
    if(view==='roster'){const rows=await officer333(env,a,e,a.deadline,page);return rows?{rows:rows.slice(0,5),next:rows.length>5?page+1:null}:null;}
    const rows=await organizerAnswers338(env,a,e,a.deadline,page),form=eventForm338(e);
    return rows?{rows:rows.slice(0,3).map(r=>({name:r.name,answers:form?answersForForm338(form,r.answers_json):[]})),next:rows.length>3?page+1:null}:null;
 }
 if(view==='series'){
   const {s}=await seriesView336(env,a,e.id);
   return {revision:e.revision,series:s?{revision:s.revision,zone:s.zone,wall:s.wall,weeks:s.weeks,status:s.status}:null};
 }
 if(view==='rolls'||view==='results'){
   const v=await eventRolls337(env,a,e.id,e.revision,a.deadline,round,view==='results'?'results':'view',page);
   return {opened:v.opened,closed:v.closed,live:v.live,seated:v.seated,manager:v.organizer,
     own:v.own?{round:v.own.round,result:v.own.result,receipt:v.own.receipt}:null,rows:v.results.slice(0,10).map(({label,result,receipt})=>({label,result,receipt})),next:v.results.length>10?page+1:null};
 }
 return webEventPoints340(env,a,e,view,page);
}
async function writeEvent340(env:Env,a:GuildActor219,e:CalendarEvent219,b:PlannerBody340){
 if(e.revision!==integer340(b.revision,1))return null;
 const revision=()=>integer340(b.signupRevision,1),detail=()=>integer340(b.detailRevision,0);
 switch(b.action){
  case 'confirmSeat374':{
   const filling=['character','signupRevision','signupClass','signupSpec','signupAnswers','signupPreference','raidRole'].some(k=>k in b);
   const app=filling?readApplication417(b,e.signup_form):null;
   if(filling&&!app)throw new PlannerInput340('Complete your character, role, class, specialization and each raid question before confirming.');
   return await confirmSeat374(env,a,e,integer340(b.offerRevision,1),a.deadline,app??undefined)?{confirmed:true}:null;
  }
  case 'assistants373':{
    // .421: the common handler verifies creator or current leader even on reads.
    const team=await manageAssistants373(env,a,e,b);
    return team?{...team,account:a.id,eventId:e.id,revision:e.revision,viewer:b.viewer}:null;
  }
  case 'operation343':return operations343(env,a,e,b.tool,b.value,b.fields);
  case 'forumPreview':case 'forumSchedule':case 'forumCancel':
    return forumOperation342(env,a,e.id,e.revision,{action:b.action,
      ...(b.due!==undefined?{due:integer340(b.due,1)}:{}),...(b.token!==undefined?{token:string340(b.token,60)}:{})});
  case 'targets': return await saveTargets333(env,a,e,a.deadline,string340(b.targets,600))?{saved:true}:null;
  case 'deadline': return await setGuildSignupDeadline332(env,a,e,a.deadline,String(integer340(b.minutes,0,43200)))?{saved:true}:null;
  case 'closeSignup':case 'reopenSignup':
    return await setGuildSignupPause341(env,a,e,a.deadline,b.action==='closeSignup')?{saved:true}:null;
  case 'class':return await change333(env,a,e,a.deadline,revision(),detail(),{cls:string340(b.cls,25),spec:string340(b.spec,32)})?{saved:true}:null;
  case 'note':return await change333(env,a,e,a.deadline,revision(),detail(),{note:string340(b.note,180)})?{saved:true}:null;
  case 'answers':{
   const form=eventForm338(e);
   if(!form||!Array.isArray(b.answers)||b.answers.length!==form.questions.length)return null;
   const answers=form.questions.flatMap((question,index)=>{const value=string340((b.answers as unknown[])[index],160).trim();return value?[{question,answer:value}]:[];});
   return await writeAnswers338(env,a,e,a.deadline,revision(),integer340(b.answerRevision,0),answers)?{saved:true}:null;
  }
  case 'series':case 'stopSeries':{
   const rule=b.action==='series'?{zone:string340(b.zone,80),wall:string340(b.wall,24),weeks:b.days===undefined?integer340(b.weeks,1,3):integer340(b.days,1,24)/7}:null;
   await configureSeries336(env,a,e.id,e.revision,integer340(b.seriesRevision,0),rule);return {saved:true};
  }
  case 'openRoll':case 'closeRoll':case 'draw':{
   const act:RollAction337=b.action==='draw'?'draw':b.action==='openRoll'?'open':'close',round=integer340(b.round,1,20);
   const r=await eventRolls337(env,a,e.id,e.revision,a.deadline,round,act,1);
   if(act==='open'&&r.opened!==round||act==='close'&&r.closed!==round)return null;
   return {saved:true,round,result:act==='draw'?r.own?.result:undefined,receipt:act==='draw'?r.own?.receipt:undefined};
  }
  case 'labels':{
    if(!await retainedRaidOrganizer331(env,a,e,6,true))return null;
    return await saveAttendanceLabels339(env,a,e,a.deadline,string340(b.labels,250))?{saved:true}:null;
  }
  case 'award':case 'reverse':case 'spend':return writeWebPoints340(env,a,e,b);
  default:throw new PlannerInput340('Choose a current raid action.');
 }
}
export async function handleGuildPlanning340(request:Request,env:Env,ctx:CommunityContext):Promise<Response>{
 if(!ctx.features.has('events'))return apiJson({error:'feature_off'},404);
 const write=request.method==='POST';
 if(!write&&request.method!=='GET')return apiJson({error:'method_not_allowed'},405,{Allow:'GET, POST'});
 if(write&&!sameOrigin(request))return apiJson({error:'invalid_origin'},403);
 if(write&&request.headers.get('X-Olympus')!==PAGE_VERSION)return apiJson({error:'reload',message:'Refresh this page to load the current raid planner. Your request was not applied.'},409);
 const body=write?await readJson(request):null;
 // The weekly poll admits website members. All event and template operations
 // retain their original verified character and Forever participant checks.
 if(body?.action==='weekly394'||body?.action==='titan400'||body?.action==='titan404')return weeklyAvailability394(request,env,ctx,body);
 if(!ctx.subject||!ctx.capabilities.confirmedGuildData)return apiJson({error:'raid_member_required'},403);
 let actor:GuildActor219;
 try{actor=await captureWebRaidPlanner340(env,ctx);}catch{return apiJson({error:'raid_access_unavailable',message:'Confirm that you belong to Olympus Forever and have a verified guild character, then try again.'},403);}
 try{
   const u=new URL(request.url);let data:unknown;
   if(write&&!u.search&&body?.action==='titan414')return await (await import('./raid-titan-invite414')).publish414(env,actor,body);
   if(write&&!u.search&&body?.action==='invite395')return await (await import('./raid-invites395')).webInvites395(env,actor,body);
   if(write&&!u.search&&body?.action==='division394')return await (await import('./raid-division394')).division394(env,actor,body);
   if(write){
    const b=body;
    if(u.search||!b||typeof b.action!=='string'||!edits.includes(b.action))throw new PlannerInput340('Choose an action from this planner.');
    if(b.viewer!==await webPlannerScope340(env,actor))return apiJson({error:'raid_account_changed',message:'Your signed-in account changed. Reopen the raid planner.'},403);
    if(b.action==='template'||b.action==='schedule'||b.action==='scheduleBasic'||b.action==='copySetup')data=await changePreset340(env,actor,b);
    else{const e=await eventRead(env,actor,b.event);if(!e)return conflict();data=await writeEvent340(env,actor,e,b);}
   }else{
    const view=u.searchParams.get('view')??'templates',p=u.searchParams.get('page')??'1',r=u.searchParams.get('round')??'0';
    if(!reads.includes(view)||!/^\d{1,12}$/.test(p)||!/^\d{1,2}$/.test(r))throw new PlannerInput340('Choose a valid raid view.');
    const page=integer340(Number(p),1,['wallet','ledger'].includes(view)?Number.MAX_SAFE_INTEGER:100);
    if(view==='operation'){
      const id=await browserEventId340(env,actor,string340(u.searchParams.get('operation'),36));
      const [result]=await guildActorBatch219(env,actor,[env.DB.prepare("SELECT id,title,revision FROM community_events WHERE id=?1 AND op_id=?1 AND created_by=?2 AND retain_until>unixepoch()").bind(id,actor.id)]);
      data={event:result?.results[0]??null};
    }else if(view==='templates')data={...await websitePresets340(env,actor),calendarMode:await transitionMode356(env).catch(()=>'local')};
    else if(view==='wallet')data=await webWallet340(env,actor,page);
    else {const e=await eventRead(env,actor,u.searchParams.get('event'));if(!e)return apiJson({error:'raid_unavailable'},404);
     if(view==='handoff')data=u.searchParams.get('revision')===String(e.revision)
       ?await previewHandoff391(env,actor,e,page).catch(()=>null):null;
     else data=await currentEvent340(env,actor,e,view,page,integer340(Number(r),0,20));}
   }
   if(!data||!await currentGuildActor219(env,actor))return conflict();
   return apiJson(write?data:{...data as Record<string,unknown>,viewer:await webPlannerScope340(env,actor)});
 }catch(e){
   if(e instanceof OpsInput343||e instanceof PlannerInput340||e instanceof ForumInput342)return apiJson({error:'invalid_planner_request',message:e.message},400);
   return conflict();
 }
}
