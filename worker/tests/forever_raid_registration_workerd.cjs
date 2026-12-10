'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {buildSync}=require('esbuild');
const {Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');
const source='236932545793490944', destination='1578862258392408185', app='1550176895671341076', owner='472099715253796864';
const guilds=[source,destination], root=path.resolve(__dirname,'..');
const bundle=buildSync({stdin:{resolveDir:root,contents:`
  import {registerForeverRaidCommands} from './src/forever-raid-registration';
  import {GUILD_COMMANDS_228} from './src/guild-command-definitions228';
  export default {async fetch(req,env){
    const p=new URL(req.url).pathname;
    if(p==='/defs')return Response.json(GUILD_COMMANDS_228.filter(c=>c.name==='raid'||c.name==='event'));
    if(p==='/reset'){await env.DB.prepare('CREATE TABLE IF NOT EXISTS site_settings(key TEXT PRIMARY KEY,value TEXT,updated_at INTEGER)').run();
      await env.DB.prepare('DELETE FROM site_settings').run();return new Response('OK');}
    return Response.json(await registerForeverRaidCommands(env,p==='/deny'?'000':'${owner}','${source}'));
  }};`},bundle:true,platform:'browser',target:'es2022',format:'esm',write:false,external:['node:async_hooks']}).outputFiles[0].text;
let defs,registry,mode,posts,deletes,reads,otherId,serial;
function add(guild,def){const id=String(++serial);const row={...structuredClone(def),id,application_id:app,guild_id:guild,
  version:id,nsfw:false,default_member_permissions:null,default_permission:true,dm_permission:true,name_localizations:null,description_localizations:null};
  registry[guild].push(row);return row;}
const mf=new Miniflare(convertV4MiniflareOptions({name:'forever-raid-reg-test',script:bundle,modules:true,d1Databases:['DB'],compatibilityDate:'2026-09-01',
  compatibilityFlags:['nodejs_compat'],cf:false,host:'127.0.0.1',port:0,log:new Log(LogLevel.NONE),logRequests:false,telemetry:{enabled:false},unsafeRegisterWorker:false,
  unsafeLocalExplorer:false,unsafeObservability:false,bindings:{SITE_ADMINS:owner,GUILD_ID:source,SITE_GUILD_ID:source,FOREVER_RAID_CHANNEL_ID:'1578863624179548270',DISCORD_APP_ID:app,DISCORD_BOT_TOKEN:'fixture'},outboundService:async req=>{
    const url=new URL(req.url);assert.equal(url.origin,'https://discord.com');
    const p=url.pathname.replace(/^\/api\/v10/,'');
    if(p==='/channels/1578863624179548270')return Response.json({id:'1578863624179548270',guild_id:mode==='wrongVenue'?source:destination,type:0});
    if(p==='/guilds/'+destination+'/members/'+app){reads++;return mode==='uninstalled'?new Response('{}',{status:404}):Response.json({user:{id:app,bot:true}});}
    const hit=p.match(/^\/applications\/(\d+)\/guilds\/(\d+)\/commands(?:\/(\d+))?$/);
    assert.ok(hit);const [,foundApp,guild,id]=hit;
    assert.equal(foundApp,app);assert.ok(guilds.includes(guild));
    if(req.method==='GET'){reads++;assert.equal(url.searchParams.get('with_localizations'),'true');assert.ok(!id);return Response.json(registry[guild]);}
    if(req.method==='POST'){
      assert.equal(guild,destination);assert.ok(!id);
      const d=await req.json();assert.ok(defs.some(x=>x.name===d.name));posts.push(d.name);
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
  await mf.dispatchFetch('http://test/reset');mode=flag;serial=1799000000000000000n;reads=0;posts=[];deletes=[];
  registry={[source]:[],[destination]:[]};otherId=add(source,{name:'raid',type:2}).id;
  add(source,{name:'verify',description:'Keep my full definition',type:1});add(destination,{name:'ping',description:'Private destination command',type:1});
  for(const d of defs)add(source,d);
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
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>mf.dispose());
