import {checkMirror355} from './raid_board355_runtime.mjs';
import {advanceBoard343,board343} from '../src/raid-board343';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {VERIFY_APP_ID} from '../src/forever-discord';
import {contentOf} from '../src/community-event-delivery';
import {FOREVER_RAID_CHANNEL as channel,OLYMPUS_FOREVER_ID as guild} from '../src/forever-discord';
import {forumPayload342} from '../src/raid-forum342';

// This route is provided only by the local Miniflare outbound fixture.
const fixture=async mode=>(await fetch('https://discord.com/__fixture/raid-board343',{
  method:'POST',body:JSON.stringify({mode})
})).json();
const denied=async task=>{try{await task();return false;}catch{return true;}};

export async function checkBoard343(env,check,o,r){
  const db=env.DB,was=env.EVENT_DISCORD_DELIVERY,at=Math.floor(Date.now()/1000);
  const ids=[],key='raid-board343';
  async function event(suffix,title,kind){
    const id=('board343'+suffix).padEnd(22,'b'),starts_at=at+1800+ids.length*60,retain=starts_at+90000;
    const e={id,title,starts_at,duration_min:60,revision:1,retain};
    ids.push(id);
    await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
      VALUES(?1,?2,?3,'Secret prep',?4,60,?4+3600,?5,?6,?6,?7)`).bind(id,kind==='team'?'team316:'+id:id,title,starts_at,o.id,at,retain).run();
    if(kind==='forum'){
      const threadId='800000000000034305';
      const value=JSON.stringify({threadId,messageId:threadId,retain,state:'posted',revision:1,token:await forumPayload342(env,e)});
      await db.prepare('INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,?)').bind('raid-forum342:'+id,value,at).run();
    }else if(kind!=='draft'){
      await db.prepare(`INSERT INTO community_event_deliveries(event_id,purpose,event_revision,starts_at,guild_id,channel_id,message_id,
         frozen_content,op_id,claim_nonce,state,created_at,updated_at,retain_until)
         VALUES(?1,'publication',1,?2,?3,?4,'800000000000034303',?5,?1,?1,'posted',?6,?6,?7)`)
        .bind(id,starts_at,guild,channel,contentOf(e,{guild,channel,host:''}),at,retain).run();
    }
    return e;
  }
  try{
    env.EVENT_DISCORD_DELIVERY='on';await fixture('ok');
    const e=await event('first','Opening Night','public');
    await event('team','Secret charter','team');await event('draft','Secret draft','draft');
    const run=(value='view',fields={},a=o)=>board343(env,a,e,value,fields);
    const opt=(v,action='on')=>v.actions.find(x=>x.value.startsWith(action)).value;
    const first=await run();
    check('board preview requires organizer access and excludes draft, private charter and preparation text',
      first.lines.join().includes('Opening Night')&&!JSON.stringify(first).includes('Secret')&&await denied(()=>run('view',{},r))&&!(await fixture()).posts);
    const second=await event('second','Public forum','forum');
    check('the rendered public list is bound to explicit confirmation',await denied(()=>run(opt(first)))&&!(await fixture()).posts);
    const late=await run('preview:b8');
    check('a sorted board preview reorders public dates without moving existing posts or sending a message',
      late.card.lines[0].includes('Public forum')&&!(await fixture()).posts);
    const approve=opt(await run());
    await fixture('quarantine');
    check('moderator quarantine prevents publication',await denied(()=>run(approve))&&!(await fixture()).posts);
    await fixture('lost');await run(approve);
    const lost=await fixture('ok'),message=lost.message.id;
    check('an uncertain create never retries even on a second confirmation or automatic tick',
      lost.posts===1&&lost.message.content.includes('Public forum')&&await denied(()=>run(approve))&&await advanceBoard343(env)==='idle'&&
      (await run()).form&&await denied(()=>run('form',{message:'800000000000034300'}))&&(await fixture()).posts===1);
    await fixture('foreign');
    check('manual readback cannot adopt another bot’s message',await denied(()=>run('form',{message})));
    await fixture('ok');await run('form',{message});
    check('manual recovery leaves updates off',await advanceBoard343(env)==='idle');
    await run(opt(await run()));
    check('the same message resumes without another POST or unchanged edit',await advanceBoard343(env)==='unchanged'&&!(await fixture()).edits);
    await db.prepare('UPDATE community_events SET revision=2 WHERE id=?').bind(second.id).run();
    const changed=await advanceBoard343(env),tick=await fixture();
    check('a stale publication disappears on the original announcement only',
      changed==='live'&&tick.edits===1&&tick.posts===1&&!tick.message.content.includes('Public forum')&&tick.message.id===message);
    await run(opt(await run(),'of'));
    check('explicit stop retires board text and disables future edits',await advanceBoard343(env)==='idle'&&(await fixture()).message.content.includes('paused'));
    await run(opt(await run()));
    await db.prepare("UPDATE community_events SET status='cancelled' WHERE id=?").bind(e.id).run();
    const drift=await fixture('drift');
    check('external message changes hold updates without overwriting or duplicating',await advanceBoard343(env)==='held'&&
      (await fixture()).edits===drift.edits&&(await fixture()).posts===1);
    await fixture('ok');await run(opt(await run()));
    await db.prepare("UPDATE community_events SET status='scheduled',capacity=20 WHERE id=?").bind(e.id).run();
    await db.prepare("INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at) VALUES(?,?,'yes','accepted',?,unixepoch())")
      .bind(e.id,r.id,e.starts_at).run();
    const design=await run('preview:g7');
    check('board options preview accepted seats and creator button without a provider write',
      design.card.lines.some(l=>l.includes('1/20 seated'))&&!(await fixture()).message.embeds.length);
    await run(opt(design));
    const rich=await fixture(),button=rich.message.components[0].components[0],click=a=>({type:3,application_id:VERIFY_APP_ID,
      message:rich.message,guild_id:guild,channel_id:channel,member:{user:{id:a.id}},data:{component_type:2,custom_id:button.custom_id}});
    const opened=await raidHub222(env,o,click(o));
    check('the opted-in creator opens existing private organizer controls only from the live, owned board',
      rich.posts===1&&rich.message.id===message&&rich.message.embeds[0].color===0xd9a84c&&raidModal222(click(o),o)===null&&
      opened.components[0].components.some(b=>b.label==='Farm')&&await denied(()=>raidHub222(env,r,click(r)))&&
      await denied(()=>raidHub222(env,o,{...click(o),channel_id:'800000000000034309'})));
    const changeStyle=opt(await run('preview:b7'));
    await fixture('suppressed');
    check('hidden rich board cannot authorize a public creator button or be overwritten',
      await denied(()=>raidHub222(env,o,click(o)))&&await denied(()=>run(changeStyle))&&
      (await fixture()).edits===rich.edits);
    await fixture('ok');
    await db.prepare("UPDATE community_event_signups SET decision='bench' WHERE event_id=?").bind(e.id).run();
    check('scheduled capacity refresh preserves the approved design and excludes bench seats',
      await advanceBoard343(env)==='live'&&(await fixture()).message.embeds[0].description.includes('0/20 seated'));
    await run(opt(await run('preview:g72')));
    const live=(await fixture()).message,launch=live.components[0].components[1].custom_id;
    const activate={...click(o),message:live,data:{component_type:2,custom_id:launch}};
    check('a configured Farm launcher opens only the private slot and rejects a forged Pickup shortcut',
      launch.endsWith(':farm')&&(await raidHub222(env,o,activate)).content.includes('Farm signup template')&&
      await denied(()=>raidHub222(env,o,{...activate,data:{...activate.data,custom_id:launch.replace(':farm',':pickup')}}))&&(await fixture()).posts===1);
    await run(opt(await run('preview:p0')));
    check('removing the launcher edits the original message and invalidates an old click',
      !(await fixture()).message.components.length&&!(await fixture()).message.embeds.length&&await denied(()=>raidHub222(env,o,click(o))));
    await db.prepare("DELETE FROM community_event_signups WHERE event_id=?").bind(e.id).run();
    await db.prepare('UPDATE site_settings SET updated_by=NULL WHERE key=?').bind(key).run();
    check('organizer erasure stops further updates',await advanceBoard343(env)==='held'&&!(await fixture()).unexpected);
    await checkMirror355(env,check,o,r);
  }finally{
    await fixture('off');env.EVENT_DISCORD_DELIVERY=was;
    await db.batch([db.prepare('DELETE FROM site_settings WHERE key=?').bind(key),
      ...ids.flatMap(id=>[db.prepare('DELETE FROM site_settings WHERE key=?').bind('raid-forum342:'+id),
        db.prepare('DELETE FROM community_events WHERE id=?').bind(id)])]);
  }
}
