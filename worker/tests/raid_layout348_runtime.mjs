import {operations343,tools343} from '../src/raid-ops343';
import {layout348,layoutForm348} from '../src/raid-layout348';
import {readCalendar219} from '../src/guild-calendar219';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';

const held=async f=>{try{await f();return false;}catch{return true;}};
export async function checkLayout348(env,check,o,r){
  const db=env.DB,at=Math.floor(Date.now()/1000),id='layout348'.padEnd(22,'x'),other='layout348b'.padEnd(22,'y');
  const key=event=>'raid-tools343:layout:'+event;
  const raw=(event=id)=>db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key(event)).first('value');
  const option=(v,label)=>v.actions.find(x=>x.label===label).value;
  const create=event=>db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,capacity,created_by,created_at,updated_at,retain_until)
    VALUES(?1,?1,'Dungeon @everyone <t:1:R>','Secret preparation',?2,60,?2+3600,20,?3,?4,?4,?2+86400)`).bind(event,at+7200,o.id,at);
  const eventState=()=>db.prepare('SELECT * FROM community_events WHERE id=?').bind(id).first();
  const privateData=[o.id,r.id,id,other,'Secret','Dungeon','@everyone','fixture'];
  const clean=v=>!privateData.some(s=>JSON.stringify(v).includes(s));
  try{
    await db.batch([create(id),create(other),
      db.prepare(`INSERT INTO community_event_signups(event_id,discord_id,status,decision,raid_role,rsvp_starts_at,updated_at)
        VALUES(?1,?2,'yes','accepted','tank',?3,?4),(?1,?5,'tentative','bench','healer',?3,?4)`).bind(id,r.id,at+7200,at,o.id),
      db.prepare(`INSERT INTO raid_signup_details333(event_id,discord_id,class_name,note,revision)
        VALUES(?1,?2,'warrior','Secret strategy',1),(?1,?3,'priest','Secret bench',1)`).bind(id,r.id,o.id)]);
    const [e]=await readCalendar219(env,o,id),[b]=await readCalendar219(env,o,other),before=await eventState();
    const run=(value='view',fields={},actor=o,event=e)=>operations343(env,actor,event,'layout',value,fields);
    const edit=(fields,event=e)=>run('form',{code:'',color:'',order:'',style:'',...fields},o,event);
    const initial=await run(),text=initial.card.lines.join(' '),serialized=JSON.stringify(initial);
    check('private raid cards count only current confirmed Yes roles and classes while separating bench and tentative',
      text.includes('Yes 1 · Tentative 1 · Bench 1')&&text.includes('1/20 confirmed')&&text.includes('Tank 1')&&text.includes('Warrior 1')&&
      !text.includes('Priest')&&!text.includes('Healer')&&!serialized.includes('@everyone')&&!serialized.includes('Secret')&&
      !serialized.includes('<t:1:R>')&&!await raw());
    check('raid cards require an authorized original organizer on a witnessed request',
      await held(()=>run('view',{},r))&&await held(()=>layout348(env,{...o},e,'view',{})));
    const index=tools343.findIndex(x=>x.key==='layout')+1;
    const open=async(type,data)=>{
      const answer=await raidHub222(env,o,{type,guild_id:o.guild,data});
      assertGuildAnswer219(answer);
      return answer;
    };
    const control=(answer,label)=>answer.components.flatMap(row=>row.components).find(c=>c.label===label||c.placeholder===label);
    const hub=await open(3,{custom_id:['r222',o.id,o.deadline,'opsview',id,e.revision,index].join(':'),component_type:2});
    const modal=raidModal222({type:3,data:{custom_id:control(hub,layoutForm348.title).custom_id,component_type:2}},o).data;
    const fields={order:'KRTS',style:'short',color:'#1aABcC',code:''};
    const preview=await edit(fields),display=await open(5,{custom_id:modal.custom_id,components:modal.components.map(({components:[f]})=>
      ({type:1,components:[{type:4,custom_id:f.custom_id,value:fields[f.custom_id]}]}))});
    check('Discord modal and planner share the colored live card preview without posting or persisting',
      modal.components.every(c=>c.components[0].label.length<=45)&&hub.embeds.length===2&&display.embeds[1].color===0x1aabcc&&
      display.embeds[1].description===preview.card.lines.join('\n')&&preview.card.lines[0]==='Classes · Warrior 1'&&
      preview.card.lines[2].includes('<t:'+(at+7200)+':R>')&&preview.card.lines[3]==='1/20 seated'&&!await raw());
    const hidden=await run(option(preview,'Hide raid title'));
    const token=option(hidden,'Save this layout'),share=await run(option(hidden,'Copy layout code'));
    const anonymous=await run(option(initial,'Copy anonymous text'));
    check('card and anonymous text exports exclude event identities, private prompts and roster labels',
      hidden.card.title==='Olympus raid'&&share.copy==='OLY1-KRTS-1AABCC-SN'&&clean(share.copy)&&
      clean(anonymous.copy)&&!anonymous.copy.includes('Organizer')&&anonymous.copy.includes('Tank 1'));
    check('a layout import only accepts bounded presentation settings',
      await held(()=>edit({code:share.copy+'-extra'}))&&await held(()=>edit({order:'RR'}))&&
      await held(()=>edit({order:'DZ'}))&&await held(()=>edit({style:'html'}))&&
      await held(()=>edit({color:'#ABCDEFx'}))&&await held(()=>edit({code:'https://elsewhere.invalid/'})));
    check('a raid card save is bound to organizer, event and preview',
      await held(()=>run(token,{},r))&&await held(()=>run(token,{},o,b))&&
      await held(()=>run(token.replace('KRTS','RKTS')))&&!await raw());
    await run(token);
    check('raid card settings persist separately from the calendar and cannot overwrite a newer layout',
      clean(await raw())&&JSON.parse(await raw()).code===share.copy&&JSON.stringify(await eventState())===JSON.stringify(before)&&
      JSON.stringify((await run()).card)===JSON.stringify(hidden.card)&&await held(()=>run(token))&&await held(()=>run(option(preview,'Save this layout'))));
    const imported=await edit({code:share.copy},b);
    await run(option(imported,'Save this layout'),{},o,b);
    check('imported presentation is reusable on another raid without copying any source seat or event data',
      imported.card.lines[3]==='0/20 seated'&&!imported.card.lines.join(' ').includes('Warrior')&&
      JSON.parse(await raw(other)).code===share.copy&&clean(await raw(other)));
    await db.prepare('UPDATE community_event_signups SET rsvp_starts_at=rsvp_starts_at-60 WHERE event_id=?').bind(id).run();
    const refreshed=await run(),reset=await run(option(refreshed,'Review reset'));
    check('a fresh preview drops outdated signups and reset requires a separate confirmation',
      refreshed.card.lines[3]==='0/20 seated'&&JSON.parse(await raw()).code===share.copy&&reset.card.color===initial.card.color);
    await run(option(reset,'Confirm reset'));
    check('confirmed reset preserves all other raids and stale controls remain invalid',
      (await run()).card.color===initial.card.color&&JSON.parse(await raw(other)).code===share.copy&&await held(()=>run(token)));
    await db.prepare("UPDATE community_events SET op_id='team316:hidden348' WHERE id=?").bind(id).run();
    check('private team cards cannot be loaded by original organizers',await held(()=>run()));
  }finally{
    await db.batch([db.prepare('DELETE FROM site_settings WHERE key IN(?,?)').bind(key(id),key(other)),
      db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_events WHERE id IN(?,?)').bind(id,other)]);
  }
}
