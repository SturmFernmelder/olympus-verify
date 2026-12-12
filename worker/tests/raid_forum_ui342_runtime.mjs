import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {OLYMPUS_FOREVER_ID} from '../src/forever-discord';

// Real local D1 and captured guild actors. Nothing is due for publication.
export async function checkForumUi342(env,check,o,r){
 const db=env.DB,id='ForumControl342'.padEnd(22,'x'),now=Math.floor(Date.now()/1000);
 const due=Math.floor(now/60)*60+3600,start=due+86400;
 const format=t=>new Date(t*1000).toISOString().slice(0,16).replace('T',' ');
 const input=(type,data)=>({type,guild_id:OLYMPUS_FOREVER_ID,data});
 const run=async(a,i)=>{const reply=await raidHub222(env,a,i);assertGuildAnswer219(reply);return reply;};
 const press=(a,custom_id,value)=>run(a,input(3,{custom_id,component_type:value===undefined?2:3,...(value===undefined?{}:{values:[value]})}));
 const item=(answer,label)=>answer.components.flatMap(row=>row.components).find(c=>c.label===label||c.placeholder===label);
 const card=(a,revision=1)=>press(a,['r222',a.id,a.deadline,'event',id,revision,1].join(':'));
 const refused=async task=>{try{await task();return false;}catch{return true;}};
 await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
   VALUES(?1,?1,'Forum UI test','Hidden instructions',?2,60,?2+3600,?3,?4,?4,?2+86400)`).bind(id,start,o.id,now).run();
 try{
  const ctrl=item(await card(o),'Signup post'),member=item(await card(r),'Signup post');
  check('only the Forever event organizer has the private post control',
    !!ctrl&&!member&&await refused(()=>press(r,ctrl.custom_id))&&await refused(()=>press(r,ctrl.custom_id.replace(o.id,r.id))));
  const initial=await press(o,ctrl.custom_id),choose=item(initial,'Choose post time…');
  const modal=raidModal222(input(3,{custom_id:choose.custom_id,component_type:2}),o);
  const submit=value=>run(o,input(5,{custom_id:modal.data.custom_id,components:[{type:1,components:[{type:4,custom_id:'due',value}]}]}));
  check('the UTC input rejects impossible dates, unapproved times and dates after the raid',
    modal.type===9&&await refused(()=>submit('2031-02-30 10:00'))&&await refused(()=>submit(format(now+120)))&&await refused(()=>submit(format(start))));
  const reviewed=await submit(format(due)),approve=item(reviewed,'Confirm one #raid-signups post');
  const value=approve.options[0].value;
  check('entering a valid time only previews the date, never exposes preparation notes or schedules a post',
    reviewed.content.includes('<t:'+due+':F>')&&reviewed.embeds[0].title.includes('Forum UI test')&&!JSON.stringify(reviewed).includes('Hidden instructions')&&
    !!item(await press(o,ctrl.custom_id),'Choose post time…')&&
    await refused(()=>press(o,approve.custom_id,String(due+60)+value.slice(10)))&&await refused(()=>press(o,approve.custom_id)));
  const queued=await press(o,approve.custom_id,value),clear=item(queued,'Cancel only this signup post');
  check('one opt-in schedules the exact selected time with no duplicate scheduling control',
    !!clear&&queued.content.includes('<t:'+due+':F>')&&!item(queued,'Choose post time…'));
  const cancelled=await press(o,clear.custom_id,clear.options[0].value);
  check('a fresh scheduling receipt permits immediate cancellation and its original confirmation cannot re-arm it',
    !!item(cancelled,'Choose post time…')&&await refused(()=>press(o,approve.custom_id,value)));
  const second=item(await submit(format(due)),'Confirm one #raid-signups post');
  const again=item(await press(o,second.custom_id,second.options[0].value),'Cancel only this signup post');
  await db.prepare('UPDATE community_events SET revision=2 WHERE id=?').bind(id).run();
  const stale=await press(o,item(await card(o,2),'Signup post').custom_id),cancel=item(stale,'Cancel only this signup post');
  check('only a new preview can cancel after the source event revision changes',
    await refused(()=>press(o,again.custom_id,again.options[0].value))&&!!cancel&&!item(stale,'Choose post time…')&&
    !!item(await press(o,cancel.custom_id,cancel.options[0].value),'Choose post time…'));
 }finally{
  await db.batch([db.prepare('DELETE FROM site_settings WHERE key=?').bind('raid-forum342:'+id),
    db.prepare('DELETE FROM community_events WHERE id=?').bind(id)]);
 }
}
