import {assertGuildAnswer219,executeGuildCommand219} from '../src/guild-commands219';
import {eventEmbed357,rosterEmbed357} from '../src/raid-display357';
import {raidIcon357,raidTheme357,readTheme357} from '../src/raid-theme357';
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
    signup(o,'tank','accepted'),signup(r,'healer',null)
   ]);
   const hub=await run(r,'hub'),list=await run(r,'list');
   check('private hub shows the local range, unassigned seat count and personal decision without opening a date',
    fields(hub).some(x=>x.name.includes('Test expedition (10)')&&x.value.includes('<t:'+start+':f>')&&
      x.value.includes('<t:'+(start+5400)+':t>')&&x.value.includes('9 unassigned seats')&&x.value.includes('Healer · Awaiting decision'))&&
    fields(list).some(x=>x.value.includes(id))&&description(list).includes('first raid'));
   const mine=await run(r,'hub','find'),owner=await run(o,'hub','find');
   const roleMenu=mine.components.flatMap(row=>row.components).find(c=>c.options?.some(item=>item.value==='tank'));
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
   const changed=await run(o,'roster','id');
   const web=async expected=>{
     const feed=await api(cookie,'/events',null,'GET',env),detail=await api(cookie,'/event?id='+id,null,'GET',env);
     const event=feed.data?.events?.find(e=>e.id===id);
     check('site list and details show the same current seat totals as Discord '+expected.waitlisted,
       [event,detail.data?.event].every(e=>e&&e.counts.confirmedByRole.tank===0&&e.counts.byRole.tank===1&&Object.entries(expected).every(([k,v])=>e.counts[k]===v)));
   };
   await web({yes:1,confirmed:0,accepted:1,earlier:1,waitlisted:1,provisional:0});
   check('a prior-time accepted Yes still counts toward the cap but appears apart from the confirmed roster and waitlist',
     description(changed).includes('9 unassigned seats')&&description(changed).includes('0 / 10 confirmed')&&description(changed).includes('1 waitlisted')&&
     fields(changed).some(x=>x.name.startsWith('Earlier start'))&&fields(changed).some(x=>x.name.startsWith('Officer waitlist'))&&
     !fields(changed).some(x=>x.name.startsWith('Confirmed')));
   await db.prepare("UPDATE community_event_signups SET decision='accepted' WHERE event_id=?1 AND discord_id=?2").bind(id,r.id).run();
   const provisional=await run(r,'roster','id');
   await web({yes:1,confirmed:0,accepted:2,earlier:1,waitlisted:0,provisional:1});
   check('accepted tentative retains a separate group and cannot be reported as confirmed',
    description(provisional).includes('0 / 10 confirmed')&&fields(provisional).some(x=>x.name.startsWith('Unconfirmed seats')));
   const [e]=await readCalendar219(env,o,id,1,false,true);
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
 }finally{
   await db.batch([db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),
     db.prepare('DELETE FROM community_events WHERE id=?').bind(id)]);
 }
}
