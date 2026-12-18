import {mayConnectSql356} from './raid-transition356';
import type {Env} from './env';
import {now} from './db';
import {sign} from './site-core';
import {randomToken,qualifiesSql} from './community-context';
import {guildActorBatch219,guildActorFence219,type GuildActor219} from './guild-command-authority219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import type {CalendarEvent219} from './guild-calendar219';
import {OpsInput343} from './raid-ops-types343';

export function stale343():never{throw new OpsInput343('The raid or its settings changed. Refresh this tool and review the current details.');}
// Pairing settings contain public event IDs only. The two protected lists
// keep a separate short-lived, keyed preference record in raid-legacy392.
export async function reference343(env:Env,a:GuildActor219,e:CalendarEvent219,tool:'transfer'|'loot',value:string){
 const key='raid-tools343:'+tool+':'+e.id;
 const [current]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT value FROM site_settings WHERE key=?').bind(key)]);
 const raw=(current!.results[0] as {value:string}|undefined)?.value??null;
 const prior=raw?JSON.parse(raw) as {data:string;nonce:string;starts:number;retain:number}:null;
 const valid=prior?.starts===e.starts_at&&prior.retain>now()&&/^[\w-]{22}$/.test(prior.nonce)?prior:null;
 const manager=!!await retainedRaidOrganizer331(env,a,e,6);
 const until=value==='form'||value==='view'?now()+180:Number(value.slice(1,11));
 const token=async(action:string,data:string)=>action+until+data+':'+await sign(env.COOKIE_SECRET,'raid-reference343',
    JSON.stringify([key,raw,a.id,a.birth,a.version,a.generation,e.revision,e.starts_at,action,data,until]));
 async function assert(action:string,data:string){
   if(!Number.isSafeInteger(until)||until<=now()||until>now()+180||value!==await token(action,data))stale343();
 }
 async function commit(data:string){
   await assert('c',data);
   const m=manager&&await retainedRaidOrganizer331(env,a,e,7);
   if(!m)stale343();
   // Prevent a pairing from racing a queued or already dispatched Olympus post.
   // A disconnection always remains possible, including for historical rows.
   const unclaimed=tool==='transfer'&&data?` AND ${mayConnectSql356} AND NOT EXISTS(
     SELECT 1 FROM site_settings busy WHERE busy.key='raid-forum342:'||?1 AND
       CASE WHEN json_valid(busy.value) THEN json_extract(busy.value,'$.state') IS NOT 'none' ELSE 1 END)
     AND NOT EXISTS(SELECT 1 FROM site_settings n WHERE n.key='raid-native349:'||?1 AND
       CASE WHEN json_valid(n.value) THEN coalesce(json_extract(n.value,'$.mode'),'') NOT IN ('closed','refused') ELSE 1 END)`:'';
   const next=JSON.stringify({data,nonce:randomToken(),starts:e.starts_at,retain:e.retain_until});
   const [changed]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
    SELECT ?3,?4,unixepoch() FROM community_events e WHERE e.id=?1 AND e.revision=?2 AND e.retain_until>unixepoch()
    AND e.status='scheduled' AND e.op_id NOT LIKE 'team316:%' AND ?6=e.starts_at${unclaimed}
    AND (${m.sql}) AND ${qualifiesSql('?5')} AND ${guildActorFence219(env,a,5)} AND unixepoch()<?${8+m.values.length}
    AND (SELECT value FROM site_settings WHERE key=?3) IS ?${7+m.values.length}
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at,updated_by=NULL`)
    .bind(e.id,e.revision,key,next,a.id,e.starts_at,...m.values,raw,until)]);
   if(changed?.meta.changes!==1)stale343();
 }
 const hasStoredPair=tool==='transfer'&&typeof prior?.data==='string'&&prior.data.length>0;
 return {valid,manager,token,assert,commit,hasStoredPair,raw};
}
