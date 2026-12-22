import {sweepCommunityEvents} from '../src/community-events.ts';
import {raidStaffPreview381} from '../src/guild-calendar-metadata219.ts';
import {titanArchivePrefix410,titanPrefix404} from '../src/raid-weekly-data394.ts';

// Run first in the isolated raidPlanner database. The real expiry sweep
// consumes a page of due events and child deadlines in one admitted batch.
export async function checkArchive410({fixture,check}){
  const env={...fixture,COMMUNITY_FEATURES:'events,attendance'},db=env.DB;
  const sql=(q,...p)=>db.prepare(q).bind(...p),day=86400;
  const now=await db.prepare('SELECT unixepoch() t').first('t'),start=now-31*day;
  const who='800000000000000410',birth='4'.repeat(32),suffix=birth+':-';
  const key=titanPrefix404+suffix,expires=start+365*day;
  const id=n=>'archive410'+String(n).padStart(12,'0');
  const date=(n,opts={})=>{
    const {at=start+n*60,op=id(n),title='Open guild raid',status='scheduled',size=20}=opts;
    return sql(`INSERT INTO community_events(id,op_id,title,status,starts_at,duration_min,ends_at,capacity,created_at,updated_at,retain_until)
      VALUES(?1,?2,?3,?4,?5,15,?5+900,?6,?5-3600,?5-3600,?5+900+30*86400)`,id(n),op,title,status,at,size);
  };
  const mark=(n,state='present',source='officer')=>sql(`INSERT INTO community_event_attendance(event_id,discord_id,state,source,recorded_at)
    SELECT id,?2,?3,?4,ends_at+1 FROM community_events WHERE id=?1`,id(n),who,state,source);
  const delivery=(n,state)=>sql(`INSERT INTO community_event_deliveries(event_id,purpose,event_revision,starts_at,guild_id,channel_id,op_id,
    claim_nonce,state,created_at,updated_at,retain_until) VALUES(?1,'publication',1,?2,'g','c',?1,?1,?3,?2,?2,?2)`,id(n),start,state);
  const reminder=n=>sql(`INSERT INTO community_event_reminders(event_id,event_revision,starts_at,guild_id,channel_id,host,op_id,state,
    created_at,updated_at,retain_until) VALUES(?1,1,?2,'g','c','guild.example',?1,'armed',?2,?2,?2)`,id(n),start);
  const archive=async()=>(await sql('SELECT key,value FROM site_settings WHERE updated_by=? AND key GLOB ? ORDER BY key',
    who,titanArchivePrefix410+'*').all()).results;
  await db.batch([
    sql('INSERT INTO members(discord_id) VALUES(?)',who),
    sql('INSERT INTO site_users(discord_id,first_login,last_login,account_incarnation) VALUES(?,?,?,?)',who,start-day,now,birth),
    sql("INSERT INTO characters(name_key,name,discord_id,status,bound_at) VALUES('archive410','Fixture Hero',?,'member',?)",who,start-day),
    sql(`INSERT INTO site_settings(key,value,updated_at,updated_by) VALUES(?,?,?,?),
      ('archive410-unrelated','not JSON',1,NULL)`,key,JSON.stringify({hours:'1'.repeat(168),retain:expires,since410:start}),now,who),
    date(1),mark(1),date(2,{op:'series336:'+id(2),size:40}),mark(2),
    date(3,{at:start+60}),mark(3), // Repeated size and time never double count.
    date(4,{status:'cancelled'}),mark(4),date(5,{title:'TEST ONLY'}),mark(5),
    date(6,{op:'team316:'+id(6)}),mark(6),date(7,{op:'community370:'+id(7)}),mark(7),
    date(8),mark(8,'absent'),date(9),mark(9,'present','observed'),date(10,{at:start-day}),mark(10),
    date(11),mark(11),sql(`INSERT INTO community_event_changes(event_id,action,at,fields)
      VALUES(?,'created',?,?)`,id(11),start,JSON.stringify(['raidCard381','','','',raidStaffPreview381])),
    date(12,{at:now}),delivery(12,'unknown'),date(13,{at:now}),reminder(13),delivery(13,'refused'),
    date(14,{at:now}),delivery(14,'claimed'),reminder(14),
  ]);
  const first=await sweepCommunityEvents(env,now,1);
  check('the first page deletes the raid predating this poll answer without restoring its participation',
    first===1&&!(await archive()).length);
  const swept=await sweepCommunityEvents(env,now),rows=await archive();
  check('only completed public raids with officer presence survive as deduplicated size/date records capped by the active poll',
    swept===10&&rows.length===2&&rows.every(({key,value},i)=>{
      const size=[20,40][i],at=start+60*(i+1),v=JSON.parse(value);
      return key===titanArchivePrefix410+suffix+':'+size+':'+at&&Object.keys(v).sort().join()==='at,retain,size'&&
        v.size===size&&v.at===at&&v.retain===expires;
    })&&!await sql('SELECT 1 FROM community_event_attendance WHERE discord_id=?',who).first());
  const flags=(await db.prepare(`SELECT publication_closed p,reminder_closed r FROM community_events
    WHERE id GLOB 'archive410*' ORDER BY id`).all()).results;
  const audits=(await db.prepare("SELECT details FROM audit WHERE action='community.events_expired'").all()).results;
  check('surviving parents have independent flags and message custody counts across bounded pages',
    flags.map(x=>x.p+':'+x.r).join()==='1:0,0:1,1:1'&&
    audits.reduce((n,r)=>n+JSON.parse(r.details).discordUnresolved,0)===2);
  await db.batch([date(15),mark(15),sql("UPDATE characters SET status='left' WHERE discord_id=?",who)]);
  check('departed accounts do not acquire archived history',await sweepCommunityEvents(env,now)===1&&(await archive()).length===2);
  await db.batch([date(16),mark(16),sql("UPDATE characters SET status='member' WHERE discord_id=?",who)]);
  check('disabled attendance preserves cleanup without collecting new history',
    await sweepCommunityEvents({...env,COMMUNITY_FEATURES:'events'},now)===1&&(await archive()).length===2);
  await db.batch([date(17),mark(17),sql("UPDATE site_settings SET value='malformed' WHERE key=?",key)]);
  check('a damaged answer can neither qualify nor stall expiry',
    await sweepCommunityEvents(env,now)===1&&(await archive()).length===2);
  await db.batch([
    date(18,{at:start-day,size:10}),mark(18),
    sql("UPDATE site_settings SET value=? WHERE key=?",JSON.stringify({hours:'1'.repeat(168),retain:expires}),key),
  ]);
  const legacy=await sweepCommunityEvents(env,now);
  check('an existing respondent keeps a prior officer mark for at most one year from the raid',
    legacy===1&&(await archive()).some(r=>r.key.endsWith(':10:'+(start-day))&&JSON.parse(r.value).retain===expires-day));
  await db.batch([
    date(19),mark(19),
    sql("INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at) VALUES(?,?,'active',0,?,?)",
        who,'5'.repeat(32),start,now),
  ]);
  check('a new privacy generation cannot inherit history from an old answer',
    await sweepCommunityEvents(env,now)===1&&(await archive()).length===3);
  await db.batch([
    db.prepare("DELETE FROM community_events WHERE id GLOB 'archive410*'"),
    sql("DELETE FROM site_settings WHERE updated_by=? OR key='archive410-unrelated'",who),
    sql('DELETE FROM privacy_subjects WHERE subject_id=?',who),
    sql('DELETE FROM characters WHERE discord_id=?',who),sql('DELETE FROM site_users WHERE discord_id=?',who),
    sql('DELETE FROM members WHERE discord_id=?',who),
  ]);
}
