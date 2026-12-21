/** Titan polls. Only the invited accounts may collaborate. There is no
 * calendar write, Discord action or attendance capability on this path. */
import type {Env} from './env';
import {admitted,admittedRead,captureCommunitySubject,fenceSql,FENCE_REFUSED,type CommunityContext} from './community-context';
import {apiJson} from './site-core';
import {weeklyViewer394,titanViewer404} from './raid-web-authority340';
import {character400,invited400,person400} from './raid-titan400';
import {titanSource400,titanSource404} from './raid-weekly-data394';
import {rolesFor402,flexFor402} from '../public/static/titan-roles402.js';

const lifetime=35*86400;
const roles=['tank','healer','melee','ranged'];
const bad=()=>apiJson({error:'lineup_input',message:'Check the lineup, role targets and available players.'},400);
const denied=()=>apiJson({error:'lineup_denied',message:'Reopen the poll with your invited organizer account.'},403);
const stale=()=>apiJson({error:'lineup_stale',message:'The poll or lineup changed. Review the latest copy before editing.'},409);
export const standing402=(id:string)=>`NOT EXISTS(SELECT 1 FROM members m394 WHERE m394.discord_id=${id} AND m394.banned=1)
  AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j394 WHERE j394.subject_id=${id} AND j394.state<>'complete')`;
export const verified402=`(w.value->>'$.profile.linked'=1 AND EXISTS(SELECT 1 FROM characters c WHERE ${character400('u.discord_id')}
  AND c.name=(w.value->>'$.profile.first')||' '||(w.value->>'$.profile.last')))`;
// The .404 member poll has its own answers, collaborative drafts, and
// conflict checks. It never reuses the pilot roster, even on the same date.
function scope(publicPoll:boolean) {
  const prefix=publicPoll?'raid-tools343:titanDraft404:':'raid-tools343:titan402:';
  const voters=`${publicPoll?titanSource404:titanSource400} AND u.in_server=1 AND u.denied=0
    AND (ps394.subject_id IS NULL OR ps394.state='active') AND ${standing402('u.discord_id')}`;
  // The SQL witness is never sent to a browser. It closes the gap between
  // validating offered duties and the write if a response or verification changes.
  const witness=`(SELECT json_group_array(json_array(k,r,v)) FROM (
    SELECT w.key k,w.value->>'revision' r,${verified402} v ${voters} ORDER BY w.key))`;
  const active=`key GLOB '${prefix}*' AND updated_by IS NULL AND value->>'retain'>unixepoch()`;
  return {prefix,voters,witness,active};
}
export function lineupRead402(env:Env,id:string,publicPoll=false) {
  const {prefix,witness,active}=scope(publicPoll);
  return env.DB.prepare(`SELECT ${witness} AS stamp,(SELECT json_group_array(json_object(
    'key',substr(key,${prefix.length+1}),'updated',updated_at,'value',json(value))) FROM
    (SELECT key,updated_at,value FROM site_settings WHERE ${active} ORDER BY updated_at DESC,key LIMIT 193)) AS rows
    WHERE ${standing402('?1')}`).bind(id);
}

type Snapshot={stamp:string;rows:string};
export async function lineupView402(s:Snapshot) {
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s.stamp));
  const roster=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
  const lineups=JSON.parse(s.rows) as {key:string;updated:number;value:{revision:string;draft:unknown}}[];
  if(lineups.length>192)throw Error('lineup_capacity');
  return {roster,lineups:lineups.map(({key,updated,value})=>({key,updated,revision:value.revision,draft:value.draft}))};
}

type Person=Awaited<ReturnType<typeof person400>>;
function available(p:Person,start:number,duration:number,publicPoll:boolean) {
  const clock=new Intl.DateTimeFormat('en-US',{timeZone:p.zone,calendar:'gregory',numberingSystem:'latn',
    weekday:'short',hourCycle:'h23',hour:'2-digit',
    year:'numeric',month:'2-digit',day:'2-digit'});
  // The planner offers real UTC quarter hours. Every current IANA offset
  // and every transition in this planning horizon lands on this grid.
  for(let t=start;t<start+duration*3600;t+=900){
    const parts=Object.fromEntries(clock.formatToParts(t*1000).map(v=>[v.type,v.value]));
    const day=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(parts.weekday);
    // Require a dated answer for each local holiday interval, even if
    // midnight or an offset change falls during the raid.
    const date=parts.year+'-'+parts.month+'-'+parts.day;
    const holiday=publicPoll&&date>='2026-12-21'&&date<'2027-01-04';
    const mask=holiday?p.holidays?.[date<'2026-12-28'?'2026-12-21':'2026-12-28']:p.hours;
    if(typeof mask!=='string'||!/^[01]{168}$/.test(mask)||mask[day*24+Number(parts.hour)]!=='1')return false;
  }
  return true;
}
function fields(v:unknown,keys:string):v is Record<string,unknown>{
  return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.split(',').length&&Object.keys(v).sort().join(',')===keys;
}
function validDraft(raw:unknown,size:number,start:number,duration:number,people:Person[],publicPoll:boolean) {
  if(!fields(raw,'replacements,slots,targets')||!Array.isArray(raw.slots)||raw.slots.length!==size||
     !Array.isArray(raw.replacements)||raw.replacements.length>100||!fields(raw.targets,'healer,melee,ranged,tank'))return false;
  const limits=Object.values(raw.targets);
  if(!limits.every((n):n is number=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<=size)||
     limits.reduce((s,n)=>s+n,0)!==size)return false;
  // Project only the players referenced by this draft. There may be many
  // more responses than seats once the poll is open to members.
  const candidates=new Map(people.map(p=>[p.sharedId,p]));
  const eligible=new Map<string,Person>();
  function player(id:unknown) {
    if(typeof id!=='string')return;
    if(eligible.has(id))return eligible.get(id);
    const p=candidates.get(id);
    if(!p||!p.sizes.includes(size)||!rolesFor402(p.cls,p.spec).includes(p.role)||
      !available(p,start,duration,publicPoll))return;
    eligible.set(id,p);
    return p;
  }
  const seen=new Set<string>();
  for(const seat of raw.slots){
    if(seat===null)continue;
    if(!Array.isArray(seat)||seat.length!==2||seen.has(seat[0]))return false;
    const p=player(seat[0]),role=seat[1];
    if(!p||!roles.includes(role)||!(p.role===role||(p.flex.includes(role)&&flexFor402(p.cls,p.role).includes(role))))return false;
    seen.add(seat[0]);
  }
  return raw.replacements.every(v=>Array.isArray(v)&&v.length===3&&player(v[0])&&player(v[1])&&
    v[0]!==v[1]&&Number.isInteger(v[2])&&v[2]>0&&v[2]<=size/5);
}

/** Writes change exactly one anonymous, expiring settings document. Only
 * a current poll response can resolve a seat reference to a character.
 * A cleared layout leaves a revision so an old tab cannot recreate it. */
export async function sharedLineups402(env:Env,ctx:CommunityContext,b:Record<string,unknown>){
  if(!ctx.subject||!ctx.capabilities.applicantWrite||ctx.facts.banned)return denied();
  const {subject:s,check}=captureCommunitySubject(ctx.subject);
  const publicPoll=b.action==='titan404';
  const id=s.discordId,viewer=publicPoll?await titanViewer404(ctx):await weeklyViewer394(ctx);
  if(!await invited400(id)||viewer!==b.viewer)return denied();
  const read=b.mode==='listLineups';
  if(!fields(b,read?'action,mode,viewer':'action,draft,key,mode,revision,roster,viewer'))return bad();
  const match=typeof b.key==='string'&&/^(10|20|40)\/([1-9]\d{9})\/([1-5])$/.exec(b.key);
  if(!read&&(!match||Number(match[2])%900||typeof b.roster!=='string'||
    !(b.revision===null||typeof b.revision==='string'&&/^[a-f0-9-]{36}$/.test(b.revision))))return bad();
  const {prefix,voters,witness,active}=scope(publicPoll);
  const snapshot=lineupRead402(env,id,publicPoll);
  const reads=[snapshot];
  if(!read&&b.draft!==null)reads.push(env.DB.prepare(`SELECT w.key,w.value->>'profile' profile,w.value->>'ref402' ref402,
    w.value->>'sizes' sizes,replace(w.value->>'hours',' ','') hours,w.value->>'zone' zone,
    '[]' history,${verified402} verified ${voters} AND ${standing402('?1')}`).bind(id));
  check();
  const result=await admittedRead(env,ctx,'applicantWrite',reads);
  if(result===FENCE_REFUSED||!result[0]?.results[0])return denied();
  const raw=result[0].results[0] as Snapshot;
  const view=await lineupView402(raw);
  check();
  if(read)return apiJson({ok:true,viewer,...view});
  if(!match||b.mode!=='saveLineup')return bad();
  const current=view.lineups.find(l=>l.key===b.key);
  if((current?.revision??null)!==b.revision||b.roster!==view.roster)return stale();
  if(!current&&view.lineups.length>=192)return apiJson({error:'lineup_capacity'},409);
  if(b.draft===null){
    if(!current?.draft)return bad();
  }else{
    const people=await Promise.all((result[1]!.results as Parameters<typeof person400>[0][]).map(r=>person400(r,viewer)));
    if(!validDraft(b.draft,+match[1]!,+match[2]!,+match[3]!,people,publicPoll))return bad();
  }
  const revision=crypto.randomUUID();
  const fence=fenceSql('applicantWrite',1,2,3,s.privacyGeneration,s.accountIncarnation);
  const statement=env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at,updated_by)
    SELECT ?4,json_set(?5,'$.retain',unixepoch()+${lifetime}),unixepoch(),NULL
    WHERE ${fence} AND ${standing402('?1')} AND ${witness}=?6
      AND (?7 IS NOT NULL OR (SELECT count(*) FROM site_settings WHERE ${active})<192)
      AND (SELECT value->>'revision' FROM site_settings WHERE key=?4 AND ${active}) IS ?7
      AND (?7 IS NOT NULL OR ?8 BETWEEN unixepoch()-604800 AND unixepoch()+6048000)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
      WHERE site_settings.updated_by IS NULL`).bind(id,s.sessionVersion,s.expiresAt,prefix+b.key,
        JSON.stringify({revision,draft:b.draft}),raw.stamp,b.revision,+match[2]!);
  check();
  const saved=await admitted(env,ctx,[statement,env.DB.prepare('SELECT updated_at AS at FROM site_settings WHERE key=?1 AND value->>\'revision\'=?2')
    .bind(prefix+b.key,revision)]);
  check();
  if(saved===FENCE_REFUSED||!saved[1]?.results[0])return stale();
  return apiJson({ok:true,viewer,key:b.key,revision,updated:(saved[1].results[0] as {at:number}).at});
}
