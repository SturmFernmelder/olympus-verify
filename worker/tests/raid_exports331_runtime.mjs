import {captureGuildActor219} from '../src/guild-command-authority219';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {raidExportButton331} from '../src/raid-exports331';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {checkTeamSeries338} from './raid_team_series338_runtime.mjs';
import {checkWebPlannerTools340} from './raid_planner_tools340_runtime.mjs';
import {ASMONGOLD_ID,OLYMPUS_FOREVER_ID,FOREVER_RAID_CHANNEL,VERIFY_APP_ID} from '../src/forever-discord';
import {CANONICAL_PROFILE233,CANONICAL_RANKS233} from '../src/canonical-ranks233';

export async function checkExports331(base,check,organizer,attendee,teamEvent,web){
 const env={...base,GUILD_ID:ASMONGOLD_ID,SITE_GUILD_ID:ASMONGOLD_ID,INTROS_GUILD_ID:ASMONGOLD_ID,SITE_ADMINS:organizer,
   FOREVER_RAID_CHANNEL_ID:FOREVER_RAID_CHANNEL,DISCORD_APP_ID:VERIFY_APP_ID,DISCORD_BOT_TOKEN:'local-poll-fixture',
   CANONICAL_RANKS233:JSON.stringify({version:1,enabled:true,profile:CANONICAL_PROFILE233,guildId:ASMONGOLD_ID,ranks:CANONICAL_RANKS233.map(r=>({...r,permissions:'0'}))})};
 const db=env.DB,at=Math.floor(Date.now()/1000),old=await db.prepare('SELECT guid,verified_at FROM characters WHERE discord_id IN(?,?)').bind(organizer,attendee).all();
 await db.prepare('UPDATE characters SET verified_at=? WHERE discord_id IN(?,?)').bind(at,organizer,attendee).run();
 const actor=id=>captureGuildActor219(env,{type:2,data:{name:'raid'},guild_id:OLYMPUS_FOREVER_ID,member:{user:{id}}},at,at);
 const [officer,member]=await Promise.all([actor(organizer),actor(attendee)]);
 const buttons=v=>v.components.flatMap(r=>r.components);
 const click=async(a,custom_id)=>{
   const i={type:3,guild_id:OLYMPUS_FOREVER_ID,data:{component_type:2,custom_id}};
   if(raidModal222(i,a))throw Error('Exports must use private reads, not modals.');
   const answer=await raidHub222(env,a,i);assertGuildAnswer219(answer);return answer;
 };
 const open=(a,kind,id)=>click(a,raidExportButton331(a,kind,id).custom_id);
 const held=async f=>{try{await f();return false;}catch{return true;}};
 const extract=r=>r.content.split('\n```')[1].split('\n').slice(1).join('\n');
 const eid=n=>'export331'.padEnd(19,'x')+String(n).padStart(3,'0'),source=eid(0),ip='Private note and contact person@example.test';
 const put=(id,title,start)=>db.prepare(`INSERT INTO community_events
   (id,op_id,title,details,starts_at,ends_at,duration_min,status,created_by,created_at,updated_at,retain_until)
   VALUES(?1,?1,?2,?3,?4,?4+3600,60,'scheduled',?5,?6,?6,?6+2678400)`).bind(id,title,ip,start,organizer,at);
 const signup=(event,person,name,starts,decision=null,status='yes')=>db.prepare(`INSERT INTO community_event_signups
   (event_id,discord_id,status,character_name,character_key,raid_role,rsvp_starts_at,updated_at,decision)
   VALUES(?1,?2,?3,?4,lower(?4),'healer',?5,?6,?7)`).bind(event,person,status,name,starts,at,decision);
 const setup=[put(source,'Recorded attendance',at-7200),signup(source,organizer,'Mira, "Iron"',at-7200,'accepted'),
   signup(source,attendee,'＝HYPERLINK("x")',at-7200,'bench'),
   db.prepare("INSERT OR IGNORE INTO community_refs(discord_id,ref,created_at) VALUES(?1,?2,?3)").bind(organizer,'r'.repeat(21)+'o',at),
   db.prepare("INSERT OR IGNORE INTO community_refs(discord_id,ref,created_at) VALUES(?1,?2,?3)").bind(attendee,'r'.repeat(21)+'m',at),
   db.prepare("INSERT INTO community_event_attendance(event_id,discord_id,state,source,recorded_by,recorded_at) VALUES(?1,?2,'present','officer',?3,?4)").bind(source,organizer,organizer,at)];
 for(let n=1;n<=12;n++){
   const name=n===1?'Añzu, héroes; mañana':n===2?'contact@example.test':n===3?'Private raid ```':('Raid '+n+' 一').padEnd(65,'é');
   const start=at+n*8000;setup.push(put(eid(n),name,start),signup(eid(n),organizer,'Mira Iron',start));
 }
 setup.push(put(eid(13),'DECLINED-PRIVATE',at+90000),signup(eid(13),organizer,'Mira Iron',at+90000,null,'no'),
   put(eid(14),'RESCHEDULED-PRIVATE',at+91000),signup(eid(14),organizer,'Mira Iron',at+90000),
   put(eid(15),'OUTSIDE-WEEK',at+8*86400),signup(eid(15),organizer,'Mira Iron',at+8*86400));
 const seeded=await db.batch(setup);
 // A real two-page roster permits walking the exact returned controls and
 // checking that an eligibility change invalidates the original continuation.
 const numbered="WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<30) ";
 const subject="'8000000003310000'||printf('%02d',x)",display="'Fixture Long Character Name Number '||printf('%02d',x)";
 await db.batch([
   db.prepare(numbered+`INSERT INTO site_users(discord_id,username,first_login,last_login) SELECT ${subject},'private331'||x,?1,?1 FROM n`).bind(at),
   db.prepare(numbered+`INSERT INTO members(discord_id) SELECT ${subject} FROM n`),
   db.prepare(numbered+`INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at) SELECT lower(${display}),${display},'Player-331-'||printf('%08x',x),${subject},'member',?1 FROM n`).bind(at),
   db.prepare(numbered+`INSERT INTO community_event_signups(event_id,discord_id,status,character_name,character_key,raid_role,rsvp_starts_at,updated_at,decision)
     SELECT ?1,${subject},'yes',${display},lower(${display}),'healer',?2,?3,'accepted' FROM n`).bind(source,at-7200,at)
 ]);
 async function cleanup(){
   const removals=[db.prepare("DELETE FROM community_event_signups WHERE event_id LIKE 'export331%'"),
     db.prepare("DELETE FROM community_event_attendance WHERE event_id LIKE 'export331%'"),db.prepare("DELETE FROM community_events WHERE id LIKE 'export331%'"),
     db.prepare("DELETE FROM characters WHERE discord_id LIKE '8000000003310000__'"),
     db.prepare("DELETE FROM members WHERE discord_id LIKE '8000000003310000__'"),db.prepare("DELETE FROM site_users WHERE discord_id LIKE '8000000003310000__'")];
   // The original .331 target retains its member references for later checks.
   if(web)for(const [index,id,suffix] of [[3,organizer,'o'],[4,attendee,'m']]){
     if(seeded[index].meta.changes===1)removals.push(db.prepare('DELETE FROM community_refs WHERE discord_id=? AND ref=?').bind(id,'r'.repeat(21)+suffix));
   }
   await db.batch(removals);
   for(const c of old.results)await db.prepare('UPDATE characters SET verified_at=? WHERE guid=?').bind(c.verified_at,c.guid).run();
 }
 const checkAlerts=async first=>{
   const personal=await click(officer,buttons(first).find(b=>b.label==='1 hour').custom_id);
   const step=buttons(personal).find(b=>b.label==='Next export page');
   check('Discord calendar alerts are opt-in and survive continuation without leaking into the default file',
     !extract(first).includes('VALARM')&&extract(personal).includes('TRIGGER:-PT60M')&&step&&
     extract(await click(officer,step.custom_id)).includes('TRIGGER:-PT60M'));
 };
 if(web){
   const nativeTeamFile=async format=>{
     const roster=await open(member,'team',teamEvent);
     return extract(format==='roster'?roster:await click(member,buttons(roster).find(b=>b.label==='Export attendance (.csv)').custom_id));
   };
   try {
     await checkAlerts(await open(officer,'calendar'));
     await checkWebPlannerTools340(env,check,{...web,organizer,attendee,source,teamEvent,overlapId:eid(2),overlapWith:eid(1),nativeTeamFile});
   } finally { await cleanup(); }
   return;
 }
 check('export controls refuse replay in the source guild',await held(()=>raidHub222(env,officer,{type:3,guild_id:ASMONGOLD_ID,data:{component_type:2,custom_id:raidExportButton331(officer,'calendar').custom_id}})));
 const eventCard=await click(officer,['r222',officer.id,officer.deadline,'event',source,1,1].join(':'));
 const roster=await click(officer,buttons(eventCard).find(b=>b.label==='Export roster (.csv)').custom_id),text=extract(roster);
 check('private guild roster CSV quotes names and exports RSVP and seat decision without a Discord ID, login, note or spreadsheet formula',
   text.includes('"Mira, ""Iron""","yes","healer","accepted"')&&text.includes('"bench"')&&
   ![organizer,attendee,'raid_attendee',ip,'HYPERLINK'].some(v=>text.includes(v)));
 const attButton=buttons(roster).find(b=>b.label==='Export attendance (.csv)'),attendance=await click(officer,attButton.custom_id);
 check('private attendance export distinguishes recorded present from unrecorded and excludes recording identities',
   attendance.content.includes('"present"')&&attendance.content.includes('"unrecorded"')&&!attendance.content.includes(organizer));
 check('ordinary member cannot get organizer CSV or reuse the organizer control',await held(()=>open(member,'guild',source))&&await held(()=>click(member,attButton.custom_id)));
 const csvPages=[text],csvNext=buttons(roster).find(b=>b.label==='Next export page');
 let pageButton=csvNext;
 while(pageButton){
   if(csvPages.length>5)throw Error('CSV continuation did not terminate');
   const page=await click(officer,pageButton.custom_id);csvPages.push(extract(page));
   pageButton=buttons(page).find(b=>b.label==='Next export page');
 }
 const occurrences=csvPages.join('\n').match(/Fixture Long Character Name Number \d{2}/g)??[];
 check('the organizer can export every eligible signup exactly once across real CSV controls with a header on each page',
   csvPages.length>1&&occurrences.length===30&&new Set(occurrences).size===30&&csvPages.every(p=>p.startsWith('"Name","RSVP","Raid preference","Assignment"')));
 await db.prepare("UPDATE site_users SET in_server=0 WHERE discord_id='800000000331000001'").run();
 check('an organizer CSV continuation discards its previous snapshot after a participant leaves the server',await held(()=>click(officer,csvNext.custom_id)));
 const teamCard=await click(member,['r222',member.id,member.deadline,'t330','event',teamEvent,0,1].join(':'));
 const team=await click(member,buttons(teamCard).find(b=>b.label==='Export roster (.csv)').custom_id);
 await checkTeamSeries338(env,check,member,officer,teamEvent);
 check('private team manager exports the scoped invitation list while guild officers outside team management cannot export it',
   team.content.includes('"Name","Role","Group","RSVP"')&&!team.content.includes(ip)&&await held(()=>open(officer,'team',teamEvent)));
 // Current personal invitations are private; a roster member in a different group
 // cannot use an organizer URL or an arbitrary available team to build this file.
 const hub=await raidHub222(env,officer,{type:2,guild_id:OLYMPUS_FOREVER_ID,data:{name:'raid',options:[{name:'hub',type:1}]}});
 assertGuildAnswer219(hub);
 const first=await click(officer,buttons(hub).find(b=>b.label==='My calendar (.ics)').custom_id),initialNext=buttons(first).find(b=>b.label==='Next export page');
 let part=first,files=[],next;
 await checkAlerts(first);
 do{
   files.push(extract(part));next=buttons(part).find(b=>b.label==='Next export page');
   if(next){if(files.length>20)throw Error('Export continuation did not terminate');part=await click(officer,next.custom_id);}
 }while(next);
 const uids=files.flatMap(f=>f.match(/^UID:[^\r\n]+/gm)??[]),canonical=files.join('\r\n').replace(/\r\n /g,'');
 const utf8=new TextEncoder();
 check('each actual personal ICS continuation is a complete RFC 5545 calendar with UTC timestamps, safe folded UTF-8 lines and no repeated event',
   files.length>1&&uids.length===new Set(uids).size&&uids.length>=12&&files.every(f=>f.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0')&&f.endsWith('END:VCALENDAR\r\n')
    &&f.split('\r\n').every(l=>utf8.encode(l).length<=75))&&canonical.includes('SUMMARY:Añzu\\, héroes\\; mañana')&&/DTSTART:\d{8}T\d{6}Z/.test(canonical));
 check('personal export withholds contacts, private notes, declined or stale RSVPs and outside-horizon events',
   [ip,organizer,attendee,'contact@example.test','OUTSIDE-WEEK','DECLINED-PRIVATE','RESCHEDULED-PRIVATE'].every(s=>!canonical.includes(s)));
 check('personal export includes the original active subgroup invitation and excludes it from the uninvited team leader calendar',
   canonical.includes('UID:'+teamEvent+'@')&&!(await open(member,'calendar')).content.includes(teamEvent));
 await db.prepare('UPDATE community_events SET title=? WHERE id=?').bind('Changed after export began',eid(1)).run();
 check('stale, wrong-actor and invalid continuation controls all refuse to mix exports',
   await held(()=>click(officer,initialNext.custom_id))&&await held(()=>click(member,initialNext.custom_id))&&
   await held(()=>click(officer,initialNext.custom_id.replace(/:[a-f0-9]{16}$/,'-invalid'))));
 await cleanup();
}
