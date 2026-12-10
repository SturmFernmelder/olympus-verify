import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {ASMONGOLD_ID,OLYMPUS_FOREVER_ID} from '../src/forever-discord';
import {advanceSeries336,seriesDue336} from '../src/raid-series336';
import {advanceTeamSeries338} from '../src/raid-team-series338';

export async function checkTeamSeries338(env,check,manager,invitee,event){
 const db=env.DB,at=Math.floor(Date.now()/1000),local=n=>new Date((at+86400*n)*1000).toISOString().slice(0,16);
 const controls=v=>v.components.flatMap(r=>r.components);
 const button=(v,name)=>controls(v).find(b=>b.label===name);
 const click=async(a,custom_id,guild_id=OLYMPUS_FOREVER_ID)=>{
   const r=await raidHub222(env,a,{type:3,guild_id,data:{custom_id,component_type:2}});assertGuildAnswer219(r);return r;
 };
 const send=async(a,b,fields)=>{
   const form=raidModal222({type:3,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id:b.custom_id,component_type:2}},a);
   const r=await raidHub222(env,a,{type:5,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id:form.data.custom_id,
     components:form.data.components.map(row=>({type:1,components:[{type:4,custom_id:row.components[0].custom_id,value:fields[row.components[0].custom_id]}]}))}});
   assertGuildAnswer219(r);return r;
 };
 const card=(a,e)=>click(a,['r222',a.id,a.deadline,'t330','event',e,0,1].join(':'));
 const refused=async f=>{try{await f();return false;}catch{return true;}};
 const read=()=>db.prepare("SELECT key,value,updated_at at FROM site_settings WHERE key GLOB 'team-series338:*'").first();
 const start=await card(manager,event),mine=await card(invitee,event),control=button(start,'Recurring team series').custom_id;
 const view=await click(manager,control),keybutton=button(view,'Start private series…');
 check('private recurrence controls appear only for an independently confirmed team manager and protect the approved venue',
   !button(mine,'Recurring team series')&&!!keybutton&&await refused(()=>click(invitee,control.replace(manager.id,invitee.id)))&&
   await refused(()=>click(manager,control,ASMONGOLD_ID)));
 const fields={start:local(12),zone:'UTC',weeks:'1'};
 const enabled=await send(manager,keybutton,fields),raw=await read(),state=JSON.parse(raw.value);
 const again=await refused(()=>send(manager,keybutton,fields));
 check('only one signed authorization is enrolled and a managed finite batch cannot be duplicated by replay',
   enabled.content.includes('every week')&&again&&state.rev===1&&await seriesDue336(env)&&
   !raw.value.includes(manager.id)&&!raw.value.includes(invitee.id)&&!raw.value.includes('flasks'));
 const materialize=await Promise.all([advanceTeamSeries338(env,raw),advanceTeamSeries338(env,raw)]);
 const published=await read(),next=JSON.parse(published.value).anchor;
 const e=await db.prepare(`SELECT e.title,e.details,e.publication_closed,e.reminder_closed,x.title privateTitle,x.group_mask,x.preparation,x.assembly_minutes,
    (SELECT COUNT(*) FROM raid_team_invites316 WHERE event_id=e.id) n,(SELECT COUNT(*) FROM community_event_signups WHERE event_id=e.id) responses
    FROM community_events e JOIN raid_team_events316 x ON x.event_id=e.id WHERE e.id=?`).bind(next).first();
 check('concurrent schedulers create one closed private occurrence with fresh current invitations, identical subgroup/preparation and no inferred RSVP',
    materialize.filter(x=>x==='created').length===1&&next!==event&&e.title==='Team raid'&&e.details===''&&e.publication_closed===1&&e.reminder_closed===1&&
    e.privateTitle.includes('Test')&&e.preparation.includes('flasks')&&e.group_mask===5&&e.assembly_minutes===15&&e.n===1&&e.responses===0);
 const inv=await db.prepare('SELECT seat_id FROM raid_team_invites316 WHERE event_id=?').bind(next).first();
 check('only the invited subgroup can see the newly staged date and manager-only controls stay withheld from invitees',
   inv.seat_id==='calendar-seat-member'&&!button(await card(invitee,next),'Recurring team series'));
 const team=await db.prepare('SELECT team_id FROM raid_team_events316 WHERE event_id=?').bind(event).first('team_id');
 const collision='other-team-raid338'.padEnd(22,'x'),collisionTime=Date.parse(JSON.parse(published.value).wall+':00Z')/1000;
 await db.batch([db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
    VALUES(?1,'team316:'||?1,'Team raid','',?2,90,?2+5400,?3,unixepoch(),unixepoch(),?2+2592000)`).bind(collision,collisionTime,manager.id),
   db.prepare(`INSERT INTO raid_team_events316(event_id,team_id,series_id,occurrence,request_hash,title,timezone,group_mask,assembly_minutes,preparation,charter_revision,loot,expectations)
    SELECT ?1,team_id,?1,0,'different','Independent raid',timezone,group_mask,assembly_minutes,'',charter_revision,loot,expectations FROM raid_team_events316 WHERE event_id=?2`).bind(collision,next)]);
 const retry=()=>db.prepare("UPDATE site_settings SET value=json_set(value,'$.check',unixepoch()) WHERE key=?").bind(raw.key);
 for(const mask of [5,0,1,3]){
   await db.batch([db.prepare('UPDATE raid_team_events316 SET group_mask=? WHERE event_id=?').bind(mask,collision),retry()]);
   const overlap=await advanceSeries336(env);
   check('a booked team raid blocks the same time when invitation groups intersect, mask '+mask,
     overlap==='held'&&JSON.parse((await read()).value).anchor===next&&
     Number(await db.prepare("SELECT count(*) FROM raid_team_events316 x JOIN community_events e ON e.id=x.event_id WHERE x.team_id=? AND e.starts_at=?").bind(team,collisionTime).first('count(*)'))===1);
 }
 await db.batch([db.prepare('UPDATE raid_team_events316 SET group_mask=2 WHERE event_id=?').bind(collision),retry()]);
 await db.prepare("UPDATE raid_team_seats316 SET state='withdrawn' WHERE team_id=? AND discord_id=?").bind(team,manager.id).run();
 const stopped=await advanceSeries336(env);
 await db.prepare("UPDATE raid_team_seats316 SET state='primary' WHERE team_id=? AND discord_id=?").bind(team,manager.id).run();
 check('revoked team managerial authority prevents a second private event despite the original signed enrollment',
    stopped==='held'&&JSON.parse((await read()).value).anchor===next);
 await db.batch([
   db.prepare('UPDATE raid_team_seats316 SET group_number=2 WHERE team_id=? AND discord_id=?').bind(team,invitee.id),
   db.prepare('UPDATE raid_team_seats316 SET group_number=3 WHERE team_id=? AND discord_id=?').bind(team,manager.id),
   db.prepare("UPDATE site_settings SET value=json_set(value,'$.check',unixepoch()) WHERE key=?").bind(raw.key)]);
 const second=await advanceSeries336(env),following=JSON.parse((await read()).value).anchor;
 check('disjoint groups can hold their separate raids at the same start',
   second==='created'&&Number(await db.prepare("SELECT count(*) FROM raid_team_events316 x JOIN community_events e ON e.id=x.event_id WHERE x.team_id=? AND e.starts_at=?").bind(team,collisionTime).first('count(*)'))===2);
 const newInvite=await db.prepare('SELECT seat_id FROM raid_team_invites316 WHERE event_id=?').bind(following).first();
 const oldInvite=await db.prepare('SELECT seat_id FROM raid_team_invites316 WHERE event_id=?').bind(next).first();
 check('a subgroup transfer changes only future private invitations and does not copy a previous participant or RSVP',
   second==='created'&&following!==next&&newInvite.seat_id==='calendar-seat-leader'&&oldInvite.seat_id==='calendar-seat-member'&&
   !await db.prepare('SELECT 1 FROM community_event_signups WHERE event_id=?').bind(following).first());
 await db.batch([db.prepare('UPDATE raid_team_seats316 SET group_number=1 WHERE team_id=? AND discord_id=?').bind(team,invitee.id),
   db.prepare('UPDATE raid_team_seats316 SET group_number=2 WHERE team_id=? AND discord_id=?').bind(team,manager.id)]);
 const restored=await click(manager,button(await card(manager,next),'Recurring team series').custom_id);
 const change=button(restored,'Change future dates…'),prior=(await read()).value,far=local(83);
 const boundary=Date.parse(far+'Z')/1000-20*86400;
 // Change from an older, longer-lived occurrence. The scheduler relies on `following`.
 await db.batch([db.prepare('UPDATE community_events SET retain_until=? WHERE id=?').bind(boundary+90*86400,next),
   db.prepare('UPDATE community_events SET retain_until=? WHERE id=?').bind(boundary,following)]);
 const refusedBoundary=await refused(()=>send(manager,change,{start:far,zone:'UTC',weeks:'2'}));
 check('editing via an older occurrence refuses staging on the current private anchor’s retention boundary and leaves its schedule intact',
   refusedBoundary&&(await read()).value===prior&&await advanceSeries336(env)==='idle');
 const valid=await send(manager,change,{start:local(20),zone:'UTC',weeks:'1'}),staged=await advanceSeries336(env),third=JSON.parse((await read()).value).anchor;
 check('a reachable replacement date still stages normally and preserves private subgroup invitations',
   valid.content.includes('every week')&&staged==='created'&&third!==following&&!!await db.prepare('SELECT 1 FROM raid_team_invites316 WHERE event_id=?').bind(third).first());
 const fresh=await click(manager,button(await card(manager,next),'Recurring team series').custom_id);
 const after=await send(manager,button(fresh,'Change future dates…'),{start:local(35),zone:'America/Chicago',weeks:'2'});
 const final=await send(manager,button(after,'Stop future dates…'),{confirm:'STOP'});
 check('a current team manager can move the future schedule to a new zone and stop it while retaining existing invitations',
   after.content.includes('every two weeks')&&final.content.includes('stopped')&&!await read()&&
   !!await db.prepare('SELECT 1 FROM raid_team_invites316 WHERE event_id=?').bind(next).first());
 await db.prepare('DELETE FROM community_events WHERE id IN(?,?,?,?)').bind(next,following,collision,third).run();
 await db.prepare("DELETE FROM community_event_changes WHERE event_id=? AND json_extract(fields,'$[0]') IN('teamSeriesMember338','seriesEnrollment336')").bind(event).run();
}
