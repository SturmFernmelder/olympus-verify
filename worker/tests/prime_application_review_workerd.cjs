'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {buildSync}=require('esbuild'),{Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');
(async()=>{
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'olympus-prime-review-'));
 const script=buildSync({entryPoints:[path.join(__dirname,'prime_application_review_fixture.mjs')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',external:['node:async_hooks'],logLevel:'silent'}).outputFiles[0].text;
 const mf=new Miniflare(convertV4MiniflareOptions({rootPath:out,script,modules:true,compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],cf:false,host:'127.0.0.1',port:0,logRequests:false,log:new Log(LogLevel.NONE),telemetry:{enabled:false},unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,resourceTmpPath:path.join(out,'tmp'),resourcePersistencePath:path.join(out,'persist'),isolatedResourcePersistencePath:path.join(out,'isolated'),d1Databases:['DB'],outboundService:async r=>{
   const url=new URL(r.url);assert.equal(url.origin,'https://discord.com');assert.equal(r.method,'GET');
   const auth=r.headers.get('Authorization');
   assert(['Bot synthetic-review','Bot synthetic-review-revoke','Bot synthetic-raider-blocked','Bot synthetic-raider-timeout','Bot synthetic-raider-malformed-timeout','Bot synthetic-raider-expired-timeout','Bot synthetic-raider-revoke','Bot synthetic-raider-depart'].includes(auth));
   if(auth==='Bot synthetic-review-revoke') assert.equal((await mf.dispatchFetch('https://fixture.test/revoke')).status,204);
   if(auth==='Bot synthetic-raider-revoke') assert.equal((await mf.dispatchFetch('https://fixture.test/revoke-raider')).status,204);
   if(auth==='Bot synthetic-raider-depart') assert.equal((await mf.dispatchFetch('https://fixture.test/depart-raider')).status,204);
   const m=/^\/api\/v10\/guilds\/236932545793490944\/members\/(70000000000000000[1-6]|207680002987130880)$/.exec(url.pathname);assert(m);
   const id=m[1],roles=id.endsWith('2')?['571363393555136512']:id.endsWith('4')?['1554262223038324840']:[];
   if(auth==='Bot synthetic-raider-blocked')roles.push('1399774654893133864');
   const communication_disabled_until=auth==='Bot synthetic-raider-timeout'?new Date(Date.now()+60000).toISOString():auth==='Bot synthetic-raider-malformed-timeout'?'invalid':auth==='Bot synthetic-raider-expired-timeout'?new Date(Date.now()-60000).toISOString():null;
   return Response.json({user:{id},roles,communication_disabled_until});
 }}));
 try{
   const r=await mf.dispatchFetch('https://fixture.test/');
   const body=await r.text();assert.equal(r.status,200,body.slice(0,2600));
   const checks=JSON.parse(body);for(const name of checks)console.log('PASS '+name);
   console.log(checks.length+' scoped PRIME review checks passed on genuine Workerd/D1.');
 }finally{await mf.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1;});
