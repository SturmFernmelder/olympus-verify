import {rsvpFixture417} from './raid_applications417_runtime.mjs';
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {readCalendar219,createCalendar219,attendanceCalendar219,rsvpCalendar219} from '../src/guild-calendar219';
import {assistant373} from '../src/raid-assistants373';
import {raidAssignmentChoices307,decideRaidSignup307,retainedRaidOrganizer331} from '../src/guild-roster-decisions307';
import {setGuildSignupDeadline332} from '../src/raid-event-edit330';
import {saveAttendanceLabels339} from '../src/raid-attendance-labels339';

export async function checkDiscordAssistants373(env,check,owner,assistant) {
  const db=env.DB,at=Math.floor(Date.now()/1000);
  const date=(title,delay)=>createCalendar219(env,owner,{title,starts:new Date((at+delay)*1000).toISOString(),minutes:90,capacity:10});
  const first=await date('Assistant fixture',3600),other=await date('Other raid fixture',7200);
  const assign=on=>db.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?1,'updated',?2,unixepoch(),?3)")
    .bind(first.id,assistant.id,JSON.stringify(['raidAssistant373',on])).run();
  const current=async()=> (await readCalendar219(env,assistant,first.id))[0];
  const can=async event=>{
    const custom_id=['r222',assistant.id,assistant.deadline,'event',event.id,event.revision,1].join(':');
    const card=await raidHub222(env,assistant,{type:3,guild_id:assistant.guild,data:{component_type:2,custom_id}});
    assertGuildAnswer219(card);
    const buttons=card.components.flatMap(row=>row.components);
    const tools=buttons.find(c=>c.label==='Organizer tools');
    if(tools){
      const options=await raidHub222(env,assistant,{type:3,guild_id:assistant.guild,data:{component_type:2,custom_id:tools.custom_id}});
      assertGuildAnswer219(options);
      buttons.push(...options.components.flatMap(row=>row.components));
    }
    return label=>buttons.some(c=>c.label===label);
  };
  const decide=(e,rev,decision,until=assistant.deadline)=>decideRaidSignup307(env,assistant,e,until,owner.id,rev,decision);
  try {
    await rsvpFixture417(env,owner,first.id,first.revision,'healer');
    await rsvpFixture417(env,owner,other.id,other.revision,'healer');
    await assign(1);
    const granted=await can(first),denied=await can(other);
    check('Discord assistant controls belong only to the assigned raid and grant no global manager or export access',
      granted('Organizer tools')&&!denied('Organizer tools')&&
      granted('Assignments & waitlist')&&granted('Record attendance')&&granted('Edit event…')&&granted('Announcement')&&
      !granted('One reminder…')&&!denied('Assignments & waitlist')&&!denied('Record attendance')&&
      !await retainedRaidOrganizer331(env,assistant,first,6)&&!await decide(other,0,'accepted')&&
      !await assistant373({...env,DISCORD_BOT_TOKEN:['synthetic','schedule370','pending'].join('-')},assistant.id,first.id));
    check('Discord assistant decisions preserve deadline, staff attribution and revision checks',
      !await decide(first,0,'bench',at-1)&&await decide(first,0,'bench')&&
      (await raidAssignmentChoices307(env,assistant,first,assistant.deadline,1,undefined,true))[0]?.discord_id===owner.id&&
      !await decide(first,0,'accepted')&&await decide(first,1,'accepted')&&
      !!await db.prepare("SELECT 1 FROM community_event_signups WHERE event_id=? AND discord_id=? AND decided_by=? AND decision='accepted'")
        .bind(first.id,owner.id,assistant.id).first());
    await assign(0);
    check('revocation denies previously opened controls and protects both signup and event',
      !await decide(first,2,'bench')&&!await setGuildSignupDeadline332(env,assistant,first,assistant.deadline,'15')&&
      !(await can(first))('Assignments & waitlist'));
    await assign(1);
    check('assistant can edit the assigned deadline and attendance labels only',
      !await setGuildSignupDeadline332(env,assistant,other,assistant.deadline,'15')&&
      await setGuildSignupDeadline332(env,assistant,first,assistant.deadline,'15')&&
      await saveAttendanceLabels339(env,assistant,await current(),assistant.deadline,'late=Second pull'));
    await db.prepare('UPDATE community_events SET starts_at=unixepoch()-60,ends_at=unixepoch()+5340 WHERE id=?').bind(first.id).run();
    const started=await current();
    check('attendance after the start records the actual assistant and respects the lock',
      await attendanceCalendar219(env,assistant,first.id,'record',owner.id,'present',started)&&
      !!await db.prepare('SELECT 1 FROM community_event_attendance WHERE event_id=? AND discord_id=? AND recorded_by=?').bind(first.id,owner.id,assistant.id).first()&&
      await attendanceCalendar219(env,assistant,first.id,'lock',undefined,undefined,started)&&
      !await attendanceCalendar219(env,assistant,first.id,'record',owner.id,'absent',started));
  } finally {
    await db.batch(['community_event_attendance','community_event_signups','community_event_changes','community_events']
      .map(t=>db.prepare('DELETE FROM '+t+' WHERE '+(t==='community_events'?'id':'event_id')+' IN (?,?)').bind(first.id,other.id)));
  }
}
