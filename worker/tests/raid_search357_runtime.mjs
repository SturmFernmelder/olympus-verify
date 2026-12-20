import {assertGuildAnswer219,handleGuildCommand219} from '../src/guild-commands219';
import {raidAutocomplete222,raidHub222,raidModal222} from '../src/raid-hub222';

export async function checkRaidSearch357(env,check,organizer,member){
 const db=env.DB,now=Math.floor(Date.now()/1000),year=new Date().getUTCFullYear()+1;
 // Same Central wall time on either side of daylight saving. Each date is
 // already the following day in UTC, so a UTC date filter will fail here.
 const winter=Date.UTC(year,11,19,2)/1000,summer=Date.UTC(year,6,20,1)/1000;
 const day=new Date(Date.UTC(year,11,18)).toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short'});
 const id=n=>('Search357Case'+n).padEnd(22,'X');
 const event=(n,title,start,size,status='scheduled',team=false,retain=start+90000,roles=null)=>
   db.prepare('INSERT INTO community_events (id,op_id,title,details,starts_at,duration_min,ends_at,capacity,status,created_by,created_at,updated_at,retain_until,role_targets) '+
     'VALUES (?1,?2,?3,?4,?5,60,?5+3600,?6,?7,?8,?9,?9,?10,?11)')
     .bind(id(n),(team?'team316:':'')+id(n),title,'Never search these notes',start,size,status,organizer.id,now,retain,roles);
 const interaction=(term,nested=true)=>{
   const options=[{type:3,name:'find',value:term,focused:true}];
   return {type:4,guild_id:member.guild,member:{user:{id:member.id}},token:'test-raid-search-357-only',data:{name:'raid',options:nested?[{type:1,name:'hub',options}]:options}};
 };
 const suggestions=async(term,nested=true)=>(await raidAutocomplete222(env,member,interaction(term,nested))).data.choices;
 const submit=async term=>raidHub222(env,member,{...interaction(term),type:2});
 try {
   await db.batch([
     event(1,'Alpine B/1 — Móunt Hýjal',winter,20,'scheduled',false,winter+90000,'{"tank":0,"healer":2,"damage":8}'),
     event(2,'Alpine B/1 — Móunt Hýjal',summer,10),
     event(3,'Invisible357 team',winter,20,'scheduled',true),
     event(4,'Invisible357 cancelled',winter,20,'cancelled'),
     event(5,'Invisible357 past',now-3600,20),
     event(6,'Invisible357 expired',winter,20,'scheduled',false,now-1),
     event(7,'QuickRaid'.padEnd(22,'Z'),winter,10)
   ]);
   const byName=await submit('QuickRaid'.padEnd(22,'Z'));
   check('a title shaped like an event ID still resolves by name when no such event ID exists',
     byName.components[0].components[0].options?.[0]?.value===id(7));
   const matches=await suggestions('HYJAL '+day+' dec 18 B1 20-man');
   check('unordered title, weekday, accent, B/1 and capacity terms find one guild date in Central time',
     matches.length===1&&matches[0].value===id(1)&&matches[0].name.includes(day+' Dec 18')&&matches[0].name.includes('8pm CST'));
   const dst=await suggestions('07/19 hyjal 8 pm',false),iso=await suggestions(year+'-07-19 alpine');
   check('legacy find, month/day and ISO input all match the summer Central date',dst.length===1&&dst[0].value===id(2)&&iso.length===1&&iso[0].value===id(2));
   const goal=await suggestions('heal alpine');
   check('only positive role targets match, labelled as targets rather than promises',
     goal.length===1&&goal[0].value===id(1)&&goal[0].name.includes('healer target')&&!(await suggestions('tank alpine')).length);
   check('no private dates, withdrawn dates, expired dates, preparation details or close day numbers in autocomplete',
     !(await suggestions('Invisible357')).length&&!(await suggestions('Never search these notes')).length&&!(await suggestions('Dec 1 alpine')).length);
   check('date filters never match a capacity or a longer day beginning with the same digit',
     !(await suggestions('Alpine Dec 20')).length&&!(await suggestions('Alpine 12/1')).length&&
     (await suggestions('18 December Alpine'))[0]?.value===id(1));
   check('a pasted mixed-case calendar ID keeps its exact value',
     (await suggestions(id(1)))[0]?.value===id(1)&&!(await suggestions(id(1).toLowerCase())).length);
   const command=async i=>(await handleGuildCommand219(env,i,Math.floor(Date.now()/1000),()=>{throw Error('unexpected deferred autocomplete');})).json();
   const live=await command(interaction('alpine')),wrong=await command({...interaction('alpine'),guild_id:env.GUILD_ID});
   check('the Discord autocomplete handler returns result type 8 only with current Forever admission',
     live.type===8&&live.data.choices.length===2&&wrong.type===8&&wrong.data.choices.length===0);
   let held=false;
   try{await raidAutocomplete222(env,{...member},interaction('alpine'));}catch{held=true;}
   check('a copied actor cannot query the calendar and an inactive feature returns no choices',
     held&&(await raidAutocomplete222({...env,COMMUNITY_FEATURES:''},member,interaction('alpine'))).data.choices.length===0);
   const results=await submit('hyjal alpine'),empty=await submit('no such raid 357');
   assertGuildAnswer219(results);assertGuildAnswer219(empty);
   const list=results.components[0].components[0],again=empty.components[0].components[0];
   check('typed text offers distinct dated choices and a no-result retry without changing any RSVP',
     list.type===3&&list.options.length===2&&list.options[0].value===id(2)&&list.options[1].value===id(1)&&
     empty.embeds[0].title.includes('No upcoming')&&again.type===2);
   const modal=raidModal222({type:3,guild_id:member.guild,data:{component_type:2,custom_id:again.custom_id}},member);
   const entered=await raidHub222(env,member,{type:5,guild_id:member.guild,data:{custom_id:modal.data.custom_id,
     components:[{type:1,components:[{type:4,custom_id:'id',value:'Alpine 10 man'}]}]}});
   assertGuildAnswer219(entered);
   const choice=entered.components[0].components[0];
   const selected=await raidHub222(env,member,{type:3,guild_id:member.guild,data:{custom_id:choice.custom_id,component_type:3,values:[choice.options[0].value]}});
   assertGuildAnswer219(selected);
   check('modal search returns to guarded event details without a signup',
     choice.options.length===1&&JSON.stringify(selected).includes(id(2))&&!(await db.prepare('SELECT 1 FROM community_event_signups WHERE event_id=?').bind(id(2)).first()));
   const follow=async(view,label)=>{
     const button=view.components.flatMap(r=>r.components).find(c=>c.label===label);
     const result=await raidHub222(env,member,{type:3,guild_id:member.guild,data:{custom_id:button.custom_id,component_type:2}});
     assertGuildAnswer219(result);
     return result;
   };
   for(const label of ['Composition & history','My signup options']){
     const back=await follow(await follow(selected,label),'Event details');
     check(label+' returns directly to the original date without a signup',
       back.components.some(r=>r.components.some(c=>c.label==='View roster'))&&JSON.stringify(back).includes(id(2))&&
       !(await db.prepare('SELECT 1 FROM community_event_signups WHERE event_id=?').bind(id(2)).first()));
   }
   await db.prepare("WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<502) "+
     "INSERT INTO community_events (id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) "+
     "SELECT printf('Search357Wide%09d',x),printf('Search357Wide%09d',x),?1,?2+x,60,?2+x+3600,?3,?2,?2,?2+90000 FROM n")
     .bind('Wide357 '+'🏔'.repeat(35),now+1800,organizer.id).run();
   const broad=await suggestions('wide357'),deep=await suggestions(id(1));
   check('a 500+ event fixture keeps 25 complete UTF-16 labels and finds matching IDs and titles beyond the hub pages',
     broad.length===25&&broad.every(c=>c.name.length<=100&&!/\p{Surrogate}/u.test(c.name))&&new Set(broad.map(c=>c.value)).size===25&&
     deep.length===1&&deep[0].value===id(1)&&(await suggestions('Alpine')).length===2);
 }finally{
   await db.prepare("DELETE FROM community_events WHERE id GLOB 'Search357Case*' OR id GLOB 'Search357Wide*'").run();
 }
}
