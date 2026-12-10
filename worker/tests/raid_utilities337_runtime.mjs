import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {ownRaidRoll337,sampleLimit337} from '../src/raid-roll-record337';
import {handleRaidComponent} from '../src/community-event-buttons';
import {ASMONGOLD_ID,OLYMPUS_FOREVER_ID,FOREVER_RAID_CHANNEL} from '../src/forever-discord';
import guide from '../public/static/guides218.json';

export async function checkRaidUtilities337(env,check,organizer,member,id,revision){
 const native=async(a,custom,kind=3,extra={},guild=a.guild)=>{
   const v=await raidHub222(env,a,{type:kind,guild_id:guild,data:{custom_id:custom,component_type:2,...extra}});
   assertGuildAnswer219(v);return v;
 };
 const buttons=v=>v.components.flatMap(r=>r.components),find=(v,label)=>buttons(v).find(b=>b.label===label);
 const click=(a,v,label)=>native(a,find(v,label).custom_id);
 const roster=(a,rev=revision)=>native(a,['r222',a.id,a.deadline,'roster',id,rev,1].join(':'));
 const hold=async(fn)=>{try{await fn();return false;}catch{return true;}};
 const disabledNotice=async(extra,guild=OLYMPUS_FOREVER_ID)=>{
   const response=await handleRaidComponent({...env,EVENT_DISCORD_DELIVERY:'off',...extra},{type:3,guild_id:guild,channel_id:FOREVER_RAID_CHANNEL,
     member:{user:{id:member.id}},data:{component_type:2,custom_id:'raid:rsvp:'+id+':'+revision+':yes'}});
   return (await response.json()).data;
 };
 const [nativeNotice,missingEvents,invalidRoom,legacyNotice]=await Promise.all([disabledNotice({}),disabledNotice({COMMUNITY_FEATURES:''}),
   disabledNotice({FOREVER_RAID_CHANNEL_ID:'invalid'}),disabledNotice({FOREVER_RAID_CHANNEL_ID:undefined},ASMONGOLD_ID)]);
 check('disabled Forever notice directs members to the native hub or the organizer when setup is unavailable, and the source server keeps its calendar guidance',
   [nativeNotice,missingEvents,invalidRoom,legacyNotice].every(x=>x.flags===64)&&nativeNotice.content.includes('/raid hub')&&
   [missingEvents,invalidRoom].every(x=>x.content.includes('Ask a raid organizer')&&!x.content.includes('/raid hub'))&&legacyNotice.content.includes('guild site'));
 const organizerRoster=await roster(organizer),overview=await click(organizer,organizerRoster,'Composition & history');
 check('the combined organizer card fits Discord’s component limits and offers recurring series and a private route to raid rolls',
   [organizerRoster,overview].every(v=>v.components.length<=5&&v.components.every(r=>r.components.length<=5))&&
   Boolean(find(organizerRoster,'Recurring series')&&find(overview,'Raid rolls')));
 const mine=a=>env.DB.prepare("SELECT fields FROM community_event_changes WHERE event_id=? AND actor=? AND json_extract(fields,'$[0]')='participantRoll337'").bind(id,a.id).all();
 const rolls=async(a,rev=revision)=>{
   const main=await roster(a,rev),view=find(main,'Raid rolls')?main:await click(a,main,'Composition & history');
   return click(a,view,'Raid rolls');
 };
 const own=await rolls(member);
 const staff=await rolls(organizer);
 const opened=await Promise.all([click(organizer,staff,'Open round 1'),click(organizer,staff,'Open round 1')]);
 const opens=await env.DB.prepare("SELECT count(*) n FROM community_event_changes WHERE event_id=? AND json_extract(fields,'$[0]')='rollOpen337'").bind(id).first('n');
 const absent=await rolls(organizer);
 check('only authorized Forever event organizers open one round across concurrent requests, and a missing assignment offers no roll',
   !find(own,'Open round 1')&&await hold(()=>click(member,staff,'Open round 1'))&&opened.every(v=>v.content.includes('Round 1 · open'))&&opens===1&&
   !find(absent,'Roll d100')&&await hold(()=>native(organizer,find(opened[0],'Close round').custom_id,3,{},'236932545793490944')));
 const start=await click(member,await roster(member),'Raid rolls'),draw=find(start,'Roll d100');
 const receipts=await Promise.all([native(member,draw.custom_id),native(member,draw.custom_id)]);
 const rows=(await mine(member)).results,observed=ownRaidRoll337(rows[0]?.fields);
 check('accepted participant gets one auditable unbiased d100 with identical receipt on concurrent clicks and replay',
   rows.length===1&&observed&&observed.result>=1&&observed.result<=100&&observed.result===1+observed.sample%100&&observed.sample<sampleLimit337&&
   receipts.every(r=>r.content.includes(observed.receipt)&&r.content.includes(observed.result+' / 100'))&&(await native(member,draw.custom_id)).content.includes(observed.receipt));
 const reentered=await click(member,await roster(member),'Raid rolls'),report=await click(organizer,opened[0],'Read round results');
 check('real native panel restores the member’s own receipt, and only its organizer can retrieve the round results',
   reentered.content.includes(observed.receipt)&&!find(reentered,'Read round results')&&report.content.includes(observed.receipt)&&await hold(()=>click(member,opened[0],'Read round results')));
 const closed=await click(organizer,opened[0],'Close round'),second=await click(organizer,closed,'Open round 2');
 const secondView=await click(member,await roster(member),'Raid rolls');
 check('a new round needs an explicit organizer action and old controls cannot create extra results in either round',
   second.content.includes('Round 2 · open')&&find(secondView,'Roll d100')&&!secondView.content.includes(observed.receipt)&&
   (await native(member,draw.custom_id)).content.includes(observed.receipt)&&(await mine(member)).results.length===1);
 const startsAt=await env.DB.prepare('SELECT starts_at FROM community_events WHERE id=?').bind(id).first('starts_at');
 try{
   await env.DB.prepare('UPDATE community_events SET starts_at=?,revision=? WHERE id=?').bind(startsAt+3600,revision+1,id).run();
   const moved=await rolls(organizer,revision+1),memberView=await rolls(member,revision+1);
   const nextRound=await click(organizer,moved,'Open round 1');
   const movedResults=await click(organizer,nextRound,'Read round results');
   check('moving the same event to a new time invalidates its controls and requires a new open round and a fresh accepted seat',
     await hold(()=>native(member,draw.custom_id))&&Boolean(find(moved,'Open round 1'))&&memberView.content.includes('No round has opened')&&
     !find(await rolls(member,revision+1),'Roll d100')&&movedResults.content.includes('No participant results')&&!movedResults.content.includes(observed.receipt)&&
     ownRaidRoll337((await mine(member)).results[0]?.fields)?.startsAt===startsAt);
 }finally{
   await env.DB.prepare('UPDATE community_events SET starts_at=?,revision=? WHERE id=?').bind(startsAt,revision,id).run();
 }
 const oldState=env.ASSETS,paths=[];
 try{
   env.ASSETS={fetch:async request=>{paths.push(new URL(request.url).pathname);return Response.json(guide);}};
   const prep=await native(member,['r222',member.id,member.deadline,'prep','-',0,1].join(':'));
   const form=raidModal222({type:3,guild_id:member.guild,data:{custom_id:find(prep,'Find preparation item…').custom_id,component_type:2}},member);
   const search=q=>native(member,form.data.custom_id,5,{components:[{type:1,components:[{type:4,custom_id:'query',value:q}]}]});
   const hit=await search('tItAnS flask'),missing=await search('A wholly unknown weapon');
   check('official 24-entry local guide yields an in-Discord grade and effect, and an absent item produces a scoped recovery instruction',
     hit.embeds[0].description.includes('24-entry')&&hit.embeds[0].fields.some(f=>f.name==='Flask of the Titans'&&f.value.includes('Classic reference'))&&
     missing.embeds[0].description.includes('No matching name')&&paths.every(p=>p==='/static/guides218.json'));
 }finally{env.ASSETS=oldState;}
}
