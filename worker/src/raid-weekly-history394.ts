import type { Env } from './env';
import type { CalendarPermissions370, GuildActor219 } from './guild-command-authority219';
import { communityFeatures, organizerIds } from './community-context';
import { eventWarHeadForAccount } from './community-event-delivery';
import { eventParticipantSql226 } from './guild-event-owner226';
import { isSiteAdmin } from './site-core';
import { raidTeamInvitationSql316, raidTeamManagerSql316 } from './raid-teams316';
import { markedNoShow398 } from './raid-no-show398';

/** .394: read only within the organizer's fenced poll query. ?1 is the viewer
 * and u is an eligible respondent with vote w. Keep the sizes transient so a correction,
 * withdrawal of access or expiry takes effect on the next read. */
export async function weeklyHistorySql394(env:Env,a:GuildActor219,roles:CalendarPermissions370,titan:boolean,analysis=false) {
  const listed = organizerIds(env).has(a.id);
  if ((!roles.officer && !listed) || !communityFeatures(env).has('attendance')) return {sql:"'[]'",values:[]};
  // As on the website's attendance list, ordinary officers read their own
  // dates. A published War Head appointment must still hold inside this read.
  const allGuild = roles.council || isSiteAdmin(env,a.id) || listed;
  const war = allGuild ? null : (await eventWarHeadForAccount(env,a.id))?.condition(2);
  const guild = allGuild ? '1' : war ? `(e.created_by=?1 OR (${war.sql}))` : 'e.created_by=?1';
  // Shared raids use the calendar's raid376 discriminator. For private raids
  // require both the manager's seat and the participant's visible invitation.
  // The occurrence capacity is its scheduled size, even for a split team.
  const eligible = `${eventParticipantSql226(env,'w.updated_by')}
    AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j394 WHERE j394.subject_id=w.updated_by AND j394.state<>'complete')`;
  const dates = `e.capacity IN (10,20,40) AND e.status='scheduled'
      AND e.ends_at<=unixepoch() AND e.retain_until>unixepoch()
      AND ((t394.event_id IS NULL AND (e.op_id=e.id OR e.op_id GLOB 'series336:*') AND ${guild})
        OR (e.op_id='team316:'||e.id
          AND ${raidTeamManagerSql316('t394.team_id','?1')}
          AND ${raidTeamInvitationSql316('e.id','t394.team_id','w.updated_by')}))`;
  const present = "a.source='officer' AND a.state='present' AND a.recorded_at BETWEEN e.starts_at AND unixepoch()";
  // A visible zero differs from an unavailable history. Only the invited
  // planner view gets counts. Start from the two member indexes, deduplicate
  // dates, and keep RSVPs independent of officer attendance and explicit
  // no-show receipts. Last dates are raid starts, not the time of the edit.
  const sql = titan ? `CASE WHEN ${eligible} THEN (
    SELECT json_group_object(size,json_object('responses',responses,'attended',attended,'noShows',missed,
      'lastAttended',lastAttended,'lastNoShow',lastMissed${analysis?",'dates411',json(dates411)":""})) FROM (
      SELECT size,COUNT(reply) responses,COUNT(played) attended,COUNT(noShow) missed,
        MAX(played) lastAttended,MAX(noShow) lastMissed
        ${analysis?",json_group_array(played) FILTER (WHERE played IS NOT NULL) dates411":""} FROM (
        SELECT e.capacity size,s406.status reply,
          CASE WHEN ${present} THEN e.starts_at END played,
          CASE WHEN ${markedNoShow398} THEN e.starts_at END noShow
        FROM (
          SELECT event_id FROM community_event_signups WHERE discord_id=w.updated_by
          UNION SELECT event_id FROM community_event_attendance WHERE discord_id=w.updated_by
        ) mine406
        JOIN community_events e ON e.id=mine406.event_id
        LEFT JOIN raid_team_events316 t394 ON t394.event_id=e.id
        LEFT JOIN community_event_attendance a ON a.event_id=e.id AND a.discord_id=w.updated_by
        LEFT JOIN community_event_signups s406 ON s406.event_id=e.id AND s406.discord_id=w.updated_by
          AND s406.rsvp_starts_at=e.starts_at AND s406.updated_at<=unixepoch()
        WHERE ${dates}
      ) GROUP BY size
    )
  ) ELSE '[]' END` : `(SELECT json_group_array(size) FROM (
    SELECT DISTINCT e.capacity AS size
    FROM community_event_attendance a
    JOIN community_events e ON e.id=a.event_id
    LEFT JOIN raid_team_events316 t394 ON t394.event_id=e.id
    WHERE a.discord_id=u.discord_id AND ${present} AND ${eligible} AND ${dates}
      AND EXISTS(SELECT 1 FROM json_each(w.value,'$.sizes') s394
        WHERE s394.type='integer' AND s394.value=e.capacity)
    ORDER BY size
  ))`;
  return {sql,values:war?.values??[],logs:true,archive:allGuild};
}
