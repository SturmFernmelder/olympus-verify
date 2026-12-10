// Same ordered statements as the operator's D1 file import, executed by native local D1.
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const path=require('node:path');
const {Miniflare,Log,LogLevel,convertV4MiniflareOptions}=require('miniflare');
const {migration,migration333,migration338,migration339,baseline,delta}=require('../scripts/raid-schema-migration316.cjs');
const {RAID_SCHEMA_DATA333:signup}=require('../src/raid-signup-schema-data333.ts');
const {RAID_SCHEMA_DATA338:answers}=require('../src/raid-signup-schema-data338.ts');
const epoch='1'.repeat(32);
const members=['900000000000000001','900000000000000002'];
const legacySignup="INSERT INTO community_event_signups(event_id,discord_id,status,character_name,character_key,rsvp_starts_at,updated_at) VALUES('fixture-raid',?1,'yes','First Hero','first hero',1234,1200)";
async function run() {
  const script=buildSync({stdin:{contents:`
    import './src/index.ts';
    import {assertAdmissionCurrentSchema,createPrivacyWriteAdmissionDatabase} from './src/privacy-write-admission.ts';
    import {readOriginalCompleteSchema} from './src/privacy-schema-source-plan.ts';
    import './src/community-events.ts';
    import {privacyFamilyHistoryDefinition} from './src/privacy-access-family-history.ts';
    import {communityScopedExportPlan,communityScopedEraseStatements} from './src/community-data-registry.ts';
    import {advanceSeries336,seriesDue336} from './src/raid-series336.ts';
    import {ASMONGOLD_ID,VERIFY_APP_ID,FOREVER_RAID_CHANNEL} from './src/forever-discord.ts';
    export default {async fetch(request,env) {
      if(new URL(request.url).pathname==='/answer-plans'){
        const subject='900000000000000001',capture={DB:{prepare(sql){return {bind(...args){return {sql,args};}};}}};
        const ordinary=communityScopedExportPlan(capture,subject,['events']).statements.find(q=>q.sql.includes('raid_signup_answers338'));
        const signed=privacyFamilyHistoryDefinition('community.events.signups').statements(capture,subject,null,25);
        const erasure=communityScopedEraseStatements(capture,subject,['events']).find(q=>q.sql.includes('DELETE FROM community_event_signups'));
        const explain=async q=>(await env.DB.prepare('EXPLAIN QUERY PLAN '+q.sql).bind(...q.args).all()).results.map(row=>row.detail);
        return Response.json({ordinary:await explain(ordinary),signed:await Promise.all(signed.map(explain)),erasure:await explain(erasure)});
      }
      if(new URL(request.url).pathname==='/signup-details'){
        const writer=createPrivacyWriteAdmissionDatabase(env.DB,'writer','recorded-live-pre-seal-20261017','${epoch}');
        const lifecycle=createPrivacyWriteAdmissionDatabase(env.DB,'lifecycle','recorded-live-pre-seal-20261017','${epoch}');
        const [member,other]=${JSON.stringify(members)};
        const detail=id=>writer.prepare("INSERT INTO raid_signup_details333(event_id,discord_id,class_name,spec,note,revision) VALUES('fixture-raid',?1,'mage','frost','fixture note',1)").bind(id);
        const answers=id=>writer.prepare("INSERT INTO raid_signup_answers338(event_id,discord_id,starts_at,answers_json,revision) VALUES('fixture-raid',?1,1234,json_array(json_array('Available?',?2)),1)").bind(id,id===member?'OwnFixtureAnswer338':'ForeignFixtureAnswer338');
        const checkAnswers=async(own,stage)=>{
          const rows=(await writer.prepare("SELECT discord_id,answers_json FROM raid_signup_answers338 WHERE event_id='fixture-raid' ORDER BY discord_id").all()).results;
          if(rows.length!==(own?2:1)||rows.some(r=>r.discord_id!==other&&r.discord_id!==member)||
             !rows.some(r=>r.discord_id===other&&JSON.parse(r.answers_json)[0][1]==='ForeignFixtureAnswer338')||
             rows.some(r=>r.discord_id===member)!==own)throw Error('Wrong signup answer ownership after '+stage);
        };
        const remaining=async()=> (await writer.prepare('SELECT discord_id FROM raid_signup_details333 ORDER BY discord_id').all()).results.map(r=>r.discord_id);
        await writer.batch([detail(member),detail(other),answers(member),answers(other)]);
        const added=await remaining();
        await writer.prepare("UPDATE community_event_signups SET status='tentative' WHERE discord_id=?1").bind(member).run();
        const stillAttending=await remaining();
        await checkAnswers(true,'tentative RSVP');
        await writer.prepare("UPDATE community_event_signups SET character_name='Other Hero',character_key='other hero' WHERE discord_id=?1").bind(member).run();
        const switched=await remaining();
        await checkAnswers(false,'character change');
        await writer.batch([detail(member),answers(member)]);
        await writer.prepare("UPDATE community_event_signups SET status='no' WHERE discord_id=?1").bind(member).run();
        const withdrew=await remaining();
        await checkAnswers(false,'withdrawal');
        await writer.prepare("UPDATE community_event_signups SET status='yes' WHERE discord_id=?1").bind(member).run();
        await writer.batch([detail(member),answers(member)]);
        const holds=['autoSeat335','guildSeatHold335','guildSeatIntent335','teamSeat335','teamWait335'];
        for(const h of holds)await writer.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES('fixture-raid','updated',?1,1234,json_array(?2,1,'bench'))").bind(member,h).run();
        const parent='fixture-series'.padEnd(22,'z'),foreign='foreign-series'.padEnd(22,'z'),series='series'.padEnd(22,'z'),key='raid-series336:'+series;
        const event=(id,owner)=>writer.prepare("INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,'Fixture','',unixepoch()+86400,90,unixepoch()+91800,?2,unixepoch(),unixepoch(),unixepoch()+2500000)").bind(id,owner);
        const changes=(id,actor,fields)=>writer.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?,'updated',?,unixepoch(),?)").bind(id,actor,JSON.stringify(fields));
        const future=new Date(Date.now()+86400000).toISOString().slice(0,16);
        const privateEvent='private-team-series'.padEnd(22,'x'),teamKey='team-series338:'+series;
        await writer.batch([event(parent,member),event(foreign,other),
          event(privateEvent,member),writer.prepare("UPDATE community_events SET op_id='team316:'||id WHERE id=?1").bind(privateEvent),
          writer.prepare("INSERT INTO raid_teams316(id,leader_id,leader_birth,leader_guid,name,philosophy,schedule,timezone,loot,expectations,needs,status,capacity) VALUES('recurrence-test',?1,'old','Player-1-A','Private team','', 'weekly','UTC','loot','', '', 'full',20)").bind(member),
          writer.prepare("INSERT INTO raid_team_events316(event_id,team_id,series_id,occurrence,request_hash,title,timezone,group_mask,assembly_minutes,preparation,charter_revision,loot,expectations) VALUES(?1,'recurrence-test','fixture',0,'fixture','Private raid','UTC',1,10,'Bring food',1,'loot','')").bind(privateEvent),
          changes(privateEvent,null,['teamSeriesTemplate338','team-signature',{prep:'Team secret details'}]),changes(privateEvent,null,['teamSeriesMember338',series]),
          changes(foreign,null,['teamSeriesTemplate338','other-team-signature',{prep:'Separate event'}]),
          writer.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())").bind(teamKey,JSON.stringify({anchor:privateEvent,rev:1,zone:'UTC',wall:future,weeks:1,due:1,check:1,held:false})),
          changes(parent,null,['seriesTemplate336','private-signature',{details:'Private series fixture'}]),changes(parent,null,['seriesMember336',series]),changes(parent,member,['seriesEnrollment336','schedule']),
          changes(foreign,null,['seriesTemplate336','other-signature',{}]),writer.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())").bind(key,JSON.stringify({anchor:parent,status:'active',zone:'UTC',wall:future,weeks:1,revision:1,due:1,check:1}))]);
        const seriesVenue={...env,DB:writer,COMMUNITY_FEATURES:'events',GUILD_ID:ASMONGOLD_ID,SITE_GUILD_ID:ASMONGOLD_ID,DISCORD_APP_ID:VERIFY_APP_ID,FOREVER_RAID_CHANNEL_ID:FOREVER_RAID_CHANNEL};
        const wasDue=await seriesDue336(seriesVenue);
        const roll=who=>writer.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES('fixture-raid','updated',?1,1235,json_array('participantRoll337',1,193,?2,1235))")
          .bind(who,who===member?'MyFixtureReceipt_____A':'ForeignFixtureReceiptA');
        await writer.batch([roll(member),roll(other)]);
        for(const id of [member,other]){
          await writer.batch([
            writer.prepare("INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at) SELECT id,?2,'yes',starts_at,unixepoch() FROM community_events WHERE id=?1").bind(privateEvent,id),
            writer.prepare("INSERT INTO raid_signup_answers338(event_id,discord_id,starts_at,answers_json,revision) SELECT id,?2,starts_at,json_array(json_array('Ready?',?3)),1 FROM community_events WHERE id=?1").bind(privateEvent,id,id===member?'TeamOwnerFixture338':'TeamOtherFixture338')
          ]);
        }
        const teamAnswers=async()=> (await writer.prepare('SELECT discord_id,answers_json FROM raid_signup_answers338 WHERE event_id=?1 ORDER BY discord_id').bind(privateEvent).all()).results;
        const beforeTeam=await teamAnswers();
        if(beforeTeam.length!==2||beforeTeam[0].discord_id!==member||JSON.parse(beforeTeam[0].answers_json)[0][1]!=='TeamOwnerFixture338')throw Error('Private team erasure setup failed');
        await lifecycle.batch(communityScopedEraseStatements({...env,DB:lifecycle},member,['events']));
        const seriesStopped=await advanceSeries336(seriesVenue);
        const privateStopped=await advanceSeries336(seriesVenue);
        const seriesClean=wasDue&&seriesStopped==='closed'&&privateStopped==='closed'&&!await seriesDue336(seriesVenue)&&
          !(await writer.prepare('SELECT 1 FROM site_settings WHERE key IN(?,?)').bind(key,teamKey).first())&&
          !(await writer.prepare("SELECT 1 FROM community_event_changes WHERE event_id=? AND fields<>'[]'").bind(privateEvent).first())&&
          !!await writer.prepare("SELECT 1 FROM community_event_changes WHERE event_id=? AND json_extract(fields,'$[1]')='other-team-signature'").bind(foreign).first()&&
          !(await writer.prepare("SELECT 1 FROM community_event_changes WHERE event_id=? AND (actor IS NOT NULL OR fields<>'[]')").bind(parent).first())&&
          !!await writer.prepare("SELECT 1 FROM community_event_changes WHERE event_id=? AND json_extract(fields,'$[1]')='other-signature'").bind(foreign).first();
        const cleared=(await writer.prepare("SELECT COUNT(*) n FROM community_event_changes WHERE event_id='fixture-raid' AND at=1234 AND actor IS NULL AND fields='[]'").first()).n;
        const rolls=(await writer.prepare("SELECT actor,fields FROM community_event_changes WHERE event_id='fixture-raid' AND at=1235 ORDER BY actor").all()).results;
        const ownRollRemoved=rolls.length===2&&rolls[0].actor===null&&rolls[0].fields==='[]'&&rolls[1].actor===other&&JSON.parse(rolls[1].fields)[3]==='ForeignFixtureReceiptA';
        await checkAnswers(false,'registered account erasure');
        const afterTeam=await teamAnswers();
        if(afterTeam.length!==1||afterTeam[0].discord_id!==other||JSON.parse(afterTeam[0].answers_json)[0][1]!=='TeamOtherFixture338')throw Error('Private team erasure failed to isolate the subject');
        return Response.json({added,stillAttending,switched,withdrew,cleared,ownRollRemoved,seriesClean,afterErasure:await remaining(),
          parents:(await writer.prepare("SELECT discord_id FROM community_event_signups WHERE event_id='fixture-raid' ORDER BY discord_id").all()).results.map(r=>r.discord_id)});
      }
      const source=await readOriginalCompleteSchema(env.DB);
      let serving=false;
      try{
        const db=createPrivacyWriteAdmissionDatabase(env.DB,'writer','recorded-live-pre-seal-20261017','${epoch}');
        await assertAdmissionCurrentSchema(db);
        serving=true;
      }catch{}
      return Response.json({serving,original:source.admitted,objects:source.object_count});
    }}`,resolveDir:path.resolve(__dirname,'..'),loader:'ts'},bundle:true,format:'esm',platform:'browser',external:['node:*'],write:false}).outputFiles[0].text;
  const mf=new Miniflare(convertV4MiniflareOptions({script,
    modules:true,name:'raid-schema-rehearsal',compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],host:'127.0.0.1',port:0,
    cf:false,log:new Log(LogLevel.NONE),logRequests:false,telemetry:{enabled:false},unsafeRegisterWorker:false,
    unsafeLocalExplorer:false,unsafeObservability:false,d1Databases:{DB:'raid-schema-rehearsal'}}));
  try {
    const db=await mf.getD1Database('DB'),p=baseline.profile;
    const statements=[...p.tables,...p.indexes].map(t=>t.sql).concat(p.slotSQL,
      "INSERT INTO privacy_write_admission VALUES(1,'olympus-write-admission-epoch-2',0,'','',0,0,'"+epoch+"','serving')",
      "INSERT INTO site_settings(key,value,updated_at) VALUES('auditTypedNames','115',1)",
      members.map(id=>legacySignup.replace('?1',"'"+id+"'")),p.triggers.map(t=>t.sql));
    for(let i=0;i<statements.length;i+=40)await db.batch(statements.slice(i,i+40).map(sql=>db.prepare(sql)));
    const readProof=async()=>{const r=await mf.dispatchFetch('http://localhost/fixture');assert.equal(r.status,200);return r.json();};
    const prior=await readProof();assert.equal(prior.serving,false);assert.equal(prior.original,0);
    const plan=migration(epoch),native=s=>db.batch(s.map(sql=>db.prepare(sql)));
    const missing=plan.findIndex(sql=>sql.startsWith('CREATE TRIGGER "privacy_admit_raid_'));
    assert(missing>=0);
    // A provider failure for an unrelated statement would otherwise make this negative pass.
    await assert.rejects(native(plan.filter((_,i)=>i!==missing)),/malformed JSON/i);
    assert.equal(await db.prepare("SELECT count(*) n FROM main.sqlite_master WHERE name='raid_teams316'").first('n'),0);
    const result=await native(plan);
    const intermediate=await readProof();assert.equal(intermediate.serving,false);assert.equal(intermediate.original,0);
    assert.equal(result.length,plan.length);
    assert.equal(result.at(-1)?.results?.[0]?.checked,1);
    assert.equal(await db.prepare("SELECT count(*) n FROM sqlite_schema WHERE type='trigger' AND name LIKE 'privacy_admit_raid_%316_%'").first('n'),15);
    await assert.rejects(db.prepare("INSERT INTO raid_teams316(id) VALUES('fixture')").run(),/privacy_write_admission_required/);
    await assert.rejects(native(plan),/malformed JSON/i);
    const next=migration333(epoch);
    const incomplete=next.filter(sql=>!sql.startsWith('CREATE TRIGGER raid_signup_details333_withdraw'));
    assert.equal(incomplete.length,next.length-1);
    await assert.rejects(native(incomplete),/malformed JSON/i);
    assert.equal(await db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='raid_signup_details333'").first('n'),0);
    await db.prepare('CREATE TABLE unexpected333(extra INTEGER)').run();
    await assert.rejects(native(next),/malformed JSON/i);
    await db.prepare('DROP TABLE unexpected333').run();
    const migrated=await native(next);
    assert.equal(migrated.at(-1)?.results?.[0]?.checked,1);
    const predecessor=await readProof();assert.equal(predecessor.serving,false);
    const answerPlan=migration338(epoch);
    await assert.rejects(native(answerPlan.filter(sql=>!sql.startsWith('CREATE TRIGGER raid_signup_answers338_move'))),/malformed JSON/i);
    assert.equal(await db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='raid_signup_answers338'").first('n'),0);
    await db.prepare('CREATE TABLE unknown338(x)').run();
    await assert.rejects(native(answerPlan),/malformed JSON/i);
    await db.prepare('DROP TABLE unknown338').run();
    const answerResult=await native(answerPlan);
    assert.equal(answerResult.at(-1)?.results?.[0]?.checked,1);
    await assert.rejects(native(answerPlan),/malformed JSON/i);
    assert.equal((await readProof()).serving,false);
    const points=migration339(epoch);
    await assert.rejects(native(points.filter(sql=>!sql.startsWith('CREATE UNIQUE INDEX raid_points339_lot'))),/malformed JSON/i);
    assert.equal(await db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='raid_points339'").first('n'),0);
    await native(points);await assert.rejects(native(points),/malformed JSON/i);
    const after=await readProof();assert.equal(after.serving,true);assert.equal(after.original,1);
    assert.equal(after.objects,baseline.objects.length+delta.objects.length+signup.objects.length+answers.objects.length+10);
    const planResponse=await mf.dispatchFetch('http://localhost/answer-plans');
    assert.equal(planResponse.status,200,await planResponse.clone().text());
    const accessPlans=await planResponse.json(),subjectsOnly=p=>p.some(x=>x.includes('community_event_signups_member'))&&
      p.some(x=>x.includes('SEARCH a USING PRIMARY KEY')&&x.includes('event_id=?')&&x.includes('discord_id=?'))&&
      !p.some(x=>/^SCAN (a|raid_signup_answers338)(?: |$)/i.test(x));
    assert(subjectsOnly(accessPlans.ordinary),JSON.stringify(accessPlans.ordinary));
    assert(accessPlans.signed.some(subjectsOnly),JSON.stringify(accessPlans.signed));
    assert(accessPlans.signed.every(p=>!p.some(x=>/^SCAN (a|raid_signup_answers338)(?: |$)/i.test(x))),JSON.stringify(accessPlans.signed));
    assert(accessPlans.erasure.some(x=>x.includes('community_event_signups_member')),JSON.stringify(accessPlans.erasure));
    assert(accessPlans.erasure.some(x=>x.includes('SEARCH raid_signup_answers338 USING PRIMARY KEY')&&x.includes('event_id=?')&&x.includes('discord_id=?')),JSON.stringify(accessPlans.erasure));
    console.log('Actual own-copy and identify-only statements search the member signup index and answer primary key. Registered erasure uses the same member index and cascades by both answer key columns.');
    assert.equal(await db.prepare('SELECT count(*) n FROM community_event_signups').first('n'),2);
    assert.equal(await db.prepare('SELECT count(*) n FROM raid_signup_details333').first('n'),0);
    await assert.rejects(db.prepare("INSERT INTO raid_signup_details333(event_id,discord_id,revision) VALUES('fixture-raid',?1,1)").bind(members[0]).run(),/privacy_write_admission_required/);
    const lifecycle=await mf.dispatchFetch('http://localhost/signup-details');
    assert.equal(lifecycle.status,200,await lifecycle.clone().text());
    assert.deepEqual(await lifecycle.json(),{added:members,stillAttending:members,switched:[members[1]],withdrew:[members[1]],cleared:5,seriesClean:true,ownRollRemoved:true,afterErasure:[members[1]],parents:[members[1]]});
    await assert.rejects(db.prepare("UPDATE raid_signup_details333 SET note='refused' WHERE discord_id=?1").bind(members[1]).run(),/privacy_write_admission_required/);
    await assert.rejects(db.prepare("DELETE FROM raid_signup_details333 WHERE discord_id=?1").bind(members[1]).run(),/privacy_write_admission_required/);
    await assert.rejects(native(next),/malformed JSON/i);
    assert.equal((await db.prepare('PRAGMA foreign_key_check').all()).results.length,0);
    console.log('Native Workerd/D1 migration passed from .316 through .333, .338 and .339. The exact successors preserved existing signups and installed the single-use loot-lot index. Failed checks rolled back, unadmitted writes were refused and private data was removed only for the intended accounts.');
  } finally {await mf.dispose();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
