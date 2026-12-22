/** Participation evidence only. The Watcher route has already checked the bearer.
 * These packets cannot create links, attendance marks, no-shows, votes or draft edits. */
import type {Env} from './env';
import {apiJson,sign,verify} from './site-core';
import {captureLaunchVerification} from './launch-verification227';
import {communityFeatures} from './community-context';
import {eligible,linked,selected,raidDay} from './raid-logs410';
import {person400} from './raid-titan400';
import {evidenceSeat409} from './raid-evidence409';
import {titanPrefix404,titanSourcePrefix411,titanSyncPrefix411} from './raid-weekly-data394';

type Candidate=Parameters<typeof person400>[0]&{guid:string;revision:number;eligible:number};
type Day=[number,number,string[]];
const year=31536000;
const denied=()=>apiJson({error:'source_held'},422);
const changed=()=>apiJson({error:'source_changed'},409);
const ambiguous=`SELECT name FROM characters WHERE guid>'' AND status='member'
  AND verified_at IS NOT NULL GROUP BY name HAVING count(*)>1`;

function valid(d:unknown,now:number,mode:string):d is Day{
  if(!Array.isArray(d)||d.length!==3)return false;
  const [at,size,tags]=d;
  return Number.isSafeInteger(at)&&at>now-year&&at<=(mode==='sheet'?now+year:now)&&[10,20,40].includes(size)&&
    (mode!=='reviewed'||(at>=1796796000&&at<1797832800))&&
    Array.isArray(tags)&&tags.length<=100&&tags.every((tag,i)=>typeof tag==='string'&&
    /^[A-Za-z0-9_-]{43}$/.test(tag)&&(i===0||tag>tags[i-1]));
}

export async function receiveSources411(env:Env,body:Record<string,unknown>,cloud?:'cloud'|'cloud-history'){
  const scope=captureLaunchVerification(env),now=Math.floor(Date.now()/1000);
  const {mode,at,days,signature}=body,secret=env.VERIFY_SECRET;
  // Only the server continuation can select cloud receipt keys. Retain the
  // exact WCL day namespace across handoff and rollback.
  if(cloud ? mode!=='wcl'||!env.TITAN_WCL_CLIENT : mode==='wcl'&&env.TITAN_WCL_CLIENT)return denied();
  if(!communityFeatures(env).has('attendance')||scope.mode!=='members-only'||!scope.scope||
    !scope.current()||!secret||Object.keys(body).sort().join(',')!=='at,days,mode,signature'||
    (mode!=='sheet'&&mode!=='wcl'&&mode!=='reviewed')||typeof at!=='number'||!Number.isSafeInteger(at)||
    Math.abs(now-at)>180||!Array.isArray(days)||days.length>100||!days.every(d=>valid(d,now,mode))||
    (mode==='sheet'&&!days.length)||days.reduce((n,d)=>n+d[2].length,0)>3000||
    typeof signature!=='string'||!await verify(secret,'titan-source411',JSON.stringify([at,mode,days]),signature))return denied();

  const groups=new Map<string,{start:number;size:number;day:string}[]>();
  for(const [start,size,tags] of days){
    const day=raidDay(start);
    for(const tag of tags){
      const visits=groups.get(tag)??[];
      visits.push({start,size,day});
      groups.set(tag,visits);
    }
  }
  const sync=titanSyncPrefix411+(cloud??mode);
  const rows=(await env.DB.prepare(selected+` AND c.name NOT IN (${ambiguous})`).all<Candidate>()).results;
  const matches=new Map<string,{key:string;poll:string;revision:number;guid:string;size:number;seat:string;at:number;through:number}>();
  // Use the exact current character, never a prefix, a guild nickname or an alt.
  for(let i=0;i<rows.length;i+=50){
    await Promise.all(rows.slice(i,i+50).map(async row=>{
      const p=JSON.parse(row.profile),name=(p.first+' '+p.last).normalize('NFC');
      const token=await sign(secret,'titan-source-name411',mode+'|'+at+'|'+name);
      const visits=groups.get(token);
      if(!visits)return;
      const seat=evidenceSeat409((await person400(row,'')).sharedId);
      for(const {start,size,day} of visits){
        // A sheet is a plan for the whole raid day. It can cover an upcoming
        // raid or a voter added later the same day. Logs require a past pull.
        const through=Math.min(start,now);
        if(through<row.eligible&&(mode!=='sheet'||row.eligible>now||raidDay(row.eligible)!==day))continue;
        const key=titanSourcePrefix411+row.key.slice(titanPrefix404.length)+':'+mode+':'+size+':'+day;
        if((matches.get(key)?.at??Infinity)>start)
          matches.set(key,{key,poll:row.key,revision:row.revision,guid:row.guid,size,seat,at:start,through:row.eligible});
      }
    }));
  }
  if(!scope.current())return denied();
  const input=JSON.stringify([...matches.values()]);
  // Atomic revision and privacy recheck inside the batch, including when an
  // unchecked Sheet cell removes a planning check. An earlier response
  // cannot undo a newer snapshot. Successful WCL reports are additive.
  const current=`WITH requests AS (SELECT value v FROM json_each(?1)),
    valid AS (SELECT j.v,w.updated_by owner,w.value->>'retain' expiry
      ${eligible("JOIN requests j ON w.key=j.v->>'poll'")}
      AND w.value->>'revision'=j.v->>'revision' AND j.v->>'at'>unixepoch()-31536000
      AND coalesce(w.value->>'since410',0)<=j.v->>'through'
      AND EXISTS(SELECT 1 FROM characters c WHERE ${linked} AND c.guid=j.v->>'guid'
        AND c.name NOT IN (${ambiguous}) AND c.verified_at<=j.v->>'through' AND c.bound_at<=j.v->>'through'))`;
  const fresh=`(SELECT count(*) FROM valid)=json_array_length(?1)
    AND NOT EXISTS(SELECT 1 FROM site_settings WHERE key=?2 AND updated_at${mode==='sheet'?'>=':'>'}?3)`;
  const statement=(query:string)=>env.DB.prepare(current+' '+query).bind(input,sync,at);
  const receipt=await sign(secret,'titan-receipt411',signature);
  const batch=[statement(`SELECT ${fresh} ready,(SELECT value FROM site_settings WHERE key=?2) last`)];
  if(mode==='sheet')batch.push(statement(`DELETE FROM site_settings
    WHERE key GLOB '${titanSourcePrefix411}*:sheet:*' AND ${fresh}
    AND key NOT IN (SELECT v->>'key' FROM valid)`));
  batch.push(statement(`INSERT INTO site_settings(key,value,updated_at,updated_by)
    SELECT v->>'key',json_object('source','${mode}','size',v->>'size','at',v->>'at','seat',v->>'seat',
      'retain',min(expiry,(v->>'at')+31536000)),?3,owner FROM valid WHERE ${fresh}
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
      WHERE site_settings.updated_by=excluded.updated_by AND site_settings.value<>excluded.value
        AND (site_settings.value->>'seat'<>excluded.value->>'seat' OR site_settings.value->>'at'>excluded.value->>'at')`));
  batch.push(env.DB.prepare(current+` INSERT INTO site_settings(key,value,updated_at)
    SELECT ?2,json_object('retain',?3+86400,'matched',${matches.size},'batch',?4),?3 WHERE ${fresh}
    ON CONFLICT(key) DO UPDATE SET updated_at=excluded.updated_at,value=excluded.value`).bind(input,sync,at,receipt));
  const result=await env.DB.batch(batch);
  const gate=result[0]!.results[0] as {ready:number;last:string|null};
  if(!gate.ready){
    const previous=gate.last&&JSON.parse(gate.last);
    if(mode!=='sheet'||previous?.batch!==receipt)return changed();
    return apiJson({ok:true,mode,received:days.length,matched:previous.matched});
  }
  return apiJson({ok:true,mode,received:days.length,matched:matches.size});
}
