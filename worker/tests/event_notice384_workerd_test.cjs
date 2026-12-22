'use strict';
// Real Workerd and D1. Only the Discord HTTP boundary is substituted.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {buildSync}=require('esbuild');
const {Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');
const guild='1578862258392408185',bot='1550176895671341076',officer='800000000000000302';
const role='1578862258501460035',botRole='800000000000000303';
const news='1578862259348832431',raid='1578863624179548270';
let mode='ok',serial=0,listRemaining=Infinity;
const messages=new Map(),events=new Map(),writes=[],unexpected=[];
const forum=require('./raid_forum_provider342.cjs')();
async function provider(request){
 const {method}=request,url=new URL(request.url),p=url.pathname.replace(/^\/api\/v10/,'');
 if(url.host!=='discord.com')return refuse();
 const reply=await forum(request,url,p);
 if(reply)return reply;
 function refuse(){unexpected.push(method+' '+p);return new Response(null,{status:403});}
 if(p==='/__fixture/notice384'){
  const requestMode=await request.json();
  mode=requestMode.mode;
  if(mode==='legacy'){
   const m=messages.get('/channels/'+requestMode.channel+'/messages/'+requestMode.id);
   m.embeds[0].description=requestMode.description;
   m.reactions=[{emoji:{id:null,name:'🏖️'},count:3}];
   mode='ok';
  }
  listRemaining=mode==='single-list'?1:mode==='list-held'?0:Infinity;
  if(mode==='single-list'||mode==='list-held')mode='native';
  if(mode==='reset'){mode='ok';messages.clear();events.clear();return Response.json(writes.splice(0));}
  return Response.json(writes);
 }
 if(p==='/applications/'+bot+'/emojis'&&method==='GET')return Response.json({items:[
  {id:'900000000000003901',name:'olv_class_mage',animated:false,available:true,managed:false},
  {id:'900000000000003902',name:'olv_class_rogue',animated:false,available:true,managed:false}
 ]});
 const native='/guilds/'+guild+'/scheduled-events';
 if(p===native&&method==='GET')return listRemaining-- > 0 ? Response.json([...events.values()]):new Response(null,{status:429});
 if(events.has(p)&&method==='GET')return Response.json(events.get(p));
 if(p===native&&method==='POST'){
  const body=await request.json(),id=String(910000000000000001n+BigInt(serial++));
  const ev={...body,id,creator_id:bot,guild_id:guild,status:1};
  events.set(p+'/'+id,ev);
  writes.push({method,id,body,native:true});
  return Response.json(ev,{status:201});
 }
 if(method==='GET'){
  if(p==='/users/@me')return Response.json({id:bot,bot:true});
  if(p==='/guilds/'+guild)return Response.json({id:guild,owner_id:officer,roles:[
   {id:guild,permissions:'0'},{id:botRole,permissions:mode==='denied'?'84992':mode==='native'?String(216064n|(1n<<44n)):'216064'},{id:role,permissions:'0'}]});
  if(p==='/guilds/'+guild+'/members/'+officer){
   const user={id:mode==='impostor'?bot:officer,username:'sun_captain',global_name:'Sun Captain'};
   if(mode==='unsafe')user.global_name='@everyone https://example.org <@'+officer+'>';
   return Response.json({user:mode==='missing-name'?{id:officer}:user,
    nick:mode==='unsafe'?'@here':mode==='missing-name'?null:'Beach Organizer',roles:mode==='demoted'?[]:[role]});
  }
  if(p==='/guilds/236932545793490944/members/'+officer)return Response.json({user:{id:officer,username:'sun_captain'},roles:['1552077551839617104']});
  if(p==='/guilds/'+guild+'/members/'+bot)return Response.json({user:{id:bot,bot:true},
   roles:mode==='quarantine'?[botRole,'1579159787281850475']:[botRole]});
  if(messages.has(p)){
   const m=messages.get(p);
   if(mode==='changed-creator')return Response.json({...m,embeds:[{...m.embeds[0],description:m.embeds[0].description+'\nCreated by someone else'}]});
   return Response.json(mode==='tampered'?{...m,content:'Foreign edit'}:m);
  }
 }
 for(const channel of [news,raid]){
  const room='/channels/'+channel;
  if(p===room&&method==='GET')return Response.json({id:channel,guild_id:guild,type:5,permission_overwrites:[],
   name:channel===news?'announcements':'raid-announcements'});
  if((method==='POST'&&p===room+'/messages')||(method==='PATCH'&&messages.has(p)&&p.startsWith(room+'/messages/'))){
   const body=await request.json();
   const id=method==='POST'?String(900000000000000001n+BigInt(serial++)):messages.get(p).id;
   const reactions=messages.get(p)?.reactions;
   writes.push({channel,method,id,body,reactions});
   if(mode==='refused')return new Response(null,{status:403});
   const value={...body,id,type:0,guild_id:guild,channel_id:channel,author:{id:bot,bot:true},reactions,
    embeds:body.embeds.map(b=>({...b,type:'rich',content_scan_version:4})),components:body.components.map((row,i)=>({...row,id:i+1,
     components:row.components.map((b,j)=>({...b,id:j+2}))})),mentions:[],mention_roles:[],attachments:[],
    mention_everyone:mode==='unexpected-ping'||body.allowed_mentions.parse.includes('everyone')&&body.content.includes('@everyone')};
   messages.set(room+'/messages/'+id,value);
   return mode==='lost'?new Response(null,{status:502}):Response.json(value);
  }
 }
 return refuse();
}
(async()=>{
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'olympus-event-notice-'));
 const script=buildSync({entryPoints:[path.join(__dirname,'event_notice384_fixture.mjs')],bundle:true,
  write:false,format:'esm',platform:'browser',target:'es2022',external:['node:async_hooks'],logLevel:'silent'}).outputFiles[0].text;
 const mf=new Miniflare(convertV4MiniflareOptions({
  rootPath:out,script,modules:true,compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],
  cf:false,host:'127.0.0.1',port:0,logRequests:false,log:new Log(LogLevel.NONE),telemetry:{enabled:false},
  unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,resourceTmpPath:path.join(out,'tmp'),
  resourcePersistencePath:path.join(out,'persist'),isolatedResourcePersistencePath:path.join(out,'isolated'),
  d1Databases:['DB','CALENDAR','FILL'],outboundService:provider,
 }));
 try{
  const r=await mf.dispatchFetch('https://fixture.test/'),body=await r.text();
  assert.deepEqual(unexpected,[]);
  assert.equal(r.status,200,body.slice(0,2000));
  const checks=JSON.parse(body);
  for(const label of checks)console.log('PASS',label);
  console.log(checks.length,'event notice checks passed in Workerd/D1');
 }finally{await mf.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1;});
