import {discordDate397} from './raid-server-time394';
/** Private calendar controls. Every click recaptures the account and current
 * guild eligibility; mutations still use the original guarded calendar APIs.
 * No hub state, interaction token or attendance preference is persisted here. */
import type { Env } from './env';
import type { Interaction } from './discord';
import { focusedOption, option, subcommand } from './discord';
import { findGuildRaids357 } from './raid-search357';
import { now } from './db';
import { OLYMPUS_FOREVER_ID,foreverRaidForumLink332 } from './forever-discord';
import { guildRaidNotice330 } from './raid-notice330';
import { forumUi342 } from './raid-forum-ui342';
import { forumEnabled342 } from './raid-forum342';
import { recordedForumButton342 } from './community-event-buttons';
import { raidDetail381,raidRoster381 } from './raid-cards381';
import { ownSignup330, changeOwnSignup330, personalRaidStats330, raidDetails330 } from './raid-event-tools330';
import { destination } from './community-event-delivery';
import { approvedPosting381, STAFF_PREVIEW381 } from './raid-meta381';
import { runEventReminders } from './community-event-reminders';
import { currentGuildActor219, guildCalendarRolesNow219, type GuildActor219 } from './guild-command-authority219';
import { capturePrivateComponent280 } from './private-component280';
import { practiceSignup400 } from './raid-attendance399';
import { communityFeatures } from './community-context';
import { readCalendar219, createCalendar219, calendarRoster219, attendanceCalendar219, rsvpCalendar219, eventId219, type CalendarEvent219 } from './guild-calendar219';
import { consentCalendarReminder219 } from './guild-reminder219';
import { guideLookup219, safeDiscordText219, plainDiscordLabel280, type GuildEmbed219 } from './guild-utilities219';
import { teamHubButton, isTeamControl, raidTeamAttendanceModal339, raidTeamModal330, raidTeamHub330 } from './raid-team-discord330';
import { copyRaidButton341,extraRaidButton330,isExtraRaid330,extraRaidModal330,extraRaidHub330 } from './raid-extra330';
import {calendarEmbed357,eventEmbed357,pickLabel357} from './raid-display357';
import {palette357,raidIcon357,raidTheme357,roleOption357} from './raid-theme357';
import { availabilityButton331,isAvailability331,availabilityModal331,availability331 } from './raid-availability331';
import { raidExportButton331,isRaidExport331,raidExport331 } from './raid-exports331';
import {signupButton333,isSignupDetail333,signupModal333,signupUi333} from './raid-signup-ui333';
import {seriesButton336,seriesIndex336,isSeries336,seriesModal336,seriesHub336} from './raid-series-ui336';
import {isPoint339,pointButton339,walletButton339,pointsModal339,pointsHub339} from './raid-points-ui339';
import {isRaidUtility337,utilityModal337,utility337,preparationItemButton337,roundButton337,raidTimeTools341} from './raid-utilities337';
import { editGuildRaid330,setGuildSignupDeadline332,setGuildSignupPause341 } from './raid-event-edit330';
import { siteMemberLink } from './site-return';
import { decideRaidSignup307, raidOrganizerFence307, raidAssignmentChoices307, retainedRaidOrganizer331 } from './guild-roster-decisions307';
import { creatorKind394 } from './creator-edit394';
import {isGroupMenu423,groupMenu423,groupButton423} from './raid-group-menu423';
import {isCrew421,crew421,crewButtons421} from './raid-crew421';
import { assistant373 } from './raid-assistants373';

import {isQuestion338,questionButton338,questionHub338} from './raid-signup-questions338';
import {attendanceLabel339,attendanceLabels339,outcomes339} from './raid-attendance-label-data339';
import {saveAttendanceLabels339} from './raid-attendance-labels339';
import {currentEmoji338,readForm338} from './raid-signup-form-data338';

import {raidWords355} from './raid-language355';
import {effective348,signupLabels348} from './raid-preferences348';
import {roomPriority356} from './raid-desks356';
import {localized403} from './raid-locale403';
import {operations343,tools343,available356} from './raid-ops343';
import {pairedDate391} from './raid-handoff391';
import {privateReminders392} from './raid-legacy-view392';
import {foreverNicknameButton392} from './forever-nickname392';
import {OpsInput343} from './raid-ops-types343';
import {isApplication417,startApplication417,applicationHub417} from './raid-application-ui417';
import {confirmSeat374,pendingSeats374,myOffer374} from './raid-offers374';
import {isConfirm374,offerControl374,parseConfirmation374} from './raid-confirmation374';
import {visibility382,visibilityState382} from './raid-visibility382';
import {beginRaid380,continueRaid380,isSchedule380,previewRaid380} from './raid-schedule380';
type Button222={type:2;style:number;label:string;custom_id?:string;url?:string};
type Select222={type:3|5;custom_id:string;placeholder:string;min_values:1;max_values:number;disabled?:boolean;options?:{label:string;value:string;description?:string;emoji?:{name:string;id?:string;animated?:boolean}}[]};
export type HubRow222={type:1;components:(Button222|Select222)[]};
export interface HubAnswer222 {content?:string;embeds?:GuildEmbed219[];components?:HubRow222[]}
const CID=/^r222:([0-9]{17,20}):([0-9]{10}):([a-z]{2,10}):(-|[A-Za-z0-9_-]{22}):([0-9]{1,9}):([0-9]{1,3})(?::([0-9]{17,20}))?$/;
const choices=['tank','healer','melee','ranged','tentative','bench','absent'];
export function isRaidHub222(i:Interaction):boolean {
 if((i.type===2||i.type===4)&&i.data?.name==='raid'){
  const sub=subcommand(i);
  // Discord can still send the old bare command and top-level find during registration.
  return sub===undefined||sub==='hub';
 }
 return (i.type===3||i.type===5)&&(i.data?.custom_id??'').startsWith('r222:');
}
function parsed(i:Interaction,a:GuildActor219){
 const id=i.data?.custom_id??'';
 const m=CID.exec(id)??/^r222:([0-9]{17,20}):([0-9]{10}):(cardshow):([\w-]{22}):([1-9]\d{0,8}):([1-9]):([\w-]{16})$/.exec(id)??/^r222:([0-9]{17,20}):([0-9]{10}):(ry|rn):([A-Za-z0-9_-]{22}):([0-9]{1,9}):([0-9]{1,3}):([A-Za-z0-9_-]{22})$/.exec(id);if(!m||m[1]!==a.id||Number(m[2])<=now()||Number(m[2])>a.deadline||Number(m[6])>100)throw Error('This private control has expired. Open the raid hub again.');
 return {action:m[3]!,id:m[4]!,revision:Number(m[5]),page:Number(m[6]),target:m[7],until:Number(m[2])};
}
function cid(a:GuildActor219,action:string,event?:Pick<CalendarEvent219,'id'|'revision'>,page=1,target?:string){return ['r222',a.id,a.deadline,action,event?.id??'-',event?.revision??0,page,...(target?[target]:[])].join(':');}
const button=(label:string,id:string,style=2):Button222=>({type:2,style,label,custom_id:id});
const row=(...components:(Button222|Select222)[]):HubRow222=>({type:1,components});
type AssignmentView400={label:string;decision:string|null;repeat_no_shows:number|null};
const signupOption400=(s:AssignmentView400,value:string)=>({label:plainDiscordLabel280(s.label,80)||'Member',value,
 description:(s.repeat_no_shows?'⚠️ '+s.repeat_no_shows+' recorded no-shows · ':'')+(s.decision==='bench'?'Officer waitlist':s.decision??'Awaiting assignment')});
const assignmentReview400=(s:AssignmentView400,seatPolicy=false)=>
 safeDiscordText219(s.label,64)+' · current assignment: '+(s.decision==='bench'?'waitlist':s.decision??'undecided')+'\nOffering a seat asks this player to confirm for this date.'+(seatPolicy?' An offer can override class, spec and role limits within the total cap.':'')+
 (s.repeat_no_shows?'\n⚠️ **'+s.repeat_no_shows+' recorded no-shows** in past raids you can review.':'');
const seatActions400=[['Offer seat for confirmation','accepted'],['Place on officer waitlist','bench'],['Decline signup','declined'],['Clear decision','clear']] as const;
const transferButton392=(a:GuildActor219,event:Pick<CalendarEvent219,'id'|'revision'>,label='Raid-Helper RSVP')=>
  button(label,cid(a,'opsview',event,tools343.findIndex(t=>t.key==='transfer')+1),1);
function selected(i:Interaction,type=3){const values=i.data?.values;if(i.type!==3||i.data?.component_type!==type||!Array.isArray(values)||values.length!==1||typeof values[0]!=='string')throw Error('Choose one current option.');return values[0];}
function modalFields(i:Interaction,keys:readonly string[],limit=500){
 const out:Record<string,string>={};const rows=i.data?.components;if(!Array.isArray(rows)||rows.length!==keys.length)throw Error('The form is incomplete.');
 for(const r of rows){if(r.type!==1||r.components?.length!==1)throw Error('The form is incomplete.');const f=r.components[0]!;if(f.type!==4||typeof f.custom_id!=='string'||!keys.includes(f.custom_id)||Object.hasOwn(out,f.custom_id)||typeof f.value!=='string'||f.value.length>limit)throw Error('The form is incomplete.');out[f.custom_id]=f.value.trim();}
 return out;
}
/** Modals must be the initial response, rather than a deferred edit. Opening a
 * form never creates an event or authorizes a public reminder. */
export function raidModal222(i:Interaction,a:GuildActor219,attendancePreset?:string):unknown|null {
 if(i.type!==3||isConfirm374(i)||isSchedule380(i)||isCrew421(i)||isGroupMenu423(i))return null;
 if(i.data?.custom_id?.startsWith('r222:creator354:')||i.data?.custom_id?.startsWith('r222:signup381:')||i.data?.custom_id?.startsWith('r222:offer417:'))return null;
 if(isQuestion338(i)||isApplication417(i))return null;
 if(isSeries336(i))return seriesModal336(i,a);
 if(isPoint339(i))return pointsModal339(i,a);
 if(isRaidUtility337(i))return utilityModal337(i,a);
 if(isSignupDetail333(i))return signupModal333(i,a);
 if(isAvailability331(i))return availabilityModal331(i,a);
 if(isRaidExport331(i))return null;
 if(isTeamControl(i))return raidTeamModal330(i,a);
 if(isExtraRaid330(i))return extraRaidModal330(i,a);
 const p=parsed(i,a);
 if(a.guild===OLYMPUS_FOREVER_ID&&(p.action==='create'||p.action==='edit'))return null;
 const definitions:Record<string,{title:string;fields:[string,string,number,boolean][]}>={
  create:{title:'Schedule an Olympus event',fields:[['title','Event title',80,true],['starts','Start: ISO time with Z / UTC offset',40,true],['minutes','Duration: 15–720 minutes',3,true],['capacity','Roster size, 1–100 (optional)',3,false],['details','Discord Events · creator and notes visible',500,false]]},
  find:{title:'Find a guild raid',fields:[['id','Title, date, size, role target or event ID',80,true]]},
  edit:{title:'Edit guild event',fields:[['title','Updated title',80,true],['starts','Start: ISO time with Z / UTC offset',40,true],['minutes','Duration: 15–720 minutes',3,true],['details','Discord Events · creator and notes visible',500,false]]},
  deadline:{title:'Set signup deadline',fields:[['minutes','Minutes before start (0–43200, 0 = at start)',5,true]]},
  cancel:{title:'Cancel guild event',fields:[['confirm','Type CANCEL to cancel this event',6,true]]},
  pubmatch:{title:'Check a held announcement',fields:[['op','Original operation ID from the preview',22,true],['message','Discord message ID in the raid channel',20,true]]},
  forumtime:{title:'Preview a signup post',fields:[['due','Post in UTC (YYYY-MM-DD HH:mm)',16,true]]},
  remind:{title:'Confirm one event reminder',fields:[['mode','ARM, NOW (within one hour), or CANCEL',6,true]]},
  editlabels:{title:'Attendance labels',fields:[['labels','Outcome=label per line (blank resets all)',280,false]]},
  lock:{title:'Finalize recorded attendance',fields:[['confirm','Type LOCK; unrecorded stays unrecorded',4,true]]}
 };
 if(p.action==='opsform'&&a.guild===OLYMPUS_FOREVER_ID&&p.revision&&p.id!=='-'){
   const f=tools343[p.page-1]?.form;if(!f)throw Error('Choose a current tool.');
   return {type:9,data:{custom_id:['r222',a.id,p.until,'opssave',p.id,p.revision,p.page].join(':'),title:f.title,
     components:f.fields.map(([custom_id,label,max_length,required])=>({type:1,components:[{type:4,custom_id,label,style:max_length>100?2:1,max_length,required}]}))}};
 }
 const def=definitions[p.action];if(!def)return null;
 const submit:Record<string,string>={editlabels:'savelabels',create:'save',find:'open',remind:'send',lock:'final',edit:'saveedit',deadline:'setcutoff',cancel:'savecancel',pubmatch:'pubcheck',forumtime:'forumwhen'};
 const id=p.action==='forumtime'?['r222',a.id,p.until,submit[p.action],p.id,p.revision,1].join(':'):
   cid(a,submit[p.action]!,p.id==='-'?undefined:{id:p.id,revision:p.revision} as CalendarEvent219,p.page);
 return {type:9,data:{custom_id:id,title:def.title,components:def.fields.map(([custom_id,label,max_length,required])=>({type:1,components:[{type:4,custom_id,label,style:max_length>100?2:1,max_length,required,...(custom_id==='labels'&&attendancePreset?{value:attendancePreset}:{})}]}))}};
}
export async function attendanceModal339(env:Env,i:Interaction,a:GuildActor219){
 if(isTeamControl(i))return raidTeamAttendanceModal339(env,i,a);
 if(i.type!==3||i.data?.component_type!==2||i.data.custom_id?.split(':')[3]!=='editlabels')return null;
 const p=parsed(i,a);
 if(i.guild_id!==OLYMPUS_FOREVER_ID||a.guild!==i.guild_id||!communityFeatures(env).has('attendance')||
    (!(await guildCalendarRolesNow219(env,a.id,a.guild)).officer&&!await assistant373(env,a.id,p.id)))throw Error('Open the current organizer attendance view in Forever.');
 const [event]=await readCalendar219(env,a,p.id);
 if(!event||event.revision!==p.revision||event.attendance_editable!==1)throw Error('Attendance labels have changed or are locked.');
 const labels=attendanceLabels339(event.attendance_labels);
 return raidModal222(i,a,outcomes339.map((state,n)=>state+'='+labels[n]).join('\n'));
}
export async function raidAutocomplete222(env:Env,a:GuildActor219,i:Interaction){
 const focused=focusedOption(i);
 if(focused?.name!=='find'||!communityFeatures(env).has('events'))return {type:8,data:{choices:[]}};
 const {matches}=await findGuildRaids357(env,a,focused.value);
 return {type:8,data:{choices:matches.map(({name,id})=>({name,value:id}))}};
}
async function searchResults357(env:Env,a:GuildActor219,query:string):Promise<HubAnswer222> {
 const {matches,more}=await findGuildRaids357(env,a,query);
 const components:HubRow222[]=[];
 if(matches.length)components.push(row({type:3,custom_id:cid(a,'choose'),placeholder:'Choose a date to see your signup options',min_values:1,max_values:1,
   options:matches.map(({title,info,id})=>({label:title,description:info,value:id}))}));
 components.push(row(button('Search again…',cid(a,'find')),button('All upcoming events',cid(a,'hub'))));
 const title=matches.length?'Upcoming raids · '+matches.length+(more?'+':''):'No upcoming raids matched';
 const help='Try **Fri Hyjal**, **Dec 19**, **B1**, **10-man** or **healer**. Dates use Central time. Role targets describe the plan and do not guarantee openings.';
 return {embeds:[{...raidTheme357(raidIcon357(matches.length===1?matches[0]!.title:'')),title,color:palette357.gold,
   description:(more?'Narrow the search or enter the exact event ID.\n':'')+help}],components};
}
export async function raidHub222(env:Env,a:GuildActor219,i:Interaction):Promise<HubAnswer222>{
 if(isGroupMenu423(i))return groupMenu423(env,a,i);
 if(isCrew421(i))return crew421(env,a,i);
 if(isSchedule380(i))return continueRaid380(env,a,i);
 if(isPoint339(i))return pointsHub339(env,a,i);
 if(isApplication417(i))return applicationHub417(env,a,i);
 if(isQuestion338(i))return questionHub338(env,a,i);
 if(isSeries336(i))return seriesHub336(env,a,i);
 if(isRaidUtility337(i))return utility337(env,a,i);
 if(isSignupDetail333(i))return signupUi333(env,a,i);
 if(isAvailability331(i))return availability331(env,a,i);
 if(isRaidExport331(i))return raidExport331(env,a,i);
 if(isTeamControl(i))return raidTeamHub330(env,a,i);
 if(isExtraRaid330(i))return extraRaidHub330(env,a,i);
 if(i.type===3&&i.data?.custom_id?.startsWith('r222:creator354:')){
   return (await import('./raid-board343')).launchBoard403(env,a,i);
 }
 const confirmation=isConfirm374(i)?await parseConfirmation374(env,a,i):null;
 const seatReview=i.type===3&&i.data?.custom_id?.startsWith('r222:offer417:')?
   await (await import('./raid-approval417')).reviewOffer417(env,a,i):null;
 // A public role or roster button has no embedded actor. Bind its signed
 // Discord origin to the exact posted forum receipt before using this click's
 // freshly captured actor and the same RSVP path as the private dropdown.
 const starter=i.type===3?/^r222:signup381:([A-Za-z0-9_-]{22}):([1-9]\d{0,8}):(view|cardinfo|tank|healer|melee|ranged|bench)$/.exec(i.data?.custom_id??''):null;
 if(starter&&(a.guild!==OLYMPUS_FOREVER_ID||i.member?.user?.id!==a.id||
    !await recordedForumButton342(env,i,starter[1]!,Number(starter[2])))){
    throw Error('This signup post is no longer current. Open /raid hub to choose the latest date.');
 }
 const p=starter?{action:starter[3]==='view'?'event':starter[3]==='cardinfo'?'cardinfo':'rsvp',id:starter[1]!,revision:Number(starter[2]),page:1,target:undefined,until:a.deadline}:
   seatReview??confirmation??(i.type===2?{action:'hub',id:'-',revision:0,page:1,target:undefined,until:a.deadline}:parsed(i,a));
 const find=i.type===2?option<unknown>(i,'find'):i.type===5&&p.action==='open'?modalFields(i,['id'],80).id:undefined;
 if(typeof find==='string'){
  if(!communityFeatures(env).has('events'))throw Error('The guild calendar is switched off.');
  if(!/^[A-Za-z0-9_-]{22}$/.test(find.trim()))return searchResults357(env,a,find);
  p.id=eventId219(find.trim());
 }
 if(p.action==='conflicts'&&a.guild===OLYMPUS_FOREVER_ID)return (await import('./raid-conflicts330')).raidConflicts330(env,a);
 if(p.action==='mystats'){
  const stats=await personalRaidStats330(env,a);
  return {embeds:[{title:'Your attendance totals',description:stats.length?stats.map(s=>s.state+' · '+s.n).join('\n'):'No recorded attendance in the retained guild raid history.',
    footer:{text:'Counts cover your observed attendance on retained guild events.'}}],components:[row(button('Raid hub',cid(a,'hub')))]};
 }
 if(['prep','consumes','buffs','onyxia','mc','bwl'].includes(p.action)){
  const paging={more:false};
  const guide=p.action==='prep'?{title:'Raid preparation',description:'Choose a checklist for your raid.'}:
   await guideLookup219(env,a,['onyxia','mc','bwl'].includes(p.action)?'attunement':p.action,{raid:p.action,page:p.page},paging);
  const pages:Button222[]=[];
  if(['consumes','buffs'].includes(p.action)){
   if(p.page>1)pages.push(button('Previous checklist page',cid(a,p.action,undefined,p.page-1)));
   if(paging.more)pages.push(button('Next checklist page',cid(a,p.action,undefined,p.page+1)));
  }
  return {embeds:[guide],components:[row(button('Consumables',cid(a,'consumes')),button('World buffs',cid(a,'buffs')),...(a.guild===OLYMPUS_FOREVER_ID?[preparationItemButton337(a)]:[])),
   row(button('Onyxia',cid(a,'onyxia')),button('Molten Core',cid(a,'mc')),button('Blackwing Lair',cid(a,'bwl'))),
   row(...pages,button('Raid hub',cid(a,'hub')))]};
 }
 if(a.guild===OLYMPUS_FOREVER_ID&&i.type===3&&i.data?.component_type===2){
  if(p.action==='create'&&p.id==='-'&&!p.revision)return beginRaid380(env,a,p.until);
  if(p.action==='edit'&&p.id!=='-'&&p.revision)return beginRaid380(env,a,p.until,p);
 }
 const host=destination(env)!.host,roles=await guildCalendarRolesNow219(env,a.id,a.guild);
 if(!await currentGuildActor219(env,a))throw Error('Current guild eligibility could not be confirmed.');
 const staff=roles.officer;
 // The practice option is outside the event ID alphabet/length. Never pass
 // it through the calendar or give the preview a real decision control.
 const practice=staff&&a.verification==='bot-owner'&&a.guild===OLYMPUS_FOREVER_ID&&i.guild_id===a.guild&&
   i.member?.user.id===a.id&&communityFeatures(env).has('attendance')&&communityFeatures(env).has('events')?
   practiceSignup400(env,a.id):undefined;
 const opening=p.action==='choose'&&i.data?.values?.[0]==='practice';
 if(opening||p.action==='practice'||p.action==='practpick'||p.action==='practlock'){
  const reviewing=p.action==='practpick';
  if(!practice||p.id!=='-'||p.revision!==0||p.page!==1||p.target||p.action==='practlock'||
     !capturePrivateComponent280(env,i,now(),'hub')(a.id)||
     (opening||reviewing?selected(i)!==(reviewing?'sample':'practice'):i.data?.component_type!==2))
    throw Error('Open the private raid hub again.');
  const sample={label:practice.displayName,decision:null,repeat_no_shows:practice.repeatNoShows};
  const back=button('Raid hub',cid(a,'hub'));
  return {content:'**PRACTICE · Private raid** · Two sample no-shows. No attendance, signups or seats can change.'+
    (reviewing?'\n\n'+assignmentReview400(sample):''),
   embeds:[{title:'PRACTICE · Hyjal Summit 20',color:palette357.gold,
     description:'Choose a sample signup to see the warning before offering a seat.',
     footer:{text:'Preview only · Decisions disabled'}}],
   components:reviewing?[
    row({type:3,custom_id:cid(a,'practlock'),placeholder:'Set this signup’s officer decision',disabled:true,min_values:1,max_values:1,
      options:seatActions400.map(([label],n)=>({label,value:'sample'+n}))}),
    row(button('Practice assignments',cid(a,'practice')),back)]:[
    row({type:3,custom_id:cid(a,'practpick'),placeholder:'Choose a signed-up member',min_values:1,max_values:1,options:[signupOption400(sample,'sample')]}),
    row(back)]};
 }
 let note='',event:CalendarEvent219|undefined;
 // Keep accepting already opened ISO forms for their remaining Discord lifetime.
 if(i.type===5&&p.action==='save'){
  const f=modalFields(i,['title','starts','minutes','capacity','details']);
  if(a.guild===OLYMPUS_FOREVER_ID)return previewRaid380(env,a,i,f);
  if(!/^[0-9]{2,3}$/.test(f.minutes!)||(f.capacity&&!/^[0-9]{1,3}$/.test(f.capacity)))throw Error('Use whole numbers for minutes and roster size.');
  event=await createCalendar219(env,a,{...f,minutes:Number(f.minutes),capacity:f.capacity?Number(f.capacity):undefined});note='Added to the guild calendar. Olympus checks public raids for a Discord event and one announcement.';
 }
 if(!event&&p.id!=='-')event=(await readCalendar219(env,a,p.id,1,false,true))[0];
 if(!event&&typeof find==='string')return searchResults357(env,a,find);
 if(p.id!=='-'&&!event)throw Error('This event is unavailable. Open the raid hub to check the current calendar.');
 if(event&&p.revision&&p.revision!==event.revision)throw Error('This event changed. Open a fresh hub before acting.');
 if(event&&['cardinfo','cardshow','cardhide'].includes(p.action)){
   if(i.type!==3||i.data?.component_type!==2||i.guild_id!==OLYMPUS_FOREVER_ID||a.guild!==i.guild_id||
      !p.revision||p.until<=now()||i.member?.user?.id!==a.id||
      (!starter&&(!((i.message?.flags??0)&64)||!i.channel_id||i.channel_id!==i.message?.channel_id))
   )throw Error('Open the current signup card in Forever.');
   const back=button('Raid details',cid(a,'event',event));
   const hide=button('Hide me from card',cid(a,'cardhide',event));
   if(p.action==='cardinfo'){
     const state=await visibilityState382(env,a,event.id,event.revision,true);
     if(!state)return {content:'Card preferences are unavailable. Check this raid’s current signup window.',components:[row(back)]};
     if(!state.ready)return state.hidden?
       {content:'Your next signup for this date will stay hidden. You can show your name after signing up.',components:[row(back)]}:
       {content:'By default, readers of this raid’s Forever cards can see your Discord name, role, class, seat status and assigned group. We use your declared class or your selected verified character’s class. You can hide your name before you sign up.',components:[row(hide,back)]};
     if(state.shown)return {content:'Your current signup is visible on this raid’s Discord cards. Choose your class below to include its icon.',components:[row(hide,signupButton333(a,event),back)]};
     return {content:'**'+safeDiscordText219(event.title,80)+'** · '+discordDate397(event.starts_at)+'\nShowing your name lets readers of this raid’s Forever signup and announcement cards see your Discord name, role, class, seat status and assigned group. We use your declared class or your selected verified character’s class. Your choice stays with this date if you change your answer. You can hide it again.',
       components:[row(button('Show me on card',cid(a,'cardshow',event,1,state.stamp),3),signupButton333(a,event),back)]};
   }
   const result=await visibility382(env,a,event.id,event.revision,p.action==='cardshow'?'show':'hide',p.target);
   return {content:result===null?'Open your current signup and check its visibility again.':
     (result?'Your signup will appear on this date’s cards.':'Your name will stay hidden on this date’s cards, even if you change your answer.')+' Discord cards update on the next successful refresh. Your RSVP and seat are unchanged.',
     components:[row(...(result?[hide,signupButton333(a,event)]:[]),back)]};
 }
 if(event&&p.action==='leadpeek'){
   if(i.type!==3||i.data?.component_type!==2||i.guild_id!==OLYMPUS_FOREVER_ID||a.guild!==i.guild_id||
      event.own!==1||!roles.scheduleRaid||!p.revision||event.status!=='scheduled'||
      !(await approvedPosting381(env,a.id)).some(c=>c.id===STAFF_PREVIEW381))throw Error('Open this preview as its current organizer with access to the raid leads channel.');
   return {content:'🔒 Staff preview · <#'+STAFF_PREVIEW381+'> · Only you can see this. No post or reminder was sent.',
     embeds:[await raidDetail381(env,a,event,siteMemberLink(host,'community/calendar/'+event.id))],
     components:[row({type:2,style:5,label:'Open #raid-leads',url:'https://discord.com/channels/'+a.guild+'/'+STAFF_PREVIEW381},
       button('Raid hub',cid(a,'hub')))]};
 }
 if(event&&p.revision&&a.guild===OLYMPUS_FOREVER_ID&&['raidops','opsview','opschoose','opssave','ry','rn'].includes(p.action)){
   const ev=event,back=button('Raid hub',cid(a,'hub'));
   if(p.action==='raidops'){
     const manager=await retainedRaidOrganizer331(env,a,ev,6);
     const priority=manager&&i.channel_id?await roomPriority356(env,i.channel_id):[];
     const tools=await available356(env,a,!!manager,ev);
     const lang=(await effective348(env,a,ev).catch(()=>({lang:'en'}))).lang;
     // Keep the channel's pinned tools first and the private import shortcut ahead of fill-ins.
     const rank=(key:string)=>priority.includes(key)?3:key==='transfer'?2:key==='fill394'?1:0;
     const choices=tools.filter(t=>t.key!=='access'&&t.key!=='find403').sort((x,y)=>rank(y.key)-rank(x.key))
       .map(t=>button(localized403(t.key,lang,t.label),cid(a,'opsview',ev,tools343.indexOf(t)+1)));
     // Reserve the fifth component row for navigation. Keep the original tool
     // indices on every button so existing private controls still resolve.
     const count=Math.ceil(choices.length/16),page=p.page;
     if(page<1||page>count)throw Error('Open the current Raid operations menu again.');
     const slice=choices.slice((page-1)*16,page*16),width=Math.max(3,Math.ceil(slice.length/4));
     const groups=[];for(let j=0;j<slice.length;j+=width)groups.push(row(...slice.slice(j,j+width)));
     // The first page has space for one more navigation action. Keep all
     // existing tools on their original pages, including the DKP reviewer.
     const search=tools.find(t=>t.key==='find403');
     const pages=[...(page===1&&search?[button(localized403(search.key,lang,search.label),cid(a,'opsview',ev,tools343.indexOf(search)+1),1)]:[]),
       ...(page>1?[button('Previous tools',cid(a,'raidops',ev,page-1))]:[]),
       ...(page<count?[button('More tools',cid(a,'raidops',ev,page+1),1)]:[])];
     return {embeds:[{color:0xe5b358,title:'Raid operations'+(count>1?' · '+page+' of '+count:''),description:safeDiscordText219(ev.title,80)+' · '+discordDate397(ev.starts_at)+'\n'+(priority.length?'This room’s tools appear first. Only you see this reply.':'Choose a tool to see the current record.')}],
       components:[...groups,row(...pages,button('My raid access',cid(a,'opsview',ev,tools343.findIndex(t=>t.key==='access')+1)),button('Back to raid',cid(a,'roster',ev)),back)]};
   }
   const t=tools343[p.page-1];if(!t||p.action==='opssave'&&i.type!==5)throw Error('Open Raid operations again.');
   const pick=p.action==='ry'||p.action==='rn';
   if(pick&&(t.key!=='myrole'||i.type!==3||i.data?.component_type!==2))throw Error('Open My temporary role again.');
   const value=pick?(p.action==='ry'?'yes':'no')+':'+p.until+':'+p.target:p.action==='opsview'?'view':p.action==='opssave'?'form':selected(i);
   if(p.action==='opschoose'&&value==='form')throw Error('Choose a current action.');
   const fields=value==='form'?modalFields(i,t.form?.fields.map(f=>f[0])??[],4000):{};
   const nav=row(button('Raid operations',cid(a,'raidops',ev)),back);
   const v=await operations343(env,a,ev,t.key,value,fields).catch(err=>{
     if(err instanceof OpsInput343)return {title:t.label,lines:[err.message],definition:undefined,shortcuts:undefined,actions:undefined,links:undefined,copy:undefined,card:undefined,discordStarts:undefined};
     throw err;
   });
   if('application417' in v&&v.application417)return startApplication417(env,a,ev,v.application417);
   const rows:HubRow222[]=[];
   if(v.actions?.length)rows.push(row({type:3,custom_id:cid(a,'opschoose',ev,p.page),placeholder:'Choose an action',min_values:1,max_values:1,options:v.actions}));
   if(t.key==='myrole'&&v.actions?.length){
     const option=v.actions[0]!,match=/^(yes|no):([0-9]{10}):([a-zA-Z0-9_-]{22})$/.exec(option.value);
     if(match)rows.push(row(button(option.label,cid({...a,deadline:Number(match[2])},match[1]==='yes'?'ry':'rn',ev,p.page,match[3]),1)));
   }
   if(v.definition)rows.push(row(button(v.definition.title,cid(a,'opsform',ev,p.page),1)));
   if(t.key==='inbox'&&v.actions?.some(x=>x.value==='guide'))rows.push(row(button('Schedule a raid…',cid(a,'create'),1)));
   if(v.shortcuts?.length)rows.push(row(...v.shortcuts.map(x=>button(x.label,cid(a,'opsview',ev,x.page)))));
   if(v.links?.length)rows.push(row(...v.links.map(({label,url}):Button222=>({type:2,style:5,label,url}))));
   rows.push(nav);
   const description=(v.discordStarts?discordDate397(v.discordStarts)+'\n':'')+v.lines.join('\n')+(v.copy?'\n```\n'+v.copy.replaceAll('`','\\u0060')+'\n```':'');
   if(description.length>4096)throw Error('Narrow the result and retry.');
   const embeds:GuildEmbed219[]=[{title:v.title,color:0xe5b358,description}];
   if(v.card)embeds.push({title:v.card.title,color:v.card.color,description:v.card.lines.join('\n'),
      ...(v.card.author?{author:v.card.author,thumbnail:v.card.thumbnail}:{})});
   return {embeds,components:rows};
 }
 if(event&&['forum','forumwhen','forumqueue','forumclear'].includes(p.action)){
  if(i.guild_id!==OLYMPUS_FOREVER_ID||a.guild!==i.guild_id||event.own!==1||event.revision!==p.revision)throw Error('Only the organizer of this Forever raid can schedule its signup post.');
  if(p.action==='forum'&&(i.type!==3||i.data?.component_type!==2)||p.action==='forumwhen'&&i.type!==5)throw Error('Reopen Signup post on this event.');
  const value=p.action==='forum'?'':p.action==='forumwhen'?modalFields(i,['due']).due!:selected(i);
  return forumUi342(env,a,event,p.action,p.until,value);
 }
 if(event&&['announce','pubsend','pubremove','pubcheck'].includes(p.action))return guildRaidNotice330(env,a,i,event,p.action,p.until);
 if(event&&p.action==='overview'){
  const {roles,targets,history}=await raidDetails330(env,a,event);
  const pastForm=a.guild===OLYMPUS_FOREVER_ID&&event.status==='scheduled'&&event.starts_at<=now()&&event.signup_form&&readForm338(JSON.parse(event.signup_form)).questions.length;
  const archiveForms=pastForm?[questionButton338(a,event),...(await retainedRaidOrganizer331(env,a,event,6,true)?[questionButton338(a,event,true)]:[])]:[];
  const composition=['tank','healer','damage','unassigned'].map(role=>{const r=roles.find(x=>x.role===role);
   return role+' · '+(r?.signed??0)+' signed · '+(r?.accepted??0)+' assigned'+(targets?.[role]!==undefined?' · '+targets[role]+' wanted':'');});
  return {embeds:[{title:safeDiscordText219(event.title,80)+' · planning',fields:[{name:'Raid composition',value:composition.join('\n')},
    {name:'Event history',value:history.map(h=>'<t:'+h.at+':f> · '+h.action).join('\n')||'No retained changes.'}]}],components:[row(button('Event details',cid(a,'event',event)),
      ...(a.guild===OLYMPUS_FOREVER_ID?[roundButton337(a,event.id,event.revision),pointButton339(a,event.id,event.revision),
        ...(staff?[copyRaidButton341(a,event.id,event.revision)]:[])]:[])),...(archiveForms.length?[row(...archiveForms)]:[])]};
 }
 if(event&&['options','character','mentions'].includes(p.action)){
  if(event.status!=='scheduled'||event.starts_at<=now())throw Error('Signups for this event are closed.');
  if(p.action!=='options'){
   const selectedOption=selected(i),match=/^([1-9]\d{0,9}):([^:]{1,80})$/.exec(selectedOption);
   if(!match||!p.revision||p.action==='mentions'&&!['on','off'].includes(match[2]!))throw Error('Open the current signup options.');
   if(a.guild===OLYMPUS_FOREVER_ID&&event.guild_raid&&p.action==='character'){
     return startApplication417(env,a,event,event.my_answer==='tentative'?'tentative':'yes',undefined,
       {page:p.page,guid:match[2]!,revision:Number(match[1])});
   }
   const changed=await changeOwnSignup330(env,a,event,Number(match[1]),p.action==='mentions'?{mention:match[2]==='on'}:{guid:match[2]!});
   note=changed?'Signup options saved.':'Your signup changed. Check the updated options.';
  }
  const {signup,characters}=await ownSignup330(env,a,event,p.page),rows:HubRow222[]=[];
  if(signup){
   if(characters.length&&event.signup_cutoff>now()&&(!event.guild_raid||!event.my_earlier&&event.my_answer!=='no'))rows.push(row({type:3,custom_id:cid(a,'character',event,p.page),placeholder:'Play as one of your verified characters',min_values:1,max_values:1,
    options:characters.slice(0,25).map(c=>({label:plainDiscordLabel280(c.name,80),value:signup.revision+':'+c.guid}))}));
   rows.push(row({type:3,custom_id:cid(a,'mentions',event,p.page),placeholder:'One-hour Discord reminder',min_values:1,max_values:1,
    options:[{label:'Mention me if attending',value:signup.revision+':on'},{label:'Skip my one-hour mention',value:signup.revision+':off'}]}));
   const nav=[];if(p.page>1)nav.push(button('Previous characters',cid(a,'options',event,p.page-1)));if(characters.length>25&&p.page<100)nav.push(button('More characters',cid(a,'options',event,p.page+1)));
   if(nav.length)rows.push(row(...nav));
  }
  rows.push(row(...(a.guild===OLYMPUS_FOREVER_ID&&signup?[signupButton333(a,event),...(event.signup_form&&readForm338(JSON.parse(event.signup_form)).questions.length?[questionButton338(a,event)]:[])]:[]),button('Event details',cid(a,'event',event))));
  return {content:note||undefined,embeds:[{title:'Your raid signup',description:signup?'Character: '+safeDiscordText219(signup.character_name||'Unspecified',80)+'\nOne-hour reminder mention: '+(signup.remind_mention?'on':'off')+
   (event.guild_raid?'\nFor time changes, use **Hide me from card** to skip public mentions.':''):'Choose a signup preference for this event first.'}],components:rows};
 }
 if(event&&(p.action==='closesign'||p.action==='resumesign')){
  const pause=p.action==='closesign';
  if(i.type!==3||i.data?.component_type!==2||!p.revision||a.guild!==OLYMPUS_FOREVER_ID||i.guild_id!==a.guild)
    throw Error('Open the current event in Olympus Forever.');
  const saved=await setGuildSignupPause341(env,a,event,p.until,pause);
  note=saved?(pause?'Signups closed. Existing signups are preserved.':'Signups reopened until the scheduled deadline.')+
    ' Update any published announcement and check the reminder. Editing cancels an armed reminder.':
    'No change. Check the signup deadline and your organizer access.';
  event=(await readCalendar219(env,a,event.id,1,false,true))[0];if(!event)throw Error('Open the current event again.');
 }
 if(i.type===5&&event&&p.revision&&p.action==='setcutoff'){
  const data=modalFields(i,['minutes']);
  const saved=await setGuildSignupDeadline332(env,a,event,p.until,data.minutes!);
  note=saved?'Signup deadline updated.':'No change. Check the current deadline and your organizer access.';
  event=(await readCalendar219(env,a,event.id,1,false,true))[0];if(!event)throw Error('Open the current event again.');
 }
 if(i.type===5&&event&&p.revision&&(p.action==='saveedit'||p.action==='savecancel')){
  const edit=p.action==='saveedit';
  const f=modalFields(i,edit?['title','starts','minutes','details']:['confirm']);
  if(!edit&&f.confirm!=='CANCEL')throw Error('Type CANCEL to cancel this event.');
  const saved=await editGuildRaid330(env,a,event,p.until,edit?{title:f.title!,starts:f.starts!,minutes:f.minutes!,details:f.details!}:undefined);
  note=saved?(edit?'Guild event updated.':'Guild event cancelled.'):'Nothing changed. Check the current event and organizer access.';
  event=(await readCalendar219(env,a,event.id,1,false,true))[0];if(!event)throw Error('The updated event is unavailable.');
 }
 if(['send','remind'].includes(p.action)&&!staff)throw Error('Only a currently eligible event organizer may send reminders.');
 if(['final','attend','person','record','lock','editlabels','savelabels'].includes(p.action)&&
   (!event||!communityFeatures(env).has('attendance')||!staff&&(a.guild!==OLYMPUS_FOREVER_ID||!await assistant373(env,a.id,event.id))))
   throw Error('Only current staff or an assistant assigned to this raid can manage attendance.');
 if(i.type===5&&p.action==='send'&&event){
  const f=modalFields(i,['mode']),mode=f.mode!.toLowerCase();if(!['arm','now','cancel'].includes(mode))throw Error('Enter ARM, NOW or CANCEL. Unknown reminders cannot be resent.');
  const op=await consentCalendarReminder219(env,a,event.id,mode);if(!op)throw Error('No reminder change was confirmed. Check the existing receipt; do not retry an unknown send.');
  if(mode==='now'&&op!=='cancelled')await runEventReminders(env,{eventId:event.id,opId:op});
  note=mode==='cancel'?'Cancellation recorded; an in-flight result may remain unknown.':'One reminder request recorded. The calendar shows its actual delivery state; no repeat send is implied.';
 }
 if(i.type===5&&p.action==='savelabels'&&event){
  const f=modalFields(i,['labels']);
  const ok=await saveAttendanceLabels339(env,a,event,p.until,f.labels!);
  note=ok?'Attendance labels saved.':'Nothing changed. Labels can be edited until the first attendance record or lock.';
  event=(await readCalendar219(env,a,event.id,1,false,true))[0];if(!event)throw Error('Open the current calendar.');
  p.action='attend';
 }
 if(i.type===5&&p.action==='final'&&event){const f=modalFields(i,['confirm']);if(f.confirm!=='LOCK')throw Error('Nothing changed. Type LOCK to finalize attendance.');const ok=await attendanceCalendar219(env,a,event.id,'lock',undefined,undefined,event);note=ok?'Attendance locked. Missing observations stay unrecorded.':'Nothing changed. The event must have started and attendance must still be unlocked.';}
 if(confirmation&&event){
   const offered=await myOffer374(env,a,event.id);
   if(offered?.needsApplication&&!offered.expired&&offered.revision===confirmation.offer)return startApplication417(env,a,event,'offer',confirmation);
   const ok=confirmation.until>now()&&await confirmSeat374(env,a,event,confirmation.offer,confirmation.until);
   note=ok?'Your seat is confirmed for this raid.':'No confirmation was saved. Check your current seat and deadline below.';
 }
 if(p.action==='rsvp'&&event){
   const choice=starter?.[3]??selected(i);
   if(!choices.includes(choice))throw Error('Choose a current signup preference.');
   if(choice!=='absent'&&a.guild===OLYMPUS_FOREVER_ID&&event.guild_raid&&event.signup_cutoff>now())return startApplication417(env,a,event,choice);
   const ok=await rsvpCalendar219(env,a,event.id,event.revision,choice);
   if(!ok)note=choice!=='absent'&&event.signup_cutoff<=now()?'Signups have closed. Choose Absent to withdraw before the start.':'Nothing changed. Check the latest date, signup window and any pending seat offer.';
   else if(choice==='absent'&&a.guild===OLYMPUS_FOREVER_ID){
     const prompted=await import('./raid-notify354').then(m=>m.followup354(env,a,event)).catch(()=>false);
     note=((await (await import('./raid-seat-policy335')).seatOutcome335(env,a,event.id))??'Your withdrawal was recorded.')+(prompted?' Please choose a category in Raid operations → My absence. Personal details are optional.':'');
   }else note=(await (await import('./raid-seat-policy335')).seatOutcome335(env,a,event.id))??'Your signup for this date was saved. Leaders choose the roster regardless of signup order. Confirm your seat separately when offered.';
 }
 if(p.action==='record'&&event){const state=selected(i);if(!p.target||!outcomes339.some(s=>s===state))throw Error('Choose an observed attendance state.');const ok=await attendanceCalendar219(env,a,event.id,'record',p.target,state,event);note=ok?'Attendance recorded as '+attendanceLabel339(event.attendance_labels,state,null)+'.':'Nothing changed. Choose an existing signup in a started, unlocked event.';}
 if(p.action==='decision'&&event){
  const choice=/^(accepted|declined|bench|clear):(0|[1-9]\d{0,9})$/.exec(selected(i));
  if (!choice||!p.target||!p.revision) throw Error('Choose a current signup and roster decision.');
  const decision=choice[1]==='clear'?null:choice[1] as 'accepted'|'bench'|'declined';
  const changed=await decideRaidSignup307(env,a,event,p.until,p.target,Number(choice[2]),decision);
  note=changed ? decision==='accepted'?'Seat offered. The player must select **Confirm my seat** for this date. Review outstanding offers under Assignments & waitlist.':decision==='declined'?'Signup declined.':decision==='bench'?'Signup placed on the officer waitlist.':'Officer decision cleared.'
   :'No new decision was saved. Check the current assignment, signup, capacity and organizer access.';
 }
 if(event&&(confirmation||p.action==='rsvp'||p.action==='decision')){
  // Both actions change the counts shown on this same response. Read the
  // current event even after a refusal, since another signup may have filled it.
  event=(await readCalendar219(env,a,event.id,1,false,true))[0];
  if (!event) throw Error('The event is unavailable. Open the raid hub to check its current state.');
 }
 const history=p.action==='history';
 const events=event?[]:await readCalendar219(env,a,undefined,p.page,history,true);
 const calendarLink=siteMemberLink(host,event?'community/calendar/'+event.id:'community/raid-planner');
 const embeds=[event?eventEmbed357(event,calendarLink,true):calendarEmbed357(events,calendarLink,p.page,history)];
 const components:HubRow222[]=[];
 if(event){
  const manager=await raidOrganizerFence307(env,a,event,6,roles),mayAssign=!!manager;
  if(p.action==='offers'){
   if(!mayAssign||!p.revision||a.guild!==OLYMPUS_FOREVER_ID||p.page<1)throw Error('Open the current assignments as an organizer.');
   const offers=await pendingSeats374(env,a,event);
   const lines=offers.slice((p.page-1)*10,p.page*10).map(x=>
    (x.expired?'Expired':x.flagged?'Follow up':'Pending')+' · '+safeDiscordText219(x.name,60)+' · '+discordDate397(x.deadline,'f'));
   const buttons=[button('Assignments',cid(a,'assign',event)),button('Event details',cid(a,'event',event))];
   if(p.page>1)buttons.push(button('Previous offers',cid(a,'offers',event,p.page-1)));
   if(offers.length>p.page*10)buttons.push(button('More offers',cid(a,'offers',event,p.page+1)));
   return {embeds:[{title:'Seat confirmations · '+offers.length+' outstanding',description:safeDiscordText219(event.title,80)+' · '+discordDate397(event.starts_at,'f')+'\n\n'+
     (lines.join('\n')||'No unconfirmed seats on this page.')+'\n\nFollow up 48 hours before the raid. Unconfirmed seats move to standby 24 hours before it. Late offers allow two hours or until the start, whichever comes first.'}],components:[row(...buttons)]};
  }
  if(['assign','assignpick','waitlist','waitpick'].includes(p.action)){
   const waitlist=p.action==='waitlist'||p.action==='waitpick',section=waitlist?'waitlist':'assign';
   if (!mayAssign||!p.revision) throw Error('This event requires a current organizer and an open signup.');
   const target=p.action==='assignpick'||p.action==='waitpick'?selected(i):undefined;
   const people=await raidAssignmentChoices307(env,a,event,p.until,target?1:p.page,target,waitlist);
   if(target){
    const signup=people[0];if(!signup||signup.discord_id!==target)throw Error('This signup is unavailable. Open the current assignments.');
    note=assignmentReview400(signup,!!event.seat_policy);
    components.push(row({type:3,custom_id:cid(a,'decision',event,1,target),placeholder:'Set this signup’s officer decision',min_values:1,max_values:1,
     options:seatActions400.map(([label,value])=>({label,value:value+':'+signup.decision_revision}))}));
   }else{
    if(people.length)components.push(row({type:3,custom_id:cid(a,waitlist?'waitpick':'assignpick',event),placeholder:waitlist?'Choose a waitlisted signup':'Choose a signed-up member',min_values:1,max_values:1,
     options:people.slice(0,20).map(s=>signupOption400(s,s.discord_id))}));
    else note=waitlist?'No eligible signups are on this waitlist page.':'No eligible signups on this page.';
    const pages:Button222[]=[];
    if(p.page>1)pages.push(button('Previous signups',cid(a,section,event,p.page-1)));
    if(people.length>20&&p.page<100)pages.push(button('More signups',cid(a,section,event,p.page+1)));
    if(pages.length)components.push(row(...pages));
   }
   const pending=a.guild===OLYMPUS_FOREVER_ID?await pendingSeats374(env,a,event):[];
   const flagged=pending.filter(x=>x.flagged||x.expired).length;
   if(pending.length)note+=(note?'\n':'')+'**'+pending.length+' awaiting seat confirmation** · '+flagged+' need follow-up.';
   components.push(row(button(waitlist?'All assignments':'Only officer waitlist',cid(a,waitlist?'assign':'waitlist',event)),...(pending.length?[button('Pending offers ('+pending.length+')',cid(a,'offers',event),1)]:[]),button('View roster',cid(a,'roster',event)),button('Raid hub',cid(a,'hub'))));
   return {content:note||undefined,embeds,components};
  }
  if(p.action==='roster'){
   const people=await calendarRoster219(env,a,event.id,p.page,event,manager);
   embeds[0]=await raidRoster381(env,a,event,siteMemberLink(host,'community/calendar/'+event.id+'/roster'),people,p.page,true);
   const pages:Button222[]=[];if(p.page>1)pages.push(button('Previous roster page',cid(a,'roster',event,p.page-1)));if(people.length>20&&p.page<100)pages.push(button('Next roster page',cid(a,'roster',event,p.page+1)));if(pages.length)components.push(row(...pages));}
  if(a.guild===OLYMPUS_FOREVER_ID&&!['attend','person','manage','roster'].includes(p.action)){
    embeds[0]=await raidDetail381(env,a,event,calendarLink,manager);
  }
  const offer=await offerControl374(env,a,event);
  if(offer){
   note=(p.action==='rsvp'?'':note?note+'\n':'')+offer.text;
   if(p.action==='withdraw'&&offer.control)return {content:note,embeds,components:[
     row({type:3,custom_id:cid(a,'rsvp',event),placeholder:'Withdraw from this raid',min_values:1,max_values:1,options:[{label:'Absent · release my seat',value:'absent'}]}),
     row(button('Keep offer open',cid(a,'event',event)))]};
  }
  if(p.action==='attend'){
   const entries=[row({type:5,custom_id:cid(a,'person',event),placeholder:'Choose a signup whose attendance you observed',min_values:1,max_values:1})];
   if(a.guild===OLYMPUS_FOREVER_ID){
    const labels=attendanceLabels339(event.attendance_labels);
    embeds[0]!.description+='\n\n'+outcomes339.map((outcome,n)=>outcome+' = '+labels[n]).join('\n');
    if(event.attendance_editable===1)entries.push(row(button('Edit attendance labels…',cid(a,'editlabels',event))));
   }
   entries.push(row(button('Event details',cid(a,'event',event)),button('Raid hub',cid(a,'hub'))));
   return {content:note||undefined,embeds,components:entries};
  }
  else if(p.action==='person'){const target=selected(i,5);if(!/^[0-9]{17,20}$/.test(target))throw Error('Choose one Discord member.');note='Attendance for <@'+target+'>. Choose only what you directly observed.';components.push(row({type:3,custom_id:cid(a,'record',event,1,target),placeholder:'Observed attendance',min_values:1,max_values:1,options:(a.guild===OLYMPUS_FOREVER_ID?outcomes339:['present','absent','excused','unknown']).map(value=>({label:attendanceLabel339(event!.attendance_labels,value,null),value,description:'Record '+value.replace('_',' ')}))}));}
  else if(offer?.control)components.push(row(offer.control,button('Withdraw…',cid(a,'withdraw',event))));
  else if(event.status==='scheduled'&&event.starts_at>now()){
   const lang=a.guild===OLYMPUS_FOREVER_ID?(await effective348(env,a,event)).lang:'en',labels=signupLabels348(lang),words=raidWords355(lang);
   const icons=event.signup_form?await currentEmoji338(env,readForm338(JSON.parse(event.signup_form))):{};
   components.push(row({type:3,custom_id:cid(a,'rsvp',event),placeholder:words.preference,min_values:1,max_values:1,options:(event.signup_cutoff<=now()?['absent']:choices).map(value=>({label:labels[choices.indexOf(value)]!,value,
      ...(icons[value]?{emoji:icons[value]}:roleOption357(value)),description:value==='bench'?words.bench:event!.seat_policy?words.seat:words.review}))}));
  }
  const memberRows=components.map(r=>row(...r.components));
  const details=[p.action==='roster'?button('Event details',cid(a,'event',event)):button('View roster',cid(a,'roster',event),1),button('Composition & history',cid(a,'overview',event))];
  if(a.guild===OLYMPUS_FOREVER_ID&&event.status==='scheduled'&&event.starts_at>now())details.push(signupButton333(a,event,mayAssign));
  if(event.status==='scheduled'&&event.starts_at>now())details.push(button('My signup options',cid(a,'options',event)));
  // A participant can also hide before saving a first answer. An optional
  // lookup failure after a successful RSVP must not imply the write failed.
  const visibility=a.guild===OLYMPUS_FOREVER_ID&&event.status==='scheduled'&&event.starts_at>now()&&p.action!=='roster'
    ?await visibilityState382(env,a,event.id,event.revision,true).catch(()=>null):null;
  if(visibility&&['event','choose','rsvp'].includes(p.action)){
    note+=(note?'\n':'')+(visibility.hidden?'Your name stays hidden on this date’s cards.':
      'Forever cards show your Discord name, role, class, seat status and group by default. We use your declared class or your selected verified character’s class. You can hide your name below.');
    if(event.guild_raid)note+=visibility.hidden?' You’ll skip public time-change mentions.':
      '\nNo means you can’t make this time. If a public raid moves, Olympus may mention you in #raid-announcements even after a No. The message asks for a new RSVP without showing your answer. Hide your name to skip that mention.';
  }
  details.push(visibility?!visibility.hidden?button('Hide me from card',cid(a,'cardhide',event)):
    !visibility.ready?button('Card visibility',cid(a,'cardinfo',event)):
    button('Show me on card',cid(a,'cardinfo',event),3):button('All upcoming events',cid(a,'hub')));
  components.push(row(...details));
  const officer:Button222[]=[];
  if(mayAssign&&a.guild===OLYMPUS_FOREVER_ID&&event.provisional&&p.action==='roster'){
   const pending=await pendingSeats374(env,a,event);
   if(pending.length)note+=(note?'\n':'')+'**'+pending.length+' awaiting seat confirmation** · '+pending.filter(x=>x.flagged||x.expired).length+' need follow-up. Open Assignments & waitlist → Pending offers for names and deadlines.';
  }
  if(!staff&&a.guild===OLYMPUS_FOREVER_ID)officer.push(roundButton337(a,event.id,event.revision));
  if(mayAssign)officer.push(button('Assignments & waitlist',cid(a,'assign',event)));
  if(staff)officer.push(button('One reminder…',cid(a,'remind',event)));
  if(communityFeatures(env).has('attendance')&&(staff||manager?.delegated||
     (event.status==='scheduled'&&event.starts_at<=now()&&a.guild===OLYMPUS_FOREVER_ID&&await assistant373(env,a.id,event.id))))
    officer.push(button('Record attendance',cid(a,'attend',event)),button('Lock attendance…',cid(a,'lock',event)));
  if(staff&&mayAssign&&!manager?.delegated&&a.guild===OLYMPUS_FOREVER_ID)officer.push(seriesButton336(a,event.id,event.revision));
  if(officer.length)components.push(row(...officer));
  if(manager){
   const edits=[button('Edit event…',cid(a,'edit',event)),button('Cancel event…',cid(a,'cancel',event)),button('Announcement',cid(a,'announce',event))];
   if(a.guild===OLYMPUS_FOREVER_ID){
    edits.push(button('Signup deadline…',cid(a,'deadline',event)));
    if(!manager.delegated)edits.push(raidExportButton331(a,'guild',event.id));
   }
   components.push(row(...edits));
  }
  else {
   const actions:Button222[]=staff?[button('Announcement',cid(a,'announce',event))]:[];
   if(a.guild===OLYMPUS_FOREVER_ID&&event.own===1&&event.status==='scheduled'&&event.starts_at>now()&&
      creatorKind394(roles,event.guild_raid,event.community_event))actions.push(button('Edit event…',cid(a,'edit',event)));
   if(a.guild===OLYMPUS_FOREVER_ID&&await retainedRaidOrganizer331(env,a,event,6))actions.push(raidExportButton331(a,'guild',event.id));
   if(actions.length)components.push(row(...actions));
  }
  if(mayAssign&&a.guild===OLYMPUS_FOREVER_ID&&(event.signup_deadline??0)>now()&&event.signup_paused_at!==0){
   const toggle=event.signup_paused_at!=null?button('Reopen signups',cid(a,'resumesign',event),3):button('Close signups now',cid(a,'closesign',event),4);
   // A roster with pagination already uses all five rows. Its navigation row has space.
   const spare=components.find(r=>r.components[0]?.type===2&&r.components.length<5);
   if(spare)spare.components.push(toggle);else components.push(row(toggle));
  }
  const reviewHolds=mayAssign&&!manager?.delegated&&event.starts_at>now();
  const paired=a.guild===OLYMPUS_FOREVER_ID&&event.status==='scheduled'&&(event.signup_cutoff>now()||reviewHolds)&&
    await pairedDate391(env,event.id,event.starts_at,reviewHolds).catch(()=>false);
  if(paired){
   const transfer=transferButton392(a,event);
   const spare=components.find(r=>r.components[0]?.type===2&&r.components.length<5);
   if(spare)spare.components.push(transfer);
   else if(components.length<5)components.push(row(transfer));
  }else if(a.guild===OLYMPUS_FOREVER_ID&&event.own===1&&forumEnabled342(env)&&(mayAssign||await retainedRaidOrganizer331(env,a,event,6))){
   const forum=button('Signup post',cid(a,'forum',event));
   const spare=components.find(r=>r.components[0]?.type===2&&r.components.length<5);
   if(spare)spare.components.push(forum);else components.push(row(forum));
  }
  if(a.guild===OLYMPUS_FOREVER_ID){
    const op=button('Raid operations',cid(a,'raidops',event),1);
    const group=manager&&event.guild_raid===1&&event.status==='scheduled'&&event.starts_at>now()
      ?await groupButton423(env,a,event):null;
    if(manager&&p.action!=='roster'){
      // Start with the member controls and common organizer actions. Keep
      // publishing, pause, cancellation and other tools behind one explicit
      // button. Rebuild that menu from current authority on every interaction.
      const memberControls=new Set(memberRows.flatMap(r=>r.components));
      const controls=components.flatMap(r=>r.components).filter((b):b is Button222=>
        b.type===2&&!memberControls.has(b)&&!details.includes(b));
      const action=(b:Button222)=>b.custom_id?.split(':')[3];
      const manage=['manage','closesign','resumesign','setcutoff'].includes(p.action);
      if(manage){
        const tools=[...await crewButtons421(env,a,event),...(group?[group]:[]),...controls];
        const rows:HubRow222[]=[];
        for(let i=0;i<tools.length;i+=4)rows.push(row(...tools.slice(i,i+4)));
        rows.push(row(button('Event details',cid(a,'event',event)),button('View roster',cid(a,'roster',event)),button('Composition & history',cid(a,'overview',event)),op));
        return {content:note||undefined,embeds,components:rows};
      }
      const keep=controls.filter(b=>['assign','edit','forum','opsview'].includes(action(b)??''));
      const tools=button('Organizer tools',cid(a,'manage',event));
      // Roster & groups opens this private view from the signup post. Keep
      // secondary publishing controls in Organizer tools on a full row.
      // Ordinary event details lead to the same editor through View roster.
      if(group&&starter){
        const compact=keep.filter(b=>['assign','edit'].includes(action(b)??''));
        compact.splice(1,0,group);
        return {content:note||undefined,embeds,components:[...memberRows,row(...details),row(...compact,tools,op)]};
      }
      const actions=keep.length>3?[row(...keep),row(tools,op)]:[row(...keep,tools,op)];
      return {content:note||undefined,embeds,components:[...memberRows,row(...details),...actions]};
    }
    // Roster pages can include both pagination and a full officer row.
    // Preserve the edit and signup controls even on a saturated card.
    for(const extra of group?[group,op]:[op]){
      const slot=components.find(r=>r.components[0]?.type===2&&r.components.length<5);
      if(slot)slot.components.push(extra);
      else if(components.length<5)components.push(row(extra));
      else {
        const detailRow=components.find(r=>r.components.includes(details[0]!))!;
        // Hub and overview are still available through Event details.
        detailRow.components[extra===op?details.length-1:1]=extra;
      }
    }
  }
 }else{
  const options=events.slice(0,5).map(e=>({label:plainDiscordLabel280(e.title,80),value:e.id,description:pickLabel357(e)}));
  if(practice&&p.action==='hub'&&p.page===1)options.unshift({label:'PRACTICE · Repeat no-show warning',value:'practice',description:'Private sample raid · Decisions disabled'});
  if(options.length)components.push(row({type:3,custom_id:cid(a,'choose',undefined,p.page),placeholder:'Choose a raid or guild event',min_values:1,max_values:1,options}));
  const view=history?'history':'hub';
  const nav:Button222[]=[button('Find raid or ID…',cid(a,'find'),1),button(history?'Upcoming raids':'Raid history',cid(a,history?'hub':'history'))];
  if(p.page>1)nav.push(button('Previous events',cid(a,view,undefined,p.page-1)));
  if(events.length>5&&p.page<100)nav.push(button('More events',cid(a,view,undefined,p.page+1)));
  if(roles.scheduleRaid)nav.push(button(staff&&a.guild!==OLYMPUS_FOREVER_ID?'Schedule an event…':'Schedule a raid…',cid(a,'create'),1));
  const home=a.guild===OLYMPUS_FOREVER_ID&&p.action==='hub'&&p.page===1;
  if(home)nav.push(foreverNicknameButton392());
  components.push(row(...nav));
  components.push(row(teamHubButton(a),button('Raid preparation',cid(a,'prep')),...(communityFeatures(env).has('attendance')?[button('My attendance totals',cid(a,'mystats'))]:[]),
   ...(a.guild===OLYMPUS_FOREVER_ID?[button('Schedule conflicts',cid(a,'conflicts'))]:[]),...(staff?[extraRaidButton330(a)]:[])));
  if(a.guild===OLYMPUS_FOREVER_ID){
   const forum=foreverRaidForumLink332(a.guild,i.guild_id);
   components.push(row(availabilityButton331(a),walletButton339(a),raidExportButton331(a,'calendar'),...(staff?[seriesIndex336(a)]:[]),
     ...(forum?[{type:2 as const,style:5,label:'Forever #raid-signups',url:forum}]:[])));
   if(!history){
    const tools=raidTimeTools341(a);
    if(home){
     note='Please use your WoW character name as your server nickname in Olympus Forever.';
     // The private hub has two free buttons. Open the existing, actor-bound
     // transfer review, even if its date is beyond the first calendar page.
     const pending=await privateReminders392(env,a).catch(()=>[]);
     if(pending.length){
      const lines=pending.map((e,n)=>{
       const label='Review RSVP '+(n+1);
       tools.components.push(transferButton392(a,e,label));
       return '**'+label+'** · '+discordDate397(e.startsAt,'f')+' · '+safeDiscordText219(e.title,100)+' · '+e.choice;
      });
      note=['**Your Raid-Helper replies still need confirmation in Olympus.**',...lines,
        'Review each reply before adding it. Seats are offered separately.',note].join('\n');
     }
    }
    if(roles.scheduleRaid){
     const url='https://olympus.roachcouncil.com/?to=community%2Fraid-division';
     if(tools.components.length<5)tools.components.push({type:2,style:5,label:'Team voice rooms',url});
     else note+='\n[Manage team voice rooms]('+url+')';
    }
    components.push(tools);
   }
  }
 }
 if(p.action==='choose'){const id=eventId219(selected(i));return raidHub222(env,a,{...i,type:2,data:{name:'raid',options:[{type:3,name:'find',value:id}]}});}
 return {content:note||undefined,embeds,components};
}
export function assertHubRows222(rows:HubRow222[]){
 if(rows.length>5)throw Error('Too many control rows.');
 for(const r of rows){if(r.type!==1||!r.components.length||r.components.length>5)throw Error('Invalid control row.');for(const c of r.components){
  if((c.custom_id?.length??0)>100)throw Error('Control ID too long.');
  if(c.type===2){if(c.label.length>80)throw Error('Control label too long.');}
  else {
   // The two private past-raid menus alone allow more than one selection.
   const multi=c.type===3&&/^r222:\d+:\d+:U[CS]:/.test(c.custom_id);
   const max=multi?Math.min(c.options?.length??0,c.custom_id.split(':')[3]==='US'?12:25):1;
   if(r.components.length!==1||c.placeholder.length>150||c.min_values!==1||
      !Number.isInteger(c.max_values)||c.max_values<1||c.max_values>max||
      (c.type===3&&(!c.options?.length||c.options.length>25||
       c.options.some(o=>o.label.length>100||o.value.length>100||(o.description?.length??0)>100))))
     throw Error('Invalid selection menu.');
  }
 }}
}
