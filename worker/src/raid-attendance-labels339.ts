import type {Env} from './env';
import {communityFeatures,randomToken} from './community-context';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import type {GuildActor219} from './guild-command-authority219';
import {guildActorBatch219,guildActorFence219,guildStaffNow219} from './guild-command-authority219';
import type {CalendarEvent219} from './guild-calendar219';
import {attendanceUnlocked219} from './guild-calendar-metadata219';
import {parseAttendanceLabels339} from './raid-attendance-label-data339';
import {originalWebRaidPlanner340} from './raid-web-authority340';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {assistant373,assistantSql373} from './raid-assistants373';

export async function saveAttendanceLabels339(env:Env,a:GuildActor219,e:CalendarEvent219,until:number,input:string):Promise<boolean>{
 if(!Number.isSafeInteger(until)||until>a.deadline||a.guild!==OLYMPUS_FOREVER_ID||!communityFeatures(env).has('attendance'))return false;
 const staff=await guildStaffNow219(env,a);
 if(!staff&&!await assistant373(env,a.id,e.id))return false;
 const manager=!staff?{sql:assistantSql373('e.id','?5'),values:[]}:
   originalWebRaidPlanner340(env,a)?await retainedRaidOrganizer331(env,a,e,7,true):{sql:'1',values:[]};
 if(!manager)return false;
 const labels=parseAttendanceLabels339(input,e.starts_at,e.attendance_labels),nonce=randomToken();
 const current='EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND nonce=?2)';
 const result=await guildActorBatch219(env,a,[env.DB.prepare(`UPDATE community_events AS e SET revision=revision+1,updated_at=unixepoch(),nonce=?4
 WHERE id=?1 AND revision=?2 AND starts_at=?3 AND attendance_generation=0 AND status='scheduled' AND op_id NOT LIKE 'team316:%' AND retain_until>unixepoch()
 AND ?6>unixepoch() AND ${guildActorFence219(env,a,5)} AND ${attendanceUnlocked219('e.id')} AND (${manager.sql})
 AND NOT EXISTS(SELECT 1 FROM community_event_attendance WHERE event_id=?1)`).bind(e.id,e.revision,e.starts_at,nonce,a.id,until,...manager.values),
 env.DB.prepare(`DELETE FROM community_event_changes WHERE event_id=?1 AND action='updated' AND CASE WHEN json_valid(fields) THEN json_extract(fields,'$[0]') END='attendanceTags339' AND ${current}`).bind(e.id,nonce),
 env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT ?1,'updated',?3,unixepoch(),?4 WHERE ${current}`).bind(e.id,nonce,a.id,labels)]);
 return result[0]?.meta.changes===1&&result[2]?.meta.changes===1;
}
