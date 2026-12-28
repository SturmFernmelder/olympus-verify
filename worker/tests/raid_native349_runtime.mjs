import {applicationFixture417} from './raid_applications417_runtime.mjs';
import {advanceNative349,ensureNative384,native349,nativeLink384} from '../src/raid-native349';
import {checkNative384} from './raid_native384_runtime.mjs';
import {raidHub222} from '../src/raid-hub222';
import {readCalendar219} from '../src/guild-calendar219';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {calendarSignals384,seriesDue336} from '../src/raid-series336';
import {distribute384} from '../src/event-dispatch384';
import {sign} from '../src/site-core';
import {OLYMPUS_FOREVER_ID,VERIFY_APP_ID} from '../src/forever-discord';

const provider=async(mode,other)=>(await fetch('https://discord.com/__fixture/raid-native349',{
  method:'POST',body:JSON.stringify({mode,other})
})).json();
const refused=async f=>{try{await f();return false;}catch{return true;}};
// Move only this synthetic receipt's clock. Each case starts from the actual
// successful Discord write and its failed confirmation, never a forged result.
async function ageReceipt(env,id,receipt,age=60){
  const due=Math.floor(Date.now()/1000)-age;
  const at=due-((receipt.terminalRetryAt??receipt.at)-receipt.at);
  const q={...receipt,at,seal:undefined};
  if(receipt.terminalRetryAt)q.terminalRetryAt=due;
  const seal=await sign(env.COOKIE_SECRET,'raid-native-receipt349',JSON.stringify([OLYMPUS_FOREVER_ID,VERIFY_APP_ID,id,q]));
  await env.DB.prepare('UPDATE site_settings SET value=?,updated_at=? WHERE key=?')
    .bind(JSON.stringify({...q,seal}),at,'raid-native349:'+id).run();
}

async function checkDelayedCreation(env,check,o,at,before,older){
  const db=env.DB,id='late352'.padEnd(22,'b'),key='raid-native349:'+id;
  const receipt=async()=>JSON.parse((await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first()).value);
  const call=async value=>native349(env,o,(await readCalendar219(env,o,id))[0],value,{});
  // The availability test leaves its newly scheduled raid eligible for
  // first publication. Isolate the minute signal and restore that fixture.
  const other=await db.prepare(`UPDATE community_events SET publication_closed=1
    WHERE title='Final poll raid' AND status='scheduled' AND publication_closed=0 RETURNING id`).all();
  // Earlier synthetic seat and transfer tests delete their dates without
  // running a sweep. Drain just those orphaned approval timers so this
  // assertion observes real delivery signals for every remaining date.
  await db.prepare(`DELETE FROM site_settings WHERE key GLOB 'raid-approval417:*'
    AND NOT EXISTS(SELECT 1 FROM community_event_changes h JOIN community_events e ON e.id=h.event_id
      WHERE site_settings.key='raid-approval417:'||h.id)`).run();
  await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
    VALUES(?1,?1,'Delayed date','Meet at the entrance.',?2,90,?2+5400,?3,?4,?4,?2+2597400)`).bind(id,at+28800,o.id,at).run();
  try{
    await provider('ok');
    const preview=await call('create');
    await provider('limited-readback');
    await call(preview.actions[0].value);
    const created=await provider(),pending=await receipt();
    check('A confirmed POST with a limited readback waits for a later tick on the exact returned ID',
      created.trace.join()==='inventory,post,detail'&&pending.mode==='unknown'&&pending.id===created.last.id&&
      pending.pendingStatus===1&&await advanceNative349(env)==='idle');
    await ageReceipt(env,id,pending);
    await provider('ok');
    check('One later read confirms the new listing and never repeats the POST',
      await advanceNative349(env)==='live'&&await advanceNative349(env)==='idle'&&
      (await provider()).trace.join()==='detail'&&(await receipt()).mode==='live');
    await db.prepare("UPDATE community_events SET revision=revision+1,title='Hyjal return' WHERE id=?").bind(id).run();
    check('A safe title edit on a confirmed listing appears in the organizer’s pending changes',
      (await call('view')).lines.some(l=>l.includes('Title change pending')));
    await provider('single-read');
    const renamed=await advanceNative349(env),renamedEvent=await provider();
    check('A title-only calendar edit updates the original Discord listing once, preserving creator, location and time',
      renamed==='live'&&renamedEvent.trace.join()==='detail,inventory,patch,detail'&&renamedEvent.last.id===created.last.id&&
      renamedEvent.last.name==='Hyjal return'&&renamedEvent.last.scheduled_start_time===created.last.scheduled_start_time&&
      renamedEvent.last.scheduled_end_time===created.last.scheduled_end_time&&renamedEvent.last.creator_id===created.last.creator_id&&
      renamedEvent.last.entity_metadata.location===created.last.entity_metadata.location&&renamedEvent.last.description===created.last.description&&
      renamedEvent.last.description.includes('Meet at the entrance.')&&!renamedEvent.patch.includes('description')&&
      await advanceNative349(env)==='idle');
    await db.prepare("INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at) VALUES(?,?,'yes','accepted',?,unixepoch())")
      .bind(id,o.id,at+28800).run();
    const reply=async()=>JSON.stringify(await db.prepare('SELECT * FROM community_event_signups WHERE event_id=?').bind(id).first());
    const original=await reply();
    await db.prepare("UPDATE community_events SET revision=revision+1,status='cancelled' WHERE id=?").bind(id).run();
    await provider('limited-readback');
    const closing=await advanceNative349(env),cancel=await receipt();
    check('A verified cancellation response waits for independent confirmation after a 429',
      closing==='unknown'&&cancel.mode==='unknown'&&cancel.pendingStatus===4&&cancel.id===created.last.id&&
      (await provider()).trace.join()==='detail,inventory,patch,detail'&&await advanceNative349(env)==='idle');
    const calendarDue=async()=>(await calendarSignals384(env,false)).calendar;
    check('No calendar dispatch before the first cancellation check is due',!await calendarDue());
    await provider('ok');
    const waiting=await call('view');
    check('The organizer sees a pending cancellation and cannot consume the automatic check manually',
      waiting.lines.some(l=>/cancel/i.test(l))&&!waiting.actions.some(a=>a.value==='recover')&&
      await refused(()=>call('recover'))&&!(await provider()).trace.length);
    for(const mode of ['missing','wrong-id','foreign','drift','started','quarantine']){
      await ageReceipt(env,id,cancel);
      await provider(mode);
      const outcome=await advanceNative349(env),held=await receipt();
      check('A '+mode+' result cannot confirm a cancellation or authorize a retry',
        outcome==='unknown'&&held.mode==='unknown'&&!held.pendingStatus&&!held.terminalRetryAt&&
        await advanceNative349(env)==='idle'&&!await calendarDue());
    }
    await ageReceipt(env,id,cancel);
    await provider('unavailable');
    await distribute384(env);
    const unavailable=await receipt();
    check('An unavailable organizer lookup defers confirmation without reading the event or repeating the change',
      unavailable.pendingStatus===4&&unavailable.terminalAttempts===1&&!(await provider()).trace.length);
    await ageReceipt(env,id,unavailable);
    await provider('ok');
    check('The slower fallback can confirm the exact cancellation after the organizer becomes available',
      await advanceNative349(env)==='closed'&&(await provider()).trace.join()==='detail'&&(await receipt()).id===cancel.id);
    // Race the regular five-minute fallback against the faster calendar check.
    // Each simulated tick starts from the receipt actually saved by its predecessor.
    let current=cancel,stale;
    for(const [i,mode] of ['limited-detail','stale-cancel','limited-detail','limited-detail'].entries()){
      await ageReceipt(env,id,current);
      await provider(mode);
      check('An accepted cancellation wakes the minute scheduler for read '+(i+1),await calendarDue()===1);
      if(!i)await Promise.all([distribute384(env),advanceNative349(env)]);
      else await distribute384(env);
      current=await receipt();
      check('Read '+(i+1)+' uses one detail GET, with no immediate repeat in either lane',
        current.mode==='unknown'&&current.id===cancel.id&&await advanceNative349(env)==='idle'&&
        !await calendarDue()&&(await provider()).trace.join()==='detail');
      if(i<3)check('Temporary failure '+(i+1)+' keeps the exact target and a future read time',
        current.pendingStatus===4&&current.terminalAttempts===i+1&&current.terminalRetryAt>Math.floor(Date.now()/1000));
      if(i===1)stale=current;
    }
    check('Four failed checks return the cancellation to attended readback only',
      !current.pendingStatus&&!current.terminalRetryAt&&(await call('view')).actions.some(a=>a.value==='recover'));
    // Replay the transient case with a healthy provider. An older, unrelated
    // cleanup is waiting in the slow queue and must remain untouched.
    await ageReceipt(env,id,stale);
    await db.batch([
      db.prepare('UPDATE community_events SET retain_until=unixepoch() WHERE id=?').bind(older),
      db.prepare('UPDATE site_settings SET updated_at=unixepoch()-4900 WHERE key=?').bind('raid-native349:'+older)
    ]);
    await provider('ok');
    await distribute384(env);
    check('An exact read settles the original cancellation ahead of unrelated five-minute work',
      (await receipt()).mode==='closed'&&!await calendarDue()&&await advanceNative349(env)==='expired'&&
      await advanceNative349(env)==='idle');
    const after=await provider(),done=await receipt();
    check('The original accepted signup survives every cancellation read',original!=='null'&&await reply()===original);
    check('One POST and two PATCHes cover the rename and the delayed creation and cancellation confirmations',
      after.trace.join()==='detail'&&after.posts===before.posts+1&&after.writes===before.writes+3&&
      !after.unexpected&&done.id===created.last.id&&done.mode==='closed'&&!done.pendingStatus);
    await checkAutomaticTerminal405(env,check,o,at);
  }finally{
    await db.batch([db.prepare('DELETE FROM site_settings WHERE key=?').bind(key),
      db.prepare('UPDATE community_events SET publication_closed=0 WHERE id IN (SELECT value FROM json_each(?))')
        .bind(JSON.stringify(other.results.map(e=>e.id))),
      db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_events WHERE id=?').bind(id)]);
  }
}

async function checkAutomaticTerminal405(env,check,o,at){
  const db=env.DB,id='terminal405'.padEnd(22,'r'),key='raid-native349:'+id;
  const read=async()=>JSON.parse(await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first('value'));
  await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
    VALUES(?1,?1,'Automatic cancellation','Meet at the entrance.',?2,90,?2+5400,?3,?4,?4,?2+2597400)`).bind(id,at+36000,o.id,at).run();
  try{
    await provider('ok');
    const posted=await ensureNative384(env,id,1);
    await db.prepare("UPDATE community_events SET status='cancelled',revision=2 WHERE id=?").bind(id).run();
    await provider('limited-readback');
    const result=await advanceNative349(env),pending=await read(),initial=await provider();
    check('An automatic date retains the confirmed cancellation target',
      posted.state==='live'&&result==='unknown'&&pending.automatic&&pending.pendingStatus===4&&pending.id===posted.id);
    for(const [mode,age] of [['ok',5401],['deny',60],['organizer-left',60]]){
      await ageReceipt(env,id,pending,age);
      await provider(mode);
      await distribute384(env);
      const held=await read();
      check('Expired or unauthorized automatic confirmation stops before reading the listing '+mode,
        held.mode==='unknown'&&!held.pendingStatus&&!(await provider()).trace.length);
    }
    await ageReceipt(env,id,pending);
    await provider('unavailable');
    await distribute384(env);
    const unavailable=await read();
    check('Automatic organizer read outage is retryable',unavailable.pendingStatus===4&&unavailable.terminalAttempts===1);
    await ageReceipt(env,id,unavailable);
    await provider('ok');
    await distribute384(env);
    const final=await read(),after=await provider();
    check('An automatic cancellation follows the original ID without another write',
      final.mode==='closed'&&final.id===posted.id&&after.trace.join()==='detail'&&after.writes===initial.writes);
  }finally{
    await db.batch([db.prepare('DELETE FROM site_settings WHERE key=?').bind(key),
      db.prepare('DELETE FROM community_events WHERE id=?').bind(id)]);
  }
}

async function checkRapidEdits388(env,check,o,at,api,officerCookie,regularCookie){
  const db=env.DB,id='rapid388'.padEnd(22,'c'),key='raid-native349:'+id,start=at+2*86400;
  const receipt=async()=>JSON.parse(await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first('value'));
  const signups=async()=>JSON.stringify((await db.prepare('SELECT * FROM community_event_signups WHERE event_id=?').bind(id).all()).results);
  const edit=async(revision,changes)=>{
    const res=await api(officerCookie,'/events/update',{eventId:id,revision,...changes},'POST',env);
    check('Calendar accepts rapid edit '+revision,res.status===200&&res.data.event.revision===revision+1);
  };
  await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
    VALUES(?1,?1,'First ascent','Meet at the entrance.',?2,90,?2+5400,?3,?4,?4,?2+2597400)`).bind(id,start,o.id,at).run();
  try{
    const signup=await api(regularCookie,'/events/rsvp',{eventId:id,status:'yes',...applicationFixture417('healer'),eventRevision:1,revision:0},'PUT',env);
    const original=await signups(),before=await provider('limited-readback');
    const creation=await ensureNative384(env,id,1),post=await receipt();
    check('A successful POST awaiting its GET holds one listing with an existing signup',
      signup.status===200&&JSON.parse(original).length===1&&creation.state==='unknown'&&post.pendingStatus===1&&
      post.id===(await provider()).last.id&&post.draft&&post.revision===1);
    const startsAt=new Date((start+3600)*1000).toISOString();
    await edit(1,{startsAt});
    await ageReceipt(env,id,post);
    await provider('ok');
    const result=await advanceNative349(env),first=await receipt(),verified=await provider();
    check('A later time cannot inherit the link while the exact old listing is confirmed read-only',
      result==='live'&&first.revision===1&&first.id===post.id&&first.copy===post.draft&&first.digest===post.target&&
      !first.pendingStatus&&verified.trace.join()==='detail'&&verified.writes===before.writes+1&&
      !await nativeLink384(env,id,2)&&(await ensureNative384(env,id,2)).state==='held'&&await seriesDue336(env));
    await provider('lost-readback');
    const moved=await advanceNative349(env),patch=await receipt(),sent=await provider();
    check('The next tick updates the same clock exactly once and requires separate confirmation',
      moved==='unknown'&&patch.revision===2&&patch.id===post.id&&patch.pendingStatus===1&&
      sent.trace.join()==='detail,inventory,patch,detail'&&sent.last.scheduled_start_time===startsAt);
    await edit(2,{details:'Meet at the fountain.'});
    for(const mode of ['foreign','wrong-id','drift','quarantine']){
      await ageReceipt(env,id,patch);
      await provider(mode);
      const held=await advanceNative349(env),after=await provider();
      check('Newer notes do not override '+mode+' during delayed confirmation',
        held==='unknown'&&!(await receipt()).pendingStatus&&await advanceNative349(env)==='idle'&&
        after.writes===sent.writes&&after.posts===sent.posts&&!await nativeLink384(env,id,3));
    }
    await ageReceipt(env,id,patch);
    await provider('ok');
    const confirmed=await advanceNative349(env),second=await receipt();
    check('An intervening description edit leaves the verified prior time queued for a fresh pass',
      confirmed==='live'&&second.revision===2&&second.copy===patch.draft&&second.digest===patch.target&&
      (await provider()).trace.join()==='detail'&&!await nativeLink384(env,id,3)&&await seriesDue336(env));
    await provider('ok');
    const updated=await advanceNative349(env),last=await provider();
    check('The original listing catches up with only a description PATCH and every saved signup unchanged',
      updated==='live'&&await advanceNative349(env)==='idle'&&await nativeLink384(env,id,3)===post.id&&
      last.trace.join()==='detail,inventory,patch,detail'&&last.patch.join()==='description'&&
      last.last.id===post.id&&last.last.scheduled_start_time===startsAt&&last.last.description.includes('Meet at the fountain.')&&
      last.posts===before.posts+1&&last.writes===before.writes+3&&!last.unexpected&&await signups()===original);
    await edit(3,{durationMin:105});
    await provider('lost-readback');
    const delayed=await advanceNative349(env),duration=await receipt();
    check('A delayed duration PATCH seals the current organizer edit',
      delayed==='unknown'&&duration.pendingStatus===1&&duration.revision===4&&duration.pendingEdit>0);
    await edit(4,{roleTargets:{tank:1,healer:2,damage:7}});
    await ageReceipt(env,id,duration);
    await provider('ok');
    const prior=await advanceNative349(env),baseline=await receipt();
    check('A role-target edit advances the calendar without invalidating the confirmed Discord copy',
      prior==='live'&&baseline.revision===4&&baseline.id===post.id&&baseline.copy===duration.draft&&
      baseline.digest===duration.target&&!await nativeLink384(env,id,5)&&(await provider()).trace.join()==='detail');
    await provider('ok');
    check('The scheduler checks that identical target without another PATCH',
      await advanceNative349(env)==='unchanged'&&await nativeLink384(env,id,5)===post.id&&
      (await provider()).trace.join()==='detail'&&(await provider()).writes===last.writes+1);
    await edit(5,{startsAt:new Date((start+7200)*1000).toISOString()});
    await provider('ok');
    const next=await advanceNative349(env),after=await provider();
    check('The next clock edit still updates the original listing once without touching signups',
      next==='live'&&await nativeLink384(env,id,6)===post.id&&after.posts===last.posts&&after.writes===last.writes+2&&
      after.last.id===post.id&&after.last.scheduled_start_time===new Date((start+7200)*1000).toISOString()&&
      await advanceNative349(env)==='idle'&&await signups()===original);
  }finally{
    await db.prepare("DELETE FROM site_settings WHERE key='raid-move416:'||?").bind(id).run();
    await db.batch([db.prepare('DELETE FROM site_settings WHERE key=?').bind(key),
      db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_events WHERE id=?').bind(id)]);
  }
}

export async function checkNative349(env,check,o,r,api,officerCookie,regularCookie){
  const db=env.DB,at=Math.floor(Date.now()/1000),was=env.EVENT_DISCORD_DELIVERY;
  const id='native349'.padEnd(22,'a'),key='raid-native349:'+id;
  const read=async()=>(await readCalendar219(env,o,id))[0];
  const call=async(value='view',actor=o)=>native349(env,actor,await read(),value,{});
  const action=async op=>(await call(op)).actions[0].value;
  const receipt=async()=>JSON.parse((await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first()).value);
  const press=async(custom_id,value)=>{
    const answer=await raidHub222(env,o,{type:3,guild_id:o.guild,data:{custom_id,component_type:value?3:2,...(value?{values:[value]}:{})}});
    assertGuildAnswer219(answer);
    return answer.components.flatMap(row=>row.components);
  };
  await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
    VALUES(?1,?1,'Native date','Bring a spare shield.',?2,90,?2+5400,?3,?4,?4,?2+2597400)`).bind(id,at+14400,o.id,at).run();
  try{
    env.EVENT_DISCORD_DELIVERY='on';
    await provider('ok');
    const get=async cookie=>(await api(cookie,'/raid-planning?view=signup&event='+id,null,'GET',env)).data;
    const owner=await get(officerCookie),member=await get(regularCookie);
    const web=(cookie,viewer,value)=>api(cookie,'/raid-planning',{viewer,action:'operation343',event:id,revision:1,tool:'native',value,fields:{}},'POST',env);
    check('Native events appear on the verified organizer site only',owner.tools.some(t=>t.key==='native')&&
      !member.tools.some(t=>t.key==='native')&&(await web(regularCookie,member.viewer,'create')).status!==200&&
      await refused(()=>call('view',r)));
    const menu=await press(['r222',o.id,o.deadline,'raidops',id,1,2].join(':'));
    const open=await press(menu.find(b=>b.label==='Discord Scheduled Event').custom_id);
    const preview=await press(open[0].custom_id,'create');
    check('Discord preview remains private and has no effect',preview[0].options[0].value.startsWith('create:')&&!(await provider()).writes);
    await db.prepare("UPDATE community_events SET op_id='team316:'||id WHERE id=?").bind(id).run();
    check('Native events exclude charter dates',await refused(()=>native349(env,o,{id,revision:1},'create',{})));
    await db.prepare("UPDATE community_events SET op_id=id WHERE id=?").bind(id).run();
    await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES('raid-tools343:transfer:'||?1,'{}',unixepoch())").bind(id).run();
    check('A linked migration blocks accidental duplicate publication',await refused(()=>call('create')));
    await db.prepare("UPDATE site_settings SET value=json_object('data','') WHERE key='raid-tools343:transfer:'||?").bind(id).run();
    check('An explicitly disconnected source permits the creator to preview again',!!await action('create')&&!(await provider()).posts);
    await db.prepare("DELETE FROM site_settings WHERE key='raid-tools343:transfer:'||?").bind(id).run();
    await provider('deny');
    check('No Discord create without Create Events',await refused(()=>call('create')));
    await provider('quarantine');
    check('A moderator hold overrides native event permissions',await refused(()=>call('create')));
    await provider('ok',{id:'800000000000034915',guild_id:o.guild,name:'Native date',scheduled_start_time:new Date((at+14400)*1000).toISOString()});
    check('A second event with the same name and start holds creation',await refused(()=>call('create')));
    await provider('ok');
    const deniedRead=await action('create');
    await provider('unavailable');
    const unavailable=await call(deniedRead);
    check('A failed Discord GET is distinct from missing access and does not write',
      (await receipt()).issue==='read'&&unavailable.lines.some(l=>l.includes('unavailable'))&&!(await provider()).writes);
    await provider('ok');
    const signed=await action('create');
    await provider('timed-out');
    const timedOut=await call(signed);
    check('A current organizer timeout blocks the listing and identifies the access check',
      (await receipt()).issue==='access'&&timedOut.lines.some(l=>l.includes('organizer access'))&&!(await provider()).writes);
    await provider('ok');
    const denied=await action('create');
    await provider('deny');
    const why=await call(denied);
    check('A permission lost after preview identifies the failed check without writing to Discord',
      (await receipt()).issue==='bot'&&why.lines.some(l=>l.includes('Create Events'))&&!(await provider()).writes);
    await provider('ok');
    const collision=await action('create');
    await provider('ok',{id:'800000000000034915',guild_id:o.guild,name:'Native date',scheduled_start_time:new Date((at+14400)*1000).toISOString()});
    const warning=await call(collision);
    check('A collision after preview points to the inventory and requires another review',
       (await receipt()).issue==='inventory'&&warning.lines.some(l=>l.includes('Events list'))&&!(await provider()).writes);
    await provider('ok');
    const token=(await web(officerCookie,owner.viewer,'create')).data.actions[0].value;
    check('Changed or padded confirmations are refused',await refused(()=>call(token+'x'))&&
      await refused(()=>call(token+'='))&&!(await provider()).writes);
    await provider('lost');
    const original=await web(officerCookie,owner.viewer,token);
    check('An unknown create stays claimed and never republishes',original.status===200&&(await receipt()).mode==='unknown'&&!(await receipt()).issue&&
      await refused(()=>call(token))&&await advanceNative349(env)==='idle'&&(await provider()).posts===1);
    const lost=await receipt();
    await ageReceipt(env,id,lost);
    await provider('ok');
    check('No delayed read or second POST after a malformed write response',
      !lost.pendingStatus&&await advanceNative349(env)==='idle'&&!(await provider()).trace.length&&(await provider()).writes===1);
    await provider('foreign');
    check('A matching title from another bot cannot settle a claim',await refused(()=>call('recover')));
    const state=await provider('ok'),native=state.last;
    const recovered=await call('recover');
    check('An exact ID and content readback recovers the link but leaves automation held',
      native.description.includes('Bring a spare shield.')&&native.description.includes('⏱️ 1h 30m')&&
      recovered.links[0].url==='https://discord.com/events/'+o.guild+'/'+native.id&&(await receipt()).mode==='held');
    await call(await action('update'));
    check('Resume with the same content produces no public edit', (await receipt()).mode==='live'&&(await provider()).writes===1);
    const old=await action('stop');
    const move=()=>db.prepare(`UPDATE community_events SET revision=revision+1,starts_at=starts_at+900,
      ends_at=ends_at+900,retain_until=retain_until+900 WHERE id=?`).bind(id).run();
    await move();
    check('The organizer sees the pending clock change on the same event before the scheduler edits Discord',
      (await call()).lines.some(l=>l.includes('Time change pending')));
    check('A stale cancellation is held and the signed continuation detects the move',
      await refused(()=>call(old))&&await seriesDue336(env));
    await provider('single-read');
    check('An automatic time change succeeds when a repeated pre-write detail read would be limited',
      await advanceNative349(env)==='live');
    const moved=await provider();
    const confirmed='detail,inventory,patch,detail';
    check('The scheduler matches the inventory and independently reads the edited original',
      moved.trace.join()===confirmed);
    check('Automatic move edits one existing native event',moved.posts===1&&moved.writes===2&&moved.last.id===native.id&&
      Date.parse(moved.last.scheduled_start_time)===(at+15300)*1000&&await advanceNative349(env)==='idle');
    await provider('ok');
    await db.prepare("UPDATE community_events SET revision=revision+1,title='Hyjal @everyone' WHERE id=?").bind(id).run();
    check('A title containing a mention gives the creator correction instructions', (await call()).lines.some(l=>l.includes('without links or mentions')));
    check('An unsafe title cannot replace the approved listing',await advanceNative349(env)==='held'&&(await provider()).writes===2);
    await db.prepare("UPDATE community_events SET revision=revision+1,title='Hyjal example.org' WHERE id=?").bind(id).run();
    check('A bare domain cannot be approved as a title',await refused(()=>action('update'))&&(await provider()).writes===2);
    await db.prepare("UPDATE community_events SET revision=revision+1,title='New title' WHERE id=?").bind(id).run();
    check('Fixing a title on a held receipt cannot reactivate publication without review',
      await advanceNative349(env)==='idle'&&(await provider()).writes===2);
    for(const [op,change] of [['update','missing'],['update','foreign'],['update','edited'],['update','started'],
      ['stop','replaced'],['stop','started']]){
      await provider('ok');
      const reviewed=await action(op);
      await provider('inventory-'+change);
      await call(reviewed);
      const blocked=await provider();
      check('A '+change+' inventory original holds the reviewed '+op+' without a write',
        blocked.trace.join()==='detail,inventory'&&blocked.writes===2&&(await receipt()).mode==='held');
    }
    await provider('ok');
    const update=await action('update');
    await provider('single-read');
    await call(update);
    const edited=await provider();
    check('Creator confirms a title change on the same event',
      edited.last.name==='New title'&&edited.trace.join()===confirmed&&(await receipt()).mode==='live');
    await move();await provider('repeating');
    check('A converted series cannot be edited by an occurrence approval',await advanceNative349(env)==='held'&&(await provider()).writes===3);
    await provider('drift');
    check('An externally edited native listing is left alone',await refused(()=>call('stop')));
    await provider('ok');
    const resume=await action('update');
    await provider('lost-readback');
    await call(resume);
    const uncertain=await provider();
    const pending=await receipt();
    check('Even a successful PATCH needs an independent detail read before automatic updates resume',
      uncertain.trace.join()===confirmed&&uncertain.writes===4&&pending.mode==='unknown'&&pending.pendingStatus===1&&
      await advanceNative349(env)==='idle'&&await refused(()=>call(resume)));
    for(const mode of ['foreign','wrong-id','drift','started','missing','timed-out','revision']){
      await ageReceipt(env,id,pending);
      if(mode==='revision')await db.prepare('UPDATE community_events SET revision=revision+1 WHERE id=?').bind(id).run();
      await provider(mode);
      const outcome=await advanceNative349(env),held=await receipt();
      check('Delayed PATCH confirmation stops after a '+mode+' mismatch',
        outcome==='unknown'&&held.mode==='unknown'&&!held.pendingStatus&&await advanceNative349(env)==='idle');
      const after=await provider();
      check('No second change or repeated read for '+mode,after.posts===1&&after.writes===4&&
        (['timed-out','revision'].includes(mode)?after.trace.length<=1:after.trace.join()==='detail'));
      if(mode==='revision')await db.prepare('UPDATE community_events SET revision=? WHERE id=?').bind(pending.revision,id).run();
    }
    await ageReceipt(env,id,pending);
    await provider('ok');
    check('The signed continuation confirms the PATCH once after a transient 503',
      await seriesDue336(env)&&await advanceNative349(env)==='live'&&await advanceNative349(env)==='idle');
    const later=await provider(),confirmedMove=await receipt();
    check('One delayed detail read settles the changed date without a second PATCH',
      later.trace.join()==='detail'&&later.writes===4&&confirmedMove.mode==='live'&&
      !confirmedMove.pendingStatus&&confirmedMove.id===native.id);
    // Exercise the original attended recovery path after an inconclusive recheck.
    await ageReceipt(env,id,pending);
    await provider('missing');
    await advanceNative349(env);
    await provider('ok');
    await call('recover');
    await call(await action('update'));
    check('Readback and review of an already-applied edit do not repeat it',
      (await receipt()).mode==='live'&&(await provider()).writes===4);
    await db.prepare("UPDATE community_events SET revision=revision+1,status='cancelled' WHERE id=?").bind(id).run();
    await provider('single-read');
    check('Olympus cancellation closes the one linked Discord event once',await advanceNative349(env)==='closed'&&
      await advanceNative349(env)==='idle'&&(await provider()).last.status===4);
    const final=await provider();
    check('Cancellation also requires fresh inventory and an independent detail read',final.trace.join()===confirmed);
    check('Native receipts store no title or user ID and never fetch interested users',
      !JSON.stringify(await receipt()).includes('New title')&&!JSON.stringify(await receipt()).includes(o.id)&&
      final.posts===1&&final.writes===5&&!final.unexpected);
    await checkDelayedCreation(env,check,o,at,final,id);
    check('Native receipt is removed only after the retained occurrence expires',
      !await db.prepare('SELECT 1 FROM site_settings WHERE key=?').bind(key).first());
    await checkRapidEdits388(env,check,o,at,api,officerCookie,regularCookie);
    await checkNative384(env,check,o,provider,api,regularCookie);
  }finally{
    await provider('off');
    env.EVENT_DISCORD_DELIVERY=was;
    await db.batch([db.prepare('DELETE FROM site_settings WHERE key IN(?,?)').bind(key,'raid-tools343:transfer:'+id),
      db.prepare('DELETE FROM community_events WHERE id=?').bind(id)]);
  }
}
