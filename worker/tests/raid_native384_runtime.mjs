import {sign} from '../src/site-core';
import {VERIFY_APP_ID} from '../src/forever-discord';
import {advanceNative349,ensureNative384,nativeLink384} from '../src/raid-native349';

// Real Worker and D1, with only the provider intercepted. Neither an
// account without a character nor two events sharing a time are rare.
export async function checkNative384(env,check,o,provider,api,cookie){
  const db=env.DB,at=Math.floor(Date.now()/1000),starts=at+8*86400;
  const council='800000000000038401',ids=[];
  const event=async (key,title,actor=o.id,kind='raid',when=starts)=>{
    const id=key.padEnd(22,'a');
    const op=kind==='raid'?id:kind==='community'?'community370:'+id:kind+':'+id;
    ids.push(id);
    const details=kind==='community'?'Transmog competition\nPvP event\nSimon says\nChallenge Anacronos':'Meet at the raid entrance.';
    await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
      VALUES(?1,?2,?3,?7,?4,240,?4+14400,?5,?6,?6,?4+2597400)`).bind(id,op,title,when,actor,at,details).run();
    return id;
  };
  const existing=async id=>db.prepare('SELECT value FROM site_settings WHERE key=?').bind('raid-native349:'+id).first('value');
  const native=(name,description='')=>({name,description,id:'800000000000038402',guild_id:o.guild,status:1,
    privacy_level:2,entity_type:3,channel_id:null,scheduled_start_time:new Date(1000*starts).toISOString()});
  const before=await provider('ok');
  try{
    await db.prepare("INSERT INTO site_users(discord_id,first_login,last_login,global_name,username) VALUES(?,unixepoch(),unixepoch(),'Beach host','council_host')").bind(council).run();
    for(const [key,title,kind] of [['pilot384','TEST ONLY · Hyjal','raid'],['team384','Guild run','team316'],['mention384','@everyone','community']]){
      const id=await event(key,title,o.id,kind);
      check(key+' is outside automatic native publication',(await ensureNative384(env,id,1)).state==='held'&&!await existing(id));
    }
    const beach=await event('beach384','Tanaris Beach Party Event',council,'community');
    const title='The Workman’s Raids | Sun · Hyjal Summit return (20) · PRIME B';
    const raid=await event('hyjal384',title);
    await provider('member384');
    check('A community creator without a current office cannot publish or consume a native receipt',
      (await ensureNative384(env,beach,1)).state==='held'&&!await existing(beach)&&(await provider()).posts===before.posts);
    await provider('deny');
    check('No receipt or write after an unsuccessful bot permission preflight',
      (await ensureNative384(env,beach,1)).state==='held'&&!await existing(beach)&&(await provider()).posts===before.posts);
    await provider('sub384');
    check('Automatic dates require the exact calendar revision',(await ensureNative384(env,beach,2)).state==='held'&&!await existing(beach));
    const first=await ensureNative384(env,beach,1),posted=await provider();
    check('A current Sub-Guild High Council member without a linked character can schedule a community event',
      first.state==='live'&&first.id===posted.last.id&&await nativeLink384(env,beach,1)===first.id&&posted.posts===before.posts+1&&
      posted.last.description.includes('/#/community/calendar/'+beach)&&!posted.last.description.includes('/raid hub')&&
      posted.last.description.includes('👤 **Created by** Beach host')&&
      posted.last.description.includes('🎭 Transmog competition\n⚔️ PvP event\n🎮 Simon says\n🐉 Challenge Anacronos'));
    check('Reading the same occurrence cannot cause another POST',
      (await ensureNative384(env,beach,1)).id===first.id&&(await provider()).posts===posted.posts);
    const detail=async()=>(await api(cookie,'/event?id='+beach,null,'GET',env)).data?.event;
    const record=await detail(),href='https://discord.com/events/'+o.guild+'/'+first.id;
    check('The website attributes a public event to its non-character creator without granting a member organizer rights',
      record?.organizer?.displayName==='Beach host'&&!record.canManage&&!record.canDelegate&&record.discordEventUrl===href&&
      !JSON.stringify(record).includes(council)&&!Object.hasOwn(record,'native_raw'));
    const feed=(await api(cookie,'/events?from='+new Date((starts-60)*1000).toISOString()+'&to='+new Date((starts+60)*1000).toISOString(),null,'GET',env)).data;
    const entry=feed?.events?.find(e=>e.id===beach);
    check('The admitted calendar page has the same byline and signed Follow URL',entry?.discordEventUrl===href&&entry.organizer.displayName==='Beach host');
    const raw=await existing(beach),setRaw=value=>db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(value,'raid-native349:'+beach).run();
    try{
      await setRaw(JSON.stringify({...JSON.parse(raw),id:'800000000000000222'}));
      const changed=await detail();
      check('Tampered receipt cannot redirect a member or hide unrelated event details',changed?.organizer?.displayName==='Beach host'&&!changed.discordEventUrl);
      await setRaw(raw);
      await db.prepare("UPDATE site_users SET denied=1 WHERE discord_id=?").bind(council).run();
      const denied=await detail();
      check('Denied creators retain the placeholder without a listing link',
        denied?.organizer?.displayName==='Guild organizer'&&!denied.discordEventUrl);
    }finally{
      await setRaw(raw);
      await db.prepare("UPDATE site_users SET denied=0 WHERE discord_id=?").bind(council).run();
    }
    await provider('ok',native(title));
    check('An existing exact external listing is never adopted or rewritten',
      (await ensureNative384(env,raid,1)).state==='existing'&&!await existing(raid)&&!await nativeLink384(env,raid,1));
    await provider('ok',native('OLYMPUS PRIME B — Mount Hyjal (20) | Raid-Helper'));
    check('The paired dungeon with another title at this time blocks duplicate creation',
      (await ensureNative384(env,raid,1)).state==='existing'&&!await existing(raid)&&(await provider()).writes===posted.writes);
    await provider('ok',native('Other title','https://raid-helper.xyz/event/800000000000038403'));
    const transfer='raid-tools343:transfer:'+raid;
    await db.prepare('INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())')
      .bind(transfer,JSON.stringify({data:'800000000000038403',nonce:'b'.repeat(22),starts,retain:starts+14400})).run();
    check('A known Raid-Helper thread reference blocks an unrelated native title',
      (await ensureNative384(env,raid,1)).state==='existing'&&!await existing(raid)&&(await provider()).writes===posted.writes);
    await db.prepare('DELETE FROM site_settings WHERE key=?').bind(transfer).run();
    await provider('ok',native('Onyxia’s Lair · Sunday Night'));
    const other=await event('other384','Mount Hyjal');
    const claim='raid-native349:'+other;
    await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES(?,json_object('mode','sending','reservedStart',?),unixepoch())").bind(claim,starts).run();
    check('A differently titled calendar claim serializes creation at this start before either listing is visible',
      (await ensureNative384(env,raid,1)).state==='held'&&!await existing(raid)&&(await provider()).posts===posted.posts);
    await db.prepare("UPDATE community_events SET starts_at=starts_at+7200,ends_at=ends_at+7200 WHERE id=?").bind(other).run();
    await db.prepare("UPDATE site_settings SET value=json_set(value,'$.mode','unknown') WHERE key=?").bind(claim).run();
    check('Moving an unresolved date cannot move its reservation or allow a second same-time POST',
      (await ensureNative384(env,raid,1)).state==='held'&&!await existing(raid)&&(await provider()).posts===posted.posts);
    await db.prepare("DELETE FROM site_settings WHERE key=?").bind(claim).run();
    const twin=await Promise.all([ensureNative384(env,raid,1),ensureNative384(env,raid,1)]),paired=await provider();
    check('Racing callbacks publish one distinct raid alongside a simultaneous community event',
      twin.some(t=>t.state==='live')&&paired.posts===posted.posts+1&&paired.last.name===title&&
      paired.last.description.includes('/raid hub')&&paired.last.description.includes('⚔️ Meet at the raid entrance.')&&
      paired.last.description.includes('⏱️ 4h')&&await nativeLink384(env,raid,1)===paired.last.id);
    await provider('ok');
    await db.prepare('UPDATE community_events SET revision=2,starts_at=starts_at+3600,ends_at=ends_at+3600 WHERE id=?').bind(beach).run();
    check('The same bot-owned community event follows the new clock after a fresh check by the current officer',
      !await nativeLink384(env,beach,1)&&await advanceNative349(env)==='live'&&await nativeLink384(env,beach,2)===first.id&&
      (await provider()).writes===paired.writes+1);
    await db.prepare("UPDATE community_events SET revision=3,status='cancelled' WHERE id=?").bind(beach).run();
    check('Cancellation leaves the other raid alone and prevents reopening the event',
      await advanceNative349(env)==='closed'&&!await nativeLink384(env,beach,3)&&(await ensureNative384(env,beach,3)).state==='closed'&&
      (await provider()).writes===paired.writes+2&&(await provider()).last.status===1);
    const lost=await event('lost384','Blackwing Lair');
    await provider('lost');
    const uncertain=await ensureNative384(env,lost,1);
    await provider('ok');
    check('An uncertain automatic POST remains held across subsequent callbacks',
      uncertain.state==='unknown'&&(await ensureNative384(env,lost,1)).state==='unknown'&&
      (await provider()).posts===paired.posts+1&&!await nativeLink384(env,lost,1));

    // Take a successful automatic publication back to its real .384 format.
    // Only the intercepted provider and this synthetic receipt are rewound.
    // Leave the unresolved POST's original start lock in place.
    const id=await event('legacy387','Festival at the gates',council,'community',starts+86400);
    const created=await ensureNative384(env,id,1),original=await provider();
    const {copy,formatted,seal,draft,...old}=JSON.parse(await existing(id));
    check('The automatic community listing has a keyed description digest and a proven original',
      created.state==='live'&&created.id===original.last.id&&old.id===created.id&&copy&&formatted&&seal&&!draft);
    const legacy=await provider('legacy384');
    old.seal=await sign(env.COOKIE_SECRET,'raid-native-receipt349',JSON.stringify([o.guild,VERIFY_APP_ID,id,old]));
    await db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(JSON.stringify(old),'raid-native349:'+id).run();
    check('Ordinary dispatch leaves an unchanged legacy listing for the bounded upgrade pass',
      await nativeLink384(env,id,1)===created.id&&await advanceNative349(env)==='idle'&&(await provider()).writes===legacy.writes);
    const sameListing=(p,trace='detail,inventory,patch,detail')=>p.posts===legacy.posts&&p.last.id===created.id&&p.last.status===1&&p.patch.join()==='description'&&
      p.last.name===legacy.last.name&&p.last.scheduled_start_time===legacy.last.scheduled_start_time&&
      p.last.scheduled_end_time===legacy.last.scheduled_end_time&&p.trace.join()===trace;
    const upgrade=await advanceNative349(env,true),patched=await provider(),current=JSON.parse(await existing(id));
    check('One description-only edit upgrades the sealed .384 event with no change to its time or link',
      upgrade==='live'&&sameListing(patched)&&patched.writes===legacy.writes+1&&patched.last.description===original.last.description&&
      current.formatted===true&&current.copy===copy&&current.mark===old.mark&&current.digest===old.digest&&
      await nativeLink384(env,id,1)===created.id&&await advanceNative349(env,true)==='idle');
    await provider('ok');
    await db.prepare("UPDATE community_events SET revision=revision+1,details='Simon says starts by the fountain.' WHERE id=?").bind(id).run();
    const edit=await advanceNative349(env),updated=await provider(),revised=await existing(id);
    check('A details-only revision refreshes the original with no schedule fields, new event or personal data in D1 receipts',
      edit==='live'&&sameListing(updated)&&updated.writes===legacy.writes+2&&updated.last.description.includes('🎮 Simon says starts by the fountain.')&&
      !updated.last.description.includes('Transmog')&&JSON.parse(revised).copy!==copy&&!/Beach host|Simon says/.test(revised)&&
      await nativeLink384(env,id,2)===created.id&&await advanceNative349(env,true)==='idle');
    await provider('ok');
    await db.prepare('UPDATE community_events SET created_by=NULL WHERE id=?').bind(id).run();
    const scrub=await advanceNative349(env,true),clean=await provider(),receipt=JSON.parse(await existing(id));
    check('Erasure restores only the original uncredited description and leaves the event scheduled',
      scrub==='live'&&sameListing(clean,'detail,patch,detail')&&clean.writes===legacy.writes+3&&clean.last.description===legacy.last.description&&
      receipt.formatted===true&&!receipt.copy&&!receipt.draft);
    check('Repeated maintenance after erasure makes no further requests or signup changes',
      await advanceNative349(env,true)==='idle'&&['held','idle'].includes(await advanceNative349(env))&&
      await advanceNative349(env)==='idle'&&(await provider()).trace.join()===clean.trace.join()&&
      (await provider()).writes===clean.writes&&!(await provider()).unexpected);
    const uncertainId=await event('draft387','Dance by the gate',council,'community',starts+2*86400);
    await provider('lost');
    const held=await ensureNative384(env,uncertainId,1),unknown=JSON.parse(await existing(uncertainId)),published=await provider();
    check('The unacknowledged listing is sealed but cannot authorize another publication',
      held.state==='unknown'&&unknown.draft&&!unknown.id&&!unknown.copy&&published.last.description.includes('Beach host'));
    await provider('ok');
    delete unknown.seal;
    unknown.at-=200;
    unknown.seal=await sign(env.COOKIE_SECRET,'raid-native-receipt349',JSON.stringify([o.guild,VERIFY_APP_ID,uncertainId,unknown]));
    await db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(JSON.stringify(unknown),'raid-native349:'+uncertainId).run();
    await db.prepare('UPDATE community_events SET created_by=NULL WHERE id=?').bind(uncertainId).run();
    const result=await advanceNative349(env,true),after=await provider();
    check('An exact marked draft can be scrubbed after erasure without replaying or resuming the unknown write',
      result==='held'&&after.last.id===published.last.id&&after.posts===published.posts&&after.writes===published.writes+1&&
      after.patch.join()==='description'&&!after.last.description.includes('Beach host')&&
      await advanceNative349(env,true)==='idle'&&!(await provider()).unexpected);
  }finally{
    await provider('off');
    await db.batch([db.prepare("DELETE FROM site_settings WHERE key IN (SELECT 'raid-native349:'||value FROM json_each(?)) OR key IN (SELECT 'raid-tools343:transfer:'||value FROM json_each(?))").bind(JSON.stringify(ids),JSON.stringify(ids)),
      db.prepare('DELETE FROM community_events WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(ids)),
      db.prepare('DELETE FROM site_users WHERE discord_id=?').bind(council)]);
  }
}
