'use strict';
const announcements=[];
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {buildSync}=require('esbuild'),{Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');
(async()=>{
 const notices=[];
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'olympus-prime-review-'));
 const script=buildSync({entryPoints:[path.join(__dirname,'prime_application_review_fixture.mjs')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',external:['node:async_hooks'],logLevel:'silent'}).outputFiles[0].text;
 const mf=new Miniflare(convertV4MiniflareOptions({rootPath:out,script,modules:true,compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],cf:false,host:'127.0.0.1',port:0,logRequests:false,log:new Log(LogLevel.NONE),telemetry:{enabled:false},unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,resourceTmpPath:path.join(out,'tmp'),resourcePersistencePath:path.join(out,'persist'),isolatedResourcePersistencePath:path.join(out,'isolated'),d1Databases:['DB'],outboundService:async r=>{
   const url=new URL(r.url);assert.equal(url.origin,'https://discord.com');
   const auth=r.headers.get('Authorization');
   if(auth==='Bot synthetic-portal'){
     const room='1578862259348832431',base='/api/v10/channels/'+room;
     if(url.pathname===base&&r.method==='GET')return Response.json({id:room,guild_id:'1578862258392408185',type:5,name:'announcements'});
     if(url.pathname===base+'/messages'&&r.method==='POST'){
       const item=await r.json();announcements.push(item);
       return Response.json({id:'600000000000000001',channel_id:room,mention_everyone:true});
     }
   }
   assert(['Bot synthetic-portal','Bot synthetic-review','Bot synthetic-review-revoke','Bot synthetic-raider-blocked','Bot synthetic-raider-timeout','Bot synthetic-raider-malformed-timeout','Bot synthetic-raider-expired-timeout','Bot synthetic-raider-revoke','Bot synthetic-raider-depart'].includes(auth));
   if(auth==='Bot synthetic-review-revoke') assert.equal((await mf.dispatchFetch('https://fixture.test/revoke')).status,204);
   if(auth==='Bot synthetic-raider-revoke') assert.equal((await mf.dispatchFetch('https://fixture.test/revoke-raider')).status,204);
   if(auth==='Bot synthetic-raider-depart') assert.equal((await mf.dispatchFetch('https://fixture.test/depart-raider')).status,204);
   if(r.method==='POST'){
     assert.equal(url.pathname,'/api/v10/channels/1554264944747216977/messages');
     const msg=await r.json();notices.push(msg);
     if(msg.allowed_mentions.users[0]==='700000000000000009')return Response.json({missing_message_id:true});
     return Response.json({id:'60000000000000000'+notices.length});
   }
   assert.equal(r.method,'GET');
   if(url.pathname==='/api/v10/channels/1554264944747216977')return Response.json({id:'1554264944747216977',guild_id:'236932545793490944',type:0});
   const forever=/^\/api\/v10\/guilds\/1578862258392408185\/members\/(70000000000000000[1-9]|207680002987130880)$/.exec(url.pathname);
   if(forever)return Response.json({user:{id:forever[1]},roles:auth==='Bot synthetic-portal'&&forever[1].endsWith('5')?['1579150288793636955']:auth==='Bot synthetic-portal'&&forever[1].endsWith('4')?['1578862258501460035']:forever[1]==='207680002987130880'?['1578862258501460035']:[]});
   const m=/^\/api\/v10\/guilds\/236932545793490944\/members\/(70000000000000000[1-9]|207680002987130880)$/.exec(url.pathname);assert(m);
   const id=m[1],roles=id.endsWith('2')?['571363393555136512']:id.endsWith('4')?['1554262223038324840']:[];
   if(auth==='Bot synthetic-raider-blocked')roles.push('1399774654893133864');
   const communication_disabled_until=auth==='Bot synthetic-raider-timeout'?new Date(Date.now()+60000).toISOString():auth==='Bot synthetic-raider-malformed-timeout'?'invalid':auth==='Bot synthetic-raider-expired-timeout'?new Date(Date.now()-60000).toISOString():null;
   return Response.json({user:{id},roles,communication_disabled_until});
 }}));
 try{
   const r=await mf.dispatchFetch('https://fixture.test/');
   const body=await r.text();assert.equal(r.status,200,body.slice(0,2600));
   assert.equal(announcements.length,1);
   const [item]=announcements;
   assert.deepEqual(item.allowed_mentions,{parse:['everyone']});
   assert.equal(item.enforce_nonce,true);
   assert(item.content.includes('@everyone')&&!JSON.stringify(item).includes('@here')&&!JSON.stringify(item).includes('Body only'));
   const alert=notices.pop();
   assert.deepEqual(alert.allowed_mentions,{parse:[],users:['700000000000000007']});
   assert(alert.content.includes('New raid signups')&&alert.content.includes('/community/raid-planner'));
   assert.doesNotMatch(JSON.stringify(alert),/secret date|fixture|memo|trial|accepted|applicant|reviewer|@everyone|@here|@&/i);
   const recipients=['7','9','7','7','4','5','9','2','2'].map(suffix=>'70000000000000000'+suffix);
   assert.equal(notices.length,recipients.length);
   for(const [n,msg] of notices.entries()){
     const recipient=recipients[n];
     assert.deepEqual(Object.keys(msg).sort(),['allowed_mentions','components','content']);
     assert.deepEqual(msg.allowed_mentions,{parse:[],users:[recipient]});
     assert(msg.content.startsWith('<@'+recipient+'> You have an Olympus update'));
     assert.doesNotMatch(JSON.stringify(msg),/raider|fixture|memo|trial|accepted|applicant|reviewer|@everyone|@here|@&/i);
     assert.equal(msg.components[0].components[0].custom_id,'primeapp:next-steps');
   }
   const checks=JSON.parse(body);for(const name of checks)console.log('PASS '+name);
   console.log(checks.length+' scoped PRIME review checks passed on genuine Workerd/D1.');
 }finally{await mf.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1;});
