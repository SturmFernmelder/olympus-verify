import {createCalendar219} from '../src/guild-calendar219';
import {communityScopedEraseStatements} from '../src/community-data-registry';
import {metadataFields219} from '../src/guild-calendar-metadata219';

export async function checkWebGroups376(env,check,api,creator,member,owner,assistant,post) {
  const db=env.DB,at=Math.floor(Date.now()/1000),start=at+96600;
  const {id}=await createCalendar219(env,owner,{title:'Party assignments',starts:new Date(start*1000).toISOString(),minutes:90,capacity:7});
  const people='WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<110) ';
  const person="'800000000376500'||printf('%03d',x)", prefix='800000000376500';
  const read=async(cookie=creator)=>(await api(cookie,'/event?id='+id,null,'GET',env)).data;
  const write=(body,cookie=creator)=>api(cookie,'/events/decide',{eventId:id,...body},'POST',env);
  const place=(x,groupNumber)=>({ref:'group376'.padEnd(19,'_')+String(x),groupNumber});
  const edit=(snapshot,groups,cookie=creator)=>write({revision:snapshot.event.revision,signupGeneration:snapshot.event.signupGeneration,groups},cookie);
  const grant=(operation,version=0)=>post(creator,{action:'assistants373',event:id,revision:1,target:assistant.id,operation,version});
  const rows=async()=>JSON.stringify((await db.prepare('SELECT * FROM community_event_signups WHERE event_id=? ORDER BY discord_id').bind(id).all()).results);
  try {
    await db.batch([
      db.prepare(people+`INSERT INTO site_users(discord_id,username,first_login,last_login,denied,in_server)
        SELECT ${person},'Guest '||printf('%03d',x),?1,?1,0,1 FROM n`).bind(at),
      db.prepare(people+`INSERT INTO members(discord_id) SELECT ${person} FROM n`),
      db.prepare(people+`INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at,verified_at)
        SELECT 'groups376'||x,'Group seat '||x,'Player-3765-'||printf('%08x',x),${person},'member',?1,?1 FROM n`).bind(at),
      db.prepare(people+`INSERT INTO community_refs(discord_id,ref,created_at)
        SELECT ${person},?1||printf('%03d',x),?2 FROM n`).bind('group376'.padEnd(19,'_'),at),
      db.prepare(people+`INSERT INTO community_event_signups(event_id,discord_id,status,decision,decision_revision,rsvp_starts_at,updated_at,raid_role)
        SELECT ?1,${person},CASE WHEN x=107 THEN 'tentative' ELSE 'yes' END,
          CASE WHEN x BETWEEN 101 AND 107 OR x>=109 THEN 'accepted' WHEN x=108 THEN 'bench' END,
          2,?2-(x=109),?3,'damage' FROM n`).bind(id,start,at),
      db.prepare("INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at) VALUES(?1,?2,'retiring',1,?3,?3)").bind(prefix+'110','e'.repeat(32),at),
      db.prepare("INSERT INTO raid_signup_details333(event_id,discord_id,class_name,spec,note,revision) VALUES(?1,?2,'priest','holy','Private detail',1)").bind(id,prefix+'101')
    ]);
    const before=await rows(),initial=await read(),reader=await read(member);
    check('the group overview includes every confirmed seat beyond the first page and excludes holds, earlier answers and tentative seats',
      initial.event.canEditGroups===true&&initial.signups.length===100&&!!initial.nextCursor&&initial.groupSeats.length===6&&
      initial.groupSeats[0].displayName==='Guest 101'&&initial.groupSeats[0].signupClass==='priest'&&initial.groupSeats.every(r=>r.groupNumber===null));
    check('a member can read confirmed groups without organizer refs, private class details, account IDs or officer notes',
      reader.event.canEditGroups===false&&reader.groupSeats.length===6&&reader.groupSeats.every(r=>!r.ref&&!r.signupClass)&&
      !JSON.stringify(reader.groupSeats).includes(prefix)&&!JSON.stringify(initial.groupSeats).includes('Private detail'));
    const six=Array.from({length:6},(_,i)=>place(i+101,i===5?2:1));
    check('ordinary members cannot assign themselves or update another group', (await edit(initial,six,member)).status===403);
    check('duplicate seats, text numbers, missing values and mixed decision writes cannot enter the group editor',
      (await edit(initial,[place(101,1),place(101,null)])).status===400&&
      (await edit(initial,[place(101,'1')])).status===400&&(await edit(initial,[place(101,undefined)])).status===400&&
      (await write({entries:[],groups:six,revision:1,signupGeneration:0})).status===400);
    const held=await Promise.all([107,108,109,110,111].map(x=>edit(initial,[place(101,1),place(x,1)])));
    check('an unavailable seat refuses the entire change even with a valid ref in the same batch',
      held.every(r=>r.status===409)&&(await read()).groupSeats.every(r=>r.groupNumber===null));
    const saved=await edit(initial,six),full=await read();
    if(saved.status!==200) throw Error('Group save '+saved.status+' '+saved.data.error);
    check('the organizer can fill one group and start the next without touching the event revision or any signup',
      saved.data.saved&&full.event.revision===initial.event.revision&&full.event.signupGeneration===initial.event.signupGeneration+1&&
      full.groupSeats.map(r=>r.groupNumber).join('')==='111112'&&await rows()===before);
    const overflow=await Promise.all([[place(106,1)],[place(101,2),place(102,2)],[place(106,3)]].map(g=>edit(full,g)));
    check('a sixth member, an overfull partial group and a group beyond capacity are refused',
      overflow.every(r=>r.status===409)&&(await edit(initial,[place(101,null)])).status===409);
    const grantResult=await grant('grant'),leader=await read(member);
    check('an assigned assistant can swap seats across full groups without a temporary demotion',
      grantResult.status===200&&leader.event.canEditGroups===true&&
      (await edit(leader,[place(101,2),place(106,1)],member)).status===200&&
      (await read(member)).groupSeats.map(r=>r.groupNumber).join('')==='211111');
    const current=await read();
    const race=await Promise.all([edit(current,[place(103,null)]),edit(current,[place(104,null)],member)]);
    const updated=await read();
    check('concurrent organizer and assistant changes leave one winner, one conflict and one empty seat',
      race.map(r=>r.status).sort().join(',')==='200,409'&&updated.groupSeats.filter(r=>r.groupNumber===null).length===1&&await rows()===before);
    const revoke=await grant('revoke',grantResult.data.version);
    check('a revoked assistant cannot replay even a current placement',revoke.status===200&&(await edit(updated,[place(106,null)],member)).status===403);
    const marker=await db.prepare("SELECT id,fields FROM community_event_changes WHERE event_id=? AND actor=? AND json_extract(fields,'$[0]')='raidGroup376' ORDER BY id DESC LIMIT 1").bind(id,prefix+'101').first();
    check('a group change has a recognized privacy export without storing an identifier in the fields',
      metadataFields219(marker.fields)?.[0]==='raidGroupAssignment'&&!marker.fields.includes(prefix)&&
      metadataFields219(JSON.stringify(['raidGroup376',start,1,21]))===null);
    await db.batch(communityScopedEraseStatements(env,prefix+'101',['events']));
    check('erasing the member removes their placement and clears group markers in the same event history',
      (await read()).groupSeats.length===5&&!!await db.prepare("SELECT 1 FROM community_event_changes WHERE id=? AND actor IS NULL AND fields='[]'").bind(marker.id).first());
    await db.prepare("UPDATE community_event_signups SET decision_revision=decision_revision+1 WHERE event_id=? AND discord_id=?").bind(id,prefix+'106').run();
    check('a replaced seat cannot inherit the previous group assignment', (await read()).groupSeats.find(r=>r.displayName==='Guest 106').groupNumber===null);
    await db.prepare('UPDATE community_events SET starts_at=starts_at+1800,ends_at=ends_at+1800,revision=revision+1 WHERE id=?').bind(id).run();
    check('rescheduling hides old groups and invalidates the previous form even with the current roster generation',
      !(await read()).groupSeats.length&&(await write({revision:1,signupGeneration:(await read()).event.signupGeneration,groups:[place(102,null)]})).status===409);
  } finally {
    await db.batch([
      ...['community_event_signups','community_event_changes','community_events'].map(t=>db.prepare('DELETE FROM '+t+' WHERE '+(t==='community_events'?'id':'event_id')+'=?').bind(id)),
      db.prepare('DELETE FROM privacy_subjects WHERE subject_id=?').bind(prefix+'110'),
      ...['community_refs','characters','members','site_users'].map(t=>db.prepare('DELETE FROM '+t+" WHERE discord_id LIKE '800000000376500___'"))
    ]);
  }
}
