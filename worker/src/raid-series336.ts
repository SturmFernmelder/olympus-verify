import {availableEventId398} from './event-tombstone398';
import {isTargeted414,markTargeted414} from './raid-targeted-marker414';
import {publicDestination384} from './event-scope384';
import {dueOffers374,expireOffers374} from './raid-offers374';
import {inheritAssistants373} from './raid-assistants373';
import type {Env} from './env';
import {now} from './db';
import {communityFeatures,randomToken} from './community-context';
import {guildActorBatch219,guildActorFence219,guildOrganizerMemberNow219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {OLYMPUS_FOREVER_ID,FOREVER_RAID_CHANNEL,validForeverInstall} from './forever-discord';
import {nicknameSignal392} from './forever-reminder392';
import {discordMemberFenceSql} from './discord-member-fence219';
import {discordCommandOwner225} from './discord-command-owner225';
import {sign} from './site-core';
import {EVENT_RETENTION_S,opHash,parseField} from './community-events';
import {weeklyRaidStarts316} from './raid-team-calendar316';
import {scheduledCutoff341,deadlineRows332} from './raid-signup-deadline332';
import {checkedSeatPolicy335,saveSeatSnapshot335} from './raid-seat-policy335';
import {parseTargets333} from './raid-signup-details333';

import {formSql338,formSnapshot338,readForm338} from './raid-signup-form-data338';
import {alertDue370,advanceAlerts370} from './raid-alerts370';
import {advanceRaidAnnouncement375,announcementDue375} from './raid-announcement-refresh375';
import {forumDue342,advanceForum342,advanceForumRefresh375,forumRefreshDue375} from './raid-forum342';
import {opsDue343,advanceOps343} from './raid-background343';
import {cancelQueued343,prepareSeriesPost343,seriesSeal349,type Publication343} from './raid-recurring343';
import {errorRef} from './log';

import {cadenceDays354} from './raid-cadence354';

const prefix='raid-series336:', tag='seriesTemplate336', alias='seriesMember336';
const uid=/^[A-Za-z0-9_-]{22}$/,day=86400, ahead=21*day;
const shape=(h:string,mode:string)=>`CASE WHEN json_valid(${h}.fields) THEN json_extract(${h}.fields,'$[0]') END='${mode}'`;
type Source={title:string;details:string;duration:number;capacity:number|null;targets:string|null;cutoff:number;seat:string|null;composition:string|null;form?:string|null;targeted414?:boolean};
type State={anchor:string;zone:string;wall:string;weeks:number;revision:number;due:number;check:number;status:'active'|'held';publication?:Publication343};
type Raw={key:string;value:string;at:number};
type Origin={actor:string;signature:string;profile:string;birth:string;version:number;generation:string|null};
const enabled=(env:Env)=>validForeverInstall(env)&&env.FOREVER_RAID_CHANNEL_ID===FOREVER_RAID_CHANNEL&&communityFeatures(env).has('events');
const dueSeries="(key GLOB 'raid-series336:*' OR key GLOB 'team-series338:*') AND CASE WHEN json_valid(value) THEN json_extract(value,'$.due')<=unixepoch() AND json_extract(value,'$.check')<=unixepoch() END";
const seriesQuery=()=>'SELECT 1 FROM site_settings WHERE ('+dueSeries+') OR ('+forumDue342+') OR ('+opsDue343+') OR ('+alertDue370+') UNION ALL SELECT 1 WHERE '+forumRefreshDue375+' OR '+announcementDue375+' UNION ALL '+dueOffers374;
export async function seriesDue336(env:Env){
 return enabled(env)&&!!await env.DB.prepare(seriesQuery()).first();
}

// Keep the Native preflight at two statements, including the roster freshness
// read. Each due lane gets its own signed, single-use continuation and budget.
export async function calendarSignals384(env:Env,series:boolean){
 if(!enabled(env))return null;
 const calendar=env.EVENT_DISCORD_DELIVERY==='on'&&env.DISCORD_BOT_TOKEN?
   await import('./event-dispatch384'):null;
 if(!series&&!calendar)return null;
 // Keep each branch below D1's expression depth limit within a single statement.
 const {results}=await env.DB.prepare('SELECT '+(series?'EXISTS('+seriesQuery()+')':'0')+' series, '+
    (calendar?calendar.calendarDue384:'0')+' calendar, '+nicknameSignal392(env)+' nickname'+
    (calendar?' UNION ALL SELECT 0,1,0 WHERE '+calendar.formatSignal387()+
      ' UNION ALL SELECT 0,1,0 WHERE '+calendar.linkedSignal389()+
      ' UNION ALL SELECT 0,1,0 WHERE '+calendar.moveSignal416:''))
  .all<{series:number;calendar:number;nickname:number}>();
 return {series:results[0]!.series,calendar:results.some(r=>r.calendar)?1:0,nickname:results[0]!.nickname};
}
const proof=(env:Env,id:string,actor:string,birth:string,generation:string|null,profile:string)=>sign(env.COOKIE_SECRET,'weekly-raid-series-336',JSON.stringify([id,actor,birth,generation,profile]));
export {proof as seriesProof349};
export function seriesRule336(zone:string,wall:string,weeks:number){
 if(!cadenceDays354(weeks)||typeof zone!=='string'||zone.length>64)throw Error('Choose 1 to 24 days and a valid IANA time zone.');
 let canonical:string;
 try{canonical=new Intl.DateTimeFormat('en-US',{timeZone:zone}).resolvedOptions().timeZone;}catch{throw Error('Choose an IANA time zone such as America/Chicago.');}
 const first=weeklyRaidStarts316(wall,canonical,1)[0]!;
 return {zone:canonical,wall,weeks,first};
}
function advanceWall(wall:string,weeks:number,n=1){
 return new Date(Date.parse(wall+':00Z')+n*cadenceDays354(weeks)*day*1000).toISOString().slice(0,16);
}
/** Gaps and folds are skipped; the chosen wall clock is kept on both sides. */
export function nextSeries336(s:Pick<State,'wall'|'weeks'|'zone'>,after:number){
 let wall=s.wall;
 if(!cadenceDays354(s.weeks))throw Error('The series cadence is unavailable.');
 const skip=Math.max(0,Math.floor((after-Date.parse(wall+':00Z')/1000)/(cadenceDays354(s.weeks)*day))-1);
 if(skip)wall=advanceWall(wall,s.weeks,skip);
 for(let k=0;k<5;k++,wall=advanceWall(wall,s.weeks)){
   try{const at=weeklyRaidStarts316(wall,s.zone,1)[0]!;if(at>after)return {wall,at};}catch{/* Skip transition hours. */}
 }
 throw Error('The next local occurrence is unavailable.');
}
async function readState(env:Env,a:GuildActor219,event:string){
 const rows=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT s.key,s.value,s.updated_at at FROM site_settings s JOIN community_event_changes h
   ON s.key=?2||json_extract(h.fields,'$[1]') WHERE h.event_id=?1 AND ${shape('h',alias)} LIMIT 1`).bind(event,prefix)]);
 return rows[0]?.results[0] as Raw|undefined;
}
function pointer(raw:Raw):State{
 const s=JSON.parse(raw.value) as State;
 if(!uid.test(s.anchor)||!uid.test(raw.key.slice(prefix.length))||!Number.isSafeInteger(s.revision)||s.revision<1||!['active','held'].includes(s.status)||
    !Number.isSafeInteger(s.due)||!Number.isSafeInteger(s.check)||!cadenceDays354(s.weeks)||typeof s.wall!=='string'||typeof s.zone!=='string')throw Error('The series configuration is held.');
 return s;
}
export async function seriesView336(env:Env,a:GuildActor219,event:string){
 if(!enabled(env)||a.guild!==OLYMPUS_FOREVER_ID||!uid.test(event)||!await guildStaffNow219(env,a))throw Error('Use your organizer account in Olympus Forever.');
 const rows=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT created_by=?2 own,revision,starts_at starts,status FROM community_events WHERE id=?1
   AND op_id NOT LIKE 'team316:%' AND retain_until>unixepoch()`).bind(event,a.id)]);
 const e=rows[0]?.results[0] as {own:number;revision:number;starts:number;status:string}|undefined;
 if(!e)throw Error('Open a retained guild calendar event.');
 const raw=await readState(env,a,event),s=raw?pointer(raw):null;
 if(!e.own&&(!raw||!(env.SITE_ADMINS??'').split(',').map(x=>x.trim()).includes(a.id)))throw Error('Open a series you organize.');
 return {e,raw,s};
}
export async function listSeries336(env:Env,a:GuildActor219,page:number){
 if(!enabled(env)||a.guild!==OLYMPUS_FOREVER_ID||!Number.isInteger(page)||page<1||page>3||!await guildStaffNow219(env,a))throw Error('Open the recurring series list in Olympus Forever.');
 const admin=(env.SITE_ADMINS??'').split(',').map(s=>s.trim()).includes(a.id);
 const result=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT e.id,e.title,e.revision,json_extract(s.value,'$.zone') zone FROM site_settings s
   JOIN community_events e ON e.id=json_extract(s.value,'$.anchor') WHERE s.key GLOB 'raid-series336:*' AND e.retain_until>unixepoch() AND e.op_id NOT LIKE 'team316:%'
   AND (e.created_by=?1 OR ?2=1) ORDER BY e.starts_at,e.id LIMIT 21 OFFSET ?3`).bind(a.id,admin?1:0,(page-1)*20)]);
 return result[0]!.results as unknown as {id:string;title:string;revision:number;zone:string}[];
}
export async function configureSeries336(env:Env,a:GuildActor219,event:string,eventRevision:number,seriesRevision:number,op:{zone:string;wall:string;weeks:number}|null,
  targetedSignup414=false){
 const {e,raw,s}=await seriesView336(env,a,event);
 if(e.revision!==eventRevision||(s?.revision??0)!==seriesRevision)throw Error('The event or series changed. Open the current series controls.');
 const gate=guildActorFence219(env,a,2);
 if(!op){
   if(!raw)throw Error('This event has no active series.');
   const admin=(env.SITE_ADMINS??'').split(',').map(s=>s.trim()).includes(a.id);
   const stopped=await guildActorBatch219(env,a,[env.DB.prepare(`DELETE FROM site_settings WHERE key=?1 AND value=?3 AND ${gate}
     AND EXISTS(SELECT 1 FROM community_events e WHERE e.id=?4 AND e.revision=?5 AND e.retain_until>unixepoch() AND e.op_id NOT LIKE 'team316:%' AND (e.created_by=?2 OR ?6=1))`)
     .bind(raw.key,a.id,raw.value,event,eventRevision,admin?1:0),
     env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT ?1,'updated',?2,unixepoch(),json_array('seriesEnrollment336','stop') WHERE changes()=1`).bind(event,a.id),
     env.DB.prepare(`DELETE FROM community_event_changes AS h WHERE event_id=?1 AND ${shape('h',tag)} AND changes()=1`).bind(s!.anchor),
     ...cancelQueued343(env,raw.key,s?.publication)]);
   if(!stopped[0]?.meta.changes)throw Error('The series changed. Reopen the organizer panel.');
   return;
 }
 if(!e.own)throw Error('Only the current series organizer can authorize new occurrences.');
 if(!raw&&(e.status!=='scheduled'||e.starts<=now()))throw Error('Choose an upcoming scheduled raid to start a series.');
 const r=seriesRule336(op.zone,op.wall,op.weeks),at=now();
 const key=raw?.key??(prefix+randomToken()),id=key.slice(prefix.length),anchor=s?.anchor??event;
 const source=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT e.title,e.details,e.duration_min duration,e.capacity,e.role_targets targets,${isTargeted414('e')} targeted,
    ${formSql338('e.id')} form,CAST((e.starts_at-${scheduledCutoff341()})/60 AS INTEGER) cutoff,e.starts_at starts,e.retain_until retainUntil,
    (SELECT CASE COUNT(*) WHEN 0 THEN NULL WHEN 1 THEN json_extract(h.fields,'$[1]') ELSE 'invalid' END FROM community_event_changes h WHERE h.event_id=e.id AND ${shape('h','seatPolicy335')}) seat,
    (SELECT CASE COUNT(*) WHEN 0 THEN NULL WHEN 1 THEN json_extract(h.fields,'$[1]') ELSE 'invalid' END FROM community_event_changes h WHERE h.event_id=e.id AND ${shape('h','compositionTargets333')}) composition
    FROM community_events e WHERE e.id=?1 AND e.created_by=?2 AND e.op_id NOT LIKE 'team316:%' AND ${publicDestination384} AND e.retain_until>unixepoch()`).bind(anchor,a.id)]);
 const seed=source[0]?.results[0] as (Source&{starts:number;retainUntil:number;targeted:number})|undefined;
 if(!seed||!Number.isSafeInteger(seed.cutoff)||seed.cutoff<0||seed.cutoff>43200)throw Error('Open an event with a current signup policy.');
 if(!raw){
   if(seed.form)readForm338(JSON.parse(seed.form));
   if(seed.seat!==null)checkedSeatPolicy335(JSON.parse(seed.seat));
   if(seed.composition!==null)parseTargets333(seed.composition,seed.capacity);
 }
 if(r.first<=Math.max(at,seed.starts)||r.first>at+365*day)throw Error('Choose a future local time after the latest scheduled occurrence and within one year.');
 if(r.first-ahead+day>=seed.retainUntil)throw Error('Choose an earlier start, or create a new seed raid nearer the first occurrence.');
 const v:State={anchor,zone:r.zone,wall:r.wall,weeks:r.weeks,revision:seriesRevision+1,due:r.first-ahead,check:at,status:'active'};
 const {starts:_,retainUntil:__,targeted,...profile}=seed;
 if(targeted)profile.targeted414=true;
 const serialized=JSON.stringify(profile);
 const signature=await proof(env,id,a.id,a.birth,a.generation,serialized);
 // Only the owner's explicitly approved .414 weekly plan enables threads in
 // the same transaction as the new series. Other series stay opt-in.
 if(targetedSignup414){
   if(!targeted||raw||r.weeks!==1||r.zone!=='America/Chicago'||seriesRevision!==0)throw Error('Review the current weekly raid.');
   const p={days:7,time:'12:00',nonce:randomToken()};
   v.publication={...p,seal:await seriesSeal349(env,id,v,{actor:a.id,birth:a.birth,generation:a.generation,version:a.version,signature},p)};
 }
 const rawNew=JSON.stringify(v);
 const still=`EXISTS(SELECT 1 FROM community_events e WHERE e.id=?4 AND e.created_by=?2 AND e.revision=?5 AND e.retain_until>unixepoch() AND e.op_id NOT LIKE 'team316:%')
   AND EXISTS(SELECT 1 FROM community_events anchor WHERE anchor.id=json_extract(?3,'$.anchor') AND anchor.created_by=?2
    AND anchor.op_id NOT LIKE 'team316:%' AND anchor.retain_until>MAX(unixepoch(),json_extract(?3,'$.due')+${day}) AND anchor.starts_at<json_extract(?3,'$.due')+${ahead})`;
 // Changing an existing recurrence changes its future clock only. A previous
 // single-event edit cannot overwrite the immutable series template.
 const first=raw?env.DB.prepare(`UPDATE site_settings SET value=?3,updated_at=unixepoch() WHERE key=?1 AND value=?6 AND ${gate} AND ${still}`)
   .bind(key,a.id,rawNew,event,eventRevision,raw.value):
   env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at) SELECT ?1,?3,unixepoch() WHERE ${gate} AND ${still} AND
     EXISTS(SELECT 1 FROM community_events e WHERE e.id=?4 AND e.status='scheduled' AND e.starts_at>unixepoch()
       ${targetedSignup414?' AND '+isTargeted414('e')+' AND NOT EXISTS(SELECT 1 FROM community_event_changes h WHERE h.event_id=e.id AND '+shape('h',alias)+')':''}) AND
     (SELECT COUNT(*) FROM site_settings WHERE key GLOB 'raid-series336:*')<48 AND NOT EXISTS(SELECT 1 FROM community_event_changes h
       JOIN site_settings active ON active.key='raid-series336:'||json_extract(h.fields,'$[1]') WHERE h.event_id=?4 AND ${shape('h',alias)}) ON CONFLICT DO NOTHING`)
    .bind(key,a.id,rawNew,event,eventRevision);
 const rows=[first];
 if(!raw){
   rows.push(env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT ?1,'updated',NULL,unixepoch(),json_array(?2,?3,json(?4)) WHERE changes()=1`)
     .bind(anchor,tag,signature,serialized),
     env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT ?1,'updated',NULL,unixepoch(),json_array(?2,?3) WHERE changes()=1`).bind(anchor,alias,id));
 }
 rows.push(env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT ?1,'updated',?2,unixepoch(),json_array('seriesEnrollment336','schedule') WHERE changes()=1`).bind(event,a.id));
 if(targetedSignup414)rows.push(env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
   SELECT ?1,'updated',?2,unixepoch(),json_array('seriesPublication343','enable') WHERE changes()=1`).bind(event,a.id));
 // Timing changes require a fresh publishing decision. Existing one-shot
 // approvals and terminal receipts retain their original occurrence identity.
 rows.push(...cancelQueued343(env,key,s?.publication));
 const result=await guildActorBatch219(env,a,rows);
 if(!result[0]?.meta.changes)throw Error('The series changed or the guild has reached its 48 active series limit.');
}

/** Each independently signed tick advances at most one signup post and one series.
 * Publication requires an explicit grant, including for targeted series. */
export async function advanceSeries336(env:Env){
 if(!enabled(env))return 'disabled';
 try{await expireOffers374(env);}catch(error){console.error('raid_offers_held',errorRef(error));}
 // Reconcile edits before using the existing, single-publication timer.
 try{await advanceForumRefresh375(env);}catch(error){console.error('raid_forum_refresh_held',errorRef(error));}
 try{await advanceRaidAnnouncement375(env);}catch(error){console.error('raid_announcement_refresh_held',errorRef(error));}
 // One opt-in forum post per signed tick. Never starve recurrence or repeat an uncertain POST.
 try{await advanceForum342(env);}catch(error){console.error('raid_forum_schedule_held',errorRef(error));}
 // Persist date generation ahead of potentially slow role and voice checks.
 try{return await advanceNextDate343(env);}
 finally{
   try{await advanceOps343(env);}catch(error){console.error('raid_ops_held',errorRef(error));}
   try{await advanceAlerts370(env);}catch(error){console.error('raid_alerts_held',errorRef(error));}
 }
}
async function advanceNextDate343(env:Env){
 const raw=await env.DB.prepare('SELECT key,value,updated_at at FROM site_settings WHERE '+dueSeries+' ORDER BY updated_at,key LIMIT 1').first<Raw>();
 if(!raw)return 'idle';
 if(raw.key.startsWith('team-series338:'))return (await import('./raid-team-series338')).advanceTeamSeries338(env,raw);
 let s:State;
 try{
   s=pointer(raw);
   seriesRule336(s.zone,s.wall,s.weeks);
 }catch{
   // Quarantine just this malformed pointer. Other series keep their turns.
   await env.DB.prepare("UPDATE site_settings SET value=json_set(value,'$.status','held','$.check',unixepoch()+3600),updated_at=unixepoch() WHERE key=?1 AND value=?2")
     .bind(raw.key,raw.value).run();
   return 'held';
 }
 const id=raw.key.slice(prefix.length),at=now();
 const delay=async(status:'held'|'active',seconds:number)=>{
   await env.DB.prepare('UPDATE site_settings SET value=?2,updated_at=unixepoch() WHERE key=?1 AND value=?3')
     .bind(raw.key,JSON.stringify({...s,status,check:at+seconds}),raw.value).run();return status;
 };
 const parent=await env.DB.prepare(`SELECT e.created_by actor,json_extract(h.fields,'$[1]') signature,json_extract(h.fields,'$[2]') profile,
    u.account_incarnation birth,u.session_version version,p.generation FROM community_events e JOIN community_event_changes h ON h.event_id=e.id AND ${shape('h',tag)}
    LEFT JOIN site_users u ON u.discord_id=e.created_by LEFT JOIN privacy_subjects p ON p.subject_id=e.created_by
    WHERE e.id=?1 AND h.actor IS NULL AND e.created_by IS NOT NULL AND e.retain_until>unixepoch() AND e.op_id NOT LIKE 'team316:%' AND ${publicDestination384} LIMIT 1`).bind(s.anchor).first<Origin>();
 if(!parent?.birth){
   const gone=await env.DB.prepare(`DELETE FROM site_settings WHERE key=?1 AND value=?2 AND NOT EXISTS(SELECT 1 FROM community_events e
     JOIN community_event_changes h ON h.event_id=e.id AND ${shape('h',tag)} WHERE e.id=?3 AND h.actor IS NULL AND e.created_by IS NOT NULL AND e.retain_until>unixepoch())`).bind(raw.key,raw.value,s.anchor).run();
   return gone.meta.changes?'closed':delay('held',3600);
 }
 if(await proof(env,id,parent.actor,parent.birth,parent.generation,parent.profile)!==parent.signature||!await guildOrganizerMemberNow219(env,parent.actor,OLYMPUS_FOREVER_ID))return delay('held',3600);
 const profile=JSON.parse(parent.profile) as Source;
 const occurrence=nextSeries336(s,at),next=nextSeries336({...s,wall:advanceWall(occurrence.wall,s.weeks)},occurrence.at);
 if(occurrence.at>at+ahead){
   const wait={...s,wall:occurrence.wall,due:occurrence.at-ahead,check:at,status:'active'};
   await env.DB.prepare('UPDATE site_settings SET value=?2,updated_at=unixepoch() WHERE key=?1 AND value=?3').bind(raw.key,JSON.stringify(wait),raw.value).run();return 'future';
 }
 const newId=(await sign(env.COOKIE_SECRET,'raid-occurrence336',id+'|'+occurrence.wall)).slice(0,22),nonce=randomToken();
 const nextState:State={...s,anchor:newId,wall:next.wall,due:next.at-ahead,check:at,status:'active'};
 const owner=discordCommandOwner225(env,parent.actor,env.GUILD_ID),gate=discordMemberFenceSql(2,parent.generation,parent.birth,owner);
 const end=occurrence.at+profile.duration*60;
 const roleTargets=profile.targets?JSON.parse(profile.targets):null;
 parseField('title',profile.title,at);parseField('details',profile.details,at);parseField('roleTargets',roleTargets,at);parseField('durationMin',profile.duration,at);parseField('capacity',profile.capacity,at);
 const hash=await opHash({title:profile.title,details:profile.details,startsAt:occurrence.at,durationMin:profile.duration,capacity:profile.capacity,roleTargets});
 const guard=`EXISTS(SELECT 1 FROM community_events e JOIN community_event_changes h ON h.event_id=e.id WHERE e.id=?4 AND e.created_by=?2
    AND h.actor IS NULL AND ${shape('h',tag)} AND json_extract(h.fields,'$[1]')=?5 AND json_extract(h.fields,'$[2]')=?10 AND e.retain_until>unixepoch())`;
 const rows=[
   env.DB.prepare(`UPDATE site_settings SET value=?3,updated_at=unixepoch() WHERE key=?1 AND value=?6 AND ${gate} AND ${guard} AND ?7>unixepoch()
      AND ${availableEventId398('?8')} AND NOT EXISTS(SELECT 1 FROM community_events WHERE id=?8 OR (created_by=?2 AND op_id=?9)
        OR (status='scheduled' AND starts_at=?7 AND title=json_extract(?10,'$.title') COLLATE NOCASE AND op_id NOT LIKE 'team316:%'))`)
    .bind(raw.key,parent.actor,JSON.stringify(nextState),s.anchor,parent.signature,raw.value,occurrence.at,newId,'series336:'+id+':'+occurrence.wall,parent.profile),
   env.DB.prepare(`INSERT INTO community_events(id,op_id,op_hash,title,details,starts_at,duration_min,ends_at,capacity,role_targets,status,created_by,revision,nonce,created_at,updated_at,retain_until)
     SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,'scheduled',?11,1,?12,unixepoch(),unixepoch(),?13 WHERE changes()=1`)
    .bind(newId,'series336:'+id+':'+occurrence.wall,hash,profile.title,profile.details,occurrence.at,profile.duration,end,profile.capacity,profile.targets,parent.actor,nonce,end+EVENT_RETENTION_S),
   env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT ?1,'created',?2,unixepoch(),'[]' WHERE changes()=1`).bind(newId,parent.actor),
   env.DB.prepare(`UPDATE community_event_changes AS h SET event_id=?1 WHERE event_id=?2 AND ${shape('h',tag)} AND changes()=1`).bind(newId,s.anchor),
   env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT ?1,'updated',NULL,unixepoch(),json_array(?2,?3) WHERE changes()=1`).bind(newId,alias,id),
   ...deadlineRows332(env,newId,nonce,profile.cutoff),
 ];
 if(profile.targeted414)rows.push(markTargeted414(env,newId,nonce));
 if(profile.form)rows.push(formSnapshot338(env,newId,nonce,readForm338(JSON.parse(profile.form))));
 if(profile.seat)rows.push(saveSeatSnapshot335(env,newId,nonce,checkedSeatPolicy335(JSON.parse(profile.seat))));
 if(profile.composition){
   const seats=parseTargets333(profile.composition,profile.capacity).reduce((n,t)=>n+t.seats,0);
   rows.push(env.DB.prepare("INSERT INTO community_event_changes(event_id,action,at,fields) SELECT id,'updated',unixepoch(),json_array('compositionTargets333',?3,CAST(?4 AS INTEGER)) FROM community_events WHERE id=?1 AND nonce=?2")
     .bind(newId,nonce,profile.composition,seats));
 }
 rows.push(env.DB.prepare(`INSERT INTO audit(ts,actor,action,subject,details) SELECT unixepoch(),?1,'community.event_created',?2,NULL FROM community_events WHERE id=?2 AND nonce=?3`).bind(parent.actor,newId,nonce));
 rows.push(inheritAssistants373(env,s.anchor,newId,nonce));
 if(s.publication){
   const post=await prepareSeriesPost343(env,id,s,parent,profile,{
     id:newId,nonce,starts:occurrence.at,retain:end+EVENT_RETENTION_S
   });
   if(post)rows.push(post);
 }
 // A disabled account or changed policy cannot permanently starve another
 // series. A concurrent winner invalidates the old pointer for this deferral.
 return (await env.DB.batch(rows))[0]?.meta.changes?'created':delay('held',300);
}
