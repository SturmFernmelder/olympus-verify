/** One Forever distribution per signed continuation, independent of the
 * guild-rank sweep and of opt-in signup thread publishing. No member data is
 * stored in the rotation. Each external writer owns its own durable claim. */
import type {Env} from './env';
import {now} from './db';
import {autoScope384,autoAuthority384,noTransfer384} from './event-scope384';
import {announceEvent384,eventNoticeDue384,eventNoticeExpiry384} from './event-announce384';
import {eventNoticeKey384,expiredNoticeSql394} from './event-notice-key384';
import {advanceNative349,nativeFormatDue387,ensureNative384,nativeLink384,terminalSignal405} from './raid-native349';
import {forumEnabled342} from './raid-forum342';
import {validForeverInstall,FOREVER_RAID_CHANNEL} from './forever-discord';
import {errorRef} from './log';
import {linkedDates389} from './raid-linked-config389';
import {advanceLinked389,linkedSignal389} from './raid-linked389';
import {approvalReady417} from './raid-approval-queue417';
import {moveReady416} from './raid-move-queue416';
export const moveSignal416='EXISTS(SELECT 1 FROM site_settings WHERE '+moveReady416+') OR EXISTS(SELECT 1 FROM site_settings k WHERE '+approvalReady417+')';
export {linkedSignal389};

const prefix='event-check384:';
const enabled=(env:Env)=>validForeverInstall(env)&&env.FOREVER_RAID_CHANNEL_ID===FOREVER_RAID_CHANNEL&&
  forumEnabled342(env)&&!!env.DISCORD_BOT_TOKEN;
// .384 stored an external listing collision as a revision hold until
// ends_at, without a nonce or a failure stage. It must still suppress
// native creation while allowing the bot's own announcement to be edited.
const collision=`(json_extract(attempt.value,'$.after')=e.ends_at AND
  json_type(attempt.value,'$.nonce') IS NULL AND json_type(attempt.value,'$.stage') IS NULL)`;
const suppressed=`CASE WHEN json_valid(attempt.value) THEN json_extract(attempt.value,'$.revision')=e.revision
  AND (${collision} OR COALESCE(json_extract(attempt.value,'$.duplicate'),0)=1) ELSE 0 END`;
const receipt=`(SELECT value FROM site_settings prior WHERE prior.key='${eventNoticeKey384}'||e.id)`;
const nativeDue=`(${autoScope384} AND NOT EXISTS(SELECT 1 FROM site_settings n
  WHERE n.key='raid-native349:'||e.id) AND (${noTransfer384} AND e.id NOT IN (${linkedDates389})) AND NOT (${suppressed}))`;
const due=`FROM community_events e LEFT JOIN site_settings attempt ON attempt.key='${prefix}'||e.id
  WHERE e.created_by IS NOT NULL AND e.retain_until>unixepoch() AND
    (attempt.key IS NULL OR (json_valid(attempt.value) AND
     (json_extract(attempt.value,'$.revision') IS NOT e.revision OR json_extract(attempt.value,'$.after')<=unixepoch()
       OR (${collision} AND ${receipt} IS NOT NULL))))
    AND (${nativeDue} OR ${eventNoticeDue384})`;
const stale=`key GLOB '${prefix}*' AND NOT EXISTS(SELECT 1 FROM community_events ce
  WHERE ce.id=substr(site_settings.key,${prefix.length+1}) AND ce.retain_until>unixepoch())`;
const expiredNotice=`EXISTS(SELECT 1 FROM site_settings x WHERE ${expiredNoticeSql394('x')}
  AND NOT EXISTS(SELECT 1 FROM privacy_provider_messages pm WHERE pm.operation_id=x.key
    AND pm.cleanup_requested=1 AND pm.state NOT IN ('removed','refused')))`;
export const calendarDue384=`(EXISTS(SELECT 1 ${due}) OR EXISTS(SELECT 1 FROM site_settings WHERE ${stale}) OR ${expiredNotice})`;
export const formatSignal387=()=>`EXISTS(SELECT 1 FROM site_settings WHERE ${nativeFormatDue387()}) OR ${terminalSignal405}`;

type Candidate={
 id:string; actor:string; revision:number; generation:string|null; status:'scheduled'|'cancelled'; community:number;
 title:string; details:string; starts:number; ends:number; notice:number; listing:number; suppressed:number; prior:string|null;
};
export async function distribute384(env:Env){
 if(!enabled(env))return 'disabled';
 const db=env.DB;
 // Isolate the reminder from normal calendar reconciliation. A delayed
 // preflight or ambiguous Discord receipt must not stall native edits.
 try{
   const state=await (await import('./raid-move416')).runMoves416(env);
   if(state!=='idle')console.info('raid_time_notice',state);
 }catch(error){console.warn('raid_time_notice_held',errorRef(error));}
 try{
   const state=await (await import('./raid-approval417')).runApprovals417(env);
   if(state!=='idle')console.info('raid_offer_notice',state);
 }catch(error){console.warn('raid_offer_notice_held',errorRef(error));}
 const e=await db.prepare(`SELECT e.id,e.created_by actor,e.revision,e.status,e.title,e.details,e.starts_at starts,e.ends_at ends,
    e.op_id='community370:'||e.id community,
    (SELECT generation FROM privacy_subjects WHERE subject_id=e.created_by) generation,
    ${eventNoticeDue384} notice,${nativeDue} listing,${suppressed} suppressed,${receipt} prior ${due}
    ORDER BY attempt.key IS NOT NULL,notice DESC,COALESCE(attempt.updated_at,0),e.starts_at,e.id LIMIT 1`).first<Candidate>();
 if(!e){
   // A cancellation read need not wait behind every five-minute calendar
   // edit. Keep the original lane as a fallback when publication is busy.
   const terminal=await advanceNative349(env,'terminal');
   if(terminal!=='idle')return terminal;
   const update=await advanceNative349(env,true);
   if(update!=='idle')return update;
   const linked=await advanceLinked389(env);
   if(linked!=='idle')return linked;
   await db.prepare(`DELETE FROM site_settings WHERE key IN(SELECT key FROM site_settings WHERE ${stale} LIMIT 10)`).run();
   await eventNoticeExpiry384(env);
   return 'idle';
 }
 const key=prefix+e.id;
 const lock=JSON.stringify({revision:e.revision,after:now()+300,nonce:crypto.randomUUID(),duplicate:e.suppressed||undefined});
 const lease=await db.prepare(`INSERT INTO site_settings(key,value,updated_at)
    SELECT ?1,?2,unixepoch() ${due} AND e.id=?3 AND e.revision=?4 AND e.created_by=?5
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
    WHERE site_settings.updated_by IS NULL`).bind(key,lock,e.id,e.revision,e.actor).run();
 if(!lease.meta.changes)return 'raced';
 const row={...e,community:!!e.community};
 const authorize=()=>autoAuthority384(env,row);
 if(!await authorize())return 'held';
 // Never substitute a listing belonging to another organizer. Announcements
 // can still link to the calendar if a native event cannot be created.
 const listing=e.listing?await ensureNative384(env,e.id,e.revision):null;
 const native=listing?.state==='live'?listing.id??null:
   e.notice&&!e.listing?await nativeLink384(env,e.id,e.revision):null;
 let notice='skipped';
 if(e.notice)try{notice=await announceEvent384(env,row,native,authorize,e.prior);}
 catch(error){console.warn('calendar_announcement_held',errorRef(error));notice='held';}
 // Suppress external duplicates for this revision. A preflight failure
 // only delays the next check. Uncertain sends have durable receipts.
 const duplicate=e.suppressed===1||listing?.state==='existing';
 const after=listing?.state==='held'||notice==='held'?now()+300:duplicate?e.ends:0;
 const stage=listing?.state==='held'?listing.stage??'source':undefined;
 if(after)await db.prepare('UPDATE site_settings SET value=?3 WHERE key=?1 AND value=?2')
   .bind(key,lock,JSON.stringify({revision:e.revision,after,stage,duplicate:duplicate||undefined})).run();
 else await db.prepare('DELETE FROM site_settings WHERE key=?1 AND value=?2').bind(key,lock).run();
 const result={listing:listing?.state??'skipped',notice,...(stage?{stage}:{})};
 console.info('forever_calendar',JSON.stringify(result));
 return result;
}
