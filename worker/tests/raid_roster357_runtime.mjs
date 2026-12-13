export async function checkRosterDetail357(env,check,manager,member,api,cookie,admin) {
  const db=env.DB,id="RosterBuild357".padEnd(22,"q"), now=Math.floor(Date.now()/1000),start=now+4000;
  const read=async user=>(await api(user,"/event?id="+id,null,"GET",env)).data;
  const seat=(a,cls,spec)=>[
    db.prepare("INSERT INTO community_event_signups (event_id,discord_id,status,rsvp_starts_at,updated_at) VALUES(?,?,'yes',?,?)").bind(id,a.id,start,now),
    db.prepare("INSERT INTO raid_signup_details333(event_id,discord_id,class_name,spec,note,revision) VALUES(?,?,?,?,'Private signup note',1)").bind(id,a.id,cls,spec)
  ];
  try {
    await db.batch([db.prepare("INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,'Hyjal',?2,60,?2+3600,?3,?4,?4,?2+90000)").bind(id,start,manager.id,now),
      ...seat(manager,"paladin","holy"),...seat(member,"warrior","arms")]);
    const basic=await read(cookie),staff=await read(admin);
    check("roster shows a member only their own declared class and spec with no organizer notes",
      basic.signups?.length===2&&basic.signups.filter(s=>s.signupClass).length===1&&
      basic.signups.some(s=>s.signupClass==="warrior"&&s.signupSpec==="arms")&&!JSON.stringify(basic).includes("Private signup note"));
    check("the current organizer can see both declared builds with no notes",
      staff.event?.canManage&&staff.signups?.length===2&&staff.signups.some(s=>s.signupSpec==="holy")&&
      staff.signups.some(s=>s.signupSpec==="arms")&&!JSON.stringify(staff).includes("Private signup note"));
    const prior=await db.prepare("SELECT * FROM site_settings WHERE key='appointed'").first();
    try {
      await db.prepare("INSERT OR REPLACE INTO site_settings(key,value,updated_at) VALUES('appointed',?,?)")
        .bind(JSON.stringify({office_94:"<@"+member.id+">"}),now).run();
      const listed=(await api(cookie,"/event?id="+id,null,"GET",{...env,COMMUNITY_ORGANIZERS:member.id})).data;
      check("a listed organizer with an unproved office hint retains attendance refs but cannot see others' builds",
        listed.event?.canManage===false&&listed.signups?.length===2&&listed.signups.every(s=>"ref" in s)&&
        listed.signups.filter(s=>s.signupClass).length===1&&listed.signups.some(s=>s.signupSpec==="arms"));
    } finally {
      if(prior)await db.prepare("INSERT OR REPLACE INTO site_settings(key,value,updated_at,updated_by) VALUES('appointed',?,?,?)")
        .bind(prior.value,prior.updated_at,prior.updated_by).run();
      else await db.prepare("DELETE FROM site_settings WHERE key='appointed'").run();
    }
    await db.batch([db.prepare("UPDATE community_event_signups SET rsvp_starts_at=? WHERE event_id=? AND discord_id=?").bind(start-120,id,member.id),
      db.prepare("UPDATE raid_signup_details333 SET spec='arms' WHERE event_id=? AND discord_id=?").bind(id,manager.id)]);
    const stale=await read(admin);
    check("an earlier reply and an incompatible spec never produce misleading icons",
      stale.signups?.some(s=>s.changedSinceRsvp&&!s.signupClass)&&stale.signups.every(s=>!s.signupSpec));
    await db.prepare("UPDATE community_events SET status='cancelled' WHERE id=?").bind(id).run();
    check("cancelled raids omit declared builds", (await read(admin)).signups?.every(s=>!s.signupClass&&!s.signupSpec));
  } finally {
    await db.batch([db.prepare("DELETE FROM community_event_signups WHERE event_id=?").bind(id),db.prepare("DELETE FROM community_events WHERE id=?").bind(id)]);
  }
}
