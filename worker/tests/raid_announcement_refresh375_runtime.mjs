import {advanceRaidAnnouncement375,announcementDue375} from '../src/raid-announcement-refresh375';
import {applicationFixture417} from './raid_applications417_runtime.mjs';
import {serverSlot397} from '../src/raid-server-time394';
import {visibility382,visibilityState382} from '../src/raid-visibility382';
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
    const {data}=await reply.json();
    if(!(data.flags&64))throw Error('Public RSVP response');
    if(data.content?.startsWith('Too many answers'))throw Error('Announcement participant exhausted the shared response limit');
    return data.content;
  };
  try{
    await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
      VALUES(?1,?1,'Sunday return','Meet at Hyjal / bring water. @everyone https://example.org',?2,180,?2+10800,?3,unixepoch(),unixepoch(),?2+10800+2592000)`).bind(id,start,o.id).run();
    const signup=await api(regularCookie,'/events/rsvp',{eventId:id,status:'yes',eventRevision:1,revision:0,...applicationFixture417('healer')},'PUT',env);
    const original=await replies(),preview=await api(officerCookie,'/events/discord?eventId='+id,null,'GET',env);
    const published=await post('/events/discord/publish',{eventId:id,revision:1,opId:'p'.repeat(22),payloadHash:preview.data.payloadHash});
    const old=await read(),before=await fixture();
    ok('the approved announcement starts as the original text and buttons',
      signup.status===200&&JSON.parse(original).length===1&&published.status===200&&before.created===1&&!before.edited&&
      old?.state==='posted'&&before.current.content.includes('180 minutes'));
    ok('a default-visible legacy signup can hide before the first provider refresh without changing a reply',
      (await visibilityState382(base,r,id,1))?.shown&&await visibility382(base,r,id,1,'hide')===false&&await replies()===original);
    ok('Embed Links is required before adding the roster',!(await tick('noembed')).edited);
    const upgraded=await tick(),first=await read(),shown=JSON.stringify(upgraded.current.embeds);
    ok('the existing announcement projects the public calendar itinerary with signed fields and no free-text links or mentions',
      upgraded.current.embeds[0]?.description?.includes('Meet at Hyjal / bring water.')&&!/@everyone|example\.org/.test(shown)
      &&!JSON.stringify(first).includes('bring water'));
    ok('current legacy publication gets one silent in-place roster without changing its approval or signups',
      upgraded.created===1&&upgraded.edited===1&&upgraded.current.content===before.current.content&&
      JSON.stringify(upgraded.current.components)===JSON.stringify(before.current.components)&&
      shown.includes('Signups · 1')&&shown.includes('1 private')&&shown.includes('Healer')&&!shown.includes(r.id)&&
      first.result_code.startsWith('published382:')&&first.message_id===old.message_id&&first.event_revision===1&&
      first.payload_hash===old.payload_hash&&first.frozen_content===old.frozen_content&&await replies()===original);
    ok('an unchanged announcement is not edited twice',(await tick()).edited===1&&!await db.prepare('SELECT 1 WHERE '+announcementDue375).first());
    await edit(1,{durationMin:240});
    ok('the announcement hint recognizes a stale published revision',
      !!await db.prepare('SELECT 1 WHERE '+announcementDue375).first());
    for(const mode of ['quarantine','limits','foreign','drift','driftFields','driftItinerary','stringScan','negativeScan','extraFooter']){
      const refused=await tick(mode),held=await read();
      ok('an announcement holds on '+mode+' and keeps the prior message',refused.edited===1&&held.state==='posted'&&
        held.message_id===old.message_id&&held.claim_nonce===old.claim_nonce&&held.payload_hash===old.payload_hash&&
        held.result_code===first.result_code&&await replies()===original);
    }
    await fixture('ok');
    await Promise.all([advanceRaidAnnouncement375(env),advanceRaidAnnouncement375(env)]);
    const fixed=await fixture(),card=await read(),buttons=fixed.current.components[0].components;
    const extended=shown.replace(serverSlot397(start,start+10800),serverSlot397(start,start+14400));
    ok('the duration edit changes only the Central time window on the roster embed',
      extended!==shown&&JSON.stringify(fixed.current.embeds)===extended);
    ok('overlapping refreshes preserve all RSVP columns and update the original message once',
      fixed.edited===2&&fixed.created===1&&fixed.current.content.includes('240 minutes')&&
      buttons.length===4&&buttons.every(b=>b.custom_id.includes(':'+id+':2'))&&card.event_revision===2&&
      card.message_id===old.message_id&&card.claim_nonce===old.claim_nonce&&card.op_id===old.op_id&&await replies()===original);
    await press(before.current.components[0].components[2].custom_id);
    ok('the obsolete announcement button cannot withdraw an existing signup',await replies()===original);
    const answer=await press(buttons[3].custom_id);
    const kept=await replies();
    if(JSON.parse(kept)[0]?.remind_mention!==1){
      const reason=/account|verified|Verify/i.test(answer)?'access':/changed|cancelled|started/i.test(answer)?'event':'update';
      throw Error('Reminder did not persist ('+reason+')');
    }
    ok('the updated reminder button operates on the existing signup',JSON.parse(kept)[0].remind_mention===1);
    await edit(2,{title:'Sunday return to Hyjal'});
    const lost=await tick('lost');
    ok('a lost PATCH response does not settle or reissue the edit during its lease',
      lost.edited===3&&(await read()).event_revision===2&&(await tick()).edited===3);
    await expire();
    const recovered=await tick(),settled=await read(),echo=recovered.current.embeds[0];
    ok('signed readback with Discord scan metadata and numeric IDs settles a lost reply without a repeat PATCH',
      echo.content_scan_version===4&&echo.id===1&&echo.footer.id===2&&echo.fields.every((f,i)=>f.id===i)&&
      recovered.created===1&&recovered.edited===3&&recovered.current.id===old.message_id&&
      settled.event_revision===3&&settled.result_code.startsWith('published382:')&&await replies()===kept);
    await edit(3,{title:'First change'});
    await tick('lost');
    await edit(4,{title:'Second change'});
    await expire();
    const caught=await tick();
    ok('a new calendar edit overtakes an uncertain response and preserves the same message and signup',
      caught.edited===5&&caught.current.content.includes('Second change')&&(await read()).event_revision===5&&await replies()===kept);
    const get=await api(officerCookie,'/raid-planning?view=signup&event='+id,null,'GET',env);
    const window=(action,revision)=>post('/raid-planning',{event:id,viewer:get.data.viewer,action,revision});
    const paused=await window('closeSignup',5),closed=await tick();
    ok('manual close removes signup controls without dropping the saved announcement',
      paused.status===200&&closed.current.content.includes('Signups closed')&&!closed.current.components.length&&!closed.current.embeds.length);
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
    // The original captured actor belongs to base. Use the provider override
    // only for delivery, never transfer the actor into another environment.
    const share=async()=>visibility382(base,r,id,7,'show',(await visibilityState382(base,r,id,7))?.stamp);
    const shared=await share(),visible=await tick('staleRead');
    ok('the same revision can show an opted-in display name and a stale provider readback holds its lease',
      shared===true&&visible.edited===8&&JSON.stringify(visible.current.embeds).includes('○ ' )&&
      (await read()).result_code.startsWith('refresh375:')&&await replies()===kept);
    const hidden=await visibility382(base,r,id,7,'hide');
    await expire();
    const masked=await tick();
    ok('an opt-out overtakes an uncertain roster edit and removes the name without an extra post or signup write',
      hidden===false&&masked.edited===9&&JSON.stringify(masked.current.embeds)===extended&&
      (await read()).result_code.startsWith('published382:')&&await replies()===kept);
    await share();
    const visibleAgain=await tick(),approved=await read();
    const session=v=>db.prepare('UPDATE community_event_deliveries SET session_version=? WHERE event_id=?').bind(v,id).run();
    await session(approved.session_version+1);
    ok('a signed-out publisher cannot block privacy cleanup, but bot quarantine or altered fields still hold',
      visibleAgain.edited===10&&!!await db.prepare('SELECT 1 WHERE '+announcementDue375).first()&&
      (await tick('quarantine')).edited===10&&(await tick('driftFields')).edited===10&&
      (await tick('foreign')).edited===10&&(await read()).result_code===approved.result_code);
    const scrubbed=await tick('lost');
    ok('lost publisher can only clear the exact signed embed, never the text, controls, approval or signup',
      scrubbed.created===1&&scrubbed.edited===11&&!scrubbed.current.embeds.length&&
      scrubbed.current.content===visibleAgain.current.content&&
      JSON.stringify(scrubbed.current.components)===JSON.stringify(visibleAgain.current.components)&&
      (await read()).result_code.startsWith('refresh375:')&&await replies()===kept);
    await expire();
    const clean=await tick(),after=await read();
    ok('a lost scrub reply reconciles without another edit and a stale publisher cannot restore names',
      clean.edited===11&&after.result_code==='published'&&after.frozen_content===approved.frozen_content&&
      after.payload_hash===approved.payload_hash&&after.claim_nonce===approved.claim_nonce&&
      !await db.prepare('SELECT 1 WHERE '+announcementDue375).first()&&(await tick()).edited===11);
    await session(approved.session_version);
    ok('a current publisher alone can restore a consented roster',(await tick()).edited===12);
    await db.prepare('UPDATE community_event_deliveries SET updated_at=unixepoch()-301 WHERE event_id=?').bind(id).run();
    const gone=await tick('departed');
    ok('a missing Forever publisher cannot leave public names behind',gone.edited===13&&
      !gone.current.embeds.length&&gone.current.content===visibleAgain.current.content&&await replies()===kept);
    await visibility382(base,r,id,7,'hide');
    const restored=await tick(),projected=await read();
    ok('the restored projection honors a new hide',restored.edited===14&&JSON.stringify(restored.current.embeds)===extended);
    await edit(7,{title:'Reviewed correction'});
    const review=await api(officerCookie,'/events/discord?eventId='+id,null,'GET',env);
    const changed=await post('/events/discord/publish',{eventId:id,revision:8,opId:'q'.repeat(22),payloadHash:review.data.payloadHash});
    ok('manual republish cannot discard a projected roster receipt',
      changed.status===409&&changed.data.error==='delivery_held'&&(await read()).result_code===projected.result_code&&(await fixture()).edited===14);
    const renewed=await tick();
    ok('the automatic sweep applies the approved edit in place without dropping the roster',
      renewed.created===1&&renewed.edited===15&&renewed.current.content.includes('Reviewed correction')&&
      JSON.stringify(renewed.current.embeds)===extended&&(await read()).message_id===old.message_id);
    await edit(8,{details:'Gather under the south arch.'});
    const revised=await tick();
    ok('a details-only edit replaces the itinerary and leaves all signup fields and IDs intact',
      revised.current.embeds[0].description.includes('south arch')&&!JSON.stringify(revised.current).includes('bring water')
      &&revised.current.id===old.message_id&&revised.created===1&&revised.edited===16&&await replies()===kept);
    const cancelled=await post('/events/cancel',{eventId:id,revision:9});
    await db.prepare('UPDATE community_events SET starts_at=unixepoch()-1,ends_at=unixepoch()-1+duration_min*60 WHERE id=?').bind(id).run();
    const stopped=await tick(),receipt=await read();
    ok('a cancellation still clears the verified roster after the start without deleting or posting again',
      cancelled.status===200&&stopped.current.content.includes('Raid cancelled')&&!stopped.current.components.length&&!stopped.current.embeds.length&&
      receipt.cleanup_requested===1&&receipt.message_id===old.message_id&&stopped.edited===17&&stopped.created===1&&
      !(await tick()).unexpected&&await replies()===kept);
  }finally{
    await db.batch(['community_event_signups','community_event_changes','community_event_deliveries','community_events'].map(table=>
      db.prepare('DELETE FROM '+table+' WHERE '+(table==='community_events'?'id':'event_id')+'=?').bind(id)));
  }
}
