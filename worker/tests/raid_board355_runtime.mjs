import {sign,b64u} from '../src/site-core';
import {cleanupPrivacyMessages} from '../src/privacy-provider-messages';
import {settlePublic355} from '../src/raid-custody355';
const debt=(db,kind,id)=>db.prepare('SELECT * FROM privacy_provider_messages WHERE operation_id GLOB ?').bind('raid355:'+kind+':'+id+':*').first();
const clear=(db,kind,id)=>db.prepare('DELETE FROM privacy_provider_messages WHERE operation_id GLOB ?').bind('raid355:'+kind+':'+id+':*');
import {componentsOf} from '../src/community-event-delivery';
import {readCalendar219} from '../src/guild-calendar219';
import {VERIFY_APP_ID as bot,OLYMPUS_FOREVER_ID as guild,FOREVER_RAID_CHANNEL,FOREVER_RAID_SIGNUPS} from '../src/forever-discord';
import {forumPayload342} from '../src/raid-forum342';
import {forumPreview342} from '../src/raid-forum-provider342';
import {advanceMirror355,mirror355} from '../src/raid-board355';
import {reminders355,advanceReminders355} from '../src/raid-reminders355';
import {operations343} from '../src/raid-ops343';

const denied=async task=>{try{await task();return false;}catch{return true;}};
const provider=async(mode,original)=>(await fetch('https://discord.com/__fixture/raid-board343',{
 method:'POST',body:JSON.stringify({mode,original})})).json();
export async function checkMirror355(env,check,o,r){
 const db=env.DB,at=Math.floor(Date.now()/1000),id='mirror355'.padEnd(22,'d'),key='raid-mirror355:'+id;
 const thread='800000000000035501',starts=at+3600,retain=at+86400,title='Mount Hyjal Workshop';
 const event={id,title,starts_at:starts,retain,revision:1,duration_min:60};
 const post={state:'posted',starts,retain,revision:1,due:at-20,nonce:'s'.repeat(22),threadId:thread,messageId:thread,token:await forumPayload342(env,event)};
 post.proof=await sign(env.COOKIE_SECRET,'raid-forum342',JSON.stringify([id,o.id,o.birth,o.generation,o.version,1,starts,post.due,post.nonce,post.token]));
 const {name,content}=forumPreview342(event);
 const starter={thread:{id:thread,type:11,parent_id:FOREVER_RAID_SIGNUPS,owner_id:bot,guild_id:guild,name,thread_metadata:{archived:false,locked:false}},
   message:{id:thread,channel_id:thread,guild_id:guild,type:0,author:{id:bot,bot:true},mentions:[],mention_roles:[],mention_everyone:false,
     content,embeds:[],attachments:[],components:componentsOf(id,1,'',false,true)}};
 const signup=(a,role)=>db.prepare(`INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at,raid_role)
      VALUES(?,?,'yes','accepted',?,unixepoch(),?)`).bind(id,a.id,starts,role);
 const state=()=>db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first('value');
 const nextTick=async()=>{
   // Move only the synthetic receipt's next poll forward. D1 and the
   // interaction lifetime keep using the original production clock.
   const {r}=JSON.parse(await state());
   r.next=1;
   const proof=await sign(env.COOKIE_SECRET,'mirror-receipt355',JSON.stringify([id,r]));
   await db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(JSON.stringify({r,proof}),key).run();
   return advanceMirror355(env);
 };
 await provider('ok',starter);
 try{
   await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until,capacity)
    VALUES(?1,?1,?2,'Secret loot notes',?3,60,?3+3600,?4,?5,?5,?6,20)`).bind(id,title,starts,o.id,at,retain).run();
   let [e]=await readCalendar219(env,o,id);
   const view=(value='view',fields={})=>operations343(env,o,e,'mirror',value,fields);
   const first=v=>v.actions[0].value;
   const form=(color='#4102ab',sort='name',order='RSCD',message='')=>view('form',{color,sort,order,message});
   check('a live raid card cannot publish an unpublished guild date or run for another participant',
      !(await view()).card&&await denied(()=>mirror355(env,r,e,'view',{}))&&!(await provider()).posts);
   await db.prepare('INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,?)').bind('raid-forum342:'+id,JSON.stringify(post),at).run();
   const stale=first(await form());
   await db.batch([signup(o,'tank'),signup(r,'healer')]);
   check('an updated seat invalidates a signed public preview and arbitrary colors and section keys are refused',
      await denied(()=>view(stale))&&await denied(()=>form('violet'))&&await denied(()=>form('#123456','most','LC'))&&!(await provider()).posts);
   const progress=(await view('design:progress')).card.lines.join(' ');
   check('a preset previews seat progress, holds included among unconfirmed places and only the linked Olympus roster without publishing',
     progress.includes('/20 confirmed')&&progress.includes('Still to confirm')&&progress.includes('includes holds')&&progress.includes('/calendar/'+id+'/roster')&&!(await provider()).posts);
   const card=await form(),publish=first(card);
   await provider('starter-mismatch');
   check('a drifted signup post cannot authorize a new mirror',await denied(()=>view(publish))&&!await state()&&!(await provider()).posts);
   await provider('lost');
   await view(publish);
   const firstPost=await provider('ok'),msg=firstPost.message;
   check('one uncertain Discord send remains on hold without a second dispatch or an automatic retry',
     firstPost.posts===1&&await denied(()=>view(publish))&&await advanceMirror355(env)==='idle'&&(await view()).form);
   const lost=await debt(db,'card',id);
   check('a lost initial card POST is linked to creator custody before the officer can resolve it',
     lost.state==='unknown'&&lost.purpose==='event_publication'&&!lost.message_id&&JSON.parse(lost.subjects)[0].id===o.id);
   check('card contains canonical gated signup controls, exact forum link, sorted roles and no privileged content',
     JSON.stringify(msg.components[0])===JSON.stringify(starter.message.components[0])&&msg.components[1].components[0].url.endsWith('/'+thread+'/'+thread)&&
     msg.embeds[0].color===0x4102ab&&msg.embeds[0].description.startsWith('**Confirmed roles**  💚 Healer 1 · 🛡️ Tank 1')&&
     msg.embeds[0].description.includes('<t:'+starts+':F> – <t:'+(starts+3600)+':t>')&&
     msg.embeds[0].description===card.card.lines.join('\n')&&msg.mention_everyone===false&&!msg.mentions.length&&!msg.mention_roles.length&&
     !/Secret/.test(JSON.stringify(msg))&&![r.id,o.id].some(id=>JSON.stringify(msg).includes(id)));
   check('the reviewed card thumbnail and Olympus author match the aggregate-only public message',
     card.card.author.icon_url==='https://olympus.roachcouncil.com/static/olympus-icon.png'&&
     card.card.thumbnail.url.endsWith('/wow/talents/icon-spell_nature_forceofnature.jpg')&&
     msg.embeds[0].author.name===card.card.author.name&&msg.embeds[0].thumbnail.url===card.card.thumbnail.url);
   await provider('foreign');
   check('a foreign message cannot be adopted',await denied(()=>form('','','',msg.id)));
   await provider('asset-drift');
   check('changing even to another approved image cannot pass the signed review',await denied(()=>form('','','',msg.id)));
   await provider('bad-byline');
   check('an unreviewed author link blocks adoption',await denied(()=>form('','','',msg.id)));
   await provider('proxy');await form('','','',msg.id);await provider('ok');
   await view(first(await form()));
   const adopted=await provider();
   check('explicit adoption resumes the same card without a second send',adopted.posts===1&&adopted.edits===0);
   const edit=first(await form('#abcdef','role','SRC'));
   const attempts=await Promise.allSettled([view(edit),view(edit)]);
   const edited=await provider();
   check('concurrent design confirmations make one in-place edit and preserve the public seat total',
     attempts.filter(x=>x.status==='fulfilled').length===1&&edited.posts===1&&edited.edits===1&&edited.message.id===msg.id&&
     edited.message.embeds[0].color===0xabcdef&&edited.message.embeds[0].description.startsWith('**Confirmed**  2 / 20'));
   check('unchanged previews rotate without editing the original',await nextTick()==='unchanged'&&(await provider()).edits===1);
   // A genuine pre-upgrade grant is still bound to its original rendering.
   // Simulate that receipt in the local D1 fixture, then restore the live case.
   const current=await state(),legacy=JSON.parse(current).r;
   delete legacy.format;delete legacy.art;
   legacy.grant=await sign(env.COOKIE_SECRET,'mirror-authority355',JSON.stringify([
     id,o.version,legacy.issuer,legacy.revision,legacy.starts,legacy.thread,legacy.design,legacy.mark]));
   const oldCard={title,description:'Accepted · 2 / 20 · 18 open\nAccepted roles · Tank 1 · Healer 1\n2 Yes · 0 tentative\nOlympus Forever · Card '+legacy.mark,color:0xabcdef};
   legacy.digest=b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',
     new TextEncoder().encode(JSON.stringify([oldCard,edited.message.components])))));
   const replace=raw=>db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(raw,key).run();
   await replace(JSON.stringify({r:legacy}));
   check('a retained grant keeps the approved render without publishing or rewriting the original card',
     await nextTick()==='unchanged'&&(await provider()).edits===1&&(await provider()).posts===1);
   legacy.format=357;
   legacy.grant=await sign(env.COOKIE_SECRET,'mirror-authority355',JSON.stringify([
     id,o.version,legacy.issuer,legacy.revision,legacy.starts,legacy.thread,legacy.design,legacy.mark,357]));
   const unthemed={title,description:'**Confirmed**  2 / 20\n**Confirmed roles**  Tank 1 · Healer 1\n**Requests**  2 Yes · 0 Tentative\nOlympus Forever · Card '+legacy.mark,color:0xabcdef};
   legacy.digest=b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',
     new TextEncoder().encode(JSON.stringify([unthemed,edited.message.components])))));
   await replace(JSON.stringify({r:legacy}));
   check('the initial unthemed .357 grant stays unchanged without new confirmation',
     await nextTick()==='unchanged'&&(await provider()).edits===1&&(await provider()).posts===1);
   await replace(current);
   await db.prepare("UPDATE community_event_signups SET decision='bench' WHERE event_id=? AND discord_id=?").bind(id,r.id).run();
   check('scheduled refresh recomputes seats in the original card, excluding the bench',await nextTick()==='live'&&
     (await provider()).message.embeds[0].description.startsWith('**Confirmed**  1 / 20')&&
     (await provider()).message.embeds[0].thumbnail.url===msg.embeds[0].thumbnail.url);
   const firstValue=first(await form());
   await provider('drift');
   check('outside edits hold a publisher without overwriting or duplicating the date',await denied(()=>view(firstValue))&&(await provider()).edits===2);
   await provider('ok');
   const allSignups=async()=>JSON.stringify((await db.prepare('SELECT * FROM community_event_signups WHERE event_id=? ORDER BY discord_id').bind(id).all()).results);
   const captured=await allSignups();
   const change=async(revision,duration_min,starts_at=starts)=>{
     Object.assign(event,{revision,duration_min,starts_at,title:'Mount Hyjal return'});
     await db.prepare('UPDATE community_events SET title=?,revision=?,duration_min=?,starts_at=?,ends_at=? WHERE id=?')
       .bind(event.title,revision,duration_min,starts_at,starts_at+duration_min*60,id).run();
     [e]=await readCalendar219(env,o,id);
   };
   const syncStarter=async(approved=true,closed=false)=>{
     const {revision,starts_at}=event,{name,content}=forumPreview342(event);
     const q={...post,revision,starts:starts_at,token:await forumPayload342(env,event)};
     if(closed)q.display375='closed';
     if(approved)q.proof=await sign(env.COOKIE_SECRET,'raid-forum342',
       JSON.stringify([id,o.id,o.birth,o.generation,o.version,revision,starts_at,q.due,q.nonce,q.token,...(closed?['closed',thread]:[])]));
     await db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(JSON.stringify(q),'raid-forum342:'+id).run();
     await provider('refresh-starter',{thread:{...starter.thread,name},message:{...starter.message,
       content:closed?'**Signups closed** · <t:'+starts_at+':F>\nOpen /raid hub for the current calendar.':content,
       components:closed?[]:componentsOf(id,revision,'',false,true)}});
   };
   await change(2,240);
   check('a mirror waits for its signed forum revision and keeps the existing card available for refresh',
     await nextTick()==='waiting'&&JSON.parse(await state()).r.state==='live'&&(await provider()).edits===2);
   await syncStarter(false);
   check('old authority on a corrected source cannot refresh the card',await nextTick()==='waiting'&&(await provider()).edits===2);
   await syncStarter();
   check('the original mirror follows a four-hour raid edit and rotates its buttons only once',
     await nextTick()==='live'&&await nextTick()==='unchanged');
   const moved=await provider();
   check('the existing message and signup thread are retained alongside current controls, approved style and untouched RSVPs',
     moved.posts===1&&moved.edits===3&&moved.message.id===msg.id&&moved.message.embeds[0].color===0xabcdef&&
     moved.message.embeds[0].title===event.title&&moved.message.components[1].components[0].url.endsWith('/'+thread+'/'+thread)&&
     JSON.stringify(moved.message.components[0])===JSON.stringify(componentsOf(id,2,'',false,true)[0])&&await allSignups()===captured);
   await change(3,240,starts+600);
   await syncStarter();
   await provider('lost-no-edit');
   check('a lost mirror update does not authorize any second attempt',await nextTick()==='unknown'&&await advanceMirror355(env)==='idle'&&
     (await provider()).edits===4);
   await provider('ok');await form('','','',msg.id);
   await view(first(await form()));
   const recovered=await provider();
   check('an attended readback can recover the exact previous controls and approve the moved time in place',
     recovered.posts===1&&recovered.edits===5&&recovered.message.id===msg.id&&
     recovered.message.embeds[0].description.includes('<t:'+(starts+600)+':F> – <t:'+(starts+15000)+':t>')&&
     JSON.stringify(recovered.message.components[0])===JSON.stringify(componentsOf(id,3,'',false,true)[0])&&await allSignups()===captured);
   await db.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?,'updated',NULL,unixepoch(),json_array('signupPause341'))").bind(id).run();
   await change(4,240,starts+600);
   await syncStarter(true,true);
   check('a signed paused starter disables mirror buttons and shows closure even in layouts without a deadline',
     await nextTick()==='live'&&!(await provider()).message.components.length&&
     (await provider()).message.embeds[0].description.includes('Signups closed')&&await nextTick()==='unchanged');
   await db.prepare("DELETE FROM community_event_changes WHERE event_id=? AND json_extract(fields,'$[0]')='signupPause341'").bind(id).run();
   await change(5,240,starts+600);
   await syncStarter();
   check('reopening restores the current signup controls in place with all responses intact',
     await nextTick()==='live'&&JSON.stringify((await provider()).message.components[0])===JSON.stringify(componentsOf(id,5,'',false,true)[0])&&
     await allSignups()===captured);
   await db.prepare("UPDATE community_events SET status='cancelled',revision=6 WHERE id=?").bind(id).run();
   const done=await nextTick(),paused=await provider();
   check('a cancelled date retires its controls on the original message and stops the continuation',
     done==='paused'&&!paused.message.components.length&&paused.message.embeds[0].description.startsWith('This raid card is inactive')&&
     !paused.message.embeds[0].thumbnail&&!paused.message.embeds[0].author&&
     paused.posts===1&&paused.edits===8&&!paused.unexpected&&await advanceMirror355(env)==='idle');
   const prior=await debt(db,'card',id);
   await db.prepare('DELETE FROM community_events WHERE id=?').bind(id).run();
   const off={...env,EVENT_DISCORD_DELIVERY:'off'};
   check('expired mirror queues cleanup even with posting disabled and holds the original pointer',
     prior.state==='known'&&prior.message_id===msg.id&&!prior.cleanup_requested&&await advanceMirror355(off)==='cleanup'&&
     (await debt(db,'card',id)).cleanup_requested===1&&JSON.parse(await state()).expired355===1&&await advanceMirror355(off)==='disabled');
   await provider('cleanup');
   const deleted=await cleanupPrivacyMessages(env);
   check('only confirmed provider cleanup releases the expired card receipt',
     deleted.removed===1&&!(await provider()).message&&(await debt(db,'card',id)).state==='removed'&&
     await advanceMirror355(off)==='expired'&&!await state());
   await reminderTests(env,check,o,r);
 }finally{
   await db.batch([clear(db,'card',id),db.prepare('DELETE FROM site_settings WHERE key IN (?,?)').bind(key,'raid-forum342:'+id),
     db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),db.prepare('DELETE FROM community_events WHERE id=?').bind(id)]);
 }
}

async function reminderTests(env,check,o,r){
 const db=env.DB,enabled=env.EVENT_DISCORD_REMINDERS;
 const test=async(mode,n)=>{
   const at=Math.floor(Date.now()/1000),id=('remind355'+n).padEnd(22,'s'),starts=at+(mode==='legacy'?1800:7200),retain=at+86400;
   const thread='80000000000003552'+n,key='raid-reminders355:'+id;
   const event={id,title:'Silent practice',starts_at:starts,retain,revision:1,duration_min:60};
   const post={state:'posted',starts,retain,revision:1,due:at-60,nonce:'a'.repeat(22),threadId:thread,messageId:thread,token:await forumPayload342(env,event)};
   post.proof=await sign(env.COOKIE_SECRET,'raid-forum342',JSON.stringify([id,o.id,o.birth,o.generation,o.version,1,starts,post.due,post.nonce,post.token]));
   const {name,content}=forumPreview342(event);
   await provider('ok',{thread:{id:thread,type:11,parent_id:FOREVER_RAID_SIGNUPS,owner_id:bot,guild_id:guild,name,thread_metadata:{archived:false,locked:false}},
     message:{id:thread,channel_id:thread,guild_id:guild,type:0,author:{id:bot,bot:true},mentions:[],mention_roles:[],mention_everyone:false,
      content,embeds:[],attachments:[],components:componentsOf(id,1,'',false,true)}});
   try{
     await db.batch([
       db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
         VALUES(?1,?1,?2,'Secret prep',?3,60,?3+3600,?4,?5,?5,?6)`).bind(id,event.title,starts,o.id,at,retain),
       db.prepare('INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,?)').bind('raid-forum342:'+id,JSON.stringify(post),at)
     ]);
     const [e]=await readCalendar219(env,o,id);
     const plan=(v='view',leads='',message='',actor=o)=>reminders355(env,actor,e,v,{leads,message});
     const preview=async lead=>(await plan('form',lead)).actions[0].value;
     const read=async()=>JSON.parse(await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first('value'));
     if(n===1){
       check('manual opt-in excludes a second one-hour notice, non-organizers and overlapping times',
         await denied(()=>plan('form','120,60'))&&await denied(()=>plan('form','120,119'))&&await denied(()=>plan('view','','',r))&&
         !await read()&&await advanceReminders355(env)==='idle');
       env.EVENT_DISCORD_REMINDERS='off';
       check('the existing delivery switch controls additional notice plans',!(await plan()).form&&await denied(()=>preview('120,15')));
       env.EVENT_DISCORD_REMINDERS='on';
     }
     if(n===1){
       const countdown=(await plan('countdown')).actions[0].value;
       const timerKey='raid-tools343:timers:'+id;
       await db.prepare('INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())').bind(timerKey,JSON.stringify({
         starts:e.starts_at,revision:e.revision,retain:Math.min(e.starts_at+60*e.duration_min,e.retain_until),
         times:[starts-900,starts-300,starts,null,null,null]})).run();
       try{
         check('channel countdown and eligible timer import both need explicit confirmation',
           countdown.includes('30,15:')&&(await plan('timerleads')).actions[0].value.startsWith('confirm:15:')&&!await read());
       }finally{await db.prepare('DELETE FROM site_settings WHERE key=?').bind(timerKey).run();}
     }
     const proof=await preview(mode==='legacy'?'30,15':'120,30,15');
     await plan(proof);
     if(n===1)check('dropping one time does not change anything until confirmed',
       (await plan('omit:30')).actions[0].value.startsWith('confirm:120,15:')&&await denied(()=>plan('omit:20')));
     if(n===1)check('three approved silent lead times are queued with one consent and no immediate post',
       (await read()).p.slots.length===3&&!(await provider()).posts&&await denied(()=>plan(proof)));
     await provider(mode==='erase'?'lost':mode);
     if(mode==='legacy'){
       await db.prepare(`INSERT INTO community_event_reminders(event_id,event_revision,starts_at,guild_id,channel_id,host,op_id,state,created_at,updated_at,retain_until)
          VALUES(?1,1,?2,?3,?4,'',?1,'armed',?5,?5,?6)`).bind(id,starts,guild,FOREVER_RAID_CHANNEL,at,retain).run();
       check('a delayed one-hour job blocks a conflicting later notice without consuming or editing the original',
         await advanceReminders355(env)==='held'&&!(await provider()).posts&&(await read()).p.slots[0].state==='held'&&
         (await db.prepare('SELECT state FROM community_event_reminders WHERE event_id=?').bind(id).first('state'))==='armed');
       return;
     }
     if(mode==='paired'){
       await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES(?, '{}',unixepoch())").bind('raid-tools343:transfer:'+id).run();
       check('a later paired roster blocks both automatic notice delivery and interactive plan changes',
          await advanceReminders355(env)==='held'&&!(await provider()).posts&&await denied(()=>preview('30')));
       return;
     }
     const sent=await Promise.all([advanceReminders355(env),advanceReminders355(env)]);
     const got=await provider('ok');
     if(mode==='erase'){
       const notice=await debt(db,'notice',id),slot=(await read()).p.slots[0];
       const request=await cleanupPrivacyMessages(env,o.id);
       await db.prepare('UPDATE community_events SET created_by=NULL WHERE id=?').bind(id).run();
       await db.prepare('DELETE FROM community_events WHERE id=?').bind(id).run();
       const off={...env,EVENT_DISCORD_REMINDERS:'off'};
       check('creator erasure adopts a lost silent reminder before anonymization and expiry cannot discard it',
          notice.state==='unknown'&&notice.purpose==='event_reminder'&&!request.removed&&
          (await debt(db,'notice',id)).cleanup_requested===1&&await advanceReminders355(off)==='cleanup'&&
          (await read()).p.slots[0].state==='unknown'&&await advanceReminders355(off)==='disabled');
       await settlePublic355(env,id,'notice',slot.nonce,'known',got.message.id);
       const adopted=await debt(db,'notice',id);
       await provider('cleanup');
       const done=await cleanupPrivacyMessages(env);
       check('late reminder acknowledgement after anonymization preserves cleanup and cannot revive a removed post',
          adopted.state==='known'&&adopted.cleanup_requested===1&&done.removed===1&&!(await provider()).message&&
          await denied(()=>settlePublic355(env,id,'notice',slot.nonce,'known',got.message.id))&&
          await advanceReminders355(off)==='expired'&&!await read());
       return;
     }
     if(mode==='lost'){
       check('lost notice readback stops the schedule without a blind retry or replacement',
         sent.includes('unknown')&&got.posts===1&&await advanceReminders355(env)==='idle'&&await denied(()=>preview('30')));
       await provider('foreign');
       check('the held reminder only resumes after an owned, exact message check',
         await denied(()=>plan('form','',got.message.id))&&!!await provider('ok')&&!!await plan('form','',got.message.id)&&
         (await read()).p.slots[0].state==='posted');
       return;
     }
     check('racing reminders create one silent notice in the approved room with a direct signup link',
       sent.includes('posted')&&got.posts===1&&got.message.flags===4100&&got.message.components[0].components[0].url.endsWith('/'+thread+'/'+thread)&&
       !JSON.stringify(got.message).includes(r.id)&&!(await db.prepare('SELECT 1 FROM community_event_reminders WHERE event_id=?').bind(id).first()));
     check('a sent lead cannot be replayed or scheduled again',await denied(()=>preview('120'))&&await advanceReminders355(env)==='idle');
     const cancel=(await plan('stop')).actions[0].value;
     await plan(cancel);
     check('stopping unsent notices keeps the original sent receipt without a repeated action',
       await denied(()=>plan(cancel))&&(await read()).p.slots.length===1&&(await read()).p.next===0&&(await provider()).posts===1);
   }finally{
     await db.batch([clear(db,'notice',id),db.prepare('DELETE FROM site_settings WHERE key IN (?,?,?)').bind(key,'raid-forum342:'+id,'raid-tools343:transfer:'+id),
       db.prepare('DELETE FROM community_events WHERE id=?').bind(id)]);
   }
 };
 try{
   env.EVENT_DISCORD_REMINDERS='on';await test('ok',1);await test('lost',2);await test('paired',3);await test('legacy',4);await test('erase',5);
 }finally{env.EVENT_DISCORD_REMINDERS=enabled;}
}
