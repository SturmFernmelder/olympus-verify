/** Private Discord editor for dated calendar raids (.423). Both surfaces use
 * the same confirmed-seat map, journal, group sizes and roster generation. */
import type { Env } from './env';
import { now } from './db';
import { communityFeatures, DB_NOW, qualifiesSql, randomToken } from './community-context';
import { scanLimit } from './community-directory';
import { OLYMPUS_FOREVER_ID, validForeverInstall } from './forever-discord';
import { guildActorBatch219, guildActorFence219, type GuildActor219 } from './guild-command-authority219';
import { readCalendar219 } from './guild-calendar219';
import { rsvpPreferenceSql219 } from './guild-calendar-metadata219';
import { eventParticipantNameSql226 } from './guild-event-owner226';
import { raidOrganizerFence307 } from './guild-roster-decisions307';
import { currentGroups376, groupStatements376, placements376 } from './raid-groups376';

export type GroupSeat423 = { ref: string; name: string; role: string; groupNumber: number | null };
export type GroupPlan423 = {
  title: string; startsAt: number; capacity: number; revision: number; generation: number; seats: GroupSeat423[];
};

const open = `(e.op_id=e.id OR e.op_id GLOB 'series336:*') AND e.status='scheduled'
  AND e.created_by IS NOT NULL AND e.starts_at>${DB_NOW} AND e.retain_until>${DB_NOW}`;

// A button is a request to check authority again, never a durable grant.
// ?5 always names the editor, including when moving two other people.
async function authority(env: Env, a: GuildActor219, id: string, until: number, firstWarParam: number) {
  if (!validForeverInstall(env) || a.guild !== OLYMPUS_FOREVER_ID || !communityFeatures(env).has('events') ||
      !/^[A-Za-z0-9_-]{22}$/.test(id) || !Number.isSafeInteger(until) || until <= now() || until > a.deadline) return null;
  const [event] = await readCalendar219(env, a, id);
  if (event?.guild_raid !== 1) return null;
  const manager = await raidOrganizerFence307(env, a, event, firstWarParam);
  if (!manager) return null;
  const fence = `(${manager.sql}) AND ${qualifiesSql('?5')} AND ${guildActorFence219(env, a, 5)}`;
  return { event, fence, proof: manager.values };
}

export async function readGroupPlan423(env: Env, a: GuildActor219, id: string, until = a.deadline): Promise<GroupPlan423 | null> {
  const permit = await authority(env, a, id, until, 6);
  if (!permit) return null;
  const { event, fence, proof } = permit;
  const limit = Math.min(1000, scanLimit(env));
  // Keep an empty authorized plan distinguishable from a lost grant. Never
  // present a truncated group as having spare places or select by a raw ID.
  const [data] = await guildActorBatch219(env, a, [env.DB.prepare(`WITH ${currentGroups376(env)}
    SELECT e.signup_generation AS generation, g.discord_id IS NOT NULL AS seated,
      r.ref, ${eventParticipantNameSql226(env, 'u')} AS name, g.party AS groupNumber,
      COALESCE(${rsvpPreferenceSql219()},s.raid_role,'flexible') AS role
    FROM community_events e LEFT JOIN groups376 g ON 1
    LEFT JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=g.discord_id
    LEFT JOIN site_users u ON u.discord_id=g.discord_id
    LEFT JOIN community_refs r ON r.discord_id=g.discord_id
    WHERE e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND ?4>${DB_NOW} AND ${open} AND ${fence}
    ORDER BY g.party, name COLLATE NOCASE, r.ref LIMIT ?${6 + proof.length}`)
    .bind(id, event.revision, event.starts_at, until, a.id, ...proof, limit + 1)]);
  const rows = data.results as (GroupSeat423 & { generation: number; seated: number })[];
  if (!rows.length || rows.length > limit) return null;
  const seats: GroupSeat423[] = [];
  for (const row of rows) {
    if (!row.seated) continue;
    const { ref, name, role, groupNumber } = row;
    if (!ref || !/^[A-Za-z0-9_-]{22}$/.test(ref)) return null;
    seats.push({ ref, name, role, groupNumber });
  }
  return { title: event.title, startsAt: event.starts_at, capacity: event.capacity ?? 40,
    revision: event.revision, generation: rows[0].generation, seats };
}

export async function saveGroupPlan423(env: Env, a: GuildActor219, id: string, revision: number, generation: number,
  placements: Pick<GroupSeat423, 'ref' | 'groupNumber'>[], until = a.deadline): Promise<boolean> {
  const entries = placements376(placements);
  if (!entries || entries.length > 2 || !Number.isSafeInteger(revision) || revision < 1 ||
      !Number.isSafeInteger(generation) || generation < 0) return false;
  const permit = await authority(env, a, id, until, 9);
  if (!permit || permit.event.revision !== revision) return false;
  const batch = groupStatements376(env, `${open} AND ?8>${DB_NOW}`, permit.fence, {
    eventId: id, nonce: randomToken(), revision, entries, actor: a.id, at: now(),
    generation, proof: [until, ...permit.proof],
  });
  const [update] = await guildActorBatch219(env, a, batch);
  return update.meta.changes === 1;
}
