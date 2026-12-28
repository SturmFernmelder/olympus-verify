'use strict';
// The real Worker handles signed Discord interactions against genuine local D1.
// Only Discord HTTP is simulated. No use of a production credential or guild.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {buildSync}=require('esbuild');
const {Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');
const provider=require('./raid_move416_provider.cjs')();
const replies=[],unexpected=[];
async function outboundService(request){
  const url=new URL(request.url),p=url.pathname.replace(/^\/api\/v10/,'');
  if(url.origin!=='https://discord.com'){unexpected.push(request.method);return new Response(null,{status:403});}
  if(request.method==='GET'&&p==='/__fixture/crew421')return Response.json(replies.at(-1)??null);
  if(request.method==='PATCH'&&/^\/webhooks\/1550176895671341076\/fixture-crew-421-private-\d+\/messages\/@original$/.test(p)){
    const answer=await request.json();
    assert.deepEqual(answer.allowed_mentions,{parse:[]});
    assert.ok(answer.components.length<=5);
    for(const r of answer.components){
      assert.ok(r.components.length<=5);
      for(const c of r.components){
        assert.ok(!c.custom_id||c.custom_id.length<=100);
        if(c.type===3)assert.ok(c.max_values<=c.options.length&&c.options.length<=25);
      }
    }
    replies.push(answer);
    return new Response(null,{status:204});
  }
  if(p==='/guilds/1578862258392408185/members/800000000000000762'&&request.method==='GET')
    return Response.json({user:{id:'800000000000000762',username:'Leader',bot:false},roles:['1578862258501460034'],pending:false});
  if(!['POST','GET'].includes(request.method))unexpected.push(request.method);
  return provider(request,p);
}
(async()=>{
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'raid-crew-421-'));
  const script=buildSync({entryPoints:[path.join(__dirname,'raid_crew421_fixture.mjs')],bundle:true,
    write:false,format:'esm',platform:'browser',target:'es2022',external:['node:async_hooks'],logLevel:'silent'}).outputFiles[0].text;
  const mf=new Miniflare(convertV4MiniflareOptions({
    rootPath:out,script,modules:true,compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],
    cf:false,host:'127.0.0.1',port:0,logRequests:false,log:new Log(LogLevel.WARN),telemetry:{enabled:false},
    unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,resourceTmpPath:path.join(out,'tmp'),
    resourcePersistencePath:path.join(out,'persist'),isolatedResourcePersistencePath:path.join(out,'isolated'),
    d1Databases:['DB'],outboundService
  }));
  try{
    const response=await mf.dispatchFetch('https://fixture.test/'),body=await response.text();
    assert.equal(response.status,200,body.slice(0,2000));
    assert.deepEqual(unexpected,[]);
    const result=JSON.parse(body);
    assert.equal(result.ok,true);
    assert.equal(replies.length,result.calls);
    for(const label of result.checks)console.log('PASS',label);
  }finally{await mf.dispose();}
})().catch(err=>{console.error(err);process.exitCode=1;});
