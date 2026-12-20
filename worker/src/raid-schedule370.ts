/** Site members can plan dates without receiving the private guild calendar.
 * Only shared raids enter this projection. A charter date and a general
 * community event are never inferred to be raids from their titles. */
import type { Env } from "./env";
import { apiJson } from "./site-core";
import { admittedRead, DB_NOW, FENCE_REFUSED, type CommunityContext } from "./community-context";
import { eventParticipantSql226 } from "./guild-event-owner226";
import { seatPolicySql335 } from "./raid-seat-policy335";
import { cutoffSql332 } from "./raid-signup-deadline332";
import { isoToSeconds, secondsToIso } from "./community-time";
import { consumeRateLimit280, rateLimitHeaders280 } from "./soft-rate-limit280";
import { schedulingAuthority370 } from "./community-events";
import { canReviewAttendance399 } from "./raid-attendance399";
import { raidOptions381 } from "./raid-meta381";
import { creatorKindSql394 } from "./creator-edit394";

const eventId = /^[A-Za-z0-9_-]{22}$/;
const denied = () => apiJson({ error: "schedule_access", message: "Sign in with your current Discord server account." }, 403);
const invalid = () => apiJson({ error: "invalid_window", message: "Choose a month or a current raid." }, 400);
type Raid = { open_interest:number; id: string; title: string; starts_at: number; ends_at: number; cutoff: number; capacity: number | null; open_places: number | null };

export async function raidSchedule370(request: Request, env: Env, ctx: CommunityContext): Promise<Response> {
  if (!ctx.features.has("events")) return apiJson({ error: "feature_disabled" }, 404);
  if (!ctx.subject || !ctx.capabilities.applicantWrite || ctx.facts.banned) return denied();
  const me = ctx.subject.discordId;
  const rate = consumeRateLimit280("rs370:" + me, 60, 60);
  if (rate.limited) return apiJson({ error: "slow_down" }, 429, rateLimitHeaders280(rate));
  const params = new URL(request.url).searchParams;
  const standing = env.DB.prepare("SELECT 1 AS ok WHERE NOT EXISTS(SELECT 1 FROM members WHERE discord_id=?1 AND banned=1)").bind(me);
  if (params.get("raidOptions")==="1") {
    const permission=await schedulingAuthority370(env,ctx);
    if (!permission.raid) return denied();
    return raidOptions381(env,ctx,params.get("q")??"",permission.roster);
  }
  if (params.has("receipt")) {
    // Recovery of an uncertain save reveals only whether this account's
    // original form was stored. Never return event or participant data.
    const id = params.get("receipt")!;
    if (!eventId.test(id)) return invalid();
    const result = await admittedRead(env, ctx, "applicantWrite", [standing, env.DB.prepare(
      "SELECT 1 AS ok FROM community_events WHERE id=?1 AND created_by=?2 AND (op_id=id OR op_id='community370:'||id) AND retain_until>unixepoch()"
    ).bind(id, me)]);
    if (result === FENCE_REFUSED || !result[0]!.results.length) return denied();
    return apiJson({ stored: result[1]!.results.length === 1 });
  }
  if (params.has("edit") || params.get("mine") === "1") {
    // .394: a scheduler can reopen their own dates without ever receiving
    // another organizer's calendar, signup counts, names or attendance.
    const id = params.get("edit"), after = params.get("after");
    if (id !== null && !eventId.test(id)) return invalid();
    const cursor = after === null ? null : /^([0-9]{1,12})\.([A-Za-z0-9_-]{22})$/.exec(after);
    if (after !== null && (!cursor || id !== null)) return invalid();
    const permission = await schedulingAuthority370(env, ctx);
    if (!permission.raid) return denied();
    const scope = creatorKindSql394({ scheduleRaid: permission.raid, scheduleEvent: permission.event }, "e");
    const where = id !== null ? "e.id=?2" : cursor ? "(e.starts_at,e.id)>(?2,?3)" : "1";
    const fields = id === null ? "" : ",e.details,e.duration_min,e.capacity,e.role_targets,e.revision,(e.op_id=e.id OR e.op_id GLOB 'series336:*') raid";
    const rows = env.DB.prepare(`SELECT e.id,e.starts_at,e.title${fields} FROM community_events e
      WHERE e.created_by=?1 AND ${scope} AND ${where} AND e.status='scheduled'
      AND e.starts_at>${DB_NOW} AND e.retain_until>${DB_NOW} ORDER BY e.starts_at,e.id LIMIT 21`)
      .bind(me, ...(id !== null ? [id] : cursor ? [Number(cursor[1]),cursor[2]] : []));
    const result = await admittedRead(env, ctx, permission.roster ? "confirmedGuildData" : "applicantWrite", [standing,rows]);
    if (result === FENCE_REFUSED || !result[0]!.results.length) return denied();
    const list = result[1]!.results as {id:string;starts_at:number;title:string;details:string;duration_min:number;
      capacity:number|null;role_targets:string|null;revision:number;raid:number}[];
    const brief = (e: typeof list[number]) => ({ id:e.id, title:e.title, startsAt:secondsToIso(e.starts_at) });
    if (id === null) return apiJson({ dates:list.slice(0,20).map(brief),
      next:list.length>20 ? list[19]!.starts_at+"."+list[19]!.id : null });
    const e = list[0];
    if (!e) return denied();
    return apiJson({ event:{ ...brief(e), details:e.details, durationMin:e.duration_min, capacity:e.capacity,
      roleTargets:e.role_targets ? JSON.parse(e.role_targets) : null, isRaid:e.raid===1, status:"scheduled",
      revision:e.revision, viewer:permission.viewer, canEdit:true, canManage:false } });
  }
  if (params.get("access") === "1") {
    const permission = await schedulingAuthority370(env, ctx);
    const result = await admittedRead(env, ctx, permission.roster ? "confirmedGuildData" : "applicantWrite", [standing]);
    if (result === FENCE_REFUSED || !result[0]!.results.length) return denied();
    return apiJson({ canScheduleEvent: permission.event, canScheduleRaid: permission.raid, viewer: permission.viewer,
      canReviewAttendance: await canReviewAttendance399(env,ctx,permission.creator) });
  }

  // Use the server's clock for the homepage. The month grid uses the viewer's
  // local calendar boundaries and keyset pagination, including tied starts.
  let where: string, args: (number | string)[] = [], limit = 3;
  const id = params.get("id");
  if (id !== null) {
    if (!eventId.test(id)) return invalid();
    where = "e.id=?1";
    args = [id];
    limit = 1;
  } else if (params.has("from") || params.has("to")) {
    const from = params.get("from"), to = params.get("to");
    if (!from || !to) return invalid();
    let start, end;
    try { start = isoToSeconds(from); end = isoToSeconds(to); } catch { return invalid(); }
    if (start >= end || end - start > 32 * 86400) return invalid();
    where = "e.starts_at>=?1 AND e.starts_at<?2 AND e.ends_at>?3";
    args = [Math.max(0, start - 720 * 60), end, start];
    const after = params.get("after");
    if (after !== null) {
      const pair = /^([0-9]{1,12})\.([A-Za-z0-9_-]{22})$/.exec(after);
      if (!pair) return invalid();
      where += " AND (e.starts_at,e.id)>(?4,?5)";
      args.push(Number(pair[1]), pair[2]);
    }
    limit = 100;
  } else {
    if (params.get("limit") !== "3") return invalid();
    where = "e.starts_at>" + DB_NOW;
  }

  const rows = env.DB.prepare(`SELECT e.id,e.title,e.starts_at,e.ends_at,e.capacity,${cutoffSql332()} AS cutoff,
    ${seatPolicySql335('e.id')} IS NULL AS open_interest,
    CASE WHEN e.capacity IS NOT NULL THEN MAX(0,e.capacity-(SELECT COUNT(*) FROM community_event_signups s
      WHERE s.event_id=e.id AND s.decision='accepted' AND ${eventParticipantSql226(env, "s.discord_id")})) END AS open_places
    FROM community_events e WHERE (e.op_id=e.id OR e.op_id GLOB 'series336:*')
    AND e.status='scheduled' AND e.retain_until>${DB_NOW} AND ${where}
    ORDER BY e.starts_at,e.id LIMIT ?${args.length + 1}`).bind(...args, limit === 100 ? limit + 1 : limit);
  const result = await admittedRead(env, ctx, "applicantWrite", [standing, rows]);
  if (result === FENCE_REFUSED || !result[0]!.results.length) return denied();
  const list = result[1]!.results as Raid[], last = list[limit - 1];
  return apiJson({
    raids: list.slice(0, limit).map(e => ({
      id: e.id, title: e.title, startsAt: secondsToIso(e.starts_at), endsAt: secondsToIso(e.ends_at),
      signupClosesAt: secondsToIso(e.cutoff), capacity: e.capacity, openPlaces: e.open_places, openInterest: e.open_interest===1,
    })),
    next: last && list.length > limit ? last.starts_at + "." + last.id : null,
  });
}
