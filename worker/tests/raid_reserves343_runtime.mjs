import {reserve343} from '../src/raid-reserves343';
import {readCalendar219} from '../src/guild-calendar219';
import {metadataFields219} from '../src/guild-calendar-metadata219';
import {ownReserve343} from '../src/raid-reserve-data343';
import {communityScopedEraseStatements} from '../src/community-data-registry';

const denied=async f=>{try{await f();return false;}catch{return true;}};
async function unpack(text){
 const bytes=Uint8Array.from(atob(text),ch=>ch.charCodeAt(0));
 return new Response(new Response(bytes).body.pipeThrough(new DecompressionStream('deflate'))).json();
}
export async function checkReserves343(env,check,o,r){
 const db=env.DB,id='reserve343'.padEnd(22,'f'),now=Math.floor(Date.now()/1000),starts=now+7200;
 const name='Ñò Testmage',key='Ñò testmage',guid='Player-6929-DDEE3431',erase='800000000000034378';
 await db.batch([
   db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
     VALUES(?1,?1,'Reserve test','Confidential',?2,60,?2+3600,?3,?4,?4,?2+86400)`).bind(id,starts,o.id,now),
   db.prepare(`INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at)
     VALUES(?,?,'yes',?,?)`).bind(id,r.id,starts,now),
   db.prepare(`INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,guid)
     VALUES(?1,?2,?3,'member',?4,?4,?5)`).bind(key,name,r.id,now,guid)
 ]);
 try{
   const [e]=await readCalendar219(env,o,id);
   const run=(a,value='view',fields={})=>reserve343(env,a,e,value,fields);
   const save=(character=name,item='19364')=>run(r,'form',{character,item});
   const exportList=()=>run(o,'export');
   const status=()=>db.prepare('SELECT actor,fields FROM community_event_changes WHERE event_id=? AND actor=?').bind(id,r.id).all();
   check('reserving requires a declared class and the character must belong to this signup',await denied(()=>save()));
   await db.prepare("INSERT INTO raid_signup_details333(event_id,discord_id,class_name,note,revision) VALUES(?,?,'mage','Private note',1)").bind(id,r.id).run();
   check('an unknown character, malformed item and other member export are refused',
     await denied(()=>save('Unknown Player'))&&await denied(()=>save(name,'1e2'))&&await denied(()=>run(r,'export')));
   const race=await Promise.allSettled([save(),save()]);
   const {results}=await status(),fields=results[0]?.fields;
   check('only one concurrent reserve saves and its copy never includes the proof or character identifiers',
     race.filter(x=>x.status==='fulfilled').length===1&&results.length===1&&!fields.includes(name)&&!fields.includes(guid)&&
     metadataFields219(fields)?.[0]==='raidReserve'&&ownReserve343(fields).itemId===19364&&
     Object.keys(ownReserve343(fields)).length===3&&metadataFields219('["reserve343",1]')===null);
   check('a saved item without an accepted seat is not exported',!(await exportList()).copy);
   await db.prepare("UPDATE community_event_signups SET decision='accepted' WHERE event_id=?").bind(id).run();
   const page=await exportList(),out=await unpack(page.copy);
   check('accepted reserves round-trip as Gargul base64 zlib JSON with Unicode, lowercase class and numeric item objects',
     out.metadata.raidStartsAt===starts&&out.softreserves.length===1&&out.softreserves[0].name===name&&
     out.softreserves[0].class==='mage'&&out.softreserves[0].items[0].id===19364&&out.hardreserves.length===0&&
     !JSON.stringify(out).includes(r.id)&&!JSON.stringify(out).includes('Private note'));
   await db.prepare("UPDATE characters SET status='left' WHERE guid=?").bind(guid).run();
   check('loss of guild verification holds an existing reserve',!(await exportList()).copy);
   await db.prepare("UPDATE characters SET status='member' WHERE guid=?").bind(guid).run();
   await db.prepare('UPDATE community_event_signups SET rsvp_starts_at=rsvp_starts_at+1 WHERE event_id=?').bind(id).run();
   check('a changed RSVP start cannot inherit an item',!(await exportList()).copy&&await denied(()=>save()));
   const clear=(await run(r)).actions.find(c=>c.value.startsWith('clear')).value;
   await run(r,clear);
   check('an explicit withdrawal clears only this reserve and cannot replay',!(await status()).results.length&&await denied(()=>run(r,clear)));
   await db.prepare("INSERT INTO community_event_changes(event_id,actor,action,at,fields) VALUES(?,?,'updated',?,?)").bind(id,erase,now,fields).run();
   await db.batch(communityScopedEraseStatements(env,erase,['events']));
   const erased=await db.prepare('SELECT fields FROM community_event_changes WHERE event_id=? AND actor IS NULL').bind(id).first();
   check('the registered privacy eraser removes the item, proof and actor',erased?.fields==='[]');
 }finally{
   await db.batch([db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(id),
     db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),db.prepare('DELETE FROM community_events WHERE id=?').bind(id),
     db.prepare('DELETE FROM characters WHERE guid=?').bind(guid)]);
 }
}
