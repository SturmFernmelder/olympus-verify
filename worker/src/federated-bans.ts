/** Two fixed guilds. A ban list identifies a difference, never a fresh moderation event.
 * Automatic copies consume original Discord audit events only. Unbans always pause the account. */
import {API, credentialFetch, DISCORD_BOT_USER_AGENT, DiscordError, readInteractionBody, reply, rest} from './discord';
import {officerRoles,staffChannel,staffRoles,type Env} from './env';
import {ASMONGOLD_ID as A, OLYMPUS_FOREVER_ID as O, VERIFY_APP_ID, holdsForeverQuarantine338, quarantineMessage338, validForeverInstall} from './forever-discord';
import {SCHEDULED_CAPS} from './scheduled-budget';
import {now} from './db';
import {sign,unb64u} from './site-core';
import {discordCommandOwner225} from './discord-command-owner225';
import {retainedAppeal334} from './federated-ban-appeals334';
import {HistoricalWait336,type HistoricalReads336,type HistoricalGet336} from './federated-ban-reads336';

type Guild=typeof A|typeof O;
type Event={id:string;action_type:22|23;target_id:string;user_id:string|null;reason?:string|null};
type State={mode:'paused'|'attempted'|'mirrored'|'independent'|'released'; origin:Guild; event:string;
 prior?:Guild; note?:string; resumeAfter?:string; evidence?:'audit'|'reviewed'; copyOrigin?:Guild; copyEvent?:string; historical?:string};
type Ban={user:{id:string};reason?:string|null};
const PREFIX='federation330:', ID=/^[1-9][0-9]{0,19}$/, PAGE=12;
const other=(g:Guild):Guild=>g===A?O:A;
const guildName=(g:Guild)=>g===A?'Asmongold':'Olympus Forever';
const numeric=(a:string,b:string)=>BigInt(a)<BigInt(b)?-1:BigInt(a)>BigInt(b)?1:0;
const validId=(x:unknown):x is string=>typeof x==='string'&&x===x.trim()&&ID.test(x)&&BigInt(x)<=18446744073709551615n;
function quotedReason(s:unknown,max:number){
 const value=typeof s==='string'?s.replace(/[\p{Cc}\p{Cf}]/gu,' ').trim():'';
 if(!value)return 'No reason recorded.';
 if(value.length<=max)return value;
 return value.slice(0,max-1).replace(/[\uD800-\uDBFF]$/,'')+'…';
}
class Held extends Error {}
export class HistoricalAuthority334 extends Error {
 constructor(readonly guild:Guild,readonly cause:'bot_permission_missing'|'bot_quarantined'='bot_permission_missing'){super(cause);}
}
const held=():never=>{throw new Held('Discord could not establish both servers’ current moderation state. No automatic retry was authorized for an uncertain ban.');};
async function get<T>(env:Env,path:string):Promise<T>{return rest<T>(env,'GET',path,undefined,1);}
async function readBan(env:Env,g:Guild,id:string,read:HistoricalGet336=get):Promise<Ban|null>{
 try{const ban=await read<Ban>(env,`/guilds/${g}/bans/${id}`); if(ban?.user?.id!==id)return held();return ban;}
 catch(e){if(e instanceof DiscordError&&e.status===404){try{if(JSON.parse(e.body).code===10026)return null;}catch{/* absence needs Discord's Unknown Ban */}}throw e;}
}
async function page(env:Env,g:Guild,after:string){
 const rows=await get<Ban[]>(env,`/guilds/${g}/bans?limit=${PAGE}${after==='0'?'':'&after='+after}`);
 if(!Array.isArray(rows)||rows.length>PAGE)return held();
 let prev=after;
 for(const r of rows){if(!validId(r?.user?.id)||numeric(r.user.id,prev)<=0)return held();prev=r.user.id;}
 return rows.map(r=>r.user.id);
}
/** Clip both sorted pages at their common watermark. A full page on only one side
 * must never turn unread rows from its next page into apparent differences. */
export async function compareBanPage(env:Env,after:string){
 if(!validForeverInstall(env)||after!=='0'&&!validId(after))return held();
 const [a,o]=await Promise.all([page(env,A,after),page(env,O,after)]);
 // Only an empty provider page proves exhaustion. A short page still advances
 // through its last ID. Clip to the earlier nonempty frontier on either side.
 const stops=[a,o].filter(x=>x.length>0).map(x=>x[x.length-1]!).sort(numeric);
 const end=stops[0];const before=(x:string)=>!end||numeric(x,end)<=0;
 return {onlyAsmongold:a.filter(x=>before(x)&&!o.includes(x)),onlyForever:o.filter(x=>before(x)&&!a.includes(x)),
  both:a.filter(x=>before(x)&&o.includes(x)),next:end??null};
}
const stateKey=async(env:Env,id:string)=>{
 if(!validId(id))return held();
 return PREFIX+'case:'+await sign(env.COOKIE_SECRET,'federated-ban-case-v1',id);
};
async function state(env:Env,key:string):Promise<{raw:string|null;data:State|null}>{
 const row=await env.DB.prepare('SELECT value FROM site_settings WHERE key=?1').bind(key).first<{value:string}>();
 if(!row)return {raw:null,data:null};const data=JSON.parse(row.value) as State;
 if(!data||!['paused','attempted','mirrored','independent','released'].includes(data.mode)||![A,O].includes(data.origin)||!validId(data.event))return held();
 return {raw:row.value,data};
}
async function record(env:Env,key:string,prior:string|null,data:State){
 const next=JSON.stringify(data);
 const query=prior===null?env.DB.prepare('INSERT OR IGNORE INTO site_settings(key,value,updated_at) VALUES(?1,?2,unixepoch())').bind(key,next)
 :env.DB.prepare('UPDATE site_settings SET value=?2,updated_at=unixepoch() WHERE key=?1 AND value=?3').bind(key,next,prior);
 if((await query.run()).meta.changes!==1)return held();
 return next;
}
export async function hasFederatedBanAccess(env:Env,actor:string,read:HistoricalGet336=get){
 if(!validForeverInstall(env)||!validId(actor))return false;
 const permissions=await Promise.all([A,O].map(g=>read<{permissions:string}>(env,`/guilds/${g}/permissions/member/${actor}`)));
 return permissions.every(p=>typeof p?.permissions==='string'&&/^\d{1,25}$/.test(p.permissions)&&(BigInt(p.permissions)&12n)!==0n);
}
type RankedRole={id:string;position:number;permissions:string};
async function memberRoles(env:Env,guild:Guild,id:string,moderator=false,read:HistoricalGet336=get):Promise<string[]|null>{
 try{
   const m=await read<{user:{id:string};roles:string[];pending?:boolean}>(env,'/guilds/'+guild+'/members/'+id);
   if(m?.user?.id!==id||moderator&&m.pending===true||!Array.isArray(m.roles)||m.roles.length>250||!m.roles.every(validId)||
     new Set(m.roles).size!==m.roles.length||m.roles.includes(guild))return held();
   return m.roles;
 }catch(error){
   if(error instanceof DiscordError&&error.status===404){
     try{if(JSON.parse(error.body)?.code===10007)return null;}catch{/* only Unknown Member establishes absence */}
   }
   throw error;
 }
}
/** A cross-server copy uses the Forever installation in both directions. */
export async function requireUnrestrictedForever338(env:Env,read:HistoricalGet336=get){
 const roles=await memberRoles(env,O,VERIFY_APP_ID,true,read);
 if(!roles)throw new HistoricalAuthority334(O);
 if(holdsForeverQuarantine338(roles))throw new HistoricalAuthority334(O,'bot_quarantined');
}
/** Attended moderation uses the moderator's own destination hierarchy. An
 * administrator also needs to outrank the member. Only a guild owner bypasses
 * the role comparison. Older role IDs rank higher on the same raw position. */
async function mayBanHere(env:Env,guild:Guild,actor:string,subject:string,includeBot=false,read:HistoricalGet336=get,subjectBarrier?:()=>void):Promise<boolean>{
 if(actor===subject||includeBot&&subject===VERIFY_APP_ID)return false;
 const [g,moderator,target,bot]=await Promise.all([
   read<{id:string;owner_id:string;roles:RankedRole[]}>(env,'/guilds/'+guild),
   memberRoles(env,guild,actor,true,read),memberRoles(env,guild,subject,false,read),includeBot?memberRoles(env,guild,VERIFY_APP_ID,true,read):null]);
 if(includeBot){
   if(guild===O&&bot&&holdsForeverQuarantine338(bot))throw new HistoricalAuthority334(O,'bot_quarantined');
   if(guild===A)await requireUnrestrictedForever338(env,read);
 }
 if(!g||g.id!==guild||!validId(g.owner_id)||moderator===null||g.owner_id===subject)return false;
 if(g.owner_id===actor&&!includeBot)return true;
 if(!Array.isArray(g.roles)||g.roles.length>250||!g.roles.every(r=>r&&validId(r.id)&&Number.isSafeInteger(r.position)&&r.position>=0&&
   typeof r.permissions==='string'&&/^(0|[1-9]\d{0,19})$/.test(r.permissions)))return false;
 const roles=new Map(g.roles.map(r=>[r.id,r]));
 if(roles.size!==g.roles.length||roles.get(guild)?.position!==0||[...moderator,...(target??[]),...(bot??[])].some(id=>!roles.has(id)))return false;
 const permits=(ids:string[])=>[guild,...ids].some(id=>(BigInt(roles.get(id)!.permissions)&12n)!==0n);
 if(includeBot&&(!bot||!permits(bot)))throw new HistoricalAuthority334(guild);
 if(g.owner_id!==actor&&!permits(moderator))return false;
 if(target===null)return true;
 const higher=(a:RankedRole,b:RankedRole)=>{
   if(a.id===b.id||a.id===guild)return false;
   return b.id===guild||a.position>b.position||(a.position===b.position&&numeric(a.id,b.id)<0);
 };
 const top=(ids:string[])=>ids.reduce((highest,id)=>higher(roles.get(id)!,highest)?roles.get(id)!:highest,roles.get(guild)!);
 const allowed=(g.owner_id===actor||higher(top(moderator),top(target)))&&(!includeBot||!!bot&&higher(top(bot),top(target)));
 if(!allowed)subjectBarrier?.();
 return allowed;
}
// The staff notification carries no account, reason, or moderator identity. A
// signed interaction resolves the audit reference only after checking Ban Members
// in both guilds. Never fall back to an unverified/public channel or a DM.
type Alert={guild:Guild,type:22|23,event:string};
async function queueAlert(env:Env,guild:Guild,e:Event){
 const value:Alert={guild,type:e.action_type,event:e.id};
 await env.DB.prepare('INSERT OR IGNORE INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())')
   .bind(PREFIX+'notice:'+e.id,JSON.stringify(value)).run();
}
async function deliverAlert(env:Env){
 const pending=await env.DB.prepare('SELECT key,value FROM site_settings WHERE key GLOB ? ORDER BY updated_at,key LIMIT 1')
   .bind(PREFIX+'notice:*').first<{key:string;value:string}>();
 if(!pending)return;
 const n=JSON.parse(pending.value) as Alert;
 if(![A,O].includes(n.guild)||![22,23].includes(n.type)||!validId(n.event)||pending.key!==PREFIX+'notice:'+n.event)return held();
 const channel=staffChannel(env);
 if(channel!=='1554266499039105075')return;
 const c=await get<{id:string;guild_id:string;type:number;permission_overwrites:{id:string;type:number;allow:string;deny:string}[]}>(env,'/channels/'+channel);
 const staff=[...staffRoles(env),...officerRoles(env)],view=1024n;
 if(c?.id!==channel||c.guild_id!==A||c.type!==0||!Array.isArray(c.permission_overwrites))return;
 const entries=c.permission_overwrites;
 if(!entries.every(e=>e&&validId(e.id)&&(e.type===0||e.type===1)&&/^\d+$/.test(e.allow)&&/^\d+$/.test(e.deny))||
   !entries.some(e=>e.type===0&&e.id===A&&(BigInt(e.deny)&view)!==0n)||
   entries.some(e=>(BigInt(e.allow)&view)!==0n&&!(e.type===1?e.id===VERIFY_APP_ID:staff.includes(e.id))))return;
 const payload={content:n.type===23?guildName(n.guild)+' removed a ban. Automatic cross-banning is paused for the affected account pending moderator review.'
   :'A current ban overlaps an existing ban in the other server. Review the original reasons before deciding an appeal.',
   nonce:n.event,enforce_nonce:true,allowed_mentions:{parse:[]},
   components:[row(button('Review both servers privately','alert:'+n.guild+':'+n.type+':'+n.event))]};
 const delivered=await rest<{id:string;channel_id:string}>(env,'POST','/channels/'+channel+'/messages',payload,1);
 if(validId(delivered?.id)&&delivered.channel_id===channel)await env.DB.prepare('DELETE FROM site_settings WHERE key=? AND value=?')
   .bind(pending.key,pending.value).run();
}
async function auditEvents(env:Env,g:Guild,type:22|23,after?:string,read:HistoricalGet336=get){
 const out=await read<{audit_log_entries:Event[]}>(env,`/guilds/${g}/audit-logs?action_type=${type}&limit=${after?10:100}${after?'&after='+after:''}`);
 if(!Array.isArray(out?.audit_log_entries)||out.audit_log_entries.length>(after?10:100))return held();
 const events=[...out.audit_log_entries].sort((a,b)=>numeric(a.id,b.id));
 let prev=after??'0';for(const e of events){if(!validId(e.id)||!validId(e.target_id)||e.action_type!==type||e.user_id!==null&&!validId(e.user_id)||numeric(e.id,prev)<=0)return held();prev=e.id;}
 return events;
}
const copyReason=(origin:Guild,event:string,kind:'audit'|'reviewed')=>'Olympus cross-ban from '+guildName(origin)+' ('+origin+'), '+(kind==='audit'?'record ':'moderator-reviewed current ban ')+event+'. See the original server audit log.';
async function copy(env:Env,id:string,from:Guild,event:string,key:string,prior:string|null,evidence:'audit'|'reviewed',admit:()=>Promise<boolean>,expectedReason:string|null,operator?:string){
 const target=other(from),source=await readBan(env,from,id);
 if(!source||(source.reason??null)!==expectedReason||await readBan(env,target,id))return false;
 if(!await admit())return held();
 await requireUnrestrictedForever338(env);
 if(operator&&!await mayBanHere(env,target,operator,id))return false;
 const old:State|null=prior?JSON.parse(prior):null;
 const details={origin:from,event,evidence,copyOrigin:from,copyEvent:event,resumeAfter:old?.resumeAfter};
 const claim=await record(env,key,prior,{mode:'attempted',...details});
 const release=()=>prior===null?env.DB.prepare('DELETE FROM site_settings WHERE key=? AND value=?').bind(key,claim).run():
   env.DB.prepare('UPDATE site_settings SET value=?,updated_at=unixepoch() WHERE key=? AND value=?').bind(prior,key,claim).run();
 // On timeout/crash the attempt stays held. An observed existing ban is never overwritten.
 const original=await readBan(env,from,id);
 if(!original||original.reason!==source.reason||await readBan(env,target,id)||!await admit()||(await state(env,key)).raw!==claim)return false;
 if(operator){
   let allowed=false;
   try{allowed=await mayBanHere(env,target,operator,id);}finally{
     if(!allowed){
       // No PUT has been submitted. Roll back only this claim if it still
       // owns the row. A concurrent appeal or new moderator decision wins.
       await release();
     }
   }
   if(!allowed||(await state(env,key)).raw!==claim)return false;
 }
 try{await requireUnrestrictedForever338(env);}catch(error){
   // The provider has received no write. Preserve any concurrent moderation decision.
   await release();throw error;
 }
 if((await state(env,key)).raw!==claim)return false;
 const why=copyReason(from,event,evidence);
 const response=await credentialFetch(API+`/guilds/${target}/bans/${id}`,{method:'PUT',headers:{Authorization:'Bot '+env.DISCORD_BOT_TOKEN,'User-Agent':DISCORD_BOT_USER_AGENT,
 'Content-Type':'application/json','X-Audit-Log-Reason':encodeURIComponent(why)},body:JSON.stringify({delete_message_seconds:0})});
 await response.body?.cancel();
 if(response.status!==204||(await readBan(env,target,id))?.reason!==why)return false;
 await record(env,key,claim,{mode:'mirrored',...details});return true;
}
function originKind(env:Env,g:Guild,e:Event,s:State|null){
 if(e.user_id===null)return 'unknown';
 if(e.user_id!==env.DISCORD_APP_ID||!e.reason?.startsWith('Olympus cross-ban from '))return 'original';
 if(s?.copyOrigin===other(g)&&s.copyEvent&&e.reason===copyReason(s.copyOrigin,s.copyEvent,s.evidence??'audit'))return 'copy';
 return 'unknown';
}

export type HistoricalOutcome334='confirmed'|'already'|'sourceChanged'|'protected'|'appeal'|'uncertain'|'refused';
export type HistoricalDecision334={outcome:HistoricalOutcome334}|{waitUntil:number}|{halt:'authority'|'capture'|'lease'};
export function retryDelay334(body:string,header?:string|null):number{
 let delay=0;
 if(header&&/^\d{1,9}(?:\.\d+)?$/.test(header))delay=Number(header);
 try{const n=JSON.parse(body)?.retry_after;if(typeof n==='number'&&Number.isFinite(n)&&n>0)delay=Math.max(delay,n);}catch{/* optional body */}
 return Math.ceil(Date.now()/1000+Math.max(1,delay||60));
}
async function openAppeals334(env:Env,read:HistoricalGet336=get,readOnly=false):Promise<boolean>{
 const c=readOnly?await readCursors337(env):await cursors(env);
 const rows=await Promise.all(([A,O] as const).map(g=>auditEvents(env,g,23,c.values[g+'-23'],read)));
 return rows.some(r=>r.length>0);
}
/** Checks the real read routes for an already-authenticated paused receipt.
 * Merely observes its current row; no case reservation, notice, audit cursor initialization or provider write. */
export async function probeHistoricalCase337(env:Env,actor:string,entry:{id:string;from:Guild},reads:HistoricalReads336){
 const candidate=reads.at('candidate'),admission=reads.at('admission'),otherGuild=other(entry.from);
 const source=await readBan(env,entry.from,entry.id,candidate),destination=await readBan(env,otherGuild,entry.id,candidate);
 const higher=await mayBanHere(env,otherGuild,actor,entry.id,true,admission);
 const pendingAppeals=await openAppeals334(env,admission,true);
 return !source?'The original source ban is absent.':destination?'The destination already has a ban.':!higher?'Destination hierarchy protects the current subject.':
   pendingAppeals?'The forward unban queue has pending events.':'Current read checks passed.';
}
/** An individual historical copy is an explicit new decision against a frozen,
 * owner-reviewed current ban. It never fabricates a historical Discord audit ID.
 * A proved 429 or failure before dispatch can release a reservation for retry. */
export async function copyHistoricalCase334(env:Env,operator:string,id:string,from:Guild,job:string,receipt:string,
  current:(caseKey?:string,caseClaim?:string)=>Promise<boolean>,leaseCurrent:()=>boolean,reads:HistoricalReads336):Promise<HistoricalDecision334>{
 if(!discordCommandOwner225(env,operator,A)||!validForeverInstall(env)||env.FEDERATED_BANS_ENABLED!=='true'||!validId(id)||![A,O].includes(from)||
    !/^[a-f0-9]{32}$/.test(job)||!/^[A-Za-z0-9_-]{16}$/.test(receipt))return {halt:'capture'};
 const target=other(from),key=await stateKey(env,id),prev=await state(env,key);
 const mac=unb64u(await sign(env.COOKIE_SECRET,'federation/historical-case-334',[job,from,id].join('|')));
 const event=String(new DataView(mac.buffer,mac.byteOffset).getBigUint64(0)||1n);
 const why=copyReason(from,event,'reviewed');
 if(!await current())return {halt:'lease'};
 const candidate=reads.at('candidate'),readback=reads.at('readback');
 const appeal=await retainedAppeal334(env,job,id);
 if(appeal){
   // Keep the appeal in the ordinary moderation case after the temporary
   // cohort is purged. An existing moderator decision retains its provenance.
   if(!prev.data)await record(env,key,null,{mode:'paused',origin:from,event:appeal.event,prior:appeal.guild,note:'unban'});
   return {outcome:'appeal'};
 }
 if(prev.data){
   if(prev.data.mode==='paused'||prev.data.mode==='released'||prev.data.mode==='independent')return {outcome:'appeal'};
   if(prev.data.historical!==receipt||prev.data.copyOrigin!==from||prev.data.copyEvent!==event)
    return {outcome:prev.data.mode==='attempted'?'uncertain':await readBan(env,target,id,readback)?'already':'appeal'};
   // Resume after an isolate ended between Discord's answer and the job cursor.
   // An absent/no-longer-matching ban can be an appeal. Never send another PUT.
   const observed=await readBan(env,target,id,readback);
   if(!observed||observed.reason!==why)return {outcome:'uncertain'};
   if(prev.data.mode==='attempted')await record(env,key,prev.raw,{...prev.data,mode:'mirrored'});
   return {outcome:'confirmed'};
 }
 const first=await readBan(env,from,id,candidate);
 if(!first||first.reason?.startsWith('Olympus cross-ban from '))return {outcome:'sourceChanged'};
 if(await readBan(env,target,id,candidate))return {outcome:'already'};
 const details:State={mode:'attempted',origin:from,event,evidence:'reviewed',copyOrigin:from,copyEvent:event,historical:receipt};
 const claim=await record(env,key,null,details);
 const release=()=>env.DB.prepare('DELETE FROM site_settings WHERE key=?1 AND value=?2').bind(key,claim).run();
 let dispatched=false,acknowledged=false,expiredBeforeDispatch=false;
 try{
   const proof=reads.admission();
   for(let pass=1;;pass++){
     proof.begin();
     const outranks=await mayBanHere(env,target,operator,id,true,proof.read);
     const [original,existing]=await Promise.all([readBan(env,from,id,proof.read),readBan(env,target,id,proof.read)]);
     const authorized=await hasFederatedBanAccess(env,operator,proof.read);
     const appeals=await openAppeals334(env,proof.read);
     await requireUnrestrictedForever338(env,proof.refresh);
     let stopped:HistoricalDecision334|undefined;
     if(!authorized)stopped={halt:'authority'};else if(!outranks)stopped={outcome:'protected'};
     else if(appeals)stopped={waitUntil:now()+15};else if(!original||(original.reason??null)!==(first.reason??null))stopped={outcome:'sourceChanged'};
     else if(existing)stopped={outcome:'already'};
     if(stopped){await release();return stopped;}
     if(proof.fresh())break;
     if(pass===3){await release();return {waitUntil:now()+2};}
   }
   if(!await current(key,claim)){
     await release();return await current()?{outcome:'appeal'}:{halt:'lease'};
   }
   const response=await credentialFetch(API+`/guilds/${target}/bans/${id}`,{method:'PUT',headers:{Authorization:'Bot '+env.DISCORD_BOT_TOKEN,'User-Agent':DISCORD_BOT_USER_AGENT,
    'Content-Type':'application/json','X-Audit-Log-Reason':encodeURIComponent(why)},body:JSON.stringify({delete_message_seconds:0})},()=>{
      if(!leaseCurrent()||!reads.permitted()){expiredBeforeDispatch=true;throw Error('historical_lease_expired');}
      dispatched=true;
    });
   if(response.status===429){
     const body=await readInteractionBody(response,4096).catch(()=>null);
     const until=retryDelay334(body??'',response.headers.get('Retry-After'));
     reads.writeLimited(until);await release();return {waitUntil:until};
   }
   if(response.status===401||response.status===403){
     reads.refused('write','ban_write',target,response,(await readInteractionBody(response,4096).catch(()=>null))??'');
     const denial=reads.authority;
     // Missing Permissions can describe the bot, the guild or one member.
     // Only count an individual disposition when newly read hierarchy proves
     // that this member outranks a still-authorized moderator or bot.
     let protectedSubject=false;
     if(response.status===403&&denial?.code===50013&&reads.permitted()){
       try{
         const proof=reads.admission();proof.begin();
         if(await hasFederatedBanAccess(env,operator,proof.read)){
           let specific=false;
           await mayBanHere(env,target,operator,id,true,proof.read,()=>{specific=true;});
           protectedSubject=specific&&!await openAppeals334(env,proof.read,true)&&proof.fresh()&&await current(key,claim)&&reads.permitted();
         }
       }catch{/* A denied or incomplete read leaves the cohort paused. */}
       reads.authority=denial;
     }
     await release();return protectedSubject?{outcome:'protected'}:{halt:'authority'};
   }
   await response.body?.cancel();
   if(response.status===400){await release();return {outcome:'refused'};}
   if(response.status!==204)return {outcome:'uncertain'};
   acknowledged=true;
   if((await readBan(env,target,id,readback))?.reason!==why)return {outcome:'uncertain'};
   await record(env,key,claim,{...details,mode:'mirrored'});return {outcome:'confirmed'};
 }catch(error){
   if(acknowledged){
     // Discord accepted this PUT. Keep its claim and resume only the GET.
     if(error instanceof DiscordError&&(error.status===401||error.status===403))return {halt:'authority'};
     return {waitUntil:error instanceof HistoricalWait336?error.until:now()+60};
   }
   if(dispatched)return {outcome:'uncertain'};
   await release();if(expiredBeforeDispatch)return {halt:'lease'};throw error;
 }
}
type OriginalAuditRef={guild:Guild;event:string};
function storedOriginalRefs(s:State|null):OriginalAuditRef[]{
 if(!s)return [];
 const refs:OriginalAuditRef[]=[];
 const add=(guild:Guild|undefined,event:string|undefined)=>{
   if(guild&&(guild===A||guild===O)&&validId(event)&&!refs.some(r=>r.guild===guild&&r.event===event))refs.push({guild,event});
 };
 // A current-ban-only manual copy has a local decision timestamp, never an
 // original Discord audit entry. An unban event is likewise not a ban reason.
 if(s.evidence==='audit')add(s.copyOrigin,s.copyEvent);
 if(s.mode==='independent'||((s.mode==='attempted'||s.mode==='mirrored')&&s.evidence==='audit'))add(s.origin,s.event);
 return refs;
}
async function storedEvent(env:Env,id:string,ref:OriginalAuditRef,type:22|23):Promise<Event|null>{
 // Discord exposes an audit list instead of Get Audit Entry. An exclusive
 // cursor one above the original ID must return that exact entry first.
 const n=BigInt(ref.event),cursor=n===18446744073709551615n?'after='+String(n-1n):'before='+String(n+1n);
 try{
   const data=await get<{guild_id?:string;audit_log_entries:(Event&{guild_id?:string})[]}>(env,'/guilds/'+ref.guild+
     '/audit-logs?action_type='+type+'&limit=1&'+cursor);
   if(!data||(data.guild_id!==undefined&&data.guild_id!==ref.guild)||!Array.isArray(data.audit_log_entries)||data.audit_log_entries.length!==1)return null;
   const e=data.audit_log_entries[0];
   if(!e||e.id!==ref.event||e.action_type!==type||e.target_id!==id||(e.user_id!==null&&!validId(e.user_id))||
     (e.guild_id!==undefined&&e.guild_id!==ref.guild)||(e.reason!=null&&typeof e.reason!=='string'))return null;
   return {id:e.id,target_id:id,action_type:type,user_id:e.user_id,reason:e.reason??null};
 }catch{return null;}
}
async function consume(env:Env,g:Guild,e:Event){
 const id=e.target_id,key=await stateKey(env,id),s=await state(env,key);
 if(e.action_type===23){
   if(s.data?.resumeAfter&&numeric(e.id,s.data.resumeAfter)<=0)return;
   await queueAlert(env,g,e);
   if(s.data?.mode==='paused'&&numeric(e.id,s.data.event)<=0)return;
   await record(env,key,s.raw,{...s.data,mode:'paused',origin:s.data?.origin??g,event:e.id,prior:g,note:'unban'});return;
 }
 if(originKind(env,g,e,s.data)!=='original'||s.data?.mode==='paused'||s.data?.mode==='attempted'||
   s.data?.resumeAfter&&numeric(e.id,s.data.resumeAfter)<=0||!await readBan(env,g,id))return;
 // The bot can also have independently banned through another workflow. Its own
 // exact audit reason distinguishes mirror effects from independent sanctions.
 if(await readBan(env,other(g),id)){
  // The committed source event can be observed again after a cursor race.
  if(s.data?.copyOrigin===g&&s.data?.copyEvent===e.id)return;
  await queueAlert(env,g,e);
  if(s.data?.mode==='independent')return;
  await record(env,key,s.raw,{...s.data,mode:'independent',origin:g,event:e.id,note:'overlap_order_unconfirmed'});return;
 }
 if(s.data?.mode==='mirrored'||s.data?.mode==='independent'){
  await record(env,key,s.raw,{...s.data,mode:'paused',origin:s.data.origin,event:e.id,prior:g,note:'conflicting_history'});return;
 }
 if(!e.user_id)return; // Discord has not confirmed the originator
 await copy(env,id,g,e.id,key,s.raw,'audit',async()=>{
   // Check for in-flight appeals newer than the cursor read before this pass.
   const c=await cursors(env);
   for(const side of [A,O] as const){
     const removals=await auditEvents(env,side,23,c.values[side+'-23']);
     if(removals.length)return false;
   }
   return true;
 },e.reason??null);
}
const startCursor=()=>String(BigInt(Date.now()-1420070400000)*4194304n);
type Cursors=Record<string,string>;
async function cursors(env:Env,unbanFloor?:string){
 const name=PREFIX+'audit-cursors',seed=startCursor(),identity=await stateKey(env,VERIFY_APP_ID);
 const initial:Cursors={identity};for(const g of [A,O])for(const type of [22,23])initial[g+'-'+type]=type===23&&unbanFloor?unbanFloor:seed;
 await env.DB.prepare('INSERT OR IGNORE INTO site_settings(key,value,updated_at) VALUES(?1,?2,unixepoch())').bind(name,JSON.stringify(initial)).run();
 return readCursors337(env,identity);
}
async function readCursors337(env:Env,identity?:string){
 const name=PREFIX+'audit-cursors';
 identity??=await stateKey(env,VERIFY_APP_ID);
 const row=await env.DB.prepare('SELECT value,updated_at FROM site_settings WHERE key=?1').bind(name).first<{value:string;updated_at:number}>();
 if(!row||row.updated_at<now()-44*86400)return held();
 const values=JSON.parse(row.value) as Cursors;if(values.identity!==identity)return held();
 return {name,raw:row.value,values};
}
/** Existing forward cursors are immutable here. For a new installation,
 * cover the entire interval between the retained appeal scan and activation. */
export async function ensureHistoricalUnbanCursor336(env:Env,finished:number,beforeFirstScan=false){
 if(beforeFirstScan){await cursors(env);return;}
 if(!Number.isSafeInteger(finished)||finished*1000<1420070401000||finished>now()+1)return held();
 if(finished<now()-44*86400){
   const existing=await env.DB.prepare('SELECT 1 FROM site_settings WHERE key=?1').bind(PREFIX+'audit-cursors').first();
   if(!existing)return held();
 }
 await cursors(env,String((BigInt(finished*1000-1420070400000)*4194304n)-1n));
}
export async function syncFederatedBans(env:Env){
 if(env.FEDERATED_BANS_ENABLED!=='true'||!validForeverInstall(env))return false;
 const c=await cursors(env);
 // Drain every unban backlog in BOTH guilds before processing new bans.
 const results=await Promise.all(([A,O] as const).flatMap(g=>([23,22] as const).map(async type=>{
   const k=g+'-'+type,after=c.values[k];if(!validId(after))return held();
   return {g,k,type,events:await auditEvents(env,g,type,after)};
 })));
 const removals=results.filter(q=>q.type===23);
 const eligible=removals.some(q=>q.events.length)?removals:results;
 for(const q of eligible.filter(x=>x.type===23)){for(const e of q.events){await consume(env,q.g,e);c.values[q.k]=e.id;}}
 const additions=eligible.filter(x=>x.type===22).flatMap(q=>q.events.map(e=>({q,e}))).sort((a,b)=>numeric(a.e.id,b.e.id));
 // A verified echo of this bot's audited copy needs no new moderation
 // work. Drain its bounded page so human decisions do not queue behind it.
 let processed=0,moderations=0;
 for(const {q,e} of additions){
   let echo=false;
   if(e.user_id===VERIFY_APP_ID&&e.reason?.startsWith('Olympus cross-ban from ')){
     const existing=await state(env,await stateKey(env,e.target_id));
     echo=originKind(env,q.g,e,existing.data)==='copy';
   }
   if(!echo){
     if(moderations>=SCHEDULED_CAPS.foreverNewBans)break;
     await consume(env,q.g,e);moderations++;
   }
   c.values[q.k]=e.id;processed++;
 }
 const saved=await env.DB.prepare('UPDATE site_settings SET value=?1,updated_at=unixepoch() WHERE key=?2 AND value=?3').bind(JSON.stringify(c.values),c.name,c.raw).run();
 await deliverAlert(env);
 return saved.meta.changes===1&&(processed<additions.length||results.some(r=>r.events.length===10)||
   (removals.some(q=>q.events.length)&&results.some(q=>q.type===22&&q.events.length)));
}
const button=(label:string,action:string,style=2)=>({type:2,style,label,custom_id:'primeapp:bans:'+action});
const row=(...components:unknown[])=>({type:1,components});
export async function moderationPanel(env:Env,actor:string,action:string,values?:string[]){
 if(action.startsWith('historical:'))return (await import('./federated-historical334')).historicalPanel334(env,actor,action.slice('historical:'.length));
 if(action==='totals'||action.startsWith('totals:'))return (await import('./federated-ban-inventory')).inventoryPanel(env,actor,hasFederatedBanAccess,action);
 if(!await hasFederatedBanAccess(env,actor))return reply('Viewing or reviewing cross-server moderation requires Ban Members in both servers.');
 const list=/^page:(0|[1-9][0-9]{0,19})$/.exec(action);
 if(list){
  const {onlyAsmongold:a,onlyForever:o,both,next}=await compareBanPage(env,list[1]!);
  const controls:unknown[]=[];const all=[...a,...o,...both].sort(numeric);
  if(list[1]==='0')controls.push(row(button('Compare complete lists','totals'),...(discordCommandOwner225(env,actor,A)?[button('Historical catch-up','historical:status')]:[])));
  if(all.length)controls.push(row({type:3,custom_id:'primeapp:bans:select',placeholder:'Inspect ban origin or appeal',options:all.map(id=>({label:id,value:id,description:a.includes(id)?'Asmongold only':o.includes(id)?'Olympus Forever only':'Both servers'}))}));
  if(next)controls.push(row(button('Next page','page:'+next)));
  return reply(`**Current bans on this page**\nAsmongold only: ${a.length}\nOlympus Forever only: ${o.length}\nBoth: ${both.length}\n${next?'More accounts follow.':'End of both lists.'}`,{components:controls});
 }
 let sel=action==='select'&&values?.length===1?values[0]:undefined;
 const alert=/^alert:(\d{17,20}):(22|23):([1-9]\d{0,19})$/.exec(action);
 if(alert&&[A,O].includes(alert[1] as Guild)&&validId(alert[3])){
   const data=await get<{audit_log_entries:Event[]}>(env,'/guilds/'+alert[1]+'/audit-logs?action_type='+alert[2]+'&limit=1&before='+(BigInt(alert[3])+1n));
   const entry=data?.audit_log_entries?.[0];
   if(entry?.id!==alert[3]||entry.action_type!==Number(alert[2]))return reply('That Discord audit entry is no longer available. Open the current comparison to inspect the bans.');
   sel=entry.target_id;
 }
 const parsed=/^(copy|release):([1-9]\d{0,19}):([a-z0-9]{6,8}\.[A-Za-z0-9_-]{24})$/.exec(action),id=sel??parsed?.[2],act=parsed?.[1]??'view';
 if(!validId(id))return reply('Choose an account from the current comparison.');
 const key=await stateKey(env,id),s=await state(env,key),[a,o]=await Promise.all([readBan(env,A,id),readBan(env,O,id)]);
 const references=storedOriginalRefs(s.data);
 const prior=s.data?.prior;
 const unban=s.data?.note==='unban'&&(prior===A||prior===O)&&validId(s.data.event)?{guild:prior,event:s.data.event}:null;
 const inspect=async()=>{
   const recent=await Promise.all(([A,O] as const).flatMap(g=>([22,23] as const).map(async type=>({g,
     events:(await auditEvents(env,g,type)).filter(e=>e.target_id===id)}))));
   const pinned=await Promise.all(references.map(async r=>{
     const e=await storedEvent(env,id,r,22);
     return {ref:r,entry:e&&originKind(env,r.guild,e,s.data)==='original'?e:null};
   }));
   const unbanEntry=unban?await storedEvent(env,id,unban,23):null;
   return {recent,pinned,unbanEntry};
 };
 const observed=await inspect(),history=observed.recent,snapshot=JSON.stringify(observed);
 const events=history.flatMap(x=>x.events.map(e=>({g:x.g,e}))).sort((x,y)=>numeric(x.e.id,y.e.id));
 const originals=events.filter(({g,e})=>e.action_type===22&&originKind(env,g,e,s.data)==='original');
 const from=a&&!o?A:o&&!a?O:null;
 const latest=events.filter(x=>x.g===from).at(-1)?.e;
 const anchor=observed.pinned.find(p=>p.ref.guild===from&&p.ref.event===latest?.id);
 const sourceEvent=latest?.action_type===22&&from&&(!anchor||anchor.entry?.reason===(latest.reason??null))&&originKind(env,from,latest,s.data)==='original'&&latest.reason===(from===A?a:o)?.reason?latest:null;
 // Bind the confirmation to the exact moderator, action, on-screen live reasons,
 // observed audit window and case revision. No private reasons enter storage or IDs.
 const deadline=parsed?parseInt(parsed[3]!.split('.')[0]!,36):now()+600;
 const token=async(kind:string)=>deadline.toString(36)+'.'+(await sign(env.COOKIE_SECRET,'forever-review-v1',
   JSON.stringify([actor,id,kind,deadline,s.raw,a?.reason??null,!!a,o?.reason??null,!!o,snapshot]))).slice(0,24);
 if(parsed&&(deadline<now()||deadline>now()+600||parsed[3]!==await token(act)))return reply('The case or review has changed. Inspect the account again before confirming.');
 if(parsed){
   try{await requireUnrestrictedForever338(env);}catch(error){
     if(error instanceof HistoricalAuthority334&&error.cause==='bot_quarantined')return reply(quarantineMessage338);
     throw error;
   }
 }
 const frozen=async()=>deadline>=now()&&await hasFederatedBanAccess(env,actor)&&JSON.stringify(await inspect())===snapshot;
 if(act==='release'&&s.data&&(s.data.mode==='paused'||s.data.mode==='attempted')&&await frozen()){
  await requireUnrestrictedForever338(env);
  await record(env,key,s.raw,{...s.data,mode:'released',resumeAfter:startCursor()});
  return reply('The moderator released the pause for future original bans. Current bans were left as reviewed.');
 }
 if(act==='copy'&&from&&env.FEDERATED_BANS_ENABLED==='true'&&s.data?.mode!=='paused'&&s.data?.mode!=='attempted'){
  if(!await mayBanHere(env,other(from),actor,id))return reply('Your destination role cannot ban this account. Check the server owner and the member’s highest role.');
  const reference=sourceEvent?.id??startCursor();
  const ok=await copy(env,id,from,reference,key,s.raw,sourceEvent?'audit':'reviewed',frozen,(from===A?a:o)?.reason??null,actor);
  return reply(ok?'The reviewed ban was copied and read back in both servers.':'Check both current bans. A submitted attempt requires moderator review.');
 }
 const notes=[`Account ${id}. Asmongold: ${a?'banned':'clear'}. Olympus Forever: ${o?'banned':'clear'}.`];
 for(const [g,b] of [[A,a],[O,o]] as const)if(b){
   const copySource=s.data?.copyOrigin,copyEvent=s.data?.copyEvent;
   if(copySource&&copyEvent&&other(g)===copySource&&b.reason===copyReason(copySource,copyEvent,s.data?.evidence??'audit'))
     notes.push(guildName(g)+' records an Olympus copy from '+guildName(copySource)+'. Its Discord reason references that moderation decision.');
   else if(b.reason?.startsWith('Olympus cross-ban from '))
     notes.push(guildName(g)+' has copy-reference text with unconfirmed origin.');
   else notes.push(guildName(g)+' current ban reason: '+quotedReason(b.reason,180));
 }
 if(unban){
   if(observed.unbanEntry)notes.push(guildName(unban.guild)+' recorded the unban. Audit '+unban.event+'. Unban reason: '+quotedReason(observed.unbanEntry.reason,140));
   else notes.push('Olympus stored unban '+unban.event+' from '+guildName(unban.guild)+'. Its original Discord audit entry is unavailable.');
 }else for(const g of [A,O] as const){
   const e=events.filter(x=>x.g===g&&x.e.action_type===23).at(-1)?.e;
   if(e)notes.push(guildName(g)+' recorded an unban. Audit '+e.id+'.');
 }
 if(a&&o)notes.push('Both servers currently have bans. Current ban status alone cannot establish which decision came first.');
 const controls=[button('Back to comparison','page:0')];
 if(s.data?.mode==='paused'||s.data?.mode==='attempted'){
   notes.push('**Moderator review required.** Automatic copying remains paused until a moderator releases this case.');
   controls.push(button('Release pause for future bans','release:'+id+':'+await token('release')));
 }else if(from&&env.FEDERATED_BANS_ENABLED==='true'){
   if(!sourceEvent)notes.push('The original audit evidence could not be matched. Confirming copies the current ban as a new moderator decision.');
   if(await mayBanHere(env,other(from),actor,id))controls.push(button('Confirm copy to '+guildName(other(from)),'copy:'+id+':'+await token('copy'),4));
   else notes.push('Your destination role cannot ban this account. The server owner and members at or above your highest role are protected.');
 }
 const pinned=observed.pinned.flatMap(p=>p.entry?[{g:p.ref.guild,e:p.entry}]:[]);
 const additional=originals.filter(x=>!references.some(r=>r.guild===x.g&&x.e.id===r.event));
 const shown=[...pinned,...additional.slice(-(4-references.length))];
 for(const {g,e} of shown)notes.push(`Independent ban recorded by ${guildName(g)}. Audit ${e.id}. Original reason: ${quotedReason(e.reason,80)}`);
 for(const {ref,entry} of observed.pinned)if(!entry)notes.push(`Stored audit ${ref.event} in ${guildName(ref.guild)}: original reason unavailable.`);
 if(!shown.length)notes.push('Original moderator and chronology are unconfirmed in the available audit history.');
 notes.push('Open the server ban record for its full current reason. Audit IDs locate the full historical entries while Discord retains them.');
 const visible:string[]=[];
 for(const line of notes)if(visible.join('\n').length+line.length+1<=2000)visible.push(line);
 return reply(visible.join('\n'),{components:[row(...controls)]});
}
