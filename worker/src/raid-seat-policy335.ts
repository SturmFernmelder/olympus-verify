import type {Env} from './env';
import {queueApproval417} from './raid-approval-queue417';
import {offerSql374} from './raid-offers374';
import {APPLICATION_SPECS_219} from './application-specs219';
import {eventParticipantSql226} from './guild-event-owner226';
import {guildActorBatch219,type GuildActor219} from './guild-command-authority219';

export type SeatLimit335={kind:'role'|'class'|'spec';key:string;max:number};
export type SeatPolicy335={slot:string;version:number;limits:SeatLimit335[]};
const slots=['progression','farm','pickup'];
const roles=['tank','healer','damage'];
export function parseSeatLimits335(text:string):SeatLimit335[] {
 if(text.trim().toLowerCase()==='capacity only')return [];
 const limits:SeatLimit335[]=[];
 for(const line of text.trim().toLowerCase().split(/[\n,]+/)){
   const m=/^\s*([a-z]+)(?:\/([a-z-]+))?\s*=\s*(0|[1-9]\d?|100)\s*$/.exec(line);
   if(!m)throw Error('Use one limit per line, such as role/healer=2, priest=3 or priest/holy=1.');
   const category=m[1]!,part=m[2],kind=category==='role'?'role':part?'spec':'class';
   const valid=kind==='role'?!!part&&roles.includes(part):Object.hasOwn(APPLICATION_SPECS_219,category)&&(!part||APPLICATION_SPECS_219[category]!.some(s=>s.key===part));
   const key=kind==='role'?part!:category+(part?'/'+part:'');
   if(!valid||limits.some(v=>v.kind===kind&&v.key===key))throw Error('Choose each recognized role, class or class/spec once.');
   limits.push({kind,key,max:Number(m[3])});
 }
 if(limits.length>25)throw Error('Use at most 25 seat limits per template.');
 return limits;
}
export function checkedSeatPolicy335(v:unknown):SeatPolicy335{
 if(!v||typeof v!=='object')throw Error('The signup policy is unavailable.');
 const {slot,version,limits}=v as SeatPolicy335;
 if(!slots.includes(slot)||!Number.isSafeInteger(version)||version<1||version>1e9||!Array.isArray(limits)||limits.length>25)throw Error('The signup policy is unavailable.');
 const checked=parseSeatLimits335(limits.length?limits.map(l=>(l.kind==='role'?'role/':'')+l.key+'='+l.max).join('\n'):'capacity only');
 if(!limits.every((l,i)=>l.kind===checked[i]!.kind&&l.key===checked[i]!.key&&l.max===checked[i]!.max))throw Error('The signup policy is unavailable.');
 return {slot,version,limits:checked};
}
export function seatPolicyLabel335(p:SeatPolicy335){
 return p.slot+' v'+p.version+' · '+(p.limits.map(v=>(v.kind==='role'?'role/':'')+v.key+' ≤ '+v.max).join(' · ')||'event capacity only');
}
const marker="CASE WHEN json_valid(h.fields) THEN json_extract(h.fields,'$[0]') END='seatPolicy335'";
export const seatPolicySql335=(eventIdSql:string)=>"(SELECT json_extract(h.fields,'$[1]') FROM community_event_changes h WHERE h.event_id="+eventIdSql+' AND '+marker+' LIMIT 1)';
export function saveSeatSnapshot335(env:Env,eventId:string,nonce:string,policy:SeatPolicy335):D1PreparedStatement {
 return env.DB.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT e.id,'updated',NULL,unixepoch(),json_array('seatPolicy335',json(?3)) FROM community_events e WHERE e.id=?1 AND e.nonce=?2 AND "+seatPolicySql335('e.id')+' IS NULL')
   .bind(eventId,nonce,JSON.stringify(checkedSeatPolicy335(policy)));
}
// Eligibility is evaluated against the same transaction as the signup. A matching
// limit counts other assigned seats, so concurrent claims cannot reserve the last place twice.
export function seatFits335(otherRows:string){
 return `(WITH others AS MATERIALIZED (${otherRows}), limits AS MATERIALIZED (
   SELECT json_extract(j.value,'$.kind') kind,json_extract(j.value,'$.key') k,json_extract(j.value,'$.max') bound FROM json_each(c.policy,'$.limits') j)
   SELECT (c.capacity IS NULL OR (SELECT COUNT(*) FROM others)<c.capacity) AND NOT EXISTS(
     SELECT 1 FROM limits l WHERE
       (l.kind='role' AND c.role IS NULL) OR (l.kind IN('class','spec') AND c.cls IS NULL) OR
       (l.kind='spec' AND c.spec IS NULL AND l.k LIKE c.cls||'/%') OR
       (l.k=CASE l.kind WHEN 'role' THEN c.role WHEN 'class' THEN c.cls ELSE c.cls||'/'||c.spec END AND l.bound<=(
         SELECT COUNT(*) FROM others o WHERE l.k=CASE l.kind WHEN 'role' THEN o.role WHEN 'class' THEN o.cls ELSE o.cls||'/'||o.spec END))))`;
}
const autoMark="CASE WHEN json_valid(h.fields) THEN json_extract(h.fields,'$[0]') END='autoSeat335'";
export function automaticSeatSql335(signup:string){
 return `EXISTS(SELECT 1 FROM community_event_changes h WHERE h.event_id=${signup}.event_id AND h.actor=${signup}.discord_id AND ${autoMark} AND json_extract(h.fields,'$[1]')=${signup}.decision_revision)`;
}
const officerHoldMarker="CASE WHEN json_valid(h.fields) THEN json_extract(h.fields,'$[0]') END='guildSeatHold335'";
const attendingMarker="CASE WHEN json_valid(h.fields) THEN json_extract(h.fields,'$[0]') END='guildSeatIntent335'";
// A waitlisted signup uses a tentative status to release its place. Keep the
// member's own latest affirmative RSVP separate from every organizer decision.
export function recordAttending335(env:Env,event:string,member:string,nonce:string){
 return env.DB.prepare(`INSERT INTO community_event_changes(event_id,actor,action,at,fields)
   SELECT s.event_id,s.discord_id,'updated',unixepoch(),json_array('guildSeatIntent335',s.rsvp_starts_at,s.revision)
   FROM community_event_signups s JOIN community_events e ON e.id=s.event_id
   WHERE s.event_id=?1 AND s.discord_id=?2 AND s.write_nonce=?3 AND s.rsvp_starts_at=e.starts_at
     AND e.op_id NOT LIKE 'team316:%' AND ${seatPolicySql335('e.id')} IS NOT NULL`).bind(event,member,nonce);
}
export function attendingIntentSql335(signup:string){
 return `EXISTS(SELECT 1 FROM community_event_changes h WHERE h.event_id=${signup}.event_id AND h.actor=${signup}.discord_id
  AND CASE WHEN json_valid(h.fields) THEN json_type(h.fields)='array' AND json_array_length(h.fields)=3 AND json_extract(h.fields,'$[0]')='guildSeatIntent335'
      AND json_type(h.fields,'$[1]')='integer' AND json_extract(h.fields,'$[1]') BETWEEN 1 AND 253402300799
      AND json_extract(h.fields,'$[1]')=${signup}.rsvp_starts_at AND json_type(h.fields,'$[2]')='integer'
      AND json_extract(h.fields,'$[2]') BETWEEN 1 AND min(${signup}.revision,9007199254740991) ELSE 0 END
  AND ${signup}.rsvp_starts_at=(SELECT e.starts_at FROM community_events e WHERE e.id=${signup}.event_id))`;
}
// Preserve the officer disposition separately while the member is absent. The
// public signup, character details and any seat are released in this transaction.
export function captureWithdrawnHold335(env:Env,event:string,member:string,nonce:string){
 const signed="s.event_id=?1 AND s.discord_id=?2 AND s.write_nonce=?3 AND s.status='no' AND s.decision IN('bench','declined')";
 return [env.DB.prepare(`INSERT INTO community_event_changes(event_id,actor,action,at,fields)
   SELECT s.event_id,s.discord_id,'updated',unixepoch(),json_array('guildSeatHold335',s.decision_revision,s.rsvp_starts_at,s.decision,s.decided_at)
   FROM community_event_signups s WHERE ${signed}`).bind(event,member,nonce),
  env.DB.prepare(`UPDATE community_event_signups AS s SET decision=NULL,decided_by=NULL,decided_at=NULL WHERE ${signed}`).bind(event,member,nonce)];
}
export function restoreWithdrawnHold335(env:Env,event:string,member:string,nonce:string){
 const matching=`h.event_id=s.event_id AND h.actor=s.discord_id AND ${officerHoldMarker} AND
  json_extract(h.fields,'$[1]')=s.decision_revision AND json_extract(h.fields,'$[2]')=s.rsvp_starts_at AND json_extract(h.fields,'$[3]') IN('bench','declined')`;
 return env.DB.prepare(`UPDATE community_event_signups AS s SET (status,decision,decided_at,decision_revision)=
   (SELECT 'tentative',json_extract(h.fields,'$[3]'),json_extract(h.fields,'$[4]'),s.decision_revision+1 FROM community_event_changes h WHERE ${matching} LIMIT 1)
   WHERE s.event_id=?1 AND s.discord_id=?2 AND s.write_nonce=?3 AND s.status IN('yes','tentative') AND s.decision IS NULL AND EXISTS(SELECT 1 FROM community_event_changes h WHERE ${matching})`).bind(event,member,nonce);
}
export function pruneSeatRecords335(env:Env,event:string,member:string,nonce:string){
 return env.DB.prepare(`DELETE FROM community_event_changes AS h WHERE h.event_id=?1 AND h.actor=?2 AND EXISTS(SELECT 1 FROM community_event_signups s
  WHERE s.event_id=?1 AND s.discord_id=?2 AND s.write_nonce=?3 AND (
    (${officerHoldMarker} AND (s.status<>'no' OR s.decision_revision<>json_extract(h.fields,'$[1]') OR s.rsvp_starts_at<>json_extract(h.fields,'$[2]')))
    OR (${attendingMarker} AND (s.status='no' OR s.rsvp_starts_at IS NOT json_extract(h.fields,'$[1]') OR s.revision IS NOT json_extract(h.fields,'$[2]')))))`).bind(event,member,nonce);
}
export function forgetAutomaticSeat335(env:Env,event:string,member:string,nonce:string){
 return env.DB.prepare(`DELETE FROM community_event_changes AS h WHERE h.event_id=?1 AND h.actor=?2 AND ${autoMark}
 AND EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=?1 AND s.discord_id=?2 AND s.status='no' AND s.write_nonce=?3)`).bind(event,member,nonce);
}
export async function seatOutcome335(env:Env,a:GuildActor219,event:string):Promise<string|null>{
 const [d]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT s.status,s.decision,${seatPolicySql335('e.id')} policy FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
   WHERE e.id=?1 AND s.discord_id=?2 AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()`).bind(event,a.id)]);
 const row=d?.results[0] as {decision:string|null;status:string;policy:string|null}|undefined;
 if(!row?.policy)return null;
 return row.status==='no'?'You withdrew from this event.':row.decision==='accepted'?(row.status==='yes'?'Your raid seat is confirmed.':'Your seat is provisional. Open /raid hub to check your offer.'):row.decision==='bench'?
  'You are on the waitlist. Check your class and specialization under Class, spec & organizer note. An organizer can offer an open seat.':
  row.decision==='declined'?'The organizer declined this signup.':'Your tentative RSVP was saved.';
}
import {legacyPlaces392} from './raid-legacy392';
export function guildSeatStatements335(env:Env,event:string,member:string,proof:string,intent:'yes'|'tentative'|'maintain',detailRevision=0):D1PreparedStatement[]{
 const markerMatches=automaticSeatSql335('s');
 const others=`SELECT o.raid_role role,d.class_name cls,d.spec FROM community_event_signups o LEFT JOIN raid_signup_details333 d ON d.event_id=o.event_id AND d.discord_id=o.discord_id
 WHERE o.event_id=c.event AND o.discord_id<>c.member AND o.rsvp_starts_at=c.starts AND o.decision='accepted' AND o.status IN('yes','tentative') AND ${eventParticipantSql226(env,'o.discord_id')}`;
 const auth=detailRevision
    ?'d.revision=?3 AND changes()=1'
    :'s.write_nonce=?3';
 const decision=intent==='tentative'?'NULL':`CASE WHEN ${seatFits335(others)} THEN 'accepted' ELSE 'bench' END`;
 const mode=(intent==='maintain'||intent==='tentative')?markerMatches:"(s.decision IS NULL OR (s.decision='bench' AND "+markerMatches+"))";
 const change=env.DB.prepare(`WITH candidates AS MATERIALIZED (
 SELECT e.id event,s.discord_id member,e.capacity-${legacyPlaces392('e.id','s.discord_id')} AS capacity,e.starts_at starts,s.raid_role role,d.class_name cls,d.spec,${seatPolicySql335('e.id')} policy
 FROM community_event_signups s JOIN community_events e ON e.id=s.event_id LEFT JOIN raid_signup_details333 d ON d.event_id=e.id AND d.discord_id=s.discord_id
 WHERE e.id=?1 AND s.discord_id=?2 AND e.op_id NOT LIKE 'team316:%' AND e.status='scheduled' AND e.starts_at>unixepoch() AND s.rsvp_starts_at=e.starts_at AND s.status IN('yes','tentative') AND ${auth} AND ${mode}
 AND NOT ${offerSql374('s','e.starts_at')}),
 verdict AS MATERIALIZED (SELECT ${decision} val FROM candidates c WHERE policy IS NOT NULL)
 UPDATE community_event_signups SET (status,decision,decided_by,decided_at,decision_revision)=
 (SELECT CASE WHEN val='accepted' AND NOT EXISTS(
    SELECT 1 FROM community_events g WHERE g.id=?1 AND (g.op_id=g.id OR g.op_id GLOB 'series336:*')
   ) THEN 'yes' ELSE 'tentative' END,val,NULL,CASE WHEN val IS NOT NULL THEN unixepoch() END,decision_revision+1 FROM verdict)
 WHERE event_id=?1 AND discord_id=?2 AND EXISTS(SELECT 1 FROM verdict)`).bind(event,member,detailRevision||proof);
 const mark=env.DB.prepare(`INSERT INTO community_event_changes(event_id,actor,action,at,fields) SELECT s.event_id,s.discord_id,'updated',unixepoch(),json_array('autoSeat335',s.decision_revision) FROM community_event_signups s
 WHERE s.event_id=?1 AND s.discord_id=?2 AND changes()=1 AND s.decision IN('accepted','bench') AND s.decided_by IS NULL`).bind(event,member);
 const cleanup=env.DB.prepare(`DELETE FROM community_event_changes AS h WHERE h.event_id=?1 AND h.actor=?2 AND ${autoMark} AND NOT EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=?1 AND s.discord_id=?2 AND s.decision IS NOT NULL AND s.decided_by IS NULL AND s.decision_revision=json_extract(h.fields,'$[1]'))`).bind(event,member);
 // An automated selection offers the place. The applicant confirms it
 // with the same controls and deadline as a manual organizer decision.
 const offer=env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
   SELECT e.id,'updated',s.discord_id,s.decided_at,json_array('raidOffer374',s.decision_revision,e.starts_at)
   FROM community_event_signups s JOIN community_events e ON e.id=s.event_id
   WHERE changes()=1 AND e.id=?1 AND s.discord_id=?2 AND (e.op_id=e.id OR e.op_id GLOB 'series336:*')
    AND s.decision='accepted' AND s.status='tentative' AND s.rsvp_starts_at=e.starts_at
    AND s.decided_by IS NULL AND ${markerMatches}`).bind(event,member);
 return [change,mark,offer,queueApproval417(env,event),cleanup];
}
