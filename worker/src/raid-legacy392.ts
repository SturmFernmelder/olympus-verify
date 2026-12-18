/** Two one-time handoffs. A source preference never writes an RSVP, serves
 * as membership proof, or replaces an Olympus decision. Only a leader's
 * explicit reservation consumes a place. */
import type {Env} from './env';
import {now} from './db';
import {privacySubjectKey,privacySubjectWritableSql} from './privacy-serving-authority';
import {eventParticipantSql226} from './guild-event-owner226';
import {cutoffSql332} from './raid-signup-deadline332';
import {isLinked389,links389} from './raid-linked-config389';
import {transitionMode356} from './raid-transition356';
import type {fetchTransfer391} from './raid-transfer-source391';
import {DISCORD_BOT_OWNER_225 as owner} from './discord-command-owner225';
import {validForeverInstall} from './forever-discord';

export const legacyPrefix392='raid-tools343:legacy392:';
const prefix=legacyPrefix392;
type Source=Awaited<ReturnType<typeof fetchTransfer391>>;
type Snapshot={id:string;revision:number;starts_at:number;created_by:string;actor:string;message_id:string;duration_min:number};
export const privacyReady392=(account:string,subject:string)=>`${privacySubjectWritableSql(account)}
 AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=${account} AND j.state<>'complete')
 AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers m WHERE m.subject_key=${subject} AND m.retain_until>unixepoch())`;

// Called only on a successful authorized source read. Keep the first
// position, time and role forever within this short-lived snapshot.
// Reordering, deletion, outages and reconnection never release a place.
// No provider labels, IDs, notes or names are saved. A keyed subject
// matches account erasure and a later first login without a fuzzy join.
export async function captureLegacy392(env:Env,e:Snapshot,s:Source,raw:string,guard:string,observed:number){
 const link=isLinked389(e.id)&&links389[e.id];
 if(!link||!link.signup||s.id!==link.signup||s.starts!==link.starts||s.ends!==link.ends||
    e.actor!==owner||e.created_by!==owner||e.message_id!==link.notice||e.starts_at!==link.starts||
    e.starts_at+e.duration_min*60!==link.ends||!validForeverInstall(env))return;
 const pair=JSON.parse(JSON.parse(raw)[0]);
 if(pair.data!==link.signup||pair.starts!==link.starts||pair.retain<=now()||!/^[\w-]{22}$/.test(pair.nonce))return;
 const rows=await Promise.all(Array.from(s.history,async([account,x])=>
   [account,await privacySubjectKey(env,account),x.position,x.entered,x.choice]));
 if(!rows.length){
   // An empty readable list suppresses stale prompts. Earlier records and
   // organizer reservations stay available for private review.
   await env.DB.prepare(`UPDATE site_settings SET value=json_remove(value,'$.latest'),updated_at=?4
    WHERE key GLOB '${prefix}'||?1||':*' AND updated_at<=?4 AND value->>'nonce'=?2 AND ${guard}=?3
     AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND revision=?5 AND status='scheduled'
      AND starts_at=?6 AND ends_at=?7 AND created_by=?8 AND starts_at>unixepoch())`)
     .bind(e.id,pair.nonce,raw,observed,e.revision,link.starts,link.ends,owner).run();
   return;
 }
 // One bounded insert/update. Keep every existing decision and the first
 // source observation. Missing entries simply stop receiving fresh prompts.
 await env.DB.prepare(`WITH incoming AS MATERIALIZED (
   SELECT value->>0 who,value->>1 subject,value->>2 pos,value->>3 entered,value->>4 choice FROM json_each(?2)
 )
 INSERT INTO site_settings(key,value,updated_at)
 SELECT '${prefix}'||e.id||':'||i.subject,json_object('origin',i.choice,'position',i.pos,'entered',i.entered,
    'latest',i.choice,'source',?4,'nonce',?5,'starts',e.starts_at,'retain',min(e.retain_until,e.ends_at+86400),
    'plan','protected','version',lower(hex(randomblob(16)))),?6
 FROM community_events e JOIN incoming i
 WHERE e.id=?1 AND e.status='scheduled' AND e.revision=?7 AND e.starts_at=?8 AND e.ends_at=?9
 AND e.created_by=?10 AND e.starts_at>unixepoch() AND e.retain_until>unixepoch() AND ${guard}=?3
 AND ${privacyReady392('i.who','i.subject')}
 ON CONFLICT(key) DO UPDATE SET value=json_set(site_settings.value,'$.latest',excluded.value->>'latest'),
    updated_at=excluded.updated_at
 WHERE site_settings.value->>'nonce'=?5 AND site_settings.value->>'source'=?4
   AND site_settings.value->>'starts'=?8 AND site_settings.updated_at<excluded.updated_at`)
   .bind(e.id,JSON.stringify(rows),raw,s.id,pair.nonce,observed,e.revision,link.starts,link.ends,owner).run();
}

export type PendingLegacy392={id:string;title:string;revision:number;choice:string};
// Use the same transaction and successful edit nonce as both calendar
// editors. Keep the original start, source, plan version and observation
// time intact. A later start must not age out either half of the pairing,
// and a shorter date must not retain preferences past its cleanup window.
export function retimeLegacy392(env:Env,id:string,nonce:string){
 if(!isLinked389(id)||!links389[id]?.signup)return [];
 return [env.DB.prepare(`UPDATE site_settings SET value=json_set(value,'$.retain',
   CASE WHEN key=?3 THEN e.retain_until ELSE min(e.retain_until,e.ends_at+86400) END)
   FROM community_events e WHERE e.id=?1 AND e.nonce=?2 AND e.status='scheduled'
   AND ((key=?3 AND updated_by IS NULL AND value->>'data'=?5)
     OR (key GLOB ?4 AND value->>'source'=?5))`)
   .bind(id,nonce,'raid-tools343:transfer:'+id,prefix+id+':*',links389[id]!.signup!)];
}

export async function pendingLegacy392(env:Env,account:string):Promise<PendingLegacy392[]>{
 const pairs=Object.entries(links389).filter(([,l])=>l.signup&&l.starts>now());
 if(!pairs.length||!validForeverInstall(env)||await transitionMode356(env)==='local')return [];
 const subject=await privacySubjectKey(env,account);
 const rows=await env.DB.prepare(`SELECT e.id,e.title,e.revision,h.value->>'latest' choice
 FROM json_each(?3) wanted JOIN community_events e ON e.id=wanted.value->>0
 JOIN site_settings h ON h.key='${prefix}'||e.id||':'||?2
 JOIN site_settings v ON v.key='raid-tools343:transfer:'||e.id AND v.updated_by IS NULL
 WHERE e.status='scheduled' AND e.created_by=?4 AND e.retain_until>unixepoch()
 AND h.value->>'source'=wanted.value->>1 AND e.starts_at=wanted.value->>2 AND e.ends_at=wanted.value->>3
 AND h.value->>'latest' IN ('tank','healer','melee','ranged','bench','tentative','absent')
 AND e.op_id NOT LIKE 'team316:%' AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
 AND e.starts_at>unixepoch() AND ${cutoffSql332()}>unixepoch()
 AND h.value->>'nonce'=v.value->>'nonce' AND h.value->>'source'=v.value->>'data'
 AND h.value->>'starts'=e.starts_at AND v.value->>'starts'=e.starts_at AND v.value->>'retain'>unixepoch()
 AND h.updated_at BETWEEN unixepoch()-1200 AND unixepoch() AND h.value->>'retain'>unixepoch()
 AND NOT EXISTS(SELECT 1 FROM site_settings newer WHERE newer.key GLOB '${prefix}*'
  AND newer.key GLOB '${prefix}'||e.id||':*' AND newer.updated_at>h.updated_at)
 AND NOT EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=e.id AND s.discord_id=?1)
 AND ${eventParticipantSql226(env,'?1')} AND ${privacyReady392('?1','?2')}
 ORDER BY e.starts_at`).bind(account,subject,JSON.stringify(pairs.map(([id,l])=>[id,l.signup,l.starts,l.ends])),owner).all<PendingLegacy392>();
 return rows.results;
}

export function withdrawLegacy392(env:Env,id:string,who:string,nonce:string){
 if(!isLinked389(id)||!links389[id]?.signup)return [];
 // The first reply may be No. It has decision revision zero, so clear
 // the hold in that same transaction to prevent revival on a later Yes.
 return [env.DB.prepare(`UPDATE site_settings SET updated_by=NULL,
   value=json_set(value,'$.plan','released','$.version',lower(hex(randomblob(16))))
   WHERE key GLOB '${prefix}'||?1||':*' AND updated_by=?2
    AND EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=?1 AND s.discord_id=?2
     AND s.write_nonce=?3 AND s.status='no')`).bind(id,who,nonce)];
}

// A leader decision on the actual RSVP supersedes the planning hold. An
// acceptance trades its own hold for a seat atomically. An explicit No always
// wins. Count by immutable event ID even through a time change, so an edit
// cannot temporarily lend a protected spot to a second player.
export function legacyPlaces392(event:string,except?:string){
 return `(SELECT count(*) FROM site_settings h392
 JOIN community_events day392 ON day392.id=${event}
 LEFT JOIN community_event_signups r392 ON r392.event_id=day392.id AND r392.discord_id=h392.updated_by
 WHERE h392.key GLOB '${prefix}*' AND h392.key GLOB '${prefix}'||day392.id||':*' AND h392.updated_by IS NOT NULL
 AND day392.ends_at>unixepoch()
 AND h392.value->>'plan'='reserved' AND r392.status IS NOT 'no' AND r392.decision IS NULL AND coalesce(r392.decision_revision,0)=0
 ${except?'AND h392.updated_by<>'+except:''})`;
}
