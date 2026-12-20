import type { Env } from './env';
import { apiJson, sign, verify } from './site-core';
import { admittedRead, FENCE_REFUSED, refusal, type CommunityContext } from './community-context';
import { eventParticipantNameSql226, eventParticipantSql226 } from './guild-event-owner226';
import { attendanceUnlocked219 } from './guild-calendar-metadata219';
import { linksNotBefore, now } from './db';
import { captureLaunchVerification } from './launch-verification227';
import { nativeMembershipSourceSql } from './native-rank-schemes';

type Mark = 'present'|'absent'|'excused';
type Note = 'late'|'left_early'|null;
type Input = { line:number; id:string; state:Mark; reason:Note };
type Match = { discord_id:string; input_key:string; ref:string; display_name:string; state:string|null; reason_code:Note; recorded_at:number|null; revision:number|null; signup:number };
type Snapshot = { created_by:string|null; revision:number; signup_generation:number; attendance_generation:number; starts_at:number; ends_at:number; title:string; capacity:number|null };

// A narrow CSV dialect. No names, automatic no-shows, floats, arbitrary notes or
// signup exports. Preserve snowflakes as strings, including in D1's json_each.
export function attendanceCsv397(raw:unknown):Input[]|{line:number} {
  if (typeof raw!=='string'||raw.length>8192) return {line:0};
  const rows:Input[]=[], seen=new Set<string>();
  const lines=raw.replace(/^\uFEFF/,'').split(/\r\n|\r|\n/);
  let guid=false;
  for(let i=0;i<lines.length;i++){
    const line=i+1, text=lines[i]!.trim();
    if(!text)continue;
    const cells=text.split(',').map(x=>x.trim().replace(/^"([^"]*)"$/,'$1'));
    if(i===0&&/^(discord_id|character_guid),state(,reason)?$/.test(cells.join(','))){
      guid=cells[0]==='character_guid';
      continue;
    }
    const [key,state,detail]=cells, reason=detail||null;
    const id=key?.match(/^<@!?([1-9][0-9]{16,19})>$/)?.[1]??key;
    if(!id||(guid?(!/^Player-[1-9][0-9]{0,5}-[A-F0-9]{8}$/.test(id)||state!=='present'):!/^[1-9][0-9]{16,19}$/.test(id))||seen.has(id)||cells.length>3||rows.length>=100||
       (state!=='present'&&state!=='absent'&&state!=='excused')||
       (reason!==null&&(state!=='present'||(reason!=='late'&&reason!=='left_early')))) return {line};
    rows.push({line,id,state,reason});
    seen.add(id);
  }
  return rows.length?rows:{line:0};
}

// A GUID can identify one observed character only when the same account held
// it before the raid and it is present in the current, scoped trusted roster.
const matchSql=(env:Env,proof?:string)=>`FROM community_refs r JOIN site_users u ON u.discord_id=r.discord_id
  ${proof?`JOIN characters c397 ON c397.discord_id=r.discord_id
    JOIN roster_snapshots snap ON snap.id=(SELECT MAX(id) FROM roster_snapshots)
    JOIN roster_members rm ON rm.snapshot_id=snap.id AND rm.name_key=c397.name_key AND rm.guid=c397.guid
    JOIN community_events encounter ON encounter.id=?1`:''}
  LEFT JOIN community_event_attendance a ON a.discord_id=r.discord_id AND a.event_id=?1
  LEFT JOIN community_event_signups s ON s.discord_id=r.discord_id AND s.event_id=?1
  WHERE (s.discord_id IS NOT NULL OR a.discord_id IS NOT NULL OR
    EXISTS(SELECT 1 FROM community_profiles p WHERE p.discord_id=r.discord_id AND p.listed=1))
  AND ${eventParticipantSql226(env,'r.discord_id')}
  AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs pj WHERE pj.subject_id=r.discord_id AND pj.state<>'complete')
  ${proof?`AND c397.status='member' AND c397.bound_at BETWEEN 1 AND encounter.starts_at
    AND c397.verified_at BETWEEN max(c397.bound_at,json_extract(${proof},'$.since')) AND encounter.starts_at
    AND snap.trusted=1 AND snap.complete=1 AND snap.exported_at BETWEEN encounter.starts_at AND unixepoch()+5
    AND snap.member_count=(SELECT count(*) FROM roster_members WHERE snapshot_id=snap.id)
    AND ${nativeMembershipSourceSql('snap.source',`json_extract(${proof},'$.scope')`)}
    AND NOT EXISTS(SELECT 1 FROM characters dup WHERE dup.guid=c397.guid AND dup.name_key<>c397.name_key)
    AND NOT EXISTS(SELECT 1 FROM roster_members d WHERE d.snapshot_id=snap.id AND d.guid=rm.guid AND d.name_key<>rm.name_key)`:''}`;
const available=(alias:string)=>`(${alias}.op_id=${alias}.id OR ${alias}.op_id GLOB 'series336:*')
  AND ${alias}.status='scheduled' AND ${alias}.ends_at<=unixepoch() AND ${alias}.retain_until>unixepoch()
  AND ${attendanceUnlocked219(alias+'.id')}`;

export const staleImport397=()=>apiJson({error:'attendance_review_changed'},409);

// This extra predicate binds the attendance batch's first statement to the
// reviewed occurrence and every new target. Invalidating one row invalidates
// the entire batch, including when eligibility changes after the preview read.
export const attendanceFence397=(env:Env,guid:boolean)=>` AND ${available('community_events')}
  AND unixepoch()<json_extract(?10,'$.expires')
  AND revision=json_extract(?10,'$.snapshot.revision')
  AND created_by IS json_extract(?10,'$.snapshot.created_by')
  AND starts_at=json_extract(?10,'$.snapshot.starts_at') AND ends_at=json_extract(?10,'$.snapshot.ends_at')
  AND signup_generation=json_extract(?10,'$.snapshot.signup_generation')
  AND attendance_generation=json_extract(?10,'$.snapshot.attendance_generation')
  AND (SELECT count(*) ${matchSql(env,guid?'?10':undefined)}
    AND a.discord_id IS NULL AND r.ref IN (SELECT json_extract(j.value,'$.ref') FROM json_each(?10,'$.targets') j)
    AND EXISTS (SELECT 1 FROM json_each(?10,'$.targets') j
      WHERE json_extract(j.value,'$.id')=r.discord_id AND json_extract(j.value,'$.ref')=r.ref
        ${guid?"AND json_extract(j.value,'$.guid')=c397.guid":""}
        AND json_extract(j.value,'$.name')=${eventParticipantNameSql226(env,'u','')}
        AND (s.discord_id IS NOT NULL OR json_extract(j.value,'$.state')='present'))
  )=json_array_length(?10,'$.targets')`;

export async function reviewAttendance397(request:Request,env:Env,ctx:CommunityContext,eventId:string,
  body:Record<string,unknown>,creator:string|null,appointment:{sql:string;values:readonly string[]}) {
  const source=body.evidence, token=body.approval;
  if(body.entries!==undefined||!['raid_log','roll_call','attendance_sheet'].includes(String(source))||
    typeof source!=='string'||(token!==undefined&&typeof token!=='string'))return apiJson({error:'bad_request'},400);
  const csv=attendanceCsv397(body.attendanceCsv);
  if('line' in csv)return apiJson({error:'attendance_csv_invalid',line:csv.line},400);
  const guid=csv[0]!.id.startsWith('Player-');
  if(guid !== (source==='raid_log')) return apiJson({error:'attendance_evidence_mismatch'},400);
  const launch=guid?captureLaunchVerification(env):null;
  const scope=launch?.mode==='members-only'&&launch.current()?launch.scope?.provenance:null;
  if(guid&&(source!=='raid_log'||!scope))return staleImport397();
  const proof={scope,since:guid?linksNotBefore(env):0};
  const key=guid?'c397.guid':'r.discord_id';
  const records=await admittedRead(env,ctx,'confirmedGuildData',[
    env.DB.prepare(`SELECT e.created_by,e.revision,e.signup_generation,e.attendance_generation,
      e.starts_at,e.ends_at,e.title,e.capacity FROM community_events e
      WHERE e.id=?1 AND e.created_by IS ?2 AND ${available('e')} AND (${appointment.sql})`)
      .bind(eventId,creator,...appointment.values),
    env.DB.prepare(`SELECT r.discord_id,${key} input_key,r.ref,${eventParticipantNameSql226(env,'u','')} display_name,
      a.state,a.reason_code,a.recorded_at,a.revision,s.discord_id IS NOT NULL signup
      ${matchSql(env,guid?'?3':undefined)} AND ${key} IN (SELECT value FROM json_each(?2))`)
      .bind(eventId,JSON.stringify(csv.map(x=>x.id)),...(guid?[JSON.stringify(proof)]:[]))
  ]);
  if(records===FENCE_REFUSED)return refusal(env,request,'confirmedGuildData');
  const snapshot=records[0]!.results[0] as Snapshot|undefined;
  if(!snapshot||(launch&&!launch.current()))return staleImport397();
  const matches=records[1]!.results as Match[], known=new Map(matches.map(m=>[m.input_key,m]));
  const unique=new Set(matches.map(x=>x.discord_id));
  if(unique.size!==matches.length||known.size!==matches.length)return apiJson({error:'attendance_duplicate_account'},409);
  const review=csv.map(x=>{
    const found=known.get(x.id);
    const status=!found||!found.display_name?'unavailable':
      found.state ? (found.state===x.state&&found.reason_code===x.reason&&
        (found.recorded_at??0)>=snapshot.starts_at?'unchanged':'conflict'):
      !found.signup&&x.state!=='present'?'guest_requires_presence':'new';
    return {...x,status,displayName:found?.display_name||null,guest:found?.signup===0};
  });
  const fresh=review.filter(x=>x.status==='new');
  const eligible=fresh.length>0; // only the named new matches enter the write, never held or already recorded rows
  const actor=ctx.subject!, at=now();
  const purpose='attendance-import397', claims=(expires:number)=>JSON.stringify([
    actor.discordId,actor.accountIncarnation,actor.sessionVersion,actor.privacyGeneration,
    eventId,expires,source,snapshot,proof,review,csv.map(x=>known.get(x.id))
  ]);
  if(token===undefined){
    const expires=at+300;
    const approval=eligible?expires+'.'+await sign(env.COOKIE_SECRET,purpose,claims(expires)):null;
    // Only return source line numbers and already authorized display names.
    return apiJson({review:review.map(({id,...row})=>row),approval,expires,additions:fresh.length,
      title:snapshot.title,startsAt:snapshot.starts_at});
  }
  const [time,mac,...extra]=token.split('.'), expires=Number(time);
  if(!eligible||!mac||extra.length||!Number.isSafeInteger(expires)||expires<=at||expires>at+300||
     !await verify(env.COOKIE_SECRET,purpose,claims(expires),mac))return staleImport397();
  const targets=fresh.map(x=>({id:known.get(x.id)!.discord_id,ref:known.get(x.id)!.ref,name:x.displayName,state:x.state,guid:guid?x.id:null}));
  return {fence:JSON.stringify({expires,snapshot,targets,...proof}),source,guid,
    entries:fresh.map(x=>({ref:known.get(x.id)!.ref,value:{state:x.state,reasonCode:x.reason,revision:0}}))};
}
