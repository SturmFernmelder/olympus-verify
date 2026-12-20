import {attendanceCsv397} from '../src/attendance-import397';
import {qualifiedNativeSnapshotSource} from '../src/native-rank-schemes';

export async function checkAttendance397({env,check,api,officerCookie,regularCookie,o,r,id,sizes}){
  const db=env.DB, eventId=id(12), sql=(s,...p)=>db.prepare(s).bind(...p);
  const backup=await sql('SELECT listed FROM community_profiles WHERE discord_id=?',o.id).first();
  const refs=await sql('SELECT discord_id FROM community_refs WHERE discord_id IN (?,?)',o.id,r.id).all();
  const original=async()=>JSON.stringify((await sql('SELECT * FROM community_event_signups WHERE event_id=?',eventId).all()).results);
  const before=await original(), count=async()=> (await sql('SELECT count(*) n FROM community_event_attendance WHERE event_id=?',eventId).first()).n;
  const post=(changes={},cookie=officerCookie)=>api(cookie,'/attendance/record',{eventId,evidence:'attendance_sheet',attendanceCsv:csv,...changes},'POST',env);
  const csv='discord_id,state,reason\r\n"'+r.id+'",present,late\r\n<@'+o.id+'>,present,';
  check('attendance CSV keeps exact snowflakes, rejects names, rollup counts, double IDs and unobserved states',
    attendanceCsv397(csv)[0]?.id===r.id && ['A Name,present', r.id+',yes', r.id+',absent,late', r.id+',unknown',csv+'\n'+o.id+',present',
      '5.32E+18,present',r.id+',present,,bad',Array.from({length:101},(_,i)=>(100000000000000000n+BigInt(i))+',present').join('\n')].every(v=>'line' in attendanceCsv397(v)));
  try{
    await db.batch([
      ...[o.id,r.id].map((uid,i)=>sql('INSERT OR IGNORE INTO community_refs(discord_id,ref,created_at) VALUES(?,?,unixepoch())',uid,'attend397'+String(i).repeat(13))),
      sql(`INSERT INTO community_profiles(discord_id,ref,listed,created_at,updated_at)
        SELECT discord_id,ref,1,unixepoch(),unixepoch() FROM community_refs WHERE discord_id=? ON CONFLICT(discord_id) DO UPDATE SET listed=1`,o.id)
    ]);
    check('ordinary raider and a file of signup replies cannot preview actual attendance',
      (await post({},regularCookie)).status>=400 && (await post({attendanceCsv:r.id+',yes'})).status===400);
    check('generic, cancelled, expired and still-running dates reject the historical importer',
      (await post({eventId:id(1)})).status>=400 && (await post({eventId:id(2)})).status>=400 &&
      (await post({eventId:id(3)})).status>=400 && (await post({eventId:id(4)})).status>=400);
    const unknown=await post({attendanceCsv:csv+'\n999999999999990000,present'});
    check('a Discord ID sheet cannot be submitted as a character combat log',
      (await post({evidence:'raid_log'})).data.error==='attendance_evidence_mismatch');
    const absentGuest=await post({attendanceCsv:o.id+',absent'});
    check('unknown target is held without a name and a listed guest cannot be marked absent',
      unknown.data.approval&&unknown.data.review?.[2].displayName===null&&unknown.data.additions===2&&
      absentGuest.data.review?.[0].status==='guest_requires_presence'&&!absentGuest.data.approval);
    const reviewed=await post(),approval=reviewed.data.approval;
    if(!approval)throw Error('397 attendance preview '+reviewed.status+' '+JSON.stringify(reviewed.data));
    check('authorized preview names a participant and an observed guest without writing or returning IDs',
      reviewed.data.additions===2&&reviewed.data.review[1].guest&&!JSON.stringify(reviewed.data).includes(o.id)&&await count()===0);
    check('a different account, file or evidence type cannot replay a review',
      (await post({approval},regularCookie)).status>=400&&
      (await post({approval,attendanceCsv:csv.replace('late','left_early')})).status===409&&
      (await post({approval,evidence:'roll_call'})).status===409&&await count()===0);
    await sql('UPDATE community_events SET signup_generation=signup_generation+1 WHERE id=?',eventId).run();
    check('an intervening signup invalidates the whole review',(await post({approval})).status===409&&await count()===0);
    const approved=(await post()).data.approval;
    const committed=await post({approval:approved});
    if(committed.status!==200)throw Error('397 attendance write '+committed.status+' '+JSON.stringify(committed.data));
    check('import preserves RSVP and seat, writes exactly two officer marks and feeds only same-size observed history',
      committed.data.results?.every(x=>x.result==='ok')&&await count()===2&&before===await original()&&await sizes([10]));
    check('the same review cannot run twice and no conflicting file can replace an officer record',
      (await post({approval:approved})).status===409&&
      (await post()).data.review.every(x=>x.status==='unchanged')&&
      (await post({attendanceCsv:r.id+',absent'})).data.review[0].status==='conflict'&&
      await count()===2&&before===await original());
    await sql('DELETE FROM community_event_attendance WHERE event_id=?',eventId).run();
    const realm='Attendance Fixture',guild='OLYMPUS PRIME';
    const local={...env,VERIFY_MEMBERSHIP_ONLY:'true',VERIFY_NATIVE_SCOPE:JSON.stringify({version:1,guild,realm})};
    const source=qualifiedNativeSnapshotSource(guild,realm);
    const guid='Player-6796-0000A397';
    const att=async(fields={})=>api(officerCookie,'/attendance/record',{eventId,evidence:'raid_log',
      attendanceCsv:'character_guid,state,reason\n'+guid+',present,\nPlayer-6929-0000FFFF,present,',...fields},'POST',local);
    const snap=await sql(`INSERT INTO roster_snapshots(exported_at,received_at,source,member_count,complete,trusted)
      VALUES(unixepoch(),unixepoch(),?,1,1,1) RETURNING id`,source).first();
    try{
      await db.batch([
        sql(`INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,guid)
          VALUES('att397','Att397',?,'member',unixepoch()-4000,unixepoch()-3900,?)`,r.id,guid),
        sql(`INSERT INTO roster_members(snapshot_id,name_key,name,rank,level,class,guid)
          VALUES(?,'att397','Att397','Member',60,'Druid',?)`,snap.id,guid)
      ]);
      const proposal=await att();
      if(!proposal.data.approval)throw Error('397 GUID preview '+proposal.status+' '+JSON.stringify(proposal.data));
      check('same realm GUID across server prefixes matches a verified owner and holds the unknown character',
        proposal.data.additions===1&&proposal.data.review[1].status==='unavailable'&&!JSON.stringify(proposal.data).includes(r.id));
      await sql('UPDATE roster_snapshots SET trusted=0 WHERE id=?',snap.id).run();
      check('loss of roster trust blocks a previously approved GUID before commit',
        (await att({approval:proposal.data.approval})).status===409&&await count()===0);
      await sql('UPDATE roster_snapshots SET trusted=1 WHERE id=?',snap.id).run();
      await sql('UPDATE characters SET verified_at=unixepoch() WHERE guid=?',guid).run();
      check('a character link after the event cannot be credited',!(await att()).data.approval);
      await sql('UPDATE characters SET verified_at=unixepoch()-3900 WHERE guid=?',guid).run();
      const receipt=await att({approval:(await att()).data.approval});
      check('only reviewed log matches enter attendance and poll history, without altering signups',
        receipt.status===200&&receipt.data.results?.length===1&&await count()===1&&before===await original()&&await sizes([10]));
    } finally {
      await sql('DELETE FROM characters WHERE guid=?',guid).run();
      await sql('DELETE FROM roster_members WHERE snapshot_id=?',snap.id).run();
      await sql('DELETE FROM roster_snapshots WHERE id=?',snap.id).run();
    }
  }finally{
    await sql('DELETE FROM community_event_attendance WHERE event_id=?',eventId).run();
    if(backup)await sql('UPDATE community_profiles SET listed=? WHERE discord_id=?',backup.listed,o.id).run();
    else await sql('DELETE FROM community_profiles WHERE discord_id=?',o.id).run();
    for(const uid of [o.id,r.id])if(!refs.results.some(x=>x.discord_id===uid))await sql('DELETE FROM community_refs WHERE discord_id=?',uid).run();
  }
}
