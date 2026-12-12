import {readCalendar219} from '../src/guild-calendar219';
import {history345} from '../src/raid-history345';
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';

export async function checkHistory345(env,check,o,r){
  const db=env.DB,at=Math.floor(Date.now()/1000),start=at-1000;
  const key=n=>('hist345'+n).padEnd(22,'x'),origin=key(0),raid=key(1);
  const id="'8000000003454000'||printf('%02d',x)",operation='345c'.repeat(8);
  const people='WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<14) ';
  const event=(i,time,owner=o.id,op=key(i),status='scheduled',retain=at+86400)=>db.prepare(`INSERT INTO community_events
    (id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until,status)
    VALUES(?1,?2,'=Hidden title',?3,15,?3+900,?4,?5,?5,?6,?7)`).bind(key(i),op,time,owner,at,retain,status);
  const refused=async fn=>{try{await fn();return false;}catch{return true;}};
  const iso=t=>new Date(t*1000).toISOString();
  try{
    await db.batch([
      event(0,at+7200),...Array.from({length:9},(_,i)=>event(i+1,start-i*7200)),
      event(10,start+10,r.id),event(11,start+20,o.id,'team316:secret345'),
      event(12,start+30,o.id,key(12),'cancelled'),event(13,start+40,o.id,key(13),'scheduled',at-1),
      event(14,at-60),
      db.prepare(people+`INSERT INTO site_users(discord_id,username,first_login,last_login,denied,in_server)
        SELECT ${id},'Hidden member '||x,?1,?1,x=12,x<>14 FROM n`).bind(at),
      db.prepare(people+`INSERT INTO members(discord_id,banned) SELECT ${id},x=13 FROM n`),
      db.prepare(people+`INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at)
        SELECT 'hidden345'||x,'Hidden345'||x,'Player-3454-'||printf('%08x',x),${id},'member',?1 FROM n`).bind(at),
      db.prepare(`INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at)
        VALUES('800000000345400010',?1,'retiring',1,?2,?2)`).bind('e'.repeat(32),at),
      db.prepare(`INSERT INTO privacy_serving_jobs(operation_id,subject_id,subject_generation,request_digest,
        original_session_version,original_session_expires,state,created_at,retain_until)
        VALUES(?1,'800000000345400011',?2,?3,1,?4+600,'waiting_role',?4,?4+31622400)`)
        .bind(operation,'a'.repeat(32),'b'.repeat(64),at),
      db.prepare(people+`INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at,decision,raid_role)
        SELECT ?1,${id},CASE x WHEN 6 THEN 'tentative' WHEN 7 THEN 'no' ELSE 'yes' END,?2-(x=8),?3,
          CASE WHEN x IN(5,6) THEN 'bench' WHEN x<>7 THEN 'accepted' END,
          CASE x WHEN 1 THEN 'tank' WHEN 2 THEN 'healer' WHEN 3 THEN 'damage' END FROM n WHERE x<>9`).bind(raid,start,at),
      db.prepare(people+`INSERT INTO community_event_attendance(event_id,discord_id,state,reason_code,recorded_at)
        SELECT ?1,${id},CASE x WHEN 4 THEN 'unknown' WHEN 5 THEN 'absent' WHEN 6 THEN 'excused' ELSE 'present' END,
          CASE x WHEN 1 THEN 'late' WHEN 2 THEN 'left_early' END,?2-(x=3) FROM n WHERE x NOT IN(7,8)`).bind(raid,start)
    ]);
    const [e]=await readCalendar219(env,o,origin);
    const read=(value='view',a=o)=>history345(env,a,e,value,{});
    const first=await read(),csv=first.copy.split('\r\n');
    check('history counts eligible seats, walk-ins and explicit outcomes, excluding pre-move, erasure and barred data',
      csv[1]===iso(start)+',5,1,1,4,2,1,1,1,1,3,1,1,1,1,1,1'&&csv.length===9&&
      csv[2]===iso(start-7200)+',0'.repeat(16));
    check('history excludes cancelled, private, other-owner, ongoing and expired dates and never exports identities or titles',
      !/Hidden|8000000003454000|hist345|Player-3454/.test(JSON.stringify(first))&&
      ![10,20,30,40].some(n=>first.copy.includes(iso(start+n)))&&!first.copy.includes(iso(at-60)));
    const older=first.actions.find(b=>b.label==='Older dates').value;
    const second=await read(older),back=second.actions.find(b=>b.label==='Newer dates').value;
    check('history offers a bounded CSV per page and binds its controls to the actor and page',
      second.copy.includes(iso(start-8*7200))&&(await read(back)).copy===first.copy&&older.length<100&&
      await refused(()=>read(older.replace(':2:',':1:')))&&await refused(()=>read(older,r)));
    const click=async(a,custom_id)=>{
      const out=await raidHub222(env,a,{type:3,guild_id:a.guild,data:{component_type:2,custom_id}});
      assertGuildAnswer219(out);
      return out;
    };
    const tool=async a=>(await click(a,['r222',a.id,a.deadline,'raidops',origin,1,1].join(':')))
      .components.flatMap(row=>row.components).find(b=>b.label==='Raid history & CSV');
    const button=await tool(o);
    check('only the organizer receives the private history control, with the same CSV as the shared report',
      !!button&&!await tool(r)&&(await click(o,button.custom_id)).embeds[0].description.includes(first.copy));
    const flags=env.COMMUNITY_FEATURES;
    try{
      env.COMMUNITY_FEATURES='events';
      check('history requires attendance to be enabled',await refused(()=>read()));
    }finally{env.COMMUNITY_FEATURES=flags;}
    await db.prepare('UPDATE community_events SET attendance_generation=attendance_generation+1 WHERE id=?').bind(raid).run();
    check('an attendance change requires fresh history pages',await refused(()=>read(older)));
    await db.prepare('UPDATE community_events SET created_by=? WHERE id=?').bind(r.id,origin).run();
    check('even an administrator must open their own guild date',await refused(()=>read()));
  }finally{
    await db.batch([
      db.prepare('DELETE FROM privacy_serving_jobs WHERE operation_id=?').bind(operation),
      db.prepare("DELETE FROM privacy_subjects WHERE subject_id='800000000345400010'"),
      db.prepare('DELETE FROM community_event_attendance WHERE event_id=?').bind(raid),
      db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(raid),
      db.prepare("DELETE FROM community_events WHERE id GLOB 'hist345*'"),
      db.prepare("DELETE FROM characters WHERE discord_id LIKE '8000000003454000__'"),
      db.prepare("DELETE FROM members WHERE discord_id LIKE '8000000003454000__'"),
      db.prepare("DELETE FROM site_users WHERE discord_id LIKE '8000000003454000__'")
    ]);
  }
}
