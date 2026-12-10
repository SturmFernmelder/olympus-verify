import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {OLYMPUS_FOREVER_ID} from '../src/forever-discord';

export async function checkTeamSeats335(env,check,api,memberCookie,leadCookie,m,l,team,form,plannerOnly=false){
 const db=env.DB,t=team.split('/')[2],ids=[];
 const ctl=(a,action,ref,rev=1)=>['r222',a.id,a.deadline,'t330',action,ref.length===36?ref.replace(/-/g,''):ref,rev.toString(36),1].join(':');
 const parts=view=>(view.components??[]).flatMap(row=>row.components);
 const click=async(a,custom)=>{const view=await raidHub222(env,a,{type:3,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id:custom,component_type:2}});assertGuildAnswer219(view);return view;};
 const modal=async(a,control,values,id)=>{
   const display=raidModal222({type:3,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id:control,component_type:2}},a);
   if(!display?.data?.components)throw Error('Private team form missing: '+control);
   const view=await raidHub222(env,a,{type:5,id,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id:display.data.custom_id,
     components:display.data.components.map(r=>({type:1,components:[{type:4,custom_id:r.components[0].custom_id,value:values[r.components[0].custom_id]??''}]}))}});
   assertGuildAnswer219(view);return view;
 };
 const schedule=(cookie,op,slot,rules,capacity=2)=>api(cookie,team,{...form,opId:op.repeat(22),groups:[],capacity,occurrences:1,seatSlot:slot,seatRules:rules});
 const own=async(cookie,event)=>(await api(cookie,team+'?eventId='+event)).data.events[0];
 const resp=(cookie,id,rev,answer,extra={})=>api(cookie,team,{action:'rsvp',eventId:id,revision:1,rsvpRevision:rev,answer,...extra});
 if(plannerOnly){
   const scheduled=await schedule(leadCookie,'j','farm','capacity only',2),event=scheduled.data.eventIds?.[0];
   if(!event)throw Error('Private planner fixture occurrence was not created.');
   try{
     const [member,lead]=await Promise.all([resp(memberCookie,event,0,'confirmed',{playerClass:'priest',spec:'holy'}),resp(leadCookie,event,0,'late',{playerClass:'priest',spec:'holy'})]);
     if(member.status!==200||lead.status!==200)throw Error('Private planner fixture invitations were not admitted.');
     const [memberDetail,leaderDetail]=await Promise.all([memberCookie,leadCookie].map(c=>api(c,team+'?eventId='+event)));
     const one=memberDetail.data.roster,leadOwn=leaderDetail.data.roster.find(row=>row.ownSeat===1),other=leaderDetail.data.roster.find(row=>row.ownSeat===0);
     check('private website RSVP readback binds the intended answer and declared preferences to the current occurrence and subject, omitting another invitee’s class/spec/role even for the charter manager',
       one.length===1&&one[0].ownSeat===1&&one[0].ownClass==='priest'&&one[0].ownSpec==='holy'&&one[0].ownRequestedAnswer==='confirmed'&&
       leadOwn?.ownClass==='priest'&&leadOwn?.ownRequestedAnswer==='late'&&other?.ownClass===null&&other?.ownSpec===null&&other?.ownRaidRole===null&&other?.ownRequestedAnswer===null);
   }finally{
     await db.batch([db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(event),db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(event),db.prepare('DELETE FROM community_events WHERE id=?').bind(event)]);
   }
   return;
 }
 const first=await click(l,ctl(l,'calendar',t)),memberView=await click(m,ctl(m,'calendar',t));
 const create=parts(first).find(c=>c.label==='Schedule with seat limits…');
 check('current private charter manager gets a native team seat-template form; a guild-wide officer with no team delegation does not',
   !!create&&!parts(memberView).some(c=>c.label==='Schedule with seat limits…')&&(await schedule(memberCookie,'v','farm','capacity only')).status===409);
 const missing=await schedule(leadCookie,'w','pickup','reuse');
 check('a team cannot adopt a similarly named public template or a slot it has never used',missing.status===400&&/no retained template/.test(missing.data.message));
 const snow='800000000000298651',series=snow.padStart(22,'i');
 const made=await modal(l,create.custom_id,{title:'Team comp fixture',start:form.localStart,timing:'90; 2; all; 2; 0',slot:'farm',rules:'role/tank=1, priest/holy=1'},snow);
 let rows=(await db.prepare('SELECT event_id id FROM raid_team_events316 WHERE team_id=? AND series_id=? ORDER BY occurrence').bind(t,series).all()).results;
 if(rows.length!==2)throw Error('Private team series: '+JSON.stringify(made));
 const [event,second]=rows.map(r=>r.id);ids.push(event,second);
 const detail=await click(m,ctl(m,'event',event)),choose=parts(detail).find(c=>c.label==='Confirm with class/spec…');
 check('signed native team scheduling freezes one private composition per occurrence and shows each invitee its rules',
   !!choose&&detail.embeds[0].fields.some(f=>f.name==='Automatic seats'&&f.value.includes('farm v1'))&&(await own(leadCookie,second)).seatPolicy===(await own(memberCookie,event)).seatPolicy);
 const [a,b]=await Promise.all([modal(m,choose.custom_id,{class:'priest',spec:'holy'},'800000000000298652'),resp(leadCookie,event,0,'late',{playerClass:'priest',spec:'holy'})]);
 const [mr,lr]=await Promise.all([own(memberCookie,event),own(leadCookie,event)]);
 const benched=mr.answer==='waitlisted'?memberCookie:leadCookie,winner=mr.answer==='waitlisted'?leadCookie:memberCookie;
 check('concurrent native and website team answers for the final restricted slot produce one confirmation and one visible waitlisted response',
   b.status===200&&[mr.answer,lr.answer].filter(k=>k==='waitlisted').length===1&&[mr.answer,lr.answer].some(k=>k==='late'||k==='confirmed')&&
   (a.content.includes('waitlist')||a.content.includes('confirmed')));
 check('a prior accepted private seat survives a temporarily hidden invitation', (await (async()=>{
   const winnerId=winner===memberCookie?m.id:l.id;
   await db.prepare("UPDATE raid_team_seats316 SET state='waitlisted' WHERE team_id=? AND discord_id=?").bind(t,winnerId).run();
   try{return (await resp(benched,event,1,'confirmed',{playerClass:'priest',spec:'holy'})).data.answer==='waitlisted';}
   finally{await db.prepare("UPDATE raid_team_seats316 SET state='primary' WHERE team_id=? AND discord_id=?").bind(t,winnerId).run();}
 })()));
 const invalid=await resp(benched,event,2,'confirmed',{playerClass:'mage',spec:'holy'});
 const free=await resp(winner,event,1,'unavailable');
 const filled=await resp(benched,event,2,'confirmed',{playerClass:'priest',spec:'holy'});
 check('a withdrawal frees a private seat and erases its declared preferences; invalid specializations leave the prior answer intact',
   invalid.status===400&&free.status===200&&filled.data.answer==='confirmed'&&
   !(await db.prepare('SELECT 1 FROM raid_signup_details333 WHERE event_id=? AND discord_id=?').bind(event,winner===memberCookie?m.id:l.id).first()));
 const old=(await own(memberCookie,event)).seatPolicy;
 const reuse=await schedule(leadCookie,'x','farm','reuse');const revid=reuse.data.eventIds?.[0];
 const update=await schedule(leadCookie,'y','farm','priest=0, role/tank=2');const upid=update.data.eventIds?.[0];
 if(!revid||!upid)throw Error('Private versioning '+JSON.stringify([reuse,update]));
 ids.push(revid,upid);
 const deniedClass=await resp(memberCookie,upid,0,'confirmed',{playerClass:'priest',spec:'holy'});
 const allowedClass=await resp(memberCookie,upid,1,'confirmed',{playerClass:'mage',spec:'frost'});
 check('team limits are versioned within the same charter, reusable later, frozen for older events, and enforced from member-declared class/spec',
   (await own(memberCookie,revid)).seatPolicy===old&&(await own(memberCookie,event)).seatPolicy===old&&
   JSON.parse((await own(memberCookie,upid)).seatPolicy).version===2&&deniedClass.data.answer==='waitlisted'&&allowedClass.data.answer==='confirmed');
 const withheld=await api(memberCookie,'/event?id='+event);
 check('private team policies and declarations stay outside the guild-wide event lookup',withheld.status===404&&!JSON.stringify(withheld.data).includes('farm'));
 const limited=await schedule(leadCookie,'z','progression','priest=0',1),managed=limited.data.eventIds[0];ids.push(managed);
 const fill=(cookie,rev)=>resp(cookie,managed,rev,'confirmed',{playerClass:'priest',spec:'holy'});
 await Promise.all([fill(memberCookie,0),fill(leadCookie,0)]);
 const choices=async who=>parts(await click(who,ctl(who,'invites',managed))).find(p=>p.placeholder==='Confirm a waitlisted signup');
 const menu=await choices(l),regular=await choices(m),invited=(await api(leadCookie,team+'?eventId='+managed)).data.roster;
 const select=async(control,opt)=>{const view=await raidHub222(env,l,{type:3,guild_id:OLYMPUS_FOREVER_ID,data:{component_type:3,custom_id:control.custom_id,values:[opt.value]}});assertGuildAnswer219(view);return view;};
 const mine=(await api(memberCookie,team+'?eventId='+managed)).data.roster[0];
 const target=menu.options.find(o=>o.value.startsWith(mine.seatId+':')),placed=await select(menu,target);
 const remaining=await choices(l);
 const attempt=async()=>{try{await select(remaining,remaining.options[0]);return false;}catch{return true;}};
 check('only a current manager can override the private class limit for a consenting invitee, while the total capacity still holds',!regular&&invited.length===2&&
   placed.content.includes('confirmed seat')&&(await own(memberCookie,managed)).answer==='confirmed'&&await attempt());
 await db.prepare('UPDATE community_event_signups SET decided_by=NULL WHERE event_id=? AND discord_id=?').bind(managed,m.id).run();
 check('a confirmed private team exception survives moderator anonymization and another RSVP', (await fill(memberCookie,1)).data.answer==='confirmed');
 const bench=parts(await click(l,ctl(l,'invites',managed))).find(p=>p.placeholder==='Move a confirmed signup to waitlist');
 await select(bench,bench.options[0]);
 await db.prepare('UPDATE community_event_signups SET decided_by=NULL WHERE event_id=? AND discord_id=?').bind(managed,m.id).run();
 const recheck=await resp(memberCookie,managed,2,'confirmed',{playerClass:'mage',spec:'frost'});
 const after=await choices(l),staleChoice=after.options.find(o=>o.value.startsWith(mine.seatId+':'));
 await resp(memberCookie,managed,3,'unavailable');
 let stale=false;try{await select(after,staleChoice);}catch{stale=true;}
 check('a manual waitlist survives a new self-check and anonymization; withdrawing invalidates old selections and never creates attendance',recheck.data.answer==='waitlisted'&&
   stale&&(await own(memberCookie,managed)).answer==='unavailable'&&!(await db.prepare('SELECT 1 FROM community_event_attendance WHERE event_id=?').bind(managed).first()));
 const released=await db.prepare('SELECT status,decision,raid_role FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(managed,m.id).first();
 const prefs=await db.prepare('SELECT 1 FROM raid_signup_details333 WHERE event_id=? AND discord_id=?').bind(managed,m.id).first();
 const returned=await resp(memberCookie,managed,4,'confirmed',{playerClass:'mage',spec:'frost'});
 const updated=await choices(l),override=updated.options.find(o=>o.value.startsWith(mine.seatId+':'));
 await select(updated,override);
 check('withdrawal removes the seat, role and class, returning stays on the same organizer waitlist, and a new manager decision can lift it',
   released.status==='no'&&released.decision===null&&released.raid_role===null&&!prefs&&returned.data.answer==='waitlisted'&&(await own(memberCookie,managed)).answer==='confirmed');
 for(const id of ids){
   await db.batch([db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(id),db.prepare('DELETE FROM community_events WHERE id=?').bind(id)]);
 }
}
