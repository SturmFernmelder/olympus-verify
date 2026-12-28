import {applicationFixture417} from './raid_applications417_runtime.mjs';
// Reuse .398's signed sessions and two independent marks in the raidPlanner
// Workerd/D1 group. Only the first of those raids belongs to the ordinary officer.
export async function checkAttendance399({env,check,api,officerCookie,regularCookie,officerOnly,o,r,id,event,enrolled,post,ref}){
  const db=env.DB,sql=(q,...args)=>db.prepare(q).bind(...args);
  const read=(path,local=env,cookie=officerCookie)=>api(cookie,path,undefined,'GET',local);
  const overview=(local,cookie,cursor)=>read('/attendance/overview'+(cursor?'?cursor='+encodeURIComponent(cursor):''),local,cookie);
  const access=(local,cookie)=>read('/raid-schedule?access=1',local,cookie);
  const future=id(25),at=Math.floor(Date.now()/1000)+7200;
  const detail=async(local,cookie)=>{
    const page=await read('/event?id='+future,local,cookie);
    if(page.status!==200||page.data?.signups?.length!==1)throw Error('future raid detail '+page.status+' '+page.data?.error);
    return page.data;
  };
  const warning=async(local,cookie)=>(await detail(local,cookie)).signups[0].repeatNoShows;
  const snapshot=async()=>JSON.stringify((await sql('SELECT * FROM community_event_signups ORDER BY event_id,discord_id').all()).results);
  const missing=data=>!JSON.stringify(data).includes('repeatNoShows');
  const entry=(page,n)=>page.data.entries.find(row=>row.eventId===id(n)&&row.ref===ref);
  const denied=page=>[401,403,404].includes(page.status)&&!page.data?.entries&&!page.data?.raids;
  const off={...env,COMMUNITY_FEATURES:'events'};
  // More than one page of tied starts. All observations here are unrecorded.
  const tied=Array.from({length:101},(_,i)=>id(100+i));
  const all=JSON.stringify([id(23),id(24),future,id(26),id(27),...tied]);
  try{
    await db.batch([
      event(23,40),enrolled(23),event(24,20),event(25,10,{at}),
      event(26,10,{op:'team316:'+id(26)}),enrolled(26),event(27),enrolled(27),
      sql("UPDATE community_event_signups SET decision='bench' WHERE event_id=?",id(27)),
      sql(`INSERT INTO community_event_attendance(event_id,discord_id,state,source,recorded_by,recorded_at)
        VALUES(?,?,'present','officer',?,unixepoch())`,id(24),r.id,o.id),
    ]);
    const signup=await api(regularCookie,'/events/rsvp',{eventId:future,status:'yes',revision:0,...applicationFixture417('healer'),eventRevision:1},'PUT',env);
    const original=await snapshot(),page=await overview();
    if(page.status!==200)throw Error('attendance overview '+page.status+' '+page.data?.error);
    const encoded=JSON.stringify(page.data);
    check('another site administrator never receives the owner’s practice raid',!page.data.practice&&!encoded.includes('Fernmelder'));
    check('overview separates confirmed unrecorded seats, walk-ins, ordinary absences, excused and explicit no-shows',
      entry(page,12)?.state===null && entry(page,24)?.state==='present' &&
      page.data.raids.some(e=>e.id===id(27)) && !entry(page,27) && entry(page,7)?.state==='unknown' &&
      entry(page,6)?.state==='absent' && !entry(page,6).noShow && entry(page,8)?.state==='excused' &&
      [20,21].every(n=>entry(page,n)?.state==='absent'&&entry(page,n)?.noShow) &&
      page.data.entries.filter(row=>row.noShow&&row.ref===ref).length===2);
    check('only retained finished raids are listed, without raw account IDs or internal receipts',
      [1,2,3,4,25,26].every(n=>!encoded.includes(id(n))) && [20,21,24].every(n=>page.data.raids.some(e=>e.id===id(n)&&e.title&&Number.isFinite(Date.parse(e.startsAt)))) &&
      [o.id,r.id,'raidNoShow398','write_nonce','decisionRevision'].every(value=>!encoded.includes(value)));
    check('manager access is private and follows the attendance switch',
      (await access()).data.canReviewAttendance===true && !(await access(env,regularCookie)).data.canReviewAttendance &&
      denied(await overview(env,regularCookie)) && denied(await overview(env,'')) &&
      (await overview(off)).data.error==='feature_disabled' && !(await access(off)).data.canReviewAttendance);
    const own=await overview(officerOnly);
    check('officers review their own raids without leaking another officer’s history',
      own.status===200 && entry(own,20)?.noShow && !JSON.stringify(own.data).includes(id(21)) && await warning(officerOnly)===undefined);
    const manager=await detail();
    check('two marks flag a fresh undecided signup only to a permitted leader, without exposing historical dates',
      signup.status===200 && missing(signup.data) && manager.signups[0].repeatNoShows===2 && manager.signups[0].decision===null &&
      !JSON.stringify(manager).includes(id(20)) && missing(await detail(env,regularCookie)) && missing(await detail(off)));
    const prior=await read('/event/attendance?id='+id(23));
    const seat=prior.data.attendance.find(p=>p.ref===ref)?.noShowSeat;
    const third=await post(23,{state:'no_show',revision:0,seat});
    check('a second in-scope mark changes a one-off absence to a repeat across raid sizes',
      third.data.results?.[0]?.result==='ok' && await warning(officerOnly)===2 && await warning()===3);
    const fixed=await post(23,{state:'excused',revision:1});
    check('a correction clears the scoped warning immediately without changing any signup or decision',
      fixed.data.results?.[0]?.result==='ok' && !entry(await overview(),23).noShow &&
      await warning(officerOnly)===undefined && await warning()===2 && await snapshot()===original);

    const operation='399d'.repeat(8);
    await sql(`INSERT INTO privacy_serving_jobs(operation_id,subject_id,subject_generation,request_digest,
      original_session_version,original_session_expires,state,created_at,retain_until)
      VALUES(?,?,?,?,1,unixepoch()+600,'waiting_role',unixepoch(),unixepoch()+31622400)`,operation,r.id,'a'.repeat(32),'b'.repeat(64)).run();
    try{
      const held=await overview(),roster=await read('/event?id='+future);
      check('an erasure in progress hides the person’s history and their repeat warning immediately',
        held.status===200 && !JSON.stringify(held.data).includes(ref) && roster.status===200 && missing(roster.data));
    } finally {
      await sql('DELETE FROM privacy_serving_jobs WHERE operation_id=?',operation).run();
    }
    const delegated={...env,SITE_ADMINS:'',COMMUNITY_ORGANIZERS:''};
    const grant=value=>sql(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
      VALUES(?,'updated',?,unixepoch(),?)`,id(23),o.id,JSON.stringify(['raidAssistant373',value]));
    await db.batch([sql('UPDATE community_events SET created_by=? WHERE id=?',r.id,id(23)),grant(1)]);
    const scoped=await overview(delegated);
    await grant(0).run();
    check('a single assignment opens only the delegated historical raid and a revoke closes it',
      scoped.status===200 && scoped.data.raids?.length===1 && entry(scoped,23)?.state==='excused' && denied(await overview(delegated)));

    await sql("UPDATE community_event_signups SET status='no' WHERE event_id=?",future).run();
    check('a withdrawn signup hides the warning',missing(await detail()));
    await sql("UPDATE community_event_signups SET status='tentative',rsvp_starts_at=rsvp_starts_at-30 WHERE event_id=?",future).run();
    check('an answer from before a time change does not carry a warning',missing(await detail()));
    await sql('UPDATE community_event_signups SET rsvp_starts_at=rsvp_starts_at+30 WHERE event_id=?',future).run();
    check('a current tentative answer is flagged',await warning()===2);
    await sql("UPDATE community_events SET op_id='community370:'||id WHERE id=?",future).run();
    check('ordinary guild events never inherit raid warnings',missing(await detail()));
    const ids=JSON.stringify(tied);
    await db.batch([
      sql(`INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
        SELECT value,value,'Tied starts',unixepoch()-1800,15,unixepoch()-900,?2,unixepoch()-3600,unixepoch()-3600,unixepoch()+86400 FROM json_each(?1)`,ids,o.id),
      sql(`INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at)
        SELECT id,?2,'yes','accepted',starts_at,starts_at-1 FROM community_events WHERE id IN (SELECT value FROM json_each(?1))`,ids,r.id),
    ]);
    const first=await overview();
    check('a page cursor never grants access or accepts malformed input',
      !!first.data.nextCursor && denied(await overview(env,regularCookie,first.data.nextCursor)) && (await overview(env,officerCookie,'invalid')).status===400);
    const second=await overview(env,officerCookie,first.data.nextCursor);
    const records=[...first.data.entries,...second.data.entries].filter(e=>tied.includes(e.eventId));
    check('tied starts across two pages have no omitted or duplicate seats and never infer absence',
      records.length===tied.length && new Set(records.map(e=>e.eventId)).size===tied.length && records.every(e=>e.state===null&&!e.noShow));
    await sql("UPDATE community_events SET status='cancelled' WHERE id=?",tied[0]).run();
    check('a changed raid between pages stops a mixed snapshot',
      (await overview(env,officerCookie,first.data.nextCursor)).status===409);
  } finally {
    await db.batch([
      sql('DELETE FROM community_event_changes WHERE event_id IN (SELECT value FROM json_each(?))',all),
      sql('DELETE FROM community_event_attendance WHERE event_id IN (SELECT value FROM json_each(?))',all),
      sql('DELETE FROM community_event_signups WHERE event_id IN (SELECT value FROM json_each(?))',all),
      sql('DELETE FROM community_events WHERE id IN (SELECT value FROM json_each(?))',all),
    ]);
  }
}
