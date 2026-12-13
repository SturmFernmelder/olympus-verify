/** A public card and each scheduled notice have independent one-use custody.
 * Never derive DELETE authority from site_settings. The creator is bound in
 * the native provider ledger before dispatch, including across erasure races. */
import type {Env} from './env';
import {PRIVACY_REPLAY,privacyProviderCustodyDatabase} from './privacy-serving-authority';
import {FOREVER_RAID_CHANNEL as channel} from './forever-discord';

type Sender={actor:string;generation:string|null;id:string};
type Kind='card'|'notice';
const purpose=(kind:Kind)=>kind==='card'?'event_publication':'event_reminder';
const name=(kind:Kind,id:string)=>'raid355:'+kind+':'+id;
const operation=(kind:Kind,id:string,ref:string)=>name(kind,id)+':'+ref;

// A collision must abort the batch. A rejected settings CAS must leave no
// authority for either a Discord request or a cleanup of someone else's post.
export async function claimPublic355(env:Env,write:D1PreparedStatement,s:Sender,kind:Kind,ref:string){
 const result=await env.DB.batch([write,env.DB.prepare(`INSERT INTO privacy_provider_messages
 (operation_id,purpose,subjects,channel_id,state,created_at,updated_at,retain_until)
 SELECT ?1,?2,json_array(json_object('id',?3,'g',?4)),?5,'claimed',unixepoch(),unixepoch(),unixepoch()+${PRIVACY_REPLAY}
 WHERE changes()=1`).bind(operation(kind,s.id,ref),purpose(kind),s.actor,s.generation,channel)]);
 return result[0]?.meta.changes===1&&result[1]?.meta.changes===1;
}

// Preserve a late Discord acknowledgement even after access or authorship
// was lost. Never clear the erase flag, replace a pointer or revive a DELETE.
export async function settlePublic355(env:Env,id:string,kind:Kind,ref:string,state:'known'|'refused'|'unknown',message:string|null=null){
 if((state==='known')!==(message!==null)||message!==null&&!/^[1-9]\d{16,19}$/.test(message))throw Error('raid_pointer_invalid');
 const result=await privacyProviderCustodyDatabase(env).prepare(`UPDATE privacy_provider_messages
 SET state=?4,message_id=?5,updated_at=unixepoch()
 WHERE operation_id=?1 AND purpose=?2 AND channel_id=?3
 AND (state IN('claimed','unknown') AND message_id IS NULL OR state='known' AND ?4='known' AND message_id=?5)`)
  .bind(operation(kind,id,ref),purpose(kind),channel,state,message).run();
 if(result.meta.changes!==1)throw Error('raid_pointer_held');
}

export function publicExpiry355(prefix:string,kind:Kind){
 const id=`substr(site_settings.key,${prefix.length+1})`;
 const expired=`NOT EXISTS(SELECT 1 FROM community_events e355 WHERE e355.id=${id} AND e355.retain_until>unixepoch())`;
 const start=`'raid355:${kind}:'||${id}`;
 const resolved=`NOT EXISTS(SELECT 1 FROM privacy_provider_messages m355
   WHERE m355.operation_id>=(${start}||':') AND m355.operation_id<(${start}||';')
    AND m355.state NOT IN('removed','refused'))`;
 return {
   due:`key GLOB '${prefix}*' AND ${expired} AND (CASE WHEN json_valid(value)
     THEN json_extract(value,'$.expired355') IS NULL END OR ${resolved})`,
   // Retain signed unresolved receipts for attended review, without
   // rescheduling them. The privacy cleanup lane verifies message ownership,
   // attempts one DELETE and uses GET-only reconciliation after uncertainty.
   async run(env:Env,row:{key:string;value:string}){
     const base=name(kind,row.key.slice(prefix.length));
     const matches=`key=?1 AND value=?2 AND ${expired}`;
     const out=await env.DB.batch([
       env.DB.prepare(`UPDATE privacy_provider_messages SET cleanup_requested=1,updated_at=unixepoch()
        WHERE operation_id>=?3 AND operation_id<?4 AND purpose=?5 AND channel_id=?6
        AND state NOT IN('removed','refused') AND cleanup_requested=0
        AND EXISTS(SELECT 1 FROM site_settings WHERE ${matches})`).bind(row.key,row.value,base+':',base+';',purpose(kind),channel),
       env.DB.prepare(`DELETE FROM site_settings WHERE ${matches} AND ${resolved}`).bind(row.key,row.value),
       env.DB.prepare(`UPDATE site_settings SET value=json_set(value,'$.expired355',1,'$.blocked',1),
         updated_at=unixepoch() WHERE ${matches} AND json_valid(value)`).bind(row.key,row.value)
     ]);
     return out[1]?.meta.changes?'expired':out[2]?.meta.changes?'cleanup':'raced';
   }
 };
}
