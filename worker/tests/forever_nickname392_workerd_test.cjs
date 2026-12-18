'use strict';
// Local Workerd and D1 only. Intercept every network request and permit one
// destination member per case, plus that interaction's private webhook.
const assert=require('node:assert/strict');
const crypto=require('node:crypto'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {buildSync}=require('esbuild');
const {Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');

const guild='1578862258392408185',bot='1550176895671341076',source='236932545793490944';
const channel='1578862259348832431',other='800000000000000396',owner='800000000000000397';
const managed='1580569808502792376',ordinary='800000000000000398',quarantine='1579159787281850475';
const token='synthetic_interaction_392',origin='https://verify.example';
const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519');
const key=Buffer.from(publicKey.export({format:'jwk'}).x,'base64url').toString('hex');
let serial=850000000000000000n,actor,mode,nick,peak=0,checks=0;
const next=()=>String(++serial),check=(label,ok)=>{assert.ok(ok,label);checks++;console.log('PASS',label);};
const unexpected=[],calls=[],changes=[],results=[];
async function provider(request){
  const {method}=request, url=new URL(request.url), p=url.pathname.slice('/api/v10'.length), base='/guilds/'+guild;
  function reject(){unexpected.push([method,url.hostname]);return new Response(null,{status:403});}
  if(url.origin!=='https://discord.com'||!url.pathname.startsWith('/api/v10/')||url.search)return reject();
  calls.push(method);
  if(method==='PATCH'&&p==='/webhooks/'+bot+'/'+token+'/messages/@original'){
    const body=await request.json();
    if (request.headers.has('Authorization') || JSON.stringify(body.allowed_mentions)!=='{"parse":[]}' ||
        typeof body.content!=='string' || body.content.includes('@')) return reject();
    results.push(body.content);
    return new Response(null,{status:mode==='lostReply'?502:204});
  }
  if(request.headers.get('Authorization')!=='Bot synthetic-392') return reject();
  const target=()=>({user:{id:mode==='wrongMember'?owner:actor},nick,roles:[mode==='missingRole'?other:ordinary],
    pending:mode==='pending',communication_disabled_until:mode==='timeout'?'2099-01-01T00:00:00Z':null});
  if(method==='GET'){
    if(p==='/users/@me')return Response.json({id:mode==='wrongBot'?other:bot,bot:true});
    if(p===base)return Response.json({id:guild,owner_id:mode==='owner'?actor:owner});
    if(p===base+'/roles')return Response.json([
      {id:guild,position:0,permissions:'0'},
      {id:managed,position:5,permissions:mode==='noPermission'?'67108864':'134217728',managed:true,tags:{bot_id:bot}},
      {id:ordinary,position:mode==='higher'?6:mode==='equal'?5:2,permissions:'0'},
    ]);
    if(p===base+'/members/'+bot)return Response.json({user:{id:bot,bot:true},roles:mode==='quarantine'?[managed,quarantine]:[managed]});
    if(p===base+'/members/'+actor){
      if(mode==='departed')return new Response(null,{status:404});
      if(mode==='lostReadback'&&nick)return new Response(null,{status:403});
      return Response.json(target());
    }
  }
  if(method==='PATCH'&&p===base+'/members/'+actor){
    const body=await request.json();
    changes.push(body);
    if(Object.keys(body).join()!=='nick'||typeof body.nick!=='string'||body.nick.length>32)return reject();
    if(mode==='refused'||mode==='limited')return new Response(null,{status:mode==='limited'?429:403});
    nick=body.nick;
    if(mode==='lost')return new Response(null,{status:502});
    return Response.json(target());
  }
  return reject();
}
(async()=>{
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'olympus-nickname-'));
  const script=buildSync({entryPoints:[path.join(__dirname,'forever_nickname392_fixture.mjs')],bundle:true,write:false,
    format:'esm',platform:'browser',target:'es2022',external:['node:async_hooks'],logLevel:'silent'}).outputFiles[0].text;
  const mf=new Miniflare(convertV4MiniflareOptions({
    rootPath:out,script,modules:true,compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],
    cf:false,host:'127.0.0.1',port:0,logRequests:false,log:new Log(LogLevel.NONE),telemetry:{enabled:false},
    unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,resourceTmpPath:path.join(out,'tmp'),
    resourcePersistencePath:path.join(out,'persist'),isolatedResourcePersistencePath:path.join(out,'isolated'),
    d1Databases:['DB'],bindings:{key},outboundService:provider,
  }));
  try{
    const button=await (await mf.dispatchFetch(origin+'/setup')).json();
    const message={id:next(),channel_id:channel,author:{id:bot,bot:true},flags:0};
    const click={type:3,message,data:{custom_id:button.custom_id,component_type:button.type}};
    async function send(payload,valid=true,plans=false){
      const body=JSON.stringify({id:next(),guild_id:guild,channel_id:channel,application_id:bot,token,
        member:{user:{id:actor,username:'fixture'},roles:[]},...payload});
      const time=String(Math.floor(Date.now()/1000));
      const signature=valid?crypto.sign(null,Buffer.from(time+body),privateKey).toString('hex'):'0'.repeat(128);
      const res=await mf.dispatchFetch(origin+'/interactions',{method:'POST',body,headers:{
        'Content-Type':'application/json','X-Signature-Ed25519':signature,'X-Signature-Timestamp':time,
        ...(plans?{'X-Test-Plans':'1'}:{})}});
      if(plans) check('Replay and privacy checks use indexed reads',Number(res.headers.get('X-Test-Plans'))>0);
      const count=Number(res.headers.get('X-Statement-Count'));
      assert.ok(count>0 && count<100,'Each request must stay within its D1 budget');
      peak=Math.max(peak,count);
      if(res.status!==200)return {status:res.status};
      const response=await res.json();
      if (response.type!==9) assert.equal(response.data.flags,64);
      if (response.type===4) assert.deepEqual(response.data.allowed_mentions,{parse:[]});
      return response;
    }
    actor=next();
    check('Invalid signatures, other applications, DMs and other guilds are refused',
      (await send(click,false)).status===401 && (await send({...click,application_id:other})).status===400 &&
      (await send({...click,guild_id:undefined})).status===204 && (await send({...click,guild_id:source})).status===204);
    const moved={...click,channel_id:other,message:{...message,channel_id:other}};
    check('Only the signed reminder or an ephemeral bot button opens the modal',
      (await send(moved)).type===4 && (await send({...click,message:{...message,author:{id:other,bot:true}}})).type===4 &&
      (await send({...moved,message:{...moved.message,flags:64}})).type===9);
    const opened=await send(click),fields=opened.data.components;
    check('Two required character names and an optional guild open without any REST call',
      opened.type===9 && fields.length===3 && fields.every((row,n)=>row.type===18&&row.component.type===4&&
        row.component.required===(n<2)&&row.component.max_length===32) && !calls.length);
    const values=['  E\u0301owyn  ','O’Neill','Wolf   Pack'];
    const submit=(modal,inputs=values)=>({type:5,data:{custom_id:modal.data.custom_id,
      components:inputs.map((value,n)=>({type:18,component:{type:4,custom_id:fields[n].component.custom_id,value}}))}});
    const valid=submit(opened),expired={...valid,data:{...valid.data,custom_id:valid.data.custom_id.replace(/\d+$/,'1000000000')}};
    check('Another member, another channel, stale forms and absent server members cannot submit',
      (await send({...valid,member:{user:{id:owner},roles:[]}})).type===4 && (await send({...valid,channel_id:other})).type===4 &&
      (await send(expired)).type===4 && (await send({...valid,member:undefined,user:{id:actor}})).type===4);
    for(const input of [['','Last'],['First',' '],['Bad\n','Name'],['A\u202e','B'],['A','B','@everyone'],
      ['A','B','<tag>'],['A','B','Bad\u200bGuild'],['A','B'.repeat(31)],['A','B','X'.repeat(27)]])
      assert.equal((await send(submit(opened,input))).type,4);
    const duplicate=submit(opened);
    duplicate.data.components[2].component.custom_id='first';
    check('Missing, duplicate, invisible, mention and oversized fields fail privately before Discord',
      (await send(duplicate)).type===4 && !calls.length);
    const original={...valid,id:next()};
    check('A fresh member with no account can set only their own normalized Forever nickname',
      (await send(original,true,true)).type===5 && changes.length===1 && changes[0].nick==='Éowyn O’Neill <Wolf Pack>' &&
      results.length===1 && results[0].includes(changes[0].nick));
    const count=calls.length;
    check('Signed replay returns a safe receipt without external work',
      (await send(original)).type===4 && calls.length===count);
    check('An exact match makes no second member write',
      (await send(valid)).type===5 && changes.length===1 && results.at(-1).includes('already matches'));
    const exact='滝'.repeat(30);
    check('A 32-character name without a guild stays intact',
      (await send(submit(opened,['海',exact,'']))).type===5 && changes.at(-1).nick==='海 '+exact);
    const fullTag='A'.repeat(26), tagged=submit(opened,['A','B',fullTag]);
    check('The optional guild, space and brackets count toward the same limit',
      (await send(tagged)).type===5 && changes.at(-1).nick==='A B <'+fullTag+'>');
    await send(tagged);
    await send(tagged);
    const beforeLimit=calls.length;
    check('The seventh rapid submission is held privately before another Discord call',
      (await send(tagged)).type===4 && calls.length===beforeLimit);
    for(const scenario of ['owner','equal','higher','noPermission','missingRole','wrongBot','quarantine','wrongMember',
      'pending','timeout','departed','refused','limited','lost','lostReadback','lostReply']){
      actor=next();mode=scenario;nick=null;
      const form=await send(click),before=changes.length,answers=results.length;
      const response=await send(submit(form));
      const attempts=['refused','limited','lost','lostReadback','lostReply'].includes(mode)?1:0;
      const result=results.at(-1);
      check('One private response with '+attempts+' member write attempt(s) for '+mode,
        response.type===5 && results.length===answers+1 && changes.length===before+attempts &&
        (['lost','lostReadback'].includes(mode)?result.includes('couldn’t confirm'):
         mode==='lostReply'?result.includes('is now'):!result.includes('is now')));
    }
    const db=await mf.getD1Database('DB');
    const ledger=await db.prepare('SELECT response FROM seen_interactions').all();
    check('No name, actor, form or token stored in replay answers',
      ledger.results.length>0 && !/owyn|Neill|Wolf|85000000|nickname:392|synthetic_interaction/.test(JSON.stringify(ledger.results)));
    for(const table of ['site_users','members','characters','pending','role_settlements','audit'])
      assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM '+table).first()).n,0,table);
    check('No account, link, code, role, log, public message or DM created',unexpected.length===0);
    console.log(checks,'Forever nickname checks passed in Workerd/D1. Peak statements:',peak);
  }finally{await mf.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1;});
