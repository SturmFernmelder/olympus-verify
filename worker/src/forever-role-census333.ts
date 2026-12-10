import {b64u} from './site-core';

// A range is about fifty days of Discord snowflakes. These 1,024 possible
// ranges cover every unsigned 64-bit ID; none names an account or grants access.
const SHIFT=54n,WIDTH=1n<<SHIFT,RANGES=1024,TTL=86400;
const CODEC='olympus/forever-prime/census-retry/333';
const enc=new TextEncoder();
export const freshCounts333=()=>({metadata:0,bots:0,otherMembers:0,candidates:0,current:0,granted:0,removed:0,held:0,deferred:0});
export type CensusCounts333=ReturnType<typeof freshCounts333>;
export type CensusReceipt333={started:number;finished:number;counts:CensusCounts333;scope:'member-pages'|'retry-ranges'};
type Active={range:number;expires:number;cursor:string|null};
export type CensusProgress333={version:1;started:number;pass:CensusCounts333;completed:CensusReceipt333|null;
  ranges:string;next:number;active:Active|null;retryTurn:boolean;retryStarted:number;retried:CensusCounts333;retryReceipt:CensusReceipt333|null};
export const freshProgress333=(time:number):CensusProgress333=>({version:1,started:time,pass:freshCounts333(),completed:null,ranges:'0',next:0,active:null,
  retryTurn:true,retryStarted:0,retried:freshCounts333(),retryReceipt:null});
const mask=(s:CensusProgress333)=>BigInt('0x'+s.ranges);
const range=(id:string)=>Number(BigInt(id)>>SHIFT);
const mark=(s:CensusProgress333,n:number)=>{s.ranges=(mask(s)|(1n<<BigInt(n))).toString(16);};
export function deferRange333(s:CensusProgress333,id:string,time:number){
  mark(s,range(id));if(!s.retryStarted)s.retryStarted=time;
}
export function pending333(s:CensusProgress333){
  let n=mask(s);if(s.active)n|=1n<<BigInt(s.active.range);
  let count=0;while(n){n&=n-1n;count++;}return count;
}
export function addCounts333(a:CensusCounts333,b:CensusCounts333){
  for(const k of Object.keys(a) as (keyof CensusCounts333)[])a[k]+=b[k];
}
export function completePass333(s:CensusProgress333,time:number){
  s.completed={started:s.started,finished:time,counts:{...s.pass},scope:'member-pages'};
  s.pass=freshCounts333();s.started=time;
}
function recycle(s:CensusProgress333){
  if(s.active){mark(s,s.active.range);s.next=(s.active.range+1)%RANGES;s.active=null;}
}
export function expireCursor333(s:CensusProgress333,time:number){
  if(s.active&&s.active.expires<=time)recycle(s);
}
export async function retryCursor333(s:CensusProgress333,secret:string,time:number):Promise<string|null>{
  expireCursor333(s,time);
  if(!s.active){
    const pending=mask(s);if(!pending)return null;
    let r=s.next;while(!(pending&(1n<<BigInt(r))))r=(r+1)%RANGES;
    s.ranges=(pending&~(1n<<BigInt(r))).toString(16);
    s.active={range:r,expires:time+TTL,cursor:null};
  }
  const low=BigInt(s.active.range)*WIDTH;
  if(!s.active.cursor)return String(low===0n?0n:low-1n);
  try{
    const [iv,body]=s.active.cursor.split('.');
    const bytes=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
    const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv!),additionalData:enc.encode(CODEC+'/'+s.active.range)},await key(secret),bytes(body!));
    const id=new TextDecoder().decode(raw);
    if(!/^[1-9]\d{0,19}$/.test(id)||range(id)!==s.active.range)throw Error('cursor');
    return id;
  }catch{
    // Key rotation or authenticated read failure returns this coarse range to
    // the tail. Never use a corrupt cursor or advance a completed-pass receipt.
    recycle(s);return null;
  }
}
async function key(secret:string){
  if(!secret)throw Error('retry_cursor_key_unavailable');
  const k=await crypto.subtle.digest('SHA-256',enc.encode(CODEC+'\0'+secret));
  return crypto.subtle.importKey('raw',k,'AES-GCM',false,['encrypt','decrypt']);
}
export const insideRange333=(s:CensusProgress333,id:string)=>s.active!==null&&range(id)===s.active.range;
export async function saveRetryCursor333(s:CensusProgress333,secret:string,id:string,time:number){
  if(!s.active||!insideRange333(s,id))throw Error('retry_cursor_range');
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(CODEC+'/'+s.active.range)},await key(secret),enc.encode(id));
  s.active.cursor=b64u(iv)+'.'+b64u(new Uint8Array(body));s.active.expires=time+TTL;
}
export function completeRange333(s:CensusProgress333,time:number){
  if(!s.active)throw Error('missing_retry_range');
  s.next=(s.active.range+1)%RANGES;s.active=null;
  if(!pending333(s)){
    s.retryReceipt={started:s.retryStarted,finished:time,counts:{...s.retried},scope:'retry-ranges'};
    s.retried=freshCounts333();s.retryStarted=0;
  }
}
export function readProgress333(raw:string|null,time:number):CensusProgress333{
  if(!raw)return freshProgress333(time);
  const s=JSON.parse(raw) as CensusProgress333;
  const integer=(n:unknown)=>Number.isSafeInteger(n)&&Number(n)>=0;
  const keys=(v:unknown,allowed:string[])=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===allowed.length&&allowed.every(k=>Object.hasOwn(v,k));
  const countKeys=Object.keys(freshCounts333());
  const counts=(v:CensusCounts333)=>keys(v,countKeys)&&countKeys.every(k=>integer(v[k as keyof CensusCounts333]));
  const receipt=(r:CensusReceipt333|null,scope:string)=>r===null||keys(r,['started','finished','counts','scope'])&&r.scope===scope&&integer(r.started)&&integer(r.finished)&&r.finished>=r.started&&counts(r.counts);
  if(!keys(s,Object.keys(freshProgress333(time)))||s.version!==1||!integer(s.started)||!counts(s.pass)||!receipt(s.completed,'member-pages')||
     typeof s.ranges!=='string'||!/^(?:0|[1-9a-f][0-9a-f]{0,255})$/.test(s.ranges)||
     !integer(s.next)||s.next>=RANGES||typeof s.retryTurn!=='boolean'||!integer(s.retryStarted)||!counts(s.retried)||!receipt(s.retryReceipt,'retry-ranges')||
     s.active!==null&&(!keys(s.active,['range','expires','cursor'])||!integer(s.active.range)||s.active.range>=RANGES||!integer(s.active.expires)||
       s.active.cursor!==null&&(typeof s.active.cursor!=='string'||!/^[\w-]{16}\.[\w-]{20,80}$/.test(s.active.cursor))))throw Error('census_progress_held');
  return s;
}
