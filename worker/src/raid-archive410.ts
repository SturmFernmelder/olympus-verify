import type { Env } from './env';
import { communityFeatures } from './community-context';
import { autoKind384 } from './event-scope384';
import { eventParticipantSql226 } from './guild-event-owner226';
import { titanArchivePrefix410, titanPrefix404 } from './raid-weekly-data394';

// The archive and all four deletes must operate on exactly the same page.
export const dueEvents410 = 'SELECT id FROM community_events WHERE retain_until <= ?1 ORDER BY retain_until, id LIMIT ?2';

/** .410: keep a positive size/date for current Titan respondents when
 * the correction window closes. Never persist an RSVP or a no-show here.
 * Existing .409 respondents keep prior history. Later enrollments have
 * an immutable lower bound preserved across edits and reset on withdrawal. */
export function archiveParticipation410(env: Env, at: number, limit: number): D1PreparedStatement {
  return env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at,updated_by)
    SELECT '${titanArchivePrefix410}'||substr(w.key,${titanPrefix404.length+1})||':'||e.capacity||':'||e.starts_at,
      json_object('size',e.capacity,'at',e.starts_at,'retain',min(w.value->>'retain',e.starts_at+31536000)),
      unixepoch(),a.discord_id
    FROM community_events e
    JOIN community_event_attendance a ON a.event_id=e.id
    JOIN site_users u ON u.discord_id=a.discord_id
    LEFT JOIN privacy_subjects ps ON ps.subject_id=u.discord_id
    JOIN site_settings w ON w.key='${titanPrefix404}'||u.account_incarnation||':'||coalesce(ps.generation,'-')
      AND w.updated_by=a.discord_id
    WHERE ?3=1 AND e.id IN (${dueEvents410}) AND e.retain_until<=unixepoch()
      AND e.status='scheduled' AND e.ends_at<=unixepoch() AND e.starts_at+31536000>unixepoch()
      AND e.capacity IN (10,20,40) AND (e.op_id=e.id OR e.op_id GLOB 'series336:*') AND ${autoKind384}
      AND a.source='officer' AND a.state='present' AND a.recorded_at BETWEEN e.starts_at AND e.retain_until
      AND ${eventParticipantSql226(env,'a.discord_id')}
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=a.discord_id AND j.state<>'complete')
      AND CASE WHEN json_valid(w.value) THEN
        (json_type(w.value,'$.since410') IS NULL OR json_type(w.value,'$.since410')='integer')
        AND coalesce(w.value->>'since410',0) BETWEEN 0 AND e.ends_at
        AND json_type(w.value,'$.hours')='text' AND json_type(w.value,'$.retain')='integer'
        AND w.value->>'retain'>unixepoch() ELSE 0 END
    ON CONFLICT(key) DO NOTHING`).bind(at,limit,communityFeatures(env).has('attendance')?1:0);
}
