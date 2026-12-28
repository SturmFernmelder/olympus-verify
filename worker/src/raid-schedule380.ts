/** A private, signed Discord draft. Only a successful confirmation reaches
 * the calendar writer. The preview lives in the ephemeral reply itself.
 * No draft text, interaction token or unconfirmed time is stored in D1. */
import type {Env} from './env';
import type {Interaction} from './discord';
import type {HubAnswer222,HubRow222} from './raid-hub222';
import type {GuildEmbed219} from './guild-utilities219';
import {now} from './db';
import {sign} from './site-core';
import {siteMemberLink} from './site-return';
import {OLYMPUS_FOREVER_ID,FOREVER_RAID_SIGNUPS,FOREVER_RAID_CHANNEL} from './forever-discord';
import {currentGuildActor219,guildCalendarRolesNow219,type GuildActor219} from './guild-command-authority219';
import {raidEditFence394} from './guild-roster-decisions307';
import {communityFeatures} from './community-context';
import {destination} from './community-event-delivery';
import {parseField,timeOf,EVENT_LIMITS} from './community-events';
import {secondsToIso} from './community-time';
import {calendarStartUtc219,createCalendar219,readCalendar219,type CalendarEvent219} from './guild-calendar219';
import {editGuildRaid330} from './raid-event-edit330';
import {effective348,saveRaidZone380} from './raid-preferences348';
import {raidDetail381} from './raid-cards381';
import {canDelegate381,approvedPosting381,checkLeader381,meetingChannels381,STAFF_PREVIEW381} from './raid-meta381';
import {calendar381} from './raid-date381';
import {palette357,raidIcon357,raidTheme357} from './raid-theme357';
import {canonicalZone316} from './raid-team-times316';
import {serverTime394} from './raid-server-time394';
import {zoneList380,findZones380,localLabel380,localChoices380} from './raid-zones380';

interface Scope {until:number;id:string;revision:number}
type Action='zp'|'zv'|'zs'|'zr'|'za'|'zu'|'zd'|'zf'|'zc'|'zx'|'zt'|'zy'|'zh'|'zm'|'zl'|'zk'|'zn'|'zg'|'zq'|'zo';
type DraftFields=NonNullable<GuildEmbed219['fields']>;
const draftFields=(card:GuildEmbed219)=>card.fields!.filter(f=>f.name!=='Time zone'&&f.name!=='Search');
const extraFields=(fields:DraftFields)=>fields.filter(f=>['From','Raid leader','Meeting room','Posting channel','Role targets'].includes(f.name));
const modalProof=(zone:string,extras:DraftFields)=>extras.length?[zone,extras.map(f=>[f.name,f.value])]:zone;
const expired=()=>Error('This private draft expired or changed. Reopen /raid hub.');
const deny=()=>Error('Your scheduling access or the event changed. Check the current raid hub.');
const row=(...components:HubRow222['components']):HubRow222=>({type:1,components});
const button=(label:string,custom_id:string,style=2)=>({type:2 as const,label,custom_id,style});
const zoneTag=(zone:string)=>zone.startsWith('Etc/GMT')?'UTC'+(zone[7]==='+'?'-':'+')+zone.slice(8)+' · '+zone:zone;
const escapeText=(s:string)=>s.replace(/[\\@*_~|<>\[\]\x60]/g,'\\$&');
const restoreText=(s:string)=>s.replace(/\\(.)/g,'$1');
const editStart=(e:CalendarEvent219,zone:string)=>e.starts_at%60?secondsToIso(e.starts_at):localLabel380(e.starts_at,zone);
export const isSchedule380=(i:Interaction)=>(i.type===3||i.type===5)&&/^r222:\d+:\d+:z[a-z]:/.test(i.data?.custom_id??'');

function lifetime(a:GuildActor219,until:number){
  if(a.guild!==OLYMPUS_FOREVER_ID||!Number.isSafeInteger(until)||until<=now()||until>a.deadline)throw expired();
}

async function authorize(env:Env,a:GuildActor219,s:Scope) {
  lifetime(a,s.until);
  if(!communityFeatures(env).has('events'))throw Error('The guild calendar is switched off.');
  let event:CalendarEvent219|undefined;
  if(s.revision){
    event=(await readCalendar219(env,a,s.id))[0];
    if(!event||event.revision!==s.revision||!await raidEditFence394(env,a,event))throw deny();
  }else if(!(await guildCalendarRolesNow219(env,a.id,a.guild)).scheduleRaid)throw deny();
  if(!await currentGuildActor219(env,a))throw deny();
  lifetime(a,s.until);
  return event;
}

// Keep the existing actor + expiry prefix for the private interaction updater.
// 132-bit MAC, <=99 chars even with a 20-digit user and 9-digit revision.
async function control(env:Env,a:GuildActor219,s:Scope,action:Action,n:number,extra:unknown) {
  lifetime(a,s.until);
  const prefix=['r222',a.id,s.until,action,s.id,s.revision,n].join(':');
  const proof=JSON.stringify([a.guild,a.birth,a.version,a.generation,a.verification,prefix,extra]);
  const id=prefix+':'+(await sign(env.COOKIE_SECRET,'raid-draft380',proof)).slice(0,22);
  if(id.length>100)throw expired();
  return id;
}

function parse(a:GuildActor219,i:Interaction){
  const m=/^r222:(\d{17,20}):(\d{10}):(z[a-z]):(-|[\w-]{22}):(\d{1,9}):(\d{1,3}):([\w-]{22})$/.exec(i.data?.custom_id??'');
  if(!m||m[1]!==a.id||i.guild_id!==a.guild||i.type===3&&(!((i.message?.flags??0)&64)||
    !i.channel_id||i.channel_id!==i.message?.channel_id||i.data?.component_type!==(m[3]==='zl'?5:['zv','zy','zh','zm','zk','zn'].includes(m[3])?3:2)))throw expired();
  const s={until:+m[2],id:m[4],revision:+m[5]};
  lifetime(a,s.until);
  return {s,action:m[3] as Action,n:+m[6]};
}
async function verify(env:Env,a:GuildActor219,i:Interaction,extra:unknown){
  const {s,action,n}=parse(a,i);
  const expected=await control(env,a,s,action,n,extra),actual=i.data!.custom_id!;
  let diff=expected.length^actual.length;
  for(let j=0;j<expected.length;j++)diff|=expected.charCodeAt(j)^actual.charCodeAt(j);
  if(diff)throw expired();
}

function privateCard(i:Interaction):GuildEmbed219{
  const embeds=(i.message as {embeds?:GuildEmbed219[]}|undefined)?.embeds;
  if(!Array.isArray(embeds)||embeds.length!==1||!Array.isArray(embeds[0]?.fields))throw expired();
  return embeds[0];
}
// Ignore provider-added metadata and proxies. Every displayed field and the
// UTC second behind each confirmation are authenticated before the write.
function snapshot(e:GuildEmbed219){
  return [e.title,e.description,e.fields?.map(f=>[f.name,f.value])];
}
function form(i:Interaction,keys:string[]):Record<string,string>{
  const rows=i.data?.components,out:Record<string,string>={};
  if(!Array.isArray(rows)||rows.length!==keys.length)throw expired();
  for(const r of rows){
    const f=r.components?.[0],key=f?.custom_id;
    if(r.type!==1||r.components?.length!==1||f?.type!==4||!key||!keys.includes(key)||
      Object.hasOwn(out,key)||typeof f.value!=='string'||f.value.length>500)throw expired();
    out[key]=f.value.trim();
  }
  return out;
}

async function defaultZone(env:Env,a:GuildActor219){
  const zone=(await effective348(env,a)).zone;
  return zoneList380().includes(zone)?zone:canonicalZone316(zone);
}

export async function beginRaid380(env:Env,a:GuildActor219,until=a.deadline,event?:Pick<CalendarEvent219,'id'|'revision'>):Promise<HubAnswer222>{
  const scope={until,id:event?.id??'-',revision:event?.revision??0};
  await authorize(env,a,scope);
  return picker(env,a,scope,await defaultZone(env,a));
}

async function picker(env:Env,a:GuildActor219,s:Scope,zone:string,query='',page=0,note='',draft:DraftFields=[]):Promise<HubAnswer222>{
  const zones=findZones380(query),count=Math.max(1,Math.ceil(zones.length/25)),index=zoneList380().indexOf(zone);
  if(page<0||page>=count)throw expired();
  const fields=[{name:'Time zone',value:zone},...(query?[{name:'Search',value:escapeText(query)}]:[]),...draft];
  const card:GuildEmbed219={...raidTheme357(raidIcon357()),color:palette357.gold,
    title:s.revision?'Edit a raid · local time':'Schedule a raid · local time',
    description:(index<0?'Choose a supported time zone below.':'**'+zoneTag(zone)+'** · '+localLabel380(now(),zone)+' now\nUse this zone once or save it for future raids.')+
      '\n'+(zones.length?zones.length+' zones · Page '+(page+1)+' of '+count:'No matching zones. Search for a city such as Chicago or London.')+
      '\nDraft expires <t:'+s.until+':R>.',fields};
  const parts:HubRow222[]=[],nav:HubRow222['components']=[];
  const list=(action:Action,n:number)=>control(env,a,s,action,n,snapshot(card));
  if(zones.length)parts.push(row({type:3,custom_id:await list('zv',page),placeholder:'Choose a time zone',min_values:1,max_values:1,
    options:zones.slice(page*25,page*25+25).map(value=>({label:zoneTag(value),value}))}));
  if(page>0)nav.push(button('Previous',await list('zp',page-1)));
  if(page+1<count)nav.push(button('Next',await list('zp',page+1)));
  nav.push(button('Search zones…',await list('zs',index<0?999:index)));
  if(query)nav.push(button('Show all',await list('za',0)));
  parts.push(row(...nav));
  if(index>=0)parts.push(row(button('Pick date & time',await list('zt',999),1),
    button('Use zone · type time…',await list('zu',index)),button('Save zone',await list('zf',index))));
  return {content:note||undefined,embeds:[card],components:parts};
}

function selection(i:Interaction){
  const values=i.data?.values;
  if(!Array.isArray(values)||values.length!==1||typeof values[0]!=='string')throw expired();
  return values[0];
}
async function pickDate(env:Env,a:GuildActor219,s:Scope,zone:string,draft:DraftFields,page:number,action:Action,i:Interaction){
  const event=s.revision?await authorize(env,a,s):undefined;
  const at=now(),limit=(event?.created_at??at)+EVENT_LIMITS.horizonDays*86400;
  const prior=draft.find(f=>f.name==='Local start')?.value??(event&&localLabel380(event.starts_at,zone));
  const menu=calendar381(at,zone,limit,prior,page);
  let {date,hour,minute}=menu;
  if(action!=='zt'){
    const v=selection(i),options=action==='zy'?menu.dates:action==='zh'?menu.hours:menu.minutes;
    if(!options.some(o=>o.value===v))throw expired();
    if(action==='zy')date=v;
    if(action==='zh')hour=v;
    if(action==='zm')minute=v;
  }
  const wall=date+' '+hour+':'+minute,choices=localChoices380(wall,zone);
  const valid=choices.filter(t=>allowed(t,event)),index=zoneList380().indexOf(zone);
  if(index<0)throw expired();
  const card:GuildEmbed219={...raidTheme357(raidIcon357()),title:'Pick a local date and time',color:palette357.gold,
    description:'**'+wall+'** · '+zoneTag(zone)+'\n'+(!choices.length?'The clock skips this time. Choose a different hour.':
      !valid.length?'Choose a future start inside the scheduling window.':
      (choices.length>1?'Repeated hour. Choose an occurrence in review.\n':'Your Discord time · ')+valid.map(t=>'<t:'+t+':F> · Server '+serverTime394(t)).join(' or '))+
      '\nDates '+(menu.page+1)+' of '+menu.pages+' · Draft expires <t:'+s.until+':R>.',
    fields:[{name:'Time zone',value:zone},{name:'Local start',value:wall},...draft.filter(f=>f.name!=='Local start')]};
  const id=(action:Action,n=menu.page)=>control(env,a,s,action,n,snapshot(card));
  const select=async(action:Action,placeholder:string,options:typeof menu.dates)=>row({
    type:3,custom_id:await id(action),placeholder,min_values:1,max_values:1,options});
  const nav:HubRow222['components']=[];
  if(menu.page>0)nav.push(button('Earlier dates',await id('zt',menu.page-1)));
  if(menu.page+1<menu.pages)nav.push(button('Later dates',await id('zt',menu.page+1)));
  nav.push(button('Change zone',await id('zx',0)));
  if(valid.length)nav.push(button('Add raid details…',await id('zu',index),1));
  return {embeds:[card],components:[await select('zy','Date · '+date,menu.dates),await select('zh','Hour · '+hour,menu.hours),
    await select('zm','Minute · :'+minute,menu.minutes),row(...nav)]};
}

// Forms must be the initial interaction response. The original lifetime and
// zone survive the modal, even if someone changes a preference in another tab.
export async function scheduleModal380(env:Env,i:Interaction,a:GuildActor219){
  if(i.type!==3||!isSchedule380(i))return null;
  const {s,action,n}=parse(a,i);
  if(action!=='zs'&&action!=='zu'&&action!=='zg')return null;
  const card=privateCard(i);
  await verify(env,a,i,snapshot(card));
  const zone=card.fields![0].value;
  const field=(custom_id:string,label:string,max_length:number,required=true,value?:string,placeholder?:string)=>
    ({type:1,components:[{type:4,custom_id,label,style:max_length>100?2:1,max_length,required,...(value?{value}:{}),...(placeholder?{placeholder}:{})}]});
  const draft=draftFields(card);
  if(action==='zg'){
    if(s.revision)throw expired();
    const targets=settings381(card).roleTargets;
    return {type:9,data:{title:'Target counts for this raid',custom_id:await control(env,a,s,'zq',0,snapshot(card)),
      components:[field('tank','Tanks',3,false,String(targets?.tank??0)),
        field('healer','Healers',3,false,String(targets?.healer??0)),
        field('damage','Damage dealers',3,false,String(targets?.damage??0))]}};
  }
  if(action==='zs')return {type:9,data:{title:'Search time zones',custom_id:await control(env,a,s,'zr',n,[n===999?'':zone,draft.map(f=>[f.name,f.value])]),
    components:[field('query','City, region or zone',80,true,undefined,'Chicago, Europe or UTC+5')]}};
  if(zoneList380()[n]!==zone)throw expired();
  // The actor has just been authenticated by handleGuildCommand219. Reading an
  // existing raid for prefill requires the original revision and manager.
  const e=s.revision?await authorize(env,a,s):undefined;
  const value=(name:string)=>draft.find(f=>f.name===name)?.value;
  const seats=value('Seats'),start=value('Local start');
  return {type:9,data:{title:((e?'Edit · ':'Raid · ')+zone).slice(0,45),custom_id:await control(env,a,s,'zd',n,modalProof(zone,extraFields(draft))),
    components:[
      field('title','Raid title',80,true,value('Raid title')?restoreText(value('Raid title')!):e?.title),
      field('starts','Local start · YYYY-MM-DD and time',40,true,start??(e&&editStart(e,zone)),'2027-01-08 8:00 PM or 2027-01-08 20:00'),
      field('minutes','Duration in minutes (15–720)',3,true,value('Minutes')??(e&&String(e.duration_min))),
      ...(e?[]:[field('capacity','Roster seats (1–100)',3,true,seats==='Uncapped'?undefined:seats)]),
      field('details','Public notes (Discord Events and posts)',500,!e,value('Raid title')?restoreText(value('Preparation notes')??''):e?.details)
    ]}};
}

function input(fields:Record<string,unknown>,event?:CalendarEvent219){
  const {minutes,capacity}=fields,at=now();
  let title:string,details:string;
  try{
    title=parseField('title',fields.title,at) as string;
    details=parseField('details',fields.details??'',at) as string;
  }catch{throw Error('Check the raid title (1–80 characters) and preparation notes (up to 500).');}
  if(!/^\d{2,3}$/.test(String(minutes))||Number(minutes)<15||Number(minutes)>720)
    throw Error('Enter a duration of 15–720 whole minutes.');
  const seats=event?event.capacity:capacity==null||capacity===''?null:Number(capacity);
  if(!event&&seats!==null&&(!/^\d{1,3}$/.test(String(capacity))||seats<1||seats>100))
    throw Error('Choose 1–100 roster seats.');
  return {title,details,minutes:Number(minutes),capacity:seats};
}

function instants(starts:unknown,zone:string){
  if(typeof starts!=='string'||starts.length>40)throw Error('Enter the local date and time.');
  try{
    if(/(Z|[+-]\d\d:\d\d)$/.test(starts))return [timeOf(calendarStartUtc219(starts),'invalid_starts_at')];
    return localChoices380(starts,zone);
  }catch{throw Error('Enter a valid local start such as 2027-01-08 20:00 or 2027-01-08 8:00 PM.');}
}
function allowed(at:number,event?:CalendarEvent219){
  return at>now()&&at<=(event?.created_at??now())+EVENT_LIMITS.horizonDays*86400;
}
const dateError=()=>Error('Choose a future start within 366 days of creating the raid.');

interface Settings381 {
  source381:'/raid hub'|'/raid schedule'|'/raid create'|'/event schedule'|'/event create';
  leaderId?:string;
  channelId?:string;
  postId?:string;
  roleTargets?:{tank:number;healer:number;damage:number};
}
function origin381(i:Interaction):Settings381['source381']{
  if(i.type!==2)return '/raid hub';
  const create=i.data?.options?.find(o=>o.type===1)?.name==='create';
  if(i.data?.name==='event')return create?'/event create':'/event schedule';
  return create?'/raid create':'/raid schedule';
}
function settings381(card:GuildEmbed219):Settings381 {
  const v=(name:string)=>card.fields!.find(f=>f.name===name)?.value;
  const source381=v('From')??'/raid hub';
  if(source381!=='/raid hub'&&source381!=='/raid schedule'&&source381!=='/event create'&&source381!=='/raid create'&&source381!=='/event schedule')throw expired();
  const leader=v('Raid leader'),room=v('Meeting room'),targets=v('Role targets');
  const leaderId=/^<@(\d{17,20})>$/.exec(leader??'')?.[1],channelId=/^<#(\d{17,20})>$/.exec(room??'')?.[1];
  const postId=/^<#(\d{17,20})>$/.exec(v('Posting channel')??'')?.[1];
  if(v('Posting channel')&&!postId)throw expired();
  const counts=/^(\d+) tanks · (\d+) healers · (\d+) damage$/.exec(targets??'');
  if(leader&&leader!=='Organizer'&&!leaderId||room&&room!=='No room'&&!channelId||targets&&targets!=='Any mix'&&!counts)throw expired();
  return {source381,leaderId,channelId,postId:postId===FOREVER_RAID_SIGNUPS?undefined:postId,
    roleTargets:counts?{tank:+counts[1],healer:+counts[2],damage:+counts[3]}:undefined};
}
function options381(data:Settings381):DraftFields{
  const {leaderId,channelId,roleTargets:t,source381}=data;
  return [{name:'Raid leader',value:leaderId?'<@'+leaderId+'>':'Organizer',inline:true},
    {name:'Meeting room',value:channelId?'<#'+channelId+'>':'No room',inline:true},
    {name:'Posting channel',value:'<#'+(data.postId??FOREVER_RAID_SIGNUPS)+'>',inline:true},
    {name:'Role targets',value:t?t.tank+' tanks · '+t.healer+' healers · '+t.damage+' damage':'Any mix',inline:true},
    {name:'From',value:source381,inline:true}];
}
type Channels381={rooms:readonly {id:string;name:string}[];destinations:readonly {id:string;name:string}[]};
async function channels381(env:Env,a:GuildActor219):Promise<Channels381>{
  const [rooms,destinations]=await Promise.all([meetingChannels381(env,a.id).catch(()=>[]),approvedPosting381(env,a.id).catch(()=>[])]);
  return {rooms,destinations};
}
const menuStamp381=(card:GuildEmbed219,action:Action,channels:Channels381)=>
  [snapshot(card),(action==='zk'?channels.rooms:channels.destinations).map(c=>c.id).sort()];
function fits381(data:Settings381,capacity:number|null){
  const t=data.roleTargets;
  return !t||t.tank+t.healer+t.damage<=(capacity??100);
}
// Keep the two editors in sync. Only flag a single, explicit English
// date outside the event in every time zone (UTC−12 through UTC+14).
function writtenDate388(text:string, start:number, end:number) {
  const dates = [...text.matchAll(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?[ \t]+(0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?\b(?:,?[ \t]+(20\d{2})\b)?/gi)];
  if (dates.length !== 1) return "";
  const m = dates[0], after = text.slice((m.index ?? 0) + m[0].length);
  // Skip ranges, clock times and raid sizes such as “Jan 10-man”.
  if (/^(?:[:./]\d|%|[ \t]*(?:[-–—/]|to\b|through\b)[ \t]*(?:man\b|\d{1,2}\b(?!:|\s*[ap]m\b)))/i.test(after)) return "";
  const month = "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(m[1].slice(0,3).toLowerCase()) / 3;
  for (let day = Math.floor((start - 12*3600)/86400); day <= Math.floor((end + 14*3600)/86400); day++) {
    const d = new Date(day * 86400000);
    if (d.getUTCMonth() === month && d.getUTCDate() === Number(m[2]) && (!m[3] || d.getUTCFullYear() === Number(m[3]))) return "";
  }
  return m[0];
}

export async function previewRaid380(env:Env,a:GuildActor219,i:Interaction,fields:Record<string,unknown>,zone?:string):Promise<HubAnswer222>{
  return preview(env,a,i,fields,zone??await defaultZone(env,a),{until:a.deadline,id:'-',revision:0});
}
const publication417='Public raids open a signup thread in #raid-signups, appear on Olympus and in Discord Events, and alert everyone once in #raid-announcements.';
async function preview(env:Env,a:GuildActor219,i:Interaction,fields:Record<string,unknown>,zone:string,source:Scope,extra:DraftFields=[]):Promise<HubAnswer222>{
  if(i.guild_id!==a.guild||![2,5].includes(i.type)||!/^[1-9]\d{16,19}$/.test(i.id))throw expired();
  // A corrected zone reuses the draft's identity, even across new modal submits.
  const id=source.id==='-'?(await sign(env.COOKIE_SECRET,'raid-id380',JSON.stringify([a.guild,a.id,i.id]))).slice(0,22):source.id;
  const scope={...source,id};
  const e=await authorize(env,a,scope);
  zone=canonicalZone316(zone);
  const choices=instants(fields.starts,zone);
  const v=input(fields,e),fold=choices.length>1;
  const options=e?[]:extra.length?extra:options381({source381:origin381(i)});
  const details=[{name:'Minutes',value:String(v.minutes),inline:true},
    {name:'Seats',value:String(v.capacity??'Uncapped'),inline:true},
    ...(v.details?[{name:'Preparation notes',value:escapeText(v.details)}]:[]),...options];
  const title={name:'Raid title',value:escapeText(v.title)};
  if(!e&&(!v.capacity||!v.details.trim())){
    const start=choices.length===1?localLabel380(choices[0],zone):String(fields.starts);
    return picker(env,a,scope,zone,'',0,'Add roster seats and public raid notes before confirming. Choose Use zone to finish the form.',
      [title,{name:'Local start',value:start,inline:true},...details]);
  }
  if(!choices.some(at=>allowed(at,e))){
    const reason=!choices.length?'The clocks skip that time in '+zone+'.':dateError().message;
    if(/(Z|[+-]\d\d:\d\d)$/.test(String(fields.starts)))throw dateError();
    return picker(env,a,scope,zone,'',0,reason+' Check your zone, then choose Use zone to edit the date and time.',
      [title,{name:'Local start',value:String(fields.starts),inline:true},...details]);
  }
  const time=choices.map((at,j)=>(fold?(j?'**Later**':'**Earlier**')+' · ':'')+'<t:'+at+':F> · '+
    'Server '+serverTime394(at)+' · '+secondsToIso(at).slice(0,19).replace('T',' ')+' UTC'+(allowed(at,e)?'':' · unavailable')).join('\n');
  const card:GuildEmbed219={...raidTheme357(raidIcon357(v.title)),color:palette357.gold,
    title:e?'Review changes to your raid':'Review your raid',
    description:(fold?'This hour repeats. Choose which occurrence to schedule.\n':'Discord shows the start in each viewer’s time zone.\n')+
      time+'\n'+(e?'Editing cancels any scheduled one-hour reminder.':publication417+' Staff previews, pilots and tests skip public delivery.'),
    footer:{text:'Confirm only after checking the date, time zone and roster size.'},
    fields:[title,
      {name:'Local start',value:localLabel380(choices[0],zone)+(choices[0]%60?':'+secondsToIso(choices[0]).slice(17,19):''),inline:true},
      {name:'Time zone',value:zone,inline:true},
      ...details]};
  const end=choices[choices.length-1]+v.minutes*60;
  const conflict=writtenDate388(v.title,choices[0],end)||writtenDate388(v.details,choices[0],end);
  if(conflict)card.description+='\n⚠️ “'+conflict+'” falls outside the scheduled date. Check the date before confirming.';
  if(e?.guild_raid&&choices.some(t=>t!==e.starts_at))
    card.description+='\nChanging the start keeps all replies. For public raids, Olympus mentions previous Yes, Tentative and No respondents, including standby, in #raid-announcements to ask for a new RSVP. The post omits their answers and skips hidden signups and players declined by officers.';
  if(e&&(choices.some(t=>t!==e.starts_at)||v.minutes!==e.duration_min))
    card.description+='\nCheck any times in the title and preparation notes. They stay as written.';
  card.description+='\nFor public raids, everyone in Olympus Forever can see the creator’s Discord display name and full preparation notes in Discord Events, announcements and signup posts. Leave private information out.';
  if(!e)card.description+='\nOnly organizers can appoint a second leader. Both keep organizer controls for this raid.';
  card.description+='\nDraft expires <t:'+scope.until+':R>.';
  return review381(env,a,scope,card,e);
}

async function review381(env:Env,a:GuildActor219,scope:Scope,card:GuildEmbed219,e?:CalendarEvent219,
  channels?:Channels381,note=''):Promise<HubAnswer222>{
  const choices=[...(card.description??'').matchAll(/<t:(\d+):F>/g)].map(match=>+match[1]),fold=choices.length>1;
  const capacity=card.fields!.find(f=>f.name==='Seats')!.value;
  const fits=fits381(settings381(card),capacity==='Uncapped'?null:Number(capacity));
  const buttons:HubRow222['components']=[];
  for(const [j,at] of choices.entries()){
    if(fits&&allowed(at,e))buttons.push(button(fold?(j?'Confirm later':'Confirm earlier'):(e?'Confirm edit':'Confirm raid'),
      await control(env,a,scope,'zc',j,[snapshot(card),at]),1));
  }
  if(!(choices[0]%60))buttons.push(button('Change zone',await control(env,a,scope,'zx',0,snapshot(card))));
  buttons.push(button('Cancel preview',['r222',a.id,scope.until,'hub','-',0,1].join(':')));
  const parts:HubRow222[]=[];
  if(!e){
    const current=channels??await channels381(env,a);
    const id=(action:Action)=>control(env,a,scope,action,0,action==='zk'||action==='zn'?menuStamp381(card,action,current):snapshot(card));
    parts.push(row({type:5,custom_id:await id('zl'),placeholder:'Choose a raid leader',min_values:1,max_values:1}));
    if(current.rooms.length)parts.push(row({type:3,custom_id:await id('zk'),placeholder:'Choose a voice room',min_values:1,max_values:1,
      options:current.rooms.map(c=>({label:c.name.slice(0,100),value:c.id}))}));
    if(current.destinations.length)parts.push(row({type:3,custom_id:await id('zn'),placeholder:'Choose a posting channel',min_values:1,max_values:1,
      options:current.destinations.map(c=>({label:c.name.slice(0,100),value:c.id}))}));
    parts.push(row(button('Role targets…',await id('zg')),button('Reset raid options',await id('zo'))));
    card.footer={text:(settings381(card).postId===STAFF_PREVIEW381?'#raid-leads preview selected. No public delivery.':'Confirm to schedule. Signups share one roster on Discord and Olympus.')+
      (!current.rooms.length?' No accessible rooms found.':'')};
  }
  parts.push(row(...buttons));
  return {content:note||(!fits?'Role targets exceed the roster size. Reduce them or reset raid options.':undefined),embeds:[card],components:parts};
}

async function adjust381(env:Env,a:GuildActor219,i:Interaction,s:Scope,action:Action,original:GuildEmbed219,menu?:Channels381):Promise<HubAnswer222>{
  if(s.revision||s.id==='-')throw expired();
  await authorize(env,a,s);
  const data=settings381(original),channels=menu??await channels381(env,a);
  let note='';
  if(action==='zl'){
    const person=selection(i);
    if(person===a.id)data.leaderId=undefined;
    else if(!await canDelegate381(env,a.id))note='Only an organizer can assign a second raid leader. You can still schedule this date.';
    else if(/^[1-9]\d{16,19}$/.test(person)&&await checkLeader381(env,person))data.leaderId=person;
    else note='That member could not be confirmed as a raid leader. Your previous selection is unchanged.';
  }else if(action==='zk'){
    const channel=selection(i);
    if(channels.rooms.some(c=>c.id===channel))data.channelId=channel;
    else note='That room is unavailable. Choose a current voice room.';
  }else if(action==='zn'){
    const channel=selection(i);
    if(channels.destinations.some(c=>c.id===channel))data.postId=channel;
    else note='That destination is unavailable. Choose a listed posting channel.';
  }else if(action==='zq'){
    const f=form(i,['tank','healer','damage']);
    if(!Object.values(f).every(v=>/^\d{0,3}$/.test(v)&&Number(v)<=100))note='Enter counts from 0 to 100. Your previous targets are unchanged.';
    else {
      const targets={tank:Number(f.tank),healer:Number(f.healer),damage:Number(f.damage)};
      data.roleTargets=targets.tank+targets.healer+targets.damage?targets:undefined;
    }
  }else if(action==='zo'){
    data.leaderId=data.channelId=data.postId=data.roleTargets=undefined;
  }else throw expired();
  const old=new Set(extraFields(original.fields!));
  const card:GuildEmbed219={...raidTheme357(raidIcon357(restoreText(original.fields![0].value))),color:palette357.gold,
    title:original.title,description:original.description,fields:[...original.fields!.filter(f=>!old.has(f)),...options381(data)]};
  return review381(env,a,s,card,undefined,channels,note);
}

async function confirm(env:Env,a:GuildActor219,i:Interaction,s:Scope,j:number){
  const card=privateCard(i);
  const at=Number([...(card.description??'').matchAll(/<t:(\d+):F>/g)][j]?.[1]);
  if(!Number.isSafeInteger(at))throw expired();
  await verify(env,a,i,[snapshot(card),at]);
  // Both calendar writers fetch current Discord authority and guard the D1
  // statement. Avoid a redundant second Discord lookup for the same click.
  const e=s.revision?(await readCalendar219(env,a,s.id))[0]:undefined;
  if(s.revision&&e?.revision!==s.revision)throw deny();
  if(!allowed(at,e))throw dateError();
  const f=card.fields!;
  const draft=input({title:restoreText(f[0].value),minutes:f[3].value,capacity:f[4].value==='Uncapped'?null:f[4].value,
    details:restoreText(f.find(field=>field.name==='Preparation notes')?.value??'')},e);
  if(String(draft.capacity??'Uncapped')!==f[4].value)throw expired();
  const starts=secondsToIso(at);
  let saved:CalendarEvent219,postId:string|undefined;
  if(e){
    if(!await editGuildRaid330(env,a,e,s.until,{...draft,starts,minutes:String(draft.minutes)}))
      throw Error('No change saved. Check the original raid and your current organizer access.');
    saved=(await readCalendar219(env,a,s.id,1,false,true))[0];
    if(!saved||saved.revision!==e.revision+1||saved.starts_at!==at)throw Error('The raid changed. Check /raid list before editing again.');
  }else {
    const options=settings381(card);
    if(!fits381(options,draft.capacity)||!card.description?.includes(publication417)||!draft.capacity||!draft.details.trim())throw expired();
    saved=await createCalendar219(env,a,{...draft,starts,...options},undefined,s);
    postId=options.postId??FOREVER_RAID_SIGNUPS;
  }
  // This control inspects the original receipt. Never re-enroll a timer here.
  const open=(label:string,action:string)=>button(label,['r222',a.id,a.deadline,action,saved.id,saved.revision,1].join(':'),1);
  const shortcut=postId===FOREVER_RAID_SIGNUPS?open('Signup post status','forum'):
    postId===STAFF_PREVIEW381?open('Preview for raid leads','leadpeek'):null;
  return {content:e?(e.guild_raid&&e.starts_at!==at?'Raid moved. Earlier replies are saved. Players need to RSVP again for the new time.':'Raid updated. Check any existing reminders.'):postId===STAFF_PREVIEW381?'Staff preview scheduled. Automatic announcements and Discord Events are off for this date.':'Raid scheduled on Olympus. '+publication417,
    embeds:[await raidDetail381(env,a,saved,siteMemberLink(destination(env)!.host,'community/calendar/'+saved.id))],
    components:[row(open('Open raid','event'),...(shortcut?[shortcut]:[]),
      button('Raid hub',['r222',a.id,a.deadline,'hub','-',0,1].join(':')))]};
}

export async function continueRaid380(env:Env,a:GuildActor219,i:Interaction):Promise<HubAnswer222>{
  const {s,action,n}=parse(a,i);
  if(i.type===5){
    const zone=zoneList380()[n];
    if(action==='zq'){
      const card=privateCard(i);
      await verify(env,a,i,snapshot(card));
      return adjust381(env,a,i,s,action,card);
    }
    if(action==='zr'){
      const draft=i.message?draftFields(privateCard(i)):[];
      await verify(env,a,i,[n===999?'':zone,draft.map(f=>[f.name,f.value])]);
      const query=form(i,['query']).query;
      if(!query||query.length>80||!/^[\p{L}\p{M}\d _+.\-'/]+$/u.test(query))throw Error('Search for a city or region, such as Chicago or Europe.');
      return picker(env,a,s,zone??await defaultZone(env,a),query,0,'',draft);
    }
    if(action!=='zd'||!zone)throw expired();
    const extra=i.message?extraFields(privateCard(i).fields!):[];
    await verify(env,a,i,modalProof(zone,extra));
    const fields=form(i,['title','starts','minutes',...(s.revision?[]:['capacity']),'details']);
    return preview(env,a,i,fields,zone,s,extra);
  }
  if(i.type!==3)throw expired();
  if(action==='zc')return confirm(env,a,i,s,n);
  const card=privateCard(i);
  if(action==='zk'||action==='zn'){
    const menu=await channels381(env,a);
    await verify(env,a,i,menuStamp381(card,action,menu));
    return adjust381(env,a,i,s,action,card,menu);
  }
  await verify(env,a,i,snapshot(card));
  if(action==='zl'||action==='zo')return adjust381(env,a,i,s,action,card);
  const zone=card.fields!.find(f=>f.name==='Time zone')!.value;
  const query=restoreText(card.fields!.find(f=>f.name==='Search')?.value??''),draft=draftFields(card);
  if(action==='zt'||action==='zy'||action==='zh'||action==='zm')return pickDate(env,a,s,zone,draft,n,action,i);
  if(action==='zx')return picker(env,a,s,zone,'',0,'Choose a zone, then review the same local time there.',draft);
  if(action==='zp')return picker(env,a,s,zone,query,n,'',draft);
  if(action==='za')return picker(env,a,s,zone,'',0,'',draft);
  if(action==='zv'){
    const values=i.data?.values;
    if(!Array.isArray(values)||values.length!==1||!findZones380(query).slice(n*25,n*25+25).includes(values[0]))throw expired();
    return picker(env,a,s,values[0],query,n,'',draft);
  }
  if(action==='zf'&&zoneList380()[n]===zone){
    await authorize(env,a,s);
    const saved=await saveRaidZone380(env,a,zone,s.until);
    return picker(env,a,s,zone,'',0,saved?'Saved '+zone+' as your personal time zone.':'Could not confirm the saved time zone. Check your preferences.',draft);
  }
  throw expired();
}
