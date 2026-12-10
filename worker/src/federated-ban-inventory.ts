import {API,credentialFetch,DISCORD_BOT_USER_AGENT,readInteractionBody,reply} from './discord';
import type {Env} from './env';
import {ASMONGOLD_ID as A,OLYMPUS_FOREVER_ID as F,validForeverInstall} from './forever-discord';
import {b64u,sign} from './site-core';
import {now} from './db';

type Access=(env:Env,actor:string)=>Promise<boolean>;
type Counts={a:number;f:number;both:number};
type Acc={counts:Counts;digest:string;tail:string[]};
type Inventory={job:string;revision:number;expires:number;wait:number;phase:'first'|'second'|'matched'|'changed';after:string;limit?:number;
 aDone:boolean;fDone:boolean;acc:Acc;first?:{counts:Counts;digest:string};finished?:number};
const pageSize=1000,blockSize=64,ttl=3600,slot='federation332:private-ban-inventory',domain='olympus/ban-inventory/332';
const enc=new TextEncoder(),maxId=18446744073709551615n;
const fresh=():Acc=>({digest:'',tail:[],counts:{a:0,f:0,both:0}});
const isId=(id:unknown):id is string=>typeof id==='string'&&/^[1-9]\d{0,19}$/.test(id)&&BigInt(id)<=maxId;
const compare=(a:string,b:string)=>a.length===b.length?(a<b?-1:a>b?1:0):a.length-b.length;
const button=(label:string,action:string)=>({type:2,style:2,label,custom_id:'primeapp:bans:'+action});
const row=(...components:ReturnType<typeof button>[])=>({type:1,components});
const unavailable=()=>reply('Ban Members is required in both servers.');
const un64=(str:string)=>Uint8Array.from(atob(str.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));

async function encryptionKey(env:Env){
 if(!env.COOKIE_SECRET)throw Error('inventory_key_held');
 const key=await crypto.subtle.digest('SHA-256',enc.encode(domain+'\0'+env.COOKIE_SECRET));
 return crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt','decrypt']);
}
async function seal(key:CryptoKey,state:Inventory){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(slot)},key,enc.encode(JSON.stringify(state)));
 return b64u(iv)+'.'+b64u(new Uint8Array(body));
}
async function open(key:CryptoKey,raw:string,retainedMatch=false):Promise<Inventory|null>{
 try{
  const match=/^([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{1,12000})$/.exec(raw);
  if(!match)return null;
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(match[1]!),additionalData:enc.encode(slot)},key,un64(match[2]!));
  const s=JSON.parse(new TextDecoder().decode(bytes)) as Inventory;
  if(!/^[a-f0-9]{32}$/.test(s.job)||!Number.isSafeInteger(s.revision)||s.revision<0||!Number.isSafeInteger(s.expires)||s.expires<=now()&&!(retainedMatch&&s.phase==='matched')||
    !['first','second','matched','changed'].includes(s.phase)||s.after!=='0'&&!isId(s.after)||
    s.limit!==undefined&&(!Number.isInteger(s.limit)||s.limit<1||s.limit>pageSize))return null;
  return s;
 }catch{return null;}
}
function begin():Inventory{
 return {job:crypto.randomUUID().replace(/-/g,''),revision:0,expires:now()+ttl,wait:0,phase:'first',after:'0',aDone:false,fDone:false,acc:fresh()};
}
async function read(env:Env,key:CryptoKey){
 const r=await env.DB.prepare('SELECT value,updated_at FROM site_settings WHERE key=?').bind(slot).first<{value:string;updated_at:number}>();
 return {raw:r?.value??null,s:r&&r.updated_at>now()-ttl?await open(key,r.value):null};
}
async function save(env:Env,key:CryptoKey,raw:string|null,s:Inventory){
 const encoded=await seal(key,s);
 const st=raw===null?env.DB.prepare('INSERT OR IGNORE INTO site_settings(key,value,updated_at) VALUES(?1,?2,unixepoch())').bind(slot,encoded):
   env.DB.prepare('UPDATE site_settings SET value=?2,updated_at=unixepoch() WHERE key=?1 AND value=?3').bind(slot,encoded,raw);
 return (await st.run()).meta.changes===1?encoded:null;
}
async function tag(env:Env,actor:string,verb:string,s:Inventory){
 return (await sign(env.COOKIE_SECRET,domain+'/control',actor+'|'+verb+'|'+s.job+'|'+s.revision)).slice(0,24);
}
async function controls(env:Env,actor:string,s:Inventory){
 const action=async(v:string)=>['totals',v,s.job,s.revision.toString(36),await tag(env,actor,v,s)].join(':');
 const active=s.phase==='first'||s.phase==='second';
 return [row(...(active?[button('Continue comparison',await action('step'))]:[]),button('Start fresh comparison',await action('restart')),button('Inspect individual accounts','page:0'))];
}
async function report(env:Env,actor:string,s:Inventory,note=''){
 let text:string;
 if(s.phase==='matched'){
  const {a,f,both}=s.acc.counts;
  text='**Complete ban comparison**\nAsmongold only: **'+a+'**\nOlympus Forever only: **'+f+'**\nBanned in both: **'+both+'**\nTwo complete reads matched at <t:'+s.finished+':f>. Receipt: '+s.acc.digest.slice(0,16)+'.';
 }else if(s.phase==='changed'){
  text='The ban lists changed between the two complete reads. Start a fresh comparison to get current totals.';
 }else{
  const {a,f,both}=s.acc.counts;
  text='**Ban comparison in progress**\nPass '+(s.phase==='first'?'1':'2')+' of 2 · '+(a+f+both)+' distinct accounts compared on this pass.\n';
  text+=s.wait>now()?'Discord rate-limited this read. Continue <t:'+s.wait+':R>.':'Choose Continue comparison to read up to one more page from each server.';
  if(s.limit!==undefined)text+=' The response size limit reduced each page to '+s.limit+' accounts.';
  text+=' Progress expires <t:'+s.expires+':R>.';
 }
 return reply([note,text].filter(Boolean).join('\n'),{components:await controls(env,actor,s)});
}
class RateLimit extends Error{constructor(readonly seconds:number){super('inventory_rate_limit');}}
class PageTooLarge extends Error{}
async function page(env:Env,guild:string,after:string,limit:number){
 const url=API+'/guilds/'+guild+'/bans?limit='+limit+(after==='0'?'':'&after='+after);
 const response=await credentialFetch(url,{method:'GET',headers:{Authorization:'Bot '+env.DISCORD_BOT_TOKEN,'User-Agent':DISCORD_BOT_USER_AGENT}});
 if(response.status===429){
  const raw=response.headers.get('Retry-After'),delays:number[]=[];
  if(raw&&/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(raw)&&Number.isFinite(Number(raw)))delays.push(Number(raw));
  try{
   const seconds=JSON.parse(await readInteractionBody(response,4096)??'')?.retry_after;
   if(typeof seconds==='number'&&Number.isFinite(seconds)&&seconds>=0)delays.push(seconds);
  }catch{/* Header alone is sufficient. */}
  throw new RateLimit(delays.length?Math.max(1,Math.ceil(Math.max(...delays))):30);
 }
 if(response.status!==200){await response.body?.cancel();throw Error('inventory_page_held');}
 const declared=response.headers.get('Content-Length');
 if(declared!==null&&!/^\d+$/.test(declared)){await response.body?.cancel();throw Error('inventory_page_held');}
 const body=await readInteractionBody(response,2_000_000);
 if(body===null){
  if(response.body&&!response.bodyUsed&&!response.body.locked)await response.body.cancel();
  throw new PageTooLarge();
 }
 const rows=JSON.parse(body) as {user?:{id?:unknown}}[];
 if(!Array.isArray(rows)||rows.length>limit)throw Error('inventory_page_held');
 let prev=after;
 return rows.map(r=>{const id=r?.user?.id;if(!isId(id)||compare(id,prev)<=0)throw Error('inventory_order_held');prev=id;return id;});
}
/** Merge only through the smallest nonempty frontier. The next GET rereads overlapping tails.
 * An empty page proves exhaustion. Short pages still use their last verified ID. */
function merge(s:Inventory,a:string[],f:string[]){
 s.aDone ||= !a.length;s.fDone ||= !f.length;
 const ends=[a.at(-1),f.at(-1)].filter((x):x is string=>!!x).sort(compare);
 const end=ends[0],entries:string[]=[];
 let ia=0,ifv=0;
 while(end&&(ia<a.length||ifv<f.length)){
  const x=a[ia],y=f[ifv],c=x===undefined?1:y===undefined?-1:compare(x,y),id=c<=0?x!:y!;
  if(compare(id,end)>0)break;
  const group=c<0?'a':c>0?'f':'both';
  s.acc.counts[group]++;entries.push(group+':'+id);if(c<=0)ia++;if(c>=0)ifv++;
 }
 if(end)s.after=end;
 return entries;
}
/** Fixed-size blocks make the digest independent of how Discord divides its pages. Only opaque
 * leaf hashes cross a request boundary; the single pagination cursor is sealed in the checkpoint. */
async function digest(env:Env,s:Inventory,entries:string[],finished:boolean){
 const leaf=await Promise.all(entries.map(e=>sign(env.COOKIE_SECRET,domain+'/member',s.job+'|'+e)));
 const tags=s.acc.tail.concat(leaf);
 let offset=0;
 while(offset+blockSize<=tags.length){
  s.acc.digest=await sign(env.COOKIE_SECRET,domain+'/block',s.acc.digest+'|'+tags.slice(offset,offset+blockSize).join(''));
  offset+=blockSize;
 }
 s.acc.tail=tags.slice(offset);
 if(finished){
  s.acc.digest=await sign(env.COOKIE_SECRET,domain+'/finish',s.job+'|'+s.acc.digest+'|'+s.acc.tail.join(''));
  s.acc.tail=[];
 }
}
async function advance(env:Env,s:Inventory,onEntries?:(rows:string[])=>void){
 const limit=s.limit??pageSize;
 const pages=await Promise.allSettled([s.aDone?[]:page(env,A,s.after,limit),s.fDone?[]:page(env,F,s.after,limit)]);
 const failures=pages.filter(x=>x.status==='rejected');
 if(failures.length){
  const waits=failures.flatMap(x=>x.reason instanceof RateLimit?[x.reason.seconds]:[]);
  const oversize=failures.some(x=>x.reason instanceof PageTooLarge);
  if(oversize&&limit>1)s.limit=Math.max(1,Math.floor(limit/2));
  if(waits.length)s.wait=now()+Math.max(...waits);
  if(waits.length||oversize&&limit>1)return;
  throw Error('inventory_page_held');
 }
 const a=(pages[0] as PromiseFulfilledResult<string[]>).value,f=(pages[1] as PromiseFulfilledResult<string[]>).value;
 const entries=merge(s,a,f),done=s.aDone&&s.fDone;
 await digest(env,s,entries,done);s.wait=0;onEntries?.(entries);
 if(!done)return;
 if(s.phase==='first'){
  s.first={counts:s.acc.counts,digest:s.acc.digest};
  s.phase='second';s.after='0';s.aDone=false;s.fDone=false;s.acc=fresh();
 }else{
  const c=s.acc.counts,first=s.first!;
  s.phase=first.digest===s.acc.digest&&first.counts.a===c.a&&first.counts.f===c.f&&first.counts.both===c.both?'matched':'changed';
  s.finished=now();s.after='0';delete s.first;
 }
}
export type Snapshot334={job:string;digest:string;counts:Counts;finished:number};
export type CapturePass334=Inventory;
/** The panel still expires normally. An explicitly approved historical operation must
 * reproduce the full authenticated comparison before its first account can be read. */
export const inventoryCheckpointKey332=slot;
export async function matchedReceipt334(env:Env,prefix?:string):Promise<{snapshot:Snapshot334;encoded:string}|null>{
 if(!validForeverInstall(env)||!env.COOKIE_SECRET||prefix!==undefined&&!/^[A-Za-z0-9_-]{16}$/.test(prefix))return null;
 const row=await env.DB.prepare('SELECT value FROM site_settings WHERE key=?').bind(slot).first<{value:string}>();
 const s=row&&await open(await encryptionKey(env),row.value,true);
 if(!s||s.phase!=='matched'||s.aDone!==true||s.fDone!==true||s.after!=='0'||!s.acc?.counts||!Array.isArray(s.acc.tail)||s.acc.tail.length!==0||!Number.isSafeInteger(s.finished)||
    !s.finished||s.finished>now()||!/^[A-Za-z0-9_-]{43}$/.test(s.acc.digest)||prefix!==undefined&&!s.acc.digest.startsWith(prefix)||
    !['a','f','both'].every(k=>Number.isSafeInteger(s.acc.counts[k as keyof Counts])&&s.acc.counts[k as keyof Counts]>=0))return null;
 return {snapshot:{job:s.job,digest:s.acc.digest,counts:s.acc.counts,finished:s.finished},encoded:row!.value};
}
export async function readMatched334(env:Env,prefix?:string):Promise<Snapshot334|null>{
 return (await matchedReceipt334(env,prefix))?.snapshot??null;
}
export function beginCapture334(ref:Snapshot334):CapturePass334{
 return {...begin(),job:ref.job,phase:'second',first:{counts:ref.counts,digest:ref.digest}};
}
export const beginFinalComparison334=begin;
export const advanceFinalComparison334=(env:Env,s:CapturePass334)=>advance(env,s);
export async function advanceCapture334(env:Env,state:CapturePass334){
 const rows:string[]=[];
 await advance(env,state,entries=>{for(const entry of entries)if(!entry.startsWith('both:'))rows.push(entry);});
 return rows;
}

export async function inventoryPanel(env:Env,actor:string,access:Access,action='totals'):Promise<Response>{
 try{
  if(!validForeverInstall(env)||!await access(env,actor))return unavailable();
  const key=await encryptionKey(env);
  let {raw,s}=await read(env,key);
  const p=/^totals:(step|restart):([0-9a-f]{32}):([0-9a-z]{1,8}):([A-Za-z0-9_-]{24})$/.exec(action);
  if(action!=='totals'){
   if(!s||!p||p[2]!==s.job||parseInt(p[3]!,36)!==s.revision||p[4]!==await tag(env,actor,p[1]!,s))
    return reply('This comparison control expired or was already used. Open the current private progress.',{components:[row(button('Open comparison','totals'))]});
  }
  if(!s||p?.[1]==='restart'){
   s=begin();const next=await save(env,key,raw,s);
   if(!next)return reply('Another moderator opened a comparison. Open its current progress.',{components:[row(button('Open comparison','totals'))]});
   raw=next;
  }
  if(s.phase==='matched'||s.phase==='changed'||s.wait>now())return report(env,actor,s);
  const original=structuredClone(s);
  try{await advance(env,s);}
  catch{
   if(!await access(env,actor))return unavailable();
   return report(env,actor,original,'Discord did not confirm this page. Its cursor has been preserved.');
  }
  if(!await access(env,actor))return unavailable();
  if(s.expires<=now())return reply('This comparison expired while Discord was responding. Open a fresh comparison.',{components:[row(button('Open comparison','totals'))]});
  s.revision++;
  if(!await save(env,key,raw,s))return reply('Another click advanced this comparison. Open the current progress.',{components:[row(button('Open comparison','totals'))]});
  return report(env,actor,s);
 }catch{return reply('The private progress could not be confirmed. Reopen the comparison to resume.',{components:[row(button('Open comparison','totals'))]});}
}
