/** Forever's public calendar only. The owner's 17 Dec 2026 announcement
 * instruction excludes staff previews, team calendars and comparison dates.
 * Do not infer a raid from a shared start time or a matching character name. */
import type {Env} from './env';
import {OLYMPUS_FOREVER_ID,validForeverInstall,FOREVER_RAID_CHANNEL} from './forever-discord';
import {privacySubjectKey} from './privacy-serving-authority';
import {portalAuthority370,portalRoles370} from './portal-authority370';
import {raidStaffPreview381} from './guild-calendar-metadata219';

// A weekly child copies a signed profile, but has no destination of its own.
// Guard both recurrence setup and rollover before the private marker is lost.
export const publicDestination384=`NOT EXISTS(SELECT 1 FROM community_event_changes h384 WHERE h384.event_id=e.id
     AND CASE WHEN json_valid(h384.fields) THEN json_extract(h384.fields,'$[0]')='raidCard381'
       AND json_extract(h384.fields,'$[4]')='${raidStaffPreview381}' ELSE 1 END)`;
export const noTransfer384=`NOT EXISTS(SELECT 1 FROM site_settings x384 WHERE x384.key='raid-tools343:transfer:'||e.id
  AND CASE WHEN json_valid(x384.value) THEN json_extract(x384.value,'$.data') IS NOT '' ELSE 1 END)`;
export const autoKind384=`((e.op_id=e.id OR e.op_id GLOB 'series336:*' OR e.op_id='community370:'||e.id)
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 private384 WHERE private384.event_id=e.id)
  AND ${publicDestination384}
  AND lower(' '||e.title||' ') NOT GLOB '*[^a-z0-9]test[^a-z0-9]*'
  AND lower(' '||e.title||' ') NOT GLOB '*[^a-z0-9]pilot[^a-z0-9]*'
  AND lower(e.title) NOT LIKE '%staff preview%')`;
export const autoScope384=`(${autoKind384} AND e.status='scheduled' AND e.publication_closed=0
  AND e.retain_until>unixepoch() AND e.starts_at>unixepoch() AND e.starts_at<=unixepoch()+31622400
  AND e.ends_at=e.starts_at+60*e.duration_min AND e.duration_min BETWEEN 15 AND 720)`;

// A scheduler can be a Council member without a verified character. Recheck
// their live scheduling rights without giving them access to the private roster.
export async function autoAuthority384(env:Env,e:{id:string;revision:number;actor:string;community:boolean},trackRead=false){
  if(!validForeverInstall(env)||env.FOREVER_RAID_CHANNEL_ID!==FOREVER_RAID_CHANNEL||
     !/^[1-9]\d{16,19}$/.test(e.actor)||!/^[-_\w]{22}$/.test(e.id))return false;
  const actor=await env.DB.prepare(`SELECT EXISTS(SELECT 1 FROM characters c WHERE c.discord_id=e.created_by AND c.status='member') verified
    FROM community_events e JOIN site_users u ON u.discord_id=e.created_by
    WHERE e.id=?1 AND e.revision=?2 AND e.created_by=?3 AND (e.op_id='community370:'||e.id)=?4
      AND ${autoKind384} AND e.status IN ('scheduled','cancelled') AND e.retain_until>unixepoch()
      AND u.in_server=1 AND u.denied=0
      AND NOT EXISTS(SELECT 1 FROM members m WHERE m.discord_id=e.created_by AND m.banned=1)
      AND NOT EXISTS(SELECT 1 FROM privacy_subjects p WHERE p.subject_id=e.created_by AND p.state<>'active')
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=e.created_by AND j.state<>'complete')
      AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers x WHERE x.subject_key=?5 AND x.retain_until>unixepoch())`)
    .bind(e.id,e.revision,e.actor,e.community?1:0,await privacySubjectKey(env,e.actor)).first<{verified:number}>();
  if(!actor)return false;
  if(actor.verified){
    const roles=await (await import('./guild-command-authority219')).guildCalendarRolesNow219(env,e.actor,OLYMPUS_FOREVER_ID,trackRead);
    return e.community?roles.scheduleEvent:roles.scheduleRaid;
  }
  const role=trackRead?portalRoles370(await (await import('./forever-raid-account')).foreverMemberRoles370(env,e.actor,true)??[]):
    await portalAuthority370(env,e.actor);
  return role.officer||role.council||(!e.community&&role.raidLeader);
}
