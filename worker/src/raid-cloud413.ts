/** Public guild reports, via the signed server continuation only. No route accepts
 * a report URL, player, tag, guild or date supplied by a browser or Discord. */
import type {Env} from './env';
import {errorRef} from './log';
import {captureLaunchVerification} from './launch-verification227';
import {communityFeatures} from './community-context';
import {sign} from './site-core';
import {receiveSources411} from './raid-sources411';
import {fetchGuild413} from './raid-wcl413';

const day=86400;
type Window413 = readonly [number, number];

// Every live run covers two days. Independent, fixed UTC slices revisit older
// raid nights even after missed ticks or delayed uploads. One hour of overlap
// at edges is deliberate. Existing day keys make all repeats idempotent.
export function reportWindow413(now:number,since:number,history:boolean):Window413|null{
  if(!Number.isSafeInteger(now)||!Number.isSafeInteger(since)||since<1||since>=now)return null;
  if(!history)return [Math.max(since,now-2*day),now];
  const first=Math.max(since,now-365*day+1);
  const last=now-day;
  if(last<=first)return null;
  const span=2*day;
  const base=Math.floor(first/span);
  const slices=Math.ceil(last/span)-base;
  const edge=(base+Math.floor(now/900)%slices)*span;
  return [Math.max(first,edge-3600), Math.min(last,edge+span+3600)];
}

export async function runCloud413(env:Env,history=false):Promise<'synced'|'inactive'|'held'>{
  const raw=env.TITAN_WCL_CLIENT;
  if(!raw||!communityFeatures(env).has('attendance'))return 'inactive';
  let stage='configuration';
  try{
    const scope=captureLaunchVerification(env);
    const key=env.VERIFY_SECRET;
    if(!key||scope.mode!=='members-only'||!scope.scope||!scope.current())return 'inactive';
    const config=JSON.parse(raw);
    if(config?.guild!==836891||typeof config.id!=='string'||typeof config.secret!=='string'||
       !/^[a-zA-Z0-9_-]{1,128}$/.test(config.id)||!/^[!-~]{1,512}$/.test(config.secret)||
       !Number.isSafeInteger(config.since)||config.since<1)throw Error();
    const now=Math.floor(Date.now()/1000);
    const interval=reportWindow413(now,config.since,history);
    if(!interval)return 'inactive';
    stage='provider';
    const rows=await fetchGuild413(config.id,config.secret,interval[0],interval[1],now);
    stage='projection';
    const at=Math.floor(Date.now()/1000);
    // Same request-scoped tags and atomic revision checks as the local upload.
    // No character names or report identifiers enter SQL or receipts.
    const days:Array<[number,number,string[]]>=[];
    const tags=new Map<string,Promise<string>>();
    for(const [start,size,names] of rows){
      const values=await Promise.all(names.map(name=>{
        const exact=name.normalize('NFC');
        if(!tags.has(exact))tags.set(exact,sign(key,'titan-source-name411','wcl|'+at+'|'+exact));
        return tags.get(exact)!;
      }));
      days.push([start,size,[...new Set(values)].sort()]);
    }
    const signature=await sign(key,'titan-source411',JSON.stringify([at,'wcl',days]));
    stage='intake';
    if(!scope.current()||env.TITAN_WCL_CLIENT!==raw||env.VERIFY_SECRET!==key)throw Error();
    const response=await receiveSources411(env,{at,mode:'wcl',days,signature},history?'cloud-history':'cloud');
    if(!response.ok)throw Object.assign(Error(),{status:response.status});
    const r=await response.json<{ok:boolean;mode:string;received:number;matched:number}>();
    if(!r.ok||r.mode!=='wcl'||r.received!==days.length||!Number.isSafeInteger(r.matched))throw Error();
    return 'synced';
  }catch(error){
    // Never log exceptions, OAuth values, reports, response bodies or players.
    console.warn('titan_wcl_deferred',history?'history':'current',stage,errorRef(error));
    return 'held';
  }
}
