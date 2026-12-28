import {creatorVisible386} from './event-creator386';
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
// New appointments belong to a single occurrence, including on an active
// anchor. Only the earlier .373 ordinary grant may be copied by the scheduler.
const dateGrant = `'["raidAssistant373",1,"date"]'`;
const decision = (alias:string) => `${alias}.action='updated' AND ${alias}.fields IN (${grant},${dateGrant},${revoke})`;
const active = `gr373.actor IS NOT NULL AND gr373.action='updated' AND gr373.fields IN (${grant},${dateGrant})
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
// .421: A dated leader is a pair of consecutive rows in an atomic batch,
// just as on creation in .381. Only the *current* grant counts. A subsequent
// ordinary assistant appointment never inherits a prior leader's powers.
const linkedLead = `EXISTS(SELECT 1 FROM community_event_changes l421
  WHERE l421.id=gr373.id-1 AND l421.action='updated' AND l421.event_id=gr373.event_id
   AND l421.actor=gr373.actor AND l421.fields='["raidLead381"]')`;
export const leadSql421=(event:string,actor:string)=>`EXISTS(SELECT 1 FROM community_event_changes gr373
  WHERE gr373.event_id=${event} AND gr373.actor=${actor} AND ${active} AND ${linkedLead})`;
const ids = `SELECT gr373.actor,gr373.fields=${dateGrant} AS dated,(${linkedLead}) AS lead FROM community_event_changes gr373 WHERE gr373.event_id=?1 AND ${active}`;
const selected = `(SELECT actor FROM (${ids}) WHERE lead=1 LIMIT 1)`;

async function appointment421(env:Env,actor:string,event:string):Promise<'leader'|'assistant'|null>{
 if(!validForeverInstall(env)||!snow343(actor)||!/^[a-zA-Z0-9_-]{22}$/.test(event))return null;
 try{
   const source=env.DB.prepare(`SELECT gr373.id,(${linkedLead}) AS lead FROM community_event_changes gr373
    JOIN community_events ev373 ON ev373.id=gr373.event_id
    WHERE gr373.event_id=?1 AND gr373.actor=?2 AND ${active} AND ${scope}
    AND ev373.created_by<>gr373.actor AND ${eligible('gr373.actor')} AND ${eligible('ev373.created_by')}`).bind(event,actor);
   const grant=await source.first<{id:number;lead:number}>();
   if(!grant)return null;
   if(grant.lead){
    const role=await portalAuthority370(env,actor);
    if(!role.officer&&!role.council&&!role.raidLeader)return null;
   }
   if(!await deliveryRoles350(env,actor))return null;
   // A reassignment, erasure or hold while Discord was in flight supersedes the proof.
   if(await source.first<number>('id')!==grant.id)return null;
   return grant.lead?'leader':'assistant';
 }catch{return null;}
}
export async function assistant373(env:Env,actor:string,event:string):Promise<boolean>{
 return !!await appointment421(env,actor,event);
}
export async function canManageTeam421(env:Env,a:GuildActor219,e:CalendarEvent219):Promise<boolean>{
 if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||e.guild_raid!==1||e.status!=='scheduled')return false;
 if(e.own===1){
   const {retainedRaidOrganizer331}=await import('./guild-roster-decisions307');
   return !!await retainedRaidOrganizer331(env,a,e,6);
 }
 return await appointment421(env,a.id,e.id)==='leader';
}

// Erasure anonymizes a grant in place. Its id must still invalidate all
// earlier forms. Anonymous empty journal rows survive until event retention.
const state = `SELECT COALESCE(MAX(h373.id),0) FROM community_event_changes h373
 WHERE h373.event_id=?1 AND (${decision('h373')} OR
   (h373.action='updated' AND h373.actor IS NULL AND h373.fields='[]'))`;
type Person={id:string;name:string};
type Team421={version:number;anchor:string|null;assistants:(Person&{dateOnly:boolean})[];leader:Person|null;creator:Person;
 canSetLeader:boolean;maxAssistants:number;candidate?:Person;matches?:Person[]};
const name421=(alias:string)=>`COALESCE(NULLIF(${alias}.nick,''),NULLIF(${alias}.global_name,''),NULLIF(${alias}.username,''),'Guild member')`;

// The signed actor, owner and exact event revision are checked in each
// transaction. Only the creator may change the leader. Ordinary assistants,
// officers on other dates and former leaders cannot redelegate.
export async function manageAssistants373(env:Env,a:GuildActor219,e:CalendarEvent219,b:PlannerBody340):Promise<Team421|null>{
 if(!await canManageTeam421(env,a,e))return null;
 const owner=e.own===1;
 const authority=`ev373.id=?1 AND ev373.revision=?3 AND ${scope} AND ${eligible('?2')} AND ${guildActorFence219(env,a,2)}
   AND ${owner?'ev373.created_by=?2':`ev373.created_by<>?2 AND ${eligible('ev373.created_by')} AND ${leadSql421('?1','?2')}`}`;
 const permitted=`EXISTS(SELECT 1 FROM community_events ev373 WHERE ${authority})`;
 const params=[e.id,a.id,e.revision] as const;
 const read=async():Promise<Team421>=>{
   const [version,list]=await guildActorBatch219(env,a,[
     env.DB.prepare(`SELECT (${state}) version,ev373.created_by creator,${name421('u421')} creatorName,
       ${creatorVisible386('ev373')} visible,
       (SELECT json_extract(r.value,'$.anchor') FROM community_event_changes h JOIN site_settings r
         ON r.key='raid-series336:'||json_extract(h.fields,'$[1]')
         WHERE h.event_id=?1 AND h.actor IS NULL AND json_extract(h.fields,'$[0]')='seriesMember336'
         AND CASE WHEN json_valid(r.value) THEN json_extract(r.value,'$.status') IN ('active','held') ELSE 0 END LIMIT 1) anchor
       FROM community_events ev373 JOIN site_users u421 ON u421.discord_id=ev373.created_by WHERE ${authority}`).bind(...params),
     env.DB.prepare(`SELECT q.actor id,q.lead,q.dated,CASE WHEN ${eligible('q.actor')} THEN ${name421('u421')} ELSE 'Unavailable member' END name FROM (${ids}) q
       LEFT JOIN site_users u421 ON u421.discord_id=q.actor WHERE ${permitted} ORDER BY q.actor LIMIT 9`).bind(...params)
   ]);
   const info=version.results[0] as {version:number;anchor:string|null;creator:string;creatorName:string;visible:number}|undefined;
   if(!info)throw Error('raid_grants_missing');
   const {version:v,anchor}=info;
   const entries=list.results as (Person&{lead:number;dated:number})[];
   if(!Number.isSafeInteger(v)||entries.length>8||entries.filter(p=>p.lead).length>1)throw Error('raid_grants_changed');
   const person=(p:Person)=>({id:p.id,name:p.name});
   const appointed=entries.find(p=>p.lead);
   return {version:v,anchor:anchor&&/^[A-Za-z0-9_-]{22}$/.test(anchor)?anchor:null,
     creator:owner||info.visible?{id:info.creator,name:info.creatorName}:{id:'',name:'Organizer'},
     leader:appointed?person(appointed):null,canSetLeader:owner,maxAssistants:appointed?7:8,
     assistants:entries.filter(p=>!p.lead).map(p=>({...person(p),dateOnly:p.dated===1}))};
 };
 const before=await read();
 const op=b.operation;
 if(op==='list')return before;
 if(b.version!==before.version)return null;
 const leading=op==='setLeader'||op==='reviewLeader'||(op==='search'&&b.leader===true);
 if(leading&&!owner)return null;
 // Search is available only through this raid's current team manager. Check
 // both guilds for each short-listed user and recheck D1 after the provider.
 const candidates=(search:boolean)=>env.DB.prepare(`SELECT pick421.discord_id id,${name421('pick421')} name
    FROM site_users pick421 JOIN community_events ev373 ON ev373.id=?1
    WHERE ${authority} AND (${state})=?4 AND pick421.discord_id<>ev373.created_by AND pick421.discord_id<>?2
    AND ${eligible('pick421.discord_id')}
    AND pick421.discord_id NOT IN (SELECT actor FROM (${ids}) ${leading?'WHERE lead=1':''})
    AND ${search?`(pick421.discord_id=?5 OR instr(lower(pick421.username),lower(?5)) OR instr(lower(pick421.nick),lower(?5))
      OR instr(lower(pick421.global_name),lower(?5)) OR EXISTS(SELECT 1 FROM characters c421 WHERE c421.discord_id=pick421.discord_id
       AND c421.status='member' AND c421.verified_at IS NOT NULL AND instr(lower(c421.name),lower(?5))))`:
     'pick421.discord_id IN (SELECT value FROM json_each(?5))'}
    ORDER BY pick421.discord_id=?5 DESC, lower(pick421.username)=lower(?5) DESC, name, pick421.discord_id LIMIT 6`);
 const capable=async(id:string)=>leading?(await import('./raid-meta381')).checkLeader381(env,id):!!await deliveryRoles350(env,id);
 const current=async(ids:string[])=>{
   const [out]=await guildActorBatch219(env,a,[candidates(false).bind(...params,before.version,JSON.stringify(ids))]);
   return out.results as Person[];
 };
 if(op==='search'){
   if(typeof b.query!=='string'||b.query.trim().length<2||b.query.length>80||/[\x00-\x1f]/.test(b.query))
    throw new PlannerInput340('Enter at least two characters of a Discord or character name.');
   const [hits]=await guildActorBatch219(env,a,[candidates(true).bind(...params,before.version,b.query.trim())]);
   const names=hits.results as Person[];
   const allowed=await Promise.all(names.map(p=>capable(p.id)));
   const matches=await current(names.filter((_,i)=>allowed[i]).map(p=>p.id));
   const fresh=await read();
   return fresh.version===before.version?{...fresh,matches}:null;
 }
 const target=b.target;
 const reset=leading&&target==='';
 if(!reset&&(!snow343(target)||target===a.id))throw new PlannerInput340('Choose another member by their Discord user ID.');
 if(typeof target!=='string')return null;
 const remove=op==='revoke';
 if(!remove&&!leading&&op!=='review'&&op!=='grant'&&op!=='grantDate')return null;
 const currentAssistant=before.assistants.some(p=>p.id===target);
 if(!leading&&remove!==currentAssistant||reset&&!before.leader||target===before.leader?.id)return null;
 if(!remove){
   if(!reset&&!currentAssistant&&before.assistants.length>=(leading?8:before.maxAssistants))
     throw new PlannerInput340('Remove an assistant first. A raid can have up to eight delegates including its leader.');
   const candidate=reset?before.creator:(await current([target]))[0];
   if(!candidate||!reset&&!await capable(target))throw new PlannerInput340(leading?'Choose a verified current Olympus Forever raid leader.':'Choose a verified guild member with current access to Olympus Forever.');
   if(op==='review'||op==='reviewLeader'){
     const verified=reset?candidate:(await current([target]))[0];
     const fresh=await read();
     return verified&&fresh.version===before.version?{...fresh,candidate:verified}:null;
   }
 }
 if(!owner&&!await canManageTeam421(env,a,e))return null;
 // A single INSERT retires the earlier leader, then writes the selected
 // leader marker immediately before the active grant. It cannot leave a
 // half-applied change, reseat a player or reschedule a published date.
 const replacing=leading&&!!before.leader;
 // The original creator's legacy grant action remains compatible with
 // .373 weekly series. An assigned lead cannot request a carryover grant.
 const issued=owner&&op==='grant'?grant:dateGrant;
 const entries=[
   ...(replacing?[`(1,?6,${revoke})`]:[]),
   ...(leading&&!reset?[`(2,?4,'["raidLead381"]')`]:[]),
   ...(!reset?[`(3,?4,${remove?revoke:issued})`]:[])
 ];
 const previous=leading?`AND ${selected} IS ?6`:'';
 const check=remove?`?4 IN (SELECT actor FROM (${ids}) WHERE lead=0)`:
   reset?"?4=''":`?4<>?2 AND ${eligible('?4')} AND ?4<>(SELECT created_by FROM community_events WHERE id=?1)
     AND ?4 NOT IN (SELECT actor FROM (${ids}) ${leading?'WHERE lead=1':''})
     AND (SELECT COUNT(*) FROM (${ids}) WHERE actor<>?4 ${leading?'AND lead=0':''})<8`;
 const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`WITH decisions(ord,subject,fields) AS (VALUES ${entries.join(',')})
   INSERT INTO community_event_changes(event_id,action,actor,at,fields)
   SELECT ?1,'updated',subject,unixepoch(),fields FROM decisions
   WHERE ${permitted} AND (${state})=?5 ${previous} AND ${check} ORDER BY ord`)
   .bind(...params,target,before.version,...(leading?[before.leader?.id??null]:[]))]);
 return result.meta.changes===entries.length?read():null;
}

// Only the scheduler invokes this, within its atomic occurrence batch.
// A lost race never copies assistants into a pre-existing date or unrelated series.
export function inheritAssistants373(env:Env,from:string,to:string,nonce:string){
 return env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
   SELECT child.id,'updated',gr373.actor,unixepoch(),${grant} FROM community_event_changes gr373
   JOIN community_events ev373 ON ev373.id=gr373.event_id JOIN community_events child ON child.id=?2
   WHERE gr373.event_id=?1 AND ${active} AND ${scope} AND ${eligible('gr373.actor')}
     AND gr373.fields=${grant} AND NOT ${linkedLead}
     AND child.nonce=?3 AND child.op_id GLOB 'series336:*' AND child.created_by=ev373.created_by
   ORDER BY gr373.id LIMIT 8`).bind(from,to,nonce);
}
