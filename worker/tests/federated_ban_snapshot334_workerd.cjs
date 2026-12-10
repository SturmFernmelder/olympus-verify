'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {buildSync}=require('esbuild'),{Miniflare,Log,LogLevel,convertV4MiniflareOptions}=require('miniflare');
const A='236932545793490944',F='1578862258392408185',actor='900000000000000061',source='federation332:private-ban-inventory';
const app='1550176895671341076',id=n=>String(890000000000000000n+BigInt(n));
const script=buildSync({stdin:{resolveDir:path.resolve(__dirname,'../src'),contents:`
import {inventoryPanel} from './federated-ban-inventory';
import {readMatched334,captureNext334,readSnapshotRow334,purgeSnapshot334,verifyFinal334,resetFinal334} from './federated-ban-snapshot334';
export default {async fetch(req,env){const v=await req.json(),s=v.snapshot;const clock=Date.now;
try{if(v.rotate)env={...env,COOKIE_SECRET:'changed-fixture'};
if(v.future)Date.now=()=>clock()+v.future*1000;
if(v.op==='compare')return inventoryPanel(env,'900000000000000061',async()=>true,v.action);
if(v.op==='matched')return Response.json(await readMatched334(env,v.prefix));
if(v.op==='advance')return Response.json(await captureNext334(env,s));
if(v.op==='row')return Response.json(await readSnapshotRow334(env,s,v.index));
if(v.op==='purge')return Response.json(await purgeSnapshot334(env,s));
if(v.op==='final')return Response.json(await verifyFinal334(env,s));
if(v.op==='reset')return Response.json(await resetFinal334(env,s));
throw Error('unknown test operation');}finally{Date.now=clock;}}};`},bundle:true,platform:'browser',format:'esm',target:'es2022',write:false,external:['node:async_hooks']}).outputFiles[0].text;
let lists={[A]:[],[F]:[]},rate=false,malformed=false,onRead=null,limit=71,fetches=0;
const mf=new Miniflare(convertV4MiniflareOptions({name:'snapshot334',script,modules:true,d1Databases:['DB'],cf:false,compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],
 host:'127.0.0.1',port:0,log:new Log(LogLevel.NONE),logRequests:false,telemetry:{enabled:false},unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,
 bindings:{GUILD_ID:A,SITE_GUILD_ID:A,DISCORD_APP_ID:app,DISCORD_BOT_TOKEN:'fixture',COOKIE_SECRET:'fixture'},
 outboundService:async req=>{assert.equal(req.method,'GET');const u=new URL(req.url);assert.equal(u.origin,'https://discord.com');
 const [,g]=/^\/api\/v10\/guilds\/(\d+)\/bans$/.exec(u.pathname);assert([A,F].includes(g));fetches++;
 if(g===A&&rate){rate=false;return Response.json({retry_after:1},{status:429});}
 if(g===A&&malformed){malformed=false;return Response.json([{user:{id:'3'}},{user:{id:'2'}}]);}
 if(g===A&&onRead){const hook=onRead;onRead=null;await hook();}
 const start=BigInt(u.searchParams.get('after')||0),n=Number(u.searchParams.get('limit'));
 return Response.json(lists[g].filter(x=>BigInt(x)>start).slice(0,Math.min(n,limit)).map(x=>({user:{id:x,username:'private name'},reason:'private reason'})));
 }}));
const call=async(op,data={})=>(await mf.dispatchFetch('http://fixture.local/',{method:'POST',body:JSON.stringify({op,...data})})).json();
const controls=v=>v.data.components.flatMap(x=>x.components),button=(v,l)=>controls(v).find(b=>b.label===l)?.custom_id.replace('primeapp:bans:','');
async function compare(previous){
 let reply=await call('compare',{action:previous?button(previous,'Start fresh comparison'):'totals'});
 for(let i=0;i<100&&!reply.data.content.includes('Complete ban comparison');i++)reply=await call('compare',{action:button(reply,'Continue comparison')});
 const p=/Receipt: ([A-Za-z0-9_-]{16})/.exec(reply.data.content);assert(p);const snapshot=await call('matched',{prefix:p[1]});
 assert.match(snapshot.digest,/^[A-Za-z0-9_-]{43}$/);return {reply,snapshot};
}
async function walk(op,snapshot){
 let v;for(let i=0;i<80;i++){
  const before=fetches;v=await call(op,{snapshot});assert(fetches-before<=2);
  if(v.state!=='capturing')break;
 }return v;
}
(async()=>{
 const db=await mf.getD1Database('DB');await db.prepare('CREATE TABLE site_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL,updated_at INTEGER NOT NULL)').run();
 lists[A]=Array.from({length:300},(_,i)=>id(2*i));lists[F]=[id(2),id(45),id(301)];
 const first=await compare(),s=first.snapshot,raw=()=>db.prepare('SELECT value FROM site_settings WHERE key=?').bind(source).first('value'),original=await raw();
 assert.deepEqual(s.counts,{a:299,f:2,both:1});
 assert.deepEqual(await call('matched',{prefix:s.digest.slice(0,16),future:4000}),s);
 assert.equal(await call('matched',{prefix:'X'.repeat(16)}),null);assert.equal(await call('matched',{rotate:true}),null);
 assert.equal(await call('row',{snapshot:s,index:0}),null);
 const impostor={...s,counts:{...s.counts,a:s.counts.a+1}};
 assert.equal((await call('advance',{snapshot:impostor})).state,'held');
 onRead=()=>db.prepare('UPDATE site_settings SET value=?2 WHERE key=?1').bind(source,'replaced during provider read').run();
 assert.equal((await call('advance',{snapshot:s})).state,'held');
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM site_settings WHERE key<>?1').bind(source).first()).n,0);
 await db.prepare('UPDATE site_settings SET value=?2 WHERE key=?1').bind(source,original).run();
 rate=true;assert.equal((await call('advance',{snapshot:s})).state,'waiting');const before=fetches;
 assert.equal((await call('advance',{snapshot:s})).state,'waiting');assert.equal(fetches,before);
 await new Promise(r=>setTimeout(r,1200));malformed=true;assert.equal((await call('advance',{snapshot:s})).state,'held');
 await Promise.all([call('advance',{snapshot:s}),call('advance',{snapshot:s})]);
 assert.equal((await walk('advance',s)).state,'ready');assert.equal(await raw(),original);
 const out=[...new Set([...lists[A],...lists[F]])].sort((a,b)=>a.localeCompare(b)).filter(x=>!(lists[A].includes(x)&&lists[F].includes(x)));
 for(const i of [0,17,22,127,128,150,255,256,300])assert.deepEqual(await call('row',{snapshot:s,index:i}),{id:out[i],from:lists[A].includes(out[i])?A:F});
 for(const i of [-1,301,0.1])assert.equal(await call('row',{snapshot:s,index:i}),null);
 const cells=(await db.prepare('SELECT key,value FROM site_settings ORDER BY key').all()).results;
 assert(!JSON.stringify(cells).includes(id(45))&&!JSON.stringify(cells).includes('private reason')&&!JSON.stringify(cells).includes('private name'));
 const blocks=cells.filter(c=>c.key.includes('block:'));assert.equal(blocks.length,3);
 await db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(blocks[0].value,blocks[1].key).run();
 assert.equal(await call('row',{snapshot:s,index:128}),null);await db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(blocks[1].value,blocks[1].key).run();
 assert.equal(await call('row',{snapshot:s,index:0,rotate:true}),null);
 console.log('PASS authenticated retained two-pass evidence, matched digest and counts, CAS resume, rate-limit and malformed page, sealed independent blocks with exact ordered directions.');
 // Synthetic provider lists converge after the approved snapshot is sealed.
 lists[A]=[id(4),id(81)];lists[F]=[id(4),id(81)];
 const result=await walk('final',s);assert.equal(result.state,'ready');assert.deepEqual(result.counts,{a:0,f:0,both:2});assert.equal(result.digest.length,43);assert.equal(await raw(),original);
 assert(await call('purge',{snapshot:s}));assert.equal(await call('row',{snapshot:s,index:0}),null);assert.equal((await call('advance',{snapshot:s})).state,'held');
 assert.equal((await db.prepare("SELECT count(*) n FROM site_settings WHERE key LIKE '%:block:%' OR key LIKE '%:final'").first()).n,0);
 console.log('PASS bounded independent final two-pass reconciliation, original evidence unchanged, cancellation/completion erases encrypted targets and prevents replay.');
 lists[A]=[id(2),id(8)];lists[F]=[id(4)];const second=await compare(first.reply);lists[A]=[id(2),id(9)];
 assert.equal((await walk('advance',second.snapshot)).state,'changed');assert.equal(await call('row',{snapshot:second.snapshot,index:0}),null);
 const third=await compare(second.reply);assert.equal((await walk('advance',third.snapshot)).state,'ready');
 assert.equal((await call('final',{snapshot:third.snapshot})).state,'capturing');
 // Lists are asymmetric: drive enough pages for a full first pass and change the next pass only.
 for(let i=0;i<2;i++)assert.equal((await call('final',{snapshot:third.snapshot})).state,'capturing');
 lists[A]=[id(2),id(10)];assert.equal((await walk('final',third.snapshot)).state,'changed');
 const originalThird=await raw(),difference=await call('row',{snapshot:third.snapshot,index:0});
 assert.equal(await call('reset',{snapshot:s}),false);assert.equal(await call('reset',{snapshot:third.snapshot,rotate:true}),false);
 assert.deepEqual((await Promise.all([call('reset',{snapshot:third.snapshot}),call('reset',{snapshot:third.snapshot})])).sort(),[false,true]);
 assert.equal(await raw(),originalThird);assert.deepEqual(await call('row',{snapshot:third.snapshot,index:0}),difference);
 assert.equal((await walk('final',third.snapshot)).state,'ready');assert.equal(await call('reset',{snapshot:third.snapshot}),false);
 const fourth=await compare(third.reply);
 assert(await call('purge',{snapshot:fourth.snapshot}));
 await db.prepare('INSERT INTO site_settings VALUES(?1,?2,unixepoch())').bind('federation334:ban-snapshot:'+fourth.snapshot.job+':block:9','unreadable synthetic remnant').run();
 assert(await call('purge',{snapshot:fourth.snapshot}));
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM site_settings WHERE value=?1').bind('unreadable synthetic remnant').first()).n,0);
 assert.equal((await call('advance',{snapshot:fourth.snapshot})).state,'held');assert.equal((await call('final',{snapshot:fourth.snapshot})).state,'held');
 const fifth=await compare(fourth.reply);
 onRead=()=>call('purge',{snapshot:fifth.snapshot}).then(x=>assert.equal(x,true));
 assert.equal((await call('advance',{snapshot:fifth.snapshot})).state,'held');assert.equal(await call('row',{snapshot:fifth.snapshot,index:0}),null);
 assert.equal((await db.prepare("SELECT COUNT(*) n FROM site_settings WHERE key LIKE ?1").bind('%'+fifth.snapshot.job+':block:%').first()).n,0);
 console.log('PASS equal-sized account substitution is held during capture and independently between final passes. Zero provider writes.');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>mf.dispose());

