/** .348 · 12 December 2026. Only the deployer chooses the receiver. Nothing
 * from a command, event, database row or response can affect the destination. */
import type {Env} from './env';
import {credentialFetch,hexToBytes} from './discord';
import {b64u,sign} from './site-core';
import {now} from './db';

type Receiver={url:string;secret:string;tag:string};
const utf8=new TextEncoder();
const mac=async(key:Uint8Array,data:string)=>{
  const k=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC',k,utf8.encode(data)));
};

export async function receiver348(env:Env):Promise<Receiver|null>{
  const url=env.RAID_WEBHOOK_URL,secret=env.RAID_WEBHOOK_SECRET;
  if(env.RAID_WEBHOOK_ENABLED!=='on'||!secret||!/^[a-f0-9]{64}$/.test(secret)||new Set(secret).size<8||
     secret===env.COOKIE_SECRET||secret===env.DISCORD_BOT_TOKEN||secret===env.VERIFY_SECRET||
     !url||url.length>512||!/^https:\/\/[a-z0-9.-]+\/[a-zA-Z0-9._~/-]*$/.test(url))return null;
  let u:URL;
  try{u=new URL(url);}catch{return null;}
  const h=u.hostname;
  // Require canonical DNS, default TLS port, and a literal, unambiguous path.
  // Explicitly exclude chat endpoints. This is never a Discord webhook proxy.
  if(u.href!==url||h.length>253||!h.includes('.')||h.split('.').some(l=>!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(l))||
     !/\.[a-z]{2,63}$/.test(h)||/(?:^|\.)(?:local|internal|localhost|home|arpa|onion|discord\.com|discordapp\.com|discord\.gg)$/.test(h)||
     u.pathname.includes('//'))return null;
  const tag=await sign(env.COOKIE_SECRET,'raid-webhook-destination348',JSON.stringify([url,secret]));
  return {url,secret,tag};
}

/** The receiver derives its per-event key from its own copy of the shared
 * secret. Authenticate the timestamp, delivery nonce and exact UTF-8 bytes.
 * Never follow redirects, read response text, send Discord credentials or
 * retry a dispatch whose remote effect might already have happened. */
async function signature355(secret:string,event:string,kid:string,ts:string,delivery:string,body:string){
  const key=await mac(hexToBytes(secret),'olympus.raid.v1.'+event+'.'+kid);
  return b64u(await mac(key,ts+'.'+delivery+'.'+body));
}
// A fixed public vector uses an all-zero HMAC key that receiver348 rejects.
// Nothing in this function can sign a caller-provided body or a live event.
export async function testVector355(){
  const ts='1700000000',kid='K'.repeat(22),delivery='D'.repeat(22),event='E'.repeat(22);
  const body=JSON.stringify({version:1,type:'raid.snapshot',eventId:event,revision:1,status:'scheduled',
    startsAt:1700007200,endsAt:1700010800,signupClosesAt:1700006900,capacity:40,accepted:21,bench:2});
  const signature=await signature355('0'.repeat(64),event,kid,ts,delivery,body);
  return JSON.stringify({testOnly:true,root:'32 zero bytes',headers:{'X-Olympus-Timestamp':ts,
    'X-Olympus-Key-Id':kid,'Idempotency-Key':delivery,'X-Olympus-Signature':'v1='+signature},body});
}
export async function dispatch348(to:Receiver,event:string,kid:string,delivery:string,body:string){
  const ts=String(now()),signature=await signature355(to.secret,event,kid,ts,delivery,body);
  const response=await credentialFetch(to.url,{method:'POST',body,signal:AbortSignal.timeout(4000),
    headers:{'Content-Type':'application/json','Idempotency-Key':delivery,
      'X-Olympus-Timestamp':ts,'X-Olympus-Key-Id':kid,'X-Olympus-Signature':'v1='+signature}});
  const ok=response.ok;
  await response.body?.cancel().catch(()=>{});
  return ok;
}
