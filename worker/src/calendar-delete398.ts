import type {Env} from "./env";
import {admitted, admittedRead, FENCE_REFUSED, fenceSql, randomToken, type CommunityContext} from "./community-context";
import {apiJson, isSiteAdmin, siteAdmins, sign, verify} from "./site-core";
import {linkedDates389} from "./raid-linked-config389";
import {deletionPrefix398} from "./event-tombstone398";

type Listing = {id:string; revision:number; title:string; starts_at:number; duration_min:number; capacity:number|null};
type Candidate = Listing & {eligible:number};
const purpose = "cancelled-listing398";
const admin = (env:Env, ctx:CommunityContext) => !!ctx.subject && ctx.capabilities.confirmedGuildData &&
  ctx.capabilities.communityStaff && isSiteAdmin(env,ctx.subject.discordId);

// Operational keys and JSON include publication state, unpublished schedules,
// resources, locks, link/import custody and invitations. Check opaque strings
// too. A malformed setting must never be parsed as trusted JSON.
function reference(column:string, key:string) {
  return `(instr(${column},${key})>0 OR CASE WHEN instr(${column},char(92)||'u')>0 AND json_valid(${column})
    THEN EXISTS(SELECT 1 FROM json_tree(${column}) j WHERE instr(j.key,${key})>0 OR (j.type='text' AND instr(j.atom,${key})>0))
    ELSE 0 END)`;
}
const series = "json_extract(h.fields,'$[1]')";
const detached = `h.action='updated' AND h.actor IS NULL AND json_array_length(h.fields)=2
  AND json_extract(h.fields,'$[0]')='seriesMember336' AND json_type(h.fields,'$[1]')='text'
  AND length(CAST(${series} AS BLOB))=22 AND ${series} NOT GLOB '*[^A-Za-z0-9_-]*' AND instr(${series},char(0))=0
  AND (e.op_id=e.id OR substr(e.op_id,1,33)='series336:'||${series}||':')
  AND NOT EXISTS(SELECT 1 FROM site_settings w WHERE instr(w.key,${series})>0 OR ${reference("w.value",series)})
  AND NOT EXISTS(SELECT 1 FROM community_event_changes t WHERE json_extract(t.fields,'$[0]')='seriesTemplate336'
    AND (json_extract(t.fields,'$[1]')=${series}
      OR EXISTS(SELECT 1 FROM community_event_changes m WHERE m.event_id=t.event_id
        AND json_extract(m.fields,'$[0]')='seriesMember336' AND json_extract(m.fields,'$[1]')=${series})
      OR EXISTS(SELECT 1 FROM community_events owner WHERE owner.id=t.event_id
        AND substr(owner.op_id,1,33)='series336:'||${series}||':')))`;

// Deliberately allow only known harmless history. An old time change hides
// the original end, so keep that date for retention instead of guessing.
// Unknown future marker types are protected by default, including no-shows.
const cleanHistory = `NOT EXISTS(SELECT 1 FROM community_event_changes h WHERE h.event_id=e.id
  AND NOT COALESCE((
    (h.action IN ('created','cancelled') AND h.fields='[]')
    OR (h.action='updated' AND json_type(h.fields)='array' AND json_array_length(h.fields)>0
      AND NOT EXISTS(SELECT 1 FROM json_each(h.fields) f WHERE f.type<>'text' OR f.value NOT IN ('title','details','capacity','roleTargets')))
    OR (${detached})
  ),0))`;
const safe = `e.status='cancelled' AND e.ends_at<unixepoch() AND e.retain_until>unixepoch()
  AND e.id NOT IN (${linkedDates389})
  AND (e.op_id=e.id OR e.op_id='community370:'||e.id OR
    (e.op_id GLOB 'series336:*:????-??-??T??:??' AND length(e.op_id)=49 AND
      strftime('%Y-%m-%dT%H:%M',substr(e.op_id,34),'+0 minutes')=substr(e.op_id,34) AND
      EXISTS(SELECT 1 FROM community_event_changes h WHERE h.event_id=e.id AND ${detached})))
  AND e.signup_generation=0 AND e.attendance_generation=0 AND e.attendance_nonce IS NULL
  AND e.publication_closed=0 AND e.reminder_closed=0
  AND NOT EXISTS(SELECT 1 FROM community_event_signups WHERE event_id=e.id)
  AND NOT EXISTS(SELECT 1 FROM community_event_attendance WHERE event_id=e.id)
  AND NOT EXISTS(SELECT 1 FROM community_event_deliveries WHERE event_id=e.id)
  AND NOT EXISTS(SELECT 1 FROM community_event_reminders WHERE event_id=e.id)
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 WHERE event_id=e.id OR series_id=e.id)
  AND NOT EXISTS(SELECT 1 FROM raid_team_invites316 WHERE event_id=e.id)
  AND NOT EXISTS(SELECT 1 FROM raid_signup_details333 WHERE event_id=e.id)
  AND NOT EXISTS(SELECT 1 FROM raid_signup_answers338 WHERE event_id=e.id)
  AND NOT EXISTS(SELECT 1 FROM raid_points339 WHERE event_id=e.id)
  AND NOT EXISTS(SELECT 1 FROM privacy_provider_messages WHERE instr(operation_id,e.id)>0)
  AND NOT EXISTS(SELECT 1 FROM site_settings w WHERE instr(w.key,e.id)>0 OR ${reference("w.value","e.id")})
  AND NOT EXISTS(SELECT 1 FROM community_event_changes h WHERE h.event_id<>e.id AND ${reference("h.fields","e.id")})
  AND ${cleanHistory}`;

function review(ctx:CommunityContext, e:Listing) {
  const s=ctx.subject!;
  return JSON.stringify([s.discordId,s.sessionVersion,s.expiresAt,s.accountIncarnation,s.privacyGeneration,
    e.id,e.revision,e.title,e.starts_at,e.duration_min,e.capacity]);
}

async function candidate(env:Env,ctx:CommunityContext,id:string) {
  const rows=await admittedRead(env,ctx,"confirmedGuildData",[
    env.DB.prepare(`SELECT e.id,e.revision,e.title,e.starts_at,e.duration_min,e.capacity,
      CASE WHEN ${safe} THEN 1 ELSE 0 END eligible FROM community_events e WHERE e.id=?1`).bind(id)
  ]);
  if(rows===FENCE_REFUSED) return FENCE_REFUSED;
  return rows[0]!.results[0] as Candidate|undefined;
}

export async function deleteControls398(env:Env,ctx:CommunityContext,e:Listing) {
  if(!admin(env,ctx))return {};
  const row=await candidate(env,ctx,e.id);
  if(!row||row===FENCE_REFUSED||!row.eligible||review(ctx,e)!==review(ctx,row))return {};
  return {canDeleteCancelled:true,deleteProof:await sign(env.COOKIE_SECRET,purpose,review(ctx,row))};
}

const forbidden=()=>apiJson({error:"admin_required",message:"A current roster-confirmed website administrator is required."},403);
const missing=()=>apiJson({error:"event_not_found",message:"This listing no longer exists."},404);
const held=()=>apiJson({error:"deletion_held",message:"This listing changed or has protected records. Reopen it to check its current status."},409);
const claim=`EXISTS(SELECT 1 FROM site_settings WHERE key='${deletionPrefix398}'||?1 AND value=?2)`;

export async function deleteCancelled398(env:Env,ctx:CommunityContext,id:string,revision:number,proof:unknown) {
  if(!admin(env,ctx))return forbidden();
  const row=await candidate(env,ctx,id);
  if(row===FENCE_REFUSED)return forbidden();
  if(!row)return missing();
  if(row.revision!==revision)return apiJson({error:"revision_conflict",message:"Reopen the listing and review its current revision."},409);
  if(!row.eligible)return held();
  if(typeof proof!=="string"||proof.length!==43||!await verify(env.COOKIE_SECRET,purpose,review(ctx,row),proof))return forbidden();

  const s=ctx.subject!, nonce=randomToken();
  // One native D1 batch. Only the winning transaction owns the receipt.
  // The first statement repeats every raw dependency and the current account
  // fence. No cleanup is attempted to make a listing eligible. The permanent
  // marker has no administrator or member identity. Audit follows normal erasure.
  const result=await admitted(env,ctx,[
    env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
      SELECT '${deletionPrefix398}'||e.id,?2,unixepoch() FROM community_events e
      WHERE e.id=?1 AND e.revision=?3 AND e.title=?4 AND e.starts_at=?5 AND e.duration_min=?6 AND e.capacity IS ?7
        AND ?8 IN (SELECT value FROM json_each(?11)) AND ${fenceSql("confirmedGuildData",8,9,10,s.privacyGeneration,s.accountIncarnation)}
        AND ${safe}`).bind(id,nonce,revision,row.title,row.starts_at,row.duration_min,row.capacity,
          s.discordId,s.sessionVersion,s.expiresAt,JSON.stringify([...siteAdmins(env)])),
    env.DB.prepare(`DELETE FROM community_events WHERE id=?1 AND revision=?3 AND status='cancelled' AND ${claim}`).bind(id,nonce,revision),
    env.DB.prepare(`INSERT INTO audit(ts,actor,action,subject,details)
      SELECT unixepoch(),?3,'community.event_deleted',?1,NULL WHERE ${claim} AND changes()=1`).bind(id,nonce,s.discordId),
    env.DB.prepare(`DELETE FROM community_event_changes WHERE event_id=?1 AND ${claim}`).bind(id,nonce),
    // A suppressed operation (e.g. a rejecting trigger) must roll this whole
    // batch back just like an SQL error, never leave a partial deletion.
    env.DB.prepare(`SELECT CASE WHEN ${claim} AND (
      EXISTS(SELECT 1 FROM community_events WHERE id=?1) OR EXISTS(SELECT 1 FROM community_event_changes WHERE event_id=?1)
      OR NOT EXISTS(SELECT 1 FROM audit WHERE subject=?1 AND action='community.event_deleted' AND actor=?3))
      THEN json_extract('incomplete_deletion','$') ELSE 1 END`).bind(id,nonce,s.discordId)
  ]);
  if(result!==FENCE_REFUSED)return apiJson({deleted:true,eventId:id});
  const current=await candidate(env,ctx,id);
  return current===FENCE_REFUSED?forbidden():!current?missing():held();
}
