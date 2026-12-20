import {discordDate397} from './raid-server-time394';
import type {Env} from './env';
import {now} from './db';
import {communityFeatures} from './community-context';
import {destination} from './community-event-delivery';
import {secondsToIso} from './community-time';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import type {CalendarEvent219} from './guild-calendar219';
import {eventParticipantSql226} from './guild-event-owner226';
import {sign,verify} from './site-core';
import {OpsInput343,type OpsView343} from './raid-ops-types343';

const size=8,title='Raid history & CSV';
const held=()=>new OpsInput343('Reopen a guild raid you created. Check organizer access and refresh the report if the dates changed.');
const owned=(alias:'e'|'h')=>`${alias}.created_by=?1 AND ${alias}.retain_until>unixepoch()
  AND ${alias}.status='scheduled' AND ${alias}.op_id NOT LIKE 'team316:%'
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=${alias}.id)`;
const columns=['yes','tentative','no','accepted','bench','tank','healer','damage','unspecified',
  'present','late','left_early','absent','excused','unknown','accepted_unrecorded'] as const;
type Row=Record<typeof columns[number],number>&{starts_at:number;dates:number;revisions:number;oldest:string;newest:string};

// Aggregate only this page's retained occurrences. The union includes attendance
// recorded without a signup. Neither a stale reply nor a missing observation
// becomes an absence. No names, account IDs or free text enter the export.
export async function history345(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,_fields:Record<string,string>):Promise<OpsView343>{
  const features=communityFeatures(env);
  if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||destination(env)?.guild!==a.guild||
     !features.has('events')||!features.has('attendance')||!await guildStaffNow219(env,a))throw held();
  const page=/^page:([1-9]\d{0,4}):(\d{10}):([\w-]{43})$/.exec(value);
  if(value!=='view'&&!page)throw held();
  const index=page?Number(page[1]):1,until=page?Number(page[2]):now()+180;
  if(until<=now()||until>now()+180)throw held();
  const args=[a.id,e.id,e.revision,e.starts_at] as const;
  const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`WITH dates AS MATERIALIZED (
    SELECT h.id,h.starts_at,h.revision+h.signup_generation+h.attendance_generation AS rev
    FROM community_events h WHERE ${owned('h')} AND h.ends_at<=unixepoch()
  ), page AS MATERIALIZED (
    SELECT id,starts_at FROM dates ORDER BY starts_at DESC,id LIMIT ${size} OFFSET ?5
  ), replies AS (
    SELECT d.id,s.discord_id FROM page d JOIN community_event_signups s ON s.event_id=d.id AND s.rsvp_starts_at=d.starts_at
    UNION
    SELECT d.id,x.discord_id FROM page d JOIN community_event_attendance x ON x.event_id=d.id AND x.recorded_at>=d.starts_at
  ), participants AS MATERIALIZED (
    SELECT p.id,s.status,s.raid_role,s.status='yes' AND s.decision='accepted' seated,
      s.status IN ('yes','tentative') AND s.decision='bench' waiting,x.state,x.reason_code
    FROM replies p JOIN page d ON d.id=p.id
    LEFT JOIN community_event_signups s ON s.event_id=p.id AND s.discord_id=p.discord_id AND s.rsvp_starts_at=d.starts_at
    LEFT JOIN community_event_attendance x ON x.event_id=p.id AND x.discord_id=p.discord_id AND x.recorded_at>=d.starts_at
    WHERE ${eventParticipantSql226(env,'p.discord_id')}
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=p.discord_id AND j.state<>'complete')
  ), counts AS (
    SELECT d.starts_at,d.id,
      count(*) FILTER(WHERE status='yes') AS yes,count(*) FILTER(WHERE status='tentative') AS tentative,
      count(*) FILTER(WHERE status='no') AS no,count(*) FILTER(WHERE seated) AS accepted,count(*) FILTER(WHERE waiting) AS bench,
      count(*) FILTER(WHERE seated AND raid_role='tank') AS tank,count(*) FILTER(WHERE seated AND raid_role='healer') AS healer,
      count(*) FILTER(WHERE seated AND raid_role='damage') AS damage,count(*) FILTER(WHERE seated AND raid_role IS NULL) AS unspecified,
      count(*) FILTER(WHERE state='present') AS present,count(*) FILTER(WHERE reason_code='late') AS late,
      count(*) FILTER(WHERE reason_code='left_early') AS left_early,count(*) FILTER(WHERE state='absent') AS absent,
      count(*) FILTER(WHERE state='excused') AS excused,count(*) FILTER(WHERE state='unknown') AS unknown,
      count(*) FILTER(WHERE seated AND state IS NULL) AS accepted_unrecorded
    FROM page d LEFT JOIN participants p ON p.id=d.id GROUP BY d.id
  )
  SELECT totals.*,c.starts_at,${columns.map(k=>'c.'+k).join(',')}
    FROM community_events e CROSS JOIN (SELECT count(*) dates,sum(rev) revisions,
      (SELECT id FROM dates ORDER BY starts_at,id LIMIT 1) oldest,
      (SELECT id FROM dates ORDER BY starts_at DESC,id DESC LIMIT 1) newest FROM dates) totals
    LEFT JOIN counts c ON 1 WHERE e.id=?2 AND e.revision=?3 AND e.starts_at=?4 AND ${owned('e')}
    ORDER BY c.starts_at DESC,c.id`).bind(...args,(index-1)*size)]);
  const rows=result?.results as Row[]|undefined,first=rows?.[0];
  if(!first||!rows)throw held();
  const key='raid-history345';
  const payload=(i:number)=>JSON.stringify([...args,a.birth,a.version,a.generation,first.dates,first.revisions,first.oldest,first.newest,i,until]);
  if(page&&!await verify(env.COOKIE_SECRET,key,payload(index),page[3]!))throw held();
  if(!first.dates)return {title,lines:['No completed guild raids you organized are still retained.']};
  if(!first.starts_at)throw held();

  const pages=Math.ceil(first.dates/size),actions:NonNullable<OpsView343['actions']>=[];
  const add=async(label:string,i:number)=>actions.push({label,value:'page:'+i+':'+until+':'+await sign(env.COOKIE_SECRET,key,payload(i))});
  if(index>1)await add('Newer dates',index-1);
  if(index<pages)await add('Older dates',index+1);
  const sum=(k:typeof columns[number])=>rows.reduce((n,r)=>n+r[k],0);
  const lines=['Your completed guild raids · '+first.dates+' retained · page '+index+' of '+pages,
    'This page · '+sum('yes')+' Yes · '+sum('accepted')+' accepted · '+sum('bench')+' bench · '+sum('present')+' present · '+sum('absent')+' absent',
    'Accepted seats by role · tank / healer / damage / unspecified',
    ...rows.map(r=>discordDate397(r.starts_at,'f')+' · '+r.accepted+' accepted ('+[r.tank,r.healer,r.damage,r.unspecified].join('/')+') · '+r.present+' present · '+r.absent+' absent'),
    'Only currently eligible members count. Attendance includes walk-ins. Late and early departures count as present. Unrecorded seats stay separate from absences.',
    'Copy this page as CSV. Times are UTC in the export.'];
  const copy=[['start_utc',...columns].join(','),...rows.map(r=>[secondsToIso(r.starts_at),...columns.map(k=>r[k])].join(','))].join('\r\n');
  return {title,lines,copy,actions};
}
