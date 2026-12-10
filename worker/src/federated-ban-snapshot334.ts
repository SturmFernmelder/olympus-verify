import type {Env} from './env';
import {now} from './db';
import {b64u} from './site-core';
import {ASMONGOLD_ID,OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {advanceCapture334,advanceFinalComparison334,beginCapture334,beginFinalComparison334,inventoryCheckpointKey332,matchedReceipt334,type CapturePass334,type Snapshot334} from './federated-ban-inventory';
export {readMatched334,type Snapshot334} from './federated-ban-inventory';

type State='capturing'|'ready'|'changed'|'waiting'|'held';
type Result={state:State;waitUntil?:number};
type Manifest={job:string;digest:string;created:number;state:'capturing'|'ready'|'changed'|'purged';rows:number;blocks:number;tail:string[];pass?:CapturePass334};
const SIZE=128,BUILD_TTL=7*86400,domain='olympus/federated-ban/approved-roster/334';
const utf8=new TextEncoder(),un64=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const root=(s:Snapshot334)=>'federation334:ban-snapshot:'+s.job+':';
const block=(s:Snapshot334,index:number)=>root(s)+'block:'+index;
const manifest=(s:Snapshot334)=>root(s)+'manifest';
const valid=(s:Snapshot334)=>!!s&&/^[a-f0-9]{32}$/.test(s.job)&&/^[A-Za-z0-9_-]{43}$/.test(s.digest)&&
 Number.isSafeInteger(s.finished)&&s.finished>0&&s.finished<=now()&&!!s.counts&&[s.counts.a,s.counts.f,s.counts.both].every(n=>Number.isSafeInteger(n)&&n>=0)&&Number.isSafeInteger(s.counts.a+s.counts.f+s.counts.both);
const same=(a:Snapshot334,b:Snapshot334)=>a.job===b.job&&a.digest===b.digest&&a.finished===b.finished&&a.counts.a===b.counts.a&&a.counts.f===b.counts.f&&a.counts.both===b.counts.both;
const context=(s:Snapshot334,key:string)=>utf8.encode([domain,key,s.digest,s.finished,s.counts.a,s.counts.f,s.counts.both].join('|'));
async function cipher(env:Env){
 if(!validForeverInstall(env)||!env.COOKIE_SECRET)throw Error('snapshot_unavailable');
 const raw=await crypto.subtle.digest('SHA-256',utf8.encode(domain+'\0'+env.COOKIE_SECRET));
 return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
}
async function encode(k:CryptoKey,s:Snapshot334,key:string,v:unknown){
 const iv=crypto.getRandomValues(new Uint8Array(12)),body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(s,key)},k,utf8.encode(JSON.stringify(v)));
 return b64u(iv)+'.'+b64u(new Uint8Array(body));
}
async function decode<T>(k:CryptoKey,s:Snapshot334,key:string,v:string):Promise<T>{
 const parts=/^([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{8,30000})$/.exec(v);
 if(!parts)throw Error('snapshot_unavailable');
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(parts[1]!),additionalData:context(s,key)},k,un64(parts[2]!)))) as T;
}
async function load(env:Env,key:string){
 return (await env.DB.prepare('SELECT value FROM site_settings WHERE key=?1').bind(key).first<{value:string}>())?.value??null;
}
async function read(env:Env,s:Snapshot334,k:CryptoKey){
 const key=manifest(s),raw=await load(env,key);
 const m=raw===null?null:await decode<Manifest>(k,s,key,raw);
 if(m&&(m.job!==s.job||m.digest!==s.digest||!['capturing','ready','changed','purged'].includes(m.state)||
    !Number.isSafeInteger(m.rows)||m.rows<0||m.rows>s.counts.a+s.counts.f||!Number.isSafeInteger(m.blocks)||m.blocks<0||
    !Array.isArray(m.tail)||m.tail.length>=SIZE||!Number.isSafeInteger(m.created)||m.created>now()||
    m.state==='ready'&&(m.rows!==s.counts.a+s.counts.f||m.blocks!==Math.ceil(m.rows/SIZE)||m.tail.length!==0||m.pass!==undefined)))throw Error('snapshot_unavailable');
 return {raw,m};
}
async function write(env:Env,s:Snapshot334,k:CryptoKey,raw:string|null,m:Manifest,blocks:{index:number;rows:string[]}[],original:string){
 const key=manifest(s),encoded=await encode(k,s,key,m);
 const originalCurrent='EXISTS(SELECT 1 FROM site_settings i WHERE i.key=?3 AND i.value=?4)';
 const head=raw===null?env.DB.prepare('INSERT OR IGNORE INTO site_settings(key,value,updated_at) SELECT ?1,?2,unixepoch() WHERE '+originalCurrent).bind(key,encoded,inventoryCheckpointKey332,original):
  env.DB.prepare('UPDATE site_settings SET value=?2,updated_at=unixepoch() WHERE key=?1 AND value=?5 AND '+originalCurrent).bind(key,encoded,inventoryCheckpointKey332,original,raw);
 // Every immutable block shares the exact committed manifest claim. A concurrent claim may win once.
 const writes=await Promise.all(blocks.map(async b=>{
  const keyBlock=block(s,b.index),value=await encode(k,s,keyBlock,b.rows);
  return env.DB.prepare('INSERT INTO site_settings(key,value,updated_at) SELECT ?1,?2,unixepoch() WHERE EXISTS(SELECT 1 FROM site_settings WHERE key=?3 AND value=?4)')
    .bind(keyBlock,value,key,encoded);
 }));
 return (await env.DB.batch([head,...writes]))[0]?.meta.changes===1;
}
export async function captureNext334(env:Env,s:Snapshot334):Promise<Result>{
 try{
  if(!valid(s))return {state:'held'};
  const k=await cipher(env),{raw,m:existing}=await read(env,s,k);
  if(existing?.state==='ready'||existing?.state==='changed')return {state:existing.state};
  if(existing&&(existing.state==='purged'||existing.created+BUILD_TTL<=now()))return {state:'held'};
  const original=await matchedReceipt334(env,s.digest.slice(0,16));
  if(!original||!same(original.snapshot,s))return {state:'held'};
  const m:Manifest=existing??{job:s.job,digest:s.digest,created:now(),state:'capturing',rows:0,blocks:0,tail:[],pass:beginCapture334(s)};
  if(!m.pass)return {state:'held'};
  if(m.pass.wait>now())return {state:'waiting',waitUntil:m.pass.wait};
  const entries=await advanceCapture334(env,m.pass),chunks:{index:number;rows:string[]}[]=[];
  // Compare complete counts and the original full digest even when the number of discrepancies changes.
  if(m.rows+entries.length>s.counts.a+s.counts.f||m.pass.phase==='changed'){
    m.state='changed';m.tail=[];delete m.pass;
  }else{
    m.rows+=entries.length;m.tail.push(...entries);
    while(m.tail.length>=SIZE)chunks.push({index:m.blocks++,rows:m.tail.splice(0,SIZE)});
    if(m.pass.phase==='matched'){
      if(m.rows!==s.counts.a+s.counts.f)return {state:'held'};
      if(m.tail.length)chunks.push({index:m.blocks++,rows:m.tail.splice(0)});
      m.state='ready';delete m.pass;
    }
  }
  if(!await write(env,s,k,raw,m,chunks,original.encoded))return {state:'held'};
  return m.pass&&m.pass.wait>now()?{state:'waiting',waitUntil:m.pass.wait}:{state:m.state as State};
 }catch{return {state:'held'};}
}
export async function readSnapshotRow334(env:Env,s:Snapshot334,index:number):Promise<{id:string;from:typeof ASMONGOLD_ID|typeof OLYMPUS_FOREVER_ID}|null>{
 try{
  if(!valid(s)||!Number.isSafeInteger(index)||index<0||index>=s.counts.a+s.counts.f)return null;
  const k=await cipher(env),{m}=await read(env,s,k);
  if(m?.state!=='ready')return null;
  const key=block(s,Math.floor(index/SIZE)),raw=await load(env,key);
  if(raw===null)return null;
  const rows=await decode<string[]>(k,s,key,raw),value=Array.isArray(rows)&&rows[index%SIZE];
  const match=typeof value==='string'&&/^([af]):([1-9]\d{0,19})$/.exec(value);
  return match&&BigInt(match[2]!)<=18446744073709551615n?{id:match[2]!,from:match[1]==='a'?ASMONGOLD_ID:OLYMPUS_FOREVER_ID}:null;
 }catch{return null;}
}
type FinalResult=Result&{counts?:Snapshot334['counts'];digest?:string;finished?:number};
export async function verifyFinal334(env:Env,s:Snapshot334):Promise<FinalResult>{
 try{
  if(!valid(s))return {state:'held'};
  const k=await cipher(env),head=await read(env,s,k);
  if(head.m?.state!=='ready'||!head.raw)return {state:'held'};
  const key=root(s)+'final',old=await load(env,key);
  const pass=old?await decode<CapturePass334>(k,s,key,old):beginFinalComparison334();
  const result=():FinalResult=>{
    if(pass.phase==='matched')return {state:'ready',counts:pass.acc.counts,digest:pass.acc.digest,finished:pass.finished};
    if(pass.phase==='changed')return {state:'changed'};
    if(pass.wait>now())return {state:'waiting',waitUntil:pass.wait};
    return {state:'capturing'};
  };
  if(pass.phase==='matched'||pass.phase==='changed')return result();
  if(!old)pass.expires=now()+BUILD_TTL;
  if(pass.expires<=now())return {state:'held'};
  if(pass.wait>now())return result();
  await advanceFinalComparison334(env,pass);
  const encoded=await encode(k,s,key,pass),guard='EXISTS(SELECT 1 FROM site_settings h WHERE h.key=?3 AND h.value=?4)';
  const stmt=old?env.DB.prepare('UPDATE site_settings SET value=?2,updated_at=unixepoch() WHERE key=?1 AND value=?5 AND '+guard).bind(key,encoded,manifest(s),head.raw,old):
    env.DB.prepare('INSERT OR IGNORE INTO site_settings(key,value,updated_at) SELECT ?1,?2,unixepoch() WHERE '+guard).bind(key,encoded,manifest(s),head.raw);
  if((await stmt.run()).meta.changes!==1)return {state:'held'};
  return result();
 }catch{return {state:'held'};}
}
/** Only a changed final pair can be discarded. The approved snapshot and original comparison stay intact. */
export async function resetFinal334(env:Env,s:Snapshot334):Promise<boolean>{
 try{
  if(!valid(s))return false;
  const k=await cipher(env),head=await read(env,s,k),key=root(s)+'final';
  if(head.m?.state!=='ready'||!head.raw)return false;
  const previous=await load(env,key);
  if(!previous||(await decode<CapturePass334>(k,s,key,previous)).phase!=='changed')return false;
  const row=await env.DB.prepare('DELETE FROM site_settings WHERE key=?1 AND value=?2 AND EXISTS(SELECT 1 FROM site_settings h WHERE h.key=?3 AND h.value=?4) RETURNING key')
   .bind(key,previous,manifest(s),head.raw).first<{key:string}>();
  return row?.key===key;
 }catch{return false;}
}
/** Call after the authorized job finishes or is cancelled. A tombstone also defeats a racing capture. */
export async function purgeSnapshot334(env:Env,s:Snapshot334):Promise<boolean>{
 try{
  if(!valid(s))return false;
  const k=await cipher(env),{m,raw}=await read(env,s,k);
  const cleared:Manifest={job:s.job,digest:s.digest,created:m?.created??now(),state:'purged',rows:0,blocks:0,tail:[]};
  const key=manifest(s),next=m?.state==='purged'&&raw?raw:await encode(k,s,key,cleared);
  const claim=raw===null?env.DB.prepare('INSERT OR IGNORE INTO site_settings(key,value,updated_at) VALUES(?1,?2,unixepoch())').bind(key,next):
   env.DB.prepare('UPDATE site_settings SET value=?3,updated_at=unixepoch() WHERE key=?1 AND value=?2').bind(key,raw,next);
  const checked='EXISTS(SELECT 1 FROM site_settings WHERE key=?2 AND value=?3)';
  const residual='(key GLOB ?1 OR key=?4)';
  const args=[root(s)+'block:*',key,next,root(s)+'final'];
  const [, ,receipt]=await env.DB.batch([claim,env.DB.prepare('DELETE FROM site_settings WHERE '+residual+' AND '+checked).bind(...args),
    env.DB.prepare('SELECT 1 AS purged WHERE '+checked+' AND NOT EXISTS(SELECT 1 FROM site_settings WHERE '+residual+')').bind(...args)]);
  return (receipt?.results?.[0] as {purged?:unknown}|undefined)?.purged===1;
 }catch{return false;}
}

