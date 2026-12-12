/**
 * Who is in the guild but has not linked a Discord account through /verify — and which of them may be removed yet.
 *
 * This is the single definition. The watcher carries it into the addon's queue file, where the officer panel offers
 * removals, and /olympus-admin roster reports the same numbers, so Discord and the game can never disagree about who
 * counts as unverified or who is removable.
 *
 * "Unverified" and "removable" are deliberately different. Until build .32 (25 Sep 2026), verifying required a
 * Battle.net link that passed through Discord's OAuth consent screen, and Discord's review of the app blocked that
 * screen — 299 attempts in one hour, none completed. Almost everyone unverified on that date tried and was stopped by
 * us, not by their own inaction. So the grace period runs from whichever is LATER: when the character first appeared
 * on the roster, or when verification started working again. Nobody is offered for removal before it has elapsed,
 * and nobody whose join date is unknown is offered at all.
 */
import type { Env } from "./env";
import { intVar } from "./env";
import { isDiscordRosterLabel } from "./names";
import { linksNotBefore, now } from "./db";
import type { LaunchVerificationCapture } from "./launch-verification227";
import { captureRosterLineage275,rosterVerificationSql275 } from "./roster-verification275";
import { nativeMembershipSourceSql } from './native-rank-schemes';
import { captureStandingBindings, type StandingBindingRow } from './standing-binding';

export const STRICT_ROSTER_DISPLAY_PROTOCOL = "launch-roster-display-v1";
export const STRICT_ROSTER_DISPLAY_PROTOCOL_V2 = "launch-roster-display-v2";
export const STRICT_ROSTER_DISPLAY_PROTOCOL_V3 = "launch-roster-display-v3";
export const STRICT_ROSTER_DISPLAY_PROTOCOL_V4 = "launch-roster-display-v4";
const STRICT_ROSTER_DISPLAY_AGE = 3600;

/** One read against the exact latest admitted native scope. The result has no
 * invitation, moderation, signing or removal authority, even on a fresh read. */
export async function strictRosterDisplay(env: Env, launch: LaunchVerificationCapture,
  protocol: typeof STRICT_ROSTER_DISPLAY_PROTOCOL | typeof STRICT_ROSTER_DISPLAY_PROTOCOL_V2 | typeof STRICT_ROSTER_DISPLAY_PROTOCOL_V3 | typeof STRICT_ROSTER_DISPLAY_PROTOCOL_V4 = STRICT_ROSTER_DISPLAY_PROTOCOL) {
  if (protocol !== STRICT_ROSTER_DISPLAY_PROTOCOL && protocol !== STRICT_ROSTER_DISPLAY_PROTOCOL_V2 && protocol !== STRICT_ROSTER_DISPLAY_PROTOCOL_V3 && protocol !== STRICT_ROSTER_DISPLAY_PROTOCOL_V4) return null;
  if (launch.mode !== "members-only" || !launch.scope || !launch.current()) return null;
  const modern = protocol !== STRICT_ROSTER_DISPLAY_PROTOCOL;
  const bound = protocol === STRICT_ROSTER_DISPLAY_PROTOCOL_V3 || protocol === STRICT_ROSTER_DISPLAY_PROTOCOL_V4;
  const bindings = bound ? captureStandingBindings(env,launch.scope.guild,launch.scope.realm) : null;
  if (bound && !bindings) return null;
  const at = now(), cutoff = linksNotBefore(env), lineage = captureRosterLineage275(env,launch);
  const verification = rosterVerificationSql275('?2','?3','?5','?6','?4');
  const rows = await env.DB.prepare(`WITH snapshot AS MATERIALIZED (
    SELECT id, exported_at, member_count FROM roster_snapshots
    WHERE id = (SELECT MAX(id) FROM roster_snapshots) AND ${nativeMembershipSourceSql('source','?1')}
      AND complete = 1 AND trusted = 1 AND member_count BETWEEN 1 AND 1000
      AND exported_at BETWEEN MAX(?3, ?2 - ${STRICT_ROSTER_DISPLAY_AGE}) AND ?2
      AND member_count = (SELECT COUNT(*) FROM roster_members WHERE snapshot_id = roster_snapshots.id)
  ), linked_guids AS MATERIALIZED (
    SELECT guid, COUNT(*) AS links FROM characters WHERE guid IS NOT NULL GROUP BY guid
  ), native_guids AS MATERIALIZED (
    SELECT rm.guid,COUNT(*) AS links FROM roster_members rm JOIN snapshot s ON s.id=rm.snapshot_id
    WHERE rm.guid IS NOT NULL GROUP BY rm.guid
  )
  SELECT s.exported_at AS snapshotAt, s.member_count AS memberCount, rm.name, rm.guid,
    ${bindings ? 's.id AS snapshotId,rm.name_key AS nativeNameKey,c.discord_id AS discordId,c.bound_at AS boundAt,c.verified_at AS verifiedAt,c.source AS linkSource,p.generation AS privacyGeneration,p.revision AS privacyRevision,' : ''}
    ${verification.status} AS status,
    ${verification.unknownReason} AS unknownReason,
    COALESCE(NULLIF(TRIM(m.username),''), NULLIF(TRIM(u.username),'')) AS username,
    CASE WHEN NULLIF(TRIM(m.username),'') IS NOT NULL THEN NULLIF(TRIM(m.global_name),'')
         WHEN NULLIF(TRIM(u.username),'') IS NOT NULL THEN NULLIF(TRIM(u.global_name),'') END AS displayName
  FROM snapshot s JOIN roster_members rm ON rm.snapshot_id = s.id
  LEFT JOIN characters c ON c.name_key = rm.name_key
  LEFT JOIN linked_guids g ON g.guid = rm.guid
  LEFT JOIN native_guids ng ON ng.guid = rm.guid
  LEFT JOIN members m ON m.discord_id = c.discord_id
  LEFT JOIN site_users u ON u.discord_id = c.discord_id
  LEFT JOIN privacy_subjects p ON p.subject_id = c.discord_id
  ORDER BY rm.name_key LIMIT 1000`).bind(launch.scope.provenance, at, cutoff,
    modern ? 1 : 0, lineage.nativePolicy,lineage.canonicalPolicy).all<StandingBindingRow & {
    snapshotAt: number; memberCount: number; name: string; guid: string | null;
    status: "pending" | "unverified" | "verified" | "unknown";
    unknownReason: "linked_before_cutoff" | "link_review";
    username: string | null; displayName: string | null;
  }>();
  const first = rows.results[0], observedAt = now();
  if (!launch.current() || !lineage.current() || cutoff !== linksNotBefore(env) || observedAt < at || !rows.success || !first
      || first.snapshotAt < observedAt - STRICT_ROSTER_DISPLAY_AGE || rows.results.length !== first.memberCount) return null;
  const verified = [], unverified = [], unknown = [];
  const witnesses = bindings ? await Promise.all(rows.results.map(row => row.status === 'verified' ? bindings.witness(row) : undefined)) : [];
  if (bindings && (!bindings.current() || !launch.current() || !lineage.current() || cutoff !== linksNotBefore(env) || first.snapshotAt < now() - STRICT_ROSTER_DISPLAY_AGE)) return null;
  let index = 0;
  for (const row of rows.results) {
    const bindingWitness = witnesses[index++];
    if (!row.guid || !/^Player-\d+-[0-9A-Fa-f]+$/.test(row.guid) || row.guid.length > 40) continue;
    if (row.status === "verified") {
      verified.push({ name: row.name, guid: row.guid, status: "member",
        username: isDiscordRosterLabel(row.username) ? row.username : null,
        displayName: isDiscordRosterLabel(row.displayName) ? row.displayName : null,
        // Only the current linked character's verification clock is evidence.
        // Older clients reject extra fields. Never substitute a fetch or roster time.
        ...(protocol === STRICT_ROSTER_DISPLAY_PROTOCOL_V4 && bindingWitness && typeof row.verifiedAt === "number"
          && Number.isSafeInteger(row.verifiedAt) && row.verifiedAt > 0 && row.verifiedAt <= at
          ? { verifiedAt: row.verifiedAt } : {}),
        ...(bindingWitness ? { bindingWitness } : {}) });
    } else if (row.status === "unverified" || row.status === "pending") {
      unverified.push({ name: row.name, guid: row.guid, pending: row.status === "pending" });
    } else if (modern) {
      // Old clocks without recognized source lineage remain advisory. Current
      // roster presence alone supplies no verification or role authority.
      unknown.push({ name: row.name, guid: row.guid, reason: row.unknownReason });
    }
  }
  const report = { protocol, fetchedAt: at, snapshotAt: first.snapshotAt,
    guild: launch.scope.guild, realm: launch.scope.realm, verified, unverified };
  return modern ? { ...report, unknown } : report;
}

export interface UnverifiedMember {
  name: string;
  rank: string | null;
  rankIndex: number | null;
  level: number | null;
  class: string | null;
  firstSeen: number | null;  // earliest roster export containing the character; null = unknown
  eligibleAt: number | null; // when removal may first be offered; null = unknown join date, never offered
  pending: boolean;          // holds an unexpired /verify code, i.e. part-way through verifying
}

export interface RankCount {
  rank: string | null;
  rankIndex: number | null;
  total: number;
  unverified: number;
}

export interface UnverifiedReport {
  snapshot: { id: number; exportedAt: number; memberCount: number } | null;
  graceDays: number;
  verifyOpenSince: number;
  firstSeenAvailable: boolean; // false until migrations/2026-09-25-first-seen.sql has been applied
  ranks: RankCount[];
  members: UnverifiedMember[];
  /**
   * Request codes issued and not yet whispered (the Get my code button, 27 Sep). They name no character until they are
   * whispered, so `pending` above cannot protect their holders: somebody in this list may be one of them, part-way
   * through verifying. The addon says so above its removal list.
   */
  openTickets: number;
}

/** Anything bound counts as verified except an officer unbind or a denial. Someone who linked a character, left the
 *  guild and came back did verify it; 'verified' and 'queued' are simply part-way through admission. */
const COUNTS_AS_VERIFIED = "c.status NOT IN ('unbound', 'denied')";

/** Build .32: Battle.net no longer required. The day verification became possible for everyone again. */
export const DEFAULT_VERIFY_OPEN_SINCE = Date.UTC(2026, 8, 25) / 1000;

export function verifyOpenSince(env: Env): number {
  const raw = (env.VERIFY_OPEN_SINCE ?? "").trim();
  if (!raw) return DEFAULT_VERIFY_OPEN_SINCE;
  const n = Number(raw);
  if (Number.isFinite(n) && n > 1e9) return Math.floor(n);
  const t = Date.parse(raw);
  return Number.isFinite(t) ? Math.floor(t / 1000) : DEFAULT_VERIFY_OPEN_SINCE;
}

export function eligibleAt(firstSeen: number | null, openSince: number, graceDays: number): number | null {
  return firstSeen === null ? null : Math.max(firstSeen, openSince) + graceDays * 86400;
}

interface Row {
  name: string;
  rank: string | null;
  rankIndex: number | null;
  level: number | null;
  class: string | null;
  firstSeen: number | null;
  pending: number;
}

export async function unverifiedReport(env: Env): Promise<UnverifiedReport> {
  const graceDays = Math.max(0, intVar(env.UNVERIFIED_GRACE_DAYS, 3));
  const openSince = verifyOpenSince(env);
  const base = { graceDays, verifyOpenSince: openSince };
  // Same choice of snapshot as /olympus-admin roster: the newest row. An unchanged export refreshes that row in place.
  const s = await env.DB.prepare("SELECT id, exported_at, member_count FROM roster_snapshots ORDER BY id DESC LIMIT 1")
    .first<{ id: number; exported_at: number; member_count: number }>();
  const t = now();
  let openTickets = 0;
  try {
    const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM pending WHERE nonce IS NOT NULL AND name_key = '' AND consumed_at IS NULL AND expires_at > ?1")
      .bind(t)
      .first<{ n: number }>();
    openTickets = Number(row?.n ?? 0);
  } catch {
    /* before the schema check has added pending.nonce: there are no request codes yet */
  }
  if (!s) return { ...base, snapshot: null, firstSeenAvailable: false, ranks: [], members: [], openTickets };

  const ranks = await env.DB.prepare(
    `SELECT rm.rank AS rank, rm.rank_index AS rankIndex, COUNT(*) AS total,
            SUM(CASE WHEN c.name_key IS NULL THEN 1 ELSE 0 END) AS unverified
       FROM roster_members rm
       LEFT JOIN characters c ON c.name_key = rm.name_key AND ${COUNTS_AS_VERIFIED}
      WHERE rm.snapshot_id = ?1
      GROUP BY rm.rank, rm.rank_index
      ORDER BY rm.rank_index`,
  )
    .bind(s.id)
    .all<RankCount>();

  const select = (withFirstSeen: boolean) =>
    env.DB.prepare(
      `SELECT rm.name AS name, rm.rank AS rank, rm.rank_index AS rankIndex, rm.level AS level, rm.class AS class,
              ${withFirstSeen ? "fs.first_seen" : "NULL"} AS firstSeen,
              EXISTS (SELECT 1 FROM pending p
                       WHERE p.name_key = rm.name_key AND p.consumed_at IS NULL AND p.expires_at > ?2
          AND NOT EXISTS (SELECT 1 FROM privacy_subjects ps WHERE ps.subject_id = p.discord_id AND ps.state <> 'active')) AS pending
         FROM roster_members rm
         LEFT JOIN characters c ON c.name_key = rm.name_key AND ${COUNTS_AS_VERIFIED}
         ${withFirstSeen ? "LEFT JOIN roster_first_seen fs ON fs.name_key = rm.name_key" : ""}
        WHERE rm.snapshot_id = ?1 AND c.name_key IS NULL
        ORDER BY rm.rank_index DESC, rm.name`,
    )
      .bind(s.id, t)
      .all<Row>();

  let firstSeenAvailable = true;
  let rows;
  try {
    rows = await select(true);
  } catch (e) {
    // The migration has not been applied. Report everyone, offer no one: without a join date there is no grace
    // period to measure, and guessing in the member's disfavour is exactly what this feature must never do.
    if (!/no such table/i.test(String(e))) throw e;
    firstSeenAvailable = false;
    rows = await select(false);
  }

  const members = rows.results.map((r) => ({
    name: r.name,
    rank: r.rank,
    rankIndex: r.rankIndex,
    level: r.level,
    class: r.class,
    firstSeen: r.firstSeen ?? null,
    eligibleAt: eligibleAt(r.firstSeen ?? null, openSince, graceDays),
    pending: !!r.pending,
  }));
  return {
    ...base,
    snapshot: { id: s.id, exportedAt: s.exported_at, memberCount: s.member_count },
    firstSeenAvailable,
    ranks: ranks.results,
    members,
    openTickets,
  };
}
