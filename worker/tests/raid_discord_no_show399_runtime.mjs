// Runs inside .398's Workerd fixture with two real, separately recorded marks.
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {captureGuildActor219,guildCalendarRolesNow219} from '../src/guild-command-authority219';
import {prepareAppointmentPublication} from '../src/site-appointed-identities';
import {raidAssignmentChoices307} from '../src/guild-roster-decisions307';
import {DISCORD_BOT_OWNER_225 as owner} from '../src/discord-command-owner225';

export async function checkDiscordNoShow399({env,check,o,r,id,event}) {
  const db=env.DB,date=id(49),at=Math.floor(Date.now()/1000);
  const sql=(q,...args)=>db.prepare(q).bind(...args);
  const current=()=>sql('SELECT * FROM community_event_signups WHERE event_id=?',date).first();
  const grant=(target,on)=>sql(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
    VALUES(?1,'updated',?2,unixepoch(),?3)`,target,o.id,JSON.stringify(['raidAssistant373',on]));
  const button=(actor,action)=>['r222',actor.id,actor.deadline,action,date,1,1].join(':');
  const open=async(actor,custom_id,value,local=env)=>{
    const result=await raidHub222(local,actor,{type:3,guild_id:actor.guild,member:{user:{id:actor.id}},
      data:{custom_id,component_type:value?3:2,...(value?{values:[value]}:{})}});
    assertGuildAnswer219(result);
    return result;
  };
  const picker=view=>view.components.flatMap(row=>row.components).find(c=>c.type===3);
  const warned=view=>JSON.stringify(view).includes('recorded no-shows');
  async function practiceCheck() {
    // Use the local provider's ordinary two-guild member replies. Only
    // membership + the pinned installation and owner can open the preview.
    const local={...env,SITE_ADMINS:owner,DISCORD_BOT_TOKEN:'synthetic-schedule370-officer'};
    const who={guild_id:o.guild,application_id:local.DISCORD_APP_ID,member:{user:{id:owner}}};
    const command={...who,type:2,data:{name:'raid',options:[{type:1,name:'hub'}]}};
    const actor=await captureGuildActor219(local,command,at,at);
    const channel_id='800000000000000400';
    const use=async (key,value,flags=64)=>{
      const result=await raidHub222(local,actor,{...who,type:3,channel_id,message:{id:'800000000000000401',channel_id,flags},
        data:{custom_id:key,component_type:3,values:[value]}});
      assertGuildAnswer219(result);
      return result;
    };
    const controls=async () => JSON.stringify((await db.batch([
      db.prepare('SELECT * FROM community_events ORDER BY id'),
      db.prepare('SELECT * FROM community_event_signups ORDER BY event_id,discord_id'),
      db.prepare('SELECT * FROM community_event_attendance ORDER BY event_id,discord_id'),
      db.prepare('SELECT * FROM community_event_changes ORDER BY rowid'),
    ])).map(q=>q.results));
    const before=await controls(), hub=await raidHub222(local,actor,command);
    assertGuildAnswer219(hub);
    const choice=picker(hub);
    check('the private owner menu has an isolated practice option outside the event IDs',
      choice.options[0].label.includes('PRACTICE') && choice.options[0].value==='practice' &&
      !JSON.stringify(await raidHub222(env,o,{...command,member:{user:{id:o.id}}})).includes('PRACTICE'));
    const sample=await use(choice.custom_id,'practice');
    const review=await use(picker(sample).custom_id,'sample');
    check('the owner sees the same two-miss assignment warning in a clearly labeled practice raid',
      [sample,review].every(v=>v.content.includes('PRACTICE') && !JSON.stringify(v).includes(':decision:')) &&
      picker(sample).options[0].label==='Fernmelder' && picker(sample).options[0].description.includes('2 recorded no-shows') &&
      review.content.includes('2 recorded no-shows') && picker(review).disabled && !picker(review).options.some(v=>v.value.includes('accepted')));
    const held=async work=>{try{await work();return false;}catch{return true;}};
    check('the preview refuses public messages, another organizer, arbitrary subjects and even a forged disabled menu selection',
      await held(()=>use(choice.custom_id,'practice',0)) && await held(()=>open(o,picker(sample).custom_id,'sample')) &&
      await held(()=>use(picker(sample).custom_id,r.id)) && await held(()=>use(picker(review).custom_id,'accepted:0')) &&
      await controls()===before);
  }
  try {
    await practiceCheck();
    await db.batch([event(49,20,{at:at+7200}),sql(`INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at)
      SELECT id,?2,'tentative','bench',starts_at,unixepoch() FROM community_events WHERE id=?1`,date,r.id)]);
    const before=await current();
    const all=await open(o,button(o,'assign')), waiting=await open(o,button(o,'waitlist'));
    const review=await open(o,picker(waiting).custom_id,r.id);
    check('private Discord choices and the individual offer show two marks without deciding a seat',
      [all,waiting].every(page=>picker(page).options.some(x=>x.value===r.id&&x.description.includes('2 recorded no-shows'))) &&
      review.content.includes('2 recorded no-shows') && picker(review).options.some(x=>x.value==='accepted:0') &&
      !JSON.stringify(review).includes(id(20)) && JSON.stringify(await current())===JSON.stringify(before));
    // A published War Head can decide seats without an officer role. A
    // display-only appointment must never retain access to that history.
    const plain={...env,SITE_ADMINS:'',COMMUNITY_ORGANIZERS:''};
    const actor=await captureGuildActor219(plain,{type:2,data:{name:'raid'},guild_id:o.guild,member:{user:{id:o.id}}},at,at);
    const limited={...plain,ROLE_OFFICER:'1552077551839617104'};
    const officer=await captureGuildActor219(limited,{type:2,data:{name:'raid'},guild_id:o.guild,member:{user:{id:o.id}}},at,at);
    const original=await db.prepare("SELECT value,updated_at,updated_by FROM site_settings WHERE key='appointed'").first();
    const office={office_94:'<@'+actor.id+'>'};
    const publication=await prepareAppointmentPublication(plain,office);
    if(!publication.ok)throw Error('War Head fixture '+publication.status);
    try {
      await sql("INSERT OR REPLACE INTO site_settings(key,value,updated_at) VALUES('appointed',?,unixepoch())",JSON.stringify(publication.stored)).run();
      const roles=await guildCalendarRolesNow219(plain,actor.id,actor.guild);
      const choices=await open(actor,button(actor,'assign'),undefined,plain);
      const selected=await open(actor,picker(choices).custom_id,r.id,plain);
      check('a published War Head without an officer role sees repeat warnings before deciding a seat',
        !roles.officer && !roles.council && warned(choices) && warned(selected) && JSON.stringify(await current())===JSON.stringify(before));
      // The officer owns this upcoming raid and only one of the two past
      // raids. A current War Head appointment adds the second past raid.
      const dualRoles=await guildCalendarRolesNow219(limited,officer.id,officer.guild);
      const both=await open(officer,button(officer,'assign'),undefined,limited);
      check('a War Head who also holds an officer role retains cross-raid history on their own date',
        dualRoles.officer && !dualRoles.council && picker(both).options.some(x=>x.value===r.id&&x.description.includes('2 recorded no-shows')));
      await sql("UPDATE site_settings SET value=? WHERE key='appointed'",JSON.stringify(office)).run();
      const reduced=await open(officer,picker(both).custom_id,r.id,limited);
      check('losing the appointment preserves officer seat review but hides the out-of-scope history',
        !warned(reduced) && picker(reduced).options.some(x=>x.value==='accepted:0') && JSON.stringify(await current())===JSON.stringify(before));
      const noOffice=await raidAssignmentChoices307(plain,actor,{id:date,revision:1,status:'scheduled',starts_at:at+7200},actor.deadline,1);
      check('an unsigned appointment cannot reopen private Discord assignments',noOffice.length===0);
    } finally {
      if(original)await sql("INSERT OR REPLACE INTO site_settings(key,value,updated_at,updated_by) VALUES('appointed',?,?,?)",
        original.value,original.updated_at,original.updated_by).run();
      else await db.prepare("DELETE FROM site_settings WHERE key='appointed'").run();
    }
    const ownOnly=await open(officer,button(officer,'assign'),undefined,limited);
    check('Discord hides a single in-scope mark and keeps other raiders’ history off member rosters',
      picker(ownOnly).options.some(x=>x.value===r.id) && !warned(ownOnly) && !warned(await open(r,button(r,'roster'))));
    await db.batch([sql('UPDATE community_events SET created_by=? WHERE id=?',r.id,date),grant(date,1),grant(id(21),1)]);
    const assigned=await open(officer,button(officer,'assign'),undefined,limited);
    await grant(id(21),0).run();
    check('Discord rechecks cohost permission on the past date even before the seat decision',
      warned(assigned) && !warned(await open(officer,picker(assigned).custom_id,r.id,limited)));
    await sql("UPDATE community_event_signups SET status='no' WHERE event_id=?",date).run();
    check('withdrawal hides the Discord warning on a fresh selection',
      !warned(await open(o,picker(all).custom_id,r.id)));
    await db.batch([sql("UPDATE community_event_signups SET status='yes' WHERE event_id=?",date),
      sql("UPDATE community_events SET op_id='community370:'||id WHERE id=?",date)]);
    check('ordinary event assignments do not share raid history',!warned(await open(o,button(o,'assign'))));
  } finally {
    await db.batch([
      sql(`DELETE FROM community_event_changes WHERE event_id IN (?,?) AND actor=? AND json_extract(fields,'$[0]')='raidAssistant373'`,date,id(21),o.id),
      sql('DELETE FROM community_event_signups WHERE event_id=?',date),sql('DELETE FROM community_events WHERE id=?',date),
    ]);
  }
}
