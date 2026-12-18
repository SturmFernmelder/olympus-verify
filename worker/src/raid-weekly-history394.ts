import type { Env } from './env';
import type { CalendarPermissions370, GuildActor219 } from './guild-command-authority219';
import { communityFeatures, organizerIds } from './community-context';
import { eventWarHeadForAccount } from './community-event-delivery';
import { eventParticipantSql226 } from './guild-event-owner226';
import { isSiteAdmin } from './site-core';
import { raidTeamInvitationSql316, raidTeamManagerSql316 } from './raid-teams316';

/** .394: read only within the organizer's fenced poll query. ?1 is the viewer
 * and u is an eligible respondent with vote w. Keep the sizes transient so a correction,
 * withdrawal of access or expiry takes effect on the next read. */
export async function weeklyHistorySql394(env:Env,a:GuildActor219,roles:CalendarPermissions370) {
  const listed = organizerIds(env).has(a.id);
  if ((!roles.officer && !listed) || !communityFeatures(env).has('attendance')) return {sql:"'[]'",values:[]};
  // As on the website's attendance list, ordinary officers read their own
  // dates. A published War Head appointment must still hold inside this read.
  const allGuild = roles.council || isSiteAdmin(env,a.id) || listed;
  const war = allGuild ? null : (await eventWarHeadForAccount(env,a.id))?.condition(2);
  const guild = allGuild ? '1' : war ? `(e394.created_by=?1 OR (${war.sql}))` : 'e394.created_by=?1';
  // Shared raids use the calendar's raid376 discriminator. For private raids
  // require both the manager's seat and the participant's visible invitation.
  // The occurrence capacity is its scheduled size, even for a split team.
  const sql = `(SELECT json_group_array(size) FROM (
    SELECT DISTINCT e394.capacity AS size
    FROM community_event_attendance a394
    JOIN community_events e394 ON e394.id=a394.event_id
    LEFT JOIN raid_team_events316 t394 ON t394.event_id=e394.id
    WHERE a394.discord_id=u.discord_id AND a394.source='officer' AND a394.state='present'
      AND ${eventParticipantSql226(env,'a394.discord_id')}
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j394 WHERE j394.subject_id=a394.discord_id AND j394.state<>'complete')
      AND a394.recorded_at BETWEEN e394.starts_at AND unixepoch()
      AND e394.capacity IN (10,20,40) AND e394.status='scheduled'
      AND EXISTS(SELECT 1 FROM json_each(w.value,'$.sizes') s394
        WHERE s394.type='integer' AND s394.value=e394.capacity)
      AND e394.ends_at<=unixepoch() AND e394.retain_until>unixepoch()
      AND ((t394.event_id IS NULL AND (e394.op_id=e394.id OR e394.op_id GLOB 'series336:*') AND ${guild})
        OR (e394.op_id='team316:'||e394.id
          AND ${raidTeamManagerSql316('t394.team_id','?1')}
          AND ${raidTeamInvitationSql316('e394.id','t394.team_id','a394.discord_id')}))
    ORDER BY size
  ))`;
  return {sql,values:war?.values??[]};
}
