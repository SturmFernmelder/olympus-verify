import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {advanceSeries336,nextSeries336,seriesDue336} from '../src/raid-series336';
import {OLYMPUS_FOREVER_ID} from '../src/forever-discord';

export async function checkSeries336(env,check,owner,member){
 const id='weeklyGuildSeries336'.padEnd(22,'x'),at=Math.floor(Date.now()/1000),db=env.DB,day=86400;
 const future=(days)=>new Date((at+days*day)*1000).toISOString().slice(0,16);
 const controls=view=>view.components.flatMap(row=>row.components);
 const click=async(a,custom_id,selected)=>{
   const view=await raidHub222(env,a,{type:3,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id,component_type:selected?3:2,...(selected?{values:[selected]}:{})}});assertGuildAnswer219(view);return view;
 };
 const submit=async(a,button,args)=>{
   const modal=raidModal222({type:3,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id:button.custom_id,component_type:2}},a);
   const output=await raidHub222(env,a,{type:5,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id:modal.data.custom_id,
     components:modal.data.components.map(r=>({type:1,components:[{type:4,custom_id:r.components[0].custom_id,value:args[r.components[0].custom_id]}]}))}});
   assertGuildAnswer219(output);return output;
 };
 const event=a=>click(a,['r222',a.id,a.deadline,'event',id,1,1].join(':'));
 const local=(wall,after)=>new Date(nextSeries336({wall,weeks:1,zone:'America/Chicago'},Date.parse(after)/1000).at*1000).toISOString();
 check('weekly raids keep the organizer’s local hour across DST and skip invalid spring and fall wall hours',
   local('2027-03-07T19:00','2027-03-08T03:00Z')==='2027-03-15T00:00:00.000Z'&&
   local('2027-03-14T02:30','2027-03-12T00:00Z')==='2027-03-21T07:30:00.000Z'&&
   local('2027-11-07T01:30','2027-11-01T00:00Z')==='2027-11-14T07:30:00.000Z');
 await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,capacity,created_by,created_at,updated_at,retain_until)
   VALUES(?1,?1,'Weekly fixture','Guild-visible preparation',?2,90,?2+5400,12,?3,?4,?4,?2+2592000)`).bind(id,at+day,owner.id,at).run();
 const intake=fields=>db.prepare("INSERT INTO community_event_changes(event_id,action,at,fields) VALUES(?1,'updated',unixepoch(),?2)").bind(id,JSON.stringify(fields));
 const policy={slot:'farm',version:1,limits:[{kind:'role',key:'healer',max:2}]};
 await db.batch([intake(['raidSignupForm338',{questions:['Example raid question?'],emoji:{healer:'💚'}}]),intake(['signupDeadline332',60]),intake(['seatPolicy335',policy]),intake(['compositionTargets333','priest/holy=2',2])]);
 const menu=controls(await event(owner)).find(b=>b.label==='Organizer tools');
 const entry=controls(await click(owner,menu.custom_id)).find(b=>b.label==='Recurring series'),publicCard=await event(member);
 const page=await click(owner,entry.custom_id),start=controls(page).find(b=>b.label==='Start recurring series…');
 let outsider=false;try{await click(member,entry.custom_id.replace(owner.id,member.id));}catch{outsider=true;}
 const made=await submit(owner,start,{zone:'Etc/UTC',next:future(3),weeks:'1'}),btn=controls(made);
 check('Forever exposes the recurring organizer controls privately and creates a reviewed series from a normal event',!controls(publicCard).some(b=>b.label==='Recurring series')&&outsider&&
   made.content.includes('Every week')&&btn.some(b=>b.label==='Change future schedule…')&&btn.some(b=>b.label==='Stop future scheduling…'));
 const hub=await raidHub222(env,owner,{type:2,guild_id:OLYMPUS_FOREVER_ID,data:{name:'raid',options:[{type:1,name:'hub'}]}});assertGuildAnswer219(hub);
 const picker=await click(owner,controls(hub).find(b=>b.label==='My recurring series').custom_id);
 const pick=controls(picker).find(b=>b.placeholder==='Choose an active guild raid series');
 const picked=await click(owner,pick.custom_id,id);
 let wrong=false;try{await click(owner,pick.custom_id,'unrelated'.padEnd(22,'z'));}catch{wrong=true;}
 check('private series picker offers and opens only the current organizer’s indexed event',pick.options.some(o=>o.value===id)&&picked.content.includes('Every week')&&wrong);
 const key=(await db.prepare("SELECT key FROM site_settings WHERE key GLOB 'raid-series336:*'").first()).key;
 const series=key.slice('raid-series336:'.length),rows=()=>db.prepare("SELECT id,title,details,capacity FROM community_events WHERE op_id LIKE ? ORDER BY starts_at").bind('series336:'+series+':%').all();
 const due=await seriesDue336(env);
 const pair=await Promise.all([advanceSeries336(env),advanceSeries336(env)]);
 const generated=(await rows()).results,oldId=generated[0].id;
 check('two signed continuation jobs race safely for one local occurrence; generated calendar has its own signup and publication lifecycle',
   due&&pair.filter(x=>x==='created').length===1&&generated.length===1&&generated[0].title==='Weekly fixture'&&generated[0].capacity===12&&
   !(await db.prepare('SELECT 1 FROM community_event_signups WHERE event_id=?').bind(oldId).first())&&
   !(await db.prepare('SELECT 1 FROM community_event_reminders WHERE event_id=?').bind(oldId).first()));
 const profiles=(await db.prepare('SELECT fields FROM community_event_changes WHERE event_id=?').bind(oldId).all()).results.map(row=>JSON.parse(row.fields));
 check('recurring guild occurrence snapshots its optional questions and RSVP icons without copying private responses',profiles.some(v=>v[0]==='raidSignupForm338'&&v[1]?.questions?.[0]==='Example raid question?'&&v[1]?.emoji?.healer==='💚')&&!(await db.prepare('SELECT 1 FROM raid_signup_answers338 WHERE event_id=?').bind(oldId).first()));
 check('future occurrence kept class targets, role limits and signup lead, and holds no actor-linked private template',profiles.some(v=>v[0]==='signupDeadline332'&&v[1]===60)&&
    profiles.some(v=>v[0]==='compositionTargets333'&&v[1]==='priest/holy=2'&&v[2]===2)&&profiles.some(v=>v[0]==='seatPolicy335'&&v[1]?.limits?.[0]?.max===2)&&
    !(await db.prepare("SELECT 1 FROM community_event_changes WHERE event_id=? AND actor IS NOT NULL AND json_extract(fields,'$[0]')='seriesTemplate336'").bind(oldId).first()));
 await db.prepare("UPDATE community_events SET title='Only this raid changed',revision=revision+1 WHERE id=?").bind(oldId).run();
 await db.prepare('UPDATE site_users SET denied=1 WHERE discord_id=?').bind(owner.id).run();
 const denied=await advanceSeries336(env);
 await db.prepare('UPDATE site_users SET denied=0 WHERE discord_id=?').bind(owner.id).run();
 await db.prepare("UPDATE site_settings SET value=json_set(value,'$.check',unixepoch()) WHERE key=?").bind(key).run();
 const after=await advanceSeries336(env),runs=(await rows()).results;
 check('current organizer account authority is rechecked, and editing one occurrence leaves later event templates untouched',denied==='held'&&after==='created'&&runs.length===2&&
   runs[0].title==='Only this raid changed'&&runs[1].title==='Weekly fixture'&&runs[1].details==='Guild-visible preparation');
 const edit=btn.find(b=>b.label==='Change future schedule…'),current=await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first('value');
 const anchor=JSON.parse(current).anchor,far=future(83),boundary=Date.parse(far+'Z')/1000-20*day;
 await db.prepare('UPDATE community_events SET retain_until=? WHERE id=?').bind(boundary,anchor).run();
 let outside=false;try{await submit(owner,edit,{zone:'UTC',next:far,weeks:'1'});}catch{outside=true;}
 check('guild recurrence edits also refuse the actual anchor’s retention boundary without changing the schedule',
   outside&&current===await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first('value')&&(await rows()).results.length===2);
 const modified=await submit(owner,edit,{zone:'America/New_York',next:future(31),weeks:'2'});
 const paused=await advanceSeries336(env);
 const ended=await submit(owner,controls(modified).find(b=>b.label==='Stop future scheduling…'),{confirm:'STOP'});
 check('fortnightly reconfiguration waits until its rolling horizon; stopping the series preserves existing single events and deletes its active template',
   modified.content.includes('Every two weeks')&&paused==='idle'&&ended.content.includes('stopped')&&!await seriesDue336(env)&&await advanceSeries336(env)==='idle'&&
   !(await db.prepare('SELECT 1 FROM site_settings WHERE key=?').bind(key).first())&&(await rows()).results.length===2);
 for(const row of [...runs,{id}])await db.batch([db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(row.id),db.prepare('DELETE FROM community_events WHERE id=?').bind(row.id)]);
}
