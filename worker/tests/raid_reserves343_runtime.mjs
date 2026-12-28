import {rsvpFixture417} from './raid_applications417_runtime.mjs';
import {softRes355,reserve343} from '../src/raid-reserves343';
import {readCalendar219,rsvpCalendar219} from '../src/guild-calendar219';
import {changeOwnSignup330} from '../src/raid-event-tools330';
import {writeAnswers338} from '../src/raid-signup-answers338';
import {change333,own333} from '../src/raid-signup-details333';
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
   const status=()=>db.prepare("SELECT actor,fields FROM community_event_changes WHERE event_id=? AND actor=? AND json_extract(fields,'$[0]')='reserve343'").bind(id,r.id).all();
   check('reserving requires a declared class and the character must belong to this signup',await denied(()=>save()));
   await db.prepare("INSERT INTO raid_signup_details333(event_id,discord_id,class_name,note,revision) VALUES(?,?,'mage','Private note',1)").bind(id,r.id).run();
   check('an unknown character, malformed item and other member export are refused',
     await denied(()=>save('Unknown Player'))&&await denied(()=>save(name,'1e2'))&&await denied(()=>run(r,'export')));
   const csv='ItemId,Name,Class,Note,Plus\r\n19364,'+name+',mage,,0';
   const bridge=(who,v='view',f={})=>softRes355(env,who,e,v,f);
   const intake=(actor,action,data,character='')=>bridge(actor,'form',{action,data,character});
   const group=csv+'\r\n12345,Other Player,mage,,0';
   const approve=(await intake(r,'MINE',group,name)).actions[0].value;
   check('SoftRes bridge selects exactly one verified person, refuses ambiguous or foreign imports and URL credentials',
     await denied(()=>intake(r,'MINE',group))&&await denied(()=>intake(r,'MINE',group,'Other Player'))&&
     await denied(()=>intake(r,'LINK','https://softres.it/raid/ABC123'))&&await denied(()=>intake(o,'LINK','https://softres.it/raid/ABC123?key=x')));
   const pendingLink=(await intake(o,'LINK','https://softres.it/raid/ABC123')).actions[0].value;
   await bridge(o,pendingLink);
   check('SoftRes shared raid link requires organizer review and cannot be replayed',
     (await bridge(r)).links[0].url==='https://softres.it/raid/ABC123'&&await denied(()=>bridge(o,pendingLink)));
   check('one personal SoftRes row must match character and class and receive its own confirmation',
     !(await status()).results.length&&await denied(()=>save('',csv.replace(',mage,',',priest,')))&&
     await denied(()=>save('',csv.replace(',,0',',private,0')))&&await denied(()=>save('',csv.replace(name,'Different Player')))&&await denied(()=>run(o,approve))&&
     await denied(()=>run(r,approve.replace('19364','19365'))));
   await bridge(r,approve);
   check('personal CSV roundtrip with a Unicode character contains no unowned reserves or notes',
     (await run(r,'mine')).copy.trim()===csv&&await denied(()=>run(o,'mine')));
   await run(r,(await run(r)).actions.find(x=>x.value.startsWith('clear')).value);
   check('clearing a copied reserve blocks replay and a link import starts in review',
     await denied(()=>run(r,approve))&&(await save(name,'|Hitem:19364:0|h[Fictional]|h')).actions[0].value.startsWith('take:')&&
     !(await status()).results.length);
   const race=await Promise.allSettled([save(),save()]);
   const {results}=await status(),fields=results[0]?.fields;
   check('only one concurrent reserve saves and its copy never includes the proof or character identifiers',
     race.filter(x=>x.status==='fulfilled').length===1&&results.length===1&&!fields.includes(name)&&!fields.includes(guid)&&
     metadataFields219(fields)?.[0]==='raidReserve'&&ownReserve343(fields).itemId===19364&&
     Object.keys(ownReserve343(fields)).length===3&&metadataFields219('["reserve343",1]')===null);
   check('a saved item without an accepted seat is not exported',!(await exportList()).copy);
   await db.prepare("UPDATE community_event_signups SET decision='accepted' WHERE event_id=?").bind(id).run();
   const roster=(await bridge(o,'csv')).copy;
   check('SoftRes organizer export roundtrips through comparison and is withheld from ordinary members',
     roster.trim()===csv&&(await intake(o,'COMPARE',roster)).lines.join(' ').includes('1 exact name')&&await denied(()=>bridge(r,'csv')));
   const page=await exportList(),out=await unpack(page.copy);
   check('SoftRes accepts an exact Gargul roster and protects an existing reserve against replacement',
     (await intake(o,'COMPARE',page.copy)).lines.join(' ').includes('1 exact name')&&
     await denied(()=>intake(r,'MINE',page.copy,name))&&await denied(()=>intake(r,'MINE',page.copy,'Other Player')));
   check('accepted reserves round-trip as Gargul base64 zlib JSON with Unicode, lowercase class and numeric item objects',
     out.metadata.hidden===true&&out.metadata.raidStartsAt===starts&&out.softreserves.length===1&&out.softreserves[0].name===name&&
     out.softreserves[0].class==='mage'&&out.softreserves[0].items[0].id===19364&&out.hardreserves.length===0&&
     !JSON.stringify(out).includes(r.id)&&!JSON.stringify(out).includes('Private note'));
   const own=()=>own333(env,r,e);
   const preference=async setting=>changeOwnSignup330(env,r,e,(await own()).signup_revision,setting);
   const setClass=async cls=>{
     const {signup_revision:sr,details_revision:dr}=await own();
     return change333(env,r,e,r.deadline,sr,dr,{cls,spec:cls==='mage'?'fire':'arms'});
   };
   const form={questions:['Can you attend?'],emoji:{}};
   await db.prepare("INSERT INTO community_event_changes(event_id,actor,action,at,fields) VALUES(?,NULL,'updated',?,?)")
     .bind(id,now,JSON.stringify(['raidSignupForm338',form])).run();
   const [current]=await readCalendar219(env,r,id);
   check('an edited reminder and actual questionnaire answer preserve an accepted reserve',
     await preference({mention:true})&&await writeAnswers338(env,r,current,r.deadline,(await own()).signup_revision,0,[{question:form.questions[0],answer:'Yes'}])&&
     (await exportList()).copy===page.copy&&(await run(r)).lines.some(x=>x.includes('19364')));
   await db.prepare("UPDATE characters SET status='left' WHERE guid=?").bind(guid).run();
   const hold=await exportList();
   check('lost membership also disables a personal export',await denied(()=>run(r,'mine')));
   check('loss of guild verification holds an existing reserve and warns its organizer',!hold.copy&&hold.lines.some(x=>x.includes('1 accepted reserve is held')));
   await db.prepare("UPDATE characters SET status='member' WHERE guid=?").bind(guid).run();
   await db.prepare('UPDATE community_event_signups SET rsvp_starts_at=rsvp_starts_at+1 WHERE event_id=?').bind(id).run();
   check('a changed RSVP start cannot inherit an item',!(await exportList()).copy&&await denied(()=>save()));
   const clear=(await run(r)).actions.find(c=>c.value.startsWith('clear')).value;
   await run(r,clear);
   check('an explicit withdrawal clears only this reserve and cannot replay',!(await status()).results.length&&await denied(()=>run(r,clear)));
   await db.prepare('UPDATE community_event_signups SET rsvp_starts_at=? WHERE event_id=?').bind(starts,id).run();
   const personal=await intake(r,'MINE',page.copy,name);
   check('Gargul text offers review for an exact verified match without writing',personal.actions[0].label==='Confirm my reserve'&&
     !(await status()).results.length&&await denied(()=>intake(r,'MINE',page.copy,'Other Player')));
   await bridge(r,personal.actions[0].value);
   check('a real RSVP withdrawal clears the class and item',
     await rsvpCalendar219(env,r,id,e.revision,'absent')&&!(await status()).results.length&&!(await own()).class_name);
   check('returning after withdrawal and declaring the same class never restores the old item',
     await rsvpFixture417(env,r,id,e.revision,'ranged',{character:name})&&await setClass('mage')&&
     !(await status()).results.length&&(await run(r)).form);
   await save();
   check('changing class and switching back cannot restore an earlier item',
     await setClass('warrior')&&await setClass('mage')&&!(await status()).results.length);
   const alt='Player-6929-DDEE3432';
   await db.prepare("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,guid) VALUES('test alt','Test Alt',?1,'member',?2,?2,?3)").bind(r.id,now,alt).run();
   check('a verified signup character can be selected and its class declared',await preference({guid})&&await setClass('mage'));
   await save();
   check('selecting the same character keeps the item while changing characters and back clears it',
     await preference({guid})&&(await status()).results.length===1&&!await preference({guid:alt})&&
     await rsvpFixture417(env,r,id,e.revision,'ranged',{character:'Test Alt'})&&
     await rsvpFixture417(env,r,id,e.revision,'ranged',{character:name})&&
     await setClass('mage')&&!(await status()).results.length&&(await run(r)).form);
   await db.prepare("INSERT INTO community_event_changes(event_id,actor,action,at,fields) VALUES(?,?,'updated',?,?)").bind(id,erase,now,fields).run();
   await db.batch(communityScopedEraseStatements(env,erase,['events']));
   const erased=await db.prepare("SELECT fields FROM community_event_changes WHERE event_id=? AND actor IS NULL AND fields='[]'").bind(id).first();
   check('the registered privacy eraser removes the item, proof and actor',erased?.fields==='[]');
 }finally{
   await db.batch([db.prepare('DELETE FROM site_settings WHERE key=?').bind('raid-tools343:loot:'+id),
     db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(id),
     db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),db.prepare('DELETE FROM community_events WHERE id=?').bind(id),
     db.prepare('DELETE FROM characters WHERE guid IN(?,?)').bind(guid,'Player-6929-DDEE3432')]);
 }
}
