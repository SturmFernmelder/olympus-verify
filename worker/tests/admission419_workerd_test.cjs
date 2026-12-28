'use strict';
// Run with node tests/admission419_workerd_test.cjs. No external requests.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {buildSync}=require('esbuild');
const {Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');

(async()=>{
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'admission419-'));
  const script=buildSync({entryPoints:[path.join(__dirname,'admission419_fixture.mjs')],bundle:true,
    write:false,format:'esm',platform:'browser',target:'es2022',external:['node:async_hooks'],logLevel:'silent'}).outputFiles[0].text;
  const databases=['canonical','physical','legacy'];
  let attempted=false;
  const mf=new Miniflare(convertV4MiniflareOptions({
    rootPath:out,script,modules:true,compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],
    cf:false,host:'127.0.0.1',port:0,logRequests:false,log:new Log(LogLevel.WARN),telemetry:{enabled:false},
    unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,resourceTmpPath:path.join(out,'tmp'),
    resourcePersistencePath:path.join(out,'persist'),isolatedResourcePersistencePath:path.join(out,'isolated'),
    d1Databases:databases,outboundService:()=>{attempted=true;return new Response(null,{status:403});},
  }));
  try{
    for(const db of databases){
      const response=await mf.dispatchFetch('https://fixture.test/'+db),body=await response.text();
      assert.equal(response.status,200,body.slice(0,1000));
      const result=JSON.parse(body);
      // Real D1 counters, not a wall-time race on busy test hosts. The old
      // proof read over 15k rows on this schema, even with no user traffic.
      assert.equal(result.rows.length,6);
      assert.ok(result.rows.every(n=>Number.isInteger(n)&&n>0&&n<=8000),'catalogue read budget');
      assert.ok(result.sqlMs.every(n=>Number.isFinite(n)&&n>=0));
      assert.equal(attempted,false);
      console.log('PASS',JSON.stringify(result));
    }
  }finally{await mf.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1;});
