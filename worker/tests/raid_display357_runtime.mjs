import {assertGuildAnswer219,executeGuildCommand219} from '../src/guild-commands219';
import {eventEmbed357,rosterEmbed357} from '../src/raid-display357';
import {raidIcon357,raidTheme357,readTheme357} from '../src/raid-theme357';
import {eventHelp381} from '../src/raid-cards381';
import {readCalendar219} from '../src/guild-calendar219';

export async function checkRaidCards357(env,check,o,r,api,cookie){
 const id='cards357'.padEnd(22,'z'),db=env.DB,at=Math.floor(Date.now()/1000),start=at+300;
 const run=async(who,sub,field)=>{
   const result=await executeGuildCommand219(env,who,{type:2,guild_id:who.guild,data:{name:'raid',options:[
     {name:sub,type:1,options:field?[{name:field,type:3,value:id}]:[]}] }});
   assertGuildAnswer219(result);
   return result;
 };
 const signup=(person,role,decision)=>db.prepare(`INSERT INTO community_event_signups
  (event_id,discord_id,status,decision,rsvp_starts_at,updated_at,raid_role)
  VALUES(?,?,'yes',?, ?,unixepoch(),?)`).bind(id,person.id,decision,start,role);
 const fields=answer=>answer.embeds[0].fields;
 const description=answer=>answer.embeds[0].description;
 try{
   await db.batch([
    db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until,capacity)
      VALUES(?1,?1,'Test expedition (10)','Pack food',?2,90,?2+5400,?3,?4,?4,?5,10)`).bind(id,start,o.id,at,start+90000),
    signup(o,'tank','accepted'),signup(r,'healer',null),
    db.prepare("UPDATE community_events SET role_targets=? WHERE id=?").bind(JSON.stringify({tank:2,healer:2,damage:6}),id),
    db.prepare("INSERT INTO raid_signup_details333(event_id,discord_id,class_name,spec,note,revision) VALUES(?,?,'paladin','holy','Only in the organizer notes',1)").bind(id,o.id),
    db.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?,'updated',?,unixepoch(),?)")
      .bind(id,o.id,JSON.stringify(['raidGroup376',start,0,2]))
   ]);
   const hub=await run(r,'hub'),list=await run(r,'list');
   check('private hub shows the local range, unassigned seat count and personal decision without opening a date',
    fields(hub).some(x=>x.name.includes('Test expedition (10)')&&x.value.includes('<t:'+start+':f>')&&
      x.value.includes('<t:'+(start+5400)+':t>')&&x.value.includes('9 unassigned seats')&&x.value.includes('Healer · Awaiting decision'))&&
    fields(list).some(x=>x.value.includes(id))&&description(list).includes('first raid'));
   const mine=await run(r,'hub','find'),owner=await run(o,'hub','find');
   check('private details keep the event link and explain how to check an RSVP without another signup',
     new URL(mine.embeds[0].url).searchParams.get('to')==='community/calendar/'+id&&
     description(mine).includes('one RSVP')&&description(mine).includes('before retrying')&&
     description(mine).includes('**You**')&&description(mine).includes('standby release')&&
     description(mine).includes('continuation')&&description(mine).includes('lockout')&&
     !description(mine).includes('reservation details'));
   const roleMenu=mine.components.flatMap(row=>row.components).find(c=>c.options?.some(item=>item.value==='tank'));
   const roster=await run(r,'roster','id'),ownerRoster=await run(o,'roster','id');
   const viaButton=await executeGuildCommand219(env,r,{type:3,guild_id:r.guild,
     data:{component_type:2,custom_id:['r222',r.id,r.deadline,'roster',id,1,1].join(':')}});
   assertGuildAnswer219(viaButton);
   check('current Discord details show the same live group as the paged roster with organizer-only declared class and no notes',
     fields(mine).some(f=>f.name==='Group 2 · 1'&&f.value.includes('🛡️')&&!f.value.includes('🔨'))&&
     fields(owner).some(f=>f.name==='Group 2 · 1'&&f.value.includes('🔨'))&&
     fields(ownerRoster).some(f=>f.value.includes('🔨'))&&!JSON.stringify([mine,owner,roster,ownerRoster,viaButton]).includes('Only in the organizer notes')&&
     description(mine).includes('1h 30m')&&description(mine).includes('2 tank')&&description(mine).includes('6 damage'));
   check('View roster and /raid roster place party members under their role while keeping class marks private',
     [roster,viaButton].every(card=>fields(card)[0]?.name==='🛡️ Tank · 1'&&fields(card)[0].value.includes('Confirmed · Group 2')&&
       fields(card)[1]?.name==='💚 Healer · 1'&&fields(card)[1].value.includes('Awaiting decision')&&!JSON.stringify(card).includes('🔨')));
   check('secondary organizer actions are separate from signup and membership controls',
     owner.components.length<=3&&owner.components.flatMap(r=>r.components).some(c=>c.label==='Organizer tools')&&
     !mine.components.flatMap(r=>r.components).some(c=>c.label==='Organizer tools')&&
     !owner.components.flatMap(r=>r.components).some(c=>c.label==='Cancel event…'));
   check('the private calendar and event carry the Olympus crest and role cues while retaining readable role text',
    hub.embeds[0].author.icon_url==='https://olympus.roachcouncil.com/static/olympus-icon.png'&&
    mine.embeds[0].thumbnail.url.endsWith('/wow/pos-raid_leader.png')&&
    description(mine).includes('🛡️ Tank 1')&&description(mine).includes('💚 Healer 0')&&description(mine).includes('⚔️ Damage 0')&&
    roleMenu.options.find(item=>item.value==='tank').emoji.name==='🛡️'&&roleMenu.options.find(item=>item.value==='melee').emoji.name==='🗡️');
   check('only the viewer sees their RSVP alongside the separate confirmed role mix and event ID',
     description(mine).includes('1 / 10 confirmed')&&description(mine).includes('Tank 1')&&description(mine).includes('Healer 0')&&
     description(mine).includes('Healer · Awaiting decision')&&!description(owner).includes('Healer · Awaiting decision')&&
     description(owner).includes('Tank · Confirmed')&&fields(mine).some(x=>x.value.includes('Pack food'))&&fields(mine).some(x=>x.value.includes(id)));
   await db.batch([
     db.prepare("UPDATE community_event_signups SET rsvp_starts_at=?1 WHERE event_id=?2 AND discord_id=?3").bind(start-3600,id,o.id),
     db.prepare("UPDATE community_event_signups SET status='tentative',decision='bench' WHERE event_id=?1 AND discord_id=?2").bind(id,r.id)
   ]);
   const changed=await run(o,'roster','id'),detail=await run(o,'hub','find');
   check('an earlier RSVP cannot preserve the old group or disclose a class and a party-free card switches to roles',
     !JSON.stringify([fields(detail),fields(changed)]).match(/Group 2|🔨/u)&&
     fields(detail).some(f=>f.name==='💚 Healer · 1'&&f.value.includes('Officer waitlist')));
   check('the new guidance leaves the moved-date RSVP prompt intact',
     description(detail).includes('RSVP again for the new time')&&description(detail).includes('one RSVP'));
   const displayed=async()=>{
     const feed=await api(cookie,'/events',null,'GET',env),detail=await api(cookie,'/event?id='+id,null,'GET',env);
     return [feed.data?.events?.find(e=>e.id===id), detail.data?.event];
   };
   const web=async expected=>{
     const events=await displayed();
     check('site list and details show the same current seat totals as Discord '+expected.waitlisted,
       events.every(e=>e&&e.counts.confirmedByRole.tank===0&&e.counts.byRole.tank===1&&Object.entries(expected).every(([k,v])=>e.counts[k]===v)));
     check('a prior tank keeps the held place without inflating current availability '+expected.waitlisted,
       events.every(e=>{
         const current=e?.counts.currentReplies;
         return current?.yes===0&&current.tentative===1&&current.no===0&&current.earlier===1&&current.byRole.tank===0;
       }));
   };
   await web({yes:1,confirmed:0,accepted:1,earlier:1,waitlisted:1,provisional:0});
   check('a prior-time accepted Yes still counts toward the cap but appears apart from the confirmed roster and waitlist',
     description(changed).includes('9 unassigned seats')&&description(changed).includes('0 / 10 confirmed')&&description(changed).includes('1 waitlisted')&&
     fields(changed).some(x=>x.name.includes('Tank')&&x.value.includes('Earlier start · Previously accepted'))&&
     fields(changed).some(x=>x.name.includes('Healer')&&x.value.includes('Officer waitlist'))&&
     !fields(changed).some(x=>x.value.includes('Confirmed')));
   await db.prepare("UPDATE community_event_signups SET decision='accepted' WHERE event_id=?1 AND discord_id=?2").bind(id,r.id).run();
   const provisional=await run(r,'roster','id');
   await web({yes:1,confirmed:0,accepted:2,earlier:1,waitlisted:0,provisional:1});
   check('accepted tentative remains an unconfirmed seat in the healer section',
    description(provisional).includes('0 / 10 confirmed')&&fields(provisional).some(x=>x.name.includes('Healer')&&x.value.includes('Unconfirmed seat')));
   const [e]=await readCalendar219(env,o,id,1,false,true);
   const party={...e,guild_raid:0,community_event:1,signup_cutoff:start};
   const community=eventHelp381(party),closed=eventHelp381({...party,signup_cutoff:at});
   check('community help covers missing reservation details without prescribing a code or raid lockout',
     community.includes('reservation details')&&community.includes('whether a code is required')&&
     community.includes('Signups close at the start')&&!community.includes('lockout'));
   check('closed, cancelled, past and unrelated dates do not ask for a new signup',
     closed.includes('missing reply')&&!closed.includes('one RSVP')&&
     !eventHelp381({...party,status:'cancelled'})&&!eventHelp381({...party,starts_at:at})&&
     !eventHelp381({...party,community_event:0}));
   const imageCase=title=>eventEmbed357({...e,title},'https://example.org/').thumbnail.url;
   const hyjal=imageCase('Mount Hyjal (20) · B'),onyxia=imageCase("Onyxia's Lair"),unknown=imageCase('Raid https://example.org/custom?user=private');
   check('multiple raids map to different immutable thumbnails shared between the detail and roster with no name data in the path',
     hyjal.endsWith('/talents/icon-spell_nature_forceofnature.jpg')&&onyxia.endsWith('/talents/icon-inv_misc_head_dragon_black.jpg')&&
     unknown.endsWith('/wow/pos-raid_leader.png')&&unknown.startsWith('https://raw.githubusercontent.com/SturmFernmelder/olympus-verify/')&&
     rosterEmbed357({...e,title:'Hyjal'},'https://example.org/',[],1).thumbnail.url===hyjal&&![hyjal,onyxia,unknown].some(v=>/[?#]|private/.test(v)));
   const visual=raidTheme357(raidIcon357('Hyjal')),fake={...visual.thumbnail,url:hyjal.replace('nature_forceofnature','private_name')};
   let rejected=false;
   try{assertGuildAnswer219({embeds:[{title:'Test',author:visual.author,thumbnail:fake}]});}catch{rejected=true;}
   check('the private handler refuses unknown images, extra URLs and unapproved query data',
     rejected&&!readTheme357(visual.author,{url:hyjal+'?x=1'})&&!readTheme357({...visual.author,url:hyjal},visual.thumbnail));
   check('more applicants than seats leaves a leader-picked raid open',eventEmbed357({...e,yes:e.capacity+1},'https://example.org/').description.includes('Signups open'));
   const colors=[e,{...e,yes:e.capacity,accepted:e.capacity},{...e,signup_cutoff:at},{...e,status:'cancelled'}].map(ev=>eventEmbed357(ev,'https://example.org/').color);
   check('open, full, closed and cancelled embed accents remain distinct with text labels',new Set(colors).size===4);
   const full=rosterEmbed357(e,'https://example.org/',Array.from({length:21},(_,i)=>({
     status:'yes',decision:'accepted',display_name:(i===20?'HIDDEN':'Player')+'🏔'.repeat(34),
     character_name:'Á'.repeat(40),preference:'ranged'
   })),1);
   assertGuildAnswer219({embeds:[full]});
   check('long names wrap into bounded roster fields with no cut surrogate or 21st name',
     full.fields.length>1&&full.fields.every(f=>f.value.length<=1024&&!/\p{Surrogate}/u.test(f.value))&&
     !JSON.stringify(full).includes('HIDDEN')&&full.fields.map(f=>f.value).join('').split('Player').length===21);
   await db.prepare(`UPDATE community_event_signups SET decision=NULL, raid_role=NULL, rsvp_starts_at=?1,
     status=CASE WHEN discord_id=?2 THEN 'no' ELSE 'tentative' END WHERE event_id=?3`).bind(start-3600,o.id,id).run();
   check('prior No and Tentative appear once each under earlier replies on the list and detail',
     (await displayed()).every(e=>{
       const current=e?.counts.currentReplies;
       return e?.counts.no===1&&e.counts.tentative===1&&current?.yes===0&&current.no===0&&current.tentative===0&&current.earlier===2;
     }));
 }finally{
   await db.batch([db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(id),
     db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),
     db.prepare('DELETE FROM community_events WHERE id=?').bind(id)]);
 }
 await fullRoster381(env,check,r);
}

// Stress the private card's inline field and character limits using real D1
// roster membership. Eight parties, a pending signup and a historical reply.
async function fullRoster381(env,check,member) {
 const id='RosterCard381'.padEnd(22,'q'),db=env.DB;
 const start=Math.floor(Date.now()/1000)+5400;
 const n='WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<42) ';
 const who="'8000000003810000'||printf('%02d',i)",name="'Party '||printf('%02d',i)||' 🏔🏔🏔🏔🏔🏔🏔🏔🏔🏔🏔🏔🏔🏔🏔🏔'";
 try{
   await db.batch([
     db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until,capacity)
       VALUES(?1,?1,'The 40-player expedition',?2,?3,240,?3+14400,?4,unixepoch(),unixepoch(),?3+90000,40)`)
       .bind(id,'Long notes '.repeat(40),start,member.id),
     db.prepare(n+`INSERT INTO site_users(discord_id,username,first_login,last_login)
       SELECT ${who},${name},unixepoch(),unixepoch() FROM n`),
     db.prepare(n+`INSERT INTO members(discord_id) SELECT ${who} FROM n`),
     db.prepare(n+`INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at)
       SELECT 'party381'||i,'Party381'||i,'Player-381-'||printf('%08x',i),${who},'member',unixepoch() FROM n`),
     db.prepare(n+`INSERT INTO community_event_signups(event_id,discord_id,status,raid_role,rsvp_starts_at,updated_at,decision)
       SELECT ?1,${who},'yes','damage',?2-(i=42)*3600,unixepoch(),CASE WHEN i<=40 THEN 'accepted' END FROM n`).bind(id,start),
     db.prepare(n+`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
       SELECT ?1,'updated',${who},unixepoch(),json_array('raidGroup376',?2,0,(i-1)/5+1) FROM n WHERE i<=40`)
       .bind(id,start)
   ]);
   const card=await executeGuildCommand219(env,member,{type:2,guild_id:member.guild,data:{name:'raid',options:[
     {name:'hub',type:1,options:[{name:'find',type:3,value:id}]}]}});
   assertGuildAnswer219(card);
   const groups=card.embeds[0].fields.filter(f=>f.name.startsWith('Group '));
   check('40-person card uses eight five-person groups and points to the paged roster for overflow',groups.length===8&&
     groups.every((f,n)=>f.name==='Group '+(n+1)+' · 5'&&f.inline&&f.value.split('\n').length===5&&!/\p{Surrogate}/u.test(f.value))&&
     card.embeds[0].fields.some(f=>f.name==='More signups')&&!/Party 4[12]|8000000003810000/.test(JSON.stringify(card.embeds)));
   // Late replies include both explicit damage preferences. Without a current
   // preference, a generic damage RSVP must not be assigned melee or ranged.
   await db.batch([
     db.prepare("UPDATE community_event_signups SET status='no',decision=NULL WHERE event_id=? AND discord_id LIKE '%01'").bind(id),
     db.prepare(`UPDATE community_event_signups SET raid_role=CASE substr(discord_id,-2)
       WHEN '42' THEN 'tank' WHEN '41' THEN 'healer' ELSE 'damage' END,write_nonce='fixture381nonce0000000'
       WHERE event_id=?`).bind(id),
     db.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
       SELECT event_id,'updated',discord_id,unixepoch(),json_array('rsvp219',
         CASE substr(discord_id,-2) WHEN '39' THEN 'melee' ELSE 'ranged' END,write_nonce)
       FROM community_event_signups WHERE event_id=? AND substr(discord_id,-2) IN ('39','40')`).bind(id)
   ]);
   const pages=[];
   for(let page=1;page<=3;page++){
     const answer=await executeGuildCommand219(env,member,{type:2,guild_id:member.guild,data:{name:'raid',options:[
       {name:'roster',type:1,options:[{name:'id',type:3,value:id},{name:'page',type:4,value:page}]}]}});
     assertGuildAnswer219(answer);
     pages.push(answer.embeds[0]);
   }
   const labels=pages.map(p=>p.fields.flatMap(f=>f.value.match(/Party [0-9]{2}/g)??[]));
   check('role sort precedes pagination, keeping all 42 signups exactly once and preserving explicit damage preferences',
     labels.map(items=>items.length).join(',')==='20,20,2'&&new Set(labels.flat()).size===42&&
     labels[0].slice(0,4).join(',')==='Party 42,Party 41,Party 39,Party 40'&&labels[2][1]==='Party 01'&&
     pages[0].fields.slice(0,5).map(f=>f.name.split(' · ')[0]).join(',')==='🛡️ Tank,💚 Healer,🗡️ Melee,🏹 Ranged,Flexible'&&
     pages[2].fields.at(-1).name==='Absent · 1'&&pages[2].fields.at(-1).value.includes('Absent')&&
     pages.every(p=>p.fields.every(f=>f.inline&&f.value.length<=1024&&!/\p{Surrogate}/u.test(f.value))));
 }finally{
   await db.batch([
     db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(id),
     db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),
     db.prepare('DELETE FROM community_events WHERE id=?').bind(id),
     db.prepare("DELETE FROM characters WHERE discord_id LIKE '8000000003810000__'"),
     db.prepare("DELETE FROM members WHERE discord_id LIKE '8000000003810000__'"),
     db.prepare("DELETE FROM site_users WHERE discord_id LIKE '8000000003810000__'")
   ]);
 }
}
