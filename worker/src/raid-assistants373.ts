import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {guildActorBatch219,guildActorFence219,type GuildActor219} from './guild-command-authority219';
import {qualifiesSql} from './community-context';
import {guildReaderUnavailableSql} from './guild-roster-directory';
import {deliveryRoles350,snow343} from './raid-resources343-provider';
import {portalAuthority370} from './portal-authority370';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {PlannerInput340,type PlannerBody340} from './raid-web-presets340';

// The event journal's nullable actor holds the delegated account. No recipient
// identifier in fields, settings or templates. The actor is cleared on erasure.
// The last explicit decision per (event,actor) wins, even after a revoke.
const grant = `'["raidAssistant373",1]'`, revoke = `'["raidAssistant373",0]'`;
const decision = (alias:string) => `${alias}.action='updated' AND ${alias}.fields IN (${grant},${revoke})`;
const active = `gr373.actor IS NOT NULL AND gr373.action='updated' AND gr373.fields=${grant}
 AND NOT EXISTS(SELECT 1 FROM community_event_changes re373 WHERE re373.event_id=gr373.event_id
   AND re373.actor=gr373.actor AND re373.id>gr373.id AND ${decision('re373')})`;
const scope = `(ev373.op_id=ev373.id OR ev373.op_id GLOB 'series336:*')
 AND ev373.status='scheduled' AND ev373.retain_until>unixepoch() AND ev373.created_by IS NOT NULL`;
const eligible=(expr:string)=>`(${qualifiesSql(expr)} AND NOT (${guildReaderUnavailableSql(expr)})
 AND EXISTS(SELECT 1 FROM characters cv373 WHERE cv373.discord_id=${expr} AND cv373.status='member' AND cv373.verified_at IS NOT NULL))`;

// Arguments are static SQL references to the bound event and *caller*, never
// the raider whose seat is being changed. Use alongside each route's own fence.
export function assistantSql373(event:string,actor:string):string {
 return `EXISTS(SELECT 1 FROM community_event_changes gr373 JOIN community_events ev373 ON ev373.id=gr373.event_id
   WHERE gr373.event_id=${event} AND gr373.actor=${actor} AND ${active} AND ${scope}
     AND ev373.created_by<>gr373.actor AND ${eligible('gr373.actor')} AND ${eligible('ev373.created_by')})`;
}
export async function assistant373(env:Env,actor:string,event:string):Promise<boolean>{
 if(!validForeverInstall(env)||!snow343(actor)||!/^[a-zA-Z0-9_-]{22}$/.test(event))return false;
 try{
   const grant=await env.DB.prepare(`SELECT EXISTS(SELECT 1 FROM community_event_changes l381 WHERE l381.event_id=?1
    AND l381.actor=?2 AND l381.fields='["raidLead381"]') AS cohost WHERE ${assistantSql373('?1','?2')}`).bind(event,actor).first<{cohost:number}>();
   if(!grant)return false;
   if(grant.cohost){
    const role=await portalAuthority370(env,actor);
    if(!role.officer&&!role.council&&!role.raidLeader)return false;
   }
   return !!await deliveryRoles350(env,actor);
 }catch{return false;}
}

// Erasure anonymizes a grant in place. Its id must still invalidate all
// earlier forms. Anonymous empty journal rows survive until event retention.
const state = `SELECT COALESCE(MAX(h373.id),0) FROM community_event_changes h373
 WHERE h373.event_id=?1 AND (${decision('h373')} OR
   (h373.action='updated' AND h373.actor IS NULL AND h373.fields='[]'))`;
const ids = `SELECT gr373.actor FROM community_event_changes gr373 WHERE gr373.event_id=?1 AND ${active}`;
const name=(ref:string)=>`COALESCE(NULLIF(m373.username,''),NULLIF(m373.discord_name,''),${ref})`;
type Person={id:string;name:string};

// Called only after the verified web planner, viewer, event revision and
// original organizer checks. A delegate cannot appoint another delegate.
export async function manageAssistants373(env:Env,a:GuildActor219,e:CalendarEvent219,b:PlannerBody340){
 if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||e.own!==1)return null;
 const owner=`EXISTS(SELECT 1 FROM community_events ev373 WHERE ev373.id=?1 AND ev373.created_by=?2
   AND ev373.revision=?3 AND ${scope} AND ${eligible('?2')} AND ${guildActorFence219(env,a,2)})`;
 const read=async()=>{
   const [version,list]=await guildActorBatch219(env,a,[
     env.DB.prepare(`SELECT (${state}) version,
       (SELECT json_extract(r.value,'$.anchor') FROM community_event_changes h JOIN site_settings r
         ON r.key='raid-series336:'||json_extract(h.fields,'$[1]')
         WHERE h.event_id=?1 AND h.actor IS NULL AND json_extract(h.fields,'$[0]')='seriesMember336'
         AND CASE WHEN json_valid(r.value) THEN json_extract(r.value,'$.status') IN ('active','held') ELSE 0 END LIMIT 1) anchor
       WHERE ${owner}`).bind(e.id,a.id,e.revision),
     env.DB.prepare(`SELECT q.actor id,${name('q.actor')} name FROM (${ids}) q
       LEFT JOIN members m373 ON m373.discord_id=q.actor WHERE ${owner} ORDER BY q.actor LIMIT 9`).bind(e.id,a.id,e.revision)
   ]);
   const stateRow=version.results[0] as {version:number;anchor:string|null}|undefined;
   if(!stateRow)throw Error('raid_grants_missing');
   const {version:v,anchor}=stateRow;
   if(!Number.isSafeInteger(v)||list.results.length>8)throw Error('raid_grants_changed');
   return {version:v,anchor:anchor&&/^[A-Za-z0-9_-]{22}$/.test(anchor)?anchor:null,assistants:list.results as Person[]};
 };
 const before=await read();
 if(b.operation==='list')return before;
 const target=b.target;
 if(!snow343(target)||target===a.id)throw new PlannerInput340('Choose another member by their Discord user ID.');
 if(b.version!==before.version)return null;
 const remove=b.operation==='revoke';
 if(!remove&&b.operation!=='review'&&b.operation!=='grant')return null;
 if(remove!==before.assistants.some(p=>p.id===target))return null;
 if(!remove){
   if(before.assistants.length>=8)throw new PlannerInput340('Remove an assistant before adding another. A raid can have up to eight.');
   const candidate=await env.DB.prepare(`SELECT ?1 id,${name('?1')} name FROM members m373
     WHERE m373.discord_id=?1 AND ${eligible('?1')}`).bind(target).first<Person>();
   if(!candidate||!await deliveryRoles350(env,target))throw new PlannerInput340('Choose a verified guild member with current access to Olympus Forever.');
   if(b.operation==='review')return {...before,candidate};
 }
 const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
   SELECT ?1,'updated',?4,unixepoch(),${remove?revoke:grant}
   WHERE ${owner} AND (${state})=?5 AND ?4<>?2 AND ${remove?'?4 IN ('+ids+')':`
   ${eligible('?4')} AND ?4 NOT IN (${ids}) AND (SELECT COUNT(*) FROM (${ids}))<8`}`)
   .bind(e.id,a.id,e.revision,target,before.version)]);
 return result.meta.changes===1?read():null;
}

// Only the scheduler invokes this, within its atomic occurrence batch.
// A lost race never copies assistants into a pre-existing date or unrelated series.
export function inheritAssistants373(env:Env,from:string,to:string,nonce:string){
 return env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
   SELECT child.id,'updated',gr373.actor,unixepoch(),${grant} FROM community_event_changes gr373
   JOIN community_events ev373 ON ev373.id=gr373.event_id JOIN community_events child ON child.id=?2
   WHERE gr373.event_id=?1 AND ${active} AND ${scope} AND ${eligible('gr373.actor')}
     AND NOT EXISTS(SELECT 1 FROM community_event_changes l381 WHERE l381.event_id=?1 AND l381.actor=gr373.actor AND l381.fields='["raidLead381"]')
     AND child.nonce=?3 AND child.op_id GLOB 'series336:*' AND child.created_by=ev373.created_by
   ORDER BY gr373.id LIMIT 8`).bind(from,to,nonce);
}
