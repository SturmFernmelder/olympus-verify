import {readCalendar219} from '../src/guild-calendar219';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {operations343,tools343} from '../src/raid-ops343';
import {timers345,timersForm345} from '../src/raid-timers345';

const held=async f=>{try{await f();return false;}catch{return true;}};
export async function checkTimers345(env,check,o,r){
  const db=env.DB,id='timers345'.padEnd(22,'q'),at=Math.floor(Date.now()/60000)*60,start=at+7200;
  const key='raid-tools343:timers:'+id,raw=()=>db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first('value');
  const date=s=>new Date(s*1000).toISOString().slice(0,16).replace('T',' ');
  await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
    VALUES(?1,?1,'Timer fixture','private note',?2,60,?2+3600,?3,?4,?4,?2+86400)`).bind(id,start,o.id,at).run();
  try{
    const [e]=await readCalendar219(env,o,id);
    const run=(actor,value='view',fields={})=>operations343(env,actor,e,'timers',value,fields);
    const preview=(actor,when,zone='')=>run(actor,'form',{when,zone});
    const choose=(v,label)=>v.actions.find(a=>a.label===label).value;
    const testTime=Date.parse('2027-03-15T17:15:00Z')/1000;
    const stamp=await preview(r,'2027-03-15 12:15','America/Chicago');
    check('timer preview renders all seven Discord formats from one local date without saving',
      stamp.copy.split('\n').length===7&&['t','T','d','D','f','F','R'].every(code=>stamp.copy.includes('<t:'+testTime+':'+code+'>'))&&
      stamp.actions.length===1&&stamp.actions[0].value==='view'&&!await raw());
    check('timer preview rejects ambiguous, missing and impossible dates, invalid zones and oversized offsets',
      await held(()=>preview(r,'2027-11-07 01:15','America/Chicago'))&&await held(()=>preview(r,'2027-03-14 02:00','America/Chicago'))&&
      await held(()=>preview(r,'2027-02-29 00:00'))&&await held(()=>preview(r,date(start),'bad/zone'))&&await held(()=>preview(o,'+1441m')));
    const past=await preview(o,date(at-86400)),after=await preview(o,date(start+3660)),relative=await preview(r,'+15m');
    const offset=Number(/<t:(\d+):R>/.exec(relative.copy)[1])-Math.floor(Date.now()/1000);
    check('arbitrary dates and relative previews stay private outside the active timer window',
      past.actions.length===1&&after.actions.length===1&&relative.actions.length===1&&offset>=890&&offset<=900&&!await raw());

    // Exercise actual native controls and their field/option limits.
    const button=(answer,name)=>answer.components.flatMap(row=>row.components).find(c=>c.label===name||c.placeholder===name);
    const open=async (type,data)=>{
      const answer=await raidHub222(env,o,{type,guild_id:o.guild,data});
      assertGuildAnswer219(answer);
      return answer;
    };
    const click=custom_id=>open(3,{custom_id,component_type:2});
    const list=await click(['r222',o.id,o.deadline,'raidops',id,1,1].join(':'));
    const initial=await click(button(list,tools343.find(t=>t.key==='timers').label).custom_id);
    const custom_id=button(initial,timersForm345.title).custom_id;
    const modal=raidModal222({type:3,data:{custom_id,component_type:2}},o).data;
    const screen=await open(5,{custom_id:modal.custom_id,components:modal.components.map(({components:[f]})=>
      ({type:1,components:[{type:4,custom_id:f.custom_id,value:f.custom_id==='when'?date(start):''}]}))});
    const action=button(screen,'Choose an action'),save=action.options.find(opt=>opt.label==='Save · Pull').value;
    check('timer preview in Discord binds the slot, current account and guild event, and does not accept fabricated actors',
      !await raw()&&save.length<=100&&await held(()=>run(r,save))&&await held(()=>run(o,save.replace('save:2:','save:1:')))&&
      await held(()=>timers345(env,{...o},e,'view',{})));
    const changed=await open(3,{custom_id:action.custom_id,component_type:3,values:[save]});
    const saved=await raw(),visible=await run(r);
    check('one shared timer is visible in both clients and stores only the event clock, slots and version',
      changed.embeds[0].description.includes('Pull · <t:'+start+':F>')&&visible.copy.includes('Pull · <t:'+start+':F>')&&
      visible.actions.length===2&&visible.actions[0].value==='alarms'&&visible.actions[1].value==='agenda:0'&&JSON.parse(saved).retain===start+3600&&![o.id,r.id,save,'private note','America'].some(s=>saved.includes(s))&&
      await held(()=>run(o,save)));
    const early=await preview(o,date(start-600));
    const changedList=await run(o,choose(early,'Save · Invites'));
    check('shared timers are chronological and stale changes cannot overwrite a newer list',
      changedList.copy.indexOf('Invites ·')<changedList.copy.indexOf('Pull ·')&&await held(()=>run(o,choose(early,'Replace · Pull'))));
    const update=await run(o,choose(await preview(o,date(start+60)),'Replace · Pull'));
    const before=await raw(),confirm=await run(o,choose(update,'Review removal · Pull'));
    const remove=choose(confirm,'Remove · Pull');
    check('retirement first reviews the updated milestone and cannot be delegated to another raider',
      update.copy.includes('Pull · <t:'+(start+60)+':F>')&&await held(()=>run(r,remove))&&before===await raw());
    const remaining=await run(o,remove);
    check('confirmed timer retirement preserves other milestones and cannot replay',
      remaining.copy.includes('Invites ·')&&!remaining.copy.includes('Pull ·')&&await held(()=>run(o,remove)));
    const apply=(await run(o,'template')).actions[0].value;
    check('countdown setup requires a reviewed organizer action',await held(()=>run(r,apply))&&await held(()=>run(r,'template')));
    const expanded=await run(o,apply),today=(await run(r,'agenda:0')).lines.join('\n');
    check('setup fills only open countdowns and upcoming calendar keeps the existing invite clock',
      expanded.copy.includes('Ready check ·')&&expanded.copy.includes('Invites · <t:'+(start-600)+':F>')&&
      today.includes('Pull · Timer fixture')&&!today.includes('private note')&&await held(()=>run(o,apply)));
    const clear=(await run(o,'clearall')).actions[0].value;
    check('complete removal has one-use approval',await held(()=>run(r,clear))&&!(await run(o,clear)).copy.includes('Pull ·')&&await held(()=>run(o,clear)));
    await run(o,(await run(o,'template')).actions[0].value);
    await db.prepare('UPDATE community_events SET revision=revision+1 WHERE id=?').bind(id).run();
    const [updated]=await readCalendar219(env,o,id);
    check('a revision fences old controls and clears stale countdowns on the next view',
      await held(()=>run(o))&&!(await timers345(env,o,updated,'view',{})).copy.includes('Invites ·'));
    await db.prepare("UPDATE community_events SET op_id='team316:hidden345' WHERE id=?").bind(id).run();
    check('private team events are excluded even for the original organizer',await held(()=>timers345(env,o,updated,'view',{})));
  }finally{
    await db.prepare('DELETE FROM site_settings WHERE key=?').bind(key).run();
    await db.prepare('DELETE FROM community_events WHERE id=?').bind(id).run();
  }
}
