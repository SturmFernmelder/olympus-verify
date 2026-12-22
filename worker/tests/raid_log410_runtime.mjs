import worker from '../src/index.ts';
import {NATIVE_GUILD232,NATIVE_SCOPE232} from '../src/native-rank-reconciliation232.ts';
import {titanLogPrefix410,titanPrefix404,titanCopy404} from '../src/raid-weekly-data394.ts';
import {clearSettingsAttribution348} from '../src/raid-feeds-data348.ts';
import {runCloud413,reportWindow413} from '../src/raid-cloud413.ts';
import {handleRoleContinuation242} from '../src/role-reconcile242.ts';
import {createPrivacyWriteAdmissionDatabase} from '../src/privacy-write-admission.ts';
import {provision} from './qualification_runtime_test.mjs';
import {countingD1,fullScans} from './d1_statement_budget.mjs';

export default {async fetch(request,{DB:db},ctx){
  const checks=[];
  const check=(name,ok,detail)=>{if(!ok)throw Error(name+' '+JSON.stringify(detail));checks.push(name);};
  try{
    const packets=await request.json(),fixture=await provision(db);
    const counter=countingD1(db), writer=fixture.DB;
    const env={...fixture,DB:counter.native,GUILD_ID:NATIVE_GUILD232,
      VERIFY_NATIVE_SCOPE:JSON.stringify({version:1,...NATIVE_SCOPE232}),VERIFY_MEMBERSHIP_ONLY:'true',
      COMMUNITY_FEATURES:'events,attendance',VERIFY_SECRET:'fixture-member-secret'};
    const now=packets.record.at,start=packets.record.pulls[0][0],respondent='820000000000000410';
    const birth='4'.repeat(32),key=titanPrefix404+birth+':-',guid='Player-9999-00000002';
    const poll={revision:2,since410:start-1,ref402:'a'.repeat(32),hours:'1'.repeat(168),sizes:[10,20,40],
      retain:now+365*86400,profile:{linked:true,first:'Winter',last:'Healer',guild:'OLYMPUS PRIME',cls:'Priest'}};
    const sql=(s,...params)=>writer.prepare(s).bind(...params);
    const vote=value=>sql('UPDATE site_settings SET value=? WHERE key=?',JSON.stringify(value),key);
    const rows=async()=>(await db.prepare('SELECT key,value,updated_at,updated_by FROM site_settings WHERE key GLOB ? ORDER BY key')
      .bind(titanLogPrefix410+'*').all()).results;
    const copy=async()=>JSON.parse((await db.prepare(titanCopy404).bind(respondent).raw())[0][1]);
    const send=async(body,options={})=>{
      const headers={Authorization:'Bearer '+(options.token??env.WATCHER_TOKEN),'Content-Type':'application/json'};
      counter.start();
      const res=await worker.fetch(new Request('https://verify.example'+(options.path||packets.path),
        {method:'POST',headers,body:JSON.stringify(body)}),{...env,...options.env},ctx);
      const log=counter.stop();
      return {status:res.status,data:res.headers.get('content-type')?.includes('application/json')?await res.json():null,log};
    };
    const fake=JSON.stringify(Array.from({length:999},(_,i)=>({id:String(830000000000000001n+BigInt(i)),
      name:'Other '+i,guid:'Player-9998-'+String(i+1).padStart(8,'0')})));
    await writer.batch([
      sql('INSERT INTO members(discord_id) VALUES(?)',respondent),
      sql('INSERT INTO site_users(discord_id,first_login,last_login,account_incarnation) VALUES(?,?,?,?)',respondent,start-100,now,birth),
      sql("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,guid) VALUES('winter healer','Winter Healer',?,'member',?,?,?)",
        respondent,start-100,start-80,guid),
      sql('INSERT INTO site_settings(key,value,updated_at,updated_by) VALUES(?,?,?,?)',key,JSON.stringify(poll),now,respondent),
      sql("INSERT INTO members(discord_id) SELECT value->>'id' FROM json_each(?)",fake),
      sql(`INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,guid)
        SELECT lower(value->>'name'),value->>'name',value->>'id','member',?2,?2,value->>'guid' FROM json_each(?1)`,fake,start-100),
      sql(`INSERT INTO site_users(discord_id,first_login,last_login)
        SELECT value->>'id',?2,?2 FROM json_each(?1)`,fake,start-100),
      sql(`INSERT INTO site_settings(key,value,updated_at,updated_by)
        SELECT ?1||account_incarnation||':-',json_set(?2,'$.profile.first','Other','$.profile.last',substr(c.name,7)),?3,u.discord_id
        FROM site_users u JOIN characters c ON c.discord_id=u.discord_id WHERE u.discord_id<>?4`,
        titanPrefix404,JSON.stringify(poll),now,respondent),
      sql(`INSERT INTO site_settings(key,value,updated_at)
        SELECT 'unrelated:'||account_incarnation,'non-JSON setting',? FROM site_users`,now)
    ]);
    await db.prepare('ANALYZE').run();
    const before=await copy();
    check('no bearer cannot reach combat-log intake',(await send(packets.record,{token:'missing'})).status===401);
    for(const [name,body,options] of [
      ['missing version',packets.record,{path:packets.path.split('?')[0]}],
      ['duplicate version',packets.record,{path:packets.path+'&keyVersion=raid-log-v1'}],
      ['disabled attendance',packets.record,{env:{COMMUNITY_FEATURES:'events'}}],
      ['legacy verification',packets.record,{env:{VERIFY_MEMBERSHIP_ONLY:'false'}}],
      ['different signature context',packets.record,{env:{VERIFY_SECRET:'another-fixture'}}],
      ['mode swap',{...packets.preview,mode:'record'}],['unknown field',{...packets.record,name:'Player'}],
      ...['wrong','absent','old','future','duplicate','stale','invalid'].map(k=>[k,packets[k]])
    ]){
      const r=await send(body,options);
      check('refuse '+name,r.status>=400&&r.status<500,r.status);
    }
    const preview=await send(packets.preview);
    check('Python Watcher preview reaches the admitted route without a write',
      preview.status===200&&preview.data.mode==='preview'&&preview.data.ok===true&&preview.data.received===1&&
      preview.data.added===0&&!(await rows()).length,[preview.status,preview.data]);
    const skip=async(name,packet=packets.record)=>{
      const r=await send(packet);
      check(name,r.status===200&&r.data.added===0&&!(await rows()).length,[r.status,r.data]);
    };
    await skip('unmatched temporary player tags never attach',packets.unknown);
    for(const [label,change] of [
      ['the vote started after the pull',{since410:start+1}],['expired vote',{retain:now-1}],
      ['withdrawal',{hours:null}],['selected another character',{profile:{...poll.profile,first:'Other'}}]
    ]){
      await vote({...poll,...change}).run();
      await skip(label);
    }
    await vote(poll).run();
    const old=titanPrefix404+'b'.repeat(32)+':-';
    await sql('UPDATE site_settings SET key=? WHERE key=?',old,key).run();
    await skip('reply from an earlier account lifetime');
    await sql('UPDATE site_settings SET key=? WHERE key=?',key,old).run();
    for(const [label,table,field,held,normal] of [
      ['website exclusion','site_users','denied',1,0],['ban','members','banned',1,0],
      ['verification pending','characters','status','queued','member'],
      ['later ownership proof','characters','verified_at',start+1,start-80],
      ['recreated character','characters','guid','Player-9999-99999998',guid]
    ]){
      const update=v=>sql('UPDATE '+table+' SET '+field+'=? WHERE discord_id=?',v,respondent).run();
      await update(held);await skip(label);await update(normal);
    }
    await sql("UPDATE characters SET guid=? WHERE name_key='other 0'",guid).run();
    await skip('conflicting GUID is held');
    await sql("UPDATE characters SET guid='Player-9998-00000001' WHERE name_key='other 0'").run();
    const write=await send(packets.record),one=await rows(),entry=JSON.parse(one[0]?.value??'{}');
    check('Python-signed pull records exactly one private positive day for the verified applicant',
      write.status===200&&write.data.ok&&write.data.mode==='record'&&write.data.added===1&&write.data.received===1&&
      one.length===1&&one[0].updated_by===respondent&&entry.size===20&&entry.at===start&&entry.retain===start+31536000,
      [write.status,write.data,one.length]);
    check('no names, GUIDs, tags, pull counts, boss, notes or raw records in a stored value or receipt',
      /^[a-p]{24}$/.test(entry.seat)&&Object.keys(entry).sort().join()==='at,retain,seat,size'&&
      Object.keys(write.data).sort().join()==='added,mode,ok,received');
    const replay=await send(packets.record);
    check('a repeated upload changes neither the day nor its expiry',
      replay.status===200&&replay.data.added===0&&JSON.stringify(one)===JSON.stringify(await rows()));
    await vote({...poll,retain:now+86400}).run();
    const several=await send(packets.multiple),all=await rows();
    check('one day per size despite multiple pulls, newly added rows bounded by answer expiry',
      several.status===200&&several.data.added===2&&several.data.received===4&&all.length===3&&
      all.filter(r=>JSON.parse(r.value).size!==20).every(r=>JSON.parse(r.value).retain===now+86400),several.data);
    const packed=await copy();
    check('own-copy export omits seat tokens, exposes only the three summaries and preserves the vote',
      !before.logDays.length&&packed.logDays.length===3&&packed.logDays.every(d=>Object.keys(d).sort().join()==='at,retain,size')&&
      packed.hours===before.hours&&!JSON.stringify(packed).includes(guid));
    const plans=await fullScans(db,several.log,['characters','members','site_users','site_settings']);
    check('at roster scale '+several.log.length+' physical statements, '+plans.explained+' plans with no full member scans',
      several.log.length>0&&several.log.length<100&&plans.explained>=3&&plans.scans.length===0,plans);
    // Provider reports use the same authenticated route but have a different
    // signed purpose and carry neither player names nor observer credentials.
    const {wcl,sheet,corrected,restored}=packets,active={...poll,retain:now+86400};
    const sourcePrefix='raid-tools343:titanSource411:'+birth+':-:';
    const sourceRows=async()=>(await db.prepare('SELECT key,value,updated_at,updated_by FROM site_settings WHERE key GLOB ? ORDER BY key')
      .bind(sourcePrefix+'*').all()).results;
    const receipt=(r,p,n)=>r.status===200&&r.data?.ok===true&&r.data.mode===p.mode&&
      r.data.received===p.days.length&&r.data.matched===n&&Object.keys(r.data).sort().join()==='matched,mode,ok,received';
    check('Python signs private deduplicated name tags separately per provider and snapshot',
      wcl.days[0][2].length===2&&!JSON.stringify([wcl,sheet]).includes('Winter')&&
      !wcl.days[0][2].includes(restored.days[0][2][0])&&sheet.days[0][2][0]!==restored.days[0][2][0]);
    for(const [label,body,options] of [
      ['missing bearer',wcl,{token:'missing'}],['disabled attendance',wcl,{env:{COMMUNITY_FEATURES:'events'}}],
      ['legacy scope',wcl,{env:{VERIFY_MEMBERSHIP_ONLY:'false'}}],
      ['different secret',wcl,{env:{VERIFY_SECRET:'another-fixture'}}],
      ['combat-log signature',{...wcl,signature:packets.record.signature}],
      ['provider substitution',{...wcl,mode:'sheet'}],['unsigned size change',{...wcl,days:[[start,40,wcl.days[0][2]]]}],
      ['extra personal field',{...wcl,name:'Winter Healer'}],['expired upload',packets.expired]
    ]){
      const r=await send(body,options);
      check('refuse provider '+label,r.status>=400&&r.status<500,r.status);
    }
    const held=async(label,packet=wcl)=>{
      const r=await send(packet);
      check('provider holds '+label,receipt(r,packet,0)&&!(await sourceRows()).length,[r.status,r.data]);
    };
    await held('unmatched name',packets.unmatched);
    for(const [label,change] of [
      ['poll started after raid',{since410:start+1}],['expired poll',{retain:now-1}],
      ['withdrawn poll',{hours:null}],['different character',{profile:{...active.profile,last:'Tank'}}]
    ]){
      await vote({...active,...change}).run();await held(label);
    }
    await vote(active).run();
    await sql('UPDATE site_settings SET key=? WHERE key=?',old,key).run();
    await held('replaced account');
    await sql('UPDATE site_settings SET key=? WHERE key=?',key,old).run();
    for(const [label,table,field,blocked,normal] of [
      ['website exclusion','site_users','denied',1,0],['ban','members','banned',1,0],
      ['unverified link','characters','status','queued','member'],
      ['later verification','characters','verified_at',start+1,start-80],
      ['later binding','characters','bound_at',start+1,start-100]
    ]){
      const update=v=>sql('UPDATE '+table+' SET '+field+'=? WHERE discord_id=?',v,respondent).run();
      await update(blocked);await held(label);await update(normal);
    }
    await sql("UPDATE characters SET name='Winter Healer' WHERE name_key='other 0'").run();
    await held('ambiguous display name on another account');
    await sql("UPDATE characters SET name='Other 0' WHERE name_key='other 0'").run();
    const sync=await send(wcl),wc=await sourceRows(),day=one[0].key.split(':').at(-1);
    check('WCL matches only the active respondent and uses the same Chicago raid day as local logs',
      receipt(sync,wcl,1)&&wc.length===1&&wc[0].updated_by===respondent&&wc[0].key===sourcePrefix+'wcl:20:'+day,
      [sync.status,sync.data,wc.length]);
    const positive=await send(sheet),both=await sourceRows(),own=await copy();
    check('sheet and WCL retain independent evidence for one day without exposing temporary tags or identifiers',
      receipt(positive,sheet,1)&&both.length===2&&both[0].key===sourcePrefix+'sheet:20:'+day&&
      both.every(r=>r.updated_by===respondent&&
        ![guid,respondent,'Winter',...sheet.days[0][2],...wcl.days[0][2]].some(tag=>r.value.includes(tag)))&&
      own.sources.map(d=>d.source).sort().join()==='sheet,wcl'&&
      own.sources.every(d=>d.size===20&&d.at===start&&d.retain===active.retain&&
        Object.keys(d).sort().join()==='at,retain,size,source'),[positive.status,positive.data,both.length]);
    const history=async()=>JSON.stringify(await sourceRows());
    check('replays of both signed reports leave all original rows unchanged',
      receipt(await send(wcl),wcl,1)&&receipt(await send(sheet),sheet,1)&&await history()===JSON.stringify(both));
    const empty=await send(packets.emptySheet);
    check('empty Sheet cannot clear successful imports',empty.status>=400&&empty.status<500&&await history()===JSON.stringify(both));
    const correction=await send(corrected);
    check('a newer complete sheet removes its previous checkmark only',
      receipt(correction,corrected,0)&&await history()===JSON.stringify(wc)&&
      (await copy()).sources.map(s=>s.source).join()==='wcl',[correction.status,correction.data]);
    const obsolete=await send(sheet);
    check('an out-of-order sheet cannot restore a corrected checkmark',
      obsolete.status<500&&await history()===JSON.stringify(wc));
    check('a newer snapshot can restore the checkmark without changing local logs or poll',
      receipt(await send(restored),restored,1)&&(await sourceRows()).length===2&&
      JSON.stringify(await rows())===JSON.stringify(all)&&
      (await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first('value'))===JSON.stringify(active));
    check('an upcoming sheet can replace a plan but cannot become future attendance',
      receipt(await send(packets.upcoming),packets.upcoming,1)&&
      (await send(packets.futureReport)).status===422&&(await sourceRows()).length===2&&
      (await copy()).sources.find(s=>s.source==='sheet').at===now+86400);
    for(const r of [sync,positive]){
      const plan=await fullScans(db,r.log,['characters','members','site_users','site_settings']);
      check(r.data.mode+' at roster scale '+r.log.length+' statements without a full scan',
        r.log.length>0&&r.log.length<100&&plan.explained>=3&&plan.scans.length===0,plan);
    }
    // .413 executes against the same 1,000 accounts and original Watcher days.
    // Keep separate examples of a pilot reply and both collaborative drafts.
    const pilot='raid-tools343:titan400:'+birth+':-';
    const draftKeys=['raid-tools343:titan402:fixture','raid-tools343:titanDraft404:fixture'];
    await writer.batch([
      sql('INSERT INTO site_settings(key,value,updated_at,updated_by) VALUES(?,?,?,?)',pilot,JSON.stringify(poll),now,respondent),
      ...draftKeys.map((k,i)=>sql('INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,?)',k,
        JSON.stringify({revision:'rev'+i,retain:now+86400,draft:{title:'Test lineup '+i}}),now))
    ]);
    const saved=async()=>JSON.stringify((await db.prepare('SELECT key,value,updated_at,updated_by FROM site_settings WHERE key IN (?,?,?,?) ORDER BY key')
      .bind(key,pilot,...draftKeys).all()).results);
    const originals=await saved(),existing=await history();
    const configured={TITAN_WCL_CLIENT:JSON.stringify({id:'synthetic-client',secret:'synthetic-secret',guild:836891,since:now-604800})};
    const admitted={...env,DB:createPrivacyWriteAdmissionDatabase(counter.native,'writer',
      env.PRIVACY_WRITE_ADMISSION_LAYOUT,env.PRIVACY_WRITE_ADMISSION_EPOCH)};
    const cloud={...admitted,...configured};
    const health=async(suffix='cloud')=>db.prepare('SELECT value,updated_at,updated_by FROM site_settings WHERE key=?')
      .bind('raid-tools343:titanSync411:'+suffix).first();
    check('missing cloud configuration does no work',await runCloud413(admitted,false)==='inactive'&&!await health());
    check('attendance and membership scope are required before cloud discovery',
      await runCloud413({...cloud,COMMUNITY_FEATURES:'events'},false)==='inactive'&&
      await runCloud413({...cloud,VERIFY_MEMBERSHIP_ONLY:'false'},false)==='inactive');
    check('a different guild is held without requesting a token',
      await runCloud413({...cloud,TITAN_WCL_CLIENT:JSON.stringify({...JSON.parse(cloud.TITAN_WCL_CLIENT),guild:1})})==='held');
    const originalWarn=console.warn,warnings=[];
    try{
      console.warn=(...args)=>warnings.push(args);
      const held=await runCloud413({...cloud,TITAN_WCL_CLIENT:'synthetic-private-client-not-json'},true);
      check('bad credentials emit only fixed phase and error category',held==='held'&&
        JSON.stringify(warnings)===JSON.stringify([['titan_wcl_deferred','history','configuration','syntax']]));
    }finally{console.warn=originalWarn;}
    const clock=Date.UTC(2026,11,22,12,9)/1000,cutoff=clock-7*86400;
    const windows=Array.from({length:8},(_,i)=>reportWindow413(clock+900*i,cutoff,true)).sort((a,b)=>a[0]-b[0]);
    check('live discovery honors the start cutoff and the historical rotation covers older days without gaps',
      reportWindow413(clock,clock,false)===null&&reportWindow413(clock,clock-60,true)===null&&
      reportWindow413(clock,clock-60,false)?.[0]===clock-60&&windows[0][0]===cutoff&&
      windows.every(([from,to],i)=>from>=cutoff&&from<to&&to-from<=50*3600&&(!i||from<=windows[i-1][1]))&&
      windows.at(-1)[1]>=clock-2*86400);
    const pc=await send(wcl,{env:configured});
    check('configured cloud refuses Watcher WCL, keeps Sheet and reviewed imports independent',
      pc.status>=400&&pc.status<500&&
      receipt(await send(packets.upcoming,{env:configured}),packets.upcoming,1)&&
      receipt(await send(packets.reviewed,{env:configured}),packets.reviewed,0)&&
      await history()===existing&&!await health());
    check('a failed second guild report commits no partial history or successful cloud receipt',
      await runCloud413(cloud,false)==='held'&&await history()===existing&&!await health());
    counter.start();
    const firstCloud=await runCloud413(cloud,false),cloudLog=counter.stop();
    const imported=await sourceRows(),fromCloud=imported.filter(r=>r.key.startsWith(sourcePrefix+'wcl:'));
    const status=await health(),ten=fromCloud.find(r=>r.key.startsWith(sourcePrefix+'wcl:10:'));
    check('cloud adds one new raid size and preserves the existing WCL day and Sheet byte for byte',
      firstCloud==='synced'&&imported.length===3&&fromCloud.length===2&&ten?.updated_by===respondent&&
      JSON.parse(ten.value).at===start+300&&JSON.parse(ten.value).retain===active.retain&&
      JSON.stringify(imported.filter(r=>r!==ten))===existing&&
      (await copy()).sources.filter(v=>v.source==='wcl').length===2,firstCloud);
    check('only a completed read records a private 24-hour cloud receipt without report, account or credential data',
      status?.updated_by===null&&status.updated_at>=now&&JSON.parse(status.value).retain===status.updated_at+86400&&
      !/Winter|CloudTenRaid|CloudTwenty|synthetic-|mock-access|820000000000000410/.test(JSON.stringify([status,ten.value])));
    const cloudPlan=await fullScans(db,cloudLog,['characters','members','site_users','site_settings']);
    check('cloud at roster scale '+cloudLog.length+' physical statements without full scans',
      cloudLog.length>0&&cloudLog.length<100&&cloudPlan.explained>=3&&cloudPlan.scans.length===0,cloudPlan);
    check('repeated cloud sync leaves evidence expiry, local logs, both polls and both drafts unchanged',
      await runCloud413(cloud,false)==='synced'&&await history()===JSON.stringify(imported)&&
      JSON.stringify(await rows())===JSON.stringify(all)&&await saved()===originals);
    // Exercise the actual signed scheduler boundary. A 202 only claims the
    // nonce. Run the deferred thunk separately before checking D1 health.
    const text=JSON.stringify({version:2,kind:'titan-history',at:Math.floor(Date.now()/1000),nonce:crypto.randomUUID()});
    const bytes=s=>new TextEncoder().encode(s);
    const signer=await crypto.subtle.importKey('raw',bytes(env.COOKIE_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
    const mac=await crypto.subtle.sign('HMAC',signer,bytes('role-continuation280-v2\n'+env.PUBLIC_BASE_URL+'\n'+text));
    const signature=Array.from(new Uint8Array(mac),v=>v.toString(16).padStart(2,'0')).join('');
    const deferred=[],wake=async signed=>handleRoleContinuation242(new Request(env.PUBLIC_BASE_URL+'/internal/roles242/continue',{
      method:'POST',headers:signed?{'X-Olympus-Role-Continuation':signature}:{},body:text
    }),cloud,(_label,work)=>deferred.push(work));
    check('an unsigned history signal cannot dispatch or claim a nonce',(await wake(false)).status===401&&deferred.length===0);
    const latest=await health();
    check('only one signed history signal is accepted and acknowledgement alone does not confirm a sync',
      (await wake(true)).status===202&&(await wake(true)).status===409&&deferred.length===1&&!await health('cloud-history'));
    await deferred[0]();
    const earlier=await health('cloud-history');
    check('an empty historical slice records zero matches independently of current cloud health and earlier positives',
      earlier&&JSON.parse(earlier.value).matched===0&&JSON.stringify(await health())===JSON.stringify(latest)&&
      await history()===JSON.stringify(imported)&&await saved()===originals);
    await clearSettingsAttribution348(fixture,respondent).run();
    check('account erasure removes both provider histories',!(await sourceRows()).length);
    check('account erasure also removes the automatic day summaries',!(await rows()).length);
    return Response.json({checks});
  }catch(e){return Response.json({checks,error:String(e)+' '+e.stack},{status:500});}
}};
