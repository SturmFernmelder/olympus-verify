'use strict';
// Run with node tests/raid_menu418_workerd_test.cjs. Only Discord is substituted.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {buildSync}=require('esbuild');
const {Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');
const unexpected=[];
let mode,gate,seen;
async function provider(request){
  const url=new URL(request.url),p=url.pathname;
  if(url.origin==='https://discord.com'){
    if(request.method==='POST'&&p.startsWith('/__fixture/menu418/')){
      const action=p.split('/').at(-1);
      if(action==='read')return Response.json(seen);
      if(action==='release')gate.resolve();
      else{
        mode=action;
        gate=Promise.withResolvers();
        seen={reads:0,updates:[],expired:false};
      }
      return Response.json({});
    }
    if(request.method==='GET'&&/^\/api\/v10\/guilds\/(?:236932545793490944|1578862258392408185)\/members\/800000000000000101$/.test(p)){
      if(++seen.reads===1&&mode==='slow'){
        // Simulate a member read which lasts beyond Discord's initial callback limit.
        const timeout=setTimeout(()=>{seen.expired=true;gate.resolve();},3200);
        try{await gate.promise;}finally{clearTimeout(timeout);}
      }
      if(mode==='denied')return Response.json({},{status:403});
      return Response.json({user:{id:'800000000000000101',username:'Tester'},roles:['1552077551839617104']});
    }
    if(request.method==='PATCH'&&p==='/api/v10/webhooks/1550176895671341076/fixture-menu-418-only-private/messages/@original'){
      seen.updates.push(await request.json());
      return new Response(null,{status:204});
    }
  }
  unexpected.push(request.method);
  return new Response(null,{status:403});
}
(async()=>{
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'raid-menu-418-'));
  const script=buildSync({entryPoints:[path.join(__dirname,'raid_menu418_fixture.mjs')],bundle:true,
    write:false,format:'esm',platform:'browser',target:'es2022',external:['node:async_hooks'],logLevel:'silent'}).outputFiles[0].text;
  const mf=new Miniflare(convertV4MiniflareOptions({
    rootPath:out,script,modules:true,compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],
    cf:false,host:'127.0.0.1',port:0,logRequests:false,log:new Log(LogLevel.WARN),telemetry:{enabled:false},
    unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,resourceTmpPath:path.join(out,'tmp'),
    resourcePersistencePath:path.join(out,'persist'),isolatedResourcePersistencePath:path.join(out,'isolated'),
    d1Databases:['DB'],outboundService:provider
  }));
  try{
    const response=await mf.dispatchFetch('https://fixture.test/'),body=await response.text();
    assert.equal(response.status,200,body.slice(0,2000));
    const result=JSON.parse(body);
    assert.deepEqual(unexpected,[]);
    for(const [key,re] of [['create',/Choose a time zone/],['assign',/Only officer waitlist/]]){
      const check=result[key];
      assert.equal(check.expired,false,key+' waited for live membership before acknowledging');
      assert.deepEqual(check.initial,{type:6});
      assert.ok(check.reads>=3);
      assert.equal(check.updates.length,1);
      assert.match(JSON.stringify(check.updates),re);
      console.log('PASS',key,'acknowledged before member response, one authorized private update');
    }
    assert.deepEqual(result.replay.initial,{type:6});
    assert.equal(result.replay.reads,0);
    assert.deepEqual(result.replay.updates,[]);
    assert.deepEqual(result.overload.initial,{type:6});
    assert.equal(result.overload.early,true);
    assert.equal(result.overload.proofs,2);
    assert.equal(result.overload.claims,1);
    assert.equal(result.overload.updates.length,1);
    assert.match(JSON.stringify(result.overload.updates),/Choose a time zone/);
    assert.deepEqual(result.window.initial,{type:6});
    assert.equal(result.window.proofs,2);
    assert.equal(result.window.claims,1);
    assert.equal(result.window.updates.length,1);
    assert.match(JSON.stringify(result.window.updates),/Only officer waitlist/);
    assert.deepEqual(result.persistent.initial,{type:6});
    assert.equal(result.persistent.proofs,2);
    assert.equal(result.persistent.claims,0);
    assert.equal(result.persistent.reads,0);
    assert.deepEqual(result.persistent.updates,[]);
    assert.equal(result.privacy.blocked,2);
    assert.equal(result.privacy.claims,0);
    assert.equal(result.lost.claims,1);
    for(const key of ['privacy','lost','lostReplay']){
      assert.deepEqual(result[key].initial,{type:6});
      assert.equal(result[key].reads,0);
      assert.deepEqual(result[key].updates,[]);
    }
    assert.equal(result.menu.claims,1);
    assert.equal(result.menu.blocked,1);
    assert.equal(result.menu.updates.length,1);
    assert.deepEqual(result.menu.updates[0].components,[]);
    assert.deepEqual(result.menu.updates[0].embeds,[]);
    assert.match(result.menu.updates[0].content,/could not load/);
    assert.equal(result.rotate.changed,true);
    assert.deepEqual(result.rotate.updates,[]);
    console.log('PASS queue and window recovery, bounded preclaim holds, lost claim, postclaim private refusal and changed generation');
    for (const response of [result.forged,result.create,result.assign]) {
      assert.equal(response.cache,'no-store, no-transform');
      assert.equal(response.frame,'DENY');
    }
    assert.equal(result.forged.status,401);
    assert.equal(result.forged.reads,0);
    assert.deepEqual(result.forged.updates,[]);
    assert.deepEqual(result.denied.initial,{type:6});
    assert.equal(result.denied.updates.length,1);
    assert.deepEqual(result.denied.updates[0].components,[]);
    assert.deepEqual(result.denied.updates[0].embeds,[]);
    assert.match(result.denied.updates[0].content,/access/i);
    assert.deepEqual(result.public.initial,{type:5,data:{flags:64}});
    assert.equal(result.modal.initial.type,9);
    assert.deepEqual(result.modal.updates,[]);
    for(const check of Object.values(result))for(const u of check.updates??[])assert.deepEqual(u.allowed_mentions,{parse:[]});
    assert.deepEqual(result.counts,{events:1,signups:0});
    console.log('PASS replay, signature, denial, public fallback, immediate modal, no mentions or calendar changes');
  }finally{await mf.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1;});
