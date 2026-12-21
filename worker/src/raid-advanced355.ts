import {discordDate397} from './raid-server-time394';
/** Event-only overrides. These never change grants, RSVP status, withdrawals,
 * channels, key contents or already-scheduled publication. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {guildActorBatch219,type GuildActor219} from './guild-command-authority219';
import {raidOrganizerFence307} from './guild-roster-decisions307';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import {randomToken,qualifiesSql} from './community-context';
import {now} from './db';
import {sign} from './site-core';
import {preferenceDefaults354,parsePreferences354} from './raid-preferences348';
import {parseNotifications354,policy354} from './raid-notify354';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';
import {dateOptions355,prefix355,roles355,type Date355} from './raid-options355';

export const advancedForm355:OpsForm343={title:'Review raid overrides',fields:[
 ['lang','Language · two letters',2,false],
 ['roles','Follow-up · approved IDs or off',170,false],
 ['alarms','Alerts · minutes before raid',24,false],
 ['trigger','Trigger · see options on main screen',10,false],
 ['specs','Maximum specs · 1, 2 or 3',1,false]
]};
const stale=()=>new OpsInput343('Reopen Advanced raid settings to review the current date and defaults.');
const back={label:'Return to settings',value:'view'};
const base='raid-defaults348:forever',policy='raid-notification354:forever';
const resets=['lang','roles','alarms','trigger','specs','all'] as const;
export async function advanced355(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,f:Record<string,string>):Promise<OpsView343>{
 if(a.guild!==OLYMPUS_FOREVER_ID)throw stale();
 const key=prefix355+e.id,draft='raid-tools343:advreview355:'+e.id;
 const manager=await raidOrganizerFence307(env,a,e,6);
 if(!manager)throw stale();
 const gate=`e.id=?1 AND e.revision=?2 AND e.starts_at>unixepoch() AND e.status='scheduled' AND e.retain_until>unixepoch()
   AND e.op_id NOT LIKE 'team316:%' AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
   AND (${manager.sql}) AND ${qualifiesSql('?5')}`;
 const {raw:notice,policy:shared}=await policy354(env);
 const [rows]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT e.starts_at starts,
   (SELECT value FROM site_settings WHERE key=?3 AND updated_by IS NULL) raw,
   (SELECT value FROM site_settings WHERE key=?4 AND updated_by IS NULL) draft,
   (SELECT value FROM site_settings WHERE key='raid-defaults348:forever' AND updated_by IS NULL) general
   FROM community_events e WHERE ${gate}`).bind(e.id,e.revision,key,draft,a.id,...manager.values)]);
 const x=rows!.results[0] as {starts:number;raw:string|null;draft:string|null;general:string|null}|undefined;
 if(!x||x.starts!==e.starts_at)throw stale();
 const cfg={...preferenceDefaults354,...JSON.parse(x.general??'{}')};
 const current=dateOptions355(x.raw,e),title='Advanced raid settings';
 const describe=(v:Date355)=>[
   'Language · '+(v.lang??cfg.lang)+' · Maximum specs · '+(v.specs??3)+' · Alert trigger · '+(v.trigger??shared.trigger??'reply'),
   'Alert minutes · '+(v.alarms??shared.alarms).join(', ')+' · Follow-up roles · '+((v.roles??shared.roles).filter(r=>shared.roles.includes(r)).join(', ')||'off')];
 const defaults=['Forever defaults',...describe({}),cfg.zone+' · '+cfg.clock+'h · '+cfg.date+' · Mentions '+cfg.mentions+' · Forum idle '+cfg.idle+' · Archive suggestion '+shared.archive+' min'];
 const date=['This date · '+discordDate397(e.starts_at)+' · revision '+e.revision,...describe(current),
   'Overrides · '+(Object.keys(current).join(', ')||'none')+' · Capacity '+(e.capacity??'open')+' · Deadline <t:'+e.signup_cutoff+':R>'];
 if(value==='view')return {title,form:true,lines:[...defaults,...date,
   'Set the complete override. Blanks inherit. Event edits restore inheritance. A personal language takes priority.',
   'Triggers · '+roles355.join(', ')+'. Reply includes Yes and Tentative. Roles uses the approved Discord role subset. Alerts are opt-in. No DMs or automatic mentions.',
   'An absence reason stays optional. Changing the spec limit retires earlier optional choices. Primary specs, seats and published posts stay intact.'],
   actions:[...resets.map(k=>({label:'Review reset · '+k,value:'reset:'+k})),
     ...roles355.filter(r=>r!==current.trigger&&(r!=='roles'||(current.roles??shared.roles).some(id=>shared.roles.includes(id))))
       .map(r=>({label:'Change alert audience · '+r,value:'audience:'+r})),
     ...[1,2,3].filter(n=>n!==current.specs).map(n=>({label:'Set maximum specs · '+n,value:'limit:'+n})),
     ...['60,15','120,30,10','30'].map(v=>({label:'Set alerts · '+v+' min',value:'alarms:'+v}))]};
 const proof=(next:Date355,nonce:string,until:number)=>sign(env.COOKIE_SECRET,'advanced355',JSON.stringify(
   [a.id,a.version,a.birth,a.generation,a.guild,e.id,e.revision,e.starts_at,x.raw,x.general,notice,next,nonce,until]));
 const save=value.startsWith('apply:');
 let next:Date355={},nonce=randomToken(),until=Math.min(now()+180,a.deadline);
 if(value==='form'){
   if(f.lang)next.lang=parsePreferences354({lang:f.lang},false).lang;
   if(f.specs){if(!/^[123]$/.test(f.specs))throw new OpsInput343('Choose one, two or three specs.');next.specs=Number(f.specs);}
   if(f.trigger){if(!roles355.includes(f.trigger))throw new OpsInput343('Use one trigger from '+roles355.join(', ')+'.');next.trigger=f.trigger;}
   if(f.alarms)next.alarms=parseNotifications354({alarms:f.alarms}).alarms;
   if(f.roles){
     next.roles=f.roles==='off'?[]:parseNotifications354({roles:f.roles}).roles;
     if(next.roles.some(r=>!shared.roles.includes(r)))throw new OpsInput343('Use only a subset of the owner-approved follow-up roles.');
   }
   if(next.trigger==='roles'&&!(next.roles??shared.roles).length)throw new OpsInput343('Select at least one approved role to use the roles trigger.');
 }else if(roles355.some(r=>value==='audience:'+r)){
   next={...current,trigger:value.slice(9)};
   if(next.trigger==='roles'&&!(next.roles??shared.roles).some(id=>shared.roles.includes(id)))throw stale();
 }else if(/^limit:[123]$/.test(value)){
   next={...current,specs:Number(value.slice(6))};
 }else if(['alarms:60,15','alarms:120,30,10','alarms:30'].includes(value)){
   next={...current,alarms:parseNotifications354({alarms:value.slice(7)}).alarms};
 }else if(save){
   const v=JSON.parse(x.draft??'null');
   if(!v||v.retain<=now()||value!=='apply:'+v.nonce||v.mac!==await proof(v.next,v.nonce,v.retain))throw stale();
   next=v.next;until=v.retain;
 }else{
   const k=resets.find(r=>value==='reset:'+r);
   if(!k)throw stale();
   if(k!=='all'){next={...current};delete next[k];}
 }
 const data=save?{options:next,revision:e.revision,starts:e.starts_at,nonce,retain:e.retain_until}:
   {next,nonce,retain:until,mac:await proof(next,nonce,until)};
 const args=JSON.stringify({key,base,policy,draft,general:x.general,raw:x.raw,notice,stage:x.draft,until,destination:save?key:draft});
 const same=(k:string,v:string)=>`(SELECT value FROM site_settings WHERE key=json_extract(?3,'$.${k}') AND updated_by IS NULL) IS json_extract(?3,'$.${v}')`;
 const [written]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
    SELECT json_extract(?3,'$.destination'),?4,unixepoch() FROM community_events e
    WHERE ${gate} AND unixepoch()<json_extract(?3,'$.until') AND ${same('key','raw')} AND ${same('base','general')}
     AND ${same('policy','notice')} AND ${same('draft','stage')}
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at WHERE site_settings.updated_by IS NULL`)
    .bind(e.id,e.revision,args,JSON.stringify(data),a.id,...manager.values)]);
 if(written?.meta.changes!==1)throw stale();
 return save?{title,lines:['Saved for this date only.',...describe(next)],actions:[back]}:
  {title,lines:[...date,'Proposed settings',...describe(next),'Overrides · '+(Object.keys(next).join(', ')||'none'),
    'Only this event changes. No messages are sent. Existing alternative specs need fresh confirmation.'],
   actions:[{label:'Apply to this date',value:'apply:'+nonce},back]};
}
