'use strict';
// Run with node tests/forever_guild_access_workerd.cjs. All Discord traffic is
// intercepted; only the maintained synthetic fixture enters real local D1.
const assert = require('node:assert/strict');
const cp = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildSync } = require('esbuild');
const { Miniflare, Log, LogLevel, convertV4MiniflareOptions } = require('miniflare');
const root=path.resolve(__dirname,'..'), dir=fs.mkdtempSync(path.join(os.tmpdir(),'forever-access-'));
const source='236932545793490944', target='1578862258392408185', role='1579487172858486814', chat='1578862260355596352';
const ordinary='1552077551839617104', other='800000000000000043';
const guildOfficer='1578862258501460035';
async function main() {
  const seedPath=path.join(dir,'seed.json');
  cp.execFileSync(process.execPath,[path.join(__dirname,'launch_membership231_seed.cjs'),seedPath],{windowsHide:true,stdio:'pipe',timeout:60000});
  const seed=JSON.parse(fs.readFileSync(seedPath));
  const subject=seed.tables.find(t=>t.name==='pending').rows[0].discord_id;
  const bundle=buildSync({stdin:{resolveDir:root,contents:`
    import seed from ${JSON.stringify(seedPath)};
    import {fixture295} from './tests/routine_legacy_left295_fixture.mjs';
    import {createPrivacyWriteAdmissionDatabase} from './src/privacy-write-admission';
    import {CANONICAL_RANKS233, CANONICAL_PROFILE233} from './src/canonical-ranks233';
    import {syncForeverGuildAccess} from './src/forever-guild-access';
    const init=fixture295(seed);
    export default {async fetch(req,b){
      if(new URL(req.url).pathname==='/init')return init.fetch(new Request('https://fixture.test/serving-v1-valid-guid',{method:'POST'}),b);
      const e={...seed.config,DB:createPrivacyWriteAdmissionDatabase(b.DB,'writer','recorded-live-pre-seal-20261017',seed.config.PRIVACY_WRITE_ADMISSION_EPOCH),
        ROSTER_MIN_MEMBERS:'1',LINKS_NOT_BEFORE:'1793833200', VERIFY_NATIVE_SCOPE:JSON.stringify({version:1,guild:'OLYMPUS PRIME',realm:'CAMWOW US2 Realm 3 PvE'}),
        NATIVE_RANK_SYNC232:'off',CANONICAL_RANKS233:JSON.stringify({version:1,enabled:true,profile:CANONICAL_PROFILE233,guildId:'${source}',ranks:CANONICAL_RANKS233.map(r=>({...r,permissions:'0'}))}),
        SITE_GUILD_ID:'${source}',DISCORD_APP_ID:'1550176895671341076',FOREVER_PRIME_ROLE_ID:'${role}',FOREVER_GUILD_CHAT_ID:'${chat}'};
      if(new URL(req.url).pathname==='/fixture'){const {sql,args}=await req.json();return Response.json(await e.DB.prepare(sql).bind(...args).run());}
      if(new URL(req.url).pathname==='/off'){delete e.FOREVER_PRIME_ROLE_ID;delete e.FOREVER_GUILD_CHAT_ID;}
      return Response.json(await syncForeverGuildAccess(e));
    }};`},platform:'browser',target:'es2022',bundle:true,format:'esm',write:false,external:['node:async_hooks']}).outputFiles[0].text;
  const targetRoles=new Map([[subject,new Set([other])]]);
  let standing=[ordinary], sourceCode=0, extraAllow=false, elevated=false, loseReply=false, throttle=false, owner=false;
  const writes=[], pages=[], calls=[];
  const member=(id,roles)=>({user:{id,bot:false},roles:[...roles],pending:false});
  const mf=new Miniflare(convertV4MiniflareOptions({name:'forever-access-test',script:bundle,modules:true,rootPath:dir,d1Databases:['DB'],
    compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],cf:false,host:'127.0.0.1',port:0,
    log:new Log(LogLevel.NONE),logRequests:false,telemetry:{enabled:false},unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,
    outboundService:async req=>{
      const u=new URL(req.url), p=u.pathname.replace(/^\/api\/v10/,'');
      assert.equal(u.origin,'https://discord.com');
      calls.push(req.method+' '+p);
      if(p==='/guilds/'+target)return Response.json({id:target,owner_id:owner?subject:'800000000000000001'});
      if(p==='/guilds/'+target+'/roles')return Response.json([{id:target,permissions:'0',managed:false},{id:role,name:'OLYMPUS PRIME Member',permissions:elevated?'8':'0',managed:false},{id:other,permissions:'0',managed:false},{id:guildOfficer,permissions:'0',managed:false}]);
      if(p==='/channels/'+chat)return Response.json({id:chat,guild_id:target,type:0,permission_overwrites:[
        {id:target,type:0,deny:'1024',allow:'0'},{id:role,type:0,allow:'1024',deny:'0'},{id:guildOfficer,type:0,allow:'1024',deny:'0'},
        ...(extraAllow?[{id:other,type:0,allow:'1024',deny:'0'}]:[])]});
      if(p==='/guilds/'+target+'/members'){
        const after=u.searchParams.get('after');pages.push(after);return Response.json([...targetRoles.entries()]
          .filter(([id])=>BigInt(id)>BigInt(after)).sort(([a],[b])=>BigInt(a)<BigInt(b)?-1:1).slice(0,+u.searchParams.get('limit')).map(([id,r])=>member(id,r)));
      }
      const [, , guild,,id,rest,roleId]=p.split('/');
      if(req.method==='GET' && guild===target)return Response.json(member(id,targetRoles.get(id)));
      if(req.method==='GET' && guild===source){
        if(throttle)return Response.json({retry_after:1},{status:429});
        if(sourceCode)return Response.json({code:sourceCode},{status:404});
        return Response.json(member(id,standing));
      }
      assert.equal(guild,target);assert.equal(rest,'roles');assert.equal(roleId,role);
      writes.push(req.method);if(req.method==='PUT')targetRoles.get(id).add(role);
      else {assert.equal(req.method,'DELETE');targetRoles.get(id).delete(role);}
      if(loseReply){loseReply=false;return new Response(null,{status:502});}
      return new Response(null,{status:204});
    }}));
  try {
    const db=await mf.getD1Database('DB');
    const once=async(path='/sync')=>(await mf.dispatchFetch('http://fixture.test'+path,{method:'POST'})).json();
    // An additional empty Discord page confirms the last watermark between sweeps.
    const call=async(path='/sync')=>{const r=await once(path);return path==='/sync'&&r.passComplete?once(path):r;};
    const fixtureWrite=async(sql,...args)=>{const r=await mf.dispatchFetch('http://fixture.test/fixture',{method:'POST',body:JSON.stringify({sql,args})});assert.equal(r.status,200);};
    const fixture=await call('/init');assert.equal(fixture.admitted,true,'genuine native fixture');
    assert.equal((await call('/off')).state,'off');assert.equal(calls.length,0);
    const first=await call();assert.equal(first.granted,1,JSON.stringify(first));assert.deepEqual([...targetRoles.get(subject)],[other,role]);
    assert.equal((await call()).granted,0);assert.deepEqual(writes,['PUT']);
    const expire="UPDATE roster_snapshots SET exported_at=unixepoch()-700 WHERE id=(SELECT MAX(id) FROM roster_snapshots)";
    const fresh="UPDATE roster_snapshots SET exported_at=unixepoch() WHERE id=(SELECT MAX(id) FROM roster_snapshots)";
    await fixtureWrite(expire);assert.equal((await call()).held,1);assert.equal(writes.length,1);await fixtureWrite(fresh);
    standing=[];extraAllow=true;const lost=await call();assert.equal(lost.removed,1);assert.equal(lost.independentAccess,1);assert.deepEqual([...targetRoles.get(subject)],[other]);
    extraAllow=false;targetRoles.get(subject).add(guildOfficer);assert.equal((await call()).officerAccess,1);targetRoles.get(subject).delete(guildOfficer);
    owner=true;const bypass=await call();assert.equal(bypass.administratorAccess,1);assert.equal(bypass.independentAccess,0);owner=false;standing=[ordinary];
    elevated=true;assert.equal((await call()).state,'held');elevated=false;assert.deepEqual(writes,['PUT','DELETE']);
    loseReply=true;assert.equal((await call()).held,1);assert.equal(targetRoles.get(subject).has(role),true);
    assert.equal((await call()).granted,0);assert.deepEqual(writes,['PUT','DELETE','PUT']);
    sourceCode=10004;assert.equal((await call()).held,1);assert.equal(targetRoles.get(subject).has(role),true);
    sourceCode=10007;assert.equal((await call()).removed,1);sourceCode=0;
    const snapshot=await db.prepare('SELECT MAX(id) AS id FROM roster_snapshots').first();
    targetRoles.get(subject).add(role);
    await fixtureWrite("UPDATE characters SET status='left_pending' WHERE discord_id=? AND status='member'",subject);
    await fixtureWrite("UPDATE roster_members SET name_key='replacement',name='Replacement',guid='Player-4613-FFFFFFFF' WHERE snapshot_id=? AND name_key='fern melder'",snapshot.id);
    assert.equal((await call()).held,1);assert.equal(targetRoles.get(subject).has(role),true);
    await fixtureWrite("UPDATE characters SET status='left' WHERE discord_id=? AND status='left_pending'",subject);
    let departed=await call();assert.equal(departed.removed,1,JSON.stringify(departed));assert.deepEqual([...targetRoles.get(subject)],[other]);
    await fixtureWrite("UPDATE roster_members SET name_key='fern melder',name='Fern Melder',guid='Player-4613-12345678' WHERE snapshot_id=? AND name_key='replacement'",snapshot.id);
    await fixtureWrite("UPDATE characters SET status='member' WHERE discord_id=? AND name_key='fern melder'",subject);
    await fixtureWrite(fresh);
    for(let i=1n;i<=6n;i++)targetRoles.set(String(BigInt(subject)+i),new Set());
    // Reset to the first page after the singleton fixture's final ID.
    const initial=await once();assert.equal(initial.scanned,4);
    const boundary=await once();assert.equal(boundary.scanned,2);assert.equal(boundary.passComplete,false);
    assert.equal((await once()).passComplete,true);
    const partial=await call();assert.equal(partial.scanned,4);assert.equal(partial.passComplete,false);
    throttle=true;assert.equal((await call()).state,'held');throttle=false;
    const next=await call();assert.equal(next.scanned,3);assert.equal(next.passComplete,false);assert.equal(pages.at(-1),pages.at(-2));
    assert.equal((await once()).passComplete,true);assert.equal((await call()).scanned,4);assert.equal(pages.at(-1),'0');
    console.log('PASS Forever guild access: Native 1,000-member D1 grant, idempotent readback, no unrelated role writes, standing loss, guessed/unknown 404, stale or incomplete links, confirmed departure, channel/privilege drift, lost ACK, bounded cursor and 429 continuation');
  }finally{await mf.dispose();}
}
main().finally(()=>fs.rmSync(dir,{recursive:true,force:true})).catch(error=>{console.error(error);process.exitCode=1;});
