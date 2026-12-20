// Run in the genuine D1 fixture via node scripts/qualification-workerd.cjs --group raidPlanner.
import {metadataFields219} from '../src/guild-calendar-metadata219';
import {communityScopedEraseStatements} from '../src/community-data-registry';
import {checkDiscordNoShow399} from './raid_discord_no_show399_runtime.mjs';
import {checkAttendance399} from './raid_attendance399_runtime.mjs';

export async function checkNoShows398({env,check,api,officerCookie,regularCookie,o,r,id,sizes,event}){
  const db=env.DB, sql=(q,...a)=>db.prepare(q).bind(...a);
  const refBefore=await sql('SELECT ref FROM community_refs WHERE discord_id=?',r.id).first();
  const ref=refBefore?.ref || 'missed398'+'a'.repeat(13);
  const list=(date,local=env,cookie=officerCookie)=>api(cookie,'/event/attendance?id='+id(date),undefined,'GET',local);
  const read=async(date,local)=>{
    const page=await list(date,local);
    const player=page.data?.attendance?.find(a=>a.ref===ref);
    if(!player)throw Error('no-show attendance list '+date+' '+page.status+' '+JSON.stringify(page.data));
    return player;
  };
  const post=(n,entry,cookie=officerCookie)=>api(cookie,'/attendance/record',{eventId:id(n),entries:[{ref,...entry}]},'POST',env);
  const enrolled=n=>sql(`INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at,decision_revision,decided_at)
    SELECT id,?2,'yes','accepted',starts_at,starts_at-5,1,starts_at-20 FROM community_events WHERE id=?1`,id(n),r.id);
  const snapshot=async()=>JSON.stringify((await sql('SELECT * FROM community_event_signups WHERE event_id=?',id(20)).all()).results);
  const first=id(20),second=id(21),third=id(22);
  try {
    await db.batch([
      sql('INSERT OR IGNORE INTO community_refs(discord_id,ref,created_at) VALUES(?,?,unixepoch())',r.id,ref),
      event(20),event(21,20,{owner:r.id,op:'series336:'+second}),event(22),
      ...[1,2,3,4,20,21,22].map(enrolled),
    ]);
    const original=await snapshot();
    const before=await read(20);
    check('a confirmed seat by itself never records a no-show',
      !before.attendance && !before.noShow && before.noShowCount===0 && before.noShowSeat?.decisionRevision===1);
    const command={state:'no_show',revision:0,seat:before.noShowSeat};
    check('a regular player cannot read other players’ history or flag anyone',
      (await list(20,env,regularCookie)).status>=400 && (await post(20,command,regularCookie)).status>=400);
    check('no-show refuses generic, cancelled, expired or running dates and needs a seat snapshot',
      (await post(1,command)).status===409 && (await post(2,command)).status===410 &&
      (await post(3,command)).status===409 && (await post(4,command)).status===409 &&
      (await post(20,{state:'no_show',revision:0})).status===400);
    for(const set of ["status='tentative'","status='yes',decision='bench'","decision='accepted',rsvp_starts_at=rsvp_starts_at-30"]){
      await sql('UPDATE community_event_signups SET '+set+' WHERE event_id=?',third).run();
      check('the commit rejects pending offers, standby or a different occurrence · '+set,
        !(await read(22)).noShowSeat && (await post(22,command)).status===409);
    }
    await sql('UPDATE community_event_signups SET rsvp_starts_at=rsvp_starts_at+30,revision=2 WHERE event_id=?',third).run();
    check('a changed signup, changed decision and changed event each require a new review',
      (await post(22,command)).status===409 && (await post(20,{...command,seat:{...command.seat,decisionRevision:2}})).status===409 &&
      (await post(20,{...command,seat:{...command.seat,eventRevision:2}})).status===409);
    const marked=await post(20,command), firstRow=await read(20);
    check('one explicit decision records a no-show once and a stale repeat cannot count twice',
      marked.data.results?.[0]?.result==='ok' && firstRow.attendance?.state==='absent' && firstRow.noShow && firstRow.noShowCount===1 &&
      (await post(20,command)).data.results?.[0]?.result==='stale_revision');
    const own=await api(regularCookie,'/attendance/me',undefined,'GET',env);
    const journal=await sql("SELECT fields FROM community_event_changes WHERE event_id=? AND actor=? AND json_extract(fields,'$[0]')='raidNoShow398'",first,r.id).first();
    check('the member sees their own mark without managerial history or internal tokens',
      own.data.entries?.find(a=>a.event?.id===first)?.noShow && !JSON.stringify(own.data).includes('noShowCount') &&
      metadataFields219(journal?.fields)?.[0]==='raidNoShowRecorded');
    const officerOnly={...env,SITE_ADMINS:'',COMMUNITY_ORGANIZERS:'',ROLE_OFFICER:'1552077551839617104'};
    const another=await post(21,command), repeat=await read(20);
    check('repeat history counts recurring raids only for organizers who can review them',
      another.data.results?.[0]?.result==='ok' && repeat.noShowCount===2 && !!repeat.lastOtherNoShowAt &&
      (await read(20,officerOnly)).noShowCount===1 && original===await snapshot() && await sizes([]));
    await checkAttendance399({env,check,api,officerCookie,regularCookie,officerOnly,o,r,id,event,enrolled,post,ref});
    await checkDiscordNoShow399({env,check,o,r,id,event});
    await sql(`INSERT INTO community_event_changes(event_id,actor,action,at,fields)
      VALUES(?,?,'updated',unixepoch(),'["attendance219"]')`,second,o.id).run();
    check('locking attendance retains the mark and refuses edits',
      (await list(21)).data.attendanceLocked===true && !(await read(21)).noShowSeat &&
      (await post(21,{...command,revision:1})).status===409 && (await read(21)).noShow);
    await sql("UPDATE community_events SET status='cancelled' WHERE id=?",second).run();
    check('a cancelled occurrence drops out of the count', (await read(20)).noShowCount===1);
    const corrected=await post(20,{state:'excused',revision:1});
    await post(20,{state:'absent',revision:2});
    const after=await read(20);
    check('correction removes the no-show and a generic absence never inherits it',
      corrected.data.results?.[0]?.result==='ok' && after.attendance?.state==='absent' && !after.noShow && after.noShowCount===0 &&
      original===await snapshot());
    const sheet={eventId:third,evidence:'attendance_sheet',attendanceCsv:r.id+',absent'};
    const preview=await api(officerCookie,'/attendance/record',sheet,'POST',env);
    const applied=await api(officerCookie,'/attendance/record',{...sheet,approval:preview.data.approval},'POST',env);
    const imported=await read(22);
    check('a reviewed attendance-sheet absence cannot assign a no-show',
      applied.data.results?.[0]?.result==='ok' && imported.attendance?.state==='absent' && !imported.noShow && !imported.noShowCount);

    // Exercise the real eraser with an unrelated actor, keeping the poll fixture intact.
    const erased='999999999999997398';
    await sql(`INSERT INTO community_event_changes(event_id,actor,action,at,fields) VALUES(?,?,'updated',unixepoch(),?)`,third,erased,journal.fields).run();
    await db.batch(communityScopedEraseStatements(env,erased,['events']));
    check('the event eraser clears both a no-show subject and the private receipt',
      !!(await sql(`SELECT 1 FROM community_event_changes WHERE event_id=? AND actor IS NULL AND fields='[]'`,third).first()));
  } finally {
    await db.batch([
      sql('DELETE FROM community_event_changes WHERE event_id IN (?,?,?)',first,second,third),
      sql('DELETE FROM community_event_attendance WHERE event_id IN (?,?,?)',first,second,third),
      sql('DELETE FROM community_event_signups WHERE event_id IN (?,?,?,?,?,?,?)',first,second,third,id(1),id(2),id(3),id(4)),
      sql('DELETE FROM community_events WHERE id IN (?,?,?)',first,second,third),
      ...(refBefore?[]:[sql('DELETE FROM community_refs WHERE discord_id=?',r.id)]),
    ]);
  }
}
