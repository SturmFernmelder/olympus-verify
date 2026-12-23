import {movedRaid416} from './raid-move-queue416';
/** One bounded pass per signed series tick. Publication is the trigger, never
 * a draft, a seat assignment, a private team date or a historical thread.
 * The cursor has no account identifiers. The existing privacy ledger owns
 * every attempted dispatch, including an uncertain provider response. */
import { now } from './db';
import { rest } from './discord';
import type { Env } from './env';
import { ASMONGOLD_ID, validForeverInstall } from './forever-discord';
import { guildReaderUnavailableSql } from './guild-roster-directory';
import { messageOperationId, postPrivacyMessage, reserveNotice358 } from './privacy-provider-messages';
import { privacyCaptureFromColumns } from './privacy-serving-authority';
import { noticeChannel358, noticeRecipient358 } from './raid-approval358';
import { cutoffSql332 } from './raid-signup-deadline332';
import { isTargeted414 } from './raid-targeted-marker414';

const prefix = 'raid-alert370:';
const batch = 20;
const validId = /^[A-Za-z0-9_-]{22}$/;
const enabled = (env:Env) => validForeverInstall(env) && env.PRIVACY_ERASURE_ENABLED==='true' &&
  env.CHANNEL_NOTICES===noticeChannel358 && env.EVENT_DISCORD_DELIVERY==='on';
export const alertDue370 = "key GLOB 'raid-alert370:*'";
/** This statement runs in the same D1 transaction as the *first* confirmed
 * publication. Never overwrite an in-progress cursor on replay. */
export function alertQueue370(env:Env,id:string,receipt:string){
  if(!enabled(env))return [];
  return [env.DB.prepare(`INSERT OR IGNORE INTO site_settings(key,value,updated_at)
    SELECT ?1,json_object('cursor',0,'published',unixepoch(),'revision',e.revision,'thread',json_extract(?3,'$.threadId')),unixepoch()
    FROM community_events e JOIN site_settings s ON s.key='raid-forum342:'||e.id
    WHERE e.id=?2 AND s.value=?3 AND json_extract(s.value,'$.state')='posted' AND NOT ${isTargeted414('e')} AND NOT ${movedRaid416}
      AND (e.op_id=e.id OR e.op_id GLOB 'series336:*')
      AND NOT EXISTS(SELECT 1 FROM raid_team_events316 WHERE event_id=e.id)`)
    .bind(prefix+id,id,receipt)];
}

type Recipient = { cursor:number; subject:string; birth:string; privacy_generation:string|null;
  privacy_revision:number|null; privacy_state:string|null };
function recipients(env:Env,after:number,published:number,through:number){
  return env.DB.prepare(`SELECT a.rowid AS cursor, a.discord_id AS subject, u.account_incarnation birth,
    p.generation privacy_generation,p.state privacy_state,p.revision privacy_revision
    FROM site_applications a JOIN site_users u ON u.discord_id=a.discord_id
    LEFT JOIN privacy_subjects p ON p.subject_id=a.discord_id
    WHERE a.rowid>?1 AND a.rowid<=?3 AND a.status IN ('submitted','reviewing','accepted')
      AND u.in_server=1 AND u.denied=0 AND u.rejection_event_id IS NULL AND u.rejection_subject_key IS NULL
      AND u.rejection_scope IS NULL AND u.rejection_window_expired=0
      AND a.rejection_event_id IS NULL AND a.rejection_subject_key IS NULL AND a.rejection_scope IS NULL AND a.rejection_window_expired=0
      AND CASE WHEN json_valid(a.answers) THEN json_type(a.answers,'$.raidPings')='true'
        AND json_type(a.answers,'$.raidPingsAt')='integer'
        AND json_extract(a.answers,'$.raidPingsAt')>0 AND json_extract(a.answers,'$.raidPingsAt')<?2
        AND (SELECT count(*) FROM json_each(a.answers) WHERE key IN('raidPings','raidPingsAt'))=2 END
      AND NOT (${guildReaderUnavailableSql('a.discord_id')})
    ORDER BY a.rowid LIMIT ${batch}`).bind(after,published,through);
}

export async function advanceAlerts370(env:Env){
  if(!enabled(env))return 'disabled';
  const db=env.DB;
  const entry=await db.prepare('SELECT key,value FROM site_settings WHERE '+alertDue370+' ORDER BY updated_at,key LIMIT 1')
    .first<{key:string;value:string}>();
  if(!entry)return 'idle';
  const id=entry.key.slice(prefix.length);
  const drop=()=>db.prepare('DELETE FROM site_settings WHERE key=?1 AND value=?2').bind(entry.key,entry.value);
  const item=(()=>{try{return JSON.parse(entry.value);}catch{return null;}})();
  if(!validId.test(id)||!item||!Number.isSafeInteger(item.cursor)||item.cursor<0||
     !Number.isSafeInteger(item.published)||item.published>now()||item.published<=now()-86400||
     !Number.isSafeInteger(item.revision)||typeof item.thread!=='string'||!/^\d{17,20}$/.test(item.thread)){
    await drop().run(); return 'expired';
  }
  const event=db.prepare(`SELECT e.id FROM community_events e JOIN site_settings s ON s.key='raid-forum342:'||e.id
    WHERE e.id=?1 AND e.status='scheduled' AND e.publication_closed=0 AND e.revision=?2 AND NOT ${isTargeted414('e')} AND NOT ${movedRaid416}
      AND (e.op_id=e.id OR e.op_id GLOB 'series336:*') AND e.retain_until>unixepoch() AND ${cutoffSql332()}>unixepoch()
      AND NOT EXISTS(SELECT 1 FROM raid_team_events316 WHERE event_id=e.id)
      AND CASE WHEN json_valid(s.value) THEN json_extract(s.value,'$.state')='posted'
        AND json_extract(s.value,'$.revision')=?2 AND json_extract(s.value,'$.starts')=e.starts_at
        AND json_extract(s.value,'$.threadId')=?3 AND json_extract(s.value,'$.messageId')=?3 END`)
    .bind(id,item.revision,item.thread);
  const first=await db.batch<Recipient>([event,recipients(env,item.cursor,item.published,Number.MAX_SAFE_INTEGER)]);
  const rows=first[1]!.results;
  if(!first[0]!.results.length||!rows.length){await drop().run();return first[0]!.results.length?'empty':'done';}
  const channel=await rest<{id?:string;guild_id?:string;type?:number}>(env,'GET','/channels/'+noticeChannel358,undefined,1);
  if(channel?.id!==noticeChannel358||channel.guild_id!==ASMONGOLD_ID||channel.type!==0)return 'held';
  const active=new Set<string>();
  // Respect the Worker's connection budget and fail closed on provider errors.
  for(let i=0;i<rows.length;i+=4)await Promise.all(rows.slice(i,i+4).map(async row=>{
    if(await noticeRecipient358(env,row.subject))active.add(row.subject);
  }));
  if(active.size&&!await reserveNotice358(db,env.NOTICE_RATE_CAP))return 'held';
  const through=rows.at(-1)!.cursor;
  const claim=rows.length<batch?drop():db.prepare(`UPDATE site_settings SET value=json_set(value,'$.cursor',?3),
    updated_at=unixepoch() WHERE key=?1 AND value=?2`).bind(entry.key,entry.value,through);
  // Re-read both event and explicit consent after provider lookups. Only
  // the CAS winner may send. No uncertain send is automatically repeated.
  const last=await db.batch<Recipient>([event,recipients(env,item.cursor,item.published,through),claim]);
  if(!last[2]!.meta.changes||!last[0]!.results.length)return 'stale';
  const subjects=last[1]!.results.filter(r=>active.has(r.subject)&&rows.some(a=>a.cursor===r.cursor&&
    a.subject===r.subject&&a.birth===r.birth&&a.privacy_generation===r.privacy_generation))
    .map(row=>({subject:row.subject,capture:privacyCaptureFromColumns(row.subject,row)}));
  if(!subjects.length)return 'skipped';
  const users=subjects.map(ref=>ref.subject);
  const op=await messageOperationId('raid-alert370',JSON.stringify([id,item.thread,item.cursor]));
  const sent=await postPrivacyMessage(env,'notice',noticeChannel358,{
    content:users.map(u=>'<@'+u+'>').join(' ')+' New raid signups are open. [Open the raid planner](https://olympus.roachcouncil.com/#/community/raid-planner) · [Manage alerts](https://olympus.roachcouncil.com/#/apply)',
    allowed_mentions:{parse:[],users}
  },subjects,op);
  return sent?'posted':'held';
}
