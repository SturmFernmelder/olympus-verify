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
const {createHmac,randomUUID}=require('node:crypto');
const root=path.resolve(__dirname,'..'), dir=fs.mkdtempSync(path.join(os.tmpdir(),'forever-access-'));
const source='236932545793490944', target='1578862258392408185', role='1579487172858486814', chat='1578862260355596352';
const ordinary='1552077551839617104', other='800000000000000043';
const guildOfficer='1578862258501460035';
const app='1550176895671341076', appRole='1580569808502792376';
const quarantine='1579159787281850475';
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
    import {runForeverAccess334} from './src/forever-access-window334';
    import {handleRoleContinuation242} from './src/role-reconcile242';
    import {freshProgress333,deferRange333,pending333,retryCursor333,completeRange333,expireCursor333,saveRetryCursor333} from './src/forever-role-census333';
    import {checkRetryFairness333} from './tests/forever_retry_fairness333_runtime.mjs';
    const init=fixture295(seed);
    export default {async fetch(req,b){
      if(new URL(req.url).pathname==='/init')return init.fetch(new Request('https://fixture.test/serving-v1-valid-guid',{method:'POST'}),b);
      const e={...seed.config,DB:createPrivacyWriteAdmissionDatabase(b.DB,'writer','recorded-live-pre-seal-20261017',seed.config.PRIVACY_WRITE_ADMISSION_EPOCH),
        ROSTER_MIN_MEMBERS:'1',LINKS_NOT_BEFORE:'1793833200', VERIFY_NATIVE_SCOPE:JSON.stringify({version:1,guild:'OLYMPUS PRIME',realm:'CAMWOW US2 Realm 3 PvE'}),
        NATIVE_RANK_SYNC232:'off',CANONICAL_RANKS233:JSON.stringify({version:1,enabled:true,profile:CANONICAL_PROFILE233,guildId:'${source}',ranks:CANONICAL_RANKS233.map(r=>({...r,permissions:'0'}))}),
        SITE_GUILD_ID:'${source}',DISCORD_APP_ID:'1550176895671341076',FOREVER_PRIME_ROLE_ID:'${role}',FOREVER_GUILD_CHAT_ID:'${chat}'};
      if(new URL(req.url).pathname==='/fixture'){const {sql,args}=await req.json();return Response.json(await e.DB.prepare(sql).bind(...args).run());}
      if(new URL(req.url).pathname==='/window'){e.COOKIE_SECRET='local private cursor fixture';return Response.json(await runForeverAccess334(e,(await req.json()).token));}
      if(new URL(req.url).pathname==='/signed'){
        e.COOKIE_SECRET='local private cursor fixture';e.PUBLIC_BASE_URL='https://fixture.test';
        const tasks=[],r=await handleRoleContinuation242(req,e,(_label,task)=>tasks.push(task));
        for(const task of tasks)await task();
        return r;
      }
      if(new URL(req.url).pathname==='/retry')e.COOKIE_SECRET='local private cursor fixture';
      if(new URL(req.url).pathname==='/range-saturation'){
        await checkRetryFairness333();
        const state=freshProgress333(10),key='local saturation fixture';
        for(let i=0;i<1024;i++)deferRange333(state,String((BigInt(i)<<54n)+1n),10);
        const full=pending333(state),size=state.ranges.length;
        await retryCursor333(state,key,10);await saveRetryCursor333(state,key,'123456781',10);
        const encrypted=state.active.cursor,first=state.active.range;
        expireCursor333(state,86411);
        const erased=state.active===null;
        const order=[];
        for(let i=0;i<1024;i++){await retryCursor333(state,key,86412);order.push(state.active.range);completeRange333(state,86412);}
        return Response.json({full,size,first,erased,encrypted,order,remaining:pending333(state)});
      }
      if(new URL(req.url).pathname==='/off'){delete e.FOREVER_PRIME_ROLE_ID;delete e.FOREVER_GUILD_CHAT_ID;}
      return Response.json(await syncForeverGuildAccess(e));
    }};`},platform:'browser',target:'es2022',bundle:true,format:'esm',write:false,external:['node:async_hooks']}).outputFiles[0].text;
  const targetRoles=new Map([[subject,new Set([other])]]);
  let standing=[ordinary], sourceCode=0, extraAllow=false, elevated=false, loseReply=false, throttle=false, owner=false;
  let roomMode='normal', pageFault=null, hierarchy='normal', roleReads=0,recheckDelay=0,writeDelay=0;
  let readback=null;
  let botMemberReads=0,quarantineAfter=0;
  let recipientQuarantineRead=0,listedQuarantine=false;
  const privateMarker='FIXTURE_PRIVATE_TEXT_MUST_NOT_LEAVE_DISCORD';
  const writes=[], pages=[], calls=[], changedIds=[], departedIds=new Set(),botIds=new Set(),followups=[];
  const member=(id,roles)=>({user:{id,bot:botIds.has(id)},roles:[...roles],pending:false});
  const mf=new Miniflare(convertV4MiniflareOptions({name:'forever-access-test',script:bundle,modules:true,rootPath:dir,d1Databases:['DB'],
    compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],cf:false,host:'127.0.0.1',port:0,
    log:new Log(LogLevel.NONE),logRequests:false,telemetry:{enabled:false},unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,
    outboundService:async req=>{
      const u=new URL(req.url), p=u.pathname.replace(/^\/api\/v10/,'');
      if(u.origin==='https://fixture.test'){
        assert.equal(u.pathname,'/internal/roles242/continue');assert.equal(req.method,'POST');
        followups.push({body:await req.text(),signature:req.headers.get('X-Olympus-Role-Continuation')});
        return new Response(null,{status:202});
      }
      assert.equal(u.origin,'https://discord.com');
      calls.push(req.method+' '+p);
      if(p==='/guilds/'+target)return Response.json({id:target,owner_id:owner?subject:'800000000000000001'});
      if(p==='/guilds/'+target+'/roles'){
        roleReads++;
        if(recheckDelay&&roleReads===2){await new Promise(r=>setTimeout(r,Math.max(0,recheckDelay-Date.now())));recheckDelay=0;}
        const below=hierarchy==='below'||hierarchy==='changed-on-recheck'&&roleReads>1;
        return Response.json([{id:target,permissions:'0',managed:false},{id:role,name:'OLYMPUS PRIME Member',permissions:elevated?'8':'0',managed:false,position:2},
          {id:appRole,name:'Olympus Verify',permissions:hierarchy==='no-manage'?'0':quarantineAfter?'268435588':'268435456',managed:true,tags:{bot_id:hierarchy==='other-app'?subject:app},position:below?1:3},
          {id:quarantine,name:'Quarantine',managed:false,position:1,permissions:'0'},
          {id:other,permissions:'0',managed:false},{id:guildOfficer,permissions:'0',managed:false}]);
      }
      if(p==='/guilds/'+target+'/members/'+app){
        botMemberReads++;
        return Response.json({user:{id:app,bot:true},roles:hierarchy==='no-role'?[]:[appRole,...(quarantineAfter&&botMemberReads>=quarantineAfter?[quarantine]:[])],pending:false});
      }
      if(p==='/guilds/'+target+'/channels'){
        if(roomMode==='forbidden')return Response.json({code:50001,message:privateMarker},{status:403});
        const room={id:chat,guild_id:roomMode==='foreign'?source:target,type:roomMode==='wrong-type'?2:0,
          permission_overwrites:[{id:target,type:0,deny:roomMode==='world-visible'?'0':'1024',allow:'0'},
            {id:role,type:0,allow:roomMode==='role-hidden'?'0':'1024',deny:'0'},{id:guildOfficer,type:0,allow:'1024',deny:'0'},
            ...(extraAllow?[{id:other,type:0,allow:'1024',deny:'0'}]:[])]};
        const unrelated={id:'800000000000000098',name:privateMarker,type:2,guild_id:target};
        return Response.json(roomMode==='hidden'?[unrelated]:roomMode==='duplicate'?[room,room]:[unrelated,room]);
      }
      if(p==='/guilds/'+target+'/members'){
        if(pageFault)return new Response(pageFault.body,{status:pageFault.status});
        const after=u.searchParams.get('after');pages.push(after);return Response.json([...targetRoles.entries()]
          .filter(([id])=>BigInt(id)>BigInt(after)).sort(([a],[b])=>BigInt(a)<BigInt(b)?-1:1).slice(0,+u.searchParams.get('limit'))
          .map(([id,r])=>member(id,listedQuarantine&&id===subject?[...r,quarantine]:r)));
      }
      const [, , guild,,id,rest,roleId]=p.split('/');
      if(req.method==='GET' && guild===target){
        if(id===subject&&recipientQuarantineRead>0&&--recipientQuarantineRead===0)targetRoles.get(id).add(quarantine);
        if(readback?.armed&&id===subject){
          readback.times.push(Date.now());
          const rate=readback.rates.shift();
          if(rate){
            readback.saw429();
            return Response.json({retry_after:rate.body},{status:429,headers:{'Retry-After':String(rate.header),
              ...(rate.reset?{'X-RateLimit-Reset-After':String(rate.reset),'X-RateLimit-Remaining':String(rate.remaining)}:{})}});
          }
        }
        return Response.json(member(id,targetRoles.get(id)));
      }
      if(req.method==='GET' && guild===source){
        if(throttle)return Response.json({retry_after:1},{status:429,headers:{'Retry-After':'21'}});
        if(departedIds.has(id))return Response.json({code:10007},{status:404});
        if(sourceCode)return Response.json({code:sourceCode},{status:404});
        return Response.json(member(id,standing));
      }
      assert.equal(guild,target);assert.equal(rest,'roles');assert.equal(roleId,role);
      writes.push(req.method);changedIds.push(id);if(req.method==='PUT')targetRoles.get(id).add(role);
      else {assert.equal(req.method,'DELETE');targetRoles.get(id).delete(role);}
      if(writeDelay){await new Promise(r=>setTimeout(r,Math.max(0,writeDelay-Date.now())));writeDelay=0;}
      if(readback&&id===subject)readback.armed=true;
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
    const state=async()=>JSON.parse((await db.prepare("SELECT value FROM site_settings WHERE key='forever:prime-access:v1'").first()).value);
    async function heldAt(expected){
      const result=await once();
      assert.equal(result.state,'held');assert.equal(result.scanned,0);assert.equal(result.passComplete,false);
      assert.deepEqual(result.diagnostic,expected);const persisted=await state();
      assert.deepEqual(persisted.last,result);assert.equal(persisted.after,'0');assert.equal(persisted.until,0);
      for(const sensitive of [privateMarker,subject,role,chat])assert.equal(JSON.stringify(persisted.last).includes(sensitive),false);
      assert.equal(writes.length,0);
    }
    for(const mode of ['no-manage','no-role','other-app','below']){
      hierarchy=mode;await heldAt({stage:'bot_hierarchy'});
    }
    hierarchy='normal';
    // Observe venue drift while exercising zero-scan permission failures independently.
    pageFault={status:403,body:JSON.stringify({code:50013,message:privateMarker})};
    for(const [mode,stage] of [['hidden','private_channel'],['foreign','private_channel'],['duplicate','private_channel'],
      ['wrong-type','private_channel'],['world-visible','channel_overwrites'],['role-hidden','channel_overwrites']]){
      roomMode=mode;await heldAt({stage:'members_page',httpStatus:403,discordCode:50013});
      assert.deepEqual((await state()).last.visibility,{state:mode==='hidden'?'unknown':'changed',diagnostic:{stage}});
    }
    roomMode='forbidden';await heldAt({stage:'members_page',httpStatus:403,discordCode:50013});
    assert.deepEqual((await state()).last.visibility,{state:'unknown',diagnostic:{stage:'guild_channels',httpStatus:403,discordCode:50001}});
    roomMode='normal';
    for(const [status,body,safeCode] of [[403,JSON.stringify({code:50013,message:privateMarker}),50013],
      [403,JSON.stringify({code:987654321,message:privateMarker})],[502,privateMarker]]){
      pageFault={status,body};await heldAt({stage:'members_page',httpStatus:status,...(safeCode?{discordCode:safeCode}:{})});
    }
    pageFault=null;roomMode='hidden';roleReads=0;hierarchy='changed-on-recheck';
    await heldAt({stage:'bot_hierarchy'});assert.equal(roleReads,2);hierarchy='normal';
    for(const revoke of [false,true]){
      if(revoke){targetRoles.get(subject).add(role);targetRoles.get(subject).add(guildOfficer);standing=[];}
      const before=[...targetRoles.get(subject)];
      for(const timing of [1,2]){
        botMemberReads=0;quarantineAfter=timing;
        await heldAt({stage:'bot_quarantine'});
        assert.equal(botMemberReads,timing,'expected the quarantine at venue admission or the last pre-write Discord recheck');
        assert.deepEqual([...targetRoles.get(subject)],before,'no PRIME or manual role may change under quarantine');
      }
    }
    quarantineAfter=0;targetRoles.get(subject).delete(role);targetRoles.get(subject).delete(guildOfficer);standing=[ordinary];
    // .421: the recipient's Forever quarantine is independent of bot and source roles.
    for(const timing of [0,1,2]){
      listedQuarantine=timing===0;
      recipientQuarantineRead=timing;
      const blocked=await call();
      assert.equal(blocked.state,'ok');assert.equal(blocked.held,1);assert.equal(blocked.granted,0);
      assert.deepEqual(blocked.diagnostic,{stage:'member_recheck'});
      assert.equal(writes.length,0,'a quarantine on the page, first read or recheck holds this grant');
      assert.deepEqual([...targetRoles.get(subject)],timing?[other,quarantine]:[other]);
      assert.equal(recipientQuarantineRead,0);
      targetRoles.get(subject).delete(quarantine);
    }
    const first=await call();assert.equal(first.granted,1,JSON.stringify(first));assert.deepEqual([...targetRoles.get(subject)],[other,role]);
    assert.equal(first.diagnostic,undefined);assert.deepEqual((await state()).last,first);
    assert.deepEqual(first.visibility,{state:'unknown',diagnostic:{stage:'private_channel'}});
    assert.equal((await call()).granted,0);assert.deepEqual(writes,['PUT']);
    const expire="UPDATE roster_snapshots SET exported_at=unixepoch()-700 WHERE id=(SELECT MAX(id) FROM roster_snapshots)";
    const fresh="UPDATE roster_snapshots SET exported_at=unixepoch() WHERE id=(SELECT MAX(id) FROM roster_snapshots)";
    await fixtureWrite(expire);assert.equal((await call()).held,1);assert.equal(writes.length,1);await fixtureWrite(fresh);
    standing=[];extraAllow=true;const lost=await call();assert.equal(lost.removed,1);assert.equal(lost.independentAccess,0);assert.deepEqual([...targetRoles.get(subject)],[other]);
    assert.deepEqual(lost.visibility,{state:'unknown',diagnostic:{stage:'private_channel'}});
    targetRoles.get(subject).add(guildOfficer);assert.equal((await call()).officerAccess,0);assert.equal(targetRoles.get(subject).has(guildOfficer),true);
    roomMode='normal';assert.equal((await call()).officerAccess,1);targetRoles.get(subject).delete(guildOfficer);
    assert.equal((await call()).independentAccess,1);extraAllow=false;
    owner=true;const bypass=await call();assert.equal(bypass.administratorAccess,1);assert.equal(bypass.independentAccess,0);owner=false;standing=[ordinary];
    elevated=true;assert.deepEqual((await call()).diagnostic,{stage:'prime_role'});elevated=false;assert.deepEqual(writes,['PUT','DELETE']);
    loseReply=true;assert.equal((await call()).held,1);assert.equal(targetRoles.get(subject).has(role),true);
    assert.equal((await call()).granted,0);assert.deepEqual(writes,['PUT','DELETE','PUT']);
    sourceCode=10004;assert.equal((await call()).held,1);assert.equal(targetRoles.get(subject).has(role),true);
    sourceCode=10007;assert.equal((await call()).removed,1);sourceCode=0;
    recipientQuarantineRead=3;
    const beforeRace=writes.length,raced=await call();
    assert.equal(raced.granted,0);assert.equal(raced.held,1);
    assert(raced.readbackHeld&&raced.uncertainEffect,'a new hold on readback cannot confirm a grant');
    assert.deepEqual([...targetRoles.get(subject)],[other,role,quarantine]);
    assert.equal((await call()).held,1,'quarantine alone never authorizes a role removal');
    assert.deepEqual(writes.slice(beforeRace),['PUT'],'no compensating write or replay');
    standing=[];
    assert.equal((await call()).removed,1,'loss of source standing still removes PRIME during quarantine');
    assert.deepEqual(writes.slice(beforeRace),['PUT','DELETE']);
    assert.deepEqual([...targetRoles.get(subject)],[other,quarantine]);
    targetRoles.get(subject).delete(quarantine);standing=[ordinary];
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
    assert.equal((await once()).passComplete,true,'reset singleton pass');
    const at=n=>String(BigInt(subject)+BigInt(n));
    for(let i=1;i<1000;i++)targetRoles.set(at(i),new Set());
    for(const i of [1,2,200,220,249,250,590,700]){
      departedIds.add(at(i));targetRoles.get(at(i)).add(role);
    }
    const readStart=calls.length, writesStart=writes.length;
    const firstPage=await once();
    assert.equal(firstPage.checksAttempted,4);assert.equal(firstPage.scanned,220);assert.equal(firstPage.granted,1);assert.equal(firstPage.removed,3);
    assert.equal((await state()).after,at(219));assert.equal(targetRoles.get(at(220)).has(role),true,'first deferred holder was preserved');
    throttle=true;const limited=await once();
    assert.equal(limited.state,'held');assert.equal(limited.scanned,0);assert.equal(limited.checksAttempted,1);
    assert.deepEqual(limited.diagnostic,{stage:'source_member',httpStatus:429});assert.deepEqual((await state()).last,limited);
    assert.equal((await state()).after,at(219));throttle=false;
    const next=await once();assert.equal(next.state,'ok');assert.equal(next.scanned,250);
    assert.equal(next.checksAttempted,3);assert.equal(next.removed,3);assert.equal(pages.at(-1),pages.at(-2));
    const successful=[firstPage,next];
    for(let i=0;i<8&&!successful.at(-1).passComplete;i++)successful.push(await once());
    assert.equal(successful.at(-1).passComplete,true);assert.equal(successful.at(-1).scanned,0);
    assert.equal(successful.reduce((a,r)=>a+r.scanned,0),targetRoles.size);
    assert.equal(successful.reduce((a,r)=>a+r.checksAttempted,0),9);
    assert.equal(successful.reduce((a,r)=>a+r.removed,0),8);assert.equal(successful.reduce((a,r)=>a+r.granted,0),1);
    assert.deepEqual(new Set(changedIds.slice(writesStart)),new Set([subject,...departedIds]));assert.equal(writes.length-writesStart,9);
    assert.equal(targetRoles.get(subject).has(role),true);
    for(const id of departedIds)assert.equal(targetRoles.get(id).has(role),false);
    const sourceReads=new Set(calls.slice(readStart).filter(c=>c.startsWith('GET /guilds/'+source+'/members/')).map(s=>s.split('/').at(-1)));
    assert.deepEqual(sourceReads,new Set([subject,...departedIds]),'ordinary unlinked rows never consume proof/Discord lookup slots');
    assert.equal((await state()).after,'0');assert.equal((await once()).scanned,250);assert.equal(pages.at(-1),'0');
    assert.equal(calls.some(c=>c.includes('/channels/')||c.includes('/messages')),false,'guild metadata only');
    const saturate=await once('/range-saturation');
    assert.equal(saturate.full,1024);assert.equal(saturate.size,256);assert.equal(saturate.first,0);assert(saturate.erased);
    assert(!saturate.encrypted.includes('123456781'));assert.deepEqual(saturate.order,Array.from({length:1024},(_,i)=>(i+1)%1024));assert.equal(saturate.remaining,0);
    targetRoles.clear();departedIds.clear();
    const farther=String(BigInt(subject)+(1n<<54n)),bot=at(20);
    targetRoles.set(bot,new Set([role]));botIds.add(bot);targetRoles.set(subject,new Set());
    for(const i of [-4,-3,-2,-1,1,2])targetRoles.set(at(i),new Set([role]));
    targetRoles.set(farther,new Set([role]));targetRoles.set(at(25),new Set());
    targetRoles.set(at(18),new Set([role,other]));departedIds.add(at(18));
    await fixtureWrite("DELETE FROM site_settings WHERE key='forever:prime-access:v1'");
    await fixtureWrite(expire);
    const beforeDeferred=writes.length;
    const firstStale=await once('/retry');assert.equal(firstStale.pendingRetryRanges,1);assert.equal(firstStale.held,4);
    assert.equal(firstStale.scanned,4);assert.equal(firstStale.lane,'census');
    const concurrent=await Promise.all([once('/retry'),once('/retry')]);assert.equal(concurrent.filter(r=>r.state==='busy').length,1);
    let finishStale=await once('/retry');
    if(!finishStale.passComplete)finishStale=await once('/retry');
    assert.equal(finishStale.passComplete,true);assert.equal(finishStale.pendingRetryRanges,2);assert.equal(writes.length,beforeDeferred+1);
    assert.deepEqual([...targetRoles.get(at(18))],[other],'confirmed source departure still revokes while roster freshness is unavailable');
    assert.deepEqual(finishStale.lastCompletedPass.counts,{metadata:11,bots:1,otherMembers:1,candidates:9,current:0,granted:0,removed:1,held:8,deferred:8});
    assert.equal(finishStale.retryWaitingFor,'fresh_roster');
    await fixtureWrite(fresh);
    const firstRetry=await once('/retry');assert.equal(firstRetry.lane,'retry');assert.equal(firstRetry.checksAttempted,4);
    assert.equal(firstRetry.granted,0);assert.equal(firstRetry.held,4);
    const partial=(await state()).progress;
    assert(partial.active.cursor);assert(!JSON.stringify(partial).includes(subject));assert(!JSON.stringify(partial).includes(at(-1)));
    await fixtureWrite(expire);
    const paused=await once('/retry');assert.equal(paused.lane,'census');assert.equal((await state()).progress.active.cursor,partial.active.cursor);
    assert.equal(writes.length,beforeDeferred+1);
    await fixtureWrite(fresh);
    const response=await once('/retry');assert.equal(response.lane,'retry');assert.equal(pages.at(-1),at(-1),'fresh evidence resumes the first unfinished range');
    assert.equal(response.granted,1,'the genuinely verified member beyond the first window is granted on the second fresh retry');
    // Even if an intervening stale primary pass re-marks the first range, the
    // round-robin continues to the older second range before revisiting it.
    let retrySummary=null;
    for(let i=0;i<20&&!retrySummary;i++){const r=await once('/retry');assert(r.checksAttempted<=4);retrySummary=r.lastCompletedRetry;}
    assert(retrySummary);assert.equal(retrySummary.scope,'retry-range-visits');assert.equal(retrySummary.counts.granted,1);assert(retrySummary.counts.held>=7);
    assert.equal(targetRoles.get(subject).has(role),true);assert(targetRoles.get(bot).has(role));
    assert.equal(writes.length,beforeDeferred+2);assert.equal(changedIds.at(-1),subject);
    await fixtureWrite("UPDATE site_settings SET value=json_set(value,'$.progress.completed.unexpected',?) WHERE key='forever:prime-access:v1'",privateMarker);
    const corrupt=await once('/retry');assert.equal(corrupt.state,'held');assert.equal(corrupt.diagnostic.stage,'lease');
    assert(!JSON.stringify(corrupt).includes(privateMarker));assert.equal(writes.length,beforeDeferred+2);
    targetRoles.clear();targetRoles.set(subject,new Set());departedIds.clear();
    const priorWriteCount=writes.length;
    const expiring=async()=>{
      await fixtureWrite("DELETE FROM site_settings WHERE key='forever:prime-access:v1'");
      await fixtureWrite("UPDATE roster_snapshots SET exported_at=unixepoch()-595 WHERE id=(SELECT MAX(id) FROM roster_snapshots)");
      return (600+await db.prepare('SELECT exported_at FROM roster_snapshots ORDER BY id DESC LIMIT 1').first('exported_at'))*1000+100;
    };
    recheckDelay=await expiring();roleReads=0;
    const expired=await once('/retry');assert.equal(recheckDelay,0);assert.equal(expired.pendingRetryRanges,1);assert.equal(expired.held,1);
    assert.equal(writes.length,priorWriteCount,'expired native capability never called Discord');
    await fixtureWrite(fresh);
    assert.equal((await once('/retry')).granted,1,'a revalidated fresh roster resolves the actually missed grant');
    targetRoles.get(subject).delete(role);writeDelay=await expiring();loseReply=true;
    const uncertain=await once('/retry');assert.equal(writeDelay,0);assert.equal(uncertain.held,1);assert.equal(uncertain.pendingRetryRanges,0);
    assert.deepEqual(uncertain.diagnostic,{stage:'role_write',httpStatus:502});assert.equal(writes.length,priorWriteCount+2);
    await fixtureWrite("DELETE FROM site_settings WHERE key='forever:prime-access:v1'");
    targetRoles.get(subject).delete(role);
    for(const i of [-4,-3,-2,-1])targetRoles.set(at(i),new Set([role]));
    await fixtureWrite(expire);
    for(let i=0;i<3;i++)await once('/retry');
    await fixtureWrite(fresh);const prefix=await once('/retry');assert.equal(prefix.lane,'retry');assert.equal(prefix.held,4);assert.equal(prefix.granted,0);
    await fixtureWrite(expire);
    // The native clock remains untouched. The retry cursor's stored expiry
    // has elapsed, as after a day without fresh evidence.
    await fixtureWrite("UPDATE site_settings SET value=json_set(value,'$.progress.active.expires',unixepoch()-1) WHERE key='forever:prime-access:v1'");
    const beforePrefix=writes.length;
    await once('/retry');const warming=await once('/retry');
    assert.equal(warming.metadataPrefixReplayed,4);assert.equal(warming.checksAttempted,0);assert.equal(writes.length,beforePrefix);
    await once('/retry');await fixtureWrite(fresh);
    const lateMember=await once('/retry');assert.equal(lateMember.lane,'retry');assert.equal(lateMember.granted,1);assert.equal(lateMember.checksAttempted,1);
    assert.equal(writes.length,beforePrefix+1);assert.equal(changedIds.at(-1),subject);
    const pulse=async(token)=>(await mf.dispatchFetch('http://fixture.test/window',{method:'POST',body:JSON.stringify({token})})).json();
    const resetWindow=async()=>{await fixtureWrite("DELETE FROM site_settings WHERE key IN ('forever:prime-access-window334','forever:prime-access-backoff334','forever:prime-access:v1')");};
    await resetWindow();await fixtureWrite(fresh);
    targetRoles.clear();departedIds.clear();botIds.clear();
    const holders=[];
    for(let n=-2700;n<61;n++){
      const id=at(n),lost=n<0&&n%50===0;
      targetRoles.set(id,new Set(lost?[role,other]:[other]));
      if(lost){holders.push(id);departedIds.add(id);}
    }
    const started=Date.now(),baseWrites=writes.length;
    let window=await pulse(),ticks=1,roots=1,depth=1;
    const staleToken=window.next;assert(staleToken);
    const concurrentWindow=await Promise.all([pulse(staleToken),pulse(staleToken)]);
    assert.equal(concurrentWindow.filter(w=>w.receipt).length,1,'duplicate continuation crossed the persisted claim');
    window=concurrentWindow.find(w=>w.receipt);ticks++;depth++;
    assert.deepEqual(await pulse(staleToken),{});
    while(!window.receipt.passComplete&&ticks<65){
      assert(window.receipt.checksAttempted<=4);assert(window.receipt.scanned<=250);
      if(window.next){depth++;assert(depth<=8);window=await pulse(window.next);}
      else{roots++;depth=1;window=await pulse();}
      ticks++;
    }
    assert(window.receipt.passComplete);assert.equal(window.receipt.lastCompletedPass.counts.metadata,2761);
    assert.equal(window.receipt.lastCompletedPass.counts.removed,holders.length);
    assert.equal(window.receipt.lastCompletedPass.counts.granted,1);
    assert.equal(writes.length-baseWrites,holders.length+1);assert(targetRoles.get(subject).has(role));
    assert.equal(holders.length,54);assert(ticks>8&&roots>1);
    console.log('PASS '+ticks+' native pages, '+roots+' bounded chain roots, '+(Date.now()-started)+'ms, 2761 Discord fixture rows, 54 removals, 1 native grant from the same officer export.');
    await resetWindow();targetRoles.clear();targetRoles.set(subject,new Set());departedIds.clear();
    throttle=true;const rate=await pulse();throttle=false;
    assert.equal(rate.receipt.diagnostic.httpStatus,429);assert(rate.receipt.retryAt>=Math.floor(Date.now()/1000)+19);
    const noCalls=calls.length;assert.deepEqual(await pulse(),{});assert.equal(calls.length,noCalls);
    await resetWindow();loseReply=true;const lostWindowReply=await pulse();assert.equal(lostWindowReply.receipt.uncertainEffect,true);assert.equal(lostWindowReply.next,undefined);
    await resetWindow();targetRoles.get(subject).delete(role);await fixtureWrite(fresh);
    let working=await pulse();assert(working.next);
    await fixtureWrite(expire);const noCallsWhenExpired=calls.length;
    assert.deepEqual(await pulse(working.next),{});assert.equal(calls.length,noCallsWhenExpired);
    await resetWindow();await fixtureWrite(fresh);followups.length=0;
    const packet=JSON.stringify({version:2,kind:'forever-access',at:Math.floor(Date.now()/1000),nonce:randomUUID()});
    const sign=body=>createHmac('sha256','local private cursor fixture').update('role-continuation280-v2\nhttps://fixture.test\n'+body).digest('hex');
    const send=(body,sig)=>mf.dispatchFetch('http://fixture.test/signed',{method:'POST',headers:{'X-Olympus-Role-Continuation':sig},body});
    assert.equal((await send(packet,'0'.repeat(64))).status,401);
    assert.equal((await send(packet,sign(packet))).status,202);
    assert.equal(followups.length,1);const signal=followups[0];assert.equal(signal.signature,sign(signal.body));
    const signed=JSON.parse(signal.body);assert.equal(signed.kind,'forever-access');
    assert.deepEqual(Object.keys(signed.sweep).sort(),['id','n']);assert(!signal.body.includes(subject));
    const atMost=calls.length;assert.equal((await send(packet,sign(packet))).status,409);assert.equal(calls.length,atMost);
    assert.equal((await send(signal.body,signal.signature)).status,202);
    assert.equal((await send(signal.body,signal.signature)).status,409);assert.equal(followups.length,1);
    await resetWindow();targetRoles.get(subject).delete(role);
    recheckDelay=await expiring();roleReads=0;const beforeWindowExpiry=writes.length;
    const windowExpiry=await pulse();
    assert.equal(recheckDelay,0);assert.equal(windowExpiry.receipt.pendingRetryRanges,1);
    assert.equal(windowExpiry.next,undefined);assert.equal(writes.length,beforeWindowExpiry);
    const short={header:1,body:0.1},long={header:1,body:30};
    async function readbackScenario(method,rates,{duringWait,loseWrite=false}={}){
      await resetWindow();await fixtureWrite(fresh);
      targetRoles.clear();targetRoles.set(subject,new Set(method==='DELETE'?[guildOfficer,other,role]:[guildOfficer,other]));
      standing=method==='DELETE'?[]:[ordinary];
      const start=writes.length;
      let saw429;
      const signaled=new Promise(r=>{saw429=r;});
      readback={rates:[...rates],times:[],saw429,armed:false};
      loseReply=loseWrite;
      try{
        const request=pulse();
        if(duringWait){
          await Promise.race([signaled,request.then(()=>{throw Error('fixture did not reach the throttled read');})]);
          await duringWait();
        }
        const answer=await request;
        assert.deepEqual(writes.slice(start),[method],'only the authorized role mutation was dispatched');
        assert(targetRoles.get(subject).has(other));assert(targetRoles.get(subject).has(guildOfficer));
        return {...answer,times:[...readback.times]};
      }finally{readback=null;}
    }
    for(const [method,count] of [['PUT','granted'],['DELETE','removed']]){
      const r=await readbackScenario(method,[{...short,reset:30,remaining:9}]);
      assert.equal(r.receipt[count],1,JSON.stringify(r));assert.equal(r.receipt.readbackConfirmed,true);
      assert.equal(r.receipt.uncertainEffect,undefined);assert(r.next);
      assert.equal(r.times.length,2);assert(r.times[1]-r.times[0]>=990,'provider Retry-After was honored');
      if(method==='DELETE')assert.equal(r.receipt.officerAccess,1);
    }
    const longLimit=await readbackScenario('PUT',[long]);
    assert.equal(longLimit.times.length,1);assert.equal(longLimit.receipt.readbackHeld,true);
    assert.equal(longLimit.receipt.diagnostic.httpStatus,429);assert.equal(longLimit.receipt.granted,0);
    assert(longLimit.receipt.retryAt*1000>=longLimit.times[0]+29900);assert.equal(longLimit.next,undefined);
    const exhaustedRoute=await readbackScenario('PUT',[{...short,reset:29.5,remaining:0}]);
    assert.equal(exhaustedRoute.times.length,1);assert.equal(exhaustedRoute.receipt.readbackHeld,true);
    assert(exhaustedRoute.receipt.retryAt*1000>=exhaustedRoute.times[0]+29450);assert.equal(exhaustedRoute.next,undefined);
    const repeated=await readbackScenario('DELETE',[short,long]);
    assert.equal(repeated.times.length,2);assert.equal(repeated.receipt.readbackHeld,true);
    assert.equal(repeated.receipt.uncertainEffect,true);assert.equal(repeated.receipt.removed,0);assert.equal(repeated.next,undefined);
    // The exact accepted export changed during the wait but its replacement
    // is still fresh. Its proof must never be borrowed for the original GET.
    const replaced=await readbackScenario('PUT',[short],{duringWait:()=>fixtureWrite("UPDATE roster_snapshots SET exported_at=exported_at-1 WHERE id=(SELECT MAX(id) FROM roster_snapshots)")});
    assert.equal(replaced.times.length,1);assert.equal(replaced.receipt.readbackHeld,true);
    assert.equal(replaced.receipt.granted,0);assert.equal(replaced.next,undefined);
    const unknown=await readbackScenario('PUT',[],{loseWrite:true});
    assert.equal(unknown.times.length,0);assert.equal(unknown.receipt.uncertainEffect,true);
    assert.equal(unknown.receipt.diagnostic.stage,'role_write');assert.equal(unknown.next,undefined);
    console.log('PASS native post-write readbacks: grant and removal confirmed by a single delayed GET, repeated or long 429 and replacement of the original roster held; uncertain writes never retried. Guild Officer and other manual roles preserved.');
    console.log('PASS an expired 24-hour identity cursor replays only a nonidentifying prefix while stale; the next fresh window reaches the fifth candidate in the same dense subcell.');
    console.log('PASS genuine roster-clock expiry after capture queues an uninvoked role effect; losing a provider reply after dispatch never enters the freshness queue.');
    console.log('PASS automatic stale-evidence retry, budget and lease, complete pass counters, encrypted retry continuation, two freshness windows, 1,024-range saturation and expiry fairness. No bot, unrelated role or uncertain member was modified.');
    console.log('PASS Forever guild access: Native 1,000-member D1 grant, idempotent readback, confirmed departure, hidden-room role writes, fresh hierarchy, redacted diagnostics, lost ACK, 1,000-member sparse Discord census, every existing holder visited and 429 continuation');
  }finally{await mf.dispose();}
}
main().finally(()=>fs.rmSync(dir,{recursive:true,force:true})).catch(error=>{console.error(error);process.exitCode=1;});
