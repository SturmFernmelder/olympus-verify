/** Private planning evidence. The Watcher bearer is checked by the bot router.
 * Its separate signature binds the complete, ordered packet to this purpose.
 * No raw logs, account identifiers, names or chat are accepted. */
import type {Env} from './env';
import {apiJson,sign,verify} from './site-core';
import {communityFeatures} from './community-context';
import {captureLaunchVerification} from './launch-verification227';
import {enrolledPrimeMaster} from './prime-realm-binding';
import {character400,person400} from './raid-titan400';
import {standing402,verified402} from './raid-titan-lineups402';
import {titanLogPrefix410,titanPrefix404,titanJoin410} from './raid-weekly-data394';
import {evidenceSeat409} from './raid-evidence409';

const first=1797832800; // midnight in Chicago, after the December log supplement
const token=/^[A-Za-z0-9_-]{43}$/;
const denied=()=>apiJson({error:'raid_log_held'},422);
const central=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'});
// Use calendar arithmetic on the local date. Midnight and DST jumps should
// not split one night's pulls, even when the Watcher rereads the file.
export function raidDay(start:number){
  const parts=Object.fromEntries(central.formatToParts(start*1000).map(p=>[p.type,p.value]));
  return new Date(Date.UTC(+parts.year,+parts.month-1,+parts.day-(+parts.hour<6?1:0))).toISOString().slice(0,10);
}
type Pull=[number,number,number,number,string,string[]];
type Candidate=Parameters<typeof person400>[0]&{guid:string;revision:number;eligible:number};
function valid(p:unknown,now:number,preview:boolean):p is Pull{
  if(!Array.isArray(p)||p.length!==6)return false;
  const [start,end,size,boss,observer,players]=p;
  return [start,end,size,boss].every(Number.isSafeInteger)&&start>=now-604800&&start>=(preview?first-86400:first)&&
    end<=now&&end-start>=10&&end-start<=3600&&[10,20,40].includes(size)&&boss>=1&&boss<=99999&&
    typeof observer==='string'&&Array.isArray(players)&&players.length>=2&&players.length<=size&&
    players.every((p,i)=>typeof p==='string'&&token.test(p)&&(!i||p>players[i-1]));
}

// Only the exact named character on the same account can match a temporary
// player tag. Typed names alone, any other character, and ambiguous GUIDs fail.
export const eligible=(join:string)=>`${titanJoin410(join)}
  AND u.in_server=1 AND u.denied=0 AND (ps394.state IS NULL OR ps394.state='active')
  AND ${standing402('u.discord_id')}`;
export const linked=`${character400('u.discord_id')} AND c.name=(w.value->>'$.profile.first')||' '||(w.value->>'$.profile.last')`;
export const selected=`SELECT w.key,w.value->>'ref402' ref402,w.value->>'profile' profile,w.value->>'revision' revision,
    w.value->>'sizes' sizes,'[]' history,${verified402} verified,
    max(coalesce(w.value->>'since410',0),c.verified_at,c.bound_at) eligible,c.guid
  ${eligible('JOIN characters c ON '+linked)}`;

export async function receiveRaidLogs410(env:Env,b:Record<string,unknown>){
  const scope=captureLaunchVerification(env),now=Math.floor(Date.now()/1000);
  if(!communityFeatures(env).has('attendance')||scope.mode!=='members-only'||!scope.scope||!scope.current()||
    !env.VERIFY_SECRET||Object.keys(b).sort().join(',')!=='at,mode,pulls,signature')return denied();
  const {at,mode,pulls,signature}=b,preview=mode==='preview';
  if(typeof at!=='number'||!Number.isSafeInteger(at)||Math.abs(now-at)>180||(!preview&&mode!=='record')||
    !Array.isArray(pulls)||pulls.length<1||pulls.length>4||!pulls.every(p=>valid(p,now,preview))||
    typeof signature!=='string'||!token.test(signature)||
    !await verify(env.VERIFY_SECRET,'titan-log410',JSON.stringify([at,mode,pulls]),signature))return denied();
  for(const [start,,,,observer,players] of pulls as Pull[]){
    if(!await enrolledPrimeMaster(env,scope.scope,observer)||
      !players.includes(await sign(env.VERIFY_SECRET,'titan-player410',start+'|'+observer)))return denied();
  }
  if(!scope.current())return denied();
  const rows=(await env.DB.prepare(selected).all<Candidate>()).results;
  const matches=new Map<string,unknown>();
  for(const [start,,size,,,players] of pulls as Pull[]){
    const day=raidDay(start);
    await Promise.all(rows.map(async row=>{
      if(row.eligible>start||!players.includes(await sign(env.VERIFY_SECRET,'titan-player410',start+'|'+row.guid)))return;
      const key=titanLogPrefix410+row.key.slice(titanPrefix404.length)+':'+size+':'+day;
      if(matches.has(key))return;
      const seat=evidenceSeat409((await person400(row,'')).sharedId);
      matches.set(key,{key,poll:row.key,revision:row.revision,guid:row.guid,size,at:start,seat});
    }));
  }
  if(!scope.current())return denied();
  let added=0;
  if(!preview&&matches.size){
    // Never attach an old receipt after withdrawal, change of character,
    // account replacement or lost standing. A race rolls the whole set back
    // to a retry, rather than acknowledging a partial write.
    const input=JSON.stringify([...matches.values()]);
    const checked=`WITH requests AS (SELECT value AS v FROM json_each(?1)),
      current AS (SELECT j.v,w.updated_by owner,w.value->>'retain' expiry
        ${eligible("JOIN requests j ON w.key=j.v->>'poll'")}
        AND w.value->>'revision'=j.v->>'revision' AND j.v->>'at'>=unixepoch()-604800
        AND coalesce(w.value->>'since410',0)<=j.v->>'at' AND EXISTS(SELECT 1 FROM characters c WHERE ${linked}
          AND c.guid=j.v->>'guid' AND c.verified_at<=j.v->>'at' AND c.bound_at<=j.v->>'at'))
      `;
    const [check,result]=await env.DB.batch([
      env.DB.prepare(checked+'SELECT count(*) n FROM current').bind(input),
      env.DB.prepare(checked+`INSERT INTO site_settings(key,value,updated_at,updated_by)
      SELECT v->>'key',json_object('size',v->>'size','at',v->>'at','seat',v->>'seat',
        'retain',min(expiry,(v->>'at')+31536000)),unixepoch(),owner FROM current
      WHERE (SELECT count(*) FROM current)=json_array_length(?1)
      ON CONFLICT(key) DO NOTHING`).bind(input)]);
    if((check!.results[0] as {n:number})?.n!==matches.size)return apiJson({error:'raid_log_changed'},409);
    added=result!.meta.changes;
  }
  return apiJson({ok:true,mode,received:pulls.length,added});
}
