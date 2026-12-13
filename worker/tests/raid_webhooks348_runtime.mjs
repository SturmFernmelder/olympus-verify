import {advanceWebhooks348,webhooksDue348,webhooks348} from '../src/raid-webhooks348';
import {receiver348} from '../src/raid-webhook-provider348';
import {operations343} from '../src/raid-ops343';
import {readCalendar219} from '../src/guild-calendar219';
import {sign} from '../src/site-core';
import {privacySubjectKey} from '../src/privacy-serving-authority';

const provider=async(mode='')=>(await fetch('https://hooks.olympus.example/__fixture',{method:'POST',body:mode})).json();
const refused=async fn=>{try{await fn();return false;}catch{return true;}};

export async function checkWebhooks348(env,check,o,r){
  const db=env.DB,at=Math.floor(Date.now()/1000),id='webhook348'.padEnd(22,'x'),key='raid-tools343:webhook:'+id;
  const marker=await privacySubjectKey(env,o.id);
  const url='https://hooks.olympus.example/raid',secret='0123456789abcdef'.repeat(4);
  const vars={RAID_WEBHOOK_ENABLED:'on',RAID_WEBHOOK_URL:url,RAID_WEBHOOK_SECRET:secret};
  const old=Object.entries(env).filter(([k])=>k in vars);
  const read=()=>db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first('value');
  const receipt=async()=>JSON.parse(await read());
  const tick=()=>advanceWebhooks348(env);
  const due=async(tamper=false)=>{
    const q=await receipt();
    q.next=at-1;
    if(!tamper)q.seal=await sign(env.COOKIE_SECRET,'raid-webhook-receipt348',JSON.stringify([id,{...q,seal:undefined}]));
    await db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(JSON.stringify(q),key).run();
    if(!await db.prepare('SELECT 1 FROM site_settings WHERE key=? AND '+webhooksDue348).bind(key).first())throw Error('missing webhook tick');
  };
  const clean=value=>![url,secret,o.id,r.id,'private','@everyone'].some(x=>JSON.stringify(value).includes(x));
  try{
    await provider('reset');
    await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
      VALUES(?1,?1,'private title','private @everyone',?2,60,?2+3600,?3,?4,?4,?2+86400)`).bind(id,at+7200,o.id,at).run();
    await db.prepare(`INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at)
      VALUES(?1,?2,'yes','accepted',?3,?4),(?1,?5,'yes','bench',?3,?4)`).bind(id,r.id,at+7200,at,o.id).run();
    const [e]=await readCalendar219(env,o,id);
    const act=(value,actor=o,fields={})=>operations343(env,actor,e,'webhook',value,fields);
    const preview=async op=>(await act(op)).actions[0].value;
    const confirm=async op=>act(await preview(op));
    Object.assign(env,vars,{RAID_WEBHOOK_ENABLED:'off'});
    check('webhook requires explicit deployment opt-in even with a receiver and secret',
      !(await act('view')).actions.length&&await refused(()=>act('enable'))&&!await read());
    const preview354=await act('view');
    check('disabled webhook gives a local anonymous snapshot with no credentials or dispatch',clean(preview354)&&JSON.parse(preview354.copy).type==='raid.snapshot'&&!(await provider()).posts.length);
    Object.assign(env,vars);
    const rejected=await Promise.all(['http://hooks.olympus.example/raid',url+'?secret=1',url+'#x',url+'/../other',
      'https://user@hooks.olympus.example/raid','https://127.0.0.1/','https://discord.com/api/webhooks/x',
      'https://hooks.olympus.example:8443/'].map(u=>receiver348({...env,RAID_WEBHOOK_URL:u})));
    check('webhook refuses insecure, ambiguous, nonstandard, chat or credential URLs and unusable secrets',
      rejected.every(x=>!x)&&!await receiver348({...env,RAID_WEBHOOK_SECRET:'0'.repeat(64)}));
    check('webhook scope requires the original organizer and does not accept an endpoint or unsigned write',
      await refused(()=>act('view',r))&&await refused(()=>webhooks348(env,r,e,'enable',{}))&&
      await refused(()=>act('enable',o,{url}))&&await refused(()=>act('enable:9999999999:forged')));
    const view=await act('view'),consent=await preview('enable');
    env.RAID_WEBHOOK_URL=url+'2';
    check('webhook preview is private and bound to the exact deployment destination',
      clean([view,consent])&&await refused(()=>act(consent))&&!await read()&&!(await provider()).posts.length);
    Object.assign(env,vars);
    await act(consent);
    check('webhook confirmation is consumed once before any POST',
      await refused(()=>act(consent))&&clean(await read())&&!(await provider()).posts.length);
    await Promise.all([tick(),tick()]);
    const first=await provider(),saved=await receipt();
    const expected={version:1,type:'raid.snapshot',eventId:id,revision:1,status:'scheduled',startsAt:at+7200,
      endsAt:at+10800,signupClosesAt:at+7200,capacity:null,accepted:1,bench:1};
    check('webhook racing continuations produce a single independently verified HMAC and exactly the approved fields',
      first.posts.length===1&&JSON.stringify(first.posts[0].event)===JSON.stringify(expected)&&
      saved.last==='acknowledged'&&saved.delivery===first.posts[0].id&&clean([saved,first,await act('view')]));
    await confirm('rotate');
    await tick();
    check('webhook key rotation does not replay unchanged snapshots',
      (await receipt()).kid!==saved.kid&&(await provider()).posts.length===1);
    await db.prepare('UPDATE community_event_signups SET rsvp_starts_at=rsvp_starts_at-1 WHERE event_id=? AND discord_id=?').bind(id,r.id).run();
    await due();
    await tick();
    const updated=(await provider()).posts;
    check('webhook drops stale RSVPs and signs changed totals with the new event key and delivery nonce',
      updated.length===2&&updated[1].kid!==updated[0].kid&&updated[1].id!==updated[0].id&&
      updated[1].event.accepted===0&&updated[1].event.bench===1);
    await due();
    env.RAID_WEBHOOK_SECRET='fedcba9876543210'.repeat(4);
    await tick();
    check('webhook signing root changes require renewed organizer consent',
      (await receipt()).mode==='held'&&(await provider()).posts.length===2);
    Object.assign(env,vars);
    await confirm('resume');
    await db.prepare('UPDATE community_events SET capacity=35 WHERE id=?').bind(id).run();
    await provider('redirect');
    await tick();await tick();
    const uncertain=await receipt(),failed=await provider();
    check('webhook redirects are never followed and an unclear outcome never repeats',
      uncertain.mode==='held'&&uncertain.last==='uncertain'&&failed.posts.length===3&&!failed.redirects&&
      clean([uncertain,await act('view')]));
    await provider('ok');
    await confirm('resume');
    await tick();
    check('webhook manual resume respects the prior dispatch even after a lost acknowledgment',
      (await provider()).posts.length===3);
    env.RAID_WEBHOOK_ENABLED='off';
    await confirm('revoke');
    Object.assign(env,vars);
    await tick();
    check('webhook revocation works with the deployment switch off and stays revoked after reenabling',
      (await receipt()).mode==='revoked'&&(await provider()).posts.length===3);
    await confirm('enable');
    await db.prepare('UPDATE community_events SET created_by=NULL WHERE id=?').bind(id).run();
    await tick();
    check('webhook refuses delivery after organizer erasure', (await receipt()).mode==='held'&&(await provider()).posts.length===3);
    await db.prepare('UPDATE community_events SET created_by=? WHERE id=?').bind(o.id,id).run();
    await confirm('resume');
    await db.prepare(`INSERT INTO privacy_denial_markers(subject_key,denied_at,retain_until,reason)
      VALUES(?1,?2,?2+31536000,'rejected_guild_application_or_membership')`).bind(marker,at).run();
    await db.prepare('UPDATE community_events SET capacity=36 WHERE id=?').bind(id).run();
    await tick();
    check('webhook checks the organizer denial marker in the final projection before any dispatch',
      (await receipt()).mode==='held'&&(await provider()).posts.length===3);
    await db.prepare('DELETE FROM privacy_denial_markers WHERE subject_key=? AND denied_at=?').bind(marker,at).run();
    await confirm('resume');
    const cleanReceipt=await read();
    await due(true);
    await tick();
    check('webhook refuses a modified receipt', (await receipt()).mode==='damaged'&&(await provider()).posts.length===3);
    await db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(cleanReceipt,key).run();
    await db.prepare("UPDATE community_events SET status='cancelled',revision=revision+1 WHERE id=?").bind(id).run();
    await tick();await tick();
    const final=(await provider()).posts;
    check('webhook sends one terminal cancellation then closes', final.length===4&&final[3].event.status==='cancelled'&&
      final[3].event.revision===2&&(await receipt()).mode==='ended');
  }finally{
    for(const k of Object.keys(vars))delete env[k];
    Object.assign(env,Object.fromEntries(old));
    await db.batch([db.prepare('DELETE FROM site_settings WHERE key=?').bind(key),
      db.prepare('DELETE FROM privacy_denial_markers WHERE subject_key=? AND denied_at=?').bind(marker,at),
      db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_events WHERE id=?').bind(id)]);
    await provider('reset');
  }
}
