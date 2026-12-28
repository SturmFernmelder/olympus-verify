import {finishApplication417} from './raid_applications417_runtime.mjs';
import {OLYMPUS_FOREVER_ID} from '../src/forever-discord';
import {createCalendar219,readCalendar219} from '../src/guild-calendar219';
import {writeRaidPoints339,pointWallet339} from '../src/raid-points339';
import {decideRaidSignup307} from '../src/guild-roster-decisions307';
import {raidExportButton331} from '../src/raid-exports331';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {raidHub222,raidModal222,attendanceModal339} from '../src/raid-hub222';
import {readAttendanceLabels339} from '../src/raid-attendance-label-data339';

export async function checkAttendanceLabels339(env,check,officer,member){
 const base={guild_id:OLYMPUS_FOREVER_ID},db=env.DB,now=Math.floor(Date.now()/1000);
 const event=await createCalendar219(env,officer,{title:'Attendance labels fixture',starts:new Date((now+3600)*1000).toISOString().replace('.000Z','Z'),minutes:90});
 const controls=answer=>answer.components.flatMap(row=>row.components);
 const click=async(a,id,value,componentType=3)=>{
  const response=await raidHub222(env,a,{...base,type:3,data:{custom_id:id,component_type:value?componentType:2,...(value?{values:[value]}:{})}});
  assertGuildAnswer219(response);
  return response;
 };
 const current=async(a,action)=>{
  const [row]=await readCalendar219(env,a,event.id);
  return click(a,['r222',a.id,a.deadline,action,row.id,row.revision,1].join(':'));
 };
 const button=(view,label)=>controls(view).find(c=>c.label===label)?.custom_id;
 const submit=async(a,view,labels)=>{
  const id=button(view,'Edit attendance labels…'),modal=raidModal222({...base,type:3,data:{custom_id:id,component_type:2}},a);
  const answer=await raidHub222(env,a,{...base,type:5,data:{custom_id:modal.data.custom_id,components:[{type:1,components:[{type:4,custom_id:'labels',value:labels}]}]}});
  assertGuildAnswer219(answer);
  return answer;
 };
 const refused=async f=>{try{await f();return false;}catch{return true;}};
 const first=await current(officer,'attend');
 check('ordinary attendees cannot open protected attendance settings; unsafe and duplicate labels are refused',
  await refused(()=>current(member,'attend'))&&await refused(()=>submit(officer,first,'late=@everyone'))&&await refused(()=>submit(officer,first,'absent=Present'))&&
  readAttendanceLabels339(JSON.stringify(['attendanceTags339',event.starts_at,['x']]))===null);
 const damaged=await db.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?1,'updated',?2,unixepoch(),?3)")
  .bind(event.id,officer.id,JSON.stringify(['attendanceTags339',event.starts_at,['s'.repeat(4096)]])).run();
 const bounded=(await readCalendar219(env,officer,event.id))[0].attendance_labels;
 check('an oversized imported attendance record is withheld inside D1 before the native view can display it',bounded==='invalid'&&await refused(()=>current(officer,'attend')));
 await db.prepare('DELETE FROM community_event_changes WHERE event_id=? AND id=?').bind(event.id,damaged.meta.last_row_id).run();
 const setup=await submit(officer,first,'present=À l’heure\nlate=Second pull');
 const opened={...base,type:3,data:{custom_id:button(setup,'Edit attendance labels…'),component_type:2}};
 const preset=await attendanceModal339(env,opened,officer);
 check('the native officer form preloads current labels; another subject cannot reuse that edit control',
  preset.data.components[0].components[0].style===2&&preset.data.components[0].components[0].value.includes('present=À l’heure')&&
  preset.data.components[0].components[0].value.includes('late=Second pull')&&await refused(()=>attendanceModal339(env,opened,member)));
 const sliced=await submit(officer,setup,'left_early=Partial run');
 const read=async()=> (await readCalendar219(env,officer,event.id))[0];
 check('partial organizer edits preserve previously customized outcomes and stale dialogs cannot replace the current choices',
  (await read()).attendance_labels.includes('À l’heure')&&(await read()).attendance_labels.includes('Second pull')&&await refused(()=>submit(officer,first,'unknown=Missing')));
 const reset=await submit(officer,sliced,'');
 check('a deliberate blank edit restores the six defaults',readAttendanceLabels339((await read()).attendance_labels).join('|')==='Present|Late|Left early|Absent|Excused|Unknown');
 const signup=await current(member,'event');
 await finishApplication417(env,member,await click(member,controls(signup).find(c=>c.placeholder==='Your signup preference').custom_id,'tank'));
 // Accept a real native signup while signups are open. Advance this fixture's dates together so its accepted seat still belongs to this occurrence.
 const beforeStart=await read();
 const signupRow=await db.prepare('SELECT decision_revision FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(event.id,member.id).first();
 if(!await decideRaidSignup307(env,officer,beforeStart,officer.deadline,member.id,signupRow.decision_revision,'accepted'))throw Error('Fixture seat was not accepted');
 await submit(officer,reset,'present=Only this date');
 await db.prepare('UPDATE community_events SET starts_at=?2,ends_at=?2+duration_min*60,revision=revision+1 WHERE id=?1').bind(event.id,now-180).run();
 await db.prepare('UPDATE community_event_signups SET rsvp_starts_at=? WHERE event_id=? AND discord_id=?').bind(now-180,event.id,member.id).run();
 check('changing the occurrence start detaches its former attendance labels',(await read()).attendance_labels===null);
 const setting=await submit(officer,await current(officer,'attend'),'late=Second pull\nleft_early=Partial run');
 const person=await click(officer,controls(setting).find(c=>c.type===5).custom_id,member.id,5);
 const options=controls(person).find(c=>c.placeholder==='Observed attendance');
 check('the officer records with six named choices retaining their original outcome values',
  options.options.length===6&&options.options.find(v=>v.value==='late').label==='Second pull'&&options.options.find(v=>v.value==='left_early').label==='Partial run');
 const saved=await click(officer,options.custom_id,'late');
 const attendance=()=>db.prepare('SELECT state,reason_code FROM community_event_attendance WHERE event_id=? AND discord_id=?').bind(event.id,member.id).first();
 const firstRecord=await attendance(),personal=await current(member,'event'),others=await current(officer,'event');
 check('a late participant keeps present standing and the original reason; only their own card displays the observed label',
  firstRecord.state==='present'&&firstRecord.reason_code==='late'&&saved.content.includes('Second pull')&&personal.embeds[0].description.includes('Your recorded attendance: Second pull')&&!others.embeds[0].description.includes('Your recorded attendance'));
 const balance=(await pointWallet339(env,member,member.deadline)).balance;
 const award=await writeRaidPoints339(env,officer,event.id,(await read()).revision,officer.deadline,'award',member.id,0,7);
 const replay=await writeRaidPoints339(env,officer,event.id,(await read()).revision,officer.deadline,'award',member.id,0,7);
 check('an accepted attendee recorded as late can receive one attendance award even with a custom display name',
  award.applied&&!replay.applied&&(await pointWallet339(env,member,member.deadline)).balance===balance+7);
 const exported=await click(officer,raidExportButton331(officer,'guild',event.id).custom_id),csv=await click(officer,button(exported,'Export attendance (.csv)'));
 const myRoster=await current(member,'roster');
 check('the signed organizer CSV keeps the canonical state and records its reason and display label; the participant sees their own label in the roster',
  csv.content.includes('"present","late","Second pull"')&&!csv.content.includes(member.id)&&myRoster.embeds[0].description.includes('Second pull')&&
  await refused(()=>click(member,raidExportButton331(member,'guild',event.id).custom_id)));
 await db.prepare('UPDATE community_event_attendance SET recorded_at=? WHERE event_id=? AND discord_id=?').bind(now-3600,event.id,member.id).run();
 const oldMember=await current(member,'event'),oldRoster=await current(member,'roster');
 const oldCsv=await click(officer,button(exported,'Export attendance (.csv)'));
 check('a prior occurrence’s observation cannot label the member, the guild roster or the downloaded attendance for the current date',
  !oldMember.embeds[0].description.includes('Your recorded attendance')&&!oldRoster.embeds[0].description.includes('Second pull')&&
  oldCsv.content.includes('"unrecorded","unrecorded","unrecorded"')&&!oldCsv.content.includes('Second pull'));
 await db.prepare('UPDATE community_event_attendance SET recorded_at=unixepoch() WHERE event_id=? AND discord_id=?').bind(event.id,member.id).run();
 await click(officer,options.custom_id,'left_early');
 const early=await attendance();
 await click(officer,options.custom_id,'excused');
 const corrected=await attendance();
 check('an observed early departure counts as present and changing it to excused clears the former reason',
  early.state==='present'&&early.reason_code==='left_early'&&corrected.state==='excused'&&corrected.reason_code===null);
 await db.prepare('DELETE FROM community_event_attendance WHERE event_id=? AND discord_id=?').bind(event.id,member.id).run();
 const frozen=await current(officer,'attend'),lateEdit=await submit(officer,setting,'late=Changed');
 check('once attendance was observed clearing the row cannot reopen labels; an older signed form cannot retroactively rename them',
  !button(frozen,'Edit attendance labels…')&&lateEdit.content.includes('Nothing changed')&&(await read()).attendance_labels.includes('Second pull'));
 await click(officer,options.custom_id,'late');
 await db.prepare("UPDATE community_event_changes SET actor=NULL,fields='[]' WHERE event_id=? AND actor=? AND json_extract(fields,'$[0]')='attendanceTags339'").bind(event.id,officer.id).run();
 const afterErasure=await click(officer,button(exported,'Export attendance (.csv)'));
 check('an existing organizer export control reads the current labels after author erasure and keeps the member’s canonical state',
  afterErasure.content.includes('"present","late","Late"')&&!afterErasure.content.includes('Second pull'));
 await db.prepare('DELETE FROM raid_points339 WHERE event_id=?').bind(event.id).run();
 await db.prepare('DELETE FROM community_events WHERE id=?').bind(event.id).run();
}
