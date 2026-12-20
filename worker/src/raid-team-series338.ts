import {availableEventId398} from './event-tombstone398';
import type {Env} from './env';
import {now} from './db';
import {communityFeatures,randomToken} from './community-context';
import {EVENT_RETENTION_S} from './community-events';
import {FOREVER_RAID_CHANNEL,OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {currentRaidParticipant338} from './forever-raid-account';
import {discordMemberFenceSql} from './discord-member-fence219';
import {guildActorBatch219,guildActorFence219,type GuildActor219} from './guild-command-authority219';
import {raidTeamManagerSql316,raidTeamMemberSql316,raidIncludesGroup316} from './raid-teams316';
import {teamInvites338,teamWindowFits338} from './raid-team-calendar316';
import {nextSeries336,seriesRule336} from './raid-series336';
import {cutoffSql332,deadlineRows332} from './raid-signup-deadline332';
import {checkedSeatPolicy335,saveSeatSnapshot335,seatPolicySql335} from './raid-seat-policy335';
import {sign} from './site-core';
import {formSql338,formSnapshot338,readForm338} from './raid-signup-form-data338';

const prefix='team-series338:',alias='teamSeriesMember338',template='teamSeriesTemplate338';
const idShape=/^[A-Za-z0-9_-]{22}$/,day=86400,ahead=21*day;
type Raw={key:string;value:string;at:number};
type Rule={zone:string;wall:string;weeks:number};
type State=Rule&{anchor:string;rev:number;due:number;check:number;held:boolean};
type Profile={title:string;duration:number;group:number;assembly:number;prep:string;cap:number;lead:number;seats:string|null;form?:string|null};
const mark=(h:string,tag:string)=>`CASE WHEN json_valid(${h}.fields) THEN json_extract(${h}.fields,'$[0]') END='${tag}'`;
const venue=(env:Env)=>validForeverInstall(env)&&env.FOREVER_RAID_CHANNEL_ID===FOREVER_RAID_CHANNEL&&communityFeatures(env).has('events');
const teamEvent="e.op_id='team316:'||e.id AND x.event_id=e.id AND x.team_id=t.id AND e.retain_until>unixepoch()";
function readState(raw:Raw){
 const s=JSON.parse(raw.value) as State;
 if(!idShape.test(raw.key.slice(prefix.length))||!s||!idShape.test(s.anchor)||typeof s.held!=='boolean'||
   ![s.rev,s.due,s.check].every(Number.isSafeInteger)||s.rev<=0)throw Error('The private series settings are unavailable.');
 seriesRule336(s.zone,s.wall,s.weeks);
 return s;
}
const seal=(env:Env,key:string,team:string,actor:string,birth:string,generation:string|null,profile:string)=>
 sign(env.COOKIE_SECRET,'private-team-series338',JSON.stringify([key,team,actor,birth,generation,profile]));

export async function teamSeriesView338(env:Env,a:GuildActor219,event:string){
 if(!venue(env)||a.guild!==OLYMPUS_FOREVER_ID||!idShape.test(event))throw Error('Open this team raid in Olympus Forever.');
 const result=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT e.revision,e.starts_at starts,e.status,e.created_by=?2 own,
   e.retain_until retainUntil,t.id team,x.timezone zone,x.title,e.duration_min duration,x.group_mask grp,x.assembly_minutes assembly,
   (SELECT MAX(ce.starts_at) FROM raid_team_events316 sx JOIN community_events ce ON ce.id=sx.event_id WHERE sx.team_id=t.id AND
      sx.series_id=x.series_id AND ce.status='scheduled') batchLast,
   x.preparation prep,e.capacity cap,CAST((e.starts_at-${cutoffSql332()})/60 AS INTEGER) lead,${seatPolicySql335('e.id')} seats,${formSql338('e.id')} form
   FROM community_events e,raid_team_events316 x,raid_teams316 t WHERE e.id=?1 AND ${teamEvent} AND t.status<>'inactive'
   AND ${raidTeamManagerSql316('t.id','?2')}`).bind(event,a.id),env.DB.prepare(`SELECT s.key,s.value,s.updated_at at,anchor.starts_at anchorStarts,anchor.retain_until anchorRetainUntil
   FROM site_settings s JOIN community_event_changes h ON s.key=?2||json_extract(h.fields,'$[1]')
   JOIN community_events anchor ON anchor.id=json_extract(s.value,'$.anchor')
   WHERE h.event_id=?1 AND h.actor IS NULL AND ${mark('h',alias)} LIMIT 1`).bind(event,prefix)]);
 const e=result[0]?.results[0] as (Omit<Profile,'group'>&{revision:number;starts:number;batchLast:number;status:string;own:number;retainUntil:number;team:string;zone:string;grp:number})|undefined;
 if(!e)throw Error('Open an occurrence on a current team you manage.');
 const raw=result[1]?.results[0] as (Raw&{anchorStarts:number;anchorRetainUntil:number})|undefined,s=raw?readState(raw):null;
 return {e,raw,s};
}
export async function setTeamSeries338(env:Env,a:GuildActor219,event:string,eventRev:number,seriesRev:number,rule:Rule|null){
 const {e,raw,s}=await teamSeriesView338(env,a,event);
 if(e.revision!==eventRev||(s?.rev??0)!==seriesRev)throw Error('The team raid or series changed. Open its current controls.');
 const actorGate=guildActorFence219(env,a,2);
 const manager=`EXISTS(SELECT 1 FROM community_events e,raid_team_events316 x,raid_teams316 t
   WHERE e.id=?4 AND e.revision=?5 AND t.id=?6 AND t.status<>'inactive' AND ${teamEvent} AND ${raidTeamManagerSql316('t.id','?2')})`;
 if(!rule){
   if(!raw||!s)throw Error('This raid has no active private series.');
   const r=await guildActorBatch219(env,a,[env.DB.prepare(`DELETE FROM site_settings WHERE key=?1 AND value=?3 AND ${actorGate} AND ${manager}`)
     .bind(raw.key,a.id,raw.value,event,eventRev,e.team),
     env.DB.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT ?1,'updated',?2,unixepoch(),json_array('seriesEnrollment336','stop') WHERE changes()=1").bind(event,a.id),
     env.DB.prepare(`DELETE FROM community_event_changes AS h WHERE event_id=?1 AND ${mark('h',template)} AND changes()=1`).bind(s.anchor)]);
   if(!r[0]?.meta.changes)throw Error('The private series changed. Open it again.');
   return;
 }
 if(!e.own)throw Error('Only the manager who created this raid can authorize its new dates.');
 const first=seriesRule336(rule.zone,rule.wall,rule.weeks),at=now(),key=raw?.key??prefix+randomToken(),id=key.slice(prefix.length);
 if((!raw&&(e.status!=='scheduled'||e.starts<=at))||first.first<=Math.max(at,e.starts,e.batchLast,raw?.anchorStarts??0)||first.first>at+365*day||first.first-ahead+day>=(raw?.anchorRetainUntil??e.retainUntil))
   throw Error('Choose a future local date after this raid and within its retained scheduling window.');
 const state:State={anchor:s?.anchor??event,zone:first.zone,wall:first.wall,weeks:first.weeks,rev:seriesRev+1,due:first.first-ahead,check:at,held:false};
 const profile:Profile={title:e.title,duration:e.duration,group:e.grp,assembly:e.assembly,prep:e.prep,cap:e.cap,lead:e.lead,seats:e.seats,
   ...(e.form?{form:JSON.stringify(readForm338(JSON.parse(e.form),'team'))}:{})};
 if(profile.seats)checkedSeatPolicy335(JSON.parse(profile.seats));
 const json=JSON.stringify(profile),signature=await seal(env,key,e.team,a.id,a.birth,a.generation,json);
 const where=`${actorGate} AND ${manager} AND EXISTS(SELECT 1 FROM community_events anchor JOIN raid_team_events316 x ON x.event_id=anchor.id AND x.team_id=?6
   WHERE anchor.id=json_extract(?3,'$.anchor') AND anchor.created_by=?2 AND anchor.op_id='team316:'||anchor.id
   AND anchor.retain_until>MAX(unixepoch(),json_extract(?3,'$.due')+${day}) AND anchor.starts_at<json_extract(?3,'$.due')+${ahead}) AND EXISTS(SELECT 1 FROM community_events WHERE id=?4 AND created_by=?2 ${raw?'':"AND status='scheduled' AND starts_at>unixepoch()"})`;
 const start=raw?env.DB.prepare(`UPDATE site_settings SET value=?3,updated_at=unixepoch() WHERE key=?1 AND value=?7 AND ${where}`)
    .bind(key,a.id,JSON.stringify(state),event,eventRev,e.team,raw.value):
   env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at) SELECT ?1,?3,unixepoch() WHERE ${where}
    AND (SELECT COUNT(*) FROM site_settings WHERE key GLOB 'team-series338:*')<48 AND NOT EXISTS(SELECT 1 FROM community_event_changes h
     JOIN site_settings active ON active.key='team-series338:'||json_extract(h.fields,'$[1]') WHERE h.event_id=?4 AND ${mark('h',alias)}) ON CONFLICT DO NOTHING`)
    .bind(key,a.id,JSON.stringify(state),event,eventRev,e.team);
 const changes=[start];
 if(!raw)changes.push(env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
    SELECT ?1,'updated',NULL,unixepoch(),json_array(?2,?3,json(?4)) WHERE changes()=1`).bind(event,template,signature,json),
   env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
    SELECT ?1,'updated',NULL,unixepoch(),json_array(?2,?3) WHERE changes()=1`).bind(event,alias,id));
 changes.push(env.DB.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT ?1,'updated',?2,unixepoch(),json_array('seriesEnrollment336','schedule') WHERE changes()=1").bind(event,a.id));
 if(!(await guildActorBatch219(env,a,changes))[0]?.meta.changes)throw Error('The team raid changed or all active private series slots are full.');
}

/** One private occurrence per shared scheduler turn. Invitation writes use the
 * same current group, seat GUID and capacity predicates as attended scheduling. */
export async function advanceTeamSeries338(env:Env,raw:Raw):Promise<string>{
 if(!venue(env))return 'disabled';
 const at=now(),id=raw.key.slice(prefix.length);
 let s:State;
 try{s=readState(raw);}catch{
   await env.DB.prepare("UPDATE site_settings SET value=json_set(value,'$.held',json('true'),'$.check',unixepoch()+3600),updated_at=unixepoch() WHERE key=?1 AND value=?2")
     .bind(raw.key,raw.value).run();return 'held';
 }
 const hold=async()=>{await env.DB.prepare('UPDATE site_settings SET value=?2,updated_at=unixepoch() WHERE key=?1 AND value=?3')
   .bind(raw.key,JSON.stringify({...s,held:true,check:at+3600}),raw.value).run();return 'held';};
 const p=await env.DB.prepare(`SELECT e.created_by actor,u.account_incarnation birth,p.generation,t.id team,
   json_extract(h.fields,'$[1]') signature,json_extract(h.fields,'$[2]') profile,
   t.status<>'inactive' AND ${raidTeamManagerSql316('t.id','e.created_by')} permitted
   FROM community_events e,raid_team_events316 x,raid_teams316 t,community_event_changes h
   LEFT JOIN site_users u ON u.discord_id=e.created_by LEFT JOIN privacy_subjects p ON p.subject_id=e.created_by
   WHERE e.id=?1 AND ${teamEvent} AND h.event_id=e.id AND h.actor IS NULL AND ${mark('h',template)}`)
   .bind(s.anchor).first<{actor:string|null;birth:string|null;generation:string|null;team:string;signature:string;profile:string;permitted:number}>();
 if(!p||!p.actor||!p.birth){
   await env.DB.prepare(`DELETE FROM site_settings WHERE key=?1 AND value=?2 AND NOT EXISTS(SELECT 1 FROM community_events e
    JOIN raid_team_events316 x ON x.event_id=e.id JOIN community_event_changes h ON h.event_id=e.id JOIN site_users u ON u.discord_id=e.created_by
    WHERE e.id=?3 AND e.retain_until>unixepoch() AND h.actor IS NULL AND ${mark('h',template)})`).bind(raw.key,raw.value,s.anchor).run();
   return 'closed';
 }
 if(!p.permitted||p.signature!==await seal(env,raw.key,p.team,p.actor,p.birth,p.generation,p.profile))return hold();
 try{if(!await currentRaidParticipant338(env,p.actor))return hold();}catch{return hold();}
 const f=JSON.parse(p.profile) as Profile,first=nextSeries336(s,at),next=nextSeries336({...s,wall:first.wall},first.at);
 if(first.at>at+ahead){
   await env.DB.prepare('UPDATE site_settings SET value=?2,updated_at=unixepoch() WHERE key=?1 AND value=?3')
    .bind(raw.key,JSON.stringify({...s,wall:first.wall,due:first.at-ahead,check:at,held:false}),raw.value).run();return 'future';
 }
 const event=(await sign(env.COOKIE_SECRET,'team-occurrence338',id+'|'+first.wall)).slice(0,22),nonce=randomToken(),ends=first.at+f.duration*60;
 const gate=discordMemberFenceSql(2,p.generation,p.birth);
 const newState:State={...s,anchor:event,wall:next.wall,due:next.at-ahead,check:at,held:false};
 const sql=[env.DB.prepare(`UPDATE site_settings SET value=?3,updated_at=unixepoch() WHERE key=?1 AND value=?4 AND ${gate}
    AND ?10>unixepoch() AND ${availableEventId398('?9')} AND NOT EXISTS(SELECT 1 FROM community_events WHERE id=?9)
    AND EXISTS(SELECT 1 FROM community_events e,raid_team_events316 x,raid_teams316 t,community_event_changes h
      WHERE e.id=?5 AND t.id=?6 AND e.created_by=?2 AND t.status<>'inactive' AND ${teamEvent} AND ${raidTeamManagerSql316('t.id','?2')}
      AND h.event_id=e.id AND h.actor IS NULL AND ${mark('h',template)} AND json_extract(h.fields,'$[1]')=?7 AND json_extract(h.fields,'$[2]')=?11
      AND NOT EXISTS(SELECT 1 FROM raid_team_events316 overlap JOIN community_events booked ON booked.id=overlap.event_id
          WHERE overlap.team_id=t.id AND booked.starts_at=?10 AND booked.status='scheduled'
            AND (overlap.group_mask=0 OR ?8=0 OR (overlap.group_mask & ?8)<>0))
      AND EXISTS(SELECT 1 FROM raid_team_seats316 s WHERE s.team_id=t.id AND ${raidIncludesGroup316('?8','s.group_number')} AND ${raidTeamMemberSql316('s.team_id','s.discord_id')})
      AND ${teamWindowFits338('t.id','?8','1')})`)
    .bind(raw.key,p.actor,JSON.stringify(newState),raw.value,s.anchor,p.team,p.signature,f.group,event,first.at,p.profile),
   env.DB.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,capacity,created_by,nonce,created_at,updated_at,retain_until,publication_closed,reminder_closed)
     SELECT ?1,'team316:'||?1,'Team raid','',?2,?3,?4,?5,?6,?7,unixepoch(),unixepoch(),?8,1,1 WHERE changes()=1`)
    .bind(event,first.at,f.duration,ends,f.cap,p.actor,nonce,ends+EVENT_RETENTION_S),
   env.DB.prepare(`INSERT INTO raid_team_events316(event_id,team_id,series_id,occurrence,request_hash,title,timezone,group_mask,assembly_minutes,preparation,charter_revision,loot,expectations)
     SELECT ?1,t.id,?1,0,?2,?3,?4,?5,?6,?7,t.revision,t.loot,t.expectations FROM raid_teams316 t WHERE t.id=?8 AND changes()=1`)
    .bind(event,p.signature,f.title,s.zone,f.group,f.assembly,f.prep,p.team),
   teamInvites338(env,event,p.team,f.group,nonce),
   env.DB.prepare(`UPDATE community_event_changes AS h SET event_id=?1 WHERE event_id=?2 AND ${mark('h',template)}
     AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND nonce=?3)`).bind(event,s.anchor,nonce),
   env.DB.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT ?1,'updated',NULL,unixepoch(),json_array(?2,?3) WHERE changes()=1").bind(event,alias,id),
   ...deadlineRows332(env,event,nonce,f.lead)];
 if(f.seats)sql.push(saveSeatSnapshot335(env,event,nonce,checkedSeatPolicy335(JSON.parse(f.seats))));
 if(f.form)sql.push(formSnapshot338(env,event,nonce,readForm338(JSON.parse(f.form),'team'),'team'));
 const r=await env.DB.batch(sql);
 return r[0]?.meta.changes?'created':hold();
}
