/** Organizer placements for regular calendar raids. As with seat offers, the
 * journal's nullable actor is the subject. Its fields contain no identifiers.
 * The separate audit names the authorized editor and counts changes only. */
import type { Env } from "./env";
import { eventParticipantSql226 } from "./guild-event-owner226";

type Placement = { ref: string; groupNumber: number | null };
export function placements376(input: unknown): Placement[] | null {
  if (!Array.isArray(input) || !input.length || input.length > 100) return null;
  const seen = new Set<string>();
  const output: Placement[] = [];
  for (const entry of input) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry) || Object.keys(entry).length !== 2) return null;
    const { ref, groupNumber } = entry;
    if (typeof ref !== "string" || !/^[A-Za-z0-9_-]{22}$/.test(ref) || seen.has(ref) ||
        (groupNumber !== null && (!Number.isSafeInteger(groupNumber) || groupNumber < 1 || groupNumber > 20))) return null;
    seen.add(ref);
    output.push({ ref, groupNumber });
  }
  return output;
}

// A change of start or loss of the accepted seat invalidates its assignment.
// If availability changes outside the editor (e.g. returning to the guild),
// preserve the five most recently assigned eligible seats per group. Older
// overflow remains visible as unassigned. The read and write use the same map.
const size = (group: string) => `MIN(5,COALESCE(e.capacity,40)-5*(${group}-1))`;
export const currentGroups376 = (env: Env) => `
  latest376 AS MATERIALIZED (
    SELECT actor, MAX(id) AS marker FROM community_event_changes
    WHERE event_id=?1 AND actor IS NOT NULL AND action='updated'
      AND json_extract(fields,'$[0]')='raidGroup376' GROUP BY actor
  ), seats376 AS MATERIALIZED (
    SELECT s.discord_id, s.decision_revision, json_extract(h.fields,'$[3]') AS party,
      ROW_NUMBER() OVER (PARTITION BY json_extract(h.fields,'$[3]') ORDER BY h.id DESC) AS seat
    FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
      LEFT JOIN latest376 l ON l.actor=s.discord_id
      LEFT JOIN community_event_changes h ON h.id=l.marker
        AND json_extract(h.fields,'$[1]')=e.starts_at AND json_extract(h.fields,'$[2]')=s.decision_revision
        AND json_type(h.fields,'$[3]')='integer' AND json_extract(h.fields,'$[3]') BETWEEN 1 AND 20
    WHERE e.id=?1 AND (e.op_id=e.id OR e.op_id GLOB 'series336:*') AND e.status='scheduled'
      AND e.retain_until>unixepoch() AND s.status='yes' AND s.decision='accepted' AND s.rsvp_starts_at=e.starts_at
      AND ${eventParticipantSql226(env, "s.discord_id")}
  ), groups376 AS MATERIALIZED (
    SELECT s.discord_id, CASE WHEN s.seat<=${size("s.party")} THEN s.party END AS party
    FROM seats376 s JOIN community_events e ON e.id=?1
  )`;

// Reuse /events/decide's organizer and session fences. Commit a whole swap
// against one calendar revision and one roster generation. No RSVP, decision,
// offer, deadline or Discord publication revision is modified.
export function groupStatements376(env: Env, open: string, fence: string, edit: {
  eventId: string; nonce: string; revision: number; entries: Placement[]; actor: string; at: number;
  generation: number; staff: number; session: number; expires: number; proof: readonly string[];
}) {
  const { eventId, nonce, revision, entries, actor, at, generation, staff, session, expires, proof } = edit;
  const body = JSON.stringify(entries);
  const submitted = `submitted376 AS MATERIALIZED (
    SELECT r.discord_id, json_extract(j.value,'$.groupNumber') AS target
    FROM json_each(?4) j JOIN community_refs r ON r.ref=json_extract(j.value,'$.ref')
  )`;
  return [
    env.DB.prepare(`WITH ${currentGroups376(env)}, ${submitted},
      proposed376 AS (
        SELECT CASE WHEN a.discord_id IS NOT NULL THEN a.target ELSE g.party END AS party
        FROM groups376 g LEFT JOIN submitted376 a ON a.discord_id=g.discord_id
      )
      UPDATE community_events AS e SET signup_generation=signup_generation+1,nonce=?2
      WHERE e.id=?1 AND e.revision=?3 AND e.signup_generation=?7 AND e.created_by IS NOT NULL
        AND ${open} AND ${fence}
        AND (SELECT COUNT(*) FROM groups376 JOIN submitted376 USING(discord_id))=json_array_length(?4)
        AND NOT EXISTS(SELECT party FROM proposed376 WHERE party IS NOT NULL GROUP BY party
          HAVING COUNT(*)>${size("party")})`)
      .bind(eventId, nonce, revision, body, actor, at, generation, staff, session, expires, ...proof),
    env.DB.prepare(`WITH ${submitted}
      INSERT INTO community_event_changes(event_id,action,actor,at,fields)
      SELECT e.id,'updated',s.discord_id,?3,json_array('raidGroup376',e.starts_at,s.decision_revision,a.target)
      FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
        JOIN submitted376 a ON a.discord_id=s.discord_id
      WHERE e.id=?1 AND e.nonce=?2`).bind(eventId, nonce, at, body),
    env.DB.prepare(`INSERT INTO audit(ts,actor,action,subject,details)
      SELECT ?3,?4,'community.raid_groups',?1,?5 FROM community_events e WHERE e.id=?1 AND e.nonce=?2`)
      .bind(eventId, nonce, at, actor, JSON.stringify({ entries: entries.length })),
  ];
}
