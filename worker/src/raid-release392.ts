/** The original response list is deliberately unavailable after a move,
 * forum closure or provider outage. A signed organizer can still relinquish
 * one local capacity hold. No names, source positions or answers here. */
import type {Env} from './env';
import type {GuildActor219} from './guild-command-authority219';
import {guildActorBatch219,guildActorFence219} from './guild-command-authority219';
import type {CalendarEvent219} from './guild-calendar219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {qualifiesSql} from './community-context';
import {legacyPrefix392} from './raid-legacy392';
import {links389} from './raid-linked-config389';
import {type reference343,stale343} from './raid-reference343';
import {modeOf} from './raid-transition356';
import type {OpsView343} from './raid-ops-types343';

export async function localRelease392(env:Env,a:GuildActor219,e:CalendarEvent219,
 ref:Awaited<ReturnType<typeof reference343>>,action:string,page:number):Promise<OpsView343>{
 const link=links389[e.id],manager=await retainedRaidOrganizer331(env,a,e,8);
 if(!manager||!link?.signup||!ref.raw||page<1||page>50)stale343();
 const pair=JSON.parse(ref.raw);
 if(pair?.data!==link.signup||pair.starts!==link.starts||typeof pair.nonce!=='string'||!/^[\w-]{22}$/.test(pair.nonce))stale343();
 const mode="(SELECT CASE WHEN updated_by IS NULL THEN value ELSE '{}' END FROM site_settings WHERE key='raid-transition356:forever')";
 const guard=`e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND e.status='scheduled' AND e.starts_at>unixepoch()
  AND e.retain_until>unixepoch() AND e.op_id NOT LIKE 'team316:%'
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
  AND ${qualifiesSql('?5')} AND ${guildActorFence219(env,a,5)} AND (${manager.sql})
  AND v.key='raid-tools343:transfer:'||?1 AND v.updated_by IS NULL AND v.value=?4 AND v.value->>'retain'>unixepoch()
  AND h.key GLOB '${legacyPrefix392}*' AND h.key GLOB '${legacyPrefix392}'||?1||':*'
  AND length(h.key)=length('${legacyPrefix392}'||?1||':')+43 AND substr(h.key,-43) NOT GLOB '*[^a-zA-Z0-9_-]*'
  AND length(h.updated_by) BETWEEN 17 AND 20 AND h.updated_by GLOB '[1-9]*' AND h.updated_by NOT GLOB '*[^0-9]*'
  AND h.value->>'nonce'=?6 AND h.value->>'source'=?7
  AND h.value->>'starts'=v.value->>'starts' AND h.value->>'plan'='reserved' AND h.updated_by IS NOT NULL
  AND NOT EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=e.id AND s.discord_id=h.updated_by
    AND (s.status='no' OR s.decision IS NOT NULL OR s.decision_revision>0))`;
 const args=[e.id,e.revision,e.starts_at,ref.raw,a.id,pair.nonce,link.signup,...manager.values];
 const [read]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT h.key,h.value->>'version' version,${mode} transition
  FROM site_settings h,community_events e,site_settings v WHERE ${guard} ORDER BY version LIMIT 501`).bind(...args)]);
 const rows=read!.results as {key:string;version:string;transition:string|null}[];
 if(rows.length>500||rows.some(x=>typeof x.version!=='string'||!/^[a-f0-9]{32}$/.test(x.version))||
   new Set(rows.map(x=>x.version.slice(0,8))).size!==rows.length||page>Math.max(1,Math.ceil(rows.length/10)))stale343();
 const title='Protected places · Release only';
 const lines=['The original roster or time cannot be matched. Imports and new reservations are unavailable.',
  'Use the hold reference from the original comparison. If you are unsure, keep the place.'];
 const actions:NonNullable<OpsView343['actions']>=[];
 if(!action){
   if(!rows.length)lines.push('No active places to release.');
   for(const x of rows.slice((page-1)*10,page*10))
     actions.push({label:'Review hold '+x.version.slice(0,8),value:await ref.token('u',x.version)});
   if(page>1)actions.push({label:'Previous 10',value:'holds:'+(page-1)});
   if(page*10<rows.length)actions.push({label:'Next 10',value:'holds:'+(page+1)});
   return {title,lines,actions};
 }
 const item=rows.find(x=>x.version===action.slice(11).split(':')[0]);
 if(!item||modeOf(item.transition)==='local')stale343();
 const op=action[0]!;
 await ref.assert(op,item.version);
 const code=item.version.slice(0,8);
 if(op==='u'){
   lines.push('Releasing '+code+' makes one place available. The original reply stays protected.');
   return {title,lines,actions:[{label:'Keep this hold',value:'holds:1'},
      {label:'Release hold '+code,value:await ref.token('v',item.version)}]};
 }
 if(op!=='v')stale343();
 const n=args.length;
 const [write]=await guildActorBatch219(env,a,[env.DB.prepare(`UPDATE site_settings AS h SET updated_by=NULL,
   value=json_set(h.value,'$.plan','released','$.version',lower(hex(randomblob(16))))
   WHERE h.key=?${n+4} AND h.value->>'version'=?${n+1} AND ${mode} IS ?${n+2} AND unixepoch()<?${n+3}
    AND EXISTS(SELECT 1 FROM community_events e,site_settings v WHERE ${guard})`)
   .bind(...args,item.version,item.transition,Number(action.slice(1,11)),item.key)]);
 if(write.meta.changes!==1)stale343();
 return {title,lines:['Released '+code+'. No RSVP, seat assignment or original signup changed.']};
}
