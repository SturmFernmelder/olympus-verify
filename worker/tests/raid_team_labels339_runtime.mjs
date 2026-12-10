import {raidHub222,attendanceModal339} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {captureGuildActor219} from '../src/guild-command-authority219';
import {OLYMPUS_FOREVER_ID,ASMONGOLD_ID} from '../src/forever-discord';
import {raidExportButton331} from '../src/raid-exports331';

export async function checkTeamLabels339(env,check,api,managerCookie,memberCookie,manager,member,team,form){
  const db=env.DB,now=Math.floor(Date.now()/1000);
  const made=await api(managerCookie,team,{...form,groups:[],occurrences:1,opId:'TeamLabels339Fixture'.padEnd(22,'z')});
  if(made.status!==201)throw Error('Private label fixture creation '+JSON.stringify(made));
  const id=made.data.eventIds[0],read=(cookie,local)=>api(cookie,team+'?eventId='+id,null,'GET',local);
  const components=view=>view.components.flatMap(row=>row.components);
  const control=(actor,action,revision)=>['r222',actor.id,actor.deadline,'t330',action,id,revision.toString(36),'1'].join(':');
  const packet=(custom_id,value)=>({type:3,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id,component_type:value?3:2,...(value?{values:[value]}:{})}});
  const click=async(a,c,value)=>{const view=await raidHub222(env,a,packet(c,value));assertGuildAnswer219(view);return view;};
  const invitations=(a,rev)=>click(a,control(a,'invites',rev));
  const refusal=async fn=>{try{await fn();return false;}catch{return true;}};
  const editButton=v=>components(v).find(c=>c.label==='Edit attendance labels…');
  const submit=(a,modal,value)=>raidHub222(env,a,{type:5,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id:modal.data.custom_id,
    components:[{type:1,components:[{type:4,custom_id:'labels',value}]}]}});
  try {
    await db.prepare('UPDATE community_events SET starts_at=?1,ends_at=?1+duration_min*60 WHERE id=?2').bind(now-60,id).run();
    const view=await invitations(manager,1),initial=packet(editButton(view).custom_id);
    const first=await attendanceModal339(env,initial,manager);
    check('private charter label modal honors its manager, exact Forever venue, original revision and current feature',
      first.data.components[0].components[0].value.split('\n').length===6&&
      await refusal(()=>attendanceModal339(env,initial,member))&&await refusal(()=>attendanceModal339(env,packet(control(member,'edittags',1)),member))&&
      await refusal(()=>attendanceModal339(env,{...initial,guild_id:ASMONGOLD_ID},manager))&&
      (await api(managerCookie,team,{action:'attendanceLabels',eventId:id,revision:1,labels:'late=Forged'})).status===404&&
      await refusal(()=>submit(manager,first,'late=@everyone'))&&await refusal(()=>submit(manager,first,'absent=Present')));
    const canary='Managers only canary',labels='late=Second pull\nleft_early=Partial run\nunknown='+canary;
    const saved=await submit(manager,first,labels);assertGuildAnswer219(saved);
    const edit=editButton(saved),form2=await attendanceModal339(env,packet(edit.custom_id),manager);
    const foreign=await read(memberCookie),nativePrivate=await invitations(member,2);
    check('manager receives all six current labels while an invited guild officer receives only their own row and never any unused custom labels',
      form2.data.components[0].components[0].value.includes('unknown='+canary)&&!JSON.stringify(foreign.data).includes(canary)&&
      !Object.hasOwn(foreign.data.events[0],'attendanceLabels')&&!Object.hasOwn(foreign.data.events[0],'attendanceMutable')&&
      foreign.data.roster.length===1&&foreign.data.roster[0].seatId==='calendar-seat-member'&&
      !JSON.stringify(nativePrivate).includes(canary)&&!editButton(nativePrivate)&&await refusal(()=>submit(manager,first,'late=Stale')));
    const menu=components(saved).find(c=>c.placeholder==='Record attendance on this page');
    check('a manager can select six outcomes with the displayed charter labels',menu.options.length===6&&menu.options.find(o=>o.value==='late').label==='Second pull');
    const choose=async state=>{
      const next=await click(manager,menu.custom_id,state),seats=components(next).find(c=>c.type===3);
      const option=seats.options.find(o=>o.value.startsWith('calendar-seat-member:'));
      return {id:seats.custom_id,value:option.value};
    };
    const late=await choose('late');
    check('replaying a private attendance selection in another Discord server cannot record it',
      await refusal(()=>raidHub222(env,manager,{...packet(late.id,late.value),guild_id:ASMONGOLD_ID})));
    const note=await click(manager,late.id,late.value);
    const l=await read(memberCookie),row=l.data.roster[0];
    const result=()=>db.prepare('SELECT state,reason_code,source,recorded_by,revision FROM community_event_attendance WHERE event_id=? AND discord_id=?').bind(id,member.id).first();
    const native=await result(),memberInv=await invitations(member,2);
    check('observed private late arrival stores officer present plus original reason, maps the member’s own row and rejects stale seat revisions and settings edits',
      native.state==='present'&&native.reason_code==='late'&&native.source==='officer'&&native.recorded_by===manager.id&&row.attendance==='present'&&
      row.attendanceReason==='late'&&row.attendanceLabel==='Second pull'&&note.content.includes('Second pull')&&JSON.stringify(memberInv).includes('Second pull')&&
      !JSON.stringify(l.data).includes(canary)&&await refusal(()=>click(manager,late.id,late.value))&&await refusal(()=>submit(manager,form2,'late=After the observation')));
    const exp=await click(manager,raidExportButton331(manager,'team',id).custom_id),getCsv=components(exp).find(c=>c.label==='Export attendance (.csv)');
    const csv=await click(manager,getCsv.custom_id);
    check('private charter attendance CSV includes only authorized labels and outcome with no account identifiers or unused configured labels',
      csv.content.includes('"present","late","Second pull"')&&!csv.content.includes(member.id)&&!csv.content.includes(canary)&&
      await refusal(()=>click(member,raidExportButton331(member,'team',id).custom_id)));
    const early=await choose('left_early');await click(manager,early.id,early.value);
    const earlyRow=(await read(memberCookie)).data.roster[0],earlyD1=await result();
    const excused=await choose('excused');await click(manager,excused.id,excused.value);
    const changed=(await read(memberCookie)).data.roster[0],corrected=await result();
    check('a manager can record left early as present and correct to excused without carrying the prior reason',
      earlyD1.state==='present'&&earlyD1.reason_code==='left_early'&&earlyRow.attendanceLabel==='Partial run'&&changed.attendance==='excused'&&
      changed.attendanceReason===null&&changed.attendanceLabel==='Excused'&&corrected.reason_code===null&&corrected.revision===3);
    const source={...env};delete source.FOREVER_RAID_CHANNEL_ID;
    const oldActor=await captureGuildActor219(source,{type:2,data:{name:'raid'},guild_id:source.GUILD_ID,member:{user:{id:manager.id}}},now,now);
    const previous=async(custom,value,guild=source.GUILD_ID)=>{
      const view=await raidHub222(source,oldActor,{...packet(custom,value),guild_id:guild});assertGuildAnswer219(view);return view;
    };
    const oldInv=await previous(control(oldActor,'invites',2)),oldMenu=components(oldInv).find(c=>c.placeholder==='Record attendance on this page');
    const oldSeatMenu=components(await previous(oldMenu.custom_id,'present')).find(c=>c.type===3);
    const oldTarget=oldSeatMenu.options.find(o=>o.value.startsWith('calendar-seat-leader:'));
    const oldHold=await refusal(()=>previous(oldMenu.custom_id,'late'))&&await refusal(()=>previous(oldSeatMenu.custom_id,oldTarget.value,OLYMPUS_FOREVER_ID));
    await previous(oldSeatMenu.custom_id,oldTarget.value);
    const oldMark=await db.prepare('SELECT state,reason_code FROM community_event_attendance WHERE event_id=? AND discord_id=?').bind(id,manager.id).first();
    check('legacy single-server attendance keeps its four original plain outcomes and a working signed observation; foreign venues and new Forever-only reasons stay closed',
      oldMenu.options.map(o=>o.value).join(',')==='present,absent,excused,unknown'&&oldMenu.options.every(o=>o.label===o.value)&&
      !editButton(oldInv)&&!JSON.stringify(oldInv).includes(canary)&&oldHold&&oldMark.state==='present'&&oldMark.reason_code===null);
    const off=await read(managerCookie,{...env,COMMUNITY_FEATURES:'events'});
    const save={action:'attendance',eventId:id,revision:2,seatId:'calendar-seat-member',state:'late',attendanceRevision:3};
    check('guild-level officers need current private charter delegation to change another invitation or their own observed outcome',
      (await api(memberCookie,team,save)).status===409&&(await result()).revision===3);
    await db.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?,'updated',?,unixepoch(),?)").bind(id,manager.id,JSON.stringify(['attendance219','locked','L'.repeat(22)])).run();
    check('a frozen observation or disabled attendance blocks writes and the disabled roster excludes prior attendance and settings',
      (await api(managerCookie,team,save)).status===409&&(await api(memberCookie,team,save)).status===409&&off.status===200&&off.data.attendanceEnabled===false&&
      off.data.roster.every(r=>!Object.hasOwn(r,'attendanceReason')&&!Object.hasOwn(r,'attendanceLabel'))&&!Object.hasOwn(off.data.events[0],'attendanceLabels'));
    await db.batch([db.prepare("DELETE FROM community_event_changes WHERE event_id=? AND json_extract(fields,'$[0]')='attendance219'").bind(id),
      db.prepare("DELETE FROM raid_team_invites316 WHERE event_id=? AND seat_id='calendar-seat-member'").bind(id)]);
    check('losing the original private occurrence invitation blocks further observations and suppresses the former invitee’s attendance view',
      (await api(managerCookie,team,save)).status===409&&(await read(memberCookie)).status===404&&(await result()).revision===3);
  } finally {
    await db.batch([db.prepare('DELETE FROM community_event_attendance WHERE event_id=?').bind(id),db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(id),db.prepare('DELETE FROM community_events WHERE id=?').bind(id)]);
  }
}
