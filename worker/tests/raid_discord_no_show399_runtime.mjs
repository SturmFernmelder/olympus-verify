// Runs inside .398's Workerd fixture with two real, separately recorded marks.
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {captureGuildActor219} from '../src/guild-command-authority219';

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
  try {
    await db.batch([event(49,20,{at:at+7200}),sql(`INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at)
      SELECT id,?2,'tentative','bench',starts_at,unixepoch() FROM community_events WHERE id=?1`,date,r.id)]);
    const before=await current();
    const all=await open(o,button(o,'assign')), waiting=await open(o,button(o,'waitlist'));
    const review=await open(o,picker(waiting).custom_id,r.id);
    check('private Discord choices and the individual offer show two marks without deciding a seat',
      [all,waiting].every(page=>picker(page).options.some(x=>x.value===r.id&&x.description.includes('2 recorded no-shows'))) &&
      review.content.includes('2 recorded no-shows') && picker(review).options.some(x=>x.value==='accepted:0') &&
      !JSON.stringify(review).includes(id(20)) && JSON.stringify(await current())===JSON.stringify(before));
    const limited={...env,SITE_ADMINS:'',COMMUNITY_ORGANIZERS:'',ROLE_OFFICER:'1552077551839617104'};
    const officer=await captureGuildActor219(limited,{type:2,data:{name:'raid'},guild_id:o.guild,member:{user:{id:o.id}}},at,at);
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
