import {weeklySource394} from '../src/raid-weekly-data394';
import {checkAttendance397} from './raid_attendance397_runtime.mjs';
import {checkNoShows398} from './raid_no_show398_runtime.mjs';

// The caller has one current response from r, interested in all three sizes.
export async function checkWeeklyHistory394({env,check,api,officerCookie,regularCookie,o,r}) {
  const db=env.DB, now=Math.floor(Date.now()/1000), start=now-3600;
  const id=n=>'weeklyHistory394'+String(n).padStart(6,'0');
  const team='3e414fb6-1288-4a6b-9ab2-591b6c16e394';
  const read=(local=env,cookie=officerCookie)=>api(cookie,'/raid-planning',{action:'weekly394',mode:'read'},'POST',local);
  const sizes=async (expected,local=env)=>{
    const {status,data}=await read(local);
    return status===200 && data.organizer && data.responses?.length===1 &&
      JSON.stringify(data.responses[0].history)===JSON.stringify(expected);
  };
  const event=(n,capacity=10,{op=id(n),at=start,status='scheduled',retain=now+86400,owner=o.id}={})=>
    db.prepare(`INSERT INTO community_events(id,op_id,title,capacity,starts_at,duration_min,ends_at,status,created_by,created_at,updated_at,retain_until)
      VALUES(?1,?2,'Private title 394',?3,?4,15,?4+900,?5,?6,?4-60,?4-60,?7)`)
      .bind(id(n),op,capacity,at,status,owner,retain);
  const record=(n,state='present',reason=null,stamp=start,source='officer')=>
    db.prepare(`INSERT INTO community_event_attendance(event_id,discord_id,state,reason_code,recorded_at,source,recorded_by)
      VALUES(?1,?2,?3,?4,?5,?6,?7)`).bind(id(n),r.id,state,reason,stamp,source,o.id);
  const seat=(actor,number)=>db.prepare(`INSERT INTO raid_team_seats316(id,team_id,discord_id,account_birth,character_guid,role,state,group_number,charter_revision)
    SELECT ?1,?2,discord_id,?3,guid,'healer','primary',1,1 FROM characters WHERE discord_id=?4 AND status='member' AND guid IS NOT NULL LIMIT 1`)
    .bind(id(number),team,actor.birth,actor.id);
  try {
    await db.batch([
      event(1,10,{op:'community370:'+id(1)}),record(1),
      event(2,10,{status:'cancelled'}),record(2),
      event(3,10,{retain:now-1}),record(3),
      event(4,10,{at:now-60}),record(4,'present',null,now-60),
      event(5),record(5,'present',null,start-1),
      event(6),record(6,'absent'),event(7),record(7,'unknown'),event(8),record(8,'excused'),
      event(9),record(9,'present',null,start,'observed'),
      event(10),record(10,'present',null,now+3600),
      event(11,25),record(11),
      event(12),db.prepare(`INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at)
        VALUES(?1,?2,'yes','accepted',?3,?3-5)`).bind(id(12),r.id,start),
    ]);
    check('weekly history excludes generic events, bad dates, unsupported sizes, missing observations and accepted seats alone',await sizes([]));
    await checkAttendance397({env,check,api,officerCookie,regularCookie,o,r,id,sizes});
    await checkNoShows398({env,check,api,officerCookie,regularCookie,o,r,id,sizes,event});
    await db.batch([
      event(13,40),record(13,'present','late'),
      event(14,40),record(14),
      event(15,20,{op:'series336:'+id(15),owner:r.id}),record(15,'present','left_early'),
      event(16,10,{op:'team316:'+id(16),owner:r.id}),record(16),
      db.prepare(`INSERT INTO raid_teams316(id,leader_id,leader_birth,leader_guid,name,philosophy,schedule,timezone,loot,expectations,needs,status,capacity)
        SELECT ?1,discord_id,?2,guid,'Private team 394','','Weekly','UTC','Loot','','','forming',40
        FROM characters WHERE discord_id=?3 AND status='member' AND guid IS NOT NULL LIMIT 1`).bind(team,r.birth,r.id),
      seat(o,17),seat(r,18),
      db.prepare(`INSERT INTO raid_team_events316(event_id,team_id,series_id,occurrence,request_hash,title,timezone,group_mask,
        assembly_minutes,preparation,charter_revision,loot,expectations) VALUES(?1,?2,?1,0,'394','Private title 394','UTC',3,0,'',1,'','')`).bind(id(16),team),
      db.prepare(`INSERT INTO raid_team_invites316(event_id,seat_id,character_guid,group_number)
        SELECT ?1,id,character_guid,group_number FROM raid_team_seats316 WHERE team_id=?2`).bind(id(16),team),
    ]);
    check('weekly history deduplicates guild sizes and includes walk-ins and repeats without revealing an unmanaged private team',await sizes([20,40]));
    const officerOnly={...env,SITE_ADMINS:'',COMMUNITY_ORGANIZERS:'',ROLE_OFFICER:'1552077551839617104'};
    check('an ordinary officer only receives attendance from their own shared dates',await sizes([40],officerOnly));
    await db.prepare('UPDATE raid_team_seats316 SET is_officer=1 WHERE id=?1').bind(id(17)).run();
    check('a team manager sees the attended split size independently of charter capacity',await sizes([10,20,40]));
    const original=await db.prepare('SELECT w.key,w.value '+weeklySource394+' AND u.discord_id=?1').bind(r.id).first();
    try {
      await db.prepare("UPDATE site_settings SET value=json_set(value,'$.sizes',json('[20]')) WHERE key=?1").bind(original.key).run();
      check('the response withholds history for sizes this voter did not choose',await sizes([20]));
    } finally {
      await db.prepare('UPDATE site_settings SET value=?1 WHERE key=?2').bind(original.value,original.key).run();
    }
    const member=await read(env,regularCookie);
    check('a regular voter never receives named responses or attendance, including their own',
      member.status===200 && !member.data.organizer && !('responses' in member.data) && !JSON.stringify(member.data).includes('"history"'));
    check('a Forever scheduler without attendance authority sees the poll without badges',
      await sizes([],{...env,SITE_ADMINS:'',DISCORD_BOT_TOKEN:'synthetic-schedule370-lead'}));
    check('switching off attendance hides all sizes',await sizes([],{...env,COMMUNITY_FEATURES:'events'}));
    const characters=(await db.prepare("SELECT name_key FROM characters WHERE discord_id=? AND status='member'").bind(r.id).all()).results;
    const setStatus=status=>db.batch(characters.map(c=>db.prepare('UPDATE characters SET status=? WHERE name_key=?').bind(status,c.name_key)));
    try {
      await setStatus('left');
      check('the vote survives loss of guild membership without disclosing historical attendance',await sizes([]));
    } finally {
      await setStatus('member');
    }
    await db.batch([
      db.prepare('UPDATE raid_team_seats316 SET group_number=5 WHERE id=?1').bind(id(18)),
      db.prepare("UPDATE community_event_attendance SET state='absent',reason_code=NULL WHERE event_id=?1").bind(id(15)),
    ]);
    check('a correction and lost team invitation visibility remove the matching badges immediately',await sizes([40]));
  } finally {
    await db.batch([
      db.prepare('DELETE FROM raid_teams316 WHERE id=?1').bind(team),
      db.prepare("DELETE FROM community_event_attendance WHERE event_id GLOB 'weeklyHistory394*'"),
      db.prepare("DELETE FROM community_event_signups WHERE event_id GLOB 'weeklyHistory394*'"),
      db.prepare("DELETE FROM community_events WHERE id GLOB 'weeklyHistory394*'"),
    ]);
  }
}
