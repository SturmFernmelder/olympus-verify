import {advanceNative349,native349} from '../src/raid-native349';
import {checkNative384} from './raid_native384_runtime.mjs';
import {raidHub222} from '../src/raid-hub222';
import {readCalendar219} from '../src/guild-calendar219';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {seriesDue336} from '../src/raid-series336';
import {sign} from '../src/site-core';
import {OLYMPUS_FOREVER_ID,VERIFY_APP_ID} from '../src/forever-discord';

const provider=async(mode,other)=>(await fetch('https://discord.com/__fixture/raid-native349',{
  method:'POST',body:JSON.stringify({mode,other})
})).json();
const refused=async f=>{try{await f();return false;}catch{return true;}};
// Move only this synthetic receipt's clock. Each case starts from the actual
// successful Discord write and its failed confirmation, never a forged result.
async function ageReceipt(env,id,receipt){
  const at=Math.floor(Date.now()/1000)-60, q={...receipt,at,seal:undefined};
  const seal=await sign(env.COOKIE_SECRET,'raid-native-receipt349',JSON.stringify([OLYMPUS_FOREVER_ID,VERIFY_APP_ID,id,q]));
  await env.DB.prepare('UPDATE site_settings SET value=?,updated_at=? WHERE key=?')
    .bind(JSON.stringify({...q,seal}),at,'raid-native349:'+id).run();
}

async function checkDelayedCreation(env,check,o,at,before){
  const db=env.DB,id='late352'.padEnd(22,'b'),key='raid-native349:'+id;
  const receipt=async()=>JSON.parse((await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first()).value);
  const call=async value=>native349(env,o,(await readCalendar219(env,o,id))[0],value,{});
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
    await db.prepare("UPDATE community_events SET revision=revision+1,status='cancelled' WHERE id=?").bind(id).run();
    await provider('limited-readback');
    const closing=await advanceNative349(env),cancel=await receipt();
    check('A verified cancellation response waits for independent confirmation after a 429',
      closing==='unknown'&&cancel.mode==='unknown'&&cancel.pendingStatus===4&&cancel.id===created.last.id&&
      (await provider()).trace.join()==='detail,inventory,patch,detail'&&await advanceNative349(env)==='idle');
    await ageReceipt(env,id,cancel);
    await provider('missing');
    check('A missing listing cannot confirm a cancellation',
      await advanceNative349(env)==='unknown'&&!(await receipt()).pendingStatus&&await advanceNative349(env)==='idle');
    await ageReceipt(env,id,cancel);
    await provider('ok');
    check('Only an exact delayed terminal read closes the original listing',
      await advanceNative349(env)==='closed'&&await advanceNative349(env)==='idle');
    const after=await provider(),done=await receipt();
    check('One POST and two PATCHes cover the rename and the delayed creation and cancellation confirmations',
      after.trace.join()==='detail'&&after.posts===before.posts+1&&after.writes===before.writes+3&&
      !after.unexpected&&done.id===created.last.id&&done.mode==='closed'&&!done.pendingStatus);
  }finally{
    await db.batch([db.prepare('DELETE FROM site_settings WHERE key=?').bind(key),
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
    await db.prepare('UPDATE community_events SET retain_until=unixepoch() WHERE id=?').bind(id).run();
    check('Native receipt is removed only after the retained occurrence expires',await advanceNative349(env)==='expired'&&
      !await db.prepare('SELECT 1 FROM site_settings WHERE key=?').bind(key).first());
    await checkDelayedCreation(env,check,o,at,final);
    await checkNative384(env,check,o,provider,api,regularCookie);
  }finally{
    await provider('off');
    env.EVENT_DISCORD_DELIVERY=was;
    await db.batch([db.prepare('DELETE FROM site_settings WHERE key IN(?,?)').bind(key,'raid-tools343:transfer:'+id),
      db.prepare('DELETE FROM community_events WHERE id=?').bind(id)]);
  }
}
