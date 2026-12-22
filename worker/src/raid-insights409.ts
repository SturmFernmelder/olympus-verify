/** The .409 suggestions refresh independently from the editor and the
 * shared draft. This path receives the invited poll reader's fenced query. */
import type {Env} from './env';
import {admittedRead,admittedCommunityRead,FENCE_REFUSED,type CommunityContext} from './community-context';
import {DISCORD_BOT_OWNER_225} from './discord-command-owner225';
import {autoKind384} from './event-scope384';
import {evidenceSeat409} from './raid-evidence409';
import {invited400,person400} from './raid-titan400';
import {standing402} from './raid-titan-lineups402';
import {historyRows410,titanArchivePrefix410,titanEvidencePrefix409,titanLogPrefix410} from './raid-weekly-data394';

// Look up one expiring log summary by the same account lifetime as the
// active poll answer. A character change or a new answer after withdrawal
// changes the opaque seat as well. Never join by a typed character name.
export const evidenceSql409=(allowed:string,allGuild:boolean)=>`w.updated_by AS respondent,
  CASE WHEN ${allowed} THEN (SELECT ev.value FROM site_settings ev
    WHERE ev.key='${titanEvidencePrefix409}'||u.account_incarnation||':'||coalesce(ps394.generation,'-')
    AND ev.updated_by=w.updated_by) END AS evidence,
  CASE WHEN ${allowed} THEN ${historyRows410(titanLogPrefix410,true)} END AS days,
  CASE WHEN ${allGuild?allowed:'0'} THEN ${historyRows410(titanArchivePrefix410,true)} END AS previous,`;

type Input=Parameters<typeof person400>[0]&{respondent:string;evidence:string|null;days:string|null;previous:string|null};
const emptyCounts=():Record<number,number>=>({10:0,20:0,40:0});
function participation(row:Input,sharedId:string,now:number,member:boolean){
  const seat=evidenceSeat409(sharedId),counts=emptyCounts(),archived=emptyCounts();
  let pulls=0,recent=0,found=false,earlier=false;
  if(row.evidence)try{
    const v=JSON.parse(row.evidence);
    if(v?.seat===seat&&Number.isSafeInteger(v.retain)&&v.retain>now&&
       [v[10],v[20],v[40],v.pulls].every(n=>Number.isInteger(n)&&n>=0&&n<=10)){
      for(const n of [10,20,40])counts[n]=v[n];
      pulls=v.pulls;
      found=true;
    }
  }catch{/* A damaged legacy row cannot authorize new evidence. */}
  for(const source of ['days','previous'] as const){
    if(!row[source]||(source==='previous'&&!member))continue;
    const seen=new Set<string>();
    for(const v of JSON.parse(row[source])){
      if(!v||![10,20,40].includes(v.size)||!Number.isSafeInteger(v.at)||v.at>now||
        !Number.isSafeInteger(v.retain)||v.retain<=now||v.at+31536000<=now)continue;
      const key=v.size+'/'+v.at;
      if(seen.has(key))continue;
      if(source==='days'){
        if(v.seat!==seat)continue;
        counts[v.size]=(counts[v.size]??0)+1;
        recent=Math.max(recent,v.at);
      }else{
        archived[v.size]=(archived[v.size]??0)+1;
        earlier=true;
      }
      seen.add(key);
    }
  }
  return found||recent||earlier?{...counts,pulls,...(recent?{recent}:{}),...(earlier?{archived}:{})}:null;
}

export async function readAnalysis409(env:Env,ctx:CommunityContext,id:string,viewer:string,people:D1PreparedStatement,logAccess:string){
  const reads=[env.DB.prepare(`SELECT unixepoch() AS now,(${logAccess}) AS historyAllowed WHERE ${standing402('?1')}`).bind(id),people];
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
  const clock=batch[0]!.results[0] as {now:number;historyAllowed:number}|undefined;
  if(!clock)return FENCE_REFUSED;
  const responses=await Promise.all((batch[1]!.results as Input[]).map(async row=>{
    const p=await person400(row,viewer);
    // Log participation is independent of the official attendance ledger.
    // Previously archived officer marks still require a qualifying member.
    return {...p,organizer:await invited400(row.respondent),
      evidence:clock.historyAllowed===1?participation(row,p.sharedId,clock.now,p.attendance!==null):null};
  }));
  const occupied=batch[2]?.results;
  return {ok:true,account:id,viewer,organizer:true,canReadHistory:clock.historyAllowed===1,canImport:id===DISCORD_BOT_OWNER_225&&clock.historyAllowed===1,
    responses,now:clock.now,blocked:occupied&&occupied.length<=256?occupied:null};
}
