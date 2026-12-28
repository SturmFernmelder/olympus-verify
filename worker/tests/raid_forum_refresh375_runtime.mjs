import {rsvpFixture417,finishApplication417} from './raid_applications417_runtime.mjs';
import {serverSlot397} from '../src/raid-server-time394';
import {advanceForum342,advanceForumRefresh375,forumButton342,reactionPost348} from '../src/raid-forum342';
import {seriesDue336,advanceSeries336} from '../src/raid-series336';
import {handleRaidComponent} from '../src/community-event-buttons';
import {captureGuildActor219} from '../src/guild-command-authority219';
import {OLYMPUS_FOREVER_ID,FOREVER_RAID_SIGNUPS,VERIFY_APP_ID} from '../src/forever-discord';
import {sign} from '../src/site-core';
import {matchesStarter348,forumPreview342,forumDisplay388} from '../src/raid-forum-provider342';
import {rsvpCalendar219} from '../src/guild-calendar219';
import {visibility382} from '../src/raid-visibility382';

export async function checkForumRefresh375({env,check,api,officerCookie,o,r,fixture,read,queue,makeDue,id,thread,start}){
  const db=env.DB,key='raid-forum342:'+id;
  const edit=async(eventId,revision,changes)=>{
    const result=await api(officerCookie,'/events/update',{eventId,revision,...changes},'POST',env);
    if(result.status!==200||result.data.event.revision!==revision+1)
      throw Error('Calendar edit failed: '+result.status+' '+result.data.error);
  };
  const registrations=async()=>JSON.stringify((await db.prepare('SELECT * FROM community_event_signups WHERE event_id=? ORDER BY discord_id').bind(id).all()).results);
  const click=async custom_id=>{
    const reply=await handleRaidComponent(env,{type:3,application_id:VERIFY_APP_ID,guild_id:OLYMPUS_FOREVER_ID,
      channel_id:thread,member:{user:{id:r.id}},message:{id:thread,channel_id:thread},data:{component_type:2,custom_id}});
    const data=(await reply.json()).data;
    if(!(data.flags&64))throw Error('Forum RSVP must remain private');
    if(/:(yes|tentative)$/.test(custom_id)){
      // The new private picker belongs to this click, not the actor who
      // started the separate publication scenario several seconds earlier.
      const now=Math.floor(Date.now()/1000);
      const actor=await captureGuildActor219(env,{type:3,application_id:VERIFY_APP_ID,guild_id:r.guild,
        member:{user:{id:r.id}},channel_id:thread,data:{component_type:3,custom_id:data.components[0].components[0].custom_id}},now,now);
      await finishApplication417(env,actor,data);
    }
    return JSON.parse(await registrations())[0];
  };
  const cardIsCurrent=async revision=>{
    const q=await read(id),reaction=await reactionPost348(env,id,revision);
    return q.state==='posted'&&q.revision===revision&&q.threadId===thread&&q.messageId===thread&&
      reaction?.thread===thread&&await forumButton342(env,id,revision,thread,thread);
  };
  // Signed pre-release receipt, older than the one-shot POST delivery window.
  // Only move fixture timestamps. Real database and Worker clocks remain unchanged.
  const save=q=>db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(JSON.stringify(q),key).run();
  const retry=()=>db.prepare("UPDATE site_settings SET value=json_remove(value,'$.refreshAfter') WHERE key=?").bind(key).run();
  const receipt=await read(id);
  receipt.due-=7200;
  receipt.proof=await sign(env.COOKIE_SECRET,'raid-forum342',
    JSON.stringify([id,o.id,o.birth,o.generation,o.version,receipt.revision,receipt.starts,receipt.due,receipt.nonce,receipt.token]));
  await save(receipt);
  const before=await fixture('manualTitle'),original=await registrations();
  check('previous three-hour raid retains a valid posted receipt and active signup before editing',
    before.message.content.includes('180 minutes')&&await cardIsCurrent(1)&&JSON.parse(original)[0]?.status==='yes');
  await edit(id,1,{durationMin:240});
  check('editing the raid invalidates its original posted buttons',!await forumButton342(env,id,1,thread,thread));
  check('changing the duration wakes the recurring worker while retaining the same signup',await seriesDue336(env)&&await registrations()===original);
  await save({...receipt,proof:'invalid'});
  await advanceForumRefresh375(env);
  const refused=await fixture();
  check('a damaged original signature cannot authorize a replacement or a rename',
    refused.edits===before.edits&&refused.renames===before.renames&&!await cardIsCurrent(2));
  await save({...receipt,nonce:undefined});
  await advanceForumRefresh375(env);
  const damaged=await fixture();
  check('an incomplete starter receipt is isolated without modifying Discord or blocking the next pass',
    damaged.edits===before.edits&&damaged.renames===before.renames&&await advanceForumRefresh375(env)==='idle');
  await save(receipt);
  await advanceForumRefresh375({...env,SITE_ADMINS:''});
  const former=await fixture();
  check('a revoked organizer cannot silently renew the previous posting grant',
    former.edits===before.edits&&former.renames===before.renames&&!await cardIsCurrent(2));
  await retry();
  for(const mode of ['wrongOwner','wrongParent','wrongAuthor','wrongButton','locked','unknown','quarantine']){
    await fixture(mode);
    await advanceForumRefresh375(env);
    const denied=await fixture('ok');
    check('holds an edited forum starter on '+mode+' without touching its signup or thread',
      denied.edits===before.edits&&denied.renames===before.renames&&denied.posts===before.posts&&
      !await forumButton342(env,id,2,thread,thread)&&await registrations()===original);
    await retry();
  }
  await Promise.all([advanceSeries336(env),advanceSeries336(env)]);
  const live=await fixture(),buttons=live.message.components.flatMap(row=>row.components);
  check('simultaneous ticks update the same three-hour starter and manually corrected heading once, without another post',
    live.edits===before.edits+1&&live.posts===before.posts&&live.renames===before.renames+1&&live.unexpected===0&&
    live.thread.id===thread&&live.message.id===thread&&live.message.channel_id===thread&&live.thread.name.includes('Hyjal Summit return')&&
    live.message.content===before.message.content.replace('180 minutes','4 hours (240 minutes)')
      .replace(serverSlot397(receipt.starts,receipt.starts+180*60),serverSlot397(receipt.starts,receipt.starts+240*60))&&await cardIsCurrent(2)&&
    await registrations()===original,{edits:live.edits,posts:live.posts,renames:live.renames});
  const buttonIds=buttons.filter(b=>b.custom_id.startsWith('raid:')).map(b=>b.custom_id);
  const roles=buttons.filter(b=>b.custom_id.startsWith('r222:')).map(b=>b.custom_id);
  check('refreshed starter has eleven enabled controls for the current revision and no mentions or private notes',
    buttons.length===11&&JSON.stringify(roles)===JSON.stringify(['tank','healer','melee','ranged','bench','view','cardinfo'].map(s=>'r222:signup381:'+id+':2:'+s))&&
    JSON.stringify(buttonIds)===JSON.stringify(['yes','tentative','no'].map(s=>'raid:rsvp:'+id+':2:'+s).concat('raid:remind:'+id+':2'))&&
    buttons.every(b=>!b.disabled)&&JSON.stringify(live.message.allowed_mentions)==='{"parse":[]}'&&!live.message.content.includes('Private instructions'));
  await click('raid:rsvp:'+id+':1:no');
  check('a click from a stale card preserves the original RSVP after repair',await registrations()===original);
  check('the new buttons reach the real RSVP and reminder writers',
    (await click(buttonIds[3])).remind_mention===1&&(await click(buttonIds[1])).status==='tentative'&&
    (await click(buttonIds[2])).status==='no'&&(await click(buttonIds[0])).status==='yes');
  await advanceForumRefresh375(env);
  const current=await fixture();
  check('a current post is left alone after attendee changes',current.edits===live.edits&&current.renames===live.renames);
  const unchanged=await registrations();
  // The test double applies the PATCH and loses its reply. A subsequent tick
  // must adopt the matching observed card instead of writing it again.
  await edit(id,2,{title:'Test Return | Hyjal Summit (20)',durationMin:210});
  await fixture('loseResponse');
  await advanceForumRefresh375(env);
  const lost=await fixture('ok');
  check('a lost edit response and failed readback cannot authorize new buttons',
    lost.edits===live.edits+1&&!await forumButton342(env,id,3,thread,thread));
  await retry();
  await advanceForumRefresh375(env);
  const settled=await fixture();
  check('recovery reads the updated Discord card and settles the correct revision without resending',
    settled.edits===lost.edits&&settled.thread.name.endsWith('Return | Hyjal Summit (20)')&&await cardIsCurrent(3));
  await edit(id,3,{durationMin:150});
  await fixture('pauseEdit');
  const inFlight=advanceForumRefresh375(env);
  try{
    await fixture('observeEdit');
    await edit(id,4,{durationMin:240});
  }finally{
    await fixture('finishEdit');
    await inFlight;
  }
  check('a change during the provider write cannot make the intermediate buttons active',
    !await forumButton342(env,id,4,thread,thread)&&!await forumButton342(env,id,5,thread,thread));
  await retry();
  await advanceForumRefresh375(env);
  const resolved=await fixture();
  check('the latest raid wins after a mid-write edit and every prior signup field survives',
    await cardIsCurrent(5)&&resolved.message.content.includes('4 hours (240 minutes)')&&resolved.posts===before.posts&&
    resolved.edits===settled.edits+2&&resolved.unexpected===0&&await registrations()===unchanged);
  const path='/raid-planning';
  const {data:{viewer}}=await api(officerCookie,path+'?view=signup&event='+id,null,'GET',env);
  const toggle=(action,revision)=>api(officerCookie,path,{action,revision,viewer,event:id},'POST',env);
  const close=await toggle('closeSignup',5);
  await advanceForumRefresh375(env);
  const closed=await fixture();
  check('closing signup removes controls from the same starter and retains the original signup',
    close.status===200&&closed.message.content.includes('**Signups closed**')&&closed.message.components.length===0&&
    closed.message.id===thread&&!await forumButton342(env,id,6,thread,thread)&&await registrations()===unchanged);
  const reopen=await toggle('reopenSignup',6);
  await advanceForumRefresh375(env);
  const reopened=await fixture();
  check('reopening restores only the current revision and its four-hour duration',
    reopen.status===200&&reopened.message.content.includes('4 hours (240 minutes)')&&
    reopened.message.components.length===3&&reopened.message.components.slice(0,2).every(r=>r.components.length===5)&&
    await cardIsCurrent(7)&&await registrations()===unchanged);
  const cancel=await api(officerCookie,'/events/cancel',{eventId:id,revision:7},'POST',env);
  await advanceForumRefresh375(env);
  const cancelled=await fixture();
  check('cancellation replaces the existing message with a cancellation and leaves all responses intact',
    cancel.status===200&&cancelled.message.id===thread&&cancelled.message.content.includes('**Raid cancelled**')&&
    cancelled.message.components.length===0&&cancelled.posts===before.posts&&cancelled.unexpected===0&&
    !await forumButton342(env,id,8,thread,thread)&&await registrations()===unchanged);
  // Exercise the same edit before first publication. No new approval time,
  // early post or second thread is permitted.
  const queued=await queue('future',{title:'Future Sunday',minutes:180}),initial=await read(queued);
  const due=await queue('today',{title:'Scheduled Sunday',minutes:180});
  await edit(queued,1,{durationMin:240});
  await edit(due,1,{durationMin:240});
  await makeDue(due);
  // Keep the future date first if ordered by age. Neither record can make
  // the other lose its original publication grant while its revision is stale.
  await db.prepare('UPDATE site_settings SET updated_at=1 WHERE key=?').bind('raid-forum342:'+queued).run();
  await advanceSeries336(env);
  await advanceSeries336(env);
  const updated=await read(queued);
  const now=await fixture();
  check('one due and one future edit converge without sending a stale or duplicate post',
    now.posts===before.posts+1&&now.message.content.includes('Scheduled Sunday')&&now.message.content.includes('240 minutes')&&
    await forumButton342(env,due,2,now.thread.id,now.message.id)&&!await forumButton342(env,due,1,now.thread.id,now.message.id));
  check('a future queue refresh retains its approved time and cannot publish early',
    updated.state==='queued'&&updated.due===initial.due&&updated.revision===2);
  await makeDue(queued);
  await advanceForum342(env);
  await advanceForum342(env);
  const next=await fixture(),t=next.thread.id;
  check('the edited queued date publishes once with a current working starter',
    next.posts===before.posts+2&&next.message.content.includes('Future Sunday')&&next.message.content.includes('240 minutes')&&
    next.message.content.includes('<t:'+start+':F>')&&t!==thread&&t!==now.thread.id&&
    await forumButton342(env,queued,2,t,t)&&!await forumButton342(env,queued,1,t,t));
  const artId=await queue('themed',{title:'Mount Hyjal | Test (20)',minutes:240,details:'Private instructions'});
  await makeDue(artId);
  await fixture('theme');
  await advanceForum342(env);
  const rich=await fixture(),m=rich.message,embed=m.embeds[0],forum=rich.thread.id;
  const row=await db.prepare('SELECT id,title,revision,starts_at,duration_min FROM community_events WHERE id=?').bind(artId).first();
  const match=value=>matchesStarter348(row,forum,rich.thread,value);
  check('Embed Links renders only the original approved text, one approved icon, and the signup and privacy controls',
    rich.posts===next.posts+1&&m.content===''&&m.embeds.length===1&&embed.description===forumDisplay388(row).content&&
    embed.thumbnail.url.endsWith('icon-spell_nature_forceofnature.jpg')&&m.components.length===3&&
    embed.url==='https://olympus.roachcouncil.com/?to='+encodeURIComponent('community/calendar/'+artId)&&
    !JSON.stringify(m).includes('Private instructions')&&match(m)&&await forumButton342(env,artId,1,forum,forum));
  check('original pre-clock starter still passes custody with the same buttons',match({...m,embeds:[{...embed,description:forumPreview342(row).content}]}));
  const providerEmbed=patch=>match({...m,embeds:[{...embed,id:1,content_scan_version:4,...patch}]});
  check('forum readback accepts numeric Discord embed ID and content scan metadata',providerEmbed({}));
  check('forum readback rejects malformed scan versions and unexpected embed metadata',
    ['4',4.5,-1].every(content_scan_version=>!providerEmbed({content_scan_version}))&&
    !providerEmbed({unexpected:4})&&!providerEmbed({thumbnail:{...embed.thumbnail,content_scan_version:4}})&&
    !providerEmbed({author:{...embed.author,content_scan_version:4}}));
  check('readback rejects altered art, hidden embeds, unknown fields, extra content, attachments and mentions',
    !match({...m,embeds:[{...embed,thumbnail:{url:'https://example.org/other'}}]})&&
    !match({...m,flags:4})&&!match({...m,embeds:[{...embed,url:'https://example.org/'}]})&&
    !match({...m,content:'extra'})&&!match({...m,attachments:[{}]})&&!match({...m,mention_everyone:true}));
  await edit(artId,1,{durationMin:120});
  await advanceForumRefresh375(env);
  const themed=await fixture('ok');
  check('calendar edits patch the approved embed and revision without re-posting',
    themed.posts===rich.posts&&themed.edits===rich.edits+1&&themed.message.id===forum&&
    themed.message.embeds[0].fields?.[0]?.name==='Signups · 0'&&
    themed.message.components[2]?.components[0]?.label==='Hide or show my name · visible by default'&&
    themed.message.embeds[0].description.includes('2 hours (120 minutes)')&&await forumButton342(env,artId,2,forum,forum));
  const rosterEvent={...row,revision:2,duration_min:120,roster382:(await read(artId)).roster382};
  const rosterEmbed=themed.message.embeds[0];
  const matchRoster=fields=>matchesStarter348(rosterEvent,forum,themed.thread,
    {...themed.message,embeds:[{...rosterEmbed,id:1,content_scan_version:4,fields}]});
  check('scan versions belong on the roster embed only, never within signup fields',
    matchRoster(rosterEmbed.fields)&&!matchRoster(rosterEmbed.fields.map(f=>({...f,content_scan_version:4}))));
  const artKey='raid-forum342:'+artId;
  const wake=()=>db.prepare("UPDATE site_settings SET value=json_remove(json_set(value,'$.checked382',0),'$.refreshAfter') WHERE key=?").bind(artKey).run();
  // The synthetic provider tracks the last post. Isolate this refresh from
  // the earlier two dates without modifying either calendar entry.
  await db.prepare("UPDATE site_settings SET value=json_set(value,'$.refreshAfter',unixepoch()+600) WHERE key IN (?,?)")
    .bind('raid-forum342:'+due,'raid-forum342:'+queued).run();
  await fixture('theme');
  await wake();
  check('periodic refresh never rewrites a matching card',await advanceForumRefresh375(env)==='unchanged'&&
    (await fixture()).edits===themed.edits);
  // Both dates are ready for a routine read. A previously closed thread
  // has the older attempt and should receive the single available slot.
  const otherKey='raid-forum342:'+due;
  await db.prepare(`UPDATE site_settings SET value=json_set(json_remove(value,'$.refreshAfter'),
      '$.checked382',0,'$.marker382',0,'$.generation382',(SELECT signup_generation FROM community_events WHERE id=?1)),
      updated_at=unixepoch()-400 WHERE key=?2`).bind(due,otherKey).run();
  await db.prepare(`UPDATE site_settings SET value=json_set(value,'$.checked382',0,'$.refreshAfter',unixepoch()-300),
      updated_at=unixepoch()-480 WHERE key=?`).bind(artKey).run();
  check('an expired retry gets a turn before a newer periodic read without another edit',
    await advanceForumRefresh375(env)==='unchanged'&&!(await read(artId)).refreshAfter&&
    (await fixture()).edits===themed.edits);
  await db.prepare("UPDATE site_settings SET value=json_set(value,'$.refreshAfter',unixepoch()+600) WHERE key=?")
    .bind(otherKey).run();
  const myAnswer=async()=>JSON.stringify(await db.prepare(
    'SELECT * FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(artId,r.id).first());
  const saved=await rsvpFixture417(env,r,artId,2,'tank');
  const namedResult=await advanceForumRefresh375(env),named=await fixture(),baseline=await myAnswer();
  check('an eligible signup updates the existing forum card with a name by default',
    saved&&namedResult==='updated'&&named.posts===themed.posts&&named.edits===themed.edits+1&&
    named.message.embeds[0].fields[0].name==='Signups · 1'&&!JSON.stringify(named.message.embeds).includes('1 private'));
  const hidden=await visibility382(env,r,artId,2,'hide');
  const hiddenResult=await advanceForumRefresh375(env),masked=await fixture();
  check('hiding without a new signup revision refreshes the same card without a ping or a second signup',
    hidden===false&&hiddenResult==='updated'&&masked.posts===named.posts&&masked.edits===named.edits+1&&
    masked.message.id===forum&&JSON.stringify(masked.message.embeds).includes('1 private')&&
    JSON.stringify(masked.message.allowed_mentions)==='{"parse":[]}'&&await myAnswer()===baseline);
  await wake();
  const redacted=await advanceForumRefresh375({...env,SITE_ADMINS:''});
  const cleared=await fixture();
  check('revoked publisher can only lose the signed roster without publishing or rewriting the signup',
    redacted==='redacted'&&cleared.message.id===forum&&cleared.posts===themed.posts&&
    cleared.message.embeds[0].fields===undefined&&cleared.message.components.length===2&&
    cleared.message.embeds[0].description===themed.message.embeds[0].description);
  await wake();
  await fixture('ok');
  await edit(artId,2,{durationMin:90});
  await advanceForumRefresh375(env);
  const plain=await fixture();
  check('losing Embed Links clears the old embed and retains the same working thread',
    plain.posts===rich.posts&&plain.edits===cleared.edits+1&&plain.message.embeds.length===0&&
    plain.message.content.includes('90 minutes')&&await forumButton342(env,artId,3,forum,forum));
  // The provider models one thread. Park the other synthetic dates while
  // checking a public occurrence and its signed pre-.388 representation.
  await db.prepare("UPDATE site_settings SET value=json_set(value,'$.refreshAfter',unixepoch()+600) WHERE key=?").bind(artKey).run();
  const night={title:'Summit patrol',minutes:240,details:'Meet on the mountain · 10/20\n@everyone https://example.org\nPassword: hidden'};
  const friday=forumDisplay388({id,revision:1,starts_at:Date.UTC(2027,0,2,2)/1000,duration_min:240,title:night.title});
  check('Friday evening in Chicago remains Friday in the thread heading after UTC midnight',
    friday.name==='Fri, Jan 1 CT · Summit patrol'&&friday.content.includes('<t:'+Date.UTC(2027,0,2,2)/1000+':F>'));
  check('the signup starter shows the next day for a four-hour midnight finish',
    /Server Fri, Jan 1, 2027.*8:00.*PM CST.*Sat, Jan 2, 2027.*12:00.*AM CST/.test(friday.content));
  const date=await queue('parity',night),notice='raid-forum342:'+date;
  await makeDue(date);
  await fixture('theme');
  await advanceForum342(env);
  const original388=await fixture(),posted388=await read(date);
  const projected=m=>m.embeds[0].description;
  check('the initial thread has a Central date but no free text until Discord ownership is confirmed',
    original388.thread.name.endsWith(' CT · Summit patrol')&&posted388.state==='posted'&&!posted388.copy388&&
    !/Meet on|hidden|example.org|@everyone|roster refresh/.test(projected(original388.message)));
  await advanceForumRefresh375(env);
  const firstRefresh=await fixture(),published=await read(date),compact=projected(firstRefresh.message);
  check('only a settled thread gains screened activities with no mention, URL, secret or raw copy in the receipt',
    firstRefresh.posts===original388.posts&&firstRefresh.edits===original388.edits+1&&compact.includes('Meet on the mountain · 10/20')&&
    !/@everyone|example.org|hidden/.test(compact)&&JSON.stringify(firstRefresh.message.allowed_mentions)==='{"parse":[]}'&&
    !!published.copy388&&!JSON.stringify(published).includes('Meet on'));
  const untouched=await rsvpFixture417(env,r,date,1,'tank');
  const fingerprint=async()=>JSON.stringify(await db.prepare('SELECT * FROM community_event_signups WHERE event_id=?').bind(date).all().then(r=>r.results));
  const firstAnswer=await fingerprint();
  // Simulate a .396 details receipt before the first refresh. Rebuild the
  // MAC from its actual old lines, independently of the current renderer.
  const legacyText=compact.replace(/\nServer [^\n]+(?=\nUse the signup buttons)/,'');
  const oldSeal=text=>sign(env.COOKIE_SECRET,'forum-copy388',
    JSON.stringify([OLYMPUS_FOREVER_ID,FOREVER_RAID_SIGNUPS,date,published.threadId,1,text]));
  const setCopy=seal=>db.prepare("UPDATE site_settings SET value=json_set(value,'$.copy388',?1) WHERE key=?2").bind(seal,notice).run();
  const legacySeal=await oldSeal(legacyText);
  await setCopy(legacySeal);
  const legacySource=await reactionPost348(env,date,1);
  const legacyMessage=structuredClone(firstRefresh.message);
  legacyMessage.embeds[0].description=legacyText;
  check('a pre-clock signed details receipt remains usable by mirrors and reminders before refresh',
    legacyText!==compact&&legacySeal!==published.copy388&&legacySource?.thread===published.threadId&&
    matchesStarter348(legacySource.event,legacySource.thread,firstRefresh.thread,legacyMessage));
  await setCopy(await oldSeal(legacyText+' changed'));
  check('a signed but different details projection cannot supply a reaction source',await reactionPost348(env,date,1)===null);
  await setCopy(published.copy388);
  check('current clocked details remain usable after legacy reads', (await reactionPost348(env,date,1))?.thread===published.threadId);
  const prior=await fixture('priorUtc');
  await db.prepare("UPDATE site_settings SET value=json_remove(value,'$.ct388','$.copy388','$.clearSeal382') WHERE key=?").bind(notice).run();
  await advanceForumRefresh375(env);
  const fixed=await fixture(),evidence=await read(date),post=await reactionPost348(env,date,1);
  check('same-revision legacy UTC starter gets the local date and notes once with the original approval, controls and RSVP',
    untouched&&prior.thread.name.includes(' UTC · ')&&fixed.thread.name===original388.thread.name&&fixed.posts===prior.posts&&
    fixed.edits===prior.edits+1&&fixed.renames===prior.renames+1&&projected(fixed.message)===compact&&
    evidence.proof===published.proof&&evidence.copy388===published.copy388&&post?.thread===prior.thread.id&&
    matchesStarter348(post.event,post.thread,fixed.thread,fixed.message)&&await fingerprint()===firstAnswer);
  const altered=structuredClone(fixed.message);
  altered.embeds[0].description=compact.replace('Server ','Server late ');
  check('a changed server label is never accepted as our approved post',
    !matchesStarter348(post.event,post.thread,fixed.thread,altered));
  const update=()=>db.prepare("UPDATE site_settings SET value=json_remove(json_set(value,'$.checked382',0),'$.refreshAfter') WHERE key=?").bind(notice).run();
  const privacy='discordDirectoryHidden',priorPrivacy=await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(privacy).first();
  try{
    const renamed=await fixture('renameOnly');
    await db.prepare(`INSERT INTO site_settings(key,value,updated_at) VALUES(?1,?2,unixepoch())
      ON CONFLICT(key) DO UPDATE SET value=excluded.value`).bind(privacy,JSON.stringify({[o.id]:o.birth})).run();
    await update();
    const hidden=await advanceForumRefresh375(env),scrub=await fixture();
    check('a same-revision opt-out removes public details and preserves a moderator label, signup and silence',
      hidden==='updated'&&scrub.edits===fixed.edits+1&&!projected(scrub.message).includes('Meet on')&&scrub.posts===fixed.posts&&
      scrub.thread.name===renamed.thread.name&&scrub.renames===fixed.renames&&
      !scrub.message.allowed_mentions.parse.length&&await fingerprint()===firstAnswer);
  }finally{
    if(priorPrivacy)await db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(priorPrivacy.value,privacy).run();
    else await db.prepare('DELETE FROM site_settings WHERE key=?').bind(privacy).run();
  }
  await update();
  await advanceForumRefresh375(env);
  await edit(date,1,{details:'Gather near the portal'});
  await fixture('loseResponse');
  await advanceForumRefresh375(env);
  const interrupted=await fixture('theme');
  await update();
  await advanceForumRefresh375(env);
  const accepted=await fixture();
  check('lost details PATCH is reconciled against the signed staged copy without replaying it or touching responses',
    projected(accepted.message).includes('Gather near the portal')&&accepted.edits===interrupted.edits&&
    accepted.posts===fixed.posts&&await forumButton342(env,date,2,post.thread,post.thread)&&await fingerprint()===firstAnswer);
  await update();
  const gone=await advanceForumRefresh375({...env,SITE_ADMINS:''}),redaction=await fixture();
  check('revocation removes both signed projections but keeps the original public time and signup',
    gone==='redacted'&&!projected(redaction.message).includes('Gather near')&&!redaction.message.embeds[0].fields&&
    redaction.posts===fixed.posts&&await fingerprint()===firstAnswer);
}
