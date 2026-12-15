import {advanceRaidAnnouncement375,announcementDue375} from '../src/raid-announcement-refresh375';
import {renderBoard343} from '../src/raid-board343';
import {plain354} from '../src/raid-board-style354';
import {handleRaidComponent} from '../src/community-event-buttons';
import {FOREVER_RAID_CHANNEL,OLYMPUS_FOREVER_ID,VERIFY_APP_ID} from '../src/forever-discord';

export async function raidAnnouncementRefresh375({env:base,ok,api,officerCookie,regularCookie,o,r}){
  const env={...base,DISCORD_BOT_TOKEN:'synthetic-announcement-test',EVENT_DISCORD_DELIVERY:'on'};
  const db=env.DB,id='announce375'.padEnd(22,'x'),start=Math.floor(Date.now()/1000)+10800;
  const fixture=async mode=>(await fetch('https://discord.com/__fixture/raid-announcement375',{headers:{
    Authorization:'Bot '+env.DISCORD_BOT_TOKEN,...(mode?{'fixture-mode':mode}:{})
  }})).json();
  const read=()=>db.prepare('SELECT * FROM community_event_deliveries WHERE event_id=?').bind(id).first();
  const replies=async()=>JSON.stringify((await db.prepare('SELECT * FROM community_event_signups WHERE event_id=? ORDER BY discord_id').bind(id).all()).results);
  const post=(path,body)=>api(officerCookie,path,body,'POST',env);
  const edit=async(revision,changes)=>{
    const result=await post('/events/update',{eventId:id,revision,...changes});
    if(result.status!==200||result.data.event.revision!==revision+1)throw Error('announcement edit failed: '+result.status+' '+result.data.error);
  };
  const tick=async(mode='ok')=>{await fixture(mode);await advanceRaidAnnouncement375(env);return fixture();};
  const expire=()=>db.prepare('UPDATE community_event_deliveries SET updated_at=unixepoch()-91 WHERE event_id=?').bind(id).run();
  const press=async custom_id=>{
    const reply=await handleRaidComponent(env,{type:3,application_id:VERIFY_APP_ID,guild_id:OLYMPUS_FOREVER_ID,
      channel_id:FOREVER_RAID_CHANNEL,member:{user:{id:r.id}},data:{component_type:2,custom_id}});
    if(!((await reply.json()).data.flags&64))throw Error('Public RSVP response');
  };
  try{
    await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
      VALUES(?1,?1,'Sunday return','Private preparation note',?2,180,?2+10800,?3,unixepoch(),unixepoch(),?2+10800+2592000)`).bind(id,start,o.id).run();
    const signup=await api(regularCookie,'/events/rsvp',{eventId:id,status:'yes',raidRole:'healer',revision:0},'PUT',env);
    const original=await replies(),preview=await api(officerCookie,'/events/discord?eventId='+id,null,'GET',env);
    const published=await post('/events/discord/publish',{eventId:id,revision:1,opId:'p'.repeat(22),payloadHash:preview.data.payloadHash});
    const old=await read(),before=await tick();
    ok('scheduled refresh never creates or modifies a current manual announcement',
      signup.status===200&&JSON.parse(original).length===1&&published.status===200&&before.created===1&&!before.edited&&
      old?.state==='posted'&&before.current.content.includes('180 minutes'));
    await edit(1,{durationMin:240});
    ok('the announcement hint recognizes a stale published revision',
      !!await db.prepare('SELECT 1 WHERE '+announcementDue375).first());
    for(const mode of ['quarantine','limits','foreign','drift']){
      const refused=await tick(mode),held=await read();
      ok('an announcement holds on '+mode+' and keeps the prior message',!refused.edited&&held.state==='posted'&&
        held.message_id===old.message_id&&held.claim_nonce===old.claim_nonce&&held.payload_hash===old.payload_hash);
    }
    await fixture('ok');
    await Promise.all([advanceRaidAnnouncement375(env),advanceRaidAnnouncement375(env)]);
    const fixed=await fixture(),card=await read(),buttons=fixed.current.components[0].components;
    ok('overlapping refreshes preserve all RSVP columns and update the original message once',
      fixed.edited===1&&fixed.created===1&&fixed.current.content.includes('240 minutes')&&
      buttons.length===4&&buttons.every(b=>b.custom_id.includes(':'+id+':2'))&&card.event_revision===2&&
      card.message_id===old.message_id&&card.claim_nonce===old.claim_nonce&&card.op_id===old.op_id&&await replies()===original);
    await press(before.current.components[0].components[2].custom_id);
    ok('the obsolete announcement button cannot withdraw an existing signup',await replies()===original);
    await press(buttons[3].custom_id);
    const kept=await replies();
    ok('the updated reminder button operates on the existing signup',JSON.parse(kept)[0].remind_mention===1);
    await edit(2,{title:'Sunday return to Hyjal'});
    const lost=await tick('lost');
    ok('a lost PATCH response does not settle or reissue the edit during its lease',
      lost.edited===2&&(await read()).event_revision===2&&(await tick()).edited===2);
    await expire();
    ok('exact readback recovers a lost announcement edit with no repeat PATCH',
      (await tick()).edited===2&&(await read()).event_revision===3);
    await edit(3,{title:'First change'});
    await tick('lost');
    await edit(4,{title:'Second change'});
    await expire();
    const caught=await tick();
    ok('a new calendar edit overtakes an uncertain response and preserves the same message and signup',
      caught.edited===4&&caught.current.content.includes('Second change')&&(await read()).event_revision===5&&await replies()===kept);
    const get=await api(officerCookie,'/raid-planning?view=signup&event='+id,null,'GET',env);
    const window=(action,revision)=>post('/raid-planning',{event:id,viewer:get.data.viewer,action,revision});
    const paused=await window('closeSignup',5),closed=await tick();
    ok('manual close removes signup controls without dropping the saved announcement',
      paused.status===200&&closed.current.content.includes('Signups closed')&&!closed.current.components.length);
    const board=()=>renderBoard343(env,'test',plain354);
    const link='[Second change](https://discord.com/channels/'+OLYMPUS_FOREVER_ID+'/'+FOREVER_RAID_CHANNEL+'/'+old.message_id+')';
    const closedReceipt=await read();
    ok('closed announcement-only raids keep their original link and Closed label on the board',
      (await board()).includes(link+' · Closed')&&closed.current.content.includes('Second change')&&await replies()===kept);
    const proof=hash=>db.prepare('UPDATE community_event_deliveries SET payload_hash=? WHERE event_id=?').bind(hash,id).run();
    await proof('a'.repeat(64));
    ok('a closed announcement with the wrong payload digest cannot supply a public board link',!(await board()).includes(link));
    await proof(closedReceipt.payload_hash);
    const opened=await window('reopenSignup',6),open=await tick();
    ok('reopening restores the revisioned buttons',opened.status===200&&open.current.components[0]?.components.length===4&&(await read()).event_revision===7);
    const again=await board();
    ok('reopening keeps the same board link and removes the Closed label',again.includes(link)&&!again.includes(link+' · Closed'));
    const cancelled=await post('/events/cancel',{eventId:id,revision:7}),stopped=await tick(),receipt=await read();
    ok('cancelled announcements retain removal custody and drop buttons without deleting or posting again',
      cancelled.status===200&&stopped.current.content.includes('Raid cancelled')&&!stopped.current.components.length&&
      receipt.cleanup_requested===1&&receipt.message_id===old.message_id&&stopped.edited===7&&stopped.created===1&&
      !(await tick()).unexpected&&await replies()===kept);
  }finally{
    await db.batch(['community_event_signups','community_event_changes','community_event_deliveries','community_events'].map(table=>
      db.prepare('DELETE FROM '+table+' WHERE '+(table==='community_events'?'id':'event_id')+'=?').bind(id)));
  }
}
