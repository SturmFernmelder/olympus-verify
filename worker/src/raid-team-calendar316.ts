import {availableEventId398} from './event-tombstone398';
/** Private team occurrences share the event clock, RSVP and attendance ledgers.
 * The public calendar envelope deliberately carries no team title, rules, group or notes. */
import {attendanceLabels339,labelSql339,outcomes339,parseAttendanceLabels339,type Outcome339} from './raid-attendance-label-data339';
import { originalRaidControl330,teamRead, teamWrite, teamRefusal, type RaidTeamContext } from './raid-team-authority330';
import {cutoffSql332,deadlineRows332,MAX_SIGNUP_LEAD} from './raid-signup-deadline332';
import {previousTeamPolicy335,teamSchedulePolicy335,teamClass335,teamSeatWrites335,teamBenchMarker335,TeamSeatInput335} from './raid-team-seats335';
import {saveSeatSnapshot335,seatPolicySql335} from './raid-seat-policy335';
import {currentEmoji338,formSnapshot338,formSql338,readForm338} from './raid-signup-form-data338';
import type { Env } from './env';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import { now } from './db';
import { DB_NOW, fenceSql, FENCE_REFUSED, randomToken } from './community-context';
import { apiJson } from './site-core';
import { calendarRoom, EVENT_LIMITS, EVENT_RETENTION_S, rsvpStatements, type RsvpStatus } from './community-events';
import { scanLimit } from './community-directory';
import { attendanceUnlocked219 } from './guild-calendar-metadata219';
import { divisions341 } from './raid-divisions341';
import { raidIncludesGroup316 as includesGroup, raidTeamInvitationSql316 as linkedInvitation, raidTeamManagerSql316, raidTeamMemberSql316, raidTeamOccurrenceVisible316 } from './raid-teams316';

const BASE = '/api/community/raid-teams/';
const ID = /^[A-Za-z0-9_-]{22}$/;
const GUID = /^Player-\d{1,10}-[a-fA-F0-9]{1,16}$/;
const DAY = 86400;
const enc = new TextEncoder();
type Body = Record<string,unknown>;
class CalendarInput extends Error {}
function integer(value:unknown,lo:number,hi:number,label:string):number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value<lo || value>hi) throw new CalendarInput('Check '+label+'.');
  return value;
}
function bounded(value:unknown,max:number,required:boolean,label:string,multiline=false):string {
  if (typeof value!=='string') throw new CalendarInput('Enter '+label+'.');
  const s=value.normalize('NFC').replace(/\r\n?/g,'\n').trim();
  const visible=multiline?s.replace(/[\n\t]/g,' '):s;
  if ((!s&&required)||enc.encode(s).length>max||/[\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069]/u.test(visible)) throw new CalendarInput('Check '+label+' and its length.');
  return s;
}
function eventId(value:unknown):string {
  if(typeof value!=='string'||!ID.test(value)) throw new CalendarInput('Select an existing event.');
  return value;
}
function zoneOf(value:unknown):string {
  const zone=bounded(value,80,true,'the time zone');
  try { return new Intl.DateTimeFormat('en-US',{timeZone:zone}).resolvedOptions().timeZone; }
  catch { throw new CalendarInput('Use an IANA time zone, for example America/Chicago.'); }
}
/** Repeat in the chosen local wall clock. Folds and gaps need an explicit alternative time. */
export function weeklyRaidStarts316(local:unknown,zone:string,count:number):number[] {
  if(typeof local!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) throw new CalendarInput('Enter a local date and time.');
  const wall=Date.parse(local+':00Z');
  if(!Number.isFinite(wall)||new Date(wall).toISOString().slice(0,16)!==local) throw new CalendarInput('Enter a real local date and time.');
  const f=new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function displayed(ms:number):number {
    const p=Object.fromEntries(f.formatToParts(ms).map(k=>[k.type,k.value]));
    return Date.UTC(+p.year!,+p.month!-1,+p.day!,+p.hour!,+p.minute!);
  }
  return Array.from({length:count},(_,i)=>{
    const desired=wall+i*7*DAY*1000;
    const guesses=[desired-36*3600000,desired,desired+36*3600000];
    const offsets=new Set(guesses.map(t=>displayed(t)-t));
    const answers=[...offsets].map(o=>desired-o).filter(t=>displayed(t)===desired);
    if(answers.length!==1) throw new CalendarInput('An occurrence falls in a skipped or repeated local hour. Choose another time.');
    return answers[0]!/1000;
  });
}
function common(b:Body) {
  return {title:bounded(b.title,200,true,'a raid title'),timezone:zoneOf(b.timezone),
    duration:integer(b.durationMin,15,720,'the duration'),assembly:integer(b.assemblyMinutes??0,0,120,'the assembly offset'),
    preparation:bounded(b.preparation??'',500,false,'the preparation notes',true)};
}
function dates(b:Body,zone:string,count:number) {
  const values=weeklyRaidStarts316(b.localStart,zone,count),at=now();
  if(values[0]!<=at||values[values.length-1]!>at+EVENT_LIMITS.horizonDays*DAY) throw new CalendarInput('Schedule a future raid within one year.');
  return values;
}
function writeGate(ctx:RaidTeamContext) {
  const s=ctx.subject!;
  return {sql:fenceSql('confirmedGuildData',1,2,3,s.privacyGeneration,s.accountIncarnation),args:[s.discordId,s.sessionVersion,s.expiresAt] as [string,number,number]};
}
const manager = (team:string,actor:string)=>raidTeamManagerSql316(team,actor);
const member = (team:string,actor:string)=>raidTeamMemberSql316(team,actor);
function subgroupMask(groups:unknown):number {
  if(!Array.isArray(groups)||groups.length>8||new Set(groups).size!==groups.length) throw new CalendarInput('Select up to eight distinct subgroups.');
  return groups.reduce((mask,n)=>mask | (1 << (integer(n,1,8,'the subgroup')-1)),0);
}
function groupLabel(mask:number) {
  const groups=Array.from({length:8},(_,i)=>i+1).filter(i=>mask & (1<<(i-1)));
  return groups.length ? (groups.length===1?'Group ':'Groups ')+groups.join(', ') : 'Whole team';
}
const held = ()=>apiJson({error:'team_calendar_changed',message:'Check your current raid team, its invitations, and the latest calendar revision before trying again.'},409);
const missing = ()=>apiJson({error:'not_found'},404);
async function digest(s:string) {
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s)));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
export function teamWindowFits338(team:string,mask:string,additions:string){
  return `(SELECT COUNT(*) FROM raid_team_events316 xe JOIN community_events ce ON ce.id=xe.event_id WHERE xe.team_id=${team} AND ce.retain_until>${DB_NOW})+${additions}<=64
    AND (SELECT COUNT(*) FROM raid_team_seats316 s WHERE s.team_id=${team} AND s.state IN ('primary','reserve') AND ${includesGroup(mask,'s.group_number')})<=100
    AND NOT EXISTS(SELECT 1 FROM raid_team_seats316 s WHERE s.team_id=${team} AND s.state IN ('primary','reserve') AND ${includesGroup(mask,'s.group_number')}
      AND (SELECT COUNT(*) FROM raid_team_seats316 owned JOIN raid_team_invites316 ii ON ii.seat_id=owned.id JOIN community_events ce ON ce.id=ii.event_id
           WHERE owned.discord_id=s.discord_id)+${additions}>128)`;
}
export function teamInvites338(env:Env,id:string,team:string,group:number,nonce:string){
  return env.DB.prepare(`INSERT INTO raid_team_invites316(event_id,seat_id,character_guid,group_number)
    SELECT ?1,s.id,s.character_guid,COALESCE(s.group_number,0) FROM raid_team_seats316 s
    WHERE s.team_id=?2 AND ${includesGroup('?3','s.group_number')} AND ${member('s.team_id','s.discord_id')}
    AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND nonce=?4)`).bind(id,team,group,nonce);
}
async function schedule(env:Env,ctx:RaidTeamContext,team:string,b:Body) {
  const op=eventId(b.opId),rev=integer(b.teamRevision,1,2147483647,'the charter revision');
  const group=subgroupMask(b.groups),capacity=integer(b.capacity,1,100,'the raid capacity');
  const count=integer(b.occurrences??1,1,8,'the number of weekly occurrences');
  const v=common(b),starts=dates(b,v.timezone,count),g=writeGate(ctx),nonce=randomToken(), db=env.DB;
  const requested=b.seatSlot!==undefined||b.seatRules!==undefined;
  const selected=requested?await teamSchedulePolicy335(env,ctx,team,b.seatSlot,b.seatRules):null;
  if(requested&&!selected)return held();
  const form=b.signupForm===undefined?null:readForm338(b.signupForm,'team');
  if(form){
    if(!('actor' in ctx)||ctx.actor.guild!==OLYMPUS_FOREVER_ID)throw new CalendarInput('Use the private Forever scheduling form.');
    await currentEmoji338(env,form,true);
  }
  const key=JSON.stringify([team,op,ctx.subject!.discordId,ctx.subject!.accountIncarnation]), hash=await digest(JSON.stringify([key,rev,group,capacity,v,starts,...(selected?[b.seatSlot,b.seatRules]:[]),...(form?[form]:[])]));
  const policyFence=selected?` AND (?15<>0 OR COALESCE(json_extract(${previousTeamPolicy335('t.id','?18')},'$.version'),0)=?19)`:'';
  const ids=await Promise.all(starts.map(async(_,i)=>(await digest(key+'|'+i)).slice(0,22)));
  const anchor=ids[0]!,sql:D1PreparedStatement[]=[];
  for(let i=0;i<count;i++){
    const id=ids[i]!,start=starts[i]!,end=start+v.duration*60;
    sql.push(db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,capacity,created_by,nonce,created_at,updated_at,retain_until,publication_closed,reminder_closed)
      SELECT ?5,?6,'Team raid','',?7,?8,?9,?10,?1,?11,${DB_NOW},${DB_NOW},?12,1,1
      FROM raid_teams316 t WHERE t.id=?4 AND t.revision=?13 AND t.status<>'inactive' AND ${availableEventId398('?5')} AND ${g.sql} AND ${manager('t.id','?1')}
      AND ?7>${DB_NOW} AND EXISTS(SELECT 1 FROM raid_team_seats316 s WHERE s.team_id=t.id AND ${includesGroup('?14','s.group_number')} AND ${member('s.team_id','s.discord_id')})
      AND (?15<>0 OR (${teamWindowFits338('t.id','?14','?17')}))
      ${policyFence} AND (?15=0 OR EXISTS(SELECT 1 FROM community_events root WHERE id=?16 AND nonce=?11)) ON CONFLICT DO NOTHING`)
        .bind(...g.args,team,id,'team316:'+id,start,v.duration,end,capacity,nonce,end+EVENT_RETENTION_S,rev,group,i,anchor,count,...(selected?[selected.policy.slot,selected.expected]:[])),
      db.prepare(`INSERT INTO raid_team_events316(event_id,team_id,series_id,occurrence,request_hash,title,timezone,group_mask,assembly_minutes,preparation,charter_revision,loot,expectations)
        SELECT ?1,t.id,?3,?4,?5,?6,?7,?8,?9,?10,t.revision,t.loot,t.expectations FROM raid_teams316 t
        WHERE t.id=?2 AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND nonce=?11)`)
        .bind(id,team,op,i,hash,v.title,v.timezone,group,v.assembly,v.preparation,nonce),
      teamInvites338(env,id,team,group,nonce));
    if(selected)sql.push(saveSeatSnapshot335(env,id,nonce,selected.policy));
    if(form)sql.push(formSnapshot338(env,id,nonce,form,'team'));
  }
  const out=await teamWrite(env,ctx,sql);
  if(out!==FENCE_REFUSED) return apiJson({eventIds:ids},201);
  const replay=await teamRead(env,ctx,'confirmedGuildData',[db.prepare(`SELECT COUNT(*) n FROM raid_team_events316 x WHERE x.team_id=?1 AND x.series_id=?2
    AND EXISTS(SELECT 1 FROM community_events ce WHERE ce.id=x.event_id AND ce.retain_until>${DB_NOW})
    AND x.request_hash=?3 AND ${manager('x.team_id','?4')}`).bind(team,op,hash,ctx.subject!.discordId)]);
  if(replay!==FENCE_REFUSED && (replay[0]?.results[0] as {n:number}|undefined)?.n===count)return apiJson({eventIds:ids});
  return apiJson({error:'scheduling_held',message:'Refresh the charter and select a group with confirmed seats. Scheduling supports up to 64 retained team raids, 100 invited seats per occurrence, and 128 retained invitations per member across teams. Try fewer occurrences or a smaller subgroup if a limit was reached.'},409);
}

const personalJoin = `JOIN raid_team_invites316 i ON i.event_id=x.event_id
  JOIN raid_team_seats316 s ON s.id=i.seat_id AND s.team_id=x.team_id AND s.character_guid=i.character_guid
  AND ${includesGroup('x.group_mask','s.group_number')}`;
const eventColumns = `e.id eventId,x.title,t.name teamName,x.group_mask groupMask,e.starts_at startsAt,${cutoffSql332()} signupClosesAt,e.ends_at endsAt,
  e.revision,x.timezone,x.assembly_minutes assemblyMinutes,x.preparation,x.loot,x.expectations,x.charter_revision charterRevision,
  e.status,e.capacity,e.duration_min durationMin,${seatPolicySql335('e.id')} seatPolicy,${formSql338('e.id')} signupForm`;
const answerColumns = `CASE WHEN r.rsvp_starts_at<>e.starts_at THEN NULL WHEN r.decision='bench' THEN 'waitlisted' WHEN i.answer_nonce=r.write_nonce THEN i.answer WHEN r.status='yes' THEN 'confirmed'
  WHEN r.status='tentative' THEN 'tentative' WHEN r.status='no' THEN 'unavailable' END answer`;
type EventDTO = {eventId:string;title:string;teamName:string;groupMask:number;startsAt:number;signupClosesAt:number;endsAt:number;revision:number;
  timezone:string;assemblyMinutes:number;preparation:string;loot:string;expectations:string;charterRevision:number;status:string;capacity:number;durationMin:number;answer:string|null};
function shortText(s:string,max:number) {
  let value='',len=0;
  for(const rune of s.replace(/[\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069]+/gu,' ')) {const n=enc.encode(rune).length;if(len+n>max)break;value+=rune;len+=n;}
  return encodeURIComponent(value);
}
export function addonCalendarImport316(guid:string,at:number,events:readonly EventDTO[]) {
  if(!GUID.test(guid)||events.length>24) throw new CalendarInput('The personal schedule exceeds the addon limit.');
  const lines=events.map(e=>{
    const assembly=new Date((e.startsAt-e.assemblyMinutes*60)*1000).toISOString().slice(0,16).replace('T',' ');
    const group=groupLabel(e.groupMask)+' · Assemble '+assembly+' UTC';
    return [e.eventId,e.revision,e.startsAt,e.durationMin,shortText(e.teamName,120),shortText(e.title,200),shortText(group,80),shortText(e.preparation,500)].join('|');
  });
  return [`OLR1|${guid}|${at}|${lines.length}`,...lines].join('\n');
}
async function mine(request:Request,env:Env,ctx:RaidTeamContext) {
  const at=now(),db=env.DB,me=ctx.subject!.discordId,guid=new URL(request.url).searchParams.get('guid');
  if(guid&&!GUID.test(guid)) return missing();
  const chars=`SELECT k.guid,k.name FROM characters k WHERE k.discord_id=?1 AND k.status='member' AND k.guid IS NOT NULL
    AND NOT EXISTS(SELECT 1 FROM characters kd WHERE kd.guid=k.guid AND kd.name_key<>k.name_key) ORDER BY k.name_key`;
  const rows=await teamRead(env,ctx,'confirmedGuildData',[
    db.prepare(chars).bind(me),
    db.prepare(`SELECT ${eventColumns},${answerColumns},s.character_guid guid FROM raid_team_seats316 s
      JOIN raid_team_invites316 i ON i.seat_id=s.id AND i.character_guid=s.character_guid
      JOIN raid_team_events316 x ON x.event_id=i.event_id AND x.team_id=s.team_id
      JOIN community_events e ON e.id=x.event_id JOIN raid_teams316 t ON t.id=x.team_id
      LEFT JOIN community_event_signups r ON r.event_id=x.event_id AND r.discord_id=s.discord_id
      WHERE s.discord_id=?1 AND s.character_guid=COALESCE(?2,(SELECT guid FROM (${chars}) LIMIT 1))
      AND ${member('s.team_id','?1')} AND ${includesGroup('x.group_mask','s.group_number')} AND t.status<>'inactive'
      AND (r.status IS NULL OR r.status<>'no' OR r.rsvp_starts_at<>e.starts_at) AND e.status='scheduled' AND e.starts_at>?3 AND e.starts_at<=?3+604800 AND e.retain_until>${DB_NOW}
      ORDER BY e.starts_at,e.id LIMIT 25`).bind(me,guid,at)]);
  if(rows===FENCE_REFUSED)return teamRefusal(env,request,'confirmedGuildData',ctx);
  const characters=rows[0]!.results as unknown as {guid:string;name:string}[];
  const selectedGuid=guid??characters[0]?.guid??null;
  if(guid&&!characters.some(k=>k.guid===guid))return missing();
  const events=(rows[1]!.results as unknown as EventDTO[]).map(e=>({...e,groupLabel:groupLabel(e.groupMask)}));
  if(events.length>24)return apiJson({error:'schedule_overflow',message:'More than 24 raids in the next seven days. Use the team calendars until the whole week fits.'},409);
  return apiJson({characters,selectedGuid,raid:events[0]??null,events,addonImport:selectedGuid?addonCalendarImport316(selectedGuid,at,events):''});
}
async function list(request:Request,env:Env,ctx:RaidTeamContext,team:string){
  const db=env.DB,me=ctx.subject!.discordId,query=new URL(request.url).searchParams,selected=query.get('eventId'),after=query.get('after');
  if(selected&&!ID.test(selected))return missing();
  const division=divisions341(team).find(d=>d.key===query.get('division'));
  if(query.has('division')&&(!division||selected||query.getAll('division').length!==1))return missing();
  const cursor=after?/^(\d{1,12})\.([A-Za-z0-9_-]{22})$/.exec(after):null;
  if(after&&!cursor)throw new CalendarInput('Open the team calendar again to reload the page.');
  const allow=manager('x.team_id','?2'),attendanceEnabled=ctx.features.has('attendance');
  const attendanceSettings=selected&&attendanceEnabled?`,${labelSql339('e')} attendanceConfig,(e.attendance_generation=0 AND e.status='scheduled' AND ${attendanceUnlocked219('e.id')} AND NOT EXISTS(SELECT 1 FROM community_event_attendance already WHERE already.event_id=e.id)) attendanceMutable`:'';
  const sql=[db.prepare(`SELECT ${eventColumns}${attendanceSettings},${answerColumns},COALESCE(r.revision,0) rsvpRevision,${allow} canManage,
      (${linkedInvitation('e.id','x.team_id','?2')} AND t.status<>'inactive' AND e.status='scheduled' AND e.starts_at>${DB_NOW}) canRespond
    FROM raid_team_events316 x JOIN community_events e ON e.id=x.event_id JOIN raid_teams316 t ON t.id=x.team_id
    LEFT JOIN raid_team_seats316 s ON s.team_id=x.team_id AND s.discord_id=?2
    LEFT JOIN raid_team_invites316 i ON i.event_id=x.event_id AND i.seat_id=s.id AND i.character_guid=s.character_guid
    LEFT JOIN community_event_signups r ON r.event_id=x.event_id AND r.discord_id=?2
    WHERE x.team_id=?1 AND e.retain_until>${DB_NOW} AND (?3 IS NULL OR e.id=?3)
    AND (?6 IS NULL OR (t.capacity=40 AND (x.group_mask=?6 OR (?6=255 AND x.group_mask=0))))
    AND ${raidTeamOccurrenceVisible316('e.id','x.team_id','?2')}
    AND (?4=0 OR (e.starts_at,e.id)>(?4,?5)) ORDER BY e.starts_at,e.id LIMIT 51`).bind(team,me,selected,cursor?Number(cursor[1]):0,cursor?.[2]??'',division?.mask??null)];
  const attendanceFields=attendanceEnabled?", CASE WHEN a.recorded_at>=e.starts_at THEN a.state END attendance, CASE WHEN a.recorded_at>=e.starts_at AND a.state='present' AND a.reason_code IN('late','left_early') THEN a.reason_code END attendanceReason, COALESCE(a.revision,0) attendanceRevision":'';
  const attendanceJoin=attendanceEnabled?'LEFT JOIN community_event_attendance a ON a.event_id=e.id AND a.discord_id=s.discord_id':'';
  if(selected)sql.push(db.prepare(`SELECT s.id seatId,k.name,s.role,i.group_number groupNumber,${answerColumns}${attendanceFields},
    r.revision signupRevision,r.decision_revision decisionRevision,(s.discord_id=?2) ownSeat,
    CASE WHEN s.discord_id=?2 AND r.rsvp_starts_at=e.starts_at AND i.answer_nonce=r.write_nonce THEN i.answer END ownRequestedAnswer,
    pref.class_name ownClass,pref.spec ownSpec,CASE WHEN s.discord_id=?2 AND r.rsvp_starts_at=e.starts_at THEN r.raid_role END ownRaidRole,
    CASE WHEN i.answer_nonce=r.write_nonce AND i.answer IN('confirmed','late') AND r.rsvp_starts_at=e.starts_at THEN 1 ELSE 0 END requestedSeat
    FROM raid_team_events316 x ${personalJoin}
    JOIN community_events e ON e.id=x.event_id JOIN characters k ON k.guid=s.character_guid AND k.discord_id=s.discord_id AND k.status='member'
    LEFT JOIN community_event_signups r ON r.event_id=e.id AND r.discord_id=s.discord_id
    LEFT JOIN raid_signup_details333 pref ON s.discord_id=?2 AND r.rsvp_starts_at=e.starts_at AND pref.event_id=e.id AND pref.discord_id=?2
    ${attendanceJoin}
    WHERE x.team_id=?1 AND x.event_id=?3 AND e.retain_until>${DB_NOW} AND ${member('s.team_id','s.discord_id')}
    AND (${allow} OR s.discord_id=?2) ORDER BY i.group_number,k.name_key LIMIT 201`).bind(team,me,selected));
  const out=await teamRead(env,ctx,'confirmedGuildData',sql);
  if(out===FENCE_REFUSED)return teamRefusal(env,request,'confirmedGuildData',ctx);
  const records=out[0]!.results as unknown as (EventDTO&{canManage:number;attendanceConfig?:string|null;attendanceMutable?:number})[];
  const labels=selected&&attendanceEnabled&&records.length?attendanceLabels339(records[0]!.attendanceConfig):null;
  const events=records.map(({attendanceConfig,attendanceMutable,...e})=>({...e,groupLabel:groupLabel(e.groupMask),
    ...(e.canManage===1&&labels?{attendanceLabels:labels,attendanceMutable}:{})}));
  if(selected&&!events.length)return missing();
  if((out[1]?.results.length??0)>200)return apiJson({error:'roster_too_large'},409);
  const page=events.slice(0,50),last=page[page.length-1];
  const rows=(out[1]?.results??[]) as Record<string,unknown>[];
  const roster=attendanceEnabled&&labels?rows.map(r=>({...r,attendanceLabel:r.attendance?labels[outcomes339.indexOf((r.attendanceReason??r.attendance) as Outcome339)]??null:null})):rows;
  return apiJson({events:page,roster,attendanceEnabled,next:events.length>50&&last?last.startsAt+'.'+last.eventId:null});
}
async function deadline(env:Env,ctx:RaidTeamContext,team:string,b:Body){
  const id=eventId(b.eventId),rev=integer(b.revision,1,2147483647,'the event revision'),lead=integer(b.minutes,0,MAX_SIGNUP_LEAD,'the minutes before start');
  const g=writeGate(ctx),nonce=randomToken();
  const update=env.DB.prepare(`UPDATE community_events AS e SET revision=revision+1,updated_at=${DB_NOW},nonce=?7
    WHERE e.id=?5 AND e.op_id='team316:'||e.id AND e.revision=?6 AND e.status='scheduled' AND e.starts_at>${DB_NOW}
    AND e.retain_until>${DB_NOW} AND ${cutoffSql332()}<>e.starts_at-60*?8 AND ${g.sql}
    AND EXISTS(SELECT 1 FROM raid_team_events316 x JOIN raid_teams316 t ON t.id=x.team_id
      WHERE x.event_id=e.id AND x.team_id=?4 AND t.status<>'inactive' AND ${manager('x.team_id','?1')})`)
    .bind(...g.args,team,id,rev,nonce,lead);
  const out=await teamWrite(env,ctx,[update,...deadlineRows332(env,id,nonce,lead)]);
  return out===FENCE_REFUSED?held():apiJson({eventId:id,revision:rev+1});
}
async function change(env:Env,ctx:RaidTeamContext,team:string,b:Body){
  const id=eventId(b.eventId),rev=integer(b.revision,1,2147483647,'the event revision'),g=writeGate(ctx),nonce=randomToken();
  const v=b.action==='edit'?common(b):null,start=v?dates(b,v.timezone,1)[0]!:0,end=start+(v?.duration??0)*60;
  const set=v?'starts_at=?8,duration_min=?9,ends_at=?10,retain_until=?11':"status='cancelled',retain_until=MIN(retain_until,"+DB_NOW+"+2592000)";
  const horizon=v?` AND ?8>${DB_NOW} AND ?8<=created_at+${EVENT_LIMITS.horizonDays*DAY}`:'';
  const first=env.DB.prepare(`UPDATE community_events SET ${set},revision=revision+1,updated_at=${DB_NOW},nonce=?7
    WHERE id=?5 AND revision=?6 AND starts_at>${DB_NOW} AND retain_until>${DB_NOW} AND status='scheduled' ${horizon} AND ${g.sql}
    AND EXISTS(SELECT 1 FROM raid_team_events316 x WHERE x.event_id=?5 AND x.team_id=?4 AND ${manager('x.team_id','?1')})`);
  const rest=v?[env.DB.prepare(`UPDATE raid_team_events316 SET title=?2,timezone=?3,assembly_minutes=?4,preparation=?5
    WHERE event_id=?1 AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND nonce=?6)`).bind(id,v.title,v.timezone,v.assembly,v.preparation,nonce)]:[];
  const out=await teamWrite(env,ctx,[first.bind(...g.args,team,id,rev,nonce,...(v?[start,v.duration,end,end+EVENT_RETENTION_S]:[])),...rest]);
  return out===FENCE_REFUSED?held():apiJson({eventId:id,revision:rev+1});
}
const RESPONSES:Readonly<Record<string,RsvpStatus>>={confirmed:'yes',tentative:'tentative',unavailable:'no',late:'yes',substitute:'tentative'};
async function managerSeat(env:Env,ctx:RaidTeamContext,team:string,b:Body){
  const id=eventId(b.eventId),revision=integer(b.revision,1,2147483647,'the event revision'),
    signup=integer(b.signupRevision,1,2147483647,'the signup revision'),decision=integer(b.decisionRevision,0,2147483647,'the seat revision'),g=writeGate(ctx);
  if(typeof b.seatId!=='string'||!b.seatId.length||b.seatId.length>64||!['accepted','bench'].some(k=>k===b.decision))throw new CalendarInput('Choose a current confirmed or late RSVP.');
  const nonce=randomToken();
  const target=`SELECT s.discord_id FROM raid_team_events316 x ${personalJoin} JOIN raid_teams316 t ON t.id=x.team_id
    JOIN community_event_signups r ON r.event_id=x.event_id AND r.discord_id=s.discord_id
    WHERE x.event_id=e.id AND x.team_id=?4 AND s.id=?7 AND t.status<>'inactive'
    AND ${manager('x.team_id','?1')} AND ${member('s.team_id','s.discord_id')} AND i.answer_nonce=r.write_nonce AND i.answer IN('confirmed','late')
    AND r.revision=?8 AND r.decision_revision=?9 AND r.rsvp_starts_at=e.starts_at AND r.status IN('yes','tentative')
    AND r.decision IS NOT ?10 AND (?10='bench' OR e.capacity IS NULL OR (SELECT COUNT(*) FROM community_event_signups p
        WHERE p.event_id=e.id AND p.discord_id<>s.discord_id AND p.rsvp_starts_at=e.starts_at AND p.status IN('yes','tentative') AND p.decision='accepted')<e.capacity)`;
  const write=env.DB.prepare(`UPDATE community_events AS e SET signup_generation=signup_generation+1,nonce=?11 WHERE e.id=?5 AND e.revision=?6
    AND e.op_id='team316:'||e.id AND e.status='scheduled' AND e.starts_at>${DB_NOW} AND ${seatPolicySql335('e.id')} IS NOT NULL
    AND ${g.sql} AND EXISTS(${target})`).bind(...g.args,team,id,revision,b.seatId,signup,decision,b.decision,nonce);
  const apply=env.DB.prepare(`UPDATE community_event_signups SET status=CASE WHEN ?3='accepted' THEN 'yes' ELSE 'tentative' END,
    decision=?3,decided_by=?4,decided_at=${DB_NOW},decision_revision=decision_revision+1 WHERE event_id=?1
    AND discord_id=(SELECT discord_id FROM raid_team_seats316 WHERE id=?2) AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND nonce=?5)`)
    .bind(id,b.seatId,b.decision,ctx.subject!.discordId,nonce);
  const clean=env.DB.prepare(`DELETE FROM community_event_changes AS h WHERE h.event_id=?1 AND h.actor=(SELECT discord_id FROM raid_team_seats316 WHERE id=?2)
    AND (CASE WHEN json_valid(h.fields) THEN json_extract(h.fields,'$[0]') END='teamSeat335' OR ${teamBenchMarker335}) AND EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND nonce=?3)`).bind(id,b.seatId,nonce);
  const stamp=env.DB.prepare(`INSERT INTO community_event_changes(event_id,actor,action,at,fields) SELECT s.event_id,s.discord_id,'updated',${DB_NOW},
    json_array('teamSeat335',s.decision_revision,s.rsvp_starts_at,'manager') FROM community_event_signups s JOIN community_events e ON e.id=s.event_id
    WHERE s.event_id=?1 AND s.discord_id=(SELECT discord_id FROM raid_team_seats316 WHERE id=?2) AND e.nonce=?3`).bind(id,b.seatId,nonce);
  // Withdrawing clears the signup and class preferences. An explicit organizer
  // waitlist remains scoped to this start time, even if the moderator is erased.
  const wait=env.DB.prepare(`INSERT INTO community_event_changes(event_id,actor,action,at,fields) SELECT s.event_id,s.discord_id,'updated',${DB_NOW},
    json_array('teamWait335',s.rsvp_starts_at) FROM community_event_signups s JOIN community_events e ON e.id=s.event_id
    WHERE s.event_id=?1 AND s.discord_id=(SELECT discord_id FROM raid_team_seats316 WHERE id=?2) AND s.decision='bench' AND e.nonce=?3`).bind(id,b.seatId,nonce);
  return await teamWrite(env,ctx,[write,apply,clean,stamp,wait])===FENCE_REFUSED?held():apiJson({eventId:id,decision:b.decision,decisionRevision:decision+1});
}
async function rsvp(env:Env,ctx:RaidTeamContext,team:string,b:Body){
  const id=eventId(b.eventId),revision=integer(b.revision,1,2147483647,'the event revision'),s=ctx.subject!,nonce=randomToken();
  if(typeof b.answer!=='string'||!Object.hasOwn(RESPONSES,b.answer))throw new CalendarInput('Choose a current response.');
  const preference=teamClass335(b.playerClass,b.spec);
  const standing=fenceSql('confirmedGuildData',2,3,14,s.privacyGeneration,s.accountIncarnation);
  const writes=rsvpStatements(env,{eventId:id,me:s.discordId,status:RESPONSES[b.answer]!,character:null,raidRole:null,
    keepChar:true,keepRole:true,revision:integer(b.rsvpRevision??0,0,2147483647,'the current RSVP revision'),anyRevision:false,eventRevision:revision,nonce,newRef:randomToken(),at:now(),limit:scanLimit(env),
    fence:`${standing} AND ${linkedInvitation('e.id','?18','?2')} AND EXISTS(SELECT 1 FROM raid_teams316 WHERE id=?18 AND status<>'inactive')`,
    teamScope:team,sessionVersion:s.sessionVersion,expiresAt:s.expiresAt,remindMention:null});
  writes.push(...teamSeatWrites335(env,team,id,s.discordId,nonce,b.answer,preference,b.flexRole));
  writes.push(env.DB.prepare(`UPDATE raid_team_invites316 SET answer=?3,answer_nonce=?4 WHERE event_id=?1 AND seat_id IN
    (SELECT id FROM raid_team_seats316 WHERE team_id=?5 AND discord_id=?2)
    AND EXISTS(SELECT 1 FROM community_event_signups r WHERE r.event_id=?1 AND r.discord_id=?2 AND r.write_nonce=?4)`)
    .bind(id,s.discordId,b.answer,nonce,team));
  writes.push(env.DB.prepare("SELECT CASE WHEN decision='bench' THEN 'waitlisted' ELSE ?4 END answer FROM community_event_signups WHERE event_id=?1 AND discord_id=?2 AND write_nonce=?3").bind(id,s.discordId,nonce,b.answer));
  const result=await teamWrite(env,ctx,writes);
  if(result!==FENCE_REFUSED){
    const row=result.at(-1)?.results[0] as {answer:string}|undefined;
    return row?apiJson({eventId:id,answer:row.answer}):held();
  }
  if(b.answer!=='unavailable'){
    const current=await teamRead(env,ctx,'confirmedGuildData',[env.DB.prepare(`SELECT 1 FROM community_events e
      WHERE e.id=?1 AND e.op_id='team316:'||e.id AND e.status='scheduled' AND e.starts_at>${DB_NOW}
      AND ${linkedInvitation('e.id','?2','?3')} AND ${cutoffSql332()}<=${DB_NOW}`).bind(id,team,s.discordId)]);
    if(current!==FENCE_REFUSED&&current[0]?.results.length)return apiJson({error:'signup_deadline_passed',message:'Signups have closed. You can still mark yourself unavailable before the raid starts.'},409);
  }
  return held();
}
async function setTeamAttendanceLabels339(env:Env,ctx:RaidTeamContext,team:string,b:Body){
  if(!ctx.features.has('attendance')||!('actor' in ctx)||ctx.actor.guild!==OLYMPUS_FOREVER_ID||!await originalRaidControl330(env,ctx))return missing();
  const id=eventId(b.eventId),rev=integer(b.revision,1,2147483647,'the event revision'),g=writeGate(ctx),nonce=randomToken();
  if(typeof b.labels!=='string'||b.labels.length>360)throw new CalendarInput('Enter one short outcome label per line.');
  const grant=`EXISTS(SELECT 1 FROM raid_team_events316 x JOIN raid_teams316 t ON t.id=x.team_id WHERE x.event_id=e.id AND x.team_id=?4 AND t.status<>'inactive' AND ${manager('x.team_id','?1')})`;
  const scope=`e.id=?5 AND e.revision=?6 AND e.op_id='team316:'||e.id AND e.status='scheduled' AND e.retain_until>${DB_NOW}
    AND ${grant} AND ${g.sql} AND e.attendance_generation=0 AND ${attendanceUnlocked219('e.id')} AND NOT EXISTS(SELECT 1 FROM community_event_attendance seen WHERE seen.event_id=e.id)`;
  const args=[...g.args,team,id,rev];
  const read=await teamRead(env,ctx,'confirmedGuildData',[env.DB.prepare(`SELECT e.starts_at starts,${labelSql339('e')} config FROM community_events e WHERE ${scope}`).bind(...args)]);
  if(read===FENCE_REFUSED||!read[0]?.results[0])return held();
  const prior=read[0].results[0] as {starts:number;config:string|null};
  let labels:string;try{labels=parseAttendanceLabels339(b.labels,prior.starts,prior.config);}catch{throw new CalendarInput('Use distinct labels of 1–24 characters, one outcome=label per line.');}
  const current='EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND nonce=?2)';
  const result=await teamWrite(env,ctx,[env.DB.prepare(`UPDATE community_events AS e SET revision=revision+1,nonce=?7,updated_at=unixepoch() WHERE ${scope} AND e.starts_at=?8`).bind(...args,nonce,prior.starts),
    env.DB.prepare(`DELETE FROM community_event_changes WHERE event_id=?1 AND action='updated' AND CASE WHEN json_valid(fields) THEN json_extract(fields,'$[0]') END='attendanceTags339' AND ${current}`).bind(id,nonce),
    env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT ?1,'updated',?3,unixepoch(),?4 WHERE ${current}`).bind(id,nonce,ctx.subject.discordId,labels)]);
  return result===FENCE_REFUSED?held():apiJson({eventId:id,revision:rev+1});
}
async function attendance(env:Env,ctx:RaidTeamContext,team:string,b:Body){
  if(!ctx.features.has('attendance'))return missing();
  const id=eventId(b.eventId),rev=integer(b.revision,1,2147483647,'the event revision'),
    rowRev=integer(b.attendanceRevision,0,2147483647,'the recorded attendance revision'),g=writeGate(ctx),nonce=randomToken();
  const seat=b.seatId,outcome=b.state;
  if(typeof seat!=='string'||seat.length>64||typeof outcome!=='string'||!outcomes339.includes(outcome as Outcome339))throw new CalendarInput('Select an invited player and the observed attendance.');
  const reason=outcome==='late'||outcome==='left_early'?outcome:null,state=reason?'present':outcome;
  const eligible=`SELECT s.discord_id FROM raid_team_events316 x ${personalJoin} WHERE x.event_id=?5 AND x.team_id=?4 AND s.id=?7
    AND ${member('s.team_id','s.discord_id')} AND ${manager('x.team_id','?1')}`;
  const out=await teamWrite(env,ctx,[env.DB.prepare(`UPDATE community_events SET attendance_nonce=?8,attendance_generation=attendance_generation+1
    WHERE id=?5 AND op_id='team316:'||id AND revision=?6 AND starts_at<=${DB_NOW} AND retain_until>${DB_NOW} AND status='scheduled'
      AND ${attendanceUnlocked219('community_events.id')} AND ${g.sql} AND EXISTS(${eligible})
      AND COALESCE((SELECT revision FROM community_event_attendance WHERE event_id=?5 AND discord_id=(${eligible})),0)=?9
      AND ${calendarRoom('json_array(('+eligible+'))','?10')}`).bind(...g.args,team,id,rev,seat,nonce,rowRev,scanLimit(env)),
    env.DB.prepare(`INSERT INTO community_event_attendance(event_id,discord_id,state,source,recorded_by,recorded_at,revision,write_nonce,reason_code)
      SELECT e.id,s.discord_id,?3,'officer',?4,${DB_NOW},1,?5,?6 FROM community_events e JOIN raid_team_seats316 s ON s.id=?2
      WHERE e.id=?1 AND e.attendance_nonce=?5 ON CONFLICT(event_id,discord_id) DO UPDATE SET state=excluded.state,source=excluded.source,
      reason_code=excluded.reason_code,recorded_by=excluded.recorded_by,recorded_at=excluded.recorded_at,revision=community_event_attendance.revision+1,write_nonce=excluded.write_nonce`)
    .bind(id,seat,state,ctx.subject!.discordId,nonce,reason)]);
  return out===FENCE_REFUSED?held():apiJson({eventId:id,state,attendanceReason:reason,attendanceRevision:rowRev+1});
}
export async function handleRaidTeamCalendar316(request:Request,env:Env,ctx:RaidTeamContext):Promise<Response>{
  if(!ctx.features.has('events'))return missing();
  if(!ctx.subject||!ctx.capabilities.confirmedGuildData)return teamRefusal(env,request,'confirmedGuildData',ctx);
  const path=new URL(request.url).pathname.slice(BASE.length);
  try{
    if(path==='my-next-raid')return request.method==='GET'?await mine(request,env,ctx):apiJson({error:'method_not_allowed'},405);
    const m=/^([a-f0-9-]{36})\/calendar$/i.exec(path);if(!m)return missing();
    const team=m[1]!;
    if(request.method==='GET')return await list(request,env,ctx,team);
    return apiJson({error:'method_not_allowed'},405);
  }catch(err){if(err instanceof CalendarInput||err instanceof TeamSeatInput335)return apiJson({error:'invalid_schedule',message:err.message},400);throw err;}
}
export async function writeRaidTeamCalendar316(env:Env,ctx:RaidTeamContext,team:string,b:Body):Promise<Response>{
  try{
    switch(b.action){
      case 'schedule':return await schedule(env,ctx,team,b);
      case 'edit':case 'cancel':return await change(env,ctx,team,b);
      case 'deadline':return await deadline(env,ctx,team,b);
      case 'rsvp':return await rsvp(env,ctx,team,b);
      case 'decideSeat':return await managerSeat(env,ctx,team,b);
      case 'attendanceLabels':return await setTeamAttendanceLabels339(env,ctx,team,b);
      case 'attendance':return await attendance(env,ctx,team,b);
      default:throw new CalendarInput('Choose a calendar action.');
    }
  }catch(err){if(err instanceof CalendarInput||err instanceof TeamSeatInput335)return apiJson({error:'invalid_schedule',message:err.message},400);throw err;}
}
