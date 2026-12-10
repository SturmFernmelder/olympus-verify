import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {questionModal338} from '../src/raid-signup-questions338';
import {advanceTeamSeries338,setTeamSeries338} from '../src/raid-team-series338';
import {OLYMPUS_FOREVER_ID} from '../src/forever-discord';

export async function checkTeamQuestions338(env,check,member,leader,teamRoute,start){
 const id=teamRoute.split('/')[2],db=env.DB,token='800000000000338777',occurrence=token.padStart(22,'i');
 const ctl=(a,action,v,rev)=>['r222',a.id,a.deadline,'t330',action,v.replaceAll('-',''),rev.toString(36),1].join(':');
 const surface=(custom_id,component_type=2)=>({type:3,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id,component_type}});
 const dispatch=async(a,i)=>{const view=await raidHub222(env,a,i);assertGuildAnswer219(view);return view;};
 const all=r=>(r.components??[]).flatMap(row=>row.components);
 const button=(r,title)=>all(r).find(c=>c.label===title);
 const submit=(form,values)=>({type:5,id:token,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id:form.data.custom_id,components:form.data.components.map(r=>({
   type:1,components:[{type:4,custom_id:r.components[0].custom_id,value:values[r.components[0].custom_id]??''}]}))}});
 const held=async f=>{try{await f();return false;}catch{return true;}};
 const teamRevision=await db.prepare('SELECT revision FROM raid_teams316 WHERE id=?').bind(id).first('revision');
 const menu=await dispatch(leader,surface(ctl(leader,'calendar',id,teamRevision)));
 const add=button(menu,'Schedule with signup form…'),schedule=raidModal222(surface(add.custom_id),leader);
 await dispatch(leader,submit(schedule,{title:'Private signup form fixture',start,timing:'90;2;all;4;0',questions:'Which consumable?',icons:'confirmed=✅'}));
 const rows=(await db.prepare('SELECT event_id FROM raid_team_events316 WHERE team_id=? AND series_id=? ORDER BY occurrence').bind(id,occurrence).all()).results;
 check('a team manager can publish two private occurrences with a frozen optional survey and team RSVP icons',rows.length===2);
 const [event,later]=rows.map(r=>r.event_id);
 const card=(a,e)=>dispatch(a,surface(['r222',a.id,a.deadline,'t330','event',e,0,1].join(':')));
 const v=await card(member,event),laterCard=await card(member,later);
 const select=all(v).find(c=>c.placeholder==='Your team raid RSVP'),yes=select.options.find(c=>c.label==='confirmed');
 const question=button(v,'Optional signup questions');
 check('the real team RSVP selector resolves the requested icon; pre-RSVP, an invitee sees the question control and no staff responses',
   yes.emoji.name==='✅'&&!!button(laterCard,'Optional signup questions')&&!button(v,'Private signup responses')&&
   (await dispatch(member,surface(question.custom_id))).content.includes('Choose an attending'));
 await dispatch(member,{...surface(select.custom_id,3),data:{custom_id:select.custom_id,component_type:3,values:[yes.value]}});
 const hub=await dispatch(member,surface(question.custom_id)),edit=button(hub,'Edit my answers…');
 const modal=await questionModal338(env,surface(edit.custom_id),member);
 check('native private team modal reads the actual frozen question and defaults to an empty voluntary answer',
   modal.type===9&&modal.data.components[0].components[0].label==='Which consumable?'&&!modal.data.components[0].components[0].required);
 const answer='Synthetic private answer';const filled=submit(modal,{q0:answer});
 await dispatch(member,filled);
 const officer=await card(leader,event),staff=button(officer,'Private signup responses').custom_id;
 check('the authorized charter manager can read this one invited member’s answer and another occurrence receives no answer',
   JSON.stringify(await dispatch(leader,surface(staff))).includes(answer)&&
   !JSON.stringify(await dispatch(leader,surface(button(await card(leader,later),'Private signup responses').custom_id))).includes(answer));
 const wall=new Date(Date.now()+12*86400000).toISOString().slice(0,16);
 await setTeamSeries338(env,leader,event,1,0,{wall,zone:'UTC',weeks:1});
 const enrolled=await db.prepare("SELECT key,value,updated_at at FROM site_settings WHERE key GLOB 'team-series338:*' AND json_extract(value,'$.anchor')=?").bind(event).first();
 const created=await advanceTeamSeries338(env,enrolled);
 const future=await db.prepare("SELECT json_extract(value,'$.anchor') a FROM site_settings WHERE key=?").bind(enrolled.key).first('a');
 check('ongoing private team recurrence carries the original questions and icons without copying any participant answer or RSVP',
   created==='created'&&future!==event&&!!button(await card(member,future),'Optional signup questions')&&
   !await db.prepare('SELECT 1 FROM raid_signup_answers338 WHERE event_id=?').bind(future).first()&&
   !await db.prepare('SELECT 1 FROM community_event_signups WHERE event_id=?').bind(future).first()&&
   all(await card(member,future)).find(c=>c.placeholder==='Your team raid RSVP').options.find(o=>o.label==='confirmed').emoji.name==='✅');
 await setTeamSeries338(env,leader,future,1,1,null);
 const forged=staff.replace(leader.id,member.id);
 check('a current invitee cannot view other team answers; a public-form control cannot open a private occurrence',
   await held(()=>dispatch(member,surface(forged)))&&await held(()=>dispatch(member,surface(question.custom_id.replace(':ft338:',':f338:')))));
 const seat=await db.prepare('SELECT id FROM raid_team_seats316 WHERE team_id=? AND discord_id=?').bind(id,member.id).first('id');
 await db.prepare("UPDATE raid_team_seats316 SET state='withdrawn' WHERE id=?").bind(seat).run();
 check('revoking the original invitation excludes its answer from manager reads and prevents stale member modal replay',
   !JSON.stringify(await dispatch(leader,surface(staff))).includes(answer)&&await held(()=>dispatch(member,filled)));
 await db.prepare("UPDATE raid_team_seats316 SET state='primary' WHERE id=?").bind(seat).run();
 const clear=button(await dispatch(member,surface(question.custom_id)),'Clear my answers');
 await dispatch(member,surface(clear.custom_id));
 check('clearing private answers invalidates an earlier modal and does not affect the member’s attending RSVP',
   (await dispatch(member,filled)).content.includes('changed')&&
   !await db.prepare('SELECT 1 FROM raid_signup_answers338 WHERE event_id=?').bind(event).first()&&
   !!await db.prepare("SELECT 1 FROM community_event_signups WHERE event_id=? AND discord_id=? AND status='yes'").bind(event,member.id).first());
 for(const e of [event,later,future])await db.batch([db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(e),
   db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(e),db.prepare('DELETE FROM community_events WHERE id=?').bind(e)]);
}
