import {discordDate397} from './raid-server-time394';
/** Forever shortcuts only locate an existing guild date. They carry no authority.
 * A private list contains event IDs, never a copy of a post, roster or RSVP. */
import type {Env} from './env';
import {now} from './db';
import {communityFeatures,qualifiesSql,randomToken} from './community-context';
import {destination} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import type {CalendarEvent219} from './guild-calendar219';
import {guildActorBatch219,type GuildActor219} from './guild-command-authority219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {plainDiscordLabel280} from './guild-utilities219';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';
import {b64u,sign} from './site-core';
import {siteMemberLink} from './site-return';

const title='Raid links & my lists',locator='raid-tools343:locator356:',bookmark='raid-tools343:bookmark356:';
const lists=['Watch','Plan','Favorites'],home={label:'Current raid',value:'view'},saved={label:'My saved dates',value:'lists'};
const held=()=>new OpsInput343('Check your access and the current raid. A shortcut or confirmation may have expired. Reopen Raid links & my lists.');
export const referenceForm356:OpsForm343={title:'Find a raid by shortcut',fields:[['code','Forever shortcut (F- plus 12 hex digits)',14,true]]};
const display=(s:string)=>plainDiscordLabel280(s.replace(/https?:\S+|\d{15,}/gi,'…').replace(/[^\p{L}\p{M}\p{N} '’\-:]/gu,' ').replace(/\s+/g,' ').trim(),44)||'Guild raid';
const pattern=/^F-[A-F0-9]{12}$/;
const newCode=()=>'F-'+Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
const available=`e.status='scheduled' AND e.starts_at>unixepoch() AND e.retain_until>unixepoch()
 AND e.op_id NOT LIKE 'team316:%' AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
 AND e.created_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=e.created_by AND j.state<>'complete')`;
const anchor=`EXISTS(SELECT 1 FROM community_events h WHERE h.id=?1 AND h.revision=?2 AND h.starts_at=?4 AND h.retain_until>unixepoch()
 AND h.op_id NOT LIKE 'team316:%' AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=h.id))`;
const byCode=(source:string)=>`SELECT substr(key,${locator.length+1}) id FROM site_settings WHERE key GLOB '${locator}*' AND updated_by IS NULL
 AND CASE WHEN json_valid(value) THEN json_extract(value,'$.code')=${source} AND json_extract(value,'$.retain')>unixepoch() END`;
const activeSaved=`updated_by=?5 AND key GLOB ?3 AND json_extract(value,'$.list') IS NOT NULL`;

type Snapshot={id:string|null;title:string|null;starts:number|null;revision:number|null;retain:number|null;link:string|null;mine:string|null};

export async function reference356(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,f:Record<string,string>):Promise<OpsView343>{
 const venue=destination(env);
 if(!venue||venue.guild!==OLYMPUS_FOREVER_ID||a.guild!==venue.guild||!communityFeatures(env).has('events'))throw held();
 const account=new TextEncoder().encode(JSON.stringify([a.guild,a.id,a.birth,a.generation]));
 const prefix=bookmark+b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',account)))+':';
 const args=[e.id,e.revision,prefix+'*',e.starts_at,a.id] as const;
 if(value==='lists'){
   const [rows]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT json_extract(b.value,'$.eventId') eventId,
     json_extract(b.value,'$.list') folder,e.title,e.starts_at starts FROM site_settings b
     LEFT JOIN community_events e ON e.id=json_extract(b.value,'$.eventId') AND ${available}
       AND e.starts_at=json_extract(b.value,'$.starts') AND json_extract(b.value,'$.retain')>unixepoch()
     WHERE ${activeSaved} AND ${anchor} ORDER BY folder,starts,b.key LIMIT 25`).bind(...args)]);
   const entries=rows!.results as {eventId:string;folder:string;title:string|null;starts:number|null}[];
   if(entries.length>24)throw held();
   const lines=['Your private lists · '+entries.length+' / 24. Choose a date to open, move or remove it.'];
   const actions=entries.map((r,i)=>{
     if(!lists.includes(r.folder)||!/^[\w-]{22}$/.test(r.eventId))throw held();
     const label=(i+1)+'. '+r.folder+' · '+(r.title?display(r.title):'Unavailable date');
     lines.push(label+(r.starts?' · '+discordDate397(r.starts):''));
     return {label,value:'open:'+r.eventId};
   });
   return {title,lines,actions:[...actions,home],form:true};
 }

 const open=/^open:([\w-]{22})$/.exec(value);
 const commit=/^([012xsr]):([\w-]{22}):(\d{10}):([\w-]{43})$/.exec(value);
 const op=commit?.[1],shared=op==='s'||op==='r';
 let target=open?.[1]??commit?.[2]??e.id;
 const code=f.code?.toUpperCase();
 if(value==='form'){
   if(!code||!pattern.test(code))throw held();
   const [found]=await guildActorBatch219(env,a,[env.DB.prepare(byCode('?1')+' LIMIT 2').bind(code)]);
   if(found?.results.length!==1)throw held();
   target=(found.results[0] as {id:string}).id;
 }else if(!open&&!commit&&value!=='view')throw held();
 if(!/^[\w-]{22}$/.test(target))throw held();
 const key=prefix+target,linkKey=locator+target;
 const [read]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT e.id,e.title,e.starts_at starts,e.revision,e.retain_until retain,
   (SELECT value FROM site_settings WHERE key=?7 AND updated_by IS NULL) link,
   (SELECT value FROM site_settings WHERE key=?8 AND updated_by=?5) mine
   FROM (SELECT ?6 id) req LEFT JOIN community_events e ON e.id=req.id AND ${available}
   WHERE ${anchor}`).bind(...args,target,linkKey,key)]);
 const row=read?.results[0] as Snapshot|undefined;
 if(!row)throw held();
 const prior=JSON.parse(row.mine??'null'),alias=JSON.parse(row.link??'null');
 const folder=prior?.eventId===target&&lists.includes(prior.list)?prior.list:null;
 const current=row.id?row.title:null;
 const liveCode=current&&alias?.revision===row.revision&&alias.starts===row.starts&&alias.retain>now()&&
   typeof alias.code==='string'&&pattern.test(alias.code)?alias.code:null;
 if(code&&liveCode!==code||open&&!folder||!current&&!folder&&value!=='view'||shared&&target!==e.id)throw held();
 const until=commit?Number(commit[3]):Math.min(now()+180,a.deadline);
 const issue=async(action:string)=>{
   const request=[action,target,until].join(':');
   return request+':'+await sign(env.COOKIE_SECRET,'raid-reference356',JSON.stringify(
     [request,a.guild,a.id,a.version,a.birth,a.generation,e.id,e.revision,row]));
 };
 const manager=target===e.id&&current&&(shared||value==='view')?await retainedRaidOrganizer331(env,a,e,12):null;
 if(commit){
   if(!op||until<=now()||until>Math.min(now()+180,a.deadline)||value!==await issue(op))throw held();
   const validRequest=`${anchor} AND unixepoch()<?9`;
   if(op==='x'){
     if(!folder)throw held();
     // Keep the compare-and-swap marker just beyond the last pending approval.
     const [removed]=await guildActorBatch219(env,a,[env.DB.prepare(`UPDATE site_settings SET
       value=json_object('nonce',?6,'retain',unixepoch()+181),updated_at=unixepoch()
       WHERE key=?7 AND updated_by=?5 AND value=?8 AND ${validRequest}`)
       .bind(...args,randomToken(),key,row.mine,until)]);
     if(removed?.meta.changes!==1)throw held();
     return {title,lines:['Removed from your lists. Your RSVP and seat are unchanged.'],actions:[saved,home]};
   }
   if(!current||!row.starts||!row.retain)throw held();
   const retain=Math.min(row.starts,row.retain),nextCode=op==='s'?newCode():null;
   const list=lists[Number(op)];
   if(shared?(!manager||op==='r'&&!liveCode):(!list||list===folder&&prior.starts===row.starts))throw held();
   const data=JSON.stringify({nonce:randomToken(),retain,starts:row.starts,...(shared?{revision:row.revision,code:nextCode}:{eventId:target,list})});
   const gate=shared?`(${manager!.sql}) AND ${qualifiesSql('?5')} AND NOT EXISTS(${byCode("json_extract(?11,'$.code')")})`:
     `((SELECT value FROM site_settings WHERE key=json_extract(?10,'$.key') AND updated_by=?5) IS json_extract(?10,'$.prior'))
      AND (json_extract(?10,'$.moving') OR (SELECT COUNT(*) FROM site_settings WHERE ${activeSaved})<24)`;
   const state=JSON.stringify({key:shared?linkKey:key,prior:row.mine,moving:!!folder,linkKey,link:row.link,starts:row.starts,retain:row.retain});
   const [changed]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
     SELECT json_extract(?10,'$.key'),?11,?8,unixepoch() FROM community_events e
     WHERE e.id=?6 AND e.revision=?7 AND e.starts_at=json_extract(?10,'$.starts') AND e.retain_until=json_extract(?10,'$.retain')
       AND ${available} AND ${validRequest} AND ${gate}
       AND (SELECT value FROM site_settings WHERE key=json_extract(?10,'$.linkKey') AND updated_by IS NULL) IS json_extract(?10,'$.link')
     ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at WHERE site_settings.updated_by IS ?8`)
     .bind(...args,target,row.revision,shared?null:a.id,until,state,data,...(manager?.values??[]))]);
   if(changed?.meta.changes!==1)throw held();
   return {title,copy:nextCode??undefined,lines:[shared?(nextCode?'Share this shortcut with Forever members who already have calendar access.':'Shortcut revoked. Saved dates stay private and available.'):
     'Saved in '+list+'. Your RSVP and seat are unchanged.'],actions:[saved,home]};
 }
 const lines:string[]=[],actions:NonNullable<OpsView343['actions']>=[];
 if(current){
   if(row.starts===null)throw held();
   lines.push(display(current)+' · '+discordDate397(row.starts),'Open the original signup below. Saving a date never changes replies, seats or Discord posts.');
   if(manager){
     lines.push(liveCode?'Current Forever shortcut below. Rotation or revocation stops new lookups.':'Set a Forever shortcut for this raid. It expires at the start or on an edit.',
       'Shortcuts grant no access. Saved dates stay on each member’s own list.');
     actions.push({label:liveCode?'Rotate shortcut':'Set shortcut',value:await issue('s')});
     if(liveCode)actions.push({label:'Revoke shortcut',value:await issue('r')});
   }
   if(folder)lines.push('My list · '+folder+(prior.starts===row.starts?'':'. This raid moved. Save the new date to update your list.'));
   for(const [i,list] of lists.entries())if(folder!==list||prior.starts!==row.starts)
     actions.push({label:(folder?'Move to ':'Save to ')+list,value:await issue(String(i))});
 }else lines.push('Only upcoming guild raids can be linked. Search by shortcut or check your saved dates.');
 if(folder)actions.push({label:'Remove from my lists',value:await issue('x')});
 actions.push(saved);
 if(value!=='view')actions.push(home);
 return {title,lines,actions,form:true,copy:manager&&liveCode?liveCode:undefined,
   links:current?[{label:'Open original raid',url:siteMemberLink(venue.host,'community/calendar/'+target)}]:[]};
}
