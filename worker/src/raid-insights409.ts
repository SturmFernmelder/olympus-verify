/** The .409 suggestions refresh independently from the editor and the
 * shared draft. This path receives the invited poll reader's fenced query. */
import type {Env} from './env';
import {admittedRead,admittedCommunityRead,FENCE_REFUSED,type CommunityContext} from './community-context';
import {DISCORD_BOT_OWNER_225} from './discord-command-owner225';
import {autoKind384} from './event-scope384';
import {evidenceSeat409} from './raid-evidence409';
import {invited400,person400} from './raid-titan400';
import {standing402} from './raid-titan-lineups402';
import {titanEvidencePrefix409} from './raid-weekly-data394';

// Look up one expiring log summary by the same account lifetime as the
// active poll answer. A character change or a new answer after withdrawal
// changes the opaque seat as well. Never join by a typed character name.
export const evidenceSql409=`w.updated_by AS respondent,(SELECT ev.value FROM site_settings ev
  WHERE ev.key='${titanEvidencePrefix409}'||u.account_incarnation||':'||coalesce(ps394.generation,'-')
    AND ev.updated_by=w.updated_by) AS evidence,`;

type Input=Parameters<typeof person400>[0]&{respondent:string;evidence:string|null};
function participation(raw:string|null,sharedId:string,now:number){
  if(!raw)return null;
  try{
    const v=JSON.parse(raw);
    if(v?.seat!==evidenceSeat409(sharedId)||!Number.isSafeInteger(v.retain)||v.retain<=now||
       ![v[10],v[20],v[40],v.pulls].every(n=>Number.isInteger(n)&&n>=0&&n<=10))return null;
    return {10:v[10],20:v[20],40:v[40],pulls:v.pulls};
  }catch{return null;}
}

export async function readAnalysis409(env:Env,ctx:CommunityContext,id:string,viewer:string,people:D1PreparedStatement){
  const reads=[env.DB.prepare(`SELECT unixepoch() AS now WHERE ${standing402('?1')}`).bind(id),people];
  // Follow the calendar's own read fence and public event scope. Return
  // only occupied intervals, including an event already in progress.
  const calendar=ctx.capabilities.communityRead;
  if(calendar)reads.push(env.DB.prepare(`SELECT DISTINCT e.starts_at AS start,e.ends_at AS end
    FROM community_events e WHERE e.starts_at BETWEEN unixepoch()-43200 AND unixepoch()+31*86400
      AND e.status='scheduled' AND e.ends_at>unixepoch() AND e.retain_until>unixepoch()
      AND e.ends_at=e.starts_at+60*e.duration_min AND e.duration_min BETWEEN 15 AND 720
      AND ${autoKind384} ORDER BY e.starts_at,e.ends_at LIMIT 257`));
  const batch=calendar?await admittedCommunityRead(env,ctx,reads):await admittedRead(env,ctx,'applicantWrite',reads);
  if(batch===FENCE_REFUSED)return FENCE_REFUSED;
  const clock=batch[0]!.results[0] as {now:number}|undefined;
  if(!clock)return FENCE_REFUSED;
  const responses=await Promise.all((batch[1]!.results as Input[]).map(async row=>{
    const p=await person400(row,viewer);
    // The log overlay is not an officer attendance mark. Withhold both
    // whenever the existing history checks deny the viewer or respondent.
    return {...p,organizer:await invited400(row.respondent),
      evidence:p.attendance?participation(row.evidence,p.sharedId,clock.now):null};
  }));
  const occupied=batch[2]?.results;
  return {ok:true,account:id,viewer,organizer:true,canImport:id===DISCORD_BOT_OWNER_225,
    responses,now:clock.now,blocked:occupied&&occupied.length<=256?occupied:null};
}
