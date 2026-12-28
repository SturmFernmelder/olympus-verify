import {discordDate397} from './raid-server-time394';
import type {Env} from './env';
import type {Interaction} from './discord';
import {now} from './db';
import {DB_NOW,communityFeatures} from './community-context';
import {parseField} from './community-events';
import {eventParticipantSql226} from './guild-event-owner226';
import {createCalendar219,eventId219} from './guild-calendar219';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import type {HubAnswer222,HubRow222} from './raid-hub222';
import {safeDiscordText219} from './guild-utilities219';
import {checkedSeatPolicy335,parseSeatLimits335,seatPolicySql335,seatPolicyLabel335,type SeatPolicy335} from './raid-seat-policy335';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {effective348} from './raid-preferences348';
import {localChoices380} from './raid-zones380';

import {readForm338,parseForm338,formSql338,currentEmoji338,type Form338} from './raid-signup-form-data338';

const slots={progression:'Progression',farm:'Farm',pickup:'Pickup'} as const;
export type RaidTemplateSlot340=keyof typeof slots;
type Slot=RaidTemplateSlot340;
type NumericSettings={minutes:number;capacity:number|null;roleTargets:{tank:number;healer:number;damage:number}|null;seatPolicy?:SeatPolicy335;signupForm?:Form338};
type Saved={revision:number;settings:NumericSettings};
type Button=Extract<HubRow222['components'][number],{type:2}>;
const isSlot=(s:string):s is Slot=>Object.hasOwn(slots,s);
const key=(a:GuildActor219,s:Slot)=>'raid-signup-template330:'+a.guild+':'+s;
function id(a:GuildActor219,action:string,ref='-',rev=0){
 return ['r222',a.id,a.deadline,'x330',action,ref,rev.toString(36)].join(':');
}
const button=(label:string,custom_id:string,style=2):Button=>({type:2,label,style,custom_id});
const row=(...components:Button[]):HubRow222=>({type:1,components});
const home=(a:GuildActor219)=>row(button('Organizer tools',id(a,'home')),button('Raid hub',['r222',a.id,a.deadline,'hub','-',0,1].join(':')));
export const extraRaidButton330=(a:GuildActor219,slot?:Slot)=>button('Organizer tools',slot?id(a,'slot',slot):id(a,'home'),1);
export const copyRaidButton341=(a:GuildActor219,source:string,revision:number)=>button('Copy raid setup',id(a,'previewevent',source,revision));
export const isExtraRaid330=(i:Interaction)=>i.data?.custom_id?.split(':')[3]==='x330';
function parse(i:Interaction,a:GuildActor219){
 const p=/^r222:(\d{17,20}):(\d{10}):x330:([a-z]{2,16}):([A-Za-z0-9_-]{1,22}):([0-9a-z]{1,7})$/.exec(i.data?.custom_id??'');
 if(!p||p[1]!==a.id||Number(p[2])<=now()||Number(p[2])>a.deadline)throw Error('Open a fresh organizer panel.');
 return {action:p[3]!,ref:p[4]!,revision:parseInt(p[5]!,36)};
}
type Form={title:string;save:string;fields:[string,string,number,boolean][]};
const schedule:Form['fields']=[['title','New raid title',80,true],['starts','Start (ISO time with Z or UTC offset)',38,true],['details','Preparation notes (public in Discord Events)',500,true]];
const scheduleNotice='\nPublic raids share your name and notes in Discord Events, open one thread in #raid-signups and notify everyone once in #raid-announcements.';
const forms:Record<string,Form>={
 questionnaire:{title:'Optional questions and RSVP emoji',save:'saveform',fields:[['questions','Optional questions, one per line (up to 3)',137,false],['emoji','RSVP emoji, one choice=emoji per line',500,false]]},
 limits:{title:'Automatic seats and waitlist',save:'savelimits',fields:[['rules','Limits, CAPACITY ONLY, or OFF',500,true]]},
 edit:{title:'Save signup template',save:'saved',fields:[['minutes','Duration in minutes (15–720)',3,true],['capacity','Signup cap (1–100) or blank for no cap',3,false],
 ['tank','Tank slots (0–100)',3,true],['healer','Healer slots (0–100)',3,true],['damage','Damage slots (0–100)',3,true]]},
 use:{title:'Schedule from template',save:'created',fields:schedule},
 lookup:{title:'Copy a raid setup',save:'preview',fields:[['event','Guild event ID from /raid list or history',22,true]]},
 useevent:{title:'Schedule from raid setup',save:'copied',fields:schedule},
};
export function extraRaidModal330(i:Interaction,a:GuildActor219){
 if(i.type!==3)return null;
 const p=parse(i,a),form=forms[p.action];if(!form)return null;
 return {type:9,data:{title:form.title,custom_id:id(a,form.save,p.ref,p.revision),components:form.fields.map(([custom_id,label,max_length,required])=>
   ({type:1,components:[{type:4,custom_id,label,max_length,required,style:max_length>100?2:1,...(custom_id==='rules'?{placeholder:'role/healer=2, priest=3, priest/holy=1'}:{})}]}))}};
}
function values(i:Interaction,form:Form){
 const out:Record<string,string>={},rows=i.data?.components;
 if(i.type!==5||rows?.length!==form.fields.length)throw Error('Complete the current form.');
 for(const r of rows){
   const input=r.components?.[0],f=form.fields.find(v=>v[0]===input?.custom_id);
   if(!f||r.type!==1||r.components?.length!==1||input?.type!==4||typeof input.value!=='string'||input.value.length>f[2]||Object.hasOwn(out,f[0]))throw Error('Complete the current form.');
   out[f[0]]=input.value.trim();if(f[3]&&!out[f[0]])throw Error('Complete every required field.');
 }
 return out;
}
// Setup copies retain their own source revision and template policy. The zone
// displayed in the modal travels with the input even if preferences change.
const localSchedule:Form['fields']=[schedule[0]!,['starts','Local start · YYYY-MM-DD 8:00 PM or 20:00',38,true],
 ['zone','Time zone, e.g. America/Chicago',64,true],schedule[2]!];
function scheduleValues380(a:GuildActor219,i:Interaction,form:Form){
 if(a.guild!==OLYMPUS_FOREVER_ID||i.data?.components?.length===schedule.length)return values(i,form);
 const f=values(i,{...form,fields:localSchedule});
 const {zone,starts,...rest}=f;
 const occurrence=/\s+(first|second)$/i.exec(starts!)?.[1].toLowerCase();
 let times:number[];
 try{times=localChoices380(starts!.replace(/\s+(first|second)$/i,''),zone!);}
 catch{throw Error('Use a date and time such as 2026-12-22 8:00 PM and a city zone such as America/Chicago.');}
 if(!times.length)throw Error('The clocks skip that time. Reopen the setup and enter another time.');
 if(times.length===2&&!occurrence)throw Error('That time occurs twice. Reopen the setup and add “first” or “second” after the time.');
 if(times.length===1&&occurrence)throw Error('Use “first” or “second” only when the clock repeats an hour.');
 return {...rest,starts:new Date(times[occurrence==='second'?1:0]!*1000).toISOString().replace('.000Z','Z')};
}
function checked(settings:NumericSettings):NumericSettings{
 const minutes=parseField('durationMin',settings.minutes,now()) as number,capacity=parseField('capacity',settings.capacity,now()) as number|null,
 roleTargets=parseField('roleTargets',settings.roleTargets,now()) as NumericSettings['roleTargets'];
 if(capacity!==null&&roleTargets&&roleTargets.tank+roleTargets.healer+roleTargets.damage>capacity)throw Error('Requested role slots exceed the signup cap.');
 return {minutes,capacity,roleTargets,...(settings.signupForm?{signupForm:readForm338(settings.signupForm)}:{}),...(settings.seatPolicy?{seatPolicy:checkedSeatPolicy335(settings.seatPolicy)}:{})};
}
export async function commitRaidTemplate340(env:Env,a:GuildActor219,slot:Slot,saved:Awaited<ReturnType<typeof readRaidTemplate340>>,settings:NumericSettings){
 if(!isSlot(slot)||!await guildStaffNow219(env,a))throw Error('A current guild event organizer is required.');
 const next=JSON.stringify({revision:saved.revision+1,settings:checked(settings)});
 const stmt=saved.raw===null?env.DB.prepare('INSERT OR IGNORE INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())').bind(key(a,slot),next):
   env.DB.prepare('UPDATE site_settings SET value=?,updated_at=unixepoch() WHERE key=? AND value=?').bind(next,key(a,slot),saved.raw);
 const out=await guildActorBatch219(env,a,[stmt]);
 if(out[0]?.meta.changes!==1)throw Error('Another organizer changed this template. Open it again.');
}
function summary(s:NumericSettings){
 return s.minutes+' minutes · '+(s.capacity===null?'No signup cap':s.capacity+' places')+
   (s.roleTargets?' · '+s.roleTargets.tank+' tanks, '+s.roleTargets.healer+' healers, '+s.roleTargets.damage+' damage':' · No role targets')+
   (s.signupForm?'\nOptional questions: '+s.signupForm.questions.map(q=>safeDiscordText219(q,45)).join(' · ')+' · RSVP icons: '+Object.keys(s.signupForm.emoji).join(', '):'')+
   (s.seatPolicy?'\nAutomatic seats and waitlist: '+seatPolicyLabel335(s.seatPolicy):'\nSeat assignments are manual.');
}
export async function readRaidTemplate340(env:Env,a:GuildActor219,slot:Slot){
 const rows=await guildActorBatch219(env,a,[env.DB.prepare('SELECT value FROM site_settings WHERE key=?').bind(key(a,slot))]);
 const raw=(rows[0]!.results[0] as {value?:unknown}|undefined)?.value;
 if(raw===undefined)return {raw:null,revision:0,settings:null};
 if(typeof raw!=='string')throw Error('The saved template is unavailable.');
 const v=JSON.parse(raw) as Saved;
 if(!Number.isSafeInteger(v.revision)||v.revision<1||v.revision>=1e9)throw Error('The saved template is unavailable.');
 return {raw,revision:v.revision,settings:checked(v.settings)};
}
/** Fill the existing values so editing an icon cannot inadvertently clear the questions. */
export async function presetQuestionModal338(env:Env,i:Interaction,a:GuildActor219){
 if(i.type!==3||i.data?.component_type!==2||!isExtraRaid330(i))return null;
 const action=i.data.custom_id?.split(':')[4];
 if(a.guild===OLYMPUS_FOREVER_ID&&(action==='use'||action==='useevent')){
   if(i.guild_id!==a.guild||!validForeverInstall(env))throw Error('Open the current Forever organizer tools.');
   const modal=extraRaidModal330(i,a)!;
   const zone=(await effective348(env,a)).zone;
   modal.data.components=localSchedule.map(([custom_id,label,max_length,required])=>
     ({type:1,components:[{type:4,custom_id,label,max_length,required,style:max_length>100?2:1,...(custom_id==='zone'?{value:zone}:{})}]}));
   return modal;
 }
 if(action!=='questionnaire')return null;
 const p=parse(i,a);
 if(!isSlot(p.ref)||!validForeverInstall(env)||i.guild_id!==OLYMPUS_FOREVER_ID||a.guild!==i.guild_id||
    !communityFeatures(env).has('events')||!await guildStaffNow219(env,a))throw Error('Open a current Forever organizer template.');
 const slot=await readRaidTemplate340(env,a,p.ref);
 if(!slot.settings||p.revision!==slot.revision)throw Error('The template changed. Open it again.');
 const modal=extraRaidModal330(i,a);
 if(!modal)throw Error('Open the current signup template.');
 const form=slot.settings.signupForm;
 if(form){
   const current=[form.questions.join('\n'),Object.entries(form.emoji).map(([key,icon])=>key+'='+icon).join('\n')];
   for(const [n,group] of modal.data.components.entries())Object.assign(group.components[0]!,current[n]?{value:current[n]}:{});
 }
 return modal;
}
function integers(f:Record<string,string>){
 const n=(k:string)=>{const v=f[k];if(typeof v!=='string'||!/^\d{1,3}$/.test(v))throw Error('Use whole numbers for duration, capacity and role slots.');return Number(v);};
 return checked({minutes:n('minutes'),capacity:f.capacity?n('capacity'):null,roleTargets:{tank:n('tank'),healer:n('healer'),damage:n('damage')}});
}
export async function eventSettings(env:Env,a:GuildActor219,event:string){
 const rows=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT revision,title,duration_min AS minutes,capacity,role_targets,${seatPolicySql335('community_events.id')} AS policy,${formSql338('community_events.id')} AS form FROM community_events
   WHERE id=? AND op_id NOT LIKE 'team316:%' AND retain_until>${DB_NOW}`).bind(eventId219(event))]);
 const v=rows[0]!.results[0] as {minutes:number;capacity:number|null;role_targets:string|null;revision:number;title:string;policy:string|null;form:string|null}|undefined;
 if(!v)throw Error('Choose a retained guild event from /raid list or raid history.');
 const s=checked({minutes:v.minutes,capacity:v.capacity,roleTargets:v.role_targets?JSON.parse(v.role_targets):null,...(v.form?{signupForm:readForm338(JSON.parse(v.form))}:{}),...(v.policy?{seatPolicy:checkedSeatPolicy335(JSON.parse(v.policy))}:{})});
 return {settings:s,revision:v.revision,title:v.title};
}
export async function extraRaidHub330(env:Env,a:GuildActor219,i:Interaction):Promise<HubAnswer222>{
 const p=parse(i,a);
 if(!communityFeatures(env).has('events')||!await guildStaffNow219(env,a))throw Error('A current guild event organizer is required.');
 if(p.action==='home'&&i.type===3)return {content:'Choose a guild signup template, copy the settings of an existing raid, or open the attendance totals.',
  components:[row(...(Object.keys(slots) as Slot[]).map(s=>button(slots[s],id(a,'slot',s)))),
  row(button('Copy raid setup…',id(a,'lookup')),...(communityFeatures(env).has('attendance')?[button('Attendance totals',id(a,'stats'))]:[])),
  row(button('Raid hub',['r222',a.id,a.deadline,'hub','-',0,1].join(':')))]};
 if(p.action==='stats'&&i.type===3){
   if(!communityFeatures(env).has('attendance'))throw Error('Guild attendance is switched off.');
   const scope=`e.op_id NOT LIKE 'team316:%' AND e.status='scheduled' AND e.starts_at<=${DB_NOW} AND e.retain_until>${DB_NOW}`;
   const data=await guildActorBatch219(env,a,[env.DB.prepare('SELECT COUNT(*) n FROM community_events e WHERE '+scope),
    env.DB.prepare(`SELECT t.state,COUNT(*) n FROM community_event_attendance t JOIN community_events e ON e.id=t.event_id WHERE
      ${scope} AND ${eventParticipantSql226(env,'t.discord_id')} GROUP BY t.state ORDER BY t.state`)]);
   const total=(data[0]!.results[0] as {n:number}).n,recorded=(data[1]!.results as {state:string;n:number}[]).map(r=>r.state+' · '+r.n);
   return {content:'**Guild attendance totals**\n'+total+' retained guild events have started.\n'+(recorded.join('\n')||'No qualifying attendance records.')+
     '\nCounts cover recorded attendance only. Members without an entry are unrecorded.',components:[home(a)]};
 }
 if(p.action==='preview'||p.action==='previewevent'||p.action==='copied'){
   const direct=p.action==='previewevent',preview=p.action!=='copied';
   if(direct&&(i.type!==3||i.data?.component_type!==2||a.guild!==OLYMPUS_FOREVER_ID||i.guild_id!==a.guild||!validForeverInstall(env)))
     throw Error('Open a guild event in Olympus Forever.');
   const f:Record<string,string>=direct?{}:preview?values(i,forms.lookup!):scheduleValues380(a,i,forms.useevent!),source=p.action==='preview'?f.event!:p.ref;
   const v=await eventSettings(env,a,source);
   if((direct||!preview)&&v.revision!==p.revision)throw Error('The source event changed. Preview its setup again.');
   if(preview)return {content:'**Copy raid setup**\n'+safeDiscordText219(v.title,80)+'\n'+summary(v.settings)+
     '\nChoose a new title, start and notes. The new raid starts with empty signups and attendance. Signups close at the start. No series, reminders or announcements carry over.'+scheduleNotice,
     components:[row(button('Schedule with this setup…',id(a,'useevent',source,v.revision),1)),home(a)]};
   const event=await createCalendar219(env,a,{...f,...v.settings},{interaction:i.id,source:{event:source,revision:v.revision}});
   return {content:'Scheduled **'+safeDiscordText219(event.title,80)+'** · '+discordDate397(event.starts_at)+' · '+event.id,components:[home(a)]};
 }
 if(!isSlot(p.ref))throw Error('Choose one of the three guild template slots.');
 const saved=await readRaidTemplate340(env,a,p.ref);
 let note='';
 if(p.action==='saved'||p.action==='savelimits'||p.action==='saveform'){
   let settings:NumericSettings;
   if(p.action==='saveform'){
     if(!saved.settings||a.guild!==OLYMPUS_FOREVER_ID||i.guild_id!==a.guild||!validForeverInstall(env))throw Error('Open a saved Forever signup template first.');
     const f=values(i,forms.questionnaire!),form=parseForm338(f.questions!,f.emoji!);
     await currentEmoji338(env,form,true);
     settings={...saved.settings};
     if(form.questions.length||Object.keys(form.emoji).length)settings.signupForm=form;else delete settings.signupForm;
   }else if(p.action==='savelimits'){
     if(a.guild!==OLYMPUS_FOREVER_ID||i.guild_id!==a.guild||!validForeverInstall(env))throw Error('Open the organizer tools in Olympus Forever.');
     if(!saved.settings)throw Error('Save duration and capacity for this template first.');
     const rules=values(i,forms.limits!).rules!;
     const {seatPolicy:previousPolicy,...numeric}=saved.settings;
     settings=rules.toLowerCase()==='off'?numeric:{...numeric,seatPolicy:{slot:p.ref,version:saved.revision+1,limits:parseSeatLimits335(rules)}};
   }else{
     settings=integers(values(i,forms.edit!));
     if(saved.settings?.signupForm)settings.signupForm=saved.settings.signupForm;
     if(saved.settings?.seatPolicy)settings.seatPolicy={...saved.settings.seatPolicy,version:saved.revision+1};
   }
   if(saved.revision!==p.revision)throw Error('Another organizer changed this template. Open it again.');
   await commitRaidTemplate340(env,a,p.ref,saved,settings);
   saved.settings=settings;saved.revision++;note='Saved. ';
 }else if(p.action==='created'){
   if(!saved.settings||!saved.raw||saved.revision!==p.revision)throw Error('The template changed. Open it again.');
   const f=scheduleValues380(a,i,forms.use!),event=await createCalendar219(env,a,{...f,...saved.settings},{interaction:i.id,source:{slot:p.ref,value:saved.raw}});
   return {content:'Scheduled **'+safeDiscordText219(event.title,80)+'** · '+discordDate397(event.starts_at)+' · '+event.id,components:[home(a)]};
 }else if(p.action!=='slot'||i.type!==3)throw Error('Open the current organizer tools.');
 return {content:'**'+slots[p.ref]+' signup template**\n'+note+(saved.settings?summary(saved.settings)+scheduleNotice:'This slot is empty.'),
   components:[row(button('Configure template…',id(a,'edit',p.ref,saved.revision)),...(saved.settings?[...(a.guild===OLYMPUS_FOREVER_ID?[button('Automatic seat limits…',id(a,'limits',p.ref,saved.revision)),button('Questions & emoji…',id(a,'questionnaire',p.ref,saved.revision))]:[]),button('Schedule from template…',id(a,'use',p.ref,saved.revision),1)]:[])),home(a)]};
}
