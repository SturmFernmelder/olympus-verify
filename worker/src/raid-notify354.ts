/** Additional opt-in Forever defaults. This policy never authorizes access,
 * stops a withdrawal or creates an outbound message. */
import type {Env} from './env';
import {effective348} from './raid-preferences348';
import {raidWords355} from './raid-language355';
import {override355,roles355} from './raid-options355';
import {now} from './db';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {randomToken,qualifiesSql} from './community-context';
import {discordCommandOwner225} from './discord-command-owner225';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {OLYMPUS_FOREVER_ID as guild} from './forever-discord';
import {foreverMember343,snow343} from './raid-resources343-provider';
import {sign} from './site-core';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';
import type {CalendarEvent219} from './guild-calendar219';
import {eventParticipantSql226} from './guild-event-owner226';
const policyKey='raid-notification354:forever',preview='raid-tools343:notify-preview354';
const missing=()=>new OpsInput343('Reopen raid notifications and review the current settings.');
type Policy={roles:string[];alarms:number[];archive:number;trigger?:string;revision?:string};
const base:Policy={roles:[],alarms:[1440,60,15],archive:60};
// .403. This is an opt-in, adaptive calendar filter, not a channel broadcast.
// The nine older transferable settings keep their v1 meaning.
const triggerLabels=['Yes and tentative','Yes only','Accepted seats','Tanks','Healers','Damage dealers','Listed roles only','No adaptive alarms'];
const triggerLabel=(p:Policy)=>triggerLabels[roles355.indexOf(p.trigger??'reply')];
export const policyForm354:OpsForm343={title:'Review notification defaults',fields:[
 ['roles','Absence follow-up role IDs · up to 8',170,false],
 ['alarms','Calendar alerts in minutes · 1440,60,15',24,false],
 ['archive','Suggested archive delay in minutes',5,false]
]};
function parse(f:Record<string,string>):Policy{
 const parts=(s:string)=>s.split(/[,\s]+/).filter(Boolean);
 const roles=parts(f.roles??''),alerts=parts(f.alarms??''),delay=f.archive||'60';
 if(roles.length>8||roles.some(id=>!snow343(id)||id===guild)||new Set(roles).size!==roles.length)
   throw new OpsInput343('Use up to eight distinct Forever role IDs, separated by commas. Leave blank to disable follow-up.');
 if(alerts.length>4||alerts.some(v=>!/^[1-9]\d{0,4}$/.test(v)||Number(v)>10080)||new Set(alerts).size!==alerts.length||
   !/^(0|[1-9]\d{0,4})$/.test(delay)||Number(delay)>10080)
   throw new OpsInput343('Use up to four distinct alerts 1–10080 minutes before start and an archive suggestion 0–10080 minutes after the end.');
 if(f.trigger!==undefined&&!roles355.includes(f.trigger))throw missing();
 return {...(f.trigger&&f.trigger!=='reply'?{trigger:f.trigger}:{}),roles,alarms:alerts.length?alerts.map(Number).sort((a,b)=>b-a):base.alarms,archive:Number(delay)};
}
export {base as notificationDefaults354,parse as parseNotifications354};
export async function policy354(env:Env){
 const raw=await env.DB.prepare('SELECT value FROM site_settings WHERE key=?1 AND updated_by IS NULL').bind(policyKey).first<string>('value');
 if(!raw)return {policy:base,raw};
 const p=JSON.parse(raw);
 return {policy:parse({roles:p.roles.join(','),alarms:p.alarms.join(','),archive:String(p.archive),trigger:p.trigger}),raw};
}
export async function notifications354(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,f:Record<string,string>):Promise<OpsView343>{
 if(a.guild!==guild||!discordCommandOwner225(env,a.id,env.GUILD_ID)||!await guildStaffNow219(env,a))throw missing();
 const {policy,raw}=await policy354(env),title='Raid notification defaults';
 const lines=(p:Policy)=>['Absence follow-up roles · '+(p.roles.join(', ')||'off'),
   'New alert calendars · '+p.alarms.join(', ')+' minutes before each raid',
   'Adaptive calendars · '+triggerLabel(p)+(p.trigger==='roles'&&!p.roles.length?' (no roles selected)':''),
   'Suggested thread archive · '+p.archive+' minutes after raid end',
   'Members can always withdraw. Selected roles can be prompted for a private category. Adaptive calendars can follow a per-raid subset. Calendar alerts require personal opt-in. Archiving requires an organizer confirmation.'];
 const proof=(candidate:Policy,nonce:string,retain:number)=>sign(env.COOKIE_SECRET,'notify354',
   JSON.stringify([a.id,a.birth,a.generation,a.version,e.id,e.revision,raw,candidate,nonce,retain]));
 if(value==='view')return {title,lines:[...lines(policy),'Edit roles, alarms and archive timing together. Blanks restore these three defaults. Change the default adaptive audience separately. Individual raids can override it.'],
   copy:JSON.stringify({roles:policy.roles.join(','),alarms:policy.alarms.join(','),archive:String(policy.archive)}),
   form:true,actions:[{label:'Review clearing role list',value:'roles'},{label:'Review original alert times',value:'alerts'},{label:'Review full reset',value:'reset'},
     ...policy.roles.map(role=>({label:'Review removing role · '+role,value:'omit:'+role})),
     ...roles355.flatMap((role,i)=>role===(policy.trigger??'reply')||role==='roles'&&!policy.roles.length?[]:
       [{label:'Review audience · '+triggerLabels[i],value:'audience:'+role}]),
     {label:'Review short alerts · 30 and 10 minutes',value:'short'},
     {label:'Review early alerts · 2 days, 1 day, 2 hours',value:'early'},
     {label:'Review resetting alert times and audience',value:'alarmreset'}
   ]};
 const audience=value.startsWith('audience:')?value.slice(9):null;
 const remove=value.startsWith('omit:')?value.slice(5):null;
 if(audience!==null&&(!roles355.includes(audience)||audience==='roles'&&!policy.roles.length)||
    remove!==null&&!policy.roles.includes(remove))throw missing();
 if(audience!==null||remove!==null||['form','roles','alerts','reset','short','early','alarmreset'].includes(value)){
   const candidate:Policy=audience!==null?{...policy,trigger:audience}:remove!==null?{...policy,roles:policy.roles.filter(id=>id!==remove)}:
     value==='short'?{...policy,alarms:[30,10]}:value==='early'?{...policy,alarms:[2880,1440,120]}:
     value==='alarmreset'?{...policy,trigger:'reply',alarms:base.alarms}:
     value==='form'?parse({...f,trigger:policy.trigger??'reply'}):value==='roles'?{...policy,roles:[]}:value==='alerts'?{...policy,alarms:base.alarms}:base;
   const nonce=randomToken(),retain=now()+180;
   const data=JSON.stringify({candidate,nonce,retain,mac:await proof(candidate,nonce,retain)});
   await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at) VALUES(?1,?2,unixepoch())
      ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=unixepoch() WHERE site_settings.updated_by IS NULL`).bind(preview,data)]);
   return {title,lines:['Current settings',...lines(policy),'Proposed settings',...lines(candidate),'Adaptive subscribers see the change at their next calendar refresh. No messages will be sent.'],actions:[{label:'Confirm notification settings',value:'apply:'+nonce},{label:'Cancel',value:'view'}]};
 }
 const v=await env.DB.prepare('SELECT value FROM site_settings WHERE key=?1 AND updated_by IS NULL').bind(preview).first<string>('value');
 const p=JSON.parse(v??'null');
 if(!p||value!=='apply:'+p.nonce||p.retain<=now()||p.mac!==await proof(p.candidate,p.nonce,p.retain))throw missing();
 const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
   SELECT ?1,?2,unixepoch() WHERE (SELECT value FROM site_settings WHERE key=?1) IS ?3
   AND EXISTS(SELECT 1 FROM site_settings WHERE key=?4 AND value=?5 AND json_extract(value,'$.retain')>unixepoch())
   AND EXISTS(SELECT 1 FROM community_events WHERE id=?6 AND revision=?7 AND retain_until>unixepoch())
   ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=unixepoch() WHERE site_settings.updated_by IS NULL`)
   .bind(policyKey,JSON.stringify({...p.candidate,revision:randomToken()}),raw,preview,v,e.id,e.revision)]);
 if(result?.meta.changes!==1)throw missing();
 return {title,lines:['Saved.',...lines(p.candidate)],actions:[{label:'Review settings',value:'view'}]};
}
const why=['Schedule conflict','Away','Other','Prefer to keep private'];
const absentKey='raid-tools343:absence354:';
export async function notificationTargets355(env:Env,e?:CalendarEvent219){
 const {policy}=await policy354(env);
 const subset=e?(await override355(env,e)).roles:undefined;
 return policy.roles.filter(id=>!subset||subset.includes(id));
}
export async function followup354(env:Env,a:GuildActor219,e?:CalendarEvent219){
 const roles=await notificationTargets355(env,e);
 if(!roles.length||a.guild!==guild)return false;
 const m=await foreverMember343(env,a.id);
 return !!m?.ok&&m.roles.some(r=>roles.includes(r));
}
export async function absence354(env:Env,a:GuildActor219,e:CalendarEvent219,value:string):Promise<OpsView343>{
 const w=raidWords355((await effective348(env,a,e)).lang),title=w.absence,prefix=absentKey+e.id+':';
 const key=prefix+await sign(env.COOKIE_SECRET,'absence354',JSON.stringify([a.id,a.birth,a.generation]));
 const predicate=`s.event_id=?1 AND s.discord_id=?2 AND s.status='no' AND e.status='scheduled' AND e.ends_at>unixepoch()
  AND e.revision=?3 AND e.starts_at=s.rsvp_starts_at AND ${eventParticipantSql226(env,'s.discord_id')}`;
 const [source]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT s.write_nonce nonce,e.starts_at starts,
    (SELECT value FROM site_settings WHERE key=?4 AND updated_by=?2) raw
    FROM community_event_signups s JOIN community_events e ON e.id=s.event_id WHERE ${predicate}`).bind(e.id,a.id,e.revision,key)]);
 const row=source!.results[0] as {nonce:string;starts:number;raw:string|null}|undefined;
 if(!row||!row.nonce){
   if(value!=='view')throw missing();
   return {title,lines:[w.first,w.optional]};
 }
 const receipt=row.raw?JSON.parse(row.raw):null;
 const current=receipt?.nonce===row.nonce&&receipt.starts===row.starts?receipt.category:null;
 const tag=async(i:number)=>i+':'+await sign(env.COOKIE_SECRET,'reason354',JSON.stringify([key,row,i,e.revision]));
 if(value==='view')return {title,lines:[w.current+' · '+(w.reasons[why.indexOf(current)]??w.none),w.optional,
    ...await followup354(env,a,e)?[w.ask]:[]],actions:await Promise.all(w.reasons.map(async(label,i)=>({label,value:await tag(i)})))};
 const i=Number(value.split(':')[0]);
 if(!Number.isInteger(i)||!why[i]||value!==await tag(i))throw missing();
 const entry=JSON.stringify({eventId:e.id,starts:row.starts,nonce:row.nonce,category:why[i],revision:randomToken(),retain:e.retain_until});
 const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
   SELECT ?4,?5,?2,unixepoch() FROM community_event_signups s JOIN community_events e ON e.id=s.event_id WHERE ${predicate}
   AND s.write_nonce=?6 AND (SELECT value FROM site_settings WHERE key=?4) IS ?7
   ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=unixepoch() WHERE site_settings.updated_by=?2`)
   .bind(e.id,a.id,e.revision,key,entry,row.nonce,row.raw)]);
 if(result?.meta.changes!==1)throw missing();
 return {title,lines:[w.saved+' · '+w.reasons[i]],actions:[{label:w.check,value:'view'}]};
}
export async function absenceTotals354(env:Env,a:GuildActor219,e:CalendarEvent219){
 const scope=await retainedRaidOrganizer331(env,a,e,6);
 if(!scope)throw missing();
 const [rows]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT json_extract(c.value,'$.category') category, count(*) n
   FROM community_event_signups s JOIN community_events e ON e.id=s.event_id JOIN site_settings c ON c.updated_by=s.discord_id
   WHERE s.event_id=?1 AND s.rsvp_starts_at=?2 AND s.status='no' AND c.key GLOB ?3
    AND json_extract(c.value,'$.nonce')=s.write_nonce AND json_extract(c.value,'$.starts')=?2 AND json_extract(c.value,'$.retain')>unixepoch()
    AND e.revision=?4 AND e.retain_until>unixepoch() AND e.op_id NOT LIKE 'team316:%' AND (${scope.sql}) AND ${qualifiesSql('?5')}
    AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')
    AND ${eventParticipantSql226(env,'s.discord_id')} GROUP BY category`).bind(e.id,e.starts_at,absentKey+e.id+':*',e.revision,a.id,...scope.values)]);
 return rows!.results.map(row=>row as {category:string;n:number}).filter(r=>why.includes(r.category)).map(r=>r.category+' '+r.n).join(' · ');
}
