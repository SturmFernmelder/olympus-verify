import {applicationFixture417,finishApplication417} from './raid_applications417_runtime.mjs';
import {automaticSeatSql335} from '../src/raid-seat-policy335';
import {change333,own333} from '../src/raid-signup-details333';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {extraRaidButton330,presetQuestionModal338} from '../src/raid-extra330';
import {signupButton333} from '../src/raid-signup-ui333';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {mentionListSql} from '../src/community-event-reminders';
import {readCalendar219} from '../src/guild-calendar219';

export async function checkGuildSeats335(env,check,organizer,member,website){
 const db=env.DB;
 const find=(v,label)=>v.components.flatMap(r=>r.components).find(c=>c.label===label||c.placeholder===label);
 const native=async(a,type,data,id='800000000000009335')=>{
   const v=await raidHub222(env,a,{id,type,guild_id:a.guild,member:{user:{id:a.id}},data});assertGuildAnswer219(v);return v;
 };
 const component=(a,custom_id,value)=>native(a,3,{custom_id,component_type:value===undefined?2:3,...(value===undefined?{}:{values:[value]})});
 const click=(a,v,label)=>component(a,find(v,label).custom_id);
 const submit=(a,v,label,fields,id)=>{
   const modal=raidModal222({type:3,guild_id:a.guild,data:{component_type:2,custom_id:find(v,label).custom_id}},a);
   return native(a,5,{custom_id:modal.data.custom_id,components:Object.entries(fields).map(([custom_id,value])=>({type:1,components:[{type:4,custom_id,value}]}))},id);
 };
 const held=async(fn)=>{try{await fn();return false;}catch{return true;}};
 const home=await component(organizer,extraRaidButton330(organizer).custom_id),slot=await click(organizer,home,'Farm');
 const numeric=await submit(organizer,slot,'Configure template…',{minutes:'90',capacity:'2',tank:'0',healer:'1',damage:'1'});
 const limits=await submit(organizer,numeric,'Automatic seat limits…',{rules:'role/healer=2\npriest/holy=1'});
 check('Forever organizer can enable frozen hard seat limits; invalid rules and old control are refused',
   limits.content.includes('priest/holy')&&await held(()=>submit(organizer,limits,'Automatic seat limits…',{rules:'priest/missing=1'}))&&
   await held(()=>submit(organizer,numeric,'Automatic seat limits…',{rules:'OFF'}))&&await held(()=>component(member,extraRaidButton330(member).custom_id)));
 const fields={title:'Native last seat',starts:new Date((Math.floor(Date.now()/1000)+89000)*1000).toISOString().replace('.000Z','Z'),details:'Meet at the raid entrance.'};
 const scheduled=await submit(organizer,limits,'Schedule from template…',fields);
 const id=scheduled.content.split(' · ').at(-1),event={id,revision:1};
 const disabled=await submit(organizer,limits,'Automatic seat limits…',{rules:'OFF'});
 const copy=await submit(organizer,home,'Copy raid setup…',{event:id});
 const setup=await presetQuestionModal338(env,{type:3,guild_id:organizer.guild,data:{component_type:2,custom_id:find(copy,'Schedule with this setup…').custom_id}},organizer);
 const local=setup.data.components.map(r=>r.components[0]);
 check('copy form shows the current time zone and accepts a wall clock',local.find(f=>f.custom_id==='zone')?.value&&local.every(f=>f.label.length<=45));
 const when=new Date(Date.parse(fields.starts)+345*60000).toISOString().slice(0,16).replace('T',' ');
 const copied=await submit(organizer,copy,'Schedule with this setup…',{...fields,starts:when,zone:'Asia/Kathmandu',title:'Copy of native last seat'},'800000000000009336');
 const copiedId=copied.content.split(' · ').at(-1);
 check('a copied setup honors the submitted quarter-hour zone',await db.prepare('SELECT starts_at FROM community_events WHERE id=?').bind(copiedId).first('starts_at')===Math.floor(Date.parse(fields.starts)/60000)*60);
 const snapshots=await db.prepare("SELECT event_id,json_extract(fields,'$[1]') policy FROM community_event_changes WHERE event_id IN(?,?) AND json_extract(fields,'$[0]')='seatPolicy335' ORDER BY event_id").bind(id,copiedId).all();
 check('changing the template leaves the event and its independently scheduled copy on the same archived policy',
   snapshots.results.length===2&&snapshots.results[0].policy===snapshots.results[1].policy&&copy.content.includes('priest/holy')&&!disabled.content.includes('priest/holy'));
 const roster=(a)=>component(a,['r222',a.id,a.deadline,'roster',id,1,1].join(':'));
 const choose=async(a,value)=>component(a,find(await roster(a),'Your signup preference').custom_id,value);
 const finish=async(a,value,view)=>value==='absent'?view:finishApplication417(env,a,view,value);
 const rsvp=async(a,value)=>finish(a,value,await choose(a,value));
 const specPicker=async(a)=>{
   const mine=await component(a,signupButton333(a,event).custom_id),classMenu=find(mine,'Choose the class you plan to play');
   const specs=await component(a,classMenu.custom_id,classMenu.options.find(v=>v.label==='Priest').value);
   return find(specs,'Choose your Priest specialization').custom_id;
 };
 const row=(a)=>db.prepare('SELECT status,decision,decision_revision,decided_by FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(id,a.id).first();
 const actors=[organizer,member];
 const initial=await Promise.all(actors.map(a=>choose(a,'healer')));
 check('no automatic allocation is possible before all required application fields are entered',
   initial.every(v=>find(v,'Choose your class'))&&(await Promise.all(actors.map(row))).every(v=>!v));
 const results=await Promise.all(actors.map((a,i)=>finish(a,'healer',initial[i])));
 const seats=await Promise.all(actors.map(row));
 check('two concurrent Holy Priest applications receive one provisional offer and one durable waiting place',
   seats.filter(x=>x.decision==='accepted'&&x.status==='tentative').length===1&&seats.filter(x=>x.decision==='bench'&&x.status==='tentative').length===1&&
   results.some(v=>v.content.includes('provisional'))&&results.some(v=>v.content.includes('waitlist')), {seats,notices:results.map(v=>v.content)});
 const winner=actors[seats.findIndex(x=>x.decision==='accepted')],waiting=actors[seats.findIndex(x=>x.decision==='bench')];
 const [seatEvent]=await readCalendar219(env,winner,id);
 const editDetail=async(cls,spec)=>{
   const mine=await own333(env,winner,seatEvent);
   return change333(env,winner,seatEvent,winner.deadline,mine.signup_revision,mine.details_revision,{cls,spec});
 };
 const hasPolicy=async()=>!!await db.prepare(`SELECT 1 FROM community_event_signups s WHERE s.event_id=? AND s.discord_id=? AND ${automaticSeatSql335('s')}`).bind(id,winner.id).first();
 const autoButton=find(await roster(winner),'Confirm my seat').custom_id;
 check('a pending automatic offer cannot be reused for a different class',
   !await editDetail('paladin','holy')&&(await own333(env,winner,seatEvent)).class_name==='priest'&&await hasPolicy());
 const automatic=await component(winner,autoButton);
 check('the applicant confirms the automatic offer without disabling future allocation checks',
   automatic.content.includes('seat is confirmed')&&(await row(winner)).status==='yes'&&await hasPolicy()&&(await row(waiting)).status==='tentative');
 for(const spec of ['discipline','holy']){
   const edited=await editDetail('priest',spec),reallocated=await row(winner);
   const fresh=find(await roster(winner),'Confirm my seat')?.custom_id;
   check('switching to '+spec+' after auto approval recalculates the offer and requires a new personal RSVP',
     edited&&reallocated.status==='tentative'&&reallocated.decision==='accepted'&&fresh&&fresh!==autoButton&&
     (await component(winner,autoButton)).content.includes('No confirmation')&&(await row(winner)).status==='tentative'&&
     (await component(winner,fresh)).content.includes('seat is confirmed')&&(await row(winner)).status==='yes'&&await hasPolicy());
 }
 const decision=async(a,who,value)=>{
   const v=await click(a,await roster(a),'Assignments & waitlist'),select=find(v,'Choose a signed-up member');
   const view=await component(a,select.custom_id,who.id),out=find(view,'Set this signup’s officer decision');
   return component(a,out.custom_id,out.options.find(x=>x.value.startsWith(value+':')).value);
 };
 const granted=await decision(organizer,waiting,'accepted');
 const read=await row(waiting);
 const offeredCard=await roster(waiting),firstOffer=find(offeredCard,'Confirm my seat').custom_id;
 const assignments=await click(organizer,await roster(organizer),'Assignments & waitlist');
 const pending=await click(organizer,assignments,'Pending offers (1)');
 check('manual offers need a private confirmation. Organizers see flagged names and deadlines',
    granted.content.includes('Seat offered')&&read.status==='tentative'&&read.decided_by===organizer.id&&
    offeredCard.content.includes('Confirm by <t:')&&firstOffer.length<=100&&pending.embeds[0].description.includes('Follow up ·'));
 check('a different account and an altered signature cannot confirm the offer',
   await held(()=>component(winner,firstOffer))&&await held(()=>component(waiting,firstOffer.slice(0,-3)+(firstOffer.at(-3)==='a'?'b':'a')+firstOffer.slice(-2)))&&
   (await row(waiting)).status==='tentative');
 const originalRevision=(await row(winner)).decision_revision;
 const repeated=await rsvp(winner,'healer');
 await component(winner,await specPicker(winner),'holy');
 const persisted=await row(winner);
 check('an organizer exception for someone else cannot displace an original signup who repeats their unchanged role and specialization',
   repeated.content.includes('confirmed')&&persisted.decision==='accepted'&&persisted.decision_revision===originalRevision);
 await decision(organizer,waiting,'bench');
 await decision(organizer,waiting,'accepted');
 const stale=await component(waiting,firstOffer);
 check('a previous seat button cannot confirm a replacement offer on the same event',
   stale.content.includes('No confirmation')&&(await row(waiting)).status==='tentative'&&find(stale,'Confirm my seat').custom_id!==firstOffer);
 const signed=find(stale,'Confirm my seat').custom_id;
 const confirmed=await component(waiting,signed);
 const replay=await component(waiting,signed);
 check('only the live signed offer confirms the seat, and replay makes no second change',
   confirmed.content.includes('seat is confirmed')&&!find(confirmed,'Confirm my seat')&&replay.content.includes('No confirmation')&&
   (await row(waiting)).status==='yes');
 await decision(organizer,waiting,'bench');
 const retried=await rsvp(waiting,'healer'),heldSeat=await row(waiting);
 check('officers can override a hard spec limit on a remaining seat; repeat member RSVP preserves a human waitlist decision',
   granted.content.includes('Seat offered')&&read.status==='tentative'&&read.decided_by===organizer.id&&
   heldSeat.decision==='bench'&&heldSeat.status==='tentative'&&heldSeat.decided_by===organizer.id&&retried.content.includes('waitlist'));
 const withdrawn=await rsvp(winner,'absent'),left=await row(winner);
 check('withdrawal releases the awarded seat, clears spec, and reports the actual outcome',withdrawn.content.includes('withdrew')&&left.status==='no'&&left.decision===null&&
   !(await db.prepare('SELECT 1 FROM raid_signup_details333 WHERE event_id=? AND discord_id=?').bind(id,winner.id).first()));
 const onePlace=await submit(organizer,disabled,'Configure template…',{minutes:'90',capacity:'1',tank:'0',healer:'1',damage:'0'});
 const capacityOnly=await submit(organizer,onePlace,'Automatic seat limits…',{rules:'CAPACITY ONLY'});
 const single=await submit(organizer,capacityOnly,'Schedule from template…',{...fields,title:'One open place'},'800000000000009337');
 const last=single.content.split(' · ').at(-1);
 const answer=async(a,value)=>finish(a,value,await component(a,['r222',a.id,a.deadline,'rsvp',last,1,1].join(':'),value));
 await Promise.all(actors.map(a=>answer(a,'tank')));
 const singleSeats=await db.prepare('SELECT discord_id,decision,decision_revision FROM community_event_signups WHERE event_id=? ORDER BY discord_id').bind(last).all();
 const full=singleSeats.results.find(v=>v.decision==='accepted'),standby=singleSeats.results.find(v=>v.decision==='bench');
 check('first-come seats honor the overall raid limit when no class or role cap was configured',singleSeats.results.length===2&&!!full&&!!standby);
 const manage=(a)=>component(organizer,['r222',organizer.id,organizer.deadline,'decision',last,1,1,a.discord_id].join(':'),'accepted:'+a.decision_revision);
 const refused=await manage(standby);
 await answer(actors.find(a=>a.id===full.discord_id),'absent');
 const offered=await manage(standby);
 check('the organizer cannot override total capacity; a withdrawing participant frees the seat for the same unchanged waitlisted signup',
   refused.content.includes('No new decision')&&offered.content.includes('Seat offered')&&
   (await db.prepare("SELECT COUNT(*) n FROM community_event_signups WHERE event_id=? AND status='tentative' AND decision='accepted'").bind(last).first()).n===1);
 const webAnswer=async(status)=>{
   const {revision,signupDetailsRevision}=await db.prepare(`SELECT s.revision,coalesce(d.revision,0) signupDetailsRevision FROM community_event_signups s
     LEFT JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id WHERE s.event_id=? AND s.discord_id=?`).bind(id,member.id).first();
   return website.api(website.regularCookie,'/events/rsvp',{eventId:id,eventRevision:1,status,revision,...(status==='yes'?applicationFixture417('tank',{signupDetailsRevision}):{})},'PUT',env);
 };
 const {ref}=await db.prepare('SELECT ref FROM community_refs WHERE discord_id=?').bind(member.id).first();
 const mentioned=async()=>JSON.parse((await db.prepare(`SELECT ${mentionListSql(env)} ids FROM (SELECT ?1 event_id) r`).bind(id).first()).ids).includes(member.id);
 const webDecide=async(choice)=>website.api(website.officerCookie,'/events/decide',{eventId:id,
   entries:[{ref,revision:(await row(member)).decision_revision,decision:choice}]},'POST',env);
 await webAnswer('yes');
 await decision(organizer,member,'accepted');
 await click(member,await roster(member),'Confirm my seat');
 const confirmedCount=(await readCalendar219(env,organizer,id))[0].yes;
 await decision(organizer,member,'bench');
 const opt=await component(member,['r222',member.id,member.deadline,'options',id,1,1].join(':'));
 const mention=opt.components.flatMap(row=>row.components).find(c=>c.type===3&&c.custom_id.split(':')[3]==='mentions');
 check('the reminder selector offers both a channel mention and an opt-out',
   mention?.options.some(v=>v.value.endsWith(':on'))&&mention.options.some(v=>v.value.endsWith(':off')));
 await component(member,mention.custom_id,mention.options.find(v=>v.value.endsWith(':on')).value);
 const benchedCount=(await readCalendar219(env,organizer,id))[0].yes,benchedMention=await mentioned();
 await webDecide('accepted');
 check('a website offer keeps the seat tentative and leaves it outside reminders until explicitly confirmed',
   (await row(member)).status==='tentative'&&!await mentioned());
 await click(member,await roster(member),'Confirm my seat');
 check('personal confirmation restores an attending member after an officer bench and later Discord reminder opt-in, including the real confirmed count and reminder selector',
   (await row(member)).status==='yes'&&confirmedCount===benchedCount+1&&(await readCalendar219(env,organizer,id))[0].yes===confirmedCount&&!benchedMention&&await mentioned());
 await webDecide('bench');
 await rsvp(member,'tentative');
 await decision(organizer,member,'accepted');
 check('Discord acceptance preserves a genuinely tentative RSVP made after the officer waitlisted a previously attending member',
   (await row(member)).status==='tentative'&&(await row(member)).decision==='accepted'&&!await mentioned());
 await webDecide('bench');
 const sig=await db.prepare('SELECT rsvp_starts_at starts,revision FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(id,member.id).first();
 const malformed=[['guildSeatIntent335',sig.starts,sig.revision,'extra'],['guildSeatIntent335',String(sig.starts),sig.revision],
   ['guildSeatIntent335',sig.starts,sig.revision-0.5]];
 const badIds=[];
 for(const fields of malformed){const t=await db.prepare("INSERT INTO community_event_changes(event_id,actor,action,at,fields) VALUES(?,?,'updated',unixepoch(),?) RETURNING id")
   .bind(id,member.id,JSON.stringify(fields)).first();badIds.push(t.id);}
 await webDecide('accepted');
 check('malformed restored attendance records cannot cause a tentative member to count or receive a reminder after an organizer accepts them',
   (await row(member)).status==='tentative'&&!await mentioned());
 for(const change of badIds)await db.prepare('DELETE FROM community_event_changes WHERE id=?').bind(change).run();
 await webDecide('bench');
 await webAnswer('no');
 await webDecide('accepted');
 check('officer acceptance cannot restore a withdrawn RSVP, a confirmed seat or a reminder',
   (await row(member)).status==='no'&&(await row(member)).decision===null&&!await mentioned());
 for(const choice of ['bench','declined']){
   await rsvp(member,'healer');
   if(choice==='bench')await decision(organizer,member,choice);
   else{
    const revision=(await row(member)).decision_revision;
    const made=await website.api(website.officerCookie,'/events/decide',{eventId:id,entries:[{ref,revision,decision:choice}]},'POST',env);
    check('website organizer sets a current decision through the normal decision endpoint',made.status===200&&(await row(member)).decision==='declined');
   }
   if(choice==='bench')await webAnswer('no');else await rsvp(member,'absent');
   const gone=await row(member);
   // A second withdrawal cannot clear a real officer hold or create another copy.
   await rsvp(member,'absent');
   const withheld=await db.prepare("SELECT COUNT(*) n FROM community_event_changes WHERE event_id=? AND actor=? AND json_extract(fields,'$[0]')='guildSeatHold335'").bind(id,member.id).first();
   const privateData=await db.prepare('SELECT 1 FROM raid_signup_details333 WHERE event_id=? AND discord_id=?').bind(id,member.id).first();
   if(choice==='bench')await rsvp(member,'tank');else await webAnswer('yes');
   const returned=await row(member);
   check('an officer '+choice+' survives withdrawal and rejoin across website and Discord while the vacated signup and private detail clear',
     gone.status==='no'&&gone.decision===null&&!privateData&&withheld.n===1&&returned.status==='tentative'&&returned.decision===choice,{gone,returned,withheld});
 }
 await db.prepare('UPDATE community_events SET starts_at=unixepoch()-86400,ends_at=unixepoch()-81000 WHERE id=?').bind(id).run();
 const archive=await submit(organizer,home,'Copy raid setup…',{event:id});
 check('a retained past raid keeps its original seat template when an organizer inspects the archive',
   archive.content.includes('priest/holy')&&archive.content.includes('role/healer')&&archive.content.includes('empty signups'));
}
