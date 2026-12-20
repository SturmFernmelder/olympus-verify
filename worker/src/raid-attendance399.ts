import type { Env } from './env';
import { finishedRaid398, markedNoShow398 } from './raid-no-show398';
import { eventParticipantNameSql226, eventParticipantSql226 } from './guild-event-owner226';
import { admittedRead, FENCE_REFUSED, refusal, type CommunityContext } from './community-context';
import { cursorParts, encodeCursor, orderDigest, scanLimit } from './community-directory';
import { secondsToIso } from './community-time';
import { apiJson } from './site-core';
import { eventWarHeadNow, type WarHeadProof } from './community-event-delivery';
import { assistantSql373 } from './raid-assistants373';
import { deliveryRoles350 } from './raid-resources343-provider';
import { portalAuthority370 } from './portal-authority370';
import { consumeRateLimit280, rateLimitHeaders280 } from './soft-rate-limit280';
import { discordCommandOwner225 } from './discord-command-owner225';
import { validForeverInstall, foreverRaidMode } from './forever-discord';

// .400: Fernmelder's private visual check never supplies an event, member
// reference or revision. Each surface must first prove its current viewer.
export function practiceSignup400(env: Env, viewer: string) {
  if (!validForeverInstall(env) || !foreverRaidMode(env) || !discordCommandOwner225(env,viewer,env.GUILD_ID)) return;
  return {displayName:'Fernmelder', character:'Fern Melder', raidRole:'healer', repeatNoShows:2};
}

// Static SQL expressions only. Callers check the current attendee and reviewer's
// authority on the upcoming date. Re-evaluate each past date independently.
// A receipt is evidence only while its exact attendance revision is current.
const visible = (id: string) => `NOT EXISTS(SELECT 1 FROM privacy_serving_jobs pj399
  WHERE pj399.subject_id=${id} AND pj399.state<>'complete')`;
export function repeatNoShows399(memberSql: string, historyScopeSql: string): string {
  return `(SELECT COUNT(*) FROM community_event_attendance a
    JOIN community_events e ON e.id=a.event_id
    WHERE a.discord_id=${memberSql} AND (${historyScopeSql})
      AND ${visible('a.discord_id')} AND ${markedNoShow398}
    HAVING COUNT(*)>=2)`;
}

// This mirrors assistant373 for a set of dates. The live account checks can
// be shared, but every individual grant and any later revoke stay in SQL.
export async function delegatedDates399(env: Env, actorId: string, param: string): Promise<string> {
  const grant = assistantSql373('e.id', param);
  try {
    const any = await env.DB.prepare(`SELECT 1 FROM community_events e WHERE ${finishedRaid398}
      AND ${assistantSql373('e.id','?1')} LIMIT 1`).bind(actorId).first();
    if (!any || !await deliveryRoles350(env,actorId)) return '0';
    const portal = await portalAuthority370(env,actorId);
    if (portal.raidLeader || portal.council || portal.officer) return grant;
    return `(${grant} AND NOT EXISTS(SELECT 1 FROM community_event_changes lead399
      WHERE lead399.event_id=e.id AND lead399.actor=${param} AND lead399.fields='["raidLead381"]'))`;
  } catch { return '0'; }
}

type Viewer = { id: string; organizer: boolean; roleSenior: boolean; officer: boolean;
  warHead: WarHeadProof | null; assistantEvent?: string };
type Scope = { sql: string; values: readonly string[] };
async function historyScope(env: Env, ctx: CommunityContext, viewer: Viewer): Promise<Scope | null> {
  if (!ctx.capabilities.confirmedGuildData || !ctx.features.has('attendance') || !ctx.features.has('events')) return null;
  // A listed organizer may read every attendance sheet, but a War appointment
  // used to manage someone else's upcoming date still needs its SQL fence.
  if (viewer.warHead) return viewer.warHead.condition(2);
  if (viewer.organizer || viewer.roleSenior) return {sql:'1',values:[]};
  const war = await eventWarHeadNow(env,ctx);
  if (war) return war.condition(2);
  const delegated = await delegatedDates399(env,viewer.id,'?1');
  if (!viewer.officer && delegated==='0') return null;
  return {sql:viewer.officer ? `(e.created_by=?1 OR ${delegated})` : delegated,values:[]};
}

// Never derive a permission from a navigation hint. Recheck it on every page.
export async function canReviewAttendance399(env: Env, ctx: CommunityContext, viewer: Viewer) {
  return !!await historyScope(env,ctx,viewer);
}

const pageSize = 100;
type Row = { id:string; title:string; starts_at:number; ref:string|null; name:string|null;
  state:string|null; no_show:number };
export async function overview399(request: Request, env: Env, ctx: CommunityContext, viewer: Viewer) {
  const limit = consumeRateLimit280('ra399:'+viewer.id,90,60);
  if (limit.limited) return apiJson({error:'slow_down'},429,rateLimitHeaders280(limit));
  const parts = cursorParts(new URL(request.url).searchParams.get('cursor'));
  if (parts && (parts==='invalid' || parts.length!==3 || parts[0]!=='overview399' ||
      typeof parts[1]!=='string' || !/^[a-f0-9]{32}$/.test(parts[1]) ||
      !Number.isSafeInteger(parts[2]) || Number(parts[2])<pageSize || Number(parts[2])%pageSize!==0))
    return apiJson({error:'invalid_cursor'},400);
  const scope = await historyScope(env,ctx,viewer);
  if (!scope) return apiJson({error:'not_organizer'},403);

  // A missing sheet and an empty sheet are both useful. Keep empty dates,
  // walk-ins with actual attendance, and unmarked confirmed seats. A standby,
  // decline, tentative or unanswered offer is never an unmarked seat.
  const bound = scanLimit(env);
  const result = await admittedRead(env,ctx,'confirmedGuildData',[
    env.DB.prepare(`WITH dates AS MATERIALIZED (
        SELECT e.id,e.title,e.starts_at,e.op_id,e.status,e.ends_at,e.retain_until
        FROM community_events e WHERE ${finishedRaid398} AND (${scope.sql}) AND ${visible('?1')}
      ), people AS (
        SELECT a.event_id,a.discord_id FROM community_event_attendance a JOIN dates d ON d.id=a.event_id
        WHERE a.recorded_at BETWEEN d.starts_at AND unixepoch()
        UNION
        SELECT s.event_id,s.discord_id FROM community_event_signups s JOIN dates d ON d.id=s.event_id
        WHERE s.decision='accepted' AND s.status='yes' AND s.rsvp_starts_at=d.starts_at
      ), admitted AS MATERIALIZED (
        SELECT p.event_id,p.discord_id,r.ref,${eventParticipantNameSql226(env,'u')} AS name
        FROM people p JOIN community_refs r ON r.discord_id=p.discord_id
        JOIN site_users u ON u.discord_id=p.discord_id
        WHERE ${eventParticipantSql226(env,'p.discord_id')} AND ${visible('p.discord_id')}
      )
      SELECT e.id,e.title,e.starts_at,m.ref,m.name,a.state,CASE WHEN ${markedNoShow398} THEN 1 ELSE 0 END AS no_show
      FROM dates e LEFT JOIN admitted m ON m.event_id=e.id
      LEFT JOIN community_event_attendance a ON a.event_id=e.id AND a.discord_id=m.discord_id
        AND a.recorded_at BETWEEN e.starts_at AND unixepoch()
      ORDER BY e.starts_at DESC,e.id,m.ref LIMIT ${bound+1}`).bind(viewer.id,...scope.values)
  ]);
  if (result===FENCE_REFUSED) return refusal(env,request,'confirmedGuildData');
  const rows = result[0]!.results as Row[];
  if (rows.length>bound) return apiJson({error:'events_too_large'},503);
  const digest = await orderDigest(rows.map(r=>[r.id,r.starts_at,r.title,r.ref,r.name,r.state,r.no_show]));
  const offset = parts ? Number(parts[2]) : 0;
  if (parts && (digest!==parts[1] || offset>=rows.length)) return apiJson({error:'cursor_stale'},409);
  const page = rows.slice(offset,offset+pageSize);
  const raids = new Map(page.map(r=>[r.id,{id:r.id,title:r.title,startsAt:secondsToIso(r.starts_at)}]));
  const practice = ctx.capabilities.communityStaff && viewer.id===ctx.subject?.discordId
    ? practiceSignup400(env,viewer.id) : undefined;
  return apiJson({practice,raids:[...raids.values()],entries:page.filter(r=>r.ref!==null).map(r=>({
    eventId:r.id,ref:r.ref,displayName:r.name||'Member',state:r.state,noShow:r.no_show===1,
  })),nextCursor: offset+pageSize<rows.length ? encodeCursor(['overview399',digest,offset+pageSize]) : null});
}

// The main signup response can go to ordinary members. Only start a second,
// admitted read after proving this date's seat manager. A concurrent roster
// edit or grant withdrawal must not attach history to another snapshot.
export async function signupWarnings399(env: Env, ctx: CommunityContext, viewer: Viewer,
  event: {id:string; revision:number; signup_generation:number}) {
  const counts = new Map<string,number>();
  const scope = await historyScope(env,ctx,viewer);
  if (!scope) return counts;
  const current = viewer.roleSenior ? '1' : viewer.warHead ? scope.sql :
    viewer.assistantEvent===event.id ? assistantSql373('future.id','?1') :
    viewer.officer || viewer.organizer ? 'future.created_by=?1' : '0';
  const first = 2+scope.values.length;
  const result = await admittedRead(env,ctx,'confirmedGuildData',[
    env.DB.prepare(`SELECT s.discord_id,${repeatNoShows399('s.discord_id',scope.sql)} AS n
      FROM community_event_signups s JOIN community_events future ON future.id=s.event_id
      WHERE future.id=?${first} AND future.revision=?${first+1} AND future.signup_generation=?${first+2}
        AND future.starts_at>unixepoch() AND future.retain_until>unixepoch() AND future.status='scheduled'
        AND (future.op_id=future.id OR future.op_id GLOB 'series336:*')
        AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=future.id)
        AND (${current}) AND ${visible('?1')} AND s.status IN ('yes','tentative')
        AND s.rsvp_starts_at=future.starts_at AND ${eventParticipantSql226(env,'s.discord_id')}
      LIMIT ${scanLimit(env)+1}`).bind(viewer.id,...scope.values,event.id,event.revision,event.signup_generation)
  ]);
  if (result===FENCE_REFUSED) return FENCE_REFUSED;
  for (const row of result[0]!.results as {discord_id:string;n:number|null}[]) {
    if (row.n!==null && row.n>=2) counts.set(row.discord_id,row.n);
  }
  return counts;
}
