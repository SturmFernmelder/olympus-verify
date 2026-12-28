import {availableEventId398} from './event-tombstone398';
import {markTargeted414,isTargeted414} from './raid-targeted-marker414';
import {labelFence354,type LabelProof354} from './raid-category-authority354';
import {labelSql339,outcomes339} from './raid-attendance-label-data339';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import {assistant373,assistantSql373} from './raid-assistants373';
import {browserEventId340,originalWebRaidPlanner340} from './raid-web-authority340';
import {cutoffSql332,pausedAt341,scheduledCutoff341} from './raid-signup-deadline332';
import { eventParticipantSql226, eventParticipantNameSql226 } from './guild-event-owner226';
import { currentGroups376 } from './raid-groups376';
/** Signed Discord calendar adapter. Uses the existing event tables and privacy
 * families, but never calls the browser writer with a fabricated session. */
import type { Env } from './env';
import { now } from './db';
import { DB_NOW, communityFeatures, qualifiesSql, randomToken } from './community-context';
import type {raidOrganizerFence307} from './guild-roster-decisions307';
import { scanLimit } from './community-directory';
import { calendarRoom, EVENT_RETENTION_S, historyStatement, opHash, parseField, rsvpStatements, timeOf } from './community-events';
import { prepareRaidMeta381, raidMetaHistory381 } from './raid-meta381';
import { isoToSeconds, secondsToIso } from './community-time';
import {sign} from './site-core';
import { currentGuildActor219, guildActorBatch219, guildActorFence219, guildStaffNow219, guildCalendarRolesNow219, type GuildActor219 } from './guild-command-authority219';
import { attendanceUnlocked219, markerPrefix219, rsvpPreferenceSql219, RSVP_CHOICES_219, type RsvpChoice219 } from './guild-calendar-metadata219';
import {checkedSeatPolicy335,saveSeatSnapshot335,seatPolicySql335} from './raid-seat-policy335';

import {formSql338,formSnapshot338,readForm338} from './raid-signup-form-data338';
import type {Application417} from './raid-application417';
import {reserveKey343} from './raid-reserve-intent343';
import {profileInsert349,type ProfileSource349} from './raid-profiles349-source';

// Private card projection only. Earlier starts still count towards the signup
// cap, but a seat for an earlier time never appears as a current confirmation.
export interface CardTotals357 {
  confirmed:number; waitlisted:number; provisional:number; earlier:number;
  tank:number; healer:number; damage:number;
  my_answer:string|null; my_decision:string|null; my_role:string|null; my_earlier:number|null;
}
export interface CalendarEvent219 extends Partial<CardTotals357> { guild_raid?:number;community_event?:number;role_targets?:string|null;id:string;title:string;details:string;starts_at:number;duration_min:number;capacity:number|null;signup_cutoff:number;signup_deadline?:number;signup_paused_at?:number|null;status:string;revision:number;retain_until:number;created_at:number;publication_closed:number;yes:number;accepted:number;bench:number;own?:number;own_attendance:string|null;own_reason?:string|null;attendance_editable?:number;attendance_labels?:string|null;seat_policy?:string|null;signup_form?:string|null }
const ID=/^[A-Za-z0-9_-]{22}$/;
export function eventId219(value:unknown):string {if(typeof value!=='string'||!ID.test(value))throw Error('Choose an event ID from /raid list.');return value;}
export async function readCalendar219(env:Env,a:GuildActor219,id?:string,page=1,history=false,card=false):Promise<CalendarEvent219[]> {
 if(!communityFeatures(env).has('events'))throw Error('The guild calendar is switched off.');
 const scope=id?'id=?1':history?`?1 IS NULL AND starts_at<=${DB_NOW}`:`?1 IS NULL AND status='scheduled' AND starts_at>${DB_NOW}`;
 const current="s.rsvp_starts_at=p.starts_at",firm=current+" AND s.status='yes' AND s.decision='accepted'";
 const breakdown=card?`,
   SUM(${firm}) confirmed,
   SUM(${current} AND s.status IN ('yes','tentative') AND s.decision='bench') waitlisted,
   SUM(${current} AND s.status='tentative' AND s.decision='accepted') provisional,
   SUM(s.rsvp_starts_at IS NOT p.starts_at AND s.status<>'no') earlier,
   SUM(${firm} AND s.raid_role='tank') tank, SUM(${firm} AND s.raid_role='healer') healer,
   SUM(${firm} AND s.raid_role='damage') damage,
   MAX(CASE WHEN s.discord_id=?3 THEN s.status END) my_answer,
   MAX(CASE WHEN s.discord_id=?3 THEN COALESCE(${rsvpPreferenceSql219()},s.raid_role) END) my_role,
   MAX(CASE WHEN s.discord_id=?3 THEN s.decision END) my_decision,
   MAX(CASE WHEN s.discord_id=?3 THEN s.rsvp_starts_at IS NOT p.starts_at END) my_earlier`:'';
 const projection=card?`,COALESCE(s.confirmed,0) confirmed,COALESCE(s.waitlisted,0) waitlisted,
   COALESCE(s.provisional,0) provisional,COALESCE(s.earlier,0) earlier,
   COALESCE(s.tank,0) tank,COALESCE(s.healer,0) healer,COALESCE(s.damage,0) damage,
   s.my_answer,s.my_role,s.my_decision,s.my_earlier`:'';
 const order=history?'DESC':'ASC';
 const rows=await guildActorBatch219(env,a,[env.DB.prepare(`WITH page AS MATERIALIZED (
   SELECT id,title,details,starts_at,duration_min,capacity,role_targets,status,revision,retain_until,created_at,publication_closed,attendance_generation,
     (e.op_id=e.id OR e.op_id GLOB 'series336:*') guild_raid, (e.op_id='community370:'||e.id) community_event
     ,${pausedAt341()} signup_paused_at,${scheduledCutoff341()} signup_deadline,created_by=?3 AS own
     FROM community_events AS e WHERE op_id NOT LIKE 'team316:%' AND retain_until>${DB_NOW} AND ${scope}
     ORDER BY starts_at ${order},id ${order} LIMIT 6 OFFSET ?2
  ), signups AS (
   SELECT s.event_id,SUM(s.status='yes') AS yes,SUM(s.decision='accepted') AS accepted,SUM(s.decision='bench') AS bench${breakdown}
     FROM page p JOIN community_event_signups s ON s.event_id=p.id
     WHERE ${eventParticipantSql226(env,'s.discord_id')} GROUP BY s.event_id
  )
  SELECT p.*,${seatPolicySql335('p.id')} seat_policy,COALESCE(p.signup_paused_at,p.signup_deadline) signup_cutoff,COALESCE(s.yes,0) AS yes,COALESCE(s.accepted,0) AS accepted,COALESCE(s.bench,0) AS bench${projection},
    p.attendance_generation=0 AND p.status='scheduled' AND ?4=1 AND ${attendanceUnlocked219('p.id')} AND NOT EXISTS(SELECT 1 FROM community_event_attendance recorded WHERE recorded.event_id=p.id) AS attendance_editable,a.state AS own_attendance,a.reason_code AS own_reason,${labelSql339('p')} attendance_labels,${formSql338('p.id')} signup_form FROM page p LEFT JOIN signups s ON s.event_id=p.id
    LEFT JOIN community_event_attendance a ON a.event_id=p.id AND a.discord_id=?3 AND ?4=1 AND a.recorded_at>=p.starts_at AND p.starts_at<=${DB_NOW}
    ORDER BY p.starts_at ${order},p.id ${order}`).bind(id?eventId219(id):null,(page-1)*5,a.id,communityFeatures(env).has('attendance')?1:0)]);
 return rows[0]!.results as unknown as CalendarEvent219[];
}
export function raidCapacityText(e:CalendarEvent219):string {
 const open=e.status==='scheduled'&&e.starts_at>now();
 const places=(count:number,label:string)=>`${Math.max(0,count)} ${label} place${count===1?'':'s'}`;
 const capacity=e.capacity===null?'No fixed capacity':open&&e.signup_cutoff>now()
  ?e.guild_raid&&!e.seat_policy?`Signups open · ${places(e.capacity-e.accepted,'unassigned roster')} · Leaders select seats`:
   `${places(e.capacity-e.yes,'open signup')} · ${places(e.capacity-e.accepted,'unassigned roster')}`
  :`Capacity ${e.capacity}`;
 return `${capacity} · ${e.accepted} accepted · ${e.bench} on the officer waitlist`;
}
export function calendarStartUtc219(value:string):string {
 if(value.endsWith('Z'))return value;
 try {
  // Validate the wall-clock date before Date.parse can normalize an impossible date.
  timeOf(value.slice(0,-6)+'Z','invalid_starts_at');
  return secondsToIso(isoToSeconds(value));
 } catch {
  throw Error('Enter a valid ISO start time with whole seconds and Z or a UTC offset.');
 }
}
type EventSource219={slot:string;value:string}|{event:string;revision:number}|{poll:string;ref:string;raw:string;until:number};
type EventRequest219={interaction:string;source:EventSource219}|{webOperation:string;source:{basic:true;targeted414?:'single'|'weekly'}|{slot:string;value:string}|{event:string;revision:number}}|{source:ProfileSource349};
export async function createCalendar219(env:Env,a:GuildActor219,v:Record<string,unknown>,request?:EventRequest219,
 preview?:{id:string;until:number}):Promise<CalendarEvent219> {
 // A signed private draft uses the basic scheduling permission, never a
 // template's authority. Both DST choices share one creation identity.
 if(preview&&(request||a.guild!==OLYMPUS_FOREVER_ID||originalWebRaidPlanner340(env,a)||!ID.test(preview.id)||
   !Number.isSafeInteger(preview.until)||preview.until<=now()||preview.until>a.deadline))throw Error('Open a fresh raid preview.');
 // The basic /raid schedule command and hub modal are also open to verified
 // Forever planners. A setup copy, template or poll keeps its own authority.
 if(!communityFeatures(env).has('events')||!(request ? await guildStaffNow219(env,a) :
   await currentGuildActor219(env,a) && (await guildCalendarRolesNow219(env,a.id,a.guild)).scheduleRaid && await currentGuildActor219(env,a)))
   throw Error('Only a currently verified Raid Leader, Officer, High Councillor or site Admin can schedule events.');
 const at=now(),title=parseField('title',v.title,at) as string,details=parseField('details',v.details??'',at) as string;
 if(typeof v.starts!=='string'||!/(Z|[+-]\d\d:\d\d)$/.test(v.starts))throw Error('Include Z or a UTC offset in the start time.');
 const startsAt=parseField('startsAt',calendarStartUtc219(v.starts),at) as number;
 if(startsAt<=at)throw Error('Schedule a future start time.');
 const durationMin=parseField('durationMin',v.minutes,at) as number,capacity=parseField('capacity',v.capacity??null,at) as number|null;
 const roleTargets=parseField('roleTargets',v.roleTargets??null,at) as {tank:number;healer:number;damage:number}|null;
 if(roleTargets&&capacity!==null&&roleTargets.tank+roleTargets.healer+roleTargets.damage>capacity)throw Error('Requested roles must fit within the roster size.');
 if(request){
  const web=originalWebRaidPlanner340(env,a);
  const valid='webOperation' in request?web&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(request.webOperation):
   'interaction' in request?!web&&/^[1-9]\d{16,19}$/.test(request.interaction):'profile' in request.source;
  if(!valid)throw Error('Open the current scheduling form.');
 }
 const poll=request&&'poll' in request.source?request.source:null;
 const profile=request&&'profile' in request.source?await profileInsert349(env,a,request.source,startsAt,capacity):null;
 if(poll&&(!['progression','farm','pickup'].includes(poll.poll)||!/^[A-Za-z0-9_-]{20,24}$/.test(poll.ref)||
    !Number.isSafeInteger(poll.until)||poll.until<=at||poll.until>a.deadline))throw Error('Open the original availability poll.');
 // Multiple organizers or tied options share one event identity for this
 // original poll, including retry after a lost interaction response.
 const id=poll?(await sign(env.COOKIE_SECRET,'raid-poll-event336',a.guild+'/'+poll.poll+'/'+poll.ref)).slice(0,22):
  request&&'webOperation' in request?await browserEventId340(env,a,request.webOperation):
  request&&'interaction' in request?(await sign(env.COOKIE_SECRET,'raid-create-330',a.guild+'/'+a.id+'/'+request.interaction)).slice(0,22):profile?.id??preview?.id??randomToken();
 const pollKey=poll?'raid-availability331:'+a.guild+':'+poll.poll:'';
 const seatPolicy=request&&v.seatPolicy?checkedSeatPolicy335(v.seatPolicy):null;
 const signupForm=request&&v.signupForm?readForm338(v.signupForm):null;
 // Preserve the existing template and copy inputs for retries across deployments.
 const nonce=randomToken(),endsAt=startsAt+durationMin*60;
 const meta=await prepareRaidMeta381(env,a.id,v,request?('webOperation' in request?'Web planner':'Discord planner'):v.source381??'Discord planner',id);
 const targeted=request&&'basic' in request.source&&request.source.targeted414;
 const baseHash=await opHash({title,details,startsAt,durationMin,capacity,roleTargets,...(seatPolicy?{seatPolicy}:{}),...(signupForm?{signupForm}:{})},
   targeted?[...meta.key,'raidTargeted414',targeted]:meta.key);
 const hash=profile?await profile.hash(baseHash,seatPolicy,signupForm):baseHash;
 let sourceSql=preview?' AND ?14>'+DB_NOW:'',sourceArgs:(number|string)[]=preview?[preview.until]:[];
 if(request){
  const source=request.source;
  if('profile' in source){
   if(!profile)throw Error('Review the current creation profile.');
   sourceSql=profile.sql;
   sourceArgs=profile.args;
  }else if('basic' in source){
   if(!('webOperation' in request)||v.seatPolicy||v.signupForm)throw Error('Open the basic website raid form.');
    // In the same transaction as the marker. A second operation cannot
    // create or adopt a same-time raid, even across concurrent submissions.
    if(targeted)sourceSql=` AND NOT EXISTS(SELECT 1 FROM community_events
      WHERE starts_at=?5 AND title=?3 COLLATE NOCASE AND status='scheduled')`;
  }else if('slot' in source){
   if(!['progression','farm','pickup'].includes(source.slot))throw Error('Choose a current signup template.');
   sourceSql=' AND EXISTS(SELECT 1 FROM site_settings WHERE key=?14 AND value=?15)';
   sourceArgs=['raid-signup-template330:'+a.guild+':'+source.slot,source.value];
  }else if('poll' in source){
   sourceSql=" AND "+DB_NOW+"<?16 AND EXISTS(SELECT 1 FROM site_settings WHERE key=?14 AND value=?15 AND json_extract(value,'$.state')='finished' AND json_extract(value,'$.scheduled') IS NULL)";
   sourceArgs=[pollKey,source.raw,source.until];
  }else{
   sourceSql=` AND EXISTS(SELECT 1 FROM community_events WHERE id=?14 AND revision=?15 AND op_id NOT LIKE 'team316:%' AND retain_until>${DB_NOW})`;
   sourceArgs=[eventId219(source.event),source.revision];
  }
 }
 if(meta.leaderId){sourceSql+=meta.guard(14+sourceArgs.length,9);sourceArgs.push(meta.leaderId);}
 // Automatic Titan batches and signed weekly rollover already have separate
 // posting rules. Only a new reviewed guild date enrolls a one-off thread.
 let forum:D1PreparedStatement[]=[];
 if(!targeted&&a.guild===OLYMPUS_FOREVER_ID&&(preview||request||v.source381)){
   const {calendarForum417,publicRaid417}=await import('./raid-forum342');
   if(publicRaid417(title,meta.postId)&&(!capacity||!details.trim()))
     throw Error('Enter public raid details and the number of roster seats.');
   forum=await calendarForum417(env,{id,title,starts_at:startsAt,duration_min:durationMin,revision:1,
     actor:a.id,birth:a.birth,version:a.version,generation:a.generation,retain:endsAt+EVENT_RETENTION_S},nonce,meta.postId);
 }
 const out=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO community_events(id,op_id,op_hash,title,details,starts_at,duration_min,ends_at,capacity,role_targets,status,created_by,revision,nonce,created_at,updated_at,retain_until)
  SELECT ?1,?1,?2,?3,?4,?5,?6,?7,?8,?13,'scheduled',?9,1,?10,?11,?11,?12 WHERE ${guildActorFence219(env,a,9)} AND ${availableEventId398('?1')} AND ?5>${DB_NOW}${sourceSql} ON CONFLICT DO NOTHING`)
   .bind(id,hash,title,details,startsAt,durationMin,endsAt,capacity,a.id,nonce,at,endsAt+EVENT_RETENTION_S,roleTargets?JSON.stringify(roleTargets):null,...sourceArgs),historyStatement(env,id,'created',a.id,at,[],nonce),
   ...raidMetaHistory381(env,id,a.id,at,nonce,meta),
   ...(targeted?[markTargeted414(env,id,nonce)]:[]),
   ...(seatPolicy?[saveSeatSnapshot335(env,id,nonce,seatPolicy)]:[]),...(signupForm?[formSnapshot338(env,id,nonce,signupForm)]:[]),
   ...(profile?profile.rows(nonce):[]),
   ...forum,
  ...(poll?[env.DB.prepare(`UPDATE site_settings SET value=json_set(value,'$.scheduled',?3),updated_at=unixepoch() WHERE key=?1 AND value=?2 AND
   EXISTS(SELECT 1 FROM community_events WHERE id=?3 AND nonce=?4)`).bind(pollKey,poll.raw,id,nonce)]:[]),
  env.DB.prepare(`INSERT INTO audit(ts,actor,action,subject,details) SELECT ?1,?2,'community.event_created',?3,NULL WHERE EXISTS(SELECT 1 FROM community_events WHERE id=?3 AND nonce=?4)`).bind(at,a.id,id,nonce)]);
 if(out[0]?.meta.changes!==1){
   const replay=(request||preview)&&await guildActorBatch219(env,a,[env.DB.prepare(`SELECT 1 FROM community_events e WHERE id=?1 AND op_id=?1 AND created_by=?2 AND op_hash=?3${targeted?' AND '+isTargeted414('e'):''}`).bind(id,a.id,hash)]);
  if(!replay||!replay[0]?.results.length)throw Error('The event creation could not be confirmed. Check /raid list before scheduling again.');
 }
 const event=(await readCalendar219(env,a,id))[0];
 if(!event||(profile||preview||targeted)&&(event.revision!==1||event.status!=='scheduled'||event.starts_at!==startsAt||!event.own))throw Error('The created event readback is held. Check /raid list.');
 return event;
}
export async function rsvpCalendar219(env:Env,a:GuildActor219,id:string,revision:number,choice:string,importNonce?:string|{starts:number;until:number;invitation?:string;labels?:LabelProof354},application?:Application417):Promise<boolean> {
 if(!communityFeatures(env).has('events')||!(RSVP_CHOICES_219 as readonly string[]).includes(choice))throw Error('Choose Tank, Healer, Melee, Ranged, Tentative, Bench or Absent.');
 const pick=choice as RsvpChoice219,status=pick==='absent'?'no':['tentative','bench'].includes(pick)?'tentative':'yes';
 const raidRole=pick==='tank'?'tank':pick==='healer'?'healer':['melee','ranged'].includes(pick)?'damage':null;
 const nonce=randomToken(),at=now(),event=eventId219(id),success=`EXISTS(SELECT 1 FROM community_event_signups WHERE event_id=?1 AND discord_id=?2 AND write_nonce=?3)`;
 // An external RSVP is a new preference ONLY. Never replace an existing
 // response or apply a seat decision. The source must still be connected.
 const portable=typeof importNonce==='object'&&importNonce;
 if(importNonce!==undefined&&!portable&&(typeof importNonce!=='string'||!/^[A-Za-z0-9_-]{22}$/.test(importNonce)))return false;
 if(portable&&(!Number.isSafeInteger(portable.starts)||!Number.isSafeInteger(portable.until)||portable.until<=at))return false;
 const invitation=portable&&portable.invitation!==undefined;
 const labels=portable&&portable.labels;
 if(labels&&(invitation||labels.starts!==portable.starts))return false;
 if(invitation&&(!portable||typeof portable.invitation!=='string'||!/^[-\w]{22}$/.test(portable.invitation)))return false;
 const source=portable?` AND NOT EXISTS(SELECT 1 FROM community_event_signups WHERE event_id=?1 AND discord_id=?2)
   AND e.starts_at=CAST(${labels?"json_extract(?18,'$.starts')":invitation?"json_extract(?18,'$[0]')":'?18'} AS INTEGER) AND e.retain_until>unixepoch() AND unixepoch()<?14
   ${labels?'AND '+labelFence354(env,'?18','?2'):''}
   ${invitation?`AND EXISTS(SELECT 1 FROM site_settings iv WHERE iv.key='raid-tools343:invite354:'||?1||':'||json_extract(?18,'$[1]')
     AND iv.updated_by=?2 AND json_extract(iv.value,'$.retain')>unixepoch()
     AND (json_extract(iv.value,'$.revision')=e.revision OR json_extract(iv.value,'$.delivery') IN ('sent','held'))
     AND json_extract(iv.value,'$.starts')=e.starts_at
     AND json_extract(iv.value,'$.birth')=(SELECT account_incarnation FROM site_users WHERE discord_id=?2)
     AND json_extract(iv.value,'$.generation') IS (SELECT generation FROM privacy_subjects WHERE subject_id=?2))`:''}
   AND NOT EXISTS(SELECT 1 FROM raid_team_events316 WHERE event_id=e.id)
   AND EXISTS(SELECT 1 FROM characters WHERE discord_id=?2 AND verified_at IS NOT NULL AND status='member')
   AND ${cutoffSql332()}>unixepoch()`:importNonce?` AND NOT EXISTS(SELECT 1 FROM community_event_signups WHERE event_id=?1 AND discord_id=?2)
   AND EXISTS(SELECT 1 FROM site_settings WHERE key='raid-tools343:transfer:'||?1
     AND json_extract(value,'$.nonce')=?18 AND json_extract(value,'$.starts')=e.starts_at AND json_extract(value,'$.retain')>unixepoch())
   AND ${cutoffSql332()}>unixepoch()`:'';
 if(application&&(status==='no'||raidRole&&pick!==application.preference))return false;
 const statements=rsvpStatements(env,{eventId:event,me:a.id,status,application:application&&pick==='bench'?{...application,bench:true}:application,
   character:application?.character??null,raidRole:application?.raidRole??raidRole,keepChar:!application,keepRole:false,
   revision:application?.signupRevision??0,anyRevision:!importNonce&&!application,
   reserveKey:application?await reserveKey343(env,event,a.id,application.character.key):undefined,importPreference:labels?JSON.stringify(labels):portable?(invitation?JSON.stringify([portable.starts,portable.invitation]):String(portable.starts)):typeof importNonce==='string'?importNonce:undefined,eventRevision:revision,nonce,newRef:randomToken(),at,limit:scanLimit(env),fence:guildActorFence219(env,a,2)+source,sessionVersion:a.version,expiresAt:portable?Math.min(portable.until,a.deadline):a.deadline,remindMention:null});
 const result=await guildActorBatch219(env,a,application?[...statements]:[...statements,
  env.DB.prepare(`DELETE FROM community_event_changes WHERE event_id=?1 AND actor=?2 AND ${markerPrefix219('rsvp219')} AND ${success}`).bind(event,a.id,nonce),
  env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT ?1,'updated',?2,?4,?5 WHERE ${success}`).bind(event,a.id,nonce,at,JSON.stringify(['rsvp219',pick,nonce]))]);
 return (result[0]?.results[0] as {confirmed_nonce?:string}|undefined)?.confirmed_nonce===nonce;
}
export const ROSTER_PAGE_219 = 20;
type Manager381=Awaited<ReturnType<typeof raidOrganizerFence307>>;
// Private cards only. Both queries bind the viewer at ?5 and the organizer
// fence at ?6 onwards. Never expose a historical, absent or declined class.
export function rosterClassSql381(env:Env,a:GuildActor219,manager:Manager381):string {
 const organizer=manager?'('+manager.sql+') AND '+qualifiesSql('?5')+' AND '+guildActorFence219(env,a,5):'0';
 return `CASE WHEN e.status='scheduled' AND e.starts_at+60*e.duration_min>unixepoch()
   AND s.rsvp_starts_at=e.starts_at AND s.status IN ('yes','tentative') AND s.decision IS NOT 'declined'
   AND (s.discord_id=?5 OR (${organizer})) THEN d.class_name END`;
}
export async function calendarRoster219(env:Env,a:GuildActor219,id:string,page=1,event?:CalendarEvent219,manager:Manager381=null):Promise<Record<string,unknown>[]> {
 const grouped=a.guild===OLYMPUS_FOREVER_ID&&event?.id===id;
 // Sort before pagination. A damage signup without a current melee/ranged
 // preference belongs in Flexible. Never infer a role from class or spec.
 const roleOrder=grouped?`CASE WHEN s.status='no' THEN 5 ELSE CASE COALESCE(preference,s.raid_role)
    WHEN 'tank' THEN 0 WHEN 'healer' THEN 1 WHEN 'melee' THEN 2 WHEN 'ranged' THEN 3 ELSE 4 END END,`:'';
 const out=await guildActorBatch219(env,a,[env.DB.prepare(`WITH ${currentGroups376(env)}
  SELECT ${eventParticipantNameSql226(env,'u')} display_name,g.party,s.character_name,s.status,s.raid_role,s.decision,s.rsvp_starts_at IS NOT e.starts_at AS earlier,${rsvpPreferenceSql219()} AS preference,
  ${grouped?rosterClassSql381(env,a,manager)+' AS cls,':''}
  own.state attendance,
  own.reason_code,
  CASE WHEN ?3=1 AND s.discord_id=?5 THEN 1 ELSE 0 END attendance_visible
  FROM community_event_signups s JOIN site_users u ON u.discord_id=s.discord_id JOIN community_events e ON e.id=s.event_id
  LEFT JOIN groups376 g ON g.discord_id=s.discord_id
  ${grouped?'LEFT JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id':''}
  LEFT JOIN community_event_attendance own ON own.event_id=e.id AND own.discord_id=s.discord_id AND s.discord_id=?5 AND ?3=1
    AND own.recorded_at>=e.starts_at AND e.starts_at<=${DB_NOW}
  WHERE s.event_id=?1 AND (?4 IS NULL OR e.revision=?4) AND ${eventParticipantSql226(env,'s.discord_id')}
  AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>${DB_NOW} ORDER BY ${roleOrder}s.updated_at,s.discord_id LIMIT ${ROSTER_PAGE_219+1} OFFSET ?2`).bind(
   eventId219(id),(page-1)*ROSTER_PAGE_219,communityFeatures(env).has('attendance')?1:0,grouped?event.revision:null,a.id,...(grouped&&manager?manager.values:[]))]);
 return out[0]!.results as Record<string,unknown>[];
}
export async function attendanceCalendar219(env:Env,a:GuildActor219,id:string,action:string,target:unknown,state:unknown,expected?:Pick<CalendarEvent219,'starts_at'|'revision'>):Promise<boolean> {
 const event=eventId219(id);
 if(!communityFeatures(env).has('attendance'))throw Error('Attendance is disabled.');
 const staff=await guildStaffNow219(env,a);
 if(!staff&&(a.guild!==OLYMPUS_FOREVER_ID||!await assistant373(env,a.id,event)))throw Error('Attendance requires current staff access or an assistant assigned to this raid.');
 // The nonce authorizes only the remainder of this one atomic batch.
 const authority=staff?'1':assistantSql373('?1','?2');
 const nonce=randomToken(),at=now(),limit=scanLimit(env);
 if(action==='lock') {
  const out=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
   SELECT id,'updated',?2,?3,?4 FROM community_events WHERE id=?1 AND op_id NOT LIKE 'team316:%' AND status='scheduled' AND starts_at<=${DB_NOW} AND retain_until>${DB_NOW}
    AND ${attendanceUnlocked219('community_events.id')} AND ${guildActorFence219(env,a,2)} AND (${authority})
    AND (?5 IS NULL OR (revision=?5 AND starts_at=?6))`).bind(event,a.id,at,JSON.stringify(['attendance219','locked',nonce]),expected?.revision??null,expected?.starts_at??null),
   env.DB.prepare(`INSERT INTO audit(ts,actor,action,subject,details) SELECT ?1,?2,'community.attendance_locked',?3,NULL WHERE changes()=1`).bind(at,a.id,event)]);
  return out[0]?.meta.changes===1;
 }
 if(action!=='record'||typeof target!=='string'||!/^[0-9]{17,20}$/.test(target)||!outcomes339.some(s=>s===state)||((state==='late'||state==='left_early')&&a.guild!==OLYMPUS_FOREVER_ID))throw Error('Select an existing signup and an explicit observed attendance state.');
 const reason=state==='late'||state==='left_early'?state:null,canonical=reason?'present':state;
 const targetStanding=`${eventParticipantSql226(env,'?3')} AND (EXISTS(SELECT 1 FROM community_event_signups WHERE event_id=?1 AND discord_id=?3) OR EXISTS(SELECT 1 FROM community_event_attendance WHERE event_id=?1 AND discord_id=?3) OR EXISTS(SELECT 1 FROM community_profiles WHERE discord_id=?3 AND listed=1))`;
 const admitted=`EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND attendance_nonce=?5)`;
 const out=await guildActorBatch219(env,a,[env.DB.prepare(`UPDATE community_events SET attendance_nonce=?5 WHERE id=?1 AND op_id NOT LIKE 'team316:%' AND status='scheduled' AND starts_at<=${DB_NOW} AND retain_until>${DB_NOW}
  AND ${attendanceUnlocked219('community_events.id')} AND ${guildActorFence219(env,a,2)} AND (${authority}) AND ${targetStanding} AND ${calendarRoom('json_array(?3)','?6')} AND (?7 IS NULL OR (revision=?7 AND starts_at=?8))`).bind(event,a.id,target,canonical,nonce,limit,expected?.revision??null,expected?.starts_at??null),
  env.DB.prepare(`INSERT INTO community_event_attendance(event_id,discord_id,state,source,reason_code,recorded_by,recorded_at,revision,write_nonce)
   SELECT ?1,?3,?4,'officer',?6,?2,${DB_NOW},1,?5 WHERE ${admitted} ON CONFLICT(event_id,discord_id) DO UPDATE SET state=excluded.state,source='officer',reason_code=excluded.reason_code,recorded_by=excluded.recorded_by,recorded_at=excluded.recorded_at,revision=community_event_attendance.revision+1,write_nonce=excluded.write_nonce`).bind(event,a.id,target,canonical,nonce,reason),
  env.DB.prepare(`UPDATE community_events SET attendance_generation=attendance_generation+1 WHERE id=?1 AND attendance_nonce=?2`).bind(event,nonce),
  env.DB.prepare(`INSERT INTO audit(ts,actor,action,subject,details) SELECT ${DB_NOW},?2,'community.attendance',?1,NULL WHERE ${admitted}`).bind(event,a.id,target,state,nonce)]);
 if(!await currentGuildActor219(env,a))throw Error('Attendance readback is held. Reload the calendar before another action.');
 return out[0]?.meta.changes===1;
}
