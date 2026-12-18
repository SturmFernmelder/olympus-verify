'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {buildSync}=require('esbuild');
const {Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');
const guild='1578862258392408185',bot='1550176895671341076',channel='1578862259348832431',owner='800000000000000392';
const quarantine='1579159787281850475',appRole='1580569808502792376',id='1583477029782514000';
const server='/guilds/'+guild,room='/channels/'+channel,messages=room+'/messages',unexpected=[];
let mode,requests=[],post,message,signal;
async function provider(req){
  const url=new URL(req.url),method=req.method,p=url.pathname.replace(/^\/api\/v10/,'');
  function reject(){unexpected.push(method+' '+p);return new Response(null,{status:403});}
  if(url.search)return reject();
  if(url.origin==='https://fixture.test'&&p==='/control'&&method==='POST'){
    const next=await req.json();
    if(next.mode){mode=next.mode;requests=[];post=message=signal=null;}
    return Response.json({requests,post,signal});
  }
  if(url.origin==='https://olympus-verify.roach-council.workers.dev'&&method==='POST'&&p==='/internal/roles242/continue'){
    if(signal||req.headers.has('authorization'))return reject();
    signal={url:req.url,body:await req.text(),signature:req.headers.get('X-Olympus-Role-Continuation')};
    return new Response(null,{status:202});
  }
  if(url.origin!=='https://discord.com'||!url.pathname.startsWith('/api/v10/')||req.headers.get('authorization')!=='Bot synthetic')return reject();
  requests.push([method,p]);
  if(method==='GET'){
    if(p==='/users/@me')return Response.json({id:mode==='otherBot'?owner:bot,bot:true});
    if(p===server)return Response.json({id:guild,owner_id:owner,roles:[
      {id:guild,permissions:'66560'},{id:appRole,permissions:mode==='readOnly'?'0':'2048'},{id:quarantine,permissions:'0'}]});
    if(p===server+'/members/'+bot)return Response.json({user:{id:bot,bot:true},roles:mode==='quarantine'?[appRole,quarantine]:[appRole]});
    if(p==='/guilds/236932545793490944/members/'+owner)return new Response(null,{status:404});
    if(p===room)return Response.json({id:channel,type:mode==='wrongType'?0:5,guild_id:mode==='wrongGuild'?owner:guild,
      name:mode==='renamed'?'archive':'announcements',permission_overwrites:mode==='private'?
        [{id:guild,type:0,allow:'0',deny:'1024'},{id:appRole,type:0,allow:'1024',deny:'0'}]:[]});
    if(p===messages+'/'+id&&message){
      if(mode==='lostRead')return new Response(null,{status:503});
      if(mode==='otherId')return Response.json({...message,id:owner});
      if(mode==='otherAuthor')return Response.json({...message,author:{id:owner,bot:true}});
      if(mode==='mutedOff')return Response.json({...message,flags:0});
      if(mode==='modified')return Response.json({...message,content:'changed'});
      if(mode==='disabled')message.components[0].components[0].disabled=true;
      return Response.json(message);
    }
  }
  if(method==='POST'&&p===messages&&!post){
    post=await req.json();
    if(mode==='lostSend')return new Response(null,{status:502});
    if(mode==='refused')return new Response(null,{status:403});
    message={id,channel_id:channel,author:{id:bot,bot:true},type:0,content:post.content,flags:post.flags,
      components:structuredClone(post.components),mentions:[],mention_roles:[],mention_everyone:false,embeds:[],attachments:[]};
    if(mode==='invalidAck')message.channel_id=owner;
    return Response.json(message);
  }
  return reject();
}
(async()=>{
  const script=buildSync({entryPoints:[path.join(__dirname,'forever_reminder392_fixture.mjs')],bundle:true,
    write:false,format:'esm',platform:'browser',target:'es2022',external:['node:async_hooks']}).outputFiles[0].text;
  const mf=new Miniflare(convertV4MiniflareOptions({script,modules:true,compatibilityDate:'2026-09-01',
    compatibilityFlags:['nodejs_compat'],host:'127.0.0.1',port:0,cf:false,log:new Log(LogLevel.NONE),logRequests:false,
    telemetry:{enabled:false},unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,
    d1Databases:['DB'],outboundService:provider}));
  try{
    assert.equal(await (await mf.dispatchFetch('https://fixture.test/setup')).text(),'ready');
    const callback=await (await mf.getWorker()).scheduled({cron:'* * * * *'});
    assert.equal(callback.outcome,'ok');
    assert.equal(callback.noRetry,true);
    const response=await mf.dispatchFetch('https://fixture.test/'),body=await response.text();
    assert.deepEqual(unexpected,[]);
    assert.equal(response.status,200,body.slice(0,2000));
    const checks=JSON.parse(body);
    for(const check of checks)console.log('PASS',check);
    console.log(checks.length,'Forever reminder checks passed in Workerd/D1');
  }finally{await mf.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1;});
