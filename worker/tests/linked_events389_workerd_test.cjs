'use strict';
// The 17 December 2026 request is scoped to existing native listings.
// Intercept Discord HTTP only. A post, DM, invite or signup API call fails this test.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {buildSync}=require('esbuild');
const {Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');
const guild='1578862258392408185',bot='1550176895671341076',leader='1578862258501460035',botRole='800000000000000389';
const scope='/guilds/'+guild,events=scope+'/scheduled-events';
let mode='ok',actor,listing,inventory,writes=[],reads=[],eventCalls=[];
const unexpected=[];
async function provider(request){
  const {method}=request,url=new URL(request.url),p=url.pathname.replace(/^\/api\/v10/,'');
  function reject(){unexpected.push(method+' '+p);return new Response(null,{status:403});}
  if(url.host!=='discord.com'||url.search)return reject();
  if(p==='/__fixture/linked389'&&method==='POST'){
    const command=await request.json();
    if(command.reset){
      ({actor,listing,inventory=[],mode='ok'}=command);
      writes=[];reads=[];eventCalls=[];
    }else if(command.mode)mode=command.mode;
    return Response.json({listing,writes,reads,eventCalls});
  }
  if(method==='GET'){
    reads.push(p);
    if(p==='/users/@me')return Response.json({id:bot,bot:true});
    if(p===scope)return Response.json({id:guild,owner_id:actor,roles:[
      {id:guild,permissions:'0'},{id:leader,permissions:'0'},
      {id:botRole,permissions:String(mode==='createOnly'?1n<<44n:1n<<33n)}]});
    if(p===scope+'/members/'+bot)return Response.json({user:{id:bot,bot:true},
      roles:mode==='quarantine'?[botRole,'1579159787281850475']:[botRole]});
    if(p===scope+'/members/'+actor)return Response.json({user:{id:actor,bot:false},roles:mode==='demoted'?[]:[leader]});
    if(p===events){
      eventCalls.push('inventory');
      return mode==='unavailable'?new Response(null,{status:429}):Response.json([listing,...inventory]);
    }
    if(p===events+'/'+listing.id){
      eventCalls.push('read');
      if(mode==='raced')return Response.json({...listing,description:'Unrelated replacement'});
      if(mode==='lateEdit')return Response.json({...listing,name:'Different event with the same links'});
      // The original .389 pass ran out of reads before the edit. Allow one
      // detail verification before PATCH and simulate a separate readback limit.
      if(mode==='oneDetail'&&!writes.length&&reads.filter(r=>r===p).length>1||
         mode==='postLimit'&&writes.length)return new Response(null,{status:429});
      return Response.json(listing);
    }
  }
  if(method==='PATCH'&&p===events+'/'+listing.id){
    eventCalls.push('patch');
    const body=await request.json();
    writes.push({id:listing.id,body});
    if(mode==='dropped')return new Response(null,{status:502});
    listing={...listing,...body};
    if(mode==='lost')return new Response(null,{status:502});
    return Response.json(listing);
  }
  return reject();
}
(async()=>{
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'olympus-linked-events-'));
  const script=buildSync({entryPoints:[path.join(__dirname,'linked_events389_fixture.mjs')],bundle:true,
    write:false,format:'esm',platform:'browser',target:'es2022',external:['node:async_hooks'],logLevel:'silent'}).outputFiles[0].text;
  const mf=new Miniflare(convertV4MiniflareOptions({
    rootPath:out,script,modules:true,compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],
    cf:false,host:'127.0.0.1',port:0,logRequests:false,log:new Log(LogLevel.NONE),telemetry:{enabled:false},
    unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,resourceTmpPath:path.join(out,'tmp'),
    resourcePersistencePath:path.join(out,'persist'),isolatedResourcePersistencePath:path.join(out,'isolated'),
    d1Databases:['DB'],outboundService:provider,
  }));
  try{
    const r=await mf.dispatchFetch('https://fixture.test/'),body=await r.text();
    assert.deepEqual(unexpected,[]);
    assert.equal(r.status,200,body.slice(0,1800));
    const checks=JSON.parse(body);
    for(const label of checks)console.log('PASS',label);
    console.log(checks.length,'linked event checks passed in Workerd/D1');
  }finally{await mf.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1;});
