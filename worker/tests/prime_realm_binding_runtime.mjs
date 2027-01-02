import worker from '../src/index.ts';
import {sourceRows229} from '../src/site-launch229.ts';
import {captureRosterLineage275} from '../src/roster-verification275.ts';
import {nativeRankSchemeByProfile,STEWARD_NATIVE_PROFILE,STEWARD_RANK_DIGEST} from '../src/native-rank-schemes.ts';
import {NEUTRAL_IDENTITY_PROFILE280,NEUTRAL_IDENTITY_PURPOSE280,NEUTRAL_IDENTITY_REASON280} from '../src/consumed-identity280.ts';
import {countingD1,fullScans} from './d1_statement_budget.mjs';
import {raidAdmissionCatalogue316} from '../src/raid-schema316.ts';
import {ADMISSION_PROTOCOL} from '../src/privacy-write-admission-catalogue.ts';
import {createPrivacyWriteAdmissionDatabase} from '../src/privacy-write-admission.ts';
import {admitPrimeRoster,recordPrimeBinding} from '../src/prime-realm-binding.ts';
import {LAUNCH_OPERATIONS_PROTOCOL229,DISCOVERY_OPERATIONS_PROTOCOL235} from '../src/launch-operations229.ts';
import {captureLaunchVerification,captureNativeMembershipProof,verifyNativeMembershipProof,captureLaunchMembershipSource} from '../src/launch-verification227.ts';
import {NATIVE_GUILD232,NATIVE_SCOPE232} from '../src/native-rank-reconciliation232.ts';
import {STEWARD_RANK_NAMES,COGM_NATIVE_PROFILE,COGM_RANK_DIGEST} from '../src/native-rank-schemes.ts';
import {CANONICAL_GUILD233,CANONICAL_PROFILE233,CANONICAL_RANKS233} from '../src/canonical-ranks233.ts';
import {REFRESH_ROSTER_SNAPSHOT,START_ROSTER_SNAPSHOT,COMPLETE_ROSTER_SNAPSHOT} from '../src/roster.ts';

const EPOCH='a'.repeat(32), token='synthetic-roster-only-bearer-for-this-fixture';
const names=['Fixture Master','Ñò Example','Other Member','Fourth Member','Fifth Member','Sixth Member','Ordinary Member','Unlinked Member'];
const members=names.map((name,i)=>({name,guid:'Player-9999-'+String(i+1).padStart(8,'0'),
  rankIndex:i>=2&&i<=4?9:i?8:0,rank:i>=2&&i<=4?'Initiate':i?'Member':'Guild Master'}));
const steward={version:1,names:STEWARD_RANK_NAMES};
const cogmTable={version:1,names:['Guild Master','Co-Guild Master','Officer','Officer Alt','Raid Leader','Veteran','Raider','Alt','Member','Initiate']};
const marker={version:1,kind:'prime-guild-master',observerGuid:members[0].guid};
const scope={version:1,...NATIVE_SCOPE232};
const endpoint='/ingest/roster?keyVersion=native-roster-v2';

function standingEnv(env,token) {
  return {...env,SITE_GUILD_ID:CANONICAL_GUILD233,DISCORD_BOT_TOKEN:token,
    CANONICAL_RANKS233:JSON.stringify({version:1,enabled:true,profile:CANONICAL_PROFILE233,guildId:CANONICAL_GUILD233,
      ranks:CANONICAL_RANKS233.map(row=>({...row,permissions:'0'}))})};
}

async function checkDesktopScale(check,env,ctx,call,latest,named) {
  const stamp=named.exportedAt+100, team=[members[0],...Array.from({length:999},(_,i)=>({
    name:'Scale Member '+String(i+1).padStart(4,'0'),guid:'Player-9998-'+String(i+1).padStart(8,'0'),rank:'Member',rankIndex:8}))];
  for(const row of team.slice(6,11))Object.assign(row,{rank:'Initiate',rankIndex:9});
  for(const row of team.slice(11,16))Object.assign(row,{rank:'Veteran',rankIndex:6});
  const uploaded=await call({...named,exportedAt:stamp,members:team});
  const snapshot=await latest();
  check('Full route admits one thousand native rows with the enrolled GM',uploaded.status===200&&snapshot.member_count===1000&&snapshot.exported_at===stamp,uploaded);
  const db=env.DB, writer=createPrivacyWriteAdmissionDatabase(db,'writer','canonical',EPOCH);
  const links=JSON.stringify(team.slice(1).map((row,i)=>({...row,id:String(820000000000000001n+BigInt(i))})));
  await writer.batch([
    writer.prepare("INSERT INTO members(discord_id) SELECT json_extract(value,'$.id') FROM json_each(?1)").bind(links),
    writer.prepare(`INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,source,guid)
      SELECT lower(json_extract(value,'$.name')),json_extract(value,'$.name'),json_extract(value,'$.id'),'member',?2,?2,'whisper',json_extract(value,'$.guid')
      FROM json_each(?1)`).bind(links,stamp-30),
    writer.prepare(`INSERT INTO roster_snapshots(id,exported_at,received_at,source,member_count,complete,trusted)
      SELECT value,?1+value,?1+value,'fixture historical',1000,1,1 FROM json_each('[-1,-2,-3,-4,-5,-6,-7,-8,-9]')`).bind(stamp),
    writer.prepare(`INSERT INTO roster_members(snapshot_id,name_key,name,guid,rank,rank_index)
      SELECT s.id,r.name_key,r.name,r.guid,r.rank,r.rank_index FROM roster_snapshots s
      CROSS JOIN roster_members r WHERE s.id<0 AND r.snapshot_id=?1`).bind(snapshot.id)
  ]);
  // A busy guild accumulates many non-identity receipts per subject. Exercise
  // both full and narrow reads against real D1 data with stale links.
  await writer.prepare(`INSERT INTO role_settlements(id,subject,purpose,guild_id,role_id,desired,state,reason,created_at,expires_at,native_guid)
    SELECT 'synthetic-'||c.discord_id||'-'||j.value,c.discord_id,'unrelated','sample','test',1,'settled','test',?1,?1+299,c.guid
    FROM characters c CROSS JOIN json_each(?2) j`).bind(stamp,JSON.stringify(Array.from({length:20},(_,i)=>i))).run();
  await db.prepare('ANALYZE').run();
  const history=await db.prepare('SELECT COUNT(*) AS n FROM roster_members WHERE snapshot_id<0').first();
  const app=standingEnv(env,'synthetic-member-lookup-desktop-scale'), headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
  const launch=captureLaunchVerification(app),lineage=captureRosterLineage275(app,launch);
  const scheme=nativeRankSchemeByProfile(STEWARD_NATIVE_PROFILE,STEWARD_RANK_DIGEST);
  const source=(DB,ids)=>sourceRows229({...app,DB},launch,stamp+1,stamp-10,lineage,scheme,false,!ids,ids);
  const narrow=[team[0].guid,team[1].guid];
  for(const ids of [undefined,narrow]) {
    const counter=countingD1(db);
    counter.start();
    const rows=await source(counter.native,ids), statements=counter.stop();
    check('One authority read rejects stale links backed only by unrelated role history',
      statements.length===1&&rows.length===(ids?2:1000)&&rows.filter(x=>x.verification==='unknown').length===rows.length-1);
    const [{sql,values}]=statements;
    const {meta}=await db.prepare(sql).bind(...values).all();
    check('D1 reads '+meta.rows_read+' rows for '+(ids?'two GUIDs':'the complete snapshot')+' with 19,980 settled receipts',
      meta.rows_read>0&&meta.rows_read<(ids?1600:50000)&&meta.rows_written===0,meta);
  }
  const response=await worker.fetch(new Request('https://verify.example/queue/unverified?keyVersion=launch-roster-display-v3',{headers}),app,ctx);
  const display=await response.json(), witnesses=new Map((display.verified??[]).map(row=>[row.guid,row.bindingWitness]));
  const current=await worker.fetch(new Request('https://verify.example/queue/unverified?keyVersion=launch-roster-display-v4',{headers}),app,ctx);
  const timed=await current.json();
  check('Only v4 publishes current verification seconds and retains the exact standing witnesses at roster scale',
    current.status===200 && timed.protocol==='launch-roster-display-v4' && timed.verified.length===999 &&
    timed.verified.every(row=>row.verifiedAt===stamp-30 && row.bindingWitness===witnesses.get(row.guid)) &&
    [...timed.unverified,...timed.unknown,...display.verified].every(row=>!('verifiedAt' in row)));
  check('Genuine strict display produces 999 distinct linked character witnesses next to 9,000 historical rows',
    response.status===200&&history.n===9000&&witnesses.size===999&&new Set(witnesses.values()).size===999);
  for(const [kind,start] of [['members',1],['initiates',6],['veterans',11]]) {
    const targets=team.slice(start,start+5).map(({guid})=>({guid,bindingWitness:witnesses.get(guid)}));
    const counter=countingD1(db);
    counter.start();
    const view=await worker.fetch(new Request('https://verify.example/queue/desktop-standing?keyVersion=desktop-standing-v1',
      {method:'POST',headers,body:JSON.stringify({kind,actorGuid:team[0].guid,snapshotAt:stamp,targets})}),{...app,DB:counter.native},ctx);
    const report=await view.json(), log=counter.stop();
    check('Five '+kind+' status reads in a 1,000-member roster retain positional output and never issue a native action',
      view.status===200&&JSON.stringify(report.results)===JSON.stringify(Array(5).fill('non-knight'))&&
      Object.keys(report).sort().join(',')==='observedAt,results,snapshotAt',report);
    const plans=await fullScans(db,log,['characters','roster_members']);
    check('At maximum batch size for '+kind+', '+log.length+' physical D1 statements include '+plans.explained+' link/roster checks with zero whole-history table scans',
      log.length>0&&log.length<100&&plans.explained>=7&&plans.scans.length===0,plans);
  }
  // Neutral receipts outrank earlier canonical receipts. Within one kind
  // the earliest (created_at,id) still supplies the exact identity witness.
  const receipt=(neutral,id,clock)=>writer.prepare(`INSERT INTO role_settlements(
      id,subject,purpose,guild_id,role_id,desired,state,reason,created_at,expires_at,checked_at,
      native_guid,native_profile,native_rank,native_rank_name,roster_id,request_digest)
    SELECT ?1,c.discord_id,?2,?3,?4,1,'settled',?5,?6,?6+299,?6,c.guid,?7,?8,?9,?10,?11
      FROM characters c WHERE c.guid=?12`).bind(id.repeat(32),neutral?NEUTRAL_IDENTITY_PURPOSE280:'canonical_identity233',
      NATIVE_GUILD232,neutral?NATIVE_GUILD232:CANONICAL_RANKS233[8].roleId,
      neutral?NEUTRAL_IDENTITY_REASON280:'canonical233_original_control_verified',clock,
      neutral?NEUTRAL_IDENTITY_PROFILE280:CANONICAL_PROFILE233,neutral?null:8,neutral?null:'Member',
      snapshot.id,id.repeat(64),team[1].guid);
  const verifiedBy=async id=>{
    const row=(await source(db,narrow)).find(x=>x.guid===team[1].guid);
    return row?.verification==='verified'&&row.lineageAnchorId===id.repeat(32);
  };
  await receipt(false,'a',stamp-5).run();
  check('Canonical lineage still verifies a pre-cutoff link',await verifiedBy('a'));
  await writer.batch([receipt(true,'d',stamp),receipt(true,'c',stamp-1),receipt(true,'b',stamp-1)]);
  check('Neutral precedence and deterministic tie-breaking survive receipt consolidation',await verifiedBy('b'));
  await writer.prepare("UPDATE roster_members SET rank_index=0 WHERE snapshot_id=?1 AND guid=?2").bind(snapshot.id,team[3].guid).run();
  check('A conflicting master outside the GUID selection stays visible to the guard',
    (await source(db,narrow)).filter(x=>x.currentSlot===0).length===2);
  await writer.prepare("UPDATE roster_members SET rank_index=8,guid=?1 WHERE snapshot_id=?2 AND guid=?3").bind(team[1].guid,snapshot.id,team[3].guid).run();
  const duplicates=(await source(db,narrow)).filter(x=>x.guid===team[1].guid);
  check('Duplicate native GUIDs cannot gain authority from a valid receipt',
    duplicates.length===2&&duplicates.every(x=>x.verification==='unknown'&&x.lineageAnchorId===null));
  await writer.prepare("UPDATE roster_members SET guid=?1 WHERE snapshot_id=?2 AND name=?3").bind(team[3].guid,snapshot.id,team[3].name).run();
  await writer.prepare('UPDATE roster_snapshots SET member_count=999 WHERE id=?1').bind(snapshot.id).run();
  check('Narrow reads reject a mismatched whole-roster count',(await source(db,narrow)).length===0);
  await writer.prepare('UPDATE roster_snapshots SET member_count=1000 WHERE id=?1').bind(snapshot.id).run();
  // Construct the tie directly in the fixture: the normal ingestion path prevents
  // creating two different snapshots from the same replayed upload.
  await writer.batch([
    writer.prepare(`INSERT INTO roster_snapshots(id,exported_at,received_at,source,member_count,content_hash,complete,trusted)
      SELECT id+1,exported_at,received_at,source,member_count,content_hash,complete,trusted FROM roster_snapshots WHERE id=?1`).bind(snapshot.id),
    writer.prepare(`INSERT INTO roster_members(snapshot_id,name_key,name,guid,rank,rank_index)
      SELECT snapshot_id+1,name_key,name,guid,rank,rank_index FROM roster_members WHERE snapshot_id=?1`).bind(snapshot.id),
  ]);
  const sameClock=await worker.fetch(new Request('https://verify.example/queue/desktop-standing?keyVersion=desktop-standing-v1',
    {method:'POST',headers,body:JSON.stringify({actorGuid:team[0].guid,snapshotAt:stamp,targets:[{guid:team[1].guid,bindingWitness:witnesses.get(team[1].guid)}]})}),app,ctx);
  const replacement=await sameClock.json();
  check('A different current snapshot with the same clock, character and account retires the original witness before Discord',
    sameClock.status===200&&replacement.results?.length===1&&replacement.results[0]==='unavailable',replacement);
}

async function checkDesktopStanding(check,env,db,snapshot,ctx,veteranSlot) {
  const subject=members[5], sibling=members[6], actorGuid=members[0].guid;
  const route='/queue/desktop-standing?keyVersion=desktop-standing-v1';
  const stamp=snapshot.exported_at;
  const bearer=value=>({Authorization:'Bearer '+value,'Content-Type':'application/json'});
  const call=async(body,credential=token)=>{
    const request=new Request('https://verify.example'+route,{method:'POST',headers:bearer(credential),body:JSON.stringify(body)});
    const response=await worker.fetch(request,env,ctx);
    return {status:response.status,body:response.headers.get('content-type')?.includes('application/json')?await response.json():await response.text()};
  };
  const display=async()=>{
    const response=await worker.fetch(new Request('https://verify.example/queue/unverified?keyVersion=launch-roster-display-v3',
      {headers:bearer(token)}),env,ctx);
    const view=await response.json();
    return {status:response.status,rows:new Map((view.verified??[]).map(row=>[row.guid,row.bindingWitness]))};
  };
  const request=(rows,people=[subject])=>({actorGuid,snapshotAt:stamp,targets:people.map(({guid})=>({guid,bindingWitness:rows.get(guid)}))});
  const result=(reply,statuses,limited=false)=>reply.status===200 && reply.body.snapshotAt===stamp &&
    Number.isSafeInteger(reply.body.observedAt) && reply.body.observedAt<=Math.floor(Date.now()/1000) &&
    reply.body.observedAt>=Math.floor(Date.now()/1000)-5 && JSON.stringify(reply.body.results)===JSON.stringify(statuses) &&
    Object.keys(reply.body).sort().join(',')===(limited?'observedAt,results,retryAfterSeconds,snapshotAt':'observedAt,results,snapshotAt');
  const ledger=()=>db.prepare('SELECT (SELECT COUNT(*) FROM role_settlements) AS roles,(SELECT COUNT(*) FROM invite_queue) AS invites,(SELECT COUNT(*) FROM pending) AS tickets').first();
  const before=await ledger(), previous=env.DISCORD_BOT_TOKEN, realClock=Date.now;
  try {
    env.DISCORD_BOT_TOKEN='synthetic-member-lookup-desktop-cycle';
    const displayResult=await display(), rows=displayResult.rows, job=request(rows);
    check('Desktop standing receives a real strict v3 subject witness before any signed promotion selection exists',
      displayResult.status===200 && /^[0-9a-f]{64}$/.test(rows.get(subject.guid)) && rows.get(subject.guid)!==rows.get(sibling.guid));
    const expected=['not-in-discord-server','non-knight','knight','non-knight'];
    for(let i=0;i<expected.length;i++) {
      Date.now=()=>(stamp+[3700,4000,4300,86399][i])*1000;
      const answer=await call(job);
      check('Original v3 witness alone reads '+expected[i]+' at desktop observation '+(i+1)+' without emitting any native authority',
        result(answer,[expected[i]]),answer);
    }
    check('An older still-valid witness works after the strict display itself closes',(await display()).status===409);
    Date.now=realClock;
    check('Desktop standing requires a valid Watcher bearer before any provider I/O',(await call(job,'invalid')).status===401);
    for(const targets of [[],[{}],[{guid:subject.guid,bindingWitness:'bad'}],[...job.targets,...job.targets],
      [...request(rows,[subject,sibling]).targets].reverse(),members.slice(1,7).map(m=>({guid:m.guid,bindingWitness:'0'.repeat(64)}))]) {
      const invalid=await call({...job,targets});
      check('Desktop refuses malformed or unsupported target selection '+targets.length+'/'+Object.keys(targets[0]??{}).length,invalid.status===400,invalid);
    }
    const wrongMaster=await call({...job,actorGuid:members[3].guid}), older=await call({...job,snapshotAt:stamp-1});
    check('An unenrolled officer cannot use a genuine strict witness',wrongMaster.status===409,wrongMaster);
    await db.prepare("UPDATE roster_members SET rank_index=8,rank='Member' WHERE snapshot_id=?1 AND guid=?2").bind(snapshot.id,actorGuid).run();
    const departedMaster=await call(job);
    check('The enrolled actor must also occupy the current trusted guild master seat',departedMaster.status===409,departedMaster);
    await db.prepare("UPDATE roster_members SET rank_index=0,rank='Guild Master' WHERE snapshot_id=?1 AND guid=?2").bind(snapshot.id,actorGuid).run();
    check('A mismatched native epoch cannot reuse the witness',older.status===409,older);
    await db.prepare('UPDATE roster_snapshots SET exported_at=?1 WHERE id=?2').bind(stamp+1,snapshot.id).run();
    const superseded=await call(job);
    check('An authentic display from an older exact native epoch cannot query the retimestamped snapshot',superseded.status===409,superseded);
    await db.prepare('UPDATE roster_snapshots SET exported_at=?1 WHERE id=?2').bind(stamp,snapshot.id).run();
    const wrongTarget=await call({...job,targets:[{guid:subject.guid,bindingWitness:rows.get(sibling.guid)}]});
    check('Another verified character’s witness cannot select the subject',result(wrongTarget,['unavailable']),wrongTarget);
    const initiate=await call(request(rows,[members[3]]));
    check('A verified Initiate with a valid display proof cannot enter the desktop Member lane',result(initiate,['unavailable']),initiate);
    await db.prepare('UPDATE members SET banned=1 WHERE discord_id=?1').bind('800000000000000015').run();
    const denied=await call(job);
    check('A ban withdraws this exact display subject before any Discord read',result(denied,['unavailable']),denied);
    await db.prepare('UPDATE members SET banned=0 WHERE discord_id=?1').bind('800000000000000015').run();
    await db.prepare('INSERT INTO site_users(discord_id,first_login,last_login,denied) VALUES(?1,?2,?2,1)').bind('800000000000000015',stamp).run();
    const siteDenied=await call(job);
    check('A verified but permanently denied site account is excluded before the provider lookup',result(siteDenied,['unavailable']),siteDenied);
    await db.prepare('UPDATE site_users SET denied=0 WHERE discord_id=?1').bind('800000000000000015').run();
    await db.prepare('UPDATE characters SET discord_id=?1 WHERE guid=?2').bind('800000000000000016',subject.guid).run();
    const rebound=await call(job);
    check('A changed account with the same character, GUID and null label cannot use the old witness',result(rebound,['unavailable']),rebound);
    await db.prepare('UPDATE characters SET discord_id=?1 WHERE guid=?2').bind('800000000000000015',subject.guid).run();
    for(const offset of [-1,86400]) {
      Date.now=()=>(stamp+offset)*1000;
      const refused=await call(job);
      check('Desktop scope rejects native clock offset '+offset+' without issuing a lookup',refused.status===409,refused);
    }
    Date.now=realClock;
    env.DISCORD_BOT_TOKEN='synthetic-member-lookup-desktop-kinds';
    const currentRows=(await display()).rows;
    const lane=(kind,people)=>({...request(currentRows,people),kind});
    const veteran=lane('veterans',[subject]);
    for(const kind of ['veteran','Veterans','all','',null,3,{},['members','veterans']]) {
      check('Desktop refuses unsupported rank filter '+JSON.stringify(kind),(await call({...veteran,kind})).status===400);
    }
    check('Only the request can select the rank, never an individual target',
      (await call({...veteran,targets:[{...veteran.targets[0],kind:'members'}]})).status===400);
    check('An extra action field cannot turn a standing read into an order',(await call({...veteran,action:'promote'})).status===400);
    const initiates=await call(lane('initiates',[members[2],members[3],subject]));
    check('Eligible Initiates can read Knight standing and an out-of-rank Member stays unavailable',
      result(initiates,['non-knight','knight','unavailable']),initiates);
    const missing=await call({...lane('initiates',[members[4]]),targets:[{guid:members[4].guid,bindingWitness:currentRows.get(members[3].guid)}]});
    check('An unverified Initiate cannot borrow a verified player’s witness',result(missing,['unavailable']),missing);
    const setRank=(rank,slot)=>db.prepare('UPDATE roster_members SET rank=?1,rank_index=?2 WHERE snapshot_id=?3 AND guid=?4').bind(rank,slot,snapshot.id,subject.guid).run();
    for(const [rank,slot] of [['Member',8],['Member',6],['Veteran',7],['Veteran',veteranSlot===5?6:5]]) {
      await setRank(rank,slot);
      const wrong=await call(veteran);
      check('A Veteran read rejects a mismatched native rank or slot '+rank+'/'+slot,result(wrong,['unavailable']),wrong);
    }
    await setRank('Veteran',veteranSlot);
    const valid=await call(veteran);
    check('A verified Veteran reads present Knight standing without a promotion intent',result(valid,['knight']),valid);
    check('A current Veteran cannot use the default Member filter',result(await call(request(currentRows)),['unavailable']));
    check('Only the enrolled guild master may read Veteran standing',(await call({...veteran,actorGuid:members[3].guid})).status===409);
    await db.prepare('UPDATE members SET banned=1 WHERE discord_id=?1').bind('800000000000000015').run();
    check('A banned Veteran receives no standing read',result(await call(veteran),['unavailable']));
    await db.prepare('UPDATE members SET banned=0 WHERE discord_id=?1').bind('800000000000000015').run();
    env.DISCORD_BOT_TOKEN='synthetic-member-lookup-desktop-rank-race';
    const race=await call({...request((await display()).rows),kind:'veterans'});
    check('A rank change during Discord I/O invalidates the Veteran result',result(race,['unavailable']),race);
    await setRank('Member',8);
    env.DISCORD_BOT_TOKEN='synthetic-member-lookup-desktop-position';
    const composite=request((await display()).rows,[subject,sibling]);
    composite.targets[0].bindingWitness=composite.targets[1].bindingWitness;
    const positioned=await call(composite);
    check('An invalid first target does not borrow or discard its independently admissible sibling result',
      result(positioned,['unavailable','non-knight']),positioned);
    for(const [mode,expectedStatuses,backoff] of [
      ['desktop-auth',['retry','retry'],900],['desktop-limit',['retry','retry'],65],['desktop-ambiguous',['retry'],0],
      ['desktop-race',['unavailable'],0]]) {
      env.DISCORD_BOT_TOKEN='synthetic-member-lookup-'+mode;
      const current=await display(), peers=expectedStatuses.length===2?[subject,sibling]:[subject];
      const payload=request(current.rows,peers), reply=await call(payload);
      check('Desktop '+mode+' preserves uncertainty and exact subject before disclosing a positional result',
        result(reply,expectedStatuses,!!backoff) && (!backoff || reply.body.retryAfterSeconds>=backoff),reply);
      if(mode==='desktop-limit') {
        const next=await call(payload);
        check('A second request during the same provider cooldown performs zero further member lookups',
          result(next,['retry','retry'],true) && next.body.retryAfterSeconds>0,next);
      }
    }
    await db.prepare('UPDATE characters SET guid=?1 WHERE name_key=?2').bind(subject.guid,subject.name.toLowerCase()).run();
    check('Desktop-only reads leave the role, invitation and verification ticket ledgers untouched',JSON.stringify(before)===JSON.stringify(await ledger()));
  } finally {Date.now=realClock;env.DISCORD_BOT_TOKEN=previous;}
}

async function checkSelected(check,env,writer,snapshot,ctx,refreshNamed,veteranSlot) {
  const selectedEnv=standingEnv(env,'synthetic-blank-selected');
  const targets=members.slice(2,6),at=Math.floor(Date.now()/1000);
  // Two verified Initiates (a Knight and non-Knight), an unverified Initiate,
  // and a verified Member whose selection became stale. Only the first two qualify.
  for(const [index,id] of [[2,'800000000000000012'],[3,'800000000000000013'],[5,'800000000000000015'],[6,'800000000000000016']]){
    const row=members[index];
    await writer.DB.batch([writer.DB.prepare('INSERT INTO members(discord_id) VALUES(?1)').bind(id),
      writer.DB.prepare(`INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,source,guid)
        VALUES(?1,?2,?3,'member',?4,?4,'whisper',?5)`).bind(row.name.toLowerCase(),row.name,id,at-55,row.guid)]);
  }
  await checkDesktopStanding(check,selectedEnv,writer.DB,snapshot,ctx,veteranSlot);
  const query={keyVersion:LAUNCH_OPERATIONS_PROTOCOL229,selectionId:at+':17',targetGuids:JSON.stringify(targets.map(row=>row.guid)),
    actorGuid:members[0].guid,snapshotId:String(snapshot.id),snapshotAt:String(snapshot.exported_at),confirmations:'[]',primeBinding:marker.kind};
  // A valid expired guild check can authorize a dated observation only. An
  // action token, a fresh roster clock or a name must never come back from this route.
  const enc=new TextEncoder(),hex=buf=>Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('');
  const scopeHash=hex(await crypto.subtle.digest('SHA-256',enc.encode('native-scope|1|'+scope.guild+'|'+scope.realm))).slice(0,16);
  const control={version:5,action:'select-prime-initiates',observedAt:at,id:at+':19',
    guid:members[0].guid,scopeHash,targetGuids:targets.map(row=>row.guid),confirmations:'[]'};
  const key=await crypto.subtle.importKey('raw',enc.encode(selectedEnv.VERIFY_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const sign=async c=>hex(await crypto.subtle.sign('HMAC',key,enc.encode(['launch-selected-read',c.version,c.action,c.id,
    c.observedAt,scopeHash,c.guid,c.targetGuids.join(','),'[]'].join('|')))).slice(0,32);
  control.mac=await sign(control);
  const job={kind:'initiates',snapshotId:snapshot.id,snapshotAt:snapshot.exported_at,control,guids:control.targetGuids};
  const observe=async(body,bearer=token,version=1,bind=false)=>{
    const response=await worker.fetch(new Request('https://verify.example/queue/promotion-observations?keyVersion=promotion-observations-v'+version+(bind?'&standingBindings=1':''),{
      method:'POST',headers:{Authorization:'Bearer '+bearer,'content-type':'application/json'},body:JSON.stringify(body)}),selectedEnv,ctx);
    return {status:response.status,body:response.headers.get('content-type')?.includes('application/json')?await response.json():{}};
  };
  const realClock=Date.now;
  try {
    Date.now=()=>realClock()+700000;
    const observed=await observe(job);
    check('Expired native source yields dated background observations without action authority',
      observed.status===200 && observed.body.rosterObservedAt===snapshot.exported_at && observed.body.observedAt-snapshot.exported_at>=700 &&
      Object.keys(observed.body).sort().join(',')==='kind,observedAt,results,rosterObservedAt,scopeHash,snapshotAt,snapshotId' &&
      observed.body.results.every((row,i)=>row.guid===job.guids[i] && Object.keys(row).sort().join(',')==='guid,status') &&
      observed.body.results.map(row=>row.status).join(',')==='non-knight,knight,unverified,unavailable',observed);
    check('Background check requires officer Watcher authentication', (await observe(job,'invalid')).status===401);
    check('Background selection rejects an unsigned target',(await observe({...job,guids:[members[6].guid]})).status===400);
    check('Background selection rejects forged source authority',(await observe({...job,control:{...control,mac:'0'.repeat(32)}})).status===409);
    check('The desktop Veteran kind cannot enter the signed promotion protocol',(await observe({...job,kind:'veterans'})).status===400);
    check('Background observation cannot cross the original rank lane',(await observe({...job,kind:'members'})).status===400);
    const single={...job,guids:[members[3].guid]};
    for(const [kind,status] of [
      ['absent','not-in-discord-server'],['bare404','retry'],['guild404','retry'],['other404','retry'],
      ['forbidden','retry'],['unauthorized','retry'],['bad-code','retry'],['bad-json','retry'],['bad-utf8','retry'],['oversized','retry'],
      ['html','retry'],['wrong-id','retry'],['malformed-roles','retry'],['unavailable','retry'],['found','knight']
    ]) {
      selectedEnv.DISCORD_BOT_TOKEN='synthetic-member-lookup-'+kind;
      const answer=await observe(single,token,2), result=answer.body.results?.[0];
      check('V2 authenticates Discord membership evidence for '+kind,answer.status===200 && result?.status===status &&
        result.guid===members[3].guid && Object.keys(result).sort().join(',')==='guid,status' &&
        (['guild404','forbidden','unauthorized'].includes(kind)?answer.body.retryAfterSeconds===900:!answer.body.retryAfterSeconds),answer);
    }
    selectedEnv.DISCORD_BOT_TOKEN='synthetic-member-lookup-absent';
    const legacy=await observe(single);
    check('V1 retains its original unavailable result for the same confirmed absence',legacy.body.results[0].status==='unavailable',legacy);
    selectedEnv.DISCORD_BOT_TOKEN='synthetic-member-lookup-forbidden';
    const deniedBatch=await observe(job,token,2);
    check('V2 pauses provider lookups after access refusal and preserves independent native results',
      deniedBatch.body.results?.map(row=>row.status).join(',')==='retry,retry,unverified,unavailable' &&
      deniedBatch.body.retryAfterSeconds===900,deniedBatch);
    selectedEnv.DISCORD_BOT_TOKEN='synthetic-member-lookup-unlink';
    const raced=await observe(single,token,2);
    check('V2 discards confirmed absence after the subject unlinks during the GET',raced.body.results?.[0].status==='unavailable',raced);
    await writer.DB.prepare('UPDATE characters SET guid=?1 WHERE name_key=?2').bind(members[3].guid,members[3].name.toLowerCase()).run();
    selectedEnv.DISCORD_BOT_TOKEN='synthetic-interrupt-observation';
    const interrupted=await observe(job);
    check('A target unlinked while another account is read is held before its Discord lookup',
      interrupted.status===200 && interrupted.body.results[1].status==='unavailable',interrupted);
    await writer.DB.prepare('UPDATE characters SET guid=?1 WHERE name_key=?2').bind(members[3].guid,members[3].name.toLowerCase()).run();
    selectedEnv.DISCORD_BOT_TOKEN='synthetic-observation-limited';
    const limited=await observe(job);
    check('A real provider cooldown retains completed observations on the same page',
      limited.status===200 && limited.body.results.map(r=>r.status).join(',')==='non-knight,retry,unverified,unavailable' &&
      limited.body.retryAfterSeconds>=65,limited);
    selectedEnv.DISCORD_BOT_TOKEN='synthetic-blank-selected';
    Date.now=()=>realClock()+86400000;
    check('Background observation discards expired retained work',(await observe(job)).status===400);
  } finally {Date.now=realClock;}
  const read=async(params={},bearer=token)=>{
    const q=new URLSearchParams({...query,...params});
    for(const [k,v] of Object.entries(params))if(v===null)q.delete(k);
    const response=await worker.fetch(new Request('https://verify.example/queue/launch-operations?'+q,
      {headers:{Authorization:'Bearer '+bearer}}),selectedEnv,ctx);
    return {status:response.status,body:response.headers.get('Content-Type')?.includes('application/json')
      ?await response.json():await response.text()};
  };
  const before=await writer.DB.prepare('SELECT name_key,guid,status FROM characters ORDER BY name_key').all();
  const result=await read(),page=result.body.page;
  check('Attended blank-realm selected read serves both verified Initiates and only their sealed original recommendations',
    result.status===200&&result.body.coveredGuids.join()===targets.map(row=>row.guid).join()&&page.promotions.length===2&&
    [[2,'verified-initiate',8],[3,'knight-veteran',veteranSlot]].every(([i,reason,slot])=>page.promotions.some(r=>r.guid===members[i].guid&&
      r.reason===reason&&r.currentSlot===9&&r.targetSlot===slot&&r.intent.actorGuid===members[0].guid&&r.intent.acknowledgedSteps===0&&
      r.intent.originSnapshotId===snapshot.id&&r.intent.originSnapshotAt===snapshot.exported_at&&typeof r.intentToken==='string')),result);
  check('Mixed selection holds unverified or changed-rank rows independently, with zero invitation, purge or automatic actions',
    page.held.some(r=>r.guid===members[4].guid&&r.reason==='unverified-initiate')&&
    page.held.some(r=>r.guid===members[5].guid&&r.reason==='selected-rank-changed')&&
    !page.actions.automatic&&!page.actions.roleGrants&&!page.actions.removals&&page.actions.requiresNativeRecheck&&
    !page.invites.length&&!page.riskBuffer.length,page.held);
  check('Selected read left all character links intact',JSON.stringify((await writer.DB.prepare('SELECT name_key,guid,status FROM characters ORDER BY name_key').all()).results)===JSON.stringify(before.results));
  const denied=await read({actorGuid:members[1].guid});
  check('Blank selected read requires enrolled GM',denied.body.page?.heldReasons.includes('promotion-actor-unconfirmed'),denied);
  const stale=await read({snapshotAt:String(snapshot.exported_at-1)});
  check('Selected read requires the exact ACK export clock',stale.status===409,stale);
  const readWithoutMark=await read({primeBinding:null,cursor:page.pageCursor});
  check('A blank-realm cursor cannot be replayed through the ordinary selection route',readWithoutMark.status===400,readWithoutMark);
  const narrowed=await read({targetGuids:JSON.stringify([members[2].guid]),cursor:page.pageCursor});
  check('Changing the selected GUIDs invalidates the signed continuation cursor',narrowed.status===400,narrowed);
  const continued=await read({cursor:page.pageCursor});
  check('A fresh retry of the same marked selection returns the matching GUIDs',continued.status===200&&continued.body.page?.promotions.length===2,continued);
  const confirmation=await read({targetGuids:JSON.stringify([members[3].guid]),confirmations:JSON.stringify([{
    guid:members[3].guid,token:page.promotions.find(r=>r.guid===members[3].guid).intentToken,from:9,to:8,observedAt:at}])});
  check('Blank initial check cannot continue officer rank steps',confirmation.status===400,confirmation);
  const onlyMember={primeBinding:'prime-guild-master-member',targetGuids:JSON.stringify([members[5].guid])};
  const knight=await read(onlyMember),memberPromotion=knight.body.page?.promotions[0];
  check('Attended Member check binds one fresh Knight entitlement to the enrolled GM and exact current Member',
    knight.status===200&&knight.body.coveredGuids.join()===members[5].guid&&knight.body.page.promotions.length===1&&
    memberPromotion.currentSlot===8&&memberPromotion.targetSlot===veteranSlot&&memberPromotion.reason==='knight-veteran'&&
    memberPromotion.intent.startSlot===8&&memberPromotion.intent.acknowledgedSteps===0&&memberPromotion.intent.actorGuid===members[0].guid&&
    memberPromotion.intent.originSnapshotId===snapshot.id&&!!memberPromotion.intentToken&&!knight.body.page.actions.automatic,knight);
  check('The exact rank profile and destination are sealed in each initial selection',
    [...page.promotions,memberPromotion].every(p=>p.intent.rankProfile===(veteranSlot===5?COGM_NATIVE_PROFILE:STEWARD_NATIVE_PROFILE)&&
      p.intent.rankSchemeDigest===(veteranSlot===5?COGM_RANK_DIGEST:STEWARD_RANK_DIGEST)&&p.intent.finalSlot===p.targetSlot));
  for(const [label,params] of [['automatic',{...onlyMember,autoInitiates:'1'}],['bulk',{primeBinding:onlyMember.primeBinding}]]){
    const refused=await read(params);
    check('Single Member protocol refuses '+label,refused.status===400,refused);
  }
  for(const [label,params] of [['another observer',{...onlyMember,actorGuid:members[1].guid}],
    ['an Initiate',{...onlyMember,targetGuids:JSON.stringify([members[2].guid])}]]){
    const refused=await read(params);
    check('Single Member protocol holds '+label,refused.body.page?.status==='held'&&!refused.body.page.promotions.length,refused);
  }
  const swap=await read({...onlyMember,cursor:page.pageCursor});
  check('Bulk and single Member cursors cannot be exchanged',swap.status===400,swap);
  const stripped=await read({...onlyMember,primeBinding:null});
  check('Stripping the binding cannot borrow a blank roster through a named attended read',stripped.body.page?.status==='held'&&
    !stripped.body.page.promotions.length,stripped);
  selectedEnv.DISCORD_BOT_TOKEN='synthetic-without-knight';
  const ordinaryMember=await read(onlyMember);
  check('Member without live Knight standing receives no recommendation',ordinaryMember.body.coveredGuids.join()===members[5].guid&&
    !ordinaryMember.body.page.promotions.length,ordinaryMember);
  selectedEnv.DISCORD_BOT_TOKEN='synthetic-blank-selected';
  const veteranTargets=members.slice(5).map(row=>row.guid);
  const group={memberChecks:'1',primeBinding:'prime-guild-master-members',targetGuids:JSON.stringify(veteranTargets)};
  for(const [kind,reason] of [['absent','not-in-discord-server'],['bare404','discord-entitlement-unknown'],['other404','discord-entitlement-unknown']]) {
    selectedEnv.DISCORD_BOT_TOKEN='synthetic-member-lookup-'+kind;
    const verdict=await read({...group,selectionId:at+':47',targetGuids:onlyMember.targetGuids,resumeChecks:'1'});
    const row=verdict.body.page?.held?.find(entry=>entry.guid===members[5].guid);
    check('Fresh Member check holds '+kind+' with the exact reason and no promotion',verdict.status===200 &&
      row?.reason===reason && !verdict.body.page.promotions.length && !verdict.body.page.actions.automatic,verdict);
  }
  selectedEnv.DISCORD_BOT_TOKEN='synthetic-member-lookup-cursor';
  const freshRequest={...group,selectionId:at+':49',resumeChecks:'1'};
  const first=await read(freshRequest), cursor=first.body.page?.pageCursor;
  check('An initial Member scan preserves a partial page without an action during a provider cooldown',
    first.status===200 && first.body.page.entitlements.retryAfterSeconds>=1 && !!cursor && !first.body.page.promotions.length,first);
  const resumed=await read({...freshRequest,cursor});
  check('A valid fresh cursor preserves the exact negative read and finishes another Member',
    resumed.status===200 && resumed.body.page.entitlements.retryAfterSeconds===null &&
    resumed.body.page.held.some(row=>row.guid===members[5].guid && row.reason==='not-in-discord-server') &&
    !resumed.body.page.promotions.length,resumed);
  selectedEnv.DISCORD_BOT_TOKEN='synthetic-member-lookup-unlink-veteran';
  const departedDuringCheck=await read({...group,targetGuids:onlyMember.targetGuids,resumeChecks:'1',standingBindings:'1'});
  check('Fresh negative Discord result is discarded when its bound Member changes during the GET',
    departedDuringCheck.body.page?.status==='held' && !departedDuringCheck.body.standingWitnesses && !departedDuringCheck.body.page.promotions.length &&
    !departedDuringCheck.body.page.held.some(row=>row.reason==='not-in-discord-server'),departedDuringCheck);
  await writer.DB.prepare('UPDATE characters SET guid=?1 WHERE name_key=?2').bind(members[5].guid,members[5].name.toLowerCase()).run();
  selectedEnv.DISCORD_BOT_TOKEN='synthetic-blank-selected';
  function checkVeteranGroup(label,result,clock) {
    const data=result.body.page,row=data?.promotions[0];
    check(label,result.status===200&&result.body.coveredGuids?.join()===veteranTargets.join()&&data.promotions.length===1&&
      row.guid===members[5].guid&&row.currentSlot===8&&row.targetSlot===veteranSlot&&row.reason==='knight-veteran'&&
      row.intent.originSnapshotId===snapshot.id&&row.intent.originSnapshotAt===clock&&row.intent.actorGuid===members[0].guid&&
      row.intent.acknowledgedSteps===0&&row.intentToken&&data.expiresAt<=clock+600&&data.actions.requiresNativeRecheck&&
      !data.actions.automatic&&!data.actions.roleGrants&&!data.actions.removals&&!data.invites.length&&!data.riskBuffer.length,result);
  }
  const explicit=await read({...group,resumeChecks:'1',standingBindings:'1'}),explicitPage=explicit.body.page;
  const covered=new Set([...explicitPage.promotions,...explicitPage.held].map(row=>row.guid));
  check('Completed fresh Member checks issue an explicit outcome for every target',explicit.status===200 &&
    explicitPage.promotions.length===1 && explicitPage.promotions[0].guid===members[5].guid &&
    explicitPage.promotions[0].reason==='knight-veteran' && !!explicitPage.promotions[0].intentToken &&
    explicitPage.held.length===2 && explicitPage.held.some(row=>row.guid===members[6].guid && row.reason==='below-knight') &&
    explicitPage.held.some(row=>row.guid===members[7].guid && row.reason==='unverified-member') &&
    covered.size===veteranTargets.length && veteranTargets.every(guid=>covered.has(guid)),explicit);
  const display=async(version,guid=members[5].guid)=>{
    const response=await worker.fetch(new Request('https://verify.example/queue/unverified?keyVersion=launch-roster-display-v'+version,
      {headers:{Authorization:'Bearer '+token}}),selectedEnv,ctx);
    return {status:response.status,row:(await response.json()).verified?.find(row=>row.guid===guid)};
  };
  const witness=explicit.body.standingWitnesses?.[members[5].guid], original=await display(3);
  check('Fresh Member standing carries the same opaque binding as the authenticated strict v3 snapshot and omits unlinked subjects',
    /^[0-9a-f]{64}$/.test(witness) && original.status===200 && original.row.bindingWitness===witness &&
    Object.keys(explicit.body.standingWitnesses).length===2 && !explicit.body.standingWitnesses[members[7].guid] &&
    !(await display(2)).row.bindingWitness && original.row.username===null && !JSON.stringify(original.row).includes('800000000000000015'));
  const selectedControl={...control,version:7,action:'select-prime-members',targetGuids:[members[5].guid]};
  selectedControl.mac=await sign(selectedControl);
  const memberJob={...job,kind:'members',control:selectedControl,guids:selectedControl.targetGuids};
  const dated=await observe(memberJob,token,2,true);
  check('Authenticated signed Member observation carries only the same opaque binding for a definitive exact subject',
    dated.status===200 && dated.body.results[0].status==='knight' && dated.body.results[0].bindingWitness===witness &&
    Object.keys(dated.body.results[0]).sort().join(',')==='bindingWitness,guid,status',dated);
  check('Initiate and legacy observation contracts cannot request named account bindings',
    (await observe(job,token,2,true)).status===400 && (await observe(memberJob,token,1,true)).status===400);
  const recurringRequest={...group,selectionId:selectedControl.id,targetGuids:onlyMember.targetGuids,resumeChecks:'1',standingBindings:'1'};
  selectedEnv.DISCORD_BOT_TOKEN='synthetic-member-lookup-recurring';
  try {
    const recurringWitness=(await display(3)).row?.bindingWitness;
    for(const [offset,status] of [[0,'not-in-discord-server'],[121,'non-knight'],[242,'knight'],[364,'non-knight']]) {
      Date.now=()=>(at+offset)*1000;
      const answer=await observe(memberJob,token,2,true), row=answer.body.results?.[0];
      check('Rechecking the same signed roster at +'+offset+'s returns current Discord standing '+status,
        answer.status===200 && answer.body.snapshotId===snapshot.id && answer.body.rosterObservedAt===snapshot.exported_at &&
        answer.body.observedAt===at+offset && row?.status===status && row.guid===members[5].guid && /^[0-9a-f]{64}$/.test(recurringWitness) && row.bindingWitness===recurringWitness &&
        !row.intentToken && !answer.body.promotions,answer);
      if(offset===242 || offset===364) {
        const fresh=await read(recurringRequest), page=fresh.body.page, promotion=page?.promotions?.[0];
        check('Current '+status+' is independently checked on the original native source before staging',
          fresh.status===200 && fresh.body.coveredGuids.join()===members[5].guid && fresh.body.standingWitnesses?.[members[5].guid]===recurringWitness &&
          page.actions.requiresNativeRecheck && !page.actions.automatic && (status==='knight'?
            (promotion?.intentToken && promotion.intent.originSnapshotId===snapshot.id && promotion.intent.originSnapshotAt===snapshot.exported_at &&
             promotion.intent.actorGuid===members[0].guid && promotion.currentSlot===8 && promotion.targetSlot===veteranSlot &&
             page.expiresAt<=Math.min(at,snapshot.exported_at)+600):
            (!page.promotions.length && page.held.some(entry=>entry.guid===members[5].guid && entry.reason==='below-knight'))),fresh);
      }
    }
  } finally {Date.now=realClock;selectedEnv.DISCORD_BOT_TOKEN='synthetic-blank-selected';}
  try {
    Date.now=()=>realClock()+4000000;
    check('V3 respects the existing strict freshness limit even if a dated Member receipt stays valid',(await display(3)).status===409);
  } finally {Date.now=realClock;}
  const oldId='800000000000000015',otherId='800000000000000092',nameKey=members[5].name.toLowerCase();
  await writer.DB.prepare('INSERT INTO members(discord_id) VALUES(?1)').bind(otherId).run();
  for(const username of [null,'identical.handle']) {
    await writer.DB.prepare('UPDATE members SET username=?1 WHERE discord_id IN (?2,?3)').bind(username,oldId,otherId).run();
    await writer.DB.prepare('UPDATE characters SET discord_id=?1 WHERE name_key=?2').bind(otherId,nameKey).run();
    const changed=await display(3);
    check('Rebinding with '+(username?'the same visible handle':'two missing handles')+' cannot inherit the original Member standing',
      changed.row?.username===username && /^[0-9a-f]{64}$/.test(changed.row.bindingWitness) && changed.row.bindingWitness!==witness);
    await writer.DB.prepare('UPDATE characters SET discord_id=?1 WHERE name_key=?2').bind(oldId,nameKey).run();
    check('Strict binding matches the original subject independently of its '+(username?'visible':'empty')+' label',
      (await display(3)).row?.bindingWitness===witness);
  }
  const checkedGroup=await read(group);
  check('Unnegotiated Member response excludes private standing bindings',!('standingWitnesses' in checkedGroup.body));
  checkVeteranGroup('One enrolled blank-realm Veteran check handles a Knight, non-Knight and unlinked Member independently',
    checkedGroup,snapshot.exported_at);
  const memberStep={guid:memberPromotion.guid,token:memberPromotion.intentToken,from:8,to:7,observedAt:at};
  const confirmUnderGroup=await read({...group,targetGuids:onlyMember.targetGuids,confirmations:JSON.stringify([memberStep])});
  check('A plural Member check cannot consume even one signed previous step',confirmUnderGroup.status===400,confirmUnderGroup);
  for(const [label,variation] of [
    ['an invalid toggle',{memberChecks:'yes'}],['a missing Veteran toggle',{memberChecks:null}],
    ['Initiate background mode',{autoInitiates:'1'}],['an Initiate marker',{primeBinding:marker.kind}],
    ['a single-Member marker on a batch',{primeBinding:'prime-guild-master-member'}],
      ['a queued single-Member continuation with no observed step',{...onlyMember,memberChecks:'1'}],
    ['a previous unrelated cursor',{cursor:page.pageCursor}],
    ['an expired original request',{selectionId:(at-600)+':20'}],
    ['an expired original observation',{snapshotAt:String(at-600)}],
  ]){
    const rejected=await read({...group,...variation});
    check('Veteran batch refuses '+label,rejected.status===400,rejected);
  }
  for(const [label,variation] of [
    ['an unenrolled officer',{actorGuid:members[1].guid}],['a stripped blank-realm binding',{primeBinding:null}],
    ['a now-Initiate target',{targetGuids:JSON.stringify([members[2].guid,...veteranTargets])}],
    ['a missing target',{targetGuids:JSON.stringify([...veteranTargets,'Player-9999-FFFFFFFF'])}],
  ]){
    const rejected=await read({...group,...variation});
    check('Veteran batch holds '+label,rejected.body.page?.status==='held'&&!rejected.body.page.promotions.length,rejected);
  }
  const wrongAuth=await read(group,'wrong-fixture-token');
  check('Bulk Veteran check requires the Watcher credential',wrongAuth.status===401,wrongAuth);
  const earlierRead=await read({...group,snapshotAt:String(snapshot.exported_at-1)});
  check('Bulk Veteran check refuses a changed ACK clock',earlierRead.status===409,earlierRead);
  const discovery=await read({keyVersion:DISCOVERY_OPERATIONS_PROTOCOL235});
  check('The marker grants no discovery read',discovery.status===400,discovery);
  const beforeNamed=await writer.DB.prepare('UPDATE roster_snapshots SET exported_at=exported_at+1 WHERE id=?1').bind(snapshot.id).run();
  const noReceipt=await read({snapshotAt:String(snapshot.exported_at+1)});
  check('A later same-ID clock without its own blank-realm receipt cannot authorize a selected read',
    beforeNamed.meta.changes===1&&noReceipt.body.page?.status==='held'&&!noReceipt.body.page?.promotions.length,noReceipt);
  await writer.DB.prepare('UPDATE roster_snapshots SET exported_at=?1 WHERE id=?2').bind(snapshot.exported_at,snapshot.id).run();
  // The provider fixture advances the same snapshot clock while this
  // request is reading Discord. The second D1 read must consume the receipt again.
  selectedEnv.DISCORD_BOT_TOKEN='synthetic-advance-roster-during-discord';
  const raced=await read({targetGuids:JSON.stringify([members[2].guid])});
  check('Same-ID refresh during the Discord read holds the entire result before any intent is issued',
    raced.body.page?.heldReasons.includes('native-snapshot-changed')&&!raced.body.page.promotions.length,raced);
  await writer.DB.prepare('UPDATE roster_snapshots SET exported_at=?1 WHERE id=?2').bind(snapshot.exported_at,snapshot.id).run();

  selectedEnv.DISCORD_BOT_TOKEN='synthetic-blank-selected';
  const automatic={autoInitiates:'1'};
  const unauthorized=await read(automatic,'invalid-fixture-bearer');
  check('Automatic reads require the Watcher credential',unauthorized.status===401,unauthorized);
  const missingScope=await read({...automatic,primeBinding:null});
  check('Automatic named mode cannot read a blank-realm observation without its GM binding',
    missingScope.body.page?.status==='held'&&!missingScope.body.page.promotions.length,missingScope);
  const wrongActor=await read({...automatic,actorGuid:members[1].guid});
  check('A blank-realm automatic request requires the enrolled GM',
    wrongActor.body.page?.heldReasons.includes('promotion-actor-unconfirmed'),wrongActor);
  const pending=members[4];
  await writer.DB.prepare('INSERT INTO pending(discord_id,name_key,name,created_at,expires_at) VALUES(?1,?2,?3,?4,?5)')
    .bind('800000000000000014',pending.name.toLowerCase(),pending.name,at-10,at+300).run();
  const assertAutoPage=(label,response)=>{
    const page=response.body.page;
    check(label,response.status===200&&response.body.coveredGuids.join()===queryGuids.join()&&
      page.promotions.length===2&&[[2,'verified-initiate',8],[3,'knight-veteran',veteranSlot]].every(([index,reason,slot])=>
        page.promotions.some(r=>r.guid===members[index].guid&&r.currentSlot===9&&r.targetSlot===slot&&r.reason===reason&&
          r.intent.actorGuid===members[0].guid&&r.intent.acknowledgedSteps===0))&&
      page.held.some(r=>r.guid===pending.guid&&r.reason==='pending-verification')&&
      page.held.some(r=>r.guid===members[5].guid&&r.reason==='selected-rank-changed')&&
      page.actions.requiresNativeRecheck&&!page.actions.automatic&&!page.actions.roleGrants&&!page.actions.removals&&
      !page.invites.length&&!page.riskBuffer.length,response);
  };
  const queryGuids=targets.map(r=>r.guid);
  const currentAuto=await read(automatic);
  assertAutoPage('Blank-realm automatic read yields only verified Initiate recommendations and holds pending or changed ranks',currentAuto);
  for(const [label,params] of [
    ['manual cursor in automatic mode',{...automatic,cursor:page.pageCursor}],
    ['automatic cursor in manual mode',{cursor:currentAuto.body.page.pageCursor}],
    ['automatic cursor with stripped realm binding',{...automatic,cursor:currentAuto.body.page.pageCursor,primeBinding:null}],
  ]){
    const deniedCursor=await read(params);
    check('Refuses '+label,deniedCursor.status===400&&deniedCursor.body.error==='invalid_selection_cursor',deniedCursor);
  }
  const late={selectionId:(at-90)+':18'};
  const lateAuto=await read({...automatic,...late});
  assertAutoPage('An automatic selection older than sixty seconds can finish within its original freshness window',lateAuto);
  check('Background result expires at the earlier original clock',lateAuto.body.page.expiresAt===Math.min(at-90,snapshot.exported_at)+600,lateAuto);
  const lateManual=await read(late);
  check('The attended initial request still expires after sixty seconds',
    lateManual.status===400&&lateManual.body.error==='expired_selection_request',lateManual);
  for(const [label,clock] of [['control',{selectionId:(at-600)+':19'}],['source',{snapshotAt:String(at-600)}]]){
    const expired=await read({...automatic,...clock});
    check('Automatic admission rejects a '+label+' clock at least 600 seconds old',
      expired.status===400&&expired.body.error==='expired_selection_request',expired);
  }
  const confirmInput={targetGuids:JSON.stringify([members[3].guid]),confirmations:JSON.stringify([{
    guid:members[3].guid,token:currentAuto.body.page.promotions.find(r=>r.guid===members[3].guid).intentToken,from:9,to:8,observedAt:at}])};
  const named=await refreshNamed();
  check('A genuine named upload refreshes its original snapshot with a distinct clock',named.id===snapshot.id&&named.exported_at>snapshot.exported_at,named);
  const blankToNamed=await observe({...job,guids:[members[4].guid]});
  check('An original blank-realm check can finish against a later named roster',blankToNamed.status===200&&
    blankToNamed.body.rosterObservedAt===named.exported_at&&blankToNamed.body.results[0].status==='pending-verification',blankToNamed);
  const namedControl={...control,version:4,action:'select-directive',id:at+':22'};
  namedControl.mac=await sign(namedControl);
  const namedPage={...job,snapshotAt:named.exported_at,control:namedControl,guids:[members[4].guid]};
  const pageMacs=[control.mac,namedControl.mac];
  const sweepMac=hex(await crypto.subtle.sign('HMAC',key,enc.encode(['prime-initiate-sweep',1,control.id,pageMacs.join(',')].join('|')))).slice(0,32);
  const sweep={id:control.id,mac:sweepMac,pageMacs};
  const namedJob={...namedPage,sweep};
  check('A named manual selection cannot authorize a historical automatic check',(await observe(namedPage)).status===400);
  check('A signed sweep cannot cross rank lanes',(await observe({...namedJob,kind:'members'})).status===409);
  check('Reordering signed sweep pages invalidates the proof',(await observe({...namedJob,sweep:{...sweep,pageMacs:[...pageMacs].reverse()}})).status===409);
  check('A named control cannot claim a blank-realm ACK by supplying its timestamp',
    (await observe({...namedJob,snapshotAt:snapshot.exported_at})).status===409);
  check('A named control cannot invent an unrecorded export clock',
    (await observe({...namedJob,snapshotAt:named.exported_at-8})).status===409);
  const namedQuery={...automatic,primeBinding:null,snapshotAt:String(named.exported_at)};
  assertAutoPage('Named-realm background read enforces the same per-Initiate eligibility and click restrictions',await read(namedQuery));
  const namedGroup={...group,primeBinding:null,snapshotAt:String(named.exported_at)};
  checkVeteranGroup('One named-realm Veteran batch serves only the Knight and requires the same separate officer click',
    await read(namedGroup),named.exported_at);
  for(const [label,params] of [['named',namedQuery],['blank',automatic]]){
    const confirmed=await read({...params,...confirmInput});
    check('Automatic '+label+' selections refuse even a valid prior step confirmation',
      confirmed.status===400&&confirmed.body.error==='invalid_selection_request',confirmed);
  }
  const addedMarker=await read({...namedQuery,primeBinding:marker.kind});
  check('A named automatic selection cannot acquire a blank GM binding by adding a marker',
    addedMarker.body.page?.status==='held'&&!addedMarker.body.page.promotions.length,addedMarker);
  check('Automatic eligibility never changes the native character links',
    JSON.stringify((await writer.DB.prepare('SELECT name_key,guid,status FROM characters ORDER BY name_key').all()).results)===JSON.stringify(before.results));
  return async (next,advance)=>{
    const namedToBlank=await observe(namedJob);
    check('An original named check can finish against a later bound blank-realm roster',namedToBlank.status===200&&
      namedToBlank.body.rosterObservedAt===next.exported_at&&namedToBlank.body.results[0].status==='pending-verification',namedToBlank);
    const params={...onlyMember,snapshotId:String(next.id),snapshotAt:String(next.exported_at)};
    const noOwner=await read(params);
    check('Current Alt cannot start a Knight promotion',noOwner.body.page?.heldReasons.includes('selected-target-unavailable')&&
      !noOwner.body.page.promotions.length,noOwner);
    const prior={guid:members[5].guid,token:memberPromotion.intentToken,from:8,to:7,observedAt:memberPromotion.intent.issuedAt};
    const bad=await read({...params,confirmations:JSON.stringify([{...prior,token:prior.token.slice(0,-64)+'0'.repeat(64)}])});
    check('A different seal cannot carry an Alt to Veteran',!bad.body.page?.promotions.length&&
      bad.body.page?.held.some(r=>r.reason==='same-intent-continuation-held'),bad);
    const nextStep=await read({...params,confirmations:JSON.stringify([prior])}),row=nextStep.body.page?.promotions[0];
    check('Only the signed original Knight step continues after the newer native Alt observation',row?.currentSlot===7&&
      row.targetSlot===veteranSlot&&row.intent.id===memberPromotion.intent.id&&row.intent.acknowledgedSteps===1&&
      row.intent.expiresAt===memberPromotion.intent.expiresAt&&row.intent.lastSnapshotId===next.id,nextStep);
    const attended=await read({...params,memberChecks:'1',confirmations:JSON.stringify([prior])}),continued=attended.body.page?.promotions[0];
    check('A single owned Veteran continuation in memberChecks mode retains its original seal lineage and expiry',
      continued?.guid===members[5].guid&&continued.intent.id===memberPromotion.intent.id&&continued.intent.acknowledgedSteps===1&&
      continued.intent.expiresAt===memberPromotion.intent.expiresAt&&!attended.body.page.actions.automatic,attended);
    if(veteranSlot===5) {
      const raider=await advance(cogmTable,'Raider',6);
      const current={...params,snapshotId:String(raider.id),snapshotAt:String(raider.exported_at)};
      const standalone=await read(current);
      check('A standalone Raider cannot initiate a fresh Knight promotion',standalone.body.page?.status==='held'&&!standalone.body.page.promotions.length,standalone);
      const step={...prior,from:7,to:6,token:continued.intentToken,observedAt:next.exported_at};
      const result=await read({...current,confirmations:JSON.stringify([step])});
      const final=result.body.page?.promotions[0];
      check('Only the owned Alt to Raider observation permits the final Veteran 5 step',final?.currentSlot===6&&final.targetSlot===5&&
        final.intent.id===memberPromotion.intent.id&&final.intent.acknowledgedSteps===2&&final.intent.expiresAt===memberPromotion.intent.expiresAt&&
        !result.body.page.actions.automatic&&!result.body.page.held.some(row=>row.guid===final.guid),result);
      const obsolete=await advance(steward,'Alt',7);
      const stale=await read({...params,snapshotAt:String(obsolete.exported_at),snapshotId:String(obsolete.id),confirmations:JSON.stringify([prior])});
      check('A Co-Guild Master intent cannot follow an identically numbered Alt observation in the Steward table',
        !stale.body.page?.promotions.length&&stale.body.page?.held.some(r=>r.reason==='same-intent-continuation-held'),stale);
    }
  };
}

async function install(db,layout) {
  const c=JSON.parse(raidAdmissionCatalogue316(layout));
  const statements=[...c.tables,...c.indexes].map(x=>db.prepare(x.sql));
  statements.push(db.prepare(c.slotSQL));
  while(statements.length)await db.batch(statements.splice(0,40));
  await db.batch([
    db.prepare("INSERT INTO privacy_write_admission VALUES(1,?1,0,'','',0,0,?2,'serving')").bind(ADMISSION_PROTOCOL,EPOCH),
    db.prepare("INSERT INTO privacy_rejection_expiry_control VALUES(1,'original-guild-rejection-expiry-v1',0,0)"),
    db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES('auditTypedNames','115',unixepoch())"),
  ]);
  const triggers=c.triggers.map(x=>db.prepare(x.sql));
  while(triggers.length)await db.batch(triggers.splice(0,40));
}

export default {async fetch(request,bindings,ctx) {
  const checks=[],db=bindings.DB;
  const check=(name,value,detail)=>{if(!value)throw Error(name+' '+JSON.stringify(detail));checks.push(name);};
  try {
    const path=new URL(request.url).pathname;
    const layout=path.endsWith('/recorded-live')?'recorded-live-pre-seal-20261017':'canonical';
    if(path.startsWith('/fixture-unlink/') || path.startsWith('/fixture-unlink-veteran/')){
      const writer=createPrivacyWriteAdmissionDatabase(db,'writer',layout,EPOCH);
      const subject=path.startsWith('/fixture-unlink-veteran/')?members[5]:members[3];
      await writer.prepare('UPDATE characters SET guid=NULL WHERE name_key=?1').bind(subject.name.toLowerCase()).run();
      return new Response(null,{status:204});
    }
    if(path.startsWith('/fixture-demote-veteran/')){
      const writer=createPrivacyWriteAdmissionDatabase(db,'writer',layout,EPOCH);
      const result=await writer.prepare("UPDATE roster_members SET rank='Member',rank_index=8 WHERE guid=?1 AND rank='Veteran' AND snapshot_id=(SELECT MAX(id) FROM roster_snapshots)").bind(members[5].guid).run();
      return new Response(null,{status:result.meta.changes===1?204:409});
    }
    if(path.startsWith('/fixture-advance/')){
      const writer=createPrivacyWriteAdmissionDatabase(db,'writer',layout,EPOCH);
      await writer.prepare('UPDATE roster_snapshots SET exported_at=exported_at+1 WHERE id=(SELECT MAX(id) FROM roster_snapshots)').run();
      return new Response(null,{status:204});
    }
    await install(db,layout);
    const t=Math.floor(Date.now()/1000);
    const env={DB:db,PUBLIC_BASE_URL:'https://verify.example',SITE_HOST:'guild.example',GUILD_ID:NATIVE_GUILD232,
      WATCHER_TOKEN:token,VERIFY_NATIVE_SCOPE:JSON.stringify(scope),VERIFY_MEMBERSHIP_ONLY:'true',
      VERIFY_SECRET:'fixture-member-secret',LINKS_NOT_BEFORE:String(t-2000),ROSTER_MIN_MEMBERS:'4',ROSTER_MAX_SHRINK_PCT:'10',
      PRIVACY_WRITE_ADMISSION_ENABLED:'true',PRIVACY_WRITE_ADMISSION_LAYOUT:layout,PRIVACY_WRITE_ADMISSION_EPOCH:EPOCH};
    const cogm=path==='/cogm';
    const rankTable=cogm?cogmTable:steward,veteranSlot=cogm?5:6;
    const named={exportedAt:t-150,nativeGuild:scope.guild,nativeRealm:scope.realm,nativeRankTable:rankTable,members};
    const body={...named,exportedAt:t-100,nativeRealm:'',nativeScopeBinding:marker,nativeRosterTotal:members.length};
    const call=async (b,opts={})=>{
      const response=await worker.fetch(new Request('https://verify.example'+(opts.path??endpoint),{method:'POST',
        headers:{Authorization:'Bearer '+(opts.token??token),'Content-Type':'application/json'},body:JSON.stringify(b)}),{...env,...opts.env},ctx);
      return {status:response.status,body:await response.text()};
    };
    const latest=()=>db.prepare('SELECT id,source,exported_at,member_count,complete,trusted FROM roster_snapshots ORDER BY id DESC LIMIT 1').first();
    const witness=async()=>JSON.stringify([await latest(),await db.prepare("SELECT COUNT(*) n FROM audit WHERE action='roster.prime_realm_binding'").first()]);
    const reject=async(name,b,opts={},status=409)=>{
      const before=await witness(),response=await call(b,opts);
      check(name,response.status===status&&await witness()===before,response);
    };
    await reject('A blank roster cannot establish the first canonical baseline',body);
    const original=await call({...named,nativeRankTable:steward}),base=await latest();
    check('Normal named realm upload creates trusted canonical snapshot',original.status===200&&base?.trusted===1&&base?.complete===1,original);
    if (new URL(request.url).pathname==='/production') {
      await reject('Unmodified production enrollment refuses the synthetic guild master',body);
      return Response.json({checks});
    }
    if(path==='/desktop-scale'){
      await checkDesktopScale(check,env,ctx,call,latest,named);
      return Response.json({checks});
    }
    await reject('A named upload cannot stand in for an attested same-second replay',{...body,exportedAt:named.exportedAt},{},422);
    await reject('Authenticated transport is required',body,{token:'wrong'},401);
    await reject('Unversioned roster refuses marker',body,{path:'/ingest/roster'});
    await reject('Legacy membership mode refuses marker',body,{env:{VERIFY_MEMBERSHIP_ONLY:'false'}},400);
    await reject('Unscoped legacy collector refuses marker',body,{env:{VERIFY_MEMBERSHIP_ONLY:'false'},path:'/ingest/roster'});
    await reject('Nonblank conflicting realm with a marker is refused',{...body,nativeRealm:'Other Realm'});
    await reject('Nonblank configured realm with a marker is refused',{...body,nativeRealm:scope.realm});
    await reject('Different server refused',body,{env:{GUILD_ID:'800000000000000001'}});
    await reject('Different configured realm refused',body,{env:{VERIFY_NATIVE_SCOPE:JSON.stringify({...scope,realm:'Other Realm'})}});
    await reject('Different guild refused',{...body,nativeGuild:'Olympus'},{env:{VERIFY_NATIVE_SCOPE:JSON.stringify({...scope,guild:'Olympus'})}});
    for (const [label,changed] of Object.entries({
      absent:{nativeScopeBinding:undefined},extra:{nativeScopeBinding:{...marker,extra:true}},malformed:{nativeScopeBinding:null},
      version:{nativeScopeBinding:{...marker,version:'1'}},kind:{nativeScopeBinding:{...marker,kind:'officer'}},
      guessed:{nativeScopeBinding:{...marker,observerGuid:members[1].guid}},
      missingRealm:{nativeRealm:undefined},missingTotal:{nativeRosterTotal:undefined},incomplete:{nativeRosterTotal:members.length+1},
      future:{exportedAt:t+100},expired:{exportedAt:t-601},notObserved:{nativeRankTable:false},
      duplicateGuid:{members:members.map((m,i)=>i===3?{...m,guid:members[1].guid}:m)},
      noGM:{members:members.map(m=>({...m,rank:'Member',rankIndex:8}))},
      twoGMs:{members:members.map((m,i)=>i===2?{...m,rank:'Guild Master',rankIndex:0}:m)},
      changedGM:{members:members.map((m,i)=>i===0?{...m,guid:'Player-9999-FFFFFFFF'}:m)},
      unrelatedGuild:{members:members.map((m,i)=>i>0?{...m,guid:'Player-1111-'+String(i).padStart(8,'0')}:m)},
    }))await reject('Binding refuses '+label,{...body,...changed});
    if(cogm) {
      await reject('No inferred rank table from a near match in an unoccupied slot',{...body,
        nativeRankTable:{...cogmTable,names:cogmTable.names.with(1,'Co Guild Master')}});
      await reject('Native slot 6 is Raider, never the previous Veteran',{...body,
        members:members.map((m,i)=>i===1?{...m,rankIndex:6,rank:'Veteran'}:m)});
    }
    const changed=members.map((m,i)=>i===1?{...m,rankIndex:veteranSlot,rank:'Veteran'}:m);
    const admitted=await call({...body,members:changed}),first=await latest();
    check('Changed complete roster is admitted with canonical source',admitted.status===200&&first.id!==base.id&&(cogm?first.source!==base.source&&first.source.includes(COGM_RANK_DIGEST):first.source===base.source)&&
      first.trusted===1&&first.complete===1&&first.exported_at===body.exportedAt,admitted);
    const read=await db.prepare('SELECT name,rank,rank_index FROM roster_members WHERE snapshot_id=?1 AND guid=?2').bind(first.id,members[1].guid).first();
    check('Accented member retains exact spelling, GUID and observed new rank',read?.name===names[1]&&read?.rank==='Veteran'&&read?.rank_index===veteranSlot,read);
    const display=await worker.fetch(new Request('https://verify.example/queue/unverified?keyVersion=launch-roster-display-v2',
      {headers:{Authorization:'Bearer '+token}}),env,ctx),report=await display.json();
    check('Strict v2 display reads the fresh accented character under the canonical PRIME scope',display.status===200&&
      report.snapshotAt===first.exported_at&&report.realm===scope.realm&&report.unverified?.some(row=>row.name===names[1]&&row.guid===members[1].guid),report);
    const hex=value=>Array.from(new Uint8Array(value),byte=>byte.toString(16).padStart(2,'0')).join('');
    const encoder=new TextEncoder(),mode=captureLaunchVerification(env),code='ABC2345',nameKey='Ñò example';
    const scopeHash=hex(await crypto.subtle.digest('SHA-256',encoder.encode('native-scope|1|'+scope.guild+'|'+scope.realm))).slice(0,16);
    const hmac=await crypto.subtle.importKey('raw',encoder.encode(env.VERIFY_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
    const mac=hex(await crypto.subtle.sign('HMAC',hmac,encoder.encode(['membership',1,nameKey,members[1].guid,code,1,t,scopeHash].join('|')))).slice(0,32);
    const signed=captureNativeMembershipProof({version:1,member:true,observedAt:t,scopeHash,mac});
    const proof=await verifyNativeMembershipProof(env,mode,signed,names[1],members[1].guid,code);
    const joined=proof&&captureLaunchMembershipSource(env,mode,{snapshotId:first.id,exportedAt:first.exported_at,guid:members[1].guid,source:first.source},nameKey,proof);
    check('Existing per-character membership HMAC and GUID join accept the accented member under canonical scope',joined?.snapshotId===first.id&&joined?.nameKey===nameKey);
    check('Different spelling cannot reuse the accented character membership proof',await verifyNativeMembershipProof(env,mode,signed,'No Example',members[1].guid,code)===null);
    const again={...body,members:changed,exportedAt:t-60};
    const writer={...env,DB:createPrivacyWriteAdmissionDatabase(db,'writer',layout,EPOCH)};
    const earlierNamedRefresh=writer.DB.prepare(REFRESH_ROSTER_SNAPSHOT)
      .bind(first.id,t-70,t,1,String(first.id),1);
    const earlierChangedNamedUpload=writer.DB.prepare(START_ROSTER_SNAPSHOT)
      .bind(t-70,t,first.source,changed.length,'fixture-changed-fingerprint',first.id,first.exported_at,first.source,first.complete,first.trusted);
    const refreshed=await call(again),current=await latest();
    check('An unchanged roster refresh keeps its canonical snapshot ID',refreshed.status===200&&current.id===first.id&&current.exported_at===again.exportedAt,refreshed);
    check('Older named refresh captured before the marked refresh cannot move its clock backwards',
      !await earlierNamedRefresh.first()&&(await latest()).exported_at===again.exportedAt);
    const staleInsert=await earlierChangedNamedUpload.run();
    check('Earlier changed named upload cannot allocate a later snapshot ID after the marked refresh',
      staleInsert.meta.changes===0&&(await latest()).id===first.id&&(await latest()).exported_at===again.exportedAt);
    const audit=()=>db.prepare("SELECT subject,details FROM audit WHERE action='roster.prime_realm_binding' ORDER BY id").all();
    const auditRows=(await audit()).results,details=auditRows.map(row=>JSON.parse(row.details));
    check('Changed and unchanged observations each preserve raw blank and predecessor in a snapshot-bound audit',auditRows.length===2&&
      auditRows.every(row=>row.subject===String(first.id))&&details.every(d=>d.nativeRealm===''&&d.kind===marker.kind&&d.version===1)&&
      details[0].previousSnapshot===base.id&&details[1].previousSnapshot===first.id&&details[0].exportedAt===body.exportedAt&&
      details[1].exportedAt===again.exportedAt&&!JSON.stringify(details).includes(marker.observerGuid),{auditRows,base,first,at:body.exportedAt,refreshed:again.exportedAt});
    const retry=await call(again);
    check('Identical replay preserves clocks and does not duplicate the binding audit',retry.status===200&&
      (await latest()).exported_at===again.exportedAt&&(await audit()).results.length===2,retry);
    const checkNextMemberStep=await checkSelected(check,env,writer,current,ctx,async()=>{
      const response=await call({...named,members:changed,exportedAt:current.exported_at+1});
      check('Named background fixture uploads through the native ingestion route',response.status===200,response);
      return latest();
    },veteranSlot);
    await reject('Smaller previously trusted guild snapshot cannot be truncated',{...again,exportedAt:t-40,
      members:changed.slice(0,-1),nativeRosterTotal:changed.length-1},{},422);
    const priorAdmission=await admitPrimeRoster(writer,mode.scope,{...again,exportedAt:t-25});
    check('Genuine D1 preflight observes existing trusted predecessor',!!priorAdmission);
    const alternate=await call({...named,exportedAt:t-30,members:members.map((m,i)=>i===0?{...m,guid:'Player-1111-FFFFFFFF'}:m)});
    check('A subsequent normal realm observation can report a leader change',alternate.status===200,alternate);
    const staleCompletion=await writer.DB.prepare(COMPLETE_ROSTER_SNAPSHOT).bind(first.id,0).run();
    check('An older storage writer cannot finish its superseded snapshot after recovery',
      staleCompletion.meta.changes===0&&(await db.prepare('SELECT trusted FROM roster_snapshots WHERE id=?1').bind(first.id).first()).trusted===1);
    await reject('Latest trusted predecessor must still name the enrolled guild master',{...again,exportedAt:t-20});
    const beforeRace=await witness();
    let aborted=false;
    try {
      await writer.DB.batch([
        writer.DB.prepare("INSERT INTO audit(ts,actor,action,subject) VALUES(unixepoch(),'fixture','test.binding_race','rollback')"),
        recordPrimeBinding(writer,priorAdmission,current.id,t-25,changed.length),
      ]);
    } catch {aborted=true;}
    check('A competing completed export after admission rolls back the entire attempted audit transaction',aborted&&
      await witness()===beforeRace&&!(await db.prepare("SELECT id FROM audit WHERE action='test.binding_race'").first()));
    const last=await latest();
    const interrupted=await writer.DB.prepare(START_ROSTER_SNAPSHOT).bind(t-16,t,last.source,members.length,'fixture-interrupted',
      last.id,last.exported_at,last.source,last.complete,last.trusted).run();
    const incomplete=Number(interrupted.meta.last_row_id),recovery={...named,exportedAt:t-10};
    const duringGrace=await call(recovery);
    check('An in-progress write still holds the next ordinary export for retry',duringGrace.status>=500&&(await latest()).id===incomplete,duringGrace);
    await writer.DB.prepare('UPDATE roster_snapshots SET first_received_at=?1 WHERE id=?2').bind(t-700,incomplete).run();
    const recovered=await call(recovery),recoveryRow=await latest();
    check('Ordinary export rebuilds an interrupted snapshot after its grace',recovered.status===200&&recoveryRow.id>incomplete&&
      recoveryRow.complete===1&&recoveryRow.trusted===1&&recoveryRow.exported_at===recovery.exportedAt,recovered);
    const updated=await call({...body,exportedAt:Math.floor(Date.now()/1000),members:members.map((m,i)=>i===5?{...m,rank:'Alt',rankIndex:7}:m)});
    check('Attended Member step test uses a newly accepted current blank-realm roster',updated.status===200,updated);
    await checkNextMemberStep(await latest(),async(nativeRankTable,rank,rankIndex)=>{
      // D1 checks the receipt clock too, so advance both clocks together.
      await new Promise(resolve=>setTimeout(resolve,1050));
      const next=await call({...body,exportedAt:Math.floor(Date.now()/1000),nativeRankTable,
        members:members.map((m,i)=>i===5?{...m,rank,rankIndex}:m)});
      check('Admitted the complete new '+rank+' roster for the continuation check',next.status===200,next);
      return latest();
    });
    return Response.json({checks});
  } catch(error) { return Response.json({checks,error:String(error?.stack??error)},{status:500}); }
}};
