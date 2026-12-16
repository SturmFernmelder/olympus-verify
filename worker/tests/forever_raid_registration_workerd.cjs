'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {buildSync}=require('esbuild');
const {Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');
const source='236932545793490944', destination='1578862258392408185', app='1550176895671341076', owner='472099715253796864';
const guilds=[source,destination], root=path.resolve(__dirname,'..');
const bundle=buildSync({stdin:{resolveDir:root,contents:`
  import {registerForeverRaidCommands,updateForeverRaidTimeHints380} from './src/forever-raid-registration';
  import {handlePrimeInteraction} from './src/prime-discord';
  import {GUILD_COMMANDS_228} from './src/guild-command-definitions228';
  export default {async fetch(req,env){
    const p=new URL(req.url).pathname;
    if(p==='/defs')return Response.json(GUILD_COMMANDS_228.filter(c=>c.name==='raid'||c.name==='event'));
    if(p==='/reset'){await env.DB.prepare('CREATE TABLE IF NOT EXISTS site_settings(key TEXT PRIMARY KEY,value TEXT,updated_at INTEGER)').run();
      await env.DB.prepare('DELETE FROM site_settings').run();return new Response('OK');}
    if(p.startsWith('/click')){
      let work;
      const res=await handlePrimeInteraction(env,{type:3,guild_id:'${source}',channel_id:'100000000000000100',
        member:{user:{id:p==='/click-denied'?'100000000000000101':'${owner}'}},token:'fixture',
        data:{custom_id:'primeapp:setup-raid-time'}},task=>{work=task();});
      await work;
      return res;
    }
    if(p==='/hints')return Response.json(await updateForeverRaidTimeHints380(env,'${owner}','${source}'));
    return Response.json(await registerForeverRaidCommands(env,p==='/deny'?'000':'${owner}','${source}'));
  }};`},bundle:true,platform:'browser',target:'es2022',format:'esm',write:false,external:['node:async_hooks']}).outputFiles[0].text;
let defs,registry,mode,posts,deletes,reads,otherId,serial,patches,reply;
const localHints=options=>{
  const updated=structuredClone(options);
  for(const sub of ['schedule','create']){
    updated.find(o=>o.name===sub).options.find(o=>o.name==='starts').description=
      'Local date and time, e.g. 2026-12-22 8:00 PM. Use /raid hub to choose a time zone.';
  }
  return updated;
};
function add(guild,def){const id=String(++serial);const row={...structuredClone(def),id,application_id:app,guild_id:guild,
  version:id,nsfw:false,default_member_permissions:null,default_permission:true,dm_permission:true,name_localizations:null,description_localizations:null};
  registry[guild].push(row);return row;}
const mf=new Miniflare(convertV4MiniflareOptions({name:'forever-raid-reg-test',script:bundle,modules:true,d1Databases:['DB'],compatibilityDate:'2026-09-01',
  compatibilityFlags:['nodejs_compat'],cf:false,host:'127.0.0.1',port:0,log:new Log(LogLevel.NONE),logRequests:false,telemetry:{enabled:false},unsafeRegisterWorker:false,
  unsafeLocalExplorer:false,unsafeObservability:false,bindings:{SITE_ADMINS:owner,GUILD_ID:source,SITE_GUILD_ID:source,FOREVER_RAID_CHANNEL_ID:'1578863624179548270',DISCORD_APP_ID:app,DISCORD_BOT_TOKEN:'fixture'},outboundService:async req=>{
    const url=new URL(req.url);assert.equal(url.origin,'https://discord.com');
    const p=url.pathname.replace(/^\/api\/v10/,'');
    if(p==='/webhooks/'+app+'/fixture/messages/@original'){
      assert.equal(req.method,'PATCH');reply=await req.json();return Response.json({});
    }
    if(p==='/channels/1578863624179548270')return Response.json({id:'1578863624179548270',guild_id:mode==='wrongVenue'?source:destination,type:5});
    if(p==='/guilds/'+destination+'/members/'+app){reads++;return mode==='uninstalled'?new Response('{}',{status:404}):Response.json({user:{id:app,bot:true}});}
    const hit=p.match(/^\/applications\/(\d+)\/guilds\/(\d+)\/commands(?:\/(\d+))?$/);
    assert.ok(hit);const [,foundApp,guild,id]=hit;
    assert.equal(foundApp,app);assert.ok(guilds.includes(guild));
    if(req.method==='GET'){reads++;assert.equal(url.searchParams.get('with_localizations'),'true');assert.ok(!id);return Response.json(registry[guild]);}
    if(req.method==='PATCH'){
      assert.equal(guild,destination);assert.ok(id);
      const row=registry[guild].find(r=>r.id===id);
      assert.ok(row&&row.type===1&&['raid','event'].includes(row.name));
      const body=await req.json();
      assert.deepEqual(body,{options:localHints(defs.find(d=>d.name===row.name).options)});
      patches.push(row.name);
      if(mode==='ambiguousMissing')return new Response('{}',{status:500});
      if(mode==='rate'&&row.name==='event')return Response.json({retry_after:1},{status:429});
      row.options=body.options;row.version=String(++serial);
      if(mode==='drift')registry[source][0].name='unexpected';
      if(mode==='replaced')row.id=String(++serial);
      if(mode==='otherReplaced')registry[guild].find(r=>r.name==='event').id=String(++serial);
      if(mode==='oldReadback')row.options=defs.find(d=>d.name===row.name).options;
      return mode==='uncertainAck'?new Response('{}',{status:500}):Response.json(row);
    }
    if(req.method==='POST'){
      assert.equal(guild,destination);assert.ok(!id);
      const d=await req.json();assert.ok(defs.some(x=>x.name===d.name));posts.push(d.name);
      assert.deepEqual(d.options,localHints(defs.find(x=>x.name===d.name).options));
      if(mode==='rate')return Response.json({retry_after:1},{status:429});
      if(mode==='ambiguousMissing')return new Response('{}',{status:500});
      const r=add(guild,d);
      if(mode==='uncertainAck')return new Response('{}',{status:500});
      if(mode==='drift'&&posts.length===2)registry[guild][0].name='changed';
      return Response.json(r);
    }
    assert.equal(req.method,'DELETE');assert.equal(guild,source);
    const i=registry[source].findIndex(r=>r.id===id);assert.ok(i>=0);const name=registry[source][i].name;
    assert.ok(name==='raid'||name==='event');assert.equal(registry[source][i].type,1);
    assert.equal(registry[destination].filter(r=>r.type===1&&defs.some(x=>x.name===r.name)).length,2);
    deletes.push(name);registry[source].splice(i,1);
    if(mode==='between'&&deletes.length===1)registry[destination].find(r=>r.type===1&&r.name==='event').description='changed in flight';
    return new Response(null,{status:204});
  }}));
const call=async(p='/go')=>(await mf.dispatchFetch('http://test'+p)).json();
const reset=async(flag='')=>{
  await mf.dispatchFetch('http://test/reset');mode=flag;serial=1799000000000000000n;reads=0;posts=[];deletes=[];patches=[];reply=null;
  registry={[source]:[],[destination]:[]};otherId=add(source,{name:'raid',type:2}).id;
  add(source,{name:'verify',description:'Keep my full definition',type:1});add(destination,{name:'ping',description:'Private destination command',type:1});
  for(const d of defs)add(source,d);
};
const installed=async flag=>{
  await reset(flag);
  registry[source]=registry[source].filter(r=>r.type!==1||!defs.some(d=>d.name===r.name));
  add(destination,{name:'raid',type:2});
  for(const def of defs)add(destination,def);
  return registry[destination].filter(r=>r.type===1&&defs.some(d=>d.name===r.name));
};
(async()=>{
  defs=await call('/defs');assert.equal(defs.length,2);
  await reset();assert.equal((await call('/deny')).ok,false);assert.equal(reads,0);
  await reset('uninstalled');assert.equal((await call()).ok,false);assert.equal(posts.length,0);assert.equal(deletes.length,0);
  await reset('wrongVenue');assert.equal((await call()).ok,false);assert.equal(posts.length,0);assert.equal(deletes.length,0);
  await reset();registry[source].find(r=>r.type===1&&r.name==='raid').options[0].description='wrong native scope';
  assert.equal((await call()).ok,false);assert.equal(posts.length,0);assert.equal(deletes.length,0);
  await reset();registry[destination][0].application_id='900000000000000000';
  assert.equal((await call()).ok,false);assert.equal(posts.length,0);
  await reset('rate');assert.equal((await call()).ok,false);assert.equal(posts.length,1);assert.equal(deletes.length,0);
  mode='';assert.equal((await call()).ok,true);assert.deepEqual(deletes,['raid','event']);
  await reset('ambiguousMissing');assert.equal((await call()).ok,false);assert.equal(posts.length,1);
  mode='';assert.equal((await call()).ok,false);assert.equal(posts.length,1);assert.equal(deletes.length,0);
  await reset('drift');assert.equal((await call()).ok,false);assert.equal(deletes.length,0);
  await reset('between');assert.equal((await call()).ok,false);assert.equal(deletes.length,1);
  await reset('uncertainAck');assert.equal((await call()).ok,true);assert.deepEqual(posts,['raid','event']);assert.deepEqual(deletes,['raid','event']);
  assert.ok(registry[source].find(r=>r.id===otherId&&r.type===2));assert.ok(registry[source].some(r=>r.name==='verify'));
  assert.ok(registry[destination].some(r=>r.name==='ping'));assert.equal((await call()).ok,true);assert.equal(posts.length,2);assert.equal(deletes.length,2);
  console.log('PASS real Workerd/D1 raid registration, ownership, scope, exact definitions, destination-first readback, unrelated command preservation, interrupted and ambiguous writes');
  await installed();assert.equal((await call('/click-denied')).type,4);assert.equal(reads,0);
  const expected=structuredClone(registry);
  for(const r of expected[destination])if(r.type===1&&defs.some(d=>d.name===r.name))r.options=localHints(r.options);
  const ack=await call('/click');
  assert.equal(ack.type,5);assert.equal(ack.data.flags,64);assert.match(reply.content,/Verified the local-time hints/);
  assert.deepEqual(patches,['raid','event']);assert.deepEqual(posts,[]);assert.deepEqual(deletes,[]);
  for(const r of expected[destination])r.version=registry[destination].find(o=>o.id===r.id).version;
  assert.deepEqual(registry,expected);
  assert.equal((await call('/hints')).ok,true);assert.equal((await call()).ok,true);
  assert.deepEqual(patches,['raid','event']);assert.deepEqual(posts,[]);assert.deepEqual(deletes,[]);
  await installed();registry[destination].pop();
  assert.equal((await call('/hints')).ok,false);assert.deepEqual(posts,[]);assert.deepEqual(patches,[]);
  await installed();add(source,defs[0]);
  assert.equal((await call('/hints')).ok,false);assert.deepEqual(deletes,[]);assert.deepEqual(patches,[]);
  const [conflict]=await installed();conflict.options.find(o=>o.name==='schedule').options[0].description='bad';
  assert.equal((await call('/hints')).ok,false);assert.deepEqual(patches,[]);
  for(const flag of ['drift','replaced','otherReplaced','oldReadback']){
    await installed(flag);assert.equal((await call('/hints')).ok,false,flag);assert.deepEqual(patches,['raid']);
  }
  await installed('rate');assert.equal((await call('/hints')).ok,false);assert.deepEqual(patches,['raid','event']);
  mode='';assert.equal((await call()).ok,true);assert.equal((await call('/hints')).ok,true);assert.deepEqual(patches,['raid','event','event']);
  await installed('ambiguousMissing');assert.equal((await call('/hints')).ok,false);
  mode='';assert.equal((await call('/hints')).ok,false);assert.deepEqual(patches,['raid']);
  await installed('uncertainAck');assert.equal((await call('/hints')).ok,true);assert.deepEqual(patches,['raid','event']);
  console.log('PASS Workerd/D1 owner-only time hints, exact PATCH, unchanged IDs and commands, drift, old/new pairs, partial resume and uncertain outcomes');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>mf.dispose());
