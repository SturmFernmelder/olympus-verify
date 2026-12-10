'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {Miniflare,Log,LogLevel,convertV4MiniflareOptions}=require('miniflare');
const {buildSync}=require('esbuild');
const A='236932545793490944',O='1578862258392408185',app='1550176895671341076',channel='1554266499039105075';
const mod='900000000000000002',peer='900000000000000015',role='900000000000000030',user='900000000000000005';
const script=buildSync({stdin:{resolveDir:path.resolve(__dirname,'..'),contents:`
import {moderationPanel,compareBanPage,syncFederatedBans} from './src/federated-bans';
export default {async fetch(r,env){const input=await r.json();try{
 if(input.op==='reset'){await env.DB.prepare('CREATE TABLE IF NOT EXISTS site_settings(key TEXT PRIMARY KEY,value TEXT,updated_at INTEGER)').run();
 await env.DB.prepare('DELETE FROM site_settings').run();return Response.json('OK');}
 if(input.op==='tick'){await syncFederatedBans(env);return Response.json('ok');}
 if(input.op==='states')return Response.json((await env.DB.prepare('SELECT * FROM site_settings ORDER BY key').all()).results);
 if(input.op==='page')return Response.json(await compareBanPage(env,input.after??'0'));
 return await moderationPanel(env,input.actor??'${mod}',input.op,input.selected);
 }catch{return Response.json('held',{status:503});}}};`},bundle:true,platform:'browser',format:'esm',target:'es2022',write:false,
 external:['node:async_hooks']}).outputFiles[0].text;
let bans,events,puts,alerts,denied,unavailable,failedWrite,changedReadback,publicChannel,queries,shortPage;
let targetRole,rankRead,becomeEqual,ownerId,missingCode,exactResult,quarantineOnCheck,installationChecks;
const quarantine='1579159787281850475';
const older='900000000000000029',newer='900000000000000031',higher='900000000000000032';
let counter=0n;
const seq=()=>String((BigInt(Date.now()-1420070400000)*4194304n)+(++counter));
function addEvent(g,type,id,actor,reason){const e={id:seq(),action_type:type,target_id:id,user_id:actor,reason};events[g].push(e);return e;}
const b=(id,reason)=>({user:{id},reason});
const resetData=()=>{bans={[A]:new Map(),[O]:new Map()};events={[A]:[],[O]:[]};puts=[];alerts=[];denied=null;unavailable=null;failedWrite=false;changedReadback=false;publicChannel=false;queries=[];shortPage=false;
 targetRole=null;rankRead=0;becomeEqual=0;ownerId='900000000000000777';missingCode=10007;exactResult='';quarantineOnCheck=0;installationChecks=0;};
const cmp=(a,b)=>BigInt(a)<BigInt(b)?-1:BigInt(a)>BigInt(b)?1:0;
const mf=new Miniflare(convertV4MiniflareOptions({name:'federation-bans-test',script,modules:true,d1Databases:['DB'],compatibilityDate:'2026-09-01',
 compatibilityFlags:['nodejs_compat'],cf:false,host:'127.0.0.1',port:0,log:new Log(LogLevel.NONE),logRequests:false,telemetry:{enabled:false},unsafeRegisterWorker:false,
 unsafeLocalExplorer:false,unsafeObservability:false,bindings:{COOKIE_SECRET:'dummy-workerd-fixture',GUILD_ID:A,SITE_GUILD_ID:A,DISCORD_APP_ID:app,DISCORD_BOT_TOKEN:'fixture',
 ROLE_MODERATOR:role,CHANNEL_MOD_ALERTS:channel,FEDERATED_BANS_ENABLED:'true'},outboundService:async r=>{
 const url=new URL(r.url),parts=url.pathname.split('/').slice(3);assert.equal(url.origin,'https://discord.com');queries.push(r.method+' '+url.pathname);
 if(parts[0]==='channels'){
  assert.equal(parts[1],channel);
  if(r.method==='GET')return Response.json({id:channel,guild_id:A,type:0,permission_overwrites:publicChannel?[]:[{id:A,type:0,allow:'0',deny:'1024'},{id:role,type:0,allow:'1024',deny:'0'}]});
  assert.equal(r.method,'POST');assert.equal(parts[2],'messages');const body=await r.json();alerts.push(body);
  assert.deepEqual(body.allowed_mentions,{parse:[]});assert.equal(body.enforce_nonce,true);return Response.json({id:seq(),channel_id:channel});
 }
 assert.equal(parts[0],'guilds');const g=parts[1];assert.ok(g===A||g===O);
 if(parts[2]==='permissions'){assert.equal(r.method,'GET');return Response.json({permissions:denied===g?'0':'4'});}
 if(unavailable===g)return Response.json({code:50013},{status:403});
 if(parts.length===2){
   const roles=[{id:g,position:0},{id:role,position:4},{id:older,position:4},{id:newer,position:4},{id:higher,position:5}];
   return Response.json({id:g,owner_id:ownerId,roles:roles.map(r=>({...r,permissions:r.id===role?'4':'0'}))});
 }
 if(parts[2]==='members'){
   const id=parts[3];
   if(id===app&&g===O){
     const held=quarantineOnCheck&&++installationChecks>=quarantineOnCheck;
     return Response.json({user:{id,bot:true},roles:held?[role,quarantine]:[role]});
   }
   if(id===mod||id===peer)return Response.json({user:{id},roles:[role]});
   rankRead++;if(becomeEqual&&rankRead>=becomeEqual)targetRole=role;
   return targetRole===null?Response.json({code:missingCode},{status:404}):Response.json({user:{id},roles:[targetRole]});
 }
 if(parts[2]==='audit-logs'){
  const p=url.searchParams,t=+p.get('action_type'),a=p.get('after'),before=p.get('before'),limit=+p.get('limit');
  const out=events[g].filter(e=>e.action_type===t&&(!a||cmp(e.id,a)>0)&&(!before||cmp(e.id,before)<0)).sort((x,y)=>cmp(x.id,y.id)*(a?1:-1));
   if(before&&g===A&&t===22&&exactResult){
     if(exactResult==='forbidden')return Response.json({code:50013},{status:403});
     if(exactResult==='expired')return Response.json({audit_log_entries:[]});
     const e={...out[0],reason:'Wrong person or audit scope',...({subject:{target_id:peer},event:{id:'123'},guild:{guild_id:O},type:{action_type:23}}[exactResult])};
     return Response.json({audit_log_entries:[e]});
   }
  return Response.json({audit_log_entries:out.slice(0,limit)});
 }
 assert.equal(parts[2],'bans');const id=parts[3];
 if(r.method==='GET'){
   if(!id)return Response.json([...bans[g].values()].filter(b=>cmp(b.user.id,url.searchParams.get('after')??'0')>0)
    .sort((x,y)=>cmp(x.user.id,y.user.id)).slice(0,shortPage&&g===A?2:+url.searchParams.get('limit')));
   return bans[g].has(id)?Response.json(bans[g].get(id)):Response.json({code:10026},{status:404});
 }
 assert.equal(r.method,'PUT');assert.ok(id);assert.deepEqual(await r.json(),{delete_message_seconds:0});
 const reason=decodeURIComponent(r.headers.get('X-Audit-Log-Reason'));puts.push({g,id,reason});
 if(failedWrite)return Response.json({}, {status:500});
 bans[g].set(id,b(id,changedReadback?'Independent moderation decision':reason));addEvent(g,22,id,app,reason);return new Response(null,{status:204});
 }}));
const call=async(op,fields={})=>(await mf.dispatchFetch('http://test/',{method:'POST',body:JSON.stringify({op,...fields})})).json();
const setup=async()=>{resetData();await call('reset');await call('tick');};
const inspect=async(actor=mod)=>(await call('select',{actor,selected:[user]})).data;
const handler=(data,action)=>data.components.flatMap(r=>r.components).find(c=>c.custom_id.startsWith('primeapp:bans:'+action))?.custom_id.slice(14);
const findCase=async()=>JSON.parse((await call('states')).find(x=>x.key.startsWith('federation330:case:')).value);
(async()=>{
 await setup();
 // Ordered ban pages are clipped to the common watermark.
 for(let i=0;i<15;i++){const id=String(BigInt(user)+BigInt(i));bans[A].set(id,b(id,'A'));if(i%2===0)bans[O].set(id,b(id,'O'));}
 shortPage=true;let after='0';const grouped={onlyAsmongold:[],onlyForever:[],both:[]};
 for(let p=0;p<20;p++){const page=await call('page',{after});for(const k of Object.keys(grouped))grouped[k].push(...page[k]);
   if(!page.next){assert.equal(page.both.length+page.onlyForever.length+page.onlyAsmongold.length,0);after=null;break;}
   assert.ok(cmp(page.next,after)>0);after=page.next;}
 assert.equal(after,null);assert.equal(grouped.onlyForever.length,0);assert.equal(grouped.both.length,8);assert.equal(grouped.onlyAsmongold.length,7);
 await setup();denied=O;assert.match((await inspect()).content,/requires Ban Members/);assert.ok(!queries.some(x=>x.includes('/bans/')));
 denied=null;unavailable=A;assert.equal(await call('tick'),'held');assert.equal(puts.length,0);unavailable=null;
 const sourceReason='Original private moderation reason';bans[A].set(user,b(user,sourceReason));addEvent(A,22,user,mod,sourceReason);
 await Promise.all([call('tick'),call('tick')]);assert.equal(puts.length,1);assert.equal(puts[0].g,O);
 assert.ok(!puts[0].reason.includes(sourceReason));assert.equal((await findCase()).mode,'mirrored');await call('tick');assert.equal(alerts.length,0);
 // Bot copy markers must match durable provenance and real provider actor.
 let panel=await inspect();assert.match(panel.content,/Independent ban recorded by Asmongold/);assert.ok(!panel.content.includes('Independent ban recorded by Olympus Forever'));
 bans[O].delete(user);addEvent(O,23,user,peer,'appeal');publicChannel=true;
 await call('tick');assert.equal(puts.length,1);assert.equal((await findCase()).mode,'paused');assert.equal(alerts.length,0);
 publicChannel=false;await call('tick');assert.equal(alerts.length,1);assert.ok(!JSON.stringify(alerts[0]).includes(sourceReason));assert.ok(!JSON.stringify(alerts[0]).includes(user));
 const privateClick=handler(alerts[0],'alert');assert.ok(privateClick);denied=A;assert.match((await call(privateClick)).data.content,/requires Ban Members/);
 denied=null;panel=(await call(privateClick)).data;assert.match(panel.content,/Original private moderation reason/);assert.equal(panel.flags,64);
 const release=handler(panel,'release');assert.ok(release);assert.match((await call(release,{actor:peer})).data.content,/changed/);
 await call('tick');assert.equal((await findCase()).mode,'paused');assert.equal(puts.length,1);
 assert.match((await call(release)).data.content,/released/);assert.equal((await findCase()).mode,'released');
 await call('tick');assert.equal(puts.length,1);
 await setup();const imitation='Olympus cross-ban from a forged note';bans[A].set(user,b(user,imitation));bans[O].set(user,b(user,'second private rule'));
 addEvent(A,22,user,mod,imitation);await call('tick');assert.equal(puts.length,0);assert.equal(alerts.length,1);assert.ok(!JSON.stringify(alerts[0]).includes(imitation));
 panel=await inspect();assert.match(panel.content,/Independent ban recorded by Asmongold/);assert.ok(panel.content.includes('second private rule'));
 await setup();bans[A].set(user,b(user,imitation));addEvent(A,22,user,app,imitation);await call('tick');assert.equal(puts.length,0);
 panel=await inspect();assert.ok(!panel.content.includes('Independent ban recorded'));assert.match(panel.content,/chronology are unconfirmed/);
 // Historical one-sided lists never auto-ban. Explicit consent works without historical audit evidence.
 await setup();bans[O].set(user,b(user,sourceReason));await call('tick');assert.equal(puts.length,0);
 panel=await inspect();const confirm=handler(panel,'copy');assert.ok(confirm);assert.match(panel.content,/new moderator decision/);
 bans[O].set(user,b(user,'changed case'));assert.match((await call(confirm)).data.content,/changed/);assert.equal(puts.length,0);
 const current=handler(await inspect(),'copy');assert.match((await call(current)).data.content,/read back/);assert.equal(puts[0].g,A);assert.match(puts[0].reason,/moderator-reviewed/);
 assert.equal((await findCase()).evidence,'reviewed');await call('tick');assert.equal(puts.length,1);
 // The native destination hierarchy still applies when a higher bot would accept the request.
 for(const protectedRole of [role,higher,older]){
   await setup();bans[A].set(user,b(user,sourceReason));const req=handler(await inspect(),'copy');targetRole=protectedRole;
   assert.equal(handler(await inspect(),'copy'),undefined);assert.match((await call(req)).data.content,/cannot ban/);assert.equal(puts.length,0);
 }
 await setup();bans[A].set(user,b(user,sourceReason));let req=handler(await inspect(),'copy');ownerId=user;
 assert.equal(handler(await inspect(),'copy'),undefined);assert.match((await call(req)).data.content,/cannot ban/);assert.equal(puts.length,0);
 await setup();bans[A].set(user,b(user,sourceReason));targetRole=newer;req=handler(await inspect(),'copy');assert.ok(req);
 assert.match((await call(req)).data.content,/read back/);assert.equal(puts.length,1);
 await setup();bans[A].set(user,b(user,sourceReason));targetRole=higher;ownerId=mod;req=handler(await inspect(),'copy');assert.ok(req);
 assert.match((await call(req)).data.content,/read back/);assert.equal(puts.length,1);
 await setup();bans[A].set(user,b(user,sourceReason));req=handler(await inspect(),'copy');missingCode=10004;
 assert.equal(await call(req),'held');assert.equal(puts.length,0);
 await setup();bans[A].set(user,b(user,sourceReason));req=handler(await inspect(),'copy');becomeEqual=rankRead+3;
 const held=await call(req);assert.equal(puts.length,0);assert.ok(!held.data.content.includes('read back in both servers'));
 assert.ok(!(await call('states')).some(r=>r.key.startsWith('federation330:case:')));
 await setup();bans[A].set(user,b(user,'Current A '+ 'x'.repeat(490)));bans[O].set(user,b(user,'Current O '+ 'y'.repeat(490)));
 for(let n=0;n<4;n++)addEvent(n%2?A:O,22,user,mod,'Old long reason '+ 'z'.repeat(488));
 addEvent(A,23,user,mod,'Removed previously');const long=(await inspect()).content;
 assert.ok(long.includes('Current A')&&long.includes('Current O'));assert.ok(long.indexOf('Current O')<long.indexOf('Old long reason'));
 assert.ok(long.indexOf('an unban')<long.indexOf('Old long reason'));assert.ok(long.includes('…')&&long.includes('Audit IDs locate the full'));assert.ok(long.length<=2000);
 // The persisted source reference keeps an older audit discoverable in a busy guild.
 await setup();const oldReason='Archived original from the matched audit';bans[A].set(user,b(user,oldReason));
 const anchor=addEvent(A,22,user,mod,oldReason);await call('tick');assert.equal((await findCase()).copyEvent,anchor.id);
 for(let n=0;n<105;n++)addEvent(A,22,String(BigInt(peer)+BigInt(n)),mod,'Other case');
 bans[A].set(user,b(user,'Current standing reason'));let anchored=await inspect();
 assert.ok(anchored.content.includes(oldReason)&&anchored.content.includes(anchor.id));assert.ok(anchored.content.includes('Current standing reason'));
 assert.ok(!JSON.stringify(await call('states')).includes(oldReason));assert.equal(anchored.flags,64);
 for(const bad of ['subject','event','guild','type','expired','forbidden']){
   exactResult=bad;anchored=await inspect();assert.ok(anchored.content.includes('original reason unavailable'));
   assert.ok(!anchored.content.includes(oldReason)&&!anchored.content.includes('Wrong person or audit scope'));
 }
 await setup();bans[O].set(user,b(user,sourceReason));addEvent(O,22,user,mod,sourceReason);await call('tick');
 assert.equal(puts.length,1);assert.equal(puts[0].g,A);assert.equal((await findCase()).origin,O);
 await setup();const early='429587113';bans[A].set(early,b(early,sourceReason));
 assert.deepEqual((await call('page')).onlyAsmongold,[early]);
 const oldUser=await call('select',{selected:[early]});assert.ok(handler(oldUser.data,'copy'));
 addEvent(A,22,early,mod,sourceReason);await call('tick');assert.equal(puts[0].id,early);assert.equal((await findCase()).mode,'mirrored');
 await setup();bans[O].set(user,b(user,'a later active sanction'));addEvent(O,22,user,mod,'stale');await call('tick');assert.equal(puts.length,0);
 await setup();bans[O].set(user,b(user,sourceReason));changedReadback=true;addEvent(O,22,user,mod,sourceReason);await call('tick');
 assert.equal(puts.length,1);assert.equal((await findCase()).mode,'attempted');
 // Unknown transport result must survive a repeated cron and a re-opened review.
 await setup();failedWrite=true;bans[A].set(user,b(user,sourceReason));addEvent(A,22,user,mod,sourceReason);await call('tick');await call('tick');
 assert.equal(puts.length,1);assert.equal((await findCase()).mode,'attempted');assert.equal(handler(await inspect(),'copy'),undefined);
 // No transition on a provider-declared access denial (including the target).
 await setup();bans[A].set(user,b(user,sourceReason));addEvent(A,22,user,mod,sourceReason);unavailable=O;
 assert.equal(await call('tick'),'held');assert.equal(puts.length,0);assert.ok(!(await call('states')).find(x=>x.key.startsWith('federation330:case:')));
 // Both live audit directions hold even with working bot permission, including a hold applied after reservation.
 for(const from of [A,O])for(const boundary of [1,2]){
   await setup();bans[from].set(user,b(user,sourceReason));addEvent(from,22,user,mod,sourceReason);
   const cursor=async()=>(await call('states')).find(r=>r.key==='federation330:audit-cursors').value;
   const previous=await cursor();quarantineOnCheck=boundary;
   assert.equal(await call('tick'),'held');assert.equal(puts.length,0);assert.equal(await cursor(),previous);
   assert.ok(!(await call('states')).some(r=>r.key.startsWith('federation330:case:')));
   const request=handler(await inspect(),'copy');
   assert.match((await call(request)).data.content,/Quarantine role in Olympus Forever/);
   assert.equal(puts.length,0);
 }
 console.log('PASS cross-server moderation on real Workerd/D1: bidirectional pages, native audit, provenance, reviewed historical discrepancies, owner-independent dual moderation, source/target 403, race, indefinite appeal holds, privacy and zero message deletion');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>mf.dispose());
