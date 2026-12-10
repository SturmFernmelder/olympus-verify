'use strict';
const assert = require('node:assert/strict');
const {buildSync} = require('esbuild');
const mf = require('miniflare');
const path = require('node:path');
const source='236932545793490944', forever='1578862258392408185', bot='1550176895671341076';
const room='1578863624179548270', role='1580569808502792376', owner='472099715253796864';
const script=buildSync({stdin:{resolveDir:path.resolve(__dirname,'..'),contents:`
import {enableRaidPosting} from './src/forever-raid-posting';
export default {async fetch(req,env){
  const cmd=new URL(req.url).pathname;
  if(cmd==='/reset'){
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS site_settings(key TEXT PRIMARY KEY,value TEXT,updated_at INTEGER)').run();
    await env.DB.prepare('DELETE FROM site_settings').run();return new Response('ok');
  }
  return new Response(await enableRaidPosting(env,cmd==='/wrong'?'123':'${owner}','${source}'));
}};`},bundle:true,platform:'browser',format:'esm',write:false,external:['node:async_hooks']}).outputFiles[0].text;
let rows, mode, writes, reads;
const other={id:'1655555555555555555',type:0,allow:'8192',deny:'4'};
const app=new mf.Miniflare(mf.convertV4MiniflareOptions({name:'posting-permission',script,modules:true,d1Databases:['DB'],
compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],unsafeLocalExplorer:false,cf:false,
host:'127.0.0.1',port:0,log:new mf.Log(mf.LogLevel.NONE),logRequests:false,telemetry:{enabled:false},unsafeRegisterWorker:false,
bindings:{SITE_ADMINS:owner,GUILD_ID:source,SITE_GUILD_ID:source,FOREVER_RAID_CHANNEL_ID:room,DISCORD_APP_ID:bot,DISCORD_BOT_TOKEN:'fixture'},
outboundService:async req=>{
  const addr=new URL(req.url);assert.equal(addr.origin,'https://discord.com');const endpoint=addr.pathname.replace('/api/v10','');
  if(endpoint==='/guilds/'+forever+'/roles')return Response.json([{id:role,managed:true,tags:{bot_id:mode==='wrongbot'?owner:bot}}]);
  if(endpoint==='/guilds/'+forever+'/members/'+bot)return Response.json({user:{id:bot,bot:true},roles:[role]});
  if(endpoint==='/channels/'+room){
    assert.equal(req.method,'GET');reads++;
    if(mode==='race' && reads===2)rows.push({id:role,type:0,allow:'4',deny:'0'});
    return Response.json({id:room,guild_id:forever,type:mode==='wrongroom'?0:5,permission_overwrites:rows});
  }
  assert.equal(endpoint,'/channels/'+room+'/permissions/'+role);assert.equal(req.method,'PUT');
  assert.deepEqual(await req.json(),{type:0,allow:'2048',deny:'0'});writes++;
  if(mode==='denied')return Response.json({code:50013},{status:403});
  if(mode!=='uncertain')rows=[...rows.filter(x=>x.id!==role),{id:role,type:0,allow:'2048',deny:'0'}];
  if(mode==='lost'||mode==='uncertain')return new Response('{}',{status:500});
  return new Response(null,{status:204});
}}));
const invoke=async (p='/go')=>(await app.dispatchFetch('http://test'+p)).text();
async function reset(m=''){
  await invoke('/reset');mode=m;reads=0;writes=0;rows=[{id:forever,type:0,allow:'1024',deny:'2048'},other];
}
(async()=>{
  await reset();assert.match(await invoke('/wrong'),/Only the installed/);assert.equal(reads,0);assert.equal(writes,0);
  for(const m of ['wrongbot','wrongroom','race']){await reset(m);assert.match(await invoke(),/held/);assert.equal(writes,0);}
  await reset();rows.push({id:role,type:0,allow:'8192',deny:'0'});assert.match(await invoke(),/held/);assert.equal(writes,0);
  await reset();assert.match(await invoke(),/Discord confirms/);assert.equal(writes,1);assert.deepEqual(rows[1],other);
  assert.match(await invoke(),/Discord confirms/);assert.equal(writes,1);
  rows=rows.filter(r=>r.id!==role);assert.match(await invoke(),/already attempted/);assert.equal(writes,1);
  await reset('lost');assert.match(await invoke(),/Discord confirms/);assert.equal(writes,1);
  await reset('uncertain');assert.match(await invoke(),/held/);assert.match(await invoke(),/already attempted/);assert.equal(writes,1);
  await reset('denied');assert.match(await invoke(),/Discord refused/);assert.equal(writes,1);
  console.log('PASS owner, venue and managed-role scope, unchanged neighbors, idempotence, moderator reversal, lost reply, unknown effect and provider refusal');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>app.dispose());
