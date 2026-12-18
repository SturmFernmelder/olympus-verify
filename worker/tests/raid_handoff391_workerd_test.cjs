'use strict';
// Only these two existing Discord messages may be edited. All other writes,
// including a callback to the source service, must fail the test.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {buildSync}=require('esbuild');
const {Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');
const guild='1578862258392408185',source='236932545793490944',bot='1550176895671341076';
const room='1578863624179548270',forum='1578862259348832438',helper='579155972115660803';
const posts=new Map([['1580752485042233465','1580752332336136255'],['1580752989419864275','1580753084014010443']]);
const requests=[],unexpected=[],patches=[];
let mode='ok',thread,message,actor,starts;
async function provider(request){
  const {method}=request,url=new URL(request.url),p=url.pathname.replace(/^\/api\/v10/,'');
  function reject(){unexpected.push(method+' '+p);return new Response(null,{status:403});}
  if(url.search||url.protocol!=='https:')return reject();
  if(url.origin==='https://fixture.test'&&p==='/control'&&method==='POST'){
    const command=await request.json();
    if(command.reset){
      ({thread,message,actor,starts}=command);
      requests.length=patches.length=0;
      mode='ok';
    }else if(command.mode)mode=command.mode;
    return Response.json({requests,patches,message});
  }
  const original=posts.get(thread);
  if(!original)return reject();
  requests.push([method,p]);
  if(url.origin==='https://raid-helper.xyz'){
    if(method!=='GET'||p!=='/api/v4/events/'+thread||request.headers.has('authorization')||
       request.headers.has('cookie')||request.body)return reject();
    if(mode==='limited')return new Response(null,{status:429});
    if(mode==='badJSON')return new Response('{');
    const roles=['Tank','Healer','Melee','Ranged','Bench','Tentative','Absence'];
    if(mode==='empty')roles.length=0;
    if(mode==='extra'||mode==='lost')roles.push('Tank');
    const signUps=roles.map((className,i)=>({userId:String(810000000000000000n+BigInt(i)),className,status:'primary',
      position:i+1,entryTime:starts-3600+i,
      name:'Vendor secret',note:'Private provider note @everyone'}));
    if(mode==='duplicate')signUps.push({...signUps[0],className:'Healer'});
    if(mode==='unusable')signUps.push({...signUps[1],userId:'bad'}, {...signUps[1],userId:'811111111111111111',status:'alternate'});
    if(mode==='oversize')while(signUps.length<501)signUps.push(signUps[0]);
    return Response.json({id:thread,title:'Vendor secret @everyone',serverId:mode==='otherGuild'?source:guild,
      channelId:mode==='otherPost'?forum:thread,channelType:'post',startTime:starts+(mode==='moved'?60:0),
      endTime:starts+(mode==='short'?10800:14400),signUps});
  }
  if(url.origin!=='https://discord.com')return reject();
  const target='/channels/'+room+'/messages/'+message.id;
  if(method==='GET'){
    if(p==='/users/@me')return Response.json({id:bot,bot:true});
    if(p==='/guilds/'+guild)return Response.json({id:guild,owner_id:'800000000000000391',
      roles:[{id:guild,permissions:'84992'},{id:'1579159787281850475',permissions:'0'}]});
    if(p==='/channels/'+room)return Response.json({id:room,type:5,guild_id:guild,permission_overwrites:[]});
    if(p==='/channels/'+forum)return Response.json({id:forum,type:15,guild_id:guild,permission_overwrites:
      mode==='noViewer'||mode==='noBot'?[{type:1,id:mode==='noViewer'?actor:bot,allow:'0',deny:'65536'}]:[]});
    if(p==='/channels/'+thread)return Response.json({id:thread,type:11,owner_id:helper,
      parent_id:mode==='formerThread'?room:forum,guild_id:guild,thread_metadata:{locked:mode==='locked',archived:mode==='archived'}});
    if(p==='/guilds/'+guild+'/members/'+bot)return Response.json({user:{id:bot,bot:true},roles:mode==='quarantine'?['1579159787281850475']:[]});
    if(p==='/guilds/'+guild+'/members/'+actor||p==='/guilds/'+source+'/members/'+actor){
      if(mode==='departed')return new Response(null,{status:404});
      return Response.json({user:{id:actor,bot:false,username:'organizer'},roles:[],pending:false});
    }
    if(p===target){
      if(mode==='foreign')return Response.json({...message,author:{id:helper,bot:true}});
      if(mode==='tamper')return Response.json({...message,embeds:message.embeds.map(e=>({...e,description:'Tampered summary'}))});
      return Response.json(message);
    }
  }
  if(method==='PATCH'&&p===target&&message.id===original){
    const body=await request.json();
    patches.push(body);
    if(JSON.stringify(body.allowed_mentions)!=='{"parse":[]}'||/@everyone|@here|<@|Vendor secret|Private provider note|Hidden player|81000000000000000/.test(JSON.stringify(body)))return reject();
    message={...message,...body};
    if(mode==='lost')return new Response(null,{status:502});
    return Response.json(message);
  }
  return reject();
}
(async()=>{
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'olympus-raid-handoff-'));
  const script=buildSync({entryPoints:[path.join(__dirname,'raid_handoff391_fixture.mjs')],bundle:true,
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
    console.log(checks.length,'handoff checks passed in Workerd/D1');
  }finally{await mf.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1;});
