import {finishApplication417} from './raid_applications417_runtime.mjs';
import {forumOperation342,advanceForum342,forumButton342} from '../src/raid-forum342';
import {sign} from '../src/site-core';
import {advanceSeries336,seriesDue336} from '../src/raid-series336';
import {handleRaidComponent} from '../src/community-event-buttons';
import {assertGuildAnswer219,executeGuildCommand219} from '../src/guild-commands219';
import {raidModal222} from '../src/raid-hub222';
import {matchesStarter348} from '../src/raid-forum-provider342';
import {componentsOf} from '../src/community-event-delivery';
import {OLYMPUS_FOREVER_ID,ASMONGOLD_ID,FOREVER_RAID_SIGNUPS} from '../src/forever-discord';
import {checkForumUi342} from './raid_forum_ui342_runtime.mjs';
import {checkForumRefresh375} from './raid_forum_refresh375_runtime.mjs';
import {EVENT_RETENTION_S} from '../src/community-events';

// Only the Miniflare outbound service handles this endpoint. All application
// code, incoming sessions, D1 writes and signed queue entries are real.
const fixture=async mode=>(await fetch('https://discord.com/__fixture/raid-forum342',{
 method:'POST',body:JSON.stringify({mode})
})).json();

export async function checkForum342(env,check,api,officerCookie,regularCookie,o,r){
 const db=env.DB,at=Math.floor(Date.now()/1000),start=at+14400,due=at+900,keys=[];
 const prev={EVENT_DISCORD_DELIVERY:env.EVENT_DISCORD_DELIVERY,FOREVER_RAID_CHANNEL_ID:env.FOREVER_RAID_CHANNEL_ID,SITE_ADMINS:env.SITE_ADMINS};
 const key=id=>'raid-forum342:'+id;
 const create=async(suffix,owner=o.id)=>{
   const id=('forum342'+suffix).padEnd(22,'z');
   await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
    VALUES(?1,?1,'Forum fixture test','Private instructions',?2,60,?2+3600,?3,?4,?4,?2+86400)`).bind(id,start,owner,at).run();
   keys.push(id);
   return id;
 };
 const read=async id=>{
   const raw=await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key(id)).first('value');
   return raw&&JSON.parse(raw);
 };
 const clear=id=>db.prepare('DELETE FROM site_settings WHERE key=?').bind(key(id)).run();
 const dispatch=(id,body)=>forumOperation342(env,o,id,1,body);
 const queue=async(label,raid)=>{
   const id=await create(label);
   if(raid)await db.prepare('UPDATE community_events SET title=?1,duration_min=?2,ends_at=starts_at+?2*60,retain_until=starts_at+?2*60+?3,details=?5 WHERE id=?4')
     .bind(raid.title,raid.minutes,EVENT_RETENTION_S,id,raid.details??'').run();
   const {token}=await dispatch(id,{action:'forumPreview',due});
   const saved=await dispatch(id,{action:'forumSchedule',due,token});
   if(saved?.state!=='queued')throw Error('Forum queue setup failed '+label);
   return id;
 };
 // Advance only our signed test fixture. The actual Worker clock and dispatch
 // checks run normally, without a test-time override in production code.
 const makeDue=async(id,tamper=false)=>{
   const entry=await read(id);
   entry.due=Math.floor(Date.now()/1000)-1;
   if(!tamper)entry.proof=await sign(env.COOKIE_SECRET,'raid-forum342',
      JSON.stringify([id,o.id,o.birth,o.generation,o.version,entry.revision,entry.starts,entry.due,entry.nonce,entry.token]));
   await db.prepare('UPDATE site_settings SET value=?1 WHERE key=?2').bind(JSON.stringify(entry),key(id)).run();
 };
 const path='/raid-planning';
 const get=(cookie,event)=>api(cookie,path+'?view=signup&event='+event,null,'GET',env);
 const web=(event,action,extra={},cookie=officerCookie,viewer=staff.viewer)=>api(cookie,path,{event,action,revision:1,viewer,...extra},'POST',env);
 let staff;
 try{
   env.EVENT_DISCORD_DELIVERY='on';
   const initial=await fixture('ok');
   const id=await create('web'),other=await create('staff',r.id);
   staff=(await get(officerCookie,id)).data;
   const member=(await get(regularCookie,id)).data;
   const team=await db.prepare("SELECT id,revision FROM community_events WHERE op_id LIKE 'team316:%' LIMIT 1").first();
   const preview=await web(id,'forumPreview',{due}),p=preview.data;
   check('guild creator can review the exact forum text without queuing, leaking private notes or posting',
     staff.canForum&&!member.canForum&&preview.status===200&&p.state==='none'&&!!p.token&&p.name.includes('Forum fixture')&&
     p.content.includes('Forum fixture')&&!p.content.includes(o.id)&&!p.content.includes('Private instructions')&&!(await read(id))&&
     (await fixture()).posts===initial.posts);
   const denied=async(event,action,extra,cookie,viewer)=>{
     const result=await web(event,action,extra,cookie,viewer);
     return [400,403,409].includes(result.status);
   };
   check('ordinary member, other staff, team occurrence, switched session and stale revision cannot schedule',
     await denied(id,'forumPreview',{due},regularCookie,member.viewer)&&await denied(other,'forumPreview',{due})&&
     !!team&&await denied(team.id,'forumPreview',{revision:team.revision,due})&&
     await denied(id,'forumSchedule',{due,token:p.token},officerCookie,member.viewer)&&
     await denied(id,'forumSchedule',{due,token:p.token,revision:2})&&!(await read(id)));
   check('consent binds an exact time at least five minutes ahead and five minutes before start',
     await denied(id,'forumPreview',{due:at+299})&&await denied(id,'forumPreview',{due:start-299})&&
     await denied(id,'forumSchedule',{due})&&await denied(id,'forumSchedule',{due:due+60,token:p.token})&&!(await read(id)));
   const blocked=await create('mentions');
   await db.prepare("UPDATE community_events SET title='Raid @everyone' WHERE id=?").bind(blocked).run();
   check('a mass mention in a guild raid title is rejected even at preview',
     await denied(blocked,'forumPreview',{due})&&!(await read(blocked)));
   const earlyClose=await create('deadline');
   await db.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
       VALUES(?,'updated',NULL,unixepoch(),json_array('signupDeadline332',225))`).bind(earlyClose).run();
   check('the current signup cutoff excludes a forum post at the exact moment of closure',
     await denied(earlyClose,'forumPreview',{due})&&(await web(earlyClose,'forumPreview',{due:due-60})).status===200);
   const saved=await web(id,'forumSchedule',{due,token:p.token}),stored=await read(id);
   await advanceForum342(env);
   check('explicit confirmation queues a signed job, keeps owner identity out of metadata and sends nothing early',
      saved.status===200&&saved.data.state==='queued'&&stored?.due===due&&!!stored.proof&&
      !JSON.stringify(stored).includes(o.id)&&!JSON.stringify(stored).includes(o.birth)&&(await fixture()).posts===initial.posts);
   const current=(await web(id,'forumPreview')).data;
   const badCancel=await denied(id,'forumCancel',{token:'q'.repeat(43)});
   const cancel=await web(id,'forumCancel',{token:saved.data.token});
   check('only a current cancellation token clears a queue and leaves the event unchanged',
     badCancel&&current.state==='queued'&&current.token===saved.data.token&&cancel.status===200&&cancel.data.state==='none'&&await denied(id,'forumSchedule',{due,token:p.token})&&
     (await web(id,'forumPreview')).data.state==='none'&&(await get(officerCookie,id)).data.revision===1);
   await clear(id);
   const extended=await queue('extended');
   const expire=id=>db.prepare("UPDATE site_settings SET value=json_set(value,'$.retain',unixepoch()-1) WHERE key=?").bind(key(id)).run();
   await expire(extended);
   await advanceForum342(env);
   const retained=await read(extended);
   check('an extended raid leaves the earlier schedule stale without blocking later work',
     retained.state==='stale'&&retained.retain===start+86400&&await advanceForum342(env)==='idle');
   await db.prepare('DELETE FROM community_events WHERE id=?').bind(extended).run();
   await expire(extended);
   await advanceForum342(env);
   check('expiry clears an orphaned job without publishing',!(await read(extended))&&(await fixture()).posts===initial.posts);
   const damaged=await queue('damaged');
   await makeDue(damaged);
   await db.prepare("UPDATE site_settings SET value=json_remove(value,'$.nonce') WHERE key=?").bind(key(damaged)).run();
   check('a malformed due receipt is retained but cannot publish or block the next due date',
     await advanceForum342(env)==='held'&&(await read(damaged)).state==='damaged'&&
     await advanceForum342(env)==='idle'&&(await fixture()).posts===initial.posts);
   await clear(damaged);
   for(const mode of ['edited','paused','proof','lostStaff','venue']){
     const id=await queue(mode);
     await makeDue(id,mode==='proof');
     if(mode==='edited')await db.prepare("UPDATE community_events SET revision=2,title='Changed' WHERE id=?").bind(id).run();
     if(mode==='paused')await db.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
       VALUES(?,'updated',NULL,unixepoch(),json_array('signupPause341'))`).bind(id).run();
     if(mode==='lostStaff')env.SITE_ADMINS='';
     if(mode==='venue')env.FOREVER_RAID_CHANNEL_ID=undefined;
     const result=await advanceForum342(env),after=await read(id);
     Object.assign(env,prev);
     const held=mode==='venue'?result==='disabled'&&after.state==='queued':
       mode==='edited'?result==='idle'&&after.state==='queued':after.state==='stale';
     check('a due job fails closed before sending for '+mode,held&&
       (await fixture()).posts===initial.posts);
     await clear(id);
   }
   for(const mode of ['wrong','denied','tags','quarantine','refused','malformed','unknown']){
     const id=await queue(mode);
     await makeDue(id);
     const before=await fixture(mode),failsBefore=['wrong','denied','tags','quarantine'].includes(mode);
     await advanceForum342(env);
     await advanceForum342(env);
     const after=await read(id),stats=await fixture('ok'),present=await dispatch(id,{action:'forumPreview'});
     check('no repeated forum submission on '+mode+' and no unconfirmed link or working buttons',
       after.state===(failsBefore?'refused':'unknown')&&present.state===after.state&&!present.url&&
       stats.posts===before.posts+(failsBefore?0:1)&&stats.reads===before.reads+(mode==='unknown'?2:0)&&
       !await forumButton342(env,id,1,stats.thread?.id??o.id,stats.thread?.id??o.id));
     await clear(id);
   }
   const quiet=await queue('targeted414');
   await db.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?1,'updated',NULL,unixepoch(),?2)")
     .bind(quiet,JSON.stringify(['raidTargeted414'])).run();
   await makeDue(quiet);
   const postedQuiet=await advanceForum342(env),quietMsg=(await fixture()).message;
   check('a targeted signup thread suppresses push notifications and mentions, with working RSVP controls',
     postedQuiet==='posted'&&quietMsg.flags===4096&&!quietMsg.allowed_mentions.parse.length&&quietMsg.components.length===3&&
     await forumButton342(env,quiet,1,quietMsg.id,quietMsg.id));
   await clear(quiet);
   await db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(quiet).run();
   const published=await queue('posted',{title:'Test | Sun · Hyjal Summit return (20) · PRIME B',minutes:180,details:'Private instructions'});
   const expected=await dispatch(published,{action:'forumPreview'});
   await makeDue(published);
   await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES('raid-defaults348:forever',?,unixepoch())").bind(JSON.stringify({idle:'4320'})).run();
   const before=await fixture();
   check('the existing recurrence tick recognizes due forum work',await seriesDue336(env));
   await Promise.all([advanceSeries336(env),advanceForum342(env)]);
   await advanceForum342(env);
   const result=await read(published),stats=await fixture(),t=stats.thread.id,msg=stats.message;
   await db.prepare("DELETE FROM site_settings WHERE key='raid-defaults348:forever'").run();
   check('the exact new signup thread inherits the reviewed 3-day inactivity limit',stats.thread.thread_metadata.auto_archive_duration===4320);
   const live=(await web(published,'forumPreview')).data;
   check('concurrent claims create exactly one scoped thread and verify the thread and starter before returning its link',
     result.state==='posted'&&result.threadId===t&&result.messageId===t&&live.state==='posted'&&
     live.url==='https://discord.com/channels/'+OLYMPUS_FOREVER_ID+'/'+t+'/'+t&&
     stats.posts===before.posts+1&&stats.reads===before.reads+2&&stats.unexpected===0&&
     stats.thread.name===expected.name&&msg.content===expected.content&&msg.flags===undefined&&JSON.stringify(msg.allowed_mentions)==='{"parse":[]}'&&
     await denied(published,'forumSchedule',{due,token:live.token})&&await denied(published,'forumCancel',{token:live.token}));
   check('only the recorded forum starter, raid and revision authorize an RSVP',
     await forumButton342(env,published,1,t,t)&&!await forumButton342(env,published,2,t,t)&&
     !await forumButton342(env,published,1,t,o.id)&&!await forumButton342(env,published,1,o.id,o.id)&&
     !await forumButton342(env,other,1,t,t));
   const yes=msg.components.flatMap(row=>row.components).find(c=>c.custom_id==='raid:rsvp:'+published+':1:yes');
   const click=async(channel,message,guild=OLYMPUS_FOREVER_ID)=>{
     const response=await handleRaidComponent(env,{type:3,guild_id:guild,channel_id:channel,member:{user:{id:r.id}},
       message:{id:message,channel_id:channel},data:{component_type:2,custom_id:yes.custom_id}});
     return (await response.json()).data;
   };
   const signup=()=>db.prepare('SELECT status FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(published,r.id).first('status');
   await click(t,t,ASMONGOLD_ID);await click(t,o.id);await click(FOREVER_RAID_SIGNUPS,FOREVER_RAID_SIGNUPS);
   const none=await signup(),reply=await click(t,t);
   check('legacy signup buttons request a complete application without recording an incomplete RSVP',
     !none&&(reply.flags&64)!==0&&!await signup()&&reply.components?.[0].components[0].placeholder==='Choose your role');
   const event=await db.prepare('SELECT id,revision,starts_at,duration_min,title FROM community_events WHERE id=?').bind(published).first();
   const legacy={...msg,components:componentsOf(published,1,'',false,true)};
   const buttons=msg.components.flatMap(row=>row.components);
   const press=async(choice,extra={})=>{
     const button=buttons.find(c=>c.custom_id==='r222:signup381:'+published+':1:'+choice);
     const i={type:3,guild_id:r.guild,channel_id:t,member:{user:{id:r.id}},message:{id:t,channel_id:t},
       data:{component_type:2,custom_id:button.custom_id},...extra};
     if(raidModal222(i,r))throw Error('Role selection must not open a modal');
     const answer=await executeGuildCommand219(env,r,i);
     assertGuildAnswer219(answer);
     return answer;
   };
   check('the signup starter has all legacy and role buttons, without exposing any player in the message',
     msg.components.length===3&&msg.components.slice(0,2).every(row=>row.components.length===5)&&
     msg.components[2].components[0].label.includes('visible by default')&&
     ![o.id,r.id,'Private instructions'].some(v=>JSON.stringify(msg).includes(v))&&
     matchesStarter348(event,t,stats.thread,msg)&&matchesStarter348(event,t,stats.thread,legacy)&&
     !matchesStarter348(event,t,stats.thread,{...msg,components:msg.components.slice(0,1)}));
   const readSignup=()=>db.prepare('SELECT raid_role,revision,status FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(published,r.id).first();
   const initialSignup=await readSignup();
   let held=0;
   for(const extra of [{guild_id:ASMONGOLD_ID},{member:{user:{id:o.id}}},{channel_id:o.id},{message:{id:t,channel_id:t,flags:64}}]){
     try{await press('tank',extra);}catch(err){if(String(err).includes('no longer current'))held++;}
   }
   const view=await press('view');
   check('a mismatched actor, venue or thread cannot RSVP and the private roster shortcut is read only',
     held===4&&JSON.stringify(await readSignup())===JSON.stringify(initialSignup)&&view.embeds[0].description.includes('<t:'+start+':F>')&&
     view.components.flatMap(row=>row.components).some(c=>c.label==='View roster'));
   for(const [choice,role] of [['tank','tank'],['healer','healer'],['melee','damage'],['bench','tank'],['ranged','damage']]){
     const result=await finishApplication417(env,r,await press(choice),choice),row=await readSignup();
     check('role shortcut goes through the real signup writer and private current readback for '+choice,
       row.status===(choice==='bench'?'tentative':'yes')&&row.raid_role===role&&
       result.content.includes('saved'));
   }
   const after=await fixture();
   check('responding from a forum starter does not publish a message, update the shared post or ping members',
     after.posts===stats.posts&&after.edits===stats.edits&&after.unexpected===stats.unexpected);
   await checkForumRefresh375({env,check,api,officerCookie,o,r,fixture,read,queue,makeDue,id:published,thread:t,start});
   await checkForumUi342(env,check,o,r);
 }finally{
   Object.assign(env,prev);
   await fixture('off');
   if(keys.length)await db.batch(keys.flatMap(id=>[
     db.prepare('DELETE FROM site_settings WHERE key=?').bind(key(id)),
     db.prepare('DELETE FROM community_events WHERE id=?').bind(id)
   ]));
 }
}
