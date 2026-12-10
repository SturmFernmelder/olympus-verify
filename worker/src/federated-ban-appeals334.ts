import {rest} from './discord';
import type {Env} from './env';
import {ASMONGOLD_ID,OLYMPUS_FOREVER_ID} from './forever-discord';
import {sign} from './site-core';

const guilds=[ASMONGOLD_ID,OLYMPUS_FOREVER_ID] as const;
const limit=100;
const snowflake=(v:unknown):v is string=>typeof v==='string'&&/^[1-9][0-9]{0,19}$/.test(v)&&BigInt(v)<=18446744073709551615n;
export type AppealPage334={side:number;before:string};
export const validAppealPage334=(v:AppealPage334)=>v&&Number.isInteger(v.side)&&v.side>=0&&v.side<=2&&
  (v.before==='0'||v.side<2&&snowflake(v.before));
const prefix=(job:string)=>{
  if(!/^[a-f0-9]{32}$/.test(job))throw Error('historical_appeal_scope');
  return 'federation334:appeal:'+job+':';
};
async function key(env:Env,job:string,id:string){
  if(!snowflake(id))throw Error('historical_appeal_subject');
  return prefix(job)+await sign(env.COOKIE_SECRET,'federation/retained-unban-334',job+'|'+id);
}
/** Walk retained unbans in both guilds before activation. Store keyed subject
 * markers only. An empty page establishes the end even if an earlier page
 * was short. The controller lease fences publication after cancellation. */
export async function retainedAppealsPage334(env:Env,job:string,at:AppealPage334,controller:string,claim:string):Promise<AppealPage334>{
  if(!validAppealPage334(at))throw Error('historical_appeal_cursor');
  if(at.side===2)return at;
  const q='?action_type=23&limit='+limit+(at.before==='0'?'':'&before='+at.before);
  const response=await rest<{guild_id?:string;audit_log_entries:{id:string;guild_id?:string;action_type:number;target_id:string}[]}>(env,'GET','/guilds/'+guilds[at.side]+'/audit-logs'+q,undefined,1);
  const entries=response?.audit_log_entries;
  if(!Array.isArray(entries)||entries.length>limit||response.guild_id!==undefined&&response.guild_id!==guilds[at.side])throw Error('historical_appeal_page');
  if(!entries.length)return {side:at.side+1,before:'0'};
  let previous=at.before;
  for(const row of entries){
    if(!snowflake(row?.id)||row.action_type!==23||!snowflake(row.target_id)||row.guild_id!==undefined&&row.guild_id!==guilds[at.side]||
      previous!=='0'&&BigInt(row.id)>=BigInt(previous))throw Error('historical_appeal_page');
    previous=row.id;
  }
  const markers=await Promise.all(entries.map(async e=>({k:await key(env,job,e.target_id),g:guilds[at.side],e:e.id})));
  // A subject can have retained unbans in both guilds. Keep the later
  // actual Discord event irrespective of which guild or page was read first.
  const newer="json_extract(excluded.value,'$.e')",older="json_extract(site_settings.value,'$.e')";
  await env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
    SELECT json_extract(m.value,'$.k'),json_object('g',json_extract(m.value,'$.g'),'e',json_extract(m.value,'$.e')),unixepoch()
    FROM json_each(?1) m WHERE EXISTS(SELECT 1 FROM site_settings WHERE key=?2 AND value=?3)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
    WHERE length(${newer})>length(${older}) OR (length(${newer})=length(${older}) AND ${newer}>${older})`)
    .bind(JSON.stringify(markers),controller,claim).run();
  return {side:at.side,before:previous};
}
export async function retainedAppeal334(env:Env,job:string,id:string):Promise<{guild:typeof guilds[number];event:string}|null>{
  const r=await env.DB.prepare('SELECT value FROM site_settings WHERE key=?1').bind(await key(env,job,id)).first<{value:string}>();
  if(!r)return null;
  const v=JSON.parse(r.value);
  if(!guilds.includes(v.g)||!snowflake(v.e))throw Error('historical_appeal_record');
  return {guild:v.g,event:v.e};
}
export async function clearRetainedAppeals334(env:Env,job:string):Promise<boolean>{
  const glob=prefix(job)+'*';
  const results=await env.DB.batch([
    env.DB.prepare('DELETE FROM site_settings WHERE key GLOB ?1').bind(glob),
    env.DB.prepare('SELECT 1 FROM site_settings WHERE key GLOB ?1 LIMIT 1').bind(glob)
  ]);
  return results.every(r=>r.success)&&results[1]?.results.length===0;
}
