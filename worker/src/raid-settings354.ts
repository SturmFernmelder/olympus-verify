/** A single owner review and atomic replacement of the shared Forever
 * preferences. The uploaded file cannot supply a key, destination or grant. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {discordCommandOwner225} from './discord-command-owner225';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import {randomToken} from './community-context';
import {now} from './db';
import {sign} from './site-core';
import {preferenceDefaults354,parsePreferences354,local348} from './raid-preferences348';
import {notificationDefaults354,parseNotifications354} from './raid-notify354';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';
export const settingsForm354:OpsForm343={title:'Review saved defaults',fields:[
 ['file','Forever defaults JSON · version 1 or 2',850,true]
]};
const keys=['zone','lang','date','clock','mentions','idle','roles','alarms','archive'] as const;
const core='raid-defaults348:forever',alerts='raid-notification354:forever',draft='raid-tools343:shared-review354';
const stale=()=>new OpsInput343('Reopen Forever defaults and review the current values before confirming.');
function parse(raw:string){
 let v:Record<string,unknown>;
 try{v=JSON.parse(raw);}catch{throw new OpsInput343('Paste a complete Forever defaults JSON file.');}
 const adaptive=v?.version===2;
 if(!v||!adaptive&&v.version!==1||adaptive&&typeof v.trigger!=='string'||Object.keys(v).length!==keys.length+(adaptive?2:1)||
   keys.some(k=>typeof v[k]!=='string'||(k!=='roles'&&!(v[k] as string).trim())||(v[k] as string).length>(k==='roles'?170:64)))
   throw new OpsInput343('Use a version 1 file containing only '+keys.join(', ')+', or version 2 with an alert trigger.');
 const fields=Object.fromEntries(keys.map(k=>[k,String(v[k])]));
 return {general:{...preferenceDefaults354,...parsePreferences354(fields,true)},policy:parseNotifications354(adaptive?{...fields,trigger:String(v.trigger)}:fields)};
}
const original={general:preferenceDefaults354,policy:notificationDefaults354};
type Pair=typeof original;
function document({general:g,policy:p}:Pair){
 return JSON.stringify({...(p.trigger&&p.trigger!=='reply'?{version:2,trigger:p.trigger}:{version:1}),zone:g.zone,lang:g.lang,date:g.date,clock:g.clock,mentions:g.mentions,
   idle:g.idle,roles:p.roles.join(','),alarms:p.alarms.join(','),archive:String(p.archive)});
}
export async function settingsFile354(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,f:Record<string,string>):Promise<OpsView343>{
 if(a.guild!==OLYMPUS_FOREVER_ID||!discordCommandOwner225(env,a.id,env.GUILD_ID)||!await guildStaffNow219(env,a))throw stale();
 const [result]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT key,value,updated_by FROM site_settings WHERE key IN (?1,?2,?3)').bind(core,alerts,draft)]);
 const rows=result!.results as {key:string;value:string;updated_by:string|null}[];
 if(rows.some(r=>r.updated_by!==null))throw stale();
 const read=(k:string)=>rows.find(r=>r.key===k)?.value??null;
 const base=read(core),notice=read(alerts),stage=read(draft);
 const current=parse(document({general:{...original.general,...JSON.parse(base??'{}')},policy:{...original.policy,...JSON.parse(notice??'{}')}}));
 const title='Forever raid settings';
 const info=({general:g,policy:p}:Pair)=>[
    local348(e.starts_at,g)+' · '+g.lang+' · '+g.date+' · '+g.clock+'h',
    'Mentions · '+g.mentions+' · Forum inactivity · '+(g.idle==='channel'?'channel default':g.idle+' minutes'),
    'Absence follow-up role IDs · '+(p.roles.join(', ')||'off'),
    'New alert calendars · '+p.alarms.join(', ')+' minutes before each raid',
    'Adaptive alert audience · '+(p.trigger??'reply'),
    'Suggested thread archive · '+p.archive+' minutes after raid end'];
 const options=[...keys,'trigger'] as const;
 const labels=['time zone','language','date format','clock format','mentions','forum inactivity','follow-up roles','calendar alarms','archive delay','adaptive audience'];
 const unchanged='Event seating, templates, personal preferences and existing threads stay unchanged.';
 if(value==='view')return {title,form:true,lines:[...info(current),
    'Signups · #raid-signups · Notices · #raid-announcements',
    'Review a saved file or reset shared settings. Version 1 restores the adaptive audience to Yes and Tentative. Archive timing is a suggestion. Selected roles can receive private absence prompts and opt-in adaptive calendar alerts.',unchanged],
    copy:document(current),actions:[{label:'Review reset of shared settings',value:'reset'},
      ...options.map((key,i)=>({label:'Review resetting '+labels[i],value:'reset:'+key}))]};
 const auth=(candidate:string,nonce:string,retain:number)=>sign(env.COOKIE_SECRET,'raid-shared-review354',
    JSON.stringify([a.id,a.version,a.birth,a.generation,e.id,e.revision,base,notice,candidate,nonce,retain]));
 const single=options.find(k=>'reset:'+k===value);
 if(value==='form'||value==='reset'||single){
   const defaults=JSON.parse(document(original)),one=JSON.parse(document(current));
   if(single==='trigger'){delete one.trigger;one.version=1;}
   else if(single)one[single]=defaults[single];
   const next=value==='reset'?original:parse(single?JSON.stringify(one):f.file??''),candidate=document(next),nonce=randomToken(),retain=Math.min(now()+180,a.deadline);
   const stored=JSON.stringify({candidate,nonce,retain,proof:await auth(candidate,nonce,retain)});
   await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at) VALUES(?1,?2,unixepoch())
      ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=unixepoch() WHERE site_settings.updated_by IS NULL`).bind(draft,stored)]);
   return {title,lines:['Current settings',...info(current),'Proposed replacement',...info(next),
     'Changing roles or alerts also affects adaptive calendars when members refresh. Mentions still require individual opt-in. '+unchanged],
     actions:[{label:'Apply shared defaults',value:'save:'+nonce},{label:'Cancel',value:'view'}]};
 }
 const p=JSON.parse(stage??'null');
 if(!p||value!=='save:'+p.nonce||p.retain<=now()||p.proof!==await auth(p.candidate,p.nonce,p.retain))throw stale();
 const next=parse(p.candidate),updates=JSON.stringify({[core]:JSON.stringify({...next.general,nonce:randomToken()}),
    [alerts]:JSON.stringify({...next.policy,revision:randomToken()})});
 const [saved]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
   SELECT j.key,j.value,unixepoch() FROM json_each(?1) j
   WHERE (SELECT value FROM site_settings WHERE key=?2) IS ?3 AND (SELECT value FROM site_settings WHERE key=?4) IS ?5
     AND NOT EXISTS(SELECT 1 FROM site_settings WHERE key IN (?2,?4,?6) AND updated_by IS NOT NULL)
     AND EXISTS(SELECT 1 FROM site_settings WHERE key=?6 AND value=?7 AND json_extract(value,'$.retain')>unixepoch())
     AND EXISTS(SELECT 1 FROM community_events WHERE id=?8 AND revision=?9 AND retain_until>unixepoch())
   ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=unixepoch()`)
   .bind(updates,core,base,alerts,notice,draft,stage,e.id,e.revision)]);
 if(saved?.meta.changes!==2)throw stale();
 return {title,lines:['Saved shared defaults.',...info(next)],actions:[{label:'Inspect saved defaults',value:'view'}]};
}
