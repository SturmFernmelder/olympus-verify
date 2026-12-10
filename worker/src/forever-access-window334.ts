import type {Env} from './env';
import {linksNotBefore,now} from './db';
import {validForeverInstall} from './forever-discord';
import {syncForeverGuildAccess,type ForeverRoster334} from './forever-guild-access';
import {captureLaunchVerification} from './launch-verification227';
import {nativeMembershipSourceMatches} from './native-rank-schemes';
import type {NativeSweep249} from './full-release-pass';

// At most eight independent Workerd invocations per chain, below the platform's
// recursion limit. The next ordinary minute may resume the same export.
const slot='forever:prime-access-window334',backoff='forever:prime-access-backoff334',chainLimit=8,windowLimit=128;
type Window=ForeverRoster334&{job:string;step:number;depth:number;passes:number;until:number;wait:number;done:boolean};
type Result={receipt?:Awaited<ReturnType<typeof syncForeverGuildAccess>>;next?:NativeSweep249};
async function readFresh(env:Env):Promise<ForeverRoster334|null>{
  const launch=captureLaunchVerification(env);
  if(launch.mode!=='members-only'||!launch.scope||!launch.current())return null;
  const row=await env.DB.prepare(`SELECT id,exported_at AS exported,source FROM roster_snapshots
    WHERE id=(SELECT MAX(id) FROM roster_snapshots) AND complete=1 AND trusted=1
    AND member_count>0 AND member_count=(SELECT COUNT(*) FROM roster_members WHERE snapshot_id=roster_snapshots.id)
    AND exported_at>unixepoch()-600 AND exported_at<=unixepoch() AND exported_at>=?1`).bind(linksNotBefore(env)).first<{id:number;exported:number;source:string}>();
  return row&&Number.isSafeInteger(row.id)&&row.id>0&&Number.isSafeInteger(row.exported)&&
    nativeMembershipSourceMatches(row.source,launch.scope.guild,launch.scope.realm)&&launch.current()?{id:row.id,exported:row.exported}:null;
}
async function store(env:Env,prior:string|null,w:Window):Promise<string|null>{
  const value=JSON.stringify(w);
  const stmt=prior===null?env.DB.prepare('INSERT OR IGNORE INTO site_settings(key,value,updated_at) VALUES(?1,?2,unixepoch())').bind(slot,value):
    env.DB.prepare('UPDATE site_settings SET value=?2,updated_at=unixepoch() WHERE key=?1 AND value=?3').bind(slot,value,prior);
  return (await stmt.run()).meta.changes===1?value:null;
}
function parse(raw:string):Window{
  const w=JSON.parse(raw) as Window;
  if(!w||!/^[a-f0-9]{32}$/.test(w.job)||![w.id,w.exported,w.step,w.depth,w.passes,w.until,w.wait].every(n=>Number.isSafeInteger(n)&&n>=0)||
    !w.id||!w.exported||w.depth>chainLimit||w.passes>2||w.step>windowLimit||typeof w.done!=='boolean')throw Error('forever_access_window_held');
  return w;
}
export async function runForeverAccess334(env:Env,expected?:NativeSweep249):Promise<Result>{
  if(!validForeverInstall(env)||!env.FOREVER_PRIME_ROLE_ID||!env.FOREVER_GUILD_CHAT_ID)return {};
  const state=await env.DB.prepare('SELECT (SELECT value FROM site_settings WHERE key=?1) AS value, (SELECT CAST(value AS INTEGER) FROM site_settings WHERE key=?2) AS waitUntil')
    .bind(slot,backoff).first<{value:string|null;waitUntil:number|null}>();
  if(!state||state.waitUntil!==null&&state.waitUntil>now())return {};
  const raw=state.value;
  let w=raw===null?null:parse(raw);
  if(expected&&(!w||w.job!==expected.id||w.step!==expected.n||w.done))return {};
  if(w&&(w.wait>now()||w.until>now()))return {};
  const fresh=await readFresh(env);
  const same=!!fresh&&w?.id===fresh.id&&w.exported===fresh.exported;
  if(expected&&!same)return {};
  if(!fresh||same&&w?.done){
    // Keep the established independent census available for Discord changes
    // and confirmed losses, even when there is no current native export.
    if(expected)return {};
    const receipt=await syncForeverGuildAccess(env);await rememberBackoff(env,receipt.retryAt);return {receipt};
  }
  if(!same){
    const prior=await env.DB.prepare("SELECT json_extract(value,'$.after') AS cursor FROM site_settings WHERE key='forever:prime-access:v1'").first<{cursor:string}>();
    w={...fresh,job:crypto.randomUUID().replace(/-/g,''),step:0,depth:0,passes:prior?.cursor&&prior.cursor!=='0'?2:1,until:0,wait:0,done:false};
  }
  if(!w)return {};
  w.depth=expected?w.depth+1:1;
  if(w.depth>chainLimit||w.step>=windowLimit)return {};
  w.step++;w.until=now()+150;
  const claimed=await store(env,raw,w);if(!claimed)return {};
  const receipt=await syncForeverGuildAccess(env,fresh);
  await rememberBackoff(env,receipt.retryAt);
  w.until=0;
  if(receipt.retryAt)w.wait=receipt.retryAt;
  if(receipt.passComplete)w.passes=Math.max(0,w.passes-1);
  const progress=receipt.scanned>0||receipt.passComplete||receipt.closedRetryRange===true;
  // Missing/malformed authority and uncertain provider effects cannot prompt
  // an immediate repeat. The normal census re-observes them independently.
  const heldProvider=receipt.diagnostic?.httpStatus===401||receipt.diagnostic?.httpStatus===403||receipt.diagnostic?.stage==='role_write';
  w.done=w.step>=windowLimit||w.passes===0&&receipt.pendingRetryRanges===0||
    receipt.uncertainEffect===true||heldProvider&&receipt.diagnostic?.httpStatus!==429;
  const again=progress&&receipt.state==='ok'&&!w.done&&w.depth<chainLimit&&w.wait<=now()&&fresh.exported+600>now();
  if(!await store(env,claimed,w))return {receipt};
  return again?{receipt,next:{id:w.job,n:w.step}}:{receipt};
}
async function rememberBackoff(env:Env,until:number|undefined){
  if(until===undefined)return;
  await env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at) VALUES(?1,?2,unixepoch())
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
    WHERE CAST(value AS INTEGER)<CAST(excluded.value AS INTEGER)`).bind(backoff,String(until)).run();
}
