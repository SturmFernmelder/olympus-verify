import {applicationFixture417} from './raid_applications417_runtime.mjs';
import {OLYMPUS_FOREVER_ID} from '../src/forever-discord';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {scheduledCutoff341,cutoffSql332} from '../src/raid-signup-deadline332';

// Run against the real local Worker, its own sessions and the shared D1 RSVP writer.
export async function checkSignupPause341(env,check,api,officerCookie,regularCookie,o,m){
 const db=env.DB,id='signupPause341'.padEnd(22,'z'),at=Math.floor(Date.now()/1000),start=at+7200;
 await db.prepare(`INSERT INTO community_events(id,op_id,title,starts_at,duration_min,capacity,ends_at,created_by,created_at,updated_at,retain_until)
  VALUES(?1,?1,'Pause signup fixture',?2,60,10,?2+3600,?3,?4,?4,?2+86400)`).bind(id,start,o.id,at).run();
 const path='/raid-planning',get=async(cookie)=>api(cookie,path+'?view=signup&event='+id,null,'GET',env);
 const save=(cookie,viewer,action,revision,extra={})=>api(cookie,path,{event:id,viewer,action,revision,...extra},'POST',env);
 const rsvp=async(status,revision)=>api(regularCookie,'/events/rsvp',{eventId:id,status,revision,...(status==='yes'?{...applicationFixture417('healer'),eventRevision:(await get(regularCookie)).data.revision}:{})},'PUT',env);
 const click=async(a,custom_id,choice)=>{
   const res=await raidHub222(env,a,{type:3,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id,component_type:choice?3:2,...(choice?{values:[choice]}:{})}});
   assertGuildAnswer219(res);return res;
 };
 const card=async(a,revision)=>{
   const view=await click(a,['r222',a.id,a.deadline,'event',id,revision,1].join(':'));
   const menu=control(view,'Organizer tools');
   return menu?click(a,menu):view;
 };
 const control=(p,label)=>p.components.flatMap(row=>row.components).find(c=>c.label===label)?.custom_id;
 const deadlineView=(await get(officerCookie)).data,regular=(await get(regularCookie)).data;
 const write=(action,revision,extra)=>save(officerCookie,deadlineView.viewer,action,revision,extra);
 const lead=await write('deadline',1,{minutes:30});
 const before=await rsvp('yes',0);
 const open=await card(o,2),close=control(open,'Close signups now'),member=await card(m,2);
 check('only the Forever guild organizer sees immediate close controls on the hub and site',
   lead.status===200&&before.status===200&&!!close&&!control(member,'Close signups now')&&deadlineView.canChangeWindow&&!regular.canChangeWindow);
 const forged=await save(regularCookie,regular.viewer,'closeSignup',2);
 const denied=await click(m,close.replace(o.id,m.id));
 const closed=await click(o,close),reopen=control(closed,'Reopen signups'),web=(await get(officerCookie)).data;
 check('Discord close preserves the original automatic cutoff and blocks a non-organizer on both surfaces',
    forged.status===409&&!control(denied,'Reopen signups')&&!!reopen&&web.signupPaused&&!web.signupOpen&&web.signupDeadline===start-1800&&
    web.revision===3&&web.signupCutoff>=at&&web.signupCutoff<web.signupDeadline);
 const plan=await click(o,control(closed,'Composition & history')),copy=control(plan,'Copy raid setup');
 const publicPlan=await click(m,control(await card(m,3),'Composition & history'));
 const preview=await click(o,copy);
 const modal=raidModal222({type:3,guild_id:OLYMPUS_FOREVER_ID,data:{component_type:2,custom_id:control(preview,'Schedule with this setup…')}},o);
 let forbidden=false;try{await click(m,copy.replace(o.id,m.id));}catch{forbidden=true;}
 check('a current organizer previews a guild setup directly from its event into a blank private form',
   forbidden&&!control(publicPlan,'Copy raid setup')&&modal.type===9&&modal.data.components.length===3&&
   modal.data.components.every(row=>!row.components[0].value)&&!preview.content.includes(m.id));
 const draft={title:'A new raid',starts:new Date((start+86400)*1000).toISOString().replace('.000Z','Z'),details:'Meet at the entrance.'};
 const submit=()=>raidHub222(env,o,{id:'800000000000000341',type:5,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id:modal.data.custom_id,
   components:Object.entries(draft).map(([custom_id,value])=>({type:1,components:[{type:4,custom_id,value}]}))}});
 const made=await submit(),replayed=await submit(),copyId=made.content.split(' · ').at(-1);
 const blank=await db.prepare(`SELECT e.starts_at,${cutoffSql332()} cutoff,
   (SELECT COUNT(*) FROM community_event_signups WHERE event_id=e.id) signups,
   (SELECT COUNT(*) FROM community_event_attendance WHERE event_id=e.id) attendance,
   (SELECT COUNT(*) FROM community_event_deliveries WHERE event_id=e.id) notices,
   (SELECT COUNT(*) FROM community_event_reminders WHERE event_id=e.id) reminders
   FROM community_events e WHERE e.id=?1`).bind(copyId).first();
 check('copy is replay-safe and discards source signups, attendance, pause, deadline, notices and reminders',
   made.content===replayed.content&&copyId!==id&&blank.cutoff===blank.starts_at&&blank.signups===0&&blank.attendance===0&&blank.notices===0&&blank.reminders===0);
 const blocked=await rsvp('tentative',1),discord=await click(m,['r222',m.id,m.deadline,'rsvp',id,3,1].join(':'),'tank');
 const previous=await db.prepare('SELECT status,revision FROM community_event_signups WHERE event_id=?1 AND discord_id=?2').bind(id,m.id).first();
 check('paused event rejects changed preferences without touching the prior RSVP and still permits withdrawal',
   blocked.status===409&&blocked.data.error==='signup_deadline_passed'&&discord.content.includes('Signups have closed')&&
   previous.status==='yes'&&previous.revision===1&&(await rsvp('no',1)).status===200);
 const stale=await write('reopenSignup',2),duplicate=await write('closeSignup',3),again=await write('reopenSignup',3);
 const live=(await get(regularCookie)).data;
 let stalePreview=false,staleForm=false;
 try{await click(o,copy);}catch(e){stalePreview=String(e).includes('source event changed');}
 try{await submit();}catch(e){staleForm=String(e).includes('source event changed');}
 check('source revisions protect both the direct copy preview and the original scheduling form',stalePreview&&staleForm);
 let refused=false;try{await click(o,reopen);}catch(e){refused=String(e).includes('event changed');}
 check('web reopen restores the original deadline and invalidates stale Discord controls without duplicate writes',
   stale.status===409&&duplicate.status===409&&again.status===200&&refused&&live.revision===4&&!live.signupPaused&&live.signupOpen&&
   live.signupCutoff===start-1800&&(await rsvp('yes',2)).status===200);
 const races=await Promise.all([write('closeSignup',4),write('closeSignup',4)]);
 const after=await card(o,5),opened=await click(o,control(after,'Reopen signups'));
 check('competing close requests commit once and Discord can reopen a website closure',
   races.map(r=>r.status).sort().join(',')==='200,409'&&!!control(opened,'Close signups now')&&(await get(officerCookie)).data.revision===6);
 await write('closeSignup',6);
 const policy=await db.prepare(`SELECT ${cutoffSql332()} effective, ${scheduledCutoff341()} configured FROM community_events e WHERE e.id=?1`).bind(id).first();
 const edit=await write('deadline',7,{minutes:180}),held=(await get(officerCookie)).data;
 check('manual pause survives a deadline edit and neither surface offers reopening after the automatic cutoff',
   policy.configured===start-1800&&policy.effective<policy.configured&&edit.status===200&&held.signupPaused&&!held.canChangeWindow&&
   !control(await card(o,8),'Reopen signups')&&(await write('reopenSignup',8)).status===409);
 await write('deadline',8,{minutes:0});
 await db.prepare("UPDATE community_events SET status='cancelled' WHERE id=?1").bind(id).run();
 const cancelled=await write('reopenSignup',9);
 await db.prepare("UPDATE community_events SET status='scheduled',starts_at=?2,ends_at=?2+3600 WHERE id=?1").bind(id,at-1).run();
 check('cancelled or already started raids cannot be reopened',cancelled.status===409&&(await write('reopenSignup',9)).status===409);
}
