import {lockouts343} from '../src/raid-lockouts343';
import {readCalendar219} from '../src/guild-calendar219';

const denied=async f=>{try{await f();return false;}catch{return true;}};
export async function checkLockouts343(env,check,o,r){
  const db=env.DB,at=Math.floor(Date.now()/60000)*60,ids=[];
  const key=id=>'raid-tools343:lock:'+id;
  const raw=id=>db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key(id)).first('value');
  const utc=s=>new Date(s*1000).toISOString().slice(0,16).replace('T',' ');
  const create=async(label,hours)=>{
    const id=('Lock343'+label).padEnd(22,'z'),start=at+hours*3600;
    await db.prepare(`INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
      VALUES(?1,?1,?2,?3,60,?3+3600,?4,?5,?5,?3+172800)`).bind(id,label+' title',start,o.id,at).run();
    ids.push(id);
    await db.prepare(`INSERT INTO community_event_signups(event_id,discord_id,status,character_name,character_key,decision,rsvp_starts_at,updated_at)
      SELECT ?1,discord_id,'yes',name,name_key,'accepted',?2,?3 FROM characters WHERE discord_id=?4 AND status='member' LIMIT 1`)
      .bind(id,start,at,r.id).run();
    const [e]=await readCalendar219(env,o,id);
    const read=(a,v='view',fields={})=>lockouts343(env,a,e,v,fields);
    const approve=async(instance='MC',reset=utc(at+14400))=>(await read(o,'form',{instance,reset})).actions[0].value;
    return {id,e,read,approve};
  };
  try{
    const one=await create('One',1),two=await create('Two',2);
    check('the two current Forever instances support both their names and short codes',
      await one.approve('Barrows Deep')===await one.approve('BD')&&await one.approve('Mount Hyjal')===await one.approve('HYJAL'));
    const consent=await one.approve();
    check('lockout preview is read-only, rejects invalid UTC or unknown instances and is restricted to the original organizer',
      !await raw(one.id)&&await denied(()=>one.approve('MC','2028-02-30 00:00'))&&await denied(()=>one.approve(o.id))&&
      await denied(()=>one.approve('MC',utc(one.e.starts_at)))&&await denied(()=>one.read(r,consent)));
    await one.read(o,consent);
    const saved=await raw(one.id);
    const savedCheck=await one.read(r,'form',{instance:'MY MC',reset:'2h 15m'});
    check('private lockout comparison reads remaining time without changing the date',
      savedCheck.lines.some(s=>s.includes('Possible conflict'))&&(await raw(one.id))===saved&&
      await denied(()=>one.read(r,'form',{instance:'MY ONY',reset:'2h'})));
    check('weekly reset chooses the next UTC boundary and recognizes Forever names',
      await one.approve('Hyjal Summit')===await one.approve('HYJAL')&&
      await one.approve('Barrow Deeps')===await one.approve('BD')&&
      (await one.approve('MC',new Date((at+14400)*1000).toUTCString().slice(0,3)+' '+utc(at+14400).slice(-5)))===
        await one.approve('MC',utc(at+14400)));
    check('reset records expire with the raid and carry no account, character or consent details',
      JSON.parse(saved).retain===one.e.retain_until&&!saved.includes(o.id)&&!saved.includes(r.id)&&
      !saved.includes('calendar')&&!saved.includes(consent)&&await denied(()=>one.read(o,consent)));
    const shows=async phrase=>(await one.read(r)).lines.some(line=>line.includes(phrase));
    await two.read(o,await two.approve('ONY'));
    check('different instances do not conflict for the same guild signup',!await shows('same verified character'));
    await two.read(o,await two.approve('Molten Core'));
    const personal=await one.read(r),organizer=await one.read(o);
    check('member sees the verified character conflict on their own signups, organizer sees only their roster label',
      personal.lines.some(line=>line.includes('Two title')&&line.includes('same verified character'))&&personal.form&&
      await denied(()=>one.read(r,'form',{instance:'MC',reset:'Tue 15:00'}))&&
      organizer.lines.some(line=>line.includes('same verified character'))&&!JSON.stringify(organizer).includes('Two title')&&organizer.form);
    await db.prepare('UPDATE community_event_signups SET character_name=NULL,character_key=NULL WHERE event_id=?').bind(two.id).run();
    check('missing character proof warns only of an account overlap',await shows('possible overlap')&&!await shows('same verified character'));
    await db.prepare("UPDATE community_event_signups SET decision='bench' WHERE event_id=?").bind(two.id).run();
    check('benched signups do not create duplicate lockout warnings',!await shows('possible overlap'));
    await db.prepare("UPDATE community_event_signups SET decision='accepted' WHERE event_id=?").bind(two.id).run();
    await one.read(o,await one.approve('MC',utc(two.e.starts_at)));
    check('the exact reset boundary opens the next window',!await shows('possible overlap'));
    await one.read(o,await one.approve());
    await db.prepare("UPDATE community_events SET op_id='team316:privateFixture' WHERE id=?").bind(two.id).run();
    check('private team occurrence cannot disclose a conflict or use the guild controls',
       !await shows('possible overlap')&&!await shows('Two title')&&await denied(()=>two.read(o)));
    const clear=(await one.read(o)).actions.find(a=>a.label.startsWith('Clear')).value;
    await one.read(o,clear);
    const seats=await db.prepare("SELECT count(*) n FROM community_event_signups WHERE event_id IN (?,?) AND decision='accepted'")
      .bind(one.id,two.id).first('n');
    check('clearing the window never adjusts a signup or permits replay of an old preview',
      seats===2&&await denied(()=>one.read(o,consent))&&!await shows('possible overlap'));
  }finally{
    if(ids.length)await db.batch(ids.flatMap(id=>[
      db.prepare('DELETE FROM site_settings WHERE key=?').bind(key(id)),
      db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_events WHERE id=?').bind(id)
    ]));
  }
}
