/** Owner import of the reviewed December log summary. Personal votes, raid
 * attendance and collaborative drafts are never write targets. */
import type {Env} from './env';
import {admitted,admittedRead,captureCommunitySubject,fenceSql,FENCE_REFUSED,type CommunityContext} from './community-context';
import {DISCORD_BOT_OWNER_225} from './discord-command-owner225';
import {apiJson} from './site-core';
import {titanViewer404} from './raid-web-authority340';
import {titanSource404,titanPrefix404,titanEvidencePrefix409} from './raid-weekly-data394';
import {person400} from './raid-titan400';
import {standing402,verified402} from './raid-titan-lineups402';

const denied=()=>apiJson({error:'summary_denied'},403);
const invalid=()=>apiJson({error:'summary_invalid'},400);
const stale=()=>apiJson({error:'summary_changed'},409);
export const evidenceSeat409=(id:string)=>id.replace(/./g,c=>String.fromCharCode(97+parseInt(c,16)));
const voters=`${titanSource404} AND u.in_server=1 AND u.denied=0
  AND (ps394.subject_id IS NULL OR ps394.state='active') AND ${standing402('u.discord_id')}`;
const summaryKey=`'${titanEvidencePrefix409}'||substr(w.key,${titanPrefix404.length+1})`;
const witness=`(SELECT json_group_array(json_array(k,r,v)) FROM (
  SELECT w.key k,w.value->>'revision' r,${verified402} v ${voters} ORDER BY w.key))`;

// Compact file rows are [opaque current seat, 10, 20, 40, Dec 20 Hyjal
// pulls]. Never accept free text, character names, account IDs or file paths.
export async function seedTitan409(env:Env,ctx:CommunityContext,b:Record<string,unknown>){
  if(!ctx.subject||ctx.subject.discordId!==DISCORD_BOT_OWNER_225||
    !ctx.capabilities.applicantWrite||ctx.facts.banned||!ctx.features.has('attendance'))return denied();
  const {subject:s,check}=captureCommunitySubject(ctx.subject);
  const viewer=await titanViewer404(ctx);
  check();
  if(b.viewer!==viewer)return denied();
  const id=s.discordId;
  const fence=fenceSql('applicantWrite',1,2,3,s.privacyGeneration,s.accountIncarnation);
  if(b.mode==='extendLogSummary'){
    if(b.action!=='titan404'||Object.keys(b).sort().join(',')!=='action,mode,viewer')return invalid();
    // Owner-only conversion of live, still matched .409 summaries. Never
    // roll the original clock forward on repeat, read or application edit.
    const list=await admittedRead(env,ctx,'applicantWrite',[env.DB.prepare(`SELECT w.key,w.value->>'revision' revision,
      w.value->>'profile' profile,w.value->>'ref402' ref402,w.value->>'sizes' sizes,
      '[]' history,${verified402} verified ${voters} AND ${standing402('?1')}`).bind(id)]);
    if(list===FENCE_REFUSED)return denied();
    const active=await Promise.all((list[0]!.results as (Parameters<typeof person400>[0]&{revision:number})[]).map(async row=>
      [row.key,evidenceSeat409((await person400(row,viewer)).sharedId),row.revision,row.verified]));
    check();
    const extend=env.DB.prepare(`UPDATE site_settings AS ev
      SET value=json_set(ev.value,'$.retain',min(ev.updated_at+31536000,w.value->>'retain'))
      FROM site_settings w JOIN site_users u ON u.discord_id=w.updated_by
      LEFT JOIN privacy_subjects ps394 ON ps394.subject_id=u.discord_id
      JOIN json_each(?4) j ON w.key=j.value->>0
      WHERE ev.key GLOB '${titanEvidencePrefix409}*' AND ev.key=${summaryKey} AND ev.updated_by=w.updated_by
        AND w.key='${titanPrefix404}'||u.account_incarnation||':'||coalesce(ps394.generation,'-')
        AND u.in_server=1 AND u.denied=0 AND (ps394.subject_id IS NULL OR ps394.state='active')
        AND ${standing402('u.discord_id')} AND ${fence} AND ${standing402('?1')}
        AND w.value->>'retain'>unixepoch() AND w.value->>'hours' IS NOT NULL
        AND w.value->>'revision'=j.value->>2 AND ${verified402}=j.value->>3
        AND ev.value->>'seat'=j.value->>1 AND ev.value->>'retain'>unixepoch()
        AND ev.value->>'retain'=ev.updated_at+35*86400
        AND ev.value->>'retain'<min(ev.updated_at+31536000,w.value->>'retain')`)
      .bind(id,s.sessionVersion,s.expiresAt,JSON.stringify(active));
    const result=await admitted(env,ctx,[extend]);
    check();
    return result===FENCE_REFUSED?stale():apiJson({ok:true,extended:result[0]!.meta.changes});
  }
  const {rows}=b;
  if(Object.keys(b).sort().join(',')!=='action,mode,rows,viewer'||b.action!=='titan404'||b.mode!=='importLogSummary'||
    !Array.isArray(rows)||!rows.length||rows.length>50)return invalid();
  const requested=new Map<string,number[]>();
  for(const row of rows){
    if(!Array.isArray(row)||row.length!==5||typeof row[0]!=='string'||!/^[a-f0-9]{24}$/.test(row[0])||
      requested.has(row[0])||row.slice(1).some(n=>!Number.isInteger(n)||n<0||n>10)||
      !(row[1]+row[2]+row[3])||(row[4]>0&&!row[2]))return invalid();
    requested.set(row[0],row.slice(1));
  }
  const read=await admittedRead(env,ctx,'applicantWrite',[
    env.DB.prepare(`SELECT ${witness} stamp WHERE ${standing402('?1')}`).bind(id),
    env.DB.prepare(`SELECT w.key,w.value->>'profile' profile,w.value->>'ref402' ref402,
      w.value->>'sizes' sizes,'[]' history,${verified402} verified ${voters} AND ${standing402('?1')}`).bind(id)
  ]);
  if(read===FENCE_REFUSED||!read[0]?.results[0])return denied();
  const stamp=(read[0].results[0] as {stamp:string}).stamp;
  const items=await Promise.all((read[1]!.results as Parameters<typeof person400>[0][]).map(async r=>{
    const {sharedId}=await person400(r,viewer);
    const counts=requested.get(sharedId);
    if(!counts)return null;
    const seat=evidenceSeat409(sharedId);
    return {key:r.key,summary:{seat,10:counts[0],20:counts[1],40:counts[2],pulls:counts[3]}};
  }));
  check();
  const matched=items.filter(x=>x!==null);
  if(matched.length!==rows.length)return stale();
  // Refuse the whole import on any stale response, changed eligibility or
  // pre-existing summary. Account erasure and normal raid-tool expiry apply.
  const insert=env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at,updated_by)
    SELECT ${summaryKey},json_set(j.value->>'summary','$.retain',min(w.value->>'retain',unixepoch()+31536000)),unixepoch(),w.updated_by
    FROM site_settings w JOIN json_each(?4) j ON w.key=j.value->>'key'
    WHERE ${fence} AND ${standing402('?1')} AND ${witness}=?5
      AND NOT EXISTS (SELECT 1 FROM json_each(?4) j2 JOIN site_settings e
        ON e.key='${titanEvidencePrefix409}'||substr(j2.value->>'key',${titanPrefix404.length+1}))`)
    .bind(id,s.sessionVersion,s.expiresAt,JSON.stringify(matched),stamp);
  const saved=await admitted(env,ctx,[insert]);
  check();
  if(saved===FENCE_REFUSED||saved[0]?.meta.changes!==matched.length)return stale();
  return apiJson({ok:true,imported:matched.length});
}
