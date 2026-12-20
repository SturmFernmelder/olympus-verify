import type { Env } from './env';
import { eventParticipantSql226 } from './guild-event-owner226';

// A no-show is an explicit, single-player decision about one confirmed seat.
// The attendance row stays 'absent' for ordinary attendance consumers. A
// correction from *either* client replaces its revision and random write token,
// so an older receipt can never turn a new absence into a no-show.
export type ConfirmedSeat398 = { eventRevision: number; signupRevision: number; decisionRevision: number };
export const finishedRaid398 = `(e.op_id=e.id OR e.op_id GLOB 'series336:*')
  AND e.status='scheduled' AND e.ends_at<=unixepoch() AND e.retain_until>unixepoch()
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)`;
const confirmed398 = `s.status='yes' AND s.decision='accepted' AND s.rsvp_starts_at=e.starts_at`;

// Parameter 10 is reserved by recordAttendance for a mutually exclusive
// attendance review or no-show check. Bind the target and all seat revisions
// inside the first statement of the same admitted attendance batch.
export function noShowFence398(env: Env) {
  return ` AND EXISTS(SELECT 1 FROM community_events e
    JOIN community_event_signups s ON s.event_id=e.id
    JOIN community_refs r ON r.discord_id=s.discord_id
    WHERE e.id=?1 AND ${finishedRaid398} AND ${confirmed398}
      AND s.discord_id=json_extract(?10,'$.member') AND r.ref=json_extract(?10,'$.ref')
      AND e.revision=json_extract(?10,'$.eventRevision')
      AND s.revision=json_extract(?10,'$.signupRevision')
      AND s.decision_revision=json_extract(?10,'$.decisionRevision')
      AND ${eventParticipantSql226(env,'s.discord_id')}
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete'))`;
}

export function noShowReceipt398(env: Env, eventId: string, nonce: string) {
  return env.DB.prepare(`INSERT INTO community_event_changes(event_id,actor,action,at,fields)
    SELECT e.id,a.discord_id,'updated',a.recorded_at,json_array('raidNoShow398',a.revision,e.starts_at,a.write_nonce)
    FROM community_events e JOIN community_event_attendance a ON a.event_id=e.id
    WHERE e.id=?1 AND e.attendance_nonce=?2 AND a.write_nonce=?2 AND a.state='absent' AND a.source='officer'`)
    .bind(eventId,nonce);
}

export const markedNoShow398 = `a.state='absent' AND a.source='officer'
  AND a.recorded_at BETWEEN e.ends_at AND unixepoch() AND ${finishedRaid398}
  AND EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=e.id
    AND s.discord_id=a.discord_id AND ${confirmed398})
  AND EXISTS(SELECT 1 FROM community_event_changes c
    WHERE c.event_id=e.id AND c.actor=a.discord_id AND c.at=a.recorded_at AND c.action='updated'
      AND c.fields=json_array('raidNoShow398',a.revision,e.starts_at,a.write_nonce))`;

// Scope each historical date independently. An assistant's appointment covers
// only the open date. Neither event titles nor IDs are sent to the client.
export function noShowColumns398(seniorSql: string) {
  return `, s.revision AS signup_revision, s.decision_revision, s.decision, s.rsvp_starts_at,
    (SELECT json_object('count',COUNT(*),'other',MAX(CASE WHEN e.id<>?1 THEN e.starts_at END),'here',MAX(e.id=?1))
     FROM community_event_attendance a JOIN community_events e ON e.id=a.event_id
     WHERE a.discord_id=m.discord_id AND (e.id=?1 OR e.created_by=?3 OR ${seniorSql})
       AND ${markedNoShow398}) AS no_shows`;
}
