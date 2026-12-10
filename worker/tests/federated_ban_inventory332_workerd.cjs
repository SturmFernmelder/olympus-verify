'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {buildSync}=require('esbuild');
const {Miniflare,Log,LogLevel,convertV4MiniflareOptions}=require('miniflare');
const A='236932545793490944',F='1578862258392408185',appId='1550176895671341076',mod='900000000000000051',other='900000000000000052';
const baseId=800000000000000000n,fid=n=>String(baseId+BigInt(n));
const script=buildSync({stdin:{resolveDir:path.resolve(__dirname,'../src'),contents:`
import {moderationPanel} from './federated-bans';
export default {async fetch(req,env){const b=await req.json();
if(b.action==='init'){await env.DB.prepare('CREATE TABLE site_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL,updated_at INTEGER NOT NULL)').run();return Response.json(true);}
if(b.action==='raw')return Response.json(await env.DB.prepare('SELECT key,value,updated_at FROM site_settings').all());
if(b.action==='expire')return Response.json(await env.DB.prepare('UPDATE site_settings SET updated_at=unixepoch()-3700').run());
return moderationPanel(env,b.actor,b.action);}};`
 },bundle:true,platform:'browser',format:'esm',target:'es2022',write:false,external:['node:async_hooks']}).outputFiles[0].text;
let bans={[A]:[],[F]:[]},pageMax=1000,rateOnce=false,badOnce=false,deny=false,withdrawAfterRead=false,reads=0;
let bulky='',oversized=0;const requestedLimits=[];
const mf=new Miniflare(convertV4MiniflareOptions({name:'resumable-inventory',script,modules:true,d1Databases:['DB'],compatibilityDate:'2026-09-01',
 compatibilityFlags:['nodejs_compat'],cf:false,host:'127.0.0.1',port:0,log:new Log(LogLevel.NONE),logRequests:false,telemetry:{enabled:false},unsafeRegisterWorker:false,
 unsafeLocalExplorer:false,unsafeObservability:false,bindings:{COOKIE_SECRET:'local-inventory-fixture',GUILD_ID:A,SITE_GUILD_ID:A,DISCORD_APP_ID:appId,DISCORD_BOT_TOKEN:'local-fixture'},
 outboundService:async req=>{
  assert.equal(req.method,'GET','all Discord requests must be read-only');
  const u=new URL(req.url);assert.equal(u.origin,'https://discord.com');
  const p=u.pathname.split('/').slice(3),g=p[1];assert.equal(p[0],'guilds');assert([A,F].includes(g));
  if(p[2]==='permissions'){assert.equal(p[3],'member');assert([mod,other].includes(p[4]));return Response.json({permissions:deny?'0':'4'});}
  assert.equal(p[2],'bans');assert.equal(p.length,3);const limit=Number(u.searchParams.get('limit'));assert(Number.isInteger(limit)&&limit>=1&&limit<=1000);requestedLimits.push(limit);reads++;
  if(rateOnce&&g===A){rateOnce=false;return new Response(null,{status:429,headers:{'Retry-After':'2'}});}
  if(withdrawAfterRead)deny=true;
  if(badOnce&&g===A){badOnce=false;return Response.json([{user:{id:fid(3)}},{user:{id:fid(2)}}]);}
  const after=BigInt(u.searchParams.get('after')||0),ids=bans[g].filter(x=>BigInt(x)>after).slice(0,Math.min(pageMax,limit));
  if(bulky&&g===A){
   const payload=new TextEncoder().encode(JSON.stringify(ids.map(id=>({user:{id,username:'privatefixture'},reason:'🛡'.repeat(510)}))));
   if(payload.length>2_000_000)oversized++;
   const headers={'Content-Type':'application/json'};if(bulky==='declared')headers['Content-Length']=String(payload.length);
   return new Response(new ReadableStream({start(c){c.enqueue(payload);c.close();}}),{headers});
  }
  return Response.json(ids.map(id=>({user:{id,username:'privatefixture'},reason:'private moderator text'})));
 }}));
const call=async(action,actor=mod)=>(await mf.dispatchFetch('http://fixture.local/',{method:'POST',body:JSON.stringify({action,actor})})).json();
const action=(d,name)=>d.data.components.flatMap(r=>r.components).find(b=>b.label===name)?.custom_id.replace('primeapp:bans:','');
const checkPrivate=d=>{assert.equal(d.data.flags,64);assert.deepEqual(d.data.allowed_mentions,{parse:[]});assert(!/private moderator|privatefixture|80000000000000\d+/.test(JSON.stringify(d.data)));};
async function walk(first,predicate,limit=90){
 let v=first;
 for(let j=0;j<limit&&!predicate(v.data.content);j++){checkPrivate(v);const before=reads;
  const next=action(v,'Continue comparison');assert(next,v.data.content);v=await call(next);
  assert(reads-before<=2,'one click reads at most one page from each guild');
 }assert(predicate(v.data.content),v.data.content);checkPrivate(v);return v;
}
(async()=>{
 await call('init');
 deny=true;assert.match((await call('totals')).data.content,/required/);assert.equal(reads,0);deny=false;
 const as=Array.from({length:3005},(_,i)=>fid(3*i)),fs=Array.from({length:2309},(_,i)=>fid(4*i+1));
 bans[A]=as;bans[F]=fs;
 const fset=new Set(fs),expected=as.filter(x=>fset.has(x)).length;
 let v=await call('totals');checkPrivate(v);assert.match(v.data.content,/Pass 1 of 2/);
 const a1=action(v,'Continue comparison'),before=reads;
 const swapped=await call(a1,other);assert.match(swapped.data.content,/expired|already used/);assert.equal(reads,before);
 const records=(await call('raw')).results;assert.equal(records.length,1);const raw=records[0].value;
 assert(/^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$/.test(raw));assert(!raw.includes(as[1])&&!raw.includes('privatefixture')&&!raw.includes('moderator text')&&!raw.includes(mod));
 rateOnce=true;const lag=await call(a1);assert.match(lag.data.content,/rate-limited/);const lagReads=reads;
 const immediate=await call(action(lag,'Continue comparison'));assert.match(immediate.data.content,/rate-limited/);assert.equal(reads,lagReads);
 await new Promise(resolve=>setTimeout(resolve,2200));badOnce=true;
 const bad=await call(action(lag,'Continue comparison'));assert.match(bad.data.content,/cursor has been preserved/);
 withdrawAfterRead=true;const noAccess=await call(action(lag,'Continue comparison'));assert.match(noAccess.data.content,/required/);deny=false;withdrawAfterRead=false;
 const parallel=await Promise.all([call(action(lag,'Continue comparison')),call(action(lag,'Continue comparison'))]);
 assert.equal(parallel.filter(r=>/advanced|already used/.test(r.data.content)).length,1);
 v=parallel.find(r=>r.data.content.includes('in progress'));
 pageMax=223;const pass2=await walk(v,s=>s.includes('Pass 2 of 2'));
 pageMax=417;const done=await walk(pass2,s=>s.includes('Complete ban comparison'));
 assert(done.data.content.includes('Asmongold only: **'+(as.length-expected)+'**'));assert(done.data.content.includes('Olympus Forever only: **'+(fs.length-expected)+'**'));
 assert(done.data.content.includes('Banned in both: **'+expected+'**'));assert.match(done.data.content,/Receipt: [A-Za-z0-9_-]{16}/);
 console.log('PASS thousands of exact 64-bit IDs, asymmetric partial pages, stable block digest, concurrency, two-sided permission checks, 429 and malformed read resume, private ciphertext.');
 bans[A]=[fid(10),fid(20),fid(40)];bans[F]=[fid(20),fid(70)];
 const restarted=await call(action(done,'Start fresh comparison'));const second=await walk(restarted,s=>s.includes('Pass 2 of 2'));
 bans[A]=[fid(10),fid(20),fid(50)];const changed=await walk(second,s=>s.includes('changed between'));assert(!changed.data.content.includes('Banned in both:'));
 console.log('PASS a different member with identical totals invalidates the two-pass comparison.');
 const old=action(changed,'Start fresh comparison');await call('expire');const stale=await call(old);assert.match(stale.data.content,/expired/);
 bans[A]=[];bans[F]=[];v=await call('totals');const empty=await walk(v,s=>s.includes('Complete ban comparison'));
 assert.match(empty.data.content,/Asmongold only: \*\*0\*\*/);assert.match(empty.data.content,/Banned in both: \*\*0\*\*/);
 console.log('PASS expiring the old job rejects replay; both empty lists yield zero totals after two independent reads. Zero provider writes.');
 const large=Array.from({length:1302},(_,i)=>fid(10+i));bans[A]=large;bans[F]=[large[5],large[14],large[1200]];pageMax=1000;
 v=empty;
 for(const mode of ['declared','streamed']){
  bulky=mode;const beforeOverflow=oversized;requestedLimits.length=0;
  v=await call(action(v,'Start fresh comparison'));
  assert(v.data.content.includes('0 distinct accounts')&&v.data.content.includes('500 accounts'),v.data.content);
  assert.equal(oversized,beforeOverflow+1);assert.deepEqual(requestedLimits,[1000,1000]);
  v=await walk(v,s=>s.includes('Complete ban comparison'));assert(requestedLimits.slice(2).every(n=>n===500));
  assert.match(v.data.content,/Asmongold only: \*\*1299\*\*/);assert.match(v.data.content,/Olympus Forever only: \*\*0\*\*/);assert.match(v.data.content,/Banned in both: \*\*3\*\*/);
 }
 console.log('PASS declared and streamed oversized provider pages preserve counts and cursor, shrink only the GET limit and finish both complete reads.');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>mf.dispose());
