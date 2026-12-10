// Synthetic Discord HTTP, genuine Workerd and D1. No provider credential or
// network is used; every outbound method, origin, guild and route is checked.
'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const path=require('node:path');
const {buildSync}=require('esbuild');
const {Miniflare,Log,LogLevel,convertV4MiniflareOptions}=require('miniflare');
const A='236932545793490944',F='1578862258392408185',owner='472099715253796864',app='1550176895671341076';
const moderator='900000000000000013',role='900000000000000023',staff='1554266499039105075';
const quarantine='1579159787281850475';
const prefix='fixture private reason ',id=n=>String(800000000000000000n+BigInt(n));
const order=(a,b)=>BigInt(a)<BigInt(b)?-1:BigInt(a)>BigInt(b)?1:0;
const workerRoot=path.resolve(__dirname,'..');
const bundle=(resolveDir,retention)=>buildSync({stdin:{resolveDir,contents:`
import {moderationPanel,syncFederatedBans} from './src/federated-bans';
import {handlePrimeInteraction} from './src/prime-discord';
import {prepareHistorical334,activateHistorical334,advanceHistorical334,statusHistorical334,historicalPanel334${retention?',expireAbandonedHistorical335':''}} from './src/federated-historical334';
let deferredWork;
export default {async fetch(req,env){
 const b=await req.json();
 if(b.op==='init'){
   await env.DB.prepare('CREATE TABLE IF NOT EXISTS site_settings (key TEXT PRIMARY KEY,value TEXT NOT NULL,updated_at INTEGER NOT NULL,updated_by TEXT)').run();
   await env.DB.prepare('DELETE FROM site_settings').run();
   return Response.json(true);
 }
 if(b.op==='inventory')return moderationPanel(env,b.actor,b.action);
 if(b.op==='case')return moderationPanel(env,b.actor,'select',[b.id]);
 if(b.op==='historicalUI')return historicalPanel334(env,b.actor,b.action);
 if(b.op==='routeProbe')return handlePrimeInteraction(env,{
   type:3,guild_id:env.GUILD_ID,channel_id:env.CHANNEL_MOD_ALERTS,token:'synthetic-probe',
   member:{user:{id:b.actor}},data:{custom_id:b.customId,component_type:2}
 },work=>{deferredWork=work;});
 if(b.op==='finishProbe'){const work=deferredWork;deferredWork=undefined;await work();return Response.json(true);}
 try{
  if(b.op==='expireAfterFinalRead'){
    const real=env.DB,clock=Date.now;let crossed=0;
    const scoped=new Proxy(real,{get(db,key){
      if(key!=='prepare'){const value=db[key];return typeof value==='function'?value.bind(db):value;}
      return sql=>{
        const stmt=db.prepare(sql);
        if(!sql.includes('key=?1 AND value=?2 AND EXISTS(SELECT 1 FROM site_settings WHERE key=?3 AND value=?4)'))return stmt;
        return {bind(...args){const bound=stmt.bind(...args);return {async first(){
          const result=await bound.first();
          if(result){crossed++;Date.now=()=>clock.call(Date)+121000;}
          return result;
        }};}};
      };
    }});
    try{return Response.json({status:await advanceHistorical334({...env,DB:scoped}),crossed});}
    finally{Date.now=clock;}
  }
  if(b.op==='auditTick'){await syncFederatedBans(env);return Response.json(true);}
  if(b.op==='prepare')return Response.json(await prepareHistorical334(env,b.actor,b.receipt));
  if(b.op==='activate')return Response.json(await activateHistorical334(env,b.actor,b.receipt,b.interaction));
  if(b.op==='tick')return Response.json(await advanceHistorical334(env));
  ${retention?"if(b.op==='expire'){await expireAbandonedHistorical335({...env,FEDERATED_BANS_ENABLED:b.disabled?'false':'true'});return Response.json(true);}":''}
  if(b.op==='status')return Response.json(await statusHistorical334(env,b.actor));
  return new Response(null,{status:404});
 }catch{return Response.json({refused:true},{status:409});}
}};`},bundle:true,platform:'browser',format:'esm',target:'es2022',external:['node:async_hooks'],write:false}).outputFiles[0].text;
let bans,events,auditSequence,denied,mode,targetRoles,shortPage,reads,puts,notices,edits;
function reset(){
 bans={[A]:new Map(),[F]:new Map()};events={[A]:[],[F]:[]};auditSequence=0n;
 denied=new Set();mode={};targetRoles={};shortPage=1000;reads=[];puts=[];notices=[];edits=[];
}
function audit(g,type,subject,user,reason){
 const eid=String((BigInt(Date.now()-1420070400000)<<22n)+ ++auditSequence);
 events[g].push({id:eid,action_type:type,target_id:subject,user_id:user,reason});return eid;
}
function sourceBan(g,subject,reason,withAudit=true){
 bans[g].set(subject,reason);
 if(withAudit)audit(g,22,subject,moderator,reason);
}
const script=bundle(workerRoot,true);
const options=script=>convertV4MiniflareOptions({name:'historical-ban-fixture',script,modules:true,d1Databases:['DB'],compatibilityDate:'2026-09-01',
 compatibilityFlags:['nodejs_compat'],cf:false,host:'127.0.0.1',port:0,log:new Log(LogLevel.NONE),logRequests:false,unsafeRegisterWorker:false,
 unsafeLocalExplorer:false,unsafeObservability:false,telemetry:{enabled:false},
 bindings:{GUILD_ID:A,SITE_GUILD_ID:A,DISCORD_APP_ID:app,DISCORD_BOT_TOKEN:'fixture',COOKIE_SECRET:'local historical fixture only',
  SITE_ADMINS:owner,ROLE_MODERATOR:role,CHANNEL_MOD_ALERTS:staff,FEDERATED_BANS_ENABLED:'true'},
 outboundService:async req=>{
   const u=new URL(req.url);assert.equal(u.origin,'https://discord.com');assert(u.pathname.startsWith('/api/v10/'));
   const [route,g,resource,subject,...tail]=u.pathname.slice(9).split('/');
   if(req.method==='GET')reads.push(u.pathname+u.search);
   if(route==='webhooks'){
     assert.equal(req.method,'PATCH');assert.equal(g,app);assert.equal(resource,'synthetic-probe');
     assert.equal(subject,'messages');assert.deepEqual(tail,['@original']);
     const edit=await req.json();assert(!JSON.stringify(edit).includes(prefix));edits.push(edit);
     return Response.json({id:id(99998)});
   }
   if(route==='channels'){
     assert.equal(g,staff);
     if(req.method==='GET')return Response.json({id:g,guild_id:A,type:0,permission_overwrites:[{id:A,type:0,allow:'0',deny:'1024'},{id:role,type:0,allow:'1024',deny:'0'}]});
     assert.equal(resource,'messages');assert.equal(req.method,'POST');
     const notice=await req.json();assert.deepEqual(notice.allowed_mentions,{parse:[]});assert(!JSON.stringify(notice).includes(prefix));notices.push(notice);
     return Response.json({id:id(99999),channel_id:g});
   }
   assert.equal(route,'guilds');assert([A,F].includes(g));
   if(mode.ua){
     mode.ua.push({method:req.method,path:u.pathname,valid:/^DiscordBot \(https:\/\/github\.com\/SturmFernmelder\/olympus-verify, [^\r\n,)]+\)$/.test(req.headers.get('User-Agent')||'')});
   }
   if(req.method==='GET'&&mode.authFault?.guild===g&&mode.authFault.resource===resource&&
      (mode.authFault.subject===undefined||mode.authFault.subject===subject)){
     const f=mode.authFault;
     if(f.type==='edge'||f.type==='html')return new Response('<html>'+prefix+'private gateway detail</html>',
       {status:f.status,headers:{'Content-Type':'text/html',...(f.type==='edge'?{'cf-mitigated':'challenge'}:{})}});
     return Response.json({code:f.code,message:prefix+'restricted provider detail'},{status:f.status});
   }
   if(req.method==='GET'&&mode.pace){
     const p=mode.pace,match=p.guild===g&&p.resource===resource&&(!p.subject||subject===p.subject)&&(!p.afterPut||puts.length);
     if(match){
       const at=Date.now();p.seen.push(at);
       if(p.left-->0){
         if(p.onLimit)p.onLimit();
         return Response.json({retry_after:p.body??0.035,global:p.global===true},{status:429,headers:{'Retry-After':p.header??'0.085'}});
       }
     }
   }
   if(resource==='permissions'){assert.equal(req.method,'GET');assert.equal(subject,'member');return Response.json({permissions:mode.invalidPermissions===g?{}:denied.has(g)?'0':'4'});}
   if(!resource){assert.equal(req.method,'GET');return Response.json({id:g,owner_id:mode.hierarchy?moderator:owner,
     roles:[{id:g,position:0,permissions:'0'},{id:role,position:5,permissions:'4'},...(mode.hierarchy?[{id:id(501),position:7,permissions:'0'},{id:id(502),position:9,permissions:'4'},{id:id(503),position:12,permissions:'0'}]:[])]});}
   if(resource==='roles'){assert.equal(req.method,'GET');return Response.json([{id:g,position:0,permissions:'0'},{id:role,position:5,permissions:'4'}]);}
   if(resource==='members'){
     if(g===F&&subject===app&&mode.quarantineAt&&++mode.quarantineReads>=mode.quarantineAt)
       return Response.json({user:{id:app,bot:true},roles:[role,quarantine]});
     assert.equal(req.method,'GET');if([owner,moderator,app].includes(subject))return Response.json({user:{id:subject},roles:subject===app&&mode.botWithoutBan===g?[]:subject===app&&mode.hierarchy?[id(502)]:[role]});
     return targetRoles[subject]?Response.json({user:{id:subject},roles:targetRoles[subject]}):Response.json({code:10007},{status:404});
   }
   if(resource==='audit-logs'){
     assert.equal(req.method,'GET');const p=u.searchParams,type=Number(p.get('action_type')),after=p.get('after'),before=p.get('before'),limit=Number(p.get('limit')??50);
     const selected=events[g].filter(e=>(!type||e.action_type===type)&&(!after||order(e.id,after)>0)&&(!before||order(e.id,before)<0)).sort((x,y)=>order(x.id,y.id)*(after?1:-1)).slice(0,limit);
     if(limit===1&&type===23&&before&&mode.wrongUnban){
       const wrong=mode.wrongUnban;
       if(wrong==='server')return Response.json({guild_id:g===A?F:A,audit_log_entries:selected});
       return Response.json({audit_log_entries:selected.map(e=>({...e,target_id:id(99888),reason:'OTHER ACCOUNT PRIVATE'}))});
     }
     return Response.json({audit_log_entries:selected});
   }
   assert.equal(resource,'bans');assert.equal(tail.length,0);
   if(req.method==='GET'){
     if(mode.read403===g)return Response.json({code:50013},{status:403});
     if(subject){
       if(mode.ambiguous404===subject)return Response.json({code:10004},{status:404});
       if(g===A&&mode.changedDuringRead===subject&&++mode.subjectReads===2)bans[g].set(subject,prefix+'replaced during admission');
       return bans[g].has(subject)?Response.json({user:{id:subject},reason:bans[g].get(subject)}):Response.json({code:10026},{status:404});
     }
     const after=u.searchParams.get('after')||'0',limit=Number(u.searchParams.get('limit'));
     assert(Number.isInteger(limit)&&limit>0&&limit<=1000);
     const ids=[...bans[g].keys()].filter(x=>order(x,after)>0).sort(order).slice(0,Math.min(limit,shortPage));
     return Response.json(ids.map(x=>({user:{id:x},reason:bans[g].get(x)})));
   }
   assert.equal(req.method,'PUT','historical reconciliation must not DELETE a ban or a message');
   assert(subject);assert.deepEqual(await req.json(),{delete_message_seconds:0});
   const reason=decodeURIComponent(req.headers.get('X-Audit-Log-Reason')??'');assert(reason.length>0);assert(!reason.includes(prefix));
   puts.push({g,id:subject,reason});
   if(mode.rejected===subject)return Response.json({code:50035},{status:400});
   if(mode.putDenial?.subject===subject){
     const fault=mode.putDenial;
     if(fault.targetRole)targetRoles[subject]=[fault.targetRole];
     if(fault.revokeBot)mode.botWithoutBan=g;
     if(fault.html)return new Response('<html>'+prefix+'private refusal</html>',{status:fault.status,headers:{'Content-Type':'text/html'}});
     return Response.json({code:fault.code,message:prefix+'private refusal'},{status:fault.status});
   }
   if(mode.limited===subject)return Response.json({retry_after:29},{status:429,headers:{'Retry-After':'29'}});
   bans[g].set(subject,reason);audit(g,22,subject,app,reason);
   if(mode.lost===subject)return new Response(null,{status:502});return new Response(null,{status:204});
 }});
const mf=new Miniflare(options(script));
const call=async(op,extra={})=>(await mf.dispatchFetch('http://fixture.invalid/',{method:'POST',body:JSON.stringify({op,actor:owner,...extra})})).json();
const actions=data=>data.components.flatMap(r=>r.components);
async function matchedReceipt(){
 let view=(await call('inventory',{action:'totals'})).data;
 for(let i=0;i<700&&!view.content.includes('Complete ban comparison');i++){
   assert.equal(view.flags,64);const next=actions(view).find(x=>x.label==='Continue comparison');assert(next,view.content);
   view=(await call('inventory',{action:next.custom_id.replace('primeapp:bans:','')})).data;
 }
 assert.equal(view.flags,64);const digest=/Receipt: ([\w-]{16})\./.exec(view.content);assert(digest,view.content);
 return digest[1];
}
async function setup(){
 reset();assert.equal(await call('init'),true);
}
async function untilPhase(phases,max=70){
 let state=await call('status');
 for(let turn=0;turn<max&&!phases.includes(state.phase);turn++){
   const before=puts.length;
   await call('tick');state=await call('status');
   assert(puts.length-before<=2,'one advance exceeded its two-subject ceiling');
 }
 assert(phases.includes(state.phase),'unexpected persisted phase: '+JSON.stringify(state));return state;
}
async function capture(){
 const receipt=await matchedReceipt();
 await call('prepare',{receipt});
 const ready=await untilPhase(['ready']);
 assert.equal(puts.length,0,'capturing a signed cohort changed Discord');return {ready,receipt};
}
async function start(receipt){
 const result=await call('activate',{receipt,interaction:id(91000)});
 const state=await call('status');
 assert.equal(state.phase,'running',JSON.stringify(result));return state;
}
async function noStoredSourceData(subjects){
 const db=await mf.getD1Database('DB');
 const rows=(await db.prepare('SELECT key,value,updated_by FROM site_settings').all()).results;
 assert(rows.length>0);
 const raw=JSON.stringify(rows);
 assert(!raw.includes(prefix),'source reason persisted');
 for(const subject of subjects)assert(!raw.includes(subject),'an inspected account ID was persisted in plaintext');
}
async function green(){
 await setup();shortPage=2;
 const left=id(10),right=id(11),shared=id(12),newArrival=id(13);
 sourceBan(A,left,prefix+'first');sourceBan(F,right,prefix+'reverse',false);
 sourceBan(A,shared,prefix+'independent A');sourceBan(F,shared,prefix+'independent F');
 const receipt=await matchedReceipt();
 await call('prepare',{actor:moderator,receipt});assert.equal((await call('status')).phase,'absent');
 await call('prepare',{receipt:'AAAAAAAAAAAAAAAA'});assert.equal((await call('status')).phase,'absent');
 await call('prepare',{receipt});await untilPhase(['ready']);
 await call('activate',{actor:moderator,receipt,interaction:id(91001)});
 assert.equal((await call('status')).phase,'ready');
 denied.add(F);await call('activate',{receipt,interaction:id(91002)});denied.clear();
 assert.equal((await call('status')).phase,'ready');
 await call('activate',{receipt:'AAAAAAAAAAAAAAAA',interaction:id(91003)});
 assert.equal((await call('status')).phase,'ready');assert.equal(puts.length,0);
 await start(receipt);
 // This new ban was never part of the signed historical scope.
 sourceBan(A,newArrival,prefix+'added after enrollment',false);
 await Promise.all([call('tick'),call('tick'),call('tick')]);
 const state=await untilPhase(['review']);
 assert.equal(state.total,2);assert.equal(state.next,2);assert.equal(state.counts.confirmed,2);
 assert.deepEqual([state.final.a,state.final.f,state.final.both],[1,0,3]);
 assert.deepEqual(puts.map(p=>[p.g,p.id]).sort(),[[F,left],[A,right]].sort());
 assert(!bans[F].has(newArrival));assert.equal(bans[A].get(shared),prefix+'independent A');assert.equal(bans[F].get(shared),prefix+'independent F');
 await Promise.all([call('tick'),call('tick')]);assert.equal(puts.length,2);
 await noStoredSourceData([left,right,shared,newArrival]);
 const review=(await call('case',{id:left})).data;
 assert.equal(review.flags,64);assert(review.content.includes(prefix+'first'));
 denied.add(F);
 const limited=(await call('case',{actor:moderator,id:left})).data;
 assert.equal(limited.flags,64);assert(!limited.content.includes(prefix));assert.match(limited.content,/requires Ban Members/);
 denied.clear();
}
async function sameCountsDrift(){
 await setup();const before=id(20),after=id(21);
 sourceBan(A,before,prefix+'before',false);const receipt=await matchedReceipt();
 bans[A].delete(before);sourceBan(A,after,prefix+'after',false);
 await call('prepare',{receipt});await untilPhase(['changed']);
 await call('activate',{receipt,interaction:id(91004)});await call('tick');
 assert.equal(puts.length,0);assert.equal((await call('status')).phase,'changed');
}
async function caseOutcomes(){
 await setup();
 const subjects=Array.from({length:8},(_,n)=>id(30+n));
 for(const subject of subjects)sourceBan(A,subject,prefix+subject,false);
 const {receipt}=await capture();await start(receipt);
 const [unknownAck,deniedByProvider,originalGone,independent,appealed,forged,normal]=subjects;
 mode.lost=unknownAck;mode.rejected=deniedByProvider;bans[A].delete(originalGone);
 sourceBan(F,independent,prefix+'other',false);bans[A].set(forged,'Olympus cross-ban from a fabricated origin');
 // The forward-only audit engine first establishes its cursor, then consumes a
 // real synthetic Discord unban. Its native case record takes precedence.
 assert.equal(await call('auditTick'),true);audit(F,23,appealed,moderator,'fixture appeal');
 assert.equal(await call('auditTick'),true);
 const done=await untilPhase(['review']);
 assert.equal(done.counts.uncertain,1);assert.equal(done.counts.refused,1);
 assert.equal(done.counts.sourceChanged,2);assert.equal(done.counts.already,1);assert.equal(done.counts.appeal,1);
 assert.equal(done.counts.confirmed,2);assert.equal(done.next,subjects.length);
 assert.equal(puts.filter(p=>p.id===unknownAck).length,1);assert.equal(puts.filter(p=>p.id===deniedByProvider).length,1);
 assert.deepEqual(puts.map(p=>p.id).sort(),[unknownAck,deniedByProvider,normal,subjects[7]].sort());
 assert(!bans[F].has(appealed));assert(!bans[F].has(originalGone));assert(!bans[F].has(forged));
 assert.equal(bans[F].get(independent),prefix+'other');
 for(let n=0;n<3;n++)await call('tick');
 assert.equal(puts.filter(p=>p.id===unknownAck).length,1);
 await noStoredSourceData(subjects);
}
async function completeReadback(){
 await setup();sourceBan(A,id(70),null,false);sourceBan(F,id(71),null,false);
 const {receipt}=await capture();await start(receipt);
 const state=await untilPhase(['complete']);
 assert.equal(state.next,2);assert.equal(state.counts.confirmed,2);
 assert.deepEqual([state.final.a,state.final.f,state.final.both],[0,0,2]);
 assert.equal(state.cleanupPending,true);await call('tick');assert.equal((await call('status')).continue,false);
}
async function leaseExpiresAfterAdmission(){
 await setup();sourceBan(A,id(74),null,false);
 const {receipt}=await capture();await start(receipt);
 const run=await call('expireAfterFinalRead');
 assert.equal(run.crossed,1);assert.equal(run.status.next,0);
 assert.equal(run.status.counts.uncertain,0);assert.equal(puts.length,0);
 const db=await mf.getD1Database('DB');
 assert.equal(await db.prepare("SELECT COUNT(*) FROM site_settings WHERE key GLOB 'federation330:case:*'").first('COUNT(*)'),0);
 const finished=await untilPhase(['complete']);assert.equal(finished.counts.confirmed,1);assert.equal(puts.length,1);
}
async function retainedAppealAndCleanup(){
 await setup();const subject=id(75),good=id(76);
 sourceBan(A,subject,prefix+'retained',false);sourceBan(A,good,prefix+'allowed',false);
 audit(F,23,subject,moderator,'earlier appeal');
 // Bury the real unban behind a whole retained audit page. No live audit
 // consumer has run, so only the independent historical sweep can find it.
 for(let n=0;n<113;n++)audit(F,23,id(400+n),moderator,'other appeal');
 const {receipt}=await capture();await start(receipt);
 const state=await untilPhase(['review']);
 assert.equal(state.counts.confirmed,1);assert.equal(state.counts.appeal,1);assert.equal(state.cleanupPending,true);
 assert.deepEqual(puts.map(p=>p.id),[good]);assert(!bans[F].has(subject));
 const db=await mf.getD1Database('DB');
 const blocks=()=>db.prepare("SELECT COUNT(*) AS n FROM site_settings WHERE key GLOB 'federation334:ban-snapshot:*:block:*'").first('n');
 const markers=()=>db.prepare("SELECT COUNT(*) AS n FROM site_settings WHERE key GLOB 'federation334:appeal:*'").first('n');
 assert.equal(await blocks(),1);assert((await markers())>100);
 await db.prepare("CREATE TRIGGER fixture_block_cleanup BEFORE DELETE ON site_settings WHEN OLD.key GLOB 'federation334:ban-snapshot:*:block:*' BEGIN SELECT RAISE(ABORT,'fixture cleanup interruption'); END").run();
 await call('tick');assert.equal((await call('status')).cleanupPending,true);assert.equal(await blocks(),1);
 await db.prepare('DROP TRIGGER fixture_block_cleanup').run();
 // Advance only the persisted fixture's retry clock after the failure.
 await db.prepare("UPDATE site_settings SET value=json_set(value,'$.waitUntil',0) WHERE key='federation334:historical-job'").run();
 denied.add(F);await call('tick');denied.clear();
 assert.equal((await call('status')).cleanupPending,false);assert.equal(await blocks(),0);assert.equal(await markers(),0);
 assert.equal(puts.length,1);
}
async function staleSourceProtectedAndPaused(){
 await setup();const changed=id(72);
 sourceBan(A,changed,prefix+'initial',false);sourceBan(F,owner,prefix+'protected owner',false);
 const {receipt}=await capture();await start(receipt);
 const panel=(await call('historicalUI',{action:'status'})).data;
 const pause=actions(panel).find(x=>x.label==='Pause catch-up');assert(pause);assert.equal(panel.flags,64);
 const paused=(await call('historicalUI',{action:pause.custom_id.replace('primeapp:bans:historical:','')})).data;
 const resume=actions(paused).find(x=>x.label==='Resume this receipt');assert(resume);assert.equal((await call('status')).phase,'paused');
 await call('tick');assert.equal(puts.length,0);
 denied.add(F);
 const refused=(await call('historicalUI',{action:resume.custom_id.replace('primeapp:bans:historical:','')})).data;
 assert.equal(refused.flags,64);assert.match(refused.content,/owner.*Ban Members/i);
 denied.clear();assert.equal((await call('status')).phase,'paused');
 await call('historicalUI',{action:resume.custom_id.replace('primeapp:bans:historical:','')});
 mode.changedDuringRead=changed;mode.subjectReads=0;
 const state=await untilPhase(['review']);
 assert.equal(state.counts.protected,1);assert.equal(state.counts.sourceChanged,1);assert.equal(puts.length,0);
}
async function rateLimit(){
 await setup();const subject=id(80);
 sourceBan(A,subject,prefix+'rate',false);const {receipt}=await capture();await start(receipt);
 mode.limited=subject;await call('tick');
 const state=await call('status');
 assert.equal(state.pacing.stage,'write');assert.equal(state.pacing.family,'ban_write');
 assert(state.waitUntil>=Math.floor(Date.now()/1000)+25,JSON.stringify(state));
 assert.equal(state.next,0);assert.equal(state.counts.confirmed,0);assert.equal(puts.length,1);assert(!bans[F].has(subject));
 mode.limited=null;await Promise.all([call('tick'),call('tick')]);assert.equal(puts.length,1,'backoff was bypassed');
}
async function boundedReadPacing(){
 const subject=id(84);
 const boot=async()=>{
   await setup();sourceBan(A,subject,prefix+'original',false);
   const {receipt}=await capture();await start(receipt);
 };
 // These repeated limits used to release the entire job lease after each GET.
 await boot();
 mode.pace={guild:F,resource:'members',subject:app,left:2,seen:[]};
 let result=await call('tick');
 assert.equal(result.next,1);assert.equal(result.counts.confirmed,1);assert.equal(puts.length,1);
 assert.equal(result.pacing.family,'member');assert.equal(result.pacing.stage,'admission');
 assert.equal(result.pacing.recovered,true);assert.equal(result.pacing.retries,2);
 // Three attempts consumed the initial two declared limits. The hierarchy and
 // final installation check then each obtain their own current bot member.
 const stamps=mode.pace.seen;assert.equal(stamps.length,5);
 assert(stamps[1]-stamps[0]>=85&&stamps[2]-stamps[1]>=85,JSON.stringify(stamps));
 // Revocation or an unban arriving during that same wait vetoes a copy.
 for(const effect of ['authority','unban']){
   await boot();mode.pace={guild:F,resource:'members',subject:app,left:1,seen:[],onLimit:()=>{
      if(effect==='authority')denied.add(A);else audit(F,23,subject,moderator,'new appeal');
   }};
   result=await call('tick');assert.equal(result.next,0);assert.equal(puts.length,0);
   if(effect==='authority'){assert.equal(result.phase,'paused');assert.equal(result.reason,'authority');}
   else assert(result.waitUntil>Math.floor(Date.now()/1000));
 }
 await boot();mode.pace={guild:F,resource:'audit-logs',left:1,seen:[],onLimit:()=>denied.add(A)};
 result=await call('tick');assert.equal(result.next,0);assert.equal(result.reason,'authority');assert.equal(puts.length,0);
 // The subject joins above the approving moderator, but below the bot,
 // during the last audit read. Discord itself would allow the bot to act.
 await boot();mode.hierarchy=true;mode.pace={guild:F,resource:'audit-logs',left:1,seen:[],onLimit:()=>{targetRoles[subject]=[id(501)];}};
 result=await call('tick');assert.equal(result.counts.protected,1);assert.equal(puts.length,0);
 // A second, different route stalls while refreshing the initial hierarchy.
 // The appeal that appears then invalidates the previous successful audit.
 await boot();let second=0;mode.pace={guild:F,resource:'audit-logs',left:1,seen:[],onLimit:()=>{
   mode.pace={guild:F,resource:'members',subject:app,left:1,seen:[],onLimit:()=>{second++;audit(F,23,subject,moderator,'appeal during recheck');}};
 }};
 result=await call('tick');assert.equal(second,1);assert.equal(result.next,0);assert.equal(puts.length,0);
 assert(result.waitUntil>Math.floor(Date.now()/1000));
 // A long retry interval after a definite 204 retains the one attempted
 // reservation. The next eligible run reads it back without another PUT.
 await boot();mode.pace={guild:F,resource:'bans',subject,afterPut:true,header:'31',left:1,seen:[]};
 result=await call('tick');assert.equal(result.next,0);assert.equal(puts.length,1);
 assert.equal(result.pacing.family,'ban');assert.equal(result.pacing.stage,'readback');
 assert.equal(result.pacing.recovered,false);assert.equal(result.counts.uncertain,0);
 assert(result.waitUntil>=Math.floor(Date.now()/1000)+30);
 await call('tick');assert.equal(mode.pace.seen.length,1);
 const db=await mf.getD1Database('DB');await db.prepare("UPDATE site_settings SET value=json_set(value,'$.waitUntil',0) WHERE key='federation334:historical-job'").run();
 result=await call('tick');assert.equal(result.counts.confirmed,1);assert.equal(puts.length,1);
 await noStoredSourceData([subject]);
}
async function priorServerUnban(){
 for(const [source,target,sourceName,targetName] of [[A,F,'Asmongold','Olympus Forever'],[F,A,'Olympus Forever','Asmongold']]){
   await setup();const appealed=id(85),normal=id(86);
   sourceBan(source,appealed,prefix+'outside copy',false);sourceBan(source,normal,prefix+'independent',true);
   audit(source,23,appealed,moderator,prefix+'older source unban');
   const original=audit(target,23,appealed,moderator,prefix+'target appeal');
   for(let n=0;n<105;n++)audit(target,23,id(2600+n),moderator,'later unrelated');
   const {receipt}=await capture();await start(receipt);await untilPhase(['review']);
   const inspect=async(subject)=>(await call('case',{id:subject})).data.content;
   const copy=await inspect(normal);assert(copy.includes(targetName+' records an Olympus copy from '+sourceName));
   assert(copy.includes(sourceName+' current ban reason: '+prefix+'independent'));
   assert(!copy.includes(targetName+' current ban reason: Olympus cross-ban'));
   const actual=await inspect(appealed);assert(actual.includes(targetName+' recorded the unban. Audit '+original));assert(actual.includes(prefix+'target appeal'));
   for(const issue of ['server','subject']){
     mode.wrongUnban=issue;const held=await inspect(appealed);
     assert(held.includes('stored unban '+original+' from '+targetName));assert(!held.includes(prefix+'target appeal'));assert(!held.includes('OTHER ACCOUNT PRIVATE'));
   }
   delete mode.wrongUnban;denied.add(target);
   const deniedView=await inspect(appealed);assert(!deniedView.includes(original));assert(!deniedView.includes(prefix));
 }
}
async function expireAbandonedCohorts(){
 const db=await mf.getD1Database('DB');
 const age=seconds=>db.prepare("UPDATE site_settings SET updated_at=unixepoch()-? WHERE key='federation334:historical-job'").bind(seconds).run();
 const blocks=()=>db.prepare("SELECT COUNT(*) AS n FROM site_settings WHERE key GLOB 'federation334:ban-snapshot:*:block:*'").first('n');
 for(const phase of ['ready','paused','running']){
   await setup();const first=id(90),appealed=id(91);
   sourceBan(A,first,null,false);sourceBan(A,appealed,null,false);
   audit(F,23,appealed,moderator,'legacy unban');
   const {receipt}=await capture();if(phase!=='ready')await start(receipt);
   if(phase==='paused')await call('historicalUI',{action:'pause:'+receipt});
   await age(6*86400);const previousRequests=reads.length;await call('expire');
   assert.equal(reads.length,previousRequests);assert.equal((await call('status')).phase,phase);assert.equal(await blocks(),1);
   await age(8*86400);const before=reads.length;await call('expire');assert.equal(reads.length,before);
   if(phase==='running'){
     assert.equal((await call('status')).phase,'running');assert.equal(await blocks(),1);
     const finished=await untilPhase(['review']);assert.equal(finished.counts.confirmed,1);assert.equal(finished.counts.appeal,1);
     await call('expire');assert.equal(await blocks(),0);
     const permanent=(await call('case',{id:appealed})).data.content;assert(permanent.includes('Olympus Forever recorded the unban'));
   }else{
     const result=await call('status');assert.equal(result.phase,'cancelled');assert.equal(result.reason,'idle_expired');
     assert.equal(result.cleanupPending,false);assert.equal(await blocks(),0);assert.equal(puts.length,0);
     await call('activate',{receipt});assert.equal((await call('status')).phase,'cancelled');
   }
 }
 await setup();sourceBan(A,id(92),null,false);const {receipt}=await capture();await start(receipt);await age(30*86400);
 const readState=async()=>JSON.parse(await db.prepare("SELECT value FROM site_settings WHERE key='federation334:historical-job'").first('value'));
 await call('expire',{disabled:true});const observed=await readState();
 assert.equal(observed.phase,'running');assert(observed.disabledSince>=Date.now()/1000-10);
 await call('expire');assert.equal((await readState()).disabledSince,undefined);
 await call('expire',{disabled:true});
 await db.prepare("UPDATE site_settings SET value=json_set(value,'$.disabledSince',unixepoch()-8*86400) WHERE key='federation334:historical-job'").run();
 const before=reads.length;await call('expire',{disabled:true});assert.equal(reads.length,before);assert.equal(puts.length,0);
 assert.equal((await readState()).phase,'cancelled');assert.equal(await blocks(),0);
}
async function guildQuarantine(){
 for(const from of [A,F])for(const boundary of [1,3]){
   await setup();sourceBan(from,id(844),prefix+'current ban',false);const {receipt}=await capture();
   mode.quarantineReads=0;mode.quarantineAt=1;
   const heldStart=(await call('historicalUI',{action:'activate:'+receipt})).data;
   assert.match(heldStart.content,/Quarantine role in Olympus Forever/);assert.equal((await call('status')).phase,'ready');
   mode.quarantineAt=0;await start(receipt);
   mode.quarantineAt=boundary;mode.quarantineReads=0;
   const observed=await call('tick');assert.equal(observed.phase,'paused');assert.equal(observed.reason,'authority');
   assert.equal(observed.authority.cause,'bot_quarantined');assert.equal(observed.authority.server,'forever');
   assert.equal(observed.next,0);assert.equal(puts.length,0);assert.equal(observed.counts.protected,0);
   const db=await mf.getD1Database('DB');assert.equal(await db.prepare("SELECT count(*) FROM site_settings WHERE key GLOB 'federation330:case:*'").first('count(*)'),0);
   const probe=(await call('historicalUI',{action:'probe:'+receipt})).data;assert.match(probe.content,/Quarantine role in Olympus Forever/);assert(!probe.content.includes(prefix));
   const denied=(await call('historicalUI',{action:'resume:'+receipt})).data;assert.match(denied.content,/Quarantine role in Olympus Forever/);
   assert.equal((await call('status')).phase,'paused');
   mode.quarantineAt=0;await call('tick');assert.equal((await call('status')).phase,'paused');assert.equal(puts.length,0);
 }
}
async function botAuthority(){
 await setup();const peer=id(81);sourceBan(A,peer,prefix+'peer',false);targetRoles[peer]=[role];
 const {receipt}=await capture();await start(receipt);
 mode.botWithoutBan=F;await call('tick');
 assert.equal((await call('status')).phase,'paused');assert.equal((await call('status')).next,0);
 delete mode.botWithoutBan;await call('historicalUI',{action:'resume:'+receipt});
 const settled=await untilPhase(['review']);assert.equal(settled.counts.protected,1);assert.equal(puts.length,0);
}
async function ambiguousRead(){
 for(const failure of ['read403','ambiguous404']){
   await setup();const subject=id(82);sourceBan(A,subject,prefix+'read',false);
   const {receipt}=await capture();await start(receipt);mode[failure]=failure==='read403'?F:subject;
   await call('tick');const state=await call('status');
   assert.equal(puts.length,0);assert.equal(state.counts.confirmed,0);
   assert(!bans[F].has(subject));assert(!JSON.stringify(state).includes(prefix));
 }
}
async function authorityDiagnostics(){
 const subject=id(8881);
 const job=async()=>JSON.parse((await (await mf.getD1Database('DB')).prepare("SELECT value FROM site_settings WHERE key='federation334:historical-job'").first()).value);
 const durable=async()=>createHash('sha256').update(JSON.stringify((await (await mf.getD1Database('DB')).prepare('SELECT key,value,updated_at,updated_by FROM site_settings ORDER BY key').all()).results)).digest('hex');
 async function enroll(){
   await setup();sourceBan(A,subject,prefix+'private candidate',false);
   const receipt=await matchedReceipt();mode.ua=[];
   await call('prepare',{receipt});await untilPhase(['ready']);await start(receipt);
   return receipt;
 }
 async function privateProbe(receipt,actor=owner){
   const before=await durable(),oldWrites=puts.length,oldNotices=notices.length,offset=reads.length;
   const original=await call('historicalUI',{action:'probe:'+receipt,actor});
   const data=original.data;
   assert.equal(data.flags,64);
   assert.equal(await durable(),before,'historical probe altered durable state');
   assert.equal(puts.length,oldWrites,'historical probe dispatched a ban');assert.equal(notices.length,oldNotices);
   assert(!data.content.includes(prefix));assert(!data.content.includes(subject));assert(!data.content.includes('cf-ray'));
   return {text:data.content,reads:reads.slice(offset)};
 }
 const frozen=await enroll();
 mode.authFault={guild:F,resource:'bans',subject,type:'json',status:403,code:50013};
 const paused=await call('tick');assert.equal(paused.phase,'paused');assert.equal(paused.next,0);assert.equal(puts.length,0);
 assert.deepEqual(paused.authority,{stage:'candidate',family:'ban',server:'forever',cause:'http_json',status:403,code:50013});
 assert.deepEqual((await job()).authority,paused.authority);
 const panel=(await call('historicalUI',{action:'status'})).data;
 const probeButton=actions(panel).find(b=>b.custom_id==='primeapp:bans:historical:probe:'+frozen);assert(probeButton,panel.content);
 const failed=await privateProbe(frozen);
 assert(failed.text.includes('candidate / ban / forever / http_json / HTTP 403 / Discord 50013'));assert(!failed.text.includes('Current read checks passed'));
 mode.authFault.type='edge';
 const edge=await privateProbe(frozen);
 assert(edge.text.includes('edge_challenge / HTTP 403'));assert(!edge.text.includes('50013'));
 mode.authFault.type='html';
 const html=await privateProbe(frozen);assert(html.text.includes('http_html / HTTP 403'));assert(!html.text.includes('50013'));
 mode.authFault={guild:A,resource:'bans',subject,type:'json',status:401,code:987654};
 const unrecognized=await privateProbe(frozen);
 assert(unrecognized.text.includes('asmongold / http_json / HTTP 401'));assert(!unrecognized.text.includes('987654'));
 delete mode.authFault;
 const passing=await privateProbe(frozen);
 assert(passing.text.includes('Current read checks passed'));assert(passing.reads.some(p=>p.includes('/bans/'+subject)));
 assert(passing.reads.some(p=>p.includes('/audit-logs?')));
 const beforeRoute=await durable(),initialReads=reads.length;
 const ack=await call('routeProbe',{customId:probeButton.custom_id});
 assert.deepEqual(ack,{type:5,data:{flags:64}});
 assert.equal(reads.length,initialReads,'deferred private interaction contacted Discord before acknowledgment');
 assert.equal(edits.length,0);assert.equal(await durable(),beforeRoute);
 assert.equal(await call('finishProbe'),true);assert.equal(edits.length,1);
 assert(edits[0].content.includes('Current read checks passed'));assert(!edits[0].content.includes(subject));
 assert(reads.slice(initialReads).some(p=>p.includes('/bans/'+subject)));
 assert.equal(puts.length,0);assert.equal(await durable(),beforeRoute);
 const deniedProbe=await privateProbe(frozen,moderator);
 assert(!deniedProbe.text.includes('Current read checks passed'));assert(!deniedProbe.reads.some(p=>p.includes('/bans/')));
 const foreignReceipt=await privateProbe('AAAAAAAAAAAAAAAA');assert(!foreignReceipt.text.includes('Current read checks passed'));
 assert(!foreignReceipt.reads.some(p=>p.includes('/bans/')));assert.equal((await job()).phase,'paused');
 for(const [field,g,expected] of [['actor',A,'actor_permission_missing'],['invalid',F,'actor_permission_invalid'],['bot',F,'bot_permission_missing']]){
   const receipt=await enroll();
   if(field==='actor')denied.add(g);else if(field==='invalid')mode.invalidPermissions=g;else mode.botWithoutBan=g;
   await call('tick');const state=await job();assert.equal(state.phase,'paused');assert.equal(state.next,0);
   assert.equal(state.authority.cause,expected);assert.equal(state.authority.server,g===A?'asmongold':'forever');
   assert.equal(state.authority.status,0);assert.equal(state.authority.code,0);assert.equal(puts.length,0);
   if(field!=='bot'){
     const blocked=await privateProbe(receipt);
     assert(!blocked.text.includes('Current read checks passed'));assert(!blocked.reads.some(p=>p.includes('/bans/')));
   }
   await noStoredSourceData([subject]);
 }
 const receipt=await enroll();const copied=await untilPhase(['complete']);
 assert.equal(copied.counts.confirmed,1);assert.equal(puts.length,1);assert.equal(copied.receipt,receipt);
 assert(mode.ua.some(r=>r.method==='PUT'));assert(mode.ua.filter(r=>r.method==='GET').length>10);
 assert.deepEqual(mode.ua.filter(r=>!r.valid),[],'every historical request identifies the official bot software');
}
async function permissionWritePauses(){
 const first=id(90),second=id(91);
 async function enroll(fault){
   await setup();mode.hierarchy=true;
   sourceBan(A,first,prefix+'first');sourceBan(A,second,prefix+'second');
   const {receipt}=await capture();await start(receipt);mode.putDenial={...fault,subject:first};return receipt;
 }
 for(const fault of [
   {status:401,code:40001},{status:403,code:50001,targetRole:id(503)},{status:403,html:true},
   {status:403,code:50013},{status:403,code:50013,targetRole:id(503),revokeBot:true}
 ]){
   const receipt=await enroll(fault);await call('tick');
   const db=await mf.getD1Database('DB');
   const job=async()=>JSON.parse((await db.prepare("SELECT value FROM site_settings WHERE key='federation334:historical-job'").first()).value);
   const paused=await job();assert.equal(paused.phase,'paused',JSON.stringify(paused.authority));
   assert.equal(paused.next,0);assert.equal(paused.receipt,receipt);
   assert(Object.values(paused.counts).every(n=>n===0));assert.equal(bans[F].size,0);
   if(!fault.revokeBot)assert.deepEqual(paused.authority,{stage:'write',family:'ban_write',server:'forever',cause:fault.html?'http_html':'http_json',status:fault.status,code:fault.code??0});
   const cases=(await db.prepare("SELECT value FROM site_settings WHERE key GLOB 'federation330:case:*'").all()).results;
   assert.equal(cases.length,0,'definite denial left an unresolved historical write claim');
   await call('tick');await call('tick');
   assert.deepEqual(puts.map(p=>p.id),[first],'paused job retried first or reached second');
   assert.equal((await job()).next,0);assert.equal((await job()).phase,'paused');
   assert(!JSON.stringify(paused).includes(prefix));
 }
 for(const targetRole of [id(501),id(503)]){
   const receipt=await enroll({status:403,code:50013,targetRole});
   const review=await untilPhase(['review']);
   assert.equal(review.receipt,receipt);assert.equal(review.counts.protected,1);assert.equal(review.counts.confirmed,1);
   assert.equal(review.next,2);assert.deepEqual(puts.map(p=>p.id),[first,second]);
   assert.equal(bans[F].has(first),false);assert.equal(bans[F].has(second),true);
 }
}
async function scale(){
 await setup();
 // Production-size disparity. Numeric IDs and private reasons remain synthetic.
 // A complete read-only capture reaches the last encrypted block and checked
 // row while normal scheduled advances remain bounded to two accounts.
 const size=10896;
 for(let n=0;n<size;n++)sourceBan(n%11===0?F:A,id(10000+n),null,false);
 const {ready,receipt}=await capture();assert.equal(ready.total,size);
 await noStoredSourceData([id(10000),id(10000+size-1)]);
 await start(receipt);await call('tick');
 assert.equal(puts.length,2);assert.equal((await call('status')).next,2);
}
// The optional release rehearsal starts the previous checked-out Worker,
// then replaces only the runtime over the same genuine local D1.
async function upgradeFrom(previousRoot){
 await mf.setOptions(options(bundle(previousRoot,false)));
 await setup();const appealed=id(200);
 for(let n=200;n<205;n++)sourceBan(A,id(n),null,false);
 audit(F,23,appealed,moderator,'pre-upgrade appeal');
 const {receipt}=await capture();await start(receipt);await call('tick');
 const prior=await call('status');assert.equal(prior.phase,'running');assert.equal(prior.next,2);
 assert.equal(prior.counts.appeal,1);assert.equal(puts.length,1);
 const original=async()=>{
   const db=await mf.getD1Database('DB');
   return (await db.prepare("SELECT key,value FROM site_settings WHERE key GLOB 'federation332:*' ORDER BY key").all()).results;
 };
 const oldReceipt=await original();assert(oldReceipt.length);
 await mf.setOptions(options(script));
 await call('expire');assert.deepEqual(await call('status'),prior);assert.deepEqual(await original(),oldReceipt);
 const held=(await call('case',{id:appealed})).data.content;assert(held.includes('Olympus Forever recorded the unban.'));
 const final=await untilPhase(['review']);assert.equal(final.counts.appeal,1);assert.equal(final.counts.confirmed,4);
 assert.equal(new Set(puts.map(p=>p.id)).size,4);assert.equal(puts.length,4);assert.deepEqual(await original(),oldReceipt);

 // The same conditional 429 occurs on every old invocation. The rate-limited
 // case advances only after loading the new code on the existing D1 job.
 await mf.setOptions(options(bundle(previousRoot,false)));await setup();
 const subject=id(220);sourceBan(A,subject,null,false);const prepared=await capture();await start(prepared.receipt);
 const db=await mf.getD1Database('DB');
 const clearDue=()=>db.prepare("UPDATE site_settings SET value=json_set(value,'$.waitUntil',0) WHERE key='federation334:historical-job'").run();
 for(let attempt=0;attempt<2;attempt++){
   mode.pace={guild:F,resource:'members',subject:app,left:1,seen:[]};
   const stalled=await call('tick');assert.equal(stalled.next,0);assert.equal(puts.length,0);
   assert(stalled.waitUntil>=Math.floor(Date.now()/1000));await clearDue();
 }
 const enrolled=await original();
 await mf.setOptions(options(script));mode.pace={guild:F,resource:'members',subject:app,left:1,seen:[]};
 const resumed=await call('tick');assert.equal(resumed.counts.confirmed,1);assert.equal(puts.length,1);
 assert.equal(resumed.receipt,prepared.receipt);assert.deepEqual(await original(),enrolled);
}
async function main(){
 try{
   if(process.argv[2]==='--upgrade-from'){
     await upgradeFrom(path.resolve(process.argv[3]));console.log('Previous Worker to current Worker passed on the same D1');return;
   }
   for(const test of [green,sameCountsDrift,caseOutcomes,completeReadback,leaseExpiresAfterAdmission,retainedAppealAndCleanup,priorServerUnban,expireAbandonedCohorts,staleSourceProtectedAndPaused,rateLimit,boundedReadPacing,botAuthority,guildQuarantine,ambiguousRead,authorityDiagnostics,permissionWritePauses,scale]){
     await test();process.stdout.write(test.name+' passed\n');
   }
 }finally{await mf.dispose();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
