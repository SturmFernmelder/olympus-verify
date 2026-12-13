import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {readCalendar219} from '../src/guild-calendar219';
import {configureSeries336,seriesView336} from '../src/raid-series336';
import {forumOperation342} from '../src/raid-forum342';
import {recurring343} from '../src/raid-recurring343';
import {operations343} from '../src/raid-ops343';
import {readiness344} from '../src/raid-readiness344';
import {sign} from '../src/site-core';

// These controls are intercepted by Miniflare. Discord delivery is synthetic.
// The SQL guards, organizer sessions, series and scheduled post are real.
const fixture=async(name,mode)=>(await fetch('https://discord.com/__fixture/'+name,{
  method:'POST',body:JSON.stringify({mode})
})).json();
const forum=mode=>fixture('raid-forum342',mode),board=mode=>fixture('raid-board343',mode),rooms=mode=>fixture('resources343',mode);
const refused=async f=>{try{await f();return false;}catch{return true;}};
export async function checkReadiness344(env,check,o,r,api,officerCookie,regularCookie){
  const db=env.DB,id='diagnostic344'.padEnd(22,'q'),at=Math.floor(Date.now()/1000),due=at+900;
  const prev=env.EVENT_DISCORD_DELIVERY,key='raid-forum342:'+id;
  let series;
  const press=async (a,cid)=>{
    const answer=await raidHub222(env,a,{type:3,guild_id:a.guild,data:{custom_id:cid,component_type:2}});
    assertGuildAnswer219(answer);
    return answer;
  };
  const button=(answer,label)=>answer.components.flatMap(row=>row.components).find(c=>c.label===label);
  const menu=async a=>button(await press(a,['r222',a.id,a.deadline,'raidops',id,1,1].join(':')),'Check raid readiness');
  await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
    VALUES(?1,?1,'Readiness fixture','Private instructions',?2,60,?2+3600,?3,?4,?4,?2+2592000)`).bind(id,at+14400,o.id,at).run();
  try{
    const [e]=await readCalendar219(env,o,id);
    const view=async()=> (await readiness344(env,o,e,'view',{})).lines.join('\n');
    const control=await menu(o);
    check('raid readiness has a private organizer button and no direct member or write path',
      !!control&&!await menu(r)&&await refused(()=>operations343(env,r,e,'readiness','view',{}))&&
      await refused(()=>readiness344(env,r,e,'view',{}))&&await refused(()=>readiness344(env,o,e,'post',{}))&&
      await refused(()=>readiness344(env,o,{...e,revision:2},'view',{})));
    env.EVENT_DISCORD_DELIVERY='off';
    check('raid readiness shows disabled delivery without promising a post',(await view()).includes('delivery is off'));
    env.EVENT_DISCORD_DELIVERY='on';
    const f0=await forum('ok'),b0=await board('ok');
    const answer=await press(o,control.custom_id),description=answer.embeds[0].description;
    check('raid readiness confirms both destinations with no private details in the Discord report',
      answer.components[0].components[0].options?.[0].value==='view'&&description.length<4096&&description.includes('You can read the board')&&
      description.includes('#raid-signups · Bot can view')&&!description.includes('Private instructions')&&!description.includes(o.id));
    const endpoint='/raid-planning',get=async cookie=>(await api(cookie,endpoint+'?view=signup&event='+id,null,'GET',env)).data;
    const owner=await get(officerCookie),member=await get(regularCookie);
    const post=(cookie,viewer)=>api(cookie,endpoint,{viewer,action:'operation343',event:id,revision:1,tool:'readiness',value:'view',fields:{}},'POST',env);
    const web=await post(officerCookie,owner.viewer);
    check('raid readiness uses the same organizer gate on the site',
      owner.tools.some(t=>t.key==='readiness')&&!member.tools.some(t=>t.key==='readiness')&&
      web.status===200&&web.data.lines.includes('Signup post · No Olympus signup post scheduled.')&&
      (await post(regularCookie,member.viewer)).status!==200);
    check('readiness separates optional permission checks from listing and archive evidence',
      ['Create Events','Manage Threads','No listing receipt','No date override'].every(item=>web.data.lines.some(l=>l.includes(item))));
    const badKeys=['raid-native349:','raid-tools343:archive349:'].map(x=>x+id);
    await db.batch(badKeys.map(k=>db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES(?1,'{}',unixepoch())").bind(k)));
    const broken=await view();
    check('damaged receipts cannot establish a listing or archive',broken.includes('original listing with a moderator')&&broken.includes('original thread with a moderator'));
    await db.batch(badKeys.map(k=>db.prepare("DELETE FROM site_settings WHERE key=?1").bind(k)));
    await board('deny');await forum('tags');
    const restricted=await view();
    check('raid readiness notices changing permissions and required tags on a new read',
      restricted.includes('optional tags')&&restricted.includes('Send Messages')&&!restricted.includes('Bot can view'));
    await board('quarantine');
    const paused=await view();
    check('raid readiness stops on a quarantined bot',paused.includes('quarantined')&&!paused.includes('Bot can view'));
    await board('ok');await forum('ok');
    await rooms('reset');
    check('raid readiness distinguishes server permissions from room inventory',
      (await view()).includes('Server permission check passed'));
    await rooms('low');
    check('raid readiness sees a lost role grant without touching rooms',
      (await view()).includes('Cannot confirm full bot access')&&!(await rooms('off')).writes.length);

    await configureSeries336(env,o,id,1,0,{zone:'UTC',wall:new Date((at+10*86400)*1000).toISOString().slice(0,16),weeks:1});
    series=(await seriesView336(env,o,id)).raw.key;
    check('raid readiness distinguishes recurring dates from automatic posts',(await view()).includes('Automatic signup posts are off'));
    const approval=(await recurring343(env,o,e,'sunday',{})).actions[0].value;
    await recurring343(env,o,e,approval,{});
    const {token}=await forumOperation342(env,o,id,1,{action:'forumPreview',due});
    await forumOperation342(env,o,id,1,{action:'forumSchedule',due,token});
    const raw=()=>db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first('value');
    const before=await raw(),scheduled=await view();
    check('raid readiness reads a signed queue entry and Sunday rule without changing or exposing the proof',
      scheduled.includes('Queued for <t:'+due+':f>')&&scheduled.includes('Weekly · preceding Sunday at noon Chicago time')&&
      !scheduled.includes(token)&&!scheduled.includes(JSON.parse(before).proof)&&before===await raw());
    const save=async q=>db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(JSON.stringify(q),key).run();
    const status=async()=> (await view()).split('\n').find(l=>l.startsWith('Signup post · '));
    const queue=JSON.parse(before),thread='800000000000344799';
    const posted={...queue,state:'posted',due:at-1900,threadId:thread,messageId:thread};
    const proof=q=>sign(env.COOKIE_SECRET,'raid-forum342',JSON.stringify([
      id,o.id,o.birth,o.generation,o.version,q.revision,q.starts,q.due,q.nonce,q.token]));
    posted.proof=await proof(posted);
    await save(posted);
    const receipt=await status();
    check('raid readiness authenticates a retained post independently from the new delivery timer',
      receipt.includes('Posted receipt recorded')&&!receipt.includes(thread)&&!receipt.includes(posted.proof));
    for(const q of [posted,queue]){
      await save({...q,proof:'private bad proof'});
      const badProof=await status();
      await save(q);
      await db.prepare("UPDATE community_events SET title='Other title' WHERE id=?").bind(id).run();
      const badContent=await status();
      await db.prepare("UPDATE community_events SET title='Readiness fixture' WHERE id=?").bind(id).run();
      check('raid readiness holds invalid consent and same-revision content drift for '+q.state,
        badProof.includes('stale')&&!badProof.includes('private bad proof')&&badContent.includes('stale')&&
        !badContent.includes('Other title')&&!badContent.includes(q.token));
    }
    await db.prepare('UPDATE community_events SET publication_closed=1 WHERE id=?').bind(id).run();
    check('raid readiness does not present a closed event as queued',(await view()).includes('Signup window changed or closed'));
    await db.prepare("UPDATE site_settings SET value='invalid body' WHERE key=?").bind(key).run();
    const damaged=await view();
    check('raid readiness holds corrupted receipts without disclosing their contents',
      damaged.includes('Unreadable receipt')&&!damaged.includes('invalid body'));
    await db.prepare("UPDATE site_settings SET value=json_set(?,'$.state','unknown') WHERE key=?").bind(before,key).run();
    const uncertain=await view(),f=await forum('off'),b=await board('off');
    check('raid readiness flags an uncertain receipt and never posts, edits or retries',
      uncertain.includes('Delivery unconfirmed')&&uncertain.includes('Do not repost')&&
      f.posts===f0.posts&&f.unexpected===f0.unexpected&&b.posts===b0.posts&&b.edits===b0.edits&&b.unexpected===b0.unexpected);
  }finally{
    env.EVENT_DISCORD_DELIVERY=prev;
    await rooms('off');await board('off');await forum('off');
    await db.prepare('DELETE FROM site_settings WHERE key IN (?,?)').bind(key,series??key).run();
    await db.prepare('DELETE FROM community_events WHERE id=?').bind(id).run();
  }
}
