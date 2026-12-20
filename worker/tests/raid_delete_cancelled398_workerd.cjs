'use strict';
// Standalone local integration check. Never contact Discord or the deployed Worker.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {buildSync}=require('esbuild');
const {Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');
(async()=>{
 const unexpected=[];
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'olympus-delete-cancelled-'));
 const script=buildSync({entryPoints:[path.join(__dirname,'raid_delete_cancelled398_runtime.mjs')],bundle:true,
  write:false,format:'esm',platform:'browser',target:'es2022',external:['node:async_hooks'],logLevel:'silent'}).outputFiles[0].text;
 const mf=new Miniflare(convertV4MiniflareOptions({
  rootPath:out,script,modules:true,compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],
  cf:false,host:'127.0.0.1',port:0,logRequests:false,log:new Log(LogLevel.NONE),telemetry:{enabled:false},
  unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,resourceTmpPath:path.join(out,'tmp'),
  resourcePersistencePath:path.join(out,'persist'),isolatedResourcePersistencePath:path.join(out,'isolated'),
  d1Databases:['DB'],outboundService:async request=>{
   const {hostname,pathname}=new URL(request.url);
   if(request.method==='GET'&&hostname==='discord.com'&&/^\/api\/v10\/guilds\/\d+\/members\/\d+$/.test(pathname))
    return Response.json({user:{id:pathname.split('/').pop(),username:'synthetic'},roles:[]});
   unexpected.push([request.method,hostname,pathname]);
   return new Response(null,{status:403});
  }
 }));
 try{
  const r=await mf.dispatchFetch('https://fixture.test/'),body=await r.text();
  assert.equal(r.status,200,body.slice(0,2000));
  assert.deepEqual(unexpected,[]);
  const checks=JSON.parse(body);
  for(const label of checks)console.log('PASS',label);
  console.log(checks.length,'cancelled listing checks passed in Workerd/D1');
 }finally{await mf.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1;});
