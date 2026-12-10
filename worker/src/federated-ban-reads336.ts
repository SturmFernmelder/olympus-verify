/** Bounded reads for an already activated historical moderation job. The
 * signed controller and its per-case lease remain the only write authority. */
import {API, credentialFetch, DISCORD_BOT_USER_AGENT, DiscordError, readInteractionBody} from './discord';
import type {Env} from './env';
import {ASMONGOLD_ID, OLYMPUS_FOREVER_ID} from './forever-discord';

type Stage='owner'|'candidate'|'admission'|'readback'|'write';
type Family='permission'|'guild'|'member'|'ban'|'audit';
export type HistoricalAuthority337={stage:Stage;family:Family|'ban_write';server:'asmongold'|'forever';
 cause:'http_json'|'http_html'|'http_other'|'edge_challenge'|'actor_permission_missing'|'actor_permission_invalid'|'bot_permission_missing'|'bot_quarantined';
 status:0|401|403;code:0|40001|50001|50013};
export function validAuthority337(d:HistoricalAuthority337):boolean{
 if(!d||Object.keys(d).sort().join(',')!=='cause,code,family,server,stage,status'||!['asmongold','forever'].includes(d.server)||
    !['owner','candidate','admission','readback','write'].includes(d.stage)||!['permission','guild','member','ban','audit','ban_write'].includes(d.family)||
    (d.stage==='write')!==(d.family==='ban_write'))return false;
 if(d.cause==='actor_permission_missing'||d.cause==='actor_permission_invalid')return d.family==='permission'&&d.status===0&&d.code===0;
 if(d.cause==='bot_permission_missing')return d.stage==='admission'&&d.family==='member'&&d.status===0&&d.code===0;
 if(d.cause==='bot_quarantined')return d.server==='forever'&&d.stage==='admission'&&d.family==='member'&&d.status===0&&d.code===0;
 return ['http_json','http_html','http_other','edge_challenge'].includes(d.cause)&&[401,403].includes(d.status)&&
   (d.code===0||d.cause==='http_json'&&[40001,50001,50013].includes(d.code));
}
export function describeAuthority337(d:HistoricalAuthority337):string{
 return [d.stage,d.family,d.server,d.cause,...(d.status?['HTTP '+d.status]:[]),...(d.code?['Discord '+d.code]:[])].join(' / ');
}
export type HistoricalPacing336={stage:Stage;family:Family|'ban_write';status:429;retries:number;until:number;recovered:boolean};
export type HistoricalGet336=<T>(env:Env,path:string)=>Promise<T>;

export function validPacing336(p:HistoricalPacing336):boolean {
  return !!p&&Object.keys(p).length===6&&['owner','candidate','admission','readback','write'].includes(p.stage)&&
    ['permission','guild','member','ban','audit','ban_write'].includes(p.family)&&p.status===429&&
    (p.family==='ban_write')===(p.stage==='write')&&Number.isInteger(p.retries)&&p.retries>=0&&p.retries<=12&&
    Number.isSafeInteger(p.until)&&p.until>=0&&typeof p.recovered==='boolean';
}
export class HistoricalWait336 extends Error {
  constructor(readonly until:number){super('historical_read_deferred');}
}
function route(path:string):{family:Family;bucket:string} {
  const match=/^\/guilds\/(\d+)(?:\/(permissions\/member\/\d+|members\/\d+|bans\/\d+|audit-logs\?action_type=23&limit=(?:10|100)(?:&after=\d+)?))?$/.exec(path);
  if(!match||(match[1]!==ASMONGOLD_ID&&match[1]!==OLYMPUS_FOREVER_ID))throw Error('historical_read_route');
  const part=match[2]??'',family:Family=!part?'guild':part.startsWith('permissions/')?'permission':
    part.startsWith('members/')?'member':part.startsWith('bans/')?'ban':'audit';
  return {family,bucket:match[1]+'/'+family};
}
function seconds(value:unknown):number{
  if(typeof value==='string'&&/^\d{1,12}(?:\.\d+)?$/.test(value))value=Number(value);
  return typeof value==='number'&&Number.isFinite(value)&&value>=0?Math.min(value,1e12):0;
}
function delay(signal:AbortSignal,ms:number){
  return new Promise<void>((resolve,reject)=>{
    if(signal.aborted){reject(Error('historical_read_closed'));return;}
    const cancelled=()=>{clearTimeout(timer);reject(Error('historical_read_closed'));};
    const timer=setTimeout(()=>{signal.removeEventListener('abort',cancelled);resolve();},ms);
    signal.addEventListener('abort',cancelled,{once:true});
  });
}
export class HistoricalReads336 {
  private pending=new Map<string,Promise<unknown>>();
  private cooldown=new Map<string,number>();
  private globalUntil=0;
  private retries=0;
  private delayed=0;
  private controller=new AbortController();
  private deadline:number;
  private timer:ReturnType<typeof setTimeout>;
  observed?:HistoricalPacing336;
  authority?:HistoricalAuthority337;
  missingBot(guild:string,cause:'bot_permission_missing'|'bot_quarantined'='bot_permission_missing'){
    this.authority={stage:'admission',family:'member',server:guild===ASMONGOLD_ID?'asmongold':'forever',cause,status:0,code:0};
  }
  refused(stage:Stage,family:Family|'ban_write',guild:string,response:Response,body:string){
    if(response.status!==401&&response.status!==403)return;
    let code:HistoricalAuthority337['code']=0,cause:HistoricalAuthority337['cause']='http_other';
    if(response.headers.get('cf-mitigated')==='challenge')cause='edge_challenge';
    else if(response.headers.get('content-type')?.toLowerCase().includes('text/html'))cause='http_html';
    else try{
      const parsed=JSON.parse(body);
      if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed)){
        cause='http_json';
        if(parsed.code===40001||parsed.code===50001||parsed.code===50013)code=parsed.code;
      }
    }catch{/* Response content and unknown error codes stay out of job state. */}
    this.authority={stage,family,server:guild===ASMONGOLD_ID?'asmongold':'forever',cause,status:response.status,code};
  }
  constructor(until:number,private current:()=>boolean){
    this.deadline=Math.min(until*1000,Date.now()+22000);
    this.timer=setTimeout(()=>this.controller.abort(),Math.max(0,this.deadline-Date.now()));
  }
  close(){clearTimeout(this.timer);this.controller.abort();}
  permitted(){return this.current()&&!this.controller.signal.aborted&&Date.now()<this.deadline;}
  writeLimited(until:number){
    this.observed={stage:'write',family:'ban_write',status:429,retries:0,until,recovered:false};
  }
  at(stage:Exclude<Stage,'write'>):HistoricalGet336 {
    return <T>(env:Env,path:string)=>this.enqueue<T>(env,path,stage);
  }
  /** Short-lived per-candidate proof. If one route must wait, discard every
   * observation dispatched before that wait, including 404 Unknown Member.
   * An observation obtained after it remains usable across the bounded
   * recheck. Nothing is shared with another candidate or scheduler signal. */
  admission(){
    const seen=new Map<string,{generation:number;value?:unknown;absent?:DiscordError}>();
    const used=new Set<string>();
    const read:HistoricalGet336=async<T>(env:Env,path:string)=>{
      used.add(path);
      const prior=seen.get(path);
      if(prior&&prior.generation===this.delayed){if(prior.absent)throw prior.absent;return prior.value as T;}
      let generation=-1;
      try{
        const value=await this.enqueue<T>(env,path,'admission',at=>{generation=at;});
        seen.set(path,{generation,value});return value;
      }catch(e){
        if(e instanceof DiscordError&&e.status===404)seen.set(path,{generation,absent:e});
        throw e;
      }
    };
    const refresh:HistoricalGet336=<T>(env:Env,path:string)=>{
      seen.delete(path);
      return read<T>(env,path);
    };
    return {read,refresh,begin:()=>used.clear(),fresh:()=>used.size>0&&[...used].every(k=>seen.get(k)?.generation===this.delayed)};
  }
  private enqueue<T>(env:Env,path:string,stage:Stage,dispatch?:(generation:number)=>void){
    const {family,bucket}=route(path);
    const previous=this.pending.get(bucket)??Promise.resolve();
    const task=previous.then(()=>this.request<T>(env,path,stage,family,bucket,dispatch));
    this.pending.set(bucket,task.catch(()=>{}));return task;
  }
  private async request<T>(env:Env,path:string,stage:Stage,family:Family,bucket:string,dispatch?:(generation:number)=>void):Promise<T>{
    let own:HistoricalPacing336|undefined;
    for(let attempt=0;;attempt++){
      for(;;){
        const until=Math.max(this.globalUntil,this.cooldown.get(bucket)??0);
        if(until>=this.deadline||!this.permitted())throw new HistoricalWait336(Math.ceil(Math.max(until,Date.now()+1000)/1000));
        if(until<=Date.now())break;
        this.delayed++;
        await delay(this.controller.signal,until-Date.now());
        // A different in-flight read can extend a global cooldown while this
        // timer sleeps. Observe the new deadline before dispatch.
      }
      dispatch?.(this.delayed);
      const res=await credentialFetch(API+path,{method:'GET',headers:{Authorization:'Bot '+env.DISCORD_BOT_TOKEN,'User-Agent':DISCORD_BOT_USER_AGENT},signal:this.controller.signal});
      const guild=bucket.split('/')[0]!;
      const reached=Date.now();
      const reset=seconds(res.headers.get('X-RateLimit-Reset-After'));
      if(res.headers.get('X-RateLimit-Remaining')==='0'&&reset>0)this.cooldown.set(bucket,reached+Math.ceil(reset*1000));
      if(res.status!==429){
        if(!res.ok){
          const body=(await readInteractionBody(res,8192))??'';
          this.refused(stage,family,guild,res,body);
          if(own&&res.status===404){
            let code:unknown;try{code=JSON.parse(body)?.code;}catch{/* An ambiguous 404 is held. */}
            if(family==='member'&&code===10007||family==='ban'&&code===10026){own.recovered=true;this.observed=own;}
          }
          throw new DiscordError(res.status,body);
        }
        const raw=await readInteractionBody(res,2*1024*1024);
        if(raw===null)throw Error('historical_read_body');
        const value=JSON.parse(raw) as T;
        if(family==='permission'){
          const bits=(value as {permissions?:unknown}|null)?.permissions;
          const valid=typeof bits==='string'&&/^\d{1,25}$/.test(bits);
          if(!valid||(BigInt(bits as string)&12n)===0n)this.authority={stage,family,server:guild===ASMONGOLD_ID?'asmongold':'forever',
            cause:valid?'actor_permission_missing':'actor_permission_invalid',status:0,code:0};
        }
        if(own){own.recovered=true;this.observed=own;}
        return value;
      }
      this.delayed++;
      const text=await readInteractionBody(res,8192);let info:{retry_after?:unknown;global?:unknown}={};
      try{info=JSON.parse(text??'')??{};}catch{/* A malformed body can still carry an authoritative header. */}
      const ms=Math.ceil(1000*(Math.max(seconds(res.headers.get('Retry-After')),seconds(info.retry_after),reset)||60));
      const earliest=reached+ms;
      this.cooldown.set(bucket,Math.max(earliest,this.cooldown.get(bucket)??0));
      if(info.global===true||res.headers.get('X-RateLimit-Global')==='true')this.globalUntil=Math.max(this.globalUntil,earliest);
      own={stage,family,status:429,retries:attempt,until:Math.ceil(earliest/1000),recovered:false};
      this.observed=own;
      if(attempt>=3||this.retries>=12||earliest>=this.deadline)throw new HistoricalWait336(own.until);
      this.retries++;own.retries++;
    }
  }
}
